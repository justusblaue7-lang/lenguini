import * as THREE from "three";
import { B, C, G, M, RB, glow, group, mat, rod, type V3 } from "../kit";
import { model } from "../models";
import { canvasTex, rng, SERIF } from "../textures";
import type { SetBuild, SetKit } from "./sets";
import { archBand, painted, wallGeo, wallShape, type Mat } from "./parts";

/**
 * Shakespeares Bühne: die Bühne eines elisabethanischen Theaters (wie im Globe, London 1599), im
 * Studio nachgebaut. Hinten die bemalte Bühnenwand (frons scenae) mit zwei Türen und der Nische mit
 * dem Vorhang, darüber die Galerie mit dem vorspringenden Balkon (Romeo und Julia), ganz oben die
 * Musikergalerie mit Wappen. Zwei marmorierte Säulen tragen den „Himmel“: das Bühnendach, unten
 * nachtblau mit goldenen Sternen, Sonne und Mond. Auf den Dielen eine Falltür, ein geschnitzter Thron
 * auf seinem Podest, daneben die Krone auf einem Kissen; eine eisenbeschlagene Truhe, Fackeln in
 * Wandhaltern, Banner vom Balkon und ein Tisch mit Yoricks Schädel, Kerze, Buch und Feder (Hamlet).
 * Der Prospekt zeigt die drei Galerien des runden Theaters mit Strohdach und Abendhimmel.
 */

interface SM {
  oak: Mat;
  oakDark: Mat;
  oakLight: Mat;
  plaster: Mat;
  marbleRed: Mat;
  marbleGreen: Mat;
  gold: Mat;
  iron: Mat;
  velvet: Mat;
  velvetDark: Mat;
  bone: Mat;
  heavens: Mat;
  dark: Mat;
}

/** Vorderseite der Bühnenwand (z) und ihre Breite */
const FZ = -6.2;
const FW = 13.0;
/** Höhe der Galerieböden */
const G1 = 3.1;
const G2 = 5.5;
const TOP = 7.2;

// ---------------------------------------------------------------------------
// Bilder
// ---------------------------------------------------------------------------

/** Bühnendielen aus Eiche: breite Bretter, Nägel, Fugen; UV in Metern (Kachel 3 m) */
function planksTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(12);
    const rows = 12;
    const bh = h / rows;
    for (let i = 0; i < rows; i++) {
      let x = -r() * w * 0.5;
      while (x < w) {
        const L = w * (0.35 + r() * 0.5);
        const v = 0.85 + r() * 0.25;
        g.fillStyle = `rgb(${Math.round(128 * v)},${Math.round(94 * v)},${Math.round(62 * v)})`;
        g.fillRect(x, i * bh, L, bh);
        // Maserung
        g.strokeStyle = "rgba(60,38,20,0.22)";
        for (let k = 0; k < 7; k++) {
          const y = i * bh + bh * (0.1 + r() * 0.8);
          g.lineWidth = 1 + r() * 1.5;
          g.beginPath();
          g.moveTo(x, y);
          g.bezierCurveTo(x + L * 0.3, y + (r() - 0.5) * 6, x + L * 0.7, y + (r() - 0.5) * 6, x + L, y + (r() - 0.5) * 4);
          g.stroke();
        }
        // Nägel an den Stößen
        g.fillStyle = "rgba(30,24,20,0.8)";
        for (const yy of [0.25, 0.75]) {
          g.beginPath();
          g.arc(x + 6, i * bh + bh * yy, 2.2, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "rgba(30,20,12,0.85)";
        g.fillRect(x, i * bh, 2, bh);
        x += L;
      }
      g.fillStyle = "rgba(25,16,10,0.9)";
      g.fillRect(0, i * bh, w, 2);
    }
    // abgetretene Spielfläche
    const grd = g.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.7);
    grd.addColorStop(0, "rgba(255,240,215,0.08)");
    grd.addColorStop(1, "rgba(0,0,0,0.12)");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });
}

/** Marmorierung, wie sie Bühnenmaler mit Pinsel und Feder anlegten (u, v in Metern, Kachel 2 m) */
function marbleTex(base: string, vein: string, seed: number) {
  const t = canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = vein;
      g.globalAlpha = 0.15 + r() * 0.35;
      g.lineWidth = 0.8 + r() * 3;
      let x = r() * w;
      let y = 0;
      g.beginPath();
      g.moveTo(x, y);
      while (y < h) {
        x += (r() - 0.5) * 40;
        y += 10 + r() * 30;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  });
  t.repeat.set(0.5, 0.5);
  return t;
}

/** Der „Himmel“: Unterseite des Bühnendachs, nachtblau mit goldenen Sternen, Sonne, Mond und Tierkreis */
function heavensTex() {
  return canvasTex(2048, 1024, (g, w, h) => {
    const r = rng(7);
    const grd = g.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.6);
    grd.addColorStop(0, "#22305a");
    grd.addColorStop(1, "#141a33");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    const star = (x: number, y: number, s: number) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 ? s * 0.42 : s;
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    };
    g.fillStyle = "#d9b25a";
    for (let i = 0; i < 160; i++) star(r() * w, r() * h, 5 + r() * 12);
    // Tierkreisband
    g.strokeStyle = "#d9b25a";
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w * 0.36, h * 0.34, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(w / 2, h / 2, w * 0.3, h * 0.27, 0, 0, Math.PI * 2);
    g.stroke();
    // U+FE0E: Textdarstellung, sonst erscheinen die Zeichen auf Apple-Geräten als bunte Emoji
    const signs = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((c) => c + "\uFE0E");
    g.font = `400 54px ${SERIF}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    signs.forEach((s, i) => {
      const a = (i / 12) * Math.PI * 2;
      g.fillText(s, w / 2 + Math.cos(a) * w * 0.33, h / 2 + Math.sin(a) * h * 0.305);
    });
    // Sonne und Mond
    g.fillStyle = "#e7c46a";
    g.beginPath();
    g.arc(w * 0.38, h / 2, 62, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.beginPath();
      g.moveTo(w * 0.38 + Math.cos(a) * 70, h / 2 + Math.sin(a) * 70);
      g.lineTo(w * 0.38 + Math.cos(a + 0.1) * 108, h / 2 + Math.sin(a + 0.1) * 108);
      g.lineTo(w * 0.38 + Math.cos(a + 0.2) * 70, h / 2 + Math.sin(a + 0.2) * 70);
      g.fill();
    }
    g.fillStyle = "#e9e1c8";
    g.beginPath();
    g.arc(w * 0.62, h / 2, 58, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#1a2142";
    g.beginPath();
    g.arc(w * 0.62 + 24, h / 2 - 8, 52, 0, Math.PI * 2);
    g.fill();
  });
}

/** Banner: Stoffbahn mit Wappentier (Löwe in Gold auf Rot bzw. Lilie auf Blau), Fransen unten */
function bannerTex(kind: "lion" | "lily") {
  return canvasTex(
    400,
    1200,
    (g, w, h) => {
      g.fillStyle = kind === "lion" ? "#8e1f1d" : "#1f3566";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#d4a64a";
      g.lineWidth = 14;
      g.strokeRect(22, 22, w - 44, h - 120);
      g.fillStyle = "#d4a64a";
      g.textAlign = "center";
      g.textBaseline = "middle";
      // Zeichen mit U+FE0E: sonst setzt macOS/iOS ein buntes Emoji statt der goldenen Schrift.
      // Das rote Banner trägt nur die Jahreszahl (kein Tierkreiszeichen)
      if (kind === "lily") {
        g.font = `400 320px ${SERIF}`;
        g.fillText("\u269C\uFE0E", w / 2, h * 0.42);
        g.font = `600 64px ${SERIF}`;
        g.fillText("GLOBE", w / 2, h * 0.75);
      } else {
        g.font = `600 68px ${SERIF}`;
        g.fillText("MDXCIX", w / 2, h * 0.45);
      }
      // Schwalbenschwanz unten
      g.globalCompositeOperation = "destination-out";
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(w / 2, h - 90);
      g.lineTo(w, h);
      g.fill();
      g.globalCompositeOperation = "source-over";
    },
    { wrap: false },
  );
}

/** Wappenschild der Musikergalerie */
function shieldTex(seed: number) {
  return canvasTex(
    256,
    300,
    (g, w, h) => {
      const cols = [["#8e1f1d", "#d4a64a"], ["#1f3566", "#e9e1c8"], ["#2f5a32", "#d4a64a"], ["#d4a64a", "#1a1714"]][seed % 4];
      g.fillStyle = "#3a2a1c";
      g.fillRect(0, 0, w, h);
      g.beginPath();
      g.moveTo(20, 20);
      g.lineTo(w - 20, 20);
      g.lineTo(w - 20, h * 0.55);
      g.quadraticCurveTo(w - 20, h - 30, w / 2, h - 12);
      g.quadraticCurveTo(20, h - 30, 20, h * 0.55);
      g.closePath();
      g.fillStyle = cols[0];
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = "#d4a64a";
      g.stroke();
      g.fillStyle = cols[1];
      if (seed % 2) g.fillRect(w / 2 - 18, 30, 36, h * 0.7);
      else g.fillRect(30, h * 0.36, w - 60, 40);
    },
    { wrap: false },
  );
}

/** Flamme für additive Darstellung: schwarz = nichts, innen weißgelb, außen rot */
function flameTex() {
  return canvasTex(
    128,
    256,
    (g, w, h) => {
      g.fillStyle = "#000000";
      g.fillRect(0, 0, w, h);
      const tongue = (cx: number, top: number, wd: number, col: string, a: number) => {
        g.globalAlpha = a;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(cx - wd, h);
        g.quadraticCurveTo(cx - wd * 1.1, h * 0.55, cx, top);
        g.quadraticCurveTo(cx + wd * 1.1, h * 0.55, cx + wd, h);
        g.fill();
      };
      g.filter = "blur(7px)";
      tongue(w * 0.5, h * 0.05, w * 0.42, "#8a1d05", 0.9);
      tongue(w * 0.4, h * 0.2, w * 0.24, "#d2420c", 0.9);
      g.filter = "blur(5px)";
      tongue(w * 0.5, h * 0.3, w * 0.28, "#f4952a", 1);
      tongue(w * 0.5, h * 0.55, w * 0.16, "#ffd35e", 1);
      tongue(w * 0.5, h * 0.72, w * 0.09, "#fff3c4", 1);
      g.filter = "none";
      g.globalAlpha = 1;
    },
    { wrap: false },
  );
}

// ---------------------------------------------------------------------------
// Bauteile
// ---------------------------------------------------------------------------

/** Gedrechselter Baluster (Höhe h), unten mittig */
function baluster(h: number) {
  return G.lathe(
    `balu${h}`,
    [
      [0, 0],
      [0.05, 0],
      [0.05, 0.06],
      [0.03, 0.09],
      [0.055, h * 0.32],
      [0.03, h * 0.55],
      [0.024, h * 0.7],
      [0.035, h * 0.82],
      [0.05, h * 0.9],
      [0.05, h],
      [0, h],
    ],
    14,
  );
}

/** Brüstung: Handlauf auf Balustern, Länge `len` entlang x, unten mittig */
function balustrade(p: THREE.Object3D, len: number, h: number, m: SM, at: V3) {
  const g = group(p, at);
  const n = Math.max(2, Math.round(len / 0.2));
  for (let i = 0; i <= n; i++) M(baluster(h - 0.08), m.oakLight, [-len / 2 + (i / n) * len, 0.04, 0], undefined, g);
  B(g, len + 0.08, 0.06, 0.14, m.oak, 0, h - 0.06, 0);
  B(g, len + 0.04, 0.05, 0.12, m.oakDark, 0, 0, 0);
  return g;
}

/** Halbsäule (Pilaster) mit Basis und vergoldetem Kapitell, Höhe h */
function pilaster(p: THREE.Object3D, h: number, m: SM, at: V3, marble: Mat) {
  const g = group(p, at);
  B(g, 0.42, 0.22, 0.16, m.oakDark, 0, 0, 0);
  M(G.custom(`pil${h}`, () => new THREE.CylinderGeometry(0.15, 0.17, h - 0.5, 18, 1, false, -Math.PI / 2, Math.PI)), marble, [0, 0.22 + (h - 0.5) / 2, 0], undefined, g);
  M(G.cyl(0.21, 0.15, 0.2, 18), m.gold, [0, h - 0.28, 0], undefined, g, { scale: [1, 1, 0.5] });
  B(g, 0.48, 0.08, 0.2, m.gold, 0, h - 0.08, 0);
}

/** Tür: zwei Bohlenflügel mit Eisenbändern und Nagelköpfen im Rundbogen (w × h bis zum Kämpfer) */
function door(p: THREE.Object3D, w: number, h: number, m: SM, at: V3, open = 0) {
  const g = group(p, at);
  const plank = new THREE.Shape();
  plank.moveTo(-w / 4, 0);
  plank.lineTo(w / 4, 0);
  plank.lineTo(w / 4, h);
  plank.absarc(-w / 4, h, w / 2, 0, Math.PI / 2, false);
  plank.lineTo(-w / 4, 0);
  for (const s of [-1, 1]) {
    const leaf = group(g, [s * w / 2, 0, -0.08]);
    leaf.rotation.y = s * open;
    const lg = group(leaf, [-s * w / 4, 0, 0]);
    lg.scale.x = -s;
    M(G.custom(`doorLeaf${w}${h}`, () => {
      const e = new THREE.ExtrudeGeometry(plank, { depth: 0.07, bevelEnabled: false, curveSegments: 12 });
      e.translate(0, 0, -0.035);
      return e;
    }), m.oakDark, [0, 0, 0], undefined, lg);
    for (const y of [0.4, h * 0.5, h - 0.2]) B(lg, w / 2 - 0.06, 0.05, 0.012, m.iron, 0, y, 0.04);
    for (let i = 0; i < 4; i++) for (const y of [0.4, h * 0.5, h - 0.2]) M(G.sph(0.014, 6, 4), m.iron, [-w / 4 + 0.08 + i * (w / 2 - 0.16) / 3, y + 0.025, 0.052], undefined, lg);
    M(G.torus(0.05, 0.01, 6, 14), m.iron, [s * (w / 4 - 0.12) * -s, h * 0.45, 0.06], undefined, lg);
  }
  M(archBand(w / 2, 0.14, 0.1), m.oak, [0, h, 0.02], undefined, g);
  for (const s of [-1, 1]) B(g, 0.14, h, 0.1, m.oak, s * (w / 2 + 0.07), 0, -0.03);
}

/** Die Bühnenwand mit allen drei Geschossen (Vorderseite bei z = 0, Mitte bei x = 0) */
function fronsScenae(m: SM, bulb: Mat) {
  const g = group();
  const doorW = 1.35;
  const doorH = 2.2;
  const nicheW = 3.2;
  const nicheH = 2.6;
  // Erdgeschoss: Wand mit Türen und Nische
  const shape0 = wallShape(FW, G1, [
    { x: -3.7, w: doorW, y0: 0, y1: doorH, arch: true },
    { x: 3.7, w: doorW, y0: 0, y1: doorH, arch: true },
    { x: 0, w: nicheW, y0: 0, y1: nicheH },
  ]);
  M(wallGeo("frons0", shape0, 0.3), m.marbleGreen, [0, 0, 0], undefined, g);
  door(g, doorW, doorH, m, [-3.7, 0, 0], 0.0);
  door(g, doorW, doorH, m, [3.7, 0, 0], 0.35);
  // Nische: Rückwand, Wandteppich (Arras) als Vorhang, halb aufgezogen
  B(g, nicheW, nicheH, 0.05, m.dark, 0, 0, -1.3);
  for (const s of [-1, 1]) B(g, 0.05, nicheH, 1.3, m.oakDark, s * nicheW / 2, 0, -0.65);
  const drape = (x: number, wd: number, open: number) => {
    const geo = G.custom(`arras${wd}${open}`, () => {
      const p = new THREE.PlaneGeometry(wd, nicheH - 0.05, 32, 8);
      const pos = p.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) / wd + 0.5;
        const v = pos.getY(i) / (nicheH - 0.05) + 0.5;
        const gather = open * (1 - v) * u;
        pos.setX(i, pos.getX(i) - gather * wd * 0.55);
        pos.setZ(i, 0.06 * Math.sin(u * Math.PI * 9) * (1 + gather * 2));
      }
      p.computeVertexNormals();
      return p;
    });
    return M(geo, m.velvet, [x, (nicheH - 0.05) / 2, -0.2], undefined, g);
  };
  // links weit aufgezogen, rechts fast geschlossen (gespiegelt, rafft zur Seite)
  drape(-nicheW / 4, nicheW / 2, 0.75);
  drape(nicheW / 4, nicheW / 2, 0.15).scale.x = -1;
  rod(g, [-nicheW / 2, nicheH - 0.02, -0.2], [nicheW / 2, nicheH - 0.02, -0.2], 0.025, m.gold, 8);
  // Pilaster zwischen den Öffnungen, Gebälk darüber
  for (const x of [-6.2, -5.0, -2.4, 2.4, 5.0, 6.2]) pilaster(g, G1, m, [x, 0, 0.08], m.marbleRed);
  B(g, FW + 0.2, 0.22, 0.5, m.oak, 0, G1 - 0.1, 0.05);
  B(g, FW + 0.3, 0.06, 0.56, m.gold, 0, G1 + 0.12, 0.05);
  // Galerie: Rückwand mit fünf Rundbögen, dahinter dunkel mit Kerzen
  const shape1 = wallShape(FW, G2 - G1, [-4.4, -2.2, 0, 2.2, 4.4].map((x) => ({ x, w: 1.3, y0: 0.15, y1: 1.45, arch: true })));
  M(wallGeo("frons1", shape1, 0.25), m.plaster, [0, G1, -0.35], undefined, g);
  B(g, FW, G2 - G1, 0.05, m.dark, 0, G1, -1.3);
  for (const x of [-4.4, 4.4]) {
    M(G.cyl(0.02, 0.02, 0.18, 10), mat("#efe6d2", { surf: "matte" }), [x, G1 + 0.75, -1.0], undefined, g);
    M(G.sph(0.022, 8, 6), glow("#ffd48a", { hdr: 2.4 }), [x, G1 + 0.87, -1.0], undefined, g);
  }
  for (const x of [-5.5, -3.3, -1.1, 1.1, 3.3, 5.5]) B(g, 0.32, G2 - G1, 0.32, m.oak, x, G1, -0.2);
  // Galerieboden und Brüstung, in der Mitte der Balkon
  B(g, FW, 0.12, 0.9, m.oak, 0, G1, 0.2);
  balustrade(g, 4.6, 0.95, m, [-4.2, G1 + 0.12, 0.6]);
  balustrade(g, 4.6, 0.95, m, [4.2, G1 + 0.12, 0.6]);
  const bal = group(g, [0, G1, 0]);
  B(bal, 3.2, 0.16, 1.5, m.oak, 0, 0, 0.55);
  // Konsolen unter dem Balkon
  for (const x of [-1.4, -0.47, 0.47, 1.4]) {
    const k = new THREE.Shape();
    k.moveTo(0, 0);
    k.lineTo(0, -0.7);
    k.quadraticCurveTo(0.2, -0.3, 0.9, 0);
    k.closePath();
    M(G.custom("corbel", () => new THREE.ExtrudeGeometry(k, { depth: 0.14, bevelEnabled: false, curveSegments: 10 })), m.oakDark, [x - 0.07, 0, 0.3], [0, -Math.PI / 2, 0], bal);
  }
  balustrade(bal, 3.2, 1.0, m, [0, 0.16, 1.28]);
  for (const s of [-1, 1]) {
    const side = balustrade(bal, 1.3, 1.0, m, [s * 1.58, 0.16, 0.62]);
    side.rotation.y = Math.PI / 2;
  }
  // zweites Gebälk, Musikergalerie mit Wappen
  B(g, FW + 0.2, 0.2, 0.5, m.oak, 0, G2 - 0.12, -0.15);
  B(g, FW, TOP - G2, 0.25, m.plaster, 0, G2, -0.6);
  for (let i = 0; i < 6; i++) {
    const x = -5.0 + i * 2.0;
    M(G.plane(0.62, 0.74), mat("#ffffff", { map: shieldTex(i), surf: "paint" }), [x, G2 + 0.85, -0.34], undefined, g);
    B(g, 0.7, 0.82, 0.04, m.gold, x, G2 + 0.44, -0.36);
  }
  balustrade(g, FW - 0.4, 0.7, m, [0, G2 + 0.08, -0.1]);
  B(g, FW + 0.4, 0.3, 0.7, m.oak, 0, TOP - 0.1, -0.4);
  B(g, FW + 0.5, 0.06, 0.76, m.gold, 0, TOP + 0.2, -0.4);
  void bulb;
  return g;
}

/** Säule des Bühnenhimmels: Sockel, marmorierter Schaft mit Entasis, korinthisch angedeutetes Kapitell */
function heavensPillar(h: number, m: SM) {
  const g = group();
  B(g, 0.8, 0.5, 0.8, m.oakDark, 0, 0, 0);
  B(g, 0.9, 0.08, 0.9, m.gold, 0, 0.5, 0);
  M(G.lathe("pilBase", [[0, 0], [0.36, 0], [0.36, 0.06], [0.3, 0.12], [0.32, 0.18], [0.27, 0.24], [0, 0.24]], 28), m.marbleRed, [0, 0.58, 0], undefined, g);
  M(G.lathe(`pilShaft${h}`, [[0, 0], [0.26, 0], [0.275, (h - 1.6) * 0.33], [0.24, h - 1.6], [0, h - 1.6]], 28), m.marbleRed, [0, 0.82, 0], undefined, g);
  // Kapitell: Glocke mit Blattkränzen, Abakus
  const cy = 0.82 + h - 1.6;
  M(G.cyl(0.36, 0.25, 0.5, 24), m.gold, [0, cy + 0.25, 0], undefined, g);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    M(G.sph(0.09, 8, 6), m.gold, [Math.cos(a) * 0.3, cy + 0.12, Math.sin(a) * 0.3], undefined, g, { scale: [1, 1.6, 0.6] });
  }
  B(g, 0.86, 0.12, 0.86, m.gold, 0, cy + 0.5, 0);
  return g;
}

/** Thron: hohe geschnitzte Lehne mit Krone, Armlehnen, rotes Samtpolster, auf zweistufigem Podest */
function throne(m: SM) {
  const g = group();
  RB(g, 1.9, 0.16, 1.6, 0.02, m.oakDark, 0, 0, 0);
  RB(g, 1.5, 0.16, 1.2, 0.02, m.oak, 0, 0.16, -0.1);
  M(G.plane(1.3, 1.0), m.velvetDark, [0, 0.325, -0.1], [-Math.PI / 2, 0, 0], g);
  const c = group(g, [0, 0.32, -0.25]);
  B(c, 0.85, 0.48, 0.7, m.oak, 0, 0, 0);
  RB(c, 0.78, 0.12, 0.62, 0.05, m.velvet, 0, 0.48, 0.02);
  // Lehne
  B(c, 0.85, 1.55, 0.1, m.oak, 0, 0.48, -0.32);
  RB(c, 0.66, 1.05, 0.06, 0.03, m.velvet, 0, 0.7, -0.26);
  for (const s of [-1, 1]) {
    M(G.lathe("thronePost", [[0, 0], [0.06, 0], [0.06, 0.2], [0.045, 0.5], [0.065, 0.9], [0.045, 1.4], [0.06, 1.85], [0, 1.95]], 12), m.oakDark, [s * 0.42, 0.06, -0.33], undefined, c);
    M(G.sph(0.08, 12, 8), m.gold, [s * 0.42, 2.06, -0.33], undefined, c);
    // Armlehnen mit Löwenköpfen angedeutet
    B(c, 0.09, 0.08, 0.72, m.oakDark, s * 0.42, 0.78, 0.0);
    M(G.lathe("armPost", [[0, 0], [0.045, 0], [0.035, 0.15], [0.05, 0.25], [0, 0.32]], 10), m.oakDark, [s * 0.42, 0.48, 0.3], undefined, c);
    M(G.sph(0.065, 10, 8), m.gold, [s * 0.42, 0.85, 0.36], undefined, c);
  }
  // Krone als Bekrönung der Lehne
  const cr = new THREE.Shape();
  cr.moveTo(-0.45, 0);
  cr.lineTo(0.45, 0);
  cr.lineTo(0.45, 0.18);
  cr.lineTo(0.3, 0.1);
  cr.lineTo(0.15, 0.3);
  cr.lineTo(0, 0.14);
  cr.lineTo(-0.15, 0.3);
  cr.lineTo(-0.3, 0.1);
  cr.lineTo(-0.45, 0.18);
  cr.closePath();
  M(G.custom("throneCrest", () => new THREE.ExtrudeGeometry(cr, { depth: 0.06, bevelEnabled: false })), m.gold, [0, 2.03, -0.36], undefined, c);
  return g;
}

/** Krone auf einem Samtkissen, auf einem Hocker */
function crownStool(m: SM) {
  const g = group();
  for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) M(G.lathe("stoolLeg", [[0, 0], [0.025, 0], [0.02, 0.2], [0.03, 0.32], [0.022, 0.45], [0, 0.45]], 10), m.oakDark, [x, 0, z], undefined, g);
  RB(g, 0.5, 0.06, 0.5, 0.01, m.oak, 0, 0.45, 0);
  RB(g, 0.42, 0.1, 0.42, 0.05, m.velvet, 0, 0.51, 0);
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) M(G.sph(0.025, 8, 6), m.gold, [x, 0.6, z], undefined, g);
  const cr = group(g, [0, 0.61, 0]);
  M(G.custom("crownBand", () => new THREE.CylinderGeometry(0.1, 0.095, 0.06, 28, 1, true)), m.gold, [0, 0.03, 0], undefined, cr);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    M(G.cone(0.018, i % 2 ? 0.06 : 0.1, 6), m.gold, [Math.cos(a) * 0.098, 0.06 + (i % 2 ? 0.03 : 0.05), Math.sin(a) * 0.098], undefined, cr);
    if (!(i % 2)) M(G.sph(0.012, 8, 6), m.gold, [Math.cos(a) * 0.098, 0.165, Math.sin(a) * 0.098], undefined, cr);
    M(G.sph(0.011, 8, 6), i % 2 ? mat("#a0182a", { surf: "glass" }) : mat("#1e4f9a", { surf: "glass" }), [Math.cos(a + 0.4) * 0.1, 0.03, Math.sin(a + 0.4) * 0.1], undefined, cr);
  }
  M(G.sph(0.09, 14, 8), m.velvet, [0, 0.03, 0], undefined, cr, { scale: [1, 0.6, 1] });
  return g;
}

/** Wandhalter mit brennender Fackel */
function torch(m: SM, flame: Mat) {
  const g = group();
  B(g, 0.12, 0.3, 0.04, m.iron, 0, -0.15, 0);
  rod(g, [0, 0, 0.02], [0, 0.08, 0.22], 0.012, m.iron, 6);
  M(G.torus(0.05, 0.01, 6, 14), m.iron, [0, 0.08, 0.22], [Math.PI / 2, 0, 0], g);
  M(G.cyl(0.03, 0.022, 0.55, 10), m.oakDark, [0, 0.12, 0.22], [0.2, 0, 0], g);
  M(G.cyl(0.05, 0.035, 0.12, 10), mat("#2a1f17", { surf: "linen" }), [0, 0.38, 0.27], [0.2, 0, 0], g);
  for (let i = 0; i < 3; i++) M(G.plane(0.24, 0.42), flame, [0, 0.6, 0.29], [0, (i * Math.PI) / 3, 0], g, { soft: true, noShadow: true });
  return g;
}

/** Tisch mit Yoricks Schädel, Kerze im Messingleuchter, Folio und Gänsekiel */
function hamletTable(m: SM) {
  const g = group();
  RB(g, 1.1, 0.06, 0.65, 0.01, m.oak, 0, 0.78, 0);
  for (const [x, z] of [[-0.48, -0.26], [0.48, -0.26], [-0.48, 0.26], [0.48, 0.26]]) M(G.lathe("tableLeg", [[0, 0], [0.04, 0], [0.03, 0.15], [0.05, 0.35], [0.03, 0.6], [0.04, 0.78], [0, 0.78]], 10), m.oakDark, [x, 0, z], undefined, g);
  B(g, 0.9, 0.04, 0.04, m.oakDark, 0, 0.12, 0.26);
  B(g, 0.9, 0.04, 0.04, m.oakDark, 0, 0.12, -0.26);
  // Schädel
  const sk = group(g, [-0.2, 0.84, 0.05], 0.4);
  M(G.sph(0.1, 20, 14), m.bone, [0, 0.11, -0.01], undefined, sk, { scale: [0.82, 0.95, 1.05] });
  M(G.edge(0.12, 0.07, 0.1), m.bone, [0, 0.03, 0.05], undefined, sk);
  M(G.edge(0.1, 0.035, 0.08), m.bone, [0, -0.005, 0.04], undefined, sk);
  for (const s of [-1, 1]) M(G.circle(0.024, 12), m.dark, [s * 0.036, 0.09, 0.093], undefined, sk);
  M(G.circle(0.012, 3), m.dark, [0, 0.05, 0.103], [0, 0, Math.PI], sk);
  for (let i = 0; i < 6; i++) B(sk, 0.012, 0.016, 0.006, mat("#efe6d0", { surf: "matte" }), -0.035 + i * 0.014, 0.012, 0.1);
  // Kerze, Folio, Feder
  g.add(model("brass_candleholders", { part: 0, x: 0.3, y: 0.81, z: -0.12 }));
  M(G.sph(0.016, 8, 6), glow("#ffd48a", { hdr: 2.4 }), [0.3, 1.13, -0.12], undefined, g);
  RB(g, 0.3, 0.06, 0.22, 0.008, mat("#5b2a1c", { surf: "leather" }), 0.18, 0.81, 0.12);
  B(g, 0.28, 0.04, 0.2, mat("#efe3c2", { surf: "paper" }), 0.18, 0.865, 0.12);
  const quill = group(g, [0.38, 0.82, 0.18], -0.6);
  rod(quill, [0, 0, 0], [0.24, 0.02, 0], 0.003, mat("#d9cfbd", { surf: "matte" }), 4);
  M(G.plane(0.18, 0.035), mat("#f2ede2", { surf: "linen", side: THREE.DoubleSide }), [0.15, 0.022, 0], [Math.PI / 2, 0, 0.05], quill);
  C(g, 0.03, 0.03, 0.045, mat("#1a1714", { surf: "ceramic" }), 0.42, 0.81, 0.02, 14);
  return g;
}

// ---------------------------------------------------------------------------
// Das Set
// ---------------------------------------------------------------------------

export function buildShakespeare(k: SetKit): SetBuild {
  const deck = painted(planksTex(), 3, null, { surf: "floor" });
  const m: SM = {
    oak: mat("#6b4a2e", { surf: "wood" }),
    oakDark: mat("#46301f", { surf: "wood" }),
    oakLight: mat("#8a6440", { surf: "wood" }),
    plaster: mat("#e6dcc6", { surf: "plaster" }),
    marbleRed: mat("#ffffff", { map: marbleTex("#8c3b2c", "#e9d2b4", 3), surf: "lacquer" }),
    marbleGreen: mat("#ffffff", { map: marbleTex("#4d5e4a", "#d9d2b8", 4), surf: "paint" }),
    gold: mat("#c79a3e", { surf: "gold" }),
    iron: mat("#26231f", { surf: "metal" }),
    velvet: mat("#7d1820", { surf: "velvet", side: THREE.DoubleSide }),
    velvetDark: mat("#4a1015", { surf: "velvet" }),
    bone: mat("#e2d6bc", { surf: "matte" }),
    heavens: mat("#ffffff", { map: heavensTex(), surf: "paint" }),
    dark: mat("#120e0b", { surf: "matte" }),
  };
  const Y = k.y;
  const flame = glow("#ffffff", { map: flameTex(), unique: true, side: THREE.DoubleSide, hdr: 1.8 }) as THREE.MeshBasicMaterial;
  flame.blending = THREE.AdditiveBlending;
  flame.transparent = true;
  flame.depthWrite = false;

  // Bühnenwand (steht im abgedeckten Becken, Balkon ragt bis an die Spielfläche)
  k.add(fronsScenae(m, k.bulb), 0, FZ, 0, { meta: { vocab: "balcony", block: false } });

  // Fackeln an der Bühnenwand
  const torches = group();
  for (const x of [-5.6, -1.95, 1.95, 5.6]) {
    const tc = torch(m, flame);
    tc.position.set(x, Y + 2.05, FZ + 0.12);
    torches.add(tc);
  }
  k.add(torches, 0, 0, 0, { y: 0, meta: { vocab: "torch", block: false, noBlob: true } });

  // Banner vom Balkon
  const banners = group();
  for (const [x, kind] of [[-2.1, "lion"], [2.1, "lily"]] as [number, "lion" | "lily"][]) {
    const geo = G.custom(`banner${kind}`, () => {
      const p = new THREE.PlaneGeometry(0.75, 2.25, 6, 18);
      const pos = p.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.03 * Math.sin(pos.getY(i) * 2.2 + pos.getX(i) * 3));
      p.computeVertexNormals();
      return p;
    });
    const bm = mat("#ffffff", { map: bannerTex(kind), surf: "velvet", side: THREE.DoubleSide, unique: true });
    bm.alphaTest = 0.5;
    M(geo, bm, [x, Y + G1 - 1.1, FZ + 0.75], undefined, banners);
    rod(banners, [x - 0.45, Y + G1 + 0.02, FZ + 0.75], [x + 0.45, Y + G1 + 0.02, FZ + 0.75], 0.018, m.gold, 8);
  }
  k.add(banners, 0, 0, 0, { y: 0, meta: { vocab: "banner", block: false, noBlob: true } });

  // Der Himmel: zwei Säulen, darauf das Bühnendach
  const PH = 6.4;
  for (const x of [-3.6, 3.6]) k.add(heavensPillar(PH, m), x, -3.3, 0, { meta: { vocab: "column" } });
  const roof = group();
  const rz0 = -3.3 + 0.5;
  const rz1 = FZ + 0.1;
  const rd = rz0 - rz1;
  B(roof, 9.6, 0.32, rd, m.oak, 0, PH + 0.12, (rz0 + rz1) / 2);
  M(G.plane(9.4, rd - 0.15), m.heavens, [0, PH + 0.115, (rz0 + rz1) / 2], [Math.PI / 2, 0, 0], roof);
  B(roof, 9.8, 0.5, 0.12, m.oakDark, 0, PH + 0.02, rz0 + 0.04);
  B(roof, 9.8, 0.06, 0.16, m.gold, 0, PH + 0.5, rz0 + 0.05);
  for (let i = 0; i < 9; i++) M(G.sph(0.06, 10, 6), m.gold, [-4.4 + i * 1.1, PH + 0.27, rz0 + 0.11], undefined, roof, { scale: [1, 1, 0.5] });
  // Giebel des Himmels (angedeutet: Brett mit gemaltem Strahlenkranz)
  k.add(roof, 0, 0, 0, { meta: { vocab: "ceiling", block: false, noBlob: true } });

  // Falltür in den Dielen
  const trap = group();
  B(trap, 1.2, 0.006, 0.9, mat("#5a3d24", { surf: "wood" }), 0, 0, 0);
  for (const s of [-1, 1]) B(trap, 1.24, 0.008, 0.03, m.dark, 0, 0, s * 0.465);
  for (const s of [-1, 1]) B(trap, 0.03, 0.008, 0.96, m.dark, s * 0.615, 0, 0);
  M(G.torus(0.045, 0.008, 6, 14), m.iron, [0.42, 0.012, 0.28], [Math.PI / 2, 0, 0], trap);
  for (const s of [-1, 1]) B(trap, 0.16, 0.008, 0.04, m.iron, s * 0.4, 0.002, -0.38);
  k.add(trap, 0.1, -2.6, 0, { meta: { vocab: "trapdoor", block: false, noBlob: true } });

  // Thron mit Krone links vor der Nische, Truhe rechts, Hamlets Tisch vorn rechts
  k.add(throne(m), -2.6, -4.6, 0.2, { meta: { vocab: "throne" } });
  k.add(crownStool(m), -1.35, -4.75, 0.3, { meta: { vocab: "crown" } });
  k.add(model("treasure_chest", { scale: 1.15 }), 2.7, -4.7, -0.25, { meta: { vocab: "chest" } });
  k.add(hamletTable(m), 4.6, -2.7, -0.5, { meta: { vocab: "skull" } });
  // Schemel und Kerzenständer an der Nische
  for (const x of [-1.25, 1.25]) {
    const cs = group();
    M(G.lathe("standCandle", [[0, 0], [0.16, 0], [0.16, 0.03], [0.04, 0.08], [0.03, 1.3], [0.08, 1.33], [0.08, 1.36], [0, 1.36]], 16), m.iron, [0, 0, 0], undefined, cs);
    M(G.cyl(0.03, 0.03, 0.22, 12), mat("#efe6d2", { surf: "matte" }), [0, 1.47, 0], undefined, cs);
    M(G.sph(0.022, 8, 6), glow("#ffd48a", { hdr: 2.4 }), [0, 1.61, 0], undefined, cs);
    k.add(cs, x, -5.15, 0, { meta: { vocab: "candlestick" } });
  }

  const things: [number, number, number][] = [
    [-3.6, -3.3, 0.55],
    [3.6, -3.3, 0.55],
    [-2.6, -4.6, 1.05],
    [-1.35, -4.75, 0.35],
    [2.7, -4.7, 0.75],
    [4.6, -2.7, 0.65],
    [-1.25, -5.15, 0.25],
    [1.25, -5.15, 0.25],
  ];
  const stand = (x: number, z: number) => x > -6.6 && x < 6.6 && z < -1.9 && things.every(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) > tr + 0.25);
  return {
    deck,
    stand,
    marks: [[-1.4, -3.4], [1.2, -3.7], [0.1, -4.2], [-2.6, -2.6], [2.4, -3.0]],
  };
}
