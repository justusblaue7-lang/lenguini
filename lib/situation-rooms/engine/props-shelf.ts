import * as THREE from "three";
import { B, C, G, M, RB, group, mat, glow, rod } from "./kit";
import { HAND, INK, ORANGE, SANS, SERIF, canvasTex, rng } from "./textures";

/**
 * Das Bücherregal jedes Raums – angeklickt öffnet sich das digitale Regal mit den Texten, die der
 * Tutor über Google Drive in den Raum stellt (Lesen mit Randnotizen und Markieren, Download).
 * Jeder Raum hat sein eigenes Regal:
 *   job        – cleanes weißes Regal mit Bewerbungsunterlagen
 *   frieden    – Massivholzvitrine mit Glastüren und politischen Manifesten
 *   zukunft    – futuristisches Regal mit Lichtkanten, Tablets statt Büchern
 *   business   – Regal aus recycelten Kisten, Bücher sind Holztafeln
 *   studio     – Industrieregal mit Drehbüchern
 * (Die Dachstube nutzt ihr großes Bücherregal.) Ursprung unten mittig, Vorderseite nach +z.
 */
type Mat = THREE.Material;

function label(text: string, o: { w?: number; h?: number; bg: string; fg: string; font?: string; size?: number; rot?: boolean }) {
  const w = o.w ?? 256;
  const h = o.h ?? 64;
  return canvasTex(
    w,
    h,
    (g) => {
      g.fillStyle = o.bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = o.fg;
      g.font = `700 ${o.size ?? 30}px ${o.font ?? SANS}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, w / 2, h / 2 + 2);
    },
    { wrap: false },
  );
}

/** Etikett/Cover als Fläche vor einer Box (Mittelpunkt x,y, Vorderkante z). */
function face(p: THREE.Object3D, w: number, h: number, tex: THREE.Texture, x: number, y: number, z: number, emissive = false) {
  return M(G.plane(w, h), emissive ? glow("#ffffff", { map: tex }) : mat("#ffffff", { map: tex }), [x, y, z], undefined, p, { noShadow: true });
}

// ── A · der ideale Job: weißes Regal mit Bewerbungsunterlagen ───────────────

function jobShelf() {
  const g = group();
  const white = mat("#f6f5f2");
  const edge = mat("#e6e3dd");
  const W = 1.3;
  const H = 1.92;
  const D = 0.38;
  for (const s of [-1, 1]) B(g, 0.025, H, D, white, s * (W / 2 - 0.0125), 0, 0);
  B(g, W, 0.02, D, edge, 0, 0.06, 0);
  const levels = [0.08, 0.5, 0.94, 1.38, 1.9];
  levels.forEach((y) => B(g, W - 0.05, 0.022, D - 0.01, white, 0, y, 0));
  B(g, W, H, 0.012, mat("#efede8"), 0, 0, -D / 2 + 0.006);
  B(g, W, 0.06, 0.02, white, 0, 0, D / 2 - 0.01);

  const r = rng(11);
  // Fach 1 (unten): Ablagebox „Bewerbung“, Papierstapel
  RB(g, 0.42, 0.3, 0.3, 0.01, mat("#2b2522"), -0.36, 0.1, 0);
  face(g, 0.3, 0.075, label("BEWERBUNG", { bg: "#2b2522", fg: "#F6A160", size: 26 }), -0.36, 0.28, 0.151);
  for (let i = 0; i < 9; i++) B(g, 0.3, 0.006, 0.22, mat(i % 3 ? "#fbfaf6" : "#f1eee7"), 0.3 + (r() - 0.5) * 0.02, 0.1 + i * 0.007, (r() - 0.5) * 0.02);
  // Fach 2: Bewerbungsmappen stehend
  const folders = ["#F26A21", "#f4efe7", "#d9d4cd", "#1C120C", "#f4efe7", "#C65220", "#e9dcc4"];
  folders.forEach((c, i) => {
    const f = group(g, [-0.52 + i * 0.075, 0.52, 0]);
    f.rotation.z = i === 6 ? -0.14 : 0;
    B(f, 0.035, 0.32, 0.26, mat(c), 0, 0, 0);
  });
  face(g, 0.03, 0.2, label("LEBENSLAUF", { w: 64, h: 256, bg: "#F26A21", fg: "#ffffff", size: 24 }), -0.52, 0.68, 0.131);
  // Fach 2 rechts: Klemmbrett mit Lebenslauf, angelehnt
  const cv = group(g, [0.36, 0.52, 0.02]);
  cv.rotation.x = -0.18;
  B(cv, 0.26, 0.36, 0.012, mat("#8d6a4a"), 0, 0, 0);
  face(cv, 0.22, 0.3, cvTex(), 0, 0.17, 0.007);
  // Fach 3: Ordner mit Rückenschildern
  const binders = [["ZEUGNISSE", "#1C120C"], ["ZERTIFIKATE", "#f4efe7"], ["ANSCHREIBEN", "#F26A21"], ["PORTFOLIO", "#d9d4cd"]];
  binders.forEach(([t, c], i) => {
    const x = -0.45 + i * 0.105;
    B(g, 0.08, 0.36, 0.3, mat(c), x, 0.96, 0);
    face(g, 0.05, 0.22, label(t, { w: 64, h: 280, bg: c === "#1C120C" ? "#2b2522" : "#ffffff", fg: c === "#1C120C" ? "#F6A160" : INK, size: 20 }), x, 1.16, 0.151);
  });
  C(g, 0.07, 0.06, 0.14, mat("#f1ece3"), 0.35, 0.96, 0, 18);
  for (let i = 0; i < 5; i++) rod(g, [0.35, 1.08, 0], [0.35 + Math.cos(i * 1.3) * 0.12, 1.3 + r() * 0.08, Math.sin(i * 1.3) * 0.06], 0.012, mat("#6f8a5c"), 5);
  // Fach 4: Visitenkarten, Laptop zugeklappt
  B(g, 0.34, 0.025, 0.24, mat("#c9ccce"), -0.3, 1.4, 0);
  B(g, 0.16, 0.05, 0.1, mat("#ffffff"), 0.32, 1.4, 0.02);
  return g;
}

function cvTex() {
  return canvasTex(
    220,
    300,
    (g, w, h) => {
      const r = rng(4);
      g.fillStyle = "#fbfaf6";
      g.fillRect(0, 0, w, h);
      g.fillStyle = ORANGE;
      g.fillRect(0, 0, w, 10);
      g.fillStyle = INK;
      g.font = `700 22px ${SANS}`;
      g.fillText("Lebenslauf", 18, 44);
      g.fillStyle = "rgba(28,18,12,0.5)";
      for (let i = 0; i < 12; i++) g.fillRect(18, 70 + i * 18, 60 + r() * 120, 4);
    },
    { wrap: false },
  );
}

// ── B · politische Verhandlung: Massivholzvitrine mit Manifesten ─────────────

function manifestoTex(party: string, color: string, emblem: string) {
  return canvasTex(
    200,
    280,
    (g, w, h) => {
      g.fillStyle = "#f6efe0";
      g.fillRect(0, 0, w, h);
      g.fillStyle = color;
      g.fillRect(0, 0, w, 92);
      g.fillStyle = "#ffffff";
      g.font = `600 15px ${SANS}`;
      g.textAlign = "center";
      g.fillText(party, w / 2, 32);
      g.font = `700 40px ${SERIF}`;
      g.fillText(emblem, w / 2, 76);
      g.fillStyle = INK;
      g.font = `700 30px ${SERIF}`;
      g.fillText("MANIFEST", w / 2, 140);
      g.fillStyle = "rgba(28,18,12,0.35)";
      for (let i = 0; i < 6; i++) g.fillRect(34, 168 + i * 14, w - 68 - (i % 2) * 30, 3);
      g.strokeStyle = color;
      g.lineWidth = 6;
      g.strokeRect(6, 6, w - 12, h - 12);
    },
    { wrap: false },
  );
}

function vitrine() {
  const g = group();
  const wood = mat("#5a3420");
  const dark = mat("#3b2215");
  const brass = mat("#c9a35a");
  // so hoch, dass sie unter dem Wahlplakat darüber bleibt
  const W = 1.4;
  const H = 1.62;
  const D = 0.46;
  // Sockel, Korpus, Kranzgesims
  RB(g, W + 0.06, 0.16, D + 0.04, 0.01, dark, 0, 0, 0);
  for (const s of [-1, 1]) B(g, 0.06, H - 0.3, D, wood, s * (W / 2 - 0.03), 0.16, 0);
  B(g, W, H - 0.3, 0.02, wood, 0, 0.16, -D / 2 + 0.01);
  B(g, W, 0.05, D, wood, 0, 0.16, 0);
  B(g, W, 0.08, D, wood, 0, H - 0.22, 0);
  RB(g, W + 0.12, 0.08, D + 0.1, 0.02, dark, 0, H - 0.14, 0.01);
  RB(g, W + 0.16, 0.04, D + 0.14, 0.015, wood, 0, H - 0.06, 0.01);
  // Innenbeleuchtung oben, warm
  B(g, W - 0.16, 0.012, 0.04, glow("#ffd9a0", { hdr: 1.6 }), 0, H - 0.235, -0.1);
  // Glasböden
  const glass = mat("#e8f0ee", { transparent: true, opacity: 0.22 });
  const shelves = [0.56, 1.02];
  shelves.forEach((y) => B(g, W - 0.12, 0.012, D - 0.06, glass, 0, y, -0.01));
  // Manifeste: Hefte, zur Ansicht schräg aufgestellt, Schriftrollen
  const parties: [string, string, string][] = [
    ["LENGUINI-PARTEI", "#F26A21", "A"],
    ["LEOPARD-PARTEI", "#2F7A4C", "B"],
    ["LÖWEN-PARTEI", "#5E3B8C", "C"],
  ];
  shelves.forEach((y, row) => {
    parties.forEach(([name, color, em], i) => {
      const x = -0.42 + i * 0.42;
      const book = group(g, [x, y + 0.012, -0.06]);
      book.rotation.x = -0.22;
      B(book, 0.2, 0.28, 0.012, mat(color), 0, 0, 0);
      face(book, 0.19, 0.27, manifestoTex(name, color, row === 0 ? "§" : em), 0, 0.14, 0.0065);
      // Ständer
      B(g, 0.12, 0.01, 0.08, brass, x, y + 0.012, 0.06);
    });
  });
  // unten: zwei Schriftrollen mit Band
  for (const [x, c] of [[-0.3, "#F26A21"], [0.25, "#5E3B8C"]] as const) {
    const sc = M(G.cyl(0.045, 0.045, 0.5, 16), mat("#efe3c8"), [x, 0.27, 0.02], [0, 0, Math.PI / 2], g);
    sc.castShadow = true;
    M(G.cyl(0.048, 0.048, 0.03, 16), mat(c), [x, 0.27, 0.02], [0, 0, Math.PI / 2], g);
  }
  // Glastüren mit Holzrahmen und Messinggriffen
  for (const s of [-1, 1]) {
    const door = group(g, [s * (W / 4), 0.21, D / 2 + 0.005]);
    const dw = W / 2 - 0.06;
    const dh = H - 0.47;
    M(G.plane(dw - 0.06, dh - 0.06), mat("#dfe9e6", { transparent: true, opacity: 0.16 }), [0, dh / 2, 0.004], undefined, door, { noShadow: true });
    B(door, dw, 0.04, 0.025, wood, 0, 0, 0);
    B(door, dw, 0.04, 0.025, wood, 0, dh - 0.04, 0);
    for (const t of [-1, 1]) B(door, 0.04, dh, 0.025, wood, t * (dw / 2 - 0.02), 0, 0);
    B(door, dw - 0.06, 0.02, 0.02, wood, 0, dh * 0.52, 0);
    C(door, 0.012, 0.012, 0.05, brass, -s * (dw / 2 - 0.06), dh * 0.5, 0.03, 10).rotation.x = Math.PI / 2;
  }
  // Messingschild
  face(g, 0.36, 0.07, label("MANIFESTE", { bg: "#c9a35a", fg: "#3a2410", font: SERIF, size: 34 }), 0, H - 0.18, D / 2 + 0.062);
  return g;
}

// ── C · Stadt der Zukunft: futuristisches Regal, Tablets statt Bücher ───────

function tabletTex(seed: number, title: string) {
  return canvasTex(
    180,
    240,
    (g, w, h) => {
      const r = rng(seed);
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, "#1e2a33");
      grd.addColorStop(1, "#0d1418");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      g.fillStyle = ORANGE;
      g.fillRect(14, 16, 40, 6);
      g.fillStyle = "#ffffff";
      g.font = `700 20px ${SANS}`;
      g.fillText(title, 14, 50);
      g.fillStyle = "rgba(255,255,255,0.55)";
      for (let i = 0; i < 8; i++) g.fillRect(14, 70 + i * 16, 60 + r() * 90, 4);
      g.fillStyle = "rgba(246,161,96,0.85)";
      g.beginPath();
      g.arc(w - 40, h - 44, 18, 0, Math.PI * 2);
      g.fill();
    },
    { wrap: false },
  );
}

function futureShelf() {
  const g = group();
  const shell = mat("#f3f5f6");
  const lightM = glow("#ffd9b0", { hdr: 1.8 });
  const W = 1.4;
  const H = 1.95;
  const D = 0.36;
  // abgerundeter Rahmen: zwei Säulen und Bögen oben/unten
  for (const s of [-1, 1]) RB(g, 0.08, H - 0.1, D, 0.035, shell, s * (W / 2 - 0.04), 0.05, 0);
  RB(g, W, 0.08, D, 0.035, shell, 0, H - 0.08, 0);
  RB(g, W, 0.08, D, 0.035, shell, 0, 0.0, 0);
  // Lichtkanten
  for (const s of [-1, 1]) B(g, 0.012, H - 0.2, 0.012, lightM, s * (W / 2 - 0.085), 0.1, D / 2 - 0.02);
  B(g, W - 0.18, 0.012, 0.012, lightM, 0, H - 0.1, D / 2 - 0.02);
  // schwebende Böden mit Lichtband unten
  const shelves = [0.45, 0.95, 1.45];
  const r = rng(5);
  const titles = ["Energie", "Mobilität", "Wasser", "Klima", "Grün", "2050", "Wohnen", "Ideen", "Daten"];
  let k = 0;
  shelves.forEach((y) => {
    RB(g, W - 0.18, 0.035, D - 0.04, 0.015, shell, 0, y, 0);
    B(g, W - 0.24, 0.006, 0.02, lightM, 0, y - 0.006, D / 2 - 0.05);
    // drei Tablets je Boden auf schmalen Ständern
    for (let i = 0; i < 3; i++) {
      const x = -0.4 + i * 0.4 + (r() - 0.5) * 0.04;
      const t = group(g, [x, y + 0.035, -0.02]);
      t.rotation.x = -0.2;
      RB(t, 0.21, 0.28, 0.012, 0.01, mat("#20262b"), 0, 0.01, 0);
      face(t, 0.19, 0.25, tabletTex(10 + k, titles[k % titles.length]), 0, 0.15, 0.0065, true);
      B(g, 0.08, 0.012, 0.06, mat("#c9ccce"), x, y + 0.035, 0.05);
      k++;
    }
  });
  // Sockel-Lichtband
  B(g, W - 0.1, 0.01, 0.02, lightM, 0, 0.002, D / 2 + 0.01);
  return g;
}

// ── F · Ideenwerkstatt: Regal aus recycelten Kisten, Holztafeln als Bücher ───

function boardTex(word: string, seed: number) {
  return canvasTex(
    160,
    220,
    (g, w, h) => {
      const r = rng(seed);
      g.fillStyle = "#c79a64";
      g.fillRect(0, 0, w, h);
      // Maserung
      g.strokeStyle = "rgba(120,78,40,0.35)";
      for (let i = 0; i < 14; i++) {
        g.lineWidth = 1 + r() * 2;
        g.beginPath();
        const y0 = r() * h;
        g.moveTo(0, y0);
        g.bezierCurveTo(w * 0.3, y0 + (r() - 0.5) * 30, w * 0.7, y0 + (r() - 0.5) * 30, w, y0 + (r() - 0.5) * 20);
        g.stroke();
      }
      // eingebrannte Schrift
      g.fillStyle = "#4a2a14";
      g.font = `700 30px ${HAND}`;
      g.textAlign = "center";
      g.save();
      g.translate(w / 2, h / 2);
      g.rotate(-Math.PI / 2);
      g.fillText(word, 0, 10);
      g.restore();
    },
    { wrap: false },
  );
}

function crate(p: THREE.Object3D, x: number, y: number, w: number, h: number, d: number, m: Mat) {
  const c = group(p, [x, y, 0]);
  B(c, w, 0.018, d, m, 0, 0, 0);
  B(c, w, 0.018, d, m, 0, h - 0.018, 0);
  for (const s of [-1, 1]) {
    // Seitenwände aus Latten mit Spalt
    for (let i = 0; i < 3; i++) B(c, 0.018, (h - 0.04) / 3 - 0.012, d, m, s * (w / 2 - 0.009), 0.022 + i * ((h - 0.04) / 3), 0);
  }
  B(c, w - 0.04, h - 0.04, 0.012, m, 0, 0.02, -d / 2 + 0.006);
  return c;
}

function recycledShelf() {
  const g = group();
  const pine = mat("#c9a27a");
  const pineDark = mat("#a8825c");
  const card = mat("#c8a47c");
  const r = rng(21);
  const cw = 0.47;
  const ch = 0.4;
  const d = 0.36;
  // Palette als Sockel
  B(g, 1.0, 0.02, 0.46, pineDark, 0, 0.1, 0);
  for (const x of [-0.46, 0, 0.46]) B(g, 0.08, 0.1, 0.46, pineDark, x, 0, 0);
  for (let i = 0; i < 5; i++) B(g, 1.0, 0.02, 0.07, pine, 0, 0.12, -0.18 + i * 0.09);
  // Kisten 2 × 3, leicht versetzt wie gestapelt
  const crates: [number, number][] = [];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) crates.push([(col - 0.5) * (cw + 0.02) + (r() - 0.5) * 0.02, 0.14 + row * (ch + 0.005)]);
  crates.forEach(([x, y], i) => crate(g, x, y, cw, ch, d, i % 3 === 1 ? pineDark : pine));
  // Holztafeln als „Bücher“ in jeder Kiste
  const words = ["IDEE", "PROTOTYP", "WERT", "KUNDE", "PREIS", "VISION"];
  crates.forEach(([x, y], i) => {
    const n = 3 + (i % 2);
    for (let j = 0; j < n; j++) {
      const b = group(g, [x - cw / 2 + 0.07 + j * 0.06, y + 0.02, 0.02]);
      b.rotation.z = j === n - 1 ? -0.22 : (r() - 0.5) * 0.04;
      const bh = 0.28 + r() * 0.06;
      B(b, 0.022, bh, 0.22, mat(j % 2 ? "#b8885a" : "#d2a56e"), 0, 0, 0);
    }
    // eine Tafel frontal mit Schrift
    const front = group(g, [x + 0.12, y + 0.02, 0.06]);
    front.rotation.x = -0.12;
    B(front, 0.16, 0.24, 0.02, mat("#d2a56e"), 0, 0, 0);
    face(front, 0.15, 0.22, boardTex(words[i], 40 + i), 0, 0.12, 0.011);
  });
  // Karton-Abschlussbrett oben mit Hanfseil
  B(g, 0.98, 0.03, d + 0.02, card, 0, 0.14 + 3 * (ch + 0.005), 0);
  rod(g, [-0.48, 1.42, 0.19], [0.48, 1.42, 0.19], 0.008, mat("#b99a6a"), 6);
  return g;
}

// ── E · Filmstudio: Industrieregal mit Drehbüchern ──────────────────────────

function scriptTex(n: number) {
  return canvasTex(
    180,
    240,
    (g, w, h) => {
      g.fillStyle = "#fbf8f2";
      g.fillRect(0, 0, w, h);
      g.fillStyle = INK;
      g.font = `700 16px ${SANS}`;
      g.textAlign = "center";
      g.fillText("DREHBUCH", w / 2, 70);
      g.font = `600 13px ${SANS}`;
      g.fillStyle = "rgba(28,18,12,0.6)";
      g.fillText(`Folge ${n}`, w / 2, 96);
      g.fillStyle = ORANGE;
      g.fillRect(w / 2 - 20, 110, 40, 3);
      g.fillStyle = "rgba(28,18,12,0.45)";
      g.font = `500 11px ${SANS}`;
      g.fillText("Fassung vom Set", w / 2, 200);
      // Musterklammern
      g.fillStyle = "#c9a35a";
      for (const y of [30, 120, 210]) {
        g.beginPath();
        g.arc(16, y, 5, 0, Math.PI * 2);
        g.fill();
      }
    },
    { wrap: false },
  );
}

function scriptShelf() {
  const g = group();
  const steel = mat("#2a2624");
  const board = mat("#8d6a4a");
  const W = 1.3;
  const H = 1.9;
  const D = 0.42;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.035, H, 0.035, steel, sx * (W / 2 - 0.0175), 0, sz * (D / 2 - 0.0175));
  const levels = [0.12, 0.58, 1.04, 1.5];
  levels.forEach((y) => {
    B(g, W, 0.03, D, board, 0, y, 0);
    for (const s of [-1, 1]) B(g, W, 0.03, 0.02, steel, 0, y - 0.005, s * (D / 2 - 0.01));
  });
  // Diagonalkreuz hinten
  rod(g, [-W / 2 + 0.03, 0.15, -D / 2 + 0.02], [W / 2 - 0.03, 1.5, -D / 2 + 0.02], 0.006, steel, 6);
  rod(g, [W / 2 - 0.03, 0.15, -D / 2 + 0.02], [-W / 2 + 0.03, 1.5, -D / 2 + 0.02], 0.006, steel, 6);
  const r = rng(8);
  const paper = mat("#fbf8f2");
  let n = 1;
  levels.slice(0, 3).forEach((y, li) => {
    // gebundene Drehbücher: liegende Stapel und stehende Reihe
    for (let s = 0; s < 2; s++) {
      const sx = -0.38 + s * 0.24;
      const cnt = 3 + Math.floor(r() * 3);
      for (let i = 0; i < cnt; i++) {
        const sc = group(g, [sx + (r() - 0.5) * 0.02, y + 0.03 + i * 0.022, (r() - 0.5) * 0.03]);
        sc.rotation.y = (r() - 0.5) * 0.12;
        B(sc, 0.2, 0.02, 0.27, paper, 0, 0, 0);
        B(sc, 0.2, 0.003, 0.27, mat(["#F26A21", "#1C120C", "#c9ccce", "#F6A160"][(i + li) % 4]), 0, 0.02, 0);
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = 0.12 + i * 0.05;
      const st = group(g, [x, y + 0.03, -0.02]);
      st.rotation.z = i === 4 ? -0.18 : 0;
      B(st, 0.03, 0.29, 0.21, paper, 0, 0, 0);
      B(st, 0.032, 0.29, 0.004, mat(i % 2 ? "#F26A21" : "#1C120C"), 0, 0, 0.105);
    }
  });
  // oben: ein aufgeschlagenes Drehbuch frontal und eine Filmklappe
  const front = group(g, [-0.25, 1.53, 0.02]);
  front.rotation.x = -0.25;
  B(front, 0.18, 0.24, 0.012, paper, 0, 0, 0);
  face(front, 0.18, 0.24, scriptTex(n++), 0, 0.12, 0.0065);
  const clap = group(g, [0.25, 1.53, 0.02]);
  clap.rotation.x = -0.25;
  B(clap, 0.26, 0.18, 0.015, mat("#1C120C"), 0, 0, 0);
  for (let i = 0; i < 5; i++) B(clap, 0.045, 0.04, 0.016, mat(i % 2 ? "#ffffff" : "#1C120C"), -0.1 + i * 0.05, 0.18, 0);
  face(clap, 0.22, 0.06, label("FOLGE 1 · SZENE 1", { bg: "#1C120C", fg: "#ffffff", size: 22 }), 0, 0.09, 0.009);
  return g;
}

export type ShelfKind = "job" | "frieden" | "zukunft" | "business" | "studio";

export function roomShelf(kind: ShelfKind) {
  return kind === "job" ? jobShelf() : kind === "frieden" ? vitrine() : kind === "zukunft" ? futureShelf() : kind === "business" ? recycledShelf() : scriptShelf();
}

/** Blickpunkt vor dem Regal (aufrecht, ganzes Regal im Bild; Ziel etwas links, rechts liegt das Panel). */
export function shelfView(x: number, z: number, ry: number, h = 1.95, d = 2.7) {
  const a = ry + 0.22;
  return {
    eye: [x + Math.sin(a) * d, 1.45, z + Math.cos(a) * d] as [number, number, number],
    look: [x + Math.cos(ry) * 0.35, h * 0.5, z - Math.sin(ry) * 0.35] as [number, number, number],
  };
}
