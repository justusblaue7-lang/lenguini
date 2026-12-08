import * as THREE from "three";
import { B, C, G, M, group, item, rod, bakeStatic, worldUV, LAYER_SOFT, type V3 } from "./kit";

/**
 * Architektur: Hülle mit Öffnungen, Fenster (Raster und Rundbogen), Türen, Profile, Träger,
 * Treppen, Geländer, Vorhänge, Kassettendecken. Raum: Boden bei y = 0, Mitte bei x = z = 0,
 * Nordwand bei z = -d/2 (dorthin blickt man beim Betreten), Ostwand bei x = +w/2.
 */
type Mat = THREE.Material;
export type Side = "n" | "s" | "e" | "w";

export interface Opening {
  side: Side;
  /** Mitte entlang der Wand (x für n/s, z für e/w) */
  at: number;
  w: number;
  y0: number;
  y1: number;
}

export interface ShellSpec {
  w: number;
  d: number;
  h: number;
  t?: number;
  openings?: Opening[];
  wall: Mat;
  floor: Mat;
  ceiling: Mat;
  wallTile?: number;
  floorTile?: number;
}

export interface Shell {
  group: THREE.Group;
  walls: THREE.Object3D;
  floor: THREE.Mesh;
  ceiling: THREE.Object3D;
}

/** Position eines Punkts auf der Innenseite einer Wand (u entlang der Wand, y Höhe, off nach innen). */
export function onWall(s: { w: number; d: number }, side: Side, u: number, y: number, off = 0): { pos: V3; ry: number } {
  switch (side) {
    case "n":
      return { pos: [u, y, -s.d / 2 + off], ry: 0 };
    case "s":
      return { pos: [u, y, s.d / 2 - off], ry: Math.PI };
    case "w":
      return { pos: [-s.w / 2 + off, y, u], ry: Math.PI / 2 };
    case "e":
      return { pos: [s.w / 2 - off, y, u], ry: -Math.PI / 2 };
  }
}

export function shell(s: ShellSpec): Shell {
  const t = s.t ?? 0.3;
  // dicke Bauteile verdecken die Sonne mit ihrer Außenseite (sonst Lichtspalt an der Decke)
  s.wall.shadowSide = THREE.FrontSide;
  s.ceiling.shadowSide = THREE.FrontSide;
  const root = group();
  const walls = group(root);
  const sides: Side[] = ["n", "s", "e", "w"];
  for (const side of sides) {
    const L = (side === "n" || side === "s" ? s.w : s.d) + t * 2;
    const ops = (s.openings ?? []).filter((o) => o.side === side).sort((a, b) => a.at - b.at);
    const piece = (u0: number, u1: number, y0: number, y1: number) => {
      if (u1 - u0 < 0.001 || y1 - y0 < 0.001) return;
      const len = u1 - u0;
      const u = (u0 + u1) / 2;
      // Wände greifen in Decke und Boden: kein Lichtspalt in den Ecken
      if (y1 >= s.h) y1 = s.h + 0.22;
      if (y0 <= 0) y0 = -0.18;
      const hh = y1 - y0;
      if (side === "n") B(walls, len, hh, t, s.wall, u, y0, -s.d / 2 - t / 2);
      if (side === "s") B(walls, len, hh, t, s.wall, u, y0, s.d / 2 + t / 2);
      if (side === "w") B(walls, t, hh, len, s.wall, -s.w / 2 - t / 2, y0, u);
      if (side === "e") B(walls, t, hh, len, s.wall, s.w / 2 + t / 2, y0, u);
    };
    let u = -L / 2;
    for (const o of ops) {
      const a = o.at - o.w / 2;
      const b = o.at + o.w / 2;
      piece(u, a, 0, s.h);
      piece(a, b, 0, o.y0);
      piece(a, b, o.y1, s.h);
      u = b;
    }
    piece(u, L / 2, 0, s.h);
  }
  bakeStatic(walls, s.wallTile ?? 3);
  item(walls, { vocab: "wall", block: false, noBlob: true });

  const fgeo = new THREE.BoxGeometry(s.w + t * 2, 0.2, s.d + t * 2);
  fgeo.translate(0, -0.1, 0);
  worldUV(fgeo, s.floorTile ?? 2.4);
  const floor = M(fgeo, s.floor, [0, 0, 0], undefined, root);
  floor.castShadow = false;
  floor.userData.walk = 0;
  item(floor, { vocab: "floor", block: false, noBlob: true });

  const ceiling = group(root);
  B(ceiling, s.w + t * 2, 0.25, s.d + t * 2, s.ceiling, 0, s.h, 0);
  bakeStatic(ceiling, s.wallTile ?? 3);
  item(ceiling, { vocab: "ceiling", block: false, noBlob: true });
  return { group: root, walls, floor, ceiling };
}

/** Lamellenwand: senkrechte Holzleisten vor dunklem Filz, optional mit Lichtband oben (lokal: Wandfläche XY, nach +z) */
export function slatWall(w: number, h: number, o: { slat: Mat; back: Mat; led?: Mat; pitch?: number }) {
  const g = group();
  const p = o.pitch ?? 0.062;
  B(g, w, h, 0.02, o.back, 0, 0, 0.01);
  const n = Math.floor(w / p);
  for (let i = 0; i < n; i++) B(g, p * 0.62, h, 0.035, o.slat, -w / 2 + (i + 0.5) * (w / n), 0, 0.037);
  B(g, w + 0.04, 0.05, 0.075, o.slat, 0, h, 0.037);
  if (o.led) M(G.box(w - 0.1, 0.012, 0.02), o.led, [0, h - 0.012, 0.075], undefined, g, { soft: true });
  item(g, { vocab: "wall", block: false, noBlob: true });
  return g;
}

/** Sockelleisten (Unterbrechung an Türen) und optional Deckenprofil. */
export function trims(s: ShellSpec, o: { base?: Mat; baseH?: number; crown?: Mat; crownH?: number }) {
  const g = group();
  const sides: Side[] = ["n", "s", "e", "w"];
  for (const side of sides) {
    const L = side === "n" || side === "s" ? s.w : s.d;
    const doors = (s.openings ?? []).filter((op) => op.side === side && op.y0 <= 0.01).sort((a, b) => a.at - b.at);
    if (o.base) {
      const h = o.baseH ?? 0.1;
      let u = -L / 2;
      const run = (u0: number, u1: number) => {
        if (u1 - u0 < 0.01) return;
        const { pos, ry } = onWall(s, side, (u0 + u1) / 2, 0, 0.012);
        M(G.box(u1 - u0, h, 0.024), o.base!, [pos[0], h / 2, pos[2]], [0, ry, 0], g);
      };
      for (const d of doors) {
        run(u, d.at - d.w / 2);
        u = d.at + d.w / 2;
      }
      run(u, L / 2);
    }
    if (o.crown) {
      const h = o.crownH ?? 0.12;
      const { pos, ry } = onWall(s, side, 0, s.h - h, 0.03);
      M(G.box(L, h, 0.06), o.crown, [pos[0], s.h - h / 2, pos[2]], [0, ry, 0], g);
      const p2 = onWall(s, side, 0, s.h - h, 0.07);
      M(G.box(L, 0.03, 0.04), o.crown, [p2.pos[0], s.h - h - 0.015, p2.pos[2]], [0, ry, 0], g);
    }
  }
  bakeStatic(g, 2);
  item(g, { vocab: "wall", block: false, noBlob: true });
  return g;
}

// ---------------------------------------------------------------------------
// Fenster und Türen (lokal: Wandfläche in der XY-Ebene, Innenseite nach +z, Unterkante y = 0)
// ---------------------------------------------------------------------------

export interface WindowMats {
  frame: Mat;
  glass: Mat;
  sill?: Mat;
}

/** Sprossenfenster. Glas auf der weichen Ebene (keine Tuschelinie über die Scheibe). */
export function gridWindow(w: number, h: number, cols: number, rows: number, o: WindowMats & { bar?: number; depth?: number }) {
  const g = group();
  const bar = o.bar ?? 0.05;
  const dz = -(o.depth ?? 0.12);
  B(g, w, bar * 1.4, 0.1, o.frame, 0, 0, dz);
  B(g, w, bar * 1.4, 0.1, o.frame, 0, h - bar * 1.4, dz);
  for (const s of [-1, 1]) B(g, bar * 1.4, h, 0.1, o.frame, s * (w / 2 - bar * 0.7), 0, dz);
  for (let i = 1; i < cols; i++) B(g, bar * 0.6, h, 0.06, o.frame, -w / 2 + (w / cols) * i, 0, dz);
  for (let j = 1; j < rows; j++) B(g, w, bar * 0.6, 0.06, o.frame, 0, (h / rows) * j - bar * 0.3, dz);
  M(G.plane(w, h), o.glass, [0, h / 2, dz - 0.02], undefined, g, { soft: true, noShadow: true });
  if (o.sill) B(g, w + 0.1, 0.04, 0.32, o.sill, 0, -0.04, -0.05);
  item(g, { vocab: "window", block: false, noBlob: true });
  return g;
}

/** Rundbogenfenster: Rechteck plus Halbkreis (Gesamthöhe h = rect + w/2). */
export function archWindow(w: number, h: number, o: WindowMats & { wall: Mat; wallT: number; cols?: number; rows?: number }) {
  const g = group();
  const rect = h - w / 2;
  const r = w / 2;
  const cols = o.cols ?? 4;
  const rows = o.rows ?? 5;
  const dz = -0.12;
  // Zwickel: Wand zwischen Bogen und Öffnungsrechteck
  const sp = G.custom(`spandrel${w}${o.wallT}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-r, 0);
    s.lineTo(-r, r);
    s.lineTo(r, r);
    s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, false);
    const geo = new THREE.ExtrudeGeometry(s, { depth: o.wallT, bevelEnabled: false, curveSegments: 40 });
    geo.translate(0, 0, -o.wallT);
    return geo;
  });
  M(sp, o.wall, [0, rect, 0], undefined, g);
  // Rahmen
  const archFrame = G.custom(`archframe${w}`, () => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0, Math.PI, false);
    s.lineTo(-r + 0.07, 0);
    s.absarc(0, 0, r - 0.07, Math.PI, 0, true);
    s.lineTo(r, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 40 });
    geo.translate(0, 0, -0.05);
    return geo;
  });
  M(archFrame, o.frame, [0, rect, dz], undefined, g);
  for (const s of [-1, 1]) B(g, 0.07, rect, 0.1, o.frame, s * (r - 0.035), 0, dz);
  B(g, w, 0.07, 0.1, o.frame, 0, 0, dz);
  for (let i = 1; i < cols; i++) {
    const x = -r + (w / cols) * i;
    const top = rect + Math.sqrt(Math.max(0, r * r - x * x)) - 0.03;
    B(g, 0.03, top, 0.05, o.frame, x, 0, dz);
  }
  for (let j = 1; j <= rows; j++) B(g, w, 0.03, 0.05, o.frame, 0, (rect / rows) * j - 0.015, dz);
  for (let k = 1; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    rod(g, [Math.cos(a) * 0.12, rect, dz], [Math.cos(a) * (r - 0.05), rect + Math.sin(a) * (r - 0.05), dz], 0.014, o.frame, 6);
  }
  const glassGeo = G.custom(`archglass${w}${h}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, rect);
    s.absarc(0, rect, r, 0, Math.PI, false);
    s.lineTo(-r, 0);
    return new THREE.ShapeGeometry(s, 40);
  });
  M(glassGeo, o.glass, [0, 0, dz - 0.02], undefined, g, { soft: true, noShadow: true });
  if (o.sill) B(g, w + 0.1, 0.04, 0.3, o.sill, 0, -0.04, -0.04);
  item(g, { vocab: "window", block: false, noBlob: true });
  return g;
}

export function door(w: number, h: number, o: { frame: Mat; leaf: Mat; handle: Mat; panels?: boolean; double?: boolean }) {
  const g = group();
  B(g, 0.08, h + 0.08, 0.06, o.frame, -w / 2 - 0.04, 0, 0.0);
  B(g, 0.08, h + 0.08, 0.06, o.frame, w / 2 + 0.04, 0, 0.0);
  B(g, w + 0.16, 0.08, 0.06, o.frame, 0, h, 0.0);
  const leaves = o.double ? 2 : 1;
  const lw = w / leaves;
  for (let i = 0; i < leaves; i++) {
    const x = -w / 2 + lw * (i + 0.5);
    B(g, lw - 0.01, h - 0.01, 0.045, o.leaf, x, 0, -0.04);
    if (o.panels) {
      for (const [py, ph] of [
        [0.18, h * 0.38],
        [h * 0.6, h * 0.32],
      ] as [number, number][])
        B(g, lw - 0.24, ph, 0.012, o.leaf, x, py, -0.012);
    }
    const hx = o.double ? (i === 0 ? x + lw / 2 - 0.08 : x - lw / 2 + 0.08) : x + lw / 2 - 0.09;
    M(G.cyl(0.011, 0.011, 0.13, 10), o.handle, [hx, 1.02, -0.0], [0, 0, Math.PI / 2], g);
    M(G.cyl(0.02, 0.02, 0.02, 12), o.handle, [hx + (o.double && i === 1 ? -0.05 : 0.05), 1.02, -0.01], [Math.PI / 2, 0, 0], g);
  }
  item(g, { vocab: "door", block: false, noBlob: true });
  return g;
}

/** Ein Objekt an die Innenseite einer Wand setzen. */
export function mount(parent: THREE.Object3D, obj: THREE.Object3D, s: { w: number; d: number }, side: Side, u: number, y: number, off = 0) {
  const { pos, ry } = onWall(s, side, u, y, off);
  obj.position.set(pos[0], pos[1], pos[2]);
  obj.rotation.y = ry;
  parent.add(obj);
  return obj;
}

// ---------------------------------------------------------------------------
// Profile, Träger, Säulen
// ---------------------------------------------------------------------------

/** Rechteckiger Profilrahmen auf der Wand (Kassetten, Boiserie). Lokal: XY-Ebene, Innenseite +z. */
export function panelFrame(w: number, h: number, m: Mat, bar = 0.035) {
  // Leiste mit Profil: flacher Grund, darauf ein Rundstab und eine feine Innenkante
  const g = group();
  const run = (len: number, x: number, y: number, up: boolean, inn: number) => {
    const b = group(g, [x, y, 0]);
    if (up) b.rotation.z = Math.PI / 2;
    M(G.box(len, bar, bar * 0.3), m, [0, 0, bar * 0.15], undefined, b);
    M(G.cyl(bar * 0.3, bar * 0.3, len, 12), m, [0, 0, bar * 0.32], [0, 0, Math.PI / 2], b);
    M(G.box(len, bar * 0.16, bar * 0.62), m, [0, inn * bar * 0.4, bar * 0.31], undefined, b);
  };
  run(w, 0, bar / 2, false, 1);
  run(w, 0, h - bar / 2, false, -1);
  run(h - bar * 2, -w / 2 + bar / 2, h / 2, true, -1);
  run(h - bar * 2, w / 2 - bar / 2, h / 2, true, 1);
  return g;
}

export function pilaster(h: number, w: number, m: Mat, cap?: Mat) {
  const g = group();
  B(g, w + 0.08, 0.22, 0.12, m, 0, 0, 0.06);
  B(g, w, h - 0.5, 0.08, m, 0, 0.22, 0.04);
  B(g, w + 0.12, 0.08, 0.14, cap ?? m, 0, h - 0.28, 0.07);
  B(g, w + 0.18, 0.2, 0.17, cap ?? m, 0, h - 0.2, 0.085);
  return g;
}

export function column(r: number, h: number, m: Mat) {
  const g = group();
  C(g, r + 0.05, r + 0.06, 0.1, m, 0, 0, 0, 24);
  C(g, r, r, h - 0.2, m, 0, 0.1, 0, 24);
  C(g, r + 0.06, r + 0.04, 0.1, m, 0, h - 0.1, 0, 24);
  return g;
}

/** Doppel-T-Träger entlang x mit Länge `len`, Oberkante bei y = 0. */
export function ibeam(len: number, h: number, w: number, m: Mat) {
  const g = group();
  B(g, len, 0.025, w, m, 0, -0.025, 0);
  B(g, len, 0.025, w, m, 0, -h, 0);
  B(g, len, h - 0.05, 0.018, m, 0, -h + 0.025, 0);
  return g;
}

/** Kassettendecke: Raster aus Unterzügen mit Profil. */
export function coffers(w: number, d: number, y: number, nx: number, nz: number, m: Mat, trim?: Mat) {
  const g = group();
  const bh = 0.24;
  for (let i = 0; i <= nx; i++) {
    const x = -w / 2 + (w / nx) * i;
    B(g, 0.22, bh, d, m, x, y - bh, 0);
    if (trim) B(g, 0.28, 0.03, d, trim, x, y - bh - 0.03, 0);
  }
  for (let j = 0; j <= nz; j++) {
    const z = -d / 2 + (d / nz) * j;
    B(g, w, bh, 0.22, m, 0, y - bh, z);
    if (trim) B(g, w, 0.03, 0.28, trim, 0, y - bh - 0.03, z);
  }
  return g;
}

/** Deckenrosette (Stuck) */
export function rosette(r: number, m: Mat) {
  const g = group();
  M(
    G.lathe(`ros${r}`, [
      [0, -0.12],
      [r * 0.18, -0.12],
      [r * 0.22, -0.08],
      [r * 0.4, -0.06],
      [r * 0.45, -0.09],
      [r * 0.55, -0.05],
      [r * 0.7, -0.06],
      [r * 0.78, -0.03],
      [r * 0.95, -0.035],
      [r, 0],
    ], 64),
    m,
    [0, 0, 0],
    undefined,
    g,
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    M(G.sph(0.06, 10, 6), m, [Math.cos(a) * r * 0.62, -0.06, Math.sin(a) * r * 0.62], undefined, g, { scale: [1.6, 0.6, 0.8] }).rotation.y = -a;
  }
  return g;
}

// ---------------------------------------------------------------------------
// Treppe, Geländer, Galerie
// ---------------------------------------------------------------------------

/** Stahltreppe, steigt entlang -z: Fuß bei z = 0, Kopf bei z = -run. Ursprung = Fußmitte. */
export function stair(width: number, run: number, rise: number, o: { tread: Mat; steel: Mat; rail: Mat; rails?: (-1 | 1)[] }) {
  const g = group();
  const n = Math.round(rise / 0.18);
  const step = run / n;
  const riser = rise / n;
  for (let i = 0; i < n; i++) B(g, width - 0.08, 0.045, step + 0.03, o.tread, 0, riser * (i + 1) - 0.045, -(i + 0.5) * step);
  const len = Math.hypot(run, rise);
  const ang = Math.atan2(rise, run);
  for (const s of [-1, 1]) {
    const str = M(G.box(0.025, 0.28, len + 0.2), o.steel, [s * (width / 2 - 0.0125), rise / 2 - 0.05, -run / 2], [ang, 0, 0], g);
    str.rotation.x = ang;
  }
  for (const s of o.rails ?? [1]) {
    const x = s * (width / 2 - 0.02);
    rod(g, [x, 0.95, 0.1], [x, rise + 0.95, -run], 0.02, o.rail, 10);
    for (let i = 0; i <= n; i += 2) {
      const z = -i * step - step / 2;
      const y = riser * i;
      rod(g, [x, y, z], [x, y + 0.95, z], 0.009, o.rail, 6);
    }
  }
  item(g, { vocab: "stairs", block: false, noBlob: true });
  return g;
}

/** Geländer entlang +x von 0 bis len. `glass`: Glasfüllung statt Stäben. */
export function railing(len: number, o: { post: Mat; rail: Mat; glass?: Mat; h?: number }) {
  const g = group();
  const h = o.h ?? 1.0;
  const n = Math.max(1, Math.round(len / 1.25));
  for (let i = 0; i <= n; i++) B(g, 0.04, h, 0.04, o.post, (len / n) * i, 0, 0);
  B(g, len + 0.04, 0.05, 0.06, o.rail, len / 2, h, 0);
  if (o.glass) {
    M(G.plane(len, h - 0.12), o.glass, [len / 2, (h - 0.12) / 2 + 0.06, 0], undefined, g, { soft: true, noShadow: true });
    M(G.plane(len, h - 0.12), o.glass, [len / 2, (h - 0.12) / 2 + 0.06, 0], [0, Math.PI, 0], g, { soft: true, noShadow: true });
  } else {
    for (const y of [0.35, 0.65]) B(g, len, 0.02, 0.02, o.rail, len / 2, y * h, 0);
  }
  item(g, { vocab: "railing", block: false, noBlob: true });
  return g;
}

// ---------------------------------------------------------------------------
// Vorhänge
// ---------------------------------------------------------------------------

/**
 * Vorhangbahn, Oberkante bei y = h, hängt nach unten; Falten in z.
 * `tie` (0–1): Höhe der Raffung, an der die Bahn zur Seite `side` gezogen wird.
 */
export function curtain(w: number, h: number, m: Mat, o: { folds?: number; amp?: number; tie?: number; side?: -1 | 1; key?: string } = {}) {
  const folds = o.folds ?? Math.max(3, Math.round(w / 0.18));
  const amp = o.amp ?? 0.05;
  const geo = G.custom(`curtain${w}${h}${folds}${o.tie ?? 0}${o.side ?? 0}${o.key ?? ""}`, () => {
    const gg = new THREE.PlaneGeometry(w, h, folds * 8, 24);
    const p = gg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i) + h / 2;
      let nx = x;
      let a = amp;
      if (o.tie !== undefined) {
        const ty = o.tie * h;
        const side = o.side ?? -1;
        const edge = (side * w) / 2;
        const k = y < ty ? 0.32 + 0.68 * Math.pow(1 - y / ty, 1.6) * 0.5 : 0.32 + 0.68 * Math.pow((y - ty) / (h - ty), 0.85);
        nx = edge + (x - edge) * k;
        a = amp * (0.6 + (1 - k) * 0.9);
      }
      const z = Math.sin((x / w + 0.5) * folds * Math.PI * 2) * a;
      p.setXYZ(i, nx, y, z);
    }
    gg.computeVertexNormals();
    return gg;
  });
  const g = group();
  const mesh = M(geo, m, [0, 0, 0], undefined, g);
  (mesh.material as THREE.Material).side = THREE.DoubleSide;
  item(g, { vocab: "curtain", block: false, noBlob: true });
  return g;
}

/** Lichtbahn (Sonnenstrahl) – weich, additiv, nur bei Tageslicht sichtbar. */
export function sunBeam(w: number, len: number, m: Mat) {
  const mesh = new THREE.Mesh(G.plane(w, len), m);
  mesh.layers.set(LAYER_SOFT);
  mesh.userData.noPick = true;
  mesh.renderOrder = 5;
  return mesh;
}
