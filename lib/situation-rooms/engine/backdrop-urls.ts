import { quality } from "./quality";
import type { RoomId } from "../rooms";

/**
 * Welche Räume eine gebackene Fernsicht haben (Dateiname unter /situation-rooms/bg/) – klein
 * gehalten, damit die Startseite schon vorab laden kann, ohne die 3D-Engine zu laden.
 */
export const BACKDROP_OF: Partial<Record<RoomId, string>> = {
  job: "boulevard",
  frieden: "see",
  zukunft: "zukunft",
  business: "hof",
};

export function backdropFile(name: string, mood: "day" | "dusk" | "night", widths = { high: 8192, mid: 4096, phone: 4096 }) {
  return `/situation-rooms/bg/${name}-${mood}-${widths[quality().tier]}.webp`;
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
