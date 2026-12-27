/**
 * Filmset im Szenenraum (Raum E, Lenguini Film Studios): Kulisse, Besetzung mit Kostümen, Kamera.
 * Geteilt von Engine und Oberfläche (ohne three.js), gespeichert im Browser (localStorage).
 *
 * Maße in Metern, Weltkoordinaten der Studiohalle: Das Set liegt im Norden (−z), die Kameraschiene
 * läuft von der Podestkante nach Süden (+z).
 */

export type SetId = "shakespeare" | "zauberwald" | "florenz" | "fifth" | "rockies";
export type CastId = "luna" | "leo" | "kira" | "nox" | "sumi";
export type HatId = "none" | "fedora" | "boater" | "cowboy" | "pith" | "beret" | "beanie";
export type GlassesId = "none" | "sun" | "round";
export type NeckId = "none" | "scarf" | "bandana" | "bow";
export type PatternId = "plain" | "stripes" | "check";
export type Lens = 24 | 35 | 50 | 85;
export type Shot = "totale" | "halbnah" | "nah";
/** Einstellungsgröße, wie die Kamera sie gerade zeigt (feiner als die drei Vorgaben) */
export type ShotNow = "weit" | "totale" | "halbtotale" | "halbnah" | "nah" | "gross" | "detail";

export interface Outfit {
  /** Farbe des Oberteils */
  color: string;
  pattern: PatternId;
  /** Lenguini-Druck auf der Brust */
  print: boolean;
  hat: HatId;
  glasses: GlassesId;
  neck: NeckId;
}

export interface Actor {
  cast: CastId;
  x: number;
  z: number;
  /** Blickrichtung (0 = zur Kamera, also nach +z) */
  ry: number;
  outfit: Outfit;
}

export interface FilmCam {
  lens: Lens;
  /** Kamerawagen auf der Schiene: 0 = am Set, 1 = am Ende */
  dolly: number;
  /** Kran: 0 = ganz unten, 1 = ganz oben */
  crane: number;
  /** Schwenk (rad, + nach links) und Neigung (rad, + nach oben) */
  pan: number;
  tilt: number;
}

export interface FilmState {
  v: 1;
  set: SetId;
  actors: Actor[];
  cam: FilmCam;
  /** Wen die Einstellungsgrößen anpeilen: Index der Rolle, −1 = das ganze Set */
  target: number;
}

/** Was die Kamera gerade zeigt (rechnet die Engine) */
export interface FilmInfo {
  shot: ShotNow;
  /** Abstand Kamera – Ziel (m) und Kamerahöhe über dem Hallenboden (m) */
  dist: number;
  height: number;
}

// ---------------------------------------------------------------------------
// Bühne: Podest, Prospekt, Kameraschiene, Kran
// ---------------------------------------------------------------------------

export const STAGE = {
  /** Höhe des Podests */
  y: 0.3,
  /** Vorderkante (z) und halbe Breite (x) */
  front: -1.8,
  half: 7.6,
  /** Hinterkante des Podests: Kreisbogen um (cx, cz) – reicht bis unter den Prospekt */
  arc: { cx: 0, cz: 2.4, r: 11.05 },
  /**
   * Becken im hinteren Teil des Podests (hinter z = tank): abgedeckt wie das übrige Podest oder offen
   * mit Wasser (Kanal, See, Bach), Straße oder Dächern darin. Spielfläche ist nur davor.
   */
  tank: -5.4,
  /** Prospekt (bedrucktes, durchleuchtetes Bild): Bogen um (cx, cz), Winkel `span` um −z, Höhe y0…y1 */
  backing: { cx: 0, cz: 2.4, r: 11.0, span: (100 * Math.PI) / 180, y0: 0, y1: 8.6 },
  /** Kameraschiene entlang z */
  track: { x: 0, z0: 0.3, z1: 7.3 },
  /** Kran auf dem Kamerawagen: Drehpunkt (Höhe, Versatz nach vorn), Armlänge, Winkelbereich */
  jib: { h: 1.5, fwd: 0.1, len: 2.6, a0: -0.3, a1: 0.8, drop: 0.27 },
} as const;

/** Grenzen für Schwenk (± rad, + nach links) und Neigung (rad) des Kamerakopfs */
export const PAN_MAX = 0.9;
export const TILT_MIN = -0.6;
export const TILT_MAX = 0.5;

/** Liegt der Punkt auf der Spielfläche des Podests (mit Rand `m`)? */
export function onStage(x: number, z: number, m = 0.35) {
  return Math.abs(x) <= STAGE.half - m && z <= STAGE.front - m && z >= STAGE.tank + m;
}

/** Punkt auf die Spielfläche ziehen (nächster Punkt mit Rand `m`). */
export function clampStage(x: number, z: number, m = 0.35): [number, number] {
  const px = Math.max(-STAGE.half + m, Math.min(STAGE.half - m, x));
  const pz = Math.max(STAGE.tank + m, Math.min(STAGE.front - m, z));
  return [px, pz];
}

/** Senkrechter Bildwinkel (rad) eines Objektivs: Super 35, Bildformat 16:9 (24,89 × 14 mm) */
export function lensFov(f: Lens | number) {
  return 2 * Math.atan(7 / f);
}

/** Kamera am Kran: Position des Objektivs (vorn) und Blickrichtung aus Wagen, Kran, Schwenk, Neigung. */
export function camPose(c: FilmCam) {
  const T = STAGE.track;
  const J = STAGE.jib;
  const zd = T.z0 + Math.max(0, Math.min(1, c.dolly)) * (T.z1 - T.z0);
  const a = J.a0 + Math.max(0, Math.min(1, c.crane)) * (J.a1 - J.a0);
  // Kopf hängt unter der Armspitze; das Objektiv sitzt ~45 cm vor dem Drehpunkt des Kopfs
  const hx = T.x;
  const hy = J.h + Math.sin(a) * J.len - J.drop;
  const hz = zd - J.fwd - Math.cos(a) * J.len;
  const fx = -Math.sin(c.pan) * Math.cos(c.tilt);
  const fy = Math.sin(c.tilt);
  const fz = -Math.cos(c.pan) * Math.cos(c.tilt);
  return { dollyZ: zd, arm: a, head: [hx, hy, hz] as [number, number, number], eye: [hx + fx * 0.45, hy + 0.1 + fy * 0.45, hz + fz * 0.45] as [number, number, number], dir: [fx, fy, fz] as [number, number, number] };
}

/** Bildhöhe (m) am Ziel → Einstellungsgröße */
export function shotOf(frameH: number): ShotNow {
  if (frameH > 6.5) return "weit";
  if (frameH > 2.6) return "totale";
  if (frameH > 1.5) return "halbtotale";
  if (frameH > 0.85) return "halbnah";
  if (frameH > 0.42) return "nah";
  if (frameH > 0.22) return "gross";
  return "detail";
}

/** Vorgaben je Einstellungsgröße: Bildhöhe am Ziel, Mitte über dem Podest, Kamerahöhe über dem Podest */
export const SHOT_SPEC: Record<Shot, { frame: number; center: number; height: number }> = {
  totale: { frame: 3.6, center: 1.25, height: 1.5 },
  halbnah: { frame: 1.1, center: 1.0, height: 1.25 },
  nah: { frame: 0.6, center: 1.22, height: 1.28 },
};

/** Bildrahmen (CSS-Pixel) des Suchers: größtes 16:9 in der Mitte, oben und unten Platz für Bedienung */
export function viewfinderFrame(w: number, h: number) {
  const phone = w < 640;
  const mx = phone ? 10 : 28;
  const my = phone ? Math.max(150, h * 0.22) : Math.max(84, Math.min(150, h * 0.13));
  const fw = Math.max(80, Math.min(w - 2 * mx, ((h - 2 * my) * 16) / 9));
  const fh = (fw * 9) / 16;
  return { x: (w - fw) / 2, y: (h - fh) / 2, w: fw, h: fh };
}

// ---------------------------------------------------------------------------
// Sets, Besetzung, Kostüme (Texte Deutsch/Englisch; Spanisch und Französisch in room-i18n.ts)
// ---------------------------------------------------------------------------

type T2 = { de: string; en: string };

export const SETS: { id: SetId; name: T2; line: T2; thumb: string }[] = [
  {
    id: "shakespeare",
    name: { de: "Shakespeares Bühne", en: "Shakespeare’s stage" },
    line: { de: "Elisabethanische Bühne mit Balkon, Säulen, Thron, Truhe und Fackeln", en: "Elizabethan stage with balcony, pillars, throne, chest and torches" },
    thumb: "/situation-rooms/film/shakespeare-thumb.webp",
  },
  {
    id: "zauberwald",
    name: { de: "Verwunschener Wald", en: "Enchanted forest" },
    line: { de: "Knorrige Eichen, Pilzring, Moosbrücke über dem Bach, Laternen und ein Steinkreis", en: "Gnarled oaks, a fairy ring, a mossy bridge over the stream, lanterns and a stone circle" },
    thumb: "/situation-rooms/film/zauberwald-thumb.webp",
  },
  {
    id: "florenz",
    name: { de: "Florenz", en: "Florence" },
    line: { de: "Terrasse über den Dächern, Dom und Campanile", en: "A terrace above the rooftops, cathedral dome and bell tower" },
    thumb: "/situation-rooms/film/florenz-thumb.webp",
  },
  {
    id: "fifth",
    name: { de: "New York, Fifth Avenue", en: "New York, Fifth Avenue" },
    line: { de: "Gehweg, Hydrant, Hotdog-Wagen, Straßenuhr und ein gelbes Taxi", en: "Sidewalk, hydrant, hot dog cart, street clock and a yellow cab" },
    thumb: "/situation-rooms/film/fifth-thumb.webp",
  },
  {
    id: "rockies",
    name: { de: "Rocky Mountains", en: "Rocky Mountains" },
    line: { de: "Bergsee, Zelt, Lagerfeuer und Kanu", en: "Mountain lake, tent, campfire and canoe" },
    thumb: "/situation-rooms/film/rockies-thumb.webp",
  },
];

export const CAST: { id: CastId; name: string; she: boolean; what: T2; fur: string; white: string; black: string; eyes: string; swatch: string }[] = [
  { id: "luna", name: "Luna", she: true, what: { de: "weiße Tigerin", en: "white tigress" }, fur: "#EEE7DC", white: "#FFFDF8", black: "#2A2624", eyes: "#4F86B8", swatch: "#EEE7DC" },
  { id: "leo", name: "Leo", she: false, what: { de: "Goldtiger", en: "golden tiger" }, fur: "#E2A64A", white: "#FBF0DC", black: "#8A5326", eyes: "#9B6A2E", swatch: "#E2A64A" },
  { id: "kira", name: "Kira", she: true, what: { de: "rote Tigerin", en: "red tigress" }, fur: "#CF4E1E", white: "#F8E8D4", black: "#1A1310", eyes: "#7A4220", swatch: "#CF4E1E" },
  { id: "nox", name: "Nox", she: false, what: { de: "schwarzer Tiger", en: "black tiger" }, fur: "#3A302C", white: "#8C7D72", black: "#120E0D", eyes: "#C9A13A", swatch: "#3A302C" },
  { id: "sumi", name: "Sumi", she: true, what: { de: "blaugraue Tigerin", en: "blue-grey tigress" }, fur: "#8D929C", white: "#EEF0F2", black: "#26282E", eyes: "#6E9A5A", swatch: "#8D929C" },
];

/** Farben fürs Oberteil (Kragen und Bündchen in der Kontrastfarbe) */
export const SHIRT_COLORS: { hex: string; name: T2; trim: string; second: string }[] = [
  { hex: "#221E1D", name: { de: "Schwarz", en: "Black" }, trim: "#F27A1C", second: "#EFEAE2" },
  { hex: "#EFEAE2", name: { de: "Weiß", en: "White" }, trim: "#2C4A7A", second: "#2C4A7A" },
  { hex: "#B3312B", name: { de: "Rot", en: "Red" }, trim: "#EFEAE2", second: "#EFEAE2" },
  { hex: "#2C4A7A", name: { de: "Blau", en: "Blue" }, trim: "#EFEAE2", second: "#EFEAE2" },
  { hex: "#3E6B45", name: { de: "Grün", en: "Green" }, trim: "#E2B53A", second: "#E9DFC8" },
  { hex: "#E2B53A", name: { de: "Gelb", en: "Yellow" }, trim: "#221E1D", second: "#221E1D" },
  { hex: "#D98BA0", name: { de: "Rosa", en: "Pink" }, trim: "#EFEAE2", second: "#EFEAE2" },
  { hex: "#C9B08A", name: { de: "Beige", en: "Beige" }, trim: "#5B3F2C", second: "#5B3F2C" },
];

export const PATTERNS: { id: PatternId; name: T2 }[] = [
  { id: "plain", name: { de: "einfarbig", en: "plain" } },
  { id: "stripes", name: { de: "gestreift", en: "striped" } },
  { id: "check", name: { de: "kariert", en: "checked" } },
];

export const HATS: { id: HatId; name: T2 }[] = [
  { id: "none", name: { de: "ohne Hut", en: "no hat" } },
  { id: "fedora", name: { de: "Filzhut", en: "fedora" } },
  { id: "boater", name: { de: "Strohhut", en: "straw hat" } },
  { id: "cowboy", name: { de: "Cowboyhut", en: "cowboy hat" } },
  { id: "pith", name: { de: "Tropenhelm", en: "pith helmet" } },
  { id: "beret", name: { de: "Baskenmütze", en: "beret" } },
  { id: "beanie", name: { de: "Wollmütze", en: "beanie" } },
];

export const GLASSES: { id: GlassesId; name: T2 }[] = [
  { id: "none", name: { de: "ohne Brille", en: "no glasses" } },
  { id: "sun", name: { de: "Sonnenbrille", en: "sunglasses" } },
  { id: "round", name: { de: "runde Brille", en: "round glasses" } },
];

export const NECKS: { id: NeckId; name: T2 }[] = [
  { id: "none", name: { de: "nichts", en: "nothing" } },
  { id: "scarf", name: { de: "Schal", en: "scarf" } },
  { id: "bandana", name: { de: "Halstuch", en: "neckerchief" } },
  { id: "bow", name: { de: "Fliege", en: "bow tie" } },
];

export const LENSES: { f: Lens; name: T2 }[] = [
  { f: 24, name: { de: "Weitwinkel", en: "Wide angle" } },
  { f: 35, name: { de: "leichter Weitwinkel", en: "Slightly wide" } },
  { f: 50, name: { de: "Normalobjektiv", en: "Normal lens" } },
  { f: 85, name: { de: "Tele", en: "Telephoto" } },
];

export const SHOTS: { id: Shot; name: T2; line: T2 }[] = [
  { id: "totale", name: { de: "Totale", en: "Wide shot" }, line: { de: "Ganze Figur und viel vom Ort", en: "Whole figure and much of the place" } },
  { id: "halbnah", name: { de: "Halbnah", en: "Medium shot" }, line: { de: "Von der Hüfte aufwärts", en: "From the waist up" } },
  { id: "nah", name: { de: "Nah", en: "Close-up" }, line: { de: "Kopf und Schultern", en: "Head and shoulders" } },
];

export const SHOT_NOW: Record<ShotNow, T2> = {
  weit: { de: "Weit", en: "Extreme wide" },
  totale: { de: "Totale", en: "Wide shot" },
  halbtotale: { de: "Halbtotale", en: "Medium wide" },
  halbnah: { de: "Halbnah", en: "Medium shot" },
  nah: { de: "Nah", en: "Close-up" },
  gross: { de: "Groß", en: "Big close-up" },
  detail: { de: "Detail", en: "Detail" },
};

/** Grundausstattung je Figur */
const DEFAULT_OUTFIT: Record<CastId, Outfit> = {
  luna: { color: "#2C4A7A", pattern: "stripes", print: false, hat: "boater", glasses: "none", neck: "none" },
  leo: { color: "#EFEAE2", pattern: "plain", print: false, hat: "fedora", glasses: "sun", neck: "none" },
  kira: { color: "#3E6B45", pattern: "plain", print: false, hat: "pith", glasses: "none", neck: "bandana" },
  nox: { color: "#221E1D", pattern: "plain", print: false, hat: "beanie", glasses: "round", neck: "scarf" },
  sumi: { color: "#D98BA0", pattern: "check", print: false, hat: "beret", glasses: "none", neck: "bow" },
};

export function outfitFor(cast: CastId): Outfit {
  return { ...DEFAULT_OUTFIT[cast] };
}

/** Platz für eine neue Rolle: vorn auf dem Podest, ohne jemanden zu verdecken */
export function freeMark(actors: Actor[]): [number, number] {
  const marks: [number, number][] = [
    [-1.2, -3.9],
    [1.2, -4.1],
    [0, -4.75],
    [-2.9, -3.3],
    [2.9, -3.5],
  ];
  for (const m of marks) if (actors.every((a) => Math.hypot(a.x - m[0], a.z - m[1]) > 1.0)) return m;
  return [0, -3.4];
}

/** Höchstens jede Figur einmal: von keiner bis zu allen fünf am Set */
export const MAX_ACTORS = CAST.length;

/** Zum Start stehen Luna, Leo und Kira auf ihren Marken – jede Rolle lässt sich entfernen und hinzufügen */
function startCast(): Actor[] {
  let out: Actor[] = [];
  for (const c of CAST.slice(0, 3)) out = addActor(out, c.id);
  return out;
}

/** Figur auf die nächste freie Marke stellen (nichts, wenn sie schon am Set steht) */
export function addActor(actors: Actor[], cast: CastId): Actor[] {
  if (actors.length >= MAX_ACTORS || actors.some((a) => a.cast === cast)) return actors;
  const [x, z] = freeMark(actors);
  return [...actors, { cast, x, z, ry: 0, outfit: outfitFor(cast) }];
}

/** Rolle vom Set nehmen; das Ziel der Einstellungsgrößen rückt mit */
export function removeActor(f: FilmState, i: number) {
  if (!f.actors[i]) return;
  f.actors.splice(i, 1);
  f.target = f.target === i ? -1 : f.target > i ? f.target - 1 : f.target;
}

export const DEFAULT_FILM: FilmState = {
  v: 1,
  set: "shakespeare",
  actors: startCast(),
  cam: { lens: 35, dolly: 0.55, crane: 0.35, pan: 0, tilt: -0.03 },
  target: -1,
};

// ---------------------------------------------------------------------------
// Speichern
// ---------------------------------------------------------------------------

const KEY = "sr-filmset-1";

function valid(s: unknown): s is FilmState {
  const f = s as FilmState;
  return !!f && f.v === 1 && typeof f.set === "string" && Array.isArray(f.actors) && !!f.cam && [24, 35, 50, 85].includes(f.cam.lens);
}

/** Stand aus dem Browser oder ein übergebener (Vergleich zweier Fassungen) */
export function loadFilm(raw?: string): FilmState {
  if (typeof window === "undefined") return DEFAULT_FILM;
  try {
    const s = JSON.parse(raw ?? localStorage.getItem(KEY) ?? "null") as unknown;
    if (valid(s)) {
      // leeres Set ist erlaubt (alle Rollen entfernt); jede Figur höchstens einmal
      const actors = s.actors
        .filter((a, k, l) => CAST.some((c) => c.id === a.cast) && l.findIndex((b) => b.cast === a.cast) === k)
        .slice(0, MAX_ACTORS)
        .map((a) => {
          const [x, z] = clampStage(a.x, a.z);
          return { ...a, x, z, outfit: { ...outfitFor(a.cast), ...a.outfit } };
        });
      // abgebaute Sets (Venedig, Dschungel): zurück aufs erste Set
      const set = SETS.some((x) => x.id === s.set) ? s.set : DEFAULT_FILM.set;
      return { ...s, set, actors, target: Math.min(s.target ?? -1, actors.length - 1) };
    }
  } catch {
    // ohne Speicher: Grundeinstellung
  }
  return DEFAULT_FILM;
}

export function saveFilm(s: FilmState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // voll oder gesperrt: nur für diese Sitzung
  }
}
