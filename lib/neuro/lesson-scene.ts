import { addSomaPath, drawGlow, drawGrain, drawSpines, fillTreeFast, makeSoma, strokeSlice, type Soma } from "./draw";
import { TAU, clamp, hash, hexToRgb, lerp, mixRgb, mulberry32, rgba, smooth, smoother, type RGB } from "./math";
import type { SceneFactory } from "./scene";
import { bezierPolyline, growTree, makeBranch, pointAt, type Branch, type Tree } from "./tree";

/**
 * LESSON SCROLL – Szene 2: "Die Stunde".
 *
 * Eine Tuschezeichnung auf dem Papierton der Seite (#EFE0CC, im Stil der
 * Neuronentafeln von Ramón y Cajal). Sie erzählt eine ganze Lenguini-Stunde
 * als Veränderung EINES Netzes – vier Sprachen, ein Gehirn:
 *
 *   Start      lose Neuronen stehen sich gegenüber, nichts ist verbunden
 *   A          Feynman-Technik: frei assoziieren (schriftlich + bildlich), dann
 *              auf drei Ebenen erklären (Kleinkind / junger Erwachsener / Professor)
 *   B          Projektphase: Lebenswelt → Gefühle → Amygdala verstärkt die
 *              Verbindung zum Hippocampus, das Erarbeitete bleibt hängen
 *   C          Active Recall: eine Schar Projektwörter, ein Algorithmus sortiert –
 *              nur Schwieriges kommt wieder und baut die Spur Hippocampus →
 *              präfrontaler Cortex aus (Vergessenskurve)
 *   Finale     aus dem wirren Netz ist ein Netzwerk geworden
 *
 * Schematisch, keine Messung (Label in der Bühne). Das Papier läuft oben und
 * unten in flaches #EFE0CC aus, damit die Nachbarsektionen ohne Kante anschließen.
 *
 * Aufbau: Die Welt wird einmal je Ausrichtung (quer/hochkant) aus einer Spec
 * gebaut. Eine Kamera (Mitte + Maßstab) fährt zwischen den Phasen; Text,
 * Karten und Wörter liegen in Bildschirmkoordinaten über der Welt.
 */

// ---------------------------------------------------------------------------
// Farben, Sprachen, Inhalte
// ---------------------------------------------------------------------------

const INK = hexToRgb("#2A1A12");
const INK_SOFT = hexToRgb("#5A3A28");
const ORANGE = hexToRgb("#F26A21");
const ORANGE_DEEP = hexToRgb("#D4521A");
const AMBER = hexToRgb("#FFD2A0");
const EMO = hexToRgb("#D92F16");
const PAPER = hexToRgb("#EFE0CC");
const PAPER_HI = hexToRgb("#F9F0E3");
const HC_TINT = hexToRgb("#F0A35E");
const PFC_TINT = hexToRgb("#5F7E9C");

const MONO = '600 10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const SERIF = 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif';

const LANGS = [
  { code: "DE", halo: hexToRgb("#D22130"), flag: ["#111111", "#D22130", "#FFCE00"] },
  { code: "EN", halo: hexToRgb("#315DAA"), flag: ["#012169", "#315DAA", "#C8102E"] },
  { code: "ES", halo: hexToRgb("#E0A800"), flag: ["#AA151B", "#F1BF00", "#AA151B"] },
  { code: "FR", halo: hexToRgb("#0055A4"), flag: ["#0055A4", "#F7F3EA", "#F26A21"] },
] as const;

type SketchKind = "clock" | "bubble" | "wave" | "equal" | "cross" | "bus" | "eye" | "book" | "flag" | "tower" | "pillars" | "star";

interface ClusterContent {
  topic: string;
  assoc: Array<{ word: string; sketch: SketchKind }>;
  /** Kleinkind, junger Erwachsener, Professor – jeweils in der Sprache des Clusters. */
  aud: [string, string, string];
  icon: SketchKind;
}

const CONTENT: ClusterContent[] = [
  {
    topic: "Sprachwandel",
    assoc: [
      { word: "Jugendsprache", sketch: "bubble" },
      { word: "Dialekt", sketch: "wave" },
      { word: "Zeitreise", sketch: "clock" },
    ],
    aud: ["Kleinkind", "junger Erwachsener", "Professor"],
    icon: "clock",
  },
  {
    topic: "Civil Rights",
    assoc: [
      { word: "equality", sketch: "equal" },
      { word: "boycott", sketch: "cross" },
      { word: "Rosa Parks", sketch: "bus" },
    ],
    aud: ["toddler", "young adult", "professor"],
    icon: "bubble",
  },
  {
    topic: "Pasado",
    assoc: [
      { word: "recuerdo", sketch: "star" },
      { word: "ayer", sketch: "clock" },
      { word: "testigo", sketch: "eye" },
    ],
    aud: ["niño", "joven adulto", "catedrático"],
    icon: "book",
  },
  {
    topic: "Révolution",
    assoc: [
      { word: "liberté", sketch: "flag" },
      { word: "1789", sketch: "star" },
      { word: "Bastille", sketch: "tower" },
    ],
    aud: ["tout-petit", "jeune adulte", "professeur"],
    icon: "pillars",
  },
];

/**
 * Hochformat, wenig Höhe: Wörter, die das kleinere Wortfeld weglässt (Stufe 1 und 2; jede Sprache
 * und jede Runde bleibt vertreten).
 */
const CHIP_DROP: Array<Set<string>> = [
  new Set(),
  new Set(["Mundart", "protest", "lettre", "indefinido"]),
  new Set(["Mundart", "protest", "lettre", "indefinido", "Neologismus", "imperfecto", "noblesse"]),
];

/** Mindesthöhe des Kerns (Hippocampus ↔ präfrontaler Cortex) unter Kurve und Wortfeld, Hochformat. */
const CORE_MIN = 96;

/** Hochformat: Mittelpunkt der Schrittanzeige – direkt unter der fixierten Navigationsleiste. */
const STEPPER_Y = 110;

/** lv = Runde, in der das Wort sitzt (0 = schon beim ersten Abruf, 3 = erst beim vierten). */
interface WordSpec {
  w: string;
  lang: number;
  lv: 0 | 1 | 2 | 3;
  core: boolean;
}

const WORDS: WordSpec[] = [
  { w: "Mundart", lang: 0, lv: 0, core: true },
  { w: "Neologismus", lang: 0, lv: 1, core: true },
  { w: "Zukunftsvision", lang: 0, lv: 2, core: true },
  { w: "Bedeutungswandel", lang: 0, lv: 3, core: true },
  { w: "Jahrhundert", lang: 0, lv: 0, core: false },
  { w: "Zeitreise", lang: 0, lv: 0, core: false },
  { w: "equality", lang: 1, lv: 0, core: true },
  { w: "protest", lang: 1, lv: 0, core: true },
  { w: "boycott", lang: 1, lv: 1, core: true },
  { w: "segregation", lang: 1, lv: 2, core: true },
  { w: "rights", lang: 1, lv: 0, core: false },
  { w: "dignity", lang: 1, lv: 1, core: false },
  { w: "ayer", lang: 2, lv: 0, core: true },
  { w: "imperfecto", lang: 2, lv: 1, core: true },
  { w: "indefinido", lang: 2, lv: 1, core: true },
  { w: "pluscuamperfecto", lang: 2, lv: 3, core: true },
  { w: "recuerdo", lang: 2, lv: 0, core: false },
  { w: "suceso", lang: 2, lv: 1, core: false },
  { w: "liberté", lang: 3, lv: 0, core: true },
  { w: "lettre", lang: 3, lv: 0, core: true },
  { w: "noblesse", lang: 3, lv: 1, core: true },
  { w: "égalité", lang: 3, lv: 2, core: true },
  { w: "musée", lang: 3, lv: 0, core: false },
  { w: "tiers état", lang: 3, lv: 2, core: false },
];

export interface LessonLabels {
  stepStart: string;
  stepA: string;
  stepB: string;
  stepC: string;
  hippocampus: string;
  hippocampusSub: string;
  amygdala: string;
  amygdalaSub: string;
  prefrontal: string;
  prefrontalSub: string;
  /** Vier Projekte in der Reihenfolge DE, EN, ES, FR: Thema plus die Aufgabenstellung im vollen Wortlaut. */
  projects: Array<{ title: string; task: string }>;
  projectTag: string;
  open: string;
  known: string;
  graphTitle: string;
  graphY: string;
  graphX: string;
  graphRecall: string;
  graphBase: string;
}

// ---------------------------------------------------------------------------
// Zeitplan (Fortschritt p)
// ---------------------------------------------------------------------------

/** Dauer eines Impulses auf einer Verbindung. */
const PD = 0.05;
/** Abrufrunden von Phase C – die Abstände wachsen (gestaffelte Wiederholung). */
const ROUNDS = [0.705, 0.762, 0.828, 0.895];
const T_LEARN = 0.672;
const TAU_DECAY = [0.03, 0.09, 0.2, 0.8, 6];
const EMO_PULSES = [0.5, 0.52];
const BOND_PULSES = [0.565, 0.59];

const STEPS = [0, 0.12, 0.375, 0.6];

// ---------------------------------------------------------------------------
// Spec (Lage aller Elemente) – quer und hochkant
// ---------------------------------------------------------------------------

type Pt = [number, number];
type Rect = [number, number, number, number];

interface Blob {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
}

interface Call {
  /** Weltpunkt, auf den die Linie zeigt. */
  x: number;
  y: number;
  /** Labelversatz in Bildschirmpixeln. */
  dx: number;
  dy: number;
}

interface Spec {
  clusters: Pt[];
  hub: Pt;
  assoc: Pt[];
  /** Labelversatz (Bildschirmpixel) je Assoziation. */
  assocLabel: Pt[];
  aud: Pt[];
  /** Mitte der Oberkante der Projektkarte, relativ zum Clustermittelpunkt. */
  card: Pt;
  hc: Pt[];
  hcBean: [Pt, Pt, Pt, Pt];
  hcRad: number;
  amy: Pt;
  amyBlob: Blob;
  relay: Pt;
  pfc: Pt[];
  pfcBlob: Blob;
  fillers: Pt[];
  chips: Pt;
  calls: { hc: Call; amy: Call; pfc: Call };
  fit: { wide: Rect; rowL: Rect; bond: Rect; core: Rect; poster: Rect };
}

const LAND: Spec = {
  clusters: [
    [250, 250],
    [620, 250],
    [990, 250],
    [1360, 250],
  ],
  hub: [0, 10],
  assoc: [
    [-120, -66],
    [112, -72],
    [100, 84],
  ],
  assocLabel: [
    [0, -30],
    [0, -30],
    [0, 31],
  ],
  aud: [
    [-86, 152],
    [0, 172],
    [86, 152],
  ],
  card: [0, 142],
  hc: [
    [520, 700],
    [690, 648],
  ],
  hcBean: [
    [470, 745],
    [520, 635],
    [690, 595],
    [775, 675],
  ],
  hcRad: 54,
  amy: [775, 795],
  amyBlob: { x: 775, y: 795, rx: 66, ry: 46, rot: -0.35 },
  relay: [915, 690],
  pfc: [
    [1085, 615],
    [1245, 690],
    [1325, 565],
  ],
  pfcBlob: { x: 1210, y: 640, rx: 215, ry: 125, rot: -0.08 },
  fillers: [
    [90, 600],
    [315, 565],
    [340, 810],
    [880, 520],
    [1030, 800],
    [1480, 575],
    [1470, 790],
    [1150, 470],
    // Randzellen: füllen die Bühne zu Beginn bis an die Ränder und hängen am Ende am Netz
    [-390, 290],
    [-210, 480],
    [-430, 660],
    [-110, 800],
    [1700, 260],
    [1880, 450],
    [1720, 650],
    [1960, 780],
  ],
  chips: [790, 478],
  calls: {
    hc: { x: 470, y: 705, dx: -88, dy: -6 },
    amy: { x: 775, y: 838, dx: 70, dy: 46 },
    pfc: { x: 1300, y: 740, dx: 40, dy: 36 },
  },
  fit: {
    wide: [60, 110, 1540, 880],
    rowL: [60, 120, 1540, 505],
    bond: [420, 560, 1000, 890],
    core: [420, 400, 1480, 890],
    poster: [120, 120, 1480, 850],
  },
};

const PORT: Spec = {
  // Zwei Cluster-Reihen mit viel Luft dazwischen: unter jedem Cluster sitzt in Phase B
  // eine Karte mit der vollen Aufgabenstellung und darf die nächste Reihe nicht berühren.
  clusters: [
    [250, 250],
    [750, 250],
    [250, 850],
    [750, 850],
  ],
  hub: [0, 9],
  assoc: [
    [-108, -60],
    [100, -65],
    [90, 76],
  ],
  assocLabel: [
    [-6, -26],
    [6, -26],
    [0, 28],
  ],
  aud: [
    [-77, 137],
    [0, 155],
    [77, 137],
  ],
  card: [0, 120],
  hc: [
    [200, 1270],
    [360, 1225],
  ],
  hcBean: [
    [150, 1305],
    [210, 1205],
    [350, 1175],
    [430, 1245],
  ],
  hcRad: 48,
  amy: [425, 1360],
  amyBlob: { x: 425, y: 1360, rx: 60, ry: 42, rot: -0.3 },
  relay: [560, 1265],
  pfc: [
    [690, 1205],
    [820, 1270],
    [900, 1155],
  ],
  pfcBlob: { x: 800, y: 1220, rx: 190, ry: 115, rot: -0.1 },
  fillers: [
    [500, 540],
    [100, 540],
    [900, 540],
    [500, 1075],
    [90, 1075],
    [920, 1045],
    [105, 1420],
    [560, 1425],
    [160, -110],
    [840, -90],
    [500, -230],
    [150, 1585],
    [520, 1635],
    [860, 1595],
  ],
  chips: [500, 1135],
  calls: {
    hc: { x: 175, y: 1315, dx: -8, dy: 46 },
    amy: { x: 425, y: 1397, dx: 40, dy: 30 },
    pfc: { x: 880, y: 1335, dx: -4, dy: 34 },
  },
  fit: {
    wide: [40, 100, 960, 1465],
    rowL: [40, 110, 960, 1060],
    bond: [90, 1145, 640, 1465],
    core: [100, 1125, 960, 1415],
    poster: [40, 100, 960, 1465],
  },
};

// ---------------------------------------------------------------------------
// Welt
// ---------------------------------------------------------------------------

type Role = "hub" | "assoc" | "hc" | "amy" | "relay" | "pfc" | "filler";
type LinkKind = "assoc" | "aud" | "proj" | "bond" | "path" | "cross" | "fill";

interface InkNeuron {
  soma: Soma;
  tree: Tree;
  x: number;
  y: number;
  reach: number;
  role: Role;
  lang: number;
  /** Zeitpunkte, an denen die Zelle "feuert" (Impuls kommt an / geht ab). */
  events: number[];
  order: number;
}

interface Link {
  br: Branch;
  kind: LinkKind;
  lang: number;
  from: number;
  to: number;
  g0: number;
  g1: number;
  w: number;
  pulses: number[];
  /** Gefühls-Impulse (warm) – laufen auf Projektverbindungen zum Hippocampus. */
  emo: number[];
  inc: number;
  bbox: Rect;
}

interface AudNode {
  x: number;
  y: number;
  r: number;
  kind: 0 | 1 | 2;
  appear: number;
}

interface Ghost {
  a: number;
  b: number;
}

interface World {
  spec: Spec;
  neurons: InkNeuron[];
  links: Link[];
  aud: AudNode[][];
  hubs: number[];
  ghosts: Ghost[];
  regions: { hc: Float32Array; amy: Float32Array; pfc: Float32Array };
  pathLinks: Link[];
}

function makeLink(ax: number, ay: number, bx: number, by: number, bulge: number, seed: number, w: number): Branch {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  const pts = bezierPolyline(
    [ax, ay],
    [ax + dx * 0.33 + nx * bulge * d, ay + dy * 0.33 + ny * bulge * d],
    [ax + dx * 0.66 + nx * bulge * d * 0.55, ay + dy * 0.66 + ny * bulge * d * 0.55],
    [bx, by],
    3,
    { amp: 2.4, freq: 2.3, phase: seed },
  );
  return makeBranch(pts.xs, pts.ys, w, w * 0.75);
}

function bboxOf(br: Branch): Rect {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < br.xs.length; i++) {
    x0 = Math.min(x0, br.xs[i]);
    y0 = Math.min(y0, br.ys[i]);
    x1 = Math.max(x1, br.xs[i]);
    y1 = Math.max(y1, br.ys[i]);
  }
  return [x0, y0, x1, y1];
}

function makeInkNeuron(
  role: Role,
  lang: number,
  order: number,
  seed: number,
  x: number,
  y: number,
  r: number,
  rootCount: number,
  len: number,
  depth: number,
  stretch: number,
  rot: number,
): InkNeuron {
  const rng = mulberry32(seed);
  const a0 = rng() * TAU;
  const angles: number[] = [];
  for (let i = 0; i < rootCount; i++) angles.push(a0 + (i / rootCount) * TAU + (rng() - 0.5) * 0.5);
  const soma = makeSoma(seed * 3 + 1, x, y, r, { lobes: angles, stretch, rot });
  const tree = growTree({
    seed: seed * 5 + 2,
    roots: angles.map((a) => ({
      x: x + Math.cos(a) * r * 1.1,
      y: y + Math.sin(a) * r * 1.1,
      angle: a,
      len: len * (0.8 + rng() * 0.4),
      w: Math.max(2.1, r * 0.17),
    })),
    maxDepth: depth,
    lenDecay: 0.76,
    curl: 0.55,
    step: 7,
    smoothIterations: 1,
    spineSpacing: 24,
    spineMinDepth: 2,
    avoid: 16,
    lateral: 0.4,
    minLen: 14,
  });
  let reach = r;
  for (const br of tree.branches) {
    for (let i = 0; i < br.xs.length; i += 3) reach = Math.max(reach, Math.hypot(br.xs[i] - x, br.ys[i] - y));
  }
  return { soma, tree, x, y, reach: reach + 6, role, lang, events: [], order };
}

function blobPoints(b: Blob, seed: number, wob: number): Float32Array {
  const N = 64;
  const out = new Float32Array(N * 2);
  const rng = mulberry32(seed);
  const p1 = rng() * TAU;
  const p2 = rng() * TAU;
  const cr = Math.cos(b.rot);
  const sr = Math.sin(b.rot);
  for (let i = 0; i < N; i++) {
    const th = (i / N) * TAU;
    const k = 1 + wob * Math.sin(2 * th + p1) + wob * 0.6 * Math.sin(3 * th + p2);
    const u = Math.cos(th) * b.rx * k;
    const v = Math.sin(th) * b.ry * k;
    out[i * 2] = b.x + u * cr - v * sr;
    out[i * 2 + 1] = b.y + u * sr + v * cr;
  }
  return out;
}

/** Gebogene Wurst (Hippocampus-Schema) entlang einer Bézierkurve. */
function beanPoints(c: [Pt, Pt, Pt, Pt], rad: number): Float32Array {
  const N = 40;
  const xs: number[] = [];
  const ys: number[] = [];
  const nx: number[] = [];
  const ny: number[] = [];
  const rs: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const mt = 1 - t;
    const a = mt * mt * mt;
    const b = 3 * mt * mt * t;
    const cc = 3 * mt * t * t;
    const d = t * t * t;
    const x = a * c[0][0] + b * c[1][0] + cc * c[2][0] + d * c[3][0];
    const y = a * c[0][1] + b * c[1][1] + cc * c[2][1] + d * c[3][1];
    const dx = 3 * mt * mt * (c[1][0] - c[0][0]) + 6 * mt * t * (c[2][0] - c[1][0]) + 3 * t * t * (c[3][0] - c[2][0]);
    const dy = 3 * mt * mt * (c[1][1] - c[0][1]) + 6 * mt * t * (c[2][1] - c[1][1]) + 3 * t * t * (c[3][1] - c[2][1]);
    const l = Math.hypot(dx, dy) || 1;
    xs.push(x);
    ys.push(y);
    nx.push(-dy / l);
    ny.push(dx / l);
    rs.push(rad * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05))));
  }
  const out = new Float32Array((N + 1) * 4);
  for (let i = 0; i <= N; i++) {
    out[i * 2] = xs[i] + nx[i] * rs[i];
    out[i * 2 + 1] = ys[i] + ny[i] * rs[i];
    const j = (N + 1) * 2 + (N - i) * 2;
    out[j] = xs[i] - nx[i] * rs[i];
    out[j + 1] = ys[i] - ny[i] * rs[i];
  }
  return out;
}

const worlds = new Map<boolean, World>();

function getWorld(portrait: boolean): World {
  const hit = worlds.get(portrait);
  if (hit) return hit;
  const w = buildWorld(portrait ? PORT : LAND);
  worlds.set(portrait, w);
  return w;
}

function buildWorld(spec: Spec): World {
  const neurons: InkNeuron[] = [];
  const links: Link[] = [];
  const hubs: number[] = [];
  const assocIdx: number[][] = [];
  const audNodes: AudNode[][] = [];
  let ord = 0;

  // --- Neuronen ---
  spec.clusters.forEach((c, ci) => {
    hubs.push(neurons.length);
    neurons.push(makeInkNeuron("hub", ci, ord++, 900 + ci * 17, c[0] + spec.hub[0], c[1] + spec.hub[1], 27, 5, 62, 4, 0.3, ci * 0.7 - 0.5));
    const ids: number[] = [];
    spec.assoc.forEach((o, j) => {
      ids.push(neurons.length);
      neurons.push(makeInkNeuron("assoc", ci, ord++, 1100 + ci * 31 + j * 7, c[0] + o[0], c[1] + o[1], 17.5, 4, 38, 3, 0.2, ci + j * 1.3));
    });
    assocIdx.push(ids);
  });

  const hcIdx = spec.hc.map((p, i) => {
    neurons.push(makeInkNeuron("hc", -1, ord++, 2000 + i * 13, p[0], p[1], 25, 5, 60, 4, 0.3, 0.3 - i * 0.5));
    return neurons.length - 1;
  });
  neurons.push(makeInkNeuron("amy", -1, ord++, 2100, spec.amy[0], spec.amy[1], 22, 4, 46, 3, 0.2, -0.3));
  const amyIdx = neurons.length - 1;
  neurons.push(makeInkNeuron("relay", -1, ord++, 2200, spec.relay[0], spec.relay[1], 20, 4, 44, 3, 0.2, 0.4));
  const relayIdx = neurons.length - 1;
  const pfcIdx = spec.pfc.map((p, i) => {
    neurons.push(makeInkNeuron("pfc", -1, ord++, 2300 + i * 11, p[0], p[1], 24, 5, 58, 4, 0.25, i * 0.6));
    return neurons.length - 1;
  });
  const fillerIdx = spec.fillers.map((p, i) => {
    neurons.push(makeInkNeuron("filler", -1, ord++, 3000 + i * 19, p[0], p[1], 15 + hash(i * 2.3) * 4, 4, 36, 3, 0.15, hash(i) * TAU));
    return neurons.length - 1;
  });

  // --- Verbindungen ---
  const addLink = (
    kind: LinkKind,
    lang: number,
    from: number,
    to: number,
    br: Branch,
    g0: number,
    g1: number,
    w: number,
    pulses: number[],
    inc: number,
    emo: number[] = [],
  ) => {
    links.push({ br, kind, lang, from, to, g0, g1, w, pulses, emo, inc, bbox: bboxOf(br) });
    for (const t of pulses) {
      if (from >= 0) neurons[from].events.push(t);
      if (to >= 0) neurons[to].events.push(t + PD);
    }
    for (const t of emo) {
      if (to >= 0) neurons[to].events.push(t + PD);
    }
  };

  const bulgesA = [0.12, -0.12, 0.1];

  spec.clusters.forEach((c, ci) => {
    const hub = neurons[hubs[ci]];
    // A1: freie Assoziation
    assocIdx[ci].forEach((ai, j) => {
      const a = neurons[ai];
      const g0 = 0.125 + ci * 0.01 + j * 0.02;
      const g1 = g0 + 0.05;
      addLink("assoc", ci, hubs[ci], ai, makeLink(hub.x, hub.y, a.x, a.y, bulgesA[j], ci * 3 + j, 1.5), g0, g1, 1.5, [g1 - 0.004], 0.5);
    });
    // A2: Erklären auf drei Ebenen
    const nodes: AudNode[] = [];
    spec.aud.forEach((o, j) => {
      const nx = c[0] + o[0];
      const ny = c[1] + o[1];
      const r = 15 + j * 2;
      const g0 = 0.235 + ci * 0.007 + j * 0.026;
      const g1 = g0 + 0.04;
      // endet am Rand des Knotens
      const ang = Math.atan2(ny - hub.y, nx - hub.x);
      const ex = nx - Math.cos(ang) * r;
      const ey = ny - Math.sin(ang) * r;
      addLink("aud", ci, hubs[ci], -1, makeLink(hub.x, hub.y, ex, ey, j === 1 ? 0 : j === 0 ? 0.06 : -0.06, ci + j * 2.1, 1.3 + j * 0.3), g0, g1, 1.3 + j * 0.3, [g1 - 0.004], 0.5);
      nodes.push({ x: nx, y: ny, r, kind: j as 0 | 1 | 2, appear: g1 - 0.012 });
    });
    audNodes.push(nodes);

    // B: Projekt → Hippocampus (Wissen) mit Gefühls-Impulsen
    const target = hcIdx[ci < 2 ? 0 : 1];
    const t = neurons[target];
    const bulge = [0.1, 0.07, -0.07, -0.1][ci];
    const g0 = 0.4 + ci * 0.012;
    addLink(
      "proj",
      ci,
      hubs[ci],
      target,
      makeLink(hub.x, hub.y, t.x, t.y, bulge, ci * 1.9, 1.6),
      g0,
      g0 + 0.07,
      1.6,
      [g0 + 0.07],
      0.4,
      EMO_PULSES.map((e) => e + ci * 0.008),
    );
  });

  // Amygdala → Hippocampus: die Verbindung, die Emotionen festhält
  hcIdx.forEach((hi, j) => {
    const a = neurons[amyIdx];
    const h = neurons[hi];
    addLink("bond", -1, amyIdx, hi, makeLink(a.x, a.y, h.x, h.y, j === 0 ? 0.12 : -0.1, 7 + j, 2.2), 0.525, 0.56, 2.2, BOND_PULSES.map((b) => b + j * 0.012), 0.34);
  });

  // C: Spur Hippocampus → präfrontaler Cortex
  const chain = [hcIdx[1], relayIdx, pfcIdx[0], pfcIdx[1]];
  const pathLinks: Link[] = [];
  for (let i = 0; i < 3; i++) {
    const a = neurons[chain[i]];
    const b = neurons[chain[i + 1]];
    addLink("path", -1, chain[i], chain[i + 1], makeLink(a.x, a.y, b.x, b.y, [0.1, -0.12, 0.1][i], 20 + i, 1.8), 0.63 + i * 0.016, 0.655 + i * 0.016, 1.8, ROUNDS.map((q) => q + i * 0.016), 0.27);
    pathLinks.push(links[links.length - 1]);
  }
  {
    const a = neurons[pfcIdx[0]];
    const b = neurons[pfcIdx[2]];
    addLink("path", -1, pfcIdx[0], pfcIdx[2], makeLink(a.x, a.y, b.x, b.y, -0.1, 30, 1.5), 0.668, 0.69, 1.5, ROUNDS.map((q) => q + 0.05), 0.2);
    pathLinks.push(links[links.length - 1]);
  }

  // Finale: die vier Sprachnetze vernetzen sich untereinander
  const crossPairs: Array<[number, number, number]> = [
    [0, 1, -0.2],
    [1, 2, -0.2],
    [2, 3, -0.2],
    [0, 3, -0.38],
  ];
  crossPairs.forEach(([a, b, bulge], i) => {
    const na = neurons[hubs[a]];
    const nb = neurons[hubs[b]];
    const g0 = 0.925 + i * 0.008;
    addLink("cross", -1, hubs[a], hubs[b], makeLink(na.x, na.y, nb.x, nb.y, bulge * (spec.clusters[0][1] === spec.clusters[1][1] ? 1 : 0.6), 40 + i, 1.7), g0, g0 + 0.04, 1.7, [g0 + 0.04], 0.5);
  });

  // Finale: bisher lose Zellen werden an das Netz angeschlossen
  const anchorIdx = [...hubs, ...assocIdx.flat(), ...pfcIdx, ...hcIdx];
  fillerIdx.forEach((fi, i) => {
    const f = neurons[fi];
    let best = anchorIdx[0];
    let bd = Infinity;
    for (const ai of anchorIdx) {
      const d = Math.hypot(neurons[ai].x - f.x, neurons[ai].y - f.y);
      if (d < bd) {
        bd = d;
        best = ai;
      }
    }
    const b = neurons[best];
    const g0 = 0.935 + (i % 4) * 0.007;
    addLink("fill", -1, best, fi, makeLink(b.x, b.y, f.x, f.y, (hash(i * 4.1) - 0.5) * 0.3, 60 + i, 1.2), g0, g0 + 0.04, 1.2, [], 0);
  });

  // Gespenster: lose Zellen suchen, finden aber nichts (nur zu Beginn sichtbar)
  const ghosts: Ghost[] = [];
  const seen = new Set<string>();
  neurons.forEach((n, i) => {
    const near = neurons
      .map((m, j) => ({ j, d: Math.hypot(m.x - n.x, m.y - n.y) }))
      .filter((o) => o.j !== i && o.d < 330)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    for (const o of near) {
      const key = `${Math.min(i, o.j)}-${Math.max(i, o.j)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      ghosts.push({ a: i, b: o.j });
    }
  });

  return {
    spec,
    neurons,
    links,
    aud: audNodes,
    hubs,
    ghosts,
    regions: {
      hc: beanPoints(spec.hcBean, spec.hcRad),
      amy: blobPoints(spec.amyBlob, 11, 0.05),
      pfc: blobPoints(spec.pfcBlob, 12, 0.09),
    },
    pathLinks,
  };
}

// ---------------------------------------------------------------------------
// Verlaufsfunktionen
// ---------------------------------------------------------------------------

/** Erinnerungsstärke eines schwierigen Worts: jeder Abruf frischt auf, danach hält es länger. */
function retention(t: number): number {
  if (t <= T_LEARN) return 1;
  let t0 = T_LEARN;
  for (let k = 0; k < ROUNDS.length; k++) {
    const e = ROUNDS[k];
    if (t < e) return Math.exp(-(t - t0) / TAU_DECAY[k]);
    if (t < e + 0.014) {
      const decayed = Math.exp(-(e - t0) / TAU_DECAY[k]);
      return lerp(decayed, 1, smooth(e, e + 0.014, t));
    }
    t0 = e + 0.014;
  }
  return Math.exp(-(t - t0) / TAU_DECAY[ROUNDS.length]);
}

/** Ohne Wiederholung: eine einzige, steile Kurve. */
function baseline(t: number): number {
  return t <= T_LEARN ? 1 : Math.exp(-(t - T_LEARN) / 0.07);
}

/** Beim Fokus auf die Sprachcluster (A) treten Kern und lose Zellen zurück und kommen mit der Kamera wieder. */
function dimOf(role: Role, p: number): number {
  if (role === "hub" || role === "assoc") return clusterDim(p);
  return 1 - 0.62 * smooth(0.12, 0.2, p) * (1 - smooth(0.44, 0.52, p));
}

/** In Phase C steht der Kern im Fokus: die Sprachcluster oben treten zurück und kommen im Finale wieder. */
function clusterDim(p: number): number {
  return 1 - 0.68 * smooth(0.6, 0.66, p) * (1 - smooth(0.9, 0.95, p));
}

/** Die Zellen stehen von Beginn an im Bild (Bäume schon halb ausgewachsen) und wachsen in den ersten Prozent ganz aus. */
function grow(n: InkNeuron, p: number): number {
  return 0.55 + 0.45 * smoother(0.002 * n.order, 0.002 * n.order + 0.08, p);
}

function reinforce(l: Link, p: number): number {
  let s = 0;
  for (const t of l.pulses) s += l.inc * smooth(t + PD * 0.5, t + PD * 1.2, p);
  return clamp(s);
}

function flashOf(events: number[], p: number): number {
  let m = 0;
  for (const e of events) {
    const f = smooth(e - 0.004, e + 0.008, p) * (1 - smooth(e + 0.012, e + 0.045, p));
    if (f > m) m = f;
  }
  return m;
}

// ---------------------------------------------------------------------------
// Szene
// ---------------------------------------------------------------------------

interface Cam {
  x: number;
  y: number;
  s: number;
}

interface Chip {
  word: WordSpec;
  /** Position relativ zum Mittelpunkt des Wortfelds (Bildschirmpixel). */
  dx: number;
  dy: number;
  width: number;
  order: number;
}

export function createLessonScene(labels: LessonLabels): SceneFactory {
  return (canvas, ctx) => {
    let w = 1;
    let h = 1;
    let dpr = 1;
    let portrait = false;
    let compact = false;
    let W: World = getWorld(false);
    let rect = { x0: 0, y0: 0, x1: 1, y1: 1 };
    let fx = 0;
    let fy = 0;
    let keys: Array<{ p: number; cam: Cam }> = [];
    let chips: Chip[] = [];
    let chipBox = { w: 0, h: 0 };
    let chipAnchor: { x: number; y: number } | null = null;
    let stackC = false;
    /** Hochformat Phase C: Höhe des Diagramms und Oberkante von Diagramm bzw. Wortfeld. */
    let graphH = 40;
    let graphTop = 0;
    let insetBottom = 0;
    /** Querformat auf dem Handy: kaum Höhe, Navigationsleiste und Textblock nehmen den Großteil. */
    let shortLand = false;
    let S = 1;

    const widths = new Map<string, number>();
    const tw = (str: string, font: string): number => {
      const k = font + "|" + str;
      let v = widths.get(k);
      if (v === undefined) {
        ctx.font = font;
        v = ctx.measureText(str).width;
        widths.set(k, v);
      }
      return v;
    };

    // -----------------------------------------------------------------------
    // Kamera
    // -----------------------------------------------------------------------

    interface Box {
      x0: number;
      y0: number;
      x1: number;
      y1: number;
    }

    /** Kamera, die die Region r in die Bildschirm-Box legt (Regionsmitte landet auf der Boxmitte). */
    function fit(r: Rect, box: Box, maxS = 1.5): Cam {
      const bw = r[2] - r[0];
      const bh = r[3] - r[1];
      const s = Math.min((box.x1 - box.x0) / bw, (box.y1 - box.y0) / bh, maxS);
      const bc = focusOf(box);
      return { x: (r[0] + r[2]) / 2 - (bc.x - fx) / s, y: (r[1] + r[3]) / 2 - (bc.y - fy) / s, s };
    }

    function focusOf(box: Box) {
      return { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
    }

    function resize(nw: number, nh: number, ndpr: number) {
      w = nw;
      h = nh;
      dpr = ndpr;
      layout();
    }

    /** Gemessene Höhe des Textblocks am unteren Rand (siehe PinnedStage): die Bühne endet knapp darüber. */
    function setInsets(i: { bottom: number }) {
      if (Math.abs(i.bottom - insetBottom) < 0.5) return;
      insetBottom = i.bottom;
      layout();
    }

    function layout() {
      portrait = h > w * 1.05;
      compact = portrait || w < 760;
      W = getWorld(portrait);
      const sp = W.spec;
      // Im Hochformat sitzt der Textblock unten: die Bühne endet knapp darüber. Bis die Messung
      // vorliegt, gilt eine Schätzung.
      const textTop = h - (insetBottom > 0 ? insetBottom : 225);
      const topY = STEPPER_Y + 26;
      shortLand = !portrait && h < 520;
      const landTop = shortLand ? 122 : 138;
      const rectBottom = portrait ? Math.max(topY + 190, textTop - 8) : shortLand ? Math.max(landTop + 130, textTop - 6) : Math.max(330, h * 0.66);
      rect = portrait ? { x0: w * 0.04, x1: w * 0.96, y0: topY, y1: rectBottom } : { x0: w * 0.04, x1: w * 0.96, y0: landTop, y1: rectBottom };
      const f = focusOf(rect);
      fx = f.x;
      fy = f.y;

      // Phase C im Hochformat: Kurve, Wortfeld und Kern liegen übereinander statt nebeneinander.
      // Reicht die Höhe nicht, schrumpfen erst Kurve und Wortfeld; passt es auch dann nicht, entfällt die Kurve.
      stackC = false;
      let chipsTop = 0;
      if (portrait) {
        const avail = rectBottom - topY;
        const tiers: Array<[number, 0 | 1 | 2]> = [
          [40, 0],
          [34, 1],
          [28, 1],
          [28, 2],
        ];
        for (const [gh, level] of tiers) {
          layoutChips(level);
          if (avail >= gh + 72 + 8 + chipBox.h + 30 + CORE_MIN) {
            stackC = true;
            graphH = gh;
            break;
          }
        }
        if (!stackC) layoutChips(1);
        graphTop = topY;
        chipsTop = stackC ? topY + graphH + 72 + 8 : topY + 6;
      } else {
        layoutChips(0);
      }
      chipAnchor = portrait ? { x: w / 2, y: chipsTop + chipBox.h / 2 } : null;
      const coreBox: Box = portrait ? { x0: w * 0.04, x1: w * 0.96, y0: chipsTop + chipBox.h + 30, y1: rect.y1 - 26 } : rect;

      const posterBox: Box = portrait
        ? { x0: w * 0.04, x1: w * 0.96, y0: 112, y1: rectBottom - 5 }
        : { x0: w * 0.04, x1: w * 0.96, y0: 104, y1: h * 0.53 };
      const wide = fit(sp.fit.wide, rect);
      const rowL = fit(sp.fit.rowL, rect);
      const bond = fit(sp.fit.bond, rect, 1.0);
      const core = fit(sp.fit.core, coreBox);
      const posterCam = fit(sp.fit.poster, posterBox);
      keys = [
        { p: 0, cam: { ...wide, s: wide.s * 0.9 } },
        { p: 0.115, cam: wide },
        { p: 0.14, cam: wide },
        { p: 0.205, cam: rowL },
        { p: 0.45, cam: rowL },
        { p: 0.55, cam: bond },
        { p: 0.6, cam: bond },
        { p: 0.665, cam: core },
        { p: 0.9, cam: core },
        { p: 0.97, cam: posterCam },
        { p: 1, cam: posterCam },
      ];
    }

    function camAt(p: number): Cam {
      if (p <= keys[0].p) return keys[0].cam;
      for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i];
        const b = keys[i + 1];
        if (p <= b.p) {
          const e = smoother(a.p, b.p, p);
          return {
            x: lerp(a.cam.x, b.cam.x, e),
            y: lerp(a.cam.y, b.cam.y, e),
            s: Math.exp(lerp(Math.log(a.cam.s), Math.log(b.cam.s), e)),
          };
        }
      }
      return keys[keys.length - 1].cam;
    }

    function setWorld(cam: Cam) {
      ctx.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * (fx - cam.x * cam.s), dpr * (fy - cam.y * cam.s));
    }

    function toScreen(cam: Cam, x: number, y: number) {
      return { x: fx + (x - cam.x) * cam.s, y: fy + (y - cam.y) * cam.s };
    }

    // -----------------------------------------------------------------------
    // Wortfeld (Phase C)
    // -----------------------------------------------------------------------

    function chipFont() {
      return `italic 500 ${compact ? 11.5 : 14}px ${SERIF}`;
    }

    function layoutChips(level: 0 | 1 | 2) {
      const list = WORDS.filter((x) => (portrait ? x.core && !CHIP_DROP[level].has(x.w) : true));
      const rng = mulberry32(77);
      // gleichmäßig gemischt, damit sich die Sprachen durchmischen
      const order = list.map((_, i) => i).sort(() => rng() - 0.5);
      const font = chipFont();
      const padX = compact ? 9 : 12;
      const rowH = compact ? 22 : 27;
      const gap = compact ? 6 : 8;
      const maxW = portrait ? w * 0.9 : Math.min(740, w * 0.56);
      const items = order.map((idx, o) => ({ word: list[idx], width: tw(list[idx].w, font) + padX * 2 + 8, order: o }));
      const rows: Array<typeof items> = [[]];
      let rowW = 0;
      for (const it of items) {
        if (rowW + it.width > maxW && rows[rows.length - 1].length > 0) {
          rows.push([]);
          rowW = 0;
        }
        rows[rows.length - 1].push(it);
        rowW += it.width + gap;
      }
      chips = [];
      const totalH = rows.length * rowH + (rows.length - 1) * gap;
      rows.forEach((row, ri) => {
        const rw = row.reduce((a, c) => a + c.width, 0) + (row.length - 1) * gap;
        let x = -rw / 2;
        for (const it of row) {
          chips.push({ word: it.word, dx: x + it.width / 2, dy: -totalH / 2 + ri * (rowH + gap) + rowH / 2, width: it.width, order: it.order });
          x += it.width + gap;
        }
      });
      chipBox = { w: maxW, h: totalH };
    }

    // -----------------------------------------------------------------------
    // Papier & Zeichen-Bausteine
    // -----------------------------------------------------------------------

    function paintPaper() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#EFE0CC";
      ctx.fillRect(0, 0, w, h);
      // Weicher Lichtfleck – Radius endet exakt am oberen Rand, damit dort flaches #EFE0CC anliegt.
      ctx.save();
      ctx.translate(w / 2, h * 0.46);
      ctx.scale(portrait ? 1 : 1.7, 1);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 0.46);
      g.addColorStop(0, `rgb(${PAPER_HI.r},${PAPER_HI.g},${PAPER_HI.b})`);
      g.addColorStop(1, `rgb(${PAPER.r},${PAPER.g},${PAPER.b})`);
      ctx.fillStyle = g;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      ctx.restore();
    }

    function drawSomaInk(soma: Soma, alpha: number, lit: RGB | null, litAmt: number) {
      if (alpha <= 0.01) return;
      ctx.beginPath();
      addSomaPath(ctx, soma);
      ctx.fillStyle = rgba(INK, 0.9 * alpha);
      ctx.fill();
      // Papierpunkte (Nissl-Schollen) und Kern: Tuschezeichnung statt Vollfläche
      ctx.fillStyle = rgba(PAPER, 0.3 * alpha);
      ctx.beginPath();
      for (let i = 0; i < soma.granules.length; i += 3) {
        const gx = soma.granules[i];
        const gy = soma.granules[i + 1];
        const gr = soma.granules[i + 2] * 0.8;
        ctx.moveTo(gx + gr, gy);
        ctx.arc(gx, gy, gr, 0, TAU);
      }
      ctx.fill();
      const n = soma.nucleus;
      ctx.beginPath();
      ctx.ellipse(n.x, n.y, n.rx * 0.9, n.ry * 0.9, n.rot, 0, TAU);
      const nc = lit ? mixRgb(PAPER, lit, litAmt * 0.8) : PAPER;
      ctx.fillStyle = rgba(nc, 0.55 * alpha + 0.3 * litAmt * alpha);
      ctx.fill();
      ctx.strokeStyle = rgba(INK_SOFT, 0.6 * alpha);
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(soma.nucleolus.x, soma.nucleolus.y, soma.nucleolus.r * 0.8, 0, TAU);
      ctx.fillStyle = rgba(INK, 0.8 * alpha);
      ctx.fill();
    }

    function drawNeuronInk(n: InkNeuron, alpha: number, growth: number, widthScale: number) {
      if (alpha <= 0.01 || growth <= 0.001) return;
      const front = growth * n.tree.maxDist;
      const minW = Math.max(0.5, 0.8 / S);
      fillTreeFast(ctx, n.tree, front, widthScale, rgba(INK, 0.74 * alpha), { polyDepth: 1, minWidth: minW });
      drawSpines(ctx, n.tree, front, rgba(INK, 0.5 * alpha), rgba(INK, 0.8 * alpha), 0.9);
    }

    function strokeLink(br: Branch, frac: number, width: number, color: string) {
      if (frac <= 0.001) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(width, 0.9 / S);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      strokeSlice(ctx, br, 0, br.len * frac);
    }

    function bouton(br: Branch, frac: number, alpha: number) {
      if (frac < 0.99 || alpha <= 0.02) return;
      const e = pointAt(br, br.len);
      ctx.beginPath();
      ctx.arc(e.x, e.y, 2.6, 0, TAU);
      ctx.fillStyle = rgba(INK, 0.8 * alpha);
      ctx.fill();
    }

    /** Myelin als Kette ausgemalter Kapseln mit Tuschekontur. */
    function myelinLink(br: Branch, st: number, alpha: number) {
      if (st < 0.06) return;
      const seg = 38;
      const gap = 11;
      const count = Math.max(1, Math.floor((br.len - 40) / (seg + gap)));
      for (let i = 0; i < count; i++) {
        const m = clamp(st * (count + 1.5) - i);
        if (m <= 0.02) continue;
        const s0 = 24 + i * (seg + gap);
        const s1 = s0 + seg;
        if (s1 > br.len - 16) continue;
        const wd = 3 + 6.2 * m;
        ctx.lineCap = "round";
        ctx.strokeStyle = rgba(INK, 0.82 * alpha);
        ctx.lineWidth = wd + 1.8;
        strokeSlice(ctx, br, s0, s1);
        ctx.strokeStyle = rgba(AMBER, 0.95);
        ctx.lineWidth = Math.max(0.5, wd - 0.2);
        strokeSlice(ctx, br, s0, s1);
        ctx.strokeStyle = rgba(ORANGE, 0.55 * m);
        ctx.lineWidth = Math.max(0.4, wd * 0.46);
        strokeSlice(ctx, br, s0 + 4, s1 - 4);
      }
    }

    function inkPulse(br: Branch, s: number, tail: number, width: number, intensity: number, hue: RGB, light = false) {
      if (intensity <= 0.02 || s < 0 || s > br.len + tail) return;
      const steps = 9;
      ctx.lineCap = "round";
      for (let i = 0; i < steps; i++) {
        const a0 = s - tail * (1 - i / steps);
        const a1 = s - tail * (1 - (i + 1) / steps);
        if (a1 <= 0 || a0 >= br.len) continue;
        const t = (i + 1) / steps;
        ctx.strokeStyle = light ? rgba(PAPER_HI, intensity * t * t * 0.95) : rgba(hue, intensity * t * t);
        ctx.lineWidth = width * (0.35 + 0.65 * t);
        strokeSlice(ctx, br, a0, a1);
      }
      if (s <= br.len) {
        const at = pointAt(br, s);
        ctx.globalCompositeOperation = "multiply";
        drawGlow(ctx, at.x, at.y, 22 * intensity + 6, hue, 0.5 * intensity);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(at.x, at.y, width * 1.15, 0, TAU);
        ctx.fillStyle = light ? rgba(PAPER_HI, intensity) : rgba(hue, intensity);
        ctx.fill();
        ctx.strokeStyle = rgba(INK, 0.85 * intensity);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    function fillPoly(pts: Float32Array, color: string) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) {
        if (i === 0) ctx.moveTo(pts[0], pts[1]);
        else ctx.lineTo(pts[i], pts[i + 1]);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function outlinePoly(pts: Float32Array, color: string, dash: number[]) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) {
        if (i === 0) ctx.moveTo(pts[0], pts[1]);
        else ctx.lineTo(pts[i], pts[i + 1]);
      }
      ctx.closePath();
      ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, 1.1 / S);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // -----------------------------------------------------------------------
    // Kleine Skizzen (bildliches Notieren) und Figuren
    // -----------------------------------------------------------------------

    /** Strich-Skizze in Bildschirmkoordinaten, u = halbe Kantenlänge. */
    function sketch(kind: SketchKind, x: number, y: number, u: number, color: string, alpha: number) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, u * 0.16);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      switch (kind) {
        case "clock":
          ctx.arc(x, y, u, 0, TAU);
          ctx.moveTo(x, y);
          ctx.lineTo(x, y - u * 0.62);
          ctx.moveTo(x, y);
          ctx.lineTo(x + u * 0.46, y + u * 0.18);
          break;
        case "bubble":
          ctx.roundRect(x - u * 1.1, y - u * 0.8, u * 2.2, u * 1.4, u * 0.4);
          ctx.moveTo(x - u * 0.4, y + u * 0.6);
          ctx.lineTo(x - u * 0.7, y + u * 1.1);
          ctx.lineTo(x - u * 0.05, y + u * 0.6);
          break;
        case "wave":
          for (let i = 0; i <= 16; i++) {
            const t = i / 16;
            const px = x - u * 1.1 + t * u * 2.2;
            const py = y + Math.sin(t * TAU * 1.5) * u * 0.55;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          break;
        case "equal":
          ctx.moveTo(x - u * 0.9, y - u * 0.3);
          ctx.lineTo(x + u * 0.9, y - u * 0.3);
          ctx.moveTo(x - u * 0.9, y + u * 0.3);
          ctx.lineTo(x + u * 0.9, y + u * 0.3);
          break;
        case "cross":
          ctx.arc(x, y, u, 0, TAU);
          ctx.moveTo(x - u * 0.5, y - u * 0.5);
          ctx.lineTo(x + u * 0.5, y + u * 0.5);
          ctx.moveTo(x + u * 0.5, y - u * 0.5);
          ctx.lineTo(x - u * 0.5, y + u * 0.5);
          break;
        case "bus":
          ctx.roundRect(x - u * 1.1, y - u * 0.6, u * 2.2, u * 1.1, u * 0.25);
          ctx.moveTo(x - u * 1.1, y - u * 0.05);
          ctx.lineTo(x + u * 1.1, y - u * 0.05);
          ctx.moveTo(x - u * 0.5 + u * 0.28, y + u * 0.78);
          ctx.arc(x - u * 0.5, y + u * 0.78, u * 0.28, 0, TAU);
          ctx.moveTo(x + u * 0.5 + u * 0.28, y + u * 0.78);
          ctx.arc(x + u * 0.5, y + u * 0.78, u * 0.28, 0, TAU);
          break;
        case "eye":
          ctx.moveTo(x - u * 1.1, y);
          ctx.quadraticCurveTo(x, y - u * 1.1, x + u * 1.1, y);
          ctx.quadraticCurveTo(x, y + u * 1.1, x - u * 1.1, y);
          ctx.moveTo(x + u * 0.3, y);
          ctx.arc(x, y, u * 0.3, 0, TAU);
          break;
        case "book":
          ctx.moveTo(x, y - u * 0.5);
          ctx.lineTo(x, y + u * 0.7);
          ctx.moveTo(x, y - u * 0.5);
          ctx.quadraticCurveTo(x - u * 0.6, y - u * 0.85, x - u * 1.1, y - u * 0.55);
          ctx.lineTo(x - u * 1.1, y + u * 0.55);
          ctx.quadraticCurveTo(x - u * 0.6, y + u * 0.3, x, y + u * 0.7);
          ctx.quadraticCurveTo(x + u * 0.6, y + u * 0.3, x + u * 1.1, y + u * 0.55);
          ctx.lineTo(x + u * 1.1, y - u * 0.55);
          ctx.quadraticCurveTo(x + u * 0.6, y - u * 0.85, x, y - u * 0.5);
          break;
        case "flag":
          ctx.moveTo(x - u * 0.7, y + u);
          ctx.lineTo(x - u * 0.7, y - u);
          ctx.lineTo(x + u * 0.9, y - u * 0.45);
          ctx.lineTo(x - u * 0.7, y + u * 0.1);
          break;
        case "tower":
          ctx.moveTo(x - u * 0.7, y + u);
          ctx.lineTo(x - u * 0.7, y - u * 0.5);
          ctx.lineTo(x - u * 0.95, y - u * 0.5);
          ctx.lineTo(x - u * 0.95, y - u);
          ctx.lineTo(x - u * 0.45, y - u);
          ctx.lineTo(x - u * 0.45, y - u * 0.65);
          ctx.lineTo(x + u * 0.45, y - u * 0.65);
          ctx.lineTo(x + u * 0.45, y - u);
          ctx.lineTo(x + u * 0.95, y - u);
          ctx.lineTo(x + u * 0.95, y - u * 0.5);
          ctx.lineTo(x + u * 0.7, y - u * 0.5);
          ctx.lineTo(x + u * 0.7, y + u);
          ctx.closePath();
          break;
        case "pillars":
          ctx.moveTo(x - u * 1.1, y - u * 0.35);
          ctx.lineTo(x, y - u * 1);
          ctx.lineTo(x + u * 1.1, y - u * 0.35);
          ctx.closePath();
          ctx.moveTo(x - u * 0.7, y - u * 0.2);
          ctx.lineTo(x - u * 0.7, y + u * 0.6);
          ctx.moveTo(x, y - u * 0.2);
          ctx.lineTo(x, y + u * 0.6);
          ctx.moveTo(x + u * 0.7, y - u * 0.2);
          ctx.lineTo(x + u * 0.7, y + u * 0.6);
          ctx.moveTo(x - u * 1.1, y + u * 0.85);
          ctx.lineTo(x + u * 1.1, y + u * 0.85);
          break;
        case "star":
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i / 10) * TAU;
            const rr = i % 2 === 0 ? u : u * 0.45;
            const px = x + Math.cos(a) * rr;
            const py = y + Math.sin(a) * rr;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          break;
      }
      ctx.stroke();
      ctx.restore();
    }

    /** Figur im Knoten: Kleinkind (0), junger Erwachsener (1), Professor (2). Weltkoordinaten. */
    function person(kind: 0 | 1 | 2, x: number, y: number, r: number, alpha: number) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // Knoten: Papierscheibe mit Tuschekontur
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = rgba(PAPER_HI, 0.96);
      ctx.fill();
      ctx.strokeStyle = rgba(INK, 0.85);
      ctx.lineWidth = Math.max(1.3, 1.4);
      ctx.stroke();
      const head = [r * 0.2, r * 0.24, r * 0.25][kind];
      const body = [r * 0.38, r * 0.52, r * 0.58][kind];
      const hy = y - r * [0.05, 0.16, 0.2][kind];
      ctx.fillStyle = rgba(INK, 0.9);
      ctx.beginPath();
      ctx.arc(x, hy, head, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - body, hy + head + r * [0.62, 0.7, 0.72][kind]);
      ctx.quadraticCurveTo(x - body, hy + head * 1.5, x, hy + head * 1.5);
      ctx.quadraticCurveTo(x + body, hy + head * 1.5, x + body, hy + head + r * [0.62, 0.7, 0.72][kind]);
      ctx.closePath();
      ctx.fill();
      if (kind === 2) {
        // Doktorhut
        ctx.fillStyle = rgba(INK, 1);
        ctx.beginPath();
        ctx.moveTo(x - head * 1.9, hy - head * 0.75);
        ctx.lineTo(x, hy - head * 1.55);
        ctx.lineTo(x + head * 1.9, hy - head * 0.75);
        ctx.lineTo(x, hy - head * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba(INK, 1);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + head * 1.5, hy - head * 0.75);
        ctx.lineTo(x + head * 1.5, hy + head * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Bildschirm-Ebene: Text
    // -----------------------------------------------------------------------

    function text(str: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left", spacing = "0px", halo = true) {
      ctx.font = font;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      const c = ctx as unknown as { letterSpacing: string };
      c.letterSpacing = spacing;
      if (halo) {
        // Papier-farbener Saum: Beschriftungen bleiben über dem Strichgewirr lesbar.
        ctx.lineJoin = "round";
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = "rgba(244,232,214,0.9)";
        ctx.strokeText(str, x, y);
      }
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
      c.letterSpacing = "0px";
    }

    /** Wort mit kleiner Skizze davor und handgezogener Wellenlinie darunter. */
    function noteWord(word: string, sk: SketchKind, x: number, y: number, alpha: number, tint: RGB) {
      if (alpha <= 0.01) return;
      const font = `italic 500 ${compact ? 12 : 14.5}px ${SERIF}`;
      const tWid = tw(word, font);
      const u = compact ? 5.2 : 6.4;
      const total = tWid + u * 2 + 7;
      const x0 = x - total / 2;
      ctx.globalAlpha = alpha;
      sketch(sk, x0 + u, y, u, rgba(mixRgb(INK, tint, 0.35), 0.9), 1);
      text(word, x0 + u * 2 + 7, y, font, rgba(INK, 0.92), "left");
      // Unterstreichung
      ctx.strokeStyle = rgba(mixRgb(INK, tint, 0.5), 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      const ux0 = x0 + u * 2 + 5;
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const px = ux0 + t * (tWid + 2);
        const py = y + 9 + Math.sin(t * TAU * 2.2) * 1.1;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function callout(cam: Cam, c: Call, title: string, sub: string, vis: number, tint: RGB) {
      if (vis <= 0.01) return;
      const a = toScreen(cam, c.x, c.y);
      const bx = a.x + c.dx;
      const by = a.y + c.dy;
      ctx.globalAlpha = vis;
      ctx.strokeStyle = rgba(INK, 0.55);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(a.x, a.y, 2.4, 0, TAU);
      ctx.fillStyle = rgba(mixRgb(INK, tint, 0.4), 0.9);
      ctx.fill();
      const right = c.dx >= 0;
      const titleFont = `500 italic ${compact ? 14 : 16}px ${SERIF}`;
      // Beschriftung bleibt im Bild: am Rand wird sie samt Linienende nach innen geschoben.
      const tWidth = Math.max(tw(title, titleFont), sub ? tw(sub, '500 9px ui-monospace, Menlo, monospace') + sub.length * 1.4 : 0);
      const edge = 10;
      let tx = bx + (right ? 6 : -6);
      if (right) tx = Math.min(tx, w - edge - tWidth);
      else tx = Math.max(tx, edge + tWidth);
      const al: CanvasTextAlign = right ? "left" : "right";
      if (tx !== bx + (right ? 6 : -6)) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(tx + (right ? -6 : 6), by);
        ctx.stroke();
      }
      text(title, tx, by - (sub ? 7 : 0), titleFont, rgba(INK, 0.92), al);
      if (sub) text(sub, tx, by + 9, `500 9px ui-monospace, Menlo, monospace`, rgba(INK, 0.55), al, "1.4px");
      ctx.globalAlpha = 1;
    }

    const wrapped = new Map<string, string[]>();
    function wrapLines(str: string, font: string, maxW: number): string[] {
      const key = `${font}|${maxW}|${str}`;
      const hit = wrapped.get(key);
      if (hit) return hit;
      const lines: string[] = [];
      let cur = "";
      for (const word of str.split(" ")) {
        const next = cur ? `${cur} ${word}` : word;
        if (cur && tw(next, font) > maxW) {
          lines.push(cur);
          cur = word;
        } else {
          cur = next;
        }
      }
      if (cur) lines.push(cur);
      wrapped.set(key, lines);
      return lines;
    }

    /** Projektkarte mit der vollen Aufgabenstellung; p0 ist die Mitte der Oberkante. */
    function drawCard(cam: Cam, ci: number, vis: number) {
      if (vis <= 0.01) return;
      const sp = W.spec;
      const proj = labels.projects[ci];
      const c = sp.clusters[ci];
      const p0 = toScreen(cam, c[0] + sp.card[0], c[1] + sp.card[1]);
      // Hochformat: Kartenbreite folgt dem tatsächlichen Abstand der beiden Spalten (der hängt von der Kamera ab).
      const colGap = Math.abs(sp.clusters[1][0] - sp.clusters[0][0]) * cam.s;
      const rowGap = Math.abs(sp.clusters[2][1] - sp.clusters[0][1]) * cam.s;
      const cw = Math.max(portrait ? 120 : 150, Math.min(portrait ? 182 : compact ? 250 : 296, colGap - 8));
      const padL = 14;
      const padR = 11;
      const bFont = `italic 500 ${compact ? 10.5 : 13}px ${SERIF}`;
      const lineH = compact ? 12.5 : 17;
      const lines = wrapLines(proj.task, bFont, cw - padL - padR);
      // alle vier Karten gleich hoch, damit die Reihe ruhig wirkt
      const maxLines = labels.projects.reduce((m, pr) => Math.max(m, wrapLines(pr.task, bFont, cw - padL - padR).length), 0);
      const headH = compact ? 22 : 30;
      const ht = headH + maxLines * lineH + (compact ? 8 : 12);
      // Wird die Karte höher als der Platz bis zur nächsten Reihe, schrumpft sie als Ganzes.
      const room = portrait ? rowGap - 8 : shortLand ? h - insetBottom - p0.y - 6 : Infinity;
      const fitK = Math.max(portrait ? 0.78 : 0.7, Math.min(1, room / ht));
      const sc = lerp(0.94, 1, vis) * fitK;
      ctx.save();
      ctx.translate(p0.x, p0.y + (1 - vis) * 8);
      ctx.scale(sc, sc);
      ctx.globalAlpha = vis;
      const x = -cw / 2;
      const y = 0;
      // Schatten, Papierfläche, Tuschekontur
      ctx.fillStyle = "rgba(60,32,18,0.10)";
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 3, cw, ht, 6);
      ctx.fill();
      ctx.fillStyle = "rgba(251,244,232,0.97)";
      ctx.strokeStyle = rgba(INK, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, cw, ht, 6);
      ctx.fill();
      ctx.stroke();
      // Sprachfarbe als Randstreifen, Sprachkürzel und Thema als Kopfzeile
      ctx.fillStyle = rgba(LANGS[ci].halo, 0.95);
      ctx.beginPath();
      ctx.roundRect(x, y, 5, ht, [6, 0, 0, 6]);
      ctx.fill();
      const codeFont = '700 8.5px ui-monospace, Menlo, monospace';
      const codeW = tw(LANGS[ci].code, codeFont) + 10;
      ctx.fillStyle = rgba(LANGS[ci].halo, 0.95);
      ctx.beginPath();
      ctx.roundRect(x + padL, y + headH / 2 - 7, codeW, 14, 3);
      ctx.fill();
      text(LANGS[ci].code, x + padL + codeW / 2, y + headH / 2 + 0.5, codeFont, "#fff", "center", "0.6px", false);
      const iconRoom = compact ? 0 : 26;
      let tSize = compact ? 13 : 15;
      let tFont = `600 ${tSize}px ${SERIF}`;
      const tRoom = cw - padL - codeW - 8 - padR - iconRoom;
      while (tSize > 9.5 && tw(proj.title, tFont) > tRoom) {
        tSize -= 0.5;
        tFont = `600 ${tSize}px ${SERIF}`;
      }
      let title = proj.title;
      while (title.length > 4 && tw(title, tFont) > tRoom) title = title.slice(0, -1).trimEnd();
      if (title !== proj.title) title += "…";
      text(title, x + padL + codeW + 8, y + headH / 2 + 0.5, tFont, rgba(INK, 0.95), "left", "0px", false);
      if (!compact) sketch(CONTENT[ci].icon, x + cw - padR - 9, y + headH / 2, 8, rgba(INK, 0.85), 1);
      // Aufgabenstellung
      lines.forEach((ln, i) => {
        text(ln, x + padL, y + headH + (i + 0.5) * lineH, bFont, rgba(INK, 0.9), "left", "0px", false);
      });
      // "Projekt"-Stempel
      ctx.save();
      ctx.translate(x + cw - 4, y - 2);
      ctx.rotate(0.07);
      const tagFont = '700 8px ui-monospace, Menlo, monospace';
      const tgW = tw(labels.projectTag, tagFont) + 12;
      ctx.strokeStyle = rgba(ORANGE_DEEP, 0.95);
      ctx.fillStyle = "rgba(251,244,232,0.98)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-tgW, -9, tgW, 15, 3);
      ctx.fill();
      ctx.stroke();
      text(labels.projectTag, -tgW / 2, -1.5, tagFont, rgba(ORANGE_DEEP, 1), "center", "1.4px", false);
      ctx.restore();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    function drawStepper(p: number) {
      const vis = smooth(0.015, 0.05, p) * (1 - smooth(0.9, 0.935, p));
      if (vis <= 0.01) return;
      const names = [labels.stepStart, labels.stepA, labels.stepB, labels.stepC];
      const letters = ["", "A", "B", "C"];
      let active = 0;
      for (let i = 0; i < STEPS.length; i++) if (p >= STEPS[i]) active = i;
      const padL = portrait ? 18 : Math.max(20, Math.min(72, w * 0.05));
      const y = portrait ? STEPPER_Y : shortLand ? 100 : 112;
      const d = 11;
      const nameFont = '600 9.5px ui-monospace, Menlo, monospace';
      ctx.globalAlpha = vis;
      // Positionen: Querformat mit Namen, kompakt nur Kreise + aktiver Name
      const xs: number[] = [];
      let x = padL + d;
      for (let i = 0; i < 4; i++) {
        xs.push(x);
        const nameW = compact ? 0 : tw(names[i].toUpperCase(), nameFont) + 16;
        x += d * 2 + nameW + (compact ? 34 : 26);
      }
      // Hinterlegung, damit der Stepper über dem Strichgewirr lesbar bleibt
      const last = xs[3] + d + (compact ? 14 + tw(names[3].toUpperCase(), nameFont) + 12 : tw(names[3].toUpperCase(), nameFont) + 22);
      ctx.fillStyle = "rgba(244,232,214,0.86)";
      ctx.beginPath();
      ctx.roundRect(padL - 10, y - d - 7, last - padL + 14, d * 2 + 14, 12);
      ctx.fill();
      // Linie nur zwischen den Stationen (nicht durch die Namen hindurch)
      const segStart = (i: number) => xs[i] + d + (compact ? 4 : tw(names[i].toUpperCase(), nameFont) + 16);
      const segEnd = (i: number) => xs[i + 1] - d - 4;
      const bounds = [0, 0.12, 0.375, 0.6, 0.9];
      for (let i = 0; i < 3; i++) {
        const x0 = segStart(i);
        const x1 = segEnd(i);
        const f = clamp((p - bounds[i + 1] + (bounds[i + 1] - bounds[i]) * 0.5) / ((bounds[i + 1] - bounds[i]) * 0.5));
        ctx.strokeStyle = rgba(INK, 0.28);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.stroke();
        if (f > 0) {
          ctx.strokeStyle = rgba(ORANGE_DEEP, 0.95);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(x0 + (x1 - x0) * f, y);
          ctx.stroke();
        }
      }
      for (let i = 0; i < 4; i++) {
        const done = i < active;
        const on = i === active;
        ctx.beginPath();
        ctx.arc(xs[i], y, d, 0, TAU);
        ctx.fillStyle = on ? rgba(INK, 0.95) : done ? rgba(ORANGE, 0.95) : "rgba(249,240,227,0.96)";
        ctx.fill();
        ctx.strokeStyle = rgba(INK, on ? 0.95 : 0.6);
        ctx.lineWidth = 1.1;
        ctx.stroke();
        if (i === 0) {
          ctx.beginPath();
          ctx.arc(xs[i], y, 2.6, 0, TAU);
          ctx.fillStyle = on ? rgba(PAPER_HI, 1) : rgba(INK, done ? 0.9 : 0.55);
          ctx.fill();
        } else {
          text(letters[i], xs[i], y + 0.5, '700 11px ui-monospace, Menlo, monospace', on ? rgba(PAPER_HI, 1) : rgba(INK, done ? 0.9 : 0.6), "center", "0px", false);
        }
        if (!compact) {
          text(names[i].toUpperCase(), xs[i] + d + 8, y + 0.5, nameFont, rgba(INK, on ? 0.95 : 0.5), "left", "1.3px", false);
        } else if (on) {
          text(names[i].toUpperCase(), xs[3] + d + 14, y + 0.5, nameFont, rgba(INK, 0.9), "left", "1.3px", false);
        }
      }
      ctx.globalAlpha = 1;
    }

    // -----------------------------------------------------------------------
    // Phase C: Wortfeld und Vergessenskurve
    // -----------------------------------------------------------------------

    function drawChips(cam: Cam, p: number, time: number) {
      const vis = smooth(0.655, 0.69, p) * (1 - smooth(0.92, 0.945, p));
      if (vis <= 0.01) return;
      const a = chipAnchor ?? toScreen(cam, W.spec.chips[0], W.spec.chips[1]);
      const font = chipFont();
      const rowH = compact ? 22 : 27;
      let known = 0;
      let open = 0;
      for (const ch of chips) {
        const k = ch.word.lang;
        const lv = ch.word.lv;
        const appear = clamp(vis * 1.6 - (ch.order / chips.length) * 0.7);
        if (appear <= 0.01) continue;
        const pass = smooth(ROUNDS[lv] + 0.006, ROUNDS[lv] + 0.03, p);
        if (pass > 0.5) known++;
        else open++;
        // Abrufblitz: alle noch offenen Wörter werden pro Runde einmal "gefragt"
        let flash = 0;
        for (let r = 0; r <= lv; r++) {
          const q = ROUNDS[r] + (ch.order / chips.length) * 0.02;
          flash = Math.max(flash, smooth(q - 0.004, q + 0.004, p) * (1 - smooth(q + 0.006, q + 0.022, p)));
        }
        const hard = lv >= 2;
        const faded = lerp(1, 0.2, pass);
        const x = a.x + ch.dx;
        const y = a.y + ch.dy + (1 - appear) * 14 + Math.sin(time * 0.8 + ch.order * 1.7) * (pass > 0.5 ? 0 : 1.2);
        const hw = ch.width / 2;
        const hh = rowH / 2 - 1;
        ctx.globalAlpha = appear * faded;
        ctx.fillStyle = flash > 0.05 ? `rgba(255,${Math.round(lerp(250, 226, flash))},${Math.round(lerp(240, 190, flash))},0.98)` : "rgba(251,244,232,0.96)";
        ctx.strokeStyle = flash > 0.05 ? rgba(ORANGE_DEEP, 0.4 + 0.6 * flash) : rgba(INK, hard && pass < 0.5 ? 0.7 : 0.38);
        ctx.lineWidth = flash > 0.05 ? 1.4 : 1;
        ctx.beginPath();
        ctx.roundRect(x - hw, y - hh, ch.width, hh * 2, 5);
        ctx.fill();
        ctx.stroke();
        // Sprachfarbe
        ctx.fillStyle = rgba(LANGS[k].halo, 0.95);
        ctx.beginPath();
        ctx.roundRect(x - hw, y - hh, 4, hh * 2, [5, 0, 0, 5]);
        ctx.fill();
        text(ch.word.w, x + 2, y + 0.5, font, rgba(INK, 0.94), "center", "0px", false);
        // Schwierig-Markierung
        if (hard && pass < 0.5) {
          ctx.beginPath();
          ctx.arc(x + hw - 6, y - hh + 5, 2.6, 0, TAU);
          ctx.fillStyle = rgba(ORANGE_DEEP, 1);
          ctx.fill();
        }
        // Häkchen: sitzt
        if (pass > 0.05) {
          ctx.globalAlpha = appear * Math.min(1, pass * 1.4) * (1 - 0.35 * pass);
          ctx.strokeStyle = rgba(ORANGE_DEEP, 1);
          ctx.lineWidth = 1.8;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(x + hw - 14, y - 0.5);
          ctx.lineTo(x + hw - 10.5, y + 3);
          ctx.lineTo(x + hw - 4, y - 4.5);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = vis;
      const cy = a.y + chipBox.h / 2 + 16;
      text(`${open} ${labels.open}  ·  ${known} ${labels.known}`, a.x, cy, '600 10px ui-monospace, Menlo, monospace', rgba(INK, 0.7), "center", "1.3px");
      ctx.globalAlpha = 1;
    }

    function drawGraph(p: number, vis: number) {
      if (vis <= 0.01) return;
      let gw: number;
      let gh: number;
      let gx: number;
      let gy: number;
      if (portrait) {
        if (!stackC) return;
        gw = w - 44;
        gh = graphH;
        gx = 22;
        gy = graphTop + 32;
      } else {
        gw = Math.min(400, Math.max(260, w * 0.27));
        gh = gw * 0.34;
        gx = w - gw - Math.max(28, Math.min(72, w * 0.05));
        gy = Math.min(h - gh - 80, h * 0.7);
      }
      const t0 = T_LEARN - 0.004;
      const t1 = 0.94;
      const X = (t: number) => gx + ((t - t0) / (t1 - t0)) * gw;
      const Y = (r: number) => gy + gh - r * (gh - 6) - 2;

      ctx.save();
      ctx.globalAlpha = vis;
      ctx.fillStyle = "rgba(249,240,227,0.92)";
      ctx.strokeStyle = rgba(INK, 0.14);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(gx - 14, gy - 32, gw + 28, gh + 72, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = rgba(INK, 0.45);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(gx, gy - 4);
      ctx.lineTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
      text(labels.graphTitle, gx, gy - 17, MONO, rgba(INK, 0.62), "left", "1.2px", false);
      text(labels.graphY, gx + 2, gy - 5, '500 9px ui-monospace, Menlo, monospace', rgba(INK, 0.5), "left", "0px", false);
      text(labels.graphX, gx + gw, gy + gh + 12, '500 9px ui-monospace, Menlo, monospace', rgba(INK, 0.5), "right", "0px", false);

      const pEnd = clamp(p, t0, t1);
      const N = 160;
      // Ohne Wiederholung (gestrichelt)
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const t = lerp(t0, pEnd, i / N);
        const x = X(t);
        const y = Y(baseline(t));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = rgba(INK, 0.4);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);

      if (pEnd > t0 + 0.002) {
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const t = lerp(t0, pEnd, i / N);
          const x = X(t);
          const y = Y(retention(t));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(INK, 0.92);
        ctx.lineWidth = 1.8;
        ctx.lineJoin = "round";
        ctx.stroke();
        ctx.lineTo(X(pEnd), gy + gh);
        ctx.lineTo(X(t0), gy + gh);
        ctx.closePath();
        ctx.fillStyle = rgba(ORANGE, 0.12);
        ctx.fill();

        ROUNDS.forEach((e, i) => {
          if (p < e) return;
          const mx = X(e);
          ctx.setLineDash([2, 3]);
          ctx.strokeStyle = rgba(INK, 0.3);
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(mx, gy + gh);
          ctx.lineTo(mx, gy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(mx, Y(1), 3.6, 0, TAU);
          ctx.fillStyle = rgba(ORANGE, 1);
          ctx.fill();
          ctx.strokeStyle = rgba(INK, 0.9);
          ctx.lineWidth = 1;
          ctx.stroke();
          text(String(i + 1), mx, gy - 5, '600 9px ui-monospace, Menlo, monospace', rgba(INK, 0.75), "center", "0px", false);
        });
        ctx.beginPath();
        ctx.arc(X(pEnd), Y(retention(pEnd)), 3, 0, TAU);
        ctx.fillStyle = rgba(INK, 1);
        ctx.fill();
      }

      // Legende
      const ly = gy + gh + 29;
      ctx.beginPath();
      ctx.arc(gx + 4, ly, 3.2, 0, TAU);
      ctx.fillStyle = rgba(ORANGE, 1);
      ctx.fill();
      ctx.strokeStyle = rgba(INK, 0.85);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      text(labels.graphRecall, gx + 12, ly, '500 9px ui-monospace, Menlo, monospace', rgba(INK, 0.62), "left", "0px", false);
      const bx = gx + 12 + tw(labels.graphRecall, '500 9px ui-monospace, Menlo, monospace') + 16;
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = rgba(INK, 0.5);
      ctx.beginPath();
      ctx.moveTo(bx, ly);
      ctx.lineTo(bx + 16, ly);
      ctx.stroke();
      ctx.setLineDash([]);
      text(labels.graphBase, bx + 22, ly, '500 9px ui-monospace, Menlo, monospace', rgba(INK, 0.62), "left", "0px", false);
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Hauptzeichnung
    // -----------------------------------------------------------------------

    function draw(p: number, time: number, frame: number) {
      const cam = camAt(p);
      S = cam.s;
      paintPaper();

      // ---- Weltebene ----
      setWorld(cam);
      const wx0 = cam.x - fx / cam.s;
      const wx1 = cam.x + (w - fx) / cam.s;
      const wy0 = cam.y - fy / cam.s;
      const wy1 = cam.y + (h - fy) / cam.s;
      const inView = (x0: number, y0: number, x1: number, y1: number) => x1 >= wx0 && x0 <= wx1 && y1 >= wy0 && y0 <= wy1;
      const sp = W.spec;

      // Regionen (Hippocampus, Amygdala, präfrontaler Cortex) als laviertes Schema
      const hcA = smooth(0.505, 0.55, p);
      const amyA = smooth(0.515, 0.56, p);
      const pfcA = smooth(0.61, 0.67, p);
      ctx.globalCompositeOperation = "multiply";
      if (hcA > 0.01) fillPoly(W.regions.hc, rgba(HC_TINT, 0.2 * hcA + 0.1 * smooth(0.585, 0.62, p) * hcA));
      if (amyA > 0.01) {
        const warm = amyA * (0.17 + 0.1 * Math.max(flashOf(BOND_PULSES, p), 0));
        fillPoly(W.regions.amy, rgba(EMO, warm));
      }
      if (pfcA > 0.01) fillPoly(W.regions.pfc, rgba(PFC_TINT, 0.15 * pfcA + 0.08 * smooth(0.8, 0.9, p) * pfcA));
      ctx.globalCompositeOperation = "source-over";
      if (hcA > 0.01) outlinePoly(W.regions.hc, rgba(INK_SOFT, 0.4 * hcA), [5, 4]);
      if (amyA > 0.01) outlinePoly(W.regions.amy, rgba(EMO, 0.5 * amyA), [4, 3]);
      if (pfcA > 0.01) outlinePoly(W.regions.pfc, rgba(INK_SOFT, 0.4 * pfcA), [5, 4]);

      // Lose Zellen: Fühler tasten aufeinander zu und treffen nichts
      const ghostVis = 1 - smooth(0.11, 0.17, p);
      if (ghostVis > 0.01) {
        ctx.lineCap = "round";
        ctx.lineWidth = Math.max(1, 1.1 / S);
        for (let i = 0; i < W.ghosts.length; i++) {
          const g = W.ghosts[i];
          const a = W.neurons[g.a];
          const b = W.neurons[g.b];
          if (!inView(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y))) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1;
          const ux = dx / d;
          const uy = dy / d;
          const flick = 0.6 + 0.4 * Math.sin(time * 1.3 + i * 2.1);
          const stub = d * (0.17 + 0.05 * Math.sin(time * 0.9 + i));
          ctx.setLineDash([3, 5]);
          ctx.lineDashOffset = -time * 5;
          ctx.strokeStyle = rgba(INK, 0.5 * ghostVis * flick);
          ctx.beginPath();
          ctx.moveTo(a.x + ux * (a.soma.r + 14), a.y + uy * (a.soma.r + 14));
          ctx.lineTo(a.x + ux * (a.soma.r + 14 + stub), a.y + uy * (a.soma.r + 14 + stub));
          ctx.moveTo(b.x - ux * (b.soma.r + 14), b.y - uy * (b.soma.r + 14));
          ctx.lineTo(b.x - ux * (b.soma.r + 14 + stub), b.y - uy * (b.soma.r + 14 + stub));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
        }
      }

      // Verbindungen
      const hw = smooth(ROUNDS[3] - 0.01, ROUNDS[3] + 0.03, p);
      for (const l of W.links) {
        const gl = smoother(l.g0, l.g1, p);
        if (gl <= 0.001) continue;
        if (!inView(l.bbox[0] - 20, l.bbox[1] - 20, l.bbox[2] + 20, l.bbox[3] + 20)) continue;
        const st = reinforce(l, p);
        const br = l.br;
        const halo = l.lang >= 0 ? LANGS[l.lang].halo : ORANGE;
        ctx.globalAlpha = l.kind === "assoc" || l.kind === "aud" ? clusterDim(p) : 1;
        switch (l.kind) {
          case "assoc":
          case "aud": {
            if (st > 0.02) {
              ctx.globalCompositeOperation = "multiply";
              strokeLink(br, gl, l.w + 6 * st, rgba(ORANGE, 0.1 + 0.16 * st));
              ctx.globalCompositeOperation = "source-over";
            }
            strokeLink(br, gl, l.w * (1 + 0.5 * st), rgba(INK, 0.76));
            bouton(br, gl, 0.9);
            break;
          }
          case "proj": {
            const tint = mixRgb(INK, halo, 0.5);
            ctx.globalCompositeOperation = "multiply";
            strokeLink(br, gl, 4 + 8 * st, rgba(halo, 0.06 + 0.12 * st));
            ctx.globalCompositeOperation = "source-over";
            strokeLink(br, gl, l.w * (1 + 0.4 * st), rgba(tint, 0.82));
            bouton(br, gl, 0.9);
            break;
          }
          case "bond": {
            ctx.globalCompositeOperation = "multiply";
            strokeLink(br, gl, 5 + 16 * st, rgba(EMO, 0.12 + 0.24 * st));
            ctx.globalCompositeOperation = "source-over";
            strokeLink(br, gl, l.w * (1 + 0.8 * st), rgba(mixRgb(INK, EMO, 0.35), 0.88));
            bouton(br, gl, 0.9);
            break;
          }
          case "path": {
            const sx = Math.max(st, hw);
            if (sx > 0.02) {
              ctx.globalCompositeOperation = "multiply";
              strokeLink(br, gl, 3 + 15 * sx, rgba(ORANGE, 0.1 + 0.26 * sx));
              ctx.globalCompositeOperation = "source-over";
            }
            strokeLink(br, gl, l.w * (1 + 0.4 * sx), rgba(INK, 0.78));
            bouton(br, gl, 0.9);
            if (l.w > 1.6) myelinLink(br, sx, 1);
            break;
          }
          case "cross": {
            ctx.globalCompositeOperation = "multiply";
            strokeLink(br, gl, 4 + 12 * st, rgba(ORANGE, 0.12 + 0.26 * st));
            ctx.globalCompositeOperation = "source-over";
            strokeLink(br, gl, l.w, rgba(INK, 0.78));
            bouton(br, gl, 0.9);
            myelinLink(br, st * gl, 1);
            break;
          }
          case "fill": {
            strokeLink(br, gl, l.w, rgba(INK, 0.5));
            bouton(br, gl, 0.7);
            break;
          }
        }
        ctx.globalAlpha = 1;
      }
      // Autobahn: kräftiger Strich mit Tuschekanten auf der Spur Hippocampus → Cortex
      if (hw > 0.01) {
        for (const l of W.pathLinks) {
          const wd = 2.2 + 5.2 * hw;
          ctx.lineCap = "round";
          strokeLink(l.br, 1, wd + 3, rgba(INK, 0.88 * hw));
          strokeLink(l.br, 1, wd, rgba(ORANGE, 0.96 * hw));
          strokeLink(l.br, 1, wd * 0.28, rgba(AMBER, 0.8 * hw));
        }
      }

      // Neuronen: erst Bäume, dann Zellkörper
      const consol = smooth(0.58, 0.62, p);
      for (const n of W.neurons) {
        if (!inView(n.x - n.reach, n.y - n.reach, n.x + n.reach, n.y + n.reach)) continue;
        const gr = grow(n, p);
        const a = (n.role === "filler" ? 0.62 : 1) * dimOf(n.role, p);
        const ws = n.role === "hc" ? 1 + 0.35 * consol : n.role === "pfc" ? 1 + 0.3 * smooth(0.82, 0.9, p) : 1;
        drawNeuronInk(n, a, gr, ws);
      }
      for (const n of W.neurons) {
        if (!inView(n.x - n.soma.r * 4, n.y - n.soma.r * 4, n.x + n.soma.r * 4, n.y + n.soma.r * 4)) continue;
        const gr = grow(n, p);
        const g = smooth(0.1, 0.5, gr);
        const flash = flashOf(n.events, p);
        let lit: RGB = ORANGE;
        let litAmt = flash;
        let glow = ORANGE;
        if (n.role === "hub") {
          lit = LANGS[n.lang].halo;
          litAmt = Math.max(flash * 0.8, 0.5 * smooth(0.4, 0.46, p));
          glow = LANGS[n.lang].halo;
        } else if (n.role === "assoc") {
          lit = LANGS[n.lang].halo;
          litAmt = Math.max(flash * 0.8, 0.28 * smooth(0.4, 0.46, p));
        } else if (n.role === "amy") {
          lit = EMO;
          glow = EMO;
          litAmt = Math.max(flash, 0.7 * smooth(0.52, 0.57, p));
        } else if (n.role === "hc") {
          lit = AMBER;
          litAmt = Math.max(flash, consol * 0.8);
        } else if (n.role === "pfc" || n.role === "relay") {
          litAmt = Math.max(flash, 0.7 * hw);
        }
        ctx.globalCompositeOperation = "multiply";
        if (flash > 0.02) drawGlow(ctx, n.x, n.y, n.soma.r * 3.2, glow, 0.7 * flash);
        if (n.role === "amy") {
          const wob = 0.5 + 0.5 * Math.sin(time * 2.1);
          drawGlow(ctx, n.x, n.y, n.soma.r * (3.6 + 0.4 * wob), EMO, 0.55 * smooth(0.52, 0.58, p) * (0.7 + 0.3 * wob));
        }
        if (n.role === "hc" && consol > 0.02) drawGlow(ctx, n.x, n.y, n.soma.r * 3.2, AMBER, 0.6 * consol);
        if ((n.role === "pfc" || n.role === "relay") && hw > 0.02) drawGlow(ctx, n.x, n.y, n.soma.r * 2.6, ORANGE, 0.35 * hw);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        drawSomaInk(n.soma, (n.role === "filler" ? 0.7 : 1) * dimOf(n.role, p) * g, lit, litAmt);
        // Flaggenring: jede Sprache bekommt ab der Projektphase ihre Farbe
        if (n.role === "hub") {
          const ring = smooth(0.4, 0.46, p);
          if (ring > 0.01) {
            const L = LANGS[n.lang];
            const gg = ctx.createLinearGradient(n.x - 28, n.y - 28, n.x + 28, n.y + 28);
            gg.addColorStop(0, L.flag[0]);
            gg.addColorStop(0.5, L.flag[1]);
            gg.addColorStop(1, L.flag[2]);
            ctx.beginPath();
            ctx.arc(n.x, n.y, n.soma.r + 6, 0, TAU);
            ctx.strokeStyle = gg;
            ctx.globalAlpha = ring;
            ctx.lineWidth = 3.4;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }

      // Knoten der drei Erklär-Ebenen
      W.aud.forEach((nodes, ci) => {
        const hide = 1 - smooth(0.385, 0.43, p);
        for (const nd of nodes) {
          const a = smooth(nd.appear, nd.appear + 0.03, p) * hide;
          if (a > 0.01 && inView(nd.x - 30, nd.y - 30, nd.x + 30, nd.y + 30)) person(nd.kind, nd.x, nd.y, nd.r, a);
        }
        void ci;
      });

      // Impulse
      for (const l of W.links) {
        if (!inView(l.bbox[0] - 30, l.bbox[1] - 30, l.bbox[2] + 30, l.bbox[3] + 30)) continue;
        const wdt = l.kind === "bond" ? 3.6 : l.kind === "assoc" || l.kind === "aud" ? 2.7 : 3.2;
        for (const t of l.pulses) {
          const u = (p - t) / PD;
          if (u > 0 && u < 1.05) inkPulse(l.br, u * (l.br.len + 30), 46, wdt, 0.95, l.kind === "proj" ? mixRgb(l.lang >= 0 ? LANGS[l.lang].halo : ORANGE, ORANGE_DEEP, 0.4) : ORANGE_DEEP, hw > 0.5 && l.kind === "path");
        }
        for (const t of l.emo) {
          const u = (p - t) / PD;
          if (u > 0 && u < 1.05) inkPulse(l.br, u * (l.br.len + 30), 54, 3.4, 1, EMO);
        }
      }
      // Ruhige Dauerimpulse im fertigen Netz (nur Ambient, abhängig von time)
      const live = smooth(0.94, 0.975, p);
      if (live > 0.01) {
        W.links.forEach((l, i) => {
          if (l.kind === "assoc" || l.kind === "aud" || l.kind === "fill") return;
          const cyc = (time * 0.22 + hash(i * 3.3) * 4) % 4;
          if (cyc < 1) inkPulse(l.br, cyc * (l.br.len + 30), 40, 2.6, 0.7 * live, ORANGE_DEEP);
        });
      }
      // Gefühl: Wellen um die Amygdala
      const amy = W.neurons.find((n) => n.role === "amy");
      if (amy) {
        for (const e of BOND_PULSES) {
          const u = (p - e) / 0.06;
          if (u > 0 && u < 1) {
            ctx.strokeStyle = rgba(EMO, 0.55 * (1 - u));
            ctx.lineWidth = 2.2 * (1 - u) + 0.6;
            ctx.beginPath();
            ctx.arc(amy.x, amy.y, amy.soma.r * (1.6 + 4.2 * u), 0, TAU);
            ctx.stroke();
          }
        }
      }

      // ---- Bildschirmebene ----
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      const topicVis = smooth(0.115, 0.15, p);

      // Themen der vier Sprachen, Assoziationen, Erklär-Ebenen
      W.hubs.forEach((hi, ci) => {
        const hub = W.neurons[hi];
        if (!inView(hub.x - 200, hub.y - 150, hub.x + 200, hub.y + 250)) return;
        const hs = toScreen(cam, hub.x, hub.y);
        const topic = CONTENT[ci].topic;
        const tf = `500 italic ${compact ? 15 : 19}px ${SERIF}`;
        ctx.globalAlpha = Math.min(1, topicVis * smooth(0.12 + ci * 0.008, 0.17 + ci * 0.008, p)) * (0.35 + 0.65 * clusterDim(p));
        text(topic, hs.x, hs.y - (compact ? 33 : 44) * Math.min(1, cam.s * 1.1) - 6, tf, rgba(INK, 0.95), "center");
        ctx.globalAlpha = 1;
        // Assoziationen: bleiben als Erinnerung blass stehen, wenn das Projekt kommt
        const assocFade = 1 - 0.5 * smooth(0.4, 0.46, p) - 0.5 * smooth(0.56, 0.62, p);
        CONTENT[ci].assoc.forEach((as, j) => {
          const a = W.neurons[hi + 1 + j];
          const pa = toScreen(cam, a.x, a.y);
          const lp = sp.assocLabel[j];
          const l = W.links.find((q) => q.kind === "assoc" && q.from === hi && q.to === hi + 1 + j);
          const ap = l ? smooth(l.g1 - 0.02, l.g1 + 0.03, p) : 0;
          noteWord(as.word, as.sketch, pa.x + lp[0], pa.y + lp[1], ap * assocFade, LANGS[ci].halo);
        });
        // Erklär-Ebenen in der Sprache des Clusters
        const audFade = 1 - smooth(0.385, 0.43, p);
        W.aud[ci].forEach((nd, j) => {
          const a = smooth(nd.appear + 0.01, nd.appear + 0.04, p) * audFade;
          if (a <= 0.01) return;
          const ps = toScreen(cam, nd.x, nd.y);
          ctx.globalAlpha = a;
          text(CONTENT[ci].aud[j], ps.x, ps.y + nd.r * cam.s + (compact ? 10 : 12), `italic 500 ${compact ? 10.5 : 12}px ${SERIF}`, rgba(INK, 0.9), "center");
          ctx.globalAlpha = 1;
        });
      });

      // Projektkarten
      for (let ci = 0; ci < 4; ci++) {
        const vis = smooth(0.385 + ci * 0.012, 0.43 + ci * 0.012, p) * (1 - smooth(0.5, 0.55, p));
        drawCard(cam, ci, vis);
      }

      // Regionen beschriften
      callout(cam, sp.calls.hc, labels.hippocampus, labels.hippocampusSub, smooth(0.52, 0.56, p) * (1 - smooth(0.93, 0.95, p)), HC_TINT);
      callout(cam, sp.calls.amy, labels.amygdala, labels.amygdalaSub, smooth(0.53, 0.57, p) * (1 - smooth(0.62, 0.66, p)), EMO);
      callout(cam, sp.calls.pfc, labels.prefrontal, labels.prefrontalSub, smooth(0.64, 0.69, p) * (1 - smooth(0.93, 0.95, p)), PFC_TINT);

      drawChips(cam, p, time);
      drawGraph(p, smooth(0.655, 0.69, p) * (1 - smooth(0.945, 0.965, p)));
      drawStepper(p);

      // Papier-Korn (mittelwertfrei, verschiebt den Randton nicht)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawGrain(ctx, canvas.width, canvas.height, 0.4, frame, "soft-light");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;

      // Ränder: oben und unten läuft die Bühne in flaches Papier aus – die angrenzenden
      // Sektionen sind glatte Verläufe ohne Korn, so entsteht keine sichtbare Kante.
      const edge = Math.min(120, h * 0.14);
      const eg = ctx.createLinearGradient(0, 0, 0, edge);
      eg.addColorStop(0, "rgba(239,224,204,1)");
      eg.addColorStop(1, "rgba(239,224,204,0)");
      ctx.fillStyle = eg;
      ctx.fillRect(0, 0, w, edge);
      const eb = ctx.createLinearGradient(0, h - edge, 0, h);
      eb.addColorStop(0, "rgba(239,224,204,0)");
      eb.addColorStop(1, "rgba(239,224,204,1)");
      ctx.fillStyle = eb;
      ctx.fillRect(0, h - edge, w, edge);
    }

    return { resize, setInsets, draw };
  };
}
