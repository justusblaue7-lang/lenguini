import { useSyncExternalStore } from "react";

/**
 * Wann "reduzierte Bewegung" wirklich gilt.
 *
 * Auf Touch-Geräten ist `prefers-reduced-motion` kein verlässliches Signal:
 * iOS setzt es im Stromsparmodus automatisch auf "reduce", Android im
 * Energiesparmodus ebenfalls – unabhängig von der Bedienungshilfen-Einstellung.
 * Die scrollgesteuerten Szenen liefen dann auf dem Handy als stehendes Bild, auf
 * dem Desktop aber voll animiert. Darum gilt die Einstellung nur auf Geräten mit
 * Maus bzw. Trackpad; auf Touch-Geräten läuft die scrollgesteuerte Bewegung immer
 * (sie bewegt sich nur, solange man selbst scrollt).
 *
 * Dieselbe Bedingung steckt in den CSS-Varianten `motion-safe` / `motion-reduce`
 * (app/globals.css) und im `@media`-Block der Hirn-Grafik in app/page.tsx.
 */
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

export function reducedMotionNow(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches && window.matchMedia(FINE_POINTER_QUERY).matches;
}

function subscribe(onChange: () => void) {
  const queries = [window.matchMedia(REDUCED_MOTION_QUERY), window.matchMedia(FINE_POINTER_QUERY)];
  queries.forEach((q) => q.addEventListener("change", onChange));
  return () => queries.forEach((q) => q.removeEventListener("change", onChange));
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, reducedMotionNow, () => false);
}
