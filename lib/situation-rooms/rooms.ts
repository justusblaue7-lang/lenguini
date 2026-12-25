/**
 * Situation Rooms – Inhalte. Ein Situation Room verbindet räumliches und situatives Denken mit
 * einem Projekt, das der lernenden Person etwas bedeutet. Keine Aufgabe ist vorgegeben: `tasks` ist der
 * Aufgabenpool des Raums, im Raum unter „Projekte“ nach Operatoren gelistet (operatoren.ts); `spot` nennt
 * das Objekt mit Material dazu. Lenguini, der Tiger, begrüßt und gibt zu jeder Aufgabe einen Tipp (`hint`).
 *
 * Reine Daten ohne three.js: die Seite liest sie für die Raumwahl, die 3D-Engine (engine/)
 * platziert die Spots über dieselben IDs.
 */
import type { VocabKey } from "./vocab";
import type { OperatorId } from "./operatoren";

export type RoomId = "job" | "frieden" | "zukunft" | "bestseller" | "studio" | "business";
export type L = { de: string; en: string };

export interface RoomSpot {
  id: string;
  title: L;
  /** Was man am Objekt findet – Material für die Aufgabe. */
  text: L;
  vocab: VocabKey;
}

/**
 * Womit eine Aufgabe im Projektmodus bearbeitet wird (links im Splitview, rechts stehen immer
 * Schreiben und Sprechen): der begehbare Raum, das Modell des Raums (im Politik-Bankett das
 * Stadtparlament) oder das Whiteboard.
 */
export type Medium = "raum" | "modell" | "whiteboard";

export interface RoomTask {
  id: string;
  /** leer = ohne Titel (die Aufgaben im Pool stehen unter ihrem Operator) */
  title: L;
  body: L;
  /** Gegenstand mit Material dazu (fehlt bei Aufgaben, die den Raum als Ganzes nutzen) */
  spot?: string;
  /** Tipp von Lenguini (leer = keiner) */
  hint: L;
  /** KMK-Operator (operatoren.ts) */
  operator?: OperatorId;
  /** Bearbeitungsmedium im Projektmodus (ohne Angabe: das Modell, wenn die Aufgabe an ihm hängt, sonst der Raum) */
  medium?: Medium;
}

const LEER: L = { de: "", en: "" };

/** Aufgabe aus dem Pool: ohne Titel und Tipp, ID aus Operator und Nummer (wie in der Textetabelle) */
const pool = (operator: OperatorId, n: number, medium: Medium, de: string, en: string): RoomTask => ({ id: `${operator}-${n}`, operator, medium, title: LEER, body: { de, en }, hint: LEER });

/**
 * Politik-Bankett: Aufgabenpool aus der Textetabelle („B Pool“). Bearbeitet wird mit dem
 * Stadtparlament, „gestalten“ in der Raumansicht. ES/FR in task-lang.ts.
 */
const FRIEDEN_POOL: RoomTask[] = [
  pool("nennen", 1, "modell", "Nenne drei Begriffe, die du dem Themenfeld „Politik“ zuordnest.", "Name three terms that you associate with the topic of “politics”."),
  pool("nennen", 2, "modell", "Nenne die Politikmaßnahmen, die die Lenguini-Partei umsetzen möchte.", "Name the policy measures the Lenguini Party wants to carry out."),
  pool("wiedergeben", 1, "modell", "Öffne das Stadtparlament und gib wieder, wie die Sitzverteilung in Lengiones Stadtparlament zu Anfang der Legislaturperiode aussieht.", "Open the city council and restate how the seats in Lengione’s city council are distributed at the start of the term."),
  pool("zusammenfassen", 1, "modell", "Fasse zusammen, wie eine Politikmaßnahme durchgesetzt werden kann.", "Summarise how a policy measure can be pushed through."),
  pool("beschreiben", 1, "modell", "Beschreibe, wie die Einwohner in der Altstadt und im Talfeld momentan wählen würden.", "Describe how the residents of the Old Town and Valley Fields would vote at the moment."),
  pool("darstellen", 1, "modell", "Stelle dar, wofür die Leopard-Partei und die Löwen-Partei stehen.", "Present what the Leopard Party and the Lion Party stand for."),
  pool("analysieren", 1, "modell", "Analysiere unter Berücksichtigung der Anträge der Lenguini-Partei, in welchen Stadtteilen die Wahrscheinlichkeit für ein gesteigertes Wahlergebnis hoch ist.", "Taking the Lenguini Party’s motions into account, analyse in which districts it is likely to improve its election result."),
  pool("erklaeren", 1, "modell", "Erkläre einem Kleinkind das Konzept einer absoluten Mehrheit am Beispiel des Stadtparlaments Lengione.", "Explain the idea of an absolute majority to a small child, using Lengione’s city council as an example."),
  pool("vergleichen", 1, "modell", "Vergleiche Lenguinis Politikvorschläge mit den Parteiprogrammen der Löwen- und der Leopard-Partei.", "Compare Lenguini’s policy proposals with the manifestos of the Lion Party and the Leopard Party."),
  pool("untersuchen", 1, "modell", "Untersuche die Anträge der Lenguini-Partei auf gemeinsame Themenblöcke und fasse diese begründend zusammen.", "Examine the Lenguini Party’s motions for shared themes and summarise them, giving reasons."),
  pool("einordnen", 1, "modell", "Ordne die Anträge der Lenguini-Partei Themenblöcken zu und begründe deine Einordnung.", "Sort the Lenguini Party’s motions into themes and justify how you sorted them."),
  pool("begruenden", 1, "modell", "Was würdest du an der Einrichtung des Rathauses von Lengione verändern? Mache zwei Vorschläge und begründe sie.", "What would you change about the furnishings of Lengione town hall? Make two suggestions and justify them."),
  pool("beurteilen", 1, "modell", "Beurteile, wie sich die Lenguini-Partei von der Löwen-Partei abgrenzen kann.", "Assess how the Lenguini Party can set itself apart from the Lion Party."),
  pool("bewerten", 1, "modell", "Kreiere einen eigenen Politikvorschlag für Lenguinis Partei und bewerte im Vorhinein die Chancen auf Erfolg.", "Come up with your own policy proposal for Lenguini’s party and evaluate its chances of success in advance."),
  pool("stellungNehmen", 1, "modell", "Nimm kritisch Stellung zu den Anträgen der Lenguini-Partei. Welche Anträge können mit dem Haushaltsbudget von 2 Mio. Euro kaum umgesetzt werden?", "Take a critical stance on the Lenguini Party’s motions. Which motions can hardly be carried out with the budget of 2 million euros?"),
  pool("eroertern", 1, "modell", "Die Lenguini-Partei ist zu Anfang unterlegen. Wäge in einer Mindmap die Pro- und Contra-Argumente des Wahlprogramms der Partei ab.", "At the start, the Lenguini Party is the underdog. In a mind map, weigh up the arguments for and against the party’s manifesto."),
  pool("diskutieren", 1, "modell", "Diskutiere deine gewählten Anträge für die Lenguini-Partei. Erläutere, was du mit dem Haushaltsbudget von 2 Mio. Euro in Lengione erreichen möchtest.", "Discuss the motions you have chosen for the Lenguini Party. Explain what you want to achieve in Lengione with the budget of 2 million euros."),
  pool("entwerfen", 1, "modell", "Entwirf einen eigenen Antrag für die Lenguini-Partei. Begründe deine Konzeption und lege deine Strategie dar.", "Draft your own motion for the Lenguini Party. Justify your design and set out your strategy."),
  pool("entwickeln", 1, "modell", "Entwickle eine Strategie, wie du die Wählerstimmen für die Lenguini-Partei im Wahlkreis Talfeld steigern kannst. Formuliere deine entwickelte Strategie aus.", "Develop a strategy for winning more votes for the Lenguini Party in the Valley Fields constituency. Write out the strategy you have developed."),
  pool("gestalten", 1, "raum", "Verlasse das Stadtparlament und widme dich dem Rathaus von Lengione. Wie könnte man den Saal gestalten, sodass alle Interessengruppen angesprochen werden? Nimm Designveränderungen vor und begründe diese.", "Leave the city council and turn to Lengione town hall. How could the hall be designed so that it appeals to all interest groups? Make design changes and justify them."),
  pool("interpretieren", 1, "modell", "Interpretiere das Wahlergebnis nach der 1. Legislaturperiode. Was hat zum Erfolg oder Misserfolg der Lenguini-Partei beigetragen? Was könnte man in der 2. Legislaturperiode ändern?", "Interpret the election result after the first term. What contributed to the Lenguini Party’s success or failure? What could be changed in the second term?"),
  pool("deuten", 1, "modell", "Deute das Wahlergebnis hinsichtlich der Stimmenverteilung in einem Wahlkreis deiner Wahl. Überlege dir einen Antrag, der in diesem Wahlkreis für Wählerzuwachs gesorgt hätte.", "Make sense of the election result in terms of the share of votes in a constituency of your choice. Think of a motion that would have won more voters in this constituency."),
  pool("verallgemeinern", 1, "modell", "Durchlaufe die zweite und dritte Legislaturperiode. Was hat in allen drei Phasen zum Erfolg beigetragen?", "Play through the second and third terms. What contributed to success in all three phases?"),
  pool("reflektieren", 1, "modell", "Durchlaufe drei Wahlperioden. Reflektiere danach, wie sich deine Strategie von der ersten bis zur dritten Phase entwickelt hat.", "Play through three terms. Then reflect on how your strategy developed from the first to the third phase."),
  pool("problemloesen", 1, "modell", "Die Panther-Partei wurde neu gegründet und hat es in Lengiones Stadtparlament geschafft. Sie fährt einen ganz anderen Kurs als die Lenguini-Partei. Was ändert sich nun für die Umsetzung von Politikmaßnahmen?", "The Panther Party has just been founded and has made it into Lengione’s city council. It is taking a completely different course from the Lenguini Party. What changes now for getting policy measures through?"),
];

export interface RoomInfo {
  id: RoomId;
  letter: string;
  title: L;
  place: L;
  /** Ein Satz für die Raumwahl auf der Seite. */
  teaser: L;
  brief: L;
  /** Lenguinis Begrüßung im Raum */
  greeting: L;
  spots: RoomSpot[];
  tasks: RoomTask[];
}

export const ROOMS: RoomInfo[] = [
  {
    id: "job",
    letter: "A",
    title: { de: "Berufs-Atelier", en: "Career studio" },
    place: { de: "Das Atrium", en: "The atrium" },
    teaser: {
      de: "Herausfinden, was zu dir passt – und im Gespräch überzeugen.",
      en: "Find out what suits you – and convince in the interview.",
    },
    brief: {
      de: "Finde heraus, welcher Job wirklich zu dir passt, und überzeuge im Vorstellungsgespräch in der Zielsprache.",
      en: "Find out which job really suits you, and convince them in a job interview in your target language.",
    },
    greeting: {
      de: "Schön, dass du da bist! Komm zu mir an den Berufskompass – wir finden heraus, was zu dir passt. Wenn du festhängst, klick mich an.",
      en: "Good to see you! Come over to the Career Compass – let’s find out what suits you. If you get stuck, just click me.",
    },
    spots: [
      {
        id: "werte",
        vocab: "book",
        title: { de: "Das aufgeschlagene Buch", en: "The open book" },
        text: {
          de: "Ein aufgeschlagenes Notizbuch, um sich die eigenen Stärken bewusst zu machen.",
          en: "An open notebook to become aware of your own strengths.",
        },
      },
      {
        id: "stellen",
        vocab: "pinboard",
        title: { de: "Die Stellenwand", en: "The job wall" },
        text: {
          de: "Sechs Jobs in der Zielsprache – mit Ort, Zeit, Gehalt, Aufgabe und Stärken. Gelb markiert: was man dafür am meisten braucht.",
          en: "Six jobs in the target language – with place, hours, salary, task and strengths. Marked in yellow: what you need most.",
        },
      },
      {
        id: "lebenslauf",
        vocab: "cv",
        title: { de: "Der Lebenslauf auf der Galerie", en: "The CV on the mezzanine" },
        text: {
          de: "Ein Lebenslauf, der eine Geschichte erzählt.",
          en: "A CV that tells a story.",
        },
      },
      {
        id: "gespraech",
        vocab: "armchair",
        title: { de: "Die zwei Sessel", en: "The two armchairs" },
        text: {
          de: "Ein Gegenüber auf Augenhöhe.",
          en: "Someone facing you, at eye level.",
        },
      },
    ],
    tasks: [
      {
        id: "kompass",
        operator: "beschreiben",
        spot: "werte",
        title: { de: "Werte und Stärken", en: "Values and strengths" },
        body: {
          de: "Schreibe einen Kurztext über drei Situationen, in denen du in deinem Element warst und etwas richtig gerne gemacht hast.",
          en: "Write a short text about three situations in which you were in your element and really enjoyed what you were doing.",
        },
        hint: {
          de: "Nutze Verben, um deine Handlung genauer zu beschreiben, und Adjektive, um die Situationen mit Leben zu füllen.",
          en: "Use verbs to describe what you did more precisely, and adjectives to bring the situations to life.",
        },
      },
      {
        id: "anzeigen",
        operator: "vergleichen",
        spot: "stellen",
        title: { de: "Die Stellenwand", en: "The job wall" },
        body: {
          de: "Suche dir zwei coole Jobbeschreibungen aus und fasse zusammen, was dir an diesen gefällt. Stelle sie anschließend deinem eigenen Stärkenprofil gegenüber.",
          en: "Pick two exciting job descriptions and sum up what you like about them. Then compare them with your own profile of strengths.",
        },
        hint: {
          de: "Markiere die Wörter, die dich an einer Anzeige reizen. Genau diese Wörter brauchst du später im Gespräch.",
          en: "Mark the words in an ad that appeal to you. Those are exactly the words you’ll need later in the interview.",
        },
      },
      {
        id: "geschichte",
        operator: "gestalten",
        spot: "lebenslauf",
        title: { de: "Lebenslauf und Anschreiben", en: "CV and cover letter" },
        body: {
          de: "Erzähle in Form einer Kurzgeschichte von zwei Erfahrungen, die du in Verbindung mit der Arbeitswelt gesammelt hast.",
          en: "Tell a short story about two experiences you have had in connection with the world of work.",
        },
        hint: {
          de: "Mache deinen Text zu einer Kurzgeschichte, indem du Adjektive nutzt, die deine Gefühle gegenüber den erlebten Situationen darstellen.",
          en: "Turn your text into a short story by using adjectives that show how you felt about what you experienced.",
        },
      },
      {
        id: "interview",
        operator: "problemloesen",
        spot: "gespraech",
        title: { de: "Das Gespräch", en: "The interview" },
        body: {
          de: "Führe zu einem von dir gewählten Berufsbild ein kurzes Bewerbungsgespräch mit deinem Tutor. Notiere dir vorher eine Strategie, mit der du den Tutor überzeugen kannst.",
          en: "Hold a short job interview with your tutor for a profession of your choice. Beforehand, note down a strategy to convince your tutor.",
        },
        hint: {
          de: "Eine Strategie beinhaltet eine Argumentationsstruktur. Überlege dir Argumente, die deine Stärken klar herausstellen und dein echtes Interesse für einen Beruf unterstreichen.",
          en: "A strategy includes a line of argument. Think of arguments that make your strengths clear and underline your genuine interest in the job.",
        },
      },
    ],
  },
  {
    id: "frieden",
    letter: "B",
    title: { de: "Politik-Bankett", en: "Political banquet" },
    place: { de: "Das Rathaus von Lengione", en: "Lengione town hall" },
    teaser: {
      de: "Drei politische Parteien, die sich über den Bau von Sportstätten in Lengione uneinig sind.",
      en: "Three political parties that disagree about building sports facilities in Lengione.",
    },
    brief: {
      de: "Partei A möchte eine Tennishalle bauen, Partei B einen neuen Kunstrasenplatz, Partei C möchte öffentliche Sportmöglichkeiten in einem Park schaffen.",
      en: "Party A wants to build an indoor tennis centre, party B a new artificial turf pitch, and party C wants to create public sports facilities in a park.",
    },
    greeting: {
      de: "Willkommen im Rathaus von Lengione. Heute Abend sitzen sich die Vertreter von drei gewählten Parteien gegenüber. Versetze dich in ihre Lage hinein und modelliere eine politische Debatte.",
      en: "Welcome to Lengione town hall. Tonight the representatives of three elected parties face each other. Put yourself in their shoes and model a political debate.",
    },
    spots: [
      {
        id: "karte",
        vocab: "map",
        title: { de: "Der Kartentisch", en: "The map table" },
        text: {
          de: "Der Stadtplan von Lengione mit seinen fünf Wahlkreisen: Die Farben zeigen, wo welche Partei die Mehrheit hat. Hier tagt das Stadtparlament.",
          en: "The city map of Lengione with its five constituencies: the colours show where each party holds the majority. This is where the city council meets.",
        },
      },
      {
        id: "portraets",
        vocab: "poster",
        title: { de: "Die Wahlplakate von Lenguini-, Leopard- und Löwen-Partei", en: "The election posters of the Lenguini, Leopard and Lion parties" },
        text: {
          de: "Plakate, die die Projektvorhaben der drei Parteien veranschaulichen.",
          en: "Posters that illustrate the three parties’ planned projects.",
        },
      },
      {
        id: "vertrag",
        vocab: "treaty",
        title: { de: "Der Vertragsentwurf", en: "The draft treaty" },
        text: {
          de: "Ein Vertrag, der von allen drei Parteien unterschrieben werden muss.",
          en: "A treaty that all three parties must sign.",
        },
      },
      {
        id: "runde",
        vocab: "hourglass",
        title: { de: "Die Sanduhr am Kamin", en: "The hourglass by the fireplace" },
        text: {
          de: "Jede Partei hat eine Minute Zeit, um ihr Argument überzeugend vorzustellen. Nach 10 Minuten muss eine gemeinsame Entscheidung getroffen werden.",
          en: "Each party has one minute to present its case convincingly. After 10 minutes, a joint decision must be made.",
        },
      },
    ],
    tasks: [
      ...FRIEDEN_POOL,
    ],
  },
  {
    id: "zukunft",
    letter: "C",
    title: { de: "Stadt der Zukunft", en: "City of the future" },
    place: { de: "Das Zukunftslabor", en: "The future lab" },
    teaser: {
      de: "Eine innovative Stadt konzipieren – lasse deinen kreativen Ideen freien Lauf.",
      en: "Design an innovative city – let your creative ideas run free.",
    },
    brief: {
      de: "Hoch über der Stadt steht ein Modell der Stadt, wie sie heute ist: Kohle, Staus, kaum Grün. Baue in der Zielsprache eine Stadt, die funktioniert – und erfinde, was ihr noch fehlt.",
      en: "High above the city stands a model of the city as it is today: coal, traffic jams, hardly any green. In your target language, build a city that works – and invent what it is still missing.",
    },
    greeting: {
      de: "Willkommen im Zukunftslabor! Draußen siehst du Lengione heute – hier auf dem Tisch baust du Lengione von morgen.",
      en: "Welcome to the future lab! Outside you can see Lengione as it is today – here on the table you build the Lengione of tomorrow.",
    },
    spots: [
      {
        id: "probleme",
        vocab: "glassBoard",
        title: { de: "Ideen der Bevölkerung", en: "Ideas from the people" },
        text: {
          de: "Sieben Städte, die etwas Neues gewagt haben – und was sich die Menschen in Lengione davon abschauen: „Eine Seilbahn über den Fluss!“ „Jedes Dach ein kleines Kraftwerk.“",
          en: "Seven cities that dared to try something new – and what the people of Lengione would borrow from them: “A cable car across the river!” “Every roof a small power station.”",
        },
      },
      {
        id: "modell",
        vocab: "cityModel",
        title: { de: "Das Stadtmodell", en: "The city model" },
        text: {
          de: "Designe frei und schaue, wie gut dein Städtemodell funktioniert.",
          en: "Design freely and see how well your city model works.",
        },
      },
      {
        id: "labor",
        vocab: "invention",
        title: { de: "Das Ideenlabor", en: "The idea lab" },
        text: {
          de: "Ein Sockel mit einem leuchtenden Fragezeichen. Hier könnte deine Innovation stehen.",
          en: "A plinth with a glowing question mark. Your innovation could stand here.",
        },
      },
      {
        id: "fernrohr",
        vocab: "telescope",
        title: { de: "Das Fernrohr", en: "The telescope" },
        text: {
          de: "Es zeigt auf deine Stadt der Zukunft. Wer hindurchschaut, sieht das Jahr 2050.",
          en: "It points at your city of the future. Whoever looks through it sees the year 2050.",
        },
      },
    ],
    tasks: [
      {
        id: "muster",
        operator: "nennen",
        spot: "probleme",
        title: { de: "Ideen der Bevölkerung", en: "Ideas from the people" },
        body: {
          de: "Sammle drei Ideen, mit denen die Menschen das Leben in deiner eigenen Stadt schöner machen würden. Formuliere daraus einen kurzen Text.",
          en: "Collect three ideas with which people would make life in your own town better. Turn them into a short text.",
        },
        hint: {
          de: "Steigere dich von einer kleinen Idee, die morgen schon klappt, zu einer großen, die die ganze Stadt verändert.",
          en: "Build up from a small idea that could work tomorrow to a big one that changes the whole town.",
        },
      },
      {
        id: "stadt",
        operator: "problemloesen",
        spot: "modell",
        title: { de: "Die Stadt, die funktioniert", en: "The city that works" },
        body: {
          de: "Baue im Modell eine Stadt, in der alle sechs Anzeigen auf Grün stehen. Konstruiere um, wenn es zu einer klimatischen Veränderung kommt.",
          en: "Build a city in the model in which all six gauges show green. Rebuild it when the climate changes.",
        },
        hint: {
          de: "Konzentriere dich auf die Faktoren, die das Zusammenleben und das Wohlbefinden der Stadtbevölkerung von Lengione betreffen.",
          en: "Focus on the factors that affect how the people of Lengione live together and how well they feel.",
        },
      },
      {
        id: "erfindung",
        operator: "entwickeln",
        spot: "labor",
        title: { de: "Die Erfindung", en: "The invention" },
        body: {
          de: "Erfinde eine coole Sache, die es noch nicht in der Stadt gibt und die ein echtes Problem lösen könnte. Positioniere sie im Modell und überzeuge das Forschungsministerium in fünf Sätzen von deiner Idee.",
          en: "Invent something cool that the city doesn’t have yet and that could solve a real problem. Place it in the model and convince the Ministry of Research of your idea in five sentences.",
        },
        hint: {
          de: "Erschaffe etwas Neues, indem du zwei Dinge miteinander kombinierst, die auf den ersten Blick gar nicht so gut zusammenpassen.",
          en: "Create something new by combining two things that, at first glance, don’t seem to go together.",
        },
      },
      {
        id: "tag2050",
        operator: "beschreiben",
        spot: "fernrohr",
        title: { de: "Ein Tag im Jahr 2050", en: "A day in 2050" },
        body: {
          de: "Schau durchs Fernrohr: Beschreibe in der Zielsprache einen Tag eines Menschen in deiner Stadt im Jahr 2050 – vom Aufwachen bis zum Abend.",
          en: "Look through the telescope: describe, in your target language, one day of a person in your town in 2050 – from waking up to the evening.",
        },
        hint: {
          de: "Zeig die Erfindungen im Alltag, statt sie zu erklären: Was hört, riecht, sieht die Person auf dem Weg zur Arbeit?",
          en: "Show the inventions in everyday life instead of explaining them: what does the person hear, smell and see on the way to work?",
        },
      },
    ],
  },
  {
    id: "bestseller",
    letter: "D",
    title: { de: "Schreiberstube", en: "Writer’s room" },
    place: { de: "Die Dachstube", en: "The attic study" },
    teaser: {
      de: "Eine spannende, mitreißende Geschichte, geschaffen durch deine kreativen Gedanken.",
      en: "A gripping, thrilling story created by your own creative thinking.",
    },
    brief: {
      de: "Unter dem Dach, bei Mondlicht und Ofenwärme, schreibst du in der Zielsprache die ersten Seiten deines Romans. Im Raum liegen Fundstücke, die Geschichten anstoßen: ein versiegelter Brief, eine verschlossene Truhe, ein Fenster in die Nacht, eine Schachtel voller Ideenkarten.",
      en: "Under the roof, by moonlight and the warmth of the stove, you write the first pages of your novel in your target language. Around the room lie finds that spark stories: a sealed letter, a locked chest, a window into the night, a box full of idea cards.",
    },
    greeting: {
      de: "Psst – komm herein. Hier oben hat schon manche Geschichte angefangen. Schau dich um: Hier möchte jeder Gegenstand erzählt werden.",
      en: "Psst – come in. Many a story has started up here. Look around: every object in here wants to be told.",
    },
    spots: [
      {
        id: "brief",
        vocab: "letter",
        title: { de: "Der versiegelte Brief", en: "The sealed letter" },
        text: {
          de: "Auf dem Schreibtisch, neben Feder und Tintenfass. Ein versiegelter Brief mit deiner Mindmap, an einen neugierigen Geschichtenerzähler, der sich inspirieren lassen möchte.",
          en: "On the desk, next to quill and inkwell. A sealed letter with your mind map, addressed to a curious storyteller looking for inspiration.",
        },
      },
      {
        id: "truhe",
        vocab: "chest",
        title: { de: "Die verschlossene Truhe", en: "The locked chest" },
        text: {
          de: "Ein Schloss ohne Schlüssel – hier sind die Geheimnisse deiner Geschichte zu finden.",
          en: "A lock without a key – this is where the secrets of your story are kept.",
        },
      },
      {
        id: "fenster",
        vocab: "roundWindow",
        title: { de: "Das runde Fenster", en: "The round window" },
        text: {
          de: "Mondlicht fällt durch das Fenster und erleuchtet die Dachstube. Hier ist der schönste Ort, um deine kreativen Gedanken in eine fesselnde Geschichte zu verwandeln.",
          en: "Moonlight falls through the window and lights up the attic. It’s the most beautiful place to turn your creative thoughts into a gripping story.",
        },
      },
      {
        id: "karten",
        vocab: "ideaCards",
        title: { de: "Die Schachtel der Ideenkarten", en: "The box of idea cards" },
        text: {
          de: "Jede Ideenkarte kann deine Geschichte unerwartet beeinflussen.",
          en: "Every idea card can change your story in unexpected ways.",
        },
      },
    ],
    tasks: [
      {
        id: "ersterSatz",
        operator: "darstellen",
        spot: "brief",
        title: { de: "Die Welt deiner Geschichte", en: "The world of your story" },
        body: {
          de: "Öffne den Brief und erstelle eine Mindmap für deine Charaktere und die Orte des Geschehens.",
          en: "Open the letter and create a mind map of your characters and the places where your story happens.",
        },
        hint: {
          de: "Eine vernetzte Übersicht ist super hilfreich, um die Geschichtswelt nach und nach auszugestalten.",
          en: "A connected overview really helps you to build the world of your story step by step.",
        },
      },
      {
        id: "spuren",
        operator: "entwickeln",
        spot: "truhe",
        title: { de: "Geheimnisse", en: "Secrets" },
        body: {
          de: "Was ist in der Truhe? Überlege dir zwei überraschende Ereignisse, die deiner Story besondere Spannung geben können.",
          en: "What is in the chest? Think of two surprising events that can give your story real suspense.",
        },
        hint: {
          de: "Unerwartete Wendungen, Gefühle, Emotionen – lasse deine Geschichte lebendig werden.",
          en: "Unexpected twists, feelings, emotions – bring your story to life.",
        },
      },
      {
        id: "sinne",
        operator: "gestalten",
        spot: "fenster",
        title: { de: "Mit allen Sinnen", en: "With all your senses" },
        body: {
          de: "Beschreibe den Blick aus diesem Fenster in einer Nacht deiner Geschichte – nutze so viele Sinne wie möglich, um die Geschichte erlebbarer zu machen.",
          en: "Describe the view from this window on one night of your story – use as many senses as you can to make the story come alive.",
        },
        hint: {
          de: "Was wir sehen, riechen, hören und fühlen, ist von Person zu Person unterschiedlich. Schildere deine Sinneswahrnehmung ganz genau.",
          en: "What we see, smell, hear and feel differs from person to person. Describe your own perceptions precisely.",
        },
      },
      {
        id: "wendung",
        operator: "problemloesen",
        spot: "karten",
        title: { de: "Die Wendung", en: "The twist" },
        body: {
          de: "Dein Tutor wirft einen neuen Impuls für deine Geschichte in den Raum. Finde einen Weg, diesen einzubauen, um deine Geschichte weiter auszugestalten.",
          en: "Your tutor throws a new impulse for your story into the room. Find a way to weave it in and develop your story further.",
        },
        hint: {
          de: "Wenn dir der Tipp des Tutors nicht gefällt, baue deine Geschichte so weiter, wie du sie schreiben möchtest.",
          en: "If you don’t like your tutor’s idea, keep building your story the way you want to write it.",
        },
      },
    ],
  },
  {
    id: "studio",
    letter: "E",
    title: { de: "Szenenraum", en: "Scene room" },
    place: { de: "Lenguini Film Studios, Halle 1", en: "Lenguini Film Studios, Stage 1" },
    teaser: {
      de: "Vom ersten Satz bis zur ersten Klappe am Set.",
      en: "From the first sentence to the first clap on set.",
    },
    brief: {
      de: "In Halle 1 der Lenguini Film Studios drehst du deine Serie. Auf dem Podest richtest du dein eigenes Set ein: Florenz, Venedig, die Fifth Avenue in New York, die Rocky Mountains oder den Dschungel. Du besetzt bis zu drei Rollen, suchst ihre Kostüme aus und stellst sie auf ihre Plätze. Durch den Sucher der Kamera wählst du Objektiv und Einstellung und hältst deine Szene fest. Du entwickelst die Serie in der Zielsprache und schreibst das Skript für die erste Folge.",
      en: "You shoot your series in Stage 1 of the Lenguini Film Studios. On the stage you set up your own set: Florence, Venice, Fifth Avenue in New York, the Rocky Mountains or the jungle. You cast up to three roles, pick their costumes and put them on their marks. Through the camera’s viewfinder you choose the lens and the shot and capture your scene. You develop the series in your target language and write the script for the first episode.",
    },
    greeting: {
      de: "Willkommen am Set, Regisseur! Kamera, Licht und Requisiten sind bereit. Fehlt nur noch deine Geschichte. Ich sitze im Regiestuhl, falls du einen Tipp brauchst.",
      en: "Welcome to the set, director! Camera, lights and props are ready. All that’s missing is your story. I’m in the director’s chair if you need a tip.",
    },
    spots: [
      {
        id: "drehbuch",
        vocab: "script",
        title: { de: "Das Drehbuch am Regietisch", en: "The script at the director’s table" },
        text: {
          de: "Take 1: die erste Idee für die Anfangsszene – sie soll bald vom Papierblock ans Kameraset gebracht werden.",
          en: "Take 1: the first idea for the opening scene – soon to travel from the notepad to the camera set.",
        },
      },
      {
        id: "kostuem",
        vocab: "costume",
        title: { de: "Kostüm und Maske", en: "Costume and make-up" },
        text: {
          de: "Am Kleiderständer hängen mehrere Kostüme. Nutze die gestalterische Inspiration, um deinen Charakter zu erweitern.",
          en: "Several costumes hang on the rail. Use them as inspiration to develop your character further.",
        },
      },
      {
        id: "storyboard",
        vocab: "storyboard",
        title: { de: "Die Storyboard-Wand", en: "The storyboard wall" },
        text: {
          de: "Ein Abenteuer in sechs Szenen: von der Schatzkarte in der Dachstube bis auf den Gipfel. Ganz rechts der Drehort: die Rocky Mountains.",
          en: "An adventure in six scenes: from the treasure map in the attic to the summit. On the far right the location: the Rocky Mountains.",
        },
      },
      {
        id: "kamera",
        vocab: "camera",
        title: { de: "Die Kamera", en: "The camera" },
        text: {
          de: "Die Kamera steht auf Schienen vor dem Set und das Licht ist eingerichtet. Nun fehlt nur noch dein Dialog der 1. Folge.",
          en: "The camera sits on rails in front of the set and the lights are rigged. All that’s missing now is your dialogue for episode 1.",
        },
      },
    ],
    tasks: [
      {
        id: "logline",
        operator: "nennen",
        spot: "drehbuch",
        title: { de: "Das Konzept", en: "The concept" },
        body: {
          de: "Das Konzept deiner Serie: Überlege dir ein Thema, das du toll findest, und sammle in 10 Minuten so viele Assoziationen dazu wie möglich in Form einer Mindmap.",
          en: "The concept of your series: think of a topic you love and, in 10 minutes, collect as many associations with it as you can in a mind map.",
        },
        hint: {
          de: "Wenn du Assoziationen bildest, entwickelst du wertvolle Verbindungen, die dir bei der Herausbildung deiner Story helfen werden!",
          en: "When you make associations, you build valuable connections that will help you shape your story!",
        },
      },
      {
        id: "figur",
        operator: "beschreiben",
        spot: "kostuem",
        title: { de: "Die Hauptfigur", en: "The protagonist" },
        body: {
          de: "Beschreibe deine Hauptfigur so detailliert wie möglich. Erstelle eine Zeichnung und beschrifte diese. Ergänze ebenfalls Überzeugungen, Emotionen und Gefühle deiner Person.",
          en: "Describe your main character in as much detail as possible. Make a drawing and label it. Add your character’s beliefs, emotions and feelings too.",
        },
        hint: {
          de: "Je detailreicher deine Ausgestaltung ist, desto tiefgründiger und interessanter wird dein Charakter.",
          en: "The more detail you put in, the deeper and more interesting your character becomes.",
        },
      },
      {
        id: "drehplan",
        operator: "entwerfen",
        spot: "storyboard",
        title: { de: "Drehbuch und Drehorte", en: "Script and locations" },
        body: {
          de: "Formuliere eine Kurzfassung des Drehbuchs für die erste Folge. Gestalte Charaktere rund um die Hauptfigur und überlege dir die Drehorte.",
          en: "Write a short version of the script for the first episode. Create characters around your main character and think about the locations.",
        },
        hint: {
          de: "Wie kannst du die Zuschauerschaft von deiner Geschichte überzeugen? Spannung und tiefgründige Charaktere sind tolle Werkzeuge, um dies zu erreichen.",
          en: "How can you win the audience over to your story? Suspense and deep characters are great tools for that.",
        },
      },
      {
        id: "klappe",
        operator: "gestalten",
        spot: "kamera",
        title: { de: "Szene 1, Take 1", en: "Scene 1, take 1" },
        body: {
          de: "Schreibe die erste Szene aus. Nimm das Drehbuch als Grundlage und gestalte in Dialogform deinen Netflix-Hit.",
          en: "Write out the first scene. Use the script as your basis and shape your Netflix hit as a dialogue.",
        },
        hint: {
          de: "Nutze deine Mindmap und dein Drehbuch, um im Schreibprozess deinen Gedanken Struktur zu verleihen.",
          en: "Use your mind map and your script to give your thoughts structure while you write.",
        },
      },
    ],
  },
  {
    id: "business",
    letter: "F",
    title: { de: "Ideenwerkstatt", en: "Idea workshop" },
    place: { de: "Die Ideenwerkstatt", en: "The idea workshop" },
    teaser: {
      de: "Ein neues Produkt erfinden – von der Idee bis zum Verkauf.",
      en: "Invent a new product – from the idea to the sale.",
    },
    brief: {
      de: "Erfinde zusammen mit deinem Tutor ein neues Produkt und gründe damit dein erstes kleines Business. Die Werkstatt im Hinterhof dient als Inspiration: eine Wand voller Ideen, ein zerlegtes Alltagsgerät, Materialproben, Prototypen aus Karton – und ein Marktstand am Tor, an dem du zum ersten Mal verkaufst.",
      en: "Invent a new product together with your tutor and found your first small business with it. The backyard workshop is there to inspire you: a wall full of ideas, a household appliance taken apart, material samples, cardboard prototypes – and a market stall by the gate where you make your first sale.",
    },
    greeting: {
      de: "Willkommen in der Ideenwerkstatt! Jedes Produkt hier hat mit einer coolen Idee angefangen. Schau dich um – und klick mich an, wenn du einen Tipp brauchst.",
      en: "Welcome to the idea workshop! Every product in here started with a cool idea. Have a look around – and click me whenever you need a tip.",
    },
    spots: [
      {
        id: "interviews",
        vocab: "idea",
        title: { de: "Der Ideen-Generator", en: "The idea generator" },
        text: {
          de: "In vier Schritten von der Idee bis zum ersten Verkauf: Aus einem alten Wasserkocher wird eine Lampe.",
          en: "Four steps from the idea to the first sale: an old kettle becomes a lamp.",
        },
      },
      {
        id: "zerlegt",
        vocab: "parts",
        title: { de: "Der Zerlegt-Tisch", en: "The teardown table" },
        text: {
          de: "Ein Wasserkocher in seinen Einzelteilen. Er dient als Beispielobjekt, um dir zu zeigen, was man alles mit Kreativität erschaffen kann.",
          en: "A kettle in all its parts – an example of everything you can create with a bit of creativity.",
        },
      },
      {
        id: "prototypen",
        vocab: "prototype",
        title: { de: "Die Prototypen-Werkbank", en: "The prototype bench" },
        text: {
          de: "Karton, Klebeband, Schaumstoff, 3D-Druck: Es gibt tolle technische und nicht-technische Hilfsmittel, um Neues zu erschaffen. Probiere es aus!",
          en: "Cardboard, tape, foam, 3D printing: there are great technical and non-technical tools for creating something new. Give it a try!",
        },
      },
      {
        id: "pitch",
        vocab: "marketStall",
        title: { de: "Der Marktstand am Tor", en: "The market stall by the gate" },
        text: {
          de: "Der Marktstand ist ein lebhafter Ort, an dem Verkäufer den Einwohnern von Lengione ihre Produkte vorstellen.",
          en: "The market stall is a lively place where sellers present their products to the people of Lengione.",
        },
      },
    ],
    tasks: [
      {
        id: "befragen",
        operator: "entwickeln",
        spot: "interviews",
        title: { de: "Was fehlt uns im Alltag?", en: "What’s missing in everyday life?" },
        body: {
          de: "Denke darüber nach, was dir im Alltag fehlt und was dich stört. Überlege dir auf unserem Kreativ-Whiteboard, wie ein Produkt oder ein Service aussehen könnte, der uns als Gesellschaft hilft.",
          en: "Think about what you miss in everyday life and what bothers you. On our creative whiteboard, work out what a product or service that helps us as a society could look like.",
        },
        hint: {
          de: "Frage gerne Menschen in deinem Umkreis, was sie sich im Alltag wünschen würden. Die Kombination vieler Antworten führt häufig zu ganz tollen Ideen.",
          en: "Feel free to ask people around you what they would wish for in everyday life. Combining many answers often leads to great ideas.",
        },
      },
      {
        id: "ideen",
        operator: "analysieren",
        spot: "zerlegt",
        title: { de: "Zerlegen und neu denken", en: "Take apart, think anew" },
        body: {
          de: "Nimm dir einen Alltagsgegenstand und zerlege ihn schriftlich in alle Einzelteile. Überlege dir nun, wie man aus den Einzelteilen und den Ideen von eben etwas Neues konstruieren könnte.",
          en: "Take an everyday object and break it down into all its parts on paper. Now think about how you could build something new from those parts and your ideas from before.",
        },
        hint: {
          de: "Manchmal sind die unkonventionellsten Gedanken die besten, weil man gerade nicht an sie denkt.",
          en: "Sometimes the most unconventional thoughts are the best – precisely because nobody thinks of them.",
        },
      },
      {
        id: "iterieren",
        operator: "entwerfen",
        spot: "prototypen",
        title: { de: "Prototyp und Preis", en: "Prototype and price" },
        body: {
          de: "Skizziere mit KI einen ersten Prototypen. Überlege dir dazu einen Preis und an wen du das Produkt verkaufen möchtest.",
          en: "Sketch a first prototype with the help of AI. Decide on a price and on who you want to sell the product to.",
        },
        hint: {
          de: "Wenn dein Produkt einzigartig und gleichzeitig nützlich für viele ist, erhöht sich der Wert deines Produktes oder deines Service sofort.",
          en: "If your product is unique and useful to many people at the same time, the value of your product or service rises immediately.",
        },
      },
      {
        id: "pitchen",
        operator: "problemloesen",
        spot: "pitch",
        title: { de: "Der erste Verkauf", en: "The first sale" },
        body: {
          de: "Überlege dir eine Strategie, wie du dein Produkt an Leute am Marktstand draußen verkaufst. Dein Tutor fungiert als skeptischer Kunde. Überzeuge ihn von deiner Vision.",
          en: "Work out a strategy for selling your product to people at the market stall outside. Your tutor plays a sceptical customer. Win them over to your vision.",
        },
        hint: {
          de: "Überlege, was Menschen bewegt und wie du eine Geschichte erzählen könntest, in die du dein Produkt verpackst.",
          en: "Think about what moves people and how you could tell a story that wraps up your product.",
        },
      },
    ],
  },
];

export function roomById(id: RoomId): RoomInfo {
  return ROOMS.find((r) => r.id === id) ?? ROOMS[0];
}
