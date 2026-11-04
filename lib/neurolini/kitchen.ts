/*
 * Neurolini – Lenguinis Erzählküche.
 *
 * Jede Geschichte ist ein Gericht, jeder Satz ein Gang:
 *   Zutaten (Wörter, Wortgruppen) → Eingänge
 *   Werkzeuge (Grammatik)         → Neuronen-Gruppen in der Mitte
 *   Lenguini-Topf (Geschichte)    → Ausgang
 *
 * Grammatik ist dabei kein Regelbuch, sondern Werkzeug: Der Herd stellt die
 * Zeit ein (went, has written, will open), das Messer schneidet Formen
 * (sits, raining), Gewürze geben den Geschmack (would, could, should, might),
 * der Schneebesen schlägt Satzteile zusammen (if, because, but, when), und
 * die Pfanne bringt alles in die richtige Reihenfolge.
 *
 * Gelernt wird wie im Gehirn (Neuroplastizität): Jede richtig benutzte
 * Zutat und jedes richtig benutzte Werkzeug stärkt seine Verbindung; ohne
 * Übung verblasst sie (Vergessenskurve), lange ungenutzte Wege verschwinden
 * (Pruning). Gedächtnismodell: Abrufbarkeit R = e^(−t/S), S = Stabilität in
 * Tagen, wächst mit jedem Abruf – am stärksten nach einer Pause.
 */

export type Text = readonly [de: string, en: string];

// ---------------------------------------------------------------------------
// Werkzeuge = Grammatik
// ---------------------------------------------------------------------------
export type ToolId = "stove" | "knife" | "spice" | "whisk" | "pan";
export const TOOL_IDS: ToolId[] = ["stove", "knife", "spice", "whisk", "pan"];

export const TOOLS: Record<ToolId, { name: Text; skill: Text; short: Text; what: Text; brain: Text; example: string; ask: Text }> = {
  stove: {
    name: ["Herd", "Stove"],
    skill: ["Zeitformen", "Tenses"],
    short: ["Zeitformen", "Tenses"],
    what: [
      "Die Garzeit bestimmt die Zeit: schon passiert, gerade dabei, bis heute oder erst morgen.",
      "Cooking time sets the tense: already happened, in the middle of it, up to now or not until tomorrow.",
    ],
    brain: ["Neuronen, die gelernt haben, Zeit in Verben zu hören.", "Neurons that have learned to hear time in verbs."],
    example: "want → wanted · has written · will open",
    ask: ["Herd: Welche Zeitform?", "Stove: which tense?"],
  },
  knife: {
    name: ["Messer", "Knife"],
    skill: ["Wortformen", "Word forms"],
    short: ["Wortformen", "Word forms"],
    what: ["Schneidet Wörter zurecht: -s bei er/sie/es, -ing, die passende Form.", "Trims words into shape: -s for he/she/it, -ing, the right form."],
    brain: ["Neuronen für kleine Endungen, die viel verändern.", "Neurons for small endings that change a lot."],
    example: "sit → sits · do → does",
    ask: ["Messer: Welche Form?", "Knife: which form?"],
  },
  spice: {
    name: ["Gewürze", "Spices"],
    skill: ["would · could · should · might", "would · could · should · might"],
    short: ["would · could", "would · could"],
    what: [
      "Geben dem Satz seinen Geschmack: Wunsch (would), Möglichkeit (could), Rat (should), Vielleicht (might).",
      "Give a sentence its flavour: wish (would), possibility (could), advice (should), maybe (might).",
    ],
    brain: ["Neuronen für das, was nicht sicher ist: Wünsche, Möglichkeiten, Zweifel.", "Neurons for what isn't certain: wishes, possibilities, doubts."],
    example: "I would · we could · you should",
    ask: ["Gewürz: Welches passt?", "Spice: which one fits?"],
  },
  whisk: {
    name: ["Schneebesen", "Whisk"],
    skill: ["Verbinden & Wenn-Sätze", "Linking & if-clauses"],
    short: ["Verbinden", "Linking"],
    what: ["Schlägt zwei Satzteile zusammen: if, because, but, when, until.", "Whips two parts of a sentence together: if, because, but, when, until."],
    brain: ["Neuronen, die Gedanken verknüpfen: Grund, Gegensatz, Bedingung.", "Neurons that link thoughts: reason, contrast, condition."],
    example: "If he lived here, we would …",
    ask: ["Schneebesen: Welcher Verbinder?", "Whisk: which linking word?"],
  },
  pan: {
    name: ["Pfanne", "Pan"],
    skill: ["Satzbau", "Word order"],
    short: ["Satzbau", "Word order"],
    what: ["Brät alles in der richtigen Reihenfolge: wer – tut – was – wo – wann.", "Fries everything in the right order: who – does – what – where – when."],
    brain: ["Neuronen, die die Reihenfolge der Wörter erwarten.", "Neurons that expect the order of words."],
    example: "I · met · my wife · on this bench",
    ask: ["Pfanne: Reihenfolge", "Pan: word order"],
  },
};

// ---------------------------------------------------------------------------
// Geschichten
// ---------------------------------------------------------------------------
/** Eine Zutat: ein Wort oder eine feste Wortgruppe. Werkzeug-Zutaten kommen roh (base) und brauchen eine Entscheidung (options). */
export interface Tile {
  w: string;
  tool: ToolId;
  base?: string;
  label?: Text;
  options?: string[];
}

export interface Step {
  en: string;
  de: string;
  tiles: Tile[];
}

export interface Story {
  id: string;
  level: 1 | 2 | 3;
  title: Text;
  teaser: Text;
  focus: Text;
  steps: Step[];
  /** Der Schluss – kommt erst beim Servieren aus dem Topf. */
  ending: { en: string; de: string }[];
}

export const COURSES: Record<1 | 2 | 3, Text> = {
  1: ["Vorspeise", "Starter"],
  2: ["Hauptgang", "Main course"],
  3: ["Dessert", "Dessert"],
};

export type Heat = "mild" | "medium" | "hot";
export const HEATS: { id: Heat; name: Text; what: Text }[] = [
  { id: "mild", name: ["Mild", "Mild"], what: ["Die Zutaten liegen fertig da – plus eine falsche. Bring sie in die richtige Reihenfolge.", "The ingredients are ready – plus one wrong one. Put them in order."] },
  { id: "medium", name: ["Mittel", "Medium"], what: ["Die Zutaten sind roh. Herd, Messer, Gewürze und Schneebesen bedienst du selbst.", "The ingredients are raw. You work the stove, knife, spices and whisk yourself."] },
  { id: "hot", name: ["Scharf", "Hot"], what: ["Du schreibst jeden Satz selbst. Nur die rohen Zutaten liegen bereit.", "You write every sentence yourself. Only the raw ingredients are there."] },
];

/** Gedächtnis-Schlüssel einer Zutat. */
export const tileKey = (t: Tile) => (t.base ?? t.w).toLowerCase();

// ---------------------------------------------------------------------------
// Abschmecken: Sätze vergleichen
// ---------------------------------------------------------------------------
const CONTRACTIONS: Record<string, string> = {
  "i'm": "i am",
  "you're": "you are",
  "he's": "he is",
  "she's": "she is",
  "it's": "it is",
  "we're": "we are",
  "they're": "they are",
  "i've": "i have",
  "you've": "you have",
  "we've": "we have",
  "they've": "they have",
  "i'd": "i would",
  "you'd": "you would",
  "he'd": "he would",
  "she'd": "she would",
  "we'd": "we would",
  "they'd": "they would",
  "i'll": "i will",
  "you'll": "you will",
  "he'll": "he will",
  "she'll": "she will",
  "it'll": "it will",
  "we'll": "we will",
  "they'll": "they will",
  "don't": "do not",
  "doesn't": "does not",
  "didn't": "did not",
  "can't": "can not",
  cannot: "can not",
  "couldn't": "could not",
  "wouldn't": "would not",
  "shouldn't": "should not",
  "won't": "will not",
  "isn't": "is not",
  "aren't": "are not",
  "wasn't": "was not",
  "weren't": "were not",
  "haven't": "have not",
  "hasn't": "has not",
  "hadn't": "had not",
  "that's": "that is",
  "what's": "what is",
};

/** Satz in vergleichbare Wörter zerlegen: klein, ohne Satzzeichen, Kurzformen ausgeschrieben. */
export function words(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘`´]/g, "'")
    .replace(/[^a-z' ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((w) => (CONTRACTIONS[w] ?? w).split(" "));
}

/** Getippten Satz prüfen. Liefert die Zutaten (Indizes), die fehlen oder falsch sind. */
export function checkTyped(step: Step, typed: string): { ok: boolean; wrongTiles: number[]; orderOff: boolean } {
  const target = words(step.en);
  const got = words(typed);
  if (got.join(" ") === target.join(" ")) return { ok: true, wrongTiles: [], orderOff: false };

  // Längste gemeinsame Teilfolge: Welche Zielwörter kommen in der richtigen Reihenfolge vor?
  const n = target.length;
  const m = got.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = target[i] === got[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const matched = new Set<number>();
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (target[i] === got[j]) {
      matched.add(i);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }

  const wrongTiles: number[] = [];
  let pos = 0;
  step.tiles.forEach((tile, k) => {
    const len = words(tile.w).length;
    for (let q = pos; q < pos + len; q++)
      if (!matched.has(q)) {
        wrongTiles.push(k);
        break;
      }
    pos += len;
  });
  return { ok: false, wrongTiles, orderOff: wrongTiles.length === 0 || got.length !== target.length };
}

// ---------------------------------------------------------------------------
// Gedächtnis: Frische und Stärke
// ---------------------------------------------------------------------------
export const DAY = 86_400_000;

/** Aktuelle Zeit – nur in Ereignis-Handlern und Effekten aufrufen, nie beim Rendern. */
export const clockNow = () => Date.now();

export interface WordState {
  /** Stabilität in Tagen (0 = noch nie geübt). */
  s: number;
  /** Zeitpunkt des letzten Abrufs (ms). */
  t: number;
}

/** Wie frisch etwas jetzt ist: 1 = gerade geübt, gegen 0 = vergessen. */
export function freshness(ws: WordState | undefined, now: number): number {
  if (!ws || ws.s <= 0) return 0;
  const days = Math.max(0, (now - ws.t) / DAY);
  return Math.exp(-days / ws.s);
}

/** Stärke einer Verbindung (synaptische Stärke), 0 … 1: wächst mit der Stabilität, schwindet mit der Frische. */
export function strength(ws: WordState | undefined, now: number): number {
  if (!ws || ws.s <= 0) return 0;
  const base = Math.min(1, 0.3 + 0.25 * Math.log(1 + ws.s));
  return base * (0.35 + 0.65 * freshness(ws, now));
}

/**
 * Neuer Zustand nach einem Abruf. Richtig: Stabilität wächst (stärker nach einer Pause);
 * `damp` < 1 bremst das Wachstum, wenn man sich unsicher war. Falsch: sinkt.
 */
export function review(ws: WordState | undefined, correct: boolean, now: number, damp = 1): WordState {
  const r = freshness(ws, now);
  if (correct) {
    const prev = ws && ws.s > 0 ? ws.s : 0;
    const grown = prev === 0 ? 1 : Math.min(180, prev * (1 + 2 * (1 - r) + 0.1));
    return { s: Math.max(0.3, prev + (grown - prev) * damp), t: now };
  }
  const s = Math.max(0.15, (ws?.s ?? 0) * 0.4);
  // Nach einem Fehler ist die Antwort gesehen, aber noch wackelig: Frische startet bei ~30 %.
  return { s, t: now - s * 1.2 * DAY };
}

export type LinkState = "new" | "active" | "faded" | "pruned";

export function linkState(ws: WordState | undefined, now: number): LinkState {
  if (!ws || ws.s <= 0) return "new";
  const r = freshness(ws, now);
  if (r < 0.03 && ws.s < 3) return "pruned";
  if (r < 0.25) return "faded";
  return "active";
}
