import { WORDS } from "./words-en";

/*
 * Neurolini – Lenguinis Küche nach den drei Lerntechniken der Seite:
 *
 *   A Feynman-Technik    Ein Begriff ist das Gericht. Erst freie Assoziation: eigene Wörter
 *                        als Zutaten. Dann für drei Gäste erklären (Kleinkind, Jugendlicher,
 *                        Professor) – Zutaten im selben Satz verbinden sich, wiederholte
 *                        Verbindungen werden dicker.
 *   B Projekt            Perspektivwechsel mit fertigem Produkt (Rezeptkarte, Brief,
 *                        Tagebucheintrag). Was im Projekt verwendet wird, leuchtet im Netz.
 *   C Active Recall      Die schwierigsten eigenen Verbindungen aus dem Gedächtnis
 *                        nachkochen; gewusst stärkt, vergessen schwächt.
 *
 * Im Gehirn: Begriffe sind Neuronen, Verbindungen Synapsen – was zusammen feuert, verbindet
 * sich. Was nie verbunden wird, verblasst (Pruning).
 */

export type Text = readonly [de: string, en: string];

// ---------------------------------------------------------------------------
// A · Für drei Gäste erklären
// ---------------------------------------------------------------------------
export type Guest = "toddler" | "teen" | "professor";
export const GUEST_IDS: Guest[] = ["toddler", "teen", "professor"];

export const GUESTS: Record<Guest, { name: Text; tip: Text; minIngredients: number; maxAvg: number | null; minLinkers: number; minSentences: number }> = {
  toddler: {
    name: ["Kleinkind", "Toddler"],
    tip: ["Kurze Sätze und Alltagswörter – so, dass ein Kind mit vier Jahren es versteht.", "Short sentences and everyday words – so that a four-year-old understands."],
    minIngredients: 2,
    maxAvg: 10,
    minLinkers: 0,
    minSentences: 1,
  },
  teen: {
    name: ["Jugendlicher", "Teenager"],
    tip: ["Mit einem Beispiel aus dem Leben und einem Grund: because, so, when …", "With an example from life and a reason: because, so, when …"],
    minIngredients: 3,
    maxAvg: null,
    minLinkers: 1,
    minSentences: 2,
  },
  professor: {
    name: ["Professor", "Professor"],
    tip: [
      "Genau und vernetzt: Wie hängen die Zutaten zusammen? Mit Gegensatz und Bedingung – but, although, if …",
      "Precise and connected: how do the ingredients relate? With contrast and condition – but, although, if …",
    ],
    minIngredients: 5,
    maxAvg: null,
    minLinkers: 2,
    minSentences: 2,
  },
};

/** Wörter, die Gedanken verknüpfen – sie zeigen, dass erklärt und nicht nur aufgezählt wird. */
export const LINKERS = new Set(["because", "but", "so", "if", "when", "although", "though", "however", "which", "while", "until", "unless", "since", "therefore", "whereas", "who", "where", "after", "before"]);

// ---------------------------------------------------------------------------
// Texte lesen
// ---------------------------------------------------------------------------
const clean = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’‘`´]/g, "'");

export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => /[a-zA-Z]/.test(s));
}

export function tokens(s: string): string[] {
  return clean(s)
    .replace(/[^a-z' -]+/g, " ")
    .split(/[\s-]+/)
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter(Boolean);
}

/** Grober Wortstamm, damit „votes“, „voted“ und „voting“ dieselbe Zutat treffen. */
export function stem(word: string): string {
  let s = word.replace(/'s$/, "");
  if (s.length > 4 && s.endsWith("ies")) s = `${s.slice(0, -3)}y`;
  else if (s.length > 5 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith("ed")) s = s.slice(0, -2);
  else if (s.length > 4 && s.endsWith("es")) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s")) s = s.slice(0, -1);
  if (s.length > 3 && s.endsWith("e")) s = s.slice(0, -1);
  if (s.length > 3 && s[s.length - 1] === s[s.length - 2] && !"aeiou".includes(s[s.length - 1])) s = s.slice(0, -1);
  return s;
}

const stems = (s: string) => tokens(s).map(stem);

/** Welche Zutaten kommen in diesem Satz vor? */
function hits(sentenceStems: string[], ingredientStems: string[][]): number[] {
  const found: number[] = [];
  ingredientStems.forEach((ing, i) => {
    if (!ing.length) return;
    for (let p = 0; p + ing.length <= sentenceStems.length; p++) {
      if (ing.every((x, k) => sentenceStems[p + k] === x)) {
        found.push(i);
        return;
      }
    }
  });
  return found;
}

export const pairKey = (a: string, b: string) => [a, b].sort().join("|");

export interface Analysis {
  words: number;
  sentences: { text: string; hits: number[] }[];
  avg: number;
  linkers: string[];
  /** Zutaten (Index), die im Text vorkommen. */
  used: number[];
  /** Verbindungen: Zutaten, die im selben Satz stehen. */
  pairs: string[];
}

export function analyse(text: string, ingredients: string[]): Analysis {
  const ing = ingredients.map(stems);
  const list = sentences(text).map((s) => ({ text: s, hits: hits(stems(s), ing) }));
  const all = tokens(text);
  const used = [...new Set(list.flatMap((s) => s.hits))];
  const pairs = new Set<string>();
  for (const s of list)
    for (let x = 0; x < s.hits.length; x++)
      for (let y = x + 1; y < s.hits.length; y++) pairs.add(pairKey(ingredients[s.hits[x]], ingredients[s.hits[y]]));
  return {
    words: all.length,
    sentences: list,
    avg: list.length ? all.length / list.length : 0,
    linkers: [...new Set(all.filter((w) => LINKERS.has(w)))],
    used,
    pairs: [...pairs],
  };
}

export function guestChecks(guest: Guest, a: Analysis): { label: Text; ok: boolean }[] {
  const g = GUESTS[guest];
  const checks: { label: Text; ok: boolean }[] = [
    { label: [`mindestens ${g.minIngredients} deiner Zutaten`, `at least ${g.minIngredients} of your ingredients`], ok: a.used.length >= g.minIngredients },
  ];
  if (g.minSentences > 1) checks.push({ label: [`mindestens ${g.minSentences} Sätze`, `at least ${g.minSentences} sentences`], ok: a.sentences.length >= g.minSentences });
  if (g.maxAvg) checks.push({ label: [`kurze Sätze (Ø höchstens ${g.maxAvg} Wörter)`, `short sentences (at most ${g.maxAvg} words on average)`], ok: a.sentences.length > 0 && a.avg <= g.maxAvg });
  if (g.minLinkers)
    checks.push({
      label: g.minLinkers === 1 ? ["ein Verbindungswort (because, so, when …)", "a linking word (because, so, when …)"] : [`${g.minLinkers} verschiedene Verbindungswörter`, `${g.minLinkers} different linking words`],
      ok: a.linkers.length >= g.minLinkers,
    });
  return checks;
}

// ---------------------------------------------------------------------------
// Hilfe beim Assoziieren: deutsches Wort → englische Zutat (aus den 1000 häufigsten Wörtern)
// ---------------------------------------------------------------------------
const EN = new Set(WORDS.map((w) => w.en.toLowerCase()));
const DE_TO_EN = new Map<string, string[]>();
for (const w of WORDS)
  for (const m of w.de
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .split(/[,;]/)
    .map((x) => x.trim())
    .filter(Boolean)) {
    const list = DE_TO_EN.get(m) ?? [];
    if (!list.includes(w.en)) list.push(w.en);
    DE_TO_EN.set(m, list);
  }

/** Englische Vorschläge für ein deutsch eingetipptes Wort – leer, wenn es schon Englisch ist. */
export function englishFor(input: string): string[] {
  const k = input.trim().toLowerCase();
  if (!k || EN.has(k)) return [];
  return (DE_TO_EN.get(k) ?? []).slice(0, 3);
}

// ---------------------------------------------------------------------------
// Zeit
// ---------------------------------------------------------------------------
export const DAY = 86_400_000;

/** Aktuelle Zeit – nur in Ereignis-Handlern und Effekten aufrufen, nie beim Rendern. */
export const clockNow = () => Date.now();
