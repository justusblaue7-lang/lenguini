import type * as THREE from "three";
import type { ItemMeta } from "../kit";
import type { SetId } from "../../film";
import { buildFlorenz } from "./set-florenz";
import { buildShakespeare } from "./set-shakespeare";
import { buildFifth } from "./set-fifth";
import { buildRockies } from "./set-rockies";
import { buildZauberwald } from "./set-zauberwald";

/** Was ein Set-Bauplan von der Bühne bekommt */
export interface SetKit {
  t(de: string, en: string): string;
  /** Höhe der Spielfläche (Oberkante Podest) */
  y: number;
  /** Leuchtkörper – Helligkeit folgt der Lichtstimmung */
  bulb: THREE.Material;
  /** neu zeichnen (nachgeladene Bilder) */
  invalidate(): void;
  /** Teil aufstellen: Standard auf der Spielfläche, zusammengefasst; Hindernis automatisch */
  add(obj: THREE.Object3D, x: number, z: number, ry?: number, o?: { y?: number; meta?: ItemMeta; bake?: boolean }): THREE.Object3D;
}

export interface SetBuild {
  /** Belag der Spielfläche (UVs in Metern: u = x, v = −z) */
  deck: THREE.Material;
  /**
   * Becken hinten: abgedeckt (Standard) oder offen; darin Wasser (Höhe y, Farbe der Tiefe, Wellen) oder
   * ein eigener Boden (Fahrbahn) auf Höhe y. UVs in Metern.
   */
  tank?: { open: boolean; water?: { y: number; deep: string; amp?: number }; floor?: { y: number; mat: THREE.Material } };
  /** Kann hier jemand stehen? (sonst überall auf der Spielfläche) */
  stand?: (x: number, z: number) => boolean;
  /** Ausweichplätze für Darsteller */
  marks?: [number, number][];
}

export type SetBuilder = (k: SetKit) => SetBuild;

export const SET_BUILDERS: Record<SetId, SetBuilder> = {
  shakespeare: buildShakespeare,
  zauberwald: buildZauberwald,
  florenz: buildFlorenz,
  fifth: buildFifth,
  rockies: buildRockies,
};
