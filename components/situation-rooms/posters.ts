import type { RoomId } from "@/lib/situation-rooms/rooms";

/** Fassung je Raum: neu aufgenommene Bilder bekommen einen neuen Namen (Browser-Cache). */
const VERSION: Partial<Record<RoomId, number>> = { studio: 8, bestseller: 8, frieden: 8, job: 9, zukunft: 7, business: 7 };

/** Vorschaubild eines Raums (4K, aus der Engine aufgenommen), je Seitensprache. */
export function posterSrc(id: RoomId, locale: string) {
  return `/situation-rooms/${id}${locale === "en" ? "-en" : ""}-${VERSION[id] ?? 6}.webp`;
}
