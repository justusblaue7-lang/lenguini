/** PDFs der Lernenden: Im Download aus dem Bücherregal sitzen Markierungen und Notizen dort, wo sie im Leser sind; auch in der Recall-Liste bleibt jede Schrift lesbar */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import { anordnen, mitNotizen, sicht } from "../../lib/situation-rooms/pdf-notizen";
import { recallPdf } from "../../lib/situation-rooms/recall-pdf";
import { umbrechen } from "../../lib/situation-rooms/text-bild";

const BILD = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const puffer = (b: Uint8Array) => b.slice().buffer as ArrayBuffer;

/** Seite 700 × 950, sichtbar davon 600 × 850 ab (40, 70) */
async function vorlage(drehung: number) {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 2; i++) {
    const p = pdf.addPage([700, 950]);
    p.setCropBox(40, 70, 600, 850);
    p.setRotation(degrees(drehung));
    p.drawText("Original", { x: 100, y: 500, size: 12, font: await pdf.embedFont(StandardFonts.Helvetica) });
  }
  return puffer(await pdf.save());
}

/** Wie pdf.js die Seite zeigt: Größe und Texte mit Ort (von oben links) und Schreibrichtung */
async function angezeigt(bytes: Uint8Array, seite = 1) {
  const still = [console.log, console.warn];
  console.log = console.warn = () => {}; // meldet in Node, dass es nicht zeichnen kann
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdfjs.getDocument({ data: bytes.slice(), verbosity: 0, useSystemFonts: false }).promise;
    const p = await doc.getPage(seite);
    const v = p.getViewport({ scale: 1 });
    const texte = (await p.getTextContent()).items.flatMap((x) => {
      if (!("str" in x) || !x.str.trim()) return [];
      const [a, b, , , e, f] = pdfjs.Util.transform(v.transform, x.transform) as number[];
      return [{ text: x.str, x: e, y: f, waagerecht: a > 0 && Math.abs(b) < 1e-6 }];
    });
    return { W: v.width, H: v.height, texte };
  } finally {
    [console.log, console.warn] = still;
  }
}

test("jede Ecke der angezeigten Seite trifft die richtige Ecke des Blatts", () => {
  const k = { x: 10, y: 20, width: 300, height: 500 };
  const ecken = (drehung: number) => {
    const { W, H, m } = sicht(k, drehung);
    const p = (u: number, v: number) => [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]];
    return { mass: [W, H], obenLinks: p(0, H), obenRechts: p(W, H), untenLinks: p(0, 0) };
  };
  assert.deepEqual(ecken(0), { mass: [300, 500], obenLinks: [10, 520], obenRechts: [310, 520], untenLinks: [10, 20] });
  assert.deepEqual(ecken(90), { mass: [500, 300], obenLinks: [10, 20], obenRechts: [10, 520], untenLinks: [310, 20] });
  assert.deepEqual(ecken(180), { mass: [300, 500], obenLinks: [310, 20], obenRechts: [10, 20], untenLinks: [310, 520] });
  assert.deepEqual(ecken(270), { mass: [500, 300], obenLinks: [310, 520], obenRechts: [310, 20], untenLinks: [10, 520] });
  assert.deepEqual(ecken(-90), ecken(270));
  assert.deepEqual(ecken(450), ecken(90));
  assert.deepEqual(ecken(17), ecken(0), "krumme Winkel gelten wie in pdf.js als ungedreht");
});

test("Zeilen: Absätze bleiben, überlange Wörter werden geteilt, nichts geht verloren", () => {
  const breite = (s: string) => s.length;
  assert.deepEqual(umbrechen("one two three", 7, breite), ["one two", "three"]);
  assert.deepEqual(umbrechen("  eins\n\nzwei  drei ", 20, breite), ["eins", "", "zwei drei"]);
  assert.deepEqual(umbrechen("ab abcdefghij c", 4, breite), ["ab", "abcd", "efgh", "ij c"]);
  assert.deepEqual(umbrechen("港口很大很美", 4, breite), ["港口很大", "很美"]);
  assert.deepEqual(umbrechen("", 4, breite), [""]);
});

test("Karten: auf ihrer Höhe, ohne Überlappen, nie unter dem Rand", () => {
  // Platz genug: jede bleibt, wo sie ist
  assert.deepEqual(anordnen([{ oben: 700, hoehe: 50 }, { oben: 400, hoehe: 50 }], 800, 40, 10, 5), { oben: [700, 400], mehr: 0 });
  // dicht beieinander: die zweite rückt nach unten
  assert.deepEqual(anordnen([{ oben: 700, hoehe: 50 }, { oben: 690, hoehe: 50 }], 800, 40, 10, 5), { oben: [700, 645], mehr: 0 });
  // am Seitenende: sie rücken nach oben
  assert.deepEqual(anordnen([{ oben: 60, hoehe: 50 }, { oben: 20, hoehe: 50 }], 800, 40, 10, 5), { oben: [115, 60], mehr: 0 });
  // mehr, als auf die Seite passt: Sie wächst nach unten
  const viele = anordnen(Array.from({ length: 10 }, () => ({ oben: 300, hoehe: 100 })), 800, 40, 10, 5);
  assert.equal(viele.oben[0], 760);
  assert.equal(viele.mehr, 10 * 100 + 9 * 5 + 10 - 760);
  viele.oben.slice(1).forEach((o, i) => assert.equal(o, viele.oben[i] - 105));
  assert.deepEqual(anordnen([], 800, 40, 10, 5), { oben: [], mehr: 0 });
});

for (const drehung of [0, 90, 180, 270])
  test(`Drehung ${drehung}°: Notizen stehen rechts neben der Seite, auf ihrer Höhe und lesbar herum`, async () => {
    const vor = await vorlage(drehung);
    const alt = await angezeigt(new Uint8Array(vor));
    assert.deepEqual([alt.W, alt.H], drehung % 180 ? [850, 600] : [600, 850]);
    const neu = await mitNotizen(vor, { highlights: [{ id: "h", page: 1, rects: [[0.1, 0.1, 0.4, 0.03]] }], notes: [{ id: "n", page: 1, y: 0.5, text: "Grüße – “harbour”\nzweiter Absatz" }, { id: "leer", page: 2, y: 0.5, text: "  " }] }, "Meine Notizen");
    const s = await angezeigt(neu);
    assert.ok(s.W > alt.W + 150, "die Seite wird breiter");
    assert.equal(Math.round(s.H), Math.round(alt.H));
    const finde = (t: string) => s.texte.find((x) => x.text.includes(t))!;
    for (const t of ["Meine Notizen", "Grüße – “harbour”", "zweiter Absatz"]) {
      const x = finde(t);
      assert.ok(x, `${t} steht auf der Seite`);
      assert.ok(x.waagerecht, `${t} steht richtig herum`);
      assert.ok(x.x > alt.W && x.x < s.W, `${t} steht auf dem Rand`);
    }
    assert.ok(Math.abs(finde("Grüße").y - alt.H / 2) < 20, "auf der Höhe der Notiz");
    // der Inhalt der Seite bleibt, wo er war
    const [o, n] = [alt, s].map((x) => x.texte.find((y) => y.text === "Original")!);
    assert.ok(Math.abs(o.x - n.x) < 0.01 && Math.abs(o.y - n.y) < 0.01);
    // Seiten ohne eigene Notiz bleiben, wie sie sind
    const zwei = await angezeigt(neu, 2);
    assert.deepEqual([zwei.W, zwei.H], [alt.W, alt.H]);
  });

test("Notizen in anderen Schriften zeichnet der Browser, alles andere bleibt Text", async () => {
  const gezeichnet: string[] = [];
  const neu = await mitNotizen(
    await vorlage(0),
    { highlights: [], notes: ["гавань", "ميناء", "łódź", "harbour", "ein 🙂"].map((text, i) => ({ id: `n${i}`, page: 1, y: i / 10, text })) },
    "Meine Notizen",
    (text, groesse) => {
      gezeichnet.push(text);
      return { png: BILD, hoehe: groesse * 1.5 };
    },
  );
  assert.deepEqual(gezeichnet, ["гавань", "ميناء", "łódź", "ein 🙂"]);
  const { texte } = await angezeigt(neu);
  assert.ok(texte.some((x) => x.text === "harbour"));
  assert.ok(!texte.some((x) => x.text.includes("?")), "keine Fragezeichen");
});

test("Recall-Liste: Französisch und Euro als Text, andere Schriften als Bild", async () => {
  const ordner = mkdtempSync(path.join(os.tmpdir(), "lenguini-recall-"));
  try {
    const datei = path.join(ordner, "recall.pdf");
    const gezeichnet: [string, boolean][] = [];
    await recallPdf(
      {
        room: "A · Berufs-Atelier",
        letter: "A",
        langName: "Französisch",
        fromName: "Deutsch",
        words: [{ q: "das Herz", a: "le cœur" }, { q: "fünf Euro – bitte", a: "l’œuvre à 5 €" }],
        cards: [{ q: "harbour", a: "гавань" }, { q: "ğ = ?", a: "soft g" }, { q: "nur eine Frage", a: "" }],
        filename: datei,
      },
      (text, groesse, _max, o) => {
        gezeichnet.push([text, !!o?.fett]);
        return { png: BILD, hoehe: groesse * 1.5 };
      },
    );
    assert.deepEqual(gezeichnet, [["гавань", false], ["ğ = ?", true]]);
    const { texte } = await angezeigt(new Uint8Array(readFileSync(datei)));
    for (const t of ["das Herz", "le cœur", "fünf Euro - bitte", "l'œuvre à 5 €", "harbour", "soft g", "nur eine Frage"]) assert.ok(texte.some((x) => x.text === t), `${t} steht als Text auf der Seite`);
  } finally {
    rmSync(ordner, { recursive: true, force: true });
  }
});
