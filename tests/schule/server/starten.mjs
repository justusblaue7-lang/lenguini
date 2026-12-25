#!/usr/bin/env node
/**
 * Servertests des Schulservers: startet den gebauten Server (npm run build:schule) je Testlauf mit
 * leerem Datenordner und prüft ihn von außen:
 *   api        Schnittstellen, Rechte, Kopfzeilen
 *   proxy      hinter einem Reverse Proxy mit HTTPS
 *   e2e        eine Stunde im Browser: Lehrkraft richtet ein und teilt, Mia arbeitet und gibt ab
 *   leser      Bücherregal mit Scans, gedrehten, langen und geschützten PDFs
 *   werkzeuge  alle Räume mit allen Werkzeugen, auf Laptop und Handy, mit und ohne 3D
 *   geraete    Gerätewechsel, zwei Fenster, Funkloch, geteilte Geräte
 *   projekt    Projektmodus: Stadtparlament und Whiteboard neben dem Ergebnis, Abgabe, Handy
 * Die Browser-Tests brauchen Playwright.
 *
 *   npm run build:schule && npm run test:schule:server
 *   npm run test:schule:server -- api leser    nur diese
 *   LENGUINI_DIST=<Build-Ordner>       falls nicht .next
 *   PLAYWRIGHT=<Pfad zu playwright>   falls Playwright nicht im Projekt installiert ist
 *   weitere Schalter (Grafikkarte, andere Browser, Bilder) in e2e-hilfe.mjs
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

/** abgebrochen (Strg+C): der Server läuft nicht allein weiter */
let laufend = null;
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.on(s, () => {
    laufend?.kill("SIGTERM");
    process.exit(130);
  });

async function starte(port, extra = {}) {
  // antwortet dort schon jemand, gälte der Test einem fremden Server
  if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) throw new Error(`Port ${port} ist belegt – läuft dort noch ein alter Testserver?`);
  const daten = mkdtempSync(path.join(os.tmpdir(), "lenguini-servertest-"));
  const log = [];
  const p = spawn(process.execPath, [`--import=${IP}`, SERVER], {
    env: { ...process.env, PORT: String(port), HOSTNAME: "127.0.0.1", LENGUINI_DATEN: daten, LENGUINI_EINRICHTUNGSCODE: CODE, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", ...extra },
    stdio: ["ignore", "pipe", "pipe"],
  });
  laufend = p;
  p.stdout.on("data", (d) => log.push(String(d)));
  p.stderr.on("data", (d) => log.push(String(d)));
  const url = `http://127.0.0.1:${port}`;
  let bereit = false;
  for (let i = 0; i < 120 && !bereit && p.exitCode === null; i++) {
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
        if (p.exitCode !== null || p.signalCode) return ok();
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

const nur = process.argv.slice(2);
const ADRESSE = "https://lenguini.schule.example";
const nodeTest = (datei) => ["--test", "--test-concurrency=1", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--import", "./tests/schule/lader.mjs", `tests/schule/server/${datei}`];
/** Name, Überschrift, Aufruf, Umgebung des Servers, Umgebung des Tests */
const LAEUFE = [
  // feste Adresse für Links und QR-Codes (mit Pfad und Schrägstrich – der Server nimmt nur den Ursprung)
  ["api", "Schnittstellen", nodeTest("api.test.ts"), { LENGUINI_ADRESSE: `${ADRESSE}/irgendwas/` }, { LENGUINI_TEST_ADRESSE: ADRESSE }],
  ["proxy", "Hinter einem Reverse Proxy", nodeTest("proxy.test.ts"), { LENGUINI_PROXY: "1" }],
  ["e2e", "Eine Stunde im Browser", ["tests/schule/server/e2e.mjs"]],
  ["leser", "Bücherregal", ["tests/schule/server/e2e-leser.mjs"]],
  ["werkzeuge", "Räume und Werkzeuge", ["tests/schule/server/e2e-werkzeuge.mjs"]],
  ["geraete", "Geräte", ["tests/schule/server/e2e-geraete.mjs"]],
  ["projekt", "Projektmodus", ["tests/schule/server/e2e-projekt.mjs"]],
];
const unbekannt = nur.filter((n) => !LAEUFE.some(([name]) => name === n));
if (unbekannt.length) {
  console.error(`Unbekannt: ${unbekannt.join(", ")} – möglich sind ${LAEUFE.map(([n]) => n).join(", ")}`);
  process.exit(1);
}

const playwright = await import(process.env.PLAYWRIGHT ?? "playwright").then(
  () => true,
  () => false,
);
let fehler = 0;
const gescheitert = [];
for (const [i, [name, titel, args, server, test]] of LAEUFE.entries()) {
  if (nur.length && !nur.includes(name)) continue;
  console.log(`\n▶ ${titel}\n`);
  if (args[0] !== "--test" && !playwright) {
    console.log("  Playwright nicht gefunden – übersprungen (PLAYWRIGHT=<Pfad> setzen).");
    continue;
  }
  const s = await starte(3191 + i * 10, server);
  let n = await lauf(args, { LENGUINI_TEST_URL: s.url, LENGUINI_TEST_EINRICHTUNGSCODE: CODE, LENGUINI_TEST_DATEN: s.daten, ...test });
  n += await s.stop();
  if (n) gescheitert.push(titel);
  fehler += n;
}

console.log(fehler ? `\n✖ Servertests fehlgeschlagen: ${gescheitert.join(", ")}\n` : "\n✔ Servertests bestanden\n");
process.exit(fehler ? 1 : 0);
