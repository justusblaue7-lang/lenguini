/**
 * „Beide zusammen“: zwei Fassungen derselben Arbeit, auf zwei Geräten entstanden, zu einer machen.
 * Dabei geht nichts verloren – im Zweifel steht etwas doppelt da, und die lernende Person räumt auf.
 */
import { contentBox, isEdge, isNode, isStroke, uid, type BoardItem } from "@/components/situation-rooms/whiteboard/model";
import type { Annotations, Note } from "../situation-rooms/pdf-annotate";
import type { RecallState } from "../situation-rooms/store";
import type { Book, VerlagState } from "../situation-rooms/verlag";

/** Sätze und Zeilen, jeweils mit dem Leerraum danach */
const saetze = (s: string) => s.match(/[^.!?…\n]*(?:[.!?…]+["'”“»)\]]*\s*|\n\s*)|[^.!?…\n]+$/g) ?? [];

/** Gemeinsame Sätze einmal, alle anderen an ihrer Stelle: erst die von hier, dann die vom anderen Gerät */
export function texteVereinen(hier: string, andere: string): string {
  const a = saetze(hier.trimEnd());
  const b = saetze(andere.trimEnd());
  if (a.length * b.length > 4e6) return `${hier.trimEnd()}\n\n${andere.trim()}`; // zu viel zum Vergleichen
  const gleich = (i: number, j: number) => a[i].trim() === b[j].trim();
  // Länge der längsten gemeinsamen Folge ab (i, j)
  const l = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) l[i][j] = gleich(i, j) ? l[i + 1][j + 1] + 1 : Math.max(l[i + 1][j], l[i][j + 1]);
  let out = "";
  const dazu = (s: string) => {
    if (s.trim() || s.includes("\n")) out += out && !/\s$/.test(out) ? ` ${s}` : s;
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && gleich(i, j)) {
      dazu(a[i].length >= b[j].length ? a[i] : b[j]);
      i++;
      j++;
    } else if (i < a.length && (j >= b.length || l[i + 1][j] >= l[i][j + 1])) dazu(a[i++]);
    else dazu(b[j++]);
  }
  return out.trimEnd();
}

/**
 * Alles aus beiden Whiteboards. Gehen sie auf denselben Stand zurück, bleibt jedes Element an seinem
 * Platz; wurde ein Zettel auf beiden Geräten verschieden beschriftet, steht der andere daneben. Haben
 * sie nichts gemeinsam (auf jedem Gerät neu begonnen), kommt das andere rechts neben dieses.
 */
export function whiteboardsVereinen(hier: BoardItem[], andere: BoardItem[]): BoardItem[] {
  const out = new Map(hier.map((i) => [i.id, i]));
  if (!andere.some((i) => out.has(i.id))) {
    const a = contentBox({ v: 1, items: hier });
    const b = contentBox({ v: 1, items: andere });
    if (!a || !b) return hier.length ? hier : andere;
    const dx = a.x + a.w + 160 - b.x;
    const dy = a.y - b.y;
    return [...hier, ...andere.map((i) => (isNode(i) ? { ...i, x: i.x + dx, y: i.y + dy } : isStroke(i) ? { ...i, pts: i.pts.map((v, k) => v + (k % 2 ? dy : dx)) } : i))];
  }
  const daneben: BoardItem[] = [];
  for (const i of andere) {
    const m = out.get(i.id);
    if (!m) out.set(i.id, i);
    else if (isNode(m) && isNode(i) && i.text.trim() && i.text.trim() !== m.text.trim()) {
      if (m.text.trim()) daneben.push({ ...i, id: uid(), x: m.x + m.w + 24, y: m.y, topic: undefined });
      else out.set(i.id, { ...m, text: i.text, h: Math.max(m.h, i.h) });
    } else if (isEdge(m) && isEdge(i) && i.label?.trim() && i.label.trim() !== m.label?.trim()) out.set(i.id, { ...m, label: m.label?.trim() ? `${m.label.trim()} / ${i.label.trim()}` : i.label });
  }
  return [...out.values(), ...daneben];
}

/** Wortkarten: angeklickte Wörter und eigene Karten von beiden Geräten; bei der Einschätzung gilt die von hier */
export function wortkartenVereinen(hier: RecallState, andere: RecallState): RecallState {
  const words = new Map([...(andere.words ?? []), ...(hier.words ?? [])].map((w) => [`${w.lang}/${w.key}`, w]));
  const cards = new Map([...(andere.cards ?? []), ...(hier.cards ?? [])].map((c) => [c.id, c]));
  const nachZeit = <T extends { at: number }>(x: Iterable<T>) => [...x].sort((a, b) => a.at - b.at);
  return { words: nachZeit(words.values()), cards: nachZeit(cards.values()), marks: { ...andere.marks, ...hier.marks } };
}

/** Markierungen und Randnotizen eines Textes; wurde eine Notiz auf beiden Geräten geändert, bleiben beide stehen */
export function markierungenVereinen(hier: Annotations, andere: Annotations): Annotations {
  const highlights = new Map([...(andere.highlights ?? []), ...(hier.highlights ?? [])].map((h) => [h.id, h]));
  const notes: Note[] = [...(hier.notes ?? [])];
  for (const n of andere.notes ?? []) {
    const m = notes.find((x) => x.id === n.id);
    if (!m) notes.push(n);
    else if (n.text.trim() && n.text.trim() !== m.text.trim()) notes.push({ ...n, id: uid(), y: Math.min(0.97, n.y + 0.03) });
  }
  return { highlights: [...highlights.values()], notes };
}

/**
 * Manuskripte bei Legerio mit ihren Mindmaps (Browserschlüssel → Inhalt): Was auf beiden Geräten
 * verschieden weiterging, steht danach zweimal in der Liste. `karten` nennt die Schlüssel der Mindmaps
 * eines Manuskripts.
 */
export function manuskripteVereinen(hier: Record<string, string>, andere: Record<string, string>, key: string, karten: (id: string) => string[]): Record<string, string> {
  const a = JSON.parse(hier[key]) as VerlagState;
  const b = JSON.parse(andere[key]) as VerlagState;
  const out = { ...hier };
  const books = [...a.books];
  for (const m of b.books) {
    const x = a.books.find((y) => y.id === m.id);
    if (x && JSON.stringify(x) === JSON.stringify(m) && karten(m.id).every((k) => hier[k] === andere[k])) continue;
    const id = x ? uid() : m.id;
    books.push(x ? { ...m, id, title: m.title.trim() ? `${m.title.trim()} (2)` : "" } : m);
    karten(m.id).forEach((k, i) => {
      if (andere[k]) out[karten(id)[i]] = andere[k];
    });
  }
  // ein leeres Manuskript entsteht auf jedem Gerät beim ersten Öffnen
  const leer = (m: Book) => ![m.title, m.author, m.blurb, m.scene].some((s) => s?.trim()) && !karten(m.id).some((k) => out[k]);
  const voll = books.filter((m) => !leer(m));
  const liste = voll.length ? voll : books.slice(0, 1);
  out[key] = JSON.stringify({ ...a, books: liste, current: liste.some((m) => m.id === a.current) ? a.current : liste[0].id } satisfies VerlagState);
  return out;
}
