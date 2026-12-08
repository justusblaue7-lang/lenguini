import * as THREE from "three";
import { LAYER_SOFT, item, trackMat, type V3 } from "./kit";
import type { VocabKey } from "../vocab";
import { backdropFile } from "./backdrop-urls";
import { WATER_LIGHT, WAVES } from "./water";
import type { RoomCtx } from "./ctx";
import type { LightId } from "../store";

/**
 * Fernsicht als gebackenes Panorama: Die Aussicht wird vorab mit derselben Zeichen-Pipeline, aber
 * ohne Grenzen bei Detail und Probenzahl gerendert (siehe `bake/`), als Bild abgelegt und hier auf
 * einfache Stellvertreter-Flächen projiziert – Boden, Hauswände gegenüber, eine Kuppel. So stimmt
 * die Perspektive auch beim Herumgehen, das Bild bleibt gestochen scharf und ruhig, und die
 * Grafikkarte zeichnet statt einer ganzen Stadt nur ein paar Dreiecke.
 *
 * Das Bild ist ein Ausschnitt einer Rundumsicht vom Aufnahmepunkt `center` aus: u = Azimut
 * (atan2(z, x), wachsend ab `az[0]`), v = Höhenwinkel von `el[1]` (oben) bis `el[0]` (unten).
 */
export interface BackdropSpec {
  /** Dateiname unter /situation-rooms/bg/ (ohne Endung) */
  name: string;
  center: V3;
  /** Azimut-Bereich [Beginn, Spanne] in rad */
  az: [number, number];
  /** Höhenwinkel [unten, oben] in rad */
  el: [number, number];
  /** Bodenebene (y) – Straße, Hof */
  ground?: number;
  /** Ausdehnung der Bodenebene (x0, z0, x1, z1) */
  groundRect?: [number, number, number, number];
  /** senkrechte Stellvertreter (Hausfronten): Strecke a→b in xz, Höhe y0..y1 */
  walls?: { a: [number, number]; b: [number, number]; y: [number, number] }[];
  /** Kuppel für alles Übrige (Himmel, Ferne) */
  radius?: number;
  /** statt Foto-Boden gerechnetes Wasser: Wellenstärke, Farbe der Tiefe je Stimmung (siehe water.ts) */
  water?: { amp: number; deep: Record<BackdropMood, string> };
  /** Wort beim Überfahren der Aussicht */
  vocab?: VocabKey;
  /** Himmel: liegt hinter allem, ohne Boden */
  sky?: boolean;
  /** Wörter in der Aussicht: Richtung (Azimut, Höhenwinkel in rad) und Größe des Felds */
  words?: { vocab: VocabKey; az: number; el: number; w: number; h: number }[];
}

export type BackdropMood = "day" | "dusk" | "night";
export const moodOf = (id: LightId): BackdropMood => (id === "nacht" ? "night" : id === "abend" ? "dusk" : "day");

const VERT = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform sampler2D map;
uniform vec3 uC;
uniform vec4 uRange;
uniform float uExposure;
uniform float uGain;
varying vec3 vW;
const float TAU = 6.28318530718;
void main() {
  vec3 d = normalize(vW - uC);
  float az = atan(d.z, d.x);
  float u = mod(az - uRange.x + 2.0 * TAU, TAU) / uRange.y;
  float el = asin(clamp(d.y, -1.0, 1.0));
  float v = (uRange.w - el) / (uRange.w - uRange.z);
  // außerhalb des Ausschnitts: die Himmelskuppel dahinter zeigt sich
  if (u > 1.0 || v < 0.0 || v > 1.0) discard;
  // an der Naht der Rundumsicht springt u: Ableitungen glätten, sonst steht dort eine feine Linie
  vec2 uv = vec2(u, v), gx = dFdx(uv), gy = dFdy(uv);
  float per = TAU / uRange.y;
  gx.x -= per * floor(gx.x / per + 0.5);
  gy.x -= per * floor(gy.x / per + 0.5);
  vec3 L = textureGrad(map, uv, gx, gy).rgb;
  // Das Bild ist schon fertig getont: Tonkurve der Komposition hier umkehren
  vec3 hdr = -log(max(1.0 - min(L, vec3(0.997)), vec3(1e-4))) / max(uExposure, 1e-3);
  gl_FragColor = vec4(hdr * uGain, 1.0);
}`;

const WATER_FRAG = /* glsl */ `
uniform sampler2D map;
uniform vec3 uC, uDeep;
uniform vec4 uRange;
uniform float uExposure, uGain, uRad, uAmp;
varying vec3 vW;
const float TAU = 6.28318530718;
${WAVES}
vec3 mirror(vec3 p, vec3 r) {
  // Strahl trifft den Zylinder, auf dem das Rundbild steht
  vec2 o = p.xz - uC.xz;
  float a = dot(r.xz, r.xz), b = dot(o, r.xz), c = dot(o, o) - uRad * uRad;
  float t = a > 1e-6 ? (-b + sqrt(max(b * b - a * c, 0.0))) / a : 0.0;
  vec3 d = normalize(p + r * t - uC);
  float u = clamp(mod(atan(d.z, d.x) - uRange.x + 2.0 * TAU, TAU) / uRange.y, 0.002, 0.998);
  float v = clamp((uRange.w - max(asin(clamp(d.y, -1.0, 1.0)), 0.002)) / (uRange.w - uRange.z), 0.0, 1.0);
  return texture2D(map, vec2(u, v)).rgb;
}
${WATER_LIGHT}
void main() {
  float dist = length(vW - cameraPosition);
  vec3 L = waterLight(vW, (vW - cameraPosition) / dist, dist, uAmp, uDeep);
  vec3 hdr = -log(max(1.0 - min(L, vec3(0.997)), vec3(1e-4))) / max(uExposure, 1e-3);
  gl_FragColor = vec4(hdr * uGain, 1.0);
}`;

const hidden = new THREE.MeshBasicMaterial({ visible: false });

/** Bild laden und dekodieren (möglichst außerhalb des Haupt-Threads, ohne Farbraum-Umrechnung). */
async function loadBitmap(url: string): Promise<ImageBitmap | HTMLImageElement> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const blob = await res.blob();
  try {
    return await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  } catch {
    try {
      return await createImageBitmap(blob);
    } catch {
      // ältere Browser: über ein <img>
      const img = new Image();
      const src = URL.createObjectURL(blob);
      img.src = src;
      await img.decode();
      URL.revokeObjectURL(src);
      return img;
    }
  }
}

function makeTexture(bmp: ImageBitmap | HTMLImageElement | null, anisotropy: number) {
  const t = bmp ? new THREE.Texture(bmp) : new THREE.DataTexture(new Uint8Array([236, 238, 238, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = !!bmp;
  t.minFilter = bmp ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/** Bilder einer Aussicht je Stimmung, einmal geladen, mit dem Raum wieder freigegeben */
export function loadBackdropTexture(ctx: RoomCtx, name: string) {
  const cache = new Map<BackdropMood, Promise<THREE.Texture | null>>();
  return (mood: BackdropMood) => {
    let p = cache.get(mood);
    if (!p) {
      p = loadBitmap(backdropFile(name, mood))
        .then((bmp) => {
          if (!ctx.alive()) {
            if ("close" in bmp) bmp.close();
            return null;
          }
          const t = makeTexture(bmp, 8);
          if ("close" in bmp) t.addEventListener("dispose", () => bmp.close());
          // mit dem Raum freigeben
          trackMat(new THREE.MeshBasicMaterial({ map: t }));
          return t;
        })
        .catch(() => null);
      cache.set(mood, p);
    }
    return p;
  };
}

/**
 * Panorama in den Raum setzen. Das Tagesbild wird beim Betreten geladen (der Raum wartet kurz
 * darauf), Abend und Nacht erst beim ersten Wechsel der Stimmung.
 */
export function backdrop(ctx: RoomCtx, spec: BackdropSpec) {
  const g = new THREE.Group();
  g.name = "backdrop";
  // Beim Backen (Werkzeug) tritt die volle Außenszene an diese Stelle
  const bake = globalThis as { __SR_BAKE?: boolean; __SR_BACKDROP?: BackdropSpec };
  if (bake.__SR_BAKE && !spec.sky) {
    bake.__SR_BACKDROP = spec;
    return g;
  }
  const uniforms = {
    map: { value: makeTexture(null, 1) as THREE.Texture },
    uC: { value: new THREE.Vector3(...spec.center) },
    uRange: { value: new THREE.Vector4(spec.az[0], spec.az[1], spec.el[0], spec.el[1]) },
    uExposure: ctx.exposure,
    /** nur beim Backen des Raumlichts > 1 */
    uGain: { value: 1 },
  };
  const m = trackMat(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, side: THREE.DoubleSide, depthWrite: !spec.sky, fog: false }));
  m.userData.sky = true;
  const deep = { value: new THREE.Color() };
  const wet = spec.water && trackMat(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: WATER_FRAG, uniforms: { ...uniforms, uDeep: deep, uRad: { value: spec.radius ?? 100 }, uAmp: { value: spec.water.amp } }, side: THREE.DoubleSide, fog: false }));
  if (wet) wet.userData.sky = true;
  const add = (geo: THREE.BufferGeometry, order = 0, mat: THREE.Material = m) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.layers.set(LAYER_SOFT);
    if (!spec.vocab) {
      mesh.userData.noPick = true;
      mesh.raycast = () => undefined;
    }
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    g.add(mesh);
    return mesh;
  };
  const [cx, cy, cz] = spec.center;
  if (spec.radius) {
    const s = add(new THREE.SphereGeometry(spec.radius, 48, 24), spec.sky ? -20 : -10);
    s.position.set(cx, cy, cz);
  }
  if (spec.sky) g.userData.keepInBake = true;
  if (spec.ground !== undefined) {
    const [x0, z0, x1, z1] = spec.groundRect ?? [cx - 600, cz - 600, cx + 600, cz + 600];
    const p = add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), 0, wet || m);
    p.rotation.x = -Math.PI / 2;
    p.position.set((x0 + x1) / 2, spec.ground, (z0 + z1) / 2);
  }
  for (const w of spec.walls ?? []) {
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const p = add(new THREE.PlaneGeometry(len, w.y[1] - w.y[0]));
    p.position.set((w.a[0] + w.b[0]) / 2, (w.y[0] + w.y[1]) / 2, (w.a[1] + w.b[1]) / 2);
    p.rotation.y = -Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]);
  }
  // unsichtbare Felder für die Wörter der Aussicht (Brücke, Fluss …)
  for (const wd of spec.words ?? []) {
    const R = Math.min(spec.radius ?? 60, 60) * 0.9;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2 * R * Math.tan(wd.w / 2), 2 * R * Math.tan(wd.h / 2)), hidden);
    p.position.set(cx + Math.cos(wd.az) * Math.cos(wd.el) * R, cy + Math.sin(wd.el) * R, cz + Math.sin(wd.az) * Math.cos(wd.el) * R);
    p.lookAt(cx, cy, cz);
    p.layers.set(LAYER_SOFT);
    ctx.root.add(item(p, { vocab: wd.vocab, block: false, noBlob: true }));
  }
  ctx.root.add(spec.vocab ? item(g, { vocab: spec.vocab, block: false, noBlob: true }) : g);

  const get = loadBackdropTexture(ctx, spec.name);
  let want: BackdropMood = "day";
  const show = (mood: BackdropMood) => {
    want = mood;
    if (spec.water) deep.value.set(spec.water.deep[mood]);
    return get(mood).then((t) => {
      if (!t || want !== mood || !ctx.alive()) return;
      uniforms.map.value = t;
      ctx.invalidate();
    });
  };
  // beim Betreten wartet der Raum kurz auf das Bild der gewählten Stimmung
  ctx.onMood((id) => ctx.wait(show(moodOf(id)), 4000));
  return g;
}
