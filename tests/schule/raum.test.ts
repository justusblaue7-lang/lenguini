/** Räume aus Sicht des Schulservers (lib/schule/raum.ts) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { nummernKurz } from "../../lib/schule/raum";

test("Nummern am Gegenstand: kurz genug für den Marker im Raum", () => {
  assert.equal(nummernKurz([]), "");
  assert.equal(nummernKurz([3]), "3");
  assert.equal(nummernKurz([1, 2]), "1·2");
  assert.equal(nummernKurz([4, 1]), "1·4");
  assert.equal(nummernKurz([3, 1, 2]), "1–3");
  assert.equal(nummernKurz([1, 2, 3, 5, 7, 8]), "1–3·5·7·8");
  assert.equal(nummernKurz([1, 2, 3, 4, 5, 6, 7, 8]), "1–8");
});
