import { DEMOCRACY, FRAGMENT_IDS, type Lesson } from "./democracy";
import { LANG_IDS, MODE_IDS, frTypo, type Lang, type Mode, type Text } from "./lang";

/*
 * Was gekocht wird: der Begriff „Democracy“ – dasselbe Beispiel wie in der Vorschau
 * (components/neurolini/NeuroliniDemo.tsx), mit den Grundpfeilern als Vorrat und Helens Tagebuch
 * als Projekt (lib/neurolini/democracy.ts). Keine Kochbücher mehr: ein Begriff, ein Projekt.
 *
 * Drei Schwierigkeiten, damit es von den ersten Wörtern bis zur sicheren Sprache trägt (ohne
 * Niveau-Etiketten):
 *   Einfach        eigene kurze Fassung von Helens Lage: Gegenwart, kurze Sätze, drei einfache Vorgaben
 *   Mittel         Helens ganzer Monolog mit vier Vorgaben
 *   Anspruchsvoll  dazu eine Herausforderung und mehr Text
 * Englisch, Spanisch und Französisch, jeweils gleich anspruchsvoll.
 */

export type Product = "diary";

export interface Dish {
  id: string;
  lang: Lang;
  /** Der Begriff in der Mitte der Mindmap. */
  word: string;
  gloss: Text;
  /** Wessen Tagebuch: Name und Alter. */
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
  };
}

export const PRODUCTS: Record<Product, Text> = {
  diary: ["Tagebucheintrag", "Diary entry"],
};

interface Cooked {
  opener: string;
  prompt: string;
  easy: { setting: string; conditions: string[]; task: string };
  challenge: string;
}

const TEXTS: Record<Lang, Cooked> = {
  en: {
    opener: "Democracy is …",
    prompt: "What is democracy? Think of people, rules, rights and power – any English word.",
    easy: {
      setting: "My name is Helen. I am 18. I cannot vote. I cannot choose my job. Soldiers stop the protests. Books about love and freedom are banned. I am afraid.",
      conditions: ["Write as Helen: “I …”", "Write what is important in a democracy.", "Write what your future looks like now."],
      task: "Continue Helen's diary.",
    },
    challenge: "Argue which aspect of democracy is the hardest to win back once it is lost, and why.",
  },
  es: {
    opener: "La democracia es …",
    prompt: "¿Qué es la democracia? Piensa en personas, reglas, derechos y poder – cualquier palabra en español.",
    easy: {
      setting: "Me llamo Helen. Tengo 18 años. No puedo votar. No puedo elegir mi trabajo. Los soldados paran las protestas. Los libros sobre el amor y la libertad están prohibidos. Tengo miedo.",
      conditions: ["Escribe como Helen: «Yo …»", "Escribe qué es importante en una democracia.", "Escribe cómo es tu futuro ahora."],
      task: "Continúa el diario de Helen.",
    },
    challenge: "Argumenta qué aspecto de la democracia es el más difícil de recuperar una vez perdido, y por qué.",
  },
  fr: {
    opener: "La démocratie, c’est …",
    prompt: "Qu’est-ce que la démocratie ? Pense aux gens, aux règles, aux droits et au pouvoir – n’importe quel mot en français.",
    easy: {
      setting: "Je m’appelle Helen. J’ai 18 ans. Je ne peux pas voter. Je ne peux pas choisir mon métier. Les soldats arrêtent les manifestations. Les livres sur l’amour et la liberté sont interdits. J’ai peur.",
      conditions: ["Écris comme Helen : « Je … »", "Écris ce qui est important dans une démocratie.", "Écris à quoi ressemble ton avenir maintenant."],
      task: "Continue le journal d’Helen.",
    },
    challenge: "Défends quel aspect de la démocratie est le plus difficile à retrouver une fois perdu, et pourquoi.",
  },
};

const WORDS: Record<Mode, [number, number]> = { easy: [50, 80], medium: [200, 250], hard: [280, 350] };

function build(l: Lesson, c: Cooked, lang: Lang, mode: Mode): Dish {
  const ty = lang === "fr" ? frTypo : (s: string) => s;
  const setting = mode === "easy" ? c.easy.setting : l.project.setting;
  const conditions = mode === "easy" ? c.easy.conditions : mode === "hard" ? [...l.project.conditions, c.challenge] : l.project.conditions;
  const task = mode === "easy" ? c.easy.task : l.project.task;
  return {
    id: "democracy",
    lang,
    word: l.word,
    gloss: ["Demokratie", "Democracy"],
    who: "Helen, 18",
    mode,
    opener: ty(c.opener),
    prompt: ty(c.prompt),
    pantry: FRAGMENT_IDS.map((id) => l.fragments[id]),
    project: { title: ty(l.project.title), product: "diary", minutes: l.project.minutes, setting: ty(setting), conditions: conditions.map(ty), task: ty(task), words: WORDS[mode] },
  };
}

export const DISHES: Record<Lang, Record<Mode, Dish[]>> = Object.fromEntries(
  LANG_IDS.map((l) => [l, Object.fromEntries(MODE_IDS.map((m) => [m, [build(DEMOCRACY[l], TEXTS[l], l, m)]]))]),
) as Record<Lang, Record<Mode, Dish[]>>;

export const findDish = (lang: Lang, id: string, mode: Mode = "medium"): Dish | undefined => DISHES[lang][mode].find((d) => d.id === id);
