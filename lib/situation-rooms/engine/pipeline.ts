import * as THREE from "three";
import { LAYER_DOUBLE, LAYER_MARK, LAYER_SOFT, LAYER_SOLID } from "./kit";

/**
 * Zeichen-Pipeline („Architekturskizze“):
 *  1. Farbe   – Lambert-Licht mit Sonnenschatten in ein HDR-Ziel (4× MSAA)
 *  2. Normal/Tiefe – nur feste Körper; daraus entstehen die Tuschelinien und die Kontaktschatten
 *  3. Markierung – das überfahrene Objekt, tiefengeprüft (nur sichtbare Teile)
 *  4. Komposition – Tonwert, Umgebungsverdeckung (SSAO), Tusche aus Tiefen-/Normalensprüngen,
 *     Papierkorn, Umriss, Vignette
 *
 * Linienstärke skaliert mit der Pixeldichte: auf 4K-Displays gleich fein wie auf 1080p.
 * `scale` (0.5–1) rendert während schneller Bewegung in eine kleinere Fläche. Im Stand wird
 * in voller Auflösung nachgezeichnet und über viele leicht versetzte Bilder gemittelt
 * (progressives Supersampling direkt im Zeichenpuffer): Linien wie gestochen, Verdeckung ohne Rauschen.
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
uniform sampler2D tPaper;
uniform vec2 uUvScale;
uniform vec2 uTexel;
uniform float uLine;
uniform float uDpr;
uniform float uExposure;
uniform float uInk;
uniform vec3 uInkColor;
uniform float uFar;
uniform float uFade;
uniform vec3 uFadeColor;
uniform float uMark;
uniform vec3 uMarkColor;
uniform float uWarm;
uniform float uAO;
uniform vec2 uTanFov;
uniform float uFrame;
uniform vec3 uInkFade;
uniform float uPaper;
uniform float uVignette;
varying vec2 vUv;

vec4 nd(vec2 uv) { return texture2D(tND, min(uv, uUvScale - uTexel * 0.5)); }

float invd(float w) { return 1.0 / max(w, 1e-4); }
float hasN(vec4 p) { return step(0.25, dot(p.xyz, p.xyz)); }

vec3 toSRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

vec3 viewPos(vec2 uvN, float z) {
  return vec3((uvN * 2.0 - 1.0) * uTanFov * z, -z);
}

// Umgebungsverdeckung: wenige Proben je Bild, Muster dreht sich von Bild zu Bild –
// das Mitteln im Stand macht daraus eine ruhige, weiche Verdeckung.
float ambientOcclusion(vec2 uv, vec4 c0) {
  float z = c0.w * uFar;
  if (z > 40.0) return 1.0;
  vec3 n = normalize(c0.xyz);
  vec2 uvN = uv / uUvScale;
  vec3 P = viewPos(uvN, z);
  float rPx = clamp(0.42 / (z * uTanFov.y) * 0.5 / uTexel.y * uUvScale.y, 3.0, 90.0 * uDpr);
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFrame * 0.6180339);
  float occ = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float ang = (fi + ign) * 2.3999632;
    float rr = (fi + 0.5 + ign * 0.5) / 8.5;
    vec2 off = vec2(cos(ang), sin(ang)) * rr * rPx * uTexel;
    vec4 s = nd(uv + off);
    if (dot(s.xyz, s.xyz) < 0.25) continue;
    vec3 S = viewPos((uv + off) / uUvScale, s.w * uFar);
    vec3 v = S - P;
    float vv = dot(v, v);
    float vn = dot(v, n);
    occ += max(0.0, vn - 0.012 * z) / (vv + 0.02) * (1.0 - smoothstep(0.0, 0.7056, vv));
  }
  return clamp(1.0 - occ * (0.35 / 8.0), 0.0, 1.0);
}

void main() {
  vec2 uv = vUv * uUvScale;
  vec3 hdr = texture2D(tColor, uv).rgb;

  // Umgebungsverdeckung (nur feste Körper)
  vec4 cA = nd(uv);
  if (uAO > 0.0 && dot(cA.xyz, cA.xyz) > 0.25) hdr *= mix(1.0, ambientOcclusion(uv, cA), uAO);

  // Tonwert: weiches Abrollen, Weiß bleibt Papierweiß
  vec3 c = 1.0 - exp(-hdr * uExposure);
  c = toSRGB(c);

  // Tusche: Laplace der inversen Tiefe (Ebenen = 0) + Normalensprünge
  vec2 o = uTexel * uLine;
  vec4 c0 = nd(uv);
  vec4 a = nd(uv + vec2(o.x, 0.0));
  vec4 b = nd(uv - vec2(o.x, 0.0));
  vec4 d = nd(uv + vec2(0.0, o.y));
  vec4 e = nd(uv - vec2(0.0, o.y));
  float i0 = invd(c0.w);
  float lx = abs(invd(a.w) + invd(b.w) - 2.0 * i0) / i0;
  float ly = abs(invd(d.w) + invd(e.w) - 2.0 * i0) / i0;
  float depthEdge = smoothstep(0.012, 0.045, max(lx, ly));
  // Hintergrund (hinter Glas) hat keine Normale: dort nur Tiefensprünge zählen
  float nx = (1.0 - dot(a.xyz, b.xyz)) * hasN(a) * hasN(b);
  float ny = (1.0 - dot(d.xyz, e.xyz)) * hasN(d) * hasN(e);
  float normalEdge = smoothstep(0.18, 0.5, max(nx, ny));
  float edge = max(depthEdge, normalEdge);
  float dist = c0.w * uFar;
  edge *= mix(1.0, uInkFade.z, smoothstep(uInkFade.x, uInkFade.y, dist));
  c = mix(c, uInkColor, edge * uInk);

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

  // Papier: Korn auf ~1 CSS-Pixel, leicht warm
  float paper = texture2D(tPaper, gl_FragCoord.xy / (512.0 * uDpr)).r;
  c *= mix(1.0, paper / 0.955, uPaper);
  c = mix(c, c * vec3(1.02, 1.0, 0.965), uWarm);

  // Vignette
  vec2 q = vUv - 0.5;
  c *= mix(1.0, 0.9 + 0.1 * (1.0 - uVignette), smoothstep(0.35, 0.95, dot(q, q) * 2.2));

  c = mix(c, uFadeColor, uFade);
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
  /** ohne Mittelungspuffer zeichnen (Bewegung) */
  direct?: boolean;
  /** Bildnummer (dreht das Probenmuster der Verdeckung) */
  frame?: number;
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
  private quadScene = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  fullW = 1;
  fullH = 1;
  dpr = 1;
  scale = 1;
  clear = new THREE.Color("#f6f1ea");

  constructor(canvas: HTMLCanvasElement, paper: THREE.Texture) {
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
    this.rtColor = new THREE.WebGLRenderTarget(1, 1, { ...half, samples: 4 });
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
        tPaper: { value: paper },
        uUvScale: { value: new THREE.Vector2(1, 1) },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uLine: { value: 1 },
        uDpr: { value: 1 },
        uExposure: { value: 1.35 },
        uInk: { value: 0.86 },
        uInkColor: { value: new THREE.Color("#2a1d16") },
        uFar: { value: FAR },
        uFade: { value: 0 },
        uFadeColor: { value: new THREE.Color("#f6f1ea") },
        uMark: { value: 0 },
        uMarkColor: { value: new THREE.Color("#F26A21") },
        uWarm: { value: 0.6 },
        uAO: { value: 0.5 },
        uTanFov: { value: new THREE.Vector2(1, 1) },
        uFrame: { value: 0 },
        uInkFade: { value: new THREE.Vector3(9, 32, 0.5) },
        // Papierkorn und Vignette (0 beim Backen der Fernsicht: kommen im Raum ohnehin dazu)
        uPaper: { value: 0.85 },
        uVignette: { value: 1 },
      },
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.ConstantAlphaFactor,
      blendDst: THREE.OneMinusConstantAlphaFactor,
    });
    this.comp.blendAlpha = 1;
    // sRGB-Ausgabe macht der Shader selbst
    (this.comp.uniforms.uInkColor.value as THREE.Color).convertLinearToSRGB();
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
    scene.background = null;

    // 1 Farbe
    camera.layers.set(LAYER_SOLID);
    camera.layers.enable(LAYER_SOFT);
    camera.layers.enable(LAYER_DOUBLE);
    r.setClearColor(this.clear, 1);
    r.setRenderTarget(this.rtColor);
    r.render(scene, camera);

    // 2 Normalen + Tiefe (nur feste Körper): erst einseitige, dann beidseitige Flächen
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

    // 4 Komposition
    const u = this.comp.uniforms;
    (u.uUvScale.value as THREE.Vector2).set(vw / this.fullW, vh / this.fullH);
    (u.uTexel.value as THREE.Vector2).set(1 / this.fullW, 1 / this.fullH);
    u.uLine.value = Math.max(0.75, 0.9 * this.dpr * this.scale);
    u.uDpr.value = this.dpr * this.scale;
    u.uMark.value = o.mark ? 1 : 0;
    u.uFade.value = o.fade;
    u.uFrame.value = o.frame ?? 0;
    const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom;
    (u.uTanFov.value as THREE.Vector2).set(tanY * camera.aspect, tanY);
    this.comp.blendAlpha = o.blend ?? 1;
    r.autoClear = false;
    if (o.direct) {
      // in Bewegung wird nicht gemittelt: gleich auf den Bildschirm
      r.setRenderTarget(null);
      r.render(this.quadScene, this.quadCam);
    } else {
      r.setRenderTarget(this.rtAcc);
      r.render(this.quadScene, this.quadCam);
      r.setRenderTarget(null);
      r.render(this.outScene, this.quadCam);
    }
    r.autoClear = true;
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
    this.ndMat.dispose();
    this.ndMatDouble.dispose();
    this.maskMat.dispose();
    this.comp.dispose();
    this.quad.geometry.dispose();
    this.renderer.dispose();
  }
}
