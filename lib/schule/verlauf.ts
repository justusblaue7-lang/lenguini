/**
 * Vorgeschichte einer Fassung. Zwei Geräte oder Tabs haben gespeichert: Sind das zwei verschiedene
 * Fassungen, zwischen denen die Person wählen muss – oder setzt die eine die andere nur fort? Das iPad
 * wurde beim Speichern zugeklappt und zu Hause ging es weiter; zwei Tabs ohne Netz, im zweiten wurde
 * weitergeschrieben, was im ersten stand. Dann gibt es nichts zu fragen.
 *
 * Dafür merkt sich der Server zu jeder Antwort, jedem Whiteboard und jedem Teil des Raumstands, was jeder
 * Tab zuletzt gespeichert hat: nur Prüfsumme und Version, nie den Inhalt. Rechnet für Browser und Server.
 */
import { summe } from "./summe";

/** [Kennung des Tabs bzw. der Arbeitslinie, Prüfsumme, Version], das Neueste zuletzt */
export type Verlauf = [von: string, h: string, at: number][];

/** je Tab die letzten zwei, von höchstens zwölf Tabs: Ein langer Abend zu Hause verdrängt das iPad aus der Schule nicht */
const JE_TAB = 2;
const TABS = 12;

/**
 * `neu` dazu. `aus`: Vorgänger, das Neueste zuletzt, die vielleicht nie hier lagen – holt ein anderer Tab sie noch
 * nach, sind sie überholt: Sie zählen, als hätten sie direkt vor `neu` hier gelegen. Was älter ist als eine Fassung,
 * die von diesem Tab schon hier steht, bleibt weg: Es würde sie sonst verdrängen.
 */
export function verlaufMit(verlauf: Verlauf | undefined, neu: Verlauf[number], aus: [string, string][] = []): Verlauf {
  const bekannt = new Set(verlauf?.map(([von, h]) => vorgaenger(von, h)));
  const dazu = aus
    .filter(([von], i) => !aus.slice(i).some(([v, h]) => v === von && bekannt.has(vorgaenger(v, h))))
    .map(([von, h]): Verlauf[number] => [von, h, neu[2] - 1]);
  const anzahl = new Map<string, number>();
  const out: Verlauf = [];
  for (const x of [...(verlauf ?? []), ...dazu, neu].reverse()) {
    const n = anzahl.get(x[0]) ?? 0;
    if (n >= JE_TAB || (!n && anzahl.size >= TABS)) continue;
    anzahl.set(x[0], n + 1);
    out.push(x);
  }
  return out.reverse();
}

/**
 * Das Gerät hat zuletzt den Stand `basis` gesehen. Ist seine Fassung genau dieser Stand (hier wurde nichts geändert)
 * oder lag sie danach schon hier (nur die Antwort kam nicht an)? Dann wurde sie seither fortgesetzt. Lag sie davor
 * hier, will die Person bewusst zu ihr zurück.
 */
export const fortgesetzt = (verlauf: Verlauf | undefined, h: string, basis: number) => !!verlauf?.some(([, x, at]) => x === h && at >= basis);

/**
 * Ein Gerät speichert `neu`, auf dem Server liegt `da`. „gilt“: Es kennt diesen Stand und setzt ihn fort.
 * „fortgesetzt“: Seine Fassung lag hier schon, seither ging es weiter. „andere“: zwei Fassungen, bitte fragen.
 */
export function vergleiche(da: { h: string; at: number; verlauf?: Verlauf }, neu: { h: string; basis: number | undefined; aus: [string, string][] }): "gilt" | "fortgesetzt" | "andere" {
  if (neu.basis === undefined || neu.basis >= da.at || neu.aus.some(([, h]) => h === da.h)) return "gilt";
  return fortgesetzt(da.verlauf, neu.h, neu.basis) ? "fortgesetzt" : "andere";
}

// ---------------------------------------------------------------------------
// Vorgänger: Fassungen, die ein Tab weiterführt, ohne zu wissen, ob sie auf dem Server liegen – eigene, deren
// Antwort verloren ging, und Ungesendetes anderer Tabs. Als „<Tab>:<Prüfsumme>“ gehen sie beim Speichern mit.
// ---------------------------------------------------------------------------

const VORGAENGER_MAX = 40;
const KENNUNG = /^[A-Za-z0-9_-]{6,24}$/;

export const vorgaenger = (von: string, h: string) => `${von}:${h}`;
export function mitVorgaenger(liste: readonly string[] | undefined, von: string | undefined, h: string): string[] {
  const x = vorgaenger(von ?? "unbekannt", h);
  return [...(liste ?? []).filter((y) => y !== x), x].slice(-VORGAENGER_MAX);
}

/** Kennung eines Tabs aus einer Anfrage */
export const tabKennung = (v: unknown) => (typeof v === "string" && KENNUNG.test(v) ? v : undefined);
/** Vorgänger aus einer Anfrage: [Tab, Prüfsumme] */
export function vorgaengerAus(v: unknown): [string, string][] {
  if (!Array.isArray(v)) return [];
  return v.slice(-VORGAENGER_MAX).flatMap((x): [string, string][] => {
    const [, von, h] = /^([A-Za-z0-9_-]{6,24}):([a-z0-9]{1,12})$/.exec(typeof x === "string" ? x : "") ?? [];
    return von ? [[von, h]] : [];
  });
}

// ---------------------------------------------------------------------------
// Prüfsummen, auf Server und Geräten gleich gerechnet
// ---------------------------------------------------------------------------

/** Steuerzeichen, Leerraum am Rand und viele Leerzeilen zählen nicht (so speichert es auch der Server, pruefen.ts) */
export const textNormal = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
export const textSumme = (s: string) => summe(textNormal(s));

/** Elemente eines Whiteboards (BoardDoc als JSON-Text); unlesbar = leer */
export function elemente<T = unknown>(board: string | null | undefined): T[] {
  if (!board) return [];
  try {
    const d = JSON.parse(board) as { items?: unknown };
    return Array.isArray(d.items) ? (d.items as T[]) : [];
  } catch {
    return [];
  }
}
/** Ausschnitt und Zoom zählen nicht */
export const boardSumme = (items: readonly unknown[]) => summe(JSON.stringify(items));
