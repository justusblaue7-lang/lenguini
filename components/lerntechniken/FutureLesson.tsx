"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useT } from "@/lib/i18n";
import { fluid } from "@/lib/fluid";
import { usePrefersReducedMotion } from "@/lib/motion";
import { MethodBubbles } from "./MethodBubbles";
import {
  ANSWER_SOURCES,
  ASSOC_ORDER,
  BOARD_QUAD,
  CATALOG_QUAD,
  CHANGE_AT,
  CHANGE_ORDER,
  FEEDS,
  LESSON,
  LESSON_LANGS,
  MODEL_CROP,
  STILL_ASPECT,
  TABLE_QUAD,
  TASKS_DE,
  type AssocId,
  type ChangeId,
  type Lesson,
  type LessonLang,
  type TaskId,
} from "@/lib/lerntechniken/future-lesson";

/*
 * Eine Unterrichtsstunde im Situation Room „Stadt der Zukunft“, so wie sie abläuft:
 *
 *  A1  Am Whiteboard im Raum entsteht die Feynman-Mindmap zu „the future city“.
 *  A2  „sustainability“ wird einem fünfjährigen Kind erklärt – auf einem Sticker, der am
 *      Whiteboard kleben bleibt.
 *  B1  Am Stadtmodell wird Lengione lebenswerter (sechs aufgenommene Zwischenstände). Was aus A
 *      einfließt, wird am Whiteboard markiert.
 *  B2  Die Lernenden beschreiben ihre Anpassungen – vier einfache Sätze erscheinen.
 *  B3  Dann vergleichen sie das neue Lengione mit ihrer eigenen Stadt (jetzt bist du dran).
 *  C   Eine Karte aus dem Fragenkatalog holt zurück, was in A und B schwer war.
 *
 * Kreise und Raum bilden einen Rahmen: oben die drei Techniken (Fortschritt als Ring, Anhalten und
 * Fortsetzen am Kreis, umdrehen für die Erklärung), darunter der Raum. Die Aufgabe steht als Karte
 * oben rechts und ragt aus dem Bild in den Rand; unter 1200 px steht sie unter dem Bild, und das
 * Bild schwenkt auf das, woran gerade gearbeitet wird (Whiteboard, Modell, Fragenkatalog).
 */

const SEGS: { id: TaskId; ms: number }[] = [
  { id: "a1", ms: 10500 },
  { id: "a2", ms: 9500 },
  { id: "b1", ms: 13800 },
  { id: "b2", ms: 11800 },
  { id: "b3", ms: 7000 },
  { id: "c", ms: 9600 },
];
const START = Object.fromEntries(SEGS.map((s, i) => [s.id, SEGS.slice(0, i).reduce((n, x) => n + x.ms, 0)])) as Record<TaskId, number>;
const MS = Object.fromEntries(SEGS.map((s) => [s.id, s.ms])) as Record<TaskId, number>;
const TOTAL = SEGS.reduce((n, s) => n + s.ms, 0);
const PHASE: Record<TaskId, 0 | 1 | 2> = { a1: 0, a2: 0, b1: 1, b2: 1, b3: 1, c: 2 };
const TASKS_OF: TaskId[][] = [
  ["a1", "a2"],
  ["b1", "b2", "b3"],
  ["c"],
];
const segAt = (ms: number) => [...SEGS].reverse().find((s) => ms >= START[s.id])?.id ?? "a1";
const TICK = 100;
const A_LEAD = 1200;
const A_STEP = 1300;
const S_LEAD = 1300;
const S_WRITE = 5200;
const B1_LEAD = 1600;
const B1_STEP = 1700;
const B2_LEAD = 1800;
const B2_LINE = 1500;
const C_ASK = 3000;
const C_STEP = 800;
const C_RATE = C_ASK + C_STEP * 4 + 600;

/** Wohin das Bild unter 1200 px schaut (Mitte in Prozent des Bildes, Zoom) */
const FOCUS: Record<TaskId, { x: number; y: number; z: number }> = {
  a1: { x: 21.5, y: 38, z: 2.6 },
  a2: { x: 21.5, y: 38, z: 2.6 },
  b1: { x: 38, y: 55, z: 1.75 },
  b2: { x: 50, y: 66, z: 1.85 },
  b3: { x: 50, y: 66, z: 1.85 },
  c: { x: 64, y: 58, z: 1.85 },
};

/** Maß in der Aufgabenkarte: im Bild in cqw, darunter in rem */
const u = (n: number) => `calc(var(--u) * ${n})`;
const pct = (n: number) => `${n}%`;
const HAND = "'Bradley Hand', 'Segoe Print', 'Chalkboard SE', 'Marker Felt', 'Comic Neue', cursive";

/* Nahtloser Rand: die Ränder des Bildes laufen weich in die Seite aus (Smootherstep in neun Stufen). */
const RAMP = [0, 0.016, 0.104, 0.275, 0.5, 0.725, 0.896, 0.984, 1];
function fade(deg: number, start: number, end: number) {
  const a = RAMP.map((v, i) => `rgba(0,0,0,${v}) ${((start * i) / 8).toFixed(3)}%`);
  const b = RAMP.map((v, i) => `rgba(0,0,0,${v}) ${(100 - (end * i) / 8).toFixed(3)}%`).reverse();
  return `linear-gradient(${deg}deg, ${a.join(", ")}, ${b.join(", ")})`;
}
const MASK = `${fade(90, 4.5, 4.5)}, ${fade(180, 6, 10)}`;
const MASK_STYLE = { WebkitMaskImage: MASK, maskImage: MASK, WebkitMaskComposite: "source-in", maskComposite: "intersect" } as const;

/** CSS-Matrix, die ein Rechteck w × h auf ein Viereck (Pixel, im Uhrzeigersinn ab oben links) abbildet */
function quadTransform(w: number, h: number, q: [number, number][]) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const k = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + k * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + k * y3;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${k / h},0,0,1,0,${x0},${y0},0,1)`;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function FutureLesson() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const [lang, setLang] = useState<LessonLang>("en");
  const [de, setDe] = useState(false);
  const lesson = LESSON[lang];
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pos, setPos] = useState(0);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver((entries) => setVisible(entries.some((e) => e.isIntersecting)), { threshold: 0.2 });
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const playing = visible && !paused && !reduced;
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setPos((p) => (p + TICK >= TOTAL ? 0 : p + TICK)), TICK);
    return () => window.clearInterval(id);
  }, [playing]);

  // Ohne Bewegung steht die gewählte Aufgabe fertig da
  const seg = segAt(pos);
  const now = reduced ? START[seg] + MS[seg] - 1 : pos;
  const local = now - START[seg];
  const phase = PHASE[seg];
  const after = (id: TaskId) => now >= START[id] + MS[id];

  // --- Zustand zum Zeitpunkt ------------------------------------------------------------------
  const ideas = seg === "a1" ? clamp(Math.floor((local - A_LEAD) / A_STEP) + 1, 0, 5) : 5;
  const stickerOn = seg === "a2" ? local >= S_LEAD : after("a2");
  const stickerChars = seg === "a2" ? clamp(Math.round(((local - S_LEAD - 500) / S_WRITE) * lesson.sticker.length), 0, lesson.sticker.length) : lesson.sticker.length;
  const changes = PHASE[seg] === 0 ? 0 : seg === "b1" ? clamp(Math.floor((local - B1_LEAD) / B1_STEP) + 1, 0, 6) : 6;
  const current: ChangeId | null = seg === "b1" && changes > 0 ? CHANGE_ORDER[changes - 1] : null;
  const fed = new Set<AssocId>(CHANGE_ORDER.slice(0, changes).flatMap((c) => FEEDS[c] ?? []));
  const feeding = new Set<AssocId>(current ? (FEEDS[current] ?? []) : []);
  const typedLines = seg === "b2" ? Math.max(0, (local - B2_LEAD) / B2_LINE) : 0;
  const answers = seg === "c" ? (local < C_ASK ? 0 : Math.min(4, Math.floor((local - C_ASK) / C_STEP) + 1)) : 0;
  const rated = seg === "c" && local >= C_RATE;
  const progress = TASKS_OF.map((ids) => ids.map((id) => (now >= START[id] + MS[id] ? 1 : now < START[id] ? 0 : (now - START[id]) / MS[id])));

  // --- Bildausschnitt ------------------------------------------------------------------------
  const wide = box.w > 0 && box.w / Math.max(1, box.h) > 2.1;
  let stage: CSSProperties = { left: 0, top: 0, width: "100%", height: "100%" };
  let sw = box.w;
  if (box.w > 0 && !wide) {
    const f = FOCUS[seg];
    const z = Math.max(f.z, box.h / (box.w * STILL_ASPECT));
    sw = box.w * z;
    const h = sw * STILL_ASPECT;
    stage = { left: clamp(box.w / 2 - (f.x / 100) * sw, box.w - sw, 0), top: clamp(box.h / 2 - (f.y / 100) * h, box.h - h, 0), width: sw, height: h };
  }
  const sh = sw * STILL_ASPECT;
  const s = sw / 100;

  const go = (id: TaskId) => {
    setPos(START[id]);
    setPaused(false);
  };

  const card = <TaskCard seg={seg} lesson={lesson} lang={lang} t={t} de={de} onDe={() => setDe((v) => !v)} ideas={ideas} stickerOn={stickerOn} changes={changes} typedLines={typedLines} answers={answers} rated={rated} />;

  const langs = (
    <div role="radiogroup" aria-label={t("Sprache der Stunde", "Language of the lesson")} className="flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-[#8F3A1F]/10">
      {LESSON_LANGS.map((l) => {
        const on = l.id === lang;
        return (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={on}
            lang={l.id}
            onClick={() => setLang(l.id)}
            title={t(...l.name)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] ${on ? "bg-[#1C120C] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"}`}
          >
            {l.own}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl">
      {/* Ein Rahmen: oben die drei Techniken (und die Sprache), darunter der Raum */}
      <div className="flex flex-col-reverse gap-3 lg:flex-row lg:items-start lg:justify-between">
        <MethodBubbles
          active={phase}
          progress={progress}
          paused={paused}
          canPlay={!reduced}
          onControl={(i) => (i === phase ? setPaused((p) => !p) : go(TASKS_OF[i][0]))}
          onSeek={(i, k) => go(TASKS_OF[i][k])}
        />
        <div className="flex justify-end lg:pt-2">{langs}</div>
      </div>

      <div className="relative -mx-6 mt-1 [container-type:inline-size] sm:mx-0">
        {/* Der Raum */}
        <div ref={boxRef} className="relative aspect-[4/3] overflow-hidden md:aspect-[16/9] lg:aspect-[3840/1646]" style={MASK_STYLE}>
          <div className="absolute" style={stage}>
            <Image
              src="/lerntechniken/lesson-room.webp"
              alt={t(
                "Der Situation Room „Stadt der Zukunft“: links das Whiteboard, in der Mitte das Stadtmodell von Lengione, dahinter die Skyline, rechts der Fragenkatalog und Lenguini",
                "The Situation Room “City of the future”: the whiteboard on the left, the city model of Lengione in the middle, the skyline behind it, the question catalogue and Lenguini on the right",
              )}
              fill
              sizes={`(max-width: 1199px) 260vw, ${fluid(1152)}`}
              quality={90}
              className="object-cover"
            />
            {/* Zwischenstände des Stadtmodells */}
            <div className="absolute" style={{ left: pct(MODEL_CROP.l), top: pct(MODEL_CROP.t), width: pct(MODEL_CROP.w), height: pct(MODEL_CROP.h) }}>
              {CHANGE_ORDER.map((id, i) => (
                <Image
                  key={id}
                  src={`/lerntechniken/lesson-model-${i + 1}.webp`}
                  alt=""
                  fill
                  sizes={`(max-width: 1199px) 70vw, ${fluid(320)}`}
                  quality={90}
                  className={`object-cover transition-opacity duration-700 ease-out ${changes > i ? "opacity-100" : "opacity-0"}`}
                />
              ))}
            </div>

            {/* Wo gerade gearbeitet wird */}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              {(
                [
                  [BOARD_QUAD, phase === 0],
                  [TABLE_QUAD, seg === "b1"],
                  [CATALOG_QUAD, seg === "c"],
                ] as const
              ).map(([q, on], i) => (
                <g key={i} className="transition-opacity duration-700" style={{ opacity: on ? 1 : 0 }}>
                  <polygon points={q.map((p) => p.join(",")).join(" ")} fill="none" stroke="#F26A21" strokeOpacity="0.18" strokeWidth="9" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  <polygon points={q.map((p) => p.join(",")).join(" ")} fill="none" stroke="#F26A21" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </g>
              ))}
            </svg>

            {/* Mindmap und Sticker – auf die Schreibfläche des Whiteboards gelegt */}
            {sw > 0 && (
              <div
                className="pointer-events-none absolute left-0 top-0 origin-top-left"
                style={{ width: 900, height: 600, transform: quadTransform(900, 600, BOARD_QUAD.map(([x, y]) => [(x / 100) * sw, (y / 100) * sh])) }}
                aria-hidden="true"
              >
                <BoardMindmap
                  topic={lesson.topic}
                  labels={ASSOC_ORDER.map((id) => lesson.associations[id])}
                  ids={ASSOC_ORDER}
                  ideas={ideas}
                  fed={fed}
                  feeding={feeding}
                  sticker={stickerOn ? { concept: lesson.concept, text: lesson.sticker, chars: stickerChars } : null}
                />
              </div>
            )}

            {/* Anpassungen auf dem Modell: Nummer, die aktuelle mit Namen */}
            {CHANGE_ORDER.map((id, i) => {
              const [x, y] = CHANGE_AT[id];
              const on = changes > i;
              const isNow = current === id;
              return (
                <span key={id} aria-hidden="true" className="absolute" style={{ left: pct(x), top: pct(y) }}>
                  <span
                    className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-white font-bold leading-none shadow-[0_4px_12px_rgba(60,30,15,0.3)] transition-all duration-500 ${
                      on ? (isNow ? "scale-110 bg-[#F26A21] text-white" : "scale-100 bg-[#1C120C] text-[#F6A160]") : "scale-50 opacity-0"
                    }`}
                    style={{ width: Math.max(18, s * 1.9), height: Math.max(18, s * 1.9), fontSize: Math.max(10, s * 0.95), borderWidth: Math.max(1.5, s * 0.18) }}
                  >
                    {i + 1}
                  </span>
                  {/* Name neben der Nummer – rechts der Modellmitte links davon, damit er im Bild bleibt */}
                  <span
                    lang={lang}
                    className={`absolute -translate-y-1/2 whitespace-nowrap rounded-full bg-[#F26A21] font-semibold text-white shadow-[0_6px_16px_rgba(242,106,33,0.35)] transition-opacity duration-500 ${x > 52 ? "-translate-x-full" : ""} ${isNow ? "opacity-100" : "pointer-events-none opacity-0"}`}
                    style={{ left: x > 52 ? -Math.max(14, s * 1.4) : Math.max(14, s * 1.4), fontSize: Math.max(11, s * 1.0), padding: `${Math.max(3, s * 0.3)}px ${Math.max(8, s * 0.8)}px` }}
                  >
                    {lesson.changes[id]}
                  </span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Ab 1200 px: die Aufgabe oben rechts, sie ragt aus dem Bild in den Rand */}
        <div className="absolute right-[-3.5%] top-[-9%] hidden w-[40%] lg:block" style={{ "--u": "1.08cqw" } as CSSProperties}>
          {card}
        </div>
      </div>

      {/* Unter 1200 px: die Aufgabe unter dem Bild */}
      <div className="mx-auto mt-4 max-w-xl lg:hidden" style={{ "--u": "0.84rem" } as CSSProperties}>
        {card}
      </div>

      <style>{`
        .fl-draw { stroke-dasharray: 1; stroke-dashoffset: 1; animation: flDraw .65s ease forwards; }
        .fl-write { opacity: 0; animation: flWrite .5s .35s ease forwards; }
        .fl-stick { transform-box: fill-box; transform-origin: 50% 0%; animation: flStick .55s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .fl-caret { animation: flCaret 1s steps(1) infinite; }
        .fl-in { animation: flIn .45s ease both; }
        @keyframes flDraw { to { stroke-dashoffset: 0; } }
        @keyframes flWrite { to { opacity: 1; } }
        @keyframes flStick { from { opacity: 0; transform: translateY(-14px) rotate(-6deg) scale(1.06); } }
        @keyframes flCaret { 50% { opacity: 0; } }
        @keyframes flIn { from { opacity: 0; transform: translateY(4px); } }
        [data-motion="reduce"] .fl-draw { animation: none; stroke-dashoffset: 0; }
        [data-motion="reduce"] .fl-write { animation: none; opacity: 1; }
        [data-motion="reduce"] .fl-caret, [data-motion="reduce"] .fl-in, [data-motion="reduce"] .fl-stick { animation: none; }
      `}</style>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

type T = (de: string, en: string) => string;

/** Zeilen für die Handschrift auf dem Whiteboard */
function wrap(text: string, max: number) {
  const out: string[] = [];
  for (const w of text.split(" ")) {
    const last = out[out.length - 1];
    if (last && (last + " " + w).length <= max) out[out.length - 1] = last + " " + w;
    else out.push(w);
  }
  return out;
}

/** A: Mindmap und Sticker, mit Markern auf das Whiteboard geschrieben (900 × 600 Einheiten) */
function BoardMindmap({
  topic,
  labels,
  ids,
  ideas,
  fed,
  feeding,
  sticker,
}: {
  topic: string;
  labels: string[];
  ids: AssocId[];
  ideas: number;
  fed: Set<AssocId>;
  feeding: Set<AssocId>;
  sticker: { concept: string; text: string; chars: number } | null;
}) {
  const C = { x: 548, y: 335, rx: 158, ry: 66 };
  const at: [number, number][] = [
    [548, 92],
    [768, 212],
    [748, 505],
    [392, 518],
    [218, 352],
  ];
  const BW = 236;
  const BH = 100;
  const topicLines = wrap(topic, 14);
  // Sticker: Zeilen und wie viel davon schon geschrieben ist
  const sLines = sticker ? wrap(sticker.text, 20) : [];
  const sShown = sLines.map((l, k) => l.slice(0, clamp((sticker?.chars ?? 0) - sLines.slice(0, k).reduce((n, x) => n + x.length + 1, 0), 0, l.length)));
  return (
    <svg viewBox="0 0 900 600" width="900" height="600" style={{ fontFamily: HAND }}>
      {at.map(([x, y], i) => {
        if (i >= ideas) return null;
        // Linie von Rand zu Rand
        const dx = x - C.x;
        const dy = y - C.y;
        const len = Math.hypot(dx, dy);
        const ux = dx / len;
        const uy = dy / len;
        const re = (C.rx * C.ry) / Math.hypot(C.ry * ux, C.rx * uy);
        const rb = Math.min(BW / 2 / Math.max(1e-6, Math.abs(ux)), BH / 2 / Math.max(1e-6, Math.abs(uy)));
        return <line key={`l${i}`} className="fl-draw" pathLength={1} x1={C.x + ux * (re + 6)} y1={C.y + uy * (re + 6)} x2={x - ux * (rb + 6)} y2={y - uy * (rb + 6)} stroke="#2b2522" strokeWidth="4" strokeLinecap="round" />;
      })}
      <ellipse className="fl-draw" pathLength={1} cx={C.x} cy={C.y} rx={C.rx} ry={C.ry} fill="none" stroke="#F26A21" strokeWidth="6" />
      <text x={C.x} y={C.y - ((topicLines.length - 1) * 44) / 2 + 14} textAnchor="middle" fontSize="42" fontWeight="700" fill="#1C120C">
        {topicLines.map((l, k) => (
          <tspan key={k} x={C.x} dy={k === 0 ? 0 : 44}>
            {l}
          </tspan>
        ))}
      </text>
      {at.map(([x, y], i) => {
        if (i >= ideas) return null;
        const id = ids[i];
        const lines = wrap(labels[i], 15);
        const glow = feeding.has(id) ? "rgba(242,106,33,0.5)" : fed.has(id) ? "rgba(246,161,96,0.4)" : "rgba(0,0,0,0)";
        return (
          <g key={`b${i}`}>
            <rect x={x - BW / 2 + 8} y={y - BH / 2 + 8} width={BW - 16} height={BH - 16} rx={32} fill={glow} style={{ transition: "fill .5s ease" }} />
            <rect className="fl-draw" pathLength={1} x={x - BW / 2} y={y - BH / 2} width={BW} height={BH} rx={46} fill="none" stroke="#2b2522" strokeWidth="4" />
            <text className="fl-write" x={x} y={y - ((lines.length - 1) * 32) / 2 + 10} textAnchor="middle" fontSize="30" fill="#1C120C">
              {lines.map((l, k) => (
                <tspan key={k} x={x} dy={k === 0 ? 0 : 32}>
                  {l}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}

      {/* A2: die Erklärung für ein Kind – ein Sticker oben links, der kleben bleibt */}
      {sticker && (
        <g className="fl-stick">
          <g transform="rotate(-3 150 140)">
            <rect x="26" y="30" width="262" height="236" rx="6" fill="#1C120C" opacity="0.12" transform="translate(4 7)" />
            <rect x="26" y="30" width="262" height="236" rx="6" fill="#FFDDBD" />
            <rect x="26" y="30" width="262" height="40" rx="6" fill="#FFCFA3" />
            <rect x="112" y="16" width="92" height="28" rx="3" fill="#FFFFFF" opacity="0.7" transform="rotate(4 158 30)" />
            <text x="46" y="60" fontSize="27" fontWeight="700" fill="#C65220">
              {sticker.concept}
            </text>
            <text x="46" y="104" fontSize="24" fill="#1C120C">
              {sShown.map((l, k) => (
                <tspan key={k} x={46} dy={k === 0 ? 0 : 31}>
                  {l}
                </tspan>
              ))}
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}

/** Die Aufgabenkarte: Schritt, Aufgabe (Zielsprache, auf Wunsch Deutsch) und was gerade entsteht */
function TaskCard({
  seg,
  lesson,
  lang,
  t,
  de,
  onDe,
  ideas,
  stickerOn,
  changes,
  typedLines,
  answers,
  rated,
}: {
  seg: TaskId;
  lesson: Lesson;
  lang: LessonLang;
  t: T;
  de: boolean;
  onDe: () => void;
  ideas: number;
  stickerOn: boolean;
  changes: number;
  typedLines: number;
  answers: number;
  rated: boolean;
}) {
  const head =
    seg === "a1" || seg === "a2"
      ? { step: "A", name: t("Feynman-Technik", "Feynman technique"), sub: t(`Aufgabe ${seg.slice(1)} von 2`, `Task ${seg.slice(1)} of 2`) }
      : seg === "c"
        ? { step: "C", name: "Active Recall", sub: t("Fragenkatalog", "Question catalogue") }
        : { step: "B", name: "Situation Room", sub: t(`Aufgabe ${seg.slice(1)} von 3`, `Task ${seg.slice(1)} of 3`) };
  const task = de ? TASKS_DE[seg] : seg === "c" ? lesson.question : lesson.tasks[seg];
  const label = (text: string) => (
    <p className="font-semibold uppercase text-[#1C120C]/45" style={{ fontSize: u(0.66), letterSpacing: "0.16em" }}>
      {text}
    </p>
  );
  const lined = "bg-[linear-gradient(transparent_calc(100%-1px),rgba(242,106,33,0.22)_calc(100%-1px))]";

  return (
    <div className="rounded-[1.15em] bg-[#FFFBF6] text-[#1C120C] shadow-[0_24px_60px_rgba(60,30,15,0.22)] ring-1 ring-[#1C120C]/8" style={{ fontSize: u(1), padding: u(1.35) }}>
      <div className="flex items-center justify-between gap-[0.6em]">
        <p className="flex min-w-0 items-center gap-[0.5em]">
          <span className="flex shrink-0 items-center justify-center rounded-full bg-[#F26A21] font-mono font-bold text-white" style={{ width: u(1.6), height: u(1.6), fontSize: u(0.78) }}>
            {head.step}
          </span>
          <span className="truncate font-semibold" style={{ fontSize: u(0.9) }}>
            {head.name}
          </span>
          <span className="truncate text-[#C65220]" style={{ fontSize: u(0.8) }}>
            · {head.sub}
          </span>
        </p>
        <button
          type="button"
          onClick={onDe}
          aria-pressed={de}
          className={`shrink-0 rounded-full font-semibold transition ${de ? "bg-[#1C120C] text-white" : "text-[#C65220] ring-1 ring-[#F26A21]/35 hover:bg-[#FFF1E6]"}`}
          style={{ fontSize: u(0.68), padding: `${u(0.2)} ${u(0.6)}` }}
          title={t("Aufgabe auf Deutsch zeigen", "Show the task in German")}
        >
          DE
        </button>
      </div>

      <p key={`${seg}-${de}`} lang={de ? "de" : lang} className="fl-in mt-[0.65em] font-serif font-semibold leading-[1.25]" style={{ fontSize: u(1.32) }} aria-live="polite">
        {task}
      </p>

      <div className="mt-[0.9em]">
        {seg === "a1" && (
          <div className="flex items-center gap-[0.6em]">
            <span className="flex gap-[0.25em]" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={`rounded-full transition-colors duration-500 ${i < ideas ? "bg-[#F26A21]" : "bg-[#1C120C]/12"}`} style={{ width: u(0.55), height: u(0.55) }} />
              ))}
            </span>
            <span className="text-[#4A2A18]/75" style={{ fontSize: u(0.82) }}>
              {t(`${ideas} von 5 Ideen am Whiteboard`, `${ideas} of 5 ideas on the whiteboard`)}
            </span>
          </div>
        )}

        {seg === "a2" && (
          <div className="flex items-center gap-[0.6em]">
            <span aria-hidden="true" className={`shrink-0 rotate-[-4deg] rounded-[0.2em] bg-[#FFDDBD] shadow-[0_2px_4px_rgba(60,30,15,0.18)] transition-opacity duration-500 ${stickerOn ? "opacity-100" : "opacity-40"}`} style={{ width: u(1.2), height: u(1.2) }} />
            <span className="text-[#4A2A18]/75" style={{ fontSize: u(0.82) }}>
              {t("Die Erklärung kommt als Sticker ans Whiteboard – und bleibt dort.", "The explanation goes on the whiteboard as a sticker – and stays there.")}
            </span>
          </div>
        )}

        {seg === "b1" && (
          <>
            {label(t("Am Stadtmodell", "At the city model"))}
            <ol className="mt-[0.4em] grid grid-cols-2 gap-x-[0.9em] gap-y-[0.35em]">
              {CHANGE_ORDER.map((id, i) => {
                const on = changes > i;
                const isNow = changes === i + 1;
                return (
                  <li key={id} lang={lang} className={`flex items-center gap-[0.45em] leading-tight transition-opacity duration-500 ${on ? "opacity-100" : "opacity-35"}`} style={{ fontSize: u(0.9) }}>
                    <span
                      aria-hidden="true"
                      className={`flex shrink-0 items-center justify-center rounded-full font-bold leading-none transition-colors duration-500 ${isNow ? "bg-[#F26A21] text-white" : on ? "bg-[#1C120C] text-[#F6A160]" : "bg-[#1C120C]/10 text-[#1C120C]/50"}`}
                      style={{ width: u(1.4), height: u(1.4), fontSize: u(0.7) }}
                    >
                      {i + 1}
                    </span>
                    <span className={on ? "font-medium" : ""}>{lesson.changes[id]}</span>
                    {FEEDS[id] && (
                      <span className="rounded-full bg-[#FFE3CC] px-[0.4em] font-mono font-bold text-[#7A2E0E]" style={{ fontSize: u(0.6) }} title={t("greift eine Idee aus A auf", "builds on an idea from A")}>
                        A
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </>
        )}

        {(seg === "b2" || seg === "b3") && (
          <>
            {label(seg === "b2" ? t("Antwort", "Answer") : t("Deine Antwort", "Your answer"))}
            <div lang={lang} className="mt-[0.3em]" style={{ fontSize: u(0.95) }}>
              {[0, 1, 2, 3].map((i) => {
                const full = lesson.answer[i];
                const line = Math.floor(typedLines);
                const text = seg === "b3" ? "" : i < line ? full : i === line ? full.slice(0, Math.round((typedLines % 1) * full.length)) : "";
                const caret = seg === "b3" ? i === 0 : i === Math.min(3, line) && typedLines < 4;
                return (
                  <p key={i} className={`${lined} min-h-[1.75em] py-[0.15em] leading-[1.45]`}>
                    {text}
                    {caret && <span className="fl-caret ml-px inline-block w-[2px] bg-[#F26A21] align-[-0.15em]" style={{ height: "1.05em" }} />}
                  </p>
                );
              })}
            </div>
            {seg === "b3" && (
              <p className="mt-[0.7em] text-[#4A2A18]/75" style={{ fontSize: u(0.8) }}>
                {t("Jetzt schreibst du – im Unterricht gibt dir dein Tutor dazu Feedback.", "Now you write – in the lesson, your tutor gives you feedback on it.")}
              </p>
            )}
          </>
        )}

        {seg === "c" && (
          <>
            <ul className="space-y-[0.35em] rounded-[0.8em] bg-white ring-1 ring-[#F26A21]/20" style={{ padding: u(0.9) }}>
              {lesson.answers.map((a, i) => {
                const on = i < answers;
                const src = ANSWER_SOURCES[i];
                return (
                  <li key={a} lang={lang} className={`flex items-center justify-between gap-[0.6em] transition-all duration-500 ${on ? "translate-x-0 opacity-100" : "-translate-x-[0.4em] opacity-0"}`} style={{ fontSize: u(0.98) }}>
                    <span className="flex items-center gap-[0.5em]">
                      <span aria-hidden="true" className="rounded-full bg-[#F26A21]" style={{ width: u(0.42), height: u(0.42) }} />
                      {a}
                    </span>
                    <span className="flex gap-[0.2em]" title={t(src === "B" ? "aus dem Projekt (B)" : "aus Feynman (A) und dem Projekt (B)", src === "B" ? "from the project (B)" : "from Feynman (A) and the project (B)")}>
                      {(src === "AB" ? ["A", "B"] : [src]).map((x) => (
                        <span key={x} className="flex items-center justify-center rounded-full bg-[#FFE3CC] font-mono font-bold text-[#7A2E0E]" style={{ width: u(1.2), height: u(1.2), fontSize: u(0.62) }}>
                          {x}
                        </span>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-[0.7em] grid grid-cols-3 gap-[0.4em]" aria-hidden="true">
              {lesson.rate.map((r, i) => (
                <span
                  key={r}
                  lang={lang}
                  className={`rounded-full text-center font-semibold transition-all duration-500 ${
                    i === 0 ? "bg-[#F26A21] text-white" : i === 1 ? "bg-[#F26A21]/15 text-[#7A2E0E]" : "bg-white text-[#C65220] ring-1 ring-[#F26A21]/40"
                  } ${rated ? (i === 1 ? "scale-105 ring-2 ring-[#1C120C]" : "opacity-45") : ""}`}
                  style={{ fontSize: u(0.82), padding: `${u(0.42)} 0` }}
                >
                  {r}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
