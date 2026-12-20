import type { RoomId } from "@/lib/situation-rooms/rooms";

/**
 * Schalter für den Start der Seite „Für Lernende“ – hier umstellen, sonst nichts:
 *
 * - "rund":      Lenguini sitzt still, die Überschrift wird getippt, darunter die sechs Räume als Rund
 * - "collage":   Lenguini sitzt still, die Überschrift wird getippt, darunter die Collage der sechs Räume
 * - "skizzen":   Lenguini sitzt still, die Überschrift wird getippt, darunter seine sechs Skizzen
 * - "animation": Lenguini kommt herein, setzt sich, zeichnet und wirft die Skizzen
 */
export const START: "rund" | "collage" | "skizzen" | "animation" = "rund";

/** Wunsch aus dem Rund bzw. der Collage: dieser Raum soll in den Situation Rooms gezeigt werden (CustomEvent, detail = RoomId) */
export const ROOM_EVENT = "lenguini:raum";
export const showRoom = (id: RoomId) => window.dispatchEvent(new CustomEvent<RoomId>(ROOM_EVENT, { detail: id }));
