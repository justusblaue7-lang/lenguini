/**
 * Gemeinsames für die Tests des Schulservers: eigener, leerer Datenordner je Testdatei (jede
 * Datei läuft in einem eigenen Prozess).
 */
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// Schulserver-Schalter wie im Build (lib/schule/typen.ts liest ihn beim Laden – hilfe.ts deshalb zuerst importieren)
process.env.NEXT_PUBLIC_LENGUINI_SCHULE = "1";

export function datenOrdnerFuerTest() {
  const d = mkdtempSync(path.join(os.tmpdir(), "lenguini-schule-test-"));
  process.env.LENGUINI_DATEN = d;
  process.on("exit", () => rmSync(d, { recursive: true, force: true }));
  return d;
}

/** kleinste gültige PDF-Datei (genügt der Prüfung auf %PDF-) */
export const MINI_PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

/** 1×1-PNG */
export const MINI_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==", "base64");

export const boardMit = (n: number) => JSON.stringify({ v: 1, items: Array.from({ length: n }, (_, i) => ({ id: `n${i}`, kind: "note", x: i * 10, y: 0, text: `Notiz ${i}` })) });
