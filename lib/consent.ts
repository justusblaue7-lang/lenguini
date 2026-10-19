import { useSyncExternalStore } from "react";

/**
 * Einwilligung für die Reichweitenmessung (Google Analytics).
 *
 * `"granted"` / `"denied"` sind getroffene Entscheidungen, `null` heißt: noch nicht entschieden
 * (dann fragt der Hinweis am Seitenrand), `undefined` gilt nur auf dem Server und beim ersten
 * Client-Render – so entsteht kein Hydration-Mismatch. Die Wahl liegt im Local Storage, mit
 * Arbeitsspeicher als Rückfall, falls der Speicher gesperrt ist (privater Modus).
 */
export type Consent = "granted" | "denied" | null;

const STORAGE_KEY = "lenguini-consent";
const CHANGE_EVENT = "lenguini-consent-change";
let memory: Consent = null;

function read(): Consent {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "granted" || stored === "denied") return stored;
    if (stored === null) return memory;
  } catch {
    // gesperrt: der Arbeitsspeicher trägt die Wahl bis zum Neuladen
  }
  return memory;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function setConsent(next: Consent) {
  memory = next;
  try {
    if (next === null) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // gesperrt: siehe oben
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useConsent(): Consent | undefined {
  return useSyncExternalStore<Consent | undefined>(subscribe, read, () => undefined);
}
