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
  inkFade?: [number, number, number];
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
  if (sc.inkFade) (a.pipe.comp.uniforms.uInkFade.value as THREE.Vector3).set(...sc.inkFade);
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
  comp.uPaper.value = 0;
  comp.uVignette.value = 0;
  comp.uWarm.value = 0;
  a.syncCamera = () => undefined;

  return {
    spec,
    /** Eine Kachel: Blick (yaw, pitch nach three.js, YXZ), senkrechtes Sichtfeld in Grad. */
    tile(yaw: number, pitch: number, fov: number, samples: number) {
      hide();
      const cam = a.camera as THREE.PerspectiveCamera;
      cam.position.set(...spec.center);
      cam.rotation.set(pitch, yaw, 0, "YXZ");
      cam.fov = fov;
      cam.aspect = 1;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      a.pipe.renderer.shadowMap.needsUpdate = true;
      a.renderNow(1);
      for (let i = 1; i < samples; i++) a.renderNow(1, true, false, 4096);
      return (a.canvas as HTMLCanvasElement).toDataURL("image/png");
    },
  };
}
