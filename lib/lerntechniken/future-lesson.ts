/**
 * Eine Unterrichtsstunde im Situation Room „Stadt der Zukunft“ – so, wie sie bei Lenguini
 * tatsächlich abläuft. Die drei Lerntechniken greifen ineinander:
 *
 *  A Feynman        freie Assoziationen zu „the future city“ auf dem Whiteboard
 *  B Situation Room am Stadtmodell wird Lengione lebenswerter gemacht – die Assoziationen aus A
 *                   fließen in die Anpassungen ein; im Hintergrund steht die Aufgabe
 *  C Active Recall  Karten aus dem Fragenkatalog holen zurück, was in A und B schwer war
 *
 * Die Inhalte stehen in der Zielsprache (Englisch, Spanisch, Französisch), unabhängig von der
 * Sprache der Seite. Bilder: public/lerntechniken (aufgenommen aus der Raum-Engine).
 */

export type LessonLang = "en" | "es" | "fr";
export const LESSON_LANGS: { id: LessonLang; own: string; name: [string, string] }[] = [
  { id: "en", own: "English", name: ["Englisch", "English"] },
  { id: "es", own: "Español", name: ["Spanisch", "Spanish"] },
  { id: "fr", own: "Français", name: ["Französisch", "French"] },
];

export type AssocId = "energy" | "infrastructure" | "support" | "cooperation" | "participation";
export type ChangeId = "education" | "energy" | "parks" | "meeting" | "labs" | "books";

export interface Lesson {
  topic: string;
  associations: Record<AssocId, string>;
  project: string;
  task: string;
  changes: Record<ChangeId, string>;
  question: string;
  answers: string[];
  rate: [string, string, string];
  say: { feynman: string; project: string; recall: string };
}

export const ASSOC_ORDER: AssocId[] = ["energy", "infrastructure", "support", "cooperation", "participation"];
/** Reihenfolge, in der das Stadtmodell umgebaut wird (= Stufen future-model-1 … 6) */
export const CHANGE_ORDER: ChangeId[] = ["education", "energy", "parks", "meeting", "labs", "books"];

/** Welche Assoziation aus A in welche Anpassung am Modell einfließt */
export const FEEDS: Partial<Record<ChangeId, AssocId[]>> = {
  energy: ["energy"],
  meeting: ["support", "participation"],
  labs: ["cooperation"],
  education: ["participation"],
};

/**
 * Die Antworten der Recall-Karte und woher sie stammen (A = Feynman, B = Projekt) – das, was
 * in A und B schwer war, kommt hier noch einmal aktiv dran.
 */
export const ANSWER_SOURCES: ("A" | "B" | "AB")[] = ["AB", "B", "B", "B"];

export const LESSON: Record<LessonLang, Lesson> = {
  en: {
    topic: "the future city",
    associations: {
      energy: "clean energy",
      infrastructure: "well-connected infrastructure",
      support: "mutual support",
      cooperation: "cooperation",
      participation: "democratic participation",
    },
    project: "Raise the quality of life in Lengione",
    task: "Present how Lengione has developed and compare the future city with your hometown.",
    changes: {
      education: "quality education",
      energy: "clean energy",
      parks: "lots of parks",
      meeting: "places to meet",
      labs: "innovation labs",
      books: "cosy bookshops",
    },
    question: "What factors can make a city more attractive for you?",
    answers: ["clean energy", "innovation activity", "quality education", "places of calm"],
    rate: ["Hard", "Medium", "Easy"],
    say: {
      feynman: "What comes to mind when you think of the future city?",
      project: "Let’s change the model – what makes Lengione a better place to live?",
      recall: "Pick a card – what do you still remember?",
    },
  },
  es: {
    topic: "la ciudad del futuro",
    associations: {
      energy: "energía limpia",
      infrastructure: "infraestructura bien conectada",
      support: "apoyo mutuo",
      cooperation: "cooperación",
      participation: "participación democrática",
    },
    project: "Mejorar la calidad de vida en Lengione",
    task: "Presenta cómo se ha desarrollado Lengione y compara la ciudad del futuro con tu ciudad natal.",
    changes: {
      education: "educación de calidad",
      energy: "energía limpia",
      parks: "muchos parques",
      meeting: "lugares de encuentro",
      labs: "laboratorios de innovación",
      books: "librerías acogedoras",
    },
    question: "¿Qué factores pueden hacer que una ciudad sea más atractiva para ti?",
    answers: ["energía limpia", "actividad innovadora", "educación de calidad", "lugares de calma"],
    rate: ["Difícil", "Regular", "Fácil"],
    say: {
      feynman: "¿Qué se te ocurre cuando piensas en la ciudad del futuro?",
      project: "Cambiemos la maqueta: ¿qué hace que se viva mejor en Lengione?",
      recall: "Elige una tarjeta: ¿qué recuerdas todavía?",
    },
  },
  fr: {
    topic: "la ville du futur",
    associations: {
      energy: "énergie propre",
      infrastructure: "infrastructures bien reliées",
      support: "entraide",
      cooperation: "coopération",
      participation: "participation démocratique",
    },
    project: "Améliorer la qualité de vie à Lengione",
    task: "Présente comment Lengione s’est développée et compare la ville du futur avec ta ville natale.",
    changes: {
      education: "éducation de qualité",
      energy: "énergie propre",
      parks: "beaucoup de parcs",
      meeting: "lieux de rencontre",
      labs: "laboratoires d’innovation",
      books: "petites librairies",
    },
    question: "Quels facteurs peuvent rendre une ville plus attractive pour toi ?",
    answers: ["énergie propre", "activité d’innovation", "éducation de qualité", "lieux de calme"],
    rate: ["Difficile", "Moyen", "Facile"],
    say: {
      feynman: "À quoi penses-tu quand tu imagines la ville du futur ?",
      project: "Changeons la maquette : qu’est-ce qui rend la vie meilleure à Lengione ?",
      recall: "Prends une carte : de quoi te souviens-tu encore ?",
    },
  },
};

/** Deutsche Hilfen (Aufgabe und Abfragekarte), auf Wunsch einblendbar */
export const LESSON_DE = {
  project: "Die Lebensqualität in Lengione erhöhen",
  task: "Präsentiere den Entwicklungsprozess von Lengione und vergleiche die Zukunftsstadt mit deiner Heimatstadt.",
  question: "Welche Faktoren können die Attraktivität einer Stadt für dich erhöhen?",
};

/**
 * Lage im Standbild (Prozent der Bildbreite/-höhe, aus der Kamera der Aufnahme projiziert).
 * Das Bild ist 3840 × 1646 (21 : 9).
 */
export const STILL = { w: 3840, h: 1646 };
/** Ausschnitt mit dem Stadtmodell, in dem sich die Stufen unterscheiden */
export const MODEL_CROP = { l: 35.833, t: 48.603, w: 30.417, h: 27.217 };
/** Markierung je Anpassung (über dem Baustein auf dem Modell) */
export const CHANGE_AT: Record<ChangeId, [number, number]> = {
  education: [58.25, 62.81],
  energy: [60.03, 55.1],
  parks: [63.54, 67.93],
  meeting: [44.67, 61.24],
  labs: [54.89, 63.0],
  books: [40.97, 66.43],
};
/** Whiteboard (Tafelfläche) und Fragenkatalog im Bild */
export const BOARD_AT = { l: 56.5, t: 28, r: 69.5, b: 48.6 };
export const CATALOG_AT = { l: 70.2, t: 43.5, r: 77.2, b: 60 };
