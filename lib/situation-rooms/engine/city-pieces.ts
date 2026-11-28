import * as THREE from "three";
import { B, C, G, M, RB, group, mat, glow, rod } from "./kit";
import { canvasTex, HAND, INK, ORANGE, SANS } from "./textures";
import { COLS, ROWS, RIVER, type PieceKind } from "../city";

/**
 * Bausteine des Stadtmodells im Stil eines Architekturmodells: Weiß und Creme, etwas Grün,
 * Orange für alles Neue. Jeder Baustein steht auf einem Feld von 0,3 m, Ursprung unten mittig.
 */

export const CELL = 0.3;

export function cityPiece(kind: PieceKind, label?: string): THREE.Group {
  const g = group();
  const white = mat("#fbf8f2");
  const cream = mat("#efe7da");
  const green = mat("#86a06f");
  const leaf = mat("#6f8a5c");
  const dark = mat("#2b2522");
  const grey = mat("#a39d95");
  const orange = mat(ORANGE);
  const water = mat("#a9bcc4");
  const glass = mat("#c9d6da");
  const tree = (x: number, z: number, s = 1) => {
    C(g, 0.006 * s, 0.008 * s, 0.05 * s, mat("#7a5a40"), x, 0.012, z, 6);
    M(G.sph(0.03 * s, 12, 8), leaf, [x, 0.07 * s + 0.012, z], undefined, g);
  };
  const base = (m: THREE.Material = cream) => RB(g, 0.26, 0.012, 0.26, 0.006, m, 0, 0, 0);
  switch (kind) {
    case "wohnhaus": {
      base();
      RB(g, 0.17, 0.13, 0.16, 0.008, white, 0, 0.012, 0);
      B(g, 0.15, 0.012, 0.14, green, 0, 0.142, 0);
      for (let i = 0; i < 3; i++) B(g, 0.12, 0.008, 0.002, dark, 0, 0.04 + i * 0.035, 0.081);
      tree(0.09, 0.09, 0.7);
      break;
    }
    case "hochhaus": {
      base();
      RB(g, 0.14, 0.24, 0.14, 0.01, white, 0, 0.012, 0);
      const top = group(g, [0, 0.252, 0], 0.35);
      RB(top, 0.12, 0.14, 0.12, 0.01, white, 0, 0, 0);
      B(top, 0.1, 0.012, 0.1, green, 0, 0.14, 0);
      for (let i = 0; i < 7; i++) B(g, 0.142, 0.004, 0.142, cream, 0, 0.04 + i * 0.03, 0);
      break;
    }
    case "park": {
      base(green);
      M(G.circle(0.05, 24), water, [0.04, 0.0135, 0.03], [-Math.PI / 2, 0, 0], g, { noShadow: true });
      tree(-0.07, -0.06);
      tree(0.07, -0.08, 0.85);
      tree(-0.06, 0.08, 1.1);
      B(g, 0.08, 0.008, 0.02, mat("#b98a5e"), -0.02, 0.012, 0.01);
      break;
    }
    case "solar": {
      base();
      for (let i = 0; i < 3; i++) {
        const p = group(g, [0, 0.03, -0.075 + i * 0.075]);
        M(G.box(0.22, 0.006, 0.06), mat("#33404a"), [0, 0, 0], [-0.45, 0, 0], p);
        rod(g, [-0.09, 0.012, -0.075 + i * 0.075], [-0.09, 0.03, -0.075 + i * 0.075], 0.004, grey);
        rod(g, [0.09, 0.012, -0.075 + i * 0.075], [0.09, 0.03, -0.075 + i * 0.075], 0.004, grey);
      }
      break;
    }
    case "windrad": {
      base(green);
      C(g, 0.008, 0.016, 0.34, white, 0, 0.012, 0, 12);
      RB(g, 0.03, 0.026, 0.05, 0.008, white, 0, 0.345, 0.005);
      const hub = group(g, [0, 0.358, 0.035]);
      M(G.sph(0.012, 10, 8), white, [0, 0, 0], undefined, hub);
      for (let i = 0; i < 3; i++) {
        const b = group(hub, [0, 0, 0]);
        b.rotation.z = (i / 3) * Math.PI * 2 + 0.3;
        M(G.box(0.012, 0.16, 0.004), white, [0, 0.085, 0], undefined, b);
      }
      break;
    }
    case "tram": {
      base(grey);
      for (const z of [-0.035, 0.035]) B(g, 0.26, 0.004, 0.006, dark, 0, 0.012, z);
      RB(g, 0.2, 0.06, 0.07, 0.015, orange, 0, 0.018, 0);
      B(g, 0.17, 0.016, 0.072, glass, 0, 0.052, 0);
      B(g, 0.12, 0.006, 0.05, white, 0, 0.115, -0.095);
      for (const x of [-0.05, 0.05]) rod(g, [x, 0.012, -0.095], [x, 0.115, -0.095], 0.004, dark);
      break;
    }
    case "schule": {
      base();
      RB(g, 0.22, 0.1, 0.12, 0.008, white, 0, 0.012, -0.05);
      RB(g, 0.08, 0.1, 0.1, 0.008, white, -0.07, 0.012, 0.06);
      B(g, 0.2, 0.01, 0.1, mat("#d9b58a"), 0, 0.112, -0.05);
      rod(g, [0.08, 0.012, 0.08], [0.08, 0.2, 0.08], 0.003, dark);
      M(G.plane(0.05, 0.032), mat(ORANGE, { side: THREE.DoubleSide }), [0.106, 0.18, 0.08], undefined, g);
      break;
    }
    case "klinik": {
      base();
      RB(g, 0.2, 0.15, 0.17, 0.01, white, 0, 0.012, 0);
      B(g, 0.07, 0.006, 0.022, orange, 0, 0.162, 0);
      B(g, 0.022, 0.006, 0.07, orange, 0, 0.162, 0);
      for (let i = 0; i < 3; i++) B(g, 0.16, 0.006, 0.002, glass, 0, 0.045 + i * 0.04, 0.086);
      break;
    }
    case "wasser": {
      base();
      for (const [x, z] of [
        [-0.055, -0.04],
        [0.055, -0.04],
      ]) {
        C(g, 0.045, 0.045, 0.1, white, x, 0.012, z, 24);
        C(g, 0.047, 0.047, 0.008, water, x, 0.112, z, 24);
      }
      RB(g, 0.16, 0.06, 0.07, 0.008, cream, 0, 0.012, 0.075);
      break;
    }
    case "farm": {
      base();
      for (let i = 0; i < 6; i++) {
        RB(g, 0.13, 0.034, 0.13, 0.006, i % 2 ? white : green, 0, 0.012 + i * 0.036, 0);
        if (i % 2 === 0) for (const x of [-0.04, 0, 0.04]) M(G.sph(0.014, 8, 6), leaf, [x, 0.04 + i * 0.036, 0.066], undefined, g);
      }
      B(g, 0.1, 0.01, 0.1, green, 0, 0.228, 0);
      break;
    }
    case "kohle": {
      base(grey);
      RB(g, 0.18, 0.09, 0.14, 0.006, mat("#6f6963"), -0.02, 0.012, 0.03);
      for (const x of [0.07, 0.03]) C(g, 0.018, 0.024, 0.28, mat("#8d8780"), x, 0.012, -0.07, 12);
      const smoke = mat("#c9c4bc");
      M(G.sph(0.035, 10, 8), smoke, [0.075, 0.33, -0.07], undefined, g);
      M(G.sph(0.045, 10, 8), smoke, [0.1, 0.38, -0.08], undefined, g);
      M(G.sph(0.03, 10, 8), smoke, [0.035, 0.31, -0.07], undefined, g);
      break;
    }
    case "parkhaus": {
      base(grey);
      for (let i = 0; i < 4; i++) B(g, 0.22, 0.008, 0.2, mat("#bcb6ae"), 0, 0.012 + i * 0.045, 0);
      for (const [x, z] of [
        [-0.08, -0.07],
        [0.08, -0.07],
        [-0.08, 0.07],
        [0.08, 0.07],
      ])
        B(g, 0.01, 0.135, 0.01, dark, x, 0.012, z);
      for (let i = 0; i < 4; i++) RB(g, 0.05, 0.022, 0.028, 0.006, mat(i % 2 ? "#3a6ea5" : "#c9352b"), -0.06 + (i % 2) * 0.1, 0.02 + Math.floor(i / 2) * 0.09, -0.04 + (i % 3) * 0.04);
      break;
    }
    case "idee":
    default: {
      base(mat("#1C120C"));
      C(g, 0.06, 0.07, 0.05, white, 0, 0.012, 0, 24);
      const core = group(g, [0, 0.14, 0]);
      M(G.custom("idee-oct", () => new THREE.OctahedronGeometry(0.055, 0)), glow("#ffb27a", { hdr: 1.6 }), [0, 0, 0], [0.3, 0.4, 0], core, { soft: true });
      M(G.torus(0.085, 0.004, 6, 40), orange, [0, 0, 0], [Math.PI / 2, 0, 0.2], core);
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
      g.fillStyle = "#e4dccd";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#ece5d8";
      g.fillRect(pad * k, pad * k, W * k, D * k);
      const ox = pad * k;
      const oy = pad * k;
      // Fluss als weiche Linie durch die Flussfelder
      g.strokeStyle = "#8fb0bd";
      g.lineCap = "round";
      g.lineJoin = "round";
      g.lineWidth = CELL * k * 0.86;
      g.beginPath();
      const pts = [[5, -0.6], ...RIVER, [4, ROWS - 0.4]] as [number, number][];
      pts.forEach(([c, r], i) => {
        const x = ox + (c + 0.5) * CELL * k;
        const y = oy + (r + 0.5) * CELL * k;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.55)";
      g.lineWidth = 6;
      g.setLineDash([22, 18]);
      g.stroke();
      g.setLineDash([]);
      // Raster
      g.strokeStyle = "rgba(28,18,12,0.3)";
      g.lineWidth = 3;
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
