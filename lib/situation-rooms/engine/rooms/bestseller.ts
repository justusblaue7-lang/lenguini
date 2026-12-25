import * as THREE from "three";
import { B, G, M, group, item, mat, glow, worldUV, bakeStatic, tube, type V3 } from "../kit";
import { mount, curtain, panelFrame, door, onWall } from "../architecture";
import { shelving, books } from "../furniture";
import { model } from "../models";
import { piece, prop } from "./common";
import { canvasPrint, bookOpen, globe, globeTexture } from "../props";
import { antiqueDesk, shadeLamp, quillAndInk, sealedLetter, letterTexture, stove, cardBox, cardBackTexture, typewriter, raven, roundWindow } from "../props-attic";
import { canvasTex, photoTexture, rng, HAND, INK } from "../textures";
import type { RoomBuilder } from "../ctx";
import { novelShelf } from "../walls";
import { easelWhiteboard, boardView, BOARD_ASPECT } from "../props-board";
import { shelfView } from "../props-shelf";
import { bookshop } from "../props-verlag";

/**
 * E – Der Bestseller: Dachstube nach der Vorlage – Satteldach mit Sparren und Kehlbalken,
 * großes Rundfenster mit Maßwerk im Giebel, roter Samt, Schreibtisch mit Lampe, Feder und
 * versiegeltem Brief, Truhe unter dem Fenster, Büste, gusseiserner Ofen, Bücher bis unters Dach.
 * Standardstimmung Nacht: Mondlicht fällt durch das Maßwerk und zeichnet es auf den Boden.
 * Lenguini sitzt im Ohrensessel am Ofen und liest.
 */
export const buildBestseller: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 11;
  const D = 9;
  const KNEE = 1.3;
  const RIDGE = 5.2;
  const T = 0.3;
  const WIN_Y = 2.35;
  const WIN_R = 1.22;
  const S = { w: W, d: D };
  const roofAt = (x: number) => KNEE + (RIDGE - KNEE) * (1 - Math.abs(x) / (W / 2));

  const wood = mat("#5e3c27");
  const woodDark = mat("#4a3020", { surf: "beam" });
  const woodWarm = mat("#7a4e30");
  const brass = mat("#c9a35a");
  const iron = mat("#2a2420");
  const cream = mat("#efe3c9");
  const paper = mat("#f6efe2");

  // Boden
  const fgeo = new THREE.BoxGeometry(W + T * 2, 0.2, D + T * 2);
  fgeo.translate(0, -0.1, 0);
  worldUV(fgeo, 2.4);
  const floor = M(fgeo, ctx.floor, [0, 0, 0], undefined, ctx.root);
  floor.castShadow = false;
  floor.userData.walk = 0;
  item(floor, { vocab: "floor", block: false, noBlob: true });

  // Kniestöcke und Giebel
  const walls = group();
  for (const s of [-1, 1]) B(walls, T, KNEE + 0.2, D + T * 2, ctx.wall, s * (W / 2 + T / 2), 0, 0);
  const gable = (south: boolean) => {
    const sh = new THREE.Shape();
    const dx0 = -2.6 - 0.6;
    const dx1 = -2.6 + 0.6;
    sh.moveTo(-W / 2 - T, 0);
    if (south) {
      sh.lineTo(dx0, 0);
      sh.lineTo(dx0, 2.3);
      sh.lineTo(dx1, 2.3);
      sh.lineTo(dx1, 0);
    }
    sh.lineTo(W / 2 + T, 0);
    sh.lineTo(W / 2 + T, KNEE + 0.05);
    sh.lineTo(0, RIDGE + 0.32);
    sh.lineTo(-W / 2 - T, KNEE + 0.05);
    sh.lineTo(-W / 2 - T, 0);
    if (!south) {
      const hole = new THREE.Path();
      hole.absarc(0, WIN_Y, WIN_R + 0.04, 0, Math.PI * 2, true);
      sh.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 72 });
    geo.translate(0, 0, south ? D / 2 : -D / 2 - T);
    return geo;
  };
  M(gable(false), ctx.wall, [0, 0, 0], undefined, walls);
  M(gable(true), ctx.wall, [0, 0, 0], undefined, walls);
  // Dachflächen
  const alpha = Math.atan2(RIDGE - KNEE, W / 2);
  const L = Math.hypot(W / 2, RIDGE - KNEE) + 0.5;
  for (const s of [-1, 1]) {
    const cx = (s * W) / 4 + s * Math.sin(alpha) * 0.07;
    const cy = (KNEE + RIDGE) / 2 + Math.cos(alpha) * 0.07;
    M(G.box(L, 0.14, D + T * 2), ctx.wall, [cx, cy, 0], [0, 0, -s * alpha], walls);
  }
  bakeStatic(walls, 2.6);
  item(walls, { vocab: "wall", block: false, noBlob: true });
  ctx.root.add(walls);

  // Gebälk: Sparren, Kehlbalken, Pfetten, Firstbalken, Stützen
  const beams = group();
  const rafterLen = Math.hypot(W / 2, RIDGE - KNEE);
  for (let z = -D / 2 + 0.4; z < D / 2 - 0.2; z += 0.9) {
    for (const s of [-1, 1]) {
      const cx = (s * W) / 4 - s * Math.sin(alpha) * 0.075;
      const cy = (KNEE + RIDGE) / 2 - Math.cos(alpha) * 0.075;
      M(G.box(rafterLen, 0.15, 0.11), woodDark, [cx, cy, z], [0, 0, -s * alpha], beams);
    }
  }
  const collarY = 3.95;
  const collarX = (W / 2) * (1 - (collarY - KNEE) / (RIDGE - KNEE));
  for (let z = -D / 2 + 0.4; z < D / 2 - 0.2; z += 1.8) B(beams, collarX * 2 - 0.1, 0.16, 0.12, woodDark, 0, collarY - 0.16, z);
  B(beams, 0.2, 0.22, D + 0.2, woodDark, 0, RIDGE - 0.28, 0);
  for (const s of [-1, 1]) {
    B(beams, 0.18, 0.2, D + 0.2, woodDark, s * 2.75, roofAt(2.75) - 0.42, 0);
    for (const z of [-2.9, 2.5]) {
      B(beams, 0.17, roofAt(2.75) - 0.42, 0.17, woodDark, s * 2.75, 0, z);
      B(beams, 0.6, 0.12, 0.12, woodDark, s * 2.75, roofAt(2.75) - 0.62, z, 0);
      ctx.block(s * 2.75 - 0.12, z - 0.12, s * 2.75 + 0.12, z + 0.12, 0);
    }
  }
  bakeStatic(beams, 2);
  item(beams, { vocab: "beam", block: false, noBlob: true });
  ctx.root.add(beams);

  // Täfelung an den Kniestöcken, Sockelleisten an den Giebeln
  const panel = group();
  B(panel, W, 0.13, 0.03, woodWarm, 0, 0, -D / 2 + 0.014);
  B(panel, W / 2 - 3.3, 0.13, 0.03, woodWarm, -W / 2 + (W / 2 - 3.3) / 2, 0, D / 2 - 0.014);
  B(panel, W / 2 + 1.95, 0.13, 0.03, woodWarm, W / 2 - (W / 2 + 1.95) / 2, 0, D / 2 - 0.014);
  for (const s of [-1, 1]) {
    for (let z = -D / 2 + 0.75; z < D / 2 - 0.5; z += 1.5) {
      const pf = panelFrame(1.2, 0.8, woodWarm, 0.05);
      const p = onWall(S, s < 0 ? "w" : "e", z, 0.25, 0.01);
      pf.position.set(p.pos[0], p.pos[1], p.pos[2]);
      pf.rotation.y = p.ry;
      panel.add(pf);
    }
    const cap = onWall(S, s < 0 ? "w" : "e", 0, KNEE - 0.06, 0.04);
    M(G.box(D, 0.06, 0.1), woodWarm, [cap.pos[0], KNEE - 0.03, cap.pos[2]], [0, cap.ry, 0], panel);
  }
  item(panel, { vocab: "wall", block: false, noBlob: true });
  ctx.root.add(panel);

  // Rundfenster: Blick über die Altstadt (Laufenburg, Poly Haven, CC0), nachts mit Mond
  const nightTex = photoTexture("/situation-rooms/bg/attic-night.webp", "#1b2742", ctx.invalidate);
  const dayTex = photoTexture("/situation-rooms/bg/attic-day.webp", "#c3d0da", ctx.invalidate);
  const view = glow("#ffffff", { map: nightTex, unique: true });
  // das Fenster ist die Lichtquelle des gebackenen Raumlichts
  view.userData.sky = true;
  const win = item(roundWindow(WIN_R, { frame: woodDark, glass: view }), { vocab: "roundWindow", block: false, noBlob: true });
  mount(ctx.root, win, S, "n", 0, WIN_Y, -0.15);
  ctx.onMood((id) => {
    const night = id === "nacht" || id === "abend";
    view.map = night ? nightTex : dayTex;
    view.color.set("#ffffff").multiplyScalar(id === "nacht" ? 1.0 : id === "abend" ? 1.15 : 1.45);
    view.needsUpdate = true;
  });
  ctx.spot("fenster", win, { eye: [0.25, 1.62, -0.7], look: [0, WIN_Y, -D / 2] });
  // Fensterbank, roter Samt mit Raffung
  B(ctx.root, 1.2, 0.06, 0.34, woodWarm, 0, WIN_Y - WIN_R - 0.12, -D / 2 + 0.12);
  const velvet = ctx.accent;
  const drape = curtain(1.15, 3.7, velvet, { folds: 7, amp: 0.08, tie: 0.42, side: -1, key: "attic" });
  mount(ctx.root, drape, S, "n", -1.25, 0.35, 0.16);
  const swagPts: V3[] = [
    [-1.85, WIN_Y + WIN_R + 0.42, -D / 2 + 0.2],
    [-0.9, WIN_Y + WIN_R + 0.02, -D / 2 + 0.26],
    [0.2, WIN_Y + WIN_R + 0.12, -D / 2 + 0.24],
    [1.25, WIN_Y + WIN_R + 0.4, -D / 2 + 0.2],
  ];
  const swag = group();
  M(tube("attic-swag", swagPts, 0.1, 48), velvet, [0, 0, 0], undefined, swag);
  M(G.cyl(0.025, 0.025, 3.4, 10), brass, [-0.3, WIN_Y + WIN_R + 0.45, -D / 2 + 0.2], [0, 0, Math.PI / 2], swag);
  ctx.root.add(item(swag, { vocab: "curtain", block: false, noBlob: true }));

  // Tür, Schild, Bestseller, Hauptbild (Südgiebel)
  mount(ctx.root, door(1.1, 2.25, { frame: woodDark, leaf: wood, handle: brass, panels: true }), S, "s", -2.6, 0);
  const sign = group();
  B(sign, 0.62, 0.2, 0.015, brass, 0, 0, 0.008);
  M(G.plane(0.58, 0.16), ctx.signSlot(0.58 / 0.16), [0, 0.1, 0.017], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), S, "s", -1.4, 1.55, 0.0);
  // Bestseller: berühmte Romane in ihren Originaleinbänden, dazwischen der Platz für den eigenen
  const novels = novelShelf(ctx, t, { wood, brass });
  mount(ctx.root, item(novels.group, { vocab: "bestsellerList", block: false, noBlob: true }), S, "s", 0.42, 1.0, 0.0);
  ctx.lampLight([0.42 - novels.light[0], 1.0 + novels.light[1], D / 2 - novels.light[2]]);
  // Hauptbild am Nordgiebel (im Süden steht jetzt die Buchhandlung)
  // rahmenloser Leinwanddruck mittig zwischen Rundfenster (Kante 1,22) und Ständer (2,75 − 0,085);
  // Unterkante auf einer Linie mit der Unterkante des Fensters
  const art = canvasPrint(0.8, 1.0, { art: ctx.artSlot(0.8 / 1.0, 9, "bibliothek"), edge: woodDark });
  mount(ctx.root, item(art, { vocab: "painting", block: false, noBlob: true }), S, "n", 1.94, WIN_Y - WIN_R + 0.5, 0.0);

  // gewebter Kelim, etwas verblasst
  const rug = group();
  const kilimMat = mat("#ffffff", { map: kilim(), surf: "rug" });
  M(G.plane(2.9, 1.95), kilimMat, [0, 0.005, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), 0.3, -0.2, 0.04);

  // Schreibtisch mit Lampe, Büchern, Manuskript, Feder, Brief
  const dx = -2.05;
  const dz = -1.15;
  const dry = 0.25;
  ctx.place(item(antiqueDesk(1.5, 0.78, { wood, brass }), { vocab: "desk" }), dx, dz, dry);
  const onDesk = (ox: number, oz: number): [number, number] => [dx + Math.cos(dry) * ox + Math.sin(dry) * oz, dz - Math.sin(dry) * ox + Math.cos(dry) * oz];
  const lampP = onDesk(-0.55, -0.2);
  ctx.place(item(shadeLamp({ base: brass, shade: velvet, bulb: ctx.bulb }), { vocab: "deskLamp", block: false, noBlob: true }), lampP[0], lampP[1], 0, { y: 0.78 });
  ctx.lampLight([lampP[0], 1.15, lampP[1]]);
  const stack = group();
  books(stack, -0.12, 0.12, 0, 0.2, 0.28, 81);
  const stackP = onDesk(-0.2, -0.24);
  ctx.place(item(stack, { vocab: "book", block: false, noBlob: true }), stackP[0], stackP[1], dry + Math.PI / 2, { y: 0.78 });
  const ms = item(
    bookOpen({ cover: woodDark, pages: paper, tex: handManuscript(t) }),
    { vocab: "manuscript", block: false, noBlob: true },
  );
  const msP = onDesk(0.12, 0.08);
  ctx.place(ms, msP[0], msP[1], dry, { y: 0.78 });
  const inkP = onDesk(0.5, -0.18);
  ctx.place(
    item(quillAndInk({ glass: mat("#2a3236"), ink: mat("#0d0a08"), feather: mat("#f3ece0", { side: THREE.DoubleSide }), quill: mat("#d9cbb4") }), { vocab: "quill", block: false, noBlob: true }),
    inkP[0],
    inkP[1],
    dry + 0.4,
    { y: 0.78 },
  );
  const letter = item(sealedLetter(letterTexture(t), { seal: mat("#a8321f") }), { vocab: "letter", block: false, noBlob: true });
  const letP = onDesk(0.34, 0.14);
  ctx.place(letter, letP[0], letP[1], dry - 0.25, { y: 0.782 });
  ctx.spot("brief", letter, { eye: [letP[0] + 0.15, 1.42, letP[1] + 0.85], look: [letP[0], 0.79, letP[1]] });
  const glassG = group();
  M(G.cyl(0.032, 0.028, 0.09, 16), mat("#dfe7ea", { transparent: true, opacity: 0.55 }), [0, 0.045, 0], undefined, glassG);
  const glP = onDesk(0.62, 0.2);
  ctx.place(item(glassG, { vocab: "glass", block: false, noBlob: true }), glP[0], glP[1], 0, { y: 0.78 });
  const chairP = onDesk(0.0, 0.68);
  piece(ctx, "dining_chair_02", { vocab: "chair", movable: true, id: "schreibstuhl" }, chairP[0], chairP[1], dry + Math.PI);
  const at = (ox: number, oz: number): V3 => [onDesk(ox, oz)[0], 0.78, onDesk(ox, oz)[1]];
  prop(ctx, "round_spectacles", "spectacles", at(-0.16, 0.22), dry + 2.8);
  prop(ctx, "alarm_clock_01", "alarmClock", at(-0.36, -0.06), dry + 0.3, { scale: 0.9 });
  prop(ctx, "magnifying_glass_01", "magnifier", at(0.02, 0.28), dry + 1.2, { rot: [-Math.PI / 2, 0, 0], scale: 0.8 });

  // Truhe unter dem Fenster, Kerzen darauf
  const ch = item(model("treasure_chest"), { vocab: "chest" });
  ctx.place(ch, 0.35, -D / 2 + 0.52, 0.05);
  ctx.spot("truhe", ch, { eye: [1.25, 1.45, -1.9], look: [0.4, 0.45, -D / 2 + 0.6] });
  // Leuchter auf dem Kofferstapel neben der Truhe
  const flame = glow("#ffd9a0", { hdr: 2.6 });
  const luggage = group();
  luggage.add(model("vintage_suitcase", { part: 0, rot: [-Math.PI / 2, 0, 0], scale: 1.05 }));
  luggage.add(model("vintage_suitcase", { part: 1, rot: [-Math.PI / 2, 0, 0], y: 0.225, ry: 0.14, scale: 0.9 }));
  ctx.place(item(luggage, { vocab: "suitcase" }), 1.35, -D / 2 + 0.5, -0.06);
  prop(ctx, "brass_candleholders", "candlestick", [1.35, 0.415, -D / 2 + 0.5], 0.5, { part: 1, swap: { flame }, scale: 0.95 });

  // Büste und Bücherwände
  const plinth = model("side_table_tall_01", { scale: [1, 1.25, 1] });
  plinth.add(model("marble_bust_01", { y: 0.95, scale: 1.05 }));
  ctx.place(item(plinth, { vocab: "bust", movable: true, id: "bueste" }), -1.75, -D / 2 + 0.5, 0.35);
  // Das große Bücherregal ist das Regal mit den Texten des Raums (Google Drive)
  const shelf = ctx.place(item(shelving(1.9, 2.3, 0.36, { frame: wood, rows: 6, seed: 91, decor: cream }), { vocab: "bookshelf" }), -3.55, -D / 2 + 0.22, 0);
  ctx.spot("shelf", shelf, shelfView(-3.55, -D / 2 + 0.22, 0, 2.3, 3.1));
  ctx.place(item(raven({ body: mat("#1C120C"), beak: mat("#3a2a1c") }), { vocab: "raven", block: false, noBlob: true }), -3.2, -D / 2 + 0.24, 0.5, { y: 2.33 });
  for (const z of [-2.0, 0.6]) ctx.place(item(shelving(2.2, 1.05, 0.34, { frame: wood, rows: 3, seed: 40 + z * 10, decor: cream }), { vocab: "bookshelf" }), -W / 2 + 0.2, z, Math.PI / 2);
  ctx.place(item(shelving(2.2, 1.05, 0.34, { frame: wood, rows: 3, seed: 77, decor: cream }), { vocab: "bookshelf" }), W / 2 - 0.2, 3.0, -Math.PI / 2);

  // Schreibmaschine auf einem kleinen Tisch, Globus
  // Schiff auf der Fensterbank (Umriss vor dem Mond), Lexikon auf dem niedrigen Regal im Laden
  prop(ctx, "dutch_ship_medium", "modelShip", [0.32, WIN_Y - WIN_R - 0.09, -D / 2 + 0.16], 0, { scale: 0.8 });
  prop(ctx, "book_encyclopedia_set_01", "book", [W / 2 - 0.24, 1.06, 3.55], -Math.PI / 2);
  piece(ctx, "round_wooden_table_02", { vocab: "sideTable" }, -3.9, 1.9, 0, { scale: [0.92, 0.88, 0.92] });
  ctx.place(item(typewriter({ body: mat("#2b2522"), keys: cream, metal: mat("#8d8780"), paper }), { vocab: "typewriter", block: false, noBlob: true }), -3.9, 1.9, 0.5, { y: 0.66 });
  ctx.place(item(globe({ wood: woodWarm, metal: brass, tex: globeTexture() }), { vocab: "globe", movable: true, id: "globus" }), 3.85, -3.1, 0.4);

  // Ofen, Ohrensessel mit Lenguini, Beistelltisch mit Ideenkarten
  const stv = item(stove({ iron, fire: glow("#ff9a4a", { hdr: 2.4 }), brass }, roofAt(3.75) + 0.1), { vocab: "stove", block: true });
  ctx.place(stv, 3.75, -0.35, -Math.PI / 2);
  ctx.lampLight([3.45, 0.6, -0.35]);

  // Buchhandlung und Verlag Legerio in der Südostecke (Legerio sitzt hinter der Theke)
  bookshop(ctx, { x0: 2.15, z0: 1.45, x1: W / 2, z1: D / 2, roofAt, wood, woodDark, woodWarm, brass, paper, cream, rug: kilimMat });
  const cy = -0.36;
  const cx = 2.25;
  const cz = -1.55;
  piece(ctx, "ArmChair_01", { vocab: "armchair" }, cx, cz, cy, { tint: mat("#d9c7a6"), scale: [1.08, 1.06, 1.08] });
  piece(ctx, "Ottoman_01", { vocab: "footstool", movable: true, id: "fusshocker" }, 3.0, 0.55, 0.5, { scale: [0.72, 0.62, 0.8] });
  piece(ctx, "Rockingchair_01", { vocab: "rockingChair", movable: true, id: "schaukelstuhl" }, -1.6, 2.95, 2.5);
  ctx.tutor({ x: cx + Math.sin(cy) * 0.1, z: cz + Math.cos(cy) * 0.1, ry: cy, pose: "sitBook", seat: 0.45 });
  piece(ctx, "side_table_tall_01", { vocab: "sideTable" }, 3.0, -0.75, 0, { scale: [1.3, 0.765, 1.3] });
  prop(ctx, "Lantern_01", "lantern", [4.5, 0, -1.35], 0.6, { scale: 1.1 });
  const cards = item(cardBox({ wood: woodWarm, card: paper, back: mat("#ffffff", { map: cardBackTexture() }) }), { vocab: "ideaCards", block: false, noBlob: true });
  ctx.place(cards, 3.0, -0.75, 0.6, { y: 0.58 });
  ctx.spot("karten", cards, { eye: [2.45, 1.35, 0.25], look: [3.0, 0.6, -0.75] });

  // Mantel-Ecke an der Tür: Hocker mit Bücherstapel
  const pile = group();
  books(pile, -0.15, 0.15, 0, 0.22, 0.32, 63);
  ctx.place(item(pile, { vocab: "book", block: false, noBlob: true }), -3.9, 3.3, 0.3);

  // Whiteboard: große weiße Tafel auf der Staffelei – angeklickt öffnet sich das digitale Whiteboard
  const wb = item(easelWhiteboard(ctx.boardSlot(BOARD_ASPECT, { glow: 0.55 }), { wood: mat("#7a4e30"), dark: mat("#3f2819") }), { vocab: "whiteboard" });
  ctx.place(wb, -3.2, 0.9, 0.99);
  ctx.spot("whiteboard", wb, boardView(-3.2, 0.9, 0.99, 2.2, 1.37));

  ctx.zone({ x0: -4.25, z0: -D / 2 + 0.35, x1: 4.25, z1: D / 2 - 0.35, level: 0, y: 0 });

  return {
    size: { w: W, d: D, h: RIDGE },
    spawn: { x: 0.3, z: 2.85, yaw: 0.04, pitch: 0.05 },
    sunAz: -Math.PI / 2,
    sunSize: 0.02,
    defaults: { wall: "#a58d6f", floor: "nuss", accent: "#9b3322", light: "nacht" },
    exposure: 1.0,
    moods: {
      nacht: { si: 2.4, sun: "#a9bde6", elev: 0.42, az: 0, hi: 0.42, sky: "#4b5674", ground: "#2e241d", lamp: 10, exp: 1.5 },
      abend: { elev: 0.3, az: 0.15, si: 4.5 },
      morgen: { elev: 0.35, az: -0.1 },
      mittag: { elev: 0.62, az: 0 },
    },
  };
};

/** Kelim: waagrechte Bänder mit gestuften Rauten, Fransen an den Enden, an den Laufwegen verblasst. */
function kilim() {
  return canvasTex(
    1024,
    690,
    (g, w, h) => {
      const r = rng(12);
      const fr = 26;
      g.fillStyle = "#e8dcc4";
      g.fillRect(0, 0, w, h);
      const field = ["#7c3022", "#2f3d52", "#b58a3e", "#efe3cc", "#5f6b4a"];
      let x = fr;
      let k = 0;
      while (x < w - fr) {
        const bw = 18 + Math.floor(r() * 70);
        const col = field[k % 2 ? 0 : (k / 2) % field.length | 0];
        g.fillStyle = col;
        g.fillRect(x, 0, Math.min(bw, w - fr - x), h);
        // gestufte Rauten in breiten Bändern
        if (bw > 50) {
          const motif = field[(k + 2) % field.length];
          g.fillStyle = motif;
          for (let y = 30; y < h - 30; y += 74) {
            const cx = x + bw / 2;
            for (let s = 0; s < 4; s++) g.fillRect(cx - (4 - s) * 5, y + s * 8, (4 - s) * 10, 8);
            for (let s = 0; s < 4; s++) g.fillRect(cx - (s + 1) * 5, y + 32 + s * 8, (s + 1) * 10, 8);
          }
        }
        x += bw;
        k++;
      }
      // Kettfäden und Abnutzung
      for (let y = 0; y < h; y += 3) {
        g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.03})`;
        g.fillRect(0, y, w, 1);
      }
      const wear = g.createRadialGradient(w * 0.55, h * 0.5, 20, w * 0.55, h * 0.5, w * 0.45);
      wear.addColorStop(0, "rgba(240,225,200,0.22)");
      wear.addColorStop(1, "rgba(240,225,200,0)");
      g.fillStyle = wear;
      g.fillRect(0, 0, w, h);
      // Fransen
      g.fillStyle = "#e8dcc4";
      g.fillRect(0, 0, fr, h);
      g.fillRect(w - fr, 0, fr, h);
      g.strokeStyle = "rgba(120,100,70,0.5)";
      g.lineWidth = 1.5;
      for (let y = 4; y < h; y += 7) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(fr, y + (r() - 0.5) * 3);
        g.moveTo(w - fr, y);
        g.lineTo(w, y + (r() - 0.5) * 3);
        g.stroke();
      }
    },
    { wrap: false },
  );
}

/** Manuskriptseiten in Handschrift. */
function handManuscript(t: (de: string, en: string) => string) {
  return canvasTex(
    1400,
    900,
    (g, w, h) => {
      g.fillStyle = "#f6efe2";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(120,90,50,0.25)";
      g.fillRect(w / 2 - 2, 0, 4, h);
      g.font = `600 44px ${HAND}`;
      g.fillStyle = INK;
      g.fillText(t("Kapitel 1", "Chapter 1"), 70, 110);
      const r = rng(9);
      for (let side = 0; side < 2; side++)
        for (let i = 0; i < 9; i++) {
          const y = 190 + i * 72;
          const x0 = 70 + side * (w / 2);
          g.fillStyle = "rgba(28,18,12,0.55)";
          let x = x0;
          while (x < x0 + w / 2 - 140) {
            const ww = 30 + r() * 90;
            g.fillRect(x, y, ww, 6);
            x += ww + 16;
          }
        }
    },
    { wrap: false },
  );
}
