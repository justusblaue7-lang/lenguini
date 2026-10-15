import { makeSoma, type Soma } from "./draw";
import { AMYGDALA, NET_CENTER, PFC, TRACT_TO_PFC, hippocampusAt, type Pt } from "./brain-anatomy";
import { EXPLANATIONS, FRAGMENTS, HUB_SPOKES, type FragmentId } from "./learning-content";
import { TAU, hexToRgb, mulberry32 } from "./math";
import { chaikin, growTree, makeBranch, type Branch, type Tree } from "./tree";

/**
 * Welt der Lerntechniken-Szene: Farben, Zeitplan, Begriffsnetz, Hirnareale und Verbindungen.
 *
 * Das Begriffsnetz (die Grundpfeiler) besteht aus einfachen Knoten, die Hirnareale aus je drei
 * schematischen Nervenzellen. Verbindungen zwischen den Knoten sind "lebende" Fasern, die jedes
 * Bild neu auf die aktuellen Enden gelegt werden (die Knoten wandern); die Bahnen im Gehirn
 * sind feste Äste.
 */

// ---------------------------------------------------------------------------
// Farben: nur die Tierfarben der Marke – Orange, Creme, Tintenbraun (die Streifen).
// ---------------------------------------------------------------------------

export const COL = {
  paper: hexToRgb("#EFE0CC"),
  paperHi: hexToRgb("#FBF3E7"),
  cream: hexToRgb("#FFF9F1"),
  orange: hexToRgb("#F26A21"),
  orangeLight: hexToRgb("#F6A160"),
  orangePale: hexToRgb("#FBD5B0"),
  orangeDeep: hexToRgb("#D4521A"),
  rust: hexToRgb("#8F3A1F"),
  ink: hexToRgb("#2A1810"),
  inkSoft: hexToRgb("#5A3A28"),
};

// ---------------------------------------------------------------------------
// Zeitplan (Fortschritt p). Die Textblöcke in TechniquesScroll.tsx hängen an denselben Werten.
// ---------------------------------------------------------------------------

export const TL = {
  /** Das Wort steht allein. */
  intro: [0, 0.07],
  /** Das Wort bricht zwischen "Demo" und "cracy"; die Herkunft wird eingeblendet. */
  split: [0.07, 0.115],
  /** Die Bruchstücke lösen sich vom Wort und gleiten an ihren Platz. */
  scatter: [0.1, 0.19],
  /** Der Haufen steht. */
  heap: [0.19, 0.22],
  /** Drei Erklärstufen: Kleinkind, Jugendlicher, Professor. */
  say: [
    [0.22, 0.29],
    [0.29, 0.36],
    [0.36, 0.43],
  ] as Array<[number, number]>,
  /** Das Netz rückt zusammen. */
  fuse: [0.225, 0.43],
  /** Der Begriff kehrt als Kern zurück und verbindet alles. */
  hub: [0.415, 0.45],
  ripe: [0.44, 0.47],
  /** B: Das Netz wandert ins Gehirn, das Projekt erscheint. */
  pull: [0.455, 0.5],
  /** Kamera auf Amygdala und Hippocampus; die Emotion verstärkt die Verbindung. */
  dive: [0.55, 0.585],
  emotion: [0.585, 0.65],
  /** C: Kamera zum präfrontalen Cortex; drei Abrufrunden mit wachsenden Abständen. */
  toPfc: [0.66, 0.695],
  rounds: [0.7, 0.755, 0.81] as number[],
  /** Zoom-out: das ganze Gehirn; die Ergebnisse der drei Techniken erscheinen nacheinander. */
  zoomOut: [0.855, 0.905],
  results: [0.885, 0.912, 0.939] as number[],
  /** Alles zusammen: das fertige, ganzheitliche Gefüge. */
  whole: [0.955, 0.99],
};

/** Impulsdauer einer Faser (kurz im Netz, länger auf den Bahnen im Gehirn). */
export const PD = 0.03;

// ---------------------------------------------------------------------------
// Typen
// ---------------------------------------------------------------------------

/** Alles, woran eine Faser enden kann. `events` sind Zeitpunkte, an denen die Stelle "feuert". */
export interface Anchor {
  x: number;
  y: number;
  events: number[];
}

export interface ConceptNode extends Anchor {
  index: number;
  id: FragmentId;
  word: string;
  /** Wann das Bruchstück an seinem Platz ankommt. */
  arrive: number;
  /** Ausgangspunkt auf dem Wort (0..1 der Wortbreite). */
  from: number;
}

export interface Cell extends Anchor {
  role: "amy" | "hc" | "pfc";
  r: number;
  soma: Soma;
  tree: Tree;
  reach: number;
  phase: number;
}

export type LinkKind = "net" | "spoke" | "knowledge" | "bond" | "tract" | "integration";

export interface Link {
  kind: LinkKind;
  a: Anchor;
  b: Anchor;
  br: Branch;
  live: boolean;
  bulge: number;
  /** Wachstumsfenster (Fortschritt). */
  g0: number;
  g1: number;
  /** Impulse a → b (Startzeiten) und b → a. */
  fwd: number[];
  rev: number[];
  dur: number;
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
  net: NetLayout;
  nodes: ConceptNode[];
  hub: Anchor;
  amy: Cell[];
  hc: Cell[];
  pfc: Cell[];
  links: Link[];
  bond: Link;
  tract: Link;
  knowledge: Link;
}

// ---------------------------------------------------------------------------
// Fasern
// ---------------------------------------------------------------------------

function liveBranch(n: number): Branch {
  return {
    parent: -1,
    depth: 0,
    xs: new Float32Array(n + 1),
    ys: new Float32Array(n + 1),
    cum: new Float32Array(n + 1),
    len: 0,
    w0: 1.5,
    w1: 1.5,
    d0: 0,
    terminal: true,
  };
}

/** Legt eine lebende Faser als sanft gebogene Kurve zwischen zwei Punkte. */
export function setFiber(br: Branch, ax: number, ay: number, bx: number, by: number, bulge: number) {
  const n = br.xs.length - 1;
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  const cx = ax + dx * 0.5 + nx * bulge * d;
  const cy = ay + dy * 0.5 + ny * bulge * d;
  let len = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const m = 1 - t;
    const x = m * m * ax + 2 * m * t * cx + t * t * bx;
    const y = m * m * ay + 2 * m * t * cy + t * t * by;
    br.xs[i] = x;
    br.ys[i] = y;
    if (i > 0) len += Math.hypot(x - br.xs[i - 1], y - br.ys[i - 1]);
    br.cum[i] = len;
  }
  br.len = len;
}

/** Feste Bahn durch eine Punktfolge, rundgeschliffen. */
function smoothBranch(points: Pt[], w: number): Branch {
  const sm = chaikin(
    points.map((q) => q[0]),
    points.map((q) => q[1]),
    4,
  );
  return makeBranch(sm.xs, sm.ys, w, w);
}

// ---------------------------------------------------------------------------
// Nervenzellen (nur als schematische Piktogramme in den Hirnarealen)
// ---------------------------------------------------------------------------

function makeCell(role: Cell["role"], seed: number, x: number, y: number, apical: number | null): Cell {
  const rng = mulberry32(seed);
  const r = 13;
  const roots: Array<{ angle: number; len: number; w: number }> = [];
  if (apical !== null) {
    // Pyramidenzelle: ein langer Dendrit in Richtung `apical`, kürzere auf der anderen Seite
    roots.push({ angle: apical, len: 58, w: 2.6 });
    for (let i = 0; i < 3; i++) roots.push({ angle: apical + Math.PI + (i - 1) * 0.95, len: 30, w: 2.2 });
  } else {
    const a0 = rng() * TAU;
    for (let i = 0; i < 4; i++) roots.push({ angle: a0 + (i / 4) * TAU + (rng() - 0.5) * 0.4, len: 36 + rng() * 10, w: 2.4 });
  }
  const soma = makeSoma(seed * 3 + 1, 0, 0, r, { lobes: roots.map((q) => q.angle), stretch: 0.22, rot: rng() * TAU });
  const tree = growTree({
    seed: seed * 5 + 2,
    roots: roots.map((q) => ({ x: Math.cos(q.angle) * r * 1.1, y: Math.sin(q.angle) * r * 1.1, angle: q.angle, len: q.len, w: q.w })),
    maxDepth: 3,
    lenDecay: 0.74,
    curl: 0.5,
    step: 6,
    smoothIterations: 1,
    spineSpacing: 0,
    avoid: 14,
    lateral: 0.3,
    minLen: 12,
  });
  let reach = r;
  for (const br of tree.branches) {
    for (let i = 0; i < br.xs.length; i += 3) reach = Math.max(reach, Math.hypot(br.xs[i], br.ys[i]));
  }
  return { role, x, y, r, soma, tree, reach: reach + 6, phase: rng() * TAU, events: [] };
}

// ---------------------------------------------------------------------------
// Layout des Netzes
// ---------------------------------------------------------------------------

function netLayout(portrait: boolean): NetLayout {
  // Zwei Ringe um den Kern: innen ein Sechseck, außen vier weitere Pfeiler. Im Hochformat steht
  // das Netz aufrecht, damit es den schmalen Bildschirm füllt.
  const inner: Pt = portrait ? [90, 118] : [150, 92];
  const outer: Pt = portrait ? [136, 222] : [310, 168];
  // Hochformat: die äußeren Pfeiler stehen oben und unten, damit sich die Beschriftungen nicht berühren
  const portraitOuter: Partial<Record<FragmentId, Pt>> = { press: [0, -250], speech: [-120, -176], minority: [120, -176], assembly: [-120, 176] };
  const final: Pt[] = FRAGMENTS.map((f) => {
    if (portrait && portraitOuter[f.id]) return portraitOuter[f.id] as Pt;
    const [rx, ry] = f.ring === "inner" ? inner : outer;
    const a = (f.angle / 180) * Math.PI;
    return [Math.cos(a) * rx, Math.sin(a) * ry] as Pt;
  });

  // Streulage: das fertige Netz, nach außen gezogen und leicht verdreht. Beim Zusammenrücken
  // wandern die Knoten dadurch radial nach innen und kreuzen einander nicht.
  const rng = mulberry32(31337);
  const scatter: Pt[] = final.map((q, i) => {
    const f = FRAGMENTS[i];
    const grow = f.ring === "inner" ? 1.9 + rng() * 0.4 : 1.25 + rng() * 0.25;
    const turn = (rng() - 0.5) * (f.ring === "inner" ? 0.7 : 0.4);
    const c = Math.cos(turn);
    const sn = Math.sin(turn);
    // Hochformat: das Netz wächst vor allem in die Höhe, damit es in die Breite passt
    const gx = portrait ? 1 + (grow - 1) * 0.55 : grow;
    return [(q[0] * c - q[1] * sn) * gx, (q[0] * sn + q[1] * c) * grow] as Pt;
  });

  const cx = NET_CENTER[0];
  const cy = NET_CENTER[1];
  // Kamera-Rechtecke aus den tatsächlichen Lagen, dazu Platz für die Beschriftung.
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
    // Hochformat: die Beschriftungen stehen in Bildschirmpixeln neben den Knoten; dafür reserviert die Kamera seitlich Platz
    wideRect: bounds(scatter, portrait ? 30 : 120, 60),
    tightRect: bounds(final, portrait ? 30 : 120, 62),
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
  const links: Link[] = [];

  // --- Begriffsnetz ---
  // Reihenfolge, in der die Bruchstücke vom Wort wegfliegen: "the people" und "power" zuerst
  // (die beiden Teile des Wortes), der Rest gemischt.
  const order = FRAGMENTS.map((_, i) => i).sort(() => rng() - 0.5);
  const rank: number[] = [];
  let rk = 0;
  const powerIdx = FRAGMENTS.findIndex((f) => f.id === "power");
  rank[0] = 0;
  rank[powerIdx] = 0.06;
  for (const i of order) {
    if (i === 0 || i === powerIdx) continue;
    rank[i] = 0.2 + (rk++ / (FRAGMENTS.length - 2)) * 0.8;
  }
  const nodes: ConceptNode[] = FRAGMENTS.map((f, i) => ({
    index: i,
    id: f.id,
    word: f.word,
    x: net.center[0] + net.final[i][0],
    y: net.center[1] + net.final[i][1],
    arrive: TL.scatter[0] + (TL.scatter[1] - TL.scatter[0]) * (0.45 + 0.5 * rank[i]),
    from: i === 0 ? 0.12 : i === powerIdx ? 0.82 : 0.15 + rng() * 0.7,
    events: [],
  }));
  const hub: Anchor = { x: net.center[0], y: net.center[1], events: [] };
  const byId = (id: FragmentId) => nodes[FRAGMENTS.findIndex((f) => f.id === id)];

  // --- Hirnareale: je drei schematische Nervenzellen ---
  const hc = [0.22, 0.46, 0.7].map((t, i) => {
    const p = hippocampusAt(t);
    return makeCell("hc", 2000 + i * 13, p.x - p.nx * 4, p.y - p.ny * 4, Math.atan2(p.ny, p.nx));
  });
  const amyOff: Pt[] = [
    [-26, -18],
    [24, -22],
    [2, 26],
  ];
  const amy = amyOff.map((o, i) => makeCell("amy", 2100 + i * 11, AMYGDALA.x + o[0], AMYGDALA.y + o[1], null));
  const pfcOff: Pt[] = [
    [0, 0],
    [-84, -62],
    [72, 70],
  ];
  const pfc = pfcOff.map((o, i) => {
    const x = PFC.x + o[0];
    const y = PFC.y + o[1];
    return makeCell("pfc", 2300 + i * 11, x, y, Math.atan2(y, x));
  });

  // --- Verbindungen ---
  const addLink = (
    kind: LinkKind,
    a: Anchor,
    b: Anchor,
    opts: { live?: boolean; g0: number; g1: number; fwd?: number[]; rev?: number[]; dur?: number; bulge?: number; level?: 0 | 1 | 2 | 3; br?: Branch },
  ): Link => {
    const l: Link = {
      kind,
      a,
      b,
      br: opts.br ?? liveBranch(26),
      live: opts.live ?? false,
      bulge: opts.bulge ?? (rng() - 0.5) * 0.24,
      g0: opts.g0,
      g1: opts.g1,
      fwd: opts.fwd ?? [],
      rev: opts.rev ?? [],
      dur: opts.dur ?? PD,
      level: opts.level ?? 0,
    };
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
      addLink("net", byId(ida), byId(idb), { live: true, g0, g1, fwd: [g1 - 0.004], level: (li + 1) as 1 | 2 | 3 });
    });
  });

  // Der wiederkehrende Begriff verbindet sich mit den Pfeilern im inneren Ring.
  HUB_SPOKES.forEach((id, k) => {
    const g0 = TL.hub[0] + 0.004 + k * 0.004;
    addLink("spoke", hub, byId(id), { live: true, g0, g1: g0 + 0.024, fwd: [g0 + 0.02], bulge: (k % 2 ? 1 : -1) * 0.06 });
  });

  // Reifewelle: ein zweiter Impuls läuft vom Kern nach außen durch das ganze Netz.
  for (const l of links.slice()) {
    const mx = (l.a.x + l.b.x) / 2;
    const my = (l.a.y + l.b.y) / 2;
    const d = Math.hypot(mx - hub.x, my - hub.y);
    const t = TL.ripe[0] + 0.004 + (d / 330) * (TL.ripe[1] - TL.ripe[0] - 0.02);
    l.fwd.push(t);
    l.a.events.push(t);
    l.b.events.push(t + l.dur);
  }

  // Wissen: vom Netz in der Rinde in den Hippocampus; in den Abrufrunden meldet er sich zurück.
  const knowledge = addLink("knowledge", hub, hc[1], {
    g0: TL.pull[1],
    g1: TL.pull[1] + 0.045,
    fwd: [TL.pull[1] + 0.035, TL.pull[1] + 0.05],
    rev: TL.rounds.map((t) => t + 0.034),
    dur: 0.04,
    br: smoothBranch(
      [
        [hub.x, hub.y],
        [hub.x + 30, hub.y + 110],
        [hc[1].x - 10, hc[1].y - 90],
        [hc[1].x, hc[1].y],
      ],
      2,
    ),
  });

  // Emotion: von der Amygdala zum Hippocampus.
  const amyEnd: Anchor = { x: amy[1].x, y: amy[1].y, events: amy[1].events };
  const bond = addLink("bond", amyEnd, hc[0], {
    g0: TL.emotion[0],
    g1: TL.emotion[0] + 0.03,
    fwd: [TL.emotion[0] + 0.03, TL.emotion[0] + 0.05],
    br: smoothBranch(
      [
        [amy[1].x, amy[1].y],
        [(amy[1].x + hc[0].x) / 2 + 6, (amy[1].y + hc[0].y) / 2 - 20],
        [hc[0].x, hc[0].y],
      ],
      2,
    ),
  });

  // Abruf: vom Hippocampus über zwei Zwischenstationen zum präfrontalen Cortex.
  const tract = addLink("tract", hc[2], pfc[0], {
    g0: TL.toPfc[0] - 0.012,
    g1: TL.toPfc[0] + 0.02,
    // Suche (PFC → Hippocampus) und Fund (Hippocampus → PFC) je Runde
    rev: TL.rounds.map((t) => t + 0.004),
    fwd: TL.rounds.map((t) => t + 0.026),
    dur: 0.022,
    br: smoothBranch([[hc[2].x, hc[2].y], TRACT_TO_PFC[1], TRACT_TO_PFC[2], [pfc[0].x, pfc[0].y]], 2.2),
  });

  // Zusammenschluss: die Netzstruktur in der Rinde ist mit dem präfrontalen Cortex und die Amygdala mit ihm verbunden.
  addLink("integration", hub, pfc[0], {
    g0: TL.zoomOut[0],
    g1: TL.zoomOut[0] + 0.05,
    br: smoothBranch(
      [
        [hub.x, hub.y],
        [(hub.x + pfc[0].x) / 2, (hub.y + pfc[0].y) / 2 - 36],
        [pfc[0].x, pfc[0].y],
      ],
      2,
    ),
  });
  addLink("integration", amy[2], pfc[2], {
    g0: TL.zoomOut[0] + 0.01,
    g1: TL.zoomOut[0] + 0.06,
    br: smoothBranch(
      [
        [amy[2].x, amy[2].y],
        [(amy[2].x + pfc[2].x) / 2 + 20, (amy[2].y + pfc[2].y) / 2],
        [pfc[2].x, pfc[2].y],
      ],
      2,
    ),
  });

  // Die Ergebnisse treten nacheinander auf (jeweils ein Impuls über die Struktur), am Ende pulsiert alles gemeinsam.
  const wholeWave = (l: Link, t: number) => {
    l.fwd.push(t);
    l.a.events.push(t);
    l.b.events.push(t + l.dur);
  };
  for (const l of links) {
    if (l.kind === "net" || l.kind === "spoke") wholeWave(l, TL.results[0] + 0.004);
    else if (l.kind === "bond") wholeWave(l, TL.results[1] + 0.004);
    else if (l.kind === "tract") wholeWave(l, TL.results[2] + 0.004);
    else if (l.kind === "knowledge" || l.kind === "integration") wholeWave(l, TL.whole[0] + 0.01);
  }
  for (const l of links) {
    if (l.kind === "net" || l.kind === "spoke" || l.kind === "bond" || l.kind === "tract") wholeWave(l, TL.whole[0] + 0.03);
  }

  return { portrait, net, nodes, hub, amy, hc, pfc, links, bond, tract, knowledge };
}
