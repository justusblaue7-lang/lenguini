import { test } from "node:test";
import assert from "node:assert/strict";
import { allesFreigeben, drossel, freigeben, ipSchluessel, ueberLimit, verwerfeAbgelaufene } from "../../lib/schule/server/drosseln";

test("Drossel: erlaubt max Anfragen je Fenster", async () => {
  allesFreigeben();
  for (let i = 0; i < 3; i++) assert.equal(drossel("a", 3, 200), true);
  assert.equal(drossel("a", 3, 200), false);
  assert.equal(drossel("b", 3, 200), true, "andere Schlüssel unberührt");
  await new Promise((r) => setTimeout(r, 250));
  assert.equal(drossel("a", 3, 200), true, "neues Fenster");
});

test("ueberLimit zählt nicht mit; freigeben setzt zurück", () => {
  allesFreigeben();
  assert.equal(ueberLimit("f", 2), false);
  drossel("f", Number.MAX_SAFE_INTEGER, 10000);
  assert.equal(ueberLimit("f", 2), false);
  drossel("f", Number.MAX_SAFE_INTEGER, 10000);
  assert.equal(ueberLimit("f", 2), true);
  assert.equal(ueberLimit("f", 2), true, "Nachsehen zählt nicht");
  freigeben("f");
  assert.equal(ueberLimit("f", 2), false);
});

test("IP-Adressen nur gesalzen gehasht", () => {
  const k = ipSchluessel("192.168.1.23");
  assert.match(k, /^[0-9a-f]{24}$/);
  assert.ok(!k.includes("192"));
  assert.equal(ipSchluessel("192.168.1.23"), k);
  assert.notEqual(ipSchluessel("192.168.1.24"), k);
});

test("abgelaufene Zähler werden verworfen (Datenschutzhinweis: spätestens nach einer Stunde)", () => {
  allesFreigeben();
  drossel("alt", Number.MAX_SAFE_INTEGER, 1000);
  drossel("alt", Number.MAX_SAFE_INTEGER, 1000);
  drossel("frisch", Number.MAX_SAFE_INTEGER, 60 * 60 * 1000);
  drossel("frisch", Number.MAX_SAFE_INTEGER, 60 * 60 * 1000);
  verwerfeAbgelaufene(Date.now() + 2000);
  assert.equal(ueberLimit("alt", 1), false, "abgelaufen und verworfen");
  assert.equal(ueberLimit("frisch", 1), true, "läuft noch");
});
