import * as THREE from "three";
import { B, C, G, M, RB, group, mat, glow, rod, tube, type V3 } from "./kit";
import { rng } from "./textures";

/**
 * Draußen vor dem Fenster (echt in 3D, weil nah genug für Parallaxe): Bäume mit Stamm, Ästen und
 * geballter Krone, Fahrräder, Laternen, Hochbeete, Lichterketten, Bänke, ein Kaffee-Fahrrad.
 * Alles, was flach auf Boden oder Fassade liegt, steckt im gebackenen Panorama.
 */
type Mat = THREE.Material;

/**
 * Laubbaum: konischer Stamm, drei bis fünf Hauptäste, Krone aus vielen gegeneinander versetzten
 * Ballen (zwei Grüntöne). Höhe h, Ursprung am Stammfuß.
 */
export function tree(h: number, o: { bark: Mat; leaf: Mat; leaf2: Mat }, seed = 1) {
  const g = group();
  const r = rng(seed);
  const trunkH = h * 0.42;
  const rb = 0.06 + h * 0.018;
  M(G.cyl(rb * 0.7, rb, trunkH, 10), o.bark, [0, trunkH / 2, 0], undefined, g);
  const crownY = h * 0.62;
  const crownR = h * 0.3;
  const n = 3 + Math.floor(r() * 3);
  const tips: V3[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + r() * 0.6;
    const tip: V3 = [Math.cos(a) * crownR * (0.5 + r() * 0.3), crownY + (r() - 0.3) * crownR * 0.7, Math.sin(a) * crownR * (0.5 + r() * 0.3)];
    rod(g, [0, trunkH * 0.92, 0], tip, rb * 0.42, o.bark, 6);
    tips.push(tip);
  }
  // Krone: Ballen um die Astenden und die Mitte, nach außen kleiner
  const blobs: [V3, number][] = [[[0, crownY + crownR * 0.25, 0], crownR * 0.72]];
  for (const t of tips) {
    blobs.push([t, crownR * (0.48 + r() * 0.16)]);
    blobs.push([[t[0] * 1.25 + (r() - 0.5) * 0.5, t[1] + crownR * 0.35, t[2] * 1.25 + (r() - 0.5) * 0.5], crownR * (0.36 + r() * 0.12)]);
  }
  for (let k = 0; k < 4; k++) {
    const a = r() * Math.PI * 2;
    blobs.push([[Math.cos(a) * crownR * 0.4, crownY + crownR * (0.55 + r() * 0.3), Math.sin(a) * crownR * 0.4], crownR * (0.34 + r() * 0.14)]);
  }
  blobs.forEach(([p, s], k) => {
    M(G.custom("leafBlob", () => new THREE.IcosahedronGeometry(1, 2)), k % 3 === 1 ? o.leaf2 : o.leaf, p, [r() * 3, r() * 3, 0], g, { scale: [s, s * (0.78 + r() * 0.2), s] });
  });
  return g;
}

/** Laterne (Mast mit Leuchtkopf); Leuchtfläche weich, nachts hell. */
export function streetLamp(o: { pole: Mat; head: Mat; bulb: Mat }, h = 4.6) {
  const g = group();
  C(g, 0.08, 0.1, 0.5, o.pole, 0, 0, 0, 12);
  C(g, 0.045, 0.06, h - 0.5, o.pole, 0, 0.5, 0, 12);
  rod(g, [0, h, 0], [0.55, h + 0.15, 0], 0.03, o.pole, 8);
  M(G.cone(0.24, 0.2, 16), o.head, [0.62, h + 0.08, 0], undefined, g);
  M(G.circle(0.2, 16), o.bulb, [0.62, h - 0.03, 0], [Math.PI / 2, 0, 0], g, { soft: true, noShadow: true });
  return g;
}

/** Fahrrad; Fahrtrichtung +x, steht auf y = 0. */
export function bicycle(o: { frame: Mat; tyre: Mat; seat: Mat }, lean = 0) {
  const g = group();
  const inner = group(g);
  inner.rotation.x = lean;
  const R = 0.34;
  for (const x of [-0.52, 0.52]) {
    M(G.torus(R, 0.018, 6, 32), o.tyre, [x, R, 0], undefined, inner);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI;
      rod(inner, [x - Math.cos(a) * R * 0.95, R - Math.sin(a) * R * 0.95, 0], [x + Math.cos(a) * R * 0.95, R + Math.sin(a) * R * 0.95, 0], 0.0025, o.frame, 3);
    }
  }
  const bb: V3 = [-0.02, 0.3, 0];
  const seatT: V3 = [-0.18, 0.86, 0];
  const head: V3 = [0.36, 0.86, 0];
  for (const [a, b] of [
    [[-0.52, R, 0], bb],
    [[-0.52, R, 0], seatT],
    [bb, seatT],
    [bb, head],
    [seatT, head],
    [head, [0.52, R, 0]],
  ] as [V3, V3][])
    rod(inner, a, b, 0.016, o.frame, 6);
  rod(inner, head, [0.33, 1.02, 0], 0.014, o.frame, 6);
  rod(inner, [0.33, 1.02, -0.24], [0.33, 1.02, 0.24], 0.012, o.frame, 6);
  rod(inner, seatT, [-0.2, 0.94, 0], 0.012, o.frame, 6);
  RB(inner, 0.24, 0.05, 0.1, 0.02, o.seat, -0.21, 0.94, 0);
  return g;
}

/** Fahrradbügel (Anlehnbügel). */
export function bikeStand(o: { steel: Mat }) {
  const g = group();
  const pts: V3[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = (k / 16) * Math.PI;
    pts.push([Math.cos(a) * 0.35, k === 0 || k === 16 ? 0 : 0.55 + Math.sin(a) * 0.3, 0]);
  }
  pts[0] = [0.35, 0, 0];
  pts[16] = [-0.35, 0, 0];
  M(tube(`bikestand`, pts, 0.025, 40), o.steel, [0, 0, 0], undefined, g);
  return g;
}

/** Hochbeet aus Paletten-Latten mit Pflanzen. */
export function raisedBed(w: number, o: { wood: Mat; soil: Mat; leaf: Mat; leaf2: Mat; flower: Mat }, seed = 3) {
  const g = group();
  const d = 0.9;
  const h = 0.62;
  for (let k = 0; k < 4; k++) {
    const y = k * (h / 4);
    for (const s of [-1, 1]) {
      B(g, w, h / 4 - 0.01, 0.03, o.wood, 0, y, s * (d / 2 - 0.015));
      B(g, 0.03, h / 4 - 0.01, d, o.wood, s * (w / 2 - 0.015), y, 0);
    }
  }
  B(g, w - 0.06, 0.02, d - 0.06, o.soil, 0, h - 0.06, 0);
  const r = rng(seed);
  for (let k = 0; k < Math.round(w * 6); k++) {
    const x = (r() - 0.5) * (w - 0.2);
    const z = (r() - 0.5) * (d - 0.2);
    const s = 0.1 + r() * 0.16;
    M(G.custom("bushBlob", () => new THREE.IcosahedronGeometry(1, 1)), r() < 0.5 ? o.leaf : o.leaf2, [x, h - 0.04 + s * 0.6, z], [r() * 3, r() * 3, 0], g, { scale: [s, s * (0.8 + r() * 0.8), s] });
    if (r() < 0.3) M(G.sph(0.03, 8, 6), o.flower, [x + 0.05, h + s * 1.2, z], undefined, g);
  }
  return g;
}

/** Lichterkette zwischen zwei Punkten (Durchhang), Birnen weich leuchtend. */
export function stringLights(a: V3, b: V3, o: { cable: Mat; bulb: Mat }, sag = 0.8, n = 18) {
  const g = group();
  const pts: V3[] = [];
  for (let k = 0; k <= 24; k++) {
    const t = k / 24;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]);
  }
  const key = `sl${a.map((v) => v.toFixed(1)).join()}${b.map((v) => v.toFixed(1)).join()}${sag}`;
  M(tube(key, pts, 0.008, 48), o.cable, [0, 0, 0], undefined, g, { noShadow: true });
  for (let k = 1; k < n; k++) {
    const t = k / n;
    const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag - 0.08, a[2] + (b[2] - a[2]) * t];
    M(G.sph(0.045, 10, 8), o.bulb, p, undefined, g, { soft: true, noShadow: true });
  }
  return g;
}

/** Rundbank um einen Baumstamm. */
export function treeBench(o: { wood: Mat; steel: Mat }, R = 1.0) {
  const g = group();
  const n = 8;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const seg = group(g, [0, 0, 0], a);
    B(seg, 0.8, 0.05, 0.42, o.wood, 0, 0.42, R);
    B(seg, 0.05, 0.42, 0.05, o.steel, 0, 0, R + 0.12);
  }
  return g;
}

/** Biertischgarnitur (Tisch + zwei Bänke). */
export function beerTableSet(o: { wood: Mat; steel: Mat }) {
  const g = group();
  B(g, 2.2, 0.03, 0.5, o.wood, 0, 0.74, 0);
  for (const x of [-0.9, 0.9]) {
    rod(g, [x, 0, -0.22], [x, 0.74, 0.0], 0.015, o.steel, 6);
    rod(g, [x, 0, 0.22], [x, 0.74, 0.0], 0.015, o.steel, 6);
  }
  for (const s of [-1, 1]) {
    B(g, 2.2, 0.03, 0.25, o.wood, 0, 0.46, s * 0.62);
    for (const x of [-0.9, 0.9]) {
      rod(g, [x, 0, s * 0.62 - 0.1], [x, 0.46, s * 0.62], 0.012, o.steel, 6);
      rod(g, [x, 0, s * 0.62 + 0.1], [x, 0.46, s * 0.62], 0.012, o.steel, 6);
    }
  }
  return g;
}

/** Kaffee-Fahrrad (Dreirad mit Theke, Schirm). Fahrtrichtung +x. */
export function coffeeBike(o: { body: Mat; frame: Mat; tyre: Mat; top: Mat; canopy: Mat; machine: Mat }) {
  const g = group();
  for (const z of [-0.45, 0.45]) M(G.torus(0.3, 0.025, 6, 28), o.tyre, [0.55, 0.3, z], undefined, g);
  M(G.torus(0.3, 0.025, 6, 28), o.tyre, [-0.9, 0.3, 0], undefined, g);
  RB(g, 1.0, 0.75, 0.95, 0.04, o.body, 0.45, 0.3, 0);
  B(g, 1.1, 0.04, 1.0, o.top, 0.45, 1.05, 0);
  B(g, 0.32, 0.36, 0.3, o.machine, 0.35, 1.09, -0.2);
  rod(g, [-0.9, 0.3, 0], [-0.3, 0.6, 0], 0.025, o.frame, 6);
  rod(g, [-0.3, 0.6, 0], [-0.35, 1.0, 0], 0.025, o.frame, 6);
  RB(g, 0.24, 0.05, 0.1, 0.02, o.frame, -0.38, 1.0, 0);
  rod(g, [0.45, 1.09, 0.3], [0.45, 2.2, 0.3], 0.02, o.frame, 6);
  M(G.cone(1.0, 0.35, 16), o.canopy, [0.45, 2.3, 0.3], undefined, g);
  return g;
}

/** Leuchte über einer Tür/Rampe (Fabrikleuchte an der Wand). */
export function wallLantern(o: { body: Mat; bulb: Mat }) {
  const g = group();
  rod(g, [0, 0, 0], [0, 0, 0.35], 0.015, o.body, 6);
  M(G.cone(0.16, 0.12, 16, ), o.body, [0, -0.03, 0.4], undefined, g);
  M(G.circle(0.13, 16), o.bulb, [0, -0.09, 0.4], [Math.PI / 2, 0, 0], g, { soft: true, noShadow: true });
  return g;
}

export const OUTDOOR_COLORS = {
  bark: "#5e4a3c",
  leaf: "#6f8f55",
  leaf2: "#5b7a47",
};

/** gemeinsame Materialien für draußen (eine Bank) */
export function outdoorMats() {
  return {
    bark: mat(OUTDOOR_COLORS.bark),
    leaf: mat(OUTDOOR_COLORS.leaf),
    leaf2: mat(OUTDOOR_COLORS.leaf2),
    steel: mat("#3b3f40"),
    tyre: mat("#1f1d1c"),
    bulb: glow("#ffe2b0", { hdr: 1.3 }),
    cable: mat("#2b2725"),
  };
}

/** Auto (Kombi/Kleinwagen); Fahrtrichtung +x, Länge ~4,3 m. */
export function car(o: { paint: Mat; glass: Mat; tyre: Mat; trim: Mat; light: Mat }, len = 4.3) {
  const g = group();
  const w = 1.78;
  RB(g, len, 0.5, w, 0.16, o.paint, 0, 0.3, 0);
  // Kabine: schmaler, oben gerundet; Scheiben seitlich bündig, vorn und hinten geneigt
  const cab = group(g, [-0.12, 0.78, 0]);
  const cl = len * 0.5;
  RB(cab, cl, 0.56, w - 0.16, 0.16, o.paint, 0, 0, 0);
  B(cab, cl - 0.34, 0.32, w - 0.13, o.glass, 0, 0.14, 0);
  B(cab, 0.05, 0.34, w - 0.12, o.paint, len * 0.03, 0.13, 0);
  for (const s of [-1, 1]) {
    const ws = group(cab, [s * (cl / 2 - 0.08), 0.3, 0]);
    ws.rotation.z = s * -0.55;
    B(ws, 0.02, 0.36, w - 0.3, o.glass, s * 0.02, -0.18, 0);
  }
  for (const x of [-len * 0.34, len * 0.32])
    for (const z of [-w / 2 + 0.06, w / 2 - 0.06]) {
      const t = M(G.cyl(0.32, 0.32, 0.22, 20), o.tyre, [x, 0.32, z], [Math.PI / 2, 0, 0], g);
      void t;
      M(G.cyl(0.18, 0.18, 0.23, 16), o.trim, [x, 0.32, z], [Math.PI / 2, 0, 0], g);
    }
  for (const z of [-0.6, 0.6]) {
    B(g, 0.04, 0.12, 0.3, o.light, len / 2 - 0.01, 0.58, z);
    B(g, 0.04, 0.1, 0.3, mat("#b8372d"), -len / 2 + 0.01, 0.6, z);
  }
  B(g, 0.08, 0.14, w - 0.2, o.trim, len / 2 - 0.02, 0.32, 0);
  B(g, 0.08, 0.14, w - 0.2, o.trim, -len / 2 + 0.02, 0.32, 0);
  return g;
}

/** Straßenbahn (Niederflur, drei Module); Fahrtrichtung +x, Länge len. */
export function tram(len: number, o: { body: Mat; band: Mat; glass: Mat; roof: Mat; dark: Mat }) {
  const g = group();
  const w = 2.4;
  const mods = 3;
  const ml = len / mods;
  for (let i = 0; i < mods; i++) {
    const x = -len / 2 + ml * (i + 0.5);
    RB(g, ml - 0.25, 3.0, w, 0.18, o.body, x, 0.3, 0);
    B(g, ml - 0.6, 1.25, w + 0.02, o.glass, x, 1.35, 0);
    for (let k = 1; k < 4; k++) B(g, 0.08, 1.25, w + 0.04, o.body, x - (ml - 0.6) / 2 + (k * (ml - 0.6)) / 4, 1.35, 0);
    B(g, ml - 0.25, 0.22, w + 0.03, o.band, x, 0.85, 0);
    B(g, ml * 0.5, 0.35, w * 0.6, o.roof, x, 3.3, 0);
    // Türen
    for (const s of [-1, 1]) B(g, 1.3, 2.3, 0.02, o.dark, x + s * ml * 0.22, 0.4, w / 2 + 0.01);
  }
  for (let i = 1; i < mods; i++) B(g, 0.4, 2.7, w - 0.3, o.dark, -len / 2 + ml * i, 0.4, 0);
  // Stromabnehmer
  rod(g, [0, 3.65, 0], [0.8, 4.6, 0], 0.03, o.dark, 6);
  rod(g, [0.8, 4.6, 0], [0.2, 5.4, 0], 0.03, o.dark, 6);
  B(g, 0.2, 0.05, 1.6, o.dark, 0.2, 5.4, 0);
  // Fronten
  for (const s of [-1, 1]) B(g, 0.05, 1.4, w - 0.3, o.glass, s * (len / 2 - 0.05), 1.3, 0);
  return g;
}

/** Fahrleitungsmast mit Querseil über zwei Gleise. */
export function catenaryPole(span: number, o: { pole: Mat; wire: Mat }, h = 7.2) {
  const g = group();
  C(g, 0.11, 0.14, h, o.pole, 0, 0, 0, 12);
  rod(g, [0, h - 0.6, 0], [span / 2, h - 0.9, 0], 0.015, o.wire, 4);
  rod(g, [0, h - 0.6, 0], [-span / 2, h - 0.9, 0], 0.015, o.wire, 4);
  rod(g, [0, h - 0.1, 0], [span / 2, h - 0.9, 0], 0.01, o.wire, 4);
  rod(g, [0, h - 0.1, 0], [-span / 2, h - 0.9, 0], 0.01, o.wire, 4);
  return g;
}

/** Passant (stilisiert): Beine, Rumpf, Arme, Kopf; schaut nach +x. */
export function person(o: { coat: Mat; trousers: Mat; skin: Mat; hair: Mat; bag?: Mat }, step = 0.2, h = 1.74) {
  const g = group();
  const s = h / 1.74;
  rod(g, [0.0, 0.0, -0.1 * s], [step * 0.5 * s, 0.86 * s, -0.09 * s], 0.065 * s, o.trousers, 8);
  rod(g, [-step * 0.6 * s, 0.0, 0.1 * s], [0.0, 0.86 * s, 0.09 * s], 0.065 * s, o.trousers, 8);
  RB(g, 0.3 * s, 0.62 * s, 0.44 * s, 0.1 * s, o.coat, 0, 0.84 * s, 0);
  for (const z of [-0.26, 0.26]) rod(g, [0, 1.38 * s, z * s], [(z > 0 ? -step : step) * 0.6 * s, 0.85 * s, z * 1.08 * s], 0.05 * s, o.coat, 8);
  M(G.sph(0.115 * s, 16, 12), o.skin, [0, 1.6 * s, 0], undefined, g);
  M(G.sph(0.12 * s, 16, 10, ), o.hair, [-0.02 * s, 1.64 * s, 0], undefined, g, { scale: [1, 0.75, 1] });
  if (o.bag) B(g, 0.12 * s, 0.32 * s, 0.34 * s, o.bag, -0.05 * s, 0.78 * s, 0.3 * s);
  return g;
}
