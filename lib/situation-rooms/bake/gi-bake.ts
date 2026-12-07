import * as THREE from "three";
import { GI_HEAD, ProbeGrid } from "../engine/gi";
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
  const buf = new Float32Array(total * 9 * 4);
  const bounces = o.bounces ?? 3;
  const t0 = performance.now();
  if (o.raw) {
    const bytes = Uint8Array.from(atob(o.raw), (c) => c.charCodeAt(0));
    const half = new Uint16Array(bytes.buffer);
    for (let i = 0; i < sh.length; i++) sh[i] = THREE.DataUtils.fromHalfFloat(half[i]);
  }
  for (let pass = o.raw ? bounces + 1 : 0; pass <= bounces; pass++) {
    for (let i = 0; i < total; i++) {
      if (!ok[i]) continue;
      cube.position.set(...pos(i));
      cube.updateMatrixWorld(true);
      ren.autoClear = true;
      cube.update(ren, scene);
      ren.autoClear = false;
      batch.viewport.set(0, i, 9, 1);
      ren.setRenderTarget(batch);
      ren.render(qs, qc);
      if (i % 256 === 255) await new Promise((r) => setTimeout(r, 0));
    }
    ren.autoClear = true;
    ren.readRenderTargetPixels(batch, 0, 0, 9, total, buf);
    for (let i = 0; i < total; i++) for (let k = 0; k < 9; k++) for (let c = 0; c < 3; c++) sh[i * 27 + k * 3 + c] = buf[(i * 9 + k) * 4 + c];
    spread(sh, ok, nx, ny, nz);
    grid.set(nx, ny, nz, box, toHalf(sh));
  }
  ren.setRenderTarget(null);

  const raw = toHalf(sh);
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
    const wb = avg.map((v) => Math.pow(m / Math.max(1e-6, v), o.balance ?? 0));
    const sq = o.squeeze ?? 0;
    for (let i = 0; i < total; i++) {
      const k = Math.pow(med / L(i), sq);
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
  const out = new Uint8Array(GI_HEAD * 4 + total * 54);
  new Float32Array(out.buffer, 0, GI_HEAD).set([nx, ny, nz, ...box.min.toArray(), ...box.max.toArray(), gain, 0, 0]);
  new Uint16Array(out.buffer, GI_HEAD * 4).set(toHalf(sh));
  const b64 = (u: Uint8Array) => {
    let bin = "";
    for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode(...u.subarray(i, i + 8192));
    return btoa(bin);
  };
  a.captureEnv();
  a.dirty = true;
  return { data: b64(out), raw: b64(new Uint8Array(raw.buffer)), info: { grid: [nx, ny, nz], total, s: ((performance.now() - t0) / 1000).toFixed(1), before: before.toFixed(3), after: after.toFixed(3), gain: gain.toFixed(2) } };
}

function toHalf(f: Float32Array) {
  const o = new Uint16Array(f.length);
  for (let i = 0; i < f.length; i++) o[i] = THREE.DataUtils.toHalfFloat(Math.min(60000, Math.max(-60000, f[i] || 0)));
  return o;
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
