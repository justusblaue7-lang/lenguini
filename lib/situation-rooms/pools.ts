/**
 * Die vollständigen Aufgabenpools der Räume – NUR AUF DEM SERVER. Auf der Website sieht man im
 * Raum nur die Beispielprojekte (rooms.ts); den ganzen Pool liefert /api/pool nach dem Kennwort
 * (Website) bzw. für angemeldete Lehrkräfte (Schulserver). Diese Datei darf nie aus einer
 * Client-Komponente importiert werden (eslint: no-restricted-imports), sonst landet sie im Bundle.
 *
 * Seit 2026-12-26 leer: Die Pools werden neu aufgebaut. Solange hier nichts steht, zeigt der Raum
 * nur die Beispielprojekte, und der Kennwort-Zugang ist ausgeblendet (RoomViewer: POOL_ZUGANG).
 */
import type { RoomId, RoomTask } from "./rooms";

if (typeof window !== "undefined") throw new Error("pools.ts gehört auf den Server");

export const POOLS: Partial<Record<RoomId, RoomTask[]>> = {};
