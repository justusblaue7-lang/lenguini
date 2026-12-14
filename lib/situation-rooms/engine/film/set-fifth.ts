import * as THREE from "three";
import { B, G, M, RB, group, mat, rod, tube, type V3 } from "../kit";
import { canvasTex, rng, SANS, SERIF } from "../textures";
import type { SetBuild, SetKit } from "./sets";
import { ashlarTex, asphaltTex, blobGeo, ember, flatBack, litMat, molding, painted, sidewalkTex, signTex, star, wallGeo, wallShape, wingGap, wingPt, type Mat } from "./parts";

/**
 * New York, Fifth Avenue Ecke East 60th Street, gebaut im Studio: Gehweg aus Betonplatten (5 Fuß)
 * mit Granit-Bordstein, im Becken die Fahrbahn (Asphalt, Rinnstein, Gully, Kanaldeckel, Spurlinie)
 * mit einem Yellow Cab am Bordstein. Links ein Wohnhaus aus Kalkstein mit Vordach („810“),
 * Messingpfosten, Laternen und Buchskugeln, rechts ein Juwelier mit Schaufenster, Drehtür und Flagge.
 * Auf dem Gehweg die Bishop's-Crook-Laterne mit den grünen Straßenschildern, Papierkorb aus
 * Drahtgitter, Briefkasten, Hydrant, die gusseiserne Straßenuhr und ein Hotdog-Wagen mit Preistafel.
 */

interface NM {
  lime: Mat;
  rustic: Mat;
  trim: Mat;
  granite: Mat;
  bronze: Mat;
  brass: Mat;
  glass: Mat;
  clear: Mat;
  pane: Mat;
  sash: Mat;
  iron: Mat;
  steel: Mat;
  rubber: Mat;
  gold: Mat;
  red: Mat;
  paint: Mat;
}

const TZ = -5.4;
/** Fahrbahn: 15 cm unter dem Gehweg */
const STREET = 0.15;

// ---------------------------------------------------------------------------
// Bilder
// ---------------------------------------------------------------------------

/** Fensterscheibe von außen: dunkles Glas, Gardinen an den Seiten, ein Lichtreflex */
function paneTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = "#29313a";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#d8ccb3";
    for (const [x0, x1] of [[0, 0.24], [0.76, 1]]) {
      g.fillRect(x0 * w, 0, (x1 - x0) * w, h);
      g.strokeStyle = "rgba(120,100,70,0.35)";
      g.lineWidth = 2;
      for (let x = x0 * w + 8; x < x1 * w; x += 11) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 3, h);
        g.stroke();
      }
    }
    g.fillStyle = "rgba(255,255,255,0.07)";
    g.beginPath();
    g.moveTo(w * 0.3, 0);
    g.lineTo(w * 0.55, 0);
    g.lineTo(w * 0.2, h);
    g.lineTo(0, h);
    g.fill();
  });
}

function flagTex() {
  return canvasTex(1140, 600, (g, w, h) => {
    const sh = h / 13;
    for (let i = 0; i < 13; i++) {
      g.fillStyle = i % 2 ? "#f4f1ea" : "#b3192e";
      g.fillRect(0, i * sh, w, sh + 0.5);
    }
    const cw = w * 0.4;
    const ch = sh * 7;
    g.fillStyle = "#253a6a";
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = "#f4f1ea";
    for (let r = 0; r < 9; r++) {
      const n = r % 2 ? 5 : 6;
      for (let j = 0; j < n; j++) star(g, ((r % 2 ? j * 2 + 2 : j * 2 + 1) * cw) / 12, ((r + 1) * ch) / 10, h * 0.031);
    }
  });
}

/** Seitenbild des Taxis (Türfugen, Griffe, Karoband, Schrift). `front`: Front rechts (1) oder links (−1) im Bild */
function taxiSide(front: 1 | -1) {
  const W = 2048;
  const H = 336;
  return canvasTex(
    W,
    H,
    (g) => {
      const px = (x: number) => ((front > 0 ? x + 2.46 : 2.46 - x) / 4.92) * W;
      const py = (y: number) => ((1.02 - y) / 0.8) * H;
      g.fillStyle = "#f2b705";
      g.fillRect(0, 0, W, H);
      g.strokeStyle = "rgba(48,36,0,0.8)";
      g.lineWidth = 3;
      const line = (pts: [number, number][]) => {
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(px(x), py(y)) : g.moveTo(px(x), py(y))));
        g.stroke();
      };
      line([[0.97, 0.36], [0.97, 0.93]]);
      line([[-0.3, 0.33], [-0.3, 0.955]]);
      line([[-0.97, 0.33], [-0.97, 0.74], [-1.08, 0.9], [-1.2, 0.958]]);
      line([[0.97, 0.36], [-0.97, 0.33]]);
      // Türgriffe
      g.fillStyle = "#202020";
      for (const x of [-0.12, -0.82]) {
        const a = px(x - 0.09);
        const b = px(x + 0.09);
        g.fillRect(Math.min(a, b), py(0.875), Math.abs(b - a), py(0.85) - py(0.875));
      }
      // Karoband über beide Türen
      const sq = 0.024;
      for (let x = -0.97, i = 0; x < 0.97 - 1e-3; x += sq, i++)
        for (let r = 0; r < 2; r++) {
          g.fillStyle = (i + r) % 2 ? "#141414" : "#f2b705";
          const a = px(x);
          const b = px(x + sq);
          g.fillRect(Math.min(a, b), py(0.69 - r * sq), Math.abs(b - a) + 0.5, py(0.69 - sq) - py(0.69));
        }
      g.fillStyle = "#141414";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `800 ${(0.13 / 0.8) * H}px ${SANS}`;
      g.fillText("TAXI", px(0.38), py(0.5));
      g.font = `600 ${(0.032 / 0.8) * H}px ${SANS}`;
      ["RATE OF FARE", "$3.00 INITIAL CHARGE", "70¢ PER 1/5 MILE", "OR 70¢ PER MINUTE"].forEach((t, i) => g.fillText(t, px(-0.64), py(0.56 - i * 0.042)));
      g.font = `800 ${(0.075 / 0.8) * H}px ${SANS}`;
      g.fillText("7J24", px(-1.78), py(0.72));
    },
    { wrap: false },
  );
}

function plateTex() {
  return canvasTex(
    512,
    256,
    (g, w, h) => {
      g.fillStyle = "#f3f1ea";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#1f3c78";
      g.fillRect(0, 0, w, h * 0.2);
      g.fillStyle = "#e0a526";
      g.fillRect(0, h * 0.86, w, h * 0.14);
      g.fillStyle = "#f3f1ea";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 ${h * 0.14}px ${SANS}`;
      g.fillText("NEW YORK", w / 2, h * 0.1);
      g.fillStyle = "#1f3c78";
      g.font = `800 ${h * 0.44}px ${SANS}`;
      g.fillText("T734520C", w / 2, h * 0.54);
      g.strokeStyle = "#1f3c78";
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
    },
    { wrap: false },
  );
}

function clockDial() {
  return canvasTex(
    512,
    512,
    (g, w) => {
      const c = w / 2;
      g.fillStyle = "#f3eee0";
      g.fillRect(0, 0, w, w);
      g.strokeStyle = "#1c1a17";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(c, c, w * 0.47, 0, Math.PI * 2);
      g.stroke();
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const r0 = w * (i % 5 ? 0.43 : 0.41);
        g.lineWidth = i % 5 ? 2 : 5;
        g.beginPath();
        g.moveTo(c + Math.sin(a) * r0, c - Math.cos(a) * r0);
        g.lineTo(c + Math.sin(a) * w * 0.455, c - Math.cos(a) * w * 0.455);
        g.stroke();
      }
      g.fillStyle = "#1c1a17";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `600 ${w * 0.075}px ${SERIF}`;
      ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((t, i) => {
        const a = (i / 12) * Math.PI * 2;
        g.save();
        g.translate(c + Math.sin(a) * w * 0.34, c - Math.cos(a) * w * 0.34);
        g.rotate(a);
        g.fillText(t, 0, 0);
        g.restore();
      });
      g.font = `600 ${w * 0.036}px ${SERIF}`;
      g.fillText("HARLAN & WEST", c, c + w * 0.17);
      g.font = `500 ${w * 0.026}px ${SERIF}`;
      g.fillText("FIFTH AVENUE", c, c + w * 0.215);
      // Zeiger: zehn nach zehn, Spatenform
      const hand = (a: number, len: number, wd: number) => {
        g.save();
        g.translate(c, c);
        g.rotate(a);
        g.beginPath();
        g.moveTo(-wd, 0);
        g.lineTo(-wd * 0.5, -len * 0.78);
        g.lineTo(-wd * 1.6, -len * 0.86);
        g.lineTo(0, -len);
        g.lineTo(wd * 1.6, -len * 0.86);
        g.lineTo(wd * 0.5, -len * 0.78);
        g.lineTo(wd, 0);
        g.lineTo(0, len * 0.14);
        g.closePath();
        g.fill();
        g.restore();
      };
      hand((10 / 12 + 10 / 720) * Math.PI * 2, w * 0.25, 7);
      hand((10 / 60) * Math.PI * 2, w * 0.36, 5);
      g.beginPath();
      g.arc(c, c, 10, 0, Math.PI * 2);
      g.fill();
    },
    { wrap: false },
  );
}

function menuTex() {
  return canvasTex(
    1024,
    360,
    (g, w, h) => {
      g.fillStyle = "#f6f2e8";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#c62128";
      g.fillRect(0, 0, w, h * 0.3);
      g.fillStyle = "#f6c623";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `900 ${h * 0.2}px ${SANS}`;
      g.fillText("HOT DOGS", w / 2, h * 0.155);
      const rows: [string, string][] = [["HOT DOG", "$3.00"], ["PRETZEL", "$3.00"], ["KNISH", "$3.50"], ["SODA", "$2.00"], ["WATER", "$1.00"]];
      g.font = `800 ${h * 0.1}px ${SANS}`;
      rows.forEach(([a, b], i) => {
        const col = i < 3 ? 0 : 1;
        const row = i < 3 ? i : i - 3;
        const x = col ? w * 0.56 : w * 0.06;
        const y = h * (0.42 + row * 0.2);
        g.fillStyle = "#1d1d1d";
        g.textAlign = "left";
        g.fillText(a, x, y);
        g.fillStyle = "#c62128";
        g.textAlign = "right";
        g.fillText(b, x + w * 0.38, y);
      });
    },
    { wrap: false },
  );
}

function oneWayTex() {
  return canvasTex(
    900,
    300,
    (g, w, h) => {
      g.fillStyle = "#141414";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#f4f4f0";
      g.beginPath();
      g.moveTo(w * 0.05, h / 2);
      g.lineTo(w * 0.27, h * 0.12);
      g.lineTo(w * 0.27, h * 0.3);
      g.lineTo(w * 0.95, h * 0.3);
      g.lineTo(w * 0.95, h * 0.7);
      g.lineTo(w * 0.27, h * 0.7);
      g.lineTo(w * 0.27, h * 0.88);
      g.closePath();
      g.fill();
      g.fillStyle = "#141414";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `800 ${h * 0.3}px ${SANS}`;
      g.fillText("ONE WAY", w * 0.6, h * 0.515);
    },
    { wrap: false },
  );
}

function noStandingTex() {
  return canvasTex(
    300,
    450,
    (g, w, h) => {
      g.fillStyle = "#f4f4f0";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#c21f2a";
      g.lineWidth = 10;
      g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = "#c21f2a";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `800 ${h * 0.15}px ${SANS}`;
      g.fillText("NO", w / 2, h * 0.2);
      g.font = `800 ${h * 0.11}px ${SANS}`;
      g.fillText("STANDING", w / 2, h * 0.38);
      g.fillText("ANYTIME", w / 2, h * 0.53);
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(w * 0.18, h * 0.76);
      g.lineTo(w * 0.82, h * 0.76);
      g.stroke();
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(w / 2 + s * w * 0.36, h * 0.76);
        g.lineTo(w / 2 + s * w * 0.24, h * 0.69);
        g.lineTo(w / 2 + s * w * 0.24, h * 0.83);
        g.closePath();
        g.fill();
      }
    },
    { wrap: false },
  );
}

function manholeTex() {
  return canvasTex(
    512,
    512,
    (g, w) => {
      const c = w / 2;
      const r = rng(9);
      g.fillStyle = "#2b2a28";
      g.fillRect(0, 0, w, w);
      g.save();
      g.beginPath();
      g.arc(c, c, w * 0.47, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = "#3d3b37";
      for (let y = 0; y < w; y += 22)
        for (let x = (y / 22) % 2 ? 11 : 0; x < w; x += 22) {
          g.beginPath();
          g.moveTo(x, y - 7);
          g.lineTo(x + 7, y);
          g.lineTo(x, y + 7);
          g.lineTo(x - 7, y);
          g.fill();
        }
      g.restore();
      g.strokeStyle = "#4a4743";
      g.lineWidth = 14;
      for (const k of [0.47, 0.25]) {
        g.beginPath();
        g.arc(c, c, w * k, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = "#2b2a28";
      g.beginPath();
      g.arc(c, c, w * 0.24, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#58544e";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `800 ${w * 0.075}px ${SANS}`;
      g.fillText("NYC", c, c - w * 0.07);
      g.fillText("SEWER", c, c + w * 0.06);
      for (let i = 0; i < 400; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "160,150,130"},0.12)`;
        g.fillRect(r() * w, r() * w, 3, 3);
      }
    },
    { wrap: false },
  );
}

// ---------------------------------------------------------------------------
// Straßenmöbel
// ---------------------------------------------------------------------------

/** Bishop's-Crook-Laterne mit Straßenschildern, Einbahn- und Halteverbotsschild. Haken zeigt nach +x (lokal). */
function lamppost(m: NM, bulb: Mat) {
  const g = group();
  const iron = m.iron;
  M(G.lathe("crookBase", [[0, 0], [0.2, 0], [0.2, 0.05], [0.17, 0.08], [0.17, 0.13], [0.15, 0.17], [0.135, 0.6], [0.16, 0.64], [0.16, 0.68], [0.12, 0.74], [0.1, 1.02], [0.125, 1.06], [0.125, 1.1], [0.08, 1.14], [0, 1.14]], 16), iron, [0, 0, 0], undefined, g);
  M(G.cyl(0.058, 0.082, 2.9, 16), iron, [0, 1.14 + 1.45, 0], undefined, g);
  M(G.cyl(0.08, 0.08, 0.06, 16), iron, [0, 4.07, 0], undefined, g);
  M(tube("crook", [[0, 4.04, 0], [0, 4.36, 0], [0.06, 4.56, 0], [0.22, 4.68, 0], [0.42, 4.67, 0], [0.57, 4.56, 0], [0.63, 4.4, 0]], 0.036, 40), iron, [0, 0, 0], undefined, g);
  M(tube("crookScroll", [[0.02, 4.1, 0], [0.12, 4.15, 0], [0.21, 4.3, 0], [0.23, 4.45, 0], [0.17, 4.53, 0], [0.11, 4.47, 0], [0.13, 4.39, 0]], 0.012, 30), iron, [0, 0, 0], undefined, g);
  rod(g, [0.63, 4.42, 0], [0.63, 4.25, 0], 0.016, iron, 8);
  M(G.lathe("crookCap", [[0, 0], [0.18, 0], [0.17, 0.025], [0.06, 0.075], [0.05, 0.1], [0, 0.1]], 16), iron, [0.63, 4.16, 0], undefined, g);
  M(G.lathe("crookGlobe", [[0, 0], [0.05, 0.01], [0.12, 0.06], [0.16, 0.14], [0.165, 0.22], [0.15, 0.3], [0.11, 0.36], [0.06, 0.4], [0, 0.41]], 20), bulb, [0.63, 3.75, 0], undefined, g, { soft: true });
  M(G.cyl(0.028, 0.01, 0.07, 10), iron, [0.63, 3.72, 0], undefined, g);
  // Straßenschilder: „5 Av“ entlang der Avenue (lokal z = Welt x), „E 60 St“ quer dazu
  const blade = (text: string) => mat("#ffffff", { map: signTex(text, { w: 1024, h: 216, bg: "#0b6b3d", fg: "#ffffff", border: "#ffffff", weight: 600, size: 140 }) });
  M(G.box(0.025, 0.2, 0.95), blade("5 Av"), [0, 3.56, 0.08 + 0.475], undefined, g);
  M(G.box(0.95, 0.2, 0.025), blade("E 60 St"), [-0.08 - 0.475, 3.8, 0], undefined, g);
  for (const y of [3.56, 3.8]) M(G.cyl(0.075, 0.075, 0.08, 12), iron, [0, y + 0.1, 0], undefined, g);
  // Einbahnstraße (Pfeil zeigt nach Süden = Welt −x), darunter Halteverbot
  M(G.box(0.025, 0.3, 0.9), mat("#ffffff", { map: oneWayTex() }), [-0.075, 2.75, 0], undefined, g);
  M(G.box(0.3, 0.45, 0.02), mat("#ffffff", { map: noStandingTex() }), [0.05, 2.15, 0.07], [0, -0.6, 0], g);
  for (const y of [2.9, 2.6, 2.3]) M(G.torus(0.072, 0.008, 6, 20), m.steel, [0, y, 0], [Math.PI / 2, 0, 0], g);
  return g;
}

/** Papierkorb aus grünem Drahtgitter mit schwarzem Müllbeutel */
function litterBasket() {
  const g = group();
  const wire = mat("#2d5a3c", { surf: "paint" });
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    rod(g, [Math.cos(a) * 0.23, 0.04, Math.sin(a) * 0.23], [Math.cos(a) * 0.28, 0.86, Math.sin(a) * 0.28], 0.006, wire, 4);
  }
  for (const [y, r, t] of [[0.04, 0.23, 0.012], [0.3, 0.247, 0.008], [0.58, 0.263, 0.008], [0.86, 0.28, 0.016]]) M(G.torus(r, t, 6, 36), wire, [0, y, 0], [Math.PI / 2, 0, 0], g);
  M(G.cyl(0.25, 0.215, 0.8, 18, true), mat("#18191a", { surf: "plastic", side: THREE.DoubleSide }), [0, 0.47, 0], undefined, g);
  M(G.cyl(0.215, 0.215, 0.01, 18), mat("#18191a", { surf: "plastic" }), [0, 0.075, 0], undefined, g);
  // obenauf: Kaffeebecher, zerknülltes Papier
  M(G.cyl(0.04, 0.03, 0.11, 14), mat("#f2efe8", { surf: "paper" }), [0.06, 0.82, -0.04], [0.9, 0, 0.3], g);
  M(blobGeo(3), mat("#e9e4d8", { surf: "paper" }), [-0.08, 0.8, 0.05], undefined, g, { scale: [0.07, 0.06, 0.07] });
  M(blobGeo(1), mat("#d9d2c0", { surf: "paper" }), [0.02, 0.79, 0.1], undefined, g, { scale: [0.06, 0.05, 0.06] });
  return g;
}

/** Blauer Briefkasten (Sammelbriefkasten) mit Klappe, Leerungszeiten und „U.S. MAIL“ */
function mailbox() {
  const g = group();
  const blue = mat("#1d4f91", { surf: "paint" });
  const W = 0.53;
  const D = 0.48;
  const H0 = 0.12;
  const H1 = 1.04;
  M(
    G.custom("mailboxBody", () => {
      const s = new THREE.Shape();
      s.moveTo(-D / 2, H0);
      s.lineTo(D / 2, H0);
      s.lineTo(D / 2, H1);
      s.absarc(0, H1, D / 2, 0, Math.PI, false);
      s.lineTo(-D / 2, H0);
      const geo = new THREE.ExtrudeGeometry(s, { depth: W - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 20 });
      geo.translate(0, 0, -(W - 0.02) / 2);
      geo.rotateY(-Math.PI / 2);
      return geo;
    }),
    blue,
    [0, 0, 0],
    undefined,
    g,
  );
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      B(g, 0.05, H0, 0.05, blue, sx * (W / 2 - 0.05), 0, sz * (D / 2 - 0.05));
      B(g, 0.09, 0.012, 0.09, blue, sx * (W / 2 - 0.05), 0, sz * (D / 2 - 0.05));
    }
  // Einwurfklappe vorn, Griff
  const dark = mat("#173f74", { surf: "paint" });
  RB(g, 0.38, 0.17, 0.05, 0.012, dark, 0, 0.93, D / 2 + 0.02, [-0.3, 0, 0]);
  rod(g, [-0.12, 1.11, D / 2 + 0.07], [0.12, 1.11, D / 2 + 0.07], 0.012, mat("#c9ccce", { surf: "chrome" }), 8);
  // Leerungszeiten
  M(G.plane(0.2, 0.13), mat("#ffffff", { map: signTex(["LAST PICKUP", "MON–FRI 5:00 PM", "SAT 1:00 PM"], { w: 400, h: 260, bg: "#f4f2ec", fg: "#1d2a44", weight: 700 }) }), [0, 0.74, D / 2 + 0.012], undefined, g);
  // Schrift an den Seiten
  const word = mat("#ffffff", { map: signTex("U.S. MAIL", { w: 800, h: 220, bg: "#1d4f91", fg: "#f4f4f0", weight: 800, spacing: 6 }) });
  for (const s of [-1, 1]) M(G.plane(0.42, 0.115), word, [s * (W / 2 + 0.002), 0.5, 0], [0, (s * Math.PI) / 2, 0], g);
  return g;
}

/** Hydrant: rot, silberne Kappen, Fünfkantmutter, Ketten */
function hydrant(m: NM) {
  const g = group();
  const red = m.red;
  const silver = mat("#c4c6c4", { surf: "paint" });
  M(G.lathe("hydBody", [[0, 0], [0.13, 0], [0.13, 0.035], [0.105, 0.05], [0.1, 0.42], [0.118, 0.43], [0.118, 0.47], [0.1, 0.48], [0.096, 0.53], [0.08, 0.6], [0.05, 0.64], [0.03, 0.65], [0, 0.65]], 24), red, [0, 0, 0], undefined, g);
  M(G.cyl(0.022, 0.026, 0.045, 5), silver, [0, 0.672, 0], undefined, g);
  for (const s of [-1, 1]) {
    M(G.cyl(0.036, 0.036, 0.07, 16), red, [s * 0.12, 0.36, 0], [0, 0, Math.PI / 2], g);
    M(G.cyl(0.044, 0.044, 0.035, 5), silver, [s * 0.168, 0.36, 0], [0, 0, Math.PI / 2], g);
    M(tube(`hydChain${s}`, [[s * 0.17, 0.33, 0.02], [s * 0.15, 0.26, 0.06], [s * 0.1, 0.3, 0.08]], 0.004, 10), silver, [0, 0, 0], undefined, g);
  }
  M(G.cyl(0.055, 0.055, 0.06, 18), red, [0, 0.3, 0.12], [Math.PI / 2, 0, 0], g);
  M(G.cyl(0.062, 0.062, 0.04, 5), silver, [0, 0.3, 0.165], [Math.PI / 2, 0, 0], g);
  return g;
}

/** Gusseiserne Straßenuhr auf Säule, zwei Zifferblätter (vorn/hinten), Urne obenauf */
function streetClock(m: NM) {
  const g = group();
  const iron = mat("#1f2a24", { surf: "paint" });
  M(G.lathe("clkBase", [[0, 0], [0.3, 0], [0.3, 0.08], [0.26, 0.12], [0.26, 0.5], [0.22, 0.56], [0.22, 0.62], [0.17, 0.7], [0.15, 0.9], [0.17, 0.94], [0.17, 0.98], [0.12, 1.02], [0, 1.02]], 8), iron, [0, 0, 0], undefined, g);
  M(G.cyl(0.09, 0.11, 2.4, 16), iron, [0, 1.02 + 1.2, 0], undefined, g);
  M(G.lathe("clkCap", [[0, 0], [0.11, 0], [0.12, 0.03], [0.1, 0.05], [0.14, 0.12], [0.19, 0.2], [0.2, 0.24], [0.2, 0.28], [0, 0.28]], 16), iron, [0, 3.42, 0], undefined, g);
  M(G.cyl(0.08, 0.1, 0.1, 16), iron, [0, 3.75, 0], undefined, g);
  const cy = 4.2;
  M(G.cyl(0.43, 0.43, 0.22, 48), iron, [0, cy, 0], [Math.PI / 2, 0, 0], g);
  const dial = litMat(clockDial(), 0.22);
  for (const s of [-1, 1]) {
    M(G.torus(0.405, 0.03, 8, 48), m.gold, [0, cy, s * 0.112], undefined, g);
    M(G.circle(0.385, 48), dial, [0, cy, s * 0.113], [0, s < 0 ? Math.PI : 0, 0], g);
  }
  M(G.lathe("clkUrn", [[0, 0], [0.09, 0], [0.1, 0.05], [0.06, 0.12], [0.085, 0.17], [0.03, 0.24], [0.015, 0.32], [0, 0.34]], 16), m.gold, [0, cy + 0.42, 0], undefined, g);
  return g;
}

/** Brezel aus einem Strang mit Kreuzung */
function pretzel(p: THREE.Object3D, at: V3, m: Mat) {
  M(tube("pretzel", [[-0.035, 0, 0], [-0.056, 0.035, 0], [-0.036, 0.066, 0], [0, 0.05, 0.006], [0.036, 0.066, 0], [0.056, 0.035, 0], [0.035, 0, 0], [0, 0.03, 0.008]], 0.011, 30, true), m, at, undefined, p);
}

/** Hotdog-Wagen: Edelstahl, Warmhaltefächer, Brezel-Vitrine, Senf und Ketchup, Schirm, Preistafel */
function hotDogCart(m: NM) {
  const g = group();
  const steel = m.steel;
  const L = 1.5;
  const D = 0.72;
  const y0 = 0.42;
  const h = 0.56;
  RB(g, L, h, D, 0.02, steel, 0, y0, 0);
  B(g, L - 0.04, 0.02, D - 0.04, mat("#8f9396", { surf: "steel" }), 0, y0 - 0.02, 0);
  M(G.plane(1.2, 0.42), mat("#ffffff", { map: menuTex() }), [-0.05, y0 + 0.29, D / 2 + 0.002], undefined, g);
  M(G.plane(1.2, 0.42), mat("#ffffff", { map: menuTex() }), [-0.05, y0 + 0.29, -D / 2 - 0.002], [0, Math.PI, 0], g);
  for (let i = 0; i < 3; i++) {
    RB(g, 0.3, 0.03, 0.44, 0.01, steel, -0.6 + i * 0.32, y0 + h, -0.06);
    rod(g, [-0.66 + i * 0.32, y0 + h + 0.045, 0.1], [-0.54 + i * 0.32, y0 + h + 0.045, 0.1], 0.008, steel, 6);
  }
  // Vitrine mit Brezeln
  const vit = group(g, [0.42, y0 + h, 0.04]);
  B(vit, 0.44, 0.02, 0.3, steel, 0, 0, 0);
  B(vit, 0.44, 0.015, 0.3, steel, 0, 0.32, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(vit, [sx * 0.21, 0.02, sz * 0.14], [sx * 0.21, 0.32, sz * 0.14], 0.007, steel, 4);
  for (const sz of [-1, 1]) M(G.plane(0.42, 0.3), m.clear, [0, 0.17, sz * 0.145], [0, sz < 0 ? Math.PI : 0, 0], vit, { soft: true });
  const dough = mat("#8a4a1f", { surf: "plastic" });
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) pretzel(vit, [-0.13 + i * 0.13, 0.04 + r * 0.13, 0], dough);
  rod(vit, [-0.2, 0.25, 0], [0.2, 0.25, 0], 0.004, steel, 4);
  // Senf, Ketchup, Zwiebeln
  const bottle = (hex: string, x: number) => {
    M(G.cyl(0.032, 0.032, 0.17, 14), mat(hex, { surf: "plastic" }), [x, y0 + h + 0.085, 0.24], undefined, g);
    M(G.cone(0.014, 0.05, 10), mat(hex, { surf: "plastic" }), [x, y0 + h + 0.195, 0.24], undefined, g);
  };
  bottle("#e5b31a", -0.66);
  bottle("#b5121b", -0.57);
  M(G.cyl(0.06, 0.06, 0.07, 16), m.steel, [-0.42, y0 + h + 0.035, 0.24], undefined, g);
  M(G.cyl(0.055, 0.055, 0.01, 16), mat("#b8402e", { surf: "plastic" }), [-0.42, y0 + h + 0.065, 0.24], undefined, g);
  // Räder, Achse, Stütze, Griff, Gasflasche
  for (const s of [-1, 1]) {
    M(G.cyl(0.3, 0.3, 0.05, 28), m.rubber, [-0.4, 0.3, s * (D / 2 + 0.04)], [Math.PI / 2, 0, 0], g);
    M(G.cyl(0.2, 0.2, 0.054, 24), steel, [-0.4, 0.3, s * (D / 2 + 0.04)], [Math.PI / 2, 0, 0], g);
  }
  rod(g, [-0.4, 0.3, -D / 2 - 0.06], [-0.4, 0.3, D / 2 + 0.06], 0.018, steel, 8);
  rod(g, [0.62, y0, 0], [0.62, 0.02, 0], 0.022, steel, 8);
  B(g, 0.14, 0.02, 0.14, steel, 0.62, 0, 0);
  for (const s of [-1, 1]) rod(g, [L / 2, y0 + 0.35, s * 0.22], [L / 2 + 0.28, y0 + 0.42, s * 0.22], 0.016, steel, 8);
  rod(g, [L / 2 + 0.28, y0 + 0.42, -0.22], [L / 2 + 0.28, y0 + 0.42, 0.22], 0.018, mat("#1b1b1b", { surf: "rubber" }), 8);
  M(G.cyl(0.13, 0.13, 0.34, 18), mat("#e8e6e0", { surf: "paint" }), [0.2, 0.05 + 0.17, 0], undefined, g);
  M(G.sph(0.13, 18, 10), mat("#e8e6e0", { surf: "paint" }), [0.2, 0.39, 0], undefined, g, { scale: [1, 0.3, 1] });
  // Schirm: acht Bahnen rot und weiß, Speichen
  const top = 2.42;
  rod(g, [-0.15, y0 + h, -0.12], [-0.15, top, -0.12], 0.018, steel, 8);
  const ub = group(g, [-0.15, top, -0.12]);
  const red = mat("#c4232b", { surf: "linen", side: THREE.DoubleSide });
  const white = mat("#f1ede4", { surf: "linen", side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const geo = G.custom(`umbrella${i}`, () => new THREE.ConeGeometry(1.05, 0.34, 3, 1, true, (i * Math.PI) / 4, Math.PI / 4));
    M(geo, i % 2 ? white : red, [0, -0.17, 0], undefined, ub);
    const a = (i * Math.PI) / 4;
    rod(ub, [0, -0.02, 0], [Math.sin(a) * 1.0, -0.33, Math.cos(a) * 1.0], 0.006, steel, 4);
  }
  M(G.sph(0.03, 12, 8), steel, [0, 0.01, 0], undefined, ub);
  return g;
}

// ---------------------------------------------------------------------------
// Yellow Cab
// ---------------------------------------------------------------------------

/** Taxi (Limousine, 4,9 m): Front nach +x, Mitte im Ursprung, Räder auf y = 0 */
function taxi(m: NM) {
  const g = group();
  const yellow = mat("#f2b705", { surf: "lacquer" });
  const black = mat("#161616", { surf: "plastic" });
  const dark = mat("#1e252b", { surf: "glass" });
  const chrome = mat("#c9ccce", { surf: "chrome" });
  const profile = () => {
    const s = new THREE.Shape();
    s.moveTo(-2.38, 0.4);
    s.lineTo(-2.25, 0.3);
    s.lineTo(-1.84, 0.3);
    s.absarc(-1.41, 0.3, 0.43, Math.PI, 0, true);
    s.lineTo(0.98, 0.3);
    s.absarc(1.41, 0.3, 0.43, Math.PI, 0, true);
    s.lineTo(2.28, 0.3);
    s.lineTo(2.4, 0.42);
    s.lineTo(2.42, 0.62);
    s.quadraticCurveTo(2.42, 0.77, 2.24, 0.8);
    s.lineTo(1.25, 0.93);
    s.lineTo(-1.45, 0.96);
    s.lineTo(-2.05, 0.98);
    s.quadraticCurveTo(-2.38, 0.98, -2.42, 0.86);
    s.lineTo(-2.42, 0.5);
    s.closePath();
    return s;
  };
  const half = 0.85;
  M(
    G.custom("taxiBody", () => {
      const geo = new THREE.ExtrudeGeometry(profile(), { depth: half * 2, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.04, bevelSegments: 3, curveSegments: 16 });
      geo.translate(0, 0, -half);
      return geo;
    }),
    yellow,
    [0, 0, 0],
    undefined,
    g,
  );
  // Seitenbilder genau auf den flachen Flanken
  const sideA = taxiSide(1);
  const sideB = taxiSide(-1);
  for (const t of [sideA, sideB]) {
    t.repeat.set(1 / 4.92, 1 / 0.8);
    t.offset.set(0.5, -0.22 / 0.8);
  }
  const flank = G.custom("taxiFlank", () => new THREE.ShapeGeometry(profile(), 16));
  const flankM = G.custom("taxiFlankM", () => {
    const s = profile();
    const pts = s.extractPoints(16);
    const mir = new THREE.Shape(pts.shape.map((p) => new THREE.Vector2(-p.x, p.y)));
    pts.holes.forEach((h) => mir.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(-p.x, p.y)))));
    return new THREE.ShapeGeometry(mir);
  });
  M(flank, mat("#ffffff", { map: sideA, surf: "lacquer" }), [0, 0, half + 0.072], undefined, g);
  M(flankM, mat("#ffffff", { map: sideB, surf: "lacquer" }), [0, 0, -half - 0.072], [0, Math.PI, 0], g);
  // Radhausschalen
  const liner = mat("#121212", { surf: "plastic", side: THREE.DoubleSide });
  for (const x of [-1.41, 1.41]) M(G.custom("taxiWell", () => new THREE.CylinderGeometry(0.385, 0.385, 1.7, 20, 1, true, -Math.PI / 2, Math.PI)), liner, [x, 0.3, 0], [-Math.PI / 2, 0, 0], g);
  // Kabine aus Glas, Dach, Säulen
  M(
    G.custom("taxiCab", () => {
      const s = new THREE.Shape();
      s.moveTo(1.22, 0.92);
      s.lineTo(0.28, 1.36);
      s.quadraticCurveTo(-0.25, 1.43, -0.86, 1.38);
      s.lineTo(-1.58, 0.95);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 1.42, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.03, bevelSegments: 2, curveSegments: 12 });
      geo.translate(0, 0, -0.71);
      return geo;
    }),
    dark,
    [0, 0, 0],
    undefined,
    g,
  );
  RB(g, 1.2, 0.07, 1.52, 0.03, yellow, -0.28, 1.375, 0);
  for (const s of [-1, 1]) {
    rod(g, [1.2, 0.96, s * 0.74], [0.29, 1.4, s * 0.72], 0.034, yellow, 8);
    B(g, 0.09, 0.42, 0.012, black, -0.3, 0.98, s * 0.775);
    rod(g, [-0.88, 1.4, s * 0.71], [-1.5, 1.0, s * 0.74], 0.07, yellow, 8);
    // Außenspiegel
    RB(g, 0.08, 0.1, 0.17, 0.02, yellow, 0.98, 0.98, s * 0.99);
    rod(g, [1.0, 1.0, s * 0.9], [0.98, 1.02, s * 0.79], 0.012, black, 6);
  }
  // Leuchten, Grill, Stoßstangen, Kennzeichen
  const head = ember("#fff3d8", 0.9);
  const tail = ember("#a3121c", 0.55);
  for (const s of [-1, 1]) {
    RB(g, 0.05, 0.11, 0.34, 0.02, head, 2.45, 0.62, s * 0.6);
    RB(g, 0.05, 0.15, 0.3, 0.02, tail, -2.455, 0.7, s * 0.64);
  }
  B(g, 0.03, 0.12, 0.76, black, 2.455, 0.46, 0);
  for (let i = 0; i < 4; i++) B(g, 0.032, 0.008, 0.72, chrome, 2.468, 0.48 + i * 0.025, 0);
  B(g, 0.05, 0.06, 1.72, black, 2.46, 0.33, 0);
  B(g, 0.05, 0.06, 1.72, black, -2.46, 0.35, 0);
  const plate = mat("#ffffff", { map: plateTex() });
  M(G.plane(0.3, 0.15), plate, [2.46, 0.4, 0], [0, Math.PI / 2, 0], g);
  M(G.plane(0.3, 0.15), plate, [-2.47, 0.55, 0], [0, -Math.PI / 2, 0], g);
  // Räder
  for (const x of [-1.41, 1.41])
    for (const s of [-1, 1]) {
      M(G.cyl(0.33, 0.33, 0.22, 28), m.rubber, [x, 0.33, s * 0.8], [Math.PI / 2, 0, 0], g);
      M(G.cyl(0.2, 0.22, 0.012, 24), chrome, [x, 0.33, s * 0.912], [Math.PI / 2, 0, 0], g);
      M(G.cyl(0.05, 0.05, 0.02, 12), black, [x, 0.33, s * 0.92], [Math.PI / 2, 0, 0], g);
    }
  // Dachschild mit Konzessionsnummer (leuchtet: frei)
  const roof = group(g, [-0.28, 1.445, 0]);
  for (const s of [-1, 1]) B(roof, 0.06, 0.04, 0.06, black, 0, 0, s * 0.28);
  B(roof, 0.22, 0.2, 0.74, mat("#f6f3ea", { surf: "plastic" }), 0, 0.04, 0);
  const num = litMat(signTex("7J24", { w: 640, h: 180, bg: "#f6f3ea", fg: "#121212", weight: 800, size: 130 }), 0.7);
  for (const s of [-1, 1]) M(G.plane(0.7, 0.18), num, [s * 0.112, 0.14, 0], [0, (s * Math.PI) / 2, 0], roof);
  const word = litMat(signTex("TAXI", { w: 256, h: 220, bg: "#f6f3ea", fg: "#121212", weight: 800, size: 120 }), 0.7);
  for (const s of [-1, 1]) M(G.plane(0.2, 0.18), word, [0, 0.14, s * 0.372], [0, s < 0 ? Math.PI : 0, 0], roof);
  return g;
}

// ---------------------------------------------------------------------------
// Fassaden
// ---------------------------------------------------------------------------

/** Fenster mit Kalkstein-Rahmung, Sohlbank, Verdachung; Glas mit Gardinen und weißem Sprossenrahmen */
function stoneWindow(p: THREE.Object3D, x: number, y0: number, w: number, h: number, m: NM, d = 0.35) {
  const fw = 0.12;
  for (const s of [-1, 1]) B(p, fw, h + fw, 0.06, m.trim, x + s * (w / 2 + fw / 2), y0, 0.03);
  B(p, w + 2 * fw, fw, 0.06, m.trim, x, y0 + h, 0.03);
  B(p, w + 0.34, 0.08, 0.16, m.trim, x, y0 - 0.08, 0.06);
  for (const s of [-1, 1]) B(p, 0.08, 0.12, 0.1, m.trim, x + s * (w / 2 + 0.06), y0 - 0.2, 0.04);
  M(molding("nyWinCap", [[0, 0], [0.06, 0], [0.09, 0.04], [0.12, 0.08], [0.12, 0.12], [0, 0.12]], w + 0.5), m.trim, [x, y0 + h + fw, 0], undefined, p);
  // Glas tief in der Leibung, Sprossenrahmen
  const z = -d + 0.12;
  M(G.plane(w, h), m.pane, [x, y0 + h / 2, z], undefined, p);
  for (const s of [-1, 1]) B(p, 0.05, h, 0.04, m.sash, x + s * (w / 2 - 0.025), y0, z + 0.02);
  B(p, w, 0.05, 0.04, m.sash, x, y0, z + 0.02);
  B(p, w, 0.05, 0.04, m.sash, x, y0 + h - 0.05, z + 0.02);
  B(p, w, 0.06, 0.05, m.sash, x, y0 + h * 0.52, z + 0.025);
  B(p, 0.035, h, 0.035, m.sash, x, y0, z + 0.03);
}

/** Wohnhaus aus Kalkstein (links): Rustika-Sockel, Eingang mit Bronzetür, Laternen, Hausnummer */
function limestoneHouse(m: NM, bulb: Mat) {
  const g = group();
  const W = 4.2;
  const H = 6.4;
  const D = 0.35;
  const G0 = 3.75;
  const door = { x: 0.2, w: 1.5, y0: 0.16, y1: 2.85 };
  const win = { x: -1.45, w: 0.85, y0: 0.95, y1: 2.85 };
  M(wallGeo("nyGround", wallShape(W, G0, [{ x: door.x, w: door.w, y0: door.y0, y1: door.y1 }, { x: win.x, w: win.w, y0: win.y0, y1: win.y1 }]), D), m.rustic, [0, 0, 0], undefined, g);
  const up = [{ x: door.x, w: 1.05, y0: 0.55, y1: 2.15 }, { x: win.x, w: 0.85, y0: 0.55, y1: 2.15 }];
  M(wallGeo("nyUpper", wallShape(W, H - G0, up), D), m.lime, [0, G0, 0], undefined, g);
  // Granitsockel, Stufe vor der Tür
  const dl = door.x - door.w / 2 - 0.2;
  const dr = door.x + door.w / 2 + 0.2;
  B(g, dl + W / 2, 0.5, 0.05, m.granite, (-W / 2 + dl) / 2, 0, 0.025);
  B(g, W / 2 - dr, 0.5, 0.05, m.granite, (dr + W / 2) / 2, 0, 0.025);
  B(g, door.w + 0.5, door.y0, 0.42, m.granite, door.x, 0, 0.12);
  // Gurtgesims, Kranzgesims
  const band = molding("nyBand", [[0, 0], [0.06, 0], [0.06, 0.04], [0.1, 0.06], [0.12, 0.1], [0.12, 0.16], [0, 0.16]], W + 0.04);
  M(band, m.trim, [0, G0 - 0.08, 0], undefined, g);
  const cornice = molding("nyCornice", [[0, 0], [0.08, 0], [0.08, 0.06], [0.16, 0.1], [0.2, 0.16], [0.3, 0.22], [0.3, 0.3], [0, 0.3]], W + 0.06);
  M(cornice, m.trim, [0, H - 0.3, 0], undefined, g);
  // Türgewände mit Gebälk und Kartusche
  for (const s of [-1, 1]) B(g, 0.2, door.y1 - door.y0, 0.08, m.trim, door.x + s * (door.w / 2 + 0.1), door.y0, 0.04);
  B(g, door.w + 0.6, 0.3, 0.1, m.trim, door.x, door.y1, 0.05);
  M(molding("nyDoorCap", [[0, 0], [0.14, 0], [0.17, 0.05], [0.17, 0.1], [0, 0.1]], door.w + 0.8), m.trim, [door.x, door.y1 + 0.3, 0], undefined, g);
  const cart = new THREE.Shape();
  cart.moveTo(-0.24, 0.0);
  cart.quadraticCurveTo(-0.34, 0.2, -0.22, 0.42);
  cart.quadraticCurveTo(0, 0.5, 0.22, 0.42);
  cart.quadraticCurveTo(0.34, 0.2, 0.24, 0);
  cart.quadraticCurveTo(0, -0.1, -0.24, 0);
  M(G.custom("nyCartouche", () => new THREE.ExtrudeGeometry(cart, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 })), m.trim, [door.x, 3.27, 0.0], undefined, g);
  // Bronzetür: zwei Flügel mit Glas und Ziergitter, Oberlicht
  const dg = group(g, [door.x, door.y0, -0.14]);
  for (const s of [-1, 1]) {
    const lx = s * 0.36;
    for (const e of [-1, 1]) B(dg, 0.09, 2.2, 0.05, m.bronze, lx + e * 0.315, 0, 0);
    B(dg, 0.54, 0.35, 0.05, m.bronze, lx, 0, 0);
    B(dg, 0.54, 0.1, 0.05, m.bronze, lx, 2.1, 0);
    M(G.plane(0.54, 1.75), m.glass, [lx, 0.35 + 0.875, 0], undefined, dg);
    for (let i = -2; i <= 2; i++) rod(dg, [lx + i * 0.1, 0.36, 0.03], [lx + i * 0.1, 2.09, 0.03], 0.007, m.iron, 4);
    M(G.torus(0.15, 0.012, 6, 32), m.iron, [lx, 1.25, 0.035], undefined, dg, { scale: [1, 1.6, 1] });
    rod(dg, [lx - s * 0.25, 0.95, 0.06], [lx - s * 0.25, 1.45, 0.06], 0.014, m.brass, 8);
  }
  B(dg, 1.5, 0.08, 0.06, m.bronze, 0, 2.2, 0);
  M(G.plane(1.44, 0.38), m.glass, [0, 2.28 + 0.19, 0], undefined, dg);
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    rod(dg, [0, 2.29, 0.03], [-Math.cos(a) * 0.7, 2.29 + Math.sin(a) * 0.36, 0.03], 0.008, m.bronze, 4);
  }
  // Laternen an den Gewänden, Hausnummer, Feuerwehr-Anschluss
  for (const s of [-1, 1]) {
    const lx = door.x + s * (door.w / 2 + 0.1);
    const lg = group(g, [lx, 2.15, 0.08]);
    rod(lg, [0, 0.0, 0], [0, 0.12, 0.16], 0.014, m.bronze, 6);
    B(lg, 0.16, 0.03, 0.16, m.bronze, 0, 0.12, 0.2);
    M(G.box(0.12, 0.24, 0.12), bulb, [0, 0.27, 0.2], undefined, lg, { soft: true });
    for (const a of [-1, 1]) for (const b of [-1, 1]) rod(lg, [a * 0.065, 0.15, 0.2 + b * 0.065], [a * 0.065, 0.39, 0.2 + b * 0.065], 0.008, m.bronze, 4);
    M(G.cone(0.12, 0.1, 4), m.bronze, [0, 0.44, 0.2], [0, Math.PI / 4, 0], lg);
  }
  M(G.box(0.18, 0.11, 0.012), mat("#ffffff", { map: signTex("810", { w: 360, h: 220, bg: "#b8933f", fg: "#2a2014", serif: true, weight: 700 }) }), [door.x + door.w / 2 + 0.1, 1.6, 0.086], undefined, g);
  const sia = group(g, [1.62, 0.72, 0.0]);
  B(sia, 0.36, 0.2, 0.02, m.brass, 0, 0, 0.01);
  for (const s of [-1, 1]) {
    M(G.cyl(0.04, 0.04, 0.12, 14), m.brass, [s * 0.1, 0.1, 0.08], [Math.PI / 2 - 0.4, 0, 0], sia);
    M(G.cyl(0.05, 0.05, 0.04, 6), m.brass, [s * 0.1, 0.13, 0.14], [Math.PI / 2 - 0.4, 0, 0], sia);
  }
  // Fenster: Erdgeschoss mit Ziergitter, oben mit Balkon über der Tür
  stoneWindow(g, win.x, win.y0, win.w, win.y1 - win.y0, m, D);
  for (let i = 0; i < 7; i++) {
    const x = win.x - win.w / 2 + 0.06 + (i * (win.w - 0.12)) / 6;
    rod(g, [x, win.y0 + 0.02, 0.06], [x, win.y1 - 0.1, 0.06], 0.009, m.iron, 4);
    M(G.cone(0.018, 0.06, 6), m.iron, [x, win.y1 - 0.07, 0.06], undefined, g);
  }
  for (const y of [win.y0 + 0.1, win.y0 + 0.9, win.y1 - 0.16]) rod(g, [win.x - win.w / 2, y, 0.06], [win.x + win.w / 2, y, 0.06], 0.012, m.iron, 4);
  for (const u of up) stoneWindow(g, u.x, G0 + u.y0, u.w, u.y1 - u.y0, m, D);
  const bal = group(g, [door.x, G0 + 0.4, 0]);
  B(bal, 1.5, 0.1, 0.36, m.trim, 0, 0, 0.18);
  for (const s of [-1, 1]) B(bal, 0.1, 0.3, 0.26, m.trim, s * 0.6, -0.3, 0.13);
  for (let i = 0; i <= 12; i++) rod(bal, [-0.68 + i * 0.1133, 0.1, 0.32], [-0.68 + i * 0.1133, 0.62, 0.32], 0.009, m.iron, 4);
  rod(bal, [-0.7, 0.63, 0.32], [0.7, 0.63, 0.32], 0.018, m.iron, 6);
  for (const s of [-1, 1]) rod(bal, [s * 0.7, 0.63, 0.32], [s * 0.7, 0.63, 0.02], 0.016, m.iron, 6);
  M(G.torus(0.1, 0.008, 6, 24), m.iron, [0, 0.36, 0.32], undefined, bal);
  flatBack(g, -W / 2, W / 2, H, -D);
  return g;
}

/** Vordach über dem Eingang: gewölbte Plane, Volant mit Hausnummer, Messingrohre und Pfosten */
function canopy(m: NM, bulb: Mat) {
  const g = group();
  const w = 1.8;
  const d = 1.6;
  const y = 2.98;
  const cloth = mat("#1d3b30", { surf: "linen", side: THREE.DoubleSide });
  M(G.custom("nyCanopy", () => new THREE.CylinderGeometry(2.0, 2.0, d, 18, 1, true, -0.45, 0.9)), cloth, [0, y + 0.2 - 2.0, d / 2], [-Math.PI / 2, 0, 0], g);
  const front = mat("#ffffff", { map: signTex("810", { w: 1024, h: 170, bg: "#1d3b30", fg: "#f1ece0", serif: true, weight: 600, size: 120, spacing: 20 }) });
  const side = mat("#ffffff", { map: signTex("810 FIFTH AVENUE", { w: 1024, h: 190, bg: "#1d3b30", fg: "#f1ece0", serif: true, weight: 600, size: 92, spacing: 8 }) });
  M(G.box(w - 0.04, 0.3, 0.012), front, [0, y - 0.15, d], undefined, g);
  for (const s of [-1, 1]) M(G.box(0.012, 0.3, d), side, [s * (w / 2 - 0.01), y - 0.15, d / 2], undefined, g);
  // Rahmen: Messingrohre unter der Plane, zwei Pfosten bis zum Gehweg
  for (const s of [-1, 1]) {
    rod(g, [s * (w / 2 - 0.05), y, 0.02], [s * (w / 2 - 0.05), y, d - 0.03], 0.02, m.brass, 8);
    rod(g, [s * (w / 2 - 0.05), 0, d - 0.05], [s * (w / 2 - 0.05), y, d - 0.05], 0.028, m.brass, 10);
    M(G.cyl(0.05, 0.055, 0.12, 14), m.brass, [s * (w / 2 - 0.05), 0.06, d - 0.05], undefined, g);
    M(G.sph(0.035, 12, 8), m.brass, [s * (w / 2 - 0.05), y + 0.02, d - 0.05], undefined, g);
  }
  rod(g, [-w / 2 + 0.05, y, d - 0.05], [w / 2 - 0.05, y, d - 0.05], 0.02, m.brass, 8);
  rod(g, [-w / 2 + 0.05, y, 0.05], [w / 2 - 0.05, y, 0.05], 0.02, m.brass, 8);
  for (const z of [0.55, 1.1]) M(G.cyl(0.06, 0.06, 0.02, 16), bulb, [0, y + 0.1, z], undefined, g, { soft: true });
  return g;
}

/** Kübel mit Buchskugel */
function boxwood(seed: number) {
  const g = group();
  const lead = mat("#55595b", { surf: "metal" });
  B(g, 0.55, 0.55, 0.55, lead, 0, 0, 0);
  B(g, 0.6, 0.04, 0.6, lead, 0, 0.55, 0);
  B(g, 0.5, 0.02, 0.5, mat("#3a2a1c", { surf: "matte" }), 0, 0.56, 0);
  M(blobGeo(seed), mat("#2d4a24", { surf: "leaf" }), [0, 0.88, 0], undefined, g, { scale: [0.34, 0.36, 0.34] });
  M(blobGeo(seed + 1), mat("#365a2b", { surf: "leaf" }), [0.04, 0.92, 0.03], undefined, g, { scale: [0.3, 0.3, 0.3] });
  return g;
}

/** Hängende Flagge an schräger Stange: Liek entlang der Stange, Bahn hängt nach unten */
function flag(m: NM) {
  const g = group();
  const a = 0.6;
  const dir = new THREE.Vector3(0, Math.sin(a), Math.cos(a));
  const len = 2.0;
  const pole = mat("#e8e6e0", { surf: "paint" });
  B(g, 0.16, 0.22, 0.03, m.bronze, 0, -0.11, 0.015);
  rod(g, [0, 0, 0.03], [0, dir.y * len, dir.z * len], 0.02, pole, 8);
  M(G.sph(0.05, 14, 10), m.gold, [0, dir.y * (len + 0.04), dir.z * (len + 0.04)], undefined, g);
  const geo = G.custom("usFlag", () => {
    const p = new THREE.PlaneGeometry(1, 1, 18, 8);
    const pos = p.attributes.position;
    const uv = p.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      const s = 0.95 + v * 0.91;
      const wave = 0.05 * Math.sin(u * 7 + v * 2.5) * (0.25 + u);
      pos.setXYZ(i, wave, dir.y * s - u * 1.5, dir.z * s - 0.02);
    }
    p.computeVertexNormals();
    return p;
  });
  M(geo, mat("#ffffff", { map: flagTex(), surf: "linen", side: THREE.DoubleSide }), [0, 0, 0], undefined, g);
  return g;
}

/** Schmuckbüste aus schwarzem Samt mit Kette */
function bust(p: THREE.Object3D, at: V3, s: number, m: NM, pearls: boolean) {
  const velvet = mat("#18171a", { surf: "velvet" });
  M(G.lathe("jwBust", [[0, 0], [0.09, 0], [0.09, 0.03], [0.04, 0.05], [0.035, 0.08], [0.07, 0.11], [0.15, 0.17], [0.16, 0.2], [0.12, 0.25], [0.05, 0.28], [0.045, 0.4], [0.05, 0.42], [0, 0.43]], 24), velvet, at, undefined, p, { scale: [s, s, s * 0.55] });
  const chain = pearls ? mat("#efe9dc", { surf: "ceramic" }) : m.gold;
  M(G.torus(0.075, pearls ? 0.007 : 0.004, 6, 32, Math.PI), chain, [at[0], at[1] + 0.272 * s, at[2] + 0.03 * s], [Math.PI / 2 + 0.5, 0, 0], p, { scale: [s, s * 0.6, s] });
  M(G.sph(0.014, 12, 8), pearls ? chain : mat("#2f6fb0", { surf: "glass" }), [at[0], at[1] + 0.248 * s, at[2] + 0.074 * s], undefined, p);
}

/** Juwelier (rechts): Granit-Ladenfront, Schaufenster, Drehtür, Schriftband, Flagge */
function jeweler(m: NM, bulb: Mat) {
  const g = group();
  const W = 4.2;
  const H = 6.4;
  const D = 0.35;
  const G0 = 3.45;
  const shop = { x: 0.6, w: 2.1, y0: 0.55, y1: 2.75 };
  const door = { x: -1.2, w: 1.3, y0: 0.02, y1: 2.75 };
  M(wallGeo("jwFront", wallShape(W, G0, [{ x: shop.x, w: shop.w, y0: shop.y0, y1: shop.y1 }, { x: door.x, w: door.w, y0: door.y0, y1: door.y1 }]), D), m.granite, [0, 0, 0], undefined, g);
  const up = [{ x: shop.x, w: 1.0, y0: 0.65, y1: 2.35 }, { x: door.x, w: 1.0, y0: 0.65, y1: 2.35 }];
  M(wallGeo("jwUpper", wallShape(W, H - G0, up), D), m.lime, [0, G0, 0], undefined, g);
  M(molding("jwBand", [[0, 0], [0.05, 0], [0.05, 0.05], [0.1, 0.08], [0.1, 0.14], [0, 0.14]], W + 0.04), m.trim, [0, G0, 0], undefined, g);
  M(molding("nyCornice", [[0, 0], [0.08, 0], [0.08, 0.06], [0.16, 0.1], [0.2, 0.16], [0.3, 0.22], [0.3, 0.3], [0, 0.3]], W + 0.06), m.trim, [0, H - 0.3, 0], undefined, g);
  for (const u of up) stoneWindow(g, u.x, G0 + u.y0, u.w, u.y1 - u.y0, m, D);
  // Schriftband
  const sign = mat("#ffffff", {
    map: canvasTex(
      2048,
      240,
      (c, w, h) => {
        c.fillStyle = "#121212";
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#d5ae58";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = `600 ${h * 0.5}px ${SERIF}`;
        (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "28px";
        c.fillText("HARLAN & WEST", w / 2, h * 0.4);
        c.font = `500 ${h * 0.17}px ${SERIF}`;
        (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "14px";
        c.fillText("JEWELERS · EST. 1902", w / 2, h * 0.82);
      },
      { wrap: false },
    ),
  });
  M(G.box(3.9, 0.46, 0.05), sign, [0, 3.0 + 0.23 - 0.08, 0.025], undefined, g);
  // Schaufenster: Bronzerahmen, Glas, beleuchtete Auslage
  for (const s of [-1, 1]) B(g, 0.07, shop.y1 - shop.y0, 0.08, m.bronze, shop.x + s * (shop.w / 2 - 0.035), shop.y0, -0.05);
  B(g, shop.w, 0.07, 0.08, m.bronze, shop.x, shop.y0, -0.05);
  B(g, shop.w, 0.07, 0.08, m.bronze, shop.x, shop.y1 - 0.07, -0.05);
  B(g, shop.w, 0.05, 0.06, m.bronze, shop.x, 2.4, -0.05);
  M(G.plane(shop.w - 0.1, shop.y1 - shop.y0 - 0.1), m.clear, [shop.x, (shop.y0 + shop.y1) / 2, -0.06], undefined, g, { soft: true });
  const box = group(g, [shop.x, 0, -0.1]);
  const velvet = mat("#1d1b20", { surf: "velvet" });
  B(box, shop.w + 0.1, 0.02, 0.9, velvet, 0, shop.y0, -0.45);
  B(box, shop.w + 0.1, 2.3, 0.02, velvet, 0, shop.y0, -0.9);
  for (const s of [-1, 1]) B(box, 0.02, 2.3, 0.9, velvet, s * (shop.w / 2 + 0.05), shop.y0, -0.45);
  B(box, shop.w + 0.1, 0.02, 0.9, velvet, 0, shop.y1 + 0.02, -0.45);
  M(G.plane(shop.w - 0.2, 0.05), bulb, [0, shop.y1 - 0.02, -0.12], [Math.PI / 2, 0, 0], box, { soft: true });
  const stand = mat("#e9e3d6", { surf: "velvet" });
  B(box, 0.34, 0.3, 0.3, stand, 0, shop.y0 + 0.02, -0.5);
  bust(box, [0, shop.y0 + 0.32, -0.5], 1.1, m, false);
  bust(box, [-0.62, shop.y0 + 0.02, -0.45], 1.0, m, true);
  bust(box, [0.62, shop.y0 + 0.02, -0.45], 1.0, m, false);
  for (let i = 0; i < 4; i++) {
    const x = -0.85 + i * 0.57;
    M(G.cone(0.03, 0.09, 14), velvet, [x, shop.y0 + 0.065, -0.18], undefined, box);
    M(G.torus(0.017, 0.004, 6, 20), m.gold, [x, shop.y0 + 0.1, -0.18], undefined, box);
    if (i % 2) M(G.sph(0.008, 10, 8), mat("#e8f4ff", { surf: "glass" }), [x, shop.y0 + 0.12, -0.18], undefined, box);
  }
  for (const [x, c] of [[-0.3, "#1f3d2e"], [0.34, "#5b1d24"]] as [number, string][]) {
    B(box, 0.12, 0.08, 0.12, mat(c, { surf: "paper" }), x, shop.y0 + 0.02, -0.25);
    B(box, 0.125, 0.012, 0.03, m.gold, x, shop.y0 + 0.1, -0.25);
  }
  // Drehtür in einem Kasten, dahinter die Halle
  const rd = group(g, [door.x, 0, 0.2]);
  const R = 0.62;
  const clear = m.clear;
  for (const s of [-1, 1]) M(G.custom(`jwDrum${s}`, () => new THREE.CylinderGeometry(R, R, 2.3, 24, 1, true, s < 0 ? Math.PI / 4 : (5 * Math.PI) / 4, Math.PI / 2)), clear, [0, 1.15 + 0.02, 0], undefined, rd, { soft: true });
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) rod(rd, [Math.sin(a) * R, 0.02, Math.cos(a) * R], [Math.sin(a) * R, 2.32, Math.cos(a) * R], 0.022, m.bronze, 8);
  M(G.cyl(R + 0.05, R + 0.05, 0.3, 32), m.bronze, [0, 2.47, 0], undefined, rd);
  M(G.cyl(R + 0.02, R + 0.02, 0.02, 32), m.bronze, [0, 0.01, 0], undefined, rd);
  rod(rd, [0, 0.02, 0], [0, 2.32, 0], 0.035, m.bronze, 10);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 2;
    const wing = group(rd, [0, 0, 0], a);
    M(G.plane(R - 0.06, 2.16), clear, [0, 1.15, (R - 0.06) / 2 + 0.03], [0, Math.PI / 2, 0], wing, { soft: true });
    B(wing, 0.04, 2.2, 0.04, m.bronze, 0, 0.05, R - 0.04);
    B(wing, 0.03, 0.12, R - 0.08, m.bronze, 0, 0.06, (R - 0.08) / 2 + 0.04);
    B(wing, 0.03, 0.05, R - 0.08, m.bronze, 0, 2.2, (R - 0.08) / 2 + 0.04);
    rod(wing, [0.02, 1.05, R * 0.4], [0.02, 1.05, R * 0.85], 0.012, m.brass, 6);
  }
  const hall = group(g, [door.x, 0, -0.35]);
  const cream = mat("#e7dcc6", { surf: "plaster" });
  B(hall, door.w + 0.2, 2.9, 0.02, cream, 0, 0, -1.2);
  for (const s of [-1, 1]) B(hall, 0.02, 2.9, 1.2, cream, s * (door.w / 2 + 0.1), 0, -0.6);
  B(hall, door.w + 0.2, 0.02, 1.2, mat("#2b2622", { surf: "marble" }), 0, 0, -0.6);
  B(hall, door.w + 0.2, 0.02, 1.2, cream, 0, 2.9, -0.6);
  M(G.plane(0.9, 0.5), bulb, [0, 2.88, -0.6], [Math.PI / 2, 0, 0], hall, { soft: true });
  B(hall, 1.0, 0.95, 0.45, mat("#3b2a1e", { surf: "walnut" }), 0, 0, -0.95);
  B(hall, 1.0, 0.02, 0.45, m.clear, 0, 0.95, -0.95);
  flatBack(g, -W / 2, W / 2, H, -D, true, [{ x: shop.x, w: shop.w + 0.3, h: 3.05 }, { x: door.x, w: door.w + 0.3, h: 3.05 }]);
  const fl = flag(m);
  fl.position.set(-0.3, 4.55, 0);
  g.add(fl);
  return g;
}

// ---------------------------------------------------------------------------
// Das Set
// ---------------------------------------------------------------------------

export function buildFifth(k: SetKit): SetBuild {
  const walk = painted(sidewalkTex(7), 3.048, "concrete", { surf: "stone", normal: 0.7 });
  const wt = (walk as THREE.MeshStandardMaterial).map;
  if (wt) wt.offset.set(0, 0.32);
  const asphalt = painted(asphaltTex(13), 4, "concrete", { surf: "stone", normal: 0.9 });
  const stone = (seed: number, rustic: boolean) => {
    const t = ashlarTex(seed, rustic);
    t.repeat.set(1 / 3, 1 / 3);
    return mat("#ffffff", { map: t, surf: "stone" });
  };
  const m: NM = {
    lime: stone(31, false),
    rustic: stone(32, true),
    trim: mat("#dcd5c6", { surf: "stone" }),
    granite: mat("#2c2e30", { surf: "marble" }),
    bronze: mat("#5f4b30", { surf: "metal" }),
    brass: mat("#c9a24a", { surf: "gold" }),
    glass: mat("#1d2328", { surf: "glass" }),
    clear: mat("#cfdadd", { surf: "glass", transparent: true, opacity: 0.14 }),
    pane: mat("#ffffff", { map: paneTex(), surf: "glass" }),
    sash: mat("#efede6", { surf: "paint" }),
    iron: mat("#1d2220", { surf: "paint" }),
    steel: mat("#c3c6c8", { surf: "steel" }),
    rubber: mat("#1c1c1c", { surf: "rubber" }),
    gold: mat("#d1a84e", { surf: "gold" }),
    red: mat("#b3262b", { surf: "paint" }),
    paint: mat("#f1efe8", { surf: "paint" }),
  };

  // Bordstein aus Granit, Rinnstein, Gully; Spurlinie und Kanaldeckel auf der Fahrbahn
  const curb = group();
  const r = rng(17);
  let x = -7.6;
  while (x < 7.6 - 1e-3) {
    const len = Math.min(7.6 - x, 1.6 + r() * 0.9);
    B(curb, len - 0.008, 0.165, 0.28, mat("#8e8b85", { surf: "stone" }), x + len / 2, -0.155, 0.13);
    x += len;
  }
  k.add(curb, 0, TZ, 0, { meta: { vocab: "sidewalk", block: false, noBlob: true } });
  const street = group();
  B(street, 14.8, 0.012, 0.42, mat("#9d9890", { surf: "stone" }), 0, 0, -0.21);
  const grate = group(street, [-0.9, 0.012, -0.24]);
  B(grate, 0.9, 0.012, 0.36, mat("#232220", { surf: "metal" }), 0, 0, 0);
  for (let i = 0; i < 9; i++) B(grate, 0.03, 0.016, 0.3, mat("#3b3935", { surf: "metal" }), -0.4 + i * 0.1, 0.004, 0);
  B(street, 3.0, 0.006, 0.11, mat("#e8e5dc", { surf: "paint" }), -1.0, 0, -2.7);
  M(G.cyl(0.33, 0.33, 0.02, 40), mat("#ffffff", { map: manholeTex(), surf: "metal" }), [-2.6, 0.0, -1.55], undefined, street);
  k.add(street, 0, TZ, 0, { y: STREET, meta: { vocab: "street", block: false, noBlob: true } });
  k.add(taxi(m), 1.3, -6.55, Math.PI, { y: STREET, meta: { vocab: "taxi", block: false } });

  // Flügel: Wohnhaus links mit Vordach und Kübeln, Juwelier rechts
  const ry = Math.PI / 3;
  k.add(limestoneHouse(m, k.bulb), -5.4, -3.58, ry, { meta: { vocab: "facade" } });
  const [cx, cz] = wingPt(-1, 0.2, 0);
  k.add(canopy(m, k.bulb), cx, cz, ry, { meta: { vocab: "awning", block: false, noBlob: true } });
  const pots = [wingPt(-1, -0.85, 0.45), wingPt(-1, 1.25, 0.45)];
  pots.forEach(([px, pz], i) => k.add(boxwood(i * 2), px, pz, ry, { meta: { vocab: "plant" } }));
  k.add(jeweler(m, k.bulb), 5.4, -3.58, -ry, { meta: { vocab: "shopWindow" } });

  // Gehweg: Laterne mit Schildern, Papierkorb, Briefkasten, Hydrant, Uhr, Hotdog-Wagen
  k.add(lamppost(m, k.bulb), -3.35, -5.05, Math.PI / 2, { meta: { vocab: "streetLamp" } });
  k.add(litterBasket(), -2.75, -5.0, 0, { meta: { vocab: "trashCan" } });
  k.add(mailbox(), -1.95, -5.0, 0.25, { meta: { vocab: "mailbox" } });
  k.add(hydrant(m), 2.0, -5.05, -0.3, { meta: { vocab: "hydrant" } });
  k.add(streetClock(m), 3.45, -4.75, -0.35, { meta: { vocab: "clock" } });
  k.add(hotDogCart(m), 3.35, -2.55, -0.08, { meta: { vocab: "hotDogCart" } });

  const posts = [wingPt(-1, -0.65, 1.55), wingPt(-1, 1.05, 1.55)];
  const drum = wingPt(1, -1.2, 0.2);
  const things: [number, number, number][] = [
    [-3.35, -5.05, 0.3],
    [-2.75, -5.0, 0.3],
    [-1.95, -5.0, 0.35],
    [2.0, -5.05, 0.25],
    [3.45, -4.75, 0.35],
    [drum[0], drum[1], 0.65],
    ...posts.map(([px, pz]) => [px, pz, 0.1] as [number, number, number]),
    ...pots.map(([px, pz]) => [px, pz, 0.4] as [number, number, number]),
  ];
  const cart = (px: number, pz: number) => Math.abs(px - 3.35) < 1.2 && Math.abs(pz + 2.55) < 0.75;
  const stand = (px: number, pz: number) => wingGap(px, pz) > 0.55 && !cart(px, pz) && things.every(([tx, tz, tr]) => Math.hypot(px - tx, pz - tz) > tr + 0.3);
  return {
    deck: walk,
    tank: { open: true, floor: { y: STREET, mat: asphalt } },
    stand,
    marks: [[-1.2, -3.9], [1.2, -4.1], [0.1, -4.55], [-2.3, -3.3], [1.9, -3.3]],
  };
}
