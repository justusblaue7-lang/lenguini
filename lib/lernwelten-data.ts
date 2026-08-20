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
  teaser: string;
  detail: string;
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
  /** Aufgabenstellung bzw. Situationsrahmen. */
  prompt: string;
  /** Optionaler Satz mit Lücke (___). Fehlt bei reinen Verständnisfragen. */
  sentence?: string;
  options: string[];
  correctIndex: number;
  /** Erklärung, die nach dem Test gezeigt wird. Kein "Falsch." – ein Grund. */
  rationale: string;
}

export interface PlacementAnswer {
  itemId: string;
  level: CEFRLevel;
  levelIndex: number;
  focus: string;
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
  summary: string;
  /** Was auf diesem Niveau typischerweise noch fehlt. */
  gap: string;
  /** Empfohlenes Format bei Lenguini. */
  recommendation: string;
}

export interface PlacementResult {
  level: CEFRLevel;
  levelIndex: number;
  confidence: Confidence;
  confidenceNote: string;
  itemsAnswered: number;
  correctCount: number;
  perLevel: Record<CEFRLevel, LevelBandStat>;
  /** Konkrete Themen aus falsch beantworteten Items, max. 3. */
  weakFocuses: string[];
  /** Nächste Bausteine für die Zielsprache auf dem ermittelten Niveau. */
  nextFocus: string[];
  report: LevelReport;
}

export interface LernweltContent {
  meta: LanguageMeta;
  regions: Region[];
  placement: PlacementItem[];
  /** Nächste Lernschritte je Niveau, sprachspezifisch. */
  nextFocus: Record<CEFRLevel, string[]>;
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
  placement: bank("de-p", [
    // ---------------------------------------------------------------- A1
    {
      level: "A1",
      focus: "Genus und Artikel",
      prompt: `Lenguini stellt seine neue Nachbarin vor.`,
      sentence: `___ Mädchen von nebenan heißt Mia.`,
      options: ["Der", "Die", "Das"],
      correctIndex: 2,
      rationale: `Die Verkleinerungsform auf -chen ist im Deutschen immer sächlich – unabhängig vom natürlichen Geschlecht. Deshalb "das Mädchen", obwohl eine weibliche Person gemeint ist.`,
    },
    {
      level: "A1",
      focus: "Verbzweitstellung im Hauptsatz",
      prompt: `Welcher Satz ist korrekt gebaut?`,
      options: [
        "Am Montag ich fahre nach Berlin.",
        "Am Montag fahre ich nach Berlin.",
        "Ich am Montag fahre nach Berlin.",
      ],
      correctIndex: 1,
      rationale: `Das konjugierte Verb steht im Hauptsatz immer an zweiter Position. Steht eine Zeitangabe vorn, rutscht das Subjekt hinter das Verb – die erste Position ist besetzt.`,
    },
    {
      level: "A1",
      focus: "Akkusativ nach transitivem Verb",
      prompt: `Im Café.`,
      sentence: `Lenguini trinkt ___ Kaffee.`,
      options: ["ein", "einen", "einem"],
      correctIndex: 1,
      rationale: `"trinken" verlangt den Akkusativ. Nur beim maskulinen Artikel ist der Akkusativ überhaupt sichtbar: ein wird zu einen.`,
    },
    {
      level: "A1",
      focus: "Negation mit kein",
      prompt: `Absage an eine Verabredung.`,
      sentence: `Heute habe ich leider ___ Zeit.`,
      options: ["nicht", "kein", "keine"],
      correctIndex: 2,
      rationale: `Nomen werden mit "kein" verneint, nicht mit "nicht". "Zeit" ist feminin, also "keine Zeit".`,
    },
    {
      level: "A1",
      focus: "Trennbare Verben",
      prompt: `Welcher Satz ist korrekt?`,
      options: [
        "Der Kurs fängt um acht an.",
        "Der Kurs anfängt um acht.",
        "Der Kurs fängt an um acht.",
      ],
      correctIndex: 0,
      rationale: `Bei trennbaren Verben wandert das Präfix ans Satzende. Der konjugierte Teil bleibt auf Position zwei, "an" schließt den Satz ab – die sogenannte Satzklammer.`,
    },
    // ---------------------------------------------------------------- A2
    {
      level: "A2",
      focus: "Perfekt mit sein oder haben",
      prompt: `Lenguini erzählt vom Wochenende.`,
      sentence: `Ich ___ am Samstag nach Hamburg gefahren.`,
      options: ["habe", "bin", "war"],
      correctIndex: 1,
      rationale: `Verben der Ortsveränderung bilden das Perfekt mit "sein": fahren, gehen, kommen, fliegen. Im Englischen steht dort immer "have" – daher der hartnäckige Fehler.`,
    },
    {
      level: "A2",
      focus: "Dativ nach fester Präposition",
      prompt: `Wegbeschreibung.`,
      sentence: `Ich fahre mit ___ Bus zur Schule.`,
      options: ["dem", "den", "der"],
      correctIndex: 0,
      rationale: `"mit" fordert immer den Dativ, ohne Ausnahme. Maskulin Dativ ist "dem".`,
    },
    {
      level: "A2",
      focus: "Modalverben: Verbot und fehlende Notwendigkeit",
      prompt: `Welcher Satz drückt ein Verbot aus?`,
      options: [
        "Du musst hier nicht rauchen.",
        "Du darfst hier nicht rauchen.",
        "Du kannst hier nicht rauchen.",
      ],
      correctIndex: 1,
      rationale: `"nicht dürfen" ist das Verbot. "nicht müssen" bedeutet nur, dass etwas nicht nötig ist – wer das verwechselt, sagt versehentlich das Gegenteil.`,
    },
    {
      level: "A2",
      focus: "Komparativ",
      prompt: `Zwei Sprachen im Vergleich.`,
      sentence: `Für mich ist Spanisch ___ als Deutsch.`,
      options: ["mehr einfach", "einfacher", "am einfachsten"],
      correctIndex: 1,
      rationale: `Deutsche Adjektive steigern mit der Endung -er, nicht mit einem vorangestellten "mehr". Die Konstruktion mit "mehr" ist direkt aus dem Englischen oder Romanischen übertragen.`,
    },
    {
      level: "A2",
      focus: "Possessivartikel im Akkusativ",
      prompt: `Am Bahnhof.`,
      sentence: `Dort drüben sehe ich ___ Bruder.`,
      options: ["mein", "meinen", "meinem"],
      correctIndex: 1,
      rationale: `"sehen" verlangt Akkusativ, "Bruder" ist maskulin. Possessivartikel bekommen dieselben Endungen wie der unbestimmte Artikel: einen wird zu meinen.`,
    },
    // ---------------------------------------------------------------- B1
    {
      level: "B1",
      focus: "Verbendstellung im Nebensatz",
      prompt: `Welcher Satz ist korrekt?`,
      options: [
        "Ich gehe früh ins Bett, weil ich bin müde.",
        "Ich gehe früh ins Bett, weil ich müde bin.",
        "Ich gehe früh ins Bett, weil bin ich müde.",
      ],
      correctIndex: 1,
      rationale: `Nach "weil", "dass", "obwohl" und anderen unterordnenden Konjunktionen wandert das konjugierte Verb ans Satzende. Die Hauptsatzstellung nach "weil" ist gesprochensprachlich verbreitet, im Schriftlichen aber falsch.`,
    },
    {
      level: "B1",
      focus: "Konnektoren und Satzbau",
      prompt: `Kausale Verknüpfung.`,
      sentence: `Es hat den ganzen Tag geregnet, ___ sind wir zu Hause geblieben.`,
      options: ["weil", "deshalb", "obwohl"],
      correctIndex: 1,
      rationale: `"deshalb" ist ein Adverb und besetzt Position eins – das Verb folgt direkt. "weil" würde einen Nebensatz mit Verb am Ende verlangen und stünde inhaltlich in der falschen Richtung.`,
    },
    {
      level: "B1",
      focus: "Relativpronomen im Dativ",
      prompt: `Über einen früheren Lehrer.`,
      sentence: `Das ist der Lehrer, ___ ich viel verdanke.`,
      options: ["der", "den", "dem"],
      correctIndex: 2,
      rationale: `Der Kasus des Relativpronomens richtet sich nach dem Verb im Relativsatz, nicht nach dem Bezugswort. "verdanken" verlangt Dativ: jemandem etwas verdanken.`,
    },
    {
      level: "B1",
      focus: "Vorgangspassiv",
      prompt: `Ankündigung im Kurs.`,
      sentence: `Die Prüfung ___ nächste Woche geschrieben.`,
      options: ["wird", "ist", "hat"],
      correctIndex: 0,
      rationale: `Das Vorgangspassiv bildet sich mit "werden" plus Partizip II. "ist geschrieben" wäre Zustandspassiv und würde bedeuten, dass die Prüfung bereits fertig vorliegt.`,
    },
    {
      level: "B1",
      focus: "Verben mit fester Präposition",
      prompt: `Vorfreude ausdrücken.`,
      sentence: `Ich freue mich schon ___ das lange Wochenende.`,
      options: ["auf", "über", "für"],
      correctIndex: 0,
      rationale: `"sich freuen auf" richtet sich auf etwas Zukünftiges, "sich freuen über" auf etwas bereits Eingetretenes. Die Präposition trägt hier die Zeitinformation.`,
    },
    // ---------------------------------------------------------------- B2
    {
      level: "B2",
      focus: "Konjunktiv II im irrealen Bedingungssatz",
      prompt: `Ein Wunsch, der sich nicht erfüllt.`,
      sentence: `Wenn ich mehr Zeit ___, würde ich jeden Tag lernen.`,
      options: ["hätte", "hatte", "habe"],
      correctIndex: 0,
      rationale: `Der irreale Bedingungssatz verlangt Konjunktiv II. "hatte" ist Indikativ Präteritum und beschreibt etwas tatsächlich Vergangenes – der Unterschied ist nur der Umlaut, die Bedeutung eine völlig andere.`,
    },
    {
      level: "B2",
      focus: "n-Deklination",
      prompt: `Bericht aus der Universität.`,
      sentence: `Ich habe gestern lange mit dem ___ gesprochen.`,
      options: ["Student", "Studenten", "Studentem"],
      correctIndex: 1,
      rationale: `Eine kleine Gruppe maskuliner Nomen – Student, Kollege, Mensch, Nachbar – bekommt in allen Fällen außer dem Nominativ Singular ein -n. Sie wird beim Lernen fast immer übersehen.`,
    },
    {
      level: "B2",
      focus: "Präposition, Konjunktion oder Adverb",
      prompt: `Konzessive Verknüpfung.`,
      sentence: `___ des schlechten Wetters hat Lenguini den Ausflug gemacht.`,
      options: ["Obwohl", "Trotzdem", "Trotz"],
      correctIndex: 2,
      rationale: `"Trotz" ist eine Präposition und steht mit dem Genitiv. "obwohl" leitet einen Nebensatz mit Verb am Ende ein, "trotzdem" ist ein Adverb im Hauptsatz. Drei Wörter, drei völlig verschiedene Satzbaupläne.`,
    },
    {
      level: "B2",
      focus: "Erweitertes Partizipialattribut",
      prompt: `Welche Formulierung beschreibt einen Zug, der gerade losfährt?`,
      options: [
        "der gerade abfahrende Zug",
        "der gerade abgefahrene Zug",
        "der gerade abzufahrende Zug",
      ],
      correctIndex: 0,
      rationale: `Das Partizip I beschreibt einen laufenden Vorgang, das Partizip II einen abgeschlossenen. Der Zug fährt gerade ab – er ist noch da.`,
    },
    {
      level: "B2",
      focus: "Präpositionaladverbien",
      prompt: `Verweis auf einen ganzen Sachverhalt.`,
      sentence: `Es hängt ___ ab, wie viel du tatsächlich übst.`,
      options: ["von das", "davon", "dazu"],
      correctIndex: 1,
      rationale: `Bezieht sich eine Präposition nicht auf ein Nomen, sondern auf einen ganzen Nebensatz, verschmilzt sie zum Präpositionaladverb: von plus das ergibt davon. Ein reines "von das" existiert im Deutschen nicht.`,
    },
    // ---------------------------------------------------------------- C1
    {
      level: "C1",
      focus: "Konjunktiv I in der indirekten Rede",
      prompt: `Zeitungsmeldung über eine Aussage.`,
      sentence: `Der Minister erklärte, er ___ von den Vorgängen nichts gewusst.`,
      options: ["hat", "habe", "hätte"],
      correctIndex: 1,
      rationale: `Der Konjunktiv I markiert die indirekte Rede und hält den Sprecher aus der Wahrheitsfrage heraus. "hätte" würde zusätzlich Zweifel signalisieren, "hat" die Aussage als eigene übernehmen.`,
    },
    {
      level: "C1",
      focus: "Nominalstil",
      prompt: `Welche Nominalisierung entspricht dem Satz "Nachdem er angekommen war, rief er sofort an."?`,
      options: [
        "Bei seiner Ankunft rief er sofort an.",
        "Nach seiner Ankunft rief er sofort an.",
        "Während seiner Ankunft rief er sofort an.",
      ],
      correctIndex: 1,
      rationale: `"nachdem" markiert Vorzeitigkeit und wird zu "nach". "bei" und "während" würden Gleichzeitigkeit ausdrücken und damit die zeitliche Abfolge auflösen.`,
    },
    {
      level: "C1",
      focus: "Passiversatzformen",
      prompt: `Was bedeutet der Satz "Das Problem lässt sich lösen."?`,
      options: [
        "Das Problem muss gelöst werden.",
        "Das Problem kann gelöst werden.",
        "Das Problem wurde bereits gelöst.",
      ],
      correctIndex: 1,
      rationale: `"sich lassen" plus Infinitiv ist eine Passiversatzform mit der Bedeutung einer Möglichkeit. Sie entspricht "kann gelöst werden", nicht "muss".`,
    },
    {
      level: "C1",
      focus: "Modalpartikeln",
      prompt: `Welche Partikel macht die Aufforderung freundlich und beiläufig?`,
      sentence: `Komm ___ her, ich zeig dir was.`,
      options: ["mal", "ja", "eben"],
      correctIndex: 0,
      rationale: `"mal" entschärft eine Aufforderung zur beiläufigen Einladung. "ja" wirkt in dieser Position drohend, "eben" resigniert. Modalpartikeln tragen keine Wortbedeutung, sondern Haltung.`,
    },
    {
      level: "C1",
      focus: "Konzessive Konstruktion",
      prompt: `Einräumung mit Verstärkung.`,
      sentence: `So sehr er sich auch ___, er schaffte die Prüfung nicht.`,
      options: ["anstrengte", "anstrengen", "angestrengt"],
      correctIndex: 0,
      rationale: `Die Konstruktion "so … auch" bildet einen konzessiven Nebensatz mit finitem Verb am Ende. Sie gehört zum gehobenen Register und ersetzt "obwohl" mit zusätzlicher Verstärkung.`,
    },
    // ---------------------------------------------------------------- C2
    {
      level: "C2",
      focus: "Litotes und Untertreibung",
      prompt: `Ein Kollege sagt über einen Mitarbeiter: "Er ist nicht gerade fleißig." Was ist gemeint?`,
      options: [
        "Er ist mäßig fleißig, aber in Ordnung.",
        "Er ist faul – höflich verpackt.",
        "Er ist fleißig, nur nicht immer.",
      ],
      correctIndex: 1,
      rationale: `"nicht gerade" ist keine Abschwächung, sondern eine verschärfende Untertreibung. Die Konstruktion sagt mehr aus als die direkte Aussage, weil sie den Hörer die Schlussfolgerung selbst ziehen lässt.`,
    },
    {
      level: "C2",
      focus: "Kollokation",
      prompt: `Welches Verb ist idiomatisch korrekt?`,
      sentence: `Nach dem dritten Einwand ___ die Verhandlung ins Stocken.`,
      options: ["kam", "geriet", "wurde"],
      correctIndex: 1,
      rationale: `"ins Stocken geraten" ist eine feste Kollokation. Grammatisch wären andere Verben möglich, idiomatisch nicht – auf C2-Niveau entscheidet die Wortkombination, nicht die Regel.`,
    },
    {
      level: "C2",
      focus: "Bedeutungsunterschied scheinbar und anscheinend",
      prompt: `Vermutung aufgrund von Indizien.`,
      sentence: `Sein Mantel hängt noch da – ___ ist er noch im Haus.`,
      options: ["scheinbar", "anscheinend", "vermeintlich"],
      correctIndex: 1,
      rationale: `"anscheinend" bedeutet "wie es aussieht, vermutlich zutreffend". "scheinbar" bedeutet das Gegenteil: es sieht so aus, ist aber nicht so. Die Verwechslung ist selbst unter Muttersprachlern verbreitet.`,
    },
    {
      level: "C2",
      focus: "Register in formeller Korrespondenz",
      prompt: `Welche Formulierung ist in einer E-Mail an eine unbekannte Professorin unangemessen?`,
      options: [
        "Ich erlaube mir, bei Ihnen nachzufragen, ob …",
        "Ich wollte mal kurz nachhaken, ob …",
        "Ich wende mich mit der Bitte an Sie, ob …",
      ],
      correctIndex: 1,
      rationale: `"mal kurz nachhaken" gehört ins mündlich-kollegiale Register. In der Erstansprache einer akademischen Autorität wirkt die Verkürzung nicht locker, sondern respektlos – Registerbruch ist auf C2 der eigentliche Fehler.`,
    },
    {
      level: "C2",
      focus: "Semantische Präzision",
      prompt: `Zwei ähnliche Fremdwörter unterscheiden.`,
      sentence: `Das Verfahren ist zwar effektiv, aber keineswegs ___.`,
      options: ["effizient", "effektvoll", "affektiert"],
      correctIndex: 0,
      rationale: `"effektiv" heißt: es erreicht das Ziel. "effizient" heißt: es erreicht es mit vertretbarem Aufwand. Der Satz stellt genau diesen Gegensatz her – Wirksamkeit ohne Wirtschaftlichkeit.`,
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
  placement: bank("en-p", [
    // ---------------------------------------------------------------- A1
    {
      level: "A1",
      focus: "Third person singular -s",
      prompt: `Lenguini stellt eine Kollegin vor.`,
      sentence: `She ___ at a language school in Berlin.`,
      options: ["work", "works", "working"],
      correctIndex: 1,
      rationale: `In der dritten Person Singular bekommt das Verb im Present Simple ein -s. Das fehlende -s ist der häufigste Fehler deutschsprachiger Lernender überhaupt.`,
    },
    {
      level: "A1",
      focus: "Unbestimmter Artikel a und an",
      prompt: `Berufsbezeichnung.`,
      sentence: `Lenguini is ___ English teacher.`,
      options: ["a", "an", "the"],
      correctIndex: 1,
      rationale: `"an" steht vor Vokal-LAUTEN, nicht vor Vokal-Buchstaben. "English" beginnt gesprochen mit einem Vokal, also "an".`,
    },
    {
      level: "A1",
      focus: "there is und there are",
      prompt: `Beschreibung eines Zimmers.`,
      sentence: `___ two cats on the sofa.`,
      options: ["There is", "There are", "It are"],
      correctIndex: 1,
      rationale: `Bei Pluralsubjekten steht "there are". Das deutsche "es gibt" bleibt unverändert, das englische Äquivalent richtet sich nach der Zahl.`,
    },
    {
      level: "A1",
      focus: "Fragebildung mit do",
      prompt: `Frage an eine fremde Person.`,
      sentence: `___ you speak German?`,
      options: ["Are", "Do", "Have"],
      correctIndex: 1,
      rationale: `Vollverben brauchen im Present Simple das Hilfsverb "do" zur Fragebildung. Die deutsche Wortstellung lässt sich nicht direkt übertragen.`,
    },
    {
      level: "A1",
      focus: "Possessivbegleiter",
      prompt: `Etwas zeigen.`,
      sentence: `This is ___ notebook, not yours.`,
      options: ["my", "mine", "me"],
      correctIndex: 0,
      rationale: `"my" steht vor dem Nomen, "mine" ersetzt es. Der Satz nennt das Nomen, also braucht er die begleitende Form.`,
    },
    // ---------------------------------------------------------------- A2
    {
      level: "A2",
      focus: "Past Simple unregelmäßiger Verben",
      prompt: `Rückblick auf eine Reise.`,
      sentence: `We ___ to London last summer.`,
      options: ["goed", "went", "have gone"],
      correctIndex: 1,
      rationale: `"go" ist unregelmäßig: go, went, gone. Die Zeitangabe "last summer" schließt zudem das Present Perfect aus.`,
    },
    {
      level: "A2",
      focus: "Komparativ kurzer Adjektive",
      prompt: `Zwei Sprachen im Vergleich.`,
      sentence: `For me, English is ___ than German.`,
      options: ["more easy", "easier", "easyer"],
      correctIndex: 1,
      rationale: `Zweisilbige Adjektive auf -y steigern mit -er, wobei y zu i wird. "more" bleibt den längeren Adjektiven vorbehalten.`,
    },
    {
      level: "A2",
      focus: "going to bei sichtbaren Anzeichen",
      prompt: `Blick zum Himmel.`,
      sentence: `Look at those clouds – it ___ rain.`,
      options: ["will", "is going to", "would"],
      correctIndex: 1,
      rationale: `"going to" nutzt man bei sichtbaren Anzeichen im Hier und Jetzt, "will" bei spontanen Entscheidungen oder reinen Vermutungen. Die Wolken sind das Indiz.`,
    },
    {
      level: "A2",
      focus: "some und any",
      prompt: `Verneinter Satz.`,
      sentence: `Sorry, I don't have ___ time today.`,
      options: ["some", "any", "no any"],
      correctIndex: 1,
      rationale: `In verneinten Sätzen und Fragen steht "any", in bejahenden Aussagen "some". Doppelte Verneinung gilt im Standardenglisch als falsch.`,
    },
    {
      level: "A2",
      focus: "Zeitpräpositionen",
      prompt: `Terminabsprache.`,
      sentence: `The lesson starts ___ eight o'clock ___ Monday.`,
      options: ["at / on", "on / at", "in / on"],
      correctIndex: 0,
      rationale: `"at" für Uhrzeiten, "on" für Tage und Daten, "in" für Monate und Jahre. Das Deutsche nutzt für alle drei "um" oder "am" – die Unterscheidung muss neu gelernt werden.`,
    },
    // ---------------------------------------------------------------- B1
    {
      level: "B1",
      focus: "Present Perfect und Past Simple",
      prompt: `Welcher Satz ist korrekt?`,
      options: [
        "I have seen him yesterday.",
        "I saw him yesterday.",
        "I have saw him yesterday.",
      ],
      correctIndex: 1,
      rationale: `Eine abgeschlossene Zeitangabe wie "yesterday" schließt das Present Perfect aus. Das deutsche Perfekt kennt diese Einschränkung nicht – daher der hartnäckige Fehler.`,
    },
    {
      level: "B1",
      focus: "since und for",
      prompt: `Dauer und Zeitpunkt.`,
      sentence: `I've been living in Cologne ___ 2019.`,
      options: ["since", "for", "from"],
      correctIndex: 0,
      rationale: `"since" nennt den Startpunkt, "for" die Zeitspanne: since 2019, for six years. Deutsch verwendet in beiden Fällen "seit".`,
    },
    {
      level: "B1",
      focus: "First Conditional",
      prompt: `Realistische Bedingung.`,
      sentence: `If it rains tomorrow, we ___ at home.`,
      options: ["will stay", "would stay", "will have stayed"],
      correctIndex: 0,
      rationale: `Im realen Bedingungssatz steht nach "if" das Präsens, im Hauptsatz "will". Ein "will" im if-Satz selbst ist der klassische Fehler.`,
    },
    {
      level: "B1",
      focus: "used to für vergangene Gewohnheiten",
      prompt: `Etwas, das früher galt.`,
      sentence: `I ___ smoke, but I gave up three years ago.`,
      options: ["used to", "am used to", "use to"],
      correctIndex: 0,
      rationale: `"used to" plus Infinitiv beschreibt eine beendete Gewohnheit. "be used to" plus -ing bedeutet dagegen "gewohnt sein an" – ein völlig anderer Sachverhalt.`,
    },
    {
      level: "B1",
      focus: "Indirekte Rede und backshift",
      prompt: `Wiedergabe einer Aussage.`,
      sentence: `He said he ___ tired and wanted to leave.`,
      options: ["is", "was", "has been"],
      correctIndex: 1,
      rationale: `Steht das einleitende Verb in der Vergangenheit, rückt die Zeitform der wiedergegebenen Aussage eine Stufe zurück. Deutsch nutzt stattdessen den Konjunktiv.`,
    },
    // ---------------------------------------------------------------- B2
    {
      level: "B2",
      focus: "Third Conditional",
      prompt: `Irreale Bedingung in der Vergangenheit.`,
      sentence: `If I had known you were in town, I ___ you.`,
      options: ["would call", "would have called", "will have called"],
      correctIndex: 1,
      rationale: `Der Third Conditional verbindet "had" plus Partizip im if-Satz mit "would have" plus Partizip im Hauptsatz. Beide Hälften müssen in die Vergangenheit zeigen.`,
    },
    {
      level: "B2",
      focus: "Gerund und Infinitiv mit Bedeutungswechsel",
      prompt: `Was bedeutet "I stopped drinking coffee."?`,
      options: [
        "Ich habe angehalten, um Kaffee zu trinken.",
        "Ich habe aufgehört, Kaffee zu trinken.",
        "Ich habe vergessen, Kaffee zu trinken.",
      ],
      correctIndex: 1,
      rationale: `"stop" plus -ing bedeutet aufhören, "stop" plus to bedeutet anhalten, um etwas zu tun. Bei remember, forget und try wirkt derselbe Mechanismus.`,
    },
    {
      level: "B2",
      focus: "Passiv mit Verben des Sagens",
      prompt: `Unpersönliche Zuschreibung.`,
      sentence: `He is said ___ one of the best translators in the field.`,
      options: ["to be", "being", "that he is"],
      correctIndex: 0,
      rationale: `Nach dem Passiv von say, believe und think folgt der Infinitiv mit "to". Die Konstruktion erlaubt es, eine Behauptung wiederzugeben, ohne sie sich zuzuschreiben.`,
    },
    {
      level: "B2",
      focus: "Phrasal Verbs",
      prompt: `Einen Termin verschieben.`,
      sentence: `The meeting was put ___ until Friday.`,
      options: ["out", "off", "up"],
      correctIndex: 1,
      rationale: `"put off" heißt verschieben, "put up" beherbergen, "put out" löschen. Die Partikel trägt die gesamte Bedeutung – das Verb allein sagt fast nichts.`,
    },
    {
      level: "B2",
      focus: "Kollokation mit make",
      prompt: `Feste Verbindung.`,
      sentence: `She ___ a strong case for changing the schedule.`,
      options: ["did", "made", "took"],
      correctIndex: 1,
      rationale: `"make a case" ist die feste Verbindung für ein Argument darlegen. Kollokationen folgen keiner Regel – sie werden als Einheit gelernt oder gar nicht.`,
    },
    // ---------------------------------------------------------------- C1
    {
      level: "C1",
      focus: "Inversion nach negativen Adverbien",
      prompt: `Betonter Satzanfang.`,
      sentence: `Rarely ___ such a convincing performance.`,
      options: ["I have seen", "have I seen", "did I have seen"],
      correctIndex: 1,
      rationale: `Steht ein negatives oder einschränkendes Adverb am Satzanfang – rarely, seldom, never, hardly – folgt die Inversion wie in einer Frage. Sie hebt den Satz stilistisch deutlich an.`,
    },
    {
      level: "C1",
      focus: "Mandative Subjunctive",
      prompt: `Nachdrückliche Forderung.`,
      sentence: `The committee insisted that he ___ present at the hearing.`,
      options: ["is", "be", "was"],
      correctIndex: 1,
      rationale: `Nach insist, demand, recommend und suggest steht die Grundform ohne Anpassung an die Person. Im britischen Englisch ist "should be" die verbreitete Alternative.`,
    },
    {
      level: "C1",
      focus: "would rather mit zweitem Subjekt",
      prompt: `Höflicher Wunsch an eine andere Person.`,
      sentence: `I'd rather you ___ that in front of the clients.`,
      options: ["don't say", "didn't say", "wouldn't say"],
      correctIndex: 1,
      rationale: `"would rather" mit einem zweiten Subjekt verlangt die Vergangenheitsform, obwohl Gegenwart gemeint ist. Die Distanz der Zeitform erzeugt die Höflichkeit.`,
    },
    {
      level: "C1",
      focus: "Cleft sentences",
      prompt: `Welcher Satz hebt gezielt den ORT hervor?`,
      options: [
        "It was in Dublin that she finally found her voice.",
        "It was she who finally found her voice in Dublin.",
        "What she found in Dublin was her voice.",
      ],
      correctIndex: 0,
      rationale: `Die Spaltsatz-Konstruktion stellt genau das Element zwischen "It was" und "that", das betont werden soll. Verschiebt man das Element, verschiebt sich der Fokus.`,
    },
    {
      level: "C1",
      focus: "Konzessive Konstruktionen",
      prompt: `Einräumung im gehobenen Register.`,
      sentence: `___ he tried, he could not convince the board.`,
      options: ["However hard", "How hard", "Whatever hard"],
      correctIndex: 0,
      rationale: `"however" plus Adjektiv oder Adverb bildet die konzessive Formel "wie sehr auch". "how" leitet dagegen eine Frage ein und funktioniert hier nicht.`,
    },
    // ---------------------------------------------------------------- C2
    {
      level: "C2",
      focus: "Understatement und Implikatur",
      prompt: `Eine britische Kollegin sagt zu deinem Entwurf: "That's an interesting choice." Was ist wahrscheinlich gemeint?`,
      options: [
        "Sie findet den Entwurf spannend.",
        "Sie hält den Entwurf für fragwürdig.",
        "Sie hat keine Meinung dazu.",
      ],
      correctIndex: 1,
      rationale: `Im britischen Register ist "interesting" in dieser Position ein höflich verpackter Einwand. Wer die Aussage wörtlich nimmt, überhört die eigentliche Botschaft komplett.`,
    },
    {
      level: "C2",
      focus: "Euphemismus",
      prompt: `Was bedeutet "He was rather economical with the truth."?`,
      options: [
        "Er war sparsam mit Worten.",
        "Er hat gelogen.",
        "Er hat die Wahrheit verteidigt.",
      ],
      correctIndex: 1,
      rationale: `Die Wendung ist ein bekannter Euphemismus für Lügen, geprägt in einem britischen Gerichtsverfahren. Die Höflichkeit der Formulierung verschärft den Vorwurf, statt ihn zu mildern.`,
    },
    {
      level: "C2",
      focus: "Semantische Präzision",
      prompt: `Ein unparteiischer Schiedsrichter.`,
      sentence: `A good referee must remain entirely ___ .`,
      options: ["uninterested", "disinterested", "not interested"],
      correctIndex: 1,
      rationale: `"disinterested" heißt unparteiisch, ohne eigenes Interesse am Ausgang. "uninterested" heißt gelangweilt. Die Verwechslung kehrt die Aussage ins Absurde.`,
    },
    {
      level: "C2",
      focus: "Kollokation von Intensivierern",
      prompt: `Welcher Intensivierer passt?`,
      sentence: `The allegations turned out to be ___ unfounded.`,
      options: ["highly", "wholly", "strongly"],
      correctIndex: 1,
      rationale: `"unfounded" ist ein absoluter Begriff und verträgt nur absolute Intensivierer: wholly, entirely, completely. Graduelle wie "highly" kollidieren mit der Bedeutung.`,
    },
    {
      level: "C2",
      focus: "Register in formeller Korrespondenz",
      prompt: `Welche Formulierung ist in einer Bewerbung an eine unbekannte Personalabteilung unangemessen?`,
      options: [
        "I would welcome the opportunity to discuss my application.",
        "Just wanted to check in about my application.",
        "I should be glad to provide any further information.",
      ],
      correctIndex: 1,
      rationale: `"just wanted to check in" gehört ins kollegiale Register unter Bekannten. In der Erstansprache signalisiert die Verkürzung fehlende Distanzkompetenz – der eigentliche C2-Prüfgegenstand.`,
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
  placement: bank("es-p", [
    // ---------------------------------------------------------------- A1
    {
      level: "A1",
      focus: "ser für Herkunft",
      prompt: `Lenguini stellt sich vor.`,
      sentence: `Yo ___ de Alemania.`,
      options: ["soy", "estoy", "es"],
      correctIndex: 0,
      rationale: `Herkunft, Identität und Beruf verlangen "ser". "estar" beschreibt Zustände und Orte – wer hier "estoy" sagt, behauptet, sich gerade in Deutschland zu befinden.`,
    },
    {
      level: "A1",
      focus: "Genus bei Ausnahmen auf -ma",
      prompt: `Ein häufiges Wort mit unerwartetem Artikel.`,
      sentence: `___ problema es muy difícil.`,
      options: ["La", "El", "Lo"],
      correctIndex: 1,
      rationale: `Nomen griechischen Ursprungs auf -ma sind maskulin: el problema, el tema, el sistema. Die Endung -a führt hier in die Irre.`,
    },
    {
      level: "A1",
      focus: "Altersangabe mit tener",
      prompt: `Nach dem Alter gefragt.`,
      sentence: `Tengo veinticinco ___.`,
      options: ["años", "viejo", "edad"],
      correctIndex: 0,
      rationale: `Das Alter wird mit "tener … años" ausgedrückt, nicht mit "sein". Spanisch denkt Alter als Besitz, nicht als Eigenschaft.`,
    },
    {
      level: "A1",
      focus: "Reflexivpronomen in der Frage",
      prompt: `Nach dem Namen fragen.`,
      sentence: `¿Cómo ___ llamas?`,
      options: ["se", "te", "me"],
      correctIndex: 1,
      rationale: `"llamarse" ist reflexiv, das Pronomen richtet sich nach der angesprochenen Person: te llamas. "me llamo" wäre die Antwort, nicht die Frage.`,
    },
    {
      level: "A1",
      focus: "Konjugation der ersten Person Plural",
      prompt: `Über die eigene Lerngruppe.`,
      sentence: `Nosotros ___ español todos los martes.`,
      options: ["hablamos", "hablan", "habláis"],
      correctIndex: 0,
      rationale: `Die Endung -amos gehört zu "nosotros". Spanisch markiert die Person so deutlich im Verb, dass das Subjektpronomen meist wegfällt.`,
    },
    // ---------------------------------------------------------------- A2
    {
      level: "A2",
      focus: "Indefinido unregelmäßiger Verben",
      prompt: `Bericht über gestern.`,
      sentence: `Ayer ___ a Madrid en tren.`,
      options: ["fui", "iba", "voy"],
      correctIndex: 0,
      rationale: `"ayer" markiert eine abgeschlossene Handlung, also Indefinido. "ir" und "ser" teilen sich im Indefinido dieselbe unregelmäßige Form: fui.`,
    },
    {
      level: "A2",
      focus: "Konstruktion mit gustar",
      prompt: `Vorlieben ausdrücken.`,
      sentence: `Me ___ mucho los libros de historia.`,
      options: ["gusta", "gustan", "gusto"],
      correctIndex: 1,
      rationale: `Bei "gustar" ist das Gefallende das Subjekt, nicht die Person. Im Plural richtet sich das Verb nach den Büchern: gustan.`,
    },
    {
      level: "A2",
      focus: "por und para",
      prompt: `Ein Geschenk überreichen.`,
      sentence: `Este regalo es ___ ti.`,
      options: ["por", "para", "a"],
      correctIndex: 1,
      rationale: `"para" nennt Empfänger, Ziel und Zweck, "por" Grund, Tausch und Weg. Deutsch verwendet für beides "für" – daher die anhaltende Verwechslung.`,
    },
    {
      level: "A2",
      focus: "hay und estar",
      prompt: `Etwas Unbestimmtes verorten.`,
      sentence: `___ un banco en la esquina.`,
      options: ["Hay", "Está", "Es"],
      correctIndex: 0,
      rationale: `"hay" führt Unbestimmtes ein, "estar" verortet bereits Bekanntes. Der Artikel verrät, welches von beiden gebraucht wird.`,
    },
    {
      level: "A2",
      focus: "estar bei veränderlichen Zuständen",
      prompt: `Klage im Restaurant.`,
      sentence: `Camarero, la sopa ___ fría.`,
      options: ["es", "está", "hay"],
      correctIndex: 1,
      rationale: `"está fría" beschreibt einen unerwarteten Zustand – die Suppe ist kalt geworden. "es fría" würde bedeuten, dass sie ihrer Natur nach kalt serviert wird.`,
    },
    // ---------------------------------------------------------------- B1
    {
      level: "B1",
      focus: "Imperfecto für Gewohnheiten",
      prompt: `Erinnerung an die Kindheit.`,
      sentence: `Cuando era niño, ___ en Sevilla todos los veranos.`,
      options: ["viví", "vivía", "he vivido"],
      correctIndex: 1,
      rationale: `Wiederkehrende Gewohnheiten und Hintergrundbeschreibungen der Vergangenheit stehen im Imperfecto. Das Indefinido würde ein einmaliges, abgeschlossenes Ereignis markieren.`,
    },
    {
      level: "B1",
      focus: "Subjuntivo nach Wunschausdrücken",
      prompt: `Gute Wünsche.`,
      sentence: `Espero que ___ bien en el examen.`,
      options: ["estás", "estés", "estarás"],
      correctIndex: 1,
      rationale: `Ausdrücke des Wunsches, des Zweifels und der Emotion lösen nach "que" den Subjuntivo aus. Der Sprecher äußert eine Hoffnung, keine Tatsache.`,
    },
    {
      level: "B1",
      focus: "Pronomenfolge",
      prompt: `Zwei Pronomen kombinieren.`,
      sentence: `¿El libro? Ya ___ di ayer.`,
      options: ["le lo", "se lo", "lo le"],
      correctIndex: 1,
      rationale: `Treffen zwei Pronomen der dritten Person aufeinander, wird "le" zu "se". Die Reihenfolge ist immer indirekt vor direkt: se lo.`,
    },
    {
      level: "B1",
      focus: "Futuro simple",
      prompt: `Plan für morgen.`,
      sentence: `Mañana ___ a la playa con Lenguini.`,
      options: ["iré", "iba", "fui"],
      correctIndex: 0,
      rationale: `Das Futuro simple hängt seine Endungen an den vollen Infinitiv. Bei "ir" ist die Form regelmäßig – anders als im Indefinido, wo sie völlig ausschert.`,
    },
    {
      level: "B1",
      focus: "Indefinido und Imperfecto im Kontrast",
      prompt: `Welcher Satz erzählt korrekt?`,
      options: [
        "Mientras leía, sonó el teléfono.",
        "Mientras leí, sonaba el teléfono.",
        "Mientras leí, sonó el teléfono siempre.",
      ],
      correctIndex: 0,
      rationale: `Das Imperfecto liefert den laufenden Hintergrund, das Indefinido das eintretende Ereignis. Diese Arbeitsteilung ist der Kern des spanischen Erzählens.`,
    },
    // ---------------------------------------------------------------- B2
    {
      level: "B2",
      focus: "Irrealer Bedingungssatz",
      prompt: `Ein Wunsch ohne Aussicht.`,
      sentence: `Si tuviera más tiempo, ___ por toda Sudamérica.`,
      options: ["viajaría", "viajara", "viajaré"],
      correctIndex: 0,
      rationale: `Der irreale Bedingungssatz kombiniert Imperfecto de Subjuntivo im si-Satz mit Condicional im Hauptsatz. Ein Subjuntivo in beiden Hälften ist der häufigste Fehler.`,
    },
    {
      level: "B2",
      focus: "llevar mit Gerundium",
      prompt: `Dauer einer laufenden Tätigkeit.`,
      sentence: `___ dos años estudiando español.`,
      options: ["Hago", "Llevo", "Soy"],
      correctIndex: 1,
      rationale: `"llevar" plus Zeitangabe plus Gerundium drückt aus, wie lange etwas schon andauert. Es entspricht dem deutschen "seit zwei Jahren" mit Präsens.`,
    },
    {
      level: "B2",
      focus: "Verneinter Imperativ",
      prompt: `Warnung aussprechen.`,
      sentence: `Por favor, no ___ eso delante de los clientes.`,
      options: ["haces", "hagas", "haz"],
      correctIndex: 1,
      rationale: `Der verneinte Imperativ nutzt die Subjuntivo-Formen. Der bejahte Imperativ hat eigene Formen – die Verneinung kehrt das System komplett um.`,
    },
    {
      level: "B2",
      focus: "aunque mit Indikativ oder Subjuntivo",
      prompt: `Der Sprecher WEISS, dass es teuer ist, und kauft trotzdem.`,
      sentence: `Aunque ___ caro, lo voy a comprar.`,
      options: ["sea", "es", "fuera"],
      correctIndex: 1,
      rationale: `"aunque" mit Indikativ präsentiert die Einräumung als bekannte Tatsache, mit Subjuntivo als bloße Möglichkeit. Die Modusform trägt hier die gesamte Information über den Wissensstand.`,
    },
    {
      level: "B2",
      focus: "Passivkonstruktion mit se",
      prompt: `Unpersönliche Aussage.`,
      sentence: `En Argentina ___ mucha carne.`,
      options: ["se come", "es comida", "come"],
      correctIndex: 0,
      rationale: `Spanisch bevorzugt die Konstruktion mit "se" gegenüber dem echten Passiv. Die Passivform klingt im Alltag steif bis fremd.`,
    },
    // ---------------------------------------------------------------- C1
    {
      level: "C1",
      focus: "Irrealer Bedingungssatz der Vergangenheit",
      prompt: `Eine verpasste Gelegenheit.`,
      sentence: `Si lo hubiera sabido, te ___ inmediatamente.`,
      options: ["habría llamado", "habré llamado", "llamaría"],
      correctIndex: 0,
      rationale: `Pluscuamperfecto de Subjuntivo im si-Satz, Condicional compuesto im Hauptsatz. Beide Hälften müssen in die abgeschlossene Vergangenheit zeigen.`,
    },
    {
      level: "C1",
      focus: "Infinitivkonstruktion mit de",
      prompt: `Was bedeutet "De haberlo sabido, no habría venido."?`,
      options: [
        "Nachdem ich es erfahren hatte, kam ich nicht.",
        "Hätte ich es gewusst, wäre ich nicht gekommen.",
        "Weil ich es wusste, kam ich nicht.",
      ],
      correctIndex: 1,
      rationale: `"de" plus Infinitivo compuesto ersetzt den irrealen si-Satz und hebt das Register deutlich. Die Konstruktion ist in Presse und Literatur häufig, im Alltag selten.`,
    },
    {
      level: "C1",
      focus: "Queísmo vermeiden",
      prompt: `Welche Form ist korrekt?`,
      sentence: `Me alegro ___ que hayas venido.`,
      options: ["de", "por", "en"],
      correctIndex: 0,
      rationale: `"alegrarse de algo" verlangt die Präposition. Sie wegzulassen ist der sogenannte Queísmo – ein Fehler, den auch Muttersprachler regelmäßig machen.`,
    },
    {
      level: "C1",
      focus: "Konzessive Formeln",
      prompt: `Verstärkte Einräumung.`,
      sentence: `Por más que ___, no consiguió convencerlos.`,
      options: ["insistió", "insistiera", "insistía"],
      correctIndex: 1,
      rationale: `"por más que" verlangt den Subjuntivo, wenn das Bemühen als vergeblich dargestellt wird. Die Formel gehört zum gehobenen konzessiven Repertoire.`,
    },
    {
      level: "C1",
      focus: "sino und pero",
      prompt: `Korrektur einer Verneinung.`,
      sentence: `No quiero café, ___ té.`,
      options: ["pero", "sino", "sin embargo"],
      correctIndex: 1,
      rationale: `"sino" ersetzt eine verneinte Aussage durch die richtige, "pero" schränkt eine bejahte ein. Die Grenze verläuft anders als im deutschen Paar "sondern" und "aber".`,
    },
    // ---------------------------------------------------------------- C2
    {
      level: "C2",
      focus: "Litotes im Alltag",
      prompt: `Ein spanischer Freund probiert dein Essen und sagt: "Oye, no está nada mal." Was ist gemeint?`,
      options: [
        "Es ist gerade so essbar.",
        "Es ist wirklich gut.",
        "Er hat keine Meinung dazu.",
      ],
      correctIndex: 1,
      rationale: `"no está nada mal" ist im Spanischen ausgewachsenes Lob, keine mäßige Bewertung. Wer die doppelte Verneinung wörtlich nimmt, hört Zurückhaltung, wo Begeisterung gemeint ist.`,
    },
    {
      level: "C2",
      focus: "Kollokation",
      prompt: `Feste Wendung.`,
      sentence: `Hay que ___ en cuenta todos los factores antes de decidir.`,
      options: ["tomar", "hacer", "poner"],
      correctIndex: 0,
      rationale: `"tomar en cuenta" beziehungsweise "tener en cuenta" ist die feste Wendung für berücksichtigen. Andere Verben sind grammatisch möglich, aber idiomatisch unmöglich.`,
    },
    {
      level: "C2",
      focus: "Register in formeller Korrespondenz",
      prompt: `Welche Formulierung ist in einer E-Mail an eine unbekannte Behörde unangemessen?`,
      options: [
        "Le agradecería que me informara sobre el procedimiento.",
        "A ver si me cuentas cómo va el tema.",
        "Quedo a la espera de su respuesta.",
      ],
      correctIndex: 1,
      rationale: `"a ver si me cuentas" duzt und plaudert. In der behördlichen Erstansprache ist nicht die Freundlichkeit das Problem, sondern der Verlust der Distanzform.`,
    },
    {
      level: "C2",
      focus: "Diatopische Variation",
      prompt: `In Argentinien hört man statt "tú tienes":`,
      options: ["vos tenés", "vos tienes", "tú tenés"],
      correctIndex: 0,
      rationale: `Der Voseo hat eigene Verbformen mit Endbetonung: vos tenés, vos sos, vos querés. Pronomen und Verbform müssen zusammenpassen – Mischformen sind kein Register, sondern ein Fehler.`,
    },
    {
      level: "C2",
      focus: "Falsche Freunde",
      prompt: `Welches Verb bedeutet "beachten, sich kümmern um"?`,
      options: ["atender", "asistir", "pretender"],
      correctIndex: 0,
      rationale: `"atender" heißt bedienen oder sich kümmern, "asistir" heißt teilnehmen – nicht assistieren –, "pretender" heißt beabsichtigen. Alle drei führen deutschsprachige Lernende regelmäßig in die Irre.`,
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
  placement: bank("fr-p", [
    // ---------------------------------------------------------------- A1
    {
      level: "A1",
      focus: "Präsenskonjugation der -er-Verben",
      prompt: `Lenguini stellt sich vor.`,
      sentence: `Je ___ allemand et un peu français.`,
      options: ["parle", "parles", "parler"],
      correctIndex: 0,
      rationale: `Die erste Person Singular der -er-Verben endet auf -e. Die Endungen -e, -es und -ent klingen identisch – der Unterschied existiert nur schriftlich.`,
    },
    {
      level: "A1",
      focus: "Elision vor Vokal",
      prompt: `Bestimmter Artikel vor Vokal.`,
      sentence: `Elle étudie à ___ université de Strasbourg.`,
      options: ["la", "l'", "le"],
      correctIndex: 1,
      rationale: `Vor Vokal oder stummem h wird der Artikel elidiert. Das grammatische Geschlecht bleibt feminin, nur die Form verkürzt sich.`,
    },
    {
      level: "A1",
      focus: "Verneinung mit ne … pas",
      prompt: `Etwas nicht verstehen.`,
      sentence: `Je ___ comprends pas cette phrase.`,
      options: ["ne", "n'", "pas"],
      correctIndex: 0,
      rationale: `Die Verneinung klammert das konjugierte Verb ein. Vor Konsonant bleibt "ne" ungekürzt, elidiert wird nur vor Vokal.`,
    },
    {
      level: "A1",
      focus: "avoir für Besitz",
      prompt: `Über Haustiere.`,
      sentence: `Lenguini ___ trois chats à la maison.`,
      options: ["est", "a", "as"],
      correctIndex: 1,
      rationale: `Besitz wird mit "avoir" ausgedrückt. Die Form "a" gehört zur dritten Person Singular, "as" zur zweiten.`,
    },
    {
      level: "A1",
      focus: "Reflexivpronomen mit Elision",
      prompt: `Nach dem Namen fragen.`,
      sentence: `Comment ___ appelles-tu ?`,
      options: ["te", "t'", "se"],
      correctIndex: 1,
      rationale: `"s'appeler" ist reflexiv, das Pronomen elidiert vor dem Vokal. Die Elision ist im Französischen keine Nachlässigkeit, sondern Pflicht.`,
    },
    // ---------------------------------------------------------------- A2
    {
      level: "A2",
      focus: "Passé composé mit être",
      prompt: `Bericht über gestern.`,
      sentence: `Hier, je ___ allé au marché.`,
      options: ["ai", "suis", "étais"],
      correctIndex: 1,
      rationale: `Verben der Bewegung und Zustandsänderung bilden das Passé composé mit "être": aller, venir, partir, arriver. Das Partizip richtet sich dann nach dem Subjekt.`,
    },
    {
      level: "A2",
      focus: "Partizip Perfekt der -er-Verben",
      prompt: `Was du gegessen hast.`,
      sentence: `J'ai ___ une crêpe au caramel.`,
      options: ["mangé", "manger", "mangez"],
      correctIndex: 0,
      rationale: `Partizip auf -é, Infinitiv auf -er, zweite Person Plural auf -ez – alle drei klingen gleich. Nach "avoir" steht zwingend das Partizip.`,
    },
    {
      level: "A2",
      focus: "Futur proche",
      prompt: `Unmittelbarer Plan.`,
      sentence: `Je ___ partir dans cinq minutes.`,
      options: ["vais", "vas", "irai"],
      correctIndex: 0,
      rationale: `Das Futur proche bildet sich aus "aller" im Präsens plus Infinitiv. Es ist im gesprochenen Französisch weit häufiger als das Futur simple.`,
    },
    {
      level: "A2",
      focus: "Adjektivangleichung",
      prompt: `Beschreibung eines Kleidungsstücks.`,
      sentence: `Elle porte une robe ___.`,
      options: ["blanc", "blanche", "blancs"],
      correctIndex: 1,
      rationale: `Adjektive richten sich in Geschlecht und Zahl nach dem Nomen. "blanc" bildet die feminine Form unregelmäßig zu "blanche".`,
    },
    {
      level: "A2",
      focus: "Teilungsartikel",
      prompt: `Unbestimmte Menge.`,
      sentence: `Le matin, je bois ___ eau et ___ café.`,
      options: ["de l' / du", "de la / de le", "l' / le"],
      correctIndex: 0,
      rationale: `Der Teilungsartikel bezeichnet eine unbestimmte Menge: du, de la, de l'. "de le" existiert nicht – es verschmilzt immer zu "du".`,
    },
    // ---------------------------------------------------------------- B1
    {
      level: "B1",
      focus: "Imparfait für Hintergrund",
      prompt: `Erinnerung an früher.`,
      sentence: `Quand j'étais jeune, j'___ à Lyon.`,
      options: ["ai habité", "habitais", "habiterai"],
      correctIndex: 1,
      rationale: `Das Imparfait beschreibt Zustände und Gewohnheiten der Vergangenheit. Das Passé composé würde ein abgeschlossenes Einzelereignis markieren.`,
    },
    {
      level: "B1",
      focus: "Pronomen en",
      prompt: `Mengenangabe ohne Wiederholung.`,
      sentence: `Des frères ? J'___ ai deux.`,
      options: ["y", "en", "le"],
      correctIndex: 1,
      rationale: `"en" ersetzt Ergänzungen mit "de" und alle Mengenangaben, "y" solche mit "à" oder Ortsangaben. Deutsch lässt hier meist einfach weg.`,
    },
    {
      level: "B1",
      focus: "Angleichung des Partizips",
      prompt: `Welcher Satz ist korrekt?`,
      options: [
        "La lettre que j'ai écrit hier.",
        "La lettre que j'ai écrite hier.",
        "La lettre que j'ai écrites hier.",
      ],
      correctIndex: 1,
      rationale: `Steht das direkte Objekt vor dem Verb, gleicht sich das Partizip an – auch bei "avoir". Diese Regel ist gefürchtet, weil man sie fast nie hört, nur schreibt.`,
    },
    {
      level: "B1",
      focus: "Futur simple nach quand",
      prompt: `Zukunftsbezug im Nebensatz.`,
      sentence: `Quand tu ___ à Paris, appelle-moi.`,
      options: ["arrives", "arriveras", "arriverais"],
      correctIndex: 1,
      rationale: `Nach "quand" mit Zukunftsbezug steht im Französischen das Futur – anders als im Deutschen und Englischen, wo das Präsens genügt.`,
    },
    {
      level: "B1",
      focus: "depuis mit Präsens",
      prompt: `Dauer bis in die Gegenwart.`,
      sentence: `J'___ le français depuis trois ans.`,
      options: ["apprends", "ai appris", "apprenais"],
      correctIndex: 0,
      rationale: `"depuis" steht mit dem Präsens, wenn die Handlung noch andauert. Das Passé composé würde signalisieren, dass sie beendet ist.`,
    },
    // ---------------------------------------------------------------- B2
    {
      level: "B2",
      focus: "Subjonctif nach Notwendigkeit",
      prompt: `Nachdrückliche Aufforderung.`,
      sentence: `Il faut que tu ___ avant huit heures.`,
      options: ["viens", "viennes", "viendras"],
      correctIndex: 1,
      rationale: `"il faut que" löst zwingend den Subjonctif aus. Ausdrücke der Notwendigkeit, des Wunsches und des Gefühls tun das ausnahmslos.`,
    },
    {
      level: "B2",
      focus: "Relativpronomen dont",
      prompt: `Relativsatz mit de-Ergänzung.`,
      sentence: `C'est le livre ___ je t'ai parlé.`,
      options: ["que", "dont", "où"],
      correctIndex: 1,
      rationale: `"dont" ersetzt eine Ergänzung mit "de". Da "parler de" die Präposition verlangt, ist "que" hier ausgeschlossen.`,
    },
    {
      level: "B2",
      focus: "Irrealer Bedingungssatz",
      prompt: `Hypothese in der Gegenwart.`,
      sentence: `Si j'avais plus de temps, je ___ tous les jours.`,
      options: ["lirais", "lirai", "lisais"],
      correctIndex: 0,
      rationale: `Imparfait im si-Satz, Conditionnel im Hauptsatz. Ein Conditionnel direkt nach "si" gilt als schwerer Fehler – auch bei Muttersprachlern.`,
    },
    {
      level: "B2",
      focus: "Gérondif",
      prompt: `Gleichzeitigkeit ausdrücken.`,
      sentence: `___ l'article, il a compris son erreur.`,
      options: ["En lisant", "Lisant", "Ayant lu"],
      correctIndex: 0,
      rationale: `Das Gérondif mit "en" markiert Gleichzeitigkeit oder Mittel und bezieht sich immer auf das Subjekt des Hauptsatzes. Das bloße Participe présent leistet das nicht.`,
    },
    {
      level: "B2",
      focus: "Subjonctif nach bien que",
      prompt: `Einräumung.`,
      sentence: `Bien qu'il ___ fatigué, il a terminé le travail.`,
      options: ["est", "soit", "était"],
      correctIndex: 1,
      rationale: `"bien que" und "quoique" verlangen immer den Subjonctif, auch wenn der Sachverhalt tatsächlich zutrifft. Die Konjunktion regiert den Modus, nicht die Wahrheit.`,
    },
    // ---------------------------------------------------------------- C1
    {
      level: "C1",
      focus: "Subjonctif passé",
      prompt: `Vorzeitigkeit im Subjonctif.`,
      sentence: `Je regrette qu'il ___ sans nous prévenir.`,
      options: ["parte", "soit parti", "est parti"],
      correctIndex: 1,
      rationale: `Der Subjonctif passé markiert, dass die Handlung vor dem Hauptsatzgeschehen liegt. Der einfache Subjonctif würde Gleichzeitigkeit oder Zukunft ausdrücken.`,
    },
    {
      level: "C1",
      focus: "ne explétif",
      prompt: `Welche Form gehört ins gehobene Register?`,
      sentence: `Partons avant qu'il ___ trop tard.`,
      options: ["ne soit", "soit pas", "n'est"],
      correctIndex: 0,
      rationale: `Nach "avant que", "de peur que" und "à moins que" steht ein "ne" ohne verneinende Bedeutung. Es ist reines Stilmerkmal des gehobenen Französisch.`,
    },
    {
      level: "C1",
      focus: "Inversion nach peut-être",
      prompt: `Welche Formulierung gehört ins gehobene Register?`,
      options: [
        "Peut-être il a raison.",
        "Peut-être a-t-il raison.",
        "Peut-être il a raison, peut-être.",
      ],
      correctIndex: 1,
      rationale: `Steht "peut-être" am Satzanfang, folgt im gepflegten Stil die Inversion. Alternativ setzt man "peut-être que" – die Variante ohne beides wirkt umgangssprachlich.`,
    },
    {
      level: "C1",
      focus: "Concordance des temps",
      prompt: `Indirekte Rede in der Vergangenheit.`,
      sentence: `Il m'a dit qu'il ___ le lendemain.`,
      options: ["viendra", "viendrait", "vient"],
      correctIndex: 1,
      rationale: `Steht das einleitende Verb in der Vergangenheit, wird das Futur zum Conditionnel – das sogenannte futur du passé. Die Zeitenfolge ist strenger als im Deutschen.`,
    },
    {
      level: "C1",
      focus: "Feste konzessive Wendung",
      prompt: `Was bedeutet "Quoi qu'il en soit, nous devons décider."?`,
      options: [
        "Was auch immer er davon hält, wir müssen entscheiden.",
        "Wie dem auch sei, wir müssen entscheiden.",
        "Obwohl er dabei ist, müssen wir entscheiden.",
      ],
      correctIndex: 1,
      rationale: `"quoi qu'il en soit" ist eine erstarrte Wendung mit der Bedeutung "wie dem auch sei". Sie lässt sich nicht Wort für Wort zerlegen.`,
    },
    // ---------------------------------------------------------------- C2
    {
      level: "C2",
      focus: "Litotes",
      prompt: `Eine Französin sagt über deinen Vortrag: "Ce n'était pas mal du tout." Was ist gemeint?`,
      options: [
        "Es war mittelmäßig.",
        "Es war richtig gut.",
        "Sie war unentschieden.",
      ],
      correctIndex: 1,
      rationale: `Die Litotes – Bejahung durch Verneinung des Gegenteils – ist ein Kernstück französischer Höflichkeit. "pas mal du tout" ist echtes Lob, keine Zurückhaltung.`,
    },
    {
      level: "C2",
      focus: "Falscher Freund",
      prompt: `Was bedeutet "Il prétend avoir tout compris."?`,
      options: [
        "Er behauptet, alles verstanden zu haben.",
        "Er beabsichtigt, alles zu verstehen.",
        "Er gibt vor, nichts verstanden zu haben.",
      ],
      correctIndex: 0,
      rationale: `"prétendre" heißt behaupten, oft mit einem Unterton des Zweifels – nicht "vorgeben" im deutschen Sinn und schon gar nicht "beabsichtigen". Das englische "pretend" führt zusätzlich in die Irre.`,
    },
    {
      level: "C2",
      focus: "Konnektoren des gehobenen Registers",
      prompt: `Welcher Konnektor räumt ein und schränkt zugleich ein?`,
      sentence: `Ses arguments sont solides. ___, la question du financement reste ouverte.`,
      options: [
        "Il n'en demeure pas moins que",
        "C'est pourquoi",
        "Autrement dit",
      ],
      correctIndex: 0,
      rationale: `"il n'en demeure pas moins que" räumt das Vorangegangene ein und hält zugleich einen Einwand aufrecht. "c'est pourquoi" folgert, "autrement dit" formuliert um – beide passen logisch nicht.`,
    },
    {
      level: "C2",
      focus: "Kollokation im formellen Register",
      prompt: `Feste Verbindung.`,
      sentence: `Le comité devra ___ un choix avant la fin du mois.`,
      options: ["opérer", "prendre", "produire"],
      correctIndex: 0,
      rationale: `"opérer un choix" gehört ins formelle Register, "faire un choix" ins alltägliche. "prendre" verbindet sich mit "décision", nicht mit "choix".`,
    },
    {
      level: "C2",
      focus: "Register in formeller Korrespondenz",
      prompt: `Welche Formulierung ist in einem Schreiben an eine unbekannte Behörde unangemessen?`,
      options: [
        "Je vous prie d'agréer, Madame, l'expression de mes salutations distinguées.",
        "Bon, tenez-moi au courant.",
        "Je me permets de vous solliciter au sujet de ma demande.",
      ],
      correctIndex: 1,
      rationale: `Die französische Verwaltungskorrespondenz ist stark formalisiert. "bon, tenez-moi au courant" bricht mit dieser Konvention so deutlich, dass es als Unhöflichkeit gelesen wird.`,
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
    summary: `Du verstehst vertraute Alltagsausdrücke und einfache Sätze, wenn dein Gegenüber langsam und deutlich spricht. Du kannst dich vorstellen und einfache Fragen zu deiner Person beantworten.`,
    gap: `Was noch fehlt, ist die Fähigkeit, Sätze selbst zu bauen statt sie abzurufen. Hier entscheidet sich, ob Sprache Werkzeug wird oder Vokabelliste bleibt.`,
    recommendation: `Zweimal wöchentlich Einzelunterricht mit hohem Sprechanteil. Auf diesem Niveau zählt Wiederholungsdichte mehr als Stoffmenge.`,
  },
  A2: {
    level: "A2",
    headline: `Du kommst im Alltag zurecht.`,
    summary: `Du verstehst Sätze zu Themen von unmittelbarer Bedeutung – Einkaufen, Arbeit, Umgebung – und kannst dich in einfachen Routinesituationen verständigen.`,
    gap: `Zusammenhängend erzählen fällt noch schwer. Sobald ein Gespräch von der Standardsituation abweicht, fehlen die Verbindungsstücke.`,
    recommendation: `Einzelunterricht mit Fokus auf zusammenhängendes Sprechen und die Vergangenheitsformen. Ab hier lohnt es sich, an eigenen Themen zu arbeiten statt an Lehrbuchkapiteln.`,
  },
  B1: {
    level: "B1",
    headline: `Du bist selbstständig unterwegs.`,
    summary: `Du bewältigst die meisten Situationen auf Reisen, kannst über Erfahrungen berichten und deine Meinung kurz begründen. Standardsprache zu vertrauten Themen verstehst du zuverlässig.`,
    gap: `Die Ausdrucksmittel bleiben hinter den Gedanken zurück – du weißt, was du sagen willst, aber nicht, wie du es genau sagst. Das ist der Punkt, an dem die meisten Lernenden stehen bleiben.`,
    recommendation: `Projektbasiertes Arbeiten an echten Inhalten deiner Wahl. B1 verlässt man nicht durch mehr Grammatik, sondern durch mehr Anlass.`,
  },
  B2: {
    level: "B2",
    headline: `Du diskutierst auf Augenhöhe.`,
    summary: `Du verstehst komplexe Texte, führst spontane Gespräche ohne größere Anstrengung für beide Seiten und kannst zu einem breiten Themenspektrum einen klaren Standpunkt vertreten.`,
    gap: `Was fehlt, ist Feinsteuerung: Register wechseln, Nuancen setzen, Implizites verstehen. Fehler sind selten geworden, aber der Ausdruck bleibt gleichförmig.`,
    recommendation: `Arbeit an Register und Idiomatik, idealerweise an fachlichen oder beruflichen Texten aus deinem eigenen Umfeld.`,
  },
  C1: {
    level: "C1",
    headline: `Du beherrschst die Sprache wirksam.`,
    summary: `Du verstehst anspruchsvolle, längere Texte und erfasst auch implizite Bedeutungen. Du drückst dich spontan und fließend aus, ohne erkennbar nach Worten suchen zu müssen.`,
    gap: `Auf diesem Niveau geht es nicht mehr um Richtigkeit, sondern um Präzision: die feine Unterscheidung zwischen zwei fast synonymen Wendungen, der bewusste Registerwechsel.`,
    recommendation: `Stilarbeit an eigenen Texten und Redeanlässen. Der Zuwachs ist ab hier klein, aber sichtbar – und genau der macht den Unterschied.`,
  },
  C2: {
    level: "C2",
    headline: `Du bewegst dich souverän.`,
    summary: `Du verstehst praktisch alles Gelesene und Gehörte mühelos, fasst aus verschiedenen Quellen zusammen und drückst auch feine Bedeutungsnuancen sicher aus.`,
    gap: `Der verbleibende Abstand zur Muttersprachlichkeit liegt in kulturell verankertem Wissen: Anspielungen, Humor, ungeschriebene Konventionen. Das lernt man nicht über Regeln.`,
    recommendation: `Gezielte Arbeit an Idiomatik, Anspielungen und kulturellem Kontext – oder Vorbereitung auf ein Zertifikat auf höchstem Niveau.`,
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

  if (state.reversalLevels.length >= 3) {
    const relevant = state.reversalLevels.slice(-REVERSALS_AVERAGED);
    const mean = relevant.reduce((sum, value) => sum + value, 0) / relevant.length;
    levelIndex = clampLevel(Math.round(mean));

    if (state.reversalLevels.length >= TARGET_REVERSALS && state.answers.length >= MIN_ITEMS) {
      confidence = "hoch";
      confidenceNote = `Die Einstufung hat sich über mehrere Umkehrpunkte stabilisiert.`;
    } else {
      confidence = "mittel";
      confidenceNote = `Die Einstufung ist plausibel, hat sich aber noch nicht vollständig eingependelt.`;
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
  }

  const floor = perLevel[CEFR_LEVELS[0]];
  if (floor.asked >= 3 && floor.correct / floor.asked < 0.5) {
    levelIndex = 0;
    confidence = "hoch";
    confidenceNote = `Auch die Items der Einstiegsstufe waren überwiegend noch nicht sicher.`;
  }

  const level = CEFR_LEVELS[levelIndex];

  const weakFocuses = Array.from(
    new Set(
      state.answers
        .filter((answer) => !answer.correct && answer.levelIndex <= levelIndex + 1)
        .map((answer) => answer.focus),
    ),
  ).slice(0, 3);

  return {
    level,
    levelIndex,
    confidence,
    confidenceNote,
    itemsAnswered: state.answers.length,
    correctCount: state.answers.filter((answer) => answer.correct).length,
    perLevel,
    weakFocuses,
    nextFocus: world.nextFocus[level],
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
