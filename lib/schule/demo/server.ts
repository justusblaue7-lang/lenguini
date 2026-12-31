/**
 * Test-Server im Browser: beantwortet die Schnittstellen des Schulservers (/api/schule/…) aus der
 * Ablage dieses Browsers. Gleiche Antworten, Prüfungen und Konfliktregeln wie lib/schule/server/* –
 * nur mit genau einer Lehrkraft, ohne Passwort, Sitzungen und Drosselung. Nichts verlässt den Browser.
 * In der Demo ist nur das Politik-Bankett freigeschaltet (schalter.ts).
 */
import {
  AUFBEWAHRUNG_STANDARD,
  CODE_LAENGE,
  CODE_ZEICHEN,
  GRENZEN,
  WEITER_LAENGE,
  codeNormal,
  istVollstaendig,
  loeschtAm,
  type AufgabeStand,
  type Auftrag,
  type AuftragEingabe,
  type AuftragOeffentlich,
  type Entwurf,
  type IchStand,
  type LehrkraftOeffentlich,
  type RaumVersion,
  type Schueler,
  type Status,
  type Vorlage,
} from "../typen";
import { Konflikt, Ungueltig, auftragEingabe, dateiOrdnung, fensterKennung, modellStand, sauber, schuelerName, selbesFenster } from "../pruefen";
import { summe } from "../summe";
import { elemente, tabKennung, textSumme, vergleiche, verlaufMit, vorgaengerAus, type Verlauf } from "../verlauf";
import { beispielAufgaben } from "../raum";
import { vorlageAendern, vorlageFuer, vorlageKopie, vorlageOeffentlich } from "../vorlage";
import { LS, alleAb, allesLeeren, exklusiv, hole, lege, weg, wegAb } from "./ablage";
import { DEMO_RAUM } from "./schalter";
import { GETEILT, auspacken, gepacktAusAdresse, linkAnhang, packen } from "./link";

type Schule = { name: string; kontakt: string; erstellt: number };
type Raumstand = { v: 1; teile: Record<string, string> };

const K = {
  schule: "schule",
  lk: "lehrkraft",
  auftrag: (id: string) => `auftrag/${id}`,
  datei: (a: string, d: string) => `datei/${a}/${d}`,
  schueler: (a: string, s: string) => `abgabe/${a}/${s}`,
  bild: (a: string, s: string, t: string) => `bild/${a}/${s}/${t}`,
  raum: (a: string, s: string) => `raum/${a}/${s}`,
  /** Auftrag, der über einen Link auf dieses Gerät kam: Name der Lehrkraft und der gepackte Stand */
  geteilt: (a: string) => `geteilt/${a}`,
};
type Geteilt = { name: string; gepackt: string };

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------

const ENC = new TextEncoder();
const bytes = (s: string) => ENC.encode(s).length;
const ID_ZEICHEN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function zufall(n: number, zeichen: string) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, (x) => zeichen[x % zeichen.length]).join("");
}
const neueId = () => zufall(12, ID_ZEICHEN);
const istId = (s: string) => /^[A-Za-z0-9_-]{4,40}$/.test(s);

const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fehler = (status: number, meldung: string, feld?: string) => json({ fehler: meldung, ...(feld ? { feld } : {}) }, status);

async function koerper(req: Request): Promise<Record<string, unknown>> {
  const d = JSON.parse((await req.text()) || "{}") as unknown;
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new Ungueltig("koerper", "Ungültige Anfrage");
  return d as Record<string, unknown>;
}

function raumPruefen(raum: string) {
  if (raum !== DEMO_RAUM) throw new Ungueltig("raum", "Im Test-Server ist das Politik-Bankett freigeschaltet – die anderen Räume sind gesperrt.");
}

// ---------------------------------------------------------------------------
// Schule und Lehrkraft (eine einzige, immer angemeldet)
// ---------------------------------------------------------------------------

const lehrkraft = () => hole<LehrkraftOeffentlich>(K.lk);
const schule = () => hole<Schule>(K.schule);

async function status() {
  const [lk, s] = await Promise.all([lehrkraft(), schule()]);
  return { einrichtung: !lk, schule: s?.name ?? null, kontakt: s?.kontakt ?? null, adresse: null, lehrkraft: lk };
}

/** Test-Server anlegen: Schule und Konto der Lehrkraft */
export async function einrichten(e: { schule?: unknown; name?: unknown; kontakt?: unknown }) {
  const name = sauber(e.name, 60, "Anzeigename");
  const s = sauber(e.schule, 120, "Name der Schule");
  const kontakt = sauber(e.kontakt ?? "", 300, "Datenschutz-Kontakt", { zeilen: true, leer: true });
  return exklusiv(async () => {
    const da = await lehrkraft();
    if (da) return da;
    const jetzt = Date.now();
    const lk: LehrkraftOeffentlich = { id: neueId(), name, login: "test", admin: true, erstellt: jetzt };
    await lege(K.schule, { name: s, kontakt, erstellt: jetzt } satisfies Schule);
    await lege(K.lk, lk);
    return lk;
  });
}

export async function testServerVorhanden() {
  try {
    return !!(await lehrkraft());
  } catch {
    return false;
  }
}

/** Test-Server mit allen Aufträgen, Materialien und Abgaben löschen */
export async function testServerLoeschen() {
  await exklusiv(() => allesLeeren());
}

// ---------------------------------------------------------------------------
// Aufträge
// ---------------------------------------------------------------------------

async function alleAuftraege() {
  return (await alleAb<Auftrag>("auftrag/")).filter((a) => a?.v === 1);
}

async function auftrag(id: string) {
  return istId(id) ? hole<Auftrag>(K.auftrag(id)) : null;
}

/** Aufträge der Lehrkraft dieses Browsers (ohne die, die über einen Link hierherkamen) */
async function eigeneAuftraege() {
  return (await alleAuftraege()).filter((a) => a.lk !== GETEILT);
}

async function auftragZumCode(c: string) {
  if (!/^[a-z0-9]{6,12}$/.test(c)) return null;
  return (await alleAuftraege()).find((a) => a.code === c) ?? null;
}

async function freierCode() {
  const vergeben = new Set((await alleAuftraege()).map((a) => a.code));
  for (;;) {
    const c = zufall(CODE_LAENGE, CODE_ZEICHEN);
    if (!vergeben.has(c)) return c;
  }
}

async function anlegen(lk: LehrkraftOeffentlich, eingabe: unknown) {
  const e = auftragEingabe(eingabe);
  raumPruefen(e.raum);
  return exklusiv(async () => {
    if ((await alleAuftraege()).length >= GRENZEN.auftraege) throw new Ungueltig("auftraege", `Höchstens ${GRENZEN.auftraege} Aufträge`);
    const jetzt = Date.now();
    const a: Auftrag = { v: 1, id: neueId(), code: await freierCode(), lk: lk.id, ...e, dateien: [], erstellt: jetzt, geaendert: jetzt, aktiv: jetzt, stand: 0 };
    await lege(K.auftrag(a.id), a);
    return a;
  });
}

async function aendern(id: string, eingabe: unknown, von: { stand?: number; fenster?: string }) {
  const e = auftragEingabe(eingabe);
  raumPruefen(e.raum);
  const fenster = fensterKennung(von.fenster);
  return exklusiv(async () => {
    const a = await auftrag(id);
    if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
    const stand = a.stand ?? 0;
    if (von.stand !== undefined && von.stand !== stand && !selbesFenster(a.fenster, fenster)) throw new Konflikt("Dieser Auftrag wurde inzwischen in einem anderen Fenster geändert.", ["auftrag"], { auftrag: a });
    const jetzt = Date.now();
    const neu: Auftrag = { ...a, ...e, vorlage: vorlageFuer(a.vorlage, e.aufgaben), stand: stand + 1, fenster, geaendert: jetzt, aktiv: jetzt };
    await lege(K.auftrag(id), neu);
    return neu;
  });
}

/** Auftrag ändern, unter Sperre, sonst unverändert lassen */
async function mitAuftrag(id: string, f: (a: Auftrag) => Promise<Auftrag> | Auftrag) {
  return exklusiv(async () => {
    const a = await auftrag(id);
    if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
    const neu = await f(a);
    await lege(K.auftrag(id), neu);
    return neu;
  });
}

async function kopieren(id: string) {
  return exklusiv(async () => {
    const a = await auftrag(id);
    if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
    if ((await alleAuftraege()).length >= GRENZEN.auftraege) throw new Ungueltig("auftraege", `Höchstens ${GRENZEN.auftraege} Aufträge`);
    const jetzt = Date.now();
    const zusatz = " (Kopie)";
    const ids = new Map(a.aufgaben.map((t) => [t.id, neueId()]));
    const neu: Auftrag = {
      ...a,
      id: neueId(),
      code: await freierCode(),
      titel: a.titel.slice(0, GRENZEN.titel - zusatz.length) + zusatz,
      aufgaben: a.aufgaben.map((t) => ({ ...t, id: ids.get(t.id)! })),
      vorlage: vorlageKopie(a.vorlage, ids),
      dateien: [],
      offen: true,
      bis: null,
      erstellt: jetzt,
      geaendert: jetzt,
      aktiv: jetzt,
      stand: 0,
      fenster: undefined,
    };
    for (const d of a.dateien) {
      const inhalt = await hole<ArrayBuffer>(K.datei(a.id, d.id));
      if (!inhalt) continue;
      const nd = { ...d, id: neueId(), at: jetzt };
      await lege(K.datei(neu.id, nd.id), inhalt);
      neu.dateien.push(nd);
    }
    await lege(K.auftrag(neu.id), neu);
    return neu;
  });
}

async function entferne(id: string) {
  await weg(K.auftrag(id));
  for (const p of ["datei", "abgabe", "bild", "raum"]) await wegAb(`${p}/${id}/`);
}

async function oeffentlicheAnsicht(a: Auftrag): Promise<AuftragOeffentlich> {
  const lk = a.lk === GETEILT ? await hole<Geteilt>(K.geteilt(a.id)) : await lehrkraft();
  return {
    code: a.code,
    titel: a.titel,
    klasse: a.klasse,
    raum: a.raum,
    sprache: a.sprache,
    aufgaben: a.aufgaben.filter(istVollstaendig),
    whiteboard: a.whiteboard,
    modell: a.modell,
    dateien: a.dateien.map((d) => ({ id: d.id, name: d.name, groesse: d.groesse })),
    offen: a.offen,
    bis: a.bis,
    lehrkraft: lk?.name ?? "",
    aufbewahrung: a.aufbewahrung ?? AUFBEWAHRUNG_STANDARD,
    loeschtAm: loeschtAm(a),
    ...(a.vorlage ? { vorlage: vorlageOeffentlich(a.vorlage, a.aufgaben) } : {}),
  };
}

async function aktivitaet(id: string) {
  const a = await auftrag(id);
  if (a && Date.now() - a.aktiv > 10 * 60 * 1000) await lege(K.auftrag(id), { ...a, aktiv: Date.now() });
}

const PDF_ANFANG = ENC.encode("%PDF-");

function enthaelt(b: Uint8Array, muster: Uint8Array) {
  outer: for (let i = 0; i + muster.length <= b.length; i++) {
    for (let j = 0; j < muster.length; j++) if (b[i + j] !== muster[j]) continue outer;
    return true;
  }
  return false;
}

async function dateiHinzufuegen(id: string, nameRoh: string, inhalt: ArrayBuffer) {
  const b = new Uint8Array(inhalt);
  if (b.length > GRENZEN.datei) throw new Ungueltig("datei", "Die Datei ist zu groß (höchstens 20 MB).");
  if (b.length < 64 || !enthaelt(b.subarray(0, 1024), PDF_ANFANG)) throw new Ungueltig("datei", "Das ist keine PDF-Datei.");
  const name = sauber(nameRoh || "Material.pdf", GRENZEN.dateiname, "Dateiname").replace(/[\\/]/g, "-");
  return mitAuftrag(id, async (a) => {
    if (a.dateien.length >= GRENZEN.dateien) throw new Ungueltig("datei", `Höchstens ${GRENZEN.dateien} Dateien je Auftrag`);
    const gesamt = a.dateien.reduce((s, d) => s + d.groesse, 0) + b.length;
    if (gesamt > GRENZEN.dateienGesamt) throw new Ungueltig("datei", "Das Bücherregal dieses Auftrags ist voll (150 MB).");
    const d = { id: neueId(), name, groesse: b.length, at: Date.now() };
    await lege(K.datei(a.id, d.id), inhalt);
    return { ...a, dateien: [...a.dateien, d], geaendert: Date.now() };
  });
}

async function dateiAntwort(a: Auftrag, dateiId: string) {
  if (!a.dateien.some((d) => d.id === dateiId)) return fehler(404, "Datei nicht gefunden");
  const inhalt = await hole<ArrayBuffer>(K.datei(a.id, dateiId));
  return inhalt ? new Response(new Blob([inhalt], { type: "application/pdf" }), { headers: { "Content-Type": "application/pdf" } }) : fehler(404, "Datei nicht gefunden");
}

// ---------------------------------------------------------------------------
// Lernende (Gerät = Eintrag in localStorage statt Cookie)
// ---------------------------------------------------------------------------

type Geraet = { sid: string; geteilt: boolean };
const geraetKey = (code: string) => `${LS}geraet-${code}`;

function geraet(code: string): Geraet | null {
  try {
    const g = JSON.parse(localStorage.getItem(geraetKey(code)) ?? "null") as Geraet | null;
    return g && typeof g.sid === "string" ? g : null;
  } catch {
    return null;
  }
}
function geraetSetzen(code: string, g: Geraet | null) {
  try {
    if (g) localStorage.setItem(geraetKey(code), JSON.stringify(g));
    else localStorage.removeItem(geraetKey(code));
  } catch {
    /* kein localStorage */
  }
}

async function schuelerAus(a: Auftrag) {
  const g = geraet(a.code);
  return g && istId(g.sid) ? hole<Schueler>(K.schueler(a.id, g.sid)) : null;
}
const alleSchueler = async (a: Auftrag) => (await alleAb<Schueler>(`abgabe/${a.id}/`)).filter((x) => x?.v === 1).sort((x, y) => x.name.localeCompare(y.name, "de"));

/** Der Tab nennt die Person, für die er spricht; ist inzwischen jemand anderes angemeldet, passt sie nicht */
const istAnderePerson = (x: { id: string }, gemeint: unknown) => gemeint !== undefined && gemeint !== null && gemeint !== "" && gemeint !== x.id;
const ANDERE = "Auf diesem Gerät ist inzwischen jemand anderes angemeldet.";

async function schuelerLoeschen(a: Auftrag, sid: string) {
  await weg(K.schueler(a.id, sid));
  await weg(K.raum(a.id, sid));
  await wegAb(`bild/${a.id}/${sid}/`);
}

const LEER: AufgabeStand = { status: "open", entwurf: null, abgabe: null, rueckmeldung: null };

function versionen(e: Entwurf) {
  return { textAt: e.textAt ?? e.at, boardAt: e.boardAt ?? (e.board ? e.at : 0) };
}
const boardText = (b: string | null) => JSON.stringify(elemente(b));

function basisAus(v: unknown) {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const z = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : undefined);
  return { text: z(o.text), board: z(o.board), tab: tabKennung(o.tab), textAus: vorgaengerAus(o.textAus), boardAus: vorgaengerAus(o.boardAus) };
}

function ichStand(x: Schueler): IchStand {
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

function boardVon(x: Schueler, tid: string) {
  const e = x.aufgaben[tid]?.entwurf;
  return { board: e?.board ?? null, at: e ? versionen(e).boardAt : 0 };
}

function lehrkraftSicht(x: Schueler) {
  return Object.fromEntries(Object.entries(x.aufgaben).map(([tid, st]) => [tid, { status: st.status, abgabe: st.abgabe, rueckmeldung: st.rueckmeldung, arbeitet: !!st.entwurf && st.status !== "approved" }]));
}

async function beitreten(a: Auftrag, nameRoh: unknown, geteilt: boolean) {
  const name = schuelerName(nameRoh);
  return exklusiv(async () => {
    if ((await alleSchueler(a)).length >= GRENZEN.schueler) throw new Ungueltig("name", "Dieser Auftrag hat schon zu viele Teilnehmende.");
    const weiter = zufall(WEITER_LAENGE, CODE_ZEICHEN);
    const jetzt = Date.now();
    const x: Schueler = { v: 1, id: neueId(), name, tokens: [], weiter, erstellt: jetzt, aktiv: jetzt, aufgaben: {} };
    await lege(K.schueler(a.id, x.id), x);
    await aktivitaet(a.id);
    geraetSetzen(a.code, { sid: x.id, geteilt });
    return { schueler: x, weiter };
  });
}

async function weiterarbeiten(a: Auftrag, codeRoh: unknown, geteilt: boolean) {
  const c = typeof codeRoh === "string" ? codeRoh.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  if (c.length !== WEITER_LAENGE) return null;
  const x = (await alleSchueler(a)).find((y) => y.weiter === c);
  if (!x) return null;
  geraetSetzen(a.code, { sid: x.id, geteilt });
  return x;
}

const PNG_ANFANG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngAus(daten: string) {
  const roh = atob(daten.slice(22));
  const b = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i++) b[i] = roh.charCodeAt(i);
  return b;
}

/** Entwurf speichern oder abgeben – wie lib/schule/server/abgaben.ts */
async function speichern(a: Auftrag, sid: string, tid: string, e: { text?: unknown; board?: unknown; modell?: unknown; bild?: unknown; abgeben?: unknown; basis?: unknown }) {
  if (!a.aufgaben.some((t) => t.id === tid)) throw new Ungueltig("aufgabe", "Diese Aufgabe gibt es nicht mehr.");
  const text = e.text === undefined ? undefined : sauber(e.text, GRENZEN.text, "Text", { zeilen: true, leer: true });
  let board: string | null | undefined;
  if (e.board === null || e.board === "") board = null;
  else if (e.board !== undefined) {
    if (typeof e.board !== "string") throw new Ungueltig("board", "Whiteboard ungültig");
    if (bytes(e.board) > GRENZEN.board) throw new Ungueltig("board", "Das Whiteboard ist zu groß (zu viele Bilder).");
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
  let bild: Uint8Array | null = null;
  if (abgeben && typeof e.bild === "string" && e.bild.startsWith("data:image/png;base64,")) {
    bild = pngAus(e.bild);
    if (bild.length > GRENZEN.bild) throw new Ungueltig("bild", "Das Bild des Whiteboards ist zu groß.");
    if (!PNG_ANFANG.every((x, i) => bild![i] === x)) throw new Ungueltig("bild", "Bild ungültig");
  }
  if (abgeben && !a.offen) throw new Ungueltig("offen", "Abgaben sind für diesen Auftrag geschlossen.");

  const neu = await exklusiv(async () => {
    const x = await hole<Schueler>(K.schueler(a.id, sid));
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
    if (mit("gilt").length < 2) throw new Konflikt("In einem anderen Tab gibt es eine neuere Fassung.", mit("andere"), { fortgesetzt: mit("fortgesetzt"), ich: ichStand(x) });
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
      if (bild) await lege(K.bild(a.id, sid, tid), bild.slice().buffer);
      else await weg(K.bild(a.id, sid, tid));
      st.abgabe = { text: entwurf.text, bild: !!bild, modell: entwurf.modell, at: jetzt };
      st.status = "submitted";
    }
    const y: Schueler = { ...x, aktiv: jetzt, aufgaben: { ...x.aufgaben, [tid]: st } };
    await lege(K.schueler(a.id, sid), y);
    await aktivitaet(a.id);
    return y;
  });
  return neu;
}

const TEIL = /^(modell-[a-z]{2,20}|wortkarten|gestaltung|notizen|material-[A-Za-z0-9_-]{4,40})$/;

async function raumteil(a: Auftrag, x: Schueler, teil: unknown) {
  if (typeof teil !== "string" || !TEIL.test(teil)) throw new Ungueltig("teil", "Ungültige Anfrage");
  const version = x.raum?.[teil];
  const inhalt = version ? ((await hole<Raumstand>(K.raum(a.id, x.id)))?.teile[teil] ?? null) : null;
  return { inhalt, ...version };
}

async function raumteilSpeichern(a: Auftrag, sid: string, e: { teil?: unknown; inhalt?: unknown; basis?: unknown; linie?: unknown }): Promise<RaumVersion> {
  const { teil, inhalt } = e;
  if (typeof teil !== "string" || !TEIL.test(teil)) throw new Ungueltig("teil", "Ungültige Anfrage");
  if (typeof inhalt !== "string" || !inhalt) throw new Ungueltig("inhalt", "Ungültige Anfrage");
  const n = bytes(inhalt);
  if (n > GRENZEN.raumteil) throw new Ungueltig("inhalt", "Das ist zu groß zum Speichern (zu viele Bilder).");
  try {
    if (typeof JSON.parse(inhalt) !== "object") throw new Error();
  } catch {
    throw new Ungueltig("inhalt", "Ungültige Anfrage");
  }
  const basis = typeof e.basis === "number" && Number.isFinite(e.basis) ? e.basis : 0;
  const von = typeof e.linie === "string" && /^[A-Za-z0-9_-]{6,24}$/.test(e.linie) ? e.linie : undefined;
  return exklusiv(async () => {
    const x = await hole<Schueler>(K.schueler(a.id, sid));
    if (!x) throw new Ungueltig("id", "Nicht angemeldet");
    const alt = x.raum?.[teil];
    const d = (await hole<Raumstand>(K.raum(a.id, sid))) ?? { v: 1, teile: {} };
    if (alt && d.teile[teil] === inhalt) return alt;
    if (alt && basis < alt.at && (!von || alt.von !== von)) throw new Konflikt("In einem anderen Tab gibt es eine neuere Fassung.", [teil], { version: alt });
    const teile = { ...d.teile, [teil]: inhalt };
    const andere = Object.entries(d.teile).reduce((s, [k, v]) => s + (k === teil ? 0 : bytes(v)), 0);
    if (andere + n > GRENZEN.raumstand || Object.keys(teile).length > GRENZEN.raumteile) throw new Ungueltig("inhalt", "Das ist zu groß zum Speichern (zu viele Bilder).");
    const jetzt = Date.now();
    const at = Math.max(jetzt, (alt?.at ?? 0) + 1);
    const neu: RaumVersion = { at, ...(von ? { von, verlauf: verlaufMit(alt?.verlauf, [von, summe(inhalt), at]) } : {}) };
    await lege(K.raum(a.id, sid), { v: 1, teile } satisfies Raumstand);
    await lege(K.schueler(a.id, sid), { ...x, aktiv: jetzt, raum: { ...x.raum, [teil]: neu } } satisfies Schueler);
    await aktivitaet(a.id);
    return neu;
  });
}

async function rueckmelden(a: Auftrag, sid: string, tid: string, e: { status?: unknown; text?: unknown; gesehen?: unknown }) {
  if (!a.aufgaben.some((t) => t.id === tid)) throw new Ungueltig("aufgabe", "Aufgabe nicht gefunden");
  const status = e.status as Status;
  if (status !== "approved" && status !== "revise" && status !== "submitted") throw new Ungueltig("status", "Status ungültig");
  const text = sauber(e.text ?? "", GRENZEN.rueckmeldung, "Rückmeldung", { zeilen: true, leer: true });
  return exklusiv(async () => {
    const x = await hole<Schueler>(K.schueler(a.id, sid));
    if (!x) throw new Ungueltig("id", "Nicht gefunden");
    const alt = x.aufgaben[tid] ?? LEER;
    if (typeof e.gesehen === "number" && alt.abgabe && alt.abgabe.at !== e.gesehen) throw new Konflikt(`${x.name} hat inzwischen neu abgegeben. Bitte sehen Sie sich zuerst die neue Fassung an.`, ["abgabe"], { aufgaben: lehrkraftSicht(x) });
    const y: Schueler = { ...x, aufgaben: { ...x.aufgaben, [tid]: { ...alt, status, rueckmeldung: text ? { text, at: Date.now() } : null } } };
    await lege(K.schueler(a.id, sid), y);
    await aktivitaet(a.id);
    return y;
  });
}

// ---------------------------------------------------------------------------
// Auftrag im Link (link.ts): Lernende öffnen ihn auf ihrem eigenen Gerät
// ---------------------------------------------------------------------------

/** Was im Link steckt: Inhalt des Auftrags, Vorlage und Name der Lehrkraft – kein Material, keine Abgaben */
type LinkAuftrag = { v: 1; id: string; code: string; n: string; e: AuftragEingabe; vorlage?: Vorlage; erstellt: number; geaendert: number };

/** Link für die Lernenden: /a/<code>#t=<gepackter Auftrag> */
export async function teilLink(id: string, herkunft: string): Promise<string> {
  const a = await auftrag(id);
  if (!a || a.lk === GETEILT) throw new Error("Auftrag nicht gefunden");
  const lk = await lehrkraft();
  const { titel, klasse, raum, sprache, aufgaben, whiteboard, modell, offen, bis, aufbewahrung } = a;
  const daten: LinkAuftrag = {
    v: 1,
    id: a.id,
    code: a.code,
    n: lk?.name ?? "",
    e: { titel, klasse, raum, sprache, aufgaben, whiteboard, modell, offen, bis, aufbewahrung },
    ...(a.vorlage ? { vorlage: vorlageOeffentlich(a.vorlage, a.aufgaben) } : {}),
    erstellt: a.erstellt,
    geaendert: a.geaendert,
  };
  return `${herkunft}/a/${a.code}${linkAnhang(await packen(daten))}`;
}

/** je Seite nur einmal auspacken */
const ausgepackt = new Map<string, Promise<void>>();

/** Steckt ein Auftrag in der Adresse, legt ihn dieses Gerät an – oder bringt ihn auf den Stand des Links */
function ausLink(code: string): Promise<void> {
  const gepackt = gepacktAusAdresse();
  if (!gepackt) return Promise.resolve();
  const schluessel = `${code}:${gepackt}`;
  let p = ausgepackt.get(schluessel);
  if (!p) {
    p = linkEinlesen(code, gepackt).catch((e) => console.warn("[test-server] Link nicht lesbar", e));
    ausgepackt.set(schluessel, p);
  }
  return p;
}

async function linkEinlesen(code: string, gepackt: string) {
  const roh = (await auspacken(gepackt)) as Partial<LinkAuftrag> | null;
  if (!roh || roh.v !== 1 || typeof roh.id !== "string" || !istId(roh.id) || roh.code !== code) return;
  const e = auftragEingabe(roh.e);
  if (e.raum !== DEMO_RAUM) return;
  // Vorlage mit denselben Prüfungen wie beim Speichern – was nicht passt, fällt weg
  let vorlage: Vorlage | undefined;
  for (const [tid, board] of Object.entries(roh.vorlage?.boards ?? {})) {
    try {
      vorlage = vorlageAendern(vorlage, e.aufgaben, { teil: "board", tid, board });
    } catch {
      /* Whiteboard weglassen */
    }
  }
  if (roh.vorlage?.recall) {
    try {
      vorlage = vorlageAendern(vorlage, e.aufgaben, { teil: "recall", recall: roh.vorlage.recall });
    } catch {
      /* Recall weglassen */
    }
  }
  const name = sauber(roh.n ?? "", 60, "Anzeigename", { leer: true });
  const zeit = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : Date.now());
  await exklusiv(async () => {
    const da = await auftrag(roh.id!);
    // eigener Auftrag der Lehrkraft in diesem Browser: nichts überschreiben
    if (da && da.lk !== GETEILT) return;
    if ((await alleAuftraege()).some((x) => x.code === code && x.id !== roh.id)) return;
    if (da && (await hole<Geteilt>(K.geteilt(da.id)))?.gepackt === gepackt) return;
    const jetzt = Date.now();
    const neu: Auftrag = {
      v: 1,
      id: roh.id!,
      code,
      lk: GETEILT,
      ...e,
      dateien: [],
      erstellt: da?.erstellt ?? zeit(roh.erstellt),
      geaendert: zeit(roh.geaendert),
      aktiv: jetzt,
      stand: 0,
      ...(vorlage ? { vorlage } : {}),
    };
    await lege(K.auftrag(neu.id), neu);
    await lege(K.geteilt(neu.id), { name, gepackt } satisfies Geteilt);
  });
}

// ---------------------------------------------------------------------------
// Probeauftrag für „Lernenden-Seite ausprobieren“
// ---------------------------------------------------------------------------

/**
 * Code eines offenen Politik-Bankett-Auftrags mit Aufgaben – den neuesten nehmen oder einen
 * Probeauftrag mit Lenguinis Beispielprojekten anlegen (den Test-Server notfalls auch).
 */
export async function probeauftrag(): Promise<string> {
  const lk = (await lehrkraft()) ?? (await einrichten({ schule: "Testschule", name: "Ihre Lehrkraft" }));
  const da = (await eigeneAuftraege()).filter((a) => a.raum === DEMO_RAUM && a.offen && a.aufgaben.some(istVollstaendig)).sort((x, y) => y.geaendert - x.geaendert)[0];
  if (da) return da.code;
  const a = await anlegen(lk, {
    titel: "Politik-Bankett – Probeauftrag",
    klasse: "",
    raum: DEMO_RAUM,
    sprache: "en",
    aufgaben: beispielAufgaben(DEMO_RAUM, "en", neueId),
    whiteboard: { an: true, vorlage: "leer", thema: "" },
    modell: { an: true, szenario: "normal" },
    offen: true,
    bis: null,
    aufbewahrung: AUFBEWAHRUNG_STANDARD,
  });
  return a.code;
}

// ---------------------------------------------------------------------------
// Schnittstellen
// ---------------------------------------------------------------------------

/** Eine Anfrage an /api/schule/… beantworten */
export async function demoAntwort(req: Request): Promise<Response> {
  const u = new URL(req.url);
  let p: string[];
  try {
    p = u.pathname
      .replace(/^\/api\/schule\/?/, "")
      .split("/")
      .filter(Boolean)
      .map((s) => decodeURIComponent(s));
  } catch {
    return fehler(400, "Ungültige Anfrage");
  }
  try {
    return await beantworte(req.method.toUpperCase(), p, u.searchParams, req);
  } catch (e) {
    if (e instanceof Ungueltig) return fehler(400, e.message, e.feld);
    if (e instanceof Konflikt) return json({ fehler: e.message, konflikt: e.teile, ...e.daten }, 409);
    if (e instanceof SyntaxError) return fehler(400, "Ungültige Anfrage");
    console.error("[test-server]", e);
    const voll = e instanceof DOMException && e.name === "QuotaExceededError";
    return fehler(500, voll ? "Der Speicher dieses Browsers ist voll. Löschen Sie Material oder Aufträge im Test-Server." : "Das hat nicht geklappt. Bitte gleich noch einmal versuchen.");
  }
}

async function beantworte(m: string, p: string[], q: URLSearchParams, req: Request): Promise<Response> {
  const [a0, a1, a2, a3, a4, a5] = p;

  if (a0 === "status" && m === "GET") return json(await status());
  if (a0 === "einrichtung" && m === "POST") return json({ lehrkraft: await einrichten(await koerper(req)) });
  if (a0 === "abmelden") return json({ ok: true });
  if (a0 === "a" && a1) return lernende(m, codeNormal(a1), a2, a3, q, req);

  const lk = await lehrkraft();
  if (!lk) return fehler(401, "Nicht angemeldet");

  if (a0 === "ich" && p.length === 1) {
    if (m === "PATCH") {
      const b = await koerper(req);
      if (b.neu !== undefined) throw new Ungueltig("alt", "Im Test-Server gibt es kein Passwort.");
      await exklusiv(async () => {
        const ich = (await lehrkraft()) ?? lk;
        if (b.name !== undefined) await lege(K.lk, { ...ich, name: sauber(b.name, 60, "Anzeigename") });
        if (b.schule !== undefined || b.kontakt !== undefined) {
          const s = (await schule()) ?? { name: "", kontakt: "", erstellt: Date.now() };
          await lege(K.schule, {
            ...s,
            name: b.schule === undefined ? s.name : sauber(b.schule, 120, "Name der Schule"),
            kontakt: b.kontakt === undefined ? s.kontakt : sauber(b.kontakt, 300, "Datenschutz-Kontakt", { zeilen: true, leer: true }),
          });
        }
      });
    }
    const s = await schule();
    return json({ lehrkraft: await lehrkraft(), schule: s ? { name: s.name, kontakt: s.kontakt } : null });
  }
  if (a0 === "kollegium") return m === "GET" && p.length === 1 ? json({ liste: [lk] }) : fehler(400, "Im Test-Server gibt es nur Ihr Konto.");

  if (a0 !== "auftraege") return fehler(404, "Nicht gefunden");

  if (p.length === 1) {
    if (m === "POST") return json({ auftrag: await anlegen(lk, await koerper(req)) }, 201);
    const liste = await Promise.all(
      (await eigeneAuftraege())
        .sort((x, y) => y.geaendert - x.geaendert)
        .map(async (a) => {
          const s = await alleSchueler(a);
          const neu = s.reduce((n, x) => n + Object.values(x.aufgaben).filter((t) => t.status === "submitted").length, 0);
          return { id: a.id, code: a.code, titel: a.titel, klasse: a.klasse, raum: a.raum, sprache: a.sprache, aufgaben: a.aufgaben.length, dateien: a.dateien.length, offen: a.offen, bis: a.bis, geaendert: a.geaendert, schueler: s.length, neu, loeschtAm: loeschtAm(a) };
        }),
    );
    return json({ liste });
  }

  const a = await auftrag(a1);
  if (!a || a.lk === GETEILT) return fehler(404, "Auftrag nicht gefunden");

  if (p.length === 2) {
    if (m === "GET") return json({ auftrag: a });
    if (m === "DELETE") {
      await exklusiv(() => entferne(a.id));
      return json({ ok: true });
    }
    if (m === "PUT") {
      const stand = req.headers.get("x-stand") ?? "";
      return json({ auftrag: await aendern(a.id, await koerper(req), { stand: /^\d{1,12}$/.test(stand) ? Number(stand) : undefined, fenster: req.headers.get("x-fenster") ?? undefined }) });
    }
  }
  if (a2 === "kopie" && m === "POST") return json({ auftrag: await kopieren(a.id) }, 201);
  if (a2 === "vorlage" && p.length === 3 && m === "PUT") {
    const eingabe = await koerper(req);
    const neu = await mitAuftrag(a.id, (x) => ({ ...x, vorlage: vorlageAendern(x.vorlage, x.aufgaben, eingabe), geaendert: Date.now() }));
    return json({ vorlage: neu.vorlage ?? null });
  }
  if (a2 === "code" && m === "POST") return json({ auftrag: await mitAuftrag(a.id, async (x) => ({ ...x, code: await freierCode(), geaendert: Date.now() })) });

  if (a2 === "dateien") {
    if (p.length === 3 && m === "POST") {
      let name = "Material.pdf";
      try {
        name = decodeURIComponent(req.headers.get("x-dateiname") ?? name);
      } catch {
        /* Standardname */
      }
      return json({ auftrag: await dateiHinzufuegen(a.id, name, await req.arrayBuffer()) }, 201);
    }
    if (p.length === 3 && m === "PUT") {
      const ordnung = dateiOrdnung((await koerper(req)).dateien);
      return json({
        auftrag: await mitAuftrag(a.id, (x) => {
          const nach = new Map(ordnung.map((d, i) => [d.id, { name: d.name, i }]));
          const dateien = x.dateien.map((d) => ({ ...d, name: nach.get(d.id)?.name ?? d.name })).sort((y, z) => (nach.get(y.id)?.i ?? 999) - (nach.get(z.id)?.i ?? 999));
          return { ...x, dateien, geaendert: Date.now() };
        }),
      });
    }
    if (p.length === 4 && m === "GET") return dateiAntwort(a, a3);
    if (p.length === 4 && m === "DELETE")
      return json({
        auftrag: await mitAuftrag(a.id, async (x) => {
          if (!x.dateien.some((d) => d.id === a3)) throw new Ungueltig("datei", "Datei nicht gefunden");
          await weg(K.datei(x.id, a3));
          return { ...x, dateien: x.dateien.filter((d) => d.id !== a3), geaendert: Date.now() };
        }),
      });
  }

  if (a2 === "abgaben") {
    if (p.length === 3 && m === "GET") return json({ liste: (await alleSchueler(a)).map((x) => ({ id: x.id, name: x.name, erstellt: x.erstellt, aktiv: x.aktiv, aufgaben: lehrkraftSicht(x) })) });
    if (p.length === 3 && m === "DELETE") {
      await exklusiv(async () => {
        for (const k of ["abgabe", "bild", "raum"]) await wegAb(`${k}/${a.id}/`);
      });
      return json({ ok: true });
    }
    const sid = a3;
    if (!sid || !istId(sid)) return fehler(404, "Nicht gefunden");
    if (p.length === 6 && a4 === "bild" && m === "GET") {
      const b = a5 && istId(a5) ? await hole<ArrayBuffer>(K.bild(a.id, sid, a5)) : null;
      return b ? new Response(new Blob([b], { type: "image/png" }), { headers: { "Content-Type": "image/png" } }) : fehler(404, "Nicht gefunden");
    }
    if (p.length === 4 && m === "DELETE") {
      await exklusiv(() => schuelerLoeschen(a, sid));
      return json({ ok: true });
    }
    if (!(await hole<Schueler>(K.schueler(a.id, sid)))) return fehler(404, "Nicht gefunden");
    if (p.length === 4 && m === "PATCH") {
      const b = await koerper(req);
      return json({ aufgaben: lehrkraftSicht(await rueckmelden(a, sid, String(b.aufgabe ?? ""), { status: b.status, text: b.text, gesehen: b.gesehen })) });
    }
    if (p.length === 4 && m === "POST") {
      const weiter = zufall(WEITER_LAENGE, CODE_ZEICHEN);
      await exklusiv(async () => {
        const y = await hole<Schueler>(K.schueler(a.id, sid));
        if (y) await lege(K.schueler(a.id, sid), { ...y, weiter });
      });
      return json({ weiter });
    }
  }
  return fehler(404, "Nicht gefunden");
}

/** /a/<code>/… – die Seite der Lernenden (und das Projekttool der Lehrkraft, ?probe=) */
async function lernende(m: string, code: string, teil: string | undefined, aufgabe: string | undefined, q: URLSearchParams, req: Request): Promise<Response> {
  await ausLink(code);
  const a = await auftragZumCode(code);
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr). Prüfe den Link oder frag deine Lehrkraft.");
  const x = await schuelerAus(a);

  if (!teil && m === "GET") {
    // Vorschau nur im Projekttool des Editors – sonst probiert man hier die Seite der Lernenden aus
    const vorschau = !!(await lehrkraft()) && new URLSearchParams(window.location.search).has("probe");
    return json({ auftrag: await oeffentlicheAnsicht(a), ich: x ? ichStand(x) : null, geteilt: !!x && !!geraet(a.code)?.geteilt, vorschau });
  }

  if (teil === "beitreten" && m === "POST") {
    const b = await koerper(req);
    const geteilt = b.geteilt === true;
    if (b.weiter !== undefined) {
      const y = await weiterarbeiten(a, b.weiter, geteilt);
      return y ? json({ ich: ichStand(y) }) : fehler(400, "Dieser Code passt nicht. Prüfe ihn oder frag deine Lehrkraft.", "weiter");
    }
    if (!a.offen) return fehler(403, "Deine Lehrkraft hat diesen Auftrag geschlossen.");
    const r = await beitreten(a, b.name, geteilt);
    return json({ ich: ichStand(r.schueler), weiter: r.weiter }, 201);
  }

  if (teil === "datei" && aufgabe && m === "GET") return dateiAntwort(a, aufgabe);

  if (teil === "ich") {
    if (m === "GET") return x ? json({ ich: ichStand(x) }) : fehler(401, "Nicht angemeldet");
    if (m === "POST") {
      if (x && istAnderePerson(x, q.get("person"))) return fehler(401, "Nicht angemeldet");
      geraetSetzen(a.code, null);
      return json({ ok: true });
    }
    if (m === "DELETE") {
      if (!x || istAnderePerson(x, q.get("person"))) return fehler(401, "Nicht angemeldet");
      await exklusiv(() => schuelerLoeschen(a, x.id));
      geraetSetzen(a.code, null);
      return json({ ok: true });
    }
  }

  if (!x) return fehler(401, "Nicht angemeldet");

  if (teil === "aufgabe" && aufgabe) {
    if (m === "GET") return istAnderePerson(x, q.get("person")) ? fehler(401, ANDERE) : json(boardVon(x, aufgabe));
    if (m === "PUT") {
      const b = await koerper(req);
      if (istAnderePerson(x, b.person)) return fehler(401, ANDERE);
      const y = await speichern(a, x.id, aufgabe, { text: b.text, board: b.board, modell: b.modell, bild: b.bild, abgeben: b.abgeben, basis: b.basis });
      return json({ ich: ichStand(y) });
    }
  }

  if (teil === "raum") {
    if (m === "GET") return istAnderePerson(x, q.get("person")) ? fehler(401, ANDERE) : json(await raumteil(a, x, q.get("teil")));
    if (m === "PUT") {
      const b = await koerper(req);
      if (istAnderePerson(x, b.person)) return fehler(401, ANDERE);
      return json({ version: await raumteilSpeichern(a, x.id, { teil: b.teil, inhalt: b.inhalt, basis: b.basis, linie: b.linie }) });
    }
  }
  return fehler(404, "Nicht gefunden");
}
