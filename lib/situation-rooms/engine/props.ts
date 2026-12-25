import * as THREE from "three";
import { as, B, C, G, M, RB, group, mat, glow, rod, tube, slab, roundedRectShape, type V3 } from "./kit";
import { canvasTex, rng, SANS, INK, ORANGE } from "./textures";

/**
 * Requisiten: Medien, Werkstatt, Studio, Salon. Ursprung unten mittig; Wandobjekte stehen in der
 * XY-Ebene mit der Vorderseite nach +z (zum Raum).
 */
type Mat = THREE.Material;

const corners = (x: number, z: number): [number, number][] => [
  [-x, -z],
  [x, -z],
  [-x, z],
  [x, z],
];

// ---------------------------------------------------------------------------
// Bildschirme und Papier
// ---------------------------------------------------------------------------

/** Wandbildschirm; Unterkante bei y = 0. */
export function wallScreen(w: number, h: number, tex: THREE.Texture, o: { bezel: Mat }) {
  const g = group();
  B(g, w + 0.05, h + 0.05, 0.05, o.bezel, 0, 0, 0.025);
  M(G.plane(w, h), glow("#ffffff", { map: tex, hdr: 1.05 }), [0, h / 2 + 0.025, 0.052], undefined, g, { soft: true });
  return g;
}

export function monitor(w: number, h: number, tex: THREE.Texture, o: { body: Mat }) {
  const g = group();
  B(g, 0.22, 0.012, 0.16, o.body, 0, 0, 0);
  B(g, 0.04, 0.18, 0.025, o.body, 0, 0.012, -0.02);
  B(g, w + 0.02, h + 0.02, 0.025, o.body, 0, 0.16, 0);
  M(G.plane(w, h), glow("#ffffff", { map: tex, hdr: 1.0 }), [0, 0.17 + h / 2, 0.0135], undefined, g, { soft: true });
  return g;
}

export function laptop(tex: THREE.Texture | null, o: { body: Mat }) {
  const g = group();
  B(g, 0.32, 0.014, 0.22, o.body, 0, 0, 0);
  B(g, 0.27, 0.002, 0.1, mat("#2b2522"), 0, 0.014, -0.02);
  const lid = group(g, [0, 0.014, -0.11]);
  lid.rotation.x = -0.32;
  B(lid, 0.32, 0.21, 0.008, o.body, 0, 0, 0);
  if (tex) M(G.plane(0.29, 0.18), glow("#ffffff", { map: tex }), [0, 0.105, 0.0045], undefined, lid, { soft: true });
  return g;
}

/** Ein flach liegendes Blatt mit Textur (Dokument, Karte, Vertrag). */
export function sheet(p: THREE.Object3D, w: number, d: number, tex: THREE.Texture, x: number, y: number, z: number, ry = 0) {
  return M(G.plane(w, d), mat("#ffffff", { map: tex }), [x, y + 0.002, z], [-Math.PI / 2, 0, ry], p, { noShadow: true });
}

export function folder(o: { cover: Mat; tex: THREE.Texture }, open = false) {
  const g = group();
  B(g, 0.24, 0.012, 0.32, o.cover, 0, 0, 0);
  if (open) B(g, 0.24, 0.012, 0.32, o.cover, -0.25, 0, 0);
  B(g, 0.22, 0.01, 0.3, mat("#f7f2ea"), 0, 0.012, 0);
  sheet(g, 0.21, 0.297, o.tex, 0, 0.022, 0);
  return g;
}

export function nameTent(tex: THREE.Texture, o: { card: Mat }) {
  o = { ...o, card: as(o.card, "paper") };
  const g = group();
  const prism = G.custom("tent", () => {
    const geo = new THREE.CylinderGeometry(0.045, 0.045, 0.2, 3, 1);
    geo.rotateZ(Math.PI / 2);
    geo.rotateX(Math.PI / 6);
    return geo;
  });
  M(prism, o.card, [0, 0.0225, 0], undefined, g);
  const face = mat("#ffffff", { map: tex });
  for (const s of [-1, 1]) {
    const f = M(G.plane(0.19, 0.06), face, [0, 0.034, s * 0.0205], undefined, g, { noShadow: true });
    f.rotation.order = "YXZ";
    f.rotation.set(-0.52, s < 0 ? Math.PI : 0, 0);
  }
  return g;
}

export function bookOpen(o: { cover: Mat; pages: Mat; tex?: THREE.Texture }) {
  o = { ...o, pages: as(o.pages, "paper") };
  const g = group();
  B(g, 0.46, 0.008, 0.3, o.cover, 0, 0, 0);
  const text = o.tex ? mat("#ffffff", { map: o.tex }) : null;
  for (const s of [-1, 1]) {
    const leaf = group(g, [s * 0.112, 0.008, 0]);
    leaf.rotation.z = -s * 0.06;
    B(leaf, 0.215, 0.022, 0.28, o.pages, 0, 0, 0);
    if (text) {
      const t = M(G.plane(0.2, 0.26), text, [0, 0.0235, 0], [-Math.PI / 2, 0, 0], leaf, { noShadow: true });
      t.geometry = t.geometry.clone();
      const uv = t.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, s < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
    }
  }
  return g;
}

/** Wanduhr; Mitte bei y = 0. */
export function wallClock(o: { rim: Mat }) {
  const g = group();
  const face = canvasTex(
    512,
    512,
    (c, w) => {
      c.fillStyle = "#fbf8f2";
      c.fillRect(0, 0, w, w);
      c.translate(w / 2, w / 2);
      for (let i = 0; i < 60; i++) {
        c.save();
        c.rotate((i / 60) * Math.PI * 2);
        c.fillStyle = INK;
        c.fillRect(-(i % 5 ? 2 : 5), -w * 0.46, i % 5 ? 4 : 10, i % 5 ? 14 : 36);
        c.restore();
      }
      const hand = (a: number, len: number, wd: number, col: string) => {
        c.save();
        c.rotate(a);
        c.fillStyle = col;
        c.fillRect(-wd / 2, -len, wd, len + 20);
        c.restore();
      };
      hand(-0.6, w * 0.26, 14, INK);
      hand(1.9, w * 0.38, 9, INK);
      hand(3.6, w * 0.4, 3, ORANGE);
      c.beginPath();
      c.arc(0, 0, 12, 0, Math.PI * 2);
      c.fillStyle = INK;
      c.fill();
    },
    { wrap: false },
  );
  M(G.cyl(0.21, 0.21, 0.05, 48), o.rim, [0, 0, 0.025], [Math.PI / 2, 0, 0], g);
  M(G.circle(0.19, 48), mat("#ffffff", { map: face }), [0, 0, 0.052], undefined, g, { noShadow: true });
  return g;
}

// ---------------------------------------------------------------------------
// Tisch-Requisiten
// ---------------------------------------------------------------------------

export function hourglass(o: { wood: Mat; glass: Mat; sand: Mat }) {
  const g = group();
  C(g, 0.075, 0.075, 0.025, o.wood, 0, 0, 0, 24);
  C(g, 0.075, 0.075, 0.025, o.wood, 0, 0.275, 0, 24);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    C(g, 0.008, 0.008, 0.25, o.wood, Math.cos(a) * 0.06, 0.025, Math.sin(a) * 0.06, 8);
  }
  M(
    G.lathe("hg", [
      [0.002, 0],
      [0.05, 0.01],
      [0.045, 0.08],
      [0.008, 0.125],
      [0.045, 0.17],
      [0.05, 0.24],
      [0.002, 0.25],
    ], 28),
    o.glass,
    [0, 0.025, 0],
    undefined,
    g,
  );
  M(G.cyl(0.002, 0.04, 0.05, 20), o.sand, [0, 0.05, 0], undefined, g);
  M(G.cyl(0.035, 0.004, 0.045, 20), o.sand, [0, 0.21, 0], undefined, g);
  return g;
}

export function carafe(o: { glass: Mat }) {
  const g = group();
  M(
    G.lathe("carafe", [
      [0, 0],
      [0.055, 0],
      [0.065, 0.06],
      [0.06, 0.15],
      [0.03, 0.22],
      [0.025, 0.27],
      [0.03, 0.28],
      [0, 0.28],
    ], 28),
    o.glass,
    [0, 0, 0],
    undefined,
    g,
  );
  return g;
}

export function tumbler(p: THREE.Object3D, x: number, y: number, z: number, m: Mat) {
  return M(G.cyl(0.035, 0.03, 0.1, 20), m, [x, y + 0.05, z], undefined, p);
}

export function cup(p: THREE.Object3D, x: number, y: number, z: number, m: Mat) {
  const g = group(p, [x, y, z]);
  C(g, 0.042, 0.035, 0.085, m, 0, 0, 0, 20);
  M(G.torus(0.025, 0.007, 6, 16), m, [0.05, 0.045, 0], undefined, g);
  C(g, 0.07, 0.07, 0.008, m, 0, 0, 0, 24);
  return g;
}

export function confPhone(o: { body: Mat }) {
  const g = group();
  const geo = G.custom("confphone", () => {
    const s = new THREE.Shape();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * 0.16;
      const y = Math.sin(a) * 0.16;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.015, bevelSegments: 3 });
    geo.rotateX(-Math.PI / 2);
    return geo;
  });
  M(geo, o.body, [0, 0.015, 0], undefined, g);
  return g;
}

export function pen(o: { body: Mat; cap: Mat }) {
  const g = group();
  M(G.cyl(0.006, 0.006, 0.13, 12), o.body, [0, 0.006, 0], [0, 0, Math.PI / 2], g);
  M(G.cyl(0.0065, 0.0065, 0.05, 12), o.cap, [0.05, 0.006, 0], [0, 0, Math.PI / 2], g);
  return g;
}

// ---------------------------------------------------------------------------
// Tafeln
// ---------------------------------------------------------------------------

export function flipchart(tex: THREE.Texture, o: { frame: Mat; paper: Mat }) {
  o = { ...o, paper: as(o.paper, "paper") };
  const g = group();
  rod(g, [-0.32, 0, 0.2], [-0.3, 1.9, 0.02], 0.014, o.frame);
  rod(g, [0.32, 0, 0.2], [0.3, 1.9, 0.02], 0.014, o.frame);
  rod(g, [0, 0, -0.45], [0, 1.7, -0.02], 0.014, o.frame);
  const board = group(g, [0, 0.95, 0.06]);
  board.rotation.x = -0.1;
  B(board, 0.72, 1.0, 0.02, o.frame, 0, 0, 0);
  M(G.plane(0.68, 0.96), mat("#ffffff", { map: tex }), [0, 0.5, 0.012], undefined, board, { noShadow: true });
  B(board, 0.76, 0.05, 0.05, o.frame, 0, 0.98, 0.015);
  B(board, 0.72, 0.03, 0.08, o.frame, 0, -0.03, 0.03);
  return g;
}

export function easel(tex: THREE.Texture, o: { wood: Mat; w?: number; h?: number }) {
  const g = group();
  const w = o.w ?? 0.8;
  const h = o.h ?? 1.05;
  rod(g, [-0.36, 0, 0.1], [-0.05, 2.0, -0.06], 0.016, o.wood);
  rod(g, [0.36, 0, 0.1], [0.05, 2.0, -0.06], 0.016, o.wood);
  rod(g, [0, 0, -0.55], [0, 1.9, -0.08], 0.016, o.wood);
  B(g, 0.9, 0.035, 0.1, o.wood, 0, 0.72, 0.1);
  const board = group(g, [0, 0.76, 0.14]);
  board.rotation.x = -0.04;
  B(board, w, h, 0.02, mat("#f7f2ea"), 0, 0, 0);
  M(G.plane(w - 0.04, h - 0.04), mat("#ffffff", { map: tex }), [0, h / 2, 0.011], undefined, board, { noShadow: true });
  return g;
}

/** Wandtafel (Whiteboard, Pinnwand, Storyboard). Unterkante y = 0. */
export function wallBoard(w: number, h: number, tex: THREE.Texture, o: { frame: Mat; tray?: boolean; depth?: number }) {
  const g = group();
  const d = o.depth ?? 0.03;
  B(g, w + 0.05, h + 0.05, d, o.frame, 0, 0, d / 2);
  M(G.plane(w, h), mat("#ffffff", { map: tex }), [0, h / 2 + 0.025, d + 0.002], undefined, g, { noShadow: true });
  if (o.tray) {
    B(g, w * 0.6, 0.03, 0.08, o.frame, 0, 0.0, 0.06);
    for (let i = 0; i < 3; i++) M(G.cyl(0.008, 0.008, 0.13, 8), mat(["#1C120C", ORANGE, "#3A6EA5"][i]), [-0.1 + i * 0.07, 0.04, 0.07], [0, 0, Math.PI / 2], g);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Studio
// ---------------------------------------------------------------------------

function tripodLegs(g: THREE.Object3D, h: number, spread: number, m: Mat) {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    rod(g, [Math.cos(a) * spread, 0, Math.sin(a) * spread], [0, h, 0], 0.012, m);
  }
}

export function cameraTripod(o: { body: Mat; metal: Mat; glass: Mat }) {
  const g = group();
  tripodLegs(g, 1.25, 0.42, o.metal);
  C(g, 0.035, 0.035, 0.12, o.metal, 0, 1.22, 0, 12);
  const cam = group(g, [0, 1.36, 0]);
  RB(cam, 0.15, 0.11, 0.2, 0.015, o.body, 0, 0, 0);
  RB(cam, 0.05, 0.04, 0.12, 0.012, o.body, 0, 0.11, -0.01);
  M(G.cyl(0.042, 0.045, 0.12, 24), o.body, [0, 0.055, 0.16], [Math.PI / 2, 0, 0], cam);
  M(G.circle(0.036, 24), o.glass, [0, 0.055, 0.222], undefined, cam, { soft: true });
  B(cam, 0.09, 0.06, 0.008, o.body, -0.12, 0.04, -0.05, 0.5);
  return g;
}

export function filmCamera(o: { body: Mat; metal: Mat; glass: Mat }) {
  const g = group();
  tripodLegs(g, 1.2, 0.5, o.metal);
  const cam = group(g, [0, 1.28, 0]);
  RB(cam, 0.2, 0.22, 0.4, 0.02, o.body, 0, 0, 0);
  for (const z of [-0.1, 0.1]) M(G.cyl(0.13, 0.13, 0.04, 32), o.body, [0, 0.36, z], [0, 0, Math.PI / 2], cam);
  M(G.cyl(0.06, 0.07, 0.18, 24), o.metal, [0, 0.11, 0.28], [Math.PI / 2, 0, 0], cam);
  B(cam, 0.24, 0.18, 0.02, o.body, 0, 0.02, 0.38);
  M(G.circle(0.05, 24), o.glass, [0, 0.11, 0.371], undefined, cam, { soft: true });
  return g;
}

export function ringLight(o: { metal: Mat; bulb: Mat }) {
  const g = group();
  tripodLegs(g, 0.2, 0.3, o.metal);
  C(g, 0.012, 0.012, 1.45, o.metal, 0, 0.2, 0, 8);
  M(G.torus(0.24, 0.03, 12, 64), o.metal, [0, 1.85, 0], undefined, g);
  M(G.torus(0.24, 0.022, 10, 64), o.bulb, [0, 1.85, 0.012], undefined, g, { soft: true, noPick: true });
  B(g, 0.08, 0.15, 0.01, mat("#1C120C"), 0, 1.78, 0.02);
  return g;
}

export function softbox(o: { metal: Mat; body: Mat; bulb: Mat }) {
  const g = group();
  tripodLegs(g, 0.25, 0.35, o.metal);
  C(g, 0.014, 0.014, 1.5, o.metal, 0, 0.25, 0, 8);
  const head = group(g, [0, 1.75, 0]);
  head.rotation.x = 0.2;
  const box = M(G.cyl(0.42, 0.12, 0.45, 4, true), o.body, [0, 0, 0.12], [Math.PI / 2, Math.PI / 4, 0], head);
  box.rotation.order = "XYZ";
  M(G.plane(0.58, 0.58), o.bulb, [0, 0, 0.345], undefined, head, { soft: true, noPick: true });
  return g;
}

export function micArm(o: { metal: Mat; body: Mat }) {
  const g = group();
  B(g, 0.05, 0.08, 0.06, o.metal, 0, -0.04, 0);
  rod(g, [0, 0.03, 0], [0.05, 0.42, 0.18], 0.01, o.metal);
  rod(g, [0.05, 0.42, 0.18], [0.02, 0.48, 0.5], 0.01, o.metal);
  M(G.cyl(0.03, 0.03, 0.16, 20), o.body, [0.02, 0.42, 0.52], [0.25, 0, 0], g);
  M(G.sph(0.03, 16, 10), o.body, [0.02, 0.5, 0.54], undefined, g);
  return g;
}

export function headphones(o: { body: Mat }) {
  const g = group();
  M(G.torus(0.09, 0.012, 8, 32, Math.PI), o.body, [0, 0.02, 0], [Math.PI / 2, 0, 0], g);
  for (const s of [-1, 1]) M(G.cyl(0.045, 0.045, 0.035, 20), o.body, [s * 0.09, 0.022, 0], [0, 0, Math.PI / 2], g);
  return g;
}

/** Leuchtschild: abgerundetes Rechteck mit Play-Dreieck. Mitte bei y = 0, an der Wand. */
export function neonPlay(o: { tube: Mat; back: Mat }) {
  const g = group();
  const w = 0.9;
  const h = 0.62;
  const r = 0.14;
  const pts: V3[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0]);
    }
  };
  corner(w / 2 - r, h / 2 - r, 0);
  corner(-w / 2 + r, h / 2 - r, Math.PI / 2);
  corner(-w / 2 + r, -h / 2 + r, Math.PI);
  corner(w / 2 - r, -h / 2 + r, Math.PI * 1.5);
  M(tube("neonrect", pts, 0.018, 120, true), o.tube, [0, 0, 0.06], undefined, g, { soft: true });
  M(tube("neontri", [[-0.1, -0.15, 0], [-0.1, 0.15, 0], [0.17, 0, 0]], 0.018, 60, true), o.tube, [0, 0, 0.06], undefined, g, { soft: true });
  B(g, w + 0.12, h + 0.12, 0.012, o.back, 0, -h / 2 - 0.06, 0.02);
  return g;
}

export function clapperboard(o: { body: Mat; stripes: THREE.Texture }) {
  const g = group();
  B(g, 0.28, 0.012, 0.22, o.body, 0, 0, 0);
  const top = group(g, [0, 0.014, -0.11]);
  top.rotation.x = 0.35;
  B(top, 0.28, 0.012, 0.05, mat("#ffffff", { map: o.stripes }), 0, 0, 0.025);
  const t = canvasTex(
    512,
    400,
    (c, w, h) => {
      c.fillStyle = "#2b2522";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#f2e9dc";
      c.lineWidth = 4;
      for (let i = 1; i < 4; i++) {
        c.beginPath();
        c.moveTo(20, (h / 4) * i);
        c.lineTo(w - 20, (h / 4) * i);
        c.stroke();
      }
      c.fillStyle = "#f2e9dc";
      c.font = `700 44px ${SANS}`;
      c.fillText("PILOT", 30, 70);
      c.fillText("SC 1   TAKE 3", 30, 170);
    },
    { wrap: false },
  );
  M(G.plane(0.27, 0.21), mat("#ffffff", { map: t }), [0, 0.013, 0], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  return g;
}

export function stripes() {
  return canvasTex(
    512,
    96,
    (c, w, h) => {
      for (let i = 0; i < 8; i++) {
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

export function speakerBox(o: { body: Mat; cone: Mat }) {
  const g = group();
  RB(g, 0.2, 0.32, 0.24, 0.015, o.body, 0, 0, 0);
  M(G.circle(0.07, 24), o.cone, [0, 0.11, 0.121], undefined, g);
  M(G.circle(0.025, 16), o.cone, [0, 0.25, 0.121], undefined, g);
  return g;
}

export function acousticPanel(w: number, h: number, m: Mat) {
  const g = group();
  RB(g, w, h, 0.05, 0.02, m, 0, 0, 0.025);
  return g;
}

export function projector(o: { body: Mat; glass: Mat }) {
  const g = group();
  RB(g, 0.32, 0.11, 0.26, 0.02, o.body, 0, 0, 0);
  M(G.cyl(0.04, 0.045, 0.04, 20), o.body, [0.08, 0.055, 0.14], [Math.PI / 2, 0, 0], g);
  M(G.circle(0.033, 20), o.glass, [0.08, 0.055, 0.161], undefined, g, { soft: true });
  return g;
}

// ---------------------------------------------------------------------------
// Werkstatt
// ---------------------------------------------------------------------------

export function workbench(w: number, o: { top: Mat; steel: Mat; extra: Mat }) {
  const g = group();
  RB(g, w, 0.07, 0.8, 0.01, o.top, 0, 0.84, 0);
  for (const [x, z] of corners(w / 2 - 0.06, 0.34)) B(g, 0.05, 0.84, 0.05, o.steel, x, 0, z);
  B(g, w - 0.1, 0.03, 0.7, o.top, 0, 0.18, 0);
  for (const s of [-1, 1]) B(g, w - 0.12, 0.05, 0.04, o.steel, 0, 0.74, s * 0.34);
  // Schraubstock
  const v = group(g, [-w / 2 + 0.25, 0.91, 0.32]);
  B(v, 0.18, 0.1, 0.12, o.extra, 0, 0, 0);
  B(v, 0.18, 0.06, 0.04, o.extra, 0, 0.1, 0.06);
  M(G.cyl(0.01, 0.01, 0.25, 8), o.steel, [0, 0.05, 0.16], [Math.PI / 2, 0, 0], v);
  return g;
}

/** Lochwand mit Werkzeug; Unterkante y = 0. */
export function pegboard(w: number, h: number, o: { board: Mat; tool: Mat; handle: Mat; empty?: boolean }) {
  const g = group();
  const tex = canvasTex(1024, Math.round((1024 * h) / w), (c, cw, ch) => {
    c.fillStyle = "#d9b58a";
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = "rgba(60,38,22,0.55)";
    for (let y = 18; y < ch; y += 28) for (let x = 18; x < cw; x += 28) c.fillRect(x - 2.5, y - 2.5, 5, 5);
  });
  B(g, w, h, 0.02, o.board, 0, 0, 0.01);
  M(G.plane(w, h), mat("#ffffff", { map: tex }), [0, h / 2, 0.021], undefined, g, { noShadow: true });
  if (o.empty) return g;
  const z = 0.05;
  // Hammer, Schraubenschlüssel, Säge, Zange, Maßband
  M(G.cyl(0.014, 0.014, 0.3, 10), o.handle, [-w * 0.35, h * 0.55, z], undefined, g);
  B(g, 0.12, 0.035, 0.035, o.tool, -w * 0.35, h * 0.55 + 0.15, z);
  B(g, 0.03, 0.26, 0.012, o.tool, -w * 0.18, h * 0.42, z, 0);
  M(G.torus(0.035, 0.01, 6, 16, Math.PI * 1.5), o.tool, [-w * 0.18, h * 0.42 + 0.29, z], undefined, g);
  const saw = G.custom("saw", () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.42, 0.02);
    s.lineTo(0.42, 0.1);
    s.lineTo(0, 0.13);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false });
  });
  M(saw, o.tool, [-0.05, h * 0.62, z - 0.01], undefined, g);
  B(g, 0.12, 0.13, 0.04, o.handle, -0.08, h * 0.6, z);
  for (const s of [-1, 1]) rod(g, [w * 0.25, h * 0.5, z], [w * 0.25 + s * 0.04, h * 0.5 - 0.2, z], 0.009, o.handle);
  rod(g, [w * 0.25, h * 0.5, z], [w * 0.25, h * 0.5 + 0.1, z], 0.012, o.tool);
  M(G.cyl(0.05, 0.05, 0.035, 20), mat(ORANGE), [w * 0.38, h * 0.6, z], [Math.PI / 2, 0, 0], g);
  return g;
}

export function printer3d(o: { frame: Mat; bed: Mat; part: Mat }) {
  const g = group();
  const s = 0.42;
  for (const [x, z] of corners(s / 2, s / 2)) B(g, 0.025, s + 0.05, 0.025, o.frame, x, 0, z);
  for (const y of [0, s + 0.03]) {
    B(g, s + 0.025, 0.025, 0.025, o.frame, 0, y, -s / 2);
    B(g, s + 0.025, 0.025, 0.025, o.frame, 0, y, s / 2);
    B(g, 0.025, 0.025, s + 0.025, o.frame, -s / 2, y, 0);
    B(g, 0.025, 0.025, s + 0.025, o.frame, s / 2, y, 0);
  }
  B(g, s - 0.06, 0.012, s - 0.06, o.bed, 0, 0.14, 0);
  B(g, s, 0.02, 0.03, o.frame, 0, 0.34, 0);
  B(g, 0.06, 0.06, 0.05, o.bed, 0.04, 0.31, 0.0);
  M(G.cyl(0.04, 0.045, 0.1, 24), o.part, [0, 0.202, 0], undefined, g);
  return g;
}

/** Flaschen-Prototypen V1–V4: Karton, Klebeband, 3D-Druck, fertig in Orange. */
export function protoBottle(stage: 0 | 1 | 2 | 3) {
  const g = group();
  const body = [mat("#c4a27a"), mat("#bfb8ad"), mat("#f4f1ea"), mat(ORANGE)][stage];
  const cap = [mat("#a88660"), mat("#7d766c"), mat("#e2ddd2"), mat("#1C120C")][stage];
  const profile: [number, number][] =
    stage === 0
      ? [
          [0, 0],
          [0.045, 0],
          [0.045, 0.2],
          [0.03, 0.22],
          [0, 0.22],
        ]
      : [
          [0, 0],
          [0.04, 0],
          [0.044, 0.02],
          [0.043, 0.17],
          [0.032, 0.21],
          [0.024, 0.22],
          [0, 0.22],
        ];
  M(G.lathe(`proto${stage}`, profile, stage === 0 ? 6 : 32), body, [0, 0, 0], undefined, g);
  C(g, 0.026, 0.026, 0.04, cap, 0, 0.215, 0, stage === 0 ? 6 : 24);
  if (stage === 1) for (const y of [0.06, 0.13]) M(G.cyl(0.046, 0.046, 0.025, 28, true), mat("#8f8a80"), [0, y, 0], undefined, g);
  if (stage >= 2) M(G.cyl(0.045, 0.045, 0.012, 32), mat(stage === 3 ? "#1C120C" : "#c9c3b8"), [0, 0.09, 0], undefined, g);
  return g;
}

// ---------------------------------------------------------------------------
// Writers' Room und Bar
// ---------------------------------------------------------------------------

export function grandPiano(o: { body: Mat; keys: Mat; black: Mat; legs: Mat }) {
  const g = group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.75, 0.75);
  shape.lineTo(0.75, 0.75);
  shape.lineTo(0.75, 0.25);
  shape.bezierCurveTo(0.75, -0.4, 0.3, -0.5, 0.25, -0.95);
  shape.bezierCurveTo(0.2, -1.35, -0.1, -1.4, -0.35, -1.3);
  shape.bezierCurveTo(-0.6, -1.2, -0.75, -0.95, -0.75, -0.6);
  shape.lineTo(-0.75, 0.75);
  M(slab("piano", shape, 0.3, 0.01), o.body, [0, 0.62, 0], undefined, g);
  const lid = M(slab("pianolid", shape, 0.02), o.body, [0, 0, 0], undefined, g);
  lid.position.set(0.75, 0.93, 0);
  lid.geometry = lid.geometry.clone();
  lid.geometry.translate(-0.75, 0, 0);
  lid.rotation.z = 0.55;
  rod(g, [0.55, 0.93, -0.3], [0.2, 1.4, -0.3], 0.008, o.legs);
  for (const [x, z] of [
    [-0.65, 0.6],
    [0.65, 0.6],
    [-0.2, -1.1],
  ] as [number, number][])
    C(g, 0.04, 0.03, 0.62, o.legs, x, 0, z, 12);
  B(g, 1.5, 0.05, 0.2, o.body, 0, 0.66, 0.84);
  B(g, 1.4, 0.025, 0.16, o.keys, 0, 0.71, 0.84);
  for (let i = 0; i < 36; i++) if (i % 7 !== 2 && i % 7 !== 6) B(g, 0.014, 0.018, 0.09, o.black, -0.68 + i * 0.039, 0.735, 0.82);
  B(g, 0.7, 0.05, 0.34, o.body, 0, 0.45, 1.45);
  for (const [x, z] of corners(0.3, 0.13)) B(g, 0.04, 0.45, 0.04, o.legs, x, 0, 1.45 + z);
  return g;
}

export function bottles(p: THREE.Object3D, x0: number, x1: number, y: number, z: number, seed: number) {
  const r = rng(seed);
  const glasses = [mat("#7c8a6a"), mat("#a0522d"), mat("#d8cfb8"), mat("#3d4a3a"), mat("#c65220"), mat("#efe6d8")];
  for (let x = x0; x < x1; x += 0.09 + r() * 0.05) {
    const h = 0.24 + r() * 0.12;
    const m = glasses[Math.floor(r() * glasses.length)];
    M(
      G.lathe(`bottle${Math.round(h * 100)}`, [
        [0, 0],
        [0.035, 0],
        [0.037, h * 0.62],
        [0.012, h * 0.82],
        [0.012, h],
        [0, h],
      ], 20),
      m,
      [x, y, z],
      undefined,
      p,
    );
  }
}

export function barCounter(w: number, o: { body: Mat; top: Mat; rail: Mat }) {
  const g = group();
  B(g, w, 1.05, 0.6, o.body, 0, 0, 0);
  for (let i = 0; i < Math.floor(w / 0.6); i++) B(g, 0.01, 0.9, 0.01, o.rail, -w / 2 + 0.3 + i * 0.6, 0.08, 0.305);
  RB(g, w + 0.1, 0.05, 0.72, 0.012, o.top, 0, 1.05, 0.04);
  M(G.cyl(0.022, 0.022, w, 12), o.rail, [0, 0.22, 0.38], [0, 0, Math.PI / 2], g);
  return g;
}

export function espresso(o: { body: Mat; metal: Mat }) {
  const g = group();
  RB(g, 0.5, 0.36, 0.4, 0.02, o.body, 0, 0, 0);
  B(g, 0.5, 0.05, 0.4, o.metal, 0, 0.36, 0);
  for (const s of [-1, 1]) {
    C(g, 0.04, 0.04, 0.04, o.metal, s * 0.12, 0.2, 0.2, 16);
    M(G.cyl(0.008, 0.008, 0.1, 8), mat("#1C120C"), [s * 0.12, 0.17, 0.27], [Math.PI / 2, 0, 0], g);
  }
  B(g, 0.44, 0.02, 0.14, o.metal, 0, 0.03, 0.22);
  return g;
}

/** Brückenkran unter der Hallendecke, Spannweite entlang z. */
export function overheadCrane(span: number, o: { steel: Mat; hook: Mat }) {
  const g = group();
  for (const s of [-1, 1]) {
    const beam = group(g, [s * 0.45, 0, 0]);
    beam.rotation.y = Math.PI / 2;
    B(beam, span, 0.06, 0.32, o.steel, 0, -0.06, 0);
    B(beam, span, 0.06, 0.32, o.steel, 0, -0.7, 0);
    B(beam, span, 0.58, 0.03, o.steel, 0, -0.64, 0);
    for (let k = -span / 2 + 0.5; k < span / 2; k += 0.9) rod(beam, [k, -0.64, 0], [k + 0.45, -0.06, 0], 0.012, o.steel, 6);
  }
  B(g, 1.2, 0.35, 1.0, o.steel, 0, -1.0, span * 0.15);
  rod(g, [0, -1.0, span * 0.15], [0, -3.2, span * 0.15], 0.01, o.hook, 6);
  M(G.torus(0.09, 0.025, 8, 24, Math.PI * 1.3), o.hook, [0, -3.3, span * 0.15], undefined, g);
  return g;
}

/** Bühne mit Stufe; Oberkante bei h. */
export function stage(w: number, d: number, h: number, o: { body: Mat; top: Mat }) {
  const g = group();
  B(g, w, h - 0.03, d, o.body, 0, 0, 0);
  B(g, w + 0.04, 0.03, d + 0.04, o.top, 0, h - 0.03, 0);
  B(g, 1.4, h / 2, 0.35, o.top, 0, 0, d / 2 + 0.175);
  return g;
}

// ---------------------------------------------------------------------------
// Atrium
// ---------------------------------------------------------------------------

export function kitchenIsland(w: number, o: { body: Mat; top: Mat }) {
  const g = group();
  B(g, w, 0.88, 0.9, o.body, 0, 0, 0);
  RB(g, w + 0.06, 0.04, 1.0, 0.01, o.top, 0, 0.88, 0.04);
  for (let i = 1; i < 4; i++) B(g, 0.006, 0.8, 0.006, mat("#cfc6b8"), -w / 2 + (w / 4) * i, 0.04, -0.455);
  return g;
}

// ---------------------------------------------------------------------------
// Salon
// ---------------------------------------------------------------------------

/** Kamin mit Marmorrahmen und Spiegel darüber; an der Wand, Vorderseite +z. */
export function fireplace(o: { marble: Mat; dark: Mat; gold: Mat; mirror: Mat; fire: Mat }) {
  o = { ...o, marble: as(o.marble, "marble"), gold: as(o.gold, "gold") };
  const g = group();
  B(g, 1.9, 0.08, 0.6, o.marble, 0, 0, 0.3);
  for (const s of [-1, 1]) {
    B(g, 0.32, 1.05, 0.34, o.marble, s * 0.68, 0.08, 0.17);
    B(g, 0.38, 0.06, 0.38, o.marble, s * 0.68, 0.08, 0.19);
  }
  B(g, 1.04, 0.28, 0.34, o.marble, 0, 0.85, 0.17);
  // Feuerraum: Rückwand, Wangen, Glutrost mit Birkenscheiten
  B(g, 1.04, 0.79, 0.02, o.dark, 0, 0.06, 0.01);
  for (const s of [-1, 1]) B(g, 0.03, 0.79, 0.3, o.dark, s * 0.505, 0.06, 0.16);
  B(g, 1.04, 0.02, 0.32, o.dark, 0, 0.07, 0.17);
  const iron = mat("#1d1a18", { surf: "metal" });
  for (const s of [-1, 1]) {
    B(g, 0.03, 0.05, 0.3, iron, s * 0.26, 0.12, 0.18);
    C(g, 0.014, 0.018, 0.3, o.gold, s * 0.26, 0.09, 0.33, 12);
    M(G.sph(0.026, 14, 10), o.gold, [s * 0.26, 0.4, 0.33], undefined, g);
  }
  const bark = mat("#cfc6b8", { surf: "beam" });
  const cutM = mat("#d8b483", { surf: "wood" });
  for (const [x, y, z, rr, q] of [[0, 0.21, 0.12, 0.05, 0.05], [0.02, 0.21, 0.24, -0.06, 0.047], [-0.02, 0.295, 0.18, 0.1, 0.05]]) {
    M(G.cyl(q, q, 0.66, 18), bark, [x, y, z], [0, rr, Math.PI / 2], g);
    for (const s of [-1, 1]) M(G.cyl(q * 0.94, q * 0.94, 0.004, 18), cutM, [x + s * 0.331 * Math.cos(rr), y, z - s * 0.331 * Math.sin(rr)], [0, rr, Math.PI / 2], g);
  }
  // Profile: Kannelüren an den Pfeilern, Zahnschnitt unterm Sims, Muschel in der Mitte
  for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) M(G.cyl(0.018, 0.018, 0.72, 12), o.marble, [s * 0.68 + k * 0.05, 0.54, 0.336], undefined, g);
  for (let k = 0; k < 34; k++) B(g, 0.028, 0.034, 0.03, o.marble, -0.86 + k * 0.0521, 1.094, 0.35);
  M(G.sph(0.1, 24, 14), o.marble, [0, 0.985, 0.335], undefined, g, { scale: [1.5, 0.75, 0.28] });
  B(g, 1.86, 0.07, 0.44, o.marble, 0, 1.13, 0.22);
  B(g, 1.92, 0.04, 0.46, o.marble, 0, 1.2, 0.23);
  // Feuer
  void o.fire;
  // Spiegel mit Goldrahmen
  const mirror = group(g, [0, 1.3, 0.02]);
  const fr = G.custom("mirrorframe", () => {
    const s = roundedRectShape(1.5, 1.7, 0.06);
    const hole = new THREE.Path();
    hole.moveTo(-0.62, -0.72);
    hole.lineTo(0.62, -0.72);
    hole.lineTo(0.62, 0.62);
    hole.absarc(0, 0.62, 0.62, 0, Math.PI, false);
    hole.lineTo(-0.62, -0.72);
    s.holes.push(hole);
    return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 40 });
  });
  M(fr, o.gold, [0, 0.85, 0], undefined, mirror);
  const mg = G.custom("mirrorglass", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.62, -0.72);
    s.lineTo(0.62, -0.72);
    s.lineTo(0.62, 0.62);
    s.absarc(0, 0.62, 0.62, 0, Math.PI, false);
    s.lineTo(-0.62, -0.72);
    return new THREE.ShapeGeometry(s, 40);
  });
  M(mg, o.mirror, [0, 0.85, 0.02], undefined, mirror, { noShadow: true });
  M(G.sph(0.08, 14, 10), o.gold, [0, 1.75, 0.05], undefined, mirror, { scale: [1.6, 1, 0.6] });
  return g;
}

/** Bilderrahmen an der Wand; Mitte bei y = 0. `art` ist das austauschbare Bildmaterial. */
export function picture(w: number, h: number, o: { frame: Mat; art: Mat; ornate?: boolean; depth?: number }) {
  const g = group();
  const fw = o.ornate ? 0.12 : 0.04;
  const d = o.depth ?? (o.ornate ? 0.07 : 0.035);
  const geo = G.custom(`frame${w}${h}${fw}${d}`, () => {
    const s = roundedRectShape(w + fw * 2, h + fw * 2, 0.005);
    const hole = new THREE.Path();
    hole.moveTo(-w / 2, -h / 2);
    hole.lineTo(w / 2, -h / 2);
    hole.lineTo(w / 2, h / 2);
    hole.lineTo(-w / 2, h / 2);
    hole.lineTo(-w / 2, -h / 2);
    s.holes.push(hole);
    return new THREE.ExtrudeGeometry(s, {
      depth: d * 0.6,
      bevelEnabled: true,
      bevelSize: o.ornate ? 0.03 : 0.008,
      bevelThickness: d * 0.2,
      bevelSegments: o.ornate ? 3 : 1,
    });
  });
  M(geo, o.frame, [0, 0, d * 0.2], undefined, g);
  if (o.ornate) {
    for (const [x, y] of corners(w / 2 + fw / 2, h / 2 + fw / 2)) M(G.sph(0.045, 12, 8), o.frame, [x, y, d + 0.01], undefined, g, { scale: [1, 1, 0.5] });
    M(G.sph(0.07, 12, 8), o.frame, [0, h / 2 + fw * 0.8, d], undefined, g, { scale: [1.8, 1, 0.5] });
  }
  const art = M(G.plane(w, h), o.art, [0, 0, d * 0.25], undefined, g, { noShadow: true });
  art.userData.art = true;
  return g;
}

/** Rahmenloser Leinwanddruck: das Foto läuft über die Vorderkante, schmale dunkle Seiten. */
export function canvasPrint(w: number, h: number, o: { art: Mat; edge: Mat; depth?: number }) {
  const g = group();
  const d = o.depth ?? 0.032;
  M(G.box(w, h, d), o.edge, [0, 0, d / 2], undefined, g);
  const art = M(G.plane(w, h), o.art, [0, 0, d + 0.0015], undefined, g, { noShadow: true });
  art.userData.art = true;
  return g;
}

export function globe(o: { wood: Mat; metal: Mat; tex: THREE.Texture }) {
  const g = group();
  M(
    G.lathe("globestand", [
      [0, 0],
      [0.22, 0],
      [0.23, 0.03],
      [0.06, 0.06],
      [0.04, 0.4],
      [0.07, 0.56],
      [0, 0.58],
    ], 28),
    o.wood,
    [0, 0, 0],
    undefined,
    g,
  );
  const tilt = group(g, [0, 0.9, 0]);
  tilt.rotation.z = 0.41;
  M(G.sph(0.3, 48, 32), mat("#ffffff", { map: o.tex }), [0, 0, 0], undefined, tilt);
  M(G.torus(0.32, 0.01, 6, 64), o.metal, [0, 0, 0], [0, Math.PI / 2, 0], tilt);
  return g;
}

export function globeTexture() {
  return canvasTex(
    1024,
    512,
    (c, w, h) => {
      const r = rng(77);
      c.fillStyle = "#e9dcc4";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#c98f52";
      for (let k = 0; k < 7; k++) {
        const cx = r() * w;
        const cy = h * (0.25 + r() * 0.5);
        c.beginPath();
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const rr = (60 + r() * 70) * (0.7 + 0.3 * Math.sin(a * 3 + k));
          c.lineTo(cx + Math.cos(a) * rr * 1.4, cy + Math.sin(a) * rr);
        }
        c.fill();
      }
      c.strokeStyle = "rgba(90,60,30,0.35)";
      c.lineWidth = 1.5;
      for (let i = 1; i < 12; i++) {
        c.beginPath();
        c.moveTo((w / 12) * i, 0);
        c.lineTo((w / 12) * i, h);
        c.stroke();
      }
      for (let j = 1; j < 6; j++) {
        c.beginPath();
        c.moveTo(0, (h / 6) * j);
        c.lineTo(w, (h / 6) * j);
        c.stroke();
      }
    },
    { wrap: true },
  );
}

/** Friedenstaube aus Marmor auf Säulensockel. */
export function doveStatue(o: { stone: Mat }) {
  o = { ...o, stone: as(o.stone, "stone") };
  const g = group();
  B(g, 0.5, 0.1, 0.5, o.stone, 0, 0, 0);
  B(g, 0.38, 0.9, 0.38, o.stone, 0, 0.1, 0);
  B(g, 0.48, 0.08, 0.48, o.stone, 0, 1.0, 0);
  const bird = group(g, [0, 1.25, 0]);
  M(G.sph(0.14, 24, 16), o.stone, [0, 0, 0], undefined, bird, { scale: [1, 0.85, 1.6] });
  M(G.sph(0.08, 20, 14), o.stone, [0, 0.12, 0.2], undefined, bird);
  M(G.cone(0.03, 0.08), o.stone, [0, 0.11, 0.3], [Math.PI / 2, 0, 0], bird);
  const wing = G.custom("wing", () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.12, 0.1, 0.32, 0.32, 0.5, 0.38);
    s.bezierCurveTo(0.42, 0.22, 0.38, 0.12, 0.3, 0.06);
    s.bezierCurveTo(0.22, 0.02, 0.12, -0.04, 0, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
    return geo;
  });
  for (const sgn of [-1, 1]) {
    const wm = M(wing, o.stone, [sgn * 0.08, 0.02, -0.05], undefined, bird);
    wm.rotation.set(0.2, sgn > 0 ? -0.35 : Math.PI + 0.35, sgn > 0 ? 0.25 : -0.25);
  }
  const tail = G.custom("tail", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.05, 0);
    s.lineTo(-0.12, -0.25);
    s.lineTo(0.12, -0.25);
    s.lineTo(0.05, 0);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false });
  });
  M(tail, o.stone, [0, -0.02, -0.18], [-1.2, 0, 0], bird);
  return g;
}

/** Tischfahne an Ständer; `tex` = Fahnenbild. */
export function tableFlag(tex: THREE.Texture, o: { pole: Mat }) {
  const g = group();
  C(g, 0.05, 0.06, 0.02, o.pole, 0, 0, 0, 20);
  C(g, 0.005, 0.005, 0.42, o.pole, 0, 0.02, 0, 8);
  M(G.sph(0.012, 10, 8), o.pole, [0, 0.45, 0], undefined, g);
  const geo = G.custom("flagcloth", () => {
    const gg = new THREE.PlaneGeometry(0.24, 0.15, 16, 1);
    const p = gg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + 0.12;
      p.setXYZ(i, x, p.getY(i), Math.sin(x * 22) * 0.012 * (x / 0.24));
    }
    gg.computeVertexNormals();
    return gg;
  });
  M(geo, mat("#ffffff", { map: tex, side: THREE.DoubleSide }), [0.005, 0.355, 0], undefined, g);
  return g;
}

/** Sparschwein (Startkapital auf dem Galerietisch). */
export function piggyBank(o: { body: Mat; dark: Mat }) {
  const g = group();
  M(G.sph(0.07, 24, 16), o.body, [0, 0.075, 0], undefined, g, { scale: [1, 0.86, 1.25] });
  M(G.cyl(0.026, 0.03, 0.03, 16), o.body, [0, 0.08, 0.092], [Math.PI / 2, 0, 0], g);
  M(G.circle(0.024, 16), o.dark, [0, 0.08, 0.1075], undefined, g, { noShadow: true });
  for (const s of [-1, 1]) {
    M(G.cone(0.018, 0.03, 8), o.body, [s * 0.035, 0.135, 0.05], [0.3, 0, -s * 0.3], g);
    for (const z of [-0.045, 0.045]) C(g, 0.012, 0.012, 0.03, o.body, s * 0.035, 0, z, 10);
  }
  B(g, 0.004, 0.004, 0.04, o.dark, 0, 0.134, -0.01);
  return g;
}
