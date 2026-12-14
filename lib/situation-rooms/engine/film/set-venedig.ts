import * as THREE from "three";
import { B, G, M, group, mat, rod, tube } from "../kit";
import { model } from "../models";
import { canvasTex, rng } from "../textures";
import type { SetBuild, SetKit } from "./sets";
import { archBand, flatBack, painted, paversTex, signTex, venetianWallTex, wallGeo, type Mat } from "./parts";

/**
 * Venedig: Fondamenta an einem Rio, gebaut im Studio. Masegni aus Trachyt, die Kante aus weißem
 * istrischem Stein mit Eisenringen, im Becken des Podests das Wasser mit einer Gondel (Fèro am Bug,
 * Forcola, Ruder, rote Polster) und gestreiften Pali. Links ein Palazzo mit gotischen Spitzbögen,
 * Blumenkästen, Nizioleto und Hausnummer, rechts eine Ostaria mit Weinfässern und Fanale. Mitten auf
 * dem Platz eine Vera da pozzo. Über allem eine Wäscheleine.
 */

interface VM {
  istria: Mat;
  pink: Mat;
  ochre: Mat;
  green: Mat;
  iron: Mat;
  wood: Mat;
  glass: Mat;
  red: Mat;
  leaf: Mat;
  lacquer: Mat;
  gold: Mat;
  velvet: Mat;
  steel: Mat;
  brickWet: Mat;
}

/** Lanzettbogen-Loch: Rechteck mit Spitzbogen (Kämpfer bei y1) */
function pointedHole(x: number, w: number, y0: number, y1: number) {
  const p = new THREE.Path();
  const l = x - w / 2;
  const r = x + w / 2;
  p.moveTo(l, y0);
  p.lineTo(r, y0);
  p.lineTo(r, y1);
  p.absarc(l, y1, w, 0, Math.PI / 3, false);
  p.absarc(r, y1, w, (2 * Math.PI) / 3, Math.PI, false);
  p.lineTo(l, y0);
  return p;
}

/** Steinrahmen eines Spitzbogenfensters (Band der Breite b um die Öffnung) */
function pointedFrame(w: number, h: number, b: number) {
  return G.custom(`pf${w},${h},${b}`, () => {
    const outer = new THREE.Shape();
    const W = w + 2 * b;
    outer.moveTo(-W / 2, -b);
    outer.lineTo(W / 2, -b);
    outer.lineTo(W / 2, h);
    outer.absarc(-W / 2, h, W, 0, Math.PI / 3, false);
    outer.absarc(W / 2, h, W, (2 * Math.PI) / 3, Math.PI, false);
    outer.lineTo(-W / 2, -b);
    outer.holes.push(pointedHole(0, w, 0, h));
    const g = new THREE.ExtrudeGeometry(outer, { depth: 0.08, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, -0.04);
    return g;
  });
}

/** Wäsche, Laden, Blumen */
function louverTex(hex: string) {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = hex;
    g.fillRect(0, 0, w, h);
    for (let y = 22; y < h - 22; y += 12) {
      g.fillStyle = "rgba(0,0,0,0.4)";
      g.fillRect(18, y, w - 36, 3);
      g.fillStyle = "rgba(255,255,255,0.1)";
      g.fillRect(18, y + 3, w - 36, 2);
    }
    g.strokeStyle = "rgba(0,0,0,0.5)";
    g.lineWidth = 4;
    g.strokeRect(14, 14, w - 28, h - 28);
  });
}

function flowerBox(len: number, seed: number, m: VM) {
  const g = group();
  const r = rng(seed);
  B(g, len, 0.16, 0.18, m.wood, 0, 0, 0);
  for (let i = 0; i < Math.round(len * 14); i++) {
    const x = -len / 2 + 0.05 + r() * (len - 0.1);
    M(G.sph(0.06, 8, 6), m.leaf, [x, 0.18 + r() * 0.06, (r() - 0.5) * 0.12], undefined, g, { scale: [1, 0.7, 1] });
    if (r() < 0.6) M(G.sph(0.03, 8, 6), m.red, [x + 0.02, 0.24 + r() * 0.06, (r() - 0.5) * 0.14], undefined, g);
    // hängende Ranken
    if (r() < 0.35) M(G.sph(0.045, 8, 6), m.leaf, [x, 0.0 - r() * 0.18, 0.1], undefined, g, { scale: [0.8, 1.5, 0.8] });
  }
  return g;
}

/** Fanale: venezianische Laterne an geschwungenem Ausleger. Ursprung am Wandanschluss. */
function fanale(m: VM, bulb: Mat) {
  const g = group();
  B(g, 0.12, 0.3, 0.02, m.iron, 0, -0.22, 0.01);
  M(tube("fanale-arm", [[0, 0, 0.02], [0, 0.12, 0.3], [0, 0.08, 0.62], [0, -0.02, 0.72]], 0.016, 24), m.iron, [0, 0, 0], undefined, g);
  rod(g, [0, -0.2, 0.02], [0, 0.06, 0.4], 0.01, m.iron, 6);
  M(G.torus(0.06, 0.008, 6, 18, Math.PI * 1.5), m.iron, [0, -0.06, 0.2], [0, Math.PI / 2, 0], g);
  const L = group(g, [0, -0.06, 0.72]);
  M(G.cyl(0.03, 0.15, 0.1, 4), m.iron, [0, -0.02, 0], [0, Math.PI / 4, 0], L);
  M(G.cyl(0.13, 0.09, 0.3, 4), bulb, [0, -0.22, 0], [0, Math.PI / 4, 0], L);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    rod(L, [Math.sin(a) * 0.13, -0.07, Math.cos(a) * 0.13], [Math.sin(a) * 0.09, -0.37, Math.cos(a) * 0.09], 0.006, m.iron, 4);
  }
  M(G.cone(0.08, 0.08, 4), m.iron, [0, -0.41, 0], [Math.PI, Math.PI / 4, 0], L);
  return g;
}

// ---------------------------------------------------------------------------
// Gondel
// ---------------------------------------------------------------------------

/** Rumpf: schwarzer Lack, flacher Boden, an den Enden hochgezogen. Länge L entlang x, Bug bei +x. */
function hullGeo(L: number) {
  return G.custom(`gondel${L}`, () => {
    const N = 56;
    const S = 10;
    const pos: number[] = [];
    const idx: number[] = [];
    const shape = (u: number) => {
      const a = Math.abs(u);
      const b = 0.7 * Math.pow(Math.max(0, 1 - Math.pow(a, 2.3)), 0.55);
      const top = 0.38 + 0.6 * Math.pow(a, 5) + (u > 0 ? 0.12 * Math.pow(u, 8) : 0);
      const bot = 0.02 + 0.42 * Math.pow(a, 3.4);
      return { b, top, bot };
    };
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * 2 - 1;
      const { b, top, bot } = shape(u);
      // leichte Asymmetrie: die linke Seite ist bauchiger
      for (let j = 0; j <= 2 * S; j++) {
        const q = j / S - 1;
        const side = q < 0 ? 1.07 : 0.93;
        const z = q * b * side;
        const y = bot + (top - bot) * Math.pow(Math.abs(q), 2.6);
        pos.push((u * L) / 2, y, z);
      }
    }
    const row = 2 * S + 1;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < 2 * S; j++) {
        const a = i * row + j;
        idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
    // Decks an Bug und Heck, Bodenbretter dazwischen
    const lid = (u0: number, u1: number, yOff: (top: number, bot: number) => number, crown: number) => {
      const base = pos.length / 3;
      const n = 12;
      for (let i = 0; i <= n; i++) {
        const u = u0 + ((u1 - u0) * i) / n;
        const { b, top, bot } = shape(u);
        const y = yOff(top, bot);
        pos.push((u * L) / 2, y, -b * 1.07, (u * L) / 2, y + crown, 0, (u * L) / 2, y, b * 0.93);
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 2; j++) {
          const a = base + i * 3 + j;
          idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
        }
    };
    lid(-1, -0.74, (t) => t - 0.01, 0.03);
    lid(0.7, 1, (t) => t - 0.01, 0.03);
    lid(-0.74, 0.7, (t, b) => b + 0.2, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}

/** Fèro: Bugeisen mit sechs Zinken nach vorn, einem nach hinten und dem geschwungenen Kopf */
function feroGeo() {
  return G.custom("fero", () => {
    const shapes: THREE.Shape[] = [];
    const neck = new THREE.Shape();
    neck.moveTo(-0.04, 0);
    neck.lineTo(0.05, 0);
    neck.quadraticCurveTo(0.09, 0.2, 0.06, 0.36);
    neck.lineTo(-0.02, 0.36);
    neck.quadraticCurveTo(0.0, 0.18, -0.04, 0);
    shapes.push(neck);
    for (let k = 0; k < 6; k++) {
      const y = 0.05 + k * 0.048;
      shapes.push(new THREE.Shape([new THREE.Vector2(0.04, y), new THREE.Vector2(0.24, y + 0.004), new THREE.Vector2(0.25, y + 0.022), new THREE.Vector2(0.04, y + 0.026)]));
    }
    const head = new THREE.Shape();
    head.moveTo(-0.03, 0.33);
    head.quadraticCurveTo(0.12, 0.34, 0.3, 0.44);
    head.quadraticCurveTo(0.36, 0.5, 0.3, 0.56);
    head.quadraticCurveTo(0.16, 0.5, -0.02, 0.44);
    head.closePath();
    shapes.push(head);
    shapes.push(new THREE.Shape([new THREE.Vector2(-0.03, 0.12), new THREE.Vector2(-0.16, 0.1), new THREE.Vector2(-0.16, 0.13), new THREE.Vector2(-0.03, 0.16)]));
    const g = new THREE.ExtrudeGeometry(shapes, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 10 });
    g.translate(0, 0, -0.007);
    return g;
  });
}

function gondola(L: number, m: VM) {
  const g = group();
  M(hullGeo(L), m.lacquer, [0, 0, 0], undefined, g);
  // Fèro am Bug, Risso am Heck
  M(feroGeo(), m.steel, [L / 2 - 0.08, 1.07, 0], undefined, g);
  M(G.torus(0.07, 0.012, 6, 18, Math.PI * 1.3), m.steel, [-L / 2 + 0.12, 0.98, 0], [0, 0, 0.6], g);
  // Bordkante mit Goldleiste in der Mitte
  for (const s of [-1, 1]) M(tube(`gondel-leiste${s}`, [[-L * 0.3, 0.435, s * (s < 0 ? 0.61 : 0.53)], [0, 0.392, s * (s < 0 ? 0.75 : 0.65)], [L * 0.3, 0.435, s * (s < 0 ? 0.61 : 0.53)]], 0.012, 30), m.gold, [0, 0, 0], undefined, g);
  // Sitze: Polsterbank mit Lehne, zwei Seepferdchen aus Messing, kleine Bank vorn
  const seat = group(g, [-0.3, 0.2, 0]);
  B(seat, 0.62, 0.24, 0.96, m.velvet, 0, 0.0, 0);
  B(seat, 0.12, 0.42, 0.96, m.velvet, -0.32, 0.12, 0);
  for (const s of [-1, 1]) {
    M(G.torus(0.07, 0.022, 8, 18, Math.PI * 1.4), m.gold, [-0.05, 0.42, s * 0.5], [0, 0, 0.4], seat);
    M(G.sph(0.035, 10, 8), m.gold, [0.06, 0.52, s * 0.5], undefined, seat);
  }
  B(g, 0.4, 0.06, 0.9, m.wood, 1.0, 0.42, 0);
  B(g, 0.6, 0.04, 0.5, m.velvet, 1.0, 0.48, 0);
  // Forcola (Rudergabel aus Nussbaum) rechts hinten, Ruder ins Wasser
  const fc = group(g, [-L / 2 + 1.5, 0.44, -0.58]);
  M(G.box(0.08, 0.5, 0.12), m.wood, [0, 0.25, 0], [0, 0, 0.12], fc);
  M(G.box(0.07, 0.16, 0.13), m.wood, [0.05, 0.52, 0], [0, 0, -0.5], fc);
  M(G.box(0.06, 0.12, 0.13), m.wood, [-0.06, 0.48, 0], [0, 0, 0.7], fc);
  rod(g, [-L / 2 + 1.5, 0.95, -0.58], [-L / 2 + 4.9, -0.05, -0.95], 0.03, m.wood, 10);
  M(G.box(0.7, 0.012, 0.14), m.wood, [-L / 2 + 4.7, 0.02, -0.93], [0, -0.08, -0.3], g);
  // Teppich im Boden
  B(g, 2.2, 0.01, 0.7, m.red, 0.2, 0.22, 0);
  return g;
}

/** Palina: Anlegepfahl, spiralig gestreift, mit vergoldetem Knauf */
function palina(h: number, a: string, b: string, m: VM) {
  const g = group();
  const tex = canvasTex(256, 1024, (c, w, hh) => {
    c.fillStyle = a;
    c.fillRect(0, 0, w, hh);
    c.fillStyle = b;
    for (let y = -hh; y < hh * 2; y += 170) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y + 130);
      c.lineTo(w, y + 200);
      c.lineTo(0, y + 70);
      c.fill();
    }
  });
  tex.repeat.set(1, h / 3.2);
  M(G.cyl(0.085, 0.1, h, 18), mat("#ffffff", { map: tex, surf: "paint" }), [0, h / 2, 0], undefined, g);
  M(G.cone(0.1, 0.16, 18), m.istria, [0, h + 0.08, 0], undefined, g);
  M(G.sph(0.045, 12, 10), m.gold, [0, h + 0.2, 0], undefined, g);
  // Algen und Muscheln am Fuß
  M(G.cyl(0.103, 0.11, 0.3, 18), mat("#3e4a32", { surf: "stone" }), [0, 0.15, 0], undefined, g);
  return g;
}

/** Vera da pozzo: Brunnenkopf aus istrischem Stein auf zwei Stufen, Eisendeckel */
function vera(m: VM) {
  const g = group();
  M(G.cyl(0.95, 0.95, 0.12, 8), m.istria, [0, 0.06, 0], undefined, g);
  M(G.cyl(0.78, 0.78, 0.12, 8), m.istria, [0, 0.18, 0], undefined, g);
  M(G.lathe("vera", [[0, 0], [0.56, 0], [0.56, 0.06], [0.5, 0.1], [0.5, 0.62], [0.58, 0.7], [0.6, 0.78], [0.52, 0.8], [0, 0.8]], 32), m.istria, [0, 0.24, 0], undefined, g);
  // Reliefs: vier Felder mit Kreuz und Ranke
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const p = group(g, [Math.sin(a) * 0.5, 0.58, Math.cos(a) * 0.5], a);
    B(p, 0.42, 0.36, 0.03, m.istria, 0, -0.18, 0.01);
    B(p, 0.05, 0.24, 0.03, m.istria, 0, -0.12, 0.03);
    B(p, 0.2, 0.05, 0.03, m.istria, 0, 0.0, 0.03);
    M(G.torus(0.09, 0.012, 6, 20), m.istria, [0, -0.03, 0.04], undefined, p);
  }
  M(G.cyl(0.47, 0.47, 0.03, 24), m.iron, [0, 1.03, 0], undefined, g);
  rod(g, [-0.5, 1.06, 0], [0.5, 1.06, 0], 0.02, m.iron, 8);
  M(G.torus(0.06, 0.012, 6, 16), m.iron, [0, 1.12, 0], undefined, g);
  return g;
}

// ---------------------------------------------------------------------------
// Flügel
// ---------------------------------------------------------------------------

function palazzoVeneziano(m: VM, k: SetKit) {
  const g = group();
  const W = 4.2;
  const H = 5.6;
  const D = 0.3;
  const s = new THREE.Shape();
  s.moveTo(-W / 2, 0);
  s.lineTo(W / 2, 0);
  s.lineTo(W / 2, H);
  s.lineTo(-W / 2, H);
  s.closePath();
  // Portal mit Rundbogen, zwei gotische Fenster oben
  const door = { x: -0.2, w: 1.15, y0: 0.06, y1: 2.15 };
  const dp = new THREE.Path();
  dp.moveTo(door.x - door.w / 2, door.y0);
  dp.lineTo(door.x + door.w / 2, door.y0);
  dp.lineTo(door.x + door.w / 2, door.y1);
  dp.absarc(door.x, door.y1, door.w / 2, 0, Math.PI, false);
  dp.lineTo(door.x - door.w / 2, door.y0);
  s.holes.push(dp);
  const wins = [-0.95, 0.75].map((x) => ({ x, w: 0.72, y0: 3.15, y1: 4.35 }));
  for (const w of wins) s.holes.push(pointedHole(w.x, w.w, w.y0, w.y1));
  M(wallGeo("pal-ven", s, D), m.pink, [0, 0, 0], undefined, g);
  // Portal: Steinrahmen, Tür, Klopfer, Stufe
  M(archBand(door.w / 2, 0.14, 0.1), m.istria, [door.x, door.y1, 0.02], undefined, g);
  for (const sx of [-1, 1]) B(g, 0.14, door.y1 - door.y0, 0.1, m.istria, door.x + sx * (door.w / 2 + 0.07), door.y0, 0.02);
  B(g, door.w + 0.4, 0.08, 0.4, m.istria, door.x, 0, 0.12);
  B(g, door.w, door.y1 - door.y0 + door.w / 2, 0.06, m.green, door.x, door.y0, -0.16);
  M(G.torus(0.06, 0.012, 8, 20), m.gold, [door.x, 1.25, -0.11], undefined, g);
  M(G.sph(0.03, 10, 8), m.gold, [door.x, 1.34, -0.115], undefined, g);
  // Hausnummer (aufgemalt) und Nizioleto
  const num = mat("#ffffff", { map: signTex("2731", { w: 256, h: 128, bg: "#efe7da", fg: "#1c1a18", serif: true, border: "#9a2e22", size: 74 }) });
  M(G.plane(0.3, 0.15), num, [door.x + 0.85, 2.0, 0.003], undefined, g);
  const niz = mat("#ffffff", { map: signTex("FOND.TA DE LA LUNA", { w: 1024, h: 220, bg: "#f3efe6", fg: "#16120f", border: "#16120f", size: 96, weight: 600, serif: false }) });
  M(G.plane(1.45, 0.31), niz, [door.x + 0.1, 2.95, 0.003], undefined, g);
  // Fenster: Spitzbogenrahmen, Glas, Läden, Blumenkästen, kleiner Balkon unter dem linken
  const shut = mat("#ffffff", { map: louverTex("#3c5e3a"), surf: "paint" });
  for (const w of wins) {
    M(pointedFrame(w.w, w.y1 - w.y0, 0.09), m.istria, [w.x, w.y0, 0.02], undefined, g);
    M(G.custom("ven-glas", () => new THREE.ShapeGeometry(new THREE.Shape(pointedHole(0, 0.72, 0, 1.2).getPoints(20)))), m.glass, [w.x, w.y0, -0.15], undefined, g);
    B(g, 0.03, 1.4, 0.03, m.wood, w.x, w.y0, -0.14);
    for (const sx of [-1, 1]) B(g, 0.36, 1.22, 0.035, shut, w.x + sx * (w.w / 2 + 0.11 + 0.18), w.y0, 0.03);
  }
  const fb = flowerBox(0.9, 3, m);
  fb.position.set(wins[1].x, wins[1].y0 - 0.2, 0.12);
  g.add(fb);
  const bal = group(g, [wins[0].x, wins[0].y0 - 0.12, 0.25]);
  B(bal, 1.2, 0.12, 0.5, m.istria, 0, 0, 0);
  for (const sx of [-0.45, 0.45]) M(G.cone(0.08, 0.3, 4), m.istria, [sx, -0.15, -0.1], [Math.PI, Math.PI / 4, 0], bal);
  for (let i = 0; i <= 10; i++) rod(bal, [-0.56 + i * 0.112, 0.12, 0.23], [-0.56 + i * 0.112, 0.95, 0.23], 0.008, m.iron, 4);
  rod(bal, [-0.58, 0.95, 0.23], [0.58, 0.95, 0.23], 0.016, m.iron, 6);
  for (const sx of [-1, 1]) {
    rod(bal, [sx * 0.58, 0.95, 0.23], [sx * 0.58, 0.95, -0.24], 0.014, m.iron, 4);
    for (const z of [0.07, -0.09]) rod(bal, [sx * 0.58, 0.12, z], [sx * 0.58, 0.95, z], 0.008, m.iron, 4);
  }
  const fb2 = flowerBox(1.0, 7, m);
  fb2.position.set(0, 0.12, 0.05);
  bal.add(fb2);
  // Dachgesims aus Stein, Kamin in venezianischer Trichterform
  B(g, W + 0.12, 0.16, 0.24, m.istria, 0, H - 0.16, 0.06);
  const cam = group(g, [1.4, H, -0.3]);
  B(cam, 0.36, 0.9, 0.36, m.pink, 0, 0, 0);
  M(G.cyl(0.36, 0.16, 0.5, 4), m.pink, [0, 1.15, 0], [0, Math.PI / 4, 0], cam);
  B(cam, 0.56, 0.06, 0.56, m.istria, 0, 1.4, 0);
  const fan = fanale(m, k.bulb);
  fan.position.set(1.35, 3.0, 0);
  g.add(fan);
  flatBack(g, -W / 2, W / 2, H, -D);
  return g;
}

function ostaria(m: VM, k: SetKit) {
  const g = group();
  const W = 4.2;
  const H = 5.0;
  const D = 0.3;
  const s = new THREE.Shape();
  s.moveTo(-W / 2, 0);
  s.lineTo(W / 2, 0);
  s.lineTo(W / 2, H);
  s.lineTo(-W / 2, H);
  s.closePath();
  const shop = { x: 0.3, w: 1.5, y0: 0.06, y1: 1.95 };
  const sp = new THREE.Path();
  sp.moveTo(shop.x - shop.w / 2, shop.y0);
  sp.lineTo(shop.x + shop.w / 2, shop.y0);
  sp.lineTo(shop.x + shop.w / 2, shop.y1);
  sp.absarc(shop.x, shop.y1, shop.w / 2, 0, Math.PI, false);
  sp.lineTo(shop.x - shop.w / 2, shop.y0);
  s.holes.push(sp);
  const wins = [-1.1, 0.9].map((x) => ({ x, w: 0.66, y0: 3.05, y1: 4.15 }));
  for (const w of wins) {
    const p = new THREE.Path();
    p.moveTo(w.x - w.w / 2, w.y0);
    p.lineTo(w.x + w.w / 2, w.y0);
    p.lineTo(w.x + w.w / 2, w.y1);
    p.lineTo(w.x - w.w / 2, w.y1);
    p.lineTo(w.x - w.w / 2, w.y0);
    s.holes.push(p);
  }
  M(wallGeo("ostaria", s, D), m.ochre, [0, 0, 0], undefined, g);
  M(archBand(shop.w / 2, 0.15, 0.1), m.istria, [shop.x, shop.y1, 0.02], undefined, g);
  for (const sx of [-1, 1]) B(g, 0.15, shop.y1 - shop.y0, 0.1, m.istria, shop.x + sx * (shop.w / 2 + 0.075), shop.y0, 0.02);
  // Ladeninneres: Theke, Regal mit Flaschen, warmes Licht
  const inner = group(g, [shop.x, 0, -0.9]);
  B(inner, 1.8, 2.8, 0.05, mat("#3a2a1e", { surf: "wood" }), 0, 0, -0.5);
  for (let r = 0; r < 3; r++) {
    B(inner, 1.4, 0.03, 0.25, m.wood, 0, 1.0 + r * 0.42, -0.36);
    for (let i = 0; i < 9; i++) M(G.cyl(0.035, 0.035, 0.3, 10), mat(["#2f4a2a", "#5a1f22", "#7a5a2a"][(i + r) % 3], { surf: "glass" }), [-0.6 + i * 0.15, 1.18 + r * 0.42, -0.36], undefined, inner);
  }
  B(inner, 1.5, 1.05, 0.5, m.wood, 0, 0, 0.3);
  M(G.plane(1.4, 1.0), k.bulb, [0, 1.6, -0.47], undefined, inner, { soft: true });
  // Schild, Laden, Fenster mit Läden, Blumenkasten
  const sign = mat("#ffffff", { map: signTex("OSTARIA", { w: 1024, h: 220, bg: "#2b2a26", fg: "#e8d9b0", serif: true, size: 130, weight: 600, spacing: 12 }) });
  M(G.box(1.5, 0.32, 0.04), sign, [shop.x, 2.95, 0.04], undefined, g);
  const shut = mat("#ffffff", { map: louverTex("#3c5e3a"), surf: "paint" });
  for (const w of wins) {
    for (const sx of [-1, 1]) B(g, 0.1, w.y1 - w.y0, 0.1, m.istria, w.x + sx * (w.w / 2 + 0.05), w.y0, 0.02);
    B(g, w.w + 0.2, 0.1, 0.1, m.istria, w.x, w.y1, 0.02);
    B(g, w.w + 0.3, 0.07, 0.18, m.istria, w.x, w.y0 - 0.07, 0.06);
    B(g, w.w, w.y1 - w.y0, 0.012, m.glass, w.x, w.y0, -0.15);
    for (const sx of [-1, 1]) B(g, 0.33, w.y1 - w.y0, 0.035, shut, w.x + sx * (w.w / 2 + 0.1 + 0.165), w.y0, 0.03);
    const fb = flowerBox(w.w + 0.1, 11 + w.x * 10, m);
    fb.position.set(w.x, w.y0 + 0.0, 0.14);
    g.add(fb);
  }
  // Capitello: kleiner Bildstock mit Lämpchen
  const cap = group(g, [-1.35, 2.25, 0.0]);
  B(cap, 0.36, 0.5, 0.1, m.istria, 0, 0, 0.05);
  M(G.plane(0.24, 0.32), mat("#ffffff", { map: canvasTex(128, 160, (c, w, h) => {
    c.fillStyle = "#2a4a8a";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#e9dcc0";
    c.beginPath();
    c.ellipse(w / 2, h * 0.32, 16, 20, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(w / 2 - 34, h);
    c.quadraticCurveTo(w / 2, h * 0.3, w / 2 + 34, h);
    c.fill();
    c.strokeStyle = "#d9b25a";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(w / 2, h * 0.3, 28, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
  }) }), [0, 0.25, 0.101], undefined, cap);
  B(cap, 0.42, 0.06, 0.16, m.istria, 0, 0.5, 0.06);
  M(G.cyl(0.03, 0.025, 0.06, 10), k.bulb, [0, -0.04, 0.14], undefined, cap);
  B(g, W + 0.12, 0.14, 0.22, m.istria, 0, H - 0.14, 0.05);
  flatBack(g, -W / 2, W / 2, H, -D, true, [{ x: shop.x, w: shop.w + 0.3, h: shop.y1 + shop.w / 2 + 0.15 }]);
  // Kasten hinter der Ladenöffnung
  const bx = group(g, [shop.x, 0, -0.3]);
  const box = mat("#2e241c", { surf: "wood" });
  for (const sx of [-1, 1]) B(bx, 0.03, 2.9, 1.15, box, sx * 0.97, 0, -0.575);
  B(bx, 1.97, 0.03, 1.15, box, 0, 2.9, -0.575);
  return g;
}

/** Wäscheleine quer über das Set */
function laundry(a: [number, number, number], b: [number, number, number], m: VM) {
  const g = group();
  const n = 16;
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45, a[2] + (b[2] - a[2]) * t]);
  }
  M(tube("waescheleine", pts, 0.005, 40), m.iron, [0, 0, 0], undefined, g);
  const cols = ["#efe8da", "#9fb8d6", "#c94a3a", "#efe8da", "#e3c45a", "#6f8f5a", "#efe8da"];
  const sizes: [number, number][] = [[0.55, 0.7], [0.4, 0.5], [0.3, 0.35], [0.9, 0.65], [0.35, 0.42], [0.25, 0.3], [0.5, 0.6]];
  [0.12, 0.22, 0.31, 0.45, 0.6, 0.7, 0.82].forEach((t, i) => {
    const p = pts[Math.round(t * n)];
    const [w, h] = sizes[i];
    M(G.box(w, h, 0.008), mat(cols[i], { surf: "linen", side: THREE.DoubleSide }), [p[0], p[1] - h / 2 - 0.01, p[2]], [0.05, 0, (i % 2 ? 1 : -1) * 0.03], g);
  });
  return g;
}

export function buildVenedig(k: SetKit): SetBuild {
  const deck = painted(paversTex(21, { base: [116, 111, 105], vary: 26, joint: "#a39d92", rowH: 0.42, minL: 0.5, maxL: 0.95 }), 4, "concrete", { surf: "stone", normal: 0.8 });
  const wallTex = (base: string, seed: number) => {
    const t = venetianWallTex(base, seed);
    t.repeat.set(0.25, 0.25);
    return mat("#ffffff", { map: t, surf: "plaster" });
  };
  const m: VM = {
    istria: mat("#e8e4da", { surf: "stone" }),
    pink: wallTex("#cf8f7c", 41),
    ochre: wallTex("#d8a659", 43),
    green: mat("#2e3e33", { surf: "paint" }),
    iron: mat("#22201e", { surf: "metal" }),
    wood: mat("#6a4a30", { surf: "wood" }),
    glass: mat("#1d2328", { surf: "glass" }),
    red: mat("#c42a33", { surf: "leaf" }),
    leaf: mat("#3e6230", { surf: "leaf" }),
    lacquer: mat("#121212", { surf: "lacquer", side: THREE.DoubleSide }),
    gold: mat("#d6a64c"),
    velvet: mat("#8a1e24", { surf: "velvet" }),
    steel: mat("#c9ccce", { surf: "chrome" }),
    brickWet: mat("#6e5444", { surf: "stone" }),
  };
  const Y = k.y;
  const TZ = -5.4;

  // Kaikante: istrische Steine (leicht überstehend), Ziegel bis zum Wasser, Eisenringe
  const edge = group();
  let x = -7.6;
  const r = rng(5);
  while (x < 7.6) {
    const len = Math.min(7.6 - x, 0.9 + r() * 0.5);
    B(edge, len - 0.012, 0.16, 0.42, m.istria, x + len / 2, -0.15, 0.15);
    x += len;
  }
  B(edge, 15.2, 0.12, 0.03, m.brickWet, 0, -0.28, -0.07);
  for (const rx of [-2.0, 1.4, 4.6]) {
    M(G.torus(0.06, 0.012, 6, 18), m.iron, [rx, 0.022, -0.02], [Math.PI / 2, 0, 0], edge);
    M(G.cyl(0.03, 0.03, 0.02, 10), m.iron, [rx, 0.02, 0.05], undefined, edge);
  }
  k.add(edge, 0, TZ, 0, { meta: { vocab: "quay", block: false, noBlob: true } });

  // Gondel und Pali im Wasser
  const gon = gondola(8.6, m);
  k.add(gon, 0.4, -6.72, 0.04, { y: -0.04, meta: { vocab: "gondola", block: false, noBlob: true } });
  k.add(palina(3.4, "#f2efe8", "#b8322a", m), -2.5, -6.0, 0, { y: 0, meta: { vocab: "mooringPole", block: false, noBlob: true } });
  k.add(palina(3.2, "#f2efe8", "#b8322a", m), -1.85, -6.05, 0.4, { y: 0, meta: { vocab: "mooringPole", block: false, noBlob: true } });
  k.add(palina(3.6, "#f2efe8", "#28508a", m), 4.4, -5.95, 0.2, { y: 0, meta: { vocab: "mooringPole", block: false, noBlob: true } });

  // Flügel
  const ry = Math.PI / 3;
  k.add(palazzoVeneziano(m, k), -5.4, -3.58, ry, { meta: { vocab: "facade" } });
  k.add(ostaria(m, k), 5.4, -3.58, -ry, { meta: { vocab: "facade" } });

  // Vera da pozzo, Weinfässer vor der Ostaria
  k.add(vera(m), -2.45, -3.0, 0.2, { meta: { vocab: "wellHead" } });
  for (const [bx, bz, br] of [[3.35, -2.6, 0.3], [3.9, -3.7, 1.1]] as [number, number, number][]) {
    const bar = group();
    bar.add(model("wine_barrel_01", { scale: 0.95 }));
    const glassM = mat("#c9d6d4", { surf: "glass" });
    for (const [gx, gz] of [[0.1, 0.05], [-0.12, -0.08]]) {
      M(G.cyl(0.03, 0.022, 0.08, 12), glassM, [gx, 0.87, gz], undefined, bar);
      M(G.cyl(0.026, 0.02, 0.05, 12), mat("#e0b85a", { surf: "glass" }), [gx, 0.85, gz], undefined, bar);
    }
    k.add(bar, bx, bz, br, { meta: { vocab: "barrel" } });
  }

  // Wäscheleine von Haus zu Haus
  k.add(laundry([-4.6, 4.55, -4.8], [4.6, 4.35, -4.8], m), 0, 0, 0, { y: Y, meta: { vocab: "clothesline", block: false, noBlob: true } });

  const left = (px: number, pz: number) => (px + 4.35) * 0.866 + (pz + 5.4) * 0.5;
  const right = (px: number, pz: number) => -(px - 4.35) * 0.866 + (pz + 5.4) * 0.5;
  const stand = (px: number, pz: number) =>
    left(px, pz) > 0.55 && right(px, pz) > 0.55 && Math.hypot(px + 2.45, pz + 3.0) > 1.15 && Math.hypot(px - 3.35, pz + 2.6) > 0.6 && Math.hypot(px - 3.9, pz + 3.7) > 0.6;
  return {
    deck,
    tank: { open: true, water: { y: 0.04, deep: "#26403a", amp: 0.05 } },
    stand,
    marks: [[-0.9, -4.0], [1.0, -4.3], [0.1, -4.9], [-1.0, -2.6], [1.6, -3.0]],
  };
}
