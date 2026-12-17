/**
 * Stadtplan von Lengione – gedruckt wie ein alter Stadtplan: flaches Papier, Haarlinien, keine
 * Verläufe. Der See liegt im Osten wie draußen vor den Fenstern des Rathaussaals; die Lenga mündet
 * an der Altstadt, darüber der Schlossberg mit Weinbergen, im Westen die Neustadt mit dem
 * Hauptbahnhof, im Süden das Talfeld mit Gewerbe, Einfamilienhäusern und Sportpark.
 *
 * Kartenkoordinaten: 1600 × 1000 Einheiten (1 Einheit = 5 m). Gezeichnet wird mit einer
 * Transformation (Maßstab, Ausschnitt): dieselben Funktionen malen die Tischkarte im Raum und die
 * große, zoombare Karte im Stadtparlament. Schrift und Zeichen richten sich danach, wie groß die
 * Karte auf dem Bildschirm erscheint (`ui`). Häuser, Straßen und Bäume entstehen aus festen
 * Zufallszahlen – jede Karte ist dieselbe. Vor dem ersten Zeichnen `loadCoverFonts()` abwarten.
 */
import { DISTRICTS, MEASURES, PARTIES, leaderOf, motionOf, partyOf, statusOf, type DistrictId, type LengioneState, type Variant } from "./lengione";

export const MAP_W = 1600;
export const MAP_H = 1000;

type T = (de: string, en: string) => string;
export type P = [number, number];

const TITLE = "'SR Cinzel', 'Iowan Old Style', Palatino, Georgia, serif";
const ITALIC = "'SR Cormorant', 'Iowan Old Style', Palatino, Georgia, serif";
const SANS = "'SR Josefin', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

// Papier, Tinte, Wasser, Grün
const PAPER = "#F1E8D5";
const HALO = "rgba(243,235,218,0.94)";
const CHIP = "#FBF6EC";
const INK = "#2B211B";
const BROWN = "#5E4A36";
const HOUSE = "#DCCAAD";
const HOUSE_LINE = "#8F7759";
const SPECIAL = "#C7A57C";
const SPECIAL_LINE = "#7E6446";
const WATER = "#B5D0D8";
const WATER_LINE = "#6F98A8";
const WATER_INK = "#3B6577";
const FOREST = "#CBD6AE";
const PARK = "#D3DEB6";
const GREEN_INK = "#4F6436";
const TREE = "#A9BC86";
const VINE = "#DCD9A8";
const YARD = "#ECE3CE";
const ROAD = "#FFFDF6";
const ROAD_MAIN = "#F5DFA8";
const ROAD_CASE = "#B39B78";
const NEW = "#E7C66F";
const ORANGE = "#E8611C";
const RED = "#9B3322";

// ---------------------------------------------------------------------------
// Geometrie
// ---------------------------------------------------------------------------

/** Ufer von Nord nach Süd; östlich davon liegt der Lengiosee */
const SHORE: P[] = [
  [1150, -20], [1150, 0], [1138, 60], [1120, 130], [1100, 200], [1092, 260], [1075, 310], [1062, 345], [1070, 372], [1098, 384], [1112, 410],
  [1105, 450], [1115, 500], [1140, 540], [1158, 590], [1150, 640], [1146, 690], [1165, 740], [1190, 790], [1205, 840], [1228, 900], [1246, 950], [1262, 1000], [1266, 1020],
];
const LAKE: P[] = [...SHORE, [1640, 1020], [1640, -20]];
const ISLAND: P[] = [[1385, 285], [1420, 270], [1452, 282], [1460, 305], [1432, 323], [1398, 318]];
const RIVER: P[] = [[-20, 186], [0, 190], [90, 205], [170, 232], [250, 262], [330, 285], [410, 300], [490, 306], [560, 318], [630, 338], [700, 352], [770, 362], [840, 372], [905, 380], [960, 378], [1010, 372], [1068, 360]];
const RIVER_W = 14;
const RAIL: P[] = [[-20, 642], [0, 640], [150, 628], [300, 612], [430, 596], [520, 590], [610, 592], [700, 600], [790, 615], [870, 640], [940, 680], [1000, 730], [1060, 790], [1110, 850], [1150, 910], [1178, 980], [1186, 1020]];

/** Wahlkreise (gemeinsame Ecken, damit die Grenzen sauber aneinanderliegen) */
export const DISTRICT_POLY: Record<DistrictId, P[]> = {
  schlossberg: [[560, -20], [1160, -20], [1150, 0], [1138, 60], [1120, 130], [1100, 200], [1092, 260], [1075, 310], [1040, 330], [980, 345], [900, 340], [820, 330], [740, 315], [660, 290], [600, 250], [570, 170]],
  altstadt: [[740, 315], [820, 330], [900, 340], [980, 345], [1040, 330], [1075, 310], [1110, 300], [1150, 400], [1136, 500], [1100, 502], [1040, 532], [962, 548], [900, 548], [868, 548], [830, 522], [800, 500], [776, 470], [762, 420], [742, 360]],
  seeufer: [[962, 548], [1040, 532], [1100, 502], [1136, 500], [1200, 560], [1210, 700], [1260, 860], [1300, 1020], [1000, 1020], [1010, 930], [1020, 860], [1002, 790], [984, 720], [964, 640]],
  neustadt: [[-20, -20], [560, -20], [570, 170], [600, 250], [660, 290], [740, 315], [742, 360], [762, 420], [776, 470], [800, 500], [830, 522], [868, 548], [840, 590], [800, 618], [790, 615], [700, 600], [610, 592], [520, 590], [430, 596], [300, 612], [150, 628], [0, 640], [-20, 642]],
  talfeld: [[-20, 642], [0, 640], [150, 628], [300, 612], [430, 596], [520, 590], [610, 592], [700, 600], [790, 615], [800, 618], [840, 590], [868, 548], [900, 548], [962, 548], [964, 640], [984, 720], [1002, 790], [1020, 860], [1010, 930], [1000, 1020], [-20, 1020]],
};

/** Beschriftung je Wahlkreis (Grundlinie des Namens) */
const DISTRICT_LABEL: Record<DistrictId, P> = {
  schlossberg: [748, 100],
  altstadt: [992, 514],
  seeufer: [1088, 884],
  neustadt: [262, 120],
  talfeld: [300, 812],
};

interface Road {
  id: string;
  name?: [string, string];
  pts: P[];
  w: number;
  main?: boolean;
  /** Abschnitt (Index) für den Straßennamen */
  label?: number;
}
const ROADS: Road[] = [
  { id: "see", name: ["Seestraße", "Lake Road"], main: true, w: 7, label: 13, pts: [[1124, -20], [1120, 0], [1108, 70], [1090, 140], [1072, 210], [1062, 270], [1048, 312], [1046, 350], [1052, 396], [1080, 424], [1090, 470], [1100, 520], [1122, 568], [1128, 630], [1124, 690], [1142, 745], [1166, 800], [1184, 860], [1204, 922], [1222, 1020]] },
  { id: "bahnhof", name: ["Bahnhofstraße", "Station Road"], main: true, w: 7, label: 2, pts: [[560, 574], [640, 540], [720, 506], [800, 480], [860, 461], [902, 450]] },
  { id: "tal", name: ["Talstraße", "Valley Road"], main: true, w: 7, label: 5, pts: [[905, 470], [890, 504], [862, 560], [804, 638], [724, 700], [622, 760], [500, 822], [360, 882], [200, 934], [0, 984], [-20, 990]] },
  { id: "berg", name: ["Bergstraße", "Castle Road"], w: 4.6, label: 4, pts: [[918, 440], [926, 402], [936, 362], [950, 322], [924, 290], [966, 254], [938, 214], [930, 186]] },
  { id: "nord", name: ["Nordallee", "North Avenue"], main: true, w: 6, label: 2, pts: [[-20, 444], [0, 444], [200, 447], [380, 452], [560, 470], [700, 482], [800, 480]] },
  { id: "west", name: ["Westring", "West Ring"], main: true, w: 6, label: 6, pts: [[382, -20], [380, 0], [370, 120], [380, 250], [398, 380], [410, 500], [400, 600], [382, 720], [362, 880], [354, 1020]] },
  { id: "gewerbe", name: ["Gewerbestraße", "Works Road"], w: 4.6, label: 1, pts: [[402, 640], [440, 690], [560, 706], [690, 690], [760, 668]] },
  { id: "schule", w: 4, pts: [[724, 700], [741, 722]] },
  { id: "sport", w: 4, pts: [[562, 791], [556, 838]] },
  { id: "hafen", w: 4, pts: [[952, 452], [1010, 430], [1052, 404]] },
];
const PROMENADE: P[] = [[1105, 520], [1132, 560], [1140, 630], [1136, 690], [1154, 742], [1180, 796], [1197, 850], [1218, 912], [1236, 990]];

/** Sonderbauten (Mitte, Breite, Höhe, Drehung) */
interface Lm {
  id: string;
  c: P;
  w: number;
  h: number;
  r?: number;
}
const LANDMARKS: Lm[] = [
  { id: "rathaus", c: [904, 434], w: 18, h: 10, r: -0.25 },
  { id: "kirche", c: [962, 398], w: 16, h: 8, r: -0.2 },
  { id: "bibliothek", c: [936, 470], w: 12, h: 9, r: -0.25 },
  { id: "kaufhaus", c: [868, 468], w: 17, h: 11, r: -0.32 },
  { id: "bahnhof", c: [524, 574], w: 36, h: 9, r: -0.04 },
  { id: "schule", c: [766, 744], w: 28, h: 16, r: 0.3 },
  { id: "krankenhaus", c: [300, 186], w: 26, h: 16, r: 0.18 },
];
const MARKT: P[] = [[884, 440], [922, 430], [930, 462], [892, 472]];
const KIRCHPLATZ: P[] = [[948, 404], [978, 398], [984, 420], [954, 426]];
const BAHNHOFSPLATZ: P[] = [[548, 520], [602, 514], [606, 548], [552, 554]];
const HOF: P[] = rectPts([598, 500], 26, 20, -0.13);
const SCHULHOF: P[] = [[738, 724], [826, 690], [846, 738], [758, 776]];
const SEEWIESE: P[] = [[1098, 740], [1130, 733], [1138, 772], [1106, 782]];
const STADTPARK: P[] = [[168, 326], [318, 318], [330, 392], [180, 404]];
const FRIEDHOF: P[] = [[118, 482], [220, 476], [224, 540], [124, 546]];
const SPORTPARK: P[] = [[468, 846], [612, 826], [622, 906], [478, 924]];
const SCHLOSSPARK: P[] = [[862, 118], [952, 100], [1004, 128], [1010, 196], [948, 222], [880, 210]];
const STRANDBAD: P[] = [[1170, 868], [1206, 856], [1232, 930], [1196, 944]];
const FOREST_NW: P[] = [[-20, -20], [160, -20], [148, 50], [124, 120], [70, 170], [-20, 186]];
const FOREST_N: P[] = [[560, -20], [760, -20], [740, 30], [640, 48], [575, 40]];
const FIELDS: P[] = [[-20, 740], [150, 732], [168, 852], [158, 1020], [-20, 1020]];
const VINEYARD: P[] = [[640, 232], [760, 250], [860, 262], [908, 246], [956, 236], [1030, 252], [1056, 296], [1036, 322], [960, 336], [880, 330], [800, 320], [720, 304], [660, 280]];
const CASTLE: P = [930, 162];

/** Grundfläche der Maßnahmen (für Bau, Vorschau und Zeichen) */
interface Foot {
  c: P;
  w: number;
  h: number;
  r: number;
  ellipse?: boolean;
}
const FOOT: Record<string, Foot[]> = {
  kunstrasen: [{ c: [518, 880], w: 30, h: 19, r: -0.12 }],
  bibliothek: [{ c: [936, 470], w: 12, h: 9, r: -0.25 }],
  gruen: [
    { c: [598, 500], w: 22, h: 16, r: -0.13, ellipse: true },
    { c: [966, 412], w: 24, h: 15, r: -0.2, ellipse: true },
    { c: [1118, 757], w: 24, h: 17, r: 0.3, ellipse: true },
  ],
  innovation: [{ c: [868, 468], w: 17, h: 11, r: -0.32 }],
  livemusik: [{ c: [1178, 616], w: 14, h: 9, r: 0.05 }],
  kino: [{ c: [577, 534], w: 24, h: 15, r: -0.08 }],
  sporthalle: [{ c: [812, 714], w: 28, h: 18, r: 0.3 }],
};
/** Radwege: Abschnitte der drei Straßen (Kompromiss ohne Talstraße) und je ein Zeichen */
const BIKE: { road: string; from: number; to: number; mark: P }[] = [
  { road: "see", from: 7, to: 19, mark: [1124, 690] },
  { road: "bahnhof", from: 0, to: 5, mark: [720, 506] },
  { road: "tal", from: 0, to: 8, mark: [360, 882] },
];

// --- Hilfsfunktionen --------------------------------------------------------

export function inPoly([x, y]: P, poly: P[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distSeg([px, py]: P, [ax, ay]: P, [bx, by]: P) {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
function distLine(p: P, line: P[]) {
  let d = Infinity;
  for (let i = 1; i < line.length; i++) d = Math.min(d, distSeg(p, line[i - 1], line[i]));
  return d;
}
/** Schnittpunkt zweier Strecken */
function cross(a: P, b: P, c: P, d: P): P | null {
  const r = [b[0] - a[0], b[1] - a[1]];
  const s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + t * r[0], a[1] + t * r[1]] : null;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function rectPts(c: P, w: number, h: number, r = 0): P[] {
  const cs = Math.cos(r);
  const sn = Math.sin(r);
  return ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as P[]).map(([x, y]) => [c[0] + x * cs - y * sn, c[1] + x * sn + y * cs]);
}

/** Wahlkreis an einem Kartenpunkt (im See: keiner) */
export function districtAt(p: P): DistrictId | null {
  if (p[0] < 0 || p[1] < 0 || p[0] > MAP_W || p[1] > MAP_H || inPoly(p, LAKE) || inPoly(p, ISLAND)) return null;
  for (const d of DISTRICTS) if (inPoly(p, DISTRICT_POLY[d.id])) return d.id;
  return null;
}

/** Mittelpunkt einer Maßnahme (für das Hinführen der Karte) */
export function siteOf(id: string): P | null {
  const f = FOOT[id];
  if (f?.length) return f.length === 1 ? f[0].c : [f.reduce((a, x) => a + x.c[0], 0) / f.length, f.reduce((a, x) => a + x.c[1], 0) / f.length];
  if (id === "radwege") return [880, 640];
  return null;
}

/** Glatter Pfad durch Punkte (Catmull-Rom), offen oder geschlossen */
function smooth(g: CanvasPath, pts: P[], closed = false) {
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  g.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) g.closePath();
}
function poly(g: CanvasPath, pts: P[]) {
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
}

// ---------------------------------------------------------------------------
// Bebauung (einmal erzeugt, dann als Pfade zwischengespeichert)
// ---------------------------------------------------------------------------

type Kind = "old" | "block" | "slab" | "rows" | "villa" | "suburb" | "industry" | "mixed";
interface Zone {
  kind: Kind;
  poly: P[];
  cell: [number, number];
  street: number;
  jitter: number;
  angle: number;
  seed: number;
}
const ZONES: Zone[] = [
  { kind: "old", seed: 11, cell: [24, 20], street: 3, jitter: 3.4, angle: -0.26, poly: [[800, 398], [870, 394], [960, 398], [1030, 392], [1058, 408], [1080, 452], [1072, 500], [1000, 524], [900, 530], [830, 510], [798, 462]] },
  { kind: "old", seed: 12, cell: [22, 18], street: 3, jitter: 3, angle: 0.12, poly: [[792, 332], [900, 342], [980, 346], [1044, 332], [1060, 350], [1044, 364], [960, 368], [880, 364], [806, 356]] },
  { kind: "block", seed: 13, cell: [44, 34], street: 5, jitter: 1.2, angle: -0.13, poly: [[432, 336], [560, 332], [680, 352], [760, 396], [790, 470], [720, 502], [620, 536], [470, 560], [430, 480]] },
  { kind: "block", seed: 23, cell: [40, 32], street: 5, jitter: 1.2, angle: -0.35, poly: [[616, 566], [700, 532], [800, 497], [876, 470], [892, 490], [862, 556], [808, 624], [704, 600], [616, 590]] },
  { kind: "slab", seed: 14, cell: [50, 40], street: 5, jitter: 0.6, angle: 0.09, poly: [[54, 300], [380, 306], [398, 420], [404, 560], [250, 592], [70, 604], [52, 450]] },
  { kind: "rows", seed: 15, cell: [40, 26], street: 4, jitter: 1.6, angle: 0.22, poly: [[150, 62], [540, 42], [558, 170], [598, 238], [500, 280], [330, 262], [170, 228]] },
  { kind: "villa", seed: 16, cell: [36, 30], street: 4, jitter: 4, angle: 0.32, poly: [[1000, 26], [1122, 18], [1106, 140], [1084, 238], [1052, 296], [1000, 298], [992, 200]] },
  { kind: "villa", seed: 17, cell: [34, 28], street: 4, jitter: 4, angle: -0.3, poly: [[600, 160], [700, 138], [772, 220], [700, 264], [622, 244]] },
  { kind: "villa", seed: 18, cell: [36, 30], street: 4, jitter: 4, angle: 0, poly: [[760, 46], [862, 44], [870, 108], [780, 122], [748, 92]] },
  { kind: "mixed", seed: 19, cell: [34, 28], street: 4.5, jitter: 2, angle: 0.34, poly: [[966, 552], [1104, 520], [1136, 560], [1142, 700], [1172, 820], [1202, 930], [1216, 1000], [1000, 1000], [976, 900], [986, 760], [966, 650]] },
  { kind: "mixed", seed: 22, cell: [34, 28], street: 4.5, jitter: 2, angle: 0.34, poly: [[880, 556], [960, 552], [964, 640], [944, 682], [876, 644], [866, 600]] },
  { kind: "industry", seed: 20, cell: [70, 50], street: 6, jitter: 1, angle: 0.05, poly: [[178, 654], [520, 624], [660, 632], [720, 652], [660, 712], [540, 732], [380, 742], [228, 734], [168, 706]] },
  { kind: "suburb", seed: 21, cell: [56, 30], street: 4.5, jitter: 2, angle: -0.08, poly: [[162, 752], [460, 750], [700, 722], [860, 652], [950, 700], [960, 830], [930, 1000], [600, 1000], [300, 1000], [162, 1000]] },
];

const OPEN_AREAS = [MARKT, KIRCHPLATZ, BAHNHOFSPLATZ, HOF, SCHULHOF, SEEWIESE, STADTPARK, FRIEDHOF, SPORTPARK, SCHLOSSPARK, STRANDBAD, FOREST_NW, FOREST_N, FIELDS, VINEYARD];

/** Darf hier gebaut werden? (kein Wasser, keine Straße, kein Platz, Park oder Sonderbau) */
function free(p: P, pad = 0) {
  if (inPoly(p, LAKE) || inPoly(p, ISLAND)) return false;
  if (distLine(p, RIVER) < RIVER_W / 2 + 4 + pad) return false;
  if (distLine(p, RAIL) < 6 + pad) return false;
  for (const r of ROADS) if (distLine(p, r.pts) < r.w / 2 + 2.6 + pad) return false;
  for (const a of OPEN_AREAS) if (inPoly(p, a)) return false;
  for (const l of LANDMARKS) if (Math.hypot(p[0] - l.c[0], p[1] - l.c[1]) < Math.max(l.w, l.h) / 2 + 4) return false;
  if (Math.hypot(p[0] - CASTLE[0], p[1] - CASTLE[1]) < 30) return false;
  return true;
}

interface Geo {
  houses: Path2D;
  shadows: Path2D;
  streets: Path2D;
  trees: Path2D;
  gardens: Path2D;
  grain: Path2D;
  contours: Path2D;
  vines: Path2D;
  vinePaths: Path2D;
  fields: [Path2D, string][];
  furrows: Path2D;
  count: number;
}
let geo: Geo | null = null;

function geometry(): Geo {
  if (geo) return geo;
  const houses: P[][] = [];
  const streets: [P, P][] = [];
  const trees: P[] = [];
  const gardens: P[][] = [];
  for (const z of ZONES) {
    const r = rng(z.seed * 7919);
    const cs = Math.cos(z.angle);
    const sn = Math.sin(z.angle);
    const toW = (u: number, v: number): P => [u * cs - v * sn, u * sn + v * cs];
    const toL = ([x, y]: P): P => [x * cs + y * sn, -x * sn + y * cs];
    const loc = z.poly.map(toL);
    const u0 = Math.min(...loc.map((p) => p[0])) - z.cell[0];
    const u1 = Math.max(...loc.map((p) => p[0])) + z.cell[0];
    const v0 = Math.min(...loc.map((p) => p[1])) - z.cell[1];
    const v1 = Math.max(...loc.map((p) => p[1])) + z.cell[1];
    const nu = Math.ceil((u1 - u0) / z.cell[0]);
    const nv = Math.ceil((v1 - v0) / z.cell[1]);
    // Gitterknoten mit Versatz (Altstadt: krumm, Neustadt: gerade)
    const node: P[][] = [];
    for (let i = 0; i <= nu; i++) {
      node.push([]);
      for (let j = 0; j <= nv; j++) node[i].push(toW(u0 + i * z.cell[0] + (r() - 0.5) * 2 * z.jitter, v0 + j * z.cell[1] + (r() - 0.5) * 2 * z.jitter));
    }
    const inside = (p: P) => inPoly(p, z.poly);
    // Straßen: Gitterkanten, deren Mitte im Gebiet liegt
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        for (const [a, b] of [
          [node[i][j], i < nu ? node[i + 1][j] : null],
          [node[i][j], j < nv ? node[i][j + 1] : null],
        ] as [P, P | null][]) {
          if (!b) continue;
          const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (inside(m) && free(m, -2)) streets.push([a, b]);
        }
      }
    // Blöcke füllen
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const q: P[] = [node[i][j], node[i + 1][j], node[i + 1][j + 1], node[i][j + 1]];
        const c: P = [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];
        if (!inside(c)) continue;
        // Block um die halbe Straßenbreite einziehen
        const blk = q.map(([x, y]) => {
          const dx = c[0] - x;
          const dy = c[1] - y;
          const k = (z.street * 0.75) / (Math.hypot(dx, dy) || 1);
          return [x + dx * k, y + dy * k] as P;
        });
        fillBlock(z, blk, c, r, houses, trees, gardens);
      }
  }
  // Bäume: Wälder, Parks, Schlosspark
  const tr = rng(4242);
  for (const [area, step] of [
    [FOREST_NW, 5.2],
    [FOREST_N, 5.2],
    [SCHLOSSPARK, 5.6],
    [STADTPARK, 9],
    [FRIEDHOF, 10],
    [SEEWIESE, 9],
  ] as [P[], number][]) {
    const xs = area.map((p) => p[0]);
    const ys = area.map((p) => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += step)
      for (let y = Math.min(...ys); y < Math.max(...ys); y += step * 0.86) {
        const p: P = [x + (tr() - 0.5) * step * 0.9, y + (tr() - 0.5) * step * 0.9];
        if (inPoly(p, area) && !inPoly(p, LAKE) && distLine(p, RIVER) > RIVER_W / 2 + 2 && !ROADS.some((rd) => distLine(p, rd.pts) < rd.w / 2 + 2) && Math.hypot(p[0] - CASTLE[0], p[1] - CASTLE[1]) > 22) trees.push(p);
      }
  }
  // Bäume entlang der Promenade
  for (let i = 1; i < PROMENADE.length; i++) {
    const [a, b] = [PROMENADE[i - 1], PROMENADE[i]];
    const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9);
    for (let k = 0; k < n; k++) {
      const p: P = [a[0] + ((b[0] - a[0]) * k) / n + 5, a[1] + ((b[1] - a[1]) * k) / n];
      if (!inPoly(p, LAKE)) trees.push(p);
    }
  }

  const P2 = () => new Path2D();
  const g: Geo = { houses: P2(), shadows: P2(), streets: P2(), trees: P2(), gardens: P2(), grain: P2(), contours: P2(), vines: P2(), vinePaths: P2(), fields: [], furrows: P2(), count: houses.length };
  for (const h of houses) {
    poly(g.houses, h);
    poly(
      g.shadows,
      h.map(([x, y]) => [x + 0.7, y + 0.9] as P),
    );
  }
  for (const [a, b] of streets) {
    g.streets.moveTo(a[0], a[1]);
    g.streets.lineTo(b[0], b[1]);
  }
  for (const [x, y] of trees) {
    g.trees.moveTo(x + 2.1, y);
    g.trees.arc(x, y, 2.1, 0, Math.PI * 2);
  }
  for (const q of gardens) poly(g.gardens, q);
  // Papierkorn
  const pr = rng(77);
  for (let i = 0; i < 2600; i++) g.grain.rect(pr() * MAP_W, pr() * MAP_H, 1.2, 1.2);
  // Höhenlinien am Schlossberg und am Nordhang
  const hr = rng(31);
  for (const [cx, cy, n] of [
    [CASTLE[0], CASTLE[1], 6],
    [760, 40, 4],
  ] as [number, number, number][])
    for (let k = 1; k <= n; k++) {
      const ring: P[] = [];
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        const rr = k * 26 * (1 + (hr() - 0.5) * 0.18);
        ring.push([cx + Math.cos(ang) * rr * 1.5, cy + Math.sin(ang) * rr]);
      }
      smooth(g.contours, ring, true);
    }
  // Felder: Flickenteppich mit Furchen
  const fr = rng(55);
  const tones = ["#E6DDB8", "#DCD9AE", "#E9E0C2", "#D8DDB2"];
  const tile: Record<string, Path2D> = {};
  for (let x = -20; x < 170; x += 34)
    for (let y = 730; y < 1020; y += 30) {
      const tone = tones[Math.floor(fr() * 4)];
      (tile[tone] ??= P2()).rect(x + 0.8, y + 0.8, 32.4, 28.4);
      const vert = fr() < 0.5;
      for (let k = 3; k < (vert ? 32 : 28); k += 3) {
        if (vert) {
          g.furrows.moveTo(x + k, y + 1);
          g.furrows.lineTo(x + k, y + 29);
        } else {
          g.furrows.moveTo(x + 1, y + k);
          g.furrows.lineTo(x + 33, y + k);
        }
      }
    }
  g.fields = Object.entries(tile).map(([c, p]) => [p, c]);
  // Weinberge: Parzellen mit Rebzeilen hangabwärts
  const vr = rng(66);
  for (let x = 630; x < 1070; x += 26) {
    const ang = 0.35 + (vr() - 0.5) * 0.5;
    const slope = Math.tan(ang) * 130;
    for (let k = -60; k < 60; k += 2.6) {
      // Zeile auf die Parzelle [x+1, x+25] zuschneiden
      const x0 = x + k;
      const x1 = x0 + slope;
      const t0 = Math.max(0, Math.min(1, (x + 1 - x0) / (x1 - x0 || 1)));
      const t1 = Math.max(0, Math.min(1, (x + 25 - x0) / (x1 - x0 || 1)));
      const [ta, tb] = t0 < t1 ? [t0, t1] : [t1, t0];
      if (tb - ta < 0.01) continue;
      g.vines.moveTo(x0 + (x1 - x0) * ta, 220 + 130 * ta);
      g.vines.lineTo(x0 + (x1 - x0) * tb, 220 + 130 * tb);
    }
    g.vinePaths.moveTo(x, 220);
    g.vinePaths.lineTo(x, 350);
  }
  geo = g;
  return g;
}

function fillBlock(z: Zone, blk: P[], c: P, r: () => number, houses: P[][], trees: P[], gardens: P[][]) {
  const edge = (a: P, b: P, depth: [number, number], parcel: [number, number], gap: number, skip = 0) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / L;
    const uy = (b[1] - a[1]) / L;
    // nach innen zeigende Normale
    let nx = -uy;
    let ny = ux;
    if ((c[0] - (a[0] + b[0]) / 2) * nx + (c[1] - (a[1] + b[1]) / 2) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    let s = 0.8;
    while (s < L - 1.5) {
      const len = Math.min(L - 0.8 - s, parcel[0] + r() * (parcel[1] - parcel[0]));
      if (len < parcel[0] * 0.6) break;
      if (r() >= skip) {
        const d = depth[0] + r() * (depth[1] - depth[0]);
        const p0: P = [a[0] + ux * s, a[1] + uy * s];
        const p1: P = [a[0] + ux * (s + len), a[1] + uy * (s + len)];
        const hc: P = [(p0[0] + p1[0]) / 2 + (nx * d) / 2, (p0[1] + p1[1]) / 2 + (ny * d) / 2];
        if (free(hc) && inPoly(hc, z.poly)) houses.push([p0, p1, [p1[0] + nx * d, p1[1] + ny * d], [p0[0] + nx * d, p0[1] + ny * d]]);
      }
      s += len + gap;
    }
  };
  const edges: [P, P][] = blk.map((p, i) => [p, blk[(i + 1) % 4]]);
  const lens = edges.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  const long = lens[0] + lens[2] > lens[1] + lens[3] ? [0, 2] : [1, 3];
  switch (z.kind) {
    case "old":
      for (const [a, b] of edges) edge(a, b, [5.5, 8], [4.5, 8], 0.25, 0.04);
      break;
    case "block":
      for (const [a, b] of edges) edge(a, b, [7, 9], [9, 15], 0.3, 0.08);
      if (r() < 0.6) trees.push(c);
      break;
    case "mixed":
      for (const [a, b] of edges) edge(a, b, [8, 11], [9, 16], 1.2, 0.22);
      if (r() < 0.5) trees.push([c[0] + (r() - 0.5) * 6, c[1] + (r() - 0.5) * 6]);
      break;
    case "rows":
      for (const k of long) edge(edges[k][0], edges[k][1], [5, 6.5], [4.6, 5.6], 0.35, 0.06);
      gardens.push(blk);
      break;
    case "suburb": {
      for (const k of long) {
        const [a, b] = edges[k];
        // Einzelhäuser mit Abstand, etwas vom Gehweg zurück
        const L = lens[k];
        const ux = (b[0] - a[0]) / L;
        const uy = (b[1] - a[1]) / L;
        let nx = -uy;
        let ny = ux;
        if ((c[0] - (a[0] + b[0]) / 2) * nx + (c[1] - (a[1] + b[1]) / 2) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        for (let s = 3; s < L - 6; s += 9 + r() * 2.5) {
          const w = 5.5 + r() * 1.5;
          const d = 5 + r() * 1.5;
          const p0: P = [a[0] + ux * s + nx * 2.2, a[1] + uy * s + ny * 2.2];
          const hc: P = [p0[0] + (ux * w + nx * d) / 2, p0[1] + (uy * w + ny * d) / 2];
          if (r() > 0.05 && free(hc) && inPoly(hc, z.poly)) houses.push([p0, [p0[0] + ux * w, p0[1] + uy * w], [p0[0] + ux * w + nx * d, p0[1] + uy * w + ny * d], [p0[0] + nx * d, p0[1] + ny * d]]);
          if (r() < 0.35) trees.push([hc[0] + nx * 7, hc[1] + ny * 7]);
        }
      }
      gardens.push(blk);
      break;
    }
    case "villa": {
      gardens.push(blk);
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const hc: P = [c[0] + (r() - 0.5) * 16, c[1] + (r() - 0.5) * 12];
        if (!free(hc) || !inPoly(hc, z.poly)) continue;
        houses.push(rectPts(hc, 8 + r() * 5, 7 + r() * 3, z.angle + (r() - 0.5) * 0.5));
        for (let q = 0; q < 3; q++) trees.push([hc[0] + (r() - 0.5) * 22, hc[1] + (r() - 0.5) * 20]);
      }
      break;
    }
    case "slab": {
      const [a, b] = edges[long[0]];
      const [d0, d1] = [blk[(long[0] + 3) % 4], blk[(long[0] + 2) % 4]];
      const n = 2 + (r() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n;
        const p0: P = [a[0] + (d0[0] - a[0]) * f, a[1] + (d0[1] - a[1]) * f];
        const p1: P = [b[0] + (d1[0] - b[0]) * f, b[1] + (d1[1] - b[1]) * f];
        const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        const hc: P = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        if (free(hc) && inPoly(hc, z.poly)) houses.push(rectPts(hc, L * (0.62 + r() * 0.2), 6.5, ang));
      }
      gardens.push(blk);
      for (let q = 0; q < 3; q++) trees.push([c[0] + (r() - 0.5) * 30, c[1] + (r() - 0.5) * 24]);
      break;
    }
    case "industry": {
      const n = r() < 0.45 ? 2 : 1;
      const [a, b] = edges[long[0]];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let k = 0; k < n; k++) {
        const off = n === 1 ? 0 : (k - 0.5) * 22;
        const hc: P = [c[0] - Math.sin(ang) * off, c[1] + Math.cos(ang) * off];
        if (free(hc) && inPoly(hc, z.poly)) houses.push(rectPts(hc, 30 + r() * 22, n === 1 ? 22 + r() * 10 : 15 + r() * 4, ang));
      }
      break;
    }
  }
}

// ---------------------------------------------------------------------------
// Ansicht, Schrift
// ---------------------------------------------------------------------------

export interface MapView {
  /** Bildpunkte je Karteneinheit (ohne Gerätepixel) */
  scale: number;
  /** linke obere Ecke des Ausschnitts (Karteneinheiten) */
  ox: number;
  oy: number;
  /** Gerätepixel je Bildpunkt */
  dpr?: number;
  /** wie groß die Karte auf dem Bildschirm erscheint (Bildschirmpixel je Einheit); Standard: scale */
  ui?: number;
}

export interface MapState {
  t: T;
  state: LengioneState;
  selected?: string | null;
  variant?: Variant;
  /** Färbung: Mehrheit je Wahlkreis oder Zustimmung zur gewählten Maßnahme */
  mode?: "majority" | "approval";
  /** gewählter Ort für einen eigenen Vorschlag */
  pick?: P | null;
  /** hervorgehobener Wahlkreis */
  district?: DistrictId | null;
}

function setView(g: CanvasRenderingContext2D, v: MapView) {
  const k = v.scale * (v.dpr ?? 1);
  g.setTransform(k, 0, 0, k, -v.ox * k, -v.oy * k);
}
const uiOf = (v: MapView) => v.ui ?? v.scale;
/** Größe in Karteneinheiten: Grundmaß, auf dem Bildschirm aber zwischen min und max Pixeln */
function fit(v: MapView, units: number, minPx: number, maxPx: number) {
  const u = uiOf(v);
  return Math.max(minPx / u, Math.min(maxPx / u, units));
}
/** Haarlinie: höchstens 0,35 Einheiten, beim Hineinzoomen etwa ein Bildpunkt */
const hairOf = (v: MapView) => Math.min(0.35, 1 / v.scale);

function setTrack(g: CanvasRenderingContext2D, px: number) {
  if ("letterSpacing" in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
}

interface TextOpt {
  face?: "sans" | "italic" | "title";
  color?: string;
  /** Sperrung in em */
  track?: number;
  rot?: number;
  halo?: boolean;
  align?: CanvasTextAlign;
  base?: CanvasTextBaseline;
}
function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, o: TextOpt = {}) {
  g.save();
  g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  const face = o.face ?? "sans";
  g.font = face === "title" ? `700 ${size}px ${TITLE}` : face === "italic" ? `italic 500 ${size}px ${ITALIC}` : `600 ${size}px ${SANS}`;
  g.textAlign = o.align ?? "center";
  g.textBaseline = o.base ?? "middle";
  setTrack(g, (o.track ?? 0) * size);
  if (o.halo !== false) {
    g.lineJoin = "round";
    g.strokeStyle = HALO;
    g.lineWidth = size * 0.32;
    g.strokeText(s, 0, 0);
  }
  g.fillStyle = o.color ?? INK;
  g.fillText(s, 0, 0);
  g.restore();
}

// ---------------------------------------------------------------------------
// Zeichnen
// ---------------------------------------------------------------------------

/** Gelände, Straßen, Häuser, Bahn, Hauptstraßen */
export function drawBase(g: CanvasRenderingContext2D, v: MapView) {
  const b = geometry();
  const hair = hairOf(v);
  setView(g, v);
  g.fillStyle = PAPER;
  g.fillRect(-40, -40, MAP_W + 80, MAP_H + 80);
  g.fillStyle = "rgba(120,90,50,0.05)";
  g.fill(b.grain);
  g.lineJoin = "round";
  g.lineCap = "round";

  g.strokeStyle = "rgba(150,115,70,0.28)";
  g.lineWidth = Math.max(hair, 0.45);
  g.stroke(b.contours);

  const area = (pts: P[], color: string, smoothIt = true) => {
    g.beginPath();
    if (smoothIt) smooth(g, pts, true);
    else poly(g, pts);
    g.fillStyle = color;
    g.fill();
  };
  area(FOREST_NW, FOREST);
  area(FOREST_N, FOREST);
  area(SCHLOSSPARK, FOREST);
  area(STADTPARK, PARK, false);
  area(FRIEDHOF, "#D6DCBE", false);
  area(SPORTPARK, PARK, false);
  area(SEEWIESE, PARK, false);
  area(SCHULHOF, YARD, false);
  area(HOF, YARD, false);
  for (const [p, c] of b.fields) {
    g.fillStyle = c;
    g.fill(p);
  }
  g.strokeStyle = "rgba(140,120,70,0.25)";
  g.lineWidth = hair;
  g.stroke(b.furrows);
  // Weinberge
  g.save();
  g.beginPath();
  smooth(g, VINEYARD, true);
  g.clip();
  g.fillStyle = VINE;
  g.fillRect(620, 220, 460, 130);
  g.strokeStyle = "rgba(110,120,60,0.5)";
  g.lineWidth = Math.max(hair, 0.35);
  g.stroke(b.vines);
  g.strokeStyle = "rgba(255,253,246,0.9)";
  g.lineWidth = 1.2;
  g.stroke(b.vinePaths);
  g.restore();

  g.fillStyle = "rgba(205,214,170,0.45)";
  g.fill(b.gardens);

  // Nebenstraßen
  g.strokeStyle = "rgba(179,155,120,0.4)";
  g.lineWidth = 4.1;
  g.stroke(b.streets);
  g.strokeStyle = ROAD;
  g.lineWidth = 3.2;
  g.stroke(b.streets);

  // Plätze
  for (const pl of [MARKT, KIRCHPLATZ, BAHNHOFSPLATZ]) {
    g.beginPath();
    poly(g, pl);
    g.fillStyle = "#F7F0DE";
    g.fill();
    g.strokeStyle = "rgba(156,133,102,0.6)";
    g.lineWidth = hair;
    g.stroke();
  }
  g.save();
  g.beginPath();
  poly(g, MARKT);
  g.clip();
  g.strokeStyle = "rgba(156,133,102,0.25)";
  g.lineWidth = hair;
  g.beginPath();
  for (let k = 860; k < 960; k += 3) {
    g.moveTo(k, 420);
    g.lineTo(k - 20, 480);
  }
  g.stroke();
  g.restore();

  // Häuser: feiner Schatten nach Südosten, dann Fläche mit Kontur
  g.fillStyle = "rgba(120,95,60,0.22)";
  g.fill(b.shadows);
  g.fillStyle = HOUSE;
  g.fill(b.houses);
  g.strokeStyle = HOUSE_LINE;
  g.lineWidth = hair;
  g.stroke(b.houses);

  // Sonderbauten
  for (const l of LANDMARKS) {
    const pts = rectPts(l.c, l.w, l.h, l.r ?? 0);
    g.beginPath();
    poly(g, pts);
    g.fillStyle = l.id === "kaufhaus" ? "#E4D6BD" : SPECIAL;
    g.fill();
    g.strokeStyle = SPECIAL_LINE;
    g.lineWidth = Math.max(hair, 0.4);
    g.stroke();
    if (l.id === "kaufhaus") {
      // leer: schraffiert
      g.save();
      g.clip();
      g.strokeStyle = "rgba(126,100,70,0.55)";
      g.beginPath();
      for (let k = -20; k < 20; k += 2) {
        g.moveTo(l.c[0] + k - 10, l.c[1] - 10);
        g.lineTo(l.c[0] + k + 10, l.c[1] + 10);
      }
      g.stroke();
      g.restore();
    }
    if (l.id === "kirche") {
      g.strokeStyle = INK;
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(l.c[0] - 4, l.c[1] - 1.6);
      g.lineTo(l.c[0] + 4, l.c[1] + 0.2);
      g.moveTo(l.c[0] - 0.6, l.c[1] - 4.2);
      g.lineTo(l.c[0] - 1.6, l.c[1] + 3);
      g.stroke();
    }
    if (l.id === "krankenhaus") {
      g.fillStyle = "#ffffff";
      g.fillRect(l.c[0] - 1.2, l.c[1] - 4.5, 2.4, 9);
      g.fillRect(l.c[0] - 4.5, l.c[1] - 1.2, 9, 2.4);
    }
  }
  // Schloss: Grundriss mit vier Türmen und Innenhof
  const castle = rectPts(CASTLE, 34, 24, 0.12);
  g.lineWidth = Math.max(hair, 0.5);
  g.strokeStyle = SPECIAL_LINE;
  g.beginPath();
  poly(g, castle);
  g.fillStyle = SPECIAL;
  g.fill();
  g.stroke();
  g.beginPath();
  poly(g, rectPts(CASTLE, 18, 10, 0.12));
  g.fillStyle = "#EDE2C8";
  g.fill();
  g.stroke();
  for (const c of castle) {
    g.beginPath();
    poly(g, rectPts(c, 8, 8, 0.12));
    g.fillStyle = "#B8946A";
    g.fill();
    g.stroke();
  }

  // Sportpark: Aschenplatz (wird mit dem Kunstrasen grün) und Rasenplatz
  pitch(g, [518, 880], 30, 19, -0.12, "#D9C3A0", hair);
  pitch(g, [578, 870], 26, 17, -0.12, "#BCD39A", hair);
  // Strandbad
  g.beginPath();
  poly(g, STRANDBAD);
  g.fillStyle = "#EFDDB2";
  g.fill();
  g.fillStyle = "#9FC9D6";
  g.fillRect(1184, 884, 12, 7);

  // Bahn: Damm, dann schwarz-weiß gestrichelt
  g.lineCap = "butt";
  g.strokeStyle = "rgba(156,133,102,0.5)";
  g.lineWidth = 6;
  g.beginPath();
  smooth(g, RAIL);
  g.stroke();
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  g.stroke();
  g.strokeStyle = "#FBF6EA";
  g.lineWidth = 1.5;
  g.setLineDash([7, 7]);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = "#E9DEC6";
  for (const dy of [-8, 8]) {
    g.beginPath();
    poly(g, rectPts([524, 591 + dy], 46, 2.6, -0.04));
    g.fill();
  }

  // Hauptstraßen: erst alle Konturen, dann alle Füllungen
  g.lineCap = "round";
  for (const pass of [0, 1])
    for (const rd of ROADS) {
      g.beginPath();
      smooth(g, rd.pts);
      g.strokeStyle = pass === 0 ? ROAD_CASE : rd.main ? ROAD_MAIN : ROAD;
      g.lineWidth = pass === 0 ? rd.w + 1.4 : rd.w;
      g.stroke();
    }
  // Promenade (Fußweg)
  g.strokeStyle = "rgba(156,133,102,0.8)";
  g.lineWidth = Math.max(hair, 0.6);
  g.setLineDash([2.4, 2]);
  g.beginPath();
  smooth(g, PROMENADE);
  g.stroke();
  // Fußgängerzone: Bahnhofstraße in der Altstadt gepunktet
  g.strokeStyle = "rgba(200,120,60,0.55)";
  g.lineWidth = 2;
  g.setLineDash([1.4, 1.8]);
  g.beginPath();
  g.moveTo(800, 480);
  g.lineTo(860, 461);
  g.lineTo(902, 450);
  g.stroke();
  g.setLineDash([]);

  // Bäume
  g.fillStyle = TREE;
  g.fill(b.trees);
  g.strokeStyle = "rgba(90,110,60,0.55)";
  g.lineWidth = hair;
  g.stroke(b.trees);
}

function pitch(g: CanvasRenderingContext2D, c: P, w: number, h: number, r: number, fill: string, hair: number) {
  g.beginPath();
  poly(g, rectPts(c, w, h, r));
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.95)";
  g.lineWidth = Math.max(hair, 0.4);
  g.beginPath();
  poly(g, rectPts(c, w - 3, h - 3, r));
  g.stroke();
  const cs = Math.cos(r);
  const sn = Math.sin(r);
  g.beginPath();
  g.moveTo(c[0] - sn * (h / 2 - 1.5), c[1] + cs * (h / 2 - 1.5));
  g.lineTo(c[0] + sn * (h / 2 - 1.5), c[1] - cs * (h / 2 - 1.5));
  g.stroke();
  g.beginPath();
  g.arc(c[0], c[1], h * 0.16, 0, Math.PI * 2);
  g.stroke();
}

/** Zustimmung in fünf Stufen (grün = dafür, sandfarben bis rot = dagegen) */
export function approvalColor(a: number) {
  return a >= 70 ? "#86B394" : a >= 60 ? "#B2CEA6" : a >= 50 ? "#DCE2BC" : a >= 40 ? "#EED6AE" : "#E6AE92";
}
export const APPROVAL_STEPS: [number, string, string][] = [
  [75, "70 % und mehr", "70% and more"],
  [65, "60–69 %", "60–69%"],
  [55, "50–59 %", "50–59%"],
  [45, "40–49 %", "40–49%"],
  [30, "unter 40 %", "under 40%"],
];

/** Wahlkreise eingefärbt: zarte Fläche und ein Band in der Farbe der stärksten Partei – oder Zustimmung */
export function drawTint(g: CanvasRenderingContext2D, v: MapView, m: MapState) {
  setView(g, v);
  const mo = m.mode === "approval" && m.selected ? motionOf(m.state, m.selected, m.variant) : null;
  for (const d of DISTRICTS) {
    const pts = DISTRICT_POLY[d.id];
    g.save();
    g.beginPath();
    poly(g, pts);
    g.clip();
    g.globalCompositeOperation = "multiply";
    if (mo) {
      g.globalAlpha = 0.78;
      g.fillStyle = approvalColor(mo.appr[d.id]);
      g.fillRect(-40, -40, MAP_W + 80, MAP_H + 80);
    } else {
      const p = partyOf(leaderOf(m.state.shares[d.id]));
      g.globalAlpha = 0.34;
      g.fillStyle = p.tint;
      g.fillRect(-40, -40, MAP_W + 80, MAP_H + 80);
      g.globalAlpha = 0.5;
      g.strokeStyle = p.color;
      g.lineWidth = fit(v, 14, 9, 16);
      g.lineJoin = "round";
      g.beginPath();
      poly(g, pts);
      g.stroke();
    }
    g.restore();
  }
}

/** Grenzen der Wahlkreise (Strich-Punkt; der gewählte durchgezogen) */
export function drawBounds(g: CanvasRenderingContext2D, v: MapView, m: MapState) {
  setView(g, v);
  const w = Math.max(1, 1.4 / v.scale);
  g.save();
  g.lineJoin = "round";
  for (const d of DISTRICTS) {
    if (m.district === d.id) continue;
    g.beginPath();
    poly(g, DISTRICT_POLY[d.id]);
    g.strokeStyle = "rgba(43,33,27,0.78)";
    g.lineWidth = w;
    g.setLineDash([5, 3, 1.2, 3]);
    g.stroke();
  }
  g.setLineDash([]);
  if (m.district) {
    g.beginPath();
    poly(g, DISTRICT_POLY[m.district]);
    g.strokeStyle = INK;
    g.lineWidth = w * 2.6;
    g.stroke();
  }
  g.restore();
}

/** See, Fluss mit Brücken, Insel, Hafen */
export function drawWater(g: CanvasRenderingContext2D, v: MapView) {
  const hair = hairOf(v);
  setView(g, v);
  g.save();
  g.beginPath();
  smooth(g, LAKE, true);
  g.clip();
  g.fillStyle = "#A6C5CF";
  g.fillRect(1000, -40, 700, 1100);
  g.lineJoin = "round";
  g.lineCap = "round";
  // vom Ufer aus heller, mit feinen Tiefenlinien
  for (const [wid, col] of [
    [170, "#ABC9D3"],
    [110, "#B0CCD5"],
    [55, WATER],
  ] as [number, string][]) {
    g.beginPath();
    smooth(g, SHORE);
    g.strokeStyle = "rgba(111,152,168,0.45)";
    g.lineWidth = wid * 2 + 2 * Math.max(hair, 0.45);
    g.stroke();
    g.strokeStyle = col;
    g.lineWidth = wid * 2;
    g.stroke();
  }
  g.restore();
  g.beginPath();
  smooth(g, LAKE, true);
  g.strokeStyle = WATER_LINE;
  g.lineWidth = Math.max(hair, 0.6);
  g.stroke();
  // Fluss
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  smooth(g, RIVER);
  g.strokeStyle = WATER_LINE;
  g.lineWidth = RIVER_W + 1.2;
  g.stroke();
  g.strokeStyle = WATER;
  g.lineWidth = RIVER_W;
  g.stroke();
  // Brücken: kurze Stücke der Straße genau über dem Fluss
  g.lineCap = "butt";
  for (const rd of ROADS)
    for (let i = 1; i < rd.pts.length; i++)
      for (let j = 1; j < RIVER.length; j++) {
        const p = cross(rd.pts[i - 1], rd.pts[i], RIVER[j - 1], RIVER[j]);
        if (!p) continue;
        const a = rd.pts[i - 1];
        const b = rd.pts[i];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const ux = (b[0] - a[0]) / l;
        const uy = (b[1] - a[1]) / l;
        const half = RIVER_W / 2 + 4;
        g.beginPath();
        g.moveTo(p[0] - ux * half, p[1] - uy * half);
        g.lineTo(p[0] + ux * half, p[1] + uy * half);
        g.strokeStyle = INK;
        g.lineWidth = rd.w + 2.4;
        g.stroke();
        g.strokeStyle = rd.main ? ROAD_MAIN : ROAD;
        g.lineWidth = rd.w;
        g.stroke();
      }
  g.lineCap = "round";
  // Insel
  g.beginPath();
  smooth(g, ISLAND, true);
  g.fillStyle = FOREST;
  g.fill();
  g.strokeStyle = WATER_LINE;
  g.lineWidth = Math.max(hair, 0.6);
  g.stroke();
  g.fillStyle = TREE;
  const ir = rng(9);
  g.beginPath();
  for (let i = 0; i < 30; i++) {
    const p: P = [1392 + ir() * 62, 276 + ir() * 44];
    if (!inPoly(p, ISLAND)) continue;
    g.moveTo(p[0] + 2.1, p[1]);
    g.arc(p[0], p[1], 2.1, 0, Math.PI * 2);
  }
  g.fill();
  // Hafen: Molen und Stege
  g.fillStyle = "#D9C9A8";
  g.strokeStyle = SPECIAL_LINE;
  g.lineWidth = Math.max(hair, 0.4);
  for (const m of [rectPts([1100, 368], 30, 3.4, -0.35), rectPts([1112, 396], 26, 3.4, 0.15), rectPts([1172, 880], 16, 2.2, 0.35)]) {
    g.beginPath();
    poly(g, m);
    g.fill();
    g.stroke();
  }
  // Fontäne
  g.strokeStyle = "#ffffff";
  g.lineWidth = 0.8;
  g.beginPath();
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    g.moveTo(1230 + Math.cos(ang) * 1.5, 420 + Math.sin(ang) * 1.5);
    g.lineTo(1230 + Math.cos(ang) * 5, 420 + Math.sin(ang) * 5);
  }
  g.stroke();
  // Schiffslinien
  g.strokeStyle = "rgba(60,90,110,0.5)";
  g.lineWidth = Math.max(hair, 0.6);
  g.setLineDash([5, 4]);
  g.beginPath();
  g.moveTo(1122, 380);
  g.bezierCurveTo(1260, 340, 1400, 220, 1640, 180);
  g.moveTo(1122, 380);
  g.bezierCurveTo(1280, 470, 1420, 600, 1640, 640);
  g.stroke();
  g.setLineDash([]);
}

/** Feste Beschriftung: Gewässer, Landschaft, Orte, Straßen */
export function drawLabels(g: CanvasRenderingContext2D, v: MapView, t: T) {
  setView(g, v);
  const ui = uiOf(v);
  const water = (s: string, x: number, y: number, rot = 0) => text(g, s, x, y, fit(v, 11, 11, 15), { face: "italic", color: WATER_INK, track: 0.12, rot, halo: false });
  const small = (s: string, x: number, y: number, color: string, rot = 0) => text(g, s, x, y, fit(v, 6.5, 10, 12.5), { color, rot });
  text(g, t("Lengiosee", "Lake Lengio"), 1410, 520, fit(v, 34, 16, 40), { face: "italic", color: WATER_INK, track: 0.22, halo: false });
  if (ui >= 0.45) {
    water("Lenga", 470, 304, 0.075);
    water("Lenga", 120, 215, 0.33);
    // linksbündig am Rand, damit auch „Bosque municipal“ oder „Bois de la ville“ ganz auf dem Blatt stehen
    text(g, t("Stadtwald", "City Forest"), 26, 80, fit(v, 12, 11, 15), { face: "italic", color: GREEN_INK, track: 0.08, align: "left" });
    text(g, t("Weinberge", "Vineyards"), 820, 292, fit(v, 12, 11, 15), { face: "italic", color: GREEN_INK, track: 0.14 });
  }
  // rechts neben dem Schloss, damit auch lange Namen des Wahlkreises darüber Platz haben
  if (ui >= 0.6) text(g, t("Schloss Lengione", "Lengione Castle"), CASTLE[0] + 20, CASTLE[1] + 1, fit(v, 8, 10.5, 13), { track: 0.06, align: "left" });
  if (ui >= 0.8) {
    small(t("Gewerbegebiet", "Business park"), 330, 672, BROWN);
    small(t("Stadtpark", "City park"), 248, 362, GREEN_INK);
    small(t("Sportpark", "Sports park"), 548, 938, GREEN_INK);
    small(t("Strandbad", "Lido"), 1200, 958, GREEN_INK);
  }
  if (ui >= 1.0) {
    for (const [de, en, x, y] of [
      ["Möweninsel", "Gull Island", 1422, 340],
      ["Fontäne", "Fountain", 1230, 434],
      ["Hafen", "Harbour", 1132, 350],
    ] as [string, string, number, number][])
      text(g, t(de, en), x, y, fit(v, 8.5, 10, 13), { face: "italic", color: WATER_INK, halo: false });
    small(t("Friedhof", "Cemetery"), 172, 512, GREEN_INK);
    small(t("Seewiese", "Lake meadow"), 1118, 794, GREEN_INK);
    small(t("Seepromenade", "Lake promenade"), 1168, 700, BROWN, 1.25);
  }
  if (ui >= 1.25)
    // Kaufhaus und Bibliothek stehen auf einer Linie: das eine endet, das andere beginnt zwischen beiden Häusern,
    // so stoßen auch lange Namen („Bibliothèque municipale“) nicht zusammen
    for (const [de, en, x, y, align] of [
      ["Rathaus", "Town hall", 904, 421, "center"],
      ["Kirche", "Church", 975, 389, "center"],
      ["Marktplatz", "Market square", 907, 457, "center"],
      ["Stadtbibliothek", "City library", 906, 483, "left"],
      ["Altes Kaufhaus", "Old department store", 891, 485, "right"],
      ["Hauptbahnhof", "Central station", 524, 561, "center"],
      ["Bahnhofsplatz", "Station square", 577, 507, "center"],
      ["Schulzentrum", "School campus", 770, 768, "center"],
      ["Krankenhaus", "Hospital", 300, 204, "center"],
    ] as [string, string, number, number, CanvasTextAlign][])
      text(g, t(de, en), x, y, fit(v, 6.5, 10, 12.5), { color: INK, align });
  // Straßennamen in der Fahrbahn
  if (ui >= 1.6)
    for (const rd of ROADS) {
      if (!rd.name || rd.label === undefined) continue;
      const i = Math.min(rd.label, rd.pts.length - 2);
      const a = rd.pts[i];
      const b = rd.pts[i + 1];
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (ang > Math.PI / 2) ang -= Math.PI;
      if (ang < -Math.PI / 2) ang += Math.PI;
      text(g, t(rd.name[0], rd.name[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(rd.w * 0.72, fit(v, 4.6, 9, 11.5)), { rot: ang, color: BROWN, halo: false, track: 0.04 });
    }
}

/** Beschlossene Maßnahmen in der Stadt; die gewählte als Vorschau (blasser, orange umrandet) */
export function drawBuilt(g: CanvasRenderingContext2D, v: MapView, m: MapState) {
  setView(g, v);
  const hair = hairOf(v);
  for (const me of MEASURES) {
    const st = statusOf(m.state, me.id);
    const preview = m.selected === me.id && st.status !== "passed";
    if (st.status !== "passed" && !preview) continue;
    paintMeasure(g, v, me.id, preview ? (m.variant ?? "base") : (st.decision?.variant ?? "base"), hair, preview);
  }
  for (const o of m.state.own) {
    const st = statusOf(m.state, o.id);
    const preview = m.selected === o.id && st.status !== "passed";
    if (st.status !== "passed" && !preview) continue;
    building(g, v, { c: o.at, w: 13, h: 10, r: 0.2 }, NEW, hair, preview);
  }
}

function building(g: CanvasRenderingContext2D, v: MapView, f: Foot, fill: string | null, hair: number, preview: boolean) {
  g.save();
  g.beginPath();
  if (f.ellipse) g.ellipse(f.c[0], f.c[1], f.w / 2, f.h / 2, f.r, 0, Math.PI * 2);
  else poly(g, rectPts(f.c, f.w, f.h, f.r));
  if (fill) {
    if (preview) g.globalAlpha = 0.6;
    g.fillStyle = fill;
    g.fill();
    g.globalAlpha = 1;
  }
  g.strokeStyle = preview ? ORANGE : INK;
  g.lineWidth = preview ? Math.max(1.1, 2 / v.scale) : Math.max(hair, 0.55);
  if (preview) g.setLineDash([2.4, 1.6]);
  g.stroke();
  g.restore();
}

function paintMeasure(g: CanvasRenderingContext2D, v: MapView, id: string, variant: Variant, hair: number, preview: boolean) {
  const feet = FOOT[id] ?? [];
  g.save();
  switch (id) {
    case "kunstrasen":
      if (preview) g.globalAlpha = 0.7;
      pitch(g, feet[0].c, feet[0].w, feet[0].h, feet[0].r, "#5FA05A", hair);
      g.globalAlpha = 1;
      if (preview) building(g, v, { ...feet[0], w: feet[0].w + 3, h: feet[0].h + 3 }, null, hair, true);
      break;
    case "gruen":
      for (const f of feet) {
        building(g, v, f, "#9CC27E", hair, preview);
        g.fillStyle = "#4E7A3A";
        g.globalAlpha = preview ? 0.6 : 1;
        g.beginPath();
        for (const [dx, dy] of [
          [-5, -2],
          [4, -3],
          [0, 3],
          [6, 3],
          [-4, 4],
        ]) {
          g.moveTo(f.c[0] + dx + 1.8, f.c[1] + dy);
          g.arc(f.c[0] + dx, f.c[1] + dy, 1.8, 0, Math.PI * 2);
        }
        g.fill();
        g.globalAlpha = 1;
      }
      break;
    case "livemusik": {
      // Seebühne mit Steg zur Promenade
      const f = feet[0];
      g.globalAlpha = preview ? 0.6 : 1;
      g.fillStyle = "#D9C9A8";
      g.strokeStyle = SPECIAL_LINE;
      g.lineWidth = Math.max(hair, 0.4);
      g.beginPath();
      poly(g, rectPts([f.c[0] - 16, f.c[1] + 1], 20, 2.4, 0.02));
      g.fill();
      g.stroke();
      g.globalAlpha = 1;
      building(g, v, f, NEW, hair, preview);
      g.globalAlpha = preview ? 0.6 : 1;
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(f.c[0] - 1.2, f.c[1] + 2, 1.5, 1.05, -0.4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(f.c[0] + 0.2, f.c[1] + 2);
      g.lineTo(f.c[0] + 0.2, f.c[1] - 3);
      g.lineTo(f.c[0] + 2.6, f.c[1] - 2.2);
      g.stroke();
      break;
    }
    case "radwege":
      g.lineCap = "round";
      g.lineJoin = "round";
      g.strokeStyle = ORANGE;
      g.lineWidth = Math.max(2.2, 2.6 / v.scale);
      if (preview) g.setLineDash([4, 3]);
      for (const b of BIKE) {
        if (variant === "comp" && b.road === "tal") continue;
        const rd = ROADS.find((r) => r.id === b.road)!;
        const pts = rd.pts.slice(b.from, b.to + 1);
        // Radweg neben der Fahrbahn
        g.beginPath();
        smooth(
          g,
          pts.map((p, i) => {
            const a = pts[Math.max(0, i - 1)];
            const c = pts[Math.min(pts.length - 1, i + 1)];
            const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
            const off = rd.w / 2 + 1.6;
            return [p[0] - ((c[1] - a[1]) / l) * off, p[1] + ((c[0] - a[0]) / l) * off] as P;
          }),
        );
        g.stroke();
      }
      break;
    default:
      for (const f of feet) building(g, v, f, NEW, hair, preview);
  }
  g.restore();
  // kleine Zeichen in den neuen Gebäuden
  const f = feet[0];
  if (!f || id === "gruen" || id === "livemusik" || id === "kunstrasen") return;
  g.save();
  g.globalAlpha = preview ? 0.6 : 1;
  g.translate(f.c[0], f.c[1]);
  g.rotate(f.r);
  g.fillStyle = INK;
  g.strokeStyle = INK;
  g.lineWidth = 0.6;
  if (id === "bibliothek") {
    g.fillRect(-3, -2.5, 6, 4);
    g.fillRect(-0.6, 1.5, 1.2, 1.4);
  } else if (id === "innovation") {
    g.fillRect(-0.6, -3, 1.2, 6);
    g.fillRect(-3, -0.6, 6, 1.2);
  } else if (id === "kino") {
    for (let i = 0; i < 5; i++) g.fillRect(-9 + i * 4, -5.6, 2.2, 1.6);
    g.strokeRect(-6, -2.5, 12, 6);
  } else if (id === "sporthalle") {
    g.strokeRect(-10, -6, 20, 12);
    g.beginPath();
    g.moveTo(0, -6);
    g.lineTo(0, 6);
    g.stroke();
  }
  g.restore();
}

/** Name und Stand je Wahlkreis: Name, dazu ein Kästchen mit der stärksten Partei und allen Anteilen */
export function drawDistricts(g: CanvasRenderingContext2D, v: MapView, m: MapState) {
  setView(g, v);
  const { t } = m;
  const mo = m.mode === "approval" && m.selected ? motionOf(m.state, m.selected, m.variant) : null;
  for (const d of DISTRICTS) {
    const [x, y] = DISTRICT_LABEL[d.id];
    text(g, t(d.name.de, d.name.en).toUpperCase(), x, y, fit(v, 19, 12, 24), { face: "title", track: 0.2, base: "alphabetic" });
    const cs = fit(v, 8.5, 10, 13);
    const sh = m.state.shares[d.id];
    const lead = leaderOf(sh);
    const p = partyOf(lead);
    const pct = (n: number) => t("{n} %", "{n}%").replace("{n}", String(n));
    const line = mo ? `${t("Zustimmung", "Approval")} ${pct(mo.appr[d.id])}` : `${t(p.short.de, p.short.en)} ${pct(Math.round(sh[lead]))}`;
    g.save();
    g.font = `600 ${cs}px ${SANS}`;
    setTrack(g, 0);
    const tw = g.measureText(line).width;
    const pad = cs * 0.5;
    const sq = cs * 0.78;
    const row = cs * 1.6;
    const barH = cs * 0.34;
    const w = pad + sq + pad * 0.7 + tw + pad;
    const h = row + barH + pad * 0.7;
    const bx = x - w / 2;
    const by = y + cs * 0.6;
    g.fillStyle = CHIP;
    g.fillRect(bx, by, w, h);
    g.strokeStyle = INK;
    g.lineWidth = Math.max(cs * 0.08, 0.4);
    g.strokeRect(bx, by, w, h);
    g.fillStyle = mo ? approvalColor(mo.appr[d.id]) : p.color;
    g.fillRect(bx + pad, by + (row - sq) / 2, sq, sq);
    if (mo) g.strokeRect(bx + pad, by + (row - sq) / 2, sq, sq);
    g.fillStyle = INK;
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(line, bx + pad + sq + pad * 0.7, by + row / 2 + cs * 0.06);
    // Anteile aller Parteien (bzw. Zustimmung) als schmaler Balken
    const bw = w - 2 * pad;
    const yb = by + row;
    if (mo) {
      g.fillStyle = "#E7DFCF";
      g.fillRect(bx + pad, yb, bw, barH);
      g.fillStyle = approvalColor(mo.appr[d.id]);
      g.fillRect(bx + pad, yb, (bw * mo.appr[d.id]) / 100, barH);
      g.fillStyle = INK;
      g.fillRect(bx + pad + bw / 2 - 0.25, yb - barH * 0.3, 0.5, barH * 1.6);
    } else {
      let xx = bx + pad;
      const sum = PARTIES.reduce((a, q) => a + sh[q.id], 0);
      for (const q of PARTIES) {
        const ww = (bw * sh[q.id]) / sum;
        g.fillStyle = q.color;
        g.fillRect(xx, yb, ww, barH);
        xx += ww;
      }
    }
    g.restore();
  }
}

/** Ort der Zeichen: offene Maßnahmen mittig, gewählte und gebaute an der Ecke (damit man den Bau sieht) */
function anchors(id: string, variant: Variant, corner: boolean): P[] {
  if (id === "radwege") return BIKE.filter((b) => !(variant === "comp" && b.road === "tal")).map((b) => b.mark);
  return (FOOT[id] ?? []).map((f) => (corner ? [f.c[0] + f.w / 2, f.c[1] - f.h / 2] : f.c));
}

interface MarkSpec {
  id: string;
  label: string;
  c: P;
  size: number;
  status: string;
  sel: boolean;
}

/** Alle Zeichen in Zeichenreihenfolge (die gewählte zuletzt, also obenauf) */
function markList(v: MapView, m: Pick<MapState, "state" | "selected" | "variant">): MarkSpec[] {
  const s = fit(v, 12, 15, 22);
  const out: MarkSpec[] = [];
  const add = (id: string, label: string, own: P | null) => {
    const st = statusOf(m.state, id);
    const sel = m.selected === id;
    const passed = st.status === "passed";
    const variant = passed ? (st.decision?.variant ?? "base") : sel ? (m.variant ?? "base") : "base";
    const pts = own ? [passed || sel ? ([own[0] + 6.5, own[1] - 5] as P) : own] : anchors(id, variant, passed || sel);
    for (const c of pts) out.push({ id, label, c, size: passed && !sel ? s * 0.8 : sel ? s * 1.2 : s, status: st.status, sel });
  };
  for (const me of MEASURES) if (m.selected !== me.id) add(me.id, String(me.n), null);
  m.state.own.forEach((o, i) => {
    if (m.selected !== o.id) add(o.id, String.fromCharCode(65 + i), o.at);
  });
  const selM = MEASURES.find((x) => x.id === m.selected);
  if (selM) add(selM.id, String(selM.n), null);
  const selO = m.state.own.findIndex((x) => x.id === m.selected);
  if (selO >= 0) add(m.state.own[selO].id, String.fromCharCode(65 + selO), m.state.own[selO].at);
  return out;
}

/** Welche Maßnahme liegt unter diesem Kartenpunkt? (großzügig, für Finger) */
export function markAt(p: P, v: MapView, m: Pick<MapState, "state" | "selected" | "variant">): string | null {
  const list = markList(v, m);
  const pad = 6 / uiOf(v);
  for (let i = list.length - 1; i >= 0; i--) {
    const k = list[i];
    if (Math.abs(p[0] - k.c[0]) <= k.size / 2 + pad && Math.abs(p[1] - k.c[1]) <= k.size / 2 + pad) return k.id;
  }
  return null;
}

/** Nummern der Maßnahmen, Buchstaben der eigenen Vorschläge, gewählter Ort */
export function drawMarks(g: CanvasRenderingContext2D, v: MapView, m: MapState) {
  setView(g, v);
  const s = fit(v, 12, 15, 22);
  const k = s / 12;
  for (const x of markList(v, m)) mark(g, x.c, x.label, x.status, x.sel, x.size, k);
  if (m.pick) {
    const [x, y] = m.pick;
    const r = s * 0.9;
    g.save();
    g.strokeStyle = INK;
    g.lineWidth = 1.3 * k;
    g.beginPath();
    g.moveTo(x - r, y);
    g.lineTo(x - r * 0.35, y);
    g.moveTo(x + r * 0.35, y);
    g.lineTo(x + r, y);
    g.moveTo(x, y - r);
    g.lineTo(x, y - r * 0.35);
    g.moveTo(x, y + r * 0.35);
    g.lineTo(x, y + r);
    g.stroke();
    g.fillStyle = ORANGE;
    g.fillRect(x - r * 0.2, y - r * 0.2, r * 0.4, r * 0.4);
    g.restore();
  }
}

function mark(g: CanvasRenderingContext2D, c: P, label: string, st: string, sel: boolean, s: number, k: number) {
  g.save();
  g.translate(c[0], c[1]);
  g.fillStyle = sel ? ORANGE : st === "passed" ? INK : "#FFFBF4";
  g.fillRect(-s / 2, -s / 2, s, s);
  g.strokeStyle = INK;
  g.lineWidth = (sel ? 1.3 : 0.9) * k;
  g.strokeRect(-s / 2, -s / 2, s, s);
  g.fillStyle = sel || st === "passed" ? "#FFFBF4" : st === "rejected" ? RED : INK;
  g.font = `600 ${s * 0.64}px ${SANS}`;
  setTrack(g, 0);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 0, s * 0.05);
  if (st === "rejected" && !sel) {
    g.strokeStyle = RED;
    g.lineWidth = 0.9 * k;
    g.beginPath();
    g.moveTo(-s / 2, s / 2);
    g.lineTo(s / 2, -s / 2);
    g.stroke();
  }
  g.restore();
}

/** Legende (nur Tischkarte; im Stadtparlament steht sie neben der Karte) */
export function drawLegend(g: CanvasRenderingContext2D, v: MapView, m: MapState) {
  setView(g, v);
  const { t } = m;
  const x = 1334;
  const y = 700;
  const w = 236;
  const h = 128;
  g.fillStyle = "rgba(241,232,213,0.96)";
  g.fillRect(x, y, w, h);
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.strokeRect(x, y, w, h);
  g.fillStyle = INK;
  setTrack(g, 1.2);
  g.font = `700 10px ${TITLE}`;
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText(t("Mehrheit im Wahlkreis", "Majority by constituency").toUpperCase(), x + 12, y + 17, w - 24);
  setTrack(g, 0);
  g.font = `600 9.5px ${SANS}`;
  PARTIES.forEach((p, i) => {
    g.fillStyle = p.color;
    g.fillRect(x + 12, y + 31 + i * 15, 13, 9);
    g.fillStyle = INK;
    g.fillText(t(p.name.de, p.name.en), x + 32, y + 36 + i * 15);
  });
  g.fillStyle = "#FFFBF4";
  g.fillRect(x + 13, y + 82, 10, 10);
  g.strokeStyle = INK;
  g.lineWidth = 0.7;
  g.strokeRect(x + 13, y + 82, 10, 10);
  g.fillStyle = INK;
  g.fillText(t("Maßnahme zur Abstimmung", "Measure up for a vote"), x + 32, y + 87);
  g.fillStyle = NEW;
  g.fillRect(x + 12, y + 99, 13, 9);
  g.strokeRect(x + 12, y + 99, 13, 9);
  g.fillStyle = INK;
  g.fillText(t("beschlossen und gebaut", "passed and built"), x + 32, y + 104);
  g.font = `italic 500 9.5px ${ITALIC}`;
  g.fillStyle = BROWN;
  g.fillText(t("Stimmenanteile: Balken unter dem Namen", "Vote shares: bar under each name"), x + 12, y + 119, w - 24);
}

/** Rahmen, Titelkartusche, Maßstab und Nordpfeil */
export function drawFrame(g: CanvasRenderingContext2D, v: MapView, t: T) {
  setView(g, v);
  // Rand außerhalb der inneren Rahmenlinie: Papier (wie auf einer gedruckten Karte)
  g.fillStyle = PAPER;
  g.beginPath();
  g.rect(-40, -40, MAP_W + 80, MAP_H + 80);
  g.rect(12, 12, MAP_W - 24, MAP_H - 24);
  g.fill("evenodd");
  g.strokeStyle = INK;
  g.lineWidth = 2.4;
  g.strokeRect(6, 6, MAP_W - 12, MAP_H - 12);
  g.lineWidth = 0.7;
  g.strokeRect(12, 12, MAP_W - 24, MAP_H - 24);
  const cx = 1452;
  const cy = 900;
  g.fillStyle = "rgba(241,232,213,0.96)";
  g.fillRect(cx - 118, cy - 56, 236, 112);
  g.strokeStyle = INK;
  g.lineWidth = 1.2;
  g.strokeRect(cx - 118, cy - 56, 236, 112);
  g.lineWidth = 0.5;
  g.strokeRect(cx - 113, cy - 51, 226, 102);
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `700 34px ${TITLE}`;
  setTrack(g, 4);
  g.fillText("LENGIONE", cx, cy - 10);
  setTrack(g, 0.6);
  g.font = `italic 500 13px ${ITALIC}`;
  g.fillText(t("Stadtplan · 120.000 Einwohner · fünf Wahlkreise", "City map · 120,000 inhabitants · five constituencies"), cx, cy + 14, 216);
  setTrack(g, 0);
  // Maßstab: 1 km = 200 Einheiten
  const sx = cx - 100;
  const sy = cy + 30;
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? "#F1E8D5" : INK;
    g.fillRect(sx + i * 50, sy, 50, 4);
  }
  g.strokeStyle = INK;
  g.lineWidth = 0.5;
  g.strokeRect(sx, sy, 200, 4);
  g.fillStyle = INK;
  g.font = `600 7px ${SANS}`;
  g.textAlign = "left";
  g.fillText("0", sx, sy + 13);
  g.textAlign = "right";
  g.fillText("1 km", sx + 200, sy + 13);
  // Nordpfeil
  const nx = 1560;
  const ny = 62;
  g.beginPath();
  g.moveTo(nx, ny - 26);
  g.lineTo(nx + 8, ny + 10);
  g.lineTo(nx, ny + 4);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(nx, ny - 26);
  g.lineTo(nx - 8, ny + 10);
  g.lineTo(nx, ny + 4);
  g.closePath();
  g.lineWidth = 0.8;
  g.stroke();
  g.font = `700 12px ${TITLE}`;
  g.textAlign = "center";
  g.fillText("N", nx, ny - 32);
}

/** Ganze Karte in einem Durchgang */
export function drawLengione(g: CanvasRenderingContext2D, v: MapView, m: MapState, o: { legend?: boolean; frame?: boolean } = {}) {
  drawBase(g, v);
  drawTint(g, v, m);
  drawBounds(g, v, m);
  drawWater(g, v);
  drawBuilt(g, v, m);
  drawLabels(g, v, m.t);
  drawDistricts(g, v, m);
  drawMarks(g, v, m);
  if (o.legend) drawLegend(g, v, m);
  if (o.frame !== false) drawFrame(g, v, m.t);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/** Wie groß die Tischkarte im Raum auf dem Bildschirm erscheint (Bildschirmpixel je Einheit) */
const TABLE_UI = 0.66;

/** Tischkarte im Raum: ganze Karte mit Legende, Stand des Parlaments */
export function paintTable(c: HTMLCanvasElement, state: LengioneState, t: T) {
  const g = c.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  drawLengione(g, { scale: c.width / MAP_W, ox: 0, oy: 0, ui: TABLE_UI }, { t, state, mode: "majority" }, { legend: true });
}

/** Zahl der Häuser (zum Prüfen) */
export const houseCount = () => geometry().count;
