import * as THREE from "three";
import { B, G, M, bake, glow, group, item, mat } from "../kit";
import { shell, gridWindow, mount } from "../architecture";
import { officeChair, shelving } from "../furniture";
import { model } from "../models";
import { overheadCrane, wallScreen, workbench } from "../props";
import { extinguisher } from "../props-workshop";
import { getSituationState, lineOf, subscribeSituation } from "../../store";
import { stationStatus, type StationId } from "../../production";
import { piece, prop } from "./common";
import { skyDome, clearGlass } from "./outside";
import type { RoomBuilder } from "../ctx";
import { mobileWhiteboard, boardView, BOARD_ASPECT, besideBoard } from "../props-board";
import { shelfView } from "../props-shelf";
import { agv, cncMachine, cobotArm, controlDesk, conveyor, eStop, fence, highBayRack, industrialPrinter, industrialRobot, lightCurtain, palletStack, signalTower, sub, visionGate, workpiece } from "../props-corporate";
import { drawCobotTablet, drawFloorMarks, drawHmi, drawPpe, drawTwin, liveTex, newTex } from "../screens-corporate";
import { canvasTex } from "../textures";

/**
 * 2 – Die Smart Factory (Corporate Education): helle Fertigungshalle mit Oberlichtbändern. Eine Linie
 * läuft von West nach Ost: Hochregallager → CNC-Fräse → Roboterzelle → Prüfportal → Cobot-Montage →
 * Palettierung; daneben 3D-Druck, Transportfahrzeuge, Instandhaltung. Am Ostende der Leitstand vor
 * dem digitalen Zwilling (LED-Wand). Signalsäulen, Bildschirme und Fahrzeuge zeigen live den Stand
 * aus dem Leitstand-Panel.
 */
export const buildFactory: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 24;
  const D = 14;
  const H = 7.2;
  const S = { w: W, d: D };
  const ribbon = [-9, -4.5, 0, 4.5, 9];
  const sh = shell({
    w: W,
    d: D,
    h: H,
    openings: [
      ...ribbon.map((x) => ({ side: "n" as const, at: x, w: 3.4, y0: 4.7, y1: 6.6 })),
      ...ribbon.filter((x) => x > -6).map((x) => ({ side: "s" as const, at: x, w: 3.4, y0: 4.7, y1: 6.6 })),
    ],
    wall: ctx.wall,
    floor: ctx.floor,
    ceiling: mat("#d9d8d4", { surf: "metal" }),
    wallTile: 4,
    floorTile: 3,
  });
  ctx.root.add(sh.group);

  const dark = mat("#2a2c2e", { surf: "metal" });
  const steel = mat("#8b9196", { surf: "steel" });
  const grey = mat("#c9cbc8", { surf: "lacquer" });
  const white = mat("#ecebe7", { surf: "lacquer" });
  const ochre = mat("#c8862f", { surf: "lacquer" });
  const robotPaint = mat("#c9692b", { surf: "lacquer" });
  const yellow = mat("#d8b23a", { surf: "lacquer" });
  const red = mat("#b8352b", { surf: "lacquer" });
  const rubber = mat("#24272a", { surf: "rubber" });
  const alu = mat("#b7bcc0", { surf: "steel" });
  const wood = mat("#c9a57a", { surf: "wood" });
  const card = mat("#b48b5c", { surf: "paper" });
  const glassM = mat("#dfe8ea", { transparent: true, opacity: 0.25, side: THREE.DoubleSide });
  const mesh = (() => {
    const tex = canvasTex(
      256,
      256,
      (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.strokeStyle = "#2c2f31";
        g.lineWidth = 3;
        for (let k = 0; k <= 8; k++) {
          g.beginPath();
          g.moveTo((k * w) / 8, 0);
          g.lineTo((k * w) / 8, h);
          g.stroke();
          g.beginPath();
          g.moveTo(0, (k * h) / 8);
          g.lineTo(w, (k * h) / 8);
          g.stroke();
        }
      },
      { repeat: [4, 3] },
    );
    const m = mat("#ffffff", { map: tex, side: THREE.DoubleSide, unique: true });
    m.alphaTest = 0.5;
    m.transparent = false;
    return m;
  })();
  const screenOf = (tex: THREE.Texture, hdr = 1.0) => glow("#ffffff", { map: tex, hdr });

  // Oberlichtbänder
  for (const x of ribbon) mount(ctx.root, gridWindow(3.4, 1.9, 4, 2, { frame: dark, glass: ctx.glass, bar: 0.05 }), S, "n", x, 4.7);
  for (const x of ribbon.filter((v) => v > -6)) mount(ctx.root, gridWindow(3.4, 1.9, 4, 2, { frame: dark, glass: ctx.glass, bar: 0.05 }), S, "s", x, 4.7);
  // Sockelanstrich (Schutzzone an den Wänden)
  const dado = group();
  const dm = mat("#8f979b", { surf: "paint" });
  B(dado, W, 1.2, 0.02, dm, 0, 0, -D / 2 + 0.01);
  B(dado, W, 1.2, 0.02, dm, 0, 0, D / 2 - 0.01);
  B(dado, 0.02, 1.2, D, dm, -W / 2 + 0.01, 0, 0);
  B(dado, 0.02, 1.2, D, dm, W / 2 - 0.01, 0, 0);
  B(dado, W, 0.08, 0.025, mat("#d8b23a", { surf: "paint" }), 0, 1.2, -D / 2 + 0.012);
  B(dado, W, 0.08, 0.025, mat("#d8b23a", { surf: "paint" }), 0, 1.2, D / 2 - 0.012);
  ctx.root.add(item(bake(dado), { vocab: "wall", block: false, noBlob: true }));
  // Dachbinder
  const truss = group();
  for (let x = -W / 2 + 2; x < W / 2; x += 4) {
    B(truss, 0.18, 0.5, D, steel, x, H - 0.5, 0);
    B(truss, 0.3, 0.06, D, steel, x, H - 0.56, 0);
  }
  ctx.root.add(item(bake(truss), { vocab: "beam", block: false, noBlob: true }));
  // Rolltor (geschlossen) und Pflichtzeichen
  const door = group();
  for (let i = 0; i < 26; i++) B(door, 4.2, 0.155, 0.05, i % 2 ? grey : mat("#bfc1be", { surf: "lacquer" }), 0, i * 0.16, 0.0);
  B(door, 4.5, 0.45, 0.3, dark, 0, 4.2, 0.05);
  mount(ctx.root, item(bake(door), { vocab: "rollerDoor", block: false, noBlob: true }), S, "s", -8.2, 0, 0.04);
  const ppe = group();
  B(ppe, 1.06, 0.76, 0.02, white, 0, 0, 0);
  M(G.plane(1.0, 0.7), mat("#ffffff", { map: newTex(drawPpe(t), 1000, 700) }), [0, 0.38, 0.011], undefined, ppe);
  mount(ctx.root, item(bake(ppe), { vocab: "sign", block: false, noBlob: true }), S, "s", -5.4, 1.5, 0.02);

  // Bodenmarkierungen
  const marks = canvasTex(
    2400,
    1400,
    drawFloorMarks(W, D, {
      walk: [
        [-11.6, 1.25, 8.6, 1.35],
        [-11.6, -4.9, 8.6, -4.8],
      ],
      hatch: [
        [-4.2, -4.8, 0.2, -4.3],
        [6.3, -3.3, 8.7, -2.9],
      ],
      lanes: [
        [-10, 2.6, 8, 2.6],
        [-10, 2.6, -10, -0.2],
        [8, 2.6, 8, 4.8],
      ],
    }),
    { wrap: false },
  );
  const markM = mat("#ffffff", { map: marks, transparent: true, unique: true });
  // liegt über dem Boden: Klicks gehen durch (Gehen per Klick bleibt möglich)
  M(G.plane(W, D), markM, [0, 0.006, 0], [-Math.PI / 2, 0, 0], ctx.root, { noShadow: true, noPick: true });

  // Hallenleuchten und Brückenkran
  for (const x of [-8, -2.5, 3, 8.5])
    for (const z of [-3.6, 2.8])
      ctx.place(item(model("hanging_industrial_lamp", { hang: true, scale: 1.25, swap: { glass: ctx.bulb } }), { vocab: "highBayLight", block: false, noBlob: true }), x, z, x, { y: H - 0.6 });
  ctx.lampLight([-5, 5.2, -1]);
  ctx.lampLight([5, 5.2, -1]);
  ctx.place(item(overheadCrane(D - 0.6, { steel: ochre, hook: dark }), { vocab: "crane", block: false, noBlob: true }), -4.5, 0, 0, { y: H - 0.65 });

  // ── Signalsäulen (live) ──────────────────────────────────────────────────
  const towers: { id: StationId; m: THREE.MeshBasicMaterial[] }[] = [];
  const tower = (id: StationId, x: number, z: number, y: number, h = 0.5) => {
    const m = [glow("#1d3a26", { unique: true }), glow("#3d3418", { unique: true }), glow("#3a1d1a", { unique: true })] as THREE.MeshBasicMaterial[];
    towers.push({ id, m });
    ctx.place(item(signalTower([m[0], m[1], m[2]], { pole: dark }, h), { vocab: "signalTower", block: false, noBlob: true }), x, z, 0, { y });
  };

  // ── Hochregallager (Westwand) ────────────────────────────────────────────
  const bins = [mat("#6e8aa0", { surf: "plastic" }), mat("#7d97a9", { surf: "plastic" }), mat("#5f7b8f", { surf: "plastic" }), mat("#c8862f", { surf: "plastic" })];
  ctx.place(item(highBayRack(6.2, 4.2, { steel: dark, beam: ochre, bins, mast: grey }), { vocab: "highBayRack" }), -W / 2 + 0.75, -0.6, Math.PI / 2);
  tower("lager", -W / 2 + 1.6, 2.9, 0, 1.6);

  // ── Förderband mit Werkstücken ───────────────────────────────────────────
  const LZ = -1.0;
  const lineX0 = -9.6;
  const lineX1 = 6.6;
  ctx.place(item(conveyor(lineX1 - lineX0, { frame: grey, belt: rubber, rail: steel }), { vocab: "conveyor" }), (lineX0 + lineX1) / 2, LZ, 0);
  for (const x of [-8.8, -7.6, -5.0, -3.4, -0.6, 0.9, 2.6, 5.4]) ctx.place(item(workpiece(alu, dark), { vocab: "workpiece", block: false, noBlob: true }), x, LZ, 0.1 * x, { y: 0.86 });

  // ── CNC-Fräse ────────────────────────────────────────────────────────────
  const hmiTex = {
    cnc: liveTex(640, 460, (g, w, h) => drawHmi("CNC · DMU 65", lineOf(getSituationState()), "cnc", t)(g, w, h)),
    roboter: liveTex(640, 460, (g, w, h) => drawHmi(t("Roboterzelle 2", "Robot cell 2"), lineOf(getSituationState()), "roboter", t)(g, w, h)),
    druck: liveTex(640, 460, (g, w, h) => drawHmi(t("3D-Druck", "3D printing"), lineOf(getSituationState()), "druck", t)(g, w, h)),
    pruefung: liveTex(640, 460, (g, w, h) => drawHmi(t("KI-Prüfung", "AI inspection"), lineOf(getSituationState()), "pruefung", t)(g, w, h)),
  };
  ctx.place(item(cncMachine(screenOf(hmiTex.cnc.tex), { body: mat("#9aa3a8", { surf: "lacquer" }), dark, glass: glassM, accent: ochre }), { vocab: "cncMachine" }), -6.4, -3.25, 0);
  tower("cnc", -7.3, -3.25, 2.45, 0.3);

  // ── Roboterzelle mit Schutzzaun und Lichtvorhang ─────────────────────────
  const robot = industrialRobot({ paint: robotPaint, dark, steel }, [0.25, -0.38, -0.62, -0.55], "torch");
  ctx.place(item(robot, { vocab: "industrialRobot" }), -2.0, -2.75, -Math.PI / 2);
  ctx.spot("roboter", robot, { eye: [0.6, 1.75, 1.3], look: [-2.0, 1.15, -2.6] });
  const fenceM = { post: yellow, mesh };
  const fN = fence(4.4, 2.1, fenceM);
  fN.position.set(-2.0, 0, -4.75);
  const fW = fence(3.1, 2.1, fenceM);
  fW.rotation.y = Math.PI / 2;
  fW.position.set(-4.2, 0, -3.2);
  const fE = fence(3.1, 2.1, fenceM);
  fE.rotation.y = Math.PI / 2;
  fE.position.set(0.2, 0, -3.2);
  for (const f of [fN, fW, fE]) ctx.root.add(item(bake(f), { vocab: "safetyFence", block: false, noBlob: true }));
  ctx.block(-4.3, -4.85, 0.3, -1.6, 0);
  ctx.place(item(lightCurtain(2.6, { body: yellow, strip: glow("#ff5a3c", { hdr: 1.6 }) }), { vocab: "lightCurtain", block: false, noBlob: true }), -2.0, -0.32, 0);
  ctx.place(item(eStop({ post: dark, box: yellow, red }), { vocab: "emergencyStop" }), 0.45, -0.25, 0);
  tower("roboter", 0.2, -1.75, 0, 1.9);
  const rHmi = group();
  B(rHmi, 0.06, 1.2, 0.06, dark, 0, 0, 0);
  B(rHmi, 0.5, 0.38, 0.06, dark, 0, 1.2, 0.03);
  M(G.plane(0.44, 0.32), screenOf(hmiTex.roboter.tex), [0, 1.39, 0.065], undefined, rHmi, { soft: true });
  ctx.place(item(rHmi, { vocab: "screen", block: false, noBlob: true }), -4.6, -0.35, 0);

  // ── Prüfportal mit KI-Kamera ─────────────────────────────────────────────
  ctx.place(item(visionGate(1.0, screenOf(hmiTex.pruefung.tex), { frame: grey, dark, light: glow("#e8f2ff", { hdr: 2.2 }) }), { vocab: "inspectionCamera" }), 1.7, LZ, 0);
  tower("pruefung", 1.7, -0.45, 1.95, 0.25);

  // ── 3D-Druck (südlich der Linie) ─────────────────────────────────────────
  [-0.6, 0.6, 1.8].forEach((dx, i) => {
    const p = industrialPrinter(screenOf(hmiTex.druck.tex), { body: mat("#3b4045", { surf: "lacquer" }), dark: mat("#25282b", { surf: "metal" }), glass: glassM, inner: glow("#ffd8a8", { hdr: 1.4 }), part: ochre });
    ctx.place(item(p, { vocab: "printer3d", movable: true, id: `drucker-${i}` }), 0.9 + dx * 1.15, 4.6, Math.PI);
  });
  tower("druck", 2.97, 4.6, 1.9, 0.3);

  // ── Cobot-Montage (südlich der Linie) ────────────────────────────────────
  const cell = group();
  cell.add(workbench(1.9, { top: mat("#d9d6cf", { surf: "lacquer" }), steel: dark, extra: grey }));
  const arm = sub(cobotArm({ body: mat("#e6e5e1", { surf: "lacquer" }), joint: mat("#7d97a9", { surf: "lacquer" }), steel }, [-0.9, -0.5, -0.9]), "cobot");
  arm.position.set(0.45, 0.91, -0.2);
  cell.add(arm);
  const tabletTex = liveTex(800, 1000, (g, w, h) => drawCobotTablet(lineOf(getSituationState()), t)(g, w, h));
  const tablet = group();
  B(tablet, 0.02, 0.3, 0.02, dark, 0, 0, 0);
  const tb = group(tablet, [0, 0.3, 0.02]);
  tb.rotation.x = -0.45;
  B(tb, 0.26, 0.32, 0.015, dark, 0, 0, 0);
  M(G.plane(0.23, 0.29), screenOf(tabletTex.tex, 0.95), [0, 0.16, 0.009], undefined, tb, { soft: true });
  tablet.position.set(-0.55, 0.91, 0.18);
  tablet.rotation.y = 0.3;
  cell.add(sub(tablet, "workInstruction"));
  for (const [x, c] of [
    [-0.15, "#6e8aa0"],
    [0.1, "#c8862f"],
  ] as [number, string][]) {
    const bin = sub(group(), "partsBin");
    B(bin, 0.2, 0.1, 0.3, mat(c, { surf: "plastic" }), 0, 0, 0);
    bin.position.set(x, 0.91, 0.15);
    cell.add(bin);
  }
  const cellItem = item(cell, { vocab: "cobot", movable: true, id: "cobot-zelle" });
  ctx.place(cellItem, 4.2, 0.25, 0);
  ctx.spot("cobot", cellItem, { eye: [4.4, 1.75, 2.25], look: [4.15, 0.95, 0.2] });
  tower("cobot", 5.0, -0.05, 0.91, 0.35);

  // ── Palettierung (Ostende der Linie) ─────────────────────────────────────
  ctx.place(item(industrialRobot({ paint: robotPaint, dark, steel }, [-0.6, -0.2, -0.95, -0.5], "gripper", 0.82), { vocab: "palletizer" }), 7.5, -2.4, -Math.PI / 2);
  ctx.place(item(palletStack({ wood, box: card }, 2), { vocab: "pallet", movable: true, id: "palette-1" }), 7.4, 0.55, 0);
  ctx.place(item(palletStack({ wood, box: card, film: mat("#dfe6e8", { transparent: true, opacity: 0.35 }) }, 3), { vocab: "pallet", movable: true, id: "palette-2" }), 8.9, 0.55, 0.05);
  tower("pack", 8.3, -2.9, 0, 1.6);

  // ── Transportfahrzeuge und Ladestation ──────────────────────────────────
  const agvLights: THREE.MeshBasicMaterial[] = [];
  [
    [-9.4, 1.6, 0],
    [-4.8, 2.6, Math.PI / 2],
    [3.4, 2.6, Math.PI / 2],
    [-1.6, 6.2, 0],
  ].forEach(([x, z, ry], i) => {
    const l = glow("#3b82c4", { unique: true, hdr: 1.6 }) as THREE.MeshBasicMaterial;
    agvLights.push(l);
    ctx.place(item(agv({ body: mat("#e5e3de", { surf: "lacquer" }), dark, light: l, load: i % 2 ? mat("#6e8aa0", { surf: "plastic" }) : undefined }), { vocab: "agv", movable: true, id: `fts-${i}` }), x, z, ry);
  });
  const charge = group();
  B(charge, 0.7, 1.2, 0.3, grey, 0, 0, 0);
  M(G.plane(0.4, 0.22), glow("#79a97d", { hdr: 1.2 }), [0, 0.9, 0.151], undefined, charge, { soft: true });
  mount(ctx.root, item(bake(charge), { vocab: "chargingStation", block: false, noBlob: true }), S, "s", -1.6, 0, 0.15);

  // ── Leitstand vor dem digitalen Zwilling (Ostwand) ───────────────────────
  const twinTex = liveTex(2400, 1000, (g, w, h) => drawTwin(lineOf(getSituationState()), t)(g, w, h));
  const twin = item(bake(wallScreen(5.8, 2.42, twinTex.tex, { bezel: dark })), { vocab: "digitalTwin", block: false, noBlob: true });
  mount(ctx.root, twin, S, "e", LZ, 1.35, 0.03);
  ctx.spot("linie", twin, { eye: [7.2, 2.3, LZ], look: [W / 2, 2.55, LZ], fit: { w: 5.9, h: 2.5, max: 6.2 } });
  const deskScreens = [
    liveTex(960, 540, (g, w, h) => drawTwin(lineOf(getSituationState()), t)(g, w, h)),
    liveTex(640, 460, (g, w, h) => drawHmi("CNC · DMU 65", lineOf(getSituationState()), "cnc", t)(g, w, h)),
    liveTex(640, 460, (g, w, h) => drawHmi(t("Roboterzelle 2", "Robot cell 2"), lineOf(getSituationState()), "roboter", t)(g, w, h)),
    liveTex(640, 460, (g, w, h) => drawHmi(t("KI-Prüfung", "AI inspection"), lineOf(getSituationState()), "pruefung", t)(g, w, h)),
  ];
  const desk = controlDesk(deskScreens.map((s) => screenOf(s.tex, 0.95)), { top: mat("#3a3d40", { surf: "lacquer" }), body: grey, dark });
  const deskItem = item(desk, { vocab: "controlStation" });
  ctx.place(deskItem, 10.45, LZ, -Math.PI / 2);
  ctx.spot("leitstand", deskItem, { eye: [7.7, 2.15, LZ + 1.15], look: [10.7, 1.05, LZ + 0.35] });
  for (const dz of [-0.7, 0.7]) ctx.place(item(officeChair({ seat: mat("#3a3d40", { surf: "velvet" }), frame: dark }), { vocab: "officeChair", movable: true, id: `leitstand-stuhl-${dz}` }), 9.35, LZ + dz, Math.PI / 2);

  // ── Instandhaltung (Südwest) ────────────────────────────────────────────
  const cart = model("tool_cart");
  cart.add(model("metal_tool_chest", { y: 0.955, x: -0.12, scale: 0.92 }));
  ctx.place(item(cart, { vocab: "toolTrolley", movable: true, id: "werkzeugwagen" }), -10.4, 5.7, 0.4);
  for (const x of [-4.4, -3.1]) piece(ctx, "steel_frame_shelves_01", { vocab: "shelf" }, x, D / 2 - 0.32, Math.PI, { scale: [0.9, 1.1, 1] });
  prop(ctx, "plastic_crate_03", "crate", [-4.4, 0.0, D / 2 - 0.35], 0, { scale: 0.95 });
  prop(ctx, "cardboard_box_01", "cardboard", [-3.1, 0.0, D / 2 - 0.35], 0.2, { scale: 0.85 });
  piece(ctx, "hand_truck", { vocab: "handTruck", movable: true, id: "sackkarre" }, -6.2, 6.35, 0.3);
  mount(ctx.root, item(extinguisher({ red: mat("#c8372d"), dark }), { vocab: "extinguisher", block: false, noBlob: true }), S, "w", 4.2, 0.55, 0);
  const aid = group();
  B(aid, 0.42, 0.32, 0.14, mat("#2f7d4f", { surf: "lacquer" }), 0, 0, 0);
  B(aid, 0.06, 0.18, 0.005, mat("#ffffff"), 0, 0.07, 0.072);
  B(aid, 0.18, 0.06, 0.005, mat("#ffffff"), 0, 0.13, 0.072);
  mount(ctx.root, item(bake(aid), { vocab: "firstAidKit", block: false, noBlob: true }), S, "w", 5.0, 1.3, 0.07);
  const cab = group();
  B(cab, 1.2, 2.0, 0.45, grey, 0, 0, 0);
  B(cab, 0.012, 1.9, 0.01, dark, 0, 0.05, 0.226);
  B(cab, 0.03, 0.2, 0.03, dark, 0.08, 1.0, 0.24);
  mount(ctx.root, item(bake(cab), { vocab: "machineCabinet", block: true, noBlob: true }), S, "n", -9.6, 0, 0.23);
  ctx.block(-10.25, -D / 2, -8.95, -D / 2 + 0.5, 0);
  prop(ctx, "wall_clock", "clock", [W / 2 - 0.03, 4.3, 3.8], -Math.PI / 2, { scale: 1.6 });

  // Whiteboard und Regal mit Handbüchern (Südost, bei den Druckern)
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT), { frame: mat("#c9ccce"), dark }), { vocab: "whiteboard" });
  ctx.place(wb, 7.6, 4.9, -0.6);
  ctx.spot("whiteboard", wb, boardView(7.6, 4.9, -0.6));
  const [shX, shZ] = besideBoard(7.6, 4.9, -0.6, 1.7);
  const manuals = item(shelving(1.3, 1.9, 0.42, { frame: dark, rows: 5, seed: 93, decor: ochre }), { vocab: "shelf" });
  ctx.place(manuals, shX, shZ, -0.6);
  ctx.spot("shelf", manuals, shelfView(shX, shZ, -0.6));
  ctx.place(item(model("pachira_aquatica_01", { part: 1, scale: 1.3 }), { vocab: "plant", movable: true, id: "leitstand-pflanze" }), W / 2 - 0.6, 5.9, 0);

  // Lenguini an der Cobot-Zelle
  ctx.tutor({ x: 2.7, z: 1.55, ry: -0.9, pose: "stand", prop: "clipboard" });

  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });
  skyDome(ctx);
  clearGlass(ctx);

  // ── Live: Signalsäulen, Bildschirme, Fahrzeuge ──────────────────────────
  const COL = { g: ["#3ddc84", "#173322"], y: ["#ffc531", "#3a3216"], r: ["#ff4b3a", "#3a1a17"] };
  const apply = () => {
    const line = lineOf(getSituationState());
    for (const tw of towers) {
      const st = stationStatus(line, tw.id);
      const [mg, my, mr] = tw.m;
      mg.color.set(COL.g[st === "laeuft" ? 0 : 1]).multiplyScalar(st === "laeuft" ? 2.6 : 1);
      my.color.set(COL.y[st === "wartung" || st === "langsam" ? 0 : 1]).multiplyScalar(st === "wartung" || st === "langsam" ? 2.6 : 1);
      mr.color.set(COL.r[st === "stoerung" ? 0 : 1]).multiplyScalar(st === "stoerung" ? 2.8 : 1);
    }
    agvLights.forEach((m, i) => m.color.set(i < line.agv ? "#3ddc84" : "#3b82c4").multiplyScalar(1.6));
  };
  apply();
  let shown = JSON.stringify(lineOf(getSituationState()));
  const off = subscribeSituation(() => {
    if (!ctx.alive()) return off();
    const k = JSON.stringify(lineOf(getSituationState()));
    if (k === shown) return;
    shown = k;
    apply();
    for (const x of [...Object.values(hmiTex), twinTex, tabletTex, ...deskScreens]) x.redraw();
    ctx.invalidate();
  });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: -8.6, z: 4.4, yaw: -1.22, pitch: 0.03 },
    sunAz: Math.PI / 2,
    defaults: { wall: "#e6e4df", floor: "beton", accent: "#C8862F" },
  };
};
