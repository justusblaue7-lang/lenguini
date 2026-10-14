import { addSomaPath, drawGlow, drawGrain, drawSpines, fillTreeFast, makeSoma, strokeSlice, type Soma } from "./draw";
import {
  TAU,
  clamp,
  hash,
  hexToRgb,
  lerp,
  mixRgb,
  mulberry32,
  rgba,
  smooth,
  smoother,
  type RGB,
} from "./math";
import type { SceneFactory } from "./scene";
import { bezierPolyline, growTree, makeBranch, pointAt, type Branch, type Tree } from "./tree";

/**
 * RETRIEVAL SCROLL – Szene 2.
 *
 * Gegenstück zur Synapse-Szene: dort leuchtet es auf Dunkel, hier ist es eine
 * Tuschezeichnung auf dem Papierton der Seite – im Stil der Neuronentafeln von
 * Ramón y Cajal. Die Bühne beginnt und endet exakt in #EFE0CC (dem Ton der
 * Nachbarsektionen), die Zeichnung entsteht also direkt "auf der Seite".
 *
 * Aussage (schematisch, keine Messung): Nach dem Lernen sind alle
 * Verbindungen gleich schwach. Ohne Abruf verblassen sie (Vergessenskurve).
 * Jeder aktive Abruf frischt den Pfad auf – und er hält danach länger
 * (gestaffelte Wiederholung: die Kurve fällt nach jedem Abruf flacher ab).
 * Oft genutzte Pfade werden mit Myelin "ausgebaut", am Ende hängt ein Konzept
 * an vier Wörtern in vier Sprachen.
 *
 * Dramaturgie (Fortschritt p):
 *   0.00–0.12  die Tafel zeichnet sich selbst (Bäume wachsen, Linien ziehen)
 *   0.10–0.44  Vergessen: Retention fällt; ungenutzte Fäden werden "beschnitten"
 *   0.455/0.515/0.585  Abrufimpulse laufen die Kette entlang und tuschen sie neu
 *   0.62–0.76  die Kette wird zur Autobahn (kräftiger Strich, dichte Pulse)
 *   0.72–0.85  der Konzeptknoten verzweigt in vier Wörter (Haus/house/casa/maison)
 *   0.88–0.96  die Tafel rückt nach oben/verkleinert sich – Platz für das Poster
 */

const INK = hexToRgb("#2A1A12");
const INK_SOFT = hexToRgb("#5A3A28");
const ORANGE = hexToRgb("#F26A21");
const ORANGE_DEEP = hexToRgb("#D4521A");
const AMBER = hexToRgb("#FFD2A0");
const PAPER = hexToRgb("#EFE0CC");
const PAPER_HI = hexToRgb("#F9F0E3");

const STAGE_C = { x: 800, y: 500 };

const RETRIEVALS = [0.455, 0.515, 0.585];
const T_LEARN = 0.1;
const TAU_DECAY = [0.2, 0.34, 0.9, 8];
const PULSE_DUR = 0.05;
const HW_START = 0.62;
const HW_END = 0.76;
const WORD_START = 0.725;

const WORDS = [
  { word: "Haus", code: "DE", halo: hexToRgb("#D22130"), flag: ["#111111", "#D22130", "#FFCE00"] },
  { word: "house", code: "EN", halo: hexToRgb("#315DAA"), flag: ["#012169", "#315DAA", "#C8102E"] },
  { word: "casa", code: "ES", halo: hexToRgb("#E0A800"), flag: ["#AA151B", "#F1BF00", "#AA151B"] },
  { word: "maison", code: "FR", halo: hexToRgb("#0055A4"), flag: ["#0055A4", "#F7F3EA", "#F26A21"] },
] as const;

export interface RetrievalLabels {
  soma: string;
  dendrite: string;
  axon: string;
  synapse: string;
  cue: string;
  concept: string;
  graphTitle: string;
  graphY: string;
  graphX: string;
  recall: string;
}

interface InkNeuron {
  soma: Soma;
  tree: Tree;
  x: number;
  y: number;
  prune: number;
}

interface InkLink {
  br: Branch;
  prune: number;
}

interface Callout {
  /** Weltpunkt, auf den die Linie zeigt. */
  x: number;
  y: number;
  /** Labelposition relativ zum Punkt (Weltkoordinaten). */
  dx: number;
  dy: number;
  key: "soma" | "dendrite" | "axon" | "synapse";
}

interface World {
  chain: InkNeuron[];
  chainLinks: Branch[];
  chainLen: number;
  outs: InkNeuron[];
  fanLinks: Branch[];
  thicket: InkNeuron[];
  thicketLinks: InkLink[];
  callouts: Callout[];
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
    { amp: 2.6, freq: 2.3, phase: seed },
  );
  return makeBranch(pts.xs, pts.ys, w, w * 0.75);
}

function makeInkNeuron(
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
      w: Math.max(2.2, r * 0.17),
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
  return { soma, tree, x, y, prune: 0.28 + hash(seed * 1.7) * 0.18 };
}

let worldMemo: World | null = null;

function buildWorld(): World {
  const chainSpec = [
    { x: 215, y: 560, r: 27, rot: -0.25 },
    { x: 470, y: 440, r: 24, rot: 0.3 },
    { x: 735, y: 612, r: 25, rot: -0.3 },
    { x: 1000, y: 452, r: 24, rot: 0.3 },
    { x: 1215, y: 585, r: 29, rot: 0 },
  ];
  const chain = chainSpec.map((c, i) => makeInkNeuron(900 + i * 17, c.x, c.y, c.r, 5, 92, 4, 0.3, c.rot));

  const bulges = [0.16, -0.16, 0.15, -0.14];
  const chainLinks = [0, 1, 2, 3].map((i) =>
    makeLink(chainSpec[i].x, chainSpec[i].y, chainSpec[i + 1].x, chainSpec[i + 1].y, bulges[i], i * 1.7, 1.7),
  );
  const chainLen = chainLinks.reduce((a, b) => a + b.len, 0);

  const outSpec = [
    { x: 1395, y: 350 },
    { x: 1428, y: 510 },
    { x: 1428, y: 670 },
    { x: 1395, y: 830 },
  ];
  const outs = outSpec.map((o, i) => {
    const soma = makeSoma(1200 + i, o.x, o.y, 17, { lobes: [], stretch: 0.1, rot: i });
    const tree = { branches: [], spines: [], maxDist: 1 } as Tree;
    return { soma, tree, x: o.x, y: o.y, prune: 0.5 } as InkNeuron;
  });
  const fanLinks = outSpec.map((o, i) => makeLink(1215, 585, o.x, o.y, [-0.1, -0.06, 0.06, 0.1][i], 5 + i, 1.5));

  // Dickicht: Neuronen, die nach und nach "beschnitten" werden.
  const rng = mulberry32(4242);
  const thicket: InkNeuron[] = [];
  let guard = 0;
  while (thicket.length < 15 && guard++ < 800) {
    const x = 70 + rng() * 1260;
    const y = 290 + rng() * 520;
    if (x > 940 && y < 420) continue; // Platz für die Vergessenskurve
    if (x < 740 && y > 740) continue; // Platz für den Text
    if (chainSpec.some((c) => Math.hypot(c.x - x, c.y - y) < 150)) continue;
    if (outSpec.some((c) => Math.hypot(c.x - x, c.y - y) < 150)) continue;
    if (thicket.some((t) => Math.hypot(t.x - x, t.y - y) < 175)) continue;
    thicket.push(makeInkNeuron(300 + thicket.length * 13, x, y, 15 + rng() * 6, 4 + Math.floor(rng() * 2), 52 + rng() * 26, 3, 0.15, rng() * TAU));
  }

  // Fäden zwischen den Zellen: jede Zelle verbindet sich mit ihren zwei nächsten Nachbarn.
  const nodes = [...thicket, ...chain];
  const seen = new Set<string>();
  const thicketLinks: InkLink[] = [];
  thicket.forEach((t, ti) => {
    const near = nodes
      .map((n, ni) => ({ n, ni, d: Math.hypot(n.x - t.x, n.y - t.y) }))
      .filter((o) => o.n !== t)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    near.forEach((o, k) => {
      const key = [Math.min(ti, o.ni), Math.max(ti, o.ni)].join("-");
      if (seen.has(key)) return;
      seen.add(key);
      const bulge = (hash(ti * 3.1 + k) - 0.5) * 0.4;
      thicketLinks.push({
        br: makeLink(t.x, t.y, o.n.x, o.n.y, bulge, ti + k, 1.1),
        prune: 0.26 + hash(ti * 5.3 + k * 1.3) * 0.2,
      });
    });
  });

  // Beschriftungen im Stil einer Tafel.
  const dend = chain[1].tree.branches.find((b) => b.depth === 1) ?? chain[1].tree.branches[0];
  const dPt = pointAt(dend, dend.len * 0.6);
  const l0 = chainLinks[0];
  const aPt = pointAt(l0, l0.len * 0.5);
  const l3 = chainLinks[3];
  const sPt = pointAt(l3, l3.len * 0.9);
  const callouts: Callout[] = [
    { x: chainSpec[0].x - 14, y: chainSpec[0].y - 20, dx: -105, dy: -150, key: "soma" },
    { x: dPt.x, y: dPt.y, dx: -40, dy: -125, key: "dendrite" },
    { x: aPt.x, y: aPt.y, dx: -20, dy: 150, key: "axon" },
    { x: sPt.x, y: sPt.y, dx: 30, dy: 160, key: "synapse" },
  ];

  return { chain, chainLinks, chainLen, outs, fanLinks, thicket, thicketLinks, callouts };
}

function getWorld(): World {
  if (!worldMemo) worldMemo = buildWorld();
  return worldMemo;
}

/** Erinnerungsstärke einer Verbindung zum Zeitpunkt t (p minus Laufzeit-Versatz). */
function retention(t: number): number {
  if (t <= T_LEARN) return 1;
  let r0 = 1;
  let t0 = T_LEARN;
  for (let k = 0; k < RETRIEVALS.length; k++) {
    const e = RETRIEVALS[k];
    const decayed = r0 * Math.exp(-(e - t0) / TAU_DECAY[k]);
    if (t < e) return r0 * Math.exp(-(t - t0) / TAU_DECAY[k]);
    if (t < e + 0.016) return lerp(decayed, 1, smooth(e, e + 0.016, t));
    r0 = 1;
    t0 = e + 0.016;
  }
  return Math.exp(-(t - t0) / TAU_DECAY[RETRIEVALS.length]);
}

/** Wie stark der Pfad "ausgebaut" ist (Myelin, Strichstärke): wächst mit jedem Abruf. */
function strength(t: number): number {
  const lv = [0.2, 0.2, 0.26];
  let s = 0;
  RETRIEVALS.forEach((e, k) => {
    s += lv[k] * smooth(e, e + 0.03, t);
  });
  s += 0.34 * smooth(HW_START, HW_END, t);
  return clamp(s);
}

export function createRetrievalScene(labels: RetrievalLabels): SceneFactory {
  return (canvas, ctx) => {
    const W = getWorld();
    let w = 1;
    let h = 1;
    let dpr = 1;
    let k = 1;
    let rot = 0;
    let ax = 0;
    let ay = 0;
    let portrait = false;

    function resize(nw: number, nh: number, ndpr: number) {
      w = nw;
      h = nh;
      dpr = ndpr;
      portrait = h > w * 1.05;
      if (portrait) {
        rot = Math.PI / 2;
        k = Math.min((w * 0.9) / 1000, (h * 0.47) / 1600);
        ax = w * 0.5;
        ay = h * 0.465;
      } else {
        rot = 0;
        k = Math.min(w / 1720, h / 1080);
        ax = w * 0.5;
        ay = h * 0.47;
      }
    }

    interface Lay {
      sc: number;
      cx: number;
      cy: number;
    }

    function layout(p: number): Lay {
      const intro = smoother(0, 0.12, p);
      const poster = smoother(0.88, 0.96, p);
      const sc = lerp(0.965, 1, intro) * lerp(1, portrait ? 0.84 : 0.74, poster);
      // Beim Poster rückt die Tafel nach oben und lässt unten Platz für den Text.
      const cy = lerp(ay, portrait ? h * 0.4 : h * 0.355, poster);
      return { sc, cx: ax, cy };
    }

    function apply(c: CanvasRenderingContext2D, lay: Lay) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.translate(lay.cx, lay.cy);
      c.rotate(rot);
      const s = k * lay.sc;
      c.scale(s, s);
      c.translate(-STAGE_C.x, -STAGE_C.y);
    }

    function toScreen(lay: Lay, x: number, y: number) {
      const s = k * lay.sc;
      const dx = (x - STAGE_C.x) * s;
      const dy = (y - STAGE_C.y) * s;
      return { x: lay.cx + dx * Math.cos(rot) - dy * Math.sin(rot), y: lay.cy + dx * Math.sin(rot) + dy * Math.cos(rot) };
    }

    // -----------------------------------------------------------------------
    // Zeichen-Bausteine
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

    function drawNeuronInk(n: InkNeuron, alpha: number, growth: number) {
      if (alpha <= 0.01 || growth <= 0.001) return;
      const front = growth * n.tree.maxDist;
      fillTreeFast(ctx, n.tree, front, 1, rgba(INK, 0.74 * alpha), { polyDepth: 1, minWidth: 0.5 });
      drawSpines(ctx, n.tree, front, rgba(INK, 0.5 * alpha), rgba(INK, 0.8 * alpha), 0.9);
    }

    function strokeLink(br: Branch, frac: number, width: number, color: string) {
      if (frac <= 0.001) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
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

    function inkPulse(br: Branch, s: number, tail: number, width: number, intensity: number, light = false) {
      if (intensity <= 0.02 || s < 0 || s > br.len + tail) return;
      const steps = 9;
      ctx.lineCap = "round";
      for (let i = 0; i < steps; i++) {
        const a0 = s - tail * (1 - i / steps);
        const a1 = s - tail * (1 - (i + 1) / steps);
        if (a1 <= 0 || a0 >= br.len) continue;
        const t = (i + 1) / steps;
        ctx.strokeStyle = light ? rgba(PAPER_HI, intensity * t * t * 0.95) : rgba(ORANGE_DEEP, intensity * t * t);
        ctx.lineWidth = width * (0.35 + 0.65 * t);
        strokeSlice(ctx, br, a0, a1);
      }
      if (s <= br.len) {
        const at = pointAt(br, s);
        ctx.globalCompositeOperation = "multiply";
        drawGlow(ctx, at.x, at.y, 22 * intensity + 6, ORANGE, 0.5 * intensity);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(at.x, at.y, width * 1.15, 0, TAU);
        ctx.fillStyle = light ? rgba(PAPER_HI, intensity) : rgba(ORANGE, intensity);
        ctx.fill();
        ctx.strokeStyle = rgba(INK, 0.85 * intensity);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // -----------------------------------------------------------------------
    // Bildschirm-Ebene: Text, Beschriftungen, Kurve
    // -----------------------------------------------------------------------

    const MONO = '600 10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    const SERIF = 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif';

    function text(str: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left", spacing = "0px") {
      ctx.font = font;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      const c = ctx as unknown as { letterSpacing: string };
      c.letterSpacing = spacing;
      // Papier-farbener Saum: Beschriftungen bleiben über dem Strichgewirr lesbar.
      ctx.lineJoin = "round";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "rgba(244,232,214,0.88)";
      ctx.strokeText(str, x, y);
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
      c.letterSpacing = "0px";
    }

    function drawCallouts(lay: Lay, vis: number) {
      if (vis <= 0.01) return;
      for (const c of W.callouts) {
        const a = toScreen(lay, c.x, c.y);
        // Labelversatz: Weltversatz, aber im Hochformat nicht mitdrehen (Text bleibt waagerecht)
        const s = k * lay.sc;
        const ox = portrait ? -c.dy * s * 0.0 : c.dx * s;
        const oy = portrait ? 0 : c.dy * s;
        let bx = a.x + ox;
        let by = a.y + oy;
        if (portrait) {
          bx = a.x + (c.key === "soma" || c.key === "dendrite" ? -52 : 52);
          by = a.y + (c.key === "soma" ? -26 : c.key === "dendrite" ? -44 : c.key === "axon" ? 34 : 50);
        }
        ctx.globalAlpha = vis;
        ctx.strokeStyle = rgba(INK, 0.55);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(a.x, a.y, 2.2, 0, TAU);
        ctx.fillStyle = rgba(INK, 0.8);
        ctx.fill();
        const label = labels[c.key];
        text(label, bx + (bx < a.x ? -6 : 6), by, '500 italic 14px ' + SERIF, rgba(INK, 0.85), bx < a.x ? "right" : "left");
      }
      ctx.globalAlpha = 1;
    }

    function drawHouse(x: number, y: number, a: number) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = rgba(INK, 0.9);
      ctx.fillStyle = rgba(AMBER, 0.9);
      ctx.lineWidth = 1.4;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x - 11, y + 1);
      ctx.lineTo(x, y - 10);
      ctx.lineTo(x + 11, y + 1);
      ctx.lineTo(x + 8, y + 1);
      ctx.lineTo(x + 8, y + 11);
      ctx.lineTo(x - 8, y + 11);
      ctx.lineTo(x - 8, y + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(x - 2.5, y + 4, 5, 7);
      ctx.stroke();
      ctx.restore();
    }

    function drawGraph(p: number, vis: number, frame: number) {
      void frame;
      if (vis <= 0.01) return;
      let gw: number;
      let gh: number;
      let gx: number;
      let gy: number;
      if (portrait) {
        gw = w - 44;
        gh = 50;
        gx = 22;
        gy = 134;
      } else {
        gw = Math.min(360, Math.max(240, w * 0.25));
        gh = gw * 0.3;
        gx = w * 0.6;
        gy = Math.max(138, h * 0.155);
      }
      const t0 = T_LEARN;
      const t1 = 0.9;
      const X = (t: number) => gx + ((t - t0) / (t1 - t0)) * gw;
      const Y = (r: number) => gy + gh - r * (gh - 6) - 2;

      ctx.save();
      ctx.globalAlpha = vis;
      // Papierfeld hinter der Kurve: trennt sie vom Strichgewirr der Tafel
      ctx.fillStyle = "rgba(249,240,227,0.9)";
      ctx.strokeStyle = rgba(INK, 0.14);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(gx - 14, gy - 32, gw + 28, gh + 56, 6);
      ctx.fill();
      ctx.stroke();
      // Achsen
      ctx.strokeStyle = rgba(INK, 0.45);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(gx, gy - 4);
      ctx.lineTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
      text(labels.graphTitle, gx, gy - 17, MONO, rgba(INK, 0.62), "left", "1.2px");
      ctx.beginPath();
      ctx.arc(gx + gw - 46, gy - 17, 3.4, 0, TAU);
      ctx.fillStyle = rgba(ORANGE, 1);
      ctx.fill();
      ctx.strokeStyle = rgba(INK, 0.85);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      text(labels.recall, gx + gw - 38, gy - 17, '500 9px ui-monospace, Menlo, monospace', rgba(INK, 0.6), "left");
      text(labels.graphY, gx + 6, gy + 6, '500 9px ui-monospace, Menlo, monospace', rgba(INK, 0.5), "left");
      text(labels.graphX, gx + gw, gy + gh + 12, '500 9px ui-monospace, Menlo, monospace', rgba(INK, 0.5), "right");

      // Kurve bis zum aktuellen Fortschritt
      const pEnd = clamp(p, t0, t1);
      if (pEnd > t0 + 0.002) {
        const N = 160;
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const t = lerp(t0, pEnd, i / N);
          const x = X(t);
          const y = Y(retention(t));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(INK, 0.9);
        ctx.lineWidth = 1.7;
        ctx.lineJoin = "round";
        ctx.stroke();
        ctx.lineTo(X(pEnd), gy + gh);
        ctx.lineTo(X(t0), gy + gh);
        ctx.closePath();
        ctx.fillStyle = rgba(ORANGE, 0.1);
        ctx.fill();

        // Abruf-Marker
        RETRIEVALS.forEach((e, i) => {
          if (p < e) return;
          const mx = X(e);
          ctx.setLineDash([2, 3]);
          ctx.strokeStyle = rgba(INK, 0.3);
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
          text(String(i + 1), mx, gy - 5, '600 9px ui-monospace, Menlo, monospace', rgba(INK, 0.75), "center");
        });
        // aktueller Punkt
        ctx.beginPath();
        ctx.arc(X(pEnd), Y(retention(pEnd)), 3, 0, TAU);
        ctx.fillStyle = rgba(INK, 1);
        ctx.fill();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Hauptzeichnung
    // -----------------------------------------------------------------------

    function draw(p: number, time: number, frame: number) {
      const lay = layout(p);
      paintPaper();

      // ---- Weltebene ----
      apply(ctx, lay);
      const grow = (i: number, len = 0.1) => smoother(0.004 * i, 0.004 * i + len, p);

      // Dickicht-Fäden
      W.thicketLinks.forEach((l, i) => {
        const gl = grow(i % 9, 0.08) + (p > 0.05 ? 0 : 0);
        const a = lerp(1, 0.04, smooth(l.prune - 0.1, l.prune + 0.06, p)) * clamp(gl * 1.4);
        if (a <= 0.01) return;
        strokeLink(l.br, gl, 0.95, rgba(INK, 0.5 * a));
        bouton(l.br, gl, a * 0.7);
      });

      // Dickicht-Zellen
      W.thicket.forEach((n, i) => {
        const gr = grow(i % 11, 0.1);
        const a = lerp(1, 0.035, smooth(n.prune - 0.1, n.prune + 0.06, p));
        drawNeuronInk(n, 0.75 * a, gr);
        drawSomaInk(n.soma, 0.9 * a * smooth(0.1, 0.5, gr), null, 0);
      });

      // Kette: Fäden (Ink-Grundlinie in Retentionsstärke), orange Lavierung, Myelin, Autobahn
      const linkAll = [...W.chainLinks, ...W.fanLinks];
      const shiftOf = (i: number) => (i < 4 ? (i / 4) * PULSE_DUR : PULSE_DUR + (i - 4) * 0.004);
      const hw = smooth(HW_START, HW_END, p);

      linkAll.forEach((br, i) => {
        const t = p - shiftOf(i);
        const r = retention(t);
        const st = strength(t);
        const gl = grow(i, 0.1);
        const frac = gl;
        const a = 0.22 + 0.78 * r;

        // Orange Lavierung (Multiply): je stärker der Pfad, desto kräftiger
        if (st > 0.02) {
          ctx.globalCompositeOperation = "multiply";
          strokeLink(br, frac, 3 + 15 * st, rgba(ORANGE, 0.1 + 0.26 * st));
          ctx.globalCompositeOperation = "source-over";
        }
        strokeLink(br, frac, 1.5 + 0.8 * r, rgba(INK, 0.78 * a));
        bouton(br, frac, a);
        myelinLink(br, st, a);
      });

      // Autobahn: kräftiger Strich mit Tuschekanten
      if (hw > 0.01) {
        linkAll.forEach((br) => {
          const wd = 2.2 + 5.2 * hw;
          ctx.lineCap = "round";
          strokeLink(br, 1, wd + 3, rgba(INK, 0.88 * hw));
          strokeLink(br, 1, wd, rgba(ORANGE, 0.96 * hw));
          strokeLink(br, 1, wd * 0.28, rgba(AMBER, 0.8 * hw));
        });
      }

      // Chain-Neuronen (Bäume) und Somata
      W.chain.forEach((n, i) => {
        const gr = grow(i, 0.1);
        const r = retention(p - (i / 4) * PULSE_DUR);
        const a = 0.28 + 0.72 * r;
        drawNeuronInk(n, a, gr);
      });
      W.chain.forEach((n, i) => {
        const gr = grow(i, 0.1);
        const r = retention(p - (i / 4) * PULSE_DUR);
        const flash = RETRIEVALS.reduce((m, e) => Math.max(m, smooth(e - 0.005 + (i / 4) * PULSE_DUR, e + 0.01 + (i / 4) * PULSE_DUR, p) * (1 - smooth(e + 0.012 + (i / 4) * PULSE_DUR, e + 0.05 + (i / 4) * PULSE_DUR, p))), 0);
        const a = (0.4 + 0.6 * r) * smooth(0.1, 0.5, gr);
        ctx.globalCompositeOperation = "multiply";
        if (flash > 0.02) drawGlow(ctx, n.x, n.y, n.soma.r * 3.2, ORANGE, 0.7 * flash);
        if (hw > 0.02) drawGlow(ctx, n.x, n.y, n.soma.r * 2.6, ORANGE, 0.35 * hw);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        drawSomaInk(n.soma, a, ORANGE, Math.max(flash, hw * 0.7));
      });

      // Ausgangsknoten (Wörter)
      W.outs.forEach((n, i) => {
        const gr = grow(i + 2, 0.1);
        const lit = smooth(WORD_START + i * 0.02, WORD_START + i * 0.02 + 0.05, p);
        const r = retention(p - (PULSE_DUR + i * 0.004));
        const a = (0.4 + 0.6 * Math.max(r, lit)) * smooth(0.1, 0.5, gr);
        const word = WORDS[i];
        if (lit > 0.01) {
          ctx.globalCompositeOperation = "multiply";
          drawGlow(ctx, n.x, n.y, 70 + 18 * Math.sin(time * 1.4 + i), word.halo, 0.7 * lit);
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 1;
        }
        drawSomaInk(n.soma, a, word.halo, lit);
        if (lit > 0.01) {
          // Flaggenring
          const g = ctx.createLinearGradient(n.x - 24, n.y - 24, n.x + 24, n.y + 24);
          g.addColorStop(0, word.flag[0]);
          g.addColorStop(0.5, word.flag[1]);
          g.addColorStop(1, word.flag[2]);
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.soma.r + 6, 0, TAU);
          ctx.strokeStyle = g;
          ctx.globalAlpha = lit;
          ctx.lineWidth = 3.4;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      });

      // Impulse: Abrufe (Kette) und danach dichter Verkehr auf der Autobahn
      const chainCum: number[] = [0];
      W.chainLinks.forEach((b, i) => chainCum.push(chainCum[i] + b.len));
      const pulseAt = (u: number, intensity: number, tail: number, width: number, withFan: boolean, light = false) => {
        const s = clamp(u, 0, 1.0) * W.chainLen;
        let li = 0;
        while (li < 3 && s > chainCum[li + 1]) li++;
        inkPulse(W.chainLinks[li], s - chainCum[li], tail, width, intensity, light);
        if (withFan && u > 1) {
          const f = (u - 1) * 0.5 * W.chainLen;
          W.fanLinks.forEach((br) => inkPulse(br, f, tail * 0.8, width * 0.9, intensity, light));
        }
      };
      RETRIEVALS.forEach((e) => {
        const u = (p - e) / PULSE_DUR;
        if (u > 0 && u < 1.02) pulseAt(u, 0.95, 50, 3.3, false);
      });
      for (let j = 0; j < 8; j++) {
        const q = 0.63 + j * 0.034;
        const u = (p - q) / PULSE_DUR;
        if (u > 0 && u < 1.5) pulseAt(u, Math.min(1, 0.4 + 0.6 * hw), 44, 3.2, true, hw > 0.4);
      }

      // ---- Bildschirmebene ----
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const poster = smoother(0.88, 0.96, p);

      // Beschriftungen der Tafel (nur zu Beginn)
      drawCallouts(lay, smooth(0.1, 0.17, p) * (1 - smooth(0.26, 0.33, p)));

      // Reiz-Piktogramm und Knotennamen
      const cue = toScreen(lay, W.chain[0].x, W.chain[0].y);
      const cueVis = smooth(0.06, 0.14, p) * (1 - poster);
      const hy = portrait ? cue.y - 42 : cue.y - 52;
      drawHouse(cue.x, hy, cueVis);
      text(labels.cue, cue.x, hy + 26, MONO, rgba(INK, 0.65 * cueVis), "center", "1.4px");
      const cpt = toScreen(lay, W.chain[4].x, W.chain[4].y);
      text(labels.concept, cpt.x - (portrait ? 0 : 52), cpt.y + (portrait ? 40 : 62), MONO, rgba(INK, 0.7 * smooth(0.5, 0.62, p) * (1 - poster)), "center", "1.4px");

      // Wörter an den Ausgängen
      W.outs.forEach((n, i) => {
        const lit = smooth(WORD_START + i * 0.02 + 0.015, WORD_START + i * 0.02 + 0.06, p);
        if (lit <= 0.01) return;
        const sp = toScreen(lay, n.x, n.y);
        const word = WORDS[i];
        const px = Math.round(clamp(k * lay.sc * 44, portrait ? 14 : 22, 38));
        // Hochformat: die Ausgänge liegen dicht nebeneinander – Wörter in zwei Zeilen
        // versetzen, Kürzel entfallen (die Flaggenringe tragen die Sprache).
        const tx = portrait ? sp.x : sp.x + n.soma.r * k * lay.sc + 22;
        const ty = portrait ? sp.y + 28 + (i % 2) * 22 : sp.y;
        ctx.globalAlpha = lit;
        text(word.word, tx + (1 - lit) * 6, ty, `italic 500 ${px}px ${SERIF}`, rgba(INK, 0.95), portrait ? "center" : "left");
        if (!portrait) {
          text(word.code, tx + 2, ty + px * 0.62, MONO, rgba(mixRgb(word.halo, INK, 0.25), 0.9), "left", "1.6px");
        }
        ctx.globalAlpha = 1;
      });

      // Vergessenskurve
      drawGraph(p, smooth(0.16, 0.24, p) * (1 - smooth(0.86, 0.9, p)), frame);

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

    return { resize, draw };
  };
}
