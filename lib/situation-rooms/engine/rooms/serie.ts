import * as THREE from "three";
import { B, G, M, group, item, mat, glow } from "../kit";
import { shell, archWindow, door, mount, curtain, type Opening } from "../architecture";
import { clubChair, chesterSofa, coffeeTable, table, directorChair, barStool, ringChandelier, plantFig } from "../furniture";
import { wallScreen, wallBoard, filmCamera, grandPiano, barCounter, bottles, espresso, overheadCrane, stage, clapperboard, stripes, sheet, cup, laptop } from "../props";
import { brick, canvasTex, cork, documentTex, rng, textBlock, wrapLines, HAND, INK, ORANGE, SANS, SERIF } from "../textures";
import type { RoomBuilder } from "../ctx";

/**
 * D – Der nächste Netflix-Hit: Writers' Room in einer Industriehalle nach der Eventhallen-Vorlage
 * (Rundbogenfenster, Ringleuchter, orange Chesterfield-Sessel, Vorhang, Flügel, Bar, Hallenkran).
 */
export const buildSerie: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 18;
  const D = 12;
  const H = 7.2;
  const winX = [-7.5, -5.0, -2.6, 2.6, 5.0, 7.5];
  const openings: Opening[] = [
    ...winX.map((x) => ({ side: "n" as const, at: x, w: 1.6, y0: 1.2, y1: 5.6 })),
    { side: "s", at: -6.5, w: 1.6, y0: 0, y1: 2.6 },
  ];
  ctx.wall.map = brick(19, true);
  const sh = shell({ w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling: mat("#9c9690"), wallTile: 2 });
  ctx.root.add(sh.group);

  const black = mat("#221b17");
  const steel = mat("#4a4542");
  const ochre = mat("#c9a35a");
  const oak = mat("#b98a5e");
  const cream = mat("#efe7da");
  const lampM = { body: black, bulb: ctx.bulb, cord: black };

  for (const x of winX) mount(ctx.root, archWindow(1.6, 4.4, { frame: mat("#e9e4dc"), glass: ctx.glass, wall: ctx.wall, wallT: 0.3, cols: 4, rows: 6, sill: mat("#d9d2c8") }), { w: W, d: D }, "n", x, 1.2);
  mount(ctx.root, door(1.6, 2.6, { frame: black, leaf: mat("#4a403a"), handle: steel, double: true }), { w: W, d: D }, "s", -6.5, 0);

  // Dach: Fachwerkträger, Hallenkran
  for (let i = 0; i < 4; i++) {
    const tr = group();
    const z = -4.5 + i * 3;
    B(tr, W, 0.12, 0.14, steel, 0, H - 0.12, z);
    B(tr, W, 0.12, 0.14, steel, 0, H - 1.0, z);
    for (let x = -W / 2; x < W / 2 - 0.5; x += 1.2) {
      const d = M(G.cyl(0.025, 0.025, 1.25, 6), steel, [x + 0.6, H - 0.56, z], [0, 0, (x / 1.2) % 2 ? 0.75 : -0.75], tr);
      void d;
    }
    ctx.root.add(item(tr, { vocab: "beam", block: false, noBlob: true }));
  }
  const crane = item(overheadCrane(D - 0.4, { steel: ochre, hook: black }), { vocab: "crane", block: false, noBlob: true });
  crane.position.set(4.2, H - 1.1, 0);
  ctx.root.add(crane);

  // Bühne mit Leinwand und orangem Vorhang
  ctx.place(item(stage(6.0, 2.4, 0.45, { body: black, top: oak }), { vocab: "stage", block: true }), 0, -D / 2 + 1.2, 0);
  ctx.plan({ x0: -3, z0: -D / 2, x1: 3, z1: -D / 2 + 2.4, kind: "stage" });
  const screen = item(wallScreen(4.4, 2.48, filmTex(t), { bezel: black }), { vocab: "screen", block: false, noBlob: true });
  mount(ctx.root, screen, { w: W, d: D }, "n", 0, 1.55, 0.0);
  const orange = mat("#E2611E", { side: THREE.DoubleSide });
  for (const s of [-1, 1] as const) {
    const c = curtain(1.5, 5.6, orange, { folds: 9, amp: 0.07, tie: 0.4, side: s, key: `stage${s}` });
    mount(ctx.root, c, { w: W, d: D }, "n", s * 3.0, 0.45, 0.25);
  }
  const rod = group();
  M(G.cyl(0.03, 0.03, 7.0, 10), black, [0, 6.08, 0], [0, 0, Math.PI / 2], rod);
  mount(ctx.root, item(rod, { vocab: "curtain", block: false, noBlob: true }), { w: W, d: D }, "n", 0, 0, 0.25);
  const micStand = group();
  M(G.cyl(0.14, 0.16, 0.02, 20), black, [0, 0.01, 0], undefined, micStand);
  M(G.cyl(0.012, 0.012, 1.45, 8), black, [0, 0.74, 0], undefined, micStand);
  M(G.cyl(0.025, 0.02, 0.14, 12), black, [0, 1.5, 0.05], [0.6, 0, 0], micStand);
  const stageSpot = item(micStand, { vocab: "stage", block: false, noBlob: true });
  ctx.place(stageSpot, 0.6, -D / 2 + 1.9, 0, { y: 0.45 });
  ctx.spot("buehne", stageSpot, { eye: [0.4, 1.62, 0.2], look: [0, 2.4, -D / 2] });

  // Ringleuchter
  for (const [x, z, R, drop] of [
    [-4.5, -1.2, 1.7, 2.8],
    [-1.0, 2.0, 1.3, 3.2],
    [3.0, -2.2, 1.5, 3.0],
    [5.6, 2.4, 1.7, 2.7],
  ] as [number, number, number, number][]) {
    ctx.place(item(ringChandelier(R, drop, lampM), { vocab: "chandelier", block: false, noBlob: true }), x, z, 0.3, { y: H - 0.2 });
  }
  ctx.lampLight([-4.5, 4.0, -1.2]);
  ctx.lampLight([-1.0, 3.6, 2.0]);
  ctx.lampLight([3.0, 3.8, -2.2]);
  ctx.lampLight([6.6, 2.8, 3.8]);

  // Lounge: Chesterfield-Sessel um zwei runde Tische
  const lounge: [number, number, number][] = [
    [-4.6, 0.2, 0.5],
    [-2.6, -0.3, -0.35],
    [-5.3, 2.2, 1.5],
    [-1.6, 1.5, -1.4],
    [-3.2, 3.4, Math.PI - 0.2],
  ];
  const clubProto = item(clubChair({ fabric: ctx.accent, legs: black, buttons: mat("#8a3a12") }), { vocab: "armchair", movable: true, id: "sessel-0" });
  lounge.forEach(([x, z, r], i) => {
    const c = i === 0 ? clubProto : clubProto.clone();
    if (i > 0) c.userData.item = { ...c.userData.item, id: `sessel-${i}` };
    ctx.place(c, x, z, r, { bake: i === 0 });
  });
  ctx.place(item(chesterSofa(2.3, { fabric: ctx.accent, legs: black, buttons: mat("#8a3a12") }), { vocab: "sofa", movable: true, id: "chester" }), -7.4, 0.8, Math.PI / 2);
  ctx.place(item(coffeeTable(0.55, 0.42, { top: black, base: black, drum: true }), { vocab: "coffeeTable", movable: true, id: "lounge-tisch-1" }), -3.6, 1.2, 0);
  ctx.place(item(coffeeTable(0.4, 0.42, { top: black, base: black, drum: true }), { vocab: "coffeeTable", movable: true, id: "lounge-tisch-2" }), -5.9, 0.9, 0);
  const loungeCups = group();
  cup(loungeCups, 0, 0, 0, cream);
  cup(loungeCups, 0.2, 0, 0.12, cream);
  ctx.place(item(loungeCups, { vocab: "cup", block: false, noBlob: true }), -3.7, 1.15, 0, { y: 0.42 });

  // Writers' Table mit Regiestühlen
  ctx.place(item(table(4.4, 1.25, 0.76, { top: oak, legs: black, style: "trestle", thick: 0.06 }), { vocab: "table" }), 3.0, 0.6, 0);
  const seats: [number, number, number][] = [
    [1.6, 1.55, Math.PI],
    [3.0, 1.55, Math.PI + 0.1],
    [4.4, 1.55, Math.PI - 0.12],
    [1.6, -0.35, 0.08],
    [3.0, -0.35, -0.05],
    [4.4, -0.35, 0.1],
  ];
  const dirProto = item(directorChair({ wood: oak, canvas: mat("#2b2522") }), { vocab: "directorChair", movable: true, id: "regie-0" });
  seats.forEach(([x, z, r], i) => {
    const c = i === 0 ? dirProto : dirProto.clone();
    if (i > 0) c.userData.item = { ...c.userData.item, id: `regie-${i}` };
    ctx.place(c, x, z, r, { bake: i === 0 });
  });
  const ty = 0.76;
  const pilot = documentTex(t("PILOT – Zwischen den Zeilen", "PILOT – Between the Lines"), [t("Folge 1, Fassung 3", "Episode 1, draft 3"), "~", "~", "~"], { seed: 31, serif: true });
  const papers = group();
  for (let i = 0; i < 5; i++) sheet(papers, 0.21, 0.297, pilot, -1.6 + i * 0.75, i * 0.0005, (i % 2 ? 0.32 : -0.3), (i - 2) * 0.12);
  ctx.place(item(papers, { vocab: "script", block: false, noBlob: true }), 3.0, 0.6, 0, { y: ty });
  const card = group();
  B(card, 0.26, 0.004, 0.16, mat("#fbf8f2"), 0, 0, 0);
  M(G.plane(0.25, 0.15), mat("#ffffff", { map: loglineTex(t) }), [0, 0.0045, 0], [-Math.PI / 2, 0, 0], card, { noShadow: true });
  ctx.place(item(card, { vocab: "indexCard", block: false, noBlob: true }), 3.7, 0.66, 0.08, { y: ty });
  ctx.spot("logline", card, { eye: [3.72, 1.92, 1.62], look: [3.7, ty, 0.62] });
  ctx.place(item(laptop(null, { body: mat("#c9c4bc") }), { vocab: "laptop", block: false, noBlob: true }), 4.5, 0.95, Math.PI + 0.2, { y: ty });
  ctx.place(item(clapperboard({ body: black, stripes: stripes() }), { vocab: "clapperboard", block: false, noBlob: true }), 1.5, 0.35, 0.4, { y: ty });
  const tCups = group();
  cup(tCups, 0, 0, 0, cream);
  cup(tCups, 0.9, 0, 0.5, cream);
  ctx.place(item(tCups, { vocab: "cup", block: false, noBlob: true }), 2.2, 0.4, 0, { y: ty });

  // Storyboard-Wand (West) und Figurenwand (Ost)
  const beats = item(wallBoard(6.0, 2.3, storyboardTex(t), { frame: black }), { vocab: "storyboard", block: false, noBlob: true });
  mount(ctx.root, beats, { w: W, d: D }, "w", -1.6, 0.75, 0.0);
  ctx.spot("beats", beats, { eye: [-4.6, 1.75, -1.6], look: [-W / 2, 1.85, -1.6] });
  const fig = item(wallBoard(2.6, 1.6, characterTex(t), { frame: black }), { vocab: "pinboard", block: false, noBlob: true });
  mount(ctx.root, fig, { w: W, d: D }, "e", -2.2, 0.95, 0.0);
  ctx.spot("figur", fig, { eye: [6.1, 1.62, -2.2], look: [W / 2, 1.72, -2.2] });

  // Bar (Südost) und Flügel (Südwest)
  ctx.place(item(barCounter(3.6, { body: mat("#2b2522"), top: oak, rail: mat("#b08a4a") }), { vocab: "bar" }), 6.2, 4.6, Math.PI);
  const backShelf = group();
  B(backShelf, 3.6, 2.2, 0.35, black, 0, 0, 0);
  B(backShelf, 3.4, 1.6, 0.02, glow("#ffe2bd", { hdr: 1.3 }), 0, 0.5, 0.18);
  for (let i = 0; i < 3; i++) B(backShelf, 3.4, 0.03, 0.3, oak, 0, 0.5 + i * 0.55, 0.05);
  for (let i = 0; i < 3; i++) bottles(backShelf, -1.6, 1.6, 0.53 + i * 0.55, 0.08, 40 + i);
  ctx.place(item(backShelf, { vocab: "shelf", block: false }), 6.2, D / 2 - 0.2, Math.PI);
  ctx.place(item(espresso({ body: mat("#c9c4bc"), metal: steel }), { vocab: "coffeeMachine", block: false, noBlob: true }), 5.4, 4.62, Math.PI, { y: 1.1 });
  const stoolProto = item(barStool({ shell: cream, frame: black, h: 0.76 }), { vocab: "stool", movable: true, id: "hocker-0" });
  [5.0, 5.8, 6.6, 7.4].forEach((x, i) => {
    const s = i === 0 ? stoolProto : stoolProto.clone();
    if (i > 0) s.userData.item = { ...s.userData.item, id: `hocker-${i}` };
    ctx.place(s, x, 3.75, 0.2 * (i - 1.5), { bake: i === 0 });
  });
  ctx.place(item(grandPiano({ body: mat("#1C120C"), keys: mat("#fbf8f2"), black, legs: black }), { vocab: "piano", movable: true, id: "fluegel" }), -6.2, 4.0, 2.6);

  // Kamera vor der Bühne, Pflanzen, Schild
  ctx.place(item(filmCamera({ body: black, metal: steel, glass: mat("#5a6670") }), { vocab: "camera", movable: true, id: "filmkamera" }), -2.3, -1.9, Math.PI + 0.45);
  ctx.place(item(plantFig(2.4, { pot: cream, leaf: mat("#5f7a4f", { side: THREE.DoubleSide }), stem: mat("#6b4e3d"), seed: 14 }), { vocab: "plant", movable: true, id: "feige-1" }), -8.2, -5.0, 0);
  ctx.place(item(plantFig(2.2, { pot: cream, leaf: mat("#5f7a4f", { side: THREE.DoubleSide }), stem: mat("#6b4e3d"), seed: 15 }), { vocab: "plant", movable: true, id: "feige-2" }), 8.2, -5.0, 0);
  const sign = group();
  B(sign, 1.6, 0.5, 0.02, black, 0, 0, 0.01);
  M(G.plane(1.56, 0.46), ctx.signSlot(1.56 / 0.46), [0, 0.25, 0.021], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), { w: W, d: D }, "s", 2.2, 2.2, 0.0);
  const poster = item(wallBoard(1.2, 1.7, posterTex(t), { frame: black }), { vocab: "painting", block: false, noBlob: true });
  mount(ctx.root, poster, { w: W, d: D }, "e", 2.6, 1.0, 0.0);

  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 0.6, z: 5.1, yaw: 0.06, pitch: 0.06 },
    sunAz: -Math.PI / 2,
    defaults: { wall: "#dcd6ce", floor: "beton", accent: "#E2611E" },
    exposure: 1.05,
  };
};

function filmTex(t: (de: string, en: string) => string) {
  return canvasTex(
    1920,
    1080,
    (g, w, h) => {
      const r = rng(5);
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "#1a1d2b");
      gr.addColorStop(1, "#3a2a2a");
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#0e0c10";
      let x = 0;
      while (x < w) {
        const bw = 60 + r() * 160;
        const bh = 200 + r() * 520;
        g.fillRect(x, h - bh, bw, bh);
        g.fillStyle = "rgba(255,200,140,0.75)";
        for (let k = 0; k < 18; k++) if (r() < 0.5) g.fillRect(x + 10 + r() * (bw - 24), h - bh + 20 + r() * (bh - 40), 8, 12);
        g.fillStyle = "#0e0c10";
        x += bw + 6;
      }
      g.fillStyle = "rgba(242,106,33,0.9)";
      g.fillRect(w * 0.58, h * 0.32, 260, 340);
      g.fillStyle = "#0e0c10";
      g.beginPath();
      g.arc(w * 0.58 + 130, h * 0.32 + 150, 50, 0, Math.PI * 2);
      g.fill();
      g.fillRect(w * 0.58 + 80, h * 0.32 + 200, 100, 140);
      g.font = `700 96px ${SERIF}`;
      g.fillStyle = "#F6EFE4";
      g.fillText(t("ZWISCHEN DEN ZEILEN", "BETWEEN THE LINES"), 110, 200);
      g.font = `600 40px ${SANS}`;
      g.fillStyle = "rgba(246,239,228,0.7)";
      g.fillText(t("Pilot · Folge 1", "Pilot · Episode 1"), 114, 270);
    },
    { wrap: false },
  );
}

function loglineTex(t: (de: string, en: string) => string) {
  return canvasTex(
    1024,
    620,
    (g, w) => {
      g.fillStyle = "#fbf8f2";
      g.fillRect(0, 0, w, 620);
      g.strokeStyle = "rgba(198,82,32,0.5)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 110);
      g.lineTo(w, 110);
      g.stroke();
      g.strokeStyle = "rgba(60,80,120,0.18)";
      for (let y = 170; y < 620; y += 62) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      g.font = `700 54px ${SANS}`;
      g.fillStyle = ORANGE;
      g.fillText("LOGLINE", 50, 84);
      g.font = `500 46px ${HAND}`;
      g.fillStyle = INK;
      const ls = wrapLines(g, t("Eine Dolmetscherin hört beim Gipfeltreffen ein Gespräch, das sie nie hätte verstehen dürfen – und muss entscheiden, wem sie es übersetzt.", "An interpreter at a summit overhears a conversation she was never meant to understand – and must decide whom to translate it for."), w - 100);
      ls.forEach((l, i) => g.fillText(l, 50, 160 + i * 62));
    },
    { wrap: false },
  );
}

function storyboardTex(t: (de: string, en: string) => string) {
  return canvasTex(
    2400,
    920,
    (g, w, h) => {
      const r = rng(17);
      g.fillStyle = "#efe9df";
      g.fillRect(0, 0, w, h);
      const acts = [t("AKT I", "ACT I"), t("AKT II", "ACT II"), t("AKT III", "ACT III")];
      const cardW = 260;
      const cardH = 190;
      for (let row = 0; row < 3; row++) {
        const y = 60 + row * 285;
        g.font = `800 52px ${SANS}`;
        g.fillStyle = ORANGE;
        g.fillText(acts[row], 40, y + 110);
        const n = row === 1 ? 7 : 5;
        const pts: [number, number][] = [];
        for (let i = 0; i < n; i++) {
          const x = 260 + i * (cardW + 20) + (r() - 0.5) * 12;
          const yy = y + (r() - 0.5) * 16;
          pts.push([x + cardW / 2, yy + 14]);
          g.save();
          g.translate(x + cardW / 2, yy + cardH / 2);
          g.rotate((r() - 0.5) * 0.06);
          g.fillStyle = "rgba(40,25,15,0.14)";
          g.fillRect(-cardW / 2 + 5, -cardH / 2 + 7, cardW, cardH);
          g.fillStyle = "#fdfbf7";
          g.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
          g.strokeStyle = "rgba(28,18,12,0.7)";
          g.lineWidth = 3;
          g.strokeRect(-cardW / 2 + 16, -cardH / 2 + 16, cardW - 32, cardH * 0.48);
          g.beginPath();
          g.arc(-cardW / 2 + 16 + (cardW - 32) * (0.25 + r() * 0.5), -cardH / 2 + 16 + cardH * 0.24, 18 + r() * 14, 0, Math.PI * 2);
          g.stroke();
          g.font = `500 28px ${HAND}`;
          g.fillStyle = INK;
          g.fillText(`${row + 1}.${i + 1}`, -cardW / 2 + 16, cardH / 2 - 52);
          g.fillStyle = "rgba(28,18,12,0.5)";
          g.fillRect(-cardW / 2 + 70, cardH / 2 - 62, (cardW - 100) * (0.5 + r() * 0.5), 4);
          g.fillRect(-cardW / 2 + 16, cardH / 2 - 30, (cardW - 40) * (0.4 + r() * 0.6), 4);
          g.restore();
          g.fillStyle = "#c0392b";
          g.beginPath();
          g.arc(x + cardW / 2, yy + 14, 9, 0, Math.PI * 2);
          g.fill();
        }
        g.strokeStyle = "rgba(192,57,43,0.7)";
        g.lineWidth = 3;
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.quadraticCurveTo(x - 140, y + 26, x, y) : g.moveTo(x, y)));
        g.stroke();
      }
      // Umschlag Plot-Twist
      g.save();
      g.translate(w - 180, h - 210);
      g.rotate(0.08);
      g.fillStyle = "#d9b58a";
      g.fillRect(-120, -80, 240, 160);
      g.strokeStyle = "rgba(90,60,30,0.6)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-120, -80);
      g.lineTo(0, 10);
      g.lineTo(120, -80);
      g.stroke();
      g.fillStyle = "#c0392b";
      g.beginPath();
      g.arc(0, 10, 22, 0, Math.PI * 2);
      g.fill();
      g.font = `800 30px ${SANS}`;
      g.fillStyle = INK;
      g.textAlign = "center";
      g.fillText("PLOT-TWIST", 0, 64);
      g.restore();
    },
    { wrap: false },
  );
}

function characterTex(t: (de: string, en: string) => string) {
  const base = cork(12).image as HTMLCanvasElement;
  return canvasTex(
    1600,
    985,
    (g, w, h) => {
      g.drawImage(base, 0, 0, w, h);
      // Porträt-Skizze
      g.save();
      g.translate(260, 360);
      g.rotate(-0.04);
      g.fillStyle = "#fdfbf7";
      g.fillRect(-190, -250, 380, 500);
      g.strokeStyle = INK;
      g.lineWidth = 5;
      g.beginPath();
      g.ellipse(0, -40, 95, 120, 0, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(-95, -60);
      g.quadraticCurveTo(-120, -190, 0, -175);
      g.quadraticCurveTo(130, -185, 100, -30);
      g.stroke();
      g.beginPath();
      g.moveTo(-150, 230);
      g.quadraticCurveTo(-120, 100, 0, 90);
      g.quadraticCurveTo(120, 100, 150, 230);
      g.stroke();
      g.font = `700 40px ${HAND}`;
      g.fillStyle = ORANGE;
      g.fillText("MARA, 34", -150, 215);
      g.restore();
      const col = (x: number, title: string, lines: string[], hot: boolean) => {
        g.fillStyle = hot ? "#F6A160" : "#fdfbf7";
        g.fillRect(x, 120, 520, 620);
        g.font = `800 50px ${SANS}`;
        g.fillStyle = INK;
        g.fillText(title, x + 30, 190);
        let y = 270;
        for (const l of lines) y = textBlock(g, l, x + 30, y, 460, 52, `500 40px ${HAND}`, INK) + 20;
      };
      col(510, t("WILL", "WANTS"), [t("Die Wahrheit veröffentlichen.", "To publish the truth."), t("Ihren Job behalten.", "To keep her job.")], false);
      col(1060, t("BRAUCHT", "NEEDS"), [t("Jemandem vertrauen.", "To trust someone."), t("Sich selbst verzeihen.", "To forgive herself.")], true);
      g.strokeStyle = "rgba(192,57,43,0.8)";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(1030, 430);
      g.lineTo(1060, 430);
      g.stroke();
      void h;
    },
    { wrap: false },
  );
}

function posterTex(t: (de: string, en: string) => string) {
  return canvasTex(
    1024,
    1450,
    (g, w, h) => {
      g.fillStyle = "#1C120C";
      g.fillRect(0, 0, w, h);
      g.fillStyle = ORANGE;
      g.beginPath();
      g.arc(w / 2, h * 0.42, w * 0.3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#1C120C";
      g.fillRect(w * 0.47, h * 0.3, w * 0.06, h * 0.3);
      g.font = `700 92px ${SERIF}`;
      g.fillStyle = "#F6EFE4";
      g.textAlign = "center";
      g.fillText(t("ZWISCHEN", "BETWEEN"), w / 2, h * 0.8);
      g.fillText(t("DEN ZEILEN", "THE LINES"), w / 2, h * 0.88);
    },
    { wrap: false },
  );
}
