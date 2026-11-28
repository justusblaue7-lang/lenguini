import * as THREE from "three";
import { EYE, EYE_R, headData, poseData, type PartData, type PoseData, type TigerPose } from "./tiger-geo";
import { quality } from "./quality";
import { HAND, INK, ORANGE, SANS } from "./textures";

/**
 * Lenguini, der Tiger – Tutor in jedem Situation Room. Wie das Maskottchen der Seite: großer runder
 * Kopf, weiße Schnauze und Backenbart, große Augen, rosa Nase, Ohren mit schwarzem Rand, dunkelblaues
 * Trikot mit V-Ausschnitt und Bündchen in Weiß-Rot-Weiß, gestreifte Unterarme, Beine und Schwanz.
 *
 * Die Netze rechnet ein Web Worker aus weich verschmolzenen Grundformen (tiger-geo.ts, sdf.ts);
 * ohne Worker geschieht es auf dem Hauptfaden. Fell, Streifen und Trikot kommen aus Feldern je
 * Ecke, die der Shader mit Kantenglättung auswertet – gestochen scharf ohne Texturen. Kopf, rechter
 * Arm und Schwanz sind eigene Teile: Lenguini schaut einen an, blinzelt, winkt und nickt.
 */

export type { TigerPose };

const COLORS = {
  fur: "#EC8B32",
  white: "#FBF5EA",
  black: "#1E1713",
  navy: "#1E2A4F",
  trimRed: "#C9352B",
  trimWhite: "#F7F2EA",
  nose: "#C9504A",
  mouth: "#5B1C1A",
  tongue: "#E7837B",
};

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

function furMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: "#ffffff" });
  const c = (hex: string) => ({ value: new THREE.Color(hex) });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFur = c(COLORS.fur);
    sh.uniforms.uWhite = c(COLORS.white);
    sh.uniforms.uBlack = c(COLORS.black);
    sh.uniforms.uNavy = c(COLORS.navy);
    sh.uniforms.uTrimRed = c(COLORS.trimRed);
    sh.uniforms.uTrimWhite = c(COLORS.trimWhite);
    sh.uniforms.uNose = c(COLORS.nose);
    sh.uniforms.uMouth = c(COLORS.mouth);
    sh.uniforms.uTongue = c(COLORS.tongue);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aF0;\nattribute vec3 aF1;\nvarying vec4 vF0;\nvarying vec3 vF1;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvF0 = aF0;\nvF1 = aF1;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec4 vF0;
varying vec3 vF1;
uniform vec3 uFur, uWhite, uBlack, uNavy, uTrimRed, uTrimWhite, uNose, uMouth, uTongue;
float aaStep(float e, float v) { float w = max(fwidth(v), 1e-5) * 0.75; return smoothstep(e - w, e + w, v); }`,
      )
      .replace(
        "vec4 diffuseColor = vec4( diffuse, opacity );",
        `vec3 baseC = uFur;
baseC = mix(baseC, uWhite, aaStep(0.0, vF0.y));
vec3 cloth = uNavy;
if (vF0.w > 0.5) {
  cloth = mix(uTrimWhite, uTrimRed, aaStep(0.009, vF0.z));
  cloth = mix(cloth, uTrimWhite, aaStep(0.018, vF0.z));
  cloth = mix(cloth, uNavy, aaStep(0.025, vF0.z));
}
baseC = mix(baseC, cloth, aaStep(0.0, vF0.z));
baseC = mix(baseC, uNose, aaStep(0.0, vF1.x));
baseC = mix(baseC, uMouth, aaStep(0.0, vF1.y));
baseC = mix(baseC, uTongue, aaStep(0.0, vF1.z));
baseC = mix(baseC, uBlack, aaStep(0.0, vF0.x));
vec4 diffuseColor = vec4( baseC, opacity );`,
      );
  };
  m.customProgramCacheKey = () => "lenguini-tiger";
  return m;
}

function eyeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#FBF8F2";
  g.fillRect(0, 0, 512, 512);
  // Iris leicht nach oben-innen: freundlicher, aufmerksamer Blick
  const cx = 256;
  const cy = 248;
  const ir = g.createRadialGradient(cx, cy - 20, 20, cx, cy, 128);
  ir.addColorStop(0, "#7a4a2a");
  ir.addColorStop(0.7, "#4a2a18");
  ir.addColorStop(1, "#24140c");
  g.fillStyle = ir;
  g.beginPath();
  g.arc(cx, cy, 124, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#0d0907";
  g.beginPath();
  g.arc(cx, cy + 4, 78, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.ellipse(cx - 46, cy - 50, 34, 30, -0.4, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(cx + 42, cy + 44, 13, 0, Math.PI * 2);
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

  private constructor(pose: TigerPose) {
    this.pose = pose;
  }

  static async create(pose: TigerPose, t: (de: string, en: string) => string, seat?: number): Promise<Tiger> {
    const geo = await tigerGeometry(pose, seat);
    const tg = new Tiger(pose);
    tg.build(geo, t);
    return tg;
  }

  private build(geo: TigerGeo, t: (de: string, en: string) => string) {
    const fur = furMaterial();
    const lidMat = new THREE.MeshLambertMaterial({ color: COLORS.fur });
    const eyeTex = eyeTexture();
    const eyeMat = new THREE.MeshLambertMaterial({ map: eyeTex, emissive: new THREE.Color("#ffffff"), emissiveMap: eyeTex, emissiveIntensity: 0.18 });
    const dark = new THREE.MeshLambertMaterial({ color: "#2a1f1a" });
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

    mesh(geo.body, fur, this.root);
    this.head.position.set(...sk.headPivot);
    this.root.add(this.head);
    mesh(geo.head, fur, this.head);
    // Augen mit Lidern
    const eyeGeo = eyeGeometry();
    const lidGeo = new THREE.SphereGeometry(EYE_R * 1.07, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    for (const s of [1, -1]) {
      const eg = new THREE.Group();
      eg.position.set(s * EYE[0], EYE[1], EYE[2]);
      eg.rotation.y = s * 0.12;
      eg.scale.set(1, 1.08, 0.84);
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
        [[0.075, 0.1, 0.188], [0.165, 0.106, 0.176], [0.255, 0.124, 0.135]],
        [[0.078, 0.089, 0.186], [0.17, 0.082, 0.17], [0.262, 0.072, 0.128]],
        [[0.076, 0.079, 0.183], [0.158, 0.06, 0.165], [0.24, 0.036, 0.132]],
      ] as [number, number, number][][]) {
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(s * a[0], a[1], a[2]), new THREE.Vector3(s * b[0], b[1], b[2]), new THREE.Vector3(s * c[0], c[1], c[2])]);
        const w = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0019, 5), dark);
        w.castShadow = false;
        this.head.add(w);
      }
    }
    this.restHeadPitch = this.pose === "sitBook" ? 0.28 : 0.04;
    this.head.rotation.x = this.restHeadPitch;

    // Rechter Arm: Schulter → Ellbogen
    this.armU.position.set(...sk.shoulderR);
    this.root.add(this.armU);
    mesh(geo.upperR, fur, this.armU);
    this.armF.position.set(...sub(sk.elbowR, sk.shoulderR));
    this.armU.add(this.armF);
    mesh(geo.lowerR, fur, this.armF);
    // Schwanz
    this.tail.position.set(...sk.tailBase);
    this.root.add(this.tail);
    mesh(geo.tail, fur, this.tail);

    // Requisiten
    if (sk.prop === "clipboard") {
      const board = new THREE.Group();
      const wood = new THREE.MeshLambertMaterial({ color: "#b98a5e" });
      const metal = new THREE.MeshLambertMaterial({ color: "#8f8a85" });
      const paperTex = clipboardTexture(t);
      const paper = new THREE.MeshLambertMaterial({ map: paperTex });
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
      board.position.set(0.03, 0.868, 0.245);
      board.rotation.set(-0.22, 0.05, 0.1);
      board.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = true;
      });
      this.root.add(board);
    } else if (sk.prop === "book") {
      const book = new THREE.Group();
      const cover = new THREE.MeshLambertMaterial({ color: "#7a2e1c" });
      const pages = new THREE.MeshLambertMaterial({ color: "#f6efe2" });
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
    }
    this.root.updateMatrixWorld(true);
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
