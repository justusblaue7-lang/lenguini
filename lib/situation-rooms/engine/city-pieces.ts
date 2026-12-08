import * as THREE from "three";
import { B, C, G, M, RB, group, mat, glow, rod } from "./kit";
import { canvasTex, rng, HAND, INK, ORANGE, SANS } from "./textures";
import { COLS, ROWS, RIVER, type PieceKind } from "../city";

/**
 * Bausteine des Stadtmodells im Stil eines Architekturmodells: Weiß und Creme, etwas Grün,
 * Orange für alles Neue. Jeder Baustein steht auf einem Feld von 0,3 m, Ursprung unten mittig.
 */

export const CELL = 0.3;

/** Laubbaum aus Modellbau-Schaum: Stamm und ein Büschel unregelmäßiger Ballen */
function mossTree(g: THREE.Object3D, x: number, z: number, s = 1, y = 0.012) {
  const r = rng(Math.round((x * 977 + z * 613 + s * 71) * 100) + 11);
  const leafs = [mat("#5f7f45", { surf: "teddy" }), mat("#769653", { surf: "teddy" }), mat("#4c6b39", { surf: "teddy" })];
  C(g, 0.0035 * s, 0.006 * s, 0.045 * s, mat("#6b4a33", { surf: "beam" }), x, y, z, 7);
  const n = 7;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + r();
    const q = k === 0 ? 0 : 0.016 * s * (0.6 + r() * 0.6);
    const R = (k === 0 ? 0.021 : 0.011 + r() * 0.008) * s;
    M(G.custom("ballen", () => lumpy()), leafs[k % 3], [x + Math.cos(a) * q, y + (0.052 + (k === 0 ? 0.008 : (r() - 0.35) * 0.028)) * s, z + Math.sin(a) * q], [r() * 3, r() * 3, 0], g, { scale: [R, R * 0.9, R] });
  }
}
function lumpy() {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.13 * Math.sin(x * 7.1 + y * 3.3) * Math.sin(y * 6.2 + z * 5.7) + 0.08 * Math.sin(z * 11 + x * 9);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export function cityPiece(kind: PieceKind, label?: string): THREE.Group {
  const g = group();
  const white = mat("#f3efe7", { surf: "paper" });
  const cream = mat("#e3d9c8", { surf: "paper" });
  const ply = mat("#d2b48a", { surf: "wood" });
  const moss = mat("#7d9658", { surf: "rug" });
  const dark = mat("#2b2522");
  const grey = mat("#a39d95", { surf: "stone" });
  const orange = mat(ORANGE, { surf: "lacquer" });
  const water = mat("#5d8795", { surf: "marble" });
  const pane = mat("#43545c", { surf: "marble" });
  const tree = (x: number, z: number, s = 1) => mossTree(g, x, z, s);
  const base = (m: THREE.Material = ply) => {
    RB(g, 0.264, 0.008, 0.264, 0.003, ply, 0, 0, 0);
    if (m !== ply) B(g, 0.254, 0.004, 0.254, m, 0, 0.008, 0);
    else B(g, 0.254, 0.0035, 0.254, cream, 0, 0.008, 0);
  };
  /** Fensterraster auf allen vier Seiten eines Baukörpers (Mitte x, z; Breite w, Tiefe d) */
  const windows = (p: THREE.Object3D, w: number, d: number, y0: number, rows: number, rowH: number, bay: number, x = 0, z = 0, wh = 0.55) => {
    for (let j = 0; j < rows; j++) {
      const y = y0 + j * rowH;
      const nx = Math.max(1, Math.floor(w / bay));
      const nz = Math.max(1, Math.floor(d / bay));
      for (let i = 0; i < nx; i++) for (const s of [-1, 1]) M(G.box(bay * 0.62, rowH * wh, 0.0012), pane, [x + (i - (nx - 1) / 2) * bay, y, z + s * (d / 2 + 0.0002)], undefined, p, { noShadow: true });
      for (let i = 0; i < nz; i++) for (const s of [-1, 1]) M(G.box(0.0012, rowH * wh, bay * 0.62), pane, [x + s * (w / 2 + 0.0002), y, z + (i - (nz - 1) / 2) * bay], undefined, p, { noShadow: true });
    }
  };
  switch (kind) {
    case "wohnhaus": {
      base();
      B(g, 0.17, 0.132, 0.15, white, 0, 0.0115, 0);
      windows(g, 0.17, 0.15, 0.036, 4, 0.031, 0.025);
      for (let j = 1; j < 4; j++) for (const x of [-0.052, 0.052]) {
        B(g, 0.038, 0.0022, 0.016, white, x, 0.0235 + j * 0.031, 0.083);
        B(g, 0.038, 0.009, 0.0012, pane, x, 0.0255 + j * 0.031, 0.0905);
      }
      // Gründach mit Attika
      B(g, 0.174, 0.006, 0.154, white, 0, 0.1435, 0);
      B(g, 0.162, 0.0045, 0.142, moss, 0, 0.1475, 0);
      B(g, 0.026, 0.014, 0.022, white, 0.045, 0.15, -0.03);
      tree(0.102, 0.1, 0.72);
      tree(-0.108, 0.104, 0.6);
      break;
    }
    case "hochhaus": {
      base();
      // Geschossplatten aus Karton, dazwischen Plexiglas
      const floors = (p: THREE.Object3D, w: number, n: number, y: number) => {
        for (let k = 0; k < n; k++) {
          B(p, w, 0.0035, w, white, 0, y + k * 0.0155, 0);
          B(p, w - 0.012, 0.012, w - 0.012, pane, 0, y + 0.0035 + k * 0.0155, 0);
        }
        B(p, w, 0.005, w, white, 0, y + n * 0.0155, 0);
      };
      B(g, 0.18, 0.026, 0.18, white, 0, 0.0115, 0);
      windows(g, 0.18, 0.18, 0.025, 1, 0.026, 0.03, 0, 0, 0.6);
      floors(g, 0.142, 14, 0.0375);
      const top = group(g, [0, 0.26, 0], 0.35);
      floors(top, 0.118, 9, 0);
      B(top, 0.104, 0.005, 0.104, moss, 0, 0.1445, 0);
      mossTree(top, 0.025, 0.02, 0.5, 0.149);
      mossTree(top, -0.028, -0.018, 0.42, 0.149);
      tree(0.11, 0.108, 0.6);
      break;
    }
    case "park": {
      base(moss);
      M(G.circle(0.048, 40), cream, [0.042, 0.0126, 0.034], [-Math.PI / 2, 0, 0], g, { noShadow: true });
      M(G.circle(0.041, 40), water, [0.042, 0.0132, 0.034], [-Math.PI / 2, 0, 0], g, { noShadow: true });
      M(G.box(0.3, 0.001, 0.016), cream, [-0.01, 0.0125, -0.02], [0, 0.6, 0], g, { noShadow: true });
      tree(-0.084, -0.074, 1.1);
      tree(0.078, -0.088, 0.95);
      tree(-0.074, 0.084, 1.2);
      tree(-0.018, -0.098, 0.72);
      tree(0.105, -0.02, 0.62);
      tree(-0.108, 0.018, 0.7);
      tree(0.03, 0.108, 0.6);
      for (const [x, z, a] of [[-0.02, 0.02, 0.6], [0.0, -0.04, 0.6]]) M(G.box(0.03, 0.004, 0.008), ply, [x, 0.0165, z], [0, a, 0], g);
      break;
    }
    case "solar": {
      base(moss);
      const cell = mat("#1f2c44", { surf: "marble" });
      for (let i = 0; i < 4; i++) {
        const z = -0.09 + i * 0.06;
        const p = group(g, [0, 0.034, z]);
        p.rotation.x = 0.5;
        M(G.box(0.228, 0.003, 0.048), white, [0, 0, 0], undefined, p);
        for (let k = 0; k < 8; k++) for (const s of [-1, 1]) M(G.box(0.0262, 0.0032, 0.021), cell, [-0.0998 + k * 0.0285, 0.0004, s * 0.0115], undefined, p, { noShadow: true });
        for (const x of [-0.085, 0, 0.085]) rod(g, [x, 0.012, z], [x, 0.034, z], 0.002, grey, 6);
      }
      break;
    }
    case "windrad": {
      base(moss);
      C(g, 0.0055, 0.011, 0.345, white, 0, 0.012, 0, 20);
      RB(g, 0.02, 0.018, 0.05, 0.007, white, 0, 0.35, 0.002);
      const hub = group(g, [0, 0.359, 0.032]);
      M(G.sph(0.0105, 16, 12), white, [0, 0, 0], undefined, hub, { scale: [1, 1, 1.4] });
      const blade = G.custom("fluegel", () => {
        const sh = new THREE.Shape();
        sh.moveTo(-0.004, 0);
        sh.quadraticCurveTo(-0.0125, 0.03, -0.004, 0.165);
        sh.lineTo(0, 0.17);
        sh.quadraticCurveTo(0.006, 0.05, 0.004, 0);
        return new THREE.ExtrudeGeometry(sh, { depth: 0.0018, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1, curveSegments: 10 });
      });
      for (let i = 0; i < 3; i++) M(blade, white, [0, 0, 0], [0, 0.12, (i / 3) * Math.PI * 2 + 0.3], hub);
      C(g, 0.02, 0.023, 0.006, grey, 0, 0.012, 0, 24);
      tree(0.092, -0.09, 0.6);
      tree(-0.1, 0.09, 0.7);
      break;
    }
    case "tram": {
      base(grey);
      const steel = mat("#b9bec0", { surf: "steel" });
      for (const z of [-0.02, 0.02]) B(g, 0.264, 0.0022, 0.0028, steel, 0, 0.012, z + 0.018);
      const car = group(g, [0, 0, 0.018]);
      RB(car, 0.226, 0.046, 0.05, 0.011, orange, 0, 0.019, 0);
      RB(car, 0.222, 0.018, 0.0508, 0.006, pane, 0, 0.04, 0);
      RB(car, 0.2, 0.006, 0.038, 0.002, white, 0, 0.064, 0);
      for (const x of [-0.075, 0, 0.075]) for (const s of [-1, 1]) B(car, 0.016, 0.034, 0.0012, white, x, 0.023, s * 0.0256);
      for (const x of [-0.08, 0.08]) B(car, 0.044, 0.008, 0.036, dark, x, 0.013, 0);
      rod(car, [-0.02, 0.07, 0], [0.01, 0.094, 0], 0.0014, dark, 5);
      rod(g, [-0.132, 0.095, 0.018], [0.132, 0.095, 0.018], 0.0007, dark, 4);
      // Haltestelle mit Glasdach
      B(g, 0.2, 0.005, 0.044, cream, 0, 0.012, -0.088);
      B(g, 0.12, 0.002, 0.036, pane, 0, 0.066, -0.09);
      for (const x of [-0.052, 0.052]) rod(g, [x, 0.017, -0.102], [x, 0.066, -0.102], 0.0018, dark, 6);
      B(g, 0.07, 0.003, 0.01, ply, 0, 0.027, -0.1);
      break;
    }
    case "schule": {
      base();
      B(g, 0.22, 0.098, 0.1, white, 0, 0.0115, -0.06);
      windows(g, 0.22, 0.1, 0.034, 3, 0.031, 0.022, 0, -0.06, 0.62);
      B(g, 0.08, 0.07, 0.082, white, -0.07, 0.0115, 0.031);
      windows(g, 0.08, 0.082, 0.04, 1, 0.05, 0.02, -0.07, 0.031, 0.8);
      B(g, 0.226, 0.005, 0.106, ply, 0, 0.1095, -0.06);
      B(g, 0.086, 0.005, 0.088, moss, -0.07, 0.0815, 0.031);
      // Sportplatz und Pausenhof
      B(g, 0.1, 0.0012, 0.066, mat("#b9654a", { surf: "rubber" }), 0.06, 0.0116, 0.06);
      M(G.ring(0.011, 0.0125, 28), white, [0.06, 0.0131, 0.06], [-Math.PI / 2, 0, 0], g, { noShadow: true });
      B(g, 0.0012, 0.0004, 0.06, white, 0.06, 0.0129, 0.06);
      rod(g, [-0.016, 0.012, 0.02], [-0.016, 0.16, 0.02], 0.0016, dark, 6);
      M(G.plane(0.042, 0.026), mat(ORANGE, { side: THREE.DoubleSide }), [0.006, 0.145, 0.02], undefined, g);
      tree(-0.104, 0.108, 0.62);
      tree(0.118, 0.112, 0.55);
      break;
    }
    case "klinik": {
      base();
      B(g, 0.2, 0.148, 0.16, white, 0, 0.0115, -0.01);
      windows(g, 0.2, 0.16, 0.036, 4, 0.034, 0.024, 0, -0.01, 0.58);
      B(g, 0.204, 0.004, 0.164, cream, 0, 0.1595, -0.01);
      M(G.circle(0.05, 40), grey, [0, 0.1642, -0.01], [-Math.PI / 2, 0, 0], g, { noShadow: true });
      B(g, 0.056, 0.003, 0.017, orange, 0, 0.1643, -0.01);
      B(g, 0.017, 0.003, 0.056, orange, 0, 0.1643, -0.01);
      B(g, 0.07, 0.004, 0.034, white, 0, 0.042, 0.088);
      tree(0.1, 0.11, 0.6);
      break;
    }
    case "wasser": {
      base();
      for (const x of [-0.06, 0.06]) {
        C(g, 0.048, 0.048, 0.032, white, x, 0.0115, -0.045, 40);
        M(G.circle(0.043, 40), water, [x, 0.0441, -0.045], [-Math.PI / 2, 0, 0], g, { noShadow: true });
        M(G.torus(0.0455, 0.0025, 8, 48), white, [x, 0.0435, -0.045], [Math.PI / 2, 0, 0], g);
        B(g, 0.092, 0.0025, 0.007, ply, x, 0.046, -0.045);
      }
      B(g, 0.16, 0.052, 0.062, white, 0, 0.0115, 0.074);
      windows(g, 0.16, 0.062, 0.04, 1, 0.04, 0.02, 0, 0.074, 0.6);
      B(g, 0.164, 0.004, 0.066, moss, 0, 0.0635, 0.074);
      tree(0.108, 0.104, 0.62);
      break;
    }
    case "farm": {
      base();
      for (let i = 0; i < 6; i++) {
        B(g, 0.14, 0.004, 0.14, white, 0, 0.0115 + i * 0.038, 0);
        B(g, 0.1, 0.034, 0.1, pane, 0, 0.0155 + i * 0.038, 0);
        for (const s of [-1, 1]) {
          B(g, 0.136, 0.007, 0.013, moss, 0, 0.0155 + i * 0.038, s * 0.062);
          B(g, 0.013, 0.007, 0.11, moss, s * 0.062, 0.0155 + i * 0.038, 0);
        }
      }
      B(g, 0.14, 0.005, 0.14, moss, 0, 0.2395, 0);
      mossTree(g, 0.03, 0.02, 0.6, 0.244);
      mossTree(g, -0.032, -0.02, 0.5, 0.244);
      break;
    }
    case "kohle": {
      base(grey);
      const brickM = mat("#8a5a48", { surf: "stone" });
      B(g, 0.17, 0.085, 0.12, brickM, -0.025, 0.012, 0.04);
      windows(g, 0.17, 0.12, 0.052, 1, 0.07, 0.03, -0.025, 0.04, 0.6);
      for (let k = 0; k < 3; k++) M(G.box(0.172, 0.0025, 0.046), mat("#6f6963"), [-0.025, 0.107, 0.0 + k * 0.04], [0.5, 0, 0], g);
      for (const x of [0.082, 0.04]) {
        C(g, 0.0125, 0.0185, 0.28, mat("#8d8780", { surf: "stone" }), x, 0.012, -0.075, 24);
        for (const y of [0.24, 0.27]) C(g, 0.0142, 0.0145, 0.008, mat("#a5402c", { surf: "stone" }), x, y, -0.075, 24);
      }
      // Rauch aus Modellbauwatte
      const smoke = mat("#9c968e", { surf: "teddy" });
      for (const [x, y, z, r] of [[0.083, 0.308, -0.075, 0.015], [0.093, 0.332, -0.08, 0.021], [0.108, 0.36, -0.086, 0.027], [0.042, 0.306, -0.075, 0.014], [0.05, 0.328, -0.08, 0.019], [0.064, 0.352, -0.086, 0.024]]) M(G.custom("ballen", () => lumpy()), smoke, [x, y, z], [x * 40, y * 30, 0], g, { scale: [r, r * 0.85, r] });
      C(g, 0.0, 0.035, 0.022, mat("#1d1a18", { surf: "stone" }), -0.07, 0.012, -0.075, 18);
      break;
    }
    case "parkhaus": {
      base(grey);
      const deck = mat("#bcb6ae", { surf: "stone" });
      for (let i = 0; i < 4; i++) {
        B(g, 0.22, 0.005, 0.19, deck, 0, 0.012 + i * 0.043, 0);
        for (const s of [-1, 1]) B(g, 0.22, 0.011, 0.003, deck, 0, 0.017 + i * 0.043, s * 0.0935);
      }
      for (const x of [-0.1, 0, 0.1]) for (const z of [-0.085, 0.085]) B(g, 0.007, 0.13, 0.007, deck, x, 0.012, z);
      const paint = [mat("#3a6ea5", { surf: "lacquer" }), mat("#b9352b", { surf: "lacquer" }), mat("#e9e6e0", { surf: "lacquer" }), mat("#33383c", { surf: "lacquer" })];
      for (let l = 0; l < 4; l++) for (let k = 0; k < 5; k++) {
        if ((l * 3 + k) % 4 === 3) continue;
        const [x, y, z] = [-0.084 + k * 0.042, 0.017 + l * 0.043, (k % 2 ? 1 : -1) * 0.048];
        RB(g, 0.021, 0.0085, 0.044, 0.003, paint[(l + k * 3) % 4], x, y + 0.002, z);
        RB(g, 0.0185, 0.0075, 0.023, 0.003, pane, x, y + 0.0095, z - 0.002);
      }
      break;
    }
    case "idee":
    default: {
      base(mat("#1C120C", { surf: "lacquer" }));
      C(g, 0.058, 0.066, 0.046, white, 0, 0.012, 0, 48);
      M(G.torus(0.0585, 0.0016, 8, 64), orange, [0, 0.058, 0], [Math.PI / 2, 0, 0], g);
      const core = group(g, [0, 0.14, 0]);
      M(G.custom("idee-oct", () => new THREE.OctahedronGeometry(0.05, 0)), glow("#ffb27a", { hdr: 1.6 }), [0, 0, 0], [0.3, 0.4, 0], core, { soft: true });
      M(G.torus(0.082, 0.0022, 8, 72), mat("#c9a35a"), [0, 0, 0], [Math.PI / 2, 0, 0.2], core);
      M(G.torus(0.07, 0.0016, 8, 72), mat("#c9a35a"), [0, 0, 0], [Math.PI / 2 + 0.7, 0.3, 0], core);
      if (label) {
        const tag = group(g, [0, 0.25, 0]);
        M(G.plane(0.26, 0.06), mat("#ffffff", { map: labelTex(label) }), [0, 0, 0], undefined, tag, { noShadow: true });
        M(G.plane(0.26, 0.06), mat("#ffffff", { map: labelTex(label) }), [0, 0, -0.001], [0, Math.PI, 0], tag, { noShadow: true });
      }
      break;
    }
  }
  return g;
}

/** Der Fluss im Modell: gegossenes Harz, spiegelt den Himmel (Mitte des Rasters im Ursprung, Oberseite knapp über der Karte) */
export function riverResin() {
  const g = group();
  const m = mat("#587f8c", { surf: "marble" });
  const w = CELL * 0.86;
  const at = (c: number, r: number): [number, number] => [(c - (COLS - 1) / 2) * CELL, (r - (ROWS - 1) / 2) * CELL];
  const top = -((ROWS / 2) * CELL);
  const pts: [number, number][] = [[at(5, 0)[0], top], ...RIVER.map(([c, r]) => at(c, r)), [at(4, 0)[0], -top]];
  pts.forEach(([x, z], i) => {
    const end = i === 0 || i === pts.length - 1;
    if (!end) M(G.circle(w / 2, 40), m, [x, 0.0016, z], [-Math.PI / 2, 0, 0], g, { noShadow: true });
    if (!i) return;
    const [px, pz] = pts[i - 1];
    const len = Math.hypot(x - px, z - pz);
    M(G.plane(w, len), m, [(x + px) / 2, 0.0016, (z + pz) / 2], [-Math.PI / 2, 0, Math.atan2(x - px, z - pz)], g, { noShadow: true });
  });
  return g;
}

function labelTex(text: string) {
  return canvasTex(
    520,
    120,
    (g, w, h) => {
      g.fillStyle = "#1C120C";
      g.fillRect(0, 0, w, h);
      g.fillStyle = ORANGE;
      g.fillRect(0, h - 10, w, 10);
      g.fillStyle = "#FBF5EA";
      g.textAlign = "center";
      g.textBaseline = "middle";
      let size = 64;
      g.font = `700 ${size}px ${SANS}`;
      while (g.measureText(text).width > w * 0.9 && size > 18) {
        size -= 4;
        g.font = `700 ${size}px ${SANS}`;
      }
      g.fillText(text, w / 2, h / 2 - 4);
    },
    { wrap: false },
  );
}

/** Kartengrund des Modelltischs: Raster, Fluss, Koordinaten (ein Pixel ≈ 2 mm). */
export function cityMapTexture(t: (de: string, en: string) => string) {
  const W = COLS * CELL;
  const D = ROWS * CELL;
  const pad = 0.2;
  const px = 512;
  return canvasTex(
    Math.round((W + pad * 2) * px),
    Math.round((D + pad * 2) * px),
    (g, w, h) => {
      const k = px;
      g.fillStyle = "#d9c8aa";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#e6dcc9";
      g.fillRect(pad * k, pad * k, W * k, D * k);
      const ox = pad * k;
      const oy = pad * k;
      // Raster
      g.strokeStyle = "rgba(70,44,24,0.34)";
      g.lineWidth = 2;
      for (let c = 0; c <= COLS; c++) {
        g.beginPath();
        g.moveTo(ox + c * CELL * k, oy);
        g.lineTo(ox + c * CELL * k, oy + D * k);
        g.stroke();
      }
      for (let r = 0; r <= ROWS; r++) {
        g.beginPath();
        g.moveTo(ox, oy + r * CELL * k);
        g.lineTo(ox + W * k, oy + r * CELL * k);
        g.stroke();
      }
      g.strokeStyle = INK;
      g.lineWidth = 6;
      g.strokeRect(ox, oy, W * k, D * k);
      // Koordinaten
      g.fillStyle = "rgba(28,18,12,0.55)";
      g.font = `700 44px ${SANS}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (let c = 0; c < COLS; c++) g.fillText(String.fromCharCode(65 + c), ox + (c + 0.5) * CELL * k, oy * 0.5);
      for (let r = 0; r < ROWS; r++) g.fillText(String(r + 1), ox * 0.5, oy + (r + 0.5) * CELL * k);
      g.font = `500 46px ${HAND}`;
      g.fillStyle = ORANGE;
      g.textAlign = "left";
      g.fillText(t("Unsere Stadt 2050", "Our city 2050"), ox + W * k * 0.62, oy + D * k + oy * 0.55);
    },
    { wrap: false },
  );
}
