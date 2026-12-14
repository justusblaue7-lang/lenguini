import * as THREE from "three";
import { G, M, group, mat, rod } from "../kit";
import { CAST, SHIRT_COLORS, type Actor, type GlassesId, type HatId, type NeckId } from "../../film";
import type { Tiger, TigerLook } from "../tiger";

/**
 * Darsteller im Filmset: Fell und Augen je Figur, Oberteil aus der Kostümwahl, dazu Hut, Brille und
 * etwas um den Hals. Hut und Brille hängen am Kopf (dreht sich mit), Halsschmuck am Körper.
 *
 * Kopf (lokal, vor der Skalierung 1,08): Ursprung oben am Hals, Blick nach +z. Schädel um
 * (0; 0,17; 0) mit Radius ~0,2, Scheitel bei y ≈ 0,35, Ohren bei (±0,148; 0,326; −0,044),
 * Augen bei (±0,076; 0,196; 0,134). Hüte sitzen zwischen den Ohren – die Ohren schauen durch die
 * Krempe, wie bei Trickfilmfiguren.
 */

export function lookOf(a: Actor): TigerLook {
  const c = CAST.find((x) => x.id === a.cast) ?? CAST[0];
  const sc = SHIRT_COLORS.find((x) => x.hex === a.outfit.color) ?? SHIRT_COLORS[0];
  return {
    fur: c.fur,
    white: c.white,
    black: c.black,
    eyes: c.eyes,
    shirt: sc.hex,
    shirt2: sc.second,
    trim: sc.trim,
    pattern: a.outfit.pattern === "stripes" ? 1 : a.outfit.pattern === "check" ? 2 : 0,
    print: a.outfit.print,
  };
}

/** Profil eines Hutkopfs (Radius, Höhe) mit Delle oben: als Drehkörper */
function crownGeo(key: string, r0: number, r1: number, h: number, dent: number) {
  const pts: [number, number][] = [
    [0.0001, h - dent],
    [r1 * 0.35, h - dent * 0.6],
    [r1 * 0.75, h],
    [r1, h - 0.01],
    [r1 + (r0 - r1) * 0.5, h * 0.5],
    [r0, 0],
  ];
  return G.lathe(`film-crown-${key}`, pts, 32);
}

/** Krempe: Ring von ri bis ro, außen um `up` hochgebogen (Querschnitt als dünnes Band) */
function brimGeo(key: string, ri: number, ro: number, up: number, th = 0.008) {
  const n = 6;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([ri + (ro - ri) * t, up * t * t]);
  }
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    pts.push([ri + (ro - ri) * t, up * t * t - th]);
  }
  pts.push(pts[0]);
  return G.lathe(`film-brim-${key}`, pts, 40);
}

/** Hut für die Hutablage im Kostümfundus (Ursprung unten mittig, ohne Neigung) */
export function hatProp(id: HatId) {
  const h = hat(id);
  if (!h) return null;
  h.position.set(0, 0, 0);
  h.rotation.set(0, 0, 0);
  return h;
}

function hat(id: HatId): THREE.Object3D | null {
  if (id === "none") return null;
  const g = group();
  g.position.set(0, 0.318, -0.012);
  g.rotation.x = -0.1;
  if (id === "fedora") {
    const felt = mat("#5E5046", { surf: "velvet" });
    const band = mat("#211B19", { surf: "linen" });
    M(crownGeo("fedora", 0.104, 0.09, 0.125, 0.028), felt, [0, 0, 0], undefined, g);
    M(G.cyl(0.1045, 0.1045, 0.026, 32, true), band, [0, 0.016, 0], undefined, g);
    // Krempe vorn und hinten leicht nach unten, seitlich hoch: elliptisch gestreckt
    M(brimGeo("fedora", 0.095, 0.215, 0.03), felt, [0, 0.004, 0], undefined, g, { scale: [1.06, 1, 0.94] });
  } else if (id === "boater") {
    // Gondoliere-Strohhut: flacher Kopf, gerade Krempe, Band
    const straw = mat("#D8BE7C", { surf: "linen" });
    const band = mat("#1F2C4E", { surf: "linen" });
    M(G.cyl(0.098, 0.1, 0.075, 32), straw, [0, 0.0375, 0], undefined, g);
    M(G.cyl(0.1005, 0.1015, 0.03, 32, true), band, [0, 0.02, 0], undefined, g);
    M(brimGeo("boater", 0.095, 0.225, 0.006), straw, [0, 0.004, 0], undefined, g);
  } else if (id === "cowboy") {
    const leather = mat("#8A5A35", { surf: "leather" });
    const band = mat("#3A2A1E", { surf: "leather" });
    M(crownGeo("cowboy", 0.105, 0.088, 0.135, 0.035), leather, [0, 0, 0], undefined, g, { scale: [0.92, 1, 1.08] });
    M(G.cyl(0.1, 0.104, 0.02, 32, true), band, [0, 0.012, 0], undefined, g, { scale: [0.93, 1, 1.07] });
    M(brimGeo("cowboy", 0.095, 0.25, 0.075), leather, [0, 0.0, 0], undefined, g, { scale: [1.08, 1, 0.92] });
  } else if (id === "pith") {
    // Tropenhelm: gewölbte Kuppel, ringsum abfallende Krempe, Band
    const khaki = mat("#C9B48A", { surf: "linen" });
    const band = mat("#8C7A55", { surf: "linen" });
    M(G.sph(0.118, 28, 14), khaki, [0, 0.0, 0], undefined, g, { scale: [1, 1.02, 1.1] });
    M(G.cyl(0.119, 0.119, 0.026, 32, true), band, [0, 0.016, 0], undefined, g, { scale: [1, 1, 1.1] });
    M(brimGeo("pith", 0.11, 0.2, -0.05, 0.01), khaki, [0, 0.008, 0], undefined, g, { scale: [1, 1, 1.12] });
    M(G.sph(0.014, 10, 8), band, [0, 0.12, 0], undefined, g);
  } else if (id === "beret") {
    // Baskenmütze: flache weiche Scheibe, schräg, kleiner Stiel
    const wool = mat("#1E1A1A", { surf: "velvet" });
    const b = group(g, [0.025, 0.02, 0.0]);
    b.rotation.z = -0.32;
    M(G.sph(0.145, 30, 14), wool, [0, 0.018, 0], undefined, b, { scale: [1, 0.3, 1] });
    M(G.torus(0.1, 0.012, 8, 30), wool, [0, 0.0, 0], [Math.PI / 2, 0, 0], b);
    M(G.cyl(0.004, 0.006, 0.026, 8), wool, [0, 0.067, 0], undefined, b);
  } else if (id === "beanie") {
    // Wollmütze mit Umschlag und Bommel
    const knit = mat("#C3462B", { surf: "teddy" });
    const cuff = mat("#E9DFC8", { surf: "teddy" });
    M(G.sph(0.118, 28, 14), knit, [0, 0.0, 0], undefined, g, { scale: [1, 0.95, 1.06] });
    M(G.cyl(0.121, 0.124, 0.05, 32, true), cuff, [0, 0.0, 0], undefined, g, { scale: [1, 1, 1.06] });
    M(G.sph(0.04, 14, 10), cuff, [0, 0.125, -0.01], undefined, g);
  }
  return g;
}

/** Brille für den Zubehörtisch im Kostümfundus (wie am Kopf: Gläser nach +z) */
export function glassesProp(id: GlassesId) {
  return glasses(id);
}

function glasses(id: GlassesId): THREE.Object3D | null {
  if (id === "none") return null;
  const g = group();
  const sun = id === "sun";
  const frame = mat(sun ? "#141110" : "#8A6A3A", { surf: sun ? "plastic" : "gold" });
  const lens = sun ? mat("#1A1D22", { surf: "glass" }) : null;
  const r = sun ? 0.056 : 0.05;
  const tube = sun ? 0.009 : 0.0045;
  for (const s of [-1, 1]) {
    const lg = group(g, [s * 0.079, 0.198, 0.19]);
    lg.rotation.y = s * 0.16;
    M(G.torus(r, tube, 8, 36), frame, [0, 0, 0], undefined, lg, { scale: [1, sun ? 0.86 : 1, 1] });
    if (lens) M(G.circle(r, 32), lens, [0, 0, -0.001], undefined, lg, { scale: [1, 0.86, 1] });
    // Bügel zum Ohr
    rod(g, [s * (0.079 + r * 0.98), 0.205, 0.18], [s * 0.19, 0.215, 0.02], sun ? 0.006 : 0.0035, frame, 6);
  }
  // Steg über dem Nasenrücken
  M(G.torus(0.022, tube * 0.9, 6, 16, Math.PI), frame, [0, 0.205, 0.198], undefined, g);
  return g;
}

function neck(id: NeckId, at: THREE.Vector3): THREE.Object3D | null {
  if (id === "none") return null;
  const g = group();
  g.position.copy(at);
  if (id === "scarf") {
    const knit = mat("#B3312B", { surf: "teddy" });
    M(G.torus(0.118, 0.034, 10, 32), knit, [0, 0.0, 0.0], [Math.PI / 2 + 0.12, 0, 0], g, { scale: [1, 1.05, 1] });
    // zwei Enden vorn links, eins über dem anderen
    for (const [x, y, z, rz, l] of [
      [0.06, -0.13, 0.13, 0.12, 0.24],
      [0.03, -0.11, 0.15, -0.05, 0.2],
    ] as [number, number, number, number, number][]) {
      const e = M(G.box(0.075, l, 0.022), knit, [x, y, z], [-0.2, 0, rz], g);
      e.castShadow = true;
      for (let k = 0; k < 4; k++) M(G.box(0.008, 0.03, 0.01), knit, [x - 0.03 + k * 0.02, y - l / 2 - 0.012, z + 0.004], [-0.2, 0, rz], g);
    }
  } else if (id === "bandana") {
    const cloth = mat("#B8322A", { surf: "linen" });
    M(G.torus(0.115, 0.016, 8, 32), cloth, [0, 0.005, 0], [Math.PI / 2 + 0.1, 0, 0], g);
    // Dreieck vorn, Spitze nach unten
    const tri = new THREE.Shape();
    tri.moveTo(-0.09, 0);
    tri.lineTo(0.09, 0);
    tri.lineTo(0, -0.12);
    tri.closePath();
    const geo = G.custom("film-bandana", () => new THREE.ExtrudeGeometry(tri, { depth: 0.008, bevelEnabled: false }));
    M(geo, cloth, [0, 0.0, 0.11], [0.32, 0, 0], g);
    M(G.sph(0.022, 12, 8), cloth, [0, -0.005, -0.12], undefined, g);
  } else if (id === "bow") {
    const silk = mat("#7A1E2A", { surf: "velvet" });
    const b = group(g, [0, -0.012, 0.128]);
    b.rotation.x = -0.25;
    for (const s of [-1, 1]) M(G.cone(0.032, 0.06, 4), silk, [s * 0.03, 0, 0], [0, 0, (s * Math.PI) / 2], b, { scale: [1, 1, 0.45] });
    M(G.box(0.022, 0.026, 0.018), silk, [0, 0, 0.004], undefined, b);
  }
  return g;
}

/** Kostümteile anlegen (vorherige werden abgenommen). */
export function dressUp(tg: Tiger, a: Actor) {
  const old: THREE.Object3D[] = [];
  tg.root.traverse((o) => {
    if (o.userData.outfit) old.push(o);
  });
  old.forEach((o) => o.removeFromParent());
  const add = (o: THREE.Object3D | null, parent: THREE.Object3D) => {
    if (!o) return;
    o.userData.outfit = true;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        // Netze kommen aus dem Zwischenspeicher der Engine (nicht mit dem Tiger wegwerfen)
        m.userData.shared = true;
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    parent.add(o);
  };
  add(hat(a.outfit.hat), tg.head);
  add(glasses(a.outfit.glasses), tg.head);
  add(neck(a.outfit.neck, tg.neckAt), tg.root);
  tg.setLook(lookOf(a));
  tg.root.updateMatrixWorld(true);
}

