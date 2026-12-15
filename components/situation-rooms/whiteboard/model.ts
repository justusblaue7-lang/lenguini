/**
 * Whiteboard der Situation Rooms – Datenmodell, Geometrie, Speichern und Zeichnen auf ein Canvas
 * (für den PNG-Export und das Vorschaubild auf dem Whiteboard im 3D-Raum). Ohne React.
 *
 * Koordinaten: Weltpixel. Knoten (Notizen, Formen, Text, Bilder) sind Rechtecke mit linker oberer
 * Ecke (x, y); Verbinder hängen an zwei Knoten; Stiftstriche sind Punktlisten.
 */

export type Shape = "note" | "rect" | "pill" | "ellipse" | "diamond" | "triangle" | "text" | "image";
export type ColorId = "yellow" | "orange" | "pink" | "green" | "blue" | "purple" | "white" | "gray" | "ink" | "none";
export type InkId = "ink" | "orange" | "red" | "blue" | "green" | "purple" | "gray";
export type SizeId = "s" | "m" | "l" | "xl";

export interface BoardNode {
  id: string;
  kind: "node";
  shape: Shape;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: ColorId;
  text: string;
  size: SizeId;
  bold?: boolean;
  /** nur Bilder: Daten-URL (verkleinert) */
  src?: string;
  /** Mitte einer Feynman-Mindmap (das Thema) */
  topic?: boolean;
}

export interface BoardEdge {
  id: string;
  kind: "edge";
  from: string;
  to: string;
  color: InkId;
  curve: "curve" | "straight";
  arrow: boolean;
  dashed?: boolean;
  /** Beschriftung der Verbindung, z. B. „Schwester von“ */
  label?: string;
}

export interface BoardStroke {
  id: string;
  kind: "stroke";
  /** x0, y0, x1, y1, … */
  pts: number[];
  color: InkId;
  width: number;
  /** Textmarker: halbtransparent, breit */
  marker?: boolean;
}

export type BoardItem = BoardNode | BoardEdge | BoardStroke;

export interface View {
  x: number;
  y: number;
  k: number;
}

export interface BoardDoc {
  v: 1;
  items: BoardItem[];
  view?: View;
}

export const EMPTY_DOC: BoardDoc = { v: 1, items: [] };

// ---------------------------------------------------------------------------
// Farben
// ---------------------------------------------------------------------------

export const FILLS: Record<ColorId, { bg: string; line: string; label: [string, string] }> = {
  yellow: { bg: "#FFE68A", line: "#C9A72C", label: ["Gelb", "Yellow"] },
  orange: { bg: "#FFC9A1", line: "#E0763A", label: ["Orange", "Orange"] },
  pink: { bg: "#FFC6D3", line: "#D9637F", label: ["Rosa", "Pink"] },
  green: { bg: "#C9EBC0", line: "#5E9E55", label: ["Grün", "Green"] },
  blue: { bg: "#C3E1F6", line: "#4D8CC0", label: ["Blau", "Blue"] },
  purple: { bg: "#DDCDF6", line: "#8E6BC9", label: ["Lila", "Purple"] },
  white: { bg: "#FFFFFF", line: "#C9C2BA", label: ["Weiß", "White"] },
  gray: { bg: "#ECE7E1", line: "#A69C91", label: ["Grau", "Grey"] },
  ink: { bg: "#1C120C", line: "#1C120C", label: ["Dunkel", "Dark"] },
  none: { bg: "transparent", line: "#1C120C", label: ["Ohne Füllung", "No fill"] },
};
export const NOTE_FILLS: ColorId[] = ["yellow", "orange", "pink", "green", "blue", "purple", "white", "gray"];
export const SHAPE_FILLS: ColorId[] = ["white", "yellow", "orange", "pink", "green", "blue", "purple", "gray", "ink", "none"];

export const INKS: Record<InkId, { c: string; label: [string, string] }> = {
  ink: { c: "#1C120C", label: ["Schwarz", "Black"] },
  orange: { c: "#F26A21", label: ["Orange", "Orange"] },
  red: { c: "#D2453B", label: ["Rot", "Red"] },
  blue: { c: "#2F6FB5", label: ["Blau", "Blue"] },
  green: { c: "#2F8A4C", label: ["Grün", "Green"] },
  purple: { c: "#7A4FC2", label: ["Lila", "Purple"] },
  gray: { c: "#8A8079", label: ["Grau", "Grey"] },
};
export const INK_IDS = Object.keys(INKS) as InkId[];

export const FONT_PX: Record<SizeId, number> = { s: 15, m: 20, l: 28, xl: 44 };

export const SANS_STACK = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

/** Textfarbe auf einer Füllung */
export function textOn(fill: ColorId) {
  return fill === "ink" ? "#FFFFFF" : "#1C120C";
}

// ---------------------------------------------------------------------------
// Erzeugen
// ---------------------------------------------------------------------------

let seq = 0;
export function uid() {
  seq = (seq + 1) % 1e6;
  return `${Date.now().toString(36)}${seq.toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}

export const DEFAULT_SIZE: Record<Shape, [number, number]> = {
  note: [200, 200],
  rect: [240, 140],
  pill: [240, 96],
  ellipse: [240, 150],
  diamond: [220, 180],
  triangle: [220, 180],
  text: [280, 48],
  image: [320, 240],
};

export function makeNode(shape: Shape, cx: number, cy: number, o: Partial<BoardNode> = {}): BoardNode {
  const [w, h] = [o.w ?? DEFAULT_SIZE[shape][0], o.h ?? DEFAULT_SIZE[shape][1]];
  return {
    id: uid(),
    kind: "node",
    shape,
    x: Math.round(cx - w / 2),
    y: Math.round(cy - h / 2),
    w,
    h,
    fill: shape === "note" ? "yellow" : shape === "text" ? "none" : "white",
    text: "",
    size: shape === "text" ? "l" : "m",
    ...o,
  };
}

export function makeEdge(from: string, to: string, o: Partial<BoardEdge> = {}): BoardEdge {
  return { id: uid(), kind: "edge", from, to, color: "ink", curve: "curve", arrow: false, ...o };
}

// ---------------------------------------------------------------------------
// Geometrie
// ---------------------------------------------------------------------------

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const isNode = (i: BoardItem): i is BoardNode => i.kind === "node";
export const isEdge = (i: BoardItem): i is BoardEdge => i.kind === "edge";
export const isStroke = (i: BoardItem): i is BoardStroke => i.kind === "stroke";

export function strokeBox(s: BoardStroke): Box {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < s.pts.length; i += 2) {
    x0 = Math.min(x0, s.pts[i]);
    x1 = Math.max(x1, s.pts[i]);
    y0 = Math.min(y0, s.pts[i + 1]);
    y1 = Math.max(y1, s.pts[i + 1]);
  }
  const p = s.width / 2;
  return { x: x0 - p, y: y0 - p, w: x1 - x0 + p * 2, h: y1 - y0 + p * 2 };
}

export function boxOf(i: BoardItem, byId: Map<string, BoardItem>): Box | null {
  if (isNode(i)) return { x: i.x, y: i.y, w: i.w, h: i.h };
  if (isStroke(i)) return strokeBox(i);
  const a = byId.get(i.from);
  const b = byId.get(i.to);
  if (!a || !b || !isNode(a) || !isNode(b)) return null;
  const p = edgePath(a, b, i.curve);
  const xs = [p.a[0], p.b[0], p.c1[0], p.c2[0]];
  const ys = [p.a[1], p.b[1], p.c1[1], p.c2[1]];
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

export function unionBox(boxes: (Box | null)[]): Box | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const b of boxes) {
    if (!b) continue;
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function contentBox(doc: BoardDoc): Box | null {
  const byId = new Map(doc.items.map((i) => [i.id, i]));
  return unionBox(doc.items.map((i) => boxOf(i, byId)));
}

export const intersects = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Punkt auf dem Rand eines Knotens in Richtung (dx, dy) vom Mittelpunkt aus. */
function boundary(n: BoardNode, dx: number, dy: number): [number, number] {
  const cx = n.x + n.w / 2;
  const cy = n.y + n.h / 2;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const a = n.w / 2;
  const b = n.h / 2;
  let t: number;
  if (n.shape === "ellipse" || n.shape === "pill") {
    t = 1 / Math.sqrt((ux * ux) / (a * a) + (uy * uy) / (b * b));
    if (n.shape === "pill") t = Math.min(t * 1.08, Math.min(a / Math.abs(ux || 1e-9), b / Math.abs(uy || 1e-9)));
  } else if (n.shape === "diamond" || n.shape === "triangle") {
    t = 1 / (Math.abs(ux) / a + Math.abs(uy) / b);
  } else {
    t = Math.min(a / Math.abs(ux || 1e-9), b / Math.abs(uy || 1e-9));
  }
  return [cx + ux * t, cy + uy * t];
}

/** Verbinder: Anfang, Ende und zwei Kontrollpunkte (Bézier; gerade: Kontrollpunkte auf der Linie). */
export function edgePath(a: BoardNode, b: BoardNode, curve: "curve" | "straight") {
  const ac: [number, number] = [a.x + a.w / 2, a.y + a.h / 2];
  const bc: [number, number] = [b.x + b.w / 2, b.y + b.h / 2];
  if (curve === "straight") {
    const p = boundary(a, bc[0] - ac[0], bc[1] - ac[1]);
    const q = boundary(b, ac[0] - bc[0], ac[1] - bc[1]);
    return { a: p, b: q, c1: p, c2: q };
  }
  // Mindmap-Kurve: Ausgang an der Seite, die zur anderen Form zeigt; weich in Achsrichtung
  const dx = bc[0] - ac[0];
  const dy = bc[1] - ac[1];
  // wie in Mindmaps üblich: seitlich andocken, sobald sich die Formen waagerecht nicht überlappen
  const horiz = Math.abs(dx) > (a.w + b.w) / 2 - 8 || Math.abs(dx) / (a.w + b.w) >= Math.abs(dy) / (a.h + b.h);
  let p: [number, number];
  let q: [number, number];
  if (horiz) {
    const s = Math.sign(dx) || 1;
    p = [ac[0] + (s * a.w) / 2, ac[1]];
    q = [bc[0] - (s * b.w) / 2, bc[1]];
    if (a.shape === "ellipse" || a.shape === "diamond" || a.shape === "triangle") p = boundary(a, s, 0);
    if (b.shape === "ellipse" || b.shape === "diamond" || b.shape === "triangle") q = boundary(b, -s, 0);
    const m = Math.max(40, Math.abs(q[0] - p[0]) * 0.5);
    return { a: p, b: q, c1: [p[0] + s * m, p[1]] as [number, number], c2: [q[0] - s * m, q[1]] as [number, number] };
  }
  const s = Math.sign(dy) || 1;
  p = [ac[0], ac[1] + (s * a.h) / 2];
  q = [bc[0], bc[1] - (s * b.h) / 2];
  if (a.shape === "ellipse" || a.shape === "diamond" || a.shape === "triangle") p = boundary(a, 0, s);
  if (b.shape === "ellipse" || b.shape === "diamond" || b.shape === "triangle") q = boundary(b, 0, -s);
  const m = Math.max(40, Math.abs(q[1] - p[1]) * 0.5);
  return { a: p, b: q, c1: [p[0], p[1] + s * m] as [number, number], c2: [q[0], q[1] - s * m] as [number, number] };
}

export function edgeD(a: BoardNode, b: BoardNode, curve: "curve" | "straight") {
  const p = edgePath(a, b, curve);
  if (curve === "straight") return `M${p.a[0]},${p.a[1]} L${p.b[0]},${p.b[1]}`;
  return `M${p.a[0]},${p.a[1]} C${p.c1[0]},${p.c1[1]} ${p.c2[0]},${p.c2[1]} ${p.b[0]},${p.b[1]}`;
}

/** Mitte eines Verbinders (für die Beschriftung) */
export function edgeMid(a: BoardNode, b: BoardNode, curve: "curve" | "straight"): [number, number] {
  const p = edgePath(a, b, curve);
  if (curve === "straight") return [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2];
  return [(p.a[0] + 3 * p.c1[0] + 3 * p.c2[0] + p.b[0]) / 8, (p.a[1] + 3 * p.c1[1] + 3 * p.c2[1] + p.b[1]) / 8];
}

/** Breite der Beschriftung eines Verbinders (Weltpixel, grob – genügt für den Hintergrund) */
export const EDGE_LABEL_PX = 15;

/** Weicher Pfad durch die Punkte eines Stiftstrichs (Mittelpunkte als Stützstellen). */
export function strokeD(pts: number[]) {
  if (pts.length < 4) return pts.length === 2 ? `M${pts[0]},${pts[1]} l0.01,0` : "";
  let d = `M${pts[0]},${pts[1]}`;
  for (let i = 2; i < pts.length - 2; i += 2) {
    const mx = (pts[i] + pts[i + 2]) / 2;
    const my = (pts[i + 1] + pts[i + 3]) / 2;
    d += ` Q${pts[i]},${pts[i + 1]} ${mx},${my}`;
  }
  d += ` L${pts[pts.length - 2]},${pts[pts.length - 1]}`;
  return d;
}

/** Punktabstand zu einem Strich (für den Radierer). */
export function nearStroke(s: BoardStroke, x: number, y: number, r: number) {
  const rr = r + s.width / 2;
  for (let i = 0; i < s.pts.length - 2; i += 2) {
    const ax = s.pts[i];
    const ay = s.pts[i + 1];
    const bx = s.pts[i + 2];
    const by = s.pts[i + 3];
    const vx = bx - ax;
    const vy = by - ay;
    const l2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2));
    if (Math.hypot(ax + vx * t - x, ay + vy * t - y) < rr) return true;
  }
  return s.pts.length === 2 && Math.hypot(s.pts[0] - x, s.pts[1] - y) < rr;
}

/** Punkte ausdünnen (Ramer-Douglas-Peucker), damit Striche klein bleiben. */
export function simplify(pts: number[], eps = 0.8): number[] {
  if (pts.length <= 6) return pts;
  const n = pts.length / 2;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = pts[a * 2];
    const ay = pts[a * 2 + 1];
    const bx = pts[b * 2];
    const by = pts[b * 2 + 1];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let best = -1;
    let dmax = eps;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((by - ay) * pts[i * 2] - (bx - ax) * pts[i * 2 + 1] + bx * ay - by * ax) / len;
      if (d > dmax) {
        dmax = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(Math.round(pts[i * 2] * 10) / 10, Math.round(pts[i * 2 + 1] * 10) / 10);
  return out;
}

// ---------------------------------------------------------------------------
// Speichern (je Raum im Browser)
// ---------------------------------------------------------------------------

/** Ein Board je Raum (Schlüssel = Raum-ID) – oder ein eigenes, z. B. `verlag-<Buch>-figuren` */
const KEY = (room: string) => `lenguini-sr-board-${room}`;

export function loadBoard(room: string): BoardDoc {
  try {
    const raw = window.localStorage.getItem(KEY(room));
    if (!raw) return EMPTY_DOC;
    const d = JSON.parse(raw) as BoardDoc;
    if (d && d.v === 1 && Array.isArray(d.items)) return d;
  } catch {
    /* leer weiter */
  }
  return EMPTY_DOC;
}

/** false, wenn der Speicher voll ist (z. B. zu viele Bilder) */
export function saveBoard(room: string, doc: BoardDoc): boolean {
  try {
    if (!doc.items.length) window.localStorage.removeItem(KEY(room));
    else window.localStorage.setItem(KEY(room), JSON.stringify(doc));
    window.dispatchEvent(new CustomEvent("lenguini-sr-board", { detail: room }));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Auf ein Canvas zeichnen (Export, Vorschau im Raum)
// ---------------------------------------------------------------------------

const imgCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadImg(src: string) {
  let p = imgCache.get(src);
  if (!p) {
    p = new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    });
    imgCache.set(src, p);
  }
  return p;
}

function roundRectPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

export function shapePath(g: CanvasRenderingContext2D, n: BoardNode) {
  const { x, y, w, h } = n;
  switch (n.shape) {
    case "ellipse":
      g.beginPath();
      g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      break;
    case "pill":
      roundRectPath(g, x, y, w, h, h / 2);
      break;
    case "diamond":
      g.beginPath();
      g.moveTo(x + w / 2, y);
      g.lineTo(x + w, y + h / 2);
      g.lineTo(x + w / 2, y + h);
      g.lineTo(x, y + h / 2);
      g.closePath();
      break;
    case "triangle":
      g.beginPath();
      g.moveTo(x + w / 2, y);
      g.lineTo(x + w, y + h);
      g.lineTo(x, y + h);
      g.closePath();
      break;
    case "note":
      roundRectPath(g, x, y, w, h, 4);
      break;
    default:
      roundRectPath(g, x, y, w, h, 12);
  }
}

/** Innenabstand für Text je Form (Anteil von Breite/Höhe). */
export function textInset(n: BoardNode): { x: number; y: number; top?: number } {
  switch (n.shape) {
    case "diamond":
      return { x: n.w * 0.2, y: n.h * 0.2 };
    case "triangle":
      return { x: n.w * 0.22, y: n.h * 0.18, top: n.h * 0.38 };
    case "ellipse":
      return { x: n.w * 0.13, y: n.h * 0.12 };
    case "pill":
      return { x: Math.min(28, n.h / 2), y: 8 };
    case "text":
      return { x: 4, y: 4 };
    default:
      return { x: 16, y: 14 };
  }
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/(\s+)/);
    let line = "";
    for (const w of words) {
      const test = line + w;
      if (g.measureText(test).width > maxW && line.trim()) {
        out.push(line.trimEnd());
        line = w.trimStart();
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

function arrowHead(g: CanvasRenderingContext2D, tip: [number, number], from: [number, number], size: number) {
  const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
  g.beginPath();
  g.moveTo(tip[0], tip[1]);
  g.lineTo(tip[0] - size * Math.cos(a - 0.45), tip[1] - size * Math.sin(a - 0.45));
  g.lineTo(tip[0] - size * Math.cos(a + 0.45), tip[1] - size * Math.sin(a + 0.45));
  g.closePath();
  g.fill();
}

/**
 * Das Board in ein Canvas zeichnen: Inhalt eingepasst (mit Rand). `fit` = Inhalt einpassen; sonst
 * Maßstab 1 ab der linken oberen Ecke des Inhalts. Gibt null zurück, wenn das Board leer ist.
 */
export async function renderBoard(doc: BoardDoc, w: number, h: number, o: { pad?: number; background?: string; grid?: boolean; maxScale?: number } = {}): Promise<HTMLCanvasElement | null> {
  const box = contentBox(doc);
  if (!box) return null;
  const imgs = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    doc.items.filter((i): i is BoardNode => isNode(i) && i.shape === "image" && !!i.src).map(async (n) => imgs.set(n.id, await loadImg(n.src!))),
  );
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d");
  if (!g) return null;
  g.fillStyle = o.background ?? "#FFFFFF";
  g.fillRect(0, 0, w, h);
  const pad = o.pad ?? Math.min(w, h) * 0.06;
  const k = Math.min((w - pad * 2) / Math.max(box.w, 1), (h - pad * 2) / Math.max(box.h, 1), o.maxScale ?? 2.5);
  const ox = (w - box.w * k) / 2 - box.x * k;
  const oy = (h - box.h * k) / 2 - box.y * k;
  if (o.grid) {
    g.fillStyle = "rgba(28,18,12,0.12)";
    const step = 24 * k;
    if (step > 4) for (let x = ((ox % step) + step) % step; x < w; x += step) for (let y = ((oy % step) + step) % step; y < h; y += step) g.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
  }
  g.setTransform(k, 0, 0, k, ox, oy);
  g.lineCap = "round";
  g.lineJoin = "round";
  const byId = new Map(doc.items.map((i) => [i.id, i]));

  // Verbinder unter den Knoten
  for (const e of doc.items) {
    if (!isEdge(e)) continue;
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    if (!a || !b || !isNode(a) || !isNode(b)) continue;
    const p = edgePath(a, b, e.curve);
    const col = INKS[e.color].c;
    g.strokeStyle = col;
    g.fillStyle = col;
    g.lineWidth = 2.5;
    g.setLineDash(e.dashed ? [10, 8] : []);
    g.beginPath();
    g.moveTo(p.a[0], p.a[1]);
    if (e.curve === "straight") g.lineTo(p.b[0], p.b[1]);
    else g.bezierCurveTo(p.c1[0], p.c1[1], p.c2[0], p.c2[1], p.b[0], p.b[1]);
    g.stroke();
    g.setLineDash([]);
    if (e.arrow) arrowHead(g, p.b, e.curve === "straight" ? p.a : p.c2, 14);
  }
  // Beschriftungen der Verbinder
  for (const e of doc.items) {
    if (!isEdge(e) || !e.label?.trim()) continue;
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    if (!a || !b || !isNode(a) || !isNode(b)) continue;
    const [mx, my] = edgeMid(a, b, e.curve);
    g.font = `600 ${EDGE_LABEL_PX}px ${SANS_STACK}`;
    const text = e.label.trim();
    const tw = g.measureText(text).width;
    g.fillStyle = "#FFFFFF";
    g.strokeStyle = INKS[e.color].c;
    g.lineWidth = 1.5;
    roundRectPath(g, mx - tw / 2 - 8, my - 13, tw + 16, 26, 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#1C120C";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, mx, my + 0.5);
  }

  for (const it of doc.items) {
    if (!isNode(it)) continue;
    const n = it;
    if (n.shape === "image") {
      const im = imgs.get(n.id);
      if (im) {
        g.save();
        roundRectPath(g, n.x, n.y, n.w, n.h, 8);
        g.clip();
        g.drawImage(im, n.x, n.y, n.w, n.h);
        g.restore();
      }
      continue;
    }
    const f = FILLS[n.fill];
    if (n.shape === "note") {
      g.save();
      g.shadowColor = "rgba(60,30,15,0.18)";
      g.shadowBlur = 10;
      g.shadowOffsetY = 4;
      g.fillStyle = f.bg;
      shapePath(g, n);
      g.fill();
      g.restore();
    } else if (n.shape !== "text") {
      shapePath(g, n);
      if (n.fill !== "none") {
        g.fillStyle = f.bg;
        g.fill();
      }
      g.strokeStyle = n.fill === "white" || n.fill === "none" ? "#1C120C" : f.line;
      g.lineWidth = 2;
      g.stroke();
    }
    if (n.text) {
      const fs = FONT_PX[n.size];
      const ins = textInset(n);
      g.font = `${n.bold || n.shape === "text" ? 700 : 500} ${fs}px ${SANS_STACK}`;
      g.fillStyle = n.shape === "text" ? "#1C120C" : textOn(n.fill);
      g.textBaseline = "middle";
      g.textAlign = n.shape === "text" ? "left" : "center";
      const lines = wrap(g, n.text, n.w - ins.x * 2);
      const lh = fs * 1.25;
      const top = ins.top ?? 0;
      const cy = n.shape === "text" ? n.y + ins.y + lh / 2 : n.y + top / 2 + n.h / 2 - ((lines.length - 1) * lh) / 2;
      g.save();
      g.beginPath();
      g.rect(n.x, n.y, n.w, n.h + (n.shape === "text" ? lh * 20 : 0));
      g.clip();
      lines.forEach((l, i) => g.fillText(l, n.shape === "text" ? n.x + ins.x : n.x + n.w / 2, cy + i * lh));
      g.restore();
    }
  }

  for (const s of doc.items) {
    if (!isStroke(s)) continue;
    g.strokeStyle = INKS[s.color].c;
    g.globalAlpha = s.marker ? 0.35 : 1;
    g.lineWidth = s.width;
    g.stroke(new Path2D(strokeD(s.pts)));
    g.globalAlpha = 1;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return cv;
}

/** Vorschau des Boards für das Whiteboard im 3D-Raum (null = leer). */
export async function boardPreview(doc: BoardDoc) {
  if (!doc.items.length) return null;
  return renderBoard(doc, 2048, 1366, { pad: 90, maxScale: 2.2 });
}

// ---------------------------------------------------------------------------
// Bilder einfügen: verkleinern, damit das Board in den Browserspeicher passt
// ---------------------------------------------------------------------------

export async function shrinkImage(file: Blob, max = 1280): Promise<{ src: string; w: number; h: number } | null> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k);
    const h = Math.round(bmp.height * k);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d");
    if (!g) return null;
    g.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    let src = cv.toDataURL("image/webp", 0.82);
    if (!src.startsWith("data:image/webp")) src = cv.toDataURL("image/jpeg", 0.82);
    return { src, w, h };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Feynman: freie Assoziationen – das Thema des Raums in der Mitte, ringsum leere Blasen
// ---------------------------------------------------------------------------

export const FEYNMAN_TOPIC: Record<string, [string, string]> = {
  job: ["Mein idealer Job", "My ideal job"],
  frieden: ["Sportstätten in Lengione", "Sports facilities in Lengione"],
  zukunft: ["Lengione 2050", "Lengione 2050"],
  bestseller: ["Meine Geschichte", "My story"],
  studio: ["Meine Serie", "My series"],
  business: ["Meine Produktidee", "My product idea"],
};

export function feynmanItems(room: string, cx: number, cy: number, t: (de: string, en: string) => string, portrait = false, topicOverride?: [string, string]): BoardItem[] {
  const topic = topicOverride ?? FEYNMAN_TOPIC[room] ?? FEYNMAN_TOPIC.business;
  const center = makeNode("ellipse", cx, cy, { w: 300, h: 150, fill: "orange", text: t(...topic), size: "l", bold: true, topic: true });
  const fills: ColorId[] = ["yellow", "blue", "green", "pink", "yellow", "blue"];
  const out: BoardItem[] = [center];
  // sechs leere Blasen auf einer Ellipse um die Mitte – im Hochformat (Handy) stehend
  const [rx, ry, off] = portrait ? [200, 400, 0] : [470, 250, Math.PI / 6];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 6 + off;
    const n = makeNode("pill", cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, { w: portrait ? 190 : 230, h: 80, fill: fills[i], text: "" });
    out.push(n, makeEdge(center.id, n.id, { color: "ink" }));
  }
  return out;
}
