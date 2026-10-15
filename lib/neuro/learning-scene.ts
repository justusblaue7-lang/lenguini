import { addSomaPath, drawComet, drawGlow, drawGrain, drawSpines, fillTreeFast, fillTreeLitFast, strokeSlice } from "./draw";
import { AMYGDALA, PFC, hippocampusAt, makeBrainPaths, makeFolds, makeFolia, makeHippocampusShape, type BrainPaths, type Pt } from "./brain-anatomy";
import { EXPLANATIONS, FRAGMENTS, GAP, MEANING, PROJECT, RECALL, TRANSFER, WORD, WORD_PARTS, WORD_SPLIT } from "./learning-content";
import { MONO, SERIF, createPainter } from "./learning-paint";
import { COL, TL, getWorld, setFiber, type Cell, type Link, type World } from "./learning-world";
import { TAU, clamp, hexToRgb, lerp, mixRgb, mulberry32, rgba, rgbStr, smooth, smoother, type RGB } from "./math";
import type { SceneFactory } from "./scene";
import { pointAt, type Branch } from "./tree";

export { TL };

/**
 * LERNTECHNIKEN-SZENE: ein einziges Wort, "Democracy", durchläuft die drei Techniken.
 *
 *   Start     Das Wort steht als Fenster in der Seite; die Tinte breitet sich von den Buchstaben aus.
 *   A         Feynman: das Wort zerfällt in seine Bruchstücke (Zellen ohne Verbindung); beim Erklären
 *             (Kleinkind, junger Erwachsener, Professor) wachsen Verbindungen, eine Lücke fällt auf und
 *             schließt sich, das Netz zieht sich zusammen – echtes Verstehen.
 *   B         Projekt: das Netz wandert ins Gehirn; Gefühle fließen in die Amygdala, ihre Bahn zum
 *             Hippocampus verflicht sich mit der des Wissens (Zopf), die Synapse wird stärker.
 *   C         Active Recall: der präfrontale Cortex sucht die Spur, die der Hippocampus gelegt hat;
 *             jede Runde macht die Bahn dicker und isolierter (Myelin) und weckt das Netz in der Rinde.
 *   Ziel      Das Verständnis trägt neue Lagen (Transfer); die Tinte zieht sich auf das Wort zurück.
 *
 * Schematisch, keine Messung (Label in der Bühne). Gold = Wissen, Karmin = Emotion, Eisblau = Abruf.
 * Reine Funktion des Fortschritts p; nur ruhige Details hängen an `time`.
 */

export interface LearningLabels {
  hippocampus: string;
  hippocampusSub: string;
  amygdala: string;
  amygdalaSub: string;
  prefrontal: string;
  prefrontalSub: string;
  knowledge: string;
  emotion: string;
  /** Kopfzeilen der drei Erklärkarten (Kleinkind, junger Erwachsener, Professor). */
  audience: [string, string, string];
  gap: string;
  gapClosed: string;
  project: string;
  blocks: string;
  question: string;
  newContext: string;
  synapse: string;
  stronger: string;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface Cam {
  x: number;
  y: number;
  s: number;
}

type Rect = [number, number, number, number];

const R_BRAIN: Rect = [-780, -640, 740, 480];
const R_LIMBIC: Rect = [-240, 95, 335, 345];
const R_PFC: Rect = [-640, -380, -150, 40];
const R_PATH: Rect = [-640, -350, 340, 330];

const INK_HALO = "rgba(8,4,12,0.82)";
const CREAM_HI = "rgba(255,238,214,0.96)";

/**
 * Euklidischer Abstand jeder Zelle zur nächsten gesetzten Zelle (Felzenszwalb/Huttenlocher, linear):
 * glatte, runde Ränder statt der Facetten einer Chamfer-Näherung.
 */
function euclideanDistance(mask: Uint8Array, wd: number, ht: number): Float32Array {
  const INF = 1e20;
  const out = new Float32Array(wd * ht);
  const n = Math.max(wd, ht);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const pass = (len: number) => {
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };
  const grid = new Float64Array(wd * ht);
  for (let x = 0; x < wd; x++) {
    for (let y = 0; y < ht; y++) f[y] = mask[y * wd + x] ? 0 : INF;
    pass(ht);
    for (let y = 0; y < ht; y++) grid[y * wd + x] = d[y];
  }
  for (let y = 0; y < ht; y++) {
    for (let x = 0; x < wd; x++) f[x] = grid[y * wd + x];
    pass(wd);
    for (let x = 0; x < wd; x++) out[y * wd + x] = Math.sqrt(d[x]);
  }
  return out;
}

export const createLearningScene = (labels: LearningLabels): SceneFactory => {
  return (canvas, ctx) => {
    const paint = createPainter(ctx);
    const { tw, wrap, text, glass, chip, icon, person, revealed } = paint;

    let w = 1;
    let h = 1;
    let dpr = 1;
    let portrait = false;
    let compact = false;
    let shortLand = false;
    let insetBottom = 0;
    let W: World = getWorld(false);
    let fx = 0;
    let fy = 0;
    let S = 1;
    let keys: Array<{ p: number; cam: Cam }> = [];

    // Bildschirmflächen (siehe layout())
    let stage: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
    let cardBox: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
    let lens = { x: 0, y: 0, r: 80 };
    let draftBox: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
    let wordFs = 100;
    let wordCx = 0;
    let wordBase = 0;
    let wordX0 = 0;
    let letterX: number[] = [];
    let wordW = 0;

    // Offscreen-Ebenen und vorgerechnete Daten
    const ink = document.createElement("canvas");
    const inkCtx = ink.getContext("2d");
    // Distanzfeld des Wortes in Viertelauflösung: die Tinte ist "alles innerhalb des Abstands d vom Wort"
    const hole = document.createElement("canvas");
    const holeCtx = hole.getContext("2d");
    let holeData: ImageData | null = null;
    let dist: Float32Array = new Float32Array(1);
    let loW = 1;
    let loH = 1;
    let loK = 0.25;
    let paths: BrainPaths | null = null;
    let foldsFine: Path2D | null = null;
    let foldsMajor: Path2D | null = null;
    let folia: Path2D | null = null;
    let hcShape: Path2D | null = null;
    let farBmp: Array<{ img: HTMLCanvasElement; depth: number; alpha: number }> = [];
    let particles: Array<{ lx: number; ly: number; target: number; delay: number; swirl: number; size: number }> = [];

    // Pro Bild berechnete Knotenpositionen
    const nx = new Float32Array(FRAGMENTS.length);
    const ny = new Float32Array(FRAGMENTS.length);

    // -----------------------------------------------------------------------
    // Layout und Kamera
    // -----------------------------------------------------------------------

    function focusOf(box: Box) {
      return { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
    }

    /** Kamera, die das Weltrechteck r in die Bildschirm-Box legt (Rechteckmitte landet auf der Boxmitte). */
    function fit(r: Rect, box: Box, maxS = 3): Cam {
      const s = Math.min((box.x1 - box.x0) / (r[2] - r[0]), (box.y1 - box.y0) / (r[3] - r[1]), maxS);
      const bc = focusOf(box);
      return { x: (r[0] + r[2]) / 2 - (bc.x - fx) / s, y: (r[1] + r[3]) / 2 - (bc.y - fy) / s, s };
    }

    /** Wie fit, aber die Box wird ausgefüllt statt umschlossen (für den Blick durch die Buchstaben). */
    function cover(r: Rect, box: Box): Cam {
      const s = Math.max((box.x1 - box.x0) / (r[2] - r[0]), (box.y1 - box.y0) / (r[3] - r[1]));
      const bc = focusOf(box);
      return { x: (r[0] + r[2]) / 2 - (bc.x - fx) / s, y: (r[1] + r[3]) / 2 - (bc.y - fy) / s, s };
    }

    function resize(nw: number, nh: number, ndpr: number) {
      w = nw;
      h = nh;
      dpr = ndpr;
      ink.width = Math.round(w * dpr);
      ink.height = Math.round(h * dpr);
      layout();
      buildFar();
    }

    function setInsets(i: { bottom: number }) {
      if (Math.abs(i.bottom - insetBottom) < 0.5) return;
      insetBottom = i.bottom;
      layout();
    }

    function layout() {
      portrait = h > w * 1.05;
      compact = portrait || w < 760;
      shortLand = !portrait && h < 520;
      W = getWorld(portrait);
      if (!paths) {
        paths = makeBrainPaths();
        const folds = makeFolds();
        foldsFine = new Path2D();
        for (const line of folds.fine) {
          line.forEach((q, i) => (i === 0 ? foldsFine?.moveTo(q[0], q[1]) : foldsFine?.lineTo(q[0], q[1])));
        }
        foldsMajor = new Path2D();
        for (const line of folds.major) {
          line.forEach((q, i) => (i === 0 ? foldsMajor?.moveTo(q[0], q[1]) : foldsMajor?.lineTo(q[0], q[1])));
        }
        folia = makeFolia();
        hcShape = makeHippocampusShape();
      }

      const top = shortLand ? 96 : 150;
      const padX = clamp(w * 0.045, 16, 64);
      const beatTop = h - (insetBottom > 0 ? insetBottom : 230);
      if (portrait) {
        const cardH = clamp(h * 0.24, 150, 214);
        cardBox = { x0: padX * 0.8, x1: w - padX * 0.8, y1: beatTop - 6, y0: beatTop - 6 - cardH };
        stage = { x0: w * 0.02, x1: w * 0.98, y0: top, y1: Math.max(top + 150, cardBox.y0 - 4) };
        const lr = Math.min(86, cardH / 2 - 8);
        lens = { x: cardBox.x0 + lr + 2, y: (cardBox.y0 + cardBox.y1) / 2, r: lr };
        draftBox = { x0: lens.x + lr + 10, x1: cardBox.x1, y0: cardBox.y0, y1: cardBox.y1 };
      } else if (shortLand) {
        // Querformat auf dem Handy: links die Szene, rechts die Karten (unten bleibt nur die Überschrift)
        stage = { x0: w * 0.02, x1: w * 0.5, y0: top, y1: Math.max(top + 120, h * 0.8) };
        cardBox = { x0: w * 0.53, x1: w - padX, y0: top, y1: h - 28 };
        const lr = Math.min(58, (cardBox.y1 - cardBox.y0) * 0.3);
        lens = { x: cardBox.x0 + lr + 4, y: cardBox.y0 + lr + 22, r: lr };
        draftBox = { x0: cardBox.x0, x1: cardBox.x1, y0: lens.y + lr + 40, y1: cardBox.y1 };
      } else {
        const stageBottom = Math.max(top + 250, Math.min(h * 0.7, h - 240));
        stage = { x0: w * 0.03, x1: w * 0.97, y0: top, y1: stageBottom };
        const cw = clamp(w * 0.38, 340, 560);
        cardBox = { x0: w - padX - cw, x1: w - padX, y0: stageBottom + 10, y1: h - 44 };
        const lr = clamp(Math.min((stage.y1 - stage.y0) * 0.4, w * 0.095), 72, 128);
        lens = { x: stage.x1 - lr - 22, y: (stage.y0 + stage.y1) / 2 - 6, r: lr };
        draftBox = cardBox;
      }
      const f = focusOf(stage);
      fx = f.x;
      fy = f.y;

      // Wort: so groß, dass es als Fenster in der Seite trägt.
      const sh = stage.y1 - stage.y0;
      ctx.font = `500 100px ${SERIF}`;
      const unitW = ctx.measureText(WORD).width / 100;
      wordFs = Math.min((w * (portrait ? 0.9 : 0.8)) / unitW, sh * 0.52, 280);
      wordCx = w / 2;
      wordBase = (stage.y0 + stage.y1) / 2 + wordFs * 0.28;
      ctx.font = `500 ${wordFs}px ${SERIF}`;
      wordW = ctx.measureText(WORD).width;
      wordX0 = wordCx - wordW / 2;
      letterX = [];
      for (let i = 0; i < WORD.length; i++) letterX.push(wordX0 + ctx.measureText(WORD.slice(0, i)).width);
      buildParticles();
      buildInkField();

      // Querformat: die Region bleibt rechts vom Textblock und links von der Lupe
      const limbicBox: Box = portrait || shortLand ? stage : { x0: w * 0.27, x1: lens.x - lens.r - 18, y0: stage.y0, y1: stage.y1 };
      const wordBoxRect: Box = { x0: wordX0, x1: wordX0 + wordW, y0: wordBase - wordFs * 0.78, y1: wordBase + wordFs * 0.22 };
      const net = W.net;
      // Hochformat: solange keine Karte steht, darf der Haufen die Kartenfläche mitnutzen
      const camWide = fit(net.wideRect, portrait ? { ...stage, y1: cardBox.y1 } : stage);
      const camWideCard = fit(net.wideRect, stage);
      const camTight = fit(net.tightRect, stage);
      const camTightFree = fit(net.tightRect, portrait ? { ...stage, y1: cardBox.y1 } : stage);
      const camBrain = fit(R_BRAIN, stage);
      const camLimbic = fit(R_LIMBIC, limbicBox, 4);
      const camPfc = fit(R_PFC, stage, 3);
      const camPath = fit(R_PATH, stage);
      const camFinal = cover([net.center[0] - 330, net.center[1] - 80, net.center[0] + 330, net.center[1] + 80], wordBoxRect);
      keys = [
        { p: 0, cam: { ...camWide, s: camWide.s * 0.96 } },
        { p: TL.heap[1], cam: camWide },
        { p: TL.say[0][0] + 0.016, cam: camWideCard },
        { p: TL.say[2][1], cam: camTight },
        { p: TL.hub[1], cam: camTightFree },
        { p: TL.pull[0], cam: camTightFree },
        { p: TL.pull[1], cam: camBrain },
        { p: TL.dive[0], cam: camBrain },
        { p: TL.dive[1], cam: camLimbic },
        { p: TL.ltp[1] + 0.006, cam: camLimbic },
        { p: TL.toPfc[1], cam: camPfc },
        { p: TL.rounds[0] + 0.022, cam: camPfc },
        { p: TL.rounds[0] + 0.06, cam: camPath },
        { p: TL.rounds[2] + 0.05, cam: camPath },
        { p: TL.transfer[0] - 0.008, cam: camBrain },
        { p: TL.outro[0], cam: camBrain },
        { p: TL.outro[1], cam: camFinal },
        { p: 1, cam: camFinal },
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

    function screenMode() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // -----------------------------------------------------------------------
    // Ferne Ebene (Tiefe) und Staub
    // -----------------------------------------------------------------------

    const FAR = { x0: -1700, y0: -1200, w: 3400, h: 2300 };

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

    /** Ferne Zellen als weiche, unscharfe Schicht (Tiefenwirkung): einmal pro Resize gerendert. */
    function buildFar() {
      const q = w < 800 ? 0.2 : 0.3;
      const layers = [
        { seed: 11, depth: 0.38, alpha: 0.5, count: 16, tone: COL.dorm },
        { seed: 23, depth: 0.62, alpha: 0.42, count: 12, tone: COL.crimsonDorm },
      ];
      farBmp = layers.map((L) => {
        const rng = mulberry32(L.seed);
        const c = document.createElement("canvas");
        c.width = Math.ceil(FAR.w * q * 2);
        c.height = Math.ceil(FAR.h * q * 2);
        const g = c.getContext("2d");
        if (!g) return { img: c, depth: L.depth, alpha: L.alpha };
        g.setTransform(q * 2, 0, 0, q * 2, -FAR.x0 * q * 2, -FAR.y0 * q * 2);
        for (let i = 0; i < L.count; i++) {
          const x = FAR.x0 + 120 + rng() * (FAR.w - 240);
          const y = FAR.y0 + 100 + rng() * (FAR.h - 200);
          const r = 20 + rng() * 16;
          const n = 4 + Math.floor(rng() * 2);
          const a0 = rng() * TAU;
          g.strokeStyle = rgba(L.tone, 0.7);
          g.lineCap = "round";
          for (let k = 0; k < n; k++) {
            const a = a0 + (k / n) * TAU + (rng() - 0.5) * 0.5;
            let px = x;
            let py = y;
            let ang = a;
            let wd = 5;
            for (let seg = 0; seg < 7; seg++) {
              const len = 46 * (1 - seg * 0.09);
              ang += (rng() - 0.5) * 0.8;
              const qx = px + Math.cos(ang) * len;
              const qy = py + Math.sin(ang) * len;
              g.lineWidth = wd;
              g.beginPath();
              g.moveTo(px, py);
              g.lineTo(qx, qy);
              g.stroke();
              if (rng() < 0.5) {
                const ba = ang + (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.5);
                g.lineWidth = wd * 0.6;
                g.beginPath();
                g.moveTo(qx, qy);
                g.lineTo(qx + Math.cos(ba) * len * 0.7, qy + Math.sin(ba) * len * 0.7);
                g.stroke();
              }
              px = qx;
              py = qy;
              wd *= 0.78;
            }
          }
          const sg = g.createRadialGradient(x, y, 0, x, y, r * 1.8);
          sg.addColorStop(0, rgba(L.tone, 0.95));
          sg.addColorStop(0.5, rgba(L.tone, 0.45));
          sg.addColorStop(1, rgba(L.tone, 0));
          g.fillStyle = sg;
          g.beginPath();
          g.arc(x, y, r * 1.8, 0, TAU);
          g.fill();
        }
        // weichzeichnen: herunter- und wieder hochskalieren
        let cur = scaleCanvas(c, FAR.w * q, FAR.h * q);
        for (let i = 0; i < 2; i++) {
          const small = scaleCanvas(cur, cur.width / 2, cur.height / 2);
          cur = scaleCanvas(small, cur.width, cur.height);
        }
        return { img: cur, depth: L.depth, alpha: L.alpha };
      });
    }

    const dust = (() => {
      const rng = mulberry32(5);
      return Array.from({ length: 90 }, () => ({ x: -1100 + rng() * 2200, y: -820 + rng() * 1500, rp: 1 + rng() * 2.2, a: 0.25 + rng() * 0.5, ph: rng() * TAU }));
    })();

    // -----------------------------------------------------------------------
    // Zeichen-Bausteine
    // -----------------------------------------------------------------------

    function add(fn: () => void) {
      ctx.globalCompositeOperation = "lighter";
      fn();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }

    function flashOf(events: number[], p: number): number {
      let m = 0;
      for (const e of events) {
        const f = smooth(e - 0.004, e + 0.007, p) * (1 - smooth(e + 0.012, e + 0.045, p));
        if (f > m) m = f;
      }
      return m;
    }

    /** Welle entlang der Dendriten: Front (0..1 der Baumlänge) und Stärke des zuletzt gefeuerten Ereignisses. */
    function waveOf(events: number[], p: number) {
      let best = -1;
      for (const e of events) if (e - 0.002 <= p && p - e < 0.055 && e > best) best = e;
      if (best < 0) return null;
      const tau = p - best;
      return { front: Math.max(0, tau) / 0.03, k: 1 - smooth(0.02, 0.055, tau) };
    }

    function drawSoma(c: Cell, act: number, alpha: number, time: number) {
      const soma = c.soma;
      const breathe = 1 + 0.025 * Math.sin(time * 1.5 + c.phase);
      const base = mixRgb(c.dorm, c.hue, act);
      add(() => drawGlow(ctx, 0, 0, soma.r * (3.1 + act * 2.8) * breathe, c.glow, (0.05 + 0.4 * act) * alpha));
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(0, 0, soma.r * 0.15, 0, 0, soma.r * 1.3);
      g.addColorStop(0, rgba(mixRgb(base, COL.nucleus, 0.55), 0.94));
      g.addColorStop(0.72, rgba(base, 0.88));
      g.addColorStop(1, rgba(mixRgb(base, COL.hot, 0.45), 0.94));
      ctx.fillStyle = g;
      ctx.beginPath();
      addSomaPath(ctx, soma);
      ctx.fill();
      ctx.strokeStyle = rgba(mixRgb(base, COL.hot, 0.6), 0.5 + 0.3 * act);
      ctx.lineWidth = Math.max(1.1, 1.1 / S);
      ctx.stroke();
      const n = soma.nucleus;
      ctx.beginPath();
      ctx.ellipse(n.x, n.y, n.rx, n.ry, n.rot, 0, TAU);
      ctx.fillStyle = rgba(COL.nucleus, 0.66);
      ctx.fill();
      ctx.strokeStyle = rgba(mixRgb(base, COL.hot, 0.4), 0.25);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(soma.nucleolus.x, soma.nucleolus.y, soma.nucleolus.r, 0, TAU);
      ctx.fillStyle = rgba(mixRgb(base, COL.hot, 0.5), 0.5 + 0.35 * act);
      ctx.fill();
      ctx.fillStyle = rgba(COL.hot, 0.18 + 0.25 * act);
      ctx.beginPath();
      for (let i = 0; i < soma.granules.length; i += 3) {
        ctx.moveTo(soma.granules[i] + soma.granules[i + 2], soma.granules[i + 1]);
        ctx.arc(soma.granules[i], soma.granules[i + 1], soma.granules[i + 2], 0, TAU);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    interface CellState {
      alpha: number;
      /** Wachstum der Dendriten (0..1). */
      front: number;
      /** Aktivierung: von gedämpft (0) bis leuchtend (1). */
      act: number;
      spine: number;
      width: number;
    }

    /** Dendriten, Dornen und die Welle eines Impulses. Die Zellkörper folgen erst nach den Verbindungen. */
    function drawCellTree(c: Cell, x: number, y: number, st: CellState, p: number) {
      if (st.alpha < 0.01 || st.front < 0.01) return;
      ctx.save();
      ctx.translate(x, y);
      const lit = clamp(st.act);
      const body = mixRgb(c.dorm, c.hue, lit);
      const front = st.front * c.tree.maxDist;
      const minW = Math.max(0.5, 0.75 / S);
      // Dendriten: deckende Mischfarbe, damit sich Gabelungen nicht aufhellen
      fillTreeFast(ctx, c.tree, front, st.width, rgbStr(mixRgb(COL.bgB, body, (0.5 + 0.42 * lit) * st.alpha)), { polyDepth: 1, minWidth: minW });
      // Dornen bleiben bei jedem Zoom kleine Punkte (sonst werden sie im Nahbild zu Blasen)
      const spineScale = clamp(1.0 / S, 0.45, 1.15);
      drawSpines(ctx, c.tree, front, rgba(body, 0.5 * st.alpha), rgba(mixRgb(body, COL.hot, 0.35), 0.9 * st.alpha), 0.95 * st.spine * spineScale);
      // Leuchtschicht über den Dendriten und die Welle eines Impulses
      const wave = waveOf(c.events, p);
      if (lit > 0.05 || wave) {
        ctx.globalCompositeOperation = "lighter";
        if (lit > 0.05) {
          fillTreeFast(ctx, c.tree, front, st.width, rgba(c.hue, 0.1 * lit * st.alpha), { polyDepth: 0, minWidth: minW });
        }
        if (wave) {
          const col = rgba(mixRgb(c.hue, COL.hot, 0.55), 1);
          ctx.fillStyle = col;
          ctx.strokeStyle = col;
          fillTreeLitFast(
            ctx,
            c.tree,
            front,
            st.width * 1.15,
            (d) => {
              const k = d / c.tree.maxDist - wave.front * 1.05;
              return wave.k * Math.exp(-(k * k) / 0.05);
            },
            0.8 * st.alpha,
          );
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    function drawCellBody(c: Cell, x: number, y: number, st: CellState, time: number) {
      if (st.alpha < 0.01 || st.front < 0.01) return;
      ctx.save();
      ctx.translate(x, y);
      drawSoma(c, clamp(st.act), st.alpha, time);
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Zustände der Zellen
    // -----------------------------------------------------------------------

    const brainAlpha = (p: number) => smooth(TL.pull[0], TL.pull[1], p);

    /** Während Emotion und Abruf im Fokus stehen, tritt das Netz in der Rinde zurück (und kehrt im Ergebnis wieder). */
    const netDim = (p: number) => 1 - 0.42 * smooth(TL.dive[0], TL.dive[1], p) * (1 - smooth(TL.rounds[2] + 0.07, TL.transfer[0], p));

    /** Gedächtnisspur zwischen Hippocampus und Cortex: baut sich auf, zerfällt, jeder Abruf frischt sie auf. */
    const RETAIN_TAU = [0.045, 0.1, 0.2, 0.9];
    const RETAIN_LEVEL = [0.72, 0.72, 0.86, 1];
    function trace(p: number): number {
      const build = smooth(TL.packet[0], TL.ltp[1], p);
      if (p < TL.ltp[1]) return 0.72 * build;
      let t0 = TL.ltp[1];
      let lvl = RETAIN_LEVEL[0];
      for (let k = 0; k < 3; k++) {
        const tk = TL.rounds[k] + 0.035;
        if (p < tk) return lvl * Math.exp(-(p - t0) / RETAIN_TAU[k]);
        const before = lvl * Math.exp(-(tk - t0) / RETAIN_TAU[k]);
        const next = RETAIN_LEVEL[k + 1];
        if (p < tk + 0.012) return lerp(before, next, smooth(tk, tk + 0.012, p));
        lvl = next;
        t0 = tk + 0.012;
      }
      return lvl * Math.exp(-(p - t0) / RETAIN_TAU[3]);
    }

    function nodeState(c: Cell, p: number): CellState {
      const alpha = smooth(c.arrive - 0.014, c.arrive + 0.012, p) * netDim(p);
      const grow = smoother(c.arrive - 0.012, c.arrive + 0.04, p);
      // Zugehörigkeit: ab der ersten Verbindung, an der die Zelle hängt, wächst sie weiter und leuchtet
      let first = 1;
      for (const l of W.links) if ((l.a === c || l.b === c) && (l.kind === "net" || l.kind === "spoke") && l.g0 < first) first = l.g0;
      const joined = smooth(first, first + 0.04, p);
      const ripe = smooth(TL.ripe[0], TL.ripe[1], p);
      const flash = flashOf(c.events, p);
      const act = Math.max(0.08 * alpha, Math.max(0.5 * joined, 0.42 * joined + 0.58 * ripe) * alpha, flash * 0.9);
      return { alpha, front: grow * (0.42 + 0.58 * Math.max(joined, ripe)), act, spine: 1, width: 1 };
    }

    function regionState(c: Cell, p: number): CellState {
      const a = brainAlpha(p);
      const flash = flashOf(c.events, p);
      const tr = trace(p);
      let act = 0.12;
      let spine = 1;
      let width = 1;
      if (c.role === "hc") {
        act = 0.2 + 0.5 * smooth(TL.packet[0] + 0.01, TL.packet[1], p) + 0.25 * tr;
        spine = 1 + 0.5 * smooth(TL.ltp[0], TL.ltp[1], p);
        width = 1 + 0.3 * smooth(TL.ltp[0], TL.ltp[1], p);
      } else if (c.role === "amy") {
        act = 0.16 + 0.84 * smooth(TL.amyFire - 0.012, TL.amyFire + 0.02, p) * (1 - 0.55 * smooth(TL.toPfc[0], TL.rounds[0], p));
      } else if (c.role === "pfc") {
        act = 0.16 + 0.8 * smooth(TL.rounds[0] - 0.02, TL.rounds[0] + 0.015, p);
        width = 1 + 0.25 * smooth(TL.rounds[0], TL.rounds[2] + 0.04, p);
      } else if (c.role === "relay") {
        act = 0.2 + 0.4 * smooth(TL.rounds[0] - 0.02, TL.rounds[0] + 0.015, p);
      }
      return { alpha: a, front: smoother(TL.pull[0], TL.pull[1] + 0.02, p) * 0.5 + 0.5 * smooth(TL.pull[0], TL.pull[1], p), act: Math.max(act, flash * 0.95), spine, width };
    }

    function contextState(c: Cell, p: number): CellState {
      const a = smooth(TL.transfer[0] - 0.012, TL.transfer[0] + 0.018, p);
      const flash = flashOf(c.events, p);
      return { alpha: a, front: smoother(TL.transfer[0] - 0.012, TL.transfer[0] + 0.05, p), act: Math.max(0.35 * a, flash), spine: 1, width: 1 };
    }

    function hubState(c: Cell, p: number): CellState {
      const a = smooth(TL.hub[0] - 0.004, TL.hub[0] + 0.02, p) * netDim(p);
      const flash = flashOf(c.events, p);
      return { alpha: a, front: smoother(TL.hub[0] - 0.004, TL.hub[0] + 0.045, p), act: Math.max(0.78 * a, flash), spine: 1, width: 1.1 };
    }

    // -----------------------------------------------------------------------
    // Positionen der Bruchstücke
    // -----------------------------------------------------------------------

    function updateNodes(p: number, time: number) {
      const e = smoother(TL.fuse[0], TL.fuse[1], p);
      const net = W.net;
      for (let i = 0; i < W.nodes.length; i++) {
        const c = W.nodes[i];
        const sc = net.scatter[i];
        const fin = net.final[i];
        const wob = 1 - e * 0.85;
        nx[i] = net.center[0] + lerp(sc[0], fin[0], e) + Math.sin(time * 0.55 + c.phase) * 5 * wob;
        ny[i] = net.center[1] + lerp(sc[1], fin[1], e) + Math.cos(time * 0.47 + c.phase * 1.3) * 4 * wob;
      }
    }

    function posOf(c: Cell): Pt {
      if (c.role === "node") return [nx[c.index], ny[c.index]];
      return [c.x, c.y];
    }

    // -----------------------------------------------------------------------
    // Verbindungen
    // -----------------------------------------------------------------------

    function growthOf(l: Link, p: number): number {
      if (l.kind === "gap") {
        // Versuch beim Erwachsenen: wächst bis zur Hälfte und fällt zurück; beim Professor schließt sie sich.
        const attempt = 0.46 * smooth(TL.gapTry[0], TL.gapTry[0] + 0.012, p) * (1 - smooth(TL.gapTry[0] + 0.014, TL.gapTry[1], p));
        return Math.max(attempt, smoother(l.g0, l.g1, p));
      }
      return smoother(l.g0, l.g1, p);
    }

    function reinforce(l: Link, p: number): number {
      let s = 0;
      for (const t of l.fwd) s += 0.34 * smooth(t + l.dur * 0.5, t + l.dur * 1.2, p);
      for (const t of l.rev) s += 0.34 * smooth(t + l.dur * 0.5, t + l.dur * 1.2, p);
      return clamp(s);
    }

    function tintOf(l: Link): RGB {
      switch (l.kind) {
        case "emotion":
          return COL.crimson;
        case "path":
          return COL.ice;
        case "local":
          return l.a.hue;
        case "context":
          return COL.mint;
        default:
          return COL.gold;
      }
    }

    function strokeBr(br: Branch, frac: number, width: number, style: string | CanvasGradient) {
      ctx.strokeStyle = style;
      ctx.lineWidth = Math.max(width, 0.9 / S);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      strokeSlice(ctx, br, 0, br.len * frac);
    }

    function updateLinks(p: number, time: number) {
      for (const l of W.links) {
        if (!l.live) continue;
        if (growthOf(l, p) <= 0.001) continue;
        const a = posOf(l.a);
        const b = posOf(l.b);
        setFiber(l.br, a[0], a[1], b[0], b[1], l.bulge, l.phase + time * 0.15);
      }
    }

    function bouton(br: Branch, frac: number, col: RGB, alpha: number) {
      if (frac < 0.985 || alpha < 0.02) return;
      const e = pointAt(br, br.len);
      add(() => drawGlow(ctx, e.x, e.y, 9, col, 0.5 * alpha));
      ctx.beginPath();
      ctx.arc(e.x, e.y, 2.8, 0, TAU);
      ctx.fillStyle = rgba(mixRgb(col, COL.hot, 0.4), 0.95 * alpha);
      ctx.fill();
    }

    /** Myelin: Kette heller Kapseln mit Einschnürungen (Ranvier-Schnürringe). */
    function myelin(br: Branch, k: number, col: RGB, alpha: number) {
      if (k < 0.05) return;
      const seg = 34;
      const gap = 8;
      const count = Math.max(1, Math.floor((br.len - 30) / (seg + gap)));
      for (let i = 0; i < count; i++) {
        const m = clamp(k * (count + 1.4) - i);
        if (m <= 0.02) continue;
        const s0 = 16 + i * (seg + gap);
        const s1 = s0 + seg;
        if (s1 > br.len - 10) continue;
        const wd = 3.2 + 7 * m;
        ctx.lineCap = "round";
        ctx.strokeStyle = rgba(mixRgb(COL.bgB, col, 0.55), 0.9 * alpha);
        ctx.lineWidth = wd + 1.6;
        strokeSlice(ctx, br, s0, s1);
        ctx.strokeStyle = rgba(mixRgb(col, COL.hot, 0.5), 0.9 * alpha * (0.4 + 0.6 * m));
        ctx.lineWidth = Math.max(0.5, wd * 0.62);
        strokeSlice(ctx, br, s0 + 1.5, s1 - 1.5);
      }
    }

    /** Zopf aus zwei Strängen: Wissen (Gold) und Emotion (Karmin) verflochten. */
    function braid(br: Branch, frac: number, amp: number, time: number, alpha: number) {
      const len = br.len * frac;
      if (len < 10) return;
      const n = Math.max(10, Math.floor(len / 4));
      const turns = Math.max(2, br.len / 38);
      for (let strand = 0; strand < 2; strand++) {
        ctx.beginPath();
        for (let k = 0; k <= n; k++) {
          const s = (len * k) / n;
          const at = pointAt(br, s);
          const env = Math.sin((Math.PI * s) / br.len);
          const off = amp * env * Math.sin((s / br.len) * turns * TAU + time * 0.8 + strand * Math.PI);
          const x = at.x + Math.cos(at.angle + Math.PI / 2) * off;
          const y = at.y + Math.sin(at.angle + Math.PI / 2) * off;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const col = strand === 0 ? COL.gold : COL.crimson;
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = rgba(col, 0.2 * alpha);
        ctx.lineWidth = Math.max(5, 7 / S);
        ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = rgba(mixRgb(col, COL.hot, 0.2), 0.95 * alpha);
        ctx.lineWidth = Math.max(1.6, 1.9 / S);
        ctx.stroke();
      }
    }

    function drawLink(l: Link, p: number, time: number, view: (x0: number, y0: number, x1: number, y1: number) => boolean) {
      const gl = growthOf(l, p);
      if (gl <= 0.002) return;
      const br = l.br;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (let i = 0; i < br.xs.length; i += 4) {
        x0 = Math.min(x0, br.xs[i]);
        y0 = Math.min(y0, br.ys[i]);
        x1 = Math.max(x1, br.xs[i]);
        y1 = Math.max(y1, br.ys[i]);
      }
      if (!view(x0 - 30, y0 - 30, x1 + 30, y1 + 30)) return;
      const st = reinforce(l, p);
      const tr = trace(p);
      const ripe = smooth(TL.ripe[0], TL.ripe[1], p);
      const a = l.kind === "context" ? smooth(TL.transfer[0] - 0.01, TL.transfer[0] + 0.02, p) : 1;
      ctx.globalAlpha = a;
      switch (l.kind) {
        case "net":
        case "spoke":
        case "gap": {
          const dashed = l.kind === "gap" && p < TL.gapClose[0];
          if (dashed) ctx.setLineDash([5 / S + 3, 6 / S + 3]);
          const core = mixRgb(COL.gold, COL.hot, 0.25 * ripe + 0.5 * st);
          add(() => strokeBr(br, gl, 5 + 9 * st + 4 * ripe, rgba(COL.gold, 0.08 + 0.16 * st + 0.06 * ripe)));
          strokeBr(br, gl, l.w * (1 + 0.5 * st), rgba(core, (dashed ? 0.7 : 0.55) + 0.35 * st + 0.15 * ripe));
          ctx.setLineDash([]);
          bouton(br, gl, COL.gold, 0.9);
          break;
        }
        case "context": {
          add(() => strokeBr(br, gl, 5 + 9 * st, rgba(COL.mint, 0.1 + 0.16 * st)));
          strokeBr(br, gl, l.w * (1 + 0.5 * st), rgba(mixRgb(COL.mint, COL.hot, 0.3 * st), 0.62 + 0.3 * st));
          bouton(br, gl, COL.mint, 0.9);
          break;
        }
        case "knowledge": {
          const k = 0.35 + 0.65 * tr;
          add(() => strokeBr(br, gl, 3 + 7 * k * st + 3 * tr, rgba(COL.gold, 0.08 + 0.14 * k)));
          strokeBr(br, gl, l.w * (1 + 0.9 * tr), rgba(mixRgb(COL.gold, COL.hot, 0.3 * tr), 0.45 + 0.45 * k));
          bouton(br, gl, COL.gold, 0.9);
          break;
        }
        case "emotion": {
          if (l === W.bond) {
            const bk = smoother(TL.bond[0], TL.bond[1], p);
            // dünner Vorläufer, daraus wird der Zopf
            add(() => strokeBr(br, gl, 5 + 10 * st, rgba(COL.crimson, 0.1 + 0.16 * st)));
            strokeBr(br, gl, l.w * (1 - 0.35 * bk), rgba(mixRgb(COL.crimson, COL.hot, 0.2), 0.8 * (1 - 0.7 * bk)));
            braid(br, gl, (3 + 3.2 * bk) * (1 + 0.4 / S), time, bk);
            bouton(br, gl, COL.crimson, 0.9);
          } else {
            add(() => strokeBr(br, gl, 4 + 9 * st, rgba(COL.crimson, 0.08 + 0.16 * st)));
            strokeBr(br, gl, l.w * (1 + 0.4 * st), rgba(mixRgb(COL.crimson, COL.crimsonHi, 0.3 * st), 0.7));
            bouton(br, gl, COL.crimson, 0.9);
          }
          break;
        }
        case "path": {
          const m = smooth(TL.rounds[0] + 0.03, TL.rounds[2] + 0.05, p);
          const k = 0.3 + 0.7 * tr;
          const ga = pointAt(br, 0);
          const gb = pointAt(br, br.len);
          const grad = ctx.createLinearGradient(ga.x, ga.y, gb.x, gb.y);
          grad.addColorStop(0, rgba(mixRgb(COL.gold, COL.hot, 0.2), 0.45 + 0.5 * k));
          grad.addColorStop(1, rgba(mixRgb(COL.ice, COL.iceHi, 0.2), 0.45 + 0.5 * k));
          add(() => strokeBr(br, gl, 4 + 14 * k * (0.4 + st) + 8 * m, rgba(COL.ice, 0.07 + 0.2 * k)));
          strokeBr(br, gl, l.w * (1 + 1.1 * tr + 1.6 * m), grad);
          bouton(br, gl, COL.ice, 0.9);
          if (gl > 0.98) myelin(br, m, COL.ice, 1);
          break;
        }
        case "local": {
          const h = l.a.hue;
          add(() => strokeBr(br, gl, 4 + 8 * st, rgba(h, 0.07 + 0.14 * st)));
          strokeBr(br, gl, l.w * (1 + 0.4 * st), rgba(mixRgb(h, COL.hot, 0.2 * st), 0.5 + 0.3 * st));
          bouton(br, gl, h, 0.8);
          break;
        }
      }
      ctx.globalAlpha = 1;
    }

    function drawPulses(l: Link, p: number) {
      const br = l.br;
      if (br.len < 4) return;
      const tail = Math.min(70, br.len * 0.35);
      const tint = tintOf(l);
      const core = mixRgb(tint, COL.hot, 0.65);
      const widthK = l.kind === "path" || l.kind === "knowledge" ? 1.25 : 1;
      const one = (t: number, dir: 1 | -1) => {
        const u = (p - t) / l.dur;
        if (u <= 0 || u >= 1.08) return;
        const s = dir === 1 ? u * (br.len + tail * 0.4) : br.len - u * (br.len + tail * 0.4);
        const g = growthOf(l, p);
        if (g < 0.97 && s > br.len * g) return;
        const wd = (l.kind === "emotion" ? 3.1 : 2.6) * widthK;
        drawComet(ctx, br, s, tail, Math.max(wd, 2.2 / S), core, tint, 0.96, dir);
        if (s >= 0 && s <= br.len) {
          const at = pointAt(br, s);
          add(() => drawGlow(ctx, at.x, at.y, 20 + 8 / S, tint, 0.6));
          ctx.beginPath();
          ctx.arc(at.x, at.y, Math.max(2.2, 2.6 / S), 0, TAU);
          ctx.fillStyle = rgba(COL.hot, 1);
          ctx.fill();
        }
      };
      for (const t of l.fwd) one(t, 1);
      for (const t of l.rev) one(t, -1);
    }

    // -----------------------------------------------------------------------
    // Gehirn
    // -----------------------------------------------------------------------

    function regionGlow(x: number, y: number, rx: number, ry: number, col: RGB, a: number) {
      if (a < 0.01) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, rgba(col, a));
      g.addColorStop(0.55, rgba(col, a * 0.4));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawBrain(p: number, a: number) {
      if (a < 0.01 || !paths || !foldsFine || !foldsMajor || !folia || !hcShape) return;
      const hcs = hcShape;
      ctx.save();
      ctx.globalAlpha = a;
      // Aura
      add(() => {
        ctx.globalAlpha = a;
        drawGlow(ctx, 0, -20, 1000, mixRgb(COL.plum, COL.crimsonDorm, 0.5), 0.22);
      });
      ctx.globalAlpha = a;
      // Kleinhirn (mit Blättchen) und Hirnstamm hinter der Hemisphäre
      const cg = ctx.createLinearGradient(330, 100, 620, 420);
      cg.addColorStop(0, "rgba(66,40,62,0.9)");
      cg.addColorStop(1, "rgba(28,15,32,0.92)");
      ctx.fillStyle = cg;
      ctx.fill(paths.cerebellum);
      ctx.fill(paths.stem);
      ctx.save();
      ctx.clip(paths.cerebellum);
      ctx.strokeStyle = "rgba(255,210,176,0.2)";
      ctx.lineWidth = Math.max(1, 1.3 / S);
      ctx.stroke(folia);
      ctx.restore();
      ctx.lineWidth = Math.max(1.4, 1.6 / S);
      ctx.strokeStyle = "rgba(255,204,168,0.34)";
      ctx.stroke(paths.cerebellum);
      ctx.stroke(paths.stem);
      // Hemisphäre
      const bg = ctx.createLinearGradient(-660, -560, 620, 420);
      bg.addColorStop(0, "rgba(92,58,80,0.8)");
      bg.addColorStop(0.55, "rgba(46,26,48,0.84)");
      bg.addColorStop(1, "rgba(26,14,30,0.9)");
      ctx.fillStyle = bg;
      ctx.fill(paths.cerebrum);
      ctx.save();
      ctx.clip(paths.cerebrum);
      // Furchen
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(255,218,184,0.24)";
      ctx.lineWidth = Math.max(1.2, 1.5 / S);
      ctx.stroke(foldsFine);
      ctx.strokeStyle = "rgba(255,218,184,0.42)";
      ctx.lineWidth = Math.max(2.2, 2.8 / S);
      ctx.stroke(foldsMajor);
      // Innenleuchten entlang des Rands
      ctx.strokeStyle = "rgba(255,170,130,0.07)";
      ctx.lineWidth = 54;
      ctx.stroke(paths.cerebrum);
      ctx.lineWidth = 24;
      ctx.stroke(paths.cerebrum);
      ctx.restore();
      // Rand mit Lichtkante
      const rim = ctx.createLinearGradient(-700, -560, 600, 420);
      rim.addColorStop(0, "rgba(255,230,196,0.9)");
      rim.addColorStop(0.5, "rgba(255,176,146,0.45)");
      rim.addColorStop(1, "rgba(255,124,124,0.2)");
      ctx.strokeStyle = rim;
      ctx.lineWidth = Math.max(2, 2.8 / S);
      ctx.stroke(paths.cerebrum);
      ctx.restore();

      // Areale: weiche Farbflächen, die mit der Aktivität aufleuchten
      const tr = trace(p);
      const hcA = 0.1 + 0.35 * smooth(TL.packet[0], TL.packet[1], p) + 0.2 * tr;
      const amyA = 0.08 + 0.5 * smooth(TL.amyFire - 0.012, TL.amyFire + 0.02, p) * (1 - 0.6 * smooth(TL.toPfc[0], TL.rounds[0], p));
      const pfcA = 0.08 + 0.4 * smooth(TL.rounds[0] - 0.02, TL.rounds[0] + 0.02, p);
      add(() => {
        regionGlow(PFC.x, PFC.y, PFC.rx * 1.05, PFC.ry * 1.05, COL.ice, pfcA * a * 0.55);
        regionGlow(AMYGDALA.x, AMYGDALA.y, AMYGDALA.r * 2.1, AMYGDALA.r * 1.7, COL.crimson, amyA * a * 0.75);
        ctx.globalAlpha = a;
        ctx.fillStyle = rgba(COL.amber, 0.05 + 0.11 * hcA);
        ctx.fill(hcs);
      });
      ctx.globalAlpha = a;
      ctx.lineWidth = Math.max(1, 1.3 / S);
      ctx.strokeStyle = rgba(mixRgb(COL.amber, COL.hot, 0.2), 0.3 + 0.35 * hcA);
      ctx.setLineDash([6 / S + 2, 4 / S + 2]);
      ctx.stroke(hcShape);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // -----------------------------------------------------------------------
    // Wort, Partikel, Tinte
    // -----------------------------------------------------------------------

    function buildParticles() {
      // Das Wort wird in einer Offscreen-Ebene gezeichnet und abgetastet: aus jedem Punkt wird
      // später ein Partikel, das in ein Bruchstück fließt.
      const pad = 16;
      const cw = Math.ceil(wordW + pad * 2);
      const chh = Math.ceil(wordFs * 1.3);
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = chh;
      const g = c.getContext("2d", { willReadFrequently: true });
      particles = [];
      if (!g) return;
      g.font = `500 ${wordFs}px ${SERIF}`;
      g.textBaseline = "alphabetic";
      g.fillStyle = "#fff";
      const base = wordFs * 1.0;
      g.fillText(WORD, pad, base);
      const data = g.getImageData(0, 0, cw, chh).data;
      const rng = mulberry32(8);
      const splitX = letterX[WORD_SPLIT] - wordX0;
      const total = compact ? 520 : 820;
      let guard = 0;
      while (particles.length < total && guard++ < total * 40) {
        const px = Math.floor(rng() * cw);
        const py = Math.floor(rng() * chh);
        if (data[(py * cw + px) * 4 + 3] < 140) continue;
        const lx = px - pad;
        const ly = py - base;
        const left = lx < splitX;
        // "the people" (0) und "power" (3) bekommen je ein Drittel, der Rest verteilt sich
        const r = rng();
        const target = r < 0.34 ? (left ? 0 : 3) : 1 + Math.floor(rng() * (FRAGMENTS.length - 1));
        const rank = W.nodes[target].arrive;
        particles.push({
          lx,
          ly,
          target,
          delay: clamp((rank - TL.flow[0]) / (TL.flow[1] - TL.flow[0]) - 0.45 - rng() * 0.12, 0, 0.6),
          swirl: (rng() - 0.5) * 1.6,
          size: 0.8 + rng() * 1.4,
        });
      }
    }

    function drawWordLetters(p: number, time: number) {
      const lit = smoother(0.004, TL.ink[1] + 0.01, p);
      const split = smoother(TL.split[0], TL.split[1], p);
      ctx.font = `500 ${wordFs}px ${SERIF}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      const g = ctx.createLinearGradient(0, wordBase - wordFs * 0.78, 0, wordBase + wordFs * 0.1);
      g.addColorStop(0, rgbStr(mixRgb(hexToRgb("#4A2B3F"), COL.hot, lit)));
      g.addColorStop(0.55, rgbStr(mixRgb(hexToRgb("#2A1628"), COL.gold, lit)));
      g.addColorStop(1, rgbStr(mixRgb(hexToRgb("#1A0C1A"), COL.amber, lit)));
      const n = WORD.length;
      for (let i = 0; i < n; i++) {
        const left = i < WORD_SPLIT;
        const gone = smooth(TL.flow[0] + (i / n) * 0.55 * (TL.flow[1] - TL.flow[0]), TL.flow[0] + (i / n) * 0.55 * (TL.flow[1] - TL.flow[0]) + 0.026, p);
        const alpha = 1 - gone;
        if (alpha < 0.01) continue;
        const dx = (left ? -1 : 1) * split * wordFs * 0.2;
        const dy = Math.sin(time * 0.9 + i) * 1.2 * split + gone * -wordFs * 0.08;
        ctx.globalAlpha = alpha;
        ctx.shadowColor = rgba(COL.gold, 0.6 * lit);
        ctx.shadowBlur = wordFs * 0.2 * lit * dpr;
        ctx.fillStyle = g;
        ctx.fillText(WORD[i], letterX[i] + dx, wordBase + dy);
        ctx.shadowBlur = 0;
        ctx.shadowColor = "transparent";
        if (p < TL.ink[1]) {
          // feine goldene Kante: hält die Buchstaben auf dem hellen Papier lesbar
          ctx.lineWidth = Math.max(1, wordFs * 0.006);
          ctx.strokeStyle = rgba(COL.gold, 0.55 * (1 - lit * 0.5));
          ctx.strokeText(WORD[i], letterX[i] + dx, wordBase + dy);
        }
      }
      ctx.globalAlpha = 1;

      // Herkunft des Wortes: zwei Hälften, zwei Bedeutungen
      const eA = smooth(TL.hold[0] + 0.012, TL.hold[0] + 0.04, p) * (1 - smooth(TL.split[0] + 0.01, TL.split[1] + 0.012, p));
      if (eA > 0.01) {
        ctx.globalAlpha = eA;
        const parts: Array<[number, number, (typeof WORD_PARTS)[number]]> = [
          [letterX[0], letterX[WORD_SPLIT] - wordFs * 0.02, WORD_PARTS[0]],
          [letterX[WORD_SPLIT] + wordFs * 0.02, wordX0 + wordW, WORD_PARTS[1]],
        ];
        for (const [x0, x1, part] of parts) {
          const y = wordBase + wordFs * 0.16;
          ctx.strokeStyle = rgba(COL.gold, 0.6);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(x0, y + 7);
          ctx.lineTo(x1, y + 7);
          ctx.lineTo(x1, y);
          ctx.stroke();
          const cx = (x0 + x1) / 2;
          text(part.greek, cx, y + 26, `italic 500 ${compact ? 15 : 19}px ${SERIF}`, CREAM_HI, "center", { halo: INK_HALO });
          text(part.gloss, cx, y + (compact ? 44 : 50), `500 ${compact ? 9.5 : 11}px ${MONO}`, rgba(COL.gold, 0.85), "center", { spacing: "1.2px", halo: INK_HALO });
        }
        ctx.globalAlpha = 1;
      }
    }

    function drawParticles(p: number, cam: Cam) {
      const f = clamp((p - TL.flow[0]) / (TL.flow[1] - TL.flow[0]));
      if (f <= 0 || f >= 1.02) return;
      const split = smoother(TL.split[0], TL.split[1], p);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const bursts: Array<{ x: number; y: number; a: number }> = [];
      const buckets: Path2D[] = [new Path2D(), new Path2D(), new Path2D()];
      const splitX = letterX[WORD_SPLIT] - wordX0;
      for (const q of particles) {
        const u = smoother(q.delay, q.delay + 0.42, f);
        if (u <= 0.003 || u >= 0.999) continue;
        const left = q.lx < splitX;
        const ox = wordX0 + q.lx + (left ? -1 : 1) * split * wordFs * 0.2;
        const oy = wordBase + q.ly;
        const tp = toScreen(cam, nx[q.target], ny[q.target]);
        const dx = tp.x - ox;
        const dy = tp.y - oy;
        const d = Math.hypot(dx, dy) || 1;
        const cx = (ox + tp.x) / 2 - (dy / d) * q.swirl * d * 0.3;
        const cy = (oy + tp.y) / 2 + (dx / d) * q.swirl * d * 0.3 - 30;
        const at = (t: number): [number, number] => {
          const m = 1 - t;
          return [m * m * ox + 2 * m * t * cx + t * t * tp.x, m * m * oy + 2 * m * t * cy + t * t * tp.y];
        };
        const [x, y] = at(u);
        const [px, py] = at(Math.max(0, u - 0.045));
        const a = Math.sin(Math.PI * u);
        const b = buckets[a < 0.4 ? 0 : a < 0.8 ? 1 : 2];
        b.moveTo(px, py);
        b.lineTo(x, y);
        if (q.size > 1.9 && bursts.length < 36) bursts.push({ x, y, a });
      }
      const widths = [0.9, 1.1, 1.4];
      const alphas = [0.22, 0.45, 0.8];
      buckets.forEach((b, i) => {
        ctx.strokeStyle = rgba(i === 2 ? mixRgb(COL.gold, COL.hot, 0.4) : COL.gold, alphas[i]);
        ctx.lineWidth = widths[i];
        ctx.stroke(b);
      });
      for (const b of bursts) drawGlow(ctx, b.x, b.y, 10, COL.gold, 0.45 * b.a);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }

    /** Ping-Ring, wenn ein Bruchstück "ankommt". */
    function drawArrivalPings(p: number) {
      for (const c of W.nodes) {
        const u = (p - c.arrive) / 0.03;
        if (u <= 0 || u >= 1) continue;
        add(() => drawGlow(ctx, nx[c.index], ny[c.index], c.r * 4.2, COL.gold, 0.5 * Math.sin(Math.PI * u)));
        ctx.strokeStyle = rgba(COL.gold, 0.6 * (1 - u));
        ctx.lineWidth = 2.2 * (1 - u) + 0.6;
        ctx.beginPath();
        ctx.arc(nx[c.index], ny[c.index], c.r * (1.4 + 3.4 * u), 0, TAU);
        ctx.stroke();
      }
    }

    /** Lose Zellen tasten aufeinander zu und finden nichts (nur im Haufen sichtbar). */
    function drawGhosts(p: number, time: number, view: (x0: number, y0: number, x1: number, y1: number) => boolean) {
      const vis = smooth(TL.flow[1] - 0.012, TL.heap[0] + 0.01, p) * (1 - smooth(TL.say[0][0] + 0.02, TL.say[1][0], p));
      if (vis < 0.01) return;
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1, 1.2 / S);
      for (let i = 0; i < W.nodes.length; i++) {
        const a = W.nodes[i];
        // die zwei nächsten Nachbarn
        let n1 = -1;
        let n2 = -1;
        let d1 = Infinity;
        let d2 = Infinity;
        for (let j = 0; j < W.nodes.length; j++) {
          if (j === i) continue;
          const d = Math.hypot(nx[j] - nx[i], ny[j] - ny[i]);
          if (d < d1) {
            d2 = d1;
            n2 = n1;
            d1 = d;
            n1 = j;
          } else if (d < d2) {
            d2 = d;
            n2 = j;
          }
        }
        for (const [j, d, k] of [
          [n1, d1, 0],
          [n2, d2, 1],
        ] as Array<[number, number, number]>) {
          if (j < 0 || !view(nx[i] - 40, ny[i] - 40, nx[i] + 40, ny[i] + 40)) continue;
          const ux = (nx[j] - nx[i]) / d;
          const uy = (ny[j] - ny[i]) / d;
          const flick = 0.55 + 0.45 * Math.sin(time * 1.3 + i * 2.1 + k * 1.7);
          const stub = d * (0.2 + 0.06 * Math.sin(time * 0.9 + i + k));
          const sx = nx[i] + ux * (a.r + 16);
          const sy = ny[i] + uy * (a.r + 16);
          ctx.setLineDash([3, 5]);
          ctx.lineDashOffset = -time * 6;
          ctx.strokeStyle = rgba(COL.dorm, 0.55 * vis * flick);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + ux * stub, sy + uy * stub);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
          add(() => drawGlow(ctx, sx + ux * stub, sy + uy * stub, 8, COL.gold, 0.4 * vis * flick));
        }
      }
    }

    // -----------------------------------------------------------------------
    // Beschriftungen in der Welt
    // -----------------------------------------------------------------------

    function drawNodeLabels(p: number, cam: Cam) {
      const zoomVis = smooth(0.42, 0.62, cam.s) * (1 - smooth(TL.pull[0], TL.pull[0] + 0.03, p));
      if (zoomVis < 0.01) return;
      const e = smoother(TL.fuse[0], TL.fuse[1], p);
      const font = `italic 500 ${compact ? 12 : 14.5}px ${SERIF}`;
      for (const c of W.nodes) {
        const st = nodeState(c, p);
        const la = smooth(c.arrive + 0.004, c.arrive + 0.03, p) * zoomVis;
        if (la < 0.01) continue;
        const f = FRAGMENTS[c.index];
        const ps = toScreen(cam, nx[c.index], ny[c.index]);
        const u = compact ? 5.2 : 6.4;
        const width = tw(f.word, font) + u * 2 + 7;
        // Beschriftung unter dem Zellkörper; nach außen liegende Zellen schieben sie nach außen
        const out = e > 0.5 && f.ring === "outer" ? (f.angle > 180 ? -1 : 1) : 1;
        const ty = ps.y + (out > 0 ? 1 : -1) * (c.r * cam.s + (compact ? 14 : 17));
        const x0 = ps.x - width / 2;
        ctx.globalAlpha = la;
        icon(f.icon, x0 + u, ty, u, rgba(mixRgb(COL.dorm, COL.gold, st.act), 0.95), 1);
        text(f.word, x0 + u * 2 + 7, ty, font, rgba(mixRgb(COL.cream, COL.hot, st.act), 0.96), "left", { halo: INK_HALO });
        ctx.globalAlpha = 1;
      }
      // Kern: der Begriff kehrt zurück
      const hs = hubState(W.hub, p);
      if (hs.alpha > 0.02) {
        const ps = toScreen(cam, W.hub.x, W.hub.y);
        ctx.globalAlpha = hs.alpha * zoomVis;
        text(WORD, ps.x, ps.y + W.hub.r * cam.s + (compact ? 15 : 20), `italic 500 ${compact ? 15 : 19}px ${SERIF}`, rgba(COL.hot, 1), "center", { halo: INK_HALO, haloWidth: 5 });
        ctx.globalAlpha = 1;
      }
    }

    function drawGapMarker(p: number, cam: Cam, time: number) {
      const a = smooth(TL.gapTry[0], TL.gapTry[0] + 0.012, p);
      const open = a * (1 - smooth(TL.gapClose[0], TL.gapClose[1] + 0.01, p));
      const done = smooth(TL.gapClose[1], TL.gapClose[1] + 0.014, p) * (1 - smooth(TL.ripe[1], TL.ripe[1] + 0.03, p));
      const zoomVis = smooth(0.42, 0.62, cam.s);
      const l = W.gap;
      const m = pointAt(l.br, l.br.len * 0.5);
      const ps = toScreen(cam, m.x, m.y);
      if (open > 0.01 && zoomVis > 0.01) {
        ctx.globalAlpha = open * zoomVis;
        const r = compact ? 9 : 11;
        const bounce = 1 + 0.08 * Math.sin(time * 4);
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, r * bounce, 0, TAU);
        ctx.fillStyle = "rgba(255,196,110,0.96)";
        ctx.fill();
        text("?", ps.x, ps.y + 0.5, `700 ${compact ? 13 : 15}px ${SERIF}`, "#2A1220", "center");
        text(labels.gap.toUpperCase(), ps.x + r + 8, ps.y, `600 ${compact ? 9 : 10}px ${MONO}`, rgba(COL.gold, 1), "left", { spacing: "1.3px", halo: INK_HALO });
        ctx.globalAlpha = 1;
      }
      if (done > 0.01 && zoomVis > 0.01) {
        ctx.globalAlpha = done * zoomVis;
        const r = compact ? 9 : 11;
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, r, 0, TAU);
        ctx.fillStyle = rgba(COL.mint, 0.96);
        ctx.fill();
        ctx.strokeStyle = "#0E2A22";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(ps.x - r * 0.42, ps.y + 0.5);
        ctx.lineTo(ps.x - r * 0.1, ps.y + r * 0.36);
        ctx.lineTo(ps.x + r * 0.46, ps.y - r * 0.34);
        ctx.stroke();
        text(labels.gapClosed.toUpperCase(), ps.x + r + 8, ps.y, `600 ${compact ? 9 : 10}px ${MONO}`, rgba(COL.mint, 1), "left", { spacing: "1.3px", halo: INK_HALO });
        ctx.globalAlpha = 1;
      }
    }

    /** Beschriftung eines Areals: Linie vom Weltpunkt zum Text in Bildschirmkoordinaten. */
    function callout(cam: Cam, wx: number, wy: number, dx: number, dy: number, title: string, sub: string, vis: number, tint: RGB) {
      if (vis < 0.01) return;
      const a = toScreen(cam, wx, wy);
      const bx = a.x + dx;
      const by = a.y + dy;
      ctx.globalAlpha = vis;
      ctx.strokeStyle = rgba(tint, 0.7);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(a.x, a.y, 2.6, 0, TAU);
      ctx.fillStyle = rgba(mixRgb(tint, COL.hot, 0.4), 1);
      ctx.fill();
      const right = dx >= 0;
      const tf = `500 italic ${compact ? 14 : 17}px ${SERIF}`;
      const sf = `600 ${compact ? 8.5 : 9.5}px ${MONO}`;
      const wTxt = Math.max(tw(title, tf), tw(sub, sf) + sub.length * 1.3);
      const edge = 10;
      let tx = bx + (right ? 6 : -6);
      if (right) tx = Math.min(tx, w - edge - wTxt);
      else tx = Math.max(tx, edge + wTxt);
      const al: CanvasTextAlign = right ? "left" : "right";
      text(title, tx, by - 7, tf, CREAM_HI, al, { halo: INK_HALO });
      text(sub, tx, by + 9, sf, rgba(mixRgb(tint, COL.hot, 0.35), 1), al, { spacing: "1.3px", halo: INK_HALO });
      ctx.globalAlpha = 1;
    }

    // -----------------------------------------------------------------------
    // Karten (Englisch) – Erklärstufen, Projekt, Entwurf, Abruffragen
    // -----------------------------------------------------------------------

    const cardFont = () => `italic 500 ${compact ? 14 : 16.5}px ${SERIF}`;

    function window3(p: number, a: number, b: number, inLen = 0.012, outLen = 0.01): number {
      return smooth(a - inLen, a + 0.004, p) * (1 - smooth(b - outLen, b, p));
    }

    /** Karte auf die verfügbare Höhe einpassen: zu hoher Inhalt schrumpft als Ganzes. */
    function fitCard(box: Box, contentH: number, fn: (cw: number) => void, vis: number) {
      const avail = box.y1 - box.y0;
      const k = clamp(avail / contentH, 0.72, 1);
      ctx.save();
      ctx.translate(box.x0, box.y0 + (1 - vis) * 10);
      ctx.scale(k, k);
      ctx.globalAlpha = vis;
      fn((box.x1 - box.x0) / k);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    function drawAudienceCards(p: number) {
      EXPLANATIONS.forEach((ex, k) => {
        const [a, b] = TL.say[k];
        const vis = window3(p, a, b);
        if (vis < 0.01) return;
        const pad = compact ? 12 : 16;
        const font = cardFont();
        const gapNote = k === 1 ? GAP.question : k === 2 ? GAP.answer : "";
        const lh = compact ? 19 : 23;
        const measureW = cardBox.x1 - cardBox.x0 - pad * 2;
        const lines = wrap(ex.quote, font, measureW);
        const noteLines = gapNote ? wrap(gapNote, font, measureW) : [];
        const headH = compact ? 36 : 42;
        const ch = pad + headH + lines.length * lh + (noteLines.length ? 10 + noteLines.length * lh : 0) + pad - 2;
        fitCard(
          cardBox,
          ch,
          (cw) => {
            glass(0, 0, cw, ch, 14, COL.gold, 0.35);
            person(k as 0 | 1 | 2, pad + 17, pad + 17, 17, COL.gold, 1);
            chip(labels.audience[k].toUpperCase(), pad + 42, pad + 17, "rgba(255,238,214,0.95)", "rgba(255,196,126,0.14)", compact ? 8.5 : 9.5);
            const rk = clamp((p - a - 0.004) / ((b - a) * 0.62));
            revealed(lines, pad, pad + headH + lh * 0.5, lh, font, COL.cream, rk, 1);
            if (noteLines.length) {
              // Lücke beim Erwachsenen (Gold), Schluss beim Professor (Minze)
              const ng = k === 1 ? smooth(TL.gapTry[0], TL.gapTry[0] + 0.02, p) : smooth(TL.gapClose[0] - 0.006, TL.gapClose[1], p);
              const y0 = pad + headH + lines.length * lh + 10 + lh * 0.5;
              revealed(noteLines, pad, y0, lh, font, k === 1 ? COL.gold : COL.mint, ng, 1);
            }
          },
          vis,
        );
      });
    }

    function drawProjectCard(p: number) {
      const vis = window3(p, TL.pull[0] + 0.012, TL.dive[0] + 0.018, 0.014, 0.02);
      if (vis < 0.01) return;
      const pad = compact ? 12 : 16;
      const lh = compact ? 17 : 20;
      const bfont = `italic 500 ${compact ? 12.5 : 14}px ${SERIF}`;
      const tfont = `500 ${compact ? 17 : 21}px ${SERIF}`;
      const measureW = cardBox.x1 - cardBox.x0 - pad * 2;
      const lines = wrap(PROJECT.brief, bfont, measureW);
      const ch = pad + 28 + 28 + lines.length * lh + 12 + 30 + pad - 4;
      const k = clamp((p - TL.pull[0] - 0.014) / 0.045);
      fitCard(
        cardBox,
        ch,
        (cw) => {
          glass(0, 0, cw, ch, 14, COL.orange, 0.5);
          chip(`${labels.project.toUpperCase()} · ${PROJECT.minutes} MIN`, pad, pad + 10, "#2A1220", rgba(COL.gold, 0.95), compact ? 8.5 : 9.5);
          text(PROJECT.title, pad, pad + 40, tfont, CREAM_HI, "left");
          revealed(lines, pad, pad + 66 + lh * 0.5, lh, bfont, COL.cream, k, 0.92);
          // Bausteine aus A
          const y = pad + 66 + lines.length * lh + 22;
          const ba = smooth(0.7, 0.95, k);
          ctx.globalAlpha *= ba;
          text(labels.blocks.toUpperCase(), pad, y, `600 ${compact ? 8 : 9}px ${MONO}`, rgba(COL.gold, 0.9), "left", { spacing: "1.2px" });
          let cx = pad + tw(labels.blocks.toUpperCase(), `600 ${compact ? 8 : 9}px ${MONO}`) + labels.blocks.length * 1.2 + 12;
          for (const b of PROJECT.blocks) {
            const f = `italic 500 ${compact ? 12 : 13}px ${SERIF}`;
            const bw = tw(b, f) + 18;
            ctx.strokeStyle = rgba(COL.gold, 0.7);
            ctx.setLineDash([3, 3]);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(cx, y - 11, bw, 22, 11);
            ctx.stroke();
            ctx.setLineDash([]);
            text(b, cx + bw / 2, y + 0.5, f, CREAM_HI, "center");
            cx += bw + 8;
          }
        },
        vis,
      );
    }

    /** Entwurf der Lernenden: das Gefühl beim Schreiben. Aus dieser Karte fließen die Emotionen. */
    function drawDraftCard(p: number): { x: number; y: number } | null {
      const vis = window3(p, TL.dive[1] - 0.004, TL.toPfc[0] + 0.006, 0.014, 0.014);
      if (vis < 0.01) return null;
      const box = draftBox;
      const pad = compact ? 10 : 16;
      const font = `italic 500 ${compact ? 12.5 : 15.5}px ${SERIF}`;
      const lh = compact ? 17 : 21;
      const measureW = box.x1 - box.x0 - pad * 2;
      const l1 = wrap(PROJECT.draft[0], font, measureW);
      const l2 = wrap(PROJECT.draft[1], font, measureW);
      const ch = pad + 28 + (l1.length + l2.length) * lh + 8 + pad - 4;
      const k = clamp((p - TL.dive[1]) / 0.03);
      fitCard(
        box,
        ch,
        (cw) => {
          glass(0, 0, cw, ch, 14, COL.crimson, 0.55);
          chip(`${labels.project.toUpperCase()}`, pad, pad + 8, "#2A1220", rgba(COL.crimsonHi, 0.95), compact ? 8 : 9.5);
          revealed(l1, pad, pad + 34 + lh * 0.5, lh, `600 italic ${compact ? 12.5 : 15.5}px ${SERIF}`, COL.crimsonHi, k, 1);
          revealed(l2, pad, pad + 34 + l1.length * lh + lh * 0.5 + 2, lh, font, COL.cream, clamp(k * 1.2 - 0.25), 0.94);
        },
        vis,
      );
      return { x: (box.x0 + box.x1) / 2, y: box.y0 + 6 };
    }

    function drawRecallCard(p: number) {
      const n = TL.rounds.length;
      for (let r = 0; r < n; r++) {
        const t = TL.rounds[r];
        const a = t - 0.014;
        const b = r === n - 1 ? TL.transfer[0] - 0.004 : TL.rounds[r + 1] - 0.012;
        const vis = window3(p, a, b, 0.01, 0.012);
        if (vis < 0.01) continue;
        const round = RECALL[r];
        const pad = compact ? 12 : 16;
        const lh = compact ? 19 : 23;
        const font = cardFont();
        const measureW = cardBox.x1 - cardBox.x0 - pad * 2;
        const q = wrap(round.question, `500 ${compact ? 15 : 17}px ${SERIF}`, measureW);
        const an = wrap(round.answer, font, measureW);
        const ch = pad + 30 + q.length * lh + 10 + an.length * lh + 26 + pad - 4;
        const found = smooth(t + 0.03, t + 0.046, p);
        const qk = clamp((p - a - 0.006) / 0.02);
        fitCard(
          cardBox,
          ch,
          (cw) => {
            glass(0, 0, cw, ch, 14, COL.ice, 0.5);
            chip(`${labels.question.toUpperCase()} · ${round.day.toUpperCase()}`, pad, pad + 9, "#0E1E2E", rgba(COL.ice, 0.95), compact ? 8 : 9.5);
            revealed(q, pad, pad + 32 + lh * 0.5, lh, `500 ${compact ? 15 : 17}px ${SERIF}`, COL.cream, qk, 1);
            const ay = pad + 32 + q.length * lh + 10 + lh * 0.5;
            ctx.globalAlpha *= 1;
            revealed(an, pad, ay, lh, font, COL.iceHi, found, 1);
            // Takt der Wiederholungen: Tag 1, 3, 8
            const ty = ch - pad - 6;
            const x0 = pad + 4;
            const x1 = cw - pad - 4;
            ctx.strokeStyle = "rgba(255,255,255,0.18)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x0, ty);
            ctx.lineTo(x1, ty);
            ctx.stroke();
            RECALL.forEach((rd, i) => {
              const xx = lerp(x0, x1, [0, 0.28, 1][i]);
              const done = i < r || (i === r && found > 0.5);
              const on = i === r;
              ctx.beginPath();
              ctx.arc(xx, ty, on ? 5 : 3.6, 0, TAU);
              ctx.fillStyle = done ? rgba(COL.ice, 1) : on ? rgba(COL.gold, 1) : "rgba(255,255,255,0.28)";
              ctx.fill();
              text(rd.day.toUpperCase(), xx, ty - 13, `600 ${compact ? 8 : 8.5}px ${MONO}`, on ? CREAM_HI : "rgba(255,238,214,0.5)", i === 0 ? "left" : i === 2 ? "right" : "center", { spacing: "1.1px" });
            });
          },
          vis,
        );
      }
    }

    // -----------------------------------------------------------------------
    // Emotion: Tropfen fließen vom Entwurf in die Amygdala
    // -----------------------------------------------------------------------

    function drawEmotionDrops(p: number, cam: Cam, origin: { x: number; y: number } | null) {
      const o = origin ?? { x: (cardBox.x0 + cardBox.x1) / 2, y: cardBox.y0 };
      const target = toScreen(cam, AMYGDALA.x, AMYGDALA.y);
      PROJECT.emotions.forEach((word, i) => {
        const t0 = TL.emotion[0] + i * 0.0085;
        const u = (p - t0) / 0.034;
        if (u <= 0 || u >= 1) return;
        const e = smoother(0, 1, u);
        const sx = o.x + (i - 1.5) * 38;
        const sy = o.y;
        const cx = (sx + target.x) / 2 + (i % 2 ? 60 : -60);
        const cy = Math.min(sy, target.y) - 60;
        const m = 1 - e;
        const x = m * m * sx + 2 * m * e * cx + e * e * target.x;
        const y = m * m * sy + 2 * m * e * cy + e * e * target.y;
        const a = Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.6;
        add(() => drawGlow(ctx, x, y, 26, COL.crimson, 0.55 * a));
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, TAU);
        ctx.fillStyle = rgba(COL.crimsonHi, 1);
        ctx.fill();
        text(word, x + 9, y - 2, `italic 500 ${compact ? 12.5 : 15}px ${SERIF}`, rgba(COL.crimsonHi, 1), "left", { halo: INK_HALO });
        ctx.globalAlpha = 1;
      });
    }

    // -----------------------------------------------------------------------
    // Lupe: die Synapse, an der Wissen und Emotion zusammentreffen
    // -----------------------------------------------------------------------

    function drawLens(p: number, time: number) {
      const vis = smooth(TL.dive[1] - 0.006, TL.dive[1] + 0.014, p) * (1 - smooth(TL.toPfc[0], TL.toPfc[1], p));
      if (vis < 0.01) return;
      const k = smoother(TL.ltp[0], TL.ltp[1], p);
      const em = smooth(TL.amyFire - 0.012, TL.amyFire + 0.01, p);
      const { x: cx, y: cy, r: R } = lens;
      const u = R / 100;
      ctx.save();
      ctx.globalAlpha = vis;
      add(() => {
        ctx.globalAlpha = vis;
        drawGlow(ctx, cx, cy, R * 1.55, COL.crimson, 0.1 + 0.18 * em);
      });
      ctx.globalAlpha = vis;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.clip();
      const bg = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.35, R * 0.1, cx, cy, R);
      bg.addColorStop(0, "#2B1A2C");
      bg.addColorStop(1, "#0C0610");
      ctx.fillStyle = bg;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.translate(cx, cy);
      ctx.scale(u, u);

      // Umgebung: weiches Gewebe, damit die Lupe nicht leer wirkt
      add(() => {
        ctx.globalAlpha = vis;
        drawGlow(ctx, -70, -70, 70, COL.dorm, 0.1);
        drawGlow(ctx, 90, 40, 60, COL.crimsonDorm, 0.1);
      });
      ctx.globalAlpha = vis;

      // Impulse: Wissen (Gold) und Emotion (Karmin) lösen Ausschüttungen aus
      const goldBursts = [TL.packet[0] + 0.03, TL.dive[1] + 0.004, TL.bond[0] + 0.004, TL.bond[0] + 0.02, TL.ltp[0] + 0.03];
      const redBursts = [TL.amyFire + 0.004, TL.amyFire + 0.018, TL.bond[0] + 0.012, TL.bond[0] + 0.03];
      const burst = (list: number[], dur: number) => {
        let best = -1;
        for (const t of list) if (p >= t && p < t + dur && t > best) best = t;
        return best < 0 ? -1 : (p - best) / dur;
      };
      const gb = burst(goldBursts, 0.018);
      const rb = burst(redBursts, 0.018);

      const rh = lerp(15, 25.5, k);
      const headY = 24;
      const amberDark = mixRgb(COL.amber, COL.nucleus, 0.45);

      // Postsynaptischer Dendrit (Hippocampus, Amber) mit Mikrotubuli
      const dg = ctx.createLinearGradient(0, 56, 0, 100);
      dg.addColorStop(0, rgba(mixRgb(COL.amber, COL.hot, 0.25), 0.95));
      dg.addColorStop(1, rgba(amberDark, 0.95));
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(-120, 64);
      ctx.bezierCurveTo(-60, 58, 60, 58, 120, 66);
      ctx.lineTo(120, 120);
      ctx.lineTo(-120, 120);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(COL.hot, 0.45);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-120, 64);
      ctx.bezierCurveTo(-60, 58, 60, 58, 120, 66);
      ctx.stroke();
      ctx.setLineDash([1.2, 3.2]);
      ctx.strokeStyle = rgba(COL.hot, 0.28);
      ctx.lineWidth = 0.9;
      for (const yy of [80, 94]) {
        ctx.beginPath();
        ctx.moveTo(-120, yy);
        ctx.lineTo(120, yy + 3);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Nachbar-Dorn (ruhig) und ein neuer Dorn, der bei starker Verbindung heranwächst
      const spine = (x: number, len: number, headR: number, a: number) => {
        if (a < 0.02 || len < 2) return;
        ctx.globalAlpha = vis * a;
        ctx.strokeStyle = rgba(mixRgb(COL.amber, COL.nucleus, 0.2), 1);
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, 62);
        ctx.quadraticCurveTo(x + 3, 62 - len * 0.5, x + 1, 62 - len);
        ctx.stroke();
        ctx.fillStyle = rgba(mixRgb(COL.amber, COL.hot, 0.25), 1);
        ctx.beginPath();
        ctx.ellipse(x + 1, 62 - len - headR * 0.6, headR, headR * 0.85, 0, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = vis;
      };
      spine(-66, 20, 8, 0.8);
      const sprout = smooth(0.35, 0.9, k);
      spine(52, 20 * sprout, 2 + 6 * sprout, sprout);

      // Dornhals und Dornkopf
      ctx.beginPath();
      ctx.moveTo(-5, 62);
      ctx.quadraticCurveTo(-8, 44, 0, headY + rh * 0.7);
      ctx.lineTo(6, headY + rh * 0.7);
      ctx.quadraticCurveTo(6, 44, 5, 62);
      ctx.closePath();
      ctx.fillStyle = rgba(mixRgb(COL.amber, COL.nucleus, 0.2), 0.95);
      ctx.fill();
      const hg = ctx.createRadialGradient(-rh * 0.3, headY - rh * 0.35, 1, 0, headY, rh * 1.15);
      hg.addColorStop(0, rgba(mixRgb(COL.amber, COL.hot, 0.55), 1));
      hg.addColorStop(1, rgba(mixRgb(COL.amber, COL.nucleus, 0.35), 1));
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.ellipse(0, headY, rh, rh * 0.86, 0, 0, TAU);
      ctx.fill();
      // Dornapparat im Kopf
      ctx.strokeStyle = "rgba(70,30,10,0.4)";
      ctx.lineWidth = 1;
      for (const dy of [4, 9]) {
        ctx.beginPath();
        ctx.ellipse(1, headY + dy - 2, rh * 0.38, 1.6, 0, 0, TAU);
        ctx.stroke();
      }
      // Postsynaptische Verdichtung und Rezeptoren: mehr davon bei starker Verbindung
      ctx.strokeStyle = "rgba(70,30,10,0.95)";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.ellipse(0, headY, rh, rh * 0.86, 0, -2.45, -0.7);
      ctx.stroke();
      const nrec = Math.round(lerp(4, 10, k));
      for (let i = 0; i < nrec; i++) {
        const a = lerp(-2.4, -0.75, nrec === 1 ? 0.5 : i / (nrec - 1));
        const rx = Math.cos(a) * (rh + 2.2);
        const ry = headY + Math.sin(a) * (rh * 0.86 + 2.2);
        add(() => drawGlow(ctx, rx, ry, 5, COL.hot, 0.5));
        ctx.beginPath();
        ctx.arc(rx, ry, 1.5, 0, TAU);
        ctx.fillStyle = rgba(COL.hot, 1);
        ctx.fill();
      }

      // Präsynaptische Endigung (Wissen, Gold)
      const by = -42;
      const bgd = ctx.createRadialGradient(-8, by - 10, 2, 0, by, 44);
      bgd.addColorStop(0, rgba(mixRgb(COL.gold, COL.hot, 0.35), 0.95));
      bgd.addColorStop(1, rgba(mixRgb(COL.gold, COL.nucleus, 0.5), 0.95));
      // Axon mit Mikrotubuli
      ctx.strokeStyle = rgba(mixRgb(COL.gold, COL.nucleus, 0.35), 0.95);
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-30, by - 14);
      ctx.bezierCurveTo(-90, by - 40, -125, by - 14, -150, by + 8);
      ctx.stroke();
      ctx.strokeStyle = rgba(COL.hot, 0.5);
      ctx.lineWidth = 1;
      ctx.setLineDash([1.2, 3]);
      ctx.beginPath();
      ctx.moveTo(-30, by - 14);
      ctx.bezierCurveTo(-90, by - 40, -125, by - 14, -150, by + 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = rgba(COL.hot, 0.8);
      ctx.lineWidth = 1.6;
      ctx.fillStyle = bgd;
      ctx.beginPath();
      ctx.ellipse(0, by, 42, 29, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      // Mitochondrium
      ctx.fillStyle = "rgba(255,244,214,0.16)";
      ctx.strokeStyle = "rgba(255,244,214,0.55)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(-30, by - 17, 22, 10, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        ctx.moveTo(-25 + i * 6, by - 15);
        ctx.lineTo(-25 + i * 6, by - 10);
      }
      ctx.stroke();
      // Vesikel
      const rng = mulberry32(17);
      for (let i = 0; i < 13; i++) {
        const a = rng() * TAU;
        const rr = Math.sqrt(rng()) * 0.75;
        const vx = Math.cos(a) * 34 * rr + Math.sin(time * 0.7 + i) * 0.6;
        const vy = by + Math.sin(a) * 21 * rr + 4 + Math.cos(time * 0.6 + i) * 0.6;
        if (vx > -34 && vx < -6 && vy < by - 5) continue;
        ctx.beginPath();
        ctx.arc(vx, vy, 3.6, 0, TAU);
        ctx.fillStyle = "rgba(255,244,214,0.28)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,244,214,0.85)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      // angedockte Vesikel am Spalt: bei einer Ausschüttung verschwinden sie
      for (const dx of [-11, 0, 11]) {
        const used = gb >= 0 ? smooth(0.0, 0.3, gb) : 0;
        ctx.globalAlpha = vis * (1 - used);
        ctx.beginPath();
        ctx.arc(dx, by + 23, 3.8, 0, TAU);
        ctx.fillStyle = "rgba(255,226,160,0.5)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,244,214,0.95)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.globalAlpha = vis;
      // Botenstoff quert den Spalt (Gold)
      if (gb >= 0) {
        for (let i = 0; i < 9; i++) {
          const phase = i / 9;
          const t = clamp(gb * 1.3 - phase * 0.3);
          if (t <= 0 || t >= 1) continue;
          const x = (i - 4) * 3.4 + Math.sin(t * 6 + i) * 3;
          const y = lerp(by + 26, headY - rh * 0.86 + 2, t);
          add(() => drawGlow(ctx, x, y, 6, COL.gold, 0.8 * Math.sin(Math.PI * t)));
        }
      }
      // ruhiges Rauschen im Spalt
      for (let i = 0; i < 4; i++) {
        const t = (time * 0.2 + i * 0.27) % 1;
        const x = (i - 1.5) * 9 + Math.sin(time + i) * 2;
        add(() => drawGlow(ctx, x, lerp(by + 28, headY - rh * 0.86, t), 3.5, COL.gold, 0.22));
      }

      // Modulierender Eingang (Emotion, Karmin): drückt von rechts an den Dornhals
      const eg = ctx.createRadialGradient(62, 6, 1, 66, 8, 20);
      eg.addColorStop(0, rgba(COL.crimsonHi, 0.95));
      eg.addColorStop(1, rgba(mixRgb(COL.crimson, COL.nucleus, 0.45), 0.95));
      ctx.strokeStyle = rgba(COL.crimsonHi, 0.85);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(80, 12);
      ctx.bezierCurveTo(100, 24, 112, 8, 130, 0);
      ctx.stroke();
      ctx.globalAlpha = vis * (0.35 + 0.65 * em);
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.ellipse(66, 8, 17, 15, 0.3, 0, TAU);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + 0.4;
        ctx.beginPath();
        ctx.arc(66 + Math.cos(a) * 7, 8 + Math.sin(a) * 6, 2.5, 0, TAU);
        ctx.fillStyle = "rgba(255,200,212,0.5)";
        ctx.fill();
      }
      ctx.globalAlpha = vis;
      if (rb >= 0) {
        for (let i = 0; i < 7; i++) {
          const t = clamp(rb * 1.3 - (i / 7) * 0.3);
          if (t <= 0 || t >= 1) continue;
          const x = lerp(54, 14, t) + Math.sin(t * 7 + i) * 3;
          const y = lerp(6, headY - 4, t) + (i - 3) * 2.4;
          add(() => drawGlow(ctx, x, y, 6, COL.crimson, 0.85 * Math.sin(Math.PI * t)));
        }
      }
      ctx.restore();

      // Glasrand
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,226,196,0.55)";
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(COL.crimson, 0.35 + 0.35 * em);
      ctx.beginPath();
      ctx.arc(cx, cy, R + 5, 0, TAU);
      ctx.stroke();
      // Beschriftung und Stärke
      chip(labels.synapse.toUpperCase(), cx - 28, cy - R - 12, "rgba(255,238,214,0.95)", "rgba(255,196,126,0.16)", 8.5);
      const bx0 = cx - R * 0.5;
      const bw = R;
      text(labels.stronger.toUpperCase(), cx, cy + R + 16, `600 8.5px ${MONO}`, rgba(COL.gold, 0.95), "center", { spacing: "1.2px", halo: INK_HALO });
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.beginPath();
      ctx.roundRect(bx0, cy + R + 26, bw, 4, 2);
      ctx.fill();
      const sg = ctx.createLinearGradient(bx0, 0, bx0 + bw, 0);
      sg.addColorStop(0, rgba(COL.gold, 1));
      sg.addColorStop(1, rgba(COL.crimson, 1));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.roundRect(bx0, cy + R + 26, Math.max(4, bw * (0.18 + 0.82 * k)), 4, 2);
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // -----------------------------------------------------------------------
    // Transfer und Schluss
    // -----------------------------------------------------------------------

    function drawContextLabels(p: number, cam: Cam) {
      const vis = smooth(TL.transfer[0] + 0.004, TL.transfer[0] + 0.03, p) * (1 - smooth(TL.outro[0], TL.outro[0] + 0.02, p));
      if (vis < 0.01) return;
      W.ctx.forEach((c, i) => {
        const ps = toScreen(cam, c.x, c.y);
        const a = vis * smooth(TL.transfer[0] + i * 0.012, TL.transfer[0] + i * 0.012 + 0.02, p);
        if (a < 0.01) return;
        const font = `italic 500 ${compact ? 12.5 : 15}px ${SERIF}`;
        const lines = wrap(TRANSFER[i].label, font, compact ? 100 : 160);
        ctx.globalAlpha = a;
        lines.forEach((ln, li) =>
          text(ln, ps.x, ps.y + c.r * cam.s + (compact ? 16 : 20) + li * (compact ? 15 : 18), font, rgba(mixRgb(COL.mint, COL.hot, 0.7), 1), "center", { halo: INK_HALO, haloWidth: 6 }),
        );
        ctx.globalAlpha = 1;
      });
      ctx.globalAlpha = vis;
      chip(labels.newContext.toUpperCase(), fx - 46, stage.y0 + 12, "#0E2A22", rgba(COL.mint, 0.95), compact ? 8.5 : 9.5);
      ctx.globalAlpha = 1;
    }

    function drawMeaning(p: number) {
      // Schlusszeilen auf dem Papier: Tinte, drei Sätze zum Merken.
      const base = wordBase + wordFs * (portrait ? 0.62 : 0.46);
      const fs = compact ? Math.min(26, w * 0.068) : Math.min(40, w * 0.027);
      const font = `italic 500 ${fs}px ${SERIF}`;
      const gap = fs * 0.9;
      // erst lesbar, wenn sich die Tinte weit genug zurückgezogen hat
      const paper = smooth(0.86, 0.985, smoother(TL.outro[0], TL.outro[1], p));
      const items = MEANING.map((m, i) => ({ m, a: Math.min(paper, smooth(TL.lines[i] - 0.006, TL.lines[i] + 0.01, p)) }));
      if (items[0].a < 0.01) return;
      const caption = `${WORD_PARTS[0].greek} + ${WORD_PARTS[1].greek}  =  the people hold the power`;
      const capFont = `italic 500 ${compact ? 13 : 15}px ${SERIF}`;
      if (portrait) {
        items.forEach((it, i) => {
          ctx.globalAlpha = it.a;
          text(it.m, w / 2, base + i * fs * 1.35, font, "rgba(28,18,12,0.96)", "center");
        });
        ctx.globalAlpha = items[2].a;
        text(caption, w / 2, base + 3 * fs * 1.35 + 8, capFont, "rgba(28,18,12,0.55)", "center");
      } else {
        const widths = items.map((it) => tw(it.m, font));
        const total = widths.reduce((s, q) => s + q, 0) + gap * 2;
        let x = w / 2 - total / 2;
        items.forEach((it, i) => {
          ctx.globalAlpha = it.a;
          const col = i === 2 ? "rgba(185,60,25,1)" : "rgba(28,18,12,0.96)";
          text(it.m, x, base, font, col, "left");
          x += widths[i] + gap;
        });
        ctx.globalAlpha = items[2].a;
        text(caption, w - clamp(w * 0.045, 16, 64), base + fs * 1.15, capFont, "rgba(28,18,12,0.55)", "right");
      }
      ctx.globalAlpha = 1;
    }

    // -----------------------------------------------------------------------
    // Tinte: Cremepapier mit dem Wort als Fenster
    // -----------------------------------------------------------------------

    /** Abstand jeder Zelle (Viertelauflösung) zum nächsten Buchstabenpunkt. */
    function buildInkField() {
      loK = w < 800 ? 0.2 : 0.25;
      loW = Math.max(2, Math.ceil(w * loK));
      loH = Math.max(2, Math.ceil(h * loK));
      hole.width = loW;
      hole.height = loH;
      holeData = holeCtx ? holeCtx.createImageData(loW, loH) : null;
      const mask = document.createElement("canvas");
      mask.width = loW;
      mask.height = loH;
      const mg = mask.getContext("2d", { willReadFrequently: true });
      dist = new Float32Array(loW * loH);
      if (!mg) return;
      mg.setTransform(loK, 0, 0, loK, 0, 0);
      mg.font = `500 ${wordFs}px ${SERIF}`;
      mg.textAlign = "left";
      mg.textBaseline = "alphabetic";
      mg.fillStyle = "#000";
      mg.fillText(WORD, wordX0, wordBase);
      const px = mg.getImageData(0, 0, loW, loH).data;
      const mask01 = new Uint8Array(loW * loH);
      for (let i = 0; i < mask01.length; i++) mask01[i] = px[i * 4 + 3] > 90 ? 1 : 0;
      dist = euclideanDistance(mask01, loW, loH);
    }

    function drawInk(p: number) {
      if (!inkCtx || !holeCtx || !holeData) return;
      if (p >= TL.ink[1] && p <= TL.outro[0] - 0.001) return;
      const out = smoother(TL.outro[0], TL.outro[1], p);
      const open = smoother(TL.ink[0], TL.ink[1], p);
      const dMax = Math.hypot(w, h) * 0.58;
      const d = p < 0.5 ? open * dMax : (1 - out) * dMax;
      inkCtx.setTransform(1, 0, 0, 1, 0, 0);
      inkCtx.globalCompositeOperation = "source-over";
      inkCtx.globalAlpha = 1;
      inkCtx.fillStyle = "#EFE0CC";
      inkCtx.fillRect(0, 0, ink.width, ink.height);
      inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      inkCtx.globalCompositeOperation = "destination-out";
      if (d > 0.5) {
        // Loch = alle Zellen innerhalb des Abstands d vom Wort, mit weichem Rand von rund einer Zelle
        const dc = d * loK;
        const a = holeData.data;
        for (let i = 0; i < dist.length; i++) {
          const v = (dc - dist[i]) * 0.9;
          a[i * 4 + 3] = v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
        }
        holeCtx.putImageData(holeData, 0, 0);
        inkCtx.imageSmoothingEnabled = true;
        inkCtx.imageSmoothingQuality = "high";
        inkCtx.drawImage(hole, 0, 0, w, h);
      }
      // das Wort selbst bleibt immer scharf geschnitten
      inkCtx.font = `500 ${wordFs}px ${SERIF}`;
      inkCtx.textAlign = "left";
      inkCtx.textBaseline = "alphabetic";
      inkCtx.fillStyle = "#000";
      inkCtx.fillText(WORD, wordX0, wordBase);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.drawImage(ink, 0, 0);
      screenMode();
      if (d < 2 && p > 0.5) {
        // Schlussbild: feine goldene Kante um das Wort
        ctx.font = `500 ${wordFs}px ${SERIF}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(1, wordFs * 0.007);
        ctx.strokeStyle = rgba(COL.orange, 0.55 * (1 - out) + 0.55 * out);
        ctx.strokeText(WORD, wordX0, wordBase);
      }
    }

    // -----------------------------------------------------------------------
    // Hauptzeichnung
    // -----------------------------------------------------------------------

    function paintBackground(cam: Cam, p: number) {
      screenMode();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, Math.hypot(w, h) * 0.72);
      g.addColorStop(0, rgbStr(COL.bgB));
      g.addColorStop(0.6, rgbStr(mixRgb(COL.bgB, COL.bgA, 0.65)));
      g.addColorStop(1, rgbStr(COL.bgA));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Ferne Zellen mit Parallaxe
      for (const L of farBmp) {
        const sf = Math.pow(cam.s, L.depth * 0.7) * 0.82;
        ctx.setTransform(dpr * sf, 0, 0, dpr * sf, dpr * (fx - cam.x * L.depth * sf), dpr * (fy - cam.y * L.depth * sf));
        ctx.globalAlpha = L.alpha * (0.55 + 0.45 * smooth(0.0, 0.2, p));
        ctx.drawImage(L.img, FAR.x0, FAR.y0, FAR.w, FAR.h);
      }
      ctx.globalAlpha = 1;
      screenMode();
    }

    function drawDust(cam: Cam, time: number, p: number) {
      setWorld(cam);
      ctx.globalCompositeOperation = "lighter";
      const alive = 0.5 + 0.5 * smooth(0.05, 0.3, p);
      for (const d of dust) {
        const x = d.x + Math.sin(time * 0.12 + d.ph) * 14;
        const y = d.y + Math.cos(time * 0.1 + d.ph * 1.3) * 12;
        const tw2 = 0.7 + 0.3 * Math.sin(time * 0.9 + d.ph * 3);
        drawGlow(ctx, x, y, d.rp / cam.s + 1, COL.gold, d.a * tw2 * alive * 0.7);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }

    function draw(p: number, time: number, frame: number) {
      const cam = camAt(p);
      S = cam.s;
      updateNodes(p, time);
      updateLinks(p, time);

      paintBackground(cam, p);
      drawDust(cam, time, p);

      // ---- Weltebene ----
      setWorld(cam);
      const wx0 = cam.x - fx / cam.s;
      const wx1 = cam.x + (w - fx) / cam.s;
      const wy0 = cam.y - fy / cam.s;
      const wy1 = cam.y + (h - fy) / cam.s;
      const view = (x0: number, y0: number, x1: number, y1: number) => x1 >= wx0 && x0 <= wx1 && y1 >= wy0 && y0 <= wy1;

      drawBrain(p, brainAlpha(p));
      drawGhosts(p, time, view);

      // Reihenfolge: Dendriten, dann die Verbindungen darüber, dann die Zellkörper.
      const shown: Array<{ c: Cell; x: number; y: number; st: CellState }> = [];
      for (const c of W.cells) {
        let st: CellState;
        let x = c.x;
        let y = c.y;
        if (c.role === "node") {
          st = nodeState(c, p);
          x = nx[c.index];
          y = ny[c.index];
        } else if (c.role === "hub") st = hubState(c, p);
        else if (c.role === "ctx") st = contextState(c, p);
        else st = regionState(c, p);
        if (!view(x - c.reach, y - c.reach, x + c.reach, y + c.reach)) continue;
        shown.push({ c, x, y, st });
      }
      for (const q of shown) drawCellTree(q.c, q.x, q.y, q.st, p);
      for (const l of W.links) drawLink(l, p, time, view);
      for (const q of shown) drawCellBody(q.c, q.x, q.y, q.st, time);

      for (const l of W.links) {
        if (l.fwd.length + l.rev.length === 0) continue;
        drawPulses(l, p);
      }
      drawArrivalPings(p);

      // Wellen um die Amygdala, wenn sie feuert
      for (const e of [TL.amyFire, TL.amyFire + 0.02]) {
        const u = (p - e) / 0.05;
        if (u > 0 && u < 1) {
          const am = W.amy[1];
          ctx.strokeStyle = rgba(COL.crimson, 0.55 * (1 - u));
          ctx.lineWidth = 2.4 * (1 - u) + 0.6;
          ctx.beginPath();
          ctx.arc(am.x, am.y, 22 + 90 * u, 0, TAU);
          ctx.stroke();
        }
      }

      // ---- Bildschirmebene ----
      screenMode();
      drawParticles(p, cam);
      drawWordLetters(p, time);
      drawNodeLabels(p, cam);
      drawGapMarker(p, cam, time);

      const rs = smooth(TL.pull[1] - 0.012, TL.pull[1] + 0.02, p) * (1 - smooth(TL.outro[0] - 0.02, TL.outro[0], p));
      const regionVis = (a: number, b: number) => rs * smooth(a, a + 0.016, p) * (1 - smooth(b - 0.016, b, p));
      // Beschriftungen: die Abstände wachsen mit dem Zoom, damit sie weder im Gehirn noch im Nahbild kleben
      const kk = clamp(0.6 + 0.5 * S, 0.8, 1.5);
      // Im Abruf liegt der Hippocampus am unteren Bühnenrand (unter der Karte): dort steht die Beschriftung am oberen Ende
      const hcRight = smooth(TL.toPfc[0], TL.toPfc[1], p);
      const hcTail = hippocampusAt(lerp(0.5, 0.9, hcRight));
      callout(cam, hcTail.x, hcTail.y + lerp(12, -4, hcRight), lerp(0, 56 * kk, hcRight), lerp((portrait ? 50 : 70) * kk, -22 * kk, hcRight), labels.hippocampus, labels.hippocampusSub, regionVis(TL.pull[1], TL.outro[0] - 0.01), COL.amber);
      callout(cam, AMYGDALA.x - 30, AMYGDALA.y - 26, -78 * kk, -44 * kk, labels.amygdala, labels.amygdalaSub, regionVis(TL.pull[1], TL.toPfc[1]), COL.crimson);
      callout(cam, PFC.x - 120, PFC.y - 10, -66 * kk, -26 * kk, labels.prefrontal, labels.prefrontalSub, regionVis(TL.toPfc[0], TL.outro[0] - 0.01), COL.ice);

      drawAudienceCards(p);
      drawProjectCard(p);
      const origin = drawDraftCard(p);
      drawEmotionDrops(p, cam, origin);
      drawRecallCard(p);
      drawContextLabels(p, cam);
      drawLens(p, time);
      drawLegend(p);

      // Vignette
      const vg = ctx.createRadialGradient(fx, fy, Math.min(w, h) * 0.3, fx, fy, Math.hypot(w, h) * 0.62);
      vg.addColorStop(0, "rgba(6,3,8,0)");
      vg.addColorStop(1, "rgba(6,3,8,0.55)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);

      drawInk(p);
      drawMeaning(p);

      // Papier-Korn (mittelwertfrei, verschiebt Papier- und Nachtton nicht)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawGrain(ctx, canvas.width, canvas.height, 0.3, frame, "soft-light");
      screenMode();
      ctx.globalAlpha = 1;
    }

    function drawLegend(p: number) {
      const vis = smooth(TL.dive[1], TL.dive[1] + 0.02, p) * (1 - smooth(TL.toPfc[0], TL.toPfc[1], p));
      if (vis < 0.01) return;
      // Querformat unter der Lupe, Hochformat oben links in der Bühne
      const x = portrait ? stage.x0 + 12 : lens.x - lens.r;
      const y = portrait ? stage.y0 + 12 : lens.y + lens.r + 54;
      ctx.globalAlpha = vis;
      let cx = x;
      for (const [col, label] of [
        [COL.gold, labels.knowledge],
        [COL.crimson, labels.emotion],
      ] as Array<[RGB, string]>) {
        ctx.beginPath();
        ctx.arc(cx + 4, y, 4, 0, TAU);
        ctx.fillStyle = rgba(col, 1);
        ctx.fill();
        add(() => drawGlow(ctx, cx + 4, y, 12, col, 0.6));
        ctx.globalAlpha = vis;
        text(label.toUpperCase(), cx + 14, y, `600 9px ${MONO}`, "rgba(255,238,214,0.9)", "left", { spacing: "1.2px", halo: INK_HALO });
        cx += tw(label.toUpperCase(), `600 9px ${MONO}`) + label.length * 1.2 + 34;
      }
      ctx.globalAlpha = 1;
    }

    return { resize, setInsets, draw };
  };
};

