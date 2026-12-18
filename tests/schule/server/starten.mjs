#!/usr/bin/env node
/**
 * Servertests des Schulservers: startet den gebauten Server (npm run build:schule) je Testlauf mit
 * leerem Datenordner und prüft ihn von außen – Schnittstellen (api.test.ts) und, falls Playwright
 * vorhanden ist, die Oberfläche im Browser (e2e.mjs).
 *
 *   npm run build:schule && npm run test:schule:server
 *   LENGUINI_DIST=<Build-Ordner>       falls nicht .next
 *   PLAYWRIGHT=<Pfad zu playwright>   falls Playwright nicht im Projekt installiert ist
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SERVER = path.join(WURZEL, process.env.LENGUINI_DIST ?? ".next", "standalone", "server.js");
const IP = pathToFileURL(path.join(WURZEL, "scripts", "schule-ip.mjs")).href;
const CODE = "testcode23";

if (!existsSync(SERVER)) {
  console.error(`Kein gebauter Schulserver unter ${SERVER} – erst „npm run build:schule“ (oder LENGUINI_DIST setzen).`);
  process.exit(1);
}

async function starte(port, extra = {}) {
  const daten = mkdtempSync(path.join(os.tmpdir(), "lenguini-servertest-"));
  const log = [];
  const p = spawn(process.execPath, [`--import=${IP}`, SERVER], {
    env: { ...process.env, PORT: String(port), HOSTNAME: "127.0.0.1", LENGUINI_DATEN: daten, LENGUINI_EINRICHTUNGSCODE: CODE, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", ...extra },
    stdio: ["ignore", "pipe", "pipe"],
  });
  p.stdout.on("data", (d) => log.push(String(d)));
  p.stderr.on("data", (d) => log.push(String(d)));
  const url = `http://127.0.0.1:${port}`;
  let bereit = false;
  for (let i = 0; i < 120 && !bereit; i++) {
    try {
      bereit = (await fetch(`${url}/api/schule/status`)).ok;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  if (!bereit) throw new Error(`Server startet nicht:\n${log.join("")}`);
  return {
    url,
    daten,
    stop: async () => {
      await new Promise((ok) => {
        p.once("exit", ok);
        p.kill("SIGTERM");
      });
      rmSync(daten, { recursive: true, force: true });
      // unerwartete Fehler im Serverprotokoll (route() schreibt sie mit „[schule]“)
      const zeilen = log.join("").split("\n").filter((z) => /\[schule\]/.test(z) && !/Daten in|Löschfrist|Ersteinrichtung/.test(z));
      const fehler = log.join("").split("\n").filter((z) => /Error|Unhandled|EADDRINUSE/.test(z));
      for (const z of [...zeilen, ...fehler]) console.error(`  Serverprotokoll: ${z}`);
      return zeilen.length + fehler.length;
    },
  };
}

function lauf(args, env) {
  return new Promise((ok) => {
    const c = spawn(process.execPath, args, { stdio: "inherit", env: { ...process.env, ...env }, cwd: WURZEL });
    c.on("exit", (code) => ok(code ?? 1));
  });
}

let fehler = 0;

console.log("\n▶ Schnittstellen\n");
// feste Adresse für Links und QR-Codes (mit Pfad und Schrägstrich – der Server nimmt nur den Ursprung)
const ADRESSE = "https://lenguini.schule.example";
let s = await starte(3191, { LENGUINI_ADRESSE: `${ADRESSE}/irgendwas/` });
fehler += await lauf(["--test", "--test-concurrency=1", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--import", "./tests/schule/lader.mjs", "tests/schule/server/api.test.ts"], { LENGUINI_TEST_URL: s.url, LENGUINI_TEST_EINRICHTUNGSCODE: CODE, LENGUINI_TEST_ADRESSE: ADRESSE, LENGUINI_TEST_DATEN: s.daten });
fehler += await s.stop();

let pw = null;
try {
  pw = await import(process.env.PLAYWRIGHT ?? "playwright");
} catch {
  console.log("\nPlaywright nicht gefunden – Browser-Test übersprungen (PLAYWRIGHT=<Pfad> setzen).");
}
if (pw) {
  console.log("\n▶ Oberfläche im Browser\n");
  s = await starte(3192);
  fehler += await lauf(["tests/schule/server/e2e.mjs"], { LENGUINI_TEST_URL: s.url, LENGUINI_TEST_EINRICHTUNGSCODE: CODE });
  fehler += await s.stop();
}

console.log(fehler ? "\n✖ Servertests fehlgeschlagen\n" : "\n✔ Servertests bestanden\n");
process.exit(fehler ? 1 : 0);
