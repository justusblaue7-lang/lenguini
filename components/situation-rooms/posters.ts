import type { RoomId } from "@/lib/situation-rooms/rooms";

/** Vorschaubild eines Raums (4K, aus der Engine aufgenommen), je Seitensprache. */
export function posterSrc(id: RoomId, locale: string) {
  return `/situation-rooms/${id}${locale === "en" ? "-en" : ""}-3.webp`;
}
