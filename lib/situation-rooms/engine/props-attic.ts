import * as THREE from "three";
import { as, B, C, G, M, RB, group, mat, glow, rod, tube, type V3 } from "./kit";
import { canvasTex, rng, HAND, INK, SERIF } from "./textures";

/**
 * Requisiten der Dachstube (Der Bestseller): Schreibtisch mit gedrechselten Beinen, Feder und
 * Tintenfass, versiegelter Brief, Truhe mit Eisenbeschlägen, gusseiserner Ofen, Büste,
 * Ohrensessel, Schachtel mit Ideenkarten, Schreibmaschine, Kerze, Rabe, Rundfenster mit Maßwerk.
 * Ursprung unten mittig, Vorderseite nach +z.
 */
type Mat = THREE.Material;

const turned = (key: string, h: number, r: number) =>
  G.lathe(
    `turned-${key}`,
    [
      [0.0001, 0],
      [r * 0.75, 0],
      [r * 0.9, h * 0.04],
      [r * 0.55, h * 0.1],
      [r * 0.7, h * 0.3],
      [r * 1.0, h * 0.42],
      [r * 0.6, h * 0.55],
      [r * 0.55, h * 0.8],
      [r * 0.85, h * 0.9],
      [r * 0.85, h],
      [0.0001, h],
    ],
    16,
  );

/** Antiker Schreibtisch: Platte, Zarge mit Schubladen, gedrechselte Beine. */
export function antiqueDesk(w: number, d: number, o: { wood: Mat; top?: Mat; brass: Mat }) {
  o = { ...o, brass: as(o.brass, "gold") };
  const g = group();
  const h = 0.78;
  RB(g, w, 0.045, d, 0.012, o.top ?? o.wood, 0, h - 0.045, 0);
  B(g, w - 0.12, 0.13, d - 0.12, o.wood, 0, h - 0.175, 0);
  for (const [x, z] of [
    [-w / 2 + 0.07, -d / 2 + 0.07],
    [w / 2 - 0.07, -d / 2 + 0.07],
    [-w / 2 + 0.07, d / 2 - 0.07],
    [w / 2 - 0.07, d / 2 - 0.07],
  ])
    M(turned("desk", h - 0.175, 0.035), o.wood, [x, 0, z], undefined, g);
  for (const x of [-w / 4, w / 4]) {
    B(g, w / 2 - 0.2, 0.09, 0.008, o.wood, x, h - 0.155, d / 2 - 0.056);
    M(G.sph(0.012, 10, 8), o.brass, [x, h - 0.11, d / 2 - 0.048], undefined, g);
  }
  return g;
}

/** Ohrensessel (Sitzhöhe 0,46 m, innen 0,58 m breit). */
export function wingChair(o: { fabric: Mat; legs: Mat; cushion?: Mat }) {
  o = { ...o, fabric: as(o.fabric, "velvet"), cushion: o.cushion && as(o.cushion, "velvet") };
  const g = group();
  const W = 0.9;
  const D = 0.86;
  for (const [x, z] of [
    [-0.34, -0.32],
    [0.34, -0.32],
    [-0.34, 0.32],
    [0.34, 0.32],
  ])
    M(turned("wing", 0.14, 0.03), o.legs, [x, 0, z], undefined, g);
  RB(g, W, 0.24, D, 0.06, o.fabric, 0, 0.13, 0);
  RB(g, W - 0.3, 0.1, D - 0.2, 0.05, o.cushion ?? o.fabric, 0, 0.36, 0.07);
  for (const s of [-1, 1]) {
    RB(g, 0.15, 0.3, D - 0.06, 0.06, o.fabric, s * (W / 2 - 0.075), 0.34, 0.02);
    M(G.cyl(0.085, 0.085, D - 0.06, 20), o.fabric, [s * (W / 2 - 0.08), 0.64, 0.02], [Math.PI / 2, 0, 0], g);
    // Ohren
    RB(g, 0.1, 0.5, 0.36, 0.05, o.fabric, s * (W / 2 - 0.08), 0.68, -D / 2 + 0.22, [0, s * 0.25, 0]);
  }
  RB(g, W - 0.1, 0.86, 0.18, 0.08, o.fabric, 0, 0.36, -D / 2 + 0.09, [-0.1, 0, 0]);
  if (o.cushion) RB(g, 0.42, 0.34, 0.12, 0.06, o.cushion, 0.05, 0.5, -D / 2 + 0.26, [-0.3, 0.2, 0.08]);
  return g;
}

/** Tischlampe mit Stoffschirm (leuchtet von innen). */
export function shadeLamp(o: { base: Mat; shade: Mat; bulb: Mat }) {
  const g = group();
  M(
    G.lathe("shadelamp-base", [
      [0.0001, 0],
      [0.08, 0],
      [0.08, 0.02],
      [0.03, 0.05],
      [0.02, 0.2],
      [0.045, 0.24],
      [0.016, 0.32],
      [0.0001, 0.33],
    ], 24),
    o.base,
    [0, 0, 0],
    undefined,
    g,
  );
  const shade = G.lathe(
    "shadelamp-shade",
    [
      [0.2, 0],
      [0.19, 0.02],
      [0.09, 0.2],
      [0.085, 0.215],
    ],
    32,
  );
  M(shade, o.shade, [0, 0.27, 0], undefined, g);
  M(G.sph(0.05, 14, 10), o.bulb, [0, 0.33, 0], undefined, g, { soft: true });
  M(G.circle(0.185, 32), o.bulb, [0, 0.275, 0], [Math.PI / 2, 0, 0], g, { soft: true });
  return g;
}

/** Tintenfass mit Schreibfeder. */
export function quillAndInk(o: { glass: Mat; ink: Mat; feather: Mat; quill: Mat }) {
  o = { ...o, feather: as(o.feather, "paper") };
  const g = group();
  M(
    G.lathe("inkwell", [
      [0.0001, 0],
      [0.035, 0],
      [0.038, 0.01],
      [0.036, 0.04],
      [0.02, 0.05],
      [0.014, 0.065],
      [0.0001, 0.065],
    ], 20),
    o.glass,
    [0, 0, 0],
    undefined,
    g,
  );
  M(G.circle(0.013, 16), o.ink, [0, 0.066, 0], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  // Federkiel, schräg im Fass
  const pts: V3[] = [
    [0, 0.03, 0],
    [0.02, 0.12, 0.01],
    [0.06, 0.24, 0.03],
    [0.12, 0.33, 0.06],
  ];
  M(tube("quill-shaft", pts, 0.0028, 24), o.quill, [0, 0, 0], undefined, g);
  const vane = new THREE.Shape();
  vane.moveTo(0, 0);
  vane.quadraticCurveTo(0.034, 0.06, 0.02, 0.2);
  vane.quadraticCurveTo(0.004, 0.24, -0.006, 0.26);
  vane.quadraticCurveTo(-0.02, 0.15, -0.012, 0.05);
  vane.quadraticCurveTo(-0.006, 0.02, 0, 0);
  const vg = G.custom("quill-vane", () => new THREE.ShapeGeometry(vane, 16));
  // Fahne (Material beidseitig übergeben)
  M(vg, o.feather, [0.018, 0.1, 0.01], [0.2, 0.35, -0.42], g);
  return g;
}

/** Versiegelter Brief mit Adresse. */
export function sealedLetter(tex: THREE.Texture, o: { seal: Mat }) {
  const g = group();
  B(g, 0.22, 0.004, 0.15, mat("#efe3c9"), 0, 0, 0);
  M(G.plane(0.215, 0.145), mat("#ffffff", { map: tex }), [0, 0.0042, 0], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  C(g, 0.019, 0.021, 0.006, o.seal, 0.06, 0.004, 0.035, 18);
  return g;
}

export function letterTexture(t: (de: string, en: string) => string) {
  return canvasTex(
    880,
    580,
    (g, w, h) => {
      g.fillStyle = "#f1e5cb";
      g.fillRect(0, 0, w, h);
      const r = rng(7);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(120,90,50,${0.02 + r() * 0.04})`;
        g.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 3);
      }
      g.strokeStyle = "rgba(120,90,50,0.25)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(w / 2, h * 0.55);
      g.lineTo(w, 0);
      g.stroke();
      g.font = `500 46px ${HAND}`;
      g.fillStyle = "#2a1a10";
      g.textAlign = "center";
      g.fillText(t("An einen neugierigen", "To a curious"), w / 2, h * 0.72);
      g.fillText(t("Geschichtenerzähler", "storyteller"), w / 2, h * 0.86);
    },
    { wrap: false },
  );
}

/** Truhe mit gewölbtem Deckel, Eisenbändern und Schloss. */
export function chest(o: { wood: Mat; iron: Mat; brass: Mat }, w = 0.95, d = 0.52) {
  o = { ...o, iron: as(o.iron, "metal"), brass: as(o.brass, "gold") };
  const g = group();
  const h = 0.42;
  RB(g, w, h, d, 0.012, o.wood, 0, 0.02, 0);
  const lid = G.custom(`chest-lid-${w}-${d}`, () => {
    const geo = new THREE.CylinderGeometry(d / 2, d / 2, w, 28, 1, false, 0, Math.PI);
    geo.rotateZ(Math.PI / 2);
    geo.rotateX(Math.PI / 2);
    geo.scale(1, 0.42, 1);
    return geo;
  });
  M(lid, o.wood, [0, h + 0.02, 0], undefined, g);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) {
    B(g, 0.05, h + 0.005, d + 0.01, o.iron, x, 0.02, 0);
    M(G.custom(`chest-band-${d}`, () => {
      const geo = new THREE.CylinderGeometry(d / 2 + 0.006, d / 2 + 0.006, 0.05, 28, 1, true, 0, Math.PI);
      geo.rotateZ(Math.PI / 2);
      geo.rotateX(Math.PI / 2);
      geo.scale(1, 0.42, 1);
      return geo;
    }), o.iron, [x, h + 0.02, 0], undefined, g);
  }
  B(g, 0.1, 0.12, 0.012, o.brass, 0, h - 0.1, d / 2 + 0.004);
  M(G.cyl(0.012, 0.012, 0.014, 12), mat("#1C120C"), [0, h - 0.045, d / 2 + 0.012], [Math.PI / 2, 0, 0], g);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) C(g, 0.03, 0.03, 0.02, o.iron, x, 0, z, 10);
  return g;
}

/** Gusseiserner Ofen mit Feuerfenster und Ofenrohr (Rohr bis `pipe` m hoch). */
export function stove(o: { iron: Mat; fire: Mat; brass: Mat }, pipe = 3.4) {
  o = { ...o, iron: as(o.iron, "metal"), brass: as(o.brass, "gold") };
  const g = group();
  for (const [x, z] of [
    [-0.2, -0.16],
    [0.2, -0.16],
    [-0.2, 0.16],
    [0.2, 0.16],
  ])
    M(G.cone(0.035, 0.14, 8), o.iron, [x, 0.07, z], [Math.PI, 0, 0], g);
  RB(g, 0.56, 0.12, 0.46, 0.02, o.iron, 0, 0.12, 0);
  RB(g, 0.5, 0.56, 0.4, 0.03, o.iron, 0, 0.24, 0);
  RB(g, 0.6, 0.05, 0.5, 0.02, o.iron, 0, 0.8, 0);
  M(G.cyl(0.2, 0.22, 0.14, 28), o.iron, [0, 0.92, 0], undefined, g);
  RB(g, 0.3, 0.26, 0.02, 0.01, o.brass, 0, 0.36, 0.2);
  // Feuerfenster mit Gitter
  M(G.plane(0.24, 0.2), o.fire, [0, 0.49, 0.212], undefined, g, { soft: true });
  for (let i = 0; i < 5; i++) B(g, 0.012, 0.2, 0.012, o.iron, -0.1 + i * 0.05, 0.39, 0.215);
  M(G.plane(0.4, 0.06), o.fire, [0, 0.2, 0.202], undefined, g, { soft: true });
  M(G.cyl(0.075, 0.075, pipe - 0.99, 18), o.iron, [0, 0.99 + (pipe - 0.99) / 2, -0.02], undefined, g);
  M(G.torus(0.08, 0.012, 6, 24), o.brass, [0, 1.3, -0.02], [Math.PI / 2, 0, 0], g);
  return g;
}

/** Büste auf einer Säule. */
export function bust(o: { stone: Mat }) {
  o = { ...o, stone: as(o.stone, "stone") };
  const g = group();
  M(
    G.lathe("bust-pedestal", [
      [0.0001, 0],
      [0.2, 0],
      [0.2, 0.06],
      [0.14, 0.1],
      [0.12, 0.95],
      [0.17, 1.0],
      [0.17, 1.05],
      [0.0001, 1.05],
    ], 28),
    o.stone,
    [0, 0, 0],
    undefined,
    g,
  );
  M(G.sph(0.14, 24, 16), o.stone, [0, 1.12, 0], undefined, g, { scale: [1.4, 0.6, 0.85] });
  M(G.cyl(0.05, 0.06, 0.1, 16), o.stone, [0, 1.22, 0], undefined, g);
  M(G.sph(0.1, 24, 18), o.stone, [0, 1.34, 0.005], undefined, g, { scale: [0.85, 1.1, 0.95] });
  M(G.sph(0.035, 12, 8), o.stone, [0, 1.33, 0.09], undefined, g, { scale: [0.6, 1, 0.8] });
  M(G.sph(0.1, 20, 14), o.stone, [0, 1.39, -0.02], undefined, g, { scale: [0.92, 0.7, 0.98] });
  return g;
}

/** Schachtel mit Ideenkarten; die oberste liegt verdeckt. */
export function cardBox(o: { wood: Mat; card: Mat; back: Mat }) {
  o = { ...o, card: as(o.card, "paper") };
  const g = group();
  B(g, 0.2, 0.05, 0.14, o.wood, -0.05, 0, 0);
  B(g, 0.18, 0.012, 0.12, mat("#efe3c9"), -0.05, 0.05, 0);
  const r = rng(3);
  for (let i = 0; i < 4; i++) {
    const c = B(g, 0.09, 0.002, 0.13, i === 3 ? o.back : o.card, 0.12 + i * 0.012, 0.002 + i * 0.002, 0);
    c.rotation.y = (r() - 0.5) * 0.5 + i * 0.12;
  }
  return g;
}

export function cardBackTexture() {
  return canvasTex(
    360,
    520,
    (g, w, h) => {
      g.fillStyle = "#1C120C";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#D9A445";
      g.lineWidth = 8;
      g.strokeRect(20, 20, w - 40, h - 40);
      g.fillStyle = "#F26A21";
      g.font = `700 220px ${SERIF}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("?", w / 2, h / 2 + 10);
    },
    { wrap: false },
  );
}

/** Schreibmaschine mit eingespanntem Blatt. */
export function typewriter(o: { body: Mat; keys: Mat; metal: Mat; paper: Mat }) {
  o = { ...o, paper: as(o.paper, "paper") };
  const g = group();
  RB(g, 0.42, 0.1, 0.3, 0.03, o.body, 0, 0, 0);
  RB(g, 0.38, 0.06, 0.12, 0.02, o.body, 0, 0.1, -0.07, [0.15, 0, 0]);
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 10 - row; k++) C(g, 0.011, 0.011, 0.012, o.keys, -0.14 + k * 0.03 + row * 0.015, 0.1 - row * 0.012, 0.11 - row * 0.035, 10);
  M(G.cyl(0.028, 0.028, 0.44, 16), o.metal, [0, 0.17, -0.11], [0, 0, Math.PI / 2], g);
  M(G.plane(0.2, 0.22), o.paper, [0, 0.27, -0.13], [-0.25, 0, 0], g, { noShadow: true });
  return g;
}

/** Kerze im Halter (Flamme leuchtet). */
export function candle(o: { holder: Mat; wax: Mat; flame: Mat }, h = 0.14) {
  o = { ...o, wax: as(o.wax, "ceramic") };
  const g = group();
  C(g, 0.05, 0.055, 0.012, o.holder, 0, 0, 0, 18);
  C(g, 0.012, 0.012, 0.03, o.holder, 0, 0.012, 0, 10);
  C(g, 0.02, 0.02, h, o.wax, 0, 0.042, 0, 14);
  M(G.sph(0.012, 10, 8), o.flame, [0, 0.042 + h + 0.016, 0], undefined, g, { soft: true, scale: [0.7, 1.6, 0.7] });
  return g;
}

/** Rabe aus dunklem Holz (Regaldekor). */
export function raven(o: { body: Mat; beak: Mat }) {
  const g = group();
  M(G.sph(0.06, 16, 12), o.body, [0, 0.08, 0], undefined, g, { scale: [0.8, 0.85, 1.3] });
  M(G.sph(0.04, 14, 10), o.body, [0, 0.15, 0.06], undefined, g);
  M(G.cone(0.014, 0.06, 8), o.beak, [0, 0.145, 0.115], [Math.PI / 2, 0, 0], g);
  M(G.cone(0.03, 0.09, 6), o.body, [0, 0.07, -0.1], [-Math.PI / 2 - 0.4, 0, 0], g, { scale: [1, 1, 0.4] });
  for (const s of [-1, 1]) rod(g, [s * 0.015, 0.03, 0], [s * 0.018, 0, 0.01], 0.004, o.beak);
  return g;
}

/** Rundfenster mit Maßwerk (Ringe, Speichen, Spitzbögen) in der Wandebene, Mitte im Ursprung. */
export function roundWindow(R: number, o: { frame: Mat; glass: Mat }) {
  const g = group();
  const bar = 0.045;
  M(G.torus(R, bar * 1.6, 10, 72), o.frame, [0, 0, 0], undefined, g);
  M(G.torus(R * 0.38, bar, 8, 48), o.frame, [0, 0, 0], undefined, g);
  M(G.torus(R * 0.14, bar * 0.9, 8, 32), o.frame, [0, 0, 0], undefined, g);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r0 = R * 0.38;
    rod(g, [Math.cos(a) * r0, Math.sin(a) * r0, 0], [Math.cos(a) * R, Math.sin(a) * R, 0], bar * 0.8, o.frame, 8);
  }
  // vier Spitzbögen (Fischblasen) zwischen den Ringen
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pts: V3[] = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const rad = R * (0.4 + 0.52 * t);
      const off = Math.sin(t * Math.PI) * 0.36;
      pts.push([Math.cos(a + off) * rad, Math.sin(a + off) * rad, 0]);
    }
    for (let k = 16; k >= 0; k--) {
      const t = k / 16;
      const rad = R * (0.4 + 0.52 * t);
      const off = -Math.sin(t * Math.PI) * 0.36;
      pts.push([Math.cos(a + off) * rad, Math.sin(a + off) * rad, 0]);
    }
    M(tube(`rose-lens-${R}-${i}`, pts, bar * 0.7, 64, true), o.frame, [0, 0, 0], undefined, g);
  }
  M(G.circle(R, 72), o.glass, [0, 0, -0.03], undefined, g, { soft: true, noPick: true });
  return g;
}

/** Gerahmte Bestsellerliste (Zeitungsausschnitt) mit freiem Platz 1. */
export function bestsellerTexture(t: (de: string, en: string) => string) {
  return canvasTex(
    700,
    900,
    (g, w, h) => {
      g.fillStyle = "#efe6d4";
      g.fillRect(0, 0, w, h);
      g.fillStyle = INK;
      g.font = `700 64px ${SERIF}`;
      g.textAlign = "center";
      g.fillText(t("BESTSELLER", "BESTSELLERS"), w / 2, 110);
      g.fillRect(60, 140, w - 120, 4);
      const rows = [t("1.  ________________", "1.  ________________"), "2.  ~~~~~~~~~~", "3.  ~~~~~~~~", "4.  ~~~~~~~~~~~", "5.  ~~~~~~~"];
      g.textAlign = "left";
      rows.forEach((row, i) => {
        g.font = i === 0 ? `700 48px ${SERIF}` : `400 40px ${SERIF}`;
        g.fillStyle = i === 0 ? "#B4471C" : "rgba(28,18,12,0.7)";
        g.fillText(row, 70, 240 + i * 120);
      });
      g.font = `500 44px ${HAND}`;
      g.fillStyle = "#B4471C";
      g.fillText(t("← dein Titel?", "← your title?"), 300, 300);
    },
    { wrap: false },
  );
}

export { glow };
