import { frTypo, type Lang } from "./lang";

/**
 * Das Beispiel der Lerntechniken: der Begriff „Democracy“ – auf Englisch, Spanisch und
 * Französisch, in allen drei Sprachen gleich anspruchsvoll.
 *
 * Genutzt von Neurolini – in der Vorschau (components/neurolini/NeuroliniDemo.tsx) und als
 * Gericht „Democracy“ (lib/neurolini/dishes.ts). Alles, was die Lernenden hier sehen – die
 * Grundpfeiler, die drei Erklärungen, das Projekt und die Abruffragen –, steht in der
 * gewählten Kochsprache und ist nicht an die Seitensprache gekoppelt.
 *
 * Inhaltlich orientiert sich die Auswahl der Grundpfeiler an der Politikwissenschaft
 * (freie und faire Wahlen, Meinungs-, Presse- und Versammlungsfreiheit, Gewaltenteilung und
 * unabhängige Gerichte, Schutz von Minderheiten) und am Grundgesetz.
 */

export type FragmentId = "people" | "vote" | "majority" | "power" | "courts" | "separation" | "minority" | "speech" | "press" | "assembly";

/** Die Grundpfeiler in der Reihenfolge, in der sie beim ersten Sammeln auf den Tisch kommen. */
export const FRAGMENT_IDS: FragmentId[] = ["people", "vote", "majority", "courts", "power", "separation", "minority", "speech", "press", "assembly"];

export type Audience = "toddler" | "teen" | "professor";
export const AUDIENCES: Audience[] = ["toddler", "teen", "professor"];

/** Verbindungen, die beim Erklären wachsen (Paare von Pfeilern) – in jeder Sprache dieselben. */
export const LINKS: Record<Audience, Array<[FragmentId, FragmentId]>> = {
  toddler: [
    ["people", "vote"],
    ["vote", "majority"],
  ],
  teen: [
    ["people", "speech"],
    ["people", "assembly"],
    ["vote", "speech"],
    ["vote", "press"],
    ["majority", "press"],
  ],
  professor: [
    ["people", "separation"],
    ["separation", "power"],
    ["power", "courts"],
    ["courts", "majority"],
    ["courts", "minority"],
  ],
};

export interface Lesson {
  word: string;
  fragments: Record<FragmentId, string>;
  quotes: Record<Audience, string>;
  /**
   * Das Projekt: Helens Tagebuch. Helen, 18, lebt in einem Regime, das ihr das Wahlrecht genommen
   * hat, die Berufswahl vorschreibt, Proteste vom Militär auflösen lässt und Bücher über Liebe,
   * Freiheit und Leidenschaft verbietet. Die Lernenden setzen ihren inneren Monolog fort: Was ist an
   * der Demokratie das Wichtigste – und wie sähen Gesellschaft und ihre eigene Zukunft ohne sie aus?
   */
  project: { minutes: string; title: string; setting: string; conditions: string[]; task: string; taskShort: string };
  /** Abruf: den Begriff aus dem Gedächtnis erklären – einem Kindergartenkind, einem Oberstufenschüler, einem Politiker. */
  recall: { question: string; answer: string }[];
  /** Der Schlusssatz der Vorschau: was das Wort wörtlich heißt. */
  essence: string;
}

const EN: Lesson = {
  word: "Democracy",
  fragments: {
    people: "the people",
    vote: "free elections",
    majority: "majority rule",
    courts: "independent courts",
    power: "power",
    separation: "separation of powers",
    minority: "minority rights",
    speech: "free speech",
    press: "free press",
    assembly: "freedom of assembly",
  },
  quotes: {
    toddler: "Everybody gets a vote, and the most votes win.",
    teen: "The group decides, but you can still speak up, meet other people and read what you like.",
    professor: "Popular sovereignty, limited by law: independent courts and the separation of powers protect rights from the majority.",
  },
  project: {
    minutes: "30–40",
    title: "Helen's Diary",
    setting: "My name is Helen, I am 18 years old and the world I live in has changed forever. Not only my right to vote has been taken away from me; the regime does not let us choose what career we are going into. Protests are being shut down by the military and books on love, freedom and passion are being banned. I know, society has seen this shift before, but the power the regime holds is so centered that I begin to loose hope in the recovery of democracy",
    conditions: [
      "Write as Helen, in the first person.",
      "Name the aspects of democracy that matter most to you, and why.",
      "Describe what society looks like once they are gone.",
      "Imagine your own future without democracy.",
    ],
    task: "Continue Helen's interior monologue by pointing out what the most important aspects of democracy are and what society and her own future might look like as soon as democracy is gone.",
    taskShort: "Continue Helen's diary: what matters most in a democracy – and what happens to society and to her future once it is gone?",
  },
  recall: [
    { question: "Explain “Democracy” to a kindergarten kid.", answer: "Everybody gets a say, and then we decide together." },
    { question: "Explain democracy to a high school student.", answer: "The people choose who governs in free elections, and everyone may say what they think – even against the government." },
    { question: "Explain democracy to a politician.", answer: "Your power is only borrowed from the people: independent courts, a free press and the next election keep it in check." },
  ],
  essence: "Democracy: rule (kratos) by the people (demos).",
};

const ES: Lesson = {
  word: "Democracia",
  fragments: {
    people: "el pueblo",
    vote: "elecciones libres",
    majority: "principio de mayoría",
    courts: "tribunales independientes",
    power: "poder",
    separation: "separación de poderes",
    minority: "derechos de minorías",
    speech: "libertad de expresión",
    press: "prensa libre",
    assembly: "libertad de reunión",
  },
  quotes: {
    toddler: "Todos pueden votar, y gana quien tiene más votos.",
    teen: "El grupo decide, pero tú puedes seguir diciendo lo que piensas, quedar con otra gente y leer lo que quieras.",
    professor: "Soberanía popular, limitada por la ley: los tribunales independientes y la separación de poderes protegen los derechos frente a la mayoría.",
  },
  project: {
    minutes: "30–40",
    title: "El diario de Helen",
    setting: "Me llamo Helen, tengo 18 años y el mundo en el que vivo ha cambiado para siempre. No solo me han quitado el derecho a votar: el régimen tampoco nos deja elegir a qué profesión nos dedicamos. El ejército disuelve las protestas y se prohíben los libros sobre el amor, la libertad y la pasión. Sé que la sociedad ya ha vivido este cambio antes, pero el régimen concentra tanto poder que empiezo a perder la esperanza de que la democracia se recupere.",
    conditions: [
      "Escribe como Helen, en primera persona.",
      "Nombra los aspectos de la democracia que más te importan, y por qué.",
      "Describe cómo es la sociedad cuando desaparecen.",
      "Imagina tu propio futuro sin democracia.",
    ],
    task: "Continúa el monólogo interior de Helen: señala cuáles son los aspectos más importantes de la democracia y cómo podrían ser la sociedad y su propio futuro en cuanto la democracia desaparezca.",
    taskShort: "Continúa el diario de Helen: ¿qué es lo más importante en una democracia, y qué pasa con la sociedad y con su futuro cuando desaparece?",
  },
  recall: [
    { question: "Explica «Democracia» a un niño de infantil.", answer: "Todos pueden opinar, y luego decidimos juntos." },
    { question: "Explica la democracia a un estudiante de bachillerato.", answer: "El pueblo elige en elecciones libres quién gobierna, y todos pueden decir lo que piensan, incluso contra el gobierno." },
    { question: "Explica la democracia a un político.", answer: "Su poder solo es prestado por el pueblo: los tribunales independientes, la prensa libre y las próximas elecciones lo limitan." },
  ],
  essence: "Democracia: el gobierno (kratos) del pueblo (demos).",
};

const FR: Lesson = {
  word: "Démocratie",
  fragments: {
    people: "le peuple",
    vote: "élections libres",
    majority: "règle de la majorité",
    courts: "tribunaux indépendants",
    power: "pouvoir",
    separation: "séparation des pouvoirs",
    minority: "droits des minorités",
    speech: "liberté d’expression",
    press: "presse libre",
    assembly: "liberté de réunion",
  },
  quotes: {
    toddler: "Tout le monde peut voter, et celui qui a le plus de voix gagne.",
    teen: "Le groupe décide, mais tu peux toujours dire ce que tu penses, retrouver d’autres gens et lire ce que tu veux.",
    professor: "La souveraineté populaire, limitée par le droit : des tribunaux indépendants et la séparation des pouvoirs protègent les droits face à la majorité.",
  },
  project: {
    minutes: "30–40",
    title: "Le journal d’Helen",
    setting: "Je m’appelle Helen, j’ai 18 ans et le monde dans lequel je vis a changé pour toujours. Non seulement on m’a retiré le droit de vote, mais le régime ne nous laisse pas choisir notre métier. Les manifestations sont dispersées par l’armée et les livres sur l’amour, la liberté et la passion sont interdits. Je sais que la société a déjà connu ce basculement, mais le régime concentre tellement de pouvoir que je commence à perdre l’espoir que la démocratie se relève.",
    conditions: [
      "Écris comme Helen, à la première personne.",
      "Nomme les aspects de la démocratie qui comptent le plus pour toi, et pourquoi.",
      "Décris à quoi ressemble la société quand ils disparaissent.",
      "Imagine ton propre avenir sans démocratie.",
    ],
    task: "Continue le monologue intérieur d’Helen : montre quels sont les aspects les plus importants de la démocratie et à quoi pourraient ressembler la société et son propre avenir dès que la démocratie aura disparu.",
    taskShort: "Continue le journal d’Helen : qu’est-ce qui compte le plus dans une démocratie, et que deviennent la société et son avenir quand elle disparaît ?",
  },
  recall: [
    { question: "Explique « Démocratie » à un enfant de maternelle.", answer: "Tout le monde peut donner son avis, et ensuite on décide ensemble." },
    { question: "Explique la démocratie à un lycéen.", answer: "Le peuple choisit ses dirigeants lors d’élections libres, et chacun peut dire ce qu’il pense, même contre le gouvernement." },
    { question: "Explique la démocratie à un responsable politique.", answer: "Votre pouvoir n’est qu’emprunté au peuple : des tribunaux indépendants, une presse libre et les prochaines élections le limitent." },
  ],
  essence: "Démocratie : le pouvoir (kratos) du peuple (demos).",
};

/** Französische Typografie auf alle Texte einer Lektion anwenden. */
function typeset(l: Lesson): Lesson {
  return {
    ...l,
    quotes: { toddler: frTypo(l.quotes.toddler), teen: frTypo(l.quotes.teen), professor: frTypo(l.quotes.professor) },
    project: { ...l.project, setting: frTypo(l.project.setting), conditions: l.project.conditions.map(frTypo), task: frTypo(l.project.task), taskShort: frTypo(l.project.taskShort) },
    recall: l.recall.map((r) => ({ question: frTypo(r.question), answer: frTypo(r.answer) })),
    essence: frTypo(l.essence),
  };
}

export const DEMOCRACY: Record<Lang, Lesson> = { en: EN, es: ES, fr: typeset(FR) };
