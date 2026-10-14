import { TAU, lerp, mulberry32 } from "./math";

/**
 * Prozeduraler Dendritenbaum-Generator.
 *
 * Erzeugt reine Geometrie (Polylinien mit Breitenverlauf, Dornfortsätze), die
 * die Szenen anschließend in beliebigem Stil zeichnen – leuchtend auf Dunkel
 * (Synapse Scroll) oder als Tuschezeichnung auf Papier (Retrieval Scroll).
 *
 * Was den Bäumen ihre organische Anmutung gibt:
 *   - Gabelungen mit zufälligem, aber begrenztem Öffnungswinkel,
 *   - weiche Mäander statt Zickzack (niederfrequente Sinus-Überlagerung),
 *   - Chaikin-Glättung, damit auch bei starkem Zoom keine Knicke sichtbar sind,
 *   - ein Belegungsraster: jeder Kindast probiert mehrere Richtungen und nimmt
 *     die mit der geringsten Überlappung – dadurch füllen die Äste den Raum
 *     gleichmäßig, wie echte Dendriten (kein Gestrüpp aus Parallelen),
 *   - Rall'sche Regel für die Astdicke (Kinder deutlich dünner als der Elternast).
 *
 * Alles deterministisch: derselbe Seed ergibt immer denselben Baum.
 */

export interface Branch {
  parent: number;
  depth: number;
  xs: Float32Array;
  ys: Float32Array;
  /** Kumulierte Bogenlänge je Punkt (cum[0] = 0). */
  cum: Float32Array;
  len: number;
  /** Breite am Anfang / am Ende des Asts (Weltkoordinaten). */
  w0: number;
  w1: number;
  /** Pfaddistanz vom Wurzelpunkt (Soma) bis zum Astanfang. */
  d0: number;
  terminal: boolean;
}

export interface Spine {
  branch: number;
  /** Bogenlänge auf dem Ast, an der der Dorn ansetzt. */
  s: number;
  bx: number;
  by: number;
  /** Kontrollpunkt des (leicht gekrümmten) Halses. */
  cx: number;
  cy: number;
  hx: number;
  hy: number;
  /** Radius des Dornkopfs. */
  r: number;
}

export interface Tree {
  branches: Branch[];
  spines: Spine[];
  /** Größte Pfaddistanz (Soma bis Astspitze) – Normierung für die Wachstumsfront. */
  maxDist: number;
}

export interface RootSpec {
  x: number;
  y: number;
  angle: number;
  len: number;
  w: number;
}

export interface GrowOptions {
  seed: number;
  roots: RootSpec[];
  maxDepth: number;
  /** Verhältnis Kind-/Elternlänge. */
  lenDecay?: number;
  /** Verhältnis Astende-/Astanfangsbreite. */
  taper?: number;
  /** Verhältnis Kindanfang-/Elternendbreite (Rall: ~0.63–0.7). */
  childWidth?: number;
  /** Gabelwinkel (Halbwinkel) in Radiant, [min, max]. */
  spread?: [number, number];
  /** Amplitude der Mäander in Radiant. */
  curl?: number;
  /** Punktabstand beim Aufbau (vor der Glättung). */
  step?: number;
  smoothIterations?: number;
  /** Mittlerer Abstand der Dornen entlang dünner Äste (0 = keine). */
  spineSpacing?: number;
  spineMinDepth?: number;
  /** Zellgröße des Belegungsrasters (größer = mehr Abstand zwischen Ästen). */
  avoid?: number;
  /** Wahrscheinlichkeit seitlicher Kollateralen an Ästen der Tiefe <= 1. */
  lateral?: number;
  minLen?: number;
  bounds?: { minX: number; minY: number; maxX: number; maxY: number };
}

class Occupancy {
  private cells = new Map<number, number>();
  constructor(private size: number) {}

  private key(ix: number, iy: number) {
    return (ix + 8192) * 16384 + (iy + 8192);
  }

  add(x: number, y: number) {
    const k = this.key(Math.floor(x / this.size), Math.floor(y / this.size));
    this.cells.set(k, (this.cells.get(k) ?? 0) + 1);
  }

  score(x: number, y: number): number {
    const ix = Math.floor(x / this.size);
    const iy = Math.floor(y / this.size);
    let sum = 0;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        sum += this.cells.get(this.key(ix + dx, iy + dy)) ?? 0;
      }
    }
    return sum;
  }
}

/** Chaikin-Eckenschneiden: verdoppelt die Punktzahl, Endpunkte bleiben exakt. */
export function chaikin(xs: number[], ys: number[], iterations: number): { xs: number[]; ys: number[] } {
  let px = xs;
  let py = ys;
  for (let it = 0; it < iterations; it++) {
    const nx: number[] = [px[0]];
    const ny: number[] = [py[0]];
    for (let i = 0; i < px.length - 1; i++) {
      nx.push(0.75 * px[i] + 0.25 * px[i + 1], 0.25 * px[i] + 0.75 * px[i + 1]);
      ny.push(0.75 * py[i] + 0.25 * py[i + 1], 0.25 * py[i] + 0.75 * py[i + 1]);
    }
    nx.push(px[px.length - 1]);
    ny.push(py[py.length - 1]);
    px = nx;
    py = ny;
  }
  return { xs: px, ys: py };
}

/** Baut aus Rohpunkten einen Branch (Längen, Pfaddistanz). */
export function makeBranch(
  xs: number[],
  ys: number[],
  w0: number,
  w1: number,
  parent = -1,
  depth = 0,
  d0 = 0,
  terminal = false,
): Branch {
  const n = xs.length;
  const fx = new Float32Array(xs);
  const fy = new Float32Array(ys);
  const cum = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    cum[i] = cum[i - 1] + Math.hypot(fx[i] - fx[i - 1], fy[i] - fy[i - 1]);
  }
  return { parent, depth, xs: fx, ys: fy, cum, len: cum[n - 1], w0, w1, d0, terminal };
}

/** Kubische Bézierkurve, gleichmäßig nach Bogenlänge neu abgetastet. */
export function bezierPolyline(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  step: number,
  wobble?: { amp: number; freq: number; phase: number },
): { xs: number[]; ys: number[] } {
  const N = 240;
  const rawX: number[] = [];
  const rawY: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const mt = 1 - t;
    const a = mt * mt * mt;
    const b = 3 * mt * mt * t;
    const c = 3 * mt * t * t;
    const d = t * t * t;
    let x = a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0];
    let y = a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1];
    if (wobble) {
      // Seitliches Wackeln, das an beiden Enden ausläuft (Endpunkte bleiben exakt).
      const dx = 3 * mt * mt * (p1[0] - p0[0]) + 6 * mt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
      const dy = 3 * mt * mt * (p1[1] - p0[1]) + 6 * mt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
      const l = Math.hypot(dx, dy) || 1;
      const env = Math.sin(Math.PI * t);
      const off = Math.sin(t * wobble.freq * TAU + wobble.phase) * wobble.amp * env;
      x += (-dy / l) * off;
      y += (dx / l) * off;
    }
    rawX.push(x);
    rawY.push(y);
  }
  // Nach Bogenlänge neu abtasten.
  const cum: number[] = [0];
  for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(rawX[i] - rawX[i - 1], rawY[i] - rawY[i - 1]));
  const total = cum[N];
  const count = Math.max(2, Math.round(total / step));
  const xs: number[] = [];
  const ys: number[] = [];
  let j = 0;
  for (let k = 0; k <= count; k++) {
    const target = (k / count) * total;
    while (j < N - 1 && cum[j + 1] < target) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / seg;
    xs.push(lerp(rawX[j], rawX[j + 1], f));
    ys.push(lerp(rawY[j], rawY[j + 1], f));
  }
  return { xs, ys };
}

/** Punkt + Tangentenwinkel bei Bogenlänge s. */
export function pointAt(br: Branch, s: number): { x: number; y: number; angle: number } {
  const n = br.cum.length;
  const ss = Math.max(0, Math.min(br.len, s));
  let i = 0;
  while (i < n - 2 && br.cum[i + 1] < ss) i++;
  const seg = br.cum[i + 1] - br.cum[i] || 1;
  const f = (ss - br.cum[i]) / seg;
  return {
    x: lerp(br.xs[i], br.xs[i + 1], f),
    y: lerp(br.ys[i], br.ys[i + 1], f),
    angle: Math.atan2(br.ys[i + 1] - br.ys[i], br.xs[i + 1] - br.xs[i]),
  };
}

export function widthAt(br: Branch, s: number): number {
  return lerp(br.w0, br.w1, br.len > 0 ? Math.max(0, Math.min(1, s / br.len)) : 0);
}

/**
 * Setzt Dornfortsätze in unregelmäßigen Abständen entlang eines Asts.
 * Auch für handgebaute Äste (Hero-Dendrit) nutzbar.
 */
export function placeSpines(
  br: Branch,
  branchIndex: number,
  spacing: number,
  rng: () => number,
  from = 6,
  to = br.len - 5,
): Spine[] {
  const out: Spine[] = [];
  let s = from + rng() * spacing * 0.6;
  while (s < to) {
    const at = pointAt(br, s);
    const side = rng() < 0.5 ? -1 : 1;
    const dir = at.angle + side * (Math.PI / 2 + (rng() - 0.5) * 0.7);
    const neck = 4.2 + rng() * 5.5;
    const r = 1.35 + rng() * 1.0;
    const hx = at.x + Math.cos(dir) * neck;
    const hy = at.y + Math.sin(dir) * neck;
    // Hals leicht gekrümmt: Kontrollpunkt seitlich der Geraden.
    const bend = (rng() - 0.5) * 3.2;
    const cx = (at.x + hx) / 2 + Math.cos(dir + Math.PI / 2) * bend;
    const cy = (at.y + hy) / 2 + Math.sin(dir + Math.PI / 2) * bend;
    out.push({ branch: branchIndex, s, bx: at.x, by: at.y, cx, cy, hx, hy, r });
    s += spacing * (0.6 + rng() * 0.8);
  }
  return out;
}

export function growTree(opts: GrowOptions): Tree {
  const rng = mulberry32(opts.seed);
  const lenDecay = opts.lenDecay ?? 0.74;
  const taper = opts.taper ?? 0.62;
  const childWidth = opts.childWidth ?? 0.68;
  const spread = opts.spread ?? [0.33, 0.78];
  const curl = opts.curl ?? 0.5;
  const step = opts.step ?? 6;
  const smoothIt = opts.smoothIterations ?? 1;
  const minLen = opts.minLen ?? 14;
  const grid = new Occupancy(opts.avoid ?? 16);
  const branches: Branch[] = [];

  function rawPath(x0: number, y0: number, ang: number, len: number) {
    const n = Math.max(3, Math.round(len / step));
    const ph1 = rng() * TAU;
    const ph2 = rng() * TAU;
    const f1 = 0.02 + rng() * 0.02;
    const f2 = 0.05 + rng() * 0.04;
    const xs = [x0];
    const ys = [y0];
    let x = x0;
    let y = y0;
    const dl = len / n;
    for (let i = 1; i <= n; i++) {
      const s = i * dl;
      const a = ang + curl * (0.65 * Math.sin(s * f1 + ph1) + 0.35 * Math.sin(s * f2 + ph2));
      x += Math.cos(a) * dl;
      y += Math.sin(a) * dl;
      xs.push(x);
      ys.push(y);
    }
    return chaikin(xs, ys, smoothIt);
  }

  function score(path: { xs: number[]; ys: number[] }): number {
    let sc = 0;
    for (let i = 3; i < path.xs.length; i += 2) {
      sc += grid.score(path.xs[i], path.ys[i]);
      const b = opts.bounds;
      if (b) {
        const x = path.xs[i];
        const y = path.ys[i];
        if (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY) sc += 40;
      }
    }
    return sc / Math.max(1, path.xs.length / 2);
  }

  function commit(path: { xs: number[]; ys: number[] }) {
    for (let i = 0; i < path.xs.length; i++) grid.add(path.xs[i], path.ys[i]);
  }

  function endHeading(b: Branch): number {
    const n = b.xs.length;
    const k = Math.max(0, n - 4);
    return Math.atan2(b.ys[n - 1] - b.ys[k], b.xs[n - 1] - b.xs[k]);
  }

  function push(
    path: { xs: number[]; ys: number[] },
    w0: number,
    w1: number,
    parent: number,
    depth: number,
    attachS: number,
  ): number {
    const d0 = parent >= 0 ? branches[parent].d0 + attachS : 0;
    branches.push(makeBranch(path.xs, path.ys, w0, w1, parent, depth, d0));
    return branches.length - 1;
  }

  const stack: number[] = [];
  for (const root of opts.roots) {
    const path = rawPath(root.x, root.y, root.angle, root.len);
    commit(path);
    stack.push(push(path, root.w, root.w * taper, -1, 0, 0));
  }

  while (stack.length) {
    const pi = stack.pop() as number;
    const b = branches[pi];
    if (b.depth >= opts.maxDepth) {
      b.terminal = true;
      continue;
    }
    const baseLen = b.len * lenDecay;
    if (baseLen < minLen) {
      b.terminal = true;
      continue;
    }

    const ex = b.xs[b.xs.length - 1];
    const ey = b.ys[b.ys.length - 1];
    const heading = endHeading(b);
    const half = lerp(spread[0], spread[1], rng());
    const cw = b.w1 * childWidth;

    for (const side of [-1, 1]) {
      let best: { path: { xs: number[]; ys: number[] }; sc: number } | null = null;
      for (let k = 0; k < 4; k++) {
        const a = heading + side * half * (0.7 + rng() * 0.6) + (rng() - 0.5) * 0.28;
        const L = baseLen * (0.82 + rng() * 0.36);
        const path = rawPath(ex, ey, a, L);
        const sc = score(path);
        if (!best || sc < best.sc) best = { path, sc };
      }
      if (!best) continue;
      commit(best.path);
      stack.push(push(best.path, cw, cw * taper, pi, b.depth + 1, b.len));
    }

    // Seitliche Kollaterale an frühen Ästen: bricht die symmetrische Gabelung auf.
    if (opts.lateral && b.depth <= 1 && rng() < opts.lateral && b.len > 40) {
      const attachS = b.len * (0.35 + rng() * 0.3);
      const at = pointAt(b, attachS);
      const side = rng() < 0.5 ? -1 : 1;
      const a = at.angle + side * (0.7 + rng() * 0.5);
      const L = baseLen * (0.7 + rng() * 0.3);
      let best: { path: { xs: number[]; ys: number[] }; sc: number } | null = null;
      for (let k = 0; k < 3; k++) {
        const path = rawPath(at.x, at.y, a + (rng() - 0.5) * 0.4, L);
        const sc = score(path);
        if (!best || sc < best.sc) best = { path, sc };
      }
      if (best) {
        commit(best.path);
        const w = lerp(b.w0, b.w1, attachS / b.len) * childWidth;
        stack.push(push(best.path, w, w * taper, pi, b.depth + 1, attachS));
      }
    }
  }

  // Dornen entlang dünner Äste.
  const spines: Spine[] = [];
  const spacing = opts.spineSpacing ?? 0;
  if (spacing > 0) {
    const minDepth = opts.spineMinDepth ?? 2;
    for (let bi = 0; bi < branches.length; bi++) {
      if (branches[bi].depth < minDepth) continue;
      spines.push(...placeSpines(branches[bi], bi, spacing, rng));
    }
  }

  let maxDist = 1;
  for (const br of branches) maxDist = Math.max(maxDist, br.d0 + br.len);

  return { branches, spines, maxDist };
}

