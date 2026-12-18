import * as THREE from "three";
import { EYE, EYE_R, PAD, PENCIL_DIR, padBase, pencilTip, headData, poseData, type PartData, type PoseData, type TigerPose } from "./tiger-geo";
import { windowLit } from "./window-light";
import { quality } from "./quality";
import { dress } from "./surfaces";
import { LAYER_SOFT, trackMat } from "./kit";
import { HAND, INK, ORANGE, SANS } from "./textures";

/**
 * Lenguini, der Tiger – Tutor in jedem Situation Room, wie auf den Maskottchen-Bildern: großer runder
 * Kopf mit kräftigen Pinselstreifen und Brauen, Haarbüschel oben, weiße Schnauze und spitzer
 * Backenbart, große braune Augen mit schwarzem Lidstrich, korallrote Nase, offenes Lachen mit Zunge
 * und Eckzähnen, Ohren mit dunklem Rand. Schwarzes „LENGUINI INTERNATIONAL“-Shirt mit orangem
 * Rundhals- und Ärmelbündchen (Druck: Globus, vier Flaggen, „LINGUA VINCIT“), gestreifte Arme.
 *
 * Die Netze rechnet ein Web Worker aus weich verschmolzenen Grundformen (tiger-geo.ts, sdf.ts);
 * ohne Worker geschieht es auf dem Hauptfaden. Fell, Streifen und Trikot kommen aus Feldern je
 * Ecke, die der Shader mit Kantenglättung auswertet – gestochen scharf ohne Texturen. Kopf, rechter
 * Arm und Schwanz sind eigene Teile: Lenguini schaut einen an, blinzelt, winkt und nickt.
 */

export type { TigerPose };
export type TutorProp = "clipboard" | "book" | "sketchpad" | "spoon" | null;

/**
 * Aussehen einer Figur: Fell (Grund, Weiß, Streifen), Augen, Oberteil (Farbe, zweite Farbe für das
 * Muster, Bündchen), Muster (0 einfarbig, 1 gestreift, 2 kariert), Brustdruck an/aus. Ohne Angabe
 * sieht der Tiger aus wie Lenguini.
 */
export interface TigerLook {
  fur: string;
  white: string;
  black: string;
  eyes: string;
  shirt: string;
  shirt2: string;
  trim: string;
  pattern: 0 | 1 | 2;
  print: boolean;
}

const COLORS = {
  fur: "#F28A22",
  white: "#FBF0DC",
  black: "#1A1310",
  shirt: "#221E1D",
  trim: "#F27A1C",
  nose: "#E05E4C",
  mouth: "#7A1E1B",
  tongue: "#EF7C79",
};

/** Lenguini selbst */
export const LENGUINI_LOOK: TigerLook = { fur: COLORS.fur, white: COLORS.white, black: COLORS.black, eyes: "#7a4220", shirt: COLORS.shirt, shirt2: COLORS.shirt, trim: COLORS.trim, pattern: 0, print: true };

/** Farbwerte einer Figur – alle Fellmaterialien des Tigers teilen sie (Umfärben ohne neuen Shader) */
type LookUniforms = Record<"uFur" | "uWhite" | "uBlack" | "uShirt" | "uShirt2" | "uTrim", { value: THREE.Color }> & Record<"uPattern" | "uPrintOn", { value: number }>;

function lookUniforms(l: TigerLook): LookUniforms {
  const c = (hex: string) => ({ value: new THREE.Color(hex) });
  return { uFur: c(l.fur), uWhite: c(l.white), uBlack: c(l.black), uShirt: c(l.shirt), uShirt2: c(l.shirt2), uTrim: c(l.trim), uPattern: { value: l.pattern }, uPrintOn: { value: l.print ? 1 : 0 } };
}

const sub = (a: [number, number, number], b: [number, number, number]): [number, number, number] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------------------
// Netze: Worker mit Rückfall auf den Hauptfaden, Zwischenspeicher je Haltung
// ---------------------------------------------------------------------------

interface Job {
  key: string;
  pose?: TigerPose;
  seat?: number;
  q?: number;
}
let worker: Worker | null | undefined;
const waiting = new Map<string, { job: Job; resolve: (d: PartData | PoseData) => void; reject: (e: unknown) => void }>();

function inline(job: Job): PartData | PoseData {
  return job.pose ? poseData(job.pose, job.seat, job.q) : headData(job.q);
}

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL("./tiger.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ key: string; data?: PartData | PoseData; error?: string }>) => {
      const w = waiting.get(e.data.key);
      if (!w) return;
      waiting.delete(e.data.key);
      if (e.data.data) w.resolve(e.data.data);
      else w.reject(new Error(e.data.error ?? "tiger worker"));
    };
    worker.onerror = () => {
      // Worker nicht verfügbar: offene Aufträge selbst rechnen
      worker?.terminate();
      worker = null;
      waiting.forEach((w) => {
        try {
          w.resolve(inline(w.job));
        } catch (err) {
          w.reject(err);
        }
      });
      waiting.clear();
    };
  } catch {
    worker = null;
  }
  return worker;
}

function request(job: Job): Promise<PartData | PoseData> {
  const w = getWorker();
  if (!w) return new Promise((resolve) => setTimeout(() => resolve(inline(job)), 0));
  return new Promise((resolve, reject) => {
    waiting.set(job.key, { job, resolve, reject });
    w.postMessage(job);
  });
}

function toGeometry(d: PartData) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(d.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(d.normals, 3));
  g.setAttribute("aF0", new THREE.BufferAttribute(d.f0, 4));
  g.setAttribute("aF1", new THREE.BufferAttribute(d.f1, 3));
  g.setIndex(new THREE.BufferAttribute(d.indices, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

interface TigerGeo {
  head: THREE.BufferGeometry;
  body: THREE.BufferGeometry;
  upperR: THREE.BufferGeometry;
  lowerR: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  meta: PoseData["meta"];
}

let headGeo: Promise<THREE.BufferGeometry> | null = null;
const poseGeo = new Map<string, Promise<TigerGeo>>();

/** Netze einer Haltung und Sitzhöhe (einmal gerechnet, danach aus dem Zwischenspeicher). */
export function tigerGeometry(pose: TigerPose, seat = 0.47): Promise<TigerGeo> {
  const key = `${pose}@${pose === "stand" ? 0 : seat.toFixed(2)}`;
  let p = poseGeo.get(key);
  if (!p) {
    if (!headGeo) {
      headGeo = request({ key: "head", q: quality().mesh }).then((d) => toGeometry(d as PartData));
      headGeo.catch(() => (headGeo = null));
    }
    const head = headGeo;
    p = request({ key, pose, seat, q: quality().mesh }).then(async (d) => {
      const pd = d as PoseData;
      return { head: await head, body: toGeometry(pd.body), upperR: toGeometry(pd.upperR), lowerR: toGeometry(pd.lowerR), tail: toGeometry(pd.tail), meta: pd.meta };
    });
    p.catch(() => poseGeo.delete(key));
    poseGeo.set(key, p);
  }
  return p;
}

/** Vorrechnen (z. B. im Leerlauf auf der Startseite, bevor jemand einen Raum betritt). */
export function prewarmTiger(specs: { pose: TigerPose; seat?: number }[]) {
  specs.forEach((sp) => void tigerGeometry(sp.pose, sp.seat).catch(() => undefined));
}

// ---------------------------------------------------------------------------
// Material
// ---------------------------------------------------------------------------

/** Felllänge in m und Zahl der Schalen je Gerätestufe (Handys: glatt) */
const FUR_LEN = 0.0105;
/** gerade gezeichnete Schalen (in Bewegung weniger) */
const SHELLS = { value: 1 };
const furShells = () => ({ phone: 0, mid: 9, high: 16 })[quality().tier];

/**
 * Fell, Shirt, Nase, Mund – gezeichnet aus den Feldern im Netz (F0, F1). `shell`: die Schalen des
 * Fells; jede Schale liegt etwas weiter außen und lässt nur die Haarquerschnitte stehen.
 */
function furMaterial(U: LookUniforms, print?: { tex: THREE.Texture; rect: [number, number, number, number] }, shell = false) {
  const m: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.82 });
  const shells = furShells();
  const c = (hex: string) => ({ value: new THREE.Color(hex) });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.uniforms.uNose = c(COLORS.nose);
    sh.uniforms.uMouth = c(COLORS.mouth);
    sh.uniforms.uTongue = c(COLORS.tongue);
    sh.uniforms.uShells = SHELLS;
    sh.uniforms.uPrint = { value: print?.tex ?? null };
    sh.uniforms.uPrintR = { value: new THREE.Vector4(...(print?.rect ?? [0, 0, 1, 1])) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aF0;\nattribute vec3 aF1;\nvarying vec4 vF0;\nvarying vec3 vF1;\nvarying vec3 vLocal;\nvarying vec3 vObjN;\nvarying vec2 vFurH;\nuniform float uShells;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vF0 = aF0;
vF1 = aF1;
vLocal = position;
vObjN = normal;
// kein Fell auf Shirt, Nase, Mund und Zunge
float furK = smoothstep(0.0, 0.012, -aF0.z) * smoothstep(0.0, 0.007, -aF1.x) * smoothstep(0.0, 0.009, -aF1.y) * smoothstep(0.0, 0.009, -aF1.z);
vFurH = vec2(0.0, furK);
${
  shell
    ? `float furH = (float(gl_InstanceID) + 1.0) / uShells;
vFurH.x = furH;
vec3 furD = normalize(normal + vec3(0.0, -0.55, -0.12) * furH);
transformed += furD * furH * furK * ${FUR_LEN.toFixed(4)};`
    : ""
}`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec4 vF0;
varying vec3 vF1;
varying vec3 vLocal;
varying vec3 vObjN;
varying vec2 vFurH;
uniform vec3 uFur, uWhite, uBlack, uShirt, uShirt2, uTrim, uNose, uMouth, uTongue;
uniform float uPattern, uPrintOn;
uniform vec4 uPrintR;
${print ? "uniform sampler2D uPrint;" : ""}
float aaStep(float e, float v) { float w = max(fwidth(v), 1e-5) * 0.75; return smoothstep(e - w, e + w, v); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`,
      )
      .replace(
        "vec4 diffuseColor = vec4( diffuse, opacity );",
        `vec3 baseC = uFur;
baseC = mix(baseC, uWhite, aaStep(0.0, vF0.y));
// Shirt: leicht meliert (getragener Baumwollstoff), Bündchen an Kragen und Ärmeln. Muster:
// Ringel quer (4,5 cm) oder Vichy-Karo (7 cm) – Dreieckswellen mit Kantenglättung
vec3 shirtC = uShirt;
if (uPattern > 0.5) {
  float by = aaStep(0.25, abs(fract(vLocal.y * (uPattern < 1.5 ? 22.0 : 14.0)) - 0.5));
  if (uPattern < 1.5) shirtC = mix(uShirt2, uShirt, by);
  else {
    float ux = aaStep(0.25, abs(fract(vLocal.x * 14.0) - 0.5));
    float uz = aaStep(0.25, abs(fract(vLocal.z * 14.0) - 0.5));
    float bx = mix(ux, uz, smoothstep(0.35, 0.75, abs(vObjN.x)));
    shirtC = mix(uShirt, uShirt2, (bx + by) * 0.5);
  }
}
vec3 cloth = shirtC * (0.9 + 0.22 * hash3(floor(vLocal * 220.0)));
if (vF0.w > 0.5) cloth = mix(uTrim, cloth, aaStep(0.017, vF0.z));
${
  print
    ? `{
  // außerhalb jeder Verzweigung abtasten: in einer Verzweigung sind die Ableitungen für die
  // Mip-Stufe undefiniert – der Rand des Drucks flimmerte von Bild zu Bild
  vec2 puv = (vLocal.xy - uPrintR.xy) / (2.0 * uPrintR.zw) + 0.5;
  vec4 pc = texture(uPrint, puv);
  float inPrint = step(-1.5, -vF1.z) * step(0.02, vF0.z) * step(0.2, vObjN.z) * step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
  cloth = mix(cloth, pc.rgb, pc.a * inPrint * uPrintOn);
}`
    : ""
}
baseC = mix(baseC, cloth, aaStep(0.0, vF0.z));
baseC = mix(baseC, uNose, aaStep(0.0, vF1.x));
baseC = mix(baseC, uMouth, aaStep(0.0, vF1.y));
baseC = mix(baseC, uTongue, aaStep(0.0, vF1.z));
${shells ? "// Haare folgen dem Muster nicht ganz genau: Kante der Streifen leicht ausgefranst\nfloat fray = (hash3(floor(vLocal * 430.0)) - 0.5) * 0.004 * vFurH.y;\nbaseC = mix(baseC, uBlack, smoothstep(-0.0012, 0.0012, vF0.x + fray));" : "baseC = mix(baseC, uBlack, aaStep(0.0, vF0.x));"}
${
  shell
    ? `if (vFurH.y < 0.04) discard;
{
  vec3 fp = vLocal * 430.0;
  vec3 id = floor(fp);
  vec3 fc = fract(fp) - 0.5 - (vec3(hash3(id), hash3(id + 7.1), hash3(id + 3.7)) - 0.5) * 0.45;
  float tall = 0.35 + 0.65 * hash3(id + 1.3);
  float rad = mix(0.62, 0.1, vFurH.x / tall);
  if (vFurH.x > tall || dot(fc, fc) > rad * rad) discard;
  // einzelne Haare heller und dunkler, an der Wurzel im Schatten
  baseC *= mix(0.74, 1.3, vFurH.x) * (0.88 + 0.24 * hash3(id + 5.9));
}`
    : shells
      ? "baseC *= mix(1.0, 0.72, vFurH.y);"
      : ""
}
vec4 diffuseColor = vec4( baseC, opacity );`,
      )
      // Gegenlicht: das helle Plüschfell streut Licht nach vorn
      .replace("#include <opaque_fragment>", "outgoingLight = outgoingLight * 1.16 + diffuseColor.rgb * 0.035;\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => `lenguini-tiger${print ? "-print" : ""}${shell ? "-shell" : ""}${shells}`;
  return windowLit(m);
}

/**
 * Brustdruck wie auf dem Maskottchen-Shirt: „LENGUINI“ im Bogen, „INTERNATIONAL“, Globus zwischen
 * vier Flaggen (DE, UK, FR, ES), „LINGUA VINCIT“, „EST. 2026“ – leicht verwaschen.
 */
function printTexture() {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const ORANGE_P = "#F27A1C";
  const CREAM = "#EFE2C8";
  const SLAB = "'Rockwell', 'Roboto Slab', 'Clarendon', 'Georgia', serif";
  const arcText = (text: string, cx: number, cy: number, r: number, font: string, color: string, spread: number) => {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const chars = [...text];
    const widths = chars.map((ch) => g.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) * spread;
    let a = -Math.PI / 2 - total / r / 2;
    chars.forEach((ch, i) => {
      const w = widths[i] * spread;
      a += w / r / 2;
      g.save();
      g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.rotate(a + Math.PI / 2);
      g.fillText(ch, 0, 0);
      g.restore();
      a += w / r / 2;
    });
  };
  arcText("LENGUINI", S / 2, 640, 520, `900 150px ${SLAB}`, ORANGE_P, 1.06);
  arcText("INTERNATIONAL", S / 2, 640, 410, `700 70px ${SLAB}`, CREAM, 1.08);
  // Globus
  const gx = S / 2;
  const gy = 520;
  const gr = 150;
  g.fillStyle = "#1c1918";
  g.beginPath();
  g.arc(gx, gy, gr, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = CREAM;
  g.lineWidth = 9;
  g.beginPath();
  g.arc(gx, gy, gr, 0, Math.PI * 2);
  g.stroke();
  g.save();
  g.beginPath();
  g.arc(gx, gy, gr - 4, 0, Math.PI * 2);
  g.clip();
  g.lineWidth = 3;
  for (let k = -2; k <= 2; k++) {
    g.beginPath();
    g.ellipse(gx, gy, Math.abs(k) * 0.32 * gr + 2, gr, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(gx - gr, gy + k * gr * 0.36);
    g.lineTo(gx + gr, gy + k * gr * 0.36);
    g.stroke();
  }
  // Kontinente (grob: Amerika, Europa/Afrika)
  g.fillStyle = CREAM;
  const blob = (pts: [number, number][]) => {
    g.beginPath();
    pts.forEach(([px, py], i) => (i ? g.lineTo(gx + px * gr, gy + py * gr) : g.moveTo(gx + px * gr, gy + py * gr)));
    g.closePath();
    g.fill();
  };
  blob([[-0.72, -0.62], [-0.38, -0.7], [-0.3, -0.42], [-0.46, -0.18], [-0.4, 0.02], [-0.3, 0.24], [-0.36, 0.62], [-0.48, 0.5], [-0.56, 0.18], [-0.66, -0.06], [-0.82, -0.3]]);
  blob([[0.1, -0.66], [0.34, -0.7], [0.48, -0.5], [0.36, -0.34], [0.5, -0.14], [0.56, 0.18], [0.4, 0.5], [0.28, 0.6], [0.22, 0.3], [0.1, 0.06], [0.04, -0.2], [0.16, -0.36]]);
  g.restore();
  // Flaggen
  const flag = (x: number, y: number, draw: (w: number, h: number) => void) => {
    const w = 150;
    const h = 96;
    g.save();
    g.translate(x - w / 2, y - h / 2);
    draw(w, h);
    g.strokeStyle = CREAM;
    g.lineWidth = 5;
    g.strokeRect(0, 0, w, h);
    g.restore();
  };
  flag(220, 450, (w, h) => {
    ["#1a1a1a", "#d22b2b", "#f2c21b"].forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(0, (i * h) / 3, w, h / 3 + 1);
    });
  });
  flag(220, 600, (w, h) => {
    ["#2546a8", "#f4f1ea", "#d22b2b"].forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect((i * w) / 3, 0, w / 3 + 1, h);
    });
  });
  flag(S - 220, 450, (w, h) => {
    g.fillStyle = "#24408e";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f4f1ea";
    g.lineWidth = 20;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, h);
    g.moveTo(w, 0);
    g.lineTo(0, h);
    g.stroke();
    g.strokeStyle = "#d22b2b";
    g.lineWidth = 7;
    g.stroke();
    g.fillStyle = "#f4f1ea";
    g.fillRect(w / 2 - 16, 0, 32, h);
    g.fillRect(0, h / 2 - 16, w, 32);
    g.fillStyle = "#d22b2b";
    g.fillRect(w / 2 - 9, 0, 18, h);
    g.fillRect(0, h / 2 - 9, w, 18);
  });
  flag(S - 220, 600, (w, h) => {
    g.fillStyle = "#c8262b";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#f2c21b";
    g.fillRect(0, h / 4, w, h / 2);
    g.fillStyle = "#a8301e";
    g.fillRect(w * 0.24, h * 0.36, 18, 28);
  });
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `900 92px ${SLAB}`;
  g.fillStyle = ORANGE_P;
  g.fillText("LINGUA VINCIT", S / 2, 800);
  g.font = `700 50px ${SLAB}`;
  g.fillStyle = CREAM;
  g.fillText("EST. 2026", S / 2, 880);
  g.fillRect(S / 2 - 260, 862, 110, 5);
  g.fillRect(S / 2 + 150, 862, 110, 5);
  // verwaschen: feine Fehlstellen im Druck
  g.globalCompositeOperation = "destination-out";
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.5})`;
    const r = 1 + rnd() * 3.5;
    g.beginPath();
    g.arc(rnd() * S, rnd() * S, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalCompositeOperation = "source-over";
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function eyeTexture(iris = "#7a4220", into?: HTMLCanvasElement) {
  const c = into ?? document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const tone = (k: number) => {
    const col = new THREE.Color(iris);
    if (k > 1) col.lerp(new THREE.Color("#ffffff"), Math.min(0.6, k - 1));
    else col.multiplyScalar(k);
    return `#${col.getHexString()}`;
  };
  g.fillStyle = "#FCF9F2";
  g.fillRect(0, 0, 512, 512);
  // große warmbraune Iris mit dunklem Rand, leicht nach oben: freundlich und wach
  const cx = 256;
  const cy = 244;
  const ir = g.createRadialGradient(cx - 10, cy - 30, 16, cx, cy, 150);
  ir.addColorStop(0, tone(1.28));
  ir.addColorStop(0.55, tone(1));
  ir.addColorStop(0.88, tone(0.6));
  ir.addColorStop(1, tone(0.3));
  g.fillStyle = ir;
  g.beginPath();
  g.arc(cx, cy, 146, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#0b0706";
  g.beginPath();
  g.arc(cx, cy + 4, 84, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.ellipse(cx - 52, cy - 56, 40, 34, -0.45, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(cx + 48, cy + 50, 15, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Augapfel mit planarer Projektion von vorn (Textur zeigt die Vorderansicht). */
function eyeGeometry() {
  const g = new THREE.SphereGeometry(EYE_R, 40, 28);
  const pos = g.attributes.position;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / (2 * EYE_R), 0.5 + pos.getY(i) / (2 * EYE_R));
  return g;
}

function clipboardTexture(t: (de: string, en: string) => string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 700;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fdfbf7";
  g.fillRect(0, 0, 512, 700);
  g.fillStyle = ORANGE;
  g.fillRect(40, 70, 70, 8);
  g.font = `700 40px ${SANS}`;
  g.fillStyle = INK;
  g.fillText(t("Feedback", "Feedback"), 40, 130);
  for (let i = 0; i < 4; i++) {
    const y = 210 + i * 110;
    g.strokeStyle = "rgba(28,18,12,0.5)";
    g.lineWidth = 4;
    g.strokeRect(40, y - 34, 40, 40);
    g.strokeStyle = ORANGE;
    g.lineWidth = 9;
    g.lineCap = "round";
    if (i < 3) {
      g.beginPath();
      g.moveTo(46, y - 14);
      g.lineTo(60, y);
      g.lineTo(90, y - 44);
      g.stroke();
    }
    g.fillStyle = "rgba(28,18,12,0.55)";
    g.fillRect(110, y - 22, 300 - i * 30, 7);
  }
  g.font = `500 44px ${HAND}`;
  g.fillStyle = ORANGE;
  g.fillText(t("Weiter so!", "Keep going!"), 150, 650);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// Figur mit Bewegung
// ---------------------------------------------------------------------------

export type TigerGesture = "wave" | "nod" | "cheer";

export class Tiger {
  readonly root = new THREE.Group();
  readonly head = new THREE.Group();
  private eyes: THREE.Object3D[] = [];
  private lids: THREE.Mesh[] = [];
  private armU = new THREE.Group();
  private armF = new THREE.Group();
  private tail = new THREE.Group();
  private mats: THREE.Material[] = [];
  private coats: THREE.InstancedBufferGeometry[] = [];
  private texs: THREE.Texture[] = [];
  private restHeadPitch = 0;
  private yaw = 0;
  private pitch = 0;
  private nextBlink = 0;
  private blinkT0 = -1;
  private gesture: { kind: TigerGesture; t0: number } | null = null;
  private tailPhase = Math.random() * 10;
  private nextFlick = 0;
  private flickT0 = -1;
  private pose: TigerPose;
  /** Mittelpunkt des Kopfs in Weltkoordinaten (für Sprechblase und Blickziel) */
  readonly headWorld = new THREE.Vector3();
  /** Halsansatz (lokal): hier sitzen Schal, Halstuch und Fliege */
  readonly neckAt = new THREE.Vector3();
  /** Requisiten der Haltung (Klemmbrett, Buch …) – Berufskleidung blendet sie aus */
  readonly props: THREE.Object3D[] = [];
  private U: LookUniforms;
  private look: TigerLook;
  private lidMat: THREE.MeshLambertMaterial | null = null;
  private eyeCanvas: HTMLCanvasElement | null = null;
  private eyeTex: THREE.Texture | null = null;

  private constructor(pose: TigerPose, look: TigerLook) {
    this.pose = pose;
    this.look = { ...look };
    this.U = lookUniforms(look);
  }

  /**
   * `prop` ersetzt die Requisite der Haltung (z. B. Kochlöffel statt Klemmbrett in der Küche);
   * `look` färbt Fell, Augen und Oberteil um (Darsteller im Filmset).
   */
  static async create(pose: TigerPose, t: (de: string, en: string) => string, seat?: number, prop?: TutorProp, look: TigerLook = LENGUINI_LOOK): Promise<Tiger> {
    const geo = await tigerGeometry(pose, seat);
    const tg = new Tiger(pose, look);
    tg.build(geo, t, prop);
    return tg;
  }

  /** Unterarm rechts (Ursprung am Ellbogen): was hier hängt, schwingt beim Winken mit */
  get forearm(): THREE.Object3D {
    return this.armF;
  }

  /** Neu einkleiden: Fell, Augen, Oberteil (sofort, ohne neue Netze oder Shader). */
  setLook(l: TigerLook) {
    const U = this.U;
    U.uFur.value.set(l.fur);
    U.uWhite.value.set(l.white);
    U.uBlack.value.set(l.black);
    U.uShirt.value.set(l.shirt);
    U.uShirt2.value.set(l.shirt2);
    U.uTrim.value.set(l.trim);
    U.uPattern.value = l.pattern;
    U.uPrintOn.value = l.print ? 1 : 0;
    this.lidMat?.color.set(l.fur);
    if (l.eyes !== this.look.eyes && this.eyeCanvas && this.eyeTex) {
      eyeTexture(l.eyes, this.eyeCanvas);
      this.eyeTex.needsUpdate = true;
    }
    this.look = { ...l };
  }

  private build(geo: TigerGeo, t: (de: string, en: string) => string, propOverride?: TutorProp) {
    const fur = furMaterial(this.U);
    const printTex = printTexture();
    const furPrint = furMaterial(this.U, { tex: printTex, rect: geo.meta.print });
    this.mats.push(furPrint);
    this.texs.push(printTex);
    const lidMat = windowLit(new THREE.MeshLambertMaterial({ color: this.look.fur }));
    this.lidMat = lidMat;
    const eyeTex = eyeTexture(this.look.eyes);
    this.eyeCanvas = eyeTex.image as HTMLCanvasElement;
    this.eyeTex = eyeTex;
    const eyeMat = trackMat(dress(new THREE.MeshStandardMaterial({ map: eyeTex, emissive: new THREE.Color("#ffffff"), emissiveMap: eyeTex, emissiveIntensity: 0.1 }), "ceramic"));
    eyeMat.roughness = 0.07;
    const dark = windowLit(new THREE.MeshLambertMaterial({ color: "#2a1f1a" }));
    this.mats.push(fur, lidMat, eyeMat, dark);
    this.texs.push(eyeTex);
    const sk = geo.meta;
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) => {
      const me = new THREE.Mesh(g, m);
      me.castShadow = true;
      me.receiveShadow = true;
      me.userData.shared = true;
      parent.add(me);
      return me;
    };

    // Fellschalen: dasselbe Netz, mehrfach nach außen versetzt gezeichnet
    const shellMat = furShells() ? furMaterial(this.U, undefined, true) : null;
    if (shellMat) this.mats.push(shellMat);
    const coat = (g: THREE.BufferGeometry, parent: THREE.Object3D) => {
      if (!shellMat) return;
      const ig = new THREE.InstancedBufferGeometry();
      ig.index = g.index;
      for (const k of Object.keys(g.attributes)) ig.setAttribute(k, g.attributes[k]);
      ig.instanceCount = furShells();
      this.coats.push(ig);
      ig.boundingSphere = g.boundingSphere;
      ig.boundingBox = g.boundingBox;
      const me = new THREE.Mesh(ig, shellMat);
      me.layers.set(LAYER_SOFT);
      me.castShadow = false;
      me.receiveShadow = true;
      me.userData.noPick = true;
      me.userData.shared = true;
      me.raycast = () => undefined;
      parent.add(me);
    };

    mesh(geo.body, furPrint, this.root);
    coat(geo.body, this.root);
    this.head.position.set(...sk.headPivot);
    this.neckAt.set(sk.headPivot[0], sk.headPivot[1] - 0.04, sk.headPivot[2] - 0.005);
    // großer Kopf wie beim Maskottchen
    this.head.scale.setScalar(1.08);
    this.root.add(this.head);
    mesh(geo.head, fur, this.head);
    coat(geo.head, this.head);
    // Augen mit Lidern
    const eyeGeo = eyeGeometry();
    const lidGeo = new THREE.SphereGeometry(EYE_R * 1.07, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    for (const s of [1, -1]) {
      const eg = new THREE.Group();
      eg.position.set(s * EYE[0], EYE[1], EYE[2]);
      eg.rotation.y = s * 0.12;
      eg.scale.set(1, 1.12, 0.84);
      this.head.add(eg);
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.castShadow = false;
      eye.receiveShadow = false;
      eg.add(eye);
      this.eyes.push(eye);
      const lid = new THREE.Mesh(lidGeo, lidMat);
      lid.rotation.x = -1.05;
      lid.castShadow = false;
      eg.add(lid);
      this.lids.push(lid);
    }
    // Schnurrhaare
    for (const s of [1, -1]) {
      for (const [a, b, c] of [
        [[0.078, 0.1, 0.19], [0.18, 0.108, 0.178], [0.3, 0.13, 0.13]],
        [[0.08, 0.089, 0.188], [0.186, 0.083, 0.17], [0.31, 0.072, 0.122]],
        [[0.078, 0.079, 0.185], [0.172, 0.058, 0.165], [0.285, 0.03, 0.126]],
      ] as [number, number, number][][]) {
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(s * a[0], a[1], a[2]), new THREE.Vector3(s * b[0], b[1], b[2]), new THREE.Vector3(s * c[0], c[1], c[2])]);
        const w = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0017, 5), dark);
        w.castShadow = false;
        this.head.add(w);
      }
    }
    this.restHeadPitch = this.pose === "sitBook" ? 0.28 : this.pose === "sitDraw" ? 0.62 : this.pose === "walkPad" || this.pose === "sitDown" ? 0.42 : 0.04;
    this.head.rotation.x = this.restHeadPitch;

    // Rechter Arm: Schulter → Ellbogen
    this.armU.position.set(...sk.shoulderR);
    this.root.add(this.armU);
    mesh(geo.upperR, fur, this.armU);
    coat(geo.upperR, this.armU);
    this.armF.position.set(...sub(sk.elbowR, sk.shoulderR));
    this.armU.add(this.armF);
    mesh(geo.lowerR, fur, this.armF);
    coat(geo.lowerR, this.armF);
    // Schwanz
    this.tail.position.set(...sk.tailBase);
    this.root.add(this.tail);
    mesh(geo.tail, fur, this.tail);
    coat(geo.tail, this.tail);

    // Requisiten
    const prop = propOverride === undefined ? sk.prop : propOverride;
    if (prop === "spoon") {
      // Holzkochlöffel in der linken Hand, schräg vor der Brust
      const wood = windowLit(new THREE.MeshLambertMaterial({ color: "#c08a55" }));
      this.mats.push(wood);
      const spoon = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.36, 10), wood);
      handle.position.y = 0.18;
      spoon.add(handle);
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 10), wood);
      bowl.scale.set(1, 1.45, 0.42);
      bowl.position.y = 0.39;
      spoon.add(bowl);
      spoon.position.set(0.07, 0.6, 0.29);
      spoon.rotation.set(0.2, 0, 0.5);
      spoon.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = true;
      });
      this.root.add(spoon);
      this.props.push(spoon);
    } else if (prop === "clipboard") {
      const board = new THREE.Group();
      const wood = windowLit(new THREE.MeshLambertMaterial({ color: "#b98a5e" }));
      const metal = windowLit(new THREE.MeshLambertMaterial({ color: "#8f8a85" }));
      const paperTex = clipboardTexture(t);
      const paper = windowLit(new THREE.MeshLambertMaterial({ map: paperTex }));
      this.mats.push(wood, metal, paper);
      this.texs.push(paperTex);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.31, 0.01), wood);
      board.add(b);
      const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.27), paper);
      pp.position.set(0, -0.012, 0.0055);
      board.add(pp);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.018), metal);
      clip.position.set(0, 0.14, 0.008);
      board.add(clip);
      board.position.set(0.035, 0.635, 0.255);
      board.rotation.set(-0.38, 0.05, 0.1);
      board.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = true;
      });
      this.root.add(board);
      this.props.push(board);
    } else if (prop === "sketchpad") {
      // Zeichenblock mit Spiralbindung in der linken Pfote, der Bleistift in der rechten zeichnet auf
      // dem obersten Blatt (Bild des Blatts: Mesh „sketchpage“, die Seite setzt es selbst)
      const pad = new THREE.Group();
      const board = windowLit(new THREE.MeshLambertMaterial({ color: "#a8916f" }));
      const paper = windowLit(new THREE.MeshLambertMaterial({ color: "#f4efe4" }));
      const sheet = windowLit(new THREE.MeshLambertMaterial({ color: "#fdfbf6" }));
      const wire = windowLit(new THREE.MeshLambertMaterial({ color: "#2f2a27" }));
      const wood = windowLit(new THREE.MeshLambertMaterial({ color: "#F26A21" }));
      const cut = windowLit(new THREE.MeshLambertMaterial({ color: "#e7c9a1" }));
      const lead = windowLit(new THREE.MeshLambertMaterial({ color: "#2b2522" }));
      this.mats.push(board, paper, sheet, wire, wood, cut, lead);
      const W = PAD.w;
      const D = PAD.d;
      pad.add(new THREE.Mesh(new THREE.BoxGeometry(W, 0.006, D), board));
      const stack = new THREE.Mesh(new THREE.BoxGeometry(W - 0.008, 0.012, D - 0.016), paper);
      stack.position.set(0, 0.009, 0.004);
      pad.add(stack);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.012, D - 0.022), sheet);
      top.name = "sketchpage";
      top.position.set(0, 0.0152, 0.005);
      top.rotation.x = -Math.PI / 2;
      pad.add(top);
      // Spirale an der oberen Kante (zu ihm hin)
      for (let k = 0; k < 17; k++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0017, 6, 14), wire);
        ring.position.set(-W / 2 + 0.02 + k * ((W - 0.04) / 16), 0.008, -D / 2 + 0.002);
        ring.rotation.y = Math.PI / 2;
        pad.add(ring);
      }
      const base = padBase(this.pose, sk.seat);
      pad.position.set(PAD.c[0] + base[0], PAD.c[1] + base[1], PAD.c[2] + base[2]);
      pad.rotation.x = PAD.tilt;
      this.root.add(pad);
      // Bleistift: Spitze auf dem Blatt, Ende in der Pfote – folgt der Strichbewegung
      // im Gehen ruht der Bleistift, beim Zeichnen folgt er der Strichbewegung, beim Wurf liegt er weg
      const drawing = this.pose === "sitDraw" && sk.seat < 1.5;
      const tipAt = pencilTip(drawing ? sk.seat : 0, base);
      const pg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.165, 6), wood);
      body.position.y = 0.0975;
      pg.add(body);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.0068, 0.02, 6), cut);
      cone.rotation.x = Math.PI;
      cone.position.y = 0.005;
      pg.add(cone);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0026, 0.007, 8), lead);
      tip.rotation.x = Math.PI;
      tip.position.y = -0.008;
      pg.add(tip);
      const dir = new THREE.Vector3(...PENCIL_DIR);
      pg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      pg.position.set(...tipAt).addScaledVector(dir, 0.0115);
      pg.name = "pencil";
      pg.visible = this.pose !== "sitDraw" || sk.seat < 1.5;
      this.root.add(pg);
      this.props.push(pad);
      for (const g of [pad, pg])
        g.traverse((m) => {
          m.castShadow = true;
          m.receiveShadow = true;
        });
    } else if (prop === "book") {
      const book = new THREE.Group();
      const cover = windowLit(new THREE.MeshLambertMaterial({ color: "#7a2e1c" }));
      const pages = windowLit(new THREE.MeshLambertMaterial({ color: "#f6efe2" }));
      this.mats.push(cover, pages);
      for (const s of [1, -1]) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.006, 0.22), cover);
        c.position.set(s * 0.08, 0, 0);
        c.rotation.z = -s * 0.12;
        book.add(c);
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.022, 0.205), pages);
        p.position.set(s * 0.077, 0.013, 0);
        p.rotation.z = -s * 0.12;
        book.add(p);
      }
      book.position.set(0, sk.seat + 0.345, 0.27);
      book.rotation.x = -0.75;
      book.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = true;
      });
      this.root.add(book);
      this.props.push(book);
    }
    this.root.updateMatrixWorld(true);
  }

  /** Dichte der Fellschalen: 1 im Stand, weniger in Bewegung */
  setFur(k: number) {
    const n = Math.max(3, Math.round(furShells() * k));
    SHELLS.value = n;
    for (const c of this.coats) c.instanceCount = n;
  }

  /** Augen sofort offen (für Aufnahmen: kein halbes Blinzeln im Bild). */
  openEyes() {
    this.blinkT0 = -1;
    this.nextBlink = performance.now() + 2500;
    for (const l of this.lids) l.rotation.x = -1.05;
  }

  /** Gesten: Winken (Begrüßung), Nicken, Jubeln (Aufgabe bestanden). */
  play(kind: TigerGesture, now = performance.now()) {
    if (this.pose === "sitBook" && kind !== "nod") kind = "nod";
    this.gesture = { kind, t0: now };
  }

  /**
   * Bewegung je Bild. `cam` in Weltkoordinaten; `near` = Kamera nah genug für Blickkontakt.
   * Liefert true, solange sich etwas bewegt (dann muss neu gezeichnet werden).
   */
  update(dt: number, now: number, cam: THREE.Vector3, visible: boolean): boolean {
    let active = false;
    this.root.updateMatrixWorld();
    this.head.getWorldPosition(this.headWorld);
    this.headWorld.y += 0.18;
    // Blickkontakt
    const local = this.root.worldToLocal(cam.clone()).sub(this.head.position);
    const dist = local.length();
    const yawTo = Math.atan2(local.x, local.z);
    const facing = Math.abs(yawTo) < 1.9 && dist < 9;
    const yawT = facing ? clamp(yawTo, -0.75, 0.75) : 0;
    const pitchT = facing ? clamp(-Math.atan2(local.y - 0.18, Math.hypot(local.x, local.z)), -0.32, 0.3) : 0;
    const ny = this.yaw + (yawT - this.yaw) * (1 - Math.exp(-5 * dt));
    const np = this.pitch + (pitchT - this.pitch) * (1 - Math.exp(-5 * dt));
    if (Math.abs(ny - this.yaw) + Math.abs(np - this.pitch) > 1e-4) active = true;
    this.yaw = ny;
    this.pitch = np;

    // Geste
    let gy = 0;
    let gp = 0;
    let uz = 0;
    let ux = 0;
    let fz = 0;
    let fx = 0;
    if (this.gesture) {
      const g = this.gesture;
      const t = (now - g.t0) / 1000;
      const dur = g.kind === "nod" ? 1.1 : g.kind === "wave" ? 2.4 : 2.8;
      if (t >= dur) this.gesture = null;
      else {
        active = true;
        const env = smooth(0, 0.45, t) * (1 - smooth(dur - 0.55, dur, t));
        if (g.kind === "nod" || g.kind === "cheer") {
          const nt = g.kind === "cheer" ? t - 0.2 : t;
          if (nt > 0 && nt < 1.0) gp = Math.sin(nt * Math.PI * 2) * 0.16 * (1 - nt);
        }
        if (g.kind === "wave" || g.kind === "cheer") {
          uz = -2.2 * env;
          ux = -0.3 * env;
          fz = -0.85 * env + Math.sin(t * Math.PI * 4.2) * 0.34 * smooth(0.35, 0.6, t) * (1 - smooth(dur - 0.7, dur - 0.3, t));
          fx = -0.15 * env;
          gy = 0;
        }
      }
    }
    this.head.rotation.set(this.restHeadPitch + this.pitch + gp, this.yaw + gy, 0, "YXZ");
    this.armU.rotation.set(ux, 0, uz);
    this.armF.rotation.set(fx, 0, fz);

    // Blinzeln (nur sichtbar und in der Nähe)
    if (!this.nextBlink) this.nextBlink = now + 1500 + Math.random() * 3000;
    if (visible && dist < 12 && now > this.nextBlink && this.blinkT0 < 0) {
      this.blinkT0 = now;
      this.nextBlink = now + 2600 + Math.random() * 3800;
    }
    let lid = -1.05;
    if (this.blinkT0 >= 0) {
      const bt = (now - this.blinkT0) / 170;
      if (bt >= 1) this.blinkT0 = -1;
      else {
        lid = -1.05 + (1.05 + 1.62) * Math.sin(Math.PI * bt);
        active = true;
      }
    }
    for (const l of this.lids) l.rotation.x = lid;
    // Augen folgen ein wenig voraus
    for (const e of this.eyes) {
      e.rotation.y = clamp(yawT - this.yaw, -0.3, 0.3) * 0.8;
      e.rotation.x = clamp(-(pitchT - this.pitch), -0.2, 0.2) * 0.6;
    }

    // Schwanz: gelegentliches Zucken
    if (!this.nextFlick) this.nextFlick = now + 3000 + Math.random() * 4000;
    if (visible && dist < 14 && now > this.nextFlick && this.flickT0 < 0) {
      this.flickT0 = now;
      this.nextFlick = now + 5000 + Math.random() * 6000;
    }
    let tailY = 0;
    if (this.flickT0 >= 0) {
      const ft = (now - this.flickT0) / 1300;
      if (ft >= 1) this.flickT0 = -1;
      else {
        tailY = Math.sin(ft * Math.PI * 2 + this.tailPhase * 0) * 0.16 * Math.sin(ft * Math.PI);
        active = true;
      }
    }
    const amp = this.pose === "stand" ? 1 : 0.35;
    this.tail.rotation.set(0, tailY * amp, tailY * 0.4 * amp);
    return active;
  }

  dispose() {
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !m.userData.shared) m.geometry.dispose();
    });
  }
}
