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

/** Wie schwer gekocht wird – drei Stufen, bewusst ohne Niveau-Etiketten. */
export type Mode = "easy" | "medium" | "hard";
export const MODE_IDS: Mode[] = ["easy", "medium", "hard"];
export const isMode = (x: unknown): x is Mode => MODE_IDS.includes(x as Mode);
export const MODES: Record<Mode, { name: Text; hint: Text }> = {
  easy: { name: ["Einfach", "Easy"], hint: ["Kurze Geschichte, einfache Sätze, du erklärst für ein Kleinkind.", "Short story, simple sentences, you explain to a toddler."] },
  medium: { name: ["Mittel", "Medium"], hint: ["Die ganze Geschichte, du erklärst für drei Gäste.", "The full story, you explain to three guests."] },
  hard: { name: ["Anspruchsvoll", "Demanding"], hint: ["Die ganze Geschichte, eine Extra-Herausforderung, strengere Gäste.", "The full story, an extra challenge, stricter guests."] },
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
  collectEmpty: (word: string) => string;
  collectMore: (word: string, last: string[]) => string;
  explainNow: (word: string, guest: Guest) => string;
  projectNow: (title: string) => string;
  linkQuestion: (a: string, b: string) => string;
  coreQuestion: (word: string) => string;
  coreSpeech: (word: string) => string;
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
  collectEmpty: (w) => `${w}? Tell me everything that comes to mind!`,
  collectMore: (w, last) => `${w} … ${last.join(", ")} … what else?`,
  explainNow: (w, g) => `Now explain “${w}” to ${EN.guests[g]}.`,
  projectNow: (title) => `Let's cook something real: ${title}.`,
  linkQuestion: (a, b) => `How are “${a}” and “${b}” connected?`,
  coreQuestion: (w) => `Explain “${w}” to a toddler.`,
  coreSpeech: (w) => `Explain “${w}” to a toddler – from memory.`,
  recallDone: (k, n) => `${k} of ${n} from memory. That's how cooking turns into talking.`,
  recallReady: "Ready to re-cook from memory?",
  served: (title) => `“${title}” – served.`,
  paper: { letter: "Letter", diary: "Diary", post: "Post", speech: "Speech", story: "Story", postcard: "Postcard" },
  linkers: { reason: "because, so, when", contrast: "but, although, if" },
  ingredients: "Ingredients",
};

const ES: Voice = {
  quote: (s) => `«${s}»`,
  guests: { toddler: "un niño pequeño", teen: "un adolescente", professor: "un catedrático" },
  collectEmpty: (w) => `¿${w}? ¡Dime todo lo que se te ocurra!`,
  collectMore: (w, last) => `${w} … ${last.join(", ")} … ¿qué más?`,
  explainNow: (w, g) => `Ahora explica «${w}» a ${ES.guests[g]}.`,
  projectNow: (title) => `Cocinemos algo de verdad: ${title}.`,
  linkQuestion: (a, b) => `¿Qué relación hay entre «${a}» y «${b}»?`,
  coreQuestion: (w) => `Explica «${w}» a un niño pequeño.`,
  coreSpeech: (w) => `Explica «${w}» a un niño pequeño, de memoria.`,
  recallDone: (k, n) => `${k} de ${n} de memoria. Así es como cocinar se convierte en conversar.`,
  recallReady: "¿Rehacemos la receta de memoria?",
  served: (title) => `«${title}» – ¡servido!`,
  paper: { letter: "Carta", diary: "Diario", post: "Publicación", speech: "Discurso", story: "Relato", postcard: "Postal" },
  linkers: { reason: "porque, así que, cuando", contrast: "pero, aunque, si" },
  ingredients: "Ingredientes",
};

const FR: Voice = {
  quote: (s) => frTypo(`« ${s} »`),
  guests: { toddler: "un petit enfant", teen: "un adolescent", professor: "un professeur d’université" },
  collectEmpty: (w) => frTypo(`${w} ? Dis-moi tout ce qui te vient à l’esprit !`),
  collectMore: (w, last) => frTypo(`${w} … ${last.join(", ")} … quoi d’autre ?`),
  explainNow: (w, g) => frTypo(`Maintenant, explique « ${w} » à ${FR.guests[g]}.`),
  projectNow: (title) => frTypo(`Cuisinons quelque chose de vrai : ${title}.`),
  linkQuestion: (a, b) => frTypo(`Quel lien y a-t-il entre « ${a} » et « ${b} » ?`),
  coreQuestion: (w) => frTypo(`Explique « ${w} » à un petit enfant.`),
  coreSpeech: (w) => frTypo(`Explique « ${w} » à un petit enfant, de mémoire.`),
  recallDone: (k, n) => `${k} sur ${n} de mémoire. C’est ainsi que cuisiner devient parler.`,
  recallReady: frTypo("On refait la recette de mémoire ?"),
  served: (title) => frTypo(`« ${title} » – servi !`),
  paper: { letter: "Lettre", diary: "Journal", post: "Publication", speech: "Discours", story: "Récit", postcard: "Carte postale" },
  linkers: { reason: "parce que, donc, quand", contrast: "mais, bien que, si" },
  ingredients: "Ingrédients",
};

export const VOICE: Record<Lang, Voice> = { en: EN, es: ES, fr: FR };
