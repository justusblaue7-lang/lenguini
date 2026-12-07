import * as THREE from "three";
import { as, B, C, G, M, RB, group, mat, glow, rod, tube, slab, stadiumShape, type V3 } from "./kit";
import { rng } from "./textures";

/**
 * Möbel. Jede Funktion liefert eine Gruppe mit Ursprung auf dem Boden in der Mitte, Vorderseite
 * nach +z (wer sitzt, blickt nach +z). Maße in Metern, angelehnt an echte Möbel.
 */
type Mat = THREE.Material;

const corners = (x: number, z: number): [number, number][] => [
  [-x, -z],
  [x, -z],
  [-x, z],
  [x, z],
];

// ---------------------------------------------------------------------------
// Sitzen
// ---------------------------------------------------------------------------

export function officeChair(o: { seat: Mat; frame: Mat }) {
  o = { ...o, seat: as(o.seat, "linen") };
  const g = group();
  RB(g, 0.5, 0.09, 0.48, 0.035, o.seat, 0, 0.44, 0.02);
  RB(g, 0.47, 0.56, 0.07, 0.035, o.seat, 0, 0.55, -0.24, [-0.1, 0, 0]);
  for (const s of [-1, 1]) {
    B(g, 0.03, 0.2, 0.04, o.frame, s * 0.27, 0.47, 0);
    RB(g, 0.055, 0.035, 0.28, 0.012, o.frame, s * 0.27, 0.67, 0);
  }
  C(g, 0.026, 0.026, 0.3, o.frame, 0, 0.1, 0, 12);
  C(g, 0.06, 0.05, 0.05, o.frame, 0, 0.39, 0, 16);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    M(G.box(0.035, 0.028, 0.3), o.frame, [Math.sin(a) * 0.15, 0.085, Math.cos(a) * 0.15], [0, a, 0], g);
    M(G.sph(0.026, 10, 8), o.frame, [Math.sin(a) * 0.29, 0.03, Math.cos(a) * 0.29], undefined, g);
  }
  return g;
}

export function chair(o: { frame: Mat; seat?: Mat }) {
  o = { ...o, seat: o.seat && as(o.seat, "velvet") };
  const g = group();
  const seat = o.seat ?? o.frame;
  for (const [x, z] of corners(0.19, 0.18)) C(g, 0.016, 0.013, 0.45, o.frame, x, 0, z, 10);
  RB(g, 0.45, 0.045, 0.43, 0.014, seat, 0, 0.45, 0);
  for (const x of [-0.19, 0.19]) M(G.cyl(0.014, 0.016, 0.42, 10), o.frame, [x, 0.68, -0.2], [-0.1, 0, 0], g);
  RB(g, 0.44, 0.15, 0.03, 0.012, o.frame, 0, 0.72, -0.225, [-0.1, 0, 0]);
  return g;
}

/** Vergoldeter Salonstuhl mit ovalem Medaillon. */
export function giltChair(o: { gold: Mat; fabric: Mat }) {
  o = { ...o, gold: as(o.gold, "gold"), fabric: as(o.fabric, "velvet") };
  const g = group();
  for (const [x, z] of corners(0.2, 0.19)) C(g, 0.022, 0.013, 0.42, o.gold, x, 0, z, 12);
  B(g, 0.5, 0.07, 0.47, o.gold, 0, 0.38, 0);
  RB(g, 0.48, 0.09, 0.45, 0.04, o.fabric, 0, 0.44, 0.005);
  const back = group(g, [0, 0.84, -0.215]);
  M(G.torus(0.17, 0.02, 8, 40), o.gold, [0, 0, 0], undefined, back, { scale: [1, 1.3, 1.2] });
  M(G.circle(0.168, 40), o.fabric, [0, 0, 0.006], undefined, back, { scale: [1, 1.3, 1] });
  M(G.circle(0.168, 40), o.fabric, [0, 0, -0.006], [0, Math.PI, 0], back, { scale: [1, 1.3, 1] });
  for (const x of [-0.16, 0.16]) M(G.cyl(0.016, 0.018, 0.2, 10), o.gold, [x, 0.6, -0.215], undefined, g);
  M(G.sph(0.03, 12, 8), o.gold, [0, 1.07, -0.215], undefined, g);
  return g;
}

export function barStool(o: { shell: Mat; frame: Mat; h?: number }) {
  const g = group();
  const h = o.h ?? 0.66;
  for (const [x, z] of corners(0.17, 0.17)) rod(g, [x, 0, z], [x * 0.55, h, z * 0.55], 0.012, o.frame);
  M(G.torus(0.14, 0.01, 6, 36), o.frame, [0, h * 0.42, 0], [Math.PI / 2, 0, 0], g);
  M(
    G.lathe("stoolshell", [
      [0, 0],
      [0.17, 0.012],
      [0.205, 0.055],
      [0.215, 0.1],
      [0.205, 0.102],
      [0.19, 0.06],
      [0.16, 0.03],
      [0, 0.024],
    ], 36),
    o.shell,
    [0, h, 0],
    undefined,
    g,
  );
  return g;
}

/** Chesterfield-Sessel wie in der Eventhallen-Skizze. */
export function clubChair(o: { fabric: Mat; legs: Mat; buttons?: Mat }) {
  o = { ...o, fabric: as(o.fabric, "leather"), buttons: o.buttons && as(o.buttons, "leather") };
  const g = group();
  const W = 0.92;
  const D = 0.88;
  for (const [x, z] of corners(W / 2 - 0.09, D / 2 - 0.09)) C(g, 0.026, 0.018, 0.1, o.legs, x, 0, z, 10);
  RB(g, W, 0.36, D, 0.06, o.fabric, 0, 0.1, 0);
  RB(g, W - 0.34, 0.14, D - 0.24, 0.05, o.fabric, 0, 0.44, 0.09);
  for (const s of [-1, 1]) {
    RB(g, 0.17, 0.3, D, 0.06, o.fabric, s * (W / 2 - 0.085), 0.42, 0);
    M(G.cyl(0.1, 0.1, D, 22), o.fabric, [s * (W / 2 - 0.07), 0.73, 0], [Math.PI / 2, 0, 0], g);
  }
  RB(g, W, 0.52, 0.2, 0.07, o.fabric, 0, 0.42, -D / 2 + 0.1);
  M(G.cyl(0.11, 0.11, W, 22), o.fabric, [0, 0.93, -D / 2 + 0.12], [0, 0, Math.PI / 2], g);
  if (o.buttons) {
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 5; col++) {
        const x = -0.26 + col * 0.13 + (row % 2 ? 0.065 : 0);
        if (Math.abs(x) > 0.3) continue;
        M(G.sph(0.012, 8, 6), o.buttons, [x, 0.66 + row * 0.12, -D / 2 + 0.201], undefined, g, { noShadow: true });
      }
  }
  return g;
}

/** Moderner Loungesessel (Atrium-Skizze). */
export function loungeChair(o: { fabric: Mat; legs: Mat }) {
  o = { ...o, fabric: as(o.fabric, "teddy") };
  const g = group();
  for (const [x, z] of corners(0.3, 0.3)) C(g, 0.018, 0.014, 0.12, o.legs, x, 0, z, 10);
  RB(g, 0.8, 0.22, 0.82, 0.08, o.fabric, 0, 0.12, 0);
  RB(g, 0.58, 0.12, 0.64, 0.05, o.fabric, 0, 0.33, 0.07);
  for (const s of [-1, 1]) RB(g, 0.12, 0.3, 0.8, 0.055, o.fabric, s * 0.34, 0.3, 0);
  RB(g, 0.8, 0.44, 0.16, 0.07, o.fabric, 0, 0.3, -0.33, [-0.12, 0, 0]);
  return g;
}

export function sofa(w: number, o: { fabric: Mat; legs: Mat; cushion?: Mat; d?: number; pillows?: Mat[] }) {
  o = { ...o, fabric: as(o.fabric, "linen"), cushion: o.cushion && as(o.cushion, "linen") };
  const g = group();
  const D = o.d ?? 0.95;
  const arm = 0.18;
  const cushion = o.cushion ?? o.fabric;
  for (const [x, z] of corners(w / 2 - 0.08, D / 2 - 0.08)) C(g, 0.022, 0.016, 0.1, o.legs, x, 0, z, 10);
  RB(g, w, 0.28, D, 0.05, o.fabric, 0, 0.1, 0);
  const n = Math.max(2, Math.round((w - 2 * arm) / 0.78));
  const cw = (w - 2 * arm) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + arm + cw * (i + 0.5);
    RB(g, cw - 0.015, 0.16, D - 0.27, 0.06, cushion, x, 0.38, 0.1);
    RB(g, cw - 0.03, 0.42, 0.2, 0.08, cushion, x, 0.45, -D / 2 + 0.22, [-0.16, 0, 0]);
  }
  RB(g, w, 0.46, 0.16, 0.05, o.fabric, 0, 0.36, -D / 2 + 0.08);
  for (const s of [-1, 1]) RB(g, arm, 0.36, D, 0.06, o.fabric, s * (w / 2 - arm / 2), 0.36, 0);
  (o.pillows ?? []).forEach((pm, i) => {
    const s = i % 2 ? 1 : -1;
    RB(g, 0.42, 0.42, 0.13, 0.06, pm, s * (w / 2 - arm - 0.3), 0.5, -D / 2 + 0.36, [-0.25, s * 0.25, s * 0.06]);
  });
  return g;
}

/** Chesterfield-Sofa (Salon, Writers' Room). */
export function chesterSofa(w: number, o: { fabric: Mat; legs: Mat; buttons?: Mat }) {
  o = { ...o, fabric: as(o.fabric, "leather"), buttons: o.buttons && as(o.buttons, "leather") };
  const g = group();
  const D = 0.9;
  for (const [x, z] of corners(w / 2 - 0.1, D / 2 - 0.1)) C(g, 0.026, 0.018, 0.1, o.legs, x, 0, z, 10);
  RB(g, w, 0.34, D, 0.06, o.fabric, 0, 0.1, 0);
  const n = Math.max(2, Math.round((w - 0.4) / 0.7));
  const cw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) RB(g, cw - 0.01, 0.13, D - 0.26, 0.05, o.fabric, -w / 2 + 0.2 + cw * (i + 0.5), 0.43, 0.08);
  for (const s of [-1, 1]) {
    RB(g, 0.2, 0.3, D, 0.06, o.fabric, s * (w / 2 - 0.1), 0.42, 0);
    M(G.cyl(0.11, 0.11, D, 22), o.fabric, [s * (w / 2 - 0.08), 0.73, 0], [Math.PI / 2, 0, 0], g);
  }
  RB(g, w, 0.5, 0.2, 0.07, o.fabric, 0, 0.42, -D / 2 + 0.1);
  M(G.cyl(0.11, 0.11, w, 24), o.fabric, [0, 0.92, -D / 2 + 0.12], [0, 0, Math.PI / 2], g);
  if (o.buttons) {
    for (let row = 0; row < 2; row++)
      for (let x = -w / 2 + 0.32 + (row % 2 ? 0.07 : 0); x < w / 2 - 0.3; x += 0.14)
        M(G.sph(0.012, 8, 6), o.buttons, [x, 0.64 + row * 0.12, -D / 2 + 0.201], undefined, g, { noShadow: true });
  }
  return g;
}

export function directorChair(o: { wood: Mat; canvas: Mat }) {
  o = { ...o, canvas: as(o.canvas, "linen") };
  const g = group();
  for (const s of [-1, 1]) {
    rod(g, [s * 0.26, 0, -0.22], [s * 0.26, 0.62, 0.2], 0.016, o.wood);
    rod(g, [s * 0.26, 0, 0.2], [s * 0.26, 0.62, -0.22], 0.016, o.wood);
    B(g, 0.035, 0.03, 0.5, o.wood, s * 0.26, 0.64, -0.01);
    B(g, 0.03, 0.62, 0.03, o.wood, s * 0.26, 0.62, -0.235);
  }
  B(g, 0.5, 0.012, 0.4, o.canvas, 0, 0.6, -0.01);
  B(g, 0.52, 0.2, 0.012, o.canvas, 0, 0.98, -0.24);
  B(g, 0.52, 0.02, 0.02, o.wood, 0, 0.18, -0.21);
  B(g, 0.52, 0.02, 0.02, o.wood, 0, 0.18, 0.19);
  return g;
}

// ---------------------------------------------------------------------------
// Tische
// ---------------------------------------------------------------------------

export function table(w: number, d: number, h: number, o: { top: Mat; legs: Mat; style?: "four" | "trestle" | "panel" | "steel"; thick?: number }) {
  const g = group();
  const t = o.thick ?? 0.045;
  RB(g, w, t, d, Math.min(0.012, t / 2 - 0.001), o.top, 0, h - t, 0);
  const style = o.style ?? "four";
  if (style === "four") for (const [x, z] of corners(w / 2 - 0.08, d / 2 - 0.08)) B(g, 0.05, h - t, 0.05, o.legs, x, 0, z);
  if (style === "steel") {
    for (const [x, z] of corners(w / 2 - 0.06, d / 2 - 0.06)) B(g, 0.04, h - t, 0.04, o.legs, x, 0, z);
    for (const s of [-1, 1]) B(g, w - 0.14, 0.05, 0.03, o.legs, 0, h - t - 0.05, s * (d / 2 - 0.06));
  }
  if (style === "trestle") {
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.25);
      rod(g, [x, 0, -d / 2 + 0.1], [x, h - t, 0], 0.025, o.legs);
      rod(g, [x, 0, d / 2 - 0.1], [x, h - t, 0], 0.025, o.legs);
      B(g, 0.05, 0.05, d - 0.15, o.legs, x, h - t - 0.05, 0);
    }
    B(g, w - 0.5, 0.04, 0.04, o.legs, 0, 0.3, 0);
  }
  if (style === "panel") for (const s of [-1, 1]) B(g, 0.06, h - t, d - 0.12, o.legs, s * (w / 2 - 0.12), 0, 0);
  return g;
}

/** Ovaler Konferenztisch mit Aussparung in der Mitte (Vorlage: Konferenzraum). */
export function conferenceTable(w: number, d: number, o: { top: Mat; rim: Mat; base: Mat; inner: Mat }) {
  const g = group();
  const h = 0.75;
  M(slab(`conf${w}x${d}`, stadiumShape(w, d, [w * 0.62, d * 0.34]), 0.055, 0.008), o.top, [0, h - 0.055, 0], undefined, g);
  M(slab(`confrim${w}x${d}`, stadiumShape(w - 0.06, d - 0.06, [w * 0.62 + 0.06, d * 0.34 + 0.06]), 0.04), o.rim, [0, h - 0.095, 0], undefined, g);
  B(g, w * 0.62 - 0.02, 0.012, d * 0.34 - 0.02, o.inner, 0, h - 0.09, 0);
  for (const s of [-1, 1]) {
    RB(g, 0.5, h - 0.1, d * 0.5, 0.02, o.base, s * w * 0.3, 0, 0);
    B(g, 0.7, 0.03, d * 0.58, o.base, s * w * 0.3, 0, 0);
  }
  B(g, w * 0.6, 0.35, 0.08, o.base, 0, 0.25, 0);
  return g;
}

/** Runder Tisch mit bodenlanger Decke, Falten unten. */
export function clothTable(r: number, o: { cloth: Mat }) {
  o = { ...o, cloth: as(o.cloth, "linen") };
  const g = group();
  const h = 0.76;
  const geo = G.custom(`cloth${r}`, () => {
    const gg = new THREE.CylinderGeometry(r, r * 1.06, h, 128, 8, true);
    const p = gg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const a = Math.atan2(z, x);
      const t = Math.max(0, (h / 2 - y) / h);
      const k = 1 + Math.sin(a * 22) * 0.022 * t * t + Math.sin(a * 9 + 1) * 0.012 * t;
      p.setXYZ(i, x * k, y, z * k);
    }
    gg.computeVertexNormals();
    return gg;
  });
  M(geo, o.cloth, [0, h / 2, 0], undefined, g);
  M(G.circle(r, 96), o.cloth, [0, h + 0.002, 0], [-Math.PI / 2, 0, 0], g);
  M(G.torus(r, 0.012, 6, 96), o.cloth, [0, h - 0.004, 0], [Math.PI / 2, 0, 0], g);
  return g;
}

export function roundTable(r: number, h: number, o: { top: Mat; base: Mat; thick?: number }) {
  const g = group();
  const t = o.thick ?? 0.05;
  C(g, r, r, t, o.top, 0, h - t, 0, 64);
  C(g, 0.05, 0.07, h - t, o.base, 0, 0, 0, 20);
  C(g, r * 0.45, r * 0.5, 0.04, o.base, 0, 0, 0, 40);
  return g;
}

/** Couchtisch: rund mit dicker Kante oder als Trommel. */
export function coffeeTable(r: number, h: number, o: { top: Mat; base: Mat; drum?: boolean }) {
  const g = group();
  if (o.drum) {
    C(g, r * 0.92, r * 0.86, h - 0.04, o.base, 0, 0, 0, 48);
    C(g, r, r, 0.04, o.top, 0, h - 0.04, 0, 64);
  } else {
    C(g, r, r, 0.06, o.top, 0, h - 0.06, 0, 64);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      rod(g, [Math.cos(a) * r * 0.55, 0, Math.sin(a) * r * 0.55], [Math.cos(a) * r * 0.4, h - 0.06, Math.sin(a) * r * 0.4], 0.018, o.base);
    }
  }
  return g;
}

export function desk(w: number, d: number, o: { top: Mat; legs: Mat; drawers?: Mat }) {
  const g = group();
  RB(g, w, 0.035, d, 0.01, o.top, 0, 0.72, 0);
  for (const s of [-1, 1]) {
    B(g, 0.04, 0.72, 0.04, o.legs, s * (w / 2 - 0.05), 0, d / 2 - 0.06);
    B(g, 0.04, 0.72, 0.04, o.legs, s * (w / 2 - 0.05), 0, -d / 2 + 0.06);
    B(g, 0.04, 0.04, d - 0.1, o.legs, s * (w / 2 - 0.05), 0.68, 0);
  }
  if (o.drawers) {
    B(g, 0.42, 0.6, d - 0.12, o.drawers, w / 2 - 0.3, 0.02, 0);
    for (let i = 0; i < 3; i++) B(g, 0.12, 0.012, 0.012, o.legs, w / 2 - 0.3, 0.16 + i * 0.19, d / 2 - 0.05);
  }
  return g;
}

export function sideboard(w: number, h: number, d: number, o: { body: Mat; top?: Mat; legs: Mat; doors?: number }) {
  const g = group();
  for (const [x, z] of corners(w / 2 - 0.06, d / 2 - 0.06)) B(g, 0.03, 0.12, 0.03, o.legs, x, 0, z);
  B(g, w, h - 0.12, d, o.body, 0, 0.12, 0);
  B(g, w + 0.02, 0.025, d + 0.02, o.top ?? o.body, 0, h, 0);
  const n = o.doors ?? 3;
  for (let i = 1; i < n; i++) B(g, 0.006, h - 0.16, 0.006, o.legs, -w / 2 + (w / n) * i, 0.14, d / 2);
  for (let i = 0; i < n; i++) B(g, 0.012, 0.08, 0.012, o.legs, -w / 2 + (w / n) * (i + 0.5) + w / n / 2 - 0.05, h * 0.55, d / 2 + 0.006);
  return g;
}

// ---------------------------------------------------------------------------
// Regale und Bücher
// ---------------------------------------------------------------------------

const BOOK_COLORS = ["#C65220", "#F26A21", "#1C120C", "#E9DED0", "#8F3A1F", "#D9B58A", "#FBF6EE", "#6B4E3D", "#A89A8B", "#3A2A20", "#F6A160"];

/** Bücherreihe zwischen x0 und x1 auf Höhe y (Rückseite bei z = -d/2). */
export function books(p: THREE.Object3D, x0: number, x1: number, y: number, d: number, maxH: number, seed: number, decor?: (x: number) => number) {
  const r = rng(seed);
  let x = x0 + 0.01;
  while (x < x1 - 0.03) {
    if (decor && r() < 0.12) {
      const used = decor(x);
      if (used > 0) {
        x += used;
        continue;
      }
    }
    if (r() < 0.07) {
      x += 0.08 + r() * 0.12;
      continue;
    }
    const bw = 0.022 + r() * 0.04;
    const bh = Math.min(maxH - 0.02, 0.17 + r() * 0.13);
    const bd = d * (0.72 + r() * 0.2);
    const m = mat(BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)]);
    if (r() < 0.08 && x + bh < x1) {
      // liegender Stapel
      let yy = y;
      for (let k = 0; k < 2 + Math.floor(r() * 3); k++) {
        const th = 0.03 + r() * 0.02;
        B(p, bh, th, bd, mat(BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)]), x + bh / 2, yy, -d / 2 + bd / 2 + 0.01);
        yy += th;
      }
      x += bh + 0.02;
      continue;
    }
    B(p, bw, bh, bd, m, x + bw / 2, y, -d / 2 + bd / 2 + 0.01);
    x += bw + 0.002;
  }
}

/** Kleine Deko-Vase (Lathe). */
export function vase(p: THREE.Object3D, x: number, y: number, z: number, m: Mat, s = 1) {
  return M(
    G.lathe("vase", [
      [0, 0],
      [0.045, 0],
      [0.06, 0.05],
      [0.05, 0.12],
      [0.028, 0.16],
      [0.032, 0.18],
      [0, 0.18],
    ], 28),
    m,
    [x, y, z],
    undefined,
    p,
    { scale: [s, s, s] },
  );
}

export function shelving(w: number, h: number, d: number, o: { frame: Mat; back?: Mat; rows: number; seed: number; books?: boolean; decor?: Mat }) {
  const g = group();
  const t = 0.03;
  for (const s of [-1, 1]) B(g, t, h, d, o.frame, s * (w / 2 - t / 2), 0, 0);
  if (o.back) B(g, w - t * 2, h, 0.012, o.back, 0, 0, -d / 2 + 0.006);
  const rowH = (h - t) / o.rows;
  for (let i = 0; i <= o.rows; i++) B(g, w - t * 2, t, d, o.frame, 0, Math.min(i * rowH, h - t), 0);
  if (o.books !== false) {
    for (let i = 0; i < o.rows; i++) {
      const y = i * rowH + t;
      books(g, -w / 2 + t, w / 2 - t, y, d, rowH - t, o.seed + i * 13, o.decor
        ? (x) => {
            vase(g, x + 0.06, y, 0, o.decor!, 0.9 + (i % 3) * 0.2);
            return 0.14;
          }
        : undefined);
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Pflanzen
// ---------------------------------------------------------------------------

function leafGeo(len: number, wid: number, bend: number, key: string) {
  return G.custom(`leaf${key}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(wid, len * 0.35, 0, len);
    s.quadraticCurveTo(-wid, len * 0.35, 0, 0);
    const geo = new THREE.ShapeGeometry(s, 10);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const x = p.getX(i);
      p.setZ(i, bend * (y / len) * (y / len) + Math.abs(x) * 0.25);
    }
    geo.computeVertexNormals();
    return geo;
  });
}

function pot(p: THREE.Object3D, r: number, h: number, m: Mat, soil: Mat) {
  M(
    G.lathe(`pot${r}${h}`, [
      [0, 0],
      [r * 0.78, 0],
      [r, h * 0.92],
      [r * 1.04, h],
      [r * 0.95, h],
      [0, h * 0.94],
    ], 32),
    m,
    [0, 0, 0],
    undefined,
    p,
  );
  C(p, r * 0.94, r * 0.94, 0.01, soil, 0, h * 0.9, 0, 24);
}

const UP = new THREE.Vector3(0, 1, 0);

function addLeaf(p: THREE.Object3D, geo: THREE.BufferGeometry, m: Mat, at: V3, dir: THREE.Vector3, roll: number) {
  const mesh = M(geo, m, at, undefined, p);
  mesh.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  mesh.rotateY(roll);
  return mesh;
}

/** Geigenfeige: Stamm mit Ästen und dichtem Laub aus großen ovalen Blättern. */
export function plantFig(h: number, o: { pot: Mat; leaf: Mat; stem: Mat; soil?: Mat; seed?: number }) {
  o = { ...o, pot: as(o.pot, "ceramic"), leaf: as(o.leaf, "leaf"), soil: o.soil && as(o.soil, "rubber") };
  const g = group();
  const r = rng(o.seed ?? 3);
  const soil = o.soil ?? mat("#4a3628", { surf: "rubber" });
  pot(g, 0.22, 0.42, o.pot, soil);
  const trunkTop = h * 0.62;
  const key = `fig${h}-${o.seed ?? 3}`;
  const stems: V3[][] = [[[0, 0.38, 0], [0.03, trunkTop * 0.5, 0.02], [-0.02, trunkTop, 0.0], [0.02, h * 0.95, -0.02]]];
  // Äste in alle Richtungen
  const nb = h > 2 ? 5 : 3;
  for (let k = 0; k < nb; k++) {
    const a = k * 2.39 + r();
    const y0 = trunkTop * (0.62 + 0.3 * (k / nb));
    const L = h * (0.14 + r() * 0.07);
    stems.push([[0, y0, 0], [Math.cos(a) * L * 0.5, y0 + L * 0.75, Math.sin(a) * L * 0.5], [Math.cos(a) * L * 0.85, y0 + L * 1.7, Math.sin(a) * L * 0.85]]);
  }
  stems.forEach((pts, i) => M(tube(`${key}-${i}`, pts, i ? 0.011 : 0.02, i ? 14 : 24), o.stem, [0, 0, 0], undefined, g));
  const sizes = [leafGeo(0.3, 0.14, 0.06, "fig"), leafGeo(0.23, 0.11, 0.05, "figm"), leafGeo(0.17, 0.08, 0.03, "figs")];
  stems.forEach((pts, i) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, "catmullrom", 0.2);
    const n = i ? 15 : 30;
    for (let j = 0; j < n; j++) {
      const t = i ? 0.22 + (0.78 * j) / n : 0.52 + (0.48 * j) / n;
      const at = curve.getPoint(t);
      const a = j * 2.4 + r() * 0.6 + i;
      const up = 0.25 + t * 0.75 + r() * 0.35;
      const dir = new THREE.Vector3(Math.cos(a), up, Math.sin(a));
      const geo = sizes[t > 0.9 ? 2 : r() < 0.5 ? 1 : 0];
      addLeaf(g, geo, o.leaf, [at.x + Math.cos(a) * 0.03, at.y, at.z + Math.sin(a) * 0.03], dir, r() * Math.PI);
    }
  });
  return g;
}

/** Palme: Wedel mit gezackten Rändern (Konferenzraum-Vorlage). */
export function plantPalm(h: number, o: { pot: Mat; leaf: Mat; stem: Mat; seed?: number }) {
  o = { ...o, pot: as(o.pot, "ceramic"), leaf: as(o.leaf, "leaf") };
  const g = group();
  const r = rng(o.seed ?? 5);
  pot(g, 0.26, 0.5, o.pot, mat("#4a3628"));
  const frond = G.custom("frond", () => {
    const s = new THREE.Shape();
    const L = 0.85;
    s.moveTo(0, 0);
    for (let i = 1; i <= 12; i++) {
      const y = (i / 12) * L;
      const w = Math.sin((i / 12) * Math.PI) * 0.16;
      s.lineTo(w, y - 0.03);
      s.lineTo(w * 0.55, y);
    }
    for (let i = 12; i >= 1; i--) {
      const y = (i / 12) * L;
      const w = Math.sin((i / 12) * Math.PI) * 0.16;
      s.lineTo(-w * 0.55, y);
      s.lineTo(-w, y - 0.03);
    }
    s.lineTo(0, 0);
    const geo = new THREE.ShapeGeometry(s, 4);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setZ(i, 0.35 * (y / L) * (y / L) + Math.abs(p.getX(i)) * 0.4);
    }
    geo.computeVertexNormals();
    return geo;
  });
  const stems = 11;
  for (let i = 0; i < stems; i++) {
    const a = (i / stems) * Math.PI * 2 + r() * 0.4;
    const top = h * (0.55 + r() * 0.35);
    const lean = 0.12 + r() * 0.25;
    const tip: V3 = [Math.cos(a) * lean, top, Math.sin(a) * lean];
    rod(g, [0, 0.45, 0], tip, 0.008, o.stem);
    const dir = new THREE.Vector3(Math.cos(a), 0.9 + r() * 0.5, Math.sin(a));
    const mesh = addLeaf(g, frond, o.leaf, tip, dir, Math.PI / 2 + (r() - 0.5) * 0.4);
    mesh.rotateX(0.5);
  }
  return g;
}

/** Bogenhanf: aufrechte Schwertblätter. */
export function plantSnake(h: number, o: { pot: Mat; leaf: Mat; seed?: number }) {
  o = { ...o, pot: as(o.pot, "ceramic"), leaf: as(o.leaf, "leaf") };
  const g = group();
  const r = rng(o.seed ?? 7);
  pot(g, 0.16, 0.32, o.pot, mat("#4a3628"));
  const geo = leafGeo(h, 0.06, 0.05, `snake${h}`);
  for (let i = 0; i < 11; i++) {
    const a = r() * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(a) * 0.15, 1, Math.sin(a) * 0.15);
    addLeaf(g, geo, o.leaf, [Math.cos(a) * 0.06, 0.3, Math.sin(a) * 0.06], dir, r() * Math.PI);
  }
  return g;
}

export function plantSmall(o: { pot: Mat; leaf: Mat; seed?: number; s?: number }) {
  o = { ...o, pot: as(o.pot, "ceramic"), leaf: as(o.leaf, "leaf") };
  const g = group();
  const r = rng(o.seed ?? 9);
  const s = o.s ?? 1;
  pot(g, 0.07 * s, 0.12 * s, o.pot, mat("#4a3628"));
  const geo = leafGeo(0.14 * s, 0.06 * s, 0.03, `small${s}`);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const dir = new THREE.Vector3(Math.cos(a), 0.8 + r() * 0.8, Math.sin(a));
    addLeaf(g, geo, o.leaf, [0, 0.1 * s, 0], dir, r() * Math.PI);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Leuchten (Leuchtkörper teilen sich ein Glühmaterial, das die Lichtstimmung regelt)
// ---------------------------------------------------------------------------

export interface LampMats {
  body: Mat;
  bulb: Mat;
  cord: Mat;
}

/** Hängeleuchte mit Kuppelschirm. `drop` = Abstand Decke → Schirmunterkante. */
export function pendantDome(r: number, drop: number, o: LampMats) {
  const g = group();
  rod(g, [0, 0, 0], [0, -drop + r * 0.6, 0], 0.004, o.cord, 6);
  M(
    G.lathe(`dome${r}`, [
      [0.01, r * 0.62],
      [r * 0.12, r * 0.6],
      [r * 0.5, r * 0.45],
      [r * 0.86, r * 0.2],
      [r, 0],
      [r * 0.97, 0],
      [r * 0.83, r * 0.18],
      [r * 0.48, r * 0.41],
      [r * 0.1, r * 0.55],
      [0.01, r * 0.57],
    ], 40),
    o.body,
    [0, -drop, 0],
    undefined,
    g,
  );
  M(G.circle(r * 0.9, 32), o.bulb, [0, -drop + 0.02, 0], [Math.PI / 2, 0, 0], g, { soft: true, noPick: true });
  return g;
}

export function pendantGlobe(r: number, drop: number, o: LampMats) {
  const g = group();
  rod(g, [0, 0, 0], [0, -drop + r * 2, 0], 0.004, o.cord, 6);
  C(g, 0.03, 0.03, 0.05, o.body, 0, -drop + r * 2 - 0.01, 0, 12);
  M(G.sph(r, 32, 20), o.bulb, [0, -drop + r, 0], undefined, g);
  return g;
}

/** Organische Kupferschirme mit Wellenrand (Atrium-Skizze). */
export function pendantPetal(r: number, drop: number, o: LampMats, seed = 1) {
  const g = group();
  rod(g, [0, 0, 0], [0, -drop + 0.18, 0], 0.004, o.cord, 6);
  const geo = G.custom(`petal${r}-${seed}`, () => {
    const segU = 96;
    const segV = 12;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let v = 0; v <= segV; v++) {
      const t = v / segV;
      for (let u = 0; u <= segU; u++) {
        const a = (u / segU) * Math.PI * 2;
        const rr = r * (0.12 + 0.88 * Math.sin((t * Math.PI) / 2)) * (1 + 0.1 * Math.sin(a * 5 + seed) * t);
        const y = 0.2 - 0.2 * Math.pow(t, 1.4) + 0.035 * Math.sin(a * 5 + seed) * t * t;
        pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
      }
    }
    for (let v = 0; v < segV; v++)
      for (let u = 0; u < segU; u++) {
        const a = v * (segU + 1) + u;
        const b = a + segU + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    gg.setIndex(idx);
    gg.computeVertexNormals();
    return gg;
  });
  M(geo, o.body, [0, -drop, 0], undefined, g);
  M(G.sph(0.05, 16, 10), o.bulb, [0, -drop + 0.08, 0], undefined, g, { soft: true, noPick: true });
  return g;
}

/** Ringleuchter mit Lichtpunkten, an drei Seilen (Eventhallen-Skizze). */
export function ringChandelier(R: number, drop: number, o: LampMats) {
  const g = group();
  M(G.torus(R, 0.025, 10, 120), o.body, [0, -drop, 0], [Math.PI / 2, 0, 0], g);
  M(G.torus(R - 0.04, 0.012, 8, 120), o.bulb, [0, -drop - 0.012, 0], [Math.PI / 2, 0, 0], g, { soft: true, noPick: true });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    rod(g, [0, 0, 0], [Math.cos(a) * R, -drop, Math.sin(a) * R], 0.004, o.cord, 6);
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    M(G.sph(0.022, 10, 8), o.bulb, [Math.cos(a) * R, -drop - 0.03, Math.sin(a) * R], undefined, g, { soft: true, noPick: true });
  }
  return g;
}

/** Kristallleuchter mit Kerzen und Behang (Salon). */
export function crystalChandelier(R: number, drop: number, o: LampMats & { crystal: Mat }) {
  o = { ...o, crystal: as(o.crystal, "glass") };
  const g = group();
  rod(g, [0, 0, 0], [0, -drop + 0.9, 0], 0.012, o.body, 8);
  M(
    G.lathe("chstem", [
      [0, 0],
      [0.05, 0.02],
      [0.08, 0.15],
      [0.04, 0.3],
      [0.07, 0.42],
      [0.03, 0.62],
      [0.05, 0.8],
      [0.02, 0.9],
      [0, 0.9],
    ], 24),
    o.body,
    [0, -drop, 0],
    undefined,
    g,
  );
  const tiers: [number, number, number][] = [
    [R, 0.18, 10],
    [R * 0.62, 0.5, 6],
  ];
  const drop1 = G.custom("crystal", () => new THREE.OctahedronGeometry(0.028, 0));
  for (const [rr, y, n] of tiers) {
    M(G.torus(rr, 0.012, 8, 64), o.body, [0, -drop + y, 0], [Math.PI / 2, 0, 0], g);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      rod(g, [0, -drop + y + 0.25, 0], [x, -drop + y, z], 0.008, o.body, 6);
      C(g, 0.035, 0.03, 0.03, o.body, x, -drop + y, z, 12);
      C(g, 0.012, 0.012, 0.11, o.crystal, x, -drop + y + 0.03, z, 10);
      M(G.sph(0.018, 10, 8), o.bulb, [x, -drop + y + 0.16, z], undefined, g, { soft: true, noPick: true, scale: [1, 1.5, 1] });
      M(drop1, o.crystal, [x, -drop + y - 0.06, z], undefined, g, { scale: [1, 1.8, 1] });
    }
    for (let i = 0; i < n * 3; i++) {
      const a = ((i + 0.5) / (n * 3)) * Math.PI * 2;
      M(drop1, o.crystal, [Math.cos(a) * rr, -drop + y - 0.05 - (i % 2) * 0.04, Math.sin(a) * rr], undefined, g, { scale: [0.7, 1.4, 0.7], noShadow: true });
    }
  }
  return g;
}

/** Bogenleuchte mit Marmorfuß (Loft-Skizze). Schirm über (reach, 0). */
export function arcLamp(o: LampMats & { base: Mat }, reach = 1.5, h = 2.1) {
  const g = group();
  C(g, 0.17, 0.18, 0.06, o.base, 0, 0, 0, 32);
  M(tube(`arc${reach}${h}`, [[0, 0.06, 0], [0, h * 0.7, 0], [reach * 0.45, h, 0], [reach, h * 0.92, 0], [reach, h * 0.82, 0]], 0.014, 40), o.cord, [0, 0, 0], undefined, g);
  M(
    G.lathe("arcshade", [
      [0.01, 0.2],
      [0.06, 0.2],
      [0.18, 0.06],
      [0.22, 0],
      [0.21, 0],
      [0.17, 0.055],
      [0.055, 0.185],
      [0.01, 0.185],
    ], 36),
    o.body,
    [reach, h * 0.82 - 0.2, 0],
    undefined,
    g,
  );
  M(G.circle(0.19, 24), o.bulb, [reach, h * 0.82 - 0.19, 0], [Math.PI / 2, 0, 0], g, { soft: true, noPick: true });
  return g;
}

export function tableLamp(o: LampMats & { base: Mat }) {
  const g = group();
  M(
    G.lathe("tlbase", [
      [0, 0],
      [0.07, 0],
      [0.08, 0.04],
      [0.05, 0.2],
      [0.02, 0.32],
      [0, 0.32],
    ], 28),
    o.base,
    [0, 0, 0],
    undefined,
    g,
  );
  M(G.cyl(0.11, 0.16, 0.2, 36, true), o.body, [0, 0.42, 0], undefined, g);
  M(G.sph(0.04, 12, 8), o.bulb, [0, 0.37, 0], undefined, g, { soft: true, noPick: true });
  return g;
}

/** Lange, schlanke Hängeleuchte über Tischen. */
export function linearPendant(len: number, drop: number, o: LampMats) {
  const g = group();
  for (const s of [-1, 1]) rod(g, [s * len * 0.4, 0, 0], [s * len * 0.4, -drop, 0], 0.003, o.cord, 6);
  RB(g, len, 0.045, 0.09, 0.012, o.body, 0, -drop - 0.045, 0);
  M(G.plane(len - 0.04, 0.06), o.bulb, [0, -drop - 0.046, 0], [Math.PI / 2, 0, 0], g, { soft: true, noPick: true });
  return g;
}

export function downlight(p: THREE.Object3D, x: number, y: number, z: number, o: LampMats, r = 0.07) {
  M(G.cyl(r + 0.012, r + 0.012, 0.012, 24), o.body, [x, y - 0.006, z], undefined, p, { noShadow: true });
  M(G.circle(r, 24), o.bulb, [x, y - 0.013, z], [Math.PI / 2, 0, 0], p, { soft: true, noPick: true });
}

export { glow };
