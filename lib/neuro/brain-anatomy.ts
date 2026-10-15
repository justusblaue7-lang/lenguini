import { TAU, mulberry32 } from "./math";

/**
 * Anatomie für die Lerntechniken-Szene: Umriss des Gehirns (Seitenansicht, Blick nach links –
 * dieselbe Silhouette wie im Neuroplastizitäts-Modell weiter unten auf der Seite), die Lage von
 * Hippocampus, Amygdala und präfrontalem Cortex sowie ein paar Furchen für die Oberfläche.
 *
 * Alles hier ist schematisch (die Szene sagt das auch), aber die Nachbarschaften stimmen: die
 * Amygdala sitzt unmittelbar vor dem Kopf des Hippocampus im Temporallappen, der Hippocampus
 * krümmt sich nach hinten und oben, der präfrontale Cortex liegt vorn im Stirnlappen.
 *
 * Koordinaten: Weltraum der Szene, Ursprung = Mitte des Gehirns, y nach unten. Die Rohwerte
 * stammen aus der 640×470-viewBox des SVG-Modells und werden mit SCALE vergrößert.
 */

const SCALE = 3.2;
const ORIGIN_X = 325;
const ORIGIN_Y = 261;

export type Pt = [number, number];
type Seg = [number, number, number, number, number, number];

const wx = (x: number) => (x - ORIGIN_X) * SCALE;
const wy = (y: number) => (y - ORIGIN_Y) * SCALE;
const w2 = (x: number, y: number): Pt => [wx(x), wy(y)];

// Kubische Segmente (c1, c2, Ziel) in SVG-Koordinaten.
const OUTLINE_START: Pt = [104, 226];
const OUTLINE: Seg[] = [
  [106, 178, 146, 134, 206, 112],
  [270, 88, 350, 90, 416, 122],
  [478, 152, 528, 198, 538, 244],
  [544, 274, 530, 296, 502, 306],
  [488, 312, 476, 316, 466, 322],
  [446, 338, 418, 352, 388, 358],
  [352, 364, 312, 356, 284, 340],
  [264, 328, 250, 314, 246, 300],
  [243, 288, 249, 279, 260, 275],
  [242, 268, 202, 262, 168, 258],
  [134, 254, 102, 250, 104, 226],
];

const CEREBELLUM_START: Pt = [466, 322];
const CEREBELLUM: Seg[] = [
  [498, 310, 532, 318, 546, 340],
  [560, 364, 540, 390, 508, 396],
  [474, 402, 446, 390, 436, 370],
  [428, 352, 444, 330, 466, 322],
];

const STEM_START: Pt = [388, 358];
const STEM: Seg[] = [
  [392, 382, 400, 406, 412, 424],
  [418, 434, 432, 432, 434, 420],
  [438, 398, 434, 370, 428, 350],
];

function addSegs(path: Path2D, start: Pt, segs: Seg[], close: boolean) {
  path.moveTo(wx(start[0]), wy(start[1]));
  for (const s of segs) path.bezierCurveTo(wx(s[0]), wy(s[1]), wx(s[2]), wy(s[3]), wx(s[4]), wy(s[5]));
  if (close) path.closePath();
}

export interface BrainPaths {
  cerebrum: Path2D;
  cerebellum: Path2D;
  stem: Path2D;
}

/** Path2D gibt es nur im Browser – deshalb erst beim Aufruf, nicht beim Import. */
export function makeBrainPaths(): BrainPaths {
  const cerebrum = new Path2D();
  addSegs(cerebrum, OUTLINE_START, OUTLINE, true);
  const cerebellum = new Path2D();
  addSegs(cerebellum, CEREBELLUM_START, CEREBELLUM, true);
  const stem = new Path2D();
  addSegs(stem, STEM_START, STEM, false);
  return { cerebrum, cerebellum, stem };
}

function cubic(a: Pt, c1: Pt, c2: Pt, b: Pt, t: number): Pt {
  const m = 1 - t;
  const k0 = m * m * m;
  const k1 = 3 * m * m * t;
  const k2 = 3 * m * t * t;
  const k3 = t * t * t;
  return [k0 * a[0] + k1 * c1[0] + k2 * c2[0] + k3 * b[0], k0 * a[1] + k1 * c1[1] + k2 * c2[1] + k3 * b[1]];
}

/** Umriss als Polygon (SVG-Koordinaten) – für Punkt-im-Polygon-Tests und die Furchen. */
function outlinePolygon(): Pt[] {
  const pts: Pt[] = [];
  let cur = OUTLINE_START;
  for (const s of OUTLINE) {
    const end: Pt = [s[4], s[5]];
    for (let i = 0; i < 24; i++) pts.push(cubic(cur, [s[0], s[1]], [s[2], s[3]], end, i / 24));
    cur = end;
  }
  return pts;
}

function inside(poly: Pt[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/**
 * Furchen der Hirnoberfläche: dünne, mäandernde Linien, die an der Oberfläche beginnen und
 * nach innen laufen (so stehen echte Sulci zur Oberfläche), dazu je eine Sylvische Furche und
 * Zentralfurche als kräftigere Linien. Rückgabe in Weltkoordinaten.
 */
export function makeFolds(): { fine: Pt[][]; major: Pt[][] } {
  const poly = outlinePolygon();
  const rng = mulberry32(2718);
  const fine: Pt[][] = [];
  let guard = 0;
  while (fine.length < 120 && guard++ < 2400) {
    // Startpunkt knapp unter der Oberfläche
    const i = Math.floor(rng() * poly.length);
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const tl = Math.hypot(tx, ty) || 1;
    // Umriss läuft im Uhrzeigersinn (y nach unten): die Innenseite liegt rechts der Laufrichtung.
    let nx = -ty / tl;
    let ny = tx / tl;
    if (!inside(poly, a[0] + nx * 4, a[1] + ny * 4)) {
      nx = -nx;
      ny = -ny;
    }
    let x = a[0] + nx * 1.5;
    let y = a[1] + ny * 1.5;
    if (!inside(poly, x + nx * 6, y + ny * 6)) continue;
    const len = 22 + rng() * 46;
    const phase = rng() * TAU;
    const freq = 0.16 + rng() * 0.12;
    const amp = 0.55 + rng() * 0.5;
    const base = Math.atan2(ny, nx);
    const pts: Pt[] = [];
    for (let s = 0; s < len; s += 2.6) {
      const ang = base + amp * Math.sin(s * freq + phase) * Math.min(1, s / 14);
      x += Math.cos(ang) * 2.6;
      y += Math.sin(ang) * 2.6;
      if (!inside(poly, x, y) || !inside(poly, x + nx * 5, y + ny * 5)) break;
      pts.push(w2(x, y));
    }
    if (pts.length > 5) fine.push(pts);
  }

  const bez = (a: Pt, c1: Pt, c2: Pt, b: Pt): Pt[] => {
    const out: Pt[] = [];
    for (let i = 0; i <= 20; i++) out.push(w2(...cubic(a, c1, c2, b, i / 20)));
    return out;
  };
  const major = [
    // Sylvische Furche: trennt Stirn- und Schläfenlappen
    bez([258, 277], [296, 274], [344, 270], [388, 268]),
    bez([388, 268], [412, 267], [432, 269], [446, 276]),
    // Zentralfurche
    bez([350, 102], [340, 146], [326, 200], [316, 252]),
  ];
  return { fine, major };
}

/** Kleinhirn-Blättchen: eng gestaffelte, leicht gewellte Querlinien (werden auf das Kleinhirn geclippt). */
export function makeFolia(): Path2D {
  const path = new Path2D();
  for (let i = 0; i < 10; i++) {
    const y = 316 + i * 8.6;
    for (let x = 428; x <= 552; x += 5) {
      const yy = y + Math.sin(x * 0.11 + i * 0.9) * 2.2 + (x - 490) * (x - 490) * 0.0009 * (i % 2 ? 1 : -1);
      if (x === 428) path.moveTo(wx(x), wy(yy));
      else path.lineTo(wx(x), wy(yy));
    }
  }
  return path;
}

/**
 * Feines Netz über der Hemisphäre (Punkte mit Mindestabstand, jeder mit seinen nächsten Nachbarn
 * verbunden): derselbe Charakter wie das leuchtende Netz im Gehirn der Startseiten-Illustration.
 * Rein dekorativ; Rückgabe in Weltkoordinaten.
 */
export function makeMesh(): { pts: Pt[]; edges: Array<[number, number]> } {
  const poly = outlinePolygon();
  const rng = mulberry32(4711);
  const pts: Pt[] = [];
  const minD = 21;
  let guard = 0;
  while (pts.length < 110 && guard++ < 6000) {
    const x = 110 + rng() * 430;
    const y = 90 + rng() * 270;
    if (!inside(poly, x, y) || !inside(poly, x + 8, y) || !inside(poly, x - 8, y) || !inside(poly, x, y + 8) || !inside(poly, x, y - 8)) continue;
    if (pts.some((q) => Math.hypot(q[0] - x, q[1] - y) < minD)) continue;
    pts.push([x, y]);
  }
  const edges: Array<[number, number]> = [];
  const seen = new Set<number>();
  pts.forEach((a, i) => {
    const near = pts
      .map((b, j) => ({ j, d: Math.hypot(a[0] - b[0], a[1] - b[1]) }))
      .filter((o) => o.j !== i && o.d < 38)
      .sort((u, v) => u.d - v.d)
      .slice(0, 3);
    for (const o of near) {
      const key = Math.min(i, o.j) * 1000 + Math.max(i, o.j);
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push([i, o.j]);
    }
  });
  return { pts: pts.map((q) => w2(q[0], q[1])), edges };
}

// ---------------------------------------------------------------------------
// Lage der Strukturen (Weltkoordinaten)
// ---------------------------------------------------------------------------

export const NET_CENTER: Pt = w2(330, 172);

export const PFC = { x: wx(176), y: wy(188), rx: 76 * SCALE, ry: 74 * SCALE };

export const AMYGDALA = { x: wx(292), y: wy(322), r: 21 * SCALE };

/** Hippocampus: gekrümmte Mittellinie vom Kopf (nahe der Amygdala) nach hinten und oben. */
export const HIPPOCAMPUS = {
  curve: [w2(300, 328), w2(342, 346), w2(394, 334), w2(432, 290)] as [Pt, Pt, Pt, Pt],
  radius: 8 * SCALE,
};

export function hippocampusAt(t: number): { x: number; y: number; nx: number; ny: number } {
  const [a, c1, c2, b] = HIPPOCAMPUS.curve;
  const p = cubic(a, c1, c2, b, t);
  const q = cubic(a, c1, c2, b, Math.min(1, t + 0.01));
  const r = cubic(a, c1, c2, b, Math.max(0, t - 0.01));
  const dx = q[0] - r[0];
  const dy = q[1] - r[1];
  const l = Math.hypot(dx, dy) || 1;
  // Normale zeigt zur konvexen Außenseite (nach unten/außen)
  return { x: p[0], y: p[1], nx: dy / l, ny: -dx / l };
}

/** Umriss des Hippocampus als verjüngte Wurst entlang der Mittellinie (zum Füllen und Umranden). */
export function makeHippocampusShape(): Path2D {
  const path = new Path2D();
  const n = 28;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const q = hippocampusAt(t);
    const r = HIPPOCAMPUS.radius * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)));
    left.push([q.x + q.nx * r, q.y + q.ny * r]);
    right.push([q.x - q.nx * r, q.y - q.ny * r]);
  }
  path.moveTo(left[0][0], left[0][1]);
  for (const q of left) path.lineTo(q[0], q[1]);
  for (let i = right.length - 1; i >= 0; i--) path.lineTo(right[i][0], right[i][1]);
  path.closePath();
  return path;
}

/** Bahn vom Hippocampus zum präfrontalen Cortex: zwei Zwischenstationen entlang des Weges. */
export const TRACT_TO_PFC: Pt[] = [w2(330, 340), w2(278, 266), w2(226, 218), w2(190, 196)];

