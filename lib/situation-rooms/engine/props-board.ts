import * as THREE from "three";
import { B, C, G, M, RB, group, mat, rod } from "./kit";

/**
 * Das Whiteboard jedes Raums – angeklickt öffnet sich das digitale Whiteboard. Die Schreibfläche
 * bekommt ein austauschbares Material (`ctx.boardSlot`), auf dem die Vorschau des eigenen Boards
 * erscheint. Ursprung unten mittig, Vorderseite nach +z. Schreibfläche 1,8 × 1,2 m (3 : 2).
 */
type Mat = THREE.Material;

export const BOARD_W = 1.8;
export const BOARD_H = 1.2;
export const BOARD_ASPECT = BOARD_W / BOARD_H;

/** Marker, Schwamm und Ablage unter der Schreibfläche. */
function tray(g: THREE.Object3D, w: number, y: number, z: number, frame: Mat) {
  B(g, w, 0.022, 0.075, frame, 0, y, z + 0.035);
  B(g, w, 0.04, 0.008, frame, 0, y, z + 0.072);
  const inks = ["#1C120C", "#F26A21", "#2F6FB5", "#2F8A4C"];
  inks.forEach((c, i) => {
    const pen = group(g, [-w * 0.36 + i * 0.085, y + 0.035, z + 0.04]);
    pen.rotation.y = (i % 2 ? 0.06 : -0.04) + Math.PI / 2;
    M(G.cyl(0.0085, 0.0085, 0.11, 10), mat("#f4f1ec"), [0, 0, 0], [0, 0, Math.PI / 2], pen);
    M(G.cyl(0.0095, 0.0095, 0.035, 10), mat(c), [0.06, 0, 0], [0, 0, Math.PI / 2], pen);
  });
  // Schwamm
  RB(g, 0.13, 0.035, 0.055, 0.01, mat("#2b2522"), w * 0.28, y + 0.022, z + 0.035);
  B(g, 0.12, 0.012, 0.05, mat("#d9d4cd"), w * 0.28, y + 0.022, z + 0.035);
}

/** Rahmen aus Aluminiumprofil um die Schreibfläche (Mittelpunkt cy). */
function frame(g: THREE.Object3D, surface: Mat, cy: number, frameM: Mat, cap: Mat) {
  const W = BOARD_W;
  const H = BOARD_H;
  const p = 0.028;
  B(g, W + 0.01, H + 0.01, 0.018, mat("#f3f3f1"), 0, cy - H / 2 - 0.005, 0);
  M(G.plane(W, H), surface, [0, cy, 0.0095], undefined, g, { noShadow: true });
  B(g, W + p * 2, p, 0.032, frameM, 0, cy + H / 2, 0.002);
  B(g, W + p * 2, p, 0.032, frameM, 0, cy - H / 2 - p, 0.002);
  for (const s of [-1, 1]) B(g, p, H, 0.032, frameM, s * (W / 2 + p / 2), cy - H / 2, 0.002);
  // Eckkappen
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) RB(g, 0.05, 0.05, 0.04, 0.008, cap, sx * (W / 2 + p / 2), cy + sy * (H / 2 + p / 2) - 0.025, 0.003);
}

/** Mobiles Whiteboard auf zwei Füßen mit Rollen (Büro, Labor, Studio, Werkstatt, Rathaus). */
export function mobileWhiteboard(surface: Mat, o: { frame: Mat; dark: Mat; cap?: Mat }) {
  const g = group();
  const cy = 1.42;
  const cap = o.cap ?? o.dark;
  frame(g, surface, cy, o.frame, cap);
  tray(g, BOARD_W * 0.62, cy - BOARD_H / 2 - 0.06, 0.0, o.frame);
  for (const s of [-1, 1]) {
    const x = s * (BOARD_W / 2 + 0.07);
    // Pfosten mit Drehgelenk
    B(g, 0.034, 1.98, 0.034, o.frame, x, 0.1, 0);
    C(g, 0.03, 0.03, 0.05, cap, x, cy - 0.025, 0).rotation.z = Math.PI / 2;
    // Fuß
    RB(g, 0.06, 0.045, 0.66, 0.012, o.frame, x, 0.075, 0);
    for (const z of [-0.3, 0.3]) {
      C(g, 0.014, 0.014, 0.04, o.dark, x, 0.04, z, 8);
      const w = M(G.cyl(0.036, 0.036, 0.03, 16), o.dark, [x, 0.036, z], [0, 0, Math.PI / 2], g);
      w.userData.noShadow = true;
    }
  }
  return g;
}

/** Whiteboard an der Wand (Ursprung Unterkante der Ablage, Wandebene z = 0). */
export function wallWhiteboard(surface: Mat, o: { frame: Mat; dark: Mat }) {
  const g = group();
  const cy = BOARD_H / 2 + 0.08;
  frame(g, surface, cy, o.frame, o.dark);
  tray(g, BOARD_W * 0.6, 0.0, 0.0, o.frame);
  return g;
}

/** Atelierstaffelei mit großer, weiß grundierter Tafel (Dachstube). */
export function easelWhiteboard(surface: Mat, o: { wood: Mat; dark: Mat }) {
  const g = group();
  const lean = 0.09;
  const board = group(g, [0, 0.0, 0.0]);
  // Holzbeine: zwei vorn, eins hinten
  rod(g, [-0.62, 0, 0.16], [-0.06, 2.42, -0.07], 0.022, o.wood, 8);
  rod(g, [0.62, 0, 0.16], [0.06, 2.42, -0.07], 0.022, o.wood, 8);
  rod(g, [0, 0, -0.78], [0, 2.28, -0.1], 0.02, o.wood, 8);
  rod(g, [-0.5, 0.62, 0.13], [0.5, 0.62, 0.13], 0.016, o.wood, 8);
  // Ablage
  B(g, 1.95, 0.04, 0.12, o.wood, 0, 0.7, 0.16);
  B(g, 1.95, 0.05, 0.016, o.wood, 0, 0.72, 0.22);
  // Tafel leicht nach hinten geneigt
  board.position.set(0, 0.74, 0.19);
  board.rotation.x = -lean;
  B(board, BOARD_W + 0.06, BOARD_H + 0.06, 0.035, mat("#efe8dc"), 0, 0, -0.02);
  M(G.plane(BOARD_W, BOARD_H), surface, [0, BOARD_H / 2 + 0.03, 0.0], undefined, board, { noShadow: true });
  // Klemmleiste oben
  B(board, 0.5, 0.06, 0.05, o.wood, 0, BOARD_H + 0.04, -0.01);
  // Pinsel und Stifte in einer Dose auf der Ablage
  const jar = group(g, [0.72, 0.74, 0.16]);
  C(jar, 0.045, 0.04, 0.12, o.dark, 0, 0, 0, 14);
  for (let i = 0; i < 4; i++) rod(jar, [(i - 1.5) * 0.012, 0.05, 0], [(i - 1.5) * 0.03, 0.26, (i % 2 ? 0.02 : -0.02)], 0.005, mat(["#F26A21", "#1C120C", "#2F6FB5", "#c9a35a"][i]), 6);
  return g;
}

/** Blickpunkt vor einer Tafel: Abstand d, Augenhöhe, Ziel Mitte der Schreibfläche. */
export function boardView(x: number, z: number, ry: number, d = 2.25, centerY = 1.42) {
  return {
    eye: [x + Math.sin(ry) * d, 1.6, z + Math.cos(ry) * d] as [number, number, number],
    look: [x, centerY, z] as [number, number, number],
  };
}

/** Platz neben einer Tafel (x, z, Drehung ry): `side` Meter entlang der Tafel, etwas nach vorn. */
export function besideBoard(x: number, z: number, ry: number, side: number, forward = 0.15): [number, number] {
  return [x + Math.cos(ry) * side + Math.sin(ry) * forward, z - Math.sin(ry) * side + Math.cos(ry) * forward];
}
