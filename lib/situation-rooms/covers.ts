import type { CoverId } from "./verlag";

/**
 * Acht Buchumschläge für den Verlag Legerio: echte Gemälde und Muster (gemeinfrei, Wikimedia
 * Commons – Nachweise im Impressum) ohne Schrift im Bild; Titel und Name setzt der Verlag darauf,
 * je Motiv mit eigener Anordnung (Titelband unten oder oben, Titelschild, freie Fläche). Gezeichnet
 * wird in einem Raster von 600 × 900 (2 : 3); dieselbe Funktion malt die Vorschau im Bedienelement
 * und die Bücher im 3D-Laden. Vor dem Zeichnen `loadCovers()` abwarten (Schriften und Bilder;
 * Schriften: selbst gehostet, SIL OFL, siehe public/situation-rooms/fonts/LIZENZEN.txt).
 */

type T2 = { de: string; en: string };

export const COVERS: { id: CoverId; name: T2; spine: string; ink: string }[] = [
  { id: "nacht", name: { de: "Sternennacht", en: "Starry night" }, spine: "#14213F", ink: "#F1E4BE" },
  { id: "meer", name: { de: "Die neunte Woge", en: "The ninth wave" }, spine: "#2A3A4A", ink: "#F2E8D2" },
  { id: "gipfel", name: { de: "Über dem Nebelmeer", en: "Above the sea of fog" }, spine: "#3B4652", ink: "#EFE9DD" },
  { id: "wald", name: { de: "Buchenwald", en: "Beech grove" }, spine: "#5A4128", ink: "#F3EAD6" },
  { id: "stadt", name: { de: "Stadt bei Mondlicht", en: "City by moonlight" }, spine: "#13201D", ink: "#E8D7A2" },
  { id: "abtei", name: { de: "Abtei im Eichwald", en: "Abbey in the oak wood" }, spine: "#191512", ink: "#E2D3B4" },
  { id: "muster", name: { de: "Erdbeerdieb", en: "Strawberry thief" }, spine: "#27306A", ink: "#F3EAD8" },
  { id: "garten", name: { de: "Bananenblüte", en: "Banana blossom" }, spine: "#8E2A22", ink: "#F1E8D3" },
];

export const coverOf = (id: CoverId) => COVERS.find((c) => c.id === id) ?? COVERS[0];

/** Werke, Urheber, Jahr (für das Impressum und die Hinweise) */
export const COVER_ART: Record<CoverId, { werk: string; von: string; jahr: string }> = {
  nacht: { werk: "The Starry Night", von: "Vincent van Gogh", jahr: "1889" },
  meer: { werk: "Die neunte Woge", von: "Iwan Aiwasowski", jahr: "1850" },
  gipfel: { werk: "Der Wanderer über dem Nebelmeer", von: "Caspar David Friedrich", jahr: "1817" },
  wald: { werk: "Buchenwald I", von: "Gustav Klimt", jahr: "1902" },
  stadt: { werk: "Park Row, Leeds", von: "John Atkinson Grimshaw", jahr: "1882" },
  abtei: { werk: "Abtei im Eichwald", von: "Caspar David Friedrich", jahr: "1810" },
  muster: { werk: "Strawberry Thief", von: "William Morris", jahr: "1883" },
  garten: { werk: "Bananenblüte und -frucht (Metamorphosis insectorum Surinamensium)", von: "Maria Sibylla Merian", jahr: "1705" },
};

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
// Bilder
// ---------------------------------------------------------------------------

const ART: Partial<Record<CoverId, HTMLImageElement>> = {};
let artP: Promise<void> | null = null;
/** die acht Gemälde laden (einmal je Seite) */
export function loadCoverArt(): Promise<void> {
  if (artP) return artP;
  if (typeof Image === "undefined") return (artP = Promise.resolve());
  artP = Promise.all(
    COVERS.map(async ({ id }) => {
      const img = new Image();
      img.decoding = "async";
      img.src = `/situation-rooms/covers/${id}.webp`;
      try {
        await img.decode();
        ART[id] = img;
      } catch {
        // dann eben die Grundfarbe
      }
    }),
  ).then(() => undefined);
  return artP;
}
/** Schriften und Bilder – vor dem ersten Zeichnen abwarten */
export const loadCovers = () => Promise.all([loadCoverFonts(), loadCoverArt()]).then(() => undefined);

/** Gemälde in ein Rechteck einpassen (füllend); fx/fy: welcher Teil sichtbar bleibt (0 … 1) */
function art(g: CanvasRenderingContext2D, id: CoverId, x: number, y: number, w: number, h: number, fx = 0.5, fy = 0.5) {
  const img = ART[id];
  if (!img || !img.naturalWidth) {
    g.fillStyle = coverOf(id).spine;
    g.fillRect(x, y, w, h);
    return;
  }
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / k;
  const sh = h / k;
  g.drawImage(img, (img.naturalWidth - sw) * fx, (img.naturalHeight - sh) * fy, sw, sh, x, y, w, h);
}

/** Titelschild wie bei der Insel-Bücherei: Papier mit doppelter Haarlinie */
function schild(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, paper: string, ink: string) {
  g.fillStyle = paper;
  g.fillRect(x, y, w, h);
  g.strokeStyle = ink;
  g.lineWidth = 2;
  g.strokeRect(x + 9, y + 9, w - 18, h - 18);
  g.lineWidth = 0.8;
  g.strokeRect(x + 15, y + 15, w - 30, h - 30);
}

function rule(g: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, lw = 1.5) {
  g.fillStyle = color;
  g.fillRect(x, y - lw / 2, w, lw);
}

// ---------------------------------------------------------------------------
// Die acht Umschläge
// ---------------------------------------------------------------------------

/** Sternennacht: Bild oben, nachtblaues Titelband unten */
function nacht(g: CanvasRenderingContext2D, title: string, author: string) {
  const band = "#101A33";
  const ink = "#F1E4BE";
  art(g, "nacht", 0, 0, W, 612, 0.5, 0.35);
  g.fillStyle = band;
  g.fillRect(0, 612, W, H - 612);
  g.fillStyle = ink;
  const t = fit(g, title, F.playfair, { maxW: 500, lines: 2, max: 54, min: 26 });
  setBlock(g, t, F.playfair, W / 2, 712, { anchor: "middle", lh: 1.08 });
  rule(g, "#C9A65A", W / 2 - 30, 790, 60);
  g.fillStyle = ink;
  const a = fit(g, author, F.josefin, { maxW: 480, lines: 1, max: 18, min: 12, track: 0.24, upper: true });
  setBlock(g, a, F.josefin, W / 2, 824, { anchor: "middle" });
  mark(g, ink, 874, 0.5);
}

/** Die neunte Woge: helles Titelband oben, darunter das Meer */
function meer(g: CanvasRenderingContext2D, title: string, author: string) {
  const paper = "#EEE5D1";
  const ink = "#22324A";
  g.fillStyle = paper;
  g.fillRect(0, 0, W, 300);
  art(g, "meer", 0, 300, W, H - 300, 0.62, 0.5);
  g.fillStyle = "#9A3B22";
  const a = fit(g, author, F.josefin, { maxW: 480, lines: 1, max: 17, min: 12, track: 0.26, upper: true });
  setBlock(g, a, F.josefin, W / 2, 66, { anchor: "middle" });
  g.fillStyle = ink;
  const t = fit(g, title, F.cormorant, { maxW: 510, lines: 2, max: 64, min: 30 });
  setBlock(g, t, F.cormorant, W / 2, 170, { anchor: "middle", lh: 1.02 });
  mark(g, ink, 270, 0.55);
}

/** Über dem Nebelmeer: ganzes Bild, Titelschild im hellen Himmel */
function gipfel(g: CanvasRenderingContext2D, title: string, author: string) {
  art(g, "gipfel", 0, 0, W, H, 0.5, 0.5);
  const ink = "#2E3842";
  schild(g, 70, 52, W - 140, 214, "#F3EEE4", ink);
  g.fillStyle = ink;
  const t = fit(g, title, F.playfair, { maxW: 380, lines: 2, max: 44, min: 22 });
  setBlock(g, t, F.playfair, W / 2, 138, { anchor: "middle", lh: 1.1 });
  g.fillStyle = "#6B5A44";
  const a = fit(g, author, F.cormorantI, { maxW: 380, lines: 1, max: 25, min: 15 });
  setBlock(g, a, F.cormorantI, W / 2, 222, { anchor: "middle", cap: 0.62 });
  mark(g, "#F3EEE4", 874, 0.85);
}

/** Buchenwald: ganzes Bild, Titelschild in der Mitte */
function wald(g: CanvasRenderingContext2D, title: string, author: string) {
  art(g, "wald", 0, 0, W, H, 0.45, 0.5);
  const ink = "#4A3520";
  schild(g, 96, 300, W - 192, 260, "#F4ECDB", ink);
  g.fillStyle = ink;
  const a = fit(g, author, F.josefin, { maxW: 330, lines: 1, max: 15, min: 11, track: 0.24, upper: true });
  setBlock(g, a, F.josefin, W / 2, 352, { anchor: "middle" });
  rule(g, ink, W / 2 - 22, 378, 44, 1);
  const t = fit(g, title, F.cormorant, { maxW: 340, lines: 3, max: 46, min: 22 });
  setBlock(g, t, F.cormorant, W / 2, 462, { anchor: "middle", lh: 1.04 });
  mark(g, "#F4ECDB", 874, 0.9);
}

/** Stadt bei Mondlicht: dunkles Titelband oben (Krimi), darunter die nasse Straße */
function stadt(g: CanvasRenderingContext2D, title: string, author: string) {
  const band = "#0F1715";
  const gold = "#E3CB86";
  g.fillStyle = band;
  g.fillRect(0, 0, W, 286);
  art(g, "stadt", 0, 286, W, H - 286, 0.5, 0.62);
  g.fillStyle = gold;
  const t = fit(g, title, F.bebas, { maxW: 520, lines: 2, max: 92, min: 40, track: 0.04, upper: true });
  setBlock(g, t, F.bebas, W / 2, 128, { anchor: "middle", lh: 0.96, cap: 0.7 });
  g.fillStyle = "#EDE4CF";
  const a = fit(g, author, F.josefin, { maxW: 480, lines: 1, max: 17, min: 12, track: 0.3, upper: true });
  setBlock(g, a, F.josefin, W / 2, 238, { anchor: "middle" });
  mark(g, "#EDE4CF", 874, 0.75);
}

/** Abtei im Eichwald: Bild oben, fast schwarzes Band unten (Gruselroman) */
function abtei(g: CanvasRenderingContext2D, title: string, author: string) {
  const band = "#17130F";
  const ink = "#E2D3B4";
  art(g, "abtei", 0, 0, W, 590, 0.47, 0.5);
  g.fillStyle = band;
  g.fillRect(0, 590, W, H - 590);
  rule(g, "#8C7A5B", 60, 626, W - 120, 1);
  g.fillStyle = ink;
  const t = fit(g, title, F.cinzel, { maxW: 480, lines: 2, max: 46, min: 22, track: 0.04, upper: true });
  setBlock(g, t, F.cinzel, W / 2, 712, { anchor: "middle", lh: 1.16 });
  g.fillStyle = "#B9A88A";
  const a = fit(g, author, F.cormorantI, { maxW: 460, lines: 1, max: 26, min: 15 });
  setBlock(g, a, F.cormorantI, W / 2, 806, { anchor: "middle", cap: 0.62 });
  rule(g, "#8C7A5B", 60, 846, W - 120, 1);
  mark(g, ink, 880, 0.5);
}

/** Erdbeerdieb: das Muster als Bezug, Titelschild in der Mitte */
function muster(g: CanvasRenderingContext2D, title: string, author: string) {
  art(g, "muster", 0, 0, W, H, 0.5, 0.5);
  const ink = "#1F2860";
  schild(g, 104, 318, W - 208, 248, "#F5EEDD", ink);
  g.fillStyle = ink;
  const t = fit(g, title, F.playfairI, { maxW: 320, lines: 3, max: 44, min: 22 });
  setBlock(g, t, F.playfairI, W / 2, 428, { anchor: "middle", lh: 1.1 });
  g.fillStyle = "#9B3A2E";
  const a = fit(g, author, F.josefin, { maxW: 320, lines: 1, max: 15, min: 11, track: 0.24, upper: true });
  setBlock(g, a, F.josefin, W / 2, 522, { anchor: "middle" });
  mark(g, "#F5EEDD", 874, 0.95);
}

/** Bananenblüte: Merians Tafel eingeklebt auf grünem Leinen, Titel darunter */
function garten(g: CanvasRenderingContext2D, title: string, author: string) {
  const cloth = "#2C3A2B";
  const ink = "#EFE6CF";
  g.fillStyle = cloth;
  g.fillRect(0, 0, W, H);
  const img = ART.garten;
  const pw = 440;
  const ph = Math.round(pw * (img?.naturalWidth ? img.naturalHeight / img.naturalWidth : 1.378));
  const px = (W - pw) / 2;
  const py = 58;
  art(g, "garten", px, py, pw, ph);
  g.strokeStyle = "#B8A77E";
  g.lineWidth = 1;
  g.strokeRect(px - 9, py - 9, pw + 18, ph + 18);
  g.fillStyle = ink;
  const t = fit(g, title, F.playfair, { maxW: 480, lines: 2, max: 42, min: 22 });
  setBlock(g, t, F.playfair, W / 2, 742, { anchor: "middle", lh: 1.08 });
  g.fillStyle = "#C9B98F";
  const a = fit(g, author, F.cormorantI, { maxW: 460, lines: 1, max: 25, min: 15 });
  setBlock(g, a, F.cormorantI, W / 2, 818, { anchor: "middle", cap: 0.62 });
  mark(g, ink, 874, 0.55);
}

// ---------------------------------------------------------------------------

const DRAW: Record<CoverId, (g: CanvasRenderingContext2D, title: string, author: string) => void> = {
  nacht,
  meer,
  gipfel,
  wald,
  stadt,
  abtei,
  muster,
  garten,
};

/** Umschlag in ein Rechteck der Größe w × h (2 : 3) zeichnen. */
export function drawCover(g: CanvasRenderingContext2D, id: CoverId, title: string, author: string, w: number, h: number) {
  g.save();
  g.scale(w / W, h / H);
  g.textBaseline = "alphabetic";
  g.imageSmoothingQuality = "high";
  (DRAW[id] ?? nacht)(g, title, author);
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
