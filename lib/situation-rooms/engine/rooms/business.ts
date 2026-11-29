import * as THREE from "three";
import { G, M, group, item, mat } from "../kit";
import { shell, gridWindow, door, mount, stair, ibeam, type Opening } from "../architecture";
import { sofa, coffeeTable, arcLamp, pendantGlobe, plantFig, plantSnake, plantSmall, table, desk, officeChair, shelving, chair, loungeChair, sideboard } from "../furniture";
import { easel, wallBoard, workbench, pegboard, printer3d, protoBottle, laptop, sheet, cup, nameTent, piggyBank } from "../props";
import { brick, canvasTex, documentTex, pencil, planks, rng, wovenRug, HAND, INK, ORANGE } from "../textures";
import { handTex, notesTex, gallery, tentTex } from "./common";
import { outside, OUTSIDE_DEF } from "./outside";
import type { RoomBuilder } from "../ctx";

/**
 * A – Mein erstes Business: Werkstatt-Loft nach der Vorlage (Galerie mit Stahltreppe,
 * Industriefenster, Holzdecke mit Stahlträgern, Sofa-Ecke). Unten bauen, oben rechnen.
 * Lenguini sitzt auf dem Sofa – Platz für eine zweite Person neben ihm.
 */
export const buildBusiness: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 13;
  const D = 11;
  const H = 6.4;
  const GY = 3.1;
  ctx.levels[1] = GY;
  const openings: Opening[] = [
    { side: "w", at: 1.7, w: 5.0, y0: 0.7, y1: 5.7 },
    { side: "s", at: -4.6, w: 1.1, y0: 0, y1: 2.3 },
    { side: "e", at: -4.0, w: 1.8, y0: GY + 0.6, y1: GY + 2.6 },
  ];
  ctx.wall.map = brick(4, true);
  const ceiling = mat("#ffffff", { map: planks({ base: "#d4ad7f", seed: 17, rows: 10, vary: 0.05 }) });
  const sh = shell({ w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling, wallTile: 2 });
  ctx.root.add(sh.group);

  const steel = mat("#2e2a28");
  const steelLight = mat("#4a4542");
  const oak = mat("#c99a68");
  const cream = mat("#efe7da");
  const greyFabric = mat("#b9b3aa");
  const lamp = { body: steel, bulb: ctx.bulb, cord: steel };

  // Industriefenster West (über zwei Geschosse), kleines Fenster oben Ost, Tür
  mount(ctx.root, gridWindow(5.0, 5.0, 5, 6, { frame: steel, glass: ctx.glass, bar: 0.045, sill: steelLight }), { w: W, d: D }, "w", 1.7, 0.7);
  mount(ctx.root, gridWindow(1.8, 2.0, 3, 3, { frame: steel, glass: ctx.glass, bar: 0.045 }), { w: W, d: D }, "e", -4.0, GY + 0.6);
  mount(ctx.root, door(1.1, 2.3, { frame: steel, leaf: mat("#3d3733"), handle: steelLight }), { w: W, d: D }, "s", -4.6, 0);

  // Stahlträger unter der Holzdecke
  for (let i = 0; i < 5; i++) {
    const b = ibeam(W, 0.3, 0.16, steel);
    b.position.set(0, H, -4.4 + i * 2.2);
    ctx.root.add(item(b, { vocab: "beam", block: false, noBlob: true }));
  }

  // Galerie mit Treppe an der Ostwand
  const gal = gallery(ctx, {
    x0: -W / 2,
    x1: W / 2,
    z0: -D / 2,
    z1: -2.2,
    y: GY,
    under: mat("#e9e3da"),
    beam: steel,
    post: steel,
    rail: steel,
    columns: [-4.4, -0.6, 3.2],
    railFrom: -W / 2,
    railTo: 5.1,
  });
  const st = stair(1.15, 3.6, GY, { tread: oak, steel, rail: steel, rails: [-1] });
  st.userData.walk = 2;
  ctx.place(st, 5.75, 1.4, 0, { meta: { vocab: "stairs", block: false, noBlob: true } });
  ctx.zone({ x0: 5.35, z0: -2.7, x1: 6.15, z1: 1.4, level: 2, y: 0, ramp: { axis: "z", from: 1.4, to: -2.2, y0: 0, y1: GY } });
  ctx.block(5.15, -2.2, W / 2, 0.85, 0);
  ctx.plan({ x0: 5.2, z0: -2.2, x1: 6.3, z1: 1.4, kind: "stair" });

  // Schild an der Galeriekante
  const sign = group();
  M(G.plane(2.4, 0.3), ctx.signSlot(2.4 / 0.3), [0, 0, 0], undefined, sign);
  sign.position.set(-1.2, GY - 0.17, -2.2 + 0.145);
  ctx.root.add(item(sign, { vocab: "sign", block: false, noBlob: true }));
  void gal;

  // Sofa-Ecke am Fenster
  ctx.place(item(sofa(3.0, { fabric: greyFabric, legs: steel, pillows: [ctx.accent, mat("#efe7da")] }), { vocab: "sofa", movable: true, id: "sofa" }), -3.4, -0.55, 0);
  ctx.place(item(sofa(2.0, { fabric: greyFabric, legs: steel, pillows: [ctx.accent] }), { vocab: "sofa", movable: true, id: "sofa-2" }), -5.4, 1.35, Math.PI / 2);
  const rug = group();
  M(G.plane(3.6, 2.7), mat("#ffffff", { map: wovenRug("#d8c8b0", "#8f6a4a", 5) }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), -3.5, 1.1, 0);
  ctx.place(item(coffeeTable(0.42, 0.42, { top: oak, base: steel, drum: true }), { vocab: "coffeeTable", movable: true, id: "tisch-1" }), -3.9, 1.0, 0);
  ctx.place(item(coffeeTable(0.32, 0.5, { top: oak, base: steel, drum: true }), { vocab: "sideTable", movable: true, id: "tisch-2" }), -3.0, 1.45, 0);
  const tableCups = group();
  cup(tableCups, 0, 0, 0, cream);
  cup(tableCups, 0.16, 0, 0.1, cream);
  ctx.place(item(tableCups, { vocab: "cup", block: false, noBlob: true }), -4.0, 1.0, 0.3, { y: 0.42 });
  ctx.place(item(arcLamp({ body: steel, bulb: ctx.bulb, cord: steel, base: mat("#f2ede4") }, 1.6, 2.15), { vocab: "floorLamp", movable: true, id: "bogenlampe" }), -6.0, 2.9, -0.55);
  ctx.place(item(plantFig(2.2, { pot: cream, leaf: mat("#5f7a4f", { side: THREE.DoubleSide }), stem: mat("#6b4e3d"), seed: 6 }), { vocab: "plant", movable: true, id: "feige" }), -5.9, -1.6, 0);
  for (const [x, z, h] of [
    [-3.2, 0.7, 3.4],
    [-4.4, 1.2, 3.8],
    [1.8, 0.8, 3.6],
  ] as [number, number, number][])
    ctx.place(item(pendantGlobe(0.17, H - h, lamp), { vocab: "pendantLamp", block: false, noBlob: true }), x, z, 0, { y: H });
  ctx.lampLight([-3.6, 2.7, 0.8]);
  ctx.lampLight([1.8, 2.6, 0.8]);

  // Pitch-Staffelei, zur Sofa-Ecke gedreht
  const ea = item(
    easel(handTex([t("# Pitch · 1:30", "# Pitch · 1:30"), t("Problem", "Problem"), "~", t("Lösung", "Solution"), "~", t("Geschäftsmodell", "Business model"), "~", t("Unsere Bitte", "Our ask"), "~"], { seed: 9, w: 1024, h: 1340 }), { wood: oak }),
    { vocab: "easel", movable: true, id: "staffelei" },
  );
  ctx.place(ea, -1.05, 0.45, 0.42);
  ctx.spot("pitch", ea, { eye: [-0.2, 1.62, 2.4], look: [-1.05, 1.28, 0.45] });

  // Prototypen-Tisch
  ctx.place(item(table(2.6, 1.1, 0.92, { top: oak, legs: steel, style: "steel", thick: 0.06 }), { vocab: "table" }), 1.8, 0.8, 0);
  const protos = group();
  ([0, 1, 2, 3] as const).forEach((k) => {
    const b = protoBottle(k);
    b.position.set(-0.6 + k * 0.38, 0, 0);
    protos.add(b);
  });
  ctx.place(item(protos, { vocab: "prototype", block: false, noBlob: true }), 1.65, 0.62, 0, { y: 0.92 });
  ctx.spot("prototypen", protos, { eye: [1.55, 1.5, 2.55], look: [1.65, 1.0, 0.62] });
  ctx.place(item(nameTent(tentTex("?,– €"), { card: mat("#fbf8f2") }), { vocab: "priceTag", block: false, noBlob: true }), 1.7, 1.05, -0.15, { y: 0.92 });
  const sk = documentTex(t("Flasche V3", "Bottle V3"), [t("Zu schwer – Wand dünner.", "Too heavy – thinner wall."), t("Deckel klemmt.", "Lid sticks."), "~"], { seed: 21, w: 1024, h: 1448 });
  const papers = group();
  sheet(papers, 0.21, 0.297, sk, 0, 0, 0, 0.2);
  sheet(papers, 0.21, 0.297, documentTex(t("Test 2", "Test 2"), ["~", "~"], { seed: 22 }), 0.25, 0.001, 0.05, -0.3);
  ctx.place(item(papers, { vocab: "document", block: false, noBlob: true }), 2.6, 1.05, 0, { y: 0.92 });
  ctx.place(item(laptop(null, { body: mat("#c9c4bc") }), { vocab: "laptop", block: false, noBlob: true }), 0.75, 1.0, 0.3, { y: 0.92 });
  for (const [x, z, r] of [
    [1.2, 1.75, Math.PI + 0.1],
    [2.4, 1.75, Math.PI - 0.15],
    [1.8, -0.15, 0.05],
  ] as [number, number, number][])
    ctx.place(item(chair({ frame: steel, seat: oak }), { vocab: "chair", movable: true, id: `stuhl-${x}-${z}` }), x, z, r);

  // Interview-Wand an der Ostwand
  const quotes = [
    { de: "Ich merke erst abends, dass ich nichts getrunken habe.", en: "I only notice in the evening that I haven’t drunk anything.", hot: true },
    { de: "Wasser ist einfach langweilig.", en: "Water is just boring." },
    { de: "Beim Lernen vergesse ich alles um mich herum.", en: "When I study I forget everything around me.", hot: true },
    { de: "Apps nerven mich nach zwei Tagen.", en: "Apps annoy me after two days." },
    { de: "Ich trinke nur, wenn mir jemand ein Glas hinstellt.", en: "I only drink if someone puts a glass in front of me.", hot: true },
    { de: "Kopfweh nach der Uni.", en: "Headache after uni." },
    { de: "Bloß nichts, das piept.", en: "Nothing that beeps, please." },
    { de: "Die Flasche bleibt immer im Bus liegen.", en: "The bottle always stays on the bus.", hot: true },
    { de: "Ich hätte gern was Schönes auf dem Schreibtisch.", en: "I’d like something nice on my desk." },
    { de: "In der Bibliothek darf ich nur Wasser.", en: "Only water is allowed in the library." },
    { de: "Ich sehe nicht, wie viel noch drin ist.", en: "I can’t see how much is left.", hot: true },
    { de: "Ich nehme sie überallhin mit.", en: "I take it everywhere." },
  ];
  const wall = item(
    wallBoard(3.2, 1.7, notesTex(quotes.map((q) => ({ text: t(q.de, q.en), hot: q.hot })), { cols: 6, title: t("Interviews – wörtlich", "Interviews – verbatim"), seed: 5 }), { frame: steel }),
    { vocab: "stickyNote", block: false, noBlob: true },
  );
  mount(ctx.root, wall, { w: W, d: D }, "e", 3.4, 0.85, 0.0);
  ctx.spot("interviews", wall, { eye: [4.55, 1.62, 3.4], look: [W / 2, 1.68, 3.4] });

  // Unter der Galerie: Werkbank, Lochwand, 3D-Drucker, Materialregal, Teeküche
  ctx.place(item(workbench(2.2, { top: oak, steel, extra: mat("#F26A21") }), { vocab: "workbench" }), 0.6, -D / 2 + 0.5, 0);
  mount(ctx.root, item(pegboard(2.2, 1.0, { board: oak, tool: steelLight, handle: mat("#1C120C") }), { vocab: "tools", block: false, noBlob: true }), { w: W, d: D }, "n", 0.6, 1.2, 0.0);
  ctx.place(item(sideboard(0.9, 0.8, 0.6, { body: steelLight, legs: steel, doors: 2 }), { vocab: "sideboard" }), 2.4, -D / 2 + 0.4, 0);
  ctx.place(item(printer3d({ frame: steel, bed: mat("#e9e3da"), part: mat("#F26A21") }), { vocab: "printer3d", block: false, noBlob: true }), 2.4, -D / 2 + 0.42, 0, { y: 0.82 });
  ctx.place(item(shelving(1.8, 2.4, 0.5, { frame: steel, rows: 4, seed: 70, decor: cream }), { vocab: "shelf" }), -2.0, -D / 2 + 0.3, 0);
  ctx.place(item(sideboard(2.4, 0.9, 0.62, { body: mat("#f2ede4"), top: oak, legs: steel, doors: 4 }), { vocab: "kitchenIsland" }), -5.0, -D / 2 + 0.35, 0);
  ctx.place(item(table(1.1, 0.8, 0.75, { top: oak, legs: steel, style: "four" }), { vocab: "table", movable: true, id: "kuechentisch" }), -4.6, -3.4, 0);
  ctx.place(item(chair({ frame: steel, seat: ctx.accent }), { vocab: "chair", movable: true, id: "kuechenstuhl-1" }), -5.0, -2.75, Math.PI);
  ctx.place(item(chair({ frame: steel, seat: ctx.accent }), { vocab: "chair", movable: true, id: "kuechenstuhl-2" }), -4.2, -2.75, Math.PI + 0.2);
  ctx.place(item(plantSnake(0.9, { pot: steelLight, leaf: mat("#52704a", { side: THREE.DoubleSide }), seed: 3 }), { vocab: "plant", movable: true, id: "bogenhanf" }), 4.4, -D / 2 + 0.5, 0);
  ctx.lampLight([-4.6, 2.5, -3.6]);

  // Galerie: Denkraum
  const lv = { level: 1 };
  ctx.place(item(desk(1.6, 0.75, { top: oak, legs: steel }), { vocab: "desk", movable: true, id: "galerie-tisch" }), -4.0, -4.6, 0, lv);
  ctx.place(item(officeChair({ seat: ctx.accent, frame: steel }), { vocab: "officeChair", movable: true, id: "galerie-stuhl" }), -4.0, -3.85, Math.PI + 0.3, lv);
  ctx.place(item(laptop(null, { body: mat("#c9c4bc") }), { vocab: "laptop", block: false, noBlob: true }), -4.1, -4.65, 0.1, { level: 1, y: GY + 0.755 });
  ctx.place(item(piggyBank({ body: ctx.accent, dark: mat("#2b2522") }), { vocab: "piggyBank", block: false, noBlob: true }), -4.62, -4.55, 0.5, { level: 1, y: GY + 0.755 });
  ctx.place(item(shelving(2.2, 2.4, 0.38, { frame: oak, rows: 5, seed: 33, decor: cream }), { vocab: "bookshelf" }), 1.4, -D / 2 + 0.22, 0, lv);
  ctx.place(item(loungeChair({ fabric: greyFabric, legs: oak }), { vocab: "armchair", movable: true, id: "galerie-sessel" }), 3.6, -3.6, -0.6, lv);
  ctx.place(item(plantSmall({ pot: cream, leaf: mat("#5f7a4f", { side: THREE.DoubleSide }), seed: 4, s: 1.6 }), { vocab: "plant", block: false, noBlob: true }), -3.4, -4.7, 0, { level: 1, y: GY + 0.755 });
  const wb = item(wallBoard(2.4, 1.3, modelTex(t), { frame: steelLight, tray: true }), { vocab: "whiteboard", block: false, noBlob: true });
  mount(ctx.root, wb, { w: W, d: D }, "n", -1.4, GY + 0.95, 0.0);
  ctx.spot("modell", wb, { eye: [-1.4, GY + 1.62, -3.0], look: [-1.4, GY + 1.6, -D / 2] });
  ctx.lampLight([-2.0, GY + 2.4, -4.0]);

  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });
  // Lenguini auf dem Sofa (rechte Hälfte, Blick in den Raum)
  ctx.tutor({ x: -2.9, z: -0.43, ry: 0, pose: "sit", seat: 0.52 });

  // Aussicht: Straße und Stadt vor den Fenstern
  outside(ctx, { groundY: -4.4, rot: 0, sunAz: Math.PI + 0.05, visible: (x) => x < -6.5, streetX: -20.5, skip: (x0, z0, x1, z1) => x0 > -21.5 && z1 > -160 && z0 < 160, host: false, style: "old", near: [-300, -240, 40, 140], radius: 1400 });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 0.9, z: 4.6, yaw: 0.28, pitch: 0.03 },
    sunAz: Math.PI,
    ...OUTSIDE_DEF,
    defaults: { wall: "#f3eee6", floor: "nuss", accent: "#F26A21" },
  };
};

/** Geschäftsmodell auf dem Whiteboard: vier Felder, darunter das Startkapital. */
function modelTex(t: (de: string, en: string) => string) {
  return canvasTex(
    1400,
    760,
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
