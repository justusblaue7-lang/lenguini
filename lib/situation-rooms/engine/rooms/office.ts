import * as THREE from "three";
import { B, G, M, bake, glow, group, item, mat } from "../kit";
import { shell, gridWindow, door, mount } from "../architecture";
import { barStool, coffeeTable, linearPendant, officeChair, shelving, table } from "../furniture";
import { model } from "../models";
import { confPhone, cup, espresso, kitchenIsland, laptop, sheet, wallScreen } from "../props";
import { canvasTex, wovenRug, SANS } from "../textures";
import { getSituationState, subscribeSituation, flowOf } from "../../store";
import { piece, potted, prop } from "./common";
import { skyDome, clearGlass, BERLIN_VIEW, OUTSIDE_DEF } from "./outside";
import { backdrop } from "../backdrop";
import type { RoomBuilder } from "../ctx";
import { mobileWhiteboard, boardView, BOARD_ASPECT } from "../props-board";
import { shelfView } from "../props-shelf";
import { armMonitor, baffles, glassPartition, headset, keyboardSet, lockers, phoneBooth, printerBox, serviceRobot, standingDesk, sub } from "../props-corporate";
import { drawAgents, drawFlow, drawRobotFace, drawRoadmap, drawVideo, drawWorldClock, liveTex, newTex } from "../screens-corporate";

/**
 * 1 – Das Büro 2035 (Corporate Education): offene Bürofläche hinter einer Glasfassade zur Spree.
 * Nordwand: Workflow-Wand (zeigt live den Ablauf aus dem Workflow-Panel), Weltzeituhr, Agenten-
 * Cockpit; Nordost: gläserner Meetingraum mit Video-Wand; dazu Stehtische (frei verschiebbar),
 * Telefonkabinen, Schließfächer, Teeküche mit Serviceroboter und eine Lounge. Lenguini steht an
 * der Workflow-Wand.
 */
export const buildOffice: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 16;
  const D = 12;
  const H = 3.7;
  const S = { w: W, d: D };
  const panels = [-4.8, -2.4, 0, 2.4, 4.8];
  const sh = shell({
    w: W,
    d: D,
    h: H,
    openings: [...panels.map((z) => ({ side: "w" as const, at: z, w: 2.3, y0: 0.05, y1: 3.45 })), { side: "s", at: 1.6, w: 1.2, y0: 0, y1: 2.4 }],
    wall: ctx.wall,
    floor: ctx.floor,
    ceiling: mat("#e4e1db", { surf: "plaster" }),
    wallTile: 3,
  });
  ctx.root.add(sh.group);

  const black = mat("#262423");
  const steel = mat("#3a3836", { surf: "metal" });
  const oak = mat("#c9a27a", { surf: "wood" });
  const white = mat("#f4f2ee");
  const cream = mat("#ece4d6");
  const petrol = mat("#2f6f73");
  const sage = mat("#7d8f7a", { surf: "velvet" });
  const felt = mat("#4d5a55", { surf: "teddy" });
  const glassM = mat("#dfe8ea", { transparent: true, opacity: 0.2, side: THREE.DoubleSide });
  const screenOf = (tex: THREE.Texture, hdr = 0.95) => glow("#ffffff", { map: tex, hdr });
  const lampM = { body: black, bulb: ctx.bulb, cord: black };

  // Glasfassade West (zur Spree)
  for (const z of panels) mount(ctx.root, gridWindow(2.3, 3.4, 2, 3, { frame: black, glass: ctx.glass, bar: 0.04 }), S, "w", z, 0.05);
  mount(ctx.root, door(1.2, 2.4, { frame: black, leaf: oak, handle: steel }), S, "s", 1.6, 0);

  // Decke: Akustik-Baffeln über den Arbeitsplätzen, Lichtbänder
  const baf = bake(item(baffles(9, 3.6, { felt: mat("#6b746d", { surf: "teddy" }), wire: black, gap: 0.42 }), { vocab: "acousticPanel", block: false, noBlob: true }));
  baf.position.set(-3.8, H, 0.4);
  ctx.root.add(baf);
  for (const [x, z] of [
    [-5.6, -3.2],
    [-1.6, -2.6],
    [-3.8, 3.2],
    [5.6, 3.6],
  ] as [number, number][])
    ctx.place(item(linearPendant(2.2, 0.9, lampM), { vocab: "pendantLamp", block: false, noBlob: true }), x, z, 0, { y: H });
  ctx.lampLight([-3.8, 2.6, 0.4]);
  ctx.lampLight([5.6, 2.6, 3.6]);

  // ── Nordwand: Workflow-Wand (live), Weltzeituhr, Agenten-Cockpit ─────────
  const flowKey = () => JSON.stringify(flowOf(getSituationState()));
  let shownFlow = flowKey();
  const flowTex = liveTex(2400, 1000, (g, w, h) => drawFlow(flowOf(getSituationState()), t)(g, w, h));
  const flowWall = item(bake(wallScreen(4.6, 2.0, flowTex.tex, { bezel: black })), { vocab: "workflowWall", block: false, noBlob: true });
  mount(ctx.root, flowWall, S, "n", -1.6, 0.6, 0.02);
  ctx.spot("workflow", flowWall, { eye: [-1.6, 1.6, -1.6], look: [-1.6, 1.62, -D / 2], fit: { w: 4.7, h: 2.1, max: 5.4 } });
  const off = subscribeSituation(() => {
    if (!ctx.alive()) return off();
    const k = flowKey();
    if (k === shownFlow) return;
    shownFlow = k;
    flowTex.redraw();
    ctx.invalidate();
  });
  const clock = group();
  B(clock, 2.7, 0.42, 0.05, black, 0, 0, 0);
  M(G.plane(2.62, 0.36), screenOf(newTex(drawWorldClock(), 1600, 220), 1.0), [0, 0.21, 0.026], undefined, clock, { soft: true });
  mount(ctx.root, item(bake(clock), { vocab: "worldClock", block: false, noBlob: true }), S, "n", -1.6, 2.92, 0.02);

  const agents = item(bake(wallScreen(2.0, 1.12, newTex(drawAgents(t), 1600, 900), { bezel: black })), { vocab: "agentDashboard", block: false, noBlob: true });
  mount(ctx.root, agents, S, "n", 2.0, 1.2, 0.02);
  ctx.spot("agenten", agents, { eye: [2.0, 1.62, -3.3], look: [2.0, 1.75, -D / 2], fit: { w: 2.1, h: 1.2, max: 3.4 } });
  const consoleDesk = standingDesk(1.7, 0.55, { top: white, frame: black, h: 1.05 });
  consoleDesk.add(sub(keyboardSet({ body: mat("#2e2c2b") }), "keyboard"));
  consoleDesk.children[consoleDesk.children.length - 1].position.set(0, 1.05, 0.05);
  ctx.place(item(consoleDesk, { vocab: "standingDesk" }), 2.0, -D / 2 + 0.42, 0);

  // ── Strategietisch mit Roadmap (Nordwest, am Fenster) ────────────────────
  const strat = standingDesk(2.0, 1.0, { top: oak, frame: black, h: 1.02 });
  const road = group();
  sheet(road, 0.84, 0.52, newTex(drawRoadmap(t), 1600, 1000), 0, 0, 0, 0);
  strat.add(road);
  road.position.set(-0.15, 1.02, 0.05);
  const tab = sub(laptop(newTex(drawAgents(t), 800, 450), { body: mat("#c9c4bc") }), "tablet");
  tab.scale.set(0.8, 0.8, 0.8);
  tab.position.set(0.68, 1.02, 0.12);
  tab.rotation.y = -0.4;
  strat.add(tab);
  const stratItem = item(strat, { vocab: "roadmap", movable: true, id: "strategietisch" });
  ctx.place(stratItem, -5.6, -3.7, 0);
  ctx.spot("roadmap", stratItem, { eye: [-4.7, 2.1, -2.35], look: [-5.75, 1.02, -3.65] });
  const stool = item(barStool({ shell: white, frame: black, h: 0.74 }), { vocab: "stool", movable: true, id: "hocker-a" });
  ctx.place(stool, -6.4, -2.9, 0.4, { bake: true });
  const stool2 = stool.clone();
  stool2.userData.item = { ...stool.userData.item, id: "hocker-b" };
  ctx.place(stool2, -4.8, -2.9, -0.3, { bake: false });

  // ── Arbeitsplätze: vier Stehtische (einzeln verschiebbar) ────────────────
  const docTex = (seed: number, dark = false) =>
    canvasTex(
      960,
      540,
      (g, w, h) => {
        g.fillStyle = dark ? "#151b1e" : "#f6f4ef";
        g.fillRect(0, 0, w, h);
        g.fillStyle = dark ? "#2f6f73" : "#2f6f73";
        g.fillRect(0, 0, w, 46);
        g.font = `600 24px ${SANS}`;
        g.fillStyle = "#ffffff";
        g.fillText(["Atlas · Angebote", "Atlas · Planung", "Atlas · Kunden", "Atlas · Daten"][seed % 4], 24, 31);
        for (let i = 0; i < 9; i++) {
          g.fillStyle = dark ? "rgba(238,242,240,0.18)" : "rgba(28,18,12,0.12)";
          g.fillRect(40, 90 + i * 46, (w - 80) * (0.4 + ((seed * 7 + i * 13) % 10) / 18), 16);
        }
        g.fillStyle = "#c65220";
        g.fillRect(w - 260, 110, 200, 160);
      },
      { wrap: false },
    );
  const desks: [number, number, number][] = [
    [-5.0, -0.4, Math.PI],
    [-3.2, -0.4, Math.PI],
    [-5.0, 0.62, 0],
    [-3.2, 0.62, 0],
  ];
  desks.forEach(([x, z, ry], i) => {
    const d = standingDesk(1.6, 0.8, { top: i % 2 ? oak : white, frame: black, h: i === 1 ? 1.05 : 0.74 });
    const top = i === 1 ? 1.05 : 0.74;
    const mon = sub(armMonitor(0.62, 0.36, screenOf(docTex(i, i === 2)), { body: mat("#2b2a29") }), "monitor");
    mon.position.set(0.15, top, -0.3);
    d.add(mon);
    const kb = sub(keyboardSet({ body: mat("#dedbd5") }), "keyboard");
    kb.position.set(0.1, top, 0.08);
    d.add(kb);
    if (i % 2 === 0) {
      const hs = sub(headset({ body: black, pad: felt }), "headset");
      hs.position.set(-0.55, top, 0.05);
      hs.rotation.y = 0.4;
      d.add(hs);
    } else {
      const dock = sub(group(), "dockingStation");
      B(dock, 0.18, 0.03, 0.08, mat("#2b2a29"), 0, 0, 0);
      dock.position.set(-0.5, top, -0.15);
      d.add(dock);
    }
    if (i === 3) {
      const vr = sub(group(), "vrHeadset");
      B(vr, 0.19, 0.09, 0.1, mat("#efedea"), 0, 0.0, 0);
      B(vr, 0.17, 0.07, 0.012, mat("#1c1c1c"), 0, 0.01, 0.052);
      vr.position.set(-0.55, top, 0.1);
      vr.rotation.y = -0.3;
      d.add(vr);
    }
    if (i === 0) {
      const badge = sub(group(), "idBadge");
      B(badge, 0.055, 0.004, 0.085, mat("#f4f2ee"), 0, 0, 0);
      B(badge, 0.055, 0.0045, 0.02, petrol, 0, 0, -0.03);
      badge.position.set(-0.3, top, 0.22);
      badge.rotation.y = 0.5;
      d.add(badge);
    }
    ctx.place(item(d, { vocab: "standingDesk", movable: true, id: `stehtisch-${i}` }), x, z, ry);
    const cz = ry === 0 ? z + 0.72 : z - 0.72;
    if (i !== 1) ctx.place(item(officeChair({ seat: i === 2 ? petrol : mat("#b9b3aa"), frame: black }), { vocab: "officeChair", movable: true, id: `buerostuhl-${i}` }), x + 0.05, cz, ry + Math.PI + (i - 1.5) * 0.2);
  });
  prop(ctx, "potted_plant_04", "plant", [-4.1, 0.74, 0.12], 0.3, { scale: 1.1 });

  // ── Gläserner Meetingraum (Nordost) mit Video-Wand ───────────────────────
  const mx0 = 3.2;
  const mz1 = -1.6;
  const pw = glassPartition(mz1 + D / 2, H, { frame: black, glass: glassM });
  pw.rotation.y = Math.PI / 2;
  pw.position.set(mx0, 0, (-D / 2 + mz1) / 2);
  ctx.root.add(item(bake(pw), { vocab: "glassWall", block: false, noBlob: true }));
  const ps = glassPartition(W / 2 - mx0, H, { frame: black, glass: glassM, door: 0 });
  ps.position.set((mx0 + W / 2) / 2, 0, mz1);
  ctx.root.add(item(bake(ps), { vocab: "glassWall", block: false, noBlob: true }));
  ctx.block(mx0 - 0.08, -D / 2, mx0 + 0.08, mz1, 0);
  ctx.block(mx0 + 1.6, mz1 - 0.08, W / 2, mz1 + 0.08, 0);
  ctx.plan({ x0: mx0, z0: -D / 2, x1: W / 2, z1: mz1, kind: "stage" });
  const video = item(bake(wallScreen(2.3, 1.3, newTex(drawVideo(t), 1920, 1080), { bezel: black })), { vocab: "videoConference", block: false, noBlob: true });
  mount(ctx.root, video, S, "e", -3.8, 0.92, 0.02);
  ctx.spot("hybrid", video, { eye: [4.25, 1.55, -3.8], look: [W / 2, 1.58, -3.8], fit: { w: 2.4, h: 1.4, max: 3.6 } });
  const cam = group();
  B(cam, 0.62, 0.07, 0.08, mat("#1f1f1f"), 0, 0, 0.04);
  M(G.plane(0.1, 0.04), glow("#20343a"), [0, 0.035, 0.081], undefined, cam);
  mount(ctx.root, item(bake(cam), { vocab: "conferenceCamera", block: false, noBlob: true }), S, "e", -3.8, 2.3, 0.02);
  ctx.place(item(table(2.4, 1.1, 0.74, { top: oak, legs: black, style: "steel" }), { vocab: "conferenceTable", movable: true, id: "meetingtisch" }), 5.6, -3.8, 0);
  ctx.place(item(confPhone({ body: mat("#2b2a29") }), { vocab: "speakerphone", block: false, noBlob: true }), 5.6, -3.8, 0, { y: 0.74 });
  for (const [z, ry] of [
    [-4.6, 0],
    [-3.0, Math.PI],
  ] as [number, number][])
    for (const dx of [-0.6, 0.6])
      ctx.place(item(officeChair({ seat: sage, frame: black }), { vocab: "officeChair", movable: true, id: `meeting-${z}-${dx}` }), 5.6 + dx, z, ry);
  ctx.place(item(laptop(null, { body: mat("#c9c4bc") }), { vocab: "laptop", block: false, noBlob: true }), 5.1, -3.5, 2.8, { y: 0.74 });
  ctx.place(item(potted("calathea_orbifolia_01", 0, { w: 0.42, h: 0.4, scale: 1.1 }), { vocab: "plant", movable: true, id: "meeting-pflanze" }), 7.4, -5.4, 0.4);
  ctx.lampLight([5.6, 2.8, -3.8]);

  // ── Teeküche mit Serviceroboter (Ostwand) ────────────────────────────────
  ctx.place(item(kitchenIsland(2.4, { body: white, top: mat("#d9d4cb", { surf: "stone" }) }), { vocab: "kitchenette" }), W / 2 - 0.5, 0.9, Math.PI / 2);
  ctx.place(item(espresso({ body: mat("#2b2a29"), metal: steel }), { vocab: "coffeeMachine", block: false, noBlob: true }), W / 2 - 0.42, 0.3, -Math.PI / 2, { y: 0.92 });
  const cups = group();
  cup(cups, 0, 0, 0, cream);
  cup(cups, 0.14, 0, 0.06, white);
  cup(cups, 0.27, 0, -0.02, cream);
  ctx.place(item(cups, { vocab: "cup", block: false, noBlob: true }), W / 2 - 0.55, 1.35, 0, { y: 0.92 });
  const bot = serviceRobot(glow("#ffffff", { map: newTex(drawRobotFace(), 512, 330), hdr: 1.1 }), { body: mat("#eeeae4"), dark: mat("#2b2a29"), accent: petrol });
  ctx.place(item(bot, { vocab: "serviceRobot", movable: true, id: "serviceroboter" }), 6.0, 1.6, -1.0);

  // ── Lounge (Südost) mit Lenguini-Sessel ─────────────────────────────────
  const rug = group();
  M(G.plane(4.4, 3.2), mat("#ffffff", { map: wovenRug("#d8d2c4", "#7d8f7a", 6), surf: "rug" }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), 6.0, 4.0, Math.PI / 2);
  const couch = model("sofa_02", { tint: petrol, scale: [1.3, 1.1, 1.15] });
  couch.add(model("throw_pillows_01", { part: 0, tint: cream, x: -0.8, y: 0.5, z: 0.02, rot: [-0.32, 0.4, 0.06], scale: 0.95 }));
  couch.add(model("throw_pillows_01", { part: 1, tint: ctx.accent, x: 0.82, y: 0.5, z: 0.02, rot: [-0.32, -0.35, -0.08], scale: 0.95 }));
  ctx.place(item(couch, { vocab: "sofa", movable: true, id: "sofa" }), W / 2 - 0.62, 4.0, -Math.PI / 2);
  piece(ctx, "modern_arm_chair_01", { vocab: "armchair", movable: true, id: "sessel-1" }, 4.7, 3.0, 2.2, { tint: ctx.accent });
  piece(ctx, "modern_arm_chair_01", { vocab: "armchair", movable: true, id: "sessel-2" }, 4.7, 5.0, 1.0, { tint: ctx.accent });
  ctx.place(item(coffeeTable(0.42, 0.42, { top: oak, base: black }), { vocab: "coffeeTable", movable: true, id: "couchtisch" }), 5.9, 4.0, 0);
  prop(ctx, "ceramic_vase_01", "vase", [5.95, 0.42, 3.95], 0.3, { scale: 0.8 });
  ctx.place(item(potted("pachira_aquatica_01", 1, { w: 0.55, h: 0.5, scale: 1.45 }), { vocab: "plant", movable: true, id: "lounge-pflanze" }), 7.5, 5.4, 0.6);
  // Vertikaler Garten an der Ostwand
  const moss = group();
  B(moss, 2.4, 2.2, 0.12, mat("#3f5a37", { surf: "teddy" }), 0, 0, 0);
  B(moss, 2.5, 0.06, 0.16, oak, 0, 2.2, 0);
  B(moss, 2.5, 0.06, 0.16, oak, 0, -0.06, 0);
  mount(ctx.root, item(bake(moss), { vocab: "greenWall", block: false, noBlob: true }), S, "e", 4.0, 0.75, 0.02);

  // ── Südwand: Telefonkabinen, Schließfächer, Drucker ───────────────────────
  const boothM = { shell: mat("#e9e6e0"), felt: mat("#7d8f7a", { surf: "teddy" }), glass: glassM, light: ctx.bulb, seat: petrol, frame: black };
  ctx.place(item(phoneBooth(boothM), { vocab: "phoneBooth", movable: true, id: "kabine-1" }), -6.6, 5.35, Math.PI);
  ctx.place(item(phoneBooth({ ...boothM, felt: mat("#b4623a", { surf: "teddy" }) }), { vocab: "phoneBooth", movable: true, id: "kabine-2" }), -5.3, 5.35, Math.PI);
  mount(ctx.root, item(bake(lockers(6, 4, { body: mat("#dcd7ce"), door: mat("#ece8e1"), screen: glow("#9fd3c7", { hdr: 1.2 }) })), { vocab: "locker", block: true, noBlob: true }), S, "s", -1.6, 0, 0.27);
  ctx.block(-2.95, D / 2 - 0.55, -0.25, D / 2, 0);
  ctx.place(item(printerBox({ body: mat("#e8e6e2"), dark: mat("#2b2a29"), screen: glow("#5fa3a6", { hdr: 1.1 }) }), { vocab: "printer", movable: true, id: "drucker" }), 0.25, 5.45, Math.PI);

  // Whiteboard und Bücherregal (zwischen Arbeitsplätzen und Lounge)
  // Whiteboard im Meetingraum, Bücherregal hinter dem Strategietisch
  const wbRy = -Math.PI / 2 - 0.35;
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT), { frame: mat("#c9ccce"), dark: black }), { vocab: "whiteboard", movable: true, id: "whiteboard" });
  ctx.place(wb, 7.2, -2.45, wbRy);
  ctx.spot("whiteboard", wb, boardView(7.2, -2.45, wbRy));
  const shelf = item(shelving(1.6, 2.0, 0.4, { frame: oak, rows: 5, seed: 81, decor: cream }), { vocab: "shelf" });
  ctx.place(shelf, -5.6, -D / 2 + 0.25, 0);
  ctx.spot("shelf", shelf, shelfView(-5.6, -D / 2 + 0.25, 0));
  // Stand-up-Tisch in der Mitte (Team-Runde)
  const huddle = standingDesk(1.9, 0.9, { top: oak, frame: black, h: 1.05 });
  const notes = group();
  for (let i = 0; i < 6; i++) B(notes, 0.075, 0.002, 0.075, mat(i % 3 ? "#f3e7a1" : "#f2a56b"), -0.5 + i * 0.17, 0, (i % 2) * 0.1);
  notes.position.set(0, 1.05, 0.05);
  huddle.add(sub(notes, "stickyNote"));
  ctx.place(item(huddle, { vocab: "standingDesk", movable: true, id: "standup-tisch" }), 1.3, 0.4, 0.35);
  for (const [dx, dz, id] of [
    [-0.2, 0.95, "hocker-c"],
    [0.9, 0.85, "hocker-d"],
  ] as [number, number, string][]) {
    const st = stool.clone();
    st.userData.item = { ...stool.userData.item, id };
    ctx.place(st, 1.3 + dx, 0.4 + dz, 0.3, { bake: false });
  }
  ctx.place(item(potted("pachira_aquatica_01", 0, { w: 0.46, h: 0.44, scale: 1.3 }), { vocab: "plant", movable: true, id: "mitte-pflanze" }), 2.7, -0.9, 0.4);

  // Pflanzen
  ctx.place(item(potted("pachira_aquatica_01", 0, { w: 0.5, h: 0.46, scale: 1.35 }), { vocab: "plant", movable: true, id: "fenster-pflanze" }), -7.35, 5.3, 0);
  ctx.place(item(potted("fern_02", 0, { w: 0.42, h: 0.42, scale: 1.2 }), { vocab: "plant", movable: true, id: "farn" }), -7.35, -5.35, 0.5);

  // Lenguini an der Workflow-Wand
  ctx.tutor({ x: -3.95, z: -4.55, ry: 0.55, pose: "stand", prop: "clipboard" });

  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });

  // Aussicht: Berlin an der Spree
  skyDome(ctx);
  const kai = group();
  B(kai, 1.5, 0.22, 26, mat("#8b867d", { surf: "stone" }), -W / 2 - 1.05, -0.3, 0);
  B(kai, 0.3, 1.6, 26, mat("#6f6a62", { surf: "stone" }), -W / 2 - 1.9, -1.7, 0);
  ctx.root.add(item(bake(kai), { vocab: "floor", block: false, noBlob: true }));
  backdrop(ctx, { ...BERLIN_VIEW, groundRect: [-78, -110, -W / 2 - 0.3, 110] });
  clearGlass(ctx);

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 3.1, z: 5.2, yaw: 0.6, pitch: -0.05 },
    sunAz: Math.PI,
    ...OUTSIDE_DEF,
    defaults: { wall: "#efece6", floor: "eiche", accent: "#2F6F73" },
  };
};
