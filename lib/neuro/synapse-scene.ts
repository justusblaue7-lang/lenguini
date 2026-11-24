import {
  addSomaPath,
  addTapered,
  drawComet,
  drawGlow,
  drawGrain,
  drawSpines,
  fillTree,
  fillTreeFast,
  fillTreeLitFast,
  makeSoma,
  strokeSlice,
  type Soma,
  type ViewCircle,
} from "./draw";
import {
  TAU,
  clamp,
  easeInOutCubic,
  hash,
  hexToRgb,
  lerp,
  mixRgb,
  mulberry32,
  rgba,
  rgbStr,
  smooth,
  smoother,
  type RGB,
} from "./math";
import type { SceneFactory } from "./scene";
import { bezierPolyline, growTree, makeBranch, placeSpines, pointAt, widthAt, type Branch, type Tree } from "./tree";

/**
 * SYNAPSE SCROLL – Szene 1.
 *
 * Eine reine Funktion des Scrollfortschritts p (0..1). Dramaturgie:
 *
 *   0.00–0.11  Iris: aus dem Orange des Heros öffnet sich ein dunkler Raum
 *   0.03–0.40  zwei Nervenzellen wachsen; Sondierungs-Filopodien tasten und
 *              ziehen sich zurück (Fehlversuche), Axon bekommt Myelin
 *   0.24–0.44  Kamerafahrt (logarithmischer Zoom) auf die Kontaktstelle
 *   0.43–0.68  Makroansicht: Aktionspotenzial → Vesikel verschmelzen →
 *              Botenstoff quert den Spalt → Rezeptoren zünden → EPSP läuft
 *              zum Soma. Dreimal, jedes Mal stärker; der Dornkopf wächst
 *              (strukturelle LTP), eine zweite Synapse sprießt
 *   0.68–0.87  Kamera zieht zurück; Erregungswellen laufen über beide Bäume,
 *              ein Ring weckt das ferne Netz
 *   0.88–0.98  Das Licht flutet zurück ins Markenorange; die Zellen bleiben
 *              als Ton-in-Ton-Silhouette zurück (Poster)
 *
 * Koordinaten: Bühnenraum 1600×1000. Im Hochformat wird die ganze Welt um 90°
 * gedreht, damit die beiden Zellen übereinander statt nebeneinander liegen.
 */

const COL = {
  orange: hexToRgb("#F26A21"),
  ember: hexToRgb("#FF8A3D"),
  gold: hexToRgb("#FFC47E"),
  cream: hexToRgb("#FFE9C9"),
  hot: hexToRgb("#FFF4E0"),
  coral: hexToRgb("#F0644A"),
  dorm: hexToRgb("#D2A074"),
  dormB: hexToRgb("#D08A7A"),
  bgA: hexToRgb("#0C0704"),
  bgB: hexToRgb("#27170D"),
  nucleus: hexToRgb("#100805"),
};

/** Deckende Mischfarben (Dendrit über Bühnenhintergrund): Strokes überlappen sich an Gabelungen ohne Aufhellung. */
const BG_APPROX = hexToRgb("#1A0F09");
const TREE_A = rgbStr(mixRgb(BG_APPROX, COL.dorm, 0.72));
const TREE_B = rgbStr(mixRgb(BG_APPROX, COL.dormB, 0.72));

const FOCUS_WIDE = { x: 800, y: 500 };
const CONTACT = { x: 797, y: 493 };
const BOUTON = { cx: 781, cy: 493, rx: 12.8, ry: 11.2 };
const HEAD = { cx: 809.5, cy: 492.5, r0: 6.4, r1: 9.6 };
const FAR_X0 = -500;
const FAR_Y0 = -400;
const FAR_W = 2600;
const FAR_H = 1800;

/** Ausschüttungen: Zeitpunkt (Fortschritt) und Zahl der Botenstoff-Teilchen. */
const RELEASES = [
  { t: 0.478, n: 14, ves: 3 },
  { t: 0.548, n: 26, ves: 5 },
  { t: 0.618, n: 42, ves: 7 },
];
const PULSE_LEN = 0.046;
const EPSP_DELAY = 0.028;
const EPSP_LEN = 0.06;

interface Filo {
  x0: number;
  y0: number;
  ang: number;
  len: number;
  t0: number;
  t1: number;
  t2: number;
  amp: number;
  phase: number;
  w: number;
}

interface Vesicle {
  x: number;
  y: number;
  r: number;
  rel: number;
  ph: number;
}

interface Particle {
  sx: number;
  sy: number;
  phi: number;
  delay: number;
  dur: number;
  ph: number;
  amp: number;
  rel: number;
}

interface FarNeuron {
  soma: Soma;
  tree: Tree;
}

interface FarLayer {
  depth: number;
  alpha: number;
  neurons: FarNeuron[];
}

interface Myelin {
  s0: number;
  s1: number;
}

interface World {
  somaA: Soma;
  treeA: Tree;
  axon: Branch;
  axonMainLen: number;
  myelin: Myelin[];
  up: Branch;
  down: Branch;
  somaB: Soma;
  treeB: Tree;
  axonB: Branch;
  apical: Branch;
  apicalTree: Tree;
  neck: Branch;
  neckBase: { x: number; y: number; s: number };
  newNeck: Branch;
  newHead: { x: number; y: number; r: number };
  filo: Filo[];
  vesicles: Vesicle[];
  particles: Particle[];
  receptors: number[];
  far: FarLayer[];
  dust: Array<{ x: number; y: number; band: number; rp: number; a: number; ph: number }>;
}

function quadBranch(
  a: { x: number; y: number },
  c: { x: number; y: number },
  b: { x: number; y: number },
  w0: number,
  w1: number,
): Branch {
  const xs: number[] = [];
  const ys: number[] = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const mt = 1 - t;
    xs.push(mt * mt * a.x + 2 * mt * t * c.x + t * t * b.x);
    ys.push(mt * mt * a.y + 2 * mt * t * c.y + t * t * b.y);
  }
  return makeBranch(xs, ys, w0, w1);
}

function polyBranch(
  pts: { xs: number[]; ys: number[] },
  w0: number,
  w1: number,
): Branch {
  return makeBranch(pts.xs, pts.ys, w0, w1);
}

function makeFarLayer(seed: number, depth: number, alpha: number, count: number, scale: number, wBase: number): FarLayer {
  const rng = mulberry32(seed);
  const neurons: FarNeuron[] = [];
  let guard = 0;
  while (neurons.length < count && guard++ < 400) {
    const x = FAR_X0 + 120 + rng() * (FAR_W - 240);
    const y = FAR_Y0 + 100 + rng() * (FAR_H - 200);
    // Die Mitte (Kontaktbereich) bleibt frei – dort wohnt die Handlung.
    if (x > 520 && x < 1080 && y > 330 && y < 680) continue;
    if (neurons.some((n) => Math.hypot(n.soma.cx - x, n.soma.cy - y) < 330 * scale)) continue;
    const rr = (22 + rng() * 10) * scale;
    const nRoots = 4 + Math.floor(rng() * 2);
    const roots = [];
    const a0 = rng() * TAU;
    const lobes: number[] = [];
    for (let i = 0; i < nRoots; i++) {
      const a = a0 + (i / nRoots) * TAU + (rng() - 0.5) * 0.5;
      lobes.push(a);
      roots.push({ x: x + Math.cos(a) * rr * 1.1, y: y + Math.sin(a) * rr * 1.1, angle: a, len: (66 + rng() * 40) * scale, w: wBase });
    }
    const soma = makeSoma(seed * 7 + neurons.length, x, y, rr * 0.8, { lobes: [], stretch: 0.1, rot: rng() * TAU });
    void lobes;
    const tree = growTree({
      seed: seed * 13 + neurons.length,
      roots,
      maxDepth: 3,
      lenDecay: 0.76,
      curl: 0.5,
      step: 8,
      avoid: 22 * scale,
      lateral: 0.4,
      minLen: 18 * scale,
    });
    neurons.push({ soma, tree });
  }
  return { depth, alpha, neurons };
}

let worldMemo: World | null = null;

function buildWorld(): World {
  // ---- Neuron A (präsynaptisch, links) ----
  const aAngles = [Math.PI + 0.12, Math.PI - 0.62, Math.PI + 0.85, -1.45, 1.6];
  const somaA = makeSoma(11, 330, 522, 30, { lobes: [...aAngles, -0.05], stretch: 0.2, rot: 0.15 });
  const treeA = growTree({
    seed: 101,
    roots: aAngles.map((a, i) => ({
      x: 330 + Math.cos(a) * 33,
      y: 522 + Math.sin(a) * 33,
      angle: a,
      len: 82 + (i % 3) * 9,
      w: 5.6,
    })),
    maxDepth: 4,
    lenDecay: 0.76,
    spread: [0.34, 0.78],
    curl: 0.5,
    step: 6,
    spineSpacing: 30,
    spineMinDepth: 2,
    avoid: 18,
    lateral: 0.55,
    minLen: 16,
    bounds: { minX: -120, minY: -60, maxX: 700, maxY: 1060 },
  });

  const axonPts = bezierPolyline([360, 519], [520, 462], [612, 566], [748, 500], 1.6, { amp: 5, freq: 1.7, phase: 0.8 });
  const leadPts = bezierPolyline([748, 500], [759, 497], [768, 494], [781, 493], 1.2);
  const axonMainLen = makeBranch(axonPts.xs, axonPts.ys, 1, 1).len;
  const axon = makeBranch(axonPts.xs.concat(leadPts.xs.slice(1)), axonPts.ys.concat(leadPts.ys.slice(1)), 3.5, 1.9);
  const up = polyBranch(bezierPolyline([748, 500], [756, 482], [764, 468], [772, 457], 1.2), 1.7, 1.2);
  const down = polyBranch(bezierPolyline([748, 500], [756, 516], [766, 528], [774, 536], 1.2), 1.7, 1.2);

  const myelin: Myelin[] = [];
  for (let s = 46; s + 46 < axonMainLen - 24; s += 61) myelin.push({ s0: s, s1: s + 46 });

  // ---- Neuron B (postsynaptisch, rechts) ----
  const bAngles = [-2.55, 2.4, -1.2, -0.4, 0.95, 1.7];
  const somaB = makeSoma(23, 1290, 478, 36, { lobes: [Math.PI, ...bAngles, 0.2], stretch: 0.1, rot: -0.3 });
  const treeB = growTree({
    seed: 202,
    roots: bAngles.map((a, i) => ({
      x: 1290 + Math.cos(a) * 39,
      y: 478 + Math.sin(a) * 39,
      angle: a,
      len: 88 + (i % 3) * 10,
      w: 6.2,
    })),
    maxDepth: 4,
    lenDecay: 0.77,
    spread: [0.34, 0.8],
    curl: 0.52,
    step: 6,
    spineSpacing: 17,
    spineMinDepth: 1,
    avoid: 17,
    lateral: 0.6,
    minLen: 15,
    bounds: { minX: 900, minY: -80, maxX: 1760, maxY: 1080 },
  });
  const axonB = polyBranch(bezierPolyline([1327, 486], [1450, 540], [1570, 600], [1800, 650], 2.2), 3.2, 2.0);

  const apical = polyBranch(
    bezierPolyline([1253, 481], [1130, 418], [962, 572], [792, 519], 1.6, { amp: 7, freq: 1.4, phase: 2.1 }),
    6.8,
    1.7,
  );
  const spineRng = mulberry32(555);
  const apicalSpines = placeSpines(apical, 0, 19, spineRng, 40, apical.len - 40);
  const apicalTree: Tree = { branches: [apical], spines: apicalSpines, maxDist: apical.len };

  // Fußpunkt der Synapsen-Spine: nächster Apical-Punkt zu (815, 520).
  let bestI = 0;
  let bestD = 1e9;
  for (let i = 0; i < apical.xs.length; i++) {
    const d = Math.hypot(apical.xs[i] - 815, apical.ys[i] - 521);
    if (d < bestD) {
      bestD = d;
      bestI = i;
    }
  }
  const neckBase = { x: apical.xs[bestI], y: apical.ys[bestI], s: apical.cum[bestI] };
  const neckTop = { x: HEAD.cx + 1, y: HEAD.cy + HEAD.r1 * 0.8 };
  const neck = quadBranch(neckTop, { x: (neckTop.x + neckBase.x) / 2 + 5, y: (neckTop.y + neckBase.y) / 2 }, neckBase, 3.4, 2.4);

  // Zweite, spät sprießende Spine zur unteren Endknospe von A.
  const tip = pointAt(apical, apical.len - 8);
  const newHead = { x: 780.4, y: 531.4, r: 2.7 };
  const newNeck = quadBranch(tip, { x: (tip.x + newHead.x) / 2 + 1, y: (tip.y + newHead.y) / 2 + 5 }, { x: newHead.x + 1.8, y: newHead.y + 1.6 }, 1.7, 1.2);

  // ---- Sondierungs-Filopodien (Fehlversuche) ----
  const apTip = pointAt(apical, apical.len);
  const filo: Filo[] = [
    { x0: 748, y0: 500, ang: -0.35, len: 46, t0: 0.15, t1: 0.25, t2: 0.35, amp: 5, phase: 0.4, w: 1.1 },
    { x0: 748, y0: 500, ang: 0.5, len: 40, t0: 0.19, t1: 0.29, t2: 0.38, amp: 4, phase: 2.2, w: 1.0 },
    { x0: 748, y0: 500, ang: -0.95, len: 31, t0: 0.11, t1: 0.2, t2: 0.29, amp: 4, phase: 4.1, w: 0.9 },
    { x0: apTip.x, y0: apTip.y, ang: Math.PI + 0.12, len: 48, t0: 0.14, t1: 0.24, t2: 0.34, amp: 5, phase: 1.1, w: 1.1 },
    { x0: apTip.x, y0: apTip.y, ang: Math.PI - 0.6, len: 40, t0: 0.2, t1: 0.3, t2: 0.375, amp: 4, phase: 3.3, w: 1.0 },
    { x0: apTip.x, y0: apTip.y, ang: Math.PI + 0.85, len: 35, t0: 0.12, t1: 0.21, t2: 0.3, amp: 4, phase: 5.0, w: 0.9 },
  ];

  // ---- Vesikel in der Endknospe ----
  const vr = mulberry32(777);
  const vesicles: Vesicle[] = [];
  for (let i = 0; i < 22; i++) {
    const a = vr() * TAU;
    const d = Math.sqrt(vr()) * 0.78;
    vesicles.push({
      x: BOUTON.cx + 1.6 + Math.cos(a) * d * BOUTON.rx * 0.85,
      y: BOUTON.cy + Math.sin(a) * d * BOUTON.ry * 0.85,
      r: 1.2 + vr() * 0.35,
      rel: -1,
      ph: vr() * TAU,
    });
  }
  // Die dem Spalt nächsten Vesikel docken zuerst an.
  const order = vesicles.map((_, i) => i).sort((a, b) => vesicles[b].x - vesicles[a].x);
  let oi = 0;
  RELEASES.forEach((rel, ri) => {
    for (let j = 0; j < rel.ves; j++) vesicles[order[oi++]].rel = ri;
  });

  // ---- Botenstoff-Teilchen ----
  const pr = mulberry32(888);
  const particles: Particle[] = [];
  RELEASES.forEach((rel, ri) => {
    for (let i = 0; i < rel.n; i++) {
      const th = (pr() - 0.5) * 1.1;
      particles.push({
        sx: BOUTON.cx + Math.cos(th) * BOUTON.rx,
        sy: BOUTON.cy + Math.sin(th) * BOUTON.ry,
        phi: Math.PI + (pr() - 0.5) * 1.5,
        delay: pr(),
        dur: pr(),
        ph: pr() * TAU,
        amp: 0.7 + pr() * 1.5,
        rel: ri,
      });
    }
  });
  const receptors = [-0.78, -0.55, -0.32, -0.1, 0.1, 0.32, 0.55, 0.78];

  // ---- Ferne Schichten + Staub ----
  const far = [makeFarLayer(31, 0.28, 0.36, 8, 1.55, 3.2), makeFarLayer(47, 0.55, 0.5, 11, 1.05, 2.1)];
  const dr = mulberry32(999);
  const dust = Array.from({ length: 96 }, (_, i) => {
    const big = i >= 84;
    return {
      x: -300 + dr() * 2200,
      y: -200 + dr() * 1400,
      band: big ? 2 : Math.floor(dr() * 3),
      // rp: Radius in Bildschirm-Pixeln (unabhängig vom Zoom, wie Linsenunschärfe)
      rp: big ? 46 + dr() * 70 : 4 + dr() * 13,
      a: big ? 0.028 + dr() * 0.03 : 0.05 + dr() * 0.2,
      ph: dr() * TAU,
    };
  });

  return {
    somaA,
    treeA,
    axon,
    axonMainLen,
    myelin,
    up,
    down,
    somaB,
    treeB,
    axonB,
    apical,
    apicalTree,
    neck,
    neckBase,
    newNeck,
    newHead,
    filo,
    vesicles,
    particles,
    receptors,
    far,
    dust,
  };
}

function getWorld(): World {
  if (!worldMemo) worldMemo = buildWorld();
  return worldMemo;
}

/** Glocke: steigt vor t0 auf, fällt nach t0 ab (alles in Fortschrittseinheiten). */
function bump(p: number, t0: number, rise: number, fall: number): number {
  return smooth(t0 - rise, t0, p) * (1 - smooth(t0, t0 + fall, p));
}

interface State {
  iris: number;
  alive: number;
  gGen: number;
  axonG: number;
  apicalG: number;
  axonBG: number;
  termG: number;
  myelin: number;
  boutonT: number;
  spineT: number;
  contact: number;
  ltp: number;
  newSpine: number;
  actA: number;
  actB: number;
  waveA: number;
  waveB: number;
  reveal: number;
  flood: number;
  boutonAct: number;
  headAct: number;
  cleftAct: number;
}

function computeState(p: number): State {
  let boutonAct = 0;
  let headAct = 0;
  let cleftAct = 0;
  for (const r of RELEASES) {
    boutonAct += bump(p, r.t, 0.012, 0.05);
    cleftAct += bump(p, r.t + 0.012, 0.01, 0.045);
    headAct += bump(p, r.t + 0.024, 0.014, 0.06);
  }
  // Soma-Aktivierung: A feuert beim Start jedes Pulses, B wenn die EPSPs ankommen.
  let actA = 0;
  let actB = 0;
  for (const r of RELEASES) {
    actA += bump(p, r.t - PULSE_LEN, 0.01, 0.05);
    actB += bump(p, r.t + EPSP_DELAY + EPSP_LEN, 0.02, 0.07);
  }
  return {
    iris: easeInOutCubic(smooth(0.0, 0.115, p)),
    alive: smooth(0.0, 0.12, p),
    gGen: lerp(0.1, 1, smoother(0.03, 0.34, p)),
    axonG: smoother(0.05, 0.4, p),
    apicalG: smoother(0.06, 0.405, p),
    axonBG: smoother(0.08, 0.34, p),
    termG: smooth(0.34, 0.41, p),
    myelin: smooth(0.2, 0.44, p),
    boutonT: smooth(0.385, 0.435, p),
    spineT: smooth(0.375, 0.44, p),
    contact: smooth(0.425, 0.452, p),
    ltp: smooth(0.5, 0.66, p),
    newSpine: smooth(0.64, 0.71, p),
    actA: clamp(actA),
    actB: clamp(actB),
    waveA: smooth(0.7, 0.85, p),
    waveB: smooth(0.69, 0.84, p),
    reveal: smooth(0.72, 0.9, p),
    flood: easeInOutCubic(smooth(0.885, 0.975, p)),
    boutonAct: clamp(boutonAct),
    headAct: clamp(headAct),
    cleftAct: clamp(cleftAct),
  };
}

/** Helligkeit über einen Baum, wenn die Erregungswelle `front` (Pfaddistanz) erreicht hat. */
function waveLit(dist: number, front: number): number {
  const d = front - dist;
  if (d < 0) return 0;
  const after = 0.5 * smooth(0, 70, d);
  const edge = 0.9 * Math.exp(-Math.pow((d - 16) / 28, 2));
  return Math.min(1, after + edge);
}

export const createSynapseScene: SceneFactory = (canvas, ctx) => {
  const W = getWorld();
  void canvas;

  let w = 1;
  let h = 1;
  let dpr = 1;
  let k = 1;
  let ax = 0;
  let ay = 0;
  let rot = 0;
  let zMax = 6.2;
  let portrait = false;
  let viewCircle: ViewCircle | undefined;
  let farBmp: Array<{ dim: HTMLCanvasElement; lit: HTMLCanvasElement; depth: number; alpha: number }> = [];
  const fx = document.createElement("canvas");
  const fxCtx = fx.getContext("2d");

  function scaleCanvas(src: HTMLCanvasElement, nw: number, nh: number): HTMLCanvasElement {
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(nw));
    out.height = Math.max(1, Math.round(nh));
    const og = out.getContext("2d");
    if (!og) return src;
    og.imageSmoothingQuality = "high";
    og.drawImage(src, 0, 0, out.width, out.height);
    return out;
  }

  /**
   * Die ferne Schicht wird mit doppelter Auflösung gezeichnet, auf die Zielgröße
   * heruntergerechnet (das glättet die dünnen Linien, die sonst als Treppchen
   * und Punktketten aliasen) und dann durch Herunter-/Hochskalieren weich
   * gezeichnet. Läuft nur einmal pro Resize, nicht pro Frame.
   */
  function finishFar(src: HTMLCanvasElement, q: number, passes: number): HTMLCanvasElement {
    let cur = scaleCanvas(src, FAR_W * q, FAR_H * q);
    for (let i = 0; i < passes; i++) {
      const small = scaleCanvas(cur, cur.width / 2, cur.height / 2);
      cur = scaleCanvas(small, cur.width, cur.height);
    }
    return cur;
  }

  function renderFar(layer: FarLayer, lit: boolean, q: number): HTMLCanvasElement {
    const qs = q * 2;
    const c = document.createElement("canvas");
    c.width = Math.ceil(FAR_W * qs);
    c.height = Math.ceil(FAR_H * qs);
    const g = c.getContext("2d");
    if (!g) return c;
    g.setTransform(qs, 0, 0, qs, -FAR_X0 * qs, -FAR_Y0 * qs);
    for (const n of layer.neurons) {
      g.fillStyle = lit ? rgba(COL.gold, 0.6) : rgba(COL.dorm, 0.62);
      fillTree(g, n.tree, n.tree.maxDist, 1, undefined, 1.3);
      // Weicher Zellkörper statt harter Polygonkante: die ferne Schicht ist
      // "unscharf", das gehört zur Tiefenwirkung.
      const sr = n.soma.r;
      const sg = g.createRadialGradient(n.soma.cx, n.soma.cy, 0, n.soma.cx, n.soma.cy, sr * 1.9);
      sg.addColorStop(0, lit ? rgba(COL.ember, 0.95) : rgba(COL.dorm, 0.8));
      sg.addColorStop(0.45, lit ? rgba(COL.ember, 0.6) : rgba(COL.dorm, 0.45));
      sg.addColorStop(1, lit ? rgba(COL.ember, 0) : rgba(COL.dorm, 0));
      g.fillStyle = sg;
      g.beginPath();
      g.arc(n.soma.cx, n.soma.cy, sr * 1.9, 0, TAU);
      g.fill();
      if (lit) {
        g.globalCompositeOperation = "lighter";
        drawGlow(g, n.soma.cx, n.soma.cy, sr * 4.6, COL.orange, 0.5);
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 1;
      }
    }
    return finishFar(c, q, 1);
  }

  function resize(nw: number, nh: number, ndpr: number) {
    w = nw;
    h = nh;
    dpr = ndpr;
    fx.width = Math.round(w * dpr);
    fx.height = Math.round(h * dpr);
    portrait = h > w * 1.05;
    if (portrait) {
      k = Math.min(w / 1080, (h * 0.7) / 1760);
      rot = Math.PI / 2;
      ax = w * 0.5;
      ay = h * 0.4;
      zMax = 8.2;
    } else {
      k = Math.min(w / 1720, h / 1080);
      rot = 0;
      ax = w * 0.5;
      ay = h * 0.45;
      zMax = 6.2;
    }
    const q = w < 800 ? 0.32 : 0.5;
    farBmp = W.far.map((layer) => ({
      dim: renderFar(layer, false, q),
      lit: renderFar(layer, true, q),
      depth: layer.depth,
      alpha: layer.alpha,
    }));
  }

  function applyCam(c: CanvasRenderingContext2D, zoom: number, fx: number, fy: number, roll: number) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.translate(ax, ay);
    c.rotate(rot + roll);
    const sc = k * zoom;
    c.scale(sc, sc);
    c.translate(-fx, -fy);
  }

  function setCam(zoom: number, fx: number, fy: number, roll: number) {
    applyCam(ctx, zoom, fx, fy, roll);
  }

  function toScreen(x: number, y: number, zoom: number, fx: number, fy: number, roll: number) {
    const a = rot + roll;
    const dx = (x - fx) * k * zoom;
    const dy = (y - fy) * k * zoom;
    return { x: ax + dx * Math.cos(a) - dy * Math.sin(a), y: ay + dx * Math.sin(a) + dy * Math.cos(a) };
  }

  function camera(p: number) {
    const L = Math.log(zMax);
    const Lx = Math.log(1 / 0.9);
    const zin = easeInOutCubic(smooth(0.24, 0.44, p));
    const zout = easeInOutCubic(smooth(0.68, 0.87, p));
    const lnZ = zin * L - zout * (L + Lx);
    const f = clamp(lnZ / L);
    return {
      lnZ,
      z: Math.exp(lnZ),
      fx: lerp(FOCUS_WIDE.x, CONTACT.x, f),
      fy: lerp(FOCUS_WIDE.y, CONTACT.y, f),
      roll: lerp(-0.04, 0, zin) + 0.02 * zout,
    };
  }

  type Cam = ReturnType<typeof camera>;

  // -------------------------------------------------------------------------
  // Zeichen-Bausteine
  // -------------------------------------------------------------------------

  function add(fn: () => void) {
    ctx.globalCompositeOperation = "lighter";
    fn();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  function drawSoma(soma: Soma, act: number, warm: RGB, base: RGB, time: number) {
    const breathe = 1 + 0.025 * Math.sin(time * 1.5 + soma.cx * 0.01);
    add(() => drawGlow(ctx, soma.cx, soma.cy, soma.r * (3.2 + act * 2.6) * breathe, COL.orange, 0.1 + 0.36 * act));
    const c = mixRgb(base, warm, act);
    const g = ctx.createRadialGradient(soma.cx, soma.cy, soma.r * 0.15, soma.cx, soma.cy, soma.r * 1.3);
    g.addColorStop(0, rgba(mixRgb(c, COL.nucleus, 0.55), 0.92));
    g.addColorStop(0.72, rgba(c, 0.86));
    g.addColorStop(1, rgba(mixRgb(c, COL.hot, 0.4), 0.92));
    ctx.fillStyle = g;
    ctx.beginPath();
    addSomaPath(ctx, soma);
    ctx.fill();
    ctx.strokeStyle = rgba(mixRgb(c, COL.hot, 0.55), 0.5 + 0.3 * act);
    ctx.lineWidth = 1.1;
    ctx.stroke();
    const n = soma.nucleus;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, n.rx, n.ry, n.rot, 0, TAU);
    ctx.fillStyle = rgba(COL.nucleus, 0.62);
    ctx.fill();
    ctx.strokeStyle = rgba(mixRgb(c, COL.hot, 0.4), 0.25);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(soma.nucleolus.x, soma.nucleolus.y, soma.nucleolus.r, 0, TAU);
    ctx.fillStyle = rgba(mixRgb(c, COL.hot, 0.5), 0.5 + 0.35 * act);
    ctx.fill();
    ctx.fillStyle = rgba(COL.hot, 0.2 + 0.25 * act);
    ctx.beginPath();
    for (let i = 0; i < soma.granules.length; i += 3) {
      const gx = soma.granules[i];
      const gy = soma.granules[i + 1];
      const gr = soma.granules[i + 2];
      ctx.moveTo(gx + gr, gy);
      ctx.arc(gx, gy, gr, 0, TAU);
    }
    ctx.fill();
  }

  function growthCones(tips: Array<{ x: number; y: number }>, size: number, alpha: number) {
    if (!tips.length) return;
    add(() => {
      const stride = Math.max(1, Math.floor(tips.length / 14));
      for (let i = 0; i < tips.length; i += stride) drawGlow(ctx, tips[i].x, tips[i].y, size, COL.gold, alpha);
    });
  }

  /** Zylinder-Anmutung: Mittellicht entlang eines Asts; die Breite folgt der Astbreite. */
  function centerLight(br: Branch, sLo: number, sHi: number, frac: number, color: string) {
    if (sHi <= sLo) return;
    ctx.strokeStyle = color;
    ctx.lineCap = "butt";
    const seg = 22;
    for (let sPos = sLo; sPos < sHi; sPos += seg) {
      const sEnd = Math.min(sHi, sPos + seg);
      ctx.lineWidth = Math.max(0.3, widthAt(br, (sPos + sEnd) / 2) * frac);
      strokeSlice(ctx, br, sPos, sEnd);
    }
  }

  /** Mikrotubuli: feine Perlenschnur im Inneren, nur im Makrobereich sichtbar. */
  function microtubules(br: Branch, sLo: number, sHi: number, alpha: number) {
    if (alpha < 0.03 || sHi <= sLo) return;
    ctx.setLineDash([1.3, 2.7]);
    ctx.lineWidth = 0.45;
    ctx.lineCap = "butt";
    ctx.strokeStyle = rgba(COL.cream, alpha);
    strokeSlice(ctx, br, sLo, sHi);
    ctx.setLineDash([]);
  }

  function drawFilo(f: Filo, p: number, color: RGB) {
    const g = smooth(f.t0, f.t1, p) - smooth(f.t1, f.t2, p);
    if (g <= 0.01) return;
    const L = f.len * g;
    const cs = Math.cos(f.ang);
    const sn = Math.sin(f.ang);
    ctx.beginPath();
    let tx = f.x0;
    let ty = f.y0;
    const N = 10;
    for (let i = 0; i <= N; i++) {
      const s = (L * i) / N;
      const wob = Math.sin(s * 0.14 + f.phase) * f.amp * (s / f.len);
      tx = f.x0 + cs * s - sn * wob;
      ty = f.y0 + sn * s + cs * wob;
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.strokeStyle = rgba(color, 0.55);
    ctx.lineWidth = f.w;
    ctx.lineCap = "round";
    ctx.stroke();
    add(() => drawGlow(ctx, tx, ty, 5, COL.gold, 0.55 * g));
  }

  // -------------------------------------------------------------------------
  // Neuron A
  // -------------------------------------------------------------------------

  function drawA(S: State, p: number, time: number, microT: number) {
    const front = S.gGen * W.treeA.maxDist;
    // Bloom: derselbe Baum nochmals, breiter und additiv – lässt die Zelle leuchten.
    add(() => {
      fillTreeFast(ctx, W.treeA, front, 3.4, rgba(COL.orange, 0.09 + 0.1 * S.alive), { view: viewCircle });
    });
    const tips: Array<{ x: number; y: number }> = [];
    fillTreeFast(ctx, W.treeA, front, 1, TREE_A, { view: viewCircle, tips });
    drawSpines(ctx, W.treeA, front, rgba(COL.dorm, 0.42), rgba(COL.dorm, 0.82), 1, viewCircle);
    if (S.gGen < 0.995) growthCones(tips, 5, 0.38);

    if (S.waveA > 0.001) {
      const f = lerp(-30, W.treeA.maxDist + 130, S.waveA);
      add(() => {
        ctx.fillStyle = rgba(COL.gold, 1);
        ctx.strokeStyle = rgba(COL.gold, 1);
        fillTreeLitFast(ctx, W.treeA, front, 1, (d) => waveLit(d, f), 0.7, viewCircle);
      });
    }

    // Axon samt Endverzweigungen
    const axLen = W.axon.len * S.axonG;
    ctx.fillStyle = rgba(COL.dorm, 0.62);
    ctx.beginPath();
    addTapered(ctx, W.axon, 0, axLen, 1);
    if (S.termG > 0) {
      addTapered(ctx, W.up, 0, W.up.len * S.termG, 1);
      addTapered(ctx, W.down, 0, W.down.len * S.termG, 1);
    }
    ctx.fill();
    ctx.strokeStyle = rgba(COL.cream, 0.15);
    ctx.lineWidth = 0.5;
    ctx.stroke();
    const hl = rgba(COL.hot, 0.2);
    centerLight(W.axon, 0, axLen, 0.34, hl);
    if (S.termG > 0) {
      centerLight(W.up, 0, W.up.len * S.termG, 0.34, hl);
      centerLight(W.down, 0, W.down.len * S.termG, 0.34, hl);
    }
    microtubules(W.axon, Math.max(0, axLen - 330), axLen, 0.34 * microT);

    // Myelinscheiden, nacheinander "aufgewickelt"
    const nSeg = W.myelin.length;
    for (let i = 0; i < nSeg; i++) {
      const m = clamp(S.myelin * (nSeg + 1) - i);
      const seg = W.myelin[i];
      if (m <= 0.01 || seg.s1 > axLen) continue;
      ctx.lineCap = "round";
      ctx.lineWidth = lerp(2.2, 8.6, m);
      ctx.strokeStyle = rgba(COL.cream, 0.09 + 0.17 * m);
      strokeSlice(ctx, W.axon, seg.s0, seg.s1);
      ctx.lineWidth = lerp(1, 3.2, m);
      ctx.strokeStyle = rgba(COL.hot, 0.1 + 0.2 * m);
      strokeSlice(ctx, W.axon, seg.s0 + 3, seg.s1 - 3);
    }

    // Endknospen der unbeteiligten Äste
    if (S.termG > 0.9) {
      const e1 = pointAt(W.up, W.up.len);
      const e2 = pointAt(W.down, W.down.len);
      ctx.fillStyle = rgba(COL.dorm, 0.8);
      ctx.beginPath();
      ctx.arc(e1.x, e1.y, 4.4, 0, TAU);
      ctx.moveTo(e2.x + 4.1, e2.y);
      ctx.arc(e2.x, e2.y, 4.1, 0, TAU);
      ctx.fill();
    }

    if (S.axonG < 0.995 && S.axonG > 0.01) {
      const tip = pointAt(W.axon, axLen);
      add(() => drawGlow(ctx, tip.x, tip.y, 9, COL.gold, 0.7));
    }

    const act = clamp(0.22 + 0.18 * S.alive + S.actA * 0.7 + S.waveA * 0.45);
    drawSoma(W.somaA, act, COL.gold, COL.dorm, time);
    void p;
  }

  // -------------------------------------------------------------------------
  // Neuron B
  // -------------------------------------------------------------------------

  function drawB(S: State, p: number, time: number, microT: number) {
    const front = S.gGen * W.treeB.maxDist;
    add(() => {
      fillTreeFast(ctx, W.treeB, front, 3.4, rgba(COL.coral, 0.09 + 0.1 * S.alive), { view: viewCircle });
    });
    const tips: Array<{ x: number; y: number }> = [];
    fillTreeFast(ctx, W.treeB, front, 1, TREE_B, { view: viewCircle, tips });
    drawSpines(ctx, W.treeB, front, rgba(COL.dormB, 0.42), rgba(COL.dormB, 0.82), 1, viewCircle);
    if (S.gGen < 0.995) growthCones(tips, 5, 0.38);

    if (S.waveB > 0.001) {
      const f = lerp(-30, W.treeB.maxDist + 130, S.waveB);
      add(() => {
        ctx.fillStyle = rgba(COL.ember, 1);
        ctx.strokeStyle = rgba(COL.ember, 1);
        fillTreeLitFast(ctx, W.treeB, front, 1, (d) => waveLit(d, f), 0.7, viewCircle);
      });
    }

    // Axon von B
    ctx.fillStyle = rgba(COL.dormB, 0.6);
    ctx.beginPath();
    addTapered(ctx, W.axonB, 0, W.axonB.len * S.axonBG, 1);
    ctx.fill();
    centerLight(W.axonB, 0, W.axonB.len * S.axonBG, 0.32, rgba(COL.hot, 0.14));

    // Apical-Dendrit zur Kontaktstelle
    const apLen = W.apical.len * S.apicalG;
    ctx.fillStyle = rgba(COL.dormB, 0.62);
    ctx.beginPath();
    addTapered(ctx, W.apical, 0, apLen, 1);
    ctx.fill();
    ctx.strokeStyle = rgba(COL.cream, 0.13);
    ctx.lineWidth = 0.5;
    ctx.stroke();
    centerLight(W.apical, 0, apLen, 0.32, rgba(COL.hot, 0.17));
    microtubules(W.apical, Math.max(0, apLen - 300), apLen, 0.3 * microT);
    drawSpines(ctx, W.apicalTree, apLen, rgba(COL.dormB, 0.4), rgba(COL.dormB, 0.78));
    if (S.apicalG < 0.995 && S.apicalG > 0.01) {
      const tip = pointAt(W.apical, apLen);
      add(() => drawGlow(ctx, tip.x, tip.y, 9, COL.gold, 0.7));
    }

    const act = clamp(0.22 + 0.18 * S.alive + S.actB * 0.75 + S.waveB * 0.45);
    drawSoma(W.somaB, act, COL.coral, COL.dormB, time);
    void p;
  }

  // -------------------------------------------------------------------------
  // Makro: Synapse
  // -------------------------------------------------------------------------

  function boutonPath(scale: number) {
    const N = 40;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const th = (i / N) * TAU;
      const lump = 1 + 0.045 * Math.sin(3 * th + 1.3) + 0.03 * Math.sin(5 * th + 0.4);
      const x = BOUTON.cx + Math.cos(th) * BOUTON.rx * lump * scale;
      const y = BOUTON.cy + Math.sin(th) * BOUTON.ry * lump * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function headRadius(S: State): number {
    return lerp(HEAD.r0, HEAD.r1, S.ltp) * (0.35 + 0.65 * S.spineT);
  }

  function drawMacro(S: State, p: number, microT: number, time: number) {
    if (S.boutonT <= 0.001 && S.spineT <= 0.001) return;
    const hr = headRadius(S);
    const neckW = lerp(2.3, 3.7, S.ltp);

    // Spine-Hals (wächst vom Dendriten zum Kopf)
    if (S.spineT > 0.001) {
      const top = { x: HEAD.cx + 1, y: HEAD.cy + hr * 0.8 };
      const base = W.neckBase;
      const t = S.spineT;
      const ex = lerp(base.x, top.x, t);
      const ey = lerp(base.y, top.y, t);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.quadraticCurveTo((base.x + ex) / 2 + 5 * t, (base.y + ey) / 2, ex, ey);
      ctx.strokeStyle = rgba(mixRgb(COL.dormB, COL.coral, S.headAct * 0.5 + S.ltp * 0.3), 0.85);
      ctx.lineWidth = neckW;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.strokeStyle = rgba(COL.hot, 0.2);
      ctx.lineWidth = neckW * 0.32;
      ctx.stroke();
    }

    // Kontaktglühen im Spalt
    const bond = S.contact * (0.22 + 0.55 * S.ltp);
    add(() => {
      drawGlow(ctx, CONTACT.x, CONTACT.y, 20 + 14 * S.cleftAct, COL.orange, clamp(bond + S.cleftAct * 0.7));
      if (S.cleftAct > 0.01) drawGlow(ctx, CONTACT.x, CONTACT.y, 9, COL.hot, S.cleftAct * 0.8);
    });

    // Endknospe
    if (S.boutonT > 0.001) {
      const sc = 0.35 + 0.65 * S.boutonT;
      const act = clamp(S.boutonAct + bond * 0.3);
      boutonPath(sc);
      const g = ctx.createRadialGradient(BOUTON.cx - 3, BOUTON.cy, 1, BOUTON.cx, BOUTON.cy, BOUTON.rx * 1.2);
      g.addColorStop(0, rgba(mixRgb(COL.dorm, COL.nucleus, 0.5), 0.92));
      g.addColorStop(0.8, rgba(mixRgb(COL.dorm, COL.gold, act * 0.7), 0.9));
      g.addColorStop(1, rgba(mixRgb(COL.dorm, COL.hot, 0.35 + act * 0.4), 0.95));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = rgba(mixRgb(COL.gold, COL.hot, act), 0.5 + 0.4 * act);
      ctx.lineWidth = 0.9;
      ctx.stroke();

      if (microT > 0.02) {
        ctx.save();
        ctx.globalAlpha = microT;
        boutonPath(sc);
        ctx.clip();
        // Mitochondrium mit Cristae
        ctx.save();
        ctx.translate(BOUTON.cx - 5.2, BOUTON.cy + 3.2);
        ctx.rotate(0.45);
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.6, 2.5, 0, 0, TAU);
        ctx.fillStyle = rgba(COL.dorm, 0.5);
        ctx.fill();
        ctx.strokeStyle = rgba(COL.gold, 0.5);
        ctx.lineWidth = 0.5;
        ctx.stroke();
        ctx.beginPath();
        for (let i = -3; i <= 3; i++) {
          ctx.moveTo(i * 1.15, -1.9);
          ctx.lineTo(i * 1.15 + 0.5, 1.9);
        }
        ctx.strokeStyle = rgba(COL.cream, 0.28);
        ctx.stroke();
        ctx.restore();

        // Vesikel
        for (let i = 0; i < W.vesicles.length; i++) {
          const v = W.vesicles[i];
          let vx = v.x + Math.sin(time * 0.9 + v.ph) * 0.18;
          let vy = v.y + Math.cos(time * 0.8 + v.ph * 1.3) * 0.18;
          let vr = v.r;
          let alpha = 1;
          let flash = 0;
          if (v.rel >= 0) {
            const rel = RELEASES[v.rel];
            const dock = smooth(rel.t - 0.032, rel.t - 0.004, p);
            vx = lerp(vx, BOUTON.cx + BOUTON.rx * 0.82, dock);
            vy = lerp(vy, BOUTON.cy + (hash(i * 3.1) - 0.5) * 6, dock);
            const fuse = smooth(rel.t - 0.004, rel.t + 0.008, p);
            vr *= 1 + 0.5 * fuse;
            alpha = 1 - fuse;
            flash = bump(p, rel.t + 0.002, 0.004, 0.012);
            // Nachschub: ein frisches Vesikel taucht an der Ruheposition wieder auf
            const refill = smooth(rel.t + 0.03, rel.t + 0.07, p);
            if (fuse >= 1) {
              vx = v.x;
              vy = v.y;
              vr = v.r;
              alpha = refill * 0.9;
            }
          }
          if (alpha <= 0.01) continue;
          ctx.globalAlpha = microT * alpha;
          ctx.beginPath();
          ctx.arc(vx, vy, vr, 0, TAU);
          ctx.fillStyle = rgba(mixRgb(COL.gold, COL.hot, flash), 0.3 + 0.55 * flash);
          ctx.fill();
          ctx.strokeStyle = rgba(COL.cream, 0.55);
          ctx.lineWidth = 0.35;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Spine-Kopf mit postsynaptischer Dichte (PSD) und Rezeptoren
    if (S.spineT > 0.001) {
      const act = clamp(S.headAct + bond * 0.3);
      ctx.beginPath();
      const N = 36;
      for (let i = 0; i < N; i++) {
        const th = (i / N) * TAU;
        const lump = 1 + 0.04 * Math.sin(3 * th + 0.5) + 0.025 * Math.sin(6 * th + 2);
        const x = HEAD.cx + Math.cos(th) * hr * lump;
        const y = HEAD.cy + Math.sin(th) * hr * lump;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      const g = ctx.createRadialGradient(HEAD.cx + 2, HEAD.cy, 0.5, HEAD.cx, HEAD.cy, hr * 1.2);
      g.addColorStop(0, rgba(mixRgb(COL.dormB, COL.nucleus, 0.4), 0.92));
      g.addColorStop(0.8, rgba(mixRgb(COL.dormB, COL.coral, act * 0.8), 0.9));
      g.addColorStop(1, rgba(mixRgb(COL.dormB, COL.hot, 0.35 + act * 0.45), 0.95));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = rgba(mixRgb(COL.coral, COL.hot, act), 0.5 + 0.4 * act);
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // PSD
      ctx.beginPath();
      ctx.arc(HEAD.cx, HEAD.cy, hr * 0.97, Math.PI - 1.05, Math.PI + 1.05);
      ctx.strokeStyle = rgba(mixRgb(COL.dorm, COL.gold, act), 0.7 + 0.3 * act);
      ctx.lineWidth = lerp(1.5, 2.3, S.ltp);
      ctx.lineCap = "round";
      ctx.stroke();

      if (microT > 0.02) {
        ctx.globalAlpha = microT;
        for (let i = 0; i < W.receptors.length; i++) {
          const a = Math.PI + W.receptors[i] * 1.2;
          const rx = HEAD.cx + Math.cos(a) * (hr + 0.55);
          const ry = HEAD.cy + Math.sin(a) * (hr + 0.55);
          const lit = clamp(S.headAct * (0.7 + 0.5 * hash(i * 7.7)));
          ctx.beginPath();
          ctx.arc(rx, ry, 0.62, 0, TAU);
          ctx.fillStyle = rgba(mixRgb(COL.gold, COL.hot, lit), 0.5 + 0.5 * lit);
          ctx.fill();
          if (lit > 0.1) add(() => drawGlow(ctx, rx, ry, 3.2, COL.hot, lit * 0.8));
        }
        ctx.globalAlpha = 1;
      }
    }

    // Botenstoff-Teilchen
    if (microT > 0.02) {
      add(() => {
        for (const pt of W.particles) {
          const rel = RELEASES[pt.rel];
          const start = rel.t + 0.002 + pt.delay * 0.02;
          const dur = 0.016 + pt.dur * 0.012;
          const u = (p - start) / dur;
          if (u <= 0 || u > 1.9) continue;
          const uu = clamp(u);
          const ex = HEAD.cx + Math.cos(pt.phi) * (hr + 0.7);
          const ey = HEAD.cy + Math.sin(pt.phi) * (hr + 0.7);
          const e = 1 - Math.pow(1 - uu, 1.6);
          const jit = (1 - uu) * pt.amp;
          const x = lerp(pt.sx, ex, e) + Math.sin(uu * 11 + pt.ph + time * 2) * jit;
          const y = lerp(pt.sy, ey, e) + Math.cos(uu * 9 + pt.ph * 1.7 + time * 2) * jit;
          const alpha = (u < 1 ? 0.95 : 1 - smooth(1, 1.9, u)) * microT;
          drawGlow(ctx, x, y, u < 1 ? 1.5 : 2.4 - (u - 1) * 1.3, u < 1 ? COL.gold : COL.hot, alpha);
        }
      });
    }

    // Zweite, neu sprießende Synapse
    if (S.newSpine > 0.001) {
      const t = S.newSpine;
      const len = W.newNeck.len * smooth(0, 0.85, t);
      ctx.fillStyle = rgba(COL.dormB, 0.8);
      ctx.beginPath();
      addTapered(ctx, W.newNeck, 0, len, 1.2, 0.5);
      ctx.fill();
      if (t > 0.8) {
        const hh = smooth(0.8, 1, t);
        ctx.beginPath();
        ctx.arc(W.newHead.x, W.newHead.y, W.newHead.r * hh, 0, TAU);
        ctx.fillStyle = rgba(mixRgb(COL.dormB, COL.coral, 0.5), 0.9);
        ctx.fill();
        add(() => drawGlow(ctx, W.newHead.x - 2.5, W.newHead.y + 2.5, 9, COL.orange, 0.55 * hh));
      }
    }
  }

  // -------------------------------------------------------------------------
  // Impulse (Axon-Aktionspotenziale und EPSPs)
  // -------------------------------------------------------------------------

  function drawPulses(S: State, p: number) {
    add(() => {
      // Aktionspotenzial entlang des Axons: springt von Ranvier-Knoten zu Knoten
      RELEASES.forEach((r, ri) => {
        const u = (p - (r.t - PULSE_LEN)) / PULSE_LEN;
        if (u <= 0 || u >= 1.04) return;
        const n = W.myelin.length + 1;
        // Ease-out: der Impuls verweilt im sichtbaren Endstück der Axon-Strecke.
        const ue = 1 - Math.pow(1 - clamp(u), 2);
        const x = ue * n;
        const seg = Math.min(n - 1, Math.floor(x));
        const f = easeInOutCubic(x - seg);
        const total = W.axon.len;
        const sNow = ((seg + f) / n) * total;
        const strength = 0.8 + ri * 0.15;
        drawComet(ctx, W.axon, sNow, 62, 2.6 + ri * 0.4, COL.hot, COL.orange, strength, 1);
        const at = pointAt(W.axon, sNow);
        ctx.globalAlpha = 1;
        drawGlow(ctx, at.x, at.y, 9 + ri * 2, COL.gold, 0.8 * strength);
      });

      // EPSP: Kopf → Hals → Dendrit Richtung Soma
      RELEASES.forEach((r, ri) => {
        const u = (p - (r.t + EPSP_DELAY)) / EPSP_LEN;
        if (u <= 0 || u >= 1) return;
        const lenNeck = W.neck.len;
        const lenAp = W.neckBase.s;
        const sNow = u * (lenNeck + lenAp) * 1.0;
        const strength = (0.65 + ri * 0.2) * (1 - 0.35 * u);
        if (sNow < lenNeck) {
          drawComet(ctx, W.neck, sNow, 12, 2.2, COL.hot, COL.coral, strength, 1);
          const at = pointAt(W.neck, sNow);
          ctx.globalAlpha = 1;
          drawGlow(ctx, at.x, at.y, 7, COL.coral, strength);
        } else {
          const s = lenAp - (sNow - lenNeck);
          drawComet(ctx, W.apical, s, 64, 3.2, COL.hot, COL.coral, strength, -1);
          const at = pointAt(W.apical, s);
          ctx.globalAlpha = 1;
          drawGlow(ctx, at.x, at.y, 10 + ri * 2, COL.coral, strength);
        }
      });

      // Zweite Synapse: kleiner Gruß-Impuls
      const nb = bump(p, 0.715, 0.012, 0.05);
      if (nb > 0.01) {
        ctx.globalAlpha = 1;
        drawGlow(ctx, W.newHead.x - 3, W.newHead.y + 3, 12, COL.hot, nb * 0.7);
      }
    });
    void S;
  }

  // -------------------------------------------------------------------------
  // Hauptpass
  // -------------------------------------------------------------------------

  function drawDust(cam: Cam, time: number, S: State) {
    const bandDepth = [0.22, 0.6, 1.18];
    for (let b = 0; b < 3; b++) {
      const zl = Math.exp(cam.lnZ * bandDepth[b]);
      applyCam(ctx, zl, cam.fx, cam.fy, cam.roll * bandDepth[b]);
      add(() => {
        for (const d of W.dust) {
          if (d.band !== b) continue;
          const x = d.x + Math.sin(time * 0.12 + d.ph) * 14;
          const y = d.y + Math.cos(time * 0.1 + d.ph * 1.3) * 12;
          const tw = 0.7 + 0.3 * Math.sin(time * 0.9 + d.ph * 3);
          // Radius in Weltkoordinaten so umgerechnet, dass er auf dem Schirm rp Pixel misst.
          const radius = d.rp / (k * zl);
          drawGlow(ctx, x, y, radius, COL.gold, d.a * tw * (0.5 + 0.9 * S.alive));
        }
      });
    }
  }

  function drawDark(S: State, p: number, cam: Cam, time: number, frame: number) {
    // Grund
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createRadialGradient(ax, ay, 0, ax, ay, Math.hypot(w, h) * 0.72);
    bg.addColorStop(0, rgbStr(COL.bgB));
    bg.addColorStop(0.55, rgbStr(mixRgb(COL.bgB, COL.bgA, 0.62)));
    bg.addColorStop(1, rgbStr(COL.bgA));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Ferne Schichten (weich durch Herunterskalieren) mit Ringreveal des leuchtenden Netzes.
    // Der Reveal läuft über eine Offscreen-Ebene mit radialer Alpha-Maske, damit die
    // Kante des erwachenden Netzes weich ausläuft statt wie ein Linsenrand zu wirken.
    const rc = toScreen(CONTACT.x, CONTACT.y, cam.z, cam.fx, cam.fy, cam.roll);
    const revealR = S.reveal * Math.hypot(w, h) * 0.95;
    for (const layer of farBmp) {
      const zl = Math.exp(cam.lnZ * layer.depth);
      const roll = cam.roll * layer.depth;
      setCam(zl, cam.fx, cam.fy, roll);
      ctx.globalAlpha = layer.alpha * (0.3 + 0.7 * S.alive);
      ctx.drawImage(layer.dim, FAR_X0, FAR_Y0, FAR_W, FAR_H);
      ctx.globalAlpha = 1;
      if (S.reveal > 0.002 && fxCtx) {
        fxCtx.setTransform(1, 0, 0, 1, 0, 0);
        fxCtx.globalCompositeOperation = "source-over";
        fxCtx.globalAlpha = 1;
        fxCtx.clearRect(0, 0, fx.width, fx.height);
        applyCam(fxCtx, zl, cam.fx, cam.fy, roll);
        fxCtx.drawImage(layer.lit, FAR_X0, FAR_Y0, FAR_W, FAR_H);
        fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        fxCtx.globalCompositeOperation = "destination-in";
        const soft = Math.min(w, h) * 0.2;
        const mg = fxCtx.createRadialGradient(rc.x, rc.y, Math.max(0, revealR - soft), rc.x, rc.y, revealR);
        mg.addColorStop(0, "rgba(0,0,0,1)");
        mg.addColorStop(1, "rgba(0,0,0,0)");
        fxCtx.fillStyle = mg;
        fxCtx.fillRect(0, 0, w, h);
        fxCtx.globalCompositeOperation = "source-over";
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = layer.alpha * 0.9;
        ctx.drawImage(fx, 0, 0);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
    }

    drawDust(cam, time, S);

    // Hauptwelt
    setCam(cam.z, cam.fx, cam.fy, cam.roll);
    const microT = smooth(1.7, 3.4, cam.z);
    // Sichtfeld als Kreis um den Fokuspunkt (deckt jede Rotation ab) – für das Culling der Bäume.
    viewCircle = {
      x: cam.fx,
      y: cam.fy,
      r:
        Math.max(Math.hypot(ax, ay), Math.hypot(w - ax, ay), Math.hypot(ax, h - ay), Math.hypot(w - ax, h - ay)) /
          (k * cam.z) +
        40,
    };

    // Weiche Nebel hinter den beiden Zellen
    add(() => {
      drawGlow(ctx, 330, 522, 360, COL.orange, 0.07 + 0.08 * S.alive);
      drawGlow(ctx, 1290, 478, 380, COL.coral, 0.06 + 0.08 * S.alive);
    });

    drawA(S, p, time, microT);
    drawB(S, p, time, microT);

    for (const f of W.filo.slice(0, 3)) drawFilo(f, p, COL.dorm);
    for (const f of W.filo.slice(3)) drawFilo(f, p, COL.dormB);

    drawMacro(S, p, microT, time);
    drawPulses(S, p);

    // Wellenring des Netzes: schmale, helle Front direkt vor dem weichen Reveal-Rand
    if (S.reveal > 0.002 && S.reveal < 0.995) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = ctx.createRadialGradient(rc.x, rc.y, Math.max(0, revealR - 24), rc.x, rc.y, revealR + 8);
      g.addColorStop(0, "rgba(255,190,120,0)");
      g.addColorStop(0.78, `rgba(255,200,134,${(0.06 * (1 - S.reveal)).toFixed(3)})`);
      g.addColorStop(1, "rgba(255,196,126,0)");
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(rc.x, rc.y, revealR + 8, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }

    // Vignette + Korn
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vg = ctx.createRadialGradient(ax, ay, Math.min(w, h) * 0.3, ax, ay, Math.hypot(w, h) * 0.62);
    vg.addColorStop(0, "rgba(6,3,2,0)");
    vg.addColorStop(1, "rgba(6,3,2,0.62)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawGrain(ctx, canvas.width, canvas.height, 0.035, frame);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Die Silhouetten im Orange ändern sich nur mit der Kamera, und die steht in der Flutphase
  // still: einmal in eine Bitmap zeichnen statt jeden Frame alle Äste neu aufzubauen.
  const silhouette = document.createElement("canvas");
  let silhouetteKey = "";

  function drawPosterSilhouettes(cam: Cam, alpha: number) {
    const key = `${canvas.width}x${canvas.height}|${cam.z.toFixed(5)}|${cam.fx.toFixed(3)}|${cam.fy.toFixed(3)}|${cam.roll.toFixed(5)}`;
    const sctx = silhouette.getContext("2d");
    if (sctx && key !== silhouetteKey) {
      silhouetteKey = key;
      silhouette.width = canvas.width;
      silhouette.height = canvas.height;
      applyCam(sctx, cam.z, cam.fx, cam.fy, cam.roll);
      sctx.fillStyle = "rgb(142,48,12)";
      sctx.beginPath();
      for (const br of W.treeA.branches) addTapered(sctx, br, 0, br.len, 1.1);
      for (const br of W.treeB.branches) addTapered(sctx, br, 0, br.len, 1.1);
      addTapered(sctx, W.axon, 0, W.axon.len, 1.1);
      addTapered(sctx, W.up, 0, W.up.len, 1.1);
      addTapered(sctx, W.down, 0, W.down.len, 1.1);
      addTapered(sctx, W.axonB, 0, W.axonB.len, 1.1);
      addTapered(sctx, W.apical, 0, W.apical.len, 1.1);
      sctx.fill();
      sctx.beginPath();
      addSomaPath(sctx, W.somaA);
      addSomaPath(sctx, W.somaB);
      sctx.fill();
      // Spines
      sctx.beginPath();
      for (const tree of [W.treeA, W.treeB, W.apicalTree]) {
        for (const sp of tree.spines) {
          sctx.moveTo(sp.hx + sp.r, sp.hy);
          sctx.arc(sp.hx, sp.hy, sp.r, 0, TAU);
        }
      }
      sctx.fill();
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(silhouette, 0, 0);
    ctx.restore();
    setCam(cam.z, cam.fx, cam.fy, cam.roll);
    // Synapsen als helle Punkte
    ctx.fillStyle = "rgba(255,238,214,0.9)";
    ctx.beginPath();
    ctx.arc(CONTACT.x, CONTACT.y, 4.5, 0, TAU);
    ctx.moveTo(W.newHead.x + 3, W.newHead.y);
    ctx.arc(W.newHead.x, W.newHead.y, 3, 0, TAU);
    ctx.fill();
  }

  /** Deckt die orange Flut schon den ganzen Rahmen ab? Dann ist alles darunter unsichtbar. */
  function floodCovers(S: State, cam: Cam) {
    if (S.flood < 0.5) return false;
    const fc = toScreen(CONTACT.x, CONTACT.y, cam.z, cam.fx, cam.fy, cam.roll);
    const fr = S.flood * Math.hypot(w, h) * 0.9;
    return Math.max(Math.hypot(fc.x, fc.y), Math.hypot(w - fc.x, fc.y), Math.hypot(fc.x, h - fc.y), Math.hypot(w - fc.x, h - fc.y)) <= fr;
  }

  function drawFlood(S: State, cam: Cam) {
    const fc = toScreen(CONTACT.x, CONTACT.y, cam.z, cam.fx, cam.fy, cam.roll);
    const fr = S.flood * Math.hypot(w, h) * 0.9;
    if (fr < 1) return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.arc(fc.x, fc.y, fr, 0, TAU);
    ctx.clip();
    ctx.fillStyle = "#F26A21";
    ctx.fillRect(0, 0, w, h);
    // Radius < Abstand zum unteren Rand: die Kante bleibt flaches #F26A21 (Naht zur Übergangs-Section).
    const g = ctx.createRadialGradient(fc.x, fc.y, 0, fc.x, fc.y, Math.min(w, h) * 0.52);
    g.addColorStop(0, "rgba(255,170,100,0.55)");
    g.addColorStop(1, "rgba(255,170,100,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    drawPosterSilhouettes(cam, 0.3 * smooth(0.0, 0.5, S.flood));
    ctx.restore();

    // Leuchtkante der Flutfront
    if (S.flood < 0.995) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rg = ctx.createRadialGradient(fc.x, fc.y, Math.max(0, fr - 60), fc.x, fc.y, fr + 14);
      rg.addColorStop(0, "rgba(255,226,170,0)");
      rg.addColorStop(0.85, `rgba(255,236,196,${(0.75 * (1 - S.flood)).toFixed(3)})`);
      rg.addColorStop(1, "rgba(255,236,196,0)");
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(fc.x, fc.y, fr + 14, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }
  }

  function draw(p: number, time: number, frame: number) {
    const S = computeState(p);
    const cam = camera(p);

    // Grund: exakt das Orange am unteren Rand des Heros (nahtloser Übergang).
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#F26A21";
    ctx.fillRect(0, 0, w, h);

    // Ist der Rahmen schon ganz orange geflutet, bleibt die dunkle Welt darunter unsichtbar:
    // nicht zeichnen (sie ist der teuerste Teil der Szene).
    if (floodCovers(S, cam)) {
      drawFlood(S, cam);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      return;
    }

    // Iris
    const minDim = Math.min(w, h);
    const maxR = Math.hypot(w, h) * 0.78;
    const irisR = lerp(minDim * 0.085, maxR, S.iris);
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax, ay, irisR, 0, TAU);
    ctx.clip();
    drawDark(S, p, cam, time, frame);
    ctx.restore();

    if (S.iris < 0.995) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ig = ctx.createRadialGradient(ax, ay, irisR - 3, ax, ay, irisR + 46);
      ig.addColorStop(0, "rgba(255,236,196,0.95)");
      ig.addColorStop(0.12, "rgba(255,200,130,0.55)");
      ig.addColorStop(1, "rgba(255,170,100,0)");
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(ax, ay, irisR + 46, 0, TAU);
      ctx.arc(ax, ay, Math.max(0, irisR - 3), 0, TAU, true);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }

    if (S.flood > 0.001) drawFlood(S, cam);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    void portrait;
  }

  return { resize, draw };
};
