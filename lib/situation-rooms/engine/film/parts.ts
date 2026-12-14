import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { B, G, M, group, mat, rod, type V3 } from "../kit";
import { sandbag } from "../props-studio";
import { canvasTex, rng, SANS, SERIF } from "../textures";
import { floorScan, setScan } from "../surfaces";

/**
 * Bauteile für die Kulissen der Filmstudios: Rückseiten der Wände (Sperrholz, Rahmen, Streben mit
 * Sandsäcken – von hinten sieht man, dass alles gebaut ist), Felsen, Bäume, Dächer, Schriftschilder
 * und die Beläge des Podests. Ursprung unten mittig, Vorderseite nach +z.
 */
export type Mat = THREE.Material;

// ---------------------------------------------------------------------------
// Rückseite einer Kulisse
// ---------------------------------------------------------------------------

/**
 * Rückseite einer Kulissenwand bei z = `z` (nach −z): Sperrholz, Rahmen aus Latten, Schrägstützen mit
 * Sandsäcken. `x0`…`x1` Breite, Höhe `h`.
 */
export function flatBack(p: THREE.Object3D, x0: number, x1: number, h: number, z: number, braces = true, holes: { x: number; w: number; h: number }[] = []) {
  const ply = mat("#d7bf98");
  const frame = mat("#b99868");
  const bag = mat("#8a6a3e");
  const strap = mat("#3b2c1f");
  const w = x1 - x0;
  const t = 0.07;
  const zf = z - 0.012 - t / 2;
  // Sperrholz in Streifen um die Öffnungen (Ladenfenster: dahinter steht ein eigener Kasten)
  const cuts = [...holes].sort((a, b) => a.x - b.x);
  let at = x0;
  for (const o of cuts) {
    const l = o.x - o.w / 2;
    const r = o.x + o.w / 2;
    if (l > at) B(p, l - at, h, 0.012, ply, (at + l) / 2, 0, z - 0.006);
    B(p, o.w, h - o.h, 0.012, ply, o.x, o.h, z - 0.006);
    at = r;
  }
  if (x1 > at) B(p, x1 - at, h, 0.012, ply, (at + x1) / 2, 0, z - 0.006);
  const inHole = (x: number, y = 0) => cuts.some((o) => Math.abs(x - o.x) < o.w / 2 + 0.04 && y < o.h);
  const rail = (y: number) => {
    let a = x0;
    for (const o of cuts.filter((c) => y < c.h)) {
      const l = o.x - o.w / 2;
      if (l > a) B(p, l - a, 0.07, t, frame, (a + l) / 2, y, zf);
      a = o.x + o.w / 2;
    }
    if (x1 > a) B(p, x1 - a, 0.07, t, frame, (a + x1) / 2, y, zf);
  };
  for (const y of [0, h * 0.36, h * 0.68, h - 0.07]) rail(y);
  const n = Math.max(1, Math.round(w / 1.2));
  for (let i = 0; i <= n; i++) {
    const x = x0 + 0.035 + (i * (w - 0.07)) / n;
    const o = cuts.find((c) => Math.abs(x - c.x) < c.w / 2 + 0.04);
    if (o) B(p, 0.07, h - o.h, t, frame, x, o.h, zf);
    else B(p, 0.07, h, t, frame, x, 0, zf);
  }
  if (!braces) return;
  const m = Math.max(1, Math.round(w / 2.0));
  for (let i = 0; i < m; i++) {
    const x = x0 + ((i + 0.5) * w) / m;
    if (inHole(x)) continue;
    const reach = Math.min(1.9, h * 0.42);
    rod(p, [x, h * 0.66, z - 0.1], [x, 0.04, z - 0.1 - reach], 0.024, frame, 6);
    rod(p, [x, h * 0.3, z - 0.1], [x, 0.04, z - 0.1 - reach * 0.55], 0.02, frame, 6);
    B(p, 0.09, 0.045, 0.34, frame, x, 0, z - 0.1 - reach - 0.05);
    const bg = sandbag({ bag, strap });
    bg.position.set(x, 0.045, z - 0.1 - reach - 0.05);
    bg.rotation.y = Math.PI / 2;
    p.add(bg);
  }
}

// ---------------------------------------------------------------------------
// Formen
// ---------------------------------------------------------------------------

/** Rechteck w × h (unten mittig) mit Löchern: Rechtecke oder Rundbögen (x Mitte, w Breite, y0 unten, y1 Kämpfer) */
export function wallShape(w: number, h: number, holes: { x: number; w: number; y0: number; y1: number; arch?: boolean }[]) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.closePath();
  for (const o of holes) {
    const p = new THREE.Path();
    const l = o.x - o.w / 2;
    const r = o.x + o.w / 2;
    p.moveTo(l, o.y0);
    p.lineTo(r, o.y0);
    p.lineTo(r, o.y1);
    if (o.arch) p.absarc(o.x, o.y1, o.w / 2, 0, Math.PI, false);
    else p.lineTo(l, o.y1);
    p.lineTo(l, o.y0);
    s.holes.push(p);
  }
  return s;
}

/** Wand aus einer Form (x, y), Vorderseite bei z = 0, nach hinten `d` tief; UVs in Metern */
export function wallGeo(key: string, shape: THREE.Shape, d: number) {
  return G.custom(`fw${key}`, () => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 24 });
    g.translate(0, 0, -d);
    return g;
  });
}

/** Profilleiste entlang x (Querschnitt in (z, y)), Länge `len`, unten mittig */
export function molding(key: string, prof: [number, number][], len: number) {
  return G.custom(`mo${key},${len.toFixed(3)}`, () => {
    const s = new THREE.Shape();
    s.moveTo(prof[0][0], prof[0][1]);
    for (let i = 1; i < prof.length; i++) s.lineTo(prof[i][0], prof[i][1]);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 4 });
    // Profil liegt in (x = Tiefe z, y), extrudiert nach +z → um y drehen, damit es entlang x läuft
    g.rotateY(-Math.PI / 2);
    g.translate(len / 2, 0, 0);
    g.computeVertexNormals();
    return g;
  });
}

/** Rundbogen-Band (Archivolte): Halbkreis um (0, 0) in der xy-Ebene, Radius r (innen), Breite b, Tiefe d */
export function archBand(r: number, b: number, d: number) {
  return G.custom(`ab${r},${b},${d}`, () => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r + b, 0, Math.PI, false);
    s.lineTo(-r, 0);
    s.absarc(0, 0, r, Math.PI, 0, true);
    s.lineTo(r + b, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 40 });
    g.translate(0, 0, -d / 2);
    return g;
  });
}

// ---------------------------------------------------------------------------
// Felsen, Holz, Pflanzen
// ---------------------------------------------------------------------------

/** Findling: verformte Kugel mit flacher Unterseite (Radius 1, unten bei y = −0.25) */
export function rockGeo(seed: number) {
  return G.custom(`rock${seed}`, () => {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 3);
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
    g = mergeVertices(g);
    const p = g.attributes.position;
    const r = rng(seed);
    const o = Array.from({ length: 9 }, () => r() * 6.28);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      let n = 1 + 0.2 * Math.sin(x * 1.7 + o[0]) * Math.sin(y * 2.1 + o[1]) * Math.sin(z * 1.9 + o[2]);
      n += 0.08 * Math.sin(x * 4.3 + o[3]) * Math.sin(y * 3.7 + o[4]) * Math.sin(z * 4.9 + o[5]);
      n += 0.03 * Math.sin(x * 11 + o[6]) * Math.sin(y * 9 + o[7]) * Math.sin(z * 12 + o[8]);
      // Kanten: leicht abgeflacht wie gebrochener Stein
      const yy = y * n;
      p.setXYZ(i, x * n, yy < -0.25 ? -0.25 + (yy + 0.25) * 0.08 : yy, z * n);
    }
    g.computeVertexNormals();
    return g;
  });
}

export function rock(p: THREE.Object3D, m: Mat, seed: number, at: V3, s: V3, ry = 0) {
  return M(rockGeo(seed % 7), m, [at[0], at[1] + 0.25 * s[1], at[2]], [0, ry, 0], p, { scale: s });
}

/** Unregelmäßige Laubkugel (Kronenteil) */
export function blobGeo(seed: number) {
  return G.custom(`blob${seed}`, () => {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 2);
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
    g = mergeVertices(g);
    const p = g.attributes.position;
    const r = rng(seed + 50);
    const o = Array.from({ length: 6 }, () => r() * 6.28);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const n = 1 + 0.18 * Math.sin(x * 3.1 + o[0]) * Math.sin(y * 2.9 + o[1]) * Math.sin(z * 3.3 + o[2]) + 0.1 * Math.sin(x * 7 + o[3]) * Math.sin(y * 6 + o[4]) * Math.sin(z * 8 + o[5]);
      p.setXYZ(i, x * n, y * n * 0.82, z * n);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** Ast oder Stamm als Röhre durch Punkte, Radius von r0 nach r1 */
export function branchGeo(key: string, pts: V3[], r0: number, r1: number, radial = 8) {
  return G.custom(`br${key}`, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    const n = Math.max(6, pts.length * 6);
    const g = new THREE.TubeGeometry(curve, n, 1, radial, false);
    // Radius entlang der Röhre verjüngen
    const pos = g.attributes.position;
    const c = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      curve.getPointAt(t, c);
      const r = r0 + (r1 - r0) * t;
      for (let j = 0; j <= radial; j++) {
        const k = i * (radial + 1) + j;
        v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
        pos.setXYZ(k, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Tanne/Fichte der Rocky Mountains: schlanker Stamm, Astquirle aus hängenden Zweigbüscheln, oben
 * spitz. Höhe h, Ursprung am Stammfuß.
 */
export function fir(h: number, seed: number, o: { bark: Mat; needles: Mat; dark: Mat }) {
  const g = group();
  const r = rng(seed);
  const base = h * 0.012 + 0.08;
  M(G.cyl(0.02, base, h, 10), o.bark, [0, h / 2, 0], undefined, g);
  const tiers = Math.round(h * 2.3);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const y = h * (0.12 + 0.86 * t);
    const R = (1 - t) * h * 0.2 + 0.12;
    const n = Math.max(4, Math.round(5 + R * 5));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r() * 0.6 + i * 0.7;
      const len = R * (0.75 + r() * 0.35);
      const spray = M(G.cone(0.42, 1, 7), r() < 0.25 ? o.dark : o.needles, [Math.cos(a) * len * 0.5, y - len * 0.22, Math.sin(a) * len * 0.5], undefined, g);
      // Zweigbüschel: flach, nach außen geneigt, hängt etwas
      spray.scale.set(len * 0.62, len * 1.05, len * 0.34);
      spray.rotation.set(0, -a + Math.PI / 2, 0);
      spray.rotateX(1.62 + r() * 0.3);
    }
  }
  M(G.cone(0.1, h * 0.12, 7), o.needles, [0, h * 1.02, 0], undefined, g);
  return g;
}

/**
 * Blattwolke: viele kleine Blattkarten in Ellipsoiden um die Büschelzentren `cl` ([x, y, z, Radius]).
 * Die Normalen zeigen schräg aus dem Büschel heraus, so wird es rund schattiert und bleibt doch
 * aus Blättern. `parts` Geometrien (eine je Laubfarbe).
 */
export function leafCloud(key: string, cl: [number, number, number, number][], parts: number, seed: number, leaf = 0.085, density = 1250) {
  return Array.from({ length: parts }, (_, part) =>
    G.custom(`lc${key}|${part}`, () => {
      const r = rng(seed * 31 + 7);
      const pos: number[] = [];
      const nor: number[] = [];
      const v = new THREE.Vector3();
      const n = new THREE.Vector3();
      const ax = new THREE.Vector3();
      const ay = new THREE.Vector3();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      let k = 0;
      for (const [cx, cy, cz, R] of cl) {
        const count = Math.round(R * R * density);
        for (let i = 0; i < count; i++, k++) {
          // gleichmäßig im Ellipsoid, nach außen dichter (dort sieht man die Blätter)
          const u = Math.cbrt(0.25 + r() * 0.75);
          const th = r() * Math.PI * 2;
          const ph = Math.acos(2 * r() - 1);
          v.set(Math.sin(ph) * Math.cos(th), Math.cos(ph) * 0.78, Math.sin(ph) * Math.sin(th)).multiplyScalar(R * u);
          const mine = k % parts === part;
          // auch die Zufallszahlen der anderen Teile ziehen: alle Teile teilen dieselbe Folge
          e.set(r() * Math.PI, r() * Math.PI * 2, r() * Math.PI);
          const s = leaf * (0.75 + r() * 0.5);
          if (!mine) continue;
          q.setFromEuler(e);
          ax.set(1, 0, 0).applyQuaternion(q).multiplyScalar(s * 0.5);
          ay.set(0, 0, 1).applyQuaternion(q).multiplyScalar(s * 0.62);
          n.copy(v).normalize().multiplyScalar(0.75).add(new THREE.Vector3(0, 1, 0).applyQuaternion(q).multiplyScalar(0.25)).normalize();
          const px = cx + v.x;
          const py = cy + v.y;
          const pz = cz + v.z;
          // Raute: Spitze, Seite, Stiel, Seite
          const P = [
            [px + ay.x, py + ay.y, pz + ay.z],
            [px + ax.x, py + ax.y, pz + ax.z],
            [px - ay.x * 0.7, py - ay.y * 0.7, pz - ay.z * 0.7],
            [px - ax.x, py - ax.y, pz - ax.z],
          ];
          for (const t of [0, 1, 2, 0, 2, 3]) {
            pos.push(P[t][0], P[t][1], P[t][2]);
            nor.push(n.x, n.y, n.z);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      g.computeBoundingSphere();
      return g;
    }),
  );
}

/**
 * Espe: heller Stamm mit schwarzen Augen, kurze Äste schräg nach oben, schmale Krone aus vielen
 * kleinen goldenen Blättern (beidseitiges Material).
 */
export function aspen(h: number, seed: number, o: { bark: Mat; twig: Mat; leaves: Mat[] }) {
  const g = group();
  const r = rng(seed);
  const lean = (r() - 0.5) * 0.18;
  const top = h * 0.93;
  M(branchGeo(`asp${seed}h${h}`, [[0, 0, 0], [lean * 0.3, h * 0.4, 0.02], [lean, top, -0.03]], 0.085, 0.028, 10), o.bark, [0, 0, 0], undefined, g);
  const at = (y: number): V3 => [lean * Math.min(1, y / top), y, -0.03 * Math.min(1, y / top)];
  const cl: [number, number, number, number][] = [];
  const nb = 9 + Math.floor(r() * 4);
  for (let i = 0; i < nb; i++) {
    const t = 0.48 + 0.42 * (i / nb) + r() * 0.03;
    const y = h * t;
    const a = i * 2.4 + r() * 0.8;
    const len = (0.4 + r() * 0.4) * (1.25 - t * 0.7);
    const b = at(y);
    const tip: V3 = [b[0] + Math.cos(a) * len, y + len * 0.75, b[2] + Math.sin(a) * len];
    M(branchGeo(`asp${seed}h${h}b${i}`, [b, [b[0] + Math.cos(a) * len * 0.5, y + len * 0.3, b[2] + Math.sin(a) * len * 0.5], tip], 0.022, 0.007, 5), o.twig, [0, 0, 0], undefined, g);
    cl.push([tip[0], tip[1] + 0.05, tip[2], 0.3 + r() * 0.16]);
    cl.push([b[0] + Math.cos(a) * len * 0.45, y + len * 0.35, b[2] + Math.sin(a) * len * 0.45, 0.24 + r() * 0.1]);
  }
  for (let i = 0; i < 3; i++) {
    const y = h * (0.86 + i * 0.05);
    const b = at(Math.min(y, top));
    cl.push([b[0] + (r() - 0.5) * 0.2, y, b[2] + (r() - 0.5) * 0.2, 0.32 - i * 0.06]);
  }
  leafCloud(`asp${seed}h${h}`, cl, o.leaves.length, seed).forEach((geo, i) => M(geo, o.leaves[i], [0, 0, 0], undefined, g));
  return g;
}

// ---------------------------------------------------------------------------
// Dächer
// ---------------------------------------------------------------------------

/**
 * Walmdach über w × d (Traufe bei y = 0), Neigung `pitch`. UV in Metern: u entlang der Traufe, v den
 * Hang hinauf (Ziegelreihen laufen richtig). `gable`: Satteldach (Giebel an den kurzen Seiten offen).
 */
export function hipRoof(w: number, d: number, pitch: number, gable = false) {
  return G.custom(`hr${w.toFixed(2)},${d.toFixed(2)},${pitch.toFixed(3)},${gable}`, () => {
    const long = w >= d;
    const a = (long ? w : d) / 2;
    const b = (long ? d : w) / 2;
    const h = b * Math.tan(pitch);
    const r = gable ? a : Math.max(0, a - b);
    const cs = Math.cos(pitch);
    const pos: number[] = [];
    const uv: number[] = [];
    const tri = (p: [number, number, number][], t: [number, number][]) => {
      for (let i = 0; i < 3; i++) {
        const [l, y, q] = p[i];
        if (long) pos.push(l, y, q);
        else pos.push(q, y, l);
        uv.push(t[i][0], t[i][1]);
      }
    };
    const quad = (p: [number, number, number][], t: [number, number][]) => {
      tri([p[0], p[1], p[2]], [t[0], t[1], t[2]]);
      tri([p[0], p[2], p[3]], [t[0], t[2], t[3]]);
    };
    const s = b / cs;
    quad([[-a, 0, b], [a, 0, b], [r, h, 0], [-r, h, 0]], [[-a, 0], [a, 0], [r, s], [-r, s]]);
    quad([[a, 0, -b], [-a, 0, -b], [-r, h, 0], [r, h, 0]], [[-a, 0], [a, 0], [r, s], [-r, s]]);
    if (!gable) {
      tri([[-a, 0, -b], [-a, 0, b], [-r, h, 0]], [[-b, 0], [b, 0], [0, s]]);
      tri([[a, 0, b], [a, 0, -b], [r, h, 0]], [[-b, 0], [b, 0], [0, s]]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    if (!long) {
      const p = geo.attributes.position.array as Float32Array;
      const u = geo.attributes.uv.array as Float32Array;
      for (let i = 0; i < p.length; i += 9) {
        for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
        const j = (i / 9) * 6;
        for (let k = 0; k < 2; k++) [u[j + 2 + k], u[j + 4 + k]] = [u[j + 4 + k], u[j + 2 + k]];
      }
    }
    geo.computeVertexNormals();
    return geo;
  });
}

/** Giebeldreieck (Wand) unter einem Satteldach: Breite w, Höhe h, unten mittig, Vorderseite +z */
export function gableGeo(w: number, h: number) {
  return G.custom(`gb${w.toFixed(2)},${h.toFixed(2)}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  });
}

// ---------------------------------------------------------------------------
// Schrift
// ---------------------------------------------------------------------------

/** Schild als Textur: Text mittig, Farbe, Hintergrund, optional Rahmen */
export function signTex(text: string | string[], o: { w?: number; h?: number; bg: string; fg: string; font?: string; size?: number; border?: string; weight?: number; serif?: boolean; spacing?: number }) {
  const w = o.w ?? 1024;
  const h = o.h ?? 256;
  return canvasTex(
    w,
    h,
    (g) => {
      g.fillStyle = o.bg;
      g.fillRect(0, 0, w, h);
      if (o.border) {
        g.strokeStyle = o.border;
        g.lineWidth = h * 0.05;
        g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
      }
      const lines = Array.isArray(text) ? text : [text];
      const size = o.size ?? (h * 0.62) / lines.length;
      g.fillStyle = o.fg;
      g.font = `${o.weight ?? 700} ${size}px ${o.font ?? (o.serif ? SERIF : SANS)}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      if (o.spacing) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${o.spacing}px`;
      lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.04));
    },
    { wrap: false },
  );
}

// ---------------------------------------------------------------------------
// Beläge und Wandflächen (Texturen in Metern: repeat = 1 / Kachelgröße)
// ---------------------------------------------------------------------------

/** Material mit gemalter Farbe und gescannter Feinstruktur (Normale, Rauheit) */
export function painted(tex: THREE.Texture, tile: number, scan: string | null, o: { surf?: "stone" | "plaster" | "floor" | "paint"; normal?: number; rough?: number; color?: string } = {}) {
  tex.repeat.set(1 / tile, 1 / tile);
  const m = mat(o.color ?? "#ffffff", { map: tex, unique: true, surf: o.surf ?? "stone" }) as unknown as THREE.MeshStandardMaterial;
  if (scan) {
    if (m.defines) delete m.defines.SR_DETAIL;
    setScan(m, floorScan(scan).nr, o.normal ?? 1, o.rough ?? 1);
  }
  return m as THREE.Material;
}

const noise = (g: CanvasRenderingContext2D, w: number, h: number, r: () => number, n: number, cols: string[], a0: number, a1: number, s0: number, s1: number) => {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = a0 + r() * (a1 - a0);
    g.fillStyle = cols[Math.floor(r() * cols.length)];
    const s = s0 + r() * (s1 - s0);
    g.beginPath();
    g.ellipse(r() * w, r() * h, s, s * (0.5 + r() * 0.6), r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
};

/** Putz (Intonaco) mit Patina: Flecken, Feuchte am Sockel, Haarrisse. Kachel 4 m. */
export function intonacoTex(base: string, seed: number, damp = "#7a5f42") {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    noise(g, w, h, r, 1400, ["#ffffff", "#000000", base], 0.02, 0.06, 4, 60);
    noise(g, w, h, r, 90, [damp], 0.03, 0.08, 30, 110);
    // Haarrisse
    g.strokeStyle = "rgba(60,45,30,0.25)";
    g.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      let x = r() * w;
      let y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 8; k++) {
        x += (r() - 0.5) * 30;
        y += 6 + r() * 14;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

/** Natursteinpflaster in Reihen (Masegni in Venedig): große Trachytplatten, helle Fugen. Kachel 4 m. */
export function paversTex(seed: number, o: { base: [number, number, number]; vary: number; joint: string; rowH: number; minL: number; maxL: number }) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = o.joint;
    g.fillRect(0, 0, w, h);
    const px = w / 4;
    const rh = o.rowH * px;
    for (let y = 0; y < h - 1; y += rh) {
      let x = -r() * o.maxL * px;
      while (x < w) {
        const L = (o.minL + r() * (o.maxL - o.minL)) * px;
        const v = (r() - 0.5) * o.vary;
        const c = o.base.map((q) => Math.round(q + v + (r() - 0.5) * 6));
        g.fillStyle = `rgb(${c.join(",")})`;
        const draw = (xx: number) => {
          g.beginPath();
          g.roundRect(xx + 2, y + 2, L - 4, rh - 4, 5);
          g.fill();
        };
        draw(x);
        if (x + L > w) draw(x - w);
        // Abnutzung: hellere Mitte, dunklere Kanten
        g.globalAlpha = 0.08;
        g.fillStyle = "#ffffff";
        g.fillRect(x + L * 0.2, y + rh * 0.25, L * 0.6, rh * 0.5);
        g.globalAlpha = 1;
        x += L;
      }
    }
    noise(g, w, h, r, 2600, ["#000000", "#ffffff"], 0.02, 0.07, 1, 5);
  });
}

/** Waldboden (Rocky Mountains): Erde, Nadeln, Gras, Steinchen, Zapfen. Kachel 3 m. */
export function forestTex(seed: number) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#6a5841";
    g.fillRect(0, 0, w, h);
    noise(g, w, h, r, 900, ["#57462f", "#7d6a4e", "#4a3c2a", "#8a7a5c"], 0.25, 0.6, 6, 40);
    // Nadeln
    for (let i = 0; i < 5200; i++) {
      const x = r() * w;
      const y = r() * h;
      const a = r() * Math.PI;
      const l = 6 + r() * 10;
      g.strokeStyle = ["#a0643a", "#7b4f2e", "#c08a52", "#5b3d24"][Math.floor(r() * 4)];
      g.globalAlpha = 0.5 + r() * 0.4;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    // trockene Grasbüschel
    for (let i = 0; i < 180; i++) {
      const x = r() * w;
      const y = r() * h;
      g.strokeStyle = ["#9a9a52", "#b8a861", "#7f8a45"][Math.floor(r() * 3)];
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 1.6;
        g.globalAlpha = 0.6;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * (8 + r() * 14), y + Math.sin(a) * (8 + r() * 14));
        g.stroke();
      }
    }
    noise(g, w, h, r, 260, ["#9b968c", "#7b766e", "#b3ada2"], 0.7, 1, 2, 6);
    // Zapfen
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 1;
      g.fillStyle = "#4a3220";
      g.beginPath();
      g.ellipse(r() * w, r() * h, 9, 4, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  });
}

/** Regenwaldboden: dunkle Erde, Falllaub, Zweige. Kachel 3 m. */
export function jungleTex(seed: number) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#3a2c1f";
    g.fillRect(0, 0, w, h);
    noise(g, w, h, r, 700, ["#2a1f15", "#4a3826", "#33281b"], 0.4, 0.8, 6, 36);
    for (let i = 0; i < 1500; i++) {
      const x = r() * w;
      const y = r() * h;
      const s = 7 + r() * 16;
      g.globalAlpha = 0.65 + r() * 0.35;
      g.fillStyle = ["#6b4a26", "#8a5a2a", "#4f3a1e", "#5d5a2a", "#7a3f1e", "#3f4a22"][Math.floor(r() * 6)];
      g.beginPath();
      g.ellipse(x, y, s, s * 0.42, r() * 3.14, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(30,20,10,0.4)";
      g.lineWidth = 0.8;
      g.stroke();
    }
    g.globalAlpha = 0.8;
    g.strokeStyle = "#2a1c10";
    for (let i = 0; i < 60; i++) {
      const x = r() * w;
      const y = r() * h;
      const a = r() * 3.14;
      g.lineWidth = 1.5 + r() * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 60, y + Math.sin(a) * 60);
      g.stroke();
    }
    g.globalAlpha = 1;
  });
}

/** Gehweg in New York: Betonplatten (5 Fuß), geschnittene Fugen, Kaugummiflecken. Kachel 1,524 m × 2. */
export function sidewalkTex(seed: number) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#b7b2a8";
    g.fillRect(0, 0, w, h);
    noise(g, w, h, r, 1500, ["#a49f95", "#c7c2b8", "#9c968b"], 0.15, 0.4, 3, 30);
    // zwei Platten je Richtung
    for (let k = 0; k <= 2; k++) {
      const p = (k * w) / 2;
      g.fillStyle = "rgba(70,66,60,0.75)";
      g.fillRect(p - 3, 0, 6, h);
      g.fillRect(0, p - 3, w, 6);
      g.fillStyle = "rgba(255,255,255,0.18)";
      g.fillRect(p + 3, 0, 10, h);
      g.fillRect(0, p + 3, w, 10);
    }
    // Kaugummi
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${60 + r() * 30},${58 + r() * 30},${55 + r() * 30},0.55)`;
      g.beginPath();
      g.arc(r() * w, r() * h, 2 + r() * 4, 0, Math.PI * 2);
      g.fill();
    }
    noise(g, w, h, r, 2200, ["#000000", "#ffffff"], 0.03, 0.08, 1, 3);
  });
}

/** Asphalt mit Flickstellen. Kachel 4 m. */
export function asphaltTex(seed: number) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#3d3c3a";
    g.fillRect(0, 0, w, h);
    noise(g, w, h, r, 5000, ["#2c2b2a", "#55534f", "#6b6862"], 0.3, 0.7, 1, 3);
    noise(g, w, h, r, 30, ["#2a2928", "#4a4845"], 0.35, 0.6, 40, 160);
    g.strokeStyle = "rgba(20,20,20,0.6)";
    g.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      let x = r() * w;
      let y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 10; k++) {
        x += (r() - 0.5) * 60;
        y += (r() - 0.5) * 60;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

/** Backstein mit abgeplatztem Putz darüber (Venedig): Putz oben, Ziegel unten und in Flecken */
export function venetianWallTex(base: string, seed: number) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    // Ziegel
    g.fillStyle = "#8a5a44";
    g.fillRect(0, 0, w, h);
    const bw = 64;
    const bh = 18;
    for (let y = 0; y < h; y += bh)
      for (let x = (y / bh) % 2 ? -bw / 2 : 0; x < w; x += bw) {
        const v = (r() - 0.5) * 40;
        g.fillStyle = `rgb(${150 + v},${86 + v * 0.7},${62 + v * 0.5})`;
        g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    // Putz mit Fehlstellen
    g.save();
    g.beginPath();
    g.rect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const cx = r() * w;
      const cy = h * 0.35 + r() * h * 0.65;
      const rx = 30 + r() * 120;
      const ry = 20 + r() * 70;
      g.moveTo(cx + rx, cy);
      for (let k = 1; k <= 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const q = 0.75 + r() * 0.5;
        g.lineTo(cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q);
      }
    }
    g.clip("evenodd");
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    noise(g, w, h, r, 1200, ["#ffffff", "#5a3a2a", base], 0.03, 0.08, 4, 50);
    g.restore();
    // Salzrand und Algen unten
    const grd = g.createLinearGradient(0, h * 0.78, 0, h);
    grd.addColorStop(0, "rgba(240,236,226,0)");
    grd.addColorStop(0.6, "rgba(230,226,214,0.35)");
    grd.addColorStop(1, "rgba(80,90,60,0.55)");
    g.fillStyle = grd;
    g.fillRect(0, h * 0.78, w, h * 0.22);
  });
}

/** Kalkstein-Quader (Fifth Avenue): Fugenbild, Kachel 3 m */
export function ashlarTex(seed: number, rustic = false) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#d9d2c4";
    g.fillRect(0, 0, w, h);
    noise(g, w, h, r, 1800, ["#cfc7b8", "#e4ddd0", "#bfb6a6"], 0.15, 0.4, 2, 24);
    const rows = rustic ? 6 : 8;
    const rh = h / rows;
    for (let i = 0; i < rows; i++) {
      const y = i * rh;
      g.fillStyle = rustic ? "rgba(60,55,48,0.55)" : "rgba(90,84,74,0.35)";
      g.fillRect(0, y - (rustic ? 4 : 1.5), w, rustic ? 8 : 3);
      const n = 3;
      for (let k = 0; k < n; k++) {
        const x = ((k + (i % 2) * 0.5) * w) / n;
        g.fillRect(x - (rustic ? 4 : 1.5), y, rustic ? 8 : 3, rh);
      }
    }
    noise(g, w, h, r, 120, ["#8a8070"], 0.04, 0.09, 20, 80);
  });
}

/** Leuchtende Fläche (Lampenglas, Feuer) – Helligkeit folgt der Lichtstimmung über `bulb` */
export const ember = (hex: string, hdr = 2.2) => mat(hex, { emissive: hex, ei: hdr });

/**
 * Punkt vor einem der schrägen Seitenflügel (links bei x = −5,4, rechts bei +5,4, je 60° gedreht):
 * `lx` entlang der Wand (links: + = nach hinten, rechts: + = nach vorn), `lz` Abstand davor → Welt (x, z).
 */
export function wingPt(side: -1 | 1, lx: number, lz: number): [number, number] {
  const a = side < 0 ? Math.PI / 3 : -Math.PI / 3;
  return [side * 5.4 + lx * Math.cos(a) + lz * Math.sin(a), -3.58 - lx * Math.sin(a) + lz * Math.cos(a)];
}

/** Abstand vor den Flügelwänden (positiv = vor der Wand, auf der Spielfläche) */
export const wingGap = (x: number, z: number) => Math.min((x + 4.35) * 0.866 + (z + 5.4) * 0.5, -(x - 4.35) * 0.866 + (z + 5.4) * 0.5);

/** Fünfzackiger Stern auf eine Leinwand */
export function star(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.382 : r;
    g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
  }
  g.closePath();
  g.fill();
}

/** Material mit Bild, das selbst leuchtet (Schild, Zifferblatt): Bild als Leuchtkarte */
export function litMat(tex: THREE.Texture, ei = 0.5) {
  const m = mat("#ffffff", { map: tex, unique: true, emissive: "#ffffff", ei }) as unknown as THREE.MeshStandardMaterial;
  m.emissiveMap = tex;
  return m as THREE.Material;
}
