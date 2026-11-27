import * as THREE from "three";
import { B, C, G, M, group, item, mat, glow, rod } from "../kit";
import { shell, archWindow, door, mount, curtain, type Opening } from "../architecture";
import { sofa, coffeeTable, desk, officeChair, shelving, plantFig, plantSmall, books, vase, downlight } from "../furniture";
import { cameraTripod, ringLight, softbox, micArm, headphones, neonPlay, monitor, laptop, wallScreen, picture, speakerBox, acousticPanel, bookOpen, cup } from "../props";
import { brick, canvasTex, concrete, textBlock, rng, SANS, HAND, INK, ORANGE } from "../textures";
import { handTex } from "./common";
import type { RoomBuilder } from "../ctx";

/**
 * C – Der perfekte YouTube-Kanal: Studio in einer Backsteinhalle (Rundbogenfenster wie in der
 * Eventhallen-Vorlage). Set mit Regalwand und Leuchtschild, Kamera, Ringlicht, Schnittplatz,
 * Thumbnail-Wand, Statistik-Bildschirm.
 */
export const buildKanal: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 12;
  const D = 10;
  const H = 4.6;
  const openings: Opening[] = [
    { side: "w", at: -2.2, w: 1.7, y0: 0.7, y1: 4.0 },
    { side: "w", at: 1.6, w: 1.7, y0: 0.7, y1: 4.0 },
    { side: "s", at: 4.4, w: 1.1, y0: 0, y1: 2.3 },
  ];
  ctx.wall.map = brick(11, false);
  const sh = shell({ w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling: mat("#ffffff", { map: concrete(14, 214) }), wallTile: 2 });
  ctx.root.add(sh.group);

  const black = mat("#221b17");
  const steel = mat("#3a3532");
  const oak = mat("#c99a68");
  const cream = mat("#efe7da");
  const lampM = { body: steel, bulb: ctx.bulb, cord: steel };

  for (const z of [-2.2, 1.6]) {
    mount(ctx.root, archWindow(1.7, 3.3, { frame: black, glass: ctx.glass, wall: ctx.wall, wallT: 0.3, cols: 3, rows: 4 }), { w: W, d: D }, "w", z, 0.7);
    for (const s of [-1, 1] as const) {
      const c = curtain(0.75, 4.1, mat("#3a3330", { side: THREE.DoubleSide }), { folds: 6, amp: 0.05, tie: 0.42, side: s, key: `studio${s}` });
      mount(ctx.root, c, { w: W, d: D }, "w", z + s * 1.05, 0.25, 0.14);
    }
  }
  mount(ctx.root, door(1.1, 2.3, { frame: black, leaf: mat("#4a403a"), handle: steel }), { w: W, d: D }, "s", 4.4, 0);

  // Decke: Lüftungsrohre und Lichtgitter
  const ducts = group();
  for (const z of [-2.8, 2.2]) M(G.cyl(0.22, 0.22, W, 24), mat("#cfc8bf"), [0, H - 0.4, z], [0, 0, Math.PI / 2], ducts);
  for (let i = -2; i <= 2; i++) M(G.cyl(0.24, 0.24, 0.06, 24), mat("#b9b2a8"), [i * 2.4, H - 0.4, -2.8], [0, 0, Math.PI / 2], ducts);
  ctx.root.add(item(ducts, { vocab: "ceiling", block: false, noBlob: true }));
  const grid = group();
  for (const x of [-3, 3]) B(grid, 0.06, 0.06, 6, steel, x, H - 0.85, -0.5);
  for (const z of [-3, 0, 2]) B(grid, 6.06, 0.06, 0.06, steel, 0, H - 0.85, z);
  for (const [x, z] of [
    [-3, -3],
    [3, -3],
    [-3, 2],
    [3, 2],
  ] as [number, number][])
    B(grid, 0.02, 0.85, 0.02, steel, x, H - 0.85, z);
  for (const [x, z] of [
    [-1.6, -3],
    [0, -3],
    [1.6, -3],
    [-3, -1.5],
    [3, -1.5],
  ] as [number, number][]) {
    const spot = group(grid, [x, H - 0.85, z]);
    M(G.cyl(0.07, 0.1, 0.22, 16), black, [0, -0.2, 0.05], [0.7, 0, 0], spot);
    M(G.circle(0.08, 16), ctx.bulb, [0, -0.28, 0.13], [0.7 + Math.PI / 2, 0, 0], spot, { soft: true, noPick: true });
  }
  ctx.root.add(item(grid, { vocab: "ceiling", block: false, noBlob: true }));
  for (const [x, z] of [
    [-4, 3.5],
    [0, 3.5],
    [4, 0.5],
  ] as [number, number][])
    downlight(ctx.root, x, H, z, lampM, 0.06);

  // Set: Rückwand mit Regal, Leuchtschild, Moderationstisch
  const set = group();
  B(set, 5.2, 3.0, 0.14, mat("#2b2522"), 0, 0, 0);
  for (let i = 0; i < 3; i++) B(set, 1.5, 0.035, 0.32, oak, -1.5, 0.75 + i * 0.68, 0.23);
  for (let i = 0; i < 3; i++) books(set, -2.25, -0.75, 0.785 + i * 0.68, 0.3, 0.6, 80 + i, (x) => {
    vase(set, x + 0.05, 0.785 + i * 0.68, 0.22, cream, 1.0);
    return 0.12;
  });
  const neon = item(neonPlay({ tube: glow("#F26A21", { hdr: 2.6 }), back: mat("#2b2522") }), { vocab: "neonSign", block: false, noBlob: true });
  neon.position.set(1.3, 1.85, 0.07);
  neon.userData.keep = true;
  set.add(neon);
  ctx.place(set, 0, -D / 2 + 1.1, 0, { meta: { vocab: "wall", noBlob: true } });
  ctx.place(item(desk(1.8, 0.8, { top: oak, legs: black }), { vocab: "desk" }), 0, -3.2, 0);
  ctx.place(item(officeChair({ seat: ctx.accent, frame: black }), { vocab: "officeChair", movable: true, id: "moderation" }), 0, -3.85, 0);
  const mic = item(micArm({ metal: black, body: black }), { vocab: "microphone", block: false, noBlob: true });
  ctx.place(mic, -0.75, -3.45, Math.PI - 0.5, { y: 0.755 });
  ctx.place(item(monitor(0.55, 0.32, slide60(t), { body: black }), { vocab: "monitor", block: false, noBlob: true }), 0.55, -3.45, Math.PI + 0.25, { y: 0.755 });
  const notebook = item(
    bookOpen({
      cover: mat("#F26A21"),
      pages: mat("#fbf8f2"),
      tex: handTex([t("# Kanal", "# Channel"), t("Nische:", "Niche:"), "~", t("Zielgruppe:", "Audience:"), "~", t("Versprechen:", "Promise:"), "~", t("Name: ?", "Name: ?")], { w: 1400, h: 900, seed: 15 }),
    }),
    { vocab: "notebook", block: false, noBlob: true },
  );
  ctx.place(notebook, -0.15, -2.95, Math.PI + 0.12, { y: 0.755 });
  ctx.spot("konzept", notebook, { eye: [0.35, 1.45, -1.75], look: [-0.15, 0.78, -2.95] });
  ctx.place(item(plantFig(1.9, { pot: cream, leaf: mat("#5f7a4f", { side: THREE.DoubleSide }), stem: mat("#6b4e3d"), seed: 11 }), { vocab: "plant", movable: true, id: "set-pflanze" }), 2.3, -3.6, 0);
  const cups = group();
  cup(cups, 0, 0, 0, cream);
  ctx.place(item(cups, { vocab: "cup", block: false, noBlob: true }), 0.75, -2.95, 0, { y: 0.755 });

  // Kamera, Ringlicht, Softboxen, Prompter
  const cam = item(cameraTripod({ body: black, metal: steel, glass: mat("#5a6670") }), { vocab: "camera" });
  ctx.place(cam, 0.35, 0.4, Math.PI);
  ctx.spot("kamera", cam, { eye: [1.55, 1.62, 1.95], look: [0.35, 1.3, 0.4] });
  ctx.place(item(ringLight({ metal: black, bulb: ctx.bulb }), { vocab: "ringLight", movable: true, id: "ringlicht" }), -0.75, 0.1, Math.PI);
  ctx.place(item(softbox({ metal: black, body: mat("#2b2522", { side: THREE.DoubleSide }), bulb: glow("#ffffff", { hdr: 1.6 }) }), { vocab: "softbox", movable: true, id: "softbox-1" }), -2.6, -0.8, Math.PI - 0.6);
  ctx.place(item(softbox({ metal: black, body: mat("#2b2522", { side: THREE.DoubleSide }), bulb: glow("#ffffff", { hdr: 1.6 }) }), { vocab: "softbox", movable: true, id: "softbox-2" }), 2.7, -0.9, Math.PI + 0.6);
  const prompter = group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    rod(prompter, [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], [0, 0.62, 0], 0.012, black);
  }
  C(prompter, 0.015, 0.015, 0.6, black, 0, 0.6, 0, 8);
  const scr = monitor(0.62, 0.38, scriptTex(t), { body: black });
  scr.position.set(0, 1.18, 0);
  scr.rotation.x = -0.12;
  prompter.add(scr);
  ctx.place(item(prompter, { vocab: "script" }), 1.25, -1.0, Math.PI - 0.35);
  ctx.spot("skript", prompter, { eye: [0.75, 1.55, -2.55], look: [1.25, 1.45, -1.0] });

  // Schnittplatz und Thumbnail-Wand (Ost)
  ctx.place(item(desk(2.2, 0.85, { top: mat("#efe7da"), legs: black, drawers: mat("#e2dbd0") }), { vocab: "desk" }), W / 2 - 0.55, 2.6, -Math.PI / 2);
  ctx.place(item(monitor(0.62, 0.36, timelineTex(), { body: black }), { vocab: "monitor", block: false, noBlob: true }), W / 2 - 0.35, 2.2, -Math.PI / 2 + 0.1, { y: 0.755 });
  ctx.place(item(monitor(0.62, 0.36, thumbTex(1, t), { body: black }), { vocab: "monitor", block: false, noBlob: true }), W / 2 - 0.35, 2.95, -Math.PI / 2 - 0.1, { y: 0.755 });
  ctx.place(item(officeChair({ seat: ctx.accent, frame: black }), { vocab: "officeChair", movable: true, id: "schnitt" }), W / 2 - 1.3, 2.6, Math.PI / 2 + 0.2);
  ctx.place(item(headphones({ body: black }), { vocab: "headphones", block: false, noBlob: true }), W / 2 - 0.5, 3.45, 0.4, { y: 0.755 });
  for (const z of [1.7, 3.5]) ctx.place(item(speakerBox({ body: black, cone: mat("#5a5450") }), { vocab: "speaker", block: false, noBlob: true }), W / 2 - 0.3, z, -Math.PI / 2, { y: 0.755 });
  ctx.place(item(laptop(null, { body: mat("#c9c4bc") }), { vocab: "laptop", block: false, noBlob: true }), W / 2 - 0.75, 3.2, -Math.PI / 2 - 0.2, { y: 0.755 });

  const thumbs = group();
  ["A", "B", "C"].forEach((_, i) => {
    const p = picture(0.96, 0.54, { frame: black, art: mat("#ffffff", { map: thumbTex(i, t) }) });
    p.position.set((i - 1) * 1.15, 0, 0);
    thumbs.add(p);
  });
  item(thumbs, { vocab: "thumbnail", block: false, noBlob: true });
  mount(ctx.root, thumbs, { w: W, d: D }, "e", 0.2, 1.75, 0.0);
  ctx.spot("thumbnails", thumbs, { eye: [3.55, 1.62, 0.2], look: [W / 2, 1.72, 0.2] });
  const stats = item(wallScreen(1.9, 1.07, statsTex(t), { bezel: black }), { vocab: "screen", block: false, noBlob: true });
  mount(ctx.root, stats, { w: W, d: D }, "e", -2.8, 1.2, 0.0);
  for (let i = 0; i < 3; i++) {
    const ap = item(acousticPanel(0.6, 1.2, mat("#cdbfae")), { vocab: "wall", block: false, noBlob: true });
    mount(ctx.root, ap, { w: W, d: D }, "s", -1.2 + i * 0.75, 1.0, 0.0);
  }

  // Lounge (Südwest) für Interviewformate
  ctx.place(item(sofa(2.3, { fabric: ctx.accent, legs: oak, pillows: [mat("#efe7da")] }), { vocab: "sofa", movable: true, id: "sofa" }), -4.2, 3.9, Math.PI);
  ctx.place(item(coffeeTable(0.45, 0.4, { top: oak, base: black }), { vocab: "coffeeTable", movable: true, id: "couchtisch" }), -4.2, 2.8, 0);
  ctx.place(item(plantSmall({ pot: cream, leaf: mat("#5f7a4f", { side: THREE.DoubleSide }), seed: 8, s: 1.4 }), { vocab: "plant", block: false, noBlob: true }), -4.1, 2.8, 0, { y: 0.4 });
  ctx.place(item(shelving(1.6, 2.2, 0.4, { frame: black, rows: 5, seed: 91, decor: cream }), { vocab: "shelf" }), -W / 2 + 0.25, 4.0, Math.PI / 2);
  const sign = group();
  B(sign, 1.3, 0.42, 0.02, black, 0, 0, 0.01);
  M(G.plane(1.26, 0.38), ctx.signSlot(1.26 / 0.38), [0, 0.21, 0.021], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), { w: W, d: D }, "n", -4.1, 2.75, 0.0);
  const poster = picture(1.0, 1.3, { frame: black, art: ctx.artSlot(1 / 1.3, 0) });
  mount(ctx.root, item(poster, { vocab: "painting", block: false, noBlob: true }), { w: W, d: D }, "n", 4.2, 1.9, 0.0);

  ctx.lampLight([0, 3.2, -2.6]);
  ctx.lampLight([W / 2 - 1, 2.6, 2.6]);
  ctx.lampLight([-4.2, 2.6, 3.0]);
  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 1.6, z: 4.15, yaw: 0.22, pitch: -0.06 },
    sunAz: Math.PI,
    defaults: { wall: "#ffffff", floor: "beton", accent: "#F26A21" },
  };
};

function slide60(t: (de: string, en: string) => string) {
  return canvasTex(
    1280,
    740,
    (g, w, h) => {
      g.fillStyle = "#1C120C";
      g.fillRect(0, 0, w, h);
      g.fillStyle = ORANGE;
      g.font = `800 150px ${SANS}`;
      g.fillText("0:60", 80, 260);
      g.fillStyle = "#F6EFE4";
      textBlock(g, t("Aufnahme bereit", "Ready to record"), 80, 380, w - 160, 70, `600 60px ${SANS}`, "#F6EFE4");
      g.fillStyle = "#e0402a";
      g.beginPath();
      g.arc(w - 120, 120, 34, 0, Math.PI * 2);
      g.fill();
      void h;
    },
    { wrap: false },
  );
}

function scriptTex(t: (de: string, en: string) => string) {
  return canvasTex(
    1280,
    780,
    (g, w) => {
      g.fillStyle = "#120c09";
      g.fillRect(0, 0, w, 780);
      g.fillStyle = "rgba(242,106,33,0.18)";
      g.fillRect(0, 70, w, 150);
      textBlock(g, t("HOOK (0–5 s): Dieser Taco kostet einen Euro – und schlägt jedes Restaurant.", "HOOK (0–5 s): This taco costs one euro – and beats every restaurant."), 70, 140, w - 140, 74, `700 58px ${SANS}`, "#F6EFE4");
      textBlock(g, t("Teil 1 – Wo wir sind. Teil 2 – Wie er gemacht wird. Teil 3 – Der erste Biss.", "Part 1 – Where we are. Part 2 – How it’s made. Part 3 – The first bite."), 70, 420, w - 140, 66, `500 50px ${SANS}`, "rgba(246,239,228,0.7)");
    },
    { wrap: false },
  );
}

function timelineTex() {
  return canvasTex(
    1280,
    740,
    (g, w, h) => {
      const r = rng(3);
      g.fillStyle = "#1b1613";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#2c2520";
      g.fillRect(40, 40, w * 0.55, h * 0.48);
      g.fillStyle = "#F6A160";
      g.beginPath();
      g.arc(40 + w * 0.275, 40 + h * 0.24, 80, 0, Math.PI * 2);
      g.fill();
      const cols = ["#F26A21", "#C65220", "#8f6a4a", "#d9b58a", "#5a7a8a"];
      for (let row = 0; row < 4; row++) {
        let x = 40;
        while (x < w - 60) {
          const len = 60 + r() * 220;
          g.fillStyle = cols[(row + Math.floor(r() * 3)) % cols.length];
          g.fillRect(x, h * 0.6 + row * 62, Math.min(len, w - 40 - x), 46);
          x += len + 6;
        }
      }
      g.fillStyle = "#ffffff";
      g.fillRect(w * 0.42, h * 0.56, 4, h * 0.42);
    },
    { wrap: false },
  );
}

function thumbTex(i: number, t: (de: string, en: string) => string) {
  const lines = [
    [t("1 € TACO", "€1 TACO"), t("vs. Restaurant", "vs. restaurant")],
    [t("3 UHR NACHTS", "3 AM"), t("in Mexiko-Stadt", "in Mexico City")],
    [t("60 SEKUNDEN", "60 SECONDS"), t("Tacos al Pastor", "Tacos al pastor")],
  ][i];
  const bgs = ["#F26A21", "#1C120C", "#F6EFE4"];
  return canvasTex(
    1280,
    720,
    (g, w, h) => {
      g.fillStyle = bgs[i];
      g.fillRect(0, 0, w, h);
      // Teller und Gesicht als Skizze
      g.fillStyle = i === 1 ? "#3a2c24" : "#ffffff";
      g.beginPath();
      g.ellipse(w * 0.74, h * 0.62, 260, 150, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = i === 2 ? "#F26A21" : "#F6A160";
      g.beginPath();
      g.ellipse(w * 0.74, h * 0.58, 200, 90, -0.1, 0, Math.PI * 2);
      g.fill();
      if (i === 0) {
        g.fillStyle = "#1C120C";
        g.beginPath();
        g.arc(w * 0.2, h * 0.68, 120, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(w * 0.17, h * 0.64, 16, 0, Math.PI * 2);
        g.arc(w * 0.24, h * 0.64, 16, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.ellipse(w * 0.205, h * 0.75, 30, 40, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.font = `900 120px ${SANS}`;
      g.lineWidth = 14;
      g.strokeStyle = i === 2 ? "#ffffff" : INK;
      g.fillStyle = i === 2 ? INK : "#ffffff";
      g.strokeText(lines[0], 60, 160);
      g.fillText(lines[0], 60, 160);
      g.font = `700 64px ${SANS}`;
      g.fillStyle = i === 1 ? "#F6A160" : INK;
      g.fillText(lines[1], 64, 250);
      g.font = `800 72px ${HAND}`;
      g.fillStyle = i === 0 ? "#ffffff" : ORANGE;
      g.fillText(["A", "B", "C"][i], w - 110, 110);
    },
    { wrap: false },
  );
}

function statsTex(t: (de: string, en: string) => string) {
  return canvasTex(
    1600,
    900,
    (g, w, h) => {
      g.fillStyle = "#FBF7F1";
      g.fillRect(0, 0, w, h);
      g.font = `700 44px ${SANS}`;
      g.fillStyle = INK;
      g.fillText(t("Kanal-Statistik · 28 Tage", "Channel stats · 28 days"), 80, 110);
      const cards = [
        [t("Abonnenten", "Subscribers"), "1.204"],
        [t("Wiedergabezeit", "Watch time"), "312 h"],
        [t("Klickrate", "Click rate"), "7,8 %"],
      ];
      cards.forEach(([k, v], i) => {
        const x = 80 + i * 480;
        g.fillStyle = "rgba(28,18,12,0.55)";
        g.font = `600 30px ${SANS}`;
        g.fillText(k, x, 190);
        g.fillStyle = i === 2 ? ORANGE : INK;
        g.font = `800 76px ${SANS}`;
        g.fillText(v, x, 270);
      });
      g.strokeStyle = "rgba(28,18,12,0.12)";
      g.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.moveTo(80, 360 + k * 110);
        g.lineTo(w - 80, 360 + k * 110);
        g.stroke();
      }
      g.strokeStyle = ORANGE;
      g.lineWidth = 8;
      g.beginPath();
      for (let k = 0; k <= 28; k++) {
        const x = 80 + (k / 28) * (w - 160);
        const y = 800 - Math.pow(k / 28, 1.8) * 400 - Math.sin(k * 1.3) * 18;
        if (k === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      void h;
    },
    { wrap: false },
  );
}
