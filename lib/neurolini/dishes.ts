import { DEMOCRACY, FRAGMENT_IDS, type Lesson } from "./democracy";
import { LANG_IDS, MODE_IDS, frTypo, type Lang, type Mode, type Text } from "./lang";

/*
 * Was gekocht wird: der Begriff „Democracy“ – dasselbe Beispiel wie in der Vorschau
 * (components/neurolini/NeuroliniDemo.tsx), mit den Grundpfeilern als Vorrat und dem Situation
 * Room „Politische Verhandlung“ als Projekt (lib/neurolini/democracy.ts): Die Lernenden eröffnen als
 * Vermittler die Verhandlung zweier Städte – mit den Regeln, die eine Demokratie fair machen.
 *
 * Zwei Schwierigkeiten (ohne Niveau-Etiketten):
 *   Einfach          Lage, kurze Aufgabe, drei einfache Vorgaben, 50–80 Wörter
 *   Fortgeschritten  Lage, die ganze Aufgabe, vier Vorgaben, 200–250 Wörter
 * Englisch, Spanisch und Französisch, jeweils gleich anspruchsvoll.
 */

export type Product = "statement";

export interface Dish {
  id: string;
  lang: Lang;
  /** Der Begriff in der Mitte der Mindmap. */
  word: string;
  gloss: Text;
  /** Wo das Projekt spielt (Situation Room) – steht auf dem fertigen Produkt. */
  who: string;
  /** Gewählte Schwierigkeit: Geschichte, Vorgaben und Umfang richten sich danach. */
  mode: Mode;
  /** Satzanfang als Platzhalter beim Erklären („Democracy is …“). */
  opener: string;
  /** Impuls für die freie Assoziation. */
  prompt: string;
  /** Vorrat, falls nichts mehr einfällt. */
  pantry: string[];
  project: {
    title: string;
    product: Product;
    minutes: string;
    setting: string;
    conditions: string[];
    task: string;
    words: [number, number];
    /** die drei Parteien unter dem Vertrag */
    signatories: string[];
  };
}

export const PRODUCTS: Record<Product, Text> = {
  statement: ["Eröffnungsrede", "Opening statement"],
};

interface Cooked {
  opener: string;
  prompt: string;
  who: string;
  easy: { conditions: string[]; task: string };
}

const TEXTS: Record<Lang, Cooked> = {
  en: {
    opener: "Democracy is …",
    prompt: "What is democracy? Think of people, rules, rights and power – any English word.",
    who: "Situation Room B · Political negotiation",
    easy: {
      conditions: ["Speak as the chair: “I …”", "Write one rule that makes the debate fair.", "Write what each party gets."],
      task: "Open the political negotiation.",
    },
  },
  es: {
    opener: "La democracia es …",
    prompt: "¿Qué es la democracia? Piensa en personas, reglas, derechos y poder – cualquier palabra en español.",
    who: "Situation Room B · Negociación política",
    easy: {
      conditions: ["Habla como moderador: «Yo …»", "Escribe una regla que haga el debate justo.", "Escribe qué recibe cada partido."],
      task: "Abre la negociación política.",
    },
  },
  fr: {
    opener: "La démocratie, c’est …",
    prompt: "Qu’est-ce que la démocratie ? Pense aux gens, aux règles, aux droits et au pouvoir – n’importe quel mot en français.",
    who: "Situation Room B · Négociation politique",
    easy: {
      conditions: ["Parle en tant que modérateur : « Je … »", "Écris une règle qui rend le débat équitable.", "Écris ce que chaque parti obtient."],
      task: "Ouvre la négociation politique.",
    },
  },
};

const WORDS: Record<Mode, [number, number]> = { easy: [50, 80], advanced: [200, 250] };

function build(l: Lesson, c: Cooked, lang: Lang, mode: Mode): Dish {
  const ty = lang === "fr" ? frTypo : (s: string) => s;
  const setting = l.project.setting;
  const conditions = mode === "easy" ? c.easy.conditions : l.project.conditions;
  const task = mode === "easy" ? c.easy.task : l.project.task;
  return {
    id: "democracy",
    lang,
    word: l.word,
    gloss: ["Demokratie", "Democracy"],
    who: c.who,
    mode,
    opener: ty(c.opener),
    prompt: ty(c.prompt),
    pantry: FRAGMENT_IDS.map((id) => l.fragments[id]),
    project: { title: ty(l.project.title), product: "statement", minutes: l.project.minutes, setting: ty(setting), conditions: conditions.map(ty), task: ty(task), words: WORDS[mode], signatories: l.project.signatories },
  };
}

export const DISHES: Record<Lang, Record<Mode, Dish[]>> = Object.fromEntries(
  LANG_IDS.map((l) => [l, Object.fromEntries(MODE_IDS.map((m) => [m, [build(DEMOCRACY[l], TEXTS[l], l, m)]]))]),
) as Record<Lang, Record<Mode, Dish[]>>;

export const findDish = (lang: Lang, id: string, mode: Mode = "advanced"): Dish | undefined => DISHES[lang][mode].find((d) => d.id === id);
