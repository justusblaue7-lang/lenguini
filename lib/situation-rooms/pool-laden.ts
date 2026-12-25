"use client";

import { useEffect, useState } from "react";
import type { RoomId, RoomTask } from "./rooms";

/**
 * Den vollständigen Aufgabenpool eines Raums vom Server holen (/api/pool) – für angemeldete
 * Lehrkräfte (Schulserver) bzw. nach dem Kennwort (Website). Ohne Zugang: null, dann bleibt es
 * bei den Beispielprojekten aus rooms.ts.
 */
export function usePool(raum: RoomId): RoomTask[] | null {
  const [s, setS] = useState<{ raum: RoomId; tasks: RoomTask[] } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/pool?raum=${raum}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ tasks?: RoomTask[] }>) : null))
      .then((j) => {
        if (alive && j?.tasks) setS({ raum, tasks: j.tasks });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [raum]);
  return s?.raum === raum && s.tasks.length ? s.tasks : null;
}
