/**
 * Lesbar auf jedem Gerät: Ab 1200 px ist die Seite die für 1440 px entworfene Komposition, stufenlos
 * skaliert (globals.css: Schriftgröße des <html>, an der jedes rem hängt). Darunter – Handys und
 * Tablets hoch – gelten die mobilen Layouts in echter Gerätebreite.
 *
 * `fluid(px)` liefert das passende `sizes` für next/image: `px` ist die Breite des Bilds bei
 * 1440 px Fensterbreite; unter 1200 px kann ein Bild bis zur vollen Breite gehen.
 */
export function fluid(px: number) {
  return `(max-width: 1199px) min(100vw, ${Math.round(px * 1.6)}px), ${(px / 14.4).toFixed(2)}vw`;
}
