import * as THREE from "three";
import { B, G, M, group, item, mat, glow, rod, tube, bakeStatic, trackMat, type V3 } from "../kit";
import { shell, door, mount, type Opening } from "../architecture";
import { barStool } from "../furniture";
import { model } from "../models";
import { potted, prop } from "./common";
import { canvasPrint } from "../props";
import { curvedSofa, glassTable, terrarium, floatingPlanter, ideaPedestal, telescope, livingWall, modelTable } from "../props-future";
import { skyDome } from "./outside";
import { backdrop, type BackdropSpec } from "../backdrop";
import { cityMapTexture, riverResin, CELL } from "../city-pieces";
import { COLS, ROWS } from "../../city";
import { quality } from "../quality";
import type { RoomBuilder } from "../ctx";
import { mobileWhiteboard, boardView, BOARD_ASPECT, besideBoard } from "../props-board";
import { roomShelf, shelfView } from "../props-shelf";
import { fotoArt } from "../walls";
import { MINI_ARC, miniatureArc } from "../props-miniatures";

/**
 * D – Stadt der Zukunft: Labor-Pavillon hoch über der Stadt nach den Vorlagen – gläsernes Gewölbe
 * mit weißen Stahlbögen, Blick auf eine Skyline mit Gärten und schwebenden Inseln, weiße
 * geschwungene Sofas, Glastische, hängende Terrarien, lebende Wand. In der Mitte das Stadtmodell,
 * an dem Lenguini steht: Bausteine verschieben, drehen, ersetzen – die Anzeigen rechnen mit.
 */
/** Fernsicht: gebackenes Panorama der Stadt 94,5 m unter dem Labor (Szene: bake/scenes.ts) */
export const ZUKUNFT_GROUND = -94.5;
export const ZUKUNFT_SUN_AZ = -Math.PI / 2 + 0.5;
const deg = Math.PI / 180;
export const ZUKUNFT_VIEW: BackdropSpec = {
  name: "zukunft",
  center: [0, 1.62, 0],
  az: [135 * deg, 220 * deg],
  el: [-62 * deg, 34 * deg],
  ground: ZUKUNFT_GROUND,
  groundRect: [-420, -420, 420, 420],
  radius: 400,
  vocab: "skyscraper",
};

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
  const glassM = trackMat(new THREE.MeshBasicMaterial({ color: "#e9f1f3", transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide }));
  const glassTint = trackMat(new THREE.MeshBasicMaterial({ color: "#dfe9ec", transparent: true, opacity: 0.18, depthWrite: false }));
  // die Scheiben tönen nur: nachts dunkel, sonst läge ein grauer Schleier vor der Stadt
  ctx.onMood((id) => {
    glassTint.color.set(id === "nacht" ? "#12171f" : id === "abend" ? "#a8968f" : "#dfe9ec");
    glassM.color.set(id === "nacht" ? "#0c1016" : id === "abend" ? "#c9b3a8" : "#e9f1f3");
  });

  // Flache Decke nur über dem hinteren Teil, mit Lichtringen
  const ceil = group();
  B(ceil, W + 0.6, 0.25, D / 2 + VR + 0.3, mat("#f7f4ee"), 0, H, (D / 2 + 0.3 + (-D / 2 + VR)) / 2);
  bakeStatic(ceil, 3);
  item(ceil, { vocab: "ceiling", block: false, noBlob: true });
  ctx.root.add(ceil);
  // Langfeldleuchten (Aluprofil mit Opalabdeckung) an zwei Seilen
  const linear = (x: number, y: number, z: number, len: number, drop: number) => {
    const l = group();
    B(l, len, 0.05, 0.09, chrome, 0, 0, 0);
    B(l, len - 0.02, 0.006, 0.07, ctx.bulb, 0, -0.004, 0);
    for (const s of [-1, 1]) rod(l, [s * len * 0.38, 0.05, 0], [s * len * 0.38, drop, 0], 0.003, dark, 4);
    l.position.set(x, y, z);
    ctx.root.add(item(l, { vocab: "pendantLamp", block: false, noBlob: true }));
  };
  for (const x of [-3.2, 3.2]) linear(x, H - 0.9, 1.8, 2.2, 0.85);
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

  // Die Stadt unten: Straßen, Fluss, Parks, Küste, Hochhäuser – Himmel mit Wolken und Bergen
  skyDome(ctx);
  const SUN_AZ = ZUKUNFT_SUN_AZ;
  backdrop(ctx, ZUKUNFT_VIEW);

  // Stadtmodell in der Mitte
  const tableH = 0.86;
  const mapW = COLS * CELL + 0.4;
  const mapD = ROWS * CELL + 0.4;
  const table = item(modelTable(3.1, 2.2, tableH, { top: white, base: white, led: white, map: mat("#ffffff", { map: cityMapTexture(t) }) }, mapW, mapD), { vocab: "cityModel" });
  const river = riverResin();
  river.position.y = tableH + 0.001;
  table.add(river);
  ctx.place(table, 0, 0.3, 0);
  ctx.city({ x: 0, z: 0.3, y: tableH + 0.002, ry: 0 });
  // stage: Ausschnitt um den Blickpunkt (m), der im Projektmodus genau ins freie Feld passt
  ctx.spot("modell", table, { eye: [0.0, 2.35, 2.6], look: [0, tableH, 0.2], stage: { h: 1.9, w: 3.75 } });
  // Arbeitsleuchte über dem Modell (hängt vom Gewölbe)
  linear(0, 2.75, 0.3, 2.6, 2.2);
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
  prop(ctx, "potted_plant_04", "plant", [lx + 0.16, 0.4, lz - 0.1], 0.5, { scale: 0.85 });
  prop(ctx, "binder_notebook", "notebook", [lx - 0.18, 0.4, lz + 0.14], 0.7, { part: 1 });
  const rug = group();
  M(G.circle(2.3, 64), mat("#e6e0d6", { surf: "rug" }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), lx, lz, 0);

  // Schwebende Pflanzinseln und hängende Terrarien
  // kleiner Garten: Bäumchen, Farne und Blattpflanzen
  const garden = (r: number, seed: number) => {
    const g = group();
    g.add(model("pachira_aquatica_01", { part: seed % 2 ? 0 : 1, scale: r * (seed % 2 ? 1.15 : 0.82), y: 0.02, ry: seed }));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + seed;
      g.add(model(k % 2 ? "fern_02" : "calathea_orbifolia_01", { part: k % 2 ? 1 : 2, scale: r * (k % 2 ? 0.75 : 0.95), x: Math.cos(a) * r * 0.55, z: Math.sin(a) * r * 0.55, y: 0.02, ry: a * 2 }));
    }
    return g;
  };
  for (const [x, y, z, r, seed] of [
    [-5.6, 3.3, -4.4, 0.85, 3],
    [3.6, 3.9, -4.7, 0.7, 4],
    [6.3, 2.8, -3.4, 0.6, 5],
  ] as [number, number, number, number, number][])
    ctx.place(item(floatingPlanter(r, { body: white, soil, leaf, stem, glow: orangeGlow }, seed, garden(r, seed)), { vocab: "plant", block: false, noBlob: true }), x, z, seed, { y });
  for (const [x, z, drop, r] of [
    [-2.4, -2.3, 2.5, 0.22],
    [-1.5, -2.0, 3.0, 0.17],
    [2.3, -2.4, 2.7, 0.2],
  ] as [number, number, number, number][])
    ctx.place(item(terrarium(r, drop, { glass: glassTint, cable: dark, leaf, soil }, model("fern_02", { part: 0, scale: r * 2.3 })), { vocab: "terrarium", block: false, noBlob: true }), x, z, 0, { y: H - 0.02 });

  // Fernrohr an der Glasfront
  const scope = item(telescope({ body: white, brass: mat("#c9a35a"), legs: chrome }), { vocab: "telescope" });
  ctx.place(scope, 4.6, -4.75, 0.35);
  ctx.spot("fernrohr", scope, { eye: [3.75, 1.62, -2.75], look: [4.9, 1.25, -5.6] });

  // Sieben Städte, die etwas Neues gewagt haben, als Miniaturmodelle auf einem schwebenden Bogen
  // (dort, wo früher die Glastafel stand). Ursprung = Standpunkt der Betrachter, Bogen nach Nordwest.
  const MX = -3.03;
  const MZ = -2.16;
  const MRY = 0.95;
  const minis = item(miniatureArc(t, { white, chrome }), { vocab: "scaleModel", block: false });
  ctx.place(minis, MX, MZ, MRY);
  /** Punkt auf dem Bogen (Abstand r vom Standpunkt, Winkel th) in Raumkoordinaten */
  const amBogen = (r: number, th: number): [number, number] => {
    const ax = r * Math.sin(th);
    const az = -r * Math.cos(th);
    return [MX + ax * Math.cos(MRY) + az * Math.sin(MRY), MZ - ax * Math.sin(MRY) + az * Math.cos(MRY)];
  };
  const [mex, mez] = amBogen(-0.6, 0);
  const [mlx, mlz] = amBogen(MINI_ARC.r, 0);
  ctx.spot("miniaturen", minis, { eye: [mex, 1.62, mez], look: [mlx, 0.95, mlz] });
  for (let i = 0; i <= 8; i++) {
    const [x, z] = amBogen(MINI_ARC.r, -MINI_ARC.a + (i / 8) * 2 * MINI_ARC.a);
    ctx.block(x - 0.24, z - 0.24, x + 0.24, z + 0.24);
  }

  // Ideenlabor
  const lab = item(ideaPedestal({ body: white, glow: glow("#ffe4c2", { hdr: 0.9 }), ring: chrome, beam: glassTint }), { vocab: "invention" });
  ctx.place(lab, 4.6, -1.0, 0);
  ctx.spot("labor", lab, { eye: [3.5, 1.62, 0.95], look: [4.6, 1.3, -1.0] });
  ctx.lampLight([4.6, 1.9, -1.0]);

  // Lebende Wand (Ost) mit Pflanztrog, große Bäume, Bild, Schild
  const gw = item(livingWall(7.0, 3.2, { frame: white, soil: mat("#26301f", { surf: "rubber" }) }, quality().tier === "phone" ? 0.4 : 1), { vocab: "greenWall", block: false, noBlob: true });
  mount(ctx.root, gw, S, "e", 1.6, 0.45, 0.0);
  const trough = group();
  B(trough, 7.0, 0.42, 0.42, white, 0, 0, 0);
  B(trough, 6.9, 0.02, 0.36, soil, 0, 0.4, 0);
  mount(ctx.root, item(trough, { vocab: "plant" }), S, "e", 1.6, 0, 0.24);
  for (const [x, z, h, seed] of [
    [-2.0, -5.15, 3.4, 11],
    [7.1, -5.1, 3.2, 12],
    [7.0, 5.0, 2.8, 13],
    [-7.0, -0.2, 2.6, 14],
  ] as [number, number, number, number][])
    ctx.place(item(potted("pachira_aquatica_01", seed % 2 ? 1 : 0, { pot: white, w: 0.62, h: 0.56, scale: ((h - 0.5) / 1.9) * (seed % 2 ? 1 : 1.35) }), { vocab: "plant", movable: true, id: `baum-${seed}` }), x, z, seed);
  // Südwand über der Lounge: zwei rahmenlose Drucke als Paar, beide 1,6 m hoch, 0,36 m Fuge
  const art = canvasPrint(2.33, 1.6, { art: ctx.artSlot(2.33 / 1.6, 8, "jewel"), edge: steel });
  mount(ctx.root, item(art, { vocab: "painting", block: false, noBlob: true }), S, "s", -4.485, 2.0, 0.0);
  const art2 = canvasPrint(2.84, 1.6, { art: fotoArt(ctx, "modellstadt"), edge: steel });
  mount(ctx.root, item(art2, { vocab: "painting", block: false, noBlob: true }), S, "s", -1.54, 2.0, 0.0);
  const sign = group();
  B(sign, 1.5, 0.42, 0.02, dark, 0, 0, 0.01);
  M(G.plane(1.46, 0.38), ctx.signSlot(1.46 / 0.38), [0, 0.21, 0.021], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), S, "s", 1.7, 1.75, 0.0);

  // Whiteboard: angeklickt öffnet sich das digitale Whiteboard des Raums
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT, { glow: 0.34 }), { frame: mat("#e8eaec"), dark: mat("#9aa3a8") }), { vocab: "whiteboard" });
  ctx.place(wb, 2.2, -3.4, -0.21);
  ctx.spot("whiteboard", wb, boardView(2.2, -3.4, -0.21));

  // Bücherregal: angeklickt öffnet sich das Regal mit den Texten des Raums (Google Drive)
  const [shX, shZ] = besideBoard(2.2, -3.4, -0.21, -1.7);
  const shelf = item(roomShelf("zukunft"), { vocab: "shelf" });
  ctx.place(shelf, shX, shZ, -0.21);
  ctx.spot("shelf", shelf, shelfView(shX, shZ, -0.21));

  ctx.zone({ x0: -W / 2 + 0.4, z0: -D / 2 + 0.55, x1: W / 2 - 0.4, z1: D / 2 - 0.35, level: 0, y: 0 });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 0.35, z: 5.15, yaw: 0.02, pitch: 0.0 },
    sunAz: SUN_AZ,
    defaults: { wall: "#f4f1ec", floor: "eiche", accent: "#F26A21", light: "mittag" },
    exposure: 1.0,
    moods: { nacht: { exp: 1.15, lamp: 9 } },
    fog: { color: "#c3d0de", near: 220, far: 2600, byMood: { abend: "#b58d93", nacht: "#0f1730" } },
    far: 1900,
  };
};
