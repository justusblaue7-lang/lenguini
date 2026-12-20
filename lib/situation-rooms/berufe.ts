/**
 * Berufskompass (Raum A, Berufs-Atelier): 60 Berufsbilder – Ausbildungs- und Studienberufe – mit
 * Tätigkeit, fachlichen und sozialen Interessen, Arbeitsorten und den Wegen in den Beruf. Dazu ein
 * Kompass aus 32 Interessen in acht Richtungen, die Top 5 zu den eigenen Interessen und
 * Satzanfänge zum Nachdenken in der Zielsprache. Gespeichert im Browser, ohne React und ohne three.js.
 *
 * Quellen (Stand Dezember 2026): BERUFENET der Bundesagentur für Arbeit (Steckbriefe, Zugang,
 * Dauer, Studienfächer); Steuerberatungsgesetz § 36, Deutsches Richtergesetz §§ 5a, 5b,
 * Approbationsordnungen; KMK-Beschluss 2009 (Hochschulzugang für beruflich Qualifizierte).
 */

import type { TargetLang } from "./vocab";

/** Text in vier Sprachen: Deutsch, Englisch, Spanisch, Französisch */
export type L4 = readonly [string, string, string, string];
const LI: Record<TargetLang, 0 | 1 | 2 | 3> = { de: 0, en: 1, es: 2, fr: 3 };
export const pick = (l: L4, lang: TargetLang) => l[LI[lang]];

// ---------------------------------------------------------------------------
// Kompass: acht Richtungen, je vier Interessen
// ---------------------------------------------------------------------------

export type DirId = "tech" | "digital" | "natur" | "gesund" | "menschen" | "sprache" | "kunst" | "wirtschaft";

/** Richtung im Uhrzeigersinn ab Norden; `abc` = Himmelsrichtung in der jeweiligen Sprache */
export const DIRS: readonly { id: DirId; deg: number; name: L4; abc: L4 }[] = [
  { id: "tech", deg: 0, name: ["Technik & Handwerk", "Technology & trades", "Técnica y oficios", "Technique et artisanat"], abc: ["N", "N", "N", "N"] },
  { id: "digital", deg: 45, name: ["Digitales & IT", "Digital & IT", "Digital e informática", "Numérique et informatique"], abc: ["NO", "NE", "NE", "NE"] },
  { id: "natur", deg: 90, name: ["Natur & Forschung", "Nature & science", "Naturaleza y ciencia", "Nature et sciences"], abc: ["O", "E", "E", "E"] },
  { id: "gesund", deg: 135, name: ["Gesundheit", "Health", "Salud", "Santé"], abc: ["SO", "SE", "SE", "SE"] },
  { id: "menschen", deg: 180, name: ["Menschen & Bildung", "People & education", "Personas y educación", "Humain et éducation"], abc: ["S", "S", "S", "S"] },
  { id: "sprache", deg: 225, name: ["Sprache & Medien", "Language & media", "Lengua y medios", "Langues et médias"], abc: ["SW", "SW", "SO", "SO"] },
  { id: "kunst", deg: 270, name: ["Gestaltung & Kunst", "Design & art", "Diseño y arte", "Création et art"], abc: ["W", "W", "O", "O"] },
  { id: "wirtschaft", deg: 315, name: ["Wirtschaft & Recht", "Business & law", "Economía y derecho", "Économie et droit"], abc: ["NW", "NW", "NO", "NO"] },
];
export const dirIndex = (id: DirId) => DIRS.findIndex((d) => d.id === id);

export type InterestId =
  | "motoren" | "strom" | "bauen" | "tuefteln"
  | "code" | "daten" | "netz" | "games"
  | "tiere" | "pflanzen" | "labor" | "klima"
  | "medizin" | "pflegen" | "bewegung" | "psyche"
  | "kinder" | "helfen" | "lehren" | "schutz"
  | "sprachen" | "schreiben" | "film" | "social"
  | "zeichnen" | "raeume" | "mode" | "buehne"
  | "zahlen" | "recht" | "handel" | "planen";

export const INTERESTS: readonly { id: InterestId; dir: DirId; name: L4 }[] = [
  { id: "motoren", dir: "tech", name: ["Motoren & Fahrzeuge", "Engines & vehicles", "Motores y vehículos", "Moteurs et véhicules"] },
  { id: "strom", dir: "tech", name: ["Strom & Energie", "Electricity & energy", "Electricidad y energía", "Électricité et énergie"] },
  { id: "bauen", dir: "tech", name: ["Bauen & Holz", "Building & wood", "Construcción y madera", "Construction et bois"] },
  { id: "tuefteln", dir: "tech", name: ["Maschinen & Tüfteln", "Machines & tinkering", "Máquinas y mecanismos", "Machines et mécanismes"] },
  { id: "code", dir: "digital", name: ["Programmieren", "Coding", "Programar", "Programmer"] },
  { id: "daten", dir: "digital", name: ["Daten & KI", "Data & AI", "Datos e IA", "Données et IA"] },
  { id: "netz", dir: "digital", name: ["Netzwerke & Sicherheit", "Networks & security", "Redes y seguridad", "Réseaux et sécurité"] },
  { id: "games", dir: "digital", name: ["Games & Apps", "Games & apps", "Videojuegos y apps", "Jeux vidéo et applis"] },
  { id: "tiere", dir: "natur", name: ["Tiere", "Animals", "Animales", "Animaux"] },
  { id: "pflanzen", dir: "natur", name: ["Pflanzen & Gärten", "Plants & gardens", "Plantas y jardines", "Plantes et jardins"] },
  { id: "labor", dir: "natur", name: ["Chemie & Labor", "Chemistry & lab", "Química y laboratorio", "Chimie et laboratoire"] },
  { id: "klima", dir: "natur", name: ["Klima & Umwelt", "Climate & environment", "Clima y medio ambiente", "Climat et environnement"] },
  { id: "medizin", dir: "gesund", name: ["Medizin & Körper", "Medicine & the body", "Medicina y cuerpo humano", "Médecine et corps humain"] },
  { id: "pflegen", dir: "gesund", name: ["Pflegen & Versorgen", "Caring for people", "Cuidar a personas", "Soigner et accompagner"] },
  { id: "bewegung", dir: "gesund", name: ["Sport & Bewegung", "Sport & movement", "Deporte y movimiento", "Sport et mouvement"] },
  { id: "psyche", dir: "gesund", name: ["Psyche & Gefühle", "Mind & feelings", "Mente y emociones", "Psychisme et émotions"] },
  { id: "kinder", dir: "menschen", name: ["Kinder & Jugendliche", "Children & teens", "Niños y jóvenes", "Enfants et ados"] },
  { id: "helfen", dir: "menschen", name: ["Helfen & Beraten", "Helping & advising", "Ayudar y asesorar", "Aider et conseiller"] },
  { id: "lehren", dir: "menschen", name: ["Erklären & Lehren", "Explaining & teaching", "Explicar y enseñar", "Expliquer et enseigner"] },
  { id: "schutz", dir: "menschen", name: ["Sicherheit & Rettung", "Safety & rescue", "Seguridad y rescate", "Sécurité et secours"] },
  { id: "sprachen", dir: "sprache", name: ["Sprache & Sprachen", "Language & languages", "Lengua e idiomas", "Langue et langues"] },
  { id: "schreiben", dir: "sprache", name: ["Schreiben & Recherchieren", "Writing & research", "Escribir e investigar", "Écrire et enquêter"] },
  { id: "film", dir: "sprache", name: ["Film, Foto & Ton", "Film, photo & sound", "Cine, foto y sonido", "Cinéma, photo et son"] },
  { id: "social", dir: "sprache", name: ["Social Media", "Social media", "Redes sociales", "Réseaux sociaux"] },
  { id: "zeichnen", dir: "kunst", name: ["Zeichnen & Grafik", "Drawing & graphics", "Dibujo y gráfica", "Dessin et graphisme"] },
  { id: "raeume", dir: "kunst", name: ["Räume & Architektur", "Spaces & architecture", "Espacios y arquitectura", "Espaces et architecture"] },
  { id: "mode", dir: "kunst", name: ["Mode & Material", "Fashion & materials", "Moda y materiales", "Mode et matières"] },
  { id: "buehne", dir: "kunst", name: ["Bühne & Events", "Stage & events", "Escenario y eventos", "Scène et événements"] },
  { id: "zahlen", dir: "wirtschaft", name: ["Zahlen & Finanzen", "Numbers & finance", "Números y finanzas", "Chiffres et finances"] },
  { id: "recht", dir: "wirtschaft", name: ["Recht & Politik", "Law & politics", "Derecho y política", "Droit et politique"] },
  { id: "handel", dir: "wirtschaft", name: ["Handel & Verkauf", "Trade & sales", "Comercio y ventas", "Commerce et vente"] },
  { id: "planen", dir: "wirtschaft", name: ["Organisieren & Planen", "Organising & planning", "Organizar y planificar", "Organiser et planifier"] },
];
const INTEREST_DIR = Object.fromEntries(INTERESTS.map((i) => [i.id, i.dir])) as Record<InterestId, DirId>;

/** Soziale Interessen: wie man mit anderen arbeiten möchte */
export type SocialId = "team" | "allein" | "kontakt" | "helfen" | "leiten" | "ueberzeugen" | "erklaeren" | "ideen" | "haende" | "genau" | "international" | "tempo";
export const SOCIAL: readonly { id: SocialId; name: L4 }[] = [
  { id: "team", name: ["Im Team arbeiten", "Working in a team", "Trabajar en equipo", "Travailler en équipe"] },
  { id: "allein", name: ["Konzentriert für mich arbeiten", "Focused work on my own", "Trabajar de forma autónoma", "Travailler en autonomie"] },
  { id: "kontakt", name: ["Viel Kontakt mit Menschen", "Lots of contact with people", "Mucho contacto con personas", "Beaucoup de contact humain"] },
  { id: "helfen", name: ["Anderen helfen", "Helping others", "Ayudar a los demás", "Aider les autres"] },
  { id: "leiten", name: ["Verantwortung übernehmen", "Taking responsibility", "Asumir responsabilidad", "Prendre des responsabilités"] },
  { id: "ueberzeugen", name: ["Überzeugen & Verhandeln", "Persuading & negotiating", "Convencer y negociar", "Convaincre et négocier"] },
  { id: "erklaeren", name: ["Erklären & Präsentieren", "Explaining & presenting", "Explicar y presentar", "Expliquer et présenter"] },
  { id: "ideen", name: ["Eigene Ideen umsetzen", "Making my own ideas real", "Hacer realidad mis ideas", "Réaliser mes propres idées"] },
  { id: "haende", name: ["Mit den Händen arbeiten", "Working with my hands", "Trabajar con las manos", "Travailler de mes mains"] },
  { id: "genau", name: ["Genau & sorgfältig arbeiten", "Precise, careful work", "Trabajo preciso y cuidadoso", "Travail précis et soigné"] },
  { id: "international", name: ["International & mehrsprachig", "International & multilingual", "Internacional y multilingüe", "International et multilingue"] },
  { id: "tempo", name: ["Action & schnelle Entscheidungen", "Action & quick decisions", "Acción y decisiones rápidas", "Action et décisions rapides"] },
];

export type PlaceId = "buero" | "werkstatt" | "draussen" | "labor" | "klinik" | "einrichtung" | "studio" | "vorort";
export const PLACES: readonly { id: PlaceId; name: L4 }[] = [
  { id: "buero", name: ["Büro", "Office", "Oficina", "Bureau"] },
  { id: "werkstatt", name: ["Werkstatt & Baustelle", "Workshop & building site", "Taller y obra", "Atelier et chantier"] },
  { id: "draussen", name: ["Draußen", "Outdoors", "Al aire libre", "En plein air"] },
  { id: "labor", name: ["Labor", "Lab", "Laboratorio", "Laboratoire"] },
  { id: "klinik", name: ["Praxis & Klinik", "Practice & hospital", "Consulta y hospital", "Cabinet et hôpital"] },
  { id: "einrichtung", name: ["Schule & soziale Einrichtung", "School & social services", "Escuela y centro social", "École et structure sociale"] },
  { id: "studio", name: ["Studio & Bühne", "Studio & stage", "Estudio y escenario", "Studio et scène"] },
  { id: "vorort", name: ["Unterwegs & vor Ort", "Out in the field", "Sobre el terreno", "Sur le terrain"] },
];

// ---------------------------------------------------------------------------
// Wege in den Beruf
// ---------------------------------------------------------------------------

export type StepKind =
  | "ausbildung" | "schulisch" | "fachschule" | "aus" | "studium" | "master" | "dual" | "staatsexamen"
  | "vorbereitung" | "auswahl" | "praxis" | "pruefung" | "zulassung" | "weiterbildung" | "volontariat" | "seiteneinstieg";

export const STEP: Record<StepKind, L4> = {
  ausbildung: ["Ausbildung", "Apprenticeship", "Formación profesional", "Apprentissage"],
  schulisch: ["Schulische Ausbildung", "School-based training", "Formación en escuela profesional", "Formation en école professionnelle"],
  fachschule: ["Fachschule", "Technical college", "Escuela técnica superior", "École technique supérieure"],
  aus: ["Aus- oder Weiterbildung", "Training or further training", "Formación o formación continua", "Formation initiale ou continue"],
  studium: ["Studium (Bachelor)", "Degree (Bachelor's)", "Grado universitario", "Licence (bachelor)"],
  master: ["Master", "Master's degree", "Máster", "Master"],
  dual: ["Duales Studium", "Dual degree (study + work)", "Grado dual (estudio y empresa)", "Études en alternance"],
  staatsexamen: ["Studium mit Staatsexamen", "Degree with state exam", "Carrera con examen de Estado", "Études avec examen d'État"],
  vorbereitung: ["Vorbereitungsdienst", "Traineeship in the civil service", "Periodo de formación (función pública)", "Stage de formation (fonction publique)"],
  auswahl: ["Auswahlverfahren", "Selection process", "Proceso de selección", "Procédure de sélection"],
  praxis: ["Berufspraxis", "Work experience", "Experiencia profesional", "Expérience professionnelle"],
  pruefung: ["Prüfung", "Exam", "Examen", "Examen"],
  zulassung: ["Zulassung", "Licence to practise", "Habilitación", "Autorisation d'exercer"],
  weiterbildung: ["Weiterbildung", "Further training", "Formación continua", "Formation continue"],
  volontariat: ["Volontariat", "Editorial traineeship", "Prácticas en redacción", "Stage en rédaction"],
  seiteneinstieg: ["Quer- oder Seiteneinstieg", "Career-change entry", "Acceso desde otra carrera", "Reconversion"],
};

/** Start eines Wegs: Schulabschluss */
export type StartId = "frei" | "esa" | "msa" | "hzb" | "abi";
export const START: Record<StartId, L4> = {
  frei: ["Kein Schulabschluss vorgeschrieben", "No school certificate required", "No se exige título escolar", "Aucun diplôme scolaire exigé"],
  esa: ["Erster Schulabschluss (Hauptschulabschluss)", "Lower secondary certificate", "Título escolar básico", "Premier diplôme du secondaire"],
  msa: ["Mittlerer Schulabschluss", "Intermediate school certificate", "Título escolar medio", "Diplôme de fin de collège"],
  hzb: ["Abitur oder Fachhochschulreife", "Abitur or Fachhochschulreife", "Abitur o Fachhochschulreife", "Abitur ou Fachhochschulreife"],
  abi: ["Abitur", "Abitur", "Abitur", "Abitur"],
};

export interface Step {
  k: StepKind;
  /** Bezeichnungen aus NAMEN – mehrere sind Alternativen („oder“) */
  n?: readonly string[];
  /** Dauer in Jahren (oder Spanne) */
  y?: number | readonly [number, number];
  /** Dauer in Monaten (oder Spanne), auch zusätzlich zu `y` */
  m?: number | readonly [number, number];
  x?: L4;
  /** freiwillig */
  opt?: boolean;
}

/** `t`: „a“ = Weg ohne Studium, „s“ = Weg mit Studium */
export interface Weg {
  t: "a" | "s";
  ab: StartId;
  s: readonly Step[];
  x?: L4;
}

// ---------------------------------------------------------------------------
// Arbeitskleidung für Lenguini
// ---------------------------------------------------------------------------

export type KluftHead = "helm" | "zimmerhut" | "cap" | "polizei" | "feuerwehr" | "kopfhoerer" | "headset" | "beret";
export type KluftFace = "brille" | "schutzbrille";
export type KluftNeck = "krawatte" | "fliege" | "stethoskop" | "lanyard" | "massband" | "schal";
export type KluftHand =
  | "klemmbrett" | "messgeraet" | "rohrzange" | "schluessel" | "tablet" | "laptop" | "schloss" | "controller" | "smartphone"
  | "kabel" | "kolben" | "anemometer" | "pflanze" | "eimer" | "koffer" | "hantel" | "notizblock" | "teddy" | "buch" | "kelle"
  | "strahlrohr" | "mikrofon" | "kamera" | "aktentasche" | "spiegel" | "farbfaecher" | "planrolle" | "skizzenblock" | "funkgeraet"
  | "ordner" | "tablett" | "scanner" | "hammer" | "zollstock";

export interface Kluft {
  shirt: string;
  shirt2?: string;
  trim?: string;
  pattern?: 0 | 1 | 2;
  head?: KluftHead;
  headC?: string;
  face?: KluftFace;
  neck?: KluftNeck;
  neckC?: string;
  hand?: KluftHand;
  handC?: string;
}

// ---------------------------------------------------------------------------
// Berufe
// ---------------------------------------------------------------------------

export interface Beruf {
  id: string;
  /** feste Nummer für Aufgaben („Beruf Nr. 12“) */
  nr: number;
  dir: DirId;
  name: L4;
  kurz: L4;
  tun: readonly [L4, L4, L4];
  /** fachliche Interessen mit Gewicht 1–3 */
  fach: Partial<Record<InterestId, 1 | 2 | 3>>;
  sozial: readonly SocialId[];
  orte: readonly PlaceId[];
  wege: readonly Weg[];
  /** vier Fachbegriffe */
  wort: readonly [L4, L4, L4, L4];
  /** reglementiert / geschützte Bezeichnung */
  reg?: L4;
  bnet: number;
  kldb: string;
  kluft: Kluft;
}

export const berufenetUrl = (id: number) => `https://web.arbeitsagentur.de/berufenet/beruf/${id}`;

/** Dauer eines Schritts in der Sprache, z. B. „3,5 Jahre“, „12–14 Monate“ */
export function dauer(s: Step, lang: TargetLang): string | null {
  const num = (n: number) => (lang === "en" ? String(n) : String(n).replace(".", ","));
  const span = (v: number | readonly [number, number]) => (typeof v === "number" ? num(v) : `${num(v[0])}–${num(v[1])}`);
  const one = (v: number | readonly [number, number]) => typeof v === "number" && v === 1;
  const Y: L4 = ["Jahre", "years", "años", "ans"];
  const Y1: L4 = ["Jahr", "year", "año", "an"];
  const MO: L4 = ["Monate", "months", "meses", "mois"];
  const MO1: L4 = ["Monat", "month", "mes", "mois"];
  const parts: string[] = [];
  if (s.y !== undefined) parts.push(`${span(s.y)} ${pick(one(s.y) ? Y1 : Y, lang)}`);
  if (s.m !== undefined) parts.push(`${span(s.m)} ${pick(one(s.m) ? MO1 : MO, lang)}`);
  return parts.length ? parts.join(" ") : null;
}

/**
 * Für den schnellen Blick: höchstens ein Weg ohne und einer mit Studium (der jeweils erste, also
 * übliche), ohne freiwillige Schritte. `dual`: Das Studium gibt es auch als duales Studium.
 */
export interface KurzWeg {
  t: "a" | "s";
  ab: StartId;
  s: readonly Step[];
  dual: boolean;
}
export function kurzWege(b: Beruf): KurzWeg[] {
  const out: KurzWeg[] = [];
  for (const t of ["a", "s"] as const) {
    const all = b.wege.filter((w) => w.t === t);
    if (!all.length) continue;
    const s = all[0].s.filter((x) => !x.opt);
    const dual = t === "s" && !s.some((x) => x.k === "dual") && all.some((w) => w.s.some((x) => x.k === "dual"));
    out.push({ t, ab: all[0].ab, s, dual });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Abgleich: die Top 5
// ---------------------------------------------------------------------------

export type WegFilter = "alle" | "a" | "s";

export interface Auswahl {
  fach: readonly InterestId[];
  sozial: readonly SocialId[];
  weg: WegFilter;
}

export interface Treffer {
  b: Beruf;
  /** ordnet nur die Reihenfolge – angezeigt wird keine Zahl */
  p: number;
  fach: InterestId[];
  sozial: SocialId[];
}

export const hatWeg = (b: Beruf, w: WegFilter) => w === "alle" || b.wege.some((x) => x.t === w);

/**
 * Reihenfolge: Kosinus zwischen den gewählten Interessen (je 1) und den gewichteten Interessen des
 * Berufs (1–3) – 70 % fachlich, 30 % sozial. Der Weg (ohne oder mit Studium) filtert hart. Berufe
 * ohne gemeinsames fachliches Interesse fallen weg. Der Wert sortiert nur; gezeigt werden Ränge.
 */
export function abgleich(list: readonly Beruf[], a: Auswahl): Treffer[] {
  if (!a.fach.length) return [];
  const out: Treffer[] = [];
  for (const b of list) {
    if (!hatWeg(b, a.weg)) continue;
    const fach = a.fach.filter((i) => b.fach[i]);
    if (!fach.length) continue;
    const ws = Object.values(b.fach) as number[];
    const f = fach.reduce((s, i) => s + (b.fach[i] ?? 0), 0) / Math.sqrt(a.fach.length * ws.reduce((s, w) => s + w * w, 0));
    const sozial = a.sozial.filter((s) => b.sozial.includes(s));
    const s = a.sozial.length ? sozial.length / Math.sqrt(a.sozial.length * b.sozial.length) : 0;
    const p = a.sozial.length ? 0.7 * f + 0.3 * s : f;
    out.push({ b, p, fach, sozial });
  }
  return out.sort((x, y) => y.p - x.p || x.b.nr - y.b.nr);
}

/** Profil eines Berufs über die acht Richtungen (0–1, größter Wert = 1) */
export function profilBeruf(b: Beruf): number[] {
  const v = DIRS.map(() => 0);
  for (const [id, w] of Object.entries(b.fach)) v[dirIndex(INTEREST_DIR[id as InterestId])] += w ?? 0;
  const max = Math.max(...v);
  return max > 0 ? v.map((x) => x / max) : v;
}

/** Profil der eigenen Wahl über die acht Richtungen (0–1, größter Wert = 1) */
export function profilWahl(fach: readonly InterestId[]): number[] {
  const v = DIRS.map(() => 0);
  for (const id of fach) v[dirIndex(INTEREST_DIR[id])] += 1;
  const max = Math.max(...v);
  return max > 0 ? v.map((x) => x / max) : v;
}

/**
 * Kompassnadel: zeigt in die Richtung mit den meisten gewählten Interessen; Nachbarrichtungen ziehen
 * sie ein Stück mit (sie bleibt im Sektor). Stehen zwei benachbarte Richtungen gleich stark vorn,
 * zeigt sie genau dazwischen. Stehen mehrere getrennte Richtungen gleich stark vorn, legt sie sich
 * nicht fest (`deg` = null). Ein Mittelwert über alles würde zwischen Nordwest und Südwest auf
 * „West“ zeigen – eine Richtung, die niemand gewählt hat.
 */
export function nadel(fach: readonly InterestId[]): { deg: number | null; top: DirId[] } | null {
  if (!fach.length) return null;
  const c = DIRS.map(() => 0);
  for (const id of fach) c[dirIndex(INTEREST_DIR[id])] += 1;
  const max = Math.max(...c);
  const top = c.flatMap((v, i) => (v === max ? [i] : []));
  const ids = top.map((i) => DIRS[i].id);
  const pair = top.length === 2 && (top[1] - top[0] === 1 || (top[0] === 0 && top[1] === 7));
  if (top.length > 2 || (top.length === 2 && !pair)) return { deg: null, top: ids };
  const around = top.length === 1 ? [top[0] - 1, top[0], top[0] + 1] : top;
  let x = 0;
  let y = 0;
  for (const j of around) {
    const i = (j + 8) % 8;
    const d = (DIRS[i].deg * Math.PI) / 180;
    x += c[i] * Math.sin(d);
    y += c[i] * Math.cos(d);
  }
  let deg = (Math.atan2(x, y) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return { deg, top: ids };
}

// ---------------------------------------------------------------------------
// Satzanfänge zum Nachdenken: kurz, in einfacher Sprache
// ---------------------------------------------------------------------------

export const SAETZE: readonly L4[] = [
  ["Mir gefällt an diesem Beruf, dass …", "What I like about this job: …", "Lo que me gusta de este trabajo: …", "Ce qui me plaît dans ce métier : …"],
  ["Nicht so gut finde ich, dass …", "What I don’t like so much: …", "Lo que no me gusta tanto: …", "Ce qui me plaît moins : …"],
  ["Ich kann mir (nicht) vorstellen, so zu arbeiten, weil …", "I can / can’t imagine working like this because …", "Me imagino / No me imagino trabajando así porque …", "Je me vois / Je ne me vois pas travailler comme ça parce que …"],
];

// ---------------------------------------------------------------------------
// Speichern
// ---------------------------------------------------------------------------

export interface KompassStand {
  v: 1;
  fach: InterestId[];
  sozial: SocialId[];
  weg: WegFilter;
  /** gewählter Beruf (Profil, Lenguinis Kleidung) */
  sel: string | null;
}

export const freshKompass = (): KompassStand => ({ v: 1, fach: [], sozial: [], weg: "alle", sel: null });

const KEY = "sr-berufskompass-1";
/** Stand aus dem Browser oder ein übergebener (Vergleich zweier Fassungen) */
export function loadKompass(stand?: string): KompassStand {
  if (typeof window === "undefined") return freshKompass();
  try {
    const raw = stand ?? localStorage.getItem(KEY);
    if (!raw) return freshKompass();
    const s = JSON.parse(raw) as Partial<KompassStand>;
    if (s?.v !== 1) return freshKompass();
    const only = <T extends string>(v: unknown, ok: readonly { id: T }[]): T[] => (Array.isArray(v) ? v.filter((x): x is T => ok.some((o) => o.id === x)) : []);
    return {
      v: 1,
      fach: only(s.fach, INTERESTS),
      sozial: only(s.sozial, SOCIAL),
      weg: s.weg === "a" || s.weg === "s" ? s.weg : "alle",
      sel: typeof s.sel === "string" ? s.sel : null,
    };
  } catch {
    return freshKompass();
  }
}
export function saveKompass(s: KompassStand) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* voll oder gesperrt – dann eben nur für diese Sitzung */
  }
}
