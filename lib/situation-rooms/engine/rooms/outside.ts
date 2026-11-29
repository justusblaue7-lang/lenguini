import * as THREE from "three";
import { B, C, G, M, bake, group, item, mat, glow, trackMat, LAYER_SOFT } from "../kit";
import { canvasTex, rng } from "../textures";
import { citySkyTexture } from "../props-city";
import type { RoomCtx } from "../ctx";

/**
 * Draußen: Himmelskuppel, Dunst/Sichtweite für Räume mit Fernsicht und der Seegarten vor dem
 * Salon. Stadt, Hof und Boulevard kommen als gebackene Panoramen (siehe ../backdrop.ts).
 */
/**
 * Himmelskuppel mit Wolken und Bergen; Abend- und Nachthimmel werden erst gezeichnet, wenn die
 * Stimmung gewechselt wird (schnelleres Betreten).
 */
export function skyDome(ctx: RoomCtx) {
  const tex: Partial<Record<"day" | "dusk" | "night", THREE.Texture>> = {};
  const get = (k: "day" | "dusk" | "night") => (tex[k] ??= trackTex(ctx, citySkyTexture(k)));
  const skyMat = trackMat(new THREE.MeshBasicMaterial({ map: get("day"), side: THREE.BackSide, fog: false, depthWrite: false }));
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1750, 64, 32), skyMat);
  sky.layers.set(LAYER_SOFT);
  sky.userData.noPick = true;
  sky.raycast = () => undefined;
  sky.renderOrder = -10;
  sky.userData.keepInBake = true;
  ctx.root.add(sky);
  ctx.onMood((id) => {
    skyMat.map = get(id === "nacht" ? "night" : id === "abend" ? "dusk" : "day");
    skyMat.needsUpdate = true;
  });
}

/** Zusatztexturen am Raum festhalten, damit sie beim Verlassen freigegeben werden. */
function trackTex(ctx: RoomCtx, t: THREE.Texture) {
  void ctx;
  trackMat(new THREE.MeshBasicMaterial({ map: t }));
  return t;
}

/** Dunst und Sichtweite für Räume mit Stadtblick. */
export const OUTSIDE_DEF = {
  far: 1900,
  fog: { color: "#e2e8ea", near: 160, far: 1650, byMood: { abend: "#efc7a6", nacht: "#232a45" } },
  inkFade: [24, 260, 0.3] as [number, number, number],
};

/**
 * Seegarten vor dem Salon (Ostfenster): Terrasse mit Balustrade, Treppe in den Parterre-Garten mit
 * Buchshecken, Eiben und Springbrunnen, große Bäume, Uferpromenade, der See mit Segelbooten und
 * hoher Fontäne, am anderen Ufer Hügel und ein Städtchen – darüber Himmel mit Bergen.
 */
export function lakeGarden(ctx: RoomCtx, x0: number, glassOpacity = 0.05) {
  skyDome(ctx);
  const glass = ctx.glass as THREE.MeshBasicMaterial;
  glass.transparent = true;
  glass.opacity = glassOpacity;
  glass.depthWrite = false;

  const stone = mat("#e8e1d3");
  const stoneDark = mat("#cfc6b5");
  const hedge = mat("#4f6e3f");
  const yew = mat("#3f5d36");
  const trunk = mat("#6b5444");
  const waterM = mat("#7f9fae");
  const white = mat("#f4f1ea");
  const roofRed = mat("#b5533a");
  const hillM = mat("#8f9c80");
  const GY = -0.7;
  const tx1 = x0 + 5.2;

  // Rasen mit Kieswegen, Beeten und Mähstreifen (eine große Textur)
  const LX0 = tx1;
  const LX1 = x0 + 104;
  const LZ = 58;
  const lawnTex = canvasTex(
    2048,
    2048,
    (g, w, h) => {
      const sx = w / (LX1 - LX0);
      const sz = h / (2 * LZ);
      const X = (x: number) => (x - LX0) * sx;
      const Z = (z: number) => (z + LZ) * sz;
      g.fillStyle = "#8aa86a";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) {
        g.fillStyle = i % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,40,0,0.05)";
        g.fillRect(0, (i * h) / 24, w, h / 24);
      }
      const r = rng(19);
      for (let i = 0; i < 4000; i++) {
        g.fillStyle = `rgba(${60 + r() * 50},${100 + r() * 50},${40 + r() * 30},0.25)`;
        g.fillRect(r() * w, r() * h, 3, 3);
      }
      // Kieswege
      g.fillStyle = "#ddd2bb";
      g.fillRect(0, Z(-2.2), w, 4.4 * sz);
      for (const xx of [x0 + 26, x0 + 50]) g.fillRect(X(xx) - 1.6 * sx, Z(-20), 3.2 * sx, 40 * sz);
      g.beginPath();
      g.arc(X(x0 + 38), Z(0), 7.5 * sx, 0, Math.PI * 2);
      g.fill();
      g.fillRect(0, Z(-21), w, 3 * sz);
      g.fillRect(0, Z(18), w, 3 * sz);
      g.fillRect(X(LX1 - 6), 0, 6 * sx, h);
      // Blumenbeete in den Parterres
      const cols = ["#d9553e", "#f2c14e", "#f4f1ea", "#b04a7a", "#e8813a"];
      for (const [bx0, bx1] of [
        [x0 + 12, x0 + 24.4],
        [x0 + 27.6, x0 + 30.2],
        [x0 + 45.8, x0 + 48.4],
        [x0 + 51.6, x0 + 63],
      ])
        for (const sgn of [-1, 1]) {
          const za = sgn * 4.5;
          const zb = sgn * 15;
          g.fillStyle = "#6f5a44";
          g.fillRect(X(bx0) + 1.2 * sx, Z(Math.min(za, zb)) + 1.2 * sz, (bx1 - bx0 - 2.4) * sx, (Math.abs(zb - za) - 2.4) * sz);
          for (let k = 0; k < 400; k++) {
            g.fillStyle = cols[Math.floor(r() * cols.length)];
            g.beginPath();
            g.arc(X(bx0 + 1.4 + r() * (bx1 - bx0 - 2.8)), Z(Math.min(za, zb) + 1.4 + r() * (Math.abs(zb - za) - 2.8)), 2 + r() * 3, 0, Math.PI * 2);
            g.fill();
          }
        }
    },
    { wrap: false },
  );
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(LX1 - LX0, 2 * LZ), mat("#ffffff", { map: lawnTex }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set((LX0 + LX1) / 2, GY, 0);
  lawn.receiveShadow = true;
  lawn.userData.noPick = true;
  ctx.root.add(item(lawn, { vocab: "park", block: false, noBlob: true }));
  // Wiesen ringsum (bis zum Dunst)
  for (const [ax, az, bx, bz] of [
    [x0, LZ, LX1 + 6, 900],
    [x0, -900, LX1 + 6, -LZ],
  ] as [number, number, number, number][]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(bx - ax, bz - az), mat("#94a777"));
    m.rotation.x = -Math.PI / 2;
    m.position.set((ax + bx) / 2, GY - 0.02, (az + bz) / 2);
    m.userData.noPick = true;
    ctx.root.add(m);
  }

  // Terrasse mit Balustrade und Treppe
  const terrace = group();
  B(terrace, tx1 - x0, 0.6, 22, stone, (x0 + tx1) / 2, GY, 0);
  const posts = (ax: number, az: number, bx: number, bz: number, skip?: [number, number]) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.floor(len / 0.32);
    const yaw = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      if (skip && z > skip[0] && z < skip[1]) continue;
      M(G.lathe("baluster", [[0.0, 0], [0.07, 0], [0.07, 0.06], [0.045, 0.1], [0.085, 0.36], [0.04, 0.6], [0.06, 0.66], [0.06, 0.72], [0.0, 0.72]], 12), stone, [x, -0.1, z], undefined, terrace);
    }
    const segs: [number, number][] = skip ? [[az, skip[0]], [skip[1], bz]] : [[az, bz]];
    for (const [s0, s1] of segs) {
      if (Math.abs(bx - ax) < 0.01) {
        B(terrace, 0.3, 0.1, Math.abs(s1 - s0), stoneDark, ax, 0.62, (s0 + s1) / 2);
        B(terrace, 0.34, 0.12, Math.abs(s1 - s0), stone, ax, -0.12, (s0 + s1) / 2);
      } else {
        B(terrace, len, 0.1, 0.3, stoneDark, (ax + bx) / 2, 0.62, az, yaw - Math.PI / 2);
      }
    }
  };
  posts(tx1 - 0.2, -10.8, tx1 - 0.2, 10.8, [-1.9, 1.9]);
  posts(x0 + 0.4, -10.8, tx1 - 0.2, -10.8);
  posts(x0 + 0.4, 10.8, tx1 - 0.2, 10.8);
  for (const z of [-10.8, -1.9, 1.9, 10.8]) {
    B(terrace, 0.42, 0.86, 0.42, stone, tx1 - 0.2, -0.12, z);
    M(G.lathe("urn", [[0, 0], [0.14, 0], [0.1, 0.08], [0.2, 0.3], [0.22, 0.42], [0, 0.42]], 16), stoneDark, [tx1 - 0.2, 0.74, z], undefined, terrace);
    M(G.sph(0.26, 12, 8), hedge, [tx1 - 0.2, 1.28, z], undefined, terrace, { scale: [1, 0.8, 1] });
  }
  for (let k = 0; k < 4; k++) B(terrace, 0.38, 0.15, 3.6, stone, tx1 + 0.19 + k * 0.38, GY + (3 - k) * 0.15, 0);
  bake(terrace);
  ctx.root.add(item(terrace, { vocab: "railing", block: false, noBlob: true }));

  // Parterres: Buchshecken, Eiben, Springbrunnen
  const garden = group();
  const box = (xa: number, xb: number, za: number, zb: number) => B(garden, Math.abs(xb - xa) + 0.5, 0.62, Math.abs(zb - za) + 0.5, hedge, (xa + xb) / 2, GY, (za + zb) / 2);
  for (const [bx0, bx1] of [
    [x0 + 12, x0 + 24.4],
    [x0 + 51.6, x0 + 63],
  ])
    for (const sgn of [-1, 1]) {
      const za = sgn * 4.5;
      const zb = sgn * 15;
      box(bx0, bx1, za, za);
      box(bx0, bx1, zb, zb);
      box(bx0, bx0, za, zb);
      box(bx1, bx1, za, zb);
      for (const [cx, cz] of [
        [bx0, za],
        [bx1, za],
        [bx0, zb],
        [bx1, zb],
      ]) {
        M(G.cone(0.65, 2.6, 12), yew, [cx, GY + 1.6, cz], undefined, garden);
        M(G.cyl(0.4, 0.45, 0.3, 12), hedge, [cx, GY + 0.15, cz], undefined, garden);
      }
    }
  const fx = x0 + 38;
  M(G.cyl(3.4, 3.5, 0.5, 48), stone, [fx, GY + 0.25, 0], undefined, garden);
  M(G.cyl(3.15, 3.15, 0.02, 48), waterM, [fx, GY + 0.46, 0], undefined, garden);
  M(G.cyl(0.6, 0.9, 0.9, 20), stone, [fx, GY + 0.9, 0], undefined, garden);
  M(G.cyl(1.3, 0.5, 0.18, 24), stone, [fx, GY + 1.42, 0], undefined, garden);
  const jet = M(G.cyl(0.04, 0.12, 2.6, 10), glow("#ffffff", { hdr: 1.2 }), [fx, GY + 2.8, 0], undefined, garden, { soft: true, noShadow: true });
  void jet;
  bake(garden);
  ctx.root.add(item(garden, { vocab: "park", block: false, noBlob: true }));

  // Bäume: Gruppen an den Seiten, Pappeln am Ufer (instanziert)
  const r = rng(41);
  const crowns: [number, number, number, number, number][] = [];
  for (let k = 0; k < 46; k++) {
    const side = k % 2 ? 1 : -1;
    crowns.push([x0 + 10 + r() * 86, GY, side * (22 + r() * 30), 3 + r() * 2.6, 0]);
  }
  for (let z = -54; z <= 54; z += 7) if (Math.abs(z) > 6) crowns.push([LX1 - 9, GY, z + (r() - 0.5) * 2, 1.6, 1]);
  // Kronen aus vier Ballen in zwei Grüntönen, die Stämme reichen bis in die Krone
  const crownGeo = new THREE.IcosahedronGeometry(1, 2);
  const leafA = mat("#6f9256");
  const leafB = mat("#5b7a47");
  const treeA = new THREE.InstancedMesh(crownGeo, leafA, crowns.length * 3);
  const treeB = new THREE.InstancedMesh(crownGeo, leafB, crowns.length * 3);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.34, 1, 7), trunk, crowns.length);
  const m4 = new THREE.Matrix4();
  const qq = new THREE.Quaternion();
  const eu = new THREE.Euler();
  let nA = 0;
  let nB = 0;
  crowns.forEach(([x, y, z, s, poplar], k) => {
    if (poplar) {
      // Pappel: schlanke Säule aus übereinanderliegenden Ballen
      const top = 14;
      m4.compose(new THREE.Vector3(x, y + top * 0.45, z), qq.identity(), new THREE.Vector3(1, top * 0.9, 1));
      stem.setMatrixAt(k, m4);
      for (let j = 0; j < 4; j++) {
        m4.compose(new THREE.Vector3(x + (r() - 0.5) * 0.4, y + 3.6 + j * 2.6, z + (r() - 0.5) * 0.4), qq.setFromEuler(eu.set(0, r() * 6, 0)), new THREE.Vector3(1.7 - j * 0.2, 2.4, 1.7 - j * 0.2));
        if (j % 2) treeB.setMatrixAt(nB++, m4);
        else treeA.setMatrixAt(nA++, m4);
      }
      return;
    }
    const th = 2.6 + s * 0.35;
    const cy = y + th + s * 0.7;
    m4.compose(new THREE.Vector3(x, y + (th + s * 0.6) / 2, z), qq.identity(), new THREE.Vector3(1 + s * 0.08, th + s * 0.6, 1 + s * 0.08));
    stem.setMatrixAt(k, m4);
    const blobs: [number, number, number, number][] = [[0, 0, 0, s]];
    for (let j = 0; j < 3; j++) {
      const a = (j / 3) * Math.PI * 2 + r() * 1.4;
      blobs.push([Math.cos(a) * s * 0.65, (r() - 0.25) * s * 0.5, Math.sin(a) * s * 0.65, s * (0.55 + r() * 0.2)]);
    }
    blobs.forEach(([dx, dy, dz, rr], j) => {
      m4.compose(new THREE.Vector3(x + dx, cy + dy, z + dz), qq.setFromEuler(eu.set(r() * 3, r() * 3, 0)), new THREE.Vector3(rr, rr * 0.85, rr));
      if ((j + k) % 2) treeB.setMatrixAt(nB++, m4);
      else treeA.setMatrixAt(nA++, m4);
    });
  });
  treeA.count = nA;
  treeB.count = nB;
  for (const im of [treeA, treeB, stem]) {
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = true;
    im.receiveShadow = true;
    im.userData.noPick = true;
    ctx.root.add(item(im, { vocab: "plant", block: false, noBlob: true }));
  }

  // Promenade mit Laternen, See, Fontäne, Boote, anderes Ufer
  const shore = group();
  B(shore, 6, 0.3, 2 * LZ, stoneDark, LX1 - 3, GY - 0.3, 0);
  for (let z = -50; z <= 50; z += 12.5) {
    C(shore, 0.06, 0.08, 3.6, mat("#2b2725"), LX1 - 1, GY, z, 8);
    M(G.sph(0.22, 12, 8), glow("#ffe6bf", { hdr: 1.6 }), [LX1 - 1, GY + 3.75, z], undefined, shore, { soft: true, noShadow: true });
  }
  bake(shore);
  ctx.root.add(item(shore, { vocab: "park", block: false, noBlob: true }));
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(4000, 8000), mat("#7d9fb1"));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(LX1 + 2000, GY - 0.6, 0);
  lake.userData.noPick = true;
  lake.raycast = () => undefined;
  ctx.root.add(item(lake, { vocab: "map", block: false, noBlob: true }));
  const far = group();
  // Fontäne im See
  M(G.cone(4.5, 140, 16), glow("#ffffff", { hdr: 1.05 }), [x0 + 560, GY + 70, -160], undefined, far, { soft: true, noShadow: true });
  M(G.cone(14, 40, 16), trackMat(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.25, depthWrite: false })), [x0 + 560, GY + 120, -160], [Math.PI, 0, 0], far, { soft: true, noShadow: true });
  // Segelboote
  for (let k = 0; k < 9; k++) {
    const bx = x0 + 160 + r() * 700;
    const bz = (r() - 0.5) * 900;
    const s = 1.4 + r() * 1.2;
    B(far, 2.2 * s, 0.6 * s, 7 * s, white, bx, GY - 0.5, bz, r() * 3);
    C(far, 0.06 * s, 0.06 * s, 9 * s, mat("#3b3634"), bx, GY, bz, 6);
    const sail = new THREE.Shape();
    sail.moveTo(0, 0);
    sail.lineTo(0, 8.5 * s);
    sail.lineTo(3.4 * s, 0.3 * s);
    sail.closePath();
    M(new THREE.ShapeGeometry(sail), mat("#fbf8f2", { side: THREE.DoubleSide }), [bx, GY + 0.6 * s, bz], [0, r() * 6, 0], far, { noShadow: true });
  }
  // Hügel und Städtchen am anderen Ufer
  for (let k = 0; k < 14; k++) {
    const z = -1500 + k * 230 + (r() - 0.5) * 80;
    M(G.sph(1, 24, 12), hillM, [x0 + 1350 + r() * 300, GY - 30, z], undefined, far, { noShadow: true, scale: [260 + r() * 140, 90 + r() * 120, 200 + r() * 120] });
  }
  for (let k = 0; k < 40; k++) {
    const hx = x0 + 1180 + r() * 90;
    const hz = -260 + r() * 520;
    const hw = 8 + r() * 10;
    B(far, hw, 7 + r() * 9, 10 + r() * 8, white, hx, GY - 1, hz);
    M(G.cone(hw * 0.75, 6, 4), roofRed, [hx, GY + 14, hz], [0, Math.PI / 4, 0], far, { noShadow: true });
  }
  C(far, 4, 4, 38, white, x0 + 1200, GY - 1, 40, 8);
  M(G.cone(4.6, 18, 8), mat("#5b6b73"), [x0 + 1200, GY + 46, 40], undefined, far, { noShadow: true });
  bake(far);
  far.traverse((o) => {
    o.userData.noPick = true;
    (o as THREE.Mesh).raycast = () => undefined;
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });
  ctx.root.add(item(far, { vocab: "map", block: false, noBlob: true }));
}
