import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { VocabKey } from "../vocab";
import { dress, surfOf, type Surf } from "./surfaces";

/**
 * Baukasten: Geometrie-Cache, Material-Bank, Mesh-Helfer und `bake` (fasst ein Möbelstück zu
 * einem Mesh pro Material zusammen – wenige Draw Calls, ein Objekt zum Anfassen).
 *
 * Ebenen: 0 = feste Körper (Farbe + Normalen/Tiefe), 1 = weich (Glas, Licht, Schatten – nur Farbe),
 * 3 = Markierung (Umriss beim Überfahren).
 */
export type V3 = [number, number, number];
export const LAYER_SOLID = 0;
export const LAYER_SOFT = 1;
/** feste, beidseitige Flächen (Blätter, Vorhänge): im Normalen-Pass ohne Rückseiten-Flimmern getrennt gezeichnet */
export const LAYER_DOUBLE = 2;
export const LAYER_MARK = 3;

/** Beidseitige feste Meshes auf die eigene Ebene legen (nach dem Bauen aufrufen). */
export function sortDoubleSided(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    if (m.layers.mask === 1 << LAYER_SOLID && (m.material as THREE.Material).side === THREE.DoubleSide) m.layers.set(LAYER_DOUBLE);
  });
}

export interface ItemMeta {
  vocab?: VocabKey;
  /** Hotspot-ID (Aufgabe) */
  spot?: string;
  /** Im Gestalten-Modus verschiebbar; `id` ist dann der stabile Schlüssel. */
  movable?: boolean;
  id?: string;
  /** false = nie Hindernis (Teppich, Lampen); true = immer. Standard: automatisch. */
  block?: boolean;
  /** Ebene für Kollision (0 = Boden, 1 = Galerie). */
  level?: number;
  /** keine Kontaktschatten-Ellipse */
  noBlob?: boolean;
  /** Lenguini, der Tutor */
  tutor?: boolean;
  /** Baustein des Stadtmodells */
  cityPiece?: string;
  /** Darsteller am Filmset (Index der Rolle) */
  actor?: number;
}

// ---------------------------------------------------------------------------
// Geometrie
// ---------------------------------------------------------------------------

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

export function disposeGeometryCache() {
  geoCache.forEach((g) => g.dispose());
  geoCache.clear();
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Feinheit runder Formen je Gerät (schnelle Rechner: glattere Umrisse). Kleine Segmentzahlen
 * (Vierkant, Pyramide, Achteck) bleiben bewusst, wie sie sind.
 */
let segK = 1;
export function setSegmentScale(k: number) {
  segK = Math.max(1, k);
}
/** Fasen an Möbelkanten (aus auf Handys) */
let bevel = false;
export function setBevel(on: boolean) {
  bevel = on;
}

/** Quader mit gefasten Kanten: 6 Flächen, 12 Fasen, 8 Ecken; weiche Normalen über die Fase */
function chamferBox(w: number, h: number, d: number, r: number) {
  const H = [w / 2, h / 2, d / 2];
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  // Eckpunkt auf der Fläche mit Normale ax (0–2), Vorzeichen s je Achse
  const P = (ax: number, s: number[]) => [0, 1, 2].map((i) => s[i] * (i === ax ? H[i] : H[i] - r));
  const put = (ax: number, s: number[]) => {
    const p = P(ax, s);
    pos.push(...p);
    nor.push(...[0, 1, 2].map((i) => (i === ax ? s[i] : 0)));
    const [a, b] = ax === 0 ? [2, 1] : ax === 1 ? [0, 2] : [0, 1];
    const su = ax === 0 ? -s[0] : ax === 1 ? 1 : s[2];
    const sv = ax === 1 ? -s[1] : 1;
    uv.push((su * p[a]) / (2 * H[a]) + 0.5, (sv * p[b]) / (2 * H[b]) + 0.5);
  };
  const tri = (v: [number, number[]][]) => {
    // Umlaufsinn nach außen
    const [a, b, c] = v.map(([ax, s]) => P(ax, s));
    const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const out = n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2]) > 0;
    (out ? v : [v[0], v[2], v[1]]).forEach(([ax, s]) => put(ax, s));
  };
  const S = [-1, 1];
  for (let ax = 0; ax < 3; ax++) {
    const [u, v] = [(ax + 1) % 3, (ax + 2) % 3];
    const mk = (a: number, b: number, c: number) => {
      const s = [0, 0, 0];
      s[ax] = a;
      s[u] = b;
      s[v] = c;
      return s;
    };
    for (const s of S) {
      tri([[ax, mk(s, -1, -1)], [ax, mk(s, 1, -1)], [ax, mk(s, 1, 1)]]);
      tri([[ax, mk(s, -1, -1)], [ax, mk(s, 1, 1)], [ax, mk(s, -1, 1)]]);
      // Fase zwischen Fläche ax und Fläche u, entlang v
      for (const q of S) {
        tri([[ax, mk(s, q, -1)], [ax, mk(s, q, 1)], [u, mk(s, q, 1)]]);
        tri([[ax, mk(s, q, -1)], [u, mk(s, q, 1)], [u, mk(s, q, -1)]]);
      }
    }
  }
  for (const a of S) for (const b of S) for (const c of S) tri([[0, [a, b, c]], [1, [a, b, c]], [2, [a, b, c]]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
const sg = (n: number) => (n >= 12 ? Math.round(n * segK) : n);

export const G = {
  box: (w: number, h: number, d: number) => cached(`b${r3(w)},${r3(h)},${r3(d)}`, () => new THREE.BoxGeometry(w, h, d)),
  /** Möbelkante: kleine Fase, die Licht fängt (Wände und große Bauteile bleiben scharf) */
  edge: (w: number, h: number, d: number) => {
    const lo = Math.min(w, h, d);
    if (!bevel || lo < 0.008 || lo > 0.2 || Math.max(w, h, d) > 6) return G.box(w, h, d);
    return cached(`eb${r3(w)},${r3(h)},${r3(d)}`, () => chamferBox(w, h, d, Math.min(0.005, lo * 0.16)));
  },
  rbox: (w: number, h: number, d: number, r: number, s = 3) =>
    cached(`rb${r3(w)},${r3(h)},${r3(d)},${r3(r)},${s}`, () => new RoundedBoxGeometry(w, h, d, segK > 1.3 ? s + 1 : s, Math.min(r, Math.min(w, h, d) / 2 - 0.0005))),
  cyl: (rt: number, rb: number, h: number, seg = 28, open = false) =>
    cached(`c${r3(rt)},${r3(rb)},${r3(h)},${sg(seg)},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, sg(seg), 1, open)),
  sph: (r: number, ws = 28, hs = 18) => cached(`s${r3(r)},${sg(ws)},${sg(hs)}`, () => new THREE.SphereGeometry(r, sg(ws), sg(hs))),
  torus: (R: number, r: number, rs = 10, ts = 56, arc = Math.PI * 2) =>
    cached(`t${r3(R)},${r3(r)},${sg(rs)},${sg(ts)},${r3(arc)}`, () => new THREE.TorusGeometry(R, r, sg(rs), sg(ts), arc)),
  cone: (r: number, h: number, seg = 16) => cached(`co${r3(r)},${r3(h)},${sg(seg)}`, () => new THREE.ConeGeometry(r, h, sg(seg))),
  plane: (w: number, h: number) => cached(`p${r3(w)},${r3(h)}`, () => new THREE.PlaneGeometry(w, h)),
  circle: (r: number, seg = 48) => cached(`ci${r3(r)},${sg(seg)}`, () => new THREE.CircleGeometry(r, sg(seg))),
  ring: (ri: number, ro: number, seg = 64) => cached(`r${r3(ri)},${r3(ro)},${sg(seg)}`, () => new THREE.RingGeometry(ri, ro, sg(seg))),
  lathe: (key: string, pts: [number, number][], seg = 40) =>
    cached(`l${key},${sg(seg)}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), sg(seg))),
  custom: <T extends THREE.BufferGeometry>(key: string, make: () => T) => cached(`x${key}`, make),
};

/** Abgerundetes Rechteck als Shape (Tischplatten, Bilderrahmen). */
export function roundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Stadionform (Konferenztisch), optional mit Aussparung. */
export function stadiumShape(w: number, d: number, hole?: [number, number]) {
  const r = d / 2;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -r);
  s.lineTo(w / 2 - r, -r);
  s.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-w / 2 + r, r);
  s.absarc(-w / 2 + r, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  if (hole) {
    const hr = hole[1] / 2;
    const p = new THREE.Path();
    p.moveTo(-hole[0] / 2 + hr, -hr);
    p.absarc(-hole[0] / 2 + hr, 0, hr, -Math.PI / 2, -Math.PI * 1.5, true);
    p.lineTo(hole[0] / 2 - hr, hr);
    p.absarc(hole[0] / 2 - hr, 0, hr, Math.PI / 2, -Math.PI / 2, true);
    p.lineTo(-hole[0] / 2 + hr, -hr);
    s.holes.push(p);
  }
  return s;
}

/** Extrudierte Platte in der XZ-Ebene (Oberseite bei y = h, Unterseite bei 0). */
export function slab(key: string, shape: THREE.Shape, h: number, bevel = 0) {
  return G.custom(`slab${key},${r3(h)},${r3(bevel)}`, () => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: h - bevel * 2,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 32,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, bevel, 0);
    return geo;
  });
}

/** Röhre entlang Punkten (Lampenbögen, Neonschrift, Handläufe). */
export function tube(key: string, pts: V3[], r: number, seg = 48, closed = false) {
  return G.custom(`tube${key},${r3(r)},${segK}`, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, "catmullrom", 0.2);
    return new THREE.TubeGeometry(curve, sg(seg), r, sg(12) - 2, closed);
  });
}

// ---------------------------------------------------------------------------
// Materialien
// ---------------------------------------------------------------------------

export interface MatOpts {
  map?: THREE.Texture | null;
  side?: THREE.Side;
  emissive?: string;
  ei?: number;
  transparent?: boolean;
  opacity?: number;
  /** eigene Instanz (für anpassbare Materialien) */
  unique?: boolean;
  /** Farbe > 1 für leuchtende Flächen (MeshBasic) */
  hdr?: number;
  /** Oberflächenart (sonst aus der Farbe erraten, siehe surfaces.ts) */
  surf?: Surf;
}

export class MatBank {
  private cache = new Map<string, THREE.Material>();
  private all = new Set<THREE.Material>();

  /**
   * Beleuchtetes Material. Nach außen wie das frühere Lambert-Material benutzbar (Farbe, Bild,
   * Leuchten), gerechnet wird physikalisch mit Oberflächenart, Feinstruktur und Raumspiegelung.
   */
  lambert(hex: string, o: MatOpts = {}): THREE.MeshLambertMaterial {
    const kind = surfOf(hex, o);
    const key = `L${hex}|${kind}|${o.map?.uuid ?? ""}|${o.side ?? 0}|${o.emissive ?? ""}|${o.ei ?? 0}|${o.opacity ?? 1}|${o.transparent ?? false}`;
    if (!o.unique) {
      const hit = this.cache.get(key);
      if (hit) return hit as THREE.MeshLambertMaterial;
    }
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      map: o.map ?? null,
      side: o.side ?? THREE.FrontSide,
      emissive: o.emissive ? new THREE.Color(o.emissive) : new THREE.Color(0, 0, 0),
      emissiveIntensity: o.ei ?? 1,
      transparent: o.transparent ?? false,
      // echtes Glas trübt kaum; man sieht es an den Spiegelungen
      opacity: (o.opacity ?? 1) * (kind === "glass" && o.transparent ? 0.42 : 1),
    });
    // Messing und Gold: gemalter Ton war kräftiger als echtes Metall
    if (kind === "gold") m.color.lerp(new THREE.Color("#dcc39a"), 0.45);
    dress(m, kind);
    if (!o.unique) this.cache.set(key, m);
    this.add(m);
    return m as unknown as THREE.MeshLambertMaterial;
  }

  /** Dasselbe Material mit anderer Oberfläche; teilt sich die Farbe (bleibt so anpassbar) */
  variant(src: THREE.Material, kind: Surf): THREE.Material {
    const s = src as THREE.MeshStandardMaterial;
    if (!s.isMeshStandardMaterial || s.userData.surf === kind || s.map) return src;
    const key = `V${s.uuid}|${kind}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const m = new THREE.MeshStandardMaterial({ side: s.side, transparent: s.transparent, opacity: s.opacity, emissiveIntensity: s.emissiveIntensity });
    m.color = s.color;
    m.emissive = s.emissive;
    dress(m, kind);
    this.cache.set(key, m);
    this.add(m);
    return m;
  }

  /** Würfelbild des Raums für alle Spiegelungen */
  private env: THREE.Texture | null = null;
  setEnv(t: THREE.Texture | null) {
    this.env = t;
    this.all.forEach((m) => {
      const s = m as THREE.MeshStandardMaterial;
      if (s.isMeshStandardMaterial) {
        if (!s.envMap !== !t) s.needsUpdate = true;
        s.envMap = t;
      }
    });
  }

  private add(m: THREE.Material) {
    if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) (m as THREE.MeshStandardMaterial).envMap = this.env;
    this.all.add(m);
  }

  /** Unbeleuchtet: Leuchtflächen, Bildschirme, Fensterglas. */
  basic(hex: string, o: MatOpts = {}): THREE.MeshBasicMaterial {
    const key = `B${hex}|${o.map?.uuid ?? ""}|${o.side ?? 0}|${o.hdr ?? 1}|${o.opacity ?? 1}|${o.transparent ?? false}`;
    if (!o.unique) {
      const hit = this.cache.get(key);
      if (hit) return hit as THREE.MeshBasicMaterial;
    }
    const c = new THREE.Color(hex).multiplyScalar(o.hdr ?? 1);
    const m = new THREE.MeshBasicMaterial({
      color: c,
      map: o.map ?? null,
      side: o.side ?? THREE.FrontSide,
      transparent: o.transparent ?? false,
      opacity: o.opacity ?? 1,
    });
    if (!o.unique) this.cache.set(key, m);
    this.all.add(m);
    return m;
  }

  track<T extends THREE.Material>(m: T): T {
    this.add(m);
    return m;
  }

  dispose() {
    this.all.forEach((m) => {
      const anyM = m as THREE.Material & { map?: THREE.Texture | null };
      if (!m.userData.shared) anyM.map?.dispose();
      m.dispose();
    });
    this.all.clear();
    this.cache.clear();
  }
}

let bank = new MatBank();
export function setBank(b: MatBank) {
  bank = b;
}
/** Bank des gerade gebauten Raums (Schlüssel für je Raum geteilte Materialien) */
export const bankRef = () => bank;
export const mat = (hex: string, o?: MatOpts) => bank.lambert(hex, o);
export const glow = (hex: string, o?: MatOpts) => bank.basic(hex, o);
/** Material mit bestimmter Oberfläche (Stoff, Leder, Messing …), Farbe bleibt gekoppelt */
export const as = (m: THREE.Material, kind: Surf) => bank.variant(m, kind);
export const trackMat = <T extends THREE.Material>(m: T) => bank.track(m);

// ---------------------------------------------------------------------------
// Meshes
// ---------------------------------------------------------------------------

export interface MeshOpts {
  soft?: boolean;
  noShadow?: boolean;
  scale?: V3;
  noPick?: boolean;
}

export function M(geo: THREE.BufferGeometry, m: THREE.Material, pos: V3 = [0, 0, 0], rot?: V3, parent?: THREE.Object3D, o: MeshOpts = {}) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(pos[0], pos[1], pos[2]);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  if (o.scale) mesh.scale.set(o.scale[0], o.scale[1], o.scale[2]);
  mesh.castShadow = !o.noShadow && !o.soft && !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial;
  mesh.receiveShadow = !o.soft;
  if (o.soft) mesh.layers.set(LAYER_SOFT);
  if (o.noPick) mesh.userData.noPick = true;
  parent?.add(mesh);
  return mesh;
}

/** Quader, Unterkante bei y. */
export function B(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, ry = 0) {
  return M(G.edge(w, h, d), m, [x, y + h / 2, z], ry ? [0, ry, 0] : undefined, p);
}

/** Abgerundeter Quader, Unterkante bei y. */
export function RB(p: THREE.Object3D, w: number, h: number, d: number, r: number, m: THREE.Material, x = 0, y = 0, z = 0, rot?: V3) {
  return M(G.rbox(w, h, d, r), m, [x, y + h / 2, z], rot, p);
}

/** Zylinder, Unterkante bei y. */
export function C(p: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 28) {
  return M(G.cyl(rt, rb, h, seg), m, [x, y + h / 2, z], undefined, p);
}

export function group(parent?: THREE.Object3D, pos: V3 = [0, 0, 0], ry = 0) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.y = ry;
  parent?.add(g);
  return g;
}

export function item(g: THREE.Object3D, meta: ItemMeta) {
  g.userData.item = { ...(g.userData.item ?? {}), ...meta };
  return g;
}

/** Stab zwischen zwei Punkten (Stativbeine, Streben, Seile). */
export function rod(p: THREE.Object3D, a: V3, b: V3, r: number, m: THREE.Material, seg = 10) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const mesh = M(G.cyl(r, r, len, seg), m, [0, 0, 0], undefined, p);
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return mesh;
}

// ---------------------------------------------------------------------------
// Zusammenfassen
// ---------------------------------------------------------------------------

const KEEP_ATTRS = ["position", "normal", "uv"];

function normalized(src: THREE.BufferGeometry, matrix: THREE.Matrix4) {
  const geo = src.index ? src.toNonIndexed() : src.clone();
  for (const name of Object.keys(geo.attributes)) if (!KEEP_ATTRS.includes(name)) geo.deleteAttribute(name);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  geo.morphAttributes = {};
  geo.clearGroups();
  grain(geo, matrix);
  geo.applyMatrix4(matrix);
  return geo;
}

let grainSeed = 1;
const gv = new THREE.Vector3();
/** Maserung entlang der längsten Kante des Bauteils (Attribut aG: Richtung + Zufallsversatz) */
function grain(geo: THREE.BufferGeometry, matrix: THREE.Matrix4) {
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  const e = matrix.elements;
  const dx = (b.max.x - b.min.x) * Math.hypot(e[0], e[1], e[2]);
  const dy = (b.max.y - b.min.y) * Math.hypot(e[4], e[5], e[6]);
  const dz = (b.max.z - b.min.z) * Math.hypot(e[8], e[9], e[10]);
  if (dx >= dy && dx >= dz) gv.set(e[0], e[1], e[2]);
  else if (dy >= dz) gv.set(e[4], e[5], e[6]);
  else gv.set(e[8], e[9], e[10]);
  gv.normalize();
  grainSeed = (grainSeed * 16807) % 2147483647;
  const w = Math.round((grainSeed / 2147483647) * 254 - 127);
  const n = geo.attributes.position.count;
  const arr = new Int8Array(n * 4);
  const [x, y, z] = [Math.round(gv.x * 127), Math.round(gv.y * 127), Math.round(gv.z * 127)];
  for (let i = 0; i < n; i++) {
    arr[i * 4] = x;
    arr[i * 4 + 1] = y;
    arr[i * 4 + 2] = z;
    arr[i * 4 + 3] = w;
  }
  geo.setAttribute("aG", new THREE.BufferAttribute(arr, 4, true));
}

/**
 * Fasst alle Meshes unter `g` zu einem Mesh pro (Material, Ebene, Schattenwurf) zusammen.
 * Instanced Meshes, Lichter und Meshes mit `userData.keep` bleiben eigenständig.
 */
export function bake<T extends THREE.Object3D>(g: T): T {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const buckets = new Map<string, { m: THREE.Material; layer: number; cast: boolean; soft: boolean; noPick: boolean; geos: THREE.BufferGeometry[] }>();
  const keep: THREE.Object3D[] = [];
  const visit = (o: THREE.Object3D) => {
    for (const c of o.children) {
      const mesh = c as THREE.Mesh;
      if (c.userData.keep || (c as THREE.InstancedMesh).isInstancedMesh || (c as THREE.Light).isLight || (c as THREE.Line).isLine) {
        keep.push(c);
        continue;
      }
      if (mesh.isMesh && !Array.isArray(mesh.material)) {
        const m = mesh.material as THREE.Material;
        const soft = mesh.layers.mask === 1 << LAYER_SOFT;
        const key = `${m.uuid}|${mesh.layers.mask}|${mesh.castShadow}|${!!c.userData.noPick}`;
        let b = buckets.get(key);
        if (!b) {
          b = { m, layer: mesh.layers.mask, cast: mesh.castShadow, soft, noPick: !!c.userData.noPick, geos: [] };
          buckets.set(key, b);
        }
        b.geos.push(normalized(mesh.geometry, new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld)));
      }
      visit(c);
    }
  };
  visit(g);
  // Kinder entfernen (Gruppen eingeschlossen), Bewahrte mit Weltlage wieder anhängen
  const keepSet = new Set(keep);
  keep.forEach((o) => g.attach(o));
  [...g.children].forEach((c) => {
    if (!keepSet.has(c)) g.remove(c);
  });
  buckets.forEach((b) => {
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((x) => x.dispose());
    if (!merged) return;
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    const mesh = new THREE.Mesh(merged, b.m);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = !b.soft;
    mesh.layers.mask = b.layer;
    if (b.noPick) mesh.userData.noPick = true;
    mesh.userData.baked = true;
    g.add(mesh);
  });
  return g;
}

/**
 * Welt-UVs für statische Architektur: Böden nach (x, z), Wände nach (Wandlänge, y).
 * So laufen Marker-Strich, Dielen und Ziegel über Bauteilgrenzen hinweg durch.
 */
export function worldUV(geo: THREE.BufferGeometry, tile = 2.4) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    if (ny >= nx && ny >= nz) uv.setXY(i, x / tile, z / tile);
    else if (nx >= nz) uv.setXY(i, z / tile, y / tile);
    else uv.setXY(i, x / tile, y / tile);
  }
  uv.needsUpdate = true;
}

/** Statische Meshes (Wände, Decke …) in Weltkoordinaten zusammenfassen und mit Welt-UVs versehen. */
export function bakeStatic(g: THREE.Object3D, tile: number) {
  bake(g);
  g.children.forEach((c) => {
    const mesh = c as THREE.Mesh;
    if (mesh.isMesh && mesh.userData.baked) worldUV(mesh.geometry, tile);
  });
  return g;
}
