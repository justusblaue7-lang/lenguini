import * as THREE from "three";
import { B, G, M, group, mat, rod, tube, type V3 } from "../kit";
import { model } from "../models";
import { canvasTex, rng, SERIF, HAND } from "../textures";
import type { SetBuild, SetKit } from "./sets";
import { branchGeo, jungleTex, painted, rockGeo, type Mat } from "./parts";

/**
 * Regenwald am Bach, gebaut im Studio: Boden aus Erde und Falllaub, im Becken der Bach, der in den
 * Bach auf dem Prospekt übergeht (Uferböschungen links und rechts). Links ein Kapokbaum mit
 * Brettwurzeln, Bromelien und Lianen, dazwischen eine Hängematte zur Açaí-Palme; rechts eine
 * Würgefeige mit Monstera und einem Ast, auf dem ein Hellroter Ara sitzt. Helikonien,
 * Elefantenohren, Farne und Calatheen; vorn rechts die Kisten einer Expedition mit Karte, Kompass,
 * Fernglas, Feldflasche und Laterne. Über den Bach liegt ein bemooster Stamm.
 */

const TZ = -5.4;
const WATER = 0.12;

// ---------------------------------------------------------------------------
// Bilder
// ---------------------------------------------------------------------------

function barkTex(seed: number, base: string) {
  const t = canvasTex(512, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = r() < 0.5 ? "rgba(40,34,26,0.35)" : "rgba(255,255,240,0.12)";
      g.lineWidth = 1 + r() * 4;
      const x = r() * w;
      g.beginPath();
      g.moveTo(x, r() * h);
      g.lineTo(x + (r() - 0.5) * 12, r() * h);
      g.stroke();
    }
    // Flechten und Moos
    for (let i = 0; i < 90; i++) {
      g.fillStyle = ["rgba(196,204,170,0.45)", "rgba(222,226,210,0.4)", "rgba(92,120,52,0.45)"][Math.floor(r() * 3)];
      g.beginPath();
      g.ellipse(r() * w, r() * h, 6 + r() * 30, 4 + r() * 18, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(70,96,40,0.5)";
    g.fillRect(0, h * 0.9, w, h * 0.1);
  });
  t.repeat.set(2, 3);
  return t;
}

/**
 * Blattbild (u quer, v längs): Mittelrippe, Seitennerven, dunkler Rand. `kind`: parallele Nerven
 * (Helikonie/Banane), bogige (Elefantenohr) oder Riemen (Bromelie).
 */
function leafTex(base: string, rib: string, kind: "parallel" | "arc" | "strap", seed: number) {
  return canvasTex(256, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,255,220,0.05)";
      g.fillRect(r() * w, r() * h, 3 + r() * 20, 2 + r() * 8);
    }
    g.strokeStyle = rib;
    g.globalAlpha = 0.55;
    g.lineWidth = 1.5;
    if (kind === "parallel")
      for (let y = 8; y < h; y += 9) {
        g.beginPath();
        g.moveTo(w / 2, y);
        g.lineTo(0, y + 40);
        g.moveTo(w / 2, y);
        g.lineTo(w, y + 40);
        g.stroke();
      }
    else if (kind === "arc")
      for (let y = 30; y < h; y += 46) {
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(w / 2, y);
          g.quadraticCurveTo(w / 2 + s * w * 0.3, y + 10, w / 2 + s * w * 0.5, y + 70);
          g.stroke();
        }
      }
    else
      for (let x = 20; x < w; x += 24) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, h);
        g.stroke();
      }
    g.globalAlpha = 1;
    g.fillStyle = rib;
    g.fillRect(w / 2 - 3, 0, 6, h);
    g.strokeStyle = "rgba(20,40,10,0.45)";
    g.lineWidth = 6;
    g.strokeRect(0, 0, w, h);
  });
}

function mapTex() {
  return canvasTex(
    1024,
    720,
    (g, w, h) => {
      const r = rng(6);
      g.fillStyle = "#e7d7ad";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = "rgba(140,100,40,0.08)";
        g.beginPath();
        g.arc(r() * w, r() * h, 10 + r() * 60, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = "rgba(90,70,40,0.25)";
      g.lineWidth = 1;
      for (let x = 0; x < w; x += 85) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      for (let y = 0; y < h; y += 85) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      // Fluss mit Nebenarm
      g.strokeStyle = "#4f7fa6";
      g.lineCap = "round";
      g.lineWidth = 14;
      g.beginPath();
      g.moveTo(-10, h * 0.7);
      g.bezierCurveTo(w * 0.25, h * 0.45, w * 0.4, h * 0.85, w * 0.62, h * 0.55);
      g.bezierCurveTo(w * 0.78, h * 0.32, w * 0.9, h * 0.4, w + 10, h * 0.2);
      g.stroke();
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(w * 0.5, h * 0.66);
      g.quadraticCurveTo(w * 0.48, h * 0.85, w * 0.36, h + 10);
      g.stroke();
      // Wald als Bäumchen, Berge als Schraffur
      g.fillStyle = "#5d7a3e";
      for (let i = 0; i < 110; i++) {
        const x = r() * w;
        const y = r() * h;
        if (Math.abs(y - h * (0.7 - (x / w) * 0.5)) < 60) continue;
        g.beginPath();
        g.arc(x, y, 6, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = "#6b4a2b";
      g.lineWidth = 3;
      for (const [x, y] of [[0.2, 0.18], [0.3, 0.14], [0.78, 0.75], [0.86, 0.8]]) {
        g.beginPath();
        g.moveTo(w * x - 30, h * y + 20);
        g.lineTo(w * x, h * y - 20);
        g.lineTo(w * x + 30, h * y + 20);
        g.stroke();
      }
      // Route und Ziel
      g.strokeStyle = "#9c2b1f";
      g.lineWidth = 4;
      g.setLineDash([14, 10]);
      g.beginPath();
      g.moveTo(w * 0.1, h * 0.92);
      g.bezierCurveTo(w * 0.3, h * 0.7, w * 0.5, h * 0.4, w * 0.72, h * 0.24);
      g.stroke();
      g.setLineDash([]);
      g.lineWidth = 7;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(w * 0.72 - 18, h * 0.24 - 18 * s);
        g.lineTo(w * 0.72 + 18, h * 0.24 + 18 * s);
        g.stroke();
      }
      g.fillStyle = "#3a2a18";
      g.font = `italic 600 ${h * 0.065}px ${SERIF}`;
      g.textAlign = "left";
      g.fillText("Río Escondido", w * 0.06, h * 0.1);
      g.font = `${h * 0.045}px ${HAND}`;
      g.fillText("Lager III", w * 0.12, h * 0.86);
      g.fillText("Wasserfall?", w * 0.66, h * 0.17);
      // Windrose
      const cx = w * 0.88;
      const cy = h * 0.84;
      g.fillStyle = "#3a2a18";
      for (let i = 0; i < 4; i++) {
        g.save();
        g.translate(cx, cy);
        g.rotate((i * Math.PI) / 2);
        g.beginPath();
        g.moveTo(0, -54);
        g.lineTo(9, 0);
        g.lineTo(-9, 0);
        g.closePath();
        g.fill();
        g.restore();
      }
      g.font = `700 ${h * 0.04}px ${SERIF}`;
      g.textAlign = "center";
      g.fillText("N", cx, cy - 66);
    },
    { wrap: false },
  );
}

function wingTex() {
  return canvasTex(
    128,
    512,
    (g, w, h) => {
      g.fillStyle = "#c41e23";
      g.fillRect(0, 0, w, h * 0.3);
      g.fillStyle = "#f2b21b";
      g.fillRect(0, h * 0.3, w, h * 0.2);
      g.fillStyle = "#4e9a3a";
      g.fillRect(0, h * 0.47, w, h * 0.05);
      g.fillStyle = "#1f5fb4";
      g.fillRect(0, h * 0.52, w, h * 0.48);
      g.strokeStyle = "rgba(0,0,0,0.3)";
      g.lineWidth = 2;
      for (let x = 10; x < w; x += 16) {
        g.beginPath();
        g.moveTo(x, h * 0.52);
        g.lineTo(x + 6, h);
        g.stroke();
      }
      for (let y = h * 0.32; y < h * 0.5; y += 12) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y + 4);
        g.stroke();
      }
    },
    { wrap: false },
  );
}

// ---------------------------------------------------------------------------
// Blätter
// ---------------------------------------------------------------------------

/**
 * Blatt entlang +z (Ansatz bei 0, Spitze bei len), Breite in x: Umriss `outline(t)` (0…1 der halben
 * Breite), Spitze hängt um `droop`, V-Faltung entlang der Mittelrippe (`fold`).
 */
function leafGeo(key: string, len: number, wid: number, outline: (t: number) => number, droop: number, fold: number) {
  return G.custom(`jl${key}`, () => {
    const nu = 14;
    const nv = 4;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= nu; i++) {
      const t = i / nu;
      const hw = (outline(t) * wid) / 2;
      for (let j = 0; j <= 2 * nv; j++) {
        const s = j / nv - 1;
        pos.push(s * hw, -droop * t * t + fold * Math.abs(s) * hw, t * len);
        uv.push((s + 1) / 2, t);
      }
    }
    const row = 2 * nv + 1;
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < 2 * nv; j++) {
        const a = i * row + j;
        idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

const oval = (t: number) => Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.02)), 0.7);
const heart = (t: number) => (t < 0.18 ? 0.72 + t * 1.5 : Math.pow(Math.max(0, 1 - (t - 0.18) / 0.82), 0.75));
const strap = (t: number) => 0.9 - t * 0.7;

/** Monstera: Herzform mit tiefen Schlitzen und Löchern, dann gebogen (Ansatz bei 0, Spitze +z) */
function monsteraGeo(len: number) {
  return G.custom(`monstera${len}`, () => {
    const s = new THREE.Shape();
    const w = len * 0.45;
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      pts.push([heart(t) * w, t * len]);
    }
    // rechte Hälfte mit Schlitzen, dann linke Hälfte gespiegelt
    const side = (sgn: number) => {
      const out: [number, number][] = [];
      pts.forEach(([x, y], i) => {
        const t = i / 40;
        const slit = [0.3, 0.45, 0.6, 0.75].some((c) => Math.abs(t - c) < 0.012);
        out.push([sgn * (slit ? x * 0.35 : x), y]);
      });
      return out;
    };
    const right = side(1);
    const left = side(-1).reverse();
    s.moveTo(0, 0);
    right.forEach(([x, y]) => s.lineTo(x, y));
    left.forEach(([x, y]) => s.lineTo(x, y));
    s.closePath();
    for (const [t, sx] of [[0.38, 0.17], [0.52, 0.15], [0.66, 0.12]] as [number, number][])
      for (const sg of [-1, 1]) {
        const h = new THREE.Path();
        h.absellipse(sg * sx * w, t * len, w * 0.04, len * 0.04, 0, Math.PI * 2, false, 0);
        s.holes.push(h);
      }
    const geo = new THREE.ShapeGeometry(s, 6);
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const t = y / len;
      p.setXYZ(i, x, -0.25 * len * t * t + 0.12 * Math.abs(x), y);
      uv.setXY(i, x / (2 * w) + 0.5, t);
    }
    geo.computeVertexNormals();
    return geo;
  });
}

/** Blatt an einem Stiel: Stiel von `base` in Richtung (yaw, pitch), Spreite am Ende, Länge len */
function leafOn(p: THREE.Object3D, geo: THREE.BufferGeometry, m: Mat, stem: Mat, base: V3, yaw: number, pitch: number, stemLen: number) {
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const end: V3 = [base[0] + dir.x * stemLen, base[1] + dir.y * stemLen, base[2] + dir.z * stemLen];
  if (stemLen > 0.02) rod(p, base, end, 0.012 + stemLen * 0.008, stem, 6);
  const leaf = M(geo, m, end, undefined, p);
  leaf.rotation.set(-pitch * 0.6, yaw, 0, "YXZ");
  return leaf;
}

// ---------------------------------------------------------------------------
// Pflanzen
// ---------------------------------------------------------------------------

interface JM {
  bark: Mat;
  figBark: Mat;
  liana: Mat;
  stem: Mat;
  green: Mat;
  heli: Mat;
  ear: Mat;
  mon: Mat;
  brom: Mat;
  red: Mat;
  moss: Mat;
  wood: Mat;
  rock: Mat;
}

/** Kapokbaum: Stamm mit sechs Brettwurzeln, Oberflächenwurzeln, Bromelien */
function ceiba(m: JM) {
  const g = group();
  M(G.cyl(0.42, 0.62, 8.2, 24), m.bark, [0, 4.1, 0], undefined, g);
  const r = rng(2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26 + r() * 0.3;
    // Bretter zur Bühnenkante (+z) und nach außen (−x) bleiben kurz: nichts ragt über das Podest
    const short = -Math.sin(a) > 0.25 || Math.cos(a) < -0.5;
    const L = short ? 0.85 + r() * 0.2 : 1.3 + r() * 0.8;
    const H = short ? 1.1 + r() * 0.4 : 1.6 + r() * 1.0;
    const fin = G.custom(`ceibaFin${i}`, () => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(L, 0);
      s.quadraticCurveTo(L * 0.18, H * 0.12, 0, H);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 });
      geo.translate(0, 0, -0.06);
      return geo;
    });
    // Brett liegt in (x, y) der Gruppe: um y drehen, an der Stammoberfläche ansetzen
    const fg = group(g, [0, 0, 0], a);
    M(fin, m.bark, [0.45, 0, 0], undefined, fg);
    if (!short)
      M(branchGeo(`ceibaRoot${i}`, [[0.45 + L - 0.1, 0.04, 0], [0.45 + L + 0.6, 0.02, (r() - 0.5) * 0.5], [0.45 + L + 1.3, -0.04, (r() - 0.5) * 0.9]], 0.09, 0.03, 7), m.bark, [0, 0, 0], undefined, fg);
  }
  return g;
}

/** Würgefeige: verflochtene Stämme, Luftwurzeln, ein Ast nach links (Sitzplatz des Aras) */
function strangler(m: JM) {
  const g = group();
  const r = rng(5);
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const rad = 0.28 + r() * 0.12;
    const pts: V3[] = [];
    for (let k = 0; k <= 8; k++) {
      const y = k * 1.0;
      const a = a0 + k * 0.32 * (i % 2 ? 1 : -1);
      const rr = rad * (1 - k * 0.04) + (k === 0 ? 0.25 : 0);
      pts.push([Math.cos(a) * rr, y, Math.sin(a) * rr]);
    }
    M(branchGeo(`fig${i}`, pts, 0.14 + r() * 0.06, 0.07, 8), m.figBark, [0, 0, 0], undefined, g);
  }
  // Luftwurzeln
  for (let i = 0; i < 6; i++) {
    const x = -0.5 + r() * 1.0;
    const z = -0.5 + r() * 1.0;
    rod(g, [x * 0.6, 4.5 + r() * 2, z * 0.6], [x, 0.02, z], 0.012, m.figBark, 5);
  }
  // Ast zum Set hin (−x), leicht nach vorn
  M(branchGeo("figBranch", [[-0.25, 2.55, 0.0], [-0.9, 2.62, -0.1], [-1.5, 2.5, -0.25], [-1.95, 2.48, -0.3]], 0.085, 0.035, 8), m.figBark, [0, 0, 0], undefined, g);
  return g;
}

/** Açaí-Palme: dünner Stamm mit Ringen, grüner Kronschaft, gefiederte Wedel */
function palm(m: JM, h: number) {
  const g = group();
  M(G.cyl(0.07, 0.1, h, 14), mat("#8a8272", { surf: "wood" }), [0, h / 2, 0], undefined, g);
  for (let y = 0.3; y < h - 0.2; y += 0.22) M(G.torus(0.085, 0.006, 4, 16), mat("#6e675b", { surf: "wood" }), [0, y, 0], [Math.PI / 2, 0, 0], g);
  M(G.cyl(0.08, 0.09, 1.0, 14), mat("#5b7a3a", { surf: "leaf" }), [0, h + 0.5, 0], undefined, g);
  const r = rng(9);
  const leaflet = G.plane(0.035, 0.62);
  for (let f = 0; f < 9; f++) {
    const yaw = (f / 9) * Math.PI * 2 + r() * 0.3;
    const up = 0.5 - r() * 0.5;
    const pts: V3[] = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const d = t * 2.4;
      const y = h + 1.0 + Math.sin(up) * d - t * t * 1.3;
      pts.push([Math.sin(yaw) * d, y, Math.cos(yaw) * d]);
    }
    M(tube(`palmRachis${f}`, pts, 0.014, 24), m.stem, [0, 0, 0], undefined, g);
    const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    for (let k = 2; k < 30; k++) {
      const t = k / 30;
      const c = curve.getPointAt(t);
      for (const s of [-1, 1]) {
        const lf = M(leaflet, m.green, [c.x, c.y - 0.28, c.z], undefined, g);
        lf.rotation.set(0.15 * s, yaw + s * 1.2, s * 0.25, "YXZ");
      }
    }
  }
  return g;
}

/** Helikonie: Fächer aus Paddelblättern, hängender Blütenstand aus roten Hochblättern mit gelben Spitzen */
function heliconia(m: JM, seed: number) {
  const g = group();
  const r = rng(seed);
  const geo = leafGeo("heli", 1.25, 0.34, oval, 0.25, 0.15);
  for (let i = 0; i < 7; i++) {
    const yaw = (i / 7) * Math.PI * 2 + r() * 0.5;
    leafOn(g, geo, m.heli, m.stem, [0, 0, 0], yaw, 1.05 - r() * 0.25, 0.9 + r() * 0.5);
  }
  const red = m.red;
  const yellow = mat("#e7c63a", { surf: "leaf" });
  for (let f = 0; f < 2; f++) {
    const a = f * 2.6 + 0.4;
    const top: V3 = [Math.sin(a) * 0.25, 1.55 + f * 0.2, Math.cos(a) * 0.25];
    rod(g, [0, 0, 0], top, 0.016, m.stem, 6);
    for (let k = 0; k < 7; k++) {
      const y = top[1] - 0.06 - k * 0.075;
      const s = k % 2 ? 1 : -1;
      M(G.cone(0.035, 0.16, 5), k > 4 ? yellow : red, [top[0] + s * 0.05, y, top[2]], [0, a, s * 1.1], g, { scale: [1, 1, 0.45] });
    }
    rod(g, top, [top[0], top[1] - 0.6, top[2]], 0.008, m.stem, 4);
  }
  return g;
}

/** Elefantenohr: Herzblätter an langen Stielen */
function elephantEar(m: JM, seed: number, s = 1) {
  const g = group();
  const r = rng(seed);
  const geo = leafGeo("ear", 0.85 * s, 0.75 * s, heart, 0.35 * s, 0.08);
  for (let i = 0; i < 5; i++) {
    const yaw = (i / 5) * Math.PI * 2 + r() * 0.6;
    leafOn(g, geo, m.ear, m.stem, [0, 0, 0], yaw, 0.9 - r() * 0.3, (0.8 + r() * 0.5) * s);
  }
  return g;
}

/** Bromelie: Rosette aus Riemenblättern, innen rot */
function bromeliad(p: THREE.Object3D, at: V3, s: number, m: JM) {
  const g = group(p, at);
  const geo = leafGeo("brom", 0.32 * s, 0.06 * s, strap, 0.12 * s, 0.25);
  for (let i = 0; i < 11; i++) {
    const yaw = (i / 11) * Math.PI * 2;
    const lf = M(geo, i % 3 ? m.brom : m.red, [0, 0, 0], undefined, g);
    lf.rotation.set(-0.9 + (i % 3) * 0.2, yaw, 0, "YXZ");
  }
  return g;
}

/** Liane: Röhre durch Punkte, unten dünner */
function liana(p: THREE.Object3D, key: string, pts: V3[], r0: number, m: JM) {
  M(branchGeo(`liana${key}`, pts, r0, r0 * 0.55, 6), m.liana, [0, 0, 0], undefined, p);
}

// ---------------------------------------------------------------------------
// Tiere und Requisiten
// ---------------------------------------------------------------------------

/** Hellroter Ara, sitzend (blickt nach +z), Füße bei y = 0 um eine Stange entlang x */
function macaw() {
  const g = group();
  const red = mat("#c41e23", { surf: "velvet" });
  const white = mat("#f1ece4", { surf: "velvet" });
  const tilt = group(g, [0, 0.02, 0]);
  tilt.rotation.x = 0.3;
  M(G.lathe("macawBody", [[0, 0], [0.045, 0.02], [0.07, 0.08], [0.075, 0.14], [0.066, 0.2], [0.05, 0.25], [0, 0.27]], 16), red, [0, 0, 0], undefined, tilt, { scale: [1, 1, 1.15] });
  const head = group(tilt, [0, 0.29, 0.03]);
  M(G.sph(0.056, 16, 12), red, [0, 0, 0], undefined, head);
  for (const s of [-1, 1]) {
    M(G.sph(0.032, 10, 8), white, [s * 0.04, -0.006, 0.025], undefined, head, { scale: [0.45, 1, 1] });
    M(G.sph(0.009, 8, 6), mat("#f2e6b4", { surf: "glass" }), [s * 0.05, 0.01, 0.03], undefined, head);
    M(G.sph(0.005, 6, 6), mat("#111111", { surf: "glass" }), [s * 0.056, 0.01, 0.031], undefined, head);
  }
  M(tube("macawBeak", [[0, 0.02, 0.045], [0, 0.015, 0.085], [0, -0.025, 0.095], [0, -0.05, 0.075]], 0.017, 14), mat("#efe5d2", { surf: "ceramic" }), [0, 0, 0], undefined, head);
  M(G.cone(0.018, 0.04, 10), mat("#1b1b1b", { surf: "plastic" }), [0, -0.035, 0.055], [2.3, 0, 0], head);
  // Flügel angelegt, Bild: rot, gelb, blau
  const wingGeo = G.custom("macawWing", () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.05, -0.08, 0.035, -0.32);
    s.lineTo(0.0, -0.36);
    s.quadraticCurveTo(-0.03, -0.15, 0, 0);
    const geo = new THREE.ShapeGeometry(s, 10);
    const uv = geo.attributes.uv;
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.03) / 0.08, 1 + p.getY(i) / 0.36);
    return geo;
  });
  const wm = mat("#ffffff", { map: wingTex(), surf: "velvet", side: THREE.DoubleSide });
  for (const s of [-1, 1]) M(wingGeo, wm, [s * 0.072, 0.23, -0.01], [0.15, s * 1.45, 0], tilt);
  // Schwanz: zwei lange Federn, rot mit blauer Spitze
  const tail = G.custom("macawTail", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.025, 0);
    s.lineTo(0.025, 0);
    s.lineTo(0.008, -0.48);
    s.lineTo(-0.008, -0.48);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  });
  M(tail, mat("#b81c22", { surf: "velvet", side: THREE.DoubleSide }), [0.01, 0.02, -0.05], [-0.35, 0, 0.04], g);
  M(tail, mat("#1f5fb4", { surf: "velvet", side: THREE.DoubleSide }), [-0.012, 0.0, -0.055], [-0.3, 0, -0.05], g, { scale: [0.8, 1.05, 1] });
  // Füße um die Stange
  for (const s of [-1, 1]) M(G.torus(0.026, 0.008, 6, 12, Math.PI * 1.3), mat("#5e5a56", { surf: "leather" }), [s * 0.035, -0.005, 0.0], [0, Math.PI / 2, 0], g);
  return g;
}

/** Kisten der Expedition: Karte, Kompass, Fernglas, Feldflasche, Laterne, Seil */
function expedition() {
  const g = group();
  g.add(model("wooden_crate_01", { scale: 0.95 }));
  const top = group(g, [0.05, 0.34, 0.03], 0.25);
  top.add(model("wooden_crate_01", { scale: 0.8 }));
  const y = 0.34 + 0.28;
  // Karte, an den Ecken leicht gewellt
  const mapGeo = G.custom("expMap", () => {
    const p = new THREE.PlaneGeometry(0.62, 0.44, 8, 6);
    p.rotateX(-Math.PI / 2);
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / 0.31;
      const z = pos.getZ(i) / 0.22;
      pos.setY(i, 0.012 * (x * x * x * x + z * z * z * z) + 0.004 * Math.sin(x * 4));
    }
    p.computeVertexNormals();
    return p;
  });
  M(mapGeo, mat("#ffffff", { map: mapTex(), surf: "paper", side: THREE.DoubleSide }), [0.02, y + 0.003, 0.03], [0, 0.18, 0], g);
  // Kompass auf der Karte
  const brass = mat("#b8913f", { surf: "gold" });
  M(G.cyl(0.045, 0.045, 0.018, 24), brass, [0.18, y + 0.02, 0.08], undefined, g);
  M(G.cyl(0.04, 0.04, 0.002, 24), mat("#f1ead6", { surf: "paper" }), [0.18, y + 0.03, 0.08], undefined, g);
  B(g, 0.004, 0.002, 0.06, mat("#b3261e"), 0.18, y + 0.031, 0.08, 0.5);
  M(G.torus(0.012, 0.003, 6, 12), brass, [0.18, y + 0.024, 0.128], [Math.PI / 2, 0, 0], g);
  // Fernglas
  const bino = group(g, [-0.17, y + 0.035, 0.12], 0.6);
  const black = mat("#1c1c1c", { surf: "rubber" });
  for (const s of [-1, 1]) {
    M(G.cyl(0.03, 0.034, 0.14, 16), black, [s * 0.04, 0, 0], [Math.PI / 2, 0, 0], bino);
    M(G.cyl(0.028, 0.028, 0.005, 16), mat("#3d5a6a", { surf: "glass" }), [s * 0.04, 0, 0.072], [Math.PI / 2, 0, 0], bino);
  }
  B(bino, 0.05, 0.02, 0.05, black, 0, 0.015, -0.02);
  // Feldflasche mit Stoffbezug und Riemen
  const can = group(g, [-0.56, 0, 0.18], 0.3);
  M(G.cyl(0.09, 0.09, 0.05, 20), mat("#6d6a4a", { surf: "linen" }), [0, 0.1, 0], [Math.PI / 2, 0, 0], can, { scale: [1, 1, 1.2] });
  M(G.cyl(0.015, 0.015, 0.03, 10), mat("#3a3a3a", { surf: "metal" }), [0, 0.2, 0], undefined, can);
  M(G.torus(0.13, 0.008, 4, 24, Math.PI), mat("#5a4630", { surf: "leather" }), [0, 0.1, 0], [0, 0, 0], can);
  // Seil, aufgeschossen
  for (let i = 0; i < 5; i++) M(G.torus(0.16 - i * 0.004, 0.012, 6, 28), mat("#c9b48a", { surf: "linen" }), [0.62, 0.012 + i * 0.022, 0.1], [Math.PI / 2, 0, i * 0.3], g);
  // Laterne
  g.add(model("Lantern_01", { x: -0.2, y: 0.34 + 0.28, z: -0.06, scale: 1.2 }));
  return g;
}

// ---------------------------------------------------------------------------
// Bach: Uferböschungen im Becken
// ---------------------------------------------------------------------------

/** Lauf des Bachs: Mitte und halbe Breite je Tiefe z (vorn mittig, hinten rechts wie auf dem Prospekt) */
const streamC = (z: number) => 0.4 + ((TZ - z) / 3.2) * 2.8;
const streamW = (z: number) => 1.6 + ((TZ - z) / 3.2) * 0.4;

function banksGeo() {
  return G.custom("jungleBanks", () => {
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
        const n = 0.03 * Math.sin(x * 2.1 + z * 1.3) + 0.02 * Math.sin(x * 5.3 - z * 3.1);
        let y = d < 0 ? -0.06 : Math.min(0.3, 0.02 + d * 0.45) + n * Math.min(1, d);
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
  return d < 0 ? -0.06 : Math.min(0.3, 0.02 + d * 0.45);
};

// ---------------------------------------------------------------------------
// Das Set
// ---------------------------------------------------------------------------

export function buildDschungel(k: SetKit): SetBuild {
  const deck = painted(jungleTex(3), 3, null, { surf: "stone" });
  const mud = painted(jungleTex(4), 3, null, { surf: "stone", color: "#8a8174" });
  const lf = (base: string, rib: string, kind: "parallel" | "arc" | "strap", seed: number) => mat("#ffffff", { map: leafTex(base, rib, kind, seed), surf: "leaf", side: THREE.DoubleSide });
  const m: JM = {
    bark: mat("#ffffff", { map: barkTex(3, "#8a8478"), surf: "wood" }),
    figBark: mat("#ffffff", { map: barkTex(4, "#9a9182"), surf: "wood" }),
    liana: mat("#5d4c35", { surf: "wood" }),
    stem: mat("#4f6a2c", { surf: "leaf" }),
    green: mat("#3f6b2a", { surf: "leaf", side: THREE.DoubleSide }),
    heli: lf("#3f7030", "#9fbf6a", "parallel", 1),
    ear: lf("#2f5f2a", "#a5c487", "arc", 2),
    mon: mat("#ffffff", { map: leafTex("#245a26", "#7fa95e", "arc", 3), surf: "leaf", side: THREE.DoubleSide }),
    brom: lf("#527a34", "#8fb060", "strap", 4),
    red: mat("#c22a36", { surf: "leaf", side: THREE.DoubleSide }),
    moss: mat("#4f6b2a", { surf: "velvet" }),
    wood: mat("#a07a52", { surf: "wood" }),
    rock: mat("#5e5b4e", { surf: "stone" }),
  };
  const Y = k.y;

  // Böschungen und Bachbett im Becken, Steine, bemooster Stamm quer über den Bach
  const banks = group();
  M(banksGeo(), mud, [0, 0, 0], undefined, banks);
  const r = rng(31);
  for (const [x, z, s] of [[1.15, -5.95, 0.3], [-0.55, -7.35, 0.38], [2.95, -7.8, 0.34], [-0.9, -5.85, 0.22], [2.0, -6.2, 0.2], [3.8, -7.1, 0.26]] as [number, number, number][])
    M(rockGeo(Math.round(s * 20) % 7), m.rock, [x, -0.02 + 0.25 * s * 0.6, z], [0, r() * 6, 0], banks, { scale: [s * 1.3, s * 0.6, s] });
  const log = group(banks, [0.3, 0.16, -6.55], -0.27);
  M(G.cyl(0.27, 0.3, 4.4, 18), m.bark, [0, 0, 0], [0, 0, Math.PI / 2], log);
  M(G.custom("jungleMoss", () => new THREE.CylinderGeometry(0.29, 0.32, 4.2, 18, 1, true, -Math.PI / 2, Math.PI)), m.moss, [0, 0.0, 0], [-Math.PI / 2, 0, Math.PI / 2], log);
  for (const s of [-1, 1]) M(G.circle(0.27, 18), m.wood, [s * 2.201, 0, 0], [0, (s * Math.PI) / 2, 0], log);
  for (const [x, a] of [[-0.9, 0.4], [-0.6, -0.2], [0.7, 0.9]] as [number, number][]) M(G.cyl(0.11, 0.11, 0.025, 18, false), mat("#d9a15a", { surf: "wood" }), [x, 0.05 + a * 0.04, 0.26], [0.08, 0, a * 0.1], log, { scale: [1, 1, 0.7] });
  k.add(banks, 0, 0, 0, { y: 0, meta: { vocab: "stream", block: false, noBlob: true } });

  // Bäume: Kapok links, Palme, Würgefeige rechts
  const cb = ceiba(m);
  bromeliad(cb, [0.45, 2.7, 0.45], 1.2, m);
  bromeliad(cb, [-0.2, 4.1, 0.55], 1.0, m);
  k.add(cb, -5.45, -4.1, 0, { meta: { vocab: "tree" } });
  k.add(palm(m, 7.0), -2.6, -4.95, 0, { meta: { vocab: "tree" } });
  const fig = strangler(m);
  bromeliad(fig, [0.0, 3.6, 0.4], 0.9, m);
  const monGeo = monsteraGeo(0.75);
  for (let i = 0; i < 7; i++) {
    const a = -1.2 + i * 0.55;
    const y = 0.8 + i * 0.45;
    leafOn(fig, monGeo, m.mon, m.stem, [Math.sin(a) * 0.35, y, Math.cos(a) * 0.35], a + 0.2, 0.3, 0.25);
  }
  k.add(fig, 5.35, -3.6, 0, { meta: { vocab: "tree" } });
  const bird = macaw();
  k.add(bird, 3.42, -3.92, 0.35, { y: Y + 2.48 + 0.035, meta: { vocab: "parrot", block: false, noBlob: true } });

  // Hängematte vom Kapok zur Palme
  const A = new THREE.Vector3(-4.86, Y + 1.85, -4.27);
  const Bp = new THREE.Vector3(-2.7, Y + 1.75, -4.93);
  const ham = group();
  const dirH = Bp.clone().sub(A).normalize();
  const side = new THREE.Vector3(-dirH.z, 0, dirH.x);
  const P = (t: number, s: number) => {
    const c = A.clone().lerp(Bp, t);
    const sag = Math.sin(Math.PI * t);
    c.y -= 1.05 * Math.pow(sag, 0.8);
    const w = 0.5 * Math.pow(sag, 0.55);
    c.addScaledVector(side, s * w);
    c.y += 0.16 * s * s * sag;
    return c;
  };
  const hamGeo = G.custom("hammock", () => {
    const nu = 24;
    const nv = 8;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const t = 0.12 + (i / nu) * 0.76;
        const p = P(t, j / (nv / 2) - 1);
        pos.push(p.x, p.y, p.z);
        uv.push(j / nv, i / nu);
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = i * (nv + 1) + j;
        idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
  const stripes = canvasTex(256, 64, (c, w, h) => {
    const cols = ["#c8442c", "#e7a33a", "#2f6f8a", "#efe3c8", "#c8442c", "#3f7a4a", "#e7a33a", "#efe3c8"];
    const bw = w / cols.length;
    cols.forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect(i * bw, 0, bw + 1, h);
    });
    c.fillStyle = "rgba(0,0,0,0.12)";
    for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
  });
  M(hamGeo, mat("#ffffff", { map: stripes, surf: "linen", side: THREE.DoubleSide }), [0, 0, 0], undefined, ham);
  const cord = mat("#e3d8bf", { surf: "linen" });
  for (const t0 of [0.12, 0.88]) {
    const ring = A.clone().lerp(Bp, t0 < 0.5 ? 0.04 : 0.96);
    ring.y -= 0.12;
    for (let j = 0; j <= 8; j++) {
      const p = P(t0, j / 4 - 1);
      rod(ham, [ring.x, ring.y, ring.z], [p.x, p.y, p.z], 0.004, cord, 4);
    }
    const anchor = t0 < 0.5 ? A : Bp;
    rod(ham, [ring.x, ring.y, ring.z], [anchor.x, anchor.y, anchor.z], 0.01, cord, 6);
  }
  M(G.torus(0.6, 0.015, 6, 28), cord, [-5.45, Y + 1.85, -4.1], [Math.PI / 2, 0, 0], ham);
  M(G.torus(0.105, 0.015, 6, 20), cord, [-2.6, Y + 1.75, -4.95], [Math.PI / 2, 0, 0], ham);
  k.add(ham, 0, 0, 0, { y: 0, meta: { vocab: "hammock", block: false, noBlob: true } });

  // Lianen: Schleife vom Kapok, hängende Stränge, eine hoch quer über das Set
  const lian = group();
  liana(lian, "loop", [[-4.9, 8.0, -3.9], [-4.3, 4.6, -3.3], [-3.7, 3.4, -3.0], [-3.1, 4.4, -3.2], [-2.8, 8.0, -3.6]], 0.05, m);
  liana(lian, "hangL", [[-5.0, 8.0, -3.5], [-4.6, 5.5, -3.0], [-4.75, 2.0, -2.7], [-4.5, 0.32, -2.6]], 0.035, m);
  liana(lian, "hangR", [[4.6, 8.0, -3.1], [4.3, 5.2, -2.8], [4.4, 2.4, -2.6], [4.15, 0.32, -2.3]], 0.04, m);
  liana(lian, "span", [[-4.6, 7.8, -4.6], [-1.5, 6.0, -4.7], [1.5, 5.9, -4.6], [4.8, 7.6, -4.2]], 0.045, m);
  liana(lian, "drop", [[1.0, 6.0, -4.65], [1.1, 4.9, -4.6], [0.95, 4.2, -4.55]], 0.02, m);
  k.add(lian, 0, 0, 0, { y: 0, meta: { vocab: "liana", block: false, noBlob: true } });

  // Unterwuchs: Helikonien, Elefantenohren, Farne, Calatheen
  k.add(heliconia(m, 1), 3.35, -4.95, 0.3, { meta: { vocab: "plant" } });
  k.add(heliconia(m, 2), -1.55, -5.15, 1.4, { meta: { vocab: "plant" } });
  k.add(elephantEar(m, 3, 1.15), -4.05, -2.15, 0.5, { meta: { vocab: "leaf" } });
  k.add(elephantEar(m, 4, 1.0), 4.55, -2.05, 2.0, { meta: { vocab: "leaf" } });
  k.add(elephantEar(m, 5, 0.9), 5.6, -6.1, 1.0, { y: bankY(5.6, -6.1), meta: { vocab: "leaf", block: false } });
  const ferns: [number, number, number, number][] = [
    [-3.6, -5.2, 1.6, 1],
    [2.35, -5.15, 1.4, 2],
    [-6.5, -4.9, 1.7, 3],
    [6.6, -4.6, 1.6, 0],
    [-4.6, -6.25, 1.5, 1],
    [-6.3, -6.0, 1.6, 2],
    [6.2, -6.4, 1.5, 3],
    [-3.4, -7.4, 1.4, 0],
  ];
  ferns.forEach(([x, z, s, part], i) => {
    const y = z < TZ ? bankY(x, z) : Y;
    k.add(model("fern_02", { part, scale: s, ry: i * 1.3 }), x, z, 0, { y, meta: { vocab: "fern", block: false, noBlob: true } });
  });
  for (const [x, z, part, s] of [[-2.25, -2.4, 0, 1.4], [2.05, -2.0, 1, 1.5], [-6.2, -2.6, 2, 1.6], [6.3, -2.2, 0, 1.5]] as [number, number, number, number][])
    k.add(model("calathea_orbifolia_01", { part, scale: s }), x, z, r() * 6, { meta: { vocab: "plant", block: false } });

  // Expedition vorn rechts
  k.add(expedition(), 2.8, -2.75, -0.35, { meta: { vocab: "crate" } });

  const things: [number, number, number][] = [
    [-5.45, -4.1, 1.9],
    [5.35, -3.6, 0.75],
    [-2.6, -4.95, 0.15],
    [3.35, -4.95, 0.45],
    [-1.55, -5.15, 0.45],
    [-4.05, -2.15, 0.5],
    [4.55, -2.05, 0.45],
    [2.8, -2.75, 0.55],
    [-2.25, -2.4, 0.3],
    [2.05, -2.0, 0.3],
    [-3.6, -5.2, 0.4],
    [2.35, -5.15, 0.4],
  ];
  const hamDist = (x: number, z: number) => {
    const ax = A.x;
    const az = A.z;
    const bx = Bp.x - ax;
    const bz = Bp.z - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
    return Math.hypot(x - ax - bx * t, z - az - bz * t);
  };
  const stand = (x: number, z: number) => x > -6.2 && x < 5.9 && hamDist(x, z) > 0.55 && things.every(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) > tr + 0.3);
  return {
    deck,
    tank: { open: true, water: { y: WATER, deep: "#3a3a24", amp: 0.02 } },
    stand,
    marks: [[-1.2, -3.9], [1.2, -4.1], [0.3, -4.7], [-0.8, -2.8], [1.4, -3.2]],
  };
}
