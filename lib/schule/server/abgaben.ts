/**
 * Lernende und ihre Abgaben. Keine Konten: Wer den Link hat, gibt sich einen Namen (Vorname oder
 * Kürzel) und bekommt einen Geräte-Schlüssel (Cookie) und einen Weiterarbeiten-Code für andere
 * Geräte. Gespeichert werden nur Name, Entwürfe, Abgaben und Rückmeldungen – keine E-Mail, keine
 * IP-Adresse, kein Gerät. Nach der Aufbewahrungsfrist löscht der Server alles automatisch.
 */
import { promises as fs } from "node:fs";
import { GRENZEN, TAG, WEITER_LAENGE, loeschtAm, type Auftrag, type AufgabeStand, type IchStand, type Schueler, type Status } from "../typen";
import { modellStand, sauber, schuelerName, Ungueltig } from "../pruefen";
import { eintraege, gesperrt, lies, loesche, pfad, schreib, schreibBinaer } from "./daten";
import { code, gleich, neueId, schluessel, sha } from "./krypto";
import { aktivitaet, alleAuftraege } from "./auftraege";

const ordner = (a: Auftrag) => pfad("abgaben", a.id);
const datei = (a: Auftrag, sid: string) => pfad("abgaben", a.id, `${sid}.json`);
const bildPfad = (a: Auftrag, sid: string, tid: string) => pfad("abgaben", a.id, `${sid}-${tid}.png`);

const istId = (s: string) => /^[A-Za-z0-9_-]{4,40}$/.test(s);

export async function schueler(a: Auftrag, sid: string): Promise<Schueler | null> {
  if (!istId(sid)) return null;
  return lies<Schueler>(datei(a, sid));
}

export async function alleSchueler(a: Auftrag): Promise<Schueler[]> {
  const out: Schueler[] = [];
  for (const n of await eintraege(ordner(a))) {
    if (!/^[A-Za-z0-9_-]+\.json$/.test(n)) continue;
    const s = await lies<Schueler>(pfad("abgaben", a.id, n));
    if (s?.v === 1) out.push(s);
  }
  return out.sort((x, y) => x.name.localeCompare(y.name, "de"));
}

/** Cookie-Wert „<schueler>.<schlüssel>“ prüfen */
export async function geraet(a: Auftrag, wert: string | undefined | null): Promise<Schueler | null> {
  if (!wert || wert.length > 120) return null;
  const [sid, s] = wert.split(".");
  if (!sid || !s) return null;
  const x = await schueler(a, sid);
  if (!x) return null;
  const h = sha(s);
  return x.tokens.some((t) => gleich(t, h)) ? x : null;
}

function cookieWert(sid: string, s: string) {
  return `${sid}.${s}`;
}

/** Neu beitreten: Name → Schüler-Eintrag, Geräte-Schlüssel und Weiterarbeiten-Code */
export async function beitreten(a: Auftrag, nameRoh: unknown) {
  const name = schuelerName(nameRoh);
  return gesperrt(`beitritt-${a.id}`, async () => {
    const alle = await alleSchueler(a);
    if (alle.length >= GRENZEN.schueler) throw new Ungueltig("name", "Dieser Auftrag hat schon zu viele Teilnehmende.");
    const s = schluessel();
    const weiter = code(WEITER_LAENGE);
    const jetzt = Date.now();
    const x: Schueler = { v: 1, id: neueId(), name, tokens: [sha(s)], weiter: sha(weiter), erstellt: jetzt, aktiv: jetzt, aufgaben: {} };
    await schreib(datei(a, x.id), x);
    await aktivitaet(a.id);
    return { schueler: x, cookie: cookieWert(x.id, s), weiter };
  });
}

/** Mit dem Weiterarbeiten-Code auf einem weiteren Gerät anmelden */
export async function weiterarbeiten(a: Auftrag, codeRoh: unknown) {
  const c = typeof codeRoh === "string" ? codeRoh.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  if (c.length !== WEITER_LAENGE) return null;
  const h = sha(c);
  const x = (await alleSchueler(a)).find((y) => gleich(y.weiter, h));
  if (!x) return null;
  const s = schluessel();
  await gesperrt(datei(a, x.id), async () => {
    const y = await schueler(a, x.id);
    if (!y) return;
    await schreib(datei(a, x.id), { ...y, tokens: [...y.tokens, sha(s)].slice(-GRENZEN.tokens), aktiv: Date.now() });
  });
  return { schueler: x, cookie: cookieWert(x.id, s) };
}

/** Gerät abmelden: nur dieser Schlüssel verliert die Gültigkeit */
export async function abmelden(a: Auftrag, x: Schueler, wert: string) {
  const h = sha(wert.split(".")[1] ?? "");
  await gesperrt(datei(a, x.id), async () => {
    const y = await schueler(a, x.id);
    if (!y) return;
    await schreib(datei(a, x.id), { ...y, tokens: y.tokens.filter((t) => t !== h) });
  });
}

/** Alles über diese Person löschen (Lernende selbst oder Lehrkraft) */
export async function schuelerLoeschen(a: Auftrag, sid: string) {
  await gesperrt(datei(a, sid), async () => {
    for (const n of await eintraege(ordner(a))) if (n === `${sid}.json` || (n.startsWith(`${sid}-`) && n.endsWith(".png"))) await loesche(pfad("abgaben", a.id, n));
  });
}

/** Neuer Weiterarbeiten-Code (Lehrkraft hilft bei vergessenem Code); alte Geräte bleiben angemeldet */
export async function neuerWeiterCode(a: Auftrag, sid: string) {
  const weiter = code(WEITER_LAENGE);
  await gesperrt(datei(a, sid), async () => {
    const y = await schueler(a, sid);
    if (!y) throw new Ungueltig("id", "Nicht gefunden");
    await schreib(datei(a, sid), { ...y, weiter: sha(weiter) });
  });
  return weiter;
}

const LEER: AufgabeStand = { status: "open", entwurf: null, abgabe: null, rueckmeldung: null };

export function ichStand(x: Schueler): IchStand {
  const aufgaben: IchStand["aufgaben"] = {};
  for (const [tid, st] of Object.entries(x.aufgaben)) {
    aufgaben[tid] = {
      status: st.status,
      entwurf: st.entwurf ? { text: st.entwurf.text, modell: st.entwurf.modell, at: st.entwurf.at, boardAt: st.entwurf.board ? st.entwurf.at : null } : null,
      abgabe: st.abgabe,
      rueckmeldung: st.rueckmeldung,
    };
  }
  return { id: x.id, name: x.name, aufgaben };
}

/** Whiteboard-Entwurf einer Aufgabe (für ein anderes Gerät) */
export function boardVon(x: Schueler, tid: string) {
  return x.aufgaben[tid]?.entwurf?.board ?? null;
}

const PNG_ANFANG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Entwurf speichern oder abgeben. Felder, die fehlen (undefined), behalten ihren Stand – so
 * überschreibt das Speichern des Textes nicht das Whiteboard. `abgeben` friert den Entwurf als
 * Abgabe ein (mit Bild des Whiteboards, falls mitgeschickt). Nach „bestanden“ ist die Aufgabe
 * abgeschlossen.
 */
export async function speichern(a: Auftrag, sid: string, tid: string, e: { text?: unknown; board?: unknown; modell?: unknown; bild?: unknown; abgeben?: unknown }) {
  const aufgabe = a.aufgaben.find((t) => t.id === tid);
  if (!aufgabe) throw new Ungueltig("aufgabe", "Diese Aufgabe gibt es nicht mehr.");
  const text = e.text === undefined ? undefined : sauber(e.text, GRENZEN.text, "Text", { zeilen: true, leer: true });
  let board: string | null | undefined;
  if (e.board === null || e.board === "") board = null;
  else if (e.board !== undefined) {
    if (typeof e.board !== "string") throw new Ungueltig("board", "Whiteboard ungültig");
    if (Buffer.byteLength(e.board) > GRENZEN.board) throw new Ungueltig("board", "Das Whiteboard ist zu groß (zu viele Bilder).");
    try {
      const d = JSON.parse(e.board) as { v?: unknown; items?: unknown };
      if (d.v !== 1 || !Array.isArray(d.items)) throw new Error();
      board = d.items.length ? e.board : null;
    } catch {
      throw new Ungueltig("board", "Whiteboard ungültig");
    }
  }
  const modell = e.modell === undefined ? undefined : modellStand(e.modell);
  const abgeben = e.abgeben === true;
  let bild: Buffer | null = null;
  if (abgeben && typeof e.bild === "string" && e.bild.startsWith("data:image/png;base64,")) {
    bild = Buffer.from(e.bild.slice(22), "base64");
    if (bild.length > GRENZEN.bild) throw new Ungueltig("bild", "Das Bild des Whiteboards ist zu groß.");
    if (!bild.subarray(0, 8).equals(PNG_ANFANG)) throw new Ungueltig("bild", "Bild ungültig");
  }
  if (abgeben && !a.offen) throw new Ungueltig("offen", "Abgaben sind für diesen Auftrag geschlossen.");

  const neu = await gesperrt(datei(a, sid), async () => {
    const x = await schueler(a, sid);
    if (!x) throw new Ungueltig("id", "Nicht angemeldet");
    const alt = x.aufgaben[tid] ?? LEER;
    if (alt.status === "approved") throw new Ungueltig("status", "Diese Aufgabe ist schon bestanden.");
    const vorher = alt.entwurf ?? { text: "", board: null, modell: null, at: 0 };
    const jetzt = Date.now();
    const entwurf = {
      text: text ?? vorher.text,
      board: board === undefined ? vorher.board : board,
      modell: modell === undefined ? vorher.modell : modell,
      at: jetzt,
    };
    if (abgeben && !entwurf.text.trim() && !entwurf.board && !entwurf.modell?.zeilen.length && !bild) throw new Ungueltig("leer", "Es gibt noch nichts abzugeben.");
    const st: AufgabeStand = { ...alt, entwurf };
    if (abgeben) {
      if (bild) await schreibBinaer(bildPfad(a, sid, tid), bild);
      else await loesche(bildPfad(a, sid, tid));
      st.abgabe = { text: entwurf.text, bild: !!bild, modell: entwurf.modell, at: jetzt };
      st.status = "submitted";
    }
    const y: Schueler = { ...x, aktiv: jetzt, aufgaben: { ...x.aufgaben, [tid]: st } };
    await schreib(datei(a, sid), y);
    return y;
  });
  await aktivitaet(a.id);
  return neu;
}

/** Rückmeldung der Lehrkraft: bestanden oder überarbeiten (mit Kommentar) */
export async function rueckmelden(a: Auftrag, sid: string, tid: string, e: { status?: unknown; text?: unknown }) {
  if (!a.aufgaben.some((t) => t.id === tid)) throw new Ungueltig("aufgabe", "Aufgabe nicht gefunden");
  const status = e.status as Status;
  if (status !== "approved" && status !== "revise" && status !== "submitted") throw new Ungueltig("status", "Status ungültig");
  const text = sauber(e.text ?? "", GRENZEN.rueckmeldung, "Rückmeldung", { zeilen: true, leer: true });
  const neu = await gesperrt(datei(a, sid), async () => {
    const x = await schueler(a, sid);
    if (!x) throw new Ungueltig("id", "Nicht gefunden");
    const alt = x.aufgaben[tid] ?? LEER;
    const st: AufgabeStand = { ...alt, status, rueckmeldung: text ? { text, at: Date.now() } : null };
    const y: Schueler = { ...x, aufgaben: { ...x.aufgaben, [tid]: st } };
    await schreib(datei(a, sid), y);
    return y;
  });
  await aktivitaet(a.id);
  return neu;
}

export async function bildAntwort(a: Auftrag, sid: string, tid: string): Promise<Response | null> {
  if (!istId(sid) || !istId(tid)) return null;
  try {
    const b = await fs.readFile(bildPfad(a, sid, tid));
    return new Response(new Uint8Array(b), { headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return null;
  }
}

/** Letzte Aktivität einer Person: eigene Arbeit oder Rückmeldung der Lehrkraft */
export function zuletztAktiv(x: Schueler) {
  return Math.max(x.aktiv, ...Object.values(x.aufgaben).map((st) => st.rueckmeldung?.at ?? 0));
}

/**
 * Löschfristen: alle Abgaben eines Auftrags, an dem so lange niemand gearbeitet hat – und einzelne
 * Lernende, die selbst so lange nichts getan haben (Auftrag läuft z. B. über Jahre weiter).
 */
export async function fristenPruefen(jetzt = Date.now()) {
  let geloescht = 0;
  for (const a of await alleAuftraege()) {
    const da = await eintraege(ordner(a));
    if (!da.length) continue;
    if (jetzt >= loeschtAm(a)) {
      await loesche(ordner(a));
      geloescht += da.filter((n) => n.endsWith(".json")).length;
      continue;
    }
    const grenze = jetzt - a.aufbewahrung * TAG;
    for (const n of da) {
      if (!/^[A-Za-z0-9_-]+\.json$/.test(n)) continue;
      const x = await lies<Schueler>(pfad("abgaben", a.id, n));
      if (x?.v === 1 && zuletztAktiv(x) < grenze) {
        await schuelerLoeschen(a, x.id);
        geloescht++;
      }
    }
  }
  return geloescht;
}

export async function alleAbgabenLoeschen(a: Auftrag) {
  await loesche(ordner(a));
}
