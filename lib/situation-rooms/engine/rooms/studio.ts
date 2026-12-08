import * as THREE from "three";
import { B, C, G, M, bake, group, item, mat, glow, rod, tube, trackMat, LAYER_SOFT, type V3 } from "../kit";
import { shell, door, mount, type Opening } from "../architecture";
import { arcLamp, tableLamp, pendantDome, plantSnake, shelving, desk, officeChair, table } from "../furniture";
import { model } from "../models";
import { piece, potted, prop } from "./common";
import { kitchenIsland, laptop, picture, wallClock, wallBoard, softbox, cup, sheet } from "../props";
import { documentTex, photoTexture, planks, wovenRug, canvasTex, SANS } from "../textures";
import {
  lightingGrid,
  standLight,
  cStand,
  sandbag,
  appleBox,
  butterfly,
  vFlat,
  cinemaCamera,
  dollyTrack,
  cameraDolly,
  jibCrane,
  boomMic,
  monitorCart,
  directorsChair,
  chairLabelTex,
  makeupStation,
  costumeRack,
  foldingScreen,
  flightCase,
  onAirSign,
  cableDrum,
  setFlat,
  greenCyc,
  greenTexture,
  studioWallTexture,
  wallpaperTexture,
  storyboardTexture,
  scriptCoverTexture,
  slateTexture,
  slate,
  slateStripes,
  scriptStack,
  craftTable,
} from "../props-studio";
import type { RoomBuilder } from "../ctx";
import { mobileWhiteboard, boardView, BOARD_ASPECT, besideBoard } from "../props-board";
import { roomShelf, shelfView } from "../props-shelf";

/**
 * E – Der nächste Netflix-Hit: Studiohalle mit gebautem Set. Im Licht steht eine Wohnung bei
 * Nacht (drei Kulissenwände, Fenster mit Nachtkulisse, Sofa, Schreibtisch, Küchenzeile), davor
 * Kamerawagen auf Schienen, Tonangel, Scheinwerfer, Flaggen, Aufheller. Links das Whiteboard des
 * Writers' Room, rechts der Greenscreen mit Kamerakran.
 * Vorn die Video Village – Lenguini im Regiestuhl, Monitore mit dem echten Kamerabild –,
 * Maske und Kostüm, Storyboard-Wand, Verpflegung, Transportkisten. Darüber das Lichtgitter.
 */
/** Kein Schattenwurf für eine ganze Gruppe (Rigging über den Lichtquellen). */
function noShadows(g: THREE.Object3D) {
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });
}

export const buildStudio: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 22;
  const D = 16;
  const H = 9;
  const S = { w: W, d: D };
  const openings: Opening[] = [
    { side: "s", at: -1.6, w: 2.6, y0: 0, y1: 3.4 },
    { side: "e", at: 4.6, w: 1.2, y0: 0, y1: 2.4 },
  ];
  ctx.wall.map = studioWallTexture();
  const sh = shell({ w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling: mat("#2a2523"), wallTile: 4.8, floorTile: 6 });
  // Das „Sonnenlicht“ ist hier das Licht aus dem Gitter: Hülle wirft keinen Schatten
  sh.group.remove(sh.ceiling);
  sh.walls.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = false;
  });
  ctx.root.add(sh.group);
  const ceil = group();
  M(G.box(W + 0.6, 0.25, D + 0.6), mat("#2a2523"), [0, H + 0.125, 0], undefined, ceil, { noShadow: true });
  ctx.root.add(item(ceil, { vocab: "ceiling", block: false, noBlob: true }));

  // Materialien
  const black = mat("#24201e");
  const alu = mat("#b7b4ae");
  const steel = mat("#6f6a66");
  const lens = glow("#fff1da", { hdr: 2.6 });
  const rig = { black, alu, lens };
  const cable = mat("#1b1817");
  const cloth = mat("#141211", { side: THREE.DoubleSide });
  const bag = mat("#8a6a3e");
  const strap = mat("#3b2c1f");
  const wood = mat("#c9a274");
  const plywood = mat("#d7bf98");
  const frame = mat("#b99868");
  const tire = mat("#2b2624");
  const cream = mat("#efe6d6");
  const white = mat("#f4f0ea");
  const orange = mat("#F26A21");
  const bagM = { bag, strap };

  // -------------------------------------------------------------------------
  // Set: Wohnung bei Nacht (Podest 0,25 m, drei Kulissenwände)
  // -------------------------------------------------------------------------
  const PY = 0.25;
  const px0 = -6.6;
  const px1 = 3.6;
  const pz0 = -6.8;
  const pz1 = -2.4;
  const platform = group();
  const setFloor = mat("#ffffff", { map: planks({ base: "#b98a5e", seed: 21, rows: 9, vary: 0.05 }) });
  B(platform, px1 - px0, PY - 0.02, pz1 - pz0, black, (px0 + px1) / 2, 0, (pz0 + pz1) / 2);
  B(platform, px1 - px0, 0.02, pz1 - pz0, setFloor, (px0 + px1) / 2, PY - 0.02, (pz0 + pz1) / 2);
  B(platform, px1 - px0 + 0.02, 0.05, 0.03, strap, (px0 + px1) / 2, PY - 0.05, pz1 + 0.005);
  bake(platform);
  ctx.root.add(item(platform, { vocab: "set", block: false, noBlob: true }));
  ctx.plan({ x0: px0, z0: pz0, x1: px1, z1: pz1, kind: "stage" });

  const paper = mat("#ffffff", { map: wallpaperTexture() });
  const flatM = { front: paper, back: plywood, frame, base: mat("#e9e2d6"), crown: mat("#e9e2d6"), bag, strap };
  const SH = 3.8;
  // Rückwand mit Fenster
  const backX = (px0 + px1) / 2;
  const winX = -1.0;
  const back = setFlat(px1 - px0, SH, flatM, { x: winX - backX, w: 3.0, y0: 0.85, y1: 3.0 }, false);
  // Sprossen und Fensterbank
  const wf = group(back, [winX - backX, 0, 0]);
  for (const x of [-1.5, -0.5, 0.5, 1.5]) B(wf, 0.06, 2.15, 0.08, cream, x, 0.85, -0.04);
  for (const y of [0.85, 1.9, 2.95]) B(wf, 3.0, 0.06, 0.08, cream, 0, y, -0.04);
  B(wf, 3.2, 0.05, 0.22, cream, 0, 0.8, 0.06);
  ctx.place(item(back, { vocab: "set", block: true }), backX, pz0 + 0.2, 0, { y: PY });
  // Nachtkulisse hinter dem Fenster: bedruckter Prospekt, wie im echten Studio (Shanghai, Poly Haven, CC0)
  const tl = group();
  const city = photoTexture("/situation-rooms/bg/set-night.webp", "#2c2848", ctx.invalidate);
  city.repeat.set(0.7, 0.76);
  city.offset.set(0.005, 0.03);
  M(G.plane(8.5, 4.8), glow("#ffffff", { map: city, hdr: 0.95 }), [0, 0, 0], undefined, tl, { soft: true, noShadow: true });
  tl.position.set(winX, PY + 2.1, pz0 - 0.85);
  ctx.root.add(item(tl, { vocab: "set", block: false, noBlob: true }));
  const tlFrame = group();
  for (const s of [-1, 1]) {
    B(tlFrame, 0.08, 5.0, 0.08, black, s * 4.3, 0, 0);
    B(tlFrame, 0.6, 0.06, 0.6, black, s * 4.3, 0, 0);
  }
  B(tlFrame, 8.7, 0.08, 0.08, black, 0, 4.92, 0);
  ctx.place(item(tlFrame, { vocab: "scaffold", block: false, noBlob: true }), winX, pz0 - 0.9, 0, { y: PY - 0.25 });
  // Linke Wand mit Tür, rechte Wand (Küche)
  const leftLen = pz1 - 0.2 - pz0;
  const leftZc = pz0 + leftLen / 2;
  const doorZ = -3.7;
  const left = setFlat(leftLen, SH, flatM, { x: leftZc - doorZ, w: 1.0, y0: 0, y1: 2.2 });
  const setDoor = door(1.0, 2.2, { frame: cream, leaf: mat("#5b3f2c"), handle: alu, panels: true });
  setDoor.position.set(leftZc - doorZ, 0, 0.0);
  left.add(setDoor);
  ctx.place(item(left, { vocab: "set", block: true }), px0 + 0.1, leftZc, Math.PI / 2, { y: PY });
  const rightLen = 2.6;
  const right = setFlat(rightLen, SH, flatM);
  ctx.place(item(right, { vocab: "set", block: true }), px1 - 0.1, pz0 + rightLen / 2, -Math.PI / 2, { y: PY });

  // Einrichtung
  const rug = group();
  M(G.plane(3.6, 2.5), mat("#ffffff", { map: wovenRug("#b4532a", "#e9d8bd", 6), surf: "rug" }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), -3.6, -4.6, 0, { y: PY });
  const velvet = mat("#6f2f22");
  const couch = model("sofa_02", { tint: velvet, scale: [1.25, 1.14, 1.12] });
  couch.add(model("throw_pillows_01", { part: 0, tint: mat("#d9a441"), x: -0.72, y: 0.47, z: 0, rot: [-0.32, 0.4, 0.06], scale: 0.9 }));
  couch.add(model("throw_pillows_01", { part: 1, tint: mat("#efe0c6"), x: 0.74, y: 0.47, z: 0, rot: [-0.32, -0.35, -0.08], scale: 0.9 }));
  ctx.place(item(couch, { vocab: "sofa", movable: true, id: "set-sofa" }), -3.6, -6.05, 0, { y: PY });
  ctx.place(item(model("small_wooden_table_01", { scale: [1.2, 0.8, 1.2] }), { vocab: "coffeeTable", movable: true, id: "set-tisch" }), -3.6, -4.8, 0, { y: PY });
  prop(ctx, "wooden_bowl_01", "bowl", [-3.75, PY + 0.425, -4.8], 0.5, { scale: 0.9 });
  const setLamp = { body: mat("#c9a35a"), bulb: ctx.bulb, cord: black };
  ctx.place(item(arcLamp({ ...setLamp, base: mat("#3b2a1f") }, 1.3, 2.2), { vocab: "floorLamp", movable: true, id: "set-lampe" }), -5.7, -5.9, 0.6, { y: PY });
  ctx.lampLight([-4.9, PY + 2.0, -5.4]);
  ctx.place(item(shelving(1.7, 2.3, 0.36, { frame: mat("#5a3d29"), back: mat("#3e2b1f"), rows: 5, seed: 41, books: true, decor: mat("#c9a35a") }), { vocab: "bookshelf" }), px0 + 0.35, -5.6, Math.PI / 2, { y: PY });
  // Bild über dem Sofa (austauschbar)
  const art = picture(1.25, 0.85, { frame: mat("#c9a35a"), art: ctx.artSlot(1.25 / 0.85, 10) });
  ctx.place(item(art, { vocab: "painting", block: false, noBlob: true }), -3.6, pz0 + 0.24, 0, { y: PY + 1.55 });
  const clock = wallClock({ rim: mat("#3b2a1f") });
  ctx.place(item(clock, { vocab: "clock", block: false, noBlob: true }), px0 + 0.2, -4.6, Math.PI / 2, { y: PY + 2.6 });
  // Schreibtisch am Fenster: Laptop, Kopfhörer, Wörterbücher, vertrauliche Akte, Leselampe
  const deskG = desk(1.5, 0.7, { top: mat("#6a4a33"), legs: mat("#3b2a1f") });
  const screenTex = canvasTex(
    640,
    400,
    (c, w, h) => {
      c.fillStyle = "#1a2232";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#e9eef7";
      c.font = `600 28px ${SANS}`;
      c.fillText("TRANSCRIPT · 03:12", 30, 50);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = i === 5 ? "#ff6b4a" : "rgba(233,238,247,0.55)";
        c.fillRect(30, 90 + i * 32, 200 + ((i * 97) % 320), 12);
      }
    },
    { wrap: false },
  );
  const lap = laptop(screenTex, { body: mat("#9a9da2") });
  lap.position.set(0.05, 0.76, 0.0);
  lap.rotation.y = Math.PI;
  deskG.add(lap);
  const dossier = documentTex(t("VERTRAULICH – Gipfel, Protokoll", "CONFIDENTIAL – Summit, minutes"), ["~", "~", "~"], { seed: 71, stamp: t("VERTRAULICH", "CONFIDENTIAL") });
  sheet(deskG, 0.21, 0.297, dossier, -0.45, 0.762, -0.05, 0.3);
  for (let k = 0; k < 3; k++) B(deskG, 0.16, 0.05, 0.24, [mat("#2f4b6b"), mat("#7a2e1c"), mat("#c9a35a")][k], 0.55, 0.76 + k * 0.05, -0.1, 0.1 * k);
  const hp = group(deskG, [-0.25, 0.78, 0.15]);
  hp.rotation.set(-Math.PI / 2 + 0.3, 0, 0.5);
  M(G.torus(0.085, 0.01, 8, 28, Math.PI), black, [0, 0, 0], undefined, hp);
  for (const k of [-1, 1]) M(G.cyl(0.042, 0.042, 0.03, 18), black, [k * 0.085, 0, 0], [0, 0, Math.PI / 2], hp);
  const dl = tableLamp({ body: mat("#2f4b6b"), bulb: ctx.bulb, cord: black, base: mat("#2f4b6b") });
  dl.position.set(-0.6, 0.76, -0.2);
  deskG.add(dl);
  cup(deskG, 0.35, 0.76, 0.18, cream);
  ctx.place(item(deskG, { vocab: "desk", movable: true, id: "set-schreibtisch" }), winX, pz0 + 0.62, Math.PI, { y: PY });
  ctx.lampLight([winX - 0.6, PY + 1.25, pz0 + 0.82]);
  ctx.place(item(officeChair({ seat: mat("#2b2624"), frame: alu }), { vocab: "officeChair", movable: true, id: "set-stuhl" }), winX + 0.1, pz0 + 1.35, Math.PI + 0.25, { y: PY });
  ctx.place(item(potted("pachira_aquatica_01", 1, { pot: mat("#e9e2d6", { surf: "ceramic" }), w: 0.44, h: 0.4, scale: 0.95 }), { vocab: "plant", movable: true, id: "set-pflanze" }), 1.0, pz0 + 0.5, 0, { y: PY });
  // Küchenzeile mit Hängelampen
  ctx.place(item(kitchenIsland(2.0, { body: mat("#2f5459"), top: mat("#e9e2d6") }), { vocab: "kitchenIsland" }), 2.3, -4.6, 0, { y: PY });
  for (const x of [1.8, 2.8]) ctx.place(item(model("metal_stool_01", { scale: 0.78 }), { vocab: "stool", movable: true, id: `set-hocker-${x}` }), x, -3.75, x, { y: PY });
  for (const x of [1.8, 2.8]) ctx.place(item(pendantDome(0.22, H - 7.2 + 3.0, { body: mat("#2f5459"), bulb: ctx.bulb, cord: black }), { vocab: "pendantLamp", block: false, noBlob: true }), x, -4.6, 0, { y: 7.2 });
  const kit = group();
  C(kit, 0.07, 0.08, 0.2, steel, -0.5, 0, 0, 18);
  cup(kit, -0.2, 0, 0.1, cream);
  cup(kit, -0.05, 0, 0.18, orange);
  const bowl = model("wooden_bowl_01", { x: 0.45 });
  for (const [x, z, k] of [[0.4, 0.01, 0], [0.5, 0.03, 1], [0.45, -0.05, 2]]) bowl.add(model("food_apple_01", { x, y: 0.035, z, ry: k * 2 }));
  kit.add(bowl);
  ctx.place(item(kit, { vocab: "cup", block: false, noBlob: true }), 2.3, -4.6, 0, { y: PY + 0.92 });
  // Kühlschrank
  const fridge = group();
  B(fridge, 0.7, 1.85, 0.68, mat("#e9e2d6"), 0, 0, 0);
  B(fridge, 0.03, 0.5, 0.03, alu, 0.28, 1.1, 0.35);
  B(fridge, 0.68, 0.01, 0.01, mat("#cfc6b8"), 0, 1.3, 0.345);
  ctx.place(item(fridge, { vocab: "kitchen" }), 3.0, -6.25, 0, { y: PY });

  // -------------------------------------------------------------------------
  // Technik vor dem Set
  // -------------------------------------------------------------------------
  const trackZ = -1.05;
  ctx.place(item(dollyTrack(6.6, { rail: alu, tie: mat("#8a6a46") }), { vocab: "track", block: false }), -1.2, trackZ, 0);
  const camA = cinemaCamera({ body: black, metal: steel, glass: mat("#3a4a5c"), accent: orange });
  const dollyX = -1.6;
  const dolly = cameraDolly(camA, { body: mat("#3b3634"), metal: alu, tire: tire, seat: black, accent: orange }, 0.16);
  ctx.place(item(dolly, { vocab: "camera" }), dollyX, trackZ, Math.PI);
  ctx.spot("kamera", dolly, { eye: [dollyX + 0.35, 1.78, trackZ + 1.75], look: [dollyX - 0.5, 1.05, -5.2] });
  // zweite Kamera auf Stativ
  const camB = group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    rod(camB, [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [0, 1.25, 0], 0.016, black);
    rod(camB, [Math.cos(a) * 0.25, 0.4, Math.sin(a) * 0.25], [0, 0.45, 0], 0.01, alu);
  }
  C(camB, 0.06, 0.06, 0.12, black, 0, 1.22, 0, 18);
  const cB = cinemaCamera({ body: black, metal: steel, glass: mat("#3a4a5c") });
  cB.position.y = 1.36;
  camB.add(cB);
  rod(camB, [0, 1.42, -0.1], [0.1, 1.3, -0.6], 0.012, alu);
  ctx.place(item(camB, { vocab: "camera" }), 2.5, -1.4, Math.atan2(-3.6, -4.3));
  // Tonangel über das Sofa
  ctx.place(item(boomMic({ metal: alu, black, fur: mat("#8a8580") }, 3.6, 2.2), { vocab: "boomMic" }), -6.2, -1.3, Math.atan2(2.4, -3.3));
  // Scheinwerfer auf Ständern, Fahnen, Aufheller, Schmetterling
  ctx.place(item(standLight(2.7, 1.6, 0.42, rig), { vocab: "spotlight" }), -8.0, -1.4, Math.atan2(4.4, -3.4));
  ctx.place(item(standLight(2.9, 1.6, 0.45, rig), { vocab: "spotlight" }), 5.2, -1.7, Math.atan2(-5.6, -3.0));
  ctx.place(item(softbox({ metal: alu, body: black, bulb: glow("#fff6ea", { hdr: 1.9 }) }), { vocab: "softbox" }), 4.6, -0.2, Math.atan2(-4.6, -4.4));
  ctx.place(item(cStand(2.1, { ...rig, cloth }, [0.6, 0.75], -0.6), { vocab: "spotlight" }), -6.5, 0.2, 0.4);
  ctx.place(item(cStand(1.9, { ...rig, cloth }, [0.45, 0.6], 2.6), { vocab: "spotlight" }), 4.0, -0.95, 0);
  ctx.place(item(vFlat({ white, black }), { vocab: "reflector" }), -5.0, -1.3, -0.6);
  const bf = butterfly(3.8, 3.8, 2.0, { frame: alu, silk: trackMat(new THREE.MeshBasicMaterial({ color: "#fffaf2", transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })), cable: black });
  noShadows(bf);
  ctx.place(item(bf, { vocab: "reflector", block: false, noBlob: true }), -3.2, -4.6, 0.12, { y: 5.2 });
  // Apfelkisten, Sandsäcke, Kabel
  const boxes = group();
  const appleM = { wood, hole: black };
  boxes.add(appleBox(0.6, 0.2, 0.3, appleM));
  const half = appleBox(0.6, 0.1, 0.3, appleM);
  half.position.set(0.02, 0.2, 0);
  half.rotation.y = 0.08;
  boxes.add(half);
  const quarter = appleBox(0.6, 0.05, 0.3, appleM);
  quarter.position.set(0.7, 0, 0.1);
  quarter.rotation.y = -0.3;
  boxes.add(quarter);
  ctx.place(item(boxes, { vocab: "set" }), 1.3, -1.95, 0.2);
  for (const [x, z, r] of [
    [-8.5, -0.9, 0.3],
    [5.7, -1.2, 1.2],
    [-6.9, 0.55, 2.0],
    [4.3, -0.45, 0.6],
    [-0.1, -1.7, 0.1],
  ] as [number, number, number][])
    ctx.place(item(sandbag(bagM), { vocab: "sandbag", block: false }), x, z, r);
  const cables = group();
  const run = (pts: [number, number][], key: string) => M(tube(key, pts.map(([x, z]) => [x, 0.014, z] as V3), 0.013, 60), cable, [0, 0, 0], undefined, cables, { noShadow: true });
  run([[-8.0, -1.4], [-8.0, -0.2], [-7.6, 0.6], [-7.9, 4.4], [-9.6, 4.9]], "cab1");
  run([[5.2, -1.7], [6.0, -0.4], [6.4, 1.2], [6.2, 3.8], [7.4, 4.4]], "cab2");
  run([[-1.6, -1.05], [-0.8, 0.4], [1.4, 1.0], [3.3, 1.2]], "cab3");
  run([[2.5, -1.4], [2.9, -0.2], [3.5, 0.9]], "cab4");
  ctx.place(item(cables, { vocab: "cable", block: false, noBlob: true }), 0, 0, 0);
  const distro = group();
  B(distro, 0.5, 0.45, 0.35, mat("#3b3634"), 0, 0, 0);
  for (let k = 0; k < 4; k++) M(G.circle(0.03, 16), mat("#d9a441"), [-0.15 + k * 0.1, 0.32, 0.176], undefined, distro);
  ctx.place(item(distro, { vocab: "cable" }), -10.4, 4.9, Math.PI / 2);
  ctx.place(item(cableDrum({ drum: orange, cable }), { vocab: "cable" }), 6.6, 4.4, 0.4);
  piece(ctx, "wooden_ladder_02", { vocab: "ladder" }, 4.55, -3.9, 1.9, { scale: 1.2 });

  // Lichtgitter mit Scheinwerfern
  const lamps: { x: number; z: number; yaw: number; tilt: number; s?: number }[] = [];
  for (const x of [-6, -4, -2, 0, 2]) lamps.push({ x, z: -1, yaw: Math.PI + (x + 2) * 0.03, tilt: 0.95 });
  for (const x of [-5, -1, 3]) lamps.push({ x, z: -3, yaw: Math.PI, tilt: 1.25, s: 0.8 });
  for (const x of [-4.5, -0.5, 2.5]) lamps.push({ x, z: -7, yaw: 0, tilt: 1.05, s: 0.9 });
  lamps.push({ x: 7.5, z: -5, yaw: Math.PI / 2 - 0.2, tilt: 0.9 }, { x: 9.5, z: -1, yaw: Math.PI - 0.3, tilt: 0.95 }, { x: 8.5, z: -3, yaw: Math.PI, tilt: 1.0, s: 0.8 });
  lamps.push({ x: 4, z: 1, yaw: Math.PI, tilt: 1.3, s: 0.7 }, { x: -8.5, z: 3, yaw: -Math.PI / 2, tilt: 1.1, s: 0.7 }, { x: 0, z: 5, yaw: 0, tilt: 1.4, s: 0.7 }, { x: -7.5, z: -3, yaw: -Math.PI / 2, tilt: 1.0, s: 0.8 });
  const grid = lightingGrid(20, 14, 2, lamps, { ...rig, cable });
  // Das Gitter hängt über den Lichtquellen: kein Schattenwurf auf den Boden
  noShadows(grid);
  ctx.place(item(grid, { vocab: "lightingGrid", block: false, noBlob: true }), 0, 0, 0, { y: 7.2 });
  // Stofflaternen über dem Set
  for (const [x, z] of [
    [-4.6, -3.9],
    [0.4, -4.2],
  ] as [number, number][]) {
    const sl = group();
    rod(sl, [0, 0, 0], [0, 7.2 - 5.4, 0], 0.006, black);
    C(sl, 0.34, 0.34, 0.75, glow("#fff4e2", { hdr: 1.25 }), 0, -0.75, 0, 28);
    M(G.cyl(0.345, 0.345, 0.12, 28, true), black, [0, -0.06, 0], undefined, sl);
    sl.children.forEach((c) => {
      if ((c as THREE.Mesh).material && ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).isMeshBasicMaterial) c.layers.set(LAYER_SOFT);
    });
    ctx.place(item(sl, { vocab: "spotlight", block: false, noBlob: true }), x, z, 0, { y: 5.4 + 0.75 });
  }

  // Westen: Lichtstativ (dort steht auch das Whiteboard des Raums)
  ctx.place(item(standLight(2.3, 0.8, 0.32, rig), { vocab: "spotlight" }), -6.4, 0.9, Math.atan2(-2.6, -2.6));

  // -------------------------------------------------------------------------
  // Greenscreen mit Kamerakran (Nordost)
  // -------------------------------------------------------------------------
  const green = mat("#ffffff", { map: greenTexture(), side: THREE.DoubleSide });
  const cyc = greenCyc(4.6, 6.4, 5.2, { green }, 1.4, 0.7);
  ctx.place(item(cyc, { vocab: "greenScreen", block: false, noBlob: true }), W / 2 - 0.12, -D / 2 + 0.12, 0, { bake: true });
  const camJ = cinemaCamera({ body: black, metal: steel, glass: mat("#3a4a5c") });
  camJ.rotation.y = Math.PI / 2;
  ctx.place(item(jibCrane(camJ, { truss: alu, base: black, weight: mat("#3b3634"), tire }, 0.28), { vocab: "cameraCrane" }), 6.4, -0.4, Math.atan2(4.6, 2.4));
  ctx.place(item(softbox({ metal: alu, body: black, bulb: glow("#fff6ea", { hdr: 1.9 }) }), { vocab: "softbox" }), 6.2, -3.6, Math.atan2(4.0, -2.0));
  ctx.place(item(standLight(2.4, 1.0, 0.25, rig), { vocab: "spotlight" }), 9.6, 0.4, Math.atan2(0.4, -3.4));
  // Markierung auf dem grünen Boden
  const tMark = group();
  B(tMark, 0.3, 0.004, 0.05, orange, 0, 0.004, 0);
  B(tMark, 0.05, 0.004, 0.25, orange, 0, 0.004, 0.15);
  ctx.place(item(tMark, { vocab: "greenScreen", block: false, noBlob: true }), 8.9, -4.6, 0.3);

  // -------------------------------------------------------------------------
  // Video Village: Monitore mit Kamerabild, Regiestühle, Drehbuchtisch
  // -------------------------------------------------------------------------
  const feedA = ctx.feed({ eye: [dollyX, 1.5, trackZ - 0.4], look: [dollyX - 0.9, 1.0, -5.6], fov: 34 });
  const feedB = ctx.feed({ eye: [2.2, 1.5, -1.85], look: [-1.8, 1.0, -5.8], fov: 30 });
  const screenA = glow("#ffffff", { map: feedA, hdr: 1.0 });
  const screenB = glow("#ffffff", { map: feedB, hdr: 1.0 });
  ctx.place(item(monitorCart([screenA, screenB], { body: mat("#2b2624"), metal: steel, tire }), { vocab: "monitor" }), 3.7, 1.1, 0.12);
  ctx.lampLight([3.7, 2.0, 1.8]);
  const canvasM = mat("#2b2624");
  const lengLabel = mat("#ffffff", { map: chairLabelTex("LENGUINI") });
  const youLabel = mat("#ffffff", { map: chairLabelTex(t("DU", "YOU")) });
  const chairL = directorsChair({ wood: mat("#a07a55"), canvas: canvasM, label: lengLabel }, 0.47);
  const cx = 2.75;
  const cz = 2.55;
  const cry = -0.5;
  ctx.place(item(chairL, { vocab: "directorChair" }), cx, cz, cry);
  ctx.tutor({ x: cx + Math.sin(cry) * 0.1, z: cz + Math.cos(cry) * 0.1, ry: cry, pose: "sit", seat: 0.47 });
  ctx.place(item(directorsChair({ wood: mat("#a07a55"), canvas: canvasM, label: youLabel }, 0.47), { vocab: "directorChair", movable: true, id: "regiestuhl-du" }), 4.25, 2.55, Math.PI + 0.15);
  // Drehbuchtisch
  const st = table(0.95, 0.6, 0.72, { top: mat("#5a4a3c"), legs: black, style: "steel" });
  const script = scriptStack({ paper: mat("#fbf8f2"), cover: mat("#ffffff", { map: scriptCoverTexture(t) }), brass: mat("#c9a35a") });
  script.position.set(-0.18, 0.72, 0.02);
  script.rotation.y = 0.15;
  st.add(script);
  const sl = slate({ body: black, face: mat("#ffffff", { map: slateTexture(t) }), stripes: mat("#ffffff", { map: slateStripes() }) });
  sl.position.set(0.22, 0.72, 0.02);
  sl.rotation.y = -0.35;
  st.add(sl);
  st.add(model("Megaphone_01", { x: 0.26, y: 0.72, z: -0.17, ry: 0.5, rot: [0, 0, 0], scale: 0.8 }));
  cup(st, -0.38, 0.72, -0.18, cream);
  ctx.place(item(st, { vocab: "script" }), 5.55, 2.35, -0.2);
  ctx.spot("drehbuch", st, { eye: [4.95, 1.6, 3.55], look: [5.55, 0.74, 2.35] });

  // -------------------------------------------------------------------------
  // Storyboard-Wand, Maske und Kostüm (West)
  // -------------------------------------------------------------------------
  const board = wallBoard(3.9, 1.62, storyboardTexture(t), { frame: mat("#3b3634"), depth: 0.05 });
  bake(board);
  mount(ctx.root, item(board, { vocab: "storyboard", block: false, noBlob: true }), S, "w", 2.45, 0.95, 0.0);
  ctx.spot("storyboard", board, { eye: [-7.5, 1.68, 2.45], look: [-11, 1.75, 2.45] });
  const makeup = makeupStation({ top: mat("#e9e2d6"), body: mat("#3b3634"), frame: mat("#2b2624"), mirror: mat("#c5d0d4"), bulb: glow("#fff2d8", { hdr: 2.2 }), extra: [mat("#c9a35a"), mat("#b4532a"), mat("#2b2624"), mat("#e7c9b0")] });
  ctx.place(item(makeup, { vocab: "makeupMirror" }), -7.9, D / 2 - 0.3, Math.PI);
  ctx.lampLight([-7.9, 1.9, D / 2 - 0.6]);
  ctx.place(item(officeChair({ seat: mat("#2b2624"), frame: alu }), { vocab: "chair", movable: true, id: "maske-stuhl" }), -7.9, D / 2 - 1.15, 0.2);
  const rack = costumeRack({
    metal: alu,
    tire,
    coat: mat("#b5925f"),
    blazer: mat("#2f3b52"),
    dress: mat("#7c2a2a"),
    shirt: mat("#e9e2d6"),
    hat: mat("#3b3634"),
    shoe: mat("#2b2624"),
    hanger: mat("#3b2a1f"),
  });
  ctx.place(item(rack, { vocab: "costume" }), -9.7, 6.0, Math.PI / 2 - 0.25);
  ctx.spot("kostuem", rack, { eye: [-6.9, 1.62, 5.0], look: [-9.4, 1.2, 6.4] });
  ctx.place(item(foldingScreen({ frame: mat("#a07a55"), cloth: mat("#e9dcc4", { side: THREE.DoubleSide }) }), { vocab: "costume" }), -5.6, D / 2 - 0.6, 0.15);

  // -------------------------------------------------------------------------
  // Süden: Bühnentor mit Aufnahmeleuchte, Verpflegung, Kisten, Schild
  // -------------------------------------------------------------------------
  const gate = door(2.6, 3.4, { frame: black, leaf: mat("#4a4542"), handle: alu, double: true });
  bake(gate);
  mount(ctx.root, gate, S, "s", -1.6, 0);
  const air = onAirSign(t("AUFNAHME", "ON AIR"), { box: black });
  bake(air);
  mount(ctx.root, item(air, { vocab: "onAir", block: false, noBlob: true }), S, "s", -1.6, 3.95, 0.02);
  const side = door(1.2, 2.4, { frame: black, leaf: mat("#4a4542"), handle: alu });
  bake(side);
  mount(ctx.root, side, S, "e", 4.6, 0);
  ctx.place(
    item(
      craftTable({
        top: mat("#e9e2d6"),
        legs: steel,
        urn: alu,
        cup: mat("#fbf8f2"),
        donut: mat("#c98a4a"),
        icing: mat("#e57aa0"),
        fruit: [orange, mat("#d9c441"), mat("#9cb35a"), mat("#b4302a")],
        bottle: mat("#9fc3d6"),
      }),
      { vocab: "snacks" },
    ),
    4.6,
    D / 2 - 0.55,
    Math.PI,
  );
  const caseLabel = (txt: string) =>
    mat("#ffffff", {
      map: canvasTex(
        512,
        160,
        (c, w, h) => {
          c.fillStyle = "#24201e";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#efe7da";
          c.font = `800 64px ${SANS}`;
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(txt, w / 2, h / 2 + 4);
        },
        { wrap: false },
      ),
    });
  const cases = group();
  const caseM = { body: mat("#24201e"), metal: alu };
  const c1 = flightCase(1.2, 0.7, 0.7, { ...caseM, label: caseLabel("CAM A") });
  cases.add(c1);
  const c2 = flightCase(1.0, 0.55, 0.6, { ...caseM, label: caseLabel("LENSES") });
  c2.position.set(0.05, 0.7, 0.02);
  c2.rotation.y = 0.06;
  cases.add(c2);
  const c3 = flightCase(0.9, 0.9, 0.7, { ...caseM, label: caseLabel("GRIP") });
  c3.position.set(1.2, 0, -0.1);
  c3.rotation.y = -0.12;
  cases.add(c3);
  ctx.place(item(cases, { vocab: "flightCase" }), 8.6, D / 2 - 0.8, Math.PI);
  prop(ctx, "filmstrip_projector_8mm", "projector", [8.55, 1.26, D / 2 - 0.8], 2.2);
  piece(ctx, "CoffeeCart_01", { vocab: "coffeeCart" }, 6.55, D / 2 - 0.68, Math.PI, { scale: 0.86 });
  ctx.place(item(flightCase(0.8, 0.5, 0.55, { ...caseM, label: caseLabel("SOUND") }), { vocab: "flightCase" }), 9.8, 5.4, -Math.PI / 2 + 0.2);
  ctx.place(item(plantSnake(1.0, { pot: black, leaf: mat("#5f7f4f"), seed: 3 }), { vocab: "plant", movable: true, id: "studio-pflanze" }), 2.8, D / 2 - 0.45, 0);
  const sign = group();
  B(sign, 1.8, 0.5, 0.03, mat("#1b1817"), 0, 0, 0.015);
  M(G.plane(1.76, 0.46), ctx.signSlot(1.76 / 0.46), [0, 0.25, 0.031], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), S, "s", 4.6, 2.2, 0.0);

  // Tonwagen mit Mischpult und Kopfhörern im Vordergrund
  const sound = group();
  for (const x of [-0.42, 0.42])
    for (const z of [-0.26, 0.26]) {
      C(sound, 0.015, 0.015, 0.9, steel, x, 0.08, z, 10);
      M(G.cyl(0.04, 0.04, 0.03, 14), tire, [x, 0.04, z], [Math.PI / 2, 0, 0], sound);
    }
  for (const y of [0.2, 0.62, 0.98]) B(sound, 0.92, 0.03, 0.6, black, 0, y, 0);
  const mixer = group(sound, [0, 1.01, 0.02]);
  mixer.rotation.x = -0.25;
  B(mixer, 0.7, 0.06, 0.42, mat("#3b3634"), 0, 0, 0);
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 3; j++) M(G.cyl(0.009, 0.009, 0.018, 10), [orange, alu, cream][j], [-0.3 + i * 0.055, 0.07, -0.14 + j * 0.06], undefined, mixer);
  for (let i = 0; i < 12; i++) B(mixer, 0.012, 0.012, 0.08, alu, -0.3 + i * 0.055, 0.06, 0.11);
  B(sound, 0.3, 0.2, 0.25, mat("#3b3634"), -0.22, 0.65, 0);
  B(sound, 0.36, 0.14, 0.3, mat("#2b2624"), 0.2, 0.23, 0);
  const hp2 = group(sound, [0.3, 1.0, -0.22]);
  hp2.rotation.set(0.4, 0.3, 0);
  M(G.torus(0.085, 0.01, 8, 28, Math.PI), black, [0, 0, 0], undefined, hp2);
  for (const k of [-1, 1]) M(G.cyl(0.042, 0.042, 0.03, 18), black, [k * 0.085, 0, 0], [0, 0, Math.PI / 2], hp2);
  ctx.place(item(sound, { vocab: "headphones" }), -2.7, 2.3, 0.35);
  const coil = group();
  for (let k = 0; k < 5; k++) M(G.torus(0.28 - k * 0.012, 0.014, 6, 40), cable, [0.0, 0.015 + k * 0.022, 0], [Math.PI / 2, 0, k * 0.4], coil);
  ctx.place(item(coil, { vocab: "cable", block: false }), -0.7, 3.1, 0);
  const crates = group();
  crates.add(appleBox(0.6, 0.2, 0.3, appleM));
  const crate2 = appleBox(0.6, 0.2, 0.3, appleM);
  crate2.position.set(0.05, 0.2, 0.0);
  crate2.rotation.y = 0.2;
  crates.add(crate2);
  ctx.place(item(crates, { vocab: "set" }), -5.7, 2.9, -0.4);
  piece(ctx, "wooden_crate_02", { vocab: "crate" }, -5.0, 2.2, 0.5, { scale: 0.75, ry: Math.PI / 2 });
  prop(ctx, "vintage_video_camera", "camera", [-5.05, 0.345, 2.2], 0.9, { scale: 1.5 });
  // Markierungen für die Schauspieler auf dem Set
  for (const [x, z, c] of [
    [-3.0, -4.1, orange],
    [-1.4, -4.6, mat("#3a8fd0")],
    [1.6, -3.4, mat("#e3c23a")],
  ] as [number, number, THREE.Material][]) {
    const tm = group();
    B(tm, 0.26, 0.004, 0.045, c, 0, 0, 0);
    B(tm, 0.045, 0.004, 0.2, c, 0, 0, 0.12);
    ctx.place(item(tm, { vocab: "set", block: false, noBlob: true }), x, z, 0.2, { y: PY + 0.001 });
  }

  // Laufzonen: Hallenboden um das Podest, Podest selbst
  // Whiteboard des Writers' Room: angeklickt öffnet sich das digitale Whiteboard des Raums
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT, { glow: 0.3 }), { frame: mat("#c9ccce"), dark: mat("#1f1b19") }), { vocab: "whiteboard" });
  ctx.place(wb, -3.6, 4.4, 1.0);
  ctx.spot("whiteboard", wb, boardView(-3.6, 4.4, 1.0));

  // Bücherregal: angeklickt öffnet sich das Regal mit den Texten des Raums (Google Drive)
  const [shX, shZ] = besideBoard(-3.6, 4.4, 1.0, 1.65);
  const shelf = item(roomShelf("studio"), { vocab: "shelf" });
  ctx.place(shelf, shX, shZ, 1.0);
  ctx.spot("shelf", shelf, shelfView(shX, shZ, 1.0));

  ctx.zone({ x0: -W / 2 + 0.35, z0: pz1, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });
  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: px0, z1: pz1, level: 0, y: 0 });
  ctx.zone({ x0: px1, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: pz1, level: 0, y: 0 });
  ctx.zone({ x0: px0 + 0.2, z0: pz0 + 0.25, x1: px1 - 0.2, z1: pz1, level: 0, y: PY });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 0.3, z: 5.7, yaw: -0.24, pitch: 0.02 },
    sunAz: Math.PI / 2 - 0.35,
    sunSize: 0.075,
    defaults: { wall: "#3d3836", floor: "studio", accent: "#F26A21", light: "mittag" },
    exposure: 1.0,
    moods: {
      morgen: { elev: 0.95, az: -0.25, sun: "#eef2ff", si: 4.2, sky: "#c4c8cf", ground: "#4d4844", hi: 1.5, bulb: 2.0, exp: 1.35, lamp: 3 },
      mittag: { elev: 1.02, az: 0, sun: "#fff0dc", si: 4.6, sky: "#c8c2bb", ground: "#4a443f", hi: 1.35, bulb: 2.2, exp: 1.32, lamp: 4 },
      abend: { elev: 0.82, az: 0.35, sun: "#ffc68e", si: 4.8, sky: "#c9b8a6", ground: "#4f453e", hi: 1.3, bulb: 2.8, exp: 1.38, lamp: 7 },
      nacht: { elev: 0.9, az: 0, sun: "#9fb2d6", si: 0, sky: "#4a4f60", ground: "#2e2824", hi: 0.75, bulb: 4.2, exp: 1.6, lamp: 14 },
    },
  };
};
