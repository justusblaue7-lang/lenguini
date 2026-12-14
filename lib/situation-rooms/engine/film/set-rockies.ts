import * as THREE from "three";
import { B, G, M, RB, glow, group, mat, rod, tube, type V3 } from "../kit";
import { model } from "../models";
import { canvasTex, rng, SANS } from "../textures";
import type { SetBuild, SetKit } from "./sets";
import { aspen, fir, forestTex, molding, painted, rock, type Mat } from "./parts";

/**
 * Rocky Mountains: Zeltlager am Ufer des Maroon Lake (Colorado) im Herbst, gebaut im Studio. Der
 * See im Becken geht in den See auf dem Prospekt über (Maroon Bells, goldene Espen). Links dunkle
 * Tannen, rechts Espen mit weißer Rinde, am Ufer Granitblöcke. Ein Firstzelt aus Segeltuch mit
 * Schlafsack, das Lagerfeuer im Steinring mit Kaffeekanne auf dem Rost, ein Hackklotz mit Axt und
 * Brennholz, ein rotes Kanu an der Leine, Rucksack, Laterne und ein Wegweiser des Forest Service.
 */

interface RM {
  granite: Mat;
  lichen: Mat;
  wood: Mat;
  bark: Mat;
  light: Mat;
  canvas: Mat;
  rope: Mat;
  iron: Mat;
  char: Mat;
}

const TZ = -5.4;

// ---------------------------------------------------------------------------
// Bilder
// ---------------------------------------------------------------------------

/** Espenrinde: weiß-grünlich, schwarze „Augen“ quer, Fuß dunkel und rau (u = Länge, v = Umfang) */
function aspenBark(seed: number) {
  return canvasTex(1024, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#e4e2d6";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = r() < 0.5 ? "rgba(170,180,150,0.18)" : "rgba(255,255,255,0.25)";
      g.fillRect(r() * w, r() * h, 2 + r() * 10, 1 + r() * 3);
    }
    // Fuß: dunkel, gefurcht
    for (let x = 0; x < w * 0.1; x += 2) {
      const k = 1 - x / (w * 0.1);
      g.fillStyle = `rgba(40,34,28,${0.85 * k})`;
      g.fillRect(x, 0, 2, h);
    }
    g.strokeStyle = "rgba(20,18,15,0.6)";
    for (let i = 0; i < 40; i++) {
      const y = r() * h;
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w * (0.04 + r() * 0.1), y + (r() - 0.5) * 8);
      g.stroke();
    }
    // Augen: liegende Linsen, quer zum Stamm (entlang v)
    for (let i = 0; i < 34; i++) {
      const x = w * (0.1 + r() * 0.85);
      const y = r() * h;
      const len = 12 + r() * 40;
      g.fillStyle = "#1d1b18";
      g.beginPath();
      g.ellipse(x, y, 2 + r() * 4, len, 0, 0, Math.PI * 2);
      g.fill();
      g.fillRect(x - 1, y - len * 1.6, 2, len * 3.2);
    }
  });
}

/** Flamme für additive Darstellung: schwarz = nichts, innen weißgelb, außen rot */
function flameTex() {
  return canvasTex(
    128,
    256,
    (g, w, h) => {
      g.fillStyle = "#000000";
      g.fillRect(0, 0, w, h);
      const tongue = (cx: number, top: number, wd: number, col: string, a: number) => {
        g.globalAlpha = a;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(cx - wd, h);
        g.quadraticCurveTo(cx - wd * 1.1, h * 0.55, cx, top);
        g.quadraticCurveTo(cx + wd * 1.1, h * 0.55, cx + wd, h);
        g.fill();
      };
      g.filter = "blur(7px)";
      tongue(w * 0.5, h * 0.05, w * 0.42, "#8a1d05", 0.9);
      tongue(w * 0.38, h * 0.22, w * 0.22, "#d2420c", 0.9);
      tongue(w * 0.62, h * 0.16, w * 0.24, "#e0560f", 0.9);
      g.filter = "blur(5px)";
      tongue(w * 0.5, h * 0.3, w * 0.28, "#f4952a", 1);
      tongue(w * 0.5, h * 0.52, w * 0.18, "#ffd35e", 1);
      tongue(w * 0.5, h * 0.7, w * 0.1, "#fff3c4", 1);
      g.filter = "none";
      g.globalAlpha = 1;
    },
    { wrap: false },
  );
}

function trailSign() {
  return canvasTex(
    1024,
    460,
    (g, w, h) => {
      const r = rng(3);
      g.fillStyle = "#5b3e26";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(30,18,8,0.35)";
      for (let i = 0; i < 70; i++) {
        const y = r() * h;
        g.lineWidth = 1 + r() * 2;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 14, w * 0.6, y + (r() - 0.5) * 14, w, y + (r() - 0.5) * 10);
        g.stroke();
      }
      g.fillStyle = "#efe3c2";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 ${h * 0.2}px ${SANS}`;
      g.fillText("MAROON LAKE", w / 2, h * 0.24);
      g.font = `600 ${h * 0.11}px ${SANS}`;
      g.fillText("ELEV 9,580 FT", w / 2, h * 0.46);
      g.fillRect(w * 0.08, h * 0.6, w * 0.84, 4);
      g.font = `600 ${h * 0.1}px ${SANS}`;
      g.textAlign = "left";
      g.fillText("← CRATER LAKE", w * 0.08, h * 0.74);
      g.fillText("← MAROON BELLS", w * 0.08, h * 0.88);
      g.textAlign = "right";
      g.fillText("1.8 MI", w * 0.92, h * 0.74);
      g.fillText("4.1 MI", w * 0.92, h * 0.88);
    },
    { wrap: false },
  );
}

// ---------------------------------------------------------------------------
// Teile
// ---------------------------------------------------------------------------

/** Firstzelt aus Segeltuch: Eingang (+z) mit zurückgebundenen Bahnen, Schlafsack, Abspannleinen */
function ridgeTent(m: RM) {
  const g = group();
  const L = 2.1;
  const W = 1.7;
  const H = 1.35;
  const wall = 0.32;
  const canvas = mat("#cdb88c", { surf: "linen", side: THREE.DoubleSide });
  const dark = mat("#3b3122", { surf: "linen" });
  // Dachbahnen mit leichtem Durchhang
  for (const s of [-1, 1]) {
    const geo = G.custom(`tentRoof${s}`, () => {
      const p = new THREE.PlaneGeometry(1, 1, 10, 6);
      const pos = p.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) + 0.5;
        const v = pos.getY(i) + 0.5;
        const sag = 0.05 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
        const x = s * (W / 2) * (1 - v);
        const y = wall + (H - wall) * v;
        pos.setXYZ(i, x - s * sag * 0.6, y - sag, (u - 0.5) * L);
      }
      p.computeVertexNormals();
      return p;
    });
    M(geo, canvas, [0, 0, 0], undefined, g);
    // Seitenwand
    B(g, 0.01, wall, L, canvas, (s * W) / 2, 0, 0);
  }
  // Giebel: vorn mit dreieckigem Eingang, hinten geschlossen
  const gable = (door: boolean) => {
    const sh = new THREE.Shape();
    sh.moveTo(-W / 2, 0);
    if (door) {
      // Eingang als Kerbe im Umriss (dreieckig, bis kurz unter den First)
      sh.lineTo(-0.42, 0);
      sh.lineTo(0, H - 0.12);
      sh.lineTo(0.42, 0);
    }
    sh.lineTo(W / 2, 0);
    sh.lineTo(W / 2, wall);
    sh.lineTo(0, H);
    sh.lineTo(-W / 2, wall);
    sh.closePath();
    return new THREE.ShapeGeometry(sh);
  };
  M(G.custom("tentFront", () => gable(true)), canvas, [0, 0, L / 2], undefined, g);
  M(G.custom("tentBack", () => gable(false)), canvas, [0, 0, -L / 2], undefined, g);
  // zurückgebundene Türbahnen, Bänder
  for (const s of [-1, 1]) {
    const flap = new THREE.Shape();
    flap.moveTo(0, 0);
    flap.lineTo(s * 0.3, 0);
    flap.lineTo(s * 0.04, H - 0.2);
    flap.closePath();
    M(G.custom(`tentFlap${s}`, () => new THREE.ShapeGeometry(flap)), canvas, [s * 0.42, 0.02, L / 2 + 0.02], undefined, g);
    M(G.cyl(0.035, 0.035, 0.3, 10), canvas, [s * 0.52, 0.55, L / 2 + 0.04], [0, 0, s * 0.35], g);
    M(G.torus(0.04, 0.006, 6, 16), m.rope, [s * 0.52, 0.55, L / 2 + 0.04], [0, Math.PI / 2, s * 0.35], g);
  }
  // Inneres: dunkel, Bodenplane, roter Schlafsack
  M(G.custom("tentInner", () => gable(false)), dark, [0, 0, -L / 2 + 0.05], undefined, g, { scale: [0.98, 0.98, 1] });
  B(g, W - 0.02, 0.01, L, mat("#2f3b2c", { surf: "rubber" }), 0, 0, 0);
  RB(g, 0.7, 0.1, 1.6, 0.05, mat("#9c2b23", { surf: "linen" }), -0.25, 0.01, -0.1);
  RB(g, 0.42, 0.09, 0.25, 0.04, mat("#e8e1d1", { surf: "linen" }), -0.25, 0.11, -0.72);
  // Stangen, First, Abspannung, Heringe
  rod(g, [0, 0, L / 2 + 0.03], [0, H + 0.08, L / 2 + 0.03], 0.018, m.wood, 8);
  rod(g, [0, 0, -L / 2 - 0.03], [0, H + 0.08, -L / 2 - 0.03], 0.018, m.wood, 8);
  rod(g, [0, H + 0.01, -L / 2], [0, H + 0.01, L / 2], 0.012, m.wood, 6);
  const stake = (x: number, z: number) => M(G.cone(0.015, 0.16, 6), m.wood, [x, 0.04, z], [Math.PI, 0, 0], g);
  for (const s of [-1, 1]) {
    rod(g, [0, H + 0.06, s * (L / 2 + 0.03)], [0, 0.04, s * (L / 2 + 0.75)], 0.004, m.rope, 4);
    stake(0, s * (L / 2 + 0.75));
    for (const e of [-1, 1]) {
      rod(g, [e * (W / 2), wall, s * (L / 2 - 0.1)], [e * (W / 2 + 0.45), 0.04, s * (L / 2 + 0.1)], 0.004, m.rope, 4);
      stake(e * (W / 2 + 0.45), s * (L / 2 + 0.1));
    }
  }
  return g;
}

/** Lagerfeuer: Steinring, Holzscheite als Pyramide, Glut, Flammen; Rost mit emaillierter Kaffeekanne */
function campfire(m: RM) {
  const g = group();
  const r = rng(11);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + r() * 0.2;
    const s = 0.12 + r() * 0.06;
    rock(g, i % 3 ? m.granite : m.lichen, 20 + i, [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [s * 1.1, s * 0.8, s], r() * 6);
  }
  M(G.cyl(0.4, 0.42, 0.03, 24), mat("#2a2420", { surf: "matte" }), [0, 0.015, 0], undefined, g);
  M(G.circle(0.26, 24), glow("#ff7a2a", { hdr: 1.6 }), [0, 0.032, 0], [-Math.PI / 2, 0, 0], g, { soft: true });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    rod(g, [Math.cos(a) * 0.34, 0.03, Math.sin(a) * 0.34], [Math.cos(a) * 0.04, 0.42, Math.sin(a) * 0.04], 0.045, i % 2 ? m.char : m.bark, 7);
  }
  // Flammen: drei gekreuzte Flächen, additiv
  const fm = glow("#ffffff", { map: flameTex(), unique: true, side: THREE.DoubleSide, hdr: 1.8 }) as THREE.MeshBasicMaterial;
  fm.blending = THREE.AdditiveBlending;
  fm.transparent = true;
  fm.depthWrite = false;
  for (let i = 0; i < 3; i++) M(G.plane(0.5, 0.78), fm, [0, 0.4, 0], [0, (i * Math.PI) / 3, 0], g, { soft: true });
  // Rost und Kanne
  const grate = group(g, [0.18, 0.2, 0]);
  for (let i = 0; i < 6; i++) rod(grate, [-0.2, 0, -0.22 + i * 0.088], [0.25, 0, -0.22 + i * 0.088], 0.006, m.iron, 4);
  for (const x of [-0.2, 0.25]) rod(grate, [x, 0, -0.24], [x, 0, 0.24], 0.008, m.iron, 4);
  for (const x of [-0.2, 0.25]) for (const z of [-0.24, 0.24]) rod(grate, [x, 0, z], [x * 1.1, -0.2, z * 1.1], 0.008, m.iron, 4);
  const pot = group(g, [0.32, 0.21, 0.02]);
  const enamel = mat("#2f5285", { surf: "ceramic" });
  M(G.lathe("percolator", [[0, 0], [0.075, 0], [0.082, 0.01], [0.082, 0.035], [0.072, 0.16], [0.058, 0.2], [0.05, 0.21], [0, 0.21]], 28), enamel, [0, 0, 0], undefined, pot);
  M(G.sph(0.022, 14, 10), mat("#cfd8d6", { surf: "glass" }), [0, 0.215, 0], undefined, pot);
  M(tube("percSpout", [[0.06, 0.08, 0], [0.1, 0.12, 0], [0.12, 0.19, 0]], 0.011, 12), enamel, [0, 0, 0], undefined, pot);
  M(tube("percHandle", [[-0.07, 0.05, 0], [-0.12, 0.09, 0], [-0.12, 0.15, 0], [-0.065, 0.18, 0]], 0.01, 16), mat("#1b1b1b", { surf: "plastic" }), [0, 0, 0], undefined, pot);
  return g;
}

/** Hackklotz mit Axt, daneben gespaltenes Brennholz */
function woodpile(m: RM) {
  const g = group();
  const r = rng(4);
  M(G.cyl(0.24, 0.26, 0.42, 20), m.bark, [0, 0.21, 0], undefined, g);
  M(G.cyl(0.235, 0.235, 0.012, 20), m.light, [0, 0.426, 0], undefined, g);
  const axe = group(g, [0.05, 0.43, 0.02], 0.4);
  axe.rotation.z = -0.5;
  rod(axe, [0, 0.0, 0], [0, 0.72, 0], 0.017, mat("#b88a55", { surf: "wood" }), 8);
  B(axe, 0.06, 0.16, 0.03, mat("#2b2d30", { surf: "steel" }), 0.02, -0.08, 0);
  B(axe, 0.14, 0.05, 0.03, mat("#2b2d30", { surf: "steel" }), 0.07, -0.08, 0);
  // Scheite: Dreiecksprismen, Rinde außen
  const split = G.custom("firewood", () => new THREE.CylinderGeometry(0.075, 0.075, 0.46, 3));
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 4 - row; i++) {
      const x = 0.55 + i * 0.15 + row * 0.075;
      M(split, i % 2 ? m.light : m.wood, [x, 0.06 + row * 0.11, -0.05], [Math.PI / 2, r() * 0.5, Math.PI / 6 + r() * 0.3], g);
    }
  for (let i = 0; i < 3; i++) M(split, m.light, [-0.4 - i * 0.12, 0.05, 0.25 + r() * 0.2], [Math.PI / 2, 0, 1.2 + r()], g);
  return g;
}

/** Wegweiser: Pfosten, Tafel mit eingefrästen Buchstaben */
function signpost(m: RM) {
  const g = group();
  const brown = mat("#4c3320", { surf: "wood" });
  B(g, 0.11, 1.75, 0.11, brown, 0, 0, 0);
  M(G.box(1.1, 0.5, 0.05), mat("#ffffff", { map: trailSign(), surf: "wood" }), [0, 1.36, 0.08], undefined, g);
  for (const y of [1.2, 1.52]) M(G.cyl(0.012, 0.012, 0.02, 8), m.iron, [0, y, 0.11], [Math.PI / 2, 0, 0], g);
  return g;
}

/** Trekkingrucksack, angelehnt: Deckel, Seitentaschen, Gurte, Isomatte */
function backpack() {
  const g = group();
  const red = mat("#a8382c", { surf: "linen" });
  const dark = mat("#2b2d2f", { surf: "linen" });
  const strap = mat("#1d1e20", { surf: "rubber" });
  RB(g, 0.36, 0.58, 0.24, 0.07, red, 0, 0.08, 0);
  RB(g, 0.38, 0.12, 0.27, 0.05, dark, 0, 0.62, 0.0);
  for (const s of [-1, 1]) RB(g, 0.08, 0.26, 0.16, 0.03, dark, s * 0.2, 0.18, 0.0);
  RB(g, 0.26, 0.2, 0.06, 0.03, dark, 0, 0.2, 0.13);
  for (const s of [-1, 1]) {
    RB(g, 0.06, 0.48, 0.025, 0.01, strap, s * 0.09, 0.16, -0.13);
    rod(g, [s * 0.15, 0.55, 0.1], [s * 0.15, 0.3, 0.14], 0.008, strap, 4);
  }
  M(G.cyl(0.08, 0.08, 0.5, 16), mat("#2f6b8c", { surf: "rubber" }), [0, 0.06, 0.02], [0, 0, Math.PI / 2], g);
  for (const s of [-1, 1]) B(g, 0.025, 0.17, 0.2, strap, s * 0.16, -0.025, 0.02);
  return g;
}

/** Kanadier-Rumpf: außen oder innen (leicht eingerückt), Ende spitz, Sprung zu den Steven */
function canoeHull(L: number, Bm: number, Dp: number, inset: number, inner: boolean) {
  return G.custom(`canoe${L},${Bm},${Dp},${inset},${inner}`, () => {
    const nx = 44;
    const nr = 14;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= nx; i++) {
      const t = -1 + (2 * i) / nx;
      const x = (t * L) / 2;
      const half = Math.max(0, (Bm / 2) * Math.pow(Math.max(0, 1 - t * t), 0.62) - inset);
      const top = Dp + 0.16 * Math.pow(Math.abs(t), 4);
      const depth = Math.max(0, Dp * (1 - 0.25 * t * t) - inset);
      for (let j = 0; j <= nr; j++) {
        const a = (j / nr) * Math.PI;
        pos.push(x, top - depth * Math.sin(a), half * Math.cos(a));
        uv.push(i / nx, j / nr);
      }
    }
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nr; j++) {
        const a = i * (nr + 1) + j;
        const b = a + nr + 1;
        if (inner) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/** Rotes Kanu (4,6 m) mit Dollbord, Duchten, Sitzen, Joch und zwei Paddeln; Kiel bei y = 0 */
function canoe() {
  const g = group();
  const L = 4.6;
  const Bm = 0.9;
  const Dp = 0.36;
  M(canoeHull(L, Bm, Dp, 0, false), mat("#a3302a", { surf: "lacquer" }), [0, 0, 0], undefined, g);
  M(canoeHull(L, Bm, Dp, 0.014, true), mat("#b98e5a", { surf: "wood" }), [0, 0, 0], undefined, g);
  const ash = mat("#c9a26b", { surf: "wood" });
  const halfAt = (t: number) => (Bm / 2) * Math.pow(Math.max(0, 1 - t * t), 0.62);
  const topAt = (t: number) => Dp + 0.16 * Math.pow(Math.abs(t), 4);
  for (const s of [-1, 1]) {
    const pts: V3[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = -0.985 + (i / 16) * 1.97;
      pts.push([(t * L) / 2, topAt(t) + 0.006, s * (halfAt(t) - 0.006)]);
    }
    M(tube(`canoeRail${s}`, pts, 0.016, 60), ash, [0, 0, 0], undefined, g);
  }
  // Duchten, Joch, Sitze mit Geflecht
  const cane = mat("#d8c08a", { surf: "linen" });
  for (const t of [-0.55, 0.55]) B(g, 0.05, 0.022, 2 * halfAt(t) - 0.02, ash, (t * L) / 2, topAt(t) - 0.035, 0);
  B(g, 0.08, 0.03, 2 * halfAt(0) - 0.02, ash, 0, topAt(0) - 0.04, 0);
  for (const t of [-0.78, 0.72]) {
    const w = 2 * halfAt(t) - 0.04;
    const y = topAt(t) - 0.11;
    B(g, 0.26, 0.025, w, ash, (t * L) / 2, y, 0);
    B(g, 0.2, 0.026, w - 0.06, cane, (t * L) / 2, y + 0.001, 0);
  }
  // Paddel quer über den Duchten
  const paddle = (x: number, a: number) => {
    const p = group(g, [x, Dp - 0.02, 0], a);
    rod(p, [0, 0, -0.75], [0, 0, 0.3], 0.016, ash, 8);
    RB(p, 0.19, 0.016, 0.52, 0.008, ash, 0, -0.008, 0.55);
    RB(p, 0.09, 0.03, 0.05, 0.012, ash, 0, -0.015, -0.78);
  };
  paddle(-0.4, 0.35);
  paddle(0.5, -0.25);
  return g;
}

/** Grasbüschel aus dünnen Halmen */
function tuft(p: THREE.Object3D, at: V3, s: number, seed: number, mats: Mat[]) {
  const r = rng(seed);
  const n = 7 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const h = (0.18 + r() * 0.2) * s;
    const lean = 0.25 + r() * 0.45;
    M(G.cone(0.007, 1, 3), mats[i % mats.length], [at[0] + Math.cos(a) * 0.02, at[1] + h / 2, at[2] + Math.sin(a) * 0.02], [Math.sin(a) * lean, 0, -Math.cos(a) * lean], p, { scale: [s, h, s] });
  }
}

// ---------------------------------------------------------------------------
// Das Set
// ---------------------------------------------------------------------------

export function buildRockies(k: SetKit): SetBuild {
  const deck = painted(forestTex(5), 3, null, { surf: "stone" });
  const m: RM = {
    granite: mat("#8b867d", { surf: "stone" }),
    lichen: mat("#7c7d6a", { surf: "stone" }),
    wood: mat("#7a5a3a", { surf: "wood" }),
    bark: mat("#4d3b2d", { surf: "beam" }),
    light: mat("#c8a578", { surf: "wood" }),
    canvas: mat("#cdb88c", { surf: "linen" }),
    rope: mat("#e5dfcf", { surf: "linen" }),
    iron: mat("#26231f", { surf: "metal" }),
    char: mat("#1e1a17", { surf: "matte" }),
  };
  const Y = k.y;
  const r = rng(77);

  // Ufer: Granitblöcke über der Podestkante, Kiesel, einzelne Steine im Wasser
  const shore = group();
  for (let x = -7.4, i = 0; x < 7.4; i++) {
    const s = 0.22 + r() * 0.28;
    rock(shore, i % 4 ? m.granite : m.lichen, 40 + i, [x, -0.2 + r() * 0.05, (r() - 0.5) * 0.3], [s * 1.5, s * 0.8, s * 1.1], r() * 6);
    x += s * 1.6 + r() * 0.25;
  }
  for (let i = 0; i < 40; i++) {
    const s = 0.04 + r() * 0.05;
    rock(shore, m.granite, 60 + i, [-7 + r() * 14, -0.02, 0.15 + r() * 0.35], [s * 1.3, s * 0.6, s], r() * 6);
  }
  // Kiesböschung vom Podestrand bis unter die Wasserlinie: keine schwarze Kante zwischen den Blöcken
  M(molding("shoreRamp", [[0.03, 0.004], [-0.55, -0.19], [-0.55, -0.21], [0.03, -0.21]], 15.0), mat("#857e71", { surf: "stone" }), [0, 0, 0], undefined, shore);
  k.add(shore, 0, TZ, 0, { meta: { vocab: "rock", block: false, noBlob: true } });
  const lake = group();
  ([[-3.9, -6.2, 0.55], [-4.6, -5.8, 0.4], [-2.6, -7.1, 0.3], [3.9, -6.0, 0.38], [5.2, -5.9, 0.6], [0.9, -7.6, 0.22]] as [number, number, number][]).forEach(([x, z, s], i) =>
    rock(lake, i % 2 ? m.lichen : m.granite, 30 + i, [x, 0, z], [s * 1.4, s * 0.5, s], r() * 6),
  );
  k.add(lake, 0, 0, 0, { y: 0, meta: { vocab: "lake", block: false, noBlob: true } });

  // Tannen links, Espen rechts (Spitzen unter den Scheinwerfern des Lichtgitters, ≤ 8,9 m)
  const needles = { bark: mat("#3f3229", { surf: "beam" }), needles: mat("#2a4535", { surf: "leaf" }), dark: mat("#1f3529", { surf: "leaf" }) };
  for (const [x, z, h, sd] of [[-5.3, -4.8, 7.6, 1], [-6.4, -3.3, 8.2, 2], [-4.7, -2.3, 6.2, 3], [-6.9, -1.95, 7.2, 4], [-3.8, -5.15, 4.2, 5]] as [number, number, number, number][])
    k.add(fir(h, sd, needles), x, z, r() * 6, { meta: { vocab: "fir" } });
  const barkTex = aspenBark(8);
  const leaf = (hex: string) => mat(hex, { surf: "leaf", side: THREE.DoubleSide });
  const aspenM = { bark: mat("#ffffff", { map: barkTex, surf: "wood" }), twig: mat("#8b8478", { surf: "wood" }), leaves: [leaf("#e9c43c"), leaf("#f3d65a"), leaf("#d6a828"), leaf("#c6bd50")] };
  for (const [x, z, h, sd] of [[4.6, -4.75, 6.6, 11], [5.4, -3.6, 7.6, 12], [6.3, -2.6, 7.0, 13], [5.7, -5.15, 8.2, 14], [6.8, -4.3, 8.0, 15], [4.9, -2.1, 5.4, 16], [4.0, -3.6, 4.6, 17]] as [number, number, number, number][])
    k.add(aspen(h, sd, aspenM), x, z, r() * 6, { meta: { vocab: "aspen" } });

  // Lager: Zelt, Feuer, Bank aus einem Stamm, Holz, Wegweiser, Rucksack, Laterne
  k.add(ridgeTent(m), -2.85, -3.75, 0.45, { meta: { vocab: "tent" } });
  k.add(campfire(m), 0.05, -4.7, 0.3, { meta: { vocab: "campfire", noBlob: true } });
  const log = group();
  M(G.cyl(0.17, 0.19, 1.5, 16), m.bark, [0, 0.17, 0], [0, 0, Math.PI / 2], log);
  for (const s of [-1, 1]) M(G.circle(0.17, 16), m.light, [s * 0.751, 0.17, 0], [0, (s * Math.PI) / 2, 0], log);
  rod(log, [0.3, 0.3, 0.05], [0.5, 0.55, 0.2], 0.02, m.bark, 6);
  k.add(log, 1.25, -5.0, -0.25, { meta: { vocab: "log" } });
  k.add(woodpile(m), 3.0, -2.6, -0.3, { meta: { vocab: "log" } });
  k.add(signpost(m), 3.55, -4.95, -0.35, { meta: { vocab: "signpost" } });
  const pack = backpack();
  pack.rotation.x = -0.22;
  const packG = group();
  packG.add(pack);
  k.add(packG, -1.75, -2.75, 0.5, { meta: { vocab: "backpack" } });
  const stump = group();
  M(G.cyl(0.2, 0.23, 0.38, 18), m.bark, [0, 0.19, 0], undefined, stump);
  M(G.cyl(0.195, 0.195, 0.01, 18), m.light, [0, 0.385, 0], undefined, stump);
  stump.add(model("Lantern_01", { y: 0.39, scale: 1.1 }));
  k.add(stump, -1.6, -4.95, 0.3, { meta: { vocab: "lantern" } });

  // Kanu an der Leine
  const boat = canoe();
  k.add(boat, 2.35, -6.5, 0.12, { y: 0.04, meta: { vocab: "canoe", block: false, noBlob: true } });
  const bow = new THREE.Vector3(2.3, 0.52, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12).add(new THREE.Vector3(2.35, 0.04, -6.5));
  const rope = group();
  const a: V3 = [bow.x, bow.y, bow.z];
  const b: V3 = [4.15, Y + 0.12, TZ + 0.05];
  M(tube("canoePainter", [a, [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.22, (a[2] + b[2]) / 2], b], 0.008, 20), m.rope, [0, 0, 0], undefined, rope);
  k.add(rope, 0, 0, 0, { y: 0, meta: { vocab: "canoe", block: false, noBlob: true } });

  // Gras am Rand der Lichtung
  const grass = group();
  const blades = [mat("#a49a58", { surf: "leaf" }), mat("#8a8a48", { surf: "leaf" }), mat("#bba862", { surf: "leaf" })];
  for (let i = 0; i < 46; i++) {
    let x = -7 + r() * 14;
    const z = -5.2 + r() * 3.3;
    if (Math.abs(x) < 2.2 && z > -4.6) x += Math.sign(x || 1) * 2.4;
    tuft(grass, [x, 0, z], 0.8 + r() * 0.6, 100 + i, blades);
  }
  k.add(grass, 0, 0, 0, { meta: { vocab: "leaf", block: false, noBlob: true } });

  const things: [number, number, number][] = [
    [0.05, -4.7, 0.65],
    [1.25, -5.0, 0.35],
    [3.0, -2.6, 0.5],
    [3.55, -4.95, 0.2],
    [-1.75, -2.75, 0.3],
    [-1.6, -4.95, 0.25],
    [-5.3, -4.8, 0.4],
    [-6.4, -3.3, 0.4],
    [-4.7, -2.3, 0.4],
    [4.6, -4.75, 0.25],
    [5.4, -3.6, 0.25],
    [4.9, -2.1, 0.25],
    [4.0, -3.6, 0.25],
    [-3.8, -5.15, 0.3],
  ];
  const tent = (x: number, z: number) => {
    const c = Math.cos(0.45);
    const s = Math.sin(0.45);
    const dx = x + 2.85;
    const dz = z + 3.75;
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    return Math.abs(lx) < 1.15 && Math.abs(lz) < 1.35;
  };
  const stand = (x: number, z: number) => x > -5.6 && x < 5.4 && !tent(x, z) && things.every(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) > tr + 0.3);
  return {
    deck,
    tank: { open: true, water: { y: 0.14, deep: "#1d3440", amp: 0.03 } },
    stand,
    marks: [[-1.2, -3.9], [1.3, -4.0], [0.6, -3.3], [-0.9, -2.7], [1.9, -3.0]],
  };
}
