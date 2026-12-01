import * as THREE from "three";
import { B, C, G, M, RB, group, mat } from "./kit";
import { HAND, INK, ORANGE, SERIF, canvasTex, rng } from "./textures";

/**
 * Der Fragenkatalog jedes Raums – ein Karteikartenschrank wie in einer alten Bibliothek:
 * zwölf Schubladen mit Messinggriffen und Beschriftung, eine Schublade ist herausgezogen und
 * voller Karteikarten mit orangen und dunklen Reitern, oben liegt eine aufgedeckte Frage neben
 * einem kleinen Kartenkasten. Angeklickt öffnet sich der digitale Fragenkatalog (RecallPanel).
 * Ursprung unten mittig, Vorderseite nach +z. Gesamthöhe ≈ 1,12 m.
 */
type Mat = THREE.Material;

export const CATALOG_H = 1.06;

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "K", "L", "M"];

/** Schildchen im Messingrahmen: Buchstabe in Handschrift */
function labelTex(letter: string) {
  return canvasTex(
    128,
    64,
    (g, w, h) => {
      g.fillStyle = "#f6efe0";
      g.fillRect(0, 0, w, h);
      g.fillStyle = INK;
      g.font = `600 40px ${HAND}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(letter, w / 2, h / 2 + 2);
    },
    { wrap: false },
  );
}

/** Messingschild oben am Schrank */
function plateTex() {
  return canvasTex(
    576,
    102,
    (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#e3c27a");
      grad.addColorStop(0.5, "#c99f52");
      grad.addColorStop(1, "#a9823f");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(60,36,10,0.55)";
      g.lineWidth = 4;
      g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = "#3a2410";
      g.font = `600 50px ${SERIF}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("ACTIVE RECALL", w / 2, h / 2 + 3);
    },
    { wrap: false },
  );
}

/** Die aufgedeckte Karte oben auf dem Schrank: Fragezeichen, Linien, oranger Reiter */
function questionCardTex() {
  return canvasTex(
    384,
    256,
    (g, w, h) => {
      const r = rng(17);
      g.fillStyle = "#fbf6ea";
      g.fillRect(0, 0, w, h);
      g.fillStyle = ORANGE;
      g.fillRect(0, 0, w, 14);
      g.strokeStyle = "rgba(47,111,181,0.28)";
      g.lineWidth = 2;
      for (let y = 78; y < h - 12; y += 30) {
        g.beginPath();
        g.moveTo(16, y);
        g.lineTo(w - 16, y);
        g.stroke();
      }
      g.fillStyle = ORANGE;
      g.font = `700 64px ${SERIF}`;
      g.fillText("?", 22, 70);
      g.strokeStyle = "rgba(28,18,12,0.7)";
      g.lineWidth = 3;
      g.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const y = 72 + i * 30;
        const x0 = i === 0 ? 72 : 22;
        g.beginPath();
        g.moveTo(x0, y);
        let x = x0;
        const end = w - 30 - r() * 90 - (i === 3 ? 120 : 0);
        while (x < end) {
          x += 10 + r() * 14;
          g.lineTo(x, y - 3 - r() * 7);
          x += 4 + r() * 6;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    },
    { wrap: false },
  );
}

/** Karteikarten in einer Schublade/einem Kasten: stehend, leicht nach hinten gekippt, mit Reitern */
function cards(p: THREE.Object3D, n: number, w: number, h: number, depth: number, seed: number) {
  const r = rng(seed);
  const paper = mat("#f8f2e4");
  const paper2 = mat("#efe6d2");
  const tabO = mat(ORANGE);
  const tabI = mat("#2b2522");
  for (let i = 0; i < n; i++) {
    const z = -depth / 2 + (i + 0.5) * (depth / n);
    const card = group(p, [0, 0, z]);
    card.rotation.x = -0.16 - r() * 0.12;
    B(card, w, h, 0.0035, i % 3 ? paper : paper2, 0, 0, 0);
    if (i % 2 === 0) {
      const tx = (((i / 2) % 3) - 1) * w * 0.3;
      B(card, w * 0.22, 0.022, 0.004, i % 4 === 0 ? tabO : tabI, tx, h, 0);
    }
  }
}

export function cardCatalog(o: { wood: Mat; dark: Mat; brass?: Mat }) {
  const g = group();
  const brass = o.brass ?? mat("#c9a35a");
  const W = 0.82;
  const D = 0.5;
  const legH = 0.12;
  const bodyH = CATALOG_H - legH - 0.035;
  const y0 = legH;

  // Sockel mit gedrechselten Füßen
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      C(g, 0.028, 0.02, legH, o.dark, sx * (W / 2 - 0.06), 0, sz * (D / 2 - 0.06), 14);
    }
  RB(g, W + 0.02, 0.045, D + 0.02, 0.01, o.wood, 0, y0 - 0.02, 0);

  // Korpus und Deckplatte
  B(g, W, bodyH, D, o.wood, 0, y0, 0);
  RB(g, W + 0.06, 0.035, D + 0.05, 0.012, o.wood, 0, y0 + bodyH, 0.005);

  // Schubladen: 3 Spalten × 4 Reihen
  const cols = 3;
  const rows = 4;
  const gap = 0.014;
  const fw = (W - 0.06 - gap * (cols - 1)) / cols;
  const frieze = 0.11; // Band oben für das Messingschild
  const fh = (bodyH - 0.03 - frieze - gap * (rows - 1)) / rows;
  const frontZ = D / 2;
  const pulled = { c: 1, r: 1 }; // mittlere Spalte, zweite Reihe von oben
  const out = 0.32;
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = -W / 2 + 0.03 + fw / 2 + c * (fw + gap);
      const y = y0 + bodyH - frieze - fh - r * (fh + gap);
      const isOut = c === pulled.c && r === pulled.r;
      const z = frontZ + (isOut ? out : 0);
      const f = group(g, [x, y, z]);
      // Front mit abgesetzter Füllung
      RB(f, fw, fh, 0.022, 0.006, o.wood, 0, 0, 0.011);
      B(f, fw - 0.03, fh - 0.03, 0.006, o.dark, 0, 0.015, 0.02);
      RB(f, fw - 0.04, fh - 0.04, 0.008, 0.004, o.wood, 0, 0.02, 0.022);
      // Schildhalter mit Buchstabe
      const lx = 0;
      const ly = fh * 0.66;
      B(f, 0.085, 0.045, 0.006, brass, lx, ly - 0.0225, 0.03);
      M(G.plane(0.07, 0.033), mat("#ffffff", { map: labelTex(LETTERS[k % LETTERS.length]) }), [lx, ly, 0.0335], undefined, f, { noShadow: true });
      // Muschelgriff
      // Bügelgriff: halber Messingring mit zwei Lagern
      M(G.torus(0.026, 0.0045, 8, 28, Math.PI), brass, [0, fh * 0.34, 0.038], [0, 0, Math.PI], f);
      for (const s of [-1, 1]) M(G.sph(0.007, 12, 8), brass, [s * 0.026, fh * 0.34, 0.034], undefined, f);
      k++;

      if (isOut) {
        // Schubladenkasten mit Karten, hinten offen ins Dunkle
        const len = 0.46;
        const box = group(g, [x, y, frontZ + out - len / 2]);
        const iw = fw - 0.03;
        B(box, iw, 0.012, len, o.wood, 0, 0.012, 0);
        for (const s of [-1, 1]) B(box, 0.012, fh * 0.7, len, o.wood, s * (iw / 2 - 0.006), 0.012, 0);
        B(box, iw, fh * 0.62, 0.012, o.wood, 0, 0.012, -len / 2 + 0.006);
        // dunkle Öffnung im Korpus
        B(g, fw, fh, 0.004, mat("#1a120c"), x, y, frontZ + 0.001);
        const deck = group(box, [0, 0.024, 0.02]);
        cards(deck, 22, iw - 0.03, fh * 0.6, len - 0.1, 7);
      }
    }
  }

  // Messingschild oben an der Stirnseite
  B(g, 0.38, 0.075, 0.006, brass, 0, y0 + bodyH - frieze / 2 - 0.0375 + 0.004, D / 2);
  M(G.plane(0.36, 0.064), mat("#ffffff", { map: plateTex() }), [0, y0 + bodyH - frieze / 2 + 0.004, D / 2 + 0.0035], undefined, g, { noShadow: true });

  // Auf der Deckplatte: kleiner Kartenkasten, eine aufgedeckte Frage, ein Bleistift
  const top = y0 + bodyH + 0.035;
  const caddy = group(g, [-0.2, top, -0.02], 0.18);
  const cw = 0.2;
  const cd = 0.26;
  B(caddy, cw, 0.01, cd, o.wood, 0, 0, 0);
  for (const s of [-1, 1]) B(caddy, 0.01, 0.075, cd, o.wood, s * (cw / 2 - 0.005), 0, 0);
  B(caddy, cw, 0.05, 0.01, o.wood, 0, 0, cd / 2 - 0.005);
  B(caddy, cw, 0.075, 0.01, o.wood, 0, 0, -cd / 2 + 0.005);
  cards(group(caddy, [0, 0.01, 0]), 14, cw - 0.03, 0.12, cd - 0.05, 23);

  const card = group(g, [0.17, top + 0.002, 0.07], -0.22);
  B(card, 0.2, 0.002, 0.135, mat("#fbf6ea"), 0, 0, 0);
  M(G.plane(0.2, 0.135), mat("#ffffff", { map: questionCardTex() }), [0, 0.0025, 0], [-Math.PI / 2, 0, 0], card, { noShadow: true });
  const pen = group(g, [0.2, top + 0.006, -0.12], 0.5);
  M(G.cyl(0.0045, 0.0045, 0.17, 8), mat("#F2B33D"), [0, 0, 0], [0, 0, Math.PI / 2], pen);
  M(G.cone(0.0045, 0.018, 8), mat("#e7c9a2"), [0.094, 0, 0], [0, 0, -Math.PI / 2], pen);

  return g;
}

/** Platz neben einer Tafel (x, z, Drehung ry): `side` Meter entlang der Tafel, etwas nach vorn. */
export function besideBoard(x: number, z: number, ry: number, side: number, forward = 0.15): [number, number] {
  return [x + Math.cos(ry) * side + Math.sin(ry) * forward, z - Math.sin(ry) * side + Math.cos(ry) * forward];
}

/** Blickpunkt vor dem Katalog: leicht von oben, damit Schublade und Karte zu sehen sind */
export function catalogView(x: number, z: number, ry: number, d = 2.0) {
  // leicht seitlich, damit die herausgezogene Schublade räumlich wirkt; Ziel etwas links der
  // Mitte, weil rechts das Panel liegt
  const a = ry + 0.38;
  return {
    eye: [x + Math.sin(a) * d, 1.62, z + Math.cos(a) * d] as [number, number, number],
    look: [x + Math.cos(ry) * 0.32, 0.72, z - Math.sin(ry) * 0.32] as [number, number, number],
  };
}
