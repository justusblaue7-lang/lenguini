import * as THREE from "three";
import { B, C, G, M, RB, bake, group, item, mat, rod, worldUV, type V3 } from "../kit";
import { shell, gridWindow, door, mount, type Opening } from "../architecture";
import { barStool, coffeeTable, arcLamp, pendantDome, plantFig, plantSnake, table } from "../furniture";
import { workbench, pegboard, printer3d, protoBottle, laptop, sheet, cup, nameTent, piggyBank } from "../props";
import {
  neonSign,
  chalkTex,
  annoyanceWallTex,
  cuttingMatTex,
  knolledKettle,
  ideaDice,
  materialLibrary,
  palletSofa,
  crate,
  stripeTex,
  marketStall,
  laserCutter,
  cargoBike,
  parcels,
  cardboardProtos,
  rollingBoard,
  extinguisher,
  slidingGate,
  corrugatedTex,
  pallet,
  inventionTex,
} from "../props-workshop";
import { wallBoard } from "../props";
import { brick, canvasTex, documentTex, pencil, rng, wovenRug, HAND, INK, ORANGE } from "../textures";
import { tentTex, handTex } from "./common";
import { skyDome, OUTSIDE_DEF } from "./outside";
import { yardNear, YARD_VIEW } from "./yard";
import { backdrop } from "../backdrop";
import type { RoomBuilder } from "../ctx";

/**
 * F – Mein erstes Business: die Ideenwerkstatt. Eine eingeschossige Shedhalle im Fabrikhof –
 * Sägezahndach mit Oberlichtern nach Norden, Stahlfachwerk, geweißter Backstein, Betonboden,
 * ein großes Schiebetor steht offen zum Hof. Alles hier soll auf Produktideen bringen:
 * die Ärgernis-Wand unter der Neonschrift „Was nervt dich?“, ein zerlegter Wasserkocher mit dem
 * Was-wäre-wenn-Würfel, die Materialbibliothek, die Prototypen-Werkbank mit Lasercutter und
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
  ctx.wall.map = brick(4, true);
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
  const roofUnder = mat("#f1ece4");
  const lamp = { body: mat("#2f4a3f"), bulb: ctx.bulb, cord: dark };

  // ---- Sägezahndach: drei Sheds à 4 m, Oberlichter nach Norden ----------------------------
  const roof = group();
  const teeth = [-D / 2, -D / 2 + TD, -D / 2 + 2 * TD];
  const L = Math.hypot(TD, HG);
  const slope = Math.atan2(HG, TD);
  for (const zA of teeth) {
    const zB = zA + TD;
    const panel = M(G.box(W + 0.6, 0.14, L + 0.1), roofUnder, [0, H + HG / 2 + 0.07, (zA + zB) / 2], [slope, 0, 0], roof);
    panel.castShadow = true;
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
  const sheet2 = mat("#ffffff", { map: corrugatedTex("#6f7d78") });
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

  // ---- Nordwand: „Was nervt dich?“ über der Ärgernis-Wand ---------------------------------
  const neon = neonSign(t("Was nervt dich?", "What bugs you?"), 3.4, { color: "#ff7a2e", mount: steelLight, hdr: 1.7 });
  mount(ctx.root, item(neon, { vocab: "neonSign", block: false, noBlob: true }), S, "n", -0.6, 3.15, 0.0);
  const wall = item(wallBoard(4.4, 2.2, annoyanceWallTex(t), { frame: oak, depth: 0.04 }), { vocab: "stickyNote", block: false, noBlob: true });
  mount(ctx.root, wall, S, "n", -0.6, 0.85, 0.0);
  ctx.spot("interviews", wall, { eye: [-0.6, 1.66, -1.8], look: [-0.6, 1.92, -D / 2] });

  // ---- Zerlegt-Tisch in der Mitte ---------------------------------------------------------
  const tdX = -0.6;
  const tdZ = -1.0;
  ctx.place(item(table(2.4, 1.2, 0.92, { top: oak, legs: steel, style: "steel", thick: 0.06 }), { vocab: "table" }), tdX, tdZ, 0);
  const tear = group();
  M(G.plane(1.6, 0.9), mat("#ffffff", { map: cuttingMatTex() }), [0, 0.003, 0], [-Math.PI / 2, 0, 0], tear, { noShadow: true });
  const parts = knolledKettle({ shell: mat("#e7e2d8"), dark, metal: mat("#b9bec0"), copper: mat("#b87333"), pcb: mat("#2f6d4a"), accent: ctx.accent });
  parts.position.y = 0.005;
  tear.add(parts);
  ctx.place(item(tear, { vocab: "parts", block: false, noBlob: true }), tdX - 0.15, tdZ, 0, { y: 0.92 });
  ctx.spot("zerlegt", tear, { eye: [tdX + 0.2, 1.95, tdZ + 1.55], look: [tdX - 0.15, 0.95, tdZ - 0.05] });
  const dice = ideaDice(t, 0.2);
  ctx.place(item(dice, { vocab: "dice", block: false, noBlob: true }), tdX + 0.88, tdZ + 0.22, 0.4, { y: 0.92 });
  ctx.place(item(nameTent(tentTex(t("Was wäre, wenn …?", "What if …?")), { card: mat("#fbf8f2") }), { vocab: "indexCard", block: false, noBlob: true }), tdX + 0.86, tdZ - 0.3, -0.3, { y: 0.92 });
  const tools = group();
  for (let k = 0; k < 3; k++) rod(tools, [k * 0.04, 0.008, 0], [k * 0.04 + 0.02, 0.008, 0.18], 0.006, [dark, ctx.accent, steelLight][k], 6);
  ctx.place(item(tools, { vocab: "tools", block: false, noBlob: true }), tdX + 0.75, tdZ + 0.38, 0.3, { y: 0.92 });
  for (const [x, z, r] of [
    [tdX - 0.7, tdZ + 0.85, 0.1],
    [tdX + 0.4, tdZ + 0.85, -0.2],
    [tdX - 0.3, tdZ - 0.85, Math.PI],
    [tdX + 1.5, tdZ + 0.1, -Math.PI / 2],
  ] as [number, number, number][])
    ctx.place(item(barStool({ shell: pine, frame: steel, h: 0.66 }), { vocab: "stool", movable: true, id: `hocker-${x.toFixed(1)}-${z.toFixed(1)}` }), x, z, r);

  // Geschäftsmodell auf dem Rollboard
  ctx.place(item(rollingBoard(modelTex(t), { frame: steelLight, wheel: dark }), { vocab: "whiteboard", movable: true, id: "rollboard" }), 2.4, -2.1, -Math.PI / 2 + 0.35);

  // ---- Materialbibliothek (Nordwand Ost) ---------------------------------------------------
  ctx.place(item(materialLibrary(2.8, 2.3, { frame: steel, shelf: pine, label: cream }), { vocab: "materialSample" }), 4.3, -D / 2 + 0.26, 0);

  // ---- Prototypen-Werkbank (Ostwand) --------------------------------------------------------
  const bx = W / 2 - 0.45;
  ctx.place(item(workbench(2.6, { top: oak, steel, extra: ctx.accent }), { vocab: "workbench" }), bx, -1.8, -Math.PI / 2);
  mount(ctx.root, item(pegboard(2.6, 1.15, { board: oak, tool: steelLight, handle: dark }), { vocab: "tools", block: false, noBlob: true }), S, "e", -1.8, 1.25, 0.0);
  const protos = group();
  ([0, 1, 2, 3] as const).forEach((k) => {
    const b = protoBottle(k);
    b.position.set(-0.45 + k * 0.3, 0, 0);
    protos.add(b);
  });
  ctx.place(item(protos, { vocab: "prototype", block: false, noBlob: true }), bx - 0.1, -2.0, -Math.PI / 2, { y: 0.91 });
  ctx.spot("prototypen", protos, { eye: [bx - 1.95, 1.55, -2.05], look: [bx - 0.1, 1.02, -2.0] });
  ctx.place(item(nameTent(tentTex("?,– €"), { card: mat("#fbf8f2") }), { vocab: "priceTag", block: false, noBlob: true }), bx - 0.32, -1.45, -Math.PI / 2 - 0.2, { y: 0.91 });
  ctx.place(item(cardboardProtos({ card, dark, foam: mat("#9fb7a7"), accent: ctx.accent }), { vocab: "cardboard", block: false, noBlob: true }), bx - 0.05, -0.75, -Math.PI / 2, { y: 0.91 });
  ctx.place(item(printer3d({ frame: steel, bed: mat("#e9e3da"), part: ctx.accent }), { vocab: "printer3d", block: false, noBlob: true }), bx, -2.8, -Math.PI / 2, { y: 0.91 });
  const sk = documentTex(t("Flasche V3", "Bottle V3"), [t("Zu schwer – Wand dünner.", "Too heavy – thinner wall."), t("Deckel klemmt.", "Lid sticks."), "~"], { seed: 21, w: 1024, h: 1448 });
  const papers = group();
  sheet(papers, 0.21, 0.297, sk, 0, 0, 0, 0.2);
  sheet(papers, 0.21, 0.297, documentTex(t("Test 2", "Test 2"), ["~", "~"], { seed: 22 }), 0.25, 0.001, 0.05, -0.3);
  ctx.place(item(papers, { vocab: "document", block: false, noBlob: true }), bx - 0.15, -1.15, -Math.PI / 2, { y: 0.91 });
  ctx.place(item(laserCutter({ body: mat("#e9e6df"), dark: mat("#2f3432"), lid: glow2("#ff8a3d"), accent: ctx.accent }), { vocab: "laserCutter" }), W / 2 - 0.5, 0.9, -Math.PI / 2);
  ctx.place(item(plantSnake(0.9, { pot: steelLight, leaf: mat("#52704a", { side: THREE.DoubleSide }), seed: 3 }), { vocab: "plant", movable: true, id: "bogenhanf" }), W / 2 - 0.45, -4.4, 0);

  // Schwerlastregal mit Kisten und Behältern (Ostwand Süd), Skizzenbahn über dem Lasercutter
  const rack = group();
  for (const x of [-0.8, 0.8]) for (const z of [-0.25, 0.25]) B(rack, 0.06, 2.4, 0.06, ctx.accent, x, 0, z);
  const binCols = [mat("#3A6EA5"), mat("#e7c85a"), mat("#c8372d"), mat("#2f5d4f")];
  for (let j = 0; j < 4; j++) {
    const y = 0.15 + j * 0.62;
    B(rack, 1.7, 0.04, 0.56, pine, 0, y, 0);
    B(rack, 1.7, 0.06, 0.04, ctx.accent, 0, y - 0.03, 0.27);
    for (let k = 0; k < 4; k++) {
      if ((j + k) % 3 === 0) B(rack, 0.36, 0.3, 0.44, card, -0.6 + k * 0.4, y + 0.04, 0);
      else {
        B(rack, 0.34, 0.2, 0.42, binCols[(j * 2 + k) % 4], -0.6 + k * 0.4, y + 0.04, 0);
        B(rack, 0.14, 0.05, 0.005, cream, -0.6 + k * 0.4, y + 0.12, 0.212);
      }
    }
  }
  ctx.place(item(rack, { vocab: "shelf" }), W / 2 - 0.35, 2.45, -Math.PI / 2);
  const roll = wallBoard(2.2, 1.1, handTex([t("# Skizzen", "# Sketches"), t("Lampe aus Karton?", "Cardboard lamp?"), "~", t("Ladekabel-Ordner", "Charger organiser"), "~", t("Brotdose, die nicht ausläuft", "Lunchbox that doesn’t leak"), "~"], { w: 1400, h: 700, bg: "#d9b58a", seed: 33, scale: 0.62 }), { frame: dark, depth: 0.01 });
  mount(ctx.root, item(roll, { vocab: "document", block: false, noBlob: true }), S, "e", 0.9, 1.45, 0.0);
  // Werkzeugwagen
  const cart = group();
  RB(cart, 0.75, 0.82, 0.45, 0.03, mat("#c8372d"), 0, 0.08, 0);
  for (let k = 0; k < 4; k++) B(cart, 0.7, 0.012, 0.005, dark, 0, 0.25 + k * 0.17, 0.226);
  for (const [x, z] of [
    [-0.3, -0.18],
    [0.3, -0.18],
    [-0.3, 0.18],
    [0.3, 0.18],
  ])
    C(cart, 0.04, 0.04, 0.03, dark, x, 0.02, z, 12).rotation.z = Math.PI / 2;
  ctx.place(item(cart, { vocab: "tools", movable: true, id: "werkzeugwagen" }), 5.3, 0.1, -Math.PI / 2 + 0.2);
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

  // ---- Marktstand am Tor --------------------------------------------------------------------
  const products = [0, 1, 2, 3, 4, 5, 6].map((k) => {
    const p = k % 3 === 2 ? group() : protoBottle(3);
    if (k % 3 === 2) B(p, 0.11, 0.14, 0.09, card, 0, 0, 0);
    return p;
  });
  const stall = marketStall(chalkTex([t("# Pitch · 1:30", "# Pitch · 1:30"), t("Problem?", "Problem?"), "~", t("Lösung?", "Solution?"), "~", t("Preis?", "Price?"), "~", t("! Bitte?", "! Ask?")], { w: 700, h: 930, seed: 6 }), {
    wood: pine,
    frame: steel,
    awning: stripeTex("#F26A21", "#f6efe2", 10),
    products,
    till: mat("#4a6f8a"),
    accent: ctx.accent,
  });
  ctx.place(item(stall.group, { vocab: "marketStall", movable: false }), -4.5, -4.3, 0.1);
  ctx.spot("pitch", stall.group, { eye: [-4.1, 1.62, -1.6], look: [-4.4, 1.15, -4.1] });
  for (const [x, z, r] of [
    [-6.2, -2.2, 0.4],
    [-2.9, -3.0, -0.3],
  ] as [number, number, number][]) {
    const cr = group();
    const c1 = crate({ wood: pineDark }, 0.5, 0.36, 0.3);
    cr.add(c1);
    const c2 = crate({ wood: pine }, 0.5, 0.36, 0.3);
    c2.position.set(0.04, 0.3, 0);
    c2.rotation.y = 0.2;
    cr.add(c2);
    ctx.place(item(cr, { vocab: "crate", movable: true, id: `kisten-${x}` }), x, z, r);
  }
  ctx.place(item(piggyBank({ body: ctx.accent, dark }), { vocab: "piggyBank", block: false, noBlob: true }), -3.75, -4.2, -0.5, { y: 0.88 });

  // ---- Paletten-Sofa (Lenguini) -------------------------------------------------------------
  const sofaX = -6.35;
  const sofaZ = 3.25;
  ctx.place(item(palletSofa({ wood: pine, dark: pineDark, cushion: mat("#d8cfc2"), back: mat("#cfc5b6"), pillow: ctx.accent }), { vocab: "sofa", movable: true, id: "sofa" }), sofaX, sofaZ, Math.PI / 2);
  ctx.tutor({ x: sofaX + 0.08, z: sofaZ - 0.6, ry: Math.PI / 2, pose: "sit", seat: 0.44 });
  const rug = group();
  M(G.plane(2.6, 3.4), mat("#ffffff", { map: wovenRug("#d9c9b0", "#b5532a", 11) }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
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
  ctx.place(item(arcLamp({ body: steel, bulb: ctx.bulb, cord: steel, base: mat("#f2ede4") }, 1.5, 2.1), { vocab: "floorLamp", movable: true, id: "bogenlampe" }), -6.6, 4.75, Math.PI);
  ctx.place(item(plantFig(2.1, { pot: cream, leaf: mat("#5f7a4f", { side: THREE.DoubleSide }), stem: mat("#6b4e3d"), seed: 6 }), { vocab: "plant", movable: true, id: "feige" }), -4.1, 4.8, 0);
  ctx.place(item(coffeeTable(0.3, 0.45, { top: oak, base: steel, drum: true }), { vocab: "sideTable", movable: true, id: "beistell" }), -5.4, 4.85, 0);

  // ---- Ideen-Galerie: Ärger → Erfindung (Südwand) --------------------------------------------
  const A = t("Ärger|", "Annoyance|");
  const I = t("Idee|", "Idea|");
  const cards = [
    { year: "1955", title: t("Klettverschluss", "Hook-and-loop fastener"), annoy: A + t("Kletten im Hundefell, nach jedem Spaziergang.", "Burrs stuck in the dog’s fur after every walk."), idea: I + t("Unters Mikroskop damit – winzige Haken. Das kann man nachbauen.", "Under the microscope – tiny hooks. That can be copied."), who: "George de Mestral", icon: 0 },
    { year: "1908", title: t("Kaffeefilter aus Papier", "Paper coffee filter"), annoy: A + t("Kaffeesatz zwischen den Zähnen.", "Coffee grounds between your teeth."), idea: I + t("Löschpapier aus dem Schulheft des Sohnes in eine gelochte Dose.", "Blotting paper from her son’s exercise book in a pierced tin."), who: "Melitta Bentz", icon: 1 },
    { year: "1903", title: t("Scheibenwischer", "Windscreen wiper"), annoy: A + t("Im Schneetreiben muss der Straßenbahnfahrer ständig das Fenster öffnen.", "In the snow the tram driver keeps having to open the window to see."), idea: I + t("Ein Hebel innen, ein Gummiarm außen.", "A lever inside, a rubber arm outside."), who: "Mary Anderson", icon: 2 },
    { year: "1886", title: t("Spülmaschine", "Dishwasher"), annoy: A + t("Das Personal zerbricht beim Spülen das gute Porzellan.", "The staff keep chipping the good china while washing up."), idea: I + t("Teller in ein Drahtgestell, Wasser kommt von unten.", "Plates in a wire rack, water sprays from below."), who: "Josephine Cochrane", icon: 3 },
    { year: "1980", title: t("Haftnotizen", "Sticky notes"), annoy: A + t("Lesezeichen fallen im Chor aus dem Liederbuch.", "Bookmarks keep falling out of the choir hymnbook."), idea: I + t("Ein Kleber, der eigentlich zu schwach war.", "A glue that was actually too weak."), who: "Spencer Silver & Art Fry", icon: 4 },
  ];
  const gal = group();
  cards.forEach((c, i) => {
    const fr = group(gal, [i * 0.98, 0, 0]);
    B(fr, 0.8, 1.06, 0.03, oak, 0, 0, 0);
    M(G.plane(0.72, 0.96), mat("#ffffff", { map: inventionTex({ ...c, seed: 40 + i }) }), [0, 0.53, 0.017], undefined, fr, { noShadow: true });
  });
  const galTitle = group(gal, [1.96, 1.2, 0]);
  M(G.plane(2.4, 0.3), mat("#ffffff", { map: tentTex(t("Ärger → Erfindung", "Annoyance → invention")) }), [0, 0.15, 0.01], undefined, galTitle, { noShadow: true });
  mount(ctx.root, item(bake(gal), { vocab: "painting", block: false, noBlob: true }), S, "s", 0.9, 1.1, 0.0);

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
  ctx.place(item(parcels({ card, tape: mat("#d9c8a8") }, 5), { vocab: "parcel", movable: true, id: "pakete" }), 4.3, D / 2 - 0.5, 0.1);
  const pp = group();
  for (let k = 0; k < 3; k++) {
    const p = pallet({ wood: pine, dark: pineDark });
    p.position.y = k * 0.144;
    pp.add(p);
  }
  const pk = parcels({ card, tape: mat("#d9c8a8") }, 9);
  pk.position.y = 0.432;
  pp.add(pk);
  ctx.place(item(pp, { vocab: "pallet" }), 5.9, D / 2 - 0.55, 0);

  // ---- Licht ----------------------------------------------------------------------------------
  for (const [x, z] of [
    [tdX - 0.6, tdZ],
    [tdX + 0.7, tdZ],
    [bx - 0.5, -1.9],
    [-4.5, -4.0],
    [-5.0, 3.1],
    [4.3, -4.2],
    [2.6, 2.6],
  ] as [number, number][])
    ctx.place(item(pendantDome(0.26, H - 2.95, lamp), { vocab: "pendantLamp", block: false, noBlob: true }), x, z, 0, { y: H - 0.18 });
  ctx.lampLight([tdX, 2.6, tdZ]);
  ctx.lampLight([bx - 0.6, 2.5, -1.8]);
  ctx.lampLight([-4.6, 2.5, -3.6]);
  ctx.lampLight([-5.0, 2.5, 3.1]);

  ctx.zone({ x0: -W / 2 + 0.3, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });

  // ---- Hof ------------------------------------------------------------------------------------
  skyDome(ctx);
  backdrop(ctx, YARD_VIEW);
  yardNear(ctx);
  const glass = ctx.glass as THREE.MeshBasicMaterial;
  glass.transparent = true;
  glass.opacity = 0.05;
  glass.depthWrite = false;

  return {
    size: { w: W, d: D, h: H + HG },
    spawn: { x: 4.6, z: 3.5, yaw: 1.0, pitch: 0.02 },
    sunAz: Math.PI - 0.35,
    ...OUTSIDE_DEF,
    defaults: { wall: "#f3eee6", floor: "beton", accent: "#F26A21" },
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

/** Geschäftsmodell auf dem Rollboard: vier Felder, darunter das Startkapital. */
function modelTex(t: (de: string, en: string) => string) {
  return canvasTex(
    1400,
    810,
    (g, w, h) => {
      const r = rng(12);
      g.fillStyle = "#FDFCF9";
      g.fillRect(0, 0, w, h);
      g.font = `700 64px ${HAND}`;
      g.fillStyle = ORANGE;
      g.fillText(t("Geschäftsmodell", "Business model"), 70, 96);
      g.strokeStyle = "rgba(28,18,12,0.75)";
      g.lineWidth = 5;
      const x0 = 70;
      const x1 = w - 70;
      const y0 = 140;
      const y1 = h - 130;
      const xm = (x0 + x1) / 2;
      const ym = (y0 + y1) / 2;
      pencil(g, x0, y0, x1, y0, r, 3);
      pencil(g, x0, y1, x1, y1, r, 3);
      pencil(g, x0, y0, x0, y1, r, 3);
      pencil(g, x1, y0, x1, y1, r, 3);
      pencil(g, xm, y0, xm, y1, r, 3);
      pencil(g, x0, ym, x1, ym, r, 3);
      const boxes = [t("Wer kauft?", "Who buys?"), t("Was ist es wert?", "What is it worth?"), t("Was kostet es?", "What does it cost?"), t("Wie erfährt man davon?", "How do people hear of it?")];
      boxes.forEach((b, i) => {
        const bx = (i % 2 ? xm : x0) + 26;
        const by = (i < 2 ? y0 : ym) + 62;
        g.font = `600 44px ${HAND}`;
        g.fillStyle = INK;
        g.fillText(b, bx, by);
      });
      g.font = `700 50px ${HAND}`;
      g.fillStyle = INK;
      const cap = t("Startkapital: 500 €", "Start-up capital: €500");
      g.fillText(cap, 70, h - 50);
      const cw = g.measureText(cap).width;
      g.strokeStyle = ORANGE;
      g.lineWidth = 6;
      pencil(g, 70, h - 34, 70 + cw, h - 36, r, 2);
      pencil(g, 74, h - 22, 70 + cw - 6, h - 22, r, 2);
    },
    { wrap: false },
  );
}
