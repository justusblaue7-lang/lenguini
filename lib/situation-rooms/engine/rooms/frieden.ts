import * as THREE from "three";
import { B, G, M, group, item, mat, glow } from "../kit";
import { shell, trims, gridWindow, door, mount, curtain, panelFrame, pilaster, coffers, rosette, onWall, type Opening, type Side } from "../architecture";
import { giltChair, clothTable, clubChair, chesterSofa, crystalChandelier, coffeeTable, table, plantFig } from "../furniture";
import { fireplace, picture, candelabra, globe, globeTexture, doveStatue, tableFlag, consoleTable, sheet, pen, hourglass } from "../props";
import { canvasTex, documentTex, marble, ornamentCarpet, rng, HAND, INK, ORANGE, SERIF, SANS } from "../textures";
import { lakeGarden, OUTSIDE_DEF } from "./outside";
import type { RoomBuilder, RoomCtx } from "../ctx";

/**
 * B – Politische Verhandlung: Salon nach der Lithografie-Vorlage (Boiserie mit Goldprofilen,
 * Kassettendecke mit Rosetten, Kristallleuchter, Kamin mit Spiegel, Samtvorhänge, Ornamentteppich).
 * Runder Tisch statt Kopfende; Kartentisch mit dem Tal von Aue; Sanduhr am Kamin für die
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
  const lampM = { body: gold, bulb: ctx.bulb, cord: goldDark, crystal: mat("#eef3f5", { transparent: true, opacity: 0.75 }) };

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
  ctx.place(item(crystalChandelier(0.85, 2.3, lampM), { vocab: "chandelier", block: false, noBlob: true }), 0, 0.2, 0, { y: H - 0.24 });
  ctx.place(item(crystalChandelier(0.6, 2.0, lampM), { vocab: "chandelier", block: false, noBlob: true }), -4.5, 0.2, 0.4, { y: H - 0.24 });
  ctx.lampLight([0, 3.5, 0.2]);
  ctx.lampLight([-4.5, 3.8, 0.2]);

  // Teppich
  const carpet = group();
  M(G.plane(9, 6), mat("#ffffff", { map: ornamentCarpet() }), [0, 0.005, 0], [-Math.PI / 2, 0, 0], carpet, { noShadow: true });
  ctx.place(item(carpet, { vocab: "rug", block: false, noBlob: true }), 0, 0.2, 0);

  // Runder Tisch mit Vertrag, Fahnen, Stühlen
  const tx = 0;
  const tz = 0.2;
  ctx.place(item(clothTable(0.9, { cloth: mat("#fbf8f2") }), { vocab: "roundTable" }), tx, tz, 0);
  const chairProto = item(giltChair({ gold, fabric: ctx.accent }), { vocab: "chair", movable: true, id: "stuhl-0" });
  [0, 1, 2, 3, 4].forEach((i) => {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const c = i === 0 ? chairProto : chairProto.clone();
    if (i > 0) c.userData.item = { ...c.userData.item, id: `stuhl-${i}` };
    ctx.place(c, tx + Math.cos(a) * 1.35, tz + Math.sin(a) * 1.35, -a - Math.PI / 2, { bake: i === 0 });
  });
  const ty = 0.762;
  const treaty = documentTex(
    t("Vertrag von Aue", "Treaty of Aue"),
    [
      t("Präambel – Im Willen, den Fluss als gemeinsames Erbe zu bewahren …", "Preamble – Determined to preserve the river as a shared heritage …"),
      t("Artikel 1 – Wasserrechte", "Article 1 – Water rights"),
      t("Artikel 2 – Strom aus dem Staudamm", "Article 2 – Power from the dam"),
      t("Artikel 3 –", "Article 3 –"),
      "~",
      t("Oberau ________    Unterau ________", "Highford ________    Lowford ________"),
    ],
    { seed: 61, serif: true, accent: "#b8862f" },
  );
  const docs = group();
  sheet(docs, 0.23, 0.32, treaty, 0, 0, 0, 0.08);
  sheet(docs, 0.21, 0.297, documentTex(t("Anlage A – Pegelstände", "Annex A – Water levels"), ["~", "~"], { seed: 62, serif: true }), 0.3, 0.0006, -0.1, -0.35);
  const p = pen({ body: mat("#1C120C"), cap: gold });
  p.position.set(0.16, 0.003, 0.12);
  p.rotation.y = 0.7;
  docs.add(p);
  ctx.place(item(docs, { vocab: "treaty", block: false, noBlob: true }), tx - 0.05, tz + 0.12, 0, { y: ty });
  ctx.spot("vertrag", docs, { eye: [tx + 0.45, 1.5, tz + 1.55], look: [tx - 0.05, ty, tz + 0.12] });
  const flagUp = tableFlag(flagTex(0), { pole: gold });
  const flagDown = tableFlag(flagTex(1), { pole: gold });
  ctx.place(item(flagUp, { vocab: "flag", block: false, noBlob: true }), tx - 0.45, tz - 0.45, 0.6, { y: ty });
  ctx.place(item(flagDown, { vocab: "flag", block: false, noBlob: true }), tx + 0.45, tz - 0.45, 2.5, { y: ty });

  // Kamin mit Spiegel und Mediationssesseln (West)
  const fp = item(fireplace({ marble: marbleM, dark: mat("#2b2522"), gold, mirror: mat("#cfd8dc"), fire: glow("#ffb36b", { hdr: 2.2 }) }), { vocab: "fireplace", block: true });
  mount(ctx.root, fp, { w: W, d: D }, "w", 0, 0, 0.0);
  ctx.block(-W / 2, -1.0, -W / 2 + 0.66, 1.0, 0);
  ctx.place(item(candelabra({ gold, candle: cream, flame: glow("#ffd9a0", { hdr: 2.4 }) }), { vocab: "candlestick", block: false, noBlob: true }), -W / 2 + 0.25, -0.7, Math.PI / 2, { y: 1.24 });
  ctx.place(item(candelabra({ gold, candle: cream, flame: glow("#ffd9a0", { hdr: 2.4 }) }), { vocab: "candlestick", block: false, noBlob: true }), -W / 2 + 0.25, 0.7, Math.PI / 2, { y: 1.24 });
  ctx.lampLight([-6.2, 1.3, 0]);
  const club = item(clubChair({ fabric: ctx.accent, legs: goldDark, buttons: mat("#6a2a10") }), { vocab: "armchair", movable: true, id: "kamin-0" });
  [
    [-5.3, -1.45, 0.25],
    [-5.3, 1.45, Math.PI - 0.25],
    [-3.9, 0, -Math.PI / 2],
  ].forEach(([x, z, r], i) => {
    const c = i === 0 ? club : club.clone();
    if (i > 0) c.userData.item = { ...c.userData.item, id: `kamin-${i}` };
    ctx.place(c, x, z, r, { bake: i === 0 });
  });
  ctx.place(item(coffeeTable(0.42, 0.45, { top: marbleM, base: gold }), { vocab: "coffeeTable" }), -5.0, 0, 0);
  const sand = item(hourglass({ wood: mat("#7a4b2e"), glass: mat("#eef3f5", { transparent: true, opacity: 0.45 }), sand: mat("#d9b58a") }), { vocab: "hourglass", block: false, noBlob: true });
  ctx.place(sand, -5.0, 0.05, 0.3, { y: 0.45 });
  ctx.spot("runde", sand, { eye: [-3.55, 1.38, 0.95], look: [-5.0, 0.58, 0.05] });

  // Nordwand: großes Bild zwischen den zwei Porträts, Sofa, Konsolen
  const big = picture(1.9, 1.35, { frame: gold, art: ctx.artSlot(1.9 / 1.35, 3), ornate: true });
  mount(ctx.root, item(big, { vocab: "painting", block: false, noBlob: true }), { w: W, d: D }, "n", 0, 2.7, 0.0);
  const portraits = group();
  [-1, 1].forEach((s) => {
    const pic = picture(0.95, 1.25, { frame: gold, art: mat("#ffffff", { map: portraitTex(s < 0 ? 0 : 1, t) }), ornate: true });
    pic.position.set(s * 2.8, 0, 0);
    portraits.add(pic);
  });
  mount(ctx.root, item(portraits, { vocab: "portrait", block: false, noBlob: true }), { w: W, d: D }, "n", 0, 2.7, 0.0);
  ctx.spot("portraets", portraits, { eye: [0, 1.75, -0.4], look: [0, 2.45, -D / 2] });
  ctx.place(item(chesterSofa(2.3, { fabric: mat("#e9dcc4"), legs: goldDark, buttons: mat("#b8a27e") }), { vocab: "sofa", movable: true, id: "sofa" }), 0, -D / 2 + 0.6, 0);
  ctx.place(item(consoleTable(1.3, { gold, top: marbleM }), { vocab: "sideTable" }), -5.6, -D / 2 + 0.3, 0);
  ctx.place(item(candelabra({ gold, candle: cream, flame: glow("#ffd9a0", { hdr: 2.4 }) }), { vocab: "candlestick", block: false, noBlob: true }), -5.6, -D / 2 + 0.3, 0, { y: 0.87 });

  // Kartentisch, Globus, Taube
  ctx.place(item(table(2.2, 1.3, 0.82, { top: mat("#7a4b2e"), legs: goldDark, style: "four", thick: 0.06 }), { vocab: "table" }), 4.6, -2.7, 0.15);
  const mapG = group();
  M(G.plane(2.0, 1.15), mat("#ffffff", { map: mapTex(t) }), [0, 0.002, 0], [-Math.PI / 2, 0, 0], mapG, { noShadow: true });
  const r = rng(9);
  for (let i = 0; i < 6; i++) M(G.sph(0.018, 10, 8), mat(i % 2 ? "#1C120C" : ORANGE), [(r() - 0.5) * 1.6, 0.02, (r() - 0.5) * 0.9], undefined, mapG);
  ctx.place(item(mapG, { vocab: "map", block: false, noBlob: true }), 4.6, -2.7, 0.15, { y: 0.82 });
  ctx.spot("karte", mapG, { eye: [3.7, 1.75, -1.05], look: [4.6, 0.82, -2.7] });
  ctx.place(item(globe({ wood: mat("#7a4b2e"), metal: gold, tex: globeTexture() }), { vocab: "globe", movable: true, id: "globus" }), 6.2, -4.2, 0.3);
  ctx.place(item(doveStatue({ stone: mat("#f4f0ea") }), { vocab: "statue", movable: true, id: "taube" }), 6.2, 4.3, -0.6);
  ctx.place(item(plantFig(2.3, { pot: cream, leaf: mat("#5f7a4f", { side: THREE.DoubleSide }), stem: mat("#6b4e3d"), seed: 31 }), { vocab: "plant", movable: true, id: "feige" }), -6.3, -4.3, 0);
  const sign = group();
  B(sign, 1.2, 0.36, 0.02, mat("#1C120C"), 0, 0, 0.01);
  M(G.plane(1.16, 0.32), ctx.signSlot(1.16 / 0.32), [0, 0.18, 0.021], undefined, sign);
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), { w: W, d: D }, "s", -1.6, 1.6, 0.0);

  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });
  // Lenguini am Verhandlungstisch, dem Eingang zugewandt
  ctx.tutor({ x: -1.05, z: 1.95, ry: 0.98, pose: "stand" });

  // Aussicht: Terrasse, Garten und See vor den Ostfenstern
  lakeGarden(ctx, W / 2 + 0.3);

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

function flagTex(kind: 0 | 1) {
  return canvasTex(
    480,
    300,
    (g, w, h) => {
      if (kind === 0) {
        g.fillStyle = ORANGE;
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "#ffffff";
        g.lineWidth = 26;
        g.beginPath();
        for (let x = 0; x <= w; x += 10) g.lineTo(x, h / 2 + Math.sin(x * 0.03) * 30);
        g.stroke();
      } else {
        g.fillStyle = "#1C120C";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#D9A445";
        for (let i = 0; i < 5; i++) {
          g.beginPath();
          g.ellipse(w / 2 + (i - 2) * 34, h / 2 + Math.abs(i - 2) * 12, 12, 32, (i - 2) * 0.3, 0, Math.PI * 2);
          g.fill();
        }
      }
    },
    { wrap: false },
  );
}

function portraitTex(i: 0 | 1, t: (de: string, en: string) => string) {
  return canvasTex(
    760,
    1000,
    (g, w, h) => {
      const bg = g.createRadialGradient(w / 2, h * 0.4, 50, w / 2, h * 0.45, h * 0.7);
      bg.addColorStop(0, i ? "#4a3a2c" : "#5a4430");
      bg.addColorStop(1, "#1e1712");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = i ? "#2b2522" : "#3a2c24";
      g.beginPath();
      g.moveTo(w * 0.12, h);
      g.quadraticCurveTo(w * 0.18, h * 0.6, w / 2, h * 0.58);
      g.quadraticCurveTo(w * 0.82, h * 0.6, w * 0.88, h);
      g.fill();
      g.fillStyle = "#d9b58a";
      g.beginPath();
      g.ellipse(w / 2, h * 0.38, w * 0.15, h * 0.13, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = i ? "#3a2c24" : "#8f6a4a";
      g.beginPath();
      if (i === 0) {
        g.ellipse(w / 2, h * 0.31, w * 0.18, h * 0.12, 0, Math.PI, 0);
        g.fill();
        g.fillRect(w * 0.32, h * 0.3, w * 0.07, h * 0.22);
        g.fillRect(w * 0.61, h * 0.3, w * 0.07, h * 0.22);
      } else {
        g.ellipse(w / 2, h * 0.28, w * 0.155, h * 0.07, 0, Math.PI, 0);
        g.fill();
      }
      g.fillStyle = i ? "#D9A445" : ORANGE;
      g.fillRect(w * 0.44, h * 0.62, w * 0.12, h * 0.05);
      g.fillStyle = "rgba(246,239,228,0.85)";
      g.font = `600 34px ${SERIF}`;
      g.textAlign = "center";
      g.fillText(i ? t("Bürgermeister von Unterau", "Mayor of Lowford") : t("Bürgermeisterin von Oberau", "Mayor of Highford"), w / 2, h * 0.94);
    },
    { wrap: false },
  );
}

function mapTex(t: (de: string, en: string) => string) {
  return canvasTex(
    2048,
    1178,
    (g, w, h) => {
      const r = rng(13);
      g.fillStyle = "#efe3c9";
      g.fillRect(0, 0, w, h);
      // Wälder
      g.strokeStyle = "rgba(90,110,70,0.55)";
      g.lineWidth = 3;
      for (let i = 0; i < 160; i++) {
        const x = r() * w;
        const y = r() * h * 0.45;
        g.beginPath();
        g.moveTo(x - 10, y + 14);
        g.lineTo(x, y - 10);
        g.lineTo(x + 10, y + 14);
        g.stroke();
      }
      // Felder flussabwärts
      g.strokeStyle = "rgba(160,120,60,0.45)";
      for (let k = 0; k < 9; k++) {
        const x0 = 200 + (k % 3) * 520 + r() * 60;
        const y0 = 720 + Math.floor(k / 3) * 130;
        for (let j = 0; j < 12; j++) {
          g.beginPath();
          g.moveTo(x0 + j * 30, y0);
          g.lineTo(x0 + j * 30 + 60, y0 + 100);
          g.stroke();
        }
      }
      // Fluss
      g.strokeStyle = "#7fa3b5";
      g.lineWidth = 34;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(w * 0.42, 0);
      g.bezierCurveTo(w * 0.62, h * 0.22, w * 0.3, h * 0.5, w * 0.52, h * 0.7);
      g.bezierCurveTo(w * 0.68, h * 0.85, w * 0.5, h * 0.95, w * 0.56, h);
      g.stroke();
      // Staumauer
      g.strokeStyle = "#1C120C";
      g.lineWidth = 18;
      g.beginPath();
      g.moveTo(w * 0.43, h * 0.3);
      g.lineTo(w * 0.58, h * 0.27);
      g.stroke();
      g.font = `600 36px ${HAND}`;
      g.fillStyle = "#1C120C";
      g.fillText(t("geplante Staumauer", "planned dam"), w * 0.6, h * 0.28);
      // Orte
      const town = (x: number, y: number, name: string, col: string) => {
        g.fillStyle = col;
        g.beginPath();
        g.arc(x, y, 26, 0, Math.PI * 2);
        g.fill();
        g.font = `700 58px ${SERIF}`;
        g.fillStyle = INK;
        g.fillText(name, x + 40, y + 18);
      };
      town(w * 0.25, h * 0.16, t("Oberau", "Highford"), ORANGE);
      town(w * 0.62, h * 0.8, t("Unterau", "Lowford"), "#1C120C");
      g.font = `500 40px ${HAND}`;
      g.fillStyle = "#6b3b24";
      g.fillText(t("Wer lebt wovon?", "Who lives off what?"), w * 0.07, h * 0.62);
      g.fillText(t("Felder brauchen Wasser im Sommer", "Fields need water in summer"), w * 0.07, h * 0.94);
      // Titel, Windrose
      g.font = `700 64px ${SERIF}`;
      g.fillStyle = INK;
      g.fillText(t("Das Tal der Aue", "The Vale of Aue"), w * 0.68, h * 0.1);
      g.save();
      g.translate(w * 0.9, h * 0.25);
      g.fillStyle = INK;
      g.beginPath();
      g.moveTo(0, -80);
      g.lineTo(16, 0);
      g.lineTo(0, 80);
      g.lineTo(-16, 0);
      g.fill();
      g.font = `700 36px ${SANS}`;
      g.fillText("N", -10, -96);
      g.restore();
      g.strokeStyle = "rgba(28,18,12,0.5)";
      g.lineWidth = 6;
      g.strokeRect(14, 14, w - 28, h - 28);
    },
    { wrap: false },
  );
}
