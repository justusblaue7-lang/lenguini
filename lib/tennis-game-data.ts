import type { LangKey } from "./lernwelten-data";

/**
 * Eine Vokabelfrage für das Tennis-Minispiel: ein deutscher Begriff plus drei
 * Übersetzungsoptionen, von denen genau eine korrekt ist. Die Reihenfolge der
 * Optionen wird beim Servieren zufällig auf die drei Spielfeld-Zonen verteilt
 * (siehe TennisGame) – hier steht nur, welche Option stimmt.
 */
export interface TennisPrompt {
  id: string;
  de: string;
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
  { id: "es-1", de: "der Hund", options: ["el perro", "el gato", "el pájaro"], correctIndex: 0 },
  { id: "es-2", de: "die Katze", options: ["el pato", "el gato", "el oso"], correctIndex: 1 },
  { id: "es-3", de: "das Wasser", options: ["el pan", "el fuego", "el agua"], correctIndex: 2 },
  { id: "es-4", de: "das Brot", options: ["el pan", "la leche", "el huevo"], correctIndex: 0 },
  { id: "es-5", de: "die Sonne", options: ["la luna", "el sol", "la estrella"], correctIndex: 1 },
  { id: "es-6", de: "das Haus", options: ["la casa", "la calle", "la ciudad"], correctIndex: 0 },
  { id: "es-7", de: "essen", options: ["beber", "dormir", "comer"], correctIndex: 2 },
  { id: "es-8", de: "trinken", options: ["beber", "correr", "hablar"], correctIndex: 0 },
  { id: "es-9", de: "sprechen", options: ["escuchar", "hablar", "escribir"], correctIndex: 1 },
  { id: "es-10", de: "der Freund", options: ["el amigo", "el hermano", "el vecino"], correctIndex: 0 },
  { id: "es-11", de: "die Familie", options: ["el trabajo", "la familia", "la escuela"], correctIndex: 1 },
  { id: "es-12", de: "gut", options: ["malo", "bueno", "grande"], correctIndex: 1 },
  { id: "es-13", de: "groß", options: ["pequeño", "rápido", "grande"], correctIndex: 2 },
  { id: "es-14", de: "schnell", options: ["rápido", "lento", "fuerte"], correctIndex: 0 },
  { id: "es-15", de: "die Stadt", options: ["el pueblo", "la ciudad", "el país"], correctIndex: 1 },
  { id: "es-16", de: "das Meer", options: ["el mar", "el río", "el lago"], correctIndex: 0 },
  { id: "es-17", de: "der Apfel", options: ["la naranja", "la manzana", "la uva"], correctIndex: 1 },
  { id: "es-18", de: "heute", options: ["mañana", "ayer", "hoy"], correctIndex: 2 },
  { id: "es-19", de: "morgen", options: ["mañana", "hoy", "ayer"], correctIndex: 0 },
  { id: "es-20", de: "die Zeit", options: ["el tiempo", "la hora", "el momento"], correctIndex: 0 },
  { id: "es-21", de: "arbeiten", options: ["jugar", "trabajar", "descansar"], correctIndex: 1 },
  { id: "es-22", de: "spielen", options: ["jugar", "ganar", "perder"], correctIndex: 0 },
  { id: "es-23", de: "die Schule", options: ["la escuela", "la oficina", "la tienda"], correctIndex: 0 },
  { id: "es-24", de: "das Buch", options: ["la revista", "el libro", "el periódico"], correctIndex: 1 },
];

export const tennisVocab: Partial<Record<LangKey, TennisPrompt[]>> = {
  es: ES,
};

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
