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
   * Das Projekt: der Situation Room „Politische Verhandlung“. Drei Parteien im Rathaus von
   * Tigerville wollen je eine andere Sportstätte für Lengione (Tennishalle, Kunstrasenplatz,
   * Sportpark). Die Lernenden eröffnen als Moderation die Debatte: Welche demokratischen Regeln
   * machen sie für alle fair, was muss Artikel 3 des Vertrags schützen, wie entscheiden alle gemeinsam?
   */
  project: { minutes: string; title: string; setting: string; conditions: string[]; task: string; taskShort: string; signatories: string[] };
  /** Abruf: den Begriff aus dem Gedächtnis erklären (Kindergartenkind, Oberstufe) und zuletzt: Was passiert ohne Demokratie? */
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
    title: "The Political Negotiation",
    signatories: ["Tiger Party", "Leopard Party", "Lion Party"],
    setting: "Three parties sit on Tigerville’s town council, and each wants a different new sports facility for Lengione: the Tiger Party an indoor tennis centre, the Leopard Party an artificial turf pitch, the Lion Party a public sports park. Tonight, in the town hall, their representatives meet at one round table – and you chair the debate. The agreement is ready, except for Article 3.",
    conditions: [
      "Speak as the chair of the debate, in the first person.",
      "Name three democratic rules that make the debate fair for all three parties.",
      "Give each party one thing the agreement guarantees it.",
      "End with a sentence all three parties could sign.",
    ],
    task: "Write your opening statement for the political negotiation: which democratic rules make the debate fair for all three parties, what must Article 3 of the agreement protect – and how will they decide together?",
    taskShort: "Open the political negotiation as the chair: which democratic rules make it fair for all three parties – and what must the agreement protect?",
  },
  recall: [
    { question: "Explain “Democracy” to a kindergarten kid.", answer: "Everybody gets a say, and then we decide together." },
    { question: "Explain democracy to a high school student.", answer: "The people choose who governs in free elections, and everyone may say what they think – even against the government." },
    { question: "What can happen if democracy is no longer in place?", answer: "Without democracy, a few leaders gain total control and citizens lose their basic rights, freedoms, and political voice." },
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
    title: "La negociación política",
    signatories: ["Partido Tigre", "Partido Leopardo", "Partido León"],
    setting: "Tres partidos forman el consejo municipal de Tigerville y cada uno quiere una instalación deportiva distinta para Lengione: el Partido Tigre, un pabellón de tenis; el Partido Leopardo, un campo de césped artificial; el Partido León, un parque deportivo público. Esta noche, en el ayuntamiento, sus representantes se sientan a la misma mesa redonda, y tú moderas el debate. El acuerdo está listo, salvo el artículo 3.",
    conditions: [
      "Habla como moderador o moderadora del debate, en primera persona.",
      "Nombra tres reglas democráticas que hacen el debate justo para los tres partidos.",
      "Da a cada partido algo que el acuerdo le garantiza.",
      "Termina con una frase que los tres partidos podrían firmar.",
    ],
    task: "Escribe tu discurso de apertura para la negociación política: ¿qué reglas democráticas hacen el debate justo para los tres partidos, qué debe proteger el artículo 3 del acuerdo y cómo decidirán juntos?",
    taskShort: "Abre la negociación política como moderador o moderadora: ¿qué reglas democráticas la hacen justa para los tres partidos y qué debe proteger el acuerdo?",
  },
  recall: [
    { question: "Explica «Democracia» a un niño de infantil.", answer: "Todos pueden opinar, y luego decidimos juntos." },
    { question: "Explica la democracia a un estudiante de bachillerato.", answer: "El pueblo elige en elecciones libres quién gobierna, y todos pueden decir lo que piensan, incluso contra el gobierno." },
    { question: "¿Qué puede pasar si la democracia deja de existir?", answer: "Sin democracia, unos pocos líderes se hacen con el control total y los ciudadanos pierden sus derechos básicos, sus libertades y su voz política." },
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
    title: "La négociation politique",
    signatories: ["Parti du Tigre", "Parti du Léopard", "Parti du Lion"],
    setting: "Trois partis siègent au conseil municipal de Tigerville et chacun veut un nouvel équipement sportif différent pour Lengione : le Parti du Tigre une halle de tennis, le Parti du Léopard un terrain en gazon synthétique, le Parti du Lion un parc sportif ouvert à tous. Ce soir, à l’hôtel de ville, leurs représentants se retrouvent autour de la même table ronde – et c’est toi qui animes le débat. L’accord est prêt, sauf l’article 3.",
    conditions: [
      "Parle en tant que modérateur ou modératrice du débat, à la première personne.",
      "Cite trois règles démocratiques qui rendent le débat équitable pour les trois partis.",
      "Donne à chaque parti une chose que l’accord lui garantit.",
      "Termine par une phrase que les trois partis pourraient signer.",
    ],
    task: "Écris ton discours d’ouverture pour la négociation politique : quelles règles démocratiques rendent le débat équitable pour les trois partis, que doit protéger l’article 3 de l’accord – et comment décideront-ils ensemble ?",
    taskShort: "Ouvre la négociation politique en tant que modérateur ou modératrice : quelles règles démocratiques la rendent équitable pour les trois partis – et que doit protéger l’accord ?",
  },
  recall: [
    { question: "Explique « Démocratie » à un enfant de maternelle.", answer: "Tout le monde peut donner son avis, et ensuite on décide ensemble." },
    { question: "Explique la démocratie à un lycéen.", answer: "Le peuple choisit ses dirigeants lors d’élections libres, et chacun peut dire ce qu’il pense, même contre le gouvernement." },
    { question: "Que peut-il se passer si la démocratie disparaît ?", answer: "Sans démocratie, quelques dirigeants prennent le contrôle total et les citoyens perdent leurs droits fondamentaux, leurs libertés et leur voix politique." },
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
