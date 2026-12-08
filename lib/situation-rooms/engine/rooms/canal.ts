import * as THREE from "three";
import { B, C, G, M, LAYER_SOFT, bake, group, item, mat, rod, trackMat, worldUV } from "../kit";
import { loadBackdropTexture, moodOf, type BackdropMood } from "../backdrop";
import { scanSurface } from "../surfaces";
import { WATER_LIGHT, WAVES } from "../water";
import { skyDome, clearGlass } from "./outside";
import type { RoomCtx } from "../ctx";
import type { VocabKey } from "../../vocab";

/**
 * Aussicht der Ideenwerkstatt: ein Fleet in der Hamburger Speicherstadt. Die Aufnahme (Poly Haven,
 * CC0) liegt nicht auf einer Kuppel, sondern auf den echten Hausfronten: zwei Reihen Speicher links
 * und rechts des Wassers, dazu ihre Straßenseiten. So bleiben Mauern gerade und Fenster am Platz,
 * egal wo man in der Werkstatt steht. Das Wasser ist gerechnet und spiegelt genau diese Fronten.
 *
 * Maße in m vom Aufnahmepunkt aus: x rechts, y hoch, z den Kanal entlang (in der Welt: −x).
 */
const EYE = 1.62;
const CX = -7;
const CZ = -0.6;
/** halbe Kanalbreite, Beginn der Häuser, Wasser und Straße unter Augenhöhe, sichtbares Ende */
const A = 12;
const F = 13.7;
const WATER = -9;
const YARD = -4.7;
const END = 260;
const TOP = 16;

const VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  // Welt → Aufnahme: x rechts, y hoch, z den Kanal entlang
  vP = vec3(${CZ.toFixed(2)} - w.z, w.y - ${EYE.toFixed(2)}, ${CX.toFixed(2)} - w.x);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const PHOTO = /* glsl */ `
uniform sampler2D map;
uniform float uExposure;
uniform float uGain;
varying vec3 vP;
// Bildmitte (Kanal) ist feiner aufgelöst als der Rand
vec2 photoUv(vec3 d) {
  float az = atan(d.x, d.z) / 1.3089969;
  float el = atan(d.y, length(d.xz));
  float t = 2.0 * sinh(asinh(2.0 * az) / 3.0);
  return vec2(t * 0.5 + 0.5, (0.7155850 - el) / 1.3089969);
}
vec3 toHdr(vec3 L) { return -log(max(1.0 - min(L, vec3(0.997)), vec3(1e-4))) / max(uExposure, 1e-3); }
`;

const HOUSE = /* glsl */ `
${PHOTO}
uniform float uSolid;
void main() {
  vec4 c = texture2D(map, photoUv(vP));
  if (c.a < 0.5 && uSolid < 0.5) discard;
  gl_FragColor = vec4(toHdr(c.rgb) * uGain, 1.0);
}`;

const WATER_FRAG = /* glsl */ `
${PHOTO}
uniform vec3 uSkyLo, uSkyHi, uDeep;
${WAVES}
vec3 sky(vec3 r) { return mix(uSkyLo, uSkyHi, smoothstep(0.0, 0.75, r.y)); }
// gespiegelter Strahl trifft Häuserfronten oder Himmel
vec3 mirror(vec3 p, vec3 r) {
  vec3 hit = vec3(0.0);
  float s = r.x < 0.0 ? -1.0 : 1.0;
  float t = (s * ${A.toFixed(1)} - p.x) / (abs(r.x) > 1e-4 ? r.x : s * 1e-4);
  hit = p + r * t;
  if (hit.z < ${F.toFixed(1)} || hit.z > ${END.toFixed(1)}) {
    if (r.z > 0.0 && p.z < ${F.toFixed(1)} && hit.z < ${F.toFixed(1)}) return sky(r);
    hit = p + r * ((${END.toFixed(1)} - p.z) / max(r.z, 1e-3));
    if (r.z <= 0.0) return sky(r);
  }
  if (hit.y > ${TOP.toFixed(1)}) return sky(r);
  vec4 c = texture2D(map, photoUv(hit));
  return mix(sky(r), c.rgb, c.a);
}
${WATER_LIGHT}
void main() {
  vec3 eye = vec3(${CZ.toFixed(2)} - cameraPosition.z, cameraPosition.y - ${EYE.toFixed(2)}, ${CX.toFixed(2)} - cameraPosition.x);
  float dist = length(vP - eye);
  vec3 L = waterLight(vP, (vP - eye) / dist, dist, 0.052, uDeep);
  // Schattensaum an den Kaimauern
  L *= mix(0.55, 1.0, smoothstep(0.0, 1.6, ${A.toFixed(1)} - abs(vP.x)));
  gl_FragColor = vec4(toHdr(L) * uGain, 1.0);
}`;

const c3 = (hex: string) => new THREE.Color(hex);
/** Himmel und Wassertiefe in der Spiegelung (Bildwerte, linear) */
const TONE: Record<BackdropMood, { lo: THREE.Color; hi: THREE.Color; deep: THREE.Color }> = {
  day: { lo: c3("#eef1f2"), hi: c3("#a9c3df"), deep: c3("#3a4136") },
  dusk: { lo: c3("#f3b483"), hi: c3("#8d93b4"), deep: c3("#2e2c28") },
  night: { lo: c3("#2c3550"), hi: c3("#121a30"), deep: c3("#0b0f14") },
};

export function canalView(ctx: RoomCtx, gate: { at: number; w: number; h: number }, wallX: number) {
  skyDome(ctx);
  clearGlass(ctx);
  const root = new THREE.Group();
  root.name = "canal";
  const shared = { map: { value: null as THREE.Texture | null }, uExposure: ctx.exposure, uGain: { value: 1 } };
  const blank = new THREE.DataTexture(new Uint8Array([196, 186, 178, 255]), 1, 1);
  blank.needsUpdate = true;
  shared.map.value = blank;
  const tone = { uSkyLo: { value: new THREE.Color() }, uSkyHi: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() } };
  const make = (frag: string, u: Record<string, THREE.IUniform>) => {
    const m = trackMat(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: { ...shared, ...u }, side: THREE.DoubleSide, fog: false }));
    m.userData.sky = true;
    return m;
  };
  const house = make(HOUSE, { uSolid: { value: 0 } });
  const solid = make(HOUSE, { uSolid: { value: 1 } });
  const water = make(WATER_FRAG, tone);

  /** Rechteck aus Eckpunkten in Aufnahme-Koordinaten */
  const quad = (p: [number, number, number][], m: THREE.Material, vocab: VocabKey) => {
    const w = p.map(([x, y, z]) => [CX - z, y + EYE, CZ - x]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([...w[0], ...w[1], ...w[2], ...w[0], ...w[2], ...w[3]], 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m);
    mesh.layers.set(LAYER_SOFT);
    root.add(item(mesh, { vocab, block: false, noBlob: true }));
  };
  for (const s of [-1, 1]) {
    quad([[s * A, WATER, F], [s * A, WATER, END], [s * A, TOP, END], [s * A, TOP, F]], house, "warehouse");
    quad([[s * A, YARD, F], [s * A * 3.5, YARD, F], [s * A * 3.5, TOP, F], [s * A, TOP, F]], house, "warehouse");
    quad([[s * A, YARD, 1], [s * A * 3.5, YARD, 1], [s * A * 3.5, YARD, F], [s * A, YARD, F]], solid, "warehouse");
  }
  quad([[-A, WATER, END], [A, WATER, END], [A, 40, END], [-A, 40, END]], house, "bridge");
  quad([[-A, WATER, -0.2], [A, WATER, -0.2], [A, WATER, END], [-A, WATER, END]], water, "canal");
  ctx.root.add(root);

  // Kaimauern zwischen Werkstatt und den Speichern, mit Geländer
  const brick = mat("#6f6862", { surf: "stone" });
  const cap = mat("#8f8a82", { surf: "stone" });
  const steel = mat("#3a4144", { surf: "metal" });
  const quay = group();
  for (const s of [-1, 1]) {
    const z = CZ - s * (A + 0.25);
    const x0 = CX - F;
    const len = F + CX - wallX;
    B(quay, len, YARD - WATER + 0.02, 0.5, brick, x0 + len / 2, WATER + EYE, z);
    B(quay, len, 0.16, 0.62, cap, x0 + len / 2, YARD + EYE, z);
    for (let k = 0; k <= 8; k++) C(quay, 0.02, 0.02, 1.0, steel, x0 + (len * k) / 8, YARD + EYE + 0.16, z, 8);
    for (const y of [0.5, 1.0]) B(quay, len, 0.035, 0.035, steel, x0 + len / 2, YARD + EYE + 0.14 + y, z);
  }
  ctx.root.add(item(bake(quay), { vocab: "railing", block: false, noBlob: true }));

  // Ladebühne vor dem Tor: Bohlen, Stahlrand, Geländer, seitliche Ziegelvorlagen, Kranbalken
  const depth = 2.4;
  const x1 = wallX - 0.3;
  const x0 = x1 - depth;
  const z0 = gate.at - gate.w / 2;
  const z1 = gate.at + gate.w / 2;
  const plank = mat("#8d7a66", { surf: "beam" });
  const deck = group();
  const n = 13;
  for (let k = 0; k < n; k++) B(deck, depth / n - 0.012, 0.06, gate.w + 0.3, plank, x0 + ((k + 0.5) * depth) / n, -0.065, gate.at);
  B(deck, 0.12, 0.26, gate.w + 0.4, steel, x0, -0.27, gate.at);
  for (const z of [z0 + 0.5, gate.at, z1 - 0.5]) B(deck, depth, 0.2, 0.12, steel, (x0 + x1) / 2, -0.28, z);
  for (let k = 0; k <= 6; k++) B(deck, 0.045, 1.08, 0.045, steel, x0 + 0.05, 0, z0 + (gate.w * k) / 6);
  for (const y of [0.28, 0.54, 0.8]) rod(deck, [x0 + 0.05, y, z0], [x0 + 0.05, y, z1], 0.011, steel, 8);
  B(deck, 0.07, 0.04, gate.w, plank, x0 + 0.05, 1.08, gate.at);
  // Kranbalken mit Flasche und Haken
  const by = gate.h + 0.55;
  B(deck, depth + 1.2, 0.05, 0.16, steel, x1 - (depth + 1.2) / 2, by, gate.at);
  B(deck, depth + 1.2, 0.2, 0.03, steel, x1 - (depth + 1.2) / 2, by - 0.2, gate.at);
  B(deck, depth + 1.2, 0.05, 0.16, steel, x1 - (depth + 1.2) / 2, by - 0.25, gate.at);
  const kx = x0 + 0.7;
  B(deck, 0.3, 0.26, 0.2, mat("#d9a12b", { surf: "lacquer" }), kx, by - 0.56, gate.at);
  for (const dz of [-0.03, 0.03]) rod(deck, [kx, by - 0.56, gate.at + dz], [kx, by - 1.5, gate.at + dz], 0.006, steel, 6);
  M(G.torus(0.06, 0.014, 8, 20, Math.PI * 1.5), steel, [kx, by - 1.6, gate.at], [0, 0, Math.PI * 0.75], deck);
  ctx.root.add(item(bake(deck), { vocab: "balcony", block: false, noBlob: true }));

  const red = mat("#e9e2da", { unique: true, surf: "stone" });
  scanSurface(red, "redbrick", 1.4, 0.9, 1, ctx.invalidate);
  const fins = group();
  for (const [z, s] of [[z0, -1], [z1, 1]] as [number, number][]) B(fins, depth, 6.4, 0.5, red, (x0 + x1) / 2, -0.9, z + s * 0.4);
  bake(fins);
  fins.children.forEach((m) => worldUV((m as THREE.Mesh).geometry, 2));
  ctx.root.add(item(fins, { vocab: "wall", block: false, noBlob: true }));

  // Bild je Stimmung
  const load = loadBackdropTexture(ctx, "fleet");
  let want: BackdropMood = "day";
  ctx.onMood((id) => {
    const mood = moodOf(id);
    want = mood;
    const t = TONE[mood];
    tone.uSkyLo.value.copy(t.lo);
    tone.uSkyHi.value.copy(t.hi);
    tone.uDeep.value.copy(t.deep);
    ctx.wait(
      load(mood).then((tex) => {
        if (!tex || want !== mood || !ctx.alive()) return;
        shared.map.value = tex;
        ctx.invalidate();
      }),
      4000,
    );
  });
}
