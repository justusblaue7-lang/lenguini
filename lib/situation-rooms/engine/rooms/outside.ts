import * as THREE from "three";
import { B, G, M, bake, group, item, mat } from "../kit";
import { backdrop, type BackdropSpec } from "../backdrop";
import type { RoomCtx } from "../ctx";

/**
 * Draußen: fotografierter Himmel und die Aussichten der Räume (360°-Aufnahmen von Poly Haven, CC0;
 * je Tageszeit abgestimmt). Das Bild liegt auf einer Kuppel und der Bodenebene, so stimmt die
 * Perspektive auch beim Herumgehen (siehe ../backdrop.ts).
 */
const deg = Math.PI / 180;
export function skyDome(ctx: RoomCtx) {
  backdrop(ctx, { name: "sky", center: [0, 1.62, 0], az: [-Math.PI + 0.9, Math.PI * 2], el: [-90 * deg, 90 * deg], radius: 1700, sky: true });
}

/** Dunst und Sichtweite für Räume mit Fernsicht. */
export const OUTSIDE_DEF = {
  far: 1900,
  fog: { color: "#e2e8ea", near: 160, far: 1650, byMood: { abend: "#efc7a6", nacht: "#232a45" } },
};

/** A – Atrium: Berlin, Regierungsviertel an der Spree (Westfassade) */
export const BERLIN_VIEW: BackdropSpec = {
  name: "berlin",
  center: [-2.5, 1.62, 0],
  az: [80 * deg, 200 * deg],
  el: [-32 * deg, 88 * deg],
  ground: -0.1,
  groundRect: [-70, -80, -7.25, 80],
  radius: 75,
  vocab: "river",
  words: [
    { vocab: "bridge", az: 151 * deg, el: 6 * deg, w: 46 * deg, h: 14 * deg },
    { vocab: "officeBuilding", az: 185 * deg, el: 8 * deg, w: 34 * deg, h: 20 * deg },
    { vocab: "officeBuilding", az: 268 * deg, el: 14 * deg, w: 44 * deg, h: 40 * deg },
  ],
};

/** F – Ideenwerkstatt: Hamburg, Speicherstadt (Tor nach Westen) */
export const HAFEN_VIEW: BackdropSpec = {
  name: "hafen",
  center: [-1, 1.62, -0.6],
  az: [105 * deg, 150 * deg],
  el: [-32 * deg, 88 * deg],
  ground: -0.1,
  groundRect: [-60, -60, -7.35, 60],
  radius: 70,
  vocab: "canal",
  words: [
    { vocab: "warehouse", az: 144 * deg, el: 9 * deg, w: 54 * deg, h: 26 * deg },
    { vocab: "warehouse", az: 204 * deg, el: 9 * deg, w: 34 * deg, h: 26 * deg },
    { vocab: "tree", az: 222 * deg, el: 6 * deg, w: 22 * deg, h: 20 * deg },
  ],
};

/** B – Salon: Seeblick vom Steg (Ostfenster), davor die Terrasse mit Balustrade */
export function lakeTerrace(ctx: RoomCtx, x0: number) {
  skyDome(ctx);
  clearGlass(ctx);
  const stone = mat("#ddd5c6", { surf: "stone" });
  const stoneDark = mat("#c6bcaa", { surf: "stone" });
  const hedge = mat("#4a6a3a", { surf: "teddy" });
  const GY = -0.7;
  const tx1 = x0 + 4.4;
  // Terrasse mit Balustrade und Treppe
  const terrace = group();
  B(terrace, tx1 - x0, 0.6, 22, stone, (x0 + tx1) / 2, GY, 0);
  const posts = (ax: number, az: number, bx: number, bz: number, skip?: [number, number]) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.floor(len / 0.32);
    const yaw = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      if (skip && z > skip[0] && z < skip[1]) continue;
      M(G.lathe("baluster", [[0.0, 0], [0.07, 0], [0.07, 0.06], [0.045, 0.1], [0.085, 0.36], [0.04, 0.6], [0.06, 0.66], [0.06, 0.72], [0.0, 0.72]], 12), stone, [x, -0.1, z], undefined, terrace);
    }
    const segs: [number, number][] = skip ? [[az, skip[0]], [skip[1], bz]] : [[az, bz]];
    for (const [s0, s1] of segs) {
      if (Math.abs(bx - ax) < 0.01) {
        B(terrace, 0.3, 0.1, Math.abs(s1 - s0), stoneDark, ax, 0.62, (s0 + s1) / 2);
        B(terrace, 0.34, 0.12, Math.abs(s1 - s0), stone, ax, -0.12, (s0 + s1) / 2);
      } else {
        B(terrace, len, 0.1, 0.3, stoneDark, (ax + bx) / 2, 0.62, az, yaw - Math.PI / 2);
      }
    }
  };
  posts(tx1 - 0.2, -10.8, tx1 - 0.2, 10.8);
  posts(x0 + 0.4, -10.8, tx1 - 0.2, -10.8);
  posts(x0 + 0.4, 10.8, tx1 - 0.2, 10.8);
  for (const z of [-10.8, -5.4, 0, 5.4, 10.8]) {
    B(terrace, 0.42, 0.86, 0.42, stone, tx1 - 0.2, -0.12, z);
    M(G.lathe("urn", [[0, 0], [0.14, 0], [0.1, 0.08], [0.2, 0.3], [0.22, 0.42], [0, 0.42]], 16), stoneDark, [tx1 - 0.2, 0.74, z], undefined, terrace);
    M(G.sph(0.26, 12, 8), hedge, [tx1 - 0.2, 1.28, z], undefined, terrace, { scale: [1, 0.8, 1] });
  }
  bake(terrace);
  ctx.root.add(item(terrace, { vocab: "railing", block: false, noBlob: true }));
  backdrop(ctx, {
    name: "lake",
    center: [0, 1.62, 0],
    az: [-100 * deg, 200 * deg],
    el: [-32 * deg, 88 * deg],
    ground: GY - 0.4,
    groundRect: [x0, -90, 80, 90],
    radius: 110,
    vocab: "lake",
    words: [{ vocab: "pier", az: -52 * deg, el: -4 * deg, w: 34 * deg, h: 16 * deg }],
  });
}

/** Scheiben fast unsichtbar: die Aussicht zählt */
export function clearGlass(ctx: RoomCtx) {
  const glass = ctx.glass as THREE.MeshBasicMaterial;
  glass.transparent = true;
  glass.opacity = 0.03;
  glass.depthWrite = false;
}
