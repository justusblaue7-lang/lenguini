/**
 * Im Raum ist alles in der Zielsprache des Auftrags: Jeder deutsche Text in den Bauteilen des Raums
 * braucht Spanisch und Französisch (Englisch steht direkt daneben), sonst erschiene dort Englisch.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { trRoom } from "../../lib/situation-rooms/room-i18n";
import { MODELL } from "../../lib/schule/raum";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dateien = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = path.join(d, f);
    return statSync(p).isDirectory() ? dateien(p) : /\.tsx?$/.test(f) ? [p] : [];
  });

test("alle Texte im Raum gibt es auf Spanisch und Französisch, mit denselben Platzhaltern", () => {
  const raum = dateien(path.join(WURZEL, "components/situation-rooms")).filter((p) => !p.endsWith("SituationRooms.tsx")); // Startseite: nur Deutsch und Englisch
  const schule = ["AuftragKarte.tsx", "Fassungen.tsx"].map((f) => path.join(WURZEL, "components/schule", f));
  const warn = console.warn;
  console.warn = () => {};
  let stellen = 0;
  const fehlt: string[] = [];
  try {
    for (const p of [...raum, ...schule])
      for (const m of readFileSync(p, "utf8").matchAll(/\b(?:t|tv)\(\s*("(?:[^"\\]|\\.)*"),\s*("(?:[^"\\]|\\.)*")/g)) {
        stellen++;
        const de = JSON.parse(m[1]) as string;
        const en = JSON.parse(m[2]) as string;
        const platz = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((x) => x[0]).sort().join();
        if (platz(de) !== platz(en)) fehlt.push(`${path.basename(p)}: Platzhalter EN – ${de}`);
        for (const lang of ["es", "fr"] as const) {
          const s = trRoom(lang, de, "\u0000");
          if (s === "\u0000") fehlt.push(`${path.basename(p)}: ${lang} fehlt – ${de}`);
          else if (platz(de) !== platz(s)) fehlt.push(`${path.basename(p)}: Platzhalter ${lang} – ${de}`);
        }
      }
  } finally {
    console.warn = warn;
  }
  // Namen und Knöpfe der Modelle kommen aus einer Tabelle
  for (const m of Object.values(MODELL)) for (const de of [m.de, m.auf.de]) for (const lang of ["es", "fr"] as const) if (trRoom(lang, de, "\u0000") === "\u0000") fehlt.push(`MODELL: ${lang} fehlt – ${de}`);
  assert.ok(stellen > 700, `nur ${stellen} Texte gefunden – passt die Suche noch?`);
  assert.deepEqual(fehlt, []);
});
