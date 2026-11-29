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
   * Das Projekt: der Situation Room „Politische Verhandlung“. Zwei Städte teilen sich einen Fluss –
   * Highford will einen Staudamm, Lowford fürchtet um seine Felder. Die Lernenden eröffnen als
   * Vermittler die Verhandlung: Welche demokratischen Regeln machen sie für beide Seiten fair, was
   * muss Artikel 3 des Vertrags schützen, wie entscheiden beide gemeinsam?
   */
  project: { minutes: string; title: string; setting: string; conditions: string[]; task: string; taskShort: string };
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
    setting: "Two towns share one river. Highford wants to build a dam for power and jobs; Lowford, downstream, fears its fields will dry out. Tonight, in the salon, both mayors sit at the same round table for the first time – and you lead the talks as the mediator. The treaty is ready, except for Article 3.",
    conditions: [
      "Speak as the mediator, in the first person.",
      "Name three democratic rules that make the talks fair for both towns.",
      "Give each town one right it keeps under the treaty.",
      "End with a sentence both mayors could sign.",
    ],
    task: "Write your opening statement for the political negotiation: which democratic rules make the talks fair for both towns, what must Article 3 of the treaty protect – and how will the two sides decide together?",
    taskShort: "Open the political negotiation as the mediator: which democratic rules make the talks fair for both towns – and what must the treaty protect?",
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
    setting: "Dos pueblos comparten un río. Highford quiere construir una presa para tener electricidad y empleo; Lowford, río abajo, teme que sus campos se sequen. Esta noche, en el salón, los dos alcaldes se sientan por primera vez a la misma mesa redonda, y tú diriges las conversaciones como mediador o mediadora. El tratado está listo, salvo el artículo 3.",
    conditions: [
      "Habla como mediador o mediadora, en primera persona.",
      "Nombra tres reglas democráticas que hacen la negociación justa para los dos pueblos.",
      "Da a cada pueblo un derecho que conserva con el tratado.",
      "Termina con una frase que los dos alcaldes podrían firmar.",
    ],
    task: "Escribe tu discurso de apertura para la negociación política: ¿qué reglas democráticas hacen la negociación justa para los dos pueblos, qué debe proteger el artículo 3 del tratado y cómo decidirán juntas las dos partes?",
    taskShort: "Abre la negociación política como mediador o mediadora: ¿qué reglas democráticas la hacen justa para los dos pueblos y qué debe proteger el tratado?",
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
    setting: "Deux villes partagent une rivière. Highford veut construire un barrage pour l’électricité et l’emploi ; Lowford, en aval, craint que ses champs ne s’assèchent. Ce soir, dans le salon, les deux maires s’assoient pour la première fois à la même table ronde – et c’est toi qui mènes les discussions en tant que médiateur ou médiatrice. Le traité est prêt, sauf l’article 3.",
    conditions: [
      "Parle en tant que médiateur ou médiatrice, à la première personne.",
      "Cite trois règles démocratiques qui rendent la négociation équitable pour les deux villes.",
      "Donne à chaque ville un droit qu’elle garde grâce au traité.",
      "Termine par une phrase que les deux maires pourraient signer.",
    ],
    task: "Écris ton discours d’ouverture pour la négociation politique : quelles règles démocratiques rendent la négociation équitable pour les deux villes, que doit protéger l’article 3 du traité – et comment les deux parties décideront-elles ensemble ?",
    taskShort: "Ouvre la négociation politique en tant que médiateur ou médiatrice : quelles règles démocratiques la rendent équitable pour les deux villes – et que doit protéger le traité ?",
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
