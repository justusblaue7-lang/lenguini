import * as THREE from "three";
import { quality } from "./quality";
import { WIN, windowLightOn } from "./window-light";

/**
 * Oberflächen: macht aus den Farben der Baupläne physikalische Materialien. Jede Farbe bekommt eine
 * Oberflächenart (Holz, Stoff, Messing, Putz …) mit Rauheit, Metallanteil und einer gescannten
 * Feinstruktur (CC0-Scans von Poly Haven, /situation-rooms/tex). Die Struktur wird in Metern auf das
 * Möbelstück projiziert; die Maserung läuft entlang der längsten Kante jedes Bauteils (Attribut `aG`
 * aus kit.ts). Dazu kommen Spiegelungen des Raums (Würfelbild, auf die Raumkiste zurückprojiziert).
 */
export type Surf =
  | "paint"
  | "lacquer"
  | "plaster"
  | "wood"
  | "walnut"
  | "beam"
  | "metal"
  | "steel"
  | "chrome"
  | "gold"
  | "copper"
  | "linen"
  | "velvet"
  | "teddy"
  | "leather"
  | "ceramic"
  | "plastic"
  | "leaf"
  | "stone"
  | "marble"
  | "paper"
  | "rug"
  | "glass"
  | "mirror"
  | "rubber"
  | "floor"
  | "matte"
  /** fertiges Modell mit eigenen Bildern (models.ts) */
  | "model";

type Detail = "wood" | "walnut" | "beam" | "linen" | "velvet" | "teddy" | "leather" | "plaster" | "stone" | "hessian";

interface Spec {
  rough: number;
  metal?: number;
  tex?: Detail;
  /** Kachelgröße in m */
  tile?: number;
  /** Stärke: Helligkeit, Normale, Rauheit */
  k?: [number, number, number];
  /** spiegelt die Umgebung im Standbild (Strahlen im Bildraum) */
  ssr?: boolean;
  env?: number;
}

const SPEC: Record<Surf, Spec> = {
  paint: { rough: 0.55, tex: "stone", tile: 1.1, k: [0.1, 0.06, 0.25] },
  lacquer: { rough: 0.24, tex: "stone", tile: 0.9, k: [0.04, 0.02, 0.5], ssr: true },
  plaster: { rough: 0.86, tex: "plaster", tile: 2.2, k: [0.3, 0.32, 0.15] },
  wood: { rough: 0.46, tex: "wood", tile: 0.85, k: [0.85, 0.45, 0.5], ssr: true },
  walnut: { rough: 0.4, tex: "walnut", tile: 0.9, k: [0.9, 0.4, 0.5], ssr: true },
  beam: { rough: 0.78, tex: "beam", tile: 1.3, k: [0.8, 0.9, 0.2] },
  metal: { rough: 0.42, metal: 0.25, tex: "stone", tile: 0.7, k: [0.08, 0.05, 0.35] },
  steel: { rough: 0.34, metal: 0.9, tex: "stone", tile: 0.6, k: [0.08, 0.04, 0.5] },
  chrome: { rough: 0.14, metal: 1 },
  gold: { rough: 0.3, metal: 1, tex: "stone", tile: 0.5, k: [0.12, 0.06, 0.7] },
  copper: { rough: 0.34, metal: 1, tex: "stone", tile: 0.5, k: [0.16, 0.1, 0.7] },
  linen: { rough: 0.94, tex: "linen", tile: 0.3, k: [0.75, 0.9, 0] },
  velvet: { rough: 0.82, tex: "velvet", tile: 0.45, k: [0.7, 0.6, 0.1] },
  teddy: { rough: 0.96, tex: "teddy", tile: 0.5, k: [0.6, 1.0, 0] },
  leather: { rough: 0.5, tex: "leather", tile: 0.42, k: [0.6, 0.8, 0.6] },
  ceramic: { rough: 0.22, tex: "stone", tile: 0.6, k: [0.05, 0.03, 0.4] },
  plastic: { rough: 0.4 },
  leaf: { rough: 0.5, tex: "velvet", tile: 0.4, k: [0.6, 0.3, 0.2] },
  stone: { rough: 0.72, tex: "stone", tile: 0.9, k: [0.45, 0.5, 0.2] },
  marble: { rough: 0.16, ssr: true },
  paper: { rough: 0.82 },
  rug: { rough: 0.97, tex: "teddy", tile: 0.34, k: [0.5, 0.9, 0] },
  glass: { rough: 0.06, env: 1.4 },
  mirror: { rough: 0.03, metal: 1 },
  rubber: { rough: 0.7 },
  floor: { rough: 0.3, ssr: true },
  matte: { rough: 0.7 },
  model: { rough: 0.6 },
};

const GOLDS = new Set(["#d6a64c", "#b8862f", "#c9a35a", "#d9a441", "#d9a445", "#c9a46a"]);
const COPPERS = new Set(["#c8743e", "#b87333"]);

/** Oberflächenart aus der Farbe, wenn der Bauplan keine nennt */
function guess(hex: string, o: { map?: unknown; side?: THREE.Side; transparent?: boolean }): Surf {
  const h = hex.toLowerCase();
  if (o.map) return "paper";
  if (o.transparent) return "glass";
  if (GOLDS.has(h)) return "gold";
  if (COPPERS.has(h)) return "copper";
  const c = new THREE.Color(h);
  const s = { h: 0, s: 0, l: 0 };
  c.getHSL(s, THREE.SRGBColorSpace);
  const deg = s.h * 360;
  if (deg > 62 && deg < 165 && s.s > 0.12) return o.side === THREE.DoubleSide ? "leaf" : "paint";
  if (s.s < 0.09 && s.l > 0.42 && s.l < 0.84) return "steel";
  if (deg >= 12 && deg <= 40 && s.s > 0.3 && s.l > 0.1 && s.l < 0.42) return "walnut";
  if (s.l < 0.2) return "metal";
  // Brauntöne: helles Holz (Eiche, Kiefer) und dunkles (Nuss)
  if (deg >= 14 && deg <= 42 && s.s > 0.2 && s.s < 0.72 && s.l < 0.76) return s.l < 0.42 ? "walnut" : "wood";
  if (s.l > 0.8) return "paint";
  return s.s > 0.45 ? "plastic" : "paint";
}

// ---------------------------------------------------------------------------
// Texturen
// ---------------------------------------------------------------------------

const DIR = "/situation-rooms/tex/";
/** neutral: Normale gerade, Helligkeit 1 */
function neutral() {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}
const details = new Map<string, { uniform: { value: THREE.Texture }; ready: Promise<void> }>();
let aniso = 8;
export function setSurfaceAnisotropy(n: number) {
  aniso = Math.min(quality().tier === "phone" ? 4 : 12, n);
}

async function loadImage(url: string, srgb: boolean): Promise<THREE.Texture> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url);
  const blob = await res.blob();
  let src: ImageBitmap | HTMLImageElement;
  try {
    src = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none", imageOrientation: "flipY" });
  } catch {
    const img = new Image();
    const u = URL.createObjectURL(blob);
    img.src = u;
    await img.decode();
    URL.revokeObjectURL(u);
    src = img;
  }
  const t = new THREE.Texture(src as HTMLImageElement);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.flipY = !("close" in src);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** Textur mit neutralem Platzhalter: der Raum steht sofort, die Struktur kommt dazu */
function lazyTex(file: string, srgb = false) {
  let e = details.get(file);
  if (!e) {
    const uniform = { value: neutral() as THREE.Texture };
    const ready = loadImage(DIR + file, srgb)
      .then((t) => {
        uniform.value = t;
      })
      .catch(() => undefined);
    e = { uniform, ready };
    details.set(file, e);
    pending.add(ready);
    void ready.then(() => pending.delete(ready));
  }
  return e;
}
const pending = new Set<Promise<void>>();
/** alle bisher angeforderten Strukturen geladen? */
export const surfacesReady = () => Promise.all([...pending]).then(() => undefined);

/** Gescannter Boden: Farbe, Normale (R, G) und Rauheit (B); `tile` in m */
export interface FloorScan {
  color: Promise<THREE.Texture>;
  nr: { value: THREE.Texture };
  ready: Promise<unknown>;
}
const scans = new Map<string, FloorScan>();
export function floorScan(name: string): FloorScan {
  let s = scans.get(name);
  if (!s) {
    const color = loadImage(`${DIR}${name}-c.webp`, true);
    const nr = lazyTex(`${name}-n.avif`);
    s = { color, nr: nr.uniform, ready: Promise.all([color, nr.ready]) };
    scans.set(name, s);
  }
  return s;
}

// ---------------------------------------------------------------------------
// Gemeinsame Werte aller Materialien eines Raums
// ---------------------------------------------------------------------------

export const ROOM_ENV = {
  uBoxMin: { value: new THREE.Vector3(-7, 0, -6) },
  uBoxMax: { value: new THREE.Vector3(7, 6, 6) },
  uBoxPos: { value: new THREE.Vector3(0, 1.8, 0) },
  /** Beleuchtungsstärke am Aufnahmepunkt des Würfelbilds (für dunkle Ecken) */
  uEnvE: { value: 1 },
  /** 1 = Spiegelungen kommen aus dem Bildraum (Standbild) */
  uSsr: { value: 0 },
  /** 1 = Licht wird gebacken: nur diffus */
  uBaking: { value: 0 },
};

const PARS = /* glsl */ `
varying vec3 vSrP;
varying vec3 vSrN;
varying vec4 vSrG;
uniform mat3 normalMatrix;
uniform vec3 uBoxMin, uBoxMax, uBoxPos;
uniform float uEnvE, uSsr, uBaking, uSsrOn;
#ifdef SR_DETAIL
uniform sampler2D uDet;
uniform float uDetTile;
uniform vec3 uDetK;
#endif
#if defined( SR_SCAN ) && defined( USE_MAP )
uniform sampler2D uScan;
uniform vec2 uScanK;
#endif
#if defined( SR_METAL ) || defined( SR_TINT ) || defined( SR_MASK )
#define SR_AUX
uniform sampler2D uAux;
#endif
vec3 srWorld() { return ((vec4(-vViewPosition, 1.0) - viewMatrix[3]) * viewMatrix).xyz; }
// Spiegelrichtung auf die Raumkiste zurückprojizieren: Fenster und Wände spiegeln sich am richtigen Ort
vec3 srBox(vec3 d) {
  vec3 p = srWorld();
  if (any(lessThan(p, uBoxMin - 0.4)) || any(greaterThan(p, uBoxMax + 0.4))) return d;
  p = clamp(p, uBoxMin + 0.01, uBoxMax - 0.01);
  vec3 f = max((uBoxMax - p) / d, (uBoxMin - p) / d);
  return p + d * min(min(f.x, f.y), f.z) - uBoxPos;
}
`;

const DETAIL = /* glsl */ `
#ifdef SR_DETAIL
vec3 srT, srB;
vec2 srDN;
float srL;
{
  vec3 g = dot(vSrG.xyz, vSrG.xyz) > 0.1 ? normalize(vSrG.xyz) : vec3(1.0, 0.0, 0.0);
  vec3 e1 = normalize(cross(abs(g.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), g));
  vec3 e2 = cross(g, e1);
  vec3 n0 = normalize(vSrN);
  float a = abs(dot(n0, g)), b = abs(dot(n0, e1)), c = abs(dot(n0, e2));
  if (a > b && a > c) { srT = e1; srB = e2; } else if (b > c) { srT = g; srB = e2; } else { srT = g; srB = e1; }
  vec2 duv = vec2(dot(vSrP, srT), dot(vSrP, srB)) / uDetTile + vSrG.w * vec2(7.31, 3.17);
  vec3 d = texture2D(uDet, duv).xyz;
  srL = d.b * d.b * 4.0;
  srDN = (d.xy * 2.0 - 1.0) * uDetK.y;
  // dunkle Fasern sind wärmer
  diffuseColor.rgb *= mix(vec3(1.0), pow(vec3(max(srL, 0.02)), vec3(0.95, 1.05, 1.15)), uDetK.x);
}
#endif
#if defined( SR_SCAN ) && defined( USE_MAP )
vec3 srScan = texture2D(uScan, vMapUv).xyz;
#endif
#ifdef SR_AUX
float srAux = texture2D(uAux, vMapUv).r;
#ifdef SR_TINT
diffuseColor.rgb = sampledDiffuseColor.rgb * mix(vec3(1.0), diffuse, srAux);
#endif
#ifdef SR_MASK
diffuseColor.a = srAux;
#endif
#endif
`;

const ROUGH = /* glsl */ `
#ifdef SR_DETAIL
roughnessFactor = clamp(roughnessFactor * (1.0 + (1.0 - srL) * uDetK.z), 0.04, 1.0);
#endif
#if defined( SR_SCAN ) && defined( USE_MAP )
#ifdef SR_MODEL
roughnessFactor = clamp(srScan.b * uScanK.y, 0.06, 1.0);
#else
roughnessFactor = clamp(mix(roughnessFactor, srScan.b * uScanK.y, 0.75), 0.06, 1.0);
#endif
#endif
`;

const METAL = /* glsl */ `
#ifdef SR_METAL
metalnessFactor = srAux;
#endif
`;

const NORMAL = /* glsl */ `
#ifdef SR_DETAIL
normal = normalize(normal + normalize(normalMatrix * srT) * srDN.x + normalize(normalMatrix * srB) * srDN.y);
#endif
#if defined( SR_SCAN ) && defined( USE_MAP )
{
  // Böden und Wände haben Welt-UVs: Tangente aus den Ableitungen
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
  vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv);
  vec3 c0 = cross(q1, normal), c1 = cross(normal, q0);
  vec3 T = c0 * s0.x + c1 * s1.x, B = c0 * s0.y + c1 * s1.y;
  float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  vec2 sn = (srScan.xy * 2.0 - 1.0) * uScanK.x;
  normal = normalize(normal + (T * sn.x + B * sn.y) * inv);
}
#endif
`;

/** Umgebungslicht nur als Spiegelung (diffuses Licht kommt aus dem Sondenraster) */
const MAPS = /* glsl */ `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
{
  float srSo = clamp(dot(irradiance, vec3(0.2126, 0.7152, 0.0722)) / max(uEnvE, 1e-3), 0.06, 1.35);
  float srOn = (1.0 - uBaking) * (1.0 - uSsr * uSsrOn * step(material.roughness, 0.62) * step(metalnessFactor, 0.5));
  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * srSo * srOn;
}
#endif
#if defined( RE_IndirectDiffuse )
  irradiance = max(irradiance, vec3(0.0));
#endif
`;

const ALPHA = /* glsl */ `
#ifdef OPAQUE
// Alpha trägt die Rauheit für die Spiegelungen im Bildraum (1 = keine)
gl_FragColor.a = uSsrOn * step(roughnessFactor, 0.62) * step(metalnessFactor, 0.5) > 0.5 ? roughnessFactor * 0.8 : 1.0;
#endif
`;

export interface SurfUniforms {
  [k: string]: THREE.IUniform;
}

/** Feinstruktur, Raumspiegelung und Rauheits-Alpha in ein Standard-Material einsetzen */
export function dress(m: THREE.MeshStandardMaterial, kind: Surf, extra?: (sh: THREE.WebGLProgramParametersWithUniforms) => void, key = "") {
  const sp = SPEC[kind];
  m.roughness = sp.rough;
  m.metalness = sp.metal ?? 0;
  m.envMapIntensity = sp.env ?? 1;
  m.userData.surf = kind;
  const det = sp.tex ? lazyTex(`${sp.tex}.avif`).uniform : null;
  const own: SurfUniforms = {
    uSsrOn: { value: sp.ssr ? 1 : 0 },
    ...(det ? { uDet: det, uDetTile: { value: sp.tile ?? 1 }, uDetK: { value: new THREE.Vector3(...(sp.k ?? [0, 0, 0])) } } : {}),
  };
  m.userData.sr = own;
  if (det) m.defines = { ...(m.defines ?? {}), SR_DETAIL: "" };
  const win = windowLightOn();
  if (win) m.defines = { ...(m.defines ?? {}), SR_WIN: "" };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ROOM_ENV, own, m.userData.srScan ?? {}, win ? WIN : {});
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aG;\nvarying vec3 vSrP;\nvarying vec3 vSrN;\nvarying vec4 vSrG;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSrP = position;\nvSrN = normal;\nvSrG = aG;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${PARS}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n${DETAIL}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${ROUGH}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${METAL}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${NORMAL}`)
      .replace("#include <envmap_physical_pars_fragment>", THREE.ShaderChunk.envmap_physical_pars_fragment.replace("envMapRotation * reflectVec, roughnessToMip", "srBox( reflectVec ), roughnessToMip"))
      .replace("#include <lights_fragment_maps>", MAPS)
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${ALPHA}`);
    extra?.(sh);
  };
  m.customProgramCacheKey = () => `sr|${key}`;
  return m;
}

/** Boden/Wand mit gescannter Oberfläche (Normale + Rauheit, gleiche UVs wie die Farbe) */
export function setScan(m: THREE.MeshStandardMaterial, nr: { value: THREE.Texture } | null, normalK = 1, roughK = 1) {
  if (nr) {
    m.userData.srScan = { uScan: nr, uScanK: { value: new THREE.Vector2(normalK, roughK) } };
    m.defines = { ...(m.defines ?? {}), SR_SCAN: "" };
  } else {
    m.userData.srScan = undefined;
    if (m.defines) delete m.defines.SR_SCAN;
  }
  m.needsUpdate = true;
}

/** Gescannte Oberfläche samt Farbe auf ein Material mit Welt-UVs legen (Ziegelwand …) */
export function scanSurface(mat: THREE.Material, name: string, repeat: number, normalK: number, roughK: number, done?: () => void) {
  const m = mat as THREE.MeshStandardMaterial;
  const s = floorScan(name);
  if (m.defines) delete m.defines.SR_DETAIL;
  setScan(m, s.nr, normalK, roughK);
  void s.color.then((t) => {
    t.repeat.set(repeat, repeat);
    m.map = t;
    m.needsUpdate = true;
    done?.();
  });
}

export function surfOf(hex: string, o: { map?: unknown; side?: THREE.Side; transparent?: boolean; surf?: Surf }): Surf {
  return o.surf ?? guess(hex, o);
}
