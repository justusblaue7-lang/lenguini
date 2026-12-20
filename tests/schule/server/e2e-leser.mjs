#!/usr/bin/env node
/**
 * Ende-zu-Ende im Browser: das Bücherregal mit Dateien aus dem Schulalltag (proben.mjs) – Scans vom
 * Kopierer, ein gedrehtes Blatt, eine lange Lektüre, ein geschütztes Verlagsblatt. Erscheint jede
 * Seite wirklich? Lassen sich auch Scans markieren, mit Maus und Finger? Stehen Markierungen und
 * Notizen im Download, auch in anderen Schriften? Bleibt der Speicher klein (iPads)?
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { ablauf, auftragAnlegen, beitreten, bild, geraet, lehrkraftAnmelden, linkZu, pdfHochladen, pw, schritt, tippe, warteBis } from "./e2e-hilfe.mjs";
import { geschuetztPdf, scanPdf, textPdf } from "./proben.mjs";

await lehrkraftAnmelden();
const auftrag = await auftragAnlegen({
  titel: "Reading",
  klasse: "9b",
  raum: "bestseller",
  sprache: "en",
  aufgaben: [{ id: "aufglesen1", objekt: "brief", titel: "Read", auftrag: "Read the texts.", tipp: "", bearbeitung: "text", woerter: 0, hilfe: null }],
  whiteboard: { an: false, vorlage: "leer", thema: "" },
  modell: { an: false, szenario: "normal" },
  aufbewahrung: 30,
});
const LANG = 60;
const DATEIEN = [
  ["Scan.pdf", scanPdf()],
  ["Turned.pdf", textPdf([["Every morning Amira walks to the old harbour and counts the boats."]], 90)],
  ["Novel.pdf", textPdf(Array.from({ length: LANG }, (_, i) => [`Chapter ${i + 1}`, "Every morning Amira walks to the old harbour."]))],
  ["Publisher.pdf", geschuetztPdf()],
];
for (const [name, pdf] of DATEIEN) await pdfHochladen(auftrag.id, name, pdf);

const regal = (p) => p.getByRole("complementary", { name: "Bookshelf" });
/** In die Aufgaben ohne 3D-Raum und ans Regal */
const ansRegal = async (p, name) => {
  await beitreten(p, linkZu(auftrag), name);
  await p.getByRole("button", { name: "Aufgaben ohne 3D öffnen" }).click();
  await tippe(p.getByRole("button", { name: "Texts on the bookshelf" }));
  await regal(p).waitFor();
};
const oeffne = async (p, name) => {
  await tippe(regal(p).locator("li", { hasText: name }).getByRole("button", { name: "Read", exact: true }));
  const leser = p.getByRole("dialog", { name });
  await leser.locator("canvas").first().waitFor();
  return leser;
};
const fertig = (leser) => tippe(leser.getByRole("button", { name: "Done" }));
/** Blatt n (ab 1): der Kasten mit Bild, Textebene und Markierungen */
const blatt = (leser, n) => leser.locator("canvas").nth(n - 1).locator("xpath=..");
/** Anteil dunkler Bildpunkte – 0, solange nichts gezeichnet ist */
const dunkel = (leser, n) =>
  leser.locator("canvas").nth(n - 1).evaluate((c) => {
    if (!c.width) return 0;
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let z = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] + d[i + 1] + d[i + 2] < 330) z++;
    return (100 * z) / (c.width * c.height);
  });
/** zur Seite n blättern (ihr oberer Rand steht dann unter der Kopfzeile) und warten, bis sie zu sehen ist */
const erscheint = async (leser, n) => {
  await blatt(leser, n).evaluate((el) => el.scrollIntoView({ block: "start" }));
  await warteBis(async () => (await dunkel(leser, n)) > 0.05, `Seite ${n} ist gezeichnet`);
  assert.ok((await dunkel(leser, n)) < 40, "und nicht schwarz");
};
/** Markierungen einer Seite in Anteilen der Seite */
const striche = (leser, n) =>
  blatt(leser, n).evaluate((el) => {
    const p = el.getBoundingClientRect();
    return [...el.querySelectorAll("span.mix-blend-multiply")].map((s) => {
      const r = s.getBoundingClientRect();
      return { x: (r.left - p.left) / p.width, y: (r.top - p.top) / p.height, w: r.width / p.width, h: r.height / p.height };
    });
  });
const stelle = async (leser, n, x, y) => {
  const b = await blatt(leser, n).boundingBox();
  return [b.x + x * b.width, b.y + y * b.height];
};
const ziehe = async (p, von, bis) => {
  await p.mouse.move(...von);
  await p.mouse.down();
  for (let i = 1; i <= 8; i++) await p.mouse.move(von[0] + ((bis[0] - von[0]) * i) / 8, von[1] + ((bis[1] - von[1]) * i) / 8);
  await p.mouse.up();
};
const zaehler = (leser, text) => leser.getByText(text, { exact: true }).waitFor();
const herunterladen = async (p, leser) => {
  const [d] = await Promise.all([p.waitForEvent("download"), tippe(leser.getByRole("button", { name: "Download (with highlights and notes)" }))]);
  if (process.env.LENGUINI_E2E_BILDER) await d.saveAs(path.join(process.env.LENGUINI_E2E_BILDER, d.suggestedFilename()));
  const pdf = await PDFDocument.load(readFileSync(await d.path())); // scheitert bei geschützten oder kaputten Dateien
  return { name: d.suggestedFilename(), breiten: pdf.getPages().map((s) => Math.round(s.getWidth())) };
};
const nah = (a, b, d = 0.02) => Math.abs(a - b) <= d;
const RAND = 250; // Notizrand neben einer A4-Seite

await ablauf("l", async () => {
  const g = await geraet("Laptop");
  const { p } = g;
  await ansRegal(p, "Ali");

  // ── Scan: nur Bilder, kein Text ────────────────────────────────────────────────────────────
  let leser = await oeffne(p, "Scan");
  for (const n of [1, 2, 3]) await erscheint(leser, n);
  schritt("Scans in Fax G4, JBIG2 und JPEG 2000 erscheinen");
  await leser.getByText(/^Drag across the passage/).waitFor();
  await erscheint(leser, 1);
  await ziehe(p, await stelle(leser, 1, 0.1, 0.2), await stelle(leser, 1, 0.65, 0.204));
  await zaehler(leser, "1 highlight · 0 notes");
  const [s] = await striche(leser, 1);
  assert.ok(nah(s.x, 0.1) && nah(s.w, 0.55) && nah(s.y + s.h / 2, 0.202) && s.h > 0.012 && s.h < 0.03, `Strich über die Zeile: ${JSON.stringify(s)}`);
  await p.mouse.click(...(await stelle(leser, 1, 0.3, 0.202)));
  await zaehler(leser, "0 highlights · 0 notes");
  await ziehe(p, await stelle(leser, 1, 0.62, 0.3), await stelle(leser, 1, 0.1, 0.19)); // rückwärts, über mehrere Zeilen
  await zaehler(leser, "1 highlight · 0 notes");
  const [m] = await striche(leser, 1);
  assert.ok(nah(m.x, 0.1) && nah(m.w, 0.52) && m.h > 0.1, `Strich über mehrere Zeilen: ${JSON.stringify(m)}`);
  await leser.getByRole("radio", { name: "Note" }).click();
  await p.mouse.click(...(await stelle(leser, 1, 0.5, 0.45)));
  await p.keyboard.type("harbour = гавань · ميناء · łódź");
  await zaehler(leser, "1 highlight · 1 note");
  await bild(p, "l1-scan-markiert");
  await fertig(leser);
  leser = await oeffne(p, "Scan");
  await zaehler(leser, "1 highlight · 1 note");
  let d = await herunterladen(p, leser);
  assert.deepEqual(d, { name: "Scan – with notes.pdf", breiten: [595 + RAND, 595, 595] });
  await fertig(leser);
  schritt("Scan: mit der Maus markiert, entfernt, Notiz in drei Schriften, alles im Download");

  // ── Gedrehtes Blatt: Die Markierung sitzt auf dem Text ─────────────────────────────────────
  leser = await oeffne(p, "Turned");
  await erscheint(leser, 1);
  const text = leser.getByText("Every morning Amira walks");
  await text.waitFor({ state: "attached" });
  const t = await text.boundingBox();
  assert.ok(t.height > t.width * 5, "der Text läuft senkrecht");
  await ziehe(p, [t.x + t.width / 2, t.y + 2], [t.x + t.width / 2, t.y + t.height - 2]);
  await zaehler(leser, "1 highlight · 0 notes");
  const [q] = await striche(leser, 1);
  const tinte = await leser.locator("canvas").first().evaluate((c) => {
    const { width: w, height: h } = c;
    const px = c.getContext("2d").getImageData(0, 0, w, h).data;
    const k = { x0: w, x1: 0, y0: h, y1: 0 };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (px[(y * w + x) * 4] < 120) Object.assign(k, { x0: Math.min(k.x0, x), x1: Math.max(k.x1, x), y0: Math.min(k.y0, y), y1: Math.max(k.y1, y) });
    return { x0: k.x0 / w, x1: k.x1 / w, y0: k.y0 / h, y1: k.y1 / h };
  });
  assert.ok(nah(q.x + q.w / 2, (tinte.x0 + tinte.x1) / 2) && nah(q.y, tinte.y0, 0.03) && nah(q.y + q.h, tinte.y1, 0.03), `Markierung ${JSON.stringify(q)} auf der Schrift ${JSON.stringify(tinte)}`);
  await bild(p, "l2-gedreht-markiert");
  await fertig(leser);
  schritt("Gedrehtes Blatt: Die Markierung sitzt auf dem Text");

  // ── Lange Lektüre: Nur Seiten in der Nähe belegen Speicher ─────────────────────────────────
  leser = await oeffne(p, "Novel");
  await erscheint(leser, 1);
  assert.equal(await leser.locator("canvas").count(), LANG);
  const belegt = () => leser.locator("canvas").evaluateAll((l) => l.filter((c) => c.width > 300).length); // 300 ist das Maß einer unbenutzten Leinwand
  assert.ok((await belegt()) >= 1);
  for (let n = 6; n <= LANG; n += 6) {
    await blatt(leser, n).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await p.waitForTimeout(120);
  }
  await erscheint(leser, LANG);
  await leser.getByText(`Chapter ${LANG}`, { exact: true }).waitFor({ state: "attached" });
  await warteBis(async () => (await belegt()) <= 6, "entfernte Seiten sind wieder frei");
  await erscheint(leser, 1);
  await fertig(leser);
  schritt(`Lektüre mit ${LANG} Seiten: gelesene Seiten geben ihren Speicher frei und kommen wieder`);

  // ── Geschütztes Verlagsblatt ───────────────────────────────────────────────────────────────
  leser = await oeffne(p, "Publisher");
  await erscheint(leser, 1);
  await leser.getByRole("radio", { name: "Note" }).click();
  await p.mouse.click(...(await stelle(leser, 1, 0.5, 0.3)));
  await p.keyboard.type("new word: harbour");
  await zaehler(leser, "0 highlights · 1 note");
  d = await herunterladen(p, leser);
  assert.deepEqual(d, { name: "Publisher – with notes.pdf", breiten: [595 + RAND] });
  await fertig(leser);
  await g.ctx.close();
  schritt("Geschütztes Blatt: lesbar, und der Download mit Notizen lässt sich öffnen");

  // ── Handy: mit dem Finger ──────────────────────────────────────────────────────────────────
  const h = await geraet("Handy", { ...pw.devices["iPhone 13"], locale: "de-DE" });
  await ansRegal(h.p, "Zoe");
  leser = await oeffne(h.p, "Scan");
  await erscheint(leser, 1);
  await leser.getByText(/^Drag across the passage/).waitFor();
  await bild(h.p, "l3-scan-handy");
  if ((process.env.LENGUINI_E2E_BROWSER ?? "chromium") === "chromium") {
    const cdp = await h.ctx.newCDPSession(h.p);
    const wische = async (von, bis) => {
      const punkt = (x, y) => [{ x: Math.round(x), y: Math.round(y) }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: punkt(...von) });
      for (let i = 1; i <= 10; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: punkt(von[0] + ((bis[0] - von[0]) * i) / 10, von[1] + ((bis[1] - von[1]) * i) / 10) });
        await h.p.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const oben = () => blatt(leser, 1).evaluate((el) => el.getBoundingClientRect().top);
    await wische(await stelle(leser, 1, 0.1, 0.2), await stelle(leser, 1, 0.7, 0.205));
    await zaehler(leser, "1 highlight · 0 notes");
    const vorher = await oben();
    await wische(await stelle(leser, 1, 0.5, 0.8), await stelle(leser, 1, 0.52, 0.3));
    await warteBis(async () => (await oben()) < vorher - 80, "senkrecht wischen blättert weiter");
    await zaehler(leser, "1 highlight · 0 notes");
    await bild(h.p, "l4-scan-handy-markiert");
    schritt("Handy: quer wischen markiert, senkrecht wischen blättert weiter");
  }
  await h.ctx.close();
});
