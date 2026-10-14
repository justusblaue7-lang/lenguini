import { useSyncExternalStore } from "react";
import { FINE_POINTER_QUERY, REDUCED_MOTION_QUERY, STORAGE_KEY } from "./motion-init";

/**
 * Reduzierte Bewegung – ein Wert für die ganze Seite.
 *
 * Reihenfolge:
 *   1. Die Wahl der Besucher:in (Schalter "Bewegung reduzieren", in localStorage).
 *   2. Sonst die Systemeinstellung `prefers-reduced-motion` – aber nur auf Geräten
 *      mit Maus bzw. Trackpad. Auf Touch-Geräten ist sie kein verlässliches
 *      Signal: iOS setzt sie im Stromsparmodus automatisch auf "reduce", Android
 *      im Energiesparmodus ebenfalls. Die scrollgesteuerten Szenen liefen dann auf
 *      dem Handy als stehendes Bild, auf dem Desktop aber voll animiert.
 *
 * Das Ergebnis steht als `data-motion="reduce" | "full"` am <html>-Element. Die
 * CSS-Varianten `motion-safe` / `motion-reduce` (app/globals.css) und die
 * Reduce-Regeln in app/page.tsx hängen daran; MOTION_INIT_SCRIPT setzt es vor dem
 * ersten Paint, damit nichts aufblitzt.
 */
const CHANGE_EVENT = "lenguini-motion-change";

export type MotionChoice = "reduce" | "full";

function readChoice(): MotionChoice | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === "reduce" || v === "full" ? v : null;
  } catch {
    return null;
  }
}

export function reducedMotionNow(): boolean {
  if (typeof window === "undefined") return false;
  const choice = readChoice();
  if (choice) return choice === "reduce";
  return window.matchMedia(REDUCED_MOTION_QUERY).matches && window.matchMedia(FINE_POINTER_QUERY).matches;
}

function syncAttribute() {
  document.documentElement.dataset.motion = reducedMotionNow() ? "reduce" : "full";
}

export function setMotionChoice(choice: MotionChoice) {
  try {
    window.localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Speicher gesperrt (z. B. privater Modus): die Wahl gilt dann nur bis zum Neuladen.
    document.documentElement.dataset.motion = choice;
  }
  syncAttribute();
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  const queries = [window.matchMedia(REDUCED_MOTION_QUERY), window.matchMedia(FINE_POINTER_QUERY)];
  const handle = () => {
    syncAttribute();
    onChange();
  };
  queries.forEach((q) => q.addEventListener("change", handle));
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", handle);
  syncAttribute();
  return () => {
    queries.forEach((q) => q.removeEventListener("change", handle));
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", handle);
  };
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, reducedMotionNow, () => false);
}
