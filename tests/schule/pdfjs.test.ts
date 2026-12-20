/**
 * pdf.js im Bücherregal: Worker und Zusatzdateien in public müssen zur installierten Fassung passen,
 * und pdf.nachruesten.mjs muss älteren Browsern genau das geben, was pdf.js voraussetzt.
 *
 * Nach einer neuen Fassung von pdfjs-dist die Dateien neu kopieren:
 *   legacy/build/pdf.worker.min.mjs → public/pdf.worker.min.mjs
 *   cmaps, iccs, standard_fonts, wasm (ohne quickjs) und LICENSE → public/pdfjs/
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PAKET = path.join(WURZEL, "node_modules/pdfjs-dist");
const dateien = (d: string, vor = ""): string[] => readdirSync(d).flatMap((f) => (statSync(path.join(d, f)).isDirectory() ? dateien(path.join(d, f), `${vor}${f}/`) : [vor + f]));

test("Worker und Zusatzdateien von pdf.js sind die der installierten Fassung", () => {
  const gleich = (kopie: string, original: string) => assert.ok(readFileSync(path.join(WURZEL, "public", kopie)).equals(readFileSync(path.join(PAKET, original))), `public/${kopie} stammt aus einer anderen Fassung von pdfjs-dist`);
  gleich("pdf.worker.min.mjs", "legacy/build/pdf.worker.min.mjs");
  const da = dateien(path.join(WURZEL, "public/pdfjs")).sort();
  for (const f of da) gleich(`pdfjs/${f}`, f);
  const soll = ["LICENSE", ...["cmaps", "iccs", "standard_fonts", "wasm"].flatMap((d) => dateien(path.join(PAKET, d), `${d}/`))].filter((f) => !/quickjs/i.test(f)).sort();
  assert.deepEqual(da, soll);
});

test("was älteren Browsern fehlt, verhält sich wie das Original", async () => {
  const stellen = [
    [Promise, "withResolvers"],
    [ArrayBuffer.prototype, "transferToFixedLength"],
    [Response.prototype, "bytes"],
    [Blob.prototype, "bytes"],
  ] as [object, string][];
  const original = stellen.map(([z, n]) => Object.getOwnPropertyDescriptor(z, n));
  for (const [z, n] of stellen) Reflect.deleteProperty(z, n);
  try {
    const modul = "../../public/pdf.nachruesten.mjs?alter-browser"; // frisch laden
    await import(modul);
    for (const [i, [z, n]] of stellen.entries()) assert.notEqual((z as Record<string, unknown>)[n], original[i]?.value, `${n} ist nachgerüstet`);

    const w = Promise.withResolvers<number>();
    w.resolve(7);
    assert.equal(await w.promise, 7);
    const x = Promise.withResolvers<number>();
    x.reject(new Error("nein"));
    await assert.rejects(x.promise, /nein/);

    for (const [neu, soll] of [[undefined, [1, 2, 3, 4]], [4, [1, 2, 3, 4]], [2, [1, 2]], [6, [1, 2, 3, 4, 0, 0]], [0, []]] as [number | undefined, number[]][]) {
      const alt = new Uint8Array([1, 2, 3, 4]).buffer;
      assert.deepEqual([...new Uint8Array(alt.transferToFixedLength(neu))], soll);
      assert.equal(alt.byteLength, 0, "der alte Puffer ist danach leer");
    }
    assert.deepEqual([...(await new Response(new Uint8Array([9, 8])).bytes())], [9, 8]);
    assert.deepEqual([...(await new Blob([new Uint8Array([5])]).bytes())], [5]);
  } finally {
    stellen.forEach(([z, n], i) => (original[i] ? Object.defineProperty(z, n, original[i]) : Reflect.deleteProperty(z, n)));
  }
});

test("was es schon gibt, bleibt unangetastet", async () => {
  const vorher = [Promise.withResolvers, ArrayBuffer.prototype.transferToFixedLength, Response.prototype.bytes, Blob.prototype.bytes];
  const modul = "../../public/pdf.nachruesten.mjs?neuer-browser";
  await import(modul);
  assert.deepEqual([Promise.withResolvers, ArrayBuffer.prototype.transferToFixedLength, Response.prototype.bytes, Blob.prototype.bytes], vorher);
});
