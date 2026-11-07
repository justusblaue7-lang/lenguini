import { HELP_WORDS } from "./words-es-fr";
import { WORDS } from "./words-en";
import { VOICE, type Lang, type Mode, type Text } from "./lang";

export type { Text } from "./lang";

/*
 * Neurolini – Lenguinis Küche nach den drei Lerntechniken der Seite:
 *
 *   A Feynman-Technik    Ein Begriff ist das Gericht. Erst freie Assoziation: eigene Wörter
 *                        als Zutaten. Dann für drei Gäste erklären (Kleinkind, Jugendlicher,
 *                        Professor) – Zutaten, die im Satz aufeinanderfolgen, verbinden sich,
 *                        wiederholte Verbindungen werden dicker.
 *   B Projekt            Perspektivwechsel mit fertigem Produkt (Rezeptkarte, Brief,
 *                        Tagebucheintrag). Was im Projekt verwendet wird, leuchtet im Netz.
 *   C Active Recall      Die schwierigsten eigenen Verbindungen aus dem Gedächtnis
 *                        nachkochen; gewusst stärkt, vergessen schwächt.
 *
 * Im Gehirn: Begriffe sind Neuronen, Verbindungen Synapsen – was zusammen feuert, verbindet
 * sich. Was nie verbunden wird, verblasst (Pruning).
 *
 * Gekocht wird auf Englisch, Spanisch oder Französisch; Wortstämme, Verbindungswörter und die
 * Hilfe beim Assoziieren richten sich nach der Kochsprache.
 */

// ---------------------------------------------------------------------------
// A · Für drei Gäste erklären
// ---------------------------------------------------------------------------
export type Guest = "toddler" | "teen" | "professor";
export const GUEST_IDS: Guest[] = ["toddler", "teen", "professor"];

export const GUESTS: Record<Guest, { name: Text; minIngredients: number; maxAvg: number | null; minLinkers: number; minSentences: number }> = {
  toddler: { name: ["Kleinkind", "Toddler"], minIngredients: 2, maxAvg: 10, minLinkers: 0, minSentences: 1 },
  teen: { name: ["Jugendlicher", "Teenager"], minIngredients: 3, maxAvg: null, minLinkers: 1, minSentences: 2 },
  professor: { name: ["Professor", "Professor"], minIngredients: 5, maxAvg: null, minLinkers: 2, minSentences: 2 },
};

/** Für wen erklärt wird: einfach nur für das Kleinkind, sonst für alle drei. */
export const guestsFor = (mode: Mode): Guest[] => (mode === "easy" ? ["toddler"] : GUEST_IDS);

/** Was ein Gast verlangt: anspruchsvoll mit mehr Zutaten, Sätzen und Verbindungswörtern. */
function rule(guest: Guest, mode: Mode) {
  const g = GUESTS[guest];
  if (mode !== "hard" || guest === "toddler") return g;
  return { ...g, minIngredients: g.minIngredients + 1, minLinkers: g.minLinkers + 1, minSentences: g.minSentences + 1 };
}

/** Was jeder Gast braucht – mit Verbindungswörtern der Kochsprache als Beispiel. */
export function guestTip(guest: Guest, lang: Lang): Text {
  const { reason, contrast } = VOICE[lang].linkers;
  if (guest === "toddler") return ["Kurze Sätze und Alltagswörter – so, dass ein Kind mit vier Jahren es versteht.", "Short sentences and everyday words – so that a four-year-old understands."];
  if (guest === "teen") return [`Mit einem Beispiel aus dem Leben und einem Grund: ${reason} …`, `With an example from life and a reason: ${reason} …`];
  return [
    `Genau und vernetzt: Wie hängen die Zutaten zusammen? Mit Gegensatz und Bedingung – ${contrast} …`,
    `Precise and connected: how do the ingredients relate? With contrast and condition – ${contrast} …`,
  ];
}

/**
 * Wörter, die Gedanken verknüpfen – sie zeigen, dass erklärt und nicht nur aufgezählt wird.
 * Mehrteilige stehen mit Leerzeichen (ohne Akzente, wie nach dem Lesen).
 */
const LINKERS: Record<Lang, string[]> = {
  en: ["because", "but", "so", "if", "when", "although", "though", "however", "which", "while", "until", "unless", "since", "therefore", "whereas", "who", "where", "after", "before"],
  es: [
    "porque", "pero", "si", "cuando", "aunque", "sin embargo", "mientras", "mientras que", "hasta que", "a menos que", "ya que", "puesto que", "por eso", "asi que", "por lo tanto", "por tanto",
    "donde", "quien", "quienes", "despues", "antes", "sino", "pues", "entonces", "en cambio", "a pesar de",
  ],
  fr: [
    "parce que", "mais", "si", "quand", "lorsque", "bien que", "quoique", "cependant", "pourtant", "donc", "alors", "alors que", "puisque", "tandis que", "car", "qui", "dont",
    "apres", "avant", "pendant que", "depuis que", "ainsi", "pour que", "afin que", "a moins que", "en revanche", "par contre",
  ],
};
const LINKER_PHRASES: Record<Lang, string[][]> = Object.fromEntries(
  (Object.keys(LINKERS) as Lang[]).map((l) => [l, LINKERS[l].map((x) => x.split(" ")).sort((a, b) => b.length - a.length)]),
) as Record<Lang, string[][]>;

// ---------------------------------------------------------------------------
// Texte lesen
// ---------------------------------------------------------------------------
const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’‘`´]/g, "'");

export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => /\p{L}/u.test(s));
}

/** Wörter, wie sie gezählt werden („l’école“ ist ein Wort). */
export function tokens(s: string): string[] {
  return clean(s)
    .replace(/[^a-z' -]+/g, " ")
    .split(/[\s-]+/)
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter(Boolean);
}

/** Französische Elision auflösen: „l’école“ → le école, „qu’il“ → que il, „s’il“ → si il. */
const ELIDED: Record<string, string> = { l: "le", d: "de", j: "je", m: "me", t: "te", s: "se", n: "ne", c: "ce", qu: "que", lorsqu: "lorsque", puisqu: "puisque", jusqu: "jusque", quoiqu: "quoique" };

function words(s: string, lang: Lang): string[] {
  const list = tokens(s);
  if (lang !== "fr") return list;
  return list.flatMap((w) => {
    const parts = w.split("'").filter(Boolean);
    return parts.map((p, i) => {
      if (i === parts.length - 1) return p;
      const next = parts[i + 1];
      if (p === "s" && (next === "il" || next === "ils")) return "si";
      return ELIDED[p] ?? p;
    });
  });
}

/** Kleine Wörter, die nie gestemmt werden – sonst träfe „como“ die Zutat „comida“. */
const STOP: Record<Lang, Set<string>> = {
  en: new Set(),
  es: new Set(
    "el la los las un una unos unas lo al del de a en y o u e que como cuando pero porque para por con sin sobre entre hasta desde muy mas ya no si se me te le les nos os mi mis tu tus su sus yo ella ellos ellas nosotros vosotros usted ustedes es son era eran fue ser estar esta este esto estos estas ese esa eso hay ha han he has hemos tiene tengo tienen todo toda todos todas otro otra otros cada algo nada donde quien cual tambien solo asi aqui pues entonces".split(" "),
  ),
  fr: new Set(
    "le la les un une des de du a au aux en et ou que qui quoi dont ce cet cette ces se ne pas plus mais par pour sur sous avec sans dans chez entre vers je tu il elle on nous vous ils elles me te lui leur mon ma mes ton ta tes son sa ses notre votre est sont etait etre avoir ai as avons avez ont a fait tout tous toute toutes tres bien si quand comme alors donc car".split(" "),
  ),
};

function stemEn(word: string): string {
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

const cut = (s: string, ends: string[]) => {
  for (const e of ends) if (s.length - e.length >= 3 && s.endsWith(e)) return s.slice(0, -e.length);
  return null;
};

/** Spanisch: „votar“, „votamos“, „voto“ → vot; „elecciones“ → eleccion; „libres“ → libr. */
function stemEs(word: string): string {
  let s = word;
  if (s.length > 6 && s.endsWith("ciones")) return s.slice(0, -2);
  const verb = cut(s, ["ieron", "iendo", "aron", "ando", "amos", "emos", "imos", "ados", "adas", "idos", "idas", "aban", "aba", "ado", "ada", "ido", "ida"]);
  if (verb) return verb;
  if (s.length > 4 && /[^aeiou]es$/.test(s)) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s")) s = s.slice(0, -1);
  const inf = cut(s, ["ar", "er", "ir", "an", "en"]);
  if (inf) return inf;
  if (s.length > 3 && /[aeo]$/.test(s)) s = s.slice(0, -1);
  return s;
}

/** Französisch: „voter“, „votent“, „voté(e)s“ → vot; „tribunaux“ → tribunal; „heureuse“ → heureu. */
function stemFr(word: string): string {
  let s = word;
  if (s.length > 5 && s.endsWith("aux")) return `${s.slice(0, -3)}al`;
  const verb = cut(s, ["aient"]);
  if (verb) return verb;
  if (s.length > 3 && /[sx]$/.test(s)) s = s.slice(0, -1);
  if (s.length > 5 && s.endsWith("euse")) return `${s.slice(0, -4)}eu`;
  for (let k = 0; k < 2 && s.length > 3 && s.endsWith("e"); k++) s = s.slice(0, -1);
  return cut(s, ["ent", "ait", "ant", "er", "ir"]) ?? s;
}

/** Grober Wortstamm, damit „votes“, „voted“ und „voting“ dieselbe Zutat treffen. */
export function stem(word: string, lang: Lang = "en"): string {
  if (STOP[lang].has(word)) return `#${word}`;
  return lang === "es" ? stemEs(word) : lang === "fr" ? stemFr(word) : stemEn(word);
}

const stems = (s: string, lang: Lang) => words(s, lang).map((w) => stem(w, lang));

/** Welche Zutaten kommen in diesem Satz vor – in der Reihenfolge des Satzes? */
function hits(sentenceStems: string[], ingredientStems: string[][]): number[] {
  const found: { i: number; at: number }[] = [];
  ingredientStems.forEach((ing, i) => {
    if (!ing.length) return;
    for (let p = 0; p + ing.length <= sentenceStems.length; p++) {
      if (ing.every((x, k) => sentenceStems[p + k] === x)) {
        found.push({ i, at: p });
        return;
      }
    }
  });
  return found.sort((a, b) => a.at - b.at || a.i - b.i).map((f) => f.i);
}

/** Verbindungswörter im Text – mehrteilige zuerst, damit „alors que“ nicht auch als „alors“ zählt. */
function linkersIn(list: string[], lang: Lang): string[] {
  const found = new Set<string>();
  for (let i = 0; i < list.length; ) {
    const phrase = LINKER_PHRASES[lang].find((p) => p.every((x, k) => list[i + k] === x));
    if (phrase) {
      found.add(phrase.join(" "));
      i += phrase.length;
    } else i++;
  }
  return [...found];
}

/** Zerlegt einen Satz in Stücke und markiert, wo eine der Zutaten steht (auch mehrteilige, auch gebeugt). Für das Kochbuch. */
export function markWords(sentence: string, ingredients: string[], lang: Lang = "en"): { text: string; hit: boolean }[] {
  const pieces = sentence.split(/(\s+)/);
  const wordIdx = pieces.map((p, i) => (p.trim() ? i : -1)).filter((i) => i >= 0);
  const wordStems = wordIdx.map((i) => stems(pieces[i], lang));
  const hitWord = new Set<number>();
  for (const ing of ingredients) {
    const target = stems(ing, lang);
    if (!target.length) continue;
    for (let start = 0; start < wordStems.length; start++) {
      const flat: string[] = [];
      let end = start;
      while (end < wordStems.length && flat.length < target.length) flat.push(...wordStems[end++]);
      const at = flat.findIndex((_, k) => target.every((x, m) => flat[k + m] === x));
      if (at >= 0) for (let k = start; k < end; k++) if (wordStems[k].some((x) => target.includes(x))) hitWord.add(k);
    }
  }
  const parts: { text: string; hit: boolean }[] = [];
  let w = 0;
  for (const piece of pieces) {
    const isWord = Boolean(piece.trim());
    const hit = isWord && hitWord.has(w);
    if (isWord) w++;
    const last = parts[parts.length - 1];
    if (last && last.hit === hit) last.text += piece;
    else parts.push({ text: piece, hit });
  }
  return parts;
}

/** Ist das der Begriff selbst (ohne Groß-/Kleinschreibung und Akzente)? */
export const sameWord = (a: string, b: string, lang: Lang) => stems(a, lang).join(" ") === stems(b, lang).join(" ");

export const pairKey = (a: string, b: string) => [a, b].sort().join("|");

export interface Analysis {
  words: number;
  sentences: { text: string; hits: number[] }[];
  avg: number;
  linkers: string[];
  /** Zutaten (Index), die im Text vorkommen. */
  used: number[];
  /**
   * Verbindungen: Zutaten, die im selben Satz aufeinanderfolgen. Bewusst nicht „jede mit jeder“ –
   * ein Satz mit fünf Zutaten ergibt vier klare Verbindungen statt eines Knäuels aus zehn.
   */
  pairs: string[];
}

export function analyse(text: string, ingredients: string[], lang: Lang = "en"): Analysis {
  const ing = ingredients.map((x) => stems(x, lang));
  const list = sentences(text).map((s) => ({ text: s, hits: hits(stems(s, lang), ing) }));
  const count = tokens(text).length;
  const used = [...new Set(list.flatMap((s) => s.hits))];
  const pairs = new Set<string>();
  for (const s of list) for (let x = 0; x + 1 < s.hits.length; x++) pairs.add(pairKey(ingredients[s.hits[x]], ingredients[s.hits[x + 1]]));
  return {
    words: count,
    sentences: list,
    avg: list.length ? count / list.length : 0,
    linkers: linkersIn(words(text, lang), lang),
    used,
    pairs: [...pairs],
  };
}

export function guestChecks(guest: Guest, a: Analysis, lang: Lang = "en", mode: Mode = "medium"): { label: Text; ok: boolean }[] {
  const g = rule(guest, mode);
  const checks: { label: Text; ok: boolean }[] = [
    { label: [`mindestens ${g.minIngredients} deiner Zutaten`, `at least ${g.minIngredients} of your ingredients`], ok: a.used.length >= g.minIngredients },
  ];
  if (g.minSentences > 1) checks.push({ label: [`mindestens ${g.minSentences} Sätze`, `at least ${g.minSentences} sentences`], ok: a.sentences.length >= g.minSentences });
  if (g.maxAvg) checks.push({ label: [`kurze Sätze (Ø höchstens ${g.maxAvg} Wörter)`, `short sentences (at most ${g.maxAvg} words on average)`], ok: a.sentences.length > 0 && a.avg <= g.maxAvg });
  if (g.minLinkers) {
    const ex = VOICE[lang].linkers.reason;
    checks.push({
      label: g.minLinkers === 1 ? [`ein Verbindungswort (${ex} …)`, `a linking word (${ex} …)`] : [`${g.minLinkers} verschiedene Verbindungswörter`, `${g.minLinkers} different linking words`],
      ok: a.linkers.length >= g.minLinkers,
    });
  }
  return checks;
}

// ---------------------------------------------------------------------------
// Hilfe beim Assoziieren: deutsches Wort → Zutat in der Kochsprache
// (Englisch: die 1000 häufigsten Wörter; Spanisch und Französisch: lib/neurolini/words-es-fr.ts)
// ---------------------------------------------------------------------------
const alternatives = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .split(/[,;]/)
    .map((x) => x.trim())
    .filter(Boolean);

function helpTable(rows: { de: string; to: string }[]) {
  const known = new Set<string>();
  const table = new Map<string, string[]>();
  for (const r of rows) {
    const targets = alternatives(r.to);
    targets.forEach((x) => known.add(x));
    for (const de of alternatives(r.de)) {
      const list = table.get(de) ?? [];
      for (const x of targets) if (!list.includes(x)) list.push(x);
      table.set(de, list);
    }
  }
  return { known, table };
}

const HELP: Record<Lang, ReturnType<typeof helpTable>> = {
  en: helpTable(WORDS.map((w) => ({ de: w.de, to: w.en }))),
  es: helpTable(HELP_WORDS.map((w) => ({ de: w.de, to: w.es }))),
  fr: helpTable(HELP_WORDS.map((w) => ({ de: w.de, to: w.fr }))),
};

/** Vorschläge in der Kochsprache für ein deutsch eingetipptes Wort – leer, wenn es schon passt. */
export function helpFor(input: string, lang: Lang): string[] {
  const k = input.trim().toLowerCase();
  const { known, table } = HELP[lang];
  if (!k || known.has(k)) return [];
  return (table.get(k) ?? []).filter((x) => x !== k).slice(0, 3);
}

// ---------------------------------------------------------------------------
// Zeit
// ---------------------------------------------------------------------------
export const DAY = 86_400_000;

/** Aktuelle Zeit – nur in Ereignis-Handlern und Effekten aufrufen, nie beim Rendern. */
export const clockNow = () => Date.now();
