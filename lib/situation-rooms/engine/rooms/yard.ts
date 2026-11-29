import * as THREE from "three";
import { bake, item, group, mat, type V3 } from "../kit";
import { tree, bicycle, bikeStand, raisedBed, stringLights, treeBench, beerTableSet, coffeeBike } from "../props-outdoor";
import { aFrame, chalkTex, pallet } from "../props-workshop";
import type { BackdropSpec } from "../backdrop";
import type { RoomCtx } from "../ctx";

/**
 * Der Fabrikhof vor der Ideenwerkstatt (F): Kopfsteinpflaster, ringsum alte Backsteinbauten mit
 * Rösterei, Siebdruckerei, Fahrradwerkstatt, Laderampe, Feuertreppe und Durchfahrt zur Straße,
 * dahinter Schornstein, Wasserturm und die Stadt. Boden und Fassaden sind gebacken (Panorama),
 * was im Hof steht, ist echt (Parallaxe) und wirft beim Backen nur seinen Schatten.
 *
 * Werkstatt: Tor in der Westwand (x = −8, z −3,2 … 1,8). Hof: x −34 … −8, z −20 … 16.
 */
export const YARD = {
  y: -0.12,
  x0: -34,
  x1: -7,
  z0: -20,
  z1: 16,
};

const deg = Math.PI / 180;
export const YARD_VIEW: BackdropSpec = {
  name: "hof",
  center: [-1.0, 1.62, -0.4],
  az: [88 * deg, 184 * deg],
  el: [-48 * deg, 44 * deg],
  ground: YARD.y,
  groundRect: [YARD.x0 - 2, YARD.z0 - 2, YARD.x1, YARD.z1 + 2],
  walls: [
    { a: [YARD.x0, YARD.z0], b: [YARD.x0, YARD.z1], y: [YARD.y, 21] },
    { a: [YARD.x1 - 0.3, YARD.z0], b: [YARD.x0, YARD.z0], y: [YARD.y, 24] },
    { a: [YARD.x0, YARD.z1], b: [YARD.x1 - 0.3, YARD.z1], y: [YARD.y, 13] },
  ],
  radius: 320,
  vocab: "courtyard",
};

/** Das, was im Hof steht (im Raum echt). */
export function yardNear(ctx: RoomCtx) {
  const { t } = ctx;
  const Y = YARD.y;
  const bark = mat("#5e4a3c");
  const leaf = mat("#6f8f55");
  const leaf2 = mat("#5b7a47");
  const steel = mat("#3b3f40");
  const tyre = mat("#1f1d1c");
  const wood = mat("#b9915f");
  const woodDark = mat("#8a6a46");
  const near = (o: THREE.Object3D, x: number, z: number, ry = 0, vocab: Parameters<typeof item>[1]["vocab"] = "courtyard") => {
    o.position.set(x, Y, z);
    o.rotation.y = ry;
    o.userData.nearLive = true;
    ctx.place(item(o, { vocab, block: false, noBlob: true }), x, z, ry, { y: Y });
    return o;
  };
  // Kastanie mit Rundbank
  near(tree(11, { bark, leaf, leaf2 }, 7), -20.5, 2.5, 0, "tree");
  near(treeBench({ wood, steel }, 1.0), -20.5, 2.5, 0, "bench");
  near(tree(8.5, { bark, leaf: leaf2, leaf2: leaf }, 12), -29.5, 12.5, 0, "tree");
  // Fahrräder am Bügel
  const bikes = group();
  for (let k = 0; k < 4; k++) {
    const s = bikeStand({ steel });
    s.position.set(k * 0.9, 0, 0);
    s.rotation.y = Math.PI / 2;
    bikes.add(s);
  }
  const bm = { frame: mat("#2f5d7a"), tyre, seat: mat("#2b2522") };
  for (const [k, col, lean] of [
    [0, "#2f5d7a", 0.05],
    [1, "#c65220", -0.04],
    [3, "#d9d2c3", 0.06],
  ] as [number, string, number][]) {
    const b = bicycle({ ...bm, frame: mat(col) }, lean);
    b.position.set(k * 0.9 + 0.12, 0, 0.1);
    b.rotation.y = Math.PI / 2;
    bikes.add(b);
  }
  near(bikes, -13.0, -11.5, 0, "bicycle");
  // Hochbeete (Gemeinschaftsgarten)
  const flower = mat("#e08a3c");
  near(raisedBed(2.4, { wood, soil: mat("#5a4434"), leaf, leaf2, flower }, 4), -15.5, 9.5, 0.04, "plant");
  near(raisedBed(2.0, { wood: woodDark, soil: mat("#5a4434"), leaf: leaf2, leaf2: leaf, flower: mat("#d9553e") }, 9), -19.0, 10.2, -0.08, "plant");
  // Biertisch, Kaffee-Fahrrad, Palettenstapel
  near(beerTableSet({ wood, steel }), -16.5, -4.5, 0.1, "table");
  near(coffeeBike({ body: mat("#2f5d4f"), frame: steel, tyre, top: wood, canopy: mat("#e9e1d3"), machine: mat("#c9c3b8") }), -27.5, -8.5, 0.6, "bicycle");
  const pal = group();
  for (let k = 0; k < 5; k++) {
    const p = pallet({ wood: mat("#c7a77c"), dark: woodDark });
    p.position.set(0, k * 0.144, 0);
    p.rotation.y = (k % 2) * 0.06;
    pal.add(p);
  }
  near(pal, -11.2, -16.8, 0.2, "pallet");
  // Kundenstopper vor dem Tor
  near(aFrame(chalkTex([t("# Heute", "# Today"), t("Testverkauf!", "Test sale!"), "~", t("! drinnen am Stand", "! inside at the stall")], { w: 620, h: 980, seed: 8 }), { wood: woodDark }), -8.4, 1.0, -Math.PI / 2 + 0.35, "chalkboard");
  // Lichterketten über den Hof
  const lights = group();
  const lm = { cable: mat("#2b2725"), bulb: ctx.bulb };
  for (const [a, b] of [
    [
      [-7.4, 4.1, -2.6],
      [-33.8, 6.0, -6.0],
    ],
    [
      [-7.4, 4.1, 1.2],
      [-33.8, 6.0, 9.0],
    ],
    [
      [-14, 6.4, -19.8],
      [-24, 6.0, 15.8],
    ],
  ] as [V3, V3][])
    lights.add(stringLights(a, b, lm, 1.1, 26));
  lights.userData.nearLive = true;
  ctx.root.add(item(bake(lights), { vocab: "pendantLamp", block: false, noBlob: true }));
}
