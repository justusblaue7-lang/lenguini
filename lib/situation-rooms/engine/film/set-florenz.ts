import * as THREE from "three";
import { B, G, M, group, mat, rod } from "../kit";
import { model } from "../models";
import { scanSurface } from "../surfaces";
import { canvasTex, rng } from "../textures";
import { cup } from "../props";
import type { SetBuild, SetKit } from "./sets";
import { archBand, flatBack, gableGeo, hipRoof, intonacoTex, molding, wallGeo, wallShape, type Mat } from "./parts";

/**
 * Florenz: Dachterrasse eines Palazzo, gebaut im Studio. Cotto-Boden, eine Balustrade aus Pietra
 * serena mit doppelt gebauchten Balustern, dahinter im Becken des Podests die Nachbardächer aus
 * Mönch-und-Nonne-Ziegeln (Schornsteine mit Ziegelhauben, eine Altana), darüber der Prospekt mit
 * Dom und Campanile. Links die Hauswand des Palazzo (ockerfarbener Putz, Sockel aus Pietra forte,
 * Fenstertür mit grünen Läden, Wappen mit der Lilie, Laterne, Wandbrunnen mit Löwenkopf, hölzernes
 * Traufgesims), rechts eine Loggia im Stil Brunelleschis (Säule mit Kämpferblock, Rundbögen, ein
 * Medaillon in glasierter Terrakotta). Zitronenbäume in Impruneta-Töpfen, Geranien auf der Brüstung.
 * Von hinten: Sperrholz, Latten, Stützen und Sandsäcke.
 */

interface FM {
  serena: Mat;
  forte: Mat;
  ochre: Mat;
  white: Mat;
  walnut: Mat;
  beam: Mat;
  pianelle: Mat;
  coppi: Mat;
  iron: Mat;
  copper: Mat;
  glass: Mat;
  shutter: Mat;
  terracotta: Mat;
  leaf: Mat;
  lemon: Mat;
  red: Mat;
  marble: Mat;
  linen: Mat;
  water: Mat;
  cotto: Mat;
}

/** Lamellenladen (Persiana) in Florentiner Grün */
function louverTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = "#2f4a36";
    g.fillRect(0, 0, w, h);
    for (let y = 22; y < h - 22; y += 11) {
      g.fillStyle = "rgba(0,0,0,0.42)";
      g.fillRect(18, y, w - 36, 3);
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.fillRect(18, y + 3, w - 36, 2);
    }
    g.strokeStyle = "rgba(0,0,0,0.5)";
    g.lineWidth = 4;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "rgba(0,0,0,0.3)";
    g.fillRect(14, h * 0.5 - 4, w - 28, 8);
  });
}

/** Glasierte Terrakotta (Della Robbia): Fruchtkranz, blauer Grund, weiße Lilie */
function tondoTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(7);
    const cx = w / 2;
    const cy = h / 2;
    g.fillStyle = "#f1ecdf";
    g.fillRect(0, 0, w, h);
    // Kranz: Blätter, Zitronen, Trauben, Zapfen
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const rr = 205 + (r() - 0.5) * 30;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      const k = i % 6;
      g.fillStyle = k < 3 ? ["#3f7a3a", "#2e6232", "#5a8f45"][k] : k === 3 ? "#e5c13a" : k === 4 ? "#5b3a7a" : "#8a5a2a";
      g.beginPath();
      g.ellipse(x, y, k < 3 ? 26 : 17, k < 3 ? 12 : 16, a + Math.PI / 2, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "#e9e3d3";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(cx, cy, 178, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#2b56a6";
    g.beginPath();
    g.arc(cx, cy, 175, 0, Math.PI * 2);
    g.fill();
    // weiße Lilie im Relief
    g.save();
    g.translate(cx, cy + 10);
    g.scale(1.25, 1.25);
    g.fillStyle = "#f6f2ea";
    g.shadowColor = "rgba(0,0,0,0.35)";
    g.shadowBlur = 6;
    g.shadowOffsetY = 3;
    giglioPath(g);
    g.fill();
    g.restore();
  });
}

/** Florentiner Lilie (Giglio bottonato) als Pfad, Höhe ~240 px um (0, 0) */
function giglioPath(g: CanvasRenderingContext2D) {
  g.beginPath();
  // Mittelblatt
  g.moveTo(0, -120);
  g.quadraticCurveTo(30, -60, 22, 0);
  g.lineTo(-22, 0);
  g.quadraticCurveTo(-30, -60, 0, -120);
  for (const s of [-1, 1]) {
    // Seitenblatt, oben eingerollt
    g.moveTo(s * 18, 8);
    g.bezierCurveTo(s * 60, 0, s * 100, -40, s * 85, -85);
    g.bezierCurveTo(s * 82, -100, s * 64, -100, s * 70, -80);
    g.bezierCurveTo(s * 76, -45, s * 46, -16, s * 14, -2);
    // Staubgefäß mit Knopf
    g.moveTo(s * 14, -4);
    g.lineTo(s * 46, -66);
    g.lineTo(s * 52, -62);
    g.lineTo(s * 22, -2);
    g.moveTo(s * 60, -76);
    g.arc(s * 49, -76, 11, 0, Math.PI * 2);
    // unteres Blatt
    g.moveTo(s * 14, 30);
    g.bezierCurveTo(s * 40, 40, s * 60, 70, s * 50, 110);
    g.bezierCurveTo(s * 40, 100, s * 30, 66, 0, 50);
  }
  // Band
  g.rect(-46, 4, 92, 22);
  g.moveTo(-12, 30);
  g.lineTo(12, 30);
  g.lineTo(0, 78);
}

/** Dieselbe Lilie als Körper (für das Wappen), Höhe ~h */
function giglioGeo(h: number) {
  return G.custom(`giglio${h}`, () => {
    const k = h / 240;
    const P = (x: number, y: number) => new THREE.Vector2(x * k, -y * k);
    const shapes: THREE.Shape[] = [];
    const mid = new THREE.Shape();
    mid.moveTo(P(0, -120).x, P(0, -120).y);
    mid.quadraticCurveTo(P(30, -60).x, P(30, -60).y, P(22, 0).x, P(22, 0).y);
    mid.lineTo(P(-22, 0).x, P(-22, 0).y);
    mid.quadraticCurveTo(P(-30, -60).x, P(-30, -60).y, P(0, -120).x, P(0, -120).y);
    shapes.push(mid);
    for (const s of [-1, 1]) {
      const side = new THREE.Shape();
      const pts: [number, number][][] = [
        [[s * 18, 8]],
        [[s * 60, 0], [s * 100, -40], [s * 85, -85]],
        [[s * 82, -100], [s * 64, -100], [s * 70, -80]],
        [[s * 76, -45], [s * 46, -16], [s * 14, -2]],
      ];
      side.moveTo(P(...pts[0][0]).x, P(...pts[0][0]).y);
      for (const c of pts.slice(1)) side.bezierCurveTo(P(...c[0]).x, P(...c[0]).y, P(...c[1]).x, P(...c[1]).y, P(...c[2]).x, P(...c[2]).y);
      shapes.push(side);
      const st = new THREE.Shape([P(s * 14, -4), P(s * 46, -66), P(s * 53, -62), P(s * 22, -2)]);
      shapes.push(st);
      const bud = new THREE.Shape();
      bud.absarc(P(s * 49, -76).x, P(s * 49, -76).y, 11 * k, 0, Math.PI * 2, false);
      shapes.push(bud);
      const low = new THREE.Shape();
      low.moveTo(P(s * 14, 30).x, P(s * 14, 30).y);
      low.bezierCurveTo(P(s * 40, 40).x, P(s * 40, 40).y, P(s * 60, 70).x, P(s * 60, 70).y, P(s * 50, 110).x, P(s * 50, 110).y);
      low.bezierCurveTo(P(s * 40, 100).x, P(s * 40, 100).y, P(s * 30, 66).x, P(s * 30, 66).y, P(0, 50).x, P(0, 50).y);
      shapes.push(low);
    }
    shapes.push(new THREE.Shape([P(-46, 4), P(46, 4), P(46, 26), P(-46, 26)]));
    shapes.push(new THREE.Shape([P(-12, 30), P(12, 30), P(0, 78)]));
    return new THREE.ExtrudeGeometry(shapes, { depth: 0.014, bevelEnabled: false, curveSegments: 10 });
  });
}

/** Boden mit UVs in Metern (Cotto der Loggia) */
function floorGeo(w: number, d: number) {
  return G.custom(`ffl${w},${d}`, () => {
    const g = new THREE.PlaneGeometry(w, d);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
    g.rotateX(-Math.PI / 2);
    return g;
  });
}

// ---------------------------------------------------------------------------
// Balustrade
// ---------------------------------------------------------------------------

/** Balustrade aus Pietra serena entlang x, Vorderseite +z, unten mittig: Sockel, Pfeiler, Baluster, Handlauf */
function balustrade(len: number, m: FM) {
  const g = group();
  const s = m.serena;
  B(g, len, 0.16, 0.38, s, 0, 0, 0);
  B(g, len, 0.04, 0.3, s, 0, 0.16, 0);
  const bays = Math.max(1, Math.round(len / 2.2));
  const pier = 0.32;
  const span = (len - pier) / bays;
  // doppelt gebauchter Baluster (Florentiner Form), 0,61 m
  const prof: [number, number][] = [
    [0, 0], [0.075, 0], [0.075, 0.025], [0.062, 0.035], [0.058, 0.06], [0.045, 0.08], [0.05, 0.1], [0.072, 0.155], [0.079, 0.185], [0.072, 0.215], [0.048, 0.265],
    [0.036, 0.29], [0.03, 0.305], [0.036, 0.32], [0.048, 0.345], [0.072, 0.395], [0.079, 0.425], [0.072, 0.455], [0.05, 0.51], [0.045, 0.53], [0.058, 0.55],
    [0.062, 0.575], [0.075, 0.585], [0.075, 0.61], [0, 0.61],
  ];
  const bal = G.lathe("balaustro", prof, 16);
  for (let i = 0; i <= bays; i++) {
    const x = -len / 2 + pier / 2 + i * span;
    B(g, pier, 0.66, pier, s, x, 0.2, 0);
    B(g, pier + 0.05, 0.04, pier + 0.05, s, x, 0.2, 0);
    if (i === bays) break;
    const x0 = x + pier / 2;
    const x1 = x + span - pier / 2;
    const n = Math.max(1, Math.round((x1 - x0) / 0.2));
    for (let k = 0; k < n; k++) {
      const bx = x0 + ((k + 0.5) * (x1 - x0)) / n;
      B(g, 0.15, 0.025, 0.15, s, bx, 0.2, 0);
      M(bal, s, [bx, 0.225, 0], undefined, g);
      B(g, 0.15, 0.025, 0.15, s, bx, 0.835, 0);
    }
  }
  const rail: [number, number][] = [
    [-0.17, 0], [0.17, 0], [0.17, 0.025], [0.195, 0.045], [0.2, 0.075], [0.18, 0.1], [0.15, 0.115], [-0.15, 0.115], [-0.18, 0.1], [-0.2, 0.075], [-0.195, 0.045], [-0.17, 0.025],
  ];
  M(molding("cimasa", rail, len + 0.06), s, [0, 0.86, 0], undefined, g);
  return g;
}

// ---------------------------------------------------------------------------
// Kleinteile
// ---------------------------------------------------------------------------

/** Impruneta-Topf (Conca) mit Girlanden */
function conca(m: FM, s = 1) {
  const g = group();
  const prof: [number, number][] = [[0, 0], [0.2, 0], [0.215, 0.03], [0.25, 0.1], [0.3, 0.3], [0.33, 0.42], [0.36, 0.455], [0.372, 0.5], [0.345, 0.52], [0.325, 0.5], [0, 0.49]];
  M(G.lathe("conca", prof.map(([r, y]) => [r * s, y * s] as [number, number]), 32), m.terracotta, [0, 0, 0], undefined, g);
  // Girlanden und Rosetten
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const r0 = 0.322 * s;
    const sw = M(G.torus(0.1 * s, 0.018 * s, 6, 14, Math.PI), m.terracotta, [Math.cos(a) * r0, 0.37 * s, Math.sin(a) * r0], undefined, g);
    sw.rotation.set(Math.PI, -a + Math.PI / 2, 0, "YXZ");
    const ra = a + Math.PI / 6;
    M(G.sph(0.026 * s, 10, 8), m.terracotta, [Math.cos(ra) * (r0 + 0.01), 0.37 * s, Math.sin(ra) * (r0 + 0.01)], undefined, g);
  }
  M(G.cyl(0.32 * s, 0.32 * s, 0.02, 24), mat("#3b2c22", { surf: "teddy" }), [0, 0.47 * s, 0], undefined, g);
  return g;
}

/** Zitronenbaum im Impruneta-Topf */
function lemonTree(seed: number, m: FM) {
  const g = group();
  g.add(conca(m, 1.05));
  const r = rng(seed);
  rod(g, [0, 0.48, 0], [0.03, 1.2, 0.02], 0.035, mat("#6a5a48", { surf: "beam" }), 8);
  const crown: [number, number, number][] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + r();
    const p: [number, number, number] = [Math.cos(a) * (0.2 + r() * 0.1), 1.32 + r() * 0.36, Math.sin(a) * (0.2 + r() * 0.1)];
    crown.push(p);
    M(G.sph(0.23 + r() * 0.07, 14, 10), m.leaf, p, undefined, g, { scale: [1, 0.86, 1] });
  }
  M(G.sph(0.3, 14, 10), m.leaf, [0, 1.52, 0], undefined, g);
  for (let i = 0; i < 16; i++) {
    const c = crown[i % crown.length];
    const a = r() * Math.PI * 2;
    M(G.sph(0.043, 10, 8), m.lemon, [c[0] + Math.cos(a) * 0.21, c[1] - 0.05 + (r() - 0.5) * 0.2, c[2] + Math.sin(a) * 0.21], undefined, g, { scale: [1, 1.28, 1] });
  }
  return g;
}

/** Geranien im kleinen Terrakottatopf */
function geranium(seed: number, m: FM, s = 1) {
  const g = group();
  const r = rng(seed);
  M(G.lathe("geratopf", [[0, 0], [0.08, 0], [0.11, 0.15], [0.12, 0.17], [0, 0.16]], 20), m.terracotta, [0, 0, 0], undefined, g, { scale: [s, s, s] });
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2;
    M(G.sph(0.07, 10, 8), m.leaf, [Math.cos(a) * 0.07 * s, 0.2 * s + r() * 0.05, Math.sin(a) * 0.07 * s], undefined, g, { scale: [s, 0.7 * s, s] });
  }
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2;
    M(G.sph(0.032, 8, 6), m.red, [Math.cos(a) * 0.08 * s, (0.27 + r() * 0.07) * s, Math.sin(a) * 0.08 * s], undefined, g, { scale: [s, s, s] });
  }
  return g;
}

/** Laterne an der Wand: Ausleger mit Schnecke, sechseckiges Gehäuse. Ursprung am Wandanschluss. */
function lanterna(m: FM, bulb: Mat) {
  const g = group();
  const i = m.iron;
  B(g, 0.11, 0.26, 0.02, i, 0, -0.2, 0.01);
  rod(g, [0, 0, 0.02], [0, 0, 0.54], 0.014, i, 8);
  rod(g, [0, -0.19, 0.02], [0, -0.01, 0.38], 0.01, i, 6);
  M(G.torus(0.065, 0.007, 6, 20, Math.PI * 1.5), i, [0, -0.075, 0.17], [0, Math.PI / 2, 0], g);
  M(G.torus(0.04, 0.006, 6, 16, Math.PI * 1.5), i, [0, 0.045, 0.42], [0, Math.PI / 2, 0.8], g);
  rod(g, [0, 0, 0.52], [0, -0.07, 0.52], 0.006, i, 6);
  const L = group(g, [0, -0.09, 0.52]);
  M(G.cone(0.13, 0.12, 6), i, [0, -0.0, 0], undefined, L);
  M(G.sph(0.02, 10, 8), i, [0, 0.08, 0], undefined, L);
  M(G.cyl(0.1, 0.1, 0.02, 6), i, [0, -0.07, 0], undefined, L);
  M(G.cyl(0.094, 0.07, 0.26, 6), bulb, [0, -0.21, 0], undefined, L);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    rod(L, [Math.sin(a) * 0.098, -0.08, Math.cos(a) * 0.098], [Math.sin(a) * 0.072, -0.34, Math.cos(a) * 0.072], 0.005, i, 4);
  }
  M(G.cone(0.075, 0.1, 6), i, [0, -0.39, 0], [Math.PI, 0, 0], L);
  M(G.sph(0.016, 8, 6), i, [0, -0.45, 0], undefined, L);
  return g;
}

/** Wappen: Kartusche aus Pietra serena, weißes Feld, rote Lilie. Ursprung Mitte, Vorderseite +z. */
function stemma(m: FM) {
  const g = group();
  const outline = (k: number) => {
    const s = new THREE.Shape();
    s.moveTo(-0.3 * k, 0.38 * k);
    s.quadraticCurveTo(-0.15 * k, 0.28 * k, 0, 0.36 * k);
    s.quadraticCurveTo(0.15 * k, 0.28 * k, 0.3 * k, 0.38 * k);
    s.lineTo(0.27 * k, 0.04 * k);
    s.quadraticCurveTo(0.24 * k, -0.28 * k, 0, -0.42 * k);
    s.quadraticCurveTo(-0.24 * k, -0.28 * k, -0.27 * k, 0.04 * k);
    s.closePath();
    return s;
  };
  const ext = (key: string, sh: THREE.Shape, d: number) => G.custom(key, () => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 16 }));
  M(ext("stemma-k", outline(1.2), 0.04), m.serena, [0, 0, 0], undefined, g);
  M(ext("stemma-f", outline(1.0), 0.05), m.marble, [0, 0, 0.0], undefined, g);
  M(giglioGeo(0.5), m.red, [0, -0.02, 0.066], undefined, g);
  // Voluten der Kartusche
  for (const s of [-1, 1]) {
    M(G.torus(0.06, 0.016, 8, 20, Math.PI * 1.6), m.serena, [s * 0.36, 0.38, 0.03], [0, 0, s > 0 ? 0 : Math.PI], g);
    M(G.torus(0.05, 0.014, 8, 20, Math.PI * 1.5), m.serena, [s * 0.32, -0.12, 0.03], [0, 0, s > 0 ? -1.2 : Math.PI + 1.2], g);
  }
  return g;
}

/** Wandbrunnen: Ädikula aus Pietra serena, Löwenkopf, halbrundes Becken. Ursprung unten an der Wand. */
function fontanella(m: FM) {
  const g = group();
  const s = m.serena;
  B(g, 0.92, 0.08, 0.56, s, 0, 0, 0.27);
  B(g, 0.5, 0.3, 0.3, s, 0, 0.08, 0.17);
  M(G.custom("vasca", () => new THREE.CylinderGeometry(0.42, 0.33, 0.3, 32, 1, true, -Math.PI / 2, Math.PI)), s, [0, 0.53, 0.02], undefined, g);
  M(G.torus(0.415, 0.022, 6, 24, Math.PI), s, [0, 0.68, 0.02], [Math.PI / 2, 0, 0], g);
  M(G.custom("vasca-w", () => new THREE.CircleGeometry(0.39, 32, Math.PI, Math.PI).rotateX(-Math.PI / 2)), m.water, [0, 0.64, 0.025], undefined, g);
  B(g, 0.84, 0.035, 0.03, s, 0, 0.67, 0.02);
  B(g, 0.76, 1.32, 0.05, s, 0, 0.68, 0.025);
  for (const x of [-0.34, 0.34]) B(g, 0.09, 1.32, 0.08, s, x, 0.68, 0.04);
  B(g, 0.92, 0.07, 0.13, s, 0, 2.0, 0.065);
  M(G.custom("lunetta", () => new THREE.ExtrudeGeometry(new THREE.Shape().absarc(0, 0, 0.36, 0, Math.PI, false), { depth: 0.05, bevelEnabled: false, curveSegments: 24 })), s, [0, 2.07, 0], undefined, g);
  M(archBand(0.36, 0.05, 0.07), s, [0, 2.07, 0.035], undefined, g);
  const lion = model("lion_head", { scale: 0.62 });
  lion.position.set(0, 1.0, 0.06);
  g.add(lion);
  rod(g, [0, 1.12, 0.17], [0, 1.09, 0.25], 0.012, mat("#c9a35a"), 8);
  M(G.cyl(0.007, 0.012, 0.44, 8), m.water, [0, 0.86, 0.255], undefined, g, { soft: true });
  return g;
}

/** Espressokanne (achteckig) */
function moka(m: FM) {
  const g = group();
  const al = mat("#bfc1c2", { surf: "metal" });
  M(G.cyl(0.04, 0.05, 0.08, 8), al, [0, 0.04, 0], undefined, g);
  M(G.cyl(0.03, 0.03, 0.012, 8), al, [0, 0.086, 0], undefined, g);
  M(G.cyl(0.045, 0.032, 0.09, 8), al, [0, 0.137, 0], undefined, g);
  M(G.cone(0.046, 0.03, 8), al, [0, 0.197, 0], undefined, g);
  M(G.sph(0.008, 8, 6), m.iron, [0, 0.215, 0], undefined, g);
  rod(g, [-0.045, 0.17, 0], [-0.085, 0.16, 0], 0.008, m.iron, 6);
  rod(g, [-0.085, 0.16, 0], [-0.07, 0.1, 0], 0.008, m.iron, 6);
  M(G.cone(0.012, 0.03, 6), al, [0.05, 0.17, 0], [0, 0, -1.2], g);
  return g;
}

// ---------------------------------------------------------------------------
// Hauswand des Palazzo (linker Flügel)
// ---------------------------------------------------------------------------

function palazzo(m: FM, bulb: Mat) {
  const g = group();
  const W = 4.2;
  const H = 5.3;
  const D = 0.3;
  const door = { x: -0.45, w: 1.2, y0: 0.1, y1: 2.7 };
  const win = { x: -0.45, w: 0.92, y0: 3.45, y1: 4.65 };
  M(wallGeo("palazzo", wallShape(W, H, [door, win]), D), m.ochre, [0, 0, 0], undefined, g);
  // Sockel aus Pietra forte neben den Läden
  B(g, 0.27, 0.5, 0.07, m.forte, -1.965, 0, 0.035);
  B(g, 1.15, 0.5, 0.07, m.forte, 1.525, 0, 0.035);
  // Fenstertür: Gewände, Sturz, Gesims, Schwelle
  const jw = 0.16;
  for (const sx of [-1, 1]) B(g, jw, door.y1 - door.y0 + 0.02, 0.12, m.serena, door.x + sx * (door.w / 2 + jw / 2), door.y0 - 0.02, 0.0);
  B(g, door.w + 2 * jw, 0.2, 0.12, m.serena, door.x, door.y1, 0.0);
  B(g, door.w + 2 * jw + 0.1, 0.035, 0.15, m.serena, door.x, door.y1 + 0.2, 0.015);
  B(g, door.w + 2 * jw + 0.2, 0.06, 0.19, m.serena, door.x, door.y1 + 0.235, 0.035);
  B(g, door.w + 0.12, 0.1, 0.42, m.serena, door.x, 0, 0.06);
  // Türflügel: Nussbaum, Glasfelder, Füllung unten
  const lw = door.w / 2;
  const dh = door.y1 - door.y0;
  for (const sx of [-1, 1]) {
    const lg = group(g, [door.x + (sx * lw) / 2, door.y0, -0.18]);
    B(lg, lw - 0.01, dh, 0.05, m.walnut, 0, 0, 0);
    B(lg, lw - 0.13, 0.42, 0.02, m.walnut, 0, 0.12, 0.03);
    for (let k = 0; k < 3; k++) B(lg, lw - 0.15, 0.5, 0.012, m.glass, 0, 0.66 + k * 0.6, 0.026);
    B(lg, 0.02, dh, 0.03, m.walnut, (-sx * (lw - 0.01)) / 2, 0, 0.03);
  }
  B(g, 0.03, 0.12, 0.03, mat("#c9a35a"), door.x + 0.07, 1.25, -0.13);
  // Läden offen an der Wand
  const lou = louverTex();
  const shut = mat("#ffffff", { map: lou, surf: "paint" });
  for (const sx of [-1, 1]) B(g, 0.6, dh, 0.04, shut, door.x + sx * (door.w / 2 + jw + 0.31), door.y0, 0.025);
  // Fenster darüber: Gewände, Bank auf Konsolen, Sturz mit Gesims, Laden, Vorhang
  for (const sx of [-1, 1]) B(g, 0.14, win.y1 - win.y0, 0.1, m.serena, win.x + sx * (win.w / 2 + 0.07), win.y0, 0.0);
  B(g, win.w + 0.28, 0.16, 0.1, m.serena, win.x, win.y1, 0.0);
  B(g, win.w + 0.44, 0.05, 0.16, m.serena, win.x, win.y1 + 0.16, 0.02);
  B(g, win.w + 0.36, 0.07, 0.2, m.serena, win.x, win.y0 - 0.07, 0.05);
  for (const sx of [-1, 1]) B(g, 0.08, 0.14, 0.13, m.serena, win.x + sx * (win.w / 2 - 0.02), win.y0 - 0.21, 0.05);
  B(g, win.w, win.y1 - win.y0, 0.012, m.glass, win.x, win.y0, -0.16);
  B(g, 0.04, win.y1 - win.y0, 0.04, m.walnut, win.x, win.y0, -0.15);
  B(g, win.w, 0.04, 0.04, m.walnut, win.x, (win.y0 + win.y1) / 2, -0.15);
  B(g, win.w * 0.55, (win.y1 - win.y0) * 0.85, 0.01, m.linen, win.x - win.w * 0.2, win.y0 + 0.1, -0.2);
  B(g, 0.47, win.y1 - win.y0, 0.04, shut, win.x - (win.w / 2 + 0.14 + 0.25), win.y0, 0.025);
  const half = group(g, [win.x + win.w / 2 + 0.07, win.y0, 0.06]);
  half.rotation.y = 1.9;
  B(half, 0.47, win.y1 - win.y0, 0.04, shut, -0.235, 0, 0);
  // Wappen an der Ecke, Laterne, Wandbrunnen, Ringe
  const st = stemma(m);
  st.position.set(1.42, 3.15, 0.0);
  g.add(st);
  const lan = lanterna(m, bulb);
  lan.position.set(0.78, 3.05, 0.0);
  g.add(lan);
  const fo = fontanella(m);
  fo.position.set(1.42, 0, 0);
  g.add(fo);
  // Traufgesims (Gronda): Sparren, Terrakotta-Pianelle, Dach, Rinne, Fallrohr
  const ng = Math.round(W / 0.4);
  for (let i = 0; i <= ng; i++) {
    const x = -W / 2 + 0.05 + (i * (W - 0.1)) / ng;
    B(g, 0.075, 0.1, 0.74, m.beam, x, H - 0.1, 0.35);
  }
  B(g, W + 0.2, 0.03, 0.76, m.pianelle, 0, H, 0.36);
  M(hipRoof(W + 0.3, 3.3, 0.32, true), m.coppi, [0, H + 0.03, -0.92], undefined, g);
  M(G.custom("gronda-rinne", () => new THREE.CylinderGeometry(0.06, 0.06, 1, 14, 1, true, 0, Math.PI)), m.copper, [0, H + 0.02, 0.74], [0, 0, Math.PI / 2], g, { scale: [1, W + 0.3, 1] });
  rod(g, [-1.95, H, 0.74], [-1.95, H - 0.35, 0.12], 0.045, m.copper, 10);
  rod(g, [-1.95, H - 0.35, 0.12], [-1.95, 0.05, 0.12], 0.045, m.copper, 10);
  for (const y of [1.2, 2.6, 4.0]) B(g, 0.05, 0.03, 0.12, m.iron, -1.95, y, 0.06);
  // Geranien an der Tür
  for (const [x, z, sd] of [[door.x - 0.95, 0.35, 3], [door.x + 0.92, 0.33, 4]] as [number, number, number][]) {
    const p = geranium(sd, m, 1.3);
    p.position.set(x, 0, z);
    g.add(p);
  }
  flatBack(g, -W / 2, W / 2, H, -D);
  return g;
}

// ---------------------------------------------------------------------------
// Loggia (rechter Flügel)
// ---------------------------------------------------------------------------

/** Säule mit attischer Basis, Schwellung, Kapitell und Kämpferblock (Pulvino); Höhe bis Oberkante Kämpfer */
function colonna(h: number, m: FM) {
  const g = group();
  const s = m.serena;
  B(g, 0.36, 0.06, 0.36, s, 0, 0, 0);
  M(G.lathe("attica", [[0, 0], [0.165, 0], [0.165, 0.035], [0.15, 0.05], [0.138, 0.062], [0.15, 0.076], [0.15, 0.09], [0.13, 0.1], [0, 0.1]], 28), s, [0, 0.06, 0], undefined, g);
  const H = h - 0.58;
  const sh: [number, number][] = [[0, 0]];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    sh.push([0.128 - 0.022 * Math.pow(t, 1.6) + 0.004 * Math.sin(t * Math.PI), t * H]);
  }
  sh.push([0, H]);
  M(G.lathe(`fusto${H.toFixed(2)}`, sh, 28), s, [0, 0.16, 0], undefined, g);
  const y0 = 0.16 + H;
  M(G.torus(0.11, 0.014, 8, 28), s, [0, y0 + 0.01, 0], [Math.PI / 2, 0, 0], g);
  M(G.lathe("campana", [[0, 0], [0.108, 0], [0.118, 0.06], [0.138, 0.14], [0.168, 0.22], [0, 0.22]], 24), s, [0, y0 + 0.02, 0], undefined, g);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const lf = M(G.sph(0.06, 10, 8), s, [Math.cos(a) * 0.122, y0 + 0.1, Math.sin(a) * 0.122], undefined, g, { scale: [0.7, 1.25, 0.42] });
    lf.rotation.y = Math.PI / 2 - a;
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) M(G.torus(0.028, 0.01, 6, 14), s, [sx * 0.155, y0 + 0.2, sz * 0.155], [0, Math.atan2(sx, sz) + Math.PI / 2, 0], g);
  B(g, 0.38, 0.06, 0.38, s, 0, y0 + 0.22, 0);
  B(g, 0.32, 0.14, 0.32, s, 0, y0 + 0.28, 0);
  return g;
}

function loggia(m: FM) {
  const g = group();
  const W = 4.2;
  const D = 1.75;
  const FS = 0.16;
  const SPR = FS + 3.0;
  const R = 0.82;
  const HW = 4.43;
  // Arkadenwand mit zwei Bögen
  const s = new THREE.Shape();
  s.moveTo(-W / 2, 0);
  s.lineTo(W / 2, 0);
  s.lineTo(W / 2, HW);
  s.lineTo(-W / 2, HW);
  s.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-1.77, FS);
  hole.lineTo(1.77, FS);
  hole.lineTo(1.77, SPR);
  hole.absarc(0.95, SPR, R, 0, Math.PI, false);
  hole.lineTo(-0.13, SPR);
  hole.absarc(-0.95, SPR, R, 0, Math.PI, false);
  hole.lineTo(-1.77, FS);
  s.holes.push(hole);
  M(wallGeo("loggia-arkade", s, 0.3), m.white, [0, 0, 0], undefined, g);
  const col = colonna(SPR - FS, m);
  col.position.set(0, FS, -0.15);
  g.add(col);
  for (const x of [-0.95, 0.95]) M(archBand(R, 0.13, 0.05), m.serena, [x, SPR, 0.025], undefined, g);
  for (const sx of [-1, 1]) {
    B(g, 0.26, SPR - FS - 0.12, 0.05, m.serena, sx * 1.94, FS, 0.025);
    B(g, 0.32, 0.12, 0.08, m.serena, sx * 1.94, SPR - 0.12, 0.04);
  }
  // Gebälk: Architrav, Fries (Putz), Kranzgesims
  B(g, W, 0.17, 0.07, m.serena, 0, 4.26, 0.035);
  const cor: [number, number][] = [[-0.02, 0], [0.06, 0], [0.09, 0.03], [0.14, 0.07], [0.16, 0.12], [0.16, 0.15], [-0.02, 0.15]];
  M(molding("loggia-gesims", cor, W + 0.24), m.serena, [0, HW, 0], undefined, g);
  // Medaillon im Zwickel
  const td = mat("#ffffff", { map: tondoTex(), surf: "ceramic" });
  M(G.circle(0.21, 40), td, [0, 3.98, 0.012], undefined, g);
  M(G.torus(0.222, 0.02, 8, 40), m.serena, [0, 3.98, 0.012], undefined, g);
  // Stufe, Boden, Rückwand mit Tür, Seitenwände, Balkendecke
  B(g, W + 0.02, FS, 0.34, m.serena, 0, 0, 0.02);
  M(floorGeo(W - 0.02, D - 0.15), m.cotto, [0, FS + 0.002, -0.3 - (D - 0.15) / 2 + 0.15], undefined, g);
  B(g, W - 0.02, FS, D - 0.15, m.serena, 0, 0, -0.3 - (D - 0.15) / 2 + 0.15);
  const bd = { x: 0.85, w: 1.0, y0: FS, y1: FS + 2.3 };
  M(wallGeo("loggia-rueck", wallShape(W, HW, [bd]), 0.25), m.white, [0, 0, -D], undefined, g);
  B(g, bd.w, bd.y1 - bd.y0, 0.06, m.walnut, bd.x, bd.y0, -D - 0.12);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) M(G.sph(0.012, 8, 6), m.iron, [bd.x - 0.36 + i * 0.24, bd.y0 + 0.3 + k * 0.36, -D - 0.085], undefined, g);
  for (const sx of [-1, 1]) B(g, 0.14, bd.y1 - bd.y0 + 0.14, 0.06, m.serena, bd.x + sx * (bd.w / 2 + 0.07), bd.y0, -D + 0.03);
  B(g, bd.w + 0.28, 0.14, 0.06, m.serena, bd.x, bd.y1, -D + 0.03);
  // Konsole mit Büste
  B(g, 0.38, 0.08, 0.3, m.serena, -0.9, 1.5, -D + 0.15);
  M(G.cone(0.14, 0.2, 4), m.serena, [-0.9, 1.4, -D + 0.08], [Math.PI, Math.PI / 4, 0], g);
  const bust = model("marble_bust_01", { scale: 1.0 });
  bust.position.set(-0.9, 1.58, -D + 0.16);
  g.add(bust);
  for (const sx of [-1, 1]) B(g, 0.33, HW, D - 0.3, m.white, sx * 1.935, 0, -(D + 0.3) / 2);
  for (let i = 0; i < 8; i++) B(g, 0.11, 0.14, D - 0.3, m.beam, -1.75 + i * 0.5, 4.1, -(D + 0.3) / 2);
  B(g, W - 0.6, 0.035, D - 0.3, m.pianelle, 0, 4.24, -(D + 0.3) / 2);
  // Dach mit Sparrenköpfen
  M(hipRoof(W + 0.7, D + 0.95, 0.34), m.coppi, [0, HW + 0.16, -D / 2 + 0.05], undefined, g);
  for (let i = 0; i <= 10; i++) B(g, 0.07, 0.09, 0.5, m.beam, -W / 2 - 0.2 + (i * (W + 0.4)) / 10, HW + 0.08, 0.27);
  // Tisch mit Espressokanne und Tassen, zwei Stühle
  const tb = model("round_wooden_table_02", { scale: [0.78, 0.98, 0.78] });
  tb.position.set(-0.9, FS, -0.95);
  g.add(tb);
  const mk = moka(m);
  mk.position.set(-0.82, FS + 0.735, -0.98);
  g.add(mk);
  const cm = mat("#f3efe6", { surf: "ceramic" });
  cup(g, -1.05, FS + 0.735, -0.86, cm);
  cup(g, -0.76, FS + 0.735, -0.8, cm);
  for (const [x, z, r] of [[-1.42, -0.85, 1.4], [-0.5, -1.25, -2.2]] as [number, number, number][]) {
    const ch = model("dining_chair_02", { scale: 0.98 });
    ch.position.set(x, FS, z);
    ch.rotation.y = r;
    g.add(ch);
  }
  const big = conca(m, 0.9);
  big.add(geranium(9, m, 1.6));
  big.children[big.children.length - 1].position.y = 0.42;
  big.position.set(1.2, FS, -1.15);
  g.add(big);
  flatBack(g, -W / 2, W / 2, HW, -D - 0.25);
  return g;
}

// ---------------------------------------------------------------------------
// Nachbardächer im Becken
// ---------------------------------------------------------------------------

/** Schornstein mit Ziegelhaube */
function comignolo(p: THREE.Object3D, x: number, y: number, z: number, h: number, m: FM, wall: Mat) {
  const cw = 0.34;
  B(p, cw, h, cw * 0.85, wall, x, y, z);
  B(p, cw + 0.1, 0.05, cw + 0.05, m.serena, x, y + h, z);
  for (const s of [-1, 1]) B(p, 0.06, 0.2, 0.06, wall, x + s * (cw / 2 - 0.04), y + h + 0.05, z);
  const hood = group(p, [x, y + h + 0.3, z]);
  for (const s of [-1, 1]) M(G.box(cw * 0.72, 0.04, cw + 0.22), m.terracotta, [s * cw * 0.27, 0, 0], [0, 0, s * -0.45], hood);
}

interface House {
  x: number;
  z: number;
  ry: number;
  w: number;
  d: number;
  eave: number;
  pitch: number;
  gable?: boolean;
  wall: Mat;
  chim?: [number, number, number][];
  altana?: boolean;
  antenna?: boolean;
}

function house(h: House, m: FM) {
  const g = group();
  const rw = h.w + 0.5;
  const rd = h.d + 0.5;
  const long = rw >= rd;
  const b = (long ? rd : rw) / 2;
  const rh = b * Math.tan(h.pitch);
  // Mauern bis unter die Dachfläche, Sparrenlage unter dem Überstand
  const wallH = h.eave + (rh * 0.25) / b;
  B(g, h.w, wallH, h.d, h.wall, 0, 0, 0);
  B(g, h.w + 0.44, 0.07, h.d + 0.44, m.beam, 0, h.eave - 0.07, 0);
  M(hipRoof(rw, rd, h.pitch, h.gable), m.coppi, [0, h.eave, 0], undefined, g);
  if (h.gable) {
    const gw = long ? h.d : h.w;
    for (const s of [-1, 1]) M(gableGeo(gw + 0.02, rh - (rh * 0.25) / b), h.wall, [long ? (s * h.w) / 2 : 0, wallH, long ? 0 : (s * h.d) / 2], [0, long ? (s * Math.PI) / 2 : s > 0 ? 0 : Math.PI, 0], g);
  }
  // First mit Firstziegeln
  const a = (long ? rw : rd) / 2;
  const r = h.gable ? a : Math.max(0, a - b);
  if (r > 0.01) {
    const pA: [number, number, number] = long ? [-r, h.eave + rh + 0.03, 0] : [0, h.eave + rh + 0.03, -r];
    const pB: [number, number, number] = long ? [r, h.eave + rh + 0.03, 0] : [0, h.eave + rh + 0.03, r];
    rod(g, pA, pB, 0.07, m.terracotta, 8);
  }
  for (const [cx, cz, ch] of h.chim ?? []) comignolo(g, cx, h.eave + rh * 0.4, cz, ch, m, h.wall);
  if (h.antenna) {
    const ax = (h.chim?.[0]?.[0] ?? 0) + 0.05;
    const az = h.chim?.[0]?.[1] ?? 0;
    const top = h.eave + rh * 0.4 + (h.chim?.[0]?.[2] ?? 1) + 1.1;
    rod(g, [ax, top - 1.0, az], [ax, top, az], 0.012, m.iron, 6);
    for (let k = 0; k < 5; k++) rod(g, [ax - 0.3 + k * 0.02, top - 0.15 - k * 0.12, az], [ax + 0.3 - k * 0.02, top - 0.15 - k * 0.12, az], 0.006, m.iron, 4);
  }
  if (h.altana) {
    const ay = h.eave + rh * 0.55;
    const aw = Math.min(1.9, h.w * 0.7);
    const ad = Math.min(1.4, h.d * 0.7);
    B(g, aw, 0.12, ad, h.wall, 0, ay, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.16, 1.5, 0.16, h.wall, (sx * (aw - 0.16)) / 2, ay + 0.12, (sz * (ad - 0.16)) / 2);
    B(g, aw + 0.06, 0.1, ad + 0.06, m.serena, 0, ay + 1.62, 0);
    M(hipRoof(aw + 0.5, ad + 0.5, 0.36), m.coppi, [0, ay + 1.72, 0], undefined, g);
    // Wäscheleine unter dem Dach der Altana
    rod(g, [-(aw - 0.2) / 2, ay + 1.2, 0], [(aw - 0.2) / 2, ay + 1.2, 0], 0.004, m.iron, 4);
    B(g, 0.3, 0.42, 0.01, m.linen, -0.25, ay + 0.78, 0);
    B(g, 0.22, 0.3, 0.01, mat("#b04a3a"), 0.2, ay + 0.9, 0);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Das Set
// ---------------------------------------------------------------------------

export function buildFlorenz(k: SetKit): SetBuild {
  const cotto = mat("#ffffff", { unique: true, surf: "stone" });
  scanSurface(cotto, "cotto", 0.62, 0.9, 1, k.invalidate);
  const plaster = intonacoTex("#ece6dc", 11);
  plaster.repeat.set(0.25, 0.25);
  const wallTint = (hex: string) => mat(hex, { map: plaster, surf: "plaster" });
  const coppi = mat("#ffffff", { unique: true, surf: "stone" });
  scanSurface(coppi, "coppi", 0.5, 1, 1, k.invalidate);
  const m: FM = {
    serena: mat("#8b8f8b", { surf: "stone" }),
    forte: mat("#a68e6b", { surf: "stone" }),
    ochre: wallTint("#e2b878"),
    white: wallTint("#f2ede4"),
    walnut: mat("#5a3d29", { surf: "walnut" }),
    beam: mat("#5e4330", { surf: "beam" }),
    pianelle: mat("#c58a62", { surf: "stone" }),
    coppi,
    iron: mat("#24201e", { surf: "metal" }),
    copper: mat("#b87333"),
    glass: mat("#1f262c", { surf: "glass" }),
    shutter: mat("#2f4a36", { surf: "paint" }),
    terracotta: mat("#b4643c", { surf: "stone" }),
    leaf: mat("#3b5a2a", { surf: "leaf", side: THREE.DoubleSide }),
    lemon: mat("#e8c33a", { surf: "plastic" }),
    red: mat("#c62a37", { surf: "leaf" }),
    marble: mat("#ede7dc", { surf: "marble" }),
    linen: mat("#efe8da", { surf: "linen" }),
    water: mat("#5d7b78", { surf: "glass" }),
    cotto,
  };
  const Y = k.y;
  const TZ = -5.4;

  // Balustrade zwischen den Flügeln, dahinter das Becken mit den Dächern
  const bal = balustrade(8.7, m);
  k.add(bal, 0, TZ + 0.19, 0, { meta: { vocab: "balustrade" } });
  const pots: [number, number, number][] = [[-1.65, 3, 0.9], [0.6, 5, 1.0], [2.5, 6, 0.85]];
  for (const [x, sd, s] of pots) k.add(geranium(sd, m, s), x, TZ + 0.19, sd, { y: Y + 0.975, meta: { vocab: "plant", block: false, noBlob: true } });

  // Hauswand links (Front zur Bühnenmitte und zur Kamera), Loggia rechts
  const ry = Math.PI / 3;
  k.add(palazzo(m, k.bulb), -5.4, -3.58, ry, { meta: { vocab: "facade" } });
  k.add(loggia(m), 5.4, -3.58, -ry, { meta: { vocab: "loggia" } });

  // Zitronenbäume, Öl-Orcio
  k.add(lemonTree(5, m), -3.05, -4.8, 0.4, { meta: { vocab: "lemonTree" } });
  k.add(lemonTree(8, m), 3.05, -4.8, 1.1, { meta: { vocab: "lemonTree" } });
  const orcio = group();
  M(G.lathe("orcio", [[0, 0], [0.13, 0], [0.2, 0.08], [0.27, 0.3], [0.27, 0.45], [0.22, 0.62], [0.13, 0.7], [0.12, 0.75], [0.15, 0.77], [0.15, 0.8], [0.1, 0.8], [0, 0.78]], 28), m.terracotta, [0, 0, 0], undefined, orcio);
  k.add(orcio, -3.75, -2.45, 0, { meta: { vocab: "vase" } });

  // Nachbardächer: vorn knapp über der Brüstung, dahinter höher, entlang des Prospekts
  const tones = ["#e4cfa4", "#ead9bb", "#d9ad86", "#e7d3a5", "#dcc2a0", "#e9dcc5"].map(wallTint);
  const near: House[] = [
    { x: -3.7, z: -6.3, ry: 0, w: 2.0, d: 1.2, eave: 0.86, pitch: 0.4, wall: tones[0] },
    { x: -1.5, z: -6.3, ry: 0, w: 2.3, d: 1.2, eave: 0.92, pitch: 0.42, gable: true, wall: tones[1] },
    { x: 0.95, z: -6.3, ry: 0, w: 2.4, d: 1.2, eave: 0.88, pitch: 0.38, wall: tones[2], chim: [[0.6, -0.1, 0.55]] },
    { x: 3.45, z: -6.3, ry: 0, w: 2.4, d: 1.2, eave: 0.95, pitch: 0.4, gable: true, wall: tones[3] },
    { x: -5.2, z: -5.95, ry: 0, w: 1.4, d: 1.0, eave: 1.5, pitch: 0.4, wall: tones[4] },
    { x: 5.2, z: -5.95, ry: 0, w: 1.4, d: 1.0, eave: 1.45, pitch: 0.4, wall: tones[5] },
  ];
  const far: House[] = [-0.33, -0.17, 0, 0.17, 0.33].map((phi, i) => {
    const rc = 10.1;
    const x = rc * Math.sin(phi);
    const z = 2.4 - rc * Math.cos(phi);
    const eave = [1.32, 1.22, 1.4, 1.26, 1.36][i];
    return {
      x,
      z,
      ry: -phi,
      w: [1.55, 1.6, 1.55, 1.6, 1.55][i],
      d: 1.05,
      eave,
      pitch: [0.42, 0.38, 0.44, 0.4, 0.42][i],
      gable: i % 2 === 1,
      wall: tones[(i + 2) % tones.length],
      chim: i === 1 ? [[-0.3, 0.1, 0.9]] : i === 2 ? [[0.4, -0.15, 1.1], [-0.45, 0.1, 0.8]] : i === 3 ? [[0.2, 0.0, 0.95]] : undefined,
      altana: i === 0,
      antenna: i === 1,
    };
  });
  for (const h of [...near, ...far]) k.add(house(h, m), h.x, h.z, h.ry, { y: 0, meta: { vocab: "roof", block: false, noBlob: true } });

  // Wo die Darsteller stehen können: vor den Flügeln, nicht in den Töpfen
  const left = (x: number, z: number) => (x + 4.35) * 0.866 + (z + 5.4) * 0.5;
  const right = (x: number, z: number) => -(x - 4.35) * 0.866 + (z + 5.4) * 0.5;
  const stand = (x: number, z: number) =>
    left(x, z) > 0.5 && right(x, z) > 0.75 && Math.hypot(x + 3.05, z + 4.8) > 0.6 && Math.hypot(x - 3.05, z + 4.8) > 0.6 && Math.hypot(x + 3.75, z + 2.45) > 0.45;

  return {
    deck: cotto,
    tank: { open: true },
    stand,
    marks: [[-1.2, -3.9], [1.2, -4.1], [0, -4.7], [-2.2, -3.1], [2.2, -3.3]],
  };
}
