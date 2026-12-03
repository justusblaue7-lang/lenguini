/**
 * Markierungen und Randnotizen der Texte aus dem Bücherregal (PdfReader) – gespeichert je Text im
 * Browser – und der Download des PDFs mit allem, was darin markiert und notiert wurde:
 * Markierungen liegen als orange Flächen auf dem Text, die Notizen stehen auf einem Rand rechts
 * neben der Seite, auf der Höhe, an der sie gesetzt wurden (wie im Reader). Ohne Markierungen und
 * Notizen wird das Original geladen.
 */

export interface Highlight {
  id: string;
  /** Seite, ab 1 */
  page: number;
  /** Rechtecke in Anteilen der Seite, von oben links: x, y, Breite, Höhe */
  rects: [number, number, number, number][];
}
export interface Note {
  id: string;
  page: number;
  /** Höhe in Anteilen der Seite, von oben */
  y: number;
  text: string;
}
export interface Annotations {
  highlights: Highlight[];
  notes: Note[];
}

export const annKey = (id: string) => `lenguini-sr-pdf-${id}`;

export function loadAnn(id: string): Annotations {
  try {
    const raw = window.localStorage.getItem(annKey(id));
    if (raw) {
      const a = JSON.parse(raw) as Annotations;
      return { highlights: a.highlights ?? [], notes: a.notes ?? [] };
    }
  } catch {
    // gesperrt oder kaputt
  }
  return { highlights: [], notes: [] };
}

const fileName = (name: string, annotated: boolean) => {
  const base = name.replace(/\.pdf$/i, "");
  return annotated ? `${base} – mit Notizen.pdf` : `${base}.pdf`;
};

function save(bytes: ArrayBuffer | Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Lädt den Text herunter – mit den eigenen Markierungen und Notizen, falls es welche gibt. */
export async function downloadAnnotated(doc: { id: string; name: string }) {
  const res = await fetch(`/api/shelf/file/${doc.id}`);
  if (!res.ok) throw new Error(`download ${res.status}`);
  const bytes = await res.arrayBuffer();
  const ann = loadAnn(doc.id);
  const notes = ann.notes.filter((n) => n.text.trim());
  if (!ann.highlights.length && !notes.length) return save(bytes, fileName(doc.name, false));

  const { PDFDocument, StandardFonts, BlendMode, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pages = pdf.getPages();
  const orange = rgb(0.965, 0.631, 0.376);
  const ink = rgb(0.11, 0.07, 0.05);

  // Nur Zeichen, die die Standardschrift kennt (sonst Fragezeichen)
  const clean = (s: string) =>
    [...s.replace(/\s+/g, " ")]
      .map((ch) => {
        try {
          font.encodeText(ch);
          return ch;
        } catch {
          return "?";
        }
      })
      .join("");
  const wrapText = (s: string, size: number, max: number) => {
    const out: string[] = [];
    for (const w of clean(s).split(" ")) {
      const last = out[out.length - 1];
      if (last !== undefined && font.widthOfTextAtSize(`${last} ${w}`, size) <= max) out[out.length - 1] = `${last} ${w}`;
      else out.push(w);
    }
    return out;
  };

  pages.forEach((page, i) => {
    const n = i + 1;
    const box = page.getMediaBox();
    const { width: W, height: H } = box;
    const ox = box.x;
    const oy = box.y;

    for (const h of ann.highlights.filter((x) => x.page === n))
      for (const [x, y, w, hh] of h.rects)
        page.drawRectangle({ x: ox + x * W, y: oy + H - (y + hh) * H, width: w * W, height: hh * H, color: orange, opacity: 0.5, blendMode: BlendMode.Multiply });

    const own = notes.filter((x) => x.page === n).sort((a, b) => a.y - b.y);
    if (!own.length) return;
    // Rand rechts neben der Seite für die Notizen
    const M = Math.round(W * 0.42);
    page.setMediaBox(ox, oy, W + M, H);
    page.setCropBox(ox, oy, W + M, H);
    page.drawRectangle({ x: ox + W, y: oy, width: M, height: H, color: rgb(1, 0.984, 0.965) });
    page.drawLine({ start: { x: ox + W, y: oy }, end: { x: ox + W, y: oy + H }, thickness: 0.6, color: rgb(0.95, 0.8, 0.7) });
    page.drawText(clean("Notizen"), { x: ox + W + 16, y: oy + H - 28, size: 9, font: bold, color: rgb(0.78, 0.32, 0.13) });
    const size = Math.max(8, Math.min(10.5, W / 60));
    const lead = size * 1.32;
    const pad = 7;
    const cardW = M - 32;
    let floor = oy + H - 40;
    own.forEach((note, k) => {
      const lines = wrapText(note.text.trim(), size, cardW - pad * 2 - 12);
      const cardH = lines.length * lead + pad * 2;
      const want = oy + H - note.y * H + lead;
      const top = Math.min(want, floor);
      const x = ox + W + 16;
      page.drawRectangle({ x, y: top - cardH, width: cardW, height: cardH, color: rgb(1, 0.953, 0.878), borderColor: rgb(0.95, 0.75, 0.55), borderWidth: 0.6 });
      page.drawText(String(k + 1), { x: x + pad, y: top - pad - size, size: size * 0.85, font: bold, color: rgb(0.78, 0.32, 0.13) });
      lines.forEach((l, j) => page.drawText(l, { x: x + pad + 12, y: top - pad - size - j * lead, size, font, color: ink }));
      // kleine Markierung am Seitenrand, wo die Notiz gesetzt wurde
      page.drawLine({ start: { x: ox + W - 6, y: oy + H - note.y * H }, end: { x: ox + W + 10, y: oy + H - note.y * H }, thickness: 1.2, color: orange });
      floor = top - cardH - 6;
    });
  });

  save(await pdf.save(), fileName(doc.name, true));
}
