import * as THREE from "three";
import { B, G, M, bake, glow, group, item, mat } from "../kit";
import { shell, gridWindow, door, mount, curtain } from "../architecture";
import { chair, officeChair, roundTable, shelving } from "../furniture";
import { model } from "../models";
import { wallScreen } from "../props";
import { getSituationState, simOf, subscribeSituation } from "../../store";
import { piece, potted, prop } from "./common";
import { lakeTerrace } from "./outside";
import type { RoomBuilder } from "../ctx";
import { mobileWhiteboard, boardView, BOARD_ASPECT, besideBoard } from "../props-board";
import { shelfView } from "../props-shelf";
import {
  bedsideCabinet,
  ceilingHoist,
  controlDesk,
  crashCart,
  handWashStation,
  hospitalBed,
  ivStand,
  manikin,
  monitorOnArm,
  screenStand,
  serviceRobot,
  sub,
  supplyUnit,
  wheelchair,
} from "../props-corporate";
import { drawDebrief, drawMonitor, drawPoster, drawRobotFace, drawSimCtl, drawTele, liveTex, newTex } from "../screens-corporate";

/**
 * 3 – Die Gesundheitsstation der Zukunft (Corporate Education): Simulationszentrum nach dem Vorbild
 * professioneller Skills-Labs. Ostseite: Simulationsraum mit Pflegebett und Patientensimulator,
 * Monitor am Schwenkarm, Deckenversorgung, Infusion, Notfallwagen, Waschplatz, Telemedizin,
 * Pflegeroboter; Fenster zum See. Westseite: Regieraum hinter einem Einwegspiegel (Kamerabilder des
 * Simulationsraums live auf den Monitoren) und Debriefing mit Zeitleiste. Monitor, Telemedizin,
 * Regie und Debriefing zeigen live den Stand aus der Simulation.
 */
export const buildKlinik: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 15;
  const D = 11;
  const H = 3.3;
  const S = { w: W, d: D };
  const winZ = [-2.4, 1.6];
  const sh = shell({
    w: W,
    d: D,
    h: H,
    openings: [...winZ.map((z) => ({ side: "e" as const, at: z, w: 2.6, y0: 0.7, y1: 2.75 })), { side: "s", at: 1.6, w: 1.4, y0: 0, y1: 2.3 }],
    wall: ctx.wall,
    floor: ctx.floor,
    ceiling: mat("#f1f0ec", { surf: "plaster" }),
    wallTile: 3,
  });
  ctx.root.add(sh.group);

  const white = mat("#f2f1ee", { surf: "lacquer" });
  const grey = mat("#c7cbcb", { surf: "lacquer" });
  const dark = mat("#2c3033", { surf: "metal" });
  const steel = mat("#a9b0b4", { surf: "steel" });
  const sage = mat("#8fa38c", { surf: "lacquer" });
  const sageFabric = mat("#8fa38c", { surf: "velvet" });
  const oak = mat("#c9a57a", { surf: "wood" });
  const screenOf = (tex: THREE.Texture, hdr = 1.0) => glow("#ffffff", { map: tex, hdr });

  // Fenster zum See, Tür
  for (const z of winZ) mount(ctx.root, gridWindow(2.6, 2.05, 2, 1, { frame: grey, glass: ctx.glass, bar: 0.05 }), S, "e", z, 0.7);
  mount(ctx.root, door(1.4, 2.3, { frame: grey, leaf: mat("#dcdad4", { surf: "lacquer" }), handle: steel, double: true }), S, "s", 1.6, 0);

  // Decke: Lichtfelder
  for (const [x, z] of [
    [3.6, -3.6],
    [3.6, 0.8],
    [-4.2, 2.8],
    [-4.2, -2.6],
  ] as [number, number][]) {
    const p = group();
    B(p, 1.2, 0.03, 1.2, white, 0, -0.03, 0);
    M(G.plane(1.12, 1.12), ctx.bulb, [0, -0.032, 0], [Math.PI / 2, 0, 0], p, { soft: true, noPick: true });
    ctx.place(item(p, { vocab: "ceiling", block: false, noBlob: true }), x, z, 0, { y: H });
  }
  ctx.lampLight([3.6, 2.7, -3.0]);
  ctx.lampLight([-4.2, 2.7, 2.6]);

  // ── Live-Bildschirme ────────────────────────────────────────────────────
  const sim = () => simOf(getSituationState());
  const monTex = liveTex(1200, 860, (g, w, h) => drawMonitor(sim(), t)(g, w, h));
  const teleTex = liveTex(1600, 1000, (g, w, h) => drawTele(sim(), t)(g, w, h));
  const debTex = liveTex(2000, 1125, (g, w, h) => drawDebrief(sim(), t)(g, w, h));
  const ctlTex = liveTex(960, 540, (g, w, h) => drawSimCtl(sim(), t)(g, w, h));
  const monCopy = liveTex(960, 540, (g, w, h) => drawMonitor(sim(), t)(g, w, h));

  // ── Simulationsraum (Ost) ───────────────────────────────────────────────
  const BX = 3.6;
  const BZ = -D / 2 + 1.2;
  const bedM = { frame: steel, dark, mattress: mat("#3f5f68", { surf: "rubber" }), sheet: mat("#f6f6f3", { surf: "linen" }), blanket: mat("#c9d6d2", { surf: "linen" }), board: mat("#dcd6cb", { surf: "lacquer" }), pillow: mat("#fbfbf9", { surf: "linen" }) };
  const bed = hospitalBed(bedM);
  bed.add(sub(manikin({ skin: mat("#d8b49a", { surf: "plastic" }), gown: mat("#9fb8c6", { surf: "linen" }), dark: mat("#3a2a22") }), "patientSimulator"));
  const bedItem = item(bed, { vocab: "hospitalBed", movable: true, id: "pflegebett" });
  ctx.place(bedItem, BX, BZ, 0);
  ctx.spot("patient", bedItem, { eye: [BX + 1.6, 1.75, BZ + 2.6], look: [BX, 0.85, BZ - 0.3] });

  const mon = item(bake(monitorOnArm(screenOf(monTex.tex, 1.0), { body: grey, dark })), { vocab: "patientMonitor", block: false, noBlob: true });
  mount(ctx.root, mon, S, "n", BX - 1.6, 0, 0.02);
  ctx.spot("monitor", mon, { eye: [BX - 1.45, 1.62, BZ + 0.62], look: [BX - 1.6, 1.62, -D / 2 + 0.6] });

  ctx.place(item(supplyUnit(H, { body: white, dark, o2: mat("#2f8f52"), air: mat("#e8e8e8"), vac: mat("#e2c23a"), steel }), { vocab: "supplyUnit", block: false, noBlob: true }), BX - 3.3, BZ - 0.55, 0);
  ctx.block(BX - 2.65, BZ - 0.75, BX - 2.25, BZ - 0.35, 0);
  ctx.place(item(ivStand(glow("#79c7a0", { hdr: 1.3 }), { steel, dark, pump: white, bag: mat("#e7f0f2", { transparent: true, opacity: 0.7 }) }), { vocab: "infusionPump", movable: true, id: "infusion" }), BX + 0.95, BZ + 0.45, -0.4);
  ctx.place(item(bedsideCabinet({ body: white, top: oak, dark, glass: mat("#dfe8ea", { transparent: true, opacity: 0.45 }) }), { vocab: "bedsideCabinet", movable: true, id: "nachttisch" }), BX + 0.95, BZ - 0.62, 0);
  const hoist = item(bake(ceilingHoist(3.2, H, { rail: grey, body: white, strap: sage })), { vocab: "ceilingHoist", block: false, noBlob: true });
  hoist.position.set(BX, 0, BZ + 0.8);
  ctx.root.add(hoist);
  // Sichtschutzvorhang (zurückgezogen) an der Schiene
  const track = group();
  B(track, 0.04, 0.04, 3.4, steel, BX + 1.45, H - 0.08, BZ + 0.6);
  ctx.root.add(item(bake(track), { vocab: "privacyCurtain", block: false, noBlob: true }));
  const cur = curtain(0.7, H - 0.45, mat("#b9cbc4", { surf: "linen", side: THREE.DoubleSide }), { folds: 6, amp: 0.06, key: "klinik" });
  cur.rotation.y = Math.PI / 2;
  cur.position.set(BX + 1.45, 0.3, BZ + 1.9);
  ctx.root.add(item(cur, { vocab: "privacyCurtain", block: false, noBlob: true }));

  ctx.place(item(crashCart(glow("#7fd0e0", { hdr: 1.2 }), { red: mat("#b8352b", { surf: "lacquer" }), dark, steel, o2: mat("#2f8f52", { surf: "lacquer" }), yellow: mat("#d8b23a", { surf: "lacquer" }) }), { vocab: "crashCart", movable: true, id: "notfallwagen" }), W / 2 - 0.55, -0.4, -Math.PI / 2);
  ctx.place(
    item(handWashStation({ counter: white, basin: mat("#e9eceb", { surf: "ceramic" }), steel, dispenser: grey, gloves: [mat("#7aa6d6"), mat("#8fc0b0"), mat("#c9a0d0")], sharps: mat("#e2c23a", { surf: "plastic" }), lid: mat("#b8352b", { surf: "plastic" }) }), { vocab: "sink" }),
    W / 2 - 1.05,
    -D / 2 + 0.32,
    0,
  );
  const tele = item(screenStand(screenOf(teleTex.tex, 1.0), 0.96, 0.6, { steel, dark }), { vocab: "telemedicine", movable: true, id: "telemedizin" });
  ctx.place(tele, 0.15, -2.2, 1.05);
  ctx.spot("tele", tele, { eye: [2.2, 1.62, -1.54], look: [0.37, 1.5, -2.59] });
  const bot = serviceRobot(glow("#ffffff", { map: newTex(drawRobotFace("#8fc0b0"), 512, 330), hdr: 1.1 }), { body: white, dark, accent: sage });
  ctx.place(item(bot, { vocab: "careRobot", movable: true, id: "pflegeroboter" }), W / 2 - 1.3, 2.9, -1.2);
  ctx.place(item(wheelchair({ frame: steel, seat: mat("#3d4a50", { surf: "leather" }), tire: dark }), { vocab: "wheelchair", movable: true, id: "rollstuhl" }), 5.3, 4.5, -0.6);

  // Bettenleiste hinter dem Bett: Anschlüsse, Leselicht, Rufknopf
  const rail = group();
  B(rail, 2.8, 0.34, 0.09, white, 0, 0, 0);
  B(rail, 2.6, 0.03, 0.095, ctx.bulb, 0, 0.3, 0.003);
  for (const [x, c] of [
    [-0.55, "#2f8f52"],
    [-0.4, "#e8e8e8"],
    [-0.25, "#e2c23a"],
    [0.3, "#d9d6d0"],
    [0.42, "#d9d6d0"],
    [0.6, "#b8352b"],
  ] as [number, string][])
    B(rail, 0.08, 0.08, 0.02, mat(c), x, 0.12, 0.05);
  mount(ctx.root, item(bake(rail), { vocab: "oxygenOutlet", block: false, noBlob: true }), S, "n", BX, 1.25, 0.05);
  // Handlauf / Rammschutz an den Wänden
  const guard = group();
  const gm = mat("#cfc4b4", { surf: "wood" });
  B(guard, W - 0.2, 0.12, 0.04, gm, 0, 0.85, -D / 2 + 0.02);
  B(guard, 0.04, 0.12, D - 0.2, gm, -W / 2 + 0.02, 0.85, 0);
  B(guard, W / 2 - 2.6, 0.12, 0.04, gm, -W / 4 - 1.3, 0.85, D / 2 - 0.02);
  ctx.root.add(item(bake(guard), { vocab: "railing", block: false, noBlob: true }));
  // Aushänge
  const poster = (kind: "abcde" | "sbar" | "hygiene", side: "n" | "e" | "w", u: number, y: number) => {
    const p = group();
    B(p, 0.64, 0.86, 0.015, white, 0, 0, 0);
    M(G.plane(0.6, 0.82), mat("#ffffff", { map: newTex(drawPoster(kind, t), 720, 984) }), [0, 0.43, 0.009], undefined, p);
    mount(ctx.root, item(bake(p), { vocab: "sign", block: false, noBlob: true }), S, side, u, y, 0.01);
  };
  poster("abcde", "e", -0.4, 1.4);
  poster("hygiene", "e", -4.45, 1.2);
  poster("sbar", "w", -3.8, 1.2);
  prop(ctx, "wall_clock", "clock", [BX - 0.1, 2.55, -D / 2 + 0.03], 0, { scale: 1.2 });
  // Kameras für die Aufzeichnung (Ecken)
  for (const [x, z] of [
    [0.6, -D / 2 + 0.3],
    [W / 2 - 0.3, 3.9],
  ] as [number, number][]) {
    const c = group();
    B(c, 0.14, 0.06, 0.14, white, 0, -0.06, 0);
    M(G.sph(0.06, 16, 10), dark, [0, -0.1, 0], undefined, c, { scale: [1, 0.8, 1] });
    ctx.place(item(c, { vocab: "camera", block: false, noBlob: true }), x, z, 0, { y: H });
  }

  // ── Regieraum hinter dem Einwegspiegel (Nordwest) ────────────────────────
  const MX = -0.9;
  const MZ1 = -0.2;
  const part = group();
  const z0 = -D / 2;
  const len = MZ1 - z0;
  B(part, 0.16, 0.9, len, ctx.wall, MX, 0, (z0 + MZ1) / 2);
  B(part, 0.16, H - 2.4 + 0.2, len, ctx.wall, MX, 2.4, (z0 + MZ1) / 2);
  B(part, 0.16, 1.5, 0.5, ctx.wall, MX, 0.9, z0 + 0.25);
  B(part, 0.16, 1.5, 0.5, ctx.wall, MX, 0.9, MZ1 - 0.25);
  B(part, 0.2, 0.05, len - 1.0, grey, MX, 0.88, (z0 + MZ1) / 2);
  // Südwand des Regieraums mit Tür
  const sx0 = -W / 2;
  const dx0 = -2.35;
  const dx1 = -1.15;
  B(part, dx0 - sx0, H + 0.2, 0.16, ctx.wall, (sx0 + dx0) / 2, 0, MZ1);
  B(part, MX + 0.08 - dx1, H + 0.2, 0.16, ctx.wall, (MX + 0.08 + dx1) / 2, 0, MZ1);
  B(part, dx1 - dx0, H - 2.25 + 0.2, 0.16, ctx.wall, (dx0 + dx1) / 2, 2.25, MZ1);
  ctx.root.add(item(bake(part), { vocab: "wall", block: false, noBlob: true }));
  const mirror = mat("#1f272b", { surf: "mirror", side: THREE.DoubleSide });
  const mir = group();
  M(G.plane(len - 1.0, 1.5), mirror, [MX, 1.65, (z0 + MZ1) / 2], [0, Math.PI / 2, 0], mir, { noShadow: true });
  ctx.root.add(item(mir, { vocab: "oneWayMirror", block: false, noBlob: true }));
  ctx.block(MX - 0.1, z0, MX + 0.1, MZ1, 0);
  ctx.block(sx0, MZ1 - 0.1, dx0, MZ1 + 0.1, 0);
  ctx.block(dx1, MZ1 - 0.1, MX + 0.1, MZ1 + 0.1, 0);
  ctx.plan({ x0: sx0, z0, x1: MX, z1: MZ1, kind: "stage" });
  // Kamerabilder aus dem Simulationsraum
  const feedA = ctx.feed({ eye: [0.7, H - 0.15, -D / 2 + 0.4], look: [BX, 0.7, BZ + 0.2], fov: 52 }, 640, 360);
  const feedB = ctx.feed({ eye: [W / 2 - 0.35, H - 0.15, 3.8], look: [BX, 0.7, BZ], fov: 46 }, 640, 360);
  const desk = controlDesk([screenOf(feedA, 0.95), screenOf(feedB, 0.95), screenOf(monCopy.tex, 0.95), screenOf(ctlTex.tex, 0.95)], { top: mat("#3a3d40", { surf: "lacquer" }), body: grey, dark });
  const deskItem = item(desk, { vocab: "controlRoom" });
  ctx.place(deskItem, MX - 0.75, (z0 + MZ1) / 2, -Math.PI / 2);
  for (const dz of [-0.75, 0.75]) ctx.place(item(officeChair({ seat: mat("#3a3d40", { surf: "velvet" }), frame: dark }), { vocab: "officeChair", movable: true, id: `regie-${dz}` }), MX - 1.85, (z0 + MZ1) / 2 + dz, Math.PI / 2);
  ctx.place(item(shelving(1.2, 1.9, 0.4, { frame: grey, rows: 5, seed: 71, decor: sage }), { vocab: "shelf" }), -W / 2 + 0.3, -3.3, Math.PI / 2);
  ctx.lampLight([-4.0, 2.6, -2.8]);

  // ── Debriefing (Südwest) ────────────────────────────────────────────────
  const deb = item(bake(wallScreen(2.6, 1.46, debTex.tex, { bezel: dark })), { vocab: "debriefing", block: false, noBlob: true });
  mount(ctx.root, deb, S, "w", 2.9, 0.95, 0.03);
  ctx.spot("debrief", deb, { eye: [-3.6, 1.62, 2.9], look: [-W / 2, 1.68, 2.9], fit: { w: 2.7, h: 1.55, max: 4.2 } });
  ctx.place(item(roundTable(0.8, 0.74, { top: oak, base: dark }), { vocab: "roundTable", movable: true, id: "debrief-tisch" }), -4.4, 2.9, 0);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.15 + (i / 5) * Math.PI * 1.7;
    ctx.place(item(chair({ frame: dark, seat: sageFabric }), { vocab: "chair", movable: true, id: `debrief-stuhl-${i}` }), -4.4 + Math.cos(a) * 1.1, 2.9 + Math.sin(a) * 1.1, -a - Math.PI / 2);
  }
  const notes = group();
  B(notes, 0.21, 0.004, 0.297, mat("#fbf8f2", { surf: "paper" }), 0, 0, 0);
  ctx.place(item(notes, { vocab: "patientRecord", block: false, noBlob: true }), -4.2, 2.7, 0.3, { y: 0.74 });
  ctx.place(item(potted("calathea_orbifolia_01", 0, { w: 0.42, h: 0.4, scale: 1.1 }), { vocab: "plant", movable: true, id: "debrief-pflanze" }), -W / 2 + 0.45, 5.0, 0.4);
  piece(ctx, "modern_arm_chair_01", { vocab: "armchair", movable: true, id: "angehoerige" }, 6.0, -3.4, -1.9, { tint: ctx.accent });

  // Whiteboard und Regal (Debriefing)
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT), { frame: mat("#c9ccce"), dark }), { vocab: "whiteboard" });
  ctx.place(wb, -1.7, 4.4, -0.35);
  ctx.spot("whiteboard", wb, boardView(-1.7, 4.4, -0.35));
  const [shX, shZ] = besideBoard(-1.7, 4.4, -0.35, 1.65);
  const shelf = item(shelving(1.2, 1.9, 0.4, { frame: white, rows: 5, seed: 64, decor: sage }), { vocab: "shelf" });
  ctx.place(shelf, shX, shZ, -0.35);
  ctx.spot("shelf", shelf, shelfView(shX, shZ, -0.35));
  ctx.place(item(potted("pachira_aquatica_01", 1, { w: 0.5, h: 0.46, scale: 1.3 }), { vocab: "plant", movable: true, id: "eingang-pflanze" }), 3.2, 5.0, 0.2);
  ctx.place(item(model("binder_notebook", { scale: 1.2 }), { vocab: "patientRecord", block: false, noBlob: true }), BX + 0.95, BZ - 0.62, 0.4, { y: 0.805 });

  // Lenguini neben dem Bett
  ctx.tutor({ x: BX + 1.35, z: BZ + 2.3, ry: -0.75, pose: "stand", prop: "clipboard" });

  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: W / 2 - 0.35, z1: D / 2 - 0.35, level: 0, y: 0 });

  // Aussicht: Seeterrasse vor den Fenstern
  lakeTerrace(ctx, W / 2);

  // ── Live ────────────────────────────────────────────────────────────────
  let shown = JSON.stringify(sim());
  const off = subscribeSituation(() => {
    if (!ctx.alive()) return off();
    const k = JSON.stringify(sim());
    if (k === shown) return;
    shown = k;
    for (const x of [monTex, teleTex, debTex, ctlTex, monCopy]) x.redraw();
    ctx.invalidate();
  });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 0.2, z: 1.3, yaw: -0.6, pitch: -0.05 },
    sunAz: 0,
    far: 1900,
    fog: { color: "#e2e8ea", near: 160, far: 1650, byMood: { abend: "#efc7a6", nacht: "#232a45" } },
    defaults: { wall: "#eef0ec", floor: "beton", accent: "#8FA38C" },
  };
};
