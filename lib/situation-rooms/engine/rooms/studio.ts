import * as THREE from "three";
import { B, C, G, M, bake, group, item, mat, glow, rod, tube, trackMat, worldUV, type V3 } from "../kit";
import { model } from "../models";
import { piece, prop, potted } from "./common";
import { cup, picture, sheet, globe, globeTexture } from "../props";
import { quillAndInk } from "../props-attic";
import { canvasTex, rng, wovenRug, SANS, SERIF } from "../textures";
import { scanSurface } from "../surfaces";
import {
  standLight,
  fresnel,
  cStand,
  sandbag,
  appleBox,
  vFlat,
  cinemaCamera,
  dollyTrack,
  cameraDolly,
  jibCrane,
  boomMic,
  monitorCart,
  directorsChair,
  chairLabelTex,
  makeupStation,
  costumeRack,
  foldingScreen,
  flightCase,
  cableDrum,
  scriptCoverTexture,
  slateTexture,
  slate,
  slateStripes,
  scriptStack,
} from "../props-studio";
import type { RoomBuilder } from "../ctx";
import { STORY_WALL, storyWall } from "../walls";
import { mobileWhiteboard, boardView, BOARD_ASPECT, besideBoard } from "../props-board";
import { roomShelf, shelfView } from "../props-shelf";
import { skyDome } from "./outside";
import { duomoPlate, hills, roofMats, roofscape } from "./florence";

/**
 * E – Der nächste Netflix-Hit: Drehtag auf einer Dachterrasse mitten in Florenz. Im Norden stehen
 * Domkuppel und Campanile über den Ziegeldächern. Auf der Terrasse hat das Szenenbild die
 * „Dachstube des Kartografen“ gebaut – drei Kulissenwände auf einem Podest, die Rückwand mit zwei
 * Arkaden: Durch die linke sieht die Kamera den Campanile, durch die rechte die Kuppel. Von hinten
 * zeigen die Wände Sperrholz, Streben und Sandsäcke.
 * Davor: Kamera auf Schienen, Kran, Tonangel, Scheinwerfer auf Ständern, zwei HMI auf einem
 * Gerüstturm, ein Seidenrahmen über dem Set. Unter einem Pavillon die Video Village (Lenguini im
 * Regiestuhl, Monitore mit dem echten Kamerabild), am Rand Ausstattungstisch mit Bauplänen und
 * Modell, Bauecke mit Sperrholz und Kappsäge, Maske und Kostüm, Verpflegung an der Treppentür.
 */

type Mat = THREE.Material;

/** Kein Schattenwurf für eine ganze Gruppe (Rigging über den Lichtquellen). */
function noShadows(g: THREE.Object3D) {
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });
}

/**
 * Kulissenwand mit Rundbögen: Putz vorn (dicke Laibung), Pietra-serena-Pilaster, Bogenrahmen und
 * Gebälk, in den Bögen eine Brüstung mit Balustern. Hinten Sperrholz, Rahmenhölzer, Streben mit
 * Sandsäcken. Ursprung unten mittig, Vorderseite +z.
 */
type Arch = { x: number; w: number; sill: number; spring: number; rail?: number };

/** Wandfläche w × h mit Rundbogen-Öffnungen (Shape für Extrusion) */
function archShape(w: number, h: number, arches: Arch[]) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.closePath();
  for (const a of arches) {
    const r = a.w / 2;
    const hole = new THREE.Path();
    hole.moveTo(a.x - r, a.sill);
    hole.lineTo(a.x + r, a.sill);
    hole.lineTo(a.x + r, a.spring);
    hole.absarc(a.x, a.spring, r, 0, Math.PI, false);
    hole.lineTo(a.x - r, a.sill);
    s.holes.push(hole);
  }
  return s;
}

function archFlat(w: number, h: number, arches: Arch[], o: { plaster: Mat; stone: Mat; back: Mat; frame: Mat; bag: Mat; strap: Mat }) {
  const g = group();
  const s = archShape(w, h, arches);
  const front = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 28 });
  M(front, o.plaster, [0, 0, -0.16], undefined, g);
  const back = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 28 });
  M(back, o.back, [0, 0, -0.32], undefined, g);
  // Steinrahmen um die Bögen, Brüstung mit Balustern
  for (const a of arches) {
    const r = a.w / 2;
    const ring = new THREE.Shape();
    ring.absarc(0, 0, r + 0.16, 0, Math.PI, false);
    ring.lineTo(-r, 0);
    ring.absarc(0, 0, r, Math.PI, 0, true);
    ring.lineTo(r + 0.16, 0);
    M(new THREE.ExtrudeGeometry(ring, { depth: 0.05, bevelEnabled: false, curveSegments: 28 }), o.stone, [a.x, a.spring, 0], undefined, g);
    for (const sx of [-1, 1]) B(g, 0.16, a.spring - a.sill, 0.05, o.stone, a.x + sx * (r + 0.08), a.sill, 0.025);
    // Kämpfer
    for (const sx of [-1, 1]) B(g, 0.24, 0.07, 0.08, o.stone, a.x + sx * (r + 0.08), a.spring - 0.07, 0.03);
    if (a.rail) {
      // Brüstung in der Öffnung: Sockel, Baluster, Handlauf
      const hb = a.rail - a.sill - 0.17;
      B(g, a.w, 0.08, 0.22, o.stone, a.x, a.sill, -0.08);
      const n = Math.max(3, Math.round(a.w / 0.22));
      for (let k = 0; k < n; k++) {
        const x = a.x - r + (k + 0.5) * (a.w / n);
        M(G.lathe("set-baluster", [[0.0, 0], [0.05, 0], [0.05, 0.05], [0.032, 0.08], [0.06, 0.32], [0.03, 0.5], [0.045, 0.54], [0.045, 0.58], [0.0, 0.58]], 12), o.stone, [x, a.sill + 0.08, -0.08], undefined, g, { scale: [1, hb / 0.58, 1] });
      }
      B(g, a.w + 0.08, 0.09, 0.26, o.stone, a.x, a.rail - 0.09, -0.08);
    }
  }
  // Pilaster zwischen den Bögen und an den Enden, Gebälk oben
  const xs = [-w / 2 + 0.2, w / 2 - 0.2];
  for (let i = 0; i + 1 < arches.length; i++) xs.push((arches[i].x + arches[i + 1].x) / 2);
  for (const x of xs) {
    B(g, 0.3, h - 0.55, 0.05, o.stone, x, 0.12, 0.025);
    B(g, 0.38, 0.12, 0.09, o.stone, x, 0, 0.045);
    B(g, 0.4, 0.1, 0.1, o.stone, x, h - 0.52, 0.05);
  }
  B(g, w, 0.24, 0.07, o.stone, 0, h - 0.42, 0.035);
  B(g, w + 0.06, 0.09, 0.14, o.stone, 0, h - 0.1, 0.06);
  B(g, w, 0.12, 0.03, o.stone, 0, 0, 0.015);
  // Rückseite: Rahmen, Streben, Sandsäcke
  const t = 0.32;
  B(g, w, 0.06, 0.06, o.frame, 0, 0, -t + 0.03);
  B(g, w, 0.06, 0.06, o.frame, 0, h - 0.06, -t + 0.03);
  const nStud = Math.max(2, Math.round(w / 1.2));
  for (let i = 0; i <= nStud; i++) {
    const x = -w / 2 + 0.03 + (i * (w - 0.06)) / nStud;
    if (arches.some((a) => Math.abs(x - a.x) < a.w / 2 + 0.05)) continue;
    B(g, 0.06, h, 0.06, o.frame, x, 0, -t + 0.03);
  }
  for (const a of arches) {
    B(g, a.w + 0.1, 0.06, 0.06, o.frame, a.x, a.sill - 0.06, -t + 0.03);
    B(g, a.w + 0.1, 0.06, 0.06, o.frame, a.x, a.spring + a.w / 2 + 0.05, -t + 0.03);
  }
  const m = Math.max(1, Math.round(w / 2.0));
  for (let i = 0; i < m; i++) {
    let x = -w / 2 + ((i + 0.5) * w) / m;
    const hit = arches.find((a) => Math.abs(x - a.x) < a.w / 2 + 0.25);
    if (hit) x = hit.x + (x < hit.x ? -1 : 1) * (hit.w / 2 + 0.3);
    rod(g, [x, h * 0.72, -t], [x, 0.03, -t - h * 0.42], 0.024, o.frame, 6);
    B(g, 0.08, 0.04, 0.32, o.frame, x, 0, -t - h * 0.42 - 0.05);
    const bag = sandbag({ bag: o.bag, strap: o.strap });
    bag.position.set(x, 0.04, -t - h * 0.42 - 0.05);
    bag.rotation.y = Math.PI / 2;
    g.add(bag);
  }
  return g;
}

/** Einfache Kulissenwand (Putz, Sockel, Gesims), Tür optional; hinten Rahmen und Streben */
function plainFlat(w: number, h: number, o: { plaster: Mat; stone: Mat; back: Mat; frame: Mat; bag: Mat; strap: Mat }, door?: { x: number; w: number; h: number; leaf: Mat; metal: Mat }) {
  const g = archFlat(w, h, [], o);
  {
    if (door) {
      // Steinrahmen und Türblatt (gebaut vor die Wand)
      const d = group(g, [door.x, 0, 0.05]);
      B(d, door.w + 0.36, 0.16, 0.06, o.stone, 0, door.h, 0);
      for (const s of [-1, 1]) B(d, 0.18, door.h, 0.06, o.stone, s * (door.w / 2 + 0.09), 0, 0);
      B(d, door.w, door.h, 0.05, door.leaf, 0, 0, 0.0);
      for (const y of [0.25, 1.15]) for (const s of [-1, 1]) B(d, door.w * 0.38, 0.8, 0.02, door.leaf, s * door.w * 0.22, y, 0.03);
      M(G.torus(0.035, 0.008, 6, 18), door.metal, [door.w * 0.36, 1.05, 0.05], undefined, d);
    }
  }
  return g;
}

/** Gerüstturm (2 × 2 m, zwei Lagen) mit zwei großen HMI-Scheinwerfern obendrauf */
function scaffoldTower(o: { tube: Mat; board: Mat; black: Mat; alu: Mat; lens: Mat }, aim: number) {
  const g = group();
  const s = 1.9;
  const top = 4.0;
  for (const x of [-s / 2, s / 2])
    for (const z of [-s / 2, s / 2]) {
      C(g, 0.024, 0.024, top + 1.05, o.tube, x, 0.05, z, 10);
      B(g, 0.16, 0.05, 0.16, o.tube, x, 0, z);
    }
  for (const y of [0.25, 1.0, 2.0, 3.0, 4.0, 4.55, 5.0])
    for (const [a, b] of [
      [[-s / 2, -s / 2], [s / 2, -s / 2]],
      [[s / 2, -s / 2], [s / 2, s / 2]],
      [[s / 2, s / 2], [-s / 2, s / 2]],
      [[-s / 2, s / 2], [-s / 2, -s / 2]],
    ] as [number, number][][])
      rod(g, [a[0], y, a[1]], [b[0], y, b[1]], 0.02, o.tube, 8);
  // Diagonalen
  for (const [y0, y1] of [
    [0.25, 2.0],
    [2.0, 4.0],
  ]) {
    rod(g, [-s / 2, y0, -s / 2], [s / 2, y1, -s / 2], 0.018, o.tube, 6);
    rod(g, [s / 2, y0, s / 2], [s / 2, y1, -s / 2], 0.018, o.tube, 6);
  }
  // Beläge mit Bordbrett
  for (const y of [2.0, 4.0]) {
    for (let k = 0; k < 6; k++) B(g, s - 0.02, 0.04, 0.3, o.board, 0, y + 0.02, -s / 2 + 0.17 + k * 0.31);
    B(g, s, 0.15, 0.025, o.board, 0, y + 0.06, -s / 2);
  }
  // Leiter innen
  rod(g, [-0.55, 0.05, 0.5], [-0.55, 4.05, 0.5], 0.018, o.alu, 8);
  rod(g, [-0.2, 0.05, 0.5], [-0.2, 4.05, 0.5], 0.018, o.alu, 8);
  for (let y = 0.35; y < 4; y += 0.3) rod(g, [-0.55, y, 0.5], [-0.2, y, 0.5], 0.012, o.alu, 6);
  // HMI auf Ständern oben
  for (const dx of [-0.45, 0.45]) {
    const head = group(g, [dx, top + 0.06, -0.2], aim + dx * 0.12);
    C(head, 0.03, 0.03, 0.9, o.alu, 0, 0, 0, 12);
    const f = fresnel(2.3, -0.3, { black: o.black, alu: o.alu, lens: o.lens });
    f.rotation.z = Math.PI;
    f.position.y = 0.9 + 0.3 * 2.3;
    head.add(f);
    // Vorschaltgerät
    B(g, 0.42, 0.22, 0.3, o.black, dx, top + 0.06, 0.55);
  }
  return g;
}

/** Faltpavillon 3 × 3 m (schwarz): Beine, Scherengitter, Dach mit Volant */
function canopy(o: { leg: Mat; cloth: Mat }, w = 3.0, h = 2.3) {
  const g = group();
  const c: [number, number][] = [
    [-w / 2, -w / 2],
    [w / 2, -w / 2],
    [w / 2, w / 2],
    [-w / 2, w / 2],
  ];
  for (const [x, z] of c) {
    B(g, 0.04, h, 0.04, o.leg, x, 0, z);
    B(g, 0.14, 0.01, 0.14, o.leg, x, 0, z);
  }
  for (let i = 0; i < 4; i++) {
    const [ax, az] = c[i];
    const [bx, bz] = c[(i + 1) % 4];
    rod(g, [ax, h - 0.02, az], [bx, h - 0.42, bz], 0.012, o.leg, 6);
    rod(g, [ax, h - 0.42, az], [bx, h - 0.02, bz], 0.012, o.leg, 6);
    rod(g, [ax, h, az], [0, h + 0.62, 0], 0.012, o.leg, 6);
  }
  const roof = M(G.cone(w * 0.73, 0.68, 4), o.cloth, [0, h + 0.34, 0], [0, Math.PI / 4, 0], g);
  roof.castShadow = true;
  for (const [x, z, ry] of [
    [0, -w / 2, 0],
    [0, w / 2, 0],
    [-w / 2, 0, Math.PI / 2],
    [w / 2, 0, Math.PI / 2],
  ] as [number, number, number][])
    B(g, w + 0.02, 0.22, 0.01, o.cloth, x, h - 0.2, z, ry);
  return g;
}

/** Sägebock (A-Form) */
function sawhorse(p: THREE.Object3D, x: number, z: number, wood: Mat, h = 0.85) {
  const g = group(p, [x, 0, z]);
  B(g, 0.09, 0.09, 0.9, wood, 0, h - 0.09, 0);
  for (const sz of [-0.36, 0.36]) for (const sx of [-1, 1]) rod(g, [sx * 0.03, h - 0.08, sz], [sx * 0.24, 0.0, sz], 0.022, wood, 6);
  for (const sz of [-0.36, 0.36]) B(g, 0.44, 0.06, 0.02, wood, 0, 0.32, sz);
  return g;
}

/** Bauplan auf Papier: Grundriss oder Ansicht der Kulisse, Bleistift, Maße, Schriftfeld */
function planTex(kind: "plan" | "elev", t: (de: string, en: string) => string) {
  return canvasTex(
    1400,
    990,
    (g, w, h) => {
      g.fillStyle = "#efe8d8";
      g.fillRect(0, 0, w, h);
      const r = rng(kind === "plan" ? 3 : 9);
      for (let i = 0; i < 300; i++) {
        g.fillStyle = `rgba(120,100,70,${0.02 + r() * 0.03})`;
        g.fillRect(r() * w, r() * h, 20 + r() * 80, 2 + r() * 6);
      }
      g.strokeStyle = "#4a4640";
      g.fillStyle = "#4a4640";
      g.lineWidth = 3;
      g.strokeRect(30, 30, w - 60, h - 60);
      const ox = 150;
      const oy = 160;
      const k = 120; // 1 m
      if (kind === "plan") {
        // Grundriss: drei Wände, zwei Bögen, Möbel gestrichelt
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(ox, oy + 5 * k);
        g.lineTo(ox, oy);
        g.lineTo(ox + 2.2 * k, oy);
        g.moveTo(ox + 3.8 * k, oy);
        g.lineTo(ox + 5.4 * k, oy);
        g.moveTo(ox + 7.0 * k, oy);
        g.lineTo(ox + 7.0 * k, oy + 2.4 * k);
        g.stroke();
        g.lineWidth = 2;
        g.setLineDash([12, 8]);
        g.strokeRect(ox + 2.2 * k, oy + 1.6 * k, 2.2 * k, 1.1 * k);
        g.beginPath();
        g.arc(ox + 6.0 * k, oy + 3.2 * k, 0.45 * k, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        for (const x of [ox + 2.2 * k, ox + 3.8 * k, ox + 5.4 * k]) {
          g.beginPath();
          g.arc(x + (x === ox + 2.2 * k ? 0.8 * k : 0), oy, 0.8 * k, 0, Math.PI);
          g.stroke();
        }
        // Maßketten
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(ox, oy - 60);
        g.lineTo(ox + 7 * k, oy - 60);
        g.stroke();
        g.font = `500 30px ${SANS}`;
        g.fillText("7,00", ox + 3.3 * k, oy - 72);
        g.fillText("5,00", ox - 110, oy + 2.5 * k);
        g.fillText(t("Kamera", "Camera") + " →", ox + 2.6 * k, oy + 6.2 * k);
      } else {
        // Ansicht der Rückwand: zwei Bögen, Pilaster, Gebälk
        const base = oy + 4.2 * k;
        g.lineWidth = 5;
        g.strokeRect(ox, base - 3.9 * k, 7 * k, 3.9 * k);
        g.lineWidth = 3;
        for (const cx of [ox + 1.9 * k, ox + 5.1 * k]) {
          g.beginPath();
          g.moveTo(cx - 0.9 * k, base - 0.9 * k);
          g.lineTo(cx - 0.9 * k, base - 2.7 * k);
          g.arc(cx, base - 2.7 * k, 0.9 * k, Math.PI, 0);
          g.lineTo(cx + 0.9 * k, base - 0.9 * k);
          g.closePath();
          g.stroke();
          for (let b = 0; b < 7; b++) {
            const x = cx - 0.8 * k + b * 0.27 * k;
            g.strokeRect(x, base - 0.9 * k, 0.1 * k, 0.6 * k);
          }
        }
        for (const x of [ox + 0.2 * k, ox + 3.5 * k, ox + 6.8 * k]) g.strokeRect(x - 0.15 * k, base - 3.4 * k, 0.3 * k, 3.3 * k);
        g.strokeRect(ox, base - 3.9 * k, 7 * k, 0.33 * k);
        g.lineWidth = 1.5;
        g.font = `500 30px ${SANS}`;
        g.fillText("3,90", ox + 7 * k + 20, base - 1.9 * k);
        g.fillText(t("Pietra serena (gemalt)", "Pietra serena (painted)"), ox + 2.6 * k, base + 60);
      }
      // Schriftfeld
      g.lineWidth = 2;
      g.strokeRect(w - 470, h - 190, 430, 150);
      g.font = `700 30px ${SANS}`;
      g.fillText(t("Dachstube des Kartografen", "The cartographer’s attic"), w - 455, h - 145);
      g.font = `500 26px ${SANS}`;
      g.fillText(kind === "plan" ? t("Grundriss", "Floor plan") : t("Ansicht Nord", "North elevation"), w - 455, h - 105);
      g.fillText(`M 1:20 · ${kind === "plan" ? "1" : "2"}/7`, w - 455, h - 65);
    },
    { wrap: false },
  );
}

/** Schatzkarte (Requisite): gealtertes Papier, Küste, Kompassrose, Weg, Kreuz */
function treasureMapTex() {
  return canvasTex(
    1200,
    820,
    (g, w, h) => {
      const r = rng(17);
      const grd = g.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, w * 0.7);
      grd.addColorStop(0, "#e3cf9f");
      grd.addColorStop(1, "#b9965c");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) {
        g.fillStyle = `rgba(90,60,30,${0.03 + r() * 0.05})`;
        g.beginPath();
        g.arc(r() * w, r() * h, 2 + r() * 18, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = "#4a3418";
      g.lineWidth = 4;
      g.beginPath();
      let x = 80;
      let y = 200;
      g.moveTo(x, y);
      for (let i = 0; i < 40; i++) {
        x += 22 + r() * 10;
        y += Math.sin(i * 0.5) * 18 + (r() - 0.5) * 20;
        g.lineTo(x, y);
      }
      g.stroke();
      g.lineWidth = 3;
      g.setLineDash([10, 10]);
      g.beginPath();
      g.moveTo(200, 620);
      g.bezierCurveTo(420, 520, 560, 700, 760, 560);
      g.bezierCurveTo(860, 490, 900, 420, 950, 380);
      g.stroke();
      g.setLineDash([]);
      g.lineWidth = 7;
      g.strokeStyle = "#8a1c12";
      g.beginPath();
      g.moveTo(930, 360);
      g.lineTo(975, 405);
      g.moveTo(975, 360);
      g.lineTo(930, 405);
      g.stroke();
      // Kompassrose
      g.save();
      g.translate(1030, 160);
      g.fillStyle = "#4a3418";
      for (let k = 0; k < 8; k++) {
        g.rotate(Math.PI / 4);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(k % 2 ? 14 : 18, 0);
        g.lineTo(0, k % 2 ? -50 : -80);
        g.closePath();
        g.fill();
      }
      g.restore();
      g.fillStyle = "#3a2812";
      g.font = `italic 600 46px ${SERIF}`;
      g.fillText("Il tesoro delle parole", 90, 90);
      g.font = `italic 400 30px ${SERIF}`;
      g.fillText("Firenze, MDXII", 90, 760);
    },
    { wrap: false },
  );
}

/** Zitronenbaum im Terrakottatopf */
function lemonTree(seed: number, o: { leaf: Mat; fruit: Mat; bark: Mat }) {
  const g = group();
  g.add(model("planter_pot_clay", { scale: [0.62 / 0.27, 0.5 / 0.22, 0.62 / 0.26] }));
  const r = rng(seed);
  rod(g, [0, 0.42, 0], [0.04, 1.25, 0.02], 0.035, o.bark, 8);
  const crown: V3[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r();
    const p: V3 = [Math.cos(a) * (0.2 + r() * 0.12), 1.35 + r() * 0.35, Math.sin(a) * (0.2 + r() * 0.12)];
    crown.push(p);
    M(G.sph(0.24 + r() * 0.08, 14, 10), o.leaf, p, undefined, g, { scale: [1, 0.85, 1] });
  }
  M(G.sph(0.3, 14, 10), o.leaf, [0, 1.55, 0], undefined, g);
  for (let i = 0; i < 14; i++) {
    const c = crown[i % crown.length];
    const a = r() * Math.PI * 2;
    M(G.sph(0.045, 10, 8), o.fruit, [c[0] + Math.cos(a) * 0.22, c[1] - 0.05 + (r() - 0.5) * 0.2, c[2] + Math.sin(a) * 0.22], undefined, g, { scale: [1, 1.25, 1] });
  }
  return g;
}

/** Fenster mit Steinrahmen und grünen Läden in der Fassade (Vorderseite +z) */
function facadeWindow(p: THREE.Object3D, x: number, y: number, w: number, h: number, o: { stone: Mat; dark: Mat; shutter: Mat }, state: "zu" | "offen" | "halb") {
  const g = group(p, [x, y, 0]);
  B(g, w + 0.36, 0.12, 0.16, o.stone, 0, -0.12, 0.04);
  B(g, w + 0.3, 0.16, 0.08, o.stone, 0, h, 0.02);
  for (const s of [-1, 1]) B(g, 0.14, h, 0.08, o.stone, s * (w / 2 + 0.07), 0, 0.02);
  B(g, w, h, 0.02, o.dark, 0, 0, -0.06);
  const leaf = (side: number, ang: number) => {
    const hinge = group(g, [side * (w / 2), 0, 0.05]);
    hinge.rotation.y = side * ang;
    B(hinge, w / 2, h - 0.02, 0.04, o.shutter, -side * (w / 4), 0.01, 0);
    for (let k = 1; k < 12; k++) B(hinge, w / 2 - 0.06, 0.012, 0.02, o.dark, -side * (w / 4), (k * (h - 0.02)) / 12, 0.025);
  };
  if (state === "zu") {
    leaf(-1, 0);
    leaf(1, 0);
  } else if (state === "offen") {
    leaf(-1, -Math.PI * 0.97);
    leaf(1, -Math.PI * 0.97);
  } else {
    leaf(-1, 0);
    leaf(1, -1.2);
  }
  return g;
}

/** Lichterkette zwischen zwei Punkten (durchhängend), Birnen leuchten mit der Stimmung */
function festoon(p: THREE.Object3D, a: V3, b: V3, sag: number, o: { wire: Mat; bulb: Mat }, key: string) {
  const pts: V3[] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]);
  }
  M(tube(`festoon-${key}`, pts, 0.005, 40), o.wire, [0, 0, 0], undefined, p, { noShadow: true });
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const k = Math.max(3, Math.round(len / 0.7));
  for (let i = 1; i < k; i++) {
    const t = i / k;
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    const y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag;
    C(p, 0.012, 0.012, 0.05, o.wire, x, y - 0.05, z, 8);
    M(G.sph(0.032, 12, 10), o.bulb, [x, y - 0.08, z], undefined, p, { noShadow: true });
  }
}

/** Fernrohr aus Messing auf Holzstativ (Requisite) */
function brassTelescope(o: { brass: Mat; leather: Mat; wood: Mat }) {
  const g = group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    rod(g, [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [0, 1.15, 0], 0.018, o.wood, 8);
  }
  const tb = group(g, [0, 1.2, 0]);
  tb.rotation.x = -0.28;
  M(G.cyl(0.045, 0.06, 0.62, 20), o.leather, [0, 0, 0.1], [Math.PI / 2, 0, 0], tb);
  M(G.cyl(0.035, 0.045, 0.42, 20), o.brass, [0, 0, -0.42], [Math.PI / 2, 0, 0], tb);
  M(G.cyl(0.066, 0.066, 0.06, 20), o.brass, [0, 0, 0.42], [Math.PI / 2, 0, 0], tb);
  M(G.cyl(0.05, 0.05, 0.03, 20), o.brass, [0, 0, -0.2], [Math.PI / 2, 0, 0], tb);
  return g;
}

/** Weißes Kartonmodell der Kulisse (Maßstab 1:20) */
function setModel(o: { card: Mat; base: Mat }) {
  const g = group();
  B(g, 0.42, 0.02, 0.32, o.base, 0, 0, 0);
  const s = archShape(0.36, 0.195, [
    { x: -0.08, w: 0.09, sill: 0.006, spring: 0.135 },
    { x: 0.08, w: 0.09, sill: 0.006, spring: 0.135 },
  ]);
  M(new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false, curveSegments: 12 }), o.card, [0, 0.02, -0.125], undefined, g);
  B(g, 0.006, 0.195, 0.24, o.card, -0.175, 0.02, 0);
  B(g, 0.006, 0.195, 0.12, o.card, 0.175, 0.02, -0.06);
  return g;
}

export const buildStudio: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 22;
  const D = 14;
  const H = 6.5;

  // Materialien
  const black = mat("#24201e");
  const alu = mat("#b7b4ae");
  const steel = mat("#6f6a66");
  const lens = glow("#fff1da", { hdr: 2.6 });
  const rig = { black, alu, lens };
  const cable = mat("#1b1817");
  const cloth = mat("#141211", { side: THREE.DoubleSide });
  const bag = mat("#8a6a3e");
  const strap = mat("#3b2c1f");
  const bagM = { bag, strap };
  const wood = mat("#c9a274");
  const plywood = mat("#d7bf98", { surf: "wood" });
  const frame = mat("#b99868", { surf: "wood" });
  const tire = mat("#2b2624");
  const cream = mat("#efe6d6");
  const orange = mat("#C2623A");
  const stone = mat("#8f8c80", { surf: "stone" });
  const plasterOut = mat("#dcbf8e", { surf: "plaster" });
  const shutter = mat("#4a5a44");
  const darkGlass = mat("#1d1c1a");
  const ochre = mat("#d9b57d", { surf: "plaster" });

  // -------------------------------------------------------------------------
  // Draußen: Himmel, Dächer, Hügel, Dom
  // -------------------------------------------------------------------------
  skyDome(ctx);
  hills(ctx);
  // Nachbardächer – frei bleibt das eigene Haus; im Norden bleiben sie unter dem Domfoto
  const domAz = -Math.PI / 2;
  const span = 40 * (Math.PI / 180);
  roofscape(ctx, {
    seed: 23,
    skip: (x, z, w, d) => Math.abs(x) < 12.5 + w / 2 && z > -8.6 - d / 2 && z < 13 + d / 2,
    cap: (x, z) => {
      const az = Math.atan2(z, x);
      const dist = Math.hypot(x, z);
      if (Math.abs(az - domAz) > span / 2 + 0.12) return 4;
      // knapp unter der Unterkante des Fotos (−2,5°)
      return 1.62 - dist * Math.tan(3.4 * (Math.PI / 180));
    },
  });
  duomoPlate(ctx, { center: [0, 1.62, 0], R: 340, az: domAz, span, el0: -2.5 * (Math.PI / 180), el1: 17.5 * (Math.PI / 180) });

  // -------------------------------------------------------------------------
  // Das Haus: Terrasse aus Cotto, Brüstungen, Fassade im Süden, Nachbarwand im Westen
  // -------------------------------------------------------------------------
  const m0 = roofMats(ctx);
  const arch = group();
  const cotto = mat("#ffffff", { unique: true, surf: "stone" });
  scanSurface(cotto, "cotto", 0.62, 0.9, 1, ctx.invalidate);
  const deck = group();
  B(deck, W + 0.8, 0.4, D + 0.8, cotto, 0, -0.4, 0);
  bake(deck);
  deck.children.forEach((c) => worldUV((c as THREE.Mesh).geometry, 1));
  ctx.root.add(item(deck, { vocab: "roofTerrace", block: false, noBlob: true }));
  // Hauskörper bis zur Straße (sichtbar, wenn man über die Brüstung schaut)
  const body = group();
  B(body, W + 0.8, 20.6, D + 0.8, m0.walls[1], 0, -21, 0);
  B(body, W + 1.0, 0.3, D + 1.0, stone, 0, -0.7, 0);
  bake(body);
  body.children.forEach((c) => worldUV((c as THREE.Mesh).geometry, 10.5));
  ctx.root.add(item(body, { vocab: "house", block: false, noBlob: true }));
  // Brüstung Nord und Ost mit Abdeckplatten aus Pietra serena
  B(arch, W + 0.8, 1.02, 0.4, plasterOut, 0, 0, -D / 2 - 0.2);
  B(arch, W + 0.92, 0.08, 0.54, stone, 0, 1.02, -D / 2 - 0.2);
  B(arch, 0.4, 1.02, D + 0.4, plasterOut, W / 2 + 0.2, 0, 0);
  B(arch, 0.54, 0.08, D + 0.54, stone, W / 2 + 0.2, 1.02, 0);
  bake(arch);
  ctx.root.add(item(arch, { vocab: "parapet", block: true, noBlob: true }));
  ctx.block(-W / 2, -D / 2 - 0.5, W / 2 + 0.5, -D / 2 + 0.05);
  ctx.block(W / 2 - 0.05, -D / 2, W / 2 + 0.5, D / 2);

  // Süden: oberes Geschoss des eigenen Palazzo mit Fenstern, Tür zur Treppe, Traufe
  const south = group();
  const SZ = D / 2 + 0.2;
  B(south, W + 0.8, 7.6, 0.4, ochre, 0, -0.2, SZ);
  B(south, W + 0.9, 0.16, 0.5, stone, 0, 3.55, SZ - 0.06);
  B(south, W + 1.6, 0.3, 1.1, stone, 0, 7.25, SZ - 0.2);
  const eave = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.6, 3.4), m0.tiles[0]);
  eave.rotation.x = -Math.PI / 2 + 0.38;
  eave.position.set(0, 7.55 + Math.sin(0.38) * 1.7, SZ + 1.2);
  south.add(eave);
  const sFace = group(south, [0, 0, SZ - 0.2]);
  sFace.rotation.y = Math.PI;
  for (const [x, state] of [
    [7.6, "halb"],
    [3.2, "zu"],
    [-6.2, "offen"],
  ] as [number, "zu" | "offen" | "halb"][])
    facadeWindow(sFace, x, 0.95, 1.15, 1.9, { stone, dark: darkGlass, shutter }, state);
  for (const x of [7.6, 3.2, -1.4, -6.2]) facadeWindow(sFace, x, 4.35, 1.1, 1.75, { stone, dark: darkGlass, shutter }, x === -1.4 ? "offen" : "zu");
  // Tür zur Treppe (Flügel offen)
  const doorX = -1.4;
  const dg = group(sFace, [doorX, 0, 0]);
  B(dg, 1.7, 0.18, 0.12, stone, 0, 2.6, 0.04);
  for (const s of [-1, 1]) B(dg, 0.16, 2.6, 0.12, stone, s * 0.78, 0, 0.04);
  B(dg, 1.4, 2.6, 0.02, darkGlass, 0, 0, -0.1);
  const dl = group(dg, [-0.7, 0, 0.02]);
  dl.rotation.y = -1.25;
  B(dl, 0.7, 2.58, 0.05, mat("#5b4330", { surf: "wood" }), 0.35, 0, 0);
  B(dg, 0.7, 2.58, 0.05, mat("#5b4330", { surf: "wood" }), 0.35, 0, 0.0);
  // Fallrohr aus Kupfer
  rod(south, [10.6, 7.3, SZ - 0.32], [10.6, 0.05, SZ - 0.32], 0.05, mat("#8a5a3a", { surf: "copper" }), 12);
  bake(south);
  south.children.forEach((c) => {
    const mesh = c as THREE.Mesh;
    if (mesh.isMesh && mesh.material === m0.tiles[0]) worldUV(mesh.geometry, 1);
  });
  ctx.root.add(item(south, { vocab: "wall", block: true, noBlob: true }));
  ctx.block(-W / 2, D / 2 - 0.05, W / 2, D / 2 + 0.5);

  // Westen: höhere Nachbarwand, Fenster mit geschlossenen Läden, Geländer der Nachbarterrasse
  const west = group();
  const WX = -W / 2 - 0.25;
  B(west, 0.5, 5.4, D + 0.8, mat("#d9a98e", { surf: "plaster" }), WX, -0.2, 0);
  B(west, 0.62, 0.1, D + 0.9, stone, WX, 5.2, 0);
  for (let z = -6.6; z <= 6.6; z += 0.12) C(west, 0.008, 0.008, 0.9, mat("#2f2a26", { surf: "metal" }), WX + 0.1, 5.3, z, 6);
  rod(west, [WX + 0.1, 6.2, -6.8], [WX + 0.1, 6.2, 6.8], 0.02, mat("#2f2a26", { surf: "metal" }), 8);
  const wFace = group(west, [WX + 0.25, 0, 0]);
  wFace.rotation.y = Math.PI / 2;
  facadeWindow(wFace, 2.6, 1.6, 1.0, 1.7, { stone, dark: darkGlass, shutter: mat("#5b3f2c") }, "zu");
  bake(west);
  ctx.root.add(item(west, { vocab: "wall", block: true, noBlob: true }));
  ctx.block(-W / 2 - 0.5, -D / 2, -W / 2 + 0.05, D / 2);

  // Nordwestecke: Schornsteingruppe, Antenne, Wassertank
  const nw = group();
  B(nw, 1.2, 2.3, 0.7, m0.chimney, -10.3, 0, -6.4);
  for (const dx of [-0.35, 0, 0.35]) {
    C(nw, 0.09, 0.09, 0.45, orange, -10.3 + dx, 2.3, -6.4, 14);
  }
  B(nw, 1.3, 0.06, 0.8, stone, -10.3, 2.3, -6.4);
  rod(nw, [-9.4, 0, -6.6], [-9.4, 4.4, -6.6], 0.022, steel, 8);
  for (const [y, l] of [
    [4.1, 0.9],
    [3.8, 0.7],
    [3.5, 0.55],
  ] as [number, number][])
    rod(nw, [-9.4, y, -6.6 - l / 2], [-9.4, y, -6.6 + l / 2], 0.008, steel, 6);
  ctx.root.add(item(nw, { vocab: "chimney", block: true }));
  const tank = group();
  for (const [x, z] of [
    [-0.45, -0.35],
    [0.45, -0.35],
    [-0.45, 0.35],
    [0.45, 0.35],
  ])
    B(tank, 0.05, 0.4, 0.05, steel, x, 0, z);
  C(tank, 0.55, 0.55, 1.1, mat("#d8d4cc", { surf: "paint" }), 0, 0.4, 0, 28);
  C(tank, 0.25, 0.3, 0.12, mat("#d8d4cc", { surf: "paint" }), 0, 1.5, 0, 20);
  ctx.place(item(tank, { vocab: "waterTank" }), -10.2, -4.6, 0);

  // Zitronenbäume in Terrakottatöpfen
  const leaf = mat("#3e5a2e", { surf: "leaf" });
  const lemon = mat("#e8c23a");
  const bark = mat("#6b5a46", { surf: "wood" });
  for (const [x, z, s] of [
    [10.3, -6.3, 1],
    [10.3, 6.2, 2],
    [0.6, -6.35, 3],
  ] as [number, number, number][])
    ctx.place(item(lemonTree(s, { leaf, fruit: lemon, bark }), { vocab: "lemonTree", movable: true, id: `zitrone-${s}` }), x, z, s);

  // Lichterkette über der Terrasse
  const lights = group();
  const wire = mat("#1d1b19");
  for (const [a, b, k] of [
    [[-7.5, 3.3, D / 2 - 0.05], [10.8, 2.7, -2.0], "a"],
    [[10.8, 2.7, -2.0], [2.4, 2.9, -6.9], "b"],
  ] as [V3, V3, string][])
    festoon(lights, a, b, 0.45, { wire, bulb: ctx.bulb }, k);
  rod(lights, [10.8, 0, -2.0], [10.8, 2.8, -2.0], 0.025, wire, 8);
  rod(lights, [2.4, 1.08, -6.9], [2.4, 3.0, -6.9], 0.025, wire, 8);
  noShadows(lights);
  ctx.root.add(item(lights, { vocab: "stringLights", block: false, noBlob: true }));

  // -------------------------------------------------------------------------
  // Das Set: Dachstube des Kartografen (Podest, drei Wände, Rückwand mit zwei Arkaden)
  // -------------------------------------------------------------------------
  const PY = 0.3;
  const px0 = -8.7;
  const px1 = -1.3;
  const pz0 = -6.0;
  const pz1 = -0.8;
  const platform = group();
  B(platform, px1 - px0, PY - 0.02, pz1 - pz0, black, (px0 + px1) / 2, 0, (pz0 + pz1) / 2);
  B(platform, px1 - px0, 0.02, pz1 - pz0, ctx.floor, (px0 + px1) / 2, PY - 0.02, (pz0 + pz1) / 2);
  B(platform, px1 - px0 + 0.02, 0.05, 0.03, strap, (px0 + px1) / 2, PY - 0.05, pz1 + 0.005);
  bake(platform);
  ctx.root.add(item(platform, { vocab: "set", block: false, noBlob: true }));
  ctx.plan({ x0: px0, z0: pz0, x1: px1, z1: pz1, kind: "stage" });

  const flatM = { plaster: ctx.wall, stone: mat("#8b897f", { surf: "stone" }), back: plywood, frame, bag, strap };
  const SH = 3.9;
  const backX = (px0 + px1) / 2;
  const backW = px1 - px0 - 0.2;
  const arches = [
    { x: -6.6 - backX, w: 1.8, sill: 0.14, rail: 0.95, spring: 2.72 },
    { x: -3.4 - backX, w: 1.8, sill: 0.14, rail: 0.95, spring: 2.72 },
  ];
  const back = archFlat(backW, SH, arches, flatM);
  ctx.place(item(back, { vocab: "arch", block: true }), backX, pz0 + 0.3, 0, { y: PY });
  // linke Wand mit Tür und Bild, rechte Wand kurz (die Kamera sieht von Südosten hinein)
  const leftLen = pz1 - 0.2 - (pz0 + 0.3);
  const leftZc = pz0 + 0.3 + leftLen / 2;
  const left = plainFlat(leftLen, SH, flatM, { x: 1.0, w: 1.05, h: 2.35, leaf: mat("#5b3f2c", { surf: "wood" }), metal: mat("#9a7a3a", { surf: "gold" }) });
  ctx.place(item(left, { vocab: "set", block: true }), px0 + 0.2, leftZc, Math.PI / 2, { y: PY });
  const rightLen = 2.4;
  const right = plainFlat(rightLen, SH, flatM);
  ctx.place(item(right, { vocab: "set", block: true }), px1 - 0.2, pz0 + 0.3 + rightLen / 2, -Math.PI / 2, { y: PY });

  // Einrichtung: Kartentisch, Stuhl, Globus, Truhe, Büste, Fernrohr, Schiffsmodell, Kerzen
  const rug = group();
  M(G.plane(3.4, 2.4), mat("#ffffff", { map: wovenRug("#7a3424", "#d9c49a", 8), surf: "rug" }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), -5.0, -3.3, 0.04, { y: PY });
  const desk = group();
  B(desk, 2.0, 0.07, 1.0, mat("#5a3b24", { surf: "walnut" }), 0, 0.74, 0);
  for (const sx of [-1, 1]) {
    B(desk, 0.12, 0.74, 0.8, mat("#4a3020", { surf: "walnut" }), sx * 0.82, 0, 0);
    B(desk, 0.2, 0.06, 0.95, mat("#4a3020", { surf: "walnut" }), sx * 0.82, 0, 0);
  }
  B(desk, 1.5, 0.08, 0.08, mat("#4a3020", { surf: "walnut" }), 0, 0.2, 0);
  sheet(desk, 1.0, 0.68, treasureMapTex(), -0.15, 0.81, 0.02, 0.08);
  const qi = quillAndInk({ glass: mat("#2a3a3a"), ink: mat("#121010"), feather: mat("#efe8da"), quill: mat("#efe8da") });
  qi.position.set(0.6, 0.81, -0.25);
  desk.add(qi);
  desk.add(model("magnifying_glass_01", { x: 0.35, y: 0.81, z: 0.22, ry: 0.6 }));
  desk.add(model("round_spectacles", { x: -0.62, y: 0.81, z: 0.28, ry: -0.4 }));
  desk.add(model("brass_candleholders", { x: 0.78, y: 0.81, z: 0.18, scale: 1.1 }));
  desk.add(model("book_encyclopedia_set_01", { x: -0.78, y: 0.81, z: -0.3, ry: 0.2, scale: 0.8 }));
  ctx.place(item(desk, { vocab: "map", movable: true, id: "set-kartentisch" }), -5.0, -3.4, 0.04, { y: PY });
  ctx.lampLight([-4.2, PY + 1.25, -3.25]);
  piece(ctx, "dining_chair_02", { vocab: "chair", movable: true, id: "set-stuhl" }, -5.1, -2.55, Math.PI + 0.25, { scale: 1.0 }, { y: PY });
  ctx.place(item(globe({ wood: mat("#5a3b24", { surf: "walnut" }), metal: mat("#b08a3a", { surf: "gold" }), tex: globeTexture() }), { vocab: "globe", movable: true, id: "set-globus" }), -7.6, -4.9, 0.4, { y: PY });
  piece(ctx, "treasure_chest", { vocab: "chest", movable: true, id: "set-truhe" }, -7.7, -2.2, Math.PI / 2, { scale: 1.1 }, { y: PY });
  const ped = group();
  B(ped, 0.36, 1.05, 0.36, mat("#8b897f", { surf: "stone" }), 0, 0, 0);
  ped.add(model("marble_bust_01", { y: 1.05, ry: 0.4, scale: 1.0 }));
  ctx.place(item(ped, { vocab: "bust", movable: true, id: "set-buste" }), -1.95, -5.2, -0.4, { y: PY });
  ctx.place(item(brassTelescope({ brass: mat("#b08a3a", { surf: "gold" }), leather: mat("#4a2e1e", { surf: "leather" }), wood: mat("#5a3b24", { surf: "walnut" }) }), { vocab: "telescope", movable: true, id: "set-fernrohr" }), -2.9, -4.8, Math.PI + 0.2, { y: PY });
  const st2 = group();
  st2.add(model("side_table_tall_01", { scale: 1.0 }));
  ctx.place(item(st2, { vocab: "sideTable", movable: true, id: "set-beistelltisch" }), -2.0, -2.0, -0.3, { y: PY });
  prop(ctx, "dutch_ship_medium", "modelShip", [-2.0, PY + 0.78, -2.0], 0.6, { scale: 0.6 });
  prop(ctx, "Lantern_01", "lantern", [-8.05, PY, -3.4], 0.3, { scale: 1.2 });
  // Bild an der linken Wand (austauschbar)
  const art = picture(1.05, 0.78, { frame: mat("#b08a3a", { surf: "gold" }), art: ctx.artSlot(1.05 / 0.78, 10), ornate: true });
  ctx.place(item(art, { vocab: "painting", block: false, noBlob: true }), px0 + 0.26, -2.3, Math.PI / 2, { y: PY + 1.45 });
  // Markierungen für die Schauspieler
  for (const [x, z, c] of [
    [-4.2, -2.2, orange],
    [-6.0, -2.6, mat("#3a6fa0")],
  ] as [number, number, Mat][]) {
    const tm = group();
    B(tm, 0.26, 0.004, 0.045, c, 0, 0, 0);
    B(tm, 0.045, 0.004, 0.2, c, 0, 0, 0.12);
    ctx.place(item(tm, { vocab: "set", block: false, noBlob: true }), x, z, 0.2, { y: PY + 0.001 });
  }

  // Seidenrahmen über dem Set auf zwei hohen Ständern
  const silk = group();
  const sw = 6.2;
  const sd = 5.0;
  const sy = 5.3;
  for (const sx of [-1, 1]) {
    const x = sx * (sw / 2 + 0.25);
    rod(silk, [x, 0, 0], [x, sy + 0.1, 0], 0.035, alu, 10);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      rod(silk, [x + Math.cos(a) * 0.8, 0.05, Math.sin(a) * 0.8], [x, 1.0, 0], 0.028, black, 8);
      const sb = sandbag(bagM);
      sb.position.set(x + Math.cos(a) * 0.6, 0.0, Math.sin(a) * 0.6);
      sb.rotation.y = -a;
      silk.add(sb);
    }
    rod(silk, [x, sy, 0], [sx * (sw / 2), sy, 0], 0.03, alu, 8);
  }
  for (const [a, b] of [
    [[-sw / 2, sy, -sd / 2], [sw / 2, sy, -sd / 2]],
    [[sw / 2, sy, -sd / 2], [sw / 2, sy, sd / 2]],
    [[sw / 2, sy, sd / 2], [-sw / 2, sy, sd / 2]],
    [[-sw / 2, sy, sd / 2], [-sw / 2, sy, -sd / 2]],
  ] as [V3, V3][])
    rod(silk, a, b, 0.025, alu, 8);
  M(G.plane(sw - 0.04, sd - 0.04), trackMat(new THREE.MeshStandardMaterial({ color: "#fbf6ee", roughness: 0.9, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })), [0, sy - 0.01, 0], [Math.PI / 2, 0, 0], silk, { soft: true, noShadow: true, noPick: true });
  noShadows(silk);
  ctx.place(item(silk, { vocab: "reflector", block: false, noBlob: true }), -5.0, -3.4, 0);

  // -------------------------------------------------------------------------
  // Kamera, Kran, Ton, Licht
  // -------------------------------------------------------------------------
  const trackZ = 1.55;
  ctx.place(item(dollyTrack(6.0, { rail: alu, tie: mat("#8a6a46") }), { vocab: "track", block: false }), -4.6, trackZ, 0);
  const camA = cinemaCamera({ body: black, metal: steel, glass: mat("#3a4a5c"), accent: mat("#C2623A") });
  const dollyX = -4.4;
  const dolly = cameraDolly(camA, { body: mat("#3b3634"), metal: alu, tire, seat: black, accent: mat("#C2623A") }, 0.12);
  ctx.place(item(dolly, { vocab: "camera" }), dollyX, trackZ, Math.PI);
  ctx.spot("kamera", dolly, { eye: [dollyX + 0.45, 1.8, trackZ + 2.0], look: [dollyX - 0.2, 1.4, -4.2] });
  const camJ = cinemaCamera({ body: black, metal: steel, glass: mat("#3a4a5c") });
  camJ.rotation.y = Math.PI / 2;
  ctx.place(item(jibCrane(camJ, { truss: alu, base: black, weight: mat("#3b3634"), tire }, 0.26), { vocab: "cameraCrane" }), 0.2, -0.6, Math.atan2(-2.4, -4.6));
  ctx.place(item(boomMic({ metal: alu, black, fur: mat("#8a8580") }, 3.4, 2.4), { vocab: "boomMic" }), -9.6, -0.2, Math.atan2(3.0, -2.6));
  ctx.place(item(standLight(2.8, 1.6, 0.42, rig), { vocab: "spotlight" }), -9.8, 0.9, Math.atan2(4.6, -4.2));
  ctx.place(item(standLight(2.6, 1.4, 0.4, rig), { vocab: "spotlight" }), -0.3, -2.6, Math.atan2(-4.4, -0.8));
  ctx.place(item(standLight(2.2, 1.0, 0.3, rig), { vocab: "spotlight" }), -2.1, 0.6, Math.atan2(-2.4, -3.0));
  ctx.place(item(cStand(2.1, { ...rig, cloth }, [0.6, 0.75], -0.6), { vocab: "spotlight" }), -0.9, 0.2, 0.4);
  ctx.place(item(cStand(1.9, { ...rig, cloth }, [0.45, 0.6], 2.6), { vocab: "spotlight" }), -8.2, 0.6, 0);
  ctx.place(item(vFlat({ white: mat("#f4f0ea"), black }), { vocab: "reflector" }), -7.2, 0.9, -0.5);
  const tower = scaffoldTower({ tube: mat("#9c9d98", { surf: "metal" }), board: mat("#a88456", { surf: "wood" }), black, alu, lens }, Math.atan2(-11.5, -1.6));
  ctx.place(item(tower, { vocab: "scaffold" }), 8.0, -5.4, 0);
  ctx.lampLight([7.6, 5.4, -5.0]);
  for (const [x, z, r] of [
    [-9.0, 0.6, 0.3],
    [-0.6, -2.0, 1.2],
    [-2.4, 0.9, 2.0],
    [7.0, -4.3, 0.6],
    [9.0, -4.4, 1.7],
  ] as [number, number, number][])
    ctx.place(item(sandbag(bagM), { vocab: "sandbag", block: false }), x, z, r);
  const boxes = group();
  const appleM = { wood, hole: black };
  boxes.add(appleBox(0.6, 0.2, 0.3, appleM));
  const half = appleBox(0.6, 0.1, 0.3, appleM);
  half.position.set(0.02, 0.2, 0);
  half.rotation.y = 0.08;
  boxes.add(half);
  ctx.place(item(boxes, { vocab: "set" }), -1.0, 1.4, 0.2);
  // Kabel zum Verteiler an der Westwand
  const cables = group();
  const run = (pts: [number, number][], key: string) => M(tube(key, pts.map(([x, z]) => [x, 0.014, z] as V3), 0.013, 60), cable, [0, 0, 0], undefined, cables, { noShadow: true });
  run([[-9.8, 0.9], [-9.9, 2.0], [-10.4, 3.2]], "fl1");
  run([[-0.3, -2.6], [0.4, -0.6], [1.2, 1.6], [2.6, 2.4]], "fl2");
  run([[-2.1, 0.6], [-2.6, 2.2], [-6.0, 2.7], [-10.4, 3.4]], "fl3");
  run([[8.0, -4.5], [7.6, -2.6], [6.4, 0.6], [4.6, 2.0]], "fl4");
  run([[-4.4, trackZ], [-3.4, 2.6], [0.4, 3.0], [3.0, 2.6]], "fl5");
  ctx.place(item(cables, { vocab: "cable", block: false, noBlob: true }), 0, 0, 0);
  const distro = group();
  B(distro, 0.5, 0.45, 0.35, mat("#3b3634"), 0, 0, 0);
  for (let k = 0; k < 4; k++) M(G.circle(0.03, 16), mat("#d9a441"), [-0.15 + k * 0.1, 0.32, 0.176], undefined, distro);
  ctx.place(item(distro, { vocab: "cable" }), -10.6, 3.3, Math.PI / 2);
  ctx.place(item(cableDrum({ drum: mat("#C2623A"), cable }), { vocab: "cable" }), -10.2, 4.6, 0.4);

  // -------------------------------------------------------------------------
  // Video Village unter dem Pavillon: Monitore mit Kamerabild, Regiestühle, Drehbuchtisch
  // -------------------------------------------------------------------------
  const vx = 3.9;
  const vz = 3.1;
  ctx.place(item(canopy({ leg: mat("#2b2826", { surf: "metal" }), cloth: mat("#1c1a19", { surf: "linen", side: THREE.DoubleSide }) }), { vocab: "canopy", block: false, noBlob: true }), vx, vz, 0.05);
  const feedA = ctx.feed({ eye: [dollyX, 1.5, trackZ - 0.5], look: [dollyX + 0.9, 2.2, -6.0], fov: 38 });
  const feedB = ctx.feed({ eye: [-1.8, 3.1, -1.6], look: [-5.2, 1.2, -3.8], fov: 34 });
  const screenA = glow("#ffffff", { map: feedA, hdr: 1.0 });
  const screenB = glow("#ffffff", { map: feedB, hdr: 1.0 });
  ctx.place(item(monitorCart([screenA, screenB], { body: mat("#2b2624"), metal: steel, tire }), { vocab: "monitor" }), vx - 0.2, vz - 1.1, 0.1);
  ctx.lampLight([vx, 2.0, vz]);
  const canvasM = mat("#2b2624");
  const chairL = directorsChair({ wood: mat("#a07a55"), canvas: canvasM, label: mat("#ffffff", { map: chairLabelTex("LENGUINI") }) }, 0.47);
  const cx = vx - 0.55;
  const cz = vz + 0.45;
  const cry = -0.85;
  ctx.place(item(chairL, { vocab: "directorChair" }), cx, cz, cry);
  ctx.tutor({ x: cx + Math.sin(cry) * 0.1, z: cz + Math.cos(cry) * 0.1, ry: cry, pose: "sit", seat: 0.47 });
  ctx.place(item(directorsChair({ wood: mat("#a07a55"), canvas: canvasM, label: mat("#ffffff", { map: chairLabelTex(t("DU", "YOU")) }) }, 0.47), { vocab: "directorChair", movable: true, id: "regiestuhl-du" }), vx + 0.75, vz + 0.2, Math.PI + 0.35);
  const st = group();
  B(st, 0.95, 0.04, 0.6, mat("#5a4a3c", { surf: "wood" }), 0, 0.7, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(st, 0.015, 0.015, 0.7, black, sx * 0.43, 0, sz * 0.26, 8);
  const script = scriptStack({ paper: mat("#fbf8f2"), cover: mat("#ffffff", { map: scriptCoverTexture(t) }), brass: mat("#c9a35a") });
  script.position.set(-0.18, 0.74, 0.02);
  script.rotation.y = 0.15;
  st.add(script);
  const sl = slate({ body: black, face: mat("#ffffff", { map: slateTexture(t) }), stripes: mat("#ffffff", { map: slateStripes() }) });
  sl.position.set(0.22, 0.74, 0.02);
  sl.rotation.y = -0.35;
  st.add(sl);
  cup(st, -0.38, 0.74, -0.18, cream);
  st.add(model("Megaphone_01", { x: 0.3, y: 0.74, z: -0.18, ry: 0.5, scale: 0.8 }));
  ctx.place(item(st, { vocab: "script" }), vx + 1.45, vz - 0.2, -0.25);
  ctx.spot("drehbuch", st, { eye: [vx + 0.9, 1.6, vz + 1.05], look: [vx + 1.45, 0.76, vz - 0.2] });
  // Tonwagen neben dem Set
  const sound = group();
  for (const x of [-0.42, 0.42])
    for (const z of [-0.26, 0.26]) {
      C(sound, 0.015, 0.015, 0.9, steel, x, 0.08, z, 10);
      M(G.cyl(0.04, 0.04, 0.03, 14), tire, [x, 0.04, z], [Math.PI / 2, 0, 0], sound);
    }
  for (const y of [0.2, 0.62, 0.98]) B(sound, 0.92, 0.03, 0.6, black, 0, y, 0);
  const mixer = group(sound, [0, 1.01, 0.02]);
  mixer.rotation.x = -0.25;
  B(mixer, 0.7, 0.06, 0.42, mat("#3b3634"), 0, 0, 0);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) M(G.cyl(0.009, 0.009, 0.018, 10), [orange, alu, cream][j], [-0.3 + i * 0.055, 0.07, -0.14 + j * 0.06], undefined, mixer);
  B(sound, 0.3, 0.2, 0.25, mat("#3b3634"), -0.22, 0.65, 0);
  ctx.place(item(sound, { vocab: "headphones" }), -9.4, 2.6, 1.2);

  // -------------------------------------------------------------------------
  // Szenenbild: Ausstattungstisch mit Bauplänen und Modell, Storyboard, Bauecke
  // -------------------------------------------------------------------------
  const art2 = group();
  sawhorse(art2, -0.95, 0, frame);
  sawhorse(art2, 0.95, 0, frame);
  B(art2, 2.44, 0.025, 1.1, plywood, 0, 0.85, 0);
  sheet(art2, 0.84, 0.594, planTex("plan", t), -0.55, 0.876, 0.05, 0.06);
  sheet(art2, 0.84, 0.594, planTex("elev", t), 0.3, 0.877, -0.1, -0.04);
  const card = mat("#f3f1ec", { surf: "paper" });
  const mdl = setModel({ card, base: mat("#d8d2c6") });
  mdl.position.set(0.85, 0.875, 0.22);
  mdl.rotation.y = -0.5;
  art2.add(mdl);
  M(G.cyl(0.03, 0.03, 0.9, 16), mat("#efe8d8", { surf: "paper" }), [-0.2, 0.905, 0.42], [0, 0, Math.PI / 2 + 0.06], art2);
  B(art2, 0.5, 0.004, 0.035, mat("#d8c79a"), 0.1, 0.88, 0.3, 0.3);
  cup(art2, -1.05, 0.875, -0.4, cream);
  for (const [x, z, c] of [
    [-0.7, -0.3, "#efe6d6"],
    [-0.45, -0.32, "#8b897f"],
    [0.6, 0.35, "#b4532a"],
  ] as [number, number, string][]) {
    C(art2, 0.11, 0.11, 0.2, mat(c), x, 0, z, 18);
    C(art2, 0.112, 0.112, 0.012, mat("#9a948a", { surf: "metal" }), x, 0.2, z, 18);
  }
  ctx.place(item(art2, { vocab: "blueprint" }), 7.6, -1.5, -0.08);
  // Storyboard auf freistehendem Rahmen (Blick nach Westen)
  const sb = group();
  const board = storyWall(ctx, t);
  board.position.set(0, 0.86, 0);
  sb.add(board);
  for (const s of [-1, 1]) {
    B(sb, 0.07, 2.75, 0.07, frame, s * (STORY_WALL.w / 2 + 0.04), 0, -0.04);
    B(sb, 0.09, 0.05, 0.7, frame, s * (STORY_WALL.w / 2 + 0.04), 0, -0.04);
  }
  ctx.place(item(sb, { vocab: "storyboard", block: true }), 10.25, 2.4, -Math.PI / 2);
  ctx.spot("storyboard", board, { eye: [7.6, 1.68, 2.4], look: [10.25, 1.72, 2.4], fit: { ...STORY_WALL, max: 4.6 } });
  // Bauecke: Sperrholz, Kanthölzer, Kappsäge
  const shop = group();
  for (let k = 0; k < 3; k++) B(shop, 0.1, 0.1, 1.3, frame, -0.9 + k * 0.9, 0, 0);
  for (let k = 0; k < 7; k++) B(shop, 2.44, 0.018, 1.22, plywood, (k % 2) * 0.03, 0.1 + k * 0.018, (k % 3) * 0.01);
  for (let k = 0; k < 4; k++) B(shop, 3.0, 0.07, 0.07, frame, 0.1, 0.24 + k * 0.07, 0.4 - k * 0.04, 0.02 * k);
  ctx.place(item(shop, { vocab: "plywood" }), 9.6, -0.1, Math.PI / 2);
  const saw = group();
  sawhorse(saw, -0.5, 0, frame, 0.8);
  sawhorse(saw, 0.5, 0, frame, 0.8);
  B(saw, 1.4, 0.03, 0.45, plywood, 0, 0.8, 0);
  B(saw, 0.42, 0.08, 0.36, mat("#3b6a8a", { surf: "metal" }), 0, 0.83, 0);
  const arm = group(saw, [0, 0.95, -0.1]);
  arm.rotation.x = 0.5;
  B(arm, 0.12, 0.14, 0.32, mat("#3b6a8a", { surf: "metal" }), 0, 0, 0.1);
  M(G.cyl(0.13, 0.13, 0.012, 32), alu, [0.07, 0.02, 0.16], [0, 0, Math.PI / 2], arm);
  M(G.cyl(0.15, 0.15, 0.06, 24, true), mat("#2b2826"), [0.04, 0.03, 0.16], [0, 0, Math.PI / 2], arm);
  ctx.place(item(saw, { vocab: "saw" }), 7.3, 1.0, Math.PI / 2 + 0.1);
  piece(ctx, "metal_toolbox", { vocab: "toolbox" }, 8.4, 0.2, 0.4, { scale: 1.0 });
  prop(ctx, "handsaw_wood", "saw", [7.35, 0.83, 0.75], 1.4);
  prop(ctx, "measuring_tape_01", "tapeMeasure", [7.25, 0.83, 1.35], 0.4);
  piece(ctx, "wooden_ladder_02", { vocab: "ladder" }, 10.6, -3.3, -Math.PI / 2, { scale: 1.15 });

  // -------------------------------------------------------------------------
  // Süden: Maske und Kostüm, Verpflegung an der Tür, Writers' Corner mit Whiteboard und Regal
  // -------------------------------------------------------------------------
  const makeup = makeupStation({ top: mat("#e9e2d6"), body: mat("#3b3634"), frame: mat("#2b2624"), mirror: mat("#c5d0d4"), bulb: glow("#fff2d8", { hdr: 2.2 }), extra: [mat("#c9a35a"), mat("#b4532a"), mat("#2b2624"), mat("#e7c9b0")] });
  ctx.place(item(makeup, { vocab: "makeupMirror" }), 6.2, D / 2 - 0.35, Math.PI);
  ctx.lampLight([6.2, 1.9, D / 2 - 0.7]);
  piece(ctx, "dining_chair_02", { vocab: "chair", movable: true, id: "maske-stuhl" }, 6.2, D / 2 - 1.15, 0.15, { scale: 1.0 });
  const rack = costumeRack({ metal: alu, tire, coat: mat("#5a3b2a"), blazer: mat("#2f3b52"), dress: mat("#7c2a2a"), shirt: mat("#e9e2d6"), hat: mat("#3b3634"), shoe: mat("#2b2624"), hanger: mat("#3b2a1f") });
  ctx.place(item(rack, { vocab: "costume" }), 8.9, D / 2 - 1.0, Math.PI - 0.2);
  ctx.spot("kostuem", rack, { eye: [7.4, 1.62, 3.4], look: [8.9, 1.2, D / 2 - 1.0] });
  ctx.place(item(foldingScreen({ frame: mat("#a07a55"), cloth: mat("#e9dcc4", { side: THREE.DoubleSide }) }), { vocab: "costume" }), 10.3, D / 2 - 1.6, -1.2);
  piece(ctx, "CoffeeCart_01", { vocab: "coffeeCart" }, 3.4, D / 2 - 0.7, Math.PI, { scale: 0.86 });
  const caseLabel = (txt: string) =>
    mat("#ffffff", {
      map: canvasTex(
        512,
        160,
        (c, w, h) => {
          c.fillStyle = "#24201e";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#efe7da";
          c.font = `800 64px ${SANS}`;
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(txt, w / 2, h / 2 + 4);
        },
        { wrap: false },
      ),
    });
  const cases = group();
  const caseM = { body: mat("#24201e"), metal: alu };
  cases.add(flightCase(1.2, 0.7, 0.7, { ...caseM, label: caseLabel("CAM A") }));
  const c2 = flightCase(1.0, 0.55, 0.6, { ...caseM, label: caseLabel("LENSES") });
  c2.position.set(0.05, 0.7, 0.02);
  c2.rotation.y = 0.06;
  cases.add(c2);
  const c3 = flightCase(0.9, 0.9, 0.7, { ...caseM, label: caseLabel("GRIP") });
  c3.position.set(1.25, 0, -0.1);
  c3.rotation.y = -0.12;
  cases.add(c3);
  ctx.place(item(cases, { vocab: "flightCase" }), -10.2, 6.0, Math.PI / 2);
  ctx.place(item(flightCase(0.8, 0.5, 0.55, { ...caseM, label: caseLabel("SOUND") }), { vocab: "flightCase" }), -8.6, 6.4, Math.PI + 0.2);
  // Schild mit dem Raumnamen neben der Tür
  const sign = group();
  B(sign, 1.2, 0.36, 0.03, mat("#1b1817"), 0, 0, 0.015);
  M(G.plane(1.16, 0.32), ctx.signSlot(1.16 / 0.32), [0, 0.18, 0.031], undefined, sign);
  ctx.place(item(sign, { vocab: "sign", block: false, noBlob: true }), -0.5, D / 2 - 0.02, Math.PI, { y: 1.5 });
  // Whiteboard und Regal
  const wbRy = Math.PI - 0.3;
  const wbX = -5.6;
  const wbZ = 5.3;
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT, { glow: 0.0 }), { frame: mat("#c9ccce"), dark: mat("#1f1b19") }), { vocab: "whiteboard" });
  ctx.place(wb, wbX, wbZ, wbRy);
  ctx.spot("whiteboard", wb, boardView(wbX, wbZ, wbRy));
  const [shX, shZ] = besideBoard(wbX, wbZ, wbRy, -1.7);
  const shelf = item(roomShelf("studio"), { vocab: "shelf" });
  ctx.place(shelf, shX, shZ, wbRy);
  ctx.spot("shelf", shelf, shelfView(shX, shZ, wbRy));
  ctx.place(item(potted("pachira_aquatica_01", 1, { clay: true, w: 0.5, h: 0.42, scale: 1.0 }), { vocab: "plant", movable: true, id: "terrasse-pflanze" }), -3.2, D / 2 - 0.5, 0);

  // Laufzonen: Terrasse ohne Podest, Podest selbst
  ctx.zone({ x0: -W / 2 + 0.35, z0: pz1, x1: W / 2 - 0.4, z1: D / 2 - 0.35, level: 0, y: 0 });
  ctx.zone({ x0: -W / 2 + 0.35, z0: -D / 2 + 0.35, x1: px0, z1: pz1, level: 0, y: 0 });
  ctx.zone({ x0: px1, z0: -D / 2 + 0.35, x1: W / 2 - 0.4, z1: pz1, level: 0, y: 0 });
  ctx.zone({ x0: px0 + 0.4, z0: pz0 + 0.7, x1: px1 - 0.4, z1: pz1, level: 0, y: PY });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 1.4, z: 5.6, yaw: 0.2, pitch: 0.05 },
    sunAz: 2.45,
    sunSize: 0.012,
    defaults: { wall: "#e6d8bf", floor: "terrazzo", accent: "#8a3a2a", light: "abend" },
    exposure: 1.0,
    moods: {
      morgen: { elev: 0.42, az: 0.25 },
      mittag: { elev: 0.95, az: 0.1 },
      abend: { elev: 0.3, az: 0.0 },
      nacht: { exp: 1.5, lamp: 12 },
    },
    fog: { color: "#d9dfe2", near: 300, far: 6400, byMood: { abend: "#e3c4a6", nacht: "#1d2438" } },
    far: 3600,
    envAt: [0, 1.8, 0],
  };
};
