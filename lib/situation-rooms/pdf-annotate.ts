/**
 * Markierungen und Randnotizen der Texte aus dem Bücherregal (PdfReader) – gespeichert je Text im
 * Browser – und der Download des PDFs mit allem, was darin markiert und notiert wurde
 * (pdf-notizen.ts). Ohne Markierungen und Notizen wird das Original geladen.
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
export async function downloadAnnotated(doc: { id: string; name: string; url: string }, t: (de: string, en: string) => string) {
  const res = await fetch(doc.url);
  if (!res.ok) throw new Error(`download ${res.status}`);
  const bytes = await res.arrayBuffer();
  const name = doc.name.replace(/\.pdf$/i, "");
  const ann = loadAnn(doc.id);
  if (!ann.highlights.length && !ann.notes.some((n) => n.text.trim())) return save(bytes, `${name}.pdf`);
  const { mitNotizen } = await import("./pdf-notizen");
  save(await mitNotizen(bytes, ann, t("Meine Notizen", "My notes")), `${name} – ${t("mit Notizen", "with notes")}.pdf`);
}
