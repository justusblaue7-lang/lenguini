/**
 * pdf.js laden (nur im Browser, nur wenn jemand einen Text öffnet). Die „legacy“-Fassung und
 * pdf.nachruesten.mjs lassen sie ab Safari 16.4 und Chrome 111 laufen – ältere Schul-iPads bleiben
 * bei iPadOS 16 stehen.
 */
import "../../public/pdf.nachruesten.mjs";
import { demoAdresse } from "@/lib/schule/demo/schalter";

export async function ladePdfjs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.start.mjs";
  return pdfjs;
}

/**
 * Ein PDF öffnen. Einen Teil seiner Fähigkeiten lädt pdf.js erst bei Bedarf nach – vom eigenen
 * Server, aus public/pdfjs (aus pdfjs-dist kopiert, siehe tests/schule/pdfjs.test.ts):
 *  · wasm: Schwarz-Weiß-Scans vom Kopierer (Fax G4, JBIG2) und JPEG 2000 – ohne sie bleibt ein
 *    eingescanntes Arbeitsblatt leer –, dazu Farbprofile
 *  · standard_fonts: Schriften, die ein PDF voraussetzt, aber nicht mitbringt (auch Häkchen und Symbole)
 *  · cmaps: Zeichentabellen für chinesische, japanische und koreanische Texte
 *  · iccs: Farbprofil für Druckfarben (CMYK)
 */
export async function oeffnePdf(quelle: { url: string } | { data: ArrayBuffer }) {
  const { getDocument } = await ladePdfjs();
  // Test-Server (lib/schule/demo): Das Material liegt im Browser – die Daten selbst holen
  if ("url" in quelle && demoAdresse(quelle.url)) {
    const r = await fetch(quelle.url);
    if (!r.ok) throw new Error(`PDF ${r.status}`);
    quelle = { data: await r.arrayBuffer() };
  }
  return getDocument({
    ...quelle,
    wasmUrl: "/pdfjs/wasm/",
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    iccUrl: "/pdfjs/iccs/",
  });
}

/** Lässt sich diese Datei öffnen? Nur sichere Befunde zählen; kann der Browser es nicht prüfen, gilt sie als lesbar */
export async function pruefePdf(datei: Blob): Promise<"lesbar" | "passwort" | "kaputt"> {
  try {
    const task = await oeffnePdf({ data: await datei.arrayBuffer() });
    try {
      const pdf = await task.promise;
      if (pdf.numPages < 1) return "kaputt";
      await pdf.getPage(1);
    } finally {
      void task.destroy();
    }
  } catch (e) {
    const art = (e as Error)?.name;
    if (art === "PasswordException") return "passwort";
    if (art === "InvalidPDFException") return "kaputt";
  }
  return "lesbar";
}
