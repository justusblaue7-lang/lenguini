import * as THREE from "three";
import { LANDSCAPES, paintLandscape } from "./landscapes";

/**
 * Prozedurale Texturen im Zeichenstil der Vorlagen: Papierkorn, Marker-Strich auf Wänden,
 * Bleistift-Maserung, Ziegel mit Fugenstrich, Ornamentteppich, Dokumente mit Schrift.
 * Alles entsteht zur Laufzeit auf Canvas – keine Bilddateien, gestochen scharf bei jeder Auflösung.
 */

export const SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
export const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'Times New Roman', serif";
export const HAND = "'Bradley Hand', 'Segoe Print', 'Ink Free', 'Chalkboard SE', 'Marker Felt', cursive";

export const INK = "#1C120C";

/**
 * Echte Handschriften für Karten und Notizen (selbst gehostet, public/situation-rooms/fonts):
 * Filzstift (Permanent Marker, Apache 2.0), Fineliner (Caveat, OFL), Kugelschreiber (Kalam, OFL),
 * schnelle Notiz (Nanum Pen Script, OFL). Vor dem Zeichnen `loadHands()` abwarten.
 */
export const HANDS = {
  marker: "'SR Marker', 'Marker Felt', cursive",
  fine: "'SR Caveat', 'Bradley Hand', cursive",
  ball: "'SR Kalam', 'Segoe Print', cursive",
  quick: "'SR Nanum Pen', 'Bradley Hand', cursive",
};
let handsP: Promise<void> | null = null;
export function loadHands(): Promise<void> {
  if (handsP) return handsP;
  if (typeof FontFace === "undefined" || typeof document === "undefined") return (handsP = Promise.resolve());
  const list: [string, string][] = [
    ["SR Marker", "permanent-marker"],
    ["SR Caveat", "caveat"],
    ["SR Kalam", "kalam"],
    ["SR Nanum Pen", "nanum-pen"],
  ];
  handsP = Promise.all(
    list.map(async ([fam, file]) => {
      try {
        const f = new FontFace(fam, `url(/situation-rooms/fonts/${file}.woff2)`);
        await f.load();
        document.fonts.add(f);
      } catch {
        // dann eben die Systemschrift
      }
    }),
  ).then(() => undefined);
  return handsP;
}
export const ORANGE = "#F26A21";

/** Deterministischer Zufall (mulberry32): jeder Raum sieht bei jedem Besuch gleich aus. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

let maxAniso = 8;
let texScale = 1;
let texCap = 4096;
/** Größte Kantenlänge gezeichneter Texturen (beim Backen der Fernsicht höher). */
export function setTextureCap(n: number) {
  texCap = n;
}
/** Texturen feiner zeichnen (Qualitätsstufe); Zeichenfunktionen arbeiten weiter in ihren Maßen. */
export function setTextureScale(k: number) {
  texScale = Math.max(1, k);
}
/** Größe, in der eine Fläche von w × h gezeichnet wird (Qualitätsstufe, höchstens texCap) */
export function texSize(w: number, h: number): [number, number] {
  const k = Math.min(texScale, texCap / Math.max(w, h));
  return [Math.round(w * k), Math.round(h * k)];
}
export function setMaxAnisotropy(n: number) {
  maxAniso = Math.max(1, n);
}

export interface TexOpts {
  repeat?: [number, number];
  data?: boolean;
  wrap?: boolean;
  aniso?: number;
}

export function canvasTex(w: number, h: number, draw: Draw, o: TexOpts = {}): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  // höchstens 4096 px Kante; kleine Datentexturen (Korn, Schatten) bleiben, wie sie sind
  const k = o.data || w * h < 256 * 256 ? 1 : Math.min(texScale, texCap / Math.max(w, h));
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext("2d")!;
  if (k !== 1) g.scale(c.width / w, c.height / h);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (o.wrap !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(maxAniso, o.aniso ?? 16);
  if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
  return t;
}

/** Leicht unruhige Bleistiftlinie. */
export function pencil(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, r: () => number, wobble = 1.2) {
  const mx = (x0 + x1) / 2 + (r() - 0.5) * wobble * 2;
  const my = (y0 + y1) / 2 + (r() - 0.5) * wobble * 2;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(mx, my, x1, y1);
  g.stroke();
}

function noiseFill(g: CanvasRenderingContext2D, w: number, h: number, base: number, amp: number, r: () => number) {
  const img = g.createImageData(g.canvas.width, g.canvas.height);
  for (let i = 0; i < img.width * img.height; i++) {
    const v = base + (r() - 0.5) * amp;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

/** Papierkorn für den Compositing-Pass (Graustufen, ~1). */
export function paperGrain() {
  return canvasTex(
    512,
    512,
    (g, w, h) => {
      const r = rng(11);
      noiseFill(g, w, h, 244, 18, r);
      // Fasern
      for (let i = 0; i < 260; i++) {
        g.strokeStyle = r() < 0.5 ? "rgba(120,110,100,0.07)" : "rgba(255,255,255,0.25)";
        g.lineWidth = 0.6 + r();
        const x = r() * w;
        const y = r() * h;
        const a = r() * Math.PI * 2;
        const l = 6 + r() * 22;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + Math.cos(a + 0.4) * l * 0.5, y + Math.sin(a + 0.4) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
      // weiche Wolken
      for (let i = 0; i < 24; i++) {
        const x = r() * w;
        const y = r() * h;
        const rad = 30 + r() * 90;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, `rgba(${r() < 0.5 ? "90,80,70" : "255,255,255"},0.05)`);
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    },
    { data: true, aniso: 1 },
  );
}

/** Marker-Strich für Wände: senkrechte, leicht überlappende Bahnen. Weiß ≈ 1, die Wandfarbe kommt aus dem Material. */
export function markerWall(seed = 3) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const bw = 20 + r() * 70;
      const a = 0.007 + r() * 0.016;
      const tint = r() < 0.7 ? "112,98,88" : "160,140,120";
      const gr = g.createLinearGradient(x, 0, x + bw, 0);
      gr.addColorStop(0, `rgba(${tint},0)`);
      gr.addColorStop(0.15, `rgba(${tint},${a})`);
      gr.addColorStop(0.85, `rgba(${tint},${a * 0.8})`);
      gr.addColorStop(1, `rgba(${tint},0)`);
      g.fillStyle = gr;
      const y0 = r() < 0.5 ? 0 : r() * h * 0.6;
      g.fillRect(x, y0, bw, h);
      if (x + bw > w) g.fillRect(x - w, y0, bw, h);
    }
    // feiner Putz
    const img = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
    for (let i = 0; i < img.width * img.height; i++) {
      const n = (r() - 0.5) * 4;
      img.data[i * 4] += n;
      img.data[i * 4 + 1] += n;
      img.data[i * 4 + 2] += n;
    }
    g.putImageData(img, 0, 0);
  });
}

export interface PlankOpts {
  base: string;
  seed?: number;
  rows?: number;
  grain?: string;
  seam?: string;
  vary?: number;
}

/** Dielen mit Stoßfugen und Bleistift-Maserung; eine Kachel ≈ 2,4 m. */
export function planks(o: PlankOpts) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(o.seed ?? 5);
    const rows = o.rows ?? 8;
    const rh = h / rows;
    const base = new THREE.Color(o.base);
    for (let row = 0; row < rows; row++) {
      let x = -r() * 500;
      while (x < w) {
        const len = 320 + r() * 420;
        const c = base.clone().offsetHSL(0, (r() - 0.5) * 0.04, (r() - 0.5) * (o.vary ?? 0.07));
        g.fillStyle = `#${c.getHexString()}`;
        g.fillRect(x, row * rh, len, rh);
        if (x + len > w) g.fillRect(x - w, row * rh, len, rh);
        // Maserung
        g.strokeStyle = o.grain ?? "rgba(70,45,25,0.16)";
        for (let k = 0; k < 9; k++) {
          g.lineWidth = 0.6 + r() * 1.1;
          const yy = row * rh + 4 + r() * (rh - 8);
          const amp = 2 + r() * 5;
          g.beginPath();
          for (let s = 0; s <= 12; s++) {
            const px = x + (len * s) / 12;
            const py = yy + Math.sin(s * 0.9 + k) * amp * (0.4 + r() * 0.6);
            if (s === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.stroke();
        }
        if (r() < 0.35) {
          g.strokeStyle = "rgba(70,45,25,0.25)";
          g.lineWidth = 1;
          const kx = x + r() * len;
          const ky = row * rh + rh * (0.3 + r() * 0.4);
          g.beginPath();
          g.ellipse(kx, ky, 7 + r() * 6, 3 + r() * 2, 0, 0, Math.PI * 2);
          g.stroke();
        }
        // Stoßfuge
        g.strokeStyle = o.seam ?? "rgba(60,38,22,0.55)";
        g.lineWidth = 2;
        pencil(g, x + len, row * rh, x + len, row * rh + rh, r, 0.6);
        x += len;
      }
      g.strokeStyle = o.seam ?? "rgba(60,38,22,0.55)";
      g.lineWidth = 2.2;
      pencil(g, 0, row * rh, w, row * rh, r, 0.8);
    }
  });
}

export function concrete(seed = 9, base = 206) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    noiseFill(g, w, h, base, 10, r);
    for (let i = 0; i < 90; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 40 + r() * 160;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const dark = r() < 0.5;
      gr.addColorStop(0, dark ? "rgba(80,70,60,0.07)" : "rgba(255,255,255,0.08)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = "rgba(60,50,45,0.18)";
    for (let i = 0; i < 7; i++) {
      g.lineWidth = 0.8;
      let x = r() * w;
      let y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 8; s++) {
        x += (r() - 0.5) * 60;
        y += (r() - 0.3) * 40;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // Fuge der Bodenplatten
    g.strokeStyle = "rgba(60,50,45,0.32)";
    g.lineWidth = 2;
    pencil(g, 0, 1, w, 1, r, 0.5);
    pencil(g, 1, 0, 1, h, r, 0.5);
  });
}

/** Ziegel im Läuferverband; eine Kachel = 2 m × 2 m. `painted` = weiß gestrichen. */
export function brick(seed = 4, painted = false) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    const bw = 115;
    const bh = 38.4;
    g.fillStyle = painted ? "#e9e4dc" : "#c9b6a4";
    g.fillRect(0, 0, w, h);
    const rows = Math.round(h / bh);
    for (let row = 0; row < rows; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -off; x < w; x += bw) {
        const v = (r() - 0.5) * (painted ? 10 : 26);
        const c = painted ? [238 + v, 233 + v, 225 + v] : [176 + v, 120 + v * 0.8, 92 + v * 0.6];
        g.fillStyle = `rgb(${c.join(",")})`;
        g.fillRect(x + 3, row * bh + 3, bw - 6, bh - 6);
        if (x + bw > w) g.fillRect(x - w + 3, row * bh + 3, bw - 6, bh - 6);
        g.strokeStyle = painted ? "rgba(70,60,50,0.28)" : "rgba(60,35,25,0.38)";
        g.lineWidth = 1.4;
        g.strokeRect(x + 3, row * bh + 3, bw - 6, bh - 6);
        if (r() < 0.25) {
          g.strokeStyle = painted ? "rgba(90,80,70,0.12)" : "rgba(60,35,25,0.16)";
          for (let k = 0; k < 5; k++) pencil(g, x + 8 + k * 6, row * bh + bh - 8, x + 18 + k * 6, row * bh + 8, r, 0.5);
        }
      }
    }
  });
}

/** Ornamentteppich für den Salon: Bordüren, Gitter, Medaillon. Seitenverhältnis 3:2. */
export function ornamentCarpet(seed = 21, field = "#A8431A", gold = "#D9A445", cream = "#F2E3C6", dark = "#5A220F") {
  return canvasTex(
    2048,
    1366,
    (g, w, h) => {
      const r = rng(seed);
      g.fillStyle = dark;
      g.fillRect(0, 0, w, h);
      const band = (inset: number, color: string, lw: number) => {
        g.strokeStyle = color;
        g.lineWidth = lw;
        g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      };
      g.fillStyle = field;
      g.fillRect(150, 150, w - 300, h - 300);
      band(40, gold, 6);
      band(130, gold, 4);
      band(150, cream, 2);
      // Bordürenmotiv
      g.fillStyle = gold;
      const motif = (x: number, y: number, s: number) => {
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const rr = i % 2 ? s * 0.45 : s;
          g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
      };
      for (let x = 100; x < w - 60; x += 70) {
        motif(x, 85, 18);
        motif(x, h - 85, 18);
      }
      for (let y = 160; y < h - 120; y += 70) {
        motif(85, y, 18);
        motif(w - 85, y, 18);
      }
      // Gitter im Feld
      g.strokeStyle = "rgba(217,164,69,0.55)";
      g.lineWidth = 2.5;
      const step = 120;
      g.save();
      g.beginPath();
      g.rect(160, 160, w - 320, h - 320);
      g.clip();
      for (let k = -h; k < w + h; k += step) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k + h, h);
        g.stroke();
        g.beginPath();
        g.moveTo(k, h);
        g.lineTo(k + h, 0);
        g.stroke();
      }
      g.fillStyle = "rgba(242,227,198,0.65)";
      for (let x = 160; x < w - 160; x += step) {
        for (let y = 160 + ((x / step) % 2 ? step / 2 : 0); y < h - 160; y += step) {
          g.beginPath();
          g.arc(x + (r() - 0.5) * 2, y, 6, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
      // Ranken und Blüten zwischen dem Gitter, wie bei einem geknüpften Teppich
      g.save();
      g.beginPath();
      g.rect(160, 160, w - 320, h - 320);
      g.clip();
      for (let k = 0; k < 1500; k++) {
        const x = 160 + r() * (w - 320);
        const y = 160 + r() * (h - 320);
        const s = 4 + r() * 9;
        g.fillStyle = r() < 0.45 ? `${gold}99` : r() < 0.6 ? `${dark}aa` : `${cream}77`;
        const n = 4 + Math.floor(r() * 3);
        const a0 = r() * 6.28;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * Math.PI * 2;
          g.beginPath();
          g.ellipse(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.7, s * 0.6, s * 0.26, a, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
      // Medaillon
      const cx = w / 2;
      const cy = h / 2;
      // Medaillon als gestufte Raute (wie bei geknüpften Teppichen), mit Anhängern oben und unten
      const lozenge = (rx: number, ry: number, col: string, step: number) => {
        g.fillStyle = col;
        g.beginPath();
        const n = Math.max(4, Math.round(ry / step));
        // rechte Hälfte von oben nach unten treppenförmig, dann links zurück
        for (let k = 0; k <= 2 * n; k++) {
          const t = k / n - 1;
          const y = cy + t * ry;
          const x = rx * (1 - Math.abs(t));
          if (k === 0) g.moveTo(cx, y);
          else g.lineTo(cx + x, y - (ry / n) * 0.5);
          g.lineTo(cx + x, y);
        }
        for (let k = 2 * n; k >= 0; k--) {
          const t = k / n - 1;
          const y = cy + t * ry;
          const x = rx * (1 - Math.abs(t));
          g.lineTo(cx - x, y);
          g.lineTo(cx - x, y - (ry / n) * 0.5);
        }
        g.closePath();
        g.fill();
      };
      for (const [rx, ry, col] of [
        [440, 330, dark],
        [420, 312, gold],
        [396, 292, field],
        [300, 222, cream],
        [282, 208, dark],
        [190, 140, gold],
        [172, 126, field],
        [70, 52, gold],
        [34, 26, dark],
      ] as [number, number, string][])
        lozenge(rx, ry, col, 18);
      // Anhänger
      for (const sy of [-1, 1]) {
        g.fillStyle = gold;
        g.fillRect(cx - 18, cy + sy * 330 - (sy > 0 ? 0 : 60), 36, 60);
        g.fillStyle = dark;
        g.fillRect(cx - 54, cy + sy * 390 - 18, 108, 36);
      }
      // kleine Blüten im Feld des Medaillons
      g.fillStyle = cream;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.beginPath();
        g.arc(cx + Math.cos(a) * 240, cy + Math.sin(a) * 160, 9, 0, Math.PI * 2);
        g.fill();
      }
      // leicht ungleiche Farbbäder und Laufspuren
      for (let k = 0; k < 90; k++) {
        const y = r() * h;
        g.fillStyle = `rgba(${r() < 0.5 ? "20,8,4" : "255,225,190"},${0.02 + r() * 0.035})`;
        g.fillRect(0, y, w, 4 + r() * 26);
      }
      for (let k = 0; k < 26; k++) {
        const [x, y, q] = [r() * w, r() * h, 120 + r() * 320];
        const gr = g.createRadialGradient(x, y, 0, x, y, q);
        gr.addColorStop(0, r() < 0.5 ? "rgba(20,8,4,0.12)" : "rgba(255,220,180,0.1)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(x - q, y - q, q * 2, q * 2);
      }
      // Abnutzung
      const img = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
      for (let i = 0; i < img.width * img.height; i += 1) {
        const n = (r() - 0.5) * 14;
        img.data[i * 4] += n;
        img.data[i * 4 + 1] += n;
        img.data[i * 4 + 2] += n;
      }
      g.putImageData(img, 0, 0);
    },
    { wrap: false },
  );
}

/** Gewebter Teppich mit Randstreifen. */
export function wovenRug(base: string, stripe: string, seed = 2, w = 1024, h = 768) {
  return canvasTex(
    w,
    h,
    (g) => {
      const r = rng(seed);
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) {
        g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${0.025 + r() * 0.035})`;
        g.fillRect(0, y, w, 2);
      }
      for (let x = 0; x < w; x += 4) {
        g.fillStyle = `rgba(0,0,0,${0.015 + r() * 0.02})`;
        g.fillRect(x, 0, 1.5, h);
      }
      g.strokeStyle = stripe;
      g.lineWidth = 10;
      g.strokeRect(44, 44, w - 88, h - 88);
      g.lineWidth = 3;
      g.strokeRect(70, 70, w - 140, h - 140);
    },
    { wrap: false },
  );
}

export function marble(seed = 8) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    noiseFill(g, w, h, 240, 8, r);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(120,110,105,${0.08 + r() * 0.16})`;
      g.lineWidth = 0.6 + r() * 2.2;
      let x = r() * w;
      let y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 14; s++) {
        x += 30 + r() * 60;
        y += (r() - 0.5) * 70;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

export function cork(seed = 6) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#c69a6a";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "90,55,25" : "235,200,150"},${0.12 + r() * 0.2})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3);
    }
  });
}

/** Weiche Kontaktschatten-Ellipse (für Möbel). */
export function blobTexture() {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.55, "rgba(255,255,255,0.55)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
    { data: true, wrap: false, aniso: 1 },
  );
}

/** Lichtkegel: vertikaler Verlauf für Sonnenbahnen. */
export function beamTexture() {
  return canvasTex(
    64,
    256,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "rgba(255,255,255,0.9)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      const gx = g.createLinearGradient(0, 0, w, 0);
      gx.addColorStop(0, "rgba(0,0,0,1)");
      gx.addColorStop(0.2, "rgba(0,0,0,0)");
      gx.addColorStop(0.8, "rgba(0,0,0,0)");
      gx.addColorStop(1, "rgba(0,0,0,1)");
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = gx;
      g.fillRect(0, 0, w, h);
    },
    { data: true, wrap: false, aniso: 1 },
  );
}

// ---------------------------------------------------------------------------
// Schrift und Papier
// ---------------------------------------------------------------------------

export function wrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const wd of words) {
    const test = line ? `${line} ${wd}` : wd;
    if (g.measureText(test).width > maxW && line) {
      lines.push(line);
      line = wd;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export function textBlock(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lh: number,
  font: string,
  color: string,
): number {
  g.font = font;
  g.fillStyle = color;
  g.textBaseline = "alphabetic";
  const lines = wrapLines(g, text, maxW);
  lines.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}

/** Gekritzelte Zeilen (Handschrift-Andeutung, ohne Text). */
export function scribble(g: CanvasRenderingContext2D, x: number, y: number, w: number, lines: number, lh: number, r: () => number, color = "rgba(28,18,12,0.55)") {
  g.strokeStyle = color;
  g.lineWidth = Math.max(1.2, lh * 0.08);
  for (let i = 0; i < lines; i++) {
    const lw = w * (i === lines - 1 ? 0.4 + r() * 0.3 : 0.75 + r() * 0.25);
    g.beginPath();
    let px = x;
    const py = y + i * lh;
    g.moveTo(px, py);
    while (px < x + lw) {
      px += 6 + r() * 10;
      g.lineTo(px, py + (r() - 0.5) * lh * 0.35);
    }
    g.stroke();
  }
}

/** Ein Blatt Papier mit Titel und Text (Dokumente, Dossiers, Verträge). */
export function documentTex(
  title: string,
  body: string[],
  o: { w?: number; h?: number; seed?: number; accent?: string; serif?: boolean; stamp?: string; lined?: boolean } = {},
) {
  const W = o.w ?? 1024;
  const H = o.h ?? 1448;
  return canvasTex(
    W,
    H,
    (g, w, h) => {
      const r = rng(o.seed ?? 1);
      g.fillStyle = "#fbf8f2";
      g.fillRect(0, 0, w, h);
      const m = w * 0.1;
      g.fillStyle = o.accent ?? ORANGE;
      g.fillRect(m, m * 0.8, w * 0.12, 6);
      let y = textBlock(g, title, m, m * 0.8 + w * 0.08, w - m * 2, w * 0.07, `700 ${Math.round(w * 0.055)}px ${o.serif ? SERIF : SANS}`, INK);
      y += w * 0.03;
      for (const para of body) {
        if (para === "~") {
          scribble(g, m, y, w - m * 2, 3, w * 0.045, r);
          y += w * 0.15;
          continue;
        }
        y = textBlock(g, para, m, y, w - m * 2, w * 0.045, `400 ${Math.round(w * 0.032)}px ${o.serif ? SERIF : SANS}`, "#3A2A20");
        y += w * 0.03;
      }
      if (o.lined) {
        g.strokeStyle = "rgba(60,80,120,0.18)";
        g.lineWidth = 2;
        for (let yy = y + w * 0.04; yy < h - m; yy += w * 0.05) {
          g.beginPath();
          g.moveTo(m, yy);
          g.lineTo(w - m, yy);
          g.stroke();
        }
      }
      if (o.stamp) {
        g.save();
        g.translate(w * 0.72, h * 0.86);
        g.rotate(-0.18);
        g.strokeStyle = "rgba(198,82,32,0.75)";
        g.lineWidth = 5;
        g.strokeRect(-w * 0.17, -w * 0.05, w * 0.34, w * 0.1);
        g.font = `800 ${Math.round(w * 0.04)}px ${SANS}`;
        g.fillStyle = "rgba(198,82,32,0.8)";
        g.textAlign = "center";
        g.fillText(o.stamp, 0, w * 0.014);
        g.restore();
      }
    },
    { wrap: false },
  );
}

/** Kunstwerke für Rahmen: Stil 0–5 abstrakt, 6–10 Landschaften (landscapes.ts, je Raum eine). */
export function artwork(style: number, w = 1024, h = 1280) {
  if (style >= 6) return canvasTex(w, h, (g) => paintLandscape(g, w, h, LANDSCAPES[(style - 6) % LANDSCAPES.length]), { wrap: false });
  return canvasTex(
    w,
    h,
    (g) => {
      const r = rng(100 + style * 17);
      const bg = ["#F4EDE3", "#EFE6D8", "#1C120C", "#F7F1E8", "#E9DED0", "#FBF6EE"][style % 6];
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      switch (style % 6) {
        case 0: {
          // Sonne über Horizont
          g.fillStyle = ORANGE;
          g.beginPath();
          g.arc(w * 0.5, h * 0.42, w * 0.24, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "#1C120C";
          g.fillRect(0, h * 0.62, w, h * 0.38);
          g.fillStyle = "#C65220";
          g.fillRect(0, h * 0.62, w, h * 0.03);
          break;
        }
        case 1: {
          // Bauhaus-Komposition
          g.fillStyle = "#1C120C";
          g.fillRect(w * 0.1, h * 0.12, w * 0.45, h * 0.45);
          g.fillStyle = ORANGE;
          g.beginPath();
          g.arc(w * 0.62, h * 0.55, w * 0.25, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "#F6A160";
          g.beginPath();
          g.moveTo(w * 0.15, h * 0.88);
          g.lineTo(w * 0.55, h * 0.62);
          g.lineTo(w * 0.85, h * 0.88);
          g.fill();
          break;
        }
        case 2: {
          // Linien auf Dunkel
          g.strokeStyle = "rgba(246,161,96,0.85)";
          for (let i = 0; i < 60; i++) {
            g.lineWidth = 1 + r() * 2;
            g.beginPath();
            const y = h * 0.15 + i * h * 0.012;
            g.moveTo(w * 0.1, y);
            for (let x = w * 0.1; x <= w * 0.9; x += w * 0.04) g.lineTo(x, y + Math.sin(x * 0.01 + i * 0.25) * h * 0.04 * (i / 60));
            g.stroke();
          }
          break;
        }
        case 3: {
          // Aquarell-Landschaft
          for (let i = 0; i < 6; i++) {
            const y = h * (0.35 + i * 0.1);
            g.fillStyle = `rgba(${[198, 82, 32].map((c, k) => Math.round(c + (255 - c) * (0.8 - i * 0.12) + k)).join(",")},0.9)`;
            g.beginPath();
            g.moveTo(0, h);
            g.lineTo(0, y);
            for (let x = 0; x <= w; x += w / 20) g.lineTo(x, y + Math.sin(x * 0.006 + i * 2) * h * 0.03 + (r() - 0.5) * 6);
            g.lineTo(w, h);
            g.fill();
          }
          break;
        }
        case 4: {
          // Raster aus Kreisen
          for (let y = 0; y < 5; y++)
            for (let x = 0; x < 4; x++) {
              g.fillStyle = r() < 0.3 ? ORANGE : r() < 0.5 ? "#1C120C" : "#C9B8A6";
              g.beginPath();
              g.arc(w * (0.2 + x * 0.2), h * (0.14 + y * 0.18), w * 0.075, 0, Math.PI * 2);
              g.fill();
            }
          break;
        }
        default: {
          // Tusche-Pinselstrich
          g.strokeStyle = "#1C120C";
          g.lineCap = "round";
          for (let i = 0; i < 3; i++) {
            g.lineWidth = w * (0.05 - i * 0.012);
            g.beginPath();
            g.arc(w * 0.5, h * 0.48, w * (0.3 - i * 0.02), Math.PI * (0.15 + i * 0.1), Math.PI * (1.85 - i * 0.05));
            g.stroke();
          }
          g.fillStyle = ORANGE;
          g.beginPath();
          g.arc(w * 0.66, h * 0.36, w * 0.04, 0, Math.PI * 2);
          g.fill();
        }
      }
      // Papierkante
      g.strokeStyle = "rgba(0,0,0,0.12)";
      g.lineWidth = 4;
      g.strokeRect(2, 2, w - 4, h - 4);
    },
    { wrap: false },
  );
}

export const ART_STYLES = 11;

/** Eigenes Bild (Upload) in einen Rahmen einpassen. */
export function imageTexture(img: HTMLImageElement, aspect: number) {
  const W = 1024;
  const H = Math.round(W / aspect);
  return canvasTex(
    W,
    H,
    (g, w, h) => {
      const s = Math.max(w / img.width, h / img.height);
      const iw = img.width * s;
      const ih = img.height * s;
      g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
    },
    { wrap: false },
  );
}

/** Foto als Textur (lädt nach; bis dahin ein ruhiger Farbton) */
export function photoTexture(url: string, tone: string, done?: () => void) {
  const c = document.createElement("canvas");
  c.width = c.height = 2;
  const g = c.getContext("2d")!;
  g.fillStyle = tone;
  g.fillRect(0, 0, 2, 2);
  const t = new THREE.Texture<HTMLCanvasElement | HTMLImageElement>(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  const img = new Image();
  img.onload = () => {
    t.dispose();
    t.image = img;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 8;
    t.needsUpdate = true;
    done?.();
  };
  img.src = url;
  return t;
}
