import { makeSoma, type Soma } from "./draw";
import { AMYGDALA, NET_CENTER, PFC, TRACT_TO_PFC, hippocampusAt, type Pt } from "./brain-anatomy";
import { EXPLANATIONS, FRAGMENTS, GAP, HUB_SPOKES, TRANSFER, type Fragment, type FragmentId } from "./learning-content";
import { TAU, hexToRgb, mulberry32, type RGB } from "./math";
import { bezierPolyline, growTree, makeBranch, type Branch, type Tree } from "./tree";

/**
 * Welt der Lerntechniken-Szene: Farben, Zeitplan, Zellen und Verbindungen.
 *
 * Alle Zellen werden um den Ursprung gebaut und beim Zeichnen an ihre Position verschoben
 * (die Bruchstücke wandern, deshalb). Verbindungen zwischen den Bruchstücken sind "lebende"
 * Fasern, die jedes Bild neu auf die aktuellen Enden gelegt werden; die Bahnen im Gehirn
 * (Wissen, Emotion, Abruf) sind feste Äste.
 */

// ---------------------------------------------------------------------------
// Farben: Bedeutung statt Zierde. Gold = Wissen, Karmin = Emotion, Eisblau = Abruf (präfrontaler
// Cortex), Minze = neue Lage (Transfer). Rohton der Bruchstücke vor dem Verbinden: gedämpftes Rosé.
// ---------------------------------------------------------------------------

export const COL = {
  bgA: hexToRgb("#07040C"),
  bgB: hexToRgb("#1E101D"),
  cream: hexToRgb("#EFE0CC"),
  hot: hexToRgb("#FFF1D8"),
  hubHue: hexToRgb("#FFE2A8"),
  gold: hexToRgb("#FFC47E"),
  amber: hexToRgb("#F2A04A"),
  orange: hexToRgb("#F26A21"),
  dorm: hexToRgb("#B28D78"),
  crimson: hexToRgb("#FF4F6D"),
  crimsonHi: hexToRgb("#FFB0BE"),
  crimsonDorm: hexToRgb("#9A5060"),
  ice: hexToRgb("#7FC6FF"),
  iceHi: hexToRgb("#DDF1FF"),
  iceDorm: hexToRgb("#5C7C9C"),
  mint: hexToRgb("#5FE3B8"),
  mintDorm: hexToRgb("#4F8F7E"),
  amberDorm: hexToRgb("#A8763F"),
  plum: hexToRgb("#2A1A2B"),
  nucleus: hexToRgb("#100713"),
};

// ---------------------------------------------------------------------------
// Zeitplan (Fortschritt p). Die Textblöcke in TechniquesScroll.tsx hängen an denselben Werten.
// ---------------------------------------------------------------------------

export const TL = {
  /** Die Tinte breitet sich von den Buchstaben über die Seite aus. */
  ink: [0, 0.085],
  /** Das Wort steht leuchtend auf dunklem Grund, die Herkunft wird eingeblendet. */
  hold: [0.085, 0.125],
  /** Das Wort bricht zwischen "Demo" und "cracy". */
  split: [0.125, 0.15],
  /** Partikelstrom vom Wort in die Bruchstücke. */
  flow: [0.14, 0.205],
  /** Der Haufen steht: lose Zellen tasten, nichts verbindet. */
  heap: [0.205, 0.235],
  /** Drei Erklärstufen: Kleinkind, junger Erwachsener, Professor. */
  say: [
    [0.235, 0.298],
    [0.298, 0.362],
    [0.362, 0.426],
  ] as Array<[number, number]>,
  /** Die Lücke beim zweiten Erklären (Versuch scheitert) und ihr Schluss beim dritten. */
  gapTry: [0.332, 0.356],
  gapClose: [0.392, 0.418],
  /** Das Netz zieht sich zusammen. */
  fuse: [0.24, 0.44],
  /** Der Begriff kehrt als Kern zurück und verbindet alles. */
  hub: [0.426, 0.458],
  ripe: [0.448, 0.478],
  /** B: Kamera zieht ins Gehirn, das Projekt erscheint, das Wissen wandert in den Hippocampus. */
  pull: [0.468, 0.515],
  packet: [0.51, 0.56],
  /** Kamera taucht in die Amygdala-Hippocampus-Region. */
  dive: [0.555, 0.592],
  emotion: [0.592, 0.635],
  amyFire: 0.628,
  bond: [0.636, 0.672],
  ltp: [0.648, 0.69],
  /** C: Kamera wandert zum präfrontalen Cortex; drei Abrufrunden mit wachsenden Abständen. */
  toPfc: [0.682, 0.712],
  rounds: [0.716, 0.77, 0.824] as number[],
  roundLen: 0.05,
  /** Neue Lagen docken an. */
  transfer: [0.878, 0.925],
  /** Die Tinte zieht sich wieder auf das Wort zurück; die Schlusszeilen erscheinen erst auf dem Papier. */
  outro: [0.935, 0.976],
  lines: [0.964, 0.97, 0.976],
};

/** Impulsdauer einer Faser (kurz im Netz, länger auf den Bahnen im Gehirn). */
export const PD = 0.03;
export const PD_LONG = 0.045;

// ---------------------------------------------------------------------------
// Typen
// ---------------------------------------------------------------------------

export type Role = "node" | "hub" | "hc" | "amy" | "relay" | "pfc" | "ctx";

export interface Cell {
  role: Role;
  id: string;
  /** Ruheposition (Weltkoordinaten); bei den Bruchstücken die verdichtete Endlage. */
  x: number;
  y: number;
  r: number;
  soma: Soma;
  tree: Tree;
  reach: number;
  hue: RGB;
  dorm: RGB;
  glow: RGB;
  /** Zeitpunkte, an denen die Zelle "feuert" (Impuls kommt an oder geht ab). */
  events: number[];
  phase: number;
  /** Nur Bruchstücke: Index in FRAGMENTS und Ankunftszeit des Partikelstroms. */
  index: number;
  arrive: number;
}

export type LinkKind = "net" | "spoke" | "gap" | "knowledge" | "emotion" | "path" | "local" | "context";

export interface Link {
  kind: LinkKind;
  a: Cell;
  b: Cell;
  br: Branch;
  live: boolean;
  bulge: number;
  phase: number;
  /** Wachstumsfenster (Fortschritt). */
  g0: number;
  g1: number;
  /** Impulse a → b (Startzeiten) und b → a. */
  fwd: number[];
  rev: number[];
  dur: number;
  w: number;
  level: 0 | 1 | 2 | 3;
}

export interface NetLayout {
  center: Pt;
  /** Endlage und Streulage (relativ zur Mitte) je Bruchstück. */
  final: Pt[];
  scatter: Pt[];
  /** Weltrechtecke, in die die Kamera passt: Haufen und fertiges Netz (inklusive Beschriftung). */
  wideRect: [number, number, number, number];
  tightRect: [number, number, number, number];
}

export interface World {
  portrait: boolean;
  cells: Cell[];
  nodes: Cell[];
  hub: Cell;
  hc: Cell[];
  amy: Cell[];
  pfc: Cell[];
  relay: Cell[];
  ctx: Cell[];
  links: Link[];
  net: NetLayout;
  /** Bahn Hippocampus → Relais → präfrontaler Cortex (in dieser Reihenfolge) und Wissensbahn. */
  pathChain: Link[];
  knowledge: Link;
  bond: Link;
  gap: Link;
}

// ---------------------------------------------------------------------------
// Fasern
// ---------------------------------------------------------------------------

export function liveBranch(n: number, w: number): Branch {
  return {
    parent: -1,
    depth: 0,
    xs: new Float32Array(n + 1),
    ys: new Float32Array(n + 1),
    cum: new Float32Array(n + 1),
    len: 0,
    w0: w,
    w1: w,
    d0: 0,
    terminal: true,
  };
}

/** Legt eine lebende Faser als sanft gebogene Kurve zwischen zwei Punkte. */
export function setFiber(br: Branch, ax: number, ay: number, bx: number, by: number, bulge: number, phase: number) {
  const n = br.xs.length - 1;
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  const cx = ax + dx * 0.5 + nx * bulge * d;
  const cy = ay + dy * 0.5 + ny * bulge * d;
  const amp = Math.min(3.2, d * 0.02);
  let len = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const m = 1 - t;
    const wob = Math.sin(t * TAU * 1.8 + phase) * amp * Math.sin(Math.PI * t);
    const x = m * m * ax + 2 * m * t * cx + t * t * bx + nx * wob;
    const y = m * m * ay + 2 * m * t * cy + t * t * by + ny * wob;
    br.xs[i] = x;
    br.ys[i] = y;
    if (i > 0) len += Math.hypot(x - br.xs[i - 1], y - br.ys[i - 1]);
    br.cum[i] = len;
  }
  br.len = len;
}

/** Feste Bahn zwischen zwei Punkten (Bézier mit leichtem Wackeln, nach Bogenlänge abgetastet). */
function fixedFiber(ax: number, ay: number, bx: number, by: number, bulge: number, seed: number, w: number): Branch {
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

// ---------------------------------------------------------------------------
// Zellen
// ---------------------------------------------------------------------------

interface CellSpec {
  role: Role;
  id: string;
  seed: number;
  r: number;
  hue: RGB;
  dorm: RGB;
  glow: RGB;
  /** Wurzeläste: Winkel, Länge. Ohne Angabe: `roots` gleichmäßig verteilte Äste. */
  rootList?: Array<{ angle: number; len: number; w?: number }>;
  roots?: number;
  len?: number;
  depth?: number;
  stretch?: number;
}

function makeCell(spec: CellSpec, x: number, y: number, index = -1): Cell {
  const rng = mulberry32(spec.seed);
  const roots: Array<{ angle: number; len: number; w?: number }> =
    spec.rootList ??
    (() => {
      const n = spec.roots ?? 5;
      const a0 = rng() * TAU;
      return Array.from({ length: n }, (_, i) => ({
        angle: a0 + (i / n) * TAU + (rng() - 0.5) * 0.5,
        len: (spec.len ?? 52) * (0.8 + rng() * 0.4),
      }));
    })();
  const soma = makeSoma(spec.seed * 3 + 1, 0, 0, spec.r, { lobes: roots.map((q) => q.angle), stretch: spec.stretch ?? 0.2, rot: rng() * TAU });
  const tree = growTree({
    seed: spec.seed * 5 + 2,
    roots: roots.map((q) => ({
      x: Math.cos(q.angle) * spec.r * 1.1,
      y: Math.sin(q.angle) * spec.r * 1.1,
      angle: q.angle,
      len: q.len,
      w: q.w ?? Math.max(2.2, spec.r * 0.2),
    })),
    maxDepth: spec.depth ?? 4,
    lenDecay: 0.76,
    curl: 0.55,
    step: 6,
    smoothIterations: 1,
    spineSpacing: 20,
    spineMinDepth: 2,
    avoid: 14,
    lateral: 0.4,
    minLen: 12,
  });
  let reach = spec.r;
  for (const br of tree.branches) {
    for (let i = 0; i < br.xs.length; i += 3) reach = Math.max(reach, Math.hypot(br.xs[i], br.ys[i]));
  }
  return {
    role: spec.role,
    id: spec.id,
    x,
    y,
    r: spec.r,
    soma,
    tree,
    reach: reach + 6,
    hue: spec.hue,
    dorm: spec.dorm,
    glow: spec.glow,
    events: [],
    phase: rng() * TAU,
    index,
    arrive: 0,
  };
}

/** Pyramidenzelle: ein langer apikaler Dendrit in Richtung `apical`, kürzere basale auf der anderen Seite. */
function pyramidal(apical: number, apicalLen: number, basalLen: number, basalCount = 3) {
  const list: Array<{ angle: number; len: number; w?: number }> = [{ angle: apical, len: apicalLen, w: 3.6 }];
  for (let i = 0; i < basalCount; i++) {
    const f = basalCount === 1 ? 0 : i / (basalCount - 1) - 0.5;
    list.push({ angle: apical + Math.PI + f * 1.9, len: basalLen * (0.85 + 0.3 * Math.abs(f)) });
  }
  return list;
}

// ---------------------------------------------------------------------------
// Layout des Netzes
// ---------------------------------------------------------------------------

function netLayout(portrait: boolean): NetLayout {
  // Zwei Ringe um den Kern: innen ein Sechseck, außen sechs weitere Bruchstücke. Im Hochformat
  // steht das Netz aufrecht, damit es den schmalen Bildschirm füllt.
  const inner: Pt = portrait ? [104, 120] : [172, 104];
  const outer: Pt = portrait ? [186, 226] : [360, 178];
  const final: Pt[] = FRAGMENTS.map((f: Fragment) => {
    const [rx, ry] = f.ring === "inner" ? inner : outer;
    const a = (f.angle / 180) * Math.PI;
    return [Math.cos(a) * rx, Math.sin(a) * ry] as Pt;
  });

  // Streulage: zufällig verteilt, aber mit Mindestabstand (deterministisch).
  const rng = mulberry32(31337);
  const [sx, sy] = portrait ? [250, 290] : [430, 215];
  const minD = portrait ? 112 : 128;
  const scatter: Pt[] = [];
  FRAGMENTS.forEach(() => {
    let best: Pt = [0, 0];
    let bestD = -1;
    for (let k = 0; k < 260; k++) {
      const a = rng() * TAU;
      const rr = Math.sqrt(0.18 + rng() * 0.82);
      const c: Pt = [Math.cos(a) * sx * rr, Math.sin(a) * sy * rr];
      const d = scatter.reduce((m, q) => Math.min(m, Math.hypot(q[0] - c[0], q[1] - c[1])), Infinity);
      if (d > bestD) {
        bestD = d;
        best = c;
      }
      if (d >= minD * 1.25) break;
    }
    scatter.push(best);
  });

  const cx = NET_CENTER[0];
  const cy = NET_CENTER[1];
  // Kamera-Rechtecke aus den tatsächlichen Lagen, dazu Platz für Dendriten und Beschriftung.
  const bounds = (pts: Pt[], mx: number, my: number): [number, number, number, number] => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const q of pts) {
      x0 = Math.min(x0, q[0]);
      y0 = Math.min(y0, q[1]);
      x1 = Math.max(x1, q[0]);
      y1 = Math.max(y1, q[1]);
    }
    return [cx + x0 - mx, cy + y0 - my, cx + x1 + mx, cy + y1 + my];
  };
  return {
    center: [cx, cy],
    final,
    scatter,
    wideRect: bounds(scatter, 125, 105),
    tightRect: bounds(final, 135, 112),
  };
}

// ---------------------------------------------------------------------------
// Welt
// ---------------------------------------------------------------------------

const worlds = new Map<boolean, World>();

export function getWorld(portrait: boolean): World {
  const hit = worlds.get(portrait);
  if (hit) return hit;
  const w = buildWorld(portrait);
  worlds.set(portrait, w);
  return w;
}

function buildWorld(portrait: boolean): World {
  const net = netLayout(portrait);
  const rng = mulberry32(99);
  const cells: Cell[] = [];
  const links: Link[] = [];

  // --- Bruchstücke und Kern ---
  // Reihenfolge der Ankunft im Partikelstrom: "the people" und "power" zuerst (die beiden Teile
  // des Wortes), der Rest gemischt.
  const order = FRAGMENTS.map((_, i) => i).sort(() => rng() - 0.5);
  const rankOf: number[] = [];
  let rk = 0;
  rankOf[0] = 0;
  rankOf[3] = 0.08;
  for (const i of order) {
    if (i === 0 || i === 3) continue;
    rankOf[i] = 0.18 + (rk++ / 10) * 0.82;
  }
  const nodes = FRAGMENTS.map((f, i) => {
    const c = makeCell(
      { role: "node", id: f.id, seed: 700 + i * 17, r: 18, hue: COL.gold, dorm: COL.dorm, glow: COL.orange, roots: 4 + (i % 2), len: portrait ? 42 : 42, depth: 4 },
      net.center[0] + net.final[i][0],
      net.center[1] + net.final[i][1],
      i,
    );
    c.arrive = TL.flow[0] + (TL.flow[1] - TL.flow[0]) * (0.5 * rankOf[i] + 0.4);
    return c;
  });
  const hub = makeCell({ role: "hub", id: "hub", seed: 640, r: 25, hue: COL.hubHue, dorm: COL.dorm, glow: COL.gold, roots: 6, len: 62, depth: 4, stretch: 0.12 }, net.center[0], net.center[1]);
  cells.push(...nodes, hub);

  const byId = (id: FragmentId) => nodes[FRAGMENTS.findIndex((f) => f.id === id)];

  // --- Hippocampus: Pyramidenzellen entlang der gekrümmten Mittellinie ---
  const hcT = [0.1, 0.26, 0.42, 0.58, 0.74, 0.9];
  const hc = hcT.map((t, i) => {
    const p = hippocampusAt(t);
    const apical = Math.atan2(p.ny, p.nx);
    return makeCell(
      { role: "hc", id: `hc${i}`, seed: 2000 + i * 13, r: 14, hue: COL.amber, dorm: COL.amberDorm, glow: COL.amber, rootList: pyramidal(apical, 74, 36, 3), depth: 4, stretch: 0.3 },
      p.x - p.nx * 6,
      p.y - p.ny * 6,
    );
  });

  // --- Amygdala: multipolare Zellen ---
  const amyOff: Pt[] = [
    [-30, -20],
    [24, -28],
    [-24, 24],
    [28, 20],
  ];
  const amy = amyOff.map((o, i) => makeCell({ role: "amy", id: `amy${i}`, seed: 2100 + i * 11, r: 14, hue: COL.crimson, dorm: COL.crimsonDorm, glow: COL.crimson, roots: 5, len: 44, depth: 4 }, AMYGDALA.x + o[0], AMYGDALA.y + o[1]));

  // --- Relais entlang der Bahn und präfrontaler Cortex ---
  const relay = [TRACT_TO_PFC[1], TRACT_TO_PFC[2]].map((p, i) => makeCell({ role: "relay", id: `relay${i}`, seed: 2200 + i * 7, r: 11, hue: COL.iceHi, dorm: COL.iceDorm, glow: COL.ice, roots: 4, len: 34, depth: 3 }, p[0], p[1]));
  const outward = (x: number, y: number) => Math.atan2(y, x);
  const pfcOff: Pt[] = [
    [0, 0],
    [-74, -58],
    [74, -52],
    [-62, 72],
    [66, 78],
  ];
  const pfc = pfcOff.map((o, i) => {
    const x = PFC.x + o[0];
    const y = PFC.y + o[1];
    return makeCell({ role: "pfc", id: `pfc${i}`, seed: 2300 + i * 11, r: 15, hue: COL.ice, dorm: COL.iceDorm, glow: COL.ice, rootList: pyramidal(outward(x, y), 70, 34, 3), depth: 4, stretch: 0.25 }, x, y);
  });

  // --- Neue Lagen (Transfer): drei frische Zellen um das fertige Netz ---
  const ctxOff: Pt[] = portrait
    ? [
        [-280, -30],
        [280, -30],
        [0, 300],
      ]
    : [
        [-440, 10],
        [440, 10],
        [0, 235],
      ];
  const ctx = ctxOff.map((o, i) => makeCell({ role: "ctx", id: `ctx${i}`, seed: 2400 + i * 13, r: 15, hue: COL.mint, dorm: COL.mintDorm, glow: COL.mint, roots: 5, len: 46, depth: 4 }, net.center[0] + o[0], net.center[1] + o[1]));

  cells.push(...hc, ...amy, ...relay, ...pfc, ...ctx);

  // --- Verbindungen ---
  const addLink = (
    kind: LinkKind,
    a: Cell,
    b: Cell,
    opts: { live?: boolean; g0: number; g1: number; fwd?: number[]; rev?: number[]; dur?: number; w?: number; bulge?: number; level?: 0 | 1 | 2 | 3; points?: number },
  ): Link => {
    const live = opts.live ?? false;
    const w = opts.w ?? 1.6;
    const bulge = opts.bulge ?? (rng() - 0.5) * 0.3;
    const phase = rng() * TAU;
    const br = live ? liveBranch(opts.points ?? 28, w) : fixedFiber(a.x, a.y, b.x, b.y, bulge, phase, w);
    const l: Link = { kind, a, b, br, live, bulge, phase, g0: opts.g0, g1: opts.g1, fwd: opts.fwd ?? [], rev: opts.rev ?? [], dur: opts.dur ?? PD, w, level: opts.level ?? 0 };
    for (const t of l.fwd) {
      a.events.push(t);
      b.events.push(t + l.dur);
    }
    for (const t of l.rev) {
      b.events.push(t);
      a.events.push(t + l.dur);
    }
    links.push(l);
    return l;
  };

  // Erklären: die Verbindungen wachsen im Takt der Sätze (Kleinkind, Erwachsener, Professor).
  EXPLANATIONS.forEach((ex, li) => {
    const [t0, t1] = TL.say[li];
    ex.links.forEach(([ida, idb], k) => {
      const g0 = t0 + 0.006 + (k / ex.links.length) * (t1 - t0) * 0.7;
      const g1 = g0 + 0.026;
      addLink("net", byId(ida), byId(idb), { live: true, g0, g1, fwd: [g1 - 0.004], level: (li + 1) as 1 | 2 | 3, w: 1.5 });
    });
  });

  // Die Lücke: der Versuch beim Erwachsenen scheitert auf halber Strecke, beim Professor schließt sie sich.
  const gap = addLink("gap", byId(GAP.between[0]), byId(GAP.between[1]), {
    live: true,
    g0: TL.gapClose[0],
    g1: TL.gapClose[1],
    fwd: [TL.gapClose[1] - 0.004],
    level: 3,
    w: 1.5,
    bulge: 0.12,
  });

  // Der wiederkehrende Begriff verbindet sich mit den Eckpunkten des Netzes.
  HUB_SPOKES.forEach((id, k) => {
    const g0 = TL.hub[0] + 0.004 + k * 0.004;
    addLink("spoke", hub, byId(id), { live: true, g0, g1: g0 + 0.024, fwd: [g0 + 0.02], w: 1.9, level: 0, bulge: (k % 2 ? 1 : -1) * 0.08 });
  });

  // Reifewelle: ein zweiter Impuls läuft vom Kern nach außen durch das ganze Netz.
  const hx = hub.x;
  const hy = hub.y;
  for (const l of links) {
    if (l.kind === "net" || l.kind === "gap" || l.kind === "spoke") {
      const mx = (l.a.x + l.b.x) / 2;
      const my = (l.a.y + l.b.y) / 2;
      const d = Math.hypot(mx - hx, my - hy);
      const t = TL.ripe[0] + 0.004 + (d / 340) * (TL.ripe[1] - TL.ripe[0] - 0.02);
      l.fwd.push(t);
      l.a.events.push(t);
      l.b.events.push(t + l.dur);
    }
  }

  // Wissen: vom Kern des Netzes (Großhirnrinde) in den Hippocampus.
  // In den Abrufrunden läuft die Bahn rückwärts: der Hippocampus weckt das Netz in der Rinde.
  const knowledge = addLink("knowledge", hub, hc[2], {
    g0: TL.pull[0] + 0.02,
    g1: TL.packet[0] + 0.01,
    fwd: [TL.packet[0] + 0.012, TL.packet[0] + 0.028],
    rev: TL.rounds.map((t) => t + 0.03),
    dur: PD_LONG,
    w: 2.2,
    bulge: -0.07,
  });

  // Emotion: Amygdala → Hippocampus (die Zöpfe aus Wissen und Gefühl).
  const bondPairs: Array<[number, number]> = [
    [0, 0],
    [1, 0],
    [2, 1],
    [3, 1],
  ];
  const bond = addLink("emotion", amy[1], hc[0], { g0: TL.emotion[0], g1: TL.emotion[1] + 0.02, fwd: [TL.amyFire + 0.004, TL.amyFire + 0.022], dur: PD, w: 2.6, bulge: 0.1 });
  bondPairs.forEach(([ai, hi], k) => {
    if (ai === 1 && hi === 0) return;
    addLink("emotion", amy[ai], hc[hi], { g0: TL.emotion[0] + 0.006 * k, g1: TL.emotion[1] + 0.012, fwd: [TL.amyFire + 0.008 + k * 0.004], dur: PD, w: 1.9, bulge: (k % 2 ? -1 : 1) * 0.1 });
  });

  // Abruf: Hippocampus → Relais → Relais → präfrontaler Cortex.
  const chain: Cell[] = [hc[2], relay[0], relay[1], pfc[0]];
  const pathChain: Link[] = [];
  for (let i = 0; i < 3; i++) {
    const rev: number[] = [];
    const fwd: number[] = [];
    TL.rounds.forEach((t) => {
      // Suche: vom präfrontalen Cortex abwärts (zuerst das letzte Teilstück).
      rev.push(t + 0.004 + (2 - i) * 0.0055);
      // Fund: vom Hippocampus aufwärts.
      fwd.push(t + 0.026 + i * 0.0055);
    });
    pathChain.push(
      addLink("path", chain[i], chain[i + 1], {
        g0: TL.toPfc[0] - 0.01 + i * 0.006,
        g1: TL.toPfc[0] + 0.012 + i * 0.006,
        fwd,
        rev,
        dur: 0.014,
        w: 2.1,
        bulge: [0.1, -0.12, 0.1][i],
      }),
    );
  }
  // Lokale Verbindungen im präfrontalen Cortex.
  (
    [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
    ] as Array<[number, number]>
  ).forEach(([i, j], k) => {
    addLink("local", pfc[i], pfc[j], {
      g0: TL.toPfc[0] + 0.01 + k * 0.004,
      g1: TL.toPfc[1] + k * 0.004,
      fwd: TL.rounds.map((t) => t + 0.03 + 0.006 * k),
      dur: PD,
      w: 1.5,
    });
  });
  // Lokale Verbindungen im Hippocampus (Kette der Pyramidenzellen) – tragen die Wiederholungen mit.
  for (let i = 0; i < hc.length - 1; i++) {
    addLink("local", hc[i], hc[i + 1], { g0: TL.packet[0], g1: TL.packet[1], fwd: [TL.packet[0] + 0.03 + i * 0.004], dur: PD, w: 1.5, bulge: 0.05 });
  }

  // Transfer: jede neue Lage dockt an passende Bruchstücke des Netzes an.
  TRANSFER.forEach((tr, ci) => {
    const t0 = TL.transfer[0] + ci * 0.012;
    tr.links.forEach((id, k) => {
      const g0 = t0 + k * 0.006;
      addLink("context", ctx[ci], byId(id), { g0, g1: g0 + 0.024, fwd: [g0 + 0.02], dur: PD, w: 1.6, bulge: (k - 1) * 0.1 });
    });
  });

  return { portrait, cells, nodes, hub, hc, amy, pfc, relay, ctx, links, net, pathChain, knowledge, bond, gap };
}

