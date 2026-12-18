/**
 * Lenguini Schulserver – gemeinsame Typen und Grenzen (Server und Browser).
 *
 * Der Schulserver ist dieselbe App, gebaut mit NEXT_PUBLIC_LENGUINI_SCHULE=1 und betrieben auf
 * einem Server der Schule (Docker oder Node). Lehrkräfte legen dort Aufträge an: einen Situation
 * Room mit eigenen Aufgaben an den Gegenständen, Einstellungen für Whiteboard und Modell und
 * eigenem Material im Bücherregal. Lernende öffnen den Auftrag über Link oder QR-Code, melden sich
 * nur mit einem selbst gewählten Namen an und geben ihre Arbeit ab. Alles liegt auf dem Server der
 * Schule; Lenguini und Dritte erhalten nichts.
 */
import type { RoomId } from "../situation-rooms/rooms";
import type { TargetLang } from "../situation-rooms/vocab";

/** Schulserver-Build? Auf lenguini.com (öffentliche Seite) gibt es keine Schulfunktionen. */
export const SCHULE = process.env.NEXT_PUBLIC_LENGUINI_SCHULE === "1";

/** Wie die Aufgabe bearbeitet wird: Text im Aufgabenfeld, am Whiteboard oder mit dem Modell des Raums */
export type Bearbeitung = "text" | "whiteboard" | "modell";
/** wie im Raum: offen → abgegeben → (überarbeiten →) bestanden; „bestanden“ setzt nur die Lehrkraft */
export type Status = "open" | "submitted" | "revise" | "approved";

export interface Hilfe {
  titel: string;
  auftrag: string;
  tipp: string;
}

export interface AuftragAufgabe {
  /** bleibt beim Bearbeiten gleich – Abgaben hängen daran */
  id: string;
  /** Gegenstand im Raum (Spot-ID aus rooms.ts) */
  objekt: string;
  titel: string;
  auftrag: string;
  /** Tipp von Lenguini ('' = keiner) */
  tipp: string;
  bearbeitung: Bearbeitung;
  /** Richtwert für die Länge (0 = keiner) */
  woerter: number;
  /** Hilfe auf Deutsch (optional, für „Auf Deutsch“) */
  hilfe: Hilfe | null;
}

export interface WhiteboardEinstellung {
  an: boolean;
  vorlage: "leer" | "mindmap";
  /** Thema in der Mitte der Mindmap */
  thema: string;
}

export type Szenario = "normal" | "hitze";

export interface ModellEinstellung {
  an: boolean;
  /** nur Stadt der Zukunft: Lage, mit der das Stadtmodell startet */
  szenario: Szenario;
}

export interface AuftragDatei {
  id: string;
  name: string;
  groesse: number;
  at: number;
}

/** Ein Auftrag, wie ihn die Lehrkraft bearbeitet (auf dem Server gespeichert) */
export interface Auftrag {
  v: 1;
  id: string;
  /** Code im Link /a/<code> – zufällig, 8 Zeichen */
  code: string;
  /** Lehrkraft, der der Auftrag gehört */
  lk: string;
  titel: string;
  /** z. B. „7b Englisch“ (frei) */
  klasse: string;
  raum: RoomId;
  sprache: TargetLang;
  aufgaben: AuftragAufgabe[];
  whiteboard: WhiteboardEinstellung;
  modell: ModellEinstellung;
  dateien: AuftragDatei[];
  /** nimmt Abgaben an */
  offen: boolean;
  /** Abgabe bis (Datum JJJJ-MM-TT) oder null */
  bis: string | null;
  /** Abgaben werden so viele Tage nach der letzten Aktivität gelöscht */
  aufbewahrung: number;
  erstellt: number;
  geaendert: number;
  /** letzte Aktivität (Lernende oder Lehrkraft) – Grundlage der Löschfrist */
  aktiv: number;
}

/** Was die Lehrkraft ändern darf (PUT) */
export type AuftragEingabe = Pick<Auftrag, "titel" | "klasse" | "raum" | "sprache" | "aufgaben" | "whiteboard" | "modell" | "offen" | "bis" | "aufbewahrung"> & {
  /** Reihenfolge und Namen der Dateien (Hochladen und Löschen über eigene Wege) */
  dateien?: Pick<AuftragDatei, "id" | "name">[];
};

/** Was Lernende vom Auftrag sehen */
export interface AuftragOeffentlich {
  code: string;
  titel: string;
  klasse: string;
  raum: RoomId;
  sprache: TargetLang;
  aufgaben: AuftragAufgabe[];
  whiteboard: WhiteboardEinstellung;
  modell: ModellEinstellung;
  dateien: Pick<AuftragDatei, "id" | "name" | "groesse">[];
  offen: boolean;
  bis: string | null;
  /** Anzeigename der Lehrkraft (z. B. „Frau Berger“) */
  lehrkraft: string;
  aufbewahrung: number;
  /** Zeitpunkt, an dem Abgaben gelöscht werden (bei gleichbleibender Aktivität) */
  loeschtAm: number;
}

/** Zusammenfassung des interaktiven Modells zum Zeitpunkt der Abgabe */
export interface ModellStand {
  titel: string;
  zeilen: string[];
}

export interface Entwurf {
  text: string;
  /** Whiteboard der Aufgabe (BoardDoc als JSON-Text) */
  board: string | null;
  modell: ModellStand | null;
  at: number;
}

export interface AbgabeInhalt {
  text: string;
  /** Bild des Whiteboards liegt auf dem Server */
  bild: boolean;
  modell: ModellStand | null;
  at: number;
}

export interface AufgabeStand {
  status: Status;
  entwurf: Entwurf | null;
  abgabe: AbgabeInhalt | null;
  rueckmeldung: { text: string; at: number } | null;
}

/** Eine lernende Person in einem Auftrag (auf dem Server gespeichert) */
export interface Schueler {
  v: 1;
  id: string;
  name: string;
  /** SHA-256 der Geräte-Schlüssel (Cookie), höchstens TOKENS_MAX */
  tokens: string[];
  /** SHA-256 des Weiterarbeiten-Codes */
  weiter: string;
  erstellt: number;
  aktiv: number;
  aufgaben: Record<string, AufgabeStand>;
}

/** Was die lernende Person über sich bekommt (Entwürfe ohne Whiteboard – das kommt je Aufgabe) */
export interface IchStand {
  id: string;
  name: string;
  aufgaben: Record<string, { status: Status; entwurf: (Omit<Entwurf, "board"> & { boardAt: number | null }) | null; abgabe: AbgabeInhalt | null; rueckmeldung: { text: string; at: number } | null }>;
}

export interface LehrkraftOeffentlich {
  id: string;
  name: string;
  login: string;
  admin: boolean;
  erstellt: number;
}

// ---------------------------------------------------------------------------
// Grenzen
// ---------------------------------------------------------------------------

export const GRENZEN = {
  titel: 120,
  klasse: 40,
  aufgaben: 8,
  aufgabeTitel: 140,
  aufgabeAuftrag: 2000,
  aufgabeTipp: 600,
  woerter: 2000,
  thema: 80,
  dateien: 20,
  /** Bytes je Datei */
  datei: 20 * 1024 * 1024,
  /** Bytes je Auftrag */
  dateienGesamt: 150 * 1024 * 1024,
  dateiname: 120,
  name: 40,
  text: 20000,
  /** Whiteboard als JSON (Bytes) */
  board: 2 * 1024 * 1024,
  /** Bild des Whiteboards (Bytes) */
  bild: 4 * 1024 * 1024,
  modellZeilen: 40,
  modellZeile: 300,
  rueckmeldung: 4000,
  schueler: 300,
  auftraege: 200,
  tokens: 6,
  passwort: 10,
} as const;

export const AUFBEWAHRUNG = [30, 90, 180, 365] as const;
export const AUFBEWAHRUNG_STANDARD = 90;

export const TAG = 24 * 60 * 60 * 1000;

/** Zeichen für Codes: ohne 0/o, 1/l/i – gut abzuschreiben */
export const CODE_ZEICHEN = "23456789abcdefghjkmnpqrstuvwxyz";
export const CODE_LAENGE = 8;
export const WEITER_LAENGE = 10;

/** Code für die Anzeige: abcd-efgh */
export function codeAnzeige(code: string) {
  return code.length > 6 ? `${code.slice(0, Math.ceil(code.length / 2))}-${code.slice(Math.ceil(code.length / 2))}` : code;
}

/** Eingegebenen Code bereinigen (Großbuchstaben, Leerzeichen, Bindestriche) */
export function codeNormal(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export const loeschtAm = (a: Pick<Auftrag, "aktiv" | "aufbewahrung">) => a.aktiv + a.aufbewahrung * TAG;

/** Wörter zählen (für den Richtwert) */
export function woerterIn(text: string) {
  const m = text.trim().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return m ? m.length : 0;
}
