/**
 * Sprachaufnahmen gibt es seit 2026-12-26 nicht mehr (Datenschutz). Was frühere Versionen im
 * Browser abgelegt haben (IndexedDB „lenguini-aufnahmen“), wird beim nächsten Besuch gelöscht.
 */

const DB = "lenguini-aufnahmen";

/** Alte Aufnahmen aus diesem Browser entfernen (still, ohne Fehler) */
export function alteAufnahmenLoeschen(): void {
  try {
    if (typeof indexedDB !== "undefined") indexedDB.deleteDatabase(DB);
  } catch {
    /* nichts zu tun */
  }
}

/** Schulserver: beim Abmelden alles Gespeicherte vom Gerät nehmen – auch alte Aufnahmen */
export async function aufnahmenLoeschenMit(praefix: string): Promise<void> {
  if (praefix !== undefined) alteAufnahmenLoeschen();
}
