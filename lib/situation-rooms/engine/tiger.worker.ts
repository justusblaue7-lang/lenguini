import { buffersOf, headData, poseData, type TigerPose } from "./tiger-geo";

/** Rechnet Lenguinis Netze abseits des Hauptfadens (Kopf einmal, Körper je Haltung und Sitzhöhe). */
self.onmessage = (e: MessageEvent<{ key: string; pose?: TigerPose; seat?: number }>) => {
  const { key, pose, seat } = e.data;
  try {
    const data = pose ? poseData(pose, seat) : headData();
    (self as unknown as Worker).postMessage({ key, data }, buffersOf(data));
  } catch (err) {
    (self as unknown as Worker).postMessage({ key, error: String(err) });
  }
};
