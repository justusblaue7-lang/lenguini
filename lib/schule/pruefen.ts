/**
 * Eingaben prüfen und bereinigen – alles, was von außen kommt, läuft hier durch, bevor es
 * gespeichert wird. Ohne Abhängigkeiten, damit es auf dem Server und in Tests gleich läuft.
 */
import type { RoomId } from "../situation-rooms/rooms";
import type { TargetLang } from "../situation-rooms/vocab";
import { objektIn, RAUM_IDS, SPRACHEN } from "./raum";
import { istOperator } from "../situation-rooms/operatoren";
import { AUFBEWAHRUNG, GRENZEN, type AuftragAufgabe, type AuftragEingabe, type Bearbeitung, type DateiOrdnung, type Hilfe, type ModellStand, type Status } from "./typen";
import { textNormal } from "./verlauf";

export class Ungueltig extends Error {
  feld: string;
  constructor(feld: string, message: string) {
    super(message);
    this.name = "Ungueltig";
    this.feld = feld;
  }
}

/**
 * Ein anderes Gerät oder Fenster hat inzwischen gespeichert (HTTP 409). `teile` sagt, was betroffen
 * ist; `daten` ist der aktuelle Stand, damit die Seite ohne Nachladen fragen kann.
 */
export class Konflikt extends Error {
  teile: string[];
  daten: Record<string, unknown>;
  constructor(message: string, teile: string[], daten: Record<string, unknown>) {
    super(message);
    this.name = "Konflikt";
    this.teile = teile;
    this.daten = daten;
  }
}

/** Kennung eines Fensters: Zufallswert je geöffneter Seite und laufende Nummer der Speicherung */
export function fensterKennung(v: unknown): string | undefined {
  return typeof v === "string" && /^[A-Za-z0-9_-]{6,24}\.\d{1,9}$/.test(v) ? v : undefined;
}

/**
 * Spätere Speicherung desselben Fensters? Geht nur die Antwort des Servers im Netz verloren, kennt
 * das Fenster die neue Version nicht – das ist kein Konflikt mit einem anderen Gerät. Eine
 * verspätete ältere Anfrage (kleinere Nummer) überschreibt trotzdem nichts.
 */
export function selbesFenster(zuletzt: string | undefined, jetzt: string | undefined): boolean {
  if (!zuletzt || !jetzt) return false;
  const [a, n] = zuletzt.split(".");
  const [b, m] = jetzt.split(".");
  return a === b && Number(m) > Number(n);
}

/** Steuerzeichen raus (Zeilenumbrüche und Tabs bleiben, wo erlaubt), Unicode normalisieren */
export function sauber(v: unknown, max: number, feld: string, o: { zeilen?: boolean; leer?: boolean } = {}): string {
  if (v === undefined || v === null) v = "";
  if (typeof v !== "string") throw new Ungueltig(feld, `${feld}: Text erwartet`);
  const s = o.zeilen ? textNormal(v) : v.normalize("NFC").replace(/[\u0000-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim();
  if (!o.leer && !s) throw new Ungueltig(feld, `${feld} fehlt`);
  if (s.length > max) throw new Ungueltig(feld, `${feld} ist zu lang (höchstens ${max} Zeichen)`);
  return s;
}

const istId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{4,40}$/.test(v);

export function id(v: unknown, feld = "ID"): string {
  if (!istId(v)) throw new Ungueltig(feld, `${feld} ungültig`);
  return v;
}

function zahl(v: unknown, min: number, max: number, feld: string): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < min || n > max) throw new Ungueltig(feld, `${feld}: Zahl von ${min} bis ${max}`);
  return Math.round(n);
}

function hilfe(v: unknown, feld: string): Hilfe | null {
  if (!v || typeof v !== "object") return null;
  const h = v as Record<string, unknown>;
  const out = {
    titel: sauber(h.titel, GRENZEN.aufgabeTitel, `${feld} Titel (Deutsch)`, { leer: true }),
    auftrag: sauber(h.auftrag, GRENZEN.aufgabeAuftrag, `${feld} Auftrag (Deutsch)`, { zeilen: true, leer: true }),
    tipp: sauber(h.tipp, GRENZEN.aufgabeTipp, `${feld} Tipp (Deutsch)`, { zeilen: true, leer: true }),
  };
  return out.titel || out.auftrag || out.tipp ? out : null;
}

const BEARBEITUNG: Bearbeitung[] = ["text", "whiteboard", "modell"];

/** Titel und Arbeitsauftrag dürfen fehlen: So geht beim Schreiben nichts verloren (siehe istVollstaendig). Unbekannte Operatoren fallen weg. */
export function aufgabe(v: unknown, raum: RoomId, i: number, ids: Set<string>): AuftragAufgabe {
  if (!v || typeof v !== "object") throw new Ungueltig(`aufgabe${i}`, `Aufgabe ${i + 1} fehlt`);
  const a = v as Record<string, unknown>;
  const feld = `Aufgabe ${i + 1}`;
  const aid = id(a.id, `${feld}: ID`);
  if (ids.has(aid)) throw new Ungueltig(feld, `${feld}: doppelte ID`);
  ids.add(aid);
  // nur Modell oder „Frei“; Gegenstände älterer Aufträge werden zu „Frei“
  const objekt = objektIn(raum, typeof a.objekt === "string" ? a.objekt : undefined);
  const bearbeitung = BEARBEITUNG.includes(a.bearbeitung as Bearbeitung) ? (a.bearbeitung as Bearbeitung) : "text";
  return {
    id: aid,
    objekt,
    ...(istOperator(a.operator) ? { operator: a.operator } : {}),
    titel: sauber(a.titel, GRENZEN.aufgabeTitel, `${feld}: Titel`, { leer: true }),
    auftrag: sauber(a.auftrag, GRENZEN.aufgabeAuftrag, `${feld}: Arbeitsauftrag`, { zeilen: true, leer: true }),
    tipp: sauber(a.tipp, GRENZEN.aufgabeTipp, `${feld}: Tipp`, { zeilen: true, leer: true }),
    bearbeitung,
    woerter: a.woerter === undefined || a.woerter === "" || a.woerter === null ? 0 : zahl(a.woerter, 0, GRENZEN.woerter, `${feld}: Wörter`),
    hilfe: hilfe(a.hilfe, feld),
  };
}

/** Datum JJJJ-MM-TT oder null */
function datum(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Ungueltig("bis", "Abgabedatum ungültig");
  const d = new Date(`${v}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new Ungueltig("bis", "Abgabedatum ungültig");
  return v;
}

/** Ganze Eingabe der Lehrkraft für einen Auftrag. Leere Aufgabenliste ist erlaubt (Entwurf). */
export function auftragEingabe(v: unknown): AuftragEingabe {
  if (!v || typeof v !== "object") throw new Ungueltig("auftrag", "Auftrag fehlt");
  const a = v as Record<string, unknown>;
  const raum = a.raum as RoomId;
  if (!RAUM_IDS.includes(raum)) throw new Ungueltig("raum", "Raum wählen");
  const sprache = a.sprache as TargetLang;
  if (!SPRACHEN.includes(sprache)) throw new Ungueltig("sprache", "Sprache wählen");
  const liste = Array.isArray(a.aufgaben) ? a.aufgaben : [];
  if (liste.length > GRENZEN.aufgaben) throw new Ungueltig("aufgaben", `Höchstens ${GRENZEN.aufgaben} Aufgaben`);
  const ids = new Set<string>();
  const wb = (a.whiteboard ?? {}) as Record<string, unknown>;
  const md = (a.modell ?? {}) as Record<string, unknown>;
  const aufbewahrung = zahl(a.aufbewahrung ?? 90, 1, 3650, "Aufbewahrung");
  if (!(AUFBEWAHRUNG as readonly number[]).includes(aufbewahrung)) throw new Ungueltig("aufbewahrung", "Aufbewahrung: 30, 90, 180 oder 365 Tage");
  return {
    titel: sauber(a.titel, GRENZEN.titel, "Titel"),
    klasse: sauber(a.klasse, GRENZEN.klasse, "Klasse", { leer: true }),
    raum,
    sprache,
    aufgaben: liste.map((x, i) => aufgabe(x, raum, i, ids)),
    whiteboard: {
      an: wb.an !== false,
      vorlage: wb.vorlage === "mindmap" ? "mindmap" : "leer",
      thema: sauber(wb.thema, GRENZEN.thema, "Thema der Mindmap", { leer: true }),
    },
    modell: { an: md.an !== false, szenario: md.szenario === "hitze" ? "hitze" : "normal" },
    offen: a.offen !== false,
    bis: datum(a.bis),
    aufbewahrung,
  };
}

/** Reihenfolge und Namen des Materials */
export function dateiOrdnung(v: unknown): DateiOrdnung {
  if (!Array.isArray(v)) throw new Ungueltig("dateien", "Liste der Dateien fehlt");
  return v.slice(0, GRENZEN.dateien).map((d, i) => {
    const x = (d ?? {}) as Record<string, unknown>;
    return { id: id(x.id, `Datei ${i + 1}`), name: sauber(x.name, GRENZEN.dateiname, `Datei ${i + 1}: Name`) };
  });
}

/** Name, den sich Lernende geben (Vorname oder Kürzel) */
export function schuelerName(v: unknown): string {
  const s = sauber(v, GRENZEN.name, "Name");
  if (!/[\p{L}\p{N}]/u.test(s)) throw new Ungueltig("name", "Name ungültig");
  return s;
}

export function login(v: unknown): string {
  const s = sauber(v, 40, "Benutzername").toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(s)) throw new Ungueltig("login", "Benutzername: 3–40 Zeichen, Buchstaben a–z, Ziffern, Punkt, Strich");
  return s;
}

export function passwort(v: unknown, feld = "Passwort"): string {
  if (typeof v !== "string") throw new Ungueltig("passwort", `${feld} fehlt`);
  if (v.length < GRENZEN.passwort) throw new Ungueltig("passwort", `${feld}: mindestens ${GRENZEN.passwort} Zeichen`);
  if (v.length > 200) throw new Ungueltig("passwort", `${feld} ist zu lang`);
  return v;
}

export function modellStand(v: unknown): ModellStand | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Record<string, unknown>;
  const zeilen = Array.isArray(m.zeilen) ? m.zeilen.slice(0, GRENZEN.modellZeilen).map((z, i) => sauber(z, GRENZEN.modellZeile, `Modell Zeile ${i + 1}`, { leer: true })).filter(Boolean) : [];
  return { titel: sauber(m.titel, 120, "Modell", { leer: true }), zeilen };
}

export const STATUS: Status[] = ["open", "submitted", "revise", "approved"];
