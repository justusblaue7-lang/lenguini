import * as THREE from "three";
import { B, C, G, M, RB, group, glow, rod, tube, type V3 } from "./kit";
import { canvasTex, rng, textBlock, wrapLines, HAND, INK, ORANGE, SANS, SERIF } from "./textures";

/**
 * Filmstudio: Scheinwerfer, Lichtgitter, Stative, Kamerawagen mit Schienen, Kamerakran, Tonangel,
 * Flaggen, Sandsäcke, Monitorwagen, Maske, Kostüme, Dolmetscherkabine, Greenscreen-Hohlkehle,
 * Kulissenwände mit Stützen – und die Texturen dazu (Nachtkulisse, Tapete, Storyboard, Klappe).
 * Ursprung unten mittig; Vorderseite nach +z.
 */
type Mat = THREE.Material;

export interface RigMats {
  /** schwarz eloxiert */
  black: Mat;
  /** Aluminium, Stahl */
  alu: Mat;
  /** Linse (leuchtend, weiche Ebene) */
  lens: Mat;
}

// ---------------------------------------------------------------------------
// Licht
// ---------------------------------------------------------------------------

/**
 * Stufenlinsenscheinwerfer: Gehäuse entlang +z, Bügel nach oben (y). `tilt` neigt das Gehäuse
 * im Bügel (positiv = nach unten). Ursprung: Drehachse des Bügels.
 */
export function fresnel(s: number, tilt: number, o: RigMats & { barn?: boolean }) {
  const g = group();
  const R = 0.15 * s;
  const L = 0.34 * s;
  // Bügel (U) mit Zapfen oben
  for (const sx of [-1, 1]) {
    B(g, 0.022 * s, 0.3 * s, 0.05 * s, o.black, sx * (R + 0.035 * s), -0.02 * s, 0);
    M(G.cyl(0.03 * s, 0.03 * s, 0.03 * s, 16), o.black, [sx * (R + 0.02 * s), 0, 0], [0, 0, Math.PI / 2], g);
  }
  B(g, 2 * R + 0.1 * s, 0.026 * s, 0.05 * s, o.black, 0, 0.28 * s, 0);
  C(g, 0.016 * s, 0.016 * s, 0.12 * s, o.alu, 0, 0.3 * s, 0, 12);
  const head = group(g);
  head.rotation.x = tilt;
  // Gehäuse mit Kühlrippen, Rückdeckel, Griff
  M(G.cyl(R, R * 1.02, L, 36), o.black, [0, 0, 0], [Math.PI / 2, 0, 0], head);
  for (let k = 0; k < 4; k++) M(G.cyl(R * 1.06, R * 1.06, 0.012 * s, 36), o.black, [0, 0, -L * 0.3 + k * 0.05 * s], [Math.PI / 2, 0, 0], head);
  M(G.cyl(R * 0.78, R * 0.92, 0.08 * s, 28), o.black, [0, 0, -L / 2 - 0.035 * s], [Math.PI / 2, 0, 0], head);
  rod(head, [0, R + 0.01 * s, -L * 0.35], [0, R + 0.06 * s, -L * 0.1], 0.01 * s, o.alu);
  rod(head, [0, R + 0.06 * s, -L * 0.1], [0, R + 0.06 * s, L * 0.18], 0.01 * s, o.alu);
  rod(head, [0, R + 0.06 * s, L * 0.18], [0, R + 0.01 * s, L * 0.3], 0.01 * s, o.alu);
  // Linse mit Ring, Torblende
  M(G.torus(R * 0.98, 0.016 * s, 8, 40), o.black, [0, 0, L / 2], undefined, head);
  M(G.circle(R * 0.9, 36), o.lens, [0, 0, L / 2 + 0.004 * s], undefined, head, { soft: true, noPick: true });
  if (o.barn !== false) {
    const bw = 2 * R + 0.02 * s;
    const dep = 0.17 * s;
    // oben/unten: Scharnier entlang x, links/rechts: Scharnier entlang y
    for (const sy of [1, -1]) {
      const leaf = group(head, [0, sy * (R + 0.01 * s), L / 2 + 0.01 * s]);
      leaf.rotation.x = -sy * 0.7;
      M(G.box(bw, 0.006 * s, dep), o.black, [0, 0, dep / 2], undefined, leaf);
    }
    for (const sx of [1, -1]) {
      const leaf = group(head, [sx * (R + 0.01 * s), 0, L / 2 + 0.01 * s]);
      leaf.rotation.y = sx * 0.55;
      M(G.box(0.006 * s, bw * 0.8, dep), o.black, [0, 0, dep / 2], undefined, leaf);
    }
  }
  return g;
}

/** Ständer mit Rollen (Roller Stand) und Scheinwerfer obendrauf. */
export function standLight(h: number, s: number, tilt: number, o: RigMats) {
  const g = group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const fx = Math.cos(a) * 0.62;
    const fz = Math.sin(a) * 0.62;
    rod(g, [fx, 0.09, fz], [0, 0.42, 0], 0.022, o.black, 10);
    rod(g, [fx * 0.5, 0.25, fz * 0.5], [0, 0.6, 0], 0.012, o.black, 8);
    M(G.cyl(0.05, 0.05, 0.035, 18), o.black, [fx, 0.05, fz], [Math.PI / 2, a, 0], g);
  }
  C(g, 0.032, 0.032, 1.0, o.alu, 0, 0.42, 0, 16);
  C(g, 0.025, 0.025, h - 1.4, o.alu, 0, 1.4, 0, 14);
  C(g, 0.04, 0.04, 0.06, o.black, 0, 1.38, 0, 14);
  C(g, 0.034, 0.034, 0.06, o.black, 0, h - 0.06, 0, 14);
  M(G.cyl(0.012, 0.012, 0.08, 8), o.black, [0.06, 1.41, 0], [0, 0, Math.PI / 2], g);
  // Bügel nach unten auf den Zapfen: Gehäuse wird dabei umgedreht, deshalb die Neigung spiegeln
  const f = fresnel(s, -tilt, o);
  f.rotation.z = Math.PI;
  f.position.y = h + 0.3 * s;
  g.add(f);
  return g;
}

/** Stativ mit Schildkrötenfuß, Gelenkkopf, Auslegerarm und Fahne (schwarzer Stoff im Rahmen). */
export function cStand(h: number, o: RigMats & { cloth: Mat }, flag: [number, number] = [0.6, 0.75], armYaw = 0) {
  const g = group();
  const legs: [number, number][] = [
    [0, 0.06],
    [2.1, 0.16],
    [4.2, 0.26],
  ];
  for (const [a, y] of legs) {
    rod(g, [0, y, 0], [Math.cos(a) * 0.52, 0.02, Math.sin(a) * 0.52], 0.012, o.alu, 8);
    B(g, 0.05, 0.03, 0.05, o.black, Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
  }
  C(g, 0.016, 0.016, h, o.alu, 0, 0, 0, 10);
  C(g, 0.024, 0.024, 0.06, o.black, 0, h * 0.55, 0, 12);
  const arm = group(g, [0, h, 0], armYaw);
  M(G.cyl(0.035, 0.035, 0.05, 16), o.black, [0, 0, 0], [0, 0, Math.PI / 2], arm);
  rod(arm, [-0.1, 0, 0], [0.9, 0.05, 0], 0.011, o.alu, 8);
  M(G.cyl(0.03, 0.03, 0.045, 16), o.black, [0.9, 0.05, 0], [0, 0, Math.PI / 2], arm);
  // Fahne
  const [fw, fh] = flag;
  const fg = group(arm, [0.9 + fw / 2, 0.05, 0]);
  const fr = 0.008;
  rod(fg, [-fw / 2, -fh / 2, 0], [fw / 2, -fh / 2, 0], fr, o.alu, 6);
  rod(fg, [-fw / 2, fh / 2, 0], [fw / 2, fh / 2, 0], fr, o.alu, 6);
  rod(fg, [-fw / 2, -fh / 2, 0], [-fw / 2, fh / 2, 0], fr, o.alu, 6);
  rod(fg, [fw / 2, -fh / 2, 0], [fw / 2, fh / 2, 0], fr, o.alu, 6);
  M(G.box(fw - 0.01, fh - 0.01, 0.006), o.cloth, [0, 0, 0], undefined, fg);
  return g;
}

/** Sandsack (Doppelkammer mit Griff), quer über ein Bein gelegt. */
export function sandbag(o: { bag: Mat; strap: Mat }) {
  const g = group();
  for (const s of [-1, 1]) M(G.rbox(0.22, 0.09, 0.2, 0.04), o.bag, [s * 0.12, 0.045, 0], [0, 0, s * 0.12], g);
  B(g, 0.06, 0.03, 0.04, o.strap, 0, 0.065, 0);
  M(G.torus(0.04, 0.008, 6, 16, Math.PI), o.strap, [0, 0.08, 0], undefined, g);
  return g;
}

/** Apfelkiste (Podest der Filmcrew) mit Grifflöchern. */
export function appleBox(w: number, h: number, d: number, o: { wood: Mat; hole: Mat }, label?: Mat) {
  const g = group();
  RB(g, w, h, d, 0.008, o.wood, 0, 0, 0);
  for (const s of [-1, 1]) {
    M(G.rbox(0.12, 0.035, 0.01, 0.012), o.hole, [s * (w / 2 + 0.001), h * 0.68, 0], [0, Math.PI / 2, 0], g);
  }
  if (label) M(G.plane(w * 0.5, h * 0.35), label, [0, h * 0.4, d / 2 + 0.002], undefined, g);
  return g;
}

/** Lichtgitter unter der Decke: Rohre in beiden Richtungen und hängende Scheinwerfer. */
export function lightingGrid(w: number, d: number, step: number, lamps: { x: number; z: number; yaw: number; tilt: number; s?: number }[], o: RigMats & { cable: Mat }, drop = 0.55) {
  const g = group();
  const nx = Math.floor(w / step);
  const nz = Math.floor(d / step);
  for (let i = 0; i <= nz; i++) {
    const z = -d / 2 + (i * d) / nz;
    M(G.cyl(0.024, 0.024, w, 10), o.alu, [0, 0, z], [0, 0, Math.PI / 2], g);
  }
  for (let i = 0; i <= nx; i++) {
    const x = -w / 2 + (i * w) / nx;
    M(G.cyl(0.024, 0.024, d, 10), o.alu, [x, 0.05, 0], [Math.PI / 2, 0, 0], g);
    // Abhängung zur Decke
    for (const z of [-d / 2, 0, d / 2]) rod(g, [x, 0.05, z], [x, 1.2, z], 0.008, o.black, 6);
  }
  for (const l of lamps) {
    const s = l.s ?? 1;
    const lg = group(g, [l.x, 0, l.z], l.yaw);
    // Haken am Rohr, Bügel nach unten
    M(G.torus(0.035, 0.012, 6, 14), o.black, [0, 0, 0], [0, Math.PI / 2, 0], lg);
    C(lg, 0.014, 0.014, drop - 0.3 * s, o.alu, 0, -(drop - 0.3 * s), 0, 8);
    const f = fresnel(s, l.tilt, o);
    f.position.y = -drop;
    lg.add(f);
    // Kabel durchhängend zum nächsten Rohr
    const sag: V3[] = [
      [0.05, -drop + 0.1, -0.1],
      [0.1, -drop * 0.6, -0.25],
      [0.12, -0.15, -0.5],
      [0.12, 0, -0.6],
    ];
    M(tube(`gridcable-${drop}`, sag, 0.008, 16), o.cable, [0, 0, 0], undefined, lg);
  }
  return g;
}

/** Schmetterling: Rahmen mit Diffusionsstoff über dem Set, an Seilen aus dem Gitter. */
export function butterfly(w: number, d: number, hang: number, o: { frame: Mat; silk: Mat; cable: Mat }) {
  const g = group();
  const r = 0.02;
  const c: V3[] = [
    [-w / 2, 0, -d / 2],
    [w / 2, 0, -d / 2],
    [w / 2, 0, d / 2],
    [-w / 2, 0, d / 2],
  ];
  for (let i = 0; i < 4; i++) {
    rod(g, c[i], c[(i + 1) % 4], r, o.frame, 8);
    rod(g, c[i], [0, hang, 0], 0.004, o.cable, 4);
  }
  M(G.plane(w - 0.04, d - 0.04), o.silk, [0, -0.002, 0], [Math.PI / 2, 0, 0], g, { soft: true, noShadow: true, noPick: true });
  for (const [x, z] of c) C(g, 0.03, 0.03, 0.05, o.frame, x, -0.025, z, 10);
  return g;
}

/** V-Flat: zwei große Styroportafeln, innen weiß (Aufheller), außen schwarz. */
export function vFlat(o: { white: Mat; black: Mat }, open = 1.2) {
  const g = group();
  const W = 1.2;
  const H = 2.4;
  for (const s of [-1, 1]) {
    const p = group(g, [0, 0, 0], s * (Math.PI / 2 - open / 2));
    B(p, W, H, 0.04, o.white, (s * W) / 2, 0, 0.02);
    B(p, W, H, 0.005, o.black, (s * W) / 2, 0, -0.0025);
  }
  B(g, 0.03, 0.03, 0.08, o.black, 0, 0.6, 0);
  B(g, 0.03, 0.03, 0.08, o.black, 0, 1.8, 0);
  return g;
}

// ---------------------------------------------------------------------------
// Kamera, Dolly, Kran, Ton
// ---------------------------------------------------------------------------

/** Digitale Filmkamera mit Objektiv, Kompendium, Sucher, Monitor, Akku. Blick nach +z, Ursprung unten. */
export function cinemaCamera(o: { body: Mat; metal: Mat; glass: Mat; screen?: Mat; accent?: Mat }) {
  const g = group();
  // Grundplatte und Stangen
  B(g, 0.12, 0.02, 0.3, o.metal, 0, 0, -0.02);
  for (const s of [-1, 1]) M(G.cyl(0.008, 0.008, 0.42, 10), o.metal, [s * 0.03, 0.03, 0.1], [Math.PI / 2, 0, 0], g);
  // Körper
  RB(g, 0.15, 0.16, 0.24, 0.012, o.body, 0, 0.02, -0.03);
  B(g, 0.1, 0.012, 0.18, o.metal, 0, 0.18, -0.04);
  // Tragegriff
  rod(g, [0, 0.19, -0.12], [0, 0.25, -0.09], 0.01, o.body);
  rod(g, [0, 0.25, -0.09], [0, 0.25, 0.08], 0.012, o.body);
  rod(g, [0, 0.25, 0.08], [0, 0.19, 0.1], 0.01, o.body);
  // Objektiv mit Zahnkränzen
  M(G.cyl(0.05, 0.05, 0.22, 28), o.body, [0, 0.1, 0.2], [Math.PI / 2, 0, 0], g);
  for (const z of [0.14, 0.2, 0.26]) M(G.cyl(0.056, 0.056, 0.018, 28), o.metal, [0, 0.1, z], [Math.PI / 2, 0, 0], g);
  M(G.circle(0.044, 28), o.glass, [0, 0.1, 0.312], undefined, g, { soft: true, noPick: true });
  // Kompendium (Matte Box) mit Flaggen
  const mb = group(g, [0, 0.1, 0.36]);
  M(G.cyl(0.13, 0.07, 0.1, 4, true), o.body, [0, 0, 0], [Math.PI / 2, Math.PI / 4, 0], mb);
  B(mb, 0.22, 0.004, 0.12, o.body, 0, 0.09, 0.09);
  for (const s of [-1, 1]) B(mb, 0.004, 0.16, 0.12, o.body, s * 0.11, -0.08, 0.09);
  // Schärfezieheinrichtung
  RB(g, 0.05, 0.06, 0.05, 0.008, o.body, 0.07, 0.04, 0.2);
  M(G.cyl(0.035, 0.035, 0.012, 20), o.metal, [0.105, 0.075, 0.2], [0, 0, Math.PI / 2], g);
  // Sucher links
  const vf = group(g, [-0.11, 0.14, -0.02]);
  rod(vf, [0.03, 0, 0], [0, 0, 0], 0.01, o.metal);
  M(G.cyl(0.028, 0.032, 0.14, 18), o.body, [0, 0, -0.06], [Math.PI / 2, 0, 0], vf);
  M(G.sph(0.034, 16, 10), o.body, [0, 0, -0.14], undefined, vf, { scale: [1, 1, 0.6] });
  // Monitor rechts
  const mon = group(g, [0.14, 0.24, 0.02]);
  mon.rotation.y = -0.5;
  RB(mon, 0.14, 0.095, 0.02, 0.006, o.body, 0, 0, 0);
  M(G.plane(0.125, 0.08), o.screen ?? glow("#6d8a9c", { hdr: 1.1 }), [0, 0.0475, 0.0105], undefined, mon, { soft: true, noPick: true });
  rod(g, [0.08, 0.2, 0.02], [0.14, 0.24, 0.02], 0.008, o.metal);
  // Akku hinten
  RB(g, 0.1, 0.13, 0.05, 0.01, o.metal, 0, 0.03, -0.18);
  if (o.accent) B(g, 0.08, 0.012, 0.004, o.accent, 0, 0.12, -0.206);
  // Tally-Licht
  M(G.sph(0.008, 10, 8), glow("#ff3b2f", { hdr: 2.2 }), [0.06, 0.17, 0.09], undefined, g, { soft: true, noPick: true });
  return g;
}

/** Schienen für den Kamerawagen (entlang x), Schwellen darunter. */
export function dollyTrack(len: number, o: { rail: Mat; tie: Mat }) {
  const g = group();
  const n = Math.round(len / 0.55);
  for (let i = 0; i <= n; i++) B(g, 0.08, 0.035, 0.86, o.tie, -len / 2 + (i * len) / n, 0, 0);
  for (const z of [-0.31, 0.31]) M(G.cyl(0.022, 0.022, len, 14), o.rail, [0, 0.057, z], [0, 0, Math.PI / 2], g);
  for (let x = -len / 2 + 2.4; x < len / 2; x += 2.4) for (const z of [-0.31, 0.31]) M(G.cyl(0.026, 0.026, 0.06, 12), o.rail, [x, 0.057, z], [0, 0, Math.PI / 2], g);
  return g;
}

/** Kamerawagen auf Schienen: Chassis, Räder, Schiebebügel, Sitz, Hydrauliksäule, Neiger, Kamera. */
export function cameraDolly(cam: THREE.Object3D, o: { body: Mat; metal: Mat; tire: Mat; seat: Mat; accent: Mat }, camYaw = 0) {
  const g = group();
  // Räder (r = 5,5 cm) stehen auf den Schienen (Oberkante 7,9 cm)
  const y0 = 0.125;
  RB(g, 0.95, 0.16, 0.62, 0.03, o.body, 0, y0 + 0.04, 0);
  B(g, 0.9, 0.01, 0.58, o.metal, 0, y0 + 0.2, 0);
  for (const x of [-0.36, 0.36])
    for (const z of [-0.31, 0.31]) {
      M(G.cyl(0.055, 0.055, 0.05, 20), o.tire, [x, y0 + 0.01, z], [Math.PI / 2, 0, 0], g);
      M(G.cyl(0.02, 0.02, 0.07, 10), o.metal, [x, y0 + 0.01, z], [Math.PI / 2, 0, 0], g);
    }
  // Schiebebügel hinten
  for (const s of [-1, 1]) rod(g, [-0.46, y0 + 0.2, s * 0.24], [-0.62, 0.95, s * 0.24], 0.016, o.metal);
  rod(g, [-0.62, 0.95, -0.26], [-0.62, 0.95, 0.26], 0.018, o.accent);
  // Sitz für den Kameramann (hinter der Kamera)
  rod(g, [-0.1, y0 + 0.2, -0.28], [0.05, 0.62, -0.52], 0.022, o.metal);
  M(G.cyl(0.16, 0.16, 0.06, 24), o.seat, [0.05, 0.64, -0.52], undefined, g);
  // Säule und Kopf
  C(g, 0.075, 0.075, 0.5, o.body, 0.12, y0 + 0.2, 0, 22);
  C(g, 0.05, 0.05, 0.42, o.metal, 0.12, y0 + 0.7, 0, 18);
  const head = group(g, [0.12, y0 + 1.12, 0], camYaw);
  RB(head, 0.16, 0.1, 0.16, 0.02, o.body, 0, 0, 0);
  rod(head, [-0.05, 0.06, -0.05], [-0.42, 0.0, -0.32], 0.014, o.metal);
  rod(head, [0.05, 0.06, -0.05], [0.4, 0.0, -0.36], 0.014, o.metal);
  M(G.cyl(0.018, 0.018, 0.12, 10), o.seat, [-0.42, 0.0, -0.32], [0, 0, Math.PI / 2], head);
  M(G.cyl(0.018, 0.018, 0.12, 10), o.seat, [0.4, 0.0, -0.36], [0, 0, Math.PI / 2], head);
  cam.position.set(0, 0.1, 0);
  head.add(cam);
  return g;
}

/** Kamerakran (Jib) auf schwerem Stativ: Gitterarm, Gegengewichte, ferngesteuerter Kopf mit Kamera. */
export function jibCrane(cam: THREE.Object3D, o: { truss: Mat; base: Mat; weight: Mat; tire: Mat }, lift = 0.32) {
  const g = group();
  // Stativ auf Rollen
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    rod(g, [Math.cos(a) * 0.75, 0.12, Math.sin(a) * 0.75], [0, 1.25, 0], 0.03, o.base, 10);
    M(G.cyl(0.07, 0.07, 0.05, 18), o.tire, [Math.cos(a) * 0.75, 0.07, Math.sin(a) * 0.75], [Math.PI / 2, a, 0], g);
  }
  C(g, 0.07, 0.08, 0.35, o.base, 0, 1.15, 0, 20);
  const pivot = group(g, [0, 1.55, 0]);
  M(G.cyl(0.09, 0.09, 0.2, 20), o.base, [0, 0, 0], [0, 0, Math.PI / 2], pivot);
  const arm = group(pivot);
  arm.rotation.z = lift;
  const front = 3.4;
  const back = 1.4;
  const h = 0.16;
  for (const y of [-h / 2, h / 2])
    for (const z of [-0.07, 0.07]) rod(arm, [-back, y, z], [front, y * 0.5, z * 0.6], 0.012, o.truss, 8);
  const nseg = 12;
  for (let i = 0; i < nseg; i++) {
    const x0 = -back + (i * (front + back)) / nseg;
    const x1 = -back + ((i + 1) * (front + back)) / nseg;
    const sh0 = 1 - (0.5 * (x0 + back)) / (front + back);
    const sh1 = 1 - (0.5 * (x1 + back)) / (front + back);
    for (const z of [-0.07, 0.07]) rod(arm, [x0, (-h / 2) * sh0, z * sh0], [x1, (h / 2) * sh1, z * sh1], 0.007, o.truss, 6);
  }
  // Gegengewichte
  for (let k = 0; k < 4; k++) M(G.cyl(0.15, 0.15, 0.045, 24), o.weight, [-back + 0.12 + k * 0.05, -0.05, 0], [0, 0, Math.PI / 2], arm);
  rod(arm, [-back, 0, 0], [-back + 0.4, 0, 0], 0.02, o.truss, 8);
  // Kopf vorn, wieder waagerecht
  const headG = group(arm, [front, -0.02, 0]);
  headG.rotation.z = -lift;
  B(headG, 0.04, 0.22, 0.04, o.base, 0, -0.22, 0);
  RB(headG, 0.18, 0.06, 0.16, 0.015, o.base, 0, -0.28, 0);
  cam.position.set(0, -0.27, 0);
  headG.add(cam);
  return g;
}

/** Tonangel: Stativ, lange Stange schräg über das Set, Richtmikrofon mit Windschutz („tote Katze“). */
export function boomMic(o: { metal: Mat; black: Mat; fur: Mat }, reach = 3.2, height = 2.3) {
  const g = group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    rod(g, [Math.cos(a) * 0.55, 0.0, Math.sin(a) * 0.55], [0, 0.75, 0], 0.012, o.metal, 8);
  }
  C(g, 0.018, 0.018, height - 0.05, o.metal, 0, 0.0, 0, 10);
  C(g, 0.03, 0.03, 0.08, o.black, 0, height - 0.08, 0, 12);
  const tip: V3 = [0, height + 0.55, reach];
  rod(g, [0, height - 0.35, -0.9], tip, 0.014, o.black, 10);
  M(G.cyl(0.035, 0.035, 0.08, 12), o.black, [0, height - 0.35 + (0.55 + 0.35) * (0.9 / (reach + 0.9)), 0], [0, 0, Math.PI / 2], g);
  // Mikrofon nach unten geneigt
  const mic = group(g, tip);
  mic.rotation.x = 0.55;
  B(mic, 0.03, 0.1, 0.03, o.black, 0, -0.1, 0);
  const fur = group(mic, [0, -0.14, 0.05]);
  M(G.cyl(0.055, 0.055, 0.28, 18), o.fur, [0, 0, 0], [Math.PI / 2, 0, 0], fur);
  for (const z of [-0.14, 0.14]) M(G.sph(0.055, 16, 10), o.fur, [0, 0, z], undefined, fur);
  // Zotteln
  const r = rng(77);
  for (let k = 0; k < 26; k++) {
    const a = r() * Math.PI * 2;
    const z = (r() - 0.5) * 0.32;
    M(G.cone(0.016, 0.05, 6), o.fur, [Math.cos(a) * 0.06, Math.sin(a) * 0.06, z], [Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4], fur);
  }
  // Kabel an der Stange entlang
  M(tube(`boomcable-${reach}`, [[0, height - 0.3, -0.85], [0, height - 0.55, -0.4], [0, height - 0.6, 0], [0, height - 0.2, 0]], 0.006, 16), o.black, [0, 0, 0], undefined, g);
  return g;
}

/** Megafon zum Hinlegen. */
export function megaphone(o: { body: Mat; bell: Mat; grip: Mat }) {
  const g = group();
  const m = group(g, [0, 0.11, 0]);
  m.rotation.z = Math.PI / 2;
  M(G.cyl(0.11, 0.04, 0.26, 28, true), o.bell, [0, 0.07, 0], undefined, m);
  M(G.cyl(0.04, 0.04, 0.12, 20), o.body, [0, -0.12, 0], undefined, m);
  M(G.ring(0.0, 0.105, 28), o.body, [0, 0.199, 0], [-Math.PI / 2, 0, 0], m);
  B(m, 0.03, 0.09, 0.03, o.grip, 0.05, -0.17, 0);
  return g;
}

// ---------------------------------------------------------------------------
// Video Village, Maske, Kostüm
// ---------------------------------------------------------------------------

/** Monitorwagen mit zwei Regiemonitoren (mit Blendschutz), Ablagen, Rollen. Bildschirme nach +z. */
export function monitorCart(screens: Mat[], o: { body: Mat; metal: Mat; tire: Mat }) {
  const g = group();
  const w = 1.0;
  const d = 0.6;
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04])
    for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) {
      C(g, 0.016, 0.016, 0.98, o.metal, x, 0.1, z, 10);
      M(G.cyl(0.045, 0.045, 0.03, 16), o.tire, [x, 0.045, z], [Math.PI / 2, 0, 0], g);
    }
  for (const y of [0.18, 0.58, 1.06]) B(g, w, 0.03, d, o.body, 0, y, 0);
  // Geräte auf den Ablagen
  RB(g, 0.42, 0.12, 0.36, 0.01, o.body, -0.2, 0.21, 0);
  RB(g, 0.3, 0.08, 0.3, 0.01, o.metal, 0.25, 0.21, 0.02);
  RB(g, 0.44, 0.09, 0.3, 0.01, o.body, 0.18, 0.61, -0.02);
  // Monitore auf Querstange
  rod(g, [-0.36, 1.09, -0.1], [-0.36, 1.32, -0.1], 0.016, o.metal);
  rod(g, [0.36, 1.09, -0.1], [0.36, 1.32, -0.1], 0.016, o.metal);
  rod(g, [-0.5, 1.32, -0.1], [0.5, 1.32, -0.1], 0.016, o.metal);
  screens.forEach((sc, i) => {
    const x = screens.length === 1 ? 0 : (i - 0.5) * 0.5;
    const mg = group(g, [x, 1.36, -0.08]);
    mg.rotation.y = screens.length === 1 ? 0 : -(i - 0.5) * 0.2;
    RB(mg, 0.46, 0.29, 0.05, 0.012, o.body, 0, 0, 0);
    M(G.plane(0.42, 0.236), sc, [0, 0.145, 0.0255], undefined, mg, { soft: true, noPick: true });
    // Blendschutz
    B(mg, 0.48, 0.008, 0.16, o.body, 0, 0.29, 0.1);
    for (const s of [-1, 1]) B(mg, 0.008, 0.3, 0.16, o.body, s * 0.236, -0.005, 0.1);
  });
  return g;
}

/** Regiestuhl mit Namen auf der Rückenlehne (Sitzhöhe ~0,47 m). */
export function directorsChair(o: { wood: Mat; canvas: Mat; label?: Mat }, seat = 0.47) {
  const g = group();
  const S = seat;
  for (const s of [-1, 1]) {
    rod(g, [s * 0.27, 0, -0.2], [s * 0.27, S + 0.02, 0.18], 0.017, o.wood);
    rod(g, [s * 0.27, 0, 0.18], [s * 0.27, S + 0.02, -0.2], 0.017, o.wood);
    B(g, 0.04, 0.035, 0.48, o.wood, s * 0.27, S + 0.2, -0.01);
    B(g, 0.035, S + 0.55, 0.035, o.wood, s * 0.27, 0, -0.22);
    B(g, 0.035, 0.2, 0.035, o.wood, s * 0.27, S + 0.02, 0.2);
  }
  B(g, 0.52, 0.012, 0.4, o.canvas, 0, S, -0.01);
  B(g, 0.56, 0.22, 0.012, o.canvas, 0, S + 0.32, -0.24);
  if (o.label) M(G.plane(0.54, 0.2), o.label, [0, S + 0.43, -0.2525], [0, Math.PI, 0], g);
  B(g, 0.54, 0.02, 0.02, o.wood, 0, S * 0.35, -0.2);
  B(g, 0.54, 0.02, 0.02, o.wood, 0, S * 0.35, 0.18);
  return g;
}

/** Schriftzug für die Rückenlehne. */
export function chairLabelTex(text: string) {
  return canvasTex(
    1024,
    380,
    (c, w, h) => {
      c.fillStyle = "#1f1a17";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#f4ede2";
      c.textAlign = "center";
      c.textBaseline = "middle";
      let size = 170;
      c.font = `800 ${size}px ${SANS}`;
      while (c.measureText(text).width > w * 0.86 && size > 60) {
        size -= 6;
        c.font = `800 ${size}px ${SANS}`;
      }
      c.fillText(text, w / 2, h / 2 + 8);
    },
    { wrap: false },
  );
}

/** Schminkplatz: Tisch, Spiegel mit Glühbirnenrahmen, Schminkutensilien, Perückenkopf. Spiegel nach +z. */
export function makeupStation(o: { top: Mat; body: Mat; frame: Mat; mirror: Mat; bulb: Mat; extra: Mat[] }) {
  const g = group();
  const w = 1.5;
  B(g, w, 0.05, 0.55, o.top, 0, 0.74, 0);
  for (const s of [-1, 1]) B(g, 0.45, 0.72, 0.5, o.body, s * (w / 2 - 0.23), 0.02, 0);
  for (const s of [-1, 1]) for (const y of [0.26, 0.5]) B(g, 0.2, 0.015, 0.01, o.frame, s * (w / 2 - 0.23), y, 0.255);
  // Spiegel mit Birnen
  const mw = 1.2;
  const mh = 0.85;
  B(g, mw + 0.14, mh + 0.14, 0.04, o.frame, 0, 0.79, -0.24);
  M(G.plane(mw, mh), o.mirror, [0, 0.79 + 0.07 + mh / 2, -0.217], undefined, g);
  const bulbs: V3[] = [];
  for (let i = 0; i < 6; i++) bulbs.push([-mw / 2 + 0.07 + (i * (mw - 0.14)) / 5, 0.79 + mh + 0.105, -0.205]);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) bulbs.push([s * (mw / 2 + 0.035), 0.79 + 0.18 + (i * (mh - 0.22)) / 3, -0.205]);
  for (const p of bulbs) {
    C(g, 0.016, 0.016, 0.02, o.frame, p[0], p[1] - 0.02, p[2] - 0.01, 10);
    M(G.sph(0.03, 14, 10), o.bulb, p, undefined, g, { soft: true, noPick: true });
  }
  // Utensilien
  const [a, b, c2, d] = o.extra;
  C(g, 0.04, 0.035, 0.1, a, -0.45, 0.765, 0.05, 16);
  for (let k = 0; k < 5; k++) rod(g, [-0.45 + (k - 2) * 0.012, 0.8, 0.05], [-0.45 + (k - 2) * 0.03, 0.95, 0.05 + (k % 2) * 0.02], 0.004, k % 2 ? b : c2, 6);
  RB(g, 0.22, 0.03, 0.14, 0.01, b, -0.12, 0.765, 0.08);
  for (let k = 0; k < 6; k++) M(G.cyl(0.014, 0.014, 0.012, 12), [a, c2, d, b][k % 4], [-0.2 + (k % 3) * 0.08, 0.797, 0.05 + Math.floor(k / 3) * 0.06], undefined, g);
  for (let k = 0; k < 4; k++) C(g, 0.022, 0.022, 0.08 + k * 0.02, [d, a, c2, b][k], 0.15 + k * 0.06, 0.765, -0.05, 14);
  // Perückenkopf
  C(g, 0.05, 0.07, 0.18, o.frame, 0.5, 0.765, -0.06, 18);
  M(G.sph(0.1, 22, 16), d, [0.5, 1.03, -0.06], undefined, g, { scale: [0.85, 1.05, 0.95] });
  M(G.sph(0.11, 22, 16, ), c2, [0.5, 1.07, -0.08], undefined, g, { scale: [0.9, 0.85, 1] });
  return g;
}

/** Fahrbarer Kleiderständer mit drei Kostümen, Hut und Schuhen. */
export function costumeRack(o: { metal: Mat; tire: Mat; coat: Mat; blazer: Mat; dress: Mat; shirt: Mat; hat: Mat; shoe: Mat; hanger: Mat }) {
  const g = group();
  const w = 1.5;
  for (const s of [-1, 1]) {
    C(g, 0.016, 0.016, 1.72, o.metal, s * w / 2, 0.08, 0, 10);
    rod(g, [s * w / 2, 0.08, -0.25], [s * w / 2, 0.08, 0.25], 0.016, o.metal);
    for (const z of [-0.25, 0.25]) M(G.cyl(0.04, 0.04, 0.03, 14), o.tire, [s * w / 2, 0.04, z], [0, 0, Math.PI / 2], g);
  }
  rod(g, [-w / 2, 1.8, 0], [w / 2, 1.8, 0], 0.016, o.metal);
  B(g, w, 0.02, 0.4, o.metal, 0, 0.22, 0);
  const hanger = (x: number) => {
    M(G.torus(0.03, 0.004, 6, 12, Math.PI * 1.4), o.hanger, [x, 1.82, 0], [0, Math.PI / 2, 0], g);
    rod(g, [x, 1.79, 0], [x - 0.0, 1.76, 0], 0.004, o.hanger);
    rod(g, [x - 0.0, 1.73, -0.2], [x, 1.76, 0], 0.006, o.hanger);
    rod(g, [x - 0.0, 1.73, 0.2], [x, 1.76, 0], 0.006, o.hanger);
  };
  // Trenchcoat (seitlich hängend: Breite entlang z)
  const items: { x: number; m: Mat; len: number; w: number; kind: "coat" | "blazer" | "dress" | "shirt" }[] = [
    { x: -0.52, m: o.coat, len: 1.1, w: 0.48, kind: "coat" },
    { x: -0.3, m: o.shirt, len: 0.7, w: 0.42, kind: "shirt" },
    { x: -0.05, m: o.blazer, len: 0.74, w: 0.46, kind: "blazer" },
    { x: 0.22, m: o.dress, len: 1.05, w: 0.38, kind: "dress" },
    { x: 0.48, m: o.coat, len: 0.95, w: 0.46, kind: "blazer" },
  ];
  for (const it of items) {
    hanger(it.x);
    const top = 1.74;
    if (it.kind === "dress") {
      M(G.lathe("dress", [[0.0, 0], [0.07, 0.02], [0.11, 0.3], [0.16, 0.7], [0.23, 1.0], [0.0, 1.0]], 24), it.m, [it.x, top, 0], [Math.PI, 0, 0], g, { scale: [0.35, 1.0, 1.0] });
    } else {
      RB(g, 0.07, it.len, it.w, 0.03, it.m, it.x, top - it.len, 0);
      // Schultern und Ärmel
      for (const s of [-1, 1]) {
        rod(g, [it.x, top - 0.06, s * (it.w / 2 - 0.04)], [it.x + 0.02, top - it.len * 0.62, s * (it.w / 2 + 0.02)], 0.04, it.m, 10);
      }
      if (it.kind !== "shirt") {
        // Revers
        for (const s of [-1, 1]) B(g, 0.012, it.len * 0.35, 0.08, it.m, it.x + 0.04, top - it.len * 0.38, s * 0.06, s * 0.2);
      }
      if (it.kind === "coat") B(g, 0.08, 0.05, it.w + 0.02, it.m, it.x, top - it.len * 0.55, 0);
    }
  }
  // Hüte und Schuhe
  const hat = group(g, [-0.35, 0.24, 0.05]);
  C(hat, 0.16, 0.16, 0.012, o.hat, 0, 0, 0, 28);
  C(hat, 0.09, 0.1, 0.1, o.hat, 0, 0.012, 0, 24);
  for (let k = 0; k < 3; k++) {
    for (const s of [-1, 1]) RB(g, 0.09, 0.07, 0.25, 0.03, o.shoe, 0.1 + k * 0.24 + s * 0.055, 0.24, 0.02);
  }
  return g;
}

/** Paravent: drei Felder im Zickzack. */
export function foldingScreen(o: { frame: Mat; cloth: Mat }) {
  const g = group();
  const pw = 0.6;
  const ph = 1.8;
  const angles = [0.5, -0.5, 0.5];
  let x = -pw * 1.4;
  let z = 0;
  angles.forEach((a) => {
    const p = group(g, [x, 0, z], a);
    for (const s of [-1, 1]) B(p, 0.035, ph, 0.035, o.frame, s * (pw / 2), 0, 0);
    B(p, pw, 0.035, 0.035, o.frame, 0, ph - 0.035, 0);
    B(p, pw, 0.035, 0.035, o.frame, 0, 0.12, 0);
    B(p, pw - 0.03, ph - 0.2, 0.01, o.cloth, 0, 0.14, 0);
    x += Math.cos(a) * pw;
    z -= Math.sin(a) * pw;
  });
  return g;
}

/** Transportkiste mit Alukanten, Ecken, Verschlüssen, Griffen und Schablonenschrift. */
export function flightCase(w: number, h: number, d: number, o: { body: Mat; metal: Mat; label?: Mat }) {
  const g = group();
  RB(g, w, h, d, 0.008, o.body, 0, 0, 0);
  for (const y of [0, h - 0.025]) {
    B(g, w + 0.008, 0.025, 0.012, o.metal, 0, y, d / 2);
    B(g, w + 0.008, 0.025, 0.012, o.metal, 0, y, -d / 2);
    B(g, 0.012, 0.025, d + 0.008, o.metal, w / 2, y, 0);
    B(g, 0.012, 0.025, d + 0.008, o.metal, -w / 2, y, 0);
  }
  B(g, w + 0.01, 0.02, d + 0.01, o.metal, 0, h * 0.62, 0);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (const y of [0, h - 0.05]) M(G.sph(0.03, 10, 8), o.metal, [sx * (w / 2), y + 0.025, sz * (d / 2)], undefined, g, { scale: [1, 1, 1] });
  for (const sx of [-0.3, 0.3]) B(g, 0.05, 0.06, 0.016, o.metal, sx * w, h * 0.58, d / 2 + 0.004);
  for (const s of [-1, 1]) {
    B(g, 0.016, 0.03, 0.14, o.metal, s * (w / 2 + 0.008), h * 0.75, 0);
  }
  if (o.label) M(G.plane(w * 0.6, h * 0.3), o.label, [0, h * 0.25, d / 2 + 0.002], undefined, g);
  return g;
}

/** Stehleiter (A-Form). */
export function stepLadder(h: number, o: { rail: Mat; step: Mat }) {
  const g = group();
  const spread = h * 0.3;
  const w0 = 0.5;
  const w1 = 0.34;
  for (const side of [-1, 1]) {
    for (const s of [-1, 1]) rod(g, [s * w0 / 2, 0, side * spread], [s * w1 / 2, h, side * 0.02], 0.018, o.rail, 8);
  }
  const n = Math.round(h / 0.28);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const w = w0 + (w1 - w0) * t;
    B(g, w, 0.025, 0.09, o.step, 0, t * h - 0.012, spread * (1 - t));
  }
  B(g, w1 + 0.04, 0.03, 0.24, o.step, 0, h, 0.0);
  return g;
}

/** Aufnahmeleuchte über der Tür (rot leuchtende Schrift). Mitte bei y = 0, an der Wand. */
export function onAirSign(text: string, o: { box: Mat }) {
  const g = group();
  const tex = canvasTex(
    1024,
    256,
    (c, w, h) => {
      c.fillStyle = "#3a0b08";
      c.fillRect(0, 0, w, h);
      const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6);
      gr.addColorStop(0, "#ff4a36");
      gr.addColorStop(1, "#b0140c");
      c.fillStyle = gr;
      c.fillRect(14, 14, w - 28, h - 28);
      c.fillStyle = "#fff2e8";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `800 128px ${SANS}`;
      c.fillText(text, w / 2, h / 2 + 6);
    },
    { wrap: false },
  );
  B(g, 0.96, 0.28, 0.12, o.box, 0, -0.14, 0.06);
  M(G.plane(0.88, 0.22), glow("#ffffff", { map: tex, hdr: 1.8 }), [0, 0, 0.122], undefined, g, { soft: true, noPick: true });
  return g;
}

/** Kabeltrommel auf dem Boden. */
export function cableDrum(o: { drum: Mat; cable: Mat }) {
  const g = group();
  const ax = group(g, [0, 0.2, 0]);
  ax.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) M(G.cyl(0.2, 0.2, 0.02, 28), o.drum, [0, s * 0.11, 0], undefined, ax);
  M(G.cyl(0.15, 0.15, 0.2, 28), o.cable, [0, 0, 0], undefined, ax);
  return g;
}

// ---------------------------------------------------------------------------
// Kulissen
// ---------------------------------------------------------------------------

/**
 * Kulissenwand (Flat) entlang x, Vorderseite nach +z: tapezierte Front, rohe Rückseite mit
 * Rahmen und Schrägstützen samt Sandsäcken. Optional eine Öffnung (Fenster/Tür).
 */
export function setFlat(w: number, h: number, o: { front: Mat; back: Mat; frame: Mat; base?: Mat; crown?: Mat; bag: Mat; strap: Mat }, hole?: { x: number; w: number; y0: number; y1: number }, braces = true) {
  const g = group();
  const t = 0.08;
  const piece = (x0: number, x1: number, y0: number, y1: number) => {
    if (x1 - x0 < 0.001 || y1 - y0 < 0.001) return;
    B(g, x1 - x0, y1 - y0, 0.02, o.front, (x0 + x1) / 2, y0, -0.01);
    B(g, x1 - x0, y1 - y0, 0.012, o.back, (x0 + x1) / 2, y0, -t);
  };
  if (hole) {
    piece(-w / 2, hole.x - hole.w / 2, 0, h);
    piece(hole.x + hole.w / 2, w / 2, 0, h);
    piece(hole.x - hole.w / 2, hole.x + hole.w / 2, 0, hole.y0);
    piece(hole.x - hole.w / 2, hole.x + hole.w / 2, hole.y1, h);
    // Laibung
    for (const s of [-1, 1]) B(g, 0.02, hole.y1 - hole.y0, t, o.back, hole.x + (s * hole.w) / 2, hole.y0, -t / 2);
    B(g, hole.w, 0.02, t, o.back, hole.x, hole.y0 - 0.02, -t / 2);
    B(g, hole.w, 0.02, t, o.back, hole.x, hole.y1, -t / 2);
  } else piece(-w / 2, w / 2, 0, h);
  // Rahmen hinten: Ober-, Unterholz, Stiele
  B(g, w, 0.06, t - 0.02, o.frame, 0, 0, -t / 2 - 0.01);
  B(g, w, 0.06, t - 0.02, o.frame, 0, h - 0.06, -t / 2 - 0.01);
  const n = Math.max(1, Math.round(w / 1.2));
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + 0.03 + (i * (w - 0.06)) / n;
    if (hole && x > hole.x - hole.w / 2 - 0.02 && x < hole.x + hole.w / 2 + 0.02) continue;
    B(g, 0.06, h, t - 0.02, o.frame, x, 0, -t / 2 - 0.01);
  }
  // Fußleiste und Abschlussprofil vorn
  if (o.base) B(g, w, 0.12, 0.03, o.base, 0, 0, 0.012);
  if (o.crown) B(g, w, 0.08, 0.04, o.crown, 0, h - 0.1, 0.012);
  if (braces) {
    const m = Math.max(1, Math.round(w / 2.2));
    for (let i = 0; i < m; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / m;
      if (hole && Math.abs(x - hole.x) < hole.w / 2 + 0.1) continue;
      rod(g, [x, h * 0.72, -t], [x, 0.03, -t - h * 0.4], 0.022, o.frame, 6);
      B(g, 0.08, 0.04, 0.3, o.frame, x, 0, -t - h * 0.4 - 0.05);
      const bag = sandbag({ bag: o.bag, strap: o.strap });
      bag.position.set(x, 0.035, -t - h * 0.4 - 0.05);
      bag.rotation.y = Math.PI / 2;
      g.add(bag);
    }
  }
  return g;
}

/**
 * Greenscreen-Ecke (Hohlkehle): Rückwand entlang x, Seitenwand entlang z, runde Ecke, Kehle zum
 * Boden. Ursprung in der inneren Ecke am Boden; Rückwand bei z = 0, Seitenwand bei x = 0, der Raum
 * liegt bei x < 0, z > 0. Material beidseitig.
 */
export function greenCyc(lx: number, lz: number, h: number, o: { green: THREE.Material }, rc = 1.4, r = 0.7) {
  const g = group();
  // Profil (Abstand zur Wand, Höhe): Boden-Tangente → Kehle → Wand hinauf
  const prof: [number, number][] = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const phi = -Math.PI / 2 - (i / n) * (Math.PI / 2);
    prof.push([r + r * Math.cos(phi), r + r * Math.sin(phi)]);
  }
  prof.push([0, h]);
  const strip = (key: string, vtx: (off: number, y: number, t: number) => V3, len: number) =>
    G.custom(key, () => {
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      let acc = 0;
      prof.forEach(([off, y], i) => {
        if (i) acc += Math.hypot(off - prof[i - 1][0], y - prof[i - 1][1]);
        for (const t of [0, 1]) {
          pos.push(...vtx(off, y, t));
          uv.push((t * len) / 2.4, acc / 2.4);
        }
      });
      for (let i = 0; i < prof.length - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    });
  const backLen = lx - rc;
  M(strip(`cycb-${lx}-${h}-${r}-${rc}`, (off, y, t) => [-lx + t * backLen, y, off], backLen), o.green, [0, 0, 0], undefined, g);
  const sideLen = lz - rc;
  M(strip(`cycs-${lz}-${h}-${r}-${rc}`, (off, y, t) => [-off, y, rc + t * sideLen], sideLen), o.green, [0, 0, 0], undefined, g);
  const corner = G.custom(`cycc-${rc}-${h}-${r}`, () => new THREE.LatheGeometry(prof.map(([off, y]) => new THREE.Vector2(rc - off, y)), 20, Math.PI / 2, Math.PI / 2));
  M(corner, o.green, [-rc, 0, rc], undefined, g);
  M(G.plane(lx, lz), o.green, [-lx / 2, 0.003, lz / 2], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  return g;
}

/** Greenscreen-Stoff mit Tracking-Kreuzen. */
export function greenTexture() {
  return canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = "#3f9e4c";
    c.fillRect(0, 0, w, h);
    const r = rng(31);
    for (let i = 0; i < 2400; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "20,70,30" : "120,200,120"},${0.04 + r() * 0.04})`;
      c.fillRect(r() * w, r() * h, 2 + r() * 8, 2 + r() * 8);
    }
    c.strokeStyle = "rgba(20,60,26,0.55)";
    c.lineWidth = 7;
    for (const [x, y] of [
      [w * 0.25, h * 0.25],
      [w * 0.75, h * 0.75],
    ]) {
      c.beginPath();
      c.moveTo(x - 26, y);
      c.lineTo(x + 26, y);
      c.moveTo(x, y - 26);
      c.lineTo(x, y + 26);
      c.stroke();
    }
  });
}

/** Studiowand: Akustikpaneele mit Fugen (hell gezeichnet, die Wandfarbe tönt sie ab). */
export function studioWallTexture() {
  return canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = "#cfcac4";
    c.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const x = i * (w / 4);
        const y = j * (h / 2);
        const gr = c.createLinearGradient(x, y, x + w / 4, y + h / 2);
        gr.addColorStop(0, "#dcd7d1");
        gr.addColorStop(1, "#c4beb7");
        c.fillStyle = gr;
        c.fillRect(x + 6, y + 6, w / 4 - 12, h / 2 - 12);
        for (let k = 0; k < 260; k++) {
          c.fillStyle = `rgba(60,50,44,${0.04 + r() * 0.06})`;
          c.fillRect(x + 8 + r() * (w / 4 - 16), y + 8 + r() * (h / 2 - 16), 2, 2);
        }
        c.fillStyle = "rgba(40,34,30,0.35)";
        for (const [px, py] of [
          [x + 22, y + 22],
          [x + w / 4 - 22, y + 22],
          [x + 22, y + h / 2 - 22],
          [x + w / 4 - 22, y + h / 2 - 22],
        ]) {
          c.beginPath();
          c.arc(px, py, 4, 0, Math.PI * 2);
          c.fill();
        }
      }
    c.strokeStyle = "rgba(30,24,20,0.75)";
    c.lineWidth = 6;
    for (let i = 0; i <= 4; i++) {
      c.beginPath();
      c.moveTo(i * (w / 4), 0);
      c.lineTo(i * (w / 4), h);
      c.stroke();
    }
    for (let j = 0; j <= 2; j++) {
      c.beginPath();
      c.moveTo(0, j * (h / 2));
      c.lineTo(w, j * (h / 2));
      c.stroke();
    }
  });
}

/** Studioboden: dunkel gestrichener Beton mit Laufspuren, feinen Kratzern und wenigen alten Klebebandresten. */
export function studioFloorTexture() {
  return canvasTex(2048, 2048, (c, w, h) => {
    c.fillStyle = "#46413d";
    c.fillRect(0, 0, w, h);
    const r = rng(12);
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const y = r() * h;
      const gr = c.createRadialGradient(x, y, 0, x, y, 120 + r() * 300);
      gr.addColorStop(0, `rgba(${r() < 0.5 ? "28,24,22" : "96,90,84"},${0.06 + r() * 0.07})`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = gr;
      c.fillRect(x - 420, y - 420, 840, 840);
    }
    c.strokeStyle = "rgba(120,112,104,0.12)";
    for (let i = 0; i < 110; i++) {
      c.lineWidth = 1 + r() * 1.5;
      const x = r() * w;
      const y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 160, y + (r() - 0.5) * 40);
      c.stroke();
    }
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ["rgba(242,106,33,0.22)", "rgba(240,230,210,0.18)", "rgba(60,150,220,0.18)"][i % 3];
      c.save();
      c.translate(r() * w, r() * h);
      c.rotate(r() * Math.PI);
      c.fillRect(-30, -6, 60 + r() * 40, 12);
      c.restore();
    }
  });
}

/** Kulissentapete: tiefes Petrol mit feinem Rautenmuster. */
export function wallpaperTexture() {
  return canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = "#2f5459";
    c.fillRect(0, 0, w, h);
    const r = rng(8);
    for (let i = 0; i < 1600; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "15,35,38" : "80,120,124"},${0.05 + r() * 0.05})`;
      c.fillRect(r() * w, r() * h, 3, 3);
    }
    c.strokeStyle = "rgba(196,170,112,0.35)";
    c.lineWidth = 3;
    const s = 128;
    for (let y = 0; y <= h; y += s)
      for (let x = 0; x <= w; x += s) {
        c.beginPath();
        c.moveTo(x, y - s / 2 + 18);
        c.lineTo(x + s / 2 - 18, y);
        c.lineTo(x, y + s / 2 - 18);
        c.lineTo(x - s / 2 + 18, y);
        c.closePath();
        c.stroke();
        c.fillStyle = "rgba(196,170,112,0.45)";
        c.beginPath();
        c.arc(x + s / 2, y + s / 2, 5, 0, Math.PI * 2);
        c.fill();
      }
  });
}

/**
 * Nachtkulisse hinter dem Setfenster (Translight): Stadt bei Nacht mit erleuchteten Fenstern,
 * Brücke, Mond. Wird als Leuchtfläche gezeigt.
 */
export function nightBackdropTexture() {
  return canvasTex(
    3072,
    1536,
    (c, w, h) => {
      const r = rng(91);
      const sky = c.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#0c1426");
      sky.addColorStop(0.55, "#1f2d4c");
      sky.addColorStop(0.78, "#3d4766");
      sky.addColorStop(1, "#202638");
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        c.fillStyle = `rgba(255,255,240,${0.2 + r() * 0.6})`;
        c.fillRect(r() * w, r() * h * 0.45, 2, 2);
      }
      // Mond
      const mx = w * 0.78;
      const my = h * 0.2;
      const halo = c.createRadialGradient(mx, my, 20, mx, my, 220);
      halo.addColorStop(0, "rgba(255,246,220,0.55)");
      halo.addColorStop(1, "rgba(255,246,220,0)");
      c.fillStyle = halo;
      c.fillRect(mx - 240, my - 240, 480, 480);
      c.fillStyle = "#fff6dc";
      c.beginPath();
      c.arc(mx, my, 54, 0, Math.PI * 2);
      c.fill();
      // Häuserreihen in drei Tiefen
      const rows = [
        { base: 0.72, hmin: 0.12, hmax: 0.36, col: "#28324a", lit: 0.25, ww: 9, scale: 0.6 },
        { base: 0.84, hmin: 0.16, hmax: 0.5, col: "#1a2236", lit: 0.35, ww: 14, scale: 0.85 },
        { base: 1.0, hmin: 0.2, hmax: 0.55, col: "#0f1524", lit: 0.42, ww: 20, scale: 1.2 },
      ];
      for (const row of rows) {
        let x = -20;
        while (x < w) {
          const bw = (90 + r() * 220) * row.scale;
          const bh = (row.hmin + r() * (row.hmax - row.hmin)) * h;
          const top = row.base * h - bh;
          c.fillStyle = row.col;
          c.fillRect(x, top, bw, h - top);
          // Dachaufbauten
          if (r() < 0.4) c.fillRect(x + bw * 0.3, top - 30 * row.scale, bw * 0.2, 30 * row.scale);
          if (r() < 0.2) {
            c.fillRect(x + bw * 0.6, top - 90 * row.scale, 6 * row.scale, 90 * row.scale);
            c.fillStyle = "#ff5a4a";
            c.fillRect(x + bw * 0.6 - 2, top - 94 * row.scale, 10 * row.scale, 8 * row.scale);
          }
          const ww = row.ww;
          const wh = ww * 1.4;
          for (let yy = top + 16 * row.scale; yy < h - wh; yy += wh * 1.9)
            for (let xx = x + 10 * row.scale; xx < x + bw - ww; xx += ww * 1.9) {
              if (r() > row.lit) continue;
              const warm = r() < 0.75;
              c.fillStyle = warm ? `rgba(255,${190 + r() * 50},${110 + r() * 60},${0.7 + r() * 0.3})` : `rgba(170,210,255,${0.6 + r() * 0.3})`;
              c.fillRect(xx, yy, ww, wh);
            }
          x += bw + r() * 12;
        }
      }
      // Brücke mit Lichterkette
      c.strokeStyle = "#0a0f1b";
      c.lineWidth = 16;
      c.beginPath();
      c.moveTo(0, h * 0.79);
      c.lineTo(w, h * 0.76);
      c.stroke();
      for (let k = 0; k < 2; k++) {
        c.lineWidth = 5;
        c.beginPath();
        const x0 = w * (0.2 + k * 0.42);
        c.moveTo(x0 - 320, h * 0.785);
        c.quadraticCurveTo(x0, h * 0.58, x0 + 320, h * 0.77);
        c.stroke();
      }
      for (let x = 0; x < w; x += 28) {
        c.fillStyle = "rgba(255,214,150,0.9)";
        c.fillRect(x, h * 0.79 - (x / w) * h * 0.03 - 10, 5, 5);
      }
    },
    { wrap: false },
  );
}

/** Storyboard: sechs Bildfelder mit Bleistiftskizzen, Notizen, Zettel des Aufnahmeleiters. */
export function storyboardTexture(t: (de: string, en: string) => string) {
  return canvasTex(
    2400,
    1000,
    (c, w, h) => {
      const r = rng(17);
      c.fillStyle = "#f7f3ea";
      c.fillRect(0, 0, w, h);
      c.fillStyle = ORANGE;
      c.fillRect(60, 56, 80, 9);
      c.font = `700 54px ${SANS}`;
      c.fillStyle = INK;
      c.fillText(t("Storyboard · Folge 1, Szene 12", "Storyboard · Episode 1, scene 12"), 60, 130);
      const labels = [t("Totale", "Wide"), t("Halbnah", "Medium"), t("Nah", "Close-up"), t("Über die Schulter", "Over the shoulder"), t("Detail", "Insert"), t("Gegenschuss", "Reverse")];
      const fw = 520;
      const fh = 300;
      for (let i = 0; i < 6; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = 60 + col * (fw + 70);
        const y = 180 + row * (fh + 130);
        c.fillStyle = "#ffffff";
        c.fillRect(x, y, fw, fh);
        c.strokeStyle = INK;
        c.lineWidth = 5;
        c.strokeRect(x, y, fw, fh);
        c.save();
        c.beginPath();
        c.rect(x, y, fw, fh);
        c.clip();
        c.strokeStyle = "rgba(28,18,12,0.7)";
        c.lineWidth = 3;
        const pencil = (pts: [number, number][]) => {
          c.beginPath();
          pts.forEach(([px, py], k) => (k ? c.lineTo(x + px + (r() - 0.5) * 3, y + py + (r() - 0.5) * 3) : c.moveTo(x + px, y + py)));
          c.stroke();
        };
        const figure = (cx: number, base: number, s: number) => {
          c.beginPath();
          c.arc(x + cx, y + base - 150 * s, 26 * s, 0, Math.PI * 2);
          c.stroke();
          pencil([[cx - 40 * s, base], [cx - 34 * s, base - 110 * s], [cx, base - 122 * s], [cx + 34 * s, base - 110 * s], [cx + 40 * s, base]]);
        };
        if (i === 0) {
          pencil([[0, 210], [fw, 210]]);
          pencil([[60, 210], [60, 80], [200, 80], [200, 210]]);
          pencil([[260, 210], [260, 60], [460, 60], [460, 210]]);
          figure(330, 210, 0.6);
          figure(150, 210, 0.6);
        } else if (i === 1) {
          figure(200, 300, 1.4);
          pencil([[330, 120], [470, 120], [470, 220], [330, 220], [330, 120]]);
        } else if (i === 2) {
          c.beginPath();
          c.ellipse(x + 260, y + 170, 120, 150, 0, 0, Math.PI * 2);
          c.stroke();
          pencil([[200, 140], [235, 132]]);
          pencil([[290, 132], [325, 140]]);
          pencil([[230, 230], [262, 238], [294, 230]]);
          // Kopfhörer
          c.lineWidth = 7;
          c.beginPath();
          c.arc(x + 260, y + 170, 150, Math.PI * 1.1, Math.PI * 1.9);
          c.stroke();
        } else if (i === 3) {
          c.fillStyle = "rgba(28,18,12,0.25)";
          c.beginPath();
          c.ellipse(x + 90, y + 220, 140, 160, 0, 0, Math.PI * 2);
          c.fill();
          figure(370, 300, 1.0);
        } else if (i === 4) {
          pencil([[120, 220], [400, 220], [400, 90], [120, 90], [120, 220]]);
          c.font = `600 40px ${HAND}`;
          c.fillStyle = INK;
          c.fillText(t("VERTRAULICH", "CONFIDENTIAL"), x + 140, y + 165);
          pencil([[300, 250], [380, 200], [420, 240]]);
        } else {
          figure(150, 300, 1.2);
          figure(400, 300, 0.8);
        }
        // Kamerabewegung
        c.strokeStyle = ORANGE;
        c.lineWidth = 6;
        if (i === 1 || i === 3) {
          c.beginPath();
          c.moveTo(x + 40, y + fh - 40);
          c.lineTo(x + 180, y + fh - 40);
          c.lineTo(x + 160, y + fh - 56);
          c.moveTo(x + 180, y + fh - 40);
          c.lineTo(x + 160, y + fh - 24);
          c.stroke();
        }
        c.restore();
        c.font = `700 40px ${SANS}`;
        c.fillStyle = ORANGE;
        c.fillText(`${i + 1}`, x, y + fh + 52);
        c.font = `600 36px ${HAND}`;
        c.fillStyle = INK;
        c.fillText(labels[i], x + 50, y + fh + 52);
      }
      // Zettel
      c.save();
      c.translate(w - 330, 220);
      c.rotate(0.05);
      c.fillStyle = "#ffe28a";
      c.fillRect(0, 0, 270, 270);
      c.fillStyle = INK;
      textBlock(c, t("Drehort Hotel? Noch nicht bestätigt!", "Hotel location? Not confirmed yet!"), 22, 70, 230, 50, `600 38px ${HAND}`, INK);
      c.restore();
      c.save();
      c.translate(w - 320, 560);
      c.rotate(-0.04);
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, 260, 330);
      c.font = `700 30px ${SANS}`;
      c.fillStyle = INK;
      c.fillText(t("TON", "SOUND"), 22, 52);
      c.font = `500 30px ${HAND}`;
      c.fillText(t("Stille. Nur", "Silence. Only"), 22, 110);
      c.fillText(t("ihr Atem.", "her breath."), 22, 150);
      c.fillText(t("Dann: Tür.", "Then: door."), 22, 200);
      c.restore();
    },
    { wrap: false },
  );
}

/** Deckblatt des Drehbuchs mit umkreister Logline-Zeile. */
export function scriptCoverTexture(t: (de: string, en: string) => string) {
  return canvasTex(
    1024,
    1400,
    (c, w, h) => {
      c.fillStyle = "#fbf8f2";
      c.fillRect(0, 0, w, h);
      c.fillStyle = INK;
      c.textAlign = "center";
      c.font = `700 64px ${SERIF}`;
      c.fillText(t("DIE DOLMETSCHERIN", "THE INTERPRETER"), w / 2, 360);
      c.font = `500 40px ${SERIF}`;
      c.fillText(t("Pilotfolge", "Pilot episode"), w / 2, 440);
      c.font = `400 34px ${SERIF}`;
      c.fillStyle = "rgba(28,18,12,0.7)";
      c.fillText(t("Fassung 1", "Draft 1"), w / 2, 500);
      c.textAlign = "left";
      c.font = `500 44px ${HAND}`;
      c.fillStyle = "#4a3b33";
      const lines = wrapLines(c, t("Logline: Wer will was – und was steht auf dem Spiel?", "Logline: who wants what – and what is at stake?"), 700);
      lines.forEach((l, i) => c.fillText(l, 160, 760 + i * 60));
      c.strokeStyle = ORANGE;
      c.lineWidth = 6;
      c.beginPath();
      c.ellipse(w / 2, 760 + (lines.length - 1) * 30 - 14, 420, 70 + lines.length * 22, -0.03, 0, Math.PI * 2);
      c.stroke();
      c.font = `400 30px ${SERIF}`;
      c.fillStyle = "rgba(28,18,12,0.6)";
      c.fillText(t("Lenguini Studios", "Lenguini Studios"), 120, h - 140);
    },
    { wrap: false },
  );
}

/** Filmklappe mit Produktionsangaben. */
export function slateTexture(t: (de: string, en: string) => string) {
  return canvasTex(
    1024,
    800,
    (c, w, h) => {
      c.fillStyle = "#1f1b19";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#efe7da";
      c.lineWidth = 6;
      c.strokeRect(24, 24, w - 48, h - 48);
      for (const y of [200, 400, 560]) {
        c.beginPath();
        c.moveTo(24, y);
        c.lineTo(w - 24, y);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(w / 3, 200);
      c.lineTo(w / 3, 560);
      c.moveTo((2 * w) / 3, 200);
      c.lineTo((2 * w) / 3, 560);
      c.stroke();
      c.fillStyle = "#efe7da";
      c.font = `700 74px ${SANS}`;
      c.fillText(t("DIE DOLMETSCHERIN", "THE INTERPRETER"), 56, 140);
      c.font = `600 34px ${SANS}`;
      const cols = [t("ROLLE", "ROLL"), t("SZENE", "SCENE"), "TAKE"];
      const vals = ["A001", "1", "1"];
      cols.forEach((s, i) => {
        c.fillText(s, 56 + (i * w) / 3, 256);
      });
      c.font = `500 120px ${HAND}`;
      vals.forEach((s, i) => c.fillText(s, 70 + (i * w) / 3, 500));
      c.font = `600 34px ${SANS}`;
      c.fillText(t("REGIE", "DIRECTOR"), 56, 620);
      c.fillText(t("KAMERA", "CAMERA"), w / 2 + 20, 620);
      c.font = `500 64px ${HAND}`;
      c.fillText("Lenguini", 56, 720);
      c.fillText("A", w / 2 + 40, 720);
    },
    { wrap: false },
  );
}

/** Filmklappe mit Streifen-Klöppel (liegend). */
export function slate(o: { body: Mat; face: Mat; stripes: Mat }) {
  const g = group();
  B(g, 0.3, 0.014, 0.24, o.body, 0, 0, 0);
  M(G.plane(0.29, 0.23), o.face, [0, 0.0145, 0], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  const top = group(g, [0, 0.016, -0.12]);
  top.rotation.x = -0.45;
  B(top, 0.3, 0.014, 0.05, o.stripes, 0, 0, -0.025);
  return g;
}

/** Klappen-Streifen als Material-Textur. */
export function slateStripes() {
  return canvasTex(
    512,
    96,
    (c, w, h) => {
      for (let i = -1; i < 9; i++) {
        c.fillStyle = i % 2 ? "#f2e9dc" : "#1C120C";
        c.beginPath();
        c.moveTo(i * 64, 0);
        c.lineTo(i * 64 + 64, 0);
        c.lineTo(i * 64 + 32, h);
        c.lineTo(i * 64 - 32, h);
        c.fill();
      }
    },
    { wrap: false },
  );
}

/** Stapel Drehbuchseiten mit Messingklammern und Deckblatt. */
export function scriptStack(o: { paper: Mat; cover: Mat; brass: Mat }) {
  const g = group();
  B(g, 0.215, 0.022, 0.28, o.paper, 0, 0, 0);
  M(G.plane(0.21, 0.275), o.cover, [0, 0.0225, 0], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  for (const z of [-0.09, 0.09]) C(g, 0.006, 0.006, 0.026, o.brass, -0.09, 0, z, 10);
  return g;
}

// ---------------------------------------------------------------------------
// Dolmetscherkabine (Kulisse)
// ---------------------------------------------------------------------------

/**
 * Dolmetscherkabine: Kabine mit Glasfront (nach +z), zwei Plätzen mit Pulten, Mikrofonen,
 * Kopfhörern, Leselampe und Wasser; über der Scheibe das Sprachschild.
 */
export function interpreterBooth(o: { wall: Mat; frame: Mat; desk: Mat; console: Mat; glass: Mat; panel: Mat; lamp: Mat; sign: Mat; extra: Mat }, w = 2.8, d = 2.1, h = 2.4) {
  const g = group();
  const t = 0.08;
  // Rückwand und Seiten
  B(g, w, h, t, o.wall, 0, 0, -d / 2);
  for (const s of [-1, 1]) B(g, t, h, d, o.wall, s * (w / 2 - t / 2), 0, 0);
  B(g, w, t, d, o.wall, 0, h - t, 0);
  // Akustikpaneele innen
  for (let i = 0; i < 3; i++) B(g, w / 3 - 0.08, 1.2, 0.04, o.panel, -w / 3 + (i * w) / 3, 1.0, -d / 2 + t / 2 + 0.02);
  // Front: Brüstung, Glas, Rahmen
  B(g, w, 0.95, t, o.wall, 0, 0, d / 2 - t / 2);
  B(g, w, 0.42, t, o.wall, 0, h - 0.42, d / 2 - t / 2);
  M(G.plane(w - 0.1, h - 1.37), o.glass, [0, 0.95 + (h - 1.37) / 2, d / 2 - t / 2], undefined, g, { soft: true, noShadow: true, noPick: true });
  for (const x of [-w / 2 + 0.04, 0, w / 2 - 0.04]) B(g, 0.05, h - 1.37, 0.06, o.frame, x, 0.95, d / 2 - t / 2);
  B(g, w, 0.05, 0.1, o.frame, 0, 0.93, d / 2 - t / 2);
  B(g, w, 0.05, 0.06, o.frame, 0, h - 0.44, d / 2 - t / 2);
  // Schild über der Scheibe
  M(G.plane(1.0, 0.24), o.sign, [0, h - 0.21, d / 2 + 0.002], undefined, g);
  // Pult
  B(g, w - 0.2, 0.04, 0.62, o.desk, 0, 0.74, d / 2 - 0.45);
  for (const s of [-1, 1]) B(g, 0.04, 0.74, 0.55, o.desk, s * (w / 2 - 0.16), 0, d / 2 - 0.45);
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    // Dolmetscherpult (Konsole)
    const cg = group(g, [x, 0.78, d / 2 - 0.38]);
    cg.rotation.x = -0.18;
    RB(cg, 0.4, 0.06, 0.2, 0.01, o.console, 0, 0, 0);
    for (let k = 0; k < 5; k++) B(cg, 0.04, 0.012, 0.03, k === 2 ? o.lamp : o.panel, -0.14 + k * 0.07, 0.06, 0.04);
    M(G.cyl(0.02, 0.02, 0.01, 14), o.lamp, [0.15, 0.06, -0.05], undefined, cg);
    // Schwanenhalsmikrofon
    tubeMic(g, [x - 0.12, 0.84, d / 2 - 0.44], s, o.console, o.lamp);
    // Kopfhörer auf dem Pult
    const hp = group(g, [x + 0.1, 0.78, d / 2 - 0.62]);
    hp.rotation.set(-Math.PI / 2 + 0.25, 0, s * 0.4);
    M(G.torus(0.085, 0.01, 8, 28, Math.PI), o.console, [0, 0.0, 0], undefined, hp);
    for (const k of [-1, 1]) M(G.cyl(0.042, 0.042, 0.03, 18), o.console, [k * 0.085, 0, 0], [0, 0, Math.PI / 2], hp);
    // Wasserglas
    C(g, 0.03, 0.026, 0.1, o.glass, x + 0.28, 0.78, d / 2 - 0.28, 16);
  }
  // Stühle
  for (const s of [-1, 1]) {
    const ch = group(g, [s * 0.62, 0, d / 2 - 1.1]);
    C(ch, 0.025, 0.025, 0.42, o.frame, 0, 0.04, 0, 10);
    RB(ch, 0.46, 0.08, 0.44, 0.03, o.console, 0, 0.44, 0);
    RB(ch, 0.44, 0.48, 0.07, 0.03, o.console, 0, 0.56, -0.22);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      rod(ch, [0, 0.06, 0], [Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28], 0.012, o.frame, 6);
    }
  }
  // Papiere
  B(g, 0.21, 0.004, 0.297, o.extra, -0.15, 0.78, d / 2 - 0.5, 0.2);
  B(g, 0.21, 0.004, 0.297, o.extra, 0.3, 0.78, d / 2 - 0.55, -0.15);
  return g;
}

function tubeMic(g: THREE.Object3D, base: V3, s: number, body: Mat, tip: Mat) {
  C(g, 0.035, 0.04, 0.03, body, base[0], base[1] - 0.06, base[2], 16);
  const pts: V3[] = [
    [base[0], base[1] - 0.03, base[2]],
    [base[0], base[1] + 0.12, base[2] + 0.02],
    [base[0] + s * 0.03, base[1] + 0.24, base[2] + 0.12],
    [base[0] + s * 0.05, base[1] + 0.26, base[2] + 0.22],
  ];
  M(tube(`gooseneck-${s}-${base.join(",")}`, pts, 0.006, 20), body, [0, 0, 0], undefined, g);
  M(G.cyl(0.012, 0.014, 0.05, 12), tip, [pts[3][0], pts[3][1] - 0.005, pts[3][2] + 0.02], [1.3, 0, 0], g);
}

/** Sprachschild der Kabine (leuchtend). */
export function boothSignTexture() {
  return canvasTex(
    1024,
    256,
    (c, w, h) => {
      c.fillStyle = "#1f1b19";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#f4ede2";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `800 110px ${SANS}`;
      c.fillText("DE ⇄ EN", w / 2 - 60, h / 2 + 4);
      c.fillStyle = "#ff4a36";
      c.beginPath();
      c.arc(w - 150, h / 2, 26, 0, Math.PI * 2);
      c.fill();
    },
    { wrap: false },
  );
}

/** Kulisse hinter der Kabine: Konferenzsaal mit Fahnenreihe und Rednerpult (gemalt). */
export function conferenceBackdropTexture() {
  return canvasTex(
    2048,
    1024,
    (c, w, h) => {
      const r = rng(44);
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#d9d2c6");
      bg.addColorStop(1, "#b9ae9e");
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      // Holzvertäfelung
      for (let x = 0; x < w; x += 160) {
        c.fillStyle = x % 320 ? "#a07a55" : "#9a7450";
        c.fillRect(x, h * 0.35, 156, h * 0.65);
      }
      // Fahnenreihe
      const cols = ["#c8352b", "#1f4f9a", "#f0c419", "#2f8a4c", "#ffffff", "#111111", "#d96d1e"];
      for (let i = 0; i < 12; i++) {
        const x = 120 + i * 150;
        c.fillStyle = "#6b5a48";
        c.fillRect(x, h * 0.12, 6, h * 0.6);
        c.fillStyle = cols[i % cols.length];
        c.beginPath();
        c.moveTo(x + 6, h * 0.14);
        c.quadraticCurveTo(x + 70, h * 0.18 + r() * 20, x + 30, h * 0.5);
        c.lineTo(x + 6, h * 0.5);
        c.fill();
        c.fillStyle = cols[(i + 3) % cols.length];
        c.fillRect(x + 8, h * 0.24, 22, 30);
      }
      // Rednerpult und Tischreihe
      c.fillStyle = "#5a3f2b";
      c.fillRect(w * 0.46, h * 0.55, w * 0.08, h * 0.3);
      c.fillStyle = "#e8dfcf";
      c.fillRect(w * 0.47, h * 0.58, w * 0.06, h * 0.05);
      c.fillStyle = "#3b2a1e";
      c.fillRect(0, h * 0.82, w, h * 0.18);
      c.fillStyle = "rgba(255,255,255,0.08)";
      c.fillRect(0, h * 0.82, w, 8);
    },
    { wrap: false },
  );
}

/** Verpflegungstisch: Kaffeespender, Becher, Donuts, Obst, Wasser. */
export function craftTable(o: { top: Mat; legs: Mat; urn: Mat; cup: Mat; donut: Mat; icing: Mat; fruit: Mat[]; bottle: Mat }) {
  const g = group();
  B(g, 1.8, 0.04, 0.7, o.top, 0, 0.72, 0);
  for (const s of [-1, 1]) {
    rod(g, [s * 0.8, 0, -0.3], [s * 0.75, 0.72, 0.3], 0.014, o.legs);
    rod(g, [s * 0.8, 0, 0.3], [s * 0.75, 0.72, -0.3], 0.014, o.legs);
  }
  // Kaffeespender
  C(g, 0.13, 0.13, 0.42, o.urn, -0.6, 0.76, -0.1, 24);
  C(g, 0.1, 0.13, 0.05, o.urn, -0.6, 1.18, -0.1, 24);
  B(g, 0.04, 0.04, 0.06, o.legs, -0.6, 0.86, 0.04);
  for (let k = 0; k < 8; k++) C(g, 0.035, 0.03, 0.1, o.cup, -0.32 + (k % 4) * 0.08, 0.76 + Math.floor(k / 4) * 0.1, 0.1, 14);
  // Donut-Karton
  B(g, 0.45, 0.06, 0.32, o.cup, 0.12, 0.76, 0.02);
  for (let k = 0; k < 6; k++) {
    const x = -0.03 + (k % 3) * 0.14;
    const z = -0.06 + Math.floor(k / 3) * 0.15;
    M(G.torus(0.04, 0.022, 10, 20), o.donut, [x, 0.84, z], [Math.PI / 2, 0, 0], g);
    M(G.torus(0.04, 0.0225, 10, 20, Math.PI * 1.3), o.icing, [x, 0.848, z], [Math.PI / 2, 0, k], g);
  }
  // Obstschale
  C(g, 0.16, 0.08, 0.08, o.cup, 0.55, 0.76, -0.05, 24);
  const r = rng(9);
  for (let k = 0; k < 7; k++) M(G.sph(0.045, 14, 10), o.fruit[k % o.fruit.length], [0.55 + (r() - 0.5) * 0.16, 0.86 + r() * 0.04, -0.05 + (r() - 0.5) * 0.16], undefined, g);
  for (let k = 0; k < 4; k++) C(g, 0.03, 0.03, 0.22, o.bottle, 0.78 - k * 0.07, 0.76, 0.22, 14);
  return g;
}
