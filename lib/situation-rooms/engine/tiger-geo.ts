import { catmull, cone, ellipsoid, field, nearest, primDist, rotateVec, sphere, surfaceNets, coneT, type Prim, type Vec3 } from "./sdf";

/**
 * Lenguinis Körper als reine Rechnung (ohne three.js, läuft auch im Worker): Grundformen je
 * Haltung, Felder für Fell, Streifen und Trikot, daraus Dreiecksnetze als Typed Arrays.
 */

/**
 * walkPad: gehend, den Zeichenblock vor sich (Start der Seite) – `seat` ist die Phase des Schritts
 * (0 … 1); negativ = stehen geblieben.
 * sitDraw: sitzt auf dem Bücherstapel (Sitzhöhe PILE_SEAT) und zeichnet – `seat` 0 … 1 ist die
 * Phase der Strichbewegung, 2 = Ausholen, 3 = Wurf (die Skizzen fliegen los).
 * sitDown: der Übergang dazwischen – `seat` 0 = steht mit dem Block (wie walkPad im Stand),
 * 1 = sitzt (wie sitDraw, Phase 0); Gelenke dazwischen stufenlos.
 */
export type TigerPose = "stand" | "sit" | "sitBook" | "walkPad" | "sitDraw" | "sitDown";

/** Zeichenblock (stehend): Mitte, Neigung zum Betrachter (um x), Breite und Tiefe */
export const PAD = { c: [0.02, 0.8, 0.33] as Vec3, tilt: 0.75, w: 0.38, d: 0.27 };
/** Sitzhöhe auf dem Bücherstapel */
export const PILE_SEAT = 0.46;
/** Oberkörper im Sitzen gegenüber dem Stehen (Schultern stehend 0.95 / −0.015, sitzend S + 0.455 / −0.065) */
const SIT_OFF: Vec3 = [0, PILE_SEAT - 0.495, -0.05];
/** Verschiebung des Blocks je Haltung */
export const padBase = (pose: TigerPose, seat = 0): Vec3 => {
  if (pose === "sitDraw") return SIT_OFF;
  if (pose === "sitDown") {
    const t = Math.max(0, Math.min(1, seat));
    return [SIT_OFF[0] * t, SIT_OFF[1] * t, SIT_OFF[2] * t];
  }
  return [0, 0, 0];
};

/** Punkt am Block: u nach rechts (x), v zur Vorderkante hin, n über dem Blatt */
export function padPoint(u: number, v: number, n: number, base: Vec3 = [0, 0, 0]): Vec3 {
  const sn = Math.sin(PAD.tilt);
  const cs = Math.cos(PAD.tilt);
  return [PAD.c[0] + u + base[0], PAD.c[1] - v * sn + n * cs + base[1], PAD.c[2] + v * cs + n * sn + base[2]];
}

/** Bleistift: Richtung von der Spitze zum Ende (schräg über dem Blatt, zu seiner rechten Seite) */
export const PENCIL_DIR: Vec3 = (() => {
  const v: Vec3 = [-0.45, 0.72 + 0.1, 0.33 - 0.25];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

/** Spitze des Bleistifts je Phase s (0 … 1): kleine Striche auf dem Blatt */
export function pencilTip(s: number, base: Vec3 = [0, 0, 0]): Vec3 {
  const a = s * Math.PI * 2;
  const u = -0.035 + 0.045 * Math.sin(a) + 0.012 * Math.sin(3 * a);
  const v = 0.025 + 0.03 * Math.sin(2 * a + 0.5);
  const n = 0.017 + 0.003 * Math.max(0, Math.sin(2 * a + 1.2));
  return padPoint(u, v, n, base);
}

const TAG = {
  HEAD: 1,
  BROW: 2,
  BRIDGE: 3,
  CHEEK: 4,
  MUZZLE: 5,
  CHIN: 6,
  NOSE: 7,
  TUFT: 8,
  EAR: 9,
  /** Haarbüschel oben auf dem Kopf (orange) */
  CROWN: 10,
  TORSO: 20,
  PELVIS: 21,
  NECK: 22,
  /** weiße Halskrause über dem Kragen */
  RUFF: 23,
  ARM: 30,
  PAW: 31,
  LEG: 40,
  FOOT: 41,
  TAIL: 50,
  SOCKET: 60,
  MOUTH: 61,
} as const;

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Euler XYZ auf einen Vektor anwenden (wie THREE). */
/** Euler XYZ auf einen Vektor anwenden (wie THREE). */
const rotate = rotateVec;
/** Abstand zu einem Streifen (Polylinie mit spitz zulaufender Breite) in einer 2D-Ebene: > 0 innen. */
function stripe2(x: number, y: number, pts: [number, number][], width: number): number {
  let best = Infinity;
  let bestT = 0;
  let total = 0;
  const lens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    lens.push(l);
    total += l;
  }
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-9;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    const px = ax + dx * t - x;
    const py = ay + dy * t - y;
    const d = Math.hypot(px, py);
    if (d < best) {
      best = d;
      bestT = (acc + lens[i] * t) / total;
    }
    acc += lens[i];
  }
  const w = width * Math.pow(Math.sin(Math.PI * clamp(bestT, 0.02, 0.98)), 0.55);
  return w / 2 - best;
}

interface Chain {
  side: number;
  /** Bezugsrichtung „außen“ (Streifen kräftig), quer zur Achse */
  out: Vec3;
  len: number;
}

/** Kette aus Kegeln (Glied, Schwanz); jeder Kegel kennt seinen Abschnitt s0..s1 der Kette. */
function chain(pts: Vec3[], radii: number[], k: number, tag: number, c: Chain, firstK = k): Prim[] {
  const out: Prim[] = [];
  let total = 0;
  const lens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(...sub(pts[i + 1], pts[i]));
    lens.push(l);
    total += l;
  }
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = cone(pts[i], pts[i + 1], radii[i], radii[i + 1], i === 0 ? firstK : k, tag);
    p.data = { s0: acc / total, s1: (acc + lens[i]) / total, side: c.side, ox: c.out[0], oy: c.out[1], oz: c.out[2], len: total };
    acc += lens[i];
    out.push(p);
  }
  return out;
}
/** Catmull-Rom-Punkte für weiche Ketten (Schwanz). */
function smoothPath(pts: Vec3[], n: number): Vec3[] {
  return catmull(pts, n);
}

// ---------------------------------------------------------------------------
// Kopf (Ursprung: Drehpunkt oben am Hals, Blick nach +z)
// ---------------------------------------------------------------------------

const HC: Vec3 = [0, 0.17, -0.005];
export const EYE: Vec3 = [0.076, 0.196, 0.134];
export const EYE_R = 0.055;

function headPrims(): { prims: Prim[]; nose: Prim[]; cavity: Prim[]; sockets: Prim[] } {
  const prims: Prim[] = [];
  // Schädel: breit und rund, Backen weit ausladend (wie das Maskottchen)
  prims.push(ellipsoid(HC, [0.198, 0.166, 0.17], null, 0, TAG.HEAD));
  prims.push(ellipsoid([0, 0.25, 0.05], [0.158, 0.1, 0.112], null, 0.05, TAG.HEAD));
  prims.push(ellipsoid([0, 0.05, -0.02], [0.13, 0.08, 0.12], null, 0.06, TAG.HEAD));
  for (const s of [1, -1]) {
    prims.push(ellipsoid([s * 0.074, 0.25, 0.11], [0.066, 0.032, 0.05], [0, 0, -s * 0.15], 0.03, TAG.BROW));
    prims.push(ellipsoid([s * 0.128, 0.092, 0.04], [0.124, 0.098, 0.106], null, 0.05, TAG.CHEEK));
  }
  prims.push(ellipsoid([0, 0.17, 0.125], [0.05, 0.08, 0.07], [0.25, 0, 0], 0.04, TAG.BRIDGE));
  for (const s of [1, -1]) prims.push(sphere([s * 0.05, 0.1, 0.164], 0.06, 0.025, TAG.MUZZLE));
  prims.push(ellipsoid([0, 0.04, 0.124], [0.062, 0.04, 0.052], null, 0.03, TAG.CHIN));
  // große, runde Nase (Korallrot)
  // Nase: gerundetes Dreieck, oben breit, unten zur Spitze
  const nose = [ellipsoid([0, 0.15, 0.208], [0.054, 0.026, 0.032], [0.14, 0, 0], 0.012, TAG.NOSE), cone([0, 0.146, 0.214], [0, 0.126, 0.208], 0.028, 0.011, 0.012, TAG.NOSE)];
  prims.push(...nose);
  // Backenbart: kräftige, spitze Büschel nach außen und unten
  const spike = (a: Vec3, b: Vec3, ra: number, tag: number = TAG.TUFT) => prims.push(cone(a, b, ra, 0.006, 0.022, tag));
  for (const s of [1, -1]) {
    spike([s * 0.18, 0.1, 0.0], [s * 0.3, 0.078, -0.035], 0.056);
    spike([s * 0.17, 0.05, 0.02], [s * 0.275, -0.018, -0.006], 0.05);
    spike([s * 0.185, 0.15, -0.02], [s * 0.272, 0.172, -0.07], 0.042);
    spike([s * 0.13, 0.025, 0.06], [s * 0.19, -0.052, 0.058], 0.04);
  }
  // Kinnbart
  spike([0, 0.035, 0.12], [0, -0.04, 0.11], 0.03);
  for (const s of [1, -1]) spike([s * 0.035, 0.035, 0.115], [s * 0.065, -0.03, 0.095], 0.026);
  // Büschel oben auf dem Kopf
  spike([0.0, 0.3, 0.03], [0.025, 0.405, -0.02], 0.036, TAG.CROWN);
  spike([-0.045, 0.3, 0.02], [-0.085, 0.38, -0.02], 0.03, TAG.CROWN);
  spike([0.05, 0.3, 0.0], [0.095, 0.37, -0.04], 0.028, TAG.CROWN);
  // Ohren mit Mulde und Flaum
  const cavity: Prim[] = [];
  const sockets: Prim[] = [];
  for (const s of [1, -1]) {
    const rot: Vec3 = [-0.22, s * 0.42, -s * 0.38];
    const c: Vec3 = [s * 0.148, 0.326, -0.044];
    const ear = ellipsoid(c, [0.076, 0.076, 0.03], rot, 0.025, TAG.EAR);
    ear.data = { side: s };
    prims.push(ear);
    const fwd = rotate(rot, [0, 0, 1]);
    prims.push(ellipsoid(add(c, scale(fwd, 0.029)), [0.054, 0.056, 0.027], rot, 0.008, TAG.EAR, true));
    // Flaum in der Ohrmulde
    const up = rotate(rot, [0, 1, 0]);
    const inner = add(c, add(scale(fwd, 0.008), scale(up, -0.02)));
    prims.push(cone(inner, add(inner, add(scale(up, 0.05), scale(fwd, 0.012))), 0.016, 0.004, 0.008, TAG.TUFT));
  }
  // Augenhöhlen (ausgeschnitten)
  for (const s of [1, -1]) {
    const so = sphere([s * EYE[0], EYE[1], EYE[2] + 0.004], 0.051, 0.014, TAG.SOCKET, true);
    sockets.push(so);
    prims.push(so);
  }
  return { prims, nose, cavity, sockets };
}

/** Kopfstreifen in Kugelwinkeln (φ: 0 vorn, + zur linken Seite des Tigers; θ: + oben) – kräftig wie gemalt. */
const HEAD_STRIPES: { pts: [number, number][]; w: number }[] = [
  // Brauen: dicke Pinselstriche über den Augen, nach außen steigend
  { pts: [[0.13, 0.47], [0.26, 0.565], [0.45, 0.62], [0.66, 0.6], [0.8, 0.52]], w: 0.034 },
  // Stirn: Mittelstrich und zwei Seitenstriche
  { pts: [[0, 0.98], [0.0, 0.83], [0.012, 0.66]], w: 0.03 },
  { pts: [[0.19, 1.0], [0.165, 0.86], [0.2, 0.73]], w: 0.024 },
  { pts: [[0.36, 1.02], [0.38, 0.9], [0.45, 0.79]], w: 0.02 },
  // Schläfen: drei waagerechte, spitz zulaufende Striche
  { pts: [[1.38, 0.66], [1.14, 0.63], [0.9, 0.69]], w: 0.034 },
  { pts: [[1.5, 0.43], [1.24, 0.4], [0.98, 0.45]], w: 0.036 },
  { pts: [[1.55, 0.21], [1.3, 0.19], [1.07, 0.24]], w: 0.03 },
  // Hinterkopf
  { pts: [[1.9, 0.98], [2.0, 0.58], [1.95, 0.2]], w: 0.032 },
  { pts: [[2.4, 1.02], [2.46, 0.62], [2.4, 0.26]], w: 0.032 },
  { pts: [[2.9, 1.08], [2.95, 0.7], [2.92, 0.32]], w: 0.03 },
  // Backen (auf Weiß)
  { pts: [[1.72, 0.0], [1.46, -0.035], [1.18, -0.02]], w: 0.028 },
  { pts: [[1.74, -0.21], [1.52, -0.235], [1.27, -0.19]], w: 0.026 },
];

/** Grenze des weißen Untergesichts (θ in Abhängigkeit von |φ|). */
function whiteBoundary(aphi: number) {
  const pts: [number, number][] = [
    [0, -0.075],
    [0.1, -0.07],
    [0.2, -0.05],
    [0.32, 0.0],
    [0.55, -0.02],
    [0.78, 0.03],
    [1.05, 0.08],
    [1.35, 0.06],
    [1.7, -0.1],
    [2.0, -0.3],
    [3.2, -0.5],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    if (aphi <= pts[i + 1][0]) {
      const t = (aphi - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
      const u = t * t * (3 - 2 * t);
      return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u;
    }
  }
  return -0.5;
}

function headFields(h: ReturnType<typeof headPrims>, x: number, y: number, z: number, out: Float32Array, o: number, o1: number, out1: Float32Array) {
  const vx = x - HC[0];
  const vy = y - HC[1];
  const vz = z - HC[2];
  const r = Math.hypot(vx, vy, vz) || 1e-6;
  const phi = Math.atan2(vx, vz);
  const theta = Math.asin(clamp(vy / r, -1, 1));
  const aphi = Math.abs(phi);
  const R0 = 0.18;
  const { p: near } = nearest(h.prims, x, y, z);

  // Weiß: Untergesicht, Brauenflecken, Büschel
  let white = (whiteBoundary(aphi) - theta) * R0;
  // helle Flecken über den Augen, unter den Brauen
  for (const s of [1, -1]) {
    const dphi = (phi - s * 0.4) / 0.17;
    const dth = (theta - 0.43) / 0.075;
    white = Math.max(white, (1 - Math.sqrt(dphi * dphi + dth * dth)) * 0.02);
  }
  if (near.tag === TAG.TUFT) white = Math.max(white, 0.02);
  if (near.tag === TAG.CROWN) white = Math.min(white, -0.01);

  // Schwarz: Streifen, Schnurrhaarpunkte, Lidstrich
  let black = -1;
  const X = aphi * Math.cos(theta) * R0;
  const Y = theta * R0;
  for (const st of HEAD_STRIPES) {
    const pts = st.pts.map(([p, t]) => [p * Math.cos(t) * R0, t * R0] as [number, number]);
    black = Math.max(black, stripe2(X, Y, pts, st.w));
  }
  // Schnurrhaarpunkte: kleine Reihe auf jedem Polster
  for (const [dp, dt] of [
    [0.2, -0.16],
    [0.265, -0.17],
    [0.33, -0.19],
    [0.245, -0.215],
  ]) {
    const d = Math.hypot((aphi - dp) * Math.cos(theta) * R0, (theta - dt) * R0);
    black = Math.max(black, 0.0033 - d);
  }
  // Lidstrich: kräftiger Rand um die Augen, oben dicker (wie gezeichnet)
  let socket = Infinity;
  for (const s of h.sockets) socket = Math.min(socket, Math.abs(primDist(s, x, y, z)));
  const lidW = 0.0058 + 0.0072 * smooth(EYE[1] - 0.012, EYE[1] + 0.035, y);
  black = Math.max(black, lidW - socket);
  // Haarbüschel oben: schwarze Spitzenstreifen
  if (near.tag === TAG.CROWN) {
    const t = coneT(near, x, y, z);
    black = Math.max(black, (t - 0.72) * 0.05);
  }

  // Ohren: Rückseite schwarz mit weißem Fleck, vorn weiß mit schwarzem Rand
  if (near.tag === TAG.EAR) {
    const m = near.m;
    const dx = x - near.cx;
    const dy = y - near.cy;
    const dz = z - near.cz;
    const qx = (m[0] * dx + m[1] * dy + m[2] * dz) / near.rx;
    const qy = (m[3] * dx + m[4] * dy + m[5] * dz) / near.ry;
    const qz = (m[6] * dx + m[7] * dy + m[8] * dz) / near.rz;
    const rad = Math.hypot(qx, qy);
    const front = smooth(-0.45, 0.15, qz);
    const rim = (rad - 0.72) * 0.05;
    const spot = (0.34 - Math.hypot(qx, qy + 0.12)) * 0.05;
    black = rim * front + -spot * (1 - front);
    white = -rim * front + spot * (1 - front);
  }

  let nose = -1;
  for (const n of h.nose) nose = Math.max(nose, 0.004 - primDist(n, x, y, z));

  // Mund, aufgemalt: offenes Lächeln zwischen Oberlippe (ω) und Unterlippe (U), Eckzähne, Zunge
  const u = Math.abs(X);
  const lipTop = (q: number) => -0.061 - 0.0068 * Math.sin(Math.PI * clamp(q / 0.036, 0, 1)) + 0.42 * Math.max(0, q - 0.033);
  const lipLow = (q: number) => -0.108 + 0.054 * (q / 0.054) ** 2;
  const om = lipTop(u);
  let mouth = Math.min(om - Y, Y - lipLow(u));
  if (u > 0.054) mouth = Math.min(mouth, (0.054 - u) * 2);
  if (Math.abs(phi) > 1.2) mouth = -1;
  // Umriss nur am Rand der Öffnung (keine Streulinien an den Mundwinkeln)
  const inBand = Math.abs(phi) < 1.2 && u < 0.057 && Y > lipLow(Math.min(u, 0.054)) - 0.005 && Y < om + 0.005;
  const outline = inBand ? 0.003 - Math.abs(mouth) : -1;
  for (const u0 of [0.022]) {
    const fang = Math.min(Y - (lipTop(u0) - 0.0135 + 2.0 * Math.abs(u - u0)), om - Y + 0.003);
    mouth = Math.min(mouth, -fang);
  }
  const tc = lipLow(0) + 0.0125;
  let tongue = (1 - Math.hypot(u / 0.032, (Y - tc) / 0.0135)) * 0.01;
  tongue = Math.min(tongue, mouth - 0.001);
  black = Math.max(black, outline);
  // Nasensteg und Lachfalten
  black = Math.max(black, stripe2(u, Y, [[0, -0.048], [0, -0.0545], [0, -0.0608]], 0.0042));
  black = Math.max(black, stripe2(u, Y, [[0.0495, -0.0528], [0.0555, -0.0462], [0.0628, -0.0412]], 0.0052));

  out[o] = black;
  out[o + 1] = white;
  out[o + 2] = -1;
  out[o + 3] = 0;
  out1[o1] = nose;
  out1[o1 + 1] = mouth;
  out1[o1 + 2] = tongue;
}

// ---------------------------------------------------------------------------
// Körper je Haltung (Ursprung am Boden zwischen den Füßen, Blick nach +z)
// ---------------------------------------------------------------------------

interface Skeleton {
  headPivot: Vec3;
  hem: number;
  collar: number;
  /** Halsachse (z) – der Rundhalsausschnitt sitzt vorn etwas tiefer */
  neckZ: number;
  /** Brustdruck: Mitte (x, y) und halbe Größe (x, y) */
  print: [number, number, number, number];
  torso: Prim[];
  legs: Prim[];
  armL: Prim[];
  /** rechter Arm: Oberarm (Drehpunkt Schulter), Unterarm mit Pfote (Drehpunkt Ellbogen) */
  shoulderR: Vec3;
  elbowR: Vec3;
  upperR: Prim[];
  lowerR: Prim[];
  tailBase: Vec3;
  tail: Prim[];
  prop: "clipboard" | "book" | "sketchpad" | null;
  seat: number;
}

const ARM_OUT_L: Vec3 = [0.8, 0, -0.6];
/** T-Shirt: kurzer Ärmel endet nach einem Drittel der Armlänge */
const CUFF = 0.3;

function armPrims(side: number, shoulder: Vec3, elbow: Vec3, wrist: Vec3, paw: Vec3, pawRot: Vec3): { upper: Prim[]; lower: Prim[] } {
  const out: Vec3 = [side * ARM_OUT_L[0], ARM_OUT_L[1], ARM_OUT_L[2]];
  const lenU = Math.hypot(...sub(elbow, shoulder));
  const lenF = Math.hypot(...sub(wrist, elbow));
  const len = lenU + lenF;
  const sE = lenU / len;
  const upper = cone(shoulder, elbow, 0.07, 0.06, 0.035, TAG.ARM);
  upper.data = { s0: 0, s1: sE, side, ox: out[0], oy: out[1], oz: out[2], len };
  // weiter Ärmel bis zum Saum (scharfe Kante zum Arm)
  const cuffPt = lerp3(shoulder, elbow, CUFF / sE);
  const sleeve = cone(lerp3(shoulder, elbow, 0.08), cuffPt, 0.083, 0.078, 0.004, TAG.ARM);
  sleeve.data = { s0: 0.08 * sE, s1: CUFF, side, ox: out[0], oy: out[1], oz: out[2], len, sleeve: 1 };
  const fur = cone(elbow, wrist, 0.06, 0.046, 0.01, TAG.ARM);
  fur.data = { s0: sE, s1: 1, side, ox: out[0], oy: out[1], oz: out[2], len, furOnly: 1 };
  const pw = ellipsoid(paw, [0.062, 0.07, 0.06], pawRot, 0.022, TAG.PAW);
  pw.data = { side };
  // Fingerkerben
  const grooves: Prim[] = [];
  for (const dx of [-0.022, 0, 0.022]) {
    const a = add(paw, rotate(pawRot, [dx, 0.03, 0.045]));
    const b = add(paw, rotate(pawRot, [dx, -0.045, 0.04]));
    grooves.push(cone(a, b, 0.0055, 0.0055, 0.005, TAG.PAW, true));
  }
  return { upper: [upper, sleeve], lower: [fur, pw, ...grooves] };
}

function legPrims(side: number, hip: Vec3, knee: Vec3, ankle: Vec3, foot: Vec3): Prim[] {
  const c: Chain = { side, out: [side * 0.75, 0, 0.66], len: 0 };
  const prims = chain([hip, knee, ankle], [0.102, 0.078, 0.06], 0.03, TAG.LEG, c, 0.045);
  const ft = ellipsoid(foot, [0.084, 0.058, 0.13], null, 0.03, TAG.FOOT);
  ft.data = { side };
  prims.push(ft);
  for (const dx of [-0.026, 0, 0.026]) prims.push(cone([foot[0] + dx, foot[1] + 0.034, foot[2] + 0.05], [foot[0] + dx, foot[1] - 0.02, foot[2] + 0.13], 0.006, 0.006, 0.005, TAG.FOOT, true));
  return prims;
}

function tailPrims(pts: Vec3[]): Prim[] {
  const path = smoothPath(pts, 16);
  const radii = path.map((_, i) => 0.054 - (i / (path.length - 1)) * 0.018);
  return chain(path, radii, 0.012, TAG.TAIL, { side: 0, out: [0, 1, 0], len: 0 }, 0.03);
}

/** Weiße Halskrause: spitze Büschel rund um den Hals vorn, über dem Kragen. */
function ruff(collar: number, neckZ: number): Prim[] {
  const out: Prim[] = [];
  for (let k = -3; k <= 3; k++) {
    const a = k * 0.36;
    const base: Vec3 = [Math.sin(a) * 0.085, collar + 0.035, neckZ + Math.cos(a) * 0.085];
    const tip: Vec3 = [Math.sin(a) * 0.13, collar - 0.012 - (k === 0 ? 0.012 : 0), neckZ + Math.cos(a) * 0.125];
    out.push(cone(base, tip, 0.03, 0.005, 0.018, TAG.RUFF));
  }
  return out;
}

/** Bein im Schritt: Oberschenkel um `a` nach vorn geschwenkt, Knie um `k` gebeugt (Seitenansicht y/z). */
function walkLeg(side: number, a: number, k: number): Prim[] {
  const hip: Vec3 = [side * 0.1, 0.56, 0];
  const knee: Vec3 = [side * 0.112, hip[1] - Math.cos(a) * 0.25, hip[2] + Math.sin(a) * 0.25];
  const ankle: Vec3 = [side * 0.118, knee[1] - Math.cos(a - k) * 0.21, knee[2] + Math.sin(a - k) * 0.21];
  const foot: Vec3 = [side * 0.122, ankle[1] - 0.042, ankle[2] + 0.07];
  return legPrims(side, hip, knee, ankle, foot);
}

function skeleton(pose: TigerPose, seat = 0.47): Skeleton {
  if (pose === "walkPad") {
    // geht locker, den Zeichenblock vor sich: links hält er den Block, rechts den Bleistift
    const standing = seat < 0;
    const p = standing ? 0 : seat * Math.PI * 2;
    const swing = standing ? 0 : Math.sin(p) * 0.46;
    const torso: Prim[] = [
      ellipsoid([0, 0.6, -0.015], [0.2, 0.135, 0.165], null, 0, TAG.PELVIS),
      ellipsoid([0, 0.76, 0.018], [0.225, 0.2, 0.188], null, 0.08, TAG.TORSO),
      ellipsoid([0, 0.925, -0.01], [0.198, 0.13, 0.15], null, 0.08, TAG.TORSO),
      sphere([0.166, 0.952, -0.015], 0.081, 0.06, TAG.TORSO),
      sphere([-0.166, 0.952, -0.015], 0.081, 0.06, TAG.TORSO),
      cone([0, 0.94, -0.01], [0, 1.07, 0.0], 0.095, 0.086, 0.05, TAG.NECK),
      ...ruff(1.012, -0.005),
    ];
    const legs = standing
      ? [...legPrims(1, [0.1, 0.56, 0], [0.116, 0.31, 0.03], [0.12, 0.1, 0.0], [0.125, 0.058, 0.07]), ...legPrims(-1, [-0.1, 0.56, 0], [-0.116, 0.31, 0.03], [-0.12, 0.1, 0.0], [-0.125, 0.058, 0.07])]
      : [...walkLeg(1, swing, 0.08 + 0.7 * Math.max(0, Math.cos(p))), ...walkLeg(-1, -swing, 0.08 + 0.7 * Math.max(0, -Math.cos(p)))];
    const hold = padPoint(PAD.w / 2 - 0.035, 0.03, -0.035);
    const L = armPrims(1, [0.18, 0.95, -0.015], [0.26, 0.76, 0.12], add(hold, [0.03, -0.02, -0.05]), hold, [0.3, -0.9, 0]);
    const tip = pencilTip(0);
    const paw = add(tip, [PENCIL_DIR[0] * 0.105, PENCIL_DIR[1] * 0.105, PENCIL_DIR[2] * 0.105]);
    const shoulderR: Vec3 = [-0.18, 0.95, -0.015];
    const elbowR: Vec3 = [-0.25 + (paw[0] + 0.07) * 0.3, 0.77, 0.12 + (paw[2] - 0.33) * 0.3];
    const R = armPrims(-1, shoulderR, elbowR, add(paw, [-0.02, -0.025, -0.035]), paw, [1.1, 0.4, 0]);
    const tail = tailPrims([
      [0, 0.54, -0.15],
      [0, 0.46, -0.3],
      [0.03 * Math.sin(p), 0.4, -0.45],
      [0.08 * Math.sin(p + 0.6), 0.42, -0.6],
      [0.12 * Math.sin(p + 1.2), 0.5, -0.7],
      [0.14 * Math.sin(p + 1.8), 0.62, -0.74],
      [0.14 * Math.sin(p + 2.4), 0.72, -0.72],
      [0.12 * Math.sin(p + 3), 0.8, -0.68],
    ]);
    return { headPivot: [0, 1.052, 0.0], hem: 0.565, collar: 1.012, neckZ: -0.005, print: [0, 0.872, 0.112, 0.112], torso, legs, armL: [...L.upper, ...L.lower], shoulderR, elbowR, upperR: R.upper, lowerR: R.lower, tailBase: [0, 0.54, -0.15], tail, prop: "sketchpad", seat };
  }
  if (pose === "sitDown") {
    // vom Stehen (Block vor sich) ins Sitzen auf dem Stapel: alle Gelenke stufenlos dazwischen,
    // die Knie heben sich dabei in einem kleinen Bogen nach vorn
    const t = Math.max(0, Math.min(1, seat));
    const S = PILE_SEAT;
    const L3 = (a: Vec3, b: Vec3): Vec3 => lerp3(a, b, t);
    const L1 = (a: number, b: number) => a + (b - a) * t;
    const base = padBase("sitDown", t);
    const bulge = 0.06 * Math.sin(Math.PI * t);
    const torso: Prim[] = [
      ellipsoid(L3([0, 0.6, -0.015], [0, S + 0.1, -0.07]), L3([0.2, 0.135, 0.165], [0.195, 0.13, 0.17]), null, 0, TAG.PELVIS),
      ellipsoid(L3([0, 0.76, 0.018], [0, S + 0.265, -0.035]), L3([0.225, 0.2, 0.188], [0.215, 0.2, 0.18]), null, 0.08, TAG.TORSO),
      ellipsoid(L3([0, 0.925, -0.01], [0, S + 0.43, -0.06]), L3([0.198, 0.13, 0.15], [0.195, 0.13, 0.15]), null, 0.08, TAG.TORSO),
      sphere(L3([0.166, 0.952, -0.015], [0.165, S + 0.457, -0.065]), L1(0.081, 0.08), 0.06, TAG.TORSO),
      sphere(L3([-0.166, 0.952, -0.015], [-0.165, S + 0.457, -0.065]), L1(0.081, 0.08), 0.06, TAG.TORSO),
      cone(L3([0, 0.94, -0.01], [0, S + 0.44, -0.06]), L3([0, 1.07, 0.0], [0, S + 0.575, -0.05]), 0.095, 0.086, 0.05, TAG.NECK),
      ...ruff(L1(1.012, S + 0.522), L1(-0.005, -0.055)),
    ];
    const legs = [1, -1].flatMap((sd) => {
      const knee = L3([sd * 0.116, 0.31, 0.03], [sd * 0.125, S + 0.085, 0.29]);
      knee[2] += bulge;
      return legPrims(sd, L3([sd * 0.1, 0.56, 0], [sd * 0.1, S + 0.09, -0.05]), knee, L3([sd * 0.12, 0.1, 0.0], [sd * 0.135, 0.1, sd > 0 ? 0.36 : 0.33]), L3([sd * 0.125, 0.058, 0.07], [sd * 0.138, 0.055, sd > 0 ? 0.43 : 0.4]));
    });
    const hold = padPoint(PAD.w / 2 - 0.035, 0.03, -0.035, base);
    const L = armPrims(1, L3([0.18, 0.95, -0.015], [0.18, S + 0.455, -0.065]), L3([0.26, 0.76, 0.12], [0.26, S + 0.27, 0.07]), add(hold, [0.03, -0.02, -0.05]), hold, [0.3, -0.9, 0]);
    const tip = pencilTip(0, base);
    const paw = add(tip, [PENCIL_DIR[0] * 0.105, PENCIL_DIR[1] * 0.105, PENCIL_DIR[2] * 0.105]);
    const shoulderR = L3([-0.18, 0.95, -0.015], [-0.18, S + 0.455, -0.065]);
    const elbowR: Vec3 = [-0.25 + (paw[0] + 0.07) * 0.3, L1(0.77, S + 0.275), L1(0.12, 0.07) + (paw[2] - L1(0.33, 0.28)) * 0.3];
    const R = armPrims(-1, shoulderR, elbowR, add(paw, [-0.02, -0.025, -0.035]), paw, [1.1, 0.4, 0]);
    const standTail: Vec3[] = [
      [0, 0.54, -0.15],
      [0, 0.46, -0.3],
      [0, 0.4, -0.45],
      [0.08 * Math.sin(0.6), 0.42, -0.6],
      [0.12 * Math.sin(1.2), 0.5, -0.7],
      [0.14 * Math.sin(1.8), 0.62, -0.74],
      [0.14 * Math.sin(2.4), 0.72, -0.72],
      [0.12 * Math.sin(3), 0.8, -0.68],
    ];
    const sitTail: Vec3[] = [
      [-0.02, S + 0.06, -0.2],
      [-0.12, S + 0.045, -0.21],
      [-0.21, S + 0.045, -0.11],
      [-0.235, S + 0.045, 0.05],
      [-0.23, S + 0.04, 0.2],
      [-0.215, S - 0.02, 0.33],
      [-0.205, S - 0.16, 0.37],
      [-0.2, S - 0.27, 0.35],
    ];
    const tail = tailPrims(standTail.map((a, i) => L3(a, sitTail[i])));
    return {
      headPivot: L3([0, 1.052, 0.0], [0, S + 0.562, -0.05]),
      hem: L1(0.565, S + 0.02),
      collar: L1(1.012, S + 0.522),
      neckZ: L1(-0.005, -0.055),
      print: [0, L1(0.872, S + 0.37), L1(0.112, 0.108), L1(0.112, 0.108)],
      torso,
      legs,
      armL: [...L.upper, ...L.lower],
      shoulderR,
      elbowR,
      upperR: R.upper,
      lowerR: R.lower,
      tailBase: L3([0, 0.54, -0.15], [-0.02, S + 0.06, -0.2]),
      tail,
      prop: "sketchpad",
      seat: t,
    };
  }
  if (pose === "sitDraw") {
    // sitzt auf dem Bücherstapel, den Block auf dem Schoß; zeichnet – oder wirft die Skizzen
    const S = PILE_SEAT;
    const base = SIT_OFF;
    const torso: Prim[] = [
      ellipsoid([0, S + 0.1, -0.07], [0.195, 0.13, 0.17], null, 0, TAG.PELVIS),
      ellipsoid([0, S + 0.265, -0.035], [0.215, 0.2, 0.18], null, 0.08, TAG.TORSO),
      ellipsoid([0, S + 0.43, -0.06], [0.195, 0.13, 0.15], null, 0.08, TAG.TORSO),
      sphere([0.165, S + 0.457, -0.065], 0.08, 0.06, TAG.TORSO),
      sphere([-0.165, S + 0.457, -0.065], 0.08, 0.06, TAG.TORSO),
      cone([0, S + 0.44, -0.06], [0, S + 0.575, -0.05], 0.095, 0.086, 0.05, TAG.NECK),
      ...ruff(S + 0.522, -0.055),
    ];
    // Beine baumeln locker über die Kante, die Füße stehen vorn auf dem Boden
    const legs = [...legPrims(1, [0.1, S + 0.09, -0.05], [0.125, S + 0.085, 0.29], [0.135, 0.1, 0.36], [0.138, 0.055, 0.43]), ...legPrims(-1, [-0.1, S + 0.09, -0.05], [-0.125, S + 0.085, 0.29], [-0.135, 0.1, 0.33], [-0.138, 0.055, 0.4])];
    const hold = padPoint(PAD.w / 2 - 0.035, 0.03, -0.035, base);
    const shL: Vec3 = [0.18, S + 0.455, -0.065];
    const L = armPrims(1, shL, [0.26, S + 0.27, 0.07], add(hold, [0.03, -0.02, -0.05]), hold, [0.3, -0.9, 0]);
    const shoulderR: Vec3 = [-0.18, S + 0.455, -0.065];
    let elbowR: Vec3;
    let R: { upper: Prim[]; lower: Prim[] };
    if (seat >= 2.5) {
      // Wurf: der Arm schnellt nach vorn unten zu seiner rechten Seite
      elbowR = [-0.37, S + 0.37, 0.03];
      R = armPrims(-1, shoulderR, elbowR, [-0.53, S + 0.31, 0.13], [-0.58, S + 0.29, 0.16], [0.9, 0.9, 0]);
    } else if (seat >= 1.5) {
      // Ausholen: die Pfote mit den Blättern hoch über der Schulter
      elbowR = [-0.33, S + 0.56, -0.1];
      R = armPrims(-1, shoulderR, elbowR, [-0.31, S + 0.72, -0.05], [-0.29, S + 0.77, -0.03], [-0.4, 0.4, 0]);
    } else {
      const tip = pencilTip(seat, base);
      const paw = add(tip, [PENCIL_DIR[0] * 0.105, PENCIL_DIR[1] * 0.105, PENCIL_DIR[2] * 0.105]);
      elbowR = [-0.25 + (paw[0] + 0.07) * 0.3, S + 0.275, 0.07 + (paw[2] - 0.28) * 0.3];
      R = armPrims(-1, shoulderR, elbowR, add(paw, [-0.02, -0.025, -0.035]), paw, [1.1, 0.4, 0]);
    }
    const tail = tailPrims([
      [-0.02, S + 0.06, -0.2],
      [-0.12, S + 0.045, -0.21],
      [-0.21, S + 0.045, -0.11],
      [-0.235, S + 0.045, 0.05],
      [-0.23, S + 0.04, 0.2],
      [-0.215, S - 0.02, 0.33],
      [-0.205, S - 0.16, 0.37],
      [-0.2, S - 0.27, 0.35],
    ]);
    return { headPivot: [0, S + 0.562, -0.05], hem: S + 0.02, collar: S + 0.522, neckZ: -0.055, print: [0, S + 0.37, 0.108, 0.108], torso, legs, armL: [...L.upper, ...L.lower], shoulderR, elbowR, upperR: R.upper, lowerR: R.lower, tailBase: [-0.02, S + 0.06, -0.2], tail, prop: "sketchpad", seat };
  }
  if (pose === "stand") {
    // kürzere, kräftige Beine; Pullover reicht über die Hüfte
    const torso: Prim[] = [
      ellipsoid([0, 0.6, -0.015], [0.2, 0.135, 0.165], null, 0, TAG.PELVIS),
      ellipsoid([0, 0.76, 0.018], [0.225, 0.2, 0.188], null, 0.08, TAG.TORSO),
      ellipsoid([0, 0.925, -0.01], [0.198, 0.13, 0.15], null, 0.08, TAG.TORSO),
      sphere([0.166, 0.952, -0.015], 0.081, 0.06, TAG.TORSO),
      sphere([-0.166, 0.952, -0.015], 0.081, 0.06, TAG.TORSO),
      cone([0, 0.94, -0.01], [0, 1.07, 0.0], 0.095, 0.086, 0.05, TAG.NECK),
    ];
    const legs = [...legPrims(1, [0.1, 0.56, 0], [0.116, 0.31, 0.03], [0.12, 0.1, 0.0], [0.125, 0.058, 0.07]), ...legPrims(-1, [-0.1, 0.56, 0], [-0.116, 0.31, 0.03], [-0.12, 0.1, 0.0], [-0.125, 0.058, 0.07])];
    torso.push(...ruff(1.012, -0.005));
    // linker Arm hält das Klemmbrett vor dem Bauch (unter dem Brustdruck)
    const L = armPrims(1, [0.18, 0.95, -0.015], [0.262, 0.745, 0.0], [0.1, 0.625, 0.25], [0.07, 0.628, 0.28], [0, -0.9, 0]);
    const shoulderR: Vec3 = [-0.18, 0.95, -0.015];
    const elbowR: Vec3 = [-0.252, 0.765, -0.02];
    const R = armPrims(-1, shoulderR, elbowR, [-0.264, 0.605, 0.035], [-0.268, 0.543, 0.055], [0.1, 0, 0]);
    const tail = tailPrims([
      [0, 0.54, -0.15],
      [0, 0.44, -0.3],
      [0.05, 0.32, -0.42],
      [0.16, 0.27, -0.5],
      [0.28, 0.34, -0.5],
      [0.34, 0.47, -0.44],
      [0.35, 0.6, -0.36],
      [0.33, 0.71, -0.3],
    ]);
    return { headPivot: [0, 1.052, 0.0], hem: 0.565, collar: 1.012, neckZ: -0.005, print: [0, 0.872, 0.112, 0.112], torso, legs, armL: [...L.upper, ...L.lower], shoulderR, elbowR, upperR: R.upper, lowerR: R.lower, tailBase: [0, 0.54, -0.15], tail, prop: "clipboard", seat: 0 };
  }
  const S = seat;
  const torso: Prim[] = [
    ellipsoid([0, S + 0.1, -0.07], [0.195, 0.13, 0.17], null, 0, TAG.PELVIS),
    ellipsoid([0, S + 0.265, -0.035], [0.215, 0.2, 0.18], null, 0.08, TAG.TORSO),
    ellipsoid([0, S + 0.43, -0.06], [0.195, 0.13, 0.15], null, 0.08, TAG.TORSO),
    sphere([0.165, S + 0.457, -0.065], 0.08, 0.06, TAG.TORSO),
    sphere([-0.165, S + 0.457, -0.065], 0.08, 0.06, TAG.TORSO),
    cone([0, S + 0.44, -0.06], [0, S + 0.575, -0.05], 0.095, 0.086, 0.05, TAG.NECK),
    ...ruff(S + 0.522, -0.055),
  ];
  const legs = [...legPrims(1, [0.1, S + 0.09, -0.05], [0.125, S + 0.085, 0.29], [0.13, 0.1, 0.33], [0.134, 0.055, 0.4]), ...legPrims(-1, [-0.1, S + 0.09, -0.05], [-0.125, S + 0.085, 0.29], [-0.13, 0.1, 0.33], [-0.134, 0.055, 0.4])];
  const book = pose === "sitBook";
  const L = book
    ? armPrims(1, [0.18, S + 0.455, -0.065], [0.245, S + 0.28, -0.02], [0.13, S + 0.31, 0.22], [0.11, S + 0.325, 0.26], [0.3, -0.6, 0])
    : armPrims(1, [0.18, S + 0.455, -0.065], [0.245, S + 0.27, -0.025], [0.17, S + 0.2, 0.2], [0.155, S + 0.19, 0.255], [0.5, 0, 0]);
  const shoulderR: Vec3 = [-0.18, S + 0.455, -0.065];
  const elbowR: Vec3 = book ? [-0.245, S + 0.28, -0.02] : [-0.245, S + 0.27, -0.025];
  const R = book
    ? armPrims(-1, shoulderR, elbowR, [-0.13, S + 0.31, 0.22], [-0.11, S + 0.325, 0.26], [0.3, 0.6, 0])
    : armPrims(-1, shoulderR, elbowR, [-0.17, S + 0.2, 0.2], [-0.155, S + 0.19, 0.255], [0.5, 0, 0]);
  const tail = tailPrims([
    [-0.02, S + 0.06, -0.2],
    [-0.12, S + 0.045, -0.21],
    [-0.21, S + 0.045, -0.11],
    [-0.235, S + 0.045, 0.05],
    [-0.23, S + 0.04, 0.2],
    [-0.215, S - 0.02, 0.33],
    [-0.205, S - 0.16, 0.37],
    [-0.2, S - 0.27, 0.35],
  ]);
  return { headPivot: [0, S + 0.562, -0.05], hem: S + 0.02, collar: S + 0.522, neckZ: -0.055, print: [0, S + 0.37, 0.108, 0.108], torso, legs, armL: [...L.upper, ...L.lower], shoulderR, elbowR, upperR: R.upper, lowerR: R.lower, tailBase: [-0.02, S + 0.06, -0.2], tail, prop: book ? "book" : null, seat: S };
}

function limbFields(p: Prim, x: number, y: number, z: number, out: Float32Array, o: number) {
  const t = coneT(p, x, y, z);
  const s = p.data.s0 + (p.data.s1 - p.data.s0) * t;
  const ax = p.ax + p.bdx * t;
  const ay = p.ay + p.bdy * t;
  const az = p.az + p.bdz * t;
  let ox = x - ax;
  let oy = y - ay;
  let oz = z - az;
  const ol = Math.hypot(ox, oy, oz) || 1;
  ox /= ol;
  oy /= ol;
  oz /= ol;
  const cosA = ox * p.data.ox + oy * p.data.oy + oz * p.data.oz;
  const L = p.data.len;
  let black = -1;
  let white = -1;
  let cloth = -1;
  let trim = 0;
  const band = (centers: number[], w: number, curve: number) => {
    const wf = smooth(-0.45, 0.55, cosA);
    for (const c of centers) {
      const cc = c + curve * (1 - cosA) * 0.04;
      black = Math.max(black, (w * wf) / 2 - Math.abs(s - cc) * L);
    }
  };
  if (p.tag === TAG.ARM) {
    cloth = p.data.furOnly ? -1 : (CUFF - s) * L;
    trim = 1;
    band([0.4, 0.52, 0.64, 0.76, 0.87, 0.95], 0.019, 1);
  } else if (p.tag === TAG.LEG) {
    band([0.16, 0.34, 0.6, 0.8], 0.022, 1.4);
    // innen weiß
    white = (-(ox * p.data.side) - 0.82) * 0.04;
  } else if (p.tag === TAG.TAIL) {
    const N = 7.5;
    const u = s * N + 0.35;
    const du = (Math.abs(u - Math.round(u)) / N) * L;
    black = Math.max(0.017 - du, (s - 0.86) * L);
  }
  out[o] = black;
  out[o + 1] = white;
  out[o + 2] = cloth;
  out[o + 3] = trim;
}

function bodyFields(sk: Skeleton, prims: Prim[], x: number, y: number, z: number, out: Float32Array, o: number, out1: Float32Array, o1: number) {
  const { p } = nearest(prims, x, y, z);
  out1[o1] = -1;
  out1[o1 + 1] = -1;
  out1[o1 + 2] = -1;
  if (p.tag === TAG.ARM || p.tag === TAG.LEG || p.tag === TAG.TAIL) {
    limbFields(p, x, y, z, out, o);
    return;
  }
  let black = -1;
  let white = -1;
  let cloth = -1;
  let trim = 0;
  if (p.tag === TAG.TORSO || p.tag === TAG.PELVIS || p.tag === TAG.NECK) {
    const hem = y - sk.hem;
    // Rundhals: vorn etwas tiefer ausgeschnitten
    const front = clamp((z - sk.neckZ) / 0.08, 0, 1) * (1 - clamp(Math.abs(x) / 0.12, 0, 1));
    const col = sk.collar - 0.032 * front - y;
    cloth = Math.min(hem, col);
    trim = clamp((hem - col) / 0.01 + 0.5, 0, 1);
    // Kehle weiß
    if (p.tag === TAG.NECK) {
      const t = coneT(p, x, y, z);
      white = z - (p.az + p.bdz * t) - 0.035;
    }
    // Brustdruck nur auf dem Oberkörper
    if (p.tag === TAG.TORSO) out1[o1 + 2] = -2;
    // Rücken über dem Kragen: zwei Streifen
    if (y > sk.collar - 0.02 && z < 0) black = Math.max(black, 0.012 - Math.abs(y - (sk.collar + 0.05)) - Math.max(0, Math.abs(x) - 0.06) * 0.4);
  } else if (p.tag === TAG.RUFF) {
    white = 0.02;
  } else if (p.tag === TAG.FOOT) {
    black = 0.007 - Math.abs(z - (p.cz - 0.03)) - Math.max(0, Math.abs(x - p.cx) - 0.03) * 0.5;
    black = Math.min(black, y - (p.cy + 0.02));
  }
  out[o] = black;
  out[o + 1] = white;
  out[o + 2] = cloth;
  out[o + 3] = trim;
}

// ---------------------------------------------------------------------------
// Netze
// ---------------------------------------------------------------------------

function bounds(prims: Prim[], pad = 0.03): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const p of prims) {
    if (p.sub) continue;
    min[0] = Math.min(min[0], p.bx - p.br);
    min[1] = Math.min(min[1], p.by - p.br);
    min[2] = Math.min(min[2], p.bz - p.br);
    max[0] = Math.max(max[0], p.bx + p.br);
    max[1] = Math.max(max[1], p.by + p.br);
    max[2] = Math.max(max[2], p.bz + p.br);
  }
  return { min: [min[0] - pad, min[1] - pad, min[2] - pad], max: [max[0] + pad, max[1] + pad, max[2] + pad] };
}

export interface PartData {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array | Uint16Array;
  f0: Float32Array;
  f1: Float32Array;
}

function buildPart(prims: Prim[], h: number, fields: (x: number, y: number, z: number, out: Float32Array, o: number, out1: Float32Array, o1: number) => void, offset: Vec3 = [0, 0, 0]): PartData {
  const f = field(prims);
  const b = bounds(prims);
  const m = surfaceNets(f, b.min, b.max, h);
  const f0 = new Float32Array(m.count * 4);
  const f1 = new Float32Array(m.count * 3);
  for (let v = 0; v < m.count; v++) fields(m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2], f0, v * 4, f1, v * 3);
  if (offset[0] || offset[1] || offset[2])
    for (let v = 0; v < m.count; v++) {
      m.positions[v * 3] -= offset[0];
      m.positions[v * 3 + 1] -= offset[1];
      m.positions[v * 3 + 2] -= offset[2];
    }
  return { positions: m.positions, normals: m.normals, indices: m.indices, f0, f1 };
}

export interface PoseMeta {
  headPivot: Vec3;
  print: [number, number, number, number];
  shoulderR: Vec3;
  elbowR: Vec3;
  tailBase: Vec3;
  prop: "clipboard" | "book" | "sketchpad" | null;
  seat: number;
}

export interface PoseData {
  meta: PoseMeta;
  body: PartData;
  upperR: PartData;
  lowerR: PartData;
  tail: PartData;
}

/** Kopf (für alle Haltungen gleich). */
export function headData(q = 1): PartData {
  const hp = headPrims();
  // Kopf feiner als der Körper: Augenränder, Mund und Streifen sind aufgemalte Felder je Ecke
  return buildPart(hp.prims, 0.0052 * q, (x, y, z, out, o, out1, o1) => headFields(hp, x, y, z, out, o, o1, out1));
}

/** Körper, rechter Arm (Ober- und Unterarm) und Schwanz einer Haltung. */
export function poseData(pose: TigerPose, seat = 0.47, q = 1): PoseData {
  const sk = skeleton(pose, seat);
  const bodyPrims = [...sk.torso, ...sk.legs, ...sk.armL];
  const body = buildPart(bodyPrims, 0.0105 * q, (x, y, z, out, o, out1, o1) => bodyFields(sk, bodyPrims, x, y, z, out, o, out1, o1));
  const upperR = buildPart(sk.upperR, 0.009 * q, (x, y, z, out, o, out1, o1) => bodyFields(sk, sk.upperR, x, y, z, out, o, out1, o1), sk.shoulderR);
  const lowerR = buildPart(sk.lowerR, 0.0082 * q, (x, y, z, out, o, out1, o1) => bodyFields(sk, sk.lowerR, x, y, z, out, o, out1, o1), sk.elbowR);
  const tail = buildPart(sk.tail, 0.009 * q, (x, y, z, out, o, out1, o1) => bodyFields(sk, sk.tail, x, y, z, out, o, out1, o1), sk.tailBase);
  return { meta: { headPivot: sk.headPivot, print: sk.print, shoulderR: sk.shoulderR, elbowR: sk.elbowR, tailBase: sk.tailBase, prop: sk.prop, seat: sk.seat }, body, upperR, lowerR, tail };
}

/** Alle Typed Arrays (für die Übergabe aus dem Worker). */
export function buffersOf(d: PartData | PoseData): ArrayBuffer[] {
  const parts: PartData[] = "meta" in d ? [d.body, d.upperR, d.lowerR, d.tail] : [d];
  return parts.flatMap((p) => [p.positions.buffer, p.normals.buffer, p.indices.buffer, p.f0.buffer, p.f1.buffer] as ArrayBuffer[]);
}
