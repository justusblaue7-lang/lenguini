import * as THREE from "three";
import { trRoom } from "../room-i18n";
import type { TargetLang } from "../vocab";
import { SketchPipeline, FAR, type FrameOpts } from "./pipeline";
import { Walker, type Pos, type WalkZone } from "./nav";
import { MatBank, setBank, setBevel, setSegmentScale, bake, G, LAYER_DOUBLE, LAYER_MARK, LAYER_SOFT, LAYER_SOLID, disposeGeometryCache, sortDoubleSided, type ItemMeta, type V3 } from "./kit";
import { quality } from "./quality";
import { floorScan, setScan, setSurfaceAnisotropy, surfacesReady, ROOM_ENV } from "./surfaces";
import { loadGi, ProbeGrid } from "./gi";
import { patchLightChunks, WIN, WindowLight } from "./window-light";
import { loadModels, model, releaseModels } from "./models";
import { CATALOG_MODELS, ROOM_MODELS } from "./rooms/models";
import { setTextureScale, blobTexture, artwork, imageTexture, photoTexture, canvasTex, setMaxAnisotropy, rng, SANS, SERIF, ART_STYLES, loadHands, texSize } from "./textures";
import { arcLamp, loungeChair, plantFig, shelving, coffeeTable } from "./furniture";
import { studioFloorTexture } from "./props-studio";
import type { CitySpec, FigureSpec, Mood, PlanRect, RoomCtx, RoomDef, SpotView, PlaceOpts, TutorSpec } from "./ctx";
import { Tiger, tigerGeometry, prewarmTiger, type TigerGesture } from "./tiger";
import { cityPiece, CELL } from "./city-pieces";
import { COLS, ROWS, PIECES, cellFree, evaluate, freeCell, type CityPiece, type PieceKind, type Scenario } from "../city";
import { BUILDERS } from "./rooms";
import { prefetchBackdropFor } from "./backdrop-urls";
import type { FilmStage, StageHost } from "./film/stage";
import { STAGE, loadFilm, viewfinderFrame, type FilmCam, type FilmInfo, type FilmState, type SetId, type Shot } from "../film";
import type { RoomId } from "../rooms";
import type { AddedItem, CatalogKind, FloorId, LightId, Placement, RoomLook } from "../store";
import type { VocabKey } from "../vocab";
import type { CoverId } from "../verlag";
import type { LengioneState } from "../lengione";
import type { Kluft } from "../berufe";
import type { KompassFace } from "../kompass-face";
import { getSituationState } from "../store";

/**
 * Der begehbare Raum: Laufen (WASD/Pfeile, Klick auf den Boden), Umsehen (Ziehen), Zoomen (Rad,
 * Zwei-Finger), Inspizieren (Klick auf Objekte mit Aufgabe), Wörter im Raum (Überfahren/Klick),
 * Gestalten (Möbel verschieben, drehen, entfernen, hinzufügen).
 * Gerendert wird nur bei Bedarf; in Bewegung mit angepasster Auflösung, im Stand gestochen scharf
 * (bis zu 64 versetzte Bilder werden gemittelt: glatte Kanten, weiche Schatten, matte Spiegelungen).
 * Lenguini, der Tiger, kommt als Tutor erst auf Wunsch dazu (`setTutor`); in der Stadt der Zukunft lässt sich das
 * Stadtmodell Baustein für Baustein umbauen.
 */

export interface PickInfo {
  vocab: VocabKey | null;
  spot: string | null;
  movable: boolean;
  id: string | null;
  tutor?: boolean;
  piece?: string | null;
  /** Darsteller am Filmset (Index der Rolle) */
  actor?: number | null;
}

export interface ViewerEvents {
  onHover?(info: PickInfo | null): void;
  onWord?(info: PickInfo, x: number, y: number): void;
  onInspect?(spot: string | null): void;
  onSelect?(id: string | null): void;
  onLayout?(layout: Record<string, Placement>, added: AddedItem[]): void;
  /** Grundriss neu (nach Laden und jeder Möbeländerung) */
  onPlan?(plan: PlanData): void;
  onActivity?(): void;
  /** Klick auf Lenguini */
  onTutor?(): void;
  /** Stadtmodell umgebaut */
  onCity?(pieces: CityPiece[]): void;
  /** Baustein ausgewählt (oder keiner) */
  onCitySelect?(id: string | null): void;
  /** Filmset: Zustand hat sich in der Engine geändert (Darsteller gezogen, Kamera im Sucher bewegt) */
  onFilm?(s: FilmState): void;
  /** Filmset: Darsteller angeklickt */
  onActor?(i: number): void;
}

export interface PlanData {
  w: number;
  d: number;
  items: { x: number; z: number; w: number; d: number; rot: number; level: number }[];
  rects: PlanRect[];
  spots: { id: string; x: number; z: number }[];
}

type Mode = "explore" | "customize";

const EYE = 1.62;
/** Untergrenze der Auflösung (Pixel je CSS-Pixel), wenn ein Rechner nicht mitkommt */
const MIN_DPR = 0.55;
/** höchstens so viele Bildpunkte je Bild und Stufe – darüber sinkt die Auflösung von selbst */
const PIXEL_BUDGET: Record<"phone" | "mid" | "high", number> = { phone: 1.8e6, mid: 2.1e6, high: 4.2e6 };
const MOODS: Record<LightId, Mood> = {
  morgen: { elev: 0.3, az: -0.35, sun: "#ffe0bd", si: 5.5, sky: "#e8eef5", ground: "#ddd0bf", hi: 3.0, bulb: 1.6, glass: "#fdf8f0", gi: 2.6, exp: 1.35, lamp: 0 },
  mittag: { elev: 0.82, az: 0.05, sun: "#fff5e8", si: 6.2, sky: "#f1f2f3", ground: "#e2d6c6", hi: 3.2, bulb: 1.6, glass: "#ffffff", gi: 2.8, exp: 1.35, lamp: 0 },
  abend: { elev: 0.17, az: 0.4, sun: "#ffa95e", si: 6.5, sky: "#f0d9c4", ground: "#cdb39a", hi: 2.3, bulb: 3.2, glass: "#ffe1bf", gi: 2.3, exp: 1.4, lamp: 4 },
  nacht: { elev: 0.6, az: 0, sun: "#9fb2d6", si: 0, sky: "#5d6680", ground: "#3a3029", hi: 1.0, bulb: 4.5, glass: "#273042", gi: 1, exp: 1.55, lamp: 14 },
};

const FLOOR_SCANS: Partial<Record<FloorId, { name: string; repeat: number; rough: number; normal: number; roughK: number }>> = {
  eiche: { name: "oak", repeat: 0.95, rough: 0.34, normal: 0.6, roughK: 0.72 },
  nuss: { name: "walnutfloor", repeat: 1.0, rough: 0.45, normal: 0.8, roughK: 0.75 },
  fischgrat: { name: "herringbone", repeat: 1.05, rough: 0.3, normal: 0.6, roughK: 0.62 },
  beton: { name: "concrete", repeat: 0.8, rough: 0.42, normal: 0.7, roughK: 0.78 },
};

/** Grundstimmung je Raum (nur zum Vorausladen; gültig ist `defaults.light` im Bauplan) */
const DEFAULT_LIGHT: Partial<Record<RoomId, LightId>> = { bestseller: "nacht", studio: "abend" };

interface Spot {
  obj: THREE.Object3D;
  view: SpotView;
  anchor: THREE.Vector3;
  /** Lage beim Laden (fahrende Objekte: Ansicht wandert mit) */
  home?: THREE.Vector3;
}

interface Tween {
  from: { p: THREE.Vector3; yaw: number; pitch: number; fov: number };
  to: { p: THREE.Vector3; yaw: number; pitch: number; fov: number };
  t0: number;
  dur: number;
  lift: number;
  done?: () => void;
}

interface Loaded {
  id: RoomId;
  def: RoomDef;
  root: THREE.Group;
  spots: Map<string, Spot>;
  movables: Map<string, { obj: THREE.Object3D; home: Placement; level: number }>;
  added: Map<string, { obj: THREE.Object3D; item: AddedItem }>;
  arts: { m: THREE.MeshLambertMaterial; aspect: number; style: number; foto: THREE.Texture | null }[];
  signs: { m: THREE.MeshLambertMaterial; aspect: number }[];
  /** Whiteboard-Flächen (Vorschau des eigenen Boards) */
  boards: { m: THREE.MeshLambertMaterial; aspect: number; blank: THREE.Texture; img: THREE.Texture | null }[];
  rects: PlanRect[];
  levels: number[];
  wall: THREE.MeshLambertMaterial;
  floor: THREE.MeshLambertMaterial;
  accent: THREE.MeshLambertMaterial;
  glass: THREE.MeshBasicMaterial;
  bulb: THREE.MeshBasicMaterial;
  lamps: THREE.PointLight[];
  look: RoomLook | null;
  place: { name: string };
  tiger: Tiger | null;
  tutor: TutorSpec | null;
  city: CityState | null;
  moodHooks: ((id: LightId) => void)[];
  /** Kamerabilder für Monitore (siehe RoomCtx.feed) */
  feeds: { rt: THREE.WebGLRenderTarget; cam: THREE.PerspectiveCamera; hide: THREE.Object3D[]; screens?: THREE.Mesh[]; stale?: boolean }[];
  /** Filmset (nur Raum E) */
  film: FilmStage | null;
  /** weitere Figuren (z. B. Legerio, der Verleger) */
  figures: { spec: FigureSpec; tiger: Tiger }[];
  /** Buchumschläge aus dem Verlag (siehe RoomCtx.coverSlot) */
  covers: { m: THREE.MeshLambertMaterial; list: "own" | "shop"; slot: number; fallback: THREE.Texture; ei: number; tex: THREE.Texture | null; key: string }[];
  /** Stadtplan von Lengione (siehe RoomCtx.mapSlot) */
  maps: { m: THREE.MeshLambertMaterial; tex: THREE.CanvasTexture | null; key: string }[];
  /** Berufskompass (Raum A): Zifferblatt, Nadel (Winkel in Grad ab Norden, Schwung, Ziel) */
  kompass: { faces: { m: THREE.MeshLambertMaterial; tex: THREE.CanvasTexture | null; key: string }[]; needle: THREE.Object3D | null; deg: number; vel: number; target: number | null };
  /** Übersetzung in die Raumsprache */
  t: (de: string, en: string) => string;
}

/** Ein Buch für einen Umschlag-Platz im Raum (Titel schon in der Raumsprache) */
export interface BookFace {
  cover: CoverId;
  title: string;
  author: string;
}

interface CityState {
  spec: CitySpec;
  group: THREE.Group;
  pieces: Map<string, { obj: THREE.Object3D; piece: CityPiece; ring: THREE.Mesh | null }>;
  list: CityPiece[];
  scenario: Scenario;
  ringOk: THREE.MeshBasicMaterial;
  ringBad: THREE.MeshBasicMaterial;
}

/** Haltungen der Tutoren in den Räumen (für das Vorrechnen im Hintergrund) */
export const TUTOR_POSES: { pose: "stand" | "sit" | "sitBook"; seat?: number }[] = [
  { pose: "sit", seat: 0.44 },
  { pose: "stand" },
  { pose: "sitBook", seat: 0.45 },
  { pose: "sit", seat: 0.47 },
];

/** Halton-Folge für den Subpixel-Versatz */
function halton(i: number, b: number) {
  let f = 1;
  let r = 0;
  while (i > 0) {
    f /= b;
    r += f * (i % b);
    i = Math.floor(i / b);
  }
  return r;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class RoomViewer {
  private pipe: SketchPipeline;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.05, FAR);
  private walker = new Walker();
  private bank = new MatBank();
  private room: Loaded | null = null;
  private raycaster = new THREE.Raycaster();
  private sun = new THREE.DirectionalLight("#ffffff", 2.5);
  private hemi = new THREE.HemisphereLight("#eef1f4", "#d8cbb8", 1.2);
  private blobMat: THREE.MeshBasicMaterial;
  private cursor: THREE.Mesh;
  /** gebackenes Raumlicht */
  private grid = new ProbeGrid();
  private envRT: THREE.WebGLCubeRenderTarget | null = null;
  private envCam: THREE.CubeCamera | null = null;
  private pmrem: THREE.PMREMGenerator | null = null;
  private pmremRT: THREE.WebGLRenderTarget | null = null;
  private envDirty = false;
  private floorTex = new Map<FloorId, THREE.Texture>();
  private artTex = new Map<string, THREE.Texture>();

  private pos: Pos = { x: 0, y: 0, z: 0, level: 0 };
  private eye = new THREE.Vector3(0, EYE, 0);
  private yaw = 0;
  private pitch = 0;
  private fov = 62;
  private yawT = 0;
  private pitchT = 0;
  private fovT = 62;
  /** Grund-Blickwinkel: im Hochformat weiter, damit der Raum nicht wie durchs Schlüsselloch wirkt */
  private baseFov = 62;
  private vel = new THREE.Vector2();
  private keys = new Set<string>();
  private suspended = false;
  private boardImage: HTMLCanvasElement | null = null;
  private tween: Tween | null = null;
  private fade = 0;
  private fadeAnim: { t0: number; mid: () => void; fired: boolean } | null = null;

  private mode: Mode = "explore";
  private hovered: THREE.Object3D | null = null;
  private selected: THREE.Object3D | null = null;
  private inspecting: string | null = null;
  private markers: Record<string, HTMLElement | null> = {};
  private hoverLabel: HTMLElement | null = null;
  private player: SVGGElement | null = null;
  private pointer = { x: 0, y: 0, inside: false };
  private pointers = new Map<number, { x: number; y: number }>();
  private down: { x: number; y: number; t: number; mode: "look" | "item" | "pinch" | "piece" | "film" | "actor" | "spin"; moved: number; d0?: number; fov0?: number; grab?: THREE.Vector3; actor?: number } | null = null;
  private needPick = false;
  private accumN = 0;
  /** gemittelte Bilder in Lenguinis Ausschnitt seit seiner letzten Bewegung */
  private regN = 999;
  private frameNo = 0;
  private feedsDirty = false;
  /** nur die Darsteller bewegen sich: Monitore mit Fernsehtakt nachziehen statt in jedem Bild */
  private feedsAnim = false;
  private feedsAt = 0;
  private feedFrustum = new THREE.Frustum();
  private feedMat = new THREE.Matrix4();
  private maxAccum = 24;
  private tutorBubble: HTMLElement | null = null;
  private citySel: string | null = null;
  private pieceDrag: { id: string; c: number; r: number; moved: boolean } | null = null;
  /** Sucher der Filmkamera: der Bildschirm zeigt, was die Kamera am Kran sieht */
  private filmOn = false;
  /** gewünschter Zustand des Filmsets (von der Oberfläche; gilt auch für den nächsten Besuch) */
  private filmWant: FilmState | null = null;
  private filmTimer = 0;

  private raf = 0;
  private lastT = 0;
  private lastActive = 0;
  private dirty = true;
  private lastMatrix = new THREE.Matrix4();
  private frameTimes: number[] = [];
  private renderedScale = 1;
  private disposed = false;
  private ro: ResizeObserver;
  private reduced: boolean;
  private cssW = 1;
  private cssH = 1;

  constructor(
    private canvas: HTMLCanvasElement,
    private ev: ViewerEvents,
    opts: { reducedMotion: boolean },
  ) {
    this.reduced = opts.reducedMotion;
    const q = quality();
    this.maxAccum = q.accum;
    this.initSteady();
    setTextureScale(q.tex);
    setBevel(q.tier !== "phone");
    setSegmentScale(q.tier === "high" ? 1.6 : q.tier === "mid" ? 1.25 : 1);
    patchLightChunks();
    this.pipe = new SketchPipeline(canvas);
    setMaxAnisotropy(this.pipe.renderer.capabilities.getMaxAnisotropy());
    setSurfaceAnisotropy(this.pipe.renderer.capabilities.getMaxAnisotropy());
    this.scene.add(this.grid);
    this.camera.rotation.order = "YXZ";

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(q.shadow, q.shadow);
    this.sun.shadow.radius = 3;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target, this.hemi);

    this.blobMat = new THREE.MeshBasicMaterial({ color: "#3a2a1f", alphaMap: blobTexture(), transparent: true, opacity: 0.3, depthWrite: false });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.25, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color("#F26A21").multiplyScalar(1.4), transparent: true, opacity: 0.9, depthWrite: false }),
    );
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.2, 48), new THREE.MeshBasicMaterial({ color: "#F26A21", transparent: true, opacity: 0.12, depthWrite: false }));
    ring.add(disc);
    ring.rotation.x = -Math.PI / 2;
    ring.layers.set(LAYER_SOFT);
    disc.layers.set(LAYER_SOFT);
    ring.visible = false;
    ring.renderOrder = 10;
    this.cursor = ring;
    this.scene.add(ring);

    this.raycaster.layers.enable(LAYER_SOFT);
    this.raycaster.layers.enable(LAYER_DOUBLE);

    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointercancel", this.onUp);
    canvas.addEventListener("pointerleave", this.onLeave);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    canvas.addEventListener("contextmenu", this.onContext);
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);

    canvas.addEventListener("webglcontextlost", this.onContextLost);
    canvas.addEventListener("webglcontextrestored", this.onContextBack);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  // -------------------------------------------------------------------------
  // Raum laden
  // -------------------------------------------------------------------------

  async load(id: RoomId, look: RoomLook, lang: TargetLang, placeName: string) {
    this.unloadRoom();
    this.initEnv();
    this.bank.setEnv(this.pmremRT?.texture ?? null);
    // Möbel und Dinge holen, bevor gebaut wird; Raumlicht und Aussicht laden schon nebenher
    const seq = ++this.loadSeq;
    void loadGi(id, look.light ?? DEFAULT_LIGHT[id] ?? "mittag");
    prefetchBackdropFor(id);
    releaseModels(ROOM_MODELS[id]);
    // Filmset nur im Studio: die Kulissen sind groß und kommen erst hier dazu
    const filmP = id === "studio" ? import("./film/stage") : null;
    await Promise.race([Promise.all([loadModels([...ROOM_MODELS[id], ...(look.added.length ? CATALOG_MODELS : [])]), loadHands(), filmP]), new Promise((r) => setTimeout(r, 20000))]);
    const filmMod = filmP ? await filmP : null;
    if (this.disposed || seq !== this.loadSeq) return;
    this.ev.onInspect?.(null);
    this.ev.onSelect?.(null);
    this.lastHoverKey = "x";
    this.emitHover(null);
    setBank(this.bank);
    const t = (de: string, en: string) => trRoom(lang, de, en);
    const root = new THREE.Group();
    const wall = this.bank.lambert("#ffffff", { unique: true, surf: "plaster" });
    const floor = this.bank.lambert("#ffffff", { unique: true, surf: "floor" });
    const accent = this.bank.lambert("#F26A21", { unique: true, surf: "velvet" });
    const glass = this.bank.basic("#ffffff", { unique: true, hdr: 2.6 });
    const bulb = this.bank.basic("#ffe7c7", { unique: true, hdr: 1.2 });
    const spots = new Map<string, Spot>();
    const movables: Loaded["movables"] = new Map();
    const arts: Loaded["arts"] = [];
    const signs: Loaded["signs"] = [];
    const boards: Loaded["boards"] = [];
    const rects: PlanRect[] = [];
    const lampPositions: V3[] = [];
    this.walker = new Walker();
    const levels = [0, 3];
    let tutorSpec: TutorSpec | null = null;
    const figureSpecs: FigureSpec[] = [];
    const covers: Loaded["covers"] = [];
    const maps: Loaded["maps"] = [];
    const kompass: Loaded["kompass"] = { faces: [], needle: null, deg: 0, vel: 0, target: null };
    let citySpec: CitySpec | null = null;
    const moodHooks: ((id: LightId) => void)[] = [];
    const feeds: Loaded["feeds"] = [];
    const waits: Promise<unknown>[] = [];
    let loadedRef: Loaded | null = null;
    const filmBox: { s: FilmStage | null } = { s: null };
    this.filmOn = false;

    const ctx: RoomCtx = {
      t,
      root,
      wall,
      floor,
      accent,
      glass,
      bulb,
      levels,
      place: (obj, x, z, ry = 0, o: PlaceOpts = {}) => {
        const level = o.level ?? o.meta?.level ?? 0;
        obj.position.set(x, o.y ?? levels[level] ?? 0, z);
        obj.rotation.y = ry;
        if (o.meta) obj.userData.item = { ...(obj.userData.item ?? {}), ...o.meta, level };
        else if (obj.userData.item) obj.userData.item.level = level;
        if (o.bake !== false) bake(obj);
        // Leuchter hängen um ihre eigene Lichtquelle: kein Schattenwurf
        if (obj.userData.item?.vocab === "chandelier" || obj.userData.item?.vocab === "pendantLamp") obj.traverse((c) => (c.castShadow = false));
        root.add(obj);
        this.addBlob(obj);
        this.updateBlocker(obj);
        const meta = obj.userData.item as ItemMeta | undefined;
        if (meta?.movable && meta.id) movables.set(meta.id, { obj, home: { x, z, rot: ry }, level });
        return obj;
      },
      spot: (sid, obj, view) => {
        obj.userData.item = { ...(obj.userData.item ?? {}), spot: sid };
        spots.set(sid, { obj, view, anchor: new THREE.Vector3() });
      },
      zone: (z: WalkZone) => this.walker.zones.push(z),
      block: (x0, z0, x1, z1, level = 0) => {
        this.walker.blockers.set(Symbol("fest"), { x0, z0, x1, z1, level });
      },
      lampLight: (p) => {
        if (lampPositions.length < 4) lampPositions.push(p);
      },
      artSlot: (aspect, style, foto) => {
        const ft = foto ? photoTexture(`/situation-rooms/fotos/${foto}${quality().tier === "phone" ? "-s" : ""}.webp`, "#8a8f94", () => (this.dirty = true)) : null;
        const m = this.bank.lambert("#ffffff", { unique: true, map: ft ?? this.art(style, aspect) });
        arts.push({ m, aspect, style, foto: ft });
        return m;
      },
      signSlot: (aspect) => {
        const m = this.bank.lambert("#ffffff", { unique: true });
        signs.push({ m, aspect });
        return m;
      },
      boardSlot: (aspect, o = {}) => {
        const blank = blankBoardTexture(aspect);
        const m = this.bank.lambert("#ffffff", { unique: true, map: blank, emissive: "#ffffff", ei: o.glow ?? 0.12 });
        m.emissiveMap = blank;
        boards.push({ m, aspect, blank, img: null });
        if (this.boardImage) this.applyBoardImage(boards[boards.length - 1], this.boardImage);
        return m;
      },
      plan: (r) => rects.push(r),
      tutor: (spec) => {
        tutorSpec = spec;
      },
      figure: (spec) => {
        figureSpecs.push(spec);
      },
      coverSlot: (list, slot, o = {}) => {
        const fallback = o.fallback ?? this.blankCover();
        const m = this.bank.lambert("#ffffff", { unique: true, map: fallback, surf: "paper" });
        if (o.ei) {
          m.emissive = new THREE.Color("#ffffff");
          m.emissiveMap = fallback;
          m.emissiveIntensity = o.ei;
        }
        covers.push({ m, list, slot, fallback, ei: o.ei ?? 0, tex: null, key: "" });
        return m;
      },
      mapSlot: () => {
        const m = this.bank.lambert("#F1E8D5", { unique: true, surf: "paper" });
        maps.push({ m, tex: null, key: "" });
        return m;
      },
      kompassFace: () => {
        // leuchtet ein wenig selbst (Anzeige): auch in der Nachtstimmung lesbar
        const m = this.bank.lambert("#F4EDE2", { unique: true, surf: "paper", emissive: "#ffffff", ei: 0.1 });
        kompass.faces.push({ m, tex: null, key: "" });
        return m;
      },
      kompassNeedle: (obj) => {
        kompass.needle = obj;
      },
      city: (spec) => {
        citySpec = spec;
      },
      onMood: (cb) => moodHooks.push(cb),
      feed: (view, w = 640, h = 360) => {
        const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
        const cam = new THREE.PerspectiveCamera(view.fov ?? 40, w / h, 0.05, 80);
        cam.position.set(...view.eye);
        cam.lookAt(new THREE.Vector3(...view.look));
        cam.updateMatrixWorld(true);
        cam.layers.set(LAYER_SOLID);
        cam.layers.enable(LAYER_SOFT);
        cam.layers.enable(LAYER_DOUBLE);
        feeds.push({ rt, cam, hide: [] });
        return rt.texture;
      },
      exposure: this.pipe.comp.uniforms.uExposure as THREE.IUniform<number>,
      invalidate: () => {
        if (this.room && this.room === loadedRef) {
          this.dirty = true;
          this.feedsDirty = true;
        }
      },
      wait: (p, ms) => {
        waits.push(Promise.race([p.catch(() => undefined), new Promise((res) => setTimeout(res, ms))]));
      },
      alive: () => !this.disposed && (loadedRef === null || this.room === loadedRef),
      stage: (spec) => {
        if (!filmMod) throw new Error("Filmset gibt es nur im Studio");
        const host: StageHost = {
          t,
          root,
          bulb,
          feedCam: (tex) => feeds.find((f) => f.rt.texture === tex)?.cam ?? null,
          addBlob: (o) => this.addBlob(o),
          updateBlocker: (o) => this.updateBlocker(o),
          dropBlocker: (o) => {
            this.walker.blockers.delete(o);
          },
          changed: (o) => {
            if (!loadedRef || this.room !== loadedRef) return;
            if (o.shadows) this.shadowsDirty();
            if (o.env) this.envDirty = true;
            if (o.warm) this.warmTextures();
            this.feedsDirty = true;
            this.dirty = true;
          },
          alive: () => !this.disposed && (loadedRef === null || this.room === loadedRef),
          emit: (st) => {
            this.filmWant = structuredClone(st);
            if (this.room === loadedRef) this.ev.onFilm?.(st);
          },
        };
        const stage = new filmMod.FilmStage(host, spec, this.filmWant ?? loadFilm());
        filmBox.s = stage;
        moodHooks.push((m) => stage.mood(m));
        return { rigRoot: stage.rigRoot };
      },
    };

    const def = BUILDERS[id](ctx);
    // Lenguinis Netze schon anfordern (rechnet im Worker, während der Raum entsteht)
    const tigerGeo = tutorSpec ? tigerGeometry((tutorSpec as TutorSpec).pose, (tutorSpec as TutorSpec).seat) : null;
    const figureGeo = figureSpecs.map((f) => tigerGeometry(f.pose, f.seat));
    sortDoubleSided(root);
    root.updateMatrixWorld(true);
    // Bildschirme, die ein Kamerabild zeigen, beim Zeichnen dieses Bilds ausblenden
    if (feeds.length) {
      const texs = new Set(feeds.map((f) => f.rt.texture));
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        const map = m.isMesh && !Array.isArray(m.material) ? (m.material as THREE.MeshBasicMaterial).map : null;
        if (map && texs.has(map)) feeds.forEach((f) => f.hide.push(m));
      });
    }
    spots.forEach((s) => {
      if (s.view.follow) s.home = s.obj.getWorldPosition(new THREE.Vector3());
      const box = new THREE.Box3().setFromObject(s.obj);
      if (box.isEmpty()) s.obj.getWorldPosition(s.anchor).add(new THREE.Vector3(0, 1.1, 0));
      else s.anchor.set((box.min.x + box.max.x) / 2, box.max.y + 0.18, (box.min.z + box.max.z) / 2);
      if (s.view.mark) s.anchor.set(...s.view.mark);
    });
    // Schatten nur von den ersten (wichtigsten) Lampen: jeder Schattenwurf kostet in jedem Bild
    // auf der ganzen Fläche, die die Lampe erreicht
    const shadowLamps = quality().tier === "high" ? 2 : quality().tier === "mid" ? 1 : 0;
    const lamps = lampPositions.map((p, i) => {
      const l = new THREE.PointLight("#ffd2a1", 0, 9, 1.6);
      if (i < shadowLamps) {
        // Lampen werfen Schatten; der eigene Schirm (näher als 28 cm) zählt nicht
        l.castShadow = true;
        l.shadow.mapSize.setScalar(quality().tier === "high" ? 1024 : 512);
        l.shadow.camera.near = 0.28;
        l.shadow.camera.far = 9;
        l.shadow.bias = -0.004;
        l.shadow.normalBias = 0.02;
        l.shadow.radius = 4;
        l.shadow.autoUpdate = false;
        l.shadow.needsUpdate = true;
      }
      l.position.set(p[0], p[1], p[2]);
      root.add(l);
      return l;
    });

    this.scene.add(root);
    const loaded: Loaded = { id, def, root, spots, movables, added: new Map(), arts, signs, boards, rects, levels, wall, floor, accent, glass, bulb, lamps, look: null, place: { name: placeName }, tiger: null, tutor: tutorSpec, city: null, moodHooks, feeds, film: filmBox.s, figures: [], covers, maps, kompass, t };
    this.room = loaded;
    this.roomAt = performance.now();
    this.speed.length = 0;
    loadedRef = loaded;
    this.aimSun(def);
    const far = def.far ?? FAR;
    this.camera.far = far;
    this.camera.updateProjectionMatrix();
    this.pipe.setFar(far);
    this.scene.fog = def.fog ? new THREE.Fog(def.fog.color, def.fog.near, def.fog.far) : null;
    ROOM_ENV.uBoxMin.value.set(-def.size.w / 2, 0, -def.size.d / 2);
    ROOM_ENV.uBoxMax.value.set(def.size.w / 2, def.size.h, def.size.d / 2);
    const ep = def.envAt ?? [0, 1.75, 0];
    ROOM_ENV.uBoxPos.value.set(ep[0], ep[1], ep[2]);
    ctx.wait(surfacesReady().then(() => this.dirtyAll()), 3500);
    if (citySpec) this.initCity(loaded, citySpec);
    if (covers.length && this.books) void this.applyCovers(loaded);
    // Stadtplan: beim Betreten kurz auf die Karte warten, damit der Tisch nicht leer erscheint
    if (maps.length) ctx.wait(this.applyMaps(loaded), 2500);
    // Berufskompass: neuer Raum beginnt mit dem gespeicherten Stand (das Panel meldet sich neu)
    this.kompassWant = null;
    this.tutorFrom = null;
    this.kluftWant = undefined;
    this.spinT = this.spinNow = 0;
    this.spinOn = false;
    if (kompass.faces.length || kompass.needle) ctx.wait(this.applyKompass(loaded), 2500);
    this.applyLook(look);
    // nachgeladene Bilder (Fernsicht), Raumlicht und Oberflächen – kurz darauf warten
    if (this.giWait) ctx.wait(this.giWait, 5000);
    if (waits.length) {
      await Promise.all(waits);
      waits.length = 0;
      if (this.room !== loaded || this.disposed) return;
    }

    const sp = this.walker.resolveAny(def.spawn.x, def.spawn.z, 0) ?? { x: def.spawn.x, y: 0, z: def.spawn.z, level: 0 };
    this.pos = sp;
    this.eye.set(sp.x, sp.y + EYE, sp.z);
    this.yaw = this.yawT = def.spawn.yaw;
    this.pitch = this.pitchT = def.spawn.pitch;
    this.fov = this.fovT = this.baseFov;
    this.tween = null;
    this.inspecting = null;
    this.hovered = null;
    this.selected = null;
    this.shadowsDirty();
    // Lenguini dazu (höchstens ein paar Sekunden warten, sonst kommt er nach)
    if (tutorSpec && tigerGeo) {
      const spec: TutorSpec = tutorSpec;
      const ready = await Promise.race([tigerGeo.then(() => true).catch(() => false), new Promise<boolean>((res) => setTimeout(() => res(false), 6000))]);
      if (this.room !== loaded || this.disposed) return;
      const attach = async () => {
        try {
          const tiger = await Tiger.create(spec.pose, t, spec.seat, spec.prop);
          if (this.room !== loaded || this.disposed) {
            tiger.dispose();
            return;
          }
          this.placeTiger(loaded, tiger, spec);
          if (loaded.kompass.needle) await this.applyKluft(loaded);
          this.shadowsDirty();
          this.feedsDirty = true;
          this.dirty = true;
          this.emitPlan();
        } catch {
          // ohne Tiger weiter
        }
      };
      if (ready) await attach();
      else void tigerGeo.then(attach).catch(() => undefined);
      prewarmTiger(TUTOR_POSES);
    }
    // weitere Figuren (Kostüme aus dem Filmfundus)
    if (figureSpecs.length) {
      const attachFigures = async () => {
        try {
          const cast = await import("./film/cast");
          for (const spec of figureSpecs) {
            const actor = { cast: spec.cast, x: spec.x, z: spec.z, ry: spec.ry, outfit: spec.outfit };
            const tg = await Tiger.create(spec.pose, t, spec.seat, spec.prop ?? null, cast.lookOf(actor));
            if (this.room !== loaded || this.disposed) {
              tg.dispose();
              return;
            }
            cast.dressUp(tg, actor);
            this.placeFigure(loaded, tg, spec);
          }
          this.shadowsDirty();
          this.feedsDirty = true;
          this.dirty = true;
        } catch {
          // ohne Figuren weiter
        }
      };
      const all = Promise.all(figureGeo);
      const ready = await Promise.race([all.then(() => true).catch(() => false), new Promise<boolean>((res) => setTimeout(() => res(false), 6000))]);
      if (this.room !== loaded || this.disposed) return;
      if (ready) await attachFigures();
      else void all.then(attachFigures).catch(() => undefined);
    }
    this.win.draw(this.pipe.renderer, this.scene, 64);
    this.captureEnv();
    // Lenguini beim Vorwärmen mitzeichnen, damit er später ohne Hänger erscheint
    const tiger = loaded.tiger?.root;
    if (tiger) tiger.visible = true;
    this.pipe.renderer.compile(this.scene, this.camera);
    this.warmTextures();
    this.warmPipeline();
    this.sweepRender();
    if (tiger && !this.tutorOn) {
      tiger.visible = false;
      this.shadowsDirty();
    }
    if (!look.added.length) setTimeout(() => void loadModels(CATALOG_MODELS), 4000);
    this.dirty = true;
    this.feedsDirty = true;
    this.syncCamera();
    this.renderSteady();
    this.emitPlan();
  }

  /** Schatten neu rechnen (Möbel, Lampen oder Sonne haben sich geändert) */
  private shadowsDirty() {
    this.win.stale();
    this.pipe.renderer.shadowMap.needsUpdate = true;
    this.room?.lamps.forEach((l) => (l.shadow.needsUpdate = true));
  }

  /** Der Browser hat die Grafik weggenommen (Speicher knapp, Treiber neu gestartet): warten und neu aufbauen */
  private lost = false;
  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
  };
  private onContextBack = () => {
    this.lost = false;
    this.envRT = null;
    this.pmremRT = null;
    this.initEnv();
    this.bank.setEnv((this.pmremRT as THREE.WebGLRenderTarget | null)?.texture ?? null);
    this.shadowsDirty();
    this.dirtyAll();
  };

  /** Fensterlicht aus vielen Richtungen (nur im Stand) */
  private win = new WindowLight();

  /** Sonne als Fläche: im Stand steht sie in jedem Bild ein wenig anders – gemittelt weiche Schatten */
  private sunDir = new THREE.Vector3(0, 1, 0);
  private sunOff = false;
  private jitterSun(n: number | null) {
    const r = this.room;
    if (!r || !this.sun.castShadow || quality().tier === "phone") return;
    if (n === null) {
      if (!this.sunOff) return;
      this.sunOff = false;
      this.sun.position.copy(this.sunDir).multiplyScalar(40);
    } else {
      this.sunOff = true;
      const a = halton(n, 2) * Math.PI * 2;
      const q = Math.sqrt(halton(n, 3)) * Math.tan(r.def.sunSize ?? 0.014) * 40;
      const t = new THREE.Vector3(this.sunDir.z, 0, -this.sunDir.x).normalize();
      const b = new THREE.Vector3().crossVectors(this.sunDir, t);
      this.sun.position.copy(this.sunDir).multiplyScalar(40).addScaledVector(t, Math.cos(a) * q).addScaledVector(b, Math.sin(a) * q);
    }
    this.pipe.renderer.shadowMap.needsUpdate = true;
  }

  /** Bildausschnitt um Lenguini (nur der wird erneuert, wenn nur er sich bewegt) */
  private tigerRect(): [number, number, number, number] | null {
    const r = this.room;
    if (!r) return null;
    const tigers = [r.tiger?.root.visible ? r.tiger : null, ...r.figures.map((f) => f.tiger)].filter((x): x is Tiger => !!x);
    let out: [number, number, number, number] | null = null;
    for (const tg of tigers) {
      const q = this.rectOf(tg);
      if (!q) continue;
      if (!out) out = q;
      else {
        const x0 = Math.min(out[0], q[0]);
        const y0 = Math.min(out[1], q[1]);
        const x1 = Math.max(out[0] + out[2], q[0] + q[2]);
        const y1 = Math.max(out[1] + out[3], q[1] + q[3]);
        out = [x0, y0, x1 - x0, y1 - y0];
      }
    }
    return out;
  }

  private rectOf(tg: Tiger): [number, number, number, number] | null {
    const box = new THREE.Box3().setFromObject(tg.root).expandByScalar(0.14);
    const v = new THREE.Vector3();
    let [x0, y0, x1, y1] = [1, 1, -1, -1];
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      if (v.clone().applyMatrix4(this.camera.matrixWorldInverse).z > -0.1) return [0, 0, 1, 1];
      v.project(this.camera);
      x0 = Math.min(x0, v.x);
      y0 = Math.min(y0, v.y);
      x1 = Math.max(x1, v.x);
      y1 = Math.max(y1, v.y);
    }
    const c = (k: number) => Math.min(1, Math.max(0, k * 0.5 + 0.5));
    const r: [number, number, number, number] = [c(x0), c(y0), c(x1) - c(x0), c(y1) - c(y0)];
    return r[2] > 0 && r[3] > 0 ? r : null;
  }

  private dirtyAll() {
    this.dirty = true;
    this.feedsDirty = true;
    this.envDirty = true;
  }

  /** Würfelbild anlegen; ein leeres steht von Anfang an (sonst würden alle Shader zweimal gebaut) */
  private initEnv() {
    if (this.envRT) return;
    const ren = this.pipe.renderer;
    this.envRT = new THREE.WebGLCubeRenderTarget(quality().tier === "phone" ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.envCam = new THREE.CubeCamera(0.15, 1900, this.envRT);
    this.envCam.layers.set(LAYER_SOLID);
    this.envCam.layers.enable(LAYER_SOFT);
    this.envCam.layers.enable(LAYER_DOUBLE);
    this.pmrem = new THREE.PMREMGenerator(ren);
    this.pipe.comp.uniforms.tEnv.value = this.envRT.texture;
    ren.setClearColor(0x555555, 1);
    this.envCam.update(ren, new THREE.Scene());
    this.pmremRT = this.pmrem.fromCubemap(this.envRT.texture);
    ren.setRenderTarget(null);
  }

  /** Den Raum ringsum aufnehmen: Grundlage aller Spiegelungen in Lack, Metall und Glas */
  captureEnv() {
    const r = this.room;
    this.envDirty = false;
    if (!r) return;
    const ren = this.pipe.renderer;
    if (!this.envRT || !this.envCam) return;
    const tiger = r.tiger?.root;
    const tv = tiger?.visible;
    if (tiger) tiger.visible = false;
    // Darsteller wandern: nicht in die Spiegelungen backen
    const actors = [...(r.film?.tigers() ?? []), ...r.figures.map((f) => f.tiger.root)];
    actors.forEach((a) => (a.visible = false));
    const cv = this.cursor.visible;
    this.cursor.visible = false;
    const ssr = ROOM_ENV.uSsr.value;
    ROOM_ENV.uSsr.value = 0;
    WIN.uWinOn.value = 0;
    const cam = this.envCam;
    cam.position.copy(ROOM_ENV.uBoxPos.value);
    cam.updateMatrixWorld(true);
    ren.setClearColor(this.scene.fog ? (this.scene.fog as THREE.Fog).color : new THREE.Color("#1a1512"), 1);
    cam.update(ren, this.scene);
    const old = this.pmremRT;
    this.pmremRT = this.pmrem!.fromCubemap(this.envRT.texture);
    old?.dispose();
    ren.setRenderTarget(null);
    this.bank.setEnv(this.pmremRT.texture);
    ROOM_ENV.uEnvE.value = this.grid.ready ? this.grid.at(ROOM_ENV.uBoxPos.value) : 1.5;
    ROOM_ENV.uSsr.value = ssr;
    if (tiger) tiger.visible = tv ?? true;
    actors.forEach((a) => (a.visible = true));
    this.cursor.visible = cv;
    this.dirty = true;
  }

  /** Kamerabilder für die Monitore zeichnen (nur nach Änderungen). */
  /** Ist ein Monitor dieses Kamerabilds gerade im Blick? (sonst muss es nicht gezeichnet werden) */
  private feedSeen(f: Loaded["feeds"][number]) {
    const r = this.room;
    if (!r) return false;
    if (!f.screens) {
      const tex = f.rt.texture;
      const found: THREE.Mesh[] = [];
      r.root.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (!(o as THREE.Mesh).isMesh || !m) return;
        for (const x of Array.isArray(m) ? m : [m]) {
          const mm = x as THREE.MeshStandardMaterial;
          if (mm.map === tex || mm.emissiveMap === tex) found.push(o as THREE.Mesh);
        }
      });
      f.screens = found;
    }
    if (!f.screens.length || this.filmOn) return true;
    this.feedMat.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.feedFrustum.setFromProjectionMatrix(this.feedMat);
    return f.screens.some((m) => m.visible && this.feedFrustum.intersectsObject(m));
  }

  private renderFeeds(now = performance.now()) {
    const r = this.room;
    this.feedsDirty = false;
    this.feedsAnim = false;
    this.feedsAt = now;
    if (!r || !r.feeds.length) return;
    // nur Monitore im Blick zeichnen; die anderen holen nach, sobald sie ins Bild kommen
    const todo = r.feeds.filter((f) => {
      const seen = this.feedSeen(f);
      f.stale = !seen;
      return seen;
    });
    if (!todo.length) return;
    const ren = this.pipe.renderer;
    const prevBg = this.scene.background;
    this.scene.background = null;
    WIN.uWinOn.value = 0;
    ren.setClearColor(this.scene.fog ? (this.scene.fog as THREE.Fog).color : new THREE.Color("#1a1512"), 1);
    for (const f of todo) {
      f.hide.forEach((o) => (o.visible = false));
      ren.setRenderTarget(f.rt);
      ren.render(this.scene, f.cam);
      f.hide.forEach((o) => (o.visible = true));
    }
    ren.setRenderTarget(null);
    this.scene.background = prevBg;
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Lenguini
  // -------------------------------------------------------------------------

  private placeTiger(r: Loaded, tiger: Tiger, spec: TutorSpec) {
    const level = spec.level ?? 0;
    tiger.root.position.set(spec.x, spec.y ?? r.levels[level] ?? 0, spec.z);
    tiger.root.rotation.y = spec.ry;
    tiger.root.userData.item = { vocab: "tiger", tutor: true, block: true, level } satisfies ItemMeta;
    r.root.add(tiger.root);
    tiger.root.updateMatrixWorld(true);
    if (spec.pose === "stand") this.addBlob(tiger.root);
    this.updateBlocker(tiger.root);
    tiger.update(0.016, performance.now(), this.eye, false);
    r.tiger = tiger;
    this.stellTiger();
  }

  /** Lenguini ist nur da, wenn er gerufen wird (Knopf „Tutor“) oder der Berufskompass offen ist */
  private tutorOn = false;
  /** Standort, von dem aus er gerufen wurde */
  private tutorFrom: { eye: THREE.Vector3; yaw: number; pitch: number; feet: Pos; at: THREE.Vector3 } | null = null;

  setTutor(on: boolean) {
    if (on === this.tutorOn) return;
    this.tutorOn = on;
    this.stellTiger();
  }

  private stellTiger() {
    const tg = this.room?.tiger;
    if (!tg || tg.root.visible === this.tutorOn) return;
    tg.root.visible = this.tutorOn;
    if (!this.tutorOn && this.hovered === tg.root) {
      this.setHover(null);
      this.emitHover(null);
    }
    this.updateBlocker(tg.root);
    this.shadowsDirty();
    this.dirty = true;
    this.feedsDirty = true;
    this.emitPlan();
  }

  /** Gespräch beendet: zurück an den Platz, von dem aus er gerufen wurde (außer man ist weitergegangen) */
  leaveTutor() {
    const f = this.tutorFrom;
    this.tutorFrom = null;
    if (!f || this.inspecting || Math.hypot(this.eye.x - f.at.x, this.eye.z - f.at.z) > 0.6) return;
    this.flyOrFade(f.eye, f.yaw, f.pitch, this.baseFov, f.feet);
  }

  /** Ansicht „mit Lenguini sprechen“: leicht seitlich vor ihm, Blick aufs Gesicht. */
  private tutorView(): { eye: THREE.Vector3; look: THREE.Vector3; level: number } | null {
    const r = this.room;
    const tg = r?.tiger;
    const spec = r?.tutor;
    if (!r || !tg || !spec) return null;
    const head = tg.headWorld.clone();
    const fwd = new THREE.Vector3(Math.sin(spec.ry), 0, Math.cos(spec.ry));
    const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const base = new THREE.Vector3(spec.x, 0, spec.z);
    const eye = base.add(fwd.multiplyScalar(spec.pose === "stand" ? 1.85 : 1.65)).add(side.multiplyScalar(-0.3));
    eye.y = (r.levels[spec.level ?? 0] ?? 0) + EYE;
    return { eye, look: head, level: spec.level ?? 0 };
  }

  /** Zu Lenguini gehen und ihn ansprechen. */
  talkToTutor() {
    this.setTutor(true);
    const r = this.room;
    const v = this.tutorView();
    if (!r || !v) return;
    const from = this.inspecting || this.tween ? null : { eye: this.eye.clone(), yaw: this.yawT, pitch: this.pitchT, feet: { ...this.pos }, at: v.eye.clone() };
    if (from && from.eye.distanceTo(v.eye) > 0.6) this.tutorFrom = from;
    else if (!from) this.tutorFrom = null;
    this.leaveInspect();
    const dir = v.look.clone().sub(v.eye);
    const yaw = Math.atan2(-dir.x, -dir.z);
    const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    const feet = this.walker.nearestFree(v.eye.x, v.eye.z, r.levels[v.level] ?? 0) ?? this.pos;
    this.flyOrFade(v.eye, yaw, pitch, this.baseFov - 6, feet);
    this.tutorGesture("wave");
    this.ev.onTutor?.();
  }

  tutorGesture(kind: TigerGesture) {
    if (!this.tutorOn) return;
    // mit Koffer oder Werkzeug in der rechten Pfote wird nicht gewinkt, nur genickt
    this.room?.tiger?.play(this.kluftRight && kind !== "nod" ? "nod" : kind);
  }

  private placeFigure(r: Loaded, tiger: Tiger, spec: FigureSpec) {
    const level = spec.level ?? 0;
    tiger.root.position.set(spec.x, spec.y ?? r.levels[level] ?? 0, spec.z);
    tiger.root.rotation.y = spec.ry;
    tiger.root.userData.item = { vocab: "tiger", block: true, ...spec.meta, level } satisfies ItemMeta;
    r.root.add(tiger.root);
    tiger.root.updateMatrixWorld(true);
    if (spec.pose === "stand") this.addBlob(tiger.root);
    this.updateBlocker(tiger.root);
    tiger.update(0.016, performance.now(), this.eye, false);
    r.figures.push({ spec, tiger });
  }

  /** Geste einer Figur (z. B. Legerio jubelt über ein neues Buch) */
  figureGesture(id: string, kind: TigerGesture) {
    this.room?.figures.find((f) => f.spec.id === id)?.tiger.play(kind);
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Buchumschläge (Verlag)
  // -------------------------------------------------------------------------

  private books: { own: BookFace[]; shop: BookFace[] } | null = null;
  private blankCoverTex: THREE.Texture | null = null;

  /** Leinen ohne Aufdruck, bis ein Umschlag kommt */
  private blankCover() {
    if (!this.blankCoverTex) {
      this.blankCoverTex = canvasTex(
        64,
        96,
        (g, w, h) => {
          g.fillStyle = "#6a1e27";
          g.fillRect(0, 0, w, h);
          g.strokeStyle = "#c9a35a";
          g.lineWidth = 2;
          g.strokeRect(6, 6, w - 12, h - 12);
        },
        { wrap: false },
      );
    }
    return this.blankCoverTex;
  }

  /**
   * Bücher für die Umschlag-Plätze: `own` = eigene veröffentlichte Bücher (neueste zuerst),
   * `shop` = Auslage im Laden. Gilt auch für Räume, die danach geladen werden.
   */
  setBooks(own: BookFace[], shop: BookFace[]) {
    this.books = { own, shop };
    const r = this.room;
    if (r?.covers.length) void this.applyCovers(r);
  }

  private async applyCovers(r: Loaded) {
    const books = this.books;
    if (!books) return;
    const mod = await import("../covers");
    await mod.loadCovers();
    if (this.room !== r || this.books !== books || this.disposed) return;
    let changed = false;
    for (const c of r.covers) {
      const b = books[c.list][c.slot];
      const key = b ? `${b.cover}|${b.title}|${b.author}` : "";
      if (key === c.key) continue;
      c.key = key;
      c.tex?.dispose();
      c.tex = null;
      if (b) {
        const tex = new THREE.CanvasTexture(mod.coverCanvas(b.cover, b.title, b.author, 400, 600));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = this.pipe.renderer.capabilities.getMaxAnisotropy();
        c.tex = tex;
      }
      c.m.map = c.tex ?? c.fallback;
      if (c.ei) c.m.emissiveMap = c.m.map;
      c.m.needsUpdate = true;
      changed = true;
    }
    if (!changed) return;
    this.warmTextures();
    this.dirty = true;
    this.feedsDirty = true;
  }

  // -------------------------------------------------------------------------
  // Berufskompass (Raum A)
  // -------------------------------------------------------------------------

  /** gewünschtes Zifferblatt (null = gespeicherter Stand) */
  private kompassWant: { face: KompassFace; needle: number | null } | null = null;
  /** Kleidung für Lenguini; `undefined` = die des gespeicherten Berufs */
  private kluftWant: Kluft | null | undefined = undefined;
  private kluftRight = false;
  /** Lenguini drehen: Ziehen auf ihm dreht ihn (solange der Berufskompass offen ist) */
  private spinOn = false;
  private spinT = 0;
  private spinNow = 0;

  private roomLang(r: Loaded): TargetLang {
    return getSituationState().lang ?? (r.t("de", "en") === "de" ? "en" : "de");
  }

  /** Zifferblatt und Nadel des Berufskompasses (Texte schon in der Raumsprache). */
  setKompass(face: KompassFace | null, needle: number | null) {
    this.kompassWant = face ? { face, needle } : null;
    const r = this.room;
    if (r && (r.kompass.faces.length || r.kompass.needle)) void this.applyKompass(r);
  }

  private async applyKompass(r: Loaded) {
    const want = this.kompassWant;
    const [faceMod, cov] = await Promise.all([import("../kompass-face"), import("../covers")]);
    let k = want;
    if (!k) {
      const bk = await import("../berufskompass");
      k = bk.kompassFaceOf(bk.loadKompass(), this.roomLang(r));
    }
    await cov.loadCoverFonts();
    if (this.room !== r || this.kompassWant !== want || this.disposed) return;
    r.kompass.target = k.needle;
    const key = JSON.stringify(k.face);
    let changed = false;
    for (const c of r.kompass.faces) {
      if (c.key === key) continue;
      c.key = key;
      const [w, h] = texSize(faceMod.KOMPASS_TEX, faceMod.KOMPASS_TEX);
      const canvas = (c.tex?.image as HTMLCanvasElement | undefined) ?? document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      faceMod.paintKompass(canvas, k.face);
      if (c.tex) c.tex.needsUpdate = true;
      else {
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = this.pipe.renderer.capabilities.getMaxAnisotropy();
        c.tex = tex;
        c.m.map = tex;
        c.m.emissiveMap = tex;
        c.m.color.set("#ffffff");
        c.m.needsUpdate = true;
      }
      changed = true;
    }
    if (changed) this.warmTextures();
    this.dirty = true;
    this.feedsDirty = true;
  }

  /** Lenguinis Berufskleidung (null = er selbst). Gilt nur im Raum mit dem Berufskompass. */
  setOutfit(k: Kluft | null) {
    this.kluftWant = k;
    const r = this.room;
    if (r?.tiger && r.kompass.needle) void this.applyKluft(r);
  }

  private async applyKluft(r: Loaded) {
    const want = this.kluftWant;
    const mod = await import("./kluft");
    let k: Kluft | null = want ?? null;
    if (want === undefined) {
      const [bk, list] = await Promise.all([import("../berufskompass"), import("../berufe-liste")]);
      k = list.berufById(bk.loadKompass().sel)?.kluft ?? null;
    }
    const tg = r.tiger;
    if (!tg || this.room !== r || this.kluftWant !== want || this.disposed) return;
    // dieselbe Kleidung nicht neu anziehen
    const key = JSON.stringify(k);
    if (tg.root.userData.kluftKey === key) return;
    tg.root.userData.kluftKey = key;
    mod.wear(tg, k);
    this.kluftRight = mod.rightHand(k);
    this.regN = 0;
    this.shadowsDirty();
    this.dirty = true;
    this.feedsDirty = true;
  }

  /** Ziehen auf Lenguini dreht ihn; aus = zurück in die Ausgangsstellung */
  setSpin(on: boolean) {
    this.spinOn = on;
    if (!on) this.spinT = 0;
  }

  /** Lenguini um `delta` (rad) weiterdrehen (Knöpfe im Panel) */
  spinTutor(delta: number) {
    if (!this.room?.kompass.needle) return;
    this.spinT += delta;
  }

  private spinStep(dt: number): boolean {
    const r = this.room;
    const tg = r?.tiger;
    const spec = r?.tutor;
    if (!r || !tg || !spec || !r.kompass.needle) return false;
    if (Math.abs(this.spinT - this.spinNow) < 1e-4) return false;
    this.spinNow = this.reduced ? this.spinT : damp(this.spinNow, this.spinT, 9, dt);
    if (Math.abs(this.spinT - this.spinNow) < 2e-3) {
      this.spinNow = this.spinT;
      // erst wenn er steht: Schatten neu
      this.shadowsDirty();
    }
    tg.root.rotation.y = spec.ry + this.spinNow;
    this.regN = 0;
    return true;
  }

  /** Nadel schwingt ein (gedämpfte Feder, mit leichtem Überschwingen) */
  private kompassStep(dt: number): boolean {
    const k = this.room?.kompass;
    if (!k?.needle) return false;
    const target = k.target ?? 0;
    const d = ((((target - k.deg) % 360) + 540) % 360) - 180;
    if (Math.abs(d) < 0.03 && Math.abs(k.vel) < 0.05) {
      if (k.deg === target) return false;
      k.deg = target;
      k.vel = 0;
    } else if (this.reduced) {
      k.deg = target;
      k.vel = 0;
    } else {
      k.vel += (d * 26 - k.vel * 6.5) * dt;
      k.deg += k.vel * dt;
    }
    k.needle.rotation.y = (-k.deg * Math.PI) / 180;
    return true;
  }

  // -------------------------------------------------------------------------
  // Stadtplan von Lengione (Raum B)
  // -------------------------------------------------------------------------

  private lengione: LengioneState | null = null;

  /** Stand des Stadtparlaments für die Tischkarte (null = Anfangsstand). Gilt auch für später geladene Räume. */
  setLengione(s: LengioneState | null) {
    this.lengione = s;
    const r = this.room;
    if (r?.maps.length) void this.applyMaps(r);
  }

  private async applyMaps(r: Loaded) {
    const s = this.lengione;
    const [mapMod, sim, cov] = await Promise.all([import("../lengione-map"), import("../lengione"), import("../covers")]);
    await cov.loadCoverFonts();
    if (this.room !== r || this.lengione !== s || this.disposed) return;
    const state = s ?? sim.freshLengione();
    const key = JSON.stringify([state.shares, state.decisions.filter((d) => d.ok).map((d) => [d.id, d.variant]), state.own.map((o) => [o.id, o.at])]);
    let changed = false;
    for (const c of r.maps) {
      if (c.key === key) continue;
      c.key = key;
      const [w, h] = texSize(mapMod.MAP_W, mapMod.MAP_H);
      const canvas = (c.tex?.image as HTMLCanvasElement | undefined) ?? document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      mapMod.paintTable(canvas, state, r.t);
      if (c.tex) c.tex.needsUpdate = true;
      else {
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = this.pipe.renderer.capabilities.getMaxAnisotropy();
        c.tex = tex;
        c.m.map = tex;
        c.m.color.set("#ffffff");
        c.m.needsUpdate = true;
      }
      changed = true;
    }
    if (!changed) return;
    this.warmTextures();
    this.dirty = true;
    this.feedsDirty = true;
  }

  bindTutorBubble(el: HTMLElement | null) {
    this.tutorBubble = el;
    this.dirty = true;
  }

  /** Bereiche links/rechts (px), die Panels belegen: Lenguinis Sprechblase weicht ihnen aus. */
  private bubbleInset = { l: 0, r: 0 };
  setBubbleInsets(l: number, r: number) {
    if (l === this.bubbleInset.l && r === this.bubbleInset.r) return;
    this.bubbleInset = { l, r };
    this.dirty = true;
  }

  /**
   * Bild verschieben wie ein Shift-Objektiv (CSS-px, + nach links bzw. oben), damit die Mitte des
   * Raums im freien Teil neben einem Panel liegt. Die Blickrichtung bleibt; Picken rechnet mit.
   */
  private shiftT = new THREE.Vector2();
  private shiftNow = new THREE.Vector2();
  private zoomT = 1;
  private zoomNow = 1;
  setViewShift(x: number, y: number, zoom = 1) {
    if (x === this.shiftT.x && y === this.shiftT.y && zoom === this.zoomT) return;
    this.shiftT.set(x, y);
    this.zoomT = zoom;
    if (this.reduced) {
      this.shiftNow.copy(this.shiftT);
      this.zoomNow = zoom;
    }
    this.dirty = true;
  }

  /**
   * Eigene Oberfläche mit Bühne (CSS-px im Fenster): der betrachtete Ort rückt in die Mitte der
   * Bühne. Hat er `stage` (Höhe und Breite in m um den Blickpunkt), zoomt das Bild so, dass dieser
   * Ausschnitt die Bühne füllt – auf großen und kleinen Bildschirmen gleich gerahmt.
   */
  setStage(b: { x: number; y: number; w: number; h: number }) {
    const sx = Math.round(this.cssW / 2 - (b.x + b.w / 2));
    const sy = Math.round(this.cssH / 2 - (b.y + b.h / 2));
    const st = this.inspecting ? this.room?.spots.get(this.inspecting)?.view.stage : undefined;
    let zoom = 1;
    if (st && b.w > 0 && b.h > 0 && this.cssH > 0) {
      const s = this.room!.spots.get(this.inspecting!)!.view;
      const d = Math.hypot(s.eye[0] - s.look[0], s.eye[1] - s.look[1], s.eye[2] - s.look[2]);
      // sichtbare Höhe in m auf Höhe des Blickpunkts (Bildwinkel beim Betrachten: baseFov − 10)
      const viewH = 2 * d * Math.tan(((this.baseFov - 10) * Math.PI) / 360);
      const viewW = viewH * (this.cssW / this.cssH);
      zoom = Math.min((viewH * b.h) / (st.h * this.cssH), (viewW * b.w) / (st.w * this.cssW));
      zoom = Math.round(Math.max(0.3, Math.min(1.6, zoom)) * 1000) / 1000;
    }
    this.setViewShift(sx, sy, zoom);
  }

  // -------------------------------------------------------------------------
  // Stadtmodell
  // -------------------------------------------------------------------------

  private initCity(r: Loaded, spec: CitySpec) {
    const group = new THREE.Group();
    group.position.set(spec.x, spec.y, spec.z);
    group.rotation.y = spec.ry;
    r.root.add(group);
    const ringOk = this.bank.basic("#6f8a5c", { unique: true });
    const ringBad = this.bank.basic("#F26A21", { unique: true, hdr: 1.25 });
    r.city = { spec, group, pieces: new Map(), list: [], scenario: "normal", ringOk, ringBad };
  }

  private cellPos(c: number, r: number) {
    return new THREE.Vector3((c - (COLS - 1) / 2) * CELL, 0, (r - (ROWS - 1) / 2) * CELL);
  }

  /** Stand des Stadtmodells übernehmen (aus dem Speicher). */
  setCity(list: CityPiece[], scenario: Scenario) {
    const r = this.room;
    const city = r?.city;
    if (!r || !city) return;
    setBank(this.bank);
    city.scenario = scenario;
    const want = new Map(list.map((p) => [p.id, p]));
    city.pieces.forEach((v, id) => {
      const w = want.get(id);
      if (!w || w.kind !== v.piece.kind || w.label !== v.piece.label) {
        city.group.remove(v.obj);
        v.obj.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.userData.ownGeo) m.geometry.dispose();
        });
        city.pieces.delete(id);
        if (this.citySel === id && !w) this.selectPiece(null);
      }
    });
    for (const p of list) {
      let v = city.pieces.get(p.id);
      if (!v) {
        const obj = cityPiece(p.kind, p.label);
        bake(obj);
        obj.userData.item = { vocab: PIECES[p.kind].vocab, cityPiece: p.id, block: false, noBlob: true } as ItemMeta;
        city.group.add(obj);
        v = { obj, piece: p, ring: null };
        city.pieces.set(p.id, v);
      }
      v.piece = p;
      if (!this.pieceDrag || this.pieceDrag.id !== p.id) {
        v.obj.position.copy(this.cellPos(p.c, p.r));
        v.obj.rotation.y = (p.rot * Math.PI) / 2;
      }
    }
    city.list = list.map((p) => ({ ...p }));
    this.refreshRings();
    if (this.citySel) {
      const sel = city.pieces.get(this.citySel)?.obj;
      if (sel) this.markObj(sel, true);
    }
    this.shadowsDirty();
    this.dirty = true;
  }

  /** Ringe unter Wohnbausteinen: grün = versorgt, orange = es fehlt etwas. */
  private refreshRings() {
    const city = this.room?.city;
    if (!city) return;
    const ev = evaluate(city.list, city.scenario);
    city.pieces.forEach((v) => {
      const miss = ev.missing[v.piece.id];
      if (!miss) {
        if (v.ring) {
          v.obj.remove(v.ring);
          v.ring = null;
        }
        return;
      }
      if (!v.ring) {
        // schmaler Rahmen um den Baustein
        const frame = G.custom("modellrahmen", () => {
          const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * 0.1425, y * 0.1425)));
          s.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new THREE.Vector2(x * 0.1365, y * 0.1365))));
          return new THREE.ShapeGeometry(s);
        });
        const ring = new THREE.Mesh(frame, city.ringOk);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.002;
        ring.layers.set(LAYER_SOFT);
        ring.userData.noPick = true;
        v.obj.add(ring);
        v.ring = ring;
      }
      v.ring.material = miss.length ? city.ringBad : city.ringOk;
    });
  }

  private emitCity() {
    const city = this.room?.city;
    if (!city) return;
    this.ev.onCity?.(city.list.map((p) => ({ ...p })));
  }

  private selectPiece(id: string | null) {
    const city = this.room?.city;
    if (this.citySel && city) {
      const prev = city.pieces.get(this.citySel)?.obj;
      if (prev && prev !== this.hovered) this.markObj(prev, false);
    }
    this.citySel = id;
    if (id && city) {
      const o = city.pieces.get(id)?.obj;
      if (o) this.markObj(o, true);
    }
    this.ev.onCitySelect?.(id);
    this.dirty = true;
  }

  cityAdd(kind: PieceKind, extra: Partial<CityPiece> = {}) {
    const city = this.room?.city;
    if (!city) return;
    const cell = freeCell(city.list, (COLS - 1) / 2, (ROWS - 1) / 2);
    if (!cell) return;
    const id = `${kind}-${Date.now().toString(36)}`;
    city.list = [...city.list, { id, kind, c: cell[0], r: cell[1], rot: 0, ...extra }];
    this.setCity(city.list, city.scenario);
    this.selectPiece(id);
    this.emitCity();
  }

  cityRotate(id: string) {
    const city = this.room?.city;
    if (!city) return;
    city.list = city.list.map((p) => (p.id === id ? { ...p, rot: (p.rot + 1) % 4 } : p));
    this.setCity(city.list, city.scenario);
    this.emitCity();
  }

  cityRemove(id: string) {
    const city = this.room?.city;
    if (!city) return;
    city.list = city.list.filter((p) => p.id !== id);
    this.selectPiece(null);
    this.setCity(city.list, city.scenario);
    this.emitCity();
  }

  cityDeselect() {
    this.selectPiece(null);
  }

  /** Rasterfeld unter dem Zeiger (oder null außerhalb des Modells). */
  private cityCellAt(cx: number, cy: number): [number, number] | null {
    const city = this.room?.city;
    if (!city) return null;
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -city.spec.y);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(plane, hit)) return null;
    const local = city.group.worldToLocal(hit.clone());
    const c = Math.round(local.x / CELL + (COLS - 1) / 2);
    const r = Math.round(local.z / CELL + (ROWS - 1) / 2);
    if (c < -1 || r < -1 || c > COLS || r > ROWS) return null;
    return [c, r];
  }

  private emitPlan() {
    const p = this.getPlan();
    if (p) this.ev.onPlan?.(p);
  }

  private unloadRoom() {
    const r = this.room;
    if (!r) return;
    this.scene.remove(r.root);
    this.grid.setEmpty();
    r.tiger?.dispose();
    r.figures.forEach((f) => f.tiger.dispose());
    r.covers.forEach((c) => c.tex?.dispose());
    r.maps.forEach((c) => c.tex?.dispose());
    r.film?.dispose();
    this.filmOn = false;
    window.clearTimeout(this.filmTimer);
    r.feeds.forEach((f) => f.rt.dispose());
    r.boards.forEach((b) => {
      b.blank.dispose();
      b.img?.dispose();
    });
    r.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !m.userData.shared) m.geometry.dispose();
    });
    this.scene.fog = null;
    this.citySel = null;
    this.pieceDrag = null;
    this.bank.dispose();
    this.bank = new MatBank();
    disposeGeometryCache();
    this.artTex.forEach((t) => t.dispose());
    this.artTex.clear();
    this.room = null;
  }

  private aimSun(def: RoomDef) {
    const R = Math.max(def.size.w, def.size.d) * 0.8 + 2;
    const cam = this.sun.shadow.camera;
    cam.left = -R;
    cam.right = R;
    cam.top = R;
    cam.bottom = -R;
    cam.near = 1;
    cam.far = 90;
    cam.updateProjectionMatrix();
  }

  private art(style: number, aspect = 0.8) {
    const key = `s${style}@${aspect.toFixed(2)}`;
    let t = this.artTex.get(key);
    if (!t) {
      // im Seitenverhältnis des Rahmens malen, damit Landschaften nicht verzerrt werden
      t = aspect >= 1 ? artwork(style, 1280, Math.round(1280 / aspect)) : artwork(style, Math.round(1280 * aspect), 1280);
      this.artTex.set(key, t);
    }
    return t;
  }

  /** Boden legen: gescannte Dielen, Parkett und Beton; Terrazzo und Studioboden sind gezeichnet */
  private applyFloor(r: Loaded, id: FloorId) {
    const m = r.floor as unknown as THREE.MeshStandardMaterial;
    m.userData.floorId = id;
    const scan = FLOOR_SCANS[id];
    if (!scan) {
      m.map = this.floorTexture(id);
      m.color.set("#ffffff");
      m.roughness = id === "studio" ? 0.42 : 0.2;
      setScan(m, null);
      return;
    }
    const s = floorScan(scan.name);
    m.roughness = scan.rough;
    setScan(m, s.nr, scan.normal, scan.roughK);
    void s.color.then((t) => {
      if (this.room !== r || m.userData.floorId !== id) return;
      t.repeat.set(scan.repeat, scan.repeat);
      m.map = t;
      m.needsUpdate = true;
      this.dirtyAll();
    });
  }

  private floorTexture(id: FloorId) {
    let t = this.floorTex.get(id);
    if (t) return t;
    switch (id) {
      case "studio":
        t = studioFloorTexture();
        break;
      case "terrazzo":
      default:
        // Venezianischer Terrazzo: feiner Splitt, darin gebrochene Marmorstücke in vielen Größen
        t = canvasTex(2048, 2048, (g, w, h) => {
          const r = rng(31);
          g.fillStyle = "#d9d1c4";
          g.fillRect(0, 0, w, h);
          const fine = ["#c9bfb0", "#e9e3d8", "#b9ad9c", "#f1ece3", "#a5998a", "#d8b59a"];
          for (let i = 0; i < 26000; i++) {
            g.fillStyle = fine[Math.floor(r() * fine.length)];
            g.globalAlpha = 0.35 + r() * 0.4;
            const s = 1.2 + r() * 3.4;
            g.fillRect(r() * w, r() * h, s, s * (0.6 + r() * 0.8));
          }
          const cols = ["#b5654a", "#c98a63", "#3a332e", "#8f8577", "#f6f2ea", "#efe8db", "#b8a994", "#7b6c5d", "#d3c6b2", "#9a4f36"];
          const chip = (x: number, y: number, s: number, hex: string) => {
            const n = 5 + Math.floor(r() * 4);
            const a0 = r() * 6.28;
            const pts = Array.from({ length: n }, (_, k) => {
              const a = a0 + (k / n) * Math.PI * 2 + (r() - 0.5) * 0.5;
              const q = s * (0.62 + r() * 0.5);
              return [Math.cos(a) * q, Math.sin(a) * q * 0.82];
            });
            // über den Rand hinaus wiederholen: nahtlos kachelbar
            for (const ox of [0, x < 60 ? w : x > w - 60 ? -w : 0]) for (const oy of [0, y < 60 ? h : y > h - 60 ? -h : 0]) {
              g.globalAlpha = 0.86 + r() * 0.14;
              g.fillStyle = hex;
              g.beginPath();
              pts.forEach(([px, py], k) => (k ? g.lineTo(x + ox + px, y + oy + py) : g.moveTo(x + ox + px, y + oy + py)));
              g.closePath();
              g.fill();
              g.globalAlpha = 0.22;
              g.strokeStyle = r() < 0.5 ? "#ffffff" : "#4a4038";
              g.lineWidth = Math.max(1, s * 0.05);
              g.beginPath();
              g.moveTo(x + ox + pts[0][0] * 0.7, y + oy + pts[0][1] * 0.7);
              g.lineTo(x + ox + pts[2][0] * 0.6, y + oy + pts[2][1] * 0.6);
              g.stroke();
            }
          };
          for (let i = 0; i < 5200; i++) chip(r() * w, r() * h, 3 + r() * 7, cols[Math.floor(r() * cols.length)]);
          for (let i = 0; i < 900; i++) chip(r() * w, r() * h, 9 + r() * 15, cols[Math.floor(r() * cols.length)]);
          for (let i = 0; i < 90; i++) chip(r() * w, r() * h, 22 + r() * 18, cols[Math.floor(r() * cols.length)]);
          g.globalAlpha = 1;
        });
    }
    this.floorTex.set(id, t);
    return t;
  }

  // -------------------------------------------------------------------------
  // Gestaltung
  // -------------------------------------------------------------------------

  applyLook(look: RoomLook) {
    const r = this.room;
    if (!r) return;
    const prev = r.look;
    r.look = look;
    const d = r.def.defaults;
    r.wall.color.set(look.wall ?? d.wall);
    r.accent.color.set(look.accent ?? d.accent);
    const fid = look.floor ?? d.floor;
    if (r.floor.userData.floorId !== fid) this.applyFloor(r, fid);
    if (!prev || prev.light !== look.light) {
      this.applyMood(look.light ?? d.light ?? "mittag");
      // neues Licht: Shader jetzt (beim Klick) übersetzen, nicht erst beim Umdrehen
      if (prev) this.sweepPending = true;
    }


    // Hauptbild
    if (r.arts[0] && (!prev || prev.art !== look.art || prev.artData !== look.artData)) {
      const slot = r.arts[0];
      if (look.artData) {
        const img = new Image();
        img.onload = () => {
          if (this.room !== r) return;
          slot.m.map = imageTexture(img, slot.aspect);
          slot.m.needsUpdate = true;
          this.dirty = true;
        };
        img.src = look.artData;
      } else {
        // Hauptbild: das Foto des Raums (frühere Wahl eines generischen Bildes wird übergangen)
        slot.m.map = slot.foto ?? this.art(slot.style, slot.aspect);
        slot.m.needsUpdate = true;
      }
    }
    if (!prev || prev.name !== look.name) this.drawSigns(look.name || r.place.name);

    // Möbel
    r.movables.forEach((m, id) => {
      const p = look.layout[id] ?? m.home;
      this.setPlacement(m.obj, p, m.level);
    });
    const want = new Map(look.added.map((a) => [a.id, a]));
    r.added.forEach((a, id) => {
      if (!want.has(id)) {
        r.root.remove(a.obj);
        this.walker.blockers.delete(a.obj);
        r.added.delete(id);
      }
    });
    want.forEach((a, id) => {
      const have = r.added.get(id);
      if (have) {
        have.item = a;
        this.setPlacement(have.obj, a, a.level);
      } else {
        const obj = this.catalogItem(a.kind);
        obj.userData.item = { ...(obj.userData.item ?? {}), movable: true, id, level: a.level };
        obj.position.set(a.x, r.levels[a.level] ?? 0, a.z);
        obj.rotation.y = a.rot;
        bake(obj);
        sortDoubleSided(obj);
        r.root.add(obj);
        this.addBlob(obj);
        this.updateBlocker(obj);
        r.added.set(id, { obj, item: a });
      }
    });
    this.shadowsDirty();
    this.dirty = true;
    if (prev) this.emitPlan();
  }

  private setPlacement(obj: THREE.Object3D, p: Placement, level: number) {
    const y = this.room?.levels[level] ?? 0;
    const changed = obj.position.x !== p.x || obj.position.z !== p.z || obj.rotation.y !== p.rot || obj.visible === !!p.removed;
    if (!changed) return;
    obj.position.set(p.x, y, p.z);
    obj.rotation.y = p.rot;
    obj.visible = !p.removed;
    obj.updateMatrixWorld(true);
    if (p.removed) this.walker.blockers.delete(obj);
    else this.updateBlocker(obj);
  }

  /**
   * Vorschau des eigenen Whiteboards auf die Whiteboard-Flächen legen (null = leeres Board).
   * Gilt auch für Räume, die danach geladen werden, bis wieder null kommt.
   */
  setBoardImage(src: HTMLCanvasElement | null) {
    this.boardImage = src;
    this.room?.boards.forEach((b) => this.applyBoardImage(b, src));
    this.dirty = true;
    this.feedsDirty = true;
  }

  private applyBoardImage(b: Loaded["boards"][number], src: HTMLCanvasElement | null) {
    b.img?.dispose();
    b.img = null;
    if (src) {
      // auf das Seitenverhältnis der Fläche zuschneiden (Inhalt mittig, Rest weiß)
      const H = 1366;
      const W = Math.round(H * b.aspect);
      const cv = document.createElement("canvas");
      cv.width = W;
      cv.height = H;
      const g = cv.getContext("2d");
      if (g) {
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, W, H);
        const k = Math.min(W / src.width, H / src.height);
        g.drawImage(src, (W - src.width * k) / 2, (H - src.height * k) / 2, src.width * k, src.height * k);
        boardGhost(g, W, H);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.pipe.renderer.capabilities.getMaxAnisotropy();
      b.img = tex;
    }
    b.m.map = b.img ?? b.blank;
    b.m.emissiveMap = b.m.map;
    b.m.needsUpdate = true;
  }

  /** Raum anhalten (z. B. solange das Whiteboard offen ist): kein Zeichnen, keine Tasten. */
  suspend(on: boolean) {
    this.suspended = on;
    if (!on) {
      this.keys.clear();
      this.dirty = true;
    }
  }

  private drawSigns(name: string) {
    const r = this.room;
    if (!r) return;
    r.signs.forEach((s) => {
      const W = 1024;
      const H = Math.round(W / s.aspect);
      s.m.map?.dispose();
      s.m.map = canvasTex(
        W,
        H,
        (g, w, h) => {
          g.fillStyle = "#1C120C";
          g.fillRect(0, 0, w, h);
          g.strokeStyle = "#D9A445";
          g.lineWidth = h * 0.04;
          g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
          g.fillStyle = "#F6EFE4";
          g.textAlign = "center";
          g.textBaseline = "middle";
          let size = h * 0.42;
          g.font = `600 ${size}px ${SERIF}`;
          while (g.measureText(name).width > w * 0.82 && size > 10) {
            size *= 0.92;
            g.font = `600 ${size}px ${SERIF}`;
          }
          g.fillText(name, w / 2, h * 0.5);
          g.font = `700 ${h * 0.12}px ${SANS}`;
          g.fillStyle = "#F26A21";
          g.fillText("SITUATION ROOM", w / 2, h * 0.82);
        },
        { wrap: false },
      );
      s.m.needsUpdate = true;
    });
  }

  private applyMood(id: LightId) {
    const r = this.room;
    if (!r) return;
    const m: Mood = { ...(MOODS[id] ?? MOODS.mittag), ...(r.def.moods?.[id] ?? {}) };
    const az = r.def.sunAz + m.az;
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(m.elev), Math.sin(m.elev), Math.sin(az) * Math.cos(m.elev));
    this.sunDir.copy(dir).normalize();
    this.sunOff = false;
    this.sun.position.copy(dir.multiplyScalar(40));
    this.sun.target.position.set(0, 0, 0);
    this.sun.color.set(m.sun);
    this.sun.intensity = m.si;
    this.sun.castShadow = m.si > 0.05;
    this.hemi.color.set(m.sky);
    this.hemi.groundColor.set(m.ground);
    this.hemi.intensity = m.hi;
    r.glass.color.set(m.glass).multiplyScalar(m.gi);
    r.bulb.color.set("#ffe2bd").multiplyScalar(m.bulb);
    // ausgeschaltete Lampen kosten nichts (tagsüber rechnen die Shader ohne sie)
    r.lamps.forEach((l) => {
      l.intensity = m.lamp;
      l.visible = m.lamp > 0;
    });
    this.pipe.comp.uniforms.uExposure.value = m.exp * (r.def.exposure ?? 1);
    r.moodHooks.forEach((cb) => cb(id));
    // gebackenes Raumlicht dieser Stimmung
    const seq = ++this.giSeq;
    this.giWait = loadGi(r.id, id).then((gi) => {
      if (this.room !== r || seq !== this.giSeq) return;
      if (gi) this.grid.set(gi.nx, gi.ny, gi.nz, gi.box, gi.sh, gi.still);
      else this.grid.setEmpty();
      this.win.set(gi?.dirs ?? null, this.grid.boundingBox);
      this.dirtyAll();
    });
    this.envDirty = true;
    this.feedsDirty = true;
    if (this.scene.fog && r.def.fog) (this.scene.fog as THREE.Fog).color.set(r.def.fog.byMood?.[id] ?? r.def.fog.color);
    this.shadowsDirty();
    this.dirty = true;
  }

  private loadSeq = 0;
  private giSeq = 0;
  private giWait: Promise<void> | null = null;

  private catalogItem(kind: CatalogKind): THREE.Object3D {
    const r = this.room!;
    setBank(this.bank);
    const metal = this.bank.lambert("#2b2522");
    const wood = this.bank.lambert("#b98a5e");
    const cream = this.bank.lambert("#efe6d8");
    const leaf = this.bank.lambert("#6f8a5c", { side: THREE.DoubleSide });
    let g: THREE.Object3D;
    let vocab: VocabKey;
    const real: Partial<Record<CatalogKind, [string, VocabKey, Parameters<typeof model>[1]?]>> = {
      pflanze: ["potted_plant_02", "plant", { scale: 1.25 }],
      sessel: ["ArmChair_01", "armchair", { tint: r.accent }],
      tisch: ["round_wooden_table_02", "coffeeTable", { scale: [0.9, 0.62, 0.9] }],
      skulptur: ["horse_statue_01", "sculpture", { scale: 3.2 }],
    };
    const want = real[kind];
    if (want) {
      const m = model(want[0], want[2]);
      if (m.children.length) {
        m.userData.item = { vocab: want[1] };
        return m;
      }
    }
    switch (kind) {
      case "pflanze":
        g = plantFig(1.7, { pot: cream, leaf, stem: this.bank.lambert("#6b4e3d"), seed: Math.floor(Math.random() * 99) });
        vocab = "plant";
        break;
      case "leuchte":
        g = arcLamp({ body: r.accent, bulb: r.bulb, cord: metal, base: cream });
        vocab = "floorLamp";
        break;
      case "sessel":
        g = loungeChair({ fabric: r.accent, legs: wood });
        vocab = "armchair";
        break;
      case "regal":
        g = shelving(1.2, 1.9, 0.38, { frame: wood, rows: 5, seed: 40, decor: cream });
        vocab = "bookshelf";
        break;
      case "tisch":
        g = coffeeTable(0.45, 0.42, { top: wood, base: metal });
        vocab = "coffeeTable";
        break;
      case "skulptur":
      default: {
        const grp = new THREE.Group();
        const stone = this.bank.lambert("#f2ede4");
        const ped = new THREE.Mesh(G.box(0.42, 0.95, 0.42), stone);
        ped.position.y = 0.475;
        const shape = new THREE.Mesh(G.torus(0.24, 0.07, 16, 48), r.accent);
        shape.position.y = 1.25;
        shape.rotation.set(0.3, 0.6, 0);
        const ball = new THREE.Mesh(G.sph(0.09, 24, 16), metal);
        ball.position.set(0.12, 1.05, 0.08);
        [ped, shape, ball].forEach((m) => {
          m.castShadow = true;
          m.receiveShadow = true;
          grp.add(m);
        });
        g = grp;
        vocab = "sculpture";
      }
    }
    g.userData.item = { vocab };
    return g;
  }

  // -------------------------------------------------------------------------
  // Möbel: Kontaktschatten und Hindernisse
  // -------------------------------------------------------------------------

  private localBox(obj: THREE.Object3D) {
    obj.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
    const box = new THREE.Box3();
    const tmp = new THREE.Box3();
    const mtx = new THREE.Matrix4();
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.blob || m.layers.mask === 1 << LAYER_SOFT) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      tmp.copy(m.geometry.boundingBox!).applyMatrix4(mtx.multiplyMatrices(inv, m.matrixWorld));
      box.union(tmp);
    });
    return box;
  }

  private addBlob(obj: THREE.Object3D) {
    const meta = obj.userData.item as ItemMeta | undefined;
    if (meta?.noBlob || obj.children.some((c) => c.userData.blob)) return;
    const box = this.localBox(obj);
    if (box.isEmpty() || box.min.y > 0.35) return;
    const w = box.max.x - box.min.x;
    const d = box.max.z - box.min.z;
    if (w * d < 0.02) return;
    const blob = new THREE.Mesh(G.plane(1, 1), this.blobMat);
    blob.scale.set(w * 1.12 + 0.12, d * 1.12 + 0.12, 1);
    blob.rotation.x = -Math.PI / 2;
    blob.position.set((box.min.x + box.max.x) / 2, 0.006, (box.min.z + box.max.z) / 2);
    blob.layers.set(LAYER_SOFT);
    blob.userData.noPick = true;
    blob.userData.blob = true;
    blob.renderOrder = 1;
    obj.add(blob);
  }

  private updateBlocker(obj: THREE.Object3D) {
    const meta = obj.userData.item as ItemMeta | undefined;
    const level = meta?.level ?? 0;
    if (meta?.block === false || !obj.visible) {
      this.walker.blockers.delete(obj);
      return;
    }
    const box = new THREE.Box3();
    obj.updateMatrixWorld(true);
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.blob || m.layers.mask === 1 << LAYER_SOFT) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.union(new THREE.Box3().copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld));
    });
    const fy = this.room?.levels[level] ?? (level === 1 ? 3 : 0);
    if (box.isEmpty() || (meta?.block !== true && (box.min.y > fy + 1.5 || box.max.y < fy + 0.1))) {
      this.walker.blockers.delete(obj);
      return;
    }
    this.walker.blockers.set(obj, { x0: box.min.x + 0.04, z0: box.min.z + 0.04, x1: box.max.x - 0.04, z1: box.max.z - 0.04, level });
  }

  // -------------------------------------------------------------------------
  // Öffentliche Steuerung
  // -------------------------------------------------------------------------

  setMode(mode: Mode) {
    this.mode = mode;
    this.setHover(null);
    this.emitHover(null);
    if (mode === "explore") this.select(null);
    this.dirty = true;
  }

  bindMarkers(els: Record<string, HTMLElement | null>) {
    this.markers = els;
    this.dirty = true;
  }

  bindHoverLabel(el: HTMLElement | null) {
    this.hoverLabel = el;
  }

  bindPlayer(el: SVGGElement | null) {
    this.player = el;
    this.dirty = true;
  }

  inspect(id: string) {
    const r = this.room;
    const s = r?.spots.get(id);
    if (!r || !s) return;
    this.inspecting = id;
    this.setHover(null);
    this.emitHover(null);
    // Bildwände bleiben unmarkiert: die Markierung würde ihre Farben tönen
    if (!s.view.fit && !s.view.plain) this.markObj(s.obj, true);
    const eye = new THREE.Vector3(...s.view.eye);
    const look = new THREE.Vector3(...s.view.look);
    if (s.home) {
      // fahrendes Objekt (Kamerawagen): Ansicht um seine Fahrt verschieben
      const d = s.obj.getWorldPosition(new THREE.Vector3()).sub(s.home);
      eye.add(d);
      look.add(d);
    }
    if (s.view.fit) this.fitWall(eye, look, s.view.fit);
    const dir = look.clone().sub(eye);
    const yaw = Math.atan2(-dir.x, -dir.z);
    const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    const guessLevel = eye.y > (r.levels[1] ?? 99) + 0.6 ? 1 : 0;
    const feet = this.walker.nearestFree(eye.x, eye.z, r.levels[guessLevel] ?? 0) ?? this.pos;
    this.flyOrFade(eye, yaw, pitch, this.baseFov - 10, feet);
    this.ev.onInspect?.(id);
  }

  /** Bildwand in die freie Fläche links vom Objekt-Panel (25 rem, auf Handys bildfüllend) einpassen */
  private fitWall(eye: THREE.Vector3, look: THREE.Vector3, fit: { w: number; h: number; max: number }) {
    const vw = this.canvas.clientWidth || 1;
    const vh = this.canvas.clientHeight || 1;
    const panel = vw >= 1024 && vh > 520 ? Math.min(0.5, (25.5 * parseFloat(getComputedStyle(document.documentElement).fontSize)) / vw) : 0;
    const tan = Math.tan(((this.baseFov - 10) * Math.PI) / 360);
    const half = tan * (vw / vh);
    const d = Math.min(fit.max, Math.max((fit.w * 0.53) / (half * (1 - panel)), (fit.h * 0.64) / tan));
    const f = look.clone().sub(eye).setY(0).normalize();
    const side = d * half * panel;
    const y = eye.y;
    eye.copy(look).addScaledVector(f, -d).setY(y);
    for (const v of [eye, look]) v.add(new THREE.Vector3(-f.z * side, 0, f.x * side));
  }

  /** Zeigt der Blick gerade eine Bildwand? (die Seite blendet dann den Grundriss aus) */
  isWall(id: string | null) {
    return !!(id && this.room?.spots.get(id)?.view.fit);
  }

  leaveInspect() {
    if (!this.inspecting) return;
    const s = this.room?.spots.get(this.inspecting);
    this.inspecting = null;
    if (s && s.obj !== this.selected) this.markObj(s.obj, false);
    this.fovT = this.baseFov;
    this.ev.onInspect?.(null);
    this.dirty = true;
  }

  /** Zum Startpunkt zurück (Minimap-Doppelklick, „Zurück zum Eingang“). */
  home() {
    const r = this.room;
    if (!r) return;
    const s = r.def.spawn;
    const p = this.walker.resolveAny(s.x, s.z, 0);
    if (!p) return;
    this.flyOrFade(new THREE.Vector3(p.x, p.y + EYE, p.z), s.yaw, s.pitch, this.baseFov, p);
  }

  teleport(x: number, z: number) {
    const r = this.room;
    if (!r) return;
    const p = this.walker.nearestFree(x, z, this.pos.y);
    if (!p) return;
    this.leaveInspect();
    this.flyOrFade(new THREE.Vector3(p.x, p.y + EYE, p.z), this.yawT, this.pitchT, this.fovT, p);
  }

  rotateSelected(deg: number) {
    const o = this.selected;
    if (!o) return;
    o.rotation.y += (deg * Math.PI) / 180;
    o.updateMatrixWorld(true);
    this.updateBlocker(o);
    this.shadowsDirty();
    this.dirty = true;
    this.emitLayout();
  }

  removeSelected() {
    const o = this.selected;
    const r = this.room;
    if (!o || !r) return;
    const id = (o.userData.item as ItemMeta).id!;
    this.select(null);
    if (r.added.has(id)) {
      r.root.remove(o);
      r.added.delete(id);
    } else o.visible = false;
    this.walker.blockers.delete(o);
    this.shadowsDirty();
    this.dirty = true;
    this.emitLayout();
  }

  addItem(kind: CatalogKind) {
    const r = this.room;
    if (!r) return;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const p = this.walker.nearestFree(this.pos.x + fx * 2, this.pos.z + fz * 2, this.pos.y) ?? this.pos;
    const id = `neu-${Date.now().toString(36)}`;
    const item: AddedItem = { id, kind, x: +p.x.toFixed(3), z: +p.z.toFixed(3), rot: +(this.yaw + Math.PI).toFixed(3), level: p.level === 1 ? 1 : 0 };
    const obj = this.catalogItem(kind);
    obj.userData.item = { ...(obj.userData.item ?? {}), movable: true, id, level: item.level };
    obj.position.set(item.x, r.levels[item.level] ?? 0, item.z);
    obj.rotation.y = item.rot;
    bake(obj);
    sortDoubleSided(obj);
    r.root.add(obj);
    this.addBlob(obj);
    this.updateBlocker(obj);
    r.added.set(id, { obj, item });
    this.select(obj);
    this.shadowsDirty();
    this.dirty = true;
    this.emitLayout();
  }

  deselect() {
    this.select(null);
  }

  getPlan(): PlanData | null {
    const r = this.room;
    if (!r) return null;
    const items: PlanData["items"] = [];
    r.root.children.forEach((o) => {
      const meta = o.userData.item as ItemMeta | undefined;
      if (!meta || meta.block === false || !o.visible) return;
      const box = this.localBox(o);
      if (box.isEmpty() || box.min.y > 1.5) return;
      const c = new THREE.Vector3((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2).applyMatrix4(new THREE.Matrix4().makeRotationY(o.rotation.y));
      items.push({ x: o.position.x + c.x, z: o.position.z + c.z, w: box.max.x - box.min.x, d: box.max.z - box.min.z, rot: o.rotation.y, level: meta.level ?? 0 });
    });
    const spots: PlanData["spots"] = [];
    r.spots.forEach((s, id) => spots.push({ id, x: s.anchor.x, z: s.anchor.z }));
    return { w: r.def.size.w, d: r.def.size.d, items, rects: r.rects, spots };
  }

  // -------------------------------------------------------------------------
  // Filmset (Raum E)
  // -------------------------------------------------------------------------

  /** Gewünschter Zustand von der Oberfläche: Set, Besetzung, Kostüme, Kamera */
  setFilm(s: FilmState) {
    this.filmWant = structuredClone(s);
    const f = this.room?.film;
    if (!f) return;
    f.apply(s);
    this.shadowsDirty();
    this.dirty = true;
  }

  /** Durch den Sucher der Filmkamera sehen (true) oder zurück in den Raum */
  filmView(on: boolean) {
    const f = this.room?.film;
    if (!f || on === this.filmOn) return;
    if (on) this.leaveInspect();
    this.tween = null;
    this.vel.set(0, 0);
    this.keys.clear();
    this.setHover(null);
    this.emitHover(null);
    this.cursor.visible = false;
    const go = () => {
      this.filmOn = on;
      this.feedsDirty = true;
      this.dirty = true;
    };
    if (this.reduced) go();
    else this.fadeAnim = { t0: performance.now(), fired: false, mid: go };
    this.dirty = true;
  }

  isFilmView() {
    return this.filmOn;
  }

  /** Aktueller Zustand des Sets (mit der Kamera, wie sie im Sucher gerade steht) */
  filmState(): FilmState | null {
    const f = this.room?.film;
    return f ? structuredClone(f.state) : null;
  }

  /** Darsteller i vom Lageplan aus ziehen (ohne Speichern; danach setFilm mit dem neuen Platz) */
  filmMoveActor(i: number, x: number, z: number) {
    const f = this.room?.film;
    if (!f?.moveActor(i, x, z)) return false;
    this.shadowsDirty();
    this.dirty = true;
    return true;
  }

  /** Was die Kamera gerade zeigt (Einstellungsgröße, Abstand, Höhe) */
  filmInfo(): FilmInfo | null {
    return this.room?.film?.info() ?? null;
  }

  /** Kamera für eine Einstellungsgröße (Vorschlag; die Oberfläche übernimmt ihn in den Zustand) */
  filmFrame(shot: Shot): { cam: FilmCam; fit: "ok" | "near" | "far" } | null {
    return this.room?.film?.frame(shot) ?? null;
  }

  filmGesture(i: number, kind: "wave" | "nod" | "cheer") {
    this.room?.film?.gesture(i, kind);
    this.dirty = true;
  }

  /** Wo auf der Spielfläche jemand stehen kann – Raster für den Lageplan (1 = frei) */
  filmMask(set?: SetId, nx = 64, nz = 14) {
    const f = this.room?.film;
    if (!f || (set && f.state.set !== set)) return null;
    const x0 = -STAGE.half;
    const x1 = STAGE.half;
    const z0 = STAGE.tank;
    const z1 = STAGE.front;
    const data = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const x = x0 + ((i + 0.5) / nx) * (x1 - x0);
        const z = z0 + ((j + 0.5) / nz) * (z1 - z0);
        data[j * nx + i] = f.groundAt(x, z) !== null ? 1 : 0;
      }
    return { x0, x1, z0, z1, nx, nz, data };
  }

  /** Aufnahme: das Bild im Sucherrahmen, geglättet, als JPEG */
  filmStill(): string | null {
    const f = this.room?.film;
    if (!this.filmOn || !f) return null;
    f.openEyes();
    this.syncCamera();
    this.renderNow(1);
    for (let i = 1; i < 16; i++) this.renderNow(1, true, false, 64);
    const fr = viewfinderFrame(this.cssW, this.cssH);
    const k = this.canvas.width / Math.max(1, this.cssW);
    const out = document.createElement("canvas");
    out.width = Math.round(fr.w * k);
    out.height = Math.round(fr.h * k);
    const g = out.getContext("2d");
    if (!g) return null;
    g.drawImage(this.canvas, fr.x * k, fr.y * k, fr.w * k, fr.h * k, 0, 0, out.width, out.height);
    this.dirty = true;
    return out.toDataURL("image/jpeg", 0.9);
  }

  /** Kamera im Sucher bewegt: Zustand kurz darauf an die Oberfläche melden (zum Speichern) */
  private filmChanged() {
    window.clearTimeout(this.filmTimer);
    this.filmTimer = window.setTimeout(() => {
      const f = this.room?.film;
      if (!f) return;
      this.filmWant = structuredClone(f.state);
      this.ev.onFilm?.(structuredClone(f.state));
    }, 200);
  }

  /** Tasten im Sucher: Pfeile schwenken und neigen, W/S fahren den Wagen, Q/E heben und senken den Kran */
  private filmKeys(dt: number) {
    const film = this.room?.film;
    const k = this.keys;
    if (!film || !k.size) return;
    const ax = (a: string, b: string) => (k.has(a) ? 1 : 0) - (k.has(b) ? 1 : 0);
    const fast = k.has("ShiftLeft") || k.has("ShiftRight") ? 2.2 : 1;
    const pan = ax("ArrowLeft", "ArrowRight") + ax("KeyA", "KeyD");
    const tilt = ax("ArrowUp", "ArrowDown");
    const dolly = ax("KeyS", "KeyW");
    const crane = ax("KeyE", "KeyQ");
    if (!pan && !tilt && !dolly && !crane) return;
    film.nudge({ pan: pan * dt * 0.45 * fast, tilt: tilt * dt * 0.3 * fast, dolly: dolly * dt * 0.12 * fast, crane: crane * dt * 0.3 * fast });
    this.filmChanged();
  }

  /** Standbild in voller Auflösung (für Vorschaubilder). */
  capture(type = "image/png", quality?: number, samples = 32) {
    this.room?.tiger?.openEyes();
    this.room?.figures.forEach((f) => f.tiger.openEyes());
    this.room?.film?.openEyes();
    this.syncCamera();
    this.renderNow(1);
    for (let i = 1; i < samples; i++) this.renderNow(1, true, false, Math.max(64, samples));
    return this.canvas.toDataURL(type, quality);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const c = this.canvas;
    c.removeEventListener("pointerdown", this.onDown);
    c.removeEventListener("pointermove", this.onMove);
    c.removeEventListener("pointerup", this.onUp);
    c.removeEventListener("pointercancel", this.onUp);
    c.removeEventListener("pointerleave", this.onLeave);
    c.removeEventListener("wheel", this.onWheel);
    c.removeEventListener("contextmenu", this.onContext);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    c.removeEventListener("webglcontextlost", this.onContextLost);
    c.removeEventListener("webglcontextrestored", this.onContextBack);
    this.unloadRoom();
    releaseModels([]);
    this.blankCoverTex?.dispose();
    this.floorTex.forEach((t) => t.dispose());
    this.grid.dispose();
    this.win.dispose();
    this.envRT?.dispose();
    this.pmremRT?.dispose();
    this.pmrem?.dispose();
    this.blobMat.alphaMap?.dispose();
    this.blobMat.dispose();
    this.cursor.geometry.dispose();
    (this.cursor.material as THREE.Material).dispose();
    this.sun.shadow.map?.dispose();
    this.pipe.dispose();
  }

  // -------------------------------------------------------------------------
  // Bewegung
  // -------------------------------------------------------------------------

  private flyOrFade(eye: THREE.Vector3, yaw: number, pitch: number, fov: number, feet: Pos) {
    const r = this.room;
    if (!r) return;
    this.vel.set(0, 0);
    const dist = this.eye.distanceTo(eye);
    const sameLevel = Math.abs(feet.y - this.pos.y) < 0.5;
    const clear = sameLevel && this.walker.clearPath(this.pos, feet.x, feet.z);
    const lowOnly = sameLevel && !clear && dist < 7 && this.pathLow(feet);
    if (!this.reduced && (clear || lowOnly) && dist < 12) {
      this.tween = {
        from: { p: this.eye.clone(), yaw: this.yaw, pitch: this.pitch, fov: this.fov },
        to: { p: eye.clone(), yaw: this.yaw + wrapAngle(yaw - this.yaw), pitch, fov },
        t0: performance.now(),
        dur: Math.min(1700, Math.max(650, dist * 260)),
        lift: lowOnly ? 0.55 : Math.min(0.25, dist * 0.04),
        done: () => {
          this.pos = feet;
        },
      };
    } else {
      // läuft schon eine Blende (etwa aus dem Sucher zurück), darf ihr Umschalten nicht verloren gehen
      const vorher = this.fadeAnim && !this.fadeAnim.fired ? this.fadeAnim.mid : null;
      this.tween = null;
      this.fadeAnim = {
        t0: performance.now(),
        fired: false,
        mid: () => {
          vorher?.();
          this.pos = feet;
          this.eye.copy(eye);
          this.yaw = this.yawT = yaw;
          this.pitch = this.pitchT = pitch;
          this.fov = this.fovT = fov;
        },
      };
    }
    this.yawT = this.yaw + wrapAngle(yaw - this.yaw);
    this.pitchT = pitch;
    this.fovT = fov;
    this.dirty = true;
  }

  /** Liegen auf dem Weg nur niedrige Möbel (Tische, Sofas)? Dann darf der Gleitflug drüber. */
  private pathLow(feet: Pos) {
    const r = this.room;
    if (!r) return false;
    const n = 24;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = this.pos.x + (feet.x - this.pos.x) * t;
      const z = this.pos.z + (feet.z - this.pos.z) * t;
      this.raycaster.set(new THREE.Vector3(x, this.pos.y + 1.5, z), new THREE.Vector3(0, -1, 0));
      this.raycaster.far = 0.6;
      const hits = this.raycaster.intersectObject(r.root, true).filter((h) => !h.object.userData.noPick);
      this.raycaster.far = Infinity;
      if (hits.length) return false;
    }
    return true;
  }

  /** Geh-Stick auf Touch-Geräten: x nach rechts, y nach vorn (je −1 … 1) */
  private stick = { x: 0, y: 0 };
  setStick(x: number, y: number) {
    this.stick = { x, y };
    this.dirty = true;
  }

  private walkTo(point: THREE.Vector3) {
    const target = this.walker.resolveAny(point.x, point.z, point.y) ?? this.walker.nearestFree(point.x, point.z, point.y);
    if (!target) return;
    this.leaveInspect();
    this.flyOrFade(new THREE.Vector3(target.x, target.y + EYE, target.z), this.yawT, Math.max(-0.35, Math.min(0.2, this.pitchT)), this.fovT, target);
  }

  private update(dt: number, now: number): boolean {
    let active = false;
    // Bildverschiebung gleitet zum Ziel (Panel öffnet oder schließt)
    if (!this.shiftNow.equals(this.shiftT)) {
      this.shiftNow.lerp(this.shiftT, 1 - Math.exp(-8 * dt));
      if (this.shiftNow.distanceTo(this.shiftT) < 0.5) this.shiftNow.copy(this.shiftT);
      active = true;
    }
    if (this.zoomNow !== this.zoomT) {
      this.zoomNow += (this.zoomT - this.zoomNow) * (1 - Math.exp(-8 * dt));
      if (Math.abs(this.zoomNow - this.zoomT) < 0.002) this.zoomNow = this.zoomT;
      active = true;
    }
    // Tastatur (im Sucher bewegt sie die Filmkamera statt der Person)
    const k = this.filmOn ? new Set<string>() : this.keys;
    if (this.filmOn) this.filmKeys(dt);
    const f = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const s = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0);
    const turn = (k.has("ArrowLeft") ? 1 : 0) - (k.has("ArrowRight") ? 1 : 0);
    if (turn) this.yawT += turn * dt * 1.7;
    const speed = k.has("ShiftLeft") || k.has("ShiftRight") ? 3.6 : 1.9;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const want = new THREE.Vector2(fx * f + Math.cos(this.yaw) * s, fz * f - Math.sin(this.yaw) * s);
    const st = this.filmOn ? { x: 0, y: 0 } : this.stick;
    if (want.lengthSq() > 0) want.normalize().multiplyScalar(speed);
    else if (st.x || st.y) want.set(fx * st.y + Math.cos(this.yaw) * st.x, fz * st.y - Math.sin(this.yaw) * st.x).multiplyScalar(2.3);
    if (want.lengthSq() > 0) {
      if (this.tween) {
        const p = this.walker.nearestFree(this.eye.x, this.eye.z, this.pos.y);
        if (p) this.pos = p;
        this.tween = null;
      }
      if (this.inspecting) this.leaveInspect();
    }
    this.vel.x = damp(this.vel.x, want.x, 10, dt);
    this.vel.y = damp(this.vel.y, want.y, 10, dt);
    if (this.vel.lengthSq() > 1e-4 && !this.fadeAnim) {
      this.pos = this.walker.step(this.pos, this.vel.x * dt, this.vel.y * dt);
      active = true;
      this.ev.onActivity?.();
    }

    // Blick
    this.yaw = damp(this.yaw, this.yawT, 16, dt);
    this.pitch = damp(this.pitch, this.pitchT, 16, dt);
    this.fov = damp(this.fov, this.fovT, 10, dt);
    if (Math.abs(this.yaw - this.yawT) > 1e-4 || Math.abs(this.pitch - this.pitchT) > 1e-4 || Math.abs(this.fov - this.fovT) > 0.01) active = true;

    if (this.tween) {
      const tw = this.tween;
      const t = Math.min(1, (now - tw.t0) / tw.dur);
      const e = easeInOut(t);
      this.eye.lerpVectors(tw.from.p, tw.to.p, e);
      this.eye.y += Math.sin(Math.PI * e) * tw.lift;
      this.yaw = tw.from.yaw + (tw.to.yaw - tw.from.yaw) * e;
      this.pitch = tw.from.pitch + (tw.to.pitch - tw.from.pitch) * e;
      this.fov = tw.from.fov + (tw.to.fov - tw.from.fov) * e;
      this.yawT = this.yaw;
      this.pitchT = this.pitch;
      this.fovT = this.fov;
      if (t >= 1) {
        const done = tw.done;
        this.tween = null;
        this.yawT = tw.to.yaw;
        this.pitchT = tw.to.pitch;
        this.fovT = tw.to.fov;
        done?.();
      }
      active = true;
    } else if (this.fadeAnim) {
      const fa = this.fadeAnim;
      const t = (now - fa.t0) / 520;
      if (t < 0.4) this.fade = t / 0.4;
      else {
        if (!fa.fired) {
          fa.fired = true;
          fa.mid();
        }
        this.fade = Math.max(0, 1 - (t - 0.4) / 0.6);
        if (t >= 1) {
          this.fadeAnim = null;
          this.fade = 0;
        }
      }
      active = true;
    } else if (!this.inspecting && !this.filmOn) {
      const ty = this.pos.y + EYE;
      const nx = damp(this.eye.x, this.pos.x, 16, dt);
      const nz = damp(this.eye.z, this.pos.z, 16, dt);
      const ny = damp(this.eye.y, ty, 9, dt);
      if (Math.abs(nx - this.eye.x) + Math.abs(nz - this.eye.z) + Math.abs(ny - this.eye.y) > 1e-5) active = true;
      this.eye.set(nx, ny, nz);
    }
    return active;
  }

  private syncCamera() {
    const c = this.camera;
    const film = this.filmOn ? this.room?.film : null;
    if (film) {
      // Sucher: Blick des Objektivs; das 16:9-Bild der Kamera füllt genau den Rahmen in der Mitte
      if (c.view?.enabled) c.clearViewOffset();
      if (c.zoom !== 1) {
        c.zoom = 1;
        c.updateProjectionMatrix();
      }
      const p = film.pose();
      c.position.copy(p.eye);
      c.rotation.set(p.pitch, p.yaw, 0, "YXZ");
      const fr = viewfinderFrame(this.cssW, this.cssH);
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(p.fov / 2) * this.cssH) / fr.h));
      if (Math.abs(c.fov - fov) > 1e-3) {
        c.fov = fov;
        c.updateProjectionMatrix();
      }
      c.updateMatrixWorld();
      return;
    }
    c.position.copy(this.eye);
    c.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    if (Math.abs(c.fov - this.fov) > 1e-3 || c.zoom !== this.zoomNow) {
      c.fov = this.fov;
      c.zoom = this.zoomNow;
      c.updateProjectionMatrix();
    }
    const sx = Math.round(this.shiftNow.x * 4) / 4;
    const sy = Math.round(this.shiftNow.y * 4) / 4;
    const v = c.view;
    if (sx !== 0 || sy !== 0) {
      if (!v?.enabled || v.offsetX !== sx || v.offsetY !== sy || v.fullWidth !== this.cssW || v.fullHeight !== this.cssH) c.setViewOffset(this.cssW, this.cssH, sx, sy, this.cssW, this.cssH);
    } else if (v?.enabled) c.clearViewOffset();
    c.updateMatrixWorld();
  }

  // -------------------------------------------------------------------------
  // Schleife
  // -------------------------------------------------------------------------

  private frame = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, this.lastT ? (now - this.lastT) / 1000 : 0.016);
    const interval = now - this.lastT;
    this.lastT = now;
    if (!this.room || this.suspended || this.lost) return;
    if (this.envDirty && !this.tween && this.vel.lengthSq() < 0.01) this.captureEnv();
    if (this.sweepPending) this.sweepRender();
    if (this.feedsDirty || ((this.feedsAnim || this.room.feeds.some((f) => f.stale)) && now - this.feedsAt > 66)) this.renderFeeds(now);
    const active = this.update(dt, now);
    // Berufskompass: Nadel schwingt ein, Lenguini dreht sich
    if (this.kompassStep(dt)) this.dirty = true;
    if (this.spinStep(dt)) this.dirty = true;
    // Filmset: Kamera gleitet zum Ziel, Darsteller schauen und blinzeln
    let filmAnim = false;
    const film = this.room.film;
    if (film && !document.hidden) {
      const fu = film.update(dt, now, this.eye, this.camera);
      if (fu.cam) this.feedsDirty = true;
      else if (fu.anim) this.feedsAnim = true;
      if (fu.cam) this.dirty = true;
      filmAnim = fu.anim;
    }
    this.syncCamera();
    if (this.needPick) {
      this.needPick = false;
      this.hoverPick();
    }
    // Lenguini: Blickkontakt, Blinzeln, Gesten
    let anim = false;
    const tg = this.room.tiger;
    if (tg?.root.visible && !document.hidden) {
      const ndc = tg.headWorld.clone().project(this.camera);
      const visible = ndc.z < 1 && Math.abs(ndc.x) < 1.1 && Math.abs(ndc.y) < 1.1;
      anim = tg.update(dt, now, this.eye, visible);
    }
    if (!document.hidden)
      for (const f of this.room.figures) {
        const ndc = f.tiger.headWorld.clone().project(this.camera);
        const visible = ndc.z < 1 && Math.abs(ndc.x) < 1.1 && Math.abs(ndc.y) < 1.1;
        if (f.tiger.update(dt, now, this.eye, visible)) anim = true;
      }
    if (filmAnim) anim = true;
    // Jedes Bild entsteht gleich – beim Gehen wie im Stand. Steht alles still, wird nichts gezeichnet
    // (das letzte Bild bleibt stehen): kein Nachmitteln, kein Umschalten, kein Flackern.
    const moved = !this.camera.matrixWorld.equals(this.lastMatrix) || this.camera.fov !== this.lastFov;
    if (active || moved) {
      this.lastActive = now;
      this.watchSpeed(interval, now);
      this.renderSteady();
    } else if (this.win.pending) {
      // Möbel verschoben oder Stimmung gewechselt: Schattenkarten des Fensterlichts nachziehen,
      // das neue Licht erst zeigen, wenn alle fertig sind
      if (this.win.draw(this.pipe.renderer, this.scene, 8)) this.renderSteady();
    } else if (this.dirty) {
      this.renderSteady();
    } else if (anim) {
      this.renderSteady(true);
    }
  };

  /**
   * Alle Bilder schon beim Betreten auf die Grafikkarte laden. Sonst lädt three.js eine Textur erst,
   * wenn ihr Objekt zum ersten Mal ins Bild kommt – beim Umdrehen hängt das Bild dann 30–50 ms.
   */
  private warmTextures() {
    const ren = this.pipe.renderer;
    const seen = new Set<THREE.Texture>();
    const take = (v: unknown) => {
      const t = v as THREE.Texture | null;
      if (!t || !(t as THREE.Texture).isTexture || seen.has(t) || (t as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture) return;
      seen.add(t);
      const img = t.image as { width?: number } | null;
      if (img && (img.width ?? 0) > 0) ren.initTexture(t);
    };
    this.scene.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      if (!mats) return;
      for (const m of Array.isArray(mats) ? mats : [mats]) {
        for (const v of Object.values(m)) take(v);
        const u = (m as THREE.ShaderMaterial).uniforms;
        if (u) for (const k in u) take(u[k]?.value);
        const su = m.userData?.srScan as Record<string, { value: unknown }> | undefined;
        if (su) for (const k in su) take(su[k]?.value);
      }
    });
  }

  /**
   * Alle Durchgänge einmal unsichtbar zeichnen (Normalen, Markierung, Überstrahlen): sonst entstehen
   * ihre Shader erst beim ersten Überfahren eines Objekts – ein spürbarer Hänger mitten im Gehen.
   */
  private warmPipeline() {
    const dummy = new THREE.Mesh(G.box(0.01, 0.01, 0.01), new THREE.MeshBasicMaterial());
    dummy.layers.set(LAYER_MARK);
    dummy.position.copy(this.eye).add(new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion));
    this.scene.add(dummy);
    dummy.updateMatrixWorld(true);
    this.pipe.render(this.scene, this.camera, { mark: true, fade: 0, direct: true, steady: true, frame: 0 });
    this.scene.remove(dummy);
    (dummy.material as THREE.Material).dispose();
  }

  /**
   * Einmal rundum zeichnen (unsichtbar): Jedes Objekt kommt so schon beim Laden ins Bild – Shader,
   * Geometrie und Texturen sind fertig, bevor jemand losgeht. three.js übersetzt einen Shader sonst
   * erst, wenn sein Objekt zum ersten Mal sichtbar wird (30–50 ms Hänger beim Umdrehen).
   */
  private sweepPending = false;
  private sweepRender() {
    if (!this.room) return;
    this.sweepPending = false;
    const c = this.camera;
    const fov = c.fov;
    c.fov = 100;
    c.updateProjectionMatrix();
    for (const pitch of [-0.75, 0.15, 0.95])
      for (let k = 0; k < 4; k++) {
        c.position.copy(this.eye);
        c.rotation.set(pitch, this.yaw + (k * Math.PI) / 2, 0, "YXZ");
        c.updateMatrixWorld();
        this.pipe.render(this.scene, c, { mark: false, fade: 0, direct: true, steady: true, frame: 0 });
      }
    c.fov = fov;
    c.updateProjectionMatrix();
    this.syncCamera();
    this.dirty = true;
  }

  /** Darstellung je Gerät – gilt für jedes Bild gleich */
  private steady = { win: true, ao: 0, dpr: 2 };
  private lastFov = 0;
  private speed: number[] = [];
  private roomAt = 0;

  /** Gespeicherte Stufe (ein Gerät, das einmal zu langsam war, startet gleich passend) */
  private initSteady() {
    const q = quality();
    // Fensterlicht (64 Himmelsrichtungen je Bildpunkt) kostet in jedem Bild etwa so viel wie der ganze
    // Rest – es bleibt den Standbildern (Vorschaubilder) vorbehalten; im Raum gilt das Sondenraster
    // Auflösung gedeckelt: schnelle Rechner 1,25 (Retina sonst 2), schwächere 1, Handys 1,5 (kleine Fläche)
    this.steady = { win: false, ao: 0, dpr: q.tier === "high" ? 1.25 : q.tier === "mid" ? 1 : 1.5 };
    try {
      const s = JSON.parse(localStorage.getItem(`sr-speed-${q.tier}`) ?? "null") as { win?: boolean; dpr?: number; t?: number } | null;
      // nach zwei Wochen neu messen (Treiber, Netzteil, anderer Bildschirm)
      const fresh = s && typeof s.t === "number" && Date.now() - s.t < 14 * 864e5;
      if (s && fresh && typeof s.dpr === "number") this.steady = { ...this.steady, win: this.steady.win && s.win !== false, dpr: Math.min(this.steady.dpr, Math.max(MIN_DPR, s.dpr)) };
    } catch {
      // ohne Speicher: Grundeinstellung
    }
  }

  /**
   * Bildtakt beim Gehen beobachten (je 40 Bilder). Liegt er unter etwa 46 Bildern je Sekunde, sinkt
   * die Auflösung im Verhältnis zur fehlenden Zeit – in einem Schritt dorthin, wo es flüssig wird,
   * statt in vielen kleinen (jeder Wechsel ist ein sichtbarer Sprung). Nur abwärts, nie hin und her;
   * schwache Rechner landen so nach ein bis zwei Sekunden bei bis zu 0,55 Pixeln je CSS-Pixel.
   */
  private watchSpeed(interval: number, now: number) {
    if (!(interval > 4 && interval < 1000)) return;
    // die erste Sekunde nach dem Laden zählt nicht (Shader, Texturen)
    if (now - this.roomAt < 1200) return;
    this.speed.push(interval);
    // 40 Bilder – auf sehr langsamen Rechnern reicht eine gute Sekunde (mindestens 8 Bilder)
    const sum = this.speed.reduce((a, b) => a + b, 0);
    if (this.speed.length < 40 && !(this.speed.length >= 8 && sum > 1200)) return;
    const med = [...this.speed].sort((a, b) => a - b)[this.speed.length >> 1];
    this.speed.length = 0;
    // unter ~46 Bildern je Sekunde (50-Hz-Bildschirme liefern genau 20 ms – das ist flüssig)
    if (med < 21.5) return;
    const cur = this.pipe.dpr;
    if (cur <= MIN_DPR + 0.01) return;
    // Rechenzeit wächst mit der Pixelzahl: Zielfläche ≈ 15 ms / gemessene Zeit, Seitenlänge = Wurzel
    const k = Math.max(0.6, Math.min(0.88, Math.sqrt(15 / med)));
    const next = Math.max(MIN_DPR, Math.floor(cur * k * 20) / 20);
    this.steady.dpr = next;
    this.cssW = 0;
    this.resize();
    try {
      localStorage.setItem(`sr-speed-${quality().tier}`, JSON.stringify({ win: this.steady.win, dpr: next, t: Date.now() }));
    } catch {
      // ohne Speicher
    }
  }

  /**
   * Ein Bild für den Bildschirm: volle (gedeckelte) Auflösung, Kantenglättung über MSAA, Licht aus
   * Fenstern und Sonne fest – ohne Zufallsmuster, die von Bild zu Bild wechseln. `animOnly`: nur
   * Lenguini bewegt sich; das Fensterlicht wird nur in seinem Ausschnitt neu gerechnet.
   */
  private renderSteady(animOnly = false) {
    const r = this.room;
    if (!r) return;
    const mark = !!(this.hovered || this.selected || this.inspecting || this.citySel);
    const win = this.steady.win && this.win.ready && !!this.grid.still;
    if (this.sunOff) this.jitterSun(null);
    this.pipe.scale = 1;
    // Fell: feste Schalenzahl (vorher im Stand mehr als beim Gehen – sichtbarer Sprung)
    r.tiger?.setFur(0.4);
    r.figures.forEach((f) => f.tiger.setFur(0.4));
    r.film?.setFur(0.4);
    this.blobMat.opacity = win ? 0.1 : 0.26;
    this.pipe.comp.uniforms.uAO.value = this.steady.ao;
    WIN.uWinOn.value = win ? 1 : 0;
    ROOM_ENV.uSsr.value = 0;
    const rect = animOnly && win ? this.tigerRect() : null;
    this.pipe.render(this.scene, this.camera, { mark, fade: this.fade, direct: true, steady: true, frame: 0, window: win ? this.win : undefined, winRect: rect ?? undefined });
    this.accumN = 0;
    this.renderedScale = 1;
    this.lastMatrix.copy(this.camera.matrixWorld);
    this.lastFov = this.camera.fov;
    this.dirty = false;
    this.updateOverlays();
  }

  /**
   * Ein Bild zeichnen. `accumulate`: mit Subpixel-Versatz ins Vorhandene mitteln (im Stand);
   * `anim`: es bewegt sich nur Lenguini – Gewicht bleibt hoch, damit nichts nachzieht.
   */
  private renderNow(scale: number, accumulate = false, anim = false, cap = this.maxAccum, motion = false) {
    if (!this.room) return;
    const prev = this.pipe.scale;
    this.pipe.scale = scale;
    const mark = !!(this.hovered || this.selected || this.inspecting || this.citySel);
    let blend = 1;
    let jitter: [number, number] | undefined;
    let region: FrameOpts["region"];
    if (accumulate && this.accumN > 0 && scale === 1) {
      const n = this.accumN;
      const k = this.frameNo;
      jitter = [halton((k % 256) + 1, 2) - 0.5, halton((k % 256) + 1, 3) - 0.5];
      // das ganze Bild mitteln, bis es ruhig ist; Lenguinis Ausschnitt folgt seiner Bewegung
      blend = n < cap ? 1 / (n + 1) : 0;
      this.accumN = Math.min(n + 1, cap);
      if (anim) this.regN = 1;
      if (this.regN < cap) {
        const rect = this.tigerRect();
        if (rect) region = { rect, blend: anim ? 0.34 : 1 / (this.regN + 2), only: blend === 0, sub: anim ? 6 : 1 };
        if (!anim) this.regN++;
      }
      this.jitterSun(anim ? null : (k % 256) + 1);
    } else {
      this.accumN = motion || scale !== 1 ? 0 : 1;
      this.regN = cap;
      this.jitterSun(null);
    }
    // Kontaktschatten nur im Stand (in Bewegung zählt jede Millisekunde, im Stand wird gemittelt)
    const still = !motion && scale === 1;
    this.room.tiger?.setFur(still ? 1 : 0.4);
    this.room.figures.forEach((f) => f.tiger.setFur(still ? 1 : 0.4));
    this.room.film?.setFur(still ? 1 : 0.4);
    // gemalte Kontaktschatten nur, solange die gerechneten fehlen
    this.blobMat.opacity = still ? 0.04 : 0.26;
    this.pipe.comp.uniforms.uAO.value = still ? 1 : 0;
    const win = still && this.win.ready && !!this.grid.still;
    WIN.uWinOn.value = win ? 1 : 0;
    if (win) this.pipe.comp.uniforms.uAO.value = 0.7;
    ROOM_ENV.uSsr.value = still && this.envRT && quality().tier !== "phone" ? 1 : 0;
    this.pipe.render(this.scene, this.camera, { mark, fade: this.fade, jitter, blend, region, direct: motion || scale !== 1, frame: this.frameNo++ % 1024, window: win ? this.win : undefined });
    this.pipe.scale = prev;
    this.renderedScale = scale;
    this.lastMatrix.copy(this.camera.matrixWorld);
    this.dirty = false;
    this.updateOverlays();
  }

  private updateOverlays() {
    const r = this.room;
    if (!r) return;
    const v = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    r.spots.forEach((s, id) => {
      const el = this.markers[id];
      if (!el) return;
      if (s.view.follow) s.obj.getWorldPosition(s.anchor).add(new THREE.Vector3(...s.view.follow));
      v.copy(s.anchor).project(this.camera);
      const toSpot = s.anchor.clone().sub(this.eye);
      const front = toSpot.dot(camDir) > 0.1;
      const on = front && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && !this.filmOn;
      if (!on) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        return;
      }
      const x = (v.x * 0.5 + 0.5) * this.cssW;
      const y = (-v.y * 0.5 + 0.5) * this.cssH;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      const dist = toSpot.length();
      const self = this.inspecting === id;
      el.style.opacity = self ? "0" : this.inspecting ? "0.35" : dist > 14 ? "0.6" : "1";
      el.style.pointerEvents = self ? "none" : "auto";
      el.dataset.near = dist < 3.2 ? "1" : "0";
    });
    const bubble = this.tutorBubble;
    if (bubble) {
      const tg = r.tiger;
      let on = false;
      if (tg?.root.visible && !this.filmOn) {
        v.copy(tg.headWorld).add(new THREE.Vector3(0, 0.36, 0));
        const toT = v.clone().sub(this.eye);
        v.project(this.camera);
        on = toT.dot(camDir) > 0.2 && Math.abs(v.x) < 0.95 && v.y < 0.92 && v.y > -0.9 && toT.length() < 16;
        // Blase bleibt im freien Bild (nicht unter Panels), Spitze zeigt weiter auf den Kopf;
        // steckt der Kopf selbst hinter einem Panel, bleibt sie aus
        const x = (v.x * 0.5 + 0.5) * this.cssW;
        const half = ((bubble.firstElementChild as HTMLElement | null)?.offsetWidth ?? 280) / 2 + 8;
        const lo = this.bubbleInset.l + half;
        const hi = this.cssW - this.bubbleInset.r - half;
        if (x < this.bubbleInset.l || x > this.cssW - this.bubbleInset.r || hi < lo) on = false;
        const cx = Math.min(hi, Math.max(lo, x));
        bubble.style.setProperty("--tail", `${(x - cx).toFixed(1)}px`);
        if (on) bubble.style.transform = `translate3d(${cx.toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * this.cssH).toFixed(1)}px, 0)`;
      }
      bubble.dataset.on = on ? "1" : "0";
    }
    if (this.player) {
      const deg = (-this.yaw * 180) / Math.PI;
      this.player.setAttribute("transform", `translate(${this.eye.x.toFixed(2)} ${this.eye.z.toFixed(2)}) rotate(${deg.toFixed(1)})`);
      this.player.dataset.level = String(this.pos.level);
    }
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (w === this.cssW && h === this.cssH) return;
    this.cssW = w;
    this.cssH = h;
    // Auf Handys und Tablets ist die Seite herausgezoomt (Layoutbreite 1440): echte Pixeldichte =
    // DPR × Zoom – nie mehr Pixel rechnen, als der Bildschirm hat (auch unter 1 CSS-Pixel je Pixel)
    const zoom = window.visualViewport?.scale ?? 1;
    // gedeckelt je Gerät (Retina rechnet mit 1,5 statt 2: flüssig statt gestochen, Kanten glättet MSAA)
    let dpr = Math.min(this.steady.dpr, Math.max(0.5, (window.devicePixelRatio || 1) * Math.min(1, zoom)));
    // große Bildschirme: höchstens so viele Bildpunkte, wie die Stufe flüssig schafft (4K-Monitor am
    // Schullaptop rechnet sonst die drei- bis vierfache Fläche)
    const budget = PIXEL_BUDGET[quality().tier];
    if (w * h * dpr * dpr > budget) dpr = Math.max(MIN_DPR, Math.sqrt(budget / (w * h)));
    this.pipe.setSize(w, h, dpr);
    this.camera.aspect = w / h;
    // Hochformat: die Breite des Blicks bleibt wie im Querformat (62° waagrecht), statt den Raum
    // auf einen schmalen Streifen zu beschneiden – senkrecht wird es dafür weiter (wie die
    // Weitwinkelkamera eines Handys), begrenzt auf 104°, damit oben und unten nichts zerrt
    const base = w >= h ? 62 : Math.min(104, (2 * Math.atan(Math.tan((31 * Math.PI) / 180) * (h / w)) * 180) / Math.PI);
    if (Math.abs(base - this.baseFov) > 0.01) {
      const d = base - this.baseFov;
      this.baseFov = base;
      this.fov += d;
      this.fovT += d;
    }
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Auswahl und Markierung
  // -------------------------------------------------------------------------

  private markObj(obj: THREE.Object3D, on: boolean) {
    obj.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !o.userData.blob && o.layers.mask !== 1 << LAYER_SOFT) {
        if (on) o.layers.enable(LAYER_MARK);
        else o.layers.disable(LAYER_MARK);
      }
    });
    this.dirty = true;
  }

  private setHover(obj: THREE.Object3D | null) {
    if (obj === this.hovered) return;
    const inspected = this.inspecting ? this.room?.spots.get(this.inspecting)?.obj : null;
    const selPiece = this.citySel ? this.room?.city?.pieces.get(this.citySel)?.obj : null;
    if (this.hovered && this.hovered !== this.selected && this.hovered !== inspected && this.hovered !== selPiece) this.markObj(this.hovered, false);
    this.hovered = obj;
    if (obj) this.markObj(obj, true);
    this.canvas.style.cursor = obj ? "pointer" : "";
    this.dirty = true;
  }

  private lastHoverKey = "";
  private emitHover(info: PickInfo | null) {
    const key = info ? `${info.vocab}|${info.spot}|${info.id}|${info.tutor}|${info.piece}|${info.actor}` : "";
    if (key === this.lastHoverKey) return;
    this.lastHoverKey = key;
    this.ev.onHover?.(info);
  }

  private select(obj: THREE.Object3D | null) {
    if (obj === this.selected) return;
    if (this.selected && this.selected !== this.hovered) this.markObj(this.selected, false);
    this.selected = obj;
    if (obj) this.markObj(obj, true);
    this.ev.onSelect?.(obj ? ((obj.userData.item as ItemMeta).id ?? null) : null);
    this.dirty = true;
  }

  private emitLayout() {
    const r = this.room;
    if (!r) return;
    const layout: Record<string, Placement> = {};
    r.movables.forEach((m, id) => {
      const o = m.obj;
      const p = { x: +o.position.x.toFixed(3), z: +o.position.z.toFixed(3), rot: +o.rotation.y.toFixed(3), removed: !o.visible || undefined };
      if (p.x !== m.home.x || p.z !== m.home.z || p.rot !== +m.home.rot.toFixed(3) || p.removed) layout[id] = p;
    });
    const added: AddedItem[] = [];
    r.added.forEach((a) => {
      a.item = { ...a.item, x: +a.obj.position.x.toFixed(3), z: +a.obj.position.z.toFixed(3), rot: +a.obj.rotation.y.toFixed(3) };
      added.push(a.item);
    });
    this.ev.onLayout?.(layout, added);
    this.emitPlan();
  }

  private pick(cx: number, cy: number) {
    const r = this.room;
    if (!r) return null;
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(r.root, true);
    for (const h of hits) {
      if (h.object.userData.noPick) continue;
      let o: THREE.Object3D | null = h.object;
      let owner: THREE.Object3D | null = null;
      let hidden = false;
      while (o) {
        if (!o.visible) hidden = true;
        if (!owner && o.userData.item) owner = o;
        o = o.parent;
      }
      if (hidden) continue;
      const walk = (h.object.userData.walk ?? owner?.userData.walk) as number | undefined;
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
      return { owner, meta: (owner?.userData.item ?? null) as ItemMeta | null, point: h.point, walk: typeof walk === "number" && n.y > 0.7 ? walk : null };
    }
    return null;
  }

  private hoverPick() {
    if (!this.pointer.inside || this.down || this.filmOn) {
      this.cursor.visible = false;
      return;
    }
    const hit = this.pick(this.pointer.x, this.pointer.y);
    const meta = hit?.meta;
    let target: THREE.Object3D | null = null;
    if (hit && hit.walk === null && meta) {
      const shellPart = meta.vocab === "wall" || meta.vocab === "ceiling" || meta.vocab === "floor";
      if (this.mode === "customize") target = meta.movable ? hit.owner : null;
      else if (!shellPart && (meta.vocab || meta.spot || meta.tutor || meta.cityPiece)) target = hit.owner;
    }
    this.setHover(target);
    const tm = target?.userData.item as ItemMeta | undefined;
    if (tm) this.emitHover({ vocab: tm.vocab ?? null, spot: tm.spot ?? null, movable: !!tm.movable, id: tm.id ?? null, tutor: !!tm.tutor, piece: tm.cityPiece ?? null, actor: typeof tm.actor === "number" ? tm.actor : null });
    else if (hit && meta && this.mode === "explore" && hit.walk === null && meta.vocab) this.emitHover({ vocab: meta.vocab, spot: null, movable: false, id: null });
    else this.emitHover(null);
    const showCursor = !!hit && hit.walk !== null && !target;
    if (showCursor && hit) {
      this.cursor.position.set(hit.point.x, hit.point.y + 0.012, hit.point.z);
      this.dirty = true;
    }
    if (this.cursor.visible !== showCursor) this.dirty = true;
    this.cursor.visible = showCursor;
    if (this.hoverLabel) this.hoverLabel.style.transform = `translate3d(${this.pointer.x}px, ${this.pointer.y}px, 0)`;
  }

  // -------------------------------------------------------------------------
  // Eingaben
  // -------------------------------------------------------------------------

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.cursor.visible = false;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.down = { x: e.clientX, y: e.clientY, t: performance.now(), mode: "pinch", moved: 99, d0: Math.hypot(a.x - b.x, a.y - b.y), fov0: this.fovT };
      return;
    }
    // Sucher: Ziehen schwenkt und neigt die Filmkamera
    if (this.filmOn) {
      this.down = { x: e.clientX, y: e.clientY, t: performance.now(), mode: "film", moved: 0 };
      return;
    }
    let mode: "look" | "item" | "piece" | "actor" | "spin" = "look";
    let grab: THREE.Vector3 | undefined;
    let actor: number | undefined;
    // Filmset: Darsteller anfassen und auf einen anderen Platz ziehen
    if (this.mode === "explore" && this.room?.film) {
      const hit = this.pick(e.clientX, e.clientY);
      const ai = hit?.meta?.actor;
      if (typeof ai === "number" && hit?.owner) {
        mode = "actor";
        actor = ai;
        grab = this.floorPoint(e.clientX, e.clientY, hit.owner);
        if (grab) grab.sub(hit.owner.position);
      }
    }
    // Berufskompass offen: Lenguini anfassen und drehen
    if (this.mode === "explore" && this.spinOn && this.room?.kompass.needle) {
      const hit = this.pick(e.clientX, e.clientY);
      if (hit?.meta?.tutor) mode = "spin";
    }
    if (this.mode === "explore" && this.room?.city) {
      const hit = this.pick(e.clientX, e.clientY);
      const pid = hit?.meta?.cityPiece;
      const p = pid ? this.room.city.list.find((x) => x.id === pid) : null;
      if (p) {
        mode = "piece";
        this.pieceDrag = { id: p.id, c: p.c, r: p.r, moved: false };
      }
    }
    if (this.mode === "customize" && this.selected) {
      const hit = this.pick(e.clientX, e.clientY);
      if (hit?.owner === this.selected) {
        mode = "item";
        grab = this.floorPoint(e.clientX, e.clientY, this.selected);
        if (grab) grab.sub(this.selected.position);
      }
    }
    this.down = { x: e.clientX, y: e.clientY, t: performance.now(), mode, moved: 0, grab, actor };
  };

  private floorPoint(cx: number, cy: number, obj: THREE.Object3D) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -obj.position.y);
    const out = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(plane, out) ? out : undefined;
  }

  private onMove = (e: PointerEvent) => {
    this.pointer.x = e.clientX;
    this.pointer.y = e.clientY;
    this.pointer.inside = true;
    const prev = this.pointers.get(e.pointerId);
    if (prev) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = this.down;
    if (!d) {
      this.needPick = true;
      if (this.hoverLabel) this.hoverLabel.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      return;
    }
    if (d.mode === "pinch") {
      const [a, b] = [...this.pointers.values()];
      if (this.filmOn) {
        // Sucher: Finger zusammen = Kamerawagen fährt zurück, auseinander = heran
        if (a && b && d.d0) {
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          this.room?.film?.nudge({ dolly: (d.d0 - dist) * 0.0025 });
          d.d0 = dist;
          this.filmChanged();
        }
        return;
      }
      if (a && b && d.d0 && d.fov0) this.fovT = Math.min(Math.min(116, this.baseFov + 13), Math.max(28, (d.fov0 * d.d0) / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y))));
      return;
    }
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    d.moved += Math.abs(dx) + Math.abs(dy);
    if (d.mode === "film") {
      const film = this.room?.film;
      if (film && d.moved > 2) {
        // das Bild folgt dem Finger: ein Bildschirmpunkt = ein Bildpunkt im Sucher
        const k = THREE.MathUtils.degToRad(this.camera.fov) / Math.max(1, this.cssH);
        film.nudge({ pan: dx * k, tilt: dy * k });
        this.filmChanged();
        this.ev.onActivity?.();
      }
      return;
    }
    if (d.mode === "actor" && d.actor !== undefined) {
      const film = this.room?.film;
      const root = film?.actorRoot(d.actor);
      if (film && root && d.moved > 4) {
        const p = this.floorPoint(e.clientX, e.clientY, root);
        if (p && d.grab) {
          film.moveActor(d.actor, p.x - d.grab.x, p.z - d.grab.z);
          this.dirty = true;
        }
        this.ev.onActivity?.();
      }
      return;
    }
    if (d.mode === "spin") {
      if (d.moved > 3) {
        this.spinT += dx * 0.012;
        this.ev.onActivity?.();
      }
      return;
    }
    if (d.mode === "piece" && this.pieceDrag) {
      const city = this.room?.city;
      const pd = this.pieceDrag;
      const v = city?.pieces.get(pd.id);
      if (!city || !v || d.moved < 5) return;
      if (!pd.moved) {
        pd.moved = true;
        if (this.citySel !== pd.id) this.selectPiece(pd.id);
      }
      const cell = this.cityCellAt(e.clientX, e.clientY);
      if (cell && cellFree(city.list, cell[0], cell[1], pd.id)) {
        pd.c = cell[0];
        pd.r = cell[1];
      }
      v.obj.position.copy(this.cellPos(pd.c, pd.r)).setY(0.03);
      this.dirty = true;
      this.ev.onActivity?.();
      return;
    }
    if (d.mode === "item" && this.selected) {
      const p = this.floorPoint(e.clientX, e.clientY, this.selected);
      const r = this.room;
      if (p && r && d.grab) {
        const lim = { w: r.def.size.w / 2 - 0.3, d: r.def.size.d / 2 - 0.3 };
        this.selected.position.x = Math.max(-lim.w, Math.min(lim.w, p.x - d.grab.x));
        this.selected.position.z = Math.max(-lim.d, Math.min(lim.d, p.z - d.grab.z));
        this.selected.updateMatrixWorld(true);
        this.shadowsDirty();
        this.dirty = true;
      }
      return;
    }
    if (d.moved > 4) {
      const k = 0.0042 * (this.fov / this.baseFov);
      this.yawT += dx * k;
      this.pitchT = Math.max(-1.25, Math.min(1.25, this.pitchT + dy * k));
      this.ev.onActivity?.();
    }
  };

  private onUp = (e: PointerEvent) => {
    const d = this.down;
    this.pointers.delete(e.pointerId);
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    if (!d) return;
    if (d.mode === "pinch") {
      if (this.pointers.size === 0) this.down = null;
      return;
    }
    this.down = null;
    if (d.mode === "film") {
      this.filmChanged();
      return;
    }
    if (d.mode === "spin") {
      // kurzer Klick: Lenguini nickt (das Gespräch bleibt beim Kompass)
      if (d.moved <= 6 && e.type === "pointerup") this.tutorGesture("nod");
      this.needPick = true;
      return;
    }
    if (d.mode === "actor" && d.actor !== undefined) {
      if (d.moved > 4) {
        this.room?.film?.commit();
        this.shadowsDirty();
      } else if (e.type === "pointerup") this.ev.onActor?.(d.actor);
      this.needPick = true;
      return;
    }
    if (d.mode === "piece" && this.pieceDrag) {
      const pd = this.pieceDrag;
      this.pieceDrag = null;
      const city = this.room?.city;
      if (city) {
        if (pd.moved) {
          city.list = city.list.map((p) => (p.id === pd.id ? { ...p, c: pd.c, r: pd.r } : p));
          this.setCity(city.list, city.scenario);
          this.shadowsDirty();
          this.emitCity();
          this.needPick = true;
          return;
        }
        // kurzer Klick: auswählen (und das Modell ansehen, falls noch nicht)
        this.selectPiece(this.citySel === pd.id ? null : pd.id);
        const model = [...(this.room?.spots.entries() ?? [])].find(([, sp]) => sp.obj.userData.item?.vocab === "cityModel");
        if (model && this.inspecting !== model[0]) this.inspect(model[0]);
        this.needPick = true;
        return;
      }
    }
    if (d.mode === "item" && this.selected) {
      this.updateBlocker(this.selected);
      this.emitLayout();
      if (d.moved > 4) return;
    }
    if (d.moved <= 6 && performance.now() - d.t < 700 && e.type === "pointerup") this.click(e.clientX, e.clientY);
    this.needPick = true;
  };

  private click(x: number, y: number) {
    const hit = this.pick(x, y);
    this.ev.onActivity?.();
    if (!hit) return;
    const meta = hit.meta;
    if (this.mode === "customize") {
      if (meta?.movable && hit.owner) {
        this.select(hit.owner);
        return;
      }
      this.select(null);
      if (hit.walk !== null) this.walkTo(hit.point);
      return;
    }
    if (meta?.tutor) {
      this.talkToTutor();
      return;
    }
    if (meta?.spot) {
      this.inspect(meta.spot);
      return;
    }
    if (hit.walk !== null) {
      this.walkTo(hit.point);
      return;
    }
    if (meta?.vocab) this.ev.onWord?.({ vocab: meta.vocab, spot: null, movable: !!meta.movable, id: meta.id ?? null }, x, y);
  }

  private onLeave = () => {
    this.pointer.inside = false;
    this.cursor.visible = false;
    if (!this.down) this.setHover(null);
    this.emitHover(null);
    this.dirty = true;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (this.filmOn) {
      this.room?.film?.nudge({ dolly: e.deltaY * 0.0007 });
      this.filmChanged();
      return;
    }
    this.fovT = Math.min(Math.min(116, this.baseFov + 13), Math.max(28, this.fovT + e.deltaY * 0.03));
    this.ev.onActivity?.();
  };

  private onContext = (e: Event) => e.preventDefault();

  private onKey = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (this.suspended || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement | null)?.isContentEditable) return;
    const move = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"];
    if (move.includes(e.code) || (this.filmOn && (e.code === "KeyQ" || e.code === "KeyE"))) {
      if (e.code.startsWith("Arrow")) e.preventDefault();
      this.keys.add(e.code);
      this.ev.onActivity?.();
      if (this.filmOn) return;
    }
    if (this.citySel && (e.code === "KeyQ" || e.code === "KeyE")) this.cityRotate(this.citySel);
    if (this.mode === "customize" && this.selected) {
      if (e.code === "KeyQ") this.rotateSelected(-15);
      if (e.code === "KeyE") this.rotateSelected(15);
      if (e.code === "Delete" || e.code === "Backspace") this.removeSelected();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
  };
}

/** Leeres Whiteboard: weiß mit feinen Wischspuren alter Marker. */
function blankBoardTexture(aspect: number) {
  const H = 512;
  const W = Math.round(H * aspect);
  return canvasTex(
    W,
    H,
    (g, w, h) => {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, w, h);
      boardGhost(g, w, h);
    },
    { wrap: false },
  );
}

function boardGhost(g: CanvasRenderingContext2D, w: number, h: number) {
  // ganz schwache Reste weggewischter Striche und ein leichter Glanz
  const r = (() => {
    let s = 7;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
  })();
  g.save();
  g.lineCap = "round";
  for (let i = 0; i < 14; i++) {
    g.strokeStyle = `rgba(${r() < 0.5 ? "60,80,120" : "120,90,70"},${0.025 + r() * 0.03})`;
    g.lineWidth = h * (0.004 + r() * 0.01);
    g.beginPath();
    const x = r() * w;
    const y = r() * h;
    g.moveTo(x, y);
    g.bezierCurveTo(x + r() * w * 0.2, y - r() * h * 0.1, x + r() * w * 0.3, y + r() * h * 0.1, x + r() * w * 0.35, y + (r() - 0.5) * h * 0.1);
    g.stroke();
  }
  const gl = g.createLinearGradient(0, 0, w, h);
  gl.addColorStop(0, "rgba(255,255,255,0)");
  gl.addColorStop(0.45, "rgba(255,255,255,0)");
  gl.addColorStop(0.5, "rgba(235,240,245,0.35)");
  gl.addColorStop(0.58, "rgba(255,255,255,0)");
  g.fillStyle = gl;
  g.fillRect(0, 0, w, h);
  g.restore();
}

export { ART_STYLES };
