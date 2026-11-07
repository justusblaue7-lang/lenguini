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
   * Das Projekt: Perspektivwechsel in eine erfundene Dystopie im Deutschland von heute, aus der
   * Sicht von Nele. Ihr Großvater ging 1989 mit einer Kerze durch Leipzig (die Montagsdemonstra-
   * tionen sind historisch), damit sie einmal wählen kann; jetzt ist sie 18, und die Wahl ist
   * verschoben. Jede Rahmenbedingung entspricht einem fehlenden Pfeiler und trifft ihr Leben:
   * die Zeitung ihrer Mutter, deren Klage, ihr Chor aus sechs Stimmen.
   */
  project: { minutes: string; title: string; setting: string; conditions: string[]; task: string; taskShort: string };
  /** Die Abruffragen greifen die Rahmenbedingungen des Projekts auf: Welcher Pfeiler fehlt? */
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
    title: "The vote that never came",
    setting: "A fictional dystopia set in Germany today: an authoritarian state has taken the pillars apart, one decree at a time, while most people were looking the other way. In 1989, Nele's grandfather walked through Leipzig with a candle, so that one day she could vote. This spring, Nele turned 18; a week later, the election she had been waiting for was postponed.",
    conditions: [
      "The election you have been waiting for has been postponed until further notice.",
      "Only one state-licensed news channel is allowed. Your mother's newspaper had to close.",
      "Judges must consult the ministry before a ruling – also in your mother's case against the closure.",
      "Meetings of more than five people need a permit. Your choir has six singers.",
    ],
    task: "You are Nele, 18, from Leipzig. Write one diary entry (200–250 words) about an ordinary Tuesday. Show how each missing pillar changes your day. Write what your grandfather would have done in 1989 if he had known. End with the pillar you would rebuild first, and why.",
    taskShort: "You are Nele, 18, from Leipzig. Write one diary entry (200–250 words) about an ordinary Tuesday: what does each missing pillar change? Which would you rebuild first?",
  },
  recall: [
    { question: "Judges must consult the ministry before a ruling. Which pillar is missing?", answer: "Independent courts: they protect rights from the majority." },
    { question: "Only one state-licensed news channel is allowed. Which pillar is missing?", answer: "A free press: it lets people check those in power." },
    { question: "What does “democracy” literally mean?", answer: "Rule (kratos) by the people (demos)." },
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
    title: "El voto que nunca llegó",
    setting: "Una distopía ficticia en la Alemania de hoy: un Estado autoritario ha ido desmontando los pilares, decreto a decreto, mientras la mayoría miraba hacia otro lado. En 1989, el abuelo de Nele recorrió Leipzig con una vela para que ella pudiera votar algún día. Esta primavera, Nele cumplió 18 años; una semana después, las elecciones que tanto había esperado quedaron aplazadas.",
    conditions: [
      "Las elecciones que esperabas se han aplazado hasta nuevo aviso.",
      "Solo se permite un canal de noticias con licencia del Estado. El periódico de tu madre ha tenido que cerrar.",
      "Los jueces deben consultar al ministerio antes de dictar sentencia, también en el recurso de tu madre contra el cierre.",
      "Las reuniones de más de cinco personas necesitan un permiso. Tu coro tiene seis voces.",
    ],
    task: "Eres Nele, 18 años, de Leipzig. Escribe una entrada de diario (200–250 palabras) sobre un martes cualquiera. Muestra cómo cada pilar que falta cambia tu día. Escribe qué habría hecho tu abuelo en 1989 si lo hubiera sabido. Termina con el pilar que reconstruirías primero, y por qué.",
    taskShort: "Eres Nele, 18 años, de Leipzig. Escribe una entrada de diario (200–250 palabras) sobre un martes cualquiera: ¿qué cambia cada pilar que falta? ¿Cuál reconstruirías primero?",
  },
  recall: [
    { question: "Los jueces deben consultar al ministerio antes de dictar sentencia. ¿Qué pilar falta?", answer: "Tribunales independientes: protegen los derechos frente a la mayoría." },
    { question: "Solo se permite un canal de noticias con licencia del Estado. ¿Qué pilar falta?", answer: "Una prensa libre: permite a la gente controlar a quienes tienen el poder." },
    { question: "¿Qué significa literalmente «democracia»?", answer: "El gobierno (kratos) del pueblo (demos)." },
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
    title: "Le vote qui n’est jamais venu",
    setting: "Une dystopie imaginaire dans l’Allemagne d’aujourd’hui : un État autoritaire a démonté les piliers, décret après décret, pendant que la plupart des gens regardaient ailleurs. En 1989, le grand-père de Nele a traversé Leipzig une bougie à la main, pour qu’un jour elle puisse voter. Ce printemps, Nele a eu 18 ans ; une semaine plus tard, les élections qu’elle attendait depuis si longtemps ont été reportées.",
    conditions: [
      "Les élections que tu attendais sont reportées jusqu’à nouvel ordre.",
      "Une seule chaîne d’information agréée par l’État est autorisée. Le journal de ta mère a dû fermer.",
      "Les juges doivent consulter le ministère avant de rendre un jugement, y compris pour le recours de ta mère contre la fermeture.",
      "Les réunions de plus de cinq personnes nécessitent une autorisation. Ta chorale compte six voix.",
    ],
    task: "Tu es Nele, 18 ans, de Leipzig. Écris une page de journal (200 à 250 mots) sur un mardi ordinaire. Montre comment chaque pilier manquant change ta journée. Écris ce que ton grand-père aurait fait en 1989 s’il avait su. Termine par le pilier que tu reconstruirais en premier, et pourquoi.",
    taskShort: "Tu es Nele, 18 ans, de Leipzig. Écris une page de journal (200 à 250 mots) sur un mardi ordinaire : que change chaque pilier manquant ? Lequel reconstruirais-tu en premier ?",
  },
  recall: [
    { question: "Les juges doivent consulter le ministère avant de rendre un jugement. Quel pilier manque ?", answer: "Des tribunaux indépendants : ils protègent les droits face à la majorité." },
    { question: "Une seule chaîne d’information agréée par l’État est autorisée. Quel pilier manque ?", answer: "Une presse libre : elle permet aux citoyens de contrôler ceux qui ont le pouvoir." },
    { question: "Que signifie littéralement « démocratie » ?", answer: "Le pouvoir (kratos) du peuple (demos)." },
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
