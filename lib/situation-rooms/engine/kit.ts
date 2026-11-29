import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { VocabKey } from "../vocab";

/**
 * Baukasten: Geometrie-Cache, Material-Bank, Mesh-Helfer und `bake` (fasst ein Möbelstück zu
 * einem Mesh pro Material zusammen – wenige Draw Calls, ein Objekt zum Anfassen).
 *
 * Ebenen: 0 = feste Körper (Farbe + Tuschelinien), 1 = weich (Glas, Licht, Schatten – nur Farbe),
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
const sg = (n: number) => (n >= 12 ? Math.round(n * segK) : n);

export const G = {
  box: (w: number, h: number, d: number) => cached(`b${r3(w)},${r3(h)},${r3(d)}`, () => new THREE.BoxGeometry(w, h, d)),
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
}

export class MatBank {
  private cache = new Map<string, THREE.Material>();
  private all = new Set<THREE.Material>();

  lambert(hex: string, o: MatOpts = {}): THREE.MeshLambertMaterial {
    const key = `L${hex}|${o.map?.uuid ?? ""}|${o.side ?? 0}|${o.emissive ?? ""}|${o.ei ?? 0}|${o.opacity ?? 1}|${o.transparent ?? false}`;
    if (!o.unique) {
      const hit = this.cache.get(key);
      if (hit) return hit as THREE.MeshLambertMaterial;
    }
    const m = new THREE.MeshLambertMaterial({
      color: new THREE.Color(hex),
      map: o.map ?? null,
      side: o.side ?? THREE.FrontSide,
      emissive: o.emissive ? new THREE.Color(o.emissive) : new THREE.Color(0, 0, 0),
      emissiveIntensity: o.ei ?? 1,
      transparent: o.transparent ?? false,
      opacity: o.opacity ?? 1,
    });
    if (!o.unique) this.cache.set(key, m);
    this.all.add(m);
    return m;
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
    this.all.add(m);
    return m;
  }

  dispose() {
    this.all.forEach((m) => {
      const anyM = m as THREE.Material & { map?: THREE.Texture | null };
      anyM.map?.dispose();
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
export const mat = (hex: string, o?: MatOpts) => bank.lambert(hex, o);
export const glow = (hex: string, o?: MatOpts) => bank.basic(hex, o);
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
  mesh.castShadow = !o.noShadow && !o.soft;
  mesh.receiveShadow = !o.soft;
  if (o.soft) mesh.layers.set(LAYER_SOFT);
  if (o.noPick) mesh.userData.noPick = true;
  parent?.add(mesh);
  return mesh;
}

/** Quader, Unterkante bei y. */
export function B(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, ry = 0) {
  return M(G.box(w, h, d), m, [x, y + h / 2, z], ry ? [0, ry, 0] : undefined, p);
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
  geo.applyMatrix4(matrix);
  return geo;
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
