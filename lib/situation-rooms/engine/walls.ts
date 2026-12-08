import * as THREE from "three";
import { B, G, M, bake, group, mat, glow, rod, type V3 } from "./kit";
import { canvasTex, photoTexture, textBlock, wrapLines, HAND, INK, SANS, SERIF } from "./textures";
import { quality } from "./quality";
import type { RoomCtx } from "./ctx";
import type { TargetLang } from "../vocab";

/**
 * Bildwände der Räume: Stellenwand (A), Ideen der Bevölkerung (C), Bestseller (D), Storyboard (E),
 * Ideen-Generator, Druckergeschichte und Architekturskizzen (F). Jedes Bild ist ein eigener Abzug
 * mit Papierdicke – gestochen scharf und mit echtem Schatten; Schrift zeichnet der Canvas.
 *
 * Bilder in public/situation-rooms/walls (…-s.webp fürs Handy). Storyboard und Ideen-Generator sind
 * eigene Renderings von Lenguini; Fotos von Wikimedia Commons, Nachweise im Impressum.
 */
type T = (de: string, en: string) => string;
/** ruhiges Terrakotta, passend zu Holz, Backstein und Lenguini */
const TERRA = "#C2623A";
type G2 = CanvasRenderingContext2D;

const url = (n: string) => `/situation-rooms/walls/${n}${quality().tier === "phone" ? "-s" : ""}.webp`;

interface PrintOpts {
  z?: number;
  rot?: number;
  /** Farbe, bis das Bild geladen ist */
  tone?: string;
  /** weißer Rand ringsum (m) */
  border?: number;
  /** Eigenleuchten (dunkle Räume): das Bild bleibt farbig */
  ei?: number;
  /** Papierton in sonnigen Räumen (< 1: Weiß überstrahlt nicht) */
  dim?: number;
}

/** Material mit Bild; `ei` hellt es in dunklen Räumen auf */
function imageMat(map: THREE.Texture, ei = 0, dim = 1) {
  const m = mat("#ffffff", { map, unique: true, surf: "paper" }) as unknown as THREE.MeshStandardMaterial;
  m.color.setScalar(dim);
  if (ei) {
    m.emissive = new THREE.Color("#ffffff");
    m.emissiveMap = map;
    m.emissiveIntensity = ei;
  }
  return m;
}

/** Fotoabzug: Mitte bei (x, y), liegt auf der Fläche z */
function photo(ctx: RoomCtx, p: THREE.Object3D, n: string, w: number, h: number, x: number, y: number, o: PrintOpts = {}) {
  const g = group(p, [x, y, o.z ?? 0]);
  g.rotation.z = o.rot ?? 0;
  const b = o.border ?? 0;
  M(G.box(w + b * 2, h + b * 2, 0.004), mat("#fbfaf6", { surf: "paper" }), [0, 0, 0.002], undefined, g);
  M(G.plane(w, h), imageMat(photoTexture(url(n), o.tone ?? "#8a8f94", ctx.invalidate), o.ei, o.dim), [0, 0, 0.0048], undefined, g, { noShadow: true });
  return g;
}

/** Gezeichnete Karte (Schrift): Maße in m, gezeichnet in `px` Punkten je Meter */
function card(p: THREE.Object3D, w: number, h: number, px: number, draw: (g: G2, w: number, h: number) => void, x: number, y: number, o: PrintOpts & { thick?: number; side?: string } = {}) {
  const g = group(p, [x, y, o.z ?? 0]);
  g.rotation.z = o.rot ?? 0;
  const t = o.thick ?? 0.003;
  B(g, w, h, t, mat(o.side ?? "#f4f0e8", { surf: "paper" }), 0, -h / 2, t / 2);
  M(G.plane(w, h), imageMat(canvasTex(Math.round(w * px), Math.round(h * px), draw, { wrap: false }), o.ei, o.dim), [0, 0, t + 0.0006], undefined, g, { noShadow: true });
  return g;
}

/** Schriftgröße so weit verkleinern, dass die Zeile passt */
function fit(g: G2, text: string, weight: number, size: number, family: string, max: number) {
  let s = size;
  do g.font = `${weight} ${s}px ${family}`;
  while (g.measureText(text).width > max && (s -= 2) > 10);
  return s;
}

function pill(g: G2, x: number, y: number, w: number, h: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, h / 2);
  g.fill();
}

// ---------------------------------------------------------------------------
// A – Stellenwand: sechs Jobs mit Foto und Eigenschaften, in der Zielsprache
// ---------------------------------------------------------------------------

interface JobText {
  title: string;
  place: string;
  time: string;
  pay: string;
  task: string;
  /** Stärken; die erste ist mit dem Textmarker hervorgehoben */
  need: [string, string, string];
}
const JOB_LABELS: Record<TargetLang, [string, string, string]> = {
  de: ["Ort", "Zeit", "Gehalt"],
  en: ["Place", "Hours", "Salary"],
  es: ["Lugar", "Jornada", "Sueldo"],
  fr: ["Lieu", "Horaires", "Salaire"],
};
const JOB_HEAD: Record<TargetLang, string> = { de: "Welcher Job passt zu dir?", en: "Which job suits you?", es: "¿Qué trabajo va contigo?", fr: "Quel métier te correspond ?" };
const JOBS: { id: string; color: string; tone: string; dark?: boolean; text: Record<TargetLang, JobText> }[] = [
  {
    id: "dive",
    color: "#3f5f6e",
    tone: "#0e5e74",
    text: {
      de: { title: "Meeresbiologie", place: "Kanarische Inseln", time: "Vollzeit, viel draußen", pay: "ca. 3.600 € im Monat", task: "Korallen schützen, tauchen, Daten auswerten", need: ["Neugier", "Geduld", "Teamgeist"] },
      en: { title: "Marine biologist", place: "Canary Islands", time: "Full-time, mostly outdoors", pay: "approx. €3,600 a month", task: "Protect coral, dive, analyse data", need: ["Curiosity", "Patience", "Team spirit"] },
      es: { title: "Biología marina", place: "Islas Canarias", time: "Completa, al aire libre", pay: "unos 3.600 € al mes", task: "Proteger corales, bucear, analizar datos", need: ["Curiosidad", "Paciencia", "Trabajo en equipo"] },
      fr: { title: "Biologie marine", place: "Îles Canaries", time: "Temps plein, dehors", pay: "environ 3 600 € par mois", task: "Protéger les coraux, plonger, analyser des données", need: ["Curiosité", "Patience", "Esprit d’équipe"] },
    },
  },
  {
    id: "wind",
    color: "#667c69",
    tone: "#b9cfe6",
    text: {
      de: { title: "Windkrafttechnik", place: "Nordsee", time: "14 Tage Einsatz, 14 frei", pay: "ca. 4.100 € im Monat", task: "Rotorblätter prüfen, 120 m über dem Boden", need: ["Schwindelfrei", "Technik", "Sorgfalt"] },
      en: { title: "Wind turbine technician", place: "North Sea", time: "14 days on, 14 days off", pay: "approx. €4,100 a month", task: "Inspect rotor blades 120 m above the ground", need: ["Head for heights", "Technical skill", "Care"] },
      es: { title: "Técnica eólica", place: "Mar del Norte", time: "14 días sí, 14 libres", pay: "unos 4.100 € al mes", task: "Revisar las palas a 120 m de altura", need: ["Sin vértigo", "Técnica", "Precisión"] },
      fr: { title: "Technique éolienne", place: "Mer du Nord", time: "14 jours, puis 14 libres", pay: "environ 4 100 € par mois", task: "Contrôler les pales à 120 m du sol", need: ["Sans vertige", "Technique", "Rigueur"] },
    },
  },
  {
    id: "sound",
    color: "#b4583a",
    tone: "#4a2a18",
    text: {
      de: { title: "Sounddesign", place: "Berlin", time: "Flexibel, oft abends", pay: "ca. 3.200 € im Monat", task: "Klänge für Filme und Spiele erfinden", need: ["Gutes Gehör", "Fantasie", "Ausdauer"] },
      en: { title: "Sound designer", place: "Berlin", time: "Flexible, often evenings", pay: "approx. €3,200 a month", task: "Invent sounds for films and games", need: ["A good ear", "Imagination", "Stamina"] },
      es: { title: "Diseño de sonido", place: "Berlín", time: "Flexible, a menudo de noche", pay: "unos 3.200 € al mes", task: "Inventar sonidos para cine y videojuegos", need: ["Buen oído", "Fantasía", "Constancia"] },
      fr: { title: "Design sonore", place: "Berlin", time: "Flexible, souvent le soir", pay: "environ 3 200 € par mois", task: "Inventer des sons pour films et jeux", need: ["Bonne oreille", "Imagination", "Endurance"] },
    },
  },
  {
    id: "space",
    color: "#4b4a57",
    tone: "#0a0a0c",
    text: {
      de: { title: "Raumfahrt", place: "Köln und im All", time: "Missionen von 6 Monaten", pay: "ca. 6.000 € im Monat", task: "Experimente in der Schwerelosigkeit", need: ["Ruhe bewahren", "Englisch", "Fitness"] },
      en: { title: "Astronaut", place: "Cologne and in space", time: "6-month missions", pay: "approx. €6,000 a month", task: "Run experiments in zero gravity", need: ["Staying calm", "Languages", "Fitness"] },
      es: { title: "Astronauta", place: "Colonia y el espacio", time: "Misiones de 6 meses", pay: "unos 6.000 € al mes", task: "Hacer experimentos sin gravedad", need: ["Mantener la calma", "Idiomas", "Buena forma"] },
      fr: { title: "Astronaute", place: "Cologne et l’espace", time: "Missions de 6 mois", pay: "environ 6 000 € par mois", task: "Mener des expériences en apesanteur", need: ["Garder son calme", "Langues", "Forme physique"] },
    },
  },
  {
    id: "photo",
    color: "#8c4034",
    tone: "#8a1512",
    text: {
      de: { title: "Naturfotografie", place: "Weltweit", time: "Frei, oft vor Sonnenaufgang", pay: "je nach Auftrag", task: "Tiere und Landschaften für Magazine fotografieren", need: ["Abenteuerlust", "Auge fürs Detail", "Geduld"] },
      en: { title: "Nature photographer", place: "Worldwide", time: "Freelance, often at dawn", pay: "per assignment", task: "Photograph animals and landscapes for magazines", need: ["Love of adventure", "Eye for detail", "Patience"] },
      es: { title: "Fotografía de naturaleza", place: "Todo el mundo", time: "Por cuenta propia, al alba", pay: "según el encargo", task: "Fotografiar animales y paisajes para revistas", need: ["Espíritu aventurero", "Buen ojo", "Paciencia"] },
      fr: { title: "Photo de nature", place: "Dans le monde entier", time: "À son compte, dès l’aube", pay: "selon la mission", task: "Photographier animaux et paysages pour des magazines", need: ["Goût de l’aventure", "Sens du détail", "Patience"] },
    },
  },
  {
    id: "chef",
    color: "#d9b98c",
    tone: "#2a2c52",
    dark: true,
    text: {
      de: { title: "Spitzenküche", place: "Barcelona", time: "Schichten, abends", pay: "ca. 2.900 € im Monat", task: "Neue Gerichte entwickeln und anrichten", need: ["Kreativität", "Tempo", "Guter Geschmack"] },
      en: { title: "Head chef", place: "Barcelona", time: "Shifts, evenings", pay: "approx. €2,900 a month", task: "Create and plate new dishes", need: ["Creativity", "Speed", "A fine palate"] },
      es: { title: "Alta cocina", place: "Barcelona", time: "Turnos, por la noche", pay: "unos 2.900 € al mes", task: "Crear y emplatar platos nuevos", need: ["Creatividad", "Rapidez", "Buen paladar"] },
      fr: { title: "Haute cuisine", place: "Barcelone", time: "En équipe, le soir", pay: "environ 2 900 € par mois", task: "Créer et dresser de nouveaux plats", need: ["Créativité", "Rapidité", "Palais fin"] },
    },
  },
];

export const JOB_WALL = { w: 3.2, h: 1.86 };

/** Stellenwand; Unterkante bei y = 0 */
export function jobWall(ctx: RoomCtx, lang: TargetLang, frame: THREE.Material) {
  const { w: W, h: H } = JOB_WALL;
  const g = group();
  B(g, W + 0.05, H + 0.05, 0.03, frame, 0, -0.025, 0.015);
  B(g, W, H, 0.006, mat("#fffaf2", { surf: "paper" }), 0, 0, 0.033);
  const z = 0.037;
  card(g, W - 0.12, 0.17, 620, (c, w, h) => {
    c.fillStyle = "#fffaf2";
    c.fillRect(0, 0, w, h);
    c.fillStyle = INK;
    c.textBaseline = "middle";
    c.font = `900 78px ${SANS}`;
    c.fillText(JOB_HEAD[lang], 6, h / 2 + 4);
    const x = c.measureText(JOB_HEAD[lang]).width + 50;
    JOBS.forEach((j, i) => pill(c, x + i * 64, h / 2 - 20, 48, 40, j.color));
  }, 0, H - 0.115, { z, thick: 0.001 });
  const cw = 1.0;
  const ch = 0.79;
  JOBS.forEach((j, i) => {
    const tx = j.text[lang];
    const x = ((i % 3) - 1) * (cw + 0.045);
    const y = H - 0.22 - ch / 2 - Math.floor(i / 3) * (ch + 0.04);
    const pw = 0.52;
    card(g, cw, ch, 1000, (c, w, h) => {
      const fg = j.dark ? "#2a1a08" : "#ffffff";
      c.fillStyle = j.color;
      c.fillRect(0, 0, w, h);
      const x0 = pw * 1000 + 34;
      const mw = w - x0 - 26;
      // Titel: höchstens zwei Zeilen
      let s = 64;
      c.font = `900 ${s}px ${SANS}`;
      let ls = wrapLines(c, tx.title, mw);
      while (s > 34 && (ls.length > 2 || ls.some((l) => c.measureText(l).width > mw))) {
        c.font = `900 ${(s -= 2)}px ${SANS}`;
        ls = wrapLines(c, tx.title, mw);
      }
      c.fillStyle = fg;
      let yy = 34 + s * 0.86;
      for (const l of ls) {
        c.fillText(l, x0, yy);
        yy += s * 1.04;
      }
      yy += 2;
      JOB_LABELS[lang].forEach((lb, k) => {
        const v = [tx.place, tx.time, tx.pay][k];
        c.globalAlpha = 0.78;
        c.font = `800 23px ${SANS}`;
        c.fillText(lb.toUpperCase(), x0, yy);
        c.globalAlpha = 1;
        fit(c, v, 700, 40, SANS, mw);
        c.fillText(v, x0, yy + 39);
        yy += 80;
      });
      yy += 8;
      textBlock(c, tx.task, x0, yy, mw, 40, `500 35px ${SANS}`, fg);
      // Stärken als Schilder, die erste mit Textmarker
      let by = h - 26 - 3 * 59;
      tx.need.forEach((n, k) => {
        fit(c, n, 800, 35, SANS, mw - 46);
        const bw = c.measureText(n).width + 44;
        pill(c, x0 - 4, by, bw, 52, k === 0 ? "#f3d9a4" : j.dark ? "#2a1a08" : "#ffffff");
        c.fillStyle = k === 0 ? "#1c120c" : j.dark ? "#f3d9a4" : j.color;
        c.fillText(n, x0 + 18, by + 38);
        by += 59;
      });
    }, x, y, { z, thick: 0.005, side: j.color, ei: 0.12 });
    photo(ctx, g, `job-${j.id}`, pw - 0.04, ch - 0.04, x - cw / 2 + pw / 2 + 0.002, y, { z: z + 0.006, tone: j.tone, ei: 0.12 });
  });
  return g;
}

// ---------------------------------------------------------------------------
// C – Ideen der Bevölkerung: Collage innovativer Städte auf Glas
// ---------------------------------------------------------------------------

export const CITY_BOARD = { w: 2.76, h: 1.66 };

export function cityBoard(ctx: RoomCtx, t: T, o: { frame: THREE.Material; glass: THREE.Material }) {
  const { w: W, h: H } = CITY_BOARD;
  const g = group();
  for (const s of [-1, 1]) {
    B(g, 0.05, H + 0.5, 0.05, o.frame, s * (W / 2 + 0.03), 0, 0);
    B(g, 0.08, 0.03, 0.5, o.frame, s * (W / 2 + 0.03), 0, 0);
  }
  M(G.plane(W, H), o.glass, [0, 0.46 + H / 2, 0], undefined, g, { soft: true, noShadow: true });
  const b = group(g, [0, 0.46 + H / 2, 0.004]);
  // die Tafel steht vor der Glasfront: gegen das Licht hellen sich die Abzüge selbst auf
  const ei = 0.42;
  const cities: { n: string; w: number; a: number; x: number; y: number; r: number; tone: string; city: string; what: string; by?: string }[] = [
    { n: "sing", w: 0.9, a: 1.5, x: -0.86, y: 0.28, r: 0.025, tone: "#5a2a9a", city: t("Singapur", "Singapore"), what: t("Riesenbäume aus Stahl sammeln Sonnenstrom", "Giant steel trees collect solar power") },
    { n: "nyc", w: 0.84, a: 1.5, x: 0.0, y: 0.32, r: -0.02, tone: "#3c6a9c", city: "New York", what: t("Ein Park auf alten Bahngleisen", "A park on old railway tracks") },
    { n: "cph", w: 0.88, a: 1.5, x: 0.87, y: 0.28, r: 0.03, tone: "#2c5a8c", city: t("Kopenhagen", "Copenhagen"), what: t("Eine Brücke nur für Fahrräder", "A bridge just for bicycles"), by: "News Oresund, CC BY 2.0" },
    { n: "med", w: 0.78, a: 1.499, x: -0.93, y: -0.36, r: -0.03, tone: "#8a6a5a", city: "Medellín", what: t("Seilbahnen als Nahverkehr", "Cable cars as public transport"), by: "Jorge Láscar, CC BY 2.0" },
    { n: "seoul", w: 0.66, a: 1.3333, x: -0.25, y: -0.33, r: 0.025, tone: "#7a8a6a", city: "Seoul", what: t("Ein Bach statt einer Schnellstraße", "A stream instead of a motorway"), by: "Sharon Hahn Darlin, CC BY 2.0" },
    { n: "frei", w: 0.74, a: 1.6, x: 0.42, y: -0.34, r: -0.02, tone: "#7a7a6a", city: "Freiburg", what: t("Solardächer versorgen ein Viertel", "Solar roofs power a neighbourhood"), by: "Arnold Plesse, CC BY 3.0" },
    { n: "ams", w: 0.62, a: 1.3333, x: 1.04, y: -0.34, r: 0.03, tone: "#4a6a9a", city: "Amsterdam", what: t("Häuser, die schwimmen", "Houses that float"), by: "Gabriele Giuseppini, CC BY 3.0" },
  ];
  cities.forEach((c, i) => {
    const h = c.w / c.a;
    const p = photo(ctx, b, `city-${c.n}`, c.w, h, c.x, c.y, { z: 0.002 + i * 0.0048, rot: c.r, tone: c.tone, border: 0.014, ei });
    // Schild am oberen Bildrand: Stadt und was dort entstanden ist
    card(p, c.w * 0.94, 0.07, 1100, (k, w, hh) => {
      k.fillStyle = INK;
      k.fillRect(0, 0, w, hh);
      k.textBaseline = "middle";
      k.font = `900 37px ${SANS}`;
      k.fillStyle = "#ffb27a";
      k.fillText(c.city, 16, hh * (c.by ? 0.36 : 0.52));
      const x = 16 + k.measureText(c.city).width + 16;
      k.fillStyle = "#ffffff";
      fit(k, c.what, 600, 29, SANS, w - x - 14);
      k.fillText(c.what, x, hh * (c.by ? 0.38 : 0.54));
      if (c.by) {
        k.globalAlpha = 0.7;
        k.font = `500 15px ${SANS}`;
        k.fillText(`Foto: ${c.by}`, 16, hh * 0.8);
        k.globalAlpha = 1;
      }
    }, 0, h / 2 - 0.044, { z: 0.005, thick: 0.001, ei });
  });
  // Ideen der Menschen aus Lengione
  const notes: [string, string, number, number, number][] = [
    [t("Bäume, die nachts leuchten und Strom sammeln!", "Trees that glow at night and collect power!"), "#f3e3bd", -1.1, 0.1, -0.06],
    [t("Auf den alten Gleisen picknicken.", "Let’s have picnics on the old tracks."), "#d5e0d3", 0.0, 0.1, 0.05],
    [t("Mit dem Rad direkt übers Wasser zur Schule.", "Cycle to school right across the water."), "#f2cdb2", 1.08, 0.1, -0.04],
    [t("Eine Seilbahn über den Fluss!", "A cable car across the river!"), "#d3e0e8", -1.1, -0.66, 0.05],
    [t("Holt den Bach zurück in die Stadt.", "Bring the stream back into town."), "#f3e3bd", -0.3, -0.665, -0.04],
    [t("Jedes Dach ein kleines Kraftwerk.", "Every roof a small power station."), "#efd6cb", 0.4, -0.66, 0.05],
    [t("Wohnen auf dem See – bei Hochwasser schwimmen wir mit.", "Living on the lake – when it floods, we float."), "#d5e0d3", 1.08, -0.665, -0.05],
  ];
  notes.forEach(([text, col, x, y, r], i) =>
    card(b, 0.34, 0.25, 1300, (k, w, h) => {
      k.fillStyle = col;
      k.fillRect(0, 0, w, h);
      let s = 50;
      k.font = `700 ${s}px ${HAND}`;
      while (wrapLines(k, text, w - 44).length * s * 1.12 > h - 44) k.font = `700 ${(s -= 2)}px ${HAND}`;
      const ls = wrapLines(k, text, w - 44);
      k.fillStyle = "#22160f";
      ls.forEach((l, q) => k.fillText(l, 24, h / 2 - (ls.length * s * 1.12) / 2 + s * 0.86 + q * s * 1.12));
    }, x, y, { z: 0.04 + i * 0.0006, rot: r, thick: 0.001, ei }),
  );
  card(b, 1.62, 0.17, 900, (k, w, h) => {
    k.fillStyle = TERRA;
    k.fillRect(0, 0, w, h);
    k.fillStyle = "#ffffff";
    k.textAlign = "center";
    k.textBaseline = "middle";
    const s = t("Ideen der Bevölkerung", "Ideas from the people");
    fit(k, s, 900, 112, SANS, w - 70);
    k.fillText(s, w / 2, h / 2 + 5);
  }, 0, H / 2 - 0.05, { z: 0.045, rot: -0.012, thick: 0.002, side: TERRA, ei });
  return g;
}

// ---------------------------------------------------------------------------
// D – Bestseller: berühmte Romane in ihren Originaleinbänden
// ---------------------------------------------------------------------------

/** Bücherbord für die Wand, Unterkante bei y = 0; ein Platz gehört dem Roman der lernenden Person */
export function novelShelf(ctx: RoomCtx, t: T, o: { wood: THREE.Material; brass: THREE.Material }) {
  const g = group();
  const W = 1.84;
  const H = 0.42;
  const UP = 0.55;
  const rows: [string, number, string][][] = [
    [["pride", 0.6514, "#14342f"], ["oz", 0.7956, "#8a9a6a"], ["drac", 0.6434, "#d8b01c"], ["island", 0.6957, "#3a4a7a"], ["hound", 0.6349, "#a8141c"]],
    [["alice", 0.7207, "#b5562c"], ["world", 0.6864, "#0f4a30"], ["", 0.68, "#6a1420"], ["huck", 0.7701, "#3f5a3c"], ["peter", 0.6377, "#7a7a3a"]],
  ];
  const pages = mat("#efe6d0", { surf: "paper" });
  rows.forEach((row, r) => {
    const y = r === 0 ? UP : 0;
    B(g, W, 0.028, 0.115, o.wood, 0, y, 0.0575);
    B(g, W, 0.03, 0.01, o.brass, 0, y, 0.119);
    const sum = row.reduce((a, [, as]) => a + as * H, 0);
    const gap = (W - 0.08 - sum) / (row.length - 1);
    let x = -W / 2 + 0.04;
    for (const [n, as, spine] of row) {
      const w = as * H;
      const b = group(g, [x + w / 2, y + 0.028, 0.072]);
      b.rotation.x = -0.1;
      x += w + gap;
      const D = 0.034;
      const cover = mat(spine, { surf: "linen" });
      M(G.box(w, H, 0.004), cover, [0, H / 2, 0], undefined, b);
      M(G.box(w, H, 0.004), cover, [0, H / 2, -D], undefined, b);
      M(G.box(0.005, H, D), cover, [-w / 2 + 0.0025, H / 2, -D / 2], undefined, b);
      M(G.box(w - 0.012, H - 0.01, D - 0.004), pages, [0, H / 2, -D / 2], undefined, b);
      const map = n
        ? photoTexture(url(`book-${n}`), spine, ctx.invalidate)
        : canvasTex(600, 882, (c, cw, ch) => {
            c.fillStyle = "#6a1420";
            c.fillRect(0, 0, cw, ch);
            for (let i = 0; i < 2600; i++) {
              c.fillStyle = `rgba(${i % 2 ? "255,200,180" : "20,0,0"},0.05)`;
              c.beginPath();
              c.arc((i * 173.3) % cw, (i * 97.7) % ch, 2 + (i % 5), 0, 7);
              c.fill();
            }
            c.strokeStyle = c.fillStyle = "#e8c063";
            c.lineWidth = 9;
            c.strokeRect(38, 38, cw - 76, ch - 76);
            c.lineWidth = 3;
            c.strokeRect(58, 58, cw - 116, ch - 116);
            c.textAlign = "center";
            c.font = `700 84px ${SERIF}`;
            c.fillText(t("Dein", "Your"), cw / 2, 300);
            c.fillText(t("Roman", "novel"), cw / 2, 400);
            c.font = `700 210px ${SERIF}`;
            c.fillText("?", cw / 2, 680);
          }, { wrap: false });
      M(G.plane(w, H), imageMat(map, 0.05), [0, H / 2, 0.0026], undefined, b, { noShadow: true });
    }
  });
  // Messingschild und Bilderleuchte
  const top = UP + H + 0.1;
  const plate = group(g, [0, top, 0]);
  B(plate, 0.82, 0.125, 0.012, o.brass, 0, 0, 0.006);
  M(G.plane(0.8, 0.105), imageMat(canvasTex(1200, 158, (c, w, h) => {
    c.fillStyle = "#2a1a10";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#f2cd78";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `700 104px ${SERIF}`;
    c.fillText(t("BESTSELLER", "BESTSELLERS"), w / 2, h / 2 + 5, w - 60);
  }, { wrap: false }), 0.06), [0, 0.0625, 0.0135], undefined, plate, { noShadow: true });
  const ly = top + 0.23;
  for (const x of [-0.3, 0.3]) rod(g, [x, ly, 0.005], [x, ly + 0.03, 0.16], 0.005, o.brass, 8).castShadow = false;
  M(G.cyl(0.019, 0.019, 0.82, 20), o.brass, [0, ly + 0.034, 0.17], [0, 0, Math.PI / 2], g, { noShadow: true });
  M(G.box(0.78, 0.006, 0.018), glow("#ffdca8", { hdr: 2.2 }), [0, ly + 0.014, 0.168], undefined, g, { soft: true, noShadow: true });
  return { group: bake(g), light: [0, ly + 0.3, 1.3] as V3 };
}

// ---------------------------------------------------------------------------
// E – Storyboard: Lenguini und der Schatz der Wörter
// ---------------------------------------------------------------------------

export const STORY_WALL = { w: 4.26, h: 1.74 };

export function storyWall(ctx: RoomCtx, t: T) {
  const { w: W, h: H } = STORY_WALL;
  const g = group();
  B(g, W + 0.06, H + 0.06, 0.05, mat("#2b2624"), 0, -0.03, 0.025);
  B(g, W, H, 0.006, mat("#0a0809", { surf: "paper" }), 0, 0, 0.053);
  const z = 0.057;
  // die Westwand des Studios liegt im Dunkeln
  const ei = 0.6;
  const dark = "#0a0809";
  card(g, 3.1, 0.2, 620, (c, w, h) => {
    c.fillStyle = dark;
    c.fillRect(0, 0, w, h);
    c.textBaseline = "middle";
    c.fillStyle = TERRA;
    c.font = `900 38px ${SANS}`;
    c.fillText("STORYBOARD", 4, 24);
    c.fillStyle = "#ffffff";
    c.font = `900 70px ${SANS}`;
    c.fillText(t("Lenguini und der Schatz der Wörter", "Lenguini and the treasure of words"), 2, 82, w - 10);
  }, -W / 2 + 0.07 + 1.55, H - 0.125, { z, thick: 0.001, ei, side: dark });
  const fw = 1.05;
  const fh = (fw * 9) / 16;
  const scenes = [t("Die Karte", "The map"), t("Der Aufbruch", "Setting off"), t("Über den See", "Across the lake"), t("Nacht am Feuer", "Night by the fire"), t("Der Schatz", "The treasure"), t("Auf dem Gipfel", "On the summit")];
  const tones = ["#6a3a18", "#5a7a4a", "#1a8a94", "#2a2450", "#127a9a", "#8a7ab0"];
  scenes.forEach((s, i) => {
    const x = -W / 2 + 0.07 + fw / 2 + (i % 3) * (fw + 0.045);
    const y = H - 0.25 - fh / 2 - Math.floor(i / 3) * (fh + 0.135);
    photo(ctx, g, `story-${i + 1}`, fw, fh, x, y, { z, tone: tones[i], ei });
    card(g, fw, 0.095, 900, (c, w, h) => {
      c.fillStyle = dark;
      c.fillRect(0, 0, w, h);
      pill(c, 0, 12, 92, 62, TERRA);
      c.fillStyle = "#ffffff";
      c.textBaseline = "middle";
      c.textAlign = "center";
      c.font = `900 50px ${SANS}`;
      c.fillText(String(i + 1), 46, 46);
      c.textAlign = "left";
      c.font = `700 52px ${SANS}`;
      c.fillText(s, 116, 45);
    }, x, y - fh / 2 - 0.056, { z, thick: 0.001, ei, side: dark });
  });
  // Drehort: großes Foto der Rocky Mountains (Maroon Bells, Colorado)
  const lw = 0.79;
  const lh = lw / 0.7803;
  const lx = W / 2 - 0.075 - lw / 2;
  photo(ctx, g, "location", lw, lh, lx, H - 0.14 - lh / 2, { z: z + 0.002, tone: "#8a7a4a", border: 0.016, rot: -0.015, ei });
  card(g, lw + 0.03, 0.42, 900, (c, w, h) => {
    c.fillStyle = TERRA;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ffffff";
    c.font = `800 40px ${SANS}`;
    c.fillText(t("DREHORT", "LOCATION"), 34, 74);
    c.font = `900 112px ${SANS}`;
    c.fillText("Rocky", 30, 180);
    c.fillText("Mountains", 30, 286, w - 60);
    c.font = `600 34px ${SANS}`;
    c.fillText("Maroon Bells, Colorado", 34, 344, w - 60);
  }, lx, H - 0.14 - lh - 0.275, { z, thick: 0.004, ei, side: TERRA });
  return bake(g);
}

// ---------------------------------------------------------------------------
// F – Ideen-Generator: vier Schritte, eine Lampe aus einem alten Wasserkocher
// ---------------------------------------------------------------------------

export const IDEA_WALL = { w: 4.5, h: 2.2 };

export function ideaGenerator(ctx: RoomCtx, t: T, frame: THREE.Material) {
  const { w: W, h: H } = IDEA_WALL;
  const g = group();
  B(g, W + 0.08, H + 0.08, 0.04, frame, 0, -0.04, 0.02);
  B(g, W, H, 0.006, mat("#fff8ec", { surf: "paper" }), 0, 0, 0.043);
  const z = 0.047;
  card(g, W - 0.16, 0.31, 560, (c, w, h) => {
    c.fillStyle = "#fff8ec";
    c.fillRect(0, 0, w, h);
    c.textBaseline = "middle";
    c.font = `900 158px ${SANS}`;
    let x = 4;
    // jeder Teil in der Farbe seines Schritts
    for (const [s, col] of [[t("Ideen", "Idea"), "#4c6577"], [t("-", " "), "#1c120c"], [t("Gene", "gene"), "#a6563c"], [t("ra", "ra"), "#647d69"], [t("tor", "tor"), "#b98639"]]) {
      c.fillStyle = col;
      c.fillText(s, x, h / 2 + 6);
      x += c.measureText(s).width;
    }
    c.fillStyle = "rgba(28,18,12,0.72)";
    const sub = t("So wird aus einem alten Wasserkocher eine Lampe. Und was machst du?", "How an old kettle becomes a lamp. What will you make?");
    textBlock(c, sub, x + 70, h / 2 - 18, w - x - 90, 58, `600 48px ${SANS}`, "rgba(28,18,12,0.78)");
  }, 0, H - 0.2, { z, thick: 0.001, side: "#fff8ec" });
  const steps: { title: string; color: string; qs: string[] }[] = [
    { title: t("Was fehlt uns im Alltag?", "What’s missing in everyday life?"), color: "#4c6577", qs: [t("Was wünschst du dir jeden Tag?", "What do you wish for every day?"), t("Wem geht es auch so?", "Who else feels the same?")] },
    { title: t("Zerlegen und neu denken", "Take apart, think anew"), color: "#a6563c", qs: [t("Aus welchen Teilen besteht das Ding?", "Which parts is the thing made of?"), t("Was lässt sich neu kombinieren?", "What can be combined in a new way?")] },
    { title: t("Prototyp und Preis", "Prototype and price"), color: "#647d69", qs: [t("Wie sieht die erste Version aus?", "What does the first version look like?"), t("Für wen ist sie gedacht?", "Who is it for?"), t("Was darf sie kosten?", "What may it cost?")] },
    { title: t("Der erste Verkauf", "The first sale"), color: "#b98639", qs: [t("Welche Geschichte erzählst du?", "Which story do you tell?"), t("Warum gerade dein Produkt?", "Why your product?"), t("Was sagst du, wenn jemand zweifelt?", "What do you say to a doubter?")] },
  ];
  const cw = 1.03;
  const gap = (W - 0.16 - cw * 4) / 3;
  const th = 0.72;
  steps.forEach((s, i) => {
    const x = -W / 2 + 0.08 + cw / 2 + i * (cw + gap);
    const top = H - 0.39;
    photo(ctx, g, `idea-${i + 1}`, cw, cw, x, top - cw / 2, { z: z + 0.002, tone: s.color });
    card(g, cw, th, 900, (c, w, h) => {
      c.fillStyle = s.color;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#ffffff";
      c.font = `900 210px ${SANS}`;
      c.globalAlpha = 0.28;
      c.textAlign = "right";
      c.fillText(String(i + 1), w - 26, h - 30);
      c.globalAlpha = 1;
      c.textAlign = "left";
      c.font = `900 88px ${SANS}`;
      let y = 112;
      for (const l of wrapLines(c, s.title, w - 80)) {
        c.fillText(l, 44, y);
        y += 92;
      }
      y += 18;
      for (const q of s.qs) {
        c.font = `700 54px ${SANS}`;
        const ls = wrapLines(c, q, w - 124);
        pill(c, 46, y - 34, 24, 24, "#f3d9a4");
        c.fillStyle = "#ffffff";
        for (const l of ls) {
          c.fillText(l, 94, y - 3);
          y += 61;
        }
        y += 18;
      }
    }, x, top - cw - th / 2 + 0.001, { z: z + 0.002, thick: 0.004, side: s.color });
    // Pfeil zum nächsten Schritt
    if (i < 3) {
      const a = G.custom("idea-arrow", () => {
        const sh = new THREE.Shape([[-0.085, 0.05], [0.0, 0.05], [0.0, 0.11], [0.105, 0], [0.0, -0.11], [0.0, -0.05], [-0.085, -0.05]].map(([px, py]) => new THREE.Vector2(px, py)));
        return new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
      });
      M(a, mat("#f3d9a4", { surf: "plastic" }), [x + cw / 2 + gap / 2, top - cw * 0.5, z + 0.012], undefined, g);
    }
  });
  return bake(g);
}

// ---------------------------------------------------------------------------
// F – Vom Buchdruck zum 3D-Druck: eine Erfindung im Lauf der Zeit
// ---------------------------------------------------------------------------

export const PRINTER_WALL = { step: 0.705, n: 7 };

export function printerTimeline(ctx: RoomCtx, t: T) {
  const g = group();
  const cw = 0.655;
  const ch = 1.1;
  const items: { n: string; a: number; year: string; title: string; text: string; by: string; color: string; tone: string; dark?: boolean }[] = [
    { n: "1450", a: 0.94, year: t("um 1450", "c. 1450"), title: t("Druckerpresse", "Printing press"), text: t("Gutenberg setzt Seiten aus beweglichen Lettern.", "Gutenberg sets pages from movable type."), by: "Foto: dronepicr, CC BY 2.0", color: "#3f5f6e", tone: "#1c5a70" },
    { n: "1814", a: 1.335, year: "1814", title: t("Dampfdruck", "Steam press"), text: t("Dampf treibt die Walzen: 1.100 Zeitungsbogen in der Stunde.", "Steam drives the cylinders: 1,100 newspaper sheets an hour."), by: t("Schnellpresse von Koenig & Bauer", "Koenig & Bauer press"), color: "#a6563c", tone: "#d8d8d8" },
    { n: "1914", a: 0.94, year: t("ab 1914", "from 1914"), title: t("Automat", "Automatic press"), text: t("Der Heidelberger Tiegel legt das Papier mit Greifarmen selbst ein.", "The Heidelberg platen feeds the paper with its own gripper arms."), by: "Foto: Clemens Pfeiffer, Wien", color: "#4b4a57", tone: "#3a3c40" },
    { n: "1980", a: 1.5, year: "1980", title: t("Nadeldrucker", "Dot matrix"), text: t("Neun Nadeln bringen das Drucken an den Heimcomputer.", "Nine pins bring printing to the home computer."), by: "Foto: DTIHCG, CC0", color: "#d9b98c", tone: "#b8b09a", dark: true },
    { n: "1984", a: 0.94, year: t("ab 1984", "from 1984"), title: t("Laserdrucker", "Laser printer"), text: t("Licht zeichnet die Seite. Das Büro druckt leise und schnell.", "Light draws the page. Offices print quietly and fast."), by: "Foto: Norsk Teknisk Museum, CC BY-SA 4.0", color: "#4c6577", tone: "#d0d2d2" },
    { n: "2011", a: 0.94, year: "2011", title: t("3D-Drucker", "3D printer"), text: t("Aus Papier wird Kunststoff: Schicht für Schicht entsteht ein Ding.", "Paper gives way to plastic: objects grow layer by layer."), by: "Foto: Guy Sie, CC BY-SA 2.0", color: "#647d69", tone: "#8a9a6a" },
    { n: "now", a: 0.94, year: t("heute", "today"), title: t("Raketenteile", "Rocket parts"), text: t("Die NASA zündet Triebwerke mit Teilen aus dem 3D-Drucker.", "NASA fires engines with parts from a 3D printer."), by: "Foto: NASA/MSFC/David Olive", color: "#b4583a", tone: "#5a3a20" },
  ];
  const last = (items.length - 1) * PRINTER_WALL.step;
  // Zeitschiene hinter den Karten
  B(g, last + cw + 0.16, 0.05, 0.02, mat("#1c120c"), last / 2, 1.135, 0.01);
  items.forEach((it, i) => {
    const x = i * PRINTER_WALL.step;
    const fg = it.dark ? "#2a1a08" : "#ffffff";
    const ph = 0.615;
    card(g, cw, ch, 1000, (c, w, h) => {
      c.fillStyle = it.color;
      c.fillRect(0, 0, w, h);
      // Bildfeld
      c.fillStyle = "#fffaf2";
      c.fillRect(25, 25, w - 50, ph * 1000 + 30);
      const y0 = ph * 1000 + 70;
      c.fillStyle = fg;
      fit(c, it.year, 900, 118, SANS, w - 70);
      c.fillText(it.year, 34, y0 + 92);
      fit(c, it.title, 800, 56, SANS, w - 70);
      c.fillText(it.title, 36, y0 + 160);
      textBlock(c, it.text, 36, y0 + 216, w - 66, 45, `600 39px ${SANS}`, fg);
      c.globalAlpha = 0.8;
      fit(c, it.by, 500, 19, SANS, w - 70);
      c.fillText(it.by, 36, h - 22);
      c.globalAlpha = 1;
    }, x, ch / 2, { z: 0.018, thick: 0.02, side: it.color, dim: 0.74 });
    const pw = it.a > 1 ? cw - 0.075 : ph * it.a;
    photo(ctx, g, `print-${it.n}`, pw, pw / it.a, x, ch - 0.04 - ph / 2, { z: 0.0388, tone: it.tone, dim: 0.74 });
  });
  card(g, 3.3, 0.24, 620, (c, w, h) => {
    c.fillStyle = "#f1e4cb";
    c.fillRect(0, 0, w, h);
    c.fillStyle = INK;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const s = t("Vom Buchdruck zum 3D-Druck", "From letterpress to 3D printing");
    fit(c, s, 900, 124, SANS, w - 80);
    c.fillText(s, w / 2, h / 2 + 6);
  }, last / 2, 1.33, { z: 0.004, thick: 0.02, side: "#f1e4cb", dim: 0.74 });
  return bake(g);
}

// ---------------------------------------------------------------------------
// F – Skizzen: moderne Formen der Architektur, mit Bleistift
// ---------------------------------------------------------------------------

export const SKETCH_WALL = { w: 1.94, h: 2.06 };

export function sketchWall(ctx: RoomCtx, t: T, frame: THREE.Material) {
  const { w: W, h: H } = SKETCH_WALL;
  const g = group();
  B(g, W + 0.05, H + 0.05, 0.025, frame, 0, -0.025, 0.0125);
  B(g, W, H, 0.006, mat("#c89a66", { surf: "wood" }), 0, 0, 0.028);
  const z = 0.032;
  const sheets: { n: number; w: number; a: number; x: number; y: number; r: number; name: string; idea: string }[] = [
    { n: 2, w: 1.08, a: 1.6484, x: -0.37, y: 1.548, r: -0.008, name: t("Schalenpavillon", "Shell pavilion"), idea: t("dünn wie eine Eierschale", "thin as an eggshell") },
    { n: 1, w: 0.51, a: 0.7895, x: 0.6, y: 1.553, r: 0.012, name: t("Drehturm", "Twisting tower"), idea: t("bremst den Wind", "tames the wind") },
    { n: 3, w: 0.78, a: 1.4218, x: -0.5, y: 0.856, r: 0.01, name: t("Terrassenhaus", "Terrace tower"), idea: t("jede Etage ein Garten", "a garden on every floor") },
    { n: 6, w: 0.86, a: 1.5974, x: 0.46, y: 0.862, r: -0.009, name: t("Schleifenhaus", "Loop house"), idea: t("ein Rundweg ohne Ende", "an endless walk") },
    { n: 4, w: 0.86, a: 2.259, x: -0.48, y: 0.3, r: -0.007, name: t("Baumdach", "Tree canopy"), idea: t("sammelt Regen und Sonne", "collects rain and sun") },
    { n: 5, w: 0.88, a: 2.381, x: 0.465, y: 0.306, r: 0.009, name: t("Kristallhalle", "Crystal hall"), idea: t("gefaltet wie Papier", "folded like paper") },
  ];
  sheets.forEach((s, i) => {
    const ih = s.w / s.a;
    const sh = group(g, [s.x, s.y, z + i * 0.0012]);
    sh.rotation.z = s.r;
    M(G.box(s.w + 0.024, ih + 0.076, 0.002), mat("#d6d3cc", { surf: "paper" }), [0, -0.024, 0.001], undefined, sh);
    M(G.plane(s.w, ih), imageMat(photoTexture(url(`arch-${s.n}`), "#e4e1da", ctx.invalidate), 0, 0.8), [0, 0, 0.0026], undefined, sh, { noShadow: true });
    M(G.plane(s.w, 0.05), imageMat(canvasTex(Math.round(s.w * 1500), 75, (c, w, h) => {
      c.fillStyle = "#faf7f0";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#2e2e36";
      c.textBaseline = "middle";
      const line = `${s.name}: ${s.idea}`;
      fit(c, line, 700, 56, HAND, w - 30);
      c.fillText(line, 14, h / 2);
    }, { wrap: false }), 0, 0.8), [0, -ih / 2 - 0.027, 0.0026], undefined, sh, { noShadow: true });
    M(G.sph(0.011, 14, 10), mat(i % 2 ? "#a6563c" : "#4c6577", { surf: "plastic" }), [0, ih / 2 - 0.004, 0.009], undefined, sh);
  });
  card(g, W - 0.06, 0.135, 900, (c, w, h) => {
    c.fillStyle = "#f1e4cb";
    c.fillRect(0, 0, w, h);
    c.fillStyle = INK;
    c.textBaseline = "middle";
    c.font = `900 92px ${SANS}`;
    c.fillText(t("Skizzen", "Sketches"), 34, h / 2 + 4);
    const x = 34 + c.measureText(t("Skizzen", "Sketches")).width + 40;
    c.font = `700 60px ${SANS}`;
    c.fillText(t("Moderne Formen der Architektur", "Modern forms in architecture"), x, h / 2 + 6, w - x - 30);
  }, 0, H - 0.092, { z, thick: 0.002, side: "#f1e4cb", dim: 0.8 });
  return bake(g);
}
