import { futureCity } from "../engine/props-city";
import { ZUKUNFT_GROUND, ZUKUNFT_SUN_AZ } from "../engine/rooms/zukunft";
import type { BakeScene } from "./bake";
import { yardScene } from "./yard-scene";
import { streetScene } from "./street-scene";
import { lakeScene } from "./lake-scene";

/**
 * Außenszenen zum Backen der Fernsicht – je Panorama eine. Hier zählen weder Dreiecke noch
 * Texturgrößen: Die Szenen werden nur offline gerendert (siehe bake.ts).
 */
export const BAKE_SCENES: Record<string, () => BakeScene> = {
  hof: yardScene,
  boulevard: streetScene,
  see: lakeScene,
  zukunft: () => {
    const city = futureCity({
      groundY: ZUKUNFT_GROUND,
      rot: 0.32,
      sunAz: ZUKUNFT_SUN_AZ + 0.05,
      sunElev: 0.82,
      visible: (x, z) => z < 8 || x < -9,
      detail: 2,
      realShadows: true,
    });
    return { group: city.group, setMood: city.setMood, shadow: { center: [-200, ZUKUNFT_GROUND, -520], half: 1150, size: 8192 } };
  },
};
