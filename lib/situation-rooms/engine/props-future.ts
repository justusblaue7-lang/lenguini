import * as THREE from "three";
import { as, B, G, M, RB, group, mat, rod, type V3 } from "./kit";
import { canvasTex, rng, HAND, INK, SANS } from "./textures";
import { plantSmall, plantFig } from "./furniture";

/**
 * Requisiten des Zukunftslabors (nach den Vorlagen: gläserne Kuppel mit Stahlbögen, schwebende
 * Pflanzinseln, weiße skulpturale Sofas, runde Glastische, Wolkenkratzer mit Grün).
 */
type Mat = THREE.Material;

/** Geometrie mit umgekehrter Wicklung (Rückseite wird Vorderseite). */
function flipped(geo: THREE.BufferGeometry) {
  const g2 = geo.clone();
  const idx = g2.index!;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, a);
  }
  const n = g2.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g2;
}

/** Geschwungenes Sofa: Profil um die y-Achse gedreht (Sitzfläche zur Mitte), mit Endkappen. */
export function curvedSofa(innerR: number, arc: number, o: { fabric: Mat; base: Mat }, start = -arc / 2) {
  o = { ...o, fabric: as(o.fabric, "teddy") };
  const g = group();
  const R = innerR;
  const prof: [number, number][] = [
    [R + 0.84, 0.14],
    [R + 0.86, 0.3],
    [R + 0.85, 0.66],
    [R + 0.8, 0.77],
    [R + 0.72, 0.8],
    [R + 0.64, 0.76],
    [R + 0.6, 0.66],
    [R + 0.58, 0.5],
    [R + 0.5, 0.45],
    [R + 0.12, 0.44],
    [R + 0.04, 0.42],
    [R, 0.36],
    [R, 0.2],
    [R + 0.02, 0.14],
    [R + 0.08, 0.12],
    [R + 0.78, 0.12],
    [R + 0.84, 0.14],
  ];
  const key = `csofa-${R}-${arc}-${start}`;
  const lathe = G.custom(key, () => new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 72, start, arc));
  M(lathe, o.fabric, [0, 0, 0], undefined, g);
  const shape = new THREE.Shape(prof.slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y)));
  const cap = G.custom(`csofa-cap-${R}`, () => new THREE.ShapeGeometry(shape, 8));
  const capB = G.custom(`csofa-capb-${R}`, () => flipped(cap));
  M(cap, o.fabric, [0, 0, 0], [0, start - Math.PI / 2, 0], g);
  M(capB, o.fabric, [0, 0, 0], [0, start + arc - Math.PI / 2, 0], g);
  const base = G.custom(`csofa-base-${R}-${arc}-${start}`, () =>
    new THREE.LatheGeometry(
      [
        [R + 0.7, 0],
        [R + 0.7, 0.12],
        [R + 0.12, 0.12],
        [R + 0.12, 0],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      48,
      start + 0.08,
      arc - 0.16,
    ),
  );
  M(base, o.base, [0, 0, 0], undefined, g);
  return g;
}

/** Runder Glastisch: Glasplatte, Chromring, skulpturaler Fuß. */
export function glassTable(r: number, h: number, o: { glass: Mat; metal: Mat; base: Mat }) {
  const g = group();
  M(G.cyl(r, r, 0.018, 48), o.glass, [0, h - 0.009, 0], undefined, g, { soft: true, noShadow: true });
  M(G.torus(r, 0.012, 8, 64), o.metal, [0, h - 0.009, 0], [Math.PI / 2, 0, 0], g);
  M(
    G.lathe(`gtable-${r}-${h}`, [
      [0.0001, 0],
      [r * 0.55, 0],
      [r * 0.5, 0.03],
      [r * 0.16, h * 0.35],
      [r * 0.12, h * 0.55],
      [r * 0.3, h - 0.03],
      [0.0001, h - 0.03],
    ], 40),
    o.base,
    [0, 0, 0],
    undefined,
    g,
  );
  return g;
}

/** Hängende Glaskugel mit Pflanze. */
export function terrarium(r: number, drop: number, o: { glass: Mat; cable: Mat; leaf: Mat; soil: Mat }, plant?: THREE.Object3D) {
  o = { ...o, leaf: as(o.leaf, "leaf"), soil: as(o.soil, "rubber") };
  const g = group();
  rod(g, [0, 0, 0], [0, -drop + r, 0], 0.004, o.cable, 6);
  M(G.sph(r, 32, 22), o.glass, [0, -drop, 0], undefined, g, { soft: true, noShadow: true });
  M(G.cyl(r * 0.7, r * 0.6, r * 0.25, 24), o.soil, [0, -drop - r * 0.55, 0], undefined, g);
  plant ??= plantSmall({ pot: o.soil, leaf: o.leaf, seed: Math.round(r * 100), s: r * 3.2 });
  plant.position.set(0, -drop - r * 0.45, 0);
  g.add(plant);
  M(G.torus(r * 0.22, 0.008, 6, 20), o.cable, [0, -drop + r * 0.98, 0], [Math.PI / 2, 0, 0], g);
  return g;
}

/** Schwebende Pflanzinsel: Scheibe mit Erde, kleinem Baum und leuchtendem Ring darunter. */
export function floatingPlanter(r: number, o: { body: Mat; soil: Mat; leaf: Mat; stem: Mat; glow: Mat }, seed = 1, tree?: THREE.Object3D) {
  o = { ...o, soil: as(o.soil, "rubber"), leaf: as(o.leaf, "leaf") };
  const g = group();
  M(
    G.lathe(`float-${r}`, [
      [0.0001, -0.16],
      [r * 0.55, -0.14],
      [r * 0.92, -0.05],
      [r, 0.02],
      [r * 0.96, 0.06],
      [0.0001, 0.06],
    ], 48),
    o.body,
    [0, 0, 0],
    undefined,
    g,
  );
  M(G.circle(r * 0.9, 40), o.soil, [0, 0.062, 0], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  M(G.torus(r * 0.5, 0.02, 8, 48), o.glow, [0, -0.15, 0], [Math.PI / 2, 0, 0], g, { soft: true });
  if (!tree) {
    tree = plantFig(r * 2.1, { pot: o.soil, leaf: o.leaf, stem: o.stem, seed });
    tree.scale.setScalar(0.9);
  }
  tree.position.y = 0.02;
  g.add(tree);
  return g;
}

/** Sockel des Ideenlabors: weiße Säule, leuchtendes Oktaeder, zwei Umlaufringe, Lichtkegel. */
export function ideaPedestal(o: { body: Mat; glow: Mat; ring: Mat; beam: Mat }) {
  const g = group();
  M(
    G.lathe("idea-ped", [
      [0.0001, 0],
      [0.36, 0],
      [0.36, 0.05],
      [0.26, 0.12],
      [0.2, 0.86],
      [0.3, 0.92],
      [0.3, 0.97],
      [0.0001, 0.97],
    ], 48),
    o.body,
    [0, 0, 0],
    undefined,
    g,
  );
  M(G.circle(0.26, 40), o.glow, [0, 0.975, 0], [-Math.PI / 2, 0, 0], g, { soft: true });
  M(G.custom("idea-oct-big", () => new THREE.OctahedronGeometry(0.15, 0)), o.glow, [0, 1.42, 0], [0.4, 0.5, 0.1], g, { soft: true });
  M(G.torus(0.27, 0.009, 8, 64), o.ring, [0, 1.42, 0], [Math.PI / 2 + 0.35, 0.2, 0], g);
  M(G.torus(0.33, 0.007, 8, 64), o.ring, [0, 1.42, 0], [Math.PI / 2 - 0.5, -0.4, 0], g);
  M(G.cyl(0.05, 0.24, 0.42, 32, true), o.beam, [0, 1.19, 0], undefined, g, { soft: true, noShadow: true });
  return g;
}

/** Fernrohr auf Dreibein, leicht nach oben gerichtet. */
export function telescope(o: { body: Mat; brass: Mat; legs: Mat }) {
  o = { ...o, brass: as(o.brass, "gold") };
  const g = group();
  const top: V3 = [0, 1.18, 0];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    rod(g, top, [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], 0.014, o.legs, 8);
  }
  M(G.sph(0.04, 14, 10), o.brass, top, undefined, g);
  const tubeG = group(g, [0, 1.24, 0]);
  tubeG.rotation.x = -0.16;
  M(G.cyl(0.07, 0.055, 1.1, 28), o.body, [0, 0, -0.2], [Math.PI / 2, 0, 0], tubeG);
  M(G.cyl(0.078, 0.078, 0.12, 28), o.brass, [0, 0, -0.72], [Math.PI / 2, 0, 0], tubeG);
  M(G.cyl(0.062, 0.062, 0.05, 24), o.brass, [0, 0, 0.12], [Math.PI / 2, 0, 0], tubeG);
  M(G.cyl(0.02, 0.025, 0.16, 16), o.body, [0, 0, 0.42], [Math.PI / 2, 0, 0], tubeG);
  M(G.cyl(0.03, 0.03, 0.03, 16), o.brass, [0, 0, 0.5], [Math.PI / 2, 0, 0], tubeG);
  return g;
}

/** Freistehende Glastafel mit Notizen (Notizen als Textur mit freiem Hintergrund). */
export function glassBoard(w: number, h: number, notes: THREE.Texture, o: { frame: Mat; glass: Mat }) {
  const g = group();
  for (const s of [-1, 1]) {
    B(g, 0.05, h + 0.55, 0.05, o.frame, s * (w / 2 + 0.03), 0, 0);
    RB(g, 0.08, 0.03, 0.5, 0.012, o.frame, s * (w / 2 + 0.03), 0, 0);
  }
  M(G.plane(w, h), o.glass, [0, 0.5 + h / 2, 0], undefined, g, { soft: true, noShadow: true });
  const m = mat("#ffffff", { map: notes });
  m.alphaTest = 0.5;
  M(G.plane(w * 0.96, h * 0.94), m, [0, 0.5 + h / 2, 0.006], undefined, g, { noShadow: true });
  return g;
}

/** Klebezettel auf Glas (transparenter Grund). */
export function glassNotesTexture(t: (de: string, en: string) => string) {
  return canvasTex(
    1600,
    1000,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const r = rng(41);
      g.font = `700 64px ${SANS}`;
      g.fillStyle = INK;
      g.fillText(t("Was die Stadt sagt", "What the city says"), 60, 90);
      const notes = [
        t("Im Sommer kann ich nachts nicht schlafen.", "In summer I can’t sleep at night."),
        t("Zwei Stunden Bus am Tag.", "Two hours on the bus every day."),
        t("Ich kenne meine Nachbarn nicht.", "I don’t know my neighbours."),
        t("Nirgends Schatten auf dem Schulweg.", "No shade on the way to school."),
        t("Die Miete frisst alles.", "Rent eats everything."),
        t("Nach dem Regen steht die Straße unter Wasser.", "After rain the street floods."),
        t("Wo sollen Kinder spielen?", "Where are children supposed to play?"),
        t("Strom wird jedes Jahr teurer.", "Power gets pricier every year."),
      ];
      notes.forEach((text, i) => {
        const cx = 230 + (i % 4) * 380 + (r() - 0.5) * 30;
        const cy = 320 + Math.floor(i / 4) * 360 + (r() - 0.5) * 30;
        g.save();
        g.translate(cx, cy);
        g.rotate((r() - 0.5) * 0.12);
        g.fillStyle = i % 3 === 0 ? "#F6A160" : i % 3 === 1 ? "#FFF3B8" : "#FDFBF6";
        g.fillRect(-160, -140, 320, 280);
        g.font = `500 40px ${HAND}`;
        g.fillStyle = "#22160f";
        const words = text.split(" ");
        let line = "";
        let y = -80;
        for (const wd of words) {
          const test = line ? `${line} ${wd}` : wd;
          if (g.measureText(test).width > 270) {
            g.fillText(line, -135, y);
            line = wd;
            y += 48;
          } else line = test;
        }
        g.fillText(line, -135, y);
        g.restore();
      });
    },
    { wrap: false },
  );
}

/** Lebende Wand: Blätter in vielen Grüntönen. */
/** Lebende Wand: tausende echte Blätter in mehreren Grüntönen vor dunklem Grund (lokal: XY, nach +z) */
export function livingWall(w: number, h: number, o: { frame: Mat; soil: Mat }, dense = 1) {
  const g = group();
  B(g, w + 0.08, h + 0.08, 0.06, o.frame, 0, -0.04, 0.0);
  B(g, w, h, 0.04, o.soil, 0, 0, 0.03);
  const geo = G.custom("wallleaf", () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.5, 0.35, 0, 1);
    s.quadraticCurveTo(-0.5, 0.35, 0, 0);
    const q = new THREE.ShapeGeometry(s, 4);
    // Blatt wölben
    const p = q.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.35 * p.getY(i) * (1 - p.getY(i)) - Math.abs(p.getX(i)) * 0.35);
    q.computeVertexNormals();
    return q;
  });
  const r = rng(77);
  const greens = ["#3f6a35", "#5a8a44", "#2f5430", "#7fa45a", "#4c7a50"];
  const n = Math.round(w * h * 190 * dense);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  greens.forEach((hex, gi) => {
    const im = new THREE.InstancedMesh(geo, mat(hex, { side: THREE.DoubleSide, surf: "leaf" }), Math.ceil(n / greens.length));
    for (let i = 0; i < im.count; i++) {
      const x = (r() - 0.5) * w;
      const y = r() * h;
      // Pflanzengruppen: Flecken gleicher Art
      const patch = Math.sin(x * 2.1 + gi * 1.3) + Math.cos(y * 2.7 - gi * 2.1 + x);
      const s = (patch > 0 ? 0.15 : 0.085) * (0.7 + r() * 0.7);
      e.set(-0.9 + r() * 1.1, (r() - 0.5) * 1.5, Math.PI + (r() - 0.5) * 2.2);
      m4.compose(new THREE.Vector3(x, y, 0.05 + r() * 0.1), q.setFromEuler(e), new THREE.Vector3(s, s, s));
      im.setMatrixAt(i, m4);
    }
    im.castShadow = true;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    g.add(im);
  });
  return g;
}

/** Modelltisch: weiße Platte mit Lichtkante, zwei skulpturale Füße, Kartengrund. */
export function modelTable(w: number, d: number, h: number, o: { top: Mat; base: Mat; led: Mat; map: Mat }, mapW: number, mapD: number) {
  const g = group();
  RB(g, w, 0.07, d, 0.03, o.top, 0, h - 0.07, 0);
  M(G.box(w - 0.04, 0.012, d - 0.04), o.led, [0, h - 0.078, 0], undefined, g, { soft: true });
  for (const x of [-w / 2 + 0.55, w / 2 - 0.55]) RB(g, 0.5, h - 0.08, d * 0.6, 0.12, o.base, x, 0, 0);
  M(G.plane(mapW, mapD), o.map, [0, h + 0.001, 0], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  return g;
}

/** Drohnentaxi: Kapsel mit vier Rotorringen. */
export function airTaxi(o: { body: Mat; glass: Mat; ring: Mat; accent: Mat }) {
  const g = group();
  M(G.sph(0.9, 24, 16), o.body, [0, 0, 0], undefined, g, { scale: [1, 0.55, 1.5] });
  M(G.sph(0.7, 24, 16), o.glass, [0, 0.22, 0.45], undefined, g, { scale: [0.9, 0.5, 0.9] });
  B(g, 1.9, 0.06, 0.18, o.accent, 0, -0.1, 0);
  for (const [x, z] of [
    [-1.4, -1.1],
    [1.4, -1.1],
    [-1.4, 1.1],
    [1.4, 1.1],
  ]) {
    rod(g, [Math.sign(x) * 0.6, 0.05, Math.sign(z) * 0.6], [x, 0.18, z], 0.05, o.body);
    M(G.torus(0.6, 0.06, 8, 32), o.ring, [x, 0.2, z], [Math.PI / 2, 0, 0], g);
  }
  return g;
}

/**
 * Skyline vor der Glasfront: Türme mit Gärten, Glasfassaden, Himmelsbrücken, schwebende Inseln.
 * Boden der Stadt liegt 34 m unter dem Labor; die Türme ragen bis über Augenhöhe.
 */
export function skyline(o: { white: Mat; glass: Mat; grey: Mat; green: Mat; leaf: Mat; accent: Mat; ground: Mat; glow: Mat }, seed = 7) {
  o = { ...o, leaf: as(o.leaf, "leaf") };
  const g = group();
  const r = rng(seed);
  const GROUND = -34;
  M(G.plane(260, 160), o.ground, [0, GROUND, -60], [-Math.PI / 2, 0, 0], g, { noShadow: true });
  const towers: [number, number, number][] = [];
  for (let i = 0; i < 84; i++) {
    const a = (r() - 0.5) * Math.PI * 0.95;
    const dist = 20 + Math.pow(r(), 1.4) * 58;
    const x = Math.sin(a) * dist * 1.25;
    const z = -8 - Math.cos(a) * dist;
    if (Math.abs(x) < 9 && z > -18) continue;
    const top = -8 + r() * 30 + (dist > 60 ? 8 : 0);
    towers.push([x, z, top]);
  }
  towers.forEach(([x, z, top], i) => {
    const h = top - GROUND;
    const kind = i % 6;
    const w = 3 + r() * 5;
    const tg = group(g, [x, GROUND, z], r() * Math.PI);
    if (kind === 0) {
      // Zylinder mit Gartenringen
      M(G.cyl(w * 0.5, w * 0.55, h, 28), o.white, [0, h / 2, 0], undefined, tg);
      for (let k = 1; k < 5; k++) M(G.cyl(w * 0.62, w * 0.62, 0.5, 28), o.green, [0, (h * k) / 5, 0], undefined, tg);
    } else if (kind === 1) {
      // verjüngter Glasturm mit orangefarbener Krone
      M(G.cyl(w * 0.18, w * 0.6, h, 6), o.glass, [0, h / 2, 0], undefined, tg);
      M(G.cyl(w * 0.22, w * 0.22, 1.2, 6), o.accent, [0, h - 1.2, 0], undefined, tg);
      M(G.cyl(0.15, 0.15, 6, 6), o.grey, [0, h + 3, 0], undefined, tg);
    } else if (kind === 2) {
      // gestaffelter Block mit Dachgärten
      let y = 0;
      let ww = w;
      while (y < h - 2) {
        const seg = Math.min(h - y, 6 + r() * 10);
        RB(tg, ww, seg, ww * 0.8, 0.4, o.white, 0, y, 0);
        M(G.sph(ww * 0.22, 10, 8), o.leaf, [ww * 0.25, y + seg + 0.4, 0], undefined, tg, { scale: [1, 0.6, 1] });
        y += seg;
        ww *= 0.78;
      }
    } else if (kind === 3) {
      // gedrehter Turm aus Scheiben
      const n = Math.max(6, Math.round(h / 3.2));
      for (let k = 0; k < n; k++) {
        const s = M(G.box(w, 3.0, w * 0.6), k % 3 === 0 ? o.green : o.white, [0, k * (h / n) + 1.5, 0], undefined, tg);
        s.rotation.y = k * 0.09;
      }
    } else if (kind === 4) {
      RB(tg, w, h, w, 0.6, o.glass, 0, 0, 0);
      for (let k = 1; k < 6; k++) B(tg, w * 1.04, 0.35, w * 1.04, o.white, 0, (h * k) / 6, 0);
    } else {
      // Kuppel / Halle
      M(G.cyl(w, w, h * 0.6, 32), o.white, [0, (h * 0.6) / 2, 0], undefined, tg);
      M(G.sph(w, 32, 16), o.glass, [0, h * 0.6, 0], undefined, tg, { scale: [1, 0.55, 1] });
    }
  });
  // Himmelsbrücken zwischen benachbarten Türmen
  for (let i = 0; i < towers.length - 1; i += 3) {
    const [x0, z0, t0] = towers[i];
    const [x1, z1, t1] = towers[i + 1];
    const y = Math.min(t0, t1) - 6;
    if (Math.hypot(x1 - x0, z1 - z0) < 30 && y > GROUND + 6) rod(g, [x0, y, z0], [x1, y, z1], 0.6, o.white, 8);
  }
  // schwebende Inseln mit Bäumen
  for (let i = 0; i < 7; i++) {
    const x = (r() - 0.5) * 70;
    const z = -16 - r() * 40;
    const y = -4 + r() * 10;
    const ig = group(g, [x, y, z]);
    M(G.cyl(3 + r() * 2, 1.2, 1.4, 28), o.white, [0, 0, 0], undefined, ig);
    M(G.torus(2.2, 0.15, 6, 32), o.glow, [0, -0.75, 0], [Math.PI / 2, 0, 0], ig, { soft: true });
    for (let k = 0; k < 4; k++) M(G.sph(0.9 + r() * 0.7, 12, 8), o.leaf, [(r() - 0.5) * 3, 1.4 + r(), (r() - 0.5) * 3], undefined, ig);
  }
  return g;
}

