/**
 * Start des Schulservers (aus instrumentation.ts): Einrichtungscode ins Protokoll, danach stündlich
 * Löschfristen prüfen und abgelaufene Sitzungen aufräumen.
 */
import { promises as fs } from "node:fs";
import { datenOrdner } from "./daten";
import { aufraeumen, zeigeEinrichtungsCode } from "./konten";
import { fristenPruefen } from "./abgaben";

const G = globalThis as unknown as { __lenguiniSchuleStart?: boolean };

export async function start() {
  if (G.__lenguiniSchuleStart) return;
  G.__lenguiniSchuleStart = true;
  await fs.mkdir(datenOrdner(), { recursive: true, mode: 0o700 });
  console.log(`[schule] Lenguini Schulserver – Daten in ${datenOrdner()}`);
  await zeigeEinrichtungsCode();
  const pflege = async () => {
    try {
      const n = await fristenPruefen();
      if (n) console.log(`[schule] Löschfrist: Abgaben von ${n} Lernenden gelöscht`);
      await aufraeumen();
    } catch (e) {
      console.error("[schule] Pflege fehlgeschlagen:", e instanceof Error ? e.message : "Fehler");
    }
  };
  setTimeout(pflege, 30 * 1000).unref();
  setInterval(pflege, 60 * 60 * 1000).unref();
}
