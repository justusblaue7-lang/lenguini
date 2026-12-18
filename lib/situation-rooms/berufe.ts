/**
 * Berufskompass (Raum A, Berufs-Atelier): 48 Berufsbilder – Ausbildungs- und Studienberufe – mit
 * Tätigkeit, fachlichen und sozialen Interessen, den verschiedenen Wegen in den Beruf, Weiterbildung,
 * Zahlen zum Ausbildungsstart und zum Wandel durch Computer und KI. Dazu ein Kompass aus 32
 * Interessen in acht Richtungen, ein Abgleich mit den eigenen Interessen und Stärken und Satzanfänge
 * zum Nachdenken in der Zielsprache. Gespeichert im Browser, ohne React und ohne three.js.
 *
 * Quellen (Stand Dezember 2026):
 *  - BERUFENET der Bundesagentur für Arbeit: Steckbriefe, Zugang, Dauer, Studienfächer,
 *    Ausbildungsstatistik 2024 (Ausbildungsanfänger/innen und ihre schulische Vorbildung)
 *  - IAB Job-Futuromat: Substituierbarkeitspotenzial je Beruf 2013/2016/2019/2022 (Datenstand 2024)
 *  - Steuerberatungsgesetz § 36, Deutsches Richtergesetz §§ 5a, 5b, Approbationsordnungen
 *  - KldB 2010: fünfte Ziffer = Anforderungsniveau (1 Helfer, 2 Fachkraft, 3 Spezialist, 4 Experte)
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

export type StrengthId =
  | "sorgfalt" | "logik" | "mathe" | "technik" | "raum" | "hand" | "kreativ" | "sprache" | "kommunikation" | "empathie"
  | "team" | "belastbar" | "verantwortung" | "organisation" | "durchsetzung" | "neugier" | "service" | "fitness" | "geduld";
export const STRENGTHS: readonly { id: StrengthId; name: L4 }[] = [
  { id: "sorgfalt", name: ["Sorgfalt", "Care & accuracy", "Esmero", "Rigueur"] },
  { id: "logik", name: ["Logisches Denken", "Logical thinking", "Pensamiento lógico", "Logique"] },
  { id: "mathe", name: ["Mathe & Zahlen", "Maths & numbers", "Matemáticas", "Maths et chiffres"] },
  { id: "technik", name: ["Technisches Verständnis", "Technical understanding", "Comprensión técnica", "Sens technique"] },
  { id: "raum", name: ["Räumliches Vorstellungsvermögen", "Spatial thinking", "Visión espacial", "Vision dans l'espace"] },
  { id: "hand", name: ["Handgeschick", "Manual skill", "Habilidad manual", "Habileté manuelle"] },
  { id: "kreativ", name: ["Kreativität", "Creativity", "Creatividad", "Créativité"] },
  { id: "sprache", name: ["Sprachgefühl", "Feel for language", "Sensibilidad lingüística", "Aisance avec les mots"] },
  { id: "kommunikation", name: ["Kommunikation", "Communication", "Comunicación", "Communication"] },
  { id: "empathie", name: ["Einfühlungsvermögen", "Empathy", "Empatía", "Empathie"] },
  { id: "team", name: ["Teamfähigkeit", "Teamwork", "Trabajo en equipo", "Esprit d'équipe"] },
  { id: "belastbar", name: ["Belastbarkeit", "Resilience", "Resistencia al estrés", "Résistance au stress"] },
  { id: "verantwortung", name: ["Verantwortungsbewusstsein", "Sense of responsibility", "Sentido de la responsabilidad", "Sens des responsabilités"] },
  { id: "organisation", name: ["Organisationstalent", "Organisation", "Organización", "Sens de l'organisation"] },
  { id: "durchsetzung", name: ["Durchsetzungsvermögen", "Assertiveness", "Asertividad", "Assurance"] },
  { id: "neugier", name: ["Neugier", "Curiosity", "Curiosidad", "Curiosité"] },
  { id: "service", name: ["Kundenorientierung", "Customer focus", "Orientación al cliente", "Sens du service"] },
  { id: "fitness", name: ["Körperliche Fitness", "Physical fitness", "Forma física", "Condition physique"] },
  { id: "geduld", name: ["Geduld", "Patience", "Paciencia", "Patience"] },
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
  staerken: readonly StrengthId[];
  wege: readonly Weg[];
  /** Weiterbildung und Aufstieg (NAMEN) */
  weiter: readonly string[];
  /** Ausbildungsstart 2024 (BERUFENET): Zahl, größte Gruppe in Prozent und ihr Abschluss, ggf. Bereich */
  azubis?: { n: number; p: number; ab: "msa" | "hr"; b?: "hw" | "ih" };
  /** IAB Job-Futuromat: Potenzial 2022, Verlauf 2013/2016/2019/2022, Kerntätigkeiten ja/nein */
  ki: { p: number; h: readonly [number | null, number | null, number | null, number | null]; fid: number; ja: readonly L4[]; nein: readonly L4[]; x?: L4 };
  /** wofür Sprache in diesem Beruf gebraucht wird */
  sprache: L4;
  /** vier Fachbegriffe */
  wort: readonly [L4, L4, L4, L4];
  /** reglementiert / geschützte Bezeichnung */
  reg?: L4;
  bnet: number;
  kldb: string;
  kluft: Kluft;
}

export const KI_YEARS = [2013, 2016, 2019, 2022] as const;
export const berufenetUrl = (id: number) => `https://web.arbeitsagentur.de/berufenet/beruf/${id}`;
export const FUTUROMAT_URL = "https://job-futuromat.iab.de/";

/** Anforderungsniveau aus der fünften Ziffer der KldB 2010 */
export const NIVEAU: Record<1 | 2 | 3 | 4, L4> = {
  1: ["Helfer/in", "Assistant level", "Nivel auxiliar", "Niveau auxiliaire"],
  2: ["Fachkraft", "Skilled level", "Nivel cualificado", "Niveau qualifié"],
  3: ["Spezialist/in", "Specialist level", "Nivel especialista", "Niveau spécialiste"],
  4: ["Expert/in", "Expert level", "Nivel experto", "Niveau expert"],
};
export const niveauOf = (kldb: string) => (Math.min(4, Math.max(1, Number(kldb[4]) || 2)) as 1 | 2 | 3 | 4);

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

// ---------------------------------------------------------------------------
// Abgleich
// ---------------------------------------------------------------------------

export type WegFilter = "alle" | "a" | "s";

export interface Auswahl {
  fach: readonly InterestId[];
  sozial: readonly SocialId[];
  weg: WegFilter;
  orte: readonly PlaceId[];
}

export interface Treffer {
  b: Beruf;
  /** Passung 0–1 */
  p: number;
  fach: InterestId[];
  sozial: SocialId[];
  orte: PlaceId[];
}

export const hatWeg = (b: Beruf, w: WegFilter) => w === "alle" || b.wege.some((x) => x.t === w);

/**
 * Passung: Kosinus zwischen den gewählten Interessen (je 1) und den gewichteten Interessen des
 * Berufs (1–3) – 70 % fachlich, 30 % sozial; Arbeitsorte zählen leicht mit. Der Weg (Ausbildung oder
 * Studium) filtert hart. Berufe ohne gemeinsames fachliches Interesse fallen weg.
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
    const orte = a.orte.filter((o) => b.orte.includes(o));
    let p = a.sozial.length ? 0.7 * f + 0.3 * s : f;
    if (a.orte.length) p = 0.9 * p + (orte.length ? 0.1 : 0);
    out.push({ b, p: Math.min(1, p), fach, sozial, orte });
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
// Satzanfänge zum Nachdenken (Vergleich)
// ---------------------------------------------------------------------------

export const SAETZE: readonly L4[] = [
  ["Ich kann mir vorstellen, als … zu arbeiten, weil …", "I could imagine working as … because …", "Me imagino trabajando como … porque …", "Je me verrais bien travailler comme … parce que …"],
  ["Mich reizt besonders, dass …", "What appeals to me most is that …", "Lo que más me atrae es que …", "Ce qui m'attire le plus, c'est que …"],
  ["Eine Stärke, die ich mitbringe, ist …", "One strength I would bring is …", "Una fortaleza que aporto es …", "Une force que j'apporte, c'est …"],
  ["Daran müsste ich noch arbeiten: …", "Something I would still need to work on: …", "Algo que todavía tendría que mejorar: …", "Ce que je devrais encore travailler : …"],
  ["Der Weg dorthin führt über … oder über …", "You can get there through … or through …", "Se puede llegar a través de … o de …", "On peut y arriver par … ou par …"],
  ["Computer und KI könnten hier … übernehmen; Menschen braucht es weiter für …", "Computers and AI could take over … here; people will still be needed for …", "Aquí los ordenadores y la IA podrían encargarse de …; las personas seguirán siendo necesarias para …", "Ici, les ordinateurs et l'IA pourraient prendre en charge … ; on aura toujours besoin de personnes pour …"],
  ["Im Vergleich zu … passt … besser zu mir, weil …", "Compared with …, … suits me better because …", "Comparado con …, … me encaja mejor porque …", "Par rapport à …, … me correspond mieux parce que …"],
];

// ---------------------------------------------------------------------------
// Speichern
// ---------------------------------------------------------------------------

export interface KompassStand {
  v: 1;
  fach: InterestId[];
  sozial: SocialId[];
  weg: WegFilter;
  orte: PlaceId[];
  staerken: StrengthId[];
  /** gewählter Beruf (Profil, Lenguinis Kleidung) */
  sel: string | null;
  /** zweiter Beruf zum Vergleichen */
  cmp: string | null;
}

export const freshKompass = (): KompassStand => ({ v: 1, fach: [], sozial: [], weg: "alle", orte: [], staerken: [], sel: null, cmp: null });

const KEY = "sr-berufskompass-1";
export function loadKompass(): KompassStand {
  if (typeof window === "undefined") return freshKompass();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshKompass();
    const s = JSON.parse(raw) as Partial<KompassStand>;
    if (s?.v !== 1) return freshKompass();
    const only = <T extends string>(v: unknown, ok: readonly { id: T }[]): T[] => (Array.isArray(v) ? v.filter((x): x is T => ok.some((o) => o.id === x)) : []);
    return {
      v: 1,
      fach: only(s.fach, INTERESTS),
      sozial: only(s.sozial, SOCIAL),
      weg: s.weg === "a" || s.weg === "s" ? s.weg : "alle",
      orte: only(s.orte, PLACES),
      staerken: only(s.staerken, STRENGTHS),
      sel: typeof s.sel === "string" ? s.sel : null,
      cmp: typeof s.cmp === "string" ? s.cmp : null,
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
