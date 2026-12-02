"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { fluid } from "@/lib/fluid";
import { usePrefersReducedMotion } from "@/lib/motion";
import { TechniquePath } from "@/components/TechniqueTrio";
import {
  ANSWER_SOURCES,
  ASSOC_ORDER,
  BOARD_AT,
  CATALOG_AT,
  CHANGE_AT,
  CHANGE_ORDER,
  FEEDS,
  LESSON,
  LESSON_DE,
  LESSON_LANGS,
  MODEL_CROP,
  type AssocId,
  type LessonLang,
} from "@/lib/lerntechniken/future-lesson";

/*
 * Die drei Lerntechniken als echte Unterrichtsstunde im Situation Room „Stadt der Zukunft“:
 * oben der Ablauf A → B → C, darunter der Raum mit Blick auf die Skyline (Standbild aus der
 * Raum-Engine). Was die Lernenden tun, liegt als Panel im Raum – wie in den Situation Rooms selbst:
 *
 *  A  Whiteboard · Feynman: Assoziationen zu „the future city“ füllen die leeren Blasen.
 *  B  Am Stadtmodell wird Lengione lebenswerter. Die Assoziationen aus A fließen sichtbar in die
 *     Anpassungen ein; das Modell verändert sich Stufe für Stufe (aufgenommene Zwischenstände),
 *     die Aufgabe hängt am Whiteboard.
 *  C  Eine Karte aus dem Fragenkatalog fragt ab, was in A und B schwer war.
 *
 * Ab 1200 px liegen die Panels im Bild (Maße in cqw über --u), darunter stehen sie unter dem Bild
 * (Maße in rem). Läuft von selbst, solange die Szene im Bild ist; ein Klick auf A, B oder C hält an.
 */

type BeatId = "feynman" | "project" | "recall";
const A_LEAD = 1200;
const A_STEP = 1300;
const B_LEAD = 1600;
const B_STEP = 1700;
const C_ASK = 3200;
const C_STEP = 800;
const BEATS: { id: BeatId; ms: number }[] = [
  { id: "feynman", ms: A_LEAD + A_STEP * 5 + 2400 },
  { id: "project", ms: B_LEAD + B_STEP * 6 + 2800 },
  { id: "recall", ms: C_ASK + C_STEP * 4 + 1200 + 2600 },
];
const TICK = 200;

/** Maß im Panel: im Bild 1 cqw, darunter ein fester rem-Wert */
const u = (n: number) => `calc(var(--u) * ${n})`;

/* Nahtloser Rand: die Ränder des Bildes laufen weich in die Seite aus (Smootherstep in neun Stufen). */
const RAMP = [0, 0.016, 0.104, 0.275, 0.5, 0.725, 0.896, 0.984, 1];
function fade(deg: number, start: number, end: number) {
  const a = RAMP.map((v, i) => `rgba(0,0,0,${v}) ${((start * i) / 8).toFixed(3)}%`);
  const b = RAMP.map((v, i) => `rgba(0,0,0,${v}) ${(100 - (end * i) / 8).toFixed(3)}%`).reverse();
  return `linear-gradient(${deg}deg, ${a.join(", ")}, ${b.join(", ")})`;
}
const MASK = `${fade(90, 6, 6)}, ${fade(180, 8, 12)}`;
const MASK_STYLE = { WebkitMaskImage: MASK, maskImage: MASK, WebkitMaskComposite: "source-in", maskComposite: "intersect" } as const;

const pct = (n: number) => `${n}%`;

export function FutureLesson() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const [lang, setLang] = useState<LessonLang>("en");
  const [de, setDe] = useState(false);
  const lesson = LESSON[lang];
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pos, setPos] = useState({ beat: 0, t: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => setVisible(entries.some((e) => e.isIntersecting)), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const playing = visible && !paused && !reduced;
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setPos((p) => (p.t + TICK >= BEATS[p.beat].ms ? { beat: (p.beat + 1) % BEATS.length, t: 0 } : { beat: p.beat, t: p.t + TICK }));
    }, TICK);
    return () => window.clearInterval(id);
  }, [playing]);

  const beat = BEATS[pos.beat].id;
  const phase = pos.beat as 0 | 1 | 2;
  // angehalten oder ohne Bewegung: der Schritt vollständig
  const time = playing ? pos.t : BEATS[pos.beat].ms;

  // --- Zustand aus dem Zeitpunkt ---------------------------------------------------------
  const assocShown = beat === "feynman" ? Math.max(0, Math.min(5, Math.floor((time - A_LEAD) / A_STEP) + 1)) : 5;
  const changes = beat === "feynman" ? 0 : beat === "project" ? Math.max(0, Math.min(6, Math.floor((time - B_LEAD) / B_STEP) + 1)) : 6;
  const answers = beat === "recall" ? (time < C_ASK ? 0 : Math.min(4, Math.floor((time - C_ASK) / C_STEP) + 1)) : 0;
  const rated = beat === "recall" && time >= C_ASK + C_STEP * 4 + 600;
  const done = CHANGE_ORDER.slice(0, changes);
  const current = beat === "project" && changes > 0 ? CHANGE_ORDER[changes - 1] : null;
  const fed = new Set<AssocId>(done.flatMap((c) => FEEDS[c] ?? []));
  const feeding = new Set<AssocId>(current ? (FEEDS[current] ?? []) : []);

  const say = beat === "feynman" ? lesson.say.feynman : beat === "project" ? lesson.say.project : lesson.say.recall;
  const caption = [
    {
      k: t("A · Feynman-Technik", "A · Feynman technique"),
      text: t(`Freie Assoziationen zu „${lesson.topic}“ – in der Zielsprache, auf dem Whiteboard des Raums.`, `Free associations around “${lesson.topic}” – in the target language, on the room’s whiteboard.`),
    },
    {
      k: t("B · Situation Room", "B · Situation Room"),
      text: t("Die Assoziationen fließen ins Projekt: Am Stadtmodell wird Lengione lebenswerter – die Aufgabe hängt am Whiteboard.", "The associations flow into the project: at the city model, Lengione becomes a better place to live – the task hangs on the whiteboard."),
    },
    {
      k: t("C · Active Recall", "C · Active Recall"),
      text: t("Was in A und B schwer war, kommt als Karte aus dem Fragenkatalog zurück und wird aktiv abgerufen.", "Whatever was hard in A and B comes back as a card from the question catalogue and is actively recalled."),
    },
  ][phase];

  const jump = (i: 0 | 1 | 2) => {
    setPos({ beat: i, t: 0 });
    setPaused(true);
  };

  // --- Panels (im Bild und darunter dieselben) --------------------------------------------
  const panel =
    beat === "feynman" ? (
      <FeynmanBoard topic={lesson.topic} labels={ASSOC_ORDER.map((id) => lesson.associations[id])} shown={assocShown} lang={lang} t={t} />
    ) : beat === "project" ? (
      <ProjectPanel lesson={lesson} lang={lang} t={t} de={de} changes={changes} fed={fed} feeding={feeding} />
    ) : (
      <RecallCard lesson={lesson} lang={lang} t={t} de={de} answers={answers} rated={rated} />
    );
  const task = <TaskCard lesson={lesson} lang={lang} t={t} de={de} onDe={() => setDe((v) => !v)} />;

  return (
    <div className="mx-auto max-w-6xl">
      {/* Sprache der Stunde */}
      <div className="flex justify-end">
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
      </div>

      <div className="mt-6">
        <TechniquePath phase={phase} onSelect={jump} />
      </div>

      <div ref={ref} className="relative -mx-6 mt-2 [container-type:inline-size] sm:mx-0" style={{ "--u": "1cqw" } as CSSProperties}>
        {/* Der Raum: auf dem Handy ein Ausschnitt um das Modell, ab md das ganze Kinobild */}
        <div className="relative aspect-[4/3] overflow-hidden md:aspect-[3840/1646]" style={MASK_STYLE}>
          <div className="absolute inset-y-0 left-[-44.5%] w-[175%] md:left-0 md:w-full">
            <Image
              src="/lerntechniken/future-room.webp"
              alt={t(
                "Der Situation Room „Stadt der Zukunft“: ein gläserner Pavillon über der Skyline, in der Mitte das Stadtmodell von Lengione, dahinter Whiteboard und Fragenkatalog, rechts Lenguini",
                "The Situation Room “City of the future”: a glass pavilion above the skyline, the city model of Lengione in the middle, whiteboard and question catalogue behind it, Lenguini on the right",
              )}
              fill
              sizes={fluid(1152)}
              quality={90}
              className="object-cover"
            />
            {/* Zwischenstände des Stadtmodells */}
            <div className="absolute" style={{ left: pct(MODEL_CROP.l), top: pct(MODEL_CROP.t), width: pct(MODEL_CROP.w), height: pct(MODEL_CROP.h) }}>
              {CHANGE_ORDER.map((id, i) => (
                <Image
                  key={id}
                  src={`/lerntechniken/future-model-${i + 1}.webp`}
                  alt=""
                  fill
                  sizes={`(max-width: 767px) 55vw, ${fluid(350)}`}
                  quality={90}
                  className={`object-cover transition-opacity duration-700 ease-out ${changes > i ? "opacity-100" : "opacity-0"}`}
                />
              ))}
            </div>

            {/* Wo gerade gearbeitet wird: Whiteboard (A, B) bzw. Fragenkatalog (C) */}
            <Halo at={BOARD_AT} on={beat !== "recall"} />
            <Halo at={CATALOG_AT} on={beat === "recall"} />

            {/* Nummern der Anpassungen auf dem Modell */}
            {CHANGE_ORDER.map((id, i) => {
              const [x, y] = CHANGE_AT[id];
              const on = changes > i;
              return (
                <span
                  key={id}
                  aria-hidden="true"
                  className={`absolute flex h-[1.35rem] w-[1.35rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-[0.7rem] font-bold leading-none shadow-[0_4px_12px_rgba(60,30,15,0.3)] transition-all duration-500 lg:h-[1.9cqw] lg:w-[1.9cqw] lg:border-[0.18cqw] lg:text-[0.95cqw] ${
                    on ? (current === id ? "scale-110 bg-[#F26A21] text-white" : "scale-100 bg-[#1C120C] text-[#F6A160]") : "scale-50 opacity-0"
                  }`}
                  style={{ left: pct(x), top: pct(y) }}
                >
                  {i + 1}
                </span>
              );
            })}
          </div>
        </div>

        {/* Ab 1200 px: die Panels im Raum */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block" style={{ "--u": "1.14cqw" } as CSSProperties}>
          <div key={`${beat}-${lang}`} className="fl-in pointer-events-auto absolute left-[2.2%] top-[4.5%] w-[34%]">
            {panel}
          </div>
          <div className={`pointer-events-auto absolute left-[54.6%] top-[14%] w-[18.6%] transition-all duration-700 ${beat === "project" ? "opacity-100" : "translate-y-[0.6cqw] opacity-0"}`} aria-hidden={beat !== "project"}>
            {task}
          </div>
          <Bubble key={`say-${beat}-${lang}`} text={say} lang={lang} />
        </div>
      </div>

      {/* Unter 1200 px: dieselben Panels unter dem Bild */}
      <div className="mt-4 space-y-3 lg:hidden" style={{ "--u": "0.84rem" } as CSSProperties}>
        <p lang={lang} className="font-serif text-[1.02rem] italic leading-snug text-[#4A2A18]">
          <span className="mr-1.5 text-[0.7rem] font-semibold not-italic uppercase tracking-[0.18em] text-[#C65220]">Lenguini</span>
          {say}
        </p>
        <div key={`${beat}-${lang}-m`} className="fl-in mx-auto max-w-xl">
          {panel}
        </div>
        {beat === "project" && <div className="mx-auto max-w-xl">{task}</div>}
      </div>

      {/* Was gerade passiert, in einem Satz – und Anhalten/Abspielen */}
      <div className="mt-5 flex items-start gap-4 sm:mt-6" aria-live="polite">
        {!reduced && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? t("Abspielen", "Play") : t("Anhalten", "Pause")}
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1C120C] ring-1 ring-[#8F3A1F]/15 transition hover:ring-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
          >
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
              {paused ? <path d="M6 4.5v11l9-5.5z" fill="currentColor" /> : <path d="M6 4.5h3v11H6zM11 4.5h3v11h-3z" fill="currentColor" />}
            </svg>
          </button>
        )}
        <p className="max-w-3xl text-[1rem] leading-7 text-[#4A2A18]/85">
          <span className="mr-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]">{caption.k}</span>
          {caption.text}
        </p>
      </div>

      <style>{`
        .fl-in { animation: flIn .5s ease both; }
        @keyframes flIn { from { opacity: 0; transform: translateY(6px); } }
        [data-motion="reduce"] .fl-in { animation: none; }
      `}</style>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

type T = (de: string, en: string) => string;

function Halo({ at, on }: { at: { l: number; t: number; r: number; b: number }; on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-[0.6rem] border-2 border-[#F26A21] shadow-[0_0_0_0.35rem_rgba(242,106,33,0.14)] transition-opacity duration-700 lg:rounded-[0.8cqw] lg:border-[0.2cqw] lg:shadow-[0_0_0_0.6cqw_rgba(242,106,33,0.14)] ${on ? "opacity-90" : "opacity-0"}`}
      style={{ left: pct(at.l - 0.6), top: pct(at.t - 1.2), width: pct(at.r - at.l + 1.2), height: pct(at.b - at.t + 2.4) }}
    />
  );
}

function Shell({ kicker, children }: { kicker: string; children: ReactNode }) {
  return (
    <div className="rounded-[1.1em] bg-[#FFFBF6]/96 text-[#1C120C] shadow-[0_18px_48px_rgba(60,30,15,0.2)] ring-1 ring-[#1C120C]/8 backdrop-blur-xl" style={{ padding: u(1.25), fontSize: u(1) }}>
      <p className="font-semibold uppercase text-[#C65220]" style={{ fontSize: u(0.78), letterSpacing: "0.18em" }}>
        {kicker}
      </p>
      {children}
    </div>
  );
}

/** A: das Whiteboard im Feynman-Modus – das Thema in der Mitte, die Blasen füllen sich */
function FeynmanBoard({ topic, labels, shown, lang, t }: { topic: string; labels: string[]; shown: number; lang: LessonLang; t: T }) {
  // Blasen auf einer Ellipse um die Mitte (Prozent der Fläche)
  const at: [number, number][] = [
    [50, 13],
    [80, 37],
    [71, 82],
    [29, 82],
    [20, 37],
  ];
  return (
    <Shell kicker={t("Whiteboard · Feynman", "Whiteboard · Feynman")}>
      <div className="relative mt-[0.6em] aspect-[1.32] w-full rounded-[0.8em] bg-white bg-[radial-gradient(circle,rgba(28,18,12,0.09)_1px,transparent_1.2px)] [background-size:1.1em_1.1em]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {at.map(([x, y], i) => (
            <line key={i} x1="50" y1="52" x2={x} y2={y} stroke="#1C120C" strokeOpacity={i < shown ? 0.45 : 0.18} strokeWidth="1.2" vectorEffect="non-scaling-stroke" className="transition-[stroke-opacity] duration-500" />
          ))}
        </svg>
        <span
          lang={lang}
          className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[50%] bg-[#F26A21] px-[0.6em] text-center font-serif font-semibold leading-tight text-white shadow-[0_6px_18px_rgba(242,106,33,0.35)]"
          style={{ left: "50%", top: "52%", width: "34%", height: "24%", fontSize: u(1.12) }}
        >
          {topic}
        </span>
        {at.map(([x, y], i) => {
          const on = i < shown;
          return (
            <span
              key={i}
              lang={lang}
              className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full px-[0.6em] text-center font-medium leading-[1.15] transition-all duration-500 ${
                on ? "bg-[#FFF1E6] text-[#1C120C] ring-1 ring-[#F26A21]/35" : "border border-dashed border-[#8F3A1F]/30 bg-white/60"
              }`}
              style={{ left: `${x}%`, top: `${y}%`, width: "33%", minHeight: "17%", fontSize: u(0.86) }}
            >
              <span className={`transition-opacity duration-500 ${on ? "opacity-100" : "opacity-0"}`}>{labels[i]}</span>
            </span>
          );
        })}
      </div>
    </Shell>
  );
}

/** B: das Projekt – was aus A einfließt und was am Modell geändert wird */
function ProjectPanel({
  lesson,
  lang,
  t,
  de,
  changes,
  fed,
  feeding,
}: {
  lesson: (typeof LESSON)[LessonLang];
  lang: LessonLang;
  t: T;
  de: boolean;
  changes: number;
  fed: Set<AssocId>;
  feeding: Set<AssocId>;
}) {
  return (
    <Shell kicker={t("Situation Room · Stadtmodell", "Situation Room · City model")}>
      <h4 lang={de ? "de" : lang} className="mt-[0.35em] font-serif font-semibold leading-[1.15]" style={{ fontSize: u(1.42) }}>
        {de ? LESSON_DE.project : lesson.project}
      </h4>

      <p className="mt-[0.9em] font-semibold uppercase text-[#1C120C]/45" style={{ fontSize: u(0.66), letterSpacing: "0.16em" }}>
        {t("Aus A · Feynman", "From A · Feynman")}
      </p>
      <ul className="mt-[0.4em] flex flex-wrap gap-[0.35em]">
        {ASSOC_ORDER.map((id) => {
          const now = feeding.has(id);
          const used = fed.has(id);
          return (
            <li
              key={id}
              lang={lang}
              className={`rounded-full px-[0.65em] py-[0.25em] font-medium leading-tight transition-all duration-500 ${
                now ? "bg-[#F26A21] text-white shadow-[0_4px_12px_rgba(242,106,33,0.35)]" : used ? "bg-[#FFE3CC] text-[#7A2E0E]" : "bg-white text-[#1C120C]/60 ring-1 ring-[#1C120C]/10"
              }`}
              style={{ fontSize: u(0.8) }}
            >
              {lesson.associations[id]}
            </li>
          );
        })}
      </ul>

      <p className="mt-[0.9em] font-semibold uppercase text-[#1C120C]/45" style={{ fontSize: u(0.66), letterSpacing: "0.16em" }}>
        {t("Am Stadtmodell", "At the city model")}
      </p>
      <ol className="mt-[0.35em] grid grid-cols-2 gap-x-[0.8em] gap-y-[0.3em]">
        {CHANGE_ORDER.map((id, i) => {
          const on = changes > i;
          const now = changes === i + 1;
          return (
            <li key={id} lang={lang} className={`flex items-center gap-[0.45em] leading-tight transition-opacity duration-500 ${on ? "opacity-100" : "opacity-35"}`} style={{ fontSize: u(0.86) }}>
              <span
                aria-hidden="true"
                className={`flex shrink-0 items-center justify-center rounded-full font-bold leading-none transition-colors duration-500 ${now ? "bg-[#F26A21] text-white" : on ? "bg-[#1C120C] text-[#F6A160]" : "bg-[#1C120C]/10 text-[#1C120C]/50"}`}
                style={{ width: u(1.35), height: u(1.35), fontSize: u(0.68) }}
              >
                {i + 1}
              </span>
              <span className={on ? "font-medium" : ""}>{lesson.changes[id]}</span>
            </li>
          );
        })}
      </ol>
    </Shell>
  );
}

/** Die Aufgabe am Whiteboard (B) – in der Zielsprache, Deutsch auf Wunsch */
function TaskCard({ lesson, lang, t, de, onDe }: { lesson: (typeof LESSON)[LessonLang]; lang: LessonLang; t: T; de: boolean; onDe: () => void }) {
  return (
    <div className="relative rounded-[0.9em] bg-white text-[#1C120C] shadow-[0_14px_36px_rgba(60,30,15,0.2)] ring-1 ring-[#1C120C]/10" style={{ padding: u(1), fontSize: u(1) }}>
      <span aria-hidden="true" className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F26A21] shadow-[0_2px_6px_rgba(242,106,33,0.5)]" style={{ width: u(0.9), height: u(0.9) }} />
      <div className="flex items-center justify-between gap-[0.5em]">
        <p className="font-semibold uppercase text-[#C65220]" style={{ fontSize: u(0.66), letterSpacing: "0.18em" }}>
          {t("Aufgabe", "Task")}
        </p>
        <button
          type="button"
          onClick={onDe}
          aria-pressed={de}
          className={`rounded-full font-semibold transition ${de ? "bg-[#1C120C] text-white" : "text-[#C65220] ring-1 ring-[#F26A21]/35 hover:bg-[#FFF1E6]"}`}
          style={{ fontSize: u(0.66), padding: `${u(0.15)} ${u(0.55)}` }}
          title={t("Aufgabe auf Deutsch zeigen", "Show the task in German")}
        >
          DE
        </button>
      </div>
      <p lang={de ? "de" : lang} className="mt-[0.4em] font-serif leading-[1.35]" style={{ fontSize: u(0.98) }}>
        {de ? LESSON_DE.task : lesson.task}
      </p>
    </div>
  );
}

/** C: eine Karte aus dem Fragenkatalog – Frage, Antworten aus dem Gedächtnis, Einschätzung */
function RecallCard({ lesson, lang, t, de, answers, rated }: { lesson: (typeof LESSON)[LessonLang]; lang: LessonLang; t: T; de: boolean; answers: number; rated: boolean }) {
  return (
    <Shell kicker={t("Fragenkatalog · Active Recall", "Question catalogue · Active Recall")}>
      <div className="mt-[0.6em] rounded-[0.9em] bg-white ring-1 ring-[#F26A21]/20" style={{ padding: u(1) }}>
        <p lang={de ? "de" : lang} className="font-serif font-semibold leading-[1.2]" style={{ fontSize: u(1.3) }}>
          {de ? LESSON_DE.question : lesson.question}
        </p>
        <div className="my-[0.7em] h-px bg-[#F26A21]/20" />
        <ul className="space-y-[0.35em]">
          {lesson.answers.map((a, i) => {
            const on = i < answers;
            const src = ANSWER_SOURCES[i];
            return (
              <li key={a} lang={lang} className={`flex items-center justify-between gap-[0.6em] transition-all duration-500 ${on ? "translate-x-0 opacity-100" : "-translate-x-[0.4em] opacity-0"}`} style={{ fontSize: u(0.95) }}>
                <span className="flex items-center gap-[0.5em]">
                  <span aria-hidden="true" className="rounded-full bg-[#F26A21]" style={{ width: u(0.42), height: u(0.42) }} />
                  {a}
                </span>
                <span className="flex gap-[0.2em]" title={t(src === "B" ? "aus dem Projekt (B)" : "aus Feynman (A) und dem Projekt (B)", src === "B" ? "from the project (B)" : "from Feynman (A) and the project (B)")}>
                  {(src === "AB" ? ["A", "B"] : [src]).map((s) => (
                    <span key={s} className="flex items-center justify-center rounded-full bg-[#FFE3CC] font-mono font-bold text-[#7A2E0E]" style={{ width: u(1.15), height: u(1.15), fontSize: u(0.6) }}>
                      {s}
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mt-[0.7em] grid grid-cols-3 gap-[0.4em]" aria-hidden="true">
        {lesson.rate.map((r, i) => (
          <span
            key={r}
            lang={lang}
            className={`rounded-full text-center font-semibold transition-all duration-500 ${
              i === 0 ? "bg-[#F26A21] text-white" : i === 1 ? "bg-[#F26A21]/15 text-[#7A2E0E]" : "bg-white text-[#C65220] ring-1 ring-[#F26A21]/40"
            } ${rated ? (i === 1 ? "scale-105 ring-2 ring-[#1C120C]" : "opacity-45") : ""}`}
            style={{ fontSize: u(0.8), padding: `${u(0.42)} 0` }}
          >
            {r}
          </span>
        ))}
      </div>
    </Shell>
  );
}

/** Lenguinis Satz zum Schritt – über ihm im Bild */
function Bubble({ text, lang }: { text: string; lang: LessonLang }) {
  return (
    <div className="fl-in absolute left-[76.8%] top-[12%] w-[20.6%] rounded-[1.1cqw] bg-white px-[1.3cqw] py-[1cqw] text-[#1C120C] shadow-[0_1cqw_2.6cqw_rgba(42,24,16,0.2)]">
      <p lang={lang} className="font-serif text-[1.32cqw] leading-[1.35]">
        {text}
      </p>
      <span aria-hidden="true" className="absolute left-[18%] top-full h-0 w-0 border-x-[0.8cqw] border-t-[1cqw] border-x-transparent border-t-white" />
    </div>
  );
}

