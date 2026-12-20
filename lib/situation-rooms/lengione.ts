/**
 * Stadtparlament Lengione (Raum B, Politik-Bankett): Demokratie erleben.
 *
 * 100 Sitze, drei Parteien, fünf Wahlkreise. Die Lenguini-Partei (orange) startet als kleinste
 * Fraktion und braucht für jede Maßnahme 51 Ja-Stimmen – also mindestens eine weitere Partei.
 * Jede Maßnahme hat Kosten (Haushalt je Legislatur), einen Ort in der Stadt und eine Zustimmung
 * der Bevölkerung je Wahlkreis. Die anderen Parteien stimmen nach ihrem Programm, nach dem, was
 * ihre Wählerinnen und Wähler wollen, und (Leopard) nach dem Haushalt. Bei der Wahl gewinnt, wer
 * in einem Wahlkreis beliebte Maßnahmen durchsetzt; wer Unbeliebtes beschließt oder Beliebtes
 * blockiert, verliert dort Stimmen. Sitze nach Sainte-Laguë wie bei vielen Kommunalwahlen.
 *
 * Alles bleibt im Browser (localStorage), nichts geht an einen Server.
 */

export type PartyId = "lenguini" | "leopard" | "loewe";
export type DistrictId = "altstadt" | "seeufer" | "schlossberg" | "neustadt" | "talfeld";
export type Category = "bildung" | "sport" | "kultur" | "umwelt" | "wirtschaft" | "verkehr" | "soziales";
export type Vote = "ja" | "nein" | "enthaltung";
export type Variant = "base" | "comp";
export type L = { de: string; en: string };
type PerDistrict = Record<DistrictId, number>;
type Others = "leopard" | "loewe";

export const SEATS = 100;
export const MAJORITY = 51;
export const TERM_BUDGET = 2_000_000;
export const MAX_OWN = 8;

// ---------------------------------------------------------------------------
// Parteien
// ---------------------------------------------------------------------------

export interface PartyDef {
  id: PartyId;
  name: L;
  short: L;
  color: string;
  /** helle Tönung für Flächen auf der Karte */
  tint: string;
  /** wofür die Partei steht (ein Satz, für die Fraktionsübersicht) */
  about: L;
}

/** Reihenfolge = Listenplatz (A, B, C) und Reihenfolge im Halbrund */
export const PARTIES: PartyDef[] = [
  {
    id: "lenguini",
    name: { de: "Lenguini-Partei", en: "Lenguini Party" },
    short: { de: "Lenguini", en: "Lenguini" },
    color: "#E8611C",
    tint: "#F6B48A",
    about: { de: "Deine Partei: Du bringst die Anträge ein und entscheidest, wofür Lengione Geld ausgibt.", en: "Your party: you table the motions and decide what Lengione spends its money on." },
  },
  {
    id: "leopard",
    name: { de: "Leopard-Partei", en: "Leopard Party" },
    short: { de: "Leopard", en: "Leopard" },
    color: "#2F6B55",
    tint: "#9CC2AE",
    about: { de: "Setzt auf Vereine, Betriebe und eine sparsame Stadtkasse; stark im Talfeld und am Schlossberg.", en: "Backs clubs, local businesses and a careful budget; strong in Valley Fields and on Castle Hill." },
  },
  {
    id: "loewe",
    name: { de: "Löwen-Partei", en: "Lion Party" },
    short: { de: "Löwe", en: "Lion" },
    color: "#5E3B8C",
    tint: "#BBA5D6",
    about: { de: "Setzt auf Kultur, Bildung und Orte, die allen offenstehen; stark in Altstadt und Neustadt.", en: "Backs culture, education and places open to everyone; strong in the Old Town and New Town." },
  },
];
export const partyOf = (id: PartyId) => PARTIES.find((p) => p.id === id)!;

// ---------------------------------------------------------------------------
// Wahlkreise
// ---------------------------------------------------------------------------

export interface DistrictDef {
  id: DistrictId;
  name: L;
  pop: number;
  /** wer hier wohnt (ein Satz) */
  about: L;
  /** Stimmenanteile bei der letzten Wahl (Prozent) */
  start: Record<PartyId, number>;
  /** was den Menschen hier wichtig ist (−2 … +2) – für eigene Vorschläge */
  pref: Record<Category, number>;
}

export const DISTRICTS: DistrictDef[] = [
  {
    id: "altstadt",
    name: { de: "Altstadt", en: "Old Town" },
    pop: 17_000,
    about: { de: "Gassen, Marktplatz und Fußgängerzone; viele Ältere und Studierende, einige Läden stehen leer.", en: "Lanes, the market square and the pedestrian zone; many older people and students, some shops stand empty." },
    start: { lenguini: 22, leopard: 36, loewe: 42 },
    pref: { bildung: 1, sport: -1, kultur: 1, umwelt: 1, wirtschaft: 2, verkehr: 1, soziales: 1 },
  },
  {
    id: "seeufer",
    name: { de: "Seeufer", en: "Lakeside" },
    pop: 20_000,
    about: { de: "Promenade, Hafen und Strandbad; Hotels, Cafés und Familien am Wasser.", en: "The promenade, harbour and lido; hotels, cafés and families by the water." },
    start: { lenguini: 20, leopard: 45, loewe: 35 },
    pref: { bildung: 0, sport: 0, kultur: 2, umwelt: 2, wirtschaft: 0, verkehr: 0, soziales: 0 },
  },
  {
    id: "schlossberg",
    name: { de: "Schlossberg", en: "Castle Hill" },
    pop: 14_000,
    about: { de: "Villen, Weinberge und das Schloss; ruhig, wohlhabend und eher älter.", en: "Villas, vineyards and the castle; quiet, well-off and rather older." },
    start: { lenguini: 14, leopard: 60, loewe: 26 },
    pref: { bildung: 0, sport: -1, kultur: 0, umwelt: 0, wirtschaft: 0, verkehr: -2, soziales: -1 },
  },
  {
    id: "neustadt",
    name: { de: "Neustadt", en: "New Town" },
    pop: 38_000,
    about: { de: "Wohnblocks, Hauptbahnhof und Schulen; jung, mit vielen Familien und Studierenden.", en: "Apartment blocks, the main station and schools; young, with many families and students." },
    start: { lenguini: 28, leopard: 30, loewe: 42 },
    pref: { bildung: 2, sport: 1, kultur: 2, umwelt: 2, wirtschaft: 0, verkehr: 2, soziales: 2 },
  },
  {
    id: "talfeld",
    name: { de: "Talfeld", en: "Valley Fields" },
    pop: 31_000,
    about: { de: "Gewerbegebiet, Einfamilienhäuser und der Sportpark; viele pendeln mit dem Auto.", en: "The business park, family homes and the sports park; many people commute by car." },
    start: { lenguini: 16, leopard: 50, loewe: 34 },
    pref: { bildung: 1, sport: 2, kultur: 0, umwelt: 0, wirtschaft: 1, verkehr: -2, soziales: 0 },
  },
];
export const DISTRICT_IDS = DISTRICTS.map((d) => d.id);
export const districtOf = (id: DistrictId) => DISTRICTS.find((d) => d.id === id)!;
export const POPULATION = DISTRICTS.reduce((s, d) => s + d.pop, 0);

export const CATEGORIES: { id: Category; name: L }[] = [
  { id: "bildung", name: { de: "Bildung", en: "Education" } },
  { id: "sport", name: { de: "Sport", en: "Sport" } },
  { id: "kultur", name: { de: "Kultur", en: "Culture" } },
  { id: "umwelt", name: { de: "Umwelt", en: "Environment" } },
  { id: "wirtschaft", name: { de: "Wirtschaft", en: "Economy" } },
  { id: "verkehr", name: { de: "Verkehr", en: "Transport" } },
  { id: "soziales", name: { de: "Soziales", en: "Social affairs" } },
];

// ---------------------------------------------------------------------------
// Maßnahmen (Tagesordnung)
// ---------------------------------------------------------------------------

export interface Compromise {
  label: L;
  desc: L;
  cost: number;
  /** abweichende Zustimmung in einzelnen Wahlkreisen */
  appr?: Partial<PerDistrict>;
  /** abweichende Haltung (Programm) einzelner Parteien */
  stance: Partial<Record<Others, number>>;
  reason: Partial<Record<Others, L>>;
}

export interface MeasureDef {
  id: string;
  /** Nummer auf der Karte */
  n: number;
  title: L;
  desc: L;
  cat: Category;
  cost: number;
  /** wo genau (Ort in der Stadt) */
  place: L;
  /** Wahlkreis(e), in denen gebaut wird */
  where: DistrictId[];
  /** Zustimmung der Bevölkerung je Wahlkreis (Prozent) */
  appr: PerDistrict;
  /** Programm der anderen Parteien (−2 … +2) und ihr Grund */
  stance: Record<Others, number>;
  reason: Record<Others, L>;
  comp?: Compromise;
}

export const MEASURES: MeasureDef[] = [
  {
    id: "kunstrasen",
    n: 1,
    title: { de: "Einen Kunstrasenplatz bauen", en: "Build an artificial turf pitch" },
    desc: { de: "Der Aschenplatz im Sportpark wird zum Kunstrasen: Training bei jedem Wetter, auch im Winter.", en: "The cinder pitch in the sports park becomes artificial turf: training in any weather, even in winter." },
    cat: "sport",
    cost: 250_000,
    place: { de: "Sportpark Talfeld", en: "Valley Fields sports park" },
    where: ["talfeld"],
    appr: { altstadt: 46, seeufer: 48, schlossberg: 40, neustadt: 60, talfeld: 74 },
    stance: { leopard: 2, loewe: 0 },
    reason: {
      leopard: { de: "Unsere Vereine können dann das ganze Jahr trainieren.", en: "Our clubs could then train all year round." },
      loewe: { de: "Gut für die Vereine – aber was haben alle anderen davon?", en: "Good for the clubs – but what does everyone else get out of it?" },
    },
    comp: {
      label: { de: "Mit Eigenleistung des Sportvereins", en: "With the sports club chipping in" },
      desc: { de: "Der Verein baut mit und übernimmt die Pflege; dafür dürfen Schulen den Platz vormittags nutzen.", en: "The club helps build and looks after the pitch; in return, schools may use it in the mornings." },
      cost: 180_000,
      appr: { neustadt: 64 },
      stance: { loewe: 1 },
      reason: { loewe: { de: "Schulen dürfen mit auf den Platz – das ist fair.", en: "Schools get to use the pitch too – that's fair." } },
    },
  },
  {
    id: "bibliothek",
    n: 2,
    title: { de: "Die Stadtbibliothek mit öffentlichen Computern ausstatten", en: "Equip the city library with public computers" },
    desc: { de: "Zwanzig Computer mit Drucker für alle, die zu Hause keinen haben: für Bewerbungen, Hausaufgaben und Formulare.", en: "Twenty computers with a printer for everyone who has none at home: for job applications, homework and forms." },
    cat: "bildung",
    cost: 20_000,
    place: { de: "Stadtbibliothek am Marktplatz", en: "City library on the market square" },
    where: ["altstadt"],
    appr: { altstadt: 82, seeufer: 76, schlossberg: 70, neustadt: 86, talfeld: 72 },
    stance: { leopard: 1, loewe: 2 },
    reason: {
      leopard: { de: "Günstig und sinnvoll.", en: "Cheap and sensible." },
      loewe: { de: "Zugang zu Computern für alle – genau unser Thema.", en: "Access to computers for everyone – exactly our cause." },
    },
  },
  {
    id: "gruen",
    n: 3,
    title: { de: "Grüne Orte als Treffpunkte im Freien anlegen", en: "Create green spaces as outdoor meeting places" },
    desc: { de: "Drei kleine Plätze mit Bäumen, Bänken und Wasserspielen: im Innenhof der Neustadt, auf dem Kirchplatz und an der Seewiese.", en: "Three small squares with trees, benches and water play: in a New Town courtyard, on the church square and on the lakeside meadow." },
    cat: "umwelt",
    cost: 100_000,
    place: { de: "Neustadt, Kirchplatz und Seewiese", en: "New Town, church square and lakeside meadow" },
    where: ["neustadt", "altstadt", "seeufer"],
    appr: { altstadt: 72, seeufer: 76, schlossberg: 58, neustadt: 80, talfeld: 62 },
    stance: { leopard: 0, loewe: 2 },
    reason: {
      leopard: { de: "Schön – aber wer pflegt das später?", en: "Nice – but who looks after it later on?" },
      loewe: { de: "Treffpunkte für alle Generationen, ohne Eintritt.", en: "Meeting places for all generations, free of charge." },
    },
    comp: {
      label: { de: "Mit Patenschaften aus der Nachbarschaft", en: "With sponsorships from the neighbourhood" },
      desc: { de: "Nachbarn und Schulklassen übernehmen Patenschaften für Beete und Bäume; das spart Pflegekosten.", en: "Neighbours and school classes sponsor the flower beds and trees; that saves on upkeep." },
      cost: 70_000,
      stance: { leopard: 1 },
      reason: { leopard: { de: "Wenn die Nachbarschaft mithilft, sind wir dabei.", en: "If the neighbourhood helps out, we're in." } },
    },
  },
  {
    id: "innovation",
    n: 4,
    title: { de: "Innovationszentrum gegen Leerstand in der Fußgängerzone", en: "An innovation centre against empty shops in the pedestrian zone" },
    desc: { de: "Das leere Kaufhaus wird zum Haus für Neugründungen: Büros, Werkstatt und ein Café im Erdgeschoss.", en: "The empty department store becomes a home for start-ups: offices, a workshop and a café on the ground floor." },
    cat: "wirtschaft",
    cost: 400_000,
    place: { de: "Altes Kaufhaus, Fußgängerzone", en: "Old department store, pedestrian zone" },
    where: ["altstadt"],
    appr: { altstadt: 70, seeufer: 56, schlossberg: 52, neustadt: 62, talfeld: 58 },
    stance: { leopard: 1, loewe: -1 },
    reason: {
      leopard: { de: "Neue Firmen bringen Arbeitsplätze in die Altstadt.", en: "New companies bring jobs to the Old Town." },
      loewe: { de: "Steuergeld für Firmen? Lieber für die Menschen.", en: "Taxpayers' money for companies? Better spend it on people." },
    },
    comp: {
      label: { de: "Offenes Haus: Gründer und Vereine teilen sich die Räume", en: "An open house: start-ups and clubs share the rooms" },
      desc: { de: "Die Stadt mietet nur; im Erdgeschoss gibt es eine offene Werkstatt und Räume für Vereine.", en: "The city only rents; the ground floor has an open workshop and rooms for clubs." },
      cost: 250_000,
      appr: { altstadt: 66 },
      stance: { loewe: 1 },
      reason: { loewe: { de: "Wenn alle die Räume nutzen dürfen, stimmen wir zu.", en: "If everyone may use the rooms, we agree." } },
    },
  },
  {
    id: "livemusik",
    n: 5,
    title: { de: "Live-Musik in Lengione", en: "Live music in Lengione" },
    desc: { de: "Eine Bühne an der Promenade und zwölf Gratiskonzerte im Sommer, mit Bands aus der Region.", en: "A stage on the promenade and twelve free concerts in summer, with bands from the region." },
    cat: "kultur",
    cost: 25_000,
    place: { de: "Seebühne an der Promenade", en: "Lake stage on the promenade" },
    where: ["seeufer"],
    appr: { altstadt: 56, seeufer: 74, schlossberg: 44, neustadt: 78, talfeld: 60 },
    stance: { leopard: -1, loewe: 2 },
    reason: {
      leopard: { de: "Lärm am Abend – die Anwohner beschweren sich schon jetzt.", en: "Noise in the evening – residents are already complaining." },
      loewe: { de: "Kultur für alle, umsonst und draußen.", en: "Culture for everyone, free and outdoors." },
    },
    comp: {
      label: { de: "Nur am Wochenende und bis 22 Uhr", en: "Weekends only and until 10 p.m." },
      desc: { de: "Konzerte nur freitags und samstags, um 22 Uhr ist Schluss.", en: "Concerts only on Fridays and Saturdays, ending at 10 p.m." },
      cost: 20_000,
      appr: { altstadt: 62, schlossberg: 52, neustadt: 72, seeufer: 70 },
      stance: { leopard: 1 },
      reason: { leopard: { de: "Mit fester Ruhezeit können wir zustimmen.", en: "With fixed quiet hours we can agree." } },
    },
  },
  {
    id: "kino",
    n: 6,
    title: { de: "Ein Kino errichten", en: "Build a cinema" },
    desc: { de: "Ein Kino mit drei Sälen am Bahnhofsplatz – Lengione hat seit zehn Jahren keins mehr.", en: "A three-screen cinema on the station square – Lengione hasn't had one for ten years." },
    cat: "kultur",
    cost: 750_000,
    place: { de: "Bahnhofsplatz, Neustadt", en: "Station square, New Town" },
    where: ["neustadt"],
    appr: { altstadt: 64, seeufer: 60, schlossberg: 46, neustadt: 78, talfeld: 62 },
    stance: { leopard: -1, loewe: 0 },
    reason: {
      leopard: { de: "Zu teuer für die Stadtkasse.", en: "Too expensive for the city budget." },
      loewe: { de: "Ein Kino ja – aber 750.000 € aus der Stadtkasse?", en: "A cinema, yes – but €750,000 from the city budget?" },
    },
    comp: {
      label: { de: "Privater Betreiber, die Stadt gibt nur einen Zuschuss", en: "A private operator, the city only gives a grant" },
      desc: { de: "Ein Kinobetreiber baut und betreibt das Kino; die Stadt gibt das Grundstück und einen Zuschuss.", en: "A cinema company builds and runs it; the city provides the plot and a grant." },
      cost: 400_000,
      appr: { neustadt: 72, altstadt: 60, talfeld: 58 },
      stance: { leopard: 1 },
      reason: { leopard: { de: "Wenn ein Betreiber das Risiko trägt, sind wir dafür.", en: "If an operator carries the risk, we're in favour." } },
    },
  },
  {
    id: "sporthalle",
    n: 7,
    title: { de: "Eine Multifunktions-Sporthalle bauen", en: "Build a multi-purpose sports hall" },
    desc: { de: "Eine Halle für Schulsport, Vereine und Veranstaltungen, mit Tribüne für 800 Menschen.", en: "A hall for school sport, clubs and events, with seating for 800 people." },
    cat: "sport",
    cost: 1_200_000,
    place: { de: "Schulzentrum Talfeld", en: "Valley Fields school campus" },
    where: ["talfeld"],
    appr: { altstadt: 44, seeufer: 46, schlossberg: 34, neustadt: 64, talfeld: 66 },
    stance: { leopard: 1, loewe: -1 },
    reason: {
      leopard: { de: "Schulen und Vereine brauchen dringend Platz.", en: "Schools and clubs urgently need space." },
      loewe: { de: "Sehr viel Geld für ein einziges Gebäude.", en: "A lot of money for a single building." },
    },
    comp: {
      label: { de: "Mit Fördergeld vom Land, vormittags für Schulen", en: "With state funding, mornings reserved for schools" },
      desc: { de: "Das Land zahlt ein Drittel, wenn die Halle vormittags den Schulen gehört.", en: "The state pays a third if the hall belongs to the schools in the mornings." },
      cost: 800_000,
      stance: { loewe: 1 },
      reason: { loewe: { de: "Mit Fördergeld und für die Schulen – einverstanden.", en: "With state money and for the schools – agreed." } },
    },
  },
  {
    id: "radwege",
    n: 8,
    title: { de: "Orange Radwege entlang viel befahrener Straßen", en: "Orange cycle lanes along busy roads" },
    desc: { de: "Breite, orange markierte Radwege auf Seestraße, Bahnhofstraße und Talstraße, getrennt von den Autos.", en: "Wide cycle lanes marked in orange on Lake Road, Station Road and Valley Road, separated from the cars." },
    cat: "verkehr",
    cost: 600_000,
    place: { de: "Seestraße, Bahnhofstraße und Talstraße", en: "Lake Road, Station Road and Valley Road" },
    where: ["seeufer", "neustadt", "altstadt", "talfeld"],
    appr: { altstadt: 62, seeufer: 58, schlossberg: 34, neustadt: 72, talfeld: 30 },
    stance: { leopard: -2, loewe: 0 },
    reason: {
      leopard: { de: "Weniger Platz für Autos und Lieferverkehr.", en: "Less space for cars and deliveries." },
      loewe: { de: "Im Prinzip ja – aber gleich drei Straßen auf einmal ist zu viel.", en: "In principle yes – but three roads at once is too much." },
    },
    comp: {
      label: { de: "Nur Seestraße und Bahnhofstraße", en: "Only Lake Road and Station Road" },
      desc: { de: "Die Talstraße bleibt, wie sie ist; dort fahren die meisten Pendler.", en: "Valley Road stays as it is; that's where most commuters drive." },
      cost: 350_000,
      appr: { talfeld: 50, schlossberg: 40, neustadt: 66, altstadt: 58 },
      stance: { leopard: -1, loewe: 1 },
      reason: {
        leopard: { de: "Besser als vorher – aber immer noch weniger Platz für Autos.", en: "Better than before – but still less room for cars." },
        loewe: { de: "Zwei Straßen zum Anfang – einverstanden.", en: "Two roads to start with – agreed." },
      },
    },
  },
];
export const measureOf = (id: string) => MEASURES.find((m) => m.id === id);

// ---------------------------------------------------------------------------
// Eigene Vorschläge
// ---------------------------------------------------------------------------

export interface OwnMeasure {
  id: string;
  title: string;
  desc: string;
  cat: Category;
  cost: number;
  /** Ort auf der Karte (Kartenkoordinaten) */
  at: [number, number];
  district: DistrictId;
}

/** Programm der anderen Parteien je Bereich – für eigene Vorschläge */
const PROGRAM: Record<Others, Record<Category, number>> = {
  leopard: { bildung: 1, sport: 2, kultur: 0, umwelt: 0, wirtschaft: 1, verkehr: -1, soziales: 0 },
  loewe: { bildung: 1, sport: 0, kultur: 2, umwelt: 1, wirtschaft: -1, verkehr: 1, soziales: 2 },
};
const PROGRAM_REASON: Record<Others, Record<Category, L>> = {
  leopard: {
    bildung: { de: "Gute Schulen sind gut für unsere Betriebe.", en: "Good schools are good for our businesses." },
    sport: { de: "Sport hält Lengione zusammen – unsere Vereine freuen sich.", en: "Sport holds Lengione together – our clubs will be pleased." },
    kultur: { de: "Kultur ist schön, aber kein Muss für die Stadtkasse.", en: "Culture is nice, but not a must for the city budget." },
    umwelt: { de: "Grün ist gut, wenn es nicht zu viel kostet.", en: "Green is good if it doesn't cost too much." },
    wirtschaft: { de: "Gut für Betriebe und Arbeitsplätze.", en: "Good for businesses and jobs." },
    verkehr: { de: "Wir wollen den Autoverkehr nicht ausbremsen.", en: "We don't want to slow down car traffic." },
    soziales: { de: "Wichtig, aber zuerst muss die Kasse stimmen.", en: "Important, but the budget has to add up first." },
  },
  loewe: {
    bildung: { de: "Bildung für alle ist uns wichtig.", en: "Education for all matters to us." },
    sport: { de: "Sport ist gut – solange alle mitmachen können.", en: "Sport is good – as long as everyone can take part." },
    kultur: { de: "Kultur für alle – genau unser Thema.", en: "Culture for everyone – exactly our cause." },
    umwelt: { de: "Mehr Grün macht die Stadt lebenswerter.", en: "More green makes the city nicer to live in." },
    wirtschaft: { de: "Steuergeld für Firmen sehen wir kritisch.", en: "We're critical of taxpayers' money going to companies." },
    verkehr: { de: "Sichere Wege für alle, die nicht Auto fahren.", en: "Safe routes for everyone who doesn't drive." },
    soziales: { de: "Zusammenhalt in der Stadt – da sind wir dabei.", en: "Holding the city together – we're in." },
  },
};

/** Bereich einer Maßnahme (Liste oder eigener Vorschlag) */
function catOf(s: LengioneState, id: string): Category | undefined {
  return measureOf(id)?.cat ?? s.own.find((x) => x.id === id)?.cat;
}

/**
 * geschätzte Zustimmung zu einem eigenen Vorschlag (Umfrage): was den Menschen im Wahlkreis
 * wichtig ist, etwas mehr Zustimmung dort, wo gebaut wird, weniger bei hohen Kosten – und jede
 * in dieser Legislatur schon beschlossene Maßnahme aus demselben Bereich macht die nächste etwas
 * weniger dringend.
 */
export function ownApproval(o: Pick<OwnMeasure, "cat" | "cost" | "district"> & { id?: string }, s?: LengioneState): PerDistrict {
  const done = s ? s.decisions.filter((d) => d.ok && d.term === s.term && d.id !== o.id && catOf(s, d.id) === o.cat).length : 0;
  const out = {} as PerDistrict;
  for (const d of DISTRICTS) {
    const near = d.id === o.district ? 8 : 0;
    const cost = (6 * Math.max(0, o.cost - 150_000)) / 300_000;
    out[d.id] = clamp(Math.round(50 + 7 * d.pref[o.cat] + near - cost - 4 * done), 12, 92);
  }
  return out;
}

export function newOwnId() {
  return `eigen-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

export interface Decision {
  id: string;
  variant: Variant;
  term: number;
  ok: boolean;
  votes: Record<PartyId, Vote>;
  yes: number;
  no: number;
  abstain: number;
  /** Zustimmung je Wahlkreis zum Zeitpunkt der Abstimmung (für die Wahl) */
  appr: PerDistrict;
  cost: number;
  where: DistrictId[];
  at: number;
}

export interface ElectionResult {
  term: number;
  before: Record<DistrictId, Record<PartyId, number>>;
  after: Record<DistrictId, Record<PartyId, number>>;
  seatsBefore: Record<PartyId, number>;
  seatsAfter: Record<PartyId, number>;
  /** je Wahlkreis die wichtigsten Gründe (Maßnahme, Wirkung für die Lenguini-Partei in Punkten) */
  why: Record<DistrictId, { id: string; delta: number }[]>;
}

export interface LengioneState {
  v: 1;
  term: number;
  /** freies Geld in dieser Legislatur */
  budget: number;
  shares: Record<DistrictId, Record<PartyId, number>>;
  decisions: Decision[];
  own: OwnMeasure[];
  elections: ElectionResult[];
}

export function freshLengione(): LengioneState {
  const shares = {} as LengioneState["shares"];
  for (const d of DISTRICTS) shares[d.id] = { ...d.start };
  return { v: 1, term: 1, budget: TERM_BUDGET, shares, decisions: [], own: [], elections: [] };
}

const KEY = "sr-lengione-1";
/** Stand aus dem Browser oder ein übergebener (Vergleich zweier Fassungen) */
export function loadLengione(stand?: string): LengioneState {
  if (typeof window === "undefined") return freshLengione();
  try {
    const raw = stand ?? localStorage.getItem(KEY);
    if (!raw) return freshLengione();
    const s = JSON.parse(raw) as LengioneState;
    if (s?.v !== 1 || !s.shares || !Array.isArray(s.decisions)) return freshLengione();
    return { ...freshLengione(), ...s, own: Array.isArray(s.own) ? s.own : [], elections: Array.isArray(s.elections) ? s.elections : [] };
  } catch {
    return freshLengione();
  }
}
export function saveLengione(s: LengioneState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* voll oder gesperrt – dann eben nur für diese Sitzung */
  }
}

// ---------------------------------------------------------------------------
// Rechnen
// ---------------------------------------------------------------------------

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

/** Stimmenanteile in ganz Lengione (nach Einwohnern gewichtet) */
export function cityShares(shares: LengioneState["shares"]): Record<PartyId, number> {
  const out = { lenguini: 0, leopard: 0, loewe: 0 } as Record<PartyId, number>;
  for (const d of DISTRICTS) for (const p of PARTIES) out[p.id] += (shares[d.id][p.id] * d.pop) / POPULATION;
  return out;
}

/** Sitzverteilung nach Sainte-Laguë (Divisoren 1, 3, 5, …) */
export function seatsOf(shares: LengioneState["shares"]): Record<PartyId, number> {
  const v = cityShares(shares);
  const seats = { lenguini: 0, leopard: 0, loewe: 0 } as Record<PartyId, number>;
  for (let i = 0; i < SEATS; i++) {
    let best: PartyId = "lenguini";
    let q = -1;
    for (const p of PARTIES) {
      const x = v[p.id] / (2 * seats[p.id] + 1);
      if (x > q) {
        q = x;
        best = p.id;
      }
    }
    seats[best]++;
  }
  return seats;
}

/** stärkste Partei im Wahlkreis */
export function leaderOf(sh: Record<PartyId, number>): PartyId {
  return PARTIES.reduce((a, p) => (sh[p.id] > sh[a] ? p.id : a), "lenguini" as PartyId);
}

/** Zustimmung in ganz Lengione (nach Einwohnern gewichtet) */
export function overall(appr: PerDistrict) {
  return Math.round(DISTRICTS.reduce((s, d) => s + appr[d.id] * d.pop, 0) / POPULATION);
}

/** Was steht zur Abstimmung: Liste oder eigener Vorschlag, mit Variante */
export interface Motion {
  id: string;
  own: boolean;
  variant: Variant;
  title: L | string;
  cost: number;
  cat: Category;
  where: DistrictId[];
  appr: PerDistrict;
  stance: Record<Others, number>;
  reason: Record<Others, L>;
}

export function motionOf(s: LengioneState, id: string, variant: Variant = "base"): Motion | null {
  const m = measureOf(id);
  if (m) {
    const c = variant === "comp" ? m.comp : undefined;
    return {
      id,
      own: false,
      variant: c ? "comp" : "base",
      title: m.title,
      cost: c ? c.cost : m.cost,
      cat: m.cat,
      where: m.where,
      appr: { ...m.appr, ...(c?.appr ?? {}) },
      stance: { ...m.stance, ...(c?.stance ?? {}) },
      reason: { ...m.reason, ...(c?.reason ?? {}) },
    };
  }
  const o = s.own.find((x) => x.id === id);
  if (!o) return null;
  return {
    id,
    own: true,
    variant: "base",
    title: o.title,
    cost: o.cost,
    cat: o.cat,
    where: [o.district],
    appr: ownApproval(o, s),
    stance: { leopard: PROGRAM.leopard[o.cat], loewe: PROGRAM.loewe[o.cat] },
    reason: { leopard: PROGRAM_REASON.leopard[o.cat], loewe: PROGRAM_REASON.loewe[o.cat] },
  };
}

/** Wie stehen die Wählerinnen und Wähler einer Partei zu der Maßnahme? (Prozent) */
export function voterApproval(s: LengioneState, p: PartyId, appr: PerDistrict) {
  let a = 0;
  let w = 0;
  for (const d of DISTRICTS) {
    const k = s.shares[d.id][p] * d.pop;
    a += appr[d.id] * k;
    w += k;
  }
  return Math.round(a / w);
}

export type ReasonKind = "program" | "voters-for" | "voters-against" | "budget";
export interface PartyStand {
  party: PartyId;
  vote: Vote;
  /** Gründe in der Reihenfolge ihres Gewichts */
  reasons: { kind: ReasonKind; text?: L; value?: number }[];
}

/** Haltung einer Partei zu einem Antrag (die Lenguini-Partei stellt ihn und stimmt immer zu) */
export function standOf(s: LengioneState, mo: Motion, p: PartyId): PartyStand {
  if (p === "lenguini") return { party: p, vote: "ja", reasons: [] };
  const prog = mo.stance[p];
  let score = prog;
  const reasons: PartyStand["reasons"] = [{ kind: "program", text: mo.reason[p], value: prog }];
  const va = voterApproval(s, p, mo.appr);
  if (va >= 72) {
    score += 1;
    reasons.push({ kind: "voters-for", value: va });
  } else if (va <= 40) {
    score -= 1;
    reasons.push({ kind: "voters-against", value: va });
  }
  // Die Leopard-Partei achtet auf die Kasse: Was mehr als 40 % des freien Geldes kostet, lehnt sie eher ab
  if (p === "leopard" && mo.cost > 0.4 * Math.max(s.budget, 1)) {
    score -= 1;
    reasons.push({ kind: "budget", value: Math.round((mo.cost / Math.max(s.budget, 1)) * 100) });
  }
  const vote: Vote = score >= 1 ? "ja" : score <= -1 ? "nein" : "enthaltung";
  return { party: p, vote, reasons };
}

export interface Tally {
  stands: PartyStand[];
  yes: number;
  no: number;
  abstain: number;
  ok: boolean;
  seats: Record<PartyId, number>;
}

export function tallyOf(s: LengioneState, mo: Motion): Tally {
  const seats = seatsOf(s.shares);
  const stands = PARTIES.map((p) => standOf(s, mo, p.id));
  let yes = 0;
  let no = 0;
  let abstain = 0;
  for (const st of stands) {
    const n = seats[st.party];
    if (st.vote === "ja") yes += n;
    else if (st.vote === "nein") no += n;
    else abstain += n;
  }
  return { stands, yes, no, abstain, ok: yes >= MAJORITY, seats };
}

export type MotionStatus = "open" | "passed" | "rejected";

/** Stand eines Antrags: beschlossen (gebaut), in dieser Legislatur abgelehnt oder offen */
export function statusOf(s: LengioneState, id: string): { status: MotionStatus; decision?: Decision; triedComp?: boolean; triedBase?: boolean } {
  const all = s.decisions.filter((d) => d.id === id);
  const passed = all.find((d) => d.ok);
  if (passed) return { status: "passed", decision: passed };
  const now = all.filter((d) => d.term === s.term);
  const triedBase = now.some((d) => d.variant === "base");
  const triedComp = now.some((d) => d.variant === "comp");
  const m = measureOf(id);
  // abgelehnt: in dieser Legislatur ist nichts mehr zu versuchen (Grundantrag und, falls vorhanden, Kompromiss)
  const exhausted = triedBase && (!m?.comp || triedComp);
  if (exhausted) return { status: "rejected", decision: now[now.length - 1], triedBase, triedComp };
  return { status: "open", decision: now[now.length - 1], triedBase, triedComp };
}

/** Abstimmen: liefert den neuen Zustand (unverändert, falls nicht möglich) */
export function decide(s: LengioneState, id: string, variant: Variant): { state: LengioneState; decision: Decision | null } {
  const mo = motionOf(s, id, variant);
  if (!mo || mo.cost > s.budget) return { state: s, decision: null };
  const st = statusOf(s, id);
  if (st.status !== "open") return { state: s, decision: null };
  if ((mo.variant === "base" && st.triedBase) || (mo.variant === "comp" && st.triedComp)) return { state: s, decision: null };
  const t = tallyOf(s, mo);
  const votes = {} as Record<PartyId, Vote>;
  for (const x of t.stands) votes[x.party] = x.vote;
  const decision: Decision = { id, variant: mo.variant, term: s.term, ok: t.ok, votes, yes: t.yes, no: t.no, abstain: t.abstain, appr: mo.appr, cost: mo.cost, where: mo.where, at: Date.now() };
  const next: LengioneState = { ...s, decisions: [...s.decisions, decision], budget: t.ok ? s.budget - mo.cost : s.budget };
  return { state: next, decision };
}

/**
 * Stand der Stadt im Moment einer Abstimmung (Stimmenanteile, freies Geld, frühere Beschlüsse) –
 * damit eine alte Abstimmung mit genau den Gründen gezeigt wird, die damals galten.
 */
export function stateAt(s: LengioneState, d: Decision): LengioneState {
  const earlier = s.decisions.filter((x) => x.at < d.at);
  const spent = earlier.filter((x) => x.ok && x.term === d.term).reduce((a, x) => a + x.cost, 0);
  const shares = d.term === s.term ? s.shares : (s.elections.find((e) => e.term === d.term)?.before ?? s.shares);
  return { ...s, term: d.term, budget: TERM_BUDGET - spent, shares, decisions: earlier };
}

/** Wirkung einer Entscheidung auf die Stimmen einer Partei in einem Wahlkreis (Prozentpunkte) */
function effect(d: Decision, p: PartyId, district: DistrictId) {
  const v = d.votes[p];
  const local = d.where.includes(district) ? 1.6 : 1;
  const size = 0.7 + 0.3 * Math.min(1, d.cost / 600_000);
  const mood = (d.appr[district] - 50) / 10;
  let k = 0;
  if (d.ok) k = v === "ja" ? (p === "lenguini" ? 2 : 0.35) : v === "nein" ? -0.8 : -0.1;
  else k = v === "ja" ? (p === "lenguini" ? 0.3 : 0.15) : v === "nein" ? -0.9 : -0.3;
  const e = mood * local * size * k;
  // Verluste fallen etwas milder aus als Gewinne
  return e < 0 ? e * 0.7 : e;
}

/** Wahl am Ende der Legislatur: neue Stimmenanteile, Sitze und die Gründe dafür */
export function elect(s: LengioneState): { state: LengioneState; result: ElectionResult } {
  const before = structuredClone(s.shares);
  const now = s.decisions.filter((d) => d.term === s.term);
  const after = {} as LengioneState["shares"];
  const why = {} as ElectionResult["why"];
  for (const dist of DISTRICTS) {
    const raw = {} as Record<PartyId, number>;
    for (const p of PARTIES) {
      const delta = clamp(
        now.reduce((a, d) => a + effect(d, p.id, dist.id), 0),
        -12,
        12,
      );
      raw[p.id] = Math.max(4, before[dist.id][p.id] + delta);
    }
    const sum = PARTIES.reduce((a, p) => a + raw[p.id], 0);
    const norm = {} as Record<PartyId, number>;
    for (const p of PARTIES) norm[p.id] = Math.round((raw[p.id] / sum) * 1000) / 10;
    after[dist.id] = norm;
    // je Maßnahme zusammengefasst (Grundantrag abgelehnt, Kompromiss beschlossen = eine Zeile)
    const per = new Map<string, number>();
    for (const d of now) per.set(d.id, (per.get(d.id) ?? 0) + effect(d, "lenguini", dist.id));
    why[dist.id] = [...per]
      .map(([id, e]) => ({ id, delta: Math.round(e * 10) / 10 }))
      .filter((x) => Math.abs(x.delta) >= 0.3)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 3);
  }
  const result: ElectionResult = { term: s.term, before, after, seatsBefore: seatsOf(before), seatsAfter: seatsOf(after), why };
  const state: LengioneState = { ...s, term: s.term + 1, budget: TERM_BUDGET, shares: after, elections: [...s.elections, result] };
  return { state, result };
}

/** Euro kurz und lesbar: 25.000 €, 1,2 Mio. € (je Sprache) */
export function euro(n: number, lang: string) {
  const loc = lang === "en" ? "en-GB" : lang === "es" ? "es-ES" : lang === "fr" ? "fr-FR" : "de-DE";
  if (n >= 1_000_000) {
    const v = new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }).format(n / 1_000_000);
    return lang === "en" ? `€${v} m` : lang === "fr" ? `${v} M€` : lang === "es" ? `${v} M€` : `${v} Mio. €`;
  }
  return new Intl.NumberFormat(loc, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
}
