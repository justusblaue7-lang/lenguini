import type { RoomId } from "@/lib/situation-rooms/rooms";

/**
 * Schalter für den Start der Seite „Für Lernende“ – hier umstellen, sonst nichts:
 *
 * - "schlicht":  Lenguini sitzt still, die Überschrift wird getippt, gleich darunter folgen die Situation Rooms
 * - "rund":      Lenguini sitzt still, die Überschrift wird getippt, darunter die sechs Räume als Rund
 * - "collage":   Lenguini sitzt still, die Überschrift wird getippt, darunter die Collage der sechs Räume
 * - "skizzen":   Lenguini sitzt still, die Überschrift wird getippt, darunter seine sechs Skizzen
 * - "animation": Lenguini kommt herein, setzt sich, zeichnet und wirft die Skizzen
 */
export const START: "schlicht" | "rund" | "collage" | "skizzen" | "animation" = "schlicht";

/** Wunsch aus dem Rund bzw. der Collage: dieser Raum soll in den Situation Rooms gezeigt werden (CustomEvent, detail = RoomId) */
export const ROOM_EVENT = "lenguini:raum";
export const showRoom = (id: RoomId) => window.dispatchEvent(new CustomEvent<RoomId>(ROOM_EVENT, { detail: id }));

/**
 * Ansicht „Für Lehrkräfte“ (/bildungsinstitutionen) auf der Live-Seite zeigen? Solange false, fehlt sie im
 * Build (Seite 404, kein Eintrag in der Leiste und der Sitemap); im Dev-Server (npm run dev) ist sie immer
 * da – zum Aufnehmen der Videos. Auf true stellen, sobald die Videos drin sind. Schaltet zugleich den
 * Test-Server im Browser frei (/lehrkraft, /a/<code>; lib/schule/demo) und damit den Aufgabenpool des
 * Politik-Banketts für alle.
 */
export const LEHRKRAEFTE_LIVE = false;
export const lehrkraefteSichtbar = LEHRKRAEFTE_LIVE || process.env.NODE_ENV !== "production";
