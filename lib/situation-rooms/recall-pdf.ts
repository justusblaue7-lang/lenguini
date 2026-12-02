/**
 * Die Recall-Liste eines Raums als PDF (A4, orange und creme): Kopfband mit Raum und Sprache,
 * die Vokabeln als zweispaltige Liste (Deutsch → Zielsprache), darunter die eigenen Fragen mit
 * Antwort. jsPDF wird erst beim Klick geladen.
 */
export interface PdfRow {
  q: string;
  a: string;
}

const ORANGE: [number, number, number] = [242, 106, 33];
const DEEP: [number, number, number] = [198, 82, 32];
const INK: [number, number, number] = [28, 18, 12];
const CREAM: [number, number, number] = [251, 246, 238];
const LINE: [number, number, number] = [240, 222, 205];

// Die Standardschriften der PDF kennen nur Latin-1: typografische Zeichen ersetzen
const clean = (s: string) =>
  s
    .replace(/[’‘]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/ /g, " ");

export async function recallPdf(o: { room: string; letter: string; langName: string; fromName: string; words: PdfRow[]; cards: PdfRow[]; filename: string }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const H = 297;
  const M = 18;
  let page = 1;

  const background = () => {
    doc.setFillColor(...CREAM);
    doc.rect(0, 0, W, H, "F");
  };
  const footer = () => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...DEEP);
    doc.text("LENGUINI · SITUATION ROOMS · RECALL", M, H - 10);
    doc.text(String(page), W - M, H - 10, { align: "right" });
  };
  const newPage = () => {
    footer();
    doc.addPage();
    page++;
    background();
    return 22;
  };

  background();
  // Kopfband
  doc.setFillColor(...ORANGE);
  doc.rect(0, 0, W, 46, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setCharSpace(0.9);
  doc.text(clean(`RECALL · SITUATION ROOM ${o.letter}`), M, 17);
  doc.setCharSpace(0);
  doc.setFontSize(21);
  doc.text(clean(o.room), M, 29);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text(clean(`${o.fromName} -> ${o.langName}`), M, 38);
  const date = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  doc.setFontSize(9);
  doc.text(date, W - M, 38, { align: "right" });

  let y = 60;
  const colA = M;
  const colB = W / 2 + 2;
  const colW = W / 2 - M - 6;

  const heading = (label: string, count: number) => {
    if (y > H - 40) y = newPage();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setCharSpace(0.7);
    doc.setTextColor(...DEEP);
    doc.text(clean(label.toUpperCase()), M, y);
    doc.text(String(count), W - M, y, { align: "right" });
    doc.setCharSpace(0);
    y += 3;
    doc.setDrawColor(...ORANGE);
    doc.setLineWidth(0.5);
    doc.line(M, y, W - M, y);
    y += 7;
  };

  if (o.words.length) {
    heading(o.langName === o.fromName ? "Vokabeln" : `Vokabeln · ${o.fromName} -> ${o.langName}`, o.words.length);
    o.words.forEach((r, i) => {
      doc.setFontSize(11.5);
      const a = doc.splitTextToSize(clean(r.q), colW) as string[];
      const b = doc.splitTextToSize(clean(r.a), colW) as string[];
      const h = Math.max(a.length, b.length) * 5.2 + 5;
      if (y + h > H - 22) y = newPage();
      if (i % 2 === 0) {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(M - 3, y - 5.2, W - 2 * M + 6, h, 2, 2, "F");
      }
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...INK);
      doc.text(a, colA, y);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...DEEP);
      doc.text(b, colB, y);
      y += h;
    });
    y += 8;
  }

  if (o.cards.length) {
    heading("Eigene Fragen", o.cards.length);
    o.cards.forEach((r) => {
      doc.setFontSize(11.5);
      const q = doc.splitTextToSize(clean(r.q), W - 2 * M - 6) as string[];
      const a = r.a ? (doc.splitTextToSize(clean(r.a), W - 2 * M - 6) as string[]) : [];
      const h = q.length * 5.4 + (a.length ? a.length * 5.2 + 2.5 : 0) + 7;
      if (y + h > H - 22) y = newPage();
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.3);
      doc.roundedRect(M - 3, y - 5.4, W - 2 * M + 6, h - 2, 2, 2, "FD");
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...INK);
      doc.text(q, M, y);
      if (a.length) {
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...DEEP);
        doc.text(a, M, y + q.length * 5.4 + 1.5);
      }
      y += h + 1;
    });
  }

  footer();
  doc.save(o.filename);
}
