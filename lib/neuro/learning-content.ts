/**
 * Inhalte der Lerntechniken-Szene (lib/neuro/learning-scene.ts).
 *
 * Alles, was die Lernenden "im Englischunterricht" zu sehen bekommen – der Begriff, die
 * Grundpfeiler, die drei Erklärungen, das Projekt, die Abruffragen, die neuen Lagen und die
 * Schlusszeilen –, steht bewusst auf Englisch und ist nicht an die Seitensprache gekoppelt.
 * Die Erklärungen zu den Techniken und alle Beschriftungen drumherum stehen auf der Seite
 * selbst (components/scroll/TechniquesScroll.tsx) und folgen dem Sprachschalter.
 *
 * Inhaltlich orientiert sich die Auswahl der Grundpfeiler an der Politikwissenschaft
 * (freie und faire Wahlen, Meinungs-, Presse- und Versammlungsfreiheit, Gewaltenteilung und
 * unabhängige Gerichte, Schutz von Minderheiten) und am Grundgesetz.
 */

export const WORD = "Democracy";
/** Das Wort bricht zwischen diesen beiden Buchstabenfolgen: Demo | cracy. */
export const WORD_SPLIT = 4;
export const WORD_PARTS = [
  { part: "Demo", greek: "δῆμος", gloss: "demos: the people" },
  { part: "cracy", greek: "κράτος", gloss: "kratos: power, rule" },
] as const;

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
  /** Innerer Ring (Sechseck um den Kern) oder äußerer Ring. */
  ring: "inner" | "outer";
  /** Winkel im Ring in Grad (0 = rechts, 90 = unten). */
  angle: number;
}

/** Die Bruchstücke des Begriffs: die Grundpfeiler, wie sie beim ersten Sammeln auf dem Tisch liegen. */
export const FRAGMENTS: Fragment[] = [
  { id: "people", word: "the people", ring: "inner", angle: 180 },
  { id: "vote", word: "free elections", ring: "inner", angle: 240 },
  { id: "majority", word: "majority rule", ring: "inner", angle: 300 },
  { id: "courts", word: "independent courts", ring: "inner", angle: 0 },
  { id: "power", word: "power", ring: "inner", angle: 60 },
  { id: "separation", word: "separation of powers", ring: "inner", angle: 120 },
  { id: "minority", word: "minority rights", ring: "outer", angle: 330 },
  { id: "speech", word: "free speech", ring: "outer", angle: 210 },
  { id: "press", word: "free press", ring: "outer", angle: 270 },
  { id: "assembly", word: "freedom of assembly", ring: "outer", angle: 150 },
];

export type Audience = "toddler" | "adult" | "professor";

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
    audience: "adult",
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

/** Die Lücke, die beim zweiten Erklären auffällt und beim dritten geschlossen wird. */
export const GAP = {
  between: ["majority", "minority"] as [FragmentId, FragmentId],
  question: "Why can't the majority decide everything?",
  answer: "Courts protect rights from the majority.",
};

/** Verbindungen vom Kern (dem wiederkehrenden Begriff) in das fertige Netz. */
export const HUB_SPOKES: FragmentId[] = ["people", "vote", "majority", "courts", "power", "separation"];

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

/** Neue Lagen, in die das Verständnis mitgenommen wird; jede dockt an die nächsten Pfeiler des Netzes an. */
export const TRANSFER = [{ label: "a class vote on the trip" }, { label: "a club elects its board" }, { label: "a new state writes its constitution" }];

/** Die Schlusszeilen: die Bedeutung von Democracy, in drei Sätzen zum Merken. */
export const MEANING = ["The people hold the power.", "Rights protect everyone.", "The pillars keep it that way."];
