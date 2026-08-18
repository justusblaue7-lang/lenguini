"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Speichert einen Wert (z. B. den Vokabel-Fortschritt eines Sets) in
 * localStorage. Liest erst nach dem Mount (useEffect), damit Server- und
 * Client-Render beim ersten Durchlauf identisch sind (kein Hydration-Fehler).
 */
export function useLocalProgress<T>(key: string, initialValue: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(initialValue);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) {
        setValue(JSON.parse(raw) as T);
      }
    } catch {
      // localStorage nicht verfügbar (z. B. privater Modus) – einfach ignorieren
    } finally {
      setHydrated(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback(
    (next: T) => {
      setValue(next);
      if (!hydrated) return;
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // ignorieren, z. B. wenn der Speicher voll oder gesperrt ist
      }
    },
    [key, hydrated],
  );

  return [value, update];
}
