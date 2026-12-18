import * as THREE from "three";
import { G, M, group, mat, rod } from "./kit";
import { LENGUINI_LOOK, type Tiger } from "./tiger";
import type { Kluft, KluftFace, KluftHand, KluftHead, KluftNeck } from "../berufe";

/**
 * Berufskleidung für Lenguini (Berufskompass, Raum A): Oberteil in den Farben des Berufs, dazu
 * Kopfbedeckung, Brille, etwas am Hals und ein Werkzeug in der Hand. Nur für die stehende Haltung.
 *
 * Koordinaten wie im Filmfundus (cast.ts): Kopf lokal mit Ursprung oben am Hals, Blick nach +z,
 * Schädel um (0; 0,17; 0), Ohren bei (±0,148; 0,326; −0,044), Augen bei (±0,076; 0,196; 0,134).
 * Körper lokal: Halsansatz `tg.neckAt`, die linke Pfote hält vor dem Bauch (dort liegt sonst das
 * Klemmbrett), die rechte hängt bei (−0,268; 0,543; 0,055) – Taschen und Werkzeug hängen an ihr.
 */

const HEAD_AT: [number, number, number] = [0, 0.318, -0.012];
/** Lage des Klemmbretts vor dem Bauch: dort hält die linke Pfote alles Flache */
const HOLD_POS: [number, number, number] = [0.035, 0.635, 0.255];
const HOLD_ROT: [number, number, number] = [-0.38, 0.05, 0.1];
/** rechte Pfote im Unterarm-Raum (Ellbogen = Ursprung) */
const PAW_R: [number, number, number] = [-0.016, -0.222, 0.075];

/** Dinge, die die rechte Pfote trägt (beim Winken würden sie mitfliegen) */
const RIGHT: ReadonlySet<KluftHand> = new Set(["koffer", "eimer", "aktentasche", "hantel", "hammer", "rohrzange", "schluessel"]);
export const rightHand = (k: Kluft | null) => !!k?.hand && RIGHT.has(k.hand);

const own = new Set<THREE.BufferGeometry>();
/** Geometrie nur für diese Figur (nach der Brust geformt): beim Ablegen wegwerfen */
const mine = <T extends THREE.BufferGeometry>(g: T) => {
  own.add(g);
  return g;
};

// ---------------------------------------------------------------------------
// Kopf
// ---------------------------------------------------------------------------

const dome = (r: number) => G.custom(`kluft-dome-${r}`, () => new THREE.SphereGeometry(r, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2));
/** Schirm vorn: flache halbe Scheibe nach +z */
const visor = (r: number, depth: number) =>
  G.custom(`kluft-visor-${r}-${depth}`, () => {
    const s = new THREE.Shape();
    s.absellipse(0, 0, r, depth, 0, Math.PI, false, 0);
    s.lineTo(r, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 24 });
    g.rotateX(Math.PI / 2);
    return g;
  });
/** Krempe: Ring von ri bis ro, außen um `drop` abfallend */
const brim = (key: string, ri: number, ro: number, drop: number, th = 0.008) =>
  G.custom(`kluft-brim-${key}`, () => {
    const pts: THREE.Vector2[] = [];
    const n = 6;
    for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(ri + ((ro - ri) * i) / n, (-drop * (i * i)) / (n * n)));
    for (let i = n; i >= 0; i--) pts.push(new THREE.Vector2(ri + ((ro - ri) * i) / n, (-drop * (i * i)) / (n * n) - th));
    pts.push(pts[0].clone());
    return new THREE.LatheGeometry(pts, 40);
  });

/** Nackenschutz des Feuerwehrhelms: abfallende Krempe nur hinten (Lathe: phi 0 = vorn) */
const neckGuard = () =>
  G.custom("kluft-neckguard", () => {
    const pts: THREE.Vector2[] = [];
    const n = 6;
    const ri = 0.13;
    const ro = 0.178;
    const drop = 0.07;
    for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(ri + ((ro - ri) * i) / n, (-drop * (i * i)) / (n * n)));
    for (let i = n; i >= 0; i--) pts.push(new THREE.Vector2(ri + ((ro - ri) * i) / n, (-drop * (i * i)) / (n * n) - 0.01));
    pts.push(pts[0].clone());
    return new THREE.LatheGeometry(pts, 28, Math.PI / 2 + 0.35, Math.PI - 0.7);
  });

function head(id: KluftHead, color?: string): THREE.Object3D | null {
  const g = group();
  g.position.set(...HEAD_AT);
  g.rotation.x = -0.1;
  if (id === "helm") {
    // Schutzhelm: Schale mit Mittelgrat, schmaler Rand, Schirm vorn
    const shell = mat(color ?? "#F4F1EA", { surf: "plastic" });
    const h = group(g, [0, -0.022, 0.004]);
    h.scale.setScalar(1.2);
    M(dome(0.132), shell, [0, -0.01, 0], undefined, h, { scale: [1, 0.86, 1.12] });
    M(G.box(0.03, 0.03, 0.27), shell, [0, 0.098, 0], undefined, h);
    M(brim("helm", 0.128, 0.148, 0.012), shell, [0, -0.008, 0], undefined, h, { scale: [1, 1, 1.12] });
    M(visor(0.1, 0.07), shell, [0, -0.012, 0.13], [-0.12, 0, 0], h);
  } else if (id === "zimmerhut") {
    // Zimmermannshut: schwarzer Filz, breite flache Krempe
    const felt = mat(color ?? "#1F1C1A", { surf: "velvet" });
    M(G.cyl(0.092, 0.1, 0.105, 32), felt, [0, 0.0525, 0], undefined, g);
    M(G.circle(0.092, 32), felt, [0, 0.105, 0], [-Math.PI / 2, 0, 0], g);
    M(brim("zimmer", 0.096, 0.26, 0.012), felt, [0, 0.004, 0], undefined, g);
    M(G.cyl(0.101, 0.101, 0.02, 32, true), mat("#0f0d0c", { surf: "linen" }), [0, 0.014, 0], undefined, g);
  } else if (id === "cap") {
    const cloth = mat(color ?? "#2C4F7C", { surf: "linen" });
    M(dome(0.122), cloth, [0, -0.012, 0], undefined, g, { scale: [1, 0.62, 1.08] });
    M(visor(0.1, 0.1), cloth, [0, -0.012, 0.12], [-0.18, 0, 0], g);
    M(G.sph(0.012, 10, 8), cloth, [0, 0.064, 0], undefined, g);
  } else if (id === "polizei") {
    // Schirmmütze: Deckel oval, Band dunkel, schwarzer Schirm, Abzeichen
    const cloth = mat(color ?? "#27334E", { surf: "linen" });
    const band = mat("#151a26", { surf: "linen" });
    M(G.cyl(0.128, 0.1, 0.07, 32), cloth, [0, 0.035, 0], undefined, g, { scale: [1, 1, 1.1] });
    M(G.circle(0.128, 32), cloth, [0, 0.07, 0], [-Math.PI / 2, 0, 0], g, { scale: [1, 1.1, 1] });
    M(G.cyl(0.103, 0.101, 0.03, 32, true), band, [0, 0.015, 0], undefined, g, { scale: [1, 1, 1.1] });
    M(visor(0.095, 0.075), mat("#0e0e10", { surf: "lacquer" }), [0, 0.0, 0.1], [-0.3, 0, 0], g);
    M(G.cyl(0.016, 0.016, 0.006, 16), mat("#c9a24b", { surf: "gold" }), [0, 0.045, 0.118], [Math.PI / 2 - 0.15, 0, 0], g);
  } else if (id === "feuerwehr") {
    // Feuerwehrhelm: hohe Schale, Nackenschutz hinten, reflektierendes Band
    const shell = mat(color ?? "#D7DF3C", { surf: "lacquer" });
    const h = group(g, [0, -0.018, 0.004]);
    h.scale.setScalar(1.18);
    M(dome(0.135), shell, [0, -0.02, 0], undefined, h, { scale: [1, 1.02, 1.14] });
    // vorn ein schmaler Rand, hinten der lange Nackenschutz
    M(brim("feuer-lip", 0.13, 0.145, 0.004, 0.008), shell, [0, -0.02, 0], undefined, h, { scale: [1, 1, 1.12] });
    M(neckGuard(), shell, [0, -0.02, -0.004], undefined, h, { scale: [1, 1, 1.12] });
    M(G.cyl(0.136, 0.136, 0.022, 36, true), mat("#e9e9e4", { surf: "plastic" }), [0, 0.012, 0], undefined, h, { scale: [1, 1, 1.14] });
    M(G.box(0.026, 0.03, 0.27), shell, [0, 0.118, 0], undefined, h);
  } else if (id === "beret") {
    const wool = mat(color ?? "#1E1E1E", { surf: "velvet" });
    const b = group(g, [0.025, 0.02, 0]);
    b.rotation.z = -0.32;
    M(G.sph(0.145, 30, 14), wool, [0, 0.018, 0], undefined, b, { scale: [1, 0.3, 1] });
    M(G.torus(0.1, 0.012, 8, 30), wool, [0, 0, 0], [Math.PI / 2, 0, 0], b);
    M(G.cyl(0.004, 0.006, 0.026, 8), wool, [0, 0.067, 0], undefined, b);
  }
  return g;
}

/**
 * Kopfhörer und Headset, im Kopf-Raum gebaut: die Muscheln sitzen außen auf dem Wangenfell (Breite per
 * Strahl gemessen), der Bügel läuft schräg hinter den Ohren über den Kopf.
 */
function phones(id: "kopfhoerer" | "headset", tg: Tiger, color?: string): THREE.Object3D {
  const g = group();
  const plastic = mat(color ?? "#2B2522", { surf: "plastic" });
  const pad = mat("#1a1615", { surf: "leather" });
  const y = 0.165;
  const z = -0.055;
  // halbe Kopfbreite in Muschelhöhe (Fell und Wangen inklusive), sonst ein Schätzwert
  let half = 0.22;
  const skin = tg.head.children.find((o) => (o as THREE.Mesh).isMesh && !o.userData.kluft) as THREE.Mesh | undefined;
  if (skin) {
    tg.head.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    let w = 0;
    for (const s of [-1, 1]) {
      const o = tg.head.localToWorld(new THREE.Vector3(s * 0.7, y, z));
      const d = tg.head.localToWorld(new THREE.Vector3(0, y, z)).sub(o).normalize();
      rc.set(o, d);
      const h = rc.intersectObject(skin, false)[0];
      if (h) w = Math.max(w, Math.abs(tg.head.worldToLocal(h.point.clone()).x));
    }
    if (w > 0.1) half = w + 0.016;
  }
  const R = half + 0.02;
  const band = group(g, [0, y, z]);
  band.rotation.x = -0.62;
  M(G.custom(`kluft-band-${R.toFixed(3)}`, () => new THREE.TorusGeometry(R, 0.012, 8, 48, Math.PI)), plastic, [0, 0, 0], undefined, band);
  for (const s of id === "headset" ? [-1] : [-1, 1]) {
    const cup = group(g, [s * R, y, z]);
    M(G.cyl(0.064, 0.064, 0.04, 28), plastic, [0, 0, 0], [0, 0, Math.PI / 2], cup);
    M(G.cyl(0.056, 0.056, 0.022, 28), pad, [-s * 0.028, 0, 0], [0, 0, Math.PI / 2], cup);
  }
  if (id === "headset") {
    // Mikrofonbügel von der rechten Muschel am Wangenfell entlang zum Mund
    const boom = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-R, y - 0.03, z + 0.03),
      new THREE.Vector3(-R + 0.005, y - 0.06, z + 0.12),
      new THREE.Vector3(-R + 0.05, y - 0.08, z + 0.21),
      new THREE.Vector3(-0.13, 0.085, 0.215),
      new THREE.Vector3(-0.07, 0.082, 0.232),
    ]);
    M(G.custom(`kluft-boom-${R.toFixed(3)}`, () => new THREE.TubeGeometry(boom, 32, 0.006, 6)), plastic, [0, 0, 0], undefined, g);
    M(G.sph(0.016, 12, 8), plastic, [-0.064, 0.082, 0.234], undefined, g, { scale: [1.4, 1, 1] });
  }
  return g;
}

function face(id: KluftFace): THREE.Object3D {
  const g = group();
  if (id === "brille") {
    // eckige Brille mit dunklem Rand
    const frame = mat("#2a2320", { surf: "plastic" });
    for (const s of [-1, 1]) {
      const lg = group(g, [s * 0.079, 0.198, 0.19]);
      lg.rotation.y = s * 0.16;
      M(G.torus(0.05, 0.0055, 6, 4), frame, [0, 0, 0], [0, 0, Math.PI / 4], lg, { scale: [1.22, 0.86, 1] });
      rod(g, [s * 0.123, 0.205, 0.178], [s * 0.19, 0.215, 0.02], 0.004, frame, 6);
    }
    M(G.box(0.05, 0.006, 0.006), frame, [0, 0.212, 0.196], undefined, g);
  } else {
    // Schutzbrille: gebogenes Sichtfeld, Gummiband um den Kopf
    const clear = mat("#d9ecf2", { transparent: true, opacity: 0.38, side: THREE.DoubleSide, surf: "glass" });
    const strap = mat("#2b2b2b", { surf: "rubber" });
    M(G.custom("kluft-goggle", () => new THREE.CylinderGeometry(0.225, 0.225, 0.075, 32, 1, true, -1.0, 2.0)), clear, [0, 0.196, -0.012], undefined, g);
    M(G.custom("kluft-goggle-rim", () => new THREE.TorusGeometry(0.226, 0.006, 6, 32, 2.0)), strap, [0, 0.234, -0.012], [Math.PI / 2, 0, Math.PI / 2 - 1.0], g);
    M(G.custom("kluft-goggle-rim", () => new THREE.TorusGeometry(0.226, 0.006, 6, 32, 2.0)), strap, [0, 0.158, -0.012], [Math.PI / 2, 0, Math.PI / 2 - 1.0], g);
    M(G.torus(0.214, 0.008, 6, 40), strap, [0, 0.196, -0.03], [Math.PI / 2, 0, 0], g);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Hals: an die Brust angelegt (Abstand per Strahl auf den Körper gemessen)
// ---------------------------------------------------------------------------

function chest(tg: Tiger) {
  const body = tg.root.children.find((o) => (o as THREE.Mesh).isMesh && !o.userData.kluft) as THREE.Mesh | undefined;
  const rc = new THREE.Raycaster();
  tg.root.updateMatrixWorld(true);
  const cache = new Map<string, number>();
  /** Vorderseite des Körpers (lokales z) an der Stelle x, y */
  return (x: number, y: number, fallback = 0.15) => {
    const key = `${x.toFixed(3)},${y.toFixed(3)}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    let z = fallback;
    if (body) {
      const o = tg.root.localToWorld(new THREE.Vector3(x, y, 0.8));
      const d = tg.root.localToWorld(new THREE.Vector3(x, y, -0.8)).sub(o).normalize();
      rc.set(o, d);
      const h = rc.intersectObject(body, false)[0];
      if (h) z = tg.root.worldToLocal(h.point.clone()).z;
    }
    cache.set(key, z);
    return z;
  };
}

/** Band, das der Brust folgt: Mitte bei x, von y0 nach y1, Breite je Höhe */
function ribbon(front: (x: number, y: number) => number, x: number, y0: number, y1: number, width: (t: number) => number, lift: number, n = 12) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = y0 + (y1 - y0) * t;
    const w = width(t) / 2;
    const z = front(x, y) + lift;
    pos.push(x - w, y, z, x + w, y, z);
    if (i < n) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mine(g);
}

function neck(id: KluftNeck, tg: Tiger, color?: string): THREE.Object3D {
  const g = group();
  const front = chest(tg);
  const at = tg.neckAt;
  if (id === "krawatte") {
    const silk = mat(color ?? "#8C2F39", { surf: "velvet", side: THREE.DoubleSide });
    const yk = at.y - 0.03;
    // Knoten, dann das Blatt: oben schmal, unten breiter, Spitze
    M(G.box(0.044, 0.04, 0.02), silk, [0, yk, front(0, yk) + 0.012], [-0.35, 0, 0], g, { scale: [1, 1, 1] });
    const blade = ribbon(front, 0, yk - 0.02, 0.68, (t) => (t < 0.92 ? 0.034 + t * 0.04 : (0.071 * (1 - t)) / 0.08), 0.009);
    M(blade, silk, [0, 0, 0], undefined, g);
  } else if (id === "fliege") {
    const silk = mat(color ?? "#1C1C1C", { surf: "velvet" });
    const y = at.y - 0.012;
    const b = group(g, [0, y, front(0, y) + 0.012]);
    b.rotation.x = -0.25;
    for (const s of [-1, 1]) M(G.cone(0.03, 0.058, 4), silk, [s * 0.03, 0, 0], [0, 0, (s * Math.PI) / 2], b, { scale: [1, 1, 0.45] });
    M(G.box(0.02, 0.024, 0.018), silk, [0, 0, 0.004], undefined, b);
  } else if (id === "schal") {
    const knit = mat(color ?? "#2C4F7C", { surf: "teddy" });
    M(G.torus(0.118, 0.034, 10, 32), knit, [at.x, at.y, at.z], [Math.PI / 2 + 0.12, 0, 0], g, { scale: [1, 1.05, 1] });
    const end = ribbon(front, 0.055, at.y - 0.06, 0.74, () => 0.07, 0.03);
    M(end, knit, [0, 0, 0], undefined, g);
  } else {
    // Umhängebänder: Stethoskop, Ausweis, Maßband – über den Nacken, vorn zwei Enden
    const tubeC = id === "stethoskop" ? "#2b2a2e" : id === "massband" ? (color ?? "#E8C547") : (color ?? "#F26A21");
    const strap = mat(tubeC, { surf: id === "stethoskop" ? "rubber" : "linen", side: THREE.DoubleSide });
    M(G.torus(0.122, id === "stethoskop" ? 0.0075 : 0.0055, 8, 40), strap, [at.x, at.y - 0.012, at.z - 0.01], [Math.PI / 2 + 0.18, 0, 0], g, { scale: [1, 1.02, id === "massband" ? 0.6 : 1] });
    if (id === "lanyard") {
      // zwei Bänder zur Mitte, Ausweis darunter
      for (const s of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          const x = s * 0.085 * (1 - t) + s * 0.006 * t;
          const y = at.y - 0.03 - (at.y - 0.03 - 0.86) * t;
          pts.push(new THREE.Vector3(x, y, front(x, y) + 0.006));
        }
        M(mine(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0045, 5)), strap, [0, 0, 0], undefined, g);
      }
      const zc = front(0, 0.8) + 0.014;
      const tilt = Math.atan2(front(0, 0.84) - front(0, 0.76), 0.08);
      const card = group(g, [0, 0.8, zc]);
      card.rotation.x = -tilt;
      M(G.box(0.062, 0.088, 0.004), mat("#f7f4ee", { surf: "plastic" }), [0, 0, 0], undefined, card);
      M(G.box(0.062, 0.02, 0.0045), mat(tubeC, { surf: "plastic" }), [0, 0.034, 0], undefined, card);
      M(G.box(0.022, 0.026, 0.0046), mat("#c9c2b6", { surf: "paper" }), [-0.014, -0.008, 0], undefined, card);
      M(G.box(0.012, 0.016, 0.01), mat("#8f8a85", { surf: "metal" }), [0, 0.052, 0], undefined, card);
    } else if (id === "massband") {
      for (const s of [-1, 1]) M(ribbon(front, s * 0.07, at.y - 0.05, s < 0 ? 0.7 : 0.76, () => 0.024, 0.006), strap, [0, 0, 0], undefined, g);
      M(G.box(0.03, 0.012, 0.012), mat("#3b3633", { surf: "metal" }), [0.07, 0.764, front(0.07, 0.764) + 0.01], undefined, g);
    } else {
      // Stethoskop: links der Schlauch mit Bruststück, rechts die Ohrbügel
      const metal = mat("#c8c6c2", { surf: "chrome" });
      const left: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const x = 0.085 - 0.03 * t;
        const y = at.y - 0.035 - (at.y - 0.035 - 0.79) * t;
        left.push(new THREE.Vector3(x, y, front(x, y) + 0.008));
      }
      M(mine(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(left), 16, 0.0065, 6)), strap, [0, 0, 0], undefined, g);
      const cp = group(g, [0.055, 0.775, front(0.055, 0.775) + 0.016]);
      M(G.cyl(0.026, 0.026, 0.012, 24), metal, [0, 0, 0], [Math.PI / 2, 0, 0], cp);
      M(G.cyl(0.021, 0.021, 0.004, 24), mat("#2b2a2e", { surf: "rubber" }), [0, 0, 0.007], [Math.PI / 2, 0, 0], cp);
      for (const dx of [-0.012, 0.012]) {
        const x = -0.075 + dx;
        rod(g, [x, at.y - 0.03, front(x, at.y - 0.03) + 0.008], [x * 0.9, 0.88, front(x * 0.9, 0.88) + 0.008], 0.004, metal, 6);
      }
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Hand
// ---------------------------------------------------------------------------

/** Flaches oder Kleines in der linken Pfote, im Rahmen des Klemmbretts (y entlang des Bretts, z nach vorn) */
function held(id: KluftHand, color?: string): THREE.Object3D | null {
  const g = group();
  g.position.set(...HOLD_POS);
  g.rotation.set(...HOLD_ROT);
  const dark = mat("#24262a", { surf: "plastic" });
  if (id === "tablet" || id === "smartphone") {
    const [w, h] = id === "tablet" ? [0.21, 0.28] : [0.078, 0.155];
    M(G.rbox(w, h, 0.01, 0.012), dark, [0, 0, 0], undefined, g);
    M(G.plane(w - 0.016, h - 0.022), mat(color ?? "#3d5a6c", { surf: "glass" }), [0, 0, 0.0055], undefined, g);
    if (id === "tablet") for (let i = 0; i < 4; i++) M(G.box(0.026, 0.03 + i * 0.022, 0.001), mat(i === 3 ? "#F26A21" : "#9bb3bf", { surf: "matte" }), [-0.06 + i * 0.04, -0.09 + (0.03 + i * 0.022) / 2, 0.0062], undefined, g);
  } else if (id === "laptop") {
    M(G.rbox(0.32, 0.22, 0.02, 0.008), mat(color ?? "#c9c4bc", { surf: "metal" }), [0, 0, 0], undefined, g);
    M(G.box(0.3, 0.004, 0.016), mat("#9c968e", { surf: "metal" }), [0, -0.107, 0.002], undefined, g);
  } else if (id === "buch" || id === "ordner") {
    const cover = mat(color ?? "#7a2e1c", { surf: id === "ordner" ? "plastic" : "linen" });
    const [w, h, d] = id === "ordner" ? [0.23, 0.29, 0.06] : [0.17, 0.235, 0.034];
    M(G.box(w, h, d), cover, [0, 0, 0], undefined, g);
    M(G.box(w - 0.012, h - 0.012, d - 0.008), mat("#f4eee2", { surf: "paper" }), [0.008, 0, 0], undefined, g);
    if (id === "ordner") M(G.box(0.1, 0.06, 0.002), mat("#f7f4ee", { surf: "paper" }), [0, 0.07, d / 2 + 0.001], undefined, g);
    else M(G.box(0.12, 0.012, 0.002), mat("#c9a24b", { surf: "gold" }), [0, 0.06, d / 2 + 0.001], undefined, g);
  } else if (id === "notizblock" || id === "skizzenblock") {
    const [w, h] = id === "notizblock" ? [0.115, 0.16] : [0.25, 0.18];
    M(G.box(w, h, 0.012), mat("#f6f1e6", { surf: "paper" }), [0, 0, 0], undefined, g);
    M(G.box(w, 0.02, 0.014), mat(color ?? "#2B2522", { surf: "linen" }), [0, h / 2 - 0.01, 0], undefined, g);
    for (let i = 0; i < 4; i++) M(G.box(w * (0.55 - i * 0.08), 0.0025, 0.001), mat("#8a8178", { surf: "matte" }), [-w * 0.1, h * 0.25 - i * 0.026, 0.0065], undefined, g);
    rod(g, [w / 2 + 0.012, -h / 2 + 0.01, 0.01], [w / 2 + 0.004, h / 2 - 0.03, 0.012], 0.0055, mat("#F26A21", { surf: "lacquer" }), 6);
  } else if (id === "farbfaecher") {
    const cols = ["#C65220", "#E3B53A", "#7FAE96", "#2E6E73", "#5B8FC7", "#5B3E8C", "#C9606F"];
    cols.forEach((c, i) => {
      const s = group(g, [0, -0.09, 0.002 * i]);
      s.rotation.z = (i - 3) * 0.2;
      M(G.box(0.042, 0.2, 0.002), mat(c, { surf: "paper" }), [0, 0.1, 0], undefined, s);
      M(G.box(0.042, 0.03, 0.0022), mat("#f7f4ee", { surf: "paper" }), [0, 0.185, 0], undefined, s);
    });
    M(G.cyl(0.008, 0.008, 0.02, 12), mat("#8f8a85", { surf: "metal" }), [0, -0.08, 0.01], [Math.PI / 2, 0, 0], g);
  } else if (id === "planrolle") {
    const roll = group(g, [0, 0, 0.03]);
    roll.rotation.z = 0.95;
    M(G.cyl(0.032, 0.032, 0.5, 24), mat("#efe8da", { surf: "paper" }), [0, 0, 0], undefined, roll);
    M(G.circle(0.03, 24), mat("#3d5f8c", { surf: "paper" }), [0, 0.2505, 0], [-Math.PI / 2, 0, 0], roll);
    M(G.torus(0.033, 0.003, 6, 24), mat("#C65220", { surf: "rubber" }), [0, 0.12, 0], [Math.PI / 2, 0, 0], roll);
  } else if (id === "controller") {
    const body = mat(color ?? "#2b2522", { surf: "plastic" });
    const c = group(g, [0, -0.02, 0.03]);
    M(G.rbox(0.15, 0.065, 0.035, 0.015), body, [0, 0, 0], undefined, c);
    for (const s of [-1, 1]) M(G.sph(0.035, 16, 12), body, [s * 0.06, -0.025, 0], undefined, c, { scale: [1, 1.2, 0.8] });
    for (const s of [-1, 1]) M(G.cyl(0.011, 0.011, 0.012, 12), mat("#4a4441", { surf: "rubber" }), [s * 0.03, -0.012, 0.022], [Math.PI / 2, 0, 0], c);
    const btn = ["#C65220", "#E3B53A", "#7FAE96", "#5B8FC7"];
    btn.forEach((b, i) => M(G.cyl(0.0065, 0.0065, 0.006, 10), mat(b, { surf: "plastic" }), [0.045 + [0, 0.012, 0, -0.012][i], 0.012 + [0.012, 0, -0.012, 0][i], 0.019], [Math.PI / 2, 0, 0], c));
  } else if (id === "schloss") {
    const steel = mat("#b9b4ab", { surf: "chrome" });
    const c = group(g, [0, 0, 0.03]);
    M(G.rbox(0.11, 0.09, 0.04, 0.01), mat(color ?? "#c9a24b", { surf: "gold" }), [0, 0, 0], undefined, c);
    M(G.torus(0.035, 0.009, 8, 20, Math.PI), steel, [0, 0.045, 0], undefined, c);
    for (const s of [-1, 1]) M(G.cyl(0.009, 0.009, 0.02, 10), steel, [s * 0.035, 0.045, 0], undefined, c);
    M(G.box(0.008, 0.022, 0.002), mat("#1C120C", { surf: "matte" }), [0, -0.01, 0.021], undefined, c);
  } else if (id === "kabel") {
    const blue = mat(color ?? "#4E9ED6", { surf: "plastic" });
    for (let i = 0; i < 3; i++) M(G.torus(0.068, 0.0065, 8, 36), blue, [0.004 * i, 0.003 * i, 0.012 + i * 0.012], [0.1 * i, 0.15 * i, 0], g);
    const plug = group(g, [0.06, -0.1, 0.04]);
    M(G.box(0.018, 0.028, 0.014), mat("#e6eef2", { transparent: true, opacity: 0.7, surf: "glass" }), [0, 0, 0], undefined, plug);
    rod(g, [0.065, -0.055, 0.03], [0.06, -0.088, 0.04], 0.0055, blue, 6);
  } else if (id === "kolben") {
    // Erlenmeyerkolben mit grüner Lösung, aufrecht in der Pfote
    const f = group(g, [0, -0.01, 0.05]);
    f.rotation.x = 0.38;
    const profile: [number, number][] = [[0.0001, 0], [0.06, 0], [0.064, 0.006], [0.022, 0.12], [0.02, 0.17], [0.024, 0.178]];
    M(G.lathe("kluft-flask", profile, 28), mat("#e3eef0", { transparent: true, opacity: 0.32, side: THREE.DoubleSide, surf: "glass" }), [0, 0, 0], undefined, f);
    M(G.lathe("kluft-flask-fluid", [[0.0001, 0.004], [0.056, 0.004], [0.059, 0.008], [0.038, 0.062], [0.0001, 0.062]], 28), mat(color ?? "#7DBB5A", { transparent: true, opacity: 0.85, surf: "plastic" }), [0, 0, 0], undefined, f);
  } else if (id === "messgeraet") {
    const c = group(g, [0, 0, 0.02]);
    M(G.rbox(0.095, 0.165, 0.032, 0.012), mat(color ?? "#E3B53A", { surf: "rubber" }), [0, 0, 0], undefined, c);
    M(G.box(0.075, 0.13, 0.004), mat("#2b2522", { surf: "plastic" }), [0, 0, 0.016], undefined, c);
    M(G.box(0.06, 0.032, 0.002), mat("#b8c4a8", { surf: "matte" }), [0, 0.035, 0.0185], undefined, c);
    M(G.cyl(0.018, 0.018, 0.008, 20), mat("#4a4441", { surf: "plastic" }), [0, -0.022, 0.02], [Math.PI / 2, 0, 0], c);
    for (const [s, col] of [[-1, "#C8372D"], [1, "#1C1C1C"]] as [number, string][]) {
      rod(c, [s * 0.02, -0.08, 0.008], [s * 0.035, -0.16, 0.03], 0.004, mat(col, { surf: "rubber" }), 6);
      rod(c, [s * 0.035, -0.16, 0.03], [s * 0.04, -0.2, 0.05], 0.006, mat(col, { surf: "plastic" }), 6);
    }
  } else if (id === "anemometer") {
    // Windmesser: Stab mit drei Schalen oben
    const metal = mat("#c8c6c2", { surf: "metal" });
    const a = group(g, [0, -0.03, 0.03]);
    a.rotation.x = 0.38;
    M(G.cyl(0.008, 0.008, 0.36, 10), mat("#4a4441", { surf: "plastic" }), [0, 0.16, 0], undefined, a);
    M(G.cyl(0.014, 0.014, 0.03, 12), metal, [0, 0.35, 0], undefined, a);
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const arm = group(a, [0, 0.36, 0], ang);
      M(G.cyl(0.004, 0.004, 0.11, 6), metal, [0.055, 0, 0], [0, 0, Math.PI / 2], arm);
      M(G.custom("kluft-cup", () => new THREE.SphereGeometry(0.026, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), mat(color ?? "#C65220", { surf: "lacquer", side: THREE.DoubleSide }), [0.11, 0, 0], [Math.PI / 2, 0, 0], arm);
    }
  } else if (id === "pflanze") {
    const p = group(g, [0, -0.04, 0.07]);
    p.rotation.x = 0.38;
    M(G.lathe("kluft-pot", [[0.0001, 0], [0.055, 0], [0.072, 0.1], [0.078, 0.1], [0.078, 0.112], [0.0001, 0.112]], 28), mat("#B5653A", { surf: "ceramic" }), [0, 0, 0], undefined, p);
    const leaf = mat(color ?? "#4E7A3A", { surf: "leaf" });
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      M(G.sph(0.05, 12, 8), leaf, [Math.sin(ang) * 0.035, 0.15 + (i % 3) * 0.03, Math.cos(ang) * 0.035], [0.4 * Math.cos(ang), ang, 0.4 * Math.sin(ang)], p, { scale: [0.45, 1, 0.16] });
    }
  } else if (id === "teddy") {
    const fur = mat(color ?? "#B07A4A", { surf: "teddy" });
    const t = group(g, [0, 0, 0.06]);
    t.rotation.x = 0.38;
    M(G.sph(0.07, 20, 14), fur, [0, 0, 0], undefined, t, { scale: [1, 1.1, 0.9] });
    M(G.sph(0.055, 20, 14), fur, [0, 0.11, 0.005], undefined, t);
    for (const s of [-1, 1]) M(G.sph(0.022, 12, 8), fur, [s * 0.042, 0.155, 0], undefined, t);
    M(G.sph(0.022, 12, 8), mat("#e3c7a0", { surf: "teddy" }), [0, 0.1, 0.05], undefined, t, { scale: [1.2, 0.85, 0.8] });
    M(G.sph(0.008, 8, 6), mat("#1C120C", { surf: "plastic" }), [0, 0.108, 0.069], undefined, t);
    for (const s of [-1, 1]) M(G.sph(0.006, 8, 6), mat("#1C120C", { surf: "plastic" }), [s * 0.02, 0.125, 0.05], undefined, t);
  } else if (id === "kelle") {
    // Polizeikelle: weiße Scheibe mit rotem Rand am Griff
    const k = group(g, [0.01, -0.02, 0.04]);
    k.rotation.x = 0.38;
    M(G.cyl(0.011, 0.012, 0.13, 10), mat("#1C1C1C", { surf: "plastic" }), [0, 0.065, 0], undefined, k);
    M(G.cyl(0.085, 0.085, 0.006, 40), mat("#f7f4ee", { surf: "plastic" }), [0, 0.21, 0], [Math.PI / 2, 0, 0], k);
    for (const s of [-1, 1]) M(G.ring(0.065, 0.085, 40), mat("#C8372D", { surf: "plastic" }), [0, 0.21, s * 0.0032], s < 0 ? [0, Math.PI, 0] : undefined, k);
  } else if (id === "strahlrohr") {
    // Strahlrohr mit Schlauchstück, nach vorn gerichtet
    const n = group(g, [0, 0, 0.05]);
    n.rotation.x = -1.0;
    const alu = mat("#c8c6c2", { surf: "metal" });
    M(G.cyl(0.024, 0.03, 0.14, 20), mat("#C8372D", { surf: "lacquer" }), [0, 0.07, 0], undefined, n);
    M(G.cyl(0.016, 0.024, 0.07, 20), alu, [0, 0.175, 0], undefined, n);
    M(G.box(0.02, 0.06, 0.03), alu, [0, 0.06, -0.035], undefined, n);
    const hose = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.0, -0.1, 0.02), new THREE.Vector3(-0.02, -0.25, 0.1), new THREE.Vector3(-0.05, -0.38, 0.12)]);
    M(G.custom("kluft-hose", () => new THREE.TubeGeometry(hose, 20, 0.024, 10)), mat("#e8e0d0", { surf: "linen" }), [0, 0, 0], undefined, n);
  } else if (id === "mikrofon") {
    const m = group(g, [0, -0.02, 0.05]);
    m.rotation.x = 0.2;
    M(G.cyl(0.017, 0.012, 0.15, 16), mat("#1C1C1C", { surf: "plastic" }), [0, 0.075, 0], undefined, m);
    M(G.sph(0.029, 18, 12), mat("#8f8a85", { surf: "metal" }), [0, 0.17, 0], undefined, m);
    M(G.box(0.05, 0.03, 0.05), mat(color ?? "#F26A21", { surf: "plastic" }), [0, 0.12, 0], undefined, m);
  } else if (id === "kamera") {
    const c = group(g, [0, 0, 0.05]);
    M(G.rbox(0.13, 0.09, 0.075, 0.01), dark, [0, 0, 0], undefined, c);
    M(G.cyl(0.033, 0.033, 0.07, 24), mat("#1a1817", { surf: "plastic" }), [0, -0.005, 0.07], [Math.PI / 2, 0, 0], c);
    M(G.circle(0.026, 24), mat("#33414d", { surf: "glass" }), [0, -0.005, 0.1055], undefined, c);
    M(G.box(0.04, 0.025, 0.04), dark, [-0.035, 0.055, -0.01], undefined, c);
    M(G.box(0.014, 0.008, 0.002), mat("#C8372D", { surf: "plastic" }), [0.045, 0.03, 0.038], undefined, c);
  } else if (id === "funkgeraet") {
    const c = group(g, [0, 0, 0.025]);
    M(G.rbox(0.062, 0.13, 0.032, 0.008), mat("#1C1C1C", { surf: "rubber" }), [0, 0, 0], undefined, c);
    M(G.cyl(0.006, 0.008, 0.1, 8), mat("#1C1C1C", { surf: "rubber" }), [0.018, 0.115, 0], undefined, c);
    M(G.box(0.04, 0.024, 0.002), mat("#b8c4a8", { surf: "matte" }), [0, 0.03, 0.0165], undefined, c);
    for (let i = 0; i < 4; i++) M(G.box(0.04, 0.003, 0.002), mat("#4a4441", { surf: "plastic" }), [0, -0.01 - i * 0.01, 0.0165], undefined, c);
  } else if (id === "scanner") {
    const c = group(g, [0, 0, 0.04]);
    const body = mat(color ?? "#2b2522", { surf: "plastic" });
    M(G.rbox(0.07, 0.055, 0.12, 0.012), body, [0, 0.04, 0.02], undefined, c);
    M(G.rbox(0.045, 0.1, 0.04, 0.01), body, [0, -0.02, -0.02], [-0.35, 0, 0], c);
    M(G.plane(0.05, 0.03), mat("#C8372D", { surf: "glass" }), [0, 0.04, 0.0805], undefined, c);
    M(G.box(0.03, 0.01, 0.02), mat("#E3B53A", { surf: "plastic" }), [0, 0.0, 0.025], undefined, c);
  } else if (id === "spiegel") {
    const c = group(g, [0, -0.01, 0.04]);
    c.rotation.x = 0.2;
    M(G.cyl(0.012, 0.014, 0.11, 12), mat(color ?? "#9C8FC0", { surf: "plastic" }), [0, 0.055, 0], undefined, c);
    M(G.torus(0.07, 0.009, 8, 40), mat(color ?? "#9C8FC0", { surf: "plastic" }), [0, 0.18, 0], undefined, c);
    M(G.circle(0.07, 40), mat("#dfe6ea", { surf: "mirror" }), [0, 0.18, 0.001], undefined, c);
  } else if (id === "tablett") {
    // Tablett waagerecht vor dem Bauch, darauf ein Glas und eine Tasse
    const t = group(g, [0.01, -0.03, 0.09]);
    t.rotation.x = Math.PI / 2 + 0.38;
    const steel = mat("#c8c6c2", { surf: "chrome" });
    const plate = group(t, [0, 0, 0]);
    plate.rotation.x = -Math.PI / 2;
    M(G.cyl(0.15, 0.15, 0.008, 40), steel, [0, 0, 0], undefined, plate);
    M(G.torus(0.15, 0.006, 6, 40), steel, [0, 0.006, 0], [Math.PI / 2, 0, 0], plate);
    M(G.cyl(0.03, 0.026, 0.1, 20, true), mat("#e3eef0", { transparent: true, opacity: 0.35, surf: "glass", side: THREE.DoubleSide }), [-0.05, 0.054, 0.02], undefined, plate);
    M(G.cyl(0.032, 0.027, 0.05, 20), mat("#f7f4ee", { surf: "ceramic" }), [0.05, 0.03, -0.02], undefined, plate);
  } else if (id === "zollstock") {
    // Zollstock, halb aufgeklappt
    const yellow = mat(color ?? "#E8C547", { surf: "plastic" });
    const z = group(g, [-0.02, -0.06, 0.03]);
    M(G.box(0.018, 0.2, 0.012), yellow, [0, 0.1, 0], undefined, z);
    const s2 = group(z, [0, 0.2, 0]);
    s2.rotation.z = -0.55;
    M(G.box(0.018, 0.2, 0.004), yellow, [0, 0.1, 0.006], undefined, s2);
    for (let i = 0; i < 9; i++) M(G.box(0.008, 0.0015, 0.0005), mat("#1C1C1C", { surf: "matte" }), [-0.005, 0.02 + i * 0.02, 0.0083], undefined, s2);
  } else {
    return null;
  }
  return g;
}

/** In der rechten Pfote hängend (Unterarm-Raum): Henkel in der Pfote, Gewicht darunter */
function carried(id: KluftHand, color?: string): THREE.Object3D | null {
  const g = group();
  g.position.set(...PAW_R);
  if (id === "koffer" || id === "aktentasche") {
    const isCase = id === "koffer";
    const body = mat(color ?? (isCase ? "#D23B2E" : "#5A3A22"), { surf: isCase ? "plastic" : "leather" });
    const [w, h, d] = isCase ? [0.1, 0.22, 0.3] : [0.075, 0.25, 0.36];
    const c = group(g, [-0.03, -0.05 - h / 2, 0.02]);
    M(G.rbox(w, h, d, 0.012), body, [0, 0, 0], undefined, c);
    M(G.torus(0.032, 0.008, 8, 16, Math.PI), mat("#1C1C1C", { surf: "rubber" }), [0, h / 2, 0], [0, Math.PI / 2, 0], c);
    if (isCase) {
      M(G.box(w + 0.002, 0.055, 0.012), mat("#f7f4ee", { surf: "plastic" }), [0, 0.02, 0], undefined, c);
      M(G.box(w + 0.002, 0.012, 0.055), mat("#f7f4ee", { surf: "plastic" }), [0, 0.02, 0], undefined, c);
    } else for (const s of [-1, 1]) M(G.box(w + 0.004, 0.02, 0.025), mat("#c9a24b", { surf: "gold" }), [0, h / 2 - 0.03, s * 0.1], undefined, c);
  } else if (id === "eimer") {
    const zinc = mat(color ?? "#9aa0a6", { surf: "metal", side: THREE.DoubleSide });
    const b = group(g, [-0.05, -0.2, 0.02]);
    M(G.cyl(0.1, 0.082, 0.17, 28, true), zinc, [0, 0, 0], undefined, b);
    M(G.circle(0.082, 28), zinc, [0, -0.085, 0], [Math.PI / 2, 0, 0], b);
    M(G.torus(0.1, 0.005, 6, 28), zinc, [0, 0.085, 0], [Math.PI / 2, 0, 0], b);
    M(G.torus(0.1, 0.0035, 6, 24, Math.PI), mat("#5d6166", { surf: "metal" }), [0, 0.085, 0], [0, Math.PI / 2, 0], b);
  } else if (id === "hantel") {
    const iron = mat(color ?? "#2b2522", { surf: "rubber" });
    const h = group(g, [-0.005, -0.01, 0.0]);
    M(G.cyl(0.012, 0.012, 0.2, 10), mat("#8f8a85", { surf: "chrome" }), [0, 0, 0], [Math.PI / 2, 0, 0], h);
    for (const s of [-1, 1]) M(G.cyl(0.048, 0.048, 0.035, 20), iron, [0, 0, s * 0.08], [Math.PI / 2, 0, 0], h);
  } else if (id === "hammer" || id === "rohrzange" || id === "schluessel") {
    const t = group(g, [-0.005, 0.0, 0.0]);
    t.rotation.x = 0.15;
    if (id === "hammer") {
      M(G.cyl(0.013, 0.015, 0.3, 10), mat("#c08a55", { surf: "wood" }), [0, -0.1, 0], undefined, t);
      M(G.box(0.03, 0.035, 0.13), mat("#5d6166", { surf: "steel" }), [0, -0.25, 0.02], undefined, t);
    } else if (id === "rohrzange") {
      M(G.box(0.018, 0.28, 0.026), mat("#C8372D", { surf: "lacquer" }), [0, -0.1, 0], undefined, t);
      M(G.box(0.03, 0.06, 0.07), mat("#5d6166", { surf: "steel" }), [0, -0.25, 0.022], undefined, t);
      M(G.cyl(0.016, 0.016, 0.03, 12), mat("#8f8a85", { surf: "steel" }), [0, -0.2, 0.03], undefined, t);
    } else {
      M(G.box(0.008, 0.22, 0.026), mat("#c8c6c2", { surf: "chrome" }), [0, -0.09, 0], undefined, t);
      M(G.torus(0.024, 0.008, 8, 16, Math.PI * 1.4), mat("#c8c6c2", { surf: "chrome" }), [0, -0.215, 0], [0, Math.PI / 2, Math.PI * 1.3], t);
    }
  } else {
    return null;
  }
  return g;
}

// ---------------------------------------------------------------------------
// Anziehen
// ---------------------------------------------------------------------------

/**
 * Lenguini einkleiden (`null` = wieder er selbst). Vorherige Teile werden abgenommen; das
 * Klemmbrett der Haltung bleibt nur, wenn der Beruf keins und nichts anderes in der Hand hat –
 * oder eben ein Klemmbrett.
 */
export function wear(tg: Tiger, k: Kluft | null) {
  const old: THREE.Object3D[] = [];
  tg.root.traverse((o) => {
    if (o.userData.kluft) old.push(o);
  });
  for (const o of old) {
    o.removeFromParent();
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh && own.has(m.geometry)) {
        own.delete(m.geometry);
        m.geometry.dispose();
      }
    });
  }
  const add = (o: THREE.Object3D | null, parent: THREE.Object3D) => {
    if (!o) return;
    o.userData.kluft = true;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        if (!own.has(m.geometry)) m.userData.shared = true;
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    parent.add(o);
  };
  const hand = k?.hand && k.hand !== "klemmbrett" ? k.hand : null;
  for (const p of tg.props) p.visible = !hand;
  if (k) {
    if (k.head === "kopfhoerer" || k.head === "headset") add(phones(k.head, tg, k.headC), tg.head);
    else if (k.head) add(head(k.head, k.headC), tg.head);
    if (k.face) add(face(k.face), tg.head);
    if (k.neck) add(neck(k.neck, tg, k.neckC), tg.root);
    if (hand) {
      if (RIGHT.has(hand)) add(carried(hand, k.handC), tg.forearm);
      else add(held(hand, k.handC), tg.root);
    }
  }
  tg.setLook(
    k
      ? { ...LENGUINI_LOOK, shirt: k.shirt, shirt2: k.shirt2 ?? k.shirt, trim: k.trim ?? k.shirt, pattern: k.pattern ?? 0, print: false }
      : LENGUINI_LOOK,
  );
  tg.root.updateMatrixWorld(true);
}
