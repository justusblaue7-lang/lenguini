import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { datenOrdnerFuerTest } from "./hilfe";
import { aendere, gesperrt, lies, loesche, pfad, schreib } from "../../lib/schule/server/daten";

const ordner = datenOrdnerFuerTest();

test("pfad: nur einfache Segmente im Datenordner", () => {
  assert.equal(pfad("auftraege", "abc_DEF-123.json"), path.join(ordner, "auftraege", "abc_DEF-123.json"));
  for (const boese of ["..", "../x", "a/b", "a\\b", "", ".env", "x.exe", "x.json.tmp", "%2e%2e", "a b", "ü"]) assert.throws(() => pfad("auftraege", boese), /unsicherer Pfad/, boese);
});

test("schreiben ist atomar und nur für den Server lesbar", async () => {
  const p = pfad("probe.json");
  await schreib(p, { a: 1 });
  await schreib(p, { a: 2 });
  assert.deepEqual(await lies(p), { a: 2 });
  assert.equal(statSync(p).mode & 0o777, 0o600);
  assert.equal(statSync(ordner).mode & 0o077, 0, "Datenordner nur für den Besitzer");
  assert.deepEqual(readdirSync(ordner).filter((n) => n.endsWith(".tmp")), []);
  assert.equal(await lies(pfad("gibtsnicht.json")), null);
});

test("Sperre: gleichzeitige Änderungen gehen nicht verloren", async () => {
  const p = pfad("zaehler.json");
  await Promise.all(Array.from({ length: 60 }, () => aendere(p, () => ({ n: 0 }), (d) => ({ n: d.n + 1 }))));
  assert.deepEqual(await lies(p), { n: 60 });
});

test("Sperre: ein Fehler blockiert die Warteschlange nicht", async () => {
  const reihenfolge: number[] = [];
  const a = gesperrt("k", async () => {
    reihenfolge.push(1);
    throw new Error("absichtlich");
  });
  const b = gesperrt("k", async () => {
    reihenfolge.push(2);
    return "ok";
  });
  await assert.rejects(a);
  assert.equal(await b, "ok");
  assert.deepEqual(reihenfolge, [1, 2]);
});

test("löschen entfernt Ordner samt Inhalt, fehlende Pfade sind kein Fehler", async () => {
  await schreib(pfad("abgaben", "x1234", "s1234.json"), {});
  await loesche(pfad("abgaben", "x1234"));
  assert.equal(await lies(pfad("abgaben", "x1234", "s1234.json")), null);
  await loesche(pfad("abgaben", "x1234"));
});
