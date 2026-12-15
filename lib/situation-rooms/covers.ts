import type { CoverId } from "./verlag";

/**
 * Zehn Buchumschläge für den Verlag Legerio – flach gezeichnet (keine Verläufe, kein Leuchten),
 * jedes Motiv mit eigener Bildidee und Schrift. Titel und Name passen sich in Größe und Umbruch
 * an. Gezeichnet wird in einem Raster von 600 × 900 (2 : 3); dieselbe Funktion malt die Vorschau
 * im Bedienelement und die Bücher im 3D-Laden. Schriften: selbst gehostet (SIL OFL, siehe
 * public/situation-rooms/fonts/LIZENZEN.txt) – vor dem Zeichnen `loadCoverFonts()` abwarten.
 */

type T2 = { de: string; en: string };

export const COVERS: { id: CoverId; name: T2; spine: string; ink: string }[] = [
  { id: "mond", name: { de: "Mondnacht", en: "Moonlit night" }, spine: "#1E2A47", ink: "#F3E7C9" },
  { id: "wald", name: { de: "Linolwald", en: "Linocut forest" }, spine: "#2C4436", ink: "#EFE6D2" },
  { id: "deko", name: { de: "Art déco", en: "Art deco" }, spine: "#14171B", ink: "#CDAA63" },
  { id: "wellen", name: { de: "Wellen", en: "Waves" }, spine: "#22336A", ink: "#F1E9D6" },
  { id: "leinen", name: { de: "Leinen und Gold", en: "Cloth and gold" }, spine: "#6A1E27", ink: "#D9B465" },
  { id: "bauhaus", name: { de: "Bauhaus", en: "Bauhaus" }, spine: "#ECE4D3", ink: "#1B1B1B" },
  { id: "botanik", name: { de: "Botanik", en: "Botanical" }, spine: "#1D3A31", ink: "#F2EBDD" },
  { id: "gipfel", name: { de: "Gipfel", en: "Summits" }, spine: "#2E4A5E", ink: "#F1DDBB" },
  { id: "krimi", name: { de: "Schlüsselloch", en: "Keyhole" }, spine: "#E8C34E", ink: "#151515" },
  { id: "karte", name: { de: "Schatzkarte", en: "Treasure map" }, spine: "#E9DCBA", ink: "#5A4430" },
];

export const coverOf = (id: CoverId) => COVERS.find((c) => c.id === id) ?? COVERS[0];

// ---------------------------------------------------------------------------
// Schriften
// ---------------------------------------------------------------------------

const FONT_FILES: [string, string, string, string][] = [
  ["SR Playfair", "playfair-700", "700", "normal"],
  ["SR Playfair", "playfair-400-italic", "400", "italic"],
  ["SR Abril", "abril-fatface-400", "400", "normal"],
  ["SR Josefin", "josefin-sans-600", "600", "normal"],
  ["SR Bebas", "bebas-neue-400", "400", "normal"],
  ["SR Cormorant", "cormorant-600", "600", "normal"],
  ["SR Cormorant", "cormorant-500-italic", "500", "italic"],
  ["SR Cinzel", "cinzel-700", "700", "normal"],
];
let fontsP: Promise<void> | null = null;
export function loadCoverFonts(): Promise<void> {
  if (fontsP) return fontsP;
  if (typeof FontFace === "undefined" || typeof document === "undefined") return (fontsP = Promise.resolve());
  fontsP = Promise.all(
    FONT_FILES.map(async ([fam, file, weight, style]) => {
      try {
        const f = new FontFace(fam, `url(/situation-rooms/fonts/${file}.woff2)`, { weight, style });
        await f.load();
        document.fonts.add(f);
      } catch {
        // dann eben die Systemschrift
      }
    }),
  ).then(() => undefined);
  return fontsP;
}

type Font = (px: number) => string;
const F: Record<string, Font> = {
  playfair: (px) => `700 ${px}px 'SR Playfair', Georgia, serif`,
  playfairI: (px) => `italic 400 ${px}px 'SR Playfair', Georgia, serif`,
  abril: (px) => `400 ${px}px 'SR Abril', 'SR Playfair', Georgia, serif`,
  josefin: (px) => `600 ${px}px 'SR Josefin', Futura, 'Century Gothic', sans-serif`,
  bebas: (px) => `400 ${px}px 'SR Bebas', 'Arial Narrow', Impact, sans-serif`,
  cormorant: (px) => `600 ${px}px 'SR Cormorant', Garamond, Georgia, serif`,
  cormorantI: (px) => `italic 500 ${px}px 'SR Cormorant', Garamond, Georgia, serif`,
  cinzel: (px) => `700 ${px}px 'SR Cinzel', 'Trajan Pro', Georgia, serif`,
};

// ---------------------------------------------------------------------------
// Satz
// ---------------------------------------------------------------------------

const W = 600;
const H = 900;

function widthOf(g: CanvasRenderingContext2D, s: string, sp: number) {
  if (!sp) return g.measureText(s).width;
  let w = 0;
  for (const ch of s) w += g.measureText(ch).width + sp;
  return w - sp;
}

/** Text mit Sperrung; `x` ist je nach `align` linker Rand, Mitte oder rechter Rand */
function tracked(g: CanvasRenderingContext2D, s: string, x: number, y: number, sp: number, align: "left" | "center" | "right" = "center") {
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  const w = widthOf(g, s, sp);
  let cx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  if (!sp) {
    g.fillText(s, cx, y);
    return w;
  }
  for (const ch of s) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + sp;
  }
  return w;
}

function wrapWords(g: CanvasRenderingContext2D, s: string, maxW: number, sp: number): string[] | null {
  const ws = s.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of ws) {
    const test = cur ? `${cur} ${w}` : w;
    if (widthOf(g, test, sp) <= maxW) cur = test;
    else {
      if (!cur || widthOf(g, w, sp) > maxW) return null;
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

interface Fit {
  px: number;
  lines: string[];
  sp: number;
}

function fit(g: CanvasRenderingContext2D, text: string, font: Font, o: { maxW: number; lines: number; max: number; min: number; track?: number; upper?: boolean }): Fit {
  const s = (o.upper ? text.toLocaleUpperCase() : text).trim() || " ";
  const tryWrap = (px: number, lines: number): Fit | null => {
    g.font = font(px);
    const sp = (o.track ?? 0) * px;
    const l = wrapWords(g, s, o.maxW, sp);
    return l && l.length <= lines ? { px, lines: l, sp } : null;
  };
  for (let px = o.max; px >= o.min; px -= 1) {
    const f = tryWrap(px, o.lines);
    if (f) return f;
  }
  // zu lang: eine Zeile mehr und etwas kleiner
  const floor = Math.max(9, Math.round(o.min * 0.8));
  for (let px = o.min; px >= floor; px -= 1) {
    const f = tryWrap(px, o.lines + 1);
    if (f) return f;
  }
  // immer noch zu lang: überlange Wörter trennen, Rest mit Auslassungszeichen
  g.font = font(floor);
  const sp = (o.track ?? 0) * floor;
  const lines = hardWrap(g, s, o.maxW, sp);
  const most = o.lines + 1;
  if (lines.length > most) {
    lines.length = most;
    let l = lines[most - 1].replace(/-$/, "");
    while (l.length > 1 && widthOf(g, `${l}…`, sp) > o.maxW) l = l.slice(0, -1).trimEnd();
    lines[most - 1] = `${l}…`;
  }
  return { px: floor, lines, sp };
}

/** Wortweise umbrechen; Wörter, die allein zu breit sind, mit Trennstrich teilen */
function hardWrap(g: CanvasRenderingContext2D, s: string, maxW: number, sp: number) {
  const out: string[] = [];
  let cur = "";
  for (const w of s.split(/\s+/).filter(Boolean)) {
    const test = cur ? `${cur} ${w}` : w;
    if (widthOf(g, test, sp) <= maxW) {
      cur = test;
      continue;
    }
    if (cur) out.push(cur);
    let rest = w;
    while (rest.length > 2 && widthOf(g, rest, sp) > maxW) {
      let k = rest.length - 1;
      while (k > 2 && widthOf(g, `${rest.slice(0, k)}-`, sp) > maxW) k--;
      out.push(`${rest.slice(0, k)}-`);
      rest = rest.slice(k);
    }
    cur = rest;
  }
  if (cur) out.push(cur);
  return out;
}

/** Zeilenblock setzen: `y` ist die Oberkante (anchor "top") oder die Mitte; liefert die Unterkante */
function setBlock(g: CanvasRenderingContext2D, f: Fit, font: Font, x: number, y: number, o: { lh?: number; anchor?: "top" | "middle"; align?: "left" | "center" | "right"; cap?: number } = {}) {
  const lh = (o.lh ?? 1.1) * f.px;
  const cap = (o.cap ?? 0.74) * f.px;
  const hgt = (f.lines.length - 1) * lh + cap;
  const top = o.anchor === "top" ? y : y - hgt / 2;
  g.font = font(f.px);
  f.lines.forEach((l, i) => tracked(g, l, x, top + cap + i * lh, f.sp, o.align ?? "center"));
  return top + hgt;
}

function mark(g: CanvasRenderingContext2D, color: string, y: number, alpha = 1, x = W / 2, align: "left" | "center" | "right" = "center") {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.font = F.josefin(15);
  tracked(g, "LEGERIO", x, y, 15 * 0.42, align);
  g.restore();
}

// ---------------------------------------------------------------------------
// Formen
// ---------------------------------------------------------------------------

function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function poly(g: CanvasRenderingContext2D, pts: number[][]) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

function star4(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  if (s < 1.6) {
    g.fillRect(x - s * 0.7, y - s * 0.7, s * 1.4, s * 1.4);
    return;
  }
  poly(g, [
    [x, y - s * 2.2],
    [x + s * 0.45, y - s * 0.45],
    [x + s * 2.2, y],
    [x + s * 0.45, y + s * 0.45],
    [x, y + s * 2.2],
    [x - s * 0.45, y + s * 0.45],
    [x - s * 2.2, y],
    [x - s * 0.45, y - s * 0.45],
  ]);
}

function diamond(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  poly(g, [
    [x, y - s],
    [x + s, y],
    [x, y + s],
    [x - s, y],
  ]);
}

// ---------------------------------------------------------------------------
// 1 Mondnacht: Dächer einer Altstadt, Kirchturm, voller Mond
// ---------------------------------------------------------------------------

function roofline(g: CanvasRenderingContext2D, r: () => number, base: number, color: string, windows: string | null) {
  const wins: [number, number][] = [];
  g.fillStyle = color;
  let x = -24;
  while (x < W + 24) {
    const w = 48 + r() * 66;
    const h = 46 + r() * 96;
    const top = base - h;
    const kind = r();
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x, top);
    if (kind < 0.55) {
      g.lineTo(x + w / 2, top - w * 0.46);
      g.lineTo(x + w, top);
    } else if (kind < 0.8) {
      const cx = x + w * (0.2 + r() * 0.5);
      g.lineTo(cx, top);
      g.lineTo(cx, top - 20);
      g.lineTo(cx + 11, top - 20);
      g.lineTo(cx + 11, top);
      g.lineTo(x + w, top);
    } else g.lineTo(x + w, top - w * 0.32);
    g.lineTo(x + w, H);
    g.closePath();
    g.fill();
    if (windows) for (let k = 0; k < 4; k++) if (r() < 0.5) wins.push([x + 9 + r() * (w - 26), top + 16 + r() * (h - 40)]);
    x += w - 1;
  }
  if (windows) {
    g.fillStyle = windows;
    for (const [wx, wy] of wins) g.fillRect(Math.round(wx), Math.round(wy), 9, 13);
  }
}

function mond(g: CanvasRenderingContext2D, title: string, author: string) {
  const r = rng(11);
  const cream = "#F3E7C9";
  g.fillStyle = "#1E2A47";
  g.fillRect(0, 0, W, H);
  g.fillStyle = cream;
  for (let i = 0; i < 64; i++) {
    const x = 18 + r() * 564;
    const y = 18 + r() * 330;
    const s = 0.9 + r() * r() * 3.4;
    if (Math.hypot(x - 432, y - 228) < 118) continue;
    star4(g, x, y, s);
  }
  circle(g, 432, 228, 90);
  g.fillStyle = "#E3D2A6";
  for (const [cx, cy, cr] of [
    [404, 206, 15],
    [458, 262, 11],
    [452, 204, 7],
    [414, 262, 6],
    [470, 232, 5],
  ])
    circle(g, cx, cy, cr);
  // Kirchturm am Rand, hinter den Dächern (der Titel bleibt frei)
  g.fillStyle = "#2B3B60";
  g.fillRect(14, 478, 40, 200);
  poly(g, [
    [10, 482],
    [34, 380],
    [58, 482],
  ]);
  g.fillRect(32.5, 360, 3, 22);
  g.fillRect(26, 367, 16, 3);
  g.fillStyle = "#E9B44C";
  g.fillRect(28, 512, 12, 18);
  roofline(g, r, 648, "#2B3B60", null);
  roofline(g, r, 712, "#131B30", "#E9B44C");
  g.fillStyle = "#131B30";
  g.fillRect(0, 770, W, H - 770);
  g.fillStyle = cream;
  const t = fit(g, title, F.playfair, { maxW: 470, lines: 3, max: 66, min: 28 });
  setBlock(g, t, F.playfair, W / 2, 462, { lh: 1.1 });
  g.font = F.josefin(19);
  const a = fit(g, author, F.josefin, { maxW: 470, lines: 1, max: 19, min: 12, track: 0.22, upper: true });
  setBlock(g, a, F.josefin, W / 2, 824, { anchor: "middle" });
  mark(g, cream, 872, 0.55);
}

// ---------------------------------------------------------------------------
// 2 Linolwald: drei Reihen Tannen, Sonne, Fuchs
// ---------------------------------------------------------------------------

function pine(g: CanvasRenderingContext2D, x: number, base: number, h: number, w: number) {
  g.fillRect(x - 3, base - 16, 6, 18);
  const b = base - 12;
  poly(g, [
    [x - w / 2, b],
    [x + w / 2, b],
    [x, b - h * 0.56],
  ]);
  poly(g, [
    [x - w * 0.39, b - h * 0.3],
    [x + w * 0.39, b - h * 0.3],
    [x, b - h * 0.8],
  ]);
  poly(g, [
    [x - w * 0.26, b - h * 0.58],
    [x + w * 0.26, b - h * 0.58],
    [x, b - h],
  ]);
}

function fox(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.fillStyle = "#C9592B";
  // Schwanz
  g.beginPath();
  g.moveTo(x - 24 * s, y - 27 * s);
  g.quadraticCurveTo(x - 66 * s, y - 34 * s, x - 70 * s, y - 4 * s);
  g.quadraticCurveTo(x - 50 * s, y - 13 * s, x - 24 * s, y - 13 * s);
  g.closePath();
  g.fill();
  // Körper, Beine, Kopf, Ohren
  poly(g, [
    [x - 30 * s, y - 10 * s],
    [x + 18 * s, y - 12 * s],
    [x + 24 * s, y - 31 * s],
    [x - 24 * s, y - 31 * s],
  ]);
  g.fillRect(x - 27 * s, y - 12 * s, 5 * s, 12 * s);
  g.fillRect(x - 16 * s, y - 12 * s, 5 * s, 12 * s);
  g.fillRect(x + 6 * s, y - 12 * s, 5 * s, 12 * s);
  g.fillRect(x + 15 * s, y - 12 * s, 5 * s, 12 * s);
  poly(g, [
    [x + 16 * s, y - 28 * s],
    [x + 47 * s, y - 37 * s],
    [x + 22 * s, y - 49 * s],
  ]);
  poly(g, [
    [x + 21 * s, y - 46 * s],
    [x + 25 * s, y - 62 * s],
    [x + 31 * s, y - 45 * s],
  ]);
  g.fillStyle = "#F3EAD8";
  g.beginPath();
  g.moveTo(x - 70 * s, y - 4 * s);
  g.quadraticCurveTo(x - 69 * s, y - 18 * s, x - 59 * s, y - 22 * s);
  g.lineTo(x - 56 * s, y - 11 * s);
  g.closePath();
  g.fill();
  poly(g, [
    [x + 30 * s, y - 33 * s],
    [x + 47 * s, y - 37 * s],
    [x + 33 * s, y - 29 * s],
  ]);
  g.fillStyle = "#1E2B22";
  circle(g, x + 29 * s, y - 40 * s, 1.8 * s);
}

function wald(g: CanvasRenderingContext2D, title: string, author: string) {
  const r = rng(23);
  const paper = "#EFE6D2";
  const dark = "#2C4436";
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#D9822B";
  circle(g, 458, 404, 44);
  const rows: [number, string, number][] = [
    [528, "#98AC88", 0.66],
    [618, "#5E7D5A", 0.84],
    [712, dark, 1],
  ];
  rows.forEach(([base, col, k], i) => {
    g.fillStyle = col;
    let x = -26 + r() * 24;
    while (x < W + 30) {
      pine(g, x, base, (96 + r() * 74) * k, (46 + r() * 16) * k);
      x += (32 + r() * 24) * k;
    }
    // vorn zeigen sich die Stämme, dahinter schließt der Waldboden an
    const ground = i === rows.length - 1 ? base - 2 : base - 13;
    g.fillRect(0, ground, W, H - ground);
  });
  fox(g, 318, 792, 1.45);
  g.fillStyle = dark;
  const t = fit(g, title, F.abril, { maxW: 480, lines: 3, max: 72, min: 30 });
  const bottom = setBlock(g, t, F.abril, W / 2, 84, { anchor: "top", lh: 1.06 });
  g.fillRect(W / 2 - 26, bottom + 26, 52, 3);
  g.fillStyle = paper;
  const a = fit(g, author, F.josefin, { maxW: 470, lines: 1, max: 19, min: 12, track: 0.22, upper: true });
  setBlock(g, a, F.josefin, W / 2, 842, { anchor: "middle" });
  mark(g, paper, 878, 0.6);
}

// ---------------------------------------------------------------------------
// 3 Art déco: Goldrahmen mit abgesetzten Ecken, aufgehende Sonne aus Strahlen
// ---------------------------------------------------------------------------

function stepped(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number) {
  g.beginPath();
  g.moveTo(x + s, y);
  g.lineTo(x + w - s, y);
  g.lineTo(x + w - s, y + s);
  g.lineTo(x + w, y + s);
  g.lineTo(x + w, y + h - s);
  g.lineTo(x + w - s, y + h - s);
  g.lineTo(x + w - s, y + h);
  g.lineTo(x + s, y + h);
  g.lineTo(x + s, y + h - s);
  g.lineTo(x, y + h - s);
  g.lineTo(x, y + s);
  g.lineTo(x + s, y + s);
  g.closePath();
}

function deko(g: CanvasRenderingContext2D, title: string, author: string) {
  const gold = "#CDAA63";
  g.fillStyle = "#14171B";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = gold;
  g.fillStyle = gold;
  g.lineWidth = 2.5;
  stepped(g, 26, 26, W - 52, H - 52, 20);
  g.stroke();
  g.lineWidth = 1;
  stepped(g, 40, 40, W - 80, H - 80, 13);
  g.stroke();
  const cx = W / 2;
  const cy = 860;
  g.save();
  g.beginPath();
  g.rect(41, 41, W - 82, H - 82);
  g.clip();
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI + (i / 40) * Math.PI;
    g.lineWidth = i % 2 ? 1 : 2.2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 118, cy + Math.sin(a) * 118);
    g.lineTo(cx + Math.cos(a) * (i % 2 ? 330 : 400), cy + Math.sin(a) * (i % 2 ? 330 : 400));
    g.stroke();
  }
  g.lineWidth = 2;
  for (const rr of [102, 88]) {
    g.beginPath();
    g.arc(cx, cy, rr, Math.PI, Math.PI * 2);
    g.stroke();
  }
  g.beginPath();
  g.arc(cx, cy, 72, Math.PI, Math.PI * 2);
  g.fill();
  g.restore();
  // Ornament oben: Raute zwischen zwei Linien
  diamond(g, cx, 128, 8);
  g.fillRect(cx - 120, 127, 100, 2);
  g.fillRect(cx + 20, 127, 100, 2);
  mark(g, gold, 92, 0.9);
  const a = fit(g, author, F.cormorantI, { maxW: 440, lines: 1, max: 32, min: 18 });
  setBlock(g, a, F.cormorantI, cx, 182, { anchor: "middle", cap: 0.62 });
  const t = fit(g, title, F.josefin, { maxW: 430, lines: 3, max: 52, min: 22, track: 0.14, upper: true });
  const hgt = (t.lines.length - 1) * t.px * 1.25 + t.px * 0.74;
  const top = Math.max(262, 350 - hgt / 2);
  g.fillRect(cx - 150, top - 30, 300, 1.5);
  setBlock(g, t, F.josefin, cx, top, { anchor: "top", lh: 1.25, cap: 0.74 });
  g.fillRect(cx - 150, top + hgt + 28, 300, 1.5);
}

// ---------------------------------------------------------------------------
// 4 Wellen: Seigaiha-Muster, rote Sonne, Titelschild
// ---------------------------------------------------------------------------

function wellen(g: CanvasRenderingContext2D, title: string, author: string) {
  const ind = "#22336A";
  const cream = "#F1E9D6";
  g.fillStyle = ind;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#D9512C";
  circle(g, 450, 214, 72);
  g.save();
  g.beginPath();
  g.rect(0, 560, W, H - 560);
  g.clip();
  const R = 48;
  for (let row = 0; row < 16; row++) {
    const y = 560 + row * R * 0.5;
    const off = row % 2 ? R : 0;
    for (let x = -R + off; x < W + R * 2; x += R * 2)
      for (let k = 0; k < 5; k++) {
        g.fillStyle = k % 2 ? ind : cream;
        circle(g, x, y, R - k * 9.6 - (k % 2 ? 0 : 0.5));
      }
  }
  g.restore();
  g.fillStyle = cream;
  g.fillRect(66, 318, 468, 206);
  g.strokeStyle = ind;
  g.lineWidth = 1.5;
  g.strokeRect(76, 328, 448, 186);
  g.fillStyle = ind;
  const t = fit(g, title, F.playfair, { maxW: 400, lines: 2, max: 54, min: 24 });
  const a = fit(g, author, F.playfairI, { maxW: 400, lines: 1, max: 26, min: 15 });
  const hgt = (t.lines.length - 1) * t.px * 1.12 + t.px * 0.74;
  const top = 412 - (hgt + 48) / 2;
  const bottom = setBlock(g, t, F.playfair, W / 2, top, { anchor: "top", lh: 1.12 });
  setBlock(g, a, F.playfairI, W / 2, bottom + 30, { anchor: "top", cap: 0.62 });
  mark(g, cream, 92, 0.75);
}

// ---------------------------------------------------------------------------
// 5 Leinen und Gold: Leinenstruktur, Goldprägung, Lorbeerkranz
// ---------------------------------------------------------------------------

/** Lorbeerkranz: zwei Zweige, die unten gekreuzt beginnen und oben offen auslaufen */
function wreath(g: CanvasRenderingContext2D, cx: number, cy: number, rr: number) {
  const N = 10;
  const a0 = Math.PI * 0.6; // unten links
  const a1 = Math.PI * 1.36; // oben links
  for (const s of [-1, 1]) {
    // Zweig links: von a0 nach a1 im Uhrzeigersinn; rechts gespiegelt
    const at = (k: number) => {
      const a = a0 + (a1 - a0) * k;
      return s < 0 ? a : Math.PI - a;
    };
    g.lineWidth = 2.2;
    g.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = at(k / 24);
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (k) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
    for (let i = 0; i < N; i++) {
      const k = (i + 0.6) / N;
      const a = at(k);
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      // Wuchsrichtung = Tangente in Richtung der Zweigspitze
      const a2 = at(Math.min(1, k + 0.02));
      const dir = Math.atan2(cy + Math.sin(a2) * rr - py, cx + Math.cos(a2) * rr - px);
      const len = 17 - i * 0.6;
      for (const side of [-1, 1]) {
        g.save();
        g.translate(px, py);
        g.rotate(dir + side * 0.62);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(len * 0.5, -len * 0.36, len, 0);
        g.quadraticCurveTo(len * 0.5, len * 0.36, 0, 0);
        g.fill();
        g.restore();
      }
    }
    // Blatt an der Spitze
    const a = at(1);
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    const a2 = at(0.97);
    const dir = Math.atan2(py - (cy + Math.sin(a2) * rr), px - (cx + Math.cos(a2) * rr));
    g.save();
    g.translate(px, py);
    g.rotate(dir);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(7, -5, 14, 0);
    g.quadraticCurveTo(7, 5, 0, 0);
    g.fill();
    g.restore();
  }
  // gekreuzte Stiele unten
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr);
  g.lineTo(cx + 16, cy + rr + 14);
  g.moveTo(cx - Math.cos(a0) * rr, cy + Math.sin(a0) * rr);
  g.lineTo(cx - 16, cy + rr + 14);
  g.stroke();
  // Stern in der Mitte
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r2 = i % 2 ? 9 : 22;
    if (i) g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    else g.moveTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
  }
  g.closePath();
  g.fill();
}

function leinen(g: CanvasRenderingContext2D, title: string, author: string) {
  const red = "#6A1E27";
  const gold = "#D9B465";
  g.fillStyle = red;
  g.fillRect(0, 0, W, H);
  g.lineWidth = 1;
  for (let y = 0; y < H; y += 3) {
    g.strokeStyle = (y / 3) % 2 ? "rgba(255,240,230,0.04)" : "rgba(0,0,0,0.08)";
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(W, y + 0.5);
    g.stroke();
  }
  for (let x = 0; x < W; x += 3) {
    g.strokeStyle = (x / 3) % 2 ? "rgba(255,240,230,0.03)" : "rgba(0,0,0,0.06)";
    g.beginPath();
    g.moveTo(x + 0.5, 0);
    g.lineTo(x + 0.5, H);
    g.stroke();
  }
  g.strokeStyle = gold;
  g.fillStyle = gold;
  g.lineWidth = 3;
  g.strokeRect(40, 40, W - 80, H - 80);
  g.lineWidth = 1.2;
  g.strokeRect(52, 52, W - 104, H - 104);
  for (const [x, y, sx, sy] of [
    [52, 52, 1, 1],
    [W - 52, 52, -1, 1],
    [52, H - 52, 1, -1],
    [W - 52, H - 52, -1, -1],
  ]) {
    diamond(g, x + sx * 20, y + sy * 20, 7);
    g.beginPath();
    g.arc(x, y, 38, sx > 0 ? (sy > 0 ? 0 : -Math.PI / 2) : sy > 0 ? Math.PI / 2 : Math.PI, sx > 0 ? (sy > 0 ? Math.PI / 2 : 0) : sy > 0 ? Math.PI : Math.PI * 1.5);
    g.stroke();
  }
  wreath(g, W / 2, 636, 86);
  const t = fit(g, title, F.cormorant, { maxW: 420, lines: 3, max: 60, min: 26, track: 0.06, upper: true });
  const bottom = setBlock(g, t, F.cormorant, W / 2, 300, { lh: 1.12, cap: 0.7 });
  g.fillRect(W / 2 - 40, bottom + 32, 80, 1.5);
  const a = fit(g, author, F.cormorantI, { maxW: 420, lines: 1, max: 32, min: 18 });
  setBlock(g, a, F.cormorantI, W / 2, bottom + 76, { anchor: "middle", cap: 0.62 });
  mark(g, gold, 806, 0.95);
}

// ---------------------------------------------------------------------------
// 6 Bauhaus: Kreis, Balken, Rechteck, Dreieck
// ---------------------------------------------------------------------------

function bauhaus(g: CanvasRenderingContext2D, title: string, author: string) {
  const ink = "#1B1B1B";
  g.fillStyle = "#ECE4D3";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#C8402A";
  circle(g, 376, 590, 156);
  g.fillStyle = "#2B4C8C";
  g.fillRect(64, 566, 148, 246);
  g.fillStyle = "#E3B23C";
  poly(g, [
    [322, 858],
    [560, 858],
    [560, 640],
  ]);
  g.save();
  g.translate(300, 646);
  g.rotate(-0.52);
  g.fillStyle = ink;
  g.fillRect(-340, -16, 680, 32);
  g.restore();
  g.fillStyle = ink;
  circle(g, 158, 476, 26);
  g.fillRect(64, 856, 160, 3);
  const t = fit(g, title, F.josefin, { maxW: 472, lines: 3, max: 64, min: 26 });
  const bottom = setBlock(g, t, F.josefin, 64, 92, { anchor: "top", align: "left", lh: 1.04 });
  const a = fit(g, author, F.josefin, { maxW: 472, lines: 1, max: 18, min: 12, track: 0.2, upper: true });
  setBlock(g, a, F.josefin, 64, bottom + 36, { anchor: "top", align: "left" });
  mark(g, ink, 884, 0.85, 64, "left");
}

// ---------------------------------------------------------------------------
// 7 Botanik: Blätter und Blüten um ein Titelschild
// ---------------------------------------------------------------------------

function leaf(g: CanvasRenderingContext2D, x: number, y: number, len: number, wid: number, ang: number, col: string, rib: string) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.42, -wid, len, 0);
  g.quadraticCurveTo(len * 0.42, wid, 0, 0);
  g.fill();
  g.strokeStyle = rib;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(len * 0.93, 0);
  g.lineWidth = 1.2;
  for (let k = 1; k < 6; k++) {
    const t = k / 6.5;
    const sw = wid * 0.52 * (1 - Math.abs(t - 0.42) * 1.1);
    g.moveTo(len * t, 0);
    g.lineTo(len * (t + 0.09), -sw);
    g.moveTo(len * t, 0);
    g.lineTo(len * (t + 0.09), sw);
  }
  g.stroke();
  g.restore();
}

function flower(g: CanvasRenderingContext2D, x: number, y: number, s: number, petal: string, heart: string, rot: number) {
  g.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * Math.PI * 2) / 5;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62, s * 0.62, s * 0.4, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = heart;
  circle(g, x, y, s * 0.3);
}

function botanik(g: CanvasRenderingContext2D, title: string, author: string) {
  const r = rng(77);
  const bg = "#1D3A31";
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const greens = ["#4E7A55", "#6E9968", "#356450", "#86A876", "#5C8C61"];
  const tips: [number, number][] = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + (r() - 0.5) * 0.16;
    const bx = 300 + Math.cos(a) * 140;
    const by = 445 + Math.sin(a) * 200;
    const len = 150 + r() * 120;
    const wid = 30 + r() * 26;
    const ang = a + (r() - 0.5) * 0.5;
    leaf(g, bx, by, len, wid, ang, greens[i % greens.length], bg);
    tips.push([bx + Math.cos(ang) * len * 0.86, by + Math.sin(ang) * len * 0.86]);
  }
  tips.forEach(([x, y], i) => {
    if (i % 4 === 1) flower(g, x, y, 20 + r() * 8, i % 8 === 1 ? "#E07A3F" : "#EBB3A4", "#F2C46B", r() * 2);
    else if (i % 4 === 3 && r() < 0.6) {
      g.fillStyle = "#C9473A";
      circle(g, x, y, 6);
      circle(g, x + 10, y + 6, 5);
      circle(g, x - 3, y + 11, 5);
    }
  });
  g.fillStyle = "#F2EBDD";
  g.fillRect(112, 300, 376, 290);
  g.strokeStyle = bg;
  g.lineWidth = 1.5;
  g.strokeRect(122, 310, 356, 270);
  g.fillStyle = bg;
  const t = fit(g, title, F.playfair, { maxW: 316, lines: 3, max: 48, min: 20 });
  const a = fit(g, author, F.josefin, { maxW: 316, lines: 1, max: 15, min: 10, track: 0.22, upper: true });
  const hgt = (t.lines.length - 1) * t.px * 1.12 + t.px * 0.74;
  const top = 432 - hgt / 2;
  const bottom = setBlock(g, t, F.playfair, W / 2, top, { anchor: "top", lh: 1.12 });
  g.fillRect(W / 2 - 24, bottom + 24, 48, 1.5);
  setBlock(g, a, F.josefin, W / 2, bottom + 46, { anchor: "top" });
  mark(g, "#F2EBDD", 872, 0.7);
}

// ---------------------------------------------------------------------------
// 8 Gipfel: Reiseplakat – Bergketten, Sonne, Wald
// ---------------------------------------------------------------------------

function gipfel(g: CanvasRenderingContext2D, title: string, author: string) {
  const r = rng(31);
  const slate = "#24384A";
  g.fillStyle = "#F1DDBB";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#E39B3A";
  circle(g, 412, 372, 80);
  g.fillStyle = "#9DB3C2";
  poly(g, [
    [0, 566],
    [70, 486],
    [140, 530],
    [244, 414],
    [330, 494],
    [418, 440],
    [520, 508],
    [600, 458],
    [600, 900],
    [0, 900],
  ]);
  const mid = [
    [0, 650],
    [112, 512],
    [198, 604],
    [302, 462],
    [404, 596],
    [492, 528],
    [600, 616],
    [600, 900],
    [0, 900],
  ];
  g.fillStyle = "#5D7E98";
  poly(g, mid);
  g.fillStyle = "#F4F1EA";
  for (let i = 1; i < mid.length - 3; i += 2) {
    const [px, py] = mid[i];
    const [lx, ly] = mid[i - 1];
    const [rx, ry] = mid[i + 1];
    const k = 0.26;
    const ax = px + (lx - px) * k;
    const ay = py + (ly - py) * k;
    const bx = px + (rx - px) * k;
    const by = py + (ry - py) * k;
    poly(g, [
      [px, py],
      [bx, by],
      [px + (bx - px) * 0.45, by - 9],
      [px, py + (by - py) * 0.75],
      [px + (ax - px) * 0.5, ay - 6],
      [ax, ay],
    ]);
  }
  g.fillStyle = "#2E4A5E";
  poly(g, [
    [0, 728],
    [128, 646],
    [240, 706],
    [362, 628],
    [472, 696],
    [600, 652],
    [600, 900],
    [0, 900],
  ]);
  g.fillStyle = "#22392F";
  let x = -10;
  while (x < W + 20) {
    pine(g, x, 790, 54 + r() * 36, 26 + r() * 8);
    x += 16 + r() * 14;
  }
  g.fillRect(0, 786, W, H - 786);
  g.strokeStyle = slate;
  g.lineWidth = 3;
  for (const [bx, by, s] of [
    [236, 344, 1],
    [270, 326, 0.8],
    [284, 356, 0.7],
  ]) {
    g.beginPath();
    g.moveTo(bx - 12 * s, by - 5 * s);
    g.quadraticCurveTo(bx - 5 * s, by - 8 * s, bx, by);
    g.quadraticCurveTo(bx + 5 * s, by - 8 * s, bx + 12 * s, by - 5 * s);
    g.stroke();
  }
  g.fillStyle = slate;
  const t = fit(g, title, F.bebas, { maxW: 500, lines: 2, max: 124, min: 44, track: 0.02, upper: true });
  setBlock(g, t, F.bebas, W / 2, 70, { anchor: "top", lh: 0.95, cap: 0.7 });
  g.fillStyle = "#F1DDBB";
  const a = fit(g, author, F.josefin, { maxW: 470, lines: 1, max: 19, min: 12, track: 0.22, upper: true });
  setBlock(g, a, F.josefin, W / 2, 844, { anchor: "middle" });
  mark(g, "#F1DDBB", 880, 0.6);
}

// ---------------------------------------------------------------------------
// 9 Schlüsselloch: Krimi in Gelb und Schwarz
// ---------------------------------------------------------------------------

function krimi(g: CanvasRenderingContext2D, title: string, author: string) {
  const yel = "#E8C34E";
  const ink = "#151515";
  g.fillStyle = yel;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ink;
  g.lineWidth = 3;
  g.strokeRect(22, 22, W - 44, H - 44);
  g.fillStyle = ink;
  circle(g, 300, 500, 116);
  poly(g, [
    [244, 566],
    [356, 566],
    [394, 790],
    [206, 790],
  ]);
  // Gestalt mit Hut und Trenchcoat im Schlüsselloch, von hinten beleuchtet
  g.fillStyle = yel;
  // Hut: Krempe leicht geschwungen, Krone mit Kniff
  g.beginPath();
  g.moveTo(264, 566);
  g.quadraticCurveTo(300, 556, 336, 566);
  g.quadraticCurveTo(300, 572, 264, 566);
  g.fill();
  poly(g, [
    [280, 563],
    [284, 536],
    [300, 541],
    [316, 536],
    [320, 563],
  ]);
  // Kopf, Kragen, Mantel
  poly(g, [
    [288, 568],
    [312, 568],
    [310, 590],
    [290, 590],
  ]);
  poly(g, [
    [300, 588],
    [266, 600],
    [258, 612],
    [244, 720],
    [356, 720],
    [342, 612],
    [334, 600],
  ]);
  g.fillRect(272, 718, 20, 54);
  g.fillRect(308, 718, 20, 54);
  g.fillStyle = ink;
  // Hutband, Revers, Gürtel
  g.fillRect(281, 556, 38, 4);
  poly(g, [
    [300, 592],
    [290, 600],
    [300, 640],
  ]);
  poly(g, [
    [300, 592],
    [310, 600],
    [300, 640],
  ]);
  g.fillRect(252, 662, 96, 5);
  g.fillStyle = ink;
  const t = fit(g, title, F.bebas, { maxW: 500, lines: 2, max: 132, min: 48, track: 0.03, upper: true });
  setBlock(g, t, F.bebas, W / 2, 196, { lh: 0.95, cap: 0.7 });
  const a = fit(g, author, F.josefin, { maxW: 470, lines: 1, max: 19, min: 12, track: 0.22, upper: true });
  setBlock(g, a, F.josefin, W / 2, 838, { anchor: "middle" });
  mark(g, ink, 872, 0.75);
}

// ---------------------------------------------------------------------------
// 10 Schatzkarte: Gradnetz, Inseln, Route mit Kreuz, Kompassrose, Kartusche
// ---------------------------------------------------------------------------

function island(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, r: () => number) {
  const n = 16;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.78 + r() * 0.3;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n];
    const q = pts[(i + 1) % n];
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    if (i === 0) g.moveTo(mx, my);
    else g.quadraticCurveTo(p[0], p[1], mx, my);
  }
  g.closePath();
}

function compass(g: CanvasRenderingContext2D, x: number, y: number, R: number, ink: string, red: string, paper: string) {
  g.lineWidth = 1.5;
  g.strokeStyle = ink;
  g.beginPath();
  g.arc(x, y, R * 0.72, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    const len = i % 2 ? R * 0.58 : R;
    const w = i % 2 ? R * 0.12 : R * 0.18;
    const tip = [x + Math.cos(a) * len, y + Math.sin(a) * len];
    const l = [x + Math.cos(a - Math.PI / 2) * w, y + Math.sin(a - Math.PI / 2) * w];
    const rr = [x + Math.cos(a + Math.PI / 2) * w, y + Math.sin(a + Math.PI / 2) * w];
    g.fillStyle = i === 0 ? red : ink;
    poly(g, [[x, y], tip, l]);
    g.fillStyle = paper;
    poly(g, [[x, y], tip, rr]);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(tip[0], tip[1]);
    g.lineTo(rr[0], rr[1]);
    g.closePath();
    g.stroke();
  }
  g.fillStyle = ink;
  g.font = F.cinzel(20);
  tracked(g, "N", x, y - R - 8, 0);
}

function karte(g: CanvasRenderingContext2D, title: string, author: string) {
  const r = rng(5);
  const ink = "#5A4430";
  const red = "#A3312A";
  const paper = "#F4ECD6";
  g.fillStyle = "#E9DCBA";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(90,68,48,0.2)";
  g.lineWidth = 1;
  for (let x = 75; x < W; x += 75) {
    g.beginPath();
    g.moveTo(x + 0.5, 0);
    g.lineTo(x + 0.5, H);
    g.stroke();
  }
  for (let y = 75; y < H; y += 75) {
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(W, y + 0.5);
    g.stroke();
  }
  // Wellenzeichen im Meer
  g.strokeStyle = "rgba(90,68,48,0.5)";
  g.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) {
    const x = 40 + r() * 520;
    const y = 360 + r() * 500;
    if (Math.hypot((x - 330) / 190, (y - 610) / 140) < 1.1 || Math.hypot((x - 112) / 80, (y - 452) / 60) < 1.1 || Math.hypot(x - 488, y - 792) < 80) continue;
    g.beginPath();
    g.moveTo(x - 12, y);
    g.quadraticCurveTo(x - 6, y - 6, x, y);
    g.quadraticCurveTo(x + 6, y + 6, x + 12, y);
    g.stroke();
  }
  g.fillStyle = "#D7C392";
  g.strokeStyle = ink;
  g.lineWidth = 2.5;
  island(g, 330, 610, 170, 118, r);
  g.fill();
  g.stroke();
  island(g, 112, 452, 62, 42, r);
  g.fill();
  g.stroke();
  // Hügel und eine Palme
  g.lineWidth = 2;
  for (const [hx, hy] of [
    [262, 600],
    [290, 588],
    [420, 646],
  ]) {
    g.beginPath();
    g.moveTo(hx - 14, hy + 6);
    g.lineTo(hx, hy - 10);
    g.lineTo(hx + 14, hy + 6);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(222, 650);
  g.quadraticCurveTo(226, 628, 220, 612);
  g.stroke();
  for (const a of [-2.4, -1.9, -1.2, -0.6]) {
    g.beginPath();
    g.moveTo(220, 612);
    g.quadraticCurveTo(220 + Math.cos(a) * 12, 612 + Math.sin(a) * 12 - 4, 220 + Math.cos(a) * 22, 612 + Math.sin(a) * 22 + 4);
    g.stroke();
  }
  // Route und Kreuz
  g.strokeStyle = red;
  g.lineWidth = 4;
  g.setLineDash([11, 9]);
  g.beginPath();
  g.moveTo(34, 846);
  g.bezierCurveTo(150, 812, 170, 700, 256, 690);
  g.bezierCurveTo(320, 682, 352, 648, 378, 626);
  g.stroke();
  g.setLineDash([]);
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(380, 600);
  g.lineTo(404, 624);
  g.moveTo(404, 600);
  g.lineTo(380, 624);
  g.stroke();
  compass(g, 488, 792, 58, ink, red, paper);
  // Kartusche
  const bx = 70;
  const by = 92;
  const bw = 460;
  const bh = 156;
  g.fillStyle = paper;
  g.beginPath();
  g.moveTo(bx, by);
  g.lineTo(bx + bw, by);
  g.lineTo(bx + bw - 24, by + bh / 2);
  g.lineTo(bx + bw, by + bh);
  g.lineTo(bx, by + bh);
  g.lineTo(bx + 24, by + bh / 2);
  g.closePath();
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 2;
  g.stroke();
  g.lineWidth = 1;
  g.strokeRect(bx + 44, by + 12, bw - 88, bh - 24);
  g.fillStyle = ink;
  const t = fit(g, title, F.cinzel, { maxW: 340, lines: 2, max: 44, min: 18, track: 0.04 });
  setBlock(g, t, F.cinzel, W / 2, by + bh / 2, { lh: 1.16, cap: 0.7 });
  const a = fit(g, author, F.cormorantI, { maxW: 440, lines: 1, max: 32, min: 18 });
  setBlock(g, a, F.cormorantI, W / 2, 296, { anchor: "middle", cap: 0.62 });
  mark(g, ink, 884, 0.8, 70, "left");
}

// ---------------------------------------------------------------------------

const DRAW: Record<CoverId, (g: CanvasRenderingContext2D, title: string, author: string) => void> = {
  mond,
  wald,
  deko,
  wellen,
  leinen,
  bauhaus,
  botanik,
  gipfel,
  krimi,
  karte,
};

/** Umschlag in ein Rechteck der Größe w × h (2 : 3) zeichnen. */
export function drawCover(g: CanvasRenderingContext2D, id: CoverId, title: string, author: string, w: number, h: number) {
  g.save();
  g.scale(w / W, h / H);
  g.textBaseline = "alphabetic";
  (DRAW[id] ?? mond)(g, title, author);
  g.restore();
}

/** Umschlag als neues Canvas (Vorschau, Textur, Download) */
export function coverCanvas(id: CoverId, title: string, author: string, w = 600, h = 900) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (g) drawCover(g, id, title, author, w, h);
  return c;
}
