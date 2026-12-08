import * as THREE from "three";
import { B, C, G, M, RB, group, item, mat, glow } from "../kit";
import { model } from "../models";
import { piece, potted, prop } from "./common";
import { shell, trims, gridWindow, door, mount, curtain, panelFrame, pilaster, coffers, rosette, onWall, type Opening, type Side } from "../architecture";
import { clothTable, coffeeTable, table } from "../furniture";
import { fireplace, picture, globe, globeTexture, doveStatue, tableFlag, sheet, pen, hourglass } from "../props";
import { documentTex, marble, ornamentCarpet } from "../textures";
import { parties, partyFlagTex, partyPosterTex, lengioneMapTex, MAP_SITES } from "../props-politics";
import { lakeTerrace, OUTSIDE_DEF } from "./outside";
import type { RoomBuilder, RoomCtx } from "../ctx";
import { mobileWhiteboard, boardView, BOARD_ASPECT } from "../props-board";
import { roomShelf, shelfView } from "../props-shelf";

/**
 * B – Politische Verhandlung: Salon nach der Lithografie-Vorlage (Boiserie mit Goldprofilen,
 * Kassettendecke mit Rosetten, Kristallleuchter, Kamin mit Spiegel, Samtvorhänge, Ornamentteppich).
 * Der Salon im Rathaus von Lengione: Drei Parteien (Tiger, Leopard, Löwe) streiten über neue
 * Sportstätten in Lengione. Runder Tisch mit Vertrag und drei Tischfahnen, Kartentisch mit der
 * Karte von Lengione, die drei Wahlplakate an der Nordwand, Sanduhr am Kamin für die
 * Verhandlungsrunde. Lenguini steht am Verhandlungstisch und empfängt.
 */
export const buildFrieden: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 14;
  const D = 10;
  const H = 6.0;
  const winZ = [-3.0, 0, 3.0];
  const openings: Opening[] = [...winZ.map((z) => ({ side: "e" as const, at: z, w: 1.6, y0: 0.55, y1: 4.75 })), { side: "s", at: -4.2, w: 1.7, y0: 0, y1: 3.0 }];
  const shellSpec = { w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling: mat("#f6f0e4"), wallTile: 3 };
  const sh = shell(shellSpec);
  ctx.root.add(sh.group);

  const gold = mat("#d6a64c");
  const goldDark = mat("#b8862f");
  const cream = mat("#f6f0e4");
  const velvet = mat("#A8431A", { side: THREE.DoubleSide });
  const marbleM = mat("#ffffff", { map: marble(3) });

  ctx.root.add(trims(shellSpec, { base: cream, baseH: 0.22, crown: cream, crownH: 0.3 }));
  boiserie(ctx, W, D, H, openings, gold, cream);

  // Fenster mit Samtvorhängen
  for (const z of winZ) {
    mount(ctx.root, gridWindow(1.6, 4.2, 2, 4, { frame: cream, glass: ctx.glass, bar: 0.05, sill: cream }), { w: W, d: D }, "e", z, 0.55);
    for (const s of [-1, 1] as const) {
      const c = curtain(0.85, 5.3, velvet, { folds: 6, amp: 0.06, tie: 0.38, side: s, key: `salon${s}` });
      mount(ctx.root, c, { w: W, d: D }, "e", z + s * 0.92, 0.15, 0.18);
    }
    const pel = group();
    B(pel, 2.6, 0.32, 0.16, gold, 0, 0, 0.08);
    mount(ctx.root, item(pel, { vocab: "curtain", block: false, noBlob: true }), { w: W, d: D }, "e", z, 5.42, 0.0);
  }
  mount(ctx.root, door(1.7, 3.0, { frame: gold, leaf: cream, handle: gold, panels: true, double: true }), { w: W, d: D }, "s", -4.2, 0);

  // Decke: Kassetten, Rosetten, Kristallleuchter
  const cof = coffers(W, D, H, 4, 3, cream, gold);
  ctx.root.add(item(cof, { vocab: "ceiling", block: false, noBlob: true }));
  for (const x of [-4.5, 0]) {
    const r = rosette(0.9, cream);
    r.position.set(x, H - 0.24, 0.2);
    ctx.root.add(item(r, { vocab: "ceiling", block: false, noBlob: true }));
  }
  for (const [x, k, r] of [[0, 2.3, 0], [-4.5, 1.75, 0.4]])
    ctx.place(item(model("Chandelier_03", { hang: true, scale: k, swap: { glass: ctx.bulb } }), { vocab: "chandelier", block: false, noBlob: true }), x, 0.2, r, { y: H - 0.26 });
  ctx.lampLight([0, 3.5, 0.2]);
  ctx.lampLight([-4.5, 3.8, 0.2]);

  // Teppich
  const carpet = group();
  M(G.plane(9, 6), mat("#ffffff", { map: ornamentCarpet(21, "#7d2c15", "#b98f52", "#dccaa8", "#35150f"), surf: "rug" }), [0, 0.005, 0], [-Math.PI / 2, 0, 0], carpet, { noShadow: true });
  ctx.place(item(carpet, { vocab: "rug", block: false, noBlob: true }), 0, 0.2, 0);

  // Runder Tisch mit Vertrag, Fahnen, Stühlen
  const tx = 0;
  const tz = 0.2;
  ctx.place(item(clothTable(0.9, { cloth: mat("#fbf8f2") }), { vocab: "roundTable" }), tx, tz, 0);
  [0, 1, 2, 3, 4].forEach((i) => {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    piece(ctx, "GreenChair_01", { vocab: "chair", movable: true, id: `stuhl-${i}` }, tx + Math.cos(a) * 1.42, tz + Math.sin(a) * 1.42, -a - Math.PI / 2, { tint: ctx.accent });
  });
  const ty = 0.762;
  const treaty = documentTex(
    t("Vertrag über die Sportstätten von Lengione", "Agreement on Lengione’s sports facilities"),
    [
      t("Präambel – Im Willen, ganz Lengione in Bewegung zu bringen …", "Preamble – Determined to get all of Lengione moving …"),
      t("Artikel 1 – Standorte", "Article 1 – Sites"),
      t("Artikel 2 – Finanzierung", "Article 2 – Funding"),
      t("Artikel 3 –", "Article 3 –"),
      "~",
      t("Tiger ______   Leopard ______   Löwe ______", "Tiger ______   Leopard ______   Lion ______"),
    ],
    { seed: 61, serif: true, accent: "#b8862f" },
  );
  const docs = group();
  // Ledermappe als Unterlage: der Vertrag hebt sich vom weißen Tuch ab
  RB(docs, 0.74, 0.006, 0.46, 0.003, mat("#5a1f16", { surf: "leather" }), 0.1, -0.007, -0.02);
  sheet(docs, 0.23, 0.32, treaty, 0, 0, 0, 0.08);
  sheet(docs, 0.21, 0.297, documentTex(t("Anlage A – Kosten der drei Projekte", "Annex A – Cost of the three projects"), ["~", "~"], { seed: 62, serif: true }), 0.3, 0.0006, -0.1, -0.35);
  const p = pen({ body: mat("#1C120C"), cap: gold });
  p.position.set(0.16, 0.003, 0.12);
  p.rotation.y = 0.7;
  docs.add(p);
  ctx.place(item(docs, { vocab: "treaty", block: false, noBlob: true }), tx - 0.05, tz + 0.12, 0, { y: ty + 0.008 });
  ctx.spot("vertrag", docs, { eye: [tx + 0.45, 1.5, tz + 1.55], look: [tx - 0.05, ty, tz + 0.12] });
  // je Partei eine Tischfahne
  const P = parties(t);
  P.forEach((pa, i) => {
    const a = -Math.PI / 2 + (i - 1) * 0.95;
    const f = tableFlag(partyFlagTex(pa), { pole: gold });
    ctx.place(item(f, { vocab: "flag", block: false, noBlob: true }), tx + Math.cos(a) * 0.6, tz + Math.sin(a) * 0.6, -a + Math.PI / 2 + 0.5, { y: ty });
  });

  // Kamin mit Spiegel und Mediationssesseln (West)
  const fp = item(fireplace({ marble: marbleM, dark: mat("#2b2522"), gold, mirror: mat("#eef2f3", { surf: "mirror" }), fire: glow("#ffb36b", { hdr: 2.2 }) }), { vocab: "fireplace", block: true });
  mount(ctx.root, fp, { w: W, d: D }, "w", 0, 0, 0.0);
  ctx.block(-W / 2, -1.0, -W / 2 + 0.66, 1.0, 0);
  const flame = glow("#ffd9a0", { hdr: 2.4 });
  for (const z of [-0.72, 0.72]) prop(ctx, "brass_candleholders", "candlestick", [-W / 2 + 0.25, 1.24, z], Math.PI / 2, { part: 1, swap: { flame } });
  prop(ctx, "mantel_clock_01", "clock", [-W / 2 + 0.24, 1.24, 0], Math.PI / 2, { scale: 1.25 });
  ctx.lampLight([-6.2, 1.3, 0]);
  [
    [-5.3, -1.5, 0.25],
    [-5.3, 1.5, Math.PI - 0.25],
    [-3.75, 0, -Math.PI / 2],
  ].forEach(([x, z, r], i) => piece(ctx, "ArmChair_01", { vocab: "armchair", movable: true, id: `kamin-${i}` }, x, z, r, { tint: ctx.accent }));
  ctx.place(item(coffeeTable(0.42, 0.45, { top: marbleM, base: gold }), { vocab: "coffeeTable" }), -5.0, 0, 0);
  const sand = item(hourglass({ wood: mat("#7a4b2e"), glass: mat("#eef3f5", { transparent: true, opacity: 0.45 }), sand: mat("#d9b58a") }), { vocab: "hourglass", block: false, noBlob: true });
  ctx.place(sand, -5.0, 0.05, 0.3, { y: 0.45 });
  const tray = group();
  tray.add(model("tea_set_01", { part: [8, 9], x: -0.12, z: -0.2 }));
  for (const [x, z, p] of [[0.2, -0.14, 0], [0.12, 0.24, 1]]) {
    tray.add(model("tea_set_01", { part: 4 + p, x, z }));
    tray.add(model("tea_set_01", { part: p, x, y: 0.012, z, ry: x * 9 }));
  }
  ctx.place(item(tray, { vocab: "teaSet", block: false, noBlob: true }), -5.0, 0, 0.5, { y: 0.45 });
  ctx.spot("runde", sand, { eye: [-3.55, 1.38, 0.95], look: [-5.0, 0.58, 0.05] });

  // Nordwand: die drei Wahlplakate (Tiger, Leopard, Löwe), darunter Sofa und Konsole;
  // das große Bild hängt gegenüber an der Südwand
  const big = picture(1.9, 1.35, { frame: gold, art: ctx.artSlot(1.9 / 1.35, 7), ornate: true });
  mount(ctx.root, item(big, { vocab: "painting", block: false, noBlob: true }), { w: W, d: D }, "s", 2.8, 2.7, 0.0);
  const posters = group();
  const frameDark = mat("#2a211c");
  P.forEach((pa, i) => {
    const pic = picture(1.2, 1.68, { frame: frameDark, art: mat("#ffffff", { map: partyPosterTex(pa, t) }) });
    pic.position.set((i - 1) * 2.8, 0, 0);
    posters.add(pic);
  });
  mount(ctx.root, item(posters, { vocab: "poster", block: false, noBlob: true }), { w: W, d: D }, "n", 0, 2.6, 0.0);
  ctx.spot("portraets", posters, { eye: [0, 1.75, -0.2], look: [0, 2.45, -D / 2] });
  piece(ctx, "Sofa_01", { vocab: "sofa", movable: true, id: "sofa" }, 0, -D / 2 + 0.62, 0, { tint: mat("#ece2cd"), scale: 1.28 });
  piece(ctx, "ClassicConsole_01", { vocab: "sideTable" }, -2.75, -D / 2 + 0.36, 0, { scale: [0.95, 0.95, 0.95], ssr: true });
  prop(ctx, "antique_ceramic_vase_01", "vase", [-2.75, 0.9, -D / 2 + 0.36], 0.4, { scale: 1.15 });
  prop(ctx, "brass_candleholders", "candlestick", [-3.2, 0.9, -D / 2 + 0.36], 0, { part: 0, swap: { flame } });
  prop(ctx, "brass_candleholders", "candlestick", [-2.3, 0.9, -D / 2 + 0.36], 0, { part: 0, swap: { flame } });
  piece(ctx, "vintage_grandfather_clock_01", { vocab: "grandfatherClock" }, 5.15, -D / 2 + 0.28, 0, { scale: 1.12 });
  // Gemälde in den Feldern neben dem Kamin, der Löwe auf dem Sockel
  prop(ctx, "fancy_picture_frame_01", "painting", [-W / 2 + 0.05, 2.02, -2.0], Math.PI / 2, { scale: 2.05 });
  prop(ctx, "fancy_picture_frame_02", "painting", [-W / 2 + 0.1, 1.82, 2.0], Math.PI / 2, { scale: 1.75 });
  for (const [n, x, z, r, k] of [["lion_head", -6.25, 4.35, 2.2, 1.35], ["marble_bust_01", 6.3, 1.5, -Math.PI / 2 - 0.4, 1.25]] as [string, number, number, number, number][]) {
    const col = group();
    RB(col, 0.46, 0.1, 0.46, 0.01, marbleM, 0, 0, 0);
    C(col, 0.15, 0.17, 0.88, marbleM, 0, 0.1, 0, 40);
    RB(col, 0.42, 0.08, 0.42, 0.01, marbleM, 0, 0.98, 0);
    col.add(model(n, { y: 1.06, scale: k }));
    ctx.place(item(col, { vocab: n === "lion_head" ? "statue" : "bust" }), x, z, r);
  }

  // Kartentisch, Globus, Taube
  ctx.place(item(table(2.2, 1.3, 0.82, { top: mat("#7a4b2e"), legs: goldDark, style: "four", thick: 0.06 }), { vocab: "table" }), 4.6, -2.7, 0.15);
  const mapG = group();
  M(G.plane(2.0, 1.15), mat("#ffffff", { map: lengioneMapTex(t) }), [0, 0.002, 0], [-Math.PI / 2, 0, 0], mapG, { noShadow: true });
  // Stecknadeln auf den drei Vorschlägen
  MAP_SITES.forEach(([u, v], i) => {
    const pin = mat(P[i].color);
    M(G.cyl(0.003, 0.003, 0.05, 6), mat("#9aa3a8"), [(u - 0.5) * 2.0 + 0.045, 0.027, (v - 0.5) * 1.15 - 0.03], undefined, mapG);
    M(G.sph(0.016, 12, 10), pin, [(u - 0.5) * 2.0 + 0.045, 0.054, (v - 0.5) * 1.15 - 0.03], undefined, mapG);
  });
  ctx.place(item(mapG, { vocab: "map", block: false, noBlob: true }), 4.6, -2.7, 0.15, { y: 0.82 });
  ctx.spot("karte", mapG, { eye: [3.7, 1.75, -1.05], look: [4.6, 0.82, -2.7] });
  ctx.place(item(globe({ wood: mat("#7a4b2e"), metal: gold, tex: globeTexture() }), { vocab: "globe", movable: true, id: "globus" }), 6.2, -4.2, 0.3);
  ctx.place(item(doveStatue({ stone: mat("#f4f0ea") }), { vocab: "statue", movable: true, id: "taube" }), 6.2, 4.3, -0.6);
  ctx.place(item(potted("pachira_aquatica_01", 1, { pot: marbleM, w: 0.56, h: 0.52, scale: 1.12 }), { vocab: "plant", movable: true, id: "feige" }), -6.2, -4.25, 0);
  const sign = group();
  B(sign, 1.2, 0.36, 0.02, mat("#1C120C"), 0, 0, 0.01);
  M(G.plane(1.16, 0.32), ctx.signSlot(1.16 / 0.32), [0, 0.18, 0.021], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), { w: W, d: D }, "s", -2.35, 1.75, 0.0);

  // Whiteboard (Moderation): angeklickt öffnet sich das digitale Whiteboard des Raums
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT), { frame: mat("#c9a35a"), dark: mat("#3a2c24") }), { vocab: "whiteboard" });
  ctx.place(wb, -4.4, -2.9, 0.62);
  ctx.spot("whiteboard", wb, boardView(-4.4, -2.9, 0.62));

  // Bücherregal: angeklickt öffnet sich das Regal mit den Texten des Raums (Google Drive)
  const [shX, shZ] = [2.8, -D / 2 + 0.25];
  const shelf = item(roomShelf("frieden"), { vocab: "displayCabinet" });
  ctx.place(shelf, shX, shZ, 0);
  ctx.spot("shelf", shelf, shelfView(shX, shZ, 0, 1.62, 2.4));

  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });
  // Lenguini am Verhandlungstisch, dem Eingang zugewandt
  ctx.tutor({ x: -1.05, z: 1.95, ry: 0.98, pose: "stand" });

  // Aussicht: Terrasse und See vor den Ostfenstern
  lakeTerrace(ctx, W / 2 + 0.3);

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 2.4, z: 4.2, yaw: 0.36, pitch: 0.04 },
    sunAz: 0,
    ...OUTSIDE_DEF,
    defaults: { wall: "#f7f2ea", floor: "fischgrat", accent: "#B4471C" },
  };
};

/** Boiserie: Pilaster und goldgerahmte Felder auf allen Wänden (Lücken an Fenstern und Türen). */
function boiserie(ctx: RoomCtx, W: number, D: number, H: number, openings: Opening[], gold: THREE.Material, cream: THREE.Material) {
  const g = group();
  const sides: Side[] = ["n", "s", "e", "w"];
  for (const side of sides) {
    const L = side === "n" || side === "s" ? W : D;
    let n = Math.round(L / 2.2);
    if (n % 2 === 0) n -= 1;
    const step = L / n;
    for (let i = 0; i < n; i++) {
      const u = -L / 2 + step * (i + 0.5);
      const blocked = openings.some((o) => o.side === side && Math.abs(o.at - u) < o.w / 2 + 0.55);
      const fireplaceZone = side === "w" && Math.abs(u) < 1.4;
      if (!blocked && !fireplaceZone) {
        const up = panelFrame(step - 0.5, 2.2, gold, 0.045);
        const p = onWall({ w: W, d: D }, side, u, 1.45);
        up.position.set(p.pos[0], p.pos[1], p.pos[2]);
        up.rotation.y = p.ry;
        g.add(up);
        const low = panelFrame(step - 0.5, 0.62, gold, 0.045);
        const p2 = onWall({ w: W, d: D }, side, u, 0.36);
        low.position.set(p2.pos[0], p2.pos[1], p2.pos[2]);
        low.rotation.y = p2.ry;
        g.add(low);
      }
      if (i > 0) {
        const ub = -L / 2 + step * i;
        const nearOpening = openings.some((o) => o.side === side && Math.abs(o.at - ub) < o.w / 2 + 0.3);
        if (!nearOpening && !(side === "w" && Math.abs(ub) < 1.2)) {
          const pl = pilaster(H - 0.3, 0.34, cream, gold);
          const p = onWall({ w: W, d: D }, side, ub, 0);
          pl.position.set(p.pos[0], 0, p.pos[2]);
          pl.rotation.y = p.ry;
          g.add(pl);
        }
      }
    }
    // Brüstungsprofil
    const dado = onWall({ w: W, d: D }, side, 0, 1.12, 0.035);
    M(G.box(L, 0.07, 0.07), cream, [dado.pos[0], 1.12, dado.pos[2]], [0, dado.ry, 0], g);
  }
  item(g, { vocab: "wall", block: false, noBlob: true });
  ctx.root.add(g);
}
