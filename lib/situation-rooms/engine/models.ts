import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { LAYER_SOFT, bankRef, trackMat } from "./kit";
import { dress, setScan, type Surf } from "./surfaces";
import { quality } from "./quality";

/**
 * Gescannte und modellierte Möbel und Dinge (CC0, Poly Haven) als kompakte Dateien unter
 * /situation-rooms/models: ein JSON-Kopf, mit meshopt gepackte Netze und je Material zwei bis drei
 * Bilder – Farbe, Normale + Rauheit und, wo nötig, ein Graubild (Metall, Maske oder einfärbbarer
 * Teil; nicht im Alpha der Farbe, weil Safari Alpha beim Dekodieren in die Farbe einrechnet). Geladen wird vor dem
 * Bau des Raums; die Baupläne holen sich die Teile dann sofort mit `model(…)`.
 */
interface FileMesh {
  p: number;
  m: number;
  vc: number;
  ic: number;
  v: [number, number];
  i: [number, number];
  b: number[];
  u: number[];
}
interface FileMat {
  name: string;
  /** Bedeutung des Graubilds */
  a: "metal" | "mask" | "tint" | "none";
  /** Glas */
  g: 0 | 1;
  col: number[];
  r: number;
  me: number;
  c: [number, number] | null;
  n: [number, number] | null;
  x: [number, number] | null;
}
interface FileHead {
  parts: { n: string; s: [number, number, number] }[];
  box?: number[];
  meshes: FileMesh[];
  mats: FileMat[];
}

interface Asset {
  head: FileHead;
  meshes: { part: number; mat: number; geo: THREE.BufferGeometry }[];
  tex: { c: THREE.Texture | null; n: THREE.Texture | null; x: THREE.Texture | null }[];
}

const assets = new Map<string, Promise<Asset | null>>();
const ready = new Map<string, Asset>();
const DIR = "/situation-rooms/models/";
/** hochzählen, wenn sich Modelldateien ändern (Browser-Zwischenspeicher) */
const VERSION = 2;

async function bitmap(buf: Uint8Array, type: string) {
  const blob = new Blob([buf as BlobPart], { type });
  try {
    return await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  } catch {
    const img = new Image();
    const u = URL.createObjectURL(blob);
    img.src = u;
    await img.decode();
    URL.revokeObjectURL(u);
    return img;
  }
}

async function texture(buf: Uint8Array, type: string, srgb: boolean) {
  const t = new THREE.Texture((await bitmap(buf, type)) as HTMLImageElement);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.flipY = false;
  t.premultiplyAlpha = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = quality().tier === "phone" ? 2 : 8;
  t.needsUpdate = true;
  return t;
}

async function load(name: string): Promise<Asset | null> {
  const res = await fetch(`${DIR}${name}.${quality().tier === "phone" ? "lo" : "hi"}.bin?v=${VERSION}`);
  if (!res.ok) throw new Error(name);
  const buf = await res.arrayBuffer();
  await MeshoptDecoder.ready;
  const len = new DataView(buf).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len))) as FileHead;
  const at = ([o, n]: [number, number]) => new Uint8Array(buf, 8 + len + o, n);
  const meshes = head.meshes.map((m) => {
    const raw = new Uint8Array(m.vc * 16);
    MeshoptDecoder.decodeVertexBuffer(raw, m.vc, 16, at(m.v));
    const idx = new Uint8Array(m.ic * 4);
    MeshoptDecoder.decodeIndexBuffer(idx, m.ic, 4, at(m.i));
    const u16 = new Uint16Array(raw.buffer);
    const i8 = new Int8Array(raw.buffer);
    const pos = new Float32Array(m.vc * 3);
    const nor = new Int8Array(m.vc * 4);
    const uv = new Float32Array(m.vc * 2);
    for (let k = 0; k < m.vc; k++) {
      for (let a = 0; a < 3; a++) {
        pos[k * 3 + a] = m.b[a] + (u16[k * 8 + a] / 65535) * (m.b[a + 3] - m.b[a]);
        nor[k * 4 + a] = i8[k * 16 + 8 + a];
      }
      for (let a = 0; a < 2; a++) uv[k * 2 + a] = m.u[a] + (u16[k * 8 + 6 + a] / 65535) * (m.u[a + 2] - m.u[a]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const i32 = new Uint32Array(idx.buffer);
    geo.setIndex(new THREE.BufferAttribute(m.vc < 65536 ? Uint16Array.from(i32) : i32, 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return { part: m.p, mat: m.m, geo };
  });
  const tex = await Promise.all(
    head.mats.map(async (m) => ({
      c: m.c ? await texture(at(m.c), "image/webp", true).catch(() => null) : null,
      n: m.n ? await texture(at(m.n), "image/avif", false).catch(() => null) : null,
      x: m.x ? await texture(at(m.x), "image/webp", false).catch(() => null) : null,
    })),
  );
  const a = { head, meshes, tex };
  ready.set(name, a);
  return a;
}

/** Modelle laden (parallel, jedes nur einmal je Sitzung); fehlende bleiben einfach weg. */
export function loadModels(names: readonly string[]) {
  return Promise.all(
    names.map((n) => {
      let p = assets.get(n);
      if (!p) {
        p = load(n).catch(() => {
          assets.delete(n);
          return null;
        });
        assets.set(n, p);
      }
      return p;
    }),
  );
}

/** Nicht mehr gebrauchte Modelle ganz freigeben (Grafik- und Arbeitsspeicher); beim nächsten Besuch kommen sie aus dem Browser-Zwischenspeicher */
export function releaseModels(keep: readonly string[]) {
  const k = new Set(keep);
  ready.forEach((a, n) => {
    if (k.has(n)) return;
    ready.delete(n);
    assets.delete(n);
    a.meshes.forEach((m) => m.geo.dispose());
    a.tex.forEach((t) =>
      [t.c, t.n, t.x].forEach((x) => {
        if (!x) return;
        x.dispose();
        (x.image as Partial<ImageBitmap> | null)?.close?.();
      }),
    );
  });
}

export interface ModelOpts {
  /** nur diese Teile eines Sets (Nummern) */
  part?: number | number[];
  /** Material, dessen Farbe der einfärbbare Teil übernimmt (bleibt gekoppelt) */
  tint?: THREE.Material;
  /** ganze Farbe abtönen */
  color?: string;
  scale?: number | [number, number, number];
  /** Drehung des Modells in sich (um y) */
  ry?: number;
  /** Höhe, Versatz */
  y?: number;
  x?: number;
  z?: number;
  /** Lage (Drehung um x, y, z) – z. B. Werkzeug flach hinlegen */
  rot?: [number, number, number];
  /** hängt: Oberkante bei y = 0 */
  hang?: boolean;
  /** auf y = 0 stellen und in x, z mittig setzen (Standard: ja) */
  center?: boolean;
  /** spiegelnde Oberfläche (Tischplatte): Spiegelungen im Bildraum */
  ssr?: boolean;
  /** Rauheit anheben/senken */
  rough?: number;
  noShadow?: boolean;
  /** Ersatzmaterial je Materialname (z. B. Leuchtmittel, Bildfläche) */
  swap?: Record<string, THREE.Material>;
  /** Materialien weglassen */
  hide?: string[];
}

function material(m: FileMat, t: Asset["tex"][number], o: ModelOpts) {
  if (m.g) {
    const g = new THREE.MeshStandardMaterial({ color: "#f4f6f5", transparent: true, opacity: 0.14, depthWrite: false });
    dress(g, "glass");
    return trackMat(g);
  }
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(...(t.c ? [1, 1, 1] : m.col.slice(0, 3)) as [number, number, number]),
    map: t.c,
    side: THREE.DoubleSide,
    alphaTest: m.a === "mask" && t.x ? 0.42 : 0,
  });
  dress(mat, (t.n ? "model" : m.me > 0.5 ? "steel" : "plastic") as Surf);
  if (t.n) setScan(mat, { value: t.n }, 1, o.rough ?? 1);
  else {
    mat.roughness = Math.max(0.08, m.r * (o.rough ?? 1));
    mat.metalness = m.me;
  }
  if (t.c) {
    mat.defines = { ...(mat.defines ?? {}), SR_MODEL: "" };
    if (t.x) {
      mat.userData.srScan = { ...(mat.userData.srScan ?? {}), uAux: { value: t.x } };
      mat.defines[m.a === "metal" ? "SR_METAL" : m.a === "tint" ? "SR_TINT" : "SR_MASK"] = "";
    }
  }
  if (o.color) mat.color.set(o.color);
  if (m.a === "tint" && t.x) {
    const tint = o.tint as THREE.MeshStandardMaterial | undefined;
    mat.color = tint?.color ?? new THREE.Color(o.color ?? "#d8d2c8");
  }
  if (o.ssr) mat.userData.sr.uSsrOn.value = 1;
  mat.userData.shared = true;
  return trackMat(mat);
}

const mats = new WeakMap<object, Map<string, THREE.Material>>();

/** Modell in den Raum holen. Nicht geladen: leere Gruppe (der Raum steht trotzdem). */
export function model(name: string, o: ModelOpts = {}): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const a = ready.get(name);
  if (!a) return g;
  const want = o.part === undefined ? null : new Set(Array.isArray(o.part) ? o.part : [o.part]);
  const inner = new THREE.Group();
  const key = JSON.stringify([name, o.color, o.ssr, o.rough, (o.tint as THREE.Material | undefined)?.uuid]);
  const bankKey = bankRef();
  let cache = mats.get(bankKey);
  if (!cache) mats.set(bankKey, (cache = new Map()));
  const box = new THREE.Box3();
  for (const m of a.meshes) {
    if (want && !want.has(m.part)) continue;
    const fm = a.head.mats[m.mat];
    if (o.hide?.some((h) => fm.name?.includes(h))) continue;
    const sw = o.swap && Object.keys(o.swap).find((k) => fm.name?.includes(k));
    let mt = sw ? o.swap![sw] : cache.get(`${key}|${m.mat}`);
    if (!mt) {
      mt = material(fm, a.tex[m.mat], o);
      cache.set(`${key}|${m.mat}`, mt);
    }
    const mesh = new THREE.Mesh(m.geo, mt);
    const glass = !!fm.g && !sw;
    mesh.castShadow = !glass && !o.noShadow && !(mt as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    mesh.receiveShadow = !glass;
    if (glass) mesh.layers.set(LAYER_SOFT);
    mesh.userData.keep = true;
    mesh.userData.shared = true;
    mesh.userData.model = true;
    inner.add(mesh);
    box.union(m.geo.boundingBox!);
  }
  if (box.isEmpty()) return g;
  // Lage und Größe, dann auf den Boden (oder unter die Decke) und mittig rücken
  const s = o.scale ?? 1;
  if (typeof s === "number") inner.scale.setScalar(s);
  else inner.scale.set(...s);
  if (o.rot) inner.rotation.set(...o.rot);
  inner.updateMatrix();
  box.applyMatrix4(inner.matrix);
  if (o.center !== false) inner.position.set(-(box.min.x + box.max.x) / 2, o.hang ? -box.max.y : -box.min.y, -(box.min.z + box.max.z) / 2);
  const turn = new THREE.Group();
  turn.rotation.y = o.ry ?? 0;
  turn.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  turn.add(inner);
  g.add(turn);
  return g;
}

