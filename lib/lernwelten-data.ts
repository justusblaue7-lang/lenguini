// Zentrale Inhaltsbasis für die vier Lenguini-Lernwelten.
//
// Bewusst als reine Daten gehalten (keine Tailwind-Klassen hier drin) –
// Farben werden von den Komponenten über Inline-Styles angewendet, damit
// die Darstellung unabhängig von der Tailwind-Content-Konfiguration
// zuverlässig funktioniert.
//
// Alle Fließtext-Felder nutzen Template-Strings (Backticks), damit
// Anführungszeichen und Apostrophe (z. B. im Französischen) niemals mit
// der String-Begrenzung kollidieren.
//
// Region.lat / Region.lng sind echte Weltkoordinaten (WGS84), verifiziert
// gegen Google Places. Für "Provence" und "Elsass" – keine Einzelstädte,
// sondern Landstriche – wurde je ein repräsentativer Ort gewählt:
// Provence → Aix-en-Provence, Elsass → Straßburg.
//
// Region.panorama verweist auf ein Bild unter /public/panorama/. Bewusst
// hier und nicht als Index-Lookup in der Komponente: die generierten IDs
// ("de-region-0") verschieben sich beim Umsortieren, ein Feld am Objekt
// nicht. TypeScript erzwingt zusätzlich, dass keine Region vergessen wird.
// Erwartetes Format: 24:9, mind. ~1800px breit, JPEG. Die rechte untere
// Bildhälfte sollte ruhig sein – dort steht Lenguini.

export type LangKey = "de" | "en" | "es" | "fr";

export interface LanguageMeta {
  key: LangKey;
  slug: string;
  name: string;
  nativeName: string;
  subtitle: string;
  heroKicker: string;
  heroImage: string;
  accent: { from: string; via: string; to: string };
}

export interface Region {
  id: string;
  name: string;
  teaser: string;
  detail: string;
  lat: number;
  lng: number;
  /** Panorama unter /public/panorama/, Seitenverhältnis 24:9. */
  panorama: string;
}

export interface Idiom {
  id: string;
  phrase: string;
  literal: string;
  meaning: string;
}

export interface HolidayEvent {
  id: string;
  month: string;
  name: string;
  description: string;
}

export type GrammarRole = "subject" | "verb" | "object" | "connector" | "modifier";

export interface BreakdownToken {
  text: string;
  role: GrammarRole;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export type CEFRBand = "A1–A2" | "B1" | "B2–C1";

export interface GrammarChapter {
  id: string;
  level: CEFRBand;
  title: string;
  intro: string;
  compareLabelA: string;
  compareExampleA: string;
  compareLabelB: string;
  compareExampleB: string;
  breakdownLabel: string;
  breakdown: BreakdownToken[];
  quiz: QuizQuestion[];
}

export interface VocabCard {
  id: string;
  front: string;
  back: string;
  example: string;
}

export interface VocabSet {
  id: string;
  title: string;
  cards: VocabCard[];
  quiz: QuizQuestion[];
}

export interface LernweltContent {
  meta: LanguageMeta;
  regions: Region[];
  idioms: Idiom[];
  holidays: HolidayEvent[];
  grammar: GrammarChapter[];
  vocab: VocabSet[];
  companionTips: string[];
}

function withIds<T>(prefix: string, items: Array<Omit<T, "id">>): T[] {
  return items.map((item, index) => ({ ...item, id: `${prefix}-${index}` })) as T[];
}

function quiz(prefix: string, items: Omit<QuizQuestion, "id">[]): QuizQuestion[] {
  return items.map((item, index) => ({ ...item, id: `${prefix}-q${index}` }));
}

// ---------------------------------------------------------------------------
// DEUTSCH
// ---------------------------------------------------------------------------

const deutsch: LernweltContent = {
  meta: {
    key: "de",
    slug: "deutsch",
    name: "Deutsch",
    nativeName: "Deutsch",
    subtitle: "Präzision. Ausdruck. Verstehen.",
    heroKicker: "Lernwelt Deutsch",
    heroImage: "/germany-bubble1.png",
    accent: { from: "#111111", via: "#D22130", to: "#FFCE00" },
  },
  regions: withIds<Region>("de-region", [
    {
      name: "Berlin",
      teaser: `Hauptstadt zwischen Geschichte und Aufbruch.`,
      detail: `Berlin verbindet geteilte Geschichte mit einer der lebendigsten Kunst- und Gründerszenen Europas – ideal, um Umgangssprache und Alltagsdeutsch hautnah zu erleben.`,
      lat: 52.5200066,
      lng: 13.404954,
      panorama: "/panorama/berlin.jpg",
    },
    {
      name: "Bayern (München)",
      teaser: `Tradition, Dialekt und Wiesn-Kultur.`,
      detail: `In Bayern hört man neben Hochdeutsch oft bairische Dialektfärbung – ein guter Ort, um zu erleben, wie unterschiedlich gesprochenes Deutsch klingen kann.`,
      lat: 48.1351253,
      lng: 11.5819806,
      panorama: "/panorama/muenchen.jpg",
    },
    {
      name: "Hamburg",
      teaser: `Hafenstadt mit norddeutscher Klarheit.`,
      detail: `Der norddeutsche Sprachstil gilt vielen als besonders klar und nah am Hochdeutschen – oft die erste Anlaufstelle für Lernende, die "reines" Deutsch hören möchten.`,
      lat: 53.5488282,
      lng: 9.9871703,
      panorama: "/panorama/hamburg.jpg",
    },
    {
      name: "Köln",
      teaser: `Rheinischer Frohsinn und eigener Klang.`,
      detail: `Der kölsche Humor und die rheinische Offenheit prägen einen warmen, direkten Umgangston, der sich deutlich vom Norden unterscheidet.`,
      lat: 50.937531,
      lng: 6.9602786,
      panorama: "/panorama/koeln.jpg",
    },
  ]),
  idioms: withIds<Idiom>("de-idiom", [
    {
      phrase: `Ich verstehe nur Bahnhof.`,
      literal: `Das Gehirn schaltet auf "Bahnhof" – mehr kommt nicht an.`,
      meaning: `Ich verstehe überhaupt nichts.`,
    },
    {
      phrase: `Die Katze im Sack kaufen.`,
      literal: `Man kauft, ohne vorher in den Sack zu schauen.`,
      meaning: `Etwas ungeprüft kaufen oder entscheiden.`,
    },
    {
      phrase: `Da liegt der Hund begraben.`,
      literal: `Genau an dieser Stelle liegt das eigentliche Problem.`,
      meaning: `Das ist der wahre Grund oder Kern der Sache.`,
    },
    {
      phrase: `Tomaten auf den Augen haben.`,
      literal: `Als würden zwei Tomaten die Sicht versperren.`,
      meaning: `Etwas Offensichtliches nicht bemerken.`,
    },
  ]),
  holidays: withIds<HolidayEvent>("de-holiday", [
    { month: "Sep/Okt", name: "Oktoberfest", description: `Das größte Volksfest der Welt in München – Tradition, Trachten und bayerische Geselligkeit.` },
    { month: "3. Okt", name: "Tag der Deutschen Einheit", description: `Nationalfeiertag zur Erinnerung an die Wiedervereinigung 1990.` },
    { month: "Feb/März", name: "Karneval & Fasching", description: `Rheinischer Karneval und süddeutscher Fasching – Kostüme, Umzüge und viel Humor.` },
    { month: "Nov/Dez", name: "Weihnachtsmärkte", description: `Glühwein, Kunsthandwerk und Lichterglanz prägen deutsche Innenstädte im Advent.` },
  ]),
  grammar: [
    {
      id: "de-g1",
      level: "A1–A2",
      title: "Artikel & Genus",
      intro: `Jedes deutsche Nomen hat ein grammatisches Geschlecht: der, die oder das. Es gibt Endungsmuster, die beim Lernen helfen, auch wenn es Ausnahmen gibt.`,
      compareLabelA: `Endung -ung, -heit, -keit → die`,
      compareExampleA: `die Zeitung, die Freiheit, die Möglichkeit`,
      compareLabelB: `Endung -chen, -lein → das`,
      compareExampleB: `das Mädchen, das Brötchen, das Fräulein`,
      breakdownLabel: `Beispiel: Artikel im Satz`,
      breakdown: [
        { text: "Der Mann", role: "subject" },
        { text: "liest", role: "verb" },
        { text: "die Zeitung", role: "object" },
        { text: "im Café", role: "modifier" },
      ],
      quiz: quiz("de-g1", [
        { question: `Welcher Artikel passt zu "Freundschaft"?`, options: ["der", "die", "das"], correctIndex: 1 },
        { question: `Welcher Artikel passt zu "Mädchen"?`, options: ["der", "die", "das"], correctIndex: 2 },
      ]),
    },
    {
      id: "de-g2",
      level: "B1",
      title: "Nebensätze & Wortstellung",
      intro: `In deutschen Nebensätzen (z. B. nach weil, dass, wenn, obwohl) wandert das konjugierte Verb ans Ende des Satzes.`,
      compareLabelA: `Hauptsatz`,
      compareExampleA: `Ich bleibe heute zu Hause.`,
      compareLabelB: `Nebensatz mit "weil"`,
      compareExampleB: `…, weil ich heute zu Hause bleibe.`,
      breakdownLabel: `Beispiel: Verb wandert ans Satzende`,
      breakdown: [
        { text: "…, weil", role: "connector" },
        { text: "ich", role: "subject" },
        { text: "heute", role: "modifier" },
        { text: "zu Hause", role: "modifier" },
        { text: "bleibe", role: "verb" },
      ],
      quiz: quiz("de-g2", [
        {
          question: `Wohin wandert das Verb im Nebensatz mit "dass"?`,
          options: ["An den Anfang", "An die zweite Position", "Ans Ende des Satzes"],
          correctIndex: 2,
        },
        {
          question: `Welcher Satz ist richtig?`,
          options: ["…, weil ich bin müde.", "…, weil ich müde bin.", "…, weil bin ich müde."],
          correctIndex: 1,
        },
      ]),
    },
    {
      id: "de-g3",
      level: "B2–C1",
      title: "Konjunktiv II",
      intro: `Der Konjunktiv II drückt Wünsche, Höflichkeit und irreale Situationen aus – oft gebildet mit würde + Infinitiv oder Formen wie hätte, wäre.`,
      compareLabelA: `Realität`,
      compareExampleA: `Ich bleibe nicht länger in Spanien.`,
      compareLabelB: `Irrealer Wunsch (Vergangenheit)`,
      compareExampleB: `Ich hätte gerne länger in Spanien geblieben.`,
      breakdownLabel: `Beispiel: unerfüllter Wunsch`,
      breakdown: [
        { text: "Ich", role: "subject" },
        { text: "hätte", role: "verb" },
        { text: "gerne", role: "modifier" },
        { text: "länger", role: "modifier" },
        { text: "in Spanien", role: "modifier" },
        { text: "geblieben", role: "verb" },
      ],
      quiz: quiz("de-g3", [
        {
          question: `Welche Form drückt einen unerfüllten Wunsch aus?`,
          options: ["Ich bleibe.", "Ich blieb.", "Ich wäre geblieben."],
          correctIndex: 2,
        },
        { question: `"Ich ___ gerne mehr Zeit gehabt."`, options: ["hätte", "habe", "hatte"], correctIndex: 0 },
      ]),
    },
  ],
  vocab: [
    {
      id: "de-v-alltag",
      title: "Alltag",
      cards: withIds<VocabCard>("de-v-alltag", [
        { front: "die Verabredung", back: `eine vereinbarte Zeit, um sich mit jemandem zu treffen`, example: `Ich habe heute eine Verabredung mit einer Freundin.` },
        { front: "gemütlich", back: `angenehm entspannt und behaglich`, example: `Das Café hat eine gemütliche Atmosphäre.` },
        { front: "die Besorgung", back: `eine kleine Erledigung, z. B. Einkaufen`, example: `Ich muss noch ein paar Besorgungen machen.` },
        { front: "aufgeregt", back: `nervös oder gespannt vor einem Ereignis`, example: `Vor dem Vorstellungsgespräch war sie sehr aufgeregt.` },
        { front: "die Ausrede", back: `ein (oft unehrlicher) Grund, etwas nicht zu tun`, example: `Er hatte wieder eine Ausrede fürs Zuspätkommen.` },
        { front: "selbstverständlich", back: `ganz natürlich, ohne dass man fragen muss`, example: `Natürlich helfe ich dir, das ist doch selbstverständlich.` },
        { front: "die Gelegenheit", back: `ein günstiger Moment oder eine Chance`, example: `Das war die perfekte Gelegenheit, um zu fragen.` },
        { front: "erledigen", back: `eine Aufgabe abschließen`, example: `Ich muss noch etwas Wichtiges erledigen.` },
      ]),
      quiz: quiz("de-v-alltag", [
        { question: `Was bedeutet "die Besorgung"?`, options: ["Ein Streit", "Eine kleine Erledigung", "Eine Feier"], correctIndex: 1 },
        { question: `"Er hatte wieder eine ___ fürs Zuspätkommen."`, options: ["Ausrede", "Gelegenheit", "Verabredung"], correctIndex: 0 },
      ]),
    },
    {
      id: "de-v-reisen",
      title: "Reisen",
      cards: withIds<VocabCard>("de-v-reisen", [
        { front: "die Verspätung", back: `ein späteres Eintreffen als geplant`, example: `Der Zug hatte zwanzig Minuten Verspätung.` },
        { front: "die Unterkunft", back: `ein Ort zum Übernachten`, example: `Wir haben eine gemütliche Unterkunft gebucht.` },
        { front: "umsteigen", back: `während der Reise das Verkehrsmittel wechseln`, example: `In München müssen wir umsteigen.` },
        { front: "die Sehenswürdigkeit", back: `ein Ort, den man wegen seiner Besonderheit besucht`, example: `Der Kölner Dom ist eine bekannte Sehenswürdigkeit.` },
        { front: "buchen", back: `etwas im Voraus reservieren`, example: `Wir haben die Zugtickets online gebucht.` },
        { front: "die Gepäckaufbewahrung", back: `ein Ort, an dem man Gepäck vorübergehend lässt`, example: `Am Bahnhof gibt es eine Gepäckaufbewahrung.` },
        { front: "der Anschluss", back: `eine Verbindung zwischen zwei Verkehrsmitteln`, example: `Wir haben unseren Anschluss knapp verpasst.` },
        { front: "unterwegs", back: `während einer Reise oder Fahrt`, example: `Wir waren den ganzen Tag unterwegs.` },
      ]),
      quiz: quiz("de-v-reisen", [
        { question: `Was bedeutet "umsteigen"?`, options: ["Ein Zimmer buchen", "Das Verkehrsmittel wechseln", "Gepäck abgeben"], correctIndex: 1 },
        { question: `Wo lässt man Gepäck vorübergehend?`, options: ["Im Anschluss", "In der Gepäckaufbewahrung", "In der Unterkunft"], correctIndex: 1 },
      ]),
    },
    {
      id: "de-v-business",
      title: "Business & Uni",
      cards: withIds<VocabCard>("de-v-business", [
        { front: "die Frist", back: `ein letzter Termin, bis zu dem etwas erledigt sein muss`, example: `Die Frist für die Bewerbung läuft morgen ab.` },
        { front: "die Zusammenfassung", back: `eine kurze Wiedergabe der wichtigsten Punkte`, example: `Bitte schreib eine Zusammenfassung des Artikels.` },
        { front: "die Rücksprache", back: `ein kurzes klärendes Gespräch vor einer Entscheidung`, example: `Ich halte vorher Rücksprache mit meinem Team.` },
        { front: "verbindlich", back: `fest zugesagt, nicht mehr änderbar`, example: `Die Anmeldung ist ab jetzt verbindlich.` },
        { front: "die Vorlesung", back: `eine akademische Lehrveranstaltung an der Universität`, example: `Die Vorlesung beginnt um acht Uhr.` },
        { front: "beantragen", back: `offiziell um etwas bitten`, example: `Sie müssen ein Stipendium schriftlich beantragen.` },
        { front: "die Kompetenz", back: `eine erworbene Fähigkeit oder Zuständigkeit`, example: `Sprachkompetenz ist im Lebenslauf ein Pluspunkt.` },
        { front: "nachweisen", back: `etwas durch Belege oder Fakten belegen`, example: `Sie müssen Ihre Kenntnisse nachweisen.` },
      ]),
      quiz: quiz("de-v-business", [
        { question: `Was ist eine "Frist"?`, options: ["Ein letzter Termin", "Eine Feier", "Ein Zeugnis"], correctIndex: 0 },
        { question: `"Ich halte vorher ___ mit meinem Team."`, options: ["Rücksprache", "Zusammenfassung", "Kompetenz"], correctIndex: 0 },
      ]),
    },
  ],
  companionTips: [
    `In Süddeutschland hörst du oft "Grüß Gott" statt "Hallo" – beides ist völlig normal.`,
    `Zusammengesetzte Nomen wie "Handschuh" (Hand + Schuh) verraten oft ihre Bedeutung, wenn man sie zerlegt.`,
    `Deutsch klingt streng? Die Satzmelodie wird entspannter, sobald man die Wortstellung verinnerlicht hat.`,
    `Im Alltag wird das Perfekt viel häufiger gesprochen als das Präteritum – auch wenn Bücher oft Präteritum nutzen.`,
    `Artikel merkst du dir am besten zusammen mit dem Wort, nicht getrennt – also "die Sonne", nicht nur "Sonne".`,
  ],
};

// ---------------------------------------------------------------------------
// ENGLISCH
// ---------------------------------------------------------------------------

const englisch: LernweltContent = {
  meta: {
    key: "en",
    slug: "englisch",
    name: "Englisch",
    nativeName: "English",
    subtitle: "Global. Kommunikativ. Selbstbewusst.",
    heroKicker: "Lernwelt Englisch",
    heroImage: "/britain-bubble1.png",
    accent: { from: "#012169", via: "#315DAA", to: "#C8102E" },
  },
  regions: withIds<Region>("en-region", [
    {
      name: "London",
      teaser: `Britisches Understatement und urbaner Sprachmix.`,
      detail: `London vereint klar artikuliertes Standardenglisch mit unzähligen Akzenten – ideal, um britisches Englisch in seiner ganzen Bandbreite zu hören.`,
      lat: 51.5072178,
      lng: -0.1275862,
      panorama: "/panorama/london.jpg",
    },
    {
      name: "New York",
      teaser: `Amerikanisches Tempo und direkte Kommunikation.`,
      detail: `Der New Yorker Sprachstil ist schnell, direkt und informell – ein gutes Modell für lebendiges American English.`,
      lat: 40.7127753,
      lng: -74.0059728,
      panorama: "/panorama/newyork.jpg",
    },
    {
      name: "Sydney",
      teaser: `Australischer Slang mit entspanntem Ton.`,
      detail: `Australisches Englisch ist bekannt für seine eigene Umgangssprache und die entspannte, melodische Aussprache.`,
      lat: -33.8622503,
      lng: 151.207684,
      panorama: "/panorama/sydney.jpg",
    },
    {
      name: "Dublin",
      teaser: `Irischer Rhythmus und poetische Sprachlust.`,
      detail: `Der irische Sprachrhythmus und viele bildhafte Redewendungen zeigen, wie musikalisch Englisch klingen kann.`,
      lat: 53.3498053,
      lng: -6.2603097,
      panorama: "/panorama/dublin.jpg",
    },
  ]),
  idioms: withIds<Idiom>("en-idiom", [
    { phrase: `It's raining cats and dogs.`, literal: `Es regnet Katzen und Hunde.`, meaning: `Es regnet sehr stark.` },
    { phrase: `Break a leg!`, literal: `Brich dir ein Bein!`, meaning: `Viel Erfolg! (vor einem Auftritt)` },
    { phrase: `It's a piece of cake.`, literal: `Es ist ein Stück Kuchen.`, meaning: `Das ist kinderleicht.` },
    { phrase: `Once in a blue moon.`, literal: `Einmal bei einem blauen Mond.`, meaning: `Sehr selten, fast nie.` },
  ]),
  holidays: withIds<HolidayEvent>("en-holiday", [
    { month: "Nov", name: "Thanksgiving (USA)", description: `Familienfest mit gemeinsamem Essen – einer der wichtigsten amerikanischen Feiertage.` },
    { month: "5. Nov", name: "Guy Fawkes Night", description: `Britisches Feuerwerksfest zur Erinnerung an die vereitelte Pulververschwörung von 1605.` },
    { month: "17. März", name: `St. Patrick's Day`, description: `Irischer Nationalfeiertag mit grüner Kleidung und Paraden weltweit.` },
    { month: "4. Juli", name: "Independence Day (USA)", description: `Amerikanischer Unabhängigkeitstag mit Feuerwerk und Grillfesten.` },
  ]),
  grammar: [
    {
      id: "en-g1",
      level: "A1–A2",
      title: "Present Simple vs. Present Continuous",
      intro: `Present Simple beschreibt Gewohnheiten und Fakten, Present Continuous beschreibt, was gerade jetzt oder vorübergehend passiert.`,
      compareLabelA: `Present Simple (Gewohnheit)`,
      compareExampleA: `She works in Berlin.`,
      compareLabelB: `Present Continuous (gerade jetzt)`,
      compareExampleB: `She is working from home this week.`,
      breakdownLabel: `Beispiel: Present Continuous`,
      breakdown: [
        { text: "She", role: "subject" },
        { text: "is working", role: "verb" },
        { text: "from home", role: "modifier" },
        { text: "this week", role: "modifier" },
      ],
      quiz: quiz("en-g1", [
        {
          question: `Welcher Satz beschreibt eine Gewohnheit?`,
          options: ["She is reading a book.", "She reads every evening.", "She is reading right now."],
          correctIndex: 1,
        },
        { question: `"Look! It ___ ."`, options: ["rains", "is raining", "rained"], correctIndex: 1 },
      ]),
    },
    {
      id: "en-g2",
      level: "B1",
      title: "Present Perfect vs. Past Simple",
      intro: `Present Perfect verbindet Vergangenheit mit der Gegenwart (unbestimmter Zeitpunkt), Past Simple beschreibt einen abgeschlossenen Zeitpunkt in der Vergangenheit.`,
      compareLabelA: `Past Simple (bestimmter Zeitpunkt)`,
      compareExampleA: `I visited Spain in 2019.`,
      compareLabelB: `Present Perfect (Bezug zur Gegenwart)`,
      compareExampleB: `I have visited Spain three times.`,
      breakdownLabel: `Beispiel: Present Perfect`,
      breakdown: [
        { text: "I", role: "subject" },
        { text: "have visited", role: "verb" },
        { text: "Spain", role: "object" },
        { text: "three times", role: "modifier" },
      ],
      quiz: quiz("en-g2", [
        { question: `Welches Signalwort passt eher zu Present Perfect?`, options: ["yesterday", "already", "last year"], correctIndex: 1 },
        { question: `"I ___ this movie before."`, options: ["saw", "have seen", "see"], correctIndex: 1 },
      ]),
    },
    {
      id: "en-g3",
      level: "B2–C1",
      title: `Unerfüllte Wünsche mit "would have"`,
      intro: `Mit "would have" + Partizip drückt man aus, was in der Vergangenheit anders hätte sein können oder was man sich gewünscht hätte.`,
      compareLabelA: `Tatsache`,
      compareExampleA: `I didn't stay in Spain longer.`,
      compareLabelB: `Unerfüllter Wunsch`,
      compareExampleB: `I would have liked to stay in Spain longer.`,
      breakdownLabel: `Beispiel: unerfüllter Wunsch (vgl. Startseite)`,
      breakdown: [
        { text: "I", role: "subject" },
        { text: "would have liked", role: "verb" },
        { text: "to stay", role: "verb" },
        { text: "in Spain", role: "modifier" },
        { text: "longer", role: "modifier" },
      ],
      quiz: quiz("en-g3", [
        {
          question: `Welcher Satz drückt einen unerfüllten Wunsch aus?`,
          options: ["I stay in Spain.", "I would have liked to stay in Spain.", "I am staying in Spain."],
          correctIndex: 1,
        },
        { question: `"If I had known, I ___ called you."`, options: ["would", "would have", "will have"], correctIndex: 1 },
      ]),
    },
  ],
  vocab: [
    {
      id: "en-v-everyday",
      title: "Everyday Life",
      cards: withIds<VocabCard>("en-v-everyday", [
        { front: "appointment", back: `der Termin`, example: `I have a dentist appointment tomorrow.` },
        { front: "errand", back: `die Besorgung`, example: `I need to run a few errands.` },
        { front: "cozy", back: `gemütlich`, example: `This café feels really cozy.` },
        { front: "excuse", back: `die Ausrede`, example: `He always has an excuse for being late.` },
        { front: "chore", back: `die (Haus-)Pflicht`, example: `Doing the dishes is my least favorite chore.` },
        { front: "nervous", back: `aufgeregt/nervös`, example: `She was nervous before the interview.` },
        { front: "opportunity", back: `die Gelegenheit`, example: `This job is a great opportunity.` },
        { front: "to handle", back: `erledigen/bewältigen`, example: `I can handle this on my own.` },
      ]),
      quiz: quiz("en-v-everyday", [
        { question: `Was bedeutet "errand"?`, options: ["Ein Streit", "Eine kleine Besorgung", "Ein Termin beim Arzt"], correctIndex: 1 },
        { question: `"He always has an ___ for being late."`, options: ["excuse", "opportunity", "chore"], correctIndex: 0 },
      ]),
    },
    {
      id: "en-v-travel",
      title: "Travel",
      cards: withIds<VocabCard>("en-v-travel", [
        { front: "delay", back: `die Verspätung`, example: `Our flight had a two-hour delay.` },
        { front: "accommodation", back: `die Unterkunft`, example: `We booked cosy accommodation near the beach.` },
        { front: "to transfer", back: `umsteigen`, example: `You need to transfer trains in Munich.` },
        { front: "landmark", back: `die Sehenswürdigkeit`, example: `Big Ben is a famous landmark.` },
        { front: "to book", back: `buchen`, example: `We booked our tickets online.` },
        { front: "luggage storage", back: `die Gepäckaufbewahrung`, example: `The station has luggage storage.` },
        { front: "connection", back: `der Anschluss`, example: `We almost missed our connection.` },
        { front: "on the go", back: `unterwegs`, example: `We were on the go all day.` },
      ]),
      quiz: quiz("en-v-travel", [
        { question: `Was bedeutet "to transfer" beim Reisen?`, options: ["Ein Zimmer buchen", "Das Verkehrsmittel wechseln", "Gepäck abgeben"], correctIndex: 1 },
        { question: `Where do you leave your bags temporarily?`, options: ["At the connection", "At luggage storage", "At the landmark"], correctIndex: 1 },
      ]),
    },
    {
      id: "en-v-business",
      title: "Business English",
      cards: withIds<VocabCard>("en-v-business", [
        { front: "deadline", back: `die Frist`, example: `The deadline is tomorrow at noon.` },
        { front: "summary", back: `die Zusammenfassung`, example: `Please send a short summary.` },
        { front: "to check in with", back: `Rücksprache halten mit`, example: `I'll check in with the team first.` },
        { front: "binding", back: `verbindlich`, example: `The offer is binding once signed.` },
        { front: "lecture", back: `die Vorlesung`, example: `The lecture starts at eight.` },
        { front: "to apply for", back: `beantragen`, example: `You must apply for the scholarship in writing.` },
        { front: "skill", back: `die Kompetenz/Fähigkeit`, example: `Language skills stand out on a CV.` },
        { front: "to demonstrate", back: `nachweisen`, example: `You need to demonstrate your knowledge.` },
      ]),
      quiz: quiz("en-v-business", [
        { question: `Was ist eine "deadline"?`, options: ["Ein letzter Termin", "Eine Feier", "Ein Zeugnis"], correctIndex: 0 },
        { question: `"I'll ___ the team first."`, options: ["check in with", "apply for", "demonstrate"], correctIndex: 0 },
      ]),
    },
  ],
  companionTips: [
    `"Would have liked to" klingt kompliziert, ist aber nur "hätte gerne" + Infinitiv mit "to".`,
    `Britisches und amerikanisches Englisch unterscheiden sich oft nur in der Schreibweise: colour vs. color.`,
    `Nutze Present Perfect, wenn die genaue Zeit unwichtig ist – sonst reicht Past Simple.`,
    `Kleine Wörter wie "actually" oder "basically" machen gesprochenes Englisch natürlicher.`,
    `Englische Betonung liegt oft auf dem Verb, nicht auf dem Subjekt – das hilft beim Sprechrhythmus.`,
  ],
};

// ---------------------------------------------------------------------------
// SPANISCH
// ---------------------------------------------------------------------------

const spanisch: LernweltContent = {
  meta: {
    key: "es",
    slug: "spanisch",
    name: "Spanisch",
    nativeName: "Español",
    subtitle: "Lebendig. Ausdrucksstark. Verbindend.",
    heroKicker: "Lernwelt Spanisch",
    heroImage: "/spain-bubble1.png",
    accent: { from: "#AA151B", via: "#F1BF00", to: "#AA151B" },
  },
  regions: withIds<Region>("es-region", [
    {
      name: "Madrid",
      teaser: `Kastilisches Spanisch und pulsierendes Stadtleben.`,
      detail: `In Madrid hört man ein besonders klares kastilisches Spanisch – oft der Ausgangspunkt für Lernende.`,
      lat: 40.4167279,
      lng: -3.7032905,
      panorama: "/panorama/madrid.jpg",
    },
    {
      name: "Barcelona",
      teaser: `Katalanischer Einfluss und mediterranes Flair.`,
      detail: `Neben Spanisch prägt Katalanisch den Alltag – ein spannender Einblick in Spaniens Mehrsprachigkeit.`,
      lat: 41.3874374,
      lng: 2.1686496,
      panorama: "/panorama/barcelona.jpg",
    },
    {
      name: "Andalusien (Sevilla)",
      teaser: `Flamenco-Rhythmus und südlicher Akzent.`,
      detail: `Der andalusische Akzent verschluckt oft Endsilben – eine Herausforderung und ein Genuss zugleich.`,
      lat: 37.3890924,
      lng: -5.9844589,
      panorama: "/panorama/sevilla.jpg",
    },
    {
      name: "Lateinamerika (Buenos Aires)",
      teaser: `Voseo, Tango und eigener Klang.`,
      detail: `Statt "tú" sagt man "vos" – ein Beispiel für die enorme Vielfalt des Spanischen auf zwei Kontinenten.`,
      lat: -34.6036739,
      lng: -58.3821215,
      panorama: "/panorama/buenosaires.jpg",
    },
  ]),
  idioms: withIds<Idiom>("es-idiom", [
    { phrase: `Estar como una cabra.`, literal: `Wie eine Ziege sein.`, meaning: `Ziemlich verrückt sein.` },
    { phrase: `Ponerse las pilas.`, literal: `Sich die Batterien einlegen.`, meaning: `Sich zusammenreißen und loslegen.` },
    { phrase: `No hay mal que por bien no venga.`, literal: `Es gibt kein Übel, aus dem nicht auch Gutes entsteht.`, meaning: `Jedes Unglück hat auch sein Gutes.` },
    { phrase: `Costar un ojo de la cara.`, literal: `Ein Auge aus dem Gesicht kosten.`, meaning: `Sehr teuer sein.` },
  ]),
  holidays: withIds<HolidayEvent>("es-holiday", [
    { month: "Aug", name: "La Tomatina", description: `Riesige Tomatenschlacht im Ort Buñol – eines der bekanntesten spanischen Volksfeste.` },
    { month: "März/Apr", name: "Semana Santa", description: `Feierliche Osterwoche mit eindrucksvollen Prozessionen, besonders in Sevilla.` },
    { month: "Apr", name: "Feria de Abril", description: `Andalusisches Frühlingsfest mit Flamenco, Pferden und Festzelten.` },
    { month: "1. Nov", name: `Día de los Muertos`, description: `Mexikanisches Fest zum Gedenken an Verstorbene – farbenfroh statt traurig.` },
  ]),
  grammar: [
    {
      id: "es-g1",
      level: "A1–A2",
      title: "Ser vs. Estar",
      intro: `"Ser" beschreibt dauerhafte Eigenschaften wie Herkunft oder Beruf, "estar" beschreibt Zustände, Orte und vorübergehende Gefühle.`,
      compareLabelA: `Ser (dauerhaft)`,
      compareExampleA: `Ella es profesora.`,
      compareLabelB: `Estar (vorübergehend)`,
      compareExampleB: `Ella está cansada hoy.`,
      breakdownLabel: `Beispiel: estar für Zustand`,
      breakdown: [
        { text: "Ella", role: "subject" },
        { text: "está", role: "verb" },
        { text: "cansada", role: "object" },
        { text: "hoy", role: "modifier" },
      ],
      quiz: quiz("es-g1", [
        { question: `"Yo ___ de Alemania."`, options: ["soy", "estoy"], correctIndex: 0 },
        { question: `"La comida ___ fría."`, options: ["es", "está"], correctIndex: 1 },
      ]),
    },
    {
      id: "es-g2",
      level: "B1",
      title: "Pretérito Indefinido vs. Imperfecto",
      intro: `Indefinido beschreibt abgeschlossene Handlungen zu einem bestimmten Zeitpunkt, Imperfecto beschreibt Gewohnheiten oder Hintergrundbeschreibungen in der Vergangenheit.`,
      compareLabelA: `Indefinido (abgeschlossen)`,
      compareExampleA: `Ayer viajé a Madrid.`,
      compareLabelB: `Imperfecto (Gewohnheit/Hintergrund)`,
      compareExampleB: `Cuando era niño, vivía en Madrid.`,
      breakdownLabel: `Beispiel: Imperfecto`,
      breakdown: [
        { text: "Cuando", role: "connector" },
        { text: "era", role: "verb" },
        { text: "niño", role: "object" },
        { text: "vivía", role: "verb" },
        { text: "en Madrid", role: "modifier" },
      ],
      quiz: quiz("es-g2", [
        { question: `Welche Zeitform passt zu einer Gewohnheit in der Kindheit?`, options: ["Indefinido", "Imperfecto"], correctIndex: 1 },
        { question: `"El año pasado ___ a España." (viajar)`, options: ["viajaba", "viajé"], correctIndex: 1 },
      ]),
    },
    {
      id: "es-g3",
      level: "B2–C1",
      title: "Subjuntivo",
      intro: `Der Subjuntivo wird nach Ausdrücken von Wunsch, Zweifel oder Emotion verwendet, oft nach "que".`,
      compareLabelA: `Indicativo (Tatsache)`,
      compareExampleA: `Sé que tienes razón.`,
      compareLabelB: `Subjuntivo (Wunsch)`,
      compareExampleB: `Espero que tengas razón.`,
      breakdownLabel: `Beispiel: Subjuntivo nach "espero que"`,
      breakdown: [
        { text: "Espero", role: "verb" },
        { text: "que", role: "connector" },
        { text: "tengas", role: "verb" },
        { text: "razón", role: "object" },
      ],
      quiz: quiz("es-g3", [
        { question: `"Quiero que tú ___ conmigo." (venir)`, options: ["vienes", "vengas"], correctIndex: 1 },
        { question: `Nach welchem Ausdruck steht typischerweise der Subjuntivo?`, options: ["Sé que…", "Espero que…", "Es verdad que…"], correctIndex: 1 },
      ]),
    },
  ],
  vocab: [
    {
      id: "es-v-alltag",
      title: "Vida cotidiana",
      cards: withIds<VocabCard>("es-v-alltag", [
        { front: "la cita", back: `der Termin`, example: `Tengo una cita con el médico.` },
        { front: "el recado", back: `die Besorgung`, example: `Tengo que hacer unos recados.` },
        { front: "acogedor", back: `gemütlich`, example: `Este café es muy acogedor.` },
        { front: "la excusa", back: `die Ausrede`, example: `Siempre tiene una excusa.` },
        { front: "nervioso", back: `aufgeregt/nervös`, example: `Estaba nerviosa antes de la entrevista.` },
        { front: "la oportunidad", back: `die Gelegenheit`, example: `Es una gran oportunidad.` },
        { front: "resolver", back: `erledigen/lösen`, example: `Tengo que resolver un problema.` },
        { front: "por supuesto", back: `selbstverständlich`, example: `Por supuesto que te ayudo.` },
      ]),
      quiz: quiz("es-v-alltag", [
        { question: `Was bedeutet "el recado"?`, options: ["Ein Streit", "Eine kleine Besorgung", "Ein Termin"], correctIndex: 1 },
        { question: `"Siempre tiene una ___."`, options: ["excusa", "oportunidad", "cita"], correctIndex: 0 },
      ]),
    },
    {
      id: "es-v-viajes",
      title: "Viajes",
      cards: withIds<VocabCard>("es-v-viajes", [
        { front: "el retraso", back: `die Verspätung`, example: `El tren tenía media hora de retraso.` },
        { front: "el alojamiento", back: `die Unterkunft`, example: `Reservamos un alojamiento céntrico.` },
        { front: "hacer transbordo", back: `umsteigen`, example: `Hay que hacer transbordo en Madrid.` },
        { front: "el lugar de interés", back: `die Sehenswürdigkeit`, example: `La Sagrada Familia es un lugar de interés.` },
        { front: "reservar", back: `buchen`, example: `Reservamos los billetes online.` },
        { front: "la consigna", back: `die Gepäckaufbewahrung`, example: `Dejamos las maletas en la consigna.` },
        { front: "el enlace", back: `der Anschluss`, example: `Casi perdimos el enlace.` },
        { front: "de camino", back: `unterwegs`, example: `Estuvimos de camino todo el día.` },
      ]),
      quiz: quiz("es-v-viajes", [
        { question: `Was bedeutet "hacer transbordo"?`, options: ["Ein Zimmer buchen", "Umsteigen", "Gepäck abgeben"], correctIndex: 1 },
        { question: `Wo lässt man Gepäck vorübergehend?`, options: ["En el enlace", "En la consigna", "En el alojamiento"], correctIndex: 1 },
      ]),
    },
    {
      id: "es-v-gastronomia",
      title: `Gastronomía`,
      cards: withIds<VocabCard>("es-v-gastronomia", [
        { front: "la tapa", back: `kleine spanische Vorspeise`, example: `Pedimos unas tapas para compartir.` },
        { front: "picante", back: `scharf (Geschmack)`, example: `Esta salsa está muy picante.` },
        { front: "la sobremesa", back: `gemütliches Verweilen am Tisch nach dem Essen`, example: `Nos quedamos de sobremesa charlando.` },
        { front: "el marisco", back: `Meeresfrüchte`, example: `En la costa se come mucho marisco.` },
        { front: "la tortilla", back: `spanisches Kartoffelomelett`, example: `La tortilla española lleva patata y huevo.` },
        { front: "el aperitivo", back: `kleiner Umtrunk vor dem Essen`, example: `Vamos a tomar el aperitivo.` },
        { front: "compartir", back: `teilen`, example: `En España es normal compartir los platos.` },
        { front: "el postre", back: `die Nachspeise`, example: `De postre quiero flan.` },
      ]),
      quiz: quiz("es-v-gastronomia", [
        { question: `Was ist "la sobremesa"?`, options: ["Ein Nachtisch", "Gemütliches Verweilen nach dem Essen", "Ein Getränk"], correctIndex: 1 },
        { question: `"Esta salsa está muy ___."`, options: ["picante", "acogedor", "nervioso"], correctIndex: 0 },
      ]),
    },
  ],
  companionTips: [
    `"Ser" und "estar" verwirren am Anfang jeden – denk an: Herkunft/Beruf = ser, Zustand/Ort = estar.`,
    `Spanisch wird in über 20 Ländern gesprochen – der Wortschatz kann sich je nach Region unterscheiden.`,
    `Das rollende "r" braucht Übung – kleine Trillerübungen helfen wirklich.`,
    `Nach "espero que", "quiero que" und "ojalá" kommt fast immer der Subjuntivo.`,
    `In Spanien wird oft später gegessen – die Sobremesa gehört fest zur Kultur dazu.`,
  ],
};

// ---------------------------------------------------------------------------
// FRANZÖSISCH
// ---------------------------------------------------------------------------

const franzoesisch: LernweltContent = {
  meta: {
    key: "fr",
    slug: "franzoesisch",
    name: "Französisch",
    nativeName: `Français`,
    subtitle: "Elegant. Kulturell. Inspirierend.",
    heroKicker: "Lernwelt Französisch",
    heroImage: "/france-bubble1.png",
    accent: { from: "#0055A4", via: "#F7F3EA", to: "#F26A21" },
  },
  regions: withIds<Region>("fr-region", [
    {
      name: "Paris",
      teaser: `Eleganz, Esprit und pariserisches Tempo.`,
      detail: `Der Pariser Sprachstil gilt als besonders klar artikuliert – ein guter Bezugspunkt für Standardfranzösisch.`,
      lat: 48.8575475,
      lng: 2.3513765,
      panorama: "/panorama/paris.jpg",
    },
    {
      name: "Provence",
      teaser: `Südfranzösische Wärme und singender Akzent.`,
      detail: `Der "accent du Midi" klingt melodischer und offener als das nördliche Französisch.`,
      lat: 43.5323032,
      lng: 5.4509692,
      panorama: "/panorama/provence.jpg",
    },
    {
      name: "Elsass",
      teaser: `Deutsch-französische Grenzkultur.`,
      detail: `Die elsässische Geschichte zeigt, wie eng Deutsch und Französisch kulturell verflochten sind – spannend gerade für deutschsprachige Lernende.`,
      lat: 48.5734053,
      lng: 7.7521113,
      panorama: "/panorama/elsass.jpg",
    },
    {
      name: `Québec`,
      teaser: `Französisch jenseits des Atlantiks.`,
      detail: `Kanadisches Französisch hat einen eigenen Wortschatz und Akzent entwickelt – ein Beweis für die Vielfalt der Frankophonie.`,
      lat: 46.8130816,
      lng: -71.2074596,
      panorama: "/panorama/quebec.jpg",
    },
  ]),
  idioms: withIds<Idiom>("fr-idiom", [
    { phrase: `Avoir le cafard.`, literal: `Die Kakerlake haben.`, meaning: `Sich niedergeschlagen oder traurig fühlen.` },
    { phrase: `Poser un lapin (à quelqu'un).`, literal: `Jemandem einen Hasen hinstellen.`, meaning: `Jemanden versetzen (nicht zu einem Treffen erscheinen).` },
    { phrase: `Coûter les yeux de la tête.`, literal: `Die Augen aus dem Kopf kosten.`, meaning: `Sehr teuer sein.` },
    { phrase: `Il pleut des cordes.`, literal: `Es regnet Seile.`, meaning: `Es regnet sehr stark.` },
  ]),
  holidays: withIds<HolidayEvent>("fr-holiday", [
    { month: "14. Juli", name: `Fête Nationale`, description: `Französischer Nationalfeiertag zur Erinnerung an den Sturm auf die Bastille 1789.` },
    { month: "21. Juni", name: `Fête de la Musique`, description: `Landesweiter Musiktag mit kostenlosen Konzerten in jeder Stadt.` },
    { month: "Nov", name: "Beaujolais Nouveau", description: `Feier des ersten Weins der neuen Ernte, traditionell am dritten Donnerstag im November.` },
    { month: "2. Feb", name: `La Chandeleur`, description: `Crêpes-Fest am 2. Februar – eine der beliebtesten kulinarischen Traditionen Frankreichs.` },
  ]),
  grammar: [
    {
      id: "fr-g1",
      level: "A1–A2",
      title: `Passé Composé`,
      intro: `Das Passé Composé beschreibt abgeschlossene Handlungen in der Vergangenheit und wird mit avoir oder être + Partizip gebildet.`,
      compareLabelA: `Mit avoir`,
      compareExampleA: `J'ai visité Paris.`,
      compareLabelB: `Mit être`,
      compareExampleB: `Je suis allé à Paris.`,
      breakdownLabel: `Beispiel: Passé Composé mit être`,
      breakdown: [
        { text: "Je", role: "subject" },
        { text: "suis allé", role: "verb" },
        { text: "à Paris", role: "modifier" },
      ],
      quiz: quiz("fr-g1", [
        { question: `Welches Hilfsverb braucht "aller"?`, options: ["avoir", "être"], correctIndex: 1 },
        { question: `"J'___ mangé une crêpe."`, options: ["ai", "suis"], correctIndex: 0 },
      ]),
    },
    {
      id: "fr-g2",
      level: "B1",
      title: `Imparfait vs. Passé Composé`,
      intro: `Imparfait beschreibt Hintergrund, Gewohnheiten oder Zustände in der Vergangenheit, Passé Composé beschreibt einzelne abgeschlossene Ereignisse.`,
      compareLabelA: `Imparfait (Hintergrund)`,
      compareExampleA: `Quand j'étais jeune, j'habitais à Paris.`,
      compareLabelB: `Passé Composé (Ereignis)`,
      compareExampleB: `Un jour, j'ai déménagé à Lyon.`,
      breakdownLabel: `Beispiel: Imparfait`,
      breakdown: [
        { text: "Quand", role: "connector" },
        { text: "j'étais", role: "verb" },
        { text: "jeune", role: "object" },
        { text: "j'habitais", role: "verb" },
        { text: "à Paris", role: "modifier" },
      ],
      quiz: quiz("fr-g2", [
        { question: `Welche Zeitform passt zu einer wiederkehrenden Gewohnheit?`, options: ["Passé composé", "Imparfait"], correctIndex: 1 },
        { question: `"Hier, il ___ à Paris." (arriver)`, options: ["arrivait", "est arrivé"], correctIndex: 1 },
      ]),
    },
    {
      id: "fr-g3",
      level: "B2–C1",
      title: `Subjonctif`,
      intro: `Der Subjonctif steht nach Ausdrücken der Notwendigkeit, des Wunsches oder Zweifels, oft nach "il faut que" oder "je veux que".`,
      compareLabelA: `Indicatif (Tatsache)`,
      compareExampleA: `Je sais qu'il vient.`,
      compareLabelB: `Subjonctif (Notwendigkeit)`,
      compareExampleB: `Il faut qu'il vienne.`,
      breakdownLabel: `Beispiel: Subjonctif nach "il faut que"`,
      breakdown: [
        { text: "Il faut", role: "verb" },
        { text: "que", role: "connector" },
        { text: "tu", role: "subject" },
        { text: "viennes", role: "verb" },
      ],
      quiz: quiz("fr-g3", [
        { question: `"Je veux que tu ___." (venir)`, options: ["viens", "viennes"], correctIndex: 1 },
        { question: `Nach welchem Ausdruck steht der Subjonctif?`, options: ["Je sais que…", "Il faut que…", "Il est vrai que…"], correctIndex: 1 },
      ]),
    },
  ],
  vocab: [
    {
      id: "fr-v-quotidien",
      title: `Quotidien`,
      cards: withIds<VocabCard>("fr-v-quotidien", [
        { front: "le rendez-vous", back: `der Termin`, example: `J'ai un rendez-vous chez le médecin.` },
        { front: "la course", back: `die Besorgung`, example: `Je dois faire quelques courses.` },
        { front: "chaleureux", back: `gemütlich/herzlich`, example: `Ce café est très chaleureux.` },
        { front: `l'excuse`, back: `die Ausrede`, example: `Il a toujours une excuse.` },
        { front: "nerveux", back: `aufgeregt/nervös`, example: `Elle était nerveuse avant l'entretien.` },
        { front: `l'occasion`, back: `die Gelegenheit`, example: `C'est une belle occasion.` },
        { front: `régler`, back: `erledigen/klären`, example: `Je dois régler un problème.` },
        { front: "bien sûr", back: `selbstverständlich`, example: `Bien sûr que je t'aide.` },
      ]),
      quiz: quiz("fr-v-quotidien", [
        { question: `Was bedeutet "la course" im Alltag?`, options: ["Ein Rennen", "Eine kleine Besorgung", "Ein Termin"], correctIndex: 1 },
        { question: `"Il a toujours une ___."`, options: ["excuse", "occasion", "course"], correctIndex: 0 },
      ]),
    },
    {
      id: "fr-v-voyages",
      title: `Voyages`,
      cards: withIds<VocabCard>("fr-v-voyages", [
        { front: "le retard", back: `die Verspätung`, example: `Le train avait du retard.` },
        { front: `l'hébergement`, back: `die Unterkunft`, example: `Nous avons réservé un hébergement central.` },
        { front: "changer (de train)", back: `umsteigen`, example: `Il faut changer de train à Lyon.` },
        { front: "le site touristique", back: `die Sehenswürdigkeit`, example: `La Tour Eiffel est un site touristique.` },
        { front: `réserver`, back: `buchen`, example: `Nous avons réservé les billets en ligne.` },
        { front: "la consigne", back: `die Gepäckaufbewahrung`, example: `On a laissé les valises à la consigne.` },
        { front: "la correspondance", back: `der Anschluss`, example: `On a failli rater notre correspondance.` },
        { front: "en route", back: `unterwegs`, example: `On était en route toute la journée.` },
      ]),
      quiz: quiz("fr-v-voyages", [
        { question: `Was bedeutet "changer de train"?`, options: ["Ein Zimmer buchen", "Umsteigen", "Gepäck abgeben"], correctIndex: 1 },
        { question: `Wo lässt man Gepäck vorübergehend?`, options: ["À la correspondance", "À la consigne", "À l'hébergement"], correctIndex: 1 },
      ]),
    },
    {
      id: "fr-v-gastronomie",
      title: "Gastronomie",
      cards: withIds<VocabCard>("fr-v-gastronomie", [
        { front: "le terroir", back: `die regionale Prägung von Speisen`, example: `Ce fromage a un vrai goût de terroir.` },
        { front: `savoureux`, back: `schmackhaft`, example: `Ce plat est vraiment savoureux.` },
        { front: `l'apéritif`, back: `kleiner Umtrunk vor dem Essen`, example: `On prend l'apéritif à dix-huit heures.` },
        { front: "le plateau de fromages", back: `die Käseplatte`, example: `Le repas se termine par un plateau de fromages.` },
        { front: "partager", back: `teilen`, example: `On partage souvent les plats en France.` },
        { front: "le dessert", back: `die Nachspeise`, example: `Comme dessert, je prends une tarte.` },
        { front: "la boulangerie", back: `die Bäckerei`, example: `J'achète mon pain à la boulangerie du coin.` },
        { front: `raffiné`, back: `raffiniert/kultiviert`, example: `La cuisine française est raffinée.` },
      ]),
      quiz: quiz("fr-v-gastronomie", [
        { question: `Was ist "le plateau de fromages"?`, options: ["Die Käseplatte", "Der Nachtisch", "Der Umtrunk"], correctIndex: 0 },
        { question: `"Ce plat est vraiment ___."`, options: ["savoureux", "raffiné", "chaleureux"], correctIndex: 0 },
      ]),
    },
  ],
  companionTips: [
    `Der Subjonctif klingt kompliziert, folgt aber meist auf feste Auslöser wie "il faut que" oder "je veux que".`,
    `Die Liaison (verbundene Aussprache) macht gesprochenes Französisch besonders melodisch.`,
    `In Frankreich gilt Höflichkeit als Grundhaltung – "bonjour" vor jeder Bitte gehört einfach dazu.`,
    `Imparfait beschreibt das Bild im Hintergrund, Passé Composé das Ereignis davor.`,
    `Deutsch und Französisch teilen durch die Geschichte viele Lehnwörter – gerade im Elsass spürt man das bis heute.`,
  ],
};

export const lernwelten: Record<LangKey, LernweltContent> = {
  de: deutsch,
  en: englisch,
  es: spanisch,
  fr: franzoesisch,
};

export const lernweltList: LernweltContent[] = [deutsch, englisch, spanisch, franzoesisch];

export function getLernwelt(key: LangKey): LernweltContent {
  return lernwelten[key];
}
 