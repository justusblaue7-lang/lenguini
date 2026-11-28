import * as THREE from "three";
import { B, G, M, group, item, mat, glow, tube, bakeStatic, trackMat, LAYER_SOFT, type V3 } from "../kit";
import { shell, door, mount, type Opening } from "../architecture";
import { plantFig, barStool } from "../furniture";
import { picture, wallBoard } from "../props";
import { curvedSofa, glassTable, terrarium, floatingPlanter, ideaPedestal, telescope, glassBoard, glassNotesTexture, greenWallTexture, modelTable, airTaxi, skyline } from "../props-future";
import { cityMapTexture, CELL } from "../city-pieces";
import { COLS, ROWS } from "../../city";
import { canvasTex } from "../textures";
import type { RoomBuilder } from "../ctx";

/**
 * D – Stadt der Zukunft: Labor-Pavillon hoch über der Stadt nach den Vorlagen – gläsernes Gewölbe
 * mit weißen Stahlbögen, Blick auf eine Skyline mit Gärten und schwebenden Inseln, weiße
 * geschwungene Sofas, Glastische, hängende Terrarien, lebende Wand. In der Mitte das Stadtmodell,
 * an dem Lenguini steht: Bausteine verschieben, drehen, ersetzen – die Anzeigen rechnen mit.
 */
export const buildZukunft: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 16;
  const D = 12;
  const H = 6.5;
  const VR = 3.0;
  const SPRING = H - VR;
  const S = { w: W, d: D };
  const winZ = [-1.5, 1.4, 4.3];
  const openings: Opening[] = [
    { side: "n", at: 0, w: W + 1.2, y0: 0, y1: H },
    ...winZ.map((z) => ({ side: "w" as const, at: z, w: 1.8, y0: 0.3, y1: 5.2 })),
    { side: "s", at: 5.2, w: 1.4, y0: 0, y1: 2.6 },
  ];
  const sh = shell({ w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling: mat("#f7f4ee"), wallTile: 3 });
  sh.group.remove(sh.ceiling);
  ctx.root.add(sh.group);

  const white = mat("#f7f4ee");
  const steel = mat("#eceae6");
  const chrome = mat("#c9cdd0");
  const dark = mat("#2b2522");
  const leaf = mat("#6f8a5c", { side: THREE.DoubleSide });
  const stem = mat("#6b4e3d");
  const soil = mat("#5a4434");
  const orangeGlow = glow("#ffb27a", { hdr: 1.6 });
  const glassM = trackMat(new THREE.MeshBasicMaterial({ color: "#e9f1f3", transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
  const glassTint = trackMat(new THREE.MeshBasicMaterial({ color: "#dfe9ec", transparent: true, opacity: 0.32, depthWrite: false }));

  // Flache Decke nur über dem hinteren Teil, mit Lichtringen
  const ceil = group();
  B(ceil, W + 0.6, 0.25, D / 2 + VR + 0.3, mat("#f7f4ee"), 0, H, (D / 2 + 0.3 + (-D / 2 + VR)) / 2);
  bakeStatic(ceil, 3);
  item(ceil, { vocab: "ceiling", block: false, noBlob: true });
  ctx.root.add(ceil);
  for (const x of [-3.2, 3.2]) {
    const ring = group();
    M(G.torus(1.25, 0.05, 8, 72), orangeGlow, [0, 0, 0], [Math.PI / 2, 0, 0], ring, { soft: true });
    M(G.torus(1.25, 0.09, 8, 72), white, [0, 0.04, 0], [Math.PI / 2, 0, 0], ring);
    ring.position.set(x, H - 0.06, 1.8);
    ctx.root.add(item(ring, { vocab: "ceiling", block: false, noBlob: true }));
  }
  ctx.lampLight([-3.2, H - 0.6, 1.8]);
  ctx.lampLight([3.2, H - 0.6, 1.8]);

  // Glasfront und Gewölbe mit Stahlbögen
  const vault = group();
  M(G.plane(W, SPRING), glassM, [0, SPRING / 2, -D / 2], undefined, vault, { soft: true, noShadow: true, noPick: true });
  const vg = G.custom(`vault-${W}-${VR}`, () => {
    const geo = new THREE.BufferGeometry();
    const segA = 28;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segA; i++) {
      const a = (i / segA) * (Math.PI / 2);
      const y = SPRING + Math.sin(a) * VR;
      const z = -D / 2 + VR - Math.cos(a) * VR;
      pos.push(-W / 2, y, z, W / 2, y, z);
      if (i < segA) idx.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
  M(vg, glassM, [0, 0, 0], undefined, vault, { soft: true, noShadow: true, noPick: true });
  for (let x = -W / 2 + 0.05; x <= W / 2; x += 2.0) {
    const pts: V3[] = [[x, 0, -D / 2], [x, SPRING * 0.5, -D / 2], [x, SPRING, -D / 2]];
    for (let k = 1; k <= 8; k++) {
      const a = (k / 8) * (Math.PI / 2);
      pts.push([x, SPRING + Math.sin(a) * VR, -D / 2 + VR - Math.cos(a) * VR]);
    }
    pts.push([x, H, -D / 2 + VR + 0.4]);
    M(tube(`rib-${VR}-${D}`, pts.map(([, y, z]) => [0, y, z] as V3), 0.075, 64), steel, [x, 0, 0], undefined, vault);
  }
  for (const y of [0.06, 1.1, SPRING]) M(G.box(W, 0.07, 0.09), steel, [0, y, -D / 2], undefined, vault);
  for (const a of [Math.PI / 6, Math.PI / 3]) M(G.box(W, 0.06, 0.08), steel, [0, SPRING + Math.sin(a) * VR, -D / 2 + VR - Math.cos(a) * VR], [-a, 0, 0], vault);
  item(vault, { vocab: "window", block: false, noBlob: true });
  ctx.root.add(vault);

  // Westfenster mit schrägen Lamellen
  for (const z of winZ) {
    const wg = group();
    M(G.plane(1.8, 4.9), glassTint, [0, 2.45, -0.05], undefined, wg, { soft: true, noShadow: true, noPick: true });
    for (const s of [-1, 1]) B(wg, 0.06, 4.9, 0.12, steel, s * 0.9, 0, -0.06);
    mount(ctx.root, item(wg, { vocab: "window", block: false, noBlob: true }), S, "w", z, 0.3, 0);
  }
  for (const z of [-3.1, 0, 2.85, 5.6]) {
    const fin = group();
    M(G.box(0.08, 5.6, 0.7), white, [0, 2.8, 0.35], [0, 0, 0.08], fin);
    mount(ctx.root, item(fin, { vocab: "wall", block: false, noBlob: true }), S, "w", z, 0, 0);
  }
  mount(ctx.root, door(1.4, 2.6, { frame: steel, leaf: white, handle: chrome, double: true }), S, "s", 5.2, 0);

  // Skyline mit Himmel (Farbe folgt der Stimmung)
  const skyTex = { day: skyTexture("day"), dusk: skyTexture("dusk"), night: skyTexture("night") };
  const skyMat = trackMat(new THREE.MeshBasicMaterial({ map: skyTex.day, side: THREE.BackSide, fog: false, depthWrite: false }));
  const sky = new THREE.Mesh(new THREE.SphereGeometry(78, 40, 20), skyMat);
  sky.layers.set(LAYER_SOFT);
  sky.userData.noPick = true;
  sky.renderOrder = -10;
  sky.position.set(0, 0, 0);
  ctx.root.add(sky);
  ctx.onMood((id) => {
    skyMat.map = id === "nacht" ? skyTex.night : id === "abend" ? skyTex.dusk : skyTex.day;
    skyMat.needsUpdate = true;
  });
  const city = skyline({
    white: mat("#eeeae2"),
    glass: mat("#aebdc4"),
    grey: mat("#8d979c"),
    green: mat("#86a670"),
    leaf: mat("#729462"),
    accent: ctx.accent,
    ground: mat("#cfd3c4"),
    glow: orangeGlow,
  });
  city.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = false;
  });
  ctx.root.add(item(city, { vocab: "skyscraper", block: false, noBlob: true }));
  for (const [x, y, z, ry, s] of [
    [-14, 4, -32, 0.6, 1],
    [19, 9, -48, -0.4, 1.2],
    [6, 1.5, -21, 0.2, 0.7],
  ] as [number, number, number, number, number][]) {
    const taxi = airTaxi({ body: mat("#f7f4ee"), glass: mat("#3a4650"), ring: dark, accent: ctx.accent });
    taxi.position.set(x, y, z);
    taxi.rotation.y = ry;
    taxi.scale.setScalar(s);
    ctx.root.add(item(taxi, { vocab: "drone", block: false, noBlob: true }));
  }

  // Stadtmodell in der Mitte
  const tableH = 0.86;
  const mapW = COLS * CELL + 0.4;
  const mapD = ROWS * CELL + 0.4;
  const table = item(modelTable(3.1, 2.2, tableH, { top: white, base: white, led: orangeGlow, map: mat("#ffffff", { map: cityMapTexture(t) }) }, mapW, mapD), { vocab: "cityModel" });
  ctx.place(table, 0, 0.3, 0);
  ctx.city({ x: 0, z: 0.3, y: tableH + 0.002, ry: 0 });
  ctx.spot("modell", table, { eye: [0.0, 2.35, 2.6], look: [0, tableH, 0.2] });
  // Hologrammring über dem Modell
  const holo = group();
  M(G.torus(1.15, 0.012, 8, 96), orangeGlow, [0, 0, 0], [Math.PI / 2, 0, 0], holo, { soft: true });
  M(G.torus(0.92, 0.008, 8, 96), orangeGlow, [0, 0.08, 0], [Math.PI / 2 + 0.06, 0, 0], holo, { soft: true });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    M(G.sph(0.03, 10, 8), orangeGlow, [Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15], undefined, holo, { soft: true });
  }
  holo.position.set(0, 2.55, 0.3);
  ctx.root.add(item(holo, { vocab: "hologram", block: false, noBlob: true }));
  ctx.lampLight([0, 2.4, 0.3]);
  for (const [x, z, r] of [
    [-1.0, -1.15, 0.2],
    [1.0, -1.15, -0.2],
  ] as [number, number, number][])
    ctx.place(item(barStool({ shell: white, frame: chrome, h: 0.68 }), { vocab: "stool", movable: true, id: `modell-hocker-${x}` }), x, z, r);
  // Lenguini am Modelltisch
  ctx.tutor({ x: 1.95, z: 1.75, ry: -0.42, pose: "stand" });

  // Lounge am Westfenster: zwei geschwungene Sofas um einen Glastisch
  const lx = -4.9;
  const lz = 2.5;
  ctx.place(item(curvedSofa(1.2, 2.2, { fabric: white, base: chrome }, -Math.PI / 2 - 1.1), { vocab: "sofa", movable: true, id: "sofa-west" }), lx, lz, 0);
  ctx.place(item(curvedSofa(1.2, 1.3, { fabric: white, base: chrome }, Math.PI / 2 - 0.65), { vocab: "sofa", movable: true, id: "sofa-ost" }), lx, lz, 0);
  ctx.place(item(glassTable(0.55, 0.4, { glass: glassTint, metal: chrome, base: white }), { vocab: "coffeeTable", movable: true, id: "glastisch" }), lx, lz, 0);
  const rug = group();
  M(G.circle(2.3, 64), mat("#ece6dc"), [0, 0.004, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), lx, lz, 0);

  // Schwebende Pflanzinseln und hängende Terrarien
  for (const [x, y, z, r, seed] of [
    [-5.6, 3.3, -4.4, 0.85, 3],
    [3.6, 3.9, -4.7, 0.7, 4],
    [6.3, 2.8, -3.4, 0.6, 5],
  ] as [number, number, number, number, number][])
    ctx.place(item(floatingPlanter(r, { body: white, soil, leaf, stem, glow: orangeGlow }, seed), { vocab: "plant", block: false, noBlob: true }), x, z, seed, { y });
  for (const [x, z, drop, r] of [
    [-2.4, -2.3, 2.5, 0.22],
    [-1.5, -2.0, 3.0, 0.17],
    [2.3, -2.4, 2.7, 0.2],
  ] as [number, number, number, number][])
    ctx.place(item(terrarium(r, drop, { glass: glassTint, cable: dark, leaf, soil }), { vocab: "terrarium", block: false, noBlob: true }), x, z, 0, { y: H - 0.02 });

  // Fernrohr an der Glasfront
  const scope = item(telescope({ body: white, brass: mat("#c9a35a"), legs: chrome }), { vocab: "telescope" });
  ctx.place(scope, 4.6, -4.75, 0.35);
  ctx.spot("fernrohr", scope, { eye: [3.75, 1.62, -2.75], look: [4.9, 1.25, -5.6] });

  // Problemwand aus Glas
  const board = item(glassBoard(2.2, 1.35, glassNotesTexture(t), { frame: chrome, glass: glassTint }), { vocab: "glassBoard" });
  ctx.place(board, -4.7, -3.3, 0.95);
  ctx.spot("probleme", board, { eye: [-2.95, 1.62, -2.05], look: [-4.7, 1.2, -3.3] });

  // Ideenlabor
  const lab = item(ideaPedestal({ body: white, glow: orangeGlow, ring: chrome, beam: trackMat(new THREE.MeshBasicMaterial({ color: "#ffcf9e", transparent: true, opacity: 0.16, depthWrite: false })) }), { vocab: "invention" });
  ctx.place(lab, 4.6, -1.0, 0);
  ctx.spot("labor", lab, { eye: [3.5, 1.62, 0.95], look: [4.6, 1.3, -1.0] });
  ctx.lampLight([4.6, 1.9, -1.0]);

  // Lebende Wand (Ost) mit Pflanztrog, große Bäume, Bild, Schild
  const gw = item(wallBoard(7.0, 3.2, greenWallTexture(), { frame: white, depth: 0.1 }), { vocab: "greenWall", block: false, noBlob: true });
  mount(ctx.root, gw, S, "e", 1.6, 0.45, 0.0);
  const trough = group();
  B(trough, 7.0, 0.42, 0.42, white, 0, 0, 0);
  B(trough, 6.9, 0.02, 0.36, soil, 0, 0.4, 0);
  mount(ctx.root, item(trough, { vocab: "plant" }), S, "e", 1.6, 0, 0.24);
  for (const [x, z, h, seed] of [
    [-7.1, -5.0, 3.4, 11],
    [7.1, -5.1, 3.2, 12],
    [7.0, 5.0, 2.8, 13],
    [-7.0, -0.2, 2.6, 14],
  ] as [number, number, number, number][])
    ctx.place(item(plantFig(h, { pot: white, leaf, stem, seed }), { vocab: "plant", movable: true, id: `baum-${seed}` }), x, z, 0);
  const art = picture(1.6, 1.1, { frame: steel, art: ctx.artSlot(1.6 / 1.1, 2) });
  mount(ctx.root, item(art, { vocab: "painting", block: false, noBlob: true }), S, "s", -2.0, 1.55, 0.0);
  const sign = group();
  B(sign, 1.5, 0.42, 0.02, dark, 0, 0, 0.01);
  M(G.plane(1.46, 0.38), ctx.signSlot(1.46 / 0.38), [0, 0.21, 0.021], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), S, "s", 1.7, 1.75, 0.0);

  ctx.zone({ x0: -W / 2 + 0.4, z0: -D / 2 + 0.55, x1: W / 2 - 0.4, z1: D / 2 - 0.35, level: 0, y: 0 });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 0.35, z: 5.15, yaw: 0.02, pitch: 0.0 },
    sunAz: -Math.PI / 2 + 0.5,
    defaults: { wall: "#f4f1ec", floor: "eiche", accent: "#F26A21", light: "mittag" },
    exposure: 1.0,
    fog: { color: "#eef0ec", near: 32, far: 118, byMood: { abend: "#f3dcc4", nacht: "#2e3852" } },
    inkFade: [20, 85, 0.3],
  };
};

/** Himmel als Verlauf (Tag, Abend, Nacht) – auf der Innenseite einer großen Kugel. */
function skyTexture(kind: "day" | "dusk" | "night") {
  return canvasTex(
    64,
    512,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      if (kind === "day") {
        gr.addColorStop(0, "#d9e3e8");
        gr.addColorStop(0.45, "#eef0ee");
        gr.addColorStop(0.55, "#f6f1ea");
        gr.addColorStop(1, "#f3efe8");
      } else if (kind === "dusk") {
        gr.addColorStop(0, "#9fb0c6");
        gr.addColorStop(0.42, "#f0c9a6");
        gr.addColorStop(0.55, "#f5d9bd");
        gr.addColorStop(1, "#e9d6c4");
      } else {
        gr.addColorStop(0, "#141c30");
        gr.addColorStop(0.45, "#2a3654");
        gr.addColorStop(0.55, "#3b4866");
        gr.addColorStop(1, "#2a3146");
      }
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
    { wrap: false },
  );
}
