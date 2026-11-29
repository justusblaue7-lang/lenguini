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
        hint: {
          de: "Achte auf Verben, nicht auf Orte: Hast du erklärt, gebaut, organisiert, getröstet?",
          en: "Look at verbs, not places: were you explaining, building, organising, comforting?",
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
        hint: {
          de: "Markiere jedes Wort, das in allen drei Anzeigen vorkommt. Genau diese Wörter brauchst du im Gespräch.",
          en: "Mark every word that appears in all three ads. Those are exactly the words you’ll need in the interview.",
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
        hint: {
          de: "Eine Geschichte hat eine Wendung. Wo hast du etwas verändert – oder dich selbst?",
          en: "A story has a turn. Where did you change something – or yourself?",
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
        hint: {
          de: "Überrascht dich eine Frage, wiederhol sie in eigenen Worten. Das verschafft Zeit und zeigt, dass du zuhörst.",
          en: "When a question surprises you, repeat it in your own words. It buys time and shows you’re listening.",
        },
      },
    ],
  },
  {
    id: "frieden",
    letter: "B",
    title: { de: "Politische Verhandlung", en: "Political negotiation" },
    place: { de: "Der Salon", en: "The salon" },
    teaser: {
      de: "Zwei Städte, ein Fluss, ein Vertrag, den beide unterschreiben.",
      en: "Two towns, one river, a treaty both can sign.",
    },
    brief: {
      de: "Oberau will einen Staudamm, Unterau fürchtet um sein Wasser. Du leitest die politische Verhandlung in der Zielsprache – mit Interessen statt Positionen, fairen Regeln für beide Seiten und einem Vertrag, den beide unterschreiben. Auf Wunsch auch an einem echten historischen Konflikt.",
      en: "Highford wants a dam, Lowford fears for its water. You lead the political negotiation in your target language – with interests instead of positions, fair rules for both sides and a treaty both will sign. A real historical conflict works too.",
    },
    greeting: {
      de: "Willkommen im Salon. Heute Abend sitzen beide Bürgermeister zum ersten Mal am selben Tisch – und du führst das Gespräch. Ich helfe dir.",
      en: "Welcome to the salon. Tonight both mayors sit at the same table for the first time – and you lead the talks. I’ll help you.",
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
        id: "runde",
        vocab: "hourglass",
        title: { de: "Die Sanduhr am Kamin", en: "The hourglass by the fireplace" },
        text: {
          de: "Zehn Minuten pro Runde. Wenn sie halb abgelaufen ist, kommt eine Nachricht, die alles ändert.",
          en: "Ten minutes per round. When half the sand has run through, a message arrives that changes everything.",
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
          de: "Zeichne die Konfliktkarte: Wer ist beteiligt, was fordert jede Seite – und welches Interesse steckt hinter der Forderung?",
          en: "Draw the conflict map: who is involved, what does each side demand – and which interest lies behind the demand?",
        },
        hint: {
          de: "Frag bei jeder Forderung „Wozu?“. Oberau will den Damm – wozu? Strom? Arbeitsplätze? Schutz vor Hochwasser?",
          en: "Ask “What for?” about every demand. Highford wants the dam – what for? Power? Jobs? Protection from floods?",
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
        hint: {
          de: "Schreib in der Ich-Form und nimm die stärkste Sorge der anderen Seite ernst, nicht ihre schwächste.",
          en: "Write in the first person and take the other side’s strongest worry seriously, not its weakest.",
        },
      },
      {
        id: "klausel",
        skill: "kreativ",
        spot: "vertrag",
        title: { de: "Artikel 3", en: "Article 3" },
        body: {
          de: "Entwirf eine Klausel, die beide Kerninteressen schützt, ohne dass jemand das Gesicht verliert – mehr als nur Wasser gegen Geld.",
          en: "Draft a clause that protects both core interests without anyone losing face – more than just water for money.",
        },
        hint: {
          de: "Vergrößere den Kuchen: Strom aus dem Damm für Unterau, eine gemeinsame Kommission, Messstellen, eine Notfallregel für Dürresommer.",
          en: "Grow the pie: power from the dam for Lowford, a joint commission, measuring stations, an emergency rule for drought summers.",
        },
      },
      {
        id: "runde",
        skill: "adaptiv",
        spot: "runde",
        title: { de: "Die Verhandlungsrunde", en: "The negotiation round" },
        body: {
          de: "Zehn Minuten Verhandlung mit deinem Tutor, der beide Bürgermeister spielt. Mittendrin meldet die Wetterstation eine Dürre – du hältst das Gespräch zusammen.",
          en: "Ten minutes of negotiation with your tutor playing both mayors. Halfway through, the weather station reports a drought – you hold the talks together.",
        },
        hint: {
          de: "Steht eine Seite auf, fass zuerst zusammen, was beide schon erreicht haben – dann erst das Neue.",
          en: "If one side stands up, first sum up what both have already achieved – only then the new problem.",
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
      de: "Eine Stadt bauen, die funktioniert – mit Ideen, die es noch nicht gibt.",
      en: "Build a city that works – with ideas that don’t exist yet.",
    },
    brief: {
      de: "Hoch über der Stadt steht ein Modell der Stadt, wie sie heute ist: Kohle, Staus, kaum Grün. Baue in der Zielsprache eine Stadt, die funktioniert – und erfinde, was ihr noch fehlt.",
      en: "High above the city stands a model of the city as it is today: coal, traffic jams, hardly any green. In your target language, build a city that works – and invent what it is still missing.",
    },
    greeting: {
      de: "Willkommen im Zukunftslabor! Da unten liegt die Stadt von heute – hier auf dem Tisch baust du die von morgen. Fass ruhig alles an.",
      en: "Welcome to the future lab! Down there lies today’s city – here on the table you build tomorrow’s. Go ahead and touch everything.",
    },
    spots: [
      {
        id: "probleme",
        vocab: "glassBoard",
        title: { de: "Die Problemwand", en: "The problem wall" },
        text: {
          de: "Notizen von Menschen aus der Stadt: „Im Sommer kann ich nachts nicht schlafen.“ „Zwei Stunden Bus am Tag.“ „Ich kenne meine Nachbarn nicht.“",
          en: "Notes from people in the city: “In summer I can’t sleep at night.” “Two hours on the bus every day.” “I don’t know my neighbours.”",
        },
      },
      {
        id: "modell",
        vocab: "cityModel",
        title: { de: "Das Stadtmodell", en: "The city model" },
        text: {
          de: "Acht mal fünf Felder, ein Fluss, die Stadt von heute. Bausteine lassen sich verschieben, drehen und ersetzen – die Anzeigen zeigen sofort, ob die Stadt funktioniert.",
          en: "Eight by five squares, a river, today’s city. Pieces can be moved, turned and replaced – the gauges show at once whether the city works.",
        },
      },
      {
        id: "labor",
        vocab: "invention",
        title: { de: "Das Ideenlabor", en: "The idea lab" },
        text: {
          de: "Ein Sockel mit einem leuchtenden Fragezeichen. Hier steht, was es noch nicht gibt.",
          en: "A plinth with a glowing question mark. This is where what doesn’t exist yet will stand.",
        },
      },
      {
        id: "fernrohr",
        vocab: "telescope",
        title: { de: "Das Fernrohr", en: "The telescope" },
        text: {
          de: "Es zeigt auf die echte Stadt. Wer hindurchschaut, sieht das Jahr 2050 – wenn man es beschreiben kann.",
          en: "It points at the real city. Whoever looks through it sees the year 2050 – if they can describe it.",
        },
      },
    ],
    tasks: [
      {
        id: "muster",
        skill: "abstrakt",
        spot: "probleme",
        title: { de: "Was fehlt?", en: "What is missing?" },
        body: {
          de: "Sammle drei Probleme aus deiner eigenen Stadt und finde das gemeinsame Muster. Formuliere es in einem Satz in der Zielsprache.",
          en: "Collect three problems from your own town and find the common pattern. Put it into one sentence in your target language.",
        },
        hint: {
          de: "Hitze, Lärm und Einsamkeit klingen verschieden – haben aber oft eine Ursache: zu wenig Platz für Menschen, zu viel für Autos.",
          en: "Heat, noise and loneliness sound different – but often share a cause: too little space for people, too much for cars.",
        },
      },
      {
        id: "stadt",
        skill: "adaptiv",
        spot: "modell",
        title: { de: "Die Stadt, die funktioniert", en: "The city that works" },
        body: {
          de: "Baue im Modell eine Stadt, in der alle sechs Anzeigen grün sind. Dann ruft dein Tutor die Hitzewelle aus – baue um, bis die Stadt sie übersteht.",
          en: "Build a city in the model where all six gauges turn green. Then your tutor declares a heatwave – rebuild until the city survives it.",
        },
        hint: {
          de: "Fang mit der Energie an: erst die Kohle ersetzen, dann bauen. Danach Tram zu den Wohnungen, Grün daneben, Schule und Klinik in die Mitte.",
          en: "Start with energy: replace the coal first, then build. After that, trams to the homes, green next to them, school and clinic in the middle.",
        },
      },
      {
        id: "erfindung",
        skill: "kreativ",
        spot: "labor",
        title: { de: "Die Erfindung", en: "The invention" },
        body: {
          de: "Erfinde etwas, das es noch nicht gibt und ein Problem deiner Stadt löst. Gib ihm einen Namen, stell es ins Modell und erkläre in fünf Sätzen, wie es funktioniert.",
          en: "Invent something that doesn’t exist yet and solves a problem in your town. Name it, place it in the model and explain in five sentences how it works.",
        },
        hint: {
          de: "Verbinde zwei Dinge, die nicht zusammengehören: Bushaltestelle + Gewächshaus. Dach + Wasserspeicher. So entsteht Neues.",
          en: "Combine two things that don’t belong together: bus stop + greenhouse. Roof + water tank. That’s where new things come from.",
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
      de: "Eine Geschichte, aus der man nicht mehr auftauchen will.",
      en: "A story you never want to surface from.",
    },
    brief: {
      de: "Unter dem Dach, bei Mondlicht und Ofenwärme, schreibst du in der Zielsprache die ersten Seiten deines Romans. Im Raum liegen Fundstücke, die Geschichten anstoßen: ein versiegelter Brief, eine verschlossene Truhe, ein Fenster in die Nacht, eine Schachtel voller Ideenkarten.",
      en: "Under the roof, by moonlight and the warmth of the stove, you write the first pages of your novel in your target language. Around the room lie finds that spark stories: a sealed letter, a locked chest, a window into the night, a box full of idea cards.",
    },
    greeting: {
      de: "Psst – komm herein. Hier oben hat schon manche Geschichte angefangen. Schau dich um: Jedes Ding hier will erzählt werden.",
      en: "Psst – come in. Many a story has started up here. Look around: everything in this room wants to be told.",
    },
    spots: [
      {
        id: "brief",
        vocab: "letter",
        title: { de: "Der versiegelte Brief", en: "The sealed letter" },
        text: {
          de: "Auf dem Schreibtisch, neben Feder und Tintenfass. Adressiert „An die Person, die als Nächstes hier schreibt“. Das Siegel ist noch ganz.",
          en: "On the desk, next to quill and inkwell. Addressed “To whoever writes here next”. The seal is still intact.",
        },
      },
      {
        id: "truhe",
        vocab: "chest",
        title: { de: "Die verschlossene Truhe", en: "The locked chest" },
        text: {
          de: "Eisenbeschläge, ein Schloss, kein Schlüssel. In den Deckel geritzt: drei Buchstaben und eine Jahreszahl.",
          en: "Iron fittings, a lock, no key. Carved into the lid: three letters and a year.",
        },
      },
      {
        id: "fenster",
        vocab: "roundWindow",
        title: { de: "Das runde Fenster", en: "The round window" },
        text: {
          de: "Mondlicht fällt durch das Maßwerk und zeichnet ein Muster auf den Boden. Draußen: Dächer, Nebel, ein einziges erleuchtetes Fenster gegenüber.",
          en: "Moonlight falls through the tracery and draws a pattern on the floor. Outside: rooftops, fog, a single lit window across the street.",
        },
      },
      {
        id: "karten",
        vocab: "ideaCards",
        title: { de: "Die Schachtel der Ideenkarten", en: "The box of idea cards" },
        text: {
          de: "Auf jeder Karte steht eine Wendung: „Es klopft.“ „Das Licht geht aus.“ „Der Brief ist gefälscht.“ Die oberste Karte liegt verdeckt.",
          en: "Each card holds a twist: “A knock at the door.” “The light goes out.” “The letter is forged.” The top card lies face down.",
        },
      },
    ],
    tasks: [
      {
        id: "ersterSatz",
        skill: "kreativ",
        spot: "brief",
        title: { de: "Der erste Satz", en: "The first line" },
        body: {
          de: "Öffne den Brief: Schreibe die erste Seite deines Romans in der Zielsprache – mit einem ersten Satz, der niemanden mehr loslässt.",
          en: "Open the letter: write the first page of your novel in your target language – with a first line that won’t let anyone go.",
        },
        hint: {
          de: "Fang mitten in einer Handlung an oder mit einem Widerspruch. Erklärungen dürfen warten.",
          en: "Start in the middle of an action or with a contradiction. Explanations can wait.",
        },
      },
      {
        id: "spuren",
        skill: "abstrakt",
        spot: "truhe",
        title: { de: "Spuren legen", en: "Planting clues" },
        body: {
          de: "Was liegt in der Truhe? Plane dein Geheimnis rückwärts: Lege drei Hinweise fest, die erst am Ende Sinn ergeben, und verteile sie über die Geschichte.",
          en: "What is in the chest? Plan your mystery backwards: decide on three clues that only make sense at the end and spread them through the story.",
        },
        hint: {
          de: "Ein guter Hinweis liegt offen da, wirkt aber nebensächlich – wie ein Detail der Einrichtung.",
          en: "A good clue lies in plain sight but seems unimportant – like a detail of the furniture.",
        },
      },
      {
        id: "sinne",
        skill: "kreativ",
        spot: "fenster",
        title: { de: "Mit allen Sinnen", en: "With all five senses" },
        body: {
          de: "Beschreibe den Blick aus diesem Fenster in einer Nacht deiner Geschichte – mit allen fünf Sinnen, sodass man glaubt, selbst hier zu stehen.",
          en: "Describe the view from this window on one night of your story – with all five senses, so readers believe they are standing here.",
        },
        hint: {
          de: "Riechen und Tasten wirken am stärksten, weil man sie selten liest: kalte Scheibe, Rauch vom Ofen, Staub auf dem Sims.",
          en: "Smell and touch work best because readers rarely meet them: cold glass, smoke from the stove, dust on the sill.",
        },
      },
      {
        id: "wendung",
        skill: "adaptiv",
        spot: "karten",
        title: { de: "Die Wendung", en: "The twist" },
        body: {
          de: "Dein Tutor zieht eine Ideenkarte. Baue die Szene so um, dass die Wendung überrascht – und im Rückblick unvermeidlich wirkt.",
          en: "Your tutor draws an idea card. Rebuild the scene so the twist surprises – and in hindsight feels inevitable.",
        },
        hint: {
          de: "Lies deine Szene nach der Karte noch einmal von vorn: Wo passt ein Satz, der die Wendung vorbereitet?",
          en: "Reread your scene from the start after the card: where does one sentence fit that prepares the twist?",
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
      de: "In der Studiohalle steht das Set deiner Serie: eine Wohnung bei Nacht, daneben eine Dolmetscherkabine. Kamera, Licht, Ton, Kostüme und Requisiten warten. Du entwickelst die Serie in der Zielsprache und drehst die erste Szene. Im Beispiel: Eine Dolmetscherin hört beim Gipfeltreffen ein Gespräch, das sie nie hätte verstehen dürfen.",
      en: "In the sound stage stands the set of your series: an apartment at night, next to it an interpreter’s booth. Camera, lights, sound, costumes and props are waiting. You develop the series in your target language and shoot the first scene. In the example: an interpreter at a summit overhears a conversation she was never meant to understand.",
    },
    greeting: {
      de: "Ruhe bitte – willkommen am Set! Kamera, Licht und Requisiten sind bereit. Fehlt nur noch deine Geschichte. Ich sitze im Regiestuhl, falls du einen Tipp brauchst.",
      en: "Quiet on set – welcome! Camera, lights and props are ready. All that’s missing is your story. I’m in the director’s chair if you need a tip.",
    },
    spots: [
      {
        id: "drehbuch",
        vocab: "script",
        title: { de: "Das Drehbuch am Regietisch", en: "The script at the director’s table" },
        text: {
          de: "Pilotfolge, Fassung 1. Auf dem Deckblatt steht nur eine Zeile, mit Bleistift umkreist: die Logline. Daneben die Klappe für Szene 1, Take 1.",
          en: "Pilot episode, draft 1. The title page holds a single line, circled in pencil: the logline. Next to it the clapperboard for scene 1, take 1.",
        },
      },
      {
        id: "kostuem",
        vocab: "costume",
        title: { de: "Kostüm und Maske", en: "Costume and make-up" },
        text: {
          de: "Am Kleiderständer hängen drei Kostüme für dieselbe Figur, am Spiegel steckt ein Foto mit der Frage: „Wer ist sie, wenn niemand zuhört?“",
          en: "Three costumes for the same character hang on the rail; tucked into the mirror is a photo with the question: “Who is she when nobody is listening?”",
        },
      },
      {
        id: "storyboard",
        vocab: "storyboard",
        title: { de: "Die Storyboard-Wand", en: "The storyboard wall" },
        text: {
          de: "Sechs leere Bildfelder für die Schlüsselszene, darunter Notizen zu Einstellung und Ton. Ganz rechts ein Zettel vom Aufnahmeleiter: „Drehort Hotel? Noch nicht bestätigt.“",
          en: "Six empty frames for the key scene, with notes on shot size and sound below. On the far right a note from the assistant director: “Hotel location? Not confirmed yet.”",
        },
      },
      {
        id: "kamera",
        vocab: "camera",
        title: { de: "Die Kamera auf dem Dolly", en: "The camera on the dolly" },
        text: {
          de: "Die Kamera steht auf Schienen vor dem Set, das Licht ist eingerichtet, die Markierungen kleben am Boden. Es fehlt nur noch: „Und … bitte!“",
          en: "The camera sits on rails in front of the set, the lights are rigged, the marks are taped to the floor. All that’s missing: “And … action!”",
        },
      },
    ],
    tasks: [
      {
        id: "logline",
        skill: "abstrakt",
        spot: "drehbuch",
        title: { de: "Die Logline", en: "The logline" },
        body: {
          de: "Deine Serie in einem Satz in der Zielsprache: Wer will was, was steht im Weg, was steht auf dem Spiel? Schreibe drei Fassungen und wähle die stärkste.",
          en: "Your series in one sentence in your target language: who wants what, what stands in the way, what is at stake? Write three versions and pick the strongest.",
        },
        hint: {
          de: "Streiche jedes Wort, das keine Figur, kein Ziel und kein Hindernis ist. Was übrig bleibt, ist deine Logline.",
          en: "Cut every word that isn’t a character, a goal or an obstacle. What remains is your logline.",
        },
      },
      {
        id: "figur",
        skill: "kreativ",
        spot: "kostuem",
        title: { de: "Die Hauptfigur", en: "The protagonist" },
        body: {
          de: "Was will sie, was braucht sie wirklich? Wähle ihr Kostüm und drei Requisiten, die das zeigen, ohne es auszusprechen – und schreibe eine kurze Szene, in der beides kollidiert.",
          en: "What does she want, what does she really need? Choose her costume and three props that show it without saying it – and write a short scene in which both collide.",
        },
        hint: {
          de: "Zeigen statt sagen: Eine Figur, die nie zu spät kommt, trägt vielleicht zwei Uhren. Lass die Requisiten erzählen.",
          en: "Show, don’t tell: a character who is never late might wear two watches. Let the props do the talking.",
        },
      },
      {
        id: "drehplan",
        skill: "adaptiv",
        spot: "storyboard",
        title: { de: "Storyboard und Drehplan", en: "Storyboard and shooting plan" },
        body: {
          de: "Löse die Schlüsselszene in sechs Einstellungen auf: Bildausschnitt, Kamerabewegung, Ton. Dann fällt der Drehort Hotel aus – erzähle die Szene mit dem, was im Studio steht, neu.",
          en: "Break the key scene into six shots: framing, camera movement, sound. Then the hotel location falls through – retell the scene with what’s in the studio.",
        },
        hint: {
          de: "Frag dich bei jeder Einstellung: Was soll das Publikum in diesem Moment wissen, was die Figur noch nicht weiß?",
          en: "For each shot ask: what should the audience know in this moment that the character doesn’t know yet?",
        },
      },
      {
        id: "klappe",
        skill: "kreativ",
        spot: "kamera",
        title: { de: "Szene 1, Take 1", en: "Scene 1, take 1" },
        body: {
          de: "Dreh die erste Szene in der Zielsprache: 90 Sekunden, zwei Figuren, ein Geheimnis. Danach gibt dein Tutor eine Regieanweisung – und du spielst Take 2.",
          en: "Shoot the first scene in your target language: 90 seconds, two characters, one secret. Then your tutor gives a director’s note – and you play take 2.",
        },
        hint: {
          de: "Die stärksten Sätze sagen das Gegenteil von dem, was die Figur meint. Schreib den Subtext an den Rand.",
          en: "The strongest lines say the opposite of what the character means. Write the subtext in the margin.",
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
      de: "Ein neues Produkt erfinden – vom Ärgernis im Alltag bis zum ersten Verkauf.",
      en: "Invent a new product – from an everyday annoyance to the first sale.",
    },
    brief: {
      de: "Erfinde in der Zielsprache ein neues Produkt und gründe damit dein erstes kleines Business. Die Werkstatt im Hinterhof ist voller Anstöße: eine Wand voller Ärgernisse, ein zerlegtes Alltagsgerät, Materialproben, Prototypen aus Karton – und ein Marktstand am Tor, an dem du zum ersten Mal verkaufst.",
      en: "Invent a new product in your target language and found your first small business with it. The backyard workshop is full of prompts: a wall of annoyances, a household appliance taken apart, material samples, cardboard prototypes – and a market stall by the gate where you make your first sale.",
    },
    greeting: {
      de: "Willkommen in der Ideenwerkstatt! Jedes Produkt hier hat mit einer Frage angefangen: Was nervt? Schau dich um – und klick mich an, wenn du einen Tipp brauchst.",
      en: "Welcome to the idea workshop! Every product in here started with one question: what bugs you? Have a look around – and click me whenever you need a tip.",
    },
    spots: [
      {
        id: "interviews",
        vocab: "stickyNote",
        title: { de: "Die Ärgernis-Wand", en: "The annoyance wall" },
        text: {
          de: "Fotos und Zitate aus dem Hof: Kabelsalat, die auslaufende Brotdose, das schon wieder geklaute Fahrradlicht. Rote Fäden verbinden, was zusammengehört, orange Punkte zeigen, was am meisten nervt.",
          en: "Photos and quotes from the yard: cable chaos, the leaking lunchbox, the bike light stolen yet again. Red threads link what belongs together, orange dots show what bugs people most.",
        },
      },
      {
        id: "zerlegt",
        vocab: "parts",
        title: { de: "Der Zerlegt-Tisch", en: "The teardown table" },
        text: {
          de: "Ein Wasserkocher in seinen Einzelteilen, sauber nebeneinander auf der Schneidematte. Daneben der Was-wäre-wenn-Würfel: kleiner? ohne Strom? für Kinder? zum Teilen? zum Mieten? aus Abfall?",
          en: "A kettle in all its parts, laid out neatly on the cutting mat. Next to it the what-if dice: smaller? no power? for kids? to share? to rent? from waste?",
        },
      },
      {
        id: "prototypen",
        vocab: "prototype",
        title: { de: "Die Prototypen-Werkbank", en: "The prototype bench" },
        text: {
          de: "Karton, Klebeband, Schaumstoff, 3D-Druck: Vier Versionen einer Trinkflasche stehen nebeneinander, jede ändert genau eine Sache. Das Preisschild trägt noch ein Fragezeichen.",
          en: "Cardboard, tape, foam, 3D print: four versions of a water bottle stand side by side, each changing exactly one thing. The price tag still shows a question mark.",
        },
      },
      {
        id: "pitch",
        vocab: "marketStall",
        title: { de: "Der Marktstand am Tor", en: "The market stall by the gate" },
        text: {
          de: "Ein Stand aus Obstkisten unter einer gestreiften Markise, eine Kreidetafel, eine Geldkassette mit 0 € darin. Hier verkaufst du zum ersten Mal – an echte Leute aus dem Hof.",
          en: "A stall made of fruit crates under a striped awning, a chalkboard, a cash box with €0 inside. This is where you sell for the first time – to real people from the yard.",
        },
      },
    ],
    tasks: [
      {
        id: "befragen",
        skill: "abstrakt",
        spot: "interviews",
        title: { de: "Was nervt?", en: "What bugs you?" },
        body: {
          de: "Befrage drei Menschen in der Zielsprache nach einem Ärgernis aus ihrem Alltag. Halte wörtliche Zitate fest und finde das Muster dahinter: Welches Problem steckt in allen drei Geschichten?",
          en: "Interview three people in your target language about an annoyance in their daily life. Record verbatim quotes and find the pattern behind them: which problem hides in all three stories?",
        },
        hint: {
          de: "Frag nach dem letzten Mal, nicht nach Meinungen: „Wann ist dir das zuletzt passiert?“ bringt mehr als „Würdest du das kaufen?“",
          en: "Ask about the last time, not for opinions: “When did this last happen to you?” beats “Would you buy this?”",
        },
      },
      {
        id: "ideen",
        skill: "kreativ",
        spot: "zerlegt",
        title: { de: "Zehn Ideen in zehn Minuten", en: "Ten ideas in ten minutes" },
        body: {
          de: "Nimm ein Alltagsding auseinander – im Kopf oder wirklich. Würfle für jedes Teil eine Frage („Was wäre, wenn es kleiner wäre?“) und notiere zehn Produktideen in der Zielsprache. Wähle die eine, die ein Ärgernis von der Wand löst.",
          en: "Take an everyday object apart – in your head or for real. Roll a question for each part (“What if it were smaller?”) and write down ten product ideas in your target language. Pick the one that solves an annoyance from the wall.",
        },
        hint: {
          de: "Erst sammeln, dann bewerten: Die dritte Idee ist selten die beste, die achte oft schon. Ungewöhnliche Kombinationen sind erlaubt – Wasserkocher plus Pflanze?",
          en: "Collect first, judge later: the third idea is rarely the best, the eighth often is. Odd combinations are allowed – kettle plus plant?",
        },
      },
      {
        id: "iterieren",
        skill: "adaptiv",
        spot: "prototypen",
        title: { de: "Prototyp und Preis", en: "Prototype and price" },
        body: {
          de: "Baue oder skizziere drei Versionen deiner Idee und lege einen Preis fest. Dann verdoppelt dein Lieferant die Kosten – passe Produkt oder Preis an und begründe es.",
          en: "Build or sketch three versions of your idea and set a price. Then your supplier doubles the cost – adapt product or price and justify it.",
        },
        hint: {
          de: "Bei steigenden Kosten gibt es mehr als zwei Wege: Preis rauf, anderes Material, kleinere Auflage, Abo, Pfand … Schreib alle auf, bevor du wählst.",
          en: "When costs rise there are more than two ways out: raise the price, change the material, a smaller batch, a subscription, a deposit … List them all before you choose.",
        },
      },
      {
        id: "pitchen",
        skill: "kreativ",
        spot: "pitch",
        title: { de: "Der erste Verkauf", en: "The first sale" },
        body: {
          de: "Verkaufe dein Produkt am Stand – 90 Sekunden in der Zielsprache: Problem, Lösung, Preis. Dein Tutor spielt eine skeptische Kundin und stellt zwei Fragen; überzeuge sie.",
          en: "Sell your product at the stall – 90 seconds in your target language: problem, solution, price. Your tutor plays a sceptical customer and asks two questions; win her over.",
        },
        hint: {
          de: "Fang mit einer Szene an, nicht mit dem Produkt: „Kennst du das, wenn …?“ Und nenn den Preis ruhig und ohne Entschuldigung.",
          en: "Open with a scene, not with the product: “You know when …?” And state the price calmly, without apologising.",
        },
      },
    ],
  },
];

export function roomById(id: RoomId): RoomInfo {
  return ROOMS.find((r) => r.id === id) ?? ROOMS[0];
}
