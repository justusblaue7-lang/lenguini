/**
 * Lernende und ihre Abgaben. Keine Konten: Wer den Link hat, gibt sich einen Namen (Vorname oder
 * Kürzel) und bekommt einen Geräte-Schlüssel (Cookie) und einen Weiterarbeiten-Code für andere
 * Geräte. Gespeichert werden nur Name, Entwürfe, Abgaben und Rückmeldungen – keine E-Mail, keine
 * IP-Adresse, kein Gerät. Nach der Aufbewahrungsfrist löscht der Server alles automatisch.
 */
import { promises as fs } from "node:fs";
import { GETEILT_RUHE, GRENZEN, TAG, WEITER_LAENGE, loeschtAm, type Auftrag, type AufgabeStand, type Entwurf, type IchStand, type RaumVersion, type Schueler, type Status } from "../typen";
import { Konflikt, modellStand, sauber, schuelerName, Ungueltig } from "../pruefen";
import { summe } from "../summe";
import { elemente, tabKennung, textSumme, vergleiche, verlaufMit, vorgaengerAus, type Verlauf } from "../verlauf";
import { eintraege, gesperrt, lies, loesche, pfad, schreib, schreibBinaer } from "./daten";
import { code, gleich, neueId, schluessel, sha } from "./krypto";
import { aktivitaet, alleAuftraege } from "./auftraege";

const ordner = (a: Auftrag) => pfad("abgaben", a.id);
const datei = (a: Auftrag, sid: string) => pfad("abgaben", a.id, `${sid}.json`);
const bildPfad = (a: Auftrag, sid: string, tid: string) => pfad("abgaben", a.id, `${sid}-${tid}.png`);
const raumPfad = (a: Auftrag, sid: string) => pfad("abgaben", a.id, `${sid}.raum`);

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

/** Nutzung eines geteilten Geräts höchstens alle fünf Minuten vermerken */
const VERMERK = 5 * 60 * 1000;

/**
 * Cookie-Wert „<schueler>.<schlüssel>“ prüfen. Auf einem geteilten Gerät endet die Anmeldung nach
 * GETEILT_RUHE ohne Nutzung. `ruht`: Die Seite fragt von selbst – das zählt nicht als Nutzung.
 */
export async function geraet(a: Auftrag, wert: string | undefined | null, ruht = false, jetzt = Date.now()): Promise<Schueler | null> {
  if (!wert || wert.length > 120) return null;
  const [sid, s] = wert.split(".");
  if (!sid || !s) return null;
  const x = await schueler(a, sid);
  if (!x) return null;
  const h = sha(s);
  if (!x.tokens.some((t) => gleich(t, h))) return null;
  const zuletzt = x.geteilt?.[h];
  if (zuletzt === undefined) return x;
  if (jetzt - zuletzt > GETEILT_RUHE) {
    await abmelden(a, x, wert);
    return null;
  }
  if (!ruht && jetzt - zuletzt > VERMERK)
    await gesperrt(datei(a, sid), async () => {
      const y = await schueler(a, sid);
      if (y?.geteilt?.[h] !== undefined) await schreib(datei(a, sid), { ...y, geteilt: { ...y.geteilt, [h]: jetzt } } satisfies Schueler);
    });
  return x;
}
export function geteiltesGeraet(x: Schueler, wert: string | undefined) {
  return x.geteilt?.[sha(wert?.split(".")[1] ?? "")] !== undefined;
}

/** Geräte-Schlüssel dazu, die ältesten fallen weg (mit ihrem Vermerk) */
function geraete(x: Pick<Schueler, "tokens" | "geteilt">, h: string, geteilt: boolean): Pick<Schueler, "tokens" | "geteilt"> {
  const tokens = [...x.tokens, h].slice(-GRENZEN.tokens);
  const vermerke = Object.entries({ ...x.geteilt, ...(geteilt ? { [h]: Date.now() } : {}) }).filter(([t]) => tokens.includes(t));
  return { tokens, geteilt: vermerke.length ? Object.fromEntries(vermerke) : undefined };
}

function cookieWert(sid: string, s: string) {
  return `${sid}.${s}`;
}

/** Neu beitreten: Name → Schüler-Eintrag, Geräte-Schlüssel und Weiterarbeiten-Code */
export async function beitreten(a: Auftrag, nameRoh: unknown, geteilt = false) {
  const name = schuelerName(nameRoh);
  return gesperrt(`beitritt-${a.id}`, async () => {
    const alle = await alleSchueler(a);
    if (alle.length >= GRENZEN.schueler) throw new Ungueltig("name", "Dieser Auftrag hat schon zu viele Teilnehmende.");
    const s = schluessel();
    const weiter = code(WEITER_LAENGE);
    const jetzt = Date.now();
    const x: Schueler = { v: 1, id: neueId(), name, ...geraete({ tokens: [] }, sha(s), geteilt), weiter: sha(weiter), erstellt: jetzt, aktiv: jetzt, aufgaben: {} };
    await schreib(datei(a, x.id), x);
    await aktivitaet(a.id);
    return { schueler: x, cookie: cookieWert(x.id, s), weiter };
  });
}

/** Mit dem Weiterarbeiten-Code auf einem weiteren Gerät anmelden */
export async function weiterarbeiten(a: Auftrag, codeRoh: unknown, geteilt = false) {
  const c = typeof codeRoh === "string" ? codeRoh.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  if (c.length !== WEITER_LAENGE) return null;
  const h = sha(c);
  const x = (await alleSchueler(a)).find((y) => gleich(y.weiter, h));
  if (!x) return null;
  const s = schluessel();
  await gesperrt(datei(a, x.id), async () => {
    const y = await schueler(a, x.id);
    if (!y) return;
    await schreib(datei(a, x.id), { ...y, ...geraete(y, sha(s), geteilt), aktiv: Date.now() } satisfies Schueler);
  });
  return { schueler: x, cookie: cookieWert(x.id, s) };
}

/** Gerät abmelden: nur dieser Schlüssel verliert die Gültigkeit */
export async function abmelden(a: Auftrag, x: Schueler, wert: string) {
  const h = sha(wert.split(".")[1] ?? "");
  await gesperrt(datei(a, x.id), async () => {
    const y = await schueler(a, x.id);
    if (!y) return;
    const geteilt = { ...y.geteilt };
    delete geteilt[h];
    await schreib(datei(a, x.id), { ...y, tokens: y.tokens.filter((t) => t !== h), geteilt } satisfies Schueler);
  });
}

/** Alles über diese Person löschen (Lernende selbst oder Lehrkraft) */
export async function schuelerLoeschen(a: Auftrag, sid: string) {
  await gesperrt(datei(a, sid), async () => {
    for (const n of await eintraege(ordner(a))) if (n === `${sid}.json` || n === `${sid}.raum` || (n.startsWith(`${sid}-`) && n.endsWith(".png"))) await loesche(pfad("abgaben", a.id, n));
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

/** Versionen von Text und Whiteboard (ältere Entwürfe: der gemeinsame Zeitpunkt) */
function versionen(e: Entwurf) {
  return { textAt: e.textAt ?? e.at, boardAt: e.boardAt ?? (e.board ? e.at : 0) };
}

/** Elemente des Whiteboards als Text (Ausschnitt und Zoom zählen nicht) */
const boardText = (b: string | null) => JSON.stringify(elemente(b));

/**
 * Was ein Gerät zu seiner Änderung sagt: auf welchen Versionen sie beruht (ohne Angabe wird nicht geprüft),
 * von welchem Tab sie kommt und welche Fassungen er weiterführt (verlauf.ts)
 */
function basisAus(v: unknown) {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const z = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : undefined);
  return { text: z(o.text), board: z(o.board), tab: tabKennung(o.tab), textAus: vorgaengerAus(o.textAus), boardAus: vorgaengerAus(o.boardAus) };
}

export function ichStand(x: Schueler): IchStand {
  const aufgaben: IchStand["aufgaben"] = {};
  for (const [tid, st] of Object.entries(x.aufgaben)) {
    aufgaben[tid] = {
      status: st.status,
      entwurf: st.entwurf ? { text: st.entwurf.text, modell: st.entwurf.modell, at: st.entwurf.at, ...versionen(st.entwurf), hatBoard: !!st.entwurf.board } : null,
      abgabe: st.abgabe,
      rueckmeldung: st.rueckmeldung,
    };
  }
  return { id: x.id, name: x.name, aufgaben, raum: x.raum ?? {} };
}

/** Whiteboard-Entwurf einer Aufgabe mit seiner Version (für ein anderes Gerät) */
export function boardVon(x: Schueler, tid: string): { board: string | null; at: number } {
  const e = x.aufgaben[tid]?.entwurf;
  return { board: e?.board ?? null, at: e ? versionen(e).boardAt : 0 };
}

const PNG_ANFANG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Entwurf speichern oder abgeben. Felder, die fehlen (undefined), behalten ihren Stand – so
 * überschreibt das Speichern des Textes nicht das Whiteboard. `abgeben` friert den Entwurf als
 * Abgabe ein (mit Bild des Whiteboards, falls mitgeschickt). Nach „bestanden“ ist die Aufgabe
 * abgeschlossen.
 *
 * `basis`: Versionen, auf denen dieses Gerät aufbaut. Hat ein anderes Gerät inzwischen Neueres
 * gespeichert (Handy-Tab aus der Schule, abends am Laptop weitergearbeitet), überschreibt der alte
 * Stand nichts – das Gerät bekommt die neuere Fassung. Gefragt wird nur, wenn sie seine eigene nicht
 * ohnehin fortsetzt (`fortgesetzt`).
 */
export async function speichern(a: Auftrag, sid: string, tid: string, e: { text?: unknown; board?: unknown; modell?: unknown; bild?: unknown; abgeben?: unknown; basis?: unknown }) {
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
  const basis = basisAus(e.basis);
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
    const vorher: Entwurf = alt.entwurf ?? { text: "", board: null, modell: null, at: 0 };
    const v = versionen(vorher);
    const textNeu = text !== undefined && text !== vorher.text;
    const boardNeu = board !== undefined && board !== vorher.board && boardText(board) !== boardText(vorher.board);
    const textH = textNeu ? textSumme(text) : "";
    const boardH = boardNeu ? summe(boardText(board ?? null)) : "";
    const urteil = {
      text: textNeu && vorher.text.trim() ? vergleiche({ h: textSumme(vorher.text), at: v.textAt, verlauf: vorher.textVerlauf }, { h: textH, basis: basis.text, aus: basis.textAus }) : "gilt",
      board: boardNeu && vorher.board ? vergleiche({ h: summe(boardText(vorher.board)), at: v.boardAt, verlauf: vorher.boardVerlauf }, { h: boardH, basis: basis.board, aus: basis.boardAus }) : "gilt",
    };
    const mit = (u: string) => (["text", "board"] as const).filter((k) => urteil[k] === u);
    if (mit("gilt").length < 2) throw new Konflikt("Auf einem anderen Gerät gibt es eine neuere Fassung.", mit("andere"), { fortgesetzt: mit("fortgesetzt"), ich: ichStand(x) });
    const jetzt = Date.now();
    const textAt = textNeu ? Math.max(jetzt, v.textAt + 1) : v.textAt;
    const boardAt = boardNeu ? Math.max(jetzt, v.boardAt + 1) : v.boardAt;
    const verlauf = (alt: Verlauf | undefined, h: string, at: number, aus: [string, string][]) => (basis.tab ? verlaufMit(alt, [basis.tab, h, at], aus) : alt);
    const entwurf: Entwurf = {
      text: text ?? vorher.text,
      board: board === undefined ? vorher.board : board,
      modell: modell === undefined ? vorher.modell : modell,
      at: jetzt,
      textAt,
      boardAt,
      textVerlauf: textNeu ? verlauf(vorher.textVerlauf, textH, textAt, basis.textAus) : vorher.textVerlauf,
      boardVerlauf: boardNeu ? verlauf(vorher.boardVerlauf, boardH, boardAt, basis.boardAus) : vorher.boardVerlauf,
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

// ---------------------------------------------------------------------------
// Raumstand: Modell, Markierungen im Material, Wortkarten, freie Notizen, Gestaltung
// ---------------------------------------------------------------------------

/** Die Inhalte liegen neben dem Eintrag der Person: Die Übersicht der Lehrkraft liest sie so nie mit */
interface Raumstand {
  v: 1;
  teile: Record<string, string>;
}
const TEIL = /^(modell-[a-z]{2,20}|wortkarten|gestaltung|notizen|material-[A-Za-z0-9_-]{4,40})$/;

/** Ein Teil des Raumstands mit seiner Version (für ein anderes Gerät) */
export async function raumteil(a: Auftrag, x: Schueler, teil: unknown): Promise<{ inhalt: string | null } & Partial<RaumVersion>> {
  if (typeof teil !== "string" || !TEIL.test(teil)) throw new Ungueltig("teil", "Ungültige Anfrage");
  // Inhalt und Version zusammen lesen: Das andere Gerät speichert vielleicht gerade
  return gesperrt(datei(a, x.id), async () => {
    const version = (await schueler(a, x.id))?.raum?.[teil];
    const inhalt = version ? ((await lies<Raumstand>(raumPfad(a, x.id)))?.teile[teil] ?? null) : null;
    return { inhalt, ...version };
  });
}

/**
 * Einen Teil des Raumstands speichern. Für die Lehrkraft ist er nicht sichtbar – er ist da, damit
 * zu Hause weitergeht, was in der Schule begonnen wurde. Wie bei Text und Whiteboard überschreibt
 * ein Gerät nichts Neueres von einem anderen.
 */
export async function raumteilSpeichern(a: Auftrag, sid: string, e: { teil?: unknown; inhalt?: unknown; basis?: unknown; linie?: unknown }): Promise<RaumVersion> {
  const { teil, inhalt } = e;
  if (typeof teil !== "string" || !TEIL.test(teil)) throw new Ungueltig("teil", "Ungültige Anfrage");
  if (typeof inhalt !== "string" || !inhalt) throw new Ungueltig("inhalt", "Ungültige Anfrage");
  const bytes = Buffer.byteLength(inhalt);
  if (bytes > GRENZEN.raumteil) throw new Ungueltig("inhalt", "Das ist zu groß zum Speichern (zu viele Bilder).");
  try {
    if (typeof JSON.parse(inhalt) !== "object") throw new Error();
  } catch {
    throw new Ungueltig("inhalt", "Ungültige Anfrage");
  }
  const basis = typeof e.basis === "number" && Number.isFinite(e.basis) ? e.basis : 0;
  const von = typeof e.linie === "string" && /^[A-Za-z0-9_-]{6,24}$/.test(e.linie) ? e.linie : undefined;
  const version = await gesperrt(datei(a, sid), async () => {
    const x = await schueler(a, sid);
    if (!x) throw new Ungueltig("id", "Nicht angemeldet");
    const alt = x.raum?.[teil];
    const d = (await lies<Raumstand>(raumPfad(a, sid))) ?? { v: 1, teile: {} };
    if (alt && d.teile[teil] === inhalt) return alt;
    // `von` gleich: Dieselbe Arbeitslinie hat zuletzt gespeichert, nur die Antwort ging verloren
    if (alt && basis < alt.at && (!von || alt.von !== von)) throw new Konflikt("Auf einem anderen Gerät gibt es eine neuere Fassung.", [teil], { version: alt });
    const teile = { ...d.teile, [teil]: inhalt };
    const andere = Object.entries(d.teile).reduce((n, [k, v]) => n + (k === teil ? 0 : Buffer.byteLength(v)), 0);
    if (andere + bytes > GRENZEN.raumstand || Object.keys(teile).length > GRENZEN.raumteile) throw new Ungueltig("inhalt", "Das ist zu groß zum Speichern (zu viele Bilder).");
    const jetzt = Date.now();
    const at = Math.max(jetzt, (alt?.at ?? 0) + 1);
    const neu: RaumVersion = { at, ...(von ? { von, verlauf: verlaufMit(alt?.verlauf, [von, summe(inhalt), at]) } : {}) };
    await schreib(raumPfad(a, sid), { v: 1, teile } satisfies Raumstand);
    await schreib(datei(a, sid), { ...x, aktiv: jetzt, raum: { ...x.raum, [teil]: neu } } satisfies Schueler);
    return neu;
  });
  await aktivitaet(a.id);
  return version;
}

/** Was die Lehrkraft über die Aufgaben einer Person sieht (Entwürfe nur als „arbeitet daran“) */
export function lehrkraftSicht(x: Schueler) {
  return Object.fromEntries(Object.entries(x.aufgaben).map(([tid, st]) => [tid, { status: st.status, abgabe: st.abgabe, rueckmeldung: st.rueckmeldung, arbeitet: !!st.entwurf && st.status !== "approved" }]));
}

/**
 * Rückmeldung der Lehrkraft: bestanden oder überarbeiten (mit Kommentar). `gesehen` ist der
 * Zeitpunkt der Abgabe, die die Lehrkraft vor sich hat: Kam inzwischen eine neue, gilt die
 * Rückmeldung nicht ungesehen für sie.
 */
export async function rueckmelden(a: Auftrag, sid: string, tid: string, e: { status?: unknown; text?: unknown; gesehen?: unknown }) {
  if (!a.aufgaben.some((t) => t.id === tid)) throw new Ungueltig("aufgabe", "Aufgabe nicht gefunden");
  const status = e.status as Status;
  if (status !== "approved" && status !== "revise" && status !== "submitted") throw new Ungueltig("status", "Status ungültig");
  const text = sauber(e.text ?? "", GRENZEN.rueckmeldung, "Rückmeldung", { zeilen: true, leer: true });
  const neu = await gesperrt(datei(a, sid), async () => {
    const x = await schueler(a, sid);
    if (!x) throw new Ungueltig("id", "Nicht gefunden");
    const alt = x.aufgaben[tid] ?? LEER;
    if (typeof e.gesehen === "number" && alt.abgabe && alt.abgabe.at !== e.gesehen) throw new Konflikt(`${x.name} hat inzwischen neu abgegeben. Bitte sehen Sie sich zuerst die neue Fassung an.`, ["abgabe"], { aufgaben: lehrkraftSicht(x) });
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
