/**
 * Qualitätsstufe je Gerät – einmal bestimmt. Bewegung bleibt überall gleich schnell (die Auflösung
 * passt sich ohnehin der Bildzeit an); die Stufe bestimmt nur, wie fein das stehende Bild wird.
 *   phone  Touch-Geräte: wenige Mittelungsbilder, Standardschatten und -texturen
 *   mid    Laptop/Desktop mit schwächerer Grafik
 *   high   schnelle Rechner (viele Kerne, eigene oder Apple-Grafik): alles hochgedreht
 */
export type Tier = "phone" | "mid" | "high";

export interface Quality {
  tier: Tier;
  /** Mittelungsbilder im Stand (Supersampling, weiche Kontaktschatten) */
  accum: number;
  /** Kantenlänge der Sonnen-Schattenkarte */
  shadow: number;
  /** Auflösungsfaktor der gezeichneten Texturen (Schrift, Karten, Bilder) */
  tex: number;
  /** Faktor auf die Gitterweite von Lenguinis Netz (kleiner = feiner) */
  mesh: number;
}

let cached: Quality | null = null;

function gpuName(): string {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    if (!gl) return "";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return name;
  } catch {
    return "";
  }
}

export function quality(): Quality {
  if (cached) return cached;
  let tier: Tier = "mid";
  if (typeof window !== "undefined") {
    const coarse = window.matchMedia?.("(pointer: coarse)").matches && !window.matchMedia?.("(any-pointer: fine)").matches;
    if (coarse) tier = "phone";
    else {
      const cores = navigator.hardwareConcurrency || 4;
      const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
      const gpu = gpuName().toLowerCase();
      const weakGpu = /intel(?!.*arc)|swiftshader|llvmpipe|software|mali|adreno|powervr/.test(gpu);
      if (cores >= 8 && mem >= 8 && !weakGpu) tier = "high";
    }
  }
  cached =
    tier === "phone"
      ? { tier, accum: 10, shadow: 2048, tex: 1, mesh: 1 }
      : tier === "mid"
        ? { tier, accum: 32, shadow: 2048, tex: 1.5, mesh: 0.85 }
        : { tier, accum: 64, shadow: 4096, tex: 2, mesh: 0.72 };
  return cached;
}
