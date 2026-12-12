import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { PART, CONN, buildPart, craftMats, defFor, shapeHalf, type Conn, type CraftMats, type Look, type PartDef, type V3 } from "./parts";
import { analyse, type CircuitResult, type Wire, type WireEnd } from "./circuit";
import { FIELD, physics, Sim, wheelForward, type Control, type LinkKind, type SimLink, type SimPart, type TestKind } from "./sim";

/**
 * Die Werkbank in 3D: Teile aus dem Inventar auf eine Fläche setzen, zuschneiden, lackieren,
 * beschriften, mit Schraube, Heißkleber oder Klebeband verbinden, verkabeln, drehen, lösen,
 * zerlegen – und prüfen: auf der Werkbank (stehen, rollen, Strom, Fallprobe, Wasser) oder auf dem
 * Testgelände im Hof (fahren, fliegen) mit der Fernsteuerung. Fertige Produkte lassen sich als
 * 3D-Modell, Druckdatei und Foto herunterladen. Gezeichnet wird nur, wenn sich etwas ändert.
 */

export interface Placed {
  uid: number;
  id: string;
  pos: V3;
  quat: [number, number, number, number];
  /** Teil, auf das es gesetzt wurde (null = liegt auf der Werkbank) */
  parent: number | null;
  conn?: Conn;
  kind?: LinkKind;
  anchor?: V3;
  axis?: V3;
  /** wie es angesetzt wurde (für Zuschnitt nach dem Einbau) */
  face?: number;
  turn?: number;
  at?: V3;
  nrm?: V3;
  /** Zuschnitt, Farbe, Beschriftung */
  dim?: V3;
  color?: string;
  text?: string;
}
export interface Product {
  name: string;
  who: string;
  what: string;
  /** Arbeitszeit je Stück (min), Stundenlohn (€), Aufschlag (%) */
  minutes: number;
  wage: number;
  margin: number;
}
export interface BenchDoc {
  v: 1;
  next: number;
  parts: Placed[];
  wires: Wire[];
  product?: Product;
  /** letztes Ergebnis je Prüfung */
  tests?: Partial<Record<TestKind, boolean>>;
}
export type Mode = "bauen" | "waehlen" | "kabel";
export type Template = "lampe" | "fahrzeug" | "floss" | "auto" | "drohne" | "flugzeug" | "leuchte" | "vase";

export interface BenchStats {
  count: number;
  grams: number;
  euro: number;
  size: V3;
  wires: number;
}
export interface Selection {
  uid: number;
  def: PartDef;
  parent: number | null;
  conn?: Conn;
  kind?: LinkKind;
  dim?: V3;
  color?: string;
  text?: string;
  /** Zuschnitt möglich (nichts angebaut, Lage bekannt) */
  canResize: boolean;
}

export interface TestReport {
  kind: TestKind;
  ok: boolean;
  /** Messwerte und Befunde (die Oberfläche formuliert sie in der Raumsprache) */
  data: {
    moved?: number;
    tilt?: number;
    fell?: number;
    distance?: number;
    wheels?: number;
    broken?: { a: string; b: string; conn: Conn | "achse" }[];
    peak?: number;
    floats?: boolean;
    freeboard?: number;
    circuit?: CircuitResult;
    names?: Record<number, string>;
    empty?: boolean;
    // Testgelände
    time?: number;
    maxSpeed?: number;
    overturned?: boolean;
    cones?: number;
    remote?: boolean;
    steer?: boolean;
    drive?: boolean;
    airTime?: number;
    maxHeight?: number;
    crash?: boolean;
    rotors?: number;
    flightCtl?: boolean;
    fcNeedsRemote?: boolean;
    lift?: number;
    balloons?: number;
  };
}

export interface Telemetry {
  speed: number;
  height: number;
  level: number;
  time: number;
  remote: boolean;
  flightCtl: boolean;
}

export interface BomRow {
  id: string;
  def: PartDef;
  dim?: V3;
  color?: string;
  count: number;
  unit: number;
}

export interface BenchEvents {
  onChange?: (s: BenchStats, doc: BenchDoc) => void;
  onSelect?: (s: Selection | null) => void;
  onHint?: (h: "ungueltig" | "kabelZiel" | null) => void;
  onTelemetry?: (t: Telemetry) => void;
}

const UP = new THREE.Vector3(0, 1, 0);
const STORE = "sr-werkbank-1";
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const FIELD_TESTS: TestKind[] = ["fahren", "fliegen"];

/** Hülle (gedrehter Quader) eines Teils für die Überlappung */
interface OBB {
  c: THREE.Vector3;
  ax: THREE.Vector3[];
  h: number[];
}
function obbOf(def: PartDef, pos: THREE.Vector3, quat: THREE.Quaternion, shrink = 0.0015): OBB {
  const h = shapeHalf(def.shape).map((v) => Math.max(0.0005, v - shrink));
  return { c: pos.clone(), ax: [new THREE.Vector3(1, 0, 0).applyQuaternion(quat), new THREE.Vector3(0, 1, 0).applyQuaternion(quat), new THREE.Vector3(0, 0, 1).applyQuaternion(quat)], h };
}
function overlap(a: OBB, b: OBB) {
  const d = b.c.clone().sub(a.c);
  const axes = [...a.ax, ...b.ax];
  for (const u of a.ax)
    for (const v of b.ax) {
      const c = new THREE.Vector3().crossVectors(u, v);
      if (c.lengthSq() > 1e-8) axes.push(c.normalize());
    }
  for (const L of axes) {
    const ra = a.h[0] * Math.abs(a.ax[0].dot(L)) + a.h[1] * Math.abs(a.ax[1].dot(L)) + a.h[2] * Math.abs(a.ax[2].dot(L));
    const rb = b.h[0] * Math.abs(b.ax[0].dot(L)) + b.h[1] * Math.abs(b.ax[1].dot(L)) + b.h[2] * Math.abs(b.ax[2].dot(L));
    if (Math.abs(d.dot(L)) > ra + rb) return false;
  }
  return true;
}
function lowest(def: PartDef, pos: THREE.Vector3, quat: THREE.Quaternion) {
  const h = shapeHalf(def.shape);
  let lo = Infinity;
  const v = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]).applyQuaternion(quat).add(pos);
    lo = Math.min(lo, v.y);
  }
  return lo;
}
const V = (a: V3 | undefined) => (a ? new THREE.Vector3(...a) : new THREE.Vector3());
const Q = (a: [number, number, number, number]) => new THREE.Quaternion(...a);

export class BenchView {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.01, 40);
  private mats: CraftMats;
  private group = new THREE.Group();
  private benchGroup = new THREE.Group();
  private field: THREE.Group | null = null;
  private coneMeshes: THREE.Group[] = [];
  private sun: THREE.DirectionalLight;
  private meshes = new Map<number, THREE.Group>();
  private doc: BenchDoc = { v: 1, next: 1, parts: [], wires: [] };
  private history: string[] = [];
  private raycaster = new THREE.Raycaster();
  private table: THREE.Mesh;
  private ghost: THREE.Group | null = null;
  private ghostDef: PartDef | null = null;
  private ghostLook: Look & { dim?: V3 } = {};
  private ghostOk = false;
  private ghostPose: { pos: THREE.Vector3; quat: THREE.Quaternion; parent: number | null; anchor: THREE.Vector3; axis: THREE.Vector3 } | null = null;
  private face = 0;
  private turn = 0;
  conn: Conn = "schraube";
  mode: Mode = "bauen";
  private selected: number | null = null;
  private wireStart: WireEnd | null = null;
  private wireGroup = new THREE.Group();
  private termGroup = new THREE.Group();
  private exploded = 0;
  private explodeTarget = 0;
  private sim: Sim | null = null;
  private simEnd = 0;
  private simDone: ((r: TestReport) => void) | null = null;
  private simKind: TestKind | null = null;
  private simStart = new Map<number, { pos: THREE.Vector3; quat: THREE.Quaternion }>();
  private run = { path: 0, last: new THREE.Vector3(), maxSpeed: 0, air: 0, maxH: 0, crash: false, airAgo: 9, low: 0, frames: 0, h0: 0 };
  private orbitHome: { target: THREE.Vector3; r: number; theta: number; phi: number } | null = null;
  private tank: THREE.Group | null = null;
  private lit = new Set<number>();
  private orbit = { theta: 0.55, phi: 1.0, r: 1.6, target: new THREE.Vector3(0, 0.08, 0) };
  private userTurned = 0;
  private drag: { x: number; y: number; moved: number; button: number; theta: number; phi: number } | null = null;
  private pointer = new THREE.Vector2(9, 9);
  private dirty = true;
  private raf = 0;
  private disposed = false;
  private ro: ResizeObserver;
  private outline: THREE.BoxHelper | null = null;
  /** Knüppel der Fernsteuerung (Tasten, Touch) */
  readonly control: Control = { throttle: 0, steer: 0, pitch: 0, roll: 0, yaw: 0 };

  constructor(
    private canvas: HTMLCanvasElement,
    private ev: BenchEvents,
    private names: (def: PartDef) => string,
  ) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.renderer = r;
    this.mats = craftMats();
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene.background = new THREE.Color("#d8d0c4");
    this.scene.environmentIntensity = 0.55;
    // Licht: Oberlichter (Norden) als weiches Hauptlicht, warmes Fülllicht
    const hemi = new THREE.HemisphereLight("#fff4e6", "#5a4a3c", 0.9);
    const sun = new THREE.DirectionalLight("#fff1de", 2.4);
    sun.position.set(-1.2, 2.6, 1.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -1.6;
    sc.right = 1.6;
    sc.top = 1.6;
    sc.bottom = -1.6;
    sc.near = 0.5;
    sc.far = 8;
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.01;
    this.sun = sun;
    this.scene.add(hemi, sun, sun.target);
    // Werkbank mit Schneidematte, dahinter die Ziegelwand der Halle
    const bench = this.benchGroup;
    const benchMap = ((this.mats.wood as THREE.MeshStandardMaterial).map as THREE.Texture).clone();
    benchMap.repeat.set(5, 9);
    benchMap.rotation = Math.PI / 2;
    benchMap.needsUpdate = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 1.4), new THREE.MeshStandardMaterial({ map: benchMap, color: "#e3c9a3", roughness: 0.72 }));
    top.position.y = -0.03;
    top.receiveShadow = true;
    bench.add(top);
    const matTex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 1024;
      const g = c.getContext("2d")!;
      g.fillStyle = "#2f4a3c";
      g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = "rgba(220,230,220,0.35)";
      for (let i = 0; i <= 40; i++) {
        g.lineWidth = i % 5 === 0 ? 2 : 0.8;
        g.beginPath();
        g.moveTo((i * 1024) / 40, 0);
        g.lineTo((i * 1024) / 40, 1024);
        g.moveTo(0, (i * 1024) / 40);
        g.lineTo(1024, (i * 1024) / 40);
        g.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    })();
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.9 }));
    mat.rotation.x = -Math.PI / 2;
    mat.position.y = 0.0006;
    mat.receiveShadow = true;
    bench.add(mat);
    for (const [x, z] of [
      [-1.5, -0.6],
      [1.5, -0.6],
      [-1.5, 0.6],
      [1.5, 0.6],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), this.mats.woodEnd);
      leg.position.set(x, -0.485, z);
      bench.add(leg);
    }
    const brick = new THREE.TextureLoader().load("/situation-rooms/tex/redbrick-c.webp", () => (this.dirty = true));
    brick.colorSpace = THREE.SRGBColorSpace;
    brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
    brick.repeat.set(5.5, 2.75);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ map: brick, color: "#d8cfc8", roughness: 0.95 }));
    wall.position.set(0, 1.0, -1.4);
    wall.receiveShadow = true;
    bench.add(wall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: "#8c867c", roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.91;
    bench.add(floor);
    this.scene.add(bench);
    this.table = top;
    this.scene.add(this.group, this.wireGroup, this.termGroup);

    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointercancel", this.onUp);
    canvas.addEventListener("pointerleave", this.onLeave);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    canvas.addEventListener("contextmenu", this.onContext);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.load();
    this.raf = requestAnimationFrame(this.frame);
    // nur in der Entwicklung: von außen prüfbar (Werkzeug)
    if (process.env.NODE_ENV !== "production") (window as unknown as { __bench?: BenchView }).__bench = this;
  }

  /** ganzen Aufbau setzen (Werkzeug, Vorlagen, Projektdatei) */
  setDoc(d: BenchDoc) {
    this.stopTest();
    this.snapshot();
    this.doc = this.clean(JSON.parse(JSON.stringify(d)) as BenchDoc);
    this.select(null);
    this.rebuild();
  }

  getDoc(): BenchDoc {
    return JSON.parse(JSON.stringify(this.doc)) as BenchDoc;
  }

  // -------------------------------------------------------------------------
  // Dokument
  // -------------------------------------------------------------------------

  private clean(d: BenchDoc): BenchDoc {
    const parts = (d.parts ?? []).filter((p) => PART.has(p.id));
    const ids = new Set(parts.map((p) => p.uid));
    return {
      v: 1,
      next: Math.max(d.next ?? 1, ...parts.map((p) => p.uid + 1), 1),
      parts,
      wires: (d.wires ?? []).filter((w) => ids.has(w.a.uid) && ids.has(w.b.uid)),
      product: d.product,
      tests: d.tests,
    };
  }

  private load() {
    try {
      const d = JSON.parse(localStorage.getItem(STORE) ?? "null") as BenchDoc | null;
      if (d && d.v === 1 && Array.isArray(d.parts)) this.doc = this.clean(d);
    } catch {
      // leer anfangen
    }
    this.rebuild();
  }

  private save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.doc));
    } catch {
      // ohne Speicher
    }
  }

  private snapshot() {
    this.history.push(JSON.stringify(this.doc));
    if (this.history.length > 60) this.history.shift();
  }

  undo() {
    const s = this.history.pop();
    if (!s) return false;
    this.stopTest();
    this.doc = JSON.parse(s) as BenchDoc;
    this.select(null);
    this.rebuild();
    return true;
  }

  clear() {
    if (!this.doc.parts.length) return;
    this.stopTest();
    this.snapshot();
    this.doc = { v: 1, next: 1, parts: [], wires: [], product: this.doc.product };
    this.select(null);
    this.rebuild();
  }

  private defOf(p: Placed) {
    return defFor(p.id, p.dim) ?? PART.get(p.id)!;
  }

  private rebuild() {
    this.meshes.forEach((g) => this.group.remove(g));
    this.meshes.clear();
    for (const p of this.doc.parts) {
      const def = this.defOf(p);
      const g = buildPart(def, this.mats, { color: p.color, text: p.text });
      g.position.set(...p.pos);
      g.quaternion.set(...p.quat);
      g.traverse((o) => (o.userData.uid = p.uid));
      this.group.add(g);
      this.meshes.set(p.uid, g);
    }
    this.lit.clear();
    this.applyLit();
    this.exploded = this.explodeTarget = 0;
    this.drawWires();
    this.drawTerminals();
    this.save();
    this.emitChange();
    this.dirty = true;
  }

  private part(uid: number) {
    return this.doc.parts.find((p) => p.uid === uid);
  }

  /** alle Teile, die (direkt oder über andere) auf `uid` sitzen */
  private subtree(uid: number) {
    const out = new Set<number>([uid]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const p of this.doc.parts)
        if (p.parent !== null && out.has(p.parent) && !out.has(p.uid)) {
          out.add(p.uid);
          grew = true;
        }
    }
    return out;
  }

  /** Wurzel (Teil auf der Werkbank) eines Teils */
  private rootOf(uid: number) {
    let p = this.part(uid);
    while (p && p.parent !== null) p = this.part(p.parent);
    return p?.uid ?? uid;
  }

  stats(): BenchStats {
    let grams = 0;
    let euro = 0;
    const box = new THREE.Box3();
    for (const p of this.doc.parts) {
      const d = this.defOf(p);
      grams += d.mass * 1000;
      euro += d.price + (p.parent !== null && p.kind === "fix" ? (CONN.get(p.conn ?? "schraube")?.price ?? 0) : 0);
      const g = this.meshes.get(p.uid);
      if (g) box.expandByObject(g);
    }
    euro += this.doc.wires.length * 0.15;
    const s = box.isEmpty() ? new THREE.Vector3() : box.getSize(new THREE.Vector3());
    return { count: this.doc.parts.length, grams: Math.round(grams), euro: Math.round(euro * 100) / 100, size: [s.x, s.y, s.z].map((v) => Math.round(v * 100)) as V3, wires: this.doc.wires.length };
  }

  /** Stückliste: gleiche Teile (gleicher Zuschnitt, gleiche Farbe) zusammengefasst; dazu Verbindungen und Kabel */
  bom() {
    const rows = new Map<string, BomRow>();
    const conns = new Map<Conn, number>();
    for (const p of this.doc.parts) {
      const def = this.defOf(p);
      const key = `${p.id}|${p.dim?.join(",") ?? ""}|${p.color ?? ""}|${p.text ?? ""}`;
      const r = rows.get(key);
      if (r) r.count++;
      else rows.set(key, { id: p.id, def, dim: p.dim, color: p.color, count: 1, unit: def.price });
      if (p.parent !== null && p.kind === "fix") conns.set(p.conn ?? "schraube", (conns.get(p.conn ?? "schraube") ?? 0) + 1);
    }
    return { parts: [...rows.values()], conns: [...conns.entries()].map(([c, n]) => ({ conn: c, count: n, unit: CONN.get(c)!.price })), wires: { count: this.doc.wires.length, unit: 0.15 } };
  }

  setProduct(p: Product) {
    this.doc.product = p;
    this.save();
  }

  private emitChange() {
    this.ev.onChange?.(this.stats(), this.doc);
  }

  // -------------------------------------------------------------------------
  // Bauen
  // -------------------------------------------------------------------------

  setMode(m: Mode) {
    this.mode = m;
    if (m !== "bauen") this.setGhost(null);
    this.wireStart = null;
    this.drawTerminals();
    this.dirty = true;
  }

  setGhost(id: string | null, look: Look & { dim?: V3 } = {}) {
    if (this.ghost) {
      this.scene.remove(this.ghost);
      this.ghost = null;
    }
    this.ghostLook = { ...look };
    this.ghostDef = id ? (defFor(id, look.dim) ?? null) : null;
    this.ghostPose = null;
    if (!id) {
      this.face = 0;
      this.turn = 0;
    }
    if (this.ghostDef) {
      this.mode = "bauen";
      this.select(null);
      const g = buildPart(this.ghostDef, this.mats, look);
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const list = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => {
            const mm = x.clone() as THREE.MeshStandardMaterial;
            mm.transparent = true;
            mm.opacity = 0.55;
            mm.depthWrite = false;
            return mm;
          });
          m.material = Array.isArray(m.material) ? list : list[0];
          m.castShadow = false;
          m.userData.ghost = true;
        }
      });
      g.visible = false;
      this.ghost = g;
      this.scene.add(g);
      this.updateGhost();
    }
    this.dirty = true;
  }

  /** Zuschnitt, Farbe oder Schrift des nächsten Teils ändern (Lage bleibt) */
  setGhostLook(look: Look & { dim?: V3 }) {
    const id = this.ghostDef?.id;
    if (!id) return;
    const face = this.face;
    const turn = this.turn;
    this.setGhost(id, { ...this.ghostLook, ...look });
    this.face = face;
    this.turn = turn;
    this.updateGhost();
  }

  get ghostId() {
    return this.ghostDef?.id ?? null;
  }

  /** Teil um die Normale der Fläche drehen (90°, fein 15°) */
  turnGhost(fine = false) {
    this.turn += fine ? Math.PI / 12 : Math.PI / 2;
    this.updateGhost();
  }
  /** andere Seite des Teils anlegen */
  nextFace() {
    if (!this.ghostDef) return;
    this.face = (this.face + 1) % this.ghostDef.faces.length;
    this.updateGhost();
  }

  private raycast(ndc: THREE.Vector2, withTable = true) {
    this.raycaster.setFromCamera(ndc, this.camera);
    const objs: THREE.Object3D[] = [...this.meshes.values()];
    if (withTable) objs.push(this.table);
    const hits = this.raycaster.intersectObjects(objs, true);
    for (const h of hits) {
      if (h.object.userData.ghost) continue;
      const uid = (h.object.userData.uid as number | undefined) ?? null;
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize() : UP.clone();
      return { uid, point: h.point.clone(), normal: n };
    }
    return null;
  }

  private updateGhost() {
    const g = this.ghost;
    const def = this.ghostDef;
    if (!g || !def) return;
    const hit = this.pointer.x < 2 ? this.raycast(this.pointer) : null;
    if (!hit) {
      g.visible = false;
      this.ghostPose = null;
      this.dirty = true;
      return;
    }
    let N = hit.normal;
    let P = hit.point;
    if (hit.uid === null) {
      N = UP.clone();
      P.set(Math.round(P.x * 100) / 100, 0, Math.round(P.z * 100) / 100);
    } else {
      // auf der Fläche des Ziels einrasten: 5-mm-Raster, Mitte fängt
      const tp = this.part(hit.uid)!;
      const tdef = this.defOf(tp);
      const tg = this.meshes.get(hit.uid)!;
      const inv = tg.quaternion.clone().invert();
      const lp = P.clone().sub(tg.position).applyQuaternion(inv);
      const ln = N.clone().applyQuaternion(inv);
      const axes = [0, 1, 2].filter((k) => Math.abs(ln.getComponent(k)) < 0.7);
      for (const k of axes) {
        let v = Math.round(lp.getComponent(k) * 200) / 200;
        if (Math.abs(v) < 0.012) v = 0;
        lp.setComponent(k, v);
      }
      // Achsen-Normale glätten (flache Teile: genau senkrecht)
      const main = [0, 1, 2].reduce((a, b) => (Math.abs(ln.getComponent(b)) > Math.abs(ln.getComponent(a)) ? b : a), 0);
      if (Math.abs(ln.getComponent(main)) > 0.9 && tdef.shape.kind === "box") {
        const s = Math.sign(ln.getComponent(main));
        ln.set(0, 0, 0).setComponent(main, s);
        lp.setComponent(main, s * shapeHalf(tdef.shape)[main]);
      }
      P = lp.applyQuaternion(tg.quaternion).add(tg.position);
      N = ln.applyQuaternion(tg.quaternion).normalize();
    }
    const { pos, quat: q, ok } = this.poseFor(def, this.face, this.turn, P, N);
    g.position.copy(pos);
    g.quaternion.copy(q);
    g.visible = true;
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) for (const mm of Array.isArray(m.material) ? m.material : [m.material]) (mm as THREE.MeshStandardMaterial).emissive?.set(ok ? "#000000" : "#7a1a10");
    });
    this.ghostOk = ok;
    this.ghostPose = { pos, quat: q, parent: hit.uid, anchor: P, axis: N };
    this.ev.onHint?.(ok ? null : "ungueltig");
    this.dirty = true;
  }

  /** Lage eines Teils, dessen Fläche `face` (gedreht um `turn`) auf Punkt P mit Normale N liegt */
  private poseFor(def: PartDef, face: number, turn: number, P: THREE.Vector3, N: THREE.Vector3, skip?: number) {
    const f = def.faces[face % def.faces.length];
    const nf = new THREE.Vector3(...f.n);
    const q1 = new THREE.Quaternion().setFromUnitVectors(nf, N.clone().negate());
    const quat = new THREE.Quaternion().setFromAxisAngle(N, turn).multiply(q1);
    const pos = P.clone().sub(new THREE.Vector3(...f.p).applyQuaternion(quat)).addScaledVector(N, 0.0004);
    // nichts darf sich durchdringen (hohle Teile wie der Lampenschirm ausgenommen)
    const me = obbOf(def, pos, quat);
    let ok = true;
    if (!def.hollow)
      for (const p of this.doc.parts) {
        if (p.uid === skip) continue;
        const d = this.defOf(p);
        if (d.hollow) continue;
        if (overlap(me, obbOf(d, V(p.pos), Q(p.quat)))) {
          ok = false;
          break;
        }
      }
    return { pos, quat, ok };
  }

  /**
   * Teil anbauen (auch für Vorlagen und Werkzeuge): Fläche `face` auf Punkt P (Welt) des Teils
   * `parent` (null = Werkbank) mit Normale N. Gibt die neue Nummer zurück oder null (kein Platz).
   */
  addAt(id: string, parent: number | null, P: THREE.Vector3, N: THREE.Vector3, face = 0, turn = 0, conn: Conn = this.conn, look: Look & { dim?: V3 } = {}) {
    const def = defFor(id, look.dim);
    if (!def) return null;
    const { pos, quat, ok } = this.poseFor(def, face, turn, P, N);
    if (!ok) return null;
    this.snapshot();
    return this.commit(def, pos, quat, parent, P, N, conn, face, turn, look);
  }

  private placeGhost() {
    const def = this.ghostDef;
    const gp = this.ghostPose;
    if (!def || !gp || !this.ghostOk || this.exploded > 0) return;
    this.snapshot();
    this.commit(def, gp.pos, gp.quat, gp.parent, gp.anchor, gp.axis, this.conn, this.face, this.turn, this.ghostLook);
    this.updateGhost();
  }

  private commit(def: PartDef, pos: THREE.Vector3, quat: THREE.Quaternion, parent: number | null, anchor: THREE.Vector3, axis: THREE.Vector3, conn: Conn, face: number, turn: number, look: Look & { dim?: V3 }) {
    const uid = this.doc.next++;
    const kind: LinkKind = def.spin ? "spin" : def.steer ? "steer" : def.spring ? "spring" : "fix";
    const has = parent !== null;
    this.doc.parts.push({
      uid,
      id: def.id,
      pos: pos.toArray() as V3,
      quat: quat.toArray() as [number, number, number, number],
      parent,
      conn: has ? conn : undefined,
      kind: has ? kind : undefined,
      anchor: has ? (anchor.toArray() as V3) : undefined,
      axis: has ? (axis.toArray() as V3) : undefined,
      face,
      turn,
      at: anchor.toArray() as V3,
      nrm: axis.toArray() as V3,
      dim: def.resize && def.shape.kind === "box" && look.dim ? (def.shape.size.slice() as V3) : undefined,
      color: def.paint && look.color ? look.color : undefined,
      text: def.text ? (look.text ?? "") : undefined,
    });
    this.liftTree(this.rootOf(uid));
    this.rebuild();
    return uid;
  }

  /** ragt der Aufbau in die Werkbank, wird er angehoben (so wie man ein Brett hochhebt, um Räder anzuschrauben) */
  private liftTree(root: number) {
    const tree = this.subtree(root);
    let lo = Infinity;
    for (const u of tree) {
      const p = this.part(u)!;
      lo = Math.min(lo, lowest(this.defOf(p), V(p.pos), Q(p.quat)));
    }
    if (lo < -0.0005) this.moveTree(tree, new THREE.Vector3(0, -lo, 0));
  }

  /** Lage eines gebauten Teils (Welt) – für Vorlagen und Werkzeuge */
  partPose(uid: number) {
    const p = this.part(uid);
    return p ? { pos: V(p.pos), quat: Q(p.quat), id: p.id } : null;
  }

  /** Kabel ziehen (Vorlagen, Werkzeuge) */
  addWire(a: WireEnd, b: WireEnd) {
    this.doc.wires.push({ a, b });
    this.drawWires();
    this.save();
    this.emitChange();
  }

  /**
   * Alles anschließen: jeder Verbraucher ohne Kabel bekommt zwei Kabel zur stärksten Stromquelle.
   * Motoren werden so gepolt, dass Räder auf beiden Seiten in dieselbe Richtung fahren und
   * Propeller abwechselnd links und rechts herum drehen (sonst dreht sich die Drohne um sich selbst).
   */
  autoWire() {
    const order = ["lipo", "akkupack", "batterie", "solar"];
    const src = this.doc.parts.filter((p) => this.defOf(p).elec?.kind === "battery" || this.defOf(p).elec?.kind === "solar").sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))[0];
    if (!src) return 0;
    const wired = new Set<number>();
    for (const w of this.doc.wires) {
      wired.add(w.a.uid);
      wired.add(w.b.uid);
    }
    const loads = this.doc.parts.filter((p) => {
      const k = this.defOf(p).elec?.kind;
      return (k === "led" || k === "lamp" || k === "motor" || k === "heater") && !wired.has(p.uid);
    });
    if (!loads.length) return 0;
    this.snapshot();
    // Propeller-Motoren nach Winkel um ihre Mitte sortieren, abwechselnd polen
    const rotorOf = (m: Placed) => this.doc.parts.find((c) => c.parent === m.uid && PART.get(c.id)?.thrust);
    const rot = loads.filter((p) => rotorOf(p));
    const c = new THREE.Vector3();
    rot.forEach((p) => c.add(V(p.pos)));
    c.divideScalar(Math.max(1, rot.length));
    const ang = new Map(rot.map((p) => [p.uid, Math.atan2(p.pos[2] - c.z, p.pos[0] - c.x)]));
    const rotOrder = [...rot].sort((a, b) => ang.get(a.uid)! - ang.get(b.uid)!).map((p) => p.uid);
    // Rad-Motoren: alle fahren in dieselbe Richtung wie der erste
    let f0: THREE.Vector3 | null = null;
    let n = 0;
    for (const p of loads) {
      let rev = false;
      if (this.defOf(p).elec?.kind === "motor") {
        const ri = rotOrder.indexOf(p.uid);
        if (ri >= 0) rev = ri % 2 === 1;
        else {
          const wheel = this.doc.parts.find((ch) => ch.parent === p.uid && ch.kind === "spin" && ch.axis);
          if (wheel) {
            const f = new THREE.Vector3().crossVectors(V(wheel.axis), UP).multiplyScalar(-1);
            if (!f0) f0 = f.lengthSq() > 1e-6 ? f : new THREE.Vector3(1, 0, 0);
            rev = f.dot(f0) < 0;
          }
        }
      }
      const a: 0 | 1 = rev ? 1 : 0;
      const b: 0 | 1 = rev ? 0 : 1;
      this.doc.wires.push({ a: { uid: src.uid, t: 0 }, b: { uid: p.uid, t: a } }, { a: { uid: p.uid, t: b }, b: { uid: src.uid, t: 1 } });
      n++;
    }
    this.drawWires();
    this.drawTerminals();
    this.save();
    this.emitChange();
    return n;
  }

  /**
   * Beispiele: fertige Aufbauten zum Ansehen, Prüfen und Weiterbauen. Gebaut wird mit denselben
   * Handgriffen wie von Hand (Fläche auf Fläche, Verbindungen, Kabel).
   */
  template(name: Template) {
    this.stopTest();
    this.setGhost(null);
    this.snapshot();
    const keep = this.history.length;
    this.doc = { v: 1, next: 1, parts: [], wires: [], product: this.doc.product };
    const P3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const at = (uid: number, x: number, y: number, z: number) => {
      const p = this.partPose(uid)!;
      return P3(x, y, z).applyQuaternion(p.quat).add(p.pos);
    };
    const dirOf = (uid: number, x: number, y: number, z: number) => P3(x, y, z).applyQuaternion(this.partPose(uid)!.quat).normalize();
    const add = (id: string, parent: number | null, P: THREE.Vector3, N: THREE.Vector3, face = 0, turn = 0, conn: Conn = "schraube", look: Look & { dim?: V3 } = {}) => {
      const u = this.addAt(id, parent, P, N, face, turn, conn, look);
      this.history.length = keep;
      return u ?? -1;
    };
    const wire = (a: number, ta: 0 | 1, b: number, tb: 0 | 1) => this.doc.wires.push({ a: { uid: a, t: ta }, b: { uid: b, t: tb } });
    const up = P3(0, 1, 0);
    const down = P3(0, -1, 0);
    switch (name) {
      case "lampe": {
        // Lenguinis Idee: aus dem alten Wasserkocher wird eine Leselampe
        const base = add("brett", null, P3(0, 0, 0), up);
        const body = add("kanne", base, at(base, 0.07, 0.009, 0), up, 0, 0, "kleber");
        const led = add("led", body, at(body, 0, 0.095, 0), up, 0);
        const bat = add("batterie", base, at(base, -0.12, 0.009, 0.04), up, 0, 0, "band");
        const sw = add("thermostat", base, at(base, -0.12, 0.009, -0.05), up, 0);
        wire(bat, 0, sw, 0);
        wire(sw, 1, led, 0);
        wire(led, 1, bat, 1);
        break;
      }
      case "fahrzeug": {
        const base = add("brett", null, P3(0, 0, 0), up);
        // vorn zwei freie Räder, hinten je ein Motor mit Rad auf der Welle
        for (const s of [1, -1]) add("rad", base, at(base, 0.14, 0, 0.1 * s), P3(0, 0, s));
        const motors: number[] = [];
        for (const s of [1, -1]) {
          const m = add("motor", base, at(base, -0.12, 0, 0.1 * s), P3(0, 0, s), 1);
          motors.push(m);
          add("rad", m, at(m, 0.025, 0, 0), dirOf(m, 1, 0, 0));
        }
        add("akkupack", base, at(base, -0.02, 0.009, 0), up, 0, Math.PI / 2, "band");
        this.autoWireSilent();
        break;
      }
      case "floss": {
        // Floß: zwei leere Flaschen unter einem Brett, obendrauf eine Dose als Ladung
        const base = add("brett", null, P3(0, 0, 0), up);
        for (const s of [1, -1]) add("flasche", base, at(base, 0, -0.009, 0.055 * s), down, 2, 0, "band");
        add("dose", base, at(base, 0.08, 0.009, 0), up, 0, 0, "kleber");
        break;
      }
      case "auto": {
        // Ferngesteuerter Wagen (Maßstab etwa 1:12): Lenkservos vorn, gefederte Hinterachse mit Getriebemotoren
        const ch = add("chassis", null, P3(0, 0, 0), up);
        for (const s of [1, -1]) {
          const sv = add("lenkservo", ch, at(ch, 0.1, 0, 0.065 * s), P3(0, 0, s));
          add("rad", sv, at(sv, 0, 0, 0.01), dirOf(sv, 0, 0, 1));
          const fb = add("federbein", ch, at(ch, -0.1, 0, 0.065 * s), P3(0, 0, s));
          const m = add("getriebemotor", fb, at(fb, 0, 0, 0.013), dirOf(fb, 0, 0, 1), 1);
          add("rad", m, at(m, 0.018, 0, 0.0095), dirOf(m, 0, 0, 1));
        }
        const bat = add("lipo", ch, at(ch, 0, 0.015, 0), up, 0, 0, "band");
        add("empfaenger", ch, at(ch, 0.11, 0.015, 0), up, 0, 0, "band");
        const body = add("karosserie", bat, at(bat, 0, 0.012, 0), up, 0, 0, "schraube", { dim: [0.3, 0.06, 0.13], color: "#e2621f" });
        for (const s of [1, -1]) {
          add("scheinwerfer", body, at(body, 0.15, -0.008, 0.042 * s), dirOf(body, 1, 0, 0));
          add("ruecklicht", body, at(body, -0.15, -0.008, 0.042 * s), dirOf(body, -1, 0, 0), 0, Math.PI / 2);
        }
        this.autoWireSilent();
        break;
      }
      case "drohne": {
        // Quadrocopter in Plus-Anordnung: Carbonplatte, vier Arme, Brushless-Motoren, Flugsteuerung
        const plate = add("carbon", null, P3(0, 0, 0), up, 0, 0, "schraube", { dim: [0.1, 0.003, 0.1] });
        for (const [x, z] of [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ]) {
          const arm = add("carbonrohr", plate, at(plate, 0.05 * x, 0, 0.05 * z), P3(x, 0, z), 1, 0, "schraube", { dim: [0.16, 0.01, 0.01] });
          const m = add("brushless", arm, at(arm, 0.07, 0.005, 0), up);
          add("propeller", m, at(m, 0, 0.015, 0), up);
        }
        add("lipo", plate, at(plate, 0, -0.0015, 0), down, 3, 0, "band");
        const fc = add("flugsteuerung", plate, at(plate, 0, 0.0015, 0), up);
        add("empfaenger", fc, at(fc, 0, 0.004, 0), up, 0, 0, "band");
        this.autoWireSilent();
        break;
      }
      case "flugzeug": {
        // Hochdecker mit Zugpropeller, Höhen-, Seiten- und Querrudern (Start aus der Hand)
        const fus = add("carbonrohr", null, P3(0, 0, 0), up, 0, 0, "schraube", { dim: [0.65, 0.01, 0.01] });
        const wing = add("tragflaeche", fus, at(fus, 0.08, 0.005, 0), up, 0, Math.PI / 2, "schraube", { dim: [0.8, 0.014, 0.13], color: "#f1eee7" });
        for (const s of [1, -1]) add("ruder", wing, at(wing, 0.3 * s, 0, -0.065), dirOf(wing, 0, 0, -1), 2, 0, "schraube", { dim: [0.16, 0.004, 0.04], color: "#f1eee7" });
        const tail = add("ruder", fus, at(fus, -0.28, 0.005, 0), up, 0, Math.PI / 2, "schraube", { dim: [0.3, 0.004, 0.08], color: "#f1eee7" });
        add("ruder", tail, at(tail, 0, 0.002, 0.02), up, 2, 0, "schraube", { dim: [0.1, 0.004, 0.09], color: "#e2621f" });
        const m = add("brushless", fus, at(fus, 0.325, 0, 0), P3(1, 0, 0));
        add("propgross", m, at(m, 0, 0.015, 0), dirOf(m, 0, 1, 0));
        add("lipo", fus, at(fus, 0.12, -0.005, 0), down, 3, 0, "band");
        add("empfaenger", fus, at(fus, 0.0, -0.005, 0), down, 3, 0, "band");
        this.autoWireSilent();
        break;
      }
      case "leuchte": {
        // Tischleuchte als Produkt: Eichenfuß, Stab, Leinenschirm, Schalter, Schild
        const base = add("brett", null, P3(0, 0, 0), up, 0, 0, "schraube", { dim: [0.16, 0.025, 0.16] });
        const stem = add("leiste", base, at(base, 0.02, 0.0125, -0.02), up, 1, 0, "schraube", { dim: [0.3, 0.016, 0.016], color: "#232323" });
        const led = add("led", stem, at(stem, 0.15, 0, 0), up);
        add("lampenschirm", stem, at(stem, 0.15, 0, 0), up, 0, 0, "kleber");
        const bat = add("akkupack", base, at(base, -0.035, 0.0125, 0.035), up, 0, 0, "band");
        const sw = add("schalter", base, at(base, 0.05, 0.0125, 0.05), up);
        add("schild", base, at(base, 0, 0, 0.08), P3(0, 0, 1), 0, 0, "kleber", { dim: [0.09, 0.003, 0.02], text: "LUMA", color: "#232323" });
        wire(bat, 0, sw, 0);
        wire(sw, 1, led, 0);
        wire(led, 1, bat, 1);
        break;
      }
      case "vase": {
        // Vase auf lackiertem Sockel mit Namensschild
        const base = add("klotz", null, P3(0, 0, 0), up, 0, 0, "schraube", { dim: [0.14, 0.05, 0.14], color: "#2d6a70" });
        add("vase", base, at(base, 0, 0.025, 0), up, 0, 0, "kleber", { color: "#f1eee7" });
        add("schild", base, at(base, 0, 0, 0.07), P3(0, 0, 1), 0, 0, "kleber", { dim: [0.1, 0.003, 0.026], text: "FLORA", color: "#e3b322" });
        break;
      }
    }
    this.history.length = keep;
    this.rebuild();
  }

  private autoWireSilent() {
    const keep = this.history.length;
    this.autoWire();
    this.history.length = keep;
  }

  private moveTree(tree: Set<number>, d: THREE.Vector3) {
    for (const u of tree) {
      const p = this.part(u)!;
      p.pos = V(p.pos).add(d).toArray() as V3;
      if (p.anchor) p.anchor = V(p.anchor).add(d).toArray() as V3;
      if (p.at) p.at = V(p.at).add(d).toArray() as V3;
    }
  }

  select(uid: number | null) {
    this.selected = uid;
    if (this.outline) {
      this.scene.remove(this.outline);
      this.outline.dispose();
      this.outline = null;
    }
    if (uid !== null) {
      const g = this.meshes.get(uid);
      if (g) {
        this.outline = new THREE.BoxHelper(g, 0xf26a21);
        this.scene.add(this.outline);
      }
    }
    const p = uid !== null ? this.part(uid) : undefined;
    if (p) {
      const def = this.defOf(p);
      const leaf = !this.doc.parts.some((q) => q.parent === p.uid);
      this.ev.onSelect?.({ uid: p.uid, def, parent: p.parent, conn: p.conn, kind: p.kind, dim: def.shape.kind === "box" ? def.shape.size : undefined, color: p.color, text: p.text, canResize: !!def.resize && leaf && !!p.at && !!p.nrm });
    } else this.ev.onSelect?.(null);
    this.dirty = true;
  }

  /** ausgewähltes Teil (samt allem, was daran sitzt) um seine Anbauachse drehen */
  rotateSelected(fine = false) {
    const p = this.selected !== null ? this.part(this.selected) : undefined;
    if (!p) return;
    this.snapshot();
    const axis = p.axis ? V(p.axis) : UP.clone();
    const pivot = p.anchor ? V(p.anchor) : V(p.pos);
    const ang = fine ? Math.PI / 12 : Math.PI / 2;
    const r = new THREE.Quaternion().setFromAxisAngle(axis, ang);
    for (const u of this.subtree(p.uid)) {
      const q = this.part(u)!;
      q.pos = V(q.pos).sub(pivot).applyQuaternion(r).add(pivot).toArray() as V3;
      q.quat = r.clone().multiply(Q(q.quat)).toArray() as [number, number, number, number];
      if (q.uid !== p.uid) {
        if (q.anchor) q.anchor = V(q.anchor).sub(pivot).applyQuaternion(r).add(pivot).toArray() as V3;
        if (q.axis) q.axis = V(q.axis).applyQuaternion(r).toArray() as V3;
        if (q.at) q.at = V(q.at).sub(pivot).applyQuaternion(r).add(pivot).toArray() as V3;
        if (q.nrm) q.nrm = V(q.nrm).applyQuaternion(r).toArray() as V3;
      }
    }
    if (p.turn !== undefined) p.turn += ang;
    const keep = p.uid;
    this.rebuild();
    this.select(keep);
  }

  /** Verbindung zum Teil darunter lösen: die Gruppe liegt danach daneben auf der Werkbank */
  detachSelected() {
    const p = this.selected !== null ? this.part(this.selected) : undefined;
    if (!p || p.parent === null) return;
    this.snapshot();
    const tree = this.subtree(p.uid);
    p.parent = null;
    p.conn = p.kind = undefined;
    p.anchor = p.axis = undefined;
    p.at = p.nrm = undefined;
    const others = new THREE.Box3();
    const mine = new THREE.Box3();
    for (const q of this.doc.parts) {
      const g = this.meshes.get(q.uid);
      if (!g) continue;
      (tree.has(q.uid) ? mine : others).expandByObject(g);
    }
    let lo = Infinity;
    for (const u of tree) {
      const q = this.part(u)!;
      lo = Math.min(lo, lowest(this.defOf(q), V(q.pos), Q(q.quat)));
    }
    const dx = others.isEmpty() ? 0 : others.max.x - mine.min.x + 0.08;
    this.moveTree(tree, new THREE.Vector3(dx, -lo, 0));
    const keep = p.uid;
    this.rebuild();
    this.select(keep);
  }

  /** Teil samt allem, was daran sitzt, entfernen */
  removeSelected() {
    if (this.selected === null) return;
    this.snapshot();
    const tree = this.subtree(this.selected);
    this.doc.parts = this.doc.parts.filter((p) => !tree.has(p.uid));
    this.doc.wires = this.doc.wires.filter((w) => !tree.has(w.a.uid) && !tree.has(w.b.uid));
    this.select(null);
    this.rebuild();
  }

  setConn(c: Conn) {
    this.conn = c;
  }

  /** Verbindung des ausgewählten Teils ändern (Schraube statt Klebeband …) */
  setSelectedConn(c: Conn) {
    const p = this.selected !== null ? this.part(this.selected) : undefined;
    if (!p || p.parent === null || p.kind !== "fix") return;
    this.snapshot();
    p.conn = c;
    this.save();
    this.emitChange();
    this.select(p.uid);
  }

  /** Farbe oder Schrift des ausgewählten Teils ändern */
  setSelectedLook(look: Look) {
    const p = this.selected !== null ? this.part(this.selected) : undefined;
    if (!p) return;
    const def = this.defOf(p);
    this.snapshot();
    if ("color" in look && def.paint) p.color = look.color || undefined;
    if ("text" in look && def.text) p.text = look.text ?? "";
    const keep = p.uid;
    this.rebuild();
    this.select(keep);
  }

  /** ausgewähltes Teil neu zuschneiden: die Anbaufläche bleibt, wo sie ist */
  resizeSelected(dim: V3) {
    const p = this.selected !== null ? this.part(this.selected) : undefined;
    if (!p || !p.at || !p.nrm || this.doc.parts.some((q) => q.parent === p.uid)) return false;
    const def = defFor(p.id, dim);
    if (!def || !def.resize) return false;
    const { pos, quat, ok } = this.poseFor(def, p.face ?? 0, p.turn ?? 0, V(p.at), V(p.nrm), p.uid);
    if (!ok) return false;
    this.snapshot();
    p.pos = pos.toArray() as V3;
    p.quat = quat.toArray() as [number, number, number, number];
    p.dim = def.shape.kind === "box" ? (def.shape.size.slice() as V3) : undefined;
    this.liftTree(this.rootOf(p.uid));
    const keep = p.uid;
    this.rebuild();
    this.select(keep);
    return true;
  }

  /** Explosionsansicht: Teile rücken auseinander (Zerlegen), noch einmal = zusammensetzen */
  toggleExplode() {
    this.stopTest();
    this.explodeTarget = this.explodeTarget > 0.5 ? 0 : 1;
    this.setGhost(null);
    this.dirty = true;
    return this.explodeTarget > 0.5;
  }
  get isExploded() {
    return this.explodeTarget > 0.5;
  }

  private explodeOffsets() {
    const out = new Map<number, THREE.Vector3>();
    const depth = (p: Placed): number => (p.parent === null ? 0 : 1 + depth(this.part(p.parent)!));
    const centers = new Map<number, THREE.Vector3>();
    for (const p of this.doc.parts) {
      const r = this.rootOf(p.uid);
      if (!centers.has(r)) {
        const c = new THREE.Vector3();
        const t = this.subtree(r);
        t.forEach((u) => c.add(V(this.part(u)!.pos)));
        centers.set(r, c.divideScalar(t.size));
      }
    }
    for (const p of this.doc.parts) {
      const d = depth(p);
      if (!d) {
        out.set(p.uid, new THREE.Vector3());
        continue;
      }
      const dir = p.axis ? V(p.axis) : V(p.pos).sub(centers.get(this.rootOf(p.uid))!).normalize();
      if (dir.lengthSq() < 1e-6) dir.copy(UP);
      out.set(p.uid, dir.multiplyScalar(0.05 + 0.07 * d));
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // Kabel
  // -------------------------------------------------------------------------

  private termPos(e: WireEnd, live = true) {
    const p = this.part(e.uid);
    const def = p ? this.defOf(p) : undefined;
    if (!p || !def?.terminals) return null;
    const g = this.meshes.get(e.uid);
    const pos = live && g ? g.position : V(p.pos);
    const quat = live && g ? g.quaternion : Q(p.quat);
    return new THREE.Vector3(...def.terminals[e.t]).applyQuaternion(quat).add(pos);
  }

  private wireMeshes(target: THREE.Group, live = true) {
    for (const w of this.doc.wires) {
      const a = this.termPos(w.a, live);
      const b = this.termPos(w.b, live);
      if (!a || !b) continue;
      const len = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y += Math.min(0.06, 0.03 + len * 0.15);
      const curve = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).setY(mid.y * 0.8 + a.y * 0.2), mid, b.clone().lerp(mid, 0.5).setY(mid.y * 0.8 + b.y * 0.2), b]);
      const red = w.a.t === 0 || w.b.t === 0;
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.0018, 6), red ? this.mats.red : this.mats.black);
      m.castShadow = true;
      target.add(m);
    }
  }

  private drawWires() {
    this.wireGroup.children.forEach((c) => (c as THREE.Mesh).geometry.dispose());
    this.wireGroup.clear();
    this.wireMeshes(this.wireGroup);
    this.dirty = true;
  }

  private drawTerminals() {
    this.termGroup.clear();
    if (this.mode !== "kabel") return;
    for (const p of this.doc.parts) {
      const def = this.defOf(p);
      if (!def.terminals) continue;
      for (const t of [0, 1] as const) {
        const pos = this.termPos({ uid: p.uid, t });
        if (!pos) continue;
        const on = this.wireStart?.uid === p.uid && this.wireStart.t === t;
        const s = new THREE.Mesh(new THREE.SphereGeometry(on ? 0.007 : 0.005, 12, 8), new THREE.MeshBasicMaterial({ color: t === 0 ? "#d2442f" : "#1d1d1d", depthTest: false }));
        s.position.copy(pos);
        s.renderOrder = 10;
        s.userData.term = { uid: p.uid, t };
        this.termGroup.add(s);
      }
    }
    this.dirty = true;
  }

  private clickWire() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    let end: WireEnd | null = null;
    const th = this.raycaster.intersectObjects(this.termGroup.children, false)[0];
    if (th) end = th.object.userData.term as WireEnd;
    else {
      const hit = this.raycast(this.pointer, false);
      if (hit?.uid != null) {
        const def = this.defOf(this.part(hit.uid)!);
        if (def.terminals) {
          const d0 = this.termPos({ uid: hit.uid, t: 0 })!.distanceTo(hit.point);
          const d1 = this.termPos({ uid: hit.uid, t: 1 })!.distanceTo(hit.point);
          end = { uid: hit.uid, t: d0 <= d1 ? 0 : 1 };
        }
      }
    }
    if (!end) {
      this.wireStart = null;
      this.drawTerminals();
      return;
    }
    if (!this.wireStart) {
      this.wireStart = end;
      this.ev.onHint?.("kabelZiel");
    } else {
      const a = this.wireStart;
      this.wireStart = null;
      this.ev.onHint?.(null);
      if (a.uid !== end.uid || a.t !== end.t) {
        const same = (x: Wire) => (x.a.uid === a.uid && x.a.t === a.t && x.b.uid === end!.uid && x.b.t === end!.t) || (x.b.uid === a.uid && x.b.t === a.t && x.a.uid === end!.uid && x.a.t === end!.t);
        this.snapshot();
        if (this.doc.wires.some(same)) this.doc.wires = this.doc.wires.filter((x) => !same(x));
        else this.doc.wires.push({ a, b: end });
        this.drawWires();
        this.save();
        this.emitChange();
      }
    }
    this.drawTerminals();
  }

  // -------------------------------------------------------------------------
  // Prüfen
  // -------------------------------------------------------------------------

  private circuit(): CircuitResult {
    return analyse(
      this.doc.parts
        .filter((p) => this.defOf(p).elec)
        .map((p) => {
          const def = this.defOf(p);
          const up = new THREE.Vector3(0, 1, 0).applyQuaternion(Q(p.quat));
          return { uid: p.uid, def, lit: up.y > 0.5 };
        }),
      this.doc.wires,
    );
  }

  private applyLit() {
    // Licht in den Raum werfen nur Lampen (höchstens zwei); Scheinwerfer und Rücklichter leuchten nur selbst
    let lamps = 0;
    this.meshes.forEach((g, uid) => {
      const on = this.lit.has(uid);
      const p = this.part(uid);
      const own = p ? this.defOf(p).glow : undefined;
      const glow = own ?? "#ff9f3a";
      g.traverse((o) => {
        if (!o.userData.bulb) return;
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (o.userData.base === undefined) o.userData.base = "#" + m.color.getHexString();
        m.emissive.set(on ? glow : "#000000");
        m.emissiveIntensity = on ? (own ? 1.1 : 1.6) : 0;
        m.color.set(on ? glow : (o.userData.base as string));
      });
      const old = g.getObjectByName("glow");
      if (old) g.remove(old);
      if (on && !own && lamps++ < 2) {
        const l = new THREE.PointLight("#ffb860", 1.2, 1.4, 2);
        l.name = "glow";
        l.position.set(0, 0.04, 0);
        g.add(l);
      }
    });
  }

  get testing() {
    return this.sim !== null || this.simKind !== null;
  }
  get running() {
    return this.simKind !== null;
  }

  /** Knüppel setzen (Tasten, Touch) */
  setControl(c: Partial<Control>) {
    Object.assign(this.control, c);
  }

  async runTest(kind: TestKind): Promise<TestReport> {
    this.stopTest();
    this.setGhost(null);
    this.select(null);
    this.explodeTarget = 0;
    this.exploded = 0;
    const names: Record<number, string> = {};
    for (const p of this.doc.parts) names[p.uid] = this.names(this.defOf(p));
    if (!this.doc.parts.length) return { kind, ok: false, data: { empty: true } };
    const R = await physics();
    if (this.disposed) return { kind, ok: false, data: {} };
    const field = FIELD_TESTS.includes(kind);
    const circuit = this.circuit();
    const motors = new Map<number, { volt: number; dir: 1 | -1 }>();
    this.lit.clear();
    if (kind === "strom" || field)
      for (const l of circuit.loads) {
        if (!l.on) continue;
        const def = this.defOf(this.part(l.uid)!);
        if (def.elec!.kind === "motor") motors.set(l.uid, { volt: l.volt, dir: l.dir });
        else this.lit.add(l.uid);
      }
    this.applyLit();
    const defs = new Map(this.doc.parts.map((p) => [p.uid, this.defOf(p)]));
    const remote = this.doc.parts.some((p) => defs.get(p.uid)!.role === "receiver");

    // Ausgangslage je Prüfung: auf dem Testgelände zur Startlinie gedreht (Fahrtrichtung +x)
    const box = new THREE.Box3();
    this.meshes.forEach((g) => box.expandByObject(g));
    const c = box.getCenter(new THREE.Vector3());
    const xf = { q: new THREE.Quaternion(), c: new THREE.Vector3(), lift: new THREE.Vector3() };
    let water: { level: number; x0: number; x1: number; z0: number; z1: number } | undefined;
    const rawLinks: SimLink[] = this.doc.parts
      .filter((p) => p.parent !== null && p.anchor && p.axis)
      .map((p) => ({ a: p.uid, b: p.parent!, kind: p.kind ?? "fix", conn: p.conn ?? "schraube", anchor: V(p.anchor), axis: V(p.axis), joint: UP.clone().applyQuaternion(Q(p.quat)) }));
    // Flugzeug: Propeller, die waagerecht ziehen
    const pull = new THREE.Vector3();
    for (const l of rawLinks) if (l.kind === "spin" && defs.get(l.a)!.thrust && motors.has(l.b) && Math.abs(l.axis.y) < 0.5) pull.add(l.axis);
    pull.y = 0;
    const wheels = rawLinks.filter((l) => l.kind === "spin" && !defs.get(l.a)!.thrust).length;
    const plane = pull.lengthSq() > 1e-6;
    let level = 0;
    let launch: THREE.Vector3 | null = null;
    if (field) {
      const f = plane ? pull.clone().normalize() : (wheelForward(rawLinks, defs, motors) ?? new THREE.Vector3(1, 0, 0));
      xf.q.setFromUnitVectors(f, new THREE.Vector3(1, 0, 0));
      xf.c.set(c.x, 0, c.z);
      if (plane && !wheels) {
        // Start aus der Hand: in Schulterhöhe mit Schwung
        xf.lift.set(0, 1.4, 0);
        launch = new THREE.Vector3(7.5, 0.4, 0);
        level = remote ? 0.55 : 1;
      }
      this.showField(true);
    }
    if (kind === "fallen") xf.lift.set(0, 1.0, 0);
    if (kind === "wasser") {
      water = { level: 0.3, x0: c.x - 0.55, x1: c.x + 0.55, z0: c.z - 0.35, z1: c.z + 0.35 };
      xf.lift.set(0, water.level - box.min.y, 0);
      this.showTank(water);
    }
    const P = (v: THREE.Vector3) => v.clone().sub(xf.c).applyQuaternion(xf.q).add(xf.lift);
    const parts: SimPart[] = this.doc.parts.map((p) => ({ uid: p.uid, def: defs.get(p.uid)!, pos: P(V(p.pos)), quat: xf.q.clone().multiply(Q(p.quat)) }));
    const links: SimLink[] = rawLinks.map((l) => ({ ...l, anchor: P(l.anchor), axis: l.axis.clone().applyQuaternion(xf.q), joint: l.joint!.clone().applyQuaternion(xf.q) }));
    this.simStart.clear();
    for (const p of parts) this.simStart.set(p.uid, { pos: p.pos.clone(), quat: p.quat.clone() });
    Object.assign(this.control, { throttle: 0, steer: 0, pitch: 0, roll: 0, yaw: 0 });
    this.sim = new Sim(R, parts, links, {
      water,
      motors,
      breakable: kind === "fallen",
      brake: kind === "stehen",
      rolling: kind === "rollen" ? 0.12 : field ? 0.05 : 0.6,
      field,
      remote: field && remote,
      control: this.control,
      forward: field ? new THREE.Vector3(1, 0, 0) : undefined,
      level,
    });
    if (launch) this.sim.push(launch);
    this.orbitHome = { target: this.orbit.target.clone(), r: this.orbit.r, theta: this.orbit.theta, phi: this.orbit.phi };
    if (field) {
      const size = box.getSize(new THREE.Vector3()).length();
      this.orbit.r = THREE.MathUtils.clamp(size * 3.2, 1.1, 4);
      this.orbit.phi = 1.18;
      this.orbit.theta = -Math.PI / 2;
      this.orbit.target.copy(P(c));
      const tel = this.sim.telemetry();
      this.run = { path: 0, last: tel.com.clone(), maxSpeed: 0, air: 0, maxH: 0, crash: false, airAgo: 9, low: 0, frames: 0, h0: this.lowPoint() };
    }
    this.simKind = kind;
    if (kind === "rollen") {
      const ax = new THREE.Vector3();
      for (const l of links) if (l.kind === "spin") ax.add(l.axis.clone().multiplyScalar(Math.sign(l.axis.x + l.axis.z + 1e-6)));
      const dir = ax.lengthSq() > 1e-6 ? new THREE.Vector3(-ax.z, 0, ax.x).normalize() : new THREE.Vector3(1, 0, 0);
      if (dir.x < 0) dir.negate();
      this.sim.push(dir.multiplyScalar(0.8));
    }
    this.simEnd = { stehen: 3, rollen: 4, strom: 4, fallen: 3, wasser: 6, fahren: 180, fliegen: 180 }[kind];
    return new Promise<TestReport>((res) => {
      this.simDone = (r) => res({ ...r, data: { ...r.data, names, circuit: kind === "strom" ? circuit : r.data.circuit } });
    });
  }

  /** tiefster Punkt des Aufbaus jetzt (Simulation) */
  private lowPoint() {
    if (!this.sim) return 0;
    let lo = Infinity;
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    for (const p of this.doc.parts) {
      this.sim.pose(p.uid, pos, quat);
      lo = Math.min(lo, lowest(this.defOf(p), pos, quat));
    }
    return lo;
  }

  /** Fahrt oder Flug beenden: Bericht erstellen, Aufbau bleibt stehen */
  finishRun() {
    if (this.sim && this.simKind && FIELD_TESTS.includes(this.simKind)) this.finishTest();
  }

  private finishTest() {
    const sim = this.sim;
    const kind = this.simKind;
    if (!sim || !kind) return;
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    let moved = 0;
    let tilt = 0;
    let fell = 0;
    const c0 = new THREE.Vector3();
    const c1 = new THREE.Vector3();
    let hi = -Infinity;
    for (const p of this.doc.parts) {
      const s = this.simStart.get(p.uid)!;
      sim.pose(p.uid, pos, quat);
      c0.add(s.pos);
      c1.add(pos);
      moved = Math.max(moved, pos.distanceTo(s.pos));
      if (p.kind !== "spin") tilt = Math.max(tilt, 2 * Math.acos(Math.min(1, Math.abs(quat.dot(s.quat)))) * (180 / Math.PI));
      if (pos.y < -0.08) fell++;
      hi = Math.max(hi, pos.y + shapeHalf(this.defOf(p).shape)[1]);
    }
    const n = this.doc.parts.length;
    c0.divideScalar(n);
    c1.divideScalar(n);
    const distance = Math.hypot(c1.x - c0.x, c1.z - c0.z);
    const wheels = this.doc.parts.filter((p) => p.kind === "spin" && !PART.get(p.id)?.thrust).length;
    const nm = (u: number) => this.names(this.defOf(this.part(u)!));
    const remote = this.doc.parts.some((p) => PART.get(p.id)?.role === "receiver");
    let r: TestReport;
    switch (kind) {
      case "stehen":
        r = { kind, ok: moved < 0.03 && tilt < 12 && fell === 0, data: { moved, tilt, fell } };
        break;
      case "rollen":
        r = { kind, ok: wheels > 0 && distance > 0.3, data: { distance, wheels, tilt } };
        break;
      case "strom": {
        const cc = this.circuit();
        r = { kind, ok: cc.loads.some((l) => l.on) && !cc.shorts.length, data: { distance } };
        break;
      }
      case "fallen": {
        const broken = sim.broken.map((l) => ({ a: nm(l.a), b: nm(l.b), conn: l.kind === "spin" ? ("achse" as const) : l.conn }));
        r = { kind, ok: broken.length === 0, data: { broken, peak: sim.peakForce, tilt } };
        break;
      }
      case "wasser": {
        const level = 0.3;
        const floats = hi > level + 0.005;
        r = { kind, ok: floats && tilt < 35, data: { floats, freeboard: Math.max(0, hi - level), tilt } };
        break;
      }
      case "fahren": {
        const tel = sim.telemetry();
        const overturned = tel.up.y < 0.3;
        let cones = 0;
        FIELD.cones.forEach(([x, z], i) => {
          if (sim.conePose(i, pos, quat) && Math.hypot(pos.x - x, pos.z - z) > 0.08) cones++;
        });
        r = {
          kind,
          ok: this.run.path > 2 && !overturned,
          data: { distance: this.run.path, maxSpeed: this.run.maxSpeed, time: sim.time, overturned, cones, remote, steer: sim.hasSteer, drive: sim.hasDrive, wheels },
        };
        break;
      }
      case "fliegen": {
        const fcPart = this.doc.parts.some((p) => PART.get(p.id)?.role === "flightctl");
        r = {
          kind,
          ok: this.run.air >= 2 && this.run.maxH >= 0.5 && !this.run.crash,
          data: {
            airTime: this.run.air,
            maxHeight: this.run.maxH,
            distance: this.run.path,
            crash: this.run.crash,
            time: sim.time,
            remote,
            rotors: sim.rotorCount,
            flightCtl: sim.hasFlightCtl,
            fcNeedsRemote: fcPart && !remote,
            lift: sim.liftParts,
            balloons: this.doc.parts.filter((p) => PART.get(p.id)?.gas).length,
          },
        };
        break;
      }
    }
    this.doc.tests = { ...(this.doc.tests ?? {}), [kind]: r.ok };
    this.save();
    const done = this.simDone;
    this.simDone = null;
    this.simKind = null;
    done?.(r);
  }

  /** Prüfung beenden: alles zurück an seinen Platz */
  stopTest() {
    if (this.sim) {
      this.sim.dispose();
      this.sim = null;
    }
    if (this.simDone) {
      const d = this.simDone;
      this.simDone = null;
      d({ kind: this.simKind ?? "stehen", ok: false, data: {} });
    }
    this.simKind = null;
    if (this.orbitHome) {
      this.orbit.target.copy(this.orbitHome.target);
      this.orbit.r = this.orbitHome.r;
      this.orbit.theta = this.orbitHome.theta;
      this.orbit.phi = this.orbitHome.phi;
      this.orbitHome = null;
    }
    if (this.tank) {
      this.scene.remove(this.tank);
      this.tank = null;
    }
    this.showField(false);
    for (const p of this.doc.parts) {
      const g = this.meshes.get(p.uid);
      if (!g) continue;
      g.position.set(...p.pos);
      g.quaternion.set(...p.quat);
    }
    this.lit.clear();
    this.applyLit();
    this.drawWires();
    this.drawTerminals();
    this.dirty = true;
  }

  private showTank(w: { level: number; x0: number; x1: number; z0: number; z1: number }) {
    const g = new THREE.Group();
    const glass = new THREE.MeshPhysicalMaterial({ color: "#dfeff2", roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false });
    const water = new THREE.MeshPhysicalMaterial({ color: "#5e8fa0", roughness: 0.1, transparent: true, opacity: 0.42, depthWrite: false });
    const W = w.x1 - w.x0;
    const D = w.z1 - w.z0;
    const H = w.level + 0.15;
    const cx = (w.x0 + w.x1) / 2;
    const cz = (w.z0 + w.z1) / 2;
    for (const [x, z, sx, sz] of [
      [w.x0, cz, 0.006, D],
      [w.x1, cz, 0.006, D],
      [cx, w.z0, W, 0.006],
      [cx, w.z1, W, 0.006],
    ] as [number, number, number, number][]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, H, sz), glass);
      m.position.set(x, H / 2, z);
      g.add(m);
    }
    const wv = new THREE.Mesh(new THREE.BoxGeometry(W - 0.01, w.level, D - 0.01), water);
    wv.position.set(cx, w.level / 2, cz);
    wv.renderOrder = 5;
    g.add(wv);
    this.tank = g;
    this.scene.add(g);
  }

  // -------------------------------------------------------------------------
  // Testgelände im Hof
  // -------------------------------------------------------------------------

  private buildField() {
    const g = new THREE.Group();
    const tl = new THREE.TextureLoader();
    const conc = tl.load("/situation-rooms/tex/concrete-c.webp", () => (this.dirty = true));
    conc.colorSpace = THREE.SRGBColorSpace;
    conc.wrapS = conc.wrapT = THREE.RepeatWrapping;
    conc.repeat.set(100, 100);
    conc.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: conc, color: "#bdb8b0", roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    g.add(ground);
    // Markierungen: Startlinie, Fahrbahnränder, Mittellinie, Landefeld
    const paint = new THREE.MeshStandardMaterial({ color: "#ece8de", roughness: 0.8 });
    const yellow = new THREE.MeshStandardMaterial({ color: "#d9b13a", roughness: 0.8 });
    const line = (x0: number, z0: number, x1: number, z1: number, w: number, m: THREE.Material) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const l = new THREE.Mesh(new THREE.PlaneGeometry(len, w), m);
      l.rotation.x = -Math.PI / 2;
      l.rotation.z = -Math.atan2(z1 - z0, x1 - x0);
      l.position.set((x0 + x1) / 2, 0.0015, (z0 + z1) / 2);
      l.receiveShadow = true;
      g.add(l);
    };
    line(-0.05, -0.8, -0.05, 0.8, 0.06, paint);
    line(-2, 0.8, 40, 0.8, 0.05, paint);
    line(-2, -0.8, 40, -0.8, 0.05, paint);
    for (let x = 1; x < 40; x += 1.5) line(x, 0, x + 0.7, 0, 0.04, yellow);
    for (const [x0, z0, x1, z1] of [
      [-3.2, -2.4, -1.6, -2.4],
      [-3.2, -0.8, -1.6, -0.8],
      [-3.2, -2.4, -3.2, -0.8],
      [-1.6, -2.4, -1.6, -0.8],
    ])
      line(x0, z0, x1, z1, 0.05, yellow);
    // Rampe aus Sperrholz
    const ply = new THREE.MeshStandardMaterial({ map: ((this.mats.plywood as THREE.MeshStandardMaterial).map as THREE.Texture).clone(), roughness: 0.75 });
    (ply.map as THREE.Texture).repeat.set(2.5, 2);
    (ply.map as THREE.Texture).needsUpdate = true;
    const ang = Math.atan2(0.2, 1.0);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.018, 0.8), ply);
    ramp.position.set(...FIELD.ramp);
    ramp.rotation.z = ang;
    ramp.castShadow = ramp.receiveShadow = true;
    g.add(ramp);
    const sup = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.8), ply);
    sup.position.set(FIELD.ramp[0] + 0.5, 0.1, 0);
    sup.castShadow = true;
    g.add(sup);
    // Pylonen (die Physik bewegt sie)
    const orange = new THREE.MeshStandardMaterial({ color: "#e0561e", roughness: 0.55 });
    const white = new THREE.MeshStandardMaterial({ color: "#f0ede6", roughness: 0.5 });
    const black = new THREE.MeshStandardMaterial({ color: "#222", roughness: 0.8 });
    this.coneMeshes = FIELD.cones.map(() => {
      const c = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.055, 0.15, 24), orange);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0255, 0.0335, 0.03, 24), white);
      band.position.y = 0.01;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.008, 0.12), black);
      base.position.y = -0.071;
      for (const m of [body, band, base]) {
        m.castShadow = true;
        c.add(m);
      }
      g.add(c);
      return c;
    });
    // Speicherwände um den Hof
    const brick = tl.load("/situation-rooms/tex/redbrick-c.webp", () => (this.dirty = true));
    brick.colorSpace = THREE.SRGBColorSpace;
    brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
    brick.repeat.set(40, 6);
    const bm = new THREE.MeshStandardMaterial({ map: brick, color: "#cfc3ba", roughness: 0.95 });
    for (const [x, z, ry, w] of [
      [20, -16, 0, 90],
      [20, 16, Math.PI, 90],
      [-12, 0, Math.PI / 2, 32],
    ] as [number, number, number, number][]) {
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(w, 12), bm);
      wl.position.set(x, 6, z);
      wl.rotation.y = ry;
      g.add(wl);
    }
    g.visible = false;
    this.scene.add(g);
    this.field = g;
  }

  private showField(on: boolean) {
    if (on && !this.field) this.buildField();
    if (!this.field) return;
    this.field.visible = on;
    this.benchGroup.visible = !on;
    this.scene.background = new THREE.Color(on ? "#c7d1d8" : "#d8d0c4");
    this.scene.fog = on ? new THREE.Fog("#c7d1d8", 30, 140) : null;
    this.camera.far = on ? 300 : 40;
    this.camera.updateProjectionMatrix();
    const sc = this.sun.shadow.camera;
    const e = on ? 4 : 1.6;
    sc.left = -e;
    sc.right = e;
    sc.top = e;
    sc.bottom = -e;
    sc.updateProjectionMatrix();
    if (!on) {
      this.sun.position.set(-1.2, 2.6, 1.6);
      this.sun.target.position.set(0, 0, 0);
      this.sun.target.updateMatrixWorld();
    }
    if (on)
      this.coneMeshes.forEach((m, i) => {
        m.position.set(FIELD.cones[i][0], 0.075, FIELD.cones[i][1]);
        m.quaternion.identity();
      });
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Vorschaubild, Foto und Download
  // -------------------------------------------------------------------------

  private readPixels(scene: THREE.Scene, cam: THREE.Camera, w: number, h: number) {
    const r = this.renderer;
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    r.setRenderTarget(rt);
    r.render(scene, cam);
    const buf = new Uint8Array(w * h * 4);
    r.readRenderTargetPixels(rt, 0, 0, w, h, buf);
    r.setRenderTarget(null);
    rt.dispose();
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    ctx.putImageData(img, 0, 0);
    this.dirty = true;
    return c;
  }

  thumbnail(def: PartDef, size = 160) {
    const scene = new THREE.Scene();
    scene.environment = this.scene.environment;
    scene.environmentIntensity = 0.8;
    scene.background = new THREE.Color("#f3eee6");
    scene.add(new THREE.HemisphereLight("#ffffff", "#6a5a4a", 1.4));
    const l = new THREE.DirectionalLight("#ffffff", 1.6);
    l.position.set(1, 2, 1.5);
    scene.add(l);
    const g = buildPart(def, this.mats);
    scene.add(g);
    const b = new THREE.Box3().setFromObject(g);
    const sz = b.getSize(new THREE.Vector3()).length();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.001, 10);
    const d = (sz / (2 * Math.tan((15 * Math.PI) / 180))) * 1.05;
    cam.position.set(d * 0.62, d * 0.55, d * 0.56).add(b.getCenter(new THREE.Vector3()));
    cam.lookAt(b.getCenter(new THREE.Vector3()));
    return this.readPixels(scene, cam, size, size).toDataURL("image/png");
  }

  /** der Aufbau in Ruhelage als eigenes Objekt (Mitte über dem Ursprung, Unterkante auf 0) */
  private exportObject() {
    const root = new THREE.Group();
    root.name = this.doc.product?.name || "Lenguini";
    for (const p of this.doc.parts) {
      const def = this.defOf(p);
      const g = buildPart(def, this.mats, { color: p.color, text: p.text });
      g.position.set(...p.pos);
      g.quaternion.set(...p.quat);
      g.name = `${p.uid} ${this.names(def)}`;
      root.add(g);
    }
    const wires = new THREE.Group();
    wires.name = "Kabel";
    this.wireMeshes(wires, false);
    if (wires.children.length) root.add(wires);
    root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(root);
    const c = b.getCenter(new THREE.Vector3());
    root.children.forEach((ch) => ch.position.sub(new THREE.Vector3(c.x, b.min.y, c.z)));
    root.updateMatrixWorld(true);
    return root;
  }

  /** 3D-Modell (glTF binär, Meter) – öffnet in Blender, Windows-3D-Viewer, im Browser */
  async exportGLB(): Promise<Blob> {
    const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
    const out = await new GLTFExporter().parseAsync(this.exportObject(), { binary: true });
    return new Blob([out as ArrayBuffer], { type: "model/gltf-binary" });
  }

  /** Druckdatei für den 3D-Drucker (STL, Millimeter) */
  async exportSTL(): Promise<Blob> {
    const { STLExporter } = await import("three/examples/jsm/exporters/STLExporter.js");
    const wrap = new THREE.Group();
    wrap.scale.setScalar(1000);
    wrap.add(this.exportObject());
    wrap.updateMatrixWorld(true);
    const dv = new STLExporter().parse(wrap, { binary: true }) as unknown as DataView;
    return new Blob([dv.buffer as ArrayBuffer], { type: "model/stl" });
  }

  /** Produktfoto vor hellem Hintergrund (Leinwand) */
  photo(w = 1600, h = 1200) {
    const scene = new THREE.Scene();
    scene.environment = this.scene.environment;
    scene.environmentIntensity = 0.7;
    scene.background = new THREE.Color("#efebe4");
    scene.add(new THREE.HemisphereLight("#ffffff", "#8a7a6a", 1.0));
    const obj = this.exportObject();
    scene.add(obj);
    const b = new THREE.Box3().setFromObject(obj);
    const sphere = b.getBoundingSphere(new THREE.Sphere());
    const R = Math.max(sphere.radius, 0.03);
    const key = new THREE.DirectionalLight("#fff6ea", 2.2);
    key.position.set(-1.4 * R * 4, 2.6 * R * 4, 1.8 * R * 4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -R * 2.2;
    sc.right = sc.top = R * 2.2;
    sc.near = 0.01;
    sc.far = R * 20;
    key.shadow.radius = 6;
    key.shadow.bias = -0.0003;
    key.target.position.copy(sphere.center);
    scene.add(key, key.target);
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = true;
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(R * 40, R * 40), new THREE.ShadowMaterial({ opacity: 0.18 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const cam = new THREE.PerspectiveCamera(30, w / h, R * 0.02, R * 60);
    const d = (R / Math.sin((15 * Math.PI) / 180)) * 1.08;
    cam.position.set(Math.sin(0.62) * Math.sin(1.08) * d, Math.cos(1.08) * d, Math.cos(0.62) * Math.sin(1.08) * d).add(sphere.center);
    cam.lookAt(sphere.center);
    return this.readPixels(scene, cam, w, h);
  }

  // -------------------------------------------------------------------------
  // Schleife, Kamera, Eingaben
  // -------------------------------------------------------------------------

  private telTick = 0;

  private frame = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    if (Math.abs(this.exploded - this.explodeTarget) > 1e-3) {
      this.exploded += Math.sign(this.explodeTarget - this.exploded) * Math.min(Math.abs(this.explodeTarget - this.exploded), 1 / 27);
      const off = this.explodeOffsets();
      const k = ease(this.exploded);
      for (const p of this.doc.parts) {
        const g = this.meshes.get(p.uid);
        if (g) g.position.set(...p.pos).addScaledVector(off.get(p.uid) ?? new THREE.Vector3(), k);
      }
      this.drawWires();
      this.outline?.update();
      this.dirty = true;
    }
    if (this.sim && this.simKind) {
      const field = FIELD_TESTS.includes(this.simKind);
      this.sim.step(1 / 60);
      for (const p of this.doc.parts) {
        const g = this.meshes.get(p.uid);
        if (g) this.sim.pose(p.uid, g.position, g.quaternion);
      }
      if (field) {
        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        this.coneMeshes.forEach((m, i) => {
          if (this.sim!.conePose(i, pos, quat)) {
            m.position.copy(pos);
            m.quaternion.copy(quat);
          }
        });
        this.trackRun();
      }
      this.drawWires();
      // die Kamera folgt dem Aufbau – im Gelände von hinten
      const tel = this.sim.telemetry();
      const c = field ? tel.com : new THREE.Vector3();
      if (!field) {
        this.meshes.forEach((g) => c.add(g.position));
        c.divideScalar(Math.max(1, this.meshes.size));
        c.y = Math.max(0.06, c.y);
      }
      this.orbit.target.lerp(c, field ? 0.12 : 0.06);
      if (field) {
        const f = new THREE.Vector3(1, 0, 0).applyQuaternion(this.mainQuat());
        f.y = 0;
        if (f.lengthSq() > 0.05 && performance.now() - this.userTurned > 2500) {
          const want = Math.atan2(-f.x, -f.z);
          let dth = want - this.orbit.theta;
          dth = Math.atan2(Math.sin(dth), Math.cos(dth));
          this.orbit.theta += dth * 0.04;
        }
        this.sun.position.copy(this.orbit.target).add(new THREE.Vector3(-1.5, 3.2, 2.0));
        this.sun.target.position.copy(this.orbit.target);
        this.sun.target.updateMatrixWorld();
        if (++this.telTick % 4 === 0)
          this.ev.onTelemetry?.({ speed: tel.speed, height: Math.max(0, this.run.low), level: tel.level, time: this.sim.time, remote: this.doc.parts.some((p) => PART.get(p.id)?.role === "receiver"), flightCtl: this.sim.hasFlightCtl });
      }
      this.dirty = true;
      if (this.sim.time >= this.simEnd) this.finishTest();
    }
    if (!this.dirty) return;
    this.dirty = false;
    const o = this.orbit;
    const c = this.camera;
    c.position.set(o.target.x + o.r * Math.sin(o.phi) * Math.sin(o.theta), o.target.y + o.r * Math.cos(o.phi), o.target.z + o.r * Math.sin(o.phi) * Math.cos(o.theta));
    if (this.field?.visible) c.position.y = Math.max(0.05, c.position.y);
    c.lookAt(o.target);
    this.renderer.render(this.scene, c);
  };

  private mainQuat() {
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    // Lage des schwersten Teils steht für den Aufbau
    let best: Placed | null = null;
    for (const p of this.doc.parts) if (!best || this.defOf(p).mass > this.defOf(best).mass) best = p;
    const s0 = best ? this.simStart.get(best.uid) : undefined;
    if (best && s0 && this.sim) {
      this.sim.pose(best.uid, pos, q);
      q.multiply(s0.quat.clone().invert());
      return q;
    }
    return q;
  }

  /** Messwerte auf dem Testgelände */
  private trackRun() {
    const sim = this.sim!;
    const tel = sim.telemetry();
    const r = this.run;
    r.frames++;
    const d = Math.hypot(tel.com.x - r.last.x, tel.com.z - r.last.z);
    if (d < 1) r.path += d;
    r.last.copy(tel.com);
    if (r.frames > 20) r.maxSpeed = Math.max(r.maxSpeed, tel.ground);
    r.low = this.lowPoint();
    const airborne = r.low > 0.03;
    if (airborne) {
      r.air += 1 / 60;
      r.airAgo = 0;
      r.maxH = Math.max(r.maxH, r.low);
    } else r.airAgo += 1 / 60;
    // Aufprall nach dem Flug: mehr als das 25-Fache des Gewichts gilt als Bruchlandung
    if (r.airAgo < 0.3 && r.air > 0.4 && sim.lastForce > 25 * sim.totalMass * 9.81) r.crash = true;
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private ndc(e: PointerEvent | WheelEvent) {
    const r = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private touches = new Map<number, { x: number; y: number }>();
  private pinch: { d0: number; r0: number } | null = null;
  private get rMax() {
    return this.field?.visible ? 20 : 3.2;
  }

  private onDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.touches.size === 2) {
      const [a, b] = [...this.touches.values()];
      this.pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y), r0: this.orbit.r };
      this.drag = null;
      return;
    }
    this.drag = { x: e.clientX, y: e.clientY, moved: 0, button: e.button, theta: this.orbit.theta, phi: this.orbit.phi };
  };

  private onMove = (e: PointerEvent) => {
    this.pointer.copy(this.ndc(e));
    if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.touches.size === 2) {
      const [a, b] = [...this.touches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.orbit.r = THREE.MathUtils.clamp((this.pinch.r0 * this.pinch.d0) / Math.max(d, 1), 0.35, this.rMax);
      this.dirty = true;
      return;
    }
    const d = this.drag;
    if (d) {
      d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
      if (d.moved > 4 && (d.button === 2 || d.button === 1 || !this.ghostDef || this.mode !== "bauen")) {
        this.orbit.theta = d.theta - (e.clientX - d.x) * 0.006;
        this.orbit.phi = THREE.MathUtils.clamp(d.phi - (e.clientY - d.y) * 0.005, 0.25, 1.52);
        this.userTurned = performance.now();
        this.dirty = true;
        return;
      }
    }
    if (this.ghostDef && !this.testing) this.updateGhost();
  };

  private onUp = (e: PointerEvent) => {
    this.touches.delete(e.pointerId);
    if (this.touches.size < 2) this.pinch = null;
    const d = this.drag;
    this.drag = null;
    if (!d || d.moved > 5 || e.button !== 0) return;
    this.pointer.copy(this.ndc(e));
    if (this.testing) return;
    if (this.mode === "kabel") return this.clickWire();
    if (this.ghostDef) {
      this.updateGhost();
      return this.placeGhost();
    }
    const hit = this.raycast(this.pointer, false);
    this.select(hit?.uid ?? null);
  };

  private onLeave = () => {
    this.pointer.set(9, 9);
    if (this.ghost) {
      this.ghost.visible = false;
      this.ghostPose = null;
      this.dirty = true;
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.orbit.r = THREE.MathUtils.clamp(this.orbit.r * Math.exp(e.deltaY * 0.0012), 0.35, this.rMax);
    this.dirty = true;
  };

  private onContext = (e: Event) => e.preventDefault();

  /** Tasten (vom Panel weitergereicht) */
  key(k: string, shift: boolean) {
    if (k === "r" || k === "R") {
      if (this.ghostDef) this.turnGhost(shift);
      else this.rotateSelected(shift);
    } else if (k === "f" || k === "F") this.nextFace();
    else if (k === "Escape") {
      if (this.testing) this.stopTest();
      else if (this.ghostDef) this.setGhost(null);
      else this.select(null);
    } else if (k === "Delete" || k === "Backspace") this.removeSelected();
  }

  zoom(f: number) {
    this.orbit.r = THREE.MathUtils.clamp(this.orbit.r * f, 0.35, this.rMax);
    this.dirty = true;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.stopTest();
    this.ro.disconnect();
    const c = this.canvas;
    c.removeEventListener("pointerdown", this.onDown);
    c.removeEventListener("pointermove", this.onMove);
    c.removeEventListener("pointerup", this.onUp);
    c.removeEventListener("pointercancel", this.onUp);
    c.removeEventListener("pointerleave", this.onLeave);
    c.removeEventListener("wheel", this.onWheel);
    c.removeEventListener("contextmenu", this.onContext);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        const mm = m.material as THREE.Material | THREE.Material[];
        (Array.isArray(mm) ? mm : [mm]).forEach((x) => x.dispose());
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
