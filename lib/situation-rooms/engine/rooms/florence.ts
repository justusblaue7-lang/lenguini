import * as THREE from "three";
import { B, G, M, bake, group, item, mat, rod, trackMat, worldUV, LAYER_SOFT, type V3 } from "../kit";
import { canvasTex, rng } from "../textures";
import { scanSurface } from "../surfaces";
import { loadBackdropTexture, moodOf } from "../backdrop";
import type { RoomCtx } from "../ctx";

/**
 * Florenz rund um das Filmset auf dem Dach: Ziegeldächer der Nachbarhäuser (Mönch-und-Nonne-Ziegel,
 * Walmdächer mit flacher Neigung, Schornsteine mit kleinen Hauben, hier und da eine Altana), Hügel
 * im Dunst und – genau im Norden – Dom und Campanile. Die beiden sind ein freigestelltes Foto von
 * der Dachterrasse der Loggia dei Lanzi (Etienne (Li), CC BY-SA 3.0) auf einem weit entfernten
 * Zylinder; der Himmel der Engine steht dahinter. Alles Nahe ist echte Geometrie.
 *
 * Koordinaten wie im Raum: x Osten, z Süden, y = Terrassenboden. Die Straße liegt etwa 21 m tiefer.
 */

const STREET = -21;
const deg = Math.PI / 180;

/** Putzfassade mit Fenstern (Steinrahmen, Läden): Kachel 10,5 × 10,5 m, drei Geschosse */
function facadeTexture(base: string, shutter: string, seed: number) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    // Putz: Flecken, Regenspuren
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = 0.04 + r() * 0.06;
      g.fillStyle = r() < 0.5 ? "#ffffff" : "#6a5a48";
      const s = 4 + r() * 40;
      g.fillRect(r() * w, r() * h, s, s * (0.4 + r()));
    }
    g.globalAlpha = 1;
    const fl = h / 3;
    for (let f = 0; f < 3; f++) {
      // Gesims zwischen den Geschossen
      g.fillStyle = "rgba(90,84,74,0.35)";
      g.fillRect(0, f * fl + fl - 8, w, 6);
      for (let k = 0; k < 3; k++) {
        const cx = (k + 0.5) * (w / 3) + (r() - 0.5) * 6;
        const ww = w * 0.105;
        const wh = fl * 0.54;
        const y0 = f * fl + fl * 0.2;
        // Steinrahmen (Pietra serena)
        g.fillStyle = "#8d887b";
        g.fillRect(cx - ww / 2 - 9, y0 - 9, ww + 18, wh + 16);
        g.fillStyle = "#2a2622";
        g.fillRect(cx - ww / 2, y0, ww, wh);
        const open = r();
        g.fillStyle = shutter;
        if (open < 0.45) {
          // Läden zu: Lamellen
          g.fillRect(cx - ww / 2, y0, ww, wh);
          g.fillStyle = "rgba(0,0,0,0.25)";
          for (let y = y0 + 4; y < y0 + wh; y += 7) g.fillRect(cx - ww / 2, y, ww, 2);
          g.fillRect(cx - 1, y0, 2, wh);
        } else if (open < 0.8) {
          // Läden offen an der Wand
          g.fillRect(cx - ww / 2 - ww * 0.52, y0, ww * 0.48, wh);
          g.fillRect(cx + ww / 2 + ww * 0.04, y0, ww * 0.48, wh);
          g.fillStyle = "rgba(0,0,0,0.22)";
          for (let y = y0 + 4; y < y0 + wh; y += 7) {
            g.fillRect(cx - ww / 2 - ww * 0.52, y, ww * 0.48, 2);
            g.fillRect(cx + ww / 2 + ww * 0.04, y, ww * 0.48, 2);
          }
          // Gardine
          g.fillStyle = "rgba(230,224,210,0.55)";
          g.fillRect(cx - ww / 2 + 3, y0 + 3, ww - 6, wh * 0.7);
        } else {
          // halb geöffnet
          g.fillRect(cx - ww / 2, y0, ww * 0.5, wh);
          g.fillStyle = "rgba(0,0,0,0.25)";
          for (let y = y0 + 4; y < y0 + wh; y += 7) g.fillRect(cx - ww / 2, y, ww * 0.5, 2);
        }
        // Fensterbank
        g.fillStyle = "#9a948a";
        g.fillRect(cx - ww / 2 - 12, y0 + wh + 4, ww + 24, 7);
      }
    }
  });
}

/**
 * Walmdach über w × d (Traufe bei y = 0, schon mit Überstand), Neigung `pitch`. UV in Metern:
 * u entlang der Traufe, v den Hang hinauf – die Ziegelreihen laufen richtig.
 */
function hipRoof(w: number, d: number, pitch: number) {
  const long = w >= d;
  const a = (long ? w : d) / 2;
  const b = (long ? d : w) / 2;
  const h = b * Math.tan(pitch);
  const r = Math.max(0, a - b);
  const cs = Math.cos(pitch);
  const pos: number[] = [];
  const uv: number[] = [];
  // Punkte in (Längsachse, Querachse) – am Ende ggf. vertauscht
  const tri = (p: [number, number, number][], t: [number, number][]) => {
    for (let i = 0; i < 3; i++) {
      const [l, y, q] = p[i];
      if (long) pos.push(l, y, q);
      else pos.push(q, y, l);
      uv.push(t[i][0], t[i][1]);
    }
  };
  const quad = (p: [number, number, number][], t: [number, number][]) => {
    tri([p[0], p[1], p[2]], [t[0], t[1], t[2]]);
    tri([p[0], p[2], p[3]], [t[0], t[2], t[3]]);
  };
  const s = b / cs;
  // vorn (+q) und hinten (−q)
  quad(
    [
      [-a, 0, b],
      [a, 0, b],
      [r, h, 0],
      [-r, h, 0],
    ],
    [
      [-a, 0],
      [a, 0],
      [r, s],
      [-r, s],
    ],
  );
  quad(
    [
      [a, 0, -b],
      [-a, 0, -b],
      [-r, h, 0],
      [r, h, 0],
    ],
    [
      [-a, 0],
      [a, 0],
      [r, s],
      [-r, s],
    ],
  );
  // Walme
  tri(
    [
      [-a, 0, -b],
      [-a, 0, b],
      [-r, h, 0],
    ],
    [
      [-b, 0],
      [b, 0],
      [0, s],
    ],
  );
  tri(
    [
      [a, 0, b],
      [a, 0, -b],
      [r, h, 0],
    ],
    [
      [-b, 0],
      [b, 0],
      [0, s],
    ],
  );
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (!long) {
    // vertauschte Achsen drehen den Umlaufsinn um
    const p = geo.attributes.position.array as Float32Array;
    const u = geo.attributes.uv.array as Float32Array;
    for (let i = 0; i < p.length; i += 9) {
      for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
      const j = (i / 9) * 6;
      for (let k = 0; k < 2; k++) [u[j + 2 + k], u[j + 4 + k]] = [u[j + 4 + k], u[j + 2 + k]];
    }
  }
  geo.computeVertexNormals();
  return { geo, h, r, a, b, long };
}

export interface RoofMats {
  tiles: THREE.Material[];
  ridge: THREE.Material;
  walls: THREE.Material[];
  stone: THREE.Material;
  chimney: THREE.Material;
  dark: THREE.Material;
}

/** Ziegel- und Putzmaterialien für die Dächer ringsum (einmal je Raum) */
export function roofMats(ctx: RoomCtx): RoofMats {
  const tiles = ["#ffffff", "#e9d9cc", "#f4d2b4"].map((c) => {
    const m = mat(c, { unique: true, surf: "stone" });
    scanSurface(m, "coppi", 0.5, 1, 1, ctx.invalidate);
    return m;
  });
  const walls = [
    ["#e2c48f", "#47563f"],
    ["#ead9bb", "#5a4a3a"],
    ["#dcae8a", "#4a5a48"],
    ["#e7d3a5", "#3f4c3c"],
    ["#d9c7b0", "#5b3f2c"],
  ].map(([base, sh], i) => mat("#ffffff", { unique: true, surf: "plaster", map: facadeTexture(base, sh, 11 + i * 7) }));
  return { tiles, ridge: mat("#a8644a", { surf: "stone" }), walls, stone: mat("#8e897c", { surf: "stone" }), chimney: mat("#d6c3a3", { surf: "plaster" }), dark: mat("#2c2723") };
}

/** Ein Haus: Wände bis zur Straße, Walmdach, Schornsteine; Traufe bei `eave` */
function house(p: THREE.Object3D, m: RoofMats, x: number, z: number, w: number, d: number, eave: number, ry: number, r: () => number, detail: number) {
  const g = group(p, [x, 0, z], ry);
  const wall = m.walls[Math.floor(r() * m.walls.length)];
  B(g, w, eave - STREET, d, wall, 0, STREET, 0);
  // Kranzgesims unter der Traufe
  if (detail > 0) B(g, w + 0.16, 0.22, d + 0.16, m.stone, 0, eave - 0.24, 0);
  const over = 0.55;
  const pitch = (19 + r() * 6) * deg;
  const roof = hipRoof(w + over * 2, d + over * 2, pitch);
  M(roof.geo, m.tiles[Math.floor(r() * m.tiles.length)], [0, eave, 0], undefined, g);
  if (detail > 0) {
    // First und Grate mit Firstziegeln
    const along = (v: [number, number, number]): V3 => (roof.long ? [v[0], v[1], v[2]] : [v[2], v[1], v[0]]);
    const y = eave + roof.h + 0.04;
    if (roof.r > 0.01) rod(g, along([-roof.r, y, 0]), along([roof.r, y, 0]), 0.11, m.ridge, 8);
    for (const sl of [-1, 1])
      for (const sq of [-1, 1]) rod(g, along([sl * roof.a, eave + 0.04, sq * roof.b]), along([sl * roof.r, y, 0]), 0.09, m.ridge, 6);
    // Schornsteine mit kleiner Haube
    const n = Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const cx = (r() - 0.5) * (w - 1.6);
      const cz = (r() - 0.5) * (d - 1.6);
      const top = eave + roof.h * 0.7 + 0.9 + r() * 0.8;
      const cw = 0.45 + r() * 0.25;
      B(g, cw, top - eave, cw * (0.8 + r() * 0.5), m.chimney, cx, eave, cz);
      B(g, cw + 0.1, 0.06, cw + 0.1, m.stone, cx, top, cz);
      // Haube aus zwei Ziegeln
      const hood = group(g, [cx, top + 0.24, cz]);
      for (const s of [-1, 1]) M(G.box(cw * 0.75, 0.05, cw + 0.24), m.ridge, [s * cw * 0.3, 0, 0], [0, 0, s * -0.42], hood);
      for (const s of [-1, 1]) B(g, 0.07, 0.2, 0.07, m.chimney, cx + s * (cw / 2 - 0.05), top + 0.06, cz);
    }
    // Altana: kleine Dachloggia mit Pfeilern
    if (detail > 1 && r() < 0.22 && w > 7 && d > 7) {
      const aw = 3.2;
      const ax = (r() - 0.5) * (w - aw - 1);
      const az = (r() - 0.5) * (d - aw - 1);
      const ay = eave + roof.h * 0.5;
      B(g, aw, 0.25, aw, m.chimney, ax, ay - 0.1, az);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.28, 2.3, 0.28, m.chimney, ax + sx * (aw / 2 - 0.14), ay, az + sz * (aw / 2 - 0.14));
      const ar = hipRoof(aw + 0.6, aw + 0.6, 20 * deg);
      M(ar.geo, m.tiles[0], [ax, ay + 2.3, az], undefined, g);
      B(g, aw + 0.1, 0.2, aw + 0.1, m.stone, ax, ay + 2.15, az);
    }
  }
  return g;
}

export interface RoofscapeOpts {
  /** frei bleiben (eigenes Haus, Terrasse): true = hier kein Nachbarhaus */
  skip: (x: number, z: number, w: number, d: number) => boolean;
  /** höchste Firsthöhe an dieser Stelle (z. B. damit der Dom sichtbar bleibt) */
  cap?: (x: number, z: number) => number;
  seed?: number;
}

/**
 * Dachlandschaft ringsum: Häuserblöcke auf einem verschobenen Raster, schmale Gassen dazwischen.
 * Nah mit Schornsteinen und Firstziegeln, in der Ferne nur noch Wand und Dach.
 */
export function roofscape(ctx: RoomCtx, o: RoofscapeOpts) {
  const m = roofMats(ctx);
  const r = rng(o.seed ?? 77);
  const near = group();
  const far = group();
  const cell = 12.5;
  for (let i = -18; i <= 18; i++)
    for (let j = -18; j <= 18; j++) {
      const cx = i * cell + (j % 2 ? cell * 0.35 : 0);
      const cz = j * cell;
      const dist = Math.hypot(cx, cz);
      if (dist > 225) continue;
      // jede Zelle: ein bis zwei Häuser, Gassen 3–6 m
      const split = r() < 0.45;
      const parts = split ? 2 : 1;
      for (let k = 0; k < parts; k++) {
        const gap = 3 + r() * 3;
        const w = (cell - gap) / (split ? 2 : 1) - (split ? 0.3 : 0);
        const d = cell - 2.5 - r() * 3;
        const x = cx + (split ? (k - 0.5) * (w + 0.6) : 0) + (r() - 0.5) * 1.2;
        const z = cz + (r() - 0.5) * 1.5;
        if (o.skip(x, z, w, d)) continue;
        // Nachbarhäuser etwa so hoch wie das eigene (fünf, sechs Geschosse)
        let eave = -4.2 + r() * 6.4;
        const pitchH = Math.min(w, d) * 0.5 * Math.tan(22 * deg) + 0.5;
        if (o.cap) eave = Math.min(eave, o.cap(x, z) - pitchH);
        const det = dist < 70 ? 2 : dist < 130 ? 1 : 0;
        house(dist < 70 ? near : far, m, x, z, w, d, eave, (r() - 0.5) * 0.08, r, det);
      }
    }
  for (const g of [near, far]) {
    bake(g);
    g.children.forEach((c) => {
      const mesh = c as THREE.Mesh;
      // Fassaden: Welt-UVs (Fensterraster läuft über die Häuser), Dächer behalten ihre Hang-UVs
      if (mesh.isMesh && m.walls.includes(mesh.material as THREE.Material)) worldUV(mesh.geometry, 10.5);
      // Zehntausende Dreiecke: beim Überfahren mit der Maus nicht prüfen (kostete ~10 ms je Bewegung)
      mesh.raycast = () => undefined;
      mesh.userData.noPick = true;
    });
    ctx.root.add(item(g, { vocab: "house", block: false, noBlob: true }));
  }
}

/** Hügel ringsum im Dunst (Fiesole im Norden höher, im Süden Bellosguardo und San Miniato) */
export function hills(ctx: RoomCtx) {
  const N = 180;
  const pos: number[] = [];
  const idx: number[] = [];
  const R0 = 1900;
  const R1 = 3000;
  const ridge = (az: number) => {
    const n = Math.sin(az * 3.1 + 0.4) * 0.5 + Math.sin(az * 7.3 + 1.7) * 0.25 + Math.sin(az * 13.9 + 0.2) * 0.12;
    // Norden (az ≈ −90°) höher
    const north = Math.max(0, -Math.sin(az));
    // gut 2° über dem Horizont im Norden, sonst flache Höhenzüge
    return 38 + north * 92 + n * 22;
  };
  for (let i = 0; i <= N; i++) {
    const az = (i / N) * Math.PI * 2;
    const hgt = ridge(az);
    for (const [R, y] of [
      [R0, STREET - 4],
      [R0 + (R1 - R0) * 0.55, hgt * 0.85 + STREET],
      [R1, hgt + STREET],
      [R1 + 300, STREET + hgt * 0.4],
    ] as [number, number][])
      pos.push(Math.cos(az) * R, y, Math.sin(az) * R);
    if (i < N) {
      const a0 = i * 4;
      const b0 = (i + 1) * 4;
      for (let k = 0; k < 3; k++) idx.push(a0 + k, b0 + k, a0 + k + 1, a0 + k + 1, b0 + k, b0 + k + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = mat("#6f7c62", { surf: "stone" });
  const mesh = M(geo, m, [0, 0, 0], undefined, undefined, { noShadow: true });
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.raycast = () => undefined;
  mesh.userData.noPick = true;
  ctx.root.add(mesh);
}

const PLATE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const PLATE_FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uExposure, uGain, uOn;
varying vec2 vUv;
void main() {
  vec4 t = texture2D(map, vUv);
  // Das Foto ist schon fertig getont: Tonkurve der Komposition umkehren (wie bei den Aussichten)
  vec3 hdr = -log(max(1.0 - min(t.rgb, vec3(0.997)), vec3(1e-4))) / max(uExposure, 1e-3);
  gl_FragColor = vec4(hdr * uGain, t.a * uOn);
}`;

/**
 * Dom und Campanile: freigestelltes Foto auf einem Zylinderstück (Halbmesser R) um `center`, Mitte
 * bei Azimut `az` (atan2(z, x)), Breite `span`, Höhenwinkel el0 (unten) bis el1 (oben).
 */
export function duomoPlate(ctx: RoomCtx, o: { center: V3; R: number; az: number; span: number; el0: number; el1: number }) {
  const [cx, cy, cz] = o.center;
  const N = 48;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const y0 = cy + o.R * Math.tan(o.el0);
  const y1 = cy + o.R * Math.tan(o.el1);
  for (let i = 0; i <= N; i++) {
    const a = o.az - o.span / 2 + (o.span * i) / N;
    const x = cx + Math.cos(a) * o.R;
    const z = cz + Math.sin(a) * o.R;
    pos.push(x, y1, z, x, y0, z);
    uv.push(i / N, 0, i / N, 1);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const uniforms = { map: { value: null as THREE.Texture | null }, uExposure: ctx.exposure, uGain: { value: 1 }, uOn: { value: 0 } };
  const m = trackMat(new THREE.ShaderMaterial({ vertexShader: PLATE_VERT, fragmentShader: PLATE_FRAG, uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false }));
  m.userData.sky = true;
  const mesh = new THREE.Mesh(geo, m);
  mesh.layers.set(LAYER_SOFT);
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  mesh.userData.noPick = true;
  mesh.raycast = () => undefined;
  ctx.root.add(mesh);
  // Wörter beim Überfahren: Kuppel und Glockenturm (unsichtbare Felder näher am Betrachter)
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const field = (vocab: "dome" | "bellTower", az: number, el: number, w: number, h: number) => {
    const R = 60;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2 * R * Math.tan(w / 2), 2 * R * Math.tan(h / 2)), hidden);
    p.position.set(cx + Math.cos(az) * Math.cos(el) * R, cy + Math.sin(el) * R, cz + Math.sin(az) * Math.cos(el) * R);
    p.lookAt(cx, cy, cz);
    p.layers.set(LAYER_SOFT);
    ctx.root.add(item(p, { vocab, block: false, noBlob: true }));
  };
  // Lage im Foto: Kuppel rechts der Mitte, Campanile links
  const u2az = (u: number) => o.az - o.span / 2 + o.span * u;
  const v2el = (v: number) => o.el1 - (o.el1 - o.el0) * v;
  field("dome", u2az(0.755), v2el(0.55), o.span * 0.34, (o.el1 - o.el0) * 0.62);
  field("bellTower", u2az(0.148), v2el(0.6), o.span * 0.1, (o.el1 - o.el0) * 0.72);
  const get = loadBackdropTexture(ctx, "florenz");
  let want = "";
  ctx.onMood((id) => {
    const mood = moodOf(id);
    want = mood;
    ctx.wait(
      get(mood).then((t) => {
        if (!t || want !== mood || !ctx.alive()) return;
        uniforms.map.value = t;
        uniforms.uOn.value = 1;
        ctx.invalidate();
      }),
      5000,
    );
  });
  return mesh;
}
