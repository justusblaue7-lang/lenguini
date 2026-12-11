import * as THREE from "three";
import { LAYER_DOUBLE, LAYER_SOLID } from "./kit";
import { quality } from "./quality";

/**
 * Fensterlicht im Stand: Der Himmel scheint aus 64 gebackenen Richtungen in den Raum (gewichtet nach
 * Helligkeit und danach, wie viel davon durch Fenster und Tore hereinkommt). Für jede Richtung gibt
 * es eine Schattenkarte. Ein eigener Durchgang rechnet daraus je Bildpunkt das Licht (Farbe und
 * Hauptrichtung) und mittelt es über die Standbilder – vor der Tonkurve, also ohne Verfälschung und
 * ohne Körnung. Die Materialien lesen das Ergebnis an ihrem Bildpunkt ab. So entstehen weiche
 * Schatten unter Tischen, hinter Stühlen und neben den Fenstern. In Bewegung gilt das gröbere
 * Sondenraster (gi.ts), das dieselbe Lichtmenge enthält.
 */
export const WIN_K = 64;

export const WIN = {
  uWinOn: { value: 0 },
  /** Licht je Bildpunkt */
  uWinE: { value: null as THREE.Texture | null },
  /** Hauptrichtung (Länge = Bündelung × Helligkeit), Alpha: Entfernung der Fläche */
  uWinD: { value: null as THREE.Texture | null },
  uGridB: { value: null as THREE.Texture | null },
};

export const windowLightOn = () => quality().tier !== "phone";

/** Material ohne `dress` (Lenguini): Uniforms und Schalter für das Fensterlicht nachrüsten */
export function windowLit<T extends THREE.Material>(m: T): T {
  if (!windowLightOn()) return m;
  m.defines = { ...(m.defines ?? {}), SR_WIN: "" };
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    Object.assign(sh.uniforms, WIN);
  };
  return m;
}

const PARS = /* glsl */ `
#ifdef SR_WIN
uniform float uWinOn;
uniform highp sampler2D uWinE, uWinD;
uniform highp sampler3D uGridB;
// Das Licht liegt in halber Auflösung vor: die bis zu vier nächsten Proben mischen, aber nur solche
// auf derselben Fläche (gleiche Tiefe) – Kanten bleiben scharf.
// false: hier liegt im Bild eine andere Fläche (Fellspitzen vor der Wand, Glas) – dann gilt das Raster
bool srWindowLight(vec3 n, vec3 n0, float z, out vec3 e) {
  vec2 hp = gl_FragCoord.xy * 0.5 - 0.5;
  ivec2 b = ivec2(floor(hp));
  vec2 f = hp - vec2(b);
  ivec2 lim = textureSize(uWinD, 0) - 1;
  float tol = 0.1 + 0.03 * z;
  vec3 dsum = vec3(0.0);
  float ws = 0.0;
  e = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1);
    ivec2 q = clamp(b + o, ivec2(0), lim);
    vec4 d = texelFetch(uWinD, q, 0);
    if (abs(d.w - z) > tol) continue;
    float w = max((o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y), 1e-3);
    e += texelFetch(uWinE, q, 0).rgb * w;
    dsum += d.xyz * w;
    ws += w;
  }
  if (ws <= 0.0) return false;
  e /= ws;
  dsum /= ws;
  // Struktur der Oberfläche (Normalenbild) gegen die Hauptrichtung des Lichts
  float l = length(dsum), y = dot(e, vec3(0.2126, 0.7152, 0.0722));
  if (l > 1e-4 && y > 1e-4) {
    vec3 w = dsum / l;
    e *= clamp(mix(1.0, max(dot(n, w), 0.0) / max(dot(n0, w), 0.2), min(l / y, 1.0)), 0.35, 1.8);
  }
  return true;
}
#endif
`;

let patched = false;
/**
 * Das Sondenraster ersetzt im Raum das gleichmäßige Himmelslicht (statt es draufzulegen); im Stand
 * kommt der Himmel aus dem Fensterlicht und das Raster liefert nur das zurückgeworfene Licht.
 */
export function patchLightChunks() {
  if (patched) return;
  patched = true;
  const c = THREE.ShaderChunk as unknown as Record<string, string>;
  // Schattenränder ohne Rauschmuster je Bildpunkt: das Muster stünde fest auf dem Bildschirm und
  // liefe beim Gehen über die Kanten (Flimmern) – dieselbe Probenanordnung überall bleibt ruhig
  const ign = "float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;";
  if (!c.shadowmap_pars_fragment.includes(ign)) console.warn("[engine] Schatten-Rauschen nicht gefunden");
  c.shadowmap_pars_fragment = c.shadowmap_pars_fragment.split(ign).join("float phi = 0.0;");
  const call = "getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );";
  c.lights_fragment_begin = c.lights_fragment_begin.replace(
    `if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += ${call}`,
    `if ( probeGrid == UNROLLED_LOOP_INDEX ) {
#ifdef SR_WIN
				vec3 winE;
				if ( uWinOn > 0.5 && srWindowLight( probeWorldNormal, transformNormalByInverseViewMatrix( nonPerturbedNormal, viewMatrix ), vViewPosition.z, winE ) ) {
					irradiance = ${call.replace("probesSH[ i ]", "uGridB")}
					irradiance += winE * srGridK;
				} else
#endif
				irradiance = ${call}
			}`,
  );
  c.lightprobes_pars_fragment = c.lightprobes_pars_fragment
    .replace("vec3 getLightProbeGridIrradiance(", "float srGridK = 1.0;\nvec3 getLightProbeGridIrradiance(")
    .replace(/(vec4 s6 = [^;]+;)/, "$1\n\tsrGridK = s6.w;")
    .replace(/#endif\s*$/, `${PARS}\n#endif\n`);
}

/** Licht je Bildpunkt aus Normale und Tiefe: `uN` Richtungen je Durchgang */
const SHADE_FRAG = /* glsl */ `
layout(location = 0) out vec4 oE;
layout(location = 1) out vec4 oD;
uniform highp sampler2D tND, tDat;
uniform highp sampler2DArray tMaps;
uniform mat4 uCam;
uniform vec2 uTan, uRes, uFull;
uniform float uFar, uCyc, uR;
uniform int uGroup;
uniform int uN;
void main() {
  // halbe Auflösung: je Probe der Bildpunkt oben links ihres 2×2-Blocks
  ivec2 fp = ivec2(gl_FragCoord.xy) * 2;
  vec4 nd = texelFetch(tND, fp, 0);
  oE = vec4(0.0);
  oD = vec4(0.0, 0.0, 0.0, 1e4);
  if (dot(nd.xyz, nd.xyz) < 0.25) return;
  float z = nd.w * uFar;
  vec3 p = (uCam * vec4(((vec2(fp) + 0.5) / uFull * 2.0 - 1.0) * uTan * z, -z, 1.0)).xyz;
  vec3 n = normalize(mat3(uCam) * nd.xyz);
  float h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  int base = (uGroup + int(h * 64.0 / float(uN))) * uN;
  // Schattenränder: je Richtung und Durchgang ein anderer, gleichmäßig streuender Versatz
  vec2 hh = vec2(h * 7.13, h * 13.7) + uCyc * vec2(0.7548777, 0.5698403);
  vec3 acc = vec3(0.0), dir = vec3(0.0);
  for (int i = 0; i < uN; i++) {
    int k = ((base + i) * 37) & 63;
    vec4 d = texelFetch(tDat, ivec2(3, k), 0);
    float c = dot(n, d.xyz);
    if (c <= 0.0) continue;
    // streifendes Licht braucht mehr Abstand, sonst beschattet die Fläche sich selbst
    vec4 q = vec4(p + n * (0.012 + 0.11 * sqrt(1.0 - c * c)) + d.xyz * 0.02, 1.0);
    vec3 s = vec3(dot(texelFetch(tDat, ivec2(0, k), 0), q), dot(texelFetch(tDat, ivec2(1, k), 0), q), dot(texelFetch(tDat, ivec2(2, k), 0), q));
    vec2 e = fract(hh + float(k) * vec2(0.3819660, 0.2360680));
    vec2 o = vec2(cos(6.2831853 * e.x), sin(6.2831853 * e.x)) * sqrt(e.y) * uR;
    if (s.z > textureLod(tMaps, vec3(clamp(s.xy + o, 0.0, 1.0), float(k)), 0.0).r + 0.02) continue;
    vec3 w = texelFetch(tDat, ivec2(4, k), 0).rgb * c;
    acc += w;
    dir += d.xyz * dot(w, vec3(0.2126, 0.7152, 0.0722));
  }
  oE = vec4(acc * 64.0 / float(uN), 1.0);
  oD = vec4(dir * 64.0 / float(uN), z);
}`;

const DEPTH_VERT = /* glsl */ `
#include <common>
varying float vT;
void main() {
  #include <begin_vertex>
  #include <project_vertex>
  vT = -mvPosition.z;
}`;
const DEPTH_FRAG = /* glsl */ `
uniform float uBack;
varying float vT;
void main() { gl_FragColor = vec4(vT - uBack, 0.0, 0.0, 1.0); }`;

export class WindowLight {
  private rt: THREE.WebGLArrayRenderTarget | null = null;
  private dat = new Float32Array(WIN_K * 5 * 4);
  private tex: THREE.DataTexture;
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private mat = new THREE.ShaderMaterial({ vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, uniforms: { uBack: { value: 45 } }, side: THREE.DoubleSide });
  private views: { eye: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; d: THREE.Vector3; e: [number, number, number, number] }[] = [];
  /** Licht je Bildpunkt (Farbe, Richtung), über die Standbilder gemittelt */
  private acc: THREE.WebGLRenderTarget | null = null;
  private total = 0;
  private seen = new THREE.Matrix4();
  private fov = 0;
  private shadeMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: SHADE_FRAG,
    uniforms: { tND: { value: null }, tDat: { value: null }, tMaps: { value: null }, uCam: { value: new THREE.Matrix4() }, uTan: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() }, uFull: { value: new THREE.Vector2() }, uFar: { value: 1 }, uCyc: { value: 0 }, uGroup: { value: 0 }, uR: { value: 0.0032 }, uN: { value: 8 } },
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ConstantAlphaFactor,
    blendDst: THREE.OneMinusConstantAlphaFactor,
    transparent: true,
  });
  private quad: THREE.Mesh;
  private qScene = new THREE.Scene();
  private qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** Karten, die noch zu zeichnen sind */
  private todo = 0;
  /** Richtungen vorhanden und alle Karten gezeichnet */
  ready = false;

  constructor() {
    this.tex = new THREE.DataTexture(this.dat, 5, WIN_K, THREE.RGBAFormat, THREE.FloatType);
    this.cam.layers.set(LAYER_SOLID);
    this.cam.layers.enable(LAYER_DOUBLE);
    this.shadeMat.uniforms.tDat.value = this.tex;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(geo, this.shadeMat);
    this.quad.frustumCulled = false;
    this.qScene.add(this.quad);
  }

  /**
   * Licht für das aktuelle Standbild nachziehen. Das erste Bild einer Ansicht rechnet gleich mit allen
   * Richtungen, jedes weitere verfeinert (Schattenränder, Kanten). Bleibt die Kamera stehen (Umriss
   * beim Überfahren), läuft das Mitteln einfach weiter. `rect`: nur dieser Ausschnitt, neu gerechnet.
   */
  shade(ren: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, nd: THREE.Texture, far: number, w: number, h: number, frame: number, rect?: [number, number, number, number], steady = false) {
    if (!this.rt) return;
    // in halber Auflösung gerechnet (ein Viertel der Arbeit); die Materialien mischen kantentreu hoch
    const fw = w;
    const fh = h;
    w = Math.ceil(fw / 2);
    h = Math.ceil(fh / 2);
    if (!this.acc || this.acc.width !== w || this.acc.height !== h) {
      this.acc?.dispose();
      this.acc = new THREE.WebGLRenderTarget(w, h, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      WIN.uWinE.value = this.acc.textures[0];
      WIN.uWinD.value = this.acc.textures[1];
      this.total = 0;
    }
    if (!this.seen.equals(cam.matrixWorld) || this.fov !== cam.fov) this.total = 0;
    this.seen.copy(cam.matrixWorld);
    this.fov = cam.fov;
    if (rect && !this.total) rect = undefined;
    if (!rect && this.total >= WIN_K * (steady ? 1 : 24)) return;
    const n = rect || !this.total ? WIN_K : 8;
    const u = this.shadeMat.uniforms;
    u.tND.value = nd;
    u.tMaps.value = this.rt.texture;
    (u.uCam.value as THREE.Matrix4).copy(cam.matrixWorld);
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / cam.zoom;
    (u.uTan.value as THREE.Vector2).set(t * cam.aspect, t);
    (u.uRes.value as THREE.Vector2).set(w, h);
    (u.uFull.value as THREE.Vector2).set(fw, fh);
    u.uFar.value = far;
    // Bildschirm: immer dasselbe Muster – ein neu gerechneter Ausschnitt gleicht dem alten aufs Pixel
    u.uCyc.value = steady ? 0 : rect ? frame % 64 : Math.floor(this.total / WIN_K);
    u.uGroup.value = rect ? 0 : this.total / 8;
    u.uN.value = n;
    if (!rect) this.total += n;
    this.shadeMat.blendAlpha = rect ? 1 : n / this.total;
    const auto = ren.autoClear;
    ren.autoClear = false;
    this.acc.scissorTest = !!rect;
    if (rect) this.acc.scissor.set(Math.floor(rect[0] * w), Math.floor(rect[1] * h), Math.ceil(rect[2] * w) + 1, Math.ceil(rect[3] * h) + 1);
    ren.setRenderTarget(this.acc);
    ren.render(this.qScene, this.qCam);
    ren.autoClear = auto;
  }

  /** `dirs`: je Richtung x, y, z (zum Himmel) und Licht r, g, b */
  set(dirs: Float32Array | null, box: THREE.Box3) {
    this.ready = false;
    this.views = [];
    this.todo = 0;
    if (!dirs || !windowLightOn()) return;
    let sum = 0;
    for (let k = 0; k < WIN_K; k++) sum += dirs[k * 6 + 3] + dirs[k * 6 + 4] + dirs[k * 6 + 5];
    if (sum < 1e-3) return;
    if (!this.rt) {
      const s = quality().tier === "high" ? 512 : 384;
      this.rt = new THREE.WebGLArrayRenderTarget(s, s, WIN_K, { format: THREE.RedFormat, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    }
    const mid = box.getCenter(new THREE.Vector3());
    const p = new THREE.Vector3();
    const back = this.mat.uniforms.uBack.value as number;
    for (let k = 0; k < WIN_K; k++) {
      const d = new THREE.Vector3(dirs[k * 6], dirs[k * 6 + 1], dirs[k * 6 + 2]).normalize();
      const right = new THREE.Vector3().crossVectors(Math.abs(d.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), d).normalize();
      const up = new THREE.Vector3().crossVectors(d, right);
      let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
      for (let i = 0; i < 8; i++) {
        p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(mid);
        x0 = Math.min(x0, p.dot(right));
        x1 = Math.max(x1, p.dot(right));
        y0 = Math.min(y0, p.dot(up));
        y1 = Math.max(y1, p.dot(up));
      }
      this.views.push({ eye: mid.clone().addScaledVector(d, back), right, up, d, e: [x0, x1, y0, y1] });
      const o = k * 20;
      const [sx, sy] = [1 / (x1 - x0), 1 / (y1 - y0)];
      this.dat.set([right.x * sx, right.y * sx, right.z * sx, (-mid.dot(right) - x0) * sx], o);
      this.dat.set([up.x * sy, up.y * sy, up.z * sy, (-mid.dot(up) - y0) * sy], o + 4);
      this.dat.set([-d.x, -d.y, -d.z, mid.dot(d)], o + 8);
      this.dat.set([d.x, d.y, d.z, 0], o + 12);
      this.dat.set([dirs[k * 6 + 3], dirs[k * 6 + 4], dirs[k * 6 + 5], 0], o + 16);
    }
    this.tex.needsUpdate = true;
    this.todo = WIN_K;
  }

  /** Möbel haben sich bewegt: Karten nach und nach neu zeichnen (die alten gelten so lange) */
  stale() {
    if (this.views.length) this.todo = WIN_K;
  }

  get pending() {
    return this.todo > 0;
  }

  /** bis zu `n` Karten zeichnen; true, wenn gerade die letzte fertig wurde */
  draw(ren: THREE.WebGLRenderer, scene: THREE.Scene, n: number) {
    if (!this.todo || !this.rt) return false;
    const keep = { over: scene.overrideMaterial, bg: scene.background, auto: scene.matrixWorldAutoUpdate, col: ren.getClearColor(new THREE.Color()), a: ren.getClearAlpha(), rt: ren.getRenderTarget() };
    scene.updateMatrixWorld();
    scene.matrixWorldAutoUpdate = false;
    scene.overrideMaterial = this.mat;
    scene.background = null;
    ren.setClearColor(new THREE.Color(1000, 0, 0), 1);
    const c = this.cam;
    const m = new THREE.Matrix4();
    for (let i = 0; i < n && this.todo > 0; i++) {
      const k = WIN_K - this.todo--;
      const v = this.views[k];
      [c.left, c.right, c.bottom, c.top] = v.e;
      c.updateProjectionMatrix();
      c.position.copy(v.eye);
      m.makeBasis(v.right, v.up, v.d);
      c.quaternion.setFromRotationMatrix(m);
      c.updateMatrixWorld(true);
      ren.setRenderTarget(this.rt, k);
      ren.render(scene, c);
    }
    ren.setRenderTarget(keep.rt);
    scene.overrideMaterial = keep.over;
    scene.background = keep.bg;
    scene.matrixWorldAutoUpdate = keep.auto;
    ren.setClearColor(keep.col, keep.a);
    this.total = 0;
    if (this.todo) return false;
    this.ready = true;
    return true;
  }

  dispose() {
    this.rt?.dispose();
    this.tex.dispose();
    this.mat.dispose();
    this.acc?.dispose();
    this.shadeMat.dispose();
    this.quad.geometry.dispose();
    WIN.uWinE.value = null;
    WIN.uWinD.value = null;
    WIN.uWinOn.value = 0;
  }
}
