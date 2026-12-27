/**
 * Eine Sprache für die ganze Website: Jeder deutsche Text der Seiten (Startseite, Bildungsinstitutionen,
 * Kopf, Fuß, Sprachangebot) braucht Spanisch und Französisch in lib/site-i18n.ts – sonst erschiene dort Englisch.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { trSite } from "../../lib/site-i18n";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dateien = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = path.join(d, f);
    return statSync(p).isDirectory() ? dateien(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
const STR = String.raw`("(?:[^"\\]|\\.)*"|\x60[^\x60$]*\x60)`;
const text = (s: string) => (s.startsWith("`") ? s.slice(1, -1) : (JSON.parse(s) as string));

test("alle Texte der Website gibt es auf Spanisch und Französisch", () => {
  // Seiten der Website: alles, was useT() nutzt – ohne die Räume (die haben room-i18n.ts)
  const seite = [path.join(WURZEL, "app/page.tsx"), ...dateien(path.join(WURZEL, "components"))].filter((p) => {
    if (/components\/(schule|situation-rooms)\//.test(p) && !p.endsWith("SituationRooms.tsx")) return false;
    return /\buseT\(\)/.test(readFileSync(p, "utf8"));
  });
  let stellen = 0;
  const fehlt: string[] = [];
  const pruefe = (wo: string, de: string) => {
    stellen++;
    for (const lang of ["es", "fr"] as const) if (trSite(lang, de, "\u0000") === "\u0000") fehlt.push(`${wo}: ${lang} fehlt – ${de}`);
  };
  for (const p of seite) {
    const src = readFileSync(p, "utf8");
    // t("Deutsch", "English") – Texte mit Platzhaltern bringen ES/FR selbst mit
    for (const m of src.matchAll(new RegExp(String.raw`\bt\(\s*${STR},\s*${STR}\s*\)`, "g"))) pruefe(path.basename(p), text(m[1]));
    // Daten: titel: "…", titelEn: "…"
    for (const m of src.matchAll(new RegExp(String.raw`\b(\w+?)(?:De)?:\s*${STR},\s*\1En:\s*${STR}`, "g"))) if (text(m[2]) !== text(m[3])) pruefe(path.basename(p), text(m[2]));
  }
  // Einstufungstest: Aufgabenstellung, Schwerpunkt, Auswertung
  const daten = readFileSync(path.join(WURZEL, "lib/lernwelten-data.ts"), "utf8");
  for (const m of daten.matchAll(new RegExp(String.raw`\b(focus|prompt|headline|summary|gap):\s*${STR},\s*\1En:\s*${STR}`, "g"))) if (text(m[2]) !== text(m[3])) pruefe("lernwelten-data", text(m[2]));
  assert.ok(seite.length > 15, `nur ${seite.length} Dateien gefunden – passt die Suche noch?`);
  assert.ok(stellen > 400, `nur ${stellen} Texte gefunden – passt die Suche noch?`);
  assert.deepEqual(fehlt, []);
});
