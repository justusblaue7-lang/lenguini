/**
 * Eine Seite für alle Bildschirme: Die Seite ist für 1440 px Breite entworfen und wird auf jeder
 * anderen Breite stufenlos skaliert (globals.css: Schriftgröße des <html>, an der jedes rem hängt;
 * Handys und Tablets setzen 1440 px Breite, app/layout.tsx). Das Layout wird nie umgebaut.
 *
 * `fluid(px)` liefert das passende `sizes` für next/image: `px` ist die Breite des Bilds bei
 * 1440 px Fensterbreite. So lädt der Browser auf jedem Bildschirm die richtige Auflösung.
 */
export function fluid(px: number) {
  return `${(px / 14.4).toFixed(2)}vw`;
}
