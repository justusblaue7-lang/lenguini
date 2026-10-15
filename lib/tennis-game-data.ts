import type { LangKey } from "./lernwelten-data";
import { FOREIGN_A1 } from "./vocab/a1";
import { FOREIGN_A2B1 } from "./vocab/a2b1";
import { FOREIGN_B2 } from "./vocab/b2";
import { FOREIGN_C1C2 } from "./vocab/c1c2";
import { GERMAN_S1 } from "./vocab/de-s1";
import { GERMAN_S2 } from "./vocab/de-s2";
import { GERMAN_S3 } from "./vocab/de-s3";
import type { ForeignRow, GermanRow } from "./vocab/types";

// ---------------------------------------------------------------------------
// Tipp-Decks für alle vier Lernwelten (aktiver Abruf statt Multiple Choice)
// ---------------------------------------------------------------------------
//
// Eine Übungsform für alle vier Sprachen: freies Eintippen der Antwort statt
// Erkennen unter drei Ablenkern (siehe Active-Recall-Sektion auf der
// Startseite). `answer` ist die Referenzantwort, `alternates` deckt gängige
// Synonyme/Varianten ab, ohne bei der Prüfung beliebig nachsichtig zu werden
// (siehe `isTypingAnswerCorrect`).
//
// Drei Sprachen (Englisch/Spanisch/Französisch) bleiben Vokabel-Decks mit vier
// CEFR-Niveaus. Deutsch ist die Ausnahme: Wer in der deutschen Lernwelt übt,
// lernt nicht Vokabeln der eigenen Muttersprache, sondern Schulstoff des
// Deutschunterrichts – Grammatik, Dramentheorie, Epochen, Stilmittel, große
// Werke. Deshalb drei Klassenstufen-Bänder statt CEFR-Niveaus. `de` ist bei
// ALLEN Decks das Prompt-Feld (bei den drei Vokabel-Sprachen ein deutsches
// Wort zum Übersetzen, beim Deutsch-Deck die Frage selbst, die ohnehin auf
// Deutsch gestellt wird) – `answer` bleibt in jedem Fall das, was eingetippt
// werden soll. So bleibt der Typ unverändert, nur die Bedeutung von `de`
// verschiebt sich von "zu übersetzendes Wort" zu "Frage" – beides ist streng
// genommen "der deutsche Text, der angezeigt wird", nur eben mit
// unterschiedlichem Zweck.
export type TypingLevel = "A1" | "A2B1" | "B2" | "C1C2" | "S1" | "S2" | "S3";

/** Welche Niveaus/Klassenstufen pro Lernwelt zur Auswahl stehen, in Anzeigereihenfolge. */
export const TYPING_LEVELS_BY_LANG: Record<LangKey, TypingLevel[]> = {
  de: ["S1", "S2", "S3"],
  en: ["A1", "A2B1", "B2", "C1C2"],
  es: ["A1", "A2B1", "B2", "C1C2"],
  fr: ["A1", "A2B1", "B2", "C1C2"],
};

export interface TypingPrompt {
  id: string;
  de: string;
  answer: string;
  alternates?: string[];
}

// --- Englisch ---------------------------------------------------------------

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

// --- Spanisch -----------------------------------------------------------

const ES_A1: TypingPrompt[] = [
  { id: "es-a1-1", de: "der Hund", answer: "el perro" },
  { id: "es-a1-2", de: "die Katze", answer: "el gato" },
  { id: "es-a1-3", de: "das Wasser", answer: "el agua" },
  { id: "es-a1-4", de: "das Brot", answer: "el pan" },
  { id: "es-a1-5", de: "das Haus", answer: "la casa" },
  { id: "es-a1-6", de: "die Schule", answer: "la escuela" },
  { id: "es-a1-7", de: "der Freund", answer: "el amigo" },
  { id: "es-a1-8", de: "die Familie", answer: "la familia" },
  { id: "es-a1-9", de: "essen", answer: "comer" },
  { id: "es-a1-10", de: "trinken", answer: "beber" },
  { id: "es-a1-11", de: "schlafen", answer: "dormir" },
  { id: "es-a1-12", de: "spielen", answer: "jugar" },
  { id: "es-a1-13", de: "gut", answer: "bueno" },
  { id: "es-a1-14", de: "schlecht", answer: "malo" },
  { id: "es-a1-15", de: "groß", answer: "grande" },
  { id: "es-a1-16", de: "klein", answer: "pequeño" },
  { id: "es-a1-17", de: "schnell", answer: "rápido" },
  { id: "es-a1-18", de: "langsam", answer: "lento" },
  { id: "es-a1-19", de: "heute", answer: "hoy" },
  { id: "es-a1-20", de: "morgen", answer: "mañana" },
  { id: "es-a1-21", de: "die Zeit", answer: "el tiempo" },
  { id: "es-a1-22", de: "der Tag", answer: "el día" },
  { id: "es-a1-23", de: "die Nacht", answer: "la noche" },
  { id: "es-a1-24", de: "kalt", answer: "frío" },
  { id: "es-a1-25", de: "warm", answer: "cálido", alternates: ["caliente"] },
  { id: "es-a1-26", de: "neu", answer: "nuevo" },
  { id: "es-a1-27", de: "alt", answer: "viejo" },
  { id: "es-a1-28", de: "das Auto", answer: "el coche", alternates: ["el carro", "el auto"] },
  { id: "es-a1-29", de: "laufen", answer: "correr" },
  { id: "es-a1-30", de: "die Farbe", answer: "el color" },
];

const ES_A2B1: TypingPrompt[] = [
  { id: "es-a2-1", de: "die Erfahrung", answer: "la experiencia" },
  { id: "es-a2-2", de: "sich freuen auf", answer: "tener ganas de", alternates: ["esperar con ilusión"] },
  { id: "es-a2-3", de: "die Entscheidung", answer: "la decisión" },
  { id: "es-a2-4", de: "wichtig", answer: "importante" },
  { id: "es-a2-5", de: "das Ziel", answer: "la meta", alternates: ["el objetivo"] },
  { id: "es-a2-6", de: "die Gewohnheit", answer: "la costumbre", alternates: ["el hábito"] },
  { id: "es-a2-7", de: "sich vorstellen", answer: "imaginar", alternates: ["imaginarse"] },
  { id: "es-a2-8", de: "der Unterschied", answer: "la diferencia" },
  { id: "es-a2-9", de: "vergleichen", answer: "comparar" },
  { id: "es-a2-10", de: "die Meinung", answer: "la opinión" },
  { id: "es-a2-11", de: "erlauben", answer: "permitir" },
  { id: "es-a2-12", de: "verbieten", answer: "prohibir" },
  { id: "es-a2-13", de: "die Umgebung", answer: "el entorno", alternates: ["los alrededores"] },
  { id: "es-a2-14", de: "die Gesundheit", answer: "la salud" },
  { id: "es-a2-15", de: "sich verändern", answer: "cambiar" },
  { id: "es-a2-16", de: "verpassen", answer: "perder" },
  { id: "es-a2-17", de: "die Verabredung", answer: "la cita" },
  { id: "es-a2-18", de: "planen", answer: "planear", alternates: ["planificar"] },
  { id: "es-a2-19", de: "empfehlen", answer: "recomendar" },
  { id: "es-a2-20", de: "sich entspannen", answer: "relajarse" },
  { id: "es-a2-21", de: "die Gelegenheit", answer: "la oportunidad" },
  { id: "es-a2-22", de: "teilnehmen an", answer: "participar en" },
  { id: "es-a2-23", de: "sich kümmern um", answer: "cuidar de", alternates: ["ocuparse de"] },
  { id: "es-a2-24", de: "das Ergebnis", answer: "el resultado" },
  { id: "es-a2-25", de: "beeindrucken", answer: "impresionar" },
  { id: "es-a2-26", de: "die Beziehung", answer: "la relación" },
  { id: "es-a2-27", de: "das Verhalten", answer: "el comportamiento" },
  { id: "es-a2-28", de: "aufgeben", answer: "rendirse", alternates: ["abandonar"] },
  { id: "es-a2-29", de: "der Vorteil", answer: "la ventaja" },
  { id: "es-a2-30", de: "der Nachteil", answer: "la desventaja" },
];

const ES_B2: TypingPrompt[] = [
  { id: "es-b2-1", de: "die Herausforderung", answer: "el desafío", alternates: ["el reto"] },
  { id: "es-b2-2", de: "die Auswirkung", answer: "el impacto", alternates: ["la repercusión"] },
  { id: "es-b2-3", de: "vermeiden", answer: "evitar" },
  { id: "es-b2-4", de: "die Verantwortung", answer: "la responsabilidad" },
  { id: "es-b2-5", de: "die Bereitschaft", answer: "la disposición" },
  { id: "es-b2-6", de: "die Wahrnehmung", answer: "la percepción" },
  { id: "es-b2-7", de: "angemessen", answer: "adecuado" },
  { id: "es-b2-8", de: "die Umsetzung", answer: "la implementación" },
  { id: "es-b2-9", de: "die Behauptung", answer: "la afirmación" },
  { id: "es-b2-10", de: "die Zustimmung", answer: "la aprobación", alternates: ["el consentimiento"] },
  { id: "es-b2-11", de: "gewährleisten", answer: "garantizar" },
  { id: "es-b2-12", de: "der Anspruch", answer: "la exigencia", alternates: ["la pretensión"] },
  { id: "es-b2-13", de: "die Einschätzung", answer: "la valoración", alternates: ["la evaluación"] },
  { id: "es-b2-14", de: "der Beitrag", answer: "la contribución", alternates: ["el aporte"] },
  { id: "es-b2-15", de: "die Konsequenz", answer: "la consecuencia" },
  { id: "es-b2-16", de: "die Belastung", answer: "la carga" },
  { id: "es-b2-17", de: "der Umstand", answer: "la circunstancia" },
  { id: "es-b2-18", de: "die Toleranz", answer: "la tolerancia" },
  { id: "es-b2-19", de: "entscheidend", answer: "decisivo" },
  { id: "es-b2-20", de: "die Fähigkeit", answer: "la capacidad" },
  { id: "es-b2-21", de: "der Zusammenhang", answer: "el contexto" },
  { id: "es-b2-22", de: "nachvollziehbar", answer: "comprensible" },
  { id: "es-b2-23", de: "verzichten auf", answer: "renunciar a" },
  { id: "es-b2-24", de: "ausschließen", answer: "excluir" },
  { id: "es-b2-25", de: "überzeugen", answer: "convencer" },
  { id: "es-b2-26", de: "berücksichtigen", answer: "tener en cuenta", alternates: ["considerar"] },
  { id: "es-b2-27", de: "vermitteln", answer: "transmitir" },
  { id: "es-b2-28", de: "die Erkenntnis", answer: "el entendimiento", alternates: ["la comprensión"] },
  { id: "es-b2-29", de: "bewältigen", answer: "superar", alternates: ["afrontar"] },
  { id: "es-b2-30", de: "ausdrücklich", answer: "explícito" },
];

const ES_C1C2: TypingPrompt[] = [
  { id: "es-c1-1", de: "die Voreingenommenheit", answer: "el prejuicio", alternates: ["la parcialidad"] },
  { id: "es-c1-2", de: "unumstritten", answer: "indiscutible" },
  { id: "es-c1-3", de: "vorausschauend", answer: "previsor" },
  { id: "es-c1-4", de: "ausgeprägt", answer: "pronunciado", alternates: ["marcado"] },
  { id: "es-c1-5", de: "verallgemeinern", answer: "generalizar" },
  { id: "es-c1-6", de: "unabdingbar", answer: "imprescindible" },
  { id: "es-c1-7", de: "vertretbar", answer: "defendible", alternates: ["justificable"] },
  { id: "es-c1-8", de: "sich rechtfertigen", answer: "justificarse" },
  { id: "es-c1-9", de: "die Voraussetzung", answer: "el requisito" },
  { id: "es-c1-10", de: "widersprüchlich", answer: "contradictorio" },
  { id: "es-c1-11", de: "der Widerspruch", answer: "la contradicción" },
  { id: "es-c1-12", de: "sich auseinandersetzen mit", answer: "abordar", alternates: ["lidiar con"] },
  { id: "es-c1-13", de: "die Nachhaltigkeit", answer: "la sostenibilidad" },
  { id: "es-c1-14", de: "sich engagieren für", answer: "comprometerse con" },
  { id: "es-c1-15", de: "sich beschweren über", answer: "quejarse de" },
  { id: "es-c1-16", de: "die Gelassenheit", answer: "la serenidad" },
  { id: "es-c1-17", de: "der Anlass", answer: "la ocasión", alternates: ["el motivo"] },
  { id: "es-c1-18", de: "sich einigen auf", answer: "acordar", alternates: ["ponerse de acuerdo"] },
  { id: "es-c1-19", de: "die Verhältnismäßigkeit", answer: "la proporcionalidad" },
  { id: "es-c1-20", de: "die Implikation", answer: "la implicación" },
  { id: "es-c1-21", de: "die Nuance", answer: "el matiz" },
  { id: "es-c1-22", de: "die Ambivalenz", answer: "la ambivalencia" },
  { id: "es-c1-23", de: "das Dilemma", answer: "el dilema" },
  { id: "es-c1-24", de: "die Kohärenz", answer: "la coherencia" },
  { id: "es-c1-25", de: "die Plausibilität", answer: "la plausibilidad" },
  { id: "es-c1-26", de: "unzulänglich", answer: "insuficiente" },
  { id: "es-c1-27", de: "die Prämisse", answer: "la premisa" },
  { id: "es-c1-28", de: "kontrovers", answer: "controvertido" },
  { id: "es-c1-29", de: "die Legitimität", answer: "la legitimidad" },
  { id: "es-c1-30", de: "die Differenzierung", answer: "la diferenciación" },
];

// --- Französisch --------------------------------------------------------

const FR_A1: TypingPrompt[] = [
  { id: "fr-a1-1", de: "der Hund", answer: "le chien" },
  { id: "fr-a1-2", de: "die Katze", answer: "le chat" },
  { id: "fr-a1-3", de: "das Wasser", answer: "l'eau" },
  { id: "fr-a1-4", de: "das Brot", answer: "le pain" },
  { id: "fr-a1-5", de: "das Haus", answer: "la maison" },
  { id: "fr-a1-6", de: "die Schule", answer: "l'école" },
  { id: "fr-a1-7", de: "der Freund", answer: "l'ami" },
  { id: "fr-a1-8", de: "die Familie", answer: "la famille" },
  { id: "fr-a1-9", de: "essen", answer: "manger" },
  { id: "fr-a1-10", de: "trinken", answer: "boire" },
  { id: "fr-a1-11", de: "schlafen", answer: "dormir" },
  { id: "fr-a1-12", de: "spielen", answer: "jouer" },
  { id: "fr-a1-13", de: "gut", answer: "bon" },
  { id: "fr-a1-14", de: "schlecht", answer: "mauvais" },
  { id: "fr-a1-15", de: "groß", answer: "grand" },
  { id: "fr-a1-16", de: "klein", answer: "petit" },
  { id: "fr-a1-17", de: "schnell", answer: "rapide" },
  { id: "fr-a1-18", de: "langsam", answer: "lent" },
  { id: "fr-a1-19", de: "heute", answer: "aujourd'hui" },
  { id: "fr-a1-20", de: "morgen", answer: "demain" },
  { id: "fr-a1-21", de: "die Zeit", answer: "le temps" },
  { id: "fr-a1-22", de: "der Tag", answer: "le jour" },
  { id: "fr-a1-23", de: "die Nacht", answer: "la nuit" },
  { id: "fr-a1-24", de: "kalt", answer: "froid" },
  { id: "fr-a1-25", de: "warm", answer: "chaud" },
  { id: "fr-a1-26", de: "neu", answer: "nouveau" },
  { id: "fr-a1-27", de: "alt", answer: "vieux" },
  { id: "fr-a1-28", de: "das Auto", answer: "la voiture" },
  { id: "fr-a1-29", de: "laufen", answer: "courir" },
  { id: "fr-a1-30", de: "die Farbe", answer: "la couleur" },
];

const FR_A2B1: TypingPrompt[] = [
  { id: "fr-a2-1", de: "die Erfahrung", answer: "l'expérience" },
  { id: "fr-a2-2", de: "sich freuen auf", answer: "avoir hâte de" },
  { id: "fr-a2-3", de: "die Entscheidung", answer: "la décision" },
  { id: "fr-a2-4", de: "wichtig", answer: "important" },
  { id: "fr-a2-5", de: "das Ziel", answer: "le but", alternates: ["l'objectif"] },
  { id: "fr-a2-6", de: "die Gewohnheit", answer: "l'habitude" },
  { id: "fr-a2-7", de: "sich vorstellen", answer: "imaginer" },
  { id: "fr-a2-8", de: "der Unterschied", answer: "la différence" },
  { id: "fr-a2-9", de: "vergleichen", answer: "comparer" },
  { id: "fr-a2-10", de: "die Meinung", answer: "l'opinion", alternates: ["l'avis"] },
  { id: "fr-a2-11", de: "erlauben", answer: "permettre" },
  { id: "fr-a2-12", de: "verbieten", answer: "interdire" },
  { id: "fr-a2-13", de: "die Umgebung", answer: "l'environnement", alternates: ["les alentours"] },
  { id: "fr-a2-14", de: "die Gesundheit", answer: "la santé" },
  { id: "fr-a2-15", de: "sich verändern", answer: "changer" },
  { id: "fr-a2-16", de: "verpassen", answer: "manquer" },
  { id: "fr-a2-17", de: "die Verabredung", answer: "le rendez-vous" },
  { id: "fr-a2-18", de: "planen", answer: "planifier", alternates: ["prévoir"] },
  { id: "fr-a2-19", de: "empfehlen", answer: "recommander" },
  { id: "fr-a2-20", de: "sich entspannen", answer: "se détendre" },
  { id: "fr-a2-21", de: "die Gelegenheit", answer: "l'occasion" },
  { id: "fr-a2-22", de: "teilnehmen an", answer: "participer à" },
  { id: "fr-a2-23", de: "sich kümmern um", answer: "s'occuper de" },
  { id: "fr-a2-24", de: "das Ergebnis", answer: "le résultat" },
  { id: "fr-a2-25", de: "beeindrucken", answer: "impressionner" },
  { id: "fr-a2-26", de: "die Beziehung", answer: "la relation" },
  { id: "fr-a2-27", de: "das Verhalten", answer: "le comportement" },
  { id: "fr-a2-28", de: "aufgeben", answer: "abandonner", alternates: ["renoncer"] },
  { id: "fr-a2-29", de: "der Vorteil", answer: "l'avantage" },
  { id: "fr-a2-30", de: "der Nachteil", answer: "l'inconvénient", alternates: ["le désavantage"] },
];

const FR_B2: TypingPrompt[] = [
  { id: "fr-b2-1", de: "die Herausforderung", answer: "le défi" },
  { id: "fr-b2-2", de: "die Auswirkung", answer: "l'impact", alternates: ["la répercussion"] },
  { id: "fr-b2-3", de: "vermeiden", answer: "éviter" },
  { id: "fr-b2-4", de: "die Verantwortung", answer: "la responsabilité" },
  { id: "fr-b2-5", de: "die Bereitschaft", answer: "la disposition", alternates: ["la volonté"] },
  { id: "fr-b2-6", de: "die Wahrnehmung", answer: "la perception" },
  { id: "fr-b2-7", de: "angemessen", answer: "approprié", alternates: ["adéquat"] },
  { id: "fr-b2-8", de: "die Umsetzung", answer: "la mise en œuvre" },
  { id: "fr-b2-9", de: "die Behauptung", answer: "l'affirmation" },
  { id: "fr-b2-10", de: "die Zustimmung", answer: "l'approbation", alternates: ["le consentement"] },
  { id: "fr-b2-11", de: "gewährleisten", answer: "garantir" },
  { id: "fr-b2-12", de: "der Anspruch", answer: "l'exigence", alternates: ["la prétention"] },
  { id: "fr-b2-13", de: "die Einschätzung", answer: "l'évaluation" },
  { id: "fr-b2-14", de: "der Beitrag", answer: "la contribution" },
  { id: "fr-b2-15", de: "die Konsequenz", answer: "la conséquence" },
  { id: "fr-b2-16", de: "die Belastung", answer: "la charge" },
  { id: "fr-b2-17", de: "der Umstand", answer: "la circonstance" },
  { id: "fr-b2-18", de: "die Toleranz", answer: "la tolérance" },
  { id: "fr-b2-19", de: "entscheidend", answer: "décisif" },
  { id: "fr-b2-20", de: "die Fähigkeit", answer: "la capacité" },
  { id: "fr-b2-21", de: "der Zusammenhang", answer: "le contexte" },
  { id: "fr-b2-22", de: "nachvollziehbar", answer: "compréhensible" },
  { id: "fr-b2-23", de: "verzichten auf", answer: "renoncer à" },
  { id: "fr-b2-24", de: "ausschließen", answer: "exclure" },
  { id: "fr-b2-25", de: "überzeugen", answer: "convaincre" },
  { id: "fr-b2-26", de: "berücksichtigen", answer: "tenir compte de", alternates: ["prendre en considération"] },
  { id: "fr-b2-27", de: "vermitteln", answer: "transmettre" },
  { id: "fr-b2-28", de: "die Erkenntnis", answer: "la prise de conscience", alternates: ["la compréhension"] },
  { id: "fr-b2-29", de: "bewältigen", answer: "surmonter", alternates: ["faire face à"] },
  { id: "fr-b2-30", de: "ausdrücklich", answer: "explicite" },
];

const FR_C1C2: TypingPrompt[] = [
  { id: "fr-c1-1", de: "die Voreingenommenheit", answer: "le préjugé", alternates: ["la partialité"] },
  { id: "fr-c1-2", de: "unumstritten", answer: "incontesté" },
  { id: "fr-c1-3", de: "vorausschauend", answer: "prévoyant" },
  { id: "fr-c1-4", de: "ausgeprägt", answer: "prononcé", alternates: ["marqué"] },
  { id: "fr-c1-5", de: "verallgemeinern", answer: "généraliser" },
  { id: "fr-c1-6", de: "unabdingbar", answer: "indispensable" },
  { id: "fr-c1-7", de: "vertretbar", answer: "défendable", alternates: ["justifiable"] },
  { id: "fr-c1-8", de: "sich rechtfertigen", answer: "se justifier" },
  { id: "fr-c1-9", de: "die Voraussetzung", answer: "le prérequis", alternates: ["la condition préalable"] },
  { id: "fr-c1-10", de: "widersprüchlich", answer: "contradictoire" },
  { id: "fr-c1-11", de: "der Widerspruch", answer: "la contradiction" },
  { id: "fr-c1-12", de: "sich auseinandersetzen mit", answer: "aborder" },
  { id: "fr-c1-13", de: "die Nachhaltigkeit", answer: "la durabilité" },
  { id: "fr-c1-14", de: "sich engagieren für", answer: "s'engager pour" },
  { id: "fr-c1-15", de: "sich beschweren über", answer: "se plaindre de" },
  { id: "fr-c1-16", de: "die Gelassenheit", answer: "la sérénité" },
  { id: "fr-c1-17", de: "der Anlass", answer: "l'occasion", alternates: ["le motif"] },
  { id: "fr-c1-18", de: "sich einigen auf", answer: "se mettre d'accord sur" },
  { id: "fr-c1-19", de: "die Verhältnismäßigkeit", answer: "la proportionnalité" },
  { id: "fr-c1-20", de: "die Implikation", answer: "l'implication" },
  { id: "fr-c1-21", de: "die Nuance", answer: "la nuance" },
  { id: "fr-c1-22", de: "die Ambivalenz", answer: "l'ambivalence" },
  { id: "fr-c1-23", de: "das Dilemma", answer: "le dilemme" },
  { id: "fr-c1-24", de: "die Kohärenz", answer: "la cohérence" },
  { id: "fr-c1-25", de: "die Plausibilität", answer: "la plausibilité" },
  { id: "fr-c1-26", de: "unzulänglich", answer: "insuffisant" },
  { id: "fr-c1-27", de: "die Prämisse", answer: "la prémisse" },
  { id: "fr-c1-28", de: "kontrovers", answer: "controversé" },
  { id: "fr-c1-29", de: "die Legitimität", answer: "la légitimité" },
  { id: "fr-c1-30", de: "die Differenzierung", answer: "la différenciation" },
];

// --- Deutsch (Schulstoff Deutschunterricht, keine Vokabeln) -------------
//
// S1 = Klasse 5–7: Grammatik-Grundbegriffe, einfache Textsorten, erste
// Stilmittel. S2 = Klasse 8–10: komplexere Grammatik, Freytags Pyramide,
// erste Epochen, mittlere Stilmittel. S3 = Klasse 11–13/Abitur: Redeformen,
// anspruchsvolle Stilmittel, volle Epochenkunde, Kanon-Autoren und -Werke.
// `de` ist hier die Frage selbst (auf Deutsch), `answer` der Fachbegriff
// bzw. Werk-/Autorenname, der eingetippt werden soll.

const DE_S1: TypingPrompt[] = [
  { id: "de-s1-1", de: "Wie nennt man Wörter wie „Tisch“, „Freiheit“ oder „Berlin“?", answer: "Nomen", alternates: ["Substantiv", "Hauptwort"] },
  { id: "de-s1-2", de: "Welche Wortart beschreibt eine Tätigkeit, z. B. „laufen“ oder „denken“?", answer: "Verb", alternates: ["Tätigkeitswort", "Zeitwort"] },
  { id: "de-s1-3", de: "Welche Wortart beschreibt eine Eigenschaft, z. B. „schnell“ oder „blau“?", answer: "Adjektiv", alternates: ["Eigenschaftswort", "Wiewort"] },
  { id: "de-s1-4", de: "Wie heißt das Satzglied, das die Frage „Wer oder was?“ beantwortet?", answer: "Subjekt" },
  { id: "de-s1-5", de: "Wie heißt das Satzglied, das vom konjugierten Verb gebildet wird?", answer: "Prädikat" },
  { id: "de-s1-6", de: "In welcher Zeitform steht der Satz „Ich gehe zur Schule“?", answer: "Präsens", alternates: ["Gegenwart"] },
  { id: "de-s1-7", de: "In welcher Zeitform steht der Satz „Ich ging zur Schule“?", answer: "Präteritum", alternates: ["Vergangenheit", "Imperfekt"] },
  { id: "de-s1-8", de: "Wie heißt die Zeitform von „Ich bin gegangen“?", answer: "Perfekt" },
  { id: "de-s1-9", de: "Wie heißt die Zeitform, die man mit „werden“ + Infinitiv bildet, z. B. „Ich werde gehen“?", answer: "Futur", alternates: ["Futur I"] },
  { id: "de-s1-10", de: "Wie nennt man ein Wort, das ein Nomen ersetzt, z. B. „er“, „sie“, „es“?", answer: "Pronomen", alternates: ["Fürwort"] },
  { id: "de-s1-11", de: "Wie nennt man kurze Erzählungen mit sprechenden Tieren, die eine Lehre vermitteln?", answer: "Fabel" },
  { id: "de-s1-12", de: "Wie nennt man Erzählungen mit Zauberei, Feen und gutem Ausgang, z. B. von den Gebrüdern Grimm?", answer: "Märchen" },
  { id: "de-s1-13", de: "Wie nennt man das gleichklingende Ende zweier Verszeilen, z. B. „Haus“ und „Maus“?", answer: "Reim" },
  { id: "de-s1-14", de: "Wie nennt man den Vergleich zweier Dinge mit „wie“, z. B. „stark wie ein Bär“?", answer: "Vergleich" },
  { id: "de-s1-15", de: "Welches Satzzeichen steht am Ende einer Frage?", answer: "Fragezeichen" },
  { id: "de-s1-16", de: "Welches Satzzeichen trennt Satzglieder oder Aufzählungen?", answer: "Komma" },
  { id: "de-s1-17", de: "Wie nennt man den Teil eines Wortes, der bei Verben unverändert bleibt, z. B. „geh-“ in „gehen“?", answer: "Wortstamm", alternates: ["Stamm"] },
  { id: "de-s1-18", de: "Wie heißt das Gegenteil von „Singular“?", answer: "Plural", alternates: ["Mehrzahl"] },
  { id: "de-s1-19", de: "Wie nennt man die Grundform eines Verbs, z. B. „laufen“, „sein“, „gehen“?", answer: "Infinitiv", alternates: ["Grundform"] },
  { id: "de-s1-20", de: "Wie heißt ein Satz, der allein stehen kann und ein eigenes finites Verb hat?", answer: "Hauptsatz" },
  { id: "de-s1-21", de: "Wie heißt ein Satz, der nicht allein stehen kann und von einem Hauptsatz abhängt?", answer: "Nebensatz" },
  { id: "de-s1-22", de: "Wie nennt man Wörter mit gleicher oder ähnlicher Bedeutung, z. B. „schön“ und „hübsch“?", answer: "Synonym", alternates: ["Synonyme"] },
  { id: "de-s1-23", de: "Wie nennt man Wörter mit entgegengesetzter Bedeutung, z. B. „heiß“ und „kalt“?", answer: "Antonym", alternates: ["Gegenteil", "Antonyme"] },
  { id: "de-s1-24", de: "In welchem Fall steht das direkte Objekt, z. B. in „Ich sehe den Hund“?", answer: "Akkusativ" },
  { id: "de-s1-25", de: "In welchem Fall steht das indirekte Objekt, z. B. in „Ich gebe dem Hund einen Knochen“?", answer: "Dativ" },
  { id: "de-s1-26", de: "Wie heißt der Fall, der Besitz anzeigt, z. B. „das Buch des Lehrers“?", answer: "Genitiv" },
  { id: "de-s1-27", de: "Welcher Fall steht für das Subjekt eines Satzes?", answer: "Nominativ" },
  { id: "de-s1-28", de: "Wie nennt man ein Wort, das vor einem Nomen steht und dessen Geschlecht anzeigt, z. B. „der“, „die“, „das“?", answer: "Artikel" },
  { id: "de-s1-29", de: "Wie nennt man eine spannende, oft mündlich überlieferte Erzählung von Helden oder übernatürlichen Wesen, z. B. die Nibelungensage?", answer: "Sage" },
  { id: "de-s1-30", de: "Wie nennt man ein Wort, das ein Verb näher beschreibt, z. B. „schnell“ in „Er läuft schnell“?", answer: "Adverb", alternates: ["Umstandswort"] },
];

const DE_S2: TypingPrompt[] = [
  { id: "de-s2-1", de: "Wie heißt die Verbform, die einen Wunsch oder eine Möglichkeit ausdrückt, z. B. „Ich würde gehen“?", answer: "Konjunktiv", alternates: ["Konjunktiv II"] },
  { id: "de-s2-2", de: "Wie heißt die Satzform, in der das Subjekt die Handlung selbst ausführt, z. B. „Der Hund beißt den Mann“?", answer: "Aktiv" },
  { id: "de-s2-3", de: "Wie heißt die Satzform, in der das Subjekt die Handlung erleidet, z. B. „Der Mann wird gebissen“?", answer: "Passiv" },
  { id: "de-s2-4", de: "Wie nennt man einen Nebensatz, der einen Grund angibt und mit „weil“ oder „da“ eingeleitet wird?", answer: "Kausalsatz" },
  { id: "de-s2-5", de: "Wie nennt man einen Nebensatz, der eine Bedingung nennt und mit „wenn“ oder „falls“ eingeleitet wird?", answer: "Konditionalsatz" },
  { id: "de-s2-6", de: "Wie nennt man einen Nebensatz, der ein Ziel oder einen Zweck angibt, meist mit „damit“?", answer: "Finalsatz" },
  { id: "de-s2-7", de: "Wie nennt man einen Nebensatz, der einen Gegensatz ausdrückt, z. B. mit „obwohl“?", answer: "Konzessivsatz" },
  { id: "de-s2-8", de: "Wie heißt der erste Teil eines klassischen Dramas nach Gustav Freytag, der die Ausgangssituation zeigt?", answer: "Exposition" },
  { id: "de-s2-9", de: "Wie heißt der Höhepunkt eines Dramas in der Freytagschen Pyramide?", answer: "Peripetie", alternates: ["Höhepunkt"] },
  { id: "de-s2-10", de: "Wie heißt der Wendepunkt hin zum Unglück am Ende eines klassischen Dramas?", answer: "Katastrophe" },
  { id: "de-s2-11", de: "Wie heißt der Teil der Freytagschen Pyramide vor dem Höhepunkt, in dem sich der Konflikt zuspitzt?", answer: "steigende Handlung" },
  { id: "de-s2-12", de: "Wie heißt der Teil der Freytagschen Pyramide nach dem Höhepunkt, in dem sich die Handlung dem Ende zuneigt?", answer: "fallende Handlung" },
  { id: "de-s2-13", de: "Wie nennt man einen Redebeitrag, den eine Figur allein auf der Bühne spricht?", answer: "Monolog" },
  { id: "de-s2-14", de: "Wie nennt man das Gespräch zwischen zwei oder mehr Figuren auf der Bühne?", answer: "Dialog" },
  { id: "de-s2-15", de: "Wie nennt man Anweisungen des Autors zu Bühnenbild, Gestik oder Betonung, die nicht gesprochen werden?", answer: "Regieanweisung" },
  { id: "de-s2-16", de: "Wie nennt man die Wiederholung eines Wortes am Anfang aufeinanderfolgender Verse oder Sätze?", answer: "Anapher" },
  { id: "de-s2-17", de: "Wie nennt man es, wenn einem Ding oder Tier menschliche Eigenschaften verliehen werden, z. B. „der Wind flüstert“?", answer: "Personifikation" },
  { id: "de-s2-18", de: "Wie nennt man eine bewusste Übertreibung, z. B. „Ich habe dir das schon tausendmal gesagt“?", answer: "Hyperbel" },
  { id: "de-s2-19", de: "Wie nennt man das Weglassen von Satzteilen, z. B. „Je mehr, desto besser“?", answer: "Ellipse" },
  { id: "de-s2-20", de: "Wie heißt die literarische Epoche (ca. 1767–1785), in der Gefühl, Genie und Rebellion gegen Autoritäten im Zentrum standen?", answer: "Sturm und Drang" },
  { id: "de-s2-21", de: "Welcher Dichter schrieb gemeinsam mit Schiller die Weimarer Klassik entscheidend mit?", answer: "Goethe", alternates: ["Johann Wolfgang von Goethe", "Johann Wolfgang Goethe"] },
  { id: "de-s2-22", de: "Wie heißt Goethes Briefroman über einen jungen Mann, der an unerfüllter Liebe verzweifelt?", answer: "Die Leiden des jungen Werther", alternates: ["Die Leiden des jungen Werthers"] },
  { id: "de-s2-23", de: "Wie heißt Schillers Drama über einen Schweizer Freiheitskämpfer und Armbrustschützen?", answer: "Wilhelm Tell" },
  { id: "de-s2-24", de: "Wie heißt die literarische Epoche, die sich für Fantasie, Nacht, Sehnsucht und das Unheimliche begeisterte (ca. 1795–1840)?", answer: "Romantik" },
  { id: "de-s2-25", de: "Wie nennt man ein kurzes, meist gereimtes Sprachkunstwerk, das Gefühle oder Bilder verdichtet ausdrückt?", answer: "Gedicht" },
  { id: "de-s2-26", de: "Wie nennt man einen inhaltlich zusammengehörenden Abschnitt eines Gedichts, vergleichbar mit einem Absatz?", answer: "Strophe" },
  { id: "de-s2-27", de: "Wie nennt man das Reimschema, bei dem sich jeweils zwei aufeinanderfolgende Zeilen reimen (aabb)?", answer: "Paarreim" },
  { id: "de-s2-28", de: "Wie nennt man das Reimschema abab?", answer: "Kreuzreim" },
  { id: "de-s2-29", de: "Wie nennt man das Reimschema abba?", answer: "umarmender Reim", alternates: ["umschließender Reim"] },
  { id: "de-s2-30", de: "In welcher Erzähltechnik wird von einem „Ich“ erzählt, das selbst Teil der Handlung ist?", answer: "Ich-Erzähler", alternates: ["Ich-Perspektive"] },
];

const DE_S3: TypingPrompt[] = [
  { id: "de-s3-1", de: "Wie heißt die Redeform, die fremde Aussagen wiedergibt, ohne sie wörtlich zu zitieren, z. B. „Er sagte, er komme später“?", answer: "indirekte Rede" },
  { id: "de-s3-2", de: "Welcher Konjunktiv wird für die indirekte Rede verwendet, z. B. „er komme“, „sie sei“?", answer: "Konjunktiv I" },
  { id: "de-s3-3", de: "Wie nennt man ein Satzgefüge mit mehreren, ineinander verschachtelten Nebensätzen?", answer: "Schachtelsatz" },
  { id: "de-s3-4", de: "Wie nennt man die Wiederholung eines gleichen Anfangskonsonanten in aufeinanderfolgenden Wörtern, z. B. „Milch macht müde Männer munter“?", answer: "Alliteration" },
  { id: "de-s3-5", de: "Wie nennt man eine rhetorische Figur, bei der Satzteile in umgekehrter Reihenfolge wiederholt werden, z. B. „Einer für alle, alle für einen“?", answer: "Chiasmus" },
  { id: "de-s3-6", de: "Wie nennt man eine bewusst untertreibende, oft doppelt verneinte Aussage, z. B. „nicht unklug“?", answer: "Litotes" },
  { id: "de-s3-7", de: "Wie nennt man das Überfließen eines Satzes über das Zeilenende eines Verses hinaus?", answer: "Enjambement" },
  { id: "de-s3-8", de: "Wie nennt man die Steigerung von Aussagen in einer Reihe, z. B. „kam, sah und siegte“?", answer: "Klimax" },
  { id: "de-s3-9", de: "Wie nennt man die Verbindung zweier gegensätzlicher Begriffe, z. B. „bittersüß“ oder „beredtes Schweigen“?", answer: "Oxymoron" },
  { id: "de-s3-10", de: "Wie nennt man das Ersetzen eines Begriffs durch einen sachlich verwandten Begriff, z. B. „Bacchus“ für Wein?", answer: "Metonymie" },
  { id: "de-s3-11", de: "Wie nennt man die Übertragung eines Wortes in einen anderen Bedeutungsbereich durch Ähnlichkeit, z. B. „der Fuß des Berges“?", answer: "Metapher" },
  { id: "de-s3-12", de: "In welcher literarischen Epoche (ca. 1786–1805) standen Humanität, Harmonie und das Ideal des „schönen Menschen“ im Zentrum?", answer: "Weimarer Klassik", alternates: ["Klassik"] },
  { id: "de-s3-13", de: "Wie heißt die literarische Epoche des Vormärz und Biedermeier (ca. 1815–1848), geprägt vom Spannungsfeld zwischen politischem Aufbruch und bürgerlichem Rückzug?", answer: "Vormärz", alternates: ["Biedermeier"] },
  { id: "de-s3-14", de: "Wie heißt die literarische Epoche (ca. 1848–1890), die den Alltag möglichst wirklichkeitsgetreu darstellte?", answer: "Realismus" },
  { id: "de-s3-15", de: "Wie heißt die literarische Epoche (ca. 1880–1900), die soziale Missstände schonungslos und wissenschaftlich-genau darstellte?", answer: "Naturalismus" },
  { id: "de-s3-16", de: "Wie heißt die literarische Epoche (ca. 1905–1925), die mit verzerrter, intensiver Bildsprache innere Zustände und Weltuntergangsstimmung ausdrückte?", answer: "Expressionismus" },
  { id: "de-s3-17", de: "Wie heißt die literarische Strömung nach dem Expressionismus (ab ca. 1920), die sich auf nüchterne, sachliche Darstellung konzentrierte?", answer: "Neue Sachlichkeit" },
  { id: "de-s3-18", de: "Welches Werk Goethes gilt als sein Hauptwerk und behandelt den Pakt eines Gelehrten mit dem Teufel Mephisto?", answer: "Faust" },
  { id: "de-s3-19", de: "Wie heißt Schillers Drama um Intrigen zwischen Adel und Bürgertum, das den bürgerlichen Trauerspiel-Typ prägte?", answer: "Kabale und Liebe" },
  { id: "de-s3-20", de: "Welcher Prager Autor schrieb „Die Verwandlung“, in der sich Gregor Samsa in ein Ungeziefer verwandelt?", answer: "Kafka", alternates: ["Franz Kafka"] },
  { id: "de-s3-21", de: "Welcher Dramatiker entwickelte das „epische Theater“, u. a. in „Der gute Mensch von Sezuan“?", answer: "Brecht", alternates: ["Bertolt Brecht"] },
  { id: "de-s3-22", de: "Wie nennt man Brechts Technik, das Publikum bewusst aus der Illusion zu reißen, damit es das Geschehen kritisch reflektiert?", answer: "Verfremdungseffekt", alternates: ["V-Effekt"] },
  { id: "de-s3-23", de: "Welcher Lyriker schrieb die „Duineser Elegien“ und Dinggedichte wie „Der Panther“?", answer: "Rilke", alternates: ["Rainer Maria Rilke"] },
  { id: "de-s3-24", de: "Wie nennt man ein Gedicht, das einen einzelnen Gegenstand oder ein Tier in seinem Wesen erfasst, wie bei Rilke typisch?", answer: "Dinggedicht" },
  { id: "de-s3-25", de: "Wie heißt die feste italienische Gedichtform aus 14 Versen, meist in zwei Quartetten und zwei Terzetten?", answer: "Sonett" },
  { id: "de-s3-26", de: "Wie nennt man das antike Versmaß mit einer betonten und zwei unbetonten Silben, z. B. im Hexameter?", answer: "Daktylus" },
  { id: "de-s3-27", de: "Wie nennt man das Versmaß mit regelmäßigem Wechsel von unbetonter und betonter Silbe, bei Goethe häufig verwendet?", answer: "Jambus" },
  { id: "de-s3-28", de: "Wie heißt der Erzähler, der von außen alles über die Figuren weiß, auch ihre Gedanken?", answer: "auktorialer Erzähler", alternates: ["allwissender Erzähler"] },
  { id: "de-s3-29", de: "Wie heißt der Erzähler, der nur aus der begrenzten Sicht einer Figur erzählt?", answer: "personaler Erzähler" },
  { id: "de-s3-30", de: "Wie nennt man den ungefiltert wiedergegebenen Gedankenfluss einer Figur?", answer: "Bewusstseinsstrom", alternates: ["innerer Monolog"] },
];

// --- Erweiterung: je 100 weitere Karten pro Niveau und Sprache (lib/vocab/*) ----------------
//
// Die ersten 30 Karten pro Deck stehen oben, die Erweiterung hängt sich mit fortlaufenden IDs an.
// Englisch, Spanisch und Französisch teilen sich pro Niveau dieselbe deutsche Wortliste.

const FOREIGN_BY_LEVEL: Record<"A1" | "A2B1" | "B2" | "C1C2", { rows: ForeignRow[]; idPart: string }> = {
  A1: { rows: FOREIGN_A1, idPart: "a1" },
  A2B1: { rows: FOREIGN_A2B1, idPart: "a2" },
  B2: { rows: FOREIGN_B2, idPart: "b2" },
  C1C2: { rows: FOREIGN_C1C2, idPart: "c1" },
};

const LANG_COLUMN = { en: 1, es: 2, fr: 3 } as const;

function foreignExtension(lang: "en" | "es" | "fr", level: keyof typeof FOREIGN_BY_LEVEL): TypingPrompt[] {
  const { rows, idPart } = FOREIGN_BY_LEVEL[level];
  return rows.map((row, i) => {
    const alternates = row[4]?.[lang];
    return {
      id: `${lang}-${idPart}-${31 + i}`,
      de: row[0],
      answer: row[LANG_COLUMN[lang]] as string,
      ...(alternates && alternates.length > 0 ? { alternates } : {}),
    };
  });
}

function germanExtension(prefix: "s1" | "s2" | "s3", rows: GermanRow[]): TypingPrompt[] {
  return rows.map(([de, answer, alternates], i) => ({
    id: `de-${prefix}-${31 + i}`,
    de,
    answer,
    ...(alternates && alternates.length > 0 ? { alternates } : {}),
  }));
}

export const typingVocab: Record<LangKey, Record<TypingLevel, TypingPrompt[]>> = {
  en: {
    A1: [...EN_A1, ...foreignExtension("en", "A1")],
    A2B1: [...EN_A2B1, ...foreignExtension("en", "A2B1")],
    B2: [...EN_B2, ...foreignExtension("en", "B2")],
    C1C2: [...EN_C1C2, ...foreignExtension("en", "C1C2")],
    S1: [],
    S2: [],
    S3: [],
  },
  es: {
    A1: [...ES_A1, ...foreignExtension("es", "A1")],
    A2B1: [...ES_A2B1, ...foreignExtension("es", "A2B1")],
    B2: [...ES_B2, ...foreignExtension("es", "B2")],
    C1C2: [...ES_C1C2, ...foreignExtension("es", "C1C2")],
    S1: [],
    S2: [],
    S3: [],
  },
  fr: {
    A1: [...FR_A1, ...foreignExtension("fr", "A1")],
    A2B1: [...FR_A2B1, ...foreignExtension("fr", "A2B1")],
    B2: [...FR_B2, ...foreignExtension("fr", "B2")],
    C1C2: [...FR_C1C2, ...foreignExtension("fr", "C1C2")],
    S1: [],
    S2: [],
    S3: [],
  },
  de: {
    S1: [...DE_S1, ...germanExtension("s1", GERMAN_S1)],
    S2: [...DE_S2, ...germanExtension("s2", GERMAN_S2)],
    S3: [...DE_S3, ...germanExtension("s3", GERMAN_S3)],
    A1: [],
    A2B1: [],
    B2: [],
    C1C2: [],
  },
};

/**
 * Normalisiert eine Nutzereingabe für den Abgleich: Groß-/Kleinschreibung,
 * diakritische Zeichen (Akzente), ein optionales führendes "to " (englischer
 * Infinitivpartikel) und Satzzeichen sollen nie über richtig/falsch
 * entscheiden – nur der eigentliche Inhalt zählt. Das gilt sprachübergreifend:
 * bei Spanisch/Französisch macht das Tippen ohne Akzente die Übung nicht
 * unfairer, bei Deutsch schadet die Regel nicht (dort greift sie einfach nie).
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
