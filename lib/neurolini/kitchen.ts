import { WORD_INDEX, type ShelfKey, type Word } from "./words-en";

/*
 * Neurolini – die Sprachküche.
 *
 * Ein kleines, echtes neuronales Netz in Küchenbildern:
 *   Zutaten (Wörter)          → Eingabeschicht   (Werte x = wie frisch ein Wort gerade im Gedächtnis ist)
 *   Vorbereiten (3 Werkzeuge) → versteckte Schicht 1
 *   Kochen (3 Kochstellen)    → versteckte Schicht 2
 *   Abendessen (Gespräch)     → Ausgabe y
 *   Gewürze                   → Bias (Aussprache, Mut, Kultur)
 *
 * Gelernt wird wie im Gehirn (Neuroplastizität): Jede richtige Antwort beim
 * Abrufen stärkt die Verbindungen eines Wortes; ohne Übung verblassen sie
 * (Vergessenskurve), lange ungenutzte Wege verschwinden ganz (Pruning).
 * Das Gedächtnismodell ist bewusst einfach: Abrufbarkeit R = e^(−t/S),
 * S = Stabilität in Tagen, wächst mit jedem Abruf – am stärksten, wenn
 * zwischen zwei Abrufen etwas Zeit vergangen ist (verteiltes Wiederholen).
 */

export type Text = readonly [de: string, en: string];

// ---------------------------------------------------------------------------
// Regale (Wortarten)
// ---------------------------------------------------------------------------
export const SHELVES: Record<ShelfKey, { name: Text; what: Text; color: string }> = {
  f: {
    name: ["Salz & Öl", "Salt & oil"],
    what: [
      "Kleine Wörter, die in jedes Gericht gehören: the, and, you, to …",
      "Little words that go into every dish: the, and, you, to …",
    ],
    color: "#C9A27A",
  },
  n: {
    name: ["Gemüse", "Vegetables"],
    what: [
      "Dinge-Wörter: Sie geben dem Gericht Inhalt – house, friend, water …",
      "Thing words: they give the dish substance – house, friend, water …",
    ],
    color: "#F26A21",
  },
  v: {
    name: ["Grundzutaten", "Staples"],
    what: [
      "Tu-Wörter: Ohne sie wird kein Satz satt – go, eat, like …",
      "Doing words: without them no sentence fills you up – go, eat, like …",
    ],
    color: "#8F3A1F",
  },
  a: {
    name: ["Kräuter", "Herbs"],
    what: [
      "Wie-Wörter: Sie machen alles bunt und genau – big, fresh, often …",
      "Describing words: they add colour and detail – big, fresh, often …",
    ],
    color: "#D9A03F",
  },
};

// ---------------------------------------------------------------------------
// Werkzeuge (versteckte Neuronen)
// ---------------------------------------------------------------------------
export type PrepTool = "knife" | "bowl" | "pan";
export type Station = "stove" | "pot" | "plate";
export type ToolId = PrepTool | Station;

export const PREP_TOOLS: PrepTool[] = ["knife", "bowl", "pan"];
export const STATIONS: Station[] = ["stove", "pot", "plate"];

export const TOOLS: Record<ToolId, { name: Text; skill: Text; what: Text; example: string }> = {
  knife: {
    name: ["Messer", "Knife"],
    skill: ["Wortformen", "Word forms"],
    what: ["Schneidet Wörter in die passende Form.", "Cuts words into the right shape."],
    example: "go → went · friend → friends",
  },
  bowl: {
    name: ["Schüssel", "Bowl"],
    skill: ["Wortpartner", "Word partners"],
    what: ["Mischt, was zusammengehört.", "Mixes what belongs together."],
    example: "a cup of tea · make a plan",
  },
  pan: {
    name: ["Pfanne", "Pan"],
    skill: ["Satzbau", "Word order"],
    what: ["Brät alles in der richtigen Reihenfolge an.", "Fries everything in the right order."],
    example: "I · like · music",
  },
  stove: {
    name: ["Herd", "Stove"],
    skill: ["Zeitformen", "Tenses"],
    what: ["Die Garzeit bestimmt die Zeit: jetzt, gestern, morgen.", "Cooking time sets the tense: now, yesterday, tomorrow."],
    example: "I go · I went · I will go",
  },
  pot: {
    name: ["Topf", "Pot"],
    skill: ["Verbinden", "Linking"],
    what: ["Schmort einzelne Gedanken zu einem Eintopf zusammen.", "Stews single thoughts together."],
    example: "and · but · because · so",
  },
  plate: {
    name: ["Anrichten", "Plating"],
    skill: ["Fragen & Höflichkeit", "Questions & manners"],
    what: ["Macht das Gericht einladend für dein Gegenüber.", "Makes the dish inviting for the other person."],
    example: "Could you …? · please · thank you",
  },
};

// ---------------------------------------------------------------------------
// Gewürze (Bias)
// ---------------------------------------------------------------------------
export type SpiceId = "say" | "brave" | "culture";
export const SPICES: Record<SpiceId, { name: Text; how: Text; color: string }> = {
  say: {
    name: ["Aussprache", "Pronunciation"],
    how: ["Wächst, wenn du dir Wörter und Gespräche anhörst.", "Grows when you listen to words and conversations."],
    color: "#B4532A",
  },
  brave: {
    name: ["Mut", "Courage"],
    how: ["Wächst, wenn du schnell antwortest – wie im echten Gespräch.", "Grows when you answer quickly – like in a real conversation."],
    color: "#E0832F",
  },
  culture: {
    name: ["Kultur", "Culture"],
    how: ["Wächst mit jedem Küchengeheimnis, das du liest.", "Grows with every kitchen secret you read."],
    color: "#C99A3B",
  },
};

// ---------------------------------------------------------------------------
// Rezeptmengen (Grundgewichte)
// ---------------------------------------------------------------------------
/** Wie stark ein Wort je nach Regal in ein Werkzeug fließt (Grundgewicht vor dem Üben). */
export const BASE_IN: Record<ShelfKey, Record<PrepTool, number>> = {
  f: { knife: 0.2, bowl: 0.7, pan: 0.9 },
  n: { knife: 0.6, bowl: 0.8, pan: 0.4 },
  v: { knife: 0.9, bowl: 0.5, pan: 0.8 },
  a: { knife: 0.3, bowl: 0.8, pan: 0.5 },
};

/** Vom Vorbereiten zum Kochen: welche Vorarbeit welche Kochstelle braucht. */
export const PREP_TO_STATION: Record<PrepTool, Record<Station, number>> = {
  knife: { stove: 0.9, pot: 0.3, plate: 0.3 },
  bowl: { stove: 0.3, pot: 0.8, plate: 0.6 },
  pan: { stove: 0.5, pot: 0.6, plate: 0.9 },
};

// ---------------------------------------------------------------------------
// Gerichte (Gesprächssituationen)
// ---------------------------------------------------------------------------
export interface Dish {
  id: string;
  course: 1 | 2 | 3;
  title: Text;
  situation: Text;
  ingredients: string[];
  /** Wie wichtig jede Kochstelle für dieses Gericht ist (Gewichte zur Ausgabe). */
  stations: Record<Station, number>;
  dialogue: { speaker: "A" | "B"; en: string; de: string }[];
  secret: Text;
}

export const COURSES: Record<1 | 2 | 3, Text> = {
  1: ["Vorspeise", "Starter"],
  2: ["Hauptgang", "Main course"],
  3: ["Dessert", "Dessert"],
};

export const DISHES: Dish[] = [
  {
    id: "hello",
    course: 1,
    title: ["Hallo, wer bist du?", "Hi, who are you?"],
    situation: ["Du lernst jemanden kennen.", "You meet someone new."],
    ingredients: ["hello", "name", "my", "your", "what", "where", "from", "live"],
    stations: { stove: 0.3, pot: 0.4, plate: 1 },
    dialogue: [
      { speaker: "A", en: "Hello! My name is Mia. What is your name?", de: "Hallo! Ich heiße Mia. Wie heißt du?" },
      { speaker: "B", en: "Hi, I am Tom. Where are you from?", de: "Hi, ich bin Tom. Woher kommst du?" },
      { speaker: "A", en: "I am from Berlin. And you?", de: "Ich komme aus Berlin. Und du?" },
      { speaker: "B", en: "I live here in London. Nice to meet you!", de: "Ich wohne hier in London. Schön, dich kennenzulernen!" },
    ],
    secret: [
      "„Nice to meet you“ sagt man beim ersten Hallo. Beim Abschied heißt es dann „Nice meeting you“.",
      "You say “Nice to meet you” when you first say hello. When you say goodbye, it becomes “Nice meeting you”.",
    ],
  },
  {
    id: "likes",
    course: 1,
    title: ["Was magst du?", "What do you like?"],
    situation: ["Ihr erzählt euch von euren Hobbys.", "You tell each other about your hobbies."],
    ingredients: ["like", "love", "play", "game", "music", "very", "much", "too"],
    stations: { stove: 0.3, pot: 0.7, plate: 0.7 },
    dialogue: [
      { speaker: "A", en: "What do you like to do?", de: "Was machst du gern?" },
      { speaker: "B", en: "I love music, and I like to play games.", de: "Ich liebe Musik, und ich spiele gern Spiele." },
      { speaker: "A", en: "Me too! But I don't like sports very much.", de: "Ich auch! Aber Sport mag ich nicht so sehr." },
      { speaker: "B", en: "That's okay. Let's play a game together!", de: "Kein Problem. Lass uns zusammen ein Spiel spielen!" },
    ],
    secret: [
      "Wer etwas nicht mag, sagt es auf Englisch gern weich: „I'm not really into sports“ klingt freundlicher als „I hate sports“.",
      "People often say they dislike something softly: “I'm not really into sports” sounds friendlier than “I hate sports”.",
    ],
  },
  {
    id: "restaurant",
    course: 2,
    title: ["Im Restaurant bestellen", "Ordering at a restaurant"],
    situation: ["Du bestellst dein Abendessen.", "You order your dinner."],
    ingredients: ["would", "please", "water", "fish", "some", "thank", "evening", "all"],
    stations: { stove: 0.3, pot: 0.5, plate: 1 },
    dialogue: [
      { speaker: "A", en: "Good evening! What would you like?", de: "Guten Abend! Was möchten Sie?" },
      { speaker: "B", en: "I would like the fish, please. And some water.", de: "Ich hätte gern den Fisch, bitte. Und etwas Wasser." },
      { speaker: "A", en: "Of course. Anything else?", de: "Natürlich. Sonst noch etwas?" },
      { speaker: "B", en: "No, thank you. That's all.", de: "Nein, danke. Das ist alles." },
    ],
    secret: [
      "„I would like …“ klingt viel höflicher als „I want …“. Und in Großbritannien steht das Trinkgeld oft schon als „service charge“ auf der Rechnung.",
      "“I would like …” sounds much more polite than “I want …”. And in Britain the tip is often already on the bill as a “service charge”.",
    ],
  },
  {
    id: "yesterday",
    course: 2,
    title: ["Von gestern erzählen", "Talking about yesterday"],
    situation: ["Du erzählst, was du erlebt hast.", "You tell someone what you did."],
    ingredients: ["yesterday", "did", "went", "was", "friend", "city", "then", "home"],
    stations: { stove: 1, pot: 0.7, plate: 0.4 },
    dialogue: [
      { speaker: "A", en: "What did you do yesterday?", de: "Was hast du gestern gemacht?" },
      { speaker: "B", en: "I went to the city with a friend.", de: "Ich bin mit einem Freund in die Stadt gegangen." },
      { speaker: "A", en: "Was it fun?", de: "Hat es Spaß gemacht?" },
      { speaker: "B", en: "Yes! Then it got late, so we went home.", de: "Ja! Dann wurde es spät, also sind wir nach Hause gegangen." },
    ],
    secret: [
      "Erzählt wird im Englischen meist im „simple past“: I went, I saw, it was. Aus „ich bin gegangen“ wird also „I went“ – nicht „I am gone“.",
      "In English you usually tell stories in the simple past: I went, I saw, it was.",
    ],
  },
  {
    id: "plans",
    course: 3,
    title: ["Pläne machen", "Making plans"],
    situation: ["Ihr verabredet euch.", "You arrange to meet."],
    ingredients: ["tomorrow", "going", "will", "visit", "family", "together", "next", "week"],
    stations: { stove: 1, pot: 0.6, plate: 0.6 },
    dialogue: [
      { speaker: "A", en: "What are you going to do tomorrow?", de: "Was hast du morgen vor?" },
      { speaker: "B", en: "I am going to visit my family. We will cook together.", de: "Ich besuche meine Familie. Wir werden zusammen kochen." },
      { speaker: "A", en: "That sounds nice! Shall we meet next week?", de: "Das klingt schön! Wollen wir uns nächste Woche treffen?" },
      { speaker: "B", en: "Good idea. I will call you.", de: "Gute Idee. Ich rufe dich an." },
    ],
    secret: [
      "„going to“ steht für Pläne, die schon feststehen. „will“ passt zu spontanen Entscheidungen: „I will call you.“",
      "“Going to” is for plans you have already made. “Will” fits decisions you make on the spot: “I will call you.”",
    ],
  },
  {
    id: "opinion",
    course: 3,
    title: ["Deine Meinung sagen", "Saying what you think"],
    situation: ["Ihr diskutiert über ein Thema.", "You discuss a topic."],
    ingredients: ["think", "because", "important", "really", "but", "sometimes", "need", "every"],
    stations: { stove: 0.4, pot: 1, plate: 0.6 },
    dialogue: [
      { speaker: "A", en: "What do you think about learning languages?", de: "Was hältst du davon, Sprachen zu lernen?" },
      { speaker: "B", en: "I think it is really important, because you can talk to more people.", de: "Ich finde es wirklich wichtig, weil man mit mehr Menschen reden kann." },
      { speaker: "A", en: "I agree. But sometimes it is hard.", de: "Stimmt. Aber manchmal ist es schwer." },
      { speaker: "B", en: "That's true. So we need to practice every day.", de: "Das stimmt. Also müssen wir jeden Tag üben." },
    ],
    secret: [
      "Mit „I think …“, „because …“ und „but …“ wird aus einzelnen Sätzen eine Meinung. Widersprochen wird oft höflich: „I see your point, but …“",
      "“I think …”, “because …” and “but …” turn single sentences into an opinion. People often disagree politely: “I see your point, but …”",
    ],
  },
];

export const SERVE_AT = 0.7;

// ---------------------------------------------------------------------------
// Gedächtnis: Frische und Stärke eines Wortes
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

/** Wie frisch ein Wort jetzt ist: 1 = gerade geübt, gegen 0 = vergessen. */
export function freshness(ws: WordState | undefined, now: number): number {
  if (!ws || ws.s <= 0) return 0;
  const days = Math.max(0, (now - ws.t) / DAY);
  return Math.exp(-days / ws.s);
}

/** Stärke der Verbindungen eines Wortes (synaptische Stärke), 0,4 … 1,6. */
export function connection(ws: WordState | undefined): number {
  if (!ws || ws.s <= 0) return 0.4;
  return Math.min(1.6, 0.4 + 0.3 * Math.log(1 + ws.s));
}

/** Neuer Zustand nach einem Abruf. Richtig: Stabilität wächst (stärker nach einer Pause). Falsch: sinkt. */
export function review(ws: WordState | undefined, correct: boolean, now: number): WordState {
  const r = freshness(ws, now);
  if (correct) {
    const s = !ws || ws.s <= 0 ? 1 : Math.min(180, ws.s * (1 + 2 * (1 - r) + 0.1));
    return { s, t: now };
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

// ---------------------------------------------------------------------------
// Das Netz rechnen
// ---------------------------------------------------------------------------
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

export interface Spices {
  say: number;
  brave: number;
  culture: number;
}

export interface NetInput {
  word: Word;
  x: number; // Frische
  g: number; // Verbindungsstärke
  state: LinkState;
}

export interface NetResult {
  inputs: NetInput[];
  /** Gewicht jeder Verbindung Wort → Werkzeug (Grundmenge × Stärke). */
  w1: Record<string, Record<PrepTool, number>>;
  h1: Record<PrepTool, number>;
  h2: Record<Station, number>;
  bias: { plate: number; out: number };
  y: number;
}

export function runNetwork(dish: Dish, words: Record<string, WordState>, spices: Spices, now: number): NetResult {
  const inputs: NetInput[] = dish.ingredients
    .map((en) => WORD_INDEX.get(en))
    .filter((w): w is Word => Boolean(w))
    .map((word) => {
      const ws = words[word.en];
      return { word, x: freshness(ws, now), g: connection(ws), state: linkState(ws, now) };
    });

  const w1: NetResult["w1"] = {};
  const h1 = {} as Record<PrepTool, number>;
  for (const tool of PREP_TOOLS) {
    let sum = 0;
    let norm = 0;
    for (const inp of inputs) {
      const base = BASE_IN[inp.word.shelf][tool];
      const w = base * inp.g;
      (w1[inp.word.en] ??= {} as Record<PrepTool, number>)[tool] = w;
      sum += w * inp.x;
      norm += base;
    }
    // Aktivierung: Unter einer Mindesthitze passiert wenig, darüber „brutzelt“ es.
    h1[tool] = sigmoid(6 * (sum / norm - 0.45));
  }

  const biasPlate = 1.2 * spices.culture;
  const h2 = {} as Record<Station, number>;
  for (const st of STATIONS) {
    let sum = 0;
    let norm = 0;
    for (const tool of PREP_TOOLS) {
      sum += PREP_TO_STATION[tool][st] * h1[tool];
      norm += PREP_TO_STATION[tool][st];
    }
    h2[st] = sigmoid(6 * (sum / norm - 0.5) + (st === "plate" ? biasPlate : 0));
  }

  const biasOut = 0.9 * spices.say + 0.9 * spices.brave;
  let sum = 0;
  let norm = 0;
  for (const st of STATIONS) {
    sum += dish.stations[st] * h2[st];
    norm += dish.stations[st];
  }
  const y = sigmoid(7 * (sum / norm - 0.6) + biasOut);

  return { inputs, w1, h1, h2, bias: { plate: biasPlate, out: biasOut }, y };
}

// ---------------------------------------------------------------------------
// Übungsrunden
// ---------------------------------------------------------------------------
/** Grundbedeutung(en) eines deutschen Eintrags, für den Vergleich von Antwortmöglichkeiten. */
function meanings(de: string): string[] {
  return de
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .split(/[,;]/)
    .map((m) => m.trim())
    .filter(Boolean);
}

/** Vier Antwortmöglichkeiten: das richtige Wort und drei aus demselben Regal, die nicht dasselbe bedeuten. */
export function makeOptions(word: Word, pool: Word[], rand: () => number = Math.random): string[] {
  const own = new Set(meanings(word.de));
  // Ablenker aus der Nähe im Häufigkeitsrang: ähnlich vertraute Wörter, nicht beliebige Exoten.
  const candidates = pool
    .filter((w) => w.shelf === word.shelf && w.en !== word.en && !meanings(w.de).some((m) => own.has(m)))
    .sort((a, b) => Math.abs(a.rank - word.rank) - Math.abs(b.rank - word.rank))
    .slice(0, 40);
  const picked: string[] = [];
  while (picked.length < 3 && candidates.length > 0) {
    const i = Math.floor(rand() * candidates.length);
    picked.push(candidates.splice(i, 1)[0].en);
  }
  const options = [...picked, word.en];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}
