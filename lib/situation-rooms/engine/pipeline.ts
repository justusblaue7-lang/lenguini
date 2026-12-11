import * as THREE from "three";
import { quality } from "./quality";
import { ROOM_ENV } from "./surfaces";
import type { WindowLight } from "./window-light";
import { LAYER_DOUBLE, LAYER_MARK, LAYER_SOFT, LAYER_SOLID } from "./kit";

/**
 * Bild-Pipeline (fotorealistisch):
 *  1. Normal/Tiefe – nur feste Körper; daraus Fensterlicht, Kontaktschatten, Spiegelungen im Bildraum
 *  2. Farbe   – physikalische Materialien in ein HDR-Ziel (4× MSAA); Alpha trägt die Rauheit
 *  3. Markierung – das überfahrene Objekt, tiefengeprüft (nur sichtbare Teile)
 *  4. Überstrahlen heller Flächen (drei Stufen, klein gerechnet)
 *  5. Komposition – Verdeckung, Spiegelungen, Überstrahlen, Belichtung, Farbkurve, Vignette
 *
 * `scale` (0.5–1) rendert während schneller Bewegung in eine kleinere Fläche. Im Stand wird in
 * voller Auflösung nachgezeichnet und über viele leicht versetzte Bilder gemittelt: glatte Kanten,
 * weiche Schatten, matte Spiegelungen ohne Rauschen.
 */
export const FAR = 90;

const ND_VERT = /* glsl */ `
#include <common>
#include <clipping_planes_pars_vertex>
varying vec3 vN;
varying float vZ;
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <clipping_planes_vertex>
  vN = normalize(transformedNormal);
  vZ = -mvPosition.z;
}`;

const ND_FRAG = /* glsl */ `
#include <clipping_planes_pars_fragment>
uniform float uFar;
varying vec3 vN;
varying float vZ;
void main() {
  #include <clipping_planes_fragment>
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  gl_FragColor = vec4(n, vZ / uFar);
}`;

const MASK_FRAG = /* glsl */ `
#include <clipping_planes_pars_fragment>
uniform sampler2D tND;
uniform vec2 uInv;
uniform float uFar;
varying vec3 vN;
varying float vZ;
void main() {
  #include <clipping_planes_fragment>
  float sceneZ = texture2D(tND, gl_FragCoord.xy * uInv).w * uFar;
  if (vZ > sceneZ * 1.012 + 0.03) discard;
  gl_FragColor = vec4(1.0);
}`;

const COMP_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const COMP_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tND;
uniform sampler2D tMask;
uniform sampler2D tBloomA;
uniform sampler2D tBloomB;
uniform sampler2D tBloomC;
uniform samplerCube tEnv;
uniform vec2 uUvScale;
uniform vec2 uTexel;
uniform float uDpr;
uniform float uExposure;
uniform float uFar;
uniform float uFade;
uniform vec3 uFadeColor;
uniform float uMark;
uniform vec3 uMarkColor;
uniform float uWarm;
uniform float uAO;
uniform vec2 uTanFov;
uniform float uFrame;
uniform float uVignette;
uniform float uBloom;
uniform float uContrast;
uniform float uSsr;
uniform float uGrain;
uniform mat4 uCam;
uniform vec3 uBoxMin;
uniform vec3 uBoxMax;
uniform vec3 uBoxPos;
varying vec2 vUv;

vec4 nd(vec2 uv) { return texture2D(tND, clamp(uv, uTexel * 0.5, uUvScale - uTexel * 0.5)); }

vec3 toSRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec3 viewPos(vec2 uvN, float z) {
  return vec3((uvN * 2.0 - 1.0) * uTanFov * z, -z);
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// je Pixel eine gleichmäßig streuende Folge über die Bilder (R2-Folge)
float rndA(vec2 p) { return fract(ign(p) + uFrame * 0.7548776662); }
float rndB(vec2 p) { return fract(ign(p.yx + 47.0) + uFrame * 0.5698402910); }

// Umgebungsverdeckung in mehreren Reichweiten (Fuge bis Möbelhöhe): wenige Proben je Bild, das
// Muster wechselt von Bild zu Bild – das Mitteln im Stand macht daraus weiche Kontaktschatten.
float ambientOcclusion(vec2 uv, vec4 c0) {
  float z = c0.w * uFar;
  if (z > 45.0) return 1.0;
  vec3 n = normalize(c0.xyz);
  vec2 uvN = uv / uUvScale;
  vec3 P = viewPos(uvN, z) + n * 0.004;
  float r0 = rndA(gl_FragCoord.xy);
  float r1 = rndB(gl_FragCoord.xy);
  float occ = 0.0;
  float wsum = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float ang = (fi + r0) * 2.3999632;
    float far = mix(0.22, 1.25, fract(fi * 0.381966 + r1));
    float rr = sqrt((fi + r1) / 12.0);
    float rPx = min(far / (z * uTanFov.y) * 0.5 / uTexel.y * uUvScale.y, 420.0 * uDpr);
    vec2 off = vec2(cos(ang), sin(ang)) * rr * max(rPx, 2.0) * uTexel;
    vec2 q = uv + off;
    if (q.x < 0.0 || q.y < 0.0 || q.x > uUvScale.x || q.y > uUvScale.y) continue;
    wsum += 1.0;
    vec4 s = nd(q);
    if (dot(s.xyz, s.xyz) < 0.25) continue;
    vec3 v = viewPos(q / uUvScale, s.w * uFar) - P;
    float d2 = dot(v, v);
    float d = sqrt(d2) + 1e-4;
    float c = dot(v, n) / d;
    occ += max(0.0, c - 0.08) * max(0.0, 1.0 - d2 / (far * far));
  }
  float ao = clamp(1.0 - 2.3 * occ / max(wsum, 1.0), 0.0, 1.0);
  return ao * ao * 0.35 + ao * 0.65;
}

vec3 boxEnv(vec3 P, vec3 R, float rough) {
  vec3 wp = (uCam * vec4(P, 1.0)).xyz;
  vec3 wd = normalize((uCam * vec4(R, 0.0)).xyz);
  if (all(greaterThan(wp, uBoxMin - 0.4)) && all(lessThan(wp, uBoxMax + 0.4))) {
    wp = clamp(wp, uBoxMin + 0.01, uBoxMax - 0.01);
    vec3 f = max((uBoxMax - wp) / wd, (uBoxMin - wp) / wd);
    wd = wp + wd * min(min(f.x, f.y), f.z) - uBoxPos;
  }
  return textureLod(tEnv, wd, rough * 5.0).rgb;
}

// Spiegelung im Bildraum; die Streuung matter Flächen entsteht durch das Mitteln im Stand
vec3 reflection(vec2 uv, vec4 c0, float rough) {
  float z = c0.w * uFar;
  vec3 N = normalize(c0.xyz);
  vec3 P = viewPos(uv / uUvScale, z);
  vec3 V = normalize(P);
  float r0 = rndA(gl_FragCoord.xy + 5.0);
  float r1 = rndB(gl_FragCoord.xy + 9.0);
  // Mikrofacette nach GGX
  float a = rough * rough;
  float ct = sqrt((1.0 - r0) / (1.0 + (a * a - 1.0) * r0));
  float st = sqrt(max(0.0, 1.0 - ct * ct)) * 0.85;
  float ph = 6.2831853 * r1;
  vec3 up = abs(N.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 T = normalize(cross(up, N));
  vec3 H = normalize(T * cos(ph) * st + cross(N, T) * sin(ph) * st + N * ct);
  vec3 R = reflect(V, H);
  if (dot(R, N) < 0.02) R = reflect(V, N);
  float cosT = clamp(dot(-V, H), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(1.0 - cosT, 5.0) * (1.0 - rough * 0.75);
  vec3 env = boxEnv(P, R, rough * 0.35);
  vec3 col = env;
  float t = 0.04 + 0.02 * z;
  float stepK = 1.22;
  float prev = 0.0;
  P += N * (0.006 + 0.002 * z);
  t *= 0.6 + 0.8 * fract(r0 + r1 * 7.0);
  for (int i = 0; i < 26; i++) {
    vec3 Q = P + R * t;
    if (Q.z > -0.05) break;
    vec2 q = (Q.xy / (-Q.z) / uTanFov) * 0.5 + 0.5;
    if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) break;
    float sz = nd(q * uUvScale).w * uFar;
    float df = -Q.z - sz;
    if (df > 0.0) {
      if (df < 0.12 + (t - prev) * 1.3) {
        float lo = prev;
        float hi = t;
        for (int k = 0; k < 5; k++) {
          float m = 0.5 * (lo + hi);
          vec3 M = P + R * m;
          vec2 mq = (M.xy / (-M.z) / uTanFov) * 0.5 + 0.5;
          if (-M.z > nd(mq * uUvScale).w * uFar) hi = m; else lo = m;
        }
        vec3 M = P + R * hi;
        vec2 mq = (M.xy / (-M.z) / uTanFov) * 0.5 + 0.5;
        vec2 e = smoothstep(vec2(0.0), vec2(0.08), mq) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - mq);
        col = mix(env, min(texture2D(tColor, mq * uUvScale).rgb, vec3(12.0)), e.x * e.y);
        break;
      }
    }
    prev = t;
    t *= stepK;
    t += 0.03;
    if (t > 22.0) break;
  }
  return col * F;
}

void main() {
  vec2 uv = vUv * uUvScale;
  vec4 src = texture2D(tColor, uv);
  vec3 hdr = src.rgb;
  vec4 cA = nd(uv);
  bool solid = dot(cA.xyz, cA.xyz) > 0.25;

  float ao = 1.0;
  if (uAO > 0.0 && solid) {
    // direkt besonnte Flächen kaum verdunkeln
    ao = mix(1.0, ambientOcclusion(uv, cA), uAO * (1.0 - 0.65 * smoothstep(0.9, 2.2, lum(hdr) * uExposure)));
    // dunkle Fugen behalten etwas Farbe des Materials
    hdr *= mix(vec3(ao), vec3(1.0), (1.0 - ao) * 0.35 * hdr / max(max(hdr.r, max(hdr.g, hdr.b)), 1e-3));
  }
  if (uSsr > 0.5 && solid && src.a < 0.6) {
    hdr += reflection(uv, cA, max(src.a / 0.8, 0.05)) * mix(0.35, 1.0, ao) * smoothstep(0.6, 0.45, src.a);
  }

  if (uBloom > 0.0) {
    vec3 bl = texture2D(tBloomA, vUv).rgb * 0.5 + texture2D(tBloomB, vUv).rgb * 0.3 + texture2D(tBloomC, vUv).rgb * 0.2;
    hdr += bl * uBloom;
  }

  // Belichtung: weiches Abrollen, dann Filmkontrast
  vec3 c = 1.0 - exp(-hdr * uExposure);
  c = toSRGB(c);
  c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
  c = mix(vec3(lum(c)), c, 1.0 + 0.2 * uContrast);

  // Markierung (überfahrenes Objekt): weicher Umriss außen, Hauch innen
  if (uMark > 0.5) {
    float m0 = texture2D(tMask, uv).r;
    float mx = 0.0;
    for (int i = 0; i < 12; i++) {
      float ang = float(i) * 0.5235988;
      vec2 off = vec2(cos(ang), sin(ang)) * uTexel * 2.6 * uDpr;
      mx = max(mx, texture2D(tMask, min(uv + off, uUvScale)).r);
    }
    float ring = clamp(mx - m0, 0.0, 1.0);
    c = mix(c, uMarkColor, ring * 0.92);
    c = mix(c, uMarkColor, m0 * 0.07);
  }

  c = mix(c, c * vec3(1.02, 1.0, 0.965), uWarm);
  vec2 q = vUv - 0.5;
  c *= 1.0 - 0.16 * uVignette * smoothstep(0.3, 1.0, dot(q, q) * 2.2);
  c += (rndA(gl_FragCoord.xy) - 0.5) * uGrain;

  c = mix(c, uFadeColor, uFade);
  gl_FragColor = vec4(c, 1.0);
}`;

// Überstrahlen: helle Anteile herausziehen, dann je Stufe in zwei Richtungen weichzeichnen
const BRIGHT_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uScale;
uniform vec2 uTx;
uniform float uStep;
uniform float uExp;
varying vec2 vUv;
// 3×3 gefilterte Proben decken die ganze Fläche eines kleinen Bildpunkts ab; das Gewicht 1/(1+Helligkeit)
// nimmt einzelnen Glanzpunkten die Übermacht – sonst blitzen sie beim Gehen auf und verschwinden wieder
vec3 tap(vec2 o, inout float ws) {
  vec3 c = min(texture2D(tSrc, clamp(vUv * uScale + o * uTx, uTx, uScale - uTx)).rgb, vec3(40.0));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)) * uExp;
  float w = 1.0 / (1.0 + l);
  ws += w;
  return c * smoothstep(1.1, 3.2, l) / (1.0 + l * 0.08) * w;
}
void main() {
  float ws = 0.0;
  vec3 s = vec3(0.0);
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) s += tap(vec2(float(x), float(y)) * uStep, ws);
  gl_FragColor = vec4(s / ws, 1.0);
}`;
const BLUR_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 0.1964;
  c += (texture2D(tSrc, vUv + uDir * 1.411).rgb + texture2D(tSrc, vUv - uDir * 1.411).rgb) * 0.2969;
  c += (texture2D(tSrc, vUv + uDir * 3.294).rgb + texture2D(tSrc, vUv - uDir * 3.294).rgb) * 0.0945;
  c += (texture2D(tSrc, vUv + uDir * 5.176).rgb + texture2D(tSrc, vUv - uDir * 5.176).rgb) * 0.0104;
  gl_FragColor = vec4(c, 1.0);
}`;

// Ausgabe des Mittelungspuffers: mit leichtem Rauschen auf 8 Bit, damit Verläufe nicht stufen
const OUT_FRAG = /* glsl */ `
uniform sampler2D tAcc;
varying vec2 vUv;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 c = texture2D(tAcc, vUv).rgb;
  c += (ign(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export interface FrameOpts {
  mark: boolean;
  fade: number;
  /** Versatz in Pixeln (±0.5) für progressives Supersampling */
  jitter?: [number, number];
  /** Gewicht des neuen Bilds im Zeichenpuffer (1 = ersetzen) */
  blend?: number;
  /** Ausschnitt (0…1, unten links) mit eigenem Gewicht – folgt Lenguinis Bewegung */
  region?: {
    rect: [number, number, number, number];
    blend: number;
    /** sonst ist alles fertig: nur diesen Ausschnitt zeichnen */
    only?: boolean;
    /** so oft mit anderem Probenmuster übereinander (weniger Körnung in einem einzelnen Bild) */
    sub?: number;
  };
  /** ohne Mittelungspuffer zeichnen (Bewegung) */
  direct?: boolean;
  /** Fensterlicht (Standbild): rechnet zwischen Tiefe und Farbe */
  window?: WindowLight;
  /** Bildnummer (dreht das Probenmuster der Verdeckung) */
  frame?: number;
  /** Bildschirmbild: jedes Bild gleich gerechnet (kein Korn, das von Bild zu Bild wechselt) */
  steady?: boolean;
  /** nur dieser Ausschnitt braucht neues Fensterlicht (es bewegt sich nur Lenguini) */
  winRect?: [number, number, number, number];
}

export class SketchPipeline {
  readonly renderer: THREE.WebGLRenderer;
  private rtColor: THREE.WebGLRenderTarget;
  private rtND: THREE.WebGLRenderTarget;
  private rtMask: THREE.WebGLRenderTarget;
  /** Mittelungspuffer in Halbgenauigkeit: viele Bilder ohne 8-Bit-Stillstand */
  private rtAcc: THREE.WebGLRenderTarget;
  private outMat: THREE.ShaderMaterial;
  private outScene = new THREE.Scene();
  private ndMat: THREE.ShaderMaterial;
  private ndMatDouble: THREE.ShaderMaterial;
  private maskMat: THREE.ShaderMaterial;
  readonly comp: THREE.ShaderMaterial;
  private quad: THREE.Mesh;
  private bloom: { a: THREE.WebGLRenderTarget; b: THREE.WebGLRenderTarget }[] = [];
  private brightMat: THREE.ShaderMaterial;
  private blurMat: THREE.ShaderMaterial;
  private fxMesh: THREE.Mesh;
  private fxScene = new THREE.Scene();
  private quadScene = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  fullW = 1;
  fullH = 1;
  dpr = 1;
  scale = 1;
  clear = new THREE.Color("#f6f1ea");

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    const r = this.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.autoClear = true;

    const half = { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false };
    this.rtColor = new THREE.WebGLRenderTarget(1, 1, { ...half, samples: quality().tier === "phone" ? 2 : 4 });
    this.rtND = new THREE.WebGLRenderTarget(1, 1, { ...half, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.rtMask = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, stencilBuffer: false });
    this.rtAcc = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.outMat = new THREE.ShaderMaterial({ vertexShader: COMP_VERT, fragmentShader: OUT_FRAG, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tAcc: { value: this.rtAcc.texture } } });

    // Schnittebenen (z. B. Schnittansicht eines Raums) gelten auch für Linien und Markierung
    this.ndMat = new THREE.ShaderMaterial({
      vertexShader: ND_VERT,
      fragmentShader: ND_FRAG,
      uniforms: { uFar: { value: FAR } },
      side: THREE.FrontSide,
      clipping: true,
    });
    this.ndMatDouble = new THREE.ShaderMaterial({
      vertexShader: ND_VERT,
      fragmentShader: ND_FRAG,
      uniforms: { uFar: { value: FAR } },
      side: THREE.DoubleSide,
      clipping: true,
    });
    this.maskMat = new THREE.ShaderMaterial({
      vertexShader: ND_VERT,
      fragmentShader: MASK_FRAG,
      uniforms: { tND: { value: this.rtND.texture }, uInv: { value: new THREE.Vector2(1, 1) }, uFar: { value: FAR } },
      side: THREE.DoubleSide,
      clipping: true,
    });
    this.comp = new THREE.ShaderMaterial({
      vertexShader: COMP_VERT,
      fragmentShader: COMP_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: this.rtColor.texture },
        tND: { value: this.rtND.texture },
        tMask: { value: this.rtMask.texture },
        tBloomA: { value: null },
        tBloomB: { value: null },
        tBloomC: { value: null },
        tEnv: { value: null },
        uUvScale: { value: new THREE.Vector2(1, 1) },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uDpr: { value: 1 },
        uExposure: { value: 1.35 },
        uFar: { value: FAR },
        uFade: { value: 0 },
        uFadeColor: { value: new THREE.Color("#f6f1ea") },
        uMark: { value: 0 },
        uMarkColor: { value: new THREE.Color("#F26A21") },
        uWarm: { value: 0.12 },
        uAO: { value: 1 },
        uTanFov: { value: new THREE.Vector2(1, 1) },
        uFrame: { value: 0 },
        // Vignette und Korn (0 beim Backen der Fernsicht: kommen im Raum ohnehin dazu)
        uVignette: { value: 1 },
        uGrain: { value: 0.012 },
        uBloom: { value: 0.35 },
        uContrast: { value: 0.5 },
        uSsr: { value: 0 },
        uCam: { value: new THREE.Matrix4() },
        uBoxMin: ROOM_ENV.uBoxMin,
        uBoxMax: ROOM_ENV.uBoxMax,
        uBoxPos: ROOM_ENV.uBoxPos,
      },
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.ConstantAlphaFactor,
      blendDst: THREE.OneMinusConstantAlphaFactor,
    });
    this.comp.blendAlpha = 1;
    // sRGB-Ausgabe macht der Shader selbst
    (this.comp.uniforms.uFadeColor.value as THREE.Color).convertLinearToSRGB();
    (this.comp.uniforms.uMarkColor.value as THREE.Color).convertLinearToSRGB();

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(geo, this.comp);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    const outGeo = new THREE.BufferGeometry();
    outGeo.setAttribute("position", geo.getAttribute("position"));
    outGeo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const out = new THREE.Mesh(outGeo, this.outMat);
    out.frustumCulled = false;
    this.outScene.add(out);

    const fx = { vertexShader: COMP_VERT, depthTest: false, depthWrite: false, blending: THREE.NoBlending };
    this.brightMat = new THREE.ShaderMaterial({ ...fx, fragmentShader: BRIGHT_FRAG, uniforms: { tSrc: { value: this.rtColor.texture }, uScale: { value: new THREE.Vector2(1, 1) }, uTx: { value: new THREE.Vector2() }, uStep: { value: 1 }, uExp: { value: 1 } } });
    this.blurMat = new THREE.ShaderMaterial({ ...fx, fragmentShader: BLUR_FRAG, uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } } });
    const small = { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false };
    for (let i = 0; i < 3; i++) this.bloom.push({ a: new THREE.WebGLRenderTarget(1, 1, small), b: new THREE.WebGLRenderTarget(1, 1, small) });
    const cu = this.comp.uniforms;
    [cu.tBloomA, cu.tBloomB, cu.tBloomC].forEach((t, i) => (t.value = this.bloom[i].a.texture));
    this.fxMesh = new THREE.Mesh(outGeo, this.brightMat);
    this.fxMesh.frustumCulled = false;
    this.fxScene.add(this.fxMesh);
  }

  /** Helle Flächen (Fenster, Lampen) strahlen über: drei kleine, weichgezeichnete Stufen */
  private renderBloom(vw: number, vh: number) {
    const r = this.renderer;
    const b = this.brightMat.uniforms;
    (b.uScale.value as THREE.Vector2).set(vw / this.fullW, vh / this.fullH);
    (b.uTx.value as THREE.Vector2).set(1 / this.fullW, 1 / this.fullH);
    b.uStep.value = Math.max(1, vw / this.bloom[0].a.width / 3);
    b.uExp.value = this.comp.uniforms.uExposure.value;
    this.fxMesh.material = this.brightMat;
    r.setRenderTarget(this.bloom[0].a);
    r.render(this.fxScene, this.quadCam);
    this.fxMesh.material = this.blurMat;
    const u = this.blurMat.uniforms;
    this.bloom.forEach((lv, i) => {
      u.tSrc.value = (i === 0 ? lv.a : this.bloom[i - 1].a).texture;
      (u.uDir.value as THREE.Vector2).set((i === 0 ? 1 : 1.6) / lv.b.width, 0);
      r.setRenderTarget(lv.b);
      r.render(this.fxScene, this.quadCam);
      u.tSrc.value = lv.b.texture;
      (u.uDir.value as THREE.Vector2).set(0, (i === 0 ? 1 : 1.6) / lv.b.height);
      r.setRenderTarget(lv.a);
      r.render(this.fxScene, this.quadCam);
    });
  }

  /** Sichtweite (Tiefe im Normalen-Puffer ist darauf normiert) */
  setFar(far: number) {
    for (const m of [this.ndMat, this.ndMatDouble, this.maskMat, this.comp]) m.uniforms.uFar.value = far;
  }

  setSize(cssW: number, cssH: number, dpr: number) {
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(cssW, cssH, false);
    this.fullW = Math.max(1, Math.round(cssW * dpr));
    this.fullH = Math.max(1, Math.round(cssH * dpr));
    this.rtColor.setSize(this.fullW, this.fullH);
    this.rtND.setSize(this.fullW, this.fullH);
    this.rtMask.setSize(this.fullW, this.fullH);
    this.rtAcc.setSize(this.fullW, this.fullH);
    this.bloom.forEach((lv, i) => {
      const k = Math.min(0.25, 480 / Math.max(this.fullW, this.fullH)) / 2 ** i;
      for (const t of [lv.a, lv.b]) t.setSize(Math.max(4, Math.round(this.fullW * k)), Math.max(4, Math.round(this.fullH * k)));
    });
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, o: FrameOpts) {
    const r = this.renderer;
    const vw = Math.max(1, Math.round(this.fullW * this.scale));
    const vh = Math.max(1, Math.round(this.fullH * this.scale));
    // Subpixel-Versatz für alle Durchgänge gleich
    const jit = o.jitter;
    if (jit) {
      camera.projectionMatrix.elements[8] += (jit[0] * 2) / vw;
      camera.projectionMatrix.elements[9] += (jit[1] * 2) / vh;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    for (const rt of [this.rtColor, this.rtND, this.rtMask]) {
      rt.viewport.set(0, 0, vw, vh);
      rt.scissor.set(0, 0, vw, vh);
      rt.scissorTest = true;
    }
    if (o.region?.only) {
      // außerhalb bleibt das letzte Bild stehen (Spiegelungen und Kontaktschatten greifen darauf zu)
      const [x, y, w, h] = o.region.rect;
      for (const rt of [this.rtColor, this.rtND]) rt.scissor.set(Math.floor(x * vw), Math.floor(y * vh), Math.ceil(w * vw) + 1, Math.ceil(h * vh) + 1);
    }
    scene.background = null;

    // 1 Normalen + Tiefe (nur feste Körper): erst einseitige, dann beidseitige Flächen – nur, wenn
    // etwas sie braucht (Fensterlicht, Verdeckung, Spiegelungen, Markierung)
    const needND = !o.steady || !!o.window || o.mark || (this.comp.uniforms.uAO.value as number) > 0 || ROOM_ENV.uSsr.value > 0;
    if (needND) {
      camera.layers.set(LAYER_SOLID);
      scene.overrideMaterial = this.ndMat;
      r.setClearColor(0x000000, 1);
      r.setRenderTarget(this.rtND);
      r.render(scene, camera);
      camera.layers.set(LAYER_DOUBLE);
      scene.overrideMaterial = this.ndMatDouble;
      r.autoClear = false;
      r.render(scene, camera);
      r.autoClear = true;
      scene.overrideMaterial = null;
    }
    if (o.window) o.window.shade(r, camera, this.rtND.texture, this.comp.uniforms.uFar.value, vw, vh, o.frame ?? 0, o.region?.only ? o.region.rect : o.winRect, o.steady);

    // 2 Farbe
    camera.layers.set(LAYER_SOLID);
    camera.layers.enable(LAYER_SOFT);
    camera.layers.enable(LAYER_DOUBLE);
    r.setClearColor(this.clear, 1);
    r.setRenderTarget(this.rtColor);
    r.render(scene, camera);

    // 3 Markierung
    if (o.mark) {
      camera.layers.set(LAYER_MARK);
      scene.overrideMaterial = this.maskMat;
      (this.maskMat.uniforms.uInv.value as THREE.Vector2).set(1 / this.fullW, 1 / this.fullH);
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(this.rtMask);
      r.render(scene, camera);
    }
    scene.overrideMaterial = null;
    camera.layers.set(LAYER_SOLID);
    camera.layers.enable(LAYER_SOFT);
    camera.layers.enable(LAYER_DOUBLE);

    // 4 Überstrahlen
    if (this.comp.uniforms.uBloom.value > 0) this.renderBloom(vw, vh);

    // 5 Komposition
    const u = this.comp.uniforms;
    (u.uUvScale.value as THREE.Vector2).set(vw / this.fullW, vh / this.fullH);
    (u.uTexel.value as THREE.Vector2).set(1 / this.fullW, 1 / this.fullH);
    (u.uCam.value as THREE.Matrix4).copy(camera.matrixWorld);
    u.uSsr.value = ROOM_ENV.uSsr.value;
    u.uDpr.value = this.dpr * this.scale;
    u.uMark.value = o.mark ? 1 : 0;
    u.uFade.value = o.fade;
    u.uFrame.value = o.frame ?? 0;
    // feste Körnung von höchstens einer 8-Bit-Stufe: Verläufe stufen nicht, nichts „rieselt“
    const grain = u.uGrain.value as number;
    if (o.steady) u.uGrain.value = Math.min(grain, 1 / 255);
    const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom;
    (u.uTanFov.value as THREE.Vector2).set(tanY * camera.aspect, tanY);
    this.comp.blendAlpha = o.blend ?? 1;
    r.autoClear = false;
    if (o.direct) {
      // in Bewegung wird nicht gemittelt: gleich auf den Bildschirm
      r.setRenderTarget(null);
      r.render(this.quadScene, this.quadCam);
    } else {
      if ((o.blend ?? 1) > 0) {
        r.setRenderTarget(this.rtAcc);
        r.render(this.quadScene, this.quadCam);
      }
      if (o.region) {
        const [x, y, w, h] = o.region.rect;
        this.rtAcc.scissorTest = true;
        this.rtAcc.scissor.set(Math.floor(x * this.fullW), Math.floor(y * this.fullH), Math.ceil(w * this.fullW) + 1, Math.ceil(h * this.fullH) + 1);
        const sub = o.region.sub ?? 1;
        this.comp.blendAlpha = 1 - Math.pow(1 - o.region.blend, 1 / sub);
        r.setRenderTarget(this.rtAcc);
        for (let i = 0; i < sub; i++) {
          u.uFrame.value = ((o.frame ?? 0) + i * 7) % 1024;
          r.render(this.quadScene, this.quadCam);
        }
        this.rtAcc.scissorTest = false;
      }
      r.setRenderTarget(null);
      r.render(this.outScene, this.quadCam);
    }
    r.autoClear = true;
    u.uGrain.value = grain;
    if (jit) {
      camera.projectionMatrix.elements[8] -= (jit[0] * 2) / vw;
      camera.projectionMatrix.elements[9] -= (jit[1] * 2) / vh;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
  }

  dispose() {
    this.rtColor.dispose();
    this.rtND.dispose();
    this.rtMask.dispose();
    this.rtAcc.dispose();
    this.outMat.dispose();
    this.brightMat.dispose();
    this.blurMat.dispose();
    this.bloom.forEach((lv) => {
      lv.a.dispose();
      lv.b.dispose();
    });
    this.ndMat.dispose();
    this.ndMatDouble.dispose();
    this.maskMat.dispose();
    this.comp.dispose();
    this.quad.geometry.dispose();
    this.renderer.dispose();
  }
}
