import type { RoomId } from "@/lib/situation-rooms/rooms";

/** Fassung je Raum: neu aufgenommene Bilder bekommen einen neuen Namen (Browser-Cache). */
const VERSION: Partial<Record<RoomId, number>> = { studio: 10, bestseller: 9, frieden: 10, job: 10, zukunft: 10, business: 10 };

/** Vorschaubild eines Raums (4K, aus der Engine aufgenommen), je Seitensprache. */
export function posterSrc(id: RoomId, locale: string) {
  return `/situation-rooms/${id}${locale === "en" ? "-en" : ""}-${VERSION[id] ?? 6}.webp`;
}
