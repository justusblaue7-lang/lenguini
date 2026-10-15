import { addSomaPath, drawComet, drawGlow, drawGrain, fillTreeFast, strokeSlice } from "./draw";
import { AMYGDALA, PFC, hippocampusAt, makeBrainPaths, makeFolds, makeFolia, makeHippocampusShape, makeMesh, type BrainPaths, type Pt } from "./brain-anatomy";
import { EXPLANATIONS, GAP, MEANING, PROJECT, RECALL, WORD, WORD_PARTS, WORD_SPLIT } from "./learning-content";
import { MONO, SERIF, createPainter } from "./learning-paint";
import { COL, TL, getWorld, setFiber, type Anchor, type Cell, type Link, type World } from "./learning-world";
import { TAU, clamp, lerp, mixRgb, rgba, rgbStr, smooth, smoother, type RGB } from "./math";
import type { SceneFactory } from "./scene";
import { pointAt } from "./tree";

export { TL };

/**
 * LERNTECHNIKEN-SZENE: ein einziges Wort, "Democracy", durchläuft die drei Techniken.
 *
 *   Start   Das Wort steht allein und bricht in "Demo" und "cracy".
 *   A       Feynman: das Wort löst sich in die Grundpfeiler der Demokratie auf (zunächst ohne
 *           Zusammenhang); beim Erklären (Kleinkind, junger Erwachsener, Professor) wachsen die
 *           Verbindungen, eine Lücke fällt auf und schließt sich, der Begriff kehrt als Kern zurück.
 *   B       Projekt: das Netz wandert ins Gehirn; die Aufgabe (Tagebuch in einer erfundenen
 *           Diktatur im Deutschland von heute) erscheint; emotional bedeutsame Inhalte aktivieren
 *           die Amygdala, die die Speicherung im Hippocampus verstärkt.
 *   C       Active Recall: der präfrontale Cortex sucht die Spur, die der Hippocampus gelegt hat;
 *           drei Runden mit wachsenden Abständen frischen sie jedes Mal auf.
 *   Ziel    Neue Lagen docken an das Netz an (Transfer); das Wort kehrt zurück, die Bedeutung
 *           steht in drei Zeilen auf dem Papier.
 *
 * Hell, ruhig und in den Tierfarben der Marke (Orange, Creme, Tintenbraun), im Charakter der
 * Startseiten-Illustration (warmer Grund, orange Netz im Gehirn). Schematisch, keine Messung;
 * nur Aussagen, die die Forschung trägt. Reine Funktion des Fortschritts p.
 */

export interface LearningLabels {
  hippocampus: string;
  hippocampusSub: string;
  amygdala: string;
  amygdalaSub: string;
  prefrontal: string;
  prefrontalSub: string;
  /** Beschriftung der Verbindung Amygdala → Hippocampus. */
  strengthens: string;
  knowledge: string;
  emotion: string;
  /** Kopfzeilen der drei Erklärkarten (Kleinkind, junger Erwachsener, Professor). */
  audience: [string, string, string];
  gap: string;
  gapClosed: string;
  project: string;
  conditions: string;
  task: string;
  question: string;
  round: string;
  spacing: string;
  newContext: string;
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
const R_LIMBIC: Rect = [-250, 80, 340, 350];
const R_PFC: Rect = [-660, -400, -140, 60];
const R_PATH: Rect = [-660, -360, 350, 340];

const INK = COL.ink;
const PAPER_HALO = "rgba(239,224,204,0.92)";

/** Gedächtnisspur zwischen Hippocampus und präfrontalem Cortex: jede Runde frischt sie auf, dazwischen lässt sie nach. */
const RETAIN_TAU = [0.06, 0.1, 0.18, 0.8];
const RETAIN_LEVEL = [0.45, 0.62, 0.8, 0.95];
function trace(p: number): number {
  const build = smooth(TL.toPfc[0] - 0.01, TL.toPfc[0] + 0.03, p);
  if (p < TL.toPfc[1]) return RETAIN_LEVEL[0] * build;
  let t0 = TL.toPfc[1];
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

function flashOf(events: number[], p: number): number {
  let m = 0;
  for (const e of events) {
    const f = smooth(e - 0.004, e + 0.007, p) * (1 - smooth(e + 0.012, e + 0.045, p));
    if (f > m) m = f;
  }
  return m;
}

export const createLearningScene = (labels: LearningLabels): SceneFactory => {
  return (canvas, ctx) => {
    const paint = createPainter(ctx);
    const { tw, wrap, text, card, chip, person, revealed } = paint;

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
    let fullBox: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
    let visBox: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
    let visBoxProject: Box = visBox;
    let cardBox: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
    let projectBox: Box = cardBox;
    let wordFs = 100;
    let wordBase = 0;
    let wordX0 = 0;
    let wordW = 0;
    let letterX: number[] = [];

    // vorgerechnete Daten
    let paths: BrainPaths | null = null;
    let foldsFine: Path2D | null = null;
    let foldsMajor: Path2D | null = null;
    let folia: Path2D | null = null;
    let hcShape: Path2D | null = null;
    let meshLines: Path2D | null = null;
    let meshPts: Pt[] = [];

    // -----------------------------------------------------------------------
    // Layout und Kamera
    // -----------------------------------------------------------------------

    const focusOf = (box: Box) => ({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 });

    /** Kamera, die das Weltrechteck r in die Bildschirm-Box legt (Rechteckmitte landet auf der Boxmitte). */
    function fit(r: Rect, box: Box, maxS = 3): Cam {
      const s = Math.min((box.x1 - box.x0) / (r[2] - r[0]), (box.y1 - box.y0) / (r[3] - r[1]), maxS);
      const bc = focusOf(box);
      return { x: (r[0] + r[2]) / 2 - (bc.x - fx) / s, y: (r[1] + r[3]) / 2 - (bc.y - fy) / s, s };
    }

    const inset = (box: Box, dx: number): Box => ({ ...box, x0: box.x0 + dx, x1: box.x1 - dx });

    function resize(nw: number, nh: number, ndpr: number) {
      w = nw;
      h = nh;
      dpr = ndpr;
      layout();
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
        const line = (target: Path2D, pts: Pt[]) => pts.forEach((q, i) => (i === 0 ? target.moveTo(q[0], q[1]) : target.lineTo(q[0], q[1])));
        foldsFine = new Path2D();
        folds.fine.forEach((l) => line(foldsFine as Path2D, l));
        foldsMajor = new Path2D();
        folds.major.forEach((l) => line(foldsMajor as Path2D, l));
        folia = makeFolia();
        hcShape = makeHippocampusShape();
        const mesh = makeMesh();
        meshPts = mesh.pts;
        meshLines = new Path2D();
        for (const [i, j] of mesh.edges) {
          meshLines.moveTo(mesh.pts[i][0], mesh.pts[i][1]);
          meshLines.lineTo(mesh.pts[j][0], mesh.pts[j][1]);
        }
      }

      const top = shortLand ? 96 : 150;
      const padX = clamp(w * 0.045, 16, 64);
      // Hochformat: darüber steht die Studienlage (zwei Zeilen) als Zeile über dem Textblock
      const beatTop = h - (insetBottom > 0 ? insetBottom : 230) - (portrait ? 30 : 0);
      if (portrait) {
        const smallH = clamp(h * 0.22, 150, 200);
        const projH = clamp(h * 0.4, 280, 340);
        const bottom = beatTop - 6;
        cardBox = { x0: padX * 0.8, x1: w - padX * 0.8, y0: bottom - smallH, y1: bottom };
        projectBox = { ...cardBox, y0: bottom - projH };
        visBox = { x0: w * 0.02, x1: w * 0.98, y0: top, y1: Math.max(top + 150, cardBox.y0 - 6) };
        visBoxProject = { ...visBox, y1: Math.max(top + 110, projectBox.y0 - 6) };
        fullBox = { ...visBox, y1: bottom };
      } else if (shortLand) {
        // Querformat auf dem Handy: links die Szene, rechts die Karten (unten bleibt nur die Überschrift)
        visBox = { x0: w * 0.02, x1: w * 0.5, y0: top, y1: Math.max(top + 120, h * 0.8) };
        cardBox = { x0: w * 0.53, x1: w - padX, y0: top, y1: h - 24 };
        projectBox = cardBox;
        visBoxProject = visBox;
        fullBox = { x0: w * 0.03, x1: w * 0.97, y0: top, y1: visBox.y1 };
      } else {
        const bottom = Math.max(top + 250, Math.min(h * 0.7, h - 240));
        const cw = clamp(w * 0.31, 300, 460);
        cardBox = { x0: w - padX - cw, x1: w - padX, y0: top, y1: h - 44 };
        projectBox = cardBox;
        visBox = { x0: w * 0.03, x1: cardBox.x0 - 28, y0: top, y1: bottom };
        visBoxProject = visBox;
        fullBox = { x0: w * 0.03, x1: w * 0.97, y0: top, y1: bottom };
      }
      const f = focusOf(fullBox);
      fx = f.x;
      fy = f.y;

      // Wort: so groß, dass es trägt, aber ruhig bleibt.
      ctx.font = `500 100px ${SERIF}`;
      const unitW = ctx.measureText(WORD).width / 100;
      wordFs = Math.min((w * (portrait ? 0.84 : 0.62)) / unitW, (fullBox.y1 - fullBox.y0) * 0.45, 220);
      wordBase = (fullBox.y0 + fullBox.y1) / 2 + wordFs * 0.26;
      ctx.font = `500 ${wordFs}px ${SERIF}`;
      wordW = ctx.measureText(WORD).width;
      wordX0 = w / 2 - wordW / 2;
      letterX = [];
      for (let i = 0; i < WORD.length; i++) letterX.push(wordX0 + ctx.measureText(WORD.slice(0, i)).width);

      const net = W.net;
      // Rechteck für den Transfer: das Netz samt den drei neuen Lagen
      const sit = W.situations;
      const dock: Rect = [
        Math.min(net.tightRect[0], ...sit.map((q) => q.x - (portrait ? 30 : 150))),
        Math.min(net.tightRect[1], ...sit.map((q) => q.y - 60)),
        Math.max(net.tightRect[2], ...sit.map((q) => q.x + (portrait ? 30 : 150))),
        Math.max(net.tightRect[3], ...sit.map((q) => q.y + (portrait ? 60 : 90))),
      ];
      // Hochformat: die Beschriftungen stehen in Bildschirmpixeln neben den Knoten, dafür bleibt seitlich Luft
      const side = portrait ? Math.min(66, w * 0.17) : shortLand ? Math.min(60, w * 0.07) : 0;
      const camWideFull = fit(net.wideRect, inset(fullBox, side));
      const camWideVis = fit(net.wideRect, inset(visBox, side));
      const camTightVis = fit(net.tightRect, inset(visBox, side));
      // sobald keine Karte mehr steht, darf das fertige Netz die ganze Höhe nutzen
      const camTightFull = fit(net.tightRect, inset(fullBox, side));
      const camTightProject = fit(net.tightRect, inset(visBoxProject, side));
      const camBrain = fit(R_BRAIN, visBox);
      const camLimbic = fit(R_LIMBIC, visBox, 3);
      const camPfc = fit(R_PFC, visBox, 2.6);
      const camPath = fit(R_PATH, visBox);
      const camDock = fit(dock, inset(fullBox, side));
      keys = [
        { p: 0, cam: camWideFull },
        { p: TL.heap[1], cam: camWideFull },
        { p: TL.say[0][0] + 0.03, cam: camWideVis },
        { p: TL.say[2][1], cam: camTightVis },
        { p: TL.hub[1], cam: camTightFull },
        { p: TL.pull[0], cam: camTightFull },
        // Hochformat: während das Projekt steht, bleibt das Netz oben im Bild; das Gehirn kommt erst danach
        ...(portrait
          ? [
              { p: TL.pull[1] - 0.01, cam: camTightFull },
              { p: TL.pull[1], cam: camTightProject },
              { p: TL.dive[0] - 0.012, cam: camTightProject },
            ]
          : [
              { p: TL.pull[1], cam: fit(R_BRAIN, visBoxProject) },
              { p: TL.dive[0], cam: fit(R_BRAIN, visBoxProject) },
            ]),
        { p: TL.dive[0] + 0.012, cam: camBrain },
        { p: TL.dive[1], cam: camLimbic },
        { p: TL.toPfc[0], cam: camLimbic },
        { p: TL.toPfc[1], cam: camPfc },
        { p: TL.rounds[0] + 0.02, cam: camPfc },
        { p: TL.rounds[0] + 0.06, cam: camPath },
        { p: TL.rounds[2] + 0.05, cam: camPath },
        { p: TL.transfer[0] + 0.03, cam: camDock },
        { p: 1, cam: camDock },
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

    const setWorld = (cam: Cam) => ctx.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * (fx - cam.x * cam.s), dpr * (fy - cam.y * cam.s));
    const toScreen = (cam: Cam, x: number, y: number) => ({ x: fx + (x - cam.x) * cam.s, y: fy + (y - cam.y) * cam.s });
    const screenMode = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    /** Bildschirm-Pixel in Weltlängen (damit Linien bei jedem Zoom gleich fein bleiben). */
    const px = (n: number) => n / S;

    // -----------------------------------------------------------------------
    // Zustände
    // -----------------------------------------------------------------------

    const brainAlpha = (p: number) => (portrait ? smooth(TL.dive[0] - 0.02, TL.dive[0] + 0.012, p) : smooth(TL.pull[0], TL.pull[1], p)) * (1 - smooth(TL.transfer[0] - 0.012, TL.transfer[0] + 0.02, p));
    /** Während Emotion und Abruf im Fokus stehen, tritt das Netz zurück (und kehrt im Ergebnis wieder). */
    const netAlpha = (p: number) => (1 - 0.6 * smooth(TL.dive[0], TL.dive[1], p) * (1 - smooth(TL.rounds[2] + 0.03, TL.transfer[0] + 0.005, p))) * (1 - smooth(TL.outro[0], TL.outro[0] + 0.025, p));
    const amyAct = (p: number) => smooth(TL.emotion[0], TL.emotion[0] + 0.025, p) * (1 - 0.5 * smooth(TL.toPfc[0], TL.rounds[0], p));
    const pfcAct = (p: number) => smooth(TL.rounds[0] - 0.02, TL.rounds[0] + 0.015, p);
    const hcAct = (p: number) => 0.25 + 0.45 * smooth(TL.emotion[0] + 0.02, TL.emotion[1], p) + 0.3 * trace(p);

    function firstLink(n: Anchor): number {
      let first = 1;
      for (const l of W.links) if ((l.a === n || l.b === n) && (l.kind === "net" || l.kind === "spoke") && l.g0 < first) first = l.g0;
      return first;
    }
    const firstOf = new Map<Anchor, number>();

    function updateNodes(p: number, time: number) {
      const e = smoother(TL.fuse[0], TL.fuse[1], p);
      const net = W.net;
      for (const n of W.nodes) {
        const sc = net.scatter[n.index];
        const fin = net.final[n.index];
        const wob = 1 - e;
        n.x = net.center[0] + lerp(sc[0], fin[0], e) + Math.sin(time * 0.5 + n.index * 1.7) * 3 * wob;
        n.y = net.center[1] + lerp(sc[1], fin[1], e) + Math.cos(time * 0.42 + n.index * 2.1) * 2.5 * wob;
      }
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

    function updateLinks(p: number) {
      for (const l of W.links) {
        if (!l.live || growthOf(l, p) <= 0.001) continue;
        setFiber(l.br, l.a.x, l.a.y, l.b.x, l.b.y, l.bulge);
      }
    }

    /** Farbe der Verbindung: die drei Erklärstufen als helles Orange, Orange und Tintenbraun (Streifen). */
    function linkColor(l: Link): RGB {
      if (l.kind === "gap") return COL.inkSoft;
      if (l.kind === "spoke") return COL.orangeDeep;
      if (l.kind === "bond") return COL.orangeDeep;
      if (l.kind === "tract" || l.kind === "context" || l.kind === "knowledge") return COL.orange;
      return l.level === 1 ? COL.orangeLight : l.level === 2 ? COL.orange : COL.inkSoft;
    }

    function strokeBr(br: Link["br"], frac: number, width: number, color: string) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      strokeSlice(ctx, br, 0, br.len * frac);
    }

    function linkAlpha(l: Link, p: number): number {
      if (l.kind === "bond" || l.kind === "tract" || l.kind === "knowledge") return brainAlpha(p);
      if (l.kind === "context") return smooth(TL.transfer[0] - 0.01, TL.transfer[0] + 0.02, p) * (1 - smooth(TL.outro[0], TL.outro[0] + 0.025, p));
      return netAlpha(p);
    }

    /** Zopf aus zwei Strängen: Wissen (Orange) und Emotion (Tintenbraun) verflochten. */
    function braid(br: Link["br"], frac: number, amp: number, time: number, alpha: number) {
      const len = br.len * frac;
      if (len < 10) return;
      const n = Math.max(12, Math.floor(len / 4));
      const turns = Math.max(2, br.len / 60);
      for (let strand = 0; strand < 2; strand++) {
        ctx.beginPath();
        for (let k = 0; k <= n; k++) {
          const s = (len * k) / n;
          const at = pointAt(br, s);
          const env = Math.sin((Math.PI * s) / br.len);
          const off = amp * env * Math.sin((s / br.len) * turns * TAU + time * 0.6 + strand * Math.PI);
          const x = at.x + Math.cos(at.angle + Math.PI / 2) * off;
          const y = at.y + Math.sin(at.angle + Math.PI / 2) * off;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(strand === 0 ? COL.orange : COL.ink, 0.95 * alpha);
        ctx.lineWidth = px(2.4);
        ctx.stroke();
      }
    }

    function drawLink(l: Link, p: number, time: number) {
      const gl = growthOf(l, p);
      if (gl <= 0.002) return;
      const alpha = linkAlpha(l, p);
      if (alpha < 0.01) return;
      const st = reinforce(l, p);
      const col = linkColor(l);
      ctx.globalAlpha = alpha;
      if (l.kind === "gap" && p < TL.gapClose[0]) ctx.setLineDash([px(5), px(5)]);
      let width = px(1.7 + 0.9 * st);
      let a = 0.78;
      if (l.kind === "bond") {
        const s = smooth(TL.emotion[0] + 0.01, TL.emotion[1], p);
        // erst ein dünner Strang, aus dem der Zopf wird
        strokeBr(l.br, gl, px(2 * (1 - 0.6 * s)), rgba(COL.orangeDeep, 0.85 * (1 - 0.7 * s)));
        braid(l.br, gl, px(1.5 + 3.5 * s), time, s);
        ctx.globalAlpha = 1;
        return;
      }
      if (l.kind === "tract") {
        const t = trace(p);
        strokeBr(l.br, gl, px(4 + 9 * t), rgba(COL.orangePale, 0.55 + 0.4 * t));
        width = px(1.8 + 3.8 * t);
        a = 0.5 + 0.5 * t;
      } else if (l.kind === "knowledge") {
        const t = 0.4 + 0.6 * trace(p);
        width = px(1.6 + 2.2 * t);
        a = 0.6 + 0.3 * t;
      }
      strokeBr(l.br, gl, width, rgba(col, a));
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    function drawPulses(l: Link, p: number) {
      const br = l.br;
      if (br.len < 4) return;
      const alpha = linkAlpha(l, p);
      if (alpha < 0.05) return;
      const tail = Math.min(46, br.len * 0.3);
      const one = (t: number, dir: 1 | -1) => {
        const u = (p - t) / l.dur;
        if (u <= 0 || u >= 1.08) return;
        const s = dir === 1 ? u * (br.len + tail * 0.4) : br.len - u * (br.len + tail * 0.4);
        const g = growthOf(l, p);
        if (g < 0.97 && s > br.len * g) return;
        ctx.globalAlpha = alpha;
        drawComet(ctx, br, s, tail, px(3), COL.orange, COL.orangeLight, 0.9, dir);
        if (s >= 0 && s <= br.len) {
          const at = pointAt(br, s);
          ctx.beginPath();
          ctx.arc(at.x, at.y, px(4), 0, TAU);
          ctx.fillStyle = rgba(COL.cream, 1);
          ctx.fill();
          ctx.strokeStyle = rgba(COL.orange, 1);
          ctx.lineWidth = px(1.8);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      };
      for (const t of l.fwd) one(t, 1);
      for (const t of l.rev) one(t, -1);
    }

    // -----------------------------------------------------------------------
    // Gehirn
    // -----------------------------------------------------------------------

    function drawGlyph(c: Cell, act: number, alpha: number) {
      if (alpha < 0.01) return;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.globalAlpha = alpha;
      if (act > 0.05) drawGlow(ctx, 0, 0, c.r * 3.6, COL.orange, 0.22 * act * alpha);
      ctx.globalAlpha = alpha;
      const tree = rgbStr(mixRgb(COL.paperHi, mixRgb(COL.inkSoft, COL.orange, act), 0.72));
      fillTreeFast(ctx, c.tree, c.tree.maxDist, 1, tree, { polyDepth: 1, minWidth: px(1.1) });
      ctx.beginPath();
      addSomaPath(ctx, c.soma);
      const sg = ctx.createRadialGradient(-c.r * 0.3, -c.r * 0.35, 1, 0, 0, c.r * 1.3);
      sg.addColorStop(0, rgba(mixRgb(COL.orangePale, COL.orangeLight, 0.5 + 0.5 * act), 1));
      sg.addColorStop(1, rgba(mixRgb(COL.orangeLight, COL.orange, 0.25 + 0.75 * act), 1));
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.lineWidth = px(1.4);
      ctx.strokeStyle = rgba(INK, 0.85);
      ctx.stroke();
      const n = c.soma.nucleus;
      ctx.beginPath();
      ctx.ellipse(n.x, n.y, n.rx * 0.7, n.ry * 0.7, n.rot, 0, TAU);
      ctx.fillStyle = rgba(mixRgb(COL.rust, INK, 0.35), 0.9);
      ctx.fill();
      ctx.restore();
    }

    function regionFill(path: Path2D | null, ellipse: [number, number, number, number] | null, col: RGB, act: number, a: number) {
      ctx.globalAlpha = a;
      ctx.fillStyle = rgba(col, 0.1 + 0.3 * act);
      if (path) ctx.fill(path);
      else if (ellipse) {
        ctx.beginPath();
        ctx.ellipse(ellipse[0], ellipse[1], ellipse[2], ellipse[3], 0, 0, TAU);
        ctx.fill();
      }
      ctx.lineWidth = px(1.2 + 0.8 * act);
      ctx.strokeStyle = rgba(COL.rust, 0.3 + 0.5 * act);
      if (act <= 0.4) ctx.setLineDash([px(5), px(4)]);
      if (path) ctx.stroke(path);
      else if (ellipse) {
        ctx.beginPath();
        ctx.ellipse(ellipse[0], ellipse[1], ellipse[2], ellipse[3], 0, 0, TAU);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    function drawBrain(p: number, a: number) {
      if (a < 0.01 || !paths || !foldsFine || !foldsMajor || !folia || !hcShape || !meshLines) return;
      const act = { amy: amyAct(p), hc: hcAct(p), pfc: pfcAct(p) };
      // warmer Grund hinter dem Gehirn (wie "Restwärme" hinter der Illustration)
      ctx.globalAlpha = a;
      drawGlow(ctx, 0, -20, 1100, COL.orange, 0.3);
      ctx.globalAlpha = a;
      // Kleinhirn (mit Blättchen) und Hirnstamm hinter der Hemisphäre
      ctx.fillStyle = rgba(mixRgb(COL.orangePale, COL.orangeLight, 0.35), 0.96);
      ctx.fill(paths.cerebellum);
      ctx.fill(paths.stem);
      ctx.save();
      ctx.clip(paths.cerebellum);
      ctx.strokeStyle = rgba(INK, 0.16);
      ctx.lineWidth = px(1);
      ctx.stroke(folia);
      ctx.restore();
      ctx.lineWidth = px(1.5);
      ctx.strokeStyle = rgba(INK, 0.6);
      ctx.stroke(paths.cerebellum);
      ctx.stroke(paths.stem);
      // Hemisphäre
      const bg = ctx.createLinearGradient(-640, -560, 560, 420);
      bg.addColorStop(0, "rgba(255,240,222,0.98)");
      bg.addColorStop(1, "rgba(246,170,110,0.72)");
      ctx.fillStyle = bg;
      ctx.fill(paths.cerebrum);
      ctx.save();
      ctx.clip(paths.cerebrum);
      // feines Netz und Furchen
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = rgba(COL.orange, 0.5);
      ctx.lineWidth = px(1.1);
      ctx.stroke(meshLines);
      ctx.fillStyle = rgba(COL.orangeDeep, 0.7);
      ctx.beginPath();
      for (const q of meshPts) {
        ctx.moveTo(q[0] + px(1.9), q[1]);
        ctx.arc(q[0], q[1], px(1.9), 0, TAU);
      }
      ctx.fill();
      ctx.strokeStyle = rgba(COL.rust, 0.2);
      ctx.lineWidth = px(1.2);
      ctx.stroke(foldsFine);
      ctx.strokeStyle = rgba(INK, 0.28);
      ctx.lineWidth = px(2);
      ctx.stroke(foldsMajor);
      ctx.restore();
      // Umriss wie die Tigerstreifen: dunkles Braun
      ctx.strokeStyle = rgba(INK, 0.78);
      ctx.lineWidth = px(2.2);
      ctx.stroke(paths.cerebrum);
      ctx.globalAlpha = 1;

      // Areale: weiche Flächen, die mit der Aktivität kräftiger werden
      regionFill(null, [PFC.x, PFC.y, PFC.rx * 0.88, PFC.ry * 0.9], COL.orangeLight, act.pfc, a);
      regionFill(null, [AMYGDALA.x, AMYGDALA.y, AMYGDALA.r * 1.25, AMYGDALA.r * 1.05], COL.orangeDeep, act.amy, a);
      regionFill(hcShape, null, COL.orange, act.hc, a);

      for (const c of W.pfc) drawGlyph(c, act.pfc, a);
      for (const c of W.amy) drawGlyph(c, act.amy, a);
      for (const c of W.hc) drawGlyph(c, act.hc, a);

      // Ringe um die Amygdala, wenn die Emotion einsetzt
      for (const e of [TL.emotion[0] + 0.02, TL.emotion[0] + 0.06]) {
        const u = (p - e) / 0.05;
        if (u > 0 && u < 1) {
          ctx.globalAlpha = a;
          ctx.strokeStyle = rgba(COL.orangeDeep, 0.55 * (1 - u));
          ctx.lineWidth = px(2);
          ctx.beginPath();
          ctx.arc(AMYGDALA.x, AMYGDALA.y, 30 + 80 * u, 0, TAU);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }

    // -----------------------------------------------------------------------
    // Begriffsnetz
    // -----------------------------------------------------------------------

    function drawNodes(p: number, cam: Cam) {
      const na = netAlpha(p);
      if (na < 0.01) return;
      const ripe = smooth(TL.ripe[0], TL.ripe[1], p);
      const hubC = toScreen(cam, W.hub.x, W.hub.y);
      const r0 = compact ? 7 : 8.5;
      const labelFont = `italic 500 ${compact ? 12.5 : 15}px ${SERIF}`;
      const zoomVis = smooth(0.15, 0.3, cam.s) * (1 - smooth(TL.pull[0] + 0.01, TL.pull[0] + 0.035, p)) * (portrait ? 1 - smooth(TL.transfer[0] - 0.01, TL.transfer[0] + 0.02, p) : 1) * (shortLand ? 1 - smooth(TL.say[1][0], TL.say[1][0] + 0.02, p) : 1);
      const wordMidY = wordBase - wordFs * 0.3;
      for (const n of W.nodes) {
        const start = n.arrive - 0.05;
        const alpha = smooth(start, start + 0.012, p) * na;
        if (alpha < 0.01) continue;
        let sp = toScreen(cam, n.x, n.y);
        const glide = smoother(start, n.arrive, p);
        if (glide < 1) {
          // das Bruchstück löst sich vom Wort und gleitet an seinen Platz
          const ox = wordX0 + n.from * wordW;
          const oy = wordMidY;
          const gx = lerp(ox, sp.x, glide);
          const gy = lerp(oy, sp.y, glide) - Math.sin(Math.PI * glide) * 26;
          ctx.strokeStyle = rgba(COL.orangeLight, 0.4 * alpha * (1 - glide));
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(gx, gy);
          ctx.stroke();
          sp = { x: gx, y: gy };
        }
        let first = firstOf.get(n);
        if (first === undefined) {
          first = firstLink(n);
          firstOf.set(n, first);
        }
        const joined = smooth(first, first + 0.04, p);
        const flash = flashOf(n.events, p);
        // Impuls: ein ruhiger Ring
        if (flash > 0.02) {
          ctx.strokeStyle = rgba(COL.orange, 0.5 * flash * alpha);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r0 + 3 + 10 * (1 - flash), 0, TAU);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r0, 0, TAU);
        ctx.fillStyle = rgba(mixRgb(COL.cream, COL.orange, joined), alpha);
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = rgba(mixRgb(COL.orangeLight, INK, ripe * 0.85), alpha);
        ctx.stroke();
        if (joined > 0.5) {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r0 * 0.32, 0, TAU);
          ctx.fillStyle = rgba(COL.cream, alpha * joined);
          ctx.fill();
        }
        // Beschriftung nach außen, weg vom Kern
        const la = smooth(n.arrive - 0.004, n.arrive + 0.02, p) * na * zoomVis;
        if (la > 0.01) {
          let dx = sp.x - hubC.x;
          let dy = sp.y - hubC.y;
          const d = Math.hypot(dx, dy) || 1;
          dx /= d;
          dy /= d;
          const align: CanvasTextAlign = dx > 0.35 ? "left" : dx < -0.35 ? "right" : "center";
          const ox = align === "left" ? r0 + 8 : align === "right" ? -(r0 + 8) : 0;
          const oy = Math.abs(dx) <= 0.35 ? (dy >= 0 ? 1 : -1) * (r0 + 11) : dy * 4;
          ctx.globalAlpha = la;
          const lines = compact ? wrap(n.word, labelFont, 88) : [n.word];
          const lh = 15;
          const base = sp.y + oy - (Math.abs(dx) > 0.35 ? ((lines.length - 1) * lh) / 2 : oy < 0 ? (lines.length - 1) * lh : 0);
          lines.forEach((ln, li) => text(ln, sp.x + ox, base + li * lh, labelFont, rgba(INK, 0.95), align, { halo: PAPER_HALO, haloWidth: 5 }));
          ctx.globalAlpha = 1;
        }
      }
      // Kern: der Begriff kehrt zurück
      const ha = smooth(TL.hub[0] - 0.004, TL.hub[0] + 0.02, p) * na;
      if (ha > 0.01) {
        const flash = flashOf(W.hub.events, p);
        ctx.beginPath();
        ctx.arc(hubC.x, hubC.y, 14 + 4 * flash, 0, TAU);
        ctx.fillStyle = rgba(INK, ha);
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = rgba(COL.orange, ha);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hubC.x, hubC.y, 4.5, 0, TAU);
        ctx.fillStyle = rgba(COL.cream, ha);
        ctx.fill();
        ctx.globalAlpha = ha * zoomVis;
        text(WORD, hubC.x, hubC.y + 30, `italic 500 ${compact ? 15 : 19}px ${SERIF}`, rgba(INK, 1), "center", { halo: PAPER_HALO, haloWidth: 6 });
        ctx.globalAlpha = 1;
      }
    }

    function drawGapMarker(p: number, cam: Cam, time: number) {
      const a = smooth(TL.gapTry[0], TL.gapTry[0] + 0.012, p) * netAlpha(p);
      const open = a * (1 - smooth(TL.gapClose[0], TL.gapClose[1] + 0.01, p));
      const done = smooth(TL.gapClose[1], TL.gapClose[1] + 0.014, p) * (1 - smooth(TL.ripe[1], TL.ripe[1] + 0.03, p)) * netAlpha(p);
      const zoomVis = smooth(0.15, 0.3, cam.s);
      const l = W.gap;
      const m = pointAt(l.br, l.br.len * 0.5);
      const ps = toScreen(cam, m.x, m.y);
      const r = compact ? 9 : 11;
      if (open > 0.01 && zoomVis > 0.01) {
        ctx.globalAlpha = open * zoomVis;
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, r * (1 + 0.06 * Math.sin(time * 3)), 0, TAU);
        ctx.fillStyle = rgba(COL.orange, 1);
        ctx.fill();
        text("?", ps.x, ps.y + 0.5, `700 ${compact ? 13 : 15}px ${SERIF}`, rgba(COL.cream, 1), "center");
        ctx.globalAlpha = 1;
      }
      if (done > 0.01 && zoomVis > 0.01) {
        ctx.globalAlpha = done * zoomVis;
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, r, 0, TAU);
        ctx.fillStyle = rgba(INK, 1);
        ctx.fill();
        ctx.strokeStyle = rgba(COL.cream, 1);
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(ps.x - r * 0.42, ps.y + 0.5);
        ctx.lineTo(ps.x - r * 0.1, ps.y + r * 0.36);
        ctx.lineTo(ps.x + r * 0.46, ps.y - r * 0.34);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    function drawSituations(p: number, cam: Cam) {
      const vis = smooth(TL.transfer[0] + 0.004, TL.transfer[0] + 0.03, p) * (1 - smooth(TL.outro[0], TL.outro[0] + 0.025, p));
      if (vis < 0.01) return;
      const font = `italic 500 ${compact ? 12.5 : 15}px ${SERIF}`;
      W.situations.forEach((c, i) => {
        const ps = toScreen(cam, c.x, c.y);
        const a = vis * smooth(TL.transfer[0] + i * 0.012, TL.transfer[0] + i * 0.012 + 0.02, p);
        if (a < 0.01) return;
        const flash = flashOf(c.events, p);
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, (compact ? 8 : 10) + 2 * flash, 0, TAU);
        ctx.fillStyle = rgba(COL.cream, 1);
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = rgba(COL.orange, 1);
        ctx.stroke();
        const lines = wrap(c.label, font, compact ? 84 : 170);
        lines.forEach((ln, li) => text(ln, ps.x, ps.y + (compact ? 22 : 26) + li * (compact ? 15 : 18), font, rgba(INK, 1), "center", { halo: PAPER_HALO, haloWidth: 5 }));
        ctx.globalAlpha = 1;
      });
      ctx.globalAlpha = vis;
      chip(labels.newContext.toUpperCase(), fullBox.x0 + 4, visBox.y0 + 8, "#FFF9F1", rgba(COL.orange, 0.96), compact ? 8.5 : 9.5);
      ctx.globalAlpha = 1;
    }

    /** Beschriftung eines Areals: Linie vom Weltpunkt zum Text. */
    function callout(cam: Cam, wx: number, wy: number, dx: number, dy: number, title: string, sub: string, vis: number) {
      if (vis < 0.01) return;
      const a = toScreen(cam, wx, wy);
      const bx = a.x + dx;
      const by = a.y + dy;
      ctx.globalAlpha = vis;
      ctx.strokeStyle = rgba(INK, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(a.x, a.y, 2.6, 0, TAU);
      ctx.fillStyle = rgba(INK, 0.9);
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
      text(title, tx, by - 7, tf, rgba(INK, 1), al, { halo: PAPER_HALO });
      text(sub, tx, by + 9, sf, rgba(COL.rust, 1), al, { spacing: "1.3px", halo: PAPER_HALO });
      ctx.globalAlpha = 1;
    }

    // -----------------------------------------------------------------------
    // Wort
    // -----------------------------------------------------------------------

    /** Zwei Fäden, zwei Bedeutungen: Wissen (Orange) und Emotion (Tintenbraun). Nur solange die Emotion im Bild ist. */
    function drawLegend(p: number) {
      const vis = smooth(TL.emotion[0], TL.emotion[0] + 0.02, p) * (1 - smooth(TL.toPfc[0], TL.toPfc[1], p));
      if (vis < 0.01) return;
      const x = visBox.x0 + 14;
      const y = visBox.y0 + 10;
      ctx.globalAlpha = vis;
      let cx = x;
      for (const [col, label] of [
        [COL.orange, labels.knowledge],
        [COL.ink, labels.emotion],
      ] as Array<[RGB, string]>) {
        ctx.strokeStyle = rgba(col, 1);
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx + 22, y);
        ctx.stroke();
        const f = `600 ${compact ? 9 : 10}px ${MONO}`;
        text(label.toUpperCase(), cx + 30, y, f, rgba(INK, 0.9), "left", { spacing: "1.2px", halo: PAPER_HALO });
        cx += 30 + tw(label.toUpperCase(), f) + label.length * 1.2 + 24;
      }
      ctx.globalAlpha = 1;
    }

    function drawWord(p: number) {
      const intro = 1 - smooth(TL.scatter[0] + 0.02, TL.scatter[1], p);
      const back = smooth(TL.outro[0] + 0.012, TL.outro[1] - 0.012, p);
      if (intro < 0.01 && back < 0.01) return;
      const split = smoother(TL.split[0], TL.split[1], p) * intro;
      const n = WORD.length;
      ctx.font = `500 ${wordFs}px ${SERIF}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      for (let i = 0; i < n; i++) {
        const left = i < WORD_SPLIT;
        const t0 = TL.scatter[0] + (i / n) * (TL.scatter[1] - TL.scatter[0]) * 0.4;
        const gone = smooth(t0, t0 + 0.025, p);
        const a = Math.max(1 - gone, 0) * intro + back;
        if (a < 0.01) continue;
        ctx.globalAlpha = clamp(a);
        ctx.fillStyle = rgba(INK, 1);
        ctx.fillText(WORD[i], letterX[i] + (left ? -1 : 1) * split * wordFs * 0.12, wordBase);
      }
      ctx.globalAlpha = 1;

      // Herkunft des Wortes: zwei Hälften, zwei Bedeutungen
      const eA = smooth(TL.split[0] + 0.008, TL.split[0] + 0.035, p) * (1 - smooth(TL.scatter[0] + 0.01, TL.scatter[0] + 0.04, p));
      if (eA > 0.01) {
        const parts: Array<[number, number, (typeof WORD_PARTS)[number], number]> = [
          [letterX[0], letterX[WORD_SPLIT] - wordFs * 0.02, WORD_PARTS[0], -1],
          [letterX[WORD_SPLIT] + wordFs * 0.02, wordX0 + wordW, WORD_PARTS[1], 1],
        ];
        for (const [x0, x1, part, dir] of parts) {
          const sh = dir * split * wordFs * 0.12;
          const y = wordBase + wordFs * 0.2;
          ctx.globalAlpha = eA;
          ctx.strokeStyle = rgba(COL.orange, 0.9);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x0 + sh, y);
          ctx.lineTo(x0 + sh, y + 7);
          ctx.lineTo(x1 + sh, y + 7);
          ctx.lineTo(x1 + sh, y);
          ctx.stroke();
          const cx = (x0 + x1) / 2 + sh;
          text(part.greek, cx, y + 28, `italic 500 ${compact ? 16 : 21}px ${SERIF}`, rgba(INK, 1), "center");
          text(part.gloss, cx, y + (compact ? 47 : 53), `600 ${compact ? 9.5 : 11}px ${MONO}`, rgba(COL.rust, 1), "center", { spacing: "1.2px" });
          ctx.globalAlpha = 1;
        }
      }
      // Schluss: eine ruhige orange Linie unter dem Wort
      if (back > 0.01) {
        ctx.globalAlpha = back;
        ctx.strokeStyle = rgba(COL.orange, 1);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wordX0, wordBase + wordFs * 0.18);
        ctx.lineTo(wordX0 + wordW * back, wordBase + wordFs * 0.18);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    function drawMeaning(p: number) {
      const base = wordBase + wordFs * (portrait ? 0.62 : 0.55);
      const fs = compact ? Math.min(25, w * 0.064) : Math.min(34, w * 0.024);
      const font = `italic 500 ${fs}px ${SERIF}`;
      const gap = fs * 1.1;
      const items = MEANING.map((m, i) => ({ m, a: smooth(TL.lines[i] - 0.006, TL.lines[i] + 0.01, p) }));
      if (items[0].a < 0.01) return;
      const caption = `${WORD_PARTS[0].greek} + ${WORD_PARTS[1].greek}  =  the people hold the power`;
      const capFont = `italic 500 ${compact ? 13 : 15}px ${SERIF}`;
      if (portrait) {
        items.forEach((it, i) => {
          ctx.globalAlpha = it.a;
          text(it.m, w / 2, base + i * fs * 1.35, font, rgba(INK, 0.95), "center");
        });
        ctx.globalAlpha = items[2].a;
        text(caption, w / 2, base + 3 * fs * 1.35 + 8, capFont, rgba(COL.rust, 0.9), "center");
      } else {
        const widths = items.map((it) => tw(it.m, font));
        const total = widths.reduce((s, q) => s + q, 0) + gap * 2;
        let x = w / 2 - total / 2;
        items.forEach((it, i) => {
          ctx.globalAlpha = it.a;
          text(it.m, x, base, font, i === 2 ? rgba(COL.orangeDeep, 1) : rgba(INK, 0.95), "left");
          x += widths[i] + gap;
        });
        ctx.globalAlpha = items[2].a;
        text(caption, w - clamp(w * 0.045, 16, 64), base + fs * 1.3, capFont, rgba(COL.rust, 0.9), "right");
      }
      ctx.globalAlpha = 1;
    }

    // -----------------------------------------------------------------------
    // Karten (Englisch): Erklärstufen, Projekt, Abruffragen
    // -----------------------------------------------------------------------

    const bodyFont = () => `italic 500 ${compact ? 14 : 16.5}px ${SERIF}`;

    /** Ein- und Ausblenden eines Fensters [a, b] des Fortschritts. */
    const win = (p: number, a: number, b: number, inLen = 0.012, outLen = 0.01) => smooth(a - inLen, a + 0.004, p) * (1 - smooth(b - outLen, b, p));

    /** Karte auf die verfügbare Höhe einpassen: zu hoher Inhalt schrumpft als Ganzes. */
    function fitCard(box: Box, contentH: number, fn: (cw: number) => void, vis: number) {
      const k = clamp((box.y1 - box.y0) / contentH, shortLand ? 0.58 : 0.7, 1);
      ctx.save();
      ctx.translate(box.x0, box.y0 + (1 - vis) * 8);
      ctx.scale(k, k);
      ctx.globalAlpha = vis;
      fn((box.x1 - box.x0) / k);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    function drawAudienceCards(p: number) {
      EXPLANATIONS.forEach((ex, k) => {
        const [a, b] = TL.say[k];
        const vis = win(p, a, b);
        if (vis < 0.01) return;
        const pad = compact ? 14 : 18;
        const font = bodyFont();
        const note = k === 1 ? GAP.question : k === 2 ? GAP.answer : "";
        const lh = compact ? 19 : 23;
        const measureW = cardBox.x1 - cardBox.x0 - pad * 2;
        const lines = wrap(ex.quote, font, measureW);
        const noteLines = note ? wrap(note, font, measureW) : [];
        const headH = compact ? 38 : 44;
        const ch = pad + headH + lines.length * lh + (noteLines.length ? 10 + noteLines.length * lh : 0) + pad - 2;
        fitCard(
          cardBox,
          ch,
          (cw) => {
            card(0, 0, cw, ch, 14);
            person(k as 0 | 1 | 2, pad + 17, pad + 17, 17, INK, 1);
            chip(labels.audience[k].toUpperCase(), pad + 44, pad + 17, "#FFF9F1", rgba(COL.orange, 0.96), compact ? 8.5 : 9.5);
            revealed(lines, pad, pad + headH + lh * 0.5, lh, font, INK, clamp((p - a - 0.004) / ((b - a) * 0.6)), 1);
            if (noteLines.length) {
              // Lücke beim Erwachsenen, Schluss beim Professor
              const ng = k === 1 ? smooth(TL.gapTry[0], TL.gapTry[0] + 0.02, p) : smooth(TL.gapClose[0] - 0.006, TL.gapClose[1], p);
              revealed(noteLines, pad, pad + headH + lines.length * lh + 10 + lh * 0.5, lh, font, k === 1 ? COL.orangeDeep : COL.rust, ng, 1);
            }
          },
          vis,
        );
      });
    }

    function drawProjectCard(p: number) {
      const vis = win(p, TL.pull[0] + 0.014, portrait ? TL.dive[0] - 0.012 : TL.emotion[1], 0.014, 0.018);
      if (vis < 0.01) return;
      const box = portrait ? projectBox : cardBox;
      const pad = compact ? 14 : 20;
      const lh = compact ? 17 : 20;
      const bfont = `italic 500 ${compact ? 12.5 : 14}px ${SERIF}`;
      const regular = `500 ${compact ? 12.5 : 14}px ${SERIF}`;
      const measureW = box.x1 - box.x0 - pad * 2;
      const setting = wrap(PROJECT.setting, bfont, measureW);
      const conds = PROJECT.conditions.map((c) => wrap(c, regular, measureW - 18));
      const task = wrap(compact || shortLand ? PROJECT.taskShort : PROJECT.task, regular, measureW);
      const condLines = conds.reduce((s, c) => s + c.length, 0);
      const ch = pad + 24 + (compact ? 26 : 34) + setting.length * lh + 16 + 18 + condLines * lh + conds.length * 4 + 16 + 18 + task.length * lh + pad;
      const k = clamp((p - TL.pull[0] - 0.014) / 0.06);
      fitCard(
        box,
        ch,
        (cw) => {
          card(0, 0, cw, ch, 14, COL.orange);
          let y = pad + 8;
          chip(`${labels.project.toUpperCase()} · ${PROJECT.minutes} MIN`, pad, y, "#FFF9F1", rgba(COL.orange, 0.96), compact ? 8.5 : 9.5);
          y += compact ? 26 : 34;
          text(PROJECT.title, pad, y, `500 ${compact ? 17 : 21}px ${SERIF}`, rgba(INK, 1), "left");
          y += compact ? 16 : 20;
          revealed(setting, pad, y + lh * 0.5, lh, bfont, COL.inkSoft, clamp(k * 5), 1);
          y += setting.length * lh + 16;
          text(labels.conditions.toUpperCase(), pad, y, `600 ${compact ? 8.5 : 9.5}px ${MONO}`, rgba(COL.rust, clamp(k * 5 - 0.5)), "left", { spacing: "1.2px" });
          y += 18;
          conds.forEach((lines, i) => {
            const ca = clamp(k * 3.2 - 0.4 - i * 0.28);
            ctx.fillStyle = rgba(COL.orange, ca);
            ctx.fillRect(pad, y + lh * 0.5 - 3, 6, 6);
            revealed(lines, pad + 16, y + lh * 0.5, lh, regular, INK, ca, 1);
            y += lines.length * lh + 4;
          });
          y += 16;
          text(labels.task.toUpperCase(), pad, y, `600 ${compact ? 8.5 : 9.5}px ${MONO}`, rgba(COL.rust, clamp(k * 3 - 1.6)), "left", { spacing: "1.2px" });
          y += 18;
          revealed(task, pad, y + lh * 0.5, lh, regular, INK, clamp(k * 2 - 0.9), 1);
        },
        vis,
      );
    }

    function drawRecallCard(p: number) {
      const n = TL.rounds.length;
      for (let r = 0; r < n; r++) {
        const t = TL.rounds[r];
        const a = t - 0.014;
        const b = r === n - 1 ? TL.transfer[0] - 0.004 : TL.rounds[r + 1] - 0.012;
        const vis = win(p, a, b, 0.01, 0.012);
        if (vis < 0.01) continue;
        const round = RECALL[r];
        const pad = compact ? 14 : 18;
        const lh = compact ? 19 : 23;
        const font = bodyFont();
        const qFont = `500 ${compact ? 15 : 17}px ${SERIF}`;
        const measureW = cardBox.x1 - cardBox.x0 - pad * 2;
        const q = wrap(round.question, qFont, measureW);
        const an = wrap(round.answer, font, measureW);
        const ch = pad + 30 + q.length * lh + 10 + an.length * lh + 34 + pad - 4;
        const found = smooth(t + 0.03, t + 0.046, p);
        const qk = clamp((p - a - 0.006) / 0.02);
        fitCard(
          cardBox,
          ch,
          (cw) => {
            card(0, 0, cw, ch, 14);
            chip(`${labels.question.toUpperCase()} · ${labels.round.toUpperCase()} ${round.round}`, pad, pad + 9, "#FFF9F1", rgba(COL.orange, 0.96), compact ? 8 : 9.5);
            revealed(q, pad, pad + 32 + lh * 0.5, lh, qFont, INK, qk, 1);
            revealed(an, pad, pad + 32 + q.length * lh + 10 + lh * 0.5, lh, font, COL.rust, found, 1);
            // wachsende Abstände zwischen den Runden
            const ty = ch - pad - 12;
            const x0 = pad + 4;
            const x1 = cw - pad - 4;
            ctx.strokeStyle = rgba(COL.rust, 0.25);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x0, ty);
            ctx.lineTo(x1, ty);
            ctx.stroke();
            RECALL.forEach((rd, i) => {
              const xx = lerp(x0, x1, [0, 0.28, 1][i]);
              const done = i < r || (i === r && found > 0.5);
              ctx.beginPath();
              ctx.arc(xx, ty, i === r ? 5 : 3.6, 0, TAU);
              ctx.fillStyle = done ? rgba(COL.orange, 1) : i === r ? rgba(COL.orangeLight, 1) : rgba(COL.rust, 0.3);
              ctx.fill();
              text(rd.round, xx, ty - 13, `600 ${compact ? 8.5 : 9}px ${MONO}`, i === r ? rgba(INK, 1) : rgba(COL.rust, 0.55), "center");
            });
            text(labels.spacing.toUpperCase(), x1, ty + 14, `600 ${compact ? 7.5 : 8.5}px ${MONO}`, rgba(COL.rust, 0.7), "right", { spacing: "1.1px" });
          },
          vis,
        );
      }
    }

    // -----------------------------------------------------------------------
    // Hauptzeichnung
    // -----------------------------------------------------------------------

    function paintPaper() {
      screenMode();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#EFE0CC";
      ctx.fillRect(0, 0, w, h);
      // weicher Lichtfleck – der Radius endet vor dem oberen und unteren Rand, dort liegt flaches #EFE0CC
      ctx.save();
      ctx.translate(w / 2, h * 0.46);
      ctx.scale(portrait ? 1 : 1.7, 1);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 0.46);
      g.addColorStop(0, rgbStr(COL.paperHi));
      g.addColorStop(1, rgbStr(COL.paper));
      ctx.fillStyle = g;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      ctx.restore();
    }

    function draw(p: number, time: number, frame: number) {
      const cam = camAt(p);
      S = cam.s;
      updateNodes(p, time);
      updateLinks(p);
      paintPaper();

      // ---- Weltebene ----
      setWorld(cam);
      drawBrain(p, brainAlpha(p));
      for (const l of W.links) drawLink(l, p, time);
      for (const l of W.links) {
        if (l.fwd.length + l.rev.length > 0) drawPulses(l, p);
      }

      // ---- Bildschirmebene ----
      screenMode();
      drawNodes(p, cam);
      drawGapMarker(p, cam, time);
      drawSituations(p, cam);

      // Beschriftungen der Areale: die Abstände wachsen mit dem Zoom
      const rs = (portrait ? smooth(TL.dive[0] - 0.004, TL.dive[0] + 0.02, p) : smooth(TL.pull[1] - 0.012, TL.pull[1] + 0.02, p)) * (1 - smooth(TL.transfer[0] - 0.01, TL.transfer[0] + 0.02, p));
      const regionVis = (a: number, b: number) => rs * smooth(a, a + 0.016, p) * (1 - smooth(b - 0.016, b, p));
      const kk = clamp(0.6 + 0.5 * S, 0.8, 1.5);
      const hcRight = smooth(TL.toPfc[0], TL.toPfc[1], p);
      const hcTail = hippocampusAt(lerp(0.5, 0.9, hcRight));
      callout(cam, hcTail.x, hcTail.y + lerp(12, -4, hcRight), lerp(0, 56 * kk, hcRight), lerp((portrait ? 50 : 66) * kk, -22 * kk, hcRight), labels.hippocampus, labels.hippocampusSub, regionVis(TL.pull[1], TL.transfer[0]));
      callout(cam, AMYGDALA.x - 30, AMYGDALA.y - 26, -78 * kk, -44 * kk, labels.amygdala, labels.amygdalaSub, regionVis(TL.pull[1], TL.toPfc[1]));
      callout(cam, PFC.x - 120, PFC.y - 10, -66 * kk, -26 * kk, labels.prefrontal, labels.prefrontalSub, regionVis(TL.toPfc[0], TL.transfer[0]));

      // Verstärkung durch Emotion: ein Wort an der Verbindung
      const sv = smooth(TL.emotion[0] + 0.03, TL.emotion[0] + 0.06, p) * (1 - smooth(TL.toPfc[0], TL.toPfc[1], p)) * brainAlpha(p);
      if (sv > 0.01) {
        const mid = pointAt(W.bond.br, W.bond.br.len * 0.5);
        const ps = toScreen(cam, mid.x, mid.y);
        text(labels.strengthens.toUpperCase(), ps.x + 4, ps.y - 20 * kk, `600 ${compact ? 8.5 : 9.5}px ${MONO}`, rgba(COL.orangeDeep, sv), "left", { spacing: "1.2px", halo: PAPER_HALO });
      }

      drawLegend(p);
      drawAudienceCards(p);
      drawProjectCard(p);
      drawRecallCard(p);
      drawWord(p);
      drawMeaning(p);

      // Papier-Korn (mittelwertfrei, verschiebt den Randton nicht)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawGrain(ctx, canvas.width, canvas.height, 0.4, frame, "soft-light");
      screenMode();
      ctx.globalAlpha = 1;
    }

    return { resize, setInsets, draw };
  };
};
