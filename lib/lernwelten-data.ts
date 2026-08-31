// ---------------------------------------------------------------------------
// Lenguini – Datenbasis der vier Lernwelten
// ---------------------------------------------------------------------------
//
// Diese Datei enthält zwei Dinge:
//
//   1. STAMMDATEN  – Sprach-Metadaten und Regionen (Weltkoordinaten + Panorama).
//                    Die Regionen speisen die Mapbox-Karte in CultureSection.tsx.
//
//   2. PLACEMENT   – Item-Bänke A1–C2 für alle vier Sprachen plus die komplette
//                    Einstufungs-Engine als reine Funktionen (kein React).
//
// Die Engine liegt bewusst hier und nicht in einer eigenen Datei: sie ist ohne
// die Item-Bänke sinnlos, und ein einzelner Import-Pfad hält die Komponenten
// schlank. Sie ist frei von Seiteneffekten und damit auch serverseitig sicher.
//
// ---------------------------------------------------------------------------
// ZUR EINSTUFUNGSLOGIK
// ---------------------------------------------------------------------------
//
// Verwendet wird ein adaptives Treppenverfahren (staircase / up-down method,
// Levitt 1971) statt eines linearen Tests:
//
//   - Start bei B1, weil dort die größte Streuung realer Lernender liegt.
//   - ZWEI richtige Antworten in Folge -> eine Stufe hoch.
//     EINE falsche Antwort -> sofort eine Stufe runter.
//     Diese asymmetrische Regel (2-down-1-up) ist notwendig, weil ein
//     symmetrisches Verfahren auf 50 % Trefferwahrscheinlichkeit konvergiert –
//     und die erreicht man bei drei Antwortoptionen schon fast durch Raten.
//     Die Simulation überschätzte damit A1-Lernende um über eine ganze Stufe.
//     Die asymmetrische Regel konvergiert auf rund 71 % und liegt damit
//     deutlich über der Rateschwelle.
//   - Ein "Umkehrpunkt" (reversal) ist jeder Richtungswechsel. Um genau diese
//     Punkte oszilliert das Verfahren um das wahre Niveau.
//   - Eingestuft wird über den MITTELWERT DER LETZTEN UMKEHRPUNKTE, nicht über
//     den Anteil richtiger Antworten. Das ist deutlich robuster gegen Rate-
//     glück und gegen einzelne Flüchtigkeitsfehler.
//   - Abbruch nach 6 Umkehrpunkten (frühestens ab Item 10), spätestens nach 14.
//
// Ehrliche Grenze, die die Komponente auch anzeigen sollte: ein Multiple-Choice-
// Test misst ausschließlich REZEPTIVE Kompetenz. Sprechen und Schreiben – ab B2
// die eigentlichen Unterscheider – kann er nicht erfassen. Das Ergebnis ist eine
// Einstufungshypothese, keine Zertifizierung. Die Feinjustierung gehört ins
// erste Gespräch.
//
// ---------------------------------------------------------------------------
// ZUR ITEM-KONSTRUKTION
// ---------------------------------------------------------------------------
//
// Die Distraktoren sind keine Fülloptionen. Jeder falsche Antwortvorschlag
// bildet einen dokumentierten Interferenz- oder Übergeneralisierungsfehler ab
// (z. B. "weil ich bin müde" – Hauptsatzstellung im Nebensatz; "I have seen him
// yesterday" – Present Perfect mit abgeschlossener Zeitangabe). Ein Item, dessen
// Distraktoren niemand ernsthaft wählen würde, misst nichts.
//
// Ab C1 verschiebt sich der Prüfgegenstand vom Regelwissen zur Pragmatik:
// Register, Litotes, Kollokation, Implikatur. Wer C2 mit Konjunktivtabellen
// prüft, prüft C1.
//
// Alle Fließtext-Felder nutzen Template-Strings (Backticks), damit Apostrophe
// und Anführungszeichen nie mit der String-Begrenzung kollidieren.
// ---------------------------------------------------------------------------

export type LangKey = "de" | "en" | "es" | "fr";

export type CEFRLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export const CEFR_LEVELS: CEFRLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

// ---------------------------------------------------------------------------
// STAMMDATEN-TYPEN
// ---------------------------------------------------------------------------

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
  nameEn: string;
  teaser: string;
  teaserEn: string;
  detail: string;
  detailEn: string;
  lat: number;
  lng: number;
  /** Panorama unter /public/panorama/, Seitenverhältnis 24:9. */
  panorama: string;
}

// ---------------------------------------------------------------------------
// PLACEMENT-TYPEN
// ---------------------------------------------------------------------------

/**
 * Ein einzelnes Testitem.
 *
 * `focus` ist der didaktische Prüfgegenstand in Klartext. Er taucht im Ergebnis
 * wieder auf ("Das sehen wir uns zuerst an") und ist damit die Brücke vom Test
 * zur Buchung – der einzige Grund, warum ein Einstufungstest auf einer
 * Tutoring-Seite überhaupt steht.
 */
export interface PlacementItem {
  id: string;
  level: CEFRLevel;
  focus: string;
  focusEn: string;
  /** Aufgabenstellung bzw. Situationsrahmen. */
  prompt: string;
  promptEn: string;
  /** Optionaler Satz mit Lücke (___). Fehlt bei reinen Verständnisfragen. */
  sentence?: string;
  options: string[];
  correctIndex: number;
  /** Erklärung, die nach dem Test gezeigt wird. Kein "Falsch." – ein Grund. */
  rationale: string;
  rationaleEn: string;
}

export interface PlacementAnswer {
  itemId: string;
  level: CEFRLevel;
  levelIndex: number;
  focus: string;
  focusEn: string;
  chosenIndex: number;
  correct: boolean;
}

export interface PlacementState {
  lang: LangKey;
  seed: number;
  /** Aktuelle Stufe als Index in CEFR_LEVELS. */
  levelIndex: number;
  answers: PlacementAnswer[];
  askedIds: string[];
  /** Stufenindizes, an denen die Richtung gewechselt hat. */
  reversalLevels: number[];
  /** Letzter TATSÄCHLICH ausgeführter Schritt (0 = noch keiner). */
  lastStep: -1 | 0 | 1;
  /** Zähler für die 2-hoch-Regel. Wird bei jedem Fehler zurückgesetzt. */
  consecutiveCorrect: number;
  finished: boolean;
}

export type Confidence = "hoch" | "mittel" | "niedrig";

export interface LevelBandStat {
  asked: number;
  correct: number;
}

export interface LevelReport {
  level: CEFRLevel;
  headline: string;
  headlineEn: string;
  summary: string;
  summaryEn: string;
  /** Was auf diesem Niveau typischerweise noch fehlt. */
  gap: string;
  gapEn: string;
  /** Empfohlenes Format bei Lenguini. */
  recommendation: string;
  recommendationEn: string;
}

export interface PlacementResult {
  level: CEFRLevel;
  levelIndex: number;
  confidence: Confidence;
  confidenceNote: string;
  confidenceNoteEn: string;
  itemsAnswered: number;
  correctCount: number;
  perLevel: Record<CEFRLevel, LevelBandStat>;
  /** Konkrete Themen aus falsch beantworteten Items, max. 3. */
  weakFocuses: string[];
  weakFocusesEn: string[];
  /** Nächste Bausteine für die Zielsprache auf dem ermittelten Niveau. */
  nextFocus: string[];
  nextFocusEn: string[];
  report: LevelReport;
}

export interface LernweltContent {
  meta: LanguageMeta;
  regions: Region[];
  placement: PlacementItem[];
  /** Nächste Lernschritte je Niveau, sprachspezifisch. */
  nextFocus: Record<CEFRLevel, string[]>;
  nextFocusEn: Record<CEFRLevel, string[]>;
}

// ---------------------------------------------------------------------------
// HILFSFUNKTIONEN
// ---------------------------------------------------------------------------

function withIds<T>(prefix: string, items: Array<Omit<T, "id">>): T[] {
  return items.map((item, index) => ({ ...item, id: `${prefix}-${index}` })) as T[];
}

function bank(prefix: string, items: Array<Omit<PlacementItem, "id">>): PlacementItem[] {
  return items.map((item, index) => ({ ...item, id: `${prefix}-${index}` }));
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
      nameEn: "Berlin",
      teaser: `Hauptstadt zwischen Geschichte und Aufbruch.`,
      teaserEn: `A capital caught between history and reinvention.`,
      detail: `Berlin verbindet geteilte Geschichte mit einer der lebendigsten Kunst- und Gründerszenen Europas – ideal, um Umgangssprache und Alltagsdeutsch hautnah zu erleben.`,
      detailEn: `Berlin combines a divided history with one of Europe's most vibrant art and startup scenes – an ideal place to experience colloquial, everyday German up close.`,
      lat: 52.5200066,
      lng: 13.404954,
      panorama: "/panorama/berlin.jpg",
    },
    {
      name: "Bayern (München)",
      nameEn: "Bavaria (Munich)",
      teaser: `Tradition, Dialekt und Wiesn-Kultur.`,
      teaserEn: `Tradition, dialect, and Oktoberfest culture.`,
      detail: `In Bayern hört man neben Hochdeutsch oft bairische Dialektfärbung – ein guter Ort, um zu erleben, wie unterschiedlich gesprochenes Deutsch klingen kann.`,
      detailEn: `Alongside standard German, Bavaria often carries a distinct Bavarian dialect flavor – a good place to experience just how differently spoken German can sound.`,
      lat: 48.1351253,
      lng: 11.5819806,
      panorama: "/panorama/muenchen.jpg",
    },
    {
      name: "Hamburg",
      nameEn: "Hamburg",
      teaser: `Hafenstadt mit norddeutscher Klarheit.`,
      teaserEn: `A port city with northern German clarity.`,
      detail: `Der norddeutsche Sprachstil gilt vielen als besonders klar und nah am Hochdeutschen – oft die erste Anlaufstelle für Lernende, die "reines" Deutsch hören möchten.`,
      detailEn: `Northern German speech is widely considered especially clear and close to standard German – often the first stop for learners who want to hear "pure" German.`,
      lat: 53.5488282,
      lng: 9.9871703,
      panorama: "/panorama/hamburg.jpg",
    },
    {
      name: "Köln",
      nameEn: "Cologne",
      teaser: `Rheinischer Frohsinn und eigener Klang.`,
      teaserEn: `Rhineland cheer with a sound all its own.`,
      detail: `Der kölsche Humor und die rheinische Offenheit prägen einen warmen, direkten Umgangston, der sich deutlich vom Norden unterscheidet.`,
      detailEn: `Cologne's humor and Rhineland openness shape a warm, direct way of speaking that stands out clearly from the north.`,
      lat: 50.937531,
      lng: 6.9602786,
      panorama: "/panorama/koeln.jpg",
    },
  ]),
  placement: bank("de-p", [
    // ---------------------------------------------------------------- A1
    {
      level: "A1",
      focus: "Genus und Artikel",
      focusEn: "Gender and articles",
      prompt: `Lenguini stellt seine neue Nachbarin vor.`,
      promptEn: `Lenguini introduces his new neighbor.`,
      sentence: `___ Mädchen von nebenan heißt Mia.`,
      options: ["Der", "Die", "Das"],
      correctIndex: 2,
      rationale: `Die Verkleinerungsform auf -chen ist im Deutschen immer sächlich – unabhängig vom natürlichen Geschlecht. Deshalb "das Mädchen", obwohl eine weibliche Person gemeint ist.`,
      rationaleEn: `Diminutive nouns ending in -chen are always neuter in German, regardless of natural gender. That's why it's "das Mädchen" (the girl), even though a female person is meant.`,
    },
    {
      level: "A1",
      focus: "Verbzweitstellung im Hauptsatz",
      focusEn: "Verb-second position in main clauses",
      prompt: `Welcher Satz ist korrekt gebaut?`,
      promptEn: `Which sentence is correctly constructed?`,
      options: [
        "Am Montag ich fahre nach Berlin.",
        "Am Montag fahre ich nach Berlin.",
        "Ich am Montag fahre nach Berlin.",
      ],
      correctIndex: 1,
      rationale: `Das konjugierte Verb steht im Hauptsatz immer an zweiter Position. Steht eine Zeitangabe vorn, rutscht das Subjekt hinter das Verb – die erste Position ist besetzt.`,
      rationaleEn: `The conjugated verb always sits in second position in a German main clause. If a time expression comes first, the subject slides behind the verb – the first slot is already taken.`,
    },
    {
      level: "A1",
      focus: "Akkusativ nach transitivem Verb",
      focusEn: "Accusative after a transitive verb",
      prompt: `Im Café.`,
      promptEn: `At the café.`,
      sentence: `Lenguini trinkt ___ Kaffee.`,
      options: ["ein", "einen", "einem"],
      correctIndex: 1,
      rationale: `"trinken" verlangt den Akkusativ. Nur beim maskulinen Artikel ist der Akkusativ überhaupt sichtbar: ein wird zu einen.`,
      rationaleEn: `"trinken" (to drink) takes the accusative case. The accusative is only visible on the masculine article: "ein" becomes "einen".`,
    },
    {
      level: "A1",
      focus: "Negation mit kein",
      focusEn: "Negation with kein",
      prompt: `Absage an eine Verabredung.`,
      promptEn: `Turning down a plan.`,
      sentence: `Heute habe ich leider ___ Zeit.`,
      options: ["nicht", "kein", "keine"],
      correctIndex: 2,
      rationale: `Nomen werden mit "kein" verneint, nicht mit "nicht". "Zeit" ist feminin, also "keine Zeit".`,
      rationaleEn: `Nouns are negated with "kein", not with "nicht". "Zeit" (time) is feminine, so it's "keine Zeit".`,
    },
    {
      level: "A1",
      focus: "Trennbare Verben",
      focusEn: "Separable verbs",
      prompt: `Welcher Satz ist korrekt?`,
      promptEn: `Which sentence is correct?`,
      options: [
        "Der Kurs fängt um acht an.",
        "Der Kurs anfängt um acht.",
        "Der Kurs fängt an um acht.",
      ],
      correctIndex: 0,
      rationale: `Bei trennbaren Verben wandert das Präfix ans Satzende. Der konjugierte Teil bleibt auf Position zwei, "an" schließt den Satz ab – die sogenannte Satzklammer.`,
      rationaleEn: `With separable verbs, the prefix moves to the end of the clause. The conjugated part stays in position two, and "an" closes the sentence off – the so-called "Satzklammer" (sentence bracket).`,
    },
    // ---------------------------------------------------------------- A2
    {
      level: "A2",
      focus: "Perfekt mit sein oder haben",
      focusEn: "Perfekt with sein or haben",
      prompt: `Lenguini erzählt vom Wochenende.`,
      promptEn: `Lenguini talks about the weekend.`,
      sentence: `Ich ___ am Samstag nach Hamburg gefahren.`,
      options: ["habe", "bin", "war"],
      correctIndex: 1,
      rationale: `Verben der Ortsveränderung bilden das Perfekt mit "sein": fahren, gehen, kommen, fliegen. Im Englischen steht dort immer "have" – daher der hartnäckige Fehler.`,
      rationaleEn: `Verbs of motion form the Perfekt with "sein": fahren, gehen, kommen, fliegen. English always uses "have" in this spot, which is why this mistake is so persistent for English speakers.`,
    },
    {
      level: "A2",
      focus: "Dativ nach fester Präposition",
      focusEn: "Dative after a fixed preposition",
      prompt: `Wegbeschreibung.`,
      promptEn: `Giving directions.`,
      sentence: `Ich fahre mit ___ Bus zur Schule.`,
      options: ["dem", "den", "der"],
      correctIndex: 0,
      rationale: `"mit" fordert immer den Dativ, ohne Ausnahme. Maskulin Dativ ist "dem".`,
      rationaleEn: `"mit" (with) always takes the dative, no exceptions. The masculine dative article is "dem".`,
    },
    {
      level: "A2",
      focus: "Modalverben: Verbot und fehlende Notwendigkeit",
      focusEn: "Modal verbs: prohibition vs. lack of necessity",
      prompt: `Welcher Satz drückt ein Verbot aus?`,
      promptEn: `Which sentence expresses a prohibition?`,
      options: [
        "Du musst hier nicht rauchen.",
        "Du darfst hier nicht rauchen.",
        "Du kannst hier nicht rauchen.",
      ],
      correctIndex: 1,
      rationale: `"nicht dürfen" ist das Verbot. "nicht müssen" bedeutet nur, dass etwas nicht nötig ist – wer das verwechselt, sagt versehentlich das Gegenteil.`,
      rationaleEn: `"nicht dürfen" (not allowed to) expresses a prohibition. "nicht müssen" (don't have to) only means something isn't necessary – mixing the two up accidentally says the opposite of what's intended.`,
    },
    {
      level: "A2",
      focus: "Komparativ",
      focusEn: "Comparative",
      prompt: `Zwei Sprachen im Vergleich.`,
      promptEn: `Comparing two languages.`,
      sentence: `Für mich ist Spanisch ___ als Deutsch.`,
      options: ["mehr einfach", "einfacher", "am einfachsten"],
      correctIndex: 1,
      rationale: `Deutsche Adjektive steigern mit der Endung -er, nicht mit einem vorangestellten "mehr". Die Konstruktion mit "mehr" ist direkt aus dem Englischen oder Romanischen übertragen.`,
      rationaleEn: `German adjectives form the comparative with the ending -er, not with a preceding "mehr" (more). The "mehr" construction is a direct carryover from English or Romance languages.`,
    },
    {
      level: "A2",
      focus: "Possessivartikel im Akkusativ",
      focusEn: "Possessive article in the accusative",
      prompt: `Am Bahnhof.`,
      promptEn: `At the train station.`,
      sentence: `Dort drüben sehe ich ___ Bruder.`,
      options: ["mein", "meinen", "meinem"],
      correctIndex: 1,
      rationale: `"sehen" verlangt Akkusativ, "Bruder" ist maskulin. Possessivartikel bekommen dieselben Endungen wie der unbestimmte Artikel: einen wird zu meinen.`,
      rationaleEn: `"sehen" (to see) takes the accusative, and "Bruder" (brother) is masculine. Possessive articles take the same endings as the indefinite article: "einen" becomes "meinen".`,
    },
    // ---------------------------------------------------------------- B1
    {
      level: "B1",
      focus: "Verbendstellung im Nebensatz",
      focusEn: "Verb-final position in subordinate clauses",
      prompt: `Welcher Satz ist korrekt?`,
      promptEn: `Which sentence is correct?`,
      options: [
        "Ich gehe früh ins Bett, weil ich bin müde.",
        "Ich gehe früh ins Bett, weil ich müde bin.",
        "Ich gehe früh ins Bett, weil bin ich müde.",
      ],
      correctIndex: 1,
      rationale: `Nach "weil", "dass", "obwohl" und anderen unterordnenden Konjunktionen wandert das konjugierte Verb ans Satzende. Die Hauptsatzstellung nach "weil" ist gesprochensprachlich verbreitet, im Schriftlichen aber falsch.`,
      rationaleEn: `After "weil" (because), "dass" (that), "obwohl" (although), and other subordinating conjunctions, the conjugated verb moves to the end of the clause. Using main-clause word order after "weil" is common in speech but incorrect in writing.`,
    },
    {
      level: "B1",
      focus: "Konnektoren und Satzbau",
      focusEn: "Connectors and sentence structure",
      prompt: `Kausale Verknüpfung.`,
      promptEn: `A causal connection.`,
      sentence: `Es hat den ganzen Tag geregnet, ___ sind wir zu Hause geblieben.`,
      options: ["weil", "deshalb", "obwohl"],
      correctIndex: 1,
      rationale: `"deshalb" ist ein Adverb und besetzt Position eins – das Verb folgt direkt. "weil" würde einen Nebensatz mit Verb am Ende verlangen und stünde inhaltlich in der falschen Richtung.`,
      rationaleEn: `"deshalb" (therefore) is an adverb and occupies position one – the verb follows right after. "weil" (because) would require a subordinate clause with the verb at the end, and would also point the logic in the wrong direction here.`,
    },
    {
      level: "B1",
      focus: "Relativpronomen im Dativ",
      focusEn: "Relative pronoun in the dative",
      prompt: `Über einen früheren Lehrer.`,
      promptEn: `About a former teacher.`,
      sentence: `Das ist der Lehrer, ___ ich viel verdanke.`,
      options: ["der", "den", "dem"],
      correctIndex: 2,
      rationale: `Der Kasus des Relativpronomens richtet sich nach dem Verb im Relativsatz, nicht nach dem Bezugswort. "verdanken" verlangt Dativ: jemandem etwas verdanken.`,
      rationaleEn: `The case of the relative pronoun depends on the verb inside the relative clause, not on the noun it refers to. "verdanken" (to owe) takes the dative: "jemandem etwas verdanken" (to owe something to someone).`,
    },
    {
      level: "B1",
      focus: "Vorgangspassiv",
      focusEn: "Process passive (Vorgangspassiv)",
      prompt: `Ankündigung im Kurs.`,
      promptEn: `An announcement in class.`,
      sentence: `Die Prüfung ___ nächste Woche geschrieben.`,
      options: ["wird", "ist", "hat"],
      correctIndex: 0,
      rationale: `Das Vorgangspassiv bildet sich mit "werden" plus Partizip II. "ist geschrieben" wäre Zustandspassiv und würde bedeuten, dass die Prüfung bereits fertig vorliegt.`,
      rationaleEn: `The process passive is formed with "werden" plus the past participle. "ist geschrieben" would be a state passive and would mean the exam is already finished.`,
    },
    {
      level: "B1",
      focus: "Verben mit fester Präposition",
      focusEn: "Verbs with a fixed preposition",
      prompt: `Vorfreude ausdrücken.`,
      promptEn: `Expressing anticipation.`,
      sentence: `Ich freue mich schon ___ das lange Wochenende.`,
      options: ["auf", "über", "für"],
      correctIndex: 0,
      rationale: `"sich freuen auf" richtet sich auf etwas Zukünftiges, "sich freuen über" auf etwas bereits Eingetretenes. Die Präposition trägt hier die Zeitinformation.`,
      rationaleEn: `"sich freuen auf" (to look forward to) points to something in the future, while "sich freuen über" (to be pleased about) points to something that has already happened. The preposition itself carries the time information here.`,
    },
    // ---------------------------------------------------------------- B2
    {
      level: "B2",
      focus: "Konjunktiv II im irrealen Bedingungssatz",
      focusEn: "Konjunktiv II in unreal conditional clauses",
      prompt: `Ein Wunsch, der sich nicht erfüllt.`,
      promptEn: `A wish that won't come true.`,
      sentence: `Wenn ich mehr Zeit ___, würde ich jeden Tag lernen.`,
      options: ["hätte", "hatte", "habe"],
      correctIndex: 0,
      rationale: `Der irreale Bedingungssatz verlangt Konjunktiv II. "hatte" ist Indikativ Präteritum und beschreibt etwas tatsächlich Vergangenes – der Unterschied ist nur der Umlaut, die Bedeutung eine völlig andere.`,
      rationaleEn: `The unreal conditional requires Konjunktiv II. "hatte" is indicative simple past and describes something that actually happened – the difference is just the umlaut, but the meaning is entirely different.`,
    },
    {
      level: "B2",
      focus: "n-Deklination",
      focusEn: "Weak noun declension (n-Deklination)",
      prompt: `Bericht aus der Universität.`,
      promptEn: `A report from university.`,
      sentence: `Ich habe gestern lange mit dem ___ gesprochen.`,
      options: ["Student", "Studenten", "Studentem"],
      correctIndex: 1,
      rationale: `Eine kleine Gruppe maskuliner Nomen – Student, Kollege, Mensch, Nachbar – bekommt in allen Fällen außer dem Nominativ Singular ein -n. Sie wird beim Lernen fast immer übersehen.`,
      rationaleEn: `A small group of masculine nouns – Student, Kollege, Mensch, Nachbar – take an -n ending in every case except the nominative singular. Learners almost always overlook this group.`,
    },
    {
      level: "B2",
      focus: "Präposition, Konjunktion oder Adverb",
      focusEn: "Preposition, conjunction, or adverb",
      prompt: `Konzessive Verknüpfung.`,
      promptEn: `A concessive connection.`,
      sentence: `___ des schlechten Wetters hat Lenguini den Ausflug gemacht.`,
      options: ["Obwohl", "Trotzdem", "Trotz"],
      correctIndex: 2,
      rationale: `"Trotz" ist eine Präposition und steht mit dem Genitiv. "obwohl" leitet einen Nebensatz mit Verb am Ende ein, "trotzdem" ist ein Adverb im Hauptsatz. Drei Wörter, drei völlig verschiedene Satzbaupläne.`,
      rationaleEn: `"Trotz" (despite) is a preposition and takes the genitive. "obwohl" (although) introduces a subordinate clause with the verb at the end, and "trotzdem" (nevertheless) is an adverb in a main clause. Three words, three completely different sentence structures.`,
    },
    {
      level: "B2",
      focus: "Erweitertes Partizipialattribut",
      focusEn: "Extended participial attribute",
      prompt: `Welche Formulierung beschreibt einen Zug, der gerade losfährt?`,
      promptEn: `Which phrasing describes a train that is currently departing?`,
      options: [
        "der gerade abfahrende Zug",
        "der gerade abgefahrene Zug",
        "der gerade abzufahrende Zug",
      ],
      correctIndex: 0,
      rationale: `Das Partizip I beschreibt einen laufenden Vorgang, das Partizip II einen abgeschlossenen. Der Zug fährt gerade ab – er ist noch da.`,
      rationaleEn: `Partizip I describes an ongoing process, Partizip II a completed one. The train is departing right now – it's still there.`,
    },
    {
      level: "B2",
      focus: "Präpositionaladverbien",
      focusEn: "Pronominal adverbs (da-compounds)",
      prompt: `Verweis auf einen ganzen Sachverhalt.`,
      promptEn: `Referring back to an entire idea.`,
      sentence: `Es hängt ___ ab, wie viel du tatsächlich übst.`,
      options: ["von das", "davon", "dazu"],
      correctIndex: 1,
      rationale: `Bezieht sich eine Präposition nicht auf ein Nomen, sondern auf einen ganzen Nebensatz, verschmilzt sie zum Präpositionaladverb: von plus das ergibt davon. Ein reines "von das" existiert im Deutschen nicht.`,
      rationaleEn: `When a preposition doesn't refer to a noun but to an entire clause, it fuses into a pronominal adverb: "von" plus "das" becomes "davon". A bare "von das" doesn't exist in German.`,
    },
    // ---------------------------------------------------------------- C1
    {
      level: "C1",
      focus: "Konjunktiv I in der indirekten Rede",
      focusEn: "Konjunktiv I in reported speech",
      prompt: `Zeitungsmeldung über eine Aussage.`,
      promptEn: `A news report about a statement.`,
      sentence: `Der Minister erklärte, er ___ von den Vorgängen nichts gewusst.`,
      options: ["hat", "habe", "hätte"],
      correctIndex: 1,
      rationale: `Der Konjunktiv I markiert die indirekte Rede und hält den Sprecher aus der Wahrheitsfrage heraus. "hätte" würde zusätzlich Zweifel signalisieren, "hat" die Aussage als eigene übernehmen.`,
      rationaleEn: `Konjunktiv I marks reported speech and keeps the reporting speaker out of the question of truth. "hätte" would additionally signal doubt, while "hat" would make the claim the reporter's own.`,
    },
    {
      level: "C1",
      focus: "Nominalstil",
      focusEn: "Nominal style",
      prompt: `Welche Nominalisierung entspricht dem Satz "Nachdem er angekommen war, rief er sofort an."?`,
      promptEn: `Which nominalization corresponds to the sentence "Nachdem er angekommen war, rief er sofort an." ("After he had arrived, he called immediately.")?`,
      options: [
        "Bei seiner Ankunft rief er sofort an.",
        "Nach seiner Ankunft rief er sofort an.",
        "Während seiner Ankunft rief er sofort an.",
      ],
      correctIndex: 1,
      rationale: `"nachdem" markiert Vorzeitigkeit und wird zu "nach". "bei" und "während" würden Gleichzeitigkeit ausdrücken und damit die zeitliche Abfolge auflösen.`,
      rationaleEn: `"nachdem" (after) marks that one event preceded the other, and becomes "nach". "bei" and "während" (during) would express simultaneity and so erase the sequence of events.`,
    },
    {
      level: "C1",
      focus: "Passiversatzformen",
      focusEn: "Passive substitute constructions",
      prompt: `Was bedeutet der Satz "Das Problem lässt sich lösen."?`,
      promptEn: `What does the sentence "Das Problem lässt sich lösen." mean?`,
      options: [
        "Das Problem muss gelöst werden.",
        "Das Problem kann gelöst werden.",
        "Das Problem wurde bereits gelöst.",
      ],
      correctIndex: 1,
      rationale: `"sich lassen" plus Infinitiv ist eine Passiversatzform mit der Bedeutung einer Möglichkeit. Sie entspricht "kann gelöst werden", nicht "muss".`,
      rationaleEn: `"sich lassen" plus infinitive is a passive substitute construction expressing possibility. It corresponds to "can be solved", not "must be solved".`,
    },
    {
      level: "C1",
      focus: "Modalpartikeln",
      focusEn: "Modal particles",
      prompt: `Welche Partikel macht die Aufforderung freundlich und beiläufig?`,
      promptEn: `Which particle makes the request sound friendly and casual?`,
      sentence: `Komm ___ her, ich zeig dir was.`,
      options: ["mal", "ja", "eben"],
      correctIndex: 0,
      rationale: `"mal" entschärft eine Aufforderung zur beiläufigen Einladung. "ja" wirkt in dieser Position drohend, "eben" resigniert. Modalpartikeln tragen keine Wortbedeutung, sondern Haltung.`,
      rationaleEn: `"mal" softens a request into a casual invitation. "ja" sounds threatening in this position, "eben" sounds resigned. Modal particles carry no lexical meaning of their own – they carry attitude.`,
    },
    {
      level: "C1",
      focus: "Konzessive Konstruktion",
      focusEn: "Concessive construction",
      prompt: `Einräumung mit Verstärkung.`,
      promptEn: `An intensified concession.`,
      sentence: `So sehr er sich auch ___, er schaffte die Prüfung nicht.`,
      options: ["anstrengte", "anstrengen", "angestrengt"],
      correctIndex: 0,
      rationale: `Die Konstruktion "so … auch" bildet einen konzessiven Nebensatz mit finitem Verb am Ende. Sie gehört zum gehobenen Register und ersetzt "obwohl" mit zusätzlicher Verstärkung.`,
      rationaleEn: `The construction "so … auch" (however much...) forms a concessive subordinate clause with the finite verb at the end. It belongs to an elevated register and replaces "obwohl" (although) with extra emphasis.`,
    },
    // ---------------------------------------------------------------- C2
    {
      level: "C2",
      focus: "Litotes und Untertreibung",
      focusEn: "Litotes and understatement",
      prompt: `Ein Kollege sagt über einen Mitarbeiter: "Er ist nicht gerade fleißig." Was ist gemeint?`,
      promptEn: `A colleague says of an employee: "Er ist nicht gerade fleißig." ("He's not exactly hard-working.") What's meant?`,
      options: [
        "Er ist mäßig fleißig, aber in Ordnung.",
        "Er ist faul – höflich verpackt.",
        "Er ist fleißig, nur nicht immer.",
      ],
      correctIndex: 1,
      rationale: `"nicht gerade" ist keine Abschwächung, sondern eine verschärfende Untertreibung. Die Konstruktion sagt mehr aus als die direkte Aussage, weil sie den Hörer die Schlussfolgerung selbst ziehen lässt.`,
      rationaleEn: `"nicht gerade" (not exactly) isn't a softener but a sharpening understatement. The construction says more than a direct statement would, because it lets the listener draw the conclusion themselves.`,
    },
    {
      level: "C2",
      focus: "Kollokation",
      focusEn: "Collocation",
      prompt: `Welches Verb ist idiomatisch korrekt?`,
      promptEn: `Which verb is idiomatically correct?`,
      sentence: `Nach dem dritten Einwand ___ die Verhandlung ins Stocken.`,
      options: ["kam", "geriet", "wurde"],
      correctIndex: 1,
      rationale: `"ins Stocken geraten" ist eine feste Kollokation. Grammatisch wären andere Verben möglich, idiomatisch nicht – auf C2-Niveau entscheidet die Wortkombination, nicht die Regel.`,
      rationaleEn: `"ins Stocken geraten" (to grind to a halt) is a fixed collocation. Other verbs would be grammatically possible but not idiomatic – at C2 level, the word combination decides, not the rule.`,
    },
    {
      level: "C2",
      focus: "Bedeutungsunterschied scheinbar und anscheinend",
      focusEn: "Meaning difference: scheinbar vs. anscheinend",
      prompt: `Vermutung aufgrund von Indizien.`,
      promptEn: `A conclusion drawn from evidence.`,
      sentence: `Sein Mantel hängt noch da – ___ ist er noch im Haus.`,
      options: ["scheinbar", "anscheinend", "vermeintlich"],
      correctIndex: 1,
      rationale: `"anscheinend" bedeutet "wie es aussieht, vermutlich zutreffend". "scheinbar" bedeutet das Gegenteil: es sieht so aus, ist aber nicht so. Die Verwechslung ist selbst unter Muttersprachlern verbreitet.`,
      rationaleEn: `"anscheinend" (apparently) means "as it appears, probably true". "scheinbar" (seemingly) means the opposite: it looks that way but isn't. Even native speakers regularly mix the two up.`,
    },
    {
      level: "C2",
      focus: "Register in formeller Korrespondenz",
      focusEn: "Register in formal correspondence",
      prompt: `Welche Formulierung ist in einer E-Mail an eine unbekannte Professorin unangemessen?`,
      promptEn: `Which phrasing is inappropriate in an email to a professor you've never met?`,
      options: [
        "Ich erlaube mir, bei Ihnen nachzufragen, ob …",
        "Ich wollte mal kurz nachhaken, ob …",
        "Ich wende mich mit der Bitte an Sie, ob …",
      ],
      correctIndex: 1,
      rationale: `"mal kurz nachhaken" gehört ins mündlich-kollegiale Register. In der Erstansprache einer akademischen Autorität wirkt die Verkürzung nicht locker, sondern respektlos – Registerbruch ist auf C2 der eigentliche Fehler.`,
      rationaleEn: `"mal kurz nachhaken" (just check in real quick) belongs to a casual, spoken, collegial register. In a first message to an academic authority, the shortcut reads not as relaxed but as disrespectful – the register clash is the real mistake being tested at C2.`,
    },
    {
      level: "C2",
      focus: "Semantische Präzision",
      focusEn: "Semantic precision",
      prompt: `Zwei ähnliche Fremdwörter unterscheiden.`,
      promptEn: `Distinguishing two similar loanwords.`,
      sentence: `Das Verfahren ist zwar effektiv, aber keineswegs ___.`,
      options: ["effizient", "effektvoll", "affektiert"],
      correctIndex: 0,
      rationale: `"effektiv" heißt: es erreicht das Ziel. "effizient" heißt: es erreicht es mit vertretbarem Aufwand. Der Satz stellt genau diesen Gegensatz her – Wirksamkeit ohne Wirtschaftlichkeit.`,
      rationaleEn: `"effektiv" (effective) means: it achieves the goal. "effizient" (efficient) means: it achieves it with reasonable effort. The sentence sets up exactly this contrast – effectiveness without economy.`,
    },
  ]),
  nextFocus: {
    A1: ["Artikel systematisch mit dem Nomen lernen", "Satzklammer und Verbzweitstellung", "Akkusativ und Nominativ trennen"],
    A2: ["Perfekt mit sein und haben", "Wechselpräpositionen", "Modalverben und ihre Verneinung"],
    B1: ["Nebensatzstellung automatisieren", "Relativsätze in allen Kasus", "Verben mit fester Präposition"],
    B2: ["Konjunktiv II sicher einsetzen", "Passiv und Passiversatzformen", "n-Deklination und Genitivpräpositionen"],
    C1: ["Konjunktiv I in der indirekten Rede", "Nominalstil für akademisches Schreiben", "Modalpartikeln bewusst steuern"],
    C2: ["Register zwischen Nähe und Distanz", "Kollokationen statt Einzelvokabeln", "Idiomatik und implizite Bedeutung"],
  },
  nextFocusEn: {
    A1: ["Learning articles together with each noun, systematically", "The sentence bracket and verb-second position", "Telling accusative and nominative apart"],
    A2: ["Perfekt with sein and haben", "Two-way prepositions (Wechselpräpositionen)", "Modal verbs and how to negate them"],
    B1: ["Automating subordinate-clause word order", "Relative clauses in every case", "Verbs with fixed prepositions"],
    B2: ["Using Konjunktiv II with confidence", "Passive voice and passive substitute forms", "Weak noun declension and genitive prepositions"],
    C1: ["Konjunktiv I in reported speech", "Nominal style for academic writing", "Deploying modal particles deliberately"],
    C2: ["Register between closeness and distance", "Collocations instead of isolated vocabulary", "Idiomaticity and implied meaning"],
  },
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
      nameEn: "London",
      teaser: `Britisches Understatement und urbaner Sprachmix.`,
      teaserEn: `British understatement and an urban mix of accents.`,
      detail: `London vereint klar artikuliertes Standardenglisch mit unzähligen Akzenten – ideal, um britisches Englisch in seiner ganzen Bandbreite zu hören.`,
      detailEn: `London combines clearly articulated standard English with countless accents – an ideal place to hear the full range of British English.`,
      lat: 51.5072178,
      lng: -0.1275862,
      panorama: "/panorama/london.jpg",
    },
    {
      name: "New York",
      nameEn: "New York",
      teaser: `Amerikanisches Tempo und direkte Kommunikation.`,
      teaserEn: `American pace and direct communication.`,
      detail: `Der New Yorker Sprachstil ist schnell, direkt und informell – ein gutes Modell für lebendiges American English.`,
      detailEn: `New York's speech style is fast, direct, and informal – a great model for lively American English.`,
      lat: 40.7127753,
      lng: -74.0059728,
      panorama: "/panorama/newyork.jpg",
    },
    {
      name: "Sydney",
      nameEn: "Sydney",
      teaser: `Australischer Slang mit entspanntem Ton.`,
      teaserEn: `Australian slang with a relaxed tone.`,
      detail: `Australisches Englisch ist bekannt für seine eigene Umgangssprache und die entspannte, melodische Aussprache.`,
      detailEn: `Australian English is known for its own slang and its relaxed, melodic pronunciation.`,
      lat: -33.8622503,
      lng: 151.207684,
      panorama: "/panorama/sydney.jpg",
    },
    {
      name: "Dublin",
      nameEn: "Dublin",
      teaser: `Irischer Rhythmus und poetische Sprachlust.`,
      teaserEn: `Irish rhythm and a love of poetic language.`,
      detail: `Der irische Sprachrhythmus und viele bildhafte Redewendungen zeigen, wie musikalisch Englisch klingen kann.`,
      detailEn: `The Irish speech rhythm and many vivid turns of phrase show just how musical English can sound.`,
      lat: 53.3498053,
      lng: -6.2603097,
      panorama: "/panorama/dublin.jpg",
    },
  ]),
  placement: bank("en-p", [
    // ---------------------------------------------------------------- A1
    {
      level: "A1",
      focus: "Third person singular -s",
      focusEn: "Third person singular -s",
      prompt: `Lenguini stellt eine Kollegin vor.`,
      promptEn: `Lenguini introduces a colleague.`,
      sentence: `She ___ at a language school in Berlin.`,
      options: ["work", "works", "working"],
      correctIndex: 1,
      rationale: `In der dritten Person Singular bekommt das Verb im Present Simple ein -s. Das fehlende -s ist der häufigste Fehler deutschsprachiger Lernender überhaupt.`,
      rationaleEn: `In the third person singular, the Present Simple verb takes an -s. The missing -s is the single most common mistake German-speaking learners make.`,
    },
    {
      level: "A1",
      focus: "Unbestimmter Artikel a und an",
      focusEn: "Indefinite article a vs. an",
      prompt: `Berufsbezeichnung.`,
      promptEn: `Naming a profession.`,
      sentence: `Lenguini is ___ English teacher.`,
      options: ["a", "an", "the"],
      correctIndex: 1,
      rationale: `"an" steht vor Vokal-LAUTEN, nicht vor Vokal-Buchstaben. "English" beginnt gesprochen mit einem Vokal, also "an".`,
      rationaleEn: `"an" is used before vowel SOUNDS, not vowel letters. "English" starts with a vowel sound when spoken, so it takes "an".`,
    },
    {
      level: "A1",
      focus: "there is und there are",
      focusEn: "there is vs. there are",
      prompt: `Beschreibung eines Zimmers.`,
      promptEn: `Describing a room.`,
      sentence: `___ two cats on the sofa.`,
      options: ["There is", "There are", "It are"],
      correctIndex: 1,
      rationale: `Bei Pluralsubjekten steht "there are". Das deutsche "es gibt" bleibt unverändert, das englische Äquivalent richtet sich nach der Zahl.`,
      rationaleEn: `Plural subjects take "there are". German "es gibt" never changes form, but its English equivalent has to agree with number.`,
    },
    {
      level: "A1",
      focus: "Fragebildung mit do",
      focusEn: "Question formation with do",
      prompt: `Frage an eine fremde Person.`,
      promptEn: `A question to a stranger.`,
      sentence: `___ you speak German?`,
      options: ["Are", "Do", "Have"],
      correctIndex: 1,
      rationale: `Vollverben brauchen im Present Simple das Hilfsverb "do" zur Fragebildung. Die deutsche Wortstellung lässt sich nicht direkt übertragen.`,
      rationaleEn: `Main verbs need the auxiliary "do" to form questions in the Present Simple. German word order can't be carried over directly here.`,
    },
    {
      level: "A1",
      focus: "Possessivbegleiter",
      focusEn: "Possessive determiners",
      prompt: `Etwas zeigen.`,
      promptEn: `Pointing something out.`,
      sentence: `This is ___ notebook, not yours.`,
      options: ["my", "mine", "me"],
      correctIndex: 0,
      rationale: `"my" steht vor dem Nomen, "mine" ersetzt es. Der Satz nennt das Nomen, also braucht er die begleitende Form.`,
      rationaleEn: `"my" stands before the noun, while "mine" replaces it. The sentence names the noun, so it needs the accompanying form.`,
    },
    // ---------------------------------------------------------------- A2
    {
      level: "A2",
      focus: "Past Simple unregelmäßiger Verben",
      focusEn: "Past Simple of irregular verbs",
      prompt: `Rückblick auf eine Reise.`,
      promptEn: `Looking back on a trip.`,
      sentence: `We ___ to London last summer.`,
      options: ["goed", "went", "have gone"],
      correctIndex: 1,
      rationale: `"go" ist unregelmäßig: go, went, gone. Die Zeitangabe "last summer" schließt zudem das Present Perfect aus.`,
      rationaleEn: `"go" is irregular: go, went, gone. The time expression "last summer" also rules out the Present Perfect.`,
    },
    {
      level: "A2",
      focus: "Komparativ kurzer Adjektive",
      focusEn: "Comparative of short adjectives",
      prompt: `Zwei Sprachen im Vergleich.`,
      promptEn: `Comparing two languages.`,
      sentence: `For me, English is ___ than German.`,
      options: ["more easy", "easier", "easyer"],
      correctIndex: 1,
      rationale: `Zweisilbige Adjektive auf -y steigern mit -er, wobei y zu i wird. "more" bleibt den längeren Adjektiven vorbehalten.`,
      rationaleEn: `Two-syllable adjectives ending in -y form the comparative with -er, with y changing to i. "more" is reserved for longer adjectives.`,
    },
    {
      level: "A2",
      focus: "going to bei sichtbaren Anzeichen",
      focusEn: "going to for visible evidence",
      prompt: `Blick zum Himmel.`,
      promptEn: `Looking up at the sky.`,
      sentence: `Look at those clouds – it ___ rain.`,
      options: ["will", "is going to", "would"],
      correctIndex: 1,
      rationale: `"going to" nutzt man bei sichtbaren Anzeichen im Hier und Jetzt, "will" bei spontanen Entscheidungen oder reinen Vermutungen. Die Wolken sind das Indiz.`,
      rationaleEn: `"going to" is used for visible evidence in the here and now, "will" for spontaneous decisions or plain predictions. The clouds are the visible evidence.`,
    },
    {
      level: "A2",
      focus: "some und any",
      focusEn: "some vs. any",
      prompt: `Verneinter Satz.`,
      promptEn: `A negative sentence.`,
      sentence: `Sorry, I don't have ___ time today.`,
      options: ["some", "any", "no any"],
      correctIndex: 1,
      rationale: `In verneinten Sätzen und Fragen steht "any", in bejahenden Aussagen "some". Doppelte Verneinung gilt im Standardenglisch als falsch.`,
      rationaleEn: `Negative sentences and questions take "any", positive statements take "some". Double negation is considered incorrect in standard English.`,
    },
    {
      level: "A2",
      focus: "Zeitpräpositionen",
      focusEn: "Prepositions of time",
      prompt: `Terminabsprache.`,
      promptEn: `Arranging an appointment.`,
      sentence: `The lesson starts ___ eight o'clock ___ Monday.`,
      options: ["at / on", "on / at", "in / on"],
      correctIndex: 0,
      rationale: `"at" für Uhrzeiten, "on" für Tage und Daten, "in" für Monate und Jahre. Das Deutsche nutzt für alle drei "um" oder "am" – die Unterscheidung muss neu gelernt werden.`,
      rationaleEn: `"at" for clock times, "on" for days and dates, "in" for months and years. German uses "um" or "am" for all three, so this distinction has to be learned from scratch.`,
    },
    // ---------------------------------------------------------------- B1
    {
      level: "B1",
      focus: "Present Perfect und Past Simple",
      focusEn: "Present Perfect vs. Past Simple",
      prompt: `Welcher Satz ist korrekt?`,
      promptEn: `Which sentence is correct?`,
      options: [
        "I have seen him yesterday.",
        "I saw him yesterday.",
        "I have saw him yesterday.",
      ],
      correctIndex: 1,
      rationale: `Eine abgeschlossene Zeitangabe wie "yesterday" schließt das Present Perfect aus. Das deutsche Perfekt kennt diese Einschränkung nicht – daher der hartnäckige Fehler.`,
      rationaleEn: `A finished time expression like "yesterday" rules out the Present Perfect. The German Perfekt has no such restriction, which is why this mistake is so persistent.`,
    },
    {
      level: "B1",
      focus: "since und for",
      focusEn: "since vs. for",
      prompt: `Dauer und Zeitpunkt.`,
      promptEn: `Duration vs. a point in time.`,
      sentence: `I've been living in Cologne ___ 2019.`,
      options: ["since", "for", "from"],
      correctIndex: 0,
      rationale: `"since" nennt den Startpunkt, "for" die Zeitspanne: since 2019, for six years. Deutsch verwendet in beiden Fällen "seit".`,
      rationaleEn: `"since" names the starting point, "for" the length of time: since 2019, for six years. German uses "seit" for both, so this distinction needs separate attention.`,
    },
    {
      level: "B1",
      focus: "First Conditional",
      focusEn: "First Conditional",
      prompt: `Realistische Bedingung.`,
      promptEn: `A realistic condition.`,
      sentence: `If it rains tomorrow, we ___ at home.`,
      options: ["will stay", "would stay", "will have stayed"],
      correctIndex: 0,
      rationale: `Im realen Bedingungssatz steht nach "if" das Präsens, im Hauptsatz "will". Ein "will" im if-Satz selbst ist der klassische Fehler.`,
      rationaleEn: `In a real conditional, the present tense follows "if" and "will" goes in the main clause. Putting "will" inside the if-clause itself is the classic mistake.`,
    },
    {
      level: "B1",
      focus: "used to für vergangene Gewohnheiten",
      focusEn: "used to for past habits",
      prompt: `Etwas, das früher galt.`,
      promptEn: `Something that used to be true.`,
      sentence: `I ___ smoke, but I gave up three years ago.`,
      options: ["used to", "am used to", "use to"],
      correctIndex: 0,
      rationale: `"used to" plus Infinitiv beschreibt eine beendete Gewohnheit. "be used to" plus -ing bedeutet dagegen "gewohnt sein an" – ein völlig anderer Sachverhalt.`,
      rationaleEn: `"used to" plus infinitive describes a habit that has ended. "be used to" plus -ing, by contrast, means "to be accustomed to" – a completely different meaning.`,
    },
    {
      level: "B1",
      focus: "Indirekte Rede und backshift",
      focusEn: "Reported speech and backshift",
      prompt: `Wiedergabe einer Aussage.`,
      promptEn: `Reporting what someone said.`,
      sentence: `He said he ___ tired and wanted to leave.`,
      options: ["is", "was", "has been"],
      correctIndex: 1,
      rationale: `Steht das einleitende Verb in der Vergangenheit, rückt die Zeitform der wiedergegebenen Aussage eine Stufe zurück. Deutsch nutzt stattdessen den Konjunktiv.`,
      rationaleEn: `When the reporting verb is in the past, the tense of the reported statement shifts back one step ("backshift"). German uses the subjunctive (Konjunktiv) for this instead.`,
    },
    // ---------------------------------------------------------------- B2
    {
      level: "B2",
      focus: "Third Conditional",
      focusEn: "Third Conditional",
      prompt: `Irreale Bedingung in der Vergangenheit.`,
      promptEn: `An unreal condition in the past.`,
      sentence: `If I had known you were in town, I ___ you.`,
      options: ["would call", "would have called", "will have called"],
      correctIndex: 1,
      rationale: `Der Third Conditional verbindet "had" plus Partizip im if-Satz mit "would have" plus Partizip im Hauptsatz. Beide Hälften müssen in die Vergangenheit zeigen.`,
      rationaleEn: `The Third Conditional pairs "had" plus past participle in the if-clause with "would have" plus past participle in the main clause. Both halves must point to the past.`,
    },
    {
      level: "B2",
      focus: "Gerund und Infinitiv mit Bedeutungswechsel",
      focusEn: "Gerund vs. infinitive with a change of meaning",
      prompt: `Was bedeutet "I stopped drinking coffee."?`,
      promptEn: `What does "I stopped drinking coffee." mean?`,
      options: [
        "Ich habe angehalten, um Kaffee zu trinken.",
        "Ich habe aufgehört, Kaffee zu trinken.",
        "Ich habe vergessen, Kaffee zu trinken.",
      ],
      correctIndex: 1,
      rationale: `"stop" plus -ing bedeutet aufhören, "stop" plus to bedeutet anhalten, um etwas zu tun. Bei remember, forget und try wirkt derselbe Mechanismus.`,
      rationaleEn: `"stop" plus -ing means to quit doing something, while "stop" plus to-infinitive means to pause in order to do something else. The same mechanism applies to remember, forget, and try.`,
    },
    {
      level: "B2",
      focus: "Passiv mit Verben des Sagens",
      focusEn: "Passive with reporting verbs",
      prompt: `Unpersönliche Zuschreibung.`,
      promptEn: `An impersonal attribution.`,
      sentence: `He is said ___ one of the best translators in the field.`,
      options: ["to be", "being", "that he is"],
      correctIndex: 0,
      rationale: `Nach dem Passiv von say, believe und think folgt der Infinitiv mit "to". Die Konstruktion erlaubt es, eine Behauptung wiederzugeben, ohne sie sich zuzuschreiben.`,
      rationaleEn: `The passive of say, believe, and think is followed by the to-infinitive. This construction lets you report a claim without endorsing it yourself.`,
    },
    {
      level: "B2",
      focus: "Phrasal Verbs",
      focusEn: "Phrasal verbs",
      prompt: `Einen Termin verschieben.`,
      promptEn: `Postponing an appointment.`,
      sentence: `The meeting was put ___ until Friday.`,
      options: ["out", "off", "up"],
      correctIndex: 1,
      rationale: `"put off" heißt verschieben, "put up" beherbergen, "put out" löschen. Die Partikel trägt die gesamte Bedeutung – das Verb allein sagt fast nichts.`,
      rationaleEn: `"put off" means to postpone, "put up" means to accommodate, "put out" means to extinguish. The particle carries the entire meaning – the verb alone says almost nothing.`,
    },
    {
      level: "B2",
      focus: "Kollokation mit make",
      focusEn: "Collocation with make",
      prompt: `Feste Verbindung.`,
      promptEn: `A fixed combination.`,
      sentence: `She ___ a strong case for changing the schedule.`,
      options: ["did", "made", "took"],
      correctIndex: 1,
      rationale: `"make a case" ist die feste Verbindung für ein Argument darlegen. Kollokationen folgen keiner Regel – sie werden als Einheit gelernt oder gar nicht.`,
      rationaleEn: `"make a case" is the fixed collocation for laying out an argument. Collocations don't follow a rule – you either learn them as a unit or not at all.`,
    },
    // ---------------------------------------------------------------- C1
    {
      level: "C1",
      focus: "Inversion nach negativen Adverbien",
      focusEn: "Inversion after negative adverbs",
      prompt: `Betonter Satzanfang.`,
      promptEn: `An emphatic sentence opening.`,
      sentence: `Rarely ___ such a convincing performance.`,
      options: ["I have seen", "have I seen", "did I have seen"],
      correctIndex: 1,
      rationale: `Steht ein negatives oder einschränkendes Adverb am Satzanfang – rarely, seldom, never, hardly – folgt die Inversion wie in einer Frage. Sie hebt den Satz stilistisch deutlich an.`,
      rationaleEn: `When a negative or limiting adverb opens the sentence – rarely, seldom, never, hardly – question-style inversion follows. It noticeably raises the sentence's register.`,
    },
    {
      level: "C1",
      focus: "Mandative Subjunctive",
      focusEn: "Mandative subjunctive",
      prompt: `Nachdrückliche Forderung.`,
      promptEn: `An emphatic demand.`,
      sentence: `The committee insisted that he ___ present at the hearing.`,
      options: ["is", "be", "was"],
      correctIndex: 1,
      rationale: `Nach insist, demand, recommend und suggest steht die Grundform ohne Anpassung an die Person. Im britischen Englisch ist "should be" die verbreitete Alternative.`,
      rationaleEn: `After insist, demand, recommend, and suggest, the base form is used without agreement for person. In British English, "should be" is the common alternative.`,
    },
    {
      level: "C1",
      focus: "would rather mit zweitem Subjekt",
      focusEn: "would rather with a second subject",
      prompt: `Höflicher Wunsch an eine andere Person.`,
      promptEn: `A polite wish directed at someone else.`,
      sentence: `I'd rather you ___ that in front of the clients.`,
      options: ["don't say", "didn't say", "wouldn't say"],
      correctIndex: 1,
      rationale: `"would rather" mit einem zweiten Subjekt verlangt die Vergangenheitsform, obwohl Gegenwart gemeint ist. Die Distanz der Zeitform erzeugt die Höflichkeit.`,
      rationaleEn: `"would rather" with a second subject requires the past tense form, even though the present is meant. The distance created by the past tense is what produces the politeness.`,
    },
    {
      level: "C1",
      focus: "Cleft sentences",
      focusEn: "Cleft sentences",
      prompt: `Welcher Satz hebt gezielt den ORT hervor?`,
      promptEn: `Which sentence specifically emphasizes the PLACE?`,
      options: [
        "It was in Dublin that she finally found her voice.",
        "It was she who finally found her voice in Dublin.",
        "What she found in Dublin was her voice.",
      ],
      correctIndex: 0,
      rationale: `Die Spaltsatz-Konstruktion stellt genau das Element zwischen "It was" und "that", das betont werden soll. Verschiebt man das Element, verschiebt sich der Fokus.`,
      rationaleEn: `The cleft-sentence construction places exactly the element to be emphasized between "It was" and "that". Move a different element there, and the focus shifts with it.`,
    },
    {
      level: "C1",
      focus: "Konzessive Konstruktionen",
      focusEn: "Concessive constructions",
      prompt: `Einräumung im gehobenen Register.`,
      promptEn: `A concession in an elevated register.`,
      sentence: `___ he tried, he could not convince the board.`,
      options: ["However hard", "How hard", "Whatever hard"],
      correctIndex: 0,
      rationale: `"however" plus Adjektiv oder Adverb bildet die konzessive Formel "wie sehr auch". "how" leitet dagegen eine Frage ein und funktioniert hier nicht.`,
      rationaleEn: `"however" plus adjective or adverb forms the concessive formula "no matter how". "how" alone introduces a question and doesn't work here.`,
    },
    // ---------------------------------------------------------------- C2
    {
      level: "C2",
      focus: "Understatement und Implikatur",
      focusEn: "Understatement and implicature",
      prompt: `Eine britische Kollegin sagt zu deinem Entwurf: "That's an interesting choice." Was ist wahrscheinlich gemeint?`,
      promptEn: `A British colleague says of your draft: "That's an interesting choice." What is probably meant?`,
      options: [
        "Sie findet den Entwurf spannend.",
        "Sie hält den Entwurf für fragwürdig.",
        "Sie hat keine Meinung dazu.",
      ],
      correctIndex: 1,
      rationale: `Im britischen Register ist "interesting" in dieser Position ein höflich verpackter Einwand. Wer die Aussage wörtlich nimmt, überhört die eigentliche Botschaft komplett.`,
      rationaleEn: `In British register, "interesting" in this position is a politely wrapped objection. Taking the statement literally means missing the real message entirely.`,
    },
    {
      level: "C2",
      focus: "Euphemismus",
      focusEn: "Euphemism",
      prompt: `Was bedeutet "He was rather economical with the truth."?`,
      promptEn: `What does "He was rather economical with the truth." mean?`,
      options: [
        "Er war sparsam mit Worten.",
        "Er hat gelogen.",
        "Er hat die Wahrheit verteidigt.",
      ],
      correctIndex: 1,
      rationale: `Die Wendung ist ein bekannter Euphemismus für Lügen, geprägt in einem britischen Gerichtsverfahren. Die Höflichkeit der Formulierung verschärft den Vorwurf, statt ihn zu mildern.`,
      rationaleEn: `The phrase is a well-known euphemism for lying, coined during a British court case. The politeness of the wording sharpens the accusation rather than softening it.`,
    },
    {
      level: "C2",
      focus: "Semantische Präzision",
      focusEn: "Semantic precision",
      prompt: `Ein unparteiischer Schiedsrichter.`,
      promptEn: `An impartial referee.`,
      sentence: `A good referee must remain entirely ___ .`,
      options: ["uninterested", "disinterested", "not interested"],
      correctIndex: 1,
      rationale: `"disinterested" heißt unparteiisch, ohne eigenes Interesse am Ausgang. "uninterested" heißt gelangweilt. Die Verwechslung kehrt die Aussage ins Absurde.`,
      rationaleEn: `"disinterested" means impartial, with no personal stake in the outcome. "uninterested" means bored. Mixing the two up turns the sentence absurd.`,
    },
    {
      level: "C2",
      focus: "Kollokation von Intensivierern",
      focusEn: "Collocation of intensifiers",
      prompt: `Welcher Intensivierer passt?`,
      promptEn: `Which intensifier fits?`,
      sentence: `The allegations turned out to be ___ unfounded.`,
      options: ["highly", "wholly", "strongly"],
      correctIndex: 1,
      rationale: `"unfounded" ist ein absoluter Begriff und verträgt nur absolute Intensivierer: wholly, entirely, completely. Graduelle wie "highly" kollidieren mit der Bedeutung.`,
      rationaleEn: `"unfounded" is an absolute term and only pairs with absolute intensifiers: wholly, entirely, completely. Gradable ones like "highly" clash with its meaning.`,
    },
    {
      level: "C2",
      focus: "Register in formeller Korrespondenz",
      focusEn: "Register in formal correspondence",
      prompt: `Welche Formulierung ist in einer Bewerbung an eine unbekannte Personalabteilung unangemessen?`,
      promptEn: `Which phrasing is inappropriate in a job application to an HR department you don't know?`,
      options: [
        "I would welcome the opportunity to discuss my application.",
        "Just wanted to check in about my application.",
        "I should be glad to provide any further information.",
      ],
      correctIndex: 1,
      rationale: `"just wanted to check in" gehört ins kollegiale Register unter Bekannten. In der Erstansprache signalisiert die Verkürzung fehlende Distanzkompetenz – der eigentliche C2-Prüfgegenstand.`,
      rationaleEn: `"just wanted to check in" belongs to a casual, collegial register between people who already know each other. In a first message, this shorthand signals a lack of register awareness – which is the real thing being tested at C2.`,
    },
  ]),
  nextFocus: {
    A1: ["Third person -s automatisieren", "Fragebildung mit do und did", "Zeitpräpositionen at, on, in"],
    A2: ["Unregelmäßige Verben in Gruppen", "will und going to trennen", "some, any und ihre Zusammensetzungen"],
    B1: ["Present Perfect sicher abgrenzen", "Conditionals I und II", "Phrasal Verbs im Alltag"],
    B2: ["Third Conditional und Mixed Conditionals", "Gerund und Infinitiv mit Bedeutungswechsel", "Passiv mit Verben des Sagens"],
    C1: ["Inversion für stilistische Hervorhebung", "Cleft sentences zur Fokussierung", "Konzessive Formeln im formellen Register"],
    C2: ["Britisches Understatement entschlüsseln", "Kollokation von Intensivierern", "Register zwischen formell und kollegial"],
  },
  nextFocusEn: {
    A1: ["Automating the third person -s", "Question formation with do and did", "Prepositions of time: at, on, in"],
    A2: ["Irregular verbs in groups", "Telling will and going to apart", "some, any, and their compounds"],
    B1: ["Confidently separating the Present Perfect from the Past Simple", "Conditionals I and II", "Everyday phrasal verbs"],
    B2: ["Third Conditional and mixed conditionals", "Gerund vs. infinitive with a change of meaning", "Passive with reporting verbs"],
    C1: ["Inversion for stylistic emphasis", "Cleft sentences for focus", "Concessive formulas in a formal register"],
    C2: ["Decoding British understatement", "Collocation of intensifiers", "Register between formal and collegial"],
  },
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
      nameEn: "Madrid",
      teaser: `Kastilisches Spanisch und pulsierendes Stadtleben.`,
      teaserEn: `Castilian Spanish and pulsing city life.`,
      detail: `In Madrid hört man ein besonders klares kastilisches Spanisch – oft der Ausgangspunkt für Lernende.`,
      detailEn: `Madrid is home to a particularly clear Castilian Spanish – often the starting point for learners.`,
      lat: 40.4167279,
      lng: -3.7032905,
      panorama: "/panorama/madrid.jpg",
    },
    {
      name: "Barcelona",
      nameEn: "Barcelona",
      teaser: `Katalanischer Einfluss und mediterranes Flair.`,
      teaserEn: `Catalan influence and Mediterranean flair.`,
      detail: `Neben Spanisch prägt Katalanisch den Alltag – ein spannender Einblick in Spaniens Mehrsprachigkeit.`,
      detailEn: `Alongside Spanish, Catalan shapes everyday life here – a fascinating glimpse into Spain's multilingualism.`,
      lat: 41.3874374,
      lng: 2.1686496,
      panorama: "/panorama/barcelona.jpg",
    },
    {
      name: "Andalusien (Sevilla)",
      nameEn: "Andalusia (Seville)",
      teaser: `Flamenco-Rhythmus und südlicher Akzent.`,
      teaserEn: `Flamenco rhythm and a southern accent.`,
      detail: `Der andalusische Akzent verschluckt oft Endsilben – eine Herausforderung und ein Genuss zugleich.`,
      detailEn: `The Andalusian accent often swallows word endings – a challenge and a pleasure at the same time.`,
      lat: 37.3890924,
      lng: -5.9844589,
      panorama: "/panorama/sevilla.jpg",
    },
    {
      name: "Lateinamerika (Buenos Aires)",
      nameEn: "Latin America (Buenos Aires)",
      teaser: `Voseo, Tango und eigener Klang.`,
      teaserEn: `Voseo, tango, and a sound all its own.`,
      detail: `Statt "tú" sagt man "vos" – ein Beispiel für die enorme Vielfalt des Spanischen auf zwei Kontinenten.`,
      detailEn: `Instead of "tú", people say "vos" – one example of the enormous diversity of Spanish across two continents.`,
      lat: -34.6036739,
      lng: -58.3821215,
      panorama: "/panorama/buenosaires.jpg",
    },
  ]),
  placement: bank("es-p", [
    // ---------------------------------------------------------------- A1
    {
      level: "A1",
      focus: "ser für Herkunft",
      focusEn: "ser for origin",
      prompt: `Lenguini stellt sich vor.`,
      promptEn: `Lenguini introduces himself.`,
      sentence: `Yo ___ de Alemania.`,
      options: ["soy", "estoy", "es"],
      correctIndex: 0,
      rationale: `Herkunft, Identität und Beruf verlangen "ser". "estar" beschreibt Zustände und Orte – wer hier "estoy" sagt, behauptet, sich gerade in Deutschland zu befinden.`,
      rationaleEn: `Origin, identity, and profession all take "ser". "estar" describes states and locations – saying "estoy" here would claim you're currently located in Germany, not that you're from there.`,
    },
    {
      level: "A1",
      focus: "Genus bei Ausnahmen auf -ma",
      focusEn: "Gender exceptions ending in -ma",
      prompt: `Ein häufiges Wort mit unerwartetem Artikel.`,
      promptEn: `A common word with an unexpected article.`,
      sentence: `___ problema es muy difícil.`,
      options: ["La", "El", "Lo"],
      correctIndex: 1,
      rationale: `Nomen griechischen Ursprungs auf -ma sind maskulin: el problema, el tema, el sistema. Die Endung -a führt hier in die Irre.`,
      rationaleEn: `Nouns of Greek origin ending in -ma are masculine: el problema, el tema, el sistema. The -a ending is misleading here.`,
    },
    {
      level: "A1",
      focus: "Altersangabe mit tener",
      focusEn: "Expressing age with tener",
      prompt: `Nach dem Alter gefragt.`,
      promptEn: `Asked about your age.`,
      sentence: `Tengo veinticinco ___.`,
      options: ["años", "viejo", "edad"],
      correctIndex: 0,
      rationale: `Das Alter wird mit "tener … años" ausgedrückt, nicht mit "sein". Spanisch denkt Alter als Besitz, nicht als Eigenschaft.`,
      rationaleEn: `Age is expressed with "tener … años" (literally "to have ... years"), not with "to be". Spanish treats age as something you have, not something you are.`,
    },
    {
      level: "A1",
      focus: "Reflexivpronomen in der Frage",
      focusEn: "Reflexive pronoun in a question",
      prompt: `Nach dem Namen fragen.`,
      promptEn: `Asking for someone's name.`,
      sentence: `¿Cómo ___ llamas?`,
      options: ["se", "te", "me"],
      correctIndex: 1,
      rationale: `"llamarse" ist reflexiv, das Pronomen richtet sich nach der angesprochenen Person: te llamas. "me llamo" wäre die Antwort, nicht die Frage.`,
      rationaleEn: `"llamarse" (to be called) is reflexive, and the pronoun matches the person being addressed: te llamas. "me llamo" would be the answer, not the question.`,
    },
    {
      level: "A1",
      focus: "Konjugation der ersten Person Plural",
      focusEn: "First person plural conjugation",
      prompt: `Über die eigene Lerngruppe.`,
      promptEn: `Talking about your own study group.`,
      sentence: `Nosotros ___ español todos los martes.`,
      options: ["hablamos", "hablan", "habláis"],
      correctIndex: 0,
      rationale: `Die Endung -amos gehört zu "nosotros". Spanisch markiert die Person so deutlich im Verb, dass das Subjektpronomen meist wegfällt.`,
      rationaleEn: `The ending -amos belongs to "nosotros" (we). Spanish marks person so clearly on the verb that the subject pronoun is usually dropped altogether.`,
    },
    // ---------------------------------------------------------------- A2
    {
      level: "A2",
      focus: "Indefinido unregelmäßiger Verben",
      focusEn: "Indefinido (preterite) of irregular verbs",
      prompt: `Bericht über gestern.`,
      promptEn: `A report about yesterday.`,
      sentence: `Ayer ___ a Madrid en tren.`,
      options: ["fui", "iba", "voy"],
      correctIndex: 0,
      rationale: `"ayer" markiert eine abgeschlossene Handlung, also Indefinido. "ir" und "ser" teilen sich im Indefinido dieselbe unregelmäßige Form: fui.`,
      rationaleEn: `"ayer" (yesterday) marks a completed action, so the Indefinido (preterite) is needed. "ir" and "ser" share the same irregular Indefinido form: fui.`,
    },
    {
      level: "A2",
      focus: "Konstruktion mit gustar",
      focusEn: "Constructions with gustar",
      prompt: `Vorlieben ausdrücken.`,
      promptEn: `Expressing a preference.`,
      sentence: `Me ___ mucho los libros de historia.`,
      options: ["gusta", "gustan", "gusto"],
      correctIndex: 1,
      rationale: `Bei "gustar" ist das Gefallende das Subjekt, nicht die Person. Im Plural richtet sich das Verb nach den Büchern: gustan.`,
      rationaleEn: `With "gustar" (to please), the thing being liked is the grammatical subject, not the person. In the plural, the verb agrees with the books: gustan.`,
    },
    {
      level: "A2",
      focus: "por und para",
      focusEn: "por vs. para",
      prompt: `Ein Geschenk überreichen.`,
      promptEn: `Giving someone a gift.`,
      sentence: `Este regalo es ___ ti.`,
      options: ["por", "para", "a"],
      correctIndex: 1,
      rationale: `"para" nennt Empfänger, Ziel und Zweck, "por" Grund, Tausch und Weg. Deutsch verwendet für beides "für" – daher die anhaltende Verwechslung.`,
      rationaleEn: `"para" marks a recipient, goal, or purpose, while "por" marks a reason, exchange, or route. German uses "für" for both, which is why the two keep getting mixed up.`,
    },
    {
      level: "A2",
      focus: "hay und estar",
      focusEn: "hay vs. estar",
      prompt: `Etwas Unbestimmtes verorten.`,
      promptEn: `Locating something unspecified.`,
      sentence: `___ un banco en la esquina.`,
      options: ["Hay", "Está", "Es"],
      correctIndex: 0,
      rationale: `"hay" führt Unbestimmtes ein, "estar" verortet bereits Bekanntes. Der Artikel verrät, welches von beiden gebraucht wird.`,
      rationaleEn: `"hay" (there is/are) introduces something unspecified, while "estar" locates something already known. The article gives away which one is needed.`,
    },
    {
      level: "A2",
      focus: "estar bei veränderlichen Zuständen",
      focusEn: "estar for temporary states",
      prompt: `Klage im Restaurant.`,
      promptEn: `A complaint at a restaurant.`,
      sentence: `Camarero, la sopa ___ fría.`,
      options: ["es", "está", "hay"],
      correctIndex: 1,
      rationale: `"está fría" beschreibt einen unerwarteten Zustand – die Suppe ist kalt geworden. "es fría" würde bedeuten, dass sie ihrer Natur nach kalt serviert wird.`,
      rationaleEn: `"está fría" describes an unexpected state – the soup has gone cold. "es fría" would mean it's a cold soup by nature, served cold on purpose.`,
    },
    // ---------------------------------------------------------------- B1
    {
      level: "B1",
      focus: "Imperfecto für Gewohnheiten",
      focusEn: "Imperfecto for habits",
      prompt: `Erinnerung an die Kindheit.`,
      promptEn: `A childhood memory.`,
      sentence: `Cuando era niño, ___ en Sevilla todos los veranos.`,
      options: ["viví", "vivía", "he vivido"],
      correctIndex: 1,
      rationale: `Wiederkehrende Gewohnheiten und Hintergrundbeschreibungen der Vergangenheit stehen im Imperfecto. Das Indefinido würde ein einmaliges, abgeschlossenes Ereignis markieren.`,
      rationaleEn: `Recurring habits and background description in the past take the Imperfecto. The Indefinido would mark a single, completed event instead.`,
    },
    {
      level: "B1",
      focus: "Subjuntivo nach Wunschausdrücken",
      focusEn: "Subjuntivo after expressions of hope",
      prompt: `Gute Wünsche.`,
      promptEn: `Wishing someone well.`,
      sentence: `Espero que ___ bien en el examen.`,
      options: ["estás", "estés", "estarás"],
      correctIndex: 1,
      rationale: `Ausdrücke des Wunsches, des Zweifels und der Emotion lösen nach "que" den Subjuntivo aus. Der Sprecher äußert eine Hoffnung, keine Tatsache.`,
      rationaleEn: `Expressions of hope, doubt, and emotion trigger the Subjuntivo after "que". The speaker is voicing a hope, not stating a fact.`,
    },
    {
      level: "B1",
      focus: "Pronomenfolge",
      focusEn: "Pronoun order",
      prompt: `Zwei Pronomen kombinieren.`,
      promptEn: `Combining two pronouns.`,
      sentence: `¿El libro? Ya ___ di ayer.`,
      options: ["le lo", "se lo", "lo le"],
      correctIndex: 1,
      rationale: `Treffen zwei Pronomen der dritten Person aufeinander, wird "le" zu "se". Die Reihenfolge ist immer indirekt vor direkt: se lo.`,
      rationaleEn: `When two third-person pronouns meet, "le" turns into "se". The order is always indirect before direct: se lo.`,
    },
    {
      level: "B1",
      focus: "Futuro simple",
      focusEn: "Futuro simple",
      prompt: `Plan für morgen.`,
      promptEn: `A plan for tomorrow.`,
      sentence: `Mañana ___ a la playa con Lenguini.`,
      options: ["iré", "iba", "fui"],
      correctIndex: 0,
      rationale: `Das Futuro simple hängt seine Endungen an den vollen Infinitiv. Bei "ir" ist die Form regelmäßig – anders als im Indefinido, wo sie völlig ausschert.`,
      rationaleEn: `The Futuro simple attaches its endings to the full infinitive. For "ir", this form is regular – unlike in the Indefinido, where it's wildly irregular.`,
    },
    {
      level: "B1",
      focus: "Indefinido und Imperfecto im Kontrast",
      focusEn: "Indefinido vs. Imperfecto in contrast",
      prompt: `Welcher Satz erzählt korrekt?`,
      promptEn: `Which sentence tells the story correctly?`,
      options: [
        "Mientras leía, sonó el teléfono.",
        "Mientras leí, sonaba el teléfono.",
        "Mientras leí, sonó el teléfono siempre.",
      ],
      correctIndex: 0,
      rationale: `Das Imperfecto liefert den laufenden Hintergrund, das Indefinido das eintretende Ereignis. Diese Arbeitsteilung ist der Kern des spanischen Erzählens.`,
      rationaleEn: `The Imperfecto supplies the ongoing background, the Indefinido the event that interrupts it. This division of labor is the core of Spanish narrative.`,
    },
    // ---------------------------------------------------------------- B2
    {
      level: "B2",
      focus: "Irrealer Bedingungssatz",
      focusEn: "Unreal conditional clause",
      prompt: `Ein Wunsch ohne Aussicht.`,
      promptEn: `A wish with no real prospect.`,
      sentence: `Si tuviera más tiempo, ___ por toda Sudamérica.`,
      options: ["viajaría", "viajara", "viajaré"],
      correctIndex: 0,
      rationale: `Der irreale Bedingungssatz kombiniert Imperfecto de Subjuntivo im si-Satz mit Condicional im Hauptsatz. Ein Subjuntivo in beiden Hälften ist der häufigste Fehler.`,
      rationaleEn: `The unreal conditional pairs the Imperfecto de Subjuntivo in the si-clause with the Condicional in the main clause. Using the Subjuntivo in both halves is the most common mistake.`,
    },
    {
      level: "B2",
      focus: "llevar mit Gerundium",
      focusEn: "llevar with the gerund",
      prompt: `Dauer einer laufenden Tätigkeit.`,
      promptEn: `The duration of an ongoing activity.`,
      sentence: `___ dos años estudiando español.`,
      options: ["Hago", "Llevo", "Soy"],
      correctIndex: 1,
      rationale: `"llevar" plus Zeitangabe plus Gerundium drückt aus, wie lange etwas schon andauert. Es entspricht dem deutschen "seit zwei Jahren" mit Präsens.`,
      rationaleEn: `"llevar" plus a time expression plus the gerund expresses how long something has already been going on. It corresponds to saying "for two years now" with the present tense.`,
    },
    {
      level: "B2",
      focus: "Verneinter Imperativ",
      focusEn: "Negative imperative",
      prompt: `Warnung aussprechen.`,
      promptEn: `Issuing a warning.`,
      sentence: `Por favor, no ___ eso delante de los clientes.`,
      options: ["haces", "hagas", "haz"],
      correctIndex: 1,
      rationale: `Der verneinte Imperativ nutzt die Subjuntivo-Formen. Der bejahte Imperativ hat eigene Formen – die Verneinung kehrt das System komplett um.`,
      rationaleEn: `The negative imperative uses Subjuntivo forms. The affirmative imperative has its own separate forms – negation flips the whole system around.`,
    },
    {
      level: "B2",
      focus: "aunque mit Indikativ oder Subjuntivo",
      focusEn: "aunque with indicative or subjuntivo",
      prompt: `Der Sprecher WEISS, dass es teuer ist, und kauft trotzdem.`,
      promptEn: `The speaker KNOWS it's expensive and buys it anyway.`,
      sentence: `Aunque ___ caro, lo voy a comprar.`,
      options: ["sea", "es", "fuera"],
      correctIndex: 1,
      rationale: `"aunque" mit Indikativ präsentiert die Einräumung als bekannte Tatsache, mit Subjuntivo als bloße Möglichkeit. Die Modusform trägt hier die gesamte Information über den Wissensstand.`,
      rationaleEn: `"aunque" (although) with the indicative presents the concession as a known fact; with the subjuntivo, as a mere possibility. The mood alone carries all the information about what the speaker actually knows.`,
    },
    {
      level: "B2",
      focus: "Passivkonstruktion mit se",
      focusEn: "Passive construction with se",
      prompt: `Unpersönliche Aussage.`,
      promptEn: `An impersonal statement.`,
      sentence: `En Argentina ___ mucha carne.`,
      options: ["se come", "es comida", "come"],
      correctIndex: 0,
      rationale: `Spanisch bevorzugt die Konstruktion mit "se" gegenüber dem echten Passiv. Die Passivform klingt im Alltag steif bis fremd.`,
      rationaleEn: `Spanish favors the "se" construction over the true passive. The passive form sounds stiff to outright unnatural in everyday speech.`,
    },
    // ---------------------------------------------------------------- C1
    {
      level: "C1",
      focus: "Irrealer Bedingungssatz der Vergangenheit",
      focusEn: "Unreal conditional clause in the past",
      prompt: `Eine verpasste Gelegenheit.`,
      promptEn: `A missed opportunity.`,
      sentence: `Si lo hubiera sabido, te ___ inmediatamente.`,
      options: ["habría llamado", "habré llamado", "llamaría"],
      correctIndex: 0,
      rationale: `Pluscuamperfecto de Subjuntivo im si-Satz, Condicional compuesto im Hauptsatz. Beide Hälften müssen in die abgeschlossene Vergangenheit zeigen.`,
      rationaleEn: `Pluscuamperfecto de Subjuntivo in the si-clause, Condicional compuesto in the main clause. Both halves must point to a completed past.`,
    },
    {
      level: "C1",
      focus: "Infinitivkonstruktion mit de",
      focusEn: "Infinitive construction with de",
      prompt: `Was bedeutet "De haberlo sabido, no habría venido."?`,
      promptEn: `What does "De haberlo sabido, no habría venido." mean?`,
      options: [
        "Nachdem ich es erfahren hatte, kam ich nicht.",
        "Hätte ich es gewusst, wäre ich nicht gekommen.",
        "Weil ich es wusste, kam ich nicht.",
      ],
      correctIndex: 1,
      rationale: `"de" plus Infinitivo compuesto ersetzt den irrealen si-Satz und hebt das Register deutlich. Die Konstruktion ist in Presse und Literatur häufig, im Alltag selten.`,
      rationaleEn: `"de" plus the compound infinitive replaces the unreal si-clause and noticeably raises the register. The construction is common in press and literature, rare in everyday speech.`,
    },
    {
      level: "C1",
      focus: "Queísmo vermeiden",
      focusEn: "Avoiding queísmo",
      prompt: `Welche Form ist korrekt?`,
      promptEn: `Which form is correct?`,
      sentence: `Me alegro ___ que hayas venido.`,
      options: ["de", "por", "en"],
      correctIndex: 0,
      rationale: `"alegrarse de algo" verlangt die Präposition. Sie wegzulassen ist der sogenannte Queísmo – ein Fehler, den auch Muttersprachler regelmäßig machen.`,
      rationaleEn: `"alegrarse de algo" (to be glad about something) requires the preposition. Dropping it is what's called "queísmo" – a mistake even native speakers make regularly.`,
    },
    {
      level: "C1",
      focus: "Konzessive Formeln",
      focusEn: "Concessive formulas",
      prompt: `Verstärkte Einräumung.`,
      promptEn: `An intensified concession.`,
      sentence: `Por más que ___, no consiguió convencerlos.`,
      options: ["insistió", "insistiera", "insistía"],
      correctIndex: 1,
      rationale: `"por más que" verlangt den Subjuntivo, wenn das Bemühen als vergeblich dargestellt wird. Die Formel gehört zum gehobenen konzessiven Repertoire.`,
      rationaleEn: `"por más que" (no matter how much) takes the Subjuntivo when the effort is framed as futile. The formula belongs to the more elevated concessive repertoire.`,
    },
    {
      level: "C1",
      focus: "sino und pero",
      focusEn: "sino vs. pero",
      prompt: `Korrektur einer Verneinung.`,
      promptEn: `Correcting a negative statement.`,
      sentence: `No quiero café, ___ té.`,
      options: ["pero", "sino", "sin embargo"],
      correctIndex: 1,
      rationale: `"sino" ersetzt eine verneinte Aussage durch die richtige, "pero" schränkt eine bejahte ein. Die Grenze verläuft anders als im deutschen Paar "sondern" und "aber".`,
      rationaleEn: `"sino" replaces a negated statement with the correct one, while "pero" (but) qualifies a positive statement. The dividing line runs differently than in the German pair "sondern" and "aber".`,
    },
    // ---------------------------------------------------------------- C2
    {
      level: "C2",
      focus: "Litotes im Alltag",
      focusEn: "Everyday litotes",
      prompt: `Ein spanischer Freund probiert dein Essen und sagt: "Oye, no está nada mal." Was ist gemeint?`,
      promptEn: `A Spanish friend tries your cooking and says: "Oye, no está nada mal." ("Hey, that's not bad at all.") What's meant?`,
      options: [
        "Es ist gerade so essbar.",
        "Es ist wirklich gut.",
        "Er hat keine Meinung dazu.",
      ],
      correctIndex: 1,
      rationale: `"no está nada mal" ist im Spanischen ausgewachsenes Lob, keine mäßige Bewertung. Wer die doppelte Verneinung wörtlich nimmt, hört Zurückhaltung, wo Begeisterung gemeint ist.`,
      rationaleEn: `"no está nada mal" is full-blown praise in Spanish, not a lukewarm rating. Taking the double negative literally makes you hear reserve where enthusiasm is meant.`,
    },
    {
      level: "C2",
      focus: "Kollokation",
      focusEn: "Collocation",
      prompt: `Feste Wendung.`,
      promptEn: `A fixed expression.`,
      sentence: `Hay que ___ en cuenta todos los factores antes de decidir.`,
      options: ["tomar", "hacer", "poner"],
      correctIndex: 0,
      rationale: `"tomar en cuenta" beziehungsweise "tener en cuenta" ist die feste Wendung für berücksichtigen. Andere Verben sind grammatisch möglich, aber idiomatisch unmöglich.`,
      rationaleEn: `"tomar en cuenta" (or "tener en cuenta") is the fixed expression for "to take into account". Other verbs are grammatically possible but idiomatically impossible.`,
    },
    {
      level: "C2",
      focus: "Register in formeller Korrespondenz",
      focusEn: "Register in formal correspondence",
      prompt: `Welche Formulierung ist in einer E-Mail an eine unbekannte Behörde unangemessen?`,
      promptEn: `Which phrasing is inappropriate in an email to a government office you don't know?`,
      options: [
        "Le agradecería que me informara sobre el procedimiento.",
        "A ver si me cuentas cómo va el tema.",
        "Quedo a la espera de su respuesta.",
      ],
      correctIndex: 1,
      rationale: `"a ver si me cuentas" duzt und plaudert. In der behördlichen Erstansprache ist nicht die Freundlichkeit das Problem, sondern der Verlust der Distanzform.`,
      rationaleEn: `"a ver si me cuentas" uses the informal "tú" and a chatty tone. In a first message to an official body, the problem isn't friendliness itself but losing the formal distance form.`,
    },
    {
      level: "C2",
      focus: "Diatopische Variation",
      focusEn: "Regional variation",
      prompt: `In Argentinien hört man statt "tú tienes":`,
      promptEn: `In Argentina, instead of "tú tienes" you hear:`,
      options: ["vos tenés", "vos tienes", "tú tenés"],
      correctIndex: 0,
      rationale: `Der Voseo hat eigene Verbformen mit Endbetonung: vos tenés, vos sos, vos querés. Pronomen und Verbform müssen zusammenpassen – Mischformen sind kein Register, sondern ein Fehler.`,
      rationaleEn: `Voseo has its own verb forms with stress on the final syllable: vos tenés, vos sos, vos querés. Pronoun and verb form must match – mixing them isn't a register choice, it's a mistake.`,
    },
    {
      level: "C2",
      focus: "Falsche Freunde",
      focusEn: "False friends",
      prompt: `Welches Verb bedeutet "beachten, sich kümmern um"?`,
      promptEn: `Which verb means "to attend to, to take care of"?`,
      options: ["atender", "asistir", "pretender"],
      correctIndex: 0,
      rationale: `"atender" heißt bedienen oder sich kümmern, "asistir" heißt teilnehmen – nicht assistieren –, "pretender" heißt beabsichtigen. Alle drei führen deutschsprachige Lernende regelmäßig in die Irre.`,
      rationaleEn: `"atender" means to attend to or take care of, "asistir" means to attend (not to assist), and "pretender" means to intend. All three regularly mislead English- and German-speaking learners.`,
    },
  ]),
  nextFocus: {
    A1: ["ser und estar als System", "Genus-Ausnahmen auf -ma und -ión", "Präsenskonjugation der drei Verbklassen"],
    A2: ["Indefinido der unregelmäßigen Verben", "gustar und verwandte Konstruktionen", "por und para trennen"],
    B1: ["Indefinido und Imperfecto im Erzählen", "Subjuntivo nach festen Auslösern", "Pronomenfolge automatisieren"],
    B2: ["Bedingungssätze aller Typen", "aunque mit Indikativ und Subjuntivo", "Verlaufsformen mit llevar und seguir"],
    C1: ["Pluscuamperfecto de Subjuntivo", "Konzessive Formeln des gehobenen Registers", "Queísmo und Dequeísmo vermeiden"],
    C2: ["Kollokationen statt Einzelvokabeln", "Diatopische Varianten bewusst wählen", "Falsche Freunde im Fachwortschatz"],
  },
  nextFocusEn: {
    A1: ["ser and estar as one system", "Gender exceptions ending in -ma and -ión", "Present-tense conjugation of the three verb classes"],
    A2: ["Indefinido of irregular verbs", "gustar and related constructions", "Telling por and para apart"],
    B1: ["Indefinido and Imperfecto in storytelling", "Subjuntivo after fixed triggers", "Automating pronoun order"],
    B2: ["Conditional clauses of every type", "aunque with indicative and subjuntivo", "Ongoing-action forms with llevar and seguir"],
    C1: ["Pluscuamperfecto de Subjuntivo", "Concessive formulas of the elevated register", "Avoiding queísmo and dequeísmo"],
    C2: ["Collocations instead of isolated vocabulary", "Choosing regional variants deliberately", "False friends in specialized vocabulary"],
  },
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
      nameEn: "Paris",
      teaser: `Eleganz, Esprit und pariserisches Tempo.`,
      teaserEn: `Elegance, wit, and a Parisian pace.`,
      detail: `Der Pariser Sprachstil gilt als besonders klar artikuliert – ein guter Bezugspunkt für Standardfranzösisch.`,
      detailEn: `Parisian speech is considered especially clearly articulated – a good reference point for standard French.`,
      lat: 48.8575475,
      lng: 2.3513765,
      panorama: "/panorama/paris.jpg",
    },
    {
      name: "Provence",
      nameEn: "Provence",
      teaser: `Südfranzösische Wärme und singender Akzent.`,
      teaserEn: `Southern French warmth and a lilting accent.`,
      detail: `Der "accent du Midi" klingt melodischer und offener als das nördliche Französisch.`,
      detailEn: `The "accent du Midi" sounds more melodic and open than northern French.`,
      lat: 43.5323032,
      lng: 5.4509692,
      panorama: "/panorama/provence.jpg",
    },
    {
      name: "Elsass",
      nameEn: "Alsace",
      teaser: `Deutsch-französische Grenzkultur.`,
      teaserEn: `A German-French border culture.`,
      detail: `Die elsässische Geschichte zeigt, wie eng Deutsch und Französisch kulturell verflochten sind – spannend gerade für deutschsprachige Lernende.`,
      detailEn: `Alsace's history shows just how closely German and French are culturally intertwined – especially fascinating for German-speaking learners.`,
      lat: 48.5734053,
      lng: 7.7521113,
      panorama: "/panorama/elsass.jpg",
    },
    {
      name: `Québec`,
      nameEn: `Québec`,
      teaser: `Französisch jenseits des Atlantiks.`,
      teaserEn: `French on the other side of the Atlantic.`,
      detail: `Kanadisches Französisch hat einen eigenen Wortschatz und Akzent entwickelt – ein Beweis für die Vielfalt der Frankophonie.`,
      detailEn: `Canadian French has developed its own vocabulary and accent – proof of the diversity within the Francophone world.`,
      lat: 46.8130816,
      lng: -71.2074596,
      panorama: "/panorama/quebec.jpg",
    },
  ]),
  placement: bank("fr-p", [
    // ---------------------------------------------------------------- A1
    {
      level: "A1",
      focus: "Präsenskonjugation der -er-Verben",
      focusEn: "Present-tense conjugation of -er verbs",
      prompt: `Lenguini stellt sich vor.`,
      promptEn: `Lenguini introduces himself.`,
      sentence: `Je ___ allemand et un peu français.`,
      options: ["parle", "parles", "parler"],
      correctIndex: 0,
      rationale: `Die erste Person Singular der -er-Verben endet auf -e. Die Endungen -e, -es und -ent klingen identisch – der Unterschied existiert nur schriftlich.`,
      rationaleEn: `The first person singular of -er verbs ends in -e. The endings -e, -es, and -ent all sound identical – the difference exists only in writing.`,
    },
    {
      level: "A1",
      focus: "Elision vor Vokal",
      focusEn: "Elision before a vowel",
      prompt: `Bestimmter Artikel vor Vokal.`,
      promptEn: `Definite article before a vowel.`,
      sentence: `Elle étudie à ___ université de Strasbourg.`,
      options: ["la", "l'", "le"],
      correctIndex: 1,
      rationale: `Vor Vokal oder stummem h wird der Artikel elidiert. Das grammatische Geschlecht bleibt feminin, nur die Form verkürzt sich.`,
      rationaleEn: `Before a vowel or a silent h, the article is elided. The grammatical gender stays feminine – only the written form shortens.`,
    },
    {
      level: "A1",
      focus: "Verneinung mit ne … pas",
      focusEn: "Negation with ne … pas",
      prompt: `Etwas nicht verstehen.`,
      promptEn: `Not understanding something.`,
      sentence: `Je ___ comprends pas cette phrase.`,
      options: ["ne", "n'", "pas"],
      correctIndex: 0,
      rationale: `Die Verneinung klammert das konjugierte Verb ein. Vor Konsonant bleibt "ne" ungekürzt, elidiert wird nur vor Vokal.`,
      rationaleEn: `The negation brackets the conjugated verb. Before a consonant, "ne" stays unshortened – it's only elided before a vowel.`,
    },
    {
      level: "A1",
      focus: "avoir für Besitz",
      focusEn: "avoir for possession",
      prompt: `Über Haustiere.`,
      promptEn: `Talking about pets.`,
      sentence: `Lenguini ___ trois chats à la maison.`,
      options: ["est", "a", "as"],
      correctIndex: 1,
      rationale: `Besitz wird mit "avoir" ausgedrückt. Die Form "a" gehört zur dritten Person Singular, "as" zur zweiten.`,
      rationaleEn: `Possession is expressed with "avoir" (to have). The form "a" belongs to the third person singular, "as" to the second.`,
    },
    {
      level: "A1",
      focus: "Reflexivpronomen mit Elision",
      focusEn: "Reflexive pronoun with elision",
      prompt: `Nach dem Namen fragen.`,
      promptEn: `Asking for someone's name.`,
      sentence: `Comment ___ appelles-tu ?`,
      options: ["te", "t'", "se"],
      correctIndex: 1,
      rationale: `"s'appeler" ist reflexiv, das Pronomen elidiert vor dem Vokal. Die Elision ist im Französischen keine Nachlässigkeit, sondern Pflicht.`,
      rationaleEn: `"s'appeler" (to be called) is reflexive, and the pronoun elides before the vowel. In French, elision isn't sloppiness – it's mandatory.`,
    },
    // ---------------------------------------------------------------- A2
    {
      level: "A2",
      focus: "Passé composé mit être",
      focusEn: "Passé composé with être",
      prompt: `Bericht über gestern.`,
      promptEn: `A report about yesterday.`,
      sentence: `Hier, je ___ allé au marché.`,
      options: ["ai", "suis", "étais"],
      correctIndex: 1,
      rationale: `Verben der Bewegung und Zustandsänderung bilden das Passé composé mit "être": aller, venir, partir, arriver. Das Partizip richtet sich dann nach dem Subjekt.`,
      rationaleEn: `Verbs of motion and change of state form the Passé composé with "être": aller, venir, partir, arriver. The participle then agrees with the subject.`,
    },
    {
      level: "A2",
      focus: "Partizip Perfekt der -er-Verben",
      focusEn: "Past participle of -er verbs",
      prompt: `Was du gegessen hast.`,
      promptEn: `What you ate.`,
      sentence: `J'ai ___ une crêpe au caramel.`,
      options: ["mangé", "manger", "mangez"],
      correctIndex: 0,
      rationale: `Partizip auf -é, Infinitiv auf -er, zweite Person Plural auf -ez – alle drei klingen gleich. Nach "avoir" steht zwingend das Partizip.`,
      rationaleEn: `The participle ends in -é, the infinitive in -er, the second person plural in -ez – all three sound identical. After "avoir", the participle is mandatory.`,
    },
    {
      level: "A2",
      focus: "Futur proche",
      focusEn: "Futur proche (near future)",
      prompt: `Unmittelbarer Plan.`,
      promptEn: `An immediate plan.`,
      sentence: `Je ___ partir dans cinq minutes.`,
      options: ["vais", "vas", "irai"],
      correctIndex: 0,
      rationale: `Das Futur proche bildet sich aus "aller" im Präsens plus Infinitiv. Es ist im gesprochenen Französisch weit häufiger als das Futur simple.`,
      rationaleEn: `The Futur proche is formed with "aller" in the present tense plus an infinitive. It's far more common in spoken French than the Futur simple.`,
    },
    {
      level: "A2",
      focus: "Adjektivangleichung",
      focusEn: "Adjective agreement",
      prompt: `Beschreibung eines Kleidungsstücks.`,
      promptEn: `Describing an item of clothing.`,
      sentence: `Elle porte une robe ___.`,
      options: ["blanc", "blanche", "blancs"],
      correctIndex: 1,
      rationale: `Adjektive richten sich in Geschlecht und Zahl nach dem Nomen. "blanc" bildet die feminine Form unregelmäßig zu "blanche".`,
      rationaleEn: `Adjectives agree with the noun in gender and number. "blanc" forms its feminine irregularly, as "blanche".`,
    },
    {
      level: "A2",
      focus: "Teilungsartikel",
      focusEn: "Partitive article",
      prompt: `Unbestimmte Menge.`,
      promptEn: `An unspecified quantity.`,
      sentence: `Le matin, je bois ___ eau et ___ café.`,
      options: ["de l' / du", "de la / de le", "l' / le"],
      correctIndex: 0,
      rationale: `Der Teilungsartikel bezeichnet eine unbestimmte Menge: du, de la, de l'. "de le" existiert nicht – es verschmilzt immer zu "du".`,
      rationaleEn: `The partitive article denotes an unspecified amount: du, de la, de l'. "de le" doesn't exist – it always fuses into "du".`,
    },
    // ---------------------------------------------------------------- B1
    {
      level: "B1",
      focus: "Imparfait für Hintergrund",
      focusEn: "Imparfait for background",
      prompt: `Erinnerung an früher.`,
      promptEn: `A memory of the past.`,
      sentence: `Quand j'étais jeune, j'___ à Lyon.`,
      options: ["ai habité", "habitais", "habiterai"],
      correctIndex: 1,
      rationale: `Das Imparfait beschreibt Zustände und Gewohnheiten der Vergangenheit. Das Passé composé würde ein abgeschlossenes Einzelereignis markieren.`,
      rationaleEn: `The Imparfait describes states and habits in the past. The Passé composé would instead mark a single, completed event.`,
    },
    {
      level: "B1",
      focus: "Pronomen en",
      focusEn: "The pronoun en",
      prompt: `Mengenangabe ohne Wiederholung.`,
      promptEn: `Stating a quantity without repeating the noun.`,
      sentence: `Des frères ? J'___ ai deux.`,
      options: ["y", "en", "le"],
      correctIndex: 1,
      rationale: `"en" ersetzt Ergänzungen mit "de" und alle Mengenangaben, "y" solche mit "à" oder Ortsangaben. Deutsch lässt hier meist einfach weg.`,
      rationaleEn: `"en" replaces complements with "de" and any quantity expression, while "y" replaces those with "à" or place references. German usually just omits the reference entirely here.`,
    },
    {
      level: "B1",
      focus: "Angleichung des Partizips",
      focusEn: "Past participle agreement",
      prompt: `Welcher Satz ist korrekt?`,
      promptEn: `Which sentence is correct?`,
      options: [
        "La lettre que j'ai écrit hier.",
        "La lettre que j'ai écrite hier.",
        "La lettre que j'ai écrites hier.",
      ],
      correctIndex: 1,
      rationale: `Steht das direkte Objekt vor dem Verb, gleicht sich das Partizip an – auch bei "avoir". Diese Regel ist gefürchtet, weil man sie fast nie hört, nur schreibt.`,
      rationaleEn: `When the direct object comes before the verb, the participle agrees with it – even with "avoir". This rule is dreaded because you almost never hear it, only see it in writing.`,
    },
    {
      level: "B1",
      focus: "Futur simple nach quand",
      focusEn: "Futur simple after quand",
      prompt: `Zukunftsbezug im Nebensatz.`,
      promptEn: `A future reference in a subordinate clause.`,
      sentence: `Quand tu ___ à Paris, appelle-moi.`,
      options: ["arrives", "arriveras", "arriverais"],
      correctIndex: 1,
      rationale: `Nach "quand" mit Zukunftsbezug steht im Französischen das Futur – anders als im Deutschen und Englischen, wo das Präsens genügt.`,
      rationaleEn: `After "quand" (when) with future reference, French uses the future tense – unlike German and English, where the present tense is enough.`,
    },
    {
      level: "B1",
      focus: "depuis mit Präsens",
      focusEn: "depuis with the present tense",
      prompt: `Dauer bis in die Gegenwart.`,
      promptEn: `A duration continuing into the present.`,
      sentence: `J'___ le français depuis trois ans.`,
      options: ["apprends", "ai appris", "apprenais"],
      correctIndex: 0,
      rationale: `"depuis" steht mit dem Präsens, wenn die Handlung noch andauert. Das Passé composé würde signalisieren, dass sie beendet ist.`,
      rationaleEn: `"depuis" (since/for) pairs with the present tense when the action is still ongoing. The Passé composé would signal that it has ended.`,
    },
    // ---------------------------------------------------------------- B2
    {
      level: "B2",
      focus: "Subjonctif nach Notwendigkeit",
      focusEn: "Subjonctif after necessity",
      prompt: `Nachdrückliche Aufforderung.`,
      promptEn: `An emphatic request.`,
      sentence: `Il faut que tu ___ avant huit heures.`,
      options: ["viens", "viennes", "viendras"],
      correctIndex: 1,
      rationale: `"il faut que" löst zwingend den Subjonctif aus. Ausdrücke der Notwendigkeit, des Wunsches und des Gefühls tun das ausnahmslos.`,
      rationaleEn: `"il faut que" (it is necessary that) always triggers the Subjonctif. Expressions of necessity, wish, and emotion do so without exception.`,
    },
    {
      level: "B2",
      focus: "Relativpronomen dont",
      focusEn: "The relative pronoun dont",
      prompt: `Relativsatz mit de-Ergänzung.`,
      promptEn: `A relative clause with a de-complement.`,
      sentence: `C'est le livre ___ je t'ai parlé.`,
      options: ["que", "dont", "où"],
      correctIndex: 1,
      rationale: `"dont" ersetzt eine Ergänzung mit "de". Da "parler de" die Präposition verlangt, ist "que" hier ausgeschlossen.`,
      rationaleEn: `"dont" replaces a complement introduced by "de". Since "parler de" requires that preposition, "que" is ruled out here.`,
    },
    {
      level: "B2",
      focus: "Irrealer Bedingungssatz",
      focusEn: "Unreal conditional clause",
      prompt: `Hypothese in der Gegenwart.`,
      promptEn: `A hypothesis about the present.`,
      sentence: `Si j'avais plus de temps, je ___ tous les jours.`,
      options: ["lirais", "lirai", "lisais"],
      correctIndex: 0,
      rationale: `Imparfait im si-Satz, Conditionnel im Hauptsatz. Ein Conditionnel direkt nach "si" gilt als schwerer Fehler – auch bei Muttersprachlern.`,
      rationaleEn: `Imparfait in the si-clause, Conditionnel in the main clause. Using the Conditionnel right after "si" counts as a serious mistake – even for native speakers.`,
    },
    {
      level: "B2",
      focus: "Gérondif",
      focusEn: "The gérondif",
      prompt: `Gleichzeitigkeit ausdrücken.`,
      promptEn: `Expressing simultaneity.`,
      sentence: `___ l'article, il a compris son erreur.`,
      options: ["En lisant", "Lisant", "Ayant lu"],
      correctIndex: 0,
      rationale: `Das Gérondif mit "en" markiert Gleichzeitigkeit oder Mittel und bezieht sich immer auf das Subjekt des Hauptsatzes. Das bloße Participe présent leistet das nicht.`,
      rationaleEn: `The gérondif with "en" marks simultaneity or means, and always refers to the subject of the main clause. The plain participe présent doesn't do that.`,
    },
    {
      level: "B2",
      focus: "Subjonctif nach bien que",
      focusEn: "Subjonctif after bien que",
      prompt: `Einräumung.`,
      promptEn: `A concession.`,
      sentence: `Bien qu'il ___ fatigué, il a terminé le travail.`,
      options: ["est", "soit", "était"],
      correctIndex: 1,
      rationale: `"bien que" und "quoique" verlangen immer den Subjonctif, auch wenn der Sachverhalt tatsächlich zutrifft. Die Konjunktion regiert den Modus, nicht die Wahrheit.`,
      rationaleEn: `"bien que" and "quoique" (although) always require the Subjonctif, even when the fact is actually true. The conjunction governs the mood, not the truth of the statement.`,
    },
    // ---------------------------------------------------------------- C1
    {
      level: "C1",
      focus: "Subjonctif passé",
      focusEn: "Subjonctif passé",
      prompt: `Vorzeitigkeit im Subjonctif.`,
      promptEn: `Expressing a prior event in the subjunctive.`,
      sentence: `Je regrette qu'il ___ sans nous prévenir.`,
      options: ["parte", "soit parti", "est parti"],
      correctIndex: 1,
      rationale: `Der Subjonctif passé markiert, dass die Handlung vor dem Hauptsatzgeschehen liegt. Der einfache Subjonctif würde Gleichzeitigkeit oder Zukunft ausdrücken.`,
      rationaleEn: `The Subjonctif passé marks that the action happened before the main clause's event. The simple Subjonctif would express simultaneity or a future event instead.`,
    },
    {
      level: "C1",
      focus: "ne explétif",
      focusEn: "The expletive ne",
      prompt: `Welche Form gehört ins gehobene Register?`,
      promptEn: `Which form belongs to an elevated register?`,
      sentence: `Partons avant qu'il ___ trop tard.`,
      options: ["ne soit", "soit pas", "n'est"],
      correctIndex: 0,
      rationale: `Nach "avant que", "de peur que" und "à moins que" steht ein "ne" ohne verneinende Bedeutung. Es ist reines Stilmerkmal des gehobenen Französisch.`,
      rationaleEn: `After "avant que", "de peur que", and "à moins que", a "ne" appears with no negative meaning. It's a purely stylistic feature of elevated French.`,
    },
    {
      level: "C1",
      focus: "Inversion nach peut-être",
      focusEn: "Inversion after peut-être",
      prompt: `Welche Formulierung gehört ins gehobene Register?`,
      promptEn: `Which phrasing belongs to an elevated register?`,
      options: [
        "Peut-être il a raison.",
        "Peut-être a-t-il raison.",
        "Peut-être il a raison, peut-être.",
      ],
      correctIndex: 1,
      rationale: `Steht "peut-être" am Satzanfang, folgt im gepflegten Stil die Inversion. Alternativ setzt man "peut-être que" – die Variante ohne beides wirkt umgangssprachlich.`,
      rationaleEn: `When "peut-être" (maybe) opens the sentence, refined style calls for inversion. Alternatively, one uses "peut-être que" – the version with neither reads as colloquial.`,
    },
    {
      level: "C1",
      focus: "Concordance des temps",
      focusEn: "Sequence of tenses (concordance des temps)",
      prompt: `Indirekte Rede in der Vergangenheit.`,
      promptEn: `Reported speech in the past.`,
      sentence: `Il m'a dit qu'il ___ le lendemain.`,
      options: ["viendra", "viendrait", "vient"],
      correctIndex: 1,
      rationale: `Steht das einleitende Verb in der Vergangenheit, wird das Futur zum Conditionnel – das sogenannte futur du passé. Die Zeitenfolge ist strenger als im Deutschen.`,
      rationaleEn: `When the reporting verb is in the past, the future tense turns into the Conditionnel – the so-called "futur du passé". The sequence-of-tenses rule is stricter here than in German.`,
    },
    {
      level: "C1",
      focus: "Feste konzessive Wendung",
      focusEn: "Fixed concessive expression",
      prompt: `Was bedeutet "Quoi qu'il en soit, nous devons décider."?`,
      promptEn: `What does "Quoi qu'il en soit, nous devons décider." mean?`,
      options: [
        "Was auch immer er davon hält, wir müssen entscheiden.",
        "Wie dem auch sei, wir müssen entscheiden.",
        "Obwohl er dabei ist, müssen wir entscheiden.",
      ],
      correctIndex: 1,
      rationale: `"quoi qu'il en soit" ist eine erstarrte Wendung mit der Bedeutung "wie dem auch sei". Sie lässt sich nicht Wort für Wort zerlegen.`,
      rationaleEn: `"quoi qu'il en soit" is a fixed expression meaning "be that as it may". It can't be broken down word by word.`,
    },
    // ---------------------------------------------------------------- C2
    {
      level: "C2",
      focus: "Litotes",
      focusEn: "Litotes",
      prompt: `Eine Französin sagt über deinen Vortrag: "Ce n'était pas mal du tout." Was ist gemeint?`,
      promptEn: `A French woman says of your talk: "Ce n'était pas mal du tout." ("It wasn't bad at all.") What's meant?`,
      options: [
        "Es war mittelmäßig.",
        "Es war richtig gut.",
        "Sie war unentschieden.",
      ],
      correctIndex: 1,
      rationale: `Die Litotes – Bejahung durch Verneinung des Gegenteils – ist ein Kernstück französischer Höflichkeit. "pas mal du tout" ist echtes Lob, keine Zurückhaltung.`,
      rationaleEn: `Litotes – affirming something by negating its opposite – is a cornerstone of French politeness. "pas mal du tout" is genuine praise, not a reserved rating.`,
    },
    {
      level: "C2",
      focus: "Falscher Freund",
      focusEn: "False friend",
      prompt: `Was bedeutet "Il prétend avoir tout compris."?`,
      promptEn: `What does "Il prétend avoir tout compris." mean?`,
      options: [
        "Er behauptet, alles verstanden zu haben.",
        "Er beabsichtigt, alles zu verstehen.",
        "Er gibt vor, nichts verstanden zu haben.",
      ],
      correctIndex: 0,
      rationale: `"prétendre" heißt behaupten, oft mit einem Unterton des Zweifels – nicht "vorgeben" im deutschen Sinn und schon gar nicht "beabsichtigen". Das englische "pretend" führt zusätzlich in die Irre.`,
      rationaleEn: `"prétendre" means "to claim", often with an undertone of doubt – not "to pretend" in the English sense, and certainly not "to intend". English "pretend" leads learners astray here too.`,
    },
    {
      level: "C2",
      focus: "Konnektoren des gehobenen Registers",
      focusEn: "Connectors of the elevated register",
      prompt: `Welcher Konnektor räumt ein und schränkt zugleich ein?`,
      promptEn: `Which connector concedes a point while also qualifying it?`,
      sentence: `Ses arguments sont solides. ___, la question du financement reste ouverte.`,
      options: [
        "Il n'en demeure pas moins que",
        "C'est pourquoi",
        "Autrement dit",
      ],
      correctIndex: 0,
      rationale: `"il n'en demeure pas moins que" räumt das Vorangegangene ein und hält zugleich einen Einwand aufrecht. "c'est pourquoi" folgert, "autrement dit" formuliert um – beide passen logisch nicht.`,
      rationaleEn: `"il n'en demeure pas moins que" (the fact remains that) concedes the previous point while still holding an objection. "c'est pourquoi" (that's why) draws a conclusion, "autrement dit" (in other words) rephrases – neither fits the logic here.`,
    },
    {
      level: "C2",
      focus: "Kollokation im formellen Register",
      focusEn: "Collocation in the formal register",
      prompt: `Feste Verbindung.`,
      promptEn: `A fixed combination.`,
      sentence: `Le comité devra ___ un choix avant la fin du mois.`,
      options: ["opérer", "prendre", "produire"],
      correctIndex: 0,
      rationale: `"opérer un choix" gehört ins formelle Register, "faire un choix" ins alltägliche. "prendre" verbindet sich mit "décision", nicht mit "choix".`,
      rationaleEn: `"opérer un choix" belongs to the formal register, "faire un choix" to everyday speech. "prendre" pairs with "décision", not with "choix".`,
    },
    {
      level: "C2",
      focus: "Register in formeller Korrespondenz",
      focusEn: "Register in formal correspondence",
      prompt: `Welche Formulierung ist in einem Schreiben an eine unbekannte Behörde unangemessen?`,
      promptEn: `Which phrasing is inappropriate in a letter to a government office you don't know?`,
      options: [
        "Je vous prie d'agréer, Madame, l'expression de mes salutations distinguées.",
        "Bon, tenez-moi au courant.",
        "Je me permets de vous solliciter au sujet de ma demande.",
      ],
      correctIndex: 1,
      rationale: `Die französische Verwaltungskorrespondenz ist stark formalisiert. "bon, tenez-moi au courant" bricht mit dieser Konvention so deutlich, dass es als Unhöflichkeit gelesen wird.`,
      rationaleEn: `French administrative correspondence is highly formalized. "bon, tenez-moi au courant" (right, keep me posted) breaks with that convention so sharply that it reads as rude.`,
    },
  ]),
  nextFocus: {
    A1: ["Präsenskonjugation der drei Verbgruppen", "Elision und Liaison", "Verneinung ne … pas sicher setzen"],
    A2: ["Passé composé mit avoir und être", "Teilungsartikel", "Adjektivangleichung"],
    B1: ["Imparfait und passé composé trennen", "Pronomen y und en", "Angleichung des Partizips"],
    B2: ["Subjonctif nach festen Auslösern", "Relativpronomen dont und lequel", "Gérondif und participe présent"],
    C1: ["Concordance des temps", "ne explétif und gehobene Konjunktionen", "Inversion als Stilmittel"],
    C2: ["Litotes und implizite Höflichkeit", "Formelle Kollokationen", "Falsche Freunde im Fachwortschatz"],
  },
  nextFocusEn: {
    A1: ["Present-tense conjugation of the three verb groups", "Elision and liaison", "Confidently placing ne … pas"],
    A2: ["Passé composé with avoir and être", "The partitive article", "Adjective agreement"],
    B1: ["Telling Imparfait and passé composé apart", "The pronouns y and en", "Past participle agreement"],
    B2: ["Subjonctif after fixed triggers", "Relative pronouns dont and lequel", "Gérondif and participe présent"],
    C1: ["Concordance des temps", "The expletive ne and elevated conjunctions", "Inversion as a stylistic device"],
    C2: ["Litotes and implied politeness", "Formal collocations", "False friends in specialized vocabulary"],
  },
};

// ---------------------------------------------------------------------------
// EXPORT DER LERNWELTEN
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// NIVEAUBESCHREIBUNGEN
// ---------------------------------------------------------------------------
//
// Sprachunabhängig gehalten, weil der GER genau so konstruiert ist: die
// Deskriptoren beschreiben Handlungsfähigkeit, nicht einzelne Sprachformen.
// Das Sprachspezifische steckt in `nextFocus` der jeweiligen Lernwelt.

export const levelReports: Record<CEFRLevel, LevelReport> = {
  A1: {
    level: "A1",
    headline: `Du hast den Anfang gemacht.`,
    headlineEn: `You've made a start.`,
    summary: `Du verstehst vertraute Alltagsausdrücke und einfache Sätze, wenn dein Gegenüber langsam und deutlich spricht. Du kannst dich vorstellen und einfache Fragen zu deiner Person beantworten.`,
    summaryEn: `You understand familiar everyday expressions and simple sentences when the other person speaks slowly and clearly. You can introduce yourself and answer simple questions about yourself.`,
    gap: `Was noch fehlt, ist die Fähigkeit, Sätze selbst zu bauen statt sie abzurufen. Hier entscheidet sich, ob Sprache Werkzeug wird oder Vokabelliste bleibt.`,
    gapEn: `What's still missing is the ability to build sentences yourself instead of just recalling them. This is where it's decided whether the language becomes a tool or stays a vocabulary list.`,
    recommendation: `Zweimal wöchentlich Einzelunterricht mit hohem Sprechanteil. Auf diesem Niveau zählt Wiederholungsdichte mehr als Stoffmenge.`,
    recommendationEn: `One-on-one lessons twice a week with a high proportion of speaking. At this level, how often you repeat something matters more than how much material you cover.`,
  },
  A2: {
    level: "A2",
    headline: `Du kommst im Alltag zurecht.`,
    headlineEn: `You can get by in everyday life.`,
    summary: `Du verstehst Sätze zu Themen von unmittelbarer Bedeutung – Einkaufen, Arbeit, Umgebung – und kannst dich in einfachen Routinesituationen verständigen.`,
    summaryEn: `You understand sentences about matters of immediate relevance – shopping, work, your surroundings – and can communicate in simple, routine situations.`,
    gap: `Zusammenhängend erzählen fällt noch schwer. Sobald ein Gespräch von der Standardsituation abweicht, fehlen die Verbindungsstücke.`,
    gapEn: `Telling a connected story is still difficult. As soon as a conversation moves away from the standard situation, the connecting pieces are missing.`,
    recommendation: `Einzelunterricht mit Fokus auf zusammenhängendes Sprechen und die Vergangenheitsformen. Ab hier lohnt es sich, an eigenen Themen zu arbeiten statt an Lehrbuchkapiteln.`,
    recommendationEn: `One-on-one lessons focused on connected speech and the past tenses. From here on, it's worth working on topics of your own choosing rather than textbook chapters.`,
  },
  B1: {
    level: "B1",
    headline: `Du bist selbstständig unterwegs.`,
    headlineEn: `You can get around independently.`,
    summary: `Du bewältigst die meisten Situationen auf Reisen, kannst über Erfahrungen berichten und deine Meinung kurz begründen. Standardsprache zu vertrauten Themen verstehst du zuverlässig.`,
    summaryEn: `You handle most situations while traveling, can talk about experiences, and can briefly justify your opinion. You reliably understand standard language on familiar topics.`,
    gap: `Die Ausdrucksmittel bleiben hinter den Gedanken zurück – du weißt, was du sagen willst, aber nicht, wie du es genau sagst. Das ist der Punkt, an dem die meisten Lernenden stehen bleiben.`,
    gapEn: `Your means of expression lag behind your thoughts – you know what you want to say but not exactly how to say it. This is the point where most learners get stuck.`,
    recommendation: `Projektbasiertes Arbeiten an echten Inhalten deiner Wahl. B1 verlässt man nicht durch mehr Grammatik, sondern durch mehr Anlass.`,
    recommendationEn: `Project-based work on real content of your own choosing. You don't move past B1 with more grammar, but with more occasion to use the language.`,
  },
  B2: {
    level: "B2",
    headline: `Du diskutierst auf Augenhöhe.`,
    headlineEn: `You can hold your own in a discussion.`,
    summary: `Du verstehst komplexe Texte, führst spontane Gespräche ohne größere Anstrengung für beide Seiten und kannst zu einem breiten Themenspektrum einen klaren Standpunkt vertreten.`,
    summaryEn: `You understand complex texts, hold spontaneous conversations without much strain for either side, and can express a clear position on a wide range of topics.`,
    gap: `Was fehlt, ist Feinsteuerung: Register wechseln, Nuancen setzen, Implizites verstehen. Fehler sind selten geworden, aber der Ausdruck bleibt gleichförmig.`,
    gapEn: `What's missing is fine control: switching register, setting nuances, understanding what's implied. Mistakes have become rare, but your expression still stays uniform.`,
    recommendation: `Arbeit an Register und Idiomatik, idealerweise an fachlichen oder beruflichen Texten aus deinem eigenen Umfeld.`,
    recommendationEn: `Work on register and idiomaticity, ideally using specialist or professional texts from your own field.`,
  },
  C1: {
    level: "C1",
    headline: `Du beherrschst die Sprache wirksam.`,
    headlineEn: `You command the language effectively.`,
    summary: `Du verstehst anspruchsvolle, längere Texte und erfasst auch implizite Bedeutungen. Du drückst dich spontan und fließend aus, ohne erkennbar nach Worten suchen zu müssen.`,
    summaryEn: `You understand demanding, longer texts and grasp implicit meanings too. You express yourself spontaneously and fluently, without noticeably searching for words.`,
    gap: `Auf diesem Niveau geht es nicht mehr um Richtigkeit, sondern um Präzision: die feine Unterscheidung zwischen zwei fast synonymen Wendungen, der bewusste Registerwechsel.`,
    gapEn: `At this level, it's no longer about correctness but about precision: the fine distinction between two near-synonymous phrases, the deliberate shift in register.`,
    recommendation: `Stilarbeit an eigenen Texten und Redeanlässen. Der Zuwachs ist ab hier klein, aber sichtbar – und genau der macht den Unterschied.`,
    recommendationEn: `Style work on your own texts and speaking occasions. Progress from here is small but visible – and that's exactly what makes the difference.`,
  },
  C2: {
    level: "C2",
    headline: `Du bewegst dich souverän.`,
    headlineEn: `You move with complete confidence.`,
    summary: `Du verstehst praktisch alles Gelesene und Gehörte mühelos, fasst aus verschiedenen Quellen zusammen und drückst auch feine Bedeutungsnuancen sicher aus.`,
    summaryEn: `You understand virtually everything you read and hear with ease, can summarize across different sources, and confidently express fine shades of meaning.`,
    gap: `Der verbleibende Abstand zur Muttersprachlichkeit liegt in kulturell verankertem Wissen: Anspielungen, Humor, ungeschriebene Konventionen. Das lernt man nicht über Regeln.`,
    gapEn: `The remaining distance to native-speaker fluency lies in culturally embedded knowledge: allusions, humor, unwritten conventions. That's not something you learn through rules.`,
    recommendation: `Gezielte Arbeit an Idiomatik, Anspielungen und kulturellem Kontext – oder Vorbereitung auf ein Zertifikat auf höchstem Niveau.`,
    recommendationEn: `Targeted work on idiomaticity, allusions, and cultural context – or preparation for a certificate at the highest level.`,
  },
};

// ---------------------------------------------------------------------------
// EINSTUFUNGS-ENGINE
// ---------------------------------------------------------------------------

/** Startstufe: B1. Dort liegt die größte Streuung realer Lernender. */
const START_LEVEL_INDEX = 2;

/** Untergrenze der Itemzahl, bevor überhaupt abgebrochen werden darf. */
const MIN_ITEMS = 10;

/** Harte Obergrenze. Die 2-hoch-Regel braucht mehr Items als ein
 *  symmetrisches Verfahren; darüber sinkt die Abschlussquote spürbar. */
const MAX_ITEMS = 16;

/** Angestrebte Zahl der Umkehrpunkte für eine stabile Schätzung. */
const TARGET_REVERSALS = 5;

/** Zahl der letzten Umkehrpunkte, über die gemittelt wird. */
const REVERSALS_AVERAGED = 4;

function clampLevel(index: number): number {
  return Math.max(0, Math.min(CEFR_LEVELS.length - 1, index));
}

/**
 * Startet einen Testdurchlauf.
 *
 * `seed` steuert, welches Item innerhalb einer Stufe gezogen wird, damit ein
 * zweiter Durchlauf nicht identisch aussieht. WICHTIG: nicht Math.random() beim
 * Rendern verwenden – der Wert muss auf Server und Client identisch sein oder
 * erst nach dem Mounten gesetzt werden, sonst bricht die Hydration.
 */
export function startPlacement(lang: LangKey, seed = 0): PlacementState {
  return {
    lang,
    seed,
    levelIndex: START_LEVEL_INDEX,
    answers: [],
    askedIds: [],
    reversalLevels: [],
    lastStep: 0,
    consecutiveCorrect: 0,
    finished: false,
  };
}

/**
 * Liefert das nächste Item oder null, wenn der Test beendet ist.
 *
 * Ist die aktuelle Stufe erschöpft, wird schrittweise auf die Nachbarstufen
 * ausgewichen, damit ein Durchlauf nie vorzeitig ins Leere läuft.
 */
export function nextItem(state: PlacementState): PlacementItem | null {
  if (state.finished) return null;

  const pool = lernwelten[state.lang].placement;
  const asked = new Set(state.askedIds);

  for (let distance = 0; distance < CEFR_LEVELS.length; distance += 1) {
    const candidates: number[] =
      distance === 0
        ? [state.levelIndex]
        : [state.levelIndex - distance, state.levelIndex + distance];

    for (const rawIndex of candidates) {
      if (rawIndex < 0 || rawIndex > CEFR_LEVELS.length - 1) continue;

      const level = CEFR_LEVELS[rawIndex];
      const available = pool.filter((item) => item.level === level && !asked.has(item.id));
      if (available.length === 0) continue;

      const offset =
        (state.seed + state.answers.length * 3 + rawIndex * 7) % available.length;
      return available[offset];
    }
  }

  return null;
}

/**
 * Verarbeitet eine Antwort und gibt einen NEUEN Zustand zurück.
 * Der Eingabezustand bleibt unverändert – damit React-State unkompliziert
 * damit umgehen kann.
 */
export function submitAnswer(
  state: PlacementState,
  item: PlacementItem,
  chosenIndex: number,
): PlacementState {
  if (state.finished) return state;

  const correct = chosenIndex === item.correctIndex;

  // 2-hoch-1-runter: aufsteigen erst nach zwei Treffern in Folge, absteigen
  // sofort. Ein Schritt von 0 bedeutet: Stufe wird gehalten.
  const streak = correct ? state.consecutiveCorrect + 1 : 0;
  let step: -1 | 0 | 1;
  if (!correct) {
    step = -1;
  } else if (streak >= 2) {
    step = 1;
  } else {
    step = 0;
  }
  const consecutiveCorrect = step === 1 ? 0 : streak;

  const answer: PlacementAnswer = {
    itemId: item.id,
    level: item.level,
    levelIndex: CEFR_LEVELS.indexOf(item.level),
    focus: item.focus,
    focusEn: item.focusEn,
    chosenIndex,
    correct,
  };

  const answers = [...state.answers, answer];
  const askedIds = [...state.askedIds, item.id];

  // Ein Umkehrpunkt ist jeder Richtungswechsel zwischen zwei tatsächlich
  // ausgeführten Schritten. Gehaltene Stufen (step === 0) zählen nicht mit.
  // Festgehalten wird die Stufe, AUF DER der Wechsel stattfand – nicht die,
  // zu der gesprungen wird.
  const isReversal = step !== 0 && state.lastStep !== 0 && step !== state.lastStep;
  const reversalLevels = isReversal
    ? [...state.reversalLevels, state.levelIndex]
    : state.reversalLevels;

  const levelIndex = clampLevel(state.levelIndex + step);
  const lastStep = step === 0 ? state.lastStep : step;

  const enoughReversals = reversalLevels.length >= TARGET_REVERSALS;
  const finished =
    answers.length >= MAX_ITEMS || (answers.length >= MIN_ITEMS && enoughReversals);

  return {
    ...state,
    levelIndex,
    answers,
    askedIds,
    reversalLevels,
    lastStep,
    consecutiveCorrect,
    finished,
  };
}

/** Fortschritt zwischen 0 und 1 – für eine Fortschrittsanzeige. */
export function placementProgress(state: PlacementState): number {
  if (state.finished) return 1;
  return Math.min(state.answers.length / MAX_ITEMS, 0.95);
}

function emptyBands(): Record<CEFRLevel, LevelBandStat> {
  return CEFR_LEVELS.reduce((acc, level) => {
    acc[level] = { asked: 0, correct: 0 };
    return acc;
  }, {} as Record<CEFRLevel, LevelBandStat>);
}

/**
 * Wertet den Durchlauf aus.
 *
 * Primärverfahren: Mittelwert der letzten Umkehrpunkte. Liegen zu wenige vor
 * (sehr kurzer oder sehr einseitiger Durchlauf), greift ein Rückfallverfahren
 * über die Trefferquote je Stufe.
 */
export function evaluate(state: PlacementState): PlacementResult {
  const world = lernwelten[state.lang];
  const perLevel = emptyBands();

  state.answers.forEach((answer) => {
    perLevel[answer.level].asked += 1;
    if (answer.correct) perLevel[answer.level].correct += 1;
  });

  let levelIndex: number;
  let confidence: Confidence;
  let confidenceNote: string;
  let confidenceNoteEn: string;

  if (state.reversalLevels.length >= 3) {
    const relevant = state.reversalLevels.slice(-REVERSALS_AVERAGED);
    const mean = relevant.reduce((sum, value) => sum + value, 0) / relevant.length;
    levelIndex = clampLevel(Math.round(mean));

    if (state.reversalLevels.length >= TARGET_REVERSALS && state.answers.length >= MIN_ITEMS) {
      confidence = "hoch";
      confidenceNote = `Die Einstufung hat sich über mehrere Umkehrpunkte stabilisiert.`;
      confidenceNoteEn = `The result has stabilized across several reversal points.`;
    } else {
      confidence = "mittel";
      confidenceNote = `Die Einstufung ist plausibel, hat sich aber noch nicht vollständig eingependelt.`;
      confidenceNoteEn = `The result is plausible but hasn't fully settled yet.`;
    }
  } else {
    // Rückfall: höchste Stufe mit mindestens zwei Items und 60 % Trefferquote.
    let fallback = 0;
    CEFR_LEVELS.forEach((level, index) => {
      const band = perLevel[level];
      if (band.asked >= 2 && band.correct / band.asked >= 0.6) fallback = index;
    });
    levelIndex = fallback;
    confidence = "niedrig";
    confidenceNote = `Der Durchlauf war zu kurz oder zu einseitig für eine belastbare Schätzung. Das Ergebnis ist ein grober Anhaltspunkt.`;
    confidenceNoteEn = `The run was too short or too one-sided for a reliable estimate. This result is a rough indicator only.`;
  }

  // Schutz gegen Überschätzung: nie höher als die höchste Stufe, auf der
  // tatsächlich etwas richtig beantwortet wurde.
  const highestCorrect = state.answers
    .filter((answer) => answer.correct)
    .reduce((max, answer) => Math.max(max, answer.levelIndex), 0);
  levelIndex = clampLevel(Math.min(levelIndex, highestCorrect));

  // Grenzfälle. An Decke und Boden entstehen kaum Umkehrpunkte, weil das
  // Verfahren nicht weiter ausschlagen kann. Ohne Sonderbehandlung bekämen
  // gerade die eindeutigsten Fälle die schlechteste Verlässlichkeit.
  const ceiling = perLevel[CEFR_LEVELS[CEFR_LEVELS.length - 1]];
  if (ceiling.asked >= 3 && ceiling.correct / ceiling.asked >= 0.7) {
    levelIndex = CEFR_LEVELS.length - 1;
    confidence = "hoch";
    confidenceNote = `Die Items der höchsten Stufe wurden durchgängig sicher gelöst.`;
    confidenceNoteEn = `The items at the highest level were solved consistently and confidently.`;
  }

  const floor = perLevel[CEFR_LEVELS[0]];
  if (floor.asked >= 3 && floor.correct / floor.asked < 0.5) {
    levelIndex = 0;
    confidence = "hoch";
    confidenceNote = `Auch die Items der Einstiegsstufe waren überwiegend noch nicht sicher.`;
    confidenceNoteEn = `Even the entry-level items were mostly not yet answered confidently.`;
  }

  const level = CEFR_LEVELS[levelIndex];

  const weakFocusPairs = Array.from(
    new Map(
      state.answers
        .filter((answer) => !answer.correct && answer.levelIndex <= levelIndex + 1)
        .map((answer) => [answer.focus, { focus: answer.focus, focusEn: answer.focusEn }] as const),
    ).values(),
  ).slice(0, 3);
  const weakFocuses = weakFocusPairs.map((pair) => pair.focus);
  const weakFocusesEn = weakFocusPairs.map((pair) => pair.focusEn);

  return {
    level,
    levelIndex,
    confidence,
    confidenceNote,
    confidenceNoteEn,
    itemsAnswered: state.answers.length,
    correctCount: state.answers.filter((answer) => answer.correct).length,
    perLevel,
    weakFocuses,
    weakFocusesEn,
    nextFocus: world.nextFocus[level],
    nextFocusEn: world.nextFocusEn[level],
    report: levelReports[level],
  };
}

/**
 * Vorgefertigter mailto-Link mit dem Testergebnis.
 * Der Test ist nur dann etwas wert, wenn er in ein Gespräch mündet.
 */
export function placementMailto(lang: LangKey, result: PlacementResult): string {
  const world = lernwelten[lang];
  const subject = `Einstufung ${world.meta.name}: ${result.level}`;
  const lines = [
    `Hallo Justus,`,
    ``,
    `ich habe den Einstufungstest für ${world.meta.name} gemacht.`,
    ``,
    `Ergebnis: ${result.level} (${result.correctCount} von ${result.itemsAnswered} richtig, Verlässlichkeit: ${result.confidence})`,
    result.weakFocuses.length > 0
      ? `Offene Punkte: ${result.weakFocuses.join(", ")}`
      : `Auffällige Lücken: keine.`,
    ``,
    `Ich würde gern über den nächsten Schritt sprechen.`,
    ``,
    `Viele Grüße`,
  ];

  return `mailto:lenguini_edu@icloud.com?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(lines.join("\n"))}`;
}
