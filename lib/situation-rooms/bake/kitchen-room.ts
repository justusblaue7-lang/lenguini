import * as THREE from "three";
import { B, C, G, M, RB, group, item, mat, glow, rod, bake, type V3 } from "../engine/kit";
import { shell, gridWindow, mount } from "../engine/architecture";
import { barStool, plantSmall, plantSnake, vase } from "../engine/furniture";
import { bottles, cup } from "../engine/props";
import { canvasTex, rng, SERIF } from "../engine/textures";
import { skyDome } from "../engine/rooms/outside";
import type { RoomBuilder } from "../engine/ctx";

/**
 * Lenguinis Küche für Neurolini – nur zum Aufnehmen (wird als Standbild in der Seite gezeigt,
 * die Schrift liegt als HTML darüber). Gebaut wie ein Situation Room: Tusche, echte Schatten,
 * viele Dinge. Lenguini steht hinter der Kücheninsel am großen orangen Topf, hinter ihm das Regal
 * mit fünf Gläsern (die Begriffe), links die Kreidetafel, rechts Herd, Haube und Kühlschrank.
 *
 * `KITCHEN_ANCHORS` (Welt): wo die Schrift hingehört – das Aufnahmeskript projiziert sie in
 * Bildkoordinaten.
 */
export const KITCHEN_ANCHORS: Record<string, V3> = {};
/** Kinoformat 21 : 9 (gleiche Breite des Blickfelds wie zuvor in 16 : 9) */
export const KITCHEN_VIEW = { eye: [0.1, 1.68, 2.68] as V3, look: [0.0, 1.5, -2.5] as V3, fov: 38.5 };

export const buildKitchen: RoomBuilder = (ctx) => {
  const W = 7.2;
  const D = 5.6;
  const H = 3.2;
  const S = { w: W, d: D };
  const BZ = -D / 2;
  ctx.wall.map = null;
  const sh = shell({ w: W, d: D, h: H, openings: [{ side: "w", at: -1.0, w: 1.3, y0: 1.0, y1: 2.35 }], wall: ctx.wall, floor: ctx.floor, ceiling: mat("#f4ede2"), wallTile: 3 });
  ctx.root.add(sh.group);

  const oak = mat("#c99a68");
  const oakDark = mat("#9a6c44");
  const cabinet = mat("#2f5d4f");
  const cabinetLight = mat("#3f6f60");
  const marble = mat("#f1ece4");
  const steel = mat("#b9bec0");
  const steelDark = mat("#6d7471");
  const dark = mat("#2b2522");
  const cream = mat("#f4efe6");
  const copper = mat("#c27a45");
  const orange = mat("#F26A21");
  const leaf = mat("#5f7a4f", { side: THREE.DoubleSide });

  // ---- Deckenbalken ------------------------------------------------------------------------
  const beams = group();
  for (let i = 0; i < 5; i++) B(beams, W, 0.18, 0.16, oakDark, 0, H - 0.18, -2.3 + i * 1.15);
  ctx.root.add(item(bake(beams), { vocab: "beam", block: false, noBlob: true }));

  // ---- Fliesenspiegel ----------------------------------------------------------------------
  const tiles = canvasTex(
    1024,
    512,
    (g, w, h) => {
      g.fillStyle = "#d9d2c6";
      g.fillRect(0, 0, w, h);
      const r = rng(4);
      const tw = 64;
      const th = 32;
      for (let y = 0; y < h; y += th)
        for (let x = -((y / th) % 2) * (tw / 2); x < w; x += tw) {
          const v = 238 + r() * 12;
          g.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
          g.fillRect(x + 1.5, y + 1.5, tw - 3, th - 3);
          g.fillStyle = "rgba(255,255,255,0.45)";
          g.fillRect(x + 4, y + 4, tw * 0.4, 3);
        }
      // Akzentreihe in Orange
      for (let x = 0; x < w; x += tw) {
        g.fillStyle = "#e9864a";
        g.fillRect(x + 1.5, th * 3 + 1.5, tw - 3, th - 3);
      }
    },
    { repeat: [6, 1] },
  );
  M(G.plane(W - 0.1, 0.62), mat("#ffffff", { map: tiles }), [0, 1.27, BZ + 0.012], undefined, ctx.root, { noShadow: true });

  // ---- Unterschränke mit Arbeitsplatte an der Rückwand ------------------------------------
  const base = group();
  const runX0 = -W / 2 + 0.05;
  const runX1 = W / 2 - 1.05;
  const n = 8;
  const cw = (runX1 - runX0) / n;
  for (let i = 0; i < n; i++) {
    const x = runX0 + cw * (i + 0.5);
    if (i === 6) continue; // Herd
    B(base, cw - 0.02, 0.8, 0.6, cabinet, x, 0.1, BZ + 0.3);
    B(base, cw - 0.12, 0.66, 0.02, cabinetLight, x, 0.17, BZ + 0.61);
    B(base, 0.12, 0.018, 0.03, steel, x, 0.72, BZ + 0.63);
  }
  B(base, runX1 - runX0, 0.1, 0.56, dark, (runX0 + runX1) / 2, 0, BZ + 0.27);
  B(base, runX1 - runX0 + 0.04, 0.04, 0.66, marble, (runX0 + runX1) / 2, 0.9, BZ + 0.33);
  ctx.place(item(base, { vocab: "kitchen" }), 0, 0, 0);

  // Herd mit Backofen und Haube
  const stove = group();
  const sx = runX0 + cw * 6.5;
  B(stove, cw - 0.02, 0.9, 0.62, steel, sx, 0, BZ + 0.31);
  B(stove, cw - 0.2, 0.42, 0.02, dark, sx, 0.25, BZ + 0.63);
  B(stove, cw - 0.25, 0.03, 0.03, steelDark, sx, 0.72, BZ + 0.65);
  for (let k = 0; k < 4; k++) C(stove, 0.025, 0.025, 0.03, dark, sx - 0.24 + k * 0.16, 0.8, BZ + 0.63, 12).rotation.x = Math.PI / 2;
  B(stove, cw - 0.02, 0.03, 0.62, dark, sx, 0.9, BZ + 0.31);
  for (const [dx, dz] of [
    [-0.18, 0.15],
    [0.18, 0.15],
    [-0.18, 0.45],
    [0.18, 0.45],
  ])
    M(G.torus(0.09, 0.012, 6, 24), steelDark, [sx + dx, 0.935, BZ + dz], [Math.PI / 2, 0, 0], stove);
  C(stove, 0.15, 0.15, 0.07, dark, sx - 0.18, 0.94, BZ + 0.45, 24);
  rod(stove, [sx - 0.18, 0.99, BZ + 0.6], [sx - 0.18, 0.99, BZ + 0.88], 0.012, dark, 6);
  C(stove, 0.12, 0.11, 0.18, copper, sx + 0.18, 0.94, BZ + 0.15, 24);
  // Haube
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.62, 0.55, 4, 1), steel);
  hood.position.set(sx, 2.05, BZ + 0.3);
  hood.rotation.y = Math.PI / 4;
  hood.scale.set(1, 1, 0.62);
  stove.add(hood);
  B(stove, 0.34, 0.9, 0.3, steel, sx, 2.32, BZ + 0.3);
  ctx.place(item(stove, { vocab: "stove" }), 0, 0, 0);

  // Kühlschrank (hoch, cremeweiß, rund)
  const fridge = group();
  RB(fridge, 0.82, 1.95, 0.7, 0.08, cream, 0, 0, 0);
  B(fridge, 0.8, 0.012, 0.02, mat("#d9d2c6"), 0, 1.25, 0.351);
  for (const y of [0.85, 1.5]) RB(fridge, 0.04, 0.4, 0.05, 0.015, steel, 0.32, y, 0.37);
  // Zettel und Magnete
  B(fridge, 0.16, 0.2, 0.004, mat("#f9e38a"), -0.15, 1.45, 0.352);
  B(fridge, 0.14, 0.18, 0.004, mat("#f6a160"), 0.05, 1.6, 0.352);
  ctx.place(item(fridge, { vocab: "kitchen" }), W / 2 - 0.55, BZ + 0.38, 0);

  // ---- Regal mit den fünf Gläsern -----------------------------------------------------------
  const shelf = group();
  const sx0 = -1.58;
  const sx1 = 1.38;
  const shelfY = [1.72, 2.12, 2.52];
  for (const y of shelfY) {
    B(shelf, sx1 - sx0, 0.04, 0.3, oak, (sx0 + sx1) / 2, y, BZ + 0.15);
    for (const x of [sx0 + 0.2, sx1 - 0.2]) {
      B(shelf, 0.03, 0.12, 0.2, dark, x, y - 0.12, BZ + 0.1);
    }
  }
  // fünf große Gläser auf dem mittleren Brett, Etiketten leer (Schrift kommt aus der Seite)
  const glassM = mat("#e6eef0", { transparent: true, opacity: 0.55 });
  const fills = ["#e7c85a", "#c9614a", "#8fb070", "#d9b58a", "#7a5a43"].map((c) => mat(c));
  const labelM = mat("#fbf6ea");
  for (let i = 0; i < 5; i++) {
    const x = sx0 + 0.4 + i * 0.54;
    const y = shelfY[1] + 0.04;
    const z = BZ + 0.16;
    C(shelf, 0.095, 0.095, 0.12, fills[i], x, y, z, 24);
    C(shelf, 0.1, 0.1, 0.27, glassM, x, y, z, 28);
    C(shelf, 0.085, 0.085, 0.045, oakDark, x, y + 0.27, z, 24);
    M(G.plane(0.18, 0.09), labelM, [x, y + 0.15, z + 0.101], undefined, shelf, { noShadow: true });
    KITCHEN_ANCHORS[`jar${i}`] = [x, y + 0.15, z + 0.11];
  }
  // oben eine zweite Reihe Gläser (Platz für weitere Begriffe), unten Flaschen und Vasen
  const fillsTop = ["#d9b58a", "#8fb070", "#e7c85a", "#c9614a", "#b9a27c"].map((c) => mat(c));
  for (let i = 0; i < 5; i++) {
    const x = sx0 + 0.4 + i * 0.54;
    const y = shelfY[2] + 0.04;
    const z = BZ + 0.16;
    C(shelf, 0.082, 0.082, 0.09, fillsTop[i], x, y, z, 24);
    C(shelf, 0.088, 0.088, 0.23, glassM, x, y, z, 28);
    C(shelf, 0.075, 0.075, 0.04, oakDark, x, y + 0.23, z, 24);
    M(G.plane(0.16, 0.08), labelM, [x, y + 0.13, z + 0.089], undefined, shelf, { noShadow: true });
    KITCHEN_ANCHORS[`jarT${i}`] = [x, y + 0.13, z + 0.1];
  }
  for (let k = 0; k < 3; k++) vase(shelf, sx1 - 0.55 + k * 0.17, shelfY[0] + 0.04, BZ + 0.15, [cream, orange, cabinetLight][k], 1.0);
  bottles(shelf, sx0 + 0.15, sx0 + 0.95, shelfY[0] + 0.04, BZ + 0.15, 9);
  ctx.place(item(shelf, { vocab: "shelf" }), 0, 0, 0);

  // Leiste mit Kochlöffeln und Kellen unter dem Regal
  const rail = group();
  rod(rail, [sx0 + 0.25, 1.52, BZ + 0.08], [sx1 - 0.25, 1.52, BZ + 0.08], 0.012, steel, 8);
  for (let k = 0; k < 7; k++) {
    const x = sx0 + 0.4 + k * 0.28;
    rod(rail, [x, 1.52, BZ + 0.09], [x, 1.2, BZ + 0.1], 0.01, k % 2 ? oak : steelDark, 6);
    if (k % 2) M(G.sph(0.035, 10, 8), oak, [x, 1.18, BZ + 0.1], undefined, rail, { scale: [1, 1.4, 0.5] });
    else M(G.sph(0.045, 12, 8), steelDark, [x, 1.17, BZ + 0.1], undefined, rail, { scale: [1, 0.6, 1] });
  }
  ctx.place(item(rail, { vocab: "tools", block: false, noBlob: true }), 0, 0, 0);

  // ---- Kreidetafel (Schrift kommt aus der Seite) --------------------------------------------
  const slate = canvasTex(
    700,
    860,
    (g, w, h) => {
      const r = rng(12);
      g.fillStyle = "#2c302d";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 30; i++) {
        g.fillStyle = `rgba(255,255,255,${0.015 + r() * 0.03})`;
        g.beginPath();
        g.ellipse(r() * w, r() * h, 40 + r() * 140, 16 + r() * 40, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
    },
    { wrap: false },
  );
  const board = group();
  const bw = 1.34;
  const bh = 0.98;
  B(board, bw + 0.08, bh + 0.08, 0.03, oak, 0, -0.04, 0.0);
  M(G.plane(bw, bh), mat("#ffffff", { map: slate }), [0, bh / 2, 0.032], undefined, board, { noShadow: true });
  B(board, bw * 0.7, 0.03, 0.06, oak, 0, -0.05, 0.05);
  B(board, 0.1, 0.02, 0.02, cream, -0.15, -0.02, 0.06);
  const bx = -2.5;
  const by = 1.52;
  mount(ctx.root, item(board, { vocab: "chalkboard", block: false, noBlob: true }), S, "n", bx, by, 0.0);
  KITCHEN_ANCHORS.boardTL = [bx - bw / 2, by + bh, BZ + 0.04];
  KITCHEN_ANCHORS.boardBR = [bx + bw / 2, by, BZ + 0.04];

  // ---- Fenster (links) mit Kräutern und Blick in den Garten ---------------------------------
  mount(ctx.root, gridWindow(1.3, 1.35, 2, 3, { frame: cream, glass: ctx.glass, bar: 0.05, sill: oak }), S, "w", -1.0, 1.0);
  for (let k = 0; k < 3; k++) {
    const p = plantSmall({ pot: [orange, cream, cabinetLight][k], leaf, seed: 3 + k, s: 1.2 });
    ctx.place(item(p, { vocab: "plant", block: false, noBlob: true }), -W / 2 + 0.15, -1.45 + k * 0.42, 0, { y: 1.0 });
  }
  const view = canvasTex(
    1024,
    1024,
    (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#a9c5dc");
      sky.addColorStop(1, "#e9eeec");
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      const r = rng(8);
      for (let i = 0; i < 30; i++) {
        g.fillStyle = r() < 0.5 ? "#6f8f55" : "#5b7a47";
        g.beginPath();
        g.arc(r() * w, h * 0.55 + r() * h * 0.2, 60 + r() * 90, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#8aa86a";
      g.fillRect(0, h * 0.72, w, h);
    },
    { wrap: false },
  );
  const out = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ map: view }));
  out.position.set(-W / 2 - 3, 1.7, -1.0);
  out.rotation.y = Math.PI / 2;
  ctx.root.add(out);

  // Kupferpfannen an der linken Wand
  const pans = group();
  rod(pans, [0, 2.55, -0.2], [0, 2.55, 1.2], 0.015, dark, 8);
  for (let k = 0; k < 4; k++) {
    const z = 0.0 + k * 0.35;
    const r = 0.12 + (k % 2) * 0.04;
    rod(pans, [0.02, 2.55, z], [0.03, 2.4, z], 0.006, dark, 4);
    M(G.cyl(r, r * 0.85, 0.05, 24), copper, [0.08, 2.4 - r, z], [0, 0, Math.PI / 2], pans);
  }
  ctx.place(item(pans, { vocab: "kitchen", block: false, noBlob: true }), -W / 2 + 0.02, 0, 0);

  // ---- Kücheninsel mit großem Topf ----------------------------------------------------------
  const isl = group();
  const iw = 2.5;
  const idp = 1.0;
  B(isl, iw, 0.88, idp, oak, 0, 0, 0);
  for (let k = 0; k < 13; k++) B(isl, 0.012, 0.8, 0.01, oakDark, -iw / 2 + 0.1 + k * ((iw - 0.2) / 12), 0.04, idp / 2 + 0.005);
  B(isl, iw + 0.06, 0.05, idp + 0.06, marble, 0, 0.88, 0);
  B(isl, iw - 0.1, 0.06, idp - 0.1, dark, 0, 0, 0.0);
  ctx.place(item(isl, { vocab: "kitchenIsland" }), 0, -0.55, 0);
  const IY = 0.93;
  // Topf
  const pot = group();
  const potTex = canvasTex(
    1024,
    256,
    (g, w, h) => {
      g.fillStyle = "#F26A21";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,0.18)";
      g.fillRect(0, h * 0.12, w, h * 0.06);
      g.font = `700 ${h * 0.22}px ${SERIF}`;
      g.fillStyle = "#fbf6ea";
      g.textAlign = "center";
      g.fillText("LENGUINI", w * 0.5, h * 0.62);
    },
    { wrap: false },
  );
  M(G.cyl(0.29, 0.26, 0.3, 40, true), mat("#ffffff", { map: potTex, side: THREE.DoubleSide }), [0, 0.15, 0], [0, -2.95, 0], pot);
  C(pot, 0.26, 0.26, 0.02, dark, 0, 0, 0, 40);
  M(G.torus(0.29, 0.016, 8, 48), mat("#d4521a"), [0, 0.3, 0], [Math.PI / 2, 0, 0], pot);
  C(pot, 0.27, 0.27, 0.02, mat("#c9614a"), 0, 0.25, 0, 40);
  for (const s of [-1, 1]) M(G.torus(0.05, 0.014, 6, 16, Math.PI), dark, [s * 0.31, 0.25, 0], [0, s * Math.PI / 2, 0], pot);
  // Zutaten im Topf
  for (let k = 0; k < 7; k++) M(G.sph(0.032, 10, 8), mat(["#8fb070", "#e7c85a", "#c9614a"][k % 3]), [Math.cos(k) * 0.14, 0.28, Math.sin(k * 1.7) * 0.13], undefined, pot);
  ctx.place(item(pot, { vocab: "kitchen", block: false, noBlob: true }), -0.62, -0.45, 0, { y: IY });
  KITCHEN_ANCHORS.pot = [-0.62, IY + 0.36, -0.45];
  // Holzlöffel im Topf
  const spoon = group();
  rod(spoon, [0, 0.2, 0], [0.16, 0.62, -0.08], 0.012, oak, 6);
  ctx.place(item(spoon, { vocab: "kitchen", block: false, noBlob: true }), -0.55, -0.5, 0, { y: IY });
  // Schneidebrett mit Gemüse und Messer
  const prep = group();
  RB(prep, 0.5, 0.03, 0.32, 0.02, oak, 0, 0, 0);
  for (let k = 0; k < 6; k++) RB(prep, 0.05, 0.02, 0.05, 0.008, mat(k % 2 ? "#e7c85a" : "#8fb070"), -0.15 + k * 0.05, 0.03, 0.05 - (k % 3) * 0.04);
  B(prep, 0.22, 0.004, 0.035, steel, 0.12, 0.035, -0.06, 0.3);
  B(prep, 0.1, 0.02, 0.03, dark, 0.27, 0.03, -0.1, 0.3);
  ctx.place(item(prep, { vocab: "kitchen", block: false, noBlob: true }), 0.35, -0.3, -0.15, { y: IY });
  // Schale mit Tomaten, Brot, Kräuter
  const bowl = group();
  M(G.lathe("kbowl", [[0, 0], [0.12, 0.0], [0.16, 0.08], [0.15, 0.09], [0.11, 0.02], [0, 0.02]], 32), cream, [0, 0, 0], undefined, bowl);
  for (let k = 0; k < 5; k++) M(G.sph(0.045, 12, 10), mat("#d9553e"), [Math.cos(k * 1.3) * 0.06, 0.08, Math.sin(k * 1.3) * 0.06], undefined, bowl);
  ctx.place(item(bowl, { vocab: "kitchen", block: false, noBlob: true }), -1.05, -0.7, 0, { y: IY });
  const bread = group();
  RB(bread, 0.32, 0.12, 0.16, 0.06, mat("#c9924f"), 0, 0, 0);
  ctx.place(item(bread, { vocab: "kitchen", block: false, noBlob: true }), 0.75, -0.8, 0.3, { y: IY });
  // Teller mit Glocke (serviert)
  const plate = group();
  C(plate, 0.2, 0.18, 0.02, cream, 0, 0, 0, 36);
  M(new THREE.SphereGeometry(0.17, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), steel, [0, 0.02, 0], undefined, plate);
  M(G.sph(0.025, 10, 8), steelDark, [0, 0.2, 0], undefined, plate);
  ctx.place(item(plate, { vocab: "kitchen", block: false, noBlob: true }), 0.85, -0.35, 0, { y: IY });
  KITCHEN_ANCHORS.plate = [0.85, IY + 0.25, -0.35];
  // Tassen
  cup(ctx.root, 0.45, IY, -0.25, cream);

  // Hocker seitlich an der Insel
  ctx.place(item(barStool({ shell: oak, frame: dark, h: 0.64 }), { vocab: "stool" }), 1.65, -0.45, -0.4);

  // Pflanze, Lampen
  ctx.place(item(plantSnake(1.0, { pot: cream, leaf, seed: 4 }), { vocab: "plant" }), W / 2 - 0.4, 1.4, 0);
  // zwei grüne Hängelampen über der Insel (tief genug, dass sie im Bild sind)
  for (const x of [-1.15, 1.25]) {
    const l = group();
    rod(l, [0, 0, 0], [0, -0.62, 0], 0.005, dark, 6);
    M(G.lathe("klamp", [[0.0, 0.0], [0.04, 0.0], [0.17, -0.16], [0.17, -0.17], [0.0, -0.17]], 32), mat("#2f5d4f", { side: THREE.DoubleSide }), [0, -0.62, 0], undefined, l);
    M(G.circle(0.15, 24), ctx.bulb, [0, -0.785, 0], [Math.PI / 2, 0, 0], l, { soft: true, noShadow: true });
    ctx.place(item(l, { vocab: "pendantLamp", block: false, noBlob: true }), x, -0.6, 0, { y: H - 0.18 });
  }

  // ---- Arbeitsfläche hinten: Brotkasten, Utensilien, Messerblock, Kochbücher, Kräuter ----------
  const CT = 0.92;
  const CZ = BZ + 0.3;
  const counter = group();
  // Brotkasten
  RB(counter, 0.42, 0.22, 0.28, 0.04, oak, -3.12, CT, CZ);
  B(counter, 0.4, 0.012, 0.01, oakDark, -3.12, CT + 0.15, CZ + 0.142);
  RB(counter, 0.08, 0.02, 0.02, 0.008, dark, -3.12, CT + 0.07, CZ + 0.145);
  // Steinguttopf mit Kochlöffeln
  C(counter, 0.07, 0.065, 0.17, cream, -2.62, CT, CZ + 0.02, 20);
  for (let k = 0; k < 5; k++) {
    const a = (k - 2) * 0.22;
    const top: V3 = [-2.62 + Math.sin(a) * 0.17, CT + 0.42, CZ + 0.02 + (k % 2 ? 0.03 : -0.02)];
    rod(counter, [-2.62, CT + 0.1, CZ + 0.02], top, 0.008, k % 2 ? oak : steelDark, 6);
    M(G.sph(0.03, 10, 8), k % 2 ? oak : steelDark, top, undefined, counter, { scale: [1, 1.3, 0.5] });
  }
  // Messerblock
  const kb = group(counter, [-2.25, CT, CZ]);
  kb.rotation.x = 0;
  RB(kb, 0.14, 0.24, 0.2, 0.02, oakDark, 0, 0, 0);
  for (let k = 0; k < 4; k++) B(kb, 0.022, 0.09, 0.03, dark, -0.045 + k * 0.03, 0.24, -0.03 + (k % 2) * 0.03);
  // Kochbücher
  const bookCols = ["#c9614a", "#2f5d4f", "#e7c85a", "#F26A21", "#7a5a43"];
  for (let k = 0; k < 5; k++) B(counter, 0.045, 0.24 - (k % 3) * 0.025, 0.18, mat(bookCols[k]), -1.98 + k * 0.05, CT, CZ - 0.05);
  B(counter, 0.045, 0.22, 0.17, mat("#d9b58a"), -1.72, CT + 0.02, CZ - 0.05, -0.3);
  // Rührmaschine in Orange neben dem Herd
  const mix = group(counter, [2.2, CT, CZ + 0.02]);
  RB(mix, 0.2, 0.05, 0.3, 0.02, orange, 0, 0, 0.02);
  RB(mix, 0.09, 0.32, 0.09, 0.03, orange, 0, 0.04, -0.09);
  RB(mix, 0.13, 0.11, 0.32, 0.05, orange, 0, 0.3, 0.0);
  M(G.lathe("kmixbowl", [[0, 0], [0.06, 0], [0.11, 0.1], [0.115, 0.17], [0.105, 0.17], [0, 0.02]], 28), steel, [0, 0.05, 0.05], undefined, mix);
  // Obstschale
  M(G.lathe("kfruit", [[0, 0], [0.1, 0.0], [0.15, 0.06], [0.14, 0.07], [0.09, 0.015], [0, 0.015]], 28), cream, [1.85, CT, CZ + 0.05], undefined, counter);
  for (let k = 0; k < 4; k++) M(G.sph(0.04, 12, 10), mat(["#e7c85a", "#8fb070", "#d9553e", "#e7c85a"][k]), [1.85 + Math.cos(k * 1.6) * 0.05, CT + 0.07, CZ + 0.05 + Math.sin(k * 1.6) * 0.05], undefined, counter);
  ctx.place(item(bake(counter), { vocab: "kitchen", block: false, noBlob: true }), 0, 0, 0);
  for (const [x, k] of [
    [-1.62, 0],
    [-3.45, 1],
  ] as [number, number][]) {
    const p = plantSmall({ pot: [orange, cream][k], leaf, seed: 9 + k, s: 0.8 });
    ctx.place(item(p, { vocab: "plant", block: false, noBlob: true }), x, CZ + 0.02, 0, { y: CT });
  }

  // ---- Wand: Bord mit Büchern und Hängepflanze über der Tafel, Uhr und Kupferpfannen rechts ----
  const wall = group();
  B(wall, 1.3, 0.035, 0.22, oak, -2.5, 2.66, BZ + 0.11);
  for (const x of [-3.0, -2.0]) B(wall, 0.025, 0.1, 0.16, dark, x, 2.57, BZ + 0.09);
  for (let k = 0; k < 7; k++) B(wall, 0.04, 0.2 - (k % 3) * 0.03, 0.16, mat(bookCols[(k + 2) % 5]), -2.95 + k * 0.045, 2.695, BZ + 0.1);
  vase(wall, -2.1, 2.695, BZ + 0.1, cream, 0.9);
  // Uhr
  const clockFace = canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = "#fbf6ea";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#2b2522";
      g.lineCap = "round";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.lineWidth = i % 3 ? 4 : 9;
        g.beginPath();
        g.moveTo(w / 2 + Math.sin(a) * w * 0.36, h / 2 - Math.cos(a) * h * 0.36);
        g.lineTo(w / 2 + Math.sin(a) * w * 0.44, h / 2 - Math.cos(a) * h * 0.44);
        g.stroke();
      }
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(w / 2, h / 2);
      g.lineTo(w / 2 + w * 0.2, h / 2 - h * 0.08);
      g.stroke();
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(w / 2, h / 2);
      g.lineTo(w / 2 - w * 0.05, h / 2 - h * 0.34);
      g.stroke();
      g.strokeStyle = "#F26A21";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(w / 2, h / 2);
      g.lineTo(w / 2 + w * 0.12, h / 2 + h * 0.3);
      g.stroke();
    },
    { wrap: false },
  );
  M(G.circle(0.17, 40), mat("#ffffff", { map: clockFace }), [2.68, 2.62, BZ + 0.035], undefined, wall, { noShadow: true });
  M(G.torus(0.175, 0.022, 10, 48), dark, [2.68, 2.62, BZ + 0.03], undefined, wall);
  // Kupferpfannen an einer Stange
  rod(wall, [1.95, 2.12, BZ + 0.07], [2.65, 2.12, BZ + 0.07], 0.012, dark, 8);
  for (let k = 0; k < 3; k++) {
    const x = 2.07 + k * 0.24;
    const r = [0.1, 0.13, 0.085][k];
    rod(wall, [x, 2.12, BZ + 0.07], [x, 2.0 - r * 0.1, BZ + 0.075], 0.006, dark, 4);
    rod(wall, [x, 1.98, BZ + 0.08], [x, 1.84 - r * 0.2, BZ + 0.085], 0.012, copper, 6);
    M(G.cyl(r, r * 0.88, 0.045, 28), copper, [x, 1.8 - r * 1.2, BZ + 0.09], [Math.PI / 2, 0, 0], wall);
  }
  ctx.place(item(bake(wall), { vocab: "kitchen", block: false, noBlob: true }), 0, 0, 0);

  // Pfeffermühle und Salz auf der Insel
  C(ctx.root, 0.03, 0.035, 0.2, oakDark, -0.24, IY, -0.2, 14);
  M(G.sph(0.03, 10, 8), oakDark, [-0.24, IY + 0.21, -0.2], undefined, ctx.root);
  C(ctx.root, 0.04, 0.04, 0.07, cream, -0.24, IY, -0.04, 16);
  ctx.lampLight([-0.1, 2.1, -0.3]);
  ctx.lampLight([0.6, 2.2, -1.8]);

  // ---- Lenguini hinter der Insel (auf einem Tritt) ------------------------------------------
  const step = group();
  B(step, 1.2, 0.42, 0.6, oakDark, 0, 0, 0);
  ctx.place(item(step, { vocab: "kitchen", block: false, noBlob: true }), 0.15, -1.45, 0);
  ctx.tutor({ x: 0.15, z: -1.45, ry: -0.08, pose: "stand", y: 0.42, prop: "spoon" });
  KITCHEN_ANCHORS.head = [0.15, 0.42 + 1.22, -1.4];
  void glow;

  skyDome(ctx);
  const glass = ctx.glass as THREE.MeshBasicMaterial;
  glass.transparent = true;
  glass.opacity = 0.06;
  glass.depthWrite = false;
  ctx.zone({ x0: -W / 2 + 0.3, z0: -D / 2 + 0.7, x1: W / 2 - 0.3, z1: D / 2 - 0.3, level: 0, y: 0 });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 0.1, z: 2.55, yaw: 0, pitch: -0.05 },
    sunAz: Math.PI - 0.2,
    defaults: { wall: "#f3ebdd", floor: "fischgrat", accent: "#F26A21", light: "mittag" },
    far: 1900,
  };
};
