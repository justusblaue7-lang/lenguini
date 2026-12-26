import * as THREE from "three";
import type { RoomId } from "../rooms";
import type { LightId } from "../store";
import { WIN } from "./window-light";

/**
 * Gebackenes Raumlicht: ein Raster aus Lichtsonden (alle ~65 cm) je Raum und Lichtstimmung. Jede
 * Sonde kennt das Licht aus allen Richtungen – Fensterlicht, Sonnenflecken, Lampen, dazu mehrfach
 * zurückgeworfenes Licht samt Farbe der Wände und Möbel (Kugelflächenfunktionen, 2. Ordnung).
 * Gebacken wird offline (bake/gi-bake.ts), geladen werden je Raum rund 200 KB.
 *
 * Datei: 12 × Float32 (nx, ny, nz, min, max, Faktor, Richtungen, frei), dann je Himmelsrichtung 6 ×
 * Float32 (Richtung, Licht; siehe window-light.ts), dann Float16: je Sonde 27 Werte für alles Licht,
 * je Sonde 27 für das Licht ohne direkten Himmel, je Sonde ein Anpassungsfaktor.
 */
export const GI_VERSION = 10;
export const GI_HEAD = 12;

export class ProbeGrid extends THREE.Light {
  readonly isLightProbeGrid = true;
  texture: THREE.Data3DTexture | null = null;
  boundingBox = new THREE.Box3();
  resolution = new THREE.Vector3(1, 1, 1);
  priority = 0;
  /** mittlere Beleuchtungsstärke je Sonde (Helligkeit) */
  private lum: Float32Array = new Float32Array(1);

  constructor() {
    super(0xffffff, 1);
    this.setEmpty();
  }

  /** gebackenes Licht vorhanden? (sonst gilt überall das Himmelslicht) */
  ready = false;

  setEmpty() {
    this.ready = false;
    this.boundingBox.makeEmpty();
    this.resolution.set(1, 1, 1);
    const t = new THREE.Data3DTexture(new Uint16Array(4 * 7 * 3), 1, 1, 21);
    t.format = THREE.RGBAFormat;
    t.type = THREE.HalfFloatType;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.swap(t);
  }

  private swap(t: THREE.Data3DTexture) {
    this.texture?.dispose();
    this.texture = t;
  }

  /** Raster ohne direkten Himmel, für das Standbild mit Fensterlicht (im Alpha der Anpassungsfaktor) */
  still: THREE.Data3DTexture | null = null;

  private build(nx: number, ny: number, nz: number, sh: Uint16Array, k?: Uint16Array) {
    const depth = 7 * (nz + 2);
    const out = new Uint16Array(nx * ny * depth * 4);
    for (let t = 0; t < 7; t++)
      for (let s = 0; s < nz + 2; s++) {
        const iz = Math.min(nz - 1, Math.max(0, s - 1));
        const base = (t * (nz + 2) + s) * nx * ny;
        for (let j = 0; j < nx * ny; j++) {
          const src = (iz * nx * ny + j) * 27 + t * 4;
          const dst = (base + j) * 4;
          out[dst] = sh[src];
          out[dst + 1] = sh[src + 1];
          out[dst + 2] = sh[src + 2];
          out[dst + 3] = t === 6 ? (k ? k[iz * nx * ny + j] : 0) : sh[src + 3];
        }
      }
    const tex = new THREE.Data3DTexture(out, nx, ny, depth);
    tex.format = THREE.RGBAFormat;
    tex.type = THREE.HalfFloatType;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  /** `sh`: je Sonde 27 halbgenaue Werte (9 Koeffizienten × RGB), Reihenfolge x, y, z */
  set(nx: number, ny: number, nz: number, box: THREE.Box3, sh: Uint16Array, still?: { sh: Uint16Array; k: Uint16Array } | null) {
    const n = nx * ny * nz;
    const lum = new Float32Array(n);
    const half = THREE.DataUtils.fromHalfFloat;
    for (let i = 0; i < n; i++) lum[i] = (half(sh[i * 27]) * 0.2126 + half(sh[i * 27 + 1]) * 0.7152 + half(sh[i * 27 + 2]) * 0.0722) * 0.886227;
    this.swap(this.build(nx, ny, nz, sh));
    this.still?.dispose();
    this.still = still ? this.build(nx, ny, nz, still.sh, still.k) : null;
    WIN.uGridB.value = this.still;
    this.resolution.set(nx, ny, nz);
    this.boundingBox.copy(box);
    this.lum = lum;
    this.ready = true;
  }

  /** Beleuchtungsstärke (Mittel über alle Richtungen) an einem Punkt */
  at(p: THREE.Vector3) {
    const r = this.resolution;
    const b = this.boundingBox;
    const f = (v: number, lo: number, hi: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(((v - lo) / Math.max(1e-6, hi - lo)) * n)));
    return this.lum[f(p.x, b.min.x, b.max.x, r.x) + f(p.y, b.min.y, b.max.y, r.y) * r.x + f(p.z, b.min.z, b.max.z, r.z) * r.x * r.y] || 1;
  }

  dispose() {
    this.texture?.dispose();
    this.texture = null;
    this.still?.dispose();
    this.still = null;
    return super.dispose();
  }
}

export interface GiFile {
  nx: number;
  ny: number;
  nz: number;
  box: THREE.Box3;
  sh: Uint16Array;
  still: { sh: Uint16Array; k: Uint16Array } | null;
  dirs: Float32Array | null;
}

export const giUrl = (room: RoomId, mood: LightId) => `/situation-rooms/gi/${room}-${mood}.bin?v=${GI_VERSION}`;

const cache = new Map<string, Promise<GiFile | null>>();
export function loadGi(room: RoomId, mood: LightId): Promise<GiFile | null> {
  const url = giUrl(room, mood);
  let p = cache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(url))))
      .then((buf) => {
        const h = new Float32Array(buf, 0, GI_HEAD);
        const [nx, ny, nz] = h;
        const n = nx * ny * nz;
        const K = h[10];
        const at = (GI_HEAD + K * 6) * 4;
        if (!(nx > 0) || buf.byteLength < at + n * (K ? 110 : 54)) throw new Error(url);
        return {
          nx,
          ny,
          nz,
          box: new THREE.Box3(new THREE.Vector3(h[3], h[4], h[5]), new THREE.Vector3(h[6], h[7], h[8])),
          sh: new Uint16Array(buf, at, n * 27),
          still: K ? { sh: new Uint16Array(buf, at + n * 54, n * 27), k: new Uint16Array(buf, at + n * 108, n) } : null,
          dirs: K ? new Float32Array(buf, GI_HEAD * 4, K * 6) : null,
        };
      })
      .catch(() => {
        cache.delete(url);
        return null;
      });
    cache.set(url, p);
  }
  return p;
}
