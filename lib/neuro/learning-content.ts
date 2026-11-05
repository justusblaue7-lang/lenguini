/**
 * Das Beispiel der Lerntechniken: der Begriff „Democracy“ im Englischunterricht.
 *
 * Genutzt von Neurolini – in der Vorschau (components/neurolini/NeuroliniDemo.tsx) und als
 * Gericht „Democracy“ (lib/neurolini/dishes-en.ts). Alles, was die Lernenden hier sehen – die
 * Grundpfeiler, die drei Erklärungen, das Projekt und die Abruffragen –, steht bewusst auf
 * Englisch und ist nicht an die Seitensprache gekoppelt.
 *
 * Inhaltlich orientiert sich die Auswahl der Grundpfeiler an der Politikwissenschaft
 * (freie und faire Wahlen, Meinungs-, Presse- und Versammlungsfreiheit, Gewaltenteilung und
 * unabhängige Gerichte, Schutz von Minderheiten) und am Grundgesetz.
 */

export const WORD = "Democracy";

export type FragmentId =
  | "people"
  | "vote"
  | "majority"
  | "power"
  | "courts"
  | "separation"
  | "minority"
  | "speech"
  | "press"
  | "assembly";

export interface Fragment {
  id: FragmentId;
  word: string;
}

/** Die Bruchstücke des Begriffs: die Grundpfeiler, wie sie beim ersten Sammeln auf dem Tisch liegen. */
export const FRAGMENTS: Fragment[] = [
  { id: "people", word: "the people" },
  { id: "vote", word: "free elections" },
  { id: "majority", word: "majority rule" },
  { id: "courts", word: "independent courts" },
  { id: "power", word: "power" },
  { id: "separation", word: "separation of powers" },
  { id: "minority", word: "minority rights" },
  { id: "speech", word: "free speech" },
  { id: "press", word: "free press" },
  { id: "assembly", word: "freedom of assembly" },
];

export type Audience = "toddler" | "teen" | "professor";

export interface Explanation {
  audience: Audience;
  quote: string;
  /** Verbindungen, die beim Erklären wachsen (Paare von Bruchstücken). */
  links: Array<[FragmentId, FragmentId]>;
}

export const EXPLANATIONS: Explanation[] = [
  {
    audience: "toddler",
    quote: "Everybody gets a vote, and the most votes win.",
    links: [
      ["people", "vote"],
      ["vote", "majority"],
    ],
  },
  {
    audience: "teen",
    quote: "The group decides, but you can still speak up, meet other people and read what you like.",
    links: [
      ["people", "speech"],
      ["people", "assembly"],
      ["vote", "speech"],
      ["vote", "press"],
      ["majority", "press"],
    ],
  },
  {
    audience: "professor",
    quote: "Popular sovereignty, limited by law: independent courts and the separation of powers protect rights from the majority.",
    links: [
      ["people", "separation"],
      ["separation", "power"],
      ["power", "courts"],
      ["courts", "majority"],
      ["courts", "minority"],
    ],
  },
];


/**
 * Das Projekt: Perspektivwechsel in eine erfundene Dystopie im Deutschland von heute. Jede
 * Rahmenbedingung entspricht einem fehlenden Pfeiler, damit die Lernenden das Wissen aus A
 * anwenden und aus der Sicht der Figur reflektieren.
 */
export const PROJECT = {
  minutes: "30–40",
  title: "A diary from a fictional dystopia",
  setting: "A fictional dystopia set in Germany today: an authoritarian state has taken the pillars apart.",
  conditions: [
    "The election has been postponed until further notice.",
    "Only one state-licensed news channel is allowed.",
    "Judges must consult the ministry before a ruling.",
    "Meetings of more than five people need a permit.",
  ],
  task: "You are Alex, 34, a nurse in Leipzig. Write one diary entry (200–250 words) about an ordinary Tuesday. Show how each missing pillar changes your day. End with the pillar you would rebuild first, and why.",
  /** Kurzform für kleine Bildschirme. */
  taskShort: "You are Alex, 34, a nurse in Leipzig. Write one diary entry (200–250 words) about an ordinary Tuesday: what does each missing pillar change? Which would you rebuild first?",
};

export interface RecallRound {
  round: string;
  question: string;
  answer: string;
}

/** Die Abruffragen greifen die Rahmenbedingungen des Projekts auf: Welcher Pfeiler fehlt? */
export const RECALL: RecallRound[] = [
  {
    round: "1",
    question: "Judges must consult the ministry before a ruling. Which pillar is missing?",
    answer: "Independent courts: they protect rights from the majority.",
  },
  {
    round: "2",
    question: "Only one state-licensed news channel is allowed. Which pillar is missing?",
    answer: "A free press: it lets people check those in power.",
  },
  {
    round: "3",
    question: "What does “democracy” literally mean?",
    answer: "Rule (kratos) by the people (demos).",
  },
];
