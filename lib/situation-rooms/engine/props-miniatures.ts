import * as THREE from "three";
import { B, C, G, M, bake, group, mat, rod, type V3 } from "./kit";
import { canvasTex, SANS } from "./textures";

/**
 * Zukunftsstadt: Miniaturmodelle der sieben Ideen vom Board „Ideen der Bevölkerung“ auf einem frei
 * schwebenden Ausstellungsband im Bogen. Stil eines Architekturmodells: Bauten weiß, nur die Innovation
 * selbst farbig (Superbäume, High Line, Fahrradbrücke, Seilbahn, Bach, Solardächer, schwimmende Häuser).
 *
 * Ursprung: Mittelpunkt des Bogens am Boden – dort steht man und sieht alle Modelle; der Bogen liegt
 * bei −z. Reihenfolge von links nach rechts wie auf dem Board.
 */
type T = (de: string, en: string) => string;

export const MINI_ARC = { r: 2.3, a: 0.7, band: 0.56, top: 0.95, roof: 2.5 };

export function miniatureArc(t: T, o: { white: THREE.Material; chrome: THREE.Material }) {
  const g = group();
  const { r: R, a: A, band: BW, top: TOP, roof: ROOF } = MINI_ARC;
  const TH = 0.05;
  const ro = R + BW / 2;
  const ri = R - BW / 2;
  const P = (r: number, th: number, y: number): V3 => [r * Math.sin(th), y, -r * Math.cos(th)];
  // Kreisringsegment von r1 bis r2, Unterkante bei y = 0
  const arcGeo = (key: string, r1: number, r2: number, h: number, a = A) =>
    G.custom(`miniArc${key}`, () => {
      const s = new THREE.Shape();
      s.absarc(0, 0, r2, Math.PI / 2 - a, Math.PI / 2 + a, false);
      s.absarc(0, 0, r1, Math.PI / 2 + a, Math.PI / 2 - a, true);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 72 });
      geo.rotateX(-Math.PI / 2);
      return geo;
    });
  const dark = mat("#2b2d2f", { surf: "matte" });
  // Ausstellungsband mit Schattenfuge darunter, schwebt auf schrägen Finnen
  M(arcGeo("top", ri, ro, TH), o.white, [0, TOP - TH, 0], undefined, g);
  M(arcGeo("gap", ri + 0.03, ro - 0.03, 0.02), dark, [0, TOP - TH - 0.02, 0], undefined, g);
  M(arcGeo("edge", ri - 0.005, ri, TH * 0.4), o.chrome, [0, TOP - TH * 0.7, 0], undefined, g);
  M(arcGeo("foot", R - 0.15, R + 0.15, 0.012), o.white, [0, 0, 0], undefined, g);
  const fin = G.custom("miniFin", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.13, 0.012);
    s.lineTo(0.11, 0.012);
    s.lineTo(BW / 2 - 0.05, TOP - TH - 0.02);
    s.lineTo(-BW / 2 + 0.05, TOP - TH - 0.02);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: false });
    geo.translate(0, 0, -0.013);
    geo.rotateY(Math.PI / 2);
    return geo;
  });
  for (const th of [-A + 0.1, -A / 3, A / 3, A - 0.1]) M(fin, o.white, P(R, th, 0), [0, -th, 0], g);

  const ex: { title: string; what: string; build: (p: THREE.Object3D) => void }[] = [
    { title: t("Singapur", "Singapore"), what: t("Superbäume", "Supertrees"), build: singapore },
    { title: "New York", what: t("Park auf Gleisen", "Park on rails"), build: highLine },
    { title: t("Kopenhagen", "Copenhagen"), what: t("Fahrradbrücke", "Bicycle bridge"), build: bikeBridge },
    { title: "Medellín", what: t("Seilbahn", "Cable car"), build: cableCar },
    { title: "Seoul", what: t("Bach statt Autobahn", "Stream, not motorway"), build: stream },
    { title: "Freiburg", what: t("Solarsiedlung", "Solar estate"), build: solarEstate },
    { title: "Amsterdam", what: t("Schwimmende Häuser", "Floating homes"), build: floatingHomes },
  ];
  const span = A - 0.09;
  const step = (2 * span) / (ex.length - 1);
  const TILE = 0.4;

  // Dach-Band auf schlanken Stäben hinter den Modellen, darunter je ein Einbaustrahler pro Modell
  M(arcGeo("roof", R - 0.27, R + 0.27, 0.045), o.white, [0, ROOF, 0], undefined, g);
  M(arcGeo("roofEdge", R - 0.275, R - 0.27, 0.045), o.chrome, [0, ROOF, 0], undefined, g);
  const rodR = ro - 0.035;
  const rods = [-(A - 0.03), ...Array.from({ length: ex.length - 1 }, (_, i) => -span + (i + 0.5) * step), A - 0.03];
  for (const th of rods) rod(g, P(rodR, th, TOP), P(rodR, th, ROOF), 0.007, o.chrome, 10);
  for (let i = 0; i < ex.length; i++) {
    const th = -span + i * step;
    M(G.circle(0.05, 28), dark, P(R - 0.02, th, ROOF - 0.0008), [Math.PI / 2, 0, 0], g, { noShadow: true });
    M(G.ring(0.05, 0.058, 28), o.chrome, P(R - 0.02, th, ROOF - 0.0009), [Math.PI / 2, 0, 0], g, { noShadow: true });
  }

  const plaque = mat("#e9e6e0", { surf: "matte" });
  ex.forEach((e, i) => {
    const th = -span + i * step;
    const tg = group(g, P(R, th, TOP), -th);
    // Modell im Maßstab der 0,38-m-Platte gebaut, auf die Kachel gebracht
    const m = group(tg, [0, 0, -0.03]);
    m.scale.setScalar(TILE / 0.38);
    e.build(m);
    // Schildchen an der Vorderkante, schräg zum Betrachter (hinten auf einem Klötzchen)
    const tagZ = BW / 2 - 0.05;
    B(tg, 0.2, 0.016, 0.02, plaque, 0, 0, tagZ - 0.02);
    const tag = group(tg, [0, 0.017, tagZ]);
    tag.rotation.x = 0.55;
    B(tag, 0.27, 0.01, 0.058, plaque, 0, -0.01, 0);
    const lab = canvasTex(520, 100, (c, w, h) => {
      c.fillStyle = "#fbfaf7";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#1d1b1a";
      c.textBaseline = "middle";
      c.font = `600 38px ${SANS}`;
      c.fillText(e.title, 22, h * 0.32);
      c.fillStyle = "rgba(29,27,26,0.62)";
      c.font = `400 30px ${SANS}`;
      c.fillText(e.what, 22, h * 0.72);
    }, { wrap: false });
    M(G.plane(0.25, 0.048), mat("#ffffff", { map: lab, surf: "paper" }), [0, 0.0006, 0], [-Math.PI / 2, 0, 0], tag, { noShadow: true });
  });
  return bake(g);
}

// ---------------------------------------------------------------------------
// Material der Modelle (Architekturmodell: weiß, Innovation farbig)
// ---------------------------------------------------------------------------

const K = {
  white: () => mat("#f3f1ec", { surf: "matte" }),
  base: () => mat("#dcd8d1", { surf: "matte" }),
  water: () => mat("#5d87a3", { surf: "lacquer" }),
  green: () => mat("#76a05a", { surf: "matte" }),
  greenDark: () => mat("#4f7a43", { surf: "matte" }),
  steel: () => mat("#55595c", { surf: "metal" }),
};

/** Einfacher Zufall mit Startwert (gleiche Modelle bei jedem Laden) */
function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** Grundplatte 0,38 × 0,38, Oberkante bei y = 0.016 */
function plate(p: THREE.Object3D, m: THREE.Material) {
  B(p, 0.38, 0.016, 0.38, m, 0, 0, 0);
  return 0.016;
}

function tree(p: THREE.Object3D, x: number, y: number, z: number, s: number, leaf: THREE.Material, stem: THREE.Material) {
  rod(p, [x, y, z], [x, y + s * 0.9, z], 0.0016, stem, 5);
  M(G.sph(s * 0.55, 10, 8), leaf, [x, y + s * 1.05, z], undefined, p);
}

// Singapur: Superbäume – Betonkern, Stahlrippen, die oben zum Schirm aufgehen, ein Steg dazwischen
function singapore(p: THREE.Object3D) {
  const y0 = plate(p, mat("#5f7f55", { surf: "matte" }));
  const core = mat("#8b8190", { surf: "matte" });
  const rib = mat("#6e4f86", { surf: "metal" });
  const trees: [number, number, number][] = [
    [-0.1, -0.07, 0.22],
    [0.07, -0.1, 0.26],
    [0.11, 0.07, 0.17],
    [-0.06, 0.09, 0.15],
  ];
  for (const [x, z, h] of trees) {
    C(p, 0.007, 0.012, h * 0.82, core, x, y0, z, 12);
    const top = y0 + h;
    const rTop = h * 0.3;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      rod(p, [x + Math.cos(a) * 0.01, y0 + h * 0.18, z + Math.sin(a) * 0.01], [x + Math.cos(a + 0.35) * rTop, top, z + Math.sin(a + 0.35) * rTop], 0.002, rib, 4);
    }
    M(G.torus(rTop, 0.003, 6, 36), rib, [x, top, z], [Math.PI / 2, 0, 0], p);
    M(G.torus(rTop * 0.55, 0.0022, 6, 28), rib, [x, top - h * 0.02, z], [Math.PI / 2, 0, 0], p);
  }
  // Steg zwischen den beiden höchsten Bäumen
  const [a, b] = [trees[0], trees[1]];
  const y = y0 + 0.15;
  rod(p, [a[0], y, a[1]], [b[0], y, b[1]], 0.004, K.white(), 6);
  const g2 = K.greenDark();
  const r = rand(5);
  for (let i = 0; i < 14; i++) M(G.sph(0.012 + r() * 0.01, 8, 6), g2, [(r() - 0.5) * 0.34, y0 + 0.006, (r() - 0.5) * 0.34], undefined, p);
}

// New York: High Line – Stahlviadukt mit grünem Band oben, weiße Blöcke links und rechts
function highLine(p: THREE.Object3D) {
  const y0 = plate(p, K.base());
  const steel = K.steel();
  const white = K.white();
  const deckY = y0 + 0.06;
  for (const x of [-0.15, -0.05, 0.05, 0.15]) for (const z of [-0.022, 0.022]) B(p, 0.007, 0.06, 0.007, steel, x, y0, z);
  B(p, 0.38, 0.012, 0.062, steel, 0, deckY, 0);
  B(p, 0.37, 0.006, 0.046, K.green(), 0, deckY + 0.012, 0);
  B(p, 0.06, 0.0062, 0.02, mat("#c9b99a", { surf: "matte" }), -0.05, deckY + 0.012, 0.004);
  for (const z of [-0.03, 0.03]) B(p, 0.38, 0.01, 0.002, white, 0, deckY + 0.012, z);
  const r = rand(11);
  const leaf = K.greenDark();
  for (let i = 0; i < 7; i++) tree(p, -0.16 + i * 0.053 + (r() - 0.5) * 0.02, deckY + 0.018, (r() - 0.5) * 0.026, 0.014, leaf, steel);
  for (const [x, z, w, h, d] of [
    [-0.13, -0.13, 0.11, 0.2, 0.1],
    [0.0, -0.135, 0.09, 0.14, 0.09],
    [0.125, -0.13, 0.11, 0.25, 0.1],
    [-0.12, 0.13, 0.12, 0.1, 0.09],
    [0.1, 0.135, 0.13, 0.085, 0.08],
  ] as [number, number, number, number, number][])
    B(p, w, h, d, white, x, y0, z);
}

// Kopenhagen: Cykelslangen – orangefarbenes Fahrradband schlängelt sich auf Stützen über das Wasser
function bikeBridge(p: THREE.Object3D) {
  plate(p, K.water());
  const white = K.white();
  const quay = K.base();
  B(p, 0.38, 0.03, 0.1, quay, 0, 0, -0.14);
  B(p, 0.38, 0.03, 0.06, quay, 0, 0, 0.16);
  for (const [x, w, h] of [
    [-0.13, 0.11, 0.16],
    [0.0, 0.1, 0.12],
    [0.13, 0.11, 0.19],
  ] as [number, number, number][])
    B(p, w, h, 0.075, white, x, 0.03, -0.15);
  const orange = mat("#d9572b", { surf: "matte" });
  const curve = new THREE.CatmullRomCurve3(
    ([
      [-0.19, -0.075],
      [-0.1, -0.03],
      [-0.03, 0.05],
      [0.05, 0.06],
      [0.12, 0.0],
      [0.19, -0.02],
    ] as [number, number][]).map(([x, z]) => new THREE.Vector3(x, 0, z)),
  );
  const pts = curve.getPoints(24);
  const y = 0.05;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = a.distanceTo(b) + 0.002;
    const ang = Math.atan2(b.z - a.z, b.x - a.x);
    const seg = M(G.box(len, 0.006, 0.034), orange, [(a.x + b.x) / 2, y, (a.z + b.z) / 2], [0, -ang, 0], p);
    seg.castShadow = true;
    if (i % 4 === 2) rod(p, [a.x, 0.016, a.z], [a.x, y - 0.003, a.z], 0.0025, white, 6);
  }
}

// Medellín: Metrocable – Terrassenhang dicht mit Häusern, Stützen, Seil und rote Gondeln
function cableCar(p: THREE.Object3D) {
  const y0 = plate(p, mat("#a59a7d", { surf: "matte" }));
  const hx = 0.03;
  const hz = -0.04;
  const earth = mat("#9c9168", { surf: "matte" });
  const STEP = 0.026;
  const radii = [0.145, 0.115, 0.086, 0.058, 0.034];
  // Hang steigt nach hinten an: jede Terrasse rückt ein Stück nach hinten rechts
  const cx = (i: number) => hx + i * 0.011;
  const cz = (i: number) => hz - i * 0.016;
  radii.forEach((r, i) => C(p, r, r + 0.004, STEP, earth, cx(i), y0 + i * STEP, cz(i), 40));
  const r = rand(23);
  const cols = [mat("#b8644a", { surf: "matte" }), mat("#cf8a5c", { surf: "matte" }), K.white(), mat("#d9c3a0", { surf: "matte" })];
  radii.forEach((ro, i) => {
    const y = y0 + (i + 1) * STEP;
    const n = Math.round((Math.PI * (ro * ro - (radii[i + 1] ?? 0) ** 2)) / 0.0005);
    for (let k = 0, tries = 0; k < n && tries < n * 12; tries++) {
      const s = 0.012 + r() * 0.006;
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (ro - s * 0.75);
      const x = cx(i) + Math.cos(a) * d;
      const z = cz(i) + Math.sin(a) * d;
      const inner = radii[i + 1];
      if (inner !== undefined && Math.hypot(x - cx(i + 1), z - cz(i + 1)) < inner + s * 0.75) continue;
      if (i === radii.length - 1 && d < 0.026) continue;
      B(p, s, s * (0.7 + r() * 0.5), s, cols[(k + i) % cols.length], x, y - 0.002, z, r() * 1.4);
      k++;
    }
  });
  // Häuser auch unten auf der Ebene
  for (let k = 0; k < 18; k++) {
    const x = (r() - 0.5) * 0.34;
    const z = (r() - 0.5) * 0.34;
    if (Math.hypot(x - hx, z - hz) < 0.16) continue;
    const s = 0.014 + r() * 0.006;
    B(p, s, s * 0.8, s, cols[k % cols.length], x, y0, z, r() * 1.5);
  }
  const white = K.white();
  const top = y0 + radii.length * STEP;
  const st1: V3 = [-0.15, y0, 0.14];
  B(p, 0.05, 0.03, 0.04, white, st1[0], st1[1], st1[2]);
  const tx = cx(radii.length - 1);
  const tz = cz(radii.length - 1);
  B(p, 0.04, 0.026, 0.034, white, tx, top, tz);
  const c1: V3 = [st1[0], st1[1] + 0.045, st1[2]];
  const c2: V3 = [tx, top + 0.042, tz];
  const steel = K.steel();
  rod(p, c1, c2, 0.0012, steel, 4);
  const at = (f: number): V3 => [c1[0] + (c2[0] - c1[0]) * f, c1[1] + (c2[1] - c1[1]) * f, c1[2] + (c2[2] - c1[2]) * f];
  for (const f of [0.38, 0.7]) {
    const [x, y, z] = at(f);
    const ground = radii.reduce((h, rr, i) => (Math.hypot(x - cx(i), z - cz(i)) < rr ? y0 + (i + 1) * STEP : h), y0);
    rod(p, [x, ground, z], [x, y + 0.004, z], 0.0022, steel, 5);
  }
  const red = mat("#c0392b", { surf: "lacquer" });
  for (const f of [0.2, 0.52, 0.84]) {
    const [x, y, z] = at(f);
    rod(p, [x, y, z], [x, y - 0.012, z], 0.0008, steel, 4);
    B(p, 0.016, 0.014, 0.014, red, x, y - 0.026, z);
  }
}

// Seoul: Cheonggyecheon – abgesenkter Bach mit grünen Ufern und Trittsteinen zwischen zwei Straßen
function stream(p: THREE.Object3D) {
  const y0 = plate(p, K.base());
  const white = K.white();
  const street = mat("#c8c5bf", { surf: "matte" });
  B(p, 0.38, 0.03, 0.115, street, 0, y0, -0.1325);
  B(p, 0.38, 0.03, 0.115, street, 0, y0, 0.1325);
  B(p, 0.38, 0.004, 0.15, K.green(), 0, y0, 0);
  B(p, 0.38, 0.006, 0.06, K.water(), 0, y0 + 0.002, 0);
  for (const [x, z] of [
    [0.06, -0.022],
    [0.068, -0.006],
    [0.06, 0.01],
    [0.068, 0.026],
  ])
    B(p, 0.012, 0.01, 0.011, white, x, y0 + 0.002, z);
  const r = rand(31);
  const leaf = K.greenDark();
  const stem = K.steel();
  for (let i = 0; i < 6; i++) for (const z of [-0.08, 0.08]) tree(p, -0.17 + i * 0.068 + (r() - 0.5) * 0.01, y0 + 0.03, z, 0.016, leaf, stem);
  for (const [x, z, w, h, d] of [
    [-0.13, -0.15, 0.1, 0.2, 0.07],
    [-0.01, -0.15, 0.11, 0.15, 0.07],
    [0.12, -0.15, 0.1, 0.23, 0.07],
    [-0.11, 0.155, 0.13, 0.04, 0.06],
    [0.09, 0.155, 0.14, 0.05, 0.06],
  ] as [number, number, number, number, number][])
    B(p, w, h, d, white, x, y0 + 0.03, z);
}

// Freiburg: Solarsiedlung – bunte Reihenhäuser, große geneigte Solardächer
function solarEstate(p: THREE.Object3D) {
  const y0 = plate(p, mat("#86a46a", { surf: "matte" }));
  const path = K.base();
  B(p, 0.38, 0.003, 0.04, path, 0, y0, 0.0);
  const grid = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#1f2d4c";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(190,205,230,0.55)";
    c.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo((i * w) / 4, 0);
      c.lineTo((i * w) / 4, h);
      c.moveTo(0, (i * h) / 4);
      c.lineTo(w, (i * h) / 4);
      c.stroke();
    }
  });
  const solar = mat("#ffffff", { map: grid, surf: "lacquer" });
  const facades = ["#d8a03a", "#b8463a", "#4f7fa8", "#e6dfd2", "#6f9a55"].map((c) => mat(c, { surf: "matte" }));
  const hw = 0.074;
  for (const [z, n] of [
    [-0.1, 5],
    [0.105, 4],
  ] as [number, number][]) {
    for (let i = 0; i < n; i++) {
      const x = -((n - 1) * hw) / 2 + i * hw;
      const h = 0.07;
      B(p, hw - 0.004, h, 0.09, facades[(i + (z > 0 ? 2 : 0)) % facades.length], x, y0, z);
      // Pultdach mit Modulen, zur Sonne (zum Betrachter) geneigt, steht vorn über
      const roof = group(p, [x, y0 + h + 0.018, z + 0.004]);
      roof.rotation.x = 0.36;
      B(roof, hw - 0.002, 0.004, 0.11, solar, 0, -0.002, 0);
    }
  }
}

// Amsterdam: schwimmende Häuser – Steg in der Mitte, Häuser auf Pontons beidseitig
function floatingHomes(p: THREE.Object3D) {
  plate(p, K.water());
  const wood = mat("#b08a5c", { surf: "wood" });
  const pont = mat("#b9b6b0", { surf: "matte" });
  B(p, 0.38, 0.008, 0.03, wood, 0, 0.016, 0);
  const bodies = [K.white(), mat("#3b3b3b", { surf: "matte" }), mat("#c9b08a", { surf: "wood" })];
  const glassDark = mat("#2c3a44", { surf: "glass" });
  for (const [x, z, h, k] of [
    [-0.12, -0.085, 0.065, 0],
    [0.0, -0.09, 0.095, 1],
    [0.12, -0.085, 0.07, 2],
    [-0.07, 0.095, 0.09, 2],
    [0.08, 0.095, 0.065, 0],
  ] as [number, number, number, number][]) {
    B(p, 0.085, 0.012, 0.085, pont, x, 0.012, z);
    B(p, 0.072, h, 0.072, bodies[k], x, 0.024, z);
    B(p, 0.078, 0.004, 0.078, K.white(), x, 0.024 + h, z);
    // Fensterband zum Steg und zum Wasser
    for (const side of [-1, 1]) B(p, 0.054, h * 0.5, 0.002, glassDark, x, 0.024 + h * 0.3, z + side * 0.0365);
    B(p, 0.014, 0.004, Math.abs(z) - 0.057, wood, x, 0.02, z / 2 + Math.sign(z) * 0.005);
  }
}
