/**
 * Inhalte der Lerntechniken-Szene (lib/neuro/learning-scene.ts).
 *
 * Alles, was die Lernenden "im Englischunterricht" zu sehen bekommen – der Begriff, seine
 * Bruchstücke, die drei Erklärungen, das Projekt, die Abruffragen, die neuen Kontexte und die
 * Schlusszeilen –, steht hier bewusst auf Englisch und ist nicht an die Seitensprache
 * gekoppelt. Die Erklärungen zu den Techniken und alle Beschriftungen drumherum stehen auf
 * der Seite selbst (components/scroll/TechniquesScroll.tsx) und folgen dem Sprachschalter.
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
  | "equal"
  | "power"
  | "law"
  | "courts"
  | "majority"
  | "minority"
  | "speech"
  | "protest"
  | "press"
  | "opposition";

export type IconKind = "people" | "ballot" | "equal" | "crown" | "scales" | "gavel" | "bars" | "dot" | "bubble" | "sign" | "paper" | "arrows";

export interface Fragment {
  id: FragmentId;
  word: string;
  icon: IconKind;
  /** Innerer Ring (Sechseck um den Kern) oder äußerer Ring. */
  ring: "inner" | "outer";
  /** Winkel im Ring in Grad (0 = rechts, 90 = unten). */
  angle: number;
  /** Auf welcher Erklärstufe (1 Kleinkind, 2 junger Erwachsener, 3 Professor) die Verbindungen wachsen. */
  level: 1 | 2 | 3;
}

/** Die Bruchstücke des Begriffs: das, was beim ersten Assoziieren auf dem Tisch liegt. */
export const FRAGMENTS: Fragment[] = [
  { id: "people", word: "the people", icon: "people", ring: "inner", angle: 180, level: 1 },
  { id: "vote", word: "vote", icon: "ballot", ring: "inner", angle: 240, level: 1 },
  { id: "equal", word: "equal rights", icon: "equal", ring: "inner", angle: 120, level: 1 },
  { id: "power", word: "power", icon: "crown", ring: "inner", angle: 0, level: 3 },
  { id: "law", word: "rule of law", icon: "scales", ring: "inner", angle: 300, level: 3 },
  { id: "courts", word: "independent courts", icon: "gavel", ring: "inner", angle: 60, level: 3 },
  { id: "majority", word: "majority", icon: "bars", ring: "outer", angle: 200, level: 2 },
  { id: "minority", word: "minority rights", icon: "dot", ring: "outer", angle: 160, level: 2 },
  { id: "speech", word: "free speech", icon: "bubble", ring: "outer", angle: 245, level: 2 },
  { id: "protest", word: "protest", icon: "sign", ring: "outer", angle: 115, level: 2 },
  { id: "press", word: "free press", icon: "paper", ring: "outer", angle: 295, level: 3 },
  { id: "opposition", word: "opposition", icon: "arrows", ring: "outer", angle: 340, level: 3 },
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
    quote: "Everybody gets a turn to choose. Even the quiet ones.",
    links: [
      ["people", "vote"],
      ["vote", "equal"],
      ["equal", "people"],
    ],
  },
  {
    audience: "adult",
    quote: "The group decides, but nobody can just overrule you. You can speak up, protest, and vote again next time.",
    links: [
      ["vote", "majority"],
      ["equal", "minority"],
      ["minority", "speech"],
      ["speech", "protest"],
      ["protest", "vote"],
    ],
  },
  {
    audience: "professor",
    quote: "Popular sovereignty, bound by law: independent courts, a free press and an opposition keep power accountable.",
    links: [
      ["people", "power"],
      ["power", "law"],
      ["law", "courts"],
      ["law", "majority"],
      ["law", "minority"],
      ["courts", "press"],
      ["press", "opposition"],
      ["opposition", "power"],
    ],
  },
];

/** Die Lücke, die beim zweiten Erklären auffällt und beim dritten geschlossen wird. */
export const GAP = {
  between: ["majority", "minority"] as [FragmentId, FragmentId],
  question: "Why can't the majority decide everything?",
  answer: "Rights are not up for a vote: the law protects the minority.",
};

/** Verbindungen vom Kern (dem wiederkehrenden Begriff) in das fertige Netz. */
export const HUB_SPOKES: FragmentId[] = ["people", "power", "vote", "law", "equal", "courts"];

export const PROJECT = {
  minutes: "30–40",
  title: "Customer review: Democracy™",
  brief:
    "Perspective: you live in a country where nobody can vote (yet). A parcel marked “Democracy™” arrives, and you are its first customer. Write your review in about 200 words: What is in the box? What do you try first? What is missing from the manual? Bonus: what would you tell people who own one but use it as a doorstop?",
  blocks: ["vote", "free press", "minority rights"],
  draft: [
    "★★★★★  Day 1: I voted.",
    "Nothing exploded. A tiny slip of paper, and the government had to listen. Would absolutely vote again.",
  ],
  /** Gefühle, die beim Schreiben aus dieser Perspektive hochkommen (fließen in die Amygdala). */
  emotions: ["hope", "longing", "anger", "pride"],
};

export interface RecallRound {
  day: string;
  question: string;
  answer: string;
}

export const RECALL: RecallRound[] = [
  {
    day: "Day 1",
    question: "Why can't a majority simply vote away your rights?",
    answer: "Because rights are not up for a vote. Democracy protects the minority too.",
  },
  {
    day: "Day 3",
    question: "Name two things that keep power in check.",
    answer: "A free press and independent courts.",
  },
  {
    day: "Day 8",
    question: "What does “democracy” literally mean?",
    answer: "Rule (kratos) by the people (demos).",
  },
];

/** Neue Lagen, in die das Verständnis mitgenommen wird: jede dockt an andere Bruchstücke an. */
export const TRANSFER = [
  { label: "a class vote on the trip", links: ["vote", "majority", "minority"] as FragmentId[] },
  { label: "a club picks a new captain", links: ["vote", "speech", "equal"] as FragmentId[] },
  { label: "a country writes its first constitution", links: ["law", "courts", "people"] as FragmentId[] },
];

/** Die Schlusszeilen: die Bedeutung von Democracy, in drei Sätzen zum Merken. */
export const MEANING = ["Power to the people.", "All of them.", "Use it, or lose it."];
