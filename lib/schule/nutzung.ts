/**
 * Sitzt gerade jemand vor dieser Seite? Seiten fragen den Schulserver auch von selbst (neue Abgaben,
 * Rückmeldungen). Hat seit ein paar Minuten niemand getippt oder die Maus bewegt, sagen sie das dazu
 * (RUHE_KOPF): Der Server verlängert die Anmeldung dann nicht.
 */
import { RUHE_KOPF } from "./typen";

const RUHT_NACH = 5 * 60 * 1000;
let zuletzt = 0;

function merke() {
  zuletzt = Date.now();
}

export function ruht(): boolean {
  if (typeof window === "undefined") return false;
  if (!zuletzt) {
    merke();
    for (const art of ["pointerdown", "pointermove", "touchstart", "wheel", "keydown"]) window.addEventListener(art, merke, { capture: true, passive: true });
  }
  return Date.now() - zuletzt > RUHT_NACH;
}

export const ruheKopf = (): Record<string, string> => (ruht() ? { [RUHE_KOPF]: "1" } : {});
