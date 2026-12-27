import { SCHULE } from "../typen";
import { lehrkraefteSichtbar } from "@/lib/startseite";
import type { RoomId } from "@/lib/situation-rooms/rooms";

/**
 * Test-Server im Browser (Seite „Für Lehrkräfte“ auf lenguini.com): Die Seiten des Schulservers laufen
 * auf der Website, ihre Schnittstellen (/api/schule/…) beantwortet lib/schule/demo/server.ts im Browser.
 * Alles liegt im Speicher dieses Browsers (IndexedDB) – keine Konten, keine Daten auf Servern von
 * Lenguini. Sichtbar, sobald die Ansicht „Für Lehrkräfte“ sichtbar ist (lib/startseite.ts).
 */
export const DEMO = !SCHULE && lehrkraefteSichtbar;

/** In der Demo freigeschaltet: das Politik-Bankett. Die anderen Räume sind gesperrt. */
export const DEMO_RAUM: RoomId = "frieden";
export const raumGesperrt = (r: RoomId) => DEMO && r !== DEMO_RAUM;

/** Adresse einer Schnittstelle des Schulservers, die im Test-Server der Browser beantwortet? */
export const demoAdresse = (url: string) => DEMO && url.startsWith("/api/schule/");
