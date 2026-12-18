import { test } from "node:test";
import assert from "node:assert/strict";
import { code, gleich, neueId, passwortHash, passwortPruefen, schluessel, sha } from "../../lib/schule/server/krypto";
import { CODE_ZEICHEN } from "../../lib/schule/typen";

test("Passwörter: scrypt mit eigenem Salz, richtige und falsche Eingabe", async () => {
  const h1 = await passwortHash("richtig-und-lang");
  const h2 = await passwortHash("richtig-und-lang");
  assert.match(h1, /^scrypt\$32768\$8\$1\$/);
  assert.notEqual(h1, h2);
  assert.equal(await passwortPruefen("richtig-und-lang", h1), true);
  assert.equal(await passwortPruefen("falsch-und-lang", h1), false);
  assert.equal(await passwortPruefen("richtig-und-lang", "kaputt"), false);
  assert.equal(await passwortPruefen("x", "scrypt$99999999$8$1$AA==$AA=="), false, "zu teure Parameter werden abgelehnt");
});

test("Codes und Schlüssel", () => {
  for (let i = 0; i < 200; i++) {
    const c = code(10);
    assert.equal(c.length, 10);
    assert.ok([...c].every((z) => CODE_ZEICHEN.includes(z)));
  }
  assert.equal(new Set(Array.from({ length: 500 }, () => code(8))).size, 500);
  assert.match(neueId(), /^[A-Za-z0-9_-]{12}$/);
  assert.match(schluessel(), /^[A-Za-z0-9_-]{43}$/);
  assert.equal(sha("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(gleich("abc", "abc"), true);
  assert.equal(gleich("abc", "abd"), false);
  assert.equal(gleich("abc", "abcd"), false);
});
