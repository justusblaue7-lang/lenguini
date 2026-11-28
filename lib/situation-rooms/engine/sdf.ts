/**
 * Bildhauerei mit Abstandsfeldern (SDF): Körper aus weich verschmolzenen Grundformen, daraus ein
 * glattes Dreiecksnetz (Surface Nets mit schmalem Band – nur nahe der Oberfläche wird genau
 * gerechnet). Damit entsteht Lenguini, der Tiger, zur Laufzeit ohne Modelldatei.
 */

export type Vec3 = [number, number, number];

/** Art der Grundform */
export const SPHERE = 0;
export const ELLIPSOID = 1;
export const CONE = 2;
type Kind = 0 | 1 | 2;

export interface Prim {
  kind: Kind;
  /** 0 = verschmelzen, 1 = ausschneiden */
  sub: boolean;
  /** Weichheit der Verbindung (m) */
  k: number;
  tag: number;
  // Hüllkugel
  bx: number;
  by: number;
  bz: number;
  br: number;
  // Kugel / Ellipsoid: Mitte, Radien, Drehung (Zeilen der inversen Matrix)
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  ry: number;
  rz: number;
  m: number[];
  // Kegel mit runden Enden: a → b, Radien ra → rb
  ax: number;
  ay: number;
  az: number;
  bdx: number;
  bdy: number;
  bdz: number;
  l2: number;
  ra: number;
  rb: number;
  /** freie Zusatzdaten für die Färbung (Kettenparameter, Bezugsrichtung …) */
  data: Record<string, number>;
}

function base(kind: Kind, k: number, tag: number, sub: boolean): Prim {
  return { kind, sub, k, tag, bx: 0, by: 0, bz: 0, br: 0, cx: 0, cy: 0, cz: 0, rx: 1, ry: 1, rz: 1, m: [1, 0, 0, 0, 1, 0, 0, 0, 1], ax: 0, ay: 0, az: 0, bdx: 0, bdy: 0, bdz: 0, l2: 1, ra: 0, rb: 0, data: {} };
}

export function sphere(c: Vec3, r: number, k = 0, tag = 0, sub = false): Prim {
  const p = base(SPHERE, k, tag, sub);
  [p.cx, p.cy, p.cz] = c;
  p.rx = r;
  [p.bx, p.by, p.bz] = c;
  p.br = r;
  return p;
}

/** Drehmatrix aus Euler-Winkeln (XYZ, wie THREE), als Zeilen der Inversen (= Transponierten). */
export function rotRows(e: Vec3): number[] {
  const [x, y, z] = e;
  const cx = Math.cos(x);
  const sx = Math.sin(x);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cz = Math.cos(z);
  const sz = Math.sin(z);
  // R = Rx * Ry * Rz (wie THREE.Euler „XYZ“)
  const r00 = cy * cz;
  const r01 = -cy * sz;
  const r02 = sy;
  const r10 = cx * sz + sx * sy * cz;
  const r11 = cx * cz - sx * sy * sz;
  const r12 = -sx * cy;
  const r20 = sx * sz - cx * sy * cz;
  const r21 = sx * cz + cx * sy * sz;
  const r22 = cx * cy;
  // Inverse = Transponierte
  return [r00, r10, r20, r01, r11, r21, r02, r12, r22];
}

export function ellipsoid(c: Vec3, r: Vec3, rot: Vec3 | null = null, k = 0, tag = 0, sub = false): Prim {
  const p = base(ELLIPSOID, k, tag, sub);
  [p.cx, p.cy, p.cz] = c;
  [p.rx, p.ry, p.rz] = r;
  if (rot) p.m = rotRows(rot);
  [p.bx, p.by, p.bz] = c;
  p.br = Math.max(r[0], r[1], r[2]);
  return p;
}

/** Kegelstumpf mit runden Enden (Gliedmaßen, Schwanz, Hals). */
export function cone(a: Vec3, b: Vec3, ra: number, rb: number, k = 0, tag = 0, sub = false): Prim {
  const p = base(CONE, k, tag, sub);
  [p.ax, p.ay, p.az] = a;
  p.bdx = b[0] - a[0];
  p.bdy = b[1] - a[1];
  p.bdz = b[2] - a[2];
  p.l2 = p.bdx * p.bdx + p.bdy * p.bdy + p.bdz * p.bdz;
  p.ra = ra;
  p.rb = rb;
  p.bx = (a[0] + b[0]) / 2;
  p.by = (a[1] + b[1]) / 2;
  p.bz = (a[2] + b[2]) / 2;
  p.br = Math.sqrt(p.l2) / 2 + Math.max(ra, rb);
  return p;
}

/** Abstand zu einer einzelnen Grundform. */
export function primDist(p: Prim, x: number, y: number, z: number): number {
  switch (p.kind) {
    case SPHERE: {
      const dx = x - p.cx;
      const dy = y - p.cy;
      const dz = z - p.cz;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) - p.rx;
    }
    case ELLIPSOID: {
      const dx = x - p.cx;
      const dy = y - p.cy;
      const dz = z - p.cz;
      const m = p.m;
      const qx = m[0] * dx + m[1] * dy + m[2] * dz;
      const qy = m[3] * dx + m[4] * dy + m[5] * dz;
      const qz = m[6] * dx + m[7] * dy + m[8] * dz;
      const ax = qx / p.rx;
      const ay = qy / p.ry;
      const az = qz / p.rz;
      const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
      const bx = ax / p.rx;
      const by = ay / p.ry;
      const bz = az / p.rz;
      const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
      if (k1 < 1e-9) return -Math.min(p.rx, p.ry, p.rz);
      return (k0 * (k0 - 1)) / k1;
    }
    case CONE:
    default: {
      // Inigo Quilez, sdRoundCone (zwei Punkte)
      const bax = p.bdx;
      const bay = p.bdy;
      const baz = p.bdz;
      const l2 = p.l2;
      const rr = p.ra - p.rb;
      const a2 = l2 - rr * rr;
      const il2 = 1 / l2;
      const pax = x - p.ax;
      const pay = y - p.ay;
      const paz = z - p.az;
      const yy = pax * bax + pay * bay + paz * baz;
      const zz = yy - l2;
      const vx = pax * l2 - bax * yy;
      const vy = pay * l2 - bay * yy;
      const vz = paz * l2 - baz * yy;
      const x2 = vx * vx + vy * vy + vz * vz;
      const y2 = yy * yy * l2;
      const z2 = zz * zz * l2;
      const k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - p.rb;
      if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - p.ra;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - p.ra;
    }
  }
}

/** Parameter entlang eines Kegels (0 bei a, 1 bei b). */
export function coneT(p: Prim, x: number, y: number, z: number) {
  const t = ((x - p.ax) * p.bdx + (y - p.ay) * p.bdy + (z - p.az) * p.bdz) / p.l2;
  return Math.min(1, Math.max(0, t));
}

function smin(a: number, b: number, k: number) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function smax(a: number, b: number, k: number) {
  return -smin(-a, -b, k);
}

export type Field = (x: number, y: number, z: number) => number;

/** Feld aus Grundformen: erst alle verschmelzen, dann ausschneiden (Reihenfolge wie angegeben). */
export function field(prims: Prim[]): Field {
  const adds = prims.filter((p) => !p.sub);
  const subs = prims.filter((p) => p.sub);
  return (x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < adds.length; i++) {
      const p = adds[i];
      const dx = x - p.bx;
      const dy = y - p.by;
      const dz = z - p.bz;
      const lb = Math.sqrt(dx * dx + dy * dy + dz * dz) - p.br;
      if (lb > d + p.k) continue;
      d = smin(d, primDist(p, x, y, z), p.k);
    }
    for (let i = 0; i < subs.length; i++) {
      const p = subs[i];
      const dx = x - p.bx;
      const dy = y - p.by;
      const dz = z - p.bz;
      const lb = Math.sqrt(dx * dx + dy * dy + dz * dz) - p.br;
      if (lb > p.k + Math.max(0, -d)) continue;
      d = smax(d, -primDist(p, x, y, z), p.k);
    }
    return d;
  };
}

/** Grundform mit dem kleinsten Abstand (nur verschmolzene Formen) – für die Färbung. */
export function nearest(prims: Prim[], x: number, y: number, z: number, filter?: (p: Prim) => boolean): { p: Prim; d: number } {
  let best = prims[0];
  let bd = Infinity;
  for (const p of prims) {
    if (p.sub || (filter && !filter(p))) continue;
    const d = primDist(p, x, y, z);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return { p: best, d: bd };
}

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array | Uint16Array;
  count: number;
}

/**
 * Surface Nets mit schmalem Band: grobes Raster (4 × h) zuerst, genau gerechnet wird nur in
 * groben Zellen nahe der Oberfläche. Ecken werden danach mit einem Newton-Schritt auf die
 * Oberfläche gezogen; Normalen kommen aus dem Gradienten des Felds.
 */
export function surfaceNets(f: Field, min: Vec3, max: Vec3, h: number): MeshData {
  const C = 4;
  const nx = Math.ceil((max[0] - min[0]) / (h * C)) * C + 1;
  const ny = Math.ceil((max[1] - min[1]) / (h * C)) * C + 1;
  const nz = Math.ceil((max[2] - min[2]) / (h * C)) * C + 1;
  const cnx = (nx - 1) / C + 1;
  const cny = (ny - 1) / C + 1;
  const cnz = (nz - 1) / C + 1;
  const H = h * C;

  // Grobes Raster
  const coarse = new Float32Array(cnx * cny * cnz);
  for (let k = 0; k < cnz; k++)
    for (let j = 0; j < cny; j++)
      for (let i = 0; i < cnx; i++) coarse[i + cnx * (j + cny * k)] = f(min[0] + i * H, min[1] + j * H, min[2] + k * H);

  // Feines Raster: erst Vorzeichen aus dem groben, im Band genau
  const N = nx * ny * nz;
  const val = new Float32Array(N).fill(1);
  const band: number[] = [];
  const diag = H * 2.6;
  for (let k = 0; k < cnz - 1; k++)
    for (let j = 0; j < cny - 1; j++)
      for (let i = 0; i < cnx - 1; i++) {
        let lo = Infinity;
        let neg = false;
        let pos = false;
        for (let c = 0; c < 8; c++) {
          const v = coarse[i + (c & 1) + cnx * (j + ((c >> 1) & 1) + cny * (k + ((c >> 2) & 1)))];
          lo = Math.min(lo, Math.abs(v));
          if (v < 0) neg = true;
          else pos = true;
        }
        if (lo < diag || (neg && pos)) band.push(i, j, k);
        else if (neg) {
          // ganz innen: Vorzeichen setzen
          for (let c = 0; c <= C; c++)
            for (let b = 0; b <= C; b++)
              for (let a = 0; a <= C; a++) val[i * C + a + nx * (j * C + b + ny * (k * C + c))] = -1;
        }
      }
  const done = new Uint8Array(N);
  for (let n = 0; n < band.length; n += 3) {
    const i0 = band[n] * C;
    const j0 = band[n + 1] * C;
    const k0 = band[n + 2] * C;
    for (let c = 0; c <= C; c++)
      for (let b = 0; b <= C; b++)
        for (let a = 0; a <= C; a++) {
          const idx = i0 + a + nx * (j0 + b + ny * (k0 + c));
          if (done[idx]) continue;
          done[idx] = 1;
          val[idx] = f(min[0] + (i0 + a) * h, min[1] + (j0 + b) * h, min[2] + (k0 + c) * h);
        }
  }

  // Ecken
  const vid = new Int32Array(N).fill(-1);
  const pos: number[] = [];
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const cv = new Float32Array(8);
  for (let n = 0; n < band.length; n += 3) {
    const i0 = band[n] * C;
    const j0 = band[n + 1] * C;
    const k0 = band[n + 2] * C;
    for (let c = 0; c < C; c++)
      for (let b = 0; b < C; b++)
        for (let a = 0; a < C; a++) {
          const i = i0 + a;
          const j = j0 + b;
          const k = k0 + c;
          if (i >= nx - 1 || j >= ny - 1 || k >= nz - 1) continue;
          const idx = i + nx * (j + ny * k);
          let mask = 0;
          for (let q = 0; q < 8; q++) {
            const v = val[idx + (q & 1) + nx * (((q >> 1) & 1) + ny * ((q >> 2) & 1))];
            cv[q] = v;
            if (v < 0) mask |= 1 << q;
          }
          if (mask === 0 || mask === 255) continue;
          let sx = 0;
          let sy = 0;
          let sz = 0;
          let cnt = 0;
          for (const [e0, e1] of EDGES) {
            const v0 = cv[e0];
            const v1 = cv[e1];
            if (v0 < 0 === v1 < 0) continue;
            const t = v0 / (v0 - v1);
            sx += (e0 & 1) + t * ((e1 & 1) - (e0 & 1));
            sy += ((e0 >> 1) & 1) + t * (((e1 >> 1) & 1) - ((e0 >> 1) & 1));
            sz += ((e0 >> 2) & 1) + t * (((e1 >> 2) & 1) - ((e0 >> 2) & 1));
            cnt++;
          }
          vid[idx] = pos.length / 3;
          pos.push(min[0] + (i + sx / cnt) * h, min[1] + (j + sy / cnt) * h, min[2] + (k + sz / cnt) * h);
        }
  }

  // Flächen: je Kante mit Vorzeichenwechsel ein Viereck aus den vier anliegenden Zellen
  const idxOut: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idxOut.push(a, d, c, a, c, b);
    else idxOut.push(a, b, c, a, c, d);
  };
  for (let n = 0; n < band.length; n += 3) {
    const i0 = band[n] * C;
    const j0 = band[n + 1] * C;
    const k0 = band[n + 2] * C;
    for (let c = 0; c < C; c++)
      for (let b = 0; b < C; b++)
        for (let a = 0; a < C; a++) {
          const i = i0 + a;
          const j = j0 + b;
          const k = k0 + c;
          const idx = i + nx * (j + ny * k);
          const inside = val[idx] < 0;
          // x-Kante
          if (i < nx - 1 && j > 0 && k > 0 && inside !== val[idx + 1] < 0)
            quad(vid[idx - nx - nx * ny], vid[idx - nx * ny], vid[idx], vid[idx - nx], !inside);
          // y-Kante
          if (j < ny - 1 && i > 0 && k > 0 && inside !== val[idx + nx] < 0)
            quad(vid[idx - 1 - nx * ny], vid[idx - 1], vid[idx], vid[idx - nx * ny], !inside);
          // z-Kante
          if (k < nz - 1 && i > 0 && j > 0 && inside !== val[idx + nx * ny] < 0)
            quad(vid[idx - 1 - nx], vid[idx - nx], vid[idx], vid[idx - 1], !inside);
        }
  }

  // Auf die Oberfläche ziehen, Normalen aus dem Gradienten
  const count = pos.length / 3;
  const positions = new Float32Array(pos);
  const normals = new Float32Array(count * 3);
  // Tetraeder-Gradient (4 Auswertungen) und ein Newton-Schritt auf die Oberfläche
  const e = h * 0.35;
  for (let v = 0; v < count; v++) {
    let x = positions[v * 3];
    let y = positions[v * 3 + 1];
    let z = positions[v * 3 + 2];
    const a = f(x + e, y - e, z - e);
    const b = f(x - e, y - e, z + e);
    const c = f(x - e, y + e, z - e);
    const d4 = f(x + e, y + e, z + e);
    const gx = a - b - c + d4;
    const gy = -a - b + c + d4;
    const gz = -a + b - c + d4;
    const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    const nx0 = gx / gl;
    const ny0 = gy / gl;
    const nz0 = gz / gl;
    const d = (a + b + c + d4) / 4;
    const step = Math.max(-h, Math.min(h, d));
    x -= nx0 * step;
    y -= ny0 * step;
    z -= nz0 * step;
    positions[v * 3] = x;
    positions[v * 3 + 1] = y;
    positions[v * 3 + 2] = z;
    normals[v * 3] = nx0;
    normals[v * 3 + 1] = ny0;
    normals[v * 3 + 2] = nz0;
  }
  const indices = count > 65535 ? new Uint32Array(idxOut) : new Uint16Array(idxOut);
  return { positions, normals, indices, count };
}

/** Euler XYZ (wie THREE) auf einen Vektor anwenden. */
export function rotateVec(e: Vec3, v: Vec3): Vec3 {
  const m = rotRows(e);
  // m enthält die Transponierte: R·v = Spalten von m
  return [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
}

/** Catmull-Rom durch die Punkte, n + 1 Stützpunkte (gleichmäßig im Parameter). */
export function catmull(pts: Vec3[], n: number): Vec3[] {
  const out: Vec3[] = [];
  const seg = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * seg;
    const k = Math.min(seg - 1, Math.floor(t));
    const u = t - k;
    const p0 = pts[Math.max(0, k - 1)];
    const p1 = pts[k];
    const p2 = pts[k + 1];
    const p3 = pts[Math.min(pts.length - 1, k + 2)];
    const u2 = u * u;
    const u3 = u2 * u;
    const q: Vec3 = [0, 0, 0];
    for (let a = 0; a < 3; a++)
      q[a] = 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * u + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * u2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * u3);
    out.push(q);
  }
  return out;
}
