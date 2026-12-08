/**
 * Eine Unterrichtsstunde im Situation Room „Stadt der Zukunft“ – so, wie sie bei Lenguini
 * tatsächlich abläuft. Die drei Lerntechniken greifen ineinander:
 *
 *  A1 Feynman          Assoziationen zu „the future city“ entstehen als Mindmap auf dem Whiteboard
 *  A2                  „sustainability“ einem fünfjährigen Kind erklären – als Sticker am Whiteboard
 *  B1 Situation Room   am Stadtmodell wird Lengione lebenswerter – Assoziationen aus A fließen ein
 *  B2                  die Lernenden beschreiben ihre Anpassungen in ein paar Sätzen
 *  B3                  und vergleichen das neue Lengione mit ihrer eigenen Stadt
 *  C  Active Recall    eine Recall-Karte holt zurück, was in A und B schwer war
 *
 * Inhalte in der Zielsprache (Deutsch, Englisch, Spanisch, Französisch), unabhängig von der Sprache
 * der Seite; die Aufgaben gibt es auf Wunsch auf Deutsch (außer die Stunde ist selbst auf Deutsch). Bilder: public/lerntechniken (aufgenommen
 * aus der Raum-Engine, Whiteboard für die Aufnahme groß ins Bild gestellt).
 */

export type LessonLang = "de" | "en" | "es" | "fr";
export const LESSON_LANGS: { id: LessonLang; own: string; name: [string, string] }[] = [
  { id: "de", own: "Deutsch", name: ["Deutsch", "German"] },
  { id: "en", own: "English", name: ["Englisch", "English"] },
  { id: "es", own: "Español", name: ["Spanisch", "Spanish"] },
  { id: "fr", own: "Français", name: ["Französisch", "French"] },
];

export type AssocId = "energy" | "infrastructure" | "support" | "cooperation" | "participation";
export type ChangeId = "education" | "energy" | "parks" | "reading" | "labs" | "transport";
export type TaskId = "a1" | "a2" | "b1" | "b2" | "b3" | "c";

export interface Lesson {
  topic: string;
  associations: Record<AssocId, string>;
  tasks: Record<Exclude<TaskId, "c">, string>;
  changes: Record<ChangeId, string>;
  /** A2: der Begriff und die Erklärung für ein fünfjähriges Kind (Sticker am Whiteboard) */
  concept: string;
  sticker: string;
  /** Antwort auf B2: vier einfache Sätze, je eine Zeile */
  answer: [string, string, string, string];
  question: string;
  answers: string[];
  rate: [string, string, string];
}

export const ASSOC_ORDER: AssocId[] = ["energy", "infrastructure", "support", "cooperation", "participation"];
/** Reihenfolge, in der das Stadtmodell umgebaut wird (= Stufen city2-model-1 … 6) */
export const CHANGE_ORDER: ChangeId[] = ["education", "energy", "parks", "reading", "labs", "transport"];

/** Welche Assoziation aus A in welche Anpassung am Modell einfließt (leuchtet dann am Whiteboard auf) */
export const FEEDS: Partial<Record<ChangeId, AssocId[]>> = {
  energy: ["energy"],
  reading: ["support", "participation"],
  labs: ["cooperation"],
  transport: ["infrastructure"],
};

/** Woher die Antworten der Recall-Karte stammen (A = Feynman, B = Projekt) */
export const ANSWER_SOURCES: ("A" | "B" | "AB")[] = ["AB", "B", "B", "B"];

export const LESSON: Record<LessonLang, Lesson> = {
  de: {
    topic: "die Stadt der Zukunft",
    associations: {
      energy: "saubere Energie",
      infrastructure: "gut vernetzte Infrastruktur",
      support: "gegenseitige Unterstützung",
      cooperation: "Zusammenarbeit",
      participation: "demokratische Teilhabe",
    },
    tasks: {
      a1: "Was fällt dir zur Stadt der Zukunft ein? Sammle deine Ideen am Whiteboard.",
      a2: "Erkläre den Begriff „Nachhaltigkeit“ einem fünfjährigen Kind.",
      b1: "Verändere das Stadtmodell so, dass Lengione ein besserer Ort zum Leben wird.",
      b2: "Die Menschen in Lengione sind jetzt viel glücklicher. Beschreibe in ein paar Sätzen, was du an der Stadt verändert hast.",
      b3: "Jetzt bist du dran: Vergleiche das neue Lengione, das du entwickelt hast, mit der Stadt, in der du lebst. Was ist ähnlich, was ist wirklich anders?",
    },
    changes: {
      education: "gute Bildung",
      energy: "saubere Energie",
      parks: "viele Parks",
      reading: "Leseorte für alle",
      labs: "Innovationslabore",
      transport: "öffentliche Infrastruktur",
    },
    concept: "Nachhaltigkeit",
    sticker: "Gut auf die Stadt aufpassen, damit immer genug für Tiere, Pflanzen und Menschen übrig bleibt",
    answer: [
      "Wir haben eine neue Schule und ein Innovationslabor für junge Leute gebaut.",
      "Windräder und Solaranlagen geben der Stadt jetzt saubere Energie.",
      "Große grüne Parks und zwei Buchcafés bringen die Menschen zusammen.",
      "Elektrische Züge, Busse und Schiffe verbinden die ganze Stadt.",
    ],
    question: "Welche Faktoren können die Attraktivität einer Stadt für dich erhöhen?",
    answers: ["saubere Energie", "Innovationskraft", "gute Bildung", "ruhige grüne Orte"],
    rate: ["Schwer", "Mittel", "Leicht"],
  },
  en: {
    topic: "the future city",
    associations: {
      energy: "clean energy",
      infrastructure: "well-connected infrastructure",
      support: "mutual support",
      cooperation: "cooperation",
      participation: "democratic participation",
    },
    tasks: {
      a1: "What comes to mind when you think of the future city? Collect your ideas on the whiteboard.",
      a2: "Explain the concept “sustainability” to a five-year-old.",
      b1: "Let’s change the city model so that Lengione becomes a better place to live.",
      b2: "Now that people in Lengione are much happier, describe the adjustments you have made to the city in a few sentences.",
      b3: "Now it’s your turn to compare the new city of Lengione you have developed to the city you live in. What is similar, what is really different?",
    },
    changes: {
      education: "quality education",
      energy: "clean energy",
      parks: "lots of parks",
      reading: "community reading spaces",
      labs: "innovation labs",
      transport: "public infrastructure",
    },
    concept: "sustainability",
    sticker: "Taking good care of the city so there is always enough left for animals, plants, and people",
    answer: [
      "We built a new school and an innovation lab for young people.",
      "Wind turbines and solar panels now give the city clean energy.",
      "Big green parks and two bookshop cafés bring people together.",
      "Electric trains, buses and ships connect the whole city.",
    ],
    question: "What factors can make a city more attractive for you?",
    answers: ["clean energy", "innovation activity", "quality education", "calm green places"],
    rate: ["Hard", "Medium", "Easy"],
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
    tasks: {
      a1: "¿Qué se te ocurre cuando piensas en la ciudad del futuro? Reúne tus ideas en la pizarra.",
      a2: "Explica el concepto de «sostenibilidad» a un niño de cinco años.",
      b1: "Cambiemos la maqueta para que Lengione sea un lugar mejor para vivir.",
      b2: "Ahora que la gente de Lengione es mucho más feliz, describe en unas frases los cambios que has hecho en la ciudad.",
      b3: "Ahora te toca a ti: compara la nueva Lengione que has desarrollado con la ciudad en la que vives. ¿Qué es parecido y qué es realmente diferente?",
    },
    changes: {
      education: "educación de calidad",
      energy: "energía limpia",
      parks: "muchos parques",
      reading: "espacios de lectura comunitarios",
      labs: "laboratorios de innovación",
      transport: "infraestructura pública",
    },
    concept: "sostenibilidad",
    sticker: "Cuidar bien la ciudad para que siempre quede suficiente para los animales, las plantas y las personas",
    answer: [
      "Construimos una escuela nueva y un laboratorio de innovación para los jóvenes.",
      "Ahora los aerogeneradores y los paneles solares dan energía limpia a la ciudad.",
      "Grandes parques verdes y dos librerías con café unen a la gente.",
      "Trenes, autobuses y barcos eléctricos conectan toda la ciudad.",
    ],
    question: "¿Qué factores pueden hacer que una ciudad sea más atractiva para ti?",
    answers: ["energía limpia", "actividad innovadora", "educación de calidad", "lugares verdes y tranquilos"],
    rate: ["Difícil", "Regular", "Fácil"],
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
    tasks: {
      a1: "À quoi penses-tu quand tu imagines la ville du futur ? Rassemble tes idées au tableau.",
      a2: "Explique la notion de « durabilité » à un enfant de cinq ans.",
      b1: "Modifions la maquette pour que Lengione devienne un endroit où il fait meilleur vivre.",
      b2: "Maintenant que les habitants de Lengione sont beaucoup plus heureux, décris en quelques phrases les changements que tu as apportés à la ville.",
      b3: "À toi maintenant : compare la nouvelle Lengione que tu as développée avec la ville où tu vis. Qu’est-ce qui est pareil, qu’est-ce qui est vraiment différent ?",
    },
    changes: {
      education: "éducation de qualité",
      energy: "énergie propre",
      parks: "beaucoup de parcs",
      reading: "espaces de lecture partagés",
      labs: "laboratoires d’innovation",
      transport: "infrastructures publiques",
    },
    concept: "durabilité",
    sticker: "Bien prendre soin de la ville pour qu’il reste toujours assez pour les animaux, les plantes et les gens",
    answer: [
      "Nous avons construit une nouvelle école et un laboratoire d’innovation pour les jeunes.",
      "Les éoliennes et les panneaux solaires donnent maintenant une énergie propre à la ville.",
      "De grands parcs verts et deux librairies-cafés rassemblent les gens.",
      "Des trains, des bus et des bateaux électriques relient toute la ville.",
    ],
    question: "Quels facteurs peuvent rendre une ville plus attractive pour toi ?",
    answers: ["énergie propre", "activité d’innovation", "éducation de qualité", "espaces verts et calmes"],
    rate: ["Difficile", "Moyen", "Facile"],
  },
};

/** Die Aufgaben auf Deutsch (Knopf „DE“) */
export const TASKS_DE: Record<TaskId, string> = {
  a1: "Was fällt dir zur Stadt der Zukunft ein? Sammle deine Ideen am Whiteboard.",
  a2: "Erkläre den Begriff „Nachhaltigkeit“ einem fünfjährigen Kind.",
  b1: "Verändere das Stadtmodell so, dass Lengione ein besserer Ort zum Leben wird.",
  b2: "Die Menschen in Lengione sind jetzt viel glücklicher. Beschreibe in ein paar Sätzen, was du an der Stadt verändert hast.",
  b3: "Jetzt bist du dran: Vergleiche das neue Lengione, das du entwickelt hast, mit der Stadt, in der du lebst. Was ist ähnlich, was ist wirklich anders?",
  c: "Welche Faktoren können die Attraktivität einer Stadt für dich erhöhen?",
};

/**
 * Lage im Standbild (Prozent der Bildbreite/-höhe, aus der Kamera der Aufnahme projiziert).
 * Das Bild ist 3840 × 1646 (21 : 9).
 */
export const STILL_ASPECT = 1646 / 3840;
/** Ausschnitt mit dem Stadtmodell, in dem sich die Stufen unterscheiden */
export const MODEL_CROP = { l: 34.792, t: 50.061, w: 30.312, h: 25.759 };
/** Markierung je Anpassung (über dem Baustein auf dem Modell) */
export const CHANGE_AT: Record<ChangeId, [number, number]> = {
  education: [58.28, 63.23],
  energy: [60.73, 56.13],
  parks: [39.33, 67.37],
  reading: [45.58, 60.56],
  labs: [55.0, 63.14],
  transport: [51.68, 67.2],
};
/** Schreibfläche des Whiteboards: oben links, oben rechts, unten rechts, unten links */
export const BOARD_QUAD: [number, number][] = [
  [5.67, 15.6],
  [36.25, 16.74],
  [36.99, 54.8],
  [8.51, 61.22],
];
/** Tischplatte mit dem Modell (Rahmen, solange daran gearbeitet wird) */
export const TABLE_QUAD: [number, number][] = [
  [36.61, 59.2],
  [64.59, 59.89],
  [70.68, 78.77],
  [28.93, 77.22],
];
