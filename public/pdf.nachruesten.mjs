/**
 * Für den PDF-Leser auf älteren Geräten (Safari 16.4 bis 17, etwa iPads mit iPadOS 16; Chrome 111
 * bis 131): pdf.js bringt in der „legacy“-Fassung fast alles selbst mit, setzt aber die folgenden
 * Funktionen voraus. Ohne sie öffnet sich ein Text gar nicht, oder seine Seiten bleiben leer.
 * Läuft auf der Seite (lib/situation-rooms/pdfjs.ts) und im Worker (pdf.worker.start.mjs), jeweils
 * vor pdf.js. Geprüft in tests/schule/pdfjs.test.ts.
 */
function nachruesten(ziel, name, value) {
  if (ziel && typeof ziel[name] !== "function") Object.defineProperty(ziel, name, { configurable: true, writable: true, value });
}

// Safari 17.4, Chrome 119
nachruesten(Promise, "withResolvers", function withResolvers() {
  let resolve;
  let reject;
  const promise = new this((ok, fehler) => {
    resolve = ok;
    reject = fehler;
  });
  return { promise, resolve, reject };
});

// Safari 17.4, Chrome 114: Inhalt in einen Puffer der neuen Länge übernehmen; der alte ist danach leer
nachruesten(ArrayBuffer.prototype, "transferToFixedLength", function transferToFixedLength(neueLaenge = this.byteLength) {
  const inhalt = structuredClone(this, { transfer: [this] });
  if (inhalt.byteLength === neueLaenge) return inhalt;
  const neu = new ArrayBuffer(neueLaenge);
  new Uint8Array(neu).set(new Uint8Array(inhalt, 0, Math.min(inhalt.byteLength, neueLaenge)));
  return neu;
});

// Safari 18, Chrome 132
async function bytes() {
  return new Uint8Array(await this.arrayBuffer());
}
nachruesten(globalThis.Response?.prototype, "bytes", bytes);
nachruesten(globalThis.Blob?.prototype, "bytes", bytes);
