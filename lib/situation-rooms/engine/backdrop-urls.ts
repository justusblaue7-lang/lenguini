import { quality } from "./quality";
import { loadFilm, type SetId } from "../film";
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
};

/** Bildbreiten je Gerätestufe */
const WIDTHS: Record<string, { high: number; mid: number; phone: number }> = {
  berlin: { high: 5120, mid: 4096, phone: 2048 },
  lake: { high: 5120, mid: 4096, phone: 2048 },
  fleet: { high: 4096, mid: 4096, phone: 2048 },
  sky: { high: 4096, mid: 4096, phone: 2048 },
  zukunft: { high: 8192, mid: 4096, phone: 4096 },
};

export function backdropFile(name: string, mood: "day" | "dusk" | "night") {
  return `/situation-rooms/bg/${name}-${mood}-${WIDTHS[name][quality().tier]}.webp`;
}

/** Prospekt eines Filmsets (Raum E): bedrucktes Bild für den Bogen hinter der Kulisse */
export function filmBackingUrl(id: SetId) {
  return `/situation-rooms/film/${id}-${quality().tier === "phone" ? 2048 : 4096}.webp`;
}

/** Tagesbild der Fernsicht vorab in den HTTP-Cache holen (Raumwahl auf der Startseite). */
export function prefetchBackdropFor(id: RoomId) {
  if (typeof window === "undefined") return;
  const name = BACKDROP_OF[id];
  // Filmstudio: der Prospekt des zuletzt gewählten Sets
  const url = id === "studio" ? filmBackingUrl(loadFilm().set) : name ? backdropFile(name, "day") : null;
  if (!url) return;
  if (seen.has(url)) return;
  seen.add(url);
  void fetch(url, { priority: "low" } as RequestInit).catch(() => seen.delete(url));
}
const seen = new Set<string>();
