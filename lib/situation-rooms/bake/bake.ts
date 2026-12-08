import * as THREE from "three";
import { setBank } from "../engine/kit";
import { setTextureCap, setTextureScale } from "../engine/textures";
import type { BackdropSpec } from "../engine/backdrop";
import type { LightId } from "../store";
import type { V3 } from "../engine/kit";

/**
 * Backen der Fernsicht (nur Werkzeug, nie im Raum geladen): Der Raum wird geladen, sein Inneres
 * ausgeblendet, an seine Stelle tritt die volle Außenszene (`scenes.ts`) – ohne Rücksicht auf
 * Dreiecke, Texturgrößen oder Schattenkarten. Dann werden vom Aufnahmepunkt aus Kacheln mit
 * vielen Proben gerendert; ein Skript setzt sie zum Panorama zusammen (`backdrop.ts` zeigt es).
 *
 * Dinge, die im Raum echt bleiben (Straßenbäume vor dem Fenster, `userData.nearLive`), werfen
 * beim Backen nur ihre Schatten (eigene Ebene, die nur die Schattenkamera sieht).
 */
export interface BakeScene {
  group: THREE.Object3D;
  setMood?(id: LightId): void;
  /** Schattenkarte über die Szene: Mitte, halbe Kantenlänge, Auflösung */
  shadow?: { center: V3; half: number; size?: number; bias?: number; normalBias?: number };
  fog?: { near: number; far: number };
  /** Sichtweite beim Backen (für sehr ferne Berge) */
  far?: number;
}

const SHADOW_ONLY = 5;

/** Vor dem Laden des Raums: Backdrop-Platzhalter statt Panorama, große Texturen. */
export function beginBake() {
  (globalThis as { __SR_BAKE?: boolean }).__SR_BAKE = true;
  setTextureScale(2);
  setTextureCap(8192);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function skyEnvironment(a: any) {
  const rt = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
  const cam = new THREE.CubeCamera(1, 1900, rt);
  cam.layers.enable(1);
  const root = a.room.root as THREE.Group;
  const vis = root.children.map((c) => c.visible);
  root.children.forEach((c) => (c.visible = !!c.userData.keepInBake));
  a.sun.visible = false;
  cam.position.set(0, 2, 0);
  cam.updateMatrixWorld(true);
  cam.update(a.pipe.renderer, a.scene);
  a.sun.visible = true;
  root.children.forEach((c, i) => (c.visible = vis[i]));
  const pm = new THREE.PMREMGenerator(a.pipe.renderer);
  return pm.fromCubemap(rt.texture).texture;
}

/** Matte Werkstoffe der Außenszene durch physikalische ersetzen: Fassaden spiegeln den Himmel */
function glaze(g: THREE.Object3D, env: THREE.Texture, mood: LightId) {
  const done = new Map<THREE.Material, THREE.Material>();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    const src = m.material as THREE.MeshLambertMaterial;
    if (!m.isMesh || Array.isArray(m.material) || !src.isMeshLambertMaterial) return;
    let n = done.get(src);
    if (!n) {
      const facade = !!src.emissiveMap;
      const water = `#${src.color.getHexString()}` === "#7d9fb0";
      const s = new THREE.MeshStandardMaterial({ color: src.color, map: src.map, emissive: src.emissive, emissiveMap: src.emissiveMap, emissiveIntensity: src.emissiveIntensity, side: src.side, vertexColors: src.vertexColors, flatShading: src.flatShading, envMap: env });
      s.polygonOffset = src.polygonOffset;
      s.polygonOffsetFactor = src.polygonOffsetFactor;
      s.polygonOffsetUnits = src.polygonOffsetUnits;
      s.roughness = water ? 0.12 : facade ? 0.22 : 0.85;
      s.metalness = water ? 0.5 : facade ? 0.42 : 0;
      s.envMapIntensity = mood === "nacht" ? 0.7 : 1;
      n = s;
      done.set(src, n);
    }
    m.material = n;
  });
}

export async function prepareBake(viewer: unknown, mood: LightId) {
  const a = viewer as any;
  const spec = (globalThis as { __SR_BACKDROP?: BackdropSpec }).__SR_BACKDROP;
  if (!spec) throw new Error("Raum ohne Fernsicht");
  const { BAKE_SCENES } = await import("./scenes");
  setBank(a.bank);
  const sc: BakeScene = BAKE_SCENES[spec.name]();
  const root = a.room.root as THREE.Group;
  sc.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      if (m.userData.noShadow) return;
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  root.add(sc.group);
  sc.group.userData.keepInBake = true;
  const hide = () => {
    for (const c of root.children) {
      if (c.userData.keepInBake) continue;
      if (c.userData.nearLive) {
        c.traverse((o) => o.layers.set(SHADOW_ONLY));
        continue;
      }
      c.visible = false;
    }
  };
  a.room.moodHooks.push((id: LightId) => sc.setMood?.(id));
  sc.setMood?.(mood);
  // Spiegelungen: nur der Himmel (Würfelbild der Kuppel), Glas und Wasser glänzen
  const sky = skyEnvironment(a);
  glaze(sc.group, sky, mood);
  a.bank.setEnv(null);
  a.envRT = null;
  a.envDirty = false;
  a.captureEnv = () => undefined;
  a.hemi.intensity *= 0.35;
  if (sc.far) {
    a.camera.far = sc.far;
    a.pipe.setFar(sc.far);
  }
  if (sc.fog && a.scene.fog) {
    a.scene.fog.near = sc.fog.near;
    a.scene.fog.far = sc.fog.far;
  }

  // Sonne: Schattenkarte über die ganze Szene
  const sun = a.sun as THREE.DirectionalLight;
  const aim = () => {
    const sh = sc.shadow;
    if (!sh) return;
    const dir = sun.position.clone().sub(sun.target.position).normalize();
    const c = new THREE.Vector3(...sh.center);
    sun.target.position.copy(c);
    sun.position.copy(c).addScaledVector(dir, 2500);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
    const cam = sun.shadow.camera;
    cam.left = -sh.half;
    cam.right = sh.half;
    cam.top = sh.half;
    cam.bottom = -sh.half;
    cam.near = 10;
    cam.far = 5000;
    cam.updateProjectionMatrix();
    cam.layers.enable(SHADOW_ONLY);
    const size = sh.size ?? 8192;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    sun.shadow.bias = sh.bias ?? -0.00002;
    sun.shadow.normalBias = sh.normalBias ?? 0.15;
    a.pipe.renderer.shadowMap.needsUpdate = true;
  };
  aim();

  const comp = a.pipe.comp.uniforms;
  comp.uGrain.value = 0;
  comp.uContrast.value = 0;
  comp.uVignette.value = 0;
  comp.uWarm.value = 0;
  a.syncCamera = () => undefined;

  // Entfernung je Bildpunkt (16 Bit, logarithmisch) – für die Wolken dazwischen
  const depthMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: "#include <common>\nvarying vec3 vV;\nvoid main() {\n#include <begin_vertex>\n#include <project_vertex>\nvV = mvPosition.xyz;\n}",
    fragmentShader: "varying vec3 vV;\nvoid main() { float d = clamp(log2(1.0 + length(vV)) / 13.0, 0.0, 0.9999) * 255.0; gl_FragColor = vec4(floor(d) / 255.0, fract(d), 0.0, 1.0); }",
  });
  const aimCam = (yaw: number, pitch: number, fov: number) => {
    const cam = a.camera as THREE.PerspectiveCamera;
    cam.position.set(...spec.center);
    cam.rotation.set(pitch, yaw, 0, "YXZ");
    cam.fov = fov;
    cam.aspect = 1;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    return cam;
  };

  return {
    spec,
    /** Entfernungskachel zum selben Blick */
    depth(yaw: number, pitch: number, fov: number) {
      hide();
      const cam = aimCam(yaw, pitch, fov);
      const ren = a.pipe.renderer as THREE.WebGLRenderer;
      // der eigene Turm unter dem Labor zählt nicht
      cam.near = 30;
      cam.updateProjectionMatrix();
      cam.layers.set(0);
      cam.layers.enable(2);
      a.scene.overrideMaterial = depthMat;
      ren.setClearColor(0xffffff, 1);
      const rt = new THREE.WebGLRenderTarget(2048, 2048, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      ren.setRenderTarget(rt);
      ren.render(a.scene, cam);
      const px = new Uint8Array(2048 * 2048 * 4);
      ren.readRenderTargetPixels(rt, 0, 0, 2048, 2048, px);
      ren.setRenderTarget(null);
      rt.dispose();
      a.scene.overrideMaterial = null;
      cam.near = 0.05;
      cam.updateProjectionMatrix();
      const c = document.createElement("canvas");
      c.width = c.height = 2048;
      const g = c.getContext("2d")!;
      const img = g.createImageData(2048, 2048);
      for (let y = 0; y < 2048; y++) img.data.set(px.subarray((2047 - y) * 8192, (2048 - y) * 8192), y * 8192);
      g.putImageData(img, 0, 0);
      return c.toDataURL("image/png");
    },
    /** Eine Kachel: Blick (yaw, pitch nach three.js, YXZ), senkrechtes Sichtfeld in Grad. */
    tile(yaw: number, pitch: number, fov: number, samples: number) {
      hide();
      aimCam(yaw, pitch, fov);
      a.pipe.renderer.shadowMap.needsUpdate = true;
      a.renderNow(1);
      for (let i = 1; i < samples; i++) a.renderNow(1, true, false, 4096);
      return (a.canvas as HTMLCanvasElement).toDataURL("image/png");
    },
  };
}
