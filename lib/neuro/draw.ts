import { TAU, angDiff, lerp, mulberry32, type RGB } from "./math";
import { pointAt, type Branch, type Spine, type Tree } from "./tree";

/**
 * Zeichenprimitive für die Neuro-Szenen. Reine Canvas2D-Funktionen ohne
 * Zustand außer ein paar wiederverwendeten Scratch-Arrays (kein Allokieren
 * pro Frame) und einem Sprite-Cache für weiche Glows.
 */

const MAXP = 4096;
const SX = new Float32Array(MAXP);
const SY = new Float32Array(MAXP);
const SS = new Float32Array(MAXP);
const NX = new Float32Array(MAXP);
const NY = new Float32Array(MAXP);
const HW = new Float32Array(MAXP);

/**
 * Füllt die Scratch-Arrays mit den Polylinienpunkten zwischen den
 * Bogenlängen sLo und sHi (Randpunkte werden interpoliert). Gibt die
 * Punktzahl zurück; Ergebnis liegt in SX/SY/SS bis zum nächsten Aufruf.
 */
export function slicePoints(br: Branch, sLo: number, sHi: number): number {
  const lo = Math.max(0, sLo);
  const hi = Math.min(br.len, sHi);
  if (hi <= lo + 1e-4) return 0;
  const n = br.cum.length;
  let i = 0;
  while (i < n - 2 && br.cum[i + 1] <= lo) i++;
  let cnt = 0;
  let seg = br.cum[i + 1] - br.cum[i] || 1;
  let f = (lo - br.cum[i]) / seg;
  SX[cnt] = lerp(br.xs[i], br.xs[i + 1], f);
  SY[cnt] = lerp(br.ys[i], br.ys[i + 1], f);
  SS[cnt] = lo;
  cnt++;
  let j = i + 1;
  while (j < n && br.cum[j] < hi && cnt < MAXP - 2) {
    SX[cnt] = br.xs[j];
    SY[cnt] = br.ys[j];
    SS[cnt] = br.cum[j];
    cnt++;
    j++;
  }
  if (j < n) {
    seg = br.cum[j] - br.cum[j - 1] || 1;
    f = (hi - br.cum[j - 1]) / seg;
    SX[cnt] = lerp(br.xs[j - 1], br.xs[j], f);
    SY[cnt] = lerp(br.ys[j - 1], br.ys[j], f);
    SS[cnt] = hi;
  } else {
    SX[cnt] = br.xs[n - 1];
    SY[cnt] = br.ys[n - 1];
    SS[cnt] = br.len;
  }
  cnt++;
  return cnt;
}

/**
 * Hängt einen verjüngten Polygonzug (Ast von sLo bis sHi) an einen Pfad an.
 * Alle Teilpfade haben dieselbe Windungsrichtung (gegen den Uhrzeigersinn
 * auf dem Bildschirm), damit sich überlappende Äste beim nonzero-Fill zur
 * Vereinigung addieren statt Löcher zu reißen.
 */
export function addTapered(
  path: CanvasPath,
  br: Branch,
  sLo: number,
  sHi: number,
  widthScale = 1,
  minWidth = 0.35,
  tipCap = true,
): boolean {
  const n = slicePoints(br, sLo, sHi);
  if (n < 2) return false;
  for (let k = 0; k < n; k++) {
    const k0 = k > 0 ? k - 1 : 0;
    const k1 = k < n - 1 ? k + 1 : n - 1;
    let tx = SX[k1] - SX[k0];
    let ty = SY[k1] - SY[k0];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    NX[k] = -ty;
    NY[k] = tx;
    HW[k] = Math.max(minWidth * 0.5, 0.5 * lerp(br.w0, br.w1, br.len > 0 ? SS[k] / br.len : 0) * widthScale);
  }
  path.moveTo(SX[0] + NX[0] * HW[0], SY[0] + NY[0] * HW[0]);
  for (let k = 1; k < n; k++) path.lineTo(SX[k] + NX[k] * HW[k], SY[k] + NY[k] * HW[k]);
  for (let k = n - 1; k >= 0; k--) path.lineTo(SX[k] - NX[k] * HW[k], SY[k] - NY[k] * HW[k]);
  path.closePath();
  if (tipCap) {
    const hw = HW[n - 1];
    path.moveTo(SX[n - 1] + hw, SY[n - 1]);
    path.arc(SX[n - 1], SY[n - 1], hw, 0, TAU, true);
  }
  return true;
}

/** Zeichnet (stroke) einen Polylinien-Abschnitt – für Leucht-Overlays und Impulse. */
export function strokeSlice(ctx: CanvasRenderingContext2D, br: Branch, sLo: number, sHi: number): boolean {
  const n = slicePoints(br, sLo, sHi);
  if (n < 2) return false;
  ctx.beginPath();
  ctx.moveTo(SX[0], SY[0]);
  for (let k = 1; k < n; k++) ctx.lineTo(SX[k], SY[k]);
  ctx.stroke();
  return true;
}

// ---------------------------------------------------------------------------
// Glow-Sprites: weiche Leuchtpunkte als vorgerenderte Bitmaps. drawImage eines
// kleinen Sprites ist um Größenordnungen billiger als pro Frame neue
// Radialverläufe anzulegen oder shadowBlur zu benutzen.
// ---------------------------------------------------------------------------

const sprites = new Map<string, HTMLCanvasElement>();

function glowSprite(r: number, g: number, b: number): HTMLCanvasElement {
  const key = `${r},${g},${b}`;
  const cached = sprites.get(key);
  if (cached) return cached;
  if (sprites.size > 240) sprites.clear();
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const cx = c.getContext("2d");
  if (cx) {
    const grad = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, `rgba(${key},1)`);
    grad.addColorStop(0.16, `rgba(${key},0.62)`);
    grad.addColorStop(0.38, `rgba(${key},0.24)`);
    grad.addColorStop(0.68, `rgba(${key},0.06)`);
    grad.addColorStop(1, `rgba(${key},0)`);
    cx.fillStyle = grad;
    cx.fillRect(0, 0, 128, 128);
  }
  sprites.set(key, c);
  return c;
}

/** Weicher Leuchtpunkt. Setzt globalAlpha – Aufrufer setzt danach zurück. */
export function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: RGB, alpha: number) {
  if (alpha <= 0.004 || radius <= 0.05) return;
  const q = (v: number) => Math.max(0, Math.min(255, Math.round(v / 8) * 8));
  const s = glowSprite(q(color.r), q(color.g), q(color.b));
  ctx.globalAlpha = alpha > 1 ? 1 : alpha;
  ctx.drawImage(s, x - radius, y - radius, radius * 2, radius * 2);
}

// ---------------------------------------------------------------------------
// Soma
// ---------------------------------------------------------------------------

export interface Soma {
  cx: number;
  cy: number;
  r: number;
  xs: Float32Array;
  ys: Float32Array;
  nucleus: { x: number; y: number; rx: number; ry: number; rot: number };
  nucleolus: { x: number; y: number; r: number };
  /** Nissl-Schollen: x, y, r Tripel. */
  granules: Float32Array;
}

export interface SomaOptions {
  /** Winkel, an denen Dendriten/Axon ansetzen (Kegel am Zellkörper). */
  lobes: number[];
  /** Streckung entlang rot (0 = rund). */
  stretch?: number;
  rot?: number;
}

export function makeSoma(seed: number, cx: number, cy: number, r: number, opts: SomaOptions): Soma {
  const rng = mulberry32(seed);
  const p1 = rng() * TAU;
  const p2 = rng() * TAU;
  const p3 = rng() * TAU;
  const stretch = opts.stretch ?? 0;
  const rot = opts.rot ?? 0;
  const N = 84;
  const xs = new Float32Array(N);
  const ys = new Float32Array(N);
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const toWorld = (u: number, v: number) => {
    const uu = u * (1 + stretch);
    const vv = v * (1 - stretch * 0.4);
    return { x: cx + uu * cr - vv * sr, y: cy + uu * sr + vv * cr };
  };
  for (let i = 0; i < N; i++) {
    // Absteigend: gleiche Windungsrichtung wie addTapered (siehe dort).
    const th = TAU - (i / N) * TAU;
    let rad = r * (1 + 0.06 * Math.sin(2 * th + p1) + 0.045 * Math.sin(3 * th + p2) + 0.025 * Math.sin(5 * th + p3));
    for (const lobe of opts.lobes) {
      const d = angDiff(th, lobe) / 0.3;
      rad += r * 0.36 * Math.exp(-d * d);
    }
    const w = toWorld(Math.cos(th) * rad, Math.sin(th) * rad);
    xs[i] = w.x;
    ys[i] = w.y;
  }
  const nOff = toWorld((rng() - 0.5) * r * 0.2, (rng() - 0.5) * r * 0.2);
  const nr = r * 0.5;
  const granules = new Float32Array(66 * 3);
  for (let i = 0; i < 66; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * r * 0.86;
    const w = toWorld(Math.cos(a) * d, Math.sin(a) * d);
    granules[i * 3] = w.x;
    granules[i * 3 + 1] = w.y;
    granules[i * 3 + 2] = 0.45 + rng() * 0.9;
  }
  return {
    cx,
    cy,
    r,
    xs,
    ys,
    nucleus: { x: nOff.x, y: nOff.y, rx: nr * (1 + stretch * 0.5), ry: nr * (1 - stretch * 0.25), rot },
    nucleolus: { x: nOff.x + (rng() - 0.5) * nr * 0.5, y: nOff.y + (rng() - 0.5) * nr * 0.5, r: r * 0.12 },
    granules,
  };
}

export function addSomaPath(path: CanvasPath, soma: Soma, scale = 1) {
  const n = soma.xs.length;
  for (let i = 0; i < n; i++) {
    const x = soma.cx + (soma.xs[i] - soma.cx) * scale;
    const y = soma.cy + (soma.ys[i] - soma.cy) * scale;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
}

// ---------------------------------------------------------------------------
// Bäume
// ---------------------------------------------------------------------------

/**
 * Füllt den bis zur Wachstumsfront `front` (Pfaddistanz vom Soma) gewachsenen
 * Teil des Baums in einem einzigen Fill. Gibt die Spitzen der noch wachsenden
 * Äste zurück (für Wachstumskegel-Glow).
 */
export function fillTree(
  ctx: CanvasRenderingContext2D,
  tree: Tree,
  front: number,
  widthScale: number,
  tips?: Array<{ x: number; y: number }>,
  minWidth = 0.35,
) {
  ctx.beginPath();
  for (const br of tree.branches) {
    if (front <= br.d0) continue;
    const sHi = Math.min(br.len, front - br.d0);
    if (!addTapered(ctx, br, 0, sHi, widthScale, minWidth)) continue;
    if (tips && sHi < br.len - 0.01) {
      const tip = pointAt(br, sHi);
      tips.push({ x: tip.x, y: tip.y });
    }
  }
  ctx.fill();
}

// ---------------------------------------------------------------------------
// Schnelle Baumdarstellung
//
// Ein Dendritenbaum mit ~150 Ästen als einziger Polygon-Fill (Offset-Konturen
// beidseitig, tausende Eckpunkte, viele Überlappungen) ist für den Rasterizer
// der teuerste Einzelposten der Szene. Deshalb: nur die wenigen dicken
// Wurzeläste bleiben verjüngte Polygone, alle dünnen Äste jeder Tiefenstufe
// gehen als EIN Stroke mit der mittleren Tiefen-Breite hinaus. Bei so dünnen
// Linien ist die fehlende Verjüngung innerhalb eines Asts nicht sichtbar, die
// Breitenstufen zwischen den Tiefen übernehmen die Verjüngung. Zusätzlich
// werden Äste außerhalb des Bildausschnitts (View-Kreis in Weltkoordinaten)
// übersprungen – in der Makroansicht kostet der Baum damit fast nichts.
// ---------------------------------------------------------------------------

interface TreeMeta {
  bbox: Float32Array;
  byDepth: number[][];
  wMid: number[];
}

const metaCache = new WeakMap<Tree, TreeMeta>();

function metaOf(tree: Tree): TreeMeta {
  const cached = metaCache.get(tree);
  if (cached) return cached;
  const n = tree.branches.length;
  const bbox = new Float32Array(n * 4);
  const byDepth: number[][] = [];
  const wSum: number[] = [];
  const wCnt: number[] = [];
  for (let i = 0; i < n; i++) {
    const br = tree.branches[i];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let k = 0; k < br.xs.length; k++) {
      x0 = Math.min(x0, br.xs[k]);
      x1 = Math.max(x1, br.xs[k]);
      y0 = Math.min(y0, br.ys[k]);
      y1 = Math.max(y1, br.ys[k]);
    }
    const pad = br.w0 * 0.6 + 2;
    bbox[i * 4] = x0 - pad;
    bbox[i * 4 + 1] = y0 - pad;
    bbox[i * 4 + 2] = x1 + pad;
    bbox[i * 4 + 3] = y1 + pad;
    (byDepth[br.depth] ??= []).push(i);
    wSum[br.depth] = (wSum[br.depth] ?? 0) + (br.w0 + br.w1) / 2;
    wCnt[br.depth] = (wCnt[br.depth] ?? 0) + 1;
  }
  const wMid = byDepth.map((_, d) => (wCnt[d] ? wSum[d] / wCnt[d] : 1));
  const meta = { bbox, byDepth, wMid };
  metaCache.set(tree, meta);
  return meta;
}

export interface ViewCircle {
  x: number;
  y: number;
  r: number;
}

function boxInView(bbox: Float32Array, i: number, v: ViewCircle | undefined): boolean {
  if (!v) return true;
  const dx = Math.max(bbox[i * 4] - v.x, 0, v.x - bbox[i * 4 + 2]);
  const dy = Math.max(bbox[i * 4 + 1] - v.y, 0, v.y - bbox[i * 4 + 3]);
  return dx * dx + dy * dy <= v.r * v.r;
}

export interface FastTreeOptions {
  /** Äste bis zu dieser Tiefe werden als verjüngte Polygone gefüllt, tiefere als Strokes. */
  polyDepth?: number;
  view?: ViewCircle;
  tips?: Array<{ x: number; y: number }>;
  minWidth?: number;
}

/**
 * Zeichnet den bis `front` gewachsenen Baum in der übergebenen Farbe
 * (deckend – Transparenz ergibt sich über die Mischfarbe, damit sich
 * Stroke-Überlappungen an Gabelungen nicht aufhellen).
 */
export function fillTreeFast(
  ctx: CanvasRenderingContext2D,
  tree: Tree,
  front: number,
  widthScale: number,
  color: string,
  opts: FastTreeOptions = {},
) {
  const meta = metaOf(tree);
  const polyDepth = opts.polyDepth ?? 1;
  const minW = opts.minWidth ?? 0.35;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  let any = false;
  for (let d = 0; d <= Math.min(polyDepth, meta.byDepth.length - 1); d++) {
    for (const i of meta.byDepth[d] ?? []) {
      const br = tree.branches[i];
      if (front <= br.d0 || !boxInView(meta.bbox, i, opts.view)) continue;
      const sHi = Math.min(br.len, front - br.d0);
      if (addTapered(ctx, br, 0, sHi, widthScale, minW)) any = true;
      if (opts.tips && sHi < br.len - 0.01) {
        const tip = pointAt(br, sHi);
        opts.tips.push({ x: tip.x, y: tip.y });
      }
    }
  }
  if (any) ctx.fill();

  for (let d = polyDepth + 1; d < meta.byDepth.length; d++) {
    ctx.beginPath();
    let drew = false;
    for (const i of meta.byDepth[d] ?? []) {
      const br = tree.branches[i];
      if (front <= br.d0 || !boxInView(meta.bbox, i, opts.view)) continue;
      const sHi = Math.min(br.len, front - br.d0);
      // Der Strokeanfang liegt an der Gabelung des Elternasts: leicht überlappen.
      const n = slicePoints(br, 0, sHi);
      if (n < 2) continue;
      ctx.moveTo(SX[0], SY[0]);
      for (let k = 1; k < n; k++) ctx.lineTo(SX[k], SY[k]);
      drew = true;
      if (opts.tips && sHi < br.len - 0.01) opts.tips.push({ x: SX[n - 1], y: SY[n - 1] });
    }
    if (drew) {
      ctx.lineWidth = Math.max(minW, meta.wMid[d] * widthScale);
      ctx.stroke();
    }
  }
}

/** Wie fillTreeLit, mit Sichtfeld-Culling und Strokes für dünne Äste. */
export function fillTreeLitFast(
  ctx: CanvasRenderingContext2D,
  tree: Tree,
  front: number,
  widthScale: number,
  litAt: (dist: number) => number,
  baseAlpha: number,
  view?: ViewCircle,
) {
  const meta = metaOf(tree);
  for (let i = 0; i < tree.branches.length; i++) {
    const br = tree.branches[i];
    if (front <= br.d0 || !boxInView(meta.bbox, i, view)) continue;
    const sHi = Math.min(br.len, front - br.d0);
    const lit = litAt(br.d0 + sHi * 0.5);
    if (lit < 0.02) continue;
    ctx.globalAlpha = Math.min(1, lit) * baseAlpha;
    if (br.depth <= 1) {
      ctx.beginPath();
      if (addTapered(ctx, br, 0, sHi, widthScale)) ctx.fill();
    } else {
      const n = slicePoints(br, 0, sHi);
      if (n < 2) continue;
      ctx.beginPath();
      ctx.moveTo(SX[0], SY[0]);
      for (let k = 1; k < n; k++) ctx.lineTo(SX[k], SY[k]);
      ctx.lineWidth = Math.max(0.35, meta.wMid[br.depth] * widthScale);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** Zeichnet die Dornen (Hals + Kopf) der bereits gewachsenen Äste. */
export function drawSpines(
  ctx: CanvasRenderingContext2D,
  tree: Tree,
  front: number,
  neckColor: string,
  headColor: string,
  scale = 1,
  view?: ViewCircle,
) {
  ctx.strokeStyle = neckColor;
  ctx.lineWidth = 0.85 * scale;
  ctx.lineCap = "round";
  ctx.beginPath();
  const visible: Spine[] = [];
  for (const sp of tree.spines) {
    const br = tree.branches[sp.branch];
    if (front < br.d0 + sp.s + 6) continue;
    if (view && (sp.hx - view.x) * (sp.hx - view.x) + (sp.hy - view.y) * (sp.hy - view.y) > view.r * view.r) continue;
    ctx.moveTo(sp.bx, sp.by);
    ctx.quadraticCurveTo(sp.cx, sp.cy, sp.hx, sp.hy);
    visible.push(sp);
  }
  ctx.stroke();
  ctx.fillStyle = headColor;
  ctx.beginPath();
  for (const sp of visible) {
    ctx.moveTo(sp.hx + sp.r * scale, sp.hy);
    ctx.arc(sp.hx, sp.hy, sp.r * scale, 0, TAU);
  }
  ctx.fill();
}

/**
 * Impuls mit Kometenschweif entlang eines Asts: der Schweif ist in Stufen
 * gezeichnet (Breite und Alpha wachsen zum Kopf hin), der Kopf bekommt einen
 * Glow. `s` ist die Bogenlänge des Kopfes.
 */
export function drawComet(
  ctx: CanvasRenderingContext2D,
  br: Branch,
  s: number,
  tail: number,
  width: number,
  core: RGB,
  halo: RGB,
  intensity: number,
  dir: 1 | -1 = 1,
) {
  if (intensity <= 0.01) return;
  const steps = 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < steps; i++) {
    // dir = 1: Schweif liegt bei kleineren Bogenlängen (Impuls läuft Richtung Astende),
    // dir = -1: Impuls läuft zurück Richtung Astanfang, Schweif bei größeren Bogenlängen.
    const a0 = s - dir * tail * (1 - i / steps);
    const a1 = s - dir * tail * (1 - (i + 1) / steps);
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    if (hi <= 0 || lo >= br.len) continue;
    const t = (i + 1) / steps;
    ctx.strokeStyle = `rgba(${Math.round(lerp(halo.r, core.r, t))},${Math.round(lerp(halo.g, core.g, t))},${Math.round(lerp(halo.b, core.b, t))},${(intensity * t * t).toFixed(3)})`;
    ctx.lineWidth = width * (0.35 + 0.65 * t);
    strokeSlice(ctx, br, lo, hi);
  }
}

// ---------------------------------------------------------------------------
// Filmkorn: kleine, einmalig erzeugte Rauschkachel. Bricht das Banding großer
// dunkler Verläufe (8 Bit pro Kanal) und gibt der Szene eine analoge Haptik.
// ---------------------------------------------------------------------------

let grainTile: HTMLCanvasElement | null = null;

function getGrainTile(): HTMLCanvasElement {
  if (grainTile) return grainTile;
  const size = 192;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const cx = c.getContext("2d");
  if (cx) {
    const img = cx.createImageData(size, size);
    const rng = mulberry32(7331);
    for (let i = 0; i < size * size; i++) {
      const v = Math.floor(rng() * 255);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
  }
  grainTile = c;
  return c;
}

/**
 * `w`/`h` in Geräte-Pixeln (canvas.width/height), nicht in CSS-Pixeln.
 * mode "overlay"/"lighter" für dunkle Szenen; "soft-light" ist mittelwertfrei und
 * verschiebt den Papierton nicht (wichtig, damit der Bühnenrand nahtlos an die
 * angrenzende Seitenfarbe anschließt).
 */
export function drawGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  frame: number,
  mode: GlobalCompositeOperation = "overlay",
) {
  const tile = getGrainTile();
  const pat = ctx.createPattern(tile, "repeat");
  if (!pat) return;
  const ox = (frame * 53) % 192;
  const oy = (frame * 91) % 192;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, -ox, -oy);
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = mode;
  ctx.fillStyle = pat;
  ctx.fillRect(ox, oy, w, h);
  ctx.restore();
}
