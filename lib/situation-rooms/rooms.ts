/**
 * Situation Rooms – Inhalte. Ein Situation Room verbindet räumliches und situatives Denken mit
 * einem Projekt, das der lernenden Person etwas bedeutet. Jeder Raum hat einen Auftrag mit vier
 * Aufgaben; jede Aufgabe gehört zu einem Objekt im Raum (`spot`) und trainiert eine der drei
 * Fähigkeiten, die Schule selten abfragt: adaptives Problemlösen, Kreativität, Abstraktion.
 * In jedem Raum wartet Lenguini, der Tiger, als Tutor: Er begrüßt, gibt zu jeder Aufgabe einen
 * Tipp (`hint`) und bewertet die Abgaben – erst danach lässt sich der Raum frei gestalten.
 *
 * Reine Daten ohne three.js: die Seite liest sie für die Raumwahl, die 3D-Engine (engine/)
 * platziert die Spots über dieselben IDs.
 */
import type { VocabKey } from "./vocab";

export type RoomId = "job" | "frieden" | "zukunft" | "bestseller" | "studio" | "business";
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
  /** Tipp von Lenguini */
  hint: L;
}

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
    id: "job",
    letter: "A",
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
    greeting: {
      de: "Schön, dass du da bist! Setz dich zu mir – wir finden heraus, was zu dir passt. Wenn du festhängst, klick mich an.",
      en: "Good to see you! Take a seat – let’s find out what suits you. If you get stuck, just click me.",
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
        skill: "abstrakt",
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
        skill: "abstrakt",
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
        skill: "kreativ",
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
        skill: "adaptiv",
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
    title: { de: "Politische Verhandlung", en: "Political negotiation" },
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
          de: "Die Landkarte von Lengione; schematisch sind die drei Projekte der Parteien eingezeichnet.",
          en: "The map of Lengione, with the three parties’ projects sketched in.",
        },
      },
      {
        id: "portraets",
        vocab: "poster",
        title: { de: "Die Wahlplakate von Tiger-, Leopard- und Löwen-Partei", en: "The election posters of the Tiger, Leopard and Lion parties" },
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
      {
        id: "interessen",
        skill: "abstrakt",
        spot: "karte",
        title: { de: "Interessen statt Positionen", en: "Interests, not positions" },
        body: {
          de: "Skizziere eine Interessenskarte: Wer ist beteiligt, was fordert jede Seite – und welches Interesse steckt hinter der Forderung?",
          en: "Sketch a map of interests: who is involved, what does each side demand – and which interest lies behind the demand?",
        },
        hint: {
          de: "Versuche, dich in die Lage der drei Parteien hineinzuversetzen, indem du die Vorteile und Chancen jedes Projekts notierst.",
          en: "Try to put yourself in the shoes of all three parties by noting the advantages and opportunities of each project.",
        },
      },
      {
        id: "perspektive",
        skill: "kreativ",
        spot: "portraets",
        title: { de: "Perspektivwechsel", en: "Switching perspectives" },
        body: {
          de: "Wähle die Position aus, die du am überzeugendsten findest. Schreibe eine kurze Rede, um die zwei anderen Parteien von deinem Projekt zu überzeugen.",
          en: "Choose the position you find most convincing. Write a short speech to win the other two parties over to your project.",
        },
        hint: {
          de: "Nutze zum Beginn deiner Rede sowie zum Abschluss die stärksten Argumente, die du hast.",
          en: "Open and close your speech with the strongest arguments you have.",
        },
      },
      {
        id: "klausel",
        skill: "kreativ",
        spot: "vertrag",
        title: { de: "Artikel 3", en: "Article 3" },
        body: {
          de: "Entwirf einen Vertragsentwurf, der die Wünsche jeder Partei berücksichtigt.",
          en: "Draft a treaty that takes every party’s wishes into account.",
        },
        hint: {
          de: "Überlege, wie die einzelnen Interessenvertreter kooperieren können, um gemeinsam von der Ideenvielfalt der Projekte zu profitieren.",
          en: "Think about how the different stakeholders can cooperate so that together they benefit from the variety of ideas in the projects.",
        },
      },
      {
        id: "runde",
        skill: "adaptiv",
        spot: "runde",
        title: { de: "Die Verhandlungsrunde", en: "The negotiation round" },
        body: {
          de: "Eine 10-minütige Verhandlung. Dein Tutor übernimmt die Positionen der Gegenseite. Du versuchst, deine Interessen durchzusetzen.",
          en: "A 10-minute negotiation. Your tutor takes on the positions of the other side. You try to push your interests through.",
        },
        hint: {
          de: "Protokolliere den Fortschritt, der aus dem Gespräch entstanden ist. Wie stehen die Parteien zueinander verglichen mit dem Verhandlungsstart?",
          en: "Keep minutes of the progress the talks have made. How do the parties stand towards each other compared with the start of the negotiation?",
        },
      },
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
        skill: "abstrakt",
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
        skill: "adaptiv",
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
        skill: "kreativ",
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
        skill: "kreativ",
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
    title: { de: "Der Bestseller", en: "The bestseller" },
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
        skill: "kreativ",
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
        skill: "abstrakt",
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
        skill: "kreativ",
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
        skill: "adaptiv",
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
    title: { de: "Der nächste Netflix-Hit", en: "The next Netflix hit" },
    place: { de: "Das Filmstudio", en: "The film studio" },
    teaser: {
      de: "Vom ersten Satz bis zur ersten Klappe am Set.",
      en: "From the first sentence to the first clap on set.",
    },
    brief: {
      de: "In der Studiohalle steht das Set deiner Serie: eine Wohnung bei Nacht. Kamera, Licht, Ton, Kostüme und Requisiten warten. Du entwickelst die Serie in der Zielsprache und schreibst das Skript für die erste Folge.",
      en: "In the sound stage stands the set of your series: an apartment at night. Camera, lights, sound, costumes and props are waiting. You develop the series in your target language and write the script for the first episode.",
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
          de: "Lenguinis Abenteuer in sechs Szenen: von der Schatzkarte in der Dachstube bis auf den Gipfel. Ganz rechts der Drehort: die Rocky Mountains.",
          en: "Lenguini’s adventure in six scenes: from the treasure map in the attic to the summit. On the far right the location: the Rocky Mountains.",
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
        skill: "abstrakt",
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
        skill: "kreativ",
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
        skill: "adaptiv",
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
        skill: "kreativ",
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
    title: { de: "Mein erstes Business", en: "My first business" },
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
          de: "In vier Schritten von der Idee bis zum ersten Verkauf: Lenguini macht aus einem alten Wasserkocher eine Lampe.",
          en: "Four steps from the idea to the first sale: Lenguini turns an old kettle into a lamp.",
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
        skill: "abstrakt",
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
        skill: "kreativ",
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
        skill: "adaptiv",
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
        skill: "kreativ",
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
