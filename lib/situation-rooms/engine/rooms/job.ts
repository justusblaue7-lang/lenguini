import * as THREE from "three";
import { B, G, M, bake, group, item, mat, glow } from "../kit";
import { shell, gridWindow, door, mount, stair, curtain, slatWall, type Opening } from "../architecture";
import { coffeeTable, barStool, pendantDome, desk, officeChair, shelving, vase, books } from "../furniture";
import { model } from "../models";
import { bookOpen, laptop, sheet, kitchenIsland, picture, cup } from "../props";
import { documentTex, wovenRug } from "../textures";
import { JOB_WALL, jobWall } from "../walls";
import { getSituationState, subscribeSituation } from "../../store";
import type { TargetLang } from "../../vocab";
import { handTex, gallery, piece, potted, prop } from "./common";
import { skyDome, clearGlass, BERLIN_VIEW, OUTSIDE_DEF } from "./outside";
import { backdrop } from "../backdrop";
import type { RoomBuilder, RoomCtx } from "../ctx";
import { mobileWhiteboard, boardView, BOARD_ASPECT, besideBoard } from "../props-board";
import { roomShelf, shelfView } from "../props-shelf";

/**
 * A – Berufs-Atelier: lichtes Atrium (Glasfassade über zwei Geschosse, Galerie mit Glasbrüstung,
 * Kupfer-Pendelleuchten, Kücheninsel, Lounge). Vor der Treppe liegt der Berufskompass – ein
 * großes Zifferblatt im Boden mit Kupferrand und Nadel; Lenguini steht in der Mitte, trägt die
 * Kleidung des gewählten Berufs und lässt sich drehen. Er schaut zum Eingang.
 */

/** Berufskompass: Mitte und Radius des Zifferblatts */
const KOMPASS = { x: 4.2, z: -0.75, r: 1.22, h: 0.05 };

function kompass(ctx: RoomCtx, copper: THREE.Material) {
  const { r, h } = KOMPASS;
  const g = group();
  const ink = mat("#2b2522", { surf: "matte" });
  // Kupferband ringsum, oben ein breiter Rand; das Zifferblatt liegt 4 mm tiefer
  M(G.cyl(r + 0.03, r + 0.034, h, 96, true), copper, [0, h / 2, 0], undefined, g);
  M(G.ring(r - 0.015, r + 0.03, 128), copper, [0, h, 0], [-Math.PI / 2, 0, 0], g);
  M(G.cyl(r - 0.015, r - 0.015, 0.004, 96, true), ink, [0, h - 0.002, 0], undefined, g, { noShadow: true });
  M(G.circle(r - 0.015, 128), ctx.kompassFace(), [0, h - 0.004, 0], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  // Nadel: Drehring um Lenguinis Füße, nach Norden orange, nach Süden Tinte
  const needle = group(g, [0, h + 0.002, 0]);
  M(G.torus(0.27, 0.013, 10, 72), copper, [0, 0.012, 0], [Math.PI / 2, 0, 0], needle, { noShadow: true });
  const arm = (key: string, len: number, w: number) =>
    G.custom(`kompass-arm-${key}`, () => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0.265);
      s.lineTo(w / 2, 0.265);
      s.lineTo(0, len);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 1 });
      geo.rotateX(-Math.PI / 2);
      return geo;
    });
  M(arm("n", 0.81 * r, 0.1), mat("#F26A21", { surf: "lacquer" }), [0, 0.004, 0], undefined, needle, { noShadow: true });
  M(arm("s", 0.5 * r, 0.1), mat("#2b2522", { surf: "lacquer" }), [0, 0.004, 0], [0, Math.PI, 0], needle, { noShadow: true });
  ctx.kompassNeedle(needle);
  return g;
}
export const buildJob: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 14;
  const D = 12;
  const H = 7.0;
  const GY = 3.4;
  ctx.levels[1] = GY;
  const panels = [-4.2, -1.4, 1.4, 4.2];
  const openings: Opening[] = [...panels.map((z) => ({ side: "w" as const, at: z, w: 2.7, y0: 0.05, y1: 6.75 })), { side: "s", at: 4.8, w: 1.2, y0: 0, y1: 2.4 }];
  const sh = shell({ w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling: mat("#f7f3ec"), wallTile: 3 });
  ctx.root.add(sh.group);

  const black = mat("#2b2522");
  const steel = mat("#3b3633");
  const oak = mat("#c99a68");
  const oakLight = mat("#dcbb92");
  const cream = mat("#efe7da");
  const white = mat("#f7f3ec");
  const copper = mat("#b5693a", { side: THREE.DoubleSide, surf: "copper" });
  const glassRail = mat("#dfe8ea", { transparent: true, opacity: 0.28, side: THREE.DoubleSide });
  const lampM = { body: copper, bulb: ctx.bulb, cord: black };

  // Glasfassade West, zweigeschossig, mit Vorhängen
  for (const z of panels) mount(ctx.root, gridWindow(2.7, 6.7, 2, 4, { frame: black, glass: ctx.glass, bar: 0.04 }), { w: W, d: D }, "w", z, 0.05);
  for (const z of [-5.55, 5.45]) {
    const c = curtain(0.95, 6.75, mat("#fbf8f2", { side: THREE.DoubleSide }), { folds: 8, amp: 0.05, key: "sheer" });
    mount(ctx.root, c, { w: W, d: D }, "w", z, 0.02, 0.22);
  }
  mount(ctx.root, door(1.2, 2.4, { frame: black, leaf: oak, handle: steel }), { w: W, d: D }, "s", 4.8, 0);

  // Galerie mit Glasbrüstung, schwebende Treppe an der Ostwand
  gallery(ctx, { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: -2.6, y: GY, under: white, beam: white, post: steel, rail: steel, glass: glassRail, columns: [-3.0, 1.8], railFrom: -W / 2 + 0.02, railTo: 5.2 });
  const st = stair(1.2, 3.8, GY, { tread: oak, steel: white, rail: steel, rails: [-1] });
  st.userData.walk = 2;
  ctx.place(st, 6.25, 1.2, 0, { meta: { vocab: "stairs", block: false, noBlob: true } });
  ctx.zone({ x0: 5.85, z0: -3.1, x1: 6.65, z1: 1.2, level: 2, y: 0, ramp: { axis: "z", from: 1.2, to: -2.6, y0: 0, y1: GY } });
  ctx.block(5.6, -2.6, W / 2, 0.65, 0);
  ctx.plan({ x0: 5.65, z0: -2.6, x1: 6.85, z1: 1.2, kind: "stair" });

  // Unter der Galerie: Holzwand mit Regalnischen, Kücheninsel mit Hockern
  const wallShelf = group();
  B(wallShelf, 6.0, 2.9, 0.04, mat("#efe2cf"), 0, 0, -0.19);
  for (let i = 0; i <= 3; i++) B(wallShelf, 6.0, 0.045, 0.42, oakLight, 0, i === 3 ? 2.855 : i * 0.94, 0);
  for (let i = 0; i <= 4; i++) B(wallShelf, 0.045, 2.9, 0.42, oakLight, -3 + i * 1.5 + (i === 0 ? 0.0225 : i === 4 ? -0.0225 : 0), 0, 0);
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 4; col++) {
      const x = -2.25 + col * 1.5;
      const y = 0.045 + row * 0.94;
      if ((row + col) % 3 === 0) vase(wallShelf, x, y, 0.02, cream, 1.5);
      else if ((row + col) % 3 === 1) books(wallShelf, x - 0.66, x + 0.62, y, 0.36, 0.86, 50 + row * 4 + col);
      else {
        vase(wallShelf, x - 0.3, y, 0.0, mat("#1C120C"), 1.1);
        B(wallShelf, 0.5, 0.12, 0.3, mat("#c9b8a6"), x + 0.25, y, 0);
      }
    }
  ctx.place(item(wallShelf, { vocab: "bookshelf" }), -2.2, -D / 2 + 0.22, 0);
  ctx.place(item(kitchenIsland(2.8, { body: white, top: mat("#e8e2d8") }), { vocab: "kitchenIsland" }), 2.4, -4.1, 0);
  const stoolProto = item(barStool({ shell: white, frame: black, h: 0.64 }), { vocab: "stool", movable: true, id: "hocker-0" });
  [1.4, 2.1, 2.8, 3.5].forEach((x, i) => {
    const s = i === 0 ? stoolProto : stoolProto.clone();
    if (i > 0) s.userData.item = { ...s.userData.item, id: `hocker-${i}` };
    ctx.place(s, x, -3.25, 0.15 * (i - 1.5), { bake: i === 0 });
  });
  const islandCups = group();
  cup(islandCups, 0, 0, 0, cream);
  cup(islandCups, 0.5, 0, 0.1, cream);
  ctx.place(item(islandCups, { vocab: "cup", block: false, noBlob: true }), 1.6, -4.0, 0, { y: 0.92 });
  const bowl = model("wooden_bowl_01");
  for (const [x, z, k] of [[-0.05, 0.01, 0], [0.05, 0.03, 1], [0, -0.05, 2]]) bowl.add(model("food_apple_01", { x, y: 0.035, z, ry: k * 2 }));
  ctx.place(item(bowl, { vocab: "fruit", block: false, noBlob: true }), 2.75, -4.15, 0, { y: 0.945 });
  prop(ctx, "croissant", "croissant", [2.4, 0.945, -3.95], 0.5);
  prop(ctx, "croissant", "croissant", [2.38, 0.945, -4.08], 1.0);
  prop(ctx, "potted_plant_04", "plant", [3.45, 0.945, -4.2], 0.4, { scale: 1.25 });

  // Lamellenwand hinter der Kücheninsel mit Lichtband und Bord
  const felt = mat("#2a2522", { surf: "rubber" });
  const strip = glow("#ffdcae", { hdr: 2.4 });
  mount(ctx.root, bake(slatWall(5.6, 3.08, { slat: oak, back: felt, led: strip })), { w: W, d: D }, "n", 4.05, 0, 0.0);
  const ledge = group();
  B(ledge, 3.4, 0.045, 0.24, oak, 0, 0, 0.12);
  for (let i = 0; i < 4; i++) vase(ledge, -1.45 + i * 0.22, 0.045, 0.12, i % 2 ? cream : mat("#8f9a8c", { surf: "ceramic" }), 0.75 + (i % 3) * 0.16);
  for (let i = 0; i < 5; i++) cup(ledge, 0.1 + i * 0.13, 0.045, 0.12, i % 2 ? white : cream);
  books(ledge, 0.95, 1.55, 0.045, 0.18, 0.3, 77);
  mount(ctx.root, bake(item(ledge, { vocab: "shelf", block: false, noBlob: true })), { w: W, d: D }, "n", 2.5, 1.55, 0.075);
  // oben: Lamellen hinter den Arbeitsplätzen
  mount(ctx.root, bake(slatWall(8.4, 2.5, { slat: oak, back: felt })), { w: W, d: D }, "n", -2.2, GY, 0.0);
  // Leimholzbinder unter der Decke
  const beams = group();
  for (let k = 0; k < 6; k++) B(beams, W, 0.42, 0.14, mat("#cfa878", { surf: "wood" }), 0, H - 0.42, -D / 2 + 1.0 + k * 2.0);
  ctx.root.add(bake(item(beams, { vocab: "beam", block: false, noBlob: true })));

  // Lounge mit Kupferleuchten
  const rug = group();
  M(G.plane(4.6, 3.4), mat("#ffffff", { map: wovenRug("#e7dccb", "#b59272", 8), surf: "rug" }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), 0.4, 2.0, 0);
  const couch = model("sofa_02", { tint: mat("#b06a3c"), scale: [1.42, 1.18, 1.2] });
  couch.add(model("throw_pillows_01", { part: 0, tint: mat("#efe4d2"), x: -0.82, y: 0.5, z: 0.02, rot: [-0.32, 0.4, 0.06], scale: 0.95 }));
  couch.add(model("throw_pillows_01", { part: 1, tint: ctx.accent, x: 0.86, y: 0.5, z: 0.02, rot: [-0.32, -0.35, -0.08], scale: 0.95 }));
  ctx.place(item(couch, { vocab: "sofa", movable: true, id: "sofa" }), 0.4, 3.7, Math.PI);
  piece(ctx, "modern_arm_chair_01", { vocab: "armchair", movable: true, id: "sessel-1" }, -1.7, 1.2, 0.9, { tint: ctx.accent, scale: [1.06, 1, 1] });
  piece(ctx, "modern_arm_chair_01", { vocab: "armchair", movable: true, id: "sessel-2" }, 2.5, 1.1, -0.9, { tint: ctx.accent, scale: [1.06, 1, 1] });
  piece(ctx, "modern_coffee_table_01", { vocab: "coffeeTable", movable: true, id: "couchtisch" }, 0.5, 2.15, 0, { ry: Math.PI / 2, scale: [1.15, 1.02, 1.15], ssr: true });
  const book = item(
    bookOpen({ cover: mat("#1C120C"), pages: mat("#fbf8f2"), tex: handTex([t("# Mein Element", "# My element"), "1. ~", "2. ~", "3. ~", t("Meine Stärken:", "My strengths:")], { w: 1400, h: 900, seed: 27 }) }),
    { vocab: "book", block: false, noBlob: true },
  );
  ctx.place(book, 0.45, 2.15, 0.2, { y: 0.4 });
  ctx.spot("werte", book, { eye: [1.15, 1.45, 3.55], look: [0.45, 0.42, 2.15] });
  prop(ctx, "ceramic_vase_01", "vase", [1.0, 0.4, 2.02], 0.4, { scale: 0.8 });
  prop(ctx, "wooden_bowl_01", "bowl", [0.02, 0.4, 2.28], 0.8, { scale: 0.85 });
  for (const [x, z, drop, seed] of [
    [-0.4, 2.2, 3.2, 1],
    [0.6, 1.6, 3.6, 2],
    [1.3, 2.6, 3.0, 3],
    [0.1, 3.0, 3.5, 4],
    [1.9, 1.9, 3.3, 5],
  ] as [number, number, number, number][])
    // schlichte Kuppelschirme aus gedrücktem Kupfer, in verschiedenen Höhen
    ctx.place(item(pendantDome(0.21 + (seed % 2) * 0.04, drop + 0.25, lampM), { vocab: "pendantLamp", block: false, noBlob: true }), x, z, seed, { y: H });
  ctx.lampLight([0.7, 3.4, 2.2]);

  // Gesprächsecke an der Fassade
  piece(ctx, "mid_century_lounge_chair", { vocab: "armchair", movable: true, id: "gespraech-1" }, -5.0, 4.15, Math.PI - 0.15, { scale: 0.92 });
  piece(ctx, "mid_century_lounge_chair", { vocab: "armchair", movable: true, id: "gespraech-2" }, -5.0, 1.85, 0.2, { scale: 0.92 });
  ctx.place(item(coffeeTable(0.3, 0.5, { top: oak, base: black, drum: true }), { vocab: "sideTable", movable: true, id: "gespraech-tisch" }), -5.95, 3.0, 0);
  // Notizzettel mit der Strategie fürs Gespräch
  const card = group();
  sheet(card, 0.148, 0.21, handTex([t("# Meine Strategie", "# My strategy"), t("1. Stärke", "1. Strength"), "~", t("2. Interesse", "2. Interest"), "~", t("3. Beispiel", "3. Example")], { w: 740, h: 1050, seed: 29 }), 0, 0, 0, 0);
  ctx.place(item(card, { vocab: "notebook", block: false, noBlob: true }), -5.95, 3.0, 0.3, { y: 0.5 });
  ctx.spot("gespraech", card, { eye: [-2.9, 1.5, 3.0], look: [-5.2, 0.62, 3.0] });
  const stonePot = mat("#4a4541", { surf: "stone" });
  ctx.place(item(potted("pachira_aquatica_01", 1, { w: 0.5, h: 0.46, scale: 1.3 }), { vocab: "plant", movable: true, id: "feige" }), -6.1, -0.9, 0);
  ctx.place(item(potted("pachira_aquatica_01", 1, { pot: stonePot, w: 0.66, h: 0.6, scale: 1.62 }), { vocab: "plant", movable: true, id: "feige-gross" }), -6.1, 5.3, 1.9);
  ctx.place(item(potted("pachira_aquatica_01", 0, { w: 0.44, h: 0.4, scale: 1.25 }), { vocab: "plant", movable: true, id: "feige-ost" }), 5.2, 5.35, 0);
  piece(ctx, "modern_wooden_cabinet", { vocab: "sideboard" }, W / 2 - 0.3, 3.6, -Math.PI / 2, { ssr: true });
  prop(ctx, "ceramic_vase_04", "vase", [W / 2 - 0.3, 0.68, 4.55], 0.6);
  prop(ctx, "ceramic_vase_02", "vase", [W / 2 - 0.32, 0.68, 4.3], 0.2, { scale: 0.7 });
  prop(ctx, "brass_vase_01", "vase", [W / 2 - 0.3, 0.68, 2.55], 0, { scale: 0.55 });

  // Stellenwand (Ost) und Bild
  // Die Anzeigen hängen in der Zielsprache; wird sie im Raum gewechselt, wechseln sie mit
  const adLang = (): TargetLang => getSituationState().lang ?? (t("de", "en") === "de" ? "en" : "de");
  let shown = adLang();
  const jobs = item(group(), { vocab: "pinboard", block: false, noBlob: true });
  jobs.add(jobWall(ctx, shown, black));
  mount(ctx.root, jobs, { w: W, d: D }, "e", 3.6, 0.92, 0.0);
  ctx.spot("stellen", jobs, { eye: [4.45, 1.62, 3.6], look: [W / 2, 1.85, 3.6], fit: { ...JOB_WALL, max: 4.4 } });
  const off = subscribeSituation(() => {
    if (!ctx.alive()) return off();
    if (adLang() === shown) return;
    shown = adLang();
    jobs.clear();
    jobs.add(jobWall(ctx, shown, black));
    ctx.invalidate();
  });
  // Raumfoto mittig über dem Sofa (x 0,4), Unterkante gut 0,4 m über der Lehne
  const art = picture(1.6, 2.03, { frame: oak, art: ctx.artSlot(1.6 / 2.03, 6, "atrium") });
  mount(ctx.root, item(art, { vocab: "painting", block: false, noBlob: true }), { w: W, d: D }, "s", 0.4, 2.35, 0.0);
  const sign = group();
  B(sign, 1.4, 0.44, 0.02, black, 0, 0, 0.01);
  M(G.plane(1.36, 0.4), ctx.signSlot(1.36 / 0.4), [0, 0.22, 0.021], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), { w: W, d: D }, "s", 3.4, 1.6, 0.0);

  // Galerie: offenes Büro
  const lv = { level: 1 };
  const deskProto = item(desk(1.6, 0.8, { top: oakLight, legs: black }), { vocab: "desk" });
  [-4.6, -2.0, 0.6].forEach((x, i) => {
    ctx.place(i === 0 ? deskProto : deskProto.clone(), x, -4.6, 0, { ...lv, bake: i === 0 });
    ctx.place(item(officeChair({ seat: i === 1 ? ctx.accent : mat("#b9b3aa"), frame: black }), { vocab: "officeChair", movable: true, id: `buerostuhl-${i}` }), x, -3.85, Math.PI + (i - 1) * 0.3, lv);
    if (i !== 1) ctx.place(item(laptop(null, { body: mat("#c9c4bc") }), { vocab: "laptop", block: false, noBlob: true }), x, -4.7, 0.1 * i, { level: 1, y: GY + 0.755 });
  });
  const cv = documentTex(t("Lebenslauf – Entwurf", "CV – draft"), [t("Profil", "Profile"), "~", t("Stationen", "Experience"), "~", t("Meine Geschichte: zwei Erfahrungen", "My story: two experiences")], { seed: 44 });
  const cvG = group();
  sheet(cvG, 0.21, 0.297, cv, 0, 0, 0, 0.12);
  sheet(cvG, 0.21, 0.297, documentTex(t("Anschreiben", "Cover letter"), ["~", "~", "~"], { seed: 45 }), 0.26, 0.0005, 0.04, -0.15);
  ctx.place(item(cvG, { vocab: "cv", block: false, noBlob: true }), -2.15, -4.5, 0, { level: 1, y: GY + 0.757 });
  ctx.spot("lebenslauf", cvG, { eye: [-1.25, GY + 1.75, -3.55], look: [-2.05, GY + 0.76, -4.5] });
  ctx.place(item(shelving(2.2, 2.6, 0.38, { frame: black, rows: 6, seed: 61, decor: cream }), { vocab: "bookshelf" }), 3.6, -D / 2 + 0.22, 0, lv);
  ctx.place(item(potted("pachira_aquatica_01", 0, { w: 0.42, h: 0.38, scale: 1.2 }), { vocab: "plant", movable: true, id: "galerie-feige" }), -6.2, -4.9, 0, lv);
  for (const x of [-4.6, 0.6]) ctx.place(item(model("desk_lamp_arm_01", { rot: [0, 0, 0] }), { vocab: "deskLamp", block: false, noBlob: true }), x + 0.62, -4.82, -0.6, { level: 1, y: GY + 0.755 });
  ctx.lampLight([-2.0, GY + 2.4, -4.2]);
  ctx.lampLight([2.4, 2.6, -4.1]);

  // Whiteboard: angeklickt öffnet sich das digitale Whiteboard des Raums
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT), { frame: mat("#c9ccce"), dark: mat("#2b2522") }), { vocab: "whiteboard" });
  ctx.place(wb, -2.4, -1.9, 0.45);
  ctx.spot("whiteboard", wb, boardView(-2.4, -1.9, 0.45));

  // Bücherregal: angeklickt öffnet sich das Regal mit den Texten des Raums (Google Drive)
  const [shX, shZ] = besideBoard(-2.4, -1.9, 0.45, 1.65);
  const shelf = item(roomShelf("job"), { vocab: "shelf" });
  ctx.place(shelf, shX, shZ, 0.45);
  ctx.spot("shelf", shelf, shelfView(shX, shZ, 0.45));

  // Berufskompass vor der Treppe, Lenguini steht in der Mitte und schaut zum Eingang
  const kp = item(kompass(ctx, copper), { vocab: "compass", noBlob: true });
  ctx.place(kp, KOMPASS.x, KOMPASS.z, 0, { bake: false });
  ctx.block(KOMPASS.x - KOMPASS.r - 0.05, KOMPASS.z - KOMPASS.r - 0.05, KOMPASS.x + KOMPASS.r + 0.05, KOMPASS.z + KOMPASS.r + 0.05);
  ctx.spot("kompass", kp, { eye: [3.55, 2.45, 2.35], look: [4.22, 0.66, -0.78], plain: true, mark: [KOMPASS.x, 0.3, KOMPASS.z + KOMPASS.r + 0.08], stage: { h: 2.35, w: 1.8 } });
  ctx.tutor({ x: KOMPASS.x, z: KOMPASS.z, ry: -0.14, pose: "stand", y: KOMPASS.h });

  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });

  // Aussicht: Berlin, die Spree im Regierungsviertel
  skyDome(ctx);
  const kai = group();
  B(kai, 1.5, 0.22, 26, mat("#8b867d", { surf: "stone" }), -W / 2 - 1.05, -0.3, 0);
  B(kai, 0.3, 1.6, 26, mat("#6f6a62", { surf: "stone" }), -W / 2 - 1.9, -1.7, 0);
  ctx.root.add(item(bake(kai), { vocab: "floor", block: false, noBlob: true }));
  backdrop(ctx, BERLIN_VIEW);
  clearGlass(ctx);

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 3.4, z: 5.1, yaw: 0.42, pitch: 0.05 },
    sunAz: Math.PI,
    ...OUTSIDE_DEF,
    defaults: { wall: "#f6f1ea", floor: "fischgrat", accent: "#C65220" },
  };
};
