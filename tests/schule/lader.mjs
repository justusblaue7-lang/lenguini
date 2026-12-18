/**
 * Lädt die TypeScript-Module des Schulservers in node:test (Node ≥ 22.18 entfernt die Typen
 * selbst): Importe ohne Endung (./daten → ./daten.ts) und der Alias @/ (Projektwurzel).
 */
import { register } from "node:module";

register("./lader-haken.mjs", import.meta.url);
