import * as THREE from "three";
import { B, G, M, group, item, mat, slab, stadiumShape } from "../kit";
import { shell, trims, gridWindow, door, mount, type Opening } from "../architecture";
import { conferenceTable, officeChair, plantPalm, plantFig, sideboard, linearPendant, downlight } from "../furniture";
import { wallScreen, flipchart, folder, nameTent, hourglass, carafe, tumbler, wallClock, laptop, confPhone, cup } from "../props";
import { picture } from "../props";
import { slideTex, handTex, tentTex, documentTex } from "./common";
import type { RoomBuilder } from "../ctx";

/**
 * A – Verhandlung: Konferenzraum nach der Vorlage (ovaler Tisch, Fensterfront, Kranz aus Downlights).
 * Zwei Seiten am Tisch: Süden = die Band (orange Mappen), Norden = Veranstalter (graue Mappen).
 */
export const buildVerhandlung: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 15;
  const D = 10;
  const H = 3.4;
  const openings: Opening[] = [
    { side: "e", at: -3.1, w: 2.7, y0: 0.1, y1: 3.05 },
    { side: "e", at: 0, w: 2.7, y0: 0.1, y1: 3.05 },
    { side: "e", at: 3.1, w: 2.7, y0: 0.1, y1: 3.05 },
    { side: "s", at: -5.6, w: 1.0, y0: 0, y1: 2.2 },
  ];
  const sh = shell({ w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling: mat("#f7f3ec"), wallTile: 3 });
  ctx.root.add(sh.group);
  ctx.root.add(trims({ w: W, d: D, h: H, openings, wall: ctx.wall, floor: ctx.floor, ceiling: ctx.wall }, { base: mat("#e9e1d5"), baseH: 0.08 }));

  const steel = mat("#3b3633");
  const frame = mat("#2f2a27");
  const walnut = mat("#7a4b2e");
  const walnutDark = mat("#5a3520");
  const cream = mat("#efe7da");
  const lamp = { body: mat("#e9e3da"), bulb: ctx.bulb, cord: steel };

  // Fensterfront Ost
  for (const z of [-3.1, 0, 3.1]) {
    const win = gridWindow(2.7, 2.95, 3, 1, { frame, glass: ctx.glass, sill: mat("#e9e1d5") });
    mount(ctx.root, win, { w: W, d: D }, "e", z, 0.1);
  }
  const dr = door(1.0, 2.2, { frame: mat("#e9e1d5"), leaf: mat("#d9cbb8"), handle: steel });
  mount(ctx.root, dr, { w: W, d: D }, "s", -5.6, 0, 0.0);

  // Holzwand West mit Profilfeldern und Bildern
  const panels = group();
  B(panels, 0.04, H - 0.1, D - 0.4, walnut, 0, 0, 0);
  panels.position.set(-W / 2 + 0.02, 0, 0);
  item(panels, { vocab: "wall", block: false, noBlob: true });
  ctx.root.add(panels);
  for (let i = 0; i < 4; i++) {
    const z = -3.3 + i * 2.2;
    const pic = picture(1.1, 1.4, { frame: mat("#1C120C"), art: ctx.artSlot(1.1 / 1.4, i === 0 ? 1 : (i * 2) % 6) });
    item(pic, { vocab: "painting", block: false, noBlob: true });
    mount(ctx.root, pic, { w: W, d: D }, "w", z, 1.65, 0.05);
  }

  // Decke: ovaler Kranz mit Downlights über dem Tisch, darunter eine lange Leuchte
  const cove = group();
  M(slab("cove", stadiumShape(8.8, 3.6, [7.7, 2.5]), 0.22), mat("#f4efe7"), [0, H - 0.22, 0], undefined, cove);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    downlight(cove, Math.cos(a) * 4.12, H - 0.22, Math.sin(a) * 1.52, lamp, 0.045);
  }
  cove.position.set(-0.3, 0, -0.2);
  ctx.root.add(item(cove, { vocab: "ceiling", block: false, noBlob: true }));
  ctx.place(item(linearPendant(4.6, 0.85, lamp), { vocab: "pendantLamp", block: false, noBlob: true }), -0.3, -0.2, 0, { y: H });
  ctx.lampLight([-2.6, 2.3, -0.2]);
  ctx.lampLight([2.0, 2.3, -0.2]);
  ctx.lampLight([-5.5, 2.6, 3.5]);

  // Tisch und Stühle
  const tableX = -0.3;
  const tableZ = -0.2;
  ctx.place(item(conferenceTable(7.2, 2.1, { top: walnut, rim: walnutDark, base: frame, inner: mat("#2b2522") }), { vocab: "conferenceTable" }), tableX, tableZ);
  const chairProto = item(officeChair({ seat: ctx.accent, frame: steel }), { vocab: "officeChair" });
  const seats: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const x = tableX - 2.65 + i * 1.06;
    seats.push([x, tableZ + 1.62, Math.PI + (i % 2 ? 0.08 : -0.06)]);
    seats.push([x, tableZ - 1.62, (i % 2 ? -0.07 : 0.05)]);
  }
  seats.push([tableX - 4.15, tableZ, Math.PI / 2]);
  seats.push([tableX + 4.15, tableZ, -Math.PI / 2]);
  seats.forEach(([x, z, r], i) => ctx.place(i === 0 ? chairProto : chairProto.clone(), x, z, r, { bake: i === 0 }));

  // Auf dem Tisch
  const ty = 0.75;
  const docBand = documentTex(t("Stadtfest – Bühne 2", "City festival – stage 2"), [t("Unsere Seite: die Band", "Our side: the band"), t("Bedarf: 600 €", "We need: €600"), "~"], { seed: 3 });
  const docOrg = documentTex(
    t("Angebot Veranstalter", "Organiser’s offer"),
    [t("Budget: 400 € fix.", "Budget: €400, fixed."), t("Auftritt 18:00–19:00 Uhr.", "Slot 6–7 pm."), t("Notiz: „Um 18 Uhr ist der Platz leer – wir brauchen jemanden, der Leute anzieht.“", "Note: “At 6 pm the square is empty – we need someone who draws a crowd.”"), "~"],
    { seed: 7, stamp: t("VERTRAULICH", "CONFIDENTIAL") },
  );
  const orangeFolder = mat("#F26A21");
  const greyFolder = mat("#8e8a84");
  for (let i = 0; i < 6; i++) {
    const x = tableX - 2.65 + i * 1.06;
    if (i !== 3) ctx.place(item(folder({ cover: orangeFolder, tex: docBand }), { vocab: "folder", block: false, noBlob: true }), x + 0.1, tableZ + 0.82, (i % 2 ? 0.1 : -0.05), { y: ty });
    ctx.place(item(folder({ cover: greyFolder, tex: docOrg }), { vocab: "folder", block: false, noBlob: true }), x - 0.05, tableZ - 0.82, Math.PI + (i % 2 ? -0.08 : 0.06), { y: ty });
    if (i % 2 === 0) {
      const gl = mat("#cfd8dc", { transparent: true, opacity: 0.55 });
      const tg = group();
      tumbler(tg, 0, 0, 0, gl);
      ctx.place(item(tg, { vocab: "glass", block: false, noBlob: true }), x + 0.38, tableZ + 0.72, 0, { y: ty });
    }
  }
  const dossier = item(folder({ cover: greyFolder, tex: docOrg }, true), { vocab: "folder", block: false, noBlob: true });
  ctx.place(dossier, tableX + 0.92, tableZ + 0.78, 0.12, { y: ty });
  ctx.spot("dossier", dossier, { eye: [tableX + 0.98, 1.98, tableZ + 1.72], look: [tableX + 0.9, ty, tableZ + 0.7] });

  const hg = item(hourglass({ wood: walnutDark, glass: mat("#d7e0e4", { transparent: true, opacity: 0.45 }), sand: mat("#F6A160") }), { vocab: "hourglass", block: false, noBlob: true });
  ctx.place(hg, tableX - 0.15, tableZ + 0.72, 0, { y: ty });
  ctx.spot("sanduhr", hg, { eye: [tableX - 0.32, 1.72, tableZ + 1.78], look: [tableX - 0.15, ty + 0.1, tableZ + 0.72] });

  for (const [x, txt] of [
    [tableX - 1.6, t("Band", "Band")],
    [tableX - 1.6, t("Veranstalter", "Organiser")],
  ] as [number, string][]) {
    const south = txt === t("Band", "Band");
    ctx.place(item(nameTent(tentTex(txt), { card: mat("#FBF7F1") }), { vocab: "nameCard", block: false, noBlob: true }), x, tableZ + (south ? 0.62 : -0.62), south ? 0 : Math.PI, { y: ty });
  }
  const glassMat = mat("#d7e0e4", { transparent: true, opacity: 0.5 });
  for (const x of [tableX - 3.1, tableX + 2.4]) ctx.place(item(carafe({ glass: glassMat }), { vocab: "carafe", block: false, noBlob: true }), x, tableZ + 0.55, 0, { y: ty });
  ctx.place(item(confPhone({ body: mat("#2b2522") }), { vocab: "phone", block: false, noBlob: true }), tableX + 3.15, tableZ, 0, { y: ty });
  ctx.place(item(laptop(slideTex(t("Optionen", "Options"), "Lenguini", [{ n: "1", text: "?" }, { n: "2", text: "?" }]), { body: mat("#c9c4bc") }), { vocab: "laptop", block: false, noBlob: true }), tableX - 3.35, tableZ - 0.25, Math.PI / 2 + 0.15, { y: ty });

  // Bildschirm mit Agenda, darunter Sideboard
  const agendaTex = slideTex(t("Vom Nein zur Einigung", "From no to yes"), "Agenda", [
    { n: "1", text: t("Interessen", "Interests") },
    { n: "2", text: t("Optionen", "Options"), blank: true },
    { n: "3", text: t("Kriterien", "Criteria") },
    { n: "4", text: t("Einigung", "Agreement") },
  ]);
  const screen = item(wallScreen(2.9, 1.63, agendaTex, { bezel: mat("#1C120C") }), { vocab: "screen", block: false, noBlob: true });
  mount(ctx.root, screen, { w: W, d: D }, "n", tableX, 0.95, 0.0);
  ctx.spot("agenda", screen, { eye: [tableX + 0.4, 1.7, 2.6], look: [tableX, 1.75, -D / 2] });
  ctx.place(item(sideboard(3.4, 0.62, 0.48, { body: mat("#efe7da"), top: walnut, legs: steel }), { vocab: "sideboard" }), tableX, -D / 2 + 0.3, 0);
  const clock = item(wallClock({ rim: mat("#1C120C") }), { vocab: "clock", block: false, noBlob: true });
  mount(ctx.root, clock, { w: W, d: D }, "n", tableX - 3.2, 2.3, 0.0);
  const sign = group();
  B(sign, 1.0, 0.34, 0.02, mat("#1C120C"), 0, 0, 0.01);
  M(G.plane(0.96, 0.3), ctx.signSlot(0.96 / 0.3), [0, 0.17, 0.021], undefined, sign);
  item(sign, { vocab: "sign", block: false, noBlob: true });
  mount(ctx.root, sign, { w: W, d: D }, "n", tableX + 3.3, 1.55, 0.0);

  // Flipchart
  const fc = item(
    flipchart(handTex([t("# Plan B", "# Plan B"), t("Ohne Einigung:", "Without a deal:"), "~", t("Unsere Grenze:", "Our limit:"), "~"], { seed: 6, w: 1024, h: 1440 }), { frame: steel, paper: cream }),
    { vocab: "flipchart" },
  );
  ctx.place(fc, 4.95, -2.85, -0.75);
  ctx.spot("flipchart", fc, { eye: [3.25, 1.62, -1.05], look: [4.95, 1.4, -2.85] });

  // Pflanzen, Wasserstation
  const pot = mat("#e9e3da");
  const leaf = mat("#6f8a5c", { side: THREE.DoubleSide });
  ctx.place(item(plantPalm(2.1, { pot, leaf, stem: mat("#7d6a4f"), seed: 3 }), { vocab: "plant", movable: true, id: "palme-1" }), 6.6, -4.3, 0.3);
  ctx.place(item(plantPalm(1.9, { pot, leaf, stem: mat("#7d6a4f"), seed: 8 }), { vocab: "plant", movable: true, id: "palme-2" }), 6.6, 4.3, 1.1);
  ctx.place(item(plantFig(1.9, { pot, leaf: mat("#5f7a4f", { side: THREE.DoubleSide }), stem: mat("#6b4e3d"), seed: 4 }), { vocab: "plant", movable: true, id: "feige" }), -6.7, -4.3, 0);
  const station = item(sideboard(1.8, 0.9, 0.5, { body: walnut, top: mat("#efe7da"), legs: steel, doors: 2 }), { vocab: "sideboard", movable: true, id: "station" });
  ctx.place(station, -1.6, D / 2 - 0.32, Math.PI);
  const cupM = mat("#fbf8f2");
  const cups = group();
  for (let i = 0; i < 4; i++) cup(cups, -0.5 + i * 0.16, 0, 0, cupM);
  ctx.place(item(cups, { vocab: "cup", block: false, noBlob: true }), -1.4, D / 2 - 0.3, Math.PI, { y: 0.92 });
  ctx.place(item(carafe({ glass: glassMat }), { vocab: "carafe", block: false, noBlob: true }), -2.15, D / 2 - 0.3, 0, { y: 0.92 });

  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: -1.2, z: 4.0, yaw: -0.32, pitch: -0.12 },
    sunAz: 0,
    defaults: { wall: "#f4efe7", floor: "eiche", accent: "#b0653a" },
  };
};
