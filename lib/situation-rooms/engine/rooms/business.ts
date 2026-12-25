import * as THREE from "three";
import { B, C, G, M, RB, bake, glow, group, item, mat, rod, worldUV, type V3 } from "../kit";
import { model, type ModelOpts } from "../models";
import type { VocabKey } from "../../vocab";
import { shell, gridWindow, door, mount, type Opening } from "../architecture";
import { arcLamp } from "../furniture";
import { workbench, pegboard, canvasPrint, printer3d, protoBottle, laptop, sheet, cup, nameTent } from "../props";
import {
  cuttingMatTex,
  materialLibrary,
  palletSofa,
  crate,
  laserCutter,
  cargoBike,
  cardboardProtos,
  extinguisher,
  slidingGate,
  pallet,
} from "../props-workshop";
import { scanSurface } from "../surfaces";
import { canvasTex, documentTex, wovenRug, HAND, ORANGE, SANS } from "../textures";
import { tentTex, piece, potted, prop } from "./common";
import { OUTSIDE_DEF } from "./outside";
import { canalView } from "./canal";
import type { RoomBuilder } from "../ctx";
import { IDEA_WALL, fotoArt, ideaGenerator, printerTimeline } from "../walls";
import { mobileWhiteboard, boardView, BOARD_ASPECT } from "../props-board";
import { roomShelf, shelfView } from "../props-shelf";

/**
 * F – Mein erstes Business: die Ideenwerkstatt. Eine eingeschossige Shedhalle im Fabrikhof –
 * Sägezahndach mit Oberlichtern nach Norden, Stahlfachwerk, geweißter Backstein, Betonboden,
 * ein großes Schiebetor steht offen zum Hof. Alles hier soll auf Produktideen bringen:
 * der Ideen-Generator unter der Neonschrift „step-by-step“, die Geschichte des Druckers, ein zerlegter Wasserkocher, das
 * Kreativ-Whiteboard, die Materialbibliothek, die Prototypen-Werkbank mit Lasercutter und
 * 3D-Drucker, der Marktstand aus Obstkisten am Tor. Lenguini sitzt auf dem Paletten-Sofa.
 */
export const buildBusiness: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 14;
  const D = 10.5;
  const H = 4.3;
  const HG = 1.8;
  const TD = 3.5;
  const S = { w: W, d: D };
  const gate = { at: -0.6, w: 4.6, h: 3.8 };
  const openings: Opening[] = [
    { side: "w", at: gate.at, w: gate.w, y0: 0, y1: gate.h },
    { side: "e", at: 4.0, w: 1.0, y0: 0, y1: 2.2 },
  ];
  scanSurface(ctx.wall, "redbrick", 1.4, 0.9, 1, ctx.invalidate);
  const sh = shell({ w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling: mat("#f2eee8"), wallTile: 2 });
  sh.group.remove(sh.ceiling);
  ctx.root.add(sh.group);

  const steel = mat("#33403b");
  const steelLight = mat("#55605b");
  const dark = mat("#2b2522");
  const oak = mat("#c99a68");
  const pine = mat("#d2ad7c");
  const pineDark = mat("#a7835a");
  const cream = mat("#efe7da");
  const card = mat("#c4a27a");
  const roofUnder = mat("#ffffff", { unique: true, surf: "paint" });
  scanSurface(roofUnder, "planks", 1, 0.9, 1, ctx.invalidate);

  // ---- Sägezahndach: drei Sheds à 4 m, Oberlichter nach Norden ----------------------------
  const roof = group();
  const teeth = [-D / 2, -D / 2 + TD, -D / 2 + 2 * TD];
  const L = Math.hypot(TD, HG);
  const slope = Math.atan2(HG, TD);
  for (const zA of teeth) {
    const zB = zA + TD;
    const panel = M(G.box(W + 0.6, 0.14, L + 0.1), roofUnder, [0, H + HG / 2 + 0.07, (zA + zB) / 2], [slope, 0, 0], roof);
    panel.castShadow = true;
    panel.userData.keep = true;
    panel.geometry = panel.geometry.clone();
    const pu = panel.geometry.attributes.uv;
    const pp = panel.geometry.attributes.position;
    for (let i = 0; i < pu.count; i++) pu.setXY(i, pp.getZ(i) / 1.9, pp.getX(i) / 1.9);
    // Pfetten
    for (const f of [0.08, 0.5, 0.92]) {
      const y = H + HG * (1 - f);
      const z = zA + TD * f;
      M(G.box(W, 0.12, 0.1), steel, [0, y - 0.06, z], [slope, 0, 0], roof);
    }
  }
  bakeRoof(roof);
  bake(roof);
  ctx.root.add(item(roof, { vocab: "ceiling", block: false, noBlob: true }));
  // Oberlichter (Glasbänder)
  for (const zA of teeth) {
    const win = gridWindow(W, HG, 12, 2, { frame: steel, glass: ctx.glass, bar: 0.05, depth: 0.04 });
    win.position.set(0, H, zA);
    ctx.root.add(item(bake(win), { vocab: "skylight", block: false, noBlob: true }));
  }
  // Giebelfelder Ost/West über der Traufe
  const gable = new THREE.BufferGeometry();
  const gp: number[] = [];
  for (const x of [-W / 2 - 0.3, W / 2]) {
    for (const zA of teeth) {
      const zB = zA + TD;
      const x0 = x;
      const x1 = x + 0.3;
      const a: V3[] = [
        [x0, H, zA],
        [x0, H + HG, zA],
        [x0, H, zB],
      ];
      const b: V3[] = a.map((p) => [x1, p[1], p[2]]);
      gp.push(...a[0], ...a[2], ...a[1], ...b[0], ...b[1], ...b[2]);
      // Schräge Oberkante
      gp.push(...a[1], ...a[2], ...b[2], ...a[1], ...b[2], ...b[1]);
    }
  }
  gable.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
  gable.computeVertexNormals();
  gable.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((gp.length / 3) * 2), 2));
  worldUV(gable, 2);
  const gm = M(gable, ctx.wall);
  ctx.root.add(item(gm, { vocab: "wall", block: false, noBlob: true }));
  // Fachwerkbinder
  const truss = group();
  for (const x of [-5, -1.7, 1.7, 5])
    for (const zA of teeth) {
      const zB = zA + TD;
      const zm = zA + TD / 2;
      B(truss, 0.1, 0.18, TD, steel, x, H - 0.18, zm);
      B(truss, 0.1, HG, 0.12, steel, x, H, zA + 0.06);
      rod(truss, [x, H + HG, zA + 0.06], [x, H, zB], 0.045, steel, 8);
      rod(truss, [x, H - 0.05, zm], [x, H + HG / 2, zm], 0.03, steel, 8);
      rod(truss, [x, H - 0.05, zA + 0.1], [x, H + HG / 2, zm], 0.025, steel, 8);
      rod(truss, [x, H - 0.05, zB - 0.1], [x, H + HG / 2, zm], 0.025, steel, 8);
    }
  ctx.place(item(truss, { vocab: "beam", block: false, noBlob: true }), 0, 0, 0);

  // ---- Tor zum Hof ---------------------------------------------------------------------
  const sheet2 = mat("#ffffff", { unique: true, surf: "metal" });
  scanSurface(sheet2, "iron", 1, 1, 1, ctx.invalidate);
  for (const [zc, s] of [
    [gate.at - gate.w / 2 - 1.17, 1],
    [gate.at + gate.w / 2 + 1.17, -1],
  ] as [number, number][]) {
    const leaf = slidingGate(2.3, gate.h + 0.1, { frame: steel, sheet: sheet2 });
    leaf.position.set(-W / 2 + 0.12, 0, zc);
    leaf.rotation.y = Math.PI / 2;
    void s;
    ctx.root.add(item(bake(leaf), { vocab: "slidingDoor", block: false, noBlob: true }));
  }
  const track = group();
  B(track, 0.1, 0.14, D - 0.2, steel, 0, 0, 0);
  track.position.set(-W / 2 + 0.1, gate.h + 0.12, 0);
  ctx.root.add(item(track, { vocab: "slidingDoor", block: false, noBlob: true }));
  ctx.block(-W / 2, -D / 2, -W / 2 + 0.25, gate.at - gate.w / 2, 0);
  ctx.block(-W / 2, gate.at + gate.w / 2, -W / 2 + 0.25, D / 2, 0);
  mount(ctx.root, door(1.0, 2.2, { frame: steel, leaf: mat("#3d4a45"), handle: steelLight }), S, "e", 4.0, 0);
  mount(ctx.root, item(extinguisher({ red: mat("#c8372d"), dark }), { vocab: "extinguisher", block: false, noBlob: true }), S, "e", 4.85, 0.55, 0);

  // ---- Nordwand: „step-by-step“ über dem Ideen-Generator -----------------------------------

  const wall = item(ideaGenerator(ctx, t, oak), { vocab: "idea", block: false, noBlob: true });
  mount(ctx.root, wall, S, "n", -0.6, 0.85, 0.0);
  ctx.spot("interviews", wall, { eye: [-0.6, 1.7, -1.5], look: [-0.6, 2.02, -D / 2], fit: { ...IDEA_WALL, max: 4.7 } });

  // ---- Projekt-Werkbank in der Mitte: hier entsteht das Produkt ----------------------------
  // Eine große Werkbank (4,4 × 1,6 m) mit Lochwand-Rahmen, Monitorarm, Lötstation und Lichtleiste;
  // links der zerlegte Wasserkocher auf der Schneidematte, rechts die Prototypen. An den Stirnseiten
  // stehen Lasercutter und Druckerregal – die Technik umrahmt das Projekt.
  const tdX = -0.6;
  const tdZ = -0.6;
  const BW = 4.4;
  const BD = 1.6;
  const top = 0.92;
  ctx.place(item(projectBench(BW, BD, top, { top: oak, steel, dark, bin: ctx.accent, binB: mat("#3f5f73") }), { vocab: "workbench" }), tdX, tdZ, 0);
  // Lochwand-Rahmen an der Nordkante, Werkzeug daran
  const peg = group();
  for (const sx of [-1, 1]) B(peg, 0.06, 1.25, 0.06, steel, sx * (BW / 2 - 0.08), 0, 0);
  const pb = pegboard(BW - 0.28, 0.95, { board: oak, tool: steelLight, handle: dark });
  pb.position.set(0, 0.22, 0.035);
  peg.add(pb);
  B(peg, BW - 0.1, 0.05, 0.08, steel, 0, 1.2, 0);
  ctx.place(item(peg, { vocab: "tools", block: false, noBlob: true }), tdX, tdZ - BD / 2 + 0.06, 0, { y: top });
  const onFrame = (name: string, vocab: VocabKey, x: number, y: number, o: ModelOpts = {}) => prop(ctx, name, vocab, [tdX + x, top + y, tdZ - BD / 2 + 0.16], 0, o);
  onFrame("cross_pein_hammer", "hammer", -1.55, 0.78);
  onFrame("adjustable_wrench", "tools", -1.25, 0.8);
  onFrame("handsaw_wood", "saw", 1.35, 0.92, { ry: Math.PI / 2 });
  // Lichtleiste über der Bank
  const bar = group();
  for (const sx of [-1, 1]) rod(bar, [sx * 1.6, 0, 0], [sx * 1.6, -1.05, 0], 0.004, dark, 4);
  B(bar, 3.6, 0.05, 0.14, steel, 0, -1.1, 0);
  B(bar, 3.5, 0.012, 0.1, glow("#fff3df", { hdr: 1.6 }), 0, -1.112, 0);
  ctx.place(item(bar, { vocab: "pendantLamp", block: false, noBlob: true }), tdX, tdZ, 0, { y: H - 0.2 });

  // links: der zerlegte Wasserkocher auf der Schneidematte
  const tear = group();
  M(G.plane(1.6, 0.9), mat("#ffffff", { map: cuttingMatTex(), surf: "rubber" }), [0, 0.003, 0], [-Math.PI / 2, 0, 0], tear, { noShadow: true });
  const lx = tdX - 1.15;
  const lz = tdZ + 0.2;
  ctx.place(item(tear, { vocab: "parts", block: false, noBlob: true }), lx, lz, 0, { y: top });
  const my = top + 0.005;
  const FLAT: V3 = [-Math.PI / 2, 0, 0];
  prop(ctx, "vintage_electric_kettle", "kettle", [lx - 0.57, my, lz - 0.12], 0.5);
  prop(ctx, "circuit_board", "circuitBoard", [lx - 0.09, my, lz - 0.16], 0, { scale: 0.72 });
  prop(ctx, "retro_multimeter", "tools", [lx + 0.35, my, lz - 0.18], -0.25, { scale: 0.9 });
  prop(ctx, "screwdrivers_02", "tools", [lx - 0.35, my, lz + 0.28], Math.PI / 2, { part: 0 });
  prop(ctx, "screwdrivers_02", "tools", [lx - 0.05, my, lz + 0.28], Math.PI / 2, { part: 1 });
  prop(ctx, "pliers", "tools", [lx + 0.21, my, lz + 0.2], 0.2, { rot: FLAT });
  prop(ctx, "lightbulb_01", "lightBulb", [lx + 0.41, my, lz + 0.16], 0.4, { rot: [0, 0, Math.PI / 2] });
  ctx.spot("zerlegt", tear, { eye: [lx + 0.35, 1.95, lz + 1.6], look: [lx, top + 0.03, lz - 0.05] });
  ctx.place(item(nameTent(tentTex(t("Was wäre, wenn …?", "What if …?")), { card: mat("#fbf8f2") }), { vocab: "indexCard", block: false, noBlob: true }), lx + 0.72, lz - 0.32, -0.3, { y: top });
  // Mitte: Lötstation, Lupenlampe, Monitor am Arm mit dem Entwurf
  ctx.place(item(solderStation({ body: mat("#2f3432"), steel: steelLight, accent: ctx.accent, cable: dark }), { vocab: "tools", block: false, noBlob: true }), tdX - 0.05, tdZ - 0.35, 0.1, { y: top });
  prop(ctx, "desk_lamp_arm_01", "deskLamp", [tdX + 0.35, top, tdZ - 0.55], -0.4, { scale: 1.1 });
  prop(ctx, "magnifying_glass_01", "magnifier", [tdX + 0.2, top, tdZ + 0.25], 1.1);
  ctx.place(item(monitorArm(canvasTex(1024, 640, drawDraft(t("Entwurf: Lampe aus Wasserkocher", "Draft: kettle lamp"))), { body: dark, steel }), { vocab: "monitor", block: false, noBlob: true }), tdX + 0.25, tdZ - BD / 2 + 0.22, 0, { y: top });
  // rechts: die Prototypen, Notizen und das Preisschild
  const px = tdX + 1.3;
  const pz = tdZ + 0.05;
  const protos = group();
  ([0, 1, 2, 3] as const).forEach((k) => {
    const pr = protoBottle(k);
    pr.position.set(-0.45 + k * 0.3, 0, 0);
    protos.add(pr);
  });
  ctx.place(item(protos, { vocab: "prototype", block: false, noBlob: true }), px, pz, 0, { y: top });
  ctx.spot("prototypen", protos, { eye: [px + 0.15, 1.6, pz + 1.85], look: [px, top + 0.1, pz] });
  ctx.place(item(nameTent(tentTex("?,– €"), { card: mat("#fbf8f2") }), { vocab: "priceTag", block: false, noBlob: true }), px + 0.62, pz + 0.38, -0.2, { y: top });
  ctx.place(item(cardboardProtos({ card, dark, foam: mat("#9fb7a7"), accent: ctx.accent }), { vocab: "cardboard", block: false, noBlob: true }), px + 0.1, pz - 0.5, 0, { y: top });
  const sk = documentTex(t("Flasche V3", "Bottle V3"), [t("Zu schwer – Wand dünner.", "Too heavy – thinner wall."), t("Deckel klemmt.", "Lid sticks."), "~"], { seed: 21, w: 1024, h: 1448 });
  const papers = group();
  sheet(papers, 0.21, 0.297, sk, 0, 0, 0, 0.2);
  sheet(papers, 0.21, 0.297, documentTex(t("Test 2", "Test 2"), ["~", "~"], { seed: 22 }), 0.25, 0.001, 0.05, -0.3);
  ctx.place(item(papers, { vocab: "document", block: false, noBlob: true }), px - 0.25, pz + 0.42, 0, { y: top });
  prop(ctx, "measuring_tape_01", "tapeMeasure", [px + 0.4, top, pz + 0.45], 0.6);
  prop(ctx, "Drill_01", "drill", [px - 0.75, top, pz + 0.4], -2.2, { scale: 1.15 });
  // Stirnseiten: Lasercutter (West) und Druckerregal mit zwei 3D-Druckern (Ost)
  ctx.place(item(laserCutter({ body: mat("#e9e6df"), dark: mat("#2f3432"), lid: glow2("#ff8a3d"), accent: ctx.accent }), { vocab: "laserCutter" }), tdX - BW / 2 - 0.75, tdZ, Math.PI / 2);
  const rack = group();
  for (const [x, z] of [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]]) B(rack, 0.04, 1.62, 0.04, steel, x, 0.06, z);
  for (const y of [0.18, 0.86, 1.62]) RB(rack, 0.88, 0.03, 0.66, 0.005, pine, 0, y, 0);
  for (const [x, z] of [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]]) C(rack, 0.035, 0.035, 0.06, dark, x, 0, z, 12);
  const pr1 = printer3d({ frame: steel, bed: mat("#e9e3da"), part: ctx.accent });
  pr1.position.set(0, 0.89, 0);
  rack.add(pr1);
  const pr2 = enclosedPrinter({ body: mat("#e9e6df"), dark: mat("#2f3432"), glass: ctx.glass, part: mat("#3f5f73") });
  pr2.position.set(0, 0.21, 0);
  rack.add(pr2);
  for (const [x, c] of [[-0.3, ctx.accent], [-0.18, mat("#3f5f73")], [0.3, cream]] as [number, THREE.Material][]) C(rack, 0.1, 0.1, 0.07, c, x, 1.65, 0.1, 24);
  ctx.place(item(rack, { vocab: "printer3d" }), tdX + BW / 2 + 0.7, tdZ, -Math.PI / 2);
  // Hocker an der Südseite
  for (const [x, r] of [
    [tdX - 1.2, 0.1],
    [tdX + 0.1, -0.15],
    [tdX + 1.35, 0.2],
  ] as [number, number][])
    piece(ctx, "metal_stool_01", { vocab: "stool", movable: true, id: `hocker-${x.toFixed(1)}` }, x, tdZ + BD / 2 + 0.38, r + Math.PI, { scale: 0.82 });

  // Kreativ-Whiteboard: angeklickt öffnet sich das digitale Whiteboard des Raums
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT), { frame: steelLight, dark }), { vocab: "whiteboard" });
  ctx.place(wb, 4.0, -1.4, -0.75);
  ctx.spot("whiteboard", wb, boardView(4.0, -1.4, -0.75));

  // Bücherregal: angeklickt öffnet sich das Regal mit den Texten des Raums (Google Drive)
  const [shX, shZ] = [2.38, -D / 2 + 0.22];
  const shelf = item(roomShelf("business"), { vocab: "shelf" });
  ctx.place(shelf, shX, shZ, 0);
  ctx.spot("shelf", shelf, shelfView(shX, shZ, 0));

  // ---- Materialbibliothek (Nordwand Ost) ---------------------------------------------------
  ctx.place(item(materialLibrary(2.8, 2.3, { frame: steel, shelf: pine, label: cream }), { vocab: "materialSample" }), 4.3, -D / 2 + 0.26, 0);

  // ---- Prototypen-Werkbank (Ostwand) --------------------------------------------------------
  const bx = W / 2 - 0.45;
  ctx.place(item(workbench(2.6, { top: oak, steel, extra: ctx.accent }), { vocab: "workbench" }), bx, -1.8, -Math.PI / 2);
  mount(ctx.root, item(pegboard(2.6, 1.15, { board: oak, tool: steelLight, handle: dark, empty: true }), { vocab: "tools", block: false, noBlob: true }), S, "e", -1.8, 1.25, 0.0);
  // Werkzeug an der Lochwand
  const onPeg = (name: string, vocab: VocabKey, z: number, y: number, o: ModelOpts = {}) => prop(ctx, name, vocab, [W / 2 - 0.045, y, z], -Math.PI / 2, o);
  onPeg("cross_pein_hammer", "hammer", -2.85, 1.75);
  onPeg("adjustable_wrench", "tools", -2.6, 1.78);
  onPeg("pliers", "tools", -2.38, 1.84);
  onPeg("handsaw_wood", "saw", -1.85, 1.95, { ry: Math.PI / 2 });
  onPeg("cross_pein_hammer", "hammer", -1.35, 1.74, { scale: 1.2 });
  onPeg("pliers", "tools", -1.15, 1.86, { scale: 1.1 });
  prop(ctx, "wall_clock", "clock", [W / 2 - 0.03, 2.75, -1.8], -Math.PI / 2, { scale: 1.3 });
  // Maschinenecke: Standbohrmaschine, Schraubstock, Hobel
  piece(ctx, "wooden_table_02", { vocab: "workbench" }, W / 2 - 0.45, -4.18, Math.PI / 2, { ssr: true });
  prop(ctx, "drill_press_01", "drillPress", [W / 2 - 0.42, 0.8, -4.45], -Math.PI / 2);
  prop(ctx, "bench_vice_01", "vice", [W / 2 - 0.62, 0.8, -3.85], -Math.PI / 2);


  // Zwei Stahlregale mit Kisten (Ostwand Süd)
  for (const z of [1.98, 2.94]) piece(ctx, "steel_frame_shelves_01", { vocab: "shelf" }, W / 2 - 0.32, z, -Math.PI / 2, { scale: [0.86, 1, 1] });
  const board = [0.1, 0.6, 1.1, 1.6];
  const store: [string, VocabKey, number, number, number, ModelOpts][] = [
    ["cardboard_box_01", "cardboard", 1.76, 0, 1.6, { scale: 0.85 }],
    ["plastic_crate_03", "crate", 2.18, 0, 1.55, { scale: 0.95 }],
    ["metal_toolbox", "toolbox", 1.8, 1, -1.5, {}],
    ["spray_paint_bottles", "bottle", 2.18, 1, -1.4, {}],
    ["plastic_crate_01", "crate", 1.82, 2, 1.6, { scale: 0.95 }],
    ["cardboard_box_01", "cardboard", 2.22, 2, 1.5, { scale: 0.7 }],
    ["wooden_crate_01", "crate", 2.0, 3, -1.57, { scale: 0.8 }],
    ["plastic_crate_03", "crate", 2.78, 0, 1.6, { scale: 0.95, color: "#8fb0c9" }],
    ["cardboard_box_01", "cardboard", 3.18, 0, 1.5, { scale: 0.8 }],
    ["cardboard_box_01", "cardboard", 2.76, 1, 1.65, { scale: 0.8 }],
    ["classic_laptop", "laptop", 3.12, 1, -1.4, { scale: 0.62 }],
    ["wicker_basket_01", "basket", 2.8, 2, -1.57, {}],
    ["boombox", "boombox", 3.0, 3, -1.5, { scale: 0.8 }],
  ];
  store.forEach(([n, v, z, k, r, o]) => prop(ctx, n, v, [W / 2 - 0.34, board[k] + 0.02, z], r, o));
  // zwei Fotos als rahmenlose Drucke: die Maker-Werkstatt mittig über den beiden Stahlregalen
  // (so breit wie beide zusammen, Mitte auf Höhe der Uhr), das Holz mittig über dem Fass der Lounge
  mount(ctx.root, item(canvasPrint(1.9, 1.52, { art: fotoArt(ctx, "werkstatt"), edge: dark }), { vocab: "painting", block: false, noBlob: true }), S, "e", 2.46, 2.75, 0.0);
  mount(ctx.root, item(canvasPrint(1.7, 1.133, { art: fotoArt(ctx, "holz"), edge: dark }), { vocab: "painting", block: false, noBlob: true }), S, "s", -5.35, 2.0, 0.0);
  // Lampen-Prototypen aus Karton über der Werkbank
  for (const [z, d, s2] of [
    [-2.6, 1.3, 0.22],
    [-1.6, 1.0, 0.16],
    [-0.7, 1.5, 0.2],
  ] as [number, number, number][]) {
    const lp = group();
    rod(lp, [0, 0, 0], [0, -d, 0], 0.004, dark, 4);
    M(G.cone(s2, s2 * 0.9, 6), card, [0, -d - s2 * 0.3, 0], undefined, lp);
    ctx.place(item(lp, { vocab: "prototype", block: false, noBlob: true }), W / 2 - 1.2, z, 0, { y: H - 0.2 });
  }

  // ---- Markt der Möglichkeiten (Nordwand West) --------------------------------------------
  // Ein kleines Handelszentrum für Erfindungen: drei Messekojen unter einer gemeinsamen Blende,
  // je eine Erfindung auf dem Sockel, dahinter ihre Tafel mit Problem, Lösung und Preis.
  const market = item(
    marketOfPossibilities(
      t("Markt der Möglichkeiten", "Market of possibilities"),
      t("Erfindungen aus Lengione – anschauen, ausprobieren, kaufen", "Inventions from Lengione – look, try, buy"),
      [
        { name: t("Lampe aus Wasserkocher", "Kettle lamp"), problem: t("Der alte Wasserkocher ist zu schade für den Müll.", "The old kettle is too good for the bin."), price: "24 €", kind: "lampe" },
        { name: t("Flasche V3", "Bottle V3"), problem: t("Trinkflaschen sind schwer und laufen aus.", "Water bottles are heavy and leak."), price: "12 €", kind: "flasche" },
        { name: t("Ladekabel-Ordner", "Cable organiser"), problem: t("Drei Ladekabel in der Tasche – und keins passt.", "Three chargers in the bag – and none fits."), price: "9 €", kind: "kabel" },
      ],
      { white: mat("#ddd7cc"), alu: steelLight, dark, card, bulb: ctx.bulb },
    ),
    { vocab: "marketStall", movable: false },
  );
  ctx.place(market, -4.85, -D / 2 + 0.08, 0);
  ctx.spot("pitch", market, { eye: [-4.85, 1.62, -1.75], look: [-4.85, 1.35, -D / 2] });
  const c1 = model("wooden_crate_02", { scale: 0.62, ry: Math.PI / 2 });
  c1.add(model("plastic_crate_01", { y: 0.29, ry: 0.3 }));
  ctx.place(item(c1, { vocab: "crate", movable: true, id: "kisten-1" }), -6.2, -2.95, 0.2);
  ctx.place(item(model("wooden_crate_01", { scale: 0.9 }), { vocab: "crate", movable: true, id: "kisten-2" }), -2.75, -3.6, -0.35);
  piece(ctx, "standing_chalkboard_01", { vocab: "chalkboard", movable: true, id: "kundenstopper" }, -3.0, -2.5, 0.5, { scale: 0.72 });

  // ---- Paletten-Sofa (Lenguini) -------------------------------------------------------------
  const sofaX = -6.35;
  const sofaZ = 3.25;
  ctx.place(item(palletSofa({ wood: pine, dark: pineDark, cushion: mat("#d8cfc2"), back: mat("#cfc5b6"), pillow: ctx.accent }), { vocab: "sofa", movable: true, id: "sofa" }), sofaX, sofaZ, Math.PI / 2);
  ctx.tutor({ x: sofaX + 0.08, z: sofaZ - 0.6, ry: Math.PI / 2, pose: "sit", seat: 0.44 });
  const rug = group();
  M(G.plane(2.6, 3.4), mat("#ffffff", { map: wovenRug("#d9c9b0", "#b5532a", 11), surf: "rug" }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), -4.95, 3.2, 0);
  const ct = group();
  for (const [x, z] of [
    [0, 0],
    [0.52, 0],
  ]) {
    const c = crate({ wood: pineDark }, 0.5, 0.36, 0.34);
    c.position.set(x, 0, z);
    ct.add(c);
  }
  B(ct, 1.1, 0.03, 0.5, oak, 0.26, 0.34, 0);
  cup(ct, 0.1, 0.37, 0.05, cream);
  cup(ct, 0.36, 0.37, -0.08, cream);
  ctx.place(item(ct, { vocab: "coffeeTable", movable: true, id: "kistentisch" }), -5.05, 3.0, Math.PI / 2);
  ctx.place(item(laptop(null, { body: mat("#c9c4bc") }), { vocab: "laptop", block: false, noBlob: true }), -5.03, 3.45, Math.PI / 2 + 0.3, { y: 0.37 });
  prop(ctx, "throw_pillows_01", "cushion", [-6.62, 0.47, 3.75], 1.35, { part: 0, tint: ctx.accent, rot: [-0.25, 0, 0] });
  ctx.place(item(arcLamp({ body: steel, bulb: ctx.bulb, cord: steel, base: mat("#f2ede4") }, 1.5, 2.1), { vocab: "floorLamp", movable: true, id: "bogenlampe" }), -6.6, 4.75, Math.PI);
  ctx.place(item(potted("pachira_aquatica_01", 1, { clay: true, w: 0.52, h: 0.44, scale: 1.02 }), { vocab: "plant", movable: true, id: "feige" }), -4.15, 4.7, 0);
  piece(ctx, "wine_barrel_01", { vocab: "barrel", movable: true, id: "beistell" }, -5.35, 4.72, 0.4, { scale: 0.82, ssr: true });
  prop(ctx, "industrial_pipe_lamp", "deskLamp", [-5.35, 0.715, 4.72], 2.6);

  // ---- Vom Buchdruck zum 3D-Druck (Südwand) --------------------------------------------------
  const printers = item(printerTimeline(ctx, t), { vocab: "invention", block: false, noBlob: true });
  printers.scale.setScalar(1.16);
  mount(ctx.root, printers, S, "s", 1.68, 1.02, 0.0);

  // ---- Versand: Lastenrad, Pakete, Palette (Südwand Ost) ------------------------------------
  const lab = canvasTex(
    600,
    220,
    (g, w, h) => {
      g.fillStyle = "#f6efe2";
      g.fillRect(0, 0, w, h);
      g.font = `700 92px ${HAND}`;
      g.fillStyle = ORANGE;
      g.fillText(t("Lieferung", "Delivery"), 30, 140);
      void h;
    },
    { wrap: false },
  );
  ctx.place(item(cargoBike({ frame: mat("#2f5d7a"), tyre: dark, box: pine, seat: dark, label: mat("#ffffff", { map: lab }) }), { vocab: "cargoBike", movable: true, id: "lastenrad" }), 2.2, D / 2 - 0.55, 0);
  const stack = group();
  for (const [x, y, z, r, k] of [[0, 0, 0, 0.1, 1.15], [0.02, 0.39, 0.01, -0.2, 0.95], [0.5, 0, 0.04, 1.4, 0.9], [0.48, 0.3, 0.02, 1.75, 0.72]]) stack.add(model("cardboard_box_01", { x, y, z, ry: r, scale: k }));
  ctx.place(item(stack, { vocab: "parcel", movable: true, id: "pakete" }), 4.05, D / 2 - 0.5, 0.1);
  piece(ctx, "hand_truck", { vocab: "handTruck", movable: true, id: "sackkarre" }, 3.35, D / 2 - 0.45, Math.PI + 0.15);
  const pp = group();
  for (let k = 0; k < 3; k++) {
    const p = pallet({ wood: pine, dark: pineDark });
    p.position.y = k * 0.144;
    pp.add(p);
  }
  for (const [x, y, z, r, k] of [[-0.36, 0.432, 0.02, 0.05, 1.1], [0.1, 0.432, 0, 1.6, 1.05], [0.46, 0.432, 0.06, 0.1, 0.8], [-0.3, 0.8, 0, 1.5, 0.85], [0.12, 0.8, 0.02, 0.2, 0.9]]) pp.add(model("cardboard_box_01", { x, y, z, ry: r, scale: k }));
  ctx.place(item(pp, { vocab: "pallet" }), 5.9, D / 2 - 0.55, 0);

  // ---- Licht ----------------------------------------------------------------------------------
  for (const [x, z] of [
    [bx - 0.5, -1.9],
    [-4.5, -4.0],
    [-5.0, 3.1],
    [4.3, -4.2],
    [2.6, 2.6],
  ] as [number, number][])
    ctx.place(item(model("hanging_industrial_lamp", { hang: true, scale: 1.02, swap: { glass: ctx.bulb } }), { vocab: "pendantLamp", block: false, noBlob: true }), x, z, x, { y: H - 0.18 });
  ctx.lampLight([tdX, 2.6, tdZ]);
  ctx.lampLight([bx - 0.6, 2.5, -1.8]);
  ctx.lampLight([-4.6, 2.5, -3.6]);
  ctx.lampLight([-5.0, 2.5, 3.1]);

  ctx.zone({ x0: -W / 2 + 0.3, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });

  // ---- Aussicht: Hamburg, die Speicherstadt ----------------------------------------------------
  canalView(ctx, gate, -W / 2);

  return {
    size: { w: W, d: D, h: H + HG },
    spawn: { x: 4.6, z: 3.5, yaw: 1.0, pitch: 0.02 },
    sunAz: Math.PI - 0.35,
    ...OUTSIDE_DEF,
    defaults: { wall: "#f7f3ee", floor: "beton", accent: "#F26A21" },
  };
};

/** Leuchtendes Fenster des Lasercutters. */
function glow2(hex: string) {
  const m = mat(hex);
  (m as THREE.MeshLambertMaterial).emissive = new THREE.Color(hex);
  (m as THREE.MeshLambertMaterial).emissiveIntensity = 0.35;
  return m;
}

/** Dach als ein Mesh pro Material. */
function bakeRoof(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.receiveShadow = true;
  });
}

/** Große Projekt-Werkbank: dicke Eichenplatte auf Stahlgestell, unten ein Boden mit Kisten. y = 0 am Boden. */
function projectBench(w: number, d: number, h: number, o: { top: THREE.Material; steel: THREE.Material; dark: THREE.Material; bin: THREE.Material; binB: THREE.Material }) {
  const g = group();
  RB(g, w, 0.07, d, 0.01, o.top, 0, h - 0.07, 0);
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) B(g, 0.06, h - 0.07, 0.06, o.steel, sx * (w / 2 - 0.1), 0, sz * (d / 2 - 0.1));
  for (const sz of [-1, 1]) B(g, w - 0.16, 0.05, 0.05, o.steel, 0, h - 0.16, sz * (d / 2 - 0.1));
  B(g, w - 0.2, 0.03, d - 0.24, o.top, 0, 0.2, 0);
  // Kisten auf dem unteren Boden, abwechselnd zwei Farben
  for (let k = 0; k < 6; k++) {
    const x = -w / 2 + 0.45 + k * ((w - 0.9) / 5);
    const m = k % 2 ? o.binB : o.bin;
    B(g, 0.42, 0.22, 0.5, m, x, 0.23, 0.18);
    B(g, 0.38, 0.02, 0.46, o.dark, x, 0.43, 0.18);
  }
  // Steckdosenleiste an der Vorderkante
  B(g, 0.5, 0.05, 0.05, o.dark, w / 2 - 0.5, h - 0.14, d / 2 - 0.02);
  return g;
}

/** Lötstation mit Kolben im Halter und Spule Lötzinn. y = 0 auf der Platte. */
function solderStation(o: { body: THREE.Material; steel: THREE.Material; accent: THREE.Material; cable: THREE.Material }) {
  const g = group();
  RB(g, 0.2, 0.1, 0.16, 0.01, o.body, 0, 0, 0);
  M(G.plane(0.07, 0.03), glow("#ff6a2a", { hdr: 1.4 }), [-0.04, 0.07, 0.081], undefined, g, { noShadow: true });
  C(g, 0.012, 0.012, 0.01, o.accent, 0.05, 0.06, 0.08, 12);
  // Halter (Spirale angedeutet) und Kolben
  C(g, 0.04, 0.05, 0.02, o.body, 0.2, 0, 0, 20);
  rod(g, [0.2, 0.02, 0], [0.24, 0.12, -0.04], 0.018, o.steel, 10);
  rod(g, [0.24, 0.12, -0.04], [0.28, 0.2, -0.08], 0.008, o.steel, 8);
  rod(g, [0.08, 0.04, 0], [0.22, 0.04, 0.02], 0.004, o.cable, 4);
  // Lötzinn
  const sp = group(g, [-0.18, 0.04, 0.02]);
  M(G.cyl(0.035, 0.035, 0.04, 20), o.steel, [0, 0, 0], [Math.PI / 2, 0, 0], sp);
  return g;
}

/** Monitor an einem Gelenkarm, festgeklemmt an der Plattenkante. y = 0 auf der Platte. */
function monitorArm(tex: THREE.Texture, o: { body: THREE.Material; steel: THREE.Material }) {
  const g = group();
  B(g, 0.06, 0.06, 0.08, o.steel, 0, 0, 0);
  rod(g, [0, 0.06, 0], [0, 0.42, 0], 0.018, o.steel, 10);
  rod(g, [0, 0.42, 0], [0, 0.48, 0.32], 0.014, o.steel, 10);
  const scr = group(g, [0, 0.5, 0.36]);
  scr.rotation.x = -0.08;
  RB(scr, 0.62, 0.38, 0.03, 0.006, o.body, 0, -0.19, 0);
  M(G.plane(0.59, 0.35), glow("#ffffff", { map: tex, hdr: 1.1 }), [0, 0, 0.016], undefined, scr, { noShadow: true });
  return g;
}

/** Geschlossener 3D-Drucker: Gehäuse mit Glastür, innen das halbfertige Teil. */
function enclosedPrinter(o: { body: THREE.Material; dark: THREE.Material; glass: THREE.Material; part: THREE.Material }) {
  const g = group();
  const w = 0.5;
  const h = 0.58;
  B(g, w, 0.04, w, o.dark, 0, 0, 0);
  B(g, w, 0.04, w, o.dark, 0, h - 0.04, 0);
  for (const sx of [-1, 1]) B(g, 0.03, h, w, o.body, sx * (w / 2 - 0.015), 0, 0);
  B(g, w, h, 0.02, o.body, 0, 0, -w / 2 + 0.01);
  M(G.plane(w - 0.06, h - 0.1), o.glass, [0, h / 2, w / 2 - 0.005], undefined, g, { noShadow: true });
  B(g, w - 0.1, 0.012, w - 0.12, o.dark, 0, 0.14, 0);
  C(g, 0.05, 0.06, 0.12, o.part, 0, 0.152, 0, 24);
  B(g, w - 0.08, 0.025, 0.04, o.dark, 0, 0.36, 0);
  M(G.plane(0.12, 0.05), glow("#bfe3ff", { hdr: 0.9 }), [0.12, h - 0.03, w / 2 - 0.004], undefined, g, { noShadow: true });
  return g;
}

/** Bildschirminhalt: technische Zeichnung des Entwurfs (Ansicht von vorn und von oben, Maße). */
function drawDraft(title: string) {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = "#1f2a30";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,255,255,0.07)";
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.fillStyle = "#e9eef0";
    g.font = `600 30px ${SANS}`;
    g.fillText(title, 32, 52);
    g.strokeStyle = "#F26A21";
    g.lineWidth = 4;
    // Vorderansicht: Kessel als Lampenschirm, Fuß, Stab
    const cx = w * 0.32;
    g.beginPath();
    g.moveTo(cx - 120, 250);
    g.quadraticCurveTo(cx, 130, cx + 120, 250);
    g.lineTo(cx + 95, 330);
    g.lineTo(cx - 95, 330);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.moveTo(cx, 330);
    g.lineTo(cx, 520);
    g.moveTo(cx - 110, 540);
    g.lineTo(cx + 110, 540);
    g.lineTo(cx + 90, 520);
    g.lineTo(cx - 90, 520);
    g.closePath();
    g.stroke();
    // Draufsicht
    g.strokeStyle = "#9fc3d6";
    g.beginPath();
    g.arc(w * 0.74, 320, 120, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(w * 0.74, 320, 40, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#9fc3d6";
    g.font = `500 22px ${SANS}`;
    g.fillText("Ø 240", w * 0.74 - 30, 480);
    g.fillText("h 410", cx + 140, 430);
  };
}

type MarketItem = { name: string; problem: string; price: string; kind: "lampe" | "flasche" | "kabel" };

/**
 * Markt der Möglichkeiten: drei Messekojen (je 1,2 m) aus Aluprofilen mit weißen Rückwänden unter
 * einer dunklen Blende mit dem Namen. Vor jeder Koje ein Sockel mit der Erfindung und einem
 * Preisschild, an der Rückwand die Tafel. Ursprung: Mitte der Rückwand am Boden, Kojen nach +z.
 */
function marketOfPossibilities(title: string, sub: string, items: MarketItem[], o: { white: THREE.Material; alu: THREE.Material; dark: THREE.Material; card: THREE.Material; bulb: THREE.Material }) {
  const g = group();
  const BAY = 1.2;
  const W = BAY * items.length;
  const HW = 2.3;
  // Profile und Rückwände
  for (let i = 0; i <= items.length; i++) B(g, 0.04, HW + 0.34, 0.04, o.alu, -W / 2 + i * BAY, 0, 0.03);
  for (const s of [-1, 1]) B(g, 0.04, HW + 0.34, 0.04, o.alu, s * (W / 2), 0, 0.62);
  for (const s of [-1, 1]) {
    B(g, 0.03, HW, 0.56, o.white, s * (W / 2), 0, 0.33);
    B(g, 0.04, 0.04, 0.6, o.alu, s * (W / 2), HW + 0.3, 0.33);
  }
  // Blende mit dem Namen
  const fascia = canvasTex(2048, 192, (c, w, h) => {
    c.fillStyle = "#2f3432";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#f6f3ee";
    c.font = `600 84px ${SANS}`;
    c.textBaseline = "middle";
    c.fillText(title, 56, h * 0.42);
    c.fillStyle = "#F26A21";
    c.fillRect(56, h * 0.8, 120, 6);
    c.fillStyle = "rgba(246,243,238,0.7)";
    c.font = `400 34px ${SANS}`;
    c.textAlign = "right";
    c.fillText(sub, w - 56, h * 0.5);
  });
  B(g, W + 0.04, 0.34, 0.05, o.dark, 0, HW, 0.06);
  M(G.plane(W, 0.32), mat("#ffffff", { map: fascia }), [0, HW + 0.17, 0.0855], undefined, g, { noShadow: true });
  items.forEach((it, i) => {
    const x = -W / 2 + BAY * (i + 0.5);
    B(g, BAY - 0.04, HW, 0.02, o.white, x, 0, 0.0);
    // Tafel an der Rückwand
    const board = canvasTex(700, 900, (c, w, h) => {
      c.fillStyle = "#2f3432";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#F26A21";
      c.font = `600 40px ${SANS}`;
      c.fillText(`0${i + 1}`, 48, 86);
      c.fillStyle = "#f6f3ee";
      c.font = `600 60px ${SANS}`;
      wrap(c, it.name, 48, 178, w - 96, 68);
      c.fillStyle = "rgba(246,243,238,0.3)";
      c.fillRect(48, 340, w - 96, 2);
      c.fillStyle = "rgba(246,243,238,0.85)";
      c.font = `400 40px ${SANS}`;
      wrap(c, it.problem, 48, 420, w - 96, 54);
      c.fillStyle = "rgba(246,243,238,0.3)";
      c.fillRect(48, h - 170, w - 96, 2);
      c.fillStyle = "#F26A21";
      c.font = `600 72px ${SANS}`;
      c.fillText(it.price, 48, h - 76);
    });
    M(G.plane(0.82, 1.05), mat("#ffffff", { map: board }), [x, 1.62, 0.0115], undefined, g, { noShadow: true });
    // Strahler unter der Blende
    const sx = x;
    C(g, 0.035, 0.035, 0.1, o.dark, sx, HW - 0.12, 0.2, 16);
    M(G.plane(0.05, 0.05), o.bulb, [sx, HW - 0.121, 0.2], [Math.PI / 2, 0, 0], g, { noShadow: true });
    // Sockel mit der Erfindung
    const pz = 0.58;
    B(g, 0.46, 0.94, 0.46, o.white, x, 0, pz);
    const top = 0.94;
    if (it.kind === "lampe") {
      C(g, 0.075, 0.085, 0.025, o.dark, x, top, pz, 24);
      rod(g, [x, top + 0.02, pz], [x, top + 0.3, pz], 0.006, o.alu, 8);
      const kettle = mat("#b8bbba", { surf: "metal" });
      C(g, 0.065, 0.1, 0.16, kettle, x, top + 0.22, pz, 28);
      M(G.torus(0.055, 0.008, 8, 24, Math.PI), o.dark, [x, top + 0.38, pz], undefined, g);
      rod(g, [x + 0.085, top + 0.27, pz], [x + 0.15, top + 0.33, pz], 0.012, kettle, 10);
      M(G.sph(0.034, 12, 8), o.bulb, [x, top + 0.215, pz], undefined, g);
    } else if (it.kind === "flasche") {
      const b = protoBottle(3);
      b.position.set(x, top, pz);
      g.add(b);
    } else {
      B(g, 0.3, 0.07, 0.16, o.card, x, top, pz);
      for (const k of [-1, 0, 1]) B(g, 0.006, 0.07, 0.16, o.dark, x + k * 0.075, top, pz);
      ["#2f3432", "#F26A21", "#d8d4cc"].forEach((col, k) => C(g, 0.028, 0.028, 0.03, mat(col), x - 0.1125 + k * 0.075, top + 0.035, pz, 18));
    }
    // Preisschild am Sockel
    const tag = canvasTex(256, 128, (c, w, h) => {
      c.fillStyle = "#fbf9f5";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#1C120C";
      c.font = `600 56px ${SANS}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(it.price, w / 2, h / 2);
    });
    M(G.plane(0.2, 0.1), mat("#ffffff", { map: tag }), [x, 0.78, pz + 0.2315], undefined, g, { noShadow: true });
  });
  return g;
}

/** Text in Zeilen umbrechen (Canvas) */
function wrap(c: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (c.measureText(next).width > max && line) {
      c.fillText(line, x, y);
      line = word;
      y += lh;
    } else line = next;
  }
  if (line) c.fillText(line, x, y);
}
