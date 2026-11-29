import * as THREE from "three";
import { group, item, mat, type V3 } from "../kit";
import { tree, streetLamp, bicycle, bikeStand, car, tram, catenaryPole, person } from "../props-outdoor";
import type { BackdropSpec } from "../backdrop";
import type { RoomCtx } from "../ctx";
import type { VocabKey } from "../../vocab";

/**
 * Der Boulevard vor dem Atrium (A): Glasfassade bei x = −7. Boden und Häuserzeile gegenüber
 * sind gebacken (bake/street-scene.ts); was steht – Bäume, Laternen, Fahrleitungsmasten, parkende
 * Autos, die Straßenbahn, Räder, Passanten – ist echt und wirft beim Backen nur Schatten.
 */
export const STREET = {
  y: -0.12,
  curbNear: -12.0,
  bikeNear: [-14.3, -16.2] as [number, number],
  tram: [-19.4, -27.0] as [number, number],
  rails: [-21.3, -25.1],
  bikeFar: [-30.2, -32.1] as [number, number],
  curbFar: -34.4,
  facadeX: -40,
  side: [14, 28] as [number, number],
  treesNear: [-31.5, -22.5, -13.5, 13.5, 22.5, 31.5].map((z) => [-10.9, z] as [number, number]).concat([[-10.9, -4.5]]),
  treesFar: [-36, -27, -18, -9, 0, 9, 36].map((z) => [-35.8, z] as [number, number]),
};

const deg = Math.PI / 180;
export const JOB_VIEW: BackdropSpec = {
  name: "boulevard",
  center: [-1.5, 2.2, 0],
  az: [90 * deg, 180 * deg],
  el: [-44 * deg, 46 * deg],
  ground: STREET.y,
  groundRect: [STREET.facadeX - 6, -90, -7.2, 90],
  walls: [{ a: [STREET.facadeX, 90], b: [STREET.facadeX, -90], y: [STREET.y, 28] }],
  radius: 420,
  vocab: "street",
};

export function streetNear(ctx: RoomCtx) {
  const Y = STREET.y;
  const bark = mat("#5e4a3c");
  const leaf = mat("#6f8f55");
  const leaf2 = mat("#5b7a47");
  const steel = mat("#2f3b37");
  const tyre = mat("#1f1d1c");
  const add = (g: THREE.Object3D, vocab: VocabKey) => {
    g.userData.nearLive = true;
    ctx.place(item(g, { vocab, block: false, noBlob: true }), 0, 0, 0, { y: Y });
  };
  // Bäume (Linden) beidseits
  const trees = group();
  [...STREET.treesNear, ...STREET.treesFar].forEach(([x, z], i) => {
    const t = tree(9.5 + ((i * 37) % 5) * 0.6, { bark, leaf: i % 2 ? leaf : leaf2, leaf2: i % 2 ? leaf2 : leaf }, 20 + i);
    t.position.set(x, 0, z);
    t.rotation.y = i * 1.7;
    trees.add(t);
  });
  add(trees, "tree");
  // Laternen
  const lamps = group();
  const lm = { pole: steel, head: steel, bulb: ctx.bulb };
  for (const z of [-27, -18, -9, 0, 9, 18, 27]) {
    const a = streetLamp(lm, 5.2);
    a.position.set(STREET.curbNear + 0.5, 0, z);
    a.rotation.y = Math.PI;
    lamps.add(a);
    const b = streetLamp(lm, 5.2);
    b.position.set(STREET.curbFar - 0.5, 0, z + 4.5);
    lamps.add(b);
  }
  add(lamps, "streetLamp");
  // Fahrleitung über dem Rasengleis
  const poles = group();
  const mid = (STREET.tram[0] + STREET.tram[1]) / 2;
  for (const z of [-60, -30, 0, 30, 60]) {
    const p = catenaryPole(7.2, { pole: steel, wire: mat("#2b2725") }, 7.2);
    p.position.set(mid, 0, z);
    poles.add(p);
  }
  // Fahrdrähte längs
  for (const c of STREET.rails) {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 180, 4), mat("#2b2725"));
    wire.rotation.x = Math.PI / 2;
    wire.position.set(c, 6.3, 0);
    poles.add(wire);
  }
  add(poles, "tram");
  // Straßenbahn auf dem fernen Gleis
  const tr = tram(30, { body: mat("#e7c85a"), band: mat("#2b2522"), glass: mat("#3e484c"), roof: mat("#c9c3b8"), dark: mat("#2b2725") });
  tr.position.set(STREET.rails[1], 0, -6);
  tr.rotation.y = Math.PI / 2;
  const tramG = group();
  tramG.add(tr);
  add(tramG, "tram");
  // Parkende Autos
  const cars = group();
  const paints = ["#3A6EA5", "#d9d2c3", "#2b2522", "#9a4a33", "#7d8c99", "#e9e1d3", "#2f5d4f", "#c8372d", "#55605b"];
  const cm = { glass: mat("#3e484c"), tyre, trim: mat("#8d9499"), light: mat("#f4f1ea") };
  [
    [STREET.curbNear - 1.15, -25.5, Math.PI / 2],
    [STREET.curbNear - 1.15, -19.8, Math.PI / 2],
    [STREET.curbNear - 1.15, 1.5, -Math.PI / 2],
    [STREET.curbNear - 1.15, 7.4, -Math.PI / 2],
    [STREET.curbNear - 1.15, 18.8, -Math.PI / 2],
    [STREET.curbFar + 1.15, -21, -Math.PI / 2],
    [STREET.curbFar + 1.15, -9.5, -Math.PI / 2],
    [STREET.curbFar + 1.15, 2.4, Math.PI / 2],
    [STREET.curbFar + 1.15, 36, Math.PI / 2],
  ].forEach(([x, z, ry], i) => {
    const c = car({ ...cm, paint: mat(paints[i % paints.length]) }, i % 3 === 0 ? 4.6 : 4.1);
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    cars.add(c);
  });
  add(cars, "car");
  // Fahrradbügel vor dem Atrium
  const bikes = group();
  for (let k = 0; k < 4; k++) {
    const s = bikeStand({ steel });
    s.position.set(-8.4, 0, 6.6 + k * 0.9);
    s.rotation.y = 0;
    bikes.add(s);
  }
  for (const [k, col, lean] of [
    [0, "#2f5d7a", 0.05],
    [2, "#c65220", -0.05],
  ] as [number, string, number][]) {
    const b = bicycle({ frame: mat(col), tyre, seat: mat("#2b2522") }, lean);
    b.position.set(-8.5, 0, 6.6 + k * 0.9 + 0.12);
    b.rotation.y = Math.PI / 2;
    bikes.add(b);
  }
  add(bikes, "bicycle");
  // Passanten
  const people = group();
  const looks = [
    ["#2f5d4f", "#2b2522", "#e2b48c", "#3a2a1f"],
    ["#c65220", "#3b3f40", "#c08a64", "#1C120C"],
    ["#e9e1d3", "#3A6EA5", "#f0c9a4", "#8a5a3b"],
    ["#55605b", "#2b2522", "#a8714d", "#2b2522"],
    ["#9a4a33", "#d9d2c3", "#e9c4a0", "#c9a46a"],
    ["#3A6EA5", "#2b2522", "#7a4f35", "#1C120C"],
  ];
  (
    [
      [-9.6, -12, 0.3],
      [-10.4, 10.5, Math.PI + 0.2],
      [-36.8, -4, -0.2],
      [-37.4, 14.5, Math.PI],
      [-36.2, 31, 0.4],
      [-33.6, 25.4, Math.PI / 2],
      [-9.2, 27, Math.PI - 0.3],
    ] as V3[]
  ).forEach(([x, z, ry], i) => {
    const lk = looks[i % looks.length];
    const p = person({ coat: mat(lk[0]), trousers: mat(lk[1]), skin: mat(lk[2]), hair: mat(lk[3]), bag: i % 3 === 0 ? mat("#8a6a46") : undefined }, i % 2 ? 0.25 : -0.2, 1.62 + (i % 3) * 0.09);
    p.position.set(x, 0, z);
    p.rotation.y = ry - Math.PI / 2;
    people.add(p);
  });
  add(people, "passerby");
}
