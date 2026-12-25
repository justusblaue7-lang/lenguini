import * as THREE from "three";
import { B, G, M, glow, group, mat, rod, tube, type V3 } from "../kit";
import { model } from "../models";
import { canvasTex, rng } from "../textures";
import type { SetBuild, SetKit } from "./sets";
import { blobGeo, branchGeo, forestTex, leafCloud, painted, rock, rockGeo, type Mat } from "./parts";

/**
 * Verwunschener Wald: eine Lichtung in einem alten Eichenwald in der Dämmerung, gebaut im Studio –
 * Bühnenbild für Märchen, Sagen und den „Sommernachtstraum“. Zwei knorrige Eichen mit freigespülten
 * Wurzeln rahmen das Bild, die linke mit einer Höhle, in der ein Glas voller Licht steht. Hinten
 * fließt ein Bach (Becken), über ihn spannt sich eine bemooste Steinbrücke. Vorn links ein Ring aus
 * Fliegenpilzen, hinten rechts ein Kreis aus Menhiren mit Flechten. Laternen hängen in den Ästen,
 * Glühwürmchen schweben über dem Moos; ein umgestürzter Stamm trägt Baumpilze. Der Prospekt zeigt
 * einen bemoosten Bachlauf im Wald (Poly Haven, CC0), in die Dämmerung gefärbt.
 */

const TZ = -5.4;
const WATER = 0.11;

interface ZM {
  bark: Mat;
  barkDark: Mat;
  root: Mat;
  moss: Mat;
  mossLight: Mat;
  leaves: Mat[];
  stone: Mat;
  lichen: Mat;
  cap: Mat;
  capSpots: Mat;
  stem: Mat;
  pale: Mat;
  bracket: Mat;
  iron: Mat;
  wood: Mat;
  rope: Mat;
}

// ---------------------------------------------------------------------------
// Bilder
// ---------------------------------------------------------------------------

/** Eichenrinde: tiefe Längsfurchen, quer gebrochen, Moos auf der Wetterseite (u = Umfang, v = Länge) */
function oakBark(seed: number) {
  const t = canvasTex(512, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#5a4c3e";
    g.fillRect(0, 0, w, h);
    // Borkenplatten
    for (let y = 0; y < h; y += 14 + r() * 26) {
      for (let x = 0; x < w; x += 18 + r() * 30) {
        const l = 30 + r() * 40;
        g.fillStyle = `rgb(${92 + r() * 30},${80 + r() * 24},${66 + r() * 20})`;
        g.fillRect(x + 2, y + 2, 12 + r() * 16, l);
      }
    }
    // Furchen
    g.strokeStyle = "rgba(24,18,12,0.7)";
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      g.lineWidth = 2 + r() * 4;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 64) g.lineTo(x + Math.sin(y * 0.02 + i) * 6 + (r() - 0.5) * 6, y);
      g.stroke();
    }
    // Moos und Flechten
    for (let i = 0; i < 160; i++) {
      const x = w * (0.55 + r() * 0.45);
      const y = r() * h;
      g.fillStyle = ["rgba(86,112,46,0.55)", "rgba(110,138,58,0.45)", "rgba(196,204,170,0.35)"][Math.floor(r() * 3)];
      g.beginPath();
      g.ellipse(x, y, 6 + r() * 26, 4 + r() * 16, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(78,104,40,0.6)";
    g.fillRect(0, h * 0.88, w, h * 0.12);
  });
  t.repeat.set(2, 3);
  return t;
}

/** Fliegenpilzhut: rot, weiße Flocken (u = Umfang, v vom Scheitel zum Rand) */
function capTex() {
  return canvasTex(512, 256, (g, w, h) => {
    const r = rng(5);
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, "#c8281c");
    grd.addColorStop(0.8, "#d8462a");
    grd.addColorStop(1, "#e9a25a");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      const y = h * (0.08 + r() * 0.72);
      const s = 3 + r() * 7 * (1 - y / h);
      g.fillStyle = r() < 0.8 ? "#f6efe2" : "#e9dcc4";
      g.beginPath();
      g.ellipse(r() * w, y, s * 1.3, s, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// ---------------------------------------------------------------------------
// Eichen
// ---------------------------------------------------------------------------

/**
 * Knorrige Eiche: kurzer, dicker, gedrehter Stamm, drei bis vier weit ausladende Äste, die Krone
 * aus vielen Laubwolken, freigespülte Wurzeln mit Moos. `hollow`: Höhle im Stamm (zur Kamera, +z).
 */
function oak(seed: number, h: number, spread: number, m: ZM, hollow = false) {
  const g = group();
  const r = rng(seed);
  const twist = (y: number): V3 => [Math.sin(y * 0.9 + seed) * 0.18, y, Math.cos(y * 0.7 + seed) * 0.12];
  M(branchGeo(`oak${seed}`, [twist(0), twist(h * 0.25), twist(h * 0.5), twist(h * 0.62)], 0.62, 0.42, 14), m.bark, [0, 0, 0], undefined, g);
  // Stammfuß: verbreitert
  M(G.cone(0.95, 1.1, 14), m.bark, [0, 0.42, 0], undefined, g, { scale: [1, 1, 0.9] });
  const cl: [number, number, number, number][] = [];
  const nb = 4;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * Math.PI * 2 + r() * 0.6;
    const base = twist(h * (0.45 + r() * 0.15));
    const len = spread * (0.75 + r() * 0.4);
    const mid: V3 = [base[0] + Math.cos(a) * len * 0.45, base[1] + len * 0.32, base[2] + Math.sin(a) * len * 0.45];
    const elbow: V3 = [base[0] + Math.cos(a + 0.3) * len * 0.75, base[1] + len * 0.38 - 0.25, base[2] + Math.sin(a + 0.3) * len * 0.75];
    const tip: V3 = [base[0] + Math.cos(a + 0.2) * len, base[1] + len * 0.62, base[2] + Math.sin(a + 0.2) * len];
    M(branchGeo(`oak${seed}b${i}`, [base, mid, elbow, tip], 0.3, 0.08, 10), i % 2 ? m.bark : m.barkDark, [0, 0, 0], undefined, g);
    // Zweige
    for (let j = 0; j < 3; j++) {
      const t = 0.45 + j * 0.2;
      const p: V3 = [mid[0] + (tip[0] - mid[0]) * t, mid[1] + (tip[1] - mid[1]) * t, mid[2] + (tip[2] - mid[2]) * t];
      const b = a + (j - 1) * 0.9;
      const q: V3 = [p[0] + Math.cos(b) * 0.9, p[1] + 0.55, p[2] + Math.sin(b) * 0.9];
      M(branchGeo(`oak${seed}b${i}t${j}`, [p, [(p[0] + q[0]) / 2, p[1] + 0.35, (p[2] + q[2]) / 2], q], 0.07, 0.02, 6), m.bark, [0, 0, 0], undefined, g);
      cl.push([q[0], q[1] + 0.15, q[2], 0.75 + r() * 0.35]);
    }
    cl.push([tip[0], tip[1] + 0.25, tip[2], 0.95 + r() * 0.3]);
    cl.push([mid[0], mid[1] + 0.7, mid[2], 0.85 + r() * 0.25]);
  }
  cl.push([0, h * 0.62 + 1.4, 0, 1.3]);
  leafCloud(`oak${seed}`, cl, m.leaves.length, seed, 0.1, 900).forEach((geo, i) => M(geo, m.leaves[i], [0, 0, 0], undefined, g));
  // Wurzeln: über dem Boden kriechend, mit Moos
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r() * 0.4;
    const L = 1.0 + r() * 0.9;
    const pts: V3[] = [
      [Math.cos(a) * 0.55, 0.55, Math.sin(a) * 0.5],
      [Math.cos(a) * 0.95, 0.22, Math.sin(a) * 0.9],
      [Math.cos(a + 0.15) * L, 0.06, Math.sin(a + 0.15) * L],
      [Math.cos(a + 0.25) * (L + 0.5), -0.05, Math.sin(a + 0.25) * (L + 0.5)],
    ];
    M(branchGeo(`oak${seed}r${i}`, pts, 0.2, 0.04, 8), m.root, [0, 0, 0], undefined, g);
    M(G.sph(0.24, 10, 6), m.moss, [Math.cos(a) * 0.9, 0.2, Math.sin(a) * 0.86], undefined, g, { scale: [1.2, 0.4, 1] });
  }
  if (hollow) {
    // Höhle: dunkle Öffnung mit wulstigem Rand, darin ein Glas voller Licht
    const ho = group(g, [0, 1.05, 0.56]);
    M(G.circle(0.26, 20), mat("#120d09", { surf: "matte" }), [0, 0, 0.0], undefined, ho, { scale: [1, 1.45, 1] });
    M(G.torus(0.27, 0.07, 8, 22), m.barkDark, [0, 0, 0.02], undefined, ho, { scale: [1, 1.45, 0.6] });
    const jar = group(ho, [0, -0.25, -0.05]);
    M(G.lathe("glowJar", [[0, 0], [0.06, 0], [0.065, 0.02], [0.065, 0.13], [0.045, 0.15], [0.04, 0.17], [0, 0.17]], 20), mat("#dfe9e4", { surf: "glass", transparent: true, opacity: 0.45 }), [0, 0, 0], undefined, jar);
    M(G.sph(0.045, 12, 8), glow("#ffe7a2", { hdr: 2.6 }), [0, 0.07, 0], undefined, jar);
    M(G.sph(0.03, 10, 6), glow("#fff4cf", { hdr: 2.2 }), [0.02, 0.11, 0.01], undefined, jar);
    B(jar, 0.09, 0.02, 0.09, m.wood, 0, 0.17, 0);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Requisiten
// ---------------------------------------------------------------------------

/** Fliegenpilz: Stiel mit Ring und Knolle, Hut je nach Alter gewölbt oder aufgeschirmt */
function amanita(p: THREE.Object3D, at: V3, s: number, age: number, m: ZM, ry = 0) {
  const g = group(p, at, ry);
  const h = 0.16 * s;
  M(G.lathe("amStem", [[0, 0], [0.032, 0], [0.036, 0.02], [0.024, 0.05], [0.02, 0.7], [0.024, 0.74], [0.042, 0.76], [0.022, 0.78], [0.018, 1], [0, 1]], 16), m.stem, [0, 0, 0], undefined, g, { scale: [s, h, s] });
  const cap = group(g, [0, h * 0.98, 0]);
  const dome = 0.65 - age * 0.4;
  M(G.custom(`amCap${dome.toFixed(2)}`, () => new THREE.SphereGeometry(0.085, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), m.cap, [0, 0, 0], undefined, cap, { scale: [s, s * dome, s] });
  M(G.circle(0.084, 22), m.pale, [0, 0.002, 0], [Math.PI / 2, 0, 0], cap, { scale: [s, s, 1] });
  cap.rotation.z = (age - 0.5) * 0.25;
}

/** Heller Schirmling im Moos (kleine Gruppen zwischen den Fliegenpilzen) */
function paleCap(p: THREE.Object3D, at: V3, s: number, m: ZM) {
  const g = group(p, at);
  M(G.cyl(0.008 * s, 0.011 * s, 0.09 * s, 8), m.pale, [0, 0.045 * s, 0], undefined, g);
  M(G.custom("paleCap", () => new THREE.SphereGeometry(0.04, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.5)), m.pale, [0, 0.088 * s, 0], undefined, g, { scale: [s, s * 0.5, s] });
}

/** Feenring: Fliegenpilze im Kreis, dazwischen Schirmlinge und Moospolster */
function fairyRing(m: ZM) {
  const g = group();
  const r = rng(9);
  M(G.circle(1.05, 40), m.mossLight, [0, 0.004, 0], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.2;
    const R = 0.95 + (r() - 0.5) * 0.12;
    amanita(g, [Math.cos(a) * R, 0, Math.sin(a) * R], 0.8 + r() * 0.8, r(), m, r() * 6);
    if (i % 2) paleCap(g, [Math.cos(a + 0.2) * (R + 0.1), 0, Math.sin(a + 0.2) * (R + 0.1)], 0.8 + r() * 0.5, m);
    M(blobGeo(i % 5), m.moss, [Math.cos(a + 0.12) * R, 0.02, Math.sin(a + 0.12) * R], undefined, g, { scale: [0.16, 0.06, 0.13] });
  }
  return g;
}

/** Menhir: hoher, unregelmäßiger Stein mit Flechten, leicht geneigt */
function menhir(p: THREE.Object3D, at: V3, h: number, seed: number, m: ZM) {
  const g = group(p, at, seed);
  M(rockGeo(seed % 7), seed % 2 ? m.stone : m.lichen, [0, h * 0.48, 0], [0.04 * (seed % 3 - 1), 0, 0.05], g, { scale: [0.42, h, 0.3] });
  M(G.sph(0.2, 10, 6), m.moss, [0, 0.06, 0.1], undefined, g, { scale: [1.6, 0.4, 1.3] });
}

/** Bemooste Bogenbrücke aus Bruchstein über den Bach: Gewölbe aus Steinen, Brüstung, Moos oben */
function bridge(span: number, m: ZM) {
  const g = group();
  const rise = 0.55;
  const wd = 1.1;
  const r = rng(14);
  const n = 22;
  const arcY = (t: number) => rise * Math.sin(Math.PI * t);
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    const x0 = -span / 2 + t0 * span;
    const x1 = -span / 2 + t1 * span;
    const y = (arcY(t0) + arcY(t1)) / 2;
    const a = Math.atan2(arcY(t1) - arcY(t0), x1 - x0);
    // Gewölbesteine
    const st = M(G.edge(x1 - x0 + 0.01, 0.22, wd), i % 3 ? m.stone : m.lichen, [(x0 + x1) / 2, y, 0], [0, 0, a], g);
    st.scale.y = 0.9 + r() * 0.25;
    // Brüstung: Steinreihe außen
    for (const s of [-1, 1]) M(G.edge(x1 - x0 + 0.005, 0.22, 0.16), i % 2 ? m.lichen : m.stone, [(x0 + x1) / 2, y + 0.2, s * (wd / 2 - 0.08)], [0, 0, a], g);
    // Moospolster auf dem Weg
    M(G.edge(x1 - x0 + 0.02, 0.03, wd - 0.36), m.moss, [(x0 + x1) / 2, y + 0.12, 0], [0, 0, a], g);
  }
  // Widerlager
  for (const s of [-1, 1]) rock(g, m.stone, 3 + s, [s * (span / 2 + 0.2), -0.1, 0], [0.6, 0.6, 0.75], s);
  // Efeu am Rand
  const ivy = mat("#2e4a23", { surf: "leaf", side: THREE.DoubleSide });
  for (let i = 0; i < 26; i++) {
    const t = 0.1 + r() * 0.8;
    const x = -span / 2 + t * span;
    M(G.circle(0.05 + r() * 0.03, 5), ivy, [x, arcY(t) + 0.1 - r() * 0.25, wd / 2 + 0.005], [0, 0, r() * 6], g);
  }
  return g;
}

/** Laterne an einem Haken, mit Kette; das Glas leuchtet warm */
function hangingLantern(p: THREE.Object3D, at: V3, drop: number, m: ZM, bulb: Mat) {
  const g = group(p, at);
  rod(g, [0, 0, 0], [0, -drop, 0], 0.006, m.iron, 4);
  const l = model("Lantern_01", { y: -drop - 0.3, scale: 0.9, swap: { glass: bulb } });
  g.add(l);
  M(G.sph(0.035, 10, 6), glow("#ffcf7a", { hdr: 2.4 }), [0, -drop - 0.15, 0], undefined, g);
}

/** Umgestürzter Stamm mit Baumpilzen (Zunderschwamm) und Moos */
function fallenLog(m: ZM) {
  const g = group();
  const L = 3.2;
  M(G.cyl(0.3, 0.36, L, 18), m.barkDark, [0, 0.3, 0], [0, 0, Math.PI / 2 - 0.04], g);
  M(G.custom("logMoss", () => new THREE.CylinderGeometry(0.315, 0.375, L * 0.9, 18, 1, true, -Math.PI / 2, Math.PI)), m.moss, [0, 0.3, 0], [-Math.PI / 2, 0, Math.PI / 2 - 0.04], g);
  for (const s of [-1, 1]) M(G.circle(s < 0 ? 0.36 : 0.3, 18), m.wood, [s * (L / 2 + 0.001), 0.3 + s * 0.06, 0], [0, (s * Math.PI) / 2, 0], g);
  // Baumpilze: halbe Scheiben an der Seite
  const r = rng(6);
  for (let i = 0; i < 7; i++) {
    const x = -1.2 + i * 0.36 + r() * 0.1;
    const s = 0.08 + r() * 0.06;
    M(G.custom("bracket", () => new THREE.CylinderGeometry(1, 0.85, 0.35, 16, 1, false, 0, Math.PI)), m.bracket, [x, 0.28 + r() * 0.12, 0.32], [0, Math.PI, 0], g, { scale: [s, s, s * 0.9] });
  }
  // Wurzelteller am dicken Ende
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rod(g, [-L / 2, 0.3, 0], [-L / 2 - 0.15, 0.3 + Math.sin(a) * 0.55, Math.cos(a) * 0.55], 0.05, m.root, 6);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Bach: Uferböschungen im Becken
// ---------------------------------------------------------------------------

/** Lauf des Bachs: Mitte und halbe Breite je Tiefe z (vorn etwas links, hinten zur Bildmitte) */
const streamC = (z: number) => -0.6 + ((TZ - z) / 3.2) * 1.4;
const streamW = (z: number) => 1.2 + ((TZ - z) / 3.2) * 0.3;

function banksGeo() {
  return G.custom("forestBanks", () => {
    const nx = 80;
    const nz = 22;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= nz; j++) {
      const z = TZ - (j / nz) * 3.3;
      for (let i = 0; i <= nx; i++) {
        const x = -7.9 + (i / nx) * 15.8;
        const d = Math.abs(x - streamC(z)) - streamW(z);
        const n = 0.035 * Math.sin(x * 1.7 + z * 1.9) + 0.02 * Math.sin(x * 4.9 - z * 3.3);
        let y = d < 0 ? -0.06 : Math.min(0.32, 0.02 + d * 0.4) + n * Math.min(1, d);
        if (j === 0) y = Math.min(y, 0.3);
        if (Math.hypot(x, z - 2.4) > 11.0) y = -0.08;
        pos.push(x, y, z);
        uv.push(x, -z);
      }
    }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        const b = a + nx + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/** Höhe der Böschung an (x, z) im Becken (wie banksGeo, ohne Rauschen) */
const bankY = (x: number, z: number) => {
  const d = Math.abs(x - streamC(z)) - streamW(z);
  return d < 0 ? -0.06 : Math.min(0.32, 0.02 + d * 0.4);
};

// ---------------------------------------------------------------------------
// Das Set
// ---------------------------------------------------------------------------

export function buildZauberwald(k: SetKit): SetBuild {
  const deck = painted(forestTex(9), 3, null, { surf: "stone", color: "#8d8f78" });
  const mud = painted(forestTex(10), 3, null, { surf: "stone", color: "#6f735c" });
  const leaf = (hex: string) => mat(hex, { surf: "leaf", side: THREE.DoubleSide });
  const bark = mat("#ffffff", { map: oakBark(3), surf: "wood" });
  const m: ZM = {
    bark,
    barkDark: mat("#b9b2a6", { map: oakBark(4), surf: "wood" }),
    root: mat("#4a3d30", { surf: "wood" }),
    moss: mat("#4d6a2a", { surf: "velvet" }),
    mossLight: mat("#6b8a3a", { surf: "velvet" }),
    leaves: [leaf("#2f4f26"), leaf("#3d6230"), leaf("#27421f"), leaf("#4a6b34")],
    stone: mat("#6e6c62", { surf: "stone" }),
    lichen: mat("#7b8068", { surf: "stone" }),
    cap: mat("#ffffff", { map: capTex(), surf: "lacquer" }),
    capSpots: mat("#f6efe2", { surf: "matte" }),
    stem: mat("#efe6d4", { surf: "matte" }),
    pale: mat("#e9dfcc", { surf: "matte" }),
    bracket: mat("#8a6a46", { surf: "wood" }),
    iron: mat("#2a2622", { surf: "metal" }),
    wood: mat("#a5835c", { surf: "wood" }),
    rope: mat("#cbbf9f", { surf: "linen" }),
  };
  const Y = k.y;
  const r = rng(41);

  // Becken: Böschungen, Bachbett mit Steinen, die Brücke darüber
  const banks = group();
  M(banksGeo(), mud, [0, 0, 0], undefined, banks);
  for (const [x, z, s] of [[-0.2, -6.0, 0.32], [-1.6, -6.6, 0.26], [0.9, -7.4, 0.36], [-0.9, -7.9, 0.3], [1.6, -6.3, 0.22], [0.2, -8.2, 0.28]] as [number, number, number][])
    M(rockGeo(Math.round(s * 20) % 7), r() < 0.5 ? m.stone : m.lichen, [x, -0.02 + 0.25 * s * 0.6, z], [0, r() * 6, 0], banks, { scale: [s * 1.3, s * 0.55, s] });
  for (let i = 0; i < 18; i++) {
    const z = TZ - 0.2 - r() * 3;
    const x = streamC(z) + (r() < 0.5 ? -1 : 1) * (streamW(z) + 0.2 + r() * 1.5);
    M(blobGeo(i % 5), m.moss, [x, bankY(x, z) + 0.02, z], undefined, banks, { scale: [0.3 + r() * 0.3, 0.1, 0.25 + r() * 0.2] });
  }
  k.add(banks, 0, 0, 0, { y: 0, meta: { vocab: "stream", block: false, noBlob: true } });
  const br = bridge(3.6, m);
  k.add(br, streamC(-6.6), -6.6, 0.08, { y: 0.12, meta: { vocab: "bridge", block: false, noBlob: true } });

  // Eichen: links mit Höhle, rechts weit über die Lichtung greifend
  k.add(oak(21, 3.6, 3.0, m, true), -5.2, -3.9, 0.3, { meta: { vocab: "oak" } });
  k.add(oak(22, 3.9, 3.4, m), 5.4, -4.4, 2.6, { meta: { vocab: "oak" } });
  k.add(oak(23, 3.0, 2.2, m), -2.9, -6.9, 1.2, { y: bankY(-2.9, -6.9), meta: { vocab: "oak", block: false } });

  // Laternen in den Ästen, mit Kette vom Schnürboden
  const lan = group();
  for (const [x, z, y, d] of [[-3.6, -3.4, 4.6, 1.5], [3.9, -3.0, 4.9, 1.9], [1.4, -4.6, 5.2, 2.4], [-1.2, -5.0, 5.0, 2.1]] as [number, number, number, number][]) hangingLantern(lan, [x, Y + y, z], d, m, k.bulb);
  k.add(lan, 0, 0, 0, { y: 0, meta: { vocab: "lantern", block: false, noBlob: true } });

  // Feenring vorn links, Steinkreis hinten rechts
  k.add(fairyRing(m), -2.4, -2.9, 0, { meta: { vocab: "mushroom", block: false, noBlob: true } });
  const stones = group();
  const sc: [number, number] = [3.3, -4.55];
  [0, 1, 2, 3, 4].forEach((i) => {
    const a = -0.6 + i * 0.75;
    menhir(stones, [sc[0] + Math.cos(a) * 1.25, 0, sc[1] - Math.sin(a) * 0.75], 0.9 + ((i * 37) % 5) * 0.12, 30 + i, m);
  });
  rock(stones, m.lichen, 5, [sc[0], 0, sc[1]], [0.75, 0.32, 0.55], 0.4);
  k.add(stones, 0, 0, 0, { meta: { vocab: "standingStone" } });

  // Umgestürzter Stamm rechts vorn, Pilzgruppen am Fuß
  const lg = fallenLog(m);
  amanita(lg, [0.4, 0, 0.5], 0.9, 0.3, m);
  amanita(lg, [0.62, 0, 0.42], 0.6, 0.8, m);
  paleCap(lg, [-0.3, 0, 0.45], 1.1, m);
  paleCap(lg, [-0.2, 0, 0.55], 0.8, m);
  k.add(lg, 3.6, -2.35, -0.35, { meta: { vocab: "log" } });

  // Farne und Moos
  const ferns: [number, number, number, number][] = [
    [-4.0, -2.3, 1.5, 1],
    [-6.4, -4.8, 1.7, 3],
    [6.6, -3.0, 1.6, 0],
    [1.9, -5.1, 1.3, 2],
    [-3.6, -5.1, 1.4, 0],
    [-5.6, -6.1, 1.5, 2],
    [5.3, -6.3, 1.6, 1],
    [2.8, -7.4, 1.4, 3],
    [-6.6, -2.4, 1.6, 2],
  ];
  ferns.forEach(([x, z, s, part], i) => {
    const y = z < TZ ? bankY(x, z) : Y;
    k.add(model("fern_02", { part, scale: s, ry: i * 1.3 }), x, z, 0, { y, meta: { vocab: "fern", block: false, noBlob: true } });
  });
  const mossG = group();
  for (let i = 0; i < 34; i++) {
    let x = -6.8 + r() * 13.6;
    const z = -5.2 + r() * 3.2;
    if (Math.abs(x) < 1.6 && z > -4.4) x += Math.sign(x || 1) * 1.8;
    M(blobGeo(i % 5), i % 3 ? m.moss : m.mossLight, [x, 0.0, z], undefined, mossG, { scale: [0.22 + r() * 0.35, 0.05 + r() * 0.05, 0.2 + r() * 0.3] });
  }
  for (let i = 0; i < 6; i++) rock(mossG, m.lichen, 50 + i, [-6.5 + r() * 13, 0, -5.1 + r() * 1.2], [0.25 + r() * 0.2, 0.22, 0.2 + r() * 0.15], r() * 6);
  k.add(mossG, 0, 0, 0, { meta: { vocab: "moss", block: false, noBlob: true } });

  // Glühwürmchen: kleine Lichtpunkte über Moos und Bach
  const flies = group();
  const fly = glow("#e6ff9a", { hdr: 3.0 });
  for (let i = 0; i < 48; i++) M(G.sph(0.012 + r() * 0.01, 6, 4), fly, [-6.5 + r() * 13, 0.35 + r() * 2.2, -7.8 + r() * 5.6], undefined, flies, { noShadow: true });
  k.add(flies, 0, 0, 0, { meta: { vocab: "firefly", block: false, noBlob: true } });

  // Efeuranken von den Ästen
  const vines = group();
  const vine = mat("#33512a", { surf: "leaf" });
  for (const [x, z, top, bot] of [[-4.2, -3.6, 4.4, 1.6], [-3.4, -3.1, 4.2, 2.4], [4.4, -3.7, 4.6, 2.0], [4.9, -3.2, 4.7, 1.2]] as [number, number, number, number][]) {
    M(tube(`vine${x}`, [[x, top, z], [x + 0.12, (top + bot) / 2, z + 0.05], [x - 0.05, bot, z + 0.1]], 0.012, 16), vine, [0, 0, 0], undefined, vines);
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      M(G.circle(0.045, 5), leaf("#3a5d2c"), [x + Math.sin(t * 6) * 0.08, top - (top - bot) * t, z + 0.06], [0, r() * 6, r() * 6], vines);
    }
  }
  k.add(vines, 0, 0, 0, { y: Y, meta: { vocab: "leaf", block: false, noBlob: true } });

  const things: [number, number, number][] = [
    [-5.2, -3.9, 1.35],
    [5.4, -4.4, 1.35],
    [-2.4, -2.9, 1.15],
    [3.6, -2.35, 1.7],
    [sc[0], sc[1], 1.45],
    [-4.0, -2.3, 0.4],
    [1.9, -5.1, 0.35],
    [-3.6, -5.1, 0.35],
  ];
  const stand = (x: number, z: number) => x > -6.4 && x < 6.2 && things.every(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) > tr + 0.25);
  return {
    deck,
    tank: { open: true, water: { y: WATER, deep: "#1c2b2a", amp: 0.02 } },
    stand,
    marks: [[-0.2, -3.9], [1.3, -3.6], [0.4, -4.75], [-0.9, -2.6], [1.6, -2.7]],
  };
}
