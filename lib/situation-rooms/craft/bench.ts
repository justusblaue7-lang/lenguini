import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { PART, CONN, buildPart, craftMats, shapeHalf, type Conn, type CraftMats, type PartDef, type V3 } from "./parts";
import { analyse, type CircuitResult, type Wire, type WireEnd } from "./circuit";
import { physics, Sim, type SimLink, type SimPart, type TestKind } from "./sim";

/**
 * Die Werkbank in 3D: Teile aus dem Inventar auf eine Fläche setzen (Brett, Rad, Batterie …), mit
 * Schraube, Heißkleber oder Klebeband verbinden, verkabeln, drehen, lösen, zerlegen – und prüfen.
 * Gezeichnet wird nur, wenn sich etwas ändert.
 */

export interface Placed {
  uid: number;
  id: string;
  pos: V3;
  quat: [number, number, number, number];
  /** Teil, auf das es gesetzt wurde (null = liegt auf der Werkbank) */
  parent: number | null;
  conn?: Conn;
  kind?: "fix" | "spin";
  anchor?: V3;
  axis?: V3;
}
export interface BenchDoc {
  v: 1;
  next: number;
  parts: Placed[];
  wires: Wire[];
}
export type Mode = "bauen" | "waehlen" | "kabel";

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
  kind?: "fix" | "spin";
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
  };
}

export interface BenchEvents {
  onChange?: (s: BenchStats, doc: BenchDoc) => void;
  onSelect?: (s: Selection | null) => void;
  onHint?: (h: "ungueltig" | "kabelZiel" | null) => void;
}

const UP = new THREE.Vector3(0, 1, 0);
const STORE = "sr-werkbank-1";
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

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
  for (const u of a.ax) for (const v of b.ax) {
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

export class BenchView {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.01, 40);
  private mats: CraftMats;
  private group = new THREE.Group();
  private meshes = new Map<number, THREE.Group>();
  private doc: BenchDoc = { v: 1, next: 1, parts: [], wires: [] };
  private history: string[] = [];
  private raycaster = new THREE.Raycaster();
  private table: THREE.Mesh;
  private ghost: THREE.Group | null = null;
  private ghostDef: PartDef | null = null;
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
  private orbitHome: THREE.Vector3 | null = null;
  private tank: THREE.Group | null = null;
  private lit = new Set<number>();
  private orbit = { theta: 0.55, phi: 1.0, r: 1.6, target: new THREE.Vector3(0, 0.08, 0) };
  private drag: { x: number; y: number; moved: number; button: number; theta: number; phi: number } | null = null;
  private pointer = new THREE.Vector2(9, 9);
  private dirty = true;
  private raf = 0;
  private disposed = false;
  private ro: ResizeObserver;
  private outline: THREE.BoxHelper | null = null;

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
    sc.far = 6;
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.01;
    this.scene.add(hemi, sun);
    // Werkbank mit Schneidematte, dahinter die Ziegelwand der Halle
    const bench = new THREE.Group();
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
    // Ziegelwand der Halle (derselbe Scan wie im Raum)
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

  /** ganzen Aufbau setzen (Werkzeug, Vorlagen) */
  setDoc(d: BenchDoc) {
    this.stopTest();
    this.snapshot();
    this.doc = JSON.parse(JSON.stringify(d)) as BenchDoc;
    this.select(null);
    this.rebuild();
  }

  getDoc(): BenchDoc {
    return JSON.parse(JSON.stringify(this.doc)) as BenchDoc;
  }

  // -------------------------------------------------------------------------
  // Dokument
  // -------------------------------------------------------------------------

  private load() {
    try {
      const d = JSON.parse(localStorage.getItem(STORE) ?? "null") as BenchDoc | null;
      if (d && d.v === 1 && Array.isArray(d.parts)) this.doc = { ...d, parts: d.parts.filter((p) => PART.has(p.id)) };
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
    this.doc = { v: 1, next: 1, parts: [], wires: [] };
    this.select(null);
    this.rebuild();
  }

  private rebuild() {
    this.meshes.forEach((g) => this.group.remove(g));
    this.meshes.clear();
    for (const p of this.doc.parts) {
      const def = PART.get(p.id)!;
      const g = buildPart(def, this.mats);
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
      const d = PART.get(p.id)!;
      grams += d.mass * 1000;
      euro += d.price + (p.parent !== null && p.kind !== "spin" ? (CONN.get(p.conn ?? "schraube")?.price ?? 0) : 0);
      const g = this.meshes.get(p.uid);
      if (g) box.expandByObject(g);
    }
    euro += this.doc.wires.length * 0.15;
    const s = box.isEmpty() ? new THREE.Vector3() : box.getSize(new THREE.Vector3());
    return { count: this.doc.parts.length, grams: Math.round(grams), euro: Math.round(euro * 100) / 100, size: [s.x, s.y, s.z].map((v) => Math.round(v * 100)) as V3, wires: this.doc.wires.length };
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

  setGhost(id: string | null) {
    if (this.ghost) {
      this.scene.remove(this.ghost);
      this.ghost = null;
    }
    this.ghostDef = id ? (PART.get(id) ?? null) : null;
    this.ghostPose = null;
    this.face = 0;
    this.turn = 0;
    if (this.ghostDef) {
      this.mode = "bauen";
      this.select(null);
      const g = buildPart(this.ghostDef, this.mats);
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.material = (m.material as THREE.Material).clone();
          const mm = m.material as THREE.MeshStandardMaterial;
          mm.transparent = true;
          mm.opacity = 0.55;
          mm.depthWrite = false;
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
      if (Math.abs(ln.getComponent(main)) > 0.9 && PART.get(this.part(hit.uid)!.id)!.shape.kind === "box") {
        const s = Math.sign(ln.getComponent(main));
        ln.set(0, 0, 0).setComponent(main, s);
        const half = shapeHalf(PART.get(this.part(hit.uid)!.id)!.shape);
        lp.setComponent(main, s * half[main]);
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
      if (m.isMesh) (m.material as THREE.MeshStandardMaterial).emissive?.set(ok ? "#000000" : "#7a1a10");
    });
    this.ghostOk = ok;
    this.ghostPose = { pos, quat: q, parent: hit.uid, anchor: P, axis: N };
    this.ev.onHint?.(ok ? null : "ungueltig");
    this.dirty = true;
  }

  /** Lage eines Teils, dessen Fläche `face` (gedreht um `turn`) auf Punkt P mit Normale N liegt */
  private poseFor(def: PartDef, face: number, turn: number, P: THREE.Vector3, N: THREE.Vector3) {
    const f = def.faces[face % def.faces.length];
    const nf = new THREE.Vector3(...f.n);
    const q1 = new THREE.Quaternion().setFromUnitVectors(nf, N.clone().negate());
    const quat = new THREE.Quaternion().setFromAxisAngle(N, turn).multiply(q1);
    const pos = P.clone().sub(new THREE.Vector3(...f.p).applyQuaternion(quat)).addScaledVector(N, 0.0004);
    // nichts darf sich durchdringen
    const me = obbOf(def, pos, quat);
    let ok = true;
    for (const p of this.doc.parts) {
      const d = PART.get(p.id)!;
      if (overlap(me, obbOf(d, new THREE.Vector3(...p.pos), new THREE.Quaternion(...p.quat)))) {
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
  addAt(id: string, parent: number | null, P: THREE.Vector3, N: THREE.Vector3, face = 0, turn = 0, conn: Conn = this.conn) {
    const def = PART.get(id);
    if (!def) return null;
    const { pos, quat, ok } = this.poseFor(def, face, turn, P, N);
    if (!ok) return null;
    this.snapshot();
    return this.commit(def, pos, quat, parent, P, N, conn);
  }

  private placeGhost() {
    const def = this.ghostDef;
    const gp = this.ghostPose;
    if (!def || !gp || !this.ghostOk || this.exploded > 0) return;
    this.snapshot();
    this.commit(def, gp.pos, gp.quat, gp.parent, gp.anchor, gp.axis, this.conn);
    this.updateGhost();
  }

  private commit(def: PartDef, pos: THREE.Vector3, quat: THREE.Quaternion, parent: number | null, anchor: THREE.Vector3, axis: THREE.Vector3, conn: Conn) {
    const uid = this.doc.next++;
    const spin = !!def.spin && parent !== null;
    this.doc.parts.push({
      uid,
      id: def.id,
      pos: pos.toArray() as V3,
      quat: quat.toArray() as [number, number, number, number],
      parent,
      conn: parent !== null ? conn : undefined,
      kind: parent !== null ? (spin ? "spin" : "fix") : undefined,
      anchor: parent !== null ? (anchor.toArray() as V3) : undefined,
      axis: parent !== null ? (axis.toArray() as V3) : undefined,
    });
    // ragt der Aufbau in die Werkbank, wird er angehoben (so wie man ein Brett hochhebt, um Räder anzuschrauben)
    const root = this.rootOf(uid);
    const tree = this.subtree(root);
    let lo = Infinity;
    for (const u of tree) {
      const p = this.part(u)!;
      lo = Math.min(lo, lowest(PART.get(p.id)!, new THREE.Vector3(...p.pos), new THREE.Quaternion(...p.quat)));
    }
    if (lo < -0.0005) this.moveTree(tree, new THREE.Vector3(0, -lo, 0));
    this.rebuild();
    return uid;
  }

  /** Lage eines gebauten Teils (Welt) – für Vorlagen und Werkzeuge */
  partPose(uid: number) {
    const p = this.part(uid);
    return p ? { pos: new THREE.Vector3(...p.pos), quat: new THREE.Quaternion(...p.quat), id: p.id } : null;
  }

  /**
   * Beispiele: fertige Aufbauten zum Ansehen, Prüfen und Weiterbauen. Gebaut wird mit denselben
   * Handgriffen wie von Hand (Fläche auf Fläche, Verbindungen, Kabel).
   */
  template(name: "lampe" | "fahrzeug" | "floss") {
    this.stopTest();
    this.setGhost(null);
    this.snapshot();
    const keep = this.history.length;
    this.doc = { v: 1, next: 1, parts: [], wires: [] };
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const at = (uid: number, x: number, y: number, z: number) => {
      const p = this.partPose(uid)!;
      return V(x, y, z).applyQuaternion(p.quat).add(p.pos);
    };
    const add = (id: string, parent: number | null, P: THREE.Vector3, N: THREE.Vector3, face = 0, turn = 0, conn: Conn = "schraube") => {
      const u = this.addAt(id, parent, P, N, face, turn, conn);
      this.history.length = keep;
      return u ?? -1;
    };
    const up = V(0, 1, 0);
    if (name === "lampe") {
      // Lenguinis Idee: aus dem alten Wasserkocher wird eine Leselampe
      const base = add("brett", null, V(0, 0, 0), up);
      const body = add("kanne", base, at(base, 0.07, 0.009, 0), up, 0, 0, "kleber");
      add("led", body, at(body, 0, 0.095, 0), up, 0);
      const bat = add("batterie", base, at(base, -0.12, 0.009, 0.04), up, 0, 0, "band");
      const sw = add("thermostat", base, at(base, -0.12, 0.009, -0.05), up, 0);
      const led = this.doc.parts.find((p) => p.id === "led")?.uid ?? -1;
      this.doc.wires.push({ a: { uid: bat, t: 0 }, b: { uid: sw, t: 0 } }, { a: { uid: sw, t: 1 }, b: { uid: led, t: 0 } }, { a: { uid: led, t: 1 }, b: { uid: bat, t: 1 } });
    } else if (name === "fahrzeug") {
      const base = add("brett", null, V(0, 0, 0), up);
      // vorn zwei freie Räder, hinten je ein Motor mit Rad auf der Welle
      for (const s of [1, -1]) add("rad", base, at(base, 0.14, 0, 0.1 * s), V(0, 0, s));
      const motors: number[] = [];
      for (const s of [1, -1]) {
        const m = add("motor", base, at(base, -0.12, 0, 0.1 * s), V(0, 0, s), 1);
        motors.push(m);
        const mp = this.partPose(m)!;
        add("rad", m, V(0.025, 0, 0).applyQuaternion(mp.quat).add(mp.pos), V(0.025, 0, 0).applyQuaternion(mp.quat).normalize());
      }
      const bat = add("akkupack", base, at(base, -0.02, 0.009, 0), up, 0, Math.PI / 2, "band");
      // der zweite Motor ist gespiegelt eingebaut: umgekehrt anschließen, sonst dreht das Auto im Kreis
      this.doc.wires.push({ a: { uid: bat, t: 0 }, b: { uid: motors[0], t: 0 } }, { a: { uid: motors[0], t: 1 }, b: { uid: bat, t: 1 } });
      this.doc.wires.push({ a: { uid: bat, t: 0 }, b: { uid: motors[1], t: 1 } }, { a: { uid: motors[1], t: 0 }, b: { uid: bat, t: 1 } });
    } else {
      // Floß: zwei leere Flaschen unter einem Brett, obendrauf eine Dose als Ladung
      const base = add("brett", null, V(0, 0, 0), up);
      for (const s of [1, -1]) add("flasche", base, at(base, 0, -0.009, 0.055 * s), V(0, -1, 0), 2, 0, "band");
      add("dose", base, at(base, 0.08, 0.009, 0), up, 0, 0, "kleber");
    }
    this.rebuild();
  }

  /** Kabel ziehen (Vorlagen, Werkzeuge) */
  addWire(a: WireEnd, b: WireEnd) {
    this.doc.wires.push({ a, b });
    this.drawWires();
    this.save();
    this.emitChange();
  }

  private moveTree(tree: Set<number>, d: THREE.Vector3) {
    for (const u of tree) {
      const p = this.part(u)!;
      p.pos = new THREE.Vector3(...p.pos).add(d).toArray() as V3;
      if (p.anchor) p.anchor = new THREE.Vector3(...p.anchor).add(d).toArray() as V3;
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
    this.ev.onSelect?.(p ? { uid: p.uid, def: PART.get(p.id)!, parent: p.parent, conn: p.conn, kind: p.kind } : null);
    this.dirty = true;
  }

  /** ausgewähltes Teil (samt allem, was daran sitzt) um seine Anbauachse drehen */
  rotateSelected(fine = false) {
    const p = this.selected !== null ? this.part(this.selected) : undefined;
    if (!p) return;
    this.snapshot();
    const axis = p.axis ? new THREE.Vector3(...p.axis) : UP.clone();
    const pivot = p.anchor ? new THREE.Vector3(...p.anchor) : new THREE.Vector3(...p.pos);
    const r = new THREE.Quaternion().setFromAxisAngle(axis, fine ? Math.PI / 12 : Math.PI / 2);
    for (const u of this.subtree(p.uid)) {
      const q = this.part(u)!;
      q.pos = new THREE.Vector3(...q.pos).sub(pivot).applyQuaternion(r).add(pivot).toArray() as V3;
      q.quat = r.clone().multiply(new THREE.Quaternion(...q.quat)).toArray() as [number, number, number, number];
      if (q.anchor && q.uid !== p.uid) q.anchor = new THREE.Vector3(...q.anchor).sub(pivot).applyQuaternion(r).add(pivot).toArray() as V3;
      if (q.axis && q.uid !== p.uid) q.axis = new THREE.Vector3(...q.axis).applyQuaternion(r).toArray() as V3;
    }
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
    // daneben ablegen: rechts vom Rest, auf die Werkbank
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
      lo = Math.min(lo, lowest(PART.get(q.id)!, new THREE.Vector3(...q.pos), new THREE.Quaternion(...q.quat)));
    }
    const dx = others.isEmpty() ? 0 : others.max.x - mine.min.x + 0.08;
    this.moveTree(tree, new THREE.Vector3(dx, -lo, 0));
    // Kabel bleiben (sie hängen an den Anschlüssen)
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
    if (!p || p.parent === null || p.kind === "spin") return;
    this.snapshot();
    p.conn = c;
    this.save();
    this.emitChange();
    this.select(p.uid);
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
        t.forEach((u) => c.add(new THREE.Vector3(...this.part(u)!.pos)));
        centers.set(r, c.divideScalar(t.size));
      }
    }
    for (const p of this.doc.parts) {
      const d = depth(p);
      if (!d) {
        out.set(p.uid, new THREE.Vector3());
        continue;
      }
      const dir = p.axis ? new THREE.Vector3(...p.axis) : new THREE.Vector3(...p.pos).sub(centers.get(this.rootOf(p.uid))!).normalize();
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
    const def = p ? PART.get(p.id) : undefined;
    if (!p || !def?.terminals) return null;
    const g = this.meshes.get(e.uid);
    const pos = live && g ? g.position : new THREE.Vector3(...p.pos);
    const quat = live && g ? g.quaternion : new THREE.Quaternion(...p.quat);
    return new THREE.Vector3(...def.terminals[e.t]).applyQuaternion(quat).add(pos);
  }

  private drawWires() {
    this.wireGroup.children.forEach((c) => (c as THREE.Mesh).geometry.dispose());
    this.wireGroup.clear();
    for (const w of this.doc.wires) {
      const a = this.termPos(w.a);
      const b = this.termPos(w.b);
      if (!a || !b) continue;
      const len = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y += Math.min(0.06, 0.03 + len * 0.15);
      const curve = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).setY(mid.y * 0.8 + a.y * 0.2), mid, b.clone().lerp(mid, 0.5).setY(mid.y * 0.8 + b.y * 0.2), b]);
      const red = w.a.t === 0 || w.b.t === 0;
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.0018, 6), red ? this.mats.red : this.mats.black);
      m.castShadow = true;
      this.wireGroup.add(m);
    }
    this.dirty = true;
  }

  private drawTerminals() {
    this.termGroup.clear();
    if (this.mode !== "kabel") return;
    for (const p of this.doc.parts) {
      const def = PART.get(p.id)!;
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
    // erst die Anschluss-Punkte, sonst der nächste Anschluss des getroffenen Teils
    let end: WireEnd | null = null;
    const th = this.raycaster.intersectObjects(this.termGroup.children, false)[0];
    if (th) end = th.object.userData.term as WireEnd;
    else {
      const hit = this.raycast(this.pointer, false);
      if (hit?.uid != null) {
        const def = PART.get(this.part(hit.uid)!.id)!;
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
        .filter((p) => PART.get(p.id)!.elec)
        .map((p) => {
          const def = PART.get(p.id)!;
          // Solarzelle bekommt Licht, wenn ihre Oberseite nach oben zeigt
          const up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(...p.quat));
          return { uid: p.uid, def, lit: up.y > 0.5 };
        }),
      this.doc.wires,
    );
  }

  private applyLit() {
    this.meshes.forEach((g, uid) => {
      const on = this.lit.has(uid);
      g.traverse((o) => {
        if (!o.userData.bulb) return;
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        m.emissive.set(on ? "#ff9f3a" : "#000000");
        m.emissiveIntensity = on ? 1.6 : 0;
        m.color.set(on ? "#ffe2b0" : "#f6f1e2");
      });
      // warmes Licht auf die Umgebung
      const old = g.getObjectByName("glow");
      if (old) g.remove(old);
      if (on) {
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

  async runTest(kind: TestKind): Promise<TestReport> {
    this.stopTest();
    this.setGhost(null);
    this.select(null);
    this.explodeTarget = 0;
    this.exploded = 0;
    const names: Record<number, string> = {};
    for (const p of this.doc.parts) names[p.uid] = this.names(PART.get(p.id)!);
    if (!this.doc.parts.length) return { kind, ok: false, data: { empty: true } };
    const R = await physics();
    if (this.disposed) return { kind, ok: false, data: {} };
    const circuit = kind === "strom" ? this.circuit() : undefined;
    // Ausgangslage je Prüfung
    const lift = new THREE.Vector3();
    let water: { level: number; x0: number; x1: number; z0: number; z1: number } | undefined;
    const box = new THREE.Box3();
    this.meshes.forEach((g) => box.expandByObject(g));
    const c = box.getCenter(new THREE.Vector3());
    if (kind === "fallen") lift.set(0, 1.0, 0);
    if (kind === "wasser") {
      water = { level: 0.3, x0: c.x - 0.55, x1: c.x + 0.55, z0: c.z - 0.35, z1: c.z + 0.35 };
      lift.set(0, water.level - box.min.y, 0);
      this.showTank(water);
    }
    const parts: SimPart[] = this.doc.parts.map((p) => ({ uid: p.uid, def: PART.get(p.id)!, pos: new THREE.Vector3(...p.pos).add(lift), quat: new THREE.Quaternion(...p.quat) }));
    const links: SimLink[] = this.doc.parts
      .filter((p) => p.parent !== null && p.anchor && p.axis)
      .map((p) => ({ a: p.uid, b: p.parent!, kind: p.kind ?? "fix", conn: p.conn ?? "schraube", anchor: new THREE.Vector3(...p.anchor!).add(lift), axis: new THREE.Vector3(...p.axis!) }));
    const motors = new Map<number, number>();
    this.lit.clear();
    if (circuit) {
      for (const l of circuit.loads) {
        if (!l.on) continue;
        const def = PART.get(this.part(l.uid)!.id)!;
        if (def.elec!.kind === "motor") motors.set(l.uid, 2 * l.volt * l.dir);
        else this.lit.add(l.uid);
      }
    }
    this.applyLit();
    this.simStart.clear();
    for (const p of parts) this.simStart.set(p.uid, { pos: p.pos.clone(), quat: p.quat.clone() });
    this.sim = new Sim(R, parts, links, { water, motors, breakable: kind === "fallen", brake: kind === "stehen", rolling: kind === "rollen" ? 0.12 : 0.6 });
    this.orbitHome = this.orbit.target.clone();
    this.simKind = kind;
    if (kind === "rollen") {
      // Schubs quer zu den Radachsen (sonst entlang x)
      const ax = new THREE.Vector3();
      for (const p of this.doc.parts) if (p.kind === "spin" && p.axis) ax.add(new THREE.Vector3(...p.axis).multiplyScalar(Math.sign(p.axis[0] + p.axis[2] + 1e-6)));
      const dir = ax.lengthSq() > 1e-6 ? new THREE.Vector3(-ax.z, 0, ax.x).normalize() : new THREE.Vector3(1, 0, 0);
      if (dir.x < 0) dir.negate();
      this.sim.push(dir.multiplyScalar(0.8));
    }
    const dur = { stehen: 3, rollen: 4, strom: 4, fallen: 3, wasser: 6 }[kind];
    this.simEnd = dur;
    return new Promise<TestReport>((res) => {
      this.simDone = (r) => res({ ...r, data: { ...r.data, names, circuit } });
    });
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
      // Räder und Propeller drehen sich – das ist kein Kippen
      if (p.kind !== "spin") tilt = Math.max(tilt, (2 * Math.acos(Math.min(1, Math.abs(quat.dot(s.quat))))) * (180 / Math.PI));
      if (pos.y < -0.08) fell++;
      hi = Math.max(hi, pos.y + shapeHalf(PART.get(p.id)!.shape)[1]);
    }
    const n = this.doc.parts.length;
    c0.divideScalar(n);
    c1.divideScalar(n);
    const distance = Math.hypot(c1.x - c0.x, c1.z - c0.z);
    const wheels = this.doc.parts.filter((p) => p.kind === "spin").length;
    const names = (u: number) => this.names(PART.get(this.part(u)!.id)!);
    let r: TestReport;
    switch (kind) {
      case "stehen":
        r = { kind, ok: moved < 0.03 && tilt < 12 && fell === 0, data: { moved, tilt, fell } };
        break;
      case "rollen":
        r = { kind, ok: wheels > 0 && distance > 0.3, data: { distance, wheels, tilt } };
        break;
      case "strom":
        r = { kind, ok: (this.circuit().loads.some((l) => l.on) || false) && !this.circuit().shorts.length, data: { distance } };
        break;
      case "fallen": {
        const broken = sim.broken.map((l) => ({ a: names(l.a), b: names(l.b), conn: l.kind === "spin" ? ("achse" as const) : l.conn }));
        r = { kind, ok: broken.length === 0, data: { broken, peak: sim.peakForce, tilt } };
        break;
      }
      case "wasser": {
        const level = 0.3;
        const floats = hi > level + 0.005;
        r = { kind, ok: floats && tilt < 35, data: { floats, freeboard: Math.max(0, hi - level), tilt } };
        break;
      }
    }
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
      this.orbit.target.copy(this.orbitHome);
      this.orbitHome = null;
    }
    if (this.tank) {
      this.scene.remove(this.tank);
      this.tank = null;
    }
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
  // Vorschaubild eines Teils fürs Inventar
  // -------------------------------------------------------------------------

  thumbnail(def: PartDef, size = 160) {
    const r = this.renderer;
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
    const d = sz / (2 * Math.tan((15 * Math.PI) / 180)) * 1.05;
    cam.position.set(d * 0.62, d * 0.55, d * 0.56).add(b.getCenter(new THREE.Vector3()));
    cam.lookAt(b.getCenter(new THREE.Vector3()));
    const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    r.setRenderTarget(rt);
    r.render(scene, cam);
    const buf = new Uint8Array(size * size * 4);
    r.readRenderTargetPixels(rt, 0, 0, size, size, buf);
    r.setRenderTarget(null);
    rt.dispose();
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    ctx.putImageData(img, 0, 0);
    this.dirty = true;
    return c.toDataURL("image/png");
  }

  // -------------------------------------------------------------------------
  // Schleife, Kamera, Eingaben
  // -------------------------------------------------------------------------

  private frame = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    // Explosionsansicht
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
    // Prüfung läuft
    if (this.sim && this.simKind) {
      this.sim.step(1 / 60);
      for (const p of this.doc.parts) {
        const g = this.meshes.get(p.uid);
        if (g) this.sim.pose(p.uid, g.position, g.quaternion);
      }
      this.drawWires();
      // die Kamera folgt dem Aufbau (fahrende Wagen, Fallprobe)
      const c = new THREE.Vector3();
      this.meshes.forEach((g) => c.add(g.position));
      c.divideScalar(Math.max(1, this.meshes.size));
      c.y = Math.max(0.06, c.y);
      this.orbit.target.lerp(c, 0.06);
      this.dirty = true;
      if (this.sim.time >= this.simEnd) this.finishTest();
    }
    if (!this.dirty) return;
    this.dirty = false;
    const o = this.orbit;
    const c = this.camera;
    c.position.set(o.target.x + o.r * Math.sin(o.phi) * Math.sin(o.theta), o.target.y + o.r * Math.cos(o.phi), o.target.z + o.r * Math.sin(o.phi) * Math.cos(o.theta));
    c.lookAt(o.target);
    this.renderer.render(this.scene, c);
  };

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

  /** aktive Finger (zwei: Zoomen) */
  private touches = new Map<number, { x: number; y: number }>();
  private pinch: { d0: number; r0: number } | null = null;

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
      this.orbit.r = THREE.MathUtils.clamp((this.pinch.r0 * this.pinch.d0) / Math.max(d, 1), 0.35, 3.2);
      this.dirty = true;
      return;
    }
    const d = this.drag;
    if (d) {
      d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
      // Ziehen dreht die Ansicht (links auf freier Fläche, rechts immer)
      if (d.moved > 4 && (d.button === 2 || d.button === 1 || !this.ghostDef || this.mode !== "bauen")) {
        this.orbit.theta = d.theta - (e.clientX - d.x) * 0.006;
        this.orbit.phi = THREE.MathUtils.clamp(d.phi - (e.clientY - d.y) * 0.005, 0.25, 1.48);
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
      // auf dem Touchscreen gibt es kein Darüberfahren: Lage am Tippunkt bestimmen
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
    this.orbit.r = THREE.MathUtils.clamp(this.orbit.r * Math.exp(e.deltaY * 0.0012), 0.35, 3.2);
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
    this.orbit.r = THREE.MathUtils.clamp(this.orbit.r * f, 0.35, 3.2);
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
