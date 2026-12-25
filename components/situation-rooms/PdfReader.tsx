"use client";

import { fillRoom } from "@/lib/situation-rooms/room-i18n";
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { ShelfDoc } from "./ShelfPanel";
import { annKey, loadAnn, type Annotations, type Highlight, type Note } from "@/lib/situation-rooms/pdf-annotate";
import { ladePdfjs, oeffnePdf } from "@/lib/situation-rooms/pdfjs";
import { DownloadButton } from "./DownloadButton";

/**
 * Ein Text aus dem Bücherregal, direkt im Situation Room gelesen und bearbeitet – mit genau zwei
 * Werkzeugen:
 *   Markieren – Text auswählen, er wird markiert (Klick auf eine Markierung entfernt sie);
 *               auf Touch-Geräten über den Knopf „Markieren“, der bei einer Auswahl erscheint.
 *               Scans und Fotos haben keinen Text: Dort zieht man den Marker über die Stelle.
 *   Notiz     – auf eine Stelle der Seite klicken: am Rand entsteht eine Notiz auf dieser Höhe.
 * Seiten werden mit pdf.js gerendert (Bild + unsichtbare Textebene zum Auswählen), erst wenn sie
 * in die Nähe kommen; entfernte geben ihren Speicher wieder frei (iPads haben wenig davon).
 * Markierungen und Notizen bleiben je Text im Browser gespeichert.
 */

type Tool = "mark" | "note";

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const HL = "rgba(246,161,96,0.5)";

type Rechteck = Highlight["rects"][number];
/** Markerstrich auf einem Scan (Anteile der Seite): so hoch wie eine Zeile, beim Ziehen über mehrere Zeilen höher */
function strich([x0, y0]: [number, number], [x1, y1]: [number, number], ratio: number): Rechteck {
  const zeile = 0.026 * Math.min(1, 1 / ratio); // gut 5 mm auf A4
  const halten = (v: number) => Math.min(1, Math.max(0, v));
  const x = halten(Math.min(x0, x1));
  const y = halten(Math.min(y0, y1) - zeile / 2);
  return [x, y, halten(Math.max(x0, x1)) - x, halten(Math.max(y0, y1) + zeile / 2) - y];
}

/** Rechtecke einer Zeile zusammenfassen (pdf.js liefert je Textstück ein Rechteck) */
function mergeRects(rs: [number, number, number, number][]) {
  const sorted = [...rs].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const out: [number, number, number, number][] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && Math.abs(last[1] - r[1]) < 0.004 && Math.abs(last[3] - r[3]) < 0.006 && r[0] <= last[0] + last[2] + 0.01) {
      const x1 = Math.max(last[0] + last[2], r[0] + r[2]);
      last[0] = Math.min(last[0], r[0]);
      last[2] = x1 - last[0];
    } else out.push([...r]);
  }
  return out;
}

const TEXT_LAYER_CSS = `
.sr-tl { position: absolute; inset: 0; overflow: clip; line-height: 1; text-align: initial; opacity: 1; z-index: 2; -webkit-text-size-adjust: none; text-size-adjust: none; forced-color-adjust: none; transform-origin: 0 0; --min-font-size: 1; --text-scale-factor: calc(var(--total-scale-factor) * var(--min-font-size)); --min-font-size-inv: calc(1 / var(--min-font-size)); }
.sr-tl :is(span, br) { color: transparent; position: absolute; white-space: pre; cursor: text; transform-origin: 0% 0%; user-select: text; -webkit-user-select: text; }
.sr-tl > :not(.markedContent), .sr-tl .markedContent span:not(.markedContent) { z-index: 1; --font-height: 0; font-size: calc(var(--text-scale-factor) * var(--font-height)); --scale-x: 1; --rotate: 0deg; transform: rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv)); }
.sr-tl .markedContent { display: contents; }
.sr-tl ::selection { background: rgba(242,106,33,0.32); color: transparent; }
.sr-tl[data-main-rotation="90"] { transform: rotate(90deg) translateY(-100%); }
.sr-tl[data-main-rotation="180"] { transform: rotate(180deg) translate(-100%, -100%); }
.sr-tl[data-main-rotation="270"] { transform: rotate(270deg) translateX(-100%); }
.sr-tl .endOfContent { display: block; position: absolute; inset: 100% 0 0; z-index: 0; cursor: default; user-select: none; }
.sr-reader-note { field-sizing: content; }
`;

export function PdfReader({ doc, t, onClose, eingebettet = false }: { doc: ShelfDoc; t: (de: string, en: string) => string; onClose: () => void; /** Projektmodus: im linken Feld statt über allem */ eingebettet?: boolean }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState(false);
  const [tool, setTool] = useState<Tool>("mark");
  const [ann, setAnn] = useState<Annotations>(() => (typeof window === "undefined" ? { highlights: [], notes: [] } : loadAnn(doc.id)));
  const [active, setActive] = useState<string | null>(null);
  const [hasSel, setHasSel] = useState(false);
  const [width, setWidth] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  /** Scan oder Foto: mindestens eine Seite ohne auswählbaren Text */
  const [scan, setScan] = useState(false);
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const [wide, setWide] = useState(true);

  // Speichern
  useEffect(() => {
    try {
      window.localStorage.setItem(annKey(doc.id), JSON.stringify(ann));
    } catch {
      // Speicher voll/gesperrt
    }
  }, [ann, doc.id]);

  // PDF laden
  useEffect(() => {
    let alive = true;
    let task: { promise: Promise<PDFDocumentProxy>; destroy(): Promise<void> } | null = null;
    (async () => {
      try {
        const neu = await oeffnePdf({ url: doc.url });
        if (!alive) return void neu.destroy(); // schon wieder zu
        task = neu;
        const loaded = await neu.promise;
        if (alive) setPdf(loaded);
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => {
      alive = false;
      void task?.destroy();
    };
  }, [doc.url]);

  // Seitenbreite: Platz minus Notizrand (Desktop/Tablet) bzw. volle Breite (Handy)
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const isWide = w >= 760;
      setWide(isWide);
      setWidth(Math.round(Math.min(isWide ? 880 : 760, isWide ? w - 64 - 272 : w - 24)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Escape schließt (oder beendet die Bearbeitung einer Notiz)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      const el = e.target as HTMLElement | null;
      if (el?.tagName === "TEXTAREA") return el.blur();
      if (active) return setActive(null);
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active, onClose]);

  // Auswahl verfolgen (für den Knopf „Markieren“ auf Touch-Geräten)
  useEffect(() => {
    const on = () => {
      const s = window.getSelection();
      setHasSel(!!s && !s.isCollapsed && !!scrollRef.current?.contains(s.anchorNode));
    };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);

  /** Die aktuelle Auswahl als Markierung speichern */
  const markSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return false;
    const byPage = new Map<number, [number, number, number, number][]>();
    for (let i = 0; i < sel.rangeCount; i++) {
      for (const r of Array.from(sel.getRangeAt(i).getClientRects())) {
        if (r.width < 1 || r.height < 1) continue;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        for (const [n, el] of pageRefs.current) {
          const p = el.getBoundingClientRect();
          if (cx < p.left || cx > p.right || cy < p.top || cy > p.bottom) continue;
          const list = byPage.get(n) ?? [];
          list.push([(r.left - p.left) / p.width, (r.top - p.top) / p.height, r.width / p.width, r.height / p.height]);
          byPage.set(n, list);
          break;
        }
      }
    }
    sel.removeAllRanges();
    if (!byPage.size) return false;
    const add: Highlight[] = [...byPage].map(([page, rects]) => ({ id: uid(), page, rects: mergeRects(rects) }));
    setAnn((a) => ({ ...a, highlights: [...a.highlights, ...add] }));
    return true;
  }, []);

  /** Maus/Stift loslassen auf einer Seite: markieren, Markierung entfernen oder Notiz anlegen */
  const onPageUp = (page: number, e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-note]")) return;
    const el = pageRefs.current.get(page);
    if (!el) return;
    const p = el.getBoundingClientRect();
    const x = (e.clientX - p.left) / p.width;
    const y = (e.clientY - p.top) / p.height;
    if (tool === "mark") {
      if (e.pointerType !== "touch" && markSelection()) return;
      // Klick ohne Auswahl auf eine Markierung: entfernen
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;
      const hit = ann.highlights.find((h) => h.page === page && h.rects.some(([rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry - 0.004 && y <= ry + rh + 0.004));
      if (hit) setAnn((a) => ({ ...a, highlights: a.highlights.filter((h) => h.id !== hit.id) }));
      return;
    }
    // Notiz
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    const n: Note = { id: uid(), page, y: Math.min(0.97, Math.max(0.01, y)), text: "" };
    setAnn((a) => ({ ...a, notes: [...a.notes, n] }));
    setActive(n.id);
  };

  const zieheStrich = (page: number, rect: Rechteck) => setAnn((a) => ({ ...a, highlights: [...a.highlights, { id: uid(), page, rects: [rect] }] }));

  const pages = useMemo(() => (pdf ? Array.from({ length: pdf.numPages }, (_, i) => i + 1) : []), [pdf]);
  const name = doc.name.replace(/\.pdf$/i, "");
  const counts = `${ann.highlights.length} ${t(ann.highlights.length === 1 ? "Markierung" : "Markierungen", ann.highlights.length === 1 ? "highlight" : "highlights")} · ${ann.notes.length} ${t(ann.notes.length === 1 ? "Notiz" : "Notizen", ann.notes.length === 1 ? "note" : "notes")}`;

  return (
    <div role={eingebettet ? "region" : "dialog"} aria-modal={eingebettet ? undefined : true} aria-label={name} className={`${eingebettet ? "absolute inset-0 z-[5]" : "fixed inset-0 z-[130]"} flex flex-col bg-[#EFE8DE] text-[#1C120C]`}>
      <style>{TEXT_LAYER_CSS}</style>
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C120C]/8 bg-[#FFFBF6]/95 px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="flex h-10 w-8 shrink-0 items-end justify-center rounded-[3px] bg-[#FFF1E6] pb-1 text-[0.55rem] font-bold tracking-wider text-[#C65220] ring-1 ring-[#F26A21]/25">
            PDF
          </span>
          <div className="min-w-0">
            <p className="text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Bücherregal", "Bookshelf")}</p>
            <p className="max-w-[22rem] truncate text-[0.95rem] font-semibold leading-tight max-sm:max-w-[11rem]">{name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-[#1C120C]/8" role="radiogroup" aria-label={t("Werkzeug", "Tool")}>
            {(
              [
                ["mark", t("Markieren", "Highlight"), "M4 20h6M14.5 4.5l5 5L10 19H5v-5z"],
                ["note", t("Notiz", "Note"), "M5 4.5h14v11l-4.5 4H5zM14.5 19.5v-4h4.5M8.5 9h7M8.5 12.5h4"],
              ] as [Tool, string, string][]
            ).map(([id, label, d]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={tool === id}
                onClick={() => setTool(id)}
                className={`flex h-9 items-center gap-1.5 rounded-xl px-3 text-[0.82rem] font-semibold transition-colors ${tool === id ? "bg-[#F26A21] text-white" : "text-[#1C120C]/70 hover:bg-[#1C120C]/6"}`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d={d} />
                </svg>
                {label}
              </button>
            ))}
          </div>
          <DownloadButton doc={doc} t={t} className="h-11 w-11 rounded-xl bg-white shadow-sm ring-1 ring-[#1C120C]/8" />
          <button type="button" onClick={onClose} className="h-11 rounded-xl bg-[#1C120C] px-4 text-[0.88rem] font-semibold text-white hover:bg-[#3a2a20]">
            {eingebettet ? t("Zum Regal", "Back to the shelf") : t("Fertig", "Done")}
          </button>
        </div>
      </div>
      <p className="bg-[#FFFBF6]/80 px-4 py-1.5 text-center text-[0.74rem] text-[#1C120C]/55">
        {tool === "mark"
          ? scan
            ? t("Über die Stelle ziehen: markieren · Markierung antippen: entfernen", "Drag across the passage: highlight · tap a highlight: remove")
            : touch
            ? t("Text auswählen und „Markieren“ tippen · Markierung antippen: entfernen", "Select text and tap “Highlight” · tap a highlight: remove")
            : t("Text auswählen: markieren · Klick auf eine Markierung: entfernen", "Select text: highlight · click a highlight: remove")
          : t("Auf eine Stelle tippen: Notiz am Rand", "Tap a spot: note in the margin")}
        <span className="ml-2 text-[#C65220]">{counts}</span>
      </p>

      {/* Seiten */}
      <div ref={scrollRef} className="relative flex-1 overflow-y-auto overscroll-contain">
        {error && <p className="mx-auto mt-16 max-w-sm rounded-xl bg-white px-4 py-3 text-center text-[0.9rem] text-[#7A2E0E] ring-1 ring-[#C65220]/20">{t("Der Text konnte nicht geladen werden.", "The text couldn’t be loaded.")}</p>}
        {!pdf && !error && <p className="mt-16 text-center text-[0.9rem] text-[#1C120C]/50">{t("Text wird geladen …", "Loading the text …")}</p>}
        {pdf && width > 0 && (
          <div className="flex flex-col items-center gap-6 px-3 py-6 sm:px-8">
            {pages.map((n) => (
              <div key={n} className="flex items-start gap-6">
                <PdfPage
                  pdf={pdf}
                  n={n}
                  width={width}
                  tool={tool}
                  highlights={ann.highlights.filter((h) => h.page === n)}
                  notes={wide ? [] : ann.notes.filter((x) => x.page === n)}
                  active={active}
                  setActive={setActive}
                  onNote={(id, text) => setAnn((a) => ({ ...a, notes: a.notes.map((x) => (x.id === id ? { ...x, text } : x)) }))}
                  onDeleteNote={(id) => setAnn((a) => ({ ...a, notes: a.notes.filter((x) => x.id !== id) }))}
                  pageRef={(el) => {
                    if (el) pageRefs.current.set(n, el);
                    else pageRefs.current.delete(n);
                  }}
                  onUp={(e) => onPageUp(n, e)}
                  onStrich={(rect) => zieheStrich(n, rect)}
                  onScan={() => setScan(true)}
                  rollen={scrollRef}
                  t={t}
                />
                {wide && (
                  <Margin
                    notes={ann.notes.filter((x) => x.page === n)}
                    active={active}
                    setActive={setActive}
                    onNote={(id, text) => setAnn((a) => ({ ...a, notes: a.notes.map((x) => (x.id === id ? { ...x, text } : x)) }))}
                    onDelete={(id) => setAnn((a) => ({ ...a, notes: a.notes.filter((x) => x.id !== id) }))}
                    t={t}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Touch: Auswahl markieren */}
      {hasSel && (touch || tool === "note") && (
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => markSelection()}
          className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-[2px] bg-[#F26A21] px-5 py-3 text-[0.9rem] font-semibold text-white"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 20h6M14.5 4.5l5 5L10 19H5v-5z" />
          </svg>
          {t("Markieren", "Highlight")}
        </button>
      )}
    </div>
  );
}

/** Notizrand neben einer Seite (Desktop/Tablet): Notizen auf der Höhe ihrer Stelle, ohne Überlappen */
function Margin({ notes, active, setActive, onNote, onDelete, t }: { notes: Note[]; active: string | null; setActive: (id: string | null) => void; onNote: (id: string, text: string) => void; onDelete: (id: string) => void; t: (de: string, en: string) => string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setH(el.clientHeight);
      const next: Record<string, number> = {};
      el.querySelectorAll<HTMLElement>("[data-note-id]").forEach((c) => (next[c.dataset.noteId!] = c.offsetHeight));
      setSizes((s) => (JSON.stringify(s) === JSON.stringify(next) ? s : next));
    });
    ro.observe(el);
    el.querySelectorAll("[data-note-id]").forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  }, [notes.length]);
  // jede Notiz auf der Höhe ihrer Stelle; folgen zwei dicht aufeinander, rückt die zweite nach unten
  const sorted = [...notes].sort((a, b) => a.y - b.y);
  const tops = sorted.reduce<number[]>((acc, n, i) => {
    const prev = i ? acc[i - 1] + (sizes[sorted[i - 1].id] ?? 72) + 8 : 0;
    acc.push(Math.max(n.y * h - 14, prev));
    return acc;
  }, []);
  return (
    <div ref={ref} className="relative w-[16rem] shrink-0 self-stretch" aria-label={t("Notizen am Rand", "Margin notes")}>
      {sorted.map((n, i) => (
        <div key={n.id} data-note-id={n.id} className="absolute inset-x-0" style={{ top: tops[i] }}>
          <NoteCard note={n} index={i} active={active === n.id} onFocus={() => setActive(n.id)} onBlur={() => setActive(null)} onChange={(v) => onNote(n.id, v)} onDelete={() => onDelete(n.id)} t={t} />
        </div>
      ))}
    </div>
  );
}

function NoteCard({ note, active, onFocus, onBlur, onChange, onDelete, t, index }: { note: Note; index: number; active: boolean; onFocus: () => void; onBlur: () => void; onChange: (v: string) => void; onDelete: () => void; t: (de: string, en: string) => string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (active) ref.current?.focus({ preventScroll: true });
  }, [active]);
  return (
    <div data-note className={`group relative rounded-xl bg-[#FFF6D6] px-3 pb-2 pt-2.5 ring-1 transition ${active ? "ring-[#F26A21]" : "ring-[#E9C46A]/50"}`}>
      <span aria-hidden="true" className="absolute -left-[1.6rem] top-3 h-px w-[1.4rem] bg-[#F26A21]/60" />
      <span aria-hidden="true" className="absolute -left-[1.85rem] top-[0.6rem] h-2 w-2 rounded-[2px] bg-[#F26A21]" />
      <textarea
        ref={ref}
        value={note.text}
        rows={2}
        onFocus={onFocus}
        onBlur={() => {
          onBlur();
          if (!note.text.trim()) onDelete();
        }}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("Notiz …", "Note …")}
        aria-label={fillRoom(t("Notiz {n}", "Note {n}"), { n: index + 1 })}
        className="sr-reader-note block min-h-[2.6rem] w-full resize-none bg-transparent text-[0.86rem] leading-snug text-[#3A2216] outline-none placeholder:text-[#3A2216]/40"
      />
      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onDelete} className="absolute right-1.5 top-1 rounded-[2px] px-1 text-[0.95rem] leading-none text-[#3A2216]/0 transition-colors hover:text-[#3A2216] group-hover:text-[#3A2216]/40" aria-label={t("Notiz löschen", "Delete note")}>
        ×
      </button>
    </div>
  );
}

/** Eine Seite: Bild (Canvas), unsichtbare Textebene, Markierungen; auf dem Handy Notiz-Fähnchen */
function PdfPage({
  pdf,
  n,
  width,
  tool,
  highlights,
  notes,
  active,
  setActive,
  onNote,
  onDeleteNote,
  pageRef,
  onUp,
  onStrich,
  onScan,
  rollen,
  t,
}: {
  pdf: PDFDocumentProxy;
  n: number;
  width: number;
  tool: Tool;
  highlights: Highlight[];
  notes: Note[];
  active: string | null;
  setActive: (id: string | null) => void;
  onNote: (id: string, text: string) => void;
  onDeleteNote: (id: string) => void;
  pageRef: (el: HTMLDivElement | null) => void;
  onUp: (e: React.PointerEvent<HTMLDivElement>) => void;
  /** Markerstrich auf einer Seite ohne Text */
  onStrich: (rect: Rechteck) => void;
  /** Diese Seite hat keinen auswählbaren Text */
  onScan: () => void;
  /** Der rollende Bereich mit allen Seiten */
  rollen: React.RefObject<HTMLDivElement | null>;
  t: (de: string, en: string) => string;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(1.4142);
  const [near, setNear] = useState(n <= 2);
  const [ohneText, setOhneText] = useState(false);
  const [fehler, setFehler] = useState(false);

  // Seitenformat früh kennen (Platzhalter in richtiger Höhe)
  useEffect(() => {
    let alive = true;
    pdf.getPage(n).then(
      (p) => {
        const v = p.getViewport({ scale: 1 });
        if (alive) setRatio(v.height / v.width);
      },
      () => {}, // zeigt sich unten beim Zeichnen
    );
    return () => {
      alive = false;
    };
  }, [pdf, n]);

  // gezeichnet wird, was in der Nähe ist
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => setNear(es[es.length - 1].isIntersecting), { root: rollen.current, rootMargin: "1200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [rollen]);

  const scanMelden = useEffectEvent(onScan);
  useEffect(() => {
    const canvas = canvasRef.current;
    const text = textRef.current;
    if (!near || !canvas || !text) return;
    let alive = true;
    let page: PDFPageProxy | null = null;
    let task: { cancel(): void } | null = null;
    let layer: { cancel(): void } | null = null;
    (async () => {
      const [{ TextLayer }, seite] = await Promise.all([ladePdfjs(), pdf.getPage(n)]);
      if (!alive) return;
      page = seite;
      const base = seite.getViewport({ scale: 1 });
      const scale = width / base.width;
      const viewport = seite.getViewport({ scale });
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      const rt = seite.render({ canvas, viewport, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
      task = rt;
      text.replaceChildren();
      text.style.setProperty("--total-scale-factor", String(scale));
      text.style.setProperty("--scale-factor", String(scale));
      text.style.setProperty("--scale-round-x", "1px");
      text.style.setProperty("--scale-round-y", "1px");
      const tl = new TextLayer({ textContentSource: seite.streamTextContent(), container: text, viewport });
      layer = tl;
      // Maße der ungedrehten Seite; pdf.js setzt sie mit round(), das Chrome erst ab 125 kennt
      const quer = viewport.rotation % 180 !== 0;
      text.style.width = `${quer ? viewport.height : viewport.width}px`;
      text.style.height = `${quer ? viewport.width : viewport.height}px`;
      const gelesen = tl.render().then(
        () => {
          // ein Stempel der Scan-App oder eine Seitenzahl macht aus einem Bild noch keinen Text
          const leer = (text.textContent?.replace(/\s+/g, "").length ?? 0) < 40;
          if (!alive) return;
          setOhneText(leer);
          if (leer) scanMelden();
        },
        () => {}, // ohne Textebene bleibt die Seite lesbar
      );
      await rt.promise;
      await gelesen;
      if (alive) setFehler(false);
    })().catch(() => alive && setFehler(true));
    return () => {
      alive = false;
      task?.cancel();
      layer?.cancel();
      // Speicher sofort zurückgeben: Safari erlaubt allen Zeichenflächen zusammen nur wenige hundert MB
      text.replaceChildren();
      canvas.width = canvas.height = 0;
      page?.cleanup();
    };
  }, [near, pdf, n, width]);

  // Scan: den Marker über die Stelle ziehen
  const ziehbar = tool === "mark" && ohneText;
  const start = useRef<[number, number] | null>(null);
  const [zug, setZug] = useState<Rechteck | null>(null);
  const punkt = (e: React.PointerEvent<HTMLDivElement>): [number, number] => {
    const p = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - p.left) / p.width, (e.clientY - p.top) / p.height];
  };
  const abbrechen = () => {
    start.current = null;
    setZug(null);
  };

  return (
    <div
      ref={(el) => {
        boxRef.current = el;
        pageRef(el);
      }}
      onPointerDown={(e) => {
        if (!ziehbar || !e.isPrimary || e.button !== 0 || (e.target as HTMLElement).closest("[data-note]")) return;
        start.current = punkt(e);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!start.current || !e.isPrimary) return;
        const hier = punkt(e);
        // ein Antippen mit leichtem Zittern ist kein Strich
        if (zug || Math.abs(hier[0] - start.current[0]) > 0.012) setZug(strich(start.current, hier, ratio));
      }}
      onPointerCancel={abbrechen}
      onPointerUp={(e) => {
        if (zug) onStrich(zug);
        else onUp(e);
        abbrechen();
      }}
      className={`relative shrink-0 bg-white ${tool === "note" ? "cursor-copy" : ziehbar ? "cursor-crosshair select-none" : ""}`}
      // quer wischen markiert, senkrecht wischen blättert weiter
      style={{ width, height: Math.round(width * ratio), touchAction: ziehbar ? "pan-y pinch-zoom" : undefined }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {/* Markierungen unter der Textebene, über dem Bild */}
      <div className="pointer-events-none absolute inset-0 z-[1]" aria-hidden="true">
        {(zug ? [...highlights, { id: "zug", page: n, rects: [zug] }] : highlights).flatMap((h) =>
          h.rects.map(([x, y, w, hh], i) => <span key={`${h.id}-${i}`} className="absolute rounded-[2px] mix-blend-multiply" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${hh * 100}%`, background: HL }} />),
        )}
      </div>
      <div ref={textRef} className="sr-tl" />
      {fehler && (
        <p className="absolute inset-x-4 top-16 z-[2] mx-auto max-w-sm rounded-xl bg-[#FFF4EA] px-4 py-3 text-center text-[0.9rem] text-[#7A2E0E] ring-1 ring-[#C65220]/20">
          {t("Diese Seite lässt sich hier nicht anzeigen. Lade den Text oben rechts herunter.", "This page can’t be displayed here. Download the text at the top right.")}
        </p>
      )}
      {/* Handy: Notizen als Fähnchen am rechten Rand, aufgeklappt als Karte */}
      {notes.map((x, i) => (
        <div key={x.id} data-note className="absolute right-1 z-[3]" style={{ top: `${x.y * 100}%` }}>
          {active === x.id ? (
            <div className="w-[min(16rem,80vw)] -translate-y-1/2">
              <NoteCard note={x} index={i} active onFocus={() => setActive(x.id)} onBlur={() => setActive(null)} onChange={(v) => onNote(x.id, v)} onDelete={() => onDeleteNote(x.id)} t={t} />
            </div>
          ) : (
            <button type="button" onClick={() => setActive(x.id)} className="flex h-7 -translate-y-1/2 items-center gap-1 rounded-[2px] bg-[#FFF6D6] px-2 text-[0.72rem] font-semibold text-[#7A2E0E] shadow ring-1 ring-[#F26A21]/50" aria-label={fillRoom(t("Notiz {n} öffnen", "Open note {n}"), { n: i + 1 })}>
              ✎ {i + 1}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
