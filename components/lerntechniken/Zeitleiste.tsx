"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useT } from "@/lib/i18n";

/**
 * Eine gemeinsame Zeitleiste für die ganze Stunde (A Feynman → B Situation Room → C Active Recall):
 * links Abspielen/Anhalten, daneben die Leiste mit einem Abschnitt je Aufgabe. Man zieht sie jederzeit
 * vor und zurück (Maus, Finger, Pfeiltasten); unter der Leiste stehen die drei Techniken an ihrem Platz.
 */
export function Zeitleiste({
  pos,
  total,
  segs,
  phases,
  playing,
  canPlay,
  onPlay,
  onSeek,
  onDrag,
}: {
  pos: number;
  total: number;
  /** Aufgaben in der Reihenfolge der Stunde: Beginn und Dauer in ms */
  segs: { start: number; ms: number }[];
  /** die drei Techniken: Name, Kurzform fürs Handy und Beginn in ms */
  phases: { name: string; short: string; start: number }[];
  playing: boolean;
  canPlay: boolean;
  onPlay: () => void;
  onSeek: (ms: number) => void;
  onDrag: (on: boolean) => void;
}) {
  const t = useT();
  const trackRef = useRef<HTMLDivElement>(null);
  const pct = (ms: number) => `${(ms / total) * 100}%`;

  const seekAt = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    onSeek(Math.round(Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * (total - 1)));
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    onDrag(true);
    seekAt(e.clientX);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) seekAt(e.clientX);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    onDrag(false);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 5000 : 1000;
    const to = { ArrowRight: pos + step, ArrowUp: pos + step, ArrowLeft: pos - step, ArrowDown: pos - step, Home: 0, End: total - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onSeek(Math.min(total - 1, Math.max(0, to)));
  };
  const zeit = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

  return (
    <div className="flex items-start gap-3 sm:gap-4">
      {canPlay && (
        <button
          type="button"
          onClick={onPlay}
          aria-label={playing ? t("Anhalten", "Pause") : t("Abspielen", "Play")}
          className="mt-[-0.55rem] flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] bg-[#1C120C] text-white transition hover:bg-[#3A1D12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
        >
          <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
            {playing ? <path d="M5.5 4h3.2v12H5.5zM11.3 4h3.2v12h-3.2z" fill="currentColor" /> : <path d="M6.5 3.8v12.4L16 10z" fill="currentColor" />}
          </svg>
        </button>
      )}

      <div className="min-w-0 flex-1">
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label={t("Zeitleiste der Stunde", "Lesson timeline")}
          aria-valuemin={0}
          aria-valuemax={Math.round(total / 1000)}
          aria-valuenow={Math.round(pos / 1000)}
          aria-valuetext={`${zeit(pos)} / ${zeit(total)}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={key}
          className="group relative h-6 cursor-pointer touch-none select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F26A21]"
        >
          {/* je Aufgabe ein Abschnitt, mit feiner Fuge dazwischen */}
          {segs.map((s, i) => (
            <span key={i} className="absolute top-1/2 h-[3px] -translate-y-1/2 bg-[#1C120C]/12" style={{ left: `calc(${pct(s.start)} + ${i ? 2 : 0}px)`, width: `calc(${pct(s.ms)} - ${i ? 2 : 0}px)` }}>
              <span className="absolute inset-y-0 left-0 bg-[#F26A21]" style={{ width: `${Math.min(1, Math.max(0, (pos - s.start) / s.ms)) * 100}%` }} />
            </span>
          ))}
          {/* Griff */}
          <span
            aria-hidden="true"
            className="absolute top-1/2 h-4 w-[3px] -translate-x-1/2 -translate-y-1/2 bg-[#1C120C] transition-[height] group-hover:h-5"
            style={{ left: pct(pos) }}
          />
        </div>

        {/* die drei Techniken an ihrem Platz in der Stunde */}
        <div className="relative mt-1 h-5 text-[0.75rem] leading-5 text-[#1C120C]/55">
          {phases.map((p) => (
            <button
              key={p.name}
              type="button"
              tabIndex={-1}
              onClick={() => onSeek(p.start)}
              className="absolute top-0 whitespace-nowrap font-serif transition-colors hover:text-[#C4121A]"
              style={{ left: pct(p.start) }}
            >
              <span className="max-sm:hidden">{p.name}</span>
              <span className="sm:hidden">{p.short}</span>
            </button>
          ))}
        </div>
      </div>

      <span className="shrink-0 pt-[0.1rem] text-[0.75rem] leading-5 tabular-nums text-[#1C120C]/55 max-sm:hidden">
        {zeit(pos)} / {zeit(total)}
      </span>
    </div>
  );
}
