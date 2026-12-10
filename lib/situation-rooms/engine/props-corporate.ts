import * as THREE from "three";
import { B, C, G, M, RB, bake as bakeKeep, group, mat, glow, rod } from "./kit";
import type { VocabKey } from "../vocab";

/**
 * Bauteile der Corporate-Education-Räume (alles aus Grundkörpern): Büro 2035, Smart Factory und
 * die Simulationsstation. Ursprung jeweils mittig auf dem Boden, Vorderseite zeigt nach +z.
 */
type Mat = THREE.Material;
const DS = THREE.DoubleSide;

// ---------------------------------------------------------------------------
// Büro 2035
// ---------------------------------------------------------------------------

/** Höhenverstellbarer Schreibtisch (T-Füße, Teleskopsäulen) */
export function standingDesk(w: number, d: number, o: { top: Mat; frame: Mat; h?: number }) {
  const g = group();
  const h = o.h ?? 0.74;
  B(g, w, 0.025, d, o.top, 0, h - 0.025, 0);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.14);
    B(g, 0.07, 0.03, d - 0.06, o.frame, x, 0, 0);
    B(g, 0.075, h * 0.45, 0.055, o.frame, x, 0.03, 0);
    B(g, 0.06, h * 0.5, 0.045, o.frame, x, 0.03 + h * 0.42, 0);
    B(g, 0.05, 0.035, d - 0.16, o.frame, x, h - 0.06, 0);
  }
  B(g, w - 0.36, 0.045, 0.035, o.frame, 0, h - 0.09, -d / 2 + 0.12);
  B(g, 0.09, 0.018, 0.035, mat("#1d1d1d"), w / 2 - 0.22, h - 0.045, d / 2 - 0.02);
  return g;
}

/** Monitor auf Arm mit Bild; Fuß an der Tischkante */
export function armMonitor(w: number, h: number, screen: Mat, o: { body: Mat }) {
  const g = group();
  B(g, 0.08, 0.02, 0.1, o.body, 0, 0, -0.04);
  C(g, 0.016, 0.016, 0.32, o.body, 0, 0.02, -0.05, 10);
  rod(g, [0, 0.33, -0.05], [0, 0.36, 0.06], 0.014, o.body);
  B(g, w + 0.02, h + 0.02, 0.022, o.body, 0, 0.36 - h / 2, 0.07);
  M(G.plane(w, h), screen, [0, 0.36, 0.0815], undefined, g, { soft: true });
  return g;
}

/** Tastatur und Maus */
export function keyboardSet(o: { body: Mat }) {
  const g = group();
  B(g, 0.42, 0.014, 0.13, o.body, 0, 0, 0);
  RB(g, 0.06, 0.02, 0.1, 0.01, o.body, 0.3, 0, 0.01);
  return g;
}

/** Headset auf dem Tisch */
export function headset(o: { body: Mat; pad: Mat }) {
  const g = group();
  M(G.torus(0.085, 0.008, 6, 24, Math.PI), o.body, [0, 0.03, 0], [Math.PI / 2, 0, 0], g);
  for (const s of [-1, 1]) RB(g, 0.05, 0.065, 0.03, 0.012, o.pad, s * 0.085, 0, 0, [0, 0, 0]);
  rod(g, [0.085, 0.03, 0.02], [0.03, 0.03, 0.09], 0.004, o.body, 6);
  return g;
}

/** Schallgedämmte Telefonkabine mit Glastür, Ablage und Hocker */
export function phoneBooth(o: { shell: Mat; felt: Mat; glass: Mat; light: Mat; seat: Mat; frame: Mat }) {
  const g = group();
  const w = 1.05;
  const d = 1.05;
  const h = 2.25;
  B(g, w, 0.06, d, o.shell, 0, 0, 0);
  B(g, w, 0.1, d, o.shell, 0, h - 0.1, 0);
  for (const s of [-1, 1]) B(g, 0.06, h - 0.16, d, o.shell, s * (w / 2 - 0.03), 0.06, 0);
  B(g, w - 0.12, h - 0.16, 0.06, o.shell, 0, 0.06, -d / 2 + 0.03);
  B(g, w - 0.14, h - 0.4, 0.03, o.felt, 0, 0.2, -d / 2 + 0.075);
  for (const s of [-1, 1]) B(g, 0.03, h - 0.4, d - 0.2, o.felt, s * (w / 2 - 0.075), 0.2, 0);
  B(g, w - 0.14, 0.03, 0.34, o.shell, 0, 1.02, -d / 2 + 0.25);
  B(g, w - 0.24, 0.02, 0.05, o.light, 0, h - 0.13, 0.05);
  // Glastür mit Rahmen und Griff
  B(g, w - 0.12, 0.04, 0.04, o.frame, 0, 0.06, d / 2 - 0.02);
  B(g, w - 0.12, 0.04, 0.04, o.frame, 0, h - 0.14, d / 2 - 0.02);
  B(g, w - 0.14, h - 0.24, 0.012, o.glass, 0, 0.1, d / 2 - 0.02);
  B(g, 0.025, 0.4, 0.03, o.frame, w / 2 - 0.16, 0.95, d / 2 + 0.01);
  C(g, 0.17, 0.17, 0.04, o.seat, 0, 0.6, 0.05, 24);
  C(g, 0.025, 0.025, 0.56, o.frame, 0, 0.04, 0.05, 10);
  C(g, 0.2, 0.2, 0.02, o.frame, 0, 0.06, 0.05, 24);
  return g;
}

/** Serviceroboter: Sockel mit Lidar, schlanker Körper, Tablett, Kopf mit Bildschirm */
export function serviceRobot(face: Mat, o: { body: Mat; dark: Mat; accent?: Mat; tray?: boolean }) {
  const g = group();
  RB(g, 0.52, 0.2, 0.52, 0.09, o.body, 0, 0.03, 0);
  C(g, 0.13, 0.13, 0.035, o.dark, 0, 0.23, 0, 24);
  C(g, 0.14, 0.19, 0.6, o.body, 0, 0.26, 0, 32);
  if (o.tray !== false) {
    B(g, 0.42, 0.022, 0.32, o.dark, 0, 0.86, 0.05);
    B(g, 0.42, 0.04, 0.012, o.dark, 0, 0.882, 0.205);
  }
  if (o.accent) C(g, 0.141, 0.141, 0.025, o.accent, 0, 0.7, 0, 32);
  C(g, 0.04, 0.04, 0.22, o.dark, 0, 0.86, -0.06, 12);
  const head = group(g, [0, 1.1, -0.04]);
  head.rotation.x = -0.14;
  RB(head, 0.36, 0.25, 0.06, 0.025, o.body, 0, 0, 0);
  M(G.plane(0.31, 0.2), face, [0, 0.125, 0.031], undefined, head, { soft: true });
  return g;
}

/** Glaswand mit schmalem Rahmen (Meetingraum); Länge entlang x */
export function glassPartition(len: number, h: number, o: { frame: Mat; glass: Mat; door?: number }) {
  const g = group();
  B(g, len, 0.05, 0.06, o.frame, 0, 0, 0);
  B(g, len, 0.06, 0.06, o.frame, 0, h - 0.06, 0);
  const n = Math.max(1, Math.round(len / 1.4));
  for (let i = 0; i <= n; i++) B(g, 0.04, h, 0.06, o.frame, -len / 2 + (i * len) / n, 0, 0);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + ((i + 0.5) * len) / n;
    if (o.door === i) continue;
    B(g, len / n - 0.04, h - 0.11, 0.012, o.glass, x, 0.05, 0);
    // Sichtschutzstreifen
    B(g, len / n - 0.04, 0.08, 0.014, mat("#e9e4dc", { transparent: true, opacity: 0.55 }), x, 1.05, 0);
  }
  return g;
}

/** Schließfachwand mit kleinen Displays */
export function lockers(cols: number, rows: number, o: { body: Mat; door: Mat; screen: Mat }) {
  const g = group();
  const cw = 0.42;
  const rh = 0.46;
  B(g, cols * cw + 0.04, rows * rh + 0.12, 0.5, o.body, 0, 0, 0);
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      const x = -((cols - 1) * cw) / 2 + c * cw;
      const y = 0.1 + r * rh;
      B(g, cw - 0.02, rh - 0.02, 0.02, o.door, x, y, 0.255);
      B(g, 0.08, 0.035, 0.005, o.screen, x + cw * 0.28, y + rh - 0.12, 0.266);
    }
  return g;
}

/** Multifunktionsdrucker */
export function printerBox(o: { body: Mat; dark: Mat; screen: Mat }) {
  const g = group();
  B(g, 0.62, 0.62, 0.6, o.body, 0, 0.12, 0);
  B(g, 0.66, 0.12, 0.62, o.dark, 0, 0, 0);
  B(g, 0.56, 0.12, 0.5, o.body, 0, 0.74, -0.02);
  B(g, 0.5, 0.02, 0.22, mat("#f6f3ee"), 0, 0.6, 0.22);
  RB(g, 0.2, 0.03, 0.12, 0.01, o.dark, 0.18, 0.86, 0.2, [-0.5, 0, 0]);
  M(G.plane(0.16, 0.08), o.screen, [0.18, 0.89, 0.21], [-1.07, 0, 0], g, { soft: true });
  return g;
}

/** Hängende Akustik-Baffeln (Filz), Länge entlang x */
export function baffles(n: number, len: number, o: { felt: Mat; wire: Mat; gap?: number }) {
  const g = group();
  const gap = o.gap ?? 0.5;
  for (let i = 0; i < n; i++) {
    const z = -((n - 1) * gap) / 2 + i * gap;
    B(g, len, 0.45, 0.035, o.felt, 0, -0.75, z);
    for (const s of [-1, 1]) rod(g, [s * len * 0.4, -0.3, z], [s * len * 0.4, 0, z], 0.003, o.wire, 4);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Smart Factory
// ---------------------------------------------------------------------------

export interface RobotMats {
  paint: Mat;
  dark: Mat;
  steel: Mat;
}

/**
 * Sechsachs-Industrieroboter (Sockel bei y = 0, Arm zeigt nach +x).
 * pose: Drehung Säule, Schulter, Ellbogen, Handgelenk (rad)
 */
export function industrialRobot(o: RobotMats, pose: [number, number, number, number], tool: "torch" | "gripper" = "torch", k = 1) {
  const g = group();
  C(g, 0.4 * k, 0.44 * k, 0.22 * k, o.dark, 0, 0, 0, 32);
  const j1 = group(g, [0, 0.22 * k, 0]);
  j1.rotation.y = pose[0];
  C(j1, 0.3 * k, 0.36 * k, 0.34 * k, o.paint, 0, 0, 0, 32);
  RB(j1, 0.5 * k, 0.26 * k, 0.42 * k, 0.05 * k, o.paint, 0.08 * k, 0.3 * k, 0);
  const j2 = group(j1, [0.16 * k, 0.5 * k, 0]);
  j2.rotation.z = pose[1];
  M(G.cyl(0.2 * k, 0.2 * k, 0.46 * k, 28), o.dark, [0, 0, 0], [Math.PI / 2, 0, 0], j2);
  RB(j2, 0.3 * k, 1.2 * k, 0.28 * k, 0.07 * k, o.paint, 0, 0, 0);
  const j3 = group(j2, [0, 1.15 * k, 0]);
  j3.rotation.z = pose[2];
  M(G.cyl(0.16 * k, 0.16 * k, 0.4 * k, 28), o.dark, [0, 0, 0], [Math.PI / 2, 0, 0], j3);
  RB(j3, 0.42 * k, 0.32 * k, 0.32 * k, 0.06 * k, o.paint, -0.12 * k, -0.16 * k, 0);
  M(G.cyl(0.11 * k, 0.13 * k, 0.95 * k, 24), o.paint, [0.52 * k, 0, 0], [0, 0, Math.PI / 2], j3);
  const j4 = group(j3, [1.0 * k, 0, 0]);
  j4.rotation.z = pose[3];
  M(G.cyl(0.08 * k, 0.08 * k, 0.24 * k, 20), o.dark, [0, 0, 0], [Math.PI / 2, 0, 0], j4);
  C(j4, 0.06 * k, 0.06 * k, 0.08 * k, o.steel, 0.1 * k, -0.04 * k, 0, 16).rotation.z = Math.PI / 2;
  if (tool === "torch") {
    rod(j4, [0.14 * k, 0, 0], [0.3 * k, -0.22 * k, 0], 0.03 * k, o.dark, 10);
    rod(j4, [0.3 * k, -0.22 * k, 0], [0.33 * k, -0.34 * k, 0], 0.014 * k, o.steel, 8);
    rod(j3, [-0.2 * k, 0.1 * k, 0.12 * k], [0.9 * k, 0.12 * k, 0.12 * k], 0.018 * k, o.dark, 8);
  } else {
    B(j4, 0.06 * k, 0.24 * k, 0.32 * k, o.steel, 0.17 * k, -0.12 * k, 0);
    for (const s of [-1, 1]) B(j4, 0.12 * k, 0.03 * k, 0.04 * k, o.dark, 0.24 * k, -0.12 * k, s * 0.12 * k);
  }
  return g;
}

/** Kollaborativer Roboter (Cobot): schlank, hell, runde Gelenke */
export function cobotArm(o: { body: Mat; joint: Mat; steel: Mat }, pose: [number, number, number]) {
  const g = group();
  C(g, 0.08, 0.09, 0.05, o.steel, 0, 0, 0, 24);
  const j1 = group(g, [0, 0.05, 0]);
  j1.rotation.y = pose[0];
  C(j1, 0.065, 0.065, 0.13, o.body, 0, 0, 0, 24);
  C(j1, 0.068, 0.068, 0.035, o.joint, 0, 0.13, 0, 24);
  const j2 = group(j1, [0, 0.2, 0]);
  j2.rotation.z = pose[1];
  M(G.cyl(0.07, 0.07, 0.15, 24), o.joint, [0, 0, 0], [Math.PI / 2, 0, 0], j2);
  C(j2, 0.045, 0.045, 0.42, o.body, 0, 0, 0.07, 20);
  const j3 = group(j2, [0, 0.44, 0.07]);
  j3.rotation.z = pose[2];
  M(G.cyl(0.058, 0.058, 0.13, 24), o.joint, [0, 0, 0], [Math.PI / 2, 0, 0], j3);
  M(G.cyl(0.038, 0.038, 0.38, 20), o.body, [0.19, 0, -0.06], [0, 0, Math.PI / 2], j3);
  const j4 = group(j3, [0.38, 0, -0.06]);
  M(G.cyl(0.045, 0.045, 0.1, 20), o.joint, [0, 0, 0], [Math.PI / 2, 0, 0], j4);
  C(j4, 0.04, 0.04, 0.09, o.body, 0, -0.12, 0, 20);
  B(j4, 0.09, 0.04, 0.06, o.steel, 0, -0.17, 0);
  for (const s of [-1, 1]) B(j4, 0.014, 0.06, 0.04, o.steel, s * 0.03, -0.23, 0);
  return g;
}

/** Förderband (Länge entlang x, Oberkante bei h) */
export function conveyor(len: number, o: { frame: Mat; belt: Mat; rail: Mat; h?: number; w?: number }) {
  const g = group();
  const h = o.h ?? 0.86;
  const w = o.w ?? 0.62;
  B(g, len, 0.012, w - 0.06, o.belt, 0, h - 0.012, 0);
  for (const s of [-1, 1]) {
    B(g, len, 0.16, 0.04, o.frame, 0, h - 0.15, s * (w / 2 - 0.02));
    B(g, len, 0.05, 0.02, o.rail, 0, h + 0.005, s * (w / 2 - 0.005));
  }
  for (let x = -len / 2 + 0.35; x <= len / 2 - 0.3; x += 1.6)
    for (const s of [-1, 1]) {
      B(g, 0.05, h - 0.16, 0.05, o.frame, x, 0, s * (w / 2 - 0.06));
      B(g, 0.12, 0.012, 0.12, o.frame, x, 0, s * (w / 2 - 0.06));
    }
  for (const s of [-1, 1]) M(G.cyl(0.05, 0.05, w - 0.06, 20), o.rail, [s * (len / 2 - 0.05), h - 0.05, 0], [Math.PI / 2, 0, 0], g);
  B(g, 0.3, 0.35, 0.28, o.frame, len / 2 - 0.35, h - 0.6, w / 2 + 0.05);
  return g;
}

/** Werkstück (Gehäuse aus Aluminium) */
export function workpiece(m: Mat, dark: Mat) {
  const g = group();
  RB(g, 0.24, 0.1, 0.18, 0.02, m, 0, 0, 0);
  C(g, 0.045, 0.045, 0.02, dark, 0, 0.1, 0, 16);
  return g;
}

/** CNC-Bearbeitungszentrum: Gehäuse, Schiebetür mit Fenster, Bedienpult am Schwenkarm */
export function cncMachine(screen: Mat, o: { body: Mat; dark: Mat; glass: Mat; accent: Mat }) {
  const g = group();
  B(g, 2.5, 0.25, 1.9, o.dark, 0, 0, 0);
  B(g, 2.4, 1.85, 1.8, o.body, 0, 0.25, 0);
  B(g, 2.2, 0.35, 1.6, o.body, 0, 2.1, -0.05);
  B(g, 1.2, 1.15, 0.02, o.dark, -0.3, 0.6, 0.905);
  B(g, 0.9, 0.75, 0.012, o.glass, -0.3, 0.8, 0.92);
  B(g, 0.04, 0.5, 0.05, o.accent, 0.22, 0.9, 0.94);
  B(g, 2.4, 0.08, 0.02, o.accent, 0, 1.95, 0.905);
  // Bedienpult
  rod(g, [1.25, 1.6, 0.6], [1.45, 1.6, 0.95], 0.03, o.dark);
  const p = group(g, [1.45, 1.2, 0.98]);
  p.rotation.y = -0.4;
  B(p, 0.5, 0.62, 0.08, o.dark, 0, 0, 0);
  M(G.plane(0.42, 0.3), screen, [0, 0.42, 0.041], undefined, p, { soft: true });
  for (let i = 0; i < 6; i++) B(p, 0.05, 0.04, 0.02, i === 5 ? mat("#c8342a") : o.body, -0.15 + i * 0.06, 0.08, 0.045);
  // Späneförderer
  B(g, 0.5, 0.75, 0.9, o.dark, -1.45, 0, -0.2);
  return g;
}

/** Hochregallager mit Behältern und Regalbediengerät (Länge entlang x) */
export function highBayRack(len: number, h: number, o: { steel: Mat; beam: Mat; bins: Mat[]; mast: Mat }) {
  const g = group();
  const d = 1.0;
  const bays = Math.round(len / 0.9);
  const levels = Math.round(h / 0.55);
  for (let i = 0; i <= bays; i++) for (const z of [-d / 2, d / 2]) B(g, 0.07, h, 0.07, o.steel, -len / 2 + (i * len) / bays, 0, z);
  for (let l = 0; l <= levels; l++) for (const z of [-d / 2, d / 2]) B(g, len, 0.06, 0.05, o.beam, 0, 0.12 + l * (h / levels) - 0.06, z);
  let k = 0;
  for (let i = 0; i < bays; i++)
    for (let l = 0; l < levels; l++) {
      if ((i * 7 + l * 3) % 9 === 4) continue;
      const x = -len / 2 + ((i + 0.5) * len) / bays;
      RB(g, (len / bays) * 0.82, h / levels - 0.16, d * 0.85, 0.02, o.bins[k++ % o.bins.length], x, 0.12 + l * (h / levels), 0);
    }
  // Regalbediengerät in der Gasse davor
  B(g, len + 0.4, 0.1, 0.18, o.mast, 0, 0, d / 2 + 0.45);
  B(g, len + 0.4, 0.1, 0.12, o.mast, 0, h + 0.05, d / 2 + 0.45);
  const mx = len * 0.18;
  B(g, 0.22, h, 0.22, o.mast, mx, 0.1, d / 2 + 0.45);
  B(g, 0.7, 0.12, 0.8, o.mast, mx + 0.1, h * 0.55, d / 2 + 0.2);
  return g;
}

/** Fahrerloses Transportfahrzeug mit Lidar und Lichtband (Leuchtfarbe über `light`) */
export function agv(o: { body: Mat; dark: Mat; light: Mat; load?: Mat }) {
  const g = group();
  RB(g, 1.1, 0.3, 0.74, 0.05, o.body, 0, 0.03, 0);
  B(g, 1.1, 0.03, 0.75, o.dark, 0, 0.02, 0);
  B(g, 1.02, 0.025, 0.012, o.light, 0, 0.2, 0.372);
  B(g, 1.02, 0.025, 0.012, o.light, 0, 0.2, -0.372);
  C(g, 0.05, 0.06, 0.06, o.dark, 0.46, 0.33, 0.28, 16);
  if (o.load) {
    B(g, 0.9, 0.04, 0.62, o.dark, 0, 0.33, 0);
    RB(g, 0.56, 0.28, 0.4, 0.02, o.load, -0.15, 0.37, 0);
  }
  return g;
}

/** Signalsäule: drei Leuchtringe (unten grün, Mitte gelb, oben rot) */
export function signalTower(lamps: [Mat, Mat, Mat], o: { pole: Mat }, h = 0.5) {
  const g = group();
  C(g, 0.03, 0.03, h, o.pole, 0, 0, 0, 12);
  lamps.forEach((m, i) => C(g, 0.045, 0.045, 0.075, m, 0, h + i * 0.08, 0, 20));
  C(g, 0.046, 0.046, 0.02, o.pole, 0, h + 0.24, 0, 20);
  return g;
}

/** Schutzzaun: Pfosten und Gitter (Länge entlang x) */
export function fence(len: number, h: number, o: { post: Mat; mesh: Mat }) {
  const g = group();
  const n = Math.max(1, Math.round(len / 1.5));
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + (i * len) / n;
    B(g, 0.05, h, 0.05, o.post, x, 0, 0);
    B(g, 0.16, 0.01, 0.12, o.post, x, 0, 0);
  }
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + ((i + 0.5) * len) / n;
    M(G.plane(len / n - 0.06, h - 0.25), o.mesh, [x, 0.15 + (h - 0.25) / 2, 0], undefined, g, { noShadow: true });
    B(g, len / n - 0.06, 0.03, 0.025, o.post, x, 0.13, 0);
    B(g, len / n - 0.06, 0.03, 0.025, o.post, x, h - 0.1, 0);
  }
  return g;
}

/** Lichtvorhang: zwei Säulen mit Sensorleiste */
export function lightCurtain(span: number, o: { body: Mat; strip: Mat }) {
  const g = group();
  for (const s of [-1, 1]) {
    B(g, 0.06, 1.7, 0.06, o.body, (s * span) / 2, 0, 0);
    B(g, 0.02, 1.5, 0.01, o.strip, (s * span) / 2 - s * 0.031, 0.12, 0);
  }
  return g;
}

/** Not-Aus an einer Säule */
export function eStop(o: { post: Mat; box: Mat; red: Mat }) {
  const g = group();
  B(g, 0.06, 1.1, 0.06, o.post, 0, 0, 0);
  B(g, 0.14, 0.14, 0.12, o.box, 0, 1.1, 0.02);
  C(g, 0.045, 0.05, 0.05, o.red, 0, 1.17, 0.09, 20).rotation.x = Math.PI / 2;
  return g;
}

/** Industrieller 3D-Drucker: Schrank mit Fenster und Innenlicht */
export function industrialPrinter(screen: Mat, o: { body: Mat; dark: Mat; glass: Mat; inner: Mat; part: Mat }) {
  const g = group();
  B(g, 1.0, 1.9, 0.95, o.body, 0, 0, 0);
  B(g, 0.7, 0.75, 0.02, o.inner, -0.05, 0.75, 0.47);
  B(g, 0.72, 0.77, 0.012, o.glass, -0.05, 0.74, 0.485);
  RB(g, 0.2, 0.12, 0.14, 0.02, o.part, -0.05, 0.8, 0.3);
  B(g, 1.0, 0.1, 0.95, o.dark, 0, 0, 0);
  M(G.plane(0.18, 0.12), screen, [0.38, 1.55, 0.48], undefined, g, { soft: true });
  return g;
}

/** Prüfportal über dem Band: Kamera, Lichtleiste, kleiner Bildschirm */
export function visionGate(span: number, screen: Mat, o: { frame: Mat; dark: Mat; light: Mat }) {
  const g = group();
  for (const s of [-1, 1]) B(g, 0.08, 1.9, 0.08, o.frame, 0, 0, (s * span) / 2);
  B(g, 0.12, 0.1, span + 0.08, o.frame, 0, 1.9, 0);
  B(g, 0.16, 0.14, 0.16, o.dark, 0, 1.66, 0);
  C(g, 0.035, 0.035, 0.06, o.dark, 0, 1.61, 0, 16);
  B(g, 0.05, 0.03, span * 0.8, o.light, -0.12, 1.75, 0);
  const s = group(g, [0, 1.3, span / 2 + 0.06]);
  B(s, 0.34, 0.24, 0.04, o.dark, 0, 0, 0);
  M(G.plane(0.3, 0.2), screen, [0, 0.12, 0.021], undefined, s, { soft: true });
  return g;
}

/** Europalette mit Kartons (gestapelt) */
export function palletStack(o: { wood: Mat; box: Mat; film?: Mat }, layers = 2) {
  const g = group();
  for (const z of [-0.5, 0, 0.5]) B(g, 1.2, 0.1, 0.1, o.wood, 0, 0, z);
  for (let i = 0; i < 5; i++) B(g, 0.1, 0.03, 1.1, o.wood, -0.55 + i * 0.275, 0.1, 0);
  for (let l = 0; l < layers; l++)
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) RB(g, 0.56, 0.36, 0.52, 0.01, o.box, -0.29 + i * 0.58, 0.13 + l * 0.37, -0.27 + j * 0.54);
  if (o.film) B(g, 1.2, layers * 0.37 + 0.02, 1.1, o.film, 0, 0.13, 0);
  return g;
}

/** Leitstand-Pult mit vier Monitoren (Bilder in `screens`) */
export function controlDesk(screens: Mat[], o: { top: Mat; body: Mat; dark: Mat }) {
  const g = group();
  B(g, 3.2, 0.72, 0.9, o.body, 0, 0, 0);
  B(g, 3.3, 0.04, 1.0, o.top, 0, 0.72, 0.02);
  screens.forEach((s, i) => {
    const x = -1.2 + i * 0.8;
    const m = group(g, [x, 0.76, -0.22]);
    m.rotation.y = -(i - 1.5) * 0.12;
    B(m, 0.18, 0.02, 0.16, o.dark, 0, 0, 0);
    B(m, 0.05, 0.22, 0.04, o.dark, 0, 0.02, -0.04);
    B(m, 0.74, 0.44, 0.03, o.dark, 0, 0.2, -0.02);
    M(G.plane(0.7, 0.4), s, [0, 0.42, -0.003], undefined, m, { soft: true });
  });
  B(g, 0.46, 0.016, 0.15, o.dark, 0, 0.76, 0.25);
  return g;
}

// ---------------------------------------------------------------------------
// Gesundheitsstation
// ---------------------------------------------------------------------------

/** Pflegebett mit erhöhtem Kopfteil, Seitengittern, Kopf- und Fußteil (Kopfende bei −z) */
export function hospitalBed(o: { frame: Mat; dark: Mat; mattress: Mat; sheet: Mat; blanket: Mat; board: Mat; pillow: Mat }) {
  const g = group();
  const L = 2.12;
  const W = 0.98;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      C(g, 0.05, 0.05, 0.04, o.dark, sx * 0.4, 0.03, sz * 0.95, 14);
      C(g, 0.02, 0.02, 0.14, o.frame, sx * 0.4, 0.06, sz * 0.95, 8);
    }
  B(g, 0.8, 0.1, L - 0.1, o.frame, 0, 0.18, 0);
  B(g, 0.2, 0.28, 0.2, o.dark, 0, 0.28, 0);
  B(g, W - 0.06, 0.05, L - 0.16, o.frame, 0, 0.48, 0);
  // Matratze: Fußteil flach, Kopfteil aufgerichtet (35°)
  const flat = 1.25;
  B(g, W - 0.12, 0.15, flat, o.mattress, 0, 0.53, L / 2 - 0.08 - flat / 2);
  const head = group(g, [0, 0.53, L / 2 - 0.08 - flat]);
  head.rotation.x = 0.6;
  B(head, W - 0.12, 0.15, 0.74, o.mattress, 0, 0, -0.37);
  RB(head, 0.62, 0.13, 0.38, 0.06, o.pillow, 0, 0.14, -0.5);
  // Decke über dem Fußteil
  RB(g, W - 0.04, 0.14, flat - 0.05, 0.05, o.blanket, 0, 0.62, L / 2 - 0.08 - flat / 2 + 0.03);
  B(g, W - 0.02, 0.02, 0.22, o.sheet, 0, 0.75, L / 2 - 0.08 - flat + 0.18);
  // Kopf- und Fußteil
  B(g, W, 0.62, 0.05, o.board, 0, 0.45, -L / 2);
  B(g, W, 0.5, 0.05, o.board, 0, 0.45, L / 2);
  B(g, 0.22, 0.1, 0.012, o.dark, 0.2, 0.78, L / 2 + 0.03);
  // Seitengitter
  for (const s of [-1, 1]) {
    for (const [z, len] of [
      [-0.55, 0.7],
      [0.35, 0.8],
    ] as const) {
      B(g, 0.025, 0.03, len, o.frame, s * (W / 2 + 0.01), 0.86, z);
      B(g, 0.025, 0.03, len, o.frame, s * (W / 2 + 0.01), 0.66, z);
      for (const e of [-1, 1]) B(g, 0.025, 0.23, 0.025, o.frame, s * (W / 2 + 0.01), 0.64, z + (e * len) / 2 - e * 0.03);
    }
  }
  return g;
}

/** Patientensimulator im Bett: Kopf auf dem Kissen, Arme auf der Decke */
export function manikin(o: { skin: Mat; gown: Mat; dark: Mat }) {
  const g = group();
  // Kopf und Schultern liegen auf dem aufgerichteten Kopfteil (siehe hospitalBed)
  const up = group(g, [0, 0.53, 1.06 - 0.08 - 1.25]);
  up.rotation.x = 0.6;
  M(G.sph(0.105, 28, 20), o.skin, [0, 0.32, -0.5], undefined, up, { scale: [0.86, 1, 1.02] });
  C(up, 0.05, 0.055, 0.1, o.skin, 0, 0.2, -0.38, 16).rotation.x = Math.PI / 2;
  RB(up, 0.46, 0.16, 0.44, 0.07, o.gown, 0, 0.12, -0.12);
  M(G.box(0.012, 0.012, 0.012), o.dark, [-0.04, 0.33, -0.41], undefined, up);
  M(G.box(0.012, 0.012, 0.012), o.dark, [0.04, 0.33, -0.41], undefined, up);
  for (const s of [-1, 1]) {
    const arm = group(g, [s * 0.27, 0.74, -0.05]);
    arm.rotation.x = 0.15;
    RB(arm, 0.09, 0.08, 0.32, 0.035, o.gown, 0, 0, -0.08);
    RB(arm, 0.075, 0.065, 0.3, 0.03, o.skin, 0, -0.01, 0.2);
    RB(arm, 0.08, 0.035, 0.1, 0.015, o.skin, 0, -0.015, 0.39);
  }
  return g;
}

/** Monitor am Schwenkarm (Wandschiene); Ursprung an der Wand */
export function monitorOnArm(screen: Mat, o: { body: Mat; dark: Mat }, reach = 0.55) {
  const g = group();
  B(g, 0.12, 0.3, 0.05, o.dark, 0, 1.4, 0);
  rod(g, [0, 1.55, 0.03], [0, 1.57, reach], 0.025, o.body);
  const s = group(g, [0, 1.36, reach + 0.04]);
  s.rotation.x = -0.1;
  B(s, 0.7, 0.52, 0.07, o.dark, 0, 0, 0);
  M(G.plane(0.64, 0.46), screen, [0, 0.26, 0.036], undefined, s, { soft: true });
  return g;
}

/** Deckenversorgungseinheit: Säule mit Gasanschlüssen, Ablage, Flowmeter */
export function supplyUnit(H: number, o: { body: Mat; dark: Mat; o2: Mat; air: Mat; vac: Mat; steel: Mat }) {
  const g = group();
  C(g, 0.16, 0.16, 0.1, o.body, 0, H - 0.1, 0, 24);
  rod(g, [0, H - 0.1, 0], [0, H - 0.45, 0], 0.07, o.body);
  B(g, 0.95, 0.16, 0.16, o.body, 0.42, H - 0.55, 0);
  const y0 = 0.95;
  B(g, 0.34, H - 0.55 - y0, 0.34, o.body, 0.85, y0, 0);
  for (const y of [1.3, 1.75]) B(g, 0.56, 0.025, 0.42, o.steel, 0.85, y, 0);
  B(g, 0.36, 0.05, 0.36, o.dark, 0.85, y0 - 0.05, 0);
  const outs: [Mat, number][] = [
    [o.o2, 0.12],
    [o.air, 0.22],
    [o.vac, 0.32],
  ];
  outs.forEach(([m, y]) => B(g, 0.06, 0.06, 0.03, m, 0.85 - 0.08, y0 + y, 0.18));
  outs.forEach(([m, y]) => B(g, 0.06, 0.06, 0.03, m, 0.85 + 0.08, y0 + y, 0.18));
  C(g, 0.025, 0.025, 0.16, mat("#dfe8ea", { transparent: true, opacity: 0.5 }), 0.73, y0 + 0.42, 0.22, 12);
  C(g, 0.02, 0.02, 0.03, o.o2, 0.73, y0 + 0.6, 0.22, 12);
  return g;
}

/** Infusionsständer mit zwei Pumpen und Beutel */
export function ivStand(pumpScreen: Mat, o: { steel: Mat; dark: Mat; pump: Mat; bag: Mat }) {
  const g = group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rod(g, [0, 0.08, 0], [Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3], 0.012, o.steel, 6);
    C(g, 0.02, 0.02, 0.03, o.dark, Math.cos(a) * 0.3, 0.0, Math.sin(a) * 0.3, 10);
  }
  C(g, 0.014, 0.014, 1.95, o.steel, 0, 0.08, 0, 10);
  for (const s of [-1, 1]) rod(g, [0, 2.0, 0], [s * 0.14, 2.06, 0], 0.007, o.steel, 6);
  RB(g, 0.13, 0.24, 0.04, 0.02, o.bag, -0.14, 1.78, 0);
  rod(g, [-0.14, 1.78, 0], [-0.05, 1.32, 0.05], 0.004, o.bag, 4);
  for (const y of [1.08, 1.32]) {
    B(g, 0.24, 0.18, 0.16, o.pump, 0, y, 0.06);
    M(G.plane(0.11, 0.07), pumpScreen, [-0.04, y + 0.11, 0.141], undefined, g, { soft: true });
  }
  return g;
}

/** Notfallwagen mit Schubladen, Defibrillator und Sauerstoffflasche */
export function crashCart(defiScreen: Mat, o: { red: Mat; dark: Mat; steel: Mat; o2: Mat; yellow: Mat }) {
  const g = group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(g, 0.04, 0.04, 0.05, o.dark, sx * 0.33, 0, sz * 0.24, 12);
  B(g, 0.78, 0.95, 0.56, o.red, 0, 0.06, 0);
  for (let i = 0; i < 5; i++) B(g, 0.7, 0.012, 0.01, o.dark, 0, 0.2 + i * 0.17, 0.281);
  for (let i = 0; i < 5; i++) B(g, 0.16, 0.02, 0.02, o.steel, 0, 0.27 + i * 0.17, 0.29);
  B(g, 0.82, 0.04, 0.6, o.dark, 0, 1.01, 0);
  RB(g, 0.36, 0.2, 0.3, 0.03, o.yellow, -0.15, 1.05, -0.02);
  M(G.plane(0.14, 0.09), defiScreen, [-0.2, 1.2, 0.131], [-0.3, 0, 0], g, { soft: true });
  C(g, 0.07, 0.07, 0.7, o.o2, 0.46, 0.3, -0.1, 18);
  C(g, 0.025, 0.03, 0.08, o.steel, 0.46, 1.0, -0.1, 12);
  rod(g, [-0.42, 0.9, -0.2], [-0.42, 0.9, 0.2], 0.012, o.steel, 8);
  return g;
}

/** Waschplatz: Becken, Armatur, Spender für Desinfektion, Handtücher, Handschuhe */
export function handWashStation(o: { counter: Mat; basin: Mat; steel: Mat; dispenser: Mat; gloves: Mat[]; sharps: Mat; lid: Mat }) {
  const g = group();
  B(g, 1.1, 0.85, 0.55, o.counter, 0, 0, 0);
  B(g, 0.5, 0.05, 0.36, o.basin, -0.15, 0.85, 0.02);
  rod(g, [-0.15, 0.9, -0.2], [-0.15, 1.15, -0.2], 0.014, o.steel, 8);
  rod(g, [-0.15, 1.15, -0.2], [-0.15, 1.12, -0.04], 0.012, o.steel, 8);
  // Wandspender
  B(g, 0.12, 0.26, 0.1, o.dispenser, 0.32, 1.25, -0.22);
  B(g, 0.3, 0.32, 0.12, o.dispenser, -0.15, 1.45, -0.22);
  o.gloves.forEach((m, i) => B(g, 0.25, 0.12, 0.12, m, -0.55 + 0.27 * i + 0.27, 1.85, -0.22));
  B(g, 0.2, 0.26, 0.16, o.sharps, 0.4, 0.85, 0.05);
  B(g, 0.2, 0.04, 0.16, o.lid, 0.4, 1.11, 0.05);
  return g;
}

/** Bildschirm auf Rollständer mit Kamera (Telemedizin) */
export function screenStand(screen: Mat, w: number, h: number, o: { steel: Mat; dark: Mat }) {
  const g = group();
  for (const sx of [-1, 1]) {
    B(g, 0.06, 0.04, 0.7, o.dark, sx * 0.3, 0.03, 0);
    for (const sz of [-1, 1]) C(g, 0.03, 0.03, 0.03, o.dark, sx * 0.3, 0, sz * 0.32, 10);
  }
  B(g, 0.66, 0.04, 0.06, o.dark, 0, 0.05, 0);
  B(g, 0.08, 1.1, 0.06, o.steel, 0, 0.07, -0.02);
  B(g, w + 0.04, h + 0.04, 0.05, o.dark, 0, 1.15, 0.02);
  M(G.plane(w, h), screen, [0, 1.17 + h / 2, 0.046], undefined, g, { soft: true });
  B(g, 0.14, 0.04, 0.05, o.dark, 0, 1.2 + h, 0.03);
  C(g, 0.012, 0.012, 0.01, mat("#20343a"), 0, 1.215 + h, 0.058, 10).rotation.x = Math.PI / 2;
  return g;
}

/** Nachttisch mit Schublade, Rollen und Wasserglas */
export function bedsideCabinet(o: { body: Mat; top: Mat; dark: Mat; glass: Mat }) {
  const g = group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(g, 0.025, 0.025, 0.04, o.dark, sx * 0.2, 0, sz * 0.18, 10);
  B(g, 0.48, 0.74, 0.44, o.body, 0, 0.04, 0);
  B(g, 0.5, 0.025, 0.46, o.top, 0, 0.78, 0);
  B(g, 0.4, 0.012, 0.01, o.dark, 0, 0.6, 0.221);
  C(g, 0.03, 0.028, 0.1, o.glass, 0.1, 0.805, 0.05, 16);
  return g;
}

/** Deckenschiene mit Lift (Länge entlang z) */
export function ceilingHoist(len: number, H: number, o: { rail: Mat; body: Mat; strap: Mat }) {
  const g = group();
  B(g, 0.08, 0.1, len, o.rail, 0, H - 0.1, 0);
  B(g, 0.3, 0.22, 0.2, o.body, 0, H - 0.34, len * 0.2);
  B(g, 0.36, 0.035, 0.05, o.strap, 0, H - 0.38, len * 0.2);
  return g;
}

/** Rollstuhl (zusammen mit großen Rädern) */
export function wheelchair(o: { frame: Mat; seat: Mat; tire: Mat }) {
  const g = group();
  for (const s of [-1, 1]) {
    M(G.torus(0.29, 0.016, 8, 40), o.tire, [s * 0.3, 0.3, 0.05], [0, Math.PI / 2, 0], g);
    M(G.torus(0.25, 0.006, 6, 40), o.frame, [s * 0.32, 0.3, 0.05], [0, Math.PI / 2, 0], g);
    C(g, 0.05, 0.05, 0.03, o.tire, s * 0.22, 0.02, -0.42, 12);
    rod(g, [s * 0.24, 0.5, 0.2], [s * 0.22, 0.08, -0.4], 0.012, o.frame, 6);
    rod(g, [s * 0.24, 0.5, 0.2], [s * 0.24, 0.95, 0.24], 0.012, o.frame, 6);
  }
  B(g, 0.46, 0.05, 0.44, o.seat, 0, 0.48, 0);
  B(g, 0.46, 0.42, 0.04, o.seat, 0, 0.53, 0.22);
  return g;
}

export { glow, DS };

/**
 * Teil eines größeren Möbels mit eigenem Wort (Monitor auf dem Tisch): wird beim Zusammenfassen des
 * Möbels nicht verschmolzen und bleibt einzeln anklickbar; im Gestalten-Modus greift ein Klick
 * darauf trotzdem das ganze Möbel.
 */
export function sub<T extends THREE.Object3D>(obj: T, vocab: VocabKey): T {
  bakeKeep(obj);
  obj.userData.item = { ...(obj.userData.item ?? {}), vocab, block: false, noBlob: true };
  obj.userData.keep = true;
  return obj;
}
