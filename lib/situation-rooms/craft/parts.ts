import * as THREE from "three";

/**
 * Teile der Werkbank (Ideenwerkstatt): jedes mit echten Maßen, Gewicht, Preis, Flächen zum Anbauen,
 * Form für die Physik und – bei Strom-Teilen – seiner Rolle im Stromkreis. Namen in den vier
 * Lenguini-Sprachen (Deutsch mit Artikel), damit beim Bauen Wörter hängen bleiben.
 * Maße in Metern, Ursprung in der Mitte des Teils.
 */
export type Lang = "de" | "en" | "es" | "fr";
export type Cat = "bau" | "bewegung" | "strom" | "kocher" | "extra";
export type V3 = [number, number, number];

export type Shape = { kind: "box"; size: V3 } | { kind: "cyl"; r: number; h: number } | { kind: "ball"; r: number };

/** Fläche zum Anbauen: Punkt und nach außen zeigende Normale (lokal) */
export interface Face {
  p: V3;
  n: V3;
}

export type ElecKind = "battery" | "solar" | "lamp" | "led" | "motor" | "switch" | "heater";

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
}

/** Volumen der Form in m³ */
export function shapeVolume(s: Shape) {
  if (s.kind === "box") return s.size[0] * s.size[1] * s.size[2];
  if (s.kind === "cyl") return Math.PI * s.r * s.r * s.h;
  return (4 / 3) * Math.PI * s.r ** 3;
}

/** halbe Ausdehnung (Hülle) der Form */
export function shapeHalf(s: Shape): V3 {
  if (s.kind === "box") return [s.size[0] / 2, s.size[1] / 2, s.size[2] / 2];
  if (s.kind === "cyl") return [s.r, s.h / 2, s.r];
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

const N = (de: string, en: string, es: string, fr: string): Record<Lang, string> => ({ de, en, es, fr });

export const PARTS: PartDef[] = [
  // Bauteile
  { id: "brett", cat: "bau", name: N("das Holzbrett", "wooden board", "la tabla de madera", "la planche en bois"), shape: { kind: "box", size: [0.4, 0.018, 0.2] }, mass: 0.62, price: 3.5, faces: boxFaces(0.4, 0.018, 0.2) },
  { id: "leiste", cat: "bau", name: N("die Holzleiste", "wooden batten", "el listón", "le tasseau"), shape: { kind: "box", size: [0.3, 0.03, 0.03] }, mass: 0.14, price: 1.2, faces: boxFaces(0.3, 0.03, 0.03) },
  { id: "klotz", cat: "bau", name: N("der Holzklotz", "wooden block", "el taco de madera", "le cube en bois"), shape: { kind: "box", size: [0.08, 0.08, 0.08] }, mass: 0.3, price: 1.0, faces: boxFaces(0.08, 0.08, 0.08) },
  { id: "karton", cat: "bau", name: N("die Wellpappe", "corrugated card", "el cartón ondulado", "le carton ondulé"), shape: { kind: "box", size: [0.3, 0.005, 0.3] }, mass: 0.05, price: 0.5, faces: boxFaces(0.3, 0.005, 0.3) },
  { id: "acryl", cat: "bau", name: N("die Acrylplatte", "acrylic sheet", "la lámina de metacrilato", "la plaque en acrylique"), shape: { kind: "box", size: [0.2, 0.004, 0.2] }, mass: 0.19, price: 4.0, faces: boxFaces(0.2, 0.004, 0.2) },
  { id: "rohr", cat: "bau", name: N("das Alurohr", "aluminium tube", "el tubo de aluminio", "le tube en aluminium"), shape: { kind: "box", size: [0.4, 0.025, 0.025] }, mass: 0.12, price: 3.0, faces: boxFaces(0.4, 0.025, 0.025) },
  { id: "dose", cat: "bau", name: N("die Blechdose", "tin can", "la lata", "la boîte de conserve"), shape: { kind: "cyl", r: 0.037, h: 0.11 }, mass: 0.05, price: 0, faces: cylFaces(0.037, 0.11), displace: 0.00047 },
  { id: "flasche", cat: "bau", name: N("die Plastikflasche", "plastic bottle", "la botella de plástico", "la bouteille en plastique"), shape: { kind: "cyl", r: 0.045, h: 0.3 }, mass: 0.04, price: 0, faces: cylFaces(0.045, 0.3), displace: 0.0016 },

  // Bewegung
  { id: "rad", cat: "bewegung", name: N("das Rad", "wheel", "la rueda", "la roue"), shape: { kind: "cyl", r: 0.05, h: 0.028 }, mass: 0.08, price: 2.0, faces: cylFaces(0.05, 0.028).slice(0, 2), spin: true, friction: 1.4 },
  { id: "radgross", cat: "bewegung", name: N("das große Rad", "large wheel", "la rueda grande", "la grande roue"), shape: { kind: "cyl", r: 0.1, h: 0.035 }, mass: 0.2, price: 4.0, faces: cylFaces(0.1, 0.035).slice(0, 2), spin: true, friction: 1.4 },
  { id: "achse", cat: "bewegung", name: N("die Achse", "axle", "el eje", "l’essieu"), shape: { kind: "box", size: [0.25, 0.008, 0.008] }, mass: 0.1, price: 1.0, faces: [{ p: [0, -0.004, 0], n: [0, -1, 0] }, { p: [-0.125, 0, 0], n: [-1, 0, 0] }, { p: [0, 0, -0.004], n: [0, 0, -1] }] },
  { id: "zahnrad", cat: "bewegung", name: N("das Zahnrad", "gear", "el engranaje", "l’engrenage"), shape: { kind: "cyl", r: 0.03, h: 0.008 }, mass: 0.03, price: 1.5, faces: cylFaces(0.03, 0.008).slice(0, 2), spin: true },
  { id: "propeller", cat: "bewegung", name: N("der Propeller", "propeller", "la hélice", "l’hélice"), shape: { kind: "cyl", r: 0.075, h: 0.012 }, mass: 0.02, price: 2.5, faces: cylFaces(0.075, 0.012).slice(0, 2), spin: true },
  { id: "kugel", cat: "bewegung", name: N("die Holzkugel", "wooden ball", "la bola de madera", "la boule en bois"), shape: { kind: "ball", r: 0.025 }, mass: 0.04, price: 0.6, faces: [{ p: [0, -0.025, 0], n: [0, -1, 0] }] },

  // Strom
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
    terminals: [
      [-0.027, 0.006, 0.006],
      [-0.027, 0.006, -0.006],
    ],
  },

  // Aus dem zerlegten Wasserkocher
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
  { id: "deckel", cat: "kocher", name: N("der Deckel", "lid", "la tapa", "le couvercle"), shape: { kind: "cyl", r: 0.05, h: 0.012 }, mass: 0.05, price: 0, faces: cylFaces(0.05, 0.012).slice(0, 2) },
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

  // Sonstiges
  { id: "magnet", cat: "extra", name: N("der Magnet", "magnet", "el imán", "l’aimant"), shape: { kind: "cyl", r: 0.012, h: 0.006 }, mass: 0.01, price: 1.0, faces: cylFaces(0.012, 0.006).slice(0, 2) },
  { id: "korken", cat: "extra", name: N("der Korken", "cork", "el corcho", "le bouchon"), shape: { kind: "cyl", r: 0.012, h: 0.04 }, mass: 0.004, price: 0.2, faces: cylFaces(0.012, 0.04) },
  { id: "stoff", cat: "extra", name: N("das Segeltuch", "sailcloth", "la lona", "la toile"), shape: { kind: "box", size: [0.3, 0.4, 0.002] }, mass: 0.04, price: 2.0, faces: [{ p: [0, -0.2, 0], n: [0, -1, 0] }, { p: [0, 0, -0.001], n: [0, 0, -1] }] },
];

export const PART = new Map(PARTS.map((p) => [p.id, p]));

export const CATS: { id: Cat; name: Record<Lang, string> }[] = [
  { id: "bau", name: N("Bauteile", "Building parts", "Piezas", "Pièces") },
  { id: "bewegung", name: N("Bewegung", "Motion", "Movimiento", "Mouvement") },
  { id: "strom", name: N("Strom", "Electrics", "Electricidad", "Électricité") },
  { id: "kocher", name: N("Wasserkocher", "Kettle", "Hervidor", "Bouilloire") },
  { id: "extra", name: N("Sonstiges", "Other", "Otros", "Divers") },
];

/** Verbindung beim Anbauen: Haltekraft in N (Fallprobe) und Preis je Stelle */
export type Conn = "schraube" | "kleber" | "band";
export const CONNS: { id: Conn; name: Record<Lang, string>; strength: number; price: number }[] = [
  { id: "schraube", name: N("Schraube", "Screw", "Tornillo", "Vis"), strength: 420, price: 0.1 },
  { id: "kleber", name: N("Heißkleber", "Hot glue", "Silicona caliente", "Colle chaude"), strength: 95, price: 0.05 },
  { id: "band", name: N("Klebeband", "Tape", "Cinta adhesiva", "Ruban adhésif"), strength: 28, price: 0.03 },
];
export const CONN = new Map(CONNS.map((c) => [c.id, c]));

// ---------------------------------------------------------------------------
// Aussehen
// ---------------------------------------------------------------------------

export interface CraftMats {
  wood: THREE.Material;
  woodEnd: THREE.Material;
  card: THREE.Material;
  acrylic: THREE.Material;
  alu: THREE.Material;
  steel: THREE.Material;
  tin: THREE.Material;
  rubber: THREE.Material;
  plastic: THREE.Material;
  white: THREE.Material;
  black: THREE.Material;
  copper: THREE.Material;
  red: THREE.Material;
  blue: THREE.Material;
  glass: THREE.Material;
  bottle: THREE.Material;
  cork: THREE.Material;
  cloth: THREE.Material;
  /** leuchtet, wenn Strom fließt (Farbe wird umgestellt) */
  bulb: () => THREE.MeshStandardMaterial;
  solar: THREE.Material;
  label: THREE.Material;
}

function woodTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#c79a62";
  g.fillRect(0, 0, 512, 128);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const y = r() * 128;
    g.strokeStyle = `rgba(${110 + r() * 30},${70 + r() * 20},${35},${0.12 + r() * 0.2})`;
    g.lineWidth = 0.6 + r() * 2.2;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * (2 + r() * 3));
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function labelTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1e2124";
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = "#c9a35a";
  g.fillRect(0, 150, 128, 106);
  g.fillStyle = "#e9e4da";
  g.font = "700 46px ui-sans-serif, system-ui, sans-serif";
  g.textAlign = "center";
  g.fillText("9V", 64, 110);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function solarTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 140;
  const g = c.getContext("2d")!;
  g.fillStyle = "#eef0f2";
  g.fillRect(0, 0, 256, 140);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) {
      g.fillStyle = "#1d2c4f";
      g.fillRect(8 + i * 41, 8 + j * 43, 38, 40);
      g.fillStyle = "rgba(190,200,215,0.55)";
      for (let k = 1; k < 4; k++) g.fillRect(8 + i * 41, 8 + j * 43 + k * 10, 38, 1);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function craftMats(): CraftMats {
  const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const wt = woodTexture();
  return {
    wood: std("#ffffff", { map: wt, roughness: 0.62 }),
    woodEnd: std("#b88a55", { roughness: 0.8 }),
    card: std("#b8936a", { roughness: 0.95 }),
    acrylic: new THREE.MeshPhysicalMaterial({ color: "#e8f2f4", roughness: 0.08, transmission: 0, transparent: true, opacity: 0.42 }),
    alu: std("#c8cbcd", { metalness: 0.9, roughness: 0.32 }),
    steel: std("#8d9196", { metalness: 0.9, roughness: 0.4 }),
    tin: std("#d4d7d9", { metalness: 0.95, roughness: 0.25 }),
    rubber: std("#262626", { roughness: 0.92 }),
    plastic: std("#e9e6df", { roughness: 0.45 }),
    white: std("#f2f1ec", { roughness: 0.35 }),
    black: std("#202224", { roughness: 0.5 }),
    copper: std("#b8733f", { metalness: 0.9, roughness: 0.35 }),
    red: std("#a63a2e", { roughness: 0.5 }),
    blue: std("#2f5d8a", { roughness: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.05, transparent: true, opacity: 0.35 }),
    bottle: new THREE.MeshPhysicalMaterial({ color: "#cfe3ea", roughness: 0.1, transparent: true, opacity: 0.38 }),
    cork: std("#b48a5a", { roughness: 0.95 }),
    cloth: std("#e8dfcc", { roughness: 0.95, side: THREE.DoubleSide }),
    bulb: () => std("#f6f1e2", { roughness: 0.2, emissive: "#000000", transparent: true, opacity: 0.9 }),
    solar: std("#ffffff", { map: solarTexture(), roughness: 0.25, metalness: 0.2 }),
    label: std("#ffffff", { map: labelTexture(), roughness: 0.5 }),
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

function box(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(gm(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m);
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}
function cyl(p: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 32, rot?: V3) {
  const mesh = new THREE.Mesh(gm(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m);
  mesh.position.set(x, y, z);
  if (rot) mesh.rotation.set(...rot);
  p.add(mesh);
  return mesh;
}

/** Wellenkante der Pappe, Maserung längs: Holzteile bekommen die Maserung über die UV */
function woodBox(p: THREE.Object3D, w: number, h: number, d: number, m: CraftMats) {
  const g = gm(`wb${w},${h},${d}`, () => {
    const b = new THREE.BoxGeometry(w, h, d);
    const uv = b.attributes.uv as THREE.BufferAttribute;
    // Maserung in Längsrichtung, Kachel je 0,4 m
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.max(w, d) / 0.4), uv.getY(i) * 0.25);
    return b;
  });
  const mesh = new THREE.Mesh(g, m.wood);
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

/** Aussehen eines Teils (lokal, Ursprung Mitte; Zylinder mit Achse entlang y) */
export function buildPart(def: PartDef, m: CraftMats): THREE.Group {
  const g = new THREE.Group();
  const s = def.shape;
  switch (def.id) {
    case "brett":
    case "leiste":
    case "klotz": {
      const [w, h, d] = (s as { size: V3 }).size;
      woodBox(g, w, h, d, m);
      break;
    }
    case "karton": {
      const [w, h, d] = (s as { size: V3 }).size;
      box(g, w, h, d, m.card);
      break;
    }
    case "acryl": {
      const [w, h, d] = (s as { size: V3 }).size;
      box(g, w, h, d, m.acrylic);
      break;
    }
    case "rohr":
      cyl(g, 0.0125, 0.0125, 0.4, m.alu, 0, 0, 0, 24, [0, 0, Math.PI / 2]);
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
    case "rad":
    case "radgross": {
      const c = s as { r: number; h: number };
      cyl(g, c.r, c.r, c.h, m.rubber, 0, 0, 0, 40);
      cyl(g, c.r * 0.62, c.r * 0.62, c.h + 0.002, m.plastic, 0, 0, 0, 32);
      cyl(g, c.r * 0.16, c.r * 0.16, c.h + 0.006, m.steel, 0, 0, 0, 16);
      break;
    }
    case "zahnrad":
      g.add(new THREE.Mesh(gearGeo(0.03, 0.008, 14), m.alu));
      break;
    case "propeller":
      cyl(g, 0.012, 0.012, 0.014, m.black, 0, 0, 0, 16);
      for (let k = 0; k < 3; k++) {
        const b = box(g, 0.065, 0.003, 0.018, m.red, 0.04, 0, 0);
        const piv = new THREE.Group();
        piv.rotation.y = (k / 3) * Math.PI * 2;
        b.rotation.x = 0.35;
        g.remove(b);
        piv.add(b);
        g.add(piv);
      }
      break;
    case "kugel": {
      const b = new THREE.Mesh(gm("ball25", () => new THREE.SphereGeometry(0.025, 24, 16)), m.woodEnd);
      g.add(b);
      break;
    }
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
      const bm = m.bulb();
      const b = new THREE.Mesh(gm("ledglass", () => new THREE.SphereGeometry(0.017, 24, 16)), bm);
      b.position.y = 0.01;
      b.userData.bulb = true;
      g.add(b);
      break;
    }
    case "birne": {
      cyl(g, 0.0135, 0.0135, 0.025, m.alu, 0, -0.04, 0, 20);
      const bm = m.bulb();
      const b = new THREE.Mesh(gm("bulbglass", () => new THREE.SphereGeometry(0.03, 28, 20)), bm);
      b.position.y = 0.015;
      b.scale.set(1, 1.15, 1);
      b.userData.bulb = true;
      g.add(b);
      break;
    }
    case "motor":
      cyl(g, 0.015, 0.015, 0.04, m.tin, -0.004, 0, 0, 24, [0, 0, Math.PI / 2]);
      cyl(g, 0.0022, 0.0022, 0.012, m.steel, 0.022, 0, 0, 10, [0, 0, Math.PI / 2]);
      box(g, 0.004, 0.006, 0.004, m.copper, -0.026, 0.006, 0.006);
      box(g, 0.004, 0.006, 0.004, m.copper, -0.026, 0.006, -0.006);
      break;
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
    case "magnet":
      cyl(g, 0.012, 0.012, 0.003, m.red, 0, 0.0015, 0, 24);
      cyl(g, 0.012, 0.012, 0.003, m.steel, 0, -0.0015, 0, 24);
      break;
    case "korken":
      cyl(g, 0.012, 0.011, 0.04, m.cork, 0, 0, 0, 20);
      break;
    case "stoff":
      box(g, 0.3, 0.4, 0.002, m.cloth);
      break;
    default:
      if (s.kind === "box") box(g, ...s.size, m.plastic);
      else if (s.kind === "cyl") cyl(g, s.r, s.r, s.h, m.plastic);
      else g.add(new THREE.Mesh(new THREE.SphereGeometry(s.r, 20, 14), m.plastic));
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
