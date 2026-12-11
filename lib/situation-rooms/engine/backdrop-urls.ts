import { quality } from "./quality";
import type { RoomId } from "../rooms";

/**
 * Welche Räume eine gebackene Fernsicht haben (Dateiname unter /situation-rooms/bg/) – klein
 * gehalten, damit die Startseite schon vorab laden kann, ohne die 3D-Engine zu laden.
 */
export const BACKDROP_OF: Partial<Record<RoomId, string>> = {
  job: "berlin",
  frieden: "lake",
  zukunft: "zukunft",
  business: "fleet",
  studio: "florenz",
};

/** Bildbreiten je Gerätestufe */
const WIDTHS: Record<string, { high: number; mid: number; phone: number }> = {
  berlin: { high: 5120, mid: 4096, phone: 2048 },
  lake: { high: 5120, mid: 4096, phone: 2048 },
  fleet: { high: 4096, mid: 4096, phone: 2048 },
  sky: { high: 4096, mid: 4096, phone: 2048 },
  zukunft: { high: 8192, mid: 4096, phone: 4096 },
  florenz: { high: 3840, mid: 3840, phone: 2048 },
};

export function backdropFile(name: string, mood: "day" | "dusk" | "night") {
  return `/situation-rooms/bg/${name}-${mood}-${WIDTHS[name][quality().tier]}.webp`;
}

/** Tagesbild der Fernsicht vorab in den HTTP-Cache holen (Raumwahl auf der Startseite). */
export function prefetchBackdropFor(id: RoomId) {
  const name = BACKDROP_OF[id];
  if (!name || typeof window === "undefined") return;
  const url = backdropFile(name, "day");
  if (seen.has(url)) return;
  seen.add(url);
  void fetch(url, { priority: "low" } as RequestInit).catch(() => seen.delete(url));
}
const seen = new Set<string>();
