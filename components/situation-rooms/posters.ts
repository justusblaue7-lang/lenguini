import type { RoomId } from "@/lib/situation-rooms/rooms";

/** Fassung je Raum: neu aufgenommene Bilder bekommen einen neuen Namen (Browser-Cache). */
const VERSION: Partial<Record<RoomId, number>> = { studio: 7, bestseller: 7, frieden: 7, job: 7 };

/** Vorschaubild eines Raums (4K, aus der Engine aufgenommen), je Seitensprache. */
export function posterSrc(id: RoomId, locale: string) {
  return `/situation-rooms/${id}${locale === "en" ? "-en" : ""}-${VERSION[id] ?? 6}.webp`;
}
