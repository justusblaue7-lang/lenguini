/**
 * Situation Rooms – Inhalte. Ein Situation Room verbindet räumliches und situatives Denken mit
 * einem Projekt, das der lernenden Person etwas bedeutet. Jeder Raum hat einen Auftrag mit vier
 * Aufgaben; jede Aufgabe gehört zu einem Objekt im Raum (`spot`) und trainiert eine der drei
 * Fähigkeiten, die Schule selten abfragt: adaptives Problemlösen, Kreativität, Abstraktion.
 * Den Abschluss bewertet der Tutor – erst danach lässt sich der Raum frei gestalten.
 *
 * Reine Daten ohne three.js: die Seite liest sie für die Raumwahl, die 3D-Engine (engine/)
 * platziert die Spots über dieselben IDs.
 */
import type { VocabKey } from "./vocab";

export type RoomId = "verhandlung" | "produkt" | "kanal" | "serie" | "job" | "frieden";
export type Skill = "adaptiv" | "kreativ" | "abstrakt";
export type L = { de: string; en: string };

export interface RoomSpot {
  id: string;
  title: L;
  /** Was man am Objekt findet – Material für die Aufgabe. */
  text: L;
  vocab: VocabKey;
}

export interface RoomTask {
  id: string;
  skill: Skill;
  title: L;
  body: L;
  spot: string;
}

export interface RoomInfo {
  id: RoomId;
  letter: string;
  title: L;
  place: L;
  /** Ein Satz für die Raumwahl auf der Seite. */
  teaser: L;
  brief: L;
  spots: RoomSpot[];
  tasks: RoomTask[];
}

export const SKILLS: Record<Skill, { label: L; why: L }> = {
  adaptiv: {
    label: { de: "Adaptives Problemlösen", en: "Adaptive problem solving" },
    why: {
      de: "Mitten im Projekt ändert sich eine Bedingung. Wer umplant statt abzubrechen, trainiert genau das Denken, das Prüfungen nicht abfragen.",
      en: "Halfway through, a condition changes. Re-planning instead of giving up trains exactly the thinking exams never ask for.",
    },
  },
  kreativ: {
    label: { de: "Kreativität", en: "Creativity" },
    why: {
      de: "Es gibt keine Musterlösung. Neue Optionen entstehen, wenn man Bekanntes ungewohnt verbindet.",
      en: "There is no model answer. New options appear when familiar things are combined in unfamiliar ways.",
    },
  },
  abstrakt: {
    label: { de: "Abstraktion", en: "Abstraction" },
    why: {
      de: "Aus vielen Einzelheiten das Muster herauslösen – und es in einem Satz sagen können.",
      en: "Pulling the pattern out of many details – and being able to say it in one sentence.",
    },
  },
};

export const ROOMS: RoomInfo[] = [
  {
    id: "verhandlung",
    letter: "A",
    title: { de: "Verhandlung", en: "Negotiation" },
    place: { de: "Der Verhandlungsraum", en: "The negotiation room" },
    teaser: {
      de: "Zwei Seiten, ein Tisch, eine Einigung, die beide unterschreiben würden.",
      en: "Two sides, one table, an agreement both would sign.",
    },
    brief: {
      de: "Verhandle in der Zielsprache über etwas, das dir wirklich wichtig ist. Im Beispielfall soll deine Band beim Stadtfest spielen: Der Veranstalter bietet 200 €, ihr braucht 600 €.",
      en: "Negotiate in your target language about something that truly matters to you. In the sample case your band wants to play the city festival: the organiser offers €200, you need €600.",
    },
    spots: [
      {
        id: "dossier",
        vocab: "folder",
        title: { de: "Das Dossier der Gegenseite", en: "The other side’s dossier" },
        text: {
          de: "Budget: 400 € fix. Randnotiz des Veranstalters: „Um 18 Uhr ist der Platz leer – wir brauchen jemanden, der Leute anzieht.“ Hinter der Zahl steckt ein Interesse.",
          en: "Budget: €400, fixed. The organiser’s margin note: “At 6 pm the square is empty – we need someone who draws a crowd.” Behind the number lies an interest.",
        },
      },
      {
        id: "flipchart",
        vocab: "flipchart",
        title: { de: "Das Flipchart", en: "The flip chart" },
        text: {
          de: "Oben steht „Plan B“. Was tut ihr, wenn es keine Einigung gibt? Wer seine Alternative kennt, verhandelt ruhiger.",
          en: "It says “Plan B” at the top. What will you do if there is no deal? Knowing your alternative makes you calmer at the table.",
        },
      },
      {
        id: "agenda",
        vocab: "screen",
        title: { de: "Die Agenda", en: "The agenda" },
        text: {
          de: "Vier Schritte: Interessen, Optionen, Kriterien, Einigung. Die Optionen sind leer – sie entstehen hier.",
          en: "Four steps: interests, options, criteria, agreement. The options are blank – they are created here.",
        },
      },
      {
        id: "sanduhr",
        vocab: "hourglass",
        title: { de: "Die Sanduhr", en: "The hourglass" },
        text: {
          de: "Zehn Minuten. Wenn sie halb abgelaufen ist, ändert dein Tutor eine Bedingung.",
          en: "Ten minutes. When half the sand has run through, your tutor changes a condition.",
        },
      },
    ],
    tasks: [
      {
        id: "interessen",
        skill: "abstrakt",
        spot: "dossier",
        title: { de: "Interessen statt Positionen", en: "Interests, not positions" },
        body: {
          de: "Lies das Dossier und formuliere in der Zielsprache drei Interessen hinter der Forderung der Gegenseite.",
          en: "Read the dossier and write down, in your target language, three interests behind the other side’s demand.",
        },
      },
      {
        id: "planb",
        skill: "adaptiv",
        spot: "flipchart",
        title: { de: "Dein Plan B", en: "Your plan B" },
        body: {
          de: "Lege fest, was du ohne Einigung tust, und wo deine Grenze liegt. Begründe beides in drei Sätzen.",
          en: "Decide what you will do without a deal and where your limit is. Justify both in three sentences.",
        },
      },
      {
        id: "optionen",
        skill: "kreativ",
        spot: "agenda",
        title: { de: "Den Kuchen vergrößern", en: "Grow the pie" },
        body: {
          de: "Entwirf zwei Angebote, die mehr enthalten als Geld – zum Beispiel Sichtbarkeit, Zeitpunkt oder geteiltes Risiko.",
          en: "Design two offers that contain more than money – visibility, timing or shared risk, for example.",
        },
      },
      {
        id: "runde",
        skill: "adaptiv",
        spot: "sanduhr",
        title: { de: "Die Verhandlungsrunde", en: "The negotiation round" },
        body: {
          de: "Zehn Minuten Verhandlung mit deinem Tutor in der Zielsprache. Mittendrin ändert sich eine Bedingung – reagiere.",
          en: "Ten minutes of negotiation with your tutor in the target language. Halfway through, a condition changes – adapt.",
        },
      },
    ],
  },
  {
    id: "produkt",
    letter: "B",
    title: { de: "Mein erstes Produkt", en: "My first product" },
    place: { de: "Die Werkstatt", en: "The workshop" },
    teaser: {
      de: "Vom Ärgernis im Alltag zum Prototyp, den jemand kaufen will.",
      en: "From an everyday annoyance to a prototype someone wants to buy.",
    },
    brief: {
      de: "Finde ein echtes Problem aus deinem Alltag und entwickle ein Produkt, das es löst. Im Beispiel: eine Trinkflasche für alle, die beim Lernen das Trinken vergessen.",
      en: "Find a real problem from your everyday life and develop a product that solves it. In the example: a water bottle for everyone who forgets to drink while studying.",
    },
    spots: [
      {
        id: "interviews",
        vocab: "stickyNote",
        title: { de: "Die Interview-Wand", en: "The interview wall" },
        text: {
          de: "Wörtliche Zitate auf Klebezetteln: „Ich merke erst abends, dass ich nichts getrunken habe.“ Orange heißt: kam mehrfach vor.",
          en: "Verbatim quotes on sticky notes: “I only notice in the evening that I haven’t drunk anything.” Orange means: came up more than once.",
        },
      },
      {
        id: "statement",
        vocab: "whiteboard",
        title: { de: "Das Whiteboard auf der Galerie", en: "The whiteboard on the mezzanine" },
        text: {
          de: "Drei Lücken: Für wen? Welches Problem? Warum jetzt? Darunter viel Platz zum Streichen.",
          en: "Three blanks: For whom? Which problem? Why now? Below, plenty of room for crossing out.",
        },
      },
      {
        id: "prototypen",
        vocab: "prototype",
        title: { de: "Der Prototypen-Tisch", en: "The prototype table" },
        text: {
          de: "Vier Flaschen nebeneinander: Karton, Klebeband, 3D-Druck, Orange. Jede Version ändert genau eine Sache.",
          en: "Four bottles side by side: cardboard, tape, 3D print, orange. Each version changes exactly one thing.",
        },
      },
      {
        id: "pitch",
        vocab: "easel",
        title: { de: "Die Pitch-Staffelei", en: "The pitch easel" },
        text: {
          de: "Ein leeres Plakat und eine Stoppuhr auf 1:30. Problem, Lösung, Beweis – mehr passt nicht hinein.",
          en: "A blank poster and a stopwatch set to 1:30. Problem, solution, proof – nothing more fits.",
        },
      },
    ],
    tasks: [
      {
        id: "befragen",
        skill: "abstrakt",
        spot: "interviews",
        title: { de: "Problem-Interviews", en: "Problem interviews" },
        body: {
          de: "Befrage drei Menschen in der Zielsprache zu einem Ärgernis in ihrem Alltag. Halte wörtliche Zitate fest.",
          en: "Interview three people in your target language about an annoyance in their daily life. Record verbatim quotes.",
        },
      },
      {
        id: "einsatz",
        skill: "abstrakt",
        spot: "statement",
        title: { de: "Ein Satz", en: "One sentence" },
        body: {
          de: "Verdichte alles zu einem Problem-Statement: Für wen, welches Problem, warum jetzt.",
          en: "Condense everything into one problem statement: for whom, which problem, why now.",
        },
      },
      {
        id: "iterieren",
        skill: "adaptiv",
        spot: "prototypen",
        title: { de: "Drei Prototypen", en: "Three prototypes" },
        body: {
          de: "Baue oder skizziere drei Versionen. Nach jedem Test änderst du genau eine Sache und erklärst, warum.",
          en: "Build or sketch three versions. After each test you change exactly one thing and explain why.",
        },
      },
      {
        id: "pitchen",
        skill: "kreativ",
        spot: "pitch",
        title: { de: "Der Pitch", en: "The pitch" },
        body: {
          de: "90 Sekunden in der Zielsprache: Problem, Lösung, Beweis. Danach stellt dein Tutor zwei Investorenfragen.",
          en: "90 seconds in your target language: problem, solution, proof. Afterwards your tutor asks two investor questions.",
        },
      },
    ],
  },
  {
    id: "kanal",
    letter: "C",
    title: { de: "Der perfekte YouTube-Kanal", en: "The perfect YouTube channel" },
    place: { de: "Das Studio", en: "The studio" },
    teaser: {
      de: "Ein Kanal, den du selbst abonnieren würdest – gedreht in der Zielsprache.",
      en: "A channel you would subscribe to yourself – filmed in your target language.",
    },
    brief: {
      de: "Plane den Kanal, den du selbst abonnieren würdest: über dein Thema, in der Zielsprache, für ein echtes Publikum. Im Beispiel: Street-Food aus aller Welt in 60 Sekunden.",
      en: "Plan the channel you would subscribe to yourself: about your topic, in your target language, for a real audience. In the example: street food from around the world in 60 seconds.",
    },
    spots: [
      {
        id: "konzept",
        vocab: "notebook",
        title: { de: "Das Kanal-Notizbuch", en: "The channel notebook" },
        text: {
          de: "Drei Zeilen sind vorgedruckt: Nische, Zielgruppe, Versprechen. Der Name des Kanals fehlt noch.",
          en: "Three lines are pre-printed: niche, audience, promise. The channel name is still missing.",
        },
      },
      {
        id: "skript",
        vocab: "script",
        title: { de: "Das Skript am Prompter", en: "The script on the prompter" },
        text: {
          de: "Die ersten fünf Sekunden sind markiert: Hier entscheidet sich, ob jemand bleibt.",
          en: "The first five seconds are highlighted: this is where viewers decide whether to stay.",
        },
      },
      {
        id: "thumbnails",
        vocab: "thumbnail",
        title: { de: "Die Thumbnail-Wand", en: "The thumbnail wall" },
        text: {
          de: "Drei Entwürfe A, B und C – ein Gesicht, eine Zahl, ein Kontrast. Welches Prinzip trägt?",
          en: "Three drafts A, B and C – a face, a number, a contrast. Which principle works?",
        },
      },
      {
        id: "kamera",
        vocab: "camera",
        title: { de: "Die Kamera", en: "The camera" },
        text: {
          de: "Bereit für Aufnahme eins. Ringlicht an, Blick in die Linse, 60 Sekunden.",
          en: "Ready for take one. Ring light on, eyes on the lens, 60 seconds.",
        },
      },
    ],
    tasks: [
      {
        id: "dna",
        skill: "abstrakt",
        spot: "konzept",
        title: { de: "Kanal-DNA", en: "Channel DNA" },
        body: {
          de: "Beschreibe Nische, Zielgruppe und Versprechen deines Kanals in drei Sätzen und gib ihm einen Namen.",
          en: "Describe your channel’s niche, audience and promise in three sentences and give it a name.",
        },
      },
      {
        id: "hook",
        skill: "kreativ",
        spot: "skript",
        title: { de: "Das Skript", en: "The script" },
        body: {
          de: "Schreibe dein erstes Video: ein Hook in fünf Sekunden, drei Teile, ein Schluss, der zum nächsten Video führt.",
          en: "Write your first video: a five-second hook, three parts and an ending that leads to the next video.",
        },
      },
      {
        id: "test",
        skill: "abstrakt",
        spot: "thumbnails",
        title: { de: "Thumbnail-Test", en: "Thumbnail test" },
        body: {
          de: "Entwirf drei Thumbnails mit Titel. Erkläre, welches Prinzip jedes nutzt, und begründe deine Wahl.",
          en: "Design three thumbnails with titles. Explain which principle each uses and justify your choice.",
        },
      },
      {
        id: "aufnahme",
        skill: "adaptiv",
        spot: "kamera",
        title: { de: "Aufnahme", en: "Recording" },
        body: {
          de: "Nimm 60 Sekunden in der Zielsprache auf. Dein Tutor gibt Feedback, du drehst eine zweite Fassung.",
          en: "Record 60 seconds in your target language. Your tutor gives feedback, you shoot a second take.",
        },
      },
    ],
  },
  {
    id: "serie",
    letter: "D",
    title: { de: "Der nächste Netflix-Hit", en: "The next Netflix hit" },
    place: { de: "Der Writers’ Room", en: "The writers’ room" },
    teaser: {
      de: "Vom ersten Satz bis zum Pitch auf der Bühne.",
      en: "From the first sentence to the pitch on stage.",
    },
    brief: {
      de: "Entwickle die Serie, die du selbst in einer Nacht durchschauen würdest. Im Beispiel: Eine Dolmetscherin hört beim Gipfeltreffen ein Gespräch, das sie nie hätte verstehen dürfen.",
      en: "Develop the series you would binge in a single night. In the example: an interpreter at a summit overhears a conversation she was never meant to understand.",
    },
    spots: [
      {
        id: "logline",
        vocab: "indexCard",
        title: { de: "Die Logline-Karte", en: "The logline card" },
        text: {
          de: "Eine einzige Karteikarte mitten auf dem Tisch. Wer will was, was steht im Weg, was steht auf dem Spiel?",
          en: "A single index card in the middle of the table. Who wants what, what stands in the way, what is at stake?",
        },
      },
      {
        id: "figur",
        vocab: "pinboard",
        title: { de: "Die Figurenwand", en: "The character board" },
        text: {
          de: "Links: Was die Figur will. Rechts: Was sie wirklich braucht. Dazwischen ein roter Faden.",
          en: "Left: what the character wants. Right: what she really needs. In between, a thread.",
        },
      },
      {
        id: "beats",
        vocab: "storyboard",
        title: { de: "Die Storyboard-Wand", en: "The storyboard wall" },
        text: {
          de: "Drei Reihen Karten – Akt I, II, III. Daneben ein verschlossener Umschlag: der Plot-Twist.",
          en: "Three rows of cards – Acts I, II, III. Next to them a sealed envelope: the plot twist.",
        },
      },
      {
        id: "buehne",
        vocab: "stage",
        title: { de: "Die Bühne", en: "The stage" },
        text: {
          de: "Vorhang, Leinwand, ein Mikrofon. Hier pitchst du vor der Programmchefin.",
          en: "Curtain, screen, a microphone. This is where you pitch to the head of programming.",
        },
      },
    ],
    tasks: [
      {
        id: "satz",
        skill: "abstrakt",
        spot: "logline",
        title: { de: "Die Logline", en: "The logline" },
        body: {
          de: "Deine Serie in einem Satz: Wer will was, was steht im Weg, was steht auf dem Spiel?",
          en: "Your series in one sentence: who wants what, what stands in the way, what is at stake?",
        },
      },
      {
        id: "figur",
        skill: "kreativ",
        spot: "figur",
        title: { de: "Die Hauptfigur", en: "The protagonist" },
        body: {
          de: "Was will sie, was braucht sie wirklich? Schreibe eine Szene, in der beides kollidiert.",
          en: "What does she want, what does she really need? Write a scene in which both collide.",
        },
      },
      {
        id: "twist",
        skill: "adaptiv",
        spot: "beats",
        title: { de: "Writers’ Room", en: "Writers’ room" },
        body: {
          de: "Lege die Pilotfolge in Beats an. Dann zieht dein Tutor die Plot-Twist-Karte – baue die Geschichte um.",
          en: "Lay out the pilot in beats. Then your tutor draws the plot-twist card – rebuild the story.",
        },
      },
      {
        id: "pitch",
        skill: "kreativ",
        spot: "buehne",
        title: { de: "Der Pitch", en: "The pitch" },
        body: {
          de: "Fünf Minuten auf der Bühne in der Zielsprache: Welt, Figur, Staffelbogen.",
          en: "Five minutes on stage in your target language: world, character, season arc.",
        },
      },
    ],
  },
  {
    id: "job",
    letter: "E",
    title: { de: "Der ideale Job", en: "The ideal job" },
    place: { de: "Das Atrium", en: "The atrium" },
    teaser: {
      de: "Herausfinden, was zu dir passt – und im Gespräch überzeugen.",
      en: "Find out what suits you – and convince in the interview.",
    },
    brief: {
      de: "Finde heraus, welcher Job wirklich zu dir passt, und überzeuge im Vorstellungsgespräch in der Zielsprache.",
      en: "Find out which job really suits you, and convince them in a job interview in your target language.",
    },
    spots: [
      {
        id: "werte",
        vocab: "book",
        title: { de: "Das aufgeschlagene Buch", en: "The open book" },
        text: {
          de: "Zehn leere Zeilen: Situationen, in denen du ganz in deinem Element warst. Das Muster darin ist dein Kompass.",
          en: "Ten blank lines: moments when you were completely in your element. The pattern in them is your compass.",
        },
      },
      {
        id: "stellen",
        vocab: "pinboard",
        title: { de: "Die Stellenwand", en: "The job wall" },
        text: {
          de: "Drei echte Anzeigen in der Zielsprache. Unterstrichen: was alle drei verlangen.",
          en: "Three real job ads in the target language. Underlined: what all three ask for.",
        },
      },
      {
        id: "lebenslauf",
        vocab: "cv",
        title: { de: "Der Lebenslauf auf der Galerie", en: "The CV on the mezzanine" },
        text: {
          de: "Ein Entwurf mit Lücken. Er wird eine Geschichte, keine Liste.",
          en: "A draft with gaps. It will become a story, not a list.",
        },
      },
      {
        id: "gespraech",
        vocab: "armchair",
        title: { de: "Die zwei Sessel", en: "The two armchairs" },
        text: {
          de: "Gegenüber, auf Augenhöhe. Auf dem Tisch liegt eine Karte, umgedreht: die Frage, mit der du nicht rechnest.",
          en: "Facing each other, at eye level. On the table lies a card, face down: the question you won’t see coming.",
        },
      },
    ],
    tasks: [
      {
        id: "kompass",
        skill: "abstrakt",
        spot: "werte",
        title: { de: "Werte und Stärken", en: "Values and strengths" },
        body: {
          de: "Sammle zehn Situationen, in denen du in deinem Element warst. Was haben sie gemeinsam?",
          en: "Collect ten situations in which you were in your element. What do they have in common?",
        },
      },
      {
        id: "anzeigen",
        skill: "abstrakt",
        spot: "stellen",
        title: { de: "Die Stellenwand", en: "The job wall" },
        body: {
          de: "Wähle drei echte Anzeigen in der Zielsprache. Destilliere, was alle verlangen – und was davon du schon kannst.",
          en: "Choose three real job ads in your target language. Distil what they all require – and what of it you can already do.",
        },
      },
      {
        id: "geschichte",
        skill: "kreativ",
        spot: "lebenslauf",
        title: { de: "Lebenslauf und Anschreiben", en: "CV and cover letter" },
        body: {
          de: "Erzähle deinen Weg in der Zielsprache als Geschichte, nicht als Liste.",
          en: "Tell your path in your target language as a story, not a list.",
        },
      },
      {
        id: "interview",
        skill: "adaptiv",
        spot: "gespraech",
        title: { de: "Das Gespräch", en: "The interview" },
        body: {
          de: "Vorstellungsgespräch mit deinem Tutor – inklusive einer Frage, auf die du dich nicht vorbereiten konntest.",
          en: "A job interview with your tutor – including one question you could not prepare for.",
        },
      },
    ],
  },
  {
    id: "frieden",
    letter: "F",
    title: { de: "Frieden stiften", en: "Brokering peace" },
    place: { de: "Der Salon", en: "The salon" },
    teaser: {
      de: "Zwei Parteien, ein Fluss, ein Vertrag, den beide unterschreiben.",
      en: "Two parties, one river, a treaty both can sign.",
    },
    brief: {
      de: "Zwei Städte teilen sich einen Fluss: Oberau will einen Staudamm, Unterau fürchtet um sein Wasser. Du vermittelst in der Zielsprache, bis ein Vertrag steht, den beide unterschreiben. Auf Wunsch auch an einem echten historischen Konflikt.",
      en: "Two towns share one river: Highford wants a dam, Lowford fears for its water. You mediate in your target language until there is a treaty both will sign. A real historical conflict works too.",
    },
    spots: [
      {
        id: "karte",
        vocab: "map",
        title: { de: "Der Kartentisch", en: "The map table" },
        text: {
          de: "Der Fluss, die geplante Staumauer, die Felder flussabwärts. Mit Bleistift: wer wovon lebt.",
          en: "The river, the planned dam wall, the fields downstream. In pencil: who lives off what.",
        },
      },
      {
        id: "portraets",
        vocab: "portrait",
        title: { de: "Die zwei Porträts", en: "The two portraits" },
        text: {
          de: "Die Bürgermeisterin von Oberau und der Bürgermeister von Unterau. Jede Seite hält sich für die vernünftige.",
          en: "The mayor of Highford and the mayor of Lowford. Each side believes it is the reasonable one.",
        },
      },
      {
        id: "vertrag",
        vocab: "treaty",
        title: { de: "Der Vertragsentwurf", en: "The draft treaty" },
        text: {
          de: "Präambel und Unterschriften stehen. Artikel 3 ist leer – der Kern.",
          en: "Preamble and signature lines are in place. Article 3 is blank – the core.",
        },
      },
      {
        id: "mediation",
        vocab: "fireplace",
        title: { de: "Die Sessel am Kamin", en: "The armchairs by the fireplace" },
        text: {
          de: "Hier beginnt die Mediation: drei Sessel, keine Seite sitzt am Kopfende.",
          en: "This is where mediation begins: three armchairs, nobody sits at the head.",
        },
      },
    ],
    tasks: [
      {
        id: "konfliktkarte",
        skill: "abstrakt",
        spot: "karte",
        title: { de: "Die Konfliktkarte", en: "The conflict map" },
        body: {
          de: "Wer ist beteiligt, was will jede Partei, was braucht sie wirklich? Zeichne die Karte des Konflikts und erkläre sie.",
          en: "Who is involved, what does each party want, what does it really need? Draw the map of the conflict and explain it.",
        },
      },
      {
        id: "perspektive",
        skill: "kreativ",
        spot: "portraets",
        title: { de: "Perspektivwechsel", en: "Switching perspectives" },
        body: {
          de: "Schreibe die Rede der Gegenseite – so überzeugend, dass sie sie selbst halten würde.",
          en: "Write the other side’s speech – so convincing that they would give it themselves.",
        },
      },
      {
        id: "klausel",
        skill: "kreativ",
        spot: "vertrag",
        title: { de: "Artikel 3", en: "Article 3" },
        body: {
          de: "Entwirf eine Klausel, die beide Kerninteressen schützt, ohne dass jemand das Gesicht verliert.",
          en: "Draft a clause that protects both core interests without anyone losing face.",
        },
      },
      {
        id: "mediation",
        skill: "adaptiv",
        spot: "mediation",
        title: { de: "Die Mediation", en: "The mediation" },
        body: {
          de: "Dein Tutor spielt beide Parteien. Du führst das Gespräch und hältst es zusammen, wenn eine Seite aufsteht.",
          en: "Your tutor plays both parties. You lead the conversation and hold it together when one side stands up.",
        },
      },
    ],
  },
];

export function roomById(id: RoomId): RoomInfo {
  return ROOMS.find((r) => r.id === id) ?? ROOMS[0];
}
