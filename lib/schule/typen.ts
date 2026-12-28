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
import type { OperatorId } from "../situation-rooms/operatoren";
import type { TargetLang } from "../situation-rooms/vocab";
import type { Verlauf } from "./verlauf";

/** Schulserver-Build? Auf lenguini.com (öffentliche Seite) gibt es keine Schulfunktionen. */
export const SCHULE = process.env.NEXT_PUBLIC_LENGUINI_SCHULE === "1";

/**
 * Bearbeitungsmedium im Projektmodus (links im Splitview; rechts schreiben und sprechen Lernende
 * immer): „text“ = die Raumansicht, „whiteboard“ = das Whiteboard der Aufgabe, „modell“ = das
 * Modell des Raums (z. B. das Stadtparlament)
 */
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
  /** KMK-Operator (fehlt bei älteren Aufträgen) */
  operator?: OperatorId;
  /** freiwillig – ohne Titel steht die Aufgabe unter ihrem Operator */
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

/** Lernende sehen eine Aufgabe erst mit Arbeitsauftrag – vorher ist sie ein Entwurf der Lehrkraft (der Titel ist freiwillig) */
export const istVollstaendig = (t: Pick<AuftragAufgabe, "auftrag">) => !!t.auftrag.trim();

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

/**
 * Recall-Vorlage der Lehrkraft (im Projekttool angelegt): Wörter des Raums (Schlüssel aus vocab.ts,
 * gelten in jeder Sprache) und eigene Karten mit Frage und Antwort
 */
export interface RecallVorlage {
  woerter: string[];
  karten: { id: string; q: string; a: string }[];
}

/**
 * Was Lernende beim ersten Öffnen vorfinden, so wie es die Lehrkraft im Projekttool gestaltet hat:
 * Whiteboard je Aufgabe (BoardDoc als JSON-Text, ohne Ausschnitt) und Recall
 */
export interface Vorlage {
  boards: Record<string, string>;
  recall: RecallVorlage | null;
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
  /** Version des Inhalts (AuftragEingabe), zählt bei jedem Speichern hoch – erkennt gleichzeitiges Bearbeiten */
  stand?: number;
  /** Fenster, das zuletzt gespeichert hat („<Zufallswert je geöffneter Seite>.<laufende Nummer>“) */
  fenster?: string;
  /** Whiteboard und Recall aus dem Projekttool (eigener Weg: PUT …/vorlage, zählt nicht als `stand`) */
  vorlage?: Vorlage;
}

/** Was die Lehrkraft ändern darf (PUT) – Material hat eigene Wege */
export type AuftragEingabe = Pick<Auftrag, "titel" | "klasse" | "raum" | "sprache" | "aufgaben" | "whiteboard" | "modell" | "offen" | "bis" | "aufbewahrung">;

/** Reihenfolge und Namen des Materials */
export type DateiOrdnung = Pick<AuftragDatei, "id" | "name">[];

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
  /** Whiteboard und Recall der Lehrkraft als Ausgangsstand (fehlt, wenn sie nichts angelegt hat) */
  vorlage?: Vorlage;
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
  /** Versionen von Text und Whiteboard: erkennt, wenn ein Gerät mit veraltetem Stand speichert */
  textAt?: number;
  boardAt?: number;
  /** Was jeder Tab zuletzt gespeichert hat (nur Prüfsummen): Wird hier eine Fassung nur fortgesetzt? */
  textVerlauf?: Verlauf;
  boardVerlauf?: Verlauf;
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

/** Teil des Raumstands (Modell, Markierungen, Wortkarten …): Version und die Arbeitslinie, die ihn zuletzt gespeichert hat (zufällige Kennung, raumstand.ts) */
export interface RaumVersion {
  at: number;
  von?: string;
  verlauf?: Verlauf;
}

/** Eine lernende Person in einem Auftrag (auf dem Server gespeichert) */
export interface Schueler {
  v: 1;
  id: string;
  name: string;
  /** SHA-256 der Geräte-Schlüssel (Cookie), höchstens TOKENS_MAX */
  tokens: string[];
  /** geteilte Geräte: Hash des Geräte-Schlüssels → zuletzt benutzt (ohne Nutzung endet die Anmeldung) */
  geteilt?: Record<string, number>;
  /** SHA-256 des Weiterarbeiten-Codes */
  weiter: string;
  erstellt: number;
  aktiv: number;
  aufgaben: Record<string, AufgabeStand>;
  /** Versionen des Raumstands; die Inhalte liegen in <schueler>.raum */
  raum?: Record<string, RaumVersion>;
}

/** Entwurf ohne das Whiteboard selbst (das kommt je Aufgabe), mit den Versionen beider Teile */
export interface EntwurfStand {
  text: string;
  modell: ModellStand | null;
  at: number;
  textAt: number;
  /** 0 = noch nie gespeichert */
  boardAt: number;
  hatBoard: boolean;
}

/** Was die lernende Person über sich bekommt (Entwürfe ohne Whiteboard – das kommt je Aufgabe) */
export interface IchStand {
  id: string;
  name: string;
  aufgaben: Record<string, { status: Status; entwurf: EntwurfStand | null; abgabe: AbgabeInhalt | null; rueckmeldung: { text: string; at: number } | null }>;
  /** Versionen des Raumstands – die Inhalte holt der Browser nur, wenn sie neuer sind */
  raum?: Record<string, RaumVersion>;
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
  /** Vorlage der Lehrkraft: Whiteboard je Aufgabe und alle zusammen (Bytes); Recall-Wörter, -Karten, Zeichen je Seite */
  vorlageBoard: 512 * 1024,
  vorlageBoards: 2 * 1024 * 1024,
  vorlageWoerter: 300,
  vorlageKarten: 200,
  vorlageKarte: 300,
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
  /** Raumstand einer Person: je Teil und zusammen (Bytes), Zahl der Teile */
  raumteil: 2 * 1024 * 1024,
  raumstand: 6 * 1024 * 1024,
  raumteile: 40,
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

export const STUNDE = 60 * 60 * 1000;
export const TAG = 24 * STUNDE;

/**
 * Geteiltes Gerät: So lange ohne Nutzung, dann endet die Anmeldung. „Bis der Browser geschlossen
 * wird“ genügt nicht – auf iPads und mit „Tabs wiederherstellen“ bleibt sie sonst bestehen.
 */
export const GETEILT_RUHE = 2 * STUNDE;
/** … und so lange bleibt auf einem geteilten Gerät höchstens, was noch nicht auf dem Schulserver liegt */
export const GETEILT_TAGE = 8;
/**
 * Kopfzeile des Browsers: Seit Minuten hat hier niemand etwas getan, die Seite fragt von selbst. Solche
 * Anfragen verlängern keine Anmeldung – sonst liefe sie in einem offen gelassenen Tab nie ab.
 */
export const RUHE_KOPF = "x-lenguini-ruht";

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
