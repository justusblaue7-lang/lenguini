import * as THREE from "three";
import { GI_HEAD, ProbeGrid } from "../engine/gi";
import { WIN, WIN_K } from "../engine/window-light";
import { ROOM_ENV } from "../engine/surfaces";
import { LAYER_DOUBLE, LAYER_SOFT, LAYER_SOLID } from "../engine/kit";

/**
 * Raumlicht backen (nur Werkzeug): An jedem Rasterpunkt entsteht ein kleines Würfelbild des Raums;
 * daraus werden Kugelflächenfunktionen. Jeder weitere Durchgang sieht das Licht des vorigen –
 * so kommt ein Rückwurf nach dem anderen dazu.
 */
const SH_FRAG = /* glsl */ `
uniform samplerCube tCube;
const int N = CUBE;
void main() {
  int k = int(gl_FragCoord.x);
  vec3 acc = vec3(0.0);
  float tot = 0.0;
  float px = 2.0 / float(N);
  for (int f = 0; f < 6; f++) for (int iy = 0; iy < N; iy++) for (int ix = 0; ix < N; ix++) {
    float c = (float(ix) + 0.5) * px - 1.0, r = 1.0 - (float(iy) + 0.5) * px;
    vec3 v = f == 0 ? vec3(1.0, r, -c) : f == 1 ? vec3(-1.0, r, c) : f == 2 ? vec3(c, 1.0, -r) : f == 3 ? vec3(c, -1.0, r) : f == 4 ? vec3(c, r, 1.0) : vec3(-c, r, -1.0);
    float l2 = dot(v, v), w = 4.0 / (sqrt(l2) * l2);
    vec3 d = normalize(v);
    float b = k == 0 ? 0.282095 : k == 1 ? 0.488603 * d.y : k == 2 ? 0.488603 * d.z : k == 3 ? 0.488603 * d.x : k == 4 ? 1.092548 * d.x * d.y : k == 5 ? 1.092548 * d.y * d.z : k == 6 ? 0.315392 * (3.0 * d.z * d.z - 1.0) : k == 7 ? 1.092548 * d.x * d.z : 0.546274 * (d.x * d.x - d.y * d.y);
    tot += w;
    acc += min(textureLod(tCube, v, 0.0).rgb, vec3(30.0)) * w * b;
  }
  gl_FragColor = vec4(acc * 12.5663706 / tot, 1.0);
}`;

/** Würfelseiten nebeneinander aufaddieren: welche Richtung zeigt wie oft Himmel, und wie hell? */
const ATLAS_FRAG = /* glsl */ `
uniform samplerCube tCube;
const int N = CUBE;
void main() {
  int f = int(gl_FragCoord.x) / N;
  float px = 2.0 / float(N);
  float c = (mod(floor(gl_FragCoord.x), float(N)) + 0.5) * px - 1.0, r = 1.0 - (floor(gl_FragCoord.y) + 0.5) * px;
  vec3 v = f == 0 ? vec3(1.0, r, -c) : f == 1 ? vec3(-1.0, r, c) : f == 2 ? vec3(c, 1.0, -r) : f == 3 ? vec3(c, -1.0, r) : f == 4 ? vec3(c, r, 1.0) : vec3(-c, r, -1.0);
  vec3 l = min(textureLod(tCube, v, 0.0).rgb, vec3(30.0));
  gl_FragColor = vec4(l, l.r + l.g + l.b > 0.02 ? 1.0 : 0.0);
}`;

export interface GiOpts {
  spacing?: number;
  size?: number;
  bounces?: number;
  /** Helligkeit von Himmel und Aussicht gegenüber dem Bild im Fenster */
  sky?: number;
  /** Ziel: mittlere Helligkeit (belichtet) im Startblick; 0 = nicht anpassen */
  target?: number;
  inside?: (x: number, y: number, z: number) => boolean;
  /** Helligkeitsumfang stauchen (0 = echt, 0.5 = Wurzel) – wie das Auge, das sich anpasst */
  squeeze?: number;
  /** Farbstich des Mittels herausnehmen (0…1) */
  balance?: number;
  /** kein Fensterlicht im Stand (winzige Fenster: zu wenige Richtungen, das Licht würde fleckig) */
  noWin?: boolean;
  /** schon gebackenes Rohlicht (Base64, Float16): nur neu abstimmen */
  raw?: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function bakeGi(viewer: unknown, o: GiOpts = {}) {
  const a = viewer as any;
  const ren = a.pipe.renderer as THREE.WebGLRenderer;
  const scene = a.scene as THREE.Scene;
  const root = a.room.root as THREE.Group;
  const { w, d, h } = a.room.def.size as { w: number; d: number; h: number };
  const N = o.size ?? 20;
  const sp = o.spacing ?? 0.65;
  const E = 0.25;
  const box = new THREE.Box3(new THREE.Vector3(-w / 2 - E, -E, -d / 2 - E), new THREE.Vector3(w / 2 + E, h + E, d / 2 + E));
  const size = box.getSize(new THREE.Vector3());
  const n = (L: number) => Math.max(2, Math.floor(L / sp));
  const [nx, ny, nz] = [n(size.x), n(size.y), n(size.z)];
  const total = nx * ny * nz;

  // Kleinkram, Kontaktschatten, Cursor und Lenguini weglassen; Himmel und Aussicht heller
  const restore: (() => void)[] = [];
  const sky = o.sky ?? 3;
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshBasicMaterial & THREE.ShaderMaterial;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    if (m.userData.blob || (m.geometry.boundingSphere!.radius < 0.09 && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !mat.isMeshBasicMaterial)) {
      const v = m.visible;
      m.visible = false;
      restore.push(() => (m.visible = v));
    }
    if (mat.userData?.sky && !mat.userData.skyOn) {
      mat.userData.skyOn = true;
      if (mat.uniforms?.uGain) {
        mat.uniforms.uGain.value = sky;
        restore.push(() => (mat.uniforms.uGain.value = 1));
      } else {
        const c = mat.color.clone();
        mat.color.multiplyScalar(sky);
        restore.push(() => mat.color.copy(c));
      }
      restore.push(() => (mat.userData.skyOn = false));
    }
  });
  const tiger = a.room.tiger?.root as THREE.Object3D | undefined;
  if (tiger) {
    tiger.visible = false;
    restore.push(() => (tiger.visible = true));
  }
  a.cursor.visible = false;
  // Der Raum darf zwischendurch nicht weiterzeichnen (sonst mischt sich sein Standbildlicht hinein)
  const wasSuspended = a.suspended;
  a.suspended = true;
  restore.push(() => (a.suspended = wasSuspended));
  ROOM_ENV.uBaking.value = 1;
  restore.push(() => (ROOM_ENV.uBaking.value = 0));

  const grid = a.grid as ProbeGrid;
  grid.setEmpty();
  grid.boundingBox.copy(box);

  const cubeRT = new THREE.WebGLCubeRenderTarget(N, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cube = new THREE.CubeCamera(0.02, a.camera.far, cubeRT);
  cube.layers.set(LAYER_SOLID);
  cube.layers.enable(LAYER_SOFT);
  cube.layers.enable(LAYER_DOUBLE);
  const batch = new THREE.WebGLRenderTarget(9, total, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({ defines: { CUBE: N }, uniforms: { tCube: { value: cubeRT.texture } }, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: SH_FRAG, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const qs = new THREE.Scene();
  qs.add(quad);
  const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  scene.updateMatrixWorld(true);
  const auto = scene.matrixWorldAutoUpdate;
  scene.matrixWorldAutoUpdate = false;
  ren.shadowMap.needsUpdate = true;
  ren.setClearColor(0x000000, 1);
  const pos = (i: number) => {
    const ix = i % nx;
    const iy = Math.floor(i / nx) % ny;
    const iz = Math.floor(i / (nx * ny));
    return [box.min.x + ((ix + 0.5) * size.x) / nx, box.min.y + ((iy + 0.5) * size.y) / ny, box.min.z + ((iz + 0.5) * size.z) / nz] as [number, number, number];
  };
  const ok = new Uint8Array(total);
  for (let i = 0; i < total; i++) ok[i] = !o.inside || o.inside(...pos(i)) ? 1 : 0;
  const sh = new Float32Array(total * 27);
  const sk = new Float32Array(total * 27);
  const dirs = new Float32Array(WIN_K * 6);
  const buf = new Float32Array(total * 9 * 4);
  const bounces = o.bounces ?? 3;
  const t0 = performance.now();
  WIN.uWinOn.value = 0;
  if (o.raw) {
    const bytes = Uint8Array.from(atob(o.raw), (c) => c.charCodeAt(0));
    const half = new Uint16Array(bytes.buffer, WIN_K * 24);
    dirs.set(new Float32Array(bytes.buffer, 0, WIN_K * 6));
    for (let i = 0; i < sh.length; i++) {
      sh[i] = THREE.DataUtils.fromHalfFloat(half[i]);
      sk[i] = THREE.DataUtils.fromHalfFloat(half[i + sh.length]);
    }
  }
  const atlas = new THREE.WebGLRenderTarget(N * 6, N, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const atlasMat = new THREE.ShaderMaterial({ defines: { CUBE: N }, uniforms: { tCube: { value: cubeRT.texture } }, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: ATLAS_FRAG, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
  /** alle Sonden einmal durchgehen; `add`: zusätzlich die Himmelsrichtungen sammeln */
  const sweep = async (into: Float32Array, add = false) => {
    WIN.uWinOn.value = 0;
    ren.setClearColor(0x000000, 1);
    if (add) {
      ren.setRenderTarget(atlas);
      ren.setClearColor(0x000000, 0);
      ren.clear();
      ren.setClearColor(0x000000, 1);
    }
    for (let i = 0; i < total; i++) {
      if (!ok[i]) continue;
      cube.position.set(...pos(i));
      cube.updateMatrixWorld(true);
      ren.autoClear = true;
      cube.update(ren, scene);
      ren.autoClear = false;
      quad.material = mat;
      batch.viewport.set(0, i, 9, 1);
      ren.setRenderTarget(batch);
      ren.render(qs, qc);
      if (add) {
        quad.material = atlasMat;
        ren.setRenderTarget(atlas);
        ren.render(qs, qc);
      }
      if (i % 256 === 255) await new Promise((r) => setTimeout(r, 0));
    }
    ren.autoClear = true;
    ren.readRenderTargetPixels(batch, 0, 0, 9, total, buf);
    for (let i = 0; i < total; i++) for (let k = 0; k < 9; k++) for (let c = 0; c < 3; c++) into[i * 27 + k * 3 + c] = buf[(i * 9 + k) * 4 + c];
    spread(into, ok, nx, ny, nz);
  };
  if (!o.raw) {
    // nur der Himmel: alle Lichter aus, Leuchtflächen schwarz
    const undo: (() => void)[] = [];
    const lights: THREE.Light[] = [];
    scene.traverse((l) => {
      if ((l as THREE.Light).isLight && l !== (grid as unknown)) lights.push(l as THREE.Light);
    });
    for (const l of lights) {
      const v = l.intensity;
      l.intensity = 0;
      undo.push(() => (l.intensity = v));
    }
    const seen = new Set<THREE.Material>();
    root.traverse((obj) => {
      const m = (obj as THREE.Mesh).material as (THREE.MeshBasicMaterial & THREE.MeshStandardMaterial) | undefined;
      if (!m || Array.isArray(m) || seen.has(m) || m.userData?.sky) return;
      seen.add(m);
      if (m.isMeshBasicMaterial) {
        const c = m.color.clone();
        m.color.setRGB(0, 0, 0);
        undo.push(() => m.color.copy(c));
      } else if (m.emissive) {
        const v = m.emissiveIntensity;
        m.emissiveIntensity = 0;
        undo.push(() => (m.emissiveIntensity = v));
      }
    });
    await sweep(sk, true);
    undo.forEach((f) => f());
    const at = new Float32Array(N * 6 * N * 4);
    ren.readRenderTargetPixels(atlas, 0, 0, N * 6, N, at);
    pickDirections(at, N, ok.reduce((a, v) => a + v, 0), dirs);
    for (let pass = 0; pass <= bounces; pass++) {
      await sweep(sh);
      grid.set(nx, ny, nz, box, toHalf(sh));
    }
  } else grid.set(nx, ny, nz, box, toHalf(sh));
  ren.setRenderTarget(null);

  const raw = new Uint8Array(WIN_K * 24 + total * 108);
  new Float32Array(raw.buffer, 0, WIN_K * 6).set(dirs);
  new Uint16Array(raw.buffer, WIN_K * 24, total * 27).set(toHalf(sh));
  new Uint16Array(raw.buffer, WIN_K * 24 + total * 54, total * 27).set(toHalf(sk));
  const kf = new Float32Array(total).fill(1);
  let wb = [1, 1, 1];
  // Abstimmung: Umfang stauchen, Farbstich mildern
  {
    const L = (i: number) => Math.max(1e-5, sh[i * 27] * 0.2126 + sh[i * 27 + 1] * 0.7152 + sh[i * 27 + 2] * 0.0722);
    const ls: number[] = [];
    const avg = [0, 0, 0];
    for (let i = 0; i < total; i++)
      if (ok[i]) {
        ls.push(L(i));
        for (let c = 0; c < 3; c++) avg[c] += sh[i * 27 + c];
      }
    ls.sort((x, y) => x - y);
    const med = ls[Math.floor(ls.length / 2)] || 1;
    const m = (avg[0] * 0.2126 + avg[1] * 0.7152 + avg[2] * 0.0722) || 1;
    wb = avg.map((v) => Math.pow(m / Math.max(1e-6, v), o.balance ?? 0));
    const sq = o.squeeze ?? 0;
    for (let i = 0; i < total; i++) {
      const k = Math.pow(med / L(i), sq);
      kf[i] = k;
      for (let j = 0; j < 27; j++) sh[i * 27 + j] *= k * wb[j % 3];
    }
    grid.set(nx, ny, nz, box, toHalf(sh));
  }

  // Helligkeit im Startblick einstellen
  let gain = 1;
  const measure = () => {
    const rt = new THREE.WebGLRenderTarget(192, 108, { type: THREE.FloatType });
    const cam = (a.camera as THREE.PerspectiveCamera).clone();
    const s = a.room.def.spawn;
    cam.position.set(s.x, 1.62, s.z);
    cam.rotation.set(s.pitch, s.yaw, 0, "YXZ");
    cam.aspect = 192 / 108;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    cam.layers.set(LAYER_SOLID);
    cam.layers.enable(LAYER_DOUBLE);
    ren.setClearColor(0x000000, 0);
    ren.setRenderTarget(rt);
    ren.render(scene, cam);
    const px = new Float32Array(192 * 108 * 4);
    ren.readRenderTargetPixels(rt, 0, 0, 192, 108, px);
    ren.setRenderTarget(null);
    rt.dispose();
    const l: number[] = [];
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 0.01) l.push(px[i] * 0.2126 + px[i + 1] * 0.7152 + px[i + 2] * 0.0722);
    l.sort((x, y) => x - y);
    return l[Math.floor(l.length * 0.5)] * a.pipe.comp.uniforms.uExposure.value;
  };
  const before = measure();
  if (o.target)
    for (let k = 0; k < 4; k++) {
      const m = measure();
      const f = Math.min(6, Math.max(0.2, o.target / Math.max(1e-4, m)));
      gain *= f;
      for (let i = 0; i < sh.length; i++) sh[i] *= f;
      grid.set(nx, ny, nz, box, toHalf(sh));
    }
  const after = measure();

  scene.matrixWorldAutoUpdate = auto;
  restore.forEach((f) => f());
  cubeRT.dispose();
  batch.dispose();
  mat.dispose();
  // Licht ohne direkten Himmel: Differenz, mindestens ein Rest
  const ind = new Float32Array(total * 27);
  for (let i = 0; i < total; i++) {
    let keep = 1;
    for (let c = 0; c < 3; c++) {
      const a0 = sh[i * 27 + c];
      const b0 = sk[i * 27 + c] * kf[i] * wb[c] * gain;
      if (b0 > 1e-6) keep = Math.min(keep, Math.max(0, (a0 * 0.97) / b0));
    }
    for (let j = 0; j < 27; j++) ind[i * 27 + j] = sh[i * 27 + j] - sk[i * 27 + j] * kf[i] * wb[j % 3] * gain * keep;
  }
  const win = dirs.slice();
  for (let k = 0; k < WIN_K; k++) for (let c = 0; c < 3; c++) win[k * 6 + 3 + c] *= o.noWin ? 0 : wb[c] * gain;
  const at0 = (GI_HEAD + WIN_K * 6) * 4;
  const out = new Uint8Array(at0 + total * 110);
  new Float32Array(out.buffer, 0, GI_HEAD).set([nx, ny, nz, ...box.min.toArray(), ...box.max.toArray(), gain, WIN_K, 0]);
  new Float32Array(out.buffer, GI_HEAD * 4, WIN_K * 6).set(win);
  new Uint16Array(out.buffer, at0, total * 27).set(toHalf(sh));
  new Uint16Array(out.buffer, at0 + total * 54, total * 27).set(toHalf(ind));
  new Uint16Array(out.buffer, at0 + total * 108, total).set(toHalf(kf));
  atlas.dispose();
  atlasMat.dispose();
  const b64 = (u: Uint8Array) => {
    let bin = "";
    for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode(...u.subarray(i, i + 8192));
    return btoa(bin);
  };
  a.captureEnv();
  a.dirty = true;
  return { data: b64(out), raw: b64(raw), info: { grid: [nx, ny, nz], total, s: ((performance.now() - t0) / 1000).toFixed(1), before: before.toFixed(3), after: after.toFixed(3), gain: gain.toFixed(2) } };
}

function toHalf(f: Float32Array) {
  const o = new Uint16Array(f.length);
  for (let i = 0; i < f.length; i++) o[i] = THREE.DataUtils.toHalfFloat(Math.min(60000, Math.max(-60000, f[i] || 0)));
  return o;
}

/**
 * 64 Himmelsrichtungen ziehen: wahrscheinlicher, je heller und je weiter sie in den Raum reicht. Das
 * Gewicht gleicht die Auswahl aus, so stimmt die Lichtmenge.
 */
function pickDirections(at: Float32Array, N: number, probes: number, out: Float32Array) {
  const cells: { d: [number, number, number]; l: [number, number, number]; om: number; p: number }[] = [];
  const px = 2 / N;
  let solid = 0;
  const face = (f: number, c: number, r: number): [number, number, number] => (f === 0 ? [1, r, -c] : f === 1 ? [-1, r, c] : f === 2 ? [c, 1, -r] : f === 3 ? [c, -1, r] : f === 4 ? [c, r, 1] : [-c, r, -1]);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let f = 0; f < 6; f++)
    for (let m = 0; m < 32 * 32; m++) {
      // Morton-Reihenfolge hält Nachbarn zusammen (gleichmäßige Streuung beim Ziehen)
      let ix = 0;
      let iy = 0;
      for (let b = 0; b < 5; b++) {
        ix |= ((m >> (2 * b)) & 1) << b;
        iy |= ((m >> (2 * b + 1)) & 1) << b;
      }
      if (ix >= N || iy >= N) continue;
      const v0 = face(f, (ix + 0.5) * px - 1, 1 - (iy + 0.5) * px);
      const l2 = v0[0] ** 2 + v0[1] ** 2 + v0[2] ** 2;
      const om = 1 / (l2 * Math.sqrt(l2));
      solid += om;
      const i = (iy * N * 6 + f * N + ix) * 4;
      const n = at[i + 3];
      if (n < 0.5) continue;
      const l: [number, number, number] = [at[i] / n, at[i + 1] / n, at[i + 2] / n];
      const lum = l[0] * 0.2126 + l[1] * 0.7152 + l[2] * 0.0722;
      const v = face(f, (ix + rnd()) * px - 1, 1 - (iy + rnd()) * px);
      const len = Math.hypot(...v);
      cells.push({ d: [v[0] / len, v[1] / len, v[2] / len], l, om, p: lum * om * Math.pow(n / probes, 0.6) });
    }
  out.fill(0);
  const sum = cells.reduce((a, c) => a + c.p, 0);
  if (!(sum > 0)) return;
  let acc = 0;
  let k = 0;
  for (const c of cells) {
    acc += c.p;
    while (k < WIN_K && acc >= ((k + 0.5) / WIN_K) * sum) {
      const w = ((c.om / solid) * 4 * Math.PI * sum) / (WIN_K * c.p);
      out.set([...c.d, c.l[0] * w, c.l[1] * w, c.l[2] * w], k * 6);
      k++;
    }
  }
}

/** Punkte außerhalb des Raums (über dem Dach) übernehmen das Licht ihrer Nachbarn im Raum */
function spread(sh: Float32Array, ok0: Uint8Array, nx: number, ny: number, nz: number) {
  const ok = ok0.slice();
  for (let round = 0; round < 24; round++) {
    const next = ok.slice();
    let open = 0;
    for (let z = 0; z < nz; z++)
      for (let y = 0; y < ny; y++)
        for (let x = 0; x < nx; x++) {
          const i = x + y * nx + z * nx * ny;
          if (ok[i]) continue;
          let cnt = 0;
          const acc = new Float32Array(27);
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            const [X, Y, Z] = [x + dx, y + dy, z + dz];
            if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
            const j = X + Y * nx + Z * nx * ny;
            if (!ok[j]) continue;
            cnt++;
            for (let k = 0; k < 27; k++) acc[k] += sh[j * 27 + k];
          }
          if (!cnt) {
            open++;
            continue;
          }
          for (let k = 0; k < 27; k++) sh[i * 27 + k] = acc[k] / cnt;
          next[i] = 1;
        }
    ok.set(next);
    if (!open) break;
  }
}
