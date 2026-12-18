#!/usr/bin/env node
/**
 * Lenguini Schulserver: dieselbe App, gebaut mit NEXT_PUBLIC_LENGUINI_SCHULE=1.
 *
 *   node scripts/schule.mjs dev     Entwicklung auf Port 3100 (eigener Build-Ordner .next-schule)
 *   node scripts/schule.mjs build   Produktions-Build (eigenständiger Server in .next/standalone)
 *   node scripts/schule.mjs start   gebauten Server starten (Port aus PORT, sonst 3000)
 *   node scripts/schule.mjs passwort <benutzername>
 *                                   Link zum Zurücksetzen eines Passworts (z. B. wenn die
 *                                   Verwaltung ihr eigenes vergessen hat); läuft auch im Container
 *
 * Daten liegen in LENGUINI_DATEN (Standard: ./schule-daten). Ohne „Bücherregale“-Schritt: das
 * Material bringen die Lehrkräfte selbst mit.
 */
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { cpSync, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const was = process.argv[2];
// echte Geräteadresse für die Drosselung (siehe schule-ip.mjs) – in jedem Node-Prozess des Servers
const IP = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), "schule-ip.mjs")).href;
const env = { ...process.env, NEXT_PUBLIC_LENGUINI_SCHULE: "1", NEXT_TELEMETRY_DISABLED: "1" };
const next = path.join("node_modules", "next", "dist", "bin", "next");

function lauf(args, extra = {}) {
  const p = spawn(process.execPath, args, { stdio: "inherit", env: { ...env, ...extra } });
  p.on("exit", (code) => process.exit(code ?? 0));
}

if (was === "dev") {
  lauf([next, "dev", "-p", process.env.PORT ?? "3100"], { LENGUINI_DIST: process.env.LENGUINI_DIST ?? ".next-schule", NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --import=${IP}`.trim() });
} else if (was === "build") {
  const check = spawn(process.execPath, ["scripts/check-flat.mjs"], { stdio: "inherit", env });
  check.on("exit", (code) => {
    if (code) process.exit(code);
    const b = spawn(process.execPath, [next, "build"], { stdio: "inherit", env });
    b.on("exit", (c) => {
      if (c) process.exit(c);
      // der eigenständige Server braucht public und die statischen Dateien neben sich
      const dist = process.env.LENGUINI_DIST ?? ".next";
      const sa = path.join(dist, "standalone");
      if (existsSync(sa)) {
        // ohne das Bücherregal von lenguini.com (public/regal, falls lokal einmal erzeugt)
        const regal = path.resolve("public", "regal");
        cpSync("public", path.join(sa, "public"), { recursive: true, filter: (q) => path.resolve(q) !== regal && !path.resolve(q).startsWith(regal + path.sep) });
        cpSync(path.join(dist, "static"), path.join(sa, dist, "static"), { recursive: true });
        console.log(`\n  Schulserver gebaut: ${sa}/server.js  (starten mit: node scripts/schule.mjs start)\n`);
      }
      process.exit(0);
    });
  });
} else if (was === "start") {
  const dist = process.env.LENGUINI_DIST ?? ".next";
  const server = path.join(dist, "standalone", "server.js");
  if (!existsSync(server)) {
    console.error("Erst bauen: node scripts/schule.mjs build");
    process.exit(1);
  }
  lauf([`--import=${IP}`, server], { LENGUINI_DATEN: process.env.LENGUINI_DATEN ?? path.resolve("schule-daten"), HOSTNAME: process.env.LENGUINI_HOST ?? "0.0.0.0" });
} else if (was === "passwort") {
  // gleiche Ablage wie lib/schule/server/konten.ts (passwortLink): nur der SHA-256 des Schlüssels
  const login = (process.argv[3] ?? "").trim().toLowerCase();
  const daten = path.resolve(process.env.LENGUINI_DATEN ?? "schule-daten");
  const kontenDatei = path.join(daten, "lehrkraefte.json");
  if (!existsSync(kontenDatei)) {
    console.error(`Keine Konten in ${daten} – ist LENGUINI_DATEN richtig gesetzt?`);
    process.exit(1);
  }
  const konten = JSON.parse(readFileSync(kontenDatei, "utf8")).liste ?? [];
  const lk = konten.find((l) => l.login === login);
  if (!lk) {
    console.error(`Kein Konto mit dem Benutzernamen „${login}“. Vorhanden: ${konten.map((l) => l.login).join(", ")}`);
    process.exit(1);
  }
  const schl = randomBytes(32).toString("base64url");
  const datei = path.join(daten, "einladungen.json");
  const d = existsSync(datei) ? JSON.parse(readFileSync(datei, "utf8")) : { v: 1, liste: [] };
  const jetzt = Date.now();
  d.liste = [...(d.liste ?? []).filter((x) => x.bis > jetzt && x.fuer !== lk.id), { h: createHash("sha256").update(schl, "utf8").digest("hex"), von: "konsole", bis: jetzt + 3 * 24 * 60 * 60 * 1000, fuer: lk.id }];
  const tmp = `${datei}.${randomBytes(6).toString("hex")}.tmp`;
  writeFileSync(tmp, JSON.stringify(d), { mode: 0o600 });
  renameSync(tmp, datei);
  const adresse = (process.env.LENGUINI_ADRESSE ?? "<Adresse des Schulservers>").replace(/\/+$/, "");
  console.log(`\n  Link zum Zurücksetzen für ${lk.name} (${lk.login}) – drei Tage und einmal gültig:\n\n      ${adresse}/lehrkraft#zuruecksetzen=${schl}\n`);
} else {
  console.log("node scripts/schule.mjs dev | build | start | passwort <benutzername>");
}
