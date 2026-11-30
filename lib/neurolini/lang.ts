import type { Guest } from "./kitchen";
import type { Product } from "./dishes";

/*
 * Die Kochsprachen von Neurolini: Englisch, Spanisch, Französisch. Gekocht wird in der
 * Zielsprache – Begriffe, Impulse, Projekte, Abruffragen und alles, was Lenguini in der Küche
 * sagt. Erklärt wird in der Sprache der Seite (Deutsch oder Englisch).
 */

/** Ein Text in beiden Seitensprachen: [Deutsch, Englisch]. */
export type Text = readonly [de: string, en: string];

export type Lang = "en" | "es" | "fr";
export const LANG_IDS: Lang[] = ["en", "es", "fr"];
export const isLang = (x: unknown): x is Lang => LANG_IDS.includes(x as Lang);

/** Wie schwer gekocht wird – zwei Stufen, bewusst ohne Niveau-Etiketten. */
export type Mode = "easy" | "advanced";
export const MODE_IDS: Mode[] = ["easy", "advanced"];
export const isMode = (x: unknown): x is Mode => MODE_IDS.includes(x as Mode);
export const MODES: Record<Mode, { name: Text; hint: Text }> = {
  easy: { name: ["Einfach", "Simple"], hint: ["Kurze Fassung, einfache Sätze, du erklärst für ein Kleinkind.", "Short version, simple sentences, you explain to a toddler."] },
  advanced: { name: ["Fortgeschritten", "Advanced"], hint: ["Der ganze Auftrag, du erklärst für drei Gäste.", "The full brief, you explain to three guests."] },
};

export interface LangInfo {
  /** Name in der Sprache selbst – so steht sie auf der Auswahl. */
  own: string;
  name: Text;
  inLang: Text;
  everyWord: Text;
  aWord: Text;
  field: Text;
  /** Für das Datum auf dem fertigen Produkt. */
  locale: string;
}

export const LANGS: Record<Lang, LangInfo> = {
  en: {
    own: "English",
    name: ["Englisch", "English"],
    inLang: ["auf Englisch", "in English"],
    everyWord: ["jedes englische Wort", "every English word"],
    aWord: ["Ein englisches Wort …", "An English word …"],
    field: ["Neue Zutat (englisches Wort)", "New ingredient (English word)"],
    locale: "en-GB",
  },
  es: {
    own: "Español",
    name: ["Spanisch", "Spanish"],
    inLang: ["auf Spanisch", "in Spanish"],
    everyWord: ["jedes spanische Wort", "every Spanish word"],
    aWord: ["Ein spanisches Wort …", "A Spanish word …"],
    field: ["Neue Zutat (spanisches Wort)", "New ingredient (Spanish word)"],
    locale: "es-ES",
  },
  fr: {
    own: "Français",
    name: ["Französisch", "French"],
    inLang: ["auf Französisch", "in French"],
    everyWord: ["jedes französische Wort", "every French word"],
    aWord: ["Ein französisches Wort …", "A French word …"],
    field: ["Neue Zutat (französisches Wort)", "New ingredient (French word)"],
    locale: "fr-FR",
  },
};

/**
 * Französische Typografie: geschütztes Leerzeichen vor : und innerhalb von « », schmales vor
 * ? ! ; – damit nichts allein am Zeilenanfang steht. Im Quelltext stehen normale Leerzeichen.
 */
export const frTypo = (s: string) =>
  s
    .replace(/ ([?!;])/g, " $1")
    .replace(/ :/g, " :")
    .replace(/« /g, "« ")
    .replace(/ »/g, " »");

/** Was Lenguini in der Küche sagt – in der Zielsprache. */
export interface Voice {
  quote: (s: string) => string;
  guests: Record<Guest, string>;
  explainNow: (word: string, guest: Guest) => string;
  projectNow: (title: string) => string;
  /** Was Lenguini beim Sammeln fragt. */
  collectAsk: (word: string) => string;
  /** Die drei Abruf-Aufgaben: Kindergartenkind, Oberstufenschüler, Politiker. */
  recallPrompts: (word: string) => [string, string, string];
  recallDone: (known: number, total: number) => string;
  recallReady: string;
  served: (title: string) => string;
  paper: Record<Product, string>;
  /** Beispiele für Verbindungswörter in den Tipps der Gäste. */
  linkers: { reason: string; contrast: string };
  /** Überschrift der Zutatenliste im Kochbuch. */
  ingredients: string;
}

const EN: Voice = {
  quote: (s) => `“${s}”`,
  guests: { toddler: "a toddler", teen: "a teenager", professor: "a professor" },
  explainNow: (w, g) => `Now explain “${w}” to ${EN.guests[g]}.`,
  projectNow: (title) => `Into the Situation Room: ${title}.`,
  collectAsk: (w) => `What belongs to ${w.toLowerCase()}?`,
  recallPrompts: (w) => [`What happens when ${w.toLowerCase()} is no longer in place?`, `What does ${w.toLowerCase()} need in order to work – and what puts it at risk?`, `Where does ${w.toLowerCase()} show up in your own life? Give an example.`],
  recallDone: (_k, n) => `${n} answers from memory. That's how cooking turns into talking.`,
  recallReady: "Ready to re-cook from memory?",
  served: (title) => `“${title}” – served.`,
  paper: { statement: "Opening statement" },
  linkers: { reason: "because, so, when", contrast: "but, although, if" },
  ingredients: "Ingredients",
};

const ES: Voice = {
  quote: (s) => `«${s}»`,
  guests: { toddler: "un niño pequeño", teen: "un adolescente", professor: "un catedrático" },
  explainNow: (w, g) => `Ahora explica «${w}» a ${ES.guests[g]}.`,
  projectNow: (title) => `Al Situation Room: ${title}.`,
  collectAsk: (w) => `¿Qué forma parte de la ${w.toLowerCase()}?`,
  recallPrompts: (w) => [`¿Qué pasa cuando la ${w.toLowerCase()} deja de existir?`, `¿Qué necesita la ${w.toLowerCase()} para funcionar y qué la pone en peligro?`, `¿Dónde aparece la ${w.toLowerCase()} en tu propia vida? Da un ejemplo.`],
  recallDone: (_k, n) => `${n} respuestas de memoria. Así es como cocinar se convierte en conversar.`,
  recallReady: "¿Rehacemos la receta de memoria?",
  served: (title) => `«${title}» – ¡servido!`,
  paper: { statement: "Discurso de apertura" },
  linkers: { reason: "porque, así que, cuando", contrast: "pero, aunque, si" },
  ingredients: "Ingredientes",
};

const FR: Voice = {
  quote: (s) => frTypo(`« ${s} »`),
  guests: { toddler: "un petit enfant", teen: "un adolescent", professor: "un professeur d’université" },
  explainNow: (w, g) => frTypo(`Maintenant, explique « ${w} » à ${FR.guests[g]}.`),
  projectNow: (title) => frTypo(`Direction la Situation Room : ${title}.`),
  collectAsk: (w) => frTypo(`Qu’est-ce qui fait partie de la ${w.toLowerCase()} ?`),
  recallPrompts: (w) => [frTypo(`Que se passe-t-il quand la ${w.toLowerCase()} n’existe plus ?`), frTypo(`De quoi la ${w.toLowerCase()} a-t-elle besoin pour fonctionner – et qu’est-ce qui la menace ?`), frTypo(`Où la ${w.toLowerCase()} apparaît-elle dans ta propre vie ? Donne un exemple.`)],
  recallDone: (_k, n) => `${n} réponses de mémoire. C’est ainsi que cuisiner devient parler.`,
  recallReady: frTypo("On refait la recette de mémoire ?"),
  served: (title) => frTypo(`« ${title} » – servi !`),
  paper: { statement: "Discours d’ouverture" },
  linkers: { reason: "parce que, donc, quand", contrast: "mais, bien que, si" },
  ingredients: "Ingrédients",
};

export const VOICE: Record<Lang, Voice> = { en: EN, es: ES, fr: FR };
