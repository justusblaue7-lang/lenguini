import * as THREE from "three";
import { B, G, M, group, item, mat, glow, worldUV, bakeStatic, tube, type V3 } from "../kit";
import { mount, curtain, panelFrame, door, onWall } from "../architecture";
import { shelving, books, coffeeTable, chair } from "../furniture";
import { picture, bookOpen, globe, globeTexture } from "../props";
import { antiqueDesk, wingChair, shadeLamp, quillAndInk, sealedLetter, letterTexture, chest, stove, bust, cardBox, cardBackTexture, typewriter, candle, raven, roundWindow, bestsellerTexture } from "../props-attic";
import { canvasTex, rng, HAND, INK } from "../textures";
import type { RoomBuilder } from "../ctx";
import { easelWhiteboard, boardView, BOARD_ASPECT } from "../props-board";
import { shelfView } from "../props-shelf";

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

  // Täfelung an den Kniestöcken
  const panel = group();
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

  // Rundfenster mit gemaltem Blick in die Nacht (Tag/Nacht je Stimmung)
  const nightTex = windowView(true, t);
  const dayTex = windowView(false, t);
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

  // Tür, Schild, Bestsellerliste, Hauptbild (Südgiebel)
  mount(ctx.root, door(1.1, 2.25, { frame: woodDark, leaf: wood, handle: brass, panels: true }), S, "s", -2.6, 0);
  const sign = group();
  B(sign, 0.62, 0.2, 0.015, brass, 0, 0, 0.008);
  M(G.plane(0.58, 0.16), ctx.signSlot(0.58 / 0.16), [0, 0.1, 0.017], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), S, "s", -1.4, 1.55, 0.0);
  const list = picture(0.6, 0.78, { frame: woodDark, art: mat("#ffffff", { map: bestsellerTexture(t) }) });
  mount(ctx.root, item(list, { vocab: "bestsellerList", block: false, noBlob: true }), S, "s", 0.9, 1.35, 0.0);
  const art = picture(1.0, 1.25, { frame: brass, art: ctx.artSlot(1.0 / 1.25, 9), ornate: true });
  mount(ctx.root, item(art, { vocab: "painting", block: false, noBlob: true }), S, "s", 2.6, 1.3, 0.0);

  // Teppich mit Kreismuster
  const rug = group();
  M(G.circle(1.9, 64), mat("#ffffff", { map: roundRug(), surf: "rug" }), [0, 0.005, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), 0.3, -0.2, 0);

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
  const chairP = onDesk(0.0, 0.62);
  ctx.place(item(chair({ frame: woodDark, seat: velvet }), { vocab: "chair", movable: true, id: "schreibstuhl" }), chairP[0], chairP[1], dry + Math.PI);

  // Truhe unter dem Fenster, Kerzen darauf
  const ch = item(chest({ wood: woodWarm, iron, brass }), { vocab: "chest" });
  ctx.place(ch, 0.55, -D / 2 + 0.6, 0.05);
  ctx.spot("truhe", ch, { eye: [1.25, 1.45, -1.9], look: [0.55, 0.45, -D / 2 + 0.6] });
  ctx.place(item(candle({ holder: brass, wax: cream, flame: glow("#ffd9a0", { hdr: 2.6 }) }, 0.16), { vocab: "candle", block: false, noBlob: true }), 0.82, -D / 2 + 0.6, 0, { y: 0.545 });
  ctx.place(item(candle({ holder: brass, wax: cream, flame: glow("#ffd9a0", { hdr: 2.6 }) }, 0.1), { vocab: "candle", block: false, noBlob: true }), 0.66, -D / 2 + 0.66, 0, { y: 0.54 });
  ctx.lampLight([0.75, 0.95, -D / 2 + 0.8]);

  // Büste und Bücherwände
  ctx.place(item(bust({ stone: mat("#e9e4dc") }), { vocab: "bust", movable: true, id: "bueste" }), -1.7, -D / 2 + 0.55, 0.35);
  // Das große Bücherregal ist das Regal mit den Texten des Raums (Google Drive)
  const shelf = ctx.place(item(shelving(1.9, 2.3, 0.36, { frame: wood, rows: 6, seed: 91, decor: cream }), { vocab: "bookshelf" }), -3.55, -D / 2 + 0.22, 0);
  ctx.spot("shelf", shelf, shelfView(-3.55, -D / 2 + 0.22, 0, 2.3, 3.1));
  ctx.place(item(raven({ body: mat("#1C120C"), beak: mat("#3a2a1c") }), { vocab: "raven", block: false, noBlob: true }), -3.2, -D / 2 + 0.24, 0.5, { y: 2.33 });
  for (const z of [-2.0, 0.6]) ctx.place(item(shelving(2.2, 1.05, 0.34, { frame: wood, rows: 3, seed: 40 + z * 10, decor: cream }), { vocab: "bookshelf" }), -W / 2 + 0.2, z, Math.PI / 2);
  ctx.place(item(shelving(2.2, 1.05, 0.34, { frame: wood, rows: 3, seed: 77, decor: cream }), { vocab: "bookshelf" }), W / 2 - 0.2, 2.0, -Math.PI / 2);

  // Schreibmaschine auf einem kleinen Tisch, Globus
  ctx.place(item(coffeeTable(0.36, 0.66, { top: woodWarm, base: woodDark }), { vocab: "sideTable" }), -3.9, 1.9, 0);
  ctx.place(item(typewriter({ body: mat("#2b2522"), keys: cream, metal: mat("#8d8780"), paper }), { vocab: "typewriter", block: false, noBlob: true }), -3.9, 1.9, 0.5, { y: 0.66 });
  ctx.place(item(globe({ wood: woodWarm, metal: brass, tex: globeTexture() }), { vocab: "globe", movable: true, id: "globus" }), 3.85, -3.1, 0.4);

  // Ofen, Ohrensessel mit Lenguini, Beistelltisch mit Ideenkarten
  const stv = item(stove({ iron, fire: glow("#ff9a4a", { hdr: 2.4 }), brass }, roofAt(3.75) + 0.1), { vocab: "stove", block: true });
  ctx.place(stv, 3.75, -0.35, -Math.PI / 2);
  ctx.lampLight([3.45, 0.6, -0.35]);
  const cy = -0.36;
  const cx = 2.25;
  const cz = -1.55;
  ctx.place(item(wingChair({ fabric: mat("#e7dcc8"), legs: woodDark, cushion: velvet }), { vocab: "armchair" }), cx, cz, cy);
  ctx.tutor({ x: cx + Math.sin(cy) * 0.1, z: cz + Math.cos(cy) * 0.1, ry: cy, pose: "sitBook", seat: 0.45 });
  ctx.place(item(coffeeTable(0.26, 0.58, { top: woodWarm, base: woodDark }), { vocab: "sideTable" }), 3.0, -0.75, 0);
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
    spawn: { x: 0.55, z: 3.35, yaw: 0.06, pitch: 0.05 },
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

/**
 * Gemalter Blick durchs Rundfenster: Altstadtdächer mit Gauben, Schornsteinen und Antennen, ein
 * Kirchturm im Dunst, Nebel über der Gasse, gegenüber ein einziges erleuchtetes Fenster; nachts
 * Mond mit Hof und Sternen, tagsüber ein bedeckter heller Himmel mit Vögeln.
 */
function windowView(night: boolean, t: (de: string, en: string) => string) {
  void t;
  return canvasTex(
    1536,
    1536,
    (g, w, h) => {
      const r = rng(night ? 5 : 6);
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, night ? "#101a33" : "#b9c8d4");
      sky.addColorStop(0.55, night ? "#2c3b5e" : "#e3e7e4");
      sky.addColorStop(1, night ? "#46557a" : "#f1ede4");
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      if (night) {
        for (let i = 0; i < 420; i++) {
          const b = r();
          g.fillStyle = `rgba(255,248,230,${0.18 + b * 0.7})`;
          g.beginPath();
          g.arc(r() * w, r() * h * 0.6, 0.8 + b * b * 2.6, 0, Math.PI * 2);
          g.fill();
        }
        const mx = w * 0.7;
        const my = h * 0.24;
        for (const [rad, a] of [
          [420, 0.18],
          [240, 0.35],
          [140, 0.5],
        ]) {
          const halo = g.createRadialGradient(mx, my, 60, mx, my, rad);
          halo.addColorStop(0, `rgba(255,244,214,${a})`);
          halo.addColorStop(1, "rgba(255,244,214,0)");
          g.fillStyle = halo;
          g.fillRect(mx - rad, my - rad, rad * 2, rad * 2);
        }
        g.fillStyle = "#fff4d8";
        g.beginPath();
        g.arc(mx, my, 92, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(205,190,150,0.35)";
        for (const [x, y, rr] of [
          [-26, -16, 22],
          [28, 30, 15],
          [10, -44, 11],
          [-36, 34, 9],
          [40, -10, 7],
        ]) {
          g.beginPath();
          g.arc(mx + x, my + y, rr, 0, Math.PI * 2);
          g.fill();
        }
      } else {
        // Vögel
        g.strokeStyle = "rgba(60,64,70,0.7)";
        g.lineWidth = 3;
        for (let i = 0; i < 9; i++) {
          const x = w * (0.15 + r() * 0.6);
          const y = h * (0.12 + r() * 0.2);
          const s = 10 + r() * 8;
          g.beginPath();
          g.moveTo(x - s, y);
          g.quadraticCurveTo(x - s / 2, y - s * 0.6, x, y);
          g.quadraticCurveTo(x + s / 2, y - s * 0.6, x + s, y);
          g.stroke();
        }
      }
      // Wolkenschleier
      for (let i = 0; i < 9; i++) {
        const cy = h * (0.08 + r() * 0.4);
        const gr = g.createLinearGradient(0, cy - 30, 0, cy + 30);
        const c = night ? "160,176,210" : "255,255,255";
        gr.addColorStop(0, `rgba(${c},0)`);
        gr.addColorStop(0.5, `rgba(${c},${night ? 0.14 : 0.5})`);
        gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(r() * w, cy, 240 + r() * 320, 26 + r() * 26, (r() - 0.5) * 0.1, 0, Math.PI * 2);
        g.fill();
      }
      // Kirchturm und ferne Dächer im Dunst
      const farC = night ? "#33405f" : "#aeb7bf";
      g.fillStyle = farC;
      g.fillRect(w * 0.2, h * 0.34, 46, h * 0.3);
      g.beginPath();
      g.moveTo(w * 0.2 - 10, h * 0.34);
      g.lineTo(w * 0.2 + 23, h * 0.2);
      g.lineTo(w * 0.2 + 56, h * 0.34);
      g.fill();
      g.fillRect(w * 0.2 + 21, h * 0.16, 4, h * 0.045);
      g.fillRect(w * 0.2 + 15, h * 0.175, 16, 4);
      if (night) {
        g.fillStyle = "rgba(255,214,150,0.7)";
        g.beginPath();
        g.arc(w * 0.2 + 23, h * 0.39, 9, 0, Math.PI * 2);
        g.fill();
      }
      // Häuserreihen: je Haus Giebel, Dachziegel, Gauben, Schornsteine, Fenster
      const rows = [
        { base: 0.62, scale: 0.55, col: night ? "#2a3654" : "#9aa5b0", roof: night ? "#232d47" : "#87929e", lit: 0.12 },
        { base: 0.74, scale: 0.8, col: night ? "#1f2840" : "#7f8b98", roof: night ? "#19223a" : "#6c7784", lit: 0.16 },
        { base: 0.92, scale: 1.15, col: night ? "#151c2e" : "#68727e", roof: night ? "#10162a" : "#545e6b", lit: 0.0 },
      ];
      rows.forEach((row, ri) => {
        let x = -60;
        while (x < w + 60) {
          const bw = (130 + r() * 150) * row.scale;
          const wallH = (120 + r() * 90) * row.scale;
          const roofH = (80 + r() * 70) * row.scale;
          const base = h * row.base;
          const top = base - wallH;
          g.fillStyle = row.col;
          g.fillRect(x, top, bw, h - top);
          // Satteldach
          g.fillStyle = row.roof;
          g.beginPath();
          g.moveTo(x - 6, top);
          g.lineTo(x + bw / 2, top - roofH);
          g.lineTo(x + bw + 6, top);
          g.closePath();
          g.fill();
          g.strokeStyle = night ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.12)";
          g.lineWidth = 2;
          for (let k = 1; k < 6; k++) {
            const yy = top - (roofH * k) / 6;
            const half = (bw / 2 + 6) * (1 - k / 6);
            g.beginPath();
            g.moveTo(x + bw / 2 - half, yy);
            g.lineTo(x + bw / 2 + half, yy);
            g.stroke();
          }
          // Gaube
          if (r() < 0.5) {
            const dx = x + bw * (0.3 + r() * 0.3);
            const dw = 34 * row.scale;
            const dy = top - roofH * 0.45;
            g.fillStyle = row.col;
            g.fillRect(dx, dy, dw, 34 * row.scale);
            g.fillStyle = row.roof;
            g.beginPath();
            g.moveTo(dx - 5, dy);
            g.lineTo(dx + dw / 2, dy - 18 * row.scale);
            g.lineTo(dx + dw + 5, dy);
            g.fill();
            const on = night && r() < 0.35;
            g.fillStyle = on ? "#ffbf6a" : night ? "#0d1322" : "#4b5560";
            g.fillRect(dx + 8 * row.scale, dy + 8 * row.scale, dw - 16 * row.scale, 20 * row.scale);
          }
          // Schornstein mit Rauch
          if (r() < 0.7) {
            const cx = x + bw * (0.15 + r() * 0.7);
            const cy = top - roofH * (0.35 + r() * 0.4);
            g.fillStyle = row.roof;
            g.fillRect(cx, cy - 46 * row.scale, 18 * row.scale, 46 * row.scale);
            g.fillRect(cx - 3, cy - 50 * row.scale, 24 * row.scale, 6 * row.scale);
            if (r() < 0.4) {
              const sm = g.createRadialGradient(cx + 10, cy - 90 * row.scale, 4, cx + 10, cy - 90 * row.scale, 60 * row.scale);
              sm.addColorStop(0, night ? "rgba(170,180,210,0.18)" : "rgba(255,255,255,0.4)");
              sm.addColorStop(1, "rgba(170,180,210,0)");
              g.fillStyle = sm;
              g.fillRect(cx - 60, cy - 160 * row.scale, 140, 140 * row.scale);
            }
          }
          // Antenne
          if (r() < 0.25) {
            g.strokeStyle = row.roof;
            g.lineWidth = 3;
            const ax = x + bw / 2;
            const ay = top - roofH;
            g.beginPath();
            g.moveTo(ax, ay);
            g.lineTo(ax, ay - 50 * row.scale);
            g.moveTo(ax - 18 * row.scale, ay - 40 * row.scale);
            g.lineTo(ax + 18 * row.scale, ay - 40 * row.scale);
            g.moveTo(ax - 12 * row.scale, ay - 30 * row.scale);
            g.lineTo(ax + 12 * row.scale, ay - 30 * row.scale);
            g.stroke();
          }
          // Fenster (nachts wenige erleuchtet)
          for (let fy = top + 22 * row.scale; fy < base - 30 * row.scale; fy += 62 * row.scale)
            for (let fx = x + 18 * row.scale; fx < x + bw - 30 * row.scale; fx += 48 * row.scale) {
              const on = night && r() < row.lit;
              g.fillStyle = on ? `rgba(255,${180 + r() * 40},${100 + r() * 40},0.9)` : night ? "rgba(8,12,22,0.65)" : "rgba(70,80,92,0.55)";
              g.fillRect(fx, fy, 22 * row.scale, 32 * row.scale);
            }
          void ri;
          x += bw + r() * 8;
        }
      });
      // das eine erleuchtete Fenster gegenüber – mit Vorhang und Schatten einer Person
      const lx = w * 0.38;
      const ly = h * 0.79;
      const lw = 58;
      const lh = 82;
      if (night) {
        const glowG = g.createRadialGradient(lx + lw / 2, ly + lh / 2, 6, lx + lw / 2, ly + lh / 2, 170);
        glowG.addColorStop(0, "rgba(255,180,92,0.5)");
        glowG.addColorStop(1, "rgba(255,180,92,0)");
        g.fillStyle = glowG;
        g.fillRect(lx - 140, ly - 140, lw + 280, lh + 280);
      }
      g.fillStyle = night ? "#ffbb66" : "#c9d2d8";
      g.fillRect(lx, ly, lw, lh);
      g.fillStyle = night ? "rgba(150,70,30,0.55)" : "rgba(160,120,100,0.5)";
      g.fillRect(lx, ly, 14, lh);
      g.fillRect(lx + lw - 12, ly, 12, lh);
      if (night) {
        g.fillStyle = "rgba(60,30,20,0.55)";
        g.beginPath();
        g.arc(lx + 32, ly + 34, 10, 0, Math.PI * 2);
        g.fill();
        g.fillRect(lx + 22, ly + 44, 20, 38);
      }
      g.fillStyle = night ? "#10162a" : "#545e6b";
      g.fillRect(lx - 4, ly + lh, lw + 8, 6);
      // Nebel über der Gasse und Laternenschein
      const fog = g.createLinearGradient(0, h * 0.58, 0, h);
      fog.addColorStop(0, night ? "rgba(120,135,170,0)" : "rgba(255,255,255,0)");
      fog.addColorStop(1, night ? "rgba(120,135,170,0.5)" : "rgba(255,255,255,0.62)");
      g.fillStyle = fog;
      g.fillRect(0, h * 0.58, w, h * 0.42);
      if (night) {
        const lamp = g.createRadialGradient(w * 0.62, h * 0.97, 4, w * 0.62, h * 0.97, 220);
        lamp.addColorStop(0, "rgba(255,206,140,0.55)");
        lamp.addColorStop(1, "rgba(255,206,140,0)");
        g.fillStyle = lamp;
        g.fillRect(w * 0.62 - 220, h * 0.77, 440, 260);
      }
      // unscharf wie ein Blick in die Ferne, Farben gedämpft
      const small = document.createElement("canvas");
      small.width = small.height = 420;
      const sg = small.getContext("2d");
      if (sg) {
        sg.drawImage(g.canvas, 0, 0, 420, 420);
        g.imageSmoothingQuality = "high";
        g.drawImage(small, 0, 0, w, h);
        g.fillStyle = night ? "rgba(14,20,38,0.28)" : "rgba(214,222,228,0.2)";
        g.fillRect(0, 0, w, h);
      }
    },
    { wrap: false },
  );
}

/** Runder Teppich mit Kreisornament (wie in der Vorlage). */
function roundRug() {
  return canvasTex(
    1024,
    1024,
    (g, w, h) => {
      const c = w / 2;
      g.fillStyle = "#6e2a1f";
      g.beginPath();
      g.arc(c, c, c, 0, Math.PI * 2);
      g.fill();
      const rings: [number, string, number][] = [
        [0.94, "#c9a35a", 10],
        [0.86, "#e7c9a0", 4],
        [0.62, "#c9a35a", 6],
        [0.4, "#e7c9a0", 4],
        [0.22, "#c9a35a", 8],
      ];
      for (const [rr, col, lw] of rings) {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        g.arc(c, c, rr * c, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = "#8a3a26";
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        g.beginPath();
        g.ellipse(c + Math.cos(a) * c * 0.74, c + Math.sin(a) * c * 0.74, 34, 14, a, 0, Math.PI * 2);
        g.fill();
      }
      const r = rng(4);
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = `rgba(0,0,0,${r() * 0.06})`;
        g.fillRect(r() * w, r() * h, 2, 2);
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
