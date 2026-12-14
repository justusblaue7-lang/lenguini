import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Dinge der Werkbank (Ideenwerkstatt): Gegenstände aus dem Alltag – Küche, Wohnen, Schule, Spielzeug,
 * Natur – dazu Material zum Zuschneiden, Formen aus dem 3D-Drucker, ein wenig Licht und Bewegung und
 * die Teile des zerlegten Wasserkochers. Aus ihnen entstehen neue Produkte. Jedes Ding hat echte Maße,
 * Gewicht, Preis, Flächen zum Anbauen und eine Form für die Physik; fast alles lässt sich in der Größe
 * ändern, färben und mit Mustern versehen. Namen in den vier Lenguini-Sprachen (Deutsch mit Artikel).
 * Maße in Metern, Ursprung in der Mitte des Teils.
 */
export type Lang = "de" | "en" | "es" | "fr";
export type Cat = "kueche" | "wohnen" | "schule" | "spiel" | "natur" | "material" | "formen" | "licht" | "kocher";
export type V3 = [number, number, number];

export type Shape =
  | { kind: "box"; size: V3 }
  | { kind: "cyl"; r: number; h: number }
  | { kind: "ball"; r: number }
  /** konvexe Hülle (Kegel, Topf, Stein …): Punkte flach, halbe Ausdehnung, Volumen */
  | { kind: "hull"; pts: number[]; half: V3; vol: number };

/** Fläche zum Anbauen: Punkt und nach außen zeigende Normale (lokal) */
export interface Face {
  p: V3;
  n: V3;
}

export type ElecKind = "battery" | "solar" | "lamp" | "led" | "motor" | "switch" | "heater";
export type Finish = "wood" | "pla" | "glaze" | "fabric" | "plastic" | "wax";
export type Pattern = "streifen" | "punkte" | "karo";

export interface PartDef {
  id: string;
  cat: Cat;
  name: Record<Lang, string>;
  /** Form für Physik, Überlappung und Bodenkontakt (Zylinder: Achse entlang y) */
  shape: Shape;
  /** kg */
  mass: number;
  /** € (Material); 0 = gibt es zu Hause */
  price: number;
  faces: Face[];
  /** dreht sich um die Normale der Fläche, an der es sitzt (Rad, Zahnrad) */
  spin?: boolean;
  /** Stromkreis: Art, Nennspannung (Quelle) bzw. nötige Spannung (Verbraucher) */
  elec?: { kind: ElecKind; volt: number; max?: number };
  /** Anschlüsse (lokal) – zwei je Strom-Teil: 0 = Plus/Anode, 1 = Minus/Kathode */
  terminals?: [V3, V3];
  /** verdrängtes Volumen beim Schwimmen (hohl: Flasche, Dose), sonst aus der Form */
  displace?: number;
  /** Reibung (Gummi höher) */
  friction?: number;
  /** Zuschnitt: Maße änderbar (nur Quader), Grenzen in m */
  resize?: { min: V3; max: V3 };
  /** lässt sich lackieren, bemalen, färben */
  paint?: Finish;
  /** trägt eine Beschriftung */
  text?: boolean;
  /** offen oder hohl (Tasse, Dose, Topf, Lampenschirm): andere Dinge dürfen hinein */
  hollow?: boolean;
  /** Motor: Leerlauf-Drehzahl je Volt (rad/s), Drehmoment-Faktor, Eignung für Propeller, Nennspannung */
  motor?: { radPerVolt: number; torque: number; prop: number; vnom: number };
  /** Propeller: größter Schub (N) */
  thrust?: number;
  /** Tragfläche (Anstellwinkel-Versatz in rad) */
  wing?: number;
  flap?: boolean;
  steer?: number;
  spring?: { travel: number; k: number; c: number };
  role?: "receiver" | "flightctl";
  /** Heliumfüllung (m³) */
  gas?: number;
  /** Lichtfarbe, wenn es leuchtet */
  glow?: string;
  /** vergrößert oder verkleinert: Faktor und das Ding in Originalgröße */
  scale?: number;
  base?: PartDef;
}

/** Volumen der Form in m³ */
export function shapeVolume(s: Shape) {
  if (s.kind === "box") return s.size[0] * s.size[1] * s.size[2];
  if (s.kind === "cyl") return Math.PI * s.r * s.r * s.h;
  if (s.kind === "hull") return s.vol;
  return (4 / 3) * Math.PI * s.r ** 3;
}

/** halbe Ausdehnung (Hülle) der Form */
export function shapeHalf(s: Shape): V3 {
  if (s.kind === "box") return [s.size[0] / 2, s.size[1] / 2, s.size[2] / 2];
  if (s.kind === "cyl") return [s.r, s.h / 2, s.r];
  if (s.kind === "hull") return s.half;
  return [s.r, s.r, s.r];
}

const boxFaces = (x: number, y: number, z: number): Face[] => [
  { p: [0, -y / 2, 0], n: [0, -1, 0] },
  { p: [-x / 2, 0, 0], n: [-1, 0, 0] },
  { p: [0, 0, -z / 2], n: [0, 0, -1] },
  { p: [0, y / 2, 0], n: [0, 1, 0] },
];
const cylFaces = (r: number, h: number): Face[] => [
  { p: [0, -h / 2, 0], n: [0, -1, 0] },
  { p: [0, h / 2, 0], n: [0, 1, 0] },
  { p: [r, 0, 0], n: [1, 0, 0] },
];
const upDown = (h: number): Face[] => [
  { p: [0, -h / 2, 0], n: [0, -1, 0] },
  { p: [0, h / 2, 0], n: [0, 1, 0] },
];
const ballFaces = (r: number): Face[] => [
  { p: [0, -r, 0], n: [0, -1, 0] },
  { p: [0, r, 0], n: [0, 1, 0] },
];

/** Ring aus Punkten (Achse y) */
function ring(r: number, y: number, n = 16): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return out;
}
function hull(pts: V3[], vol: number): Shape {
  const half: V3 = [0, 0, 0];
  for (const p of pts) for (let k = 0; k < 3; k++) half[k] = Math.max(half[k], Math.abs(p[k]));
  return { kind: "hull", pts: pts.flat(), half, vol };
}
/** Umriss eines Drehkörpers (Radius, Höhe) als Hülle */
const lathe = (prof: [number, number][]) => prof.flatMap(([r, y]) => (r < 1e-4 ? [[0, y, 0] as V3] : ring(r, y)));

const N = (de: string, en: string, es: string, fr: string): Record<Lang, string> => ({ de, en, es, fr });

/** Platten und Leisten zum Zuschneiden: Grenzen (L × D × B) */
const sheet = (minT: number, maxT: number): { min: V3; max: V3 } => ({ min: [0.03, minT, 0.03], max: [1.2, maxT, 0.8] });

// Umrisse der Drehkörper (Radius, Höhe): außen von unten nach oben
const VASE: [number, number][] = [
  [0.04, -0.1],
  [0.058, -0.05],
  [0.06, -0.02],
  [0.046, 0.04],
  [0.028, 0.08],
  [0.034, 0.1],
];
const BOWL: [number, number][] = [
  [0.042, -0.025],
  [0.066, -0.006],
  [0.08, 0.025],
];
const POT: [number, number][] = [
  [0.046, -0.055],
  [0.06, 0.033],
  [0.067, 0.036],
  [0.067, 0.055],
];
const SIEVE: [number, number][] = [
  [0.03, -0.044],
  [0.06, -0.034],
  [0.083, -0.015],
  [0.096, 0.01],
  [0.1, 0.045],
];
const PINECONE: [number, number][] = [
  [0.012, -0.045],
  [0.025, -0.03],
  [0.029, -0.005],
  [0.025, 0.02],
  [0.015, 0.038],
  [0.004, 0.046],
];
const PAWN: [number, number][] = [
  [0.012, -0.02],
  [0.012, -0.015],
  [0.006, 0.006],
  [0.0075, 0.012],
  [0.006, 0.019],
  [0.0, 0.02],
];

// Kieselstein: verbeulte Kugel, flach gedrückt (dieselbe Formel für Aussehen und Physik)
const stoneBump = (x: number, y: number, z: number) => 1 + 0.08 * Math.sin(3.1 * x + 1.7 * y) + 0.06 * Math.sin(5.3 * z - 2.1 * x) + 0.04 * Math.sin(7.7 * y + 3.3 * z);
const STONE_R: V3 = [0.05, 0.026, 0.04];
const STONE_PTS: V3[] = (() => {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute("normal").deleteAttribute("uv"));
  const p = g.attributes.position;
  const out: V3[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const n = stoneBump(x, y, z);
    out.push([x * STONE_R[0] * n, y * STONE_R[1] * n, z * STONE_R[2] * n]);
  }
  g.dispose();
  return out;
})();
const STONE_H = Math.max(...STONE_PTS.map((p) => Math.abs(p[1])));

export const PARTS: PartDef[] = [
  // ---------------------------------------------------------------- Küche
  { id: "tasse", cat: "kueche", name: N("die Tasse", "mug", "la taza", "la tasse"), shape: { kind: "cyl", r: 0.042, h: 0.095 }, mass: 0.32, price: 4, faces: cylFaces(0.042, 0.095), displace: 0.00052, hollow: true, paint: "glaze" },
  { id: "glas", cat: "kueche", name: N("das Trinkglas", "drinking glass", "el vaso", "le verre"), shape: { kind: "cyl", r: 0.036, h: 0.11 }, mass: 0.2, price: 2, faces: cylFaces(0.036, 0.11), displace: 0.00045, hollow: true },
  { id: "einmachglas", cat: "kueche", name: N("das Einmachglas", "glass jar", "el tarro de cristal", "le bocal"), shape: { kind: "cyl", r: 0.045, h: 0.13 }, mass: 0.3, price: 1.5, faces: cylFaces(0.045, 0.13), displace: 0.00083, hollow: true },
  { id: "teller", cat: "kueche", name: N("der Teller", "plate", "el plato", "l’assiette"), shape: { kind: "cyl", r: 0.12, h: 0.022 }, mass: 0.5, price: 4, faces: upDown(0.022), paint: "glaze" },
  { id: "schale", cat: "kueche", name: N("die Schale", "bowl", "el cuenco", "le bol"), shape: hull(lathe(BOWL), 0.0006), mass: 0.3, price: 5, faces: upDown(0.05), displace: 0.0006, hollow: true, paint: "glaze" },
  { id: "topf", cat: "kueche", name: N("der Kochtopf", "cooking pot", "la olla", "la casserole"), shape: { kind: "cyl", r: 0.1, h: 0.12 }, mass: 0.9, price: 15, faces: cylFaces(0.1, 0.12), displace: 0.0037, hollow: true, paint: "glaze" },
  { id: "sieb", cat: "kueche", name: N("das Sieb", "colander", "el colador", "la passoire"), shape: hull(lathe(SIEVE), 0.0011), mass: 0.25, price: 5, faces: upDown(0.089), hollow: true, paint: "glaze" },
  { id: "holzloeffel", cat: "kueche", name: N("der Kochlöffel", "wooden spoon", "la cuchara de madera", "la cuillère en bois"), shape: { kind: "box", size: [0.3, 0.014, 0.05] }, mass: 0.03, price: 1.5, faces: boxFaces(0.3, 0.014, 0.05), paint: "wood" },
  { id: "schneidebrett", cat: "kueche", name: N("das Schneidebrett", "chopping board", "la tabla de cortar", "la planche à découper"), shape: { kind: "box", size: [0.32, 0.018, 0.2] }, mass: 0.6, price: 6, faces: boxFaces(0.32, 0.018, 0.2), paint: "wood" },
  { id: "flasche", cat: "kueche", name: N("die Plastikflasche", "plastic bottle", "la botella de plástico", "la bouteille en plastique"), shape: { kind: "cyl", r: 0.045, h: 0.3 }, mass: 0.04, price: 0, faces: cylFaces(0.045, 0.3), displace: 0.0016 },
  { id: "dose", cat: "kueche", name: N("die Blechdose", "tin can", "la lata", "la boîte de conserve"), shape: { kind: "cyl", r: 0.037, h: 0.11 }, mass: 0.05, price: 0, faces: cylFaces(0.037, 0.11), displace: 0.00047, hollow: true, paint: "plastic" },
  { id: "korken", cat: "kueche", name: N("der Korken", "cork", "el corcho", "le bouchon"), shape: { kind: "cyl", r: 0.012, h: 0.04 }, mass: 0.004, price: 0, faces: cylFaces(0.012, 0.04) },

  // ---------------------------------------------------------------- Wohnen
  { id: "vase", cat: "wohnen", name: N("die Vase", "vase", "el jarrón", "le vase"), shape: hull(lathe(VASE), 0.0014), mass: 0.45, price: 12, faces: upDown(0.2), displace: 0.0014, paint: "glaze" },
  { id: "blumentopf", cat: "wohnen", name: N("der Blumentopf", "flower pot", "la maceta", "le pot de fleurs"), shape: hull(lathe(POT), 0.0011), mass: 0.45, price: 2, faces: upDown(0.11), displace: 0.0011, hollow: true, paint: "glaze" },
  { id: "pflanze", cat: "wohnen", name: N("die Pflanze", "plant", "la planta", "la plante"), shape: { kind: "cyl", r: 0.05, h: 0.14 }, mass: 0.15, price: 3, faces: [{ p: [0, -0.07, 0], n: [0, -1, 0] }] },
  { id: "kerze", cat: "wohnen", name: N("die Kerze", "candle", "la vela", "la bougie"), shape: { kind: "cyl", r: 0.025, h: 0.12 }, mass: 0.12, price: 1.5, faces: cylFaces(0.025, 0.12), paint: "wax" },
  { id: "lampenschirm", cat: "wohnen", name: N("der Lampenschirm", "lampshade", "la pantalla", "l’abat-jour"), shape: hull([...ring(0.09, -0.06), ...ring(0.055, 0.06)], 0.002), mass: 0.06, price: 9, faces: upDown(0.12), displace: 0.0001, hollow: true, paint: "fabric" },
  {
    id: "bilderrahmen",
    cat: "wohnen",
    name: N("der Bilderrahmen", "picture frame", "el marco de fotos", "le cadre photo"),
    shape: { kind: "box", size: [0.2, 0.25, 0.02] },
    mass: 0.3,
    price: 5,
    faces: [
      { p: [0, 0, -0.01], n: [0, 0, -1] },
      { p: [0, -0.125, 0], n: [0, -1, 0] },
      { p: [0, 0.125, 0], n: [0, 1, 0] },
    ],
    paint: "wood",
  },
  { id: "spiegel", cat: "wohnen", name: N("der Spiegel", "mirror", "el espejo", "le miroir"), shape: { kind: "cyl", r: 0.1, h: 0.012 }, mass: 0.5, price: 6, faces: upDown(0.012), paint: "wood" },
  { id: "wanduhr", cat: "wohnen", name: N("die Uhr", "clock", "el reloj", "l’horloge"), shape: { kind: "cyl", r: 0.11, h: 0.03 }, mass: 0.45, price: 10, faces: upDown(0.03), paint: "plastic" },
  { id: "korb", cat: "wohnen", name: N("der Korb", "basket", "la cesta", "le panier"), shape: { kind: "cyl", r: 0.12, h: 0.12 }, mass: 0.3, price: 6, faces: cylFaces(0.12, 0.12), displace: 0.0003, hollow: true, paint: "wood" },
  { id: "kissen", cat: "wohnen", name: N("das Kissen", "cushion", "el cojín", "le coussin"), shape: { kind: "box", size: [0.35, 0.1, 0.35] }, mass: 0.3, price: 8, faces: boxFaces(0.35, 0.1, 0.35), paint: "fabric" },
  { id: "kleiderbuegel", cat: "wohnen", name: N("der Kleiderbügel", "coat hanger", "la percha", "le cintre"), shape: { kind: "box", size: [0.42, 0.012, 0.17] }, mass: 0.08, price: 1, faces: boxFaces(0.42, 0.012, 0.17), paint: "wood" },
  {
    id: "haken",
    cat: "wohnen",
    name: N("der Haken", "hook", "el gancho", "le crochet"),
    shape: { kind: "box", size: [0.02, 0.05, 0.035] },
    mass: 0.02,
    price: 1,
    faces: [
      { p: [0, 0, -0.0175], n: [0, 0, -1] },
      { p: [0, -0.025, 0], n: [0, -1, 0] },
    ],
    paint: "plastic",
  },
  { id: "knauf", cat: "wohnen", name: N("der Knauf", "knob", "el pomo", "le bouton"), shape: { kind: "cyl", r: 0.015, h: 0.026 }, mass: 0.008, price: 0.8, faces: upDown(0.026), paint: "wood" },

  // ---------------------------------------------------------------- Schule & Basteln
  { id: "bleistift", cat: "schule", name: N("der Stift", "pencil", "el lápiz", "le crayon"), shape: { kind: "cyl", r: 0.0045, h: 0.175 }, mass: 0.006, price: 0.5, faces: cylFaces(0.0045, 0.175), paint: "plastic" },
  { id: "lineal", cat: "schule", name: N("das Lineal", "ruler", "la regla", "la règle"), shape: { kind: "box", size: [0.32, 0.003, 0.035] }, mass: 0.025, price: 1, faces: boxFaces(0.32, 0.003, 0.035) },
  { id: "buch", cat: "schule", name: N("das Buch", "book", "el libro", "le livre"), shape: { kind: "box", size: [0.15, 0.03, 0.21] }, mass: 0.35, price: 8, faces: boxFaces(0.15, 0.03, 0.21), paint: "fabric", text: true },
  { id: "papprolle", cat: "schule", name: N("die Papprolle", "cardboard tube", "el tubo de cartón", "le rouleau en carton"), shape: { kind: "cyl", r: 0.022, h: 0.1 }, mass: 0.008, price: 0, faces: cylFaces(0.022, 0.1), hollow: true, paint: "plastic" },
  { id: "schuhkarton", cat: "schule", name: N("der Schuhkarton", "shoebox", "la caja de zapatos", "la boîte à chaussures"), shape: { kind: "box", size: [0.32, 0.12, 0.2] }, mass: 0.25, price: 0, faces: boxFaces(0.32, 0.12, 0.2), displace: 0.0077, paint: "plastic" },
  { id: "eierkarton", cat: "schule", name: N("der Eierkarton", "egg box", "la huevera de cartón", "la boîte à œufs"), shape: { kind: "box", size: [0.16, 0.05, 0.11] }, mass: 0.02, price: 0, faces: boxFaces(0.16, 0.05, 0.11), hollow: true, paint: "plastic" },
  { id: "waescheklammer", cat: "schule", name: N("die Wäscheklammer", "clothes peg", "la pinza de la ropa", "la pince à linge"), shape: { kind: "box", size: [0.072, 0.011, 0.01] }, mass: 0.004, price: 0.1, faces: boxFaces(0.072, 0.011, 0.01), paint: "wood" },
  { id: "radiergummi", cat: "schule", name: N("der Radiergummi", "eraser", "la goma de borrar", "la gomme"), shape: { kind: "box", size: [0.05, 0.012, 0.022] }, mass: 0.02, price: 0.5, faces: boxFaces(0.05, 0.012, 0.022), paint: "plastic" },
  { id: "schild", cat: "schule", name: N("das Schild", "sign", "el letrero", "la plaque"), shape: { kind: "box", size: [0.12, 0.003, 0.04] }, mass: 0.012, price: 1.5, faces: boxFaces(0.12, 0.003, 0.04), resize: { min: [0.04, 0.002, 0.02], max: [0.6, 0.01, 0.3] }, text: true, paint: "plastic" },
  { id: "magnet", cat: "schule", name: N("der Magnet", "magnet", "el imán", "l’aimant"), shape: { kind: "cyl", r: 0.012, h: 0.006 }, mass: 0.01, price: 1, faces: upDown(0.006) },

  // ---------------------------------------------------------------- Spielen
  { id: "ball", cat: "spiel", name: N("der Ball", "ball", "la pelota", "le ballon"), shape: { kind: "ball", r: 0.1 }, mass: 0.3, price: 5, faces: ballFaces(0.1), paint: "plastic", friction: 1.1 },
  { id: "tennisball", cat: "spiel", name: N("der Tennisball", "tennis ball", "la pelota de tenis", "la balle de tennis"), shape: { kind: "ball", r: 0.033 }, mass: 0.057, price: 1, faces: ballFaces(0.033), friction: 1.1 },
  { id: "murmel", cat: "spiel", name: N("die Murmel", "marble", "la canica", "la bille"), shape: { kind: "ball", r: 0.008 }, mass: 0.005, price: 0.2, faces: ballFaces(0.008), paint: "glaze" },
  { id: "spielwuerfel", cat: "spiel", name: N("der Spielwürfel", "dice", "el dado", "le dé"), shape: { kind: "box", size: [0.018, 0.018, 0.018] }, mass: 0.005, price: 0.3, faces: boxFaces(0.018, 0.018, 0.018) },
  { id: "spielfigur", cat: "spiel", name: N("die Spielfigur", "game piece", "la ficha", "le pion"), shape: hull(lathe(PAWN), 0.000004), mass: 0.006, price: 0.3, faces: upDown(0.04), paint: "plastic" },
  { id: "kugel", cat: "spiel", name: N("die Holzkugel", "wooden ball", "la bola de madera", "la boule en bois"), shape: { kind: "ball", r: 0.025 }, mass: 0.04, price: 0.6, faces: ballFaces(0.025), paint: "wood" },
  { id: "ballon", cat: "spiel", name: N("der Luftballon (Helium)", "balloon (helium)", "el globo (helio)", "le ballon (hélium)"), shape: { kind: "ball", r: 0.15 }, mass: 0.0074, price: 2.5, faces: [{ p: [0, -0.15, 0], n: [0, -1, 0] }], gas: 0.0141, paint: "plastic" },

  // ---------------------------------------------------------------- Natur
  { id: "ast", cat: "natur", name: N("der Ast", "branch", "la rama", "la branche"), shape: { kind: "cyl", r: 0.014, h: 0.35 }, mass: 0.1, price: 0, faces: cylFaces(0.014, 0.35), paint: "wood" },
  { id: "stein", cat: "natur", name: N("der Stein", "stone", "la piedra", "la pierre"), shape: hull(STONE_PTS, 0.00019), mass: 0.5, price: 0, faces: upDown(2 * STONE_H), paint: "glaze" },
  { id: "tannenzapfen", cat: "natur", name: N("der Tannenzapfen", "pine cone", "la piña", "la pomme de pin"), shape: hull(lathe(PINECONE), 0.00007), mass: 0.03, price: 0, faces: upDown(0.091) },
  { id: "muschel", cat: "natur", name: N("die Muschel", "shell", "la concha", "le coquillage"), shape: { kind: "box", size: [0.092, 0.014, 0.05] }, mass: 0.02, price: 0, faces: boxFaces(0.092, 0.014, 0.05) },
  { id: "holzscheibe", cat: "natur", name: N("die Baumscheibe", "tree slice", "la rodaja de tronco", "la rondelle de bois"), shape: { kind: "cyl", r: 0.08, h: 0.025 }, mass: 0.3, price: 2, faces: cylFaces(0.08, 0.025) },
  { id: "blatt", cat: "natur", name: N("das Blatt", "leaf", "la hoja", "la feuille"), shape: { kind: "box", size: [0.1, 0.002, 0.034] }, mass: 0.001, price: 0, faces: boxFaces(0.1, 0.002, 0.034), paint: "fabric" },

  // ---------------------------------------------------------------- Material zum Zuschneiden
  { id: "brett", cat: "material", name: N("das Holzbrett", "wooden board", "la tabla de madera", "la planche en bois"), shape: { kind: "box", size: [0.4, 0.018, 0.2] }, mass: 0.62, price: 3.5, faces: boxFaces(0.4, 0.018, 0.2), resize: sheet(0.006, 0.04), paint: "wood" },
  { id: "sperrholz", cat: "material", name: N("das Sperrholz", "plywood", "el contrachapado", "le contreplaqué"), shape: { kind: "box", size: [0.3, 0.004, 0.3] }, mass: 0.22, price: 2.5, faces: boxFaces(0.3, 0.004, 0.3), resize: sheet(0.003, 0.012), paint: "wood" },
  { id: "karton", cat: "material", name: N("die Wellpappe", "corrugated card", "el cartón ondulado", "le carton ondulé"), shape: { kind: "box", size: [0.3, 0.005, 0.3] }, mass: 0.05, price: 0.5, faces: boxFaces(0.3, 0.005, 0.3), resize: sheet(0.003, 0.008), paint: "plastic" },
  { id: "filz", cat: "material", name: N("der Filz", "felt", "el fieltro", "le feutre"), shape: { kind: "box", size: [0.3, 0.004, 0.2] }, mass: 0.02, price: 1.5, faces: boxFaces(0.3, 0.004, 0.2), resize: sheet(0.002, 0.006), paint: "fabric" },
  { id: "korkplatte", cat: "material", name: N("die Korkplatte", "cork sheet", "la plancha de corcho", "la plaque de liège"), shape: { kind: "box", size: [0.3, 0.008, 0.2] }, mass: 0.12, price: 3, faces: boxFaces(0.3, 0.008, 0.2), resize: sheet(0.003, 0.02) },
  { id: "acryl", cat: "material", name: N("die Acrylplatte", "acrylic sheet", "la lámina de metacrilato", "la plaque en acrylique"), shape: { kind: "box", size: [0.2, 0.004, 0.2] }, mass: 0.19, price: 4, faces: boxFaces(0.2, 0.004, 0.2), resize: sheet(0.002, 0.01) },
  { id: "stoff", cat: "material", name: N("der Stoff", "fabric", "la tela", "le tissu"), shape: { kind: "box", size: [0.3, 0.4, 0.002] }, mass: 0.04, price: 2, faces: [{ p: [0, -0.2, 0], n: [0, -1, 0] }, { p: [0, 0, -0.001], n: [0, 0, -1] }], resize: { min: [0.05, 0.05, 0.002], max: [1.2, 1.2, 0.002] }, paint: "fabric" },
  { id: "leiste", cat: "material", name: N("die Holzleiste", "wooden batten", "el listón", "le tasseau"), shape: { kind: "box", size: [0.3, 0.03, 0.03] }, mass: 0.14, price: 1.2, faces: boxFaces(0.3, 0.03, 0.03), resize: { min: [0.04, 0.008, 0.008], max: [1.2, 0.05, 0.05] }, paint: "wood" },
  { id: "rundstab", cat: "material", name: N("der Rundstab", "wooden dowel", "la varilla de madera", "le tourillon"), shape: { kind: "box", size: [0.3, 0.012, 0.012] }, mass: 0.025, price: 0.8, faces: boxFaces(0.3, 0.012, 0.012), resize: { min: [0.03, 0.012, 0.012], max: [1, 0.012, 0.012] }, paint: "wood" },
  { id: "klotz", cat: "material", name: N("der Holzklotz", "wooden block", "el taco de madera", "le cube en bois"), shape: { kind: "box", size: [0.08, 0.08, 0.08] }, mass: 0.3, price: 1, faces: boxFaces(0.08, 0.08, 0.08), resize: { min: [0.02, 0.02, 0.02], max: [0.3, 0.3, 0.3] }, paint: "wood" },

  // ---------------------------------------------------------------- Formen aus dem 3D-Drucker (PLA, 20 % Füllung)
  { id: "wuerfel", cat: "formen", name: N("der Würfel", "cube", "el cubo", "le cube"), shape: { kind: "box", size: [0.05, 0.05, 0.05] }, mass: 0.044, price: 1.3, faces: boxFaces(0.05, 0.05, 0.05), resize: { min: [0.01, 0.01, 0.01], max: [0.25, 0.25, 0.25] }, paint: "pla" },
  { id: "zylinder", cat: "formen", name: N("der Zylinder", "cylinder", "el cilindro", "le cylindre"), shape: { kind: "cyl", r: 0.025, h: 0.05 }, mass: 0.034, price: 1, faces: cylFaces(0.025, 0.05), paint: "pla" },
  { id: "kugel3d", cat: "formen", name: N("die Kugel", "sphere", "la esfera", "la sphère"), shape: { kind: "ball", r: 0.03 }, mass: 0.04, price: 1.2, faces: ballFaces(0.03), paint: "pla" },
  {
    id: "halbkugel",
    cat: "formen",
    name: N("die Halbkugel", "hemisphere", "la semiesfera", "la demi-sphère"),
    shape: hull([...ring(0.035, -0.0175), ...ring(0.0303, 0.0), ...ring(0.0175, 0.0128), [0, 0.0175, 0]], 0.0000898),
    mass: 0.031,
    price: 1,
    faces: upDown(0.035),
    paint: "pla",
  },
  { id: "kegel", cat: "formen", name: N("der Kegel", "cone", "el cono", "le cône"), shape: hull([...ring(0.03, -0.03), [0, 0.03, 0]], 0.0000565), mass: 0.02, price: 0.8, faces: upDown(0.06), paint: "pla" },
  {
    id: "pyramide",
    cat: "formen",
    name: N("die Pyramide", "pyramid", "la pirámide", "la pyramide"),
    shape: hull(
      [
        [-0.03, -0.025, -0.03],
        [0.03, -0.025, -0.03],
        [0.03, -0.025, 0.03],
        [-0.03, -0.025, 0.03],
        [0, 0.025, 0],
      ],
      0.00006,
    ),
    mass: 0.021,
    price: 0.8,
    faces: upDown(0.05),
    paint: "pla",
  },
  {
    id: "keil",
    cat: "formen",
    name: N("der Keil", "wedge", "la cuña", "le coin"),
    shape: hull(
      [
        [-0.03, -0.02, -0.025],
        [0.03, -0.02, -0.025],
        [0.03, -0.02, 0.025],
        [-0.03, -0.02, 0.025],
        [-0.03, 0.02, -0.025],
        [-0.03, 0.02, 0.025],
      ],
      0.00003,
    ),
    mass: 0.011,
    price: 0.6,
    faces: [
      { p: [0, -0.02, 0], n: [0, -1, 0] },
      { p: [-0.03, 0, 0], n: [-1, 0, 0] },
      { p: [0, 0, -0.025], n: [0, 0, -1] },
    ],
    paint: "pla",
  },
  { id: "ring", cat: "formen", name: N("der Ring", "ring", "el anillo", "l’anneau"), shape: hull([...ring(0.038, -0.008), ...ring(0.038, 0.008)], 0.0000379), mass: 0.013, price: 0.7, faces: upDown(0.016), paint: "pla" },

  // ---------------------------------------------------------------- Licht & Bewegung (verbindet sich von selbst)
  {
    id: "batterie",
    cat: "licht",
    name: N("die Batterie (9 V)", "battery (9 V)", "la pila (9 V)", "la pile (9 V)"),
    shape: { kind: "box", size: [0.026, 0.048, 0.017] },
    mass: 0.045,
    price: 2.5,
    faces: boxFaces(0.026, 0.048, 0.017),
    elec: { kind: "battery", volt: 9 },
    terminals: [
      [-0.006, 0.027, 0],
      [0.006, 0.027, 0],
    ],
  },
  {
    id: "akkupack",
    cat: "licht",
    name: N("das Batteriefach (4 × AA)", "battery box (4 × AA)", "el portapilas (4 × AA)", "le boîtier à piles (4 × AA)"),
    shape: { kind: "box", size: [0.064, 0.018, 0.058] },
    mass: 0.12,
    price: 3,
    faces: boxFaces(0.064, 0.018, 0.058),
    elec: { kind: "battery", volt: 6 },
    terminals: [
      [-0.034, 0.004, 0.02],
      [-0.034, 0.004, -0.02],
    ],
  },
  {
    id: "schalter",
    cat: "licht",
    name: N("der Schalter", "switch", "el interruptor", "l’interrupteur"),
    shape: { kind: "box", size: [0.03, 0.02, 0.02] },
    mass: 0.01,
    price: 1,
    faces: boxFaces(0.03, 0.02, 0.02),
    elec: { kind: "switch", volt: 0 },
    terminals: [
      [-0.016, -0.004, 0],
      [0.016, -0.004, 0],
    ],
  },
  {
    id: "led",
    cat: "licht",
    name: N("die LED-Lampe", "LED lamp", "la lámpara LED", "la lampe LED"),
    shape: { kind: "cyl", r: 0.018, h: 0.05 },
    mass: 0.02,
    price: 1.5,
    faces: [{ p: [0, -0.025, 0], n: [0, -1, 0] }],
    elec: { kind: "led", volt: 2.6, max: 12 },
    terminals: [
      [-0.012, -0.02, 0],
      [0.012, -0.02, 0],
    ],
  },
  {
    id: "birne",
    cat: "licht",
    name: N("die Glühbirne", "light bulb", "la bombilla", "l’ampoule"),
    shape: { kind: "cyl", r: 0.03, h: 0.105 },
    mass: 0.04,
    price: 2,
    faces: [{ p: [0, -0.0525, 0], n: [0, -1, 0] }],
    elec: { kind: "lamp", volt: 3, max: 12 },
    terminals: [
      [-0.012, -0.045, 0],
      [0.012, -0.045, 0],
    ],
  },
  {
    id: "solar",
    cat: "licht",
    name: N("die Solarzelle", "solar cell", "la célula solar", "la cellule solaire"),
    shape: { kind: "box", size: [0.11, 0.004, 0.06] },
    mass: 0.03,
    price: 4,
    faces: boxFaces(0.11, 0.004, 0.06),
    elec: { kind: "solar", volt: 5 },
    terminals: [
      [-0.056, 0, 0.015],
      [-0.056, 0, -0.015],
    ],
  },
  {
    id: "motor",
    cat: "licht",
    name: N("der Motor", "motor", "el motor", "le moteur"),
    shape: { kind: "box", size: [0.05, 0.03, 0.03] },
    mass: 0.06,
    price: 3,
    faces: [{ p: [0, -0.015, 0], n: [0, -1, 0] }, { p: [-0.025, 0, 0], n: [-1, 0, 0] }, { p: [0, 0, -0.015], n: [0, 0, -1] }, { p: [0.025, 0, 0], n: [1, 0, 0] }],
    elec: { kind: "motor", volt: 1.5, max: 12 },
    motor: { radPerVolt: 3, torque: 0.03, prop: 0.15, vnom: 6 },
    terminals: [
      [-0.027, 0.006, 0.006],
      [-0.027, 0.006, -0.006],
    ],
  },
  { id: "rad", cat: "licht", name: N("das Rad", "wheel", "la rueda", "la roue"), shape: { kind: "cyl", r: 0.05, h: 0.028 }, mass: 0.08, price: 2, faces: upDown(0.028), spin: true, friction: 1.4, paint: "plastic" },
  { id: "radgross", cat: "licht", name: N("das große Rad", "large wheel", "la rueda grande", "la grande roue"), shape: { kind: "cyl", r: 0.1, h: 0.035 }, mass: 0.2, price: 4, faces: upDown(0.035), spin: true, friction: 1.4, paint: "plastic" },
  { id: "zahnrad", cat: "licht", name: N("das Zahnrad", "gear", "el engranaje", "l’engrenage"), shape: { kind: "cyl", r: 0.03, h: 0.008 }, mass: 0.03, price: 1.5, faces: upDown(0.008), spin: true, paint: "pla" },

  // ---------------------------------------------------------------- Aus dem zerlegten Wasserkocher
  {
    id: "heizplatte",
    cat: "kocher",
    name: N("die Heizplatte", "heating plate", "la placa calefactora", "la plaque chauffante"),
    shape: { kind: "cyl", r: 0.08, h: 0.025 },
    mass: 0.35,
    price: 0,
    faces: cylFaces(0.08, 0.025),
    elec: { kind: "heater", volt: 180, max: 250 },
    displace: 0.00022,
    terminals: [
      [-0.02, -0.0125, 0.05],
      [0.02, -0.0125, 0.05],
    ],
  },
  { id: "kanne", cat: "kocher", name: N("der Kannenkörper", "kettle body", "el cuerpo del hervidor", "le corps de la bouilloire"), shape: { kind: "cyl", r: 0.075, h: 0.19 }, mass: 0.25, price: 0, faces: cylFaces(0.075, 0.19), displace: 0.0031, paint: "plastic" },
  { id: "deckel", cat: "kocher", name: N("der Deckel", "lid", "la tapa", "le couvercle"), shape: { kind: "cyl", r: 0.05, h: 0.012 }, mass: 0.05, price: 0, faces: upDown(0.012), paint: "plastic" },
  { id: "griff", cat: "kocher", name: N("der Griff", "handle", "el asa", "la poignée"), shape: { kind: "box", size: [0.03, 0.14, 0.04] }, mass: 0.08, price: 0, faces: boxFaces(0.03, 0.14, 0.04), paint: "plastic" },
  {
    id: "thermostat",
    cat: "kocher",
    name: N("der Thermostat", "thermostat", "el termostato", "le thermostat"),
    shape: { kind: "box", size: [0.035, 0.012, 0.025] },
    mass: 0.02,
    price: 0,
    faces: boxFaces(0.035, 0.012, 0.025),
    elec: { kind: "switch", volt: 0 },
    terminals: [
      [-0.018, 0, 0],
      [0.018, 0, 0],
    ],
  },
];

export const PART = new Map(PARTS.map((p) => [p.id, p]));

export const CATS: { id: Cat; name: Record<Lang, string> }[] = [
  { id: "kueche", name: N("Küche", "Kitchen", "Cocina", "Cuisine") },
  { id: "wohnen", name: N("Wohnen", "Home", "Hogar", "Maison") },
  { id: "schule", name: N("Schule & Basteln", "School & crafts", "Escuela y manualidades", "École et bricolage") },
  { id: "spiel", name: N("Spielen", "Toys", "Juguetes", "Jouets") },
  { id: "natur", name: N("Natur", "Nature", "Naturaleza", "Nature") },
  { id: "material", name: N("Material", "Materials", "Materiales", "Matériaux") },
  { id: "formen", name: N("Formen (3D-Druck)", "Shapes (3D print)", "Formas (impresión 3D)", "Formes (impression 3D)") },
  { id: "licht", name: N("Licht & Bewegung", "Light & motion", "Luz y movimiento", "Lumière et mouvement") },
  { id: "kocher", name: N("Wasserkocher", "Kettle", "Hervidor", "Bouilloire") },
];

/** Verbindung beim Anbauen: Haltekraft in N (Fallprobe) und Preis je Stelle */
export type Conn = "schraube" | "kleber" | "band";
export const CONNS: { id: Conn; name: Record<Lang, string>; strength: number; price: number }[] = [
  { id: "kleber", name: N("Kleben", "Glue", "Pegamento", "Colle"), strength: 95, price: 0.05 },
  { id: "schraube", name: N("Schrauben", "Screw", "Tornillo", "Vis"), strength: 420, price: 0.1 },
  { id: "band", name: N("Klebeband", "Tape", "Cinta adhesiva", "Ruban adhésif"), strength: 28, price: 0.03 },
];
export const CONN = new Map(CONNS.map((c) => [c.id, c]));

/** Farben: gedeckte, echte Farbtöne */
export const PAINTS: { id: string; hex: string; name: Record<Lang, string> }[] = [
  { id: "weiss", hex: "#f1eee7", name: N("Weiß", "White", "Blanco", "Blanc") },
  { id: "schwarz", hex: "#232323", name: N("Schwarz", "Black", "Negro", "Noir") },
  { id: "grau", hex: "#8b8e91", name: N("Grau", "Grey", "Gris", "Gris") },
  { id: "rot", hex: "#a8352a", name: N("Rot", "Red", "Rojo", "Rouge") },
  { id: "orange", hex: "#e2621f", name: N("Orange", "Orange", "Naranja", "Orange") },
  { id: "gelb", hex: "#e3b322", name: N("Gelb", "Yellow", "Amarillo", "Jaune") },
  { id: "gruen", hex: "#4d7744", name: N("Grün", "Green", "Verde", "Vert") },
  { id: "salbei", hex: "#9fb495", name: N("Salbei", "Sage", "Salvia", "Sauge") },
  { id: "petrol", hex: "#2d6a70", name: N("Petrol", "Teal", "Petróleo", "Pétrole") },
  { id: "blau", hex: "#2d5a87", name: N("Blau", "Blue", "Azul", "Bleu") },
  { id: "hellblau", hex: "#9bbad3", name: N("Hellblau", "Light blue", "Azul claro", "Bleu clair") },
  { id: "rosa", hex: "#dea7a0", name: N("Rosa", "Pink", "Rosa", "Rose") },
  { id: "lila", hex: "#6f5a8a", name: N("Lila", "Purple", "Morado", "Violet") },
  { id: "braun", hex: "#77513a", name: N("Braun", "Brown", "Marrón", "Marron") },
];

export const PATTERNS: { id: Pattern; name: Record<Lang, string> }[] = [
  { id: "streifen", name: N("Streifen", "Stripes", "Rayas", "Rayures") },
  { id: "punkte", name: N("Punkte", "Dots", "Lunares", "Pois") },
  { id: "karo", name: N("Karo", "Check", "Cuadros", "Carreaux") },
];

/** Größe: kleiner oder größer als das Original */
export const SCALE = { min: 0.5, max: 2 };

/**
 * Teil mit eigenen Maßen (Zuschnitt) oder in anderer Größe: Form, Flächen, Gewicht und Preis
 * wachsen mit. Ohne Angabe das Teil aus dem Katalog.
 */
const sized = new Map<string, PartDef>();
export function defFor(id: string, dim?: V3 | null, scale?: number | null): PartDef | undefined {
  const base = PART.get(id);
  if (!base) return undefined;
  if (dim && base.resize && base.shape.kind === "box") return cutDef(base, dim);
  if (scale && !base.resize && Math.abs(scale - 1) > 1e-3) return scaledDef(base, THREE.MathUtils.clamp(scale, SCALE.min, SCALE.max));
  return base;
}

function cutDef(base: PartDef, dim: V3) {
  const s0 = (base.shape as { size: V3 }).size;
  const d = dim.map((v, k) => THREE.MathUtils.clamp(v, base.resize!.min[k], base.resize!.max[k])) as V3;
  if (d.every((v, k) => Math.abs(v - s0[k]) < 1e-6)) return base;
  const key = `${base.id}|${d.map((v) => v.toFixed(4)).join(",")}`;
  let def = sized.get(key);
  if (!def) {
    const ratio = (d[0] * d[1] * d[2]) / (s0[0] * s0[1] * s0[2]);
    const sc = (p: V3): V3 => [(p[0] * d[0]) / s0[0], (p[1] * d[1]) / s0[1], (p[2] * d[2]) / s0[2]];
    def = {
      ...base,
      shape: { kind: "box", size: d },
      faces: base.faces.map((f) => ({ p: sc(f.p), n: f.n })),
      mass: base.mass * ratio,
      price: base.price ? Math.max(0.05, Math.round(base.price * ratio * 100) / 100) : 0,
    };
    sized.set(key, def);
  }
  return def;
}

function scaledDef(base: PartDef, s: number) {
  const key = `${base.id}|x${s.toFixed(3)}`;
  let def = sized.get(key);
  if (!def) {
    const v = (p: V3): V3 => [p[0] * s, p[1] * s, p[2] * s];
    const sh = base.shape;
    const shape: Shape =
      sh.kind === "box"
        ? { kind: "box", size: v(sh.size) }
        : sh.kind === "cyl"
          ? { kind: "cyl", r: sh.r * s, h: sh.h * s }
          : sh.kind === "ball"
            ? { kind: "ball", r: sh.r * s }
            : { kind: "hull", pts: sh.pts.map((x) => x * s), half: v(sh.half), vol: sh.vol * s ** 3 };
    def = {
      ...base,
      shape,
      faces: base.faces.map((f) => ({ p: v(f.p), n: f.n })),
      terminals: base.terminals ? [v(base.terminals[0]), v(base.terminals[1])] : undefined,
      mass: base.mass * s ** 3,
      price: base.price ? Math.max(0.05, Math.round(base.price * s * s * 100) / 100) : 0,
      displace: base.displace !== undefined ? base.displace * s ** 3 : undefined,
      gas: base.gas !== undefined ? base.gas * s ** 3 : undefined,
      scale: s,
      base,
    };
    sized.set(key, def);
  }
  return def;
}

/** Standardmaße eines Teils (Zuschnitt) */
export const baseSize = (def: PartDef): V3 | null => (def.resize && def.shape.kind === "box" ? def.shape.size : null);

// ---------------------------------------------------------------------------
// Aussehen
// ---------------------------------------------------------------------------

export interface CraftMats {
  wood: THREE.Material;
  woodLight: THREE.Material;
  woodEnd: THREE.Material;
  plywood: THREE.Material;
  card: THREE.Material;
  acrylic: THREE.Material;
  alu: THREE.Material;
  steel: THREE.Material;
  tin: THREE.Material;
  rubber: THREE.Material;
  plastic: THREE.Material;
  pla: THREE.Material;
  white: THREE.Material;
  black: THREE.Material;
  copper: THREE.Material;
  red: THREE.Material;
  blue: THREE.Material;
  yellow: THREE.Material;
  glass: THREE.Material;
  bottle: THREE.Material;
  cork: THREE.Material;
  cloth: THREE.Material;
  felt: THREE.Material;
  ceramic: THREE.Material;
  terracotta: THREE.Material;
  latex: THREE.Material;
  wax: THREE.Material;
  soil: THREE.Material;
  leaf: THREE.Material;
  stem: THREE.Material;
  bark: THREE.Material;
  rings: THREE.Material;
  stone: THREE.Material;
  pinecone: THREE.Material;
  shell: THREE.Material;
  mirror: THREE.Material;
  wicker: THREE.Material;
  sieve: THREE.Material;
  picture: THREE.Material;
  clock: THREE.Material;
  ruler: THREE.Material;
  pages: THREE.Material;
  bookCover: THREE.Material;
  pencil: THREE.Material;
  eraser: THREE.Material;
  tennis: THREE.Material;
  ball: THREE.Material;
  pawn: THREE.Material;
  die: THREE.Material[];
  /** leuchtet, wenn Strom fließt (Farbe wird umgestellt) */
  bulb: () => THREE.MeshStandardMaterial;
  solar: THREE.Material;
  label: THREE.Material;
  /** Lack / Filament / Glasur / Stoff in einer Farbe, wahlweise mit Muster */
  paint: (hex: string, finish: Finish, pattern?: Pattern) => THREE.Material;
  /** Stoff, Korb, Pappe: Struktur bleibt, nur die Farbe ändert sich */
  tint: (base: THREE.Material, hex: string) => THREE.Material;
  /** Schild mit Schrift */
  sign: (text: string, hex: string | undefined, w: number, d: number) => THREE.Material;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const rng = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

function woodTexture(base = "#c79a62", seed = 7, lines = 70) {
  return canvasTex(
    512,
    128,
    (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 512, 128);
      const r = rng(seed);
      for (let i = 0; i < lines; i++) {
        const y = r() * 128;
        g.strokeStyle = `rgba(${110 + r() * 30},${70 + r() * 20},${35},${0.08 + r() * 0.16})`;
        g.lineWidth = 0.6 + r() * 2.2;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * (2 + r() * 3));
        g.stroke();
      }
    },
    true,
  );
}

/** feines Korn (Filz, Ton, Stein, Pappe, Kork) */
function grainTexture(base: string, dark: string, light: string, seed: number, n = 2400) {
  return canvasTex(
    256,
    256,
    (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 256);
      const r = rng(seed);
      for (let i = 0; i < n; i++) {
        g.fillStyle = r() > 0.5 ? dark : light;
        g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
      }
    },
    true,
  );
}

const labelTexture = () =>
  canvasTex(128, 256, (g) => {
    g.fillStyle = "#1e2124";
    g.fillRect(0, 0, 128, 256);
    g.fillStyle = "#c9a35a";
    g.fillRect(0, 150, 128, 106);
    g.fillStyle = "#e9e4da";
    g.font = "700 46px ui-sans-serif, system-ui, sans-serif";
    g.textAlign = "center";
    g.fillText("9V", 64, 110);
  });

const solarTexture = () =>
  canvasTex(256, 140, (g) => {
    g.fillStyle = "#eef0f2";
    g.fillRect(0, 0, 256, 140);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) {
        g.fillStyle = "#1d2c4f";
        g.fillRect(8 + i * 41, 8 + j * 43, 38, 40);
        g.fillStyle = "rgba(190,200,215,0.55)";
        for (let k = 1; k < 4; k++) g.fillRect(8 + i * 41, 8 + j * 43 + k * 10, 38, 1);
      }
  });

/** Bild im Rahmen: Hügel, Sonne, Haus – flache Farbflächen */
const pictureTexture = () =>
  canvasTex(300, 400, (g) => {
    g.fillStyle = "#dfe6e2";
    g.fillRect(0, 0, 300, 400);
    g.fillStyle = "#e3b322";
    g.beginPath();
    g.arc(210, 110, 34, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#9fb495";
    g.beginPath();
    g.moveTo(0, 260);
    g.quadraticCurveTo(110, 190, 300, 250);
    g.lineTo(300, 400);
    g.lineTo(0, 400);
    g.fill();
    g.fillStyle = "#4d7744";
    g.beginPath();
    g.moveTo(0, 320);
    g.quadraticCurveTo(170, 250, 300, 330);
    g.lineTo(300, 400);
    g.lineTo(0, 400);
    g.fill();
    g.fillStyle = "#f1eee7";
    g.fillRect(70, 258, 52, 40);
    g.fillStyle = "#a8352a";
    g.beginPath();
    g.moveTo(62, 260);
    g.lineTo(96, 232);
    g.lineTo(130, 260);
    g.fill();
  });

const clockTexture = () =>
  canvasTex(512, 512, (g) => {
    g.fillStyle = "#f4f1ea";
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#1c1a18";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "600 44px ui-sans-serif, system-ui, sans-serif";
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.fillText(String(i), 256 + Math.sin(a) * 178, 256 - Math.cos(a) * 178);
    }
    g.strokeStyle = "#1c1a18";
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const r0 = i % 5 ? 222 : 210;
      g.lineWidth = i % 5 ? 2 : 5;
      g.beginPath();
      g.moveTo(256 + Math.sin(a) * r0, 256 - Math.cos(a) * r0);
      g.lineTo(256 + Math.sin(a) * 236, 256 - Math.cos(a) * 236);
      g.stroke();
    }
  });

const rulerTexture = () =>
  canvasTex(1024, 112, (g) => {
    g.fillStyle = "#e7cf9f";
    g.fillRect(0, 0, 1024, 112);
    g.fillStyle = "#1c1a18";
    g.font = "600 22px ui-sans-serif, system-ui, sans-serif";
    g.textAlign = "center";
    for (let mm = 0; mm <= 300; mm++) {
      const x = 32 + mm * 3.2;
      const hh = mm % 10 === 0 ? 34 : mm % 5 === 0 ? 24 : 14;
      g.fillRect(x - 0.6, 0, 1.2, hh);
      if (mm % 10 === 0) g.fillText(String(mm / 10), x, 62);
    }
  });

const pagesTexture = () =>
  canvasTex(
    64,
    64,
    (g) => {
      g.fillStyle = "#f1ece0";
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = "rgba(120,100,70,0.18)";
      for (let y = 0; y < 64; y += 2) g.fillRect(0, y, 64, 0.7);
    },
    true,
  );

/** Weidengeflecht */
const wickerTexture = () =>
  canvasTex(
    256,
    256,
    (g) => {
      g.fillStyle = "#b08a5a";
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const over = (x + y) % 2 === 0;
          g.fillStyle = over ? "#d2b27f" : "#c19c68";
          if (over) g.fillRect(x * 32 + 2, y * 32 + 6, 28, 20);
          else g.fillRect(x * 32 + 6, y * 32 + 2, 20, 28);
          g.fillStyle = "rgba(60,40,20,0.25)";
          if (over) g.fillRect(x * 32 + 2, y * 32 + 24, 28, 2);
          else g.fillRect(x * 32 + 24, y * 32 + 2, 2, 28);
        }
    },
    true,
  );

/** Sieb: Blech mit Lochmuster */
const sieveTexture = () => {
  const t = canvasTex(
    64,
    64,
    (g) => {
      g.fillStyle = "#c9ccce";
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = "#3a3d40";
      for (const [x, y] of [
        [16, 16],
        [48, 48],
      ]) {
        g.beginPath();
        g.arc(x, y, 6, 0, Math.PI * 2);
        g.fill();
      }
    },
    true,
  );
  t.repeat.set(28, 7);
  return t;
};

/** Jahresringe */
const ringsTexture = () =>
  canvasTex(256, 256, (g) => {
    g.fillStyle = "#d9b37e";
    g.fillRect(0, 0, 256, 256);
    const r = rng(5);
    for (let k = 4; k < 128; k += 4 + r() * 5) {
      g.strokeStyle = `rgba(120,78,40,${0.25 + r() * 0.3})`;
      g.lineWidth = 1 + r() * 1.6;
      g.beginPath();
      g.ellipse(128 + r() * 3, 128, k, k * 0.96, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = "rgba(90,60,30,0.35)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(220, 60);
    g.stroke();
  });

/** Rinde */
const barkTexture = () =>
  canvasTex(
    128,
    256,
    (g) => {
      g.fillStyle = "#6b5440";
      g.fillRect(0, 0, 128, 256);
      const r = rng(9);
      for (let i = 0; i < 70; i++) {
        g.strokeStyle = r() > 0.5 ? "rgba(40,30,22,0.55)" : "rgba(150,128,104,0.35)";
        g.lineWidth = 1 + r() * 3;
        const x = r() * 128;
        g.beginPath();
        g.moveTo(x, r() * 256);
        g.lineTo(x + (r() - 0.5) * 8, r() * 256);
        g.stroke();
      }
    },
    true,
  );

/** Tennisball: Filz mit Naht */
const tennisTexture = () =>
  canvasTex(512, 256, (g) => {
    g.fillStyle = "#cfdc3e";
    g.fillRect(0, 0, 512, 256);
    const r = rng(3);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = r() > 0.5 ? "rgba(255,255,220,0.25)" : "rgba(120,130,20,0.2)";
      g.fillRect(r() * 512, r() * 256, 2, 2);
    }
    g.strokeStyle = "#f6f4ea";
    g.lineWidth = 9;
    g.beginPath();
    for (let x = 0; x <= 512; x += 4) {
      const y = 128 + Math.sin((x / 512) * Math.PI * 4) * 62;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  });

/** Würfelseite mit Augen */
const DIE_PIPS: Record<number, [number, number][]> = {
  1: [[64, 64]],
  2: [
    [34, 34],
    [94, 94],
  ],
  3: [
    [32, 32],
    [64, 64],
    [96, 96],
  ],
  4: [
    [34, 34],
    [94, 34],
    [34, 94],
    [94, 94],
  ],
  5: [
    [32, 32],
    [96, 32],
    [64, 64],
    [32, 96],
    [96, 96],
  ],
  6: [
    [36, 30],
    [92, 30],
    [36, 64],
    [92, 64],
    [36, 98],
    [92, 98],
  ],
};
const dieTexture = (n: number) =>
  canvasTex(128, 128, (g) => {
    g.fillStyle = "#f4f1ea";
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#1c1a18";
    for (const [x, y] of DIE_PIPS[n]) {
      g.beginPath();
      g.arc(x, y, 11, 0, Math.PI * 2);
      g.fill();
    }
  });

/** Muster auf Farbe: Streifen, Punkte, Karo in einem passenden Kontrast */
function patternTexture(hex: string, kind: Pattern) {
  const c = new THREE.Color(hex);
  const light = c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.55;
  const ink = light ? "rgba(28,26,24,0.78)" : "rgba(246,242,234,0.92)";
  const t = canvasTex(
    128,
    128,
    (g) => {
      g.fillStyle = hex;
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = ink;
      if (kind === "streifen") for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 13);
      else if (kind === "punkte") {
        for (let y = 0; y < 4; y++)
          for (let x = 0; x < 4; x++) {
            if ((x + y) % 2) continue;
            g.beginPath();
            g.arc(x * 32 + 16, y * 32 + 16, 9, 0, Math.PI * 2);
            g.fill();
          }
      } else {
        g.globalAlpha = 0.55;
        for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 16, 128);
        for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 16);
        g.globalAlpha = 1;
      }
    },
    true,
  );
  t.repeat.set(3, 3);
  return t;
}

export function craftMats(): CraftMats {
  const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const wt = woodTexture();
  const paints = new Map<string, THREE.Material>();
  const tints = new Map<string, THREE.Material>();
  const signs = new Map<string, THREE.Material>();
  const ROUGH: Record<Finish, number> = { wood: 0.5, pla: 0.48, glaze: 0.18, fabric: 0.95, plastic: 0.4, wax: 0.55 };
  return {
    wood: std("#ffffff", { map: wt, roughness: 0.62 }),
    woodLight: std("#ffffff", { map: woodTexture("#e2c79c", 13, 36), roughness: 0.7 }),
    woodEnd: std("#b88a55", { roughness: 0.8 }),
    plywood: std("#ffffff", { map: woodTexture("#d9b98a", 11, 40), roughness: 0.7 }),
    card: std("#ffffff", { map: grainTexture("#b8936a", "rgba(90,64,40,0.18)", "rgba(230,205,170,0.18)", 21), roughness: 0.95 }),
    acrylic: new THREE.MeshPhysicalMaterial({ color: "#e8f2f4", roughness: 0.08, transparent: true, opacity: 0.42 }),
    alu: std("#c8cbcd", { metalness: 0.9, roughness: 0.32 }),
    steel: std("#9a9ea3", { metalness: 0.9, roughness: 0.34 }),
    tin: std("#d4d7d9", { metalness: 0.95, roughness: 0.25 }),
    rubber: std("#262626", { roughness: 0.92 }),
    plastic: std("#e9e6df", { roughness: 0.45 }),
    pla: std("#d9d6cf", { roughness: 0.5 }),
    white: std("#f2f1ec", { roughness: 0.35 }),
    black: std("#202224", { roughness: 0.5 }),
    copper: std("#b8733f", { metalness: 0.9, roughness: 0.35 }),
    red: std("#a63a2e", { roughness: 0.5 }),
    blue: std("#2f4f7a", { roughness: 0.5 }),
    yellow: std("#d9a92e", { roughness: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#d6e6ea", roughness: 0.05, transparent: true, opacity: 0.46, depthWrite: false }),
    bottle: new THREE.MeshPhysicalMaterial({ color: "#cfe3ea", roughness: 0.1, transparent: true, opacity: 0.38 }),
    cork: std("#ffffff", { map: grainTexture("#b48a5a", "rgba(80,50,25,0.35)", "rgba(220,180,130,0.3)", 33, 5000), roughness: 0.95 }),
    cloth: std("#e8dfcc", { roughness: 0.95, side: THREE.DoubleSide }),
    felt: std("#ffffff", { map: grainTexture("#d8d2c6", "rgba(0,0,0,0.06)", "rgba(255,255,255,0.12)", 41, 6000), roughness: 1 }),
    ceramic: std("#ece6db", { roughness: 0.22 }),
    terracotta: std("#ffffff", { map: grainTexture("#b8643f", "rgba(90,40,20,0.18)", "rgba(230,150,110,0.18)", 17), roughness: 0.85 }),
    latex: std("#c8413a", { roughness: 0.35 }),
    wax: std("#f1ead8", { roughness: 0.55 }),
    soil: std("#3b2d22", { roughness: 1 }),
    leaf: std("#4f7a3e", { roughness: 0.55, side: THREE.DoubleSide }),
    stem: std("#5f7a3a", { roughness: 0.7 }),
    bark: std("#ffffff", { map: barkTexture(), roughness: 0.95 }),
    rings: std("#ffffff", { map: ringsTexture(), roughness: 0.8 }),
    stone: std("#ffffff", { map: grainTexture("#8f8a82", "rgba(50,48,44,0.25)", "rgba(220,215,205,0.25)", 57, 7000), roughness: 0.9 }),
    pinecone: std("#7a5534", { roughness: 0.85 }),
    shell: std("#e4b996", { roughness: 0.45, side: THREE.DoubleSide }),
    mirror: std("#eef2f4", { metalness: 1, roughness: 0.03 }),
    wicker: std("#ffffff", { map: wickerTexture(), roughness: 0.9 }),
    sieve: std("#ffffff", { map: sieveTexture(), metalness: 0.75, roughness: 0.35 }),
    picture: std("#ffffff", { map: pictureTexture(), roughness: 0.6 }),
    clock: std("#ffffff", { map: clockTexture(), roughness: 0.4 }),
    ruler: std("#ffffff", { map: rulerTexture(), roughness: 0.6 }),
    pages: std("#ffffff", { map: pagesTexture(), roughness: 0.9 }),
    bookCover: std("#2d6a70", { roughness: 0.8 }),
    pencil: std("#e3b322", { roughness: 0.45 }),
    eraser: std("#e7a9a0", { roughness: 0.8 }),
    tennis: std("#ffffff", { map: tennisTexture(), roughness: 0.95 }),
    ball: std("#a8352a", { roughness: 0.4 }),
    pawn: std("#e2621f", { roughness: 0.4 }),
    die: [3, 4, 1, 6, 2, 5].map((n) => std("#ffffff", { map: dieTexture(n), roughness: 0.35 })),
    bulb: () => std("#f6f1e2", { roughness: 0.2, emissive: "#000000", transparent: true, opacity: 0.9 }),
    solar: std("#ffffff", { map: solarTexture(), roughness: 0.25, metalness: 0.2 }),
    label: std("#ffffff", { map: labelTexture(), roughness: 0.5 }),
    paint: (hex, finish, pattern) => {
      const k = `${hex}|${finish}|${pattern ?? ""}`;
      let m = paints.get(k);
      if (!m) {
        m = std(pattern ? "#ffffff" : hex, {
          roughness: ROUGH[finish],
          map: pattern ? patternTexture(hex, pattern) : null,
          side: finish === "fabric" ? THREE.DoubleSide : THREE.FrontSide,
        });
        paints.set(k, m);
      }
      return m;
    },
    tint: (base, hex) => {
      const k = `${base.uuid}|${hex}`;
      let m = tints.get(k);
      if (!m) {
        m = base.clone();
        (m as THREE.MeshStandardMaterial).color.set(hex);
        tints.set(k, m);
      }
      return m;
    },
    sign: (text, hex, w, d) => {
      const k = `${text}|${hex ?? ""}|${(w / d).toFixed(2)}`;
      let m = signs.get(k);
      if (!m) {
        const H = 128;
        const W = Math.max(64, Math.min(1024, Math.round((H * w) / d)));
        const bg = hex ?? "#f1eee7";
        const c = new THREE.Color(bg);
        const dark = c.r * 0.3 + c.g * 0.59 + c.b * 0.11 < 0.5;
        const tex = canvasTex(W, H, (g) => {
          g.fillStyle = bg;
          g.fillRect(0, 0, W, H);
          g.strokeStyle = dark ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.25)";
          g.lineWidth = 2;
          g.strokeRect(6, 6, W - 12, H - 12);
          g.fillStyle = dark ? "#f4f1ea" : "#1c1a18";
          let size = 70;
          g.font = `700 ${size}px ui-sans-serif, system-ui, sans-serif`;
          const tw = g.measureText(text).width;
          if (tw > W - 28) size = Math.max(14, (size * (W - 28)) / tw);
          g.font = `700 ${size}px ui-sans-serif, system-ui, sans-serif`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(text, W / 2, H / 2 + 2);
        });
        m = std("#ffffff", { map: tex, roughness: 0.45 });
        signs.set(k, m);
      }
      return m;
    },
  };
}

const geo = new Map<string, THREE.BufferGeometry>();
const gm = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geo.get(key);
  if (!g) {
    g = make();
    geo.set(key, g);
  }
  return g;
};

type Mat = THREE.Material | THREE.Material[];

function box(p: THREE.Object3D, w: number, h: number, d: number, m: Mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(
    gm(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
    m,
  );
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}
function rbox(p: THREE.Object3D, w: number, h: number, d: number, rad: number, m: Mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(
    gm(`rb${w},${h},${d},${rad}`, () => new RoundedBoxGeometry(w, h, d, 3, rad)),
    m,
  );
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}
function cyl(p: THREE.Object3D, rt: number, rb: number, h: number, m: Mat, x = 0, y = 0, z = 0, seg = 32, rot?: V3, open = false) {
  const mesh = new THREE.Mesh(
    gm(`c${rt},${rb},${h},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)),
    m,
  );
  mesh.position.set(x, y, z);
  if (rot) mesh.rotation.set(...rot);
  p.add(mesh);
  return mesh;
}
function sphere(p: THREE.Object3D, r: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(
    gm(`s${r}`, () => new THREE.SphereGeometry(r, 32, 20)),
    m,
  );
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}
/** liegender Ring (Achse y) */
function torus(p: THREE.Object3D, r: number, tube: number, m: THREE.Material, y = 0) {
  const mesh = new THREE.Mesh(
    gm(`t${r},${tube}`, () => new THREE.TorusGeometry(r, tube, 8, 48).rotateX(Math.PI / 2)),
    m,
  );
  mesh.position.y = y;
  p.add(mesh);
  return mesh;
}
/** Drehkörper aus einem Umriss (Radius, Höhe); die Reihenfolge bestimmt, welche Seite außen ist */
function lath(p: THREE.Object3D, key: string, prof: [number, number][], m: THREE.Material, seg = 48) {
  const mesh = new THREE.Mesh(
    gm(`l${key}`, () => {
      const g = new THREE.LatheGeometry(
        prof.map(([r, y]) => new THREE.Vector2(r, y)),
        seg,
      );
      g.computeVertexNormals();
      return g;
    }),
    m,
  );
  p.add(mesh);
  return mesh;
}
/** lackierbar; `keep`: Struktur (Stoff, Korb, Pappe, Rinde) bleibt beim Färben */
const paintable = <T extends THREE.Object3D>(o: T, keep = false) => {
  o.userData.paint = true;
  if (keep) o.userData.tint = true;
  return o;
};

/** Holzteile: Maserung längs (UV gestreckt, Kachel je 0,4 m) */
function woodBox(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material) {
  const g = gm(`wb${w},${h},${d}`, () => {
    const b = new THREE.BoxGeometry(w, h, d);
    const uv = b.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.max(w, d) / 0.4), uv.getY(i) * 0.25);
    return b;
  });
  const mesh = new THREE.Mesh(g, m);
  p.add(mesh);
  return mesh;
}

function gearGeo(r: number, h: number, teeth: number) {
  return gm(`gear${r},${h},${teeth}`, () => {
    const s = new THREE.Shape();
    for (let i = 0; i <= teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2;
      const rr = i % 4 < 2 ? r : r * 0.84;
      if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    const hole = new THREE.Path();
    hole.absarc(0, 0, r * 0.18, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
    g.translate(0, 0, -h / 2);
    g.rotateX(Math.PI / 2);
    return g;
  });
}

/** flache Platte mit Umriss (und Löchern), liegend; UV in Metern × k */
function plateGeo(key: string, shape: () => THREE.Shape, h: number, uvk = 2.5) {
  return gm(key, () => {
    const g = new THREE.ExtrudeGeometry(shape(), { depth: h, bevelEnabled: false, curveSegments: 24 });
    g.translate(0, 0, -h / 2);
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvk, uv.getY(i) * uvk);
    g.computeVertexNormals();
    return g;
  });
}
const roundRect = (w: number, d: number, r: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -d / 2);
  s.lineTo(w / 2 - r, -d / 2);
  s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  s.lineTo(w / 2, d / 2 - r);
  s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  s.lineTo(-w / 2 + r, d / 2);
  s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  s.lineTo(-w / 2, -d / 2 + r);
  s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  return s;
};

function stoneGeo() {
  return gm("stone", () => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute("normal").deleteAttribute("uv"));
    const p = g.attributes.position;
    const uv: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const n = stoneBump(x, y, z);
      p.setXYZ(i, x * STONE_R[0] * n, y * STONE_R[1] * n, z * STONE_R[2] * n);
      uv.push(x * 0.5 + 0.5 + z * 0.3, y * 0.5 + 0.5);
    }
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  });
}

/** Jakobsmuschel: Fächer mit Rippen, leicht gewölbt */
function shellGeo() {
  return gm("shell", () => {
    const U = 24;
    const Vn = 48;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= U; i++) {
      const u = i / U;
      for (let j = 0; j <= Vn; j++) {
        const a = (j / Vn - 0.5) * 2.3;
        const R = 0.05 * u;
        const rib = 0.0016 * u * Math.abs(Math.sin(a * 9));
        pos.push(Math.sin(a) * R, 0.011 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * Math.cos(a * 0.7) + rib - 0.006, -Math.cos(a) * R + 0.025);
      }
    }
    for (let i = 0; i < U; i++)
      for (let j = 0; j < Vn; j++) {
        const a = i * (Vn + 1) + j;
        const b = a + Vn + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}

function leafGeo() {
  return gm("leaf", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.045, 0);
    s.quadraticCurveTo(-0.01, 0.034, 0.05, 0);
    s.quadraticCurveTo(-0.01, -0.034, -0.045, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, -0.0006);
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  });
}

export interface Look {
  color?: string;
  text?: string;
  pattern?: Pattern;
}

/** Aussehen eines Teils (lokal, Ursprung Mitte; Zylinder mit Achse entlang y) */
export function buildPart(def: PartDef, m: CraftMats, look: Look = {}): THREE.Group {
  // in anderer Größe: das Original bauen und maßstäblich ändern
  if (def.scale && def.base) {
    const g = new THREE.Group();
    const inner = buildPart(def.base, m, look);
    inner.scale.setScalar(def.scale);
    g.add(inner);
    return g;
  }
  const g = new THREE.Group();
  const s = def.shape;
  const size = s.kind === "box" ? s.size : ([0, 0, 0] as V3);
  const [w, h, d] = size;
  switch (def.id) {
    // ---- Küche
    case "tasse": {
      paintable(
        lath(
          g,
          "mug",
          [
            [0, -0.0475],
            [0.036, -0.0475],
            [0.04, -0.044],
            [0.042, -0.035],
            [0.042, 0.0475],
            [0.038, 0.0475],
            [0.038, -0.039],
            [0, -0.039],
          ],
          m.ceramic,
        ),
      );
      const hd = new THREE.Mesh(
        gm("mughandle", () => new THREE.TorusGeometry(0.024, 0.0055, 10, 28, Math.PI).rotateZ(-Math.PI / 2)),
        m.ceramic,
      );
      hd.position.set(0.04, 0.003, 0);
      g.add(paintable(hd));
      break;
    }
    case "glas":
      lath(
        g,
        "glass",
        [
          [0, -0.055],
          [0.03, -0.055],
          [0.032, -0.05],
          [0.036, 0.055],
          [0.0335, 0.055],
          [0.0295, -0.045],
          [0, -0.045],
        ],
        m.glass,
      );
      break;
    case "einmachglas":
      lath(
        g,
        "jar",
        [
          [0, -0.065],
          [0.04, -0.065],
          [0.045, -0.06],
          [0.045, 0.035],
          [0.037, 0.048],
          [0.037, 0.065],
          [0.034, 0.065],
          [0.034, 0.048],
          [0.042, 0.035],
          [0.042, -0.058],
          [0, -0.058],
        ],
        m.glass,
      );
      for (const y of [0.052, 0.059]) torus(g, 0.0373, 0.0011, m.glass, y);
      break;
    case "teller":
      paintable(
        lath(
          g,
          "plate",
          [
            [0, -0.011],
            [0.072, -0.011],
            [0.078, -0.006],
            [0.115, 0.008],
            [0.12, 0.011],
            [0.117, 0.0115],
            [0.112, 0.0095],
            [0.08, -0.002],
            [0, -0.004],
          ],
          m.ceramic,
          64,
        ),
      );
      break;
    case "schale":
      paintable(lath(g, "bowl", [[0, -0.025], ...BOWL, [0.075, 0.025], [0.06, -0.012], [0, -0.016]], m.ceramic));
      break;
    case "topf":
      paintable(
        lath(
          g,
          "pot",
          [
            [0, -0.06],
            [0.095, -0.06],
            [0.1, -0.055],
            [0.1, 0.06],
            [0.096, 0.06],
            [0.096, -0.054],
            [0, -0.054],
          ],
          m.steel,
          64,
        ),
      );
      paintable(torus(g, 0.098, 0.0025, m.steel, 0.06));
      for (const sx of [1, -1]) rbox(g, 0.035, 0.012, 0.04, 0.005, m.black, sx * 0.115, 0.04, 0);
      break;
    case "sieb":
      paintable(lath(g, "sieve", [[0, -0.045], ...SIEVE, [0.097, 0.045], [0.093, 0.011], [0.08, -0.012], [0.058, -0.031], [0.029, -0.041], [0, -0.042]], m.sieve));
      paintable(torus(g, 0.1, 0.003, m.steel, 0.045));
      for (const sx of [1, -1]) box(g, 0.03, 0.004, 0.03, m.steel, sx * 0.112, 0.043, 0);
      break;
    case "holzloeffel":
      paintable(cyl(g, 0.0045, 0.006, 0.22, m.woodLight, -0.035, 0, 0, 16, [0, 0, Math.PI / 2]));
      paintable(sphere(g, 0.03, m.woodLight, 0.112, 0, 0)).scale.set(1.25, 0.22, 0.8);
      break;
    case "schneidebrett":
      g.add(
        paintable(
          new THREE.Mesh(
            plateGeo(
              "board",
              () => {
                const sh = roundRect(0.32, 0.2, 0.025);
                const hole = new THREE.Path();
                hole.absellipse(0.125, 0, 0.012, 0.03, 0, Math.PI * 2, true);
                sh.holes.push(hole);
                return sh;
              },
              0.018,
            ),
            m.wood,
          ),
        ),
      );
      break;
    case "flasche":
      cyl(g, 0.045, 0.045, 0.22, m.bottle, 0, -0.04, 0, 32);
      cyl(g, 0.016, 0.045, 0.06, m.bottle, 0, 0.1, 0, 32);
      cyl(g, 0.016, 0.016, 0.02, m.blue, 0, 0.14, 0, 20);
      break;
    case "dose":
      paintable(
        lath(
          g,
          "can",
          [
            [0, -0.055],
            [0.035, -0.055],
            [0.037, -0.053],
            [0.037, 0.053],
            [0.0362, 0.055],
            [0.0352, 0.055],
            [0.0352, -0.05],
            [0, -0.05],
          ],
          m.tin,
        ),
      );
      for (const y of [-0.03, 0, 0.03]) paintable(torus(g, 0.0371, 0.001, m.tin, y));
      torus(g, 0.0358, 0.0013, m.tin, 0.055);
      break;
    case "korken":
      cyl(g, 0.012, 0.011, 0.04, m.cork, 0, 0, 0, 20);
      break;

    // ---- Wohnen
    case "vase":
      paintable(lath(g, "vase", [[0, -0.1], ...VASE, [0.03, 0.1], [0.026, 0.08], [0.0, 0.07]], m.ceramic));
      break;
    case "blumentopf":
      paintable(lath(g, "flowerpot", [[0, -0.055], ...POT, [0.06, 0.055], [0.055, 0.04], [0.041, -0.047], [0, -0.047]], m.terracotta), true);
      break;
    case "pflanze": {
      cyl(g, 0.028, 0.024, 0.026, m.soil, 0, -0.057, 0, 20);
      cyl(g, 0.002, 0.0025, 0.1, m.stem, 0, -0.005, 0, 6);
      const r = rng(17);
      const leafGeo2 = gm("plantleaf", () => new THREE.SphereGeometry(1, 14, 8).scale(0.024, 0.0025, 0.011).translate(0.024, 0, 0));
      for (let i = 0; i < 22; i++) {
        const piv = new THREE.Group();
        piv.position.y = -0.04 + (i / 22) * 0.1;
        piv.rotation.y = i * 2.4 + r() * 0.4;
        const leaf = new THREE.Mesh(leafGeo2, m.leaf);
        leaf.rotation.z = 0.25 + (i / 22) * 0.6 + r() * 0.2;
        leaf.scale.setScalar(0.75 + (1 - i / 22) * 0.55);
        piv.add(leaf);
        g.add(piv);
      }
      break;
    }
    case "kerze":
      paintable(cyl(g, 0.025, 0.025, 0.116, m.wax, 0, -0.002, 0, 36));
      paintable(cyl(g, 0.0215, 0.025, 0.003, m.wax, 0, 0.0575, 0, 36));
      cyl(g, 0.0009, 0.0011, 0.012, m.black, 0, 0.064, 0, 8);
      break;
    case "lampenschirm":
      paintable(cyl(g, 0.055, 0.09, 0.12, m.cloth, 0, 0, 0, 48, undefined, true), true);
      torus(g, 0.09, 0.0012, m.steel, -0.06);
      torus(g, 0.055, 0.0012, m.steel, 0.06);
      break;
    case "bilderrahmen": {
      const bw = 0.022;
      for (const [x, y, ww, hh] of [
        [0, 0.125 - bw / 2, 0.2, bw],
        [0, -0.125 + bw / 2, 0.2, bw],
        [0.1 - bw / 2, 0, bw, 0.25 - 2 * bw],
        [-0.1 + bw / 2, 0, bw, 0.25 - 2 * bw],
      ])
        paintable(box(g, ww, hh, 0.02, m.wood, x, y, 0));
      box(g, 0.2 - 2 * bw + 0.002, 0.25 - 2 * bw + 0.002, 0.004, [m.white, m.white, m.white, m.white, m.picture, m.card], 0, 0, -0.004);
      box(g, 0.2 - 2 * bw + 0.002, 0.25 - 2 * bw + 0.002, 0.0015, m.acrylic, 0, 0, 0.0015);
      break;
    }
    case "spiegel":
      paintable(cyl(g, 0.1, 0.1, 0.012, m.wood, 0, 0, 0, 64));
      cyl(g, 0.088, 0.088, 0.002, m.mirror, 0, 0.0065, 0, 64);
      break;
    case "wanduhr": {
      paintable(cyl(g, 0.11, 0.11, 0.03, m.white, 0, 0, 0, 64));
      cyl(g, 0.099, 0.099, 0.002, [m.white, m.clock, m.white], 0, 0.0155, 0, 64);
      const hands: [number, number, number][] = [
        [0.055, -1.05, 0.006],
        [0.08, 0.95, 0.0045],
      ];
      for (const [len, ang, wd] of hands) {
        const piv = new THREE.Group();
        piv.position.y = 0.0175;
        piv.rotation.y = ang;
        box(piv, wd, 0.0015, len, m.black, 0, 0, -len / 2 + 0.01);
        g.add(piv);
      }
      cyl(g, 0.005, 0.005, 0.004, m.black, 0, 0.018, 0, 16);
      break;
    }
    case "korb":
      paintable(
        lath(
          g,
          "basket",
          [
            [0, -0.06],
            [0.11, -0.06],
            [0.12, -0.045],
            [0.12, 0.06],
            [0.113, 0.06],
            [0.113, -0.054],
            [0, -0.054],
          ],
          m.wicker,
        ),
        true,
      );
      paintable(torus(g, 0.1165, 0.0055, m.wicker, 0.06), true);
      break;
    case "kissen":
      paintable(rbox(g, w, h, d, 0.04, m.felt), true);
      cyl(g, 0.008, 0.008, 0.004, m.felt, 0, h / 2 - 0.004, 0, 16);
      break;
    case "kleiderbuegel": {
      for (const sx of [1, -1]) {
        const arm = paintable(rbox(g, 0.215, 0.012, 0.022, 0.005, m.wood, sx * 0.1, 0, -0.01));
        arm.rotation.y = sx * 0.42;
      }
      cyl(g, 0.0035, 0.0035, 0.36, m.wood, 0, 0, -0.065, 12, [0, 0, Math.PI / 2]);
      cyl(g, 0.0018, 0.0018, 0.03, m.steel, 0, 0, 0.045, 8, [Math.PI / 2, 0, 0]);
      const hook = new THREE.Mesh(
        gm("hangerhook", () => new THREE.TorusGeometry(0.018, 0.0018, 6, 24, Math.PI * 1.3).rotateX(Math.PI / 2)),
        m.steel,
      );
      hook.position.set(-0.018, 0, 0.06);
      hook.rotation.y = -0.4;
      g.add(hook);
      break;
    }
    case "haken":
      paintable(rbox(g, 0.02, 0.05, 0.004, 0.0015, m.steel, 0, 0, -0.0155));
      paintable(cyl(g, 0.0028, 0.0028, 0.028, m.steel, 0, -0.012, -0.001, 12, [Math.PI / 2, 0, 0]));
      paintable(cyl(g, 0.0028, 0.0028, 0.018, m.steel, 0, -0.004, 0.0125, 12));
      paintable(sphere(g, 0.0042, m.steel, 0, 0.006, 0.0125));
      break;
    case "knauf":
      paintable(cyl(g, 0.007, 0.009, 0.012, m.wood, 0, -0.007, 0, 20));
      paintable(sphere(g, 0.014, m.wood, 0, 0.004, 0)).scale.set(1, 0.7, 1);
      break;

    // ---- Schule & Basteln
    case "bleistift":
      paintable(cyl(g, 0.0045, 0.0045, 0.13, m.pencil, 0, -0.0045, 0, 6));
      cyl(g, 0.0013, 0.0045, 0.02, m.woodLight, 0, 0.0705, 0, 6);
      cyl(g, 0.0003, 0.0013, 0.004, m.black, 0, 0.0825, 0, 8);
      cyl(g, 0.0047, 0.0047, 0.01, m.alu, 0, -0.0745, 0, 16);
      cyl(g, 0.0044, 0.0044, 0.008, m.eraser, 0, -0.0835, 0, 16);
      break;
    case "lineal":
      box(g, w, h, d, [m.woodLight, m.woodLight, m.ruler, m.woodLight, m.woodLight, m.woodLight]);
      break;
    case "buch": {
      const cover = look.color ? m.paint(look.color, "fabric") : m.bookCover;
      const top = look.text ? m.sign(look.text, look.color ?? "#2d6a70", w, d) : cover;
      box(g, w, h, d, [m.pages, cover, top, cover, m.pages, m.pages]);
      break;
    }
    case "papprolle":
      paintable(
        lath(
          g,
          "tube",
          [
            [0.022, -0.05],
            [0.022, 0.05],
            [0.0205, 0.05],
            [0.0205, -0.05],
            [0.022, -0.05],
          ],
          m.card,
        ),
        true,
      );
      break;
    case "schuhkarton":
      paintable(box(g, w - 0.004, h * 0.8, d - 0.004, m.card, 0, -h * 0.1, 0), true);
      paintable(box(g, w, h * 0.24, d, m.card, 0, h / 2 - h * 0.12, 0), true);
      break;
    case "eierkarton": {
      const cups: [number, number][] = [];
      for (const x of [-0.05, 0, 0.05]) for (const z of [-0.026, 0.026]) cups.push([x, z]);
      const top = new THREE.Mesh(
        plateGeo(
          "eggtop",
          () => {
            const sh = roundRect(0.16, 0.11, 0.008);
            for (const [x, z] of cups) {
              const hole = new THREE.Path();
              hole.absarc(x, -z, 0.021, 0, Math.PI * 2, true);
              sh.holes.push(hole);
            }
            return sh;
          },
          0.003,
        ),
        m.card,
      );
      top.position.y = 0.0235;
      g.add(paintable(top, true));
      for (const [x, z] of cups) {
        const c = paintable(
          lath(
            g,
            "eggcup",
            [
              [0, -0.026],
              [0.0125, -0.026],
              [0.0195, -0.016],
              [0.0215, 0.024],
              [0.0195, 0.024],
              [0.0175, -0.015],
              [0.011, -0.0235],
              [0, -0.0235],
            ],
            m.card,
            24,
          ),
          true,
        );
        c.position.set(x, 0, z);
      }
      break;
    }
    case "waescheklammer":
      for (const y of [0.0028, -0.0028]) paintable(rbox(g, 0.072, 0.0045, 0.01, 0.0015, m.woodLight, 0, y, 0));
      torus(g, 0.0035, 0.0008, m.steel, 0).rotation.z = Math.PI / 2;
      break;
    case "radiergummi":
      paintable(rbox(g, w, h, d, 0.002, m.eraser));
      break;
    case "schild": {
      const base = look.color ?? "#f1eee7";
      const top = m.sign(look.text || "Lenguini", base, w, d);
      const side = m.paint(base, "plastic");
      box(g, w, h, d, [side, side, top, side, side, side]);
      break;
    }
    case "magnet":
      cyl(g, 0.012, 0.012, 0.003, m.red, 0, 0.0015, 0, 24);
      cyl(g, 0.012, 0.012, 0.003, m.steel, 0, -0.0015, 0, 24);
      break;

    // ---- Spielen
    case "ball":
      paintable(sphere(g, 0.1, m.ball));
      break;
    case "tennisball":
      sphere(g, 0.033, m.tennis);
      break;
    case "murmel":
      sphere(g, 0.008, m.glass);
      paintable(sphere(g, 0.0055, m.blue)).scale.set(1, 0.25, 0.7);
      break;
    case "spielwuerfel":
      rbox(g, 0.018, 0.018, 0.018, 0.0025, m.die);
      break;
    case "spielfigur":
      paintable(lath(g, "pawn", [[0, -0.02], ...PAWN.slice(0, 4), [0.0045, 0.009], [0, 0.009]], m.pawn, 32));
      paintable(sphere(g, 0.0068, m.pawn, 0, 0.0132, 0));
      break;
    case "kugel":
      paintable(sphere(g, 0.025, m.woodEnd));
      break;
    case "ballon": {
      const c = s as { r: number };
      const b = paintable(sphere(g, c.r, m.latex));
      b.scale.set(1, 1.08, 1);
      paintable(cyl(g, c.r * 0.06, c.r * 0.02, c.r * 0.12, m.latex, 0, -c.r * 1.06, 0, 12));
      break;
    }

    // ---- Natur
    case "ast": {
      paintable(cyl(g, 0.012, 0.015, 0.35, [m.bark, m.woodEnd, m.woodEnd], 0, 0, 0, 12), true);
      const tw = paintable(cyl(g, 0.0035, 0.006, 0.08, m.bark, 0.022, 0.06, 0, 8), true);
      tw.rotation.z = -0.7;
      break;
    }
    case "stein":
      g.add(paintable(new THREE.Mesh(stoneGeo(), m.stone), true));
      break;
    case "tannenzapfen": {
      cyl(g, 0.006, 0.01, 0.09, m.pinecone, 0, 0, 0, 10);
      const prof = (y: number) => {
        for (let i = 1; i < PINECONE.length; i++) {
          const [r0, y0] = PINECONE[i - 1];
          const [r1, y1] = PINECONE[i];
          if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
        }
        return 0.004;
      };
      const scaleGeo = gm("conescale", () => new THREE.SphereGeometry(1, 10, 6).scale(0.009, 0.0032, 0.008).translate(0.007, 0, 0));
      for (let i = 0; i < 90; i++) {
        const y = -0.042 + (i / 90) * 0.084;
        const piv = new THREE.Group();
        piv.position.y = y;
        piv.rotation.y = i * 2.4;
        const sc = new THREE.Mesh(scaleGeo, m.pinecone);
        sc.position.x = Math.max(0.002, prof(y) - 0.009);
        sc.rotation.z = -0.45;
        sc.scale.setScalar(0.6 + 0.5 * Math.sin(Math.PI * (i / 90)));
        piv.add(sc);
        g.add(piv);
      }
      break;
    }
    case "muschel":
      g.add(new THREE.Mesh(shellGeo(), m.shell));
      break;
    case "holzscheibe":
      cyl(g, 0.08, 0.08, 0.025, [m.bark, m.rings, m.rings], 0, 0, 0, 48);
      break;
    case "blatt":
      g.add(paintable(new THREE.Mesh(leafGeo(), m.leaf)));
      cyl(g, 0.0008, 0.0012, 0.012, m.stem, -0.05, 0, 0, 6, [0, 0, Math.PI / 2]);
      break;

    // ---- Material
    case "brett":
    case "leiste":
    case "klotz":
      paintable(woodBox(g, w, h, d, m.wood));
      break;
    case "sperrholz":
      paintable(woodBox(g, w, h, d, m.plywood));
      break;
    case "karton":
      paintable(box(g, w, h, d, m.card), true);
      break;
    case "filz":
      paintable(box(g, w, h, d, m.felt), true);
      break;
    case "korkplatte":
      box(g, w, h, d, m.cork);
      break;
    case "acryl":
      box(g, w, h, d, m.acrylic);
      break;
    case "stoff":
      paintable(box(g, w, h, d, m.cloth), true);
      break;
    case "rundstab":
      paintable(cyl(g, h / 2, h / 2, w, m.woodLight, 0, 0, 0, 20, [0, 0, Math.PI / 2]));
      break;

    // ---- Formen aus dem 3D-Drucker
    case "wuerfel":
      paintable(rbox(g, w, h, d, Math.min(w, h, d) * 0.06, m.pla));
      break;
    case "zylinder":
      paintable(cyl(g, 0.025, 0.025, 0.05, m.pla, 0, 0, 0, 40));
      break;
    case "kugel3d":
      paintable(sphere(g, 0.03, m.pla));
      break;
    case "halbkugel":
      g.add(
        paintable(
          new THREE.Mesh(
            gm("hemi", () => new THREE.SphereGeometry(0.035, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.0175, 0)),
            m.pla,
          ),
        ),
      );
      paintable(cyl(g, 0.035, 0.035, 0.0006, m.pla, 0, -0.0172, 0, 32));
      break;
    case "kegel":
      paintable(cyl(g, 0.0004, 0.03, 0.06, m.pla, 0, 0, 0, 40));
      break;
    case "pyramide":
      paintable(cyl(g, 0.0004, 0.0424, 0.05, m.pla, 0, 0, 0, 4)).rotation.y = Math.PI / 4;
      break;
    case "keil":
      g.add(
        paintable(
          new THREE.Mesh(
            gm("wedge", () => {
              const sh = new THREE.Shape();
              sh.moveTo(-0.03, -0.02);
              sh.lineTo(0.03, -0.02);
              sh.lineTo(-0.03, 0.02);
              sh.closePath();
              const q = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false });
              q.translate(0, 0, -0.025);
              return q;
            }),
            m.pla,
          ),
        ),
      );
      break;
    case "ring":
      g.add(
        paintable(
          new THREE.Mesh(
            gm("torus", () => new THREE.TorusGeometry(0.03, 0.008, 16, 48).rotateX(Math.PI / 2)),
            m.pla,
          ),
        ),
      );
      break;

    // ---- Licht & Bewegung
    case "batterie":
      box(g, 0.026, 0.048, 0.017, m.label);
      cyl(g, 0.004, 0.004, 0.006, m.steel, -0.006, 0.027, 0, 12);
      cyl(g, 0.0045, 0.0045, 0.006, m.steel, 0.006, 0.027, 0, 6);
      break;
    case "akkupack":
      box(g, 0.064, 0.012, 0.058, m.black, 0, -0.003, 0);
      for (let k = 0; k < 4; k++) cyl(g, 0.0072, 0.0072, 0.05, k % 2 ? m.copper : m.steel, 0, 0.004, -0.021 + k * 0.014, 18, [0, 0, Math.PI / 2]);
      break;
    case "schalter":
      box(g, 0.03, 0.012, 0.02, m.black, 0, -0.004, 0);
      cyl(g, 0.0025, 0.002, 0.016, m.steel, 0.003, 0.009, 0, 10, [0, 0, -0.4]);
      break;
    case "led": {
      cyl(g, 0.011, 0.013, 0.02, m.plastic, 0, -0.015, 0, 20);
      const b = sphere(g, 0.017, m.bulb(), 0, 0.01, 0);
      b.userData.bulb = true;
      break;
    }
    case "birne": {
      cyl(g, 0.0135, 0.0135, 0.025, m.alu, 0, -0.04, 0, 20);
      const b = sphere(g, 0.03, m.bulb(), 0, 0.015, 0);
      b.scale.set(1, 1.15, 1);
      b.userData.bulb = true;
      break;
    }
    case "solar":
      box(g, 0.11, 0.004, 0.06, m.solar);
      break;
    case "motor":
      cyl(g, 0.015, 0.015, 0.04, m.tin, -0.004, 0, 0, 24, [0, 0, Math.PI / 2]);
      cyl(g, 0.0022, 0.0022, 0.012, m.steel, 0.022, 0, 0, 10, [0, 0, Math.PI / 2]);
      box(g, 0.004, 0.006, 0.004, m.copper, -0.026, 0.006, 0.006);
      box(g, 0.004, 0.006, 0.004, m.copper, -0.026, 0.006, -0.006);
      break;
    case "rad":
    case "radgross": {
      const c = s as { r: number; h: number };
      cyl(g, c.r, c.r, c.h, m.rubber, 0, 0, 0, 40);
      paintable(cyl(g, c.r * 0.62, c.r * 0.62, c.h + 0.002, m.plastic, 0, 0, 0, 32));
      cyl(g, c.r * 0.16, c.r * 0.16, c.h + 0.006, m.steel, 0, 0, 0, 16);
      break;
    }
    case "zahnrad":
      g.add(paintable(new THREE.Mesh(gearGeo(0.03, 0.008, 14), m.alu)));
      break;

    // ---- Wasserkocher
    case "heizplatte":
      cyl(g, 0.08, 0.08, 0.018, m.black, 0, -0.003, 0, 40);
      cyl(g, 0.072, 0.072, 0.008, m.steel, 0, 0.008, 0, 40);
      cyl(g, 0.015, 0.015, 0.012, m.copper, 0, -0.008, 0, 16);
      break;
    case "kanne":
      paintable(cyl(g, 0.075, 0.07, 0.19, m.white, 0, 0, 0, 40));
      cyl(g, 0.012, 0.012, 0.15, m.glass, 0.074, 0, 0, 12);
      break;
    case "deckel":
      paintable(cyl(g, 0.05, 0.05, 0.012, m.white, 0, 0, 0, 32));
      box(g, 0.03, 0.01, 0.012, m.black, 0, 0.01, 0);
      break;
    case "griff":
      paintable(rbox(g, 0.03, 0.14, 0.04, 0.008, m.black));
      break;
    case "thermostat":
      box(g, 0.035, 0.008, 0.025, m.plastic, 0, -0.002, 0);
      box(g, 0.012, 0.004, 0.008, m.copper, 0.008, 0.004, 0);
      break;
    default:
      if (s.kind === "box") box(g, ...s.size, m.plastic);
      else if (s.kind === "cyl") cyl(g, s.r, s.r, s.h, m.plastic);
      else if (s.kind === "ball") sphere(g, s.r, m.plastic);
      else box(g, s.half[0] * 2, s.half[1] * 2, s.half[2] * 2, m.plastic);
  }
  // Farbe und Muster
  if (def.paint && (look.color || look.pattern) && def.id !== "schild" && def.id !== "buch") {
    const hex = look.color ?? "#f1eee7";
    const pm = m.paint(hex, def.paint, look.pattern);
    g.traverse((o) => {
      if (!o.userData.paint) return;
      const mesh = o as THREE.Mesh;
      mesh.material = o.userData.tint && !look.pattern && !Array.isArray(mesh.material) ? m.tint(mesh.material, hex) : pm;
    });
  }
  g.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  return g;
}

/** Name eines Teils in der Zielsprache, ggf. ohne Artikel (Liste) */
export function partName(def: PartDef, lang: Lang, article = true) {
  const n = def.name[lang];
  if (article || lang === "en") return n;
  return n.replace(/^(der|die|das|el|la|los|las|le|la|les|l’)\s?/i, "");
}
