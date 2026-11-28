import * as THREE from "three";
import { B, G, M, group, item, mat, glow, worldUV, bakeStatic, tube, type V3 } from "../kit";
import { mount, curtain, panelFrame, door, onWall } from "../architecture";
import { shelving, books, coffeeTable, chair } from "../furniture";
import { picture, bookOpen, globe, globeTexture } from "../props";
import { antiqueDesk, wingChair, shadeLamp, quillAndInk, sealedLetter, letterTexture, chest, stove, bust, cardBox, cardBackTexture, typewriter, candle, raven, roundWindow, bestsellerTexture } from "../props-attic";
import { canvasTex, rng, HAND, INK } from "../textures";
import type { RoomBuilder } from "../ctx";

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
  const woodDark = mat("#3f2819");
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
  const art = picture(1.0, 1.25, { frame: brass, art: ctx.artSlot(1.0 / 1.25, 5), ornate: true });
  mount(ctx.root, item(art, { vocab: "painting", block: false, noBlob: true }), S, "s", 2.6, 1.3, 0.0);

  // Teppich mit Kreismuster
  const rug = group();
  M(G.circle(1.9, 64), mat("#ffffff", { map: roundRug() }), [0, 0.005, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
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
  ctx.place(item(shelving(1.9, 2.3, 0.36, { frame: wood, rows: 6, seed: 91, decor: cream }), { vocab: "bookshelf" }), -3.55, -D / 2 + 0.22, 0);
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

  ctx.zone({ x0: -4.25, z0: -D / 2 + 0.35, x1: 4.25, z1: D / 2 - 0.35, level: 0, y: 0 });

  return {
    size: { w: W, d: D, h: RIDGE },
    spawn: { x: 0.55, z: 3.35, yaw: 0.06, pitch: 0.05 },
    sunAz: -Math.PI / 2,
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

/** Gemalter Blick durchs Rundfenster: Dächer, Nebel, Mond (Nacht) oder heller Himmel (Tag). */
function windowView(night: boolean, t: (de: string, en: string) => string) {
  void t;
  return canvasTex(
    1024,
    1024,
    (g, w, h) => {
      const r = rng(night ? 5 : 6);
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, night ? "#1f2b48" : "#cfdbe3");
      sky.addColorStop(0.62, night ? "#3a4a6c" : "#eef0ea");
      sky.addColorStop(1, night ? "#4b5878" : "#f3eee4");
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      if (night) {
        for (let i = 0; i < 140; i++) {
          g.fillStyle = `rgba(255,248,230,${0.25 + r() * 0.6})`;
          g.beginPath();
          g.arc(r() * w, r() * h * 0.55, 1 + r() * 2.2, 0, Math.PI * 2);
          g.fill();
        }
        const mx = w * 0.7;
        const my = h * 0.26;
        const halo = g.createRadialGradient(mx, my, 40, mx, my, 260);
        halo.addColorStop(0, "rgba(255,244,214,0.55)");
        halo.addColorStop(1, "rgba(255,244,214,0)");
        g.fillStyle = halo;
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#fff4d8";
        g.beginPath();
        g.arc(mx, my, 70, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(220,205,170,0.35)";
        for (const [x, y, rr] of [
          [-18, -10, 16],
          [20, 22, 11],
          [8, -30, 8],
        ]) {
          g.beginPath();
          g.arc(mx + x, my + y, rr, 0, Math.PI * 2);
          g.fill();
        }
      }
      // Wolkenbänder
      for (let i = 0; i < 6; i++) {
        g.fillStyle = night ? "rgba(150,165,200,0.16)" : "rgba(255,255,255,0.6)";
        g.beginPath();
        g.ellipse(r() * w, h * (0.12 + r() * 0.35), 160 + r() * 200, 22 + r() * 20, 0, 0, Math.PI * 2);
        g.fill();
      }
      // Dächer in drei Lagen
      const layers = night ? ["#2b3754", "#202a42", "#141b2c"] : ["#a7b2bd", "#8a96a3", "#6d7884"];
      layers.forEach((col, li) => {
        g.fillStyle = col;
        let x = -40;
        const base = h * (0.62 + li * 0.1);
        g.beginPath();
        g.moveTo(-40, h);
        while (x < w + 40) {
          const bw = 90 + r() * 140;
          const bh = 60 + r() * 120 - li * 10;
          g.lineTo(x, base - bh * 0.4);
          g.lineTo(x + bw / 2, base - bh);
          g.lineTo(x + bw, base - bh * 0.4);
          if (r() < 0.6) {
            const cx = x + bw * (0.2 + r() * 0.5);
            g.lineTo(cx, base - bh * 0.4 - (cx - x) * 0.1);
          }
          x += bw;
        }
        g.lineTo(w + 40, h);
        g.closePath();
        g.fill();
        // Schornsteine
        for (let k = 0; k < 5; k++) g.fillRect(r() * w, base - 140 - r() * 40, 18, 60);
      });
      // ein einziges erleuchtetes Fenster gegenüber
      g.fillStyle = night ? "#ffb35c" : "#c9d2d8";
      g.fillRect(w * 0.36, h * 0.71, 26, 34);
      if (night) {
        const glowG = g.createRadialGradient(w * 0.36 + 13, h * 0.71 + 17, 4, w * 0.36 + 13, h * 0.71 + 17, 70);
        glowG.addColorStop(0, "rgba(255,180,92,0.45)");
        glowG.addColorStop(1, "rgba(255,180,92,0)");
        g.fillStyle = glowG;
        g.fillRect(w * 0.36 - 60, h * 0.71 - 60, 150, 150);
      }
      // Nebel
      const fog = g.createLinearGradient(0, h * 0.6, 0, h);
      fog.addColorStop(0, night ? "rgba(120,135,170,0)" : "rgba(255,255,255,0)");
      fog.addColorStop(1, night ? "rgba(120,135,170,0.45)" : "rgba(255,255,255,0.6)");
      g.fillStyle = fog;
      g.fillRect(0, h * 0.6, w, h * 0.4);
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
