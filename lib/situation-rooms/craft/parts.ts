import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Teile der Werkbank (Ideenwerkstatt): jedes mit echten Maßen, Gewicht, Preis, Flächen zum Anbauen,
 * Form für die Physik und – je nach Rolle – Stromkreis, Antrieb, Flügel, Lenkung oder Federung.
 * Namen in den vier Lenguini-Sprachen (Deutsch mit Artikel), damit beim Bauen Wörter hängen bleiben.
 * Maße in Metern, Ursprung in der Mitte des Teils.
 */
export type Lang = "de" | "en" | "es" | "fr";
export type Cat = "material" | "formen" | "fahrwerk" | "flug" | "strom" | "deko" | "kocher";
export type V3 = [number, number, number];

export type Shape =
  | { kind: "box"; size: V3 }
  | { kind: "cyl"; r: number; h: number }
  | { kind: "ball"; r: number }
  /** konvexe Hülle (Kegel, Halbkugel, Keil, Vase …): Punkte flach, halbe Ausdehnung, Volumen */
  | { kind: "hull"; pts: number[]; half: V3; vol: number };

/** Fläche zum Anbauen: Punkt und nach außen zeigende Normale (lokal) */
export interface Face {
  p: V3;
  n: V3;
}

export type ElecKind = "battery" | "solar" | "lamp" | "led" | "motor" | "switch" | "heater";
export type Finish = "wood" | "pla" | "glaze" | "fabric" | "plastic";

export interface PartDef {
  id: string;
  cat: Cat;
  name: Record<Lang, string>;
  /** Form für Physik, Überlappung und Bodenkontakt (Zylinder: Achse entlang y) */
  shape: Shape;
  /** kg */
  mass: number;
  /** € (Material) */
  price: number;
  faces: Face[];
  /** dreht sich um die Normale der Fläche, an der es sitzt (Rad, Propeller, Zahnrad) */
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
  /** lässt sich lackieren / in anderer Farbe drucken */
  paint?: Finish;
  /** trägt eine Beschriftung */
  text?: boolean;
  /** hohl (Lampenschirm): andere Teile dürfen hineinragen */
  hollow?: boolean;
  /** Motor: Leerlauf-Drehzahl je Volt (rad/s), Drehmoment-Faktor, Eignung für Propeller, Nennspannung */
  motor?: { radPerVolt: number; torque: number; prop: number; vnom: number };
  /** Propeller: größter Schub (N) an einem Brushless-Motor bei Nennspannung */
  thrust?: number;
  /** Tragfläche mit gewölbtem Profil: Auftrieb schon bei 0° (Anstellwinkel-Versatz in rad) */
  wing?: number;
  /** Ruder mit Servo: schlägt auf Steuerbefehl aus */
  flap?: boolean;
  /** Lenkservo: größter Lenkwinkel (rad) um die eigene Hochachse */
  steer?: number;
  /** Federbein: Federweg (m), Federsteifigkeit (N/m), Dämpfung (N·s/m) entlang der eigenen Hochachse */
  spring?: { travel: number; k: number; c: number };
  /** Empfänger der Fernsteuerung oder Flugsteuerung (Lagestabilisierung) */
  role?: "receiver" | "flightctl";
  /** Heliumfüllung (m³) */
  gas?: number;
  /** Lichtfarbe, wenn es leuchtet */
  glow?: string;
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

// Profile der Drehkörper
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

export const PARTS: PartDef[] = [
  // ---------------------------------------------------------------- Material & Zuschnitt
  { id: "brett", cat: "material", name: N("das Holzbrett", "wooden board", "la tabla de madera", "la planche en bois"), shape: { kind: "box", size: [0.4, 0.018, 0.2] }, mass: 0.62, price: 3.5, faces: boxFaces(0.4, 0.018, 0.2), resize: sheet(0.006, 0.04), paint: "wood" },
  { id: "sperrholz", cat: "material", name: N("das Sperrholz", "plywood", "el contrachapado", "le contreplaqué"), shape: { kind: "box", size: [0.3, 0.004, 0.3] }, mass: 0.22, price: 2.5, faces: boxFaces(0.3, 0.004, 0.3), resize: sheet(0.003, 0.012), paint: "wood" },
  { id: "balsa", cat: "material", name: N("das Balsaholz", "balsa wood", "la madera de balsa", "le balsa"), shape: { kind: "box", size: [0.3, 0.003, 0.1] }, mass: 0.0144, price: 2.2, faces: boxFaces(0.3, 0.003, 0.1), resize: sheet(0.0015, 0.01), paint: "wood" },
  { id: "depron", cat: "material", name: N("die Schaumstoffplatte", "foam board", "la plancha de espuma", "la plaque de mousse"), shape: { kind: "box", size: [0.4, 0.006, 0.25] }, mass: 0.024, price: 1.8, faces: boxFaces(0.4, 0.006, 0.25), resize: sheet(0.003, 0.02), paint: "plastic" },
  { id: "karton", cat: "material", name: N("die Wellpappe", "corrugated card", "el cartón ondulado", "le carton ondulé"), shape: { kind: "box", size: [0.3, 0.005, 0.3] }, mass: 0.05, price: 0.5, faces: boxFaces(0.3, 0.005, 0.3), resize: sheet(0.003, 0.008), paint: "plastic" },
  { id: "acryl", cat: "material", name: N("die Acrylplatte", "acrylic sheet", "la lámina de metacrilato", "la plaque en acrylique"), shape: { kind: "box", size: [0.2, 0.004, 0.2] }, mass: 0.19, price: 4.0, faces: boxFaces(0.2, 0.004, 0.2), resize: sheet(0.002, 0.01) },
  { id: "carbon", cat: "material", name: N("die Carbonplatte", "carbon sheet", "la placa de carbono", "la plaque carbone"), shape: { kind: "box", size: [0.2, 0.002, 0.1] }, mass: 0.062, price: 9.0, faces: boxFaces(0.2, 0.002, 0.1), resize: sheet(0.001, 0.005) },
  { id: "leiste", cat: "material", name: N("die Holzleiste", "wooden batten", "el listón", "le tasseau"), shape: { kind: "box", size: [0.3, 0.03, 0.03] }, mass: 0.14, price: 1.2, faces: boxFaces(0.3, 0.03, 0.03), resize: { min: [0.04, 0.008, 0.008], max: [1.2, 0.05, 0.05] }, paint: "wood" },
  { id: "rohr", cat: "material", name: N("das Alurohr", "aluminium tube", "el tubo de aluminio", "le tube en aluminium"), shape: { kind: "box", size: [0.4, 0.025, 0.025] }, mass: 0.12, price: 3.0, faces: boxFaces(0.4, 0.025, 0.025), resize: { min: [0.04, 0.025, 0.025], max: [1.2, 0.025, 0.025] } },
  { id: "carbonrohr", cat: "material", name: N("das Carbonrohr", "carbon tube", "el tubo de carbono", "le tube carbone"), shape: { kind: "box", size: [0.5, 0.01, 0.01] }, mass: 0.02, price: 4.0, faces: boxFaces(0.5, 0.01, 0.01), resize: { min: [0.04, 0.01, 0.01], max: [1.4, 0.01, 0.01] } },
  { id: "klotz", cat: "material", name: N("der Holzklotz", "wooden block", "el taco de madera", "le cube en bois"), shape: { kind: "box", size: [0.08, 0.08, 0.08] }, mass: 0.3, price: 1.0, faces: boxFaces(0.08, 0.08, 0.08), resize: { min: [0.02, 0.02, 0.02], max: [0.3, 0.3, 0.3] }, paint: "wood" },
  { id: "dose", cat: "material", name: N("die Blechdose", "tin can", "la lata", "la boîte de conserve"), shape: { kind: "cyl", r: 0.037, h: 0.11 }, mass: 0.05, price: 0, faces: cylFaces(0.037, 0.11), displace: 0.00047 },
  { id: "flasche", cat: "material", name: N("die Plastikflasche", "plastic bottle", "la botella de plástico", "la bouteille en plastique"), shape: { kind: "cyl", r: 0.045, h: 0.3 }, mass: 0.04, price: 0, faces: cylFaces(0.045, 0.3), displace: 0.0016 },

  // ---------------------------------------------------------------- Formen aus dem 3D-Drucker (PLA, 20 % Füllung)
  { id: "wuerfel", cat: "formen", name: N("der Würfel", "cube", "el cubo", "le cube"), shape: { kind: "box", size: [0.05, 0.05, 0.05] }, mass: 0.044, price: 1.3, faces: boxFaces(0.05, 0.05, 0.05), resize: { min: [0.01, 0.01, 0.01], max: [0.25, 0.25, 0.25] }, paint: "pla" },
  { id: "zylinder", cat: "formen", name: N("der Zylinder", "cylinder", "el cilindro", "le cylindre"), shape: { kind: "cyl", r: 0.025, h: 0.05 }, mass: 0.034, price: 1.0, faces: cylFaces(0.025, 0.05), paint: "pla" },
  { id: "kugel3d", cat: "formen", name: N("die Kugel", "sphere", "la esfera", "la sphère"), shape: { kind: "ball", r: 0.03 }, mass: 0.04, price: 1.2, faces: [{ p: [0, -0.03, 0], n: [0, -1, 0] }, { p: [0, 0.03, 0], n: [0, 1, 0] }], paint: "pla" },
  {
    id: "halbkugel",
    cat: "formen",
    name: N("die Halbkugel", "hemisphere", "la semiesfera", "la demi-sphère"),
    shape: hull([...ring(0.035, -0.0175), ...ring(0.0303, 0.0), ...ring(0.0175, 0.0128), [0, 0.0175, 0]], 0.0000898),
    mass: 0.031,
    price: 1.0,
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

  // ---------------------------------------------------------------- Fahrwerk
  { id: "chassis", cat: "fahrwerk", name: N("das Fahrgestell", "chassis", "el chasis", "le châssis"), shape: { kind: "box", size: [0.32, 0.03, 0.13] }, mass: 0.18, price: 8.0, faces: boxFaces(0.32, 0.03, 0.13), resize: { min: [0.12, 0.03, 0.08], max: [0.8, 0.03, 0.4] } },
  { id: "rad", cat: "fahrwerk", name: N("das Rad", "wheel", "la rueda", "la roue"), shape: { kind: "cyl", r: 0.05, h: 0.028 }, mass: 0.08, price: 2.0, faces: upDown(0.028), spin: true, friction: 1.4 },
  { id: "radgross", cat: "fahrwerk", name: N("das große Rad", "large wheel", "la rueda grande", "la grande roue"), shape: { kind: "cyl", r: 0.1, h: 0.035 }, mass: 0.2, price: 4.0, faces: upDown(0.035), spin: true, friction: 1.4 },
  { id: "gelaende", cat: "fahrwerk", name: N("der Geländereifen", "off-road tyre", "el neumático todoterreno", "le pneu tout-terrain"), shape: { kind: "cyl", r: 0.065, h: 0.042 }, mass: 0.12, price: 5.0, faces: upDown(0.042), spin: true, friction: 1.7 },
  { id: "achse", cat: "fahrwerk", name: N("die Achse", "axle", "el eje", "l’essieu"), shape: { kind: "box", size: [0.25, 0.008, 0.008] }, mass: 0.1, price: 1.0, faces: [{ p: [0, -0.004, 0], n: [0, -1, 0] }, { p: [-0.125, 0, 0], n: [-1, 0, 0] }, { p: [0, 0, -0.004], n: [0, 0, -1] }] },
  {
    id: "lenkservo",
    cat: "fahrwerk",
    name: N("der Lenkservo", "steering servo", "el servo de dirección", "le servo de direction"),
    shape: { kind: "box", size: [0.04, 0.036, 0.02] },
    mass: 0.04,
    price: 6.0,
    faces: [{ p: [0, 0, -0.01], n: [0, 0, -1] }, { p: [0, -0.018, 0], n: [0, -1, 0] }, { p: [-0.02, 0, 0], n: [-1, 0, 0] }],
    steer: 0.45,
  },
  {
    id: "federbein",
    cat: "fahrwerk",
    name: N("das Federbein", "suspension strut", "el amortiguador", "l’amortisseur"),
    shape: { kind: "box", size: [0.026, 0.07, 0.026] },
    mass: 0.03,
    price: 4.0,
    faces: [{ p: [0, 0, -0.013], n: [0, 0, -1] }, { p: [-0.013, 0, 0], n: [-1, 0, 0] }, { p: [0, -0.035, 0], n: [0, -1, 0] }],
    spring: { travel: 0.012, k: 420, c: 9 },
  },
  {
    id: "getriebemotor",
    cat: "fahrwerk",
    name: N("der Getriebemotor", "gear motor", "el motorreductor", "le motoréducteur"),
    shape: { kind: "box", size: [0.065, 0.022, 0.019] },
    mass: 0.03,
    price: 2.5,
    faces: [{ p: [0, -0.011, 0], n: [0, -1, 0] }, { p: [0, 0, -0.0095], n: [0, 0, -1] }, { p: [-0.0325, 0, 0], n: [-1, 0, 0] }, { p: [0, 0.011, 0], n: [0, 1, 0] }],
    elec: { kind: "motor", volt: 3, max: 9 },
    motor: { radPerVolt: 3.5, torque: 0.06, prop: 0.05, vnom: 6 },
    terminals: [
      [-0.034, 0.004, 0.005],
      [-0.034, 0.004, -0.005],
    ],
  },
  { id: "karosserie", cat: "fahrwerk", name: N("die Karosserie", "car body", "la carrocería", "la carrosserie"), shape: { kind: "box", size: [0.3, 0.07, 0.15] }, mass: 0.06, price: 6.0, faces: boxFaces(0.3, 0.07, 0.15), resize: { min: [0.1, 0.03, 0.06], max: [0.8, 0.2, 0.4] }, paint: "plastic" },
  {
    id: "scheinwerfer",
    cat: "fahrwerk",
    name: N("der Scheinwerfer", "headlight", "el faro", "le phare"),
    shape: { kind: "cyl", r: 0.012, h: 0.016 },
    mass: 0.006,
    price: 1.8,
    faces: [{ p: [0, -0.008, 0], n: [0, -1, 0] }],
    elec: { kind: "led", volt: 2.8, max: 12 },
    glow: "#fff4dc",
    terminals: [
      [-0.006, -0.006, 0.011],
      [0.006, -0.006, 0.011],
    ],
  },
  {
    id: "ruecklicht",
    cat: "fahrwerk",
    name: N("das Rücklicht", "tail light", "la luz trasera", "le feu arrière"),
    shape: { kind: "box", size: [0.03, 0.008, 0.014] },
    mass: 0.004,
    price: 1.2,
    faces: [{ p: [0, -0.004, 0], n: [0, -1, 0] }],
    elec: { kind: "led", volt: 1.9, max: 12 },
    glow: "#ff2a14",
    terminals: [
      [-0.016, -0.002, 0.004],
      [-0.016, -0.002, -0.004],
    ],
  },
  { id: "zahnrad", cat: "fahrwerk", name: N("das Zahnrad", "gear", "el engranaje", "l’engrenage"), shape: { kind: "cyl", r: 0.03, h: 0.008 }, mass: 0.03, price: 1.5, faces: upDown(0.008), spin: true },
  { id: "kugel", cat: "fahrwerk", name: N("die Holzkugel", "wooden ball", "la bola de madera", "la boule en bois"), shape: { kind: "ball", r: 0.025 }, mass: 0.04, price: 0.6, faces: [{ p: [0, -0.025, 0], n: [0, -1, 0] }, { p: [0, 0.025, 0], n: [0, 1, 0] }] },

  // ---------------------------------------------------------------- Fliegen
  {
    id: "brushless",
    cat: "flug",
    name: N("der Brushless-Motor", "brushless motor", "el motor sin escobillas", "le moteur brushless"),
    shape: { kind: "cyl", r: 0.014, h: 0.03 },
    mass: 0.03,
    price: 12.0,
    faces: [{ p: [0, -0.015, 0], n: [0, -1, 0] }, { p: [0, 0.015, 0], n: [0, 1, 0] }],
    elec: { kind: "motor", volt: 6, max: 17 },
    motor: { radPerVolt: 8, torque: 0.012, prop: 1, vnom: 11.1 },
    terminals: [
      [-0.008, -0.012, 0.012],
      [0.008, -0.012, 0.012],
    ],
  },
  { id: "propeller", cat: "flug", name: N("der kleine Propeller", "small propeller", "la hélice pequeña", "la petite hélice"), shape: { kind: "cyl", r: 0.065, h: 0.012 }, mass: 0.006, price: 1.5, faces: upDown(0.012), spin: true, thrust: 3.2 },
  { id: "propgross", cat: "flug", name: N("der große Propeller", "large propeller", "la hélice grande", "la grande hélice"), shape: { kind: "cyl", r: 0.1, h: 0.014 }, mass: 0.012, price: 3.0, faces: upDown(0.014), spin: true, thrust: 7.5 },
  {
    id: "tragflaeche",
    cat: "flug",
    name: N("die Tragfläche", "wing", "el ala", "l’aile"),
    shape: { kind: "box", size: [0.7, 0.014, 0.13] },
    mass: 0.055,
    price: 8.0,
    faces: boxFaces(0.7, 0.014, 0.13),
    resize: { min: [0.15, 0.008, 0.05], max: [1.6, 0.03, 0.3] },
    wing: 0.06,
    paint: "plastic",
  },
  {
    id: "ruder",
    cat: "flug",
    name: N("das Ruder mit Servo", "control surface with servo", "el timón con servo", "la gouverne avec servo"),
    shape: { kind: "box", size: [0.16, 0.004, 0.06] },
    mass: 0.016,
    price: 7.0,
    faces: boxFaces(0.16, 0.004, 0.06),
    resize: { min: [0.04, 0.003, 0.03], max: [0.6, 0.01, 0.2] },
    flap: true,
    paint: "plastic",
  },
  { id: "ballon", cat: "flug", name: N("der Heliumballon", "helium balloon", "el globo de helio", "le ballon à hélium"), shape: { kind: "ball", r: 0.15 }, mass: 0.0074, price: 2.5, faces: [{ p: [0, -0.15, 0], n: [0, -1, 0] }], gas: 0.0141, paint: "plastic" },
  { id: "ballongross", cat: "flug", name: N("der Wetterballon", "weather balloon", "el globo meteorológico", "le ballon-sonde"), shape: { kind: "ball", r: 0.4 }, mass: 0.106, price: 18.0, faces: [{ p: [0, -0.4, 0], n: [0, -1, 0] }], gas: 0.268, paint: "plastic" },

  // ---------------------------------------------------------------- Strom & Steuerung
  {
    id: "batterie",
    cat: "strom",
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
    cat: "strom",
    name: N("der Batteriehalter (4 × AA)", "battery holder (4 × AA)", "el portapilas (4 × AA)", "le boîtier à piles (4 × AA)"),
    shape: { kind: "box", size: [0.064, 0.018, 0.058] },
    mass: 0.12,
    price: 3.0,
    faces: boxFaces(0.064, 0.018, 0.058),
    elec: { kind: "battery", volt: 6 },
    terminals: [
      [-0.034, 0.004, 0.02],
      [-0.034, 0.004, -0.02],
    ],
  },
  {
    id: "lipo",
    cat: "strom",
    name: N("der Lithium-Akku (11,1 V)", "lithium battery (11.1 V)", "la batería de litio (11,1 V)", "la batterie lithium (11,1 V)"),
    shape: { kind: "box", size: [0.07, 0.024, 0.035] },
    mass: 0.11,
    price: 18.0,
    faces: boxFaces(0.07, 0.024, 0.035),
    elec: { kind: "battery", volt: 11.1 },
    terminals: [
      [-0.037, 0.002, 0.008],
      [-0.037, 0.002, -0.008],
    ],
  },
  {
    id: "solar",
    cat: "strom",
    name: N("die Solarzelle", "solar cell", "la célula solar", "la cellule solaire"),
    shape: { kind: "box", size: [0.11, 0.004, 0.06] },
    mass: 0.03,
    price: 4.0,
    faces: boxFaces(0.11, 0.004, 0.06),
    elec: { kind: "solar", volt: 5 },
    terminals: [
      [-0.056, 0, 0.015],
      [-0.056, 0, -0.015],
    ],
  },
  {
    id: "schalter",
    cat: "strom",
    name: N("der Schalter", "switch", "el interruptor", "l’interrupteur"),
    shape: { kind: "box", size: [0.03, 0.02, 0.02] },
    mass: 0.01,
    price: 1.0,
    faces: boxFaces(0.03, 0.02, 0.02),
    elec: { kind: "switch", volt: 0 },
    terminals: [
      [-0.016, -0.004, 0],
      [0.016, -0.004, 0],
    ],
  },
  {
    id: "led",
    cat: "strom",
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
    cat: "strom",
    name: N("die Glühbirne (230 V)", "light bulb (230 V)", "la bombilla (230 V)", "l’ampoule (230 V)"),
    shape: { kind: "cyl", r: 0.03, h: 0.105 },
    mass: 0.04,
    price: 1.0,
    faces: [{ p: [0, -0.0525, 0], n: [0, -1, 0] }],
    elec: { kind: "lamp", volt: 180, max: 250 },
    terminals: [
      [-0.012, -0.045, 0],
      [0.012, -0.045, 0],
    ],
  },
  {
    id: "motor",
    cat: "strom",
    name: N("der Elektromotor", "electric motor", "el motor eléctrico", "le moteur électrique"),
    shape: { kind: "box", size: [0.05, 0.03, 0.03] },
    mass: 0.06,
    price: 3.0,
    faces: [{ p: [0, -0.015, 0], n: [0, -1, 0] }, { p: [-0.025, 0, 0], n: [-1, 0, 0] }, { p: [0, 0, -0.015], n: [0, 0, -1] }, { p: [0.025, 0, 0], n: [1, 0, 0] }],
    elec: { kind: "motor", volt: 1.5, max: 12 },
    motor: { radPerVolt: 2, torque: 0.02, prop: 0.15, vnom: 6 },
    terminals: [
      [-0.027, 0.006, 0.006],
      [-0.027, 0.006, -0.006],
    ],
  },
  { id: "empfaenger", cat: "strom", name: N("der Empfänger", "receiver", "el receptor", "le récepteur"), shape: { kind: "box", size: [0.035, 0.012, 0.022] }, mass: 0.008, price: 15.0, faces: boxFaces(0.035, 0.012, 0.022), role: "receiver" },
  { id: "flugsteuerung", cat: "strom", name: N("die Flugsteuerung", "flight controller", "la controladora de vuelo", "le contrôleur de vol"), shape: { kind: "box", size: [0.036, 0.008, 0.036] }, mass: 0.01, price: 25.0, faces: boxFaces(0.036, 0.008, 0.036), role: "flightctl" },

  // ---------------------------------------------------------------- Gestalten
  { id: "schild", cat: "deko", name: N("das Schild", "sign", "el letrero", "la plaque"), shape: { kind: "box", size: [0.12, 0.003, 0.04] }, mass: 0.012, price: 1.5, faces: boxFaces(0.12, 0.003, 0.04), resize: { min: [0.04, 0.002, 0.02], max: [0.6, 0.01, 0.3] }, text: true, paint: "plastic" },
  { id: "stoff", cat: "deko", name: N("das Segeltuch", "sailcloth", "la lona", "la toile"), shape: { kind: "box", size: [0.3, 0.4, 0.002] }, mass: 0.04, price: 2.0, faces: [{ p: [0, -0.2, 0], n: [0, -1, 0] }, { p: [0, 0, -0.001], n: [0, 0, -1] }], resize: { min: [0.05, 0.05, 0.002], max: [1.2, 1.2, 0.002] }, paint: "fabric" },
  { id: "lampenschirm", cat: "deko", name: N("der Lampenschirm", "lampshade", "la pantalla", "l’abat-jour"), shape: hull([...ring(0.09, -0.06), ...ring(0.055, 0.06)], 0.002), mass: 0.06, price: 9.0, faces: upDown(0.12), displace: 0.0001, hollow: true, paint: "fabric" },
  { id: "vase", cat: "deko", name: N("die Vase", "vase", "el jarrón", "le vase"), shape: hull(lathe(VASE), 0.0014), mass: 0.45, price: 12.0, faces: upDown(0.2), displace: 0.0014, paint: "glaze" },
  { id: "schale", cat: "deko", name: N("die Schale", "bowl", "el cuenco", "le bol"), shape: hull(lathe(BOWL), 0.0006), mass: 0.3, price: 8.0, faces: upDown(0.05), displace: 0.0006, paint: "glaze" },
  { id: "knauf", cat: "deko", name: N("der Knauf", "knob", "el pomo", "le bouton"), shape: { kind: "cyl", r: 0.015, h: 0.026 }, mass: 0.008, price: 0.8, faces: upDown(0.026), paint: "wood" },
  { id: "magnet", cat: "deko", name: N("der Magnet", "magnet", "el imán", "l’aimant"), shape: { kind: "cyl", r: 0.012, h: 0.006 }, mass: 0.01, price: 1.0, faces: upDown(0.006) },
  { id: "korken", cat: "deko", name: N("der Korken", "cork", "el corcho", "le bouchon"), shape: { kind: "cyl", r: 0.012, h: 0.04 }, mass: 0.004, price: 0.2, faces: cylFaces(0.012, 0.04) },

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
  { id: "kanne", cat: "kocher", name: N("der Kannenkörper", "kettle body", "el cuerpo del hervidor", "le corps de la bouilloire"), shape: { kind: "cyl", r: 0.075, h: 0.19 }, mass: 0.25, price: 0, faces: cylFaces(0.075, 0.19), displace: 0.0031 },
  { id: "deckel", cat: "kocher", name: N("der Deckel", "lid", "la tapa", "le couvercle"), shape: { kind: "cyl", r: 0.05, h: 0.012 }, mass: 0.05, price: 0, faces: upDown(0.012) },
  { id: "griff", cat: "kocher", name: N("der Griff", "handle", "el asa", "la poignée"), shape: { kind: "box", size: [0.03, 0.14, 0.04] }, mass: 0.08, price: 0, faces: boxFaces(0.03, 0.14, 0.04) },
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
  { id: "material", name: N("Material", "Materials", "Materiales", "Matériaux") },
  { id: "formen", name: N("3D-Druck", "3D print", "Impresión 3D", "Impression 3D") },
  { id: "fahrwerk", name: N("Fahrwerk", "Chassis", "Chasis", "Châssis") },
  { id: "flug", name: N("Fliegen", "Flight", "Vuelo", "Vol") },
  { id: "strom", name: N("Strom & Steuerung", "Power & control", "Energía y control", "Énergie et commande") },
  { id: "deko", name: N("Gestalten", "Design", "Diseño", "Design") },
  { id: "kocher", name: N("Wasserkocher", "Kettle", "Hervidor", "Bouilloire") },
];

/** Verbindung beim Anbauen: Haltekraft in N (Fallprobe) und Preis je Stelle */
export type Conn = "schraube" | "kleber" | "band";
export const CONNS: { id: Conn; name: Record<Lang, string>; strength: number; price: number }[] = [
  { id: "schraube", name: N("Schraube", "Screw", "Tornillo", "Vis"), strength: 420, price: 0.1 },
  { id: "kleber", name: N("Heißkleber", "Hot glue", "Silicona caliente", "Colle chaude"), strength: 95, price: 0.05 },
  { id: "band", name: N("Klebeband", "Tape", "Cinta adhesiva", "Ruban adhésif"), strength: 28, price: 0.03 },
];
export const CONN = new Map(CONNS.map((c) => [c.id, c]));

/** Lackfarben und Filamente: gedeckte, echte Farbtöne */
export const PAINTS: { id: string; hex: string; name: Record<Lang, string> }[] = [
  { id: "weiss", hex: "#f1eee7", name: N("Weiß", "White", "Blanco", "Blanc") },
  { id: "schwarz", hex: "#232323", name: N("Schwarz", "Black", "Negro", "Noir") },
  { id: "grau", hex: "#8b8e91", name: N("Grau", "Grey", "Gris", "Gris") },
  { id: "rot", hex: "#a8352a", name: N("Rot", "Red", "Rojo", "Rouge") },
  { id: "orange", hex: "#e2621f", name: N("Orange", "Orange", "Naranja", "Orange") },
  { id: "gelb", hex: "#e3b322", name: N("Gelb", "Yellow", "Amarillo", "Jaune") },
  { id: "gruen", hex: "#4d7744", name: N("Grün", "Green", "Verde", "Vert") },
  { id: "petrol", hex: "#2d6a70", name: N("Petrol", "Teal", "Petróleo", "Pétrole") },
  { id: "blau", hex: "#2d5a87", name: N("Blau", "Blue", "Azul", "Bleu") },
  { id: "hellblau", hex: "#9bbad3", name: N("Hellblau", "Light blue", "Azul claro", "Bleu clair") },
  { id: "rosa", hex: "#dea7a0", name: N("Rosa", "Pink", "Rosa", "Rose") },
  { id: "braun", hex: "#77513a", name: N("Braun", "Brown", "Marrón", "Marron") },
];

/**
 * Teil mit eigenen Maßen (Zuschnitt): Form, Flächen, Gewicht und Preis wachsen mit dem Volumen.
 * Ohne Maße oder bei festen Teilen das Teil aus dem Katalog.
 */
const sized = new Map<string, PartDef>();
export function defFor(id: string, dim?: V3 | null): PartDef | undefined {
  const base = PART.get(id);
  if (!base || !dim || !base.resize || base.shape.kind !== "box") return base;
  const s0 = base.shape.size;
  const d = dim.map((v, k) => THREE.MathUtils.clamp(v, base.resize!.min[k], base.resize!.max[k])) as V3;
  if (d.every((v, k) => Math.abs(v - s0[k]) < 1e-6)) return base;
  const key = `${id}|${d.map((v) => v.toFixed(4)).join(",")}`;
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

/** Standardmaße eines Teils (Zuschnitt) */
export const baseSize = (def: PartDef): V3 | null => (def.resize && def.shape.kind === "box" ? def.shape.size : null);

// ---------------------------------------------------------------------------
// Aussehen
// ---------------------------------------------------------------------------

export interface CraftMats {
  wood: THREE.Material;
  woodEnd: THREE.Material;
  plywood: THREE.Material;
  balsa: THREE.Material;
  foam: THREE.Material;
  card: THREE.Material;
  acrylic: THREE.Material;
  carbon: THREE.Material;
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
  pcb: THREE.Material;
  glass: THREE.Material;
  bottle: THREE.Material;
  cork: THREE.Material;
  cloth: THREE.Material;
  ceramic: THREE.Material;
  latex: THREE.Material;
  /** leuchtet, wenn Strom fließt (Farbe wird umgestellt) */
  bulb: () => THREE.MeshStandardMaterial;
  solar: THREE.Material;
  label: THREE.Material;
  lipo: THREE.Material;
  /** Lack / Filament / Glasur / Stoff in einer Farbe */
  paint: (hex: string, finish: Finish) => THREE.Material;
  /** Schild mit Schrift */
  sign: (text: string, hex: string | undefined, w: number, d: number) => THREE.Material;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function woodTexture(base = "#c79a62", seed = 7, lines = 70) {
  const t = canvasTex(512, 128, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 128);
    let s = seed;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < lines; i++) {
      const y = r() * 128;
      g.strokeStyle = `rgba(${110 + r() * 30},${70 + r() * 20},${35},${0.08 + r() * 0.16})`;
      g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * (2 + r() * 3));
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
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

const lipoTexture = () =>
  canvasTex(256, 128, (g) => {
    g.fillStyle = "#26292c";
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#d8d3c8";
    g.fillRect(0, 86, 256, 42);
    g.fillStyle = "#e9e4da";
    g.font = "700 30px ui-sans-serif, system-ui, sans-serif";
    g.fillText("3S 1300 mAh", 16, 48);
    g.font = "500 20px ui-sans-serif, system-ui, sans-serif";
    g.fillText("Li-Po · 11.1 V · 25C", 16, 74);
    g.fillStyle = "#26292c";
    g.font = "600 17px ui-sans-serif, system-ui, sans-serif";
    g.fillText("NICHT KURZSCHLIESSEN", 16, 113);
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

function carbonTexture() {
  const t = canvasTex(64, 64, (g) => {
    g.fillStyle = "#1b1c1e";
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        g.fillStyle = (x + y) % 2 ? "#2a2c2f" : "#141516";
        g.fillRect(x * 8, y * 8, 8, 8);
        g.fillStyle = "rgba(255,255,255,0.05)";
        if ((x + y) % 2) g.fillRect(x * 8, y * 8 + 1, 8, 2);
        else g.fillRect(x * 8 + 1, y * 8, 2, 8);
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  return t;
}

const pcbTexture = () =>
  canvasTex(128, 128, (g) => {
    g.fillStyle = "#1d2a33";
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#c9a75a";
    for (const [x, y] of [
      [10, 10],
      [110, 10],
      [10, 110],
      [110, 110],
    ])
      g.fillRect(x - 6, y - 6, 12, 12);
    g.fillStyle = "#111417";
    g.fillRect(44, 44, 40, 40);
    g.fillStyle = "#2b3a45";
    g.fillRect(24, 92, 20, 10);
    g.fillRect(84, 24, 18, 12);
    g.strokeStyle = "rgba(201,167,90,0.5)";
    g.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(44, 50 + i * 6);
      g.lineTo(18, 50 + i * 6);
      g.stroke();
    }
    g.fillStyle = "#e8e2d4";
    g.beginPath();
    g.moveTo(64, 20);
    g.lineTo(70, 30);
    g.lineTo(58, 30);
    g.closePath();
    g.fill();
  });

export function craftMats(): CraftMats {
  const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const wt = woodTexture();
  const paints = new Map<string, THREE.Material>();
  const signs = new Map<string, THREE.Material>();
  return {
    wood: std("#ffffff", { map: wt, roughness: 0.62 }),
    woodEnd: std("#b88a55", { roughness: 0.8 }),
    plywood: std("#ffffff", { map: woodTexture("#d9b98a", 11, 40), roughness: 0.7 }),
    balsa: std("#ffffff", { map: woodTexture("#e6d3ad", 23, 30), roughness: 0.85 }),
    foam: std("#e9ebe8", { roughness: 0.95 }),
    card: std("#b8936a", { roughness: 0.95 }),
    acrylic: new THREE.MeshPhysicalMaterial({ color: "#e8f2f4", roughness: 0.08, transparent: true, opacity: 0.42 }),
    carbon: std("#ffffff", { map: carbonTexture(), roughness: 0.32, metalness: 0.1 }),
    alu: std("#c8cbcd", { metalness: 0.9, roughness: 0.32 }),
    steel: std("#8d9196", { metalness: 0.9, roughness: 0.4 }),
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
    pcb: std("#ffffff", { map: pcbTexture(), roughness: 0.45 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.05, transparent: true, opacity: 0.35 }),
    bottle: new THREE.MeshPhysicalMaterial({ color: "#cfe3ea", roughness: 0.1, transparent: true, opacity: 0.38 }),
    cork: std("#b48a5a", { roughness: 0.95 }),
    cloth: std("#e8dfcc", { roughness: 0.95, side: THREE.DoubleSide }),
    ceramic: std("#ece6db", { roughness: 0.22 }),
    latex: std("#c8413a", { roughness: 0.35 }),
    bulb: () => std("#f6f1e2", { roughness: 0.2, emissive: "#000000", transparent: true, opacity: 0.9 }),
    solar: std("#ffffff", { map: solarTexture(), roughness: 0.25, metalness: 0.2 }),
    label: std("#ffffff", { map: labelTexture(), roughness: 0.5 }),
    lipo: std("#ffffff", { map: lipoTexture(), roughness: 0.45 }),
    paint: (hex, finish) => {
      const k = `${hex}|${finish}`;
      let m = paints.get(k);
      if (!m) {
        const rough = { wood: 0.5, pla: 0.48, glaze: 0.18, fabric: 0.95, plastic: 0.4 }[finish];
        m = std(hex, { roughness: rough, side: finish === "fabric" ? THREE.DoubleSide : THREE.FrontSide });
        paints.set(k, m);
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

function box(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(
    gm(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
    m,
  );
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}
function cyl(p: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 32, rot?: V3, open = false) {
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
    gm(`s${r}`, () => new THREE.SphereGeometry(r, 28, 18)),
    m,
  );
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}
const paintable = (o: THREE.Mesh) => {
  o.userData.paint = true;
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

/** Tragflächenprofil (gewölbt, Dicke t, Tiefe c) entlang der Spannweite x */
function wingGeo(span: number, t: number, c: number, camber: number) {
  return gm(`wing${span},${t},${c},${camber}`, () => {
    const s = new THREE.Shape();
    const n = 24;
    const pts: [number, number][] = [];
    const th = (x: number) => 5 * 0.12 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const cm = (x: number) => (x < 0.4 ? (camber / 0.16) * (0.8 * x - x * x) : (camber / 0.36) * (0.2 + 0.8 * x - x * x));
    for (let i = 0; i <= n; i++) {
      const x = (1 - Math.cos((Math.PI * i) / n)) / 2;
      pts.push([x, cm(x) + th(x)]);
    }
    for (let i = n - 1; i >= 1; i--) {
      const x = (1 - Math.cos((Math.PI * i) / n)) / 2;
      pts.push([x, cm(x) - th(x)]);
    }
    let lo = Infinity;
    let hi = -Infinity;
    for (const [, y] of pts) {
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    const sy = t / (hi - lo);
    pts.forEach(([x, y], i) => {
      const X = (x - 0.5) * c;
      const Y = (y - (lo + hi) / 2) * sy;
      if (i === 0) s.moveTo(X, Y);
      else s.lineTo(X, Y);
    });
    const g = new THREE.ExtrudeGeometry(s, { depth: span, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -span / 2);
    // Profil-x → −z (Vorderkante zeigt nach +z), Extrusion → x
    g.rotateY(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  });
}

function latheGeo(key: string, prof: [number, number][], seg = 40) {
  return gm(key, () => {
    const g = new THREE.LatheGeometry(
      prof.map(([r, y]) => new THREE.Vector2(r, y)),
      seg,
    );
    g.computeVertexNormals();
    return g;
  });
}

export interface Look {
  color?: string;
  text?: string;
}

/** Aussehen eines Teils (lokal, Ursprung Mitte; Zylinder mit Achse entlang y) */
export function buildPart(def: PartDef, m: CraftMats, look: Look = {}): THREE.Group {
  const g = new THREE.Group();
  const s = def.shape;
  const size = s.kind === "box" ? s.size : ([0, 0, 0] as V3);
  const [w, h, d] = size;
  switch (def.id) {
    case "brett":
    case "leiste":
    case "klotz":
      paintable(woodBox(g, w, h, d, m.wood));
      break;
    case "sperrholz":
      paintable(woodBox(g, w, h, d, m.plywood));
      break;
    case "balsa":
      paintable(woodBox(g, w, h, d, m.balsa));
      break;
    case "depron":
      paintable(box(g, w, h, d, m.foam));
      break;
    case "karton":
      paintable(box(g, w, h, d, m.card));
      break;
    case "acryl":
      box(g, w, h, d, m.acrylic);
      break;
    case "carbon":
      box(g, w, h, d, m.carbon);
      break;
    case "rohr":
      cyl(g, h / 2, h / 2, w, m.alu, 0, 0, 0, 24, [0, 0, Math.PI / 2]);
      break;
    case "carbonrohr":
      cyl(g, h / 2, h / 2, w, m.carbon, 0, 0, 0, 16, [0, 0, Math.PI / 2]);
      break;
    case "achse":
      cyl(g, 0.004, 0.004, 0.25, m.steel, 0, 0, 0, 12, [0, 0, Math.PI / 2]);
      break;
    case "dose":
      cyl(g, 0.037, 0.037, 0.11, m.tin, 0, 0, 0, 36);
      for (const y of [-0.03, 0, 0.03]) cyl(g, 0.0375, 0.0375, 0.004, m.tin, 0, y, 0, 36);
      break;
    case "flasche":
      cyl(g, 0.045, 0.045, 0.22, m.bottle, 0, -0.04, 0, 32);
      cyl(g, 0.016, 0.045, 0.06, m.bottle, 0, 0.1, 0, 32);
      cyl(g, 0.016, 0.016, 0.02, m.blue, 0, 0.14, 0, 20);
      break;

    // 3D-Druck
    case "wuerfel":
      g.add(paintable(new THREE.Mesh(
        gm(`rb${w},${h},${d}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.06)),
        m.pla,
      )));
      break;
    case "zylinder":
      paintable(cyl(g, 0.025, 0.025, 0.05, m.pla, 0, 0, 0, 40));
      break;
    case "kugel3d":
      paintable(sphere(g, 0.03, m.pla));
      break;
    case "halbkugel":
      g.add(paintable(new THREE.Mesh(
        gm("hemi", () => {
          const q = new THREE.SphereGeometry(0.035, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
          q.translate(0, -0.0175, 0);
          return q;
        }),
        m.pla,
      )));
      paintable(cyl(g, 0.035, 0.035, 0.0006, m.pla, 0, -0.0172, 0, 32));
      break;
    case "kegel":
      paintable(cyl(g, 0.0004, 0.03, 0.06, m.pla, 0, 0, 0, 40));
      break;
    case "pyramide": {
      paintable(cyl(g, 0.0004, 0.0424, 0.05, m.pla, 0, 0, 0, 4)).rotation.y = Math.PI / 4;
      break;
    }
    case "keil":
      g.add(paintable(new THREE.Mesh(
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
      )));
      break;
    case "ring":
      g.add(paintable(new THREE.Mesh(
        gm("torus", () => new THREE.TorusGeometry(0.03, 0.008, 16, 48).rotateX(Math.PI / 2)),
        m.pla,
      )));
      break;

    // Fahrwerk
    case "chassis": {
      // Alu-U-Profil mit Langlöchern
      box(g, w, 0.003, d, m.alu, 0, -h / 2 + 0.0015, 0);
      for (const sz of [1, -1]) box(g, w, h, 0.003, m.alu, 0, 0, sz * (d / 2 - 0.0015));
      for (let x = -w / 2 + 0.03; x < w / 2 - 0.02; x += 0.04) box(g, 0.022, 0.0032, 0.008, m.black, x, -h / 2 + 0.0016, 0);
      break;
    }
    case "rad":
    case "radgross": {
      const c = s as { r: number; h: number };
      cyl(g, c.r, c.r, c.h, m.rubber, 0, 0, 0, 40);
      paintable(cyl(g, c.r * 0.62, c.r * 0.62, c.h + 0.002, m.plastic, 0, 0, 0, 32));
      cyl(g, c.r * 0.16, c.r * 0.16, c.h + 0.006, m.steel, 0, 0, 0, 16);
      break;
    }
    case "gelaende": {
      cyl(g, 0.058, 0.058, 0.042, m.rubber, 0, 0, 0, 40);
      // grobe Stollen
      for (let i = 0; i < 18; i++) {
        const piv = new THREE.Group();
        piv.rotation.y = (i / 18) * Math.PI * 2;
        box(piv, 0.009, 0.018, 0.014, m.rubber, 0.0605, (i % 2 ? 1 : -1) * 0.011, 0);
        g.add(piv);
      }
      paintable(cyl(g, 0.036, 0.036, 0.044, m.plastic, 0, 0, 0, 24));
      cyl(g, 0.01, 0.01, 0.048, m.steel, 0, 0, 0, 12);
      break;
    }
    case "lenkservo":
      box(g, 0.04, 0.028, 0.02, m.blue, 0, -0.004, 0);
      box(g, 0.054, 0.003, 0.02, m.blue, 0, 0.004, 0);
      cyl(g, 0.006, 0.006, 0.008, m.white, 0.01, 0.014, 0, 16);
      box(g, 0.004, 0.003, 0.03, m.white, 0.01, 0.018, 0.006);
      break;
    case "federbein": {
      cyl(g, 0.006, 0.006, 0.06, m.steel, 0, 0, 0, 12);
      cyl(g, 0.009, 0.009, 0.028, m.red, 0, -0.012, 0, 16);
      for (let i = 0; i < 7; i++) {
        const t = new THREE.Mesh(
          gm("coil", () => new THREE.TorusGeometry(0.0115, 0.0016, 6, 20).rotateX(Math.PI / 2)),
          m.yellow,
        );
        t.position.y = -0.028 + i * 0.0085;
        g.add(t);
      }
      box(g, 0.026, 0.006, 0.026, m.alu, 0, 0.032, 0);
      box(g, 0.026, 0.006, 0.026, m.alu, 0, -0.032, 0);
      break;
    }
    case "getriebemotor":
      box(g, 0.045, 0.022, 0.019, m.yellow, 0.01, 0, 0);
      cyl(g, 0.0095, 0.0095, 0.022, m.tin, -0.022, 0, 0, 20, [0, 0, Math.PI / 2]);
      box(g, 0.004, 0.0055, 0.024, m.white, 0.018, 0, 0);
      box(g, 0.003, 0.004, 0.003, m.copper, -0.034, 0.004, 0.005);
      box(g, 0.003, 0.004, 0.003, m.copper, -0.034, 0.004, -0.005);
      break;
    case "karosserie":
      g.add(paintable(new THREE.Mesh(
        gm(`car${w},${h},${d}`, () => new RoundedBoxGeometry(w, h, d, 4, Math.min(h * 0.45, d * 0.3))),
        m.plastic,
      )));
      // Scheiben als dunkles Band
      box(g, w * 0.36, h * 0.38, d * 1.002, m.black, -w * 0.02, h * 0.18, 0);
      box(g, w * 0.005, h * 0.36, d * 0.8, m.black, w * 0.17, h * 0.18, 0);
      break;
    case "scheinwerfer": {
      cyl(g, 0.012, 0.012, 0.012, m.black, 0, -0.002, 0, 24);
      const b = cyl(g, 0.0095, 0.0095, 0.004, m.bulb(), 0, 0.006, 0, 24);
      b.userData.bulb = true;
      break;
    }
    case "ruecklicht": {
      box(g, 0.03, 0.005, 0.014, m.black, 0, -0.0015, 0);
      const b = box(g, 0.026, 0.003, 0.011, m.bulb(), 0, 0.0025, 0);
      (b.material as THREE.MeshStandardMaterial).color.set("#8e2a22");
      b.userData.bulb = true;
      break;
    }
    case "zahnrad":
      g.add(new THREE.Mesh(gearGeo(0.03, 0.008, 14), m.alu));
      break;
    case "kugel":
      sphere(g, 0.025, m.woodEnd);
      break;

    // Fliegen
    case "brushless":
      cyl(g, 0.014, 0.014, 0.018, m.black, 0, 0.004, 0, 28);
      cyl(g, 0.0125, 0.0125, 0.008, m.copper, 0, -0.009, 0, 28);
      cyl(g, 0.014, 0.014, 0.004, m.alu, 0, -0.013, 0, 28);
      cyl(g, 0.0025, 0.0025, 0.008, m.steel, 0, 0.016, 0, 10);
      break;
    case "propeller":
    case "propgross": {
      const c = s as { r: number; h: number };
      const blades = def.id === "propeller" ? 3 : 2;
      cyl(g, c.r * 0.14, c.r * 0.14, c.h, m.black, 0, 0, 0, 16);
      for (let k = 0; k < blades; k++) {
        const piv = new THREE.Group();
        piv.rotation.y = (k / blades) * Math.PI * 2;
        const b = box(piv, c.r * 0.88, 0.0025, c.r * 0.24, def.id === "propeller" ? m.red : m.black, c.r * 0.52, 0, 0);
        b.rotation.x = 0.32;
        g.add(piv);
      }
      break;
    }
    case "tragflaeche":
      g.add(paintable(new THREE.Mesh(wingGeo(w, h, d, 0.04), m.plastic)));
      break;
    case "ruder":
      paintable(box(g, w, h, d * 0.62, m.plastic, 0, 0, d * 0.19));
      paintable(box(g, w, h * 0.9, d * 0.36, m.plastic, 0, 0, -d * 0.31)).rotation.x = 0.18;
      box(g, 0.022, 0.012, 0.012, m.blue, -w / 2 + 0.016, h / 2 + 0.006, d * 0.2);
      break;
    case "ballon":
    case "ballongross": {
      const c = s as { r: number };
      const b = paintable(sphere(g, c.r, m.latex));
      b.scale.set(1, 1.08, 1);
      cyl(g, c.r * 0.06, c.r * 0.02, c.r * 0.12, m.latex, 0, -c.r * 1.06, 0, 12);
      break;
    }

    // Strom & Steuerung
    case "batterie":
      box(g, 0.026, 0.048, 0.017, m.label);
      cyl(g, 0.004, 0.004, 0.006, m.steel, -0.006, 0.027, 0, 12);
      cyl(g, 0.0045, 0.0045, 0.006, m.steel, 0.006, 0.027, 0, 6);
      break;
    case "akkupack":
      box(g, 0.064, 0.012, 0.058, m.black, 0, -0.003, 0);
      for (let k = 0; k < 4; k++) cyl(g, 0.0072, 0.0072, 0.05, k % 2 ? m.copper : m.steel, 0, 0.004, -0.021 + k * 0.014, 18, [0, 0, Math.PI / 2]);
      cyl(g, 0.0012, 0.0012, 0.03, m.red, -0.04, 0.004, 0.02, 6, [0, 0, Math.PI / 2]);
      cyl(g, 0.0012, 0.0012, 0.03, m.black, -0.04, 0.004, -0.02, 6, [0, 0, Math.PI / 2]);
      break;
    case "lipo":
      box(g, 0.07, 0.024, 0.035, [m.black, m.black, m.lipo, m.black, m.lipo, m.lipo]);
      cyl(g, 0.0015, 0.0015, 0.012, m.red, -0.04, 0.002, 0.008, 6, [0, 0, Math.PI / 2]);
      cyl(g, 0.0015, 0.0015, 0.012, m.black, -0.04, 0.002, -0.008, 6, [0, 0, Math.PI / 2]);
      break;
    case "solar":
      box(g, 0.11, 0.004, 0.06, m.solar);
      break;
    case "schalter":
      box(g, 0.03, 0.012, 0.02, m.black, 0, -0.004, 0);
      cyl(g, 0.0025, 0.002, 0.016, m.steel, 0.003, 0.009, 0, 10, [0, 0, -0.4]);
      break;
    case "thermostat":
      box(g, 0.035, 0.008, 0.025, m.plastic, 0, -0.002, 0);
      box(g, 0.012, 0.004, 0.008, m.copper, 0.008, 0.004, 0);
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
    case "motor":
      cyl(g, 0.015, 0.015, 0.04, m.tin, -0.004, 0, 0, 24, [0, 0, Math.PI / 2]);
      cyl(g, 0.0022, 0.0022, 0.012, m.steel, 0.022, 0, 0, 10, [0, 0, Math.PI / 2]);
      box(g, 0.004, 0.006, 0.004, m.copper, -0.026, 0.006, 0.006);
      box(g, 0.004, 0.006, 0.004, m.copper, -0.026, 0.006, -0.006);
      break;
    case "empfaenger":
      box(g, 0.035, 0.012, 0.022, m.black);
      for (const z of [-0.006, 0.006]) cyl(g, 0.0006, 0.0006, 0.06, m.black, 0.02, 0.0, z, 6, [0, 0, Math.PI / 2 - 0.25]);
      box(g, 0.012, 0.004, 0.018, m.white, -0.01, 0.007, 0);
      break;
    case "flugsteuerung":
      box(g, 0.036, 0.0016, 0.036, m.pcb, 0, -0.002, 0);
      box(g, 0.03, 0.005, 0.03, m.black, 0, 0.002, 0);
      box(g, 0.012, 0.0012, 0.004, m.white, 0, 0.0052, -0.012);
      break;

    // Gestalten
    case "schild": {
      const base = look.color ?? "#f1eee7";
      const top = m.sign(look.text || "Lenguini", base, w, d);
      const side = m.paint(base, "plastic");
      box(g, w, h, d, [side, side, top, side, side, side]);
      break;
    }
    case "stoff":
      paintable(box(g, w, h, d, m.cloth));
      break;
    case "lampenschirm":
      paintable(cyl(g, 0.055, 0.09, 0.12, m.cloth, 0, 0, 0, 48, undefined, true));
      for (const [r, y] of [
        [0.09, -0.06],
        [0.055, 0.06],
      ]) {
        const ring = new THREE.Mesh(
          gm(`shadering${r}`, () => new THREE.TorusGeometry(r, 0.0012, 4, 48).rotateX(Math.PI / 2)),
          m.steel,
        );
        ring.position.y = y;
        g.add(ring);
      }
      break;
    case "vase":
      g.add(paintable(new THREE.Mesh(latheGeo("vase", [[0, -0.1], ...VASE, [0.03, 0.1]]), m.ceramic)));
      break;
    case "schale":
      g.add(paintable(new THREE.Mesh(latheGeo("bowl", [[0, -0.025], ...BOWL, [0.075, 0.025], [0.06, -0.012], [0, -0.016]]), m.ceramic)));
      break;
    case "knauf":
      paintable(cyl(g, 0.007, 0.009, 0.012, m.wood, 0, -0.007, 0, 20));
      paintable(sphere(g, 0.014, m.wood, 0, 0.004, 0)).scale.set(1, 0.7, 1);
      break;
    case "magnet":
      cyl(g, 0.012, 0.012, 0.003, m.red, 0, 0.0015, 0, 24);
      cyl(g, 0.012, 0.012, 0.003, m.steel, 0, -0.0015, 0, 24);
      break;
    case "korken":
      cyl(g, 0.012, 0.011, 0.04, m.cork, 0, 0, 0, 20);
      break;

    // Wasserkocher
    case "heizplatte":
      cyl(g, 0.08, 0.08, 0.018, m.black, 0, -0.003, 0, 40);
      cyl(g, 0.072, 0.072, 0.008, m.steel, 0, 0.008, 0, 40);
      cyl(g, 0.015, 0.015, 0.012, m.copper, 0, -0.008, 0, 16);
      break;
    case "kanne":
      cyl(g, 0.075, 0.07, 0.19, m.white, 0, 0, 0, 40);
      cyl(g, 0.012, 0.012, 0.15, m.glass, 0.074, 0, 0, 12);
      break;
    case "deckel":
      cyl(g, 0.05, 0.05, 0.012, m.white, 0, 0, 0, 32);
      box(g, 0.03, 0.01, 0.012, m.black, 0, 0.01, 0);
      break;
    case "griff":
      box(g, 0.03, 0.14, 0.04, m.black);
      break;
    default:
      if (s.kind === "box") box(g, ...s.size, m.plastic);
      else if (s.kind === "cyl") cyl(g, s.r, s.r, s.h, m.plastic);
      else if (s.kind === "ball") sphere(g, s.r, m.plastic);
      else box(g, s.half[0] * 2, s.half[1] * 2, s.half[2] * 2, m.plastic);
  }
  // Farbe: Lack, Filament, Glasur oder Stoff
  if (look.color && def.paint && def.id !== "schild") {
    const pm = m.paint(look.color, def.paint);
    g.traverse((o) => {
      if (o.userData.paint) (o as THREE.Mesh).material = pm;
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
