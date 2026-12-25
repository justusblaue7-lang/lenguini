import type * as THREE from "three";
import type { ItemMeta, V3 } from "./kit";
import type { WalkZone } from "./nav";
import type { FloorId, LightId } from "../store";
import type { TigerPose } from "./tiger-geo";
import type { StageSpec } from "./film/stage";
import type { CastId, Outfit } from "../film";

/** Was ein Raum-Bauplan vom Viewer bekommt. */
export interface SpotView {
  eye: V3;
  look: V3;
  /** Bildwand (Breite, Höhe in m): neben dem Objekt-Panel ganz ins Bild holen, Abstand höchstens `max` */
  fit?: { w: number; h: number; max: number };
  /** Objekt fährt (Kamerawagen): Markierung folgt ihm, mit diesem Versatz zum Ursprung */
  follow?: V3;
  /** ohne Umriss (z. B. Legerios Theke: daneben öffnet sich gleich ein Panel) */
  plain?: boolean;
  /** Markierung an dieser Stelle im Raum statt über der Mitte des Objekts */
  mark?: V3;
  /** eigene Oberfläche mit Bühne: dieser Ausschnitt (Höhe, Breite in m um `look`) füllt die Bühne */
  stage?: { h: number; w: number };
}

export interface PlaceOpts {
  y?: number;
  level?: number;
  meta?: ItemMeta;
  /** zu einem Mesh pro Material zusammenfassen (Standard: ja) */
  bake?: boolean;
}

export interface PlanRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  kind: "gallery" | "stair" | "stage";
}

/** Lenguini im Raum: Position, Blickrichtung, Haltung (sitzend: Sitzfläche bei 0,47 m). */
export interface TutorSpec {
  x: number;
  z: number;
  ry: number;
  pose: TigerPose;
  /** Sitzhöhe (nur sitzend) */
  seat?: number;
  level?: number;
  y?: number;
  /** andere Requisite als die der Haltung (Küche: Kochlöffel) */
  prop?: "clipboard" | "book" | "spoon" | null;
}

/**
 * Eine weitere Figur im Raum – ein Tiger aus dem Filmfundus (Fell, Oberteil, Hut, Brille, Halstuch),
 * z. B. Legerio, der Verleger, hinter seiner Ladentheke. Schaut wie Lenguini zu, wer näher kommt.
 */
export interface FigureSpec {
  id: string;
  cast: CastId;
  outfit: Outfit;
  pose: TigerPose;
  /** Sitzhöhe (nur sitzend) */
  seat?: number;
  prop?: "clipboard" | "book" | "sketchpad" | "spoon" | null;
  x: number;
  z: number;
  ry: number;
  y?: number;
  level?: number;
  /** Wort beim Zeigen, Spot beim Anklicken */
  meta?: ItemMeta;
}

/** Stadtmodell: Mitte der Rasterfläche, Höhe der Tischplatte, Drehung um y. */
export interface CitySpec {
  x: number;
  z: number;
  y: number;
  ry: number;
}

/** Lichtstimmung (Sonne, Himmel, Lampen, Belichtung). */
export interface Mood {
  elev: number;
  az: number;
  sun: string;
  si: number;
  sky: string;
  ground: string;
  hi: number;
  bulb: number;
  glass: string;
  gi: number;
  exp: number;
  lamp: number;
}

export interface RoomCtx {
  t(de: string, en: string): string;
  root: THREE.Group;
  /** anpassbare Wandfarbe (Marker-Strich als Textur) */
  wall: THREE.MeshLambertMaterial;
  /** anpassbarer Boden */
  floor: THREE.MeshLambertMaterial;
  /** anpassbarer Akzent (Polster, Akzentmöbel) */
  accent: THREE.MeshLambertMaterial;
  /** Fensterglas – Farbe folgt der Lichtstimmung */
  glass: THREE.Material;
  /** Leuchtkörper – Helligkeit folgt der Lichtstimmung */
  bulb: THREE.Material;
  /** Bodenhöhen je Ebene (0 = Boden, 1 = Galerie) */
  levels: number[];
  place(obj: THREE.Object3D, x: number, z: number, ry?: number, o?: PlaceOpts): THREE.Object3D;
  spot(id: string, obj: THREE.Object3D, view: SpotView): void;
  zone(z: WalkZone): void;
  /** festes Hindernis (Säulen, Raum unter der Treppe) */
  block(x0: number, z0: number, x1: number, z1: number, level?: number): void;
  /** Lampenposition für die Nachtstimmung (höchstens vier je Raum) */
  lampLight(pos: V3): void;
  /**
   * austauschbares Bild (Gestalten → Kunst); Slot 0 ist das Hauptbild. `foto`: Name eines Fotos in
   * public/situation-rooms/fotos – es hängt dort, solange im Gestalten nichts anderes gewählt ist.
   */
  artSlot(aspect: number, style: number, foto?: string): THREE.Material;
  /** Schild mit dem Raumnamen */
  signSlot(aspect: number): THREE.Material;
  /**
   * Schreibfläche des Whiteboards (Seitenverhältnis Breite/Höhe). Leer zeigt sie ein sauberes
   * Board; die Seite legt mit `setBoardImage` die Vorschau des eigenen Boards darauf. `glow`:
   * Eigenleuchten der Fläche (dunkle Räume), damit das Board lesbar bleibt.
   */
  boardSlot(aspect: number, o?: { glow?: number }): THREE.Material;
  plan(r: PlanRect): void;
  /** Lenguini, der Tutor, in diesem Raum */
  tutor(spec: TutorSpec): void;
  /** weitere Figur (eigenes Fell und Kostüm) */
  figure(spec: FigureSpec): void;
  /**
   * Buchumschlag aus dem Verlag: Platz `slot` der Liste `list` („own“ = eigene veröffentlichte
   * Bücher, „shop“ = Auslage im Laden), gefüllt über `setBooks` der Engine. `fallback` steht da,
   * solange die Liste dort nichts hat; `ei` hellt den Umschlag in dunklen Räumen auf.
   */
  coverSlot(list: "own" | "shop", slot: number, o?: { fallback?: THREE.Texture; ei?: number }): THREE.Material;
  /**
   * Stadtplan von Lengione (Raum B): Tischkarte mit dem Stand des Stadtparlaments – Mehrheiten je
   * Wahlkreis, beschlossene Bauten. Gefüllt über `setLengione` der Engine; bis dahin Anfangsstand.
   */
  mapSlot(): THREE.Material;
  /**
   * Berufskompass (Raum A): Zifferblatt auf dem Boden, gefüllt über `setKompass` der Engine (bis
   * dahin der gespeicherte Stand). Norden der Textur zeigt nach −z.
   */
  kompassFace(): THREE.Material;
  /** Nadel des Berufskompasses: dreht sich um ihr eigenes y, Norden (0°) zeigt nach −z */
  kompassNeedle(obj: THREE.Object3D): void;
  /** Stadtmodell (Bausteine verschiebbar) */
  city(spec: CitySpec): void;
  /** Rückruf bei jedem Wechsel der Lichtstimmung (z. B. gemaltes Fensterbild Tag/Nacht) */
  onMood(cb: (id: LightId) => void): void;
  /**
   * Kamerabild für einen Monitor: Die Engine zeichnet den Raum aus dieser Sicht in eine Textur
   * (nach dem Laden, nach jedem Lichtwechsel und wenn Lenguini dazukommt).
   */
  feed(view: { eye: V3; look: V3; fov?: number }, w?: number, h?: number): THREE.Texture;
  /** Belichtung der Komposition (geteilte Uniform – für schon getonte Bilder) */
  exposure: THREE.IUniform<number>;
  /** neu zeichnen (z. B. wenn ein Bild nachgeladen ist) */
  invalidate(): void;
  /** Beim Betreten höchstens `ms` auf dieses Laden warten (danach kommt es nach). */
  wait(p: Promise<unknown>, ms: number): void;
  /** Raum noch geladen? (für spät eintreffende Bilder) */
  alive(): boolean;
  /**
   * Filmset (Raum E): Podest mit Becken, Prospekt, wechselbare Kulisse, bis zu drei Darsteller,
   * Kamerawagen mit Kran auf der Schiene. Liefert die Hülle des Kamerakrans (für den Spot „kamera“).
   */
  stage(spec: StageSpec): { rigRoot: THREE.Object3D };
}

export interface RoomDef {
  size: { w: number; d: number; h: number };
  spawn: { x: number; z: number; yaw: number; pitch: number };
  /** Richtung, aus der die Sonne kommt (0 = Osten/+x, π/2 = Süden/+z, π = Westen, −π/2 = Norden) */
  sunAz: number;
  defaults: { wall: string; floor: FloorId; accent: string; light?: LightId };
  /** halber Öffnungswinkel der Lichtquelle in rad: Sonne klein, Studiolicht groß (weiche Schatten) */
  sunSize?: number;
  /** Belichtung (Standard 1) */
  exposure?: number;
  /** Lichtstimmungen dieses Raums (überschreiben die Grundwerte) */
  moods?: Partial<Record<LightId, Partial<Mood>>>;
  /** Dunst für Fernsicht (Farbe, Beginn, Ende in m) */
  fog?: { color: string; near: number; far: number; byMood?: Partial<Record<LightId, string>> };
  /** Aufnahmepunkt für die Spiegelungen des Raums (Standard: Raummitte, Augenhöhe) */
  envAt?: V3;
  /** Sichtweite der Kamera in m (Standard 90; Fernsicht über eine Stadt braucht mehr) */
  far?: number;
}

export type RoomBuilder = (ctx: RoomCtx) => RoomDef;
