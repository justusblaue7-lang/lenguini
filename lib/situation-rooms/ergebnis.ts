/**
 * Projektmodus: Woraus sich das Ergebnis einer Aufgabe zusammensetzt. Die lernende Person arbeitet
 * mit den Werkzeugen, die sie wählt (Raum, Modell, Whiteboard, Recall, Bücherregal), und entscheidet,
 * was davon ins Ergebnis gehört. Was sie benutzt, kommt von selbst dazu; abwählen kann sie jederzeit.
 *
 * Liegt im Browser („sr-pm:…“, auf dem Schulserver je Person getrennt und mit „Abmelden“ gelöscht –
 * siehe lib/schule/speicher.ts). Nichts davon geht von selbst irgendwohin.
 */
import type { Medium } from "./rooms";

export type Werkzeug = "raum" | "modell" | "whiteboard" | "recall" | "regal";
export type Teil = "text" | "sprechen" | "whiteboard" | "modell" | "recall" | "regal";

export const WERKZEUGE: Werkzeug[] = ["raum", "modell", "whiteboard", "recall", "regal"];
export const TEILE: Teil[] = ["text", "sprechen", "whiteboard", "modell", "recall", "regal"];

/** Werkzeug, mit dem eine Aufgabe beginnt: ihr Bearbeitungsmedium */
export const werkzeugVon = (m: Medium): Werkzeug => m;

/** Welcher Teil des Ergebnisses aus einem Werkzeug kommt (die Raumansicht hat keinen eigenen) */
export const teilVon = (w: Werkzeug): Teil | null => (w === "raum" ? null : w);

export interface GelesenerText {
  id: string;
  name: string;
}

export interface PmStand {
  /** ausdrücklich gewählt (true) oder abgewählt (false); fehlt = Voreinstellung */
  teile: Partial<Record<Teil, boolean>>;
  /** im Projektmodus geöffnete Texte aus dem Bücherregal */
  texte: GelesenerText[];
}

const LEER: PmStand = { teile: {}, texte: [] };
const KEY = (scope: string) => `sr-pm:${scope}`;

export function pmStandLaden(scope: string): PmStand {
  try {
    const roh = localStorage.getItem(KEY(scope));
    if (!roh) return LEER;
    const v = JSON.parse(roh) as Partial<PmStand>;
    const teile: PmStand["teile"] = {};
    for (const t of TEILE) if (typeof v.teile?.[t] === "boolean") teile[t] = v.teile[t];
    const texte = Array.isArray(v.texte) ? v.texte.filter((x): x is GelesenerText => !!x && typeof x.id === "string" && typeof x.name === "string").slice(0, 40) : [];
    return { teile, texte };
  } catch {
    return LEER;
  }
}

export function pmStandSichern(scope: string, s: PmStand) {
  try {
    localStorage.setItem(KEY(scope), JSON.stringify(s));
  } catch {
    /* Speicher voll oder gesperrt: die Auswahl gilt dann nur bis zum Verlassen */
  }
}

/**
 * Ist ein Teil im Ergebnis? Ausdrückliche Wahl gilt (wer ein Werkzeug öffnet, wählt seinen Teil
 * damit, siehe benutzt()); sonst: Schreiben, Sprechen und das Bearbeitungsmedium der Aufgabe.
 */
export function teilGewaehlt(s: PmStand, t: Teil, medium: Medium): boolean {
  const v = s.teile[t];
  if (v !== undefined) return v;
  return t === "text" || t === "sprechen" || teilVon(medium) === t;
}

/** Mit einem Werkzeug gearbeitet: sein Teil kommt ins Ergebnis – außer, er wurde schon abgewählt */
export function benutzt(s: PmStand, w: Werkzeug): PmStand {
  const t = teilVon(w);
  if (!t || s.teile[t] !== undefined) return s;
  return { ...s, teile: { ...s.teile, [t]: true } };
}

/** Text aus dem Bücherregal geöffnet */
export function gelesen(s: PmStand, doc: GelesenerText): PmStand {
  const texte = s.texte.some((x) => x.id === doc.id) ? s.texte : [...s.texte, { id: doc.id, name: doc.name }].slice(-40);
  return benutzt({ ...s, texte }, "regal");
}
