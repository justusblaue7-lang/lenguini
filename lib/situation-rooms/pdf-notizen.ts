/**
 * Eine PDF mit den eigenen Markierungen und Randnotizen ergänzen (Download aus dem Bücherregal):
 * Markierungen liegen als orange Flächen auf der Seite, die Notizen stehen auf einem Rand rechts
 * daneben, auf der Höhe, an der sie gesetzt wurden – wie im Leser, auch bei gedrehten und
 * beschnittenen Seiten (Scans). Zwei Sonderfälle:
 *  · Geschützte PDFs (viele Verlage sperren das Bearbeiten) lassen sich nicht ergänzen: Dann
 *    entsteht eine neue PDF mit den Seiten als Bild.
 *  · Notizen in Schriften, die der PDF-Standardschrift fehlen (Kyrillisch, Arabisch, Polnisch …),
 *    zeichnet der Browser (text-bild.ts).
 */
import type { PDFDocument, PDFPage } from "pdf-lib";
import type { Annotations } from "./pdf-annotate";
import { textAlsBild, umbrechen, type TextZeichner } from "./text-bild";

export interface Kasten {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** [a b c d e f]: X = a·u + c·v + e, Y = b·u + d·v + f */
type Matrix = [number, number, number, number, number, number];

/** Wie eine Seite angezeigt wird: Breite, Höhe und die Abbildung von dort (u nach rechts, v nach oben) auf die Koordinaten der Seite */
export function sicht(k: Kasten, drehung: number): { W: number; H: number; m: Matrix } {
  const { x, y, width: b, height: h } = k;
  switch (drehung % 90 ? 0 : ((drehung % 360) + 360) % 360) {
    case 90:
      return { W: h, H: b, m: [0, 1, -1, 0, x + b, y] };
    case 180:
      return { W: b, H: h, m: [-1, 0, 0, -1, x + b, y + h] };
    case 270:
      return { W: h, H: b, m: [0, -1, 1, 0, x, y + h] };
    default:
      return { W: b, H: h, m: [1, 0, 0, 1, x, y] };
  }
}

/** Sichtbarer Ausschnitt, wie pdf.js ihn zeigt: CropBox innerhalb der MediaBox */
function ausschnitt(page: PDFPage): Kasten {
  const gerade = (k: Kasten): Kasten => ({ x: Math.min(k.x, k.x + k.width), y: Math.min(k.y, k.y + k.height), width: Math.abs(k.width), height: Math.abs(k.height) });
  const m = gerade(page.getMediaBox());
  const c = gerade(page.getCropBox());
  const x = Math.max(m.x, c.x);
  const y = Math.max(m.y, c.y);
  const width = Math.min(m.x + m.width, c.x + c.width) - x;
  const height = Math.min(m.y + m.height, c.y + c.height) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : m;
}

/** Karten untereinander: jede möglichst auf ihrer Höhe, ohne Überlappen, keine unter dem Seitenrand. Reicht die Seite nicht, sagt `mehr`, um wie viel sie nach unten wächst. */
export function anordnen(karten: { oben: number; hoehe: number }[], H: number, kopf: number, fuss: number, abstand: number): { oben: number[]; mehr: number } {
  const oben: number[] = [];
  let frei = H - kopf;
  for (const k of karten) {
    const o = Math.min(k.oben, frei);
    oben.push(o);
    frei = o - k.hoehe - abstand;
  }
  // was unten übersteht, schiebt die Karten nach oben …
  let boden = fuss;
  for (let i = karten.length - 1; i >= 0; i--) {
    if (oben[i] - karten[i].hoehe < boden) oben[i] = boden + karten[i].hoehe;
    boden = oben[i] + abstand;
  }
  // … und ist auch oben kein Platz mehr, wird die Seite länger
  const mehr = Math.max(0, (oben[0] ?? 0) - (H - kopf));
  return { oben: oben.map((o) => o - mehr), mehr };
}

/** Neue PDF mit den Seiten als Bild (nur im Browser) */
async function ausBildern(bytes: ArrayBuffer): Promise<PDFDocument> {
  const [{ PDFDocument }, { oeffnePdf }] = await Promise.all([import("pdf-lib"), import("./pdfjs")]);
  const task = await oeffnePdf({ data: bytes.slice(0) });
  const cv = document.createElement("canvas");
  try {
    const quelle = await task.promise;
    const neu = await PDFDocument.create();
    for (let n = 1; n <= quelle.numPages; n++) {
      const seite = await quelle.getPage(n);
      const { width, height } = seite.getViewport({ scale: 1 });
      const viewport = seite.getViewport({ scale: Math.min(2.4, 2400 / Math.max(width, height)) });
      cv.width = Math.floor(viewport.width);
      cv.height = Math.floor(viewport.height);
      await seite.render({ canvas: cv, viewport }).promise;
      const jpg = await new Promise<Blob>((ok, fehler) => cv.toBlob((b) => (b ? ok(b) : fehler(new Error("Seite nicht lesbar"))), "image/jpeg", 0.86));
      const bild = await neu.embedJpg(await jpg.arrayBuffer());
      neu.addPage([width, height]).drawImage(bild, { x: 0, y: 0, width, height });
      seite.cleanup();
    }
    return neu;
  } finally {
    cv.width = cv.height = 0;
    void task.destroy();
  }
}

/** Die PDF mit Markierungen und Notizen; `titel` steht über dem Notizrand */
export async function mitNotizen(bytes: ArrayBuffer, ann: Annotations, titel: string, zeichne: TextZeichner = textAlsBild): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, BlendMode, rgb, concatTransformationMatrix, popGraphicsState, pushGraphicsState } = await import("pdf-lib");
  const pdf = await PDFDocument.load(bytes).catch(() => ausBildern(bytes));
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fett = await pdf.embedFont(StandardFonts.HelveticaBold);
  const orange = rgb(0.965, 0.631, 0.376);
  const tief = rgb(0.78, 0.32, 0.13);
  const tinte = rgb(0.11, 0.07, 0.05);
  const schreibbar = (s: string) => {
    try {
      font.encodeText(s.replace(/\s+/g, " "));
      return true;
    } catch {
      return false;
    }
  };

  for (const [i, page] of pdf.getPages().entries()) {
    const markiert = ann.highlights.filter((h) => h.page === i + 1);
    const notizen = ann.notes.filter((n) => n.page === i + 1 && n.text.trim()).sort((a, b) => a.y - b.y);
    if (!markiert.length && !notizen.length) continue;
    const { W, H, m } = sicht(ausschnitt(page), page.getRotation().angle);

    // ab hier in den Koordinaten der angezeigten Seite, Ursprung unten links
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...m));
    for (const h of markiert) for (const [x, y, w, hh] of h.rects) page.drawRectangle({ x: x * W, y: H - (y + hh) * H, width: w * W, height: hh * H, color: orange, opacity: 0.5, blendMode: BlendMode.Multiply });

    if (notizen.length) {
      // alles im Verhältnis zur Seite: Ein Scan mit großen Maßen wird gedruckt wieder zu A4
      const k = Math.min(W, H) / 595;
      const rand = Math.round(Math.min(W, H) * 0.42);
      const groesse = 10 * k;
      const zeile = groesse * 1.32;
      const innen = 7 * k;
      const breite = rand - 32 * k;
      const einzug = innen + 14 * k; // Platz für die Nummer
      const textBreite = breite - einzug - innen;
      const karten = await Promise.all(
        notizen.map(async (n) => {
          const text = n.text.trim();
          if (schreibbar(text)) {
            const zeilen = umbrechen(text, textBreite, (s) => font.widthOfTextAtSize(s, groesse));
            return { n, zeilen, bild: null, oben: H - n.y * H + zeile, hoehe: zeilen.length * zeile + innen * 2 };
          }
          const b = zeichne(text, groesse, textBreite);
          return { n, zeilen: [], bild: { png: await pdf.embedPng(b.png), hoehe: b.hoehe }, oben: H - n.y * H + zeile, hoehe: b.hoehe + innen * 2 };
        }),
      );
      const { oben, mehr } = anordnen(karten, H, 40 * k, 12 * k, 6 * k);

      // Seite nach rechts (und, wenn nötig, nach unten) vergrößern
      const ecke = (u: number, v: number) => [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]];
      const [x0, y0] = ecke(0, -mehr);
      const [x1, y1] = ecke(W + rand, H);
      const box = [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)] as const;
      page.setMediaBox(...box);
      page.setCropBox(...box);

      page.drawRectangle({ x: W, y: -mehr, width: rand, height: H + mehr, color: rgb(1, 0.984, 0.965) });
      if (mehr) page.drawRectangle({ x: 0, y: -mehr, width: W, height: mehr, color: rgb(1, 0.984, 0.965) });
      page.drawLine({ start: { x: W, y: -mehr }, end: { x: W, y: H }, thickness: 0.6 * k, color: rgb(0.95, 0.8, 0.7) });
      page.drawText(titel, { x: W + 16 * k, y: H - 28 * k, size: 9 * k, font: fett, color: tief });
      karten.forEach(({ n, zeilen, bild, hoehe }, j) => {
        const x = W + 16 * k;
        const o = oben[j];
        page.drawRectangle({ x, y: o - hoehe, width: breite, height: hoehe, color: rgb(1, 0.953, 0.878), borderColor: rgb(0.95, 0.75, 0.55), borderWidth: 0.6 * k });
        page.drawText(String(j + 1), { x: x + innen, y: o - innen - groesse, size: groesse * 0.85, font: fett, color: tief });
        if (bild) page.drawImage(bild.png, { x: x + einzug, y: o - innen - bild.hoehe, width: textBreite, height: bild.hoehe });
        else zeilen.forEach((z, l) => z && page.drawText(z, { x: x + einzug, y: o - innen - groesse - l * zeile, size: groesse, font, color: tinte }));
        // kleine Markierung am Seitenrand, wo die Notiz gesetzt wurde
        const v = H - n.y * H;
        page.drawLine({ start: { x: W - 6 * k, y: v }, end: { x: W + 10 * k, y: v }, thickness: 1.2 * k, color: orange });
      });
    }
    page.pushOperators(popGraphicsState());
  }
  return pdf.save();
}
