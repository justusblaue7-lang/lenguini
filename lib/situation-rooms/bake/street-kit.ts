import * as THREE from "three";
import { bakeStatic, group, rod, trackMat, type V3 } from "../engine/kit";
import { canvasTex, rng, HAND, SERIF, SANS } from "../engine/textures";

/**
 * Baukasten für die gebackenen Außenszenen (Hof, Straße): Fassaden mit echten Fensterrahmen,
 * Gesimsen, Schildern, Toren; Backstein- und Putztexturen in hoher Auflösung. Nur offline.
 */

export interface FacadeFrame {
  /** linke untere Ecke (vom Hof aus gesehen) */
  origin: V3;
  /** Richtung „nach rechts“ entlang der Fassade */
  u: V3;
  /** Normale (zum Betrachter) */
  n: V3;
}

/** Platzieren in Fassadenkoordinaten: u nach rechts, v nach oben, d nach vorn (zum Hof). */
export class Facade {
  readonly g = new THREE.Group();
  private ry: number;
  constructor(readonly f: FacadeFrame) {
    this.ry = Math.atan2(-f.u[2], f.u[0]);
  }
  pos(u: number, v: number, d: number): V3 {
    const { origin: o, u: U, n: N } = this.f;
    return [o[0] + U[0] * u + N[0] * d, o[1] + v, o[2] + U[2] * u + N[2] * d];
  }
  /** Quader: (u, v) linke untere Ecke, Breite w, Höhe h, Tiefe t ab d nach vorn. */
  box(m: THREE.Material, u: number, v: number, w: number, h: number, d: number, t: number) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), m);
    mesh.position.set(...this.pos(u + w / 2, v + h / 2, d + t / 2));
    mesh.rotation.y = this.ry;
    keepOwnUV(mesh);
    this.g.add(mesh);
    return mesh;
  }
  /**
   * Gebäudekörper hinter der Fassade (u0..u1, Höhe h, Tiefe depth) mit Öffnungen
   * [u0, u1, v0, v1, Tiefe der Nische]; jede Nische bekommt Rückwand, Laibungen und Decke.
   */
  body(m: THREE.Material, u0: number, u1: number, h: number, depth: number, holes: [number, number, number, number, number][] = [], inner?: THREE.Material) {
    const hs = [...holes].sort((a, b) => a[0] - b[0]);
    let u = u0;
    for (const [a, b, v0, v1, rd] of hs) {
      if (a > u) this.box(m, u, 0, a - u, h, -depth, depth);
      if (v0 > 0) this.box(m, a, 0, b - a, v0, -depth, depth);
      if (v1 < h) this.box(m, a, v1, b - a, h - v1, -depth, depth);
      const im = inner ?? m;
      if (rd < depth) this.box(im, a, v0, b - a, v1 - v0, -depth, depth - rd);
      u = b;
    }
    if (u < u1) this.box(m, u, 0, u1 - u, h, -depth, depth);
  }

  /** Fläche (Schild, Wandbild) parallel zur Fassade bei Abstand d. */
  plane(m: THREE.Material, u: number, v: number, w: number, h: number, d: number) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    mesh.position.set(...this.pos(u + w / 2, v + h / 2, d));
    mesh.rotation.y = this.ry;
    keepOwnUV(mesh);
    this.g.add(mesh);
    return mesh;
  }
  cyl(m: THREE.Material, u: number, v: number, d: number, r: number, h: number, seg = 16) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
    mesh.position.set(...this.pos(u, v + h / 2, d));
    this.g.add(mesh);
    return mesh;
  }
  rod(m: THREE.Material, a: [number, number, number], b: [number, number, number], r: number) {
    rod(this.g, this.pos(...a), this.pos(...b), r, m, 6);
  }
  /** Stahlfenster mit Sprossen; Glas leicht zurückgesetzt. */
  steelWindow(o: { frame: THREE.Material; glass: THREE.Material; sill?: THREE.Material; lintel?: THREE.Material }, u: number, v: number, w: number, h: number, cols: number, rows: number) {
    const bar = 0.06;
    this.box(o.glass, u, v, w, h, 0.005, 0.01);
    this.box(o.frame, u - 0.03, v - 0.03, w + 0.06, bar, 0.0, 0.09);
    this.box(o.frame, u - 0.03, v + h - bar + 0.03, w + 0.06, bar, 0.0, 0.09);
    this.box(o.frame, u - 0.03, v, bar, h, 0.0, 0.09);
    this.box(o.frame, u + w - bar + 0.03, v, bar, h, 0.0, 0.09);
    for (let i = 1; i < cols; i++) this.box(o.frame, u + (w * i) / cols - 0.015, v, 0.03, h, 0.01, 0.05);
    for (let j = 1; j < rows; j++) this.box(o.frame, u, v + (h * j) / rows - 0.015, w, 0.03, 0.01, 0.05);
    if (o.sill) this.box(o.sill, u - 0.12, v - 0.1, w + 0.24, 0.08, 0.0, 0.16);
    if (o.lintel) this.box(o.lintel, u - 0.16, v + h + 0.02, w + 0.32, 0.26, 0.0, 0.05);
  }
}

/** Bilder (Schilder, Wandbilder) behalten ihre eigenen UVs – nicht mit Welt-UVs zusammenfassen. */
function keepOwnUV(mesh: THREE.Mesh) {
  const map = (mesh.material as THREE.MeshLambertMaterial).map;
  if (map && map.wrapS !== THREE.RepeatWrapping) mesh.userData.keep = true;
}

/** Alles unter `g` zu Netzen pro Material zusammenfassen, Welt-UVs (für Kacheltexturen). */
export function settle(g: THREE.Object3D, tile = 3.6) {
  return bakeStatic(g, tile);
}

export function brickTex(o: { base: string; mortar: string; vary?: number; seed?: number; px?: number; tile?: number; painted?: boolean }) {
  const px = o.px ?? 2048;
  const tile = o.tile ?? 3.6;
  return canvasTex(
    px,
    px,
    (g, w, h) => {
      const r = rng(o.seed ?? 3);
      const k = w / tile;
      const bh = 0.065 * k;
      const bw = 0.24 * k;
      const jt = 0.012 * k;
      g.fillStyle = o.mortar;
      g.fillRect(0, 0, w, h);
      const c = new THREE.Color(o.base);
      const rows = Math.round(h / (bh + jt));
      const rh = h / rows;
      for (let j = 0; j < rows; j++) {
        const off = j % 2 ? bw / 2 : 0;
        const cols = Math.round(w / (bw + jt));
        const cw = w / cols;
        for (let i = -1; i < cols + 1; i++) {
          const v = (r() - 0.5) * (o.vary ?? 0.14);
          const cc = c.clone().offsetHSL((r() - 0.5) * 0.015, (r() - 0.5) * 0.05, v);
          g.fillStyle = `#${cc.getHexString()}`;
          g.fillRect(i * cw + off + jt / 2, j * rh + jt / 2, cw - jt, rh - jt);
          if (r() < 0.25) {
            g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`;
            g.fillRect(i * cw + off + jt / 2, j * rh + jt / 2 + (rh - jt) * 0.6, cw - jt, (rh - jt) * 0.4);
          }
        }
      }
      // Patina: Regenspuren, Ruß
      for (let i = 0; i < 60; i++) {
        const x = r() * w;
        const gr = g.createLinearGradient(x, 0, x, h);
        gr.addColorStop(0, `rgba(30,25,20,${0.0})`);
        gr.addColorStop(0.5, `rgba(30,25,20,${0.04 + r() * 0.05})`);
        gr.addColorStop(1, `rgba(30,25,20,0)`);
        g.fillStyle = gr;
        g.fillRect(x, 0, 6 + r() * 30, h);
      }
      if (o.painted) {
        g.fillStyle = "rgba(245,240,232,0.55)";
        g.fillRect(0, 0, w, h);
      }
    },
    { aniso: 16 },
  );
}

export function plasterTex(o: { base: string; seed?: number; px?: number }) {
  return canvasTex(
    o.px ?? 1024,
    o.px ?? 1024,
    (g, w, h) => {
      const r = rng(o.seed ?? 5);
      g.fillStyle = o.base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${r() * 0.05})`;
        g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
      }
      for (let i = 0; i < 30; i++) {
        const x = r() * w;
        g.fillStyle = `rgba(40,30,20,${0.02 + r() * 0.04})`;
        g.fillRect(x, r() * h * 0.3, 3 + r() * 16, h);
      }
    },
    { aniso: 16 },
  );
}

/** Schild mit Schrift (Laden, Werkstatt). */
export function signTex(text: string, o: { bg: string; fg: string; font?: "serif" | "sans" | "hand"; sub?: string; w?: number; h?: number; frame?: string }) {
  const W = o.w ?? 2048;
  const H = o.h ?? 400;
  return canvasTex(
    W,
    H,
    (g, w, h) => {
      g.fillStyle = o.bg;
      g.fillRect(0, 0, w, h);
      if (o.frame) {
        g.strokeStyle = o.frame;
        g.lineWidth = h * 0.05;
        g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
      }
      const fam = o.font === "serif" ? SERIF : o.font === "hand" ? HAND : SANS;
      let size = h * (o.sub ? 0.5 : 0.62);
      g.font = `700 ${size}px ${fam}`;
      while (g.measureText(text).width > w * 0.9 && size > 10) {
        size *= 0.92;
        g.font = `700 ${size}px ${fam}`;
      }
      g.fillStyle = o.fg;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, w / 2, o.sub ? h * 0.42 : h * 0.54);
      if (o.sub) {
        g.font = `600 ${h * 0.2}px ${fam}`;
        g.fillText(o.sub, w / 2, h * 0.8);
      }
    },
    { wrap: false, aniso: 16 },
  );
}

/** Pflaster (Kopfstein) für eine Fläche x0..x1 × z0..z1 mit Rinne, Gullys, Kreide, Ölflecken. */
export function cobbleTex(ex: [number, number, number, number], o: { pxPerM: number; seed?: number; extra?: (g: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, k: number) => void }) {
  const [x0, z0, x1, z1] = ex;
  const W = Math.round((x1 - x0) * o.pxPerM);
  const H = Math.round((z1 - z0) * o.pxPerM);
  return canvasTex(
    W,
    H,
    (g, w, h) => {
      const r = rng(o.seed ?? 11);
      const k = w / (x1 - x0);
      const X = (x: number) => (x - x0) * k;
      const Z = (z: number) => (z - z0) * k;
      g.fillStyle = "#6f6a63";
      g.fillRect(0, 0, w, h);
      // Segmentbögen-Pflaster: Reihen kleiner Steine
      const s = 0.11 * k;
      for (let y = 0; y < h + s; y += s * 0.98) {
        const row = Math.round(y / s);
        for (let x = (row % 2) * s * 0.5 - s; x < w + s; x += s * (0.9 + r() * 0.25)) {
          const v = 105 + r() * 55;
          const warm = r() * 14;
          g.fillStyle = `rgb(${v + warm},${v + warm * 0.6},${v - 4})`;
          const ww = s * (0.78 + r() * 0.16);
          const hh = s * (0.78 + r() * 0.14);
          g.beginPath();
          g.ellipse(x + ww / 2, y + hh / 2, ww / 2, hh / 2, r() * 0.4, 0, Math.PI * 2);
          g.fill();
          if (r() < 0.5) {
            g.fillStyle = "rgba(255,255,255,0.08)";
            g.beginPath();
            g.ellipse(x + ww * 0.4, y + hh * 0.38, ww * 0.25, hh * 0.18, 0, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
      // Moos in den Fugen, Abnutzung
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = r() < 0.6 ? `rgba(70,90,50,${0.12 + r() * 0.15})` : `rgba(20,18,15,${0.05 + r() * 0.08})`;
        g.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 5);
      }
      o.extra?.(g, X, Z, k);
    },
    { wrap: false, aniso: 16 },
  );
}

/** Material aus einer Kacheltextur (Welt-UV über `settle`). */
export function tiled(t: THREE.Texture, color = "#ffffff") {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return trackMat(new THREE.MeshLambertMaterial({ color, map: t }));
}

export function flat(color: string) {
  return trackMat(new THREE.MeshLambertMaterial({ color }));
}

/** Fensterglas: tagsüber dunkel spiegelnd, nachts zum Teil erleuchtet. */
export function windowGlass(color: string, lit: string) {
  return trackMat(new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(lit), emissiveIntensity: 0 }));
}

export function newGroup() {
  return group();
}
