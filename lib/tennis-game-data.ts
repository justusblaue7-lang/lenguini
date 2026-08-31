import type { LangKey } from "./lernwelten-data";

/**
 * Eine Vokabelfrage für das Tennis-Minispiel: ein deutscher Begriff plus drei
 * Übersetzungsoptionen, von denen genau eine korrekt ist. Die Reihenfolge der
 * Optionen wird beim Servieren zufällig auf die drei Spielfeld-Zonen verteilt
 * (siehe TennisGame) – hier steht nur, welche Option stimmt.
 *
 * `deEn` ist die englische Fassung des Hinweisworts. Anders als bei
 * `TypingPrompt` unten ist das Zielspiel hier Spanisch, nicht Deutsch oder
 * Englisch – der Hinweis ist also reines Gerüst (irgendeine dem Spielenden
 * verständliche Sprache), keine feste Übungsrichtung. Bei EN-Sprachwahl der
 * Seite kann er deshalb gefahrlos übersetzt werden, ohne die Übung zu
 * verändern; die spanischen `options` bleiben davon unberührt.
 */
export interface TennisPrompt {
  id: string;
  de: string;
  deEn: string;
  options: string[];
  correctIndex: number;
}

/**
 * Deck für Spanisch (A1/A2-Grundwortschatz, thematisch gruppiert, damit die
 * Distraktoren plausibel bleiben statt beliebig zu sein).
 *
 * Weitere Sprachen ergänzen: einfach `fr`/`en`/`de` in `tennisVocab` unten
 * befüllen – TennisGame liest die Daten sprachabhängig.
 */
const ES: TennisPrompt[] = [
  { id: "es-1", de: "der Hund", deEn: "dog", options: ["el perro", "el gato", "el pájaro"], correctIndex: 0 },
  { id: "es-2", de: "die Katze", deEn: "cat", options: ["el pato", "el gato", "el oso"], correctIndex: 1 },
  { id: "es-3", de: "das Wasser", deEn: "water", options: ["el pan", "el fuego", "el agua"], correctIndex: 2 },
  { id: "es-4", de: "das Brot", deEn: "bread", options: ["el pan", "la leche", "el huevo"], correctIndex: 0 },
  { id: "es-5", de: "die Sonne", deEn: "sun", options: ["la luna", "el sol", "la estrella"], correctIndex: 1 },
  { id: "es-6", de: "das Haus", deEn: "house", options: ["la casa", "la calle", "la ciudad"], correctIndex: 0 },
  { id: "es-7", de: "essen", deEn: "to eat", options: ["beber", "dormir", "comer"], correctIndex: 2 },
  { id: "es-8", de: "trinken", deEn: "to drink", options: ["beber", "correr", "hablar"], correctIndex: 0 },
  { id: "es-9", de: "sprechen", deEn: "to speak", options: ["escuchar", "hablar", "escribir"], correctIndex: 1 },
  { id: "es-10", de: "der Freund", deEn: "friend", options: ["el amigo", "el hermano", "el vecino"], correctIndex: 0 },
  { id: "es-11", de: "die Familie", deEn: "family", options: ["el trabajo", "la familia", "la escuela"], correctIndex: 1 },
  { id: "es-12", de: "gut", deEn: "good", options: ["malo", "bueno", "grande"], correctIndex: 1 },
  { id: "es-13", de: "groß", deEn: "big", options: ["pequeño", "rápido", "grande"], correctIndex: 2 },
  { id: "es-14", de: "schnell", deEn: "fast", options: ["rápido", "lento", "fuerte"], correctIndex: 0 },
  { id: "es-15", de: "die Stadt", deEn: "city", options: ["el pueblo", "la ciudad", "el país"], correctIndex: 1 },
  { id: "es-16", de: "das Meer", deEn: "sea", options: ["el mar", "el río", "el lago"], correctIndex: 0 },
  { id: "es-17", de: "der Apfel", deEn: "apple", options: ["la naranja", "la manzana", "la uva"], correctIndex: 1 },
  { id: "es-18", de: "heute", deEn: "today", options: ["mañana", "ayer", "hoy"], correctIndex: 2 },
  { id: "es-19", de: "morgen", deEn: "tomorrow", options: ["mañana", "hoy", "ayer"], correctIndex: 0 },
  { id: "es-20", de: "die Zeit", deEn: "time", options: ["el tiempo", "la hora", "el momento"], correctIndex: 0 },
  { id: "es-21", de: "arbeiten", deEn: "to work", options: ["jugar", "trabajar", "descansar"], correctIndex: 1 },
  { id: "es-22", de: "spielen", deEn: "to play", options: ["jugar", "ganar", "perder"], correctIndex: 0 },
  { id: "es-23", de: "die Schule", deEn: "school", options: ["la escuela", "la oficina", "la tienda"], correctIndex: 0 },
  { id: "es-24", de: "das Buch", deEn: "book", options: ["la revista", "el libro", "el periódico"], correctIndex: 1 },
];

export const tennisVocab: Partial<Record<LangKey, TennisPrompt[]>> = {
  es: ES,
};

// ---------------------------------------------------------------------------
// Englisch – Tipp-Decks (A1 / A2–B1 / B2 / C1–C2)
// ---------------------------------------------------------------------------
//
// Andere Übungsform als oben: kein Multiple Choice mit drei Ablenkern,
// sondern freies Eintippen der Übersetzung – aktiver Abruf statt Wiederer-
// kennen (siehe Active-Recall-Sektion auf der Startseite). Deshalb auch ein
// eigener Typ statt `TennisPrompt`: `answer` ist die Referenzübersetzung,
// `alternates` deckt gängige Synonyme ab, ohne bei der Prüfung beliebig
// nachsichtig zu werden (siehe `isTypingAnswerCorrect` in TennisTypingGame).
//
// Vier Niveaustufen statt einer festen: die Vorstellung, was "einfach" oder
// "schwer" genug ist, hängt vollständig davon ab, wer gerade spielt – ein
// Fünftklässler und eine Studentin im Auslandssemester brauchen denselben
// Spielmechanismus, aber komplett unterschiedlichen Wortschatz. Die Auswahl
// passiert deshalb VOR dem Spielstart (siehe Level-Auswahl in
// TennisTypingGame), nicht als Schwierigkeitsgrad, der sich nachträglich
// "anfühlt".
export type TypingLevel = "A1" | "A2B1" | "B2" | "C1C2";

export const TYPING_LEVELS: TypingLevel[] = ["A1", "A2B1", "B2", "C1C2"];

// `de` bleibt hier bewusst UNÜBERSETZT, unabhängig von der Seitensprache:
// anders als bei `TennisPrompt` oben ist dieses Deck Englisch-spezifisch –
// die Übung IST "Deutsch -> Englisch übersetzen". Würde der Hinweis bei
// EN-Sprachwahl ebenfalls ins Englische wechseln, verschwände der
// Übersetzungsanlass komplett (Hinweis und gesuchte Antwort wären dieselbe
// Sprache). Die feste Zielsprache liegt hier am Deck selbst, nicht an der
// UI-Sprache – vergleichbar mit dem "bekommen"/"become"-Beispiel oben auf
// der Startseite, das ebenfalls sprachunabhängig Deutsch bleibt.
export interface TypingPrompt {
  id: string;
  de: string;
  answer: string;
  alternates?: string[];
}

const EN_A1: TypingPrompt[] = [
  { id: "en-a1-1", de: "der Hund", answer: "dog" },
  { id: "en-a1-2", de: "die Katze", answer: "cat" },
  { id: "en-a1-3", de: "das Wasser", answer: "water" },
  { id: "en-a1-4", de: "das Brot", answer: "bread" },
  { id: "en-a1-5", de: "das Haus", answer: "house" },
  { id: "en-a1-6", de: "die Schule", answer: "school" },
  { id: "en-a1-7", de: "der Freund", answer: "friend" },
  { id: "en-a1-8", de: "die Familie", answer: "family" },
  { id: "en-a1-9", de: "essen", answer: "to eat", alternates: ["eat"] },
  { id: "en-a1-10", de: "trinken", answer: "to drink", alternates: ["drink"] },
  { id: "en-a1-11", de: "schlafen", answer: "to sleep", alternates: ["sleep"] },
  { id: "en-a1-12", de: "spielen", answer: "to play", alternates: ["play"] },
  { id: "en-a1-13", de: "gut", answer: "good" },
  { id: "en-a1-14", de: "schlecht", answer: "bad" },
  { id: "en-a1-15", de: "groß", answer: "big", alternates: ["large"] },
  { id: "en-a1-16", de: "klein", answer: "small", alternates: ["little"] },
  { id: "en-a1-17", de: "schnell", answer: "fast", alternates: ["quick"] },
  { id: "en-a1-18", de: "langsam", answer: "slow" },
  { id: "en-a1-19", de: "heute", answer: "today" },
  { id: "en-a1-20", de: "morgen", answer: "tomorrow" },
  { id: "en-a1-21", de: "die Zeit", answer: "time" },
  { id: "en-a1-22", de: "der Tag", answer: "day" },
  { id: "en-a1-23", de: "die Nacht", answer: "night" },
  { id: "en-a1-24", de: "kalt", answer: "cold" },
  { id: "en-a1-25", de: "warm", answer: "warm" },
  { id: "en-a1-26", de: "neu", answer: "new" },
  { id: "en-a1-27", de: "alt", answer: "old" },
  { id: "en-a1-28", de: "das Auto", answer: "car" },
  { id: "en-a1-29", de: "laufen", answer: "to run", alternates: ["run"] },
  { id: "en-a1-30", de: "die Farbe", answer: "color", alternates: ["colour"] },
];

const EN_A2B1: TypingPrompt[] = [
  { id: "en-a2-1", de: "die Erfahrung", answer: "experience" },
  { id: "en-a2-2", de: "sich freuen auf", answer: "to look forward to", alternates: ["look forward to"] },
  { id: "en-a2-3", de: "die Entscheidung", answer: "decision" },
  { id: "en-a2-4", de: "wichtig", answer: "important" },
  { id: "en-a2-5", de: "das Ziel", answer: "goal", alternates: ["aim", "target"] },
  { id: "en-a2-6", de: "die Gewohnheit", answer: "habit" },
  { id: "en-a2-7", de: "sich vorstellen", answer: "to imagine", alternates: ["imagine", "to introduce oneself"] },
  { id: "en-a2-8", de: "der Unterschied", answer: "difference" },
  { id: "en-a2-9", de: "vergleichen", answer: "to compare", alternates: ["compare"] },
  { id: "en-a2-10", de: "die Meinung", answer: "opinion" },
  { id: "en-a2-11", de: "erlauben", answer: "to allow", alternates: ["allow", "to permit", "permit"] },
  { id: "en-a2-12", de: "verbieten", answer: "to forbid", alternates: ["forbid", "to ban", "ban", "to prohibit"] },
  { id: "en-a2-13", de: "die Umgebung", answer: "surroundings", alternates: ["environment"] },
  { id: "en-a2-14", de: "die Gesundheit", answer: "health" },
  { id: "en-a2-15", de: "sich verändern", answer: "to change", alternates: ["change"] },
  { id: "en-a2-16", de: "verpassen", answer: "to miss", alternates: ["miss"] },
  { id: "en-a2-17", de: "die Verabredung", answer: "appointment", alternates: ["date"] },
  { id: "en-a2-18", de: "planen", answer: "to plan", alternates: ["plan"] },
  { id: "en-a2-19", de: "empfehlen", answer: "to recommend", alternates: ["recommend"] },
  { id: "en-a2-20", de: "sich entspannen", answer: "to relax", alternates: ["relax"] },
  { id: "en-a2-21", de: "die Gelegenheit", answer: "opportunity", alternates: ["chance"] },
  { id: "en-a2-22", de: "teilnehmen an", answer: "to take part in", alternates: ["take part in", "to participate in"] },
  { id: "en-a2-23", de: "sich kümmern um", answer: "to take care of", alternates: ["take care of", "to look after", "look after"] },
  { id: "en-a2-24", de: "das Ergebnis", answer: "result", alternates: ["outcome"] },
  { id: "en-a2-25", de: "beeindrucken", answer: "to impress", alternates: ["impress"] },
  { id: "en-a2-26", de: "die Beziehung", answer: "relationship" },
  { id: "en-a2-27", de: "das Verhalten", answer: "behavior", alternates: ["behaviour"] },
  { id: "en-a2-28", de: "aufgeben", answer: "to give up", alternates: ["give up"] },
  { id: "en-a2-29", de: "der Vorteil", answer: "advantage", alternates: ["benefit"] },
  { id: "en-a2-30", de: "der Nachteil", answer: "disadvantage", alternates: ["drawback"] },
];

const EN_B2: TypingPrompt[] = [
  { id: "en-b2-1", de: "die Herausforderung", answer: "challenge" },
  { id: "en-b2-2", de: "die Auswirkung", answer: "impact", alternates: ["effect"] },
  { id: "en-b2-3", de: "vermeiden", answer: "to avoid", alternates: ["avoid"] },
  { id: "en-b2-4", de: "die Verantwortung", answer: "responsibility" },
  { id: "en-b2-5", de: "die Bereitschaft", answer: "willingness" },
  { id: "en-b2-6", de: "die Wahrnehmung", answer: "perception" },
  { id: "en-b2-7", de: "angemessen", answer: "appropriate", alternates: ["adequate"] },
  { id: "en-b2-8", de: "die Umsetzung", answer: "implementation" },
  { id: "en-b2-9", de: "die Behauptung", answer: "claim", alternates: ["assertion"] },
  { id: "en-b2-10", de: "die Zustimmung", answer: "approval", alternates: ["consent"] },
  { id: "en-b2-11", de: "gewährleisten", answer: "to ensure", alternates: ["ensure", "to guarantee", "guarantee"] },
  { id: "en-b2-12", de: "der Anspruch", answer: "claim", alternates: ["demand", "standard"] },
  { id: "en-b2-13", de: "die Einschätzung", answer: "assessment", alternates: ["estimation"] },
  { id: "en-b2-14", de: "der Beitrag", answer: "contribution" },
  { id: "en-b2-15", de: "die Konsequenz", answer: "consequence" },
  { id: "en-b2-16", de: "die Belastung", answer: "burden", alternates: ["strain"] },
  { id: "en-b2-17", de: "der Umstand", answer: "circumstance" },
  { id: "en-b2-18", de: "die Toleranz", answer: "tolerance" },
  { id: "en-b2-19", de: "entscheidend", answer: "decisive", alternates: ["crucial"] },
  { id: "en-b2-20", de: "die Fähigkeit", answer: "ability", alternates: ["capability"] },
  { id: "en-b2-21", de: "der Zusammenhang", answer: "context", alternates: ["connection"] },
  { id: "en-b2-22", de: "nachvollziehbar", answer: "comprehensible", alternates: ["understandable"] },
  { id: "en-b2-23", de: "verzichten auf", answer: "to forgo", alternates: ["forgo", "to do without", "do without"] },
  { id: "en-b2-24", de: "ausschließen", answer: "to exclude", alternates: ["exclude", "to rule out", "rule out"] },
  { id: "en-b2-25", de: "überzeugen", answer: "to convince", alternates: ["convince", "to persuade", "persuade"] },
  { id: "en-b2-26", de: "berücksichtigen", answer: "to consider", alternates: ["consider", "to take into account"] },
  { id: "en-b2-27", de: "vermitteln", answer: "to convey", alternates: ["convey", "to mediate", "mediate"] },
  { id: "en-b2-28", de: "die Erkenntnis", answer: "insight", alternates: ["realization", "realisation"] },
  { id: "en-b2-29", de: "bewältigen", answer: "to cope with", alternates: ["cope with", "to manage", "manage", "to overcome", "overcome"] },
  { id: "en-b2-30", de: "ausdrücklich", answer: "explicit", alternates: ["explicitly"] },
];

const EN_C1C2: TypingPrompt[] = [
  { id: "en-c1-1", de: "die Voreingenommenheit", answer: "bias" },
  { id: "en-c1-2", de: "unumstritten", answer: "undisputed" },
  { id: "en-c1-3", de: "vorausschauend", answer: "far-sighted", alternates: ["farsighted", "forward-thinking"] },
  { id: "en-c1-4", de: "ausgeprägt", answer: "pronounced", alternates: ["distinct"] },
  { id: "en-c1-5", de: "verallgemeinern", answer: "to generalize", alternates: ["generalize", "generalise", "to generalise"] },
  { id: "en-c1-6", de: "unabdingbar", answer: "indispensable", alternates: ["essential"] },
  { id: "en-c1-7", de: "vertretbar", answer: "justifiable", alternates: ["defensible"] },
  { id: "en-c1-8", de: "sich rechtfertigen", answer: "to justify oneself", alternates: ["justify oneself"] },
  { id: "en-c1-9", de: "die Voraussetzung", answer: "prerequisite", alternates: ["requirement", "precondition"] },
  { id: "en-c1-10", de: "widersprüchlich", answer: "contradictory" },
  { id: "en-c1-11", de: "der Widerspruch", answer: "contradiction" },
  { id: "en-c1-12", de: "sich auseinandersetzen mit", answer: "to deal with", alternates: ["deal with", "to engage with", "engage with"] },
  { id: "en-c1-13", de: "die Nachhaltigkeit", answer: "sustainability" },
  { id: "en-c1-14", de: "sich engagieren für", answer: "to get involved in", alternates: ["get involved in", "to commit to", "commit to"] },
  { id: "en-c1-15", de: "sich beschweren über", answer: "to complain about", alternates: ["complain about"] },
  { id: "en-c1-16", de: "die Gelassenheit", answer: "composure", alternates: ["calmness"] },
  { id: "en-c1-17", de: "der Anlass", answer: "occasion", alternates: ["reason", "cause"] },
  { id: "en-c1-18", de: "sich einigen auf", answer: "to agree on", alternates: ["agree on"] },
  { id: "en-c1-19", de: "die Verhältnismäßigkeit", answer: "proportionality" },
  { id: "en-c1-20", de: "die Implikation", answer: "implication" },
  { id: "en-c1-21", de: "die Nuance", answer: "nuance" },
  { id: "en-c1-22", de: "die Ambivalenz", answer: "ambivalence" },
  { id: "en-c1-23", de: "das Dilemma", answer: "dilemma" },
  { id: "en-c1-24", de: "die Kohärenz", answer: "coherence" },
  { id: "en-c1-25", de: "die Plausibilität", answer: "plausibility" },
  { id: "en-c1-26", de: "unzulänglich", answer: "inadequate", alternates: ["insufficient"] },
  { id: "en-c1-27", de: "die Prämisse", answer: "premise" },
  { id: "en-c1-28", de: "kontrovers", answer: "controversial" },
  { id: "en-c1-29", de: "die Legitimität", answer: "legitimacy" },
  { id: "en-c1-30", de: "die Differenzierung", answer: "differentiation" },
];

export const typingVocab: Partial<Record<LangKey, Record<TypingLevel, TypingPrompt[]>>> = {
  en: { A1: EN_A1, A2B1: EN_A2B1, B2: EN_B2, C1C2: EN_C1C2 },
};

/**
 * Normalisiert eine Nutzereingabe für den Abgleich: Groß-/Kleinschreibung,
 * ein optionales führendes "to " (Infinitivpartikel) und Satzzeichen sollen
 * nie über richtig/falsch entscheiden – nur der eigentliche Wortschatz zählt.
 */
function normalizeTypingAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .replace(/^to\s+/, "")
    .replace(/[.,!?;:"'’‘“”()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isTypingAnswerCorrect(input: string, prompt: TypingPrompt): boolean {
  const normalized = normalizeTypingAnswer(input);
  if (!normalized) return false;
  const candidates = [prompt.answer, ...(prompt.alternates ?? [])].map(normalizeTypingAnswer);
  return candidates.includes(normalized);
}

/**
 * Deterministischer Shuffle (Fisher-Yates mit LCG statt Math.random()):
 * Der Seed darf erst nach einer Nutzerinteraktion entstehen (siehe
 * lernwelten-data.ts), damit Server- und Client-Render nie auseinanderlaufen.
 */
export function seededShuffle<T>(items: T[], seed: number): T[] {
  const result = [...items];
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;

  for (let i = result.length - 1; i > 0; i -= 1) {
    state = (state * 48271) % 2147483647;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}
