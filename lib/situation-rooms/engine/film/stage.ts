import * as THREE from "three";
import { B, G, M, RB, bake, glow, group, item, mat, rod, sortDoubleSided, trackMat, LAYER_SOFT, type ItemMeta } from "../kit";
import { Tiger } from "../tiger";
import { cinemaCamera } from "../props-studio";
import { photoTexture } from "../textures";
import { filmBackingUrl } from "../backdrop-urls";
import { CAST, PAN_MAX, SHOT_SPEC, STAGE, TILT_MAX, TILT_MIN, camPose, clampStage, lensFov, onStage, shotOf, type Actor, type FilmCam, type FilmInfo, type FilmState, type SetId, type Shot } from "../../film";
import { WATER_LIGHT, WAVES } from "../water";
import type { LightId } from "../../store";
import { dressUp, lookOf } from "./cast";
import { SET_BUILDERS, type SetBuild, type SetKit } from "./sets";

/**
 * Das Filmset in der Studiohalle (Raum E): wechselbare Kulisse mit Prospekt, bis zu drei Darsteller,
 * Kamerawagen mit Kran auf der Schiene. Die Oberfläche schickt den gewünschten Zustand (`apply`),
 * die Engine fragt je Bild Kamera und Darsteller ab (`update`) und zeigt im Sucher, was die Kamera
 * sieht (`pose`).
 */

export interface StageSpec {
  /** Kamerabild für den Monitor (aus ctx.feed): folgt der Filmkamera */
  feed?: THREE.Texture;
  /** Tafel am Set: Name des Sets anschreiben */
  board?: (id: SetId) => void;
  /**
   * Tonangel (Gelenk mit userData.tip = tiefster Punkt des Mikrofons): wird so weit gehoben, dass das
   * Mikrofon knapp über dem oberen Bildrand der Filmkamera hängt. Darf nach dem Anlegen gesetzt werden.
   */
  boom?: THREE.Object3D;
}

export interface StageHost {
  t(de: string, en: string): string;
  root: THREE.Group;
  bulb: THREE.Material;
  feedCam(tex: THREE.Texture): THREE.PerspectiveCamera | null;
  addBlob(o: THREE.Object3D): void;
  updateBlocker(o: THREE.Object3D): void;
  dropBlocker(o: THREE.Object3D): void;
  /** neu zeichnen; Schatten, Spiegelungen, Monitore, Texturen nach Bedarf */
  changed(o: { shadows?: boolean; env?: boolean; feeds?: boolean; warm?: boolean }): void;
  alive(): boolean;
  /** Zustand hat sich in der Engine geändert (Darsteller gezogen, Kamera geschwenkt) */
  emit(s: FilmState): void;
}

interface Slot {
  a: Actor;
  tiger: Tiger | null;
  token: number;
}

interface Rig {
  root: THREE.Group;
  arm: THREE.Group;
  level: THREE.Group;
  pan: THREE.Group;
  tilt: THREE.Group;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---------------------------------------------------------------------------
// Podest: Spielfläche, Becken, Wasser
// ---------------------------------------------------------------------------

/** Waagerechte Fläche aus einem Umriss (x, z) auf Höhe y, nach oben gewandt, UVs in Metern (x, −z) */
function flatGeo(pts: [number, number][], y: number) {
  let c = pts.map(([x, z]) => new THREE.Vector2(x, -z));
  if (THREE.ShapeUtils.isClockWise(c)) c = c.reverse();
  const tris = THREE.ShapeUtils.triangulateShape(c, []);
  const pos: number[] = [];
  const uv: number[] = [];
  c.forEach((p) => {
    pos.push(p.x, y, -p.y);
    uv.push(p.x, p.y);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(tris.flat());
  geo.computeVertexNormals();
  return geo;
}

/** Umriss des Beckens: hinter der Kante z = tank bis zum Bogen, seitlich bis zur Podestbreite */
function tankOutline(): [number, number][] {
  const { cx, cz, r } = STAGE.arc;
  const h = STAGE.half;
  const a = Math.asin(h / r);
  const pts: [number, number][] = [[-h, STAGE.tank], [h, STAGE.tank]];
  // von rechts (x = +h) hinten herum nach links; φ = Winkel zur −z-Achse
  for (let i = 0; i <= 48; i++) {
    const phi = a - (i / 48) * 2 * a;
    pts.push([cx + r * Math.sin(phi), cz - r * Math.cos(phi)]);
  }
  return pts;
}

const WATER_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** Wasser im Becken: Wellen, Fresnel, gespiegelt wird der Prospekt (Bogen um uC, Radius uR) */
const WATER_FRAG = /* glsl */ `
uniform sampler2D map;
uniform vec3 uTint;
uniform vec3 uDeep;
uniform float uAmp;
uniform vec2 uC;
uniform float uR;
uniform vec2 uY;
uniform vec2 uTheta;
varying vec3 vP;
${WAVES}
vec3 mirror(vec3 p, vec3 r) {
  vec2 d = p.xz - uC;
  float a = dot(r.xz, r.xz);
  float b = dot(d, r.xz);
  float c = dot(d, d) - uR * uR;
  float disc = b * b - a * c;
  if (a < 1e-6 || disc < 0.0) return uDeep * 0.5;
  float t = (-b + sqrt(disc)) / a;
  vec3 h = p + r * t;
  float th = atan(h.x - uC.x, h.z - uC.y);
  if (th < 0.0) th += 6.2831853;
  float u = 1.0 - (th - uTheta.x) / uTheta.y;
  float v = (h.y - uY.x) / (uY.y - uY.x);
  // über oder neben dem Prospekt: die dunkle Halle
  if (u < 0.0 || u > 1.0 || v > 1.0) return uDeep * 0.35;
  return texture2D(map, vec2(u, max(v, 0.0))).rgb * uTint;
}
${WATER_LIGHT}
void main() {
  float dist = length(vP - cameraPosition);
  vec3 L = waterLight(vP, (vP - cameraPosition) / dist, dist, uAmp, uDeep);
  gl_FragColor = vec4(L, 1.0);
}`;

interface Cached {
  group: THREE.Group;
  build: SetBuild;
}

/** Kamerawagen auf der Schiene (entlang z) mit Kran: Gitterarm, Gegengewichte, Schwenkneigekopf, Kamera. */
function buildRig(): Rig {
  const J = STAGE.jib;
  const body = mat("#3b3634");
  const black = mat("#24201e");
  const alu = mat("#b7b4ae", { surf: "metal" });
  const steel = mat("#6f6a66", { surf: "steel" });
  const tire = mat("#2b2624", { surf: "rubber" });
  const orange = mat("#F26A21");
  const weight = mat("#4a4542", { surf: "steel" });
  const root = group();
  const y0 = 0.125;
  // Fahrgestell, Räder auf den Schienen (x = ±0,31)
  RB(root, 0.62, 0.16, 0.95, 0.03, body, 0, y0 + 0.04, 0);
  B(root, 0.58, 0.012, 0.9, alu, 0, y0 + 0.2, 0);
  for (const x of [-0.31, 0.31])
    for (const z of [-0.36, 0.36]) {
      M(G.cyl(0.055, 0.055, 0.05, 20), tire, [x, y0 + 0.01, z], [0, 0, Math.PI / 2], root);
      M(G.cyl(0.02, 0.02, 0.07, 10), alu, [x, y0 + 0.01, z], [0, 0, Math.PI / 2], root);
    }
  // Schiebebügel hinten, Bedienpult mit Handrad für den Kran
  for (const s of [-1, 1]) rod(root, [s * 0.24, y0 + 0.2, 0.44], [s * 0.24, 0.98, 0.62], 0.016, alu);
  rod(root, [-0.26, 0.98, 0.62], [0.26, 0.98, 0.62], 0.018, orange);
  RB(root, 0.3, 0.16, 0.1, 0.01, black, 0, 0.78, 0.55, [-0.5, 0, 0]);
  M(G.torus(0.07, 0.008, 6, 24), alu, [0.0, 0.9, 0.52], [-0.5, 0, 0], root);
  // Säule
  M(G.cyl(0.09, 0.11, J.h - y0 - 0.2, 22), body, [0, (J.h + y0 + 0.2) / 2, -J.fwd], undefined, root);
  const pivot = group(root, [0, J.h, -J.fwd]);
  M(G.cyl(0.07, 0.07, 0.28, 18), steel, [0, 0, 0], [0, 0, Math.PI / 2], pivot);
  const arm = group(pivot);
  // Gitterarm: vier Gurte, nach vorn schlanker, Diagonalen dazwischen
  const L = J.len;
  const back = 1.1;
  const hh = 0.09;
  const ww = 0.08;
  for (const y of [-hh, hh]) for (const x of [-ww, ww]) rod(arm, [x, y, back], [x * 0.55, y * 0.55, -L], 0.012, alu, 8);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const z0 = back - (i * (back + L)) / n;
    const z1 = back - ((i + 1) * (back + L)) / n;
    const k0 = 1 - 0.45 * (i / n);
    const k1 = 1 - 0.45 * ((i + 1) / n);
    for (const x of [-ww, ww]) rod(arm, [x * k0, -hh * k0, z0], [x * k1, hh * k1, z1], 0.006, alu, 6);
    for (const y of [-hh, hh]) rod(arm, [-ww * k0, y * k0, z0], [ww * k1, y * k1, z1], 0.006, alu, 6);
  }
  for (let k = 0; k < 4; k++) M(G.cyl(0.16, 0.16, 0.05, 24), weight, [0, -0.04, back - 0.08 - k * 0.056], [Math.PI / 2, 0, 0], arm);
  // Kopf an der Armspitze: bleibt waagerecht, Schwenken und Neigen
  const level = group(arm, [0, 0, -L]);
  B(level, 0.06, 0.14, 0.06, black, 0, -0.14, 0);
  const pan = group(level, [0, -J.drop, 0]);
  RB(pan, 0.3, 0.04, 0.12, 0.01, black, 0, J.drop - 0.16, 0);
  for (const s of [-1, 1]) B(pan, 0.025, 0.24, 0.07, black, s * 0.14, -0.07, 0);
  const tilt = group(pan);
  for (const s of [-1, 1]) M(G.cyl(0.035, 0.035, 0.03, 16), steel, [s * 0.12, 0.0, 0], [0, 0, Math.PI / 2], tilt);
  const cam = cinemaCamera({ body: black, metal: steel, glass: mat("#3a4a5c", { surf: "glass" }), accent: orange });
  cam.rotation.y = Math.PI;
  cam.position.y = -0.0;
  tilt.add(cam);
  return { root, arm, level, pan, tilt };
}

export class FilmStage {
  state: FilmState;
  private host: StageHost;
  private spec: StageSpec;
  private setGroup: THREE.Group | null = null;
  private setId: SetId | null = null;
  private build: SetBuild | null = null;
  /** gebaute Sets bleiben bis zum Verlassen des Raums (Wechsel ohne Neuaufbau) */
  private cache = new Map<SetId, Cached>();
  private deck!: THREE.Mesh;
  private trap!: THREE.Mesh;
  private pit!: THREE.Mesh;
  private floor!: THREE.Mesh;
  private water!: THREE.Mesh;
  private waterU!: Record<string, THREE.IUniform>;
  private ownGeos: THREE.BufferGeometry[] = [];
  private blank: THREE.DataTexture;
  private backMat: THREE.MeshBasicMaterial;
  private backTex: THREE.Texture | null = null;
  private backSeq = 0;
  private slots: Slot[] = [];
  private token = 0;
  private rig: Rig;
  /** Kamera, wie sie gerade steht (gleitet zum Zielzustand) */
  private cur: FilmCam;
  private fovNow: number;
  private feedCam: THREE.PerspectiveCamera | null = null;
  private moodId: LightId = "mittag";
  private disposed = false;
  private gazeV = new THREE.Vector3();
  private tmpV = new THREE.Vector3();
  /** Winkel der Tonangel (NaN = noch nicht ausgerichtet) */
  private boomAt = NaN;
  /** Hülle des Rigs (Spot „kamera“) */
  readonly rigRoot: THREE.Object3D;

  constructor(host: StageHost, spec: StageSpec, state: FilmState) {
    this.host = host;
    this.spec = spec;
    this.state = structuredClone(state);
    this.cur = { ...state.cam };
    this.fovNow = lensFov(state.cam.lens);
    // Prospekt: bedrucktes, von hinten durchleuchtetes Bild auf einem Bogen
    this.backMat = glow("#ffffff", { unique: true, side: THREE.BackSide });
    this.blank = new THREE.DataTexture(new Uint8Array([138, 143, 148, 255]), 1, 1);
    this.blank.needsUpdate = true;
    this.buildBacking();
    this.buildPlatform();
    this.rig = buildRig();
    bake(this.rig.root);
    this.rigRoot = item(this.rig.root, { vocab: "cameraCrane" } satisfies ItemMeta);
    // der Rig bleibt beweglich: nur die starren Teile zusammenfassen
    this.host.root.add(this.rig.root);
    if (spec.feed) this.feedCam = host.feedCam(spec.feed);
    this.poseRig();
    this.buildSet(state.set);
    this.syncActors();
  }

  // -------------------------------------------------------------------------
  // Prospekt
  // -------------------------------------------------------------------------

  private buildBacking() {
    const b = STAGE.backing;
    const h = b.y1 - b.y0;
    const geo = new THREE.CylinderGeometry(b.r, b.r, h, 120, 1, true, Math.PI - b.span / 2, b.span);
    // u läuft (von innen gesehen) von rechts nach links: spiegeln
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    const g = group();
    const front = new THREE.Mesh(geo, this.backMat);
    front.position.set(b.cx, b.y0 + h / 2, b.cz);
    front.layers.set(LAYER_SOFT);
    front.castShadow = false;
    front.receiveShadow = false;
    g.add(front);
    // Rückseite: Diffusorstoff, gespannt
    const rear = new THREE.Mesh(geo, mat("#d8d3ca", { surf: "linen" }));
    rear.position.copy(front.position);
    rear.castShadow = false;
    g.add(rear);
    item(g, { vocab: "backdrop", block: false, noBlob: true });
    this.host.root.add(g);
  }

  private loadBacking(id: SetId) {
    const seq = ++this.backSeq;
    const tex = photoTexture(filmBackingUrl(id), "#8a8f94", () => {
      if (this.disposed || seq !== this.backSeq) {
        tex.dispose();
        return;
      }
      const old = this.backTex;
      this.backTex = tex;
      this.backMat.map = tex;
      this.backMat.needsUpdate = true;
      this.waterU.map.value = tex;
      old?.dispose();
      this.host.changed({ feeds: true, env: true, warm: true });
    });
  }

  /** Lichtstimmung: Prospekt wie im Studio umgefärbt (Abend warm, Nacht „amerikanisch“ blau) */
  mood(id: LightId) {
    this.moodId = id;
    const tint = { morgen: ["#eef2ff", 1.0], mittag: ["#ffffff", 1.05], abend: ["#ffcf9e", 0.86], nacht: ["#7f98cc", 0.34] }[id] as [string, number];
    this.backMat.color.set(tint[0]).multiplyScalar(tint[1]);
  }

  /**
   * Podest: Spielfläche (Belag je Set), Becken dahinter mit Abdeckung, Grund, eigenem Boden oder
   * Wasser, schwarze Flanken. Alles in Weltkoordinaten.
   */
  private buildPlatform() {
    const S = STAGE;
    const g = group();
    g.name = "podest";
    const black = mat("#1c1b1a", { surf: "paint" });
    const own = (geo: THREE.BufferGeometry) => {
      this.ownGeos.push(geo);
      return geo;
    };
    const tank = tankOutline();
    this.deck = new THREE.Mesh(own(flatGeo([[-S.half, S.front], [-S.half, S.tank], [S.half, S.tank], [S.half, S.front]], S.y)), black);
    this.trap = new THREE.Mesh(own(flatGeo(tank, S.y)), black);
    this.pit = new THREE.Mesh(own(flatGeo(tank, 0.004)), mat("#24221f", { surf: "matte" }));
    this.floor = new THREE.Mesh(own(flatGeo(tank, 0)), black);
    for (const m of [this.deck, this.trap, this.pit, this.floor]) {
      m.receiveShadow = true;
      m.castShadow = false;
      g.add(m);
    }
    this.deck.userData.item = { vocab: "stage", block: false, noBlob: true } satisfies ItemMeta;
    // Flanken: vorn, seitlich bis zum Bogen, innen die Beckenkante
    const zEnd = S.arc.cz - Math.sqrt(S.arc.r * S.arc.r - S.half * S.half);
    B(g, S.half * 2, S.y, 0.02, black, 0, 0, S.front - 0.01);
    for (const s of [-1, 1]) B(g, 0.02, S.y, S.front - zEnd, black, s * (S.half - 0.01), 0, (S.front + zEnd) / 2);
    B(g, S.half * 2, S.y, 0.02, black, 0, 0, S.tank - 0.01);
    // Wasser: gerechnet, spiegelt den Prospekt
    const b = S.backing;
    this.waterU = {
      map: { value: this.blank },
      uTint: { value: this.backMat.color },
      uDeep: { value: new THREE.Color("#203038") },
      uAmp: { value: 0.04 },
      uC: { value: new THREE.Vector2(b.cx, b.cz) },
      uR: { value: b.r },
      uY: { value: new THREE.Vector2(b.y0, b.y1) },
      uTheta: { value: new THREE.Vector2(Math.PI - b.span / 2, b.span) },
    };
    const wm = trackMat(new THREE.ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, uniforms: this.waterU, fog: false }));
    this.water = new THREE.Mesh(own(flatGeo(tank, 0)), wm);
    this.water.layers.set(LAYER_SOFT);
    this.water.castShadow = false;
    this.water.receiveShadow = false;
    item(this.water, { vocab: "lake", block: false, noBlob: true });
    g.add(this.water);
    this.host.root.add(g);
  }

  /** Belag, Becken und Wasser nach dem Bauplan des Sets */
  private dressPlatform(b: SetBuild) {
    const t = b.tank ?? { open: false };
    this.deck.material = b.deck;
    this.trap.material = b.deck;
    this.trap.visible = !t.open;
    this.pit.visible = t.open && !t.water && !t.floor;
    this.floor.visible = !!(t.open && t.floor);
    if (t.floor) {
      this.floor.material = t.floor.mat;
      this.floor.position.y = t.floor.y;
    }
    this.water.visible = !!(t.open && t.water);
    if (t.water) {
      this.water.position.y = t.water.y;
      (this.waterU.uDeep.value as THREE.Color).set(t.water.deep);
      this.waterU.uAmp.value = t.water.amp ?? 0.04;
    }
    const vocab = t.water ? "lake" : "street";
    this.water.userData.item = { ...(this.water.userData.item ?? {}), vocab };
    for (const m of [this.floor, this.water]) m.updateMatrixWorld(true);
  }

  // -------------------------------------------------------------------------
  // Kulisse
  // -------------------------------------------------------------------------

  private buildSet(id: SetId) {
    const host = this.host;
    if (this.setGroup) {
      const old = this.setGroup;
      old.children.forEach((c) => host.dropBlocker(c));
      host.root.remove(old);
    }
    const hit = this.cache.get(id);
    if (hit) {
      host.root.add(hit.group);
      hit.group.children.forEach((c) => host.updateBlocker(c));
      this.use(id, hit);
      return;
    }
    const g = new THREE.Group();
    g.name = `set-${id}`;
    host.root.add(g);
    const kit: SetKit = {
      t: host.t,
      y: STAGE.y,
      bulb: host.bulb,
      invalidate: () => host.changed({}),
      add: (obj, x, z, ry = 0, o = {}) => {
        obj.position.set(x, o.y ?? STAGE.y, z);
        obj.rotation.y = ry;
        if (o.meta) obj.userData.item = { ...(obj.userData.item ?? {}), ...o.meta };
        if (o.bake !== false) bake(obj);
        g.add(obj);
        host.addBlob(obj);
        host.updateBlocker(obj);
        return obj;
      },
    };
    const build = SET_BUILDERS[id](kit);
    sortDoubleSided(g);
    g.updateMatrixWorld(true);
    const entry = { group: g, build };
    this.cache.set(id, entry);
    this.use(id, entry);
  }

  private use(id: SetId, e: Cached) {
    this.build = e.build;
    this.setGroup = e.group;
    this.setId = id;
    this.dressPlatform(e.build);
    this.loadBacking(id);
    this.spec.board?.(id);
    this.host.changed({ shadows: true, env: true, feeds: true, warm: true });
  }

  /** Bodenhöhe für Darsteller an (x, z); null = dort kann niemand stehen */
  groundAt(x: number, z: number): number | null {
    if (!onStage(x, z, 0.3)) return null;
    const st = this.build?.stand;
    return !st || st(x, z) ? STAGE.y : null;
  }

  /** Erlaubten Platz finden: Punkt selbst, sonst die nächste Marke des Sets */
  private fit(x: number, z: number, skip = -1): [number, number] {
    const [cx, cz] = clampStage(x, z);
    if (this.groundAt(cx, cz) !== null) return [cx, cz];
    const marks = this.build?.marks ?? [[0, -3.4]];
    let best = marks[0];
    let bd = Infinity;
    for (const m of marks) {
      const taken = this.state.actors.some((a, i) => i !== skip && Math.hypot(a.x - m[0], a.z - m[1]) < 0.8);
      const d = Math.hypot(m[0] - cx, m[1] - cz) + (taken ? 50 : 0);
      if (d < bd && this.groundAt(m[0], m[1]) !== null) {
        bd = d;
        best = m;
      }
    }
    return [best[0], best[1]];
  }

  // -------------------------------------------------------------------------
  // Darsteller
  // -------------------------------------------------------------------------

  private syncActors() {
    const list = this.state.actors;
    while (this.slots.length > list.length) this.drop(this.slots.pop()!);
    let moved = false;
    list.forEach((a, i) => {
      // Platz im (neuen) Set erlaubt?
      const [x, z] = this.fit(a.x, a.z, i);
      if (Math.abs(x - a.x) > 1e-3 || Math.abs(z - a.z) > 1e-3) {
        list[i] = { ...a, x, z };
        moved = true;
      }
      const s = this.slots[i];
      if (!s) {
        const slot: Slot = { a: list[i], tiger: null, token: ++this.token };
        this.slots[i] = slot;
        void this.load(i, slot);
      } else {
        s.a = list[i];
        if (s.tiger) {
          dressUp(s.tiger, s.a);
          this.place(i);
        }
      }
    });
    if (moved) this.host.emit(structuredClone(this.state));
    this.host.changed({ shadows: true, feeds: true });
  }

  private async load(i: number, slot: Slot) {
    try {
      const tg = await Tiger.create("stand", this.host.t, undefined, null, lookOf(slot.a));
      if (this.disposed || !this.host.alive() || this.slots[i] !== slot) {
        tg.dispose();
        return;
      }
      slot.tiger = tg;
      this.host.root.add(tg.root);
      dressUp(tg, slot.a);
      this.place(i);
      this.host.addBlob(tg.root);
      this.host.changed({ shadows: true, feeds: true, warm: true });
    } catch {
      // ohne diese Figur weiter
    }
  }

  private drop(s: Slot) {
    if (!s.tiger) return;
    this.host.dropBlocker(s.tiger.root);
    s.tiger.root.removeFromParent();
    s.tiger.dispose();
    s.tiger = null;
  }

  private place(i: number) {
    const s = this.slots[i];
    const tg = s?.tiger;
    if (!tg) return;
    const a = s.a;
    const c = CAST.find((x) => x.id === a.cast) ?? CAST[0];
    tg.root.position.set(a.x, this.groundAt(a.x, a.z) ?? STAGE.y, a.z);
    tg.root.rotation.y = a.ry;
    tg.root.userData.item = { vocab: c.she ? "actress" : "actor", block: true, actor: i } satisfies ItemMeta;
    tg.root.updateMatrixWorld(true);
    this.host.updateBlocker(tg.root);
  }

  /** Darsteller i (Ziehen im Raum): an erlaubten Platz setzen; false = dort geht es nicht */
  moveActor(i: number, x: number, z: number) {
    const a = this.state.actors[i];
    if (!a) return false;
    const [cx, cz] = clampStage(x, z);
    if (this.groundAt(cx, cz) === null) return false;
    this.state.actors[i] = { ...a, x: cx, z: cz };
    if (this.slots[i]) this.slots[i].a = this.state.actors[i];
    this.place(i);
    this.host.changed({ shadows: true, feeds: true });
    return true;
  }

  actorRoot(i: number) {
    return this.slots[i]?.tiger?.root ?? null;
  }

  gesture(i: number, kind: "wave" | "nod" | "cheer") {
    this.slots[i]?.tiger?.play(kind);
  }

  commit() {
    this.host.emit(structuredClone(this.state));
  }

  setFur(k: number) {
    this.slots.forEach((s) => s.tiger?.setFur(k));
  }

  openEyes() {
    this.slots.forEach((s) => s.tiger?.openEyes());
  }

  /** alle Darsteller (für Aufnahmen der Umgebung ausblenden) */
  tigers() {
    const out: THREE.Object3D[] = [];
    this.slots.forEach((s) => {
      if (s.tiger) out.push(s.tiger.root);
    });
    return out;
  }

  // -------------------------------------------------------------------------
  // Zustand von der Oberfläche
  // -------------------------------------------------------------------------

  apply(next: FilmState) {
    const prevSet = this.setId;
    this.state = structuredClone(next);
    this.state.cam.pan = clamp(this.state.cam.pan, -PAN_MAX, PAN_MAX);
    this.state.cam.tilt = clamp(this.state.cam.tilt, TILT_MIN, TILT_MAX);
    if (next.set !== prevSet) this.buildSet(next.set);
    this.syncActors();
    this.host.changed({ feeds: true });
  }

  /** Kamera aus dem Sucher bewegen (Ziehen, Mausrad) */
  nudge(d: { pan?: number; tilt?: number; dolly?: number; crane?: number }) {
    const c = this.state.cam;
    if (d.pan) c.pan = clamp(c.pan + d.pan, -PAN_MAX, PAN_MAX);
    if (d.tilt) c.tilt = clamp(c.tilt + d.tilt, TILT_MIN, TILT_MAX);
    if (d.dolly) c.dolly = clamp(c.dolly + d.dolly, 0, 1);
    if (d.crane) c.crane = clamp(c.crane + d.crane, 0, 1);
  }

  // -------------------------------------------------------------------------
  // Kamera
  // -------------------------------------------------------------------------

  private poseRig() {
    const c = this.cur;
    const p = camPose(c);
    const r = this.rig;
    r.root.position.set(STAGE.track.x, 0, p.dollyZ);
    r.arm.rotation.x = p.arm;
    r.level.rotation.x = -p.arm;
    r.pan.rotation.y = c.pan;
    r.tilt.rotation.x = c.tilt;
    r.root.updateMatrixWorld(true);
    const fc = this.feedCam;
    if (fc) {
      fc.position.set(...p.eye);
      fc.rotation.set(c.tilt, c.pan, 0, "YXZ");
      fc.fov = THREE.MathUtils.radToDeg(this.fovNow);
      fc.updateProjectionMatrix();
      fc.updateMatrixWorld(true);
    }
  }

  /** Was die Kamera gerade sieht: Lage des Objektivs, Blickrichtung, senkrechter Bildwinkel (16:9) */
  pose() {
    const p = camPose(this.cur);
    return { eye: new THREE.Vector3(...p.eye), yaw: this.cur.pan, pitch: this.cur.tilt, fov: this.fovNow };
  }

  /** Ziel der Einstellungsgrößen: Darsteller (Kopf) oder die Mitte des Sets */
  private aim(i: number, center: number): [number, number, number] {
    const a = this.state.actors[i];
    if (a) return [a.x, (this.groundAt(a.x, a.z) ?? STAGE.y) + center, a.z];
    return [0, STAGE.y + center, -4.6];
  }

  info(): FilmInfo {
    const p = camPose(this.cur);
    const list = this.state.actors;
    let i = this.state.target;
    if (i < 0 || !list[i]) {
      // nächste Figur in Blickrichtung, sonst das Set
      let best = -1;
      let bd = Infinity;
      list.forEach((a, k) => {
        const v = [a.x - p.eye[0], STAGE.y + 1.1 - p.eye[1], a.z - p.eye[2]];
        const len = Math.hypot(v[0], v[1], v[2]);
        const cos = (v[0] * p.dir[0] + v[1] * p.dir[1] + v[2] * p.dir[2]) / len;
        if (cos > 0.9 && len < bd) {
          bd = len;
          best = k;
        }
      });
      i = best;
    }
    const t = this.aim(i, 1.0);
    const dist = Math.hypot(t[0] - p.eye[0], t[1] - p.eye[1], t[2] - p.eye[2]);
    const frameH = 2 * dist * Math.tan(this.fovNow / 2);
    return { shot: shotOf(frameH), dist, height: p.eye[1] };
  }

  /**
   * Einstellungsgröße herstellen: Kranhöhe, Abstand (Wagen auf der Schiene), Schwenk und Neigung aufs
   * Ziel. `fit`: passt das mit diesem Objektiv auf die Schiene – oder müsste die Kamera näher heran
   * (near) bzw. weiter weg (far)?
   */
  frame(shot: Shot): { cam: FilmCam; fit: "ok" | "near" | "far" } {
    const J = STAGE.jib;
    const T = STAGE.track;
    const cam = { ...this.state.cam };
    const spec = SHOT_SPEC[shot];
    const i = this.state.target >= 0 ? this.state.target : shot === "totale" ? -1 : this.state.actors.length ? 0 : -1;
    const [gx, ty, gz] = this.aim(i, spec.center);
    const gy = ty - spec.center;
    const vf = lensFov(cam.lens);
    const d = spec.frame / 2 / Math.tan(vf / 2);
    const eyeY = gy + spec.height;
    const sa = (eyeY - 0.1 - J.h + J.drop) / J.len;
    const a = Math.asin(clamp(sa, -1, 1));
    cam.crane = clamp((a - J.a0) / (J.a1 - J.a0), 0, 1);
    const aa = J.a0 + cam.crane * (J.a1 - J.a0);
    const dy = ty - eyeY;
    const dh = Math.sqrt(Math.max(0.01, d * d - dy * dy));
    const dx = gx - T.x;
    const ez = gz + Math.sqrt(Math.max(0, dh * dh - dx * dx));
    const zd = ez + 0.45 + J.fwd + Math.cos(aa) * J.len;
    const dolly = (zd - T.z0) / (T.z1 - T.z0);
    const fit: "ok" | "near" | "far" = dolly < -0.02 ? "near" : dolly > 1.02 ? "far" : "ok";
    cam.dolly = clamp(dolly, 0, 1);
    for (let k = 0; k < 3; k++) {
      const p = camPose(cam);
      const vx = gx - p.eye[0];
      const vy = ty - p.eye[1];
      const vz = gz - p.eye[2];
      cam.pan = clamp(Math.atan2(-vx, -vz), -PAN_MAX, PAN_MAX);
      cam.tilt = clamp(Math.atan2(vy, Math.hypot(vx, vz)), TILT_MIN, TILT_MAX);
    }
    return { cam, fit };
  }

  /**
   * Je Bild: Kamera gleitet zum Ziel, Darsteller schauen und blinzeln. `viewer`: Augenpunkt der
   * betrachtenden Person (Darsteller blinzeln nur, wenn jemand in der Nähe ist).
   */
  update(dt: number, now: number, viewer: THREE.Vector3, camera: THREE.Camera): { cam: boolean; anim: boolean } {
    let moving = false;
    const c = this.cur;
    const tg = this.state.cam;
    for (const k of ["dolly", "crane", "pan", "tilt"] as const) {
      const v = damp(c[k], tg[k], 9, dt);
      if (Math.abs(v - tg[k]) < 2e-4) {
        if (c[k] !== tg[k]) moving = true;
        c[k] = tg[k];
      } else {
        c[k] = v;
        moving = true;
      }
    }
    c.lens = tg.lens;
    const fovT = lensFov(tg.lens);
    const nf = damp(this.fovNow, fovT, 8, dt);
    if (Math.abs(nf - fovT) < 1e-4) {
      if (this.fovNow !== fovT) moving = true;
      this.fovNow = fovT;
    } else {
      this.fovNow = nf;
      moving = true;
    }
    if (moving) this.poseRig();
    if (this.spec.boom && (moving || Number.isNaN(this.boomAt))) this.aimBoom(this.spec.boom);

    // Darsteller: Blick zum nächsten Gegenüber, sonst geradeaus
    let anim = false;
    const heads = this.slots.map((s) => (s.tiger ? s.tiger.headWorld : null));
    this.slots.forEach((s, i) => {
      const t = s.tiger;
      if (!t) return;
      const a = s.a;
      const fx = Math.sin(a.ry);
      const fz = Math.cos(a.ry);
      let best: THREE.Vector3 | null = null;
      let bd = 4.5;
      heads.forEach((h, k) => {
        if (!h || k === i) return;
        const vx = h.x - a.x;
        const vz = h.z - a.z;
        const len = Math.hypot(vx, vz);
        if (len < bd && (vx * fx + vz * fz) / Math.max(1e-3, len) > -0.15) {
          bd = len;
          best = h;
        }
      });
      const base = t.headWorld;
      if (best) this.gazeV.copy(best);
      else this.gazeV.set(a.x + fx * 3, base.y > 0 ? base.y : STAGE.y + 1.25, a.z + fz * 3);
      // nur in der Nähe und im Bild lebendig (spart Bilder)
      this.tmpV.copy(base).project(camera);
      const onScreen = this.tmpV.z < 1 && Math.abs(this.tmpV.x) < 1.1 && Math.abs(this.tmpV.y) < 1.1;
      const near = viewer.distanceTo(base) < 16;
      if (t.update(dt, now, this.gazeV, onScreen && near)) anim = true;
    });
    return { cam: moving, anim };
  }

  /** Tonangel wie beim Tonmann: nur so hoch wie nötig, damit das Mikrofon nicht ins Bild hängt */
  private aimBoom(pole: THREE.Object3D) {
    const tip = pole.userData.tip as THREE.Vector3 | undefined;
    if (!tip) return;
    const c = this.cur;
    const p = camPose(c);
    const tv = Math.tan(this.fovNow / 2) * 1.04;
    const th = tv * (16 / 9);
    const sp = Math.sin(c.pan);
    const cp = Math.cos(c.pan);
    const st = Math.sin(c.tilt);
    const ct = Math.cos(c.tilt);
    const w = this.tmpV;
    // die ganze Angel muss außerhalb des Bildes bleiben: Punkte vom Gelenk bis zum Mikrofon
    const out = (a: number) => {
      pole.rotation.x = a;
      pole.updateMatrixWorld(true);
      for (const k of [0.35, 0.55, 0.75, 0.9, 1]) {
        w.copy(tip).multiplyScalar(k).applyMatrix4(pole.matrixWorld);
        const vx = w.x - p.eye[0];
        const vy = w.y - p.eye[1];
        const vz = w.z - p.eye[2];
        const z = -vx * sp * ct + vy * st - vz * cp * ct;
        if (z < 0.2) continue;
        const x = (vx * cp - vz * sp) / z;
        const y = (vx * sp * st + vy * ct + vz * cp * st) / z;
        if (Math.abs(x) <= th && y <= tv) return false;
      }
      return true;
    };
    let a = 0;
    while (a > -1.1 && !out(a)) a -= 0.02;
    pole.rotation.x = a;
    pole.updateMatrixWorld(true);
    if (Math.abs(a - this.boomAt) > 1e-3 || Number.isNaN(this.boomAt)) {
      this.boomAt = a;
      this.host.changed({ shadows: true });
    }
  }

  dispose() {
    this.disposed = true;
    this.slots.forEach((s) => this.drop(s));
    this.slots = [];
    this.backTex?.dispose();
    this.blank.dispose();
    this.ownGeos.forEach((g) => g.dispose());
    this.cache.forEach((e) =>
      e.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.userData.baked) m.geometry.dispose();
      }),
    );
    this.cache.clear();
  }
}
