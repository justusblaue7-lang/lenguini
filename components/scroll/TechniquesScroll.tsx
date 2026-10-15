"use client";

import type { CSSProperties, ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { reducedMotionNow } from "@/lib/motion";
import { createPaperScene } from "@/lib/neuro/paper-scene";
import { Beat, PinnedStage } from "./PinnedStage";

/**
 * Lerntechniken: die drei Bubbles (A Feynman, B Situiertes Lernen, C Active Recall)
 * als kurze, gescrubbte Szene. Wenig Scrollstrecke (rund drei Bildschirmhöhen), damit
 * man das Seitenende schnell erreicht; jede Technik bekommt ein kurzes Bild und einen
 * Erklärtext. Alle drei laufen an einem Wort ("Meritokratie"):
 *
 *   A  Feynman-Technik: 1. alles frei aufschreiben und zeichnen (freies Assoziieren),
 *      2. dem Kind, dem Teenager und der Politikwissenschaftlerin erklären; wo man
 *      stockt, ist die Lücke. Ergebnis: der in Bausteine zerlegte Begriff.
 *   B  Situiertes Lernen: die Bausteine wandern in ein Projekt, an einem Beispiel aus
 *      der Lebenswelt der Lernenden ("Meine Startlinie"), und werden dort angewendet.
 *   C  Active Recall: erst die Frage, dann die Antwort; die Wiederholung kommt, kurz
 *      bevor man vergisst (Spaced Repetition).
 *
 * Bubbles und Bilder sind DOM, kein Canvas: PinnedStage setzt an `data-scrub`-Elementen
 * den lokalen Fortschritt `--k` (0..1 zwischen data-from und data-to), und alles Bewegte
 * ist CSS aus `--k` (clamp/calc). Die Bubbles hängen an `data-step` (Schwellen STEPS) und
 * `--p` des Stage-Elements. Ein Tipp auf eine Bubble scrollt zur jeweiligen Station.
 */

const STEPS = [0, 0.1, 0.33, 0.585, 0.85];

/** Rampe 0..1 von a bis b des lokalen Fortschritts --k. */
const ramp = (a: number, b: number) => `clamp(0, (var(--k) - ${a}) / ${b - a}, 1)`;
/** Dieselbe Rampe als Smoothstep. */
const ease = (a: number, b: number) => {
  const x = ramp(a, b);
  return `calc(${x} * ${x} * (3 - 2 * ${x}))`;
};
const rise = (a: number, b: number, dy = 10): CSSProperties => ({
  opacity: ease(a, b),
  transform: `translateY(calc((1 - ${ease(a, b)}) * ${dy}px))`,
});
const wipe = (a: number, b: number): CSSProperties => ({
  clipPath: `inset(-4px calc((1 - ${ease(a, b)}) * 100%) -4px 0)`,
});
/** Strich zeichnen (Pfad mit pathLength=1). */
const draw = (a: number, b: number): CSSProperties => ({
  strokeDasharray: 1,
  strokeDashoffset: `calc(1 - ${ease(a, b)})`,
});

const BEATS = [
  {
    from: 0.0,
    to: 0.095,
    index: ["Lerntechniken", "Learning techniques"],
    de: [
      "Drei Techniken. Ein Ablauf.",
      "Jede Stunde läuft nach demselben Muster: Du bringst dein Wissen aufs Papier, wendest es an deinem Leben an und hältst es dann im Kopf. Wir zeigen es an einem Wort: Meritokratie.",
    ],
    en: [
      "Three techniques. One flow.",
      "Every lesson follows the same pattern: you get what you know onto paper, apply it to your own life, and then keep it in your head. We show it on one word: meritocracy.",
    ],
  },
  {
    from: 0.1,
    to: 0.205,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: [
      "Erst alles aufschreiben und zeichnen.",
      "Du assoziierst frei: Du schreibst und zeichnest auf Papier auf, was dir zum Begriff einfällt, ohne „richtig“ oder „falsch“. Üblich erklärt die Nachhilfe und du nickst.",
    ],
    en: [
      "First, write down and draw everything.",
      "You associate freely: you write and draw on paper whatever comes to mind about the term, with no “right” or “wrong”. Usually the tutor explains and you nod.",
    ],
  },
  {
    from: 0.21,
    to: 0.318,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: [
      "Dann erklärst du es dreimal anders.",
      "Einem Kind, einem Teenager, einer Politikwissenschaftlerin. Wo du stockst, ist die Lücke, und die schließen wir. Am Ende ist der Begriff in seine Bausteine zerlegt.",
    ],
    en: [
      "Then you explain it three ways.",
      "To a child, a teenager, a political scientist. Where you stall is the gap, and we close it. In the end the term is taken apart into its building blocks.",
    ],
  },
  {
    from: 0.33,
    to: 0.44,
    index: ["B · Situiertes Lernen", "B · Situated learning"],
    de: [
      "Dann übertragen wir ihn in dein Leben.",
      "Die zerlegten Bausteine wandern in ein Projekt, und zwar an ein Beispiel aus deiner Lebenswelt: Schule, Nebenjob, Familie, Hobby. Das Thema betrifft dich, nicht irgendeinen Lehrbuchfall.",
    ],
    en: [
      "Then we transfer it into your life.",
      "The building blocks move into a project, using an example from your own world: school, part-time job, family, hobby. The topic concerns you, not some textbook case.",
    ],
  },
  {
    from: 0.445,
    to: 0.57,
    index: ["B · Situiertes Lernen", "B · Situated learning"],
    de: [
      "Du wendest ihn an.",
      "Du schreibst, baust oder erzählst etwas, das dich selbst betrifft. Die Grammatik und die Wörter, die du dafür brauchst, holst du dir dabei selbst. Statt Regel und Lückentext.",
    ],
    en: [
      "You apply it.",
      "You write, build or tell something that concerns you. The grammar and the words you need for it, you pick up yourself along the way. Instead of a rule and a fill-in-the-blank.",
    ],
  },
  {
    from: 0.585,
    to: 0.695,
    index: ["C · Active Recall", "C · Active recall"],
    de: [
      "Erst abrufen, dann nachschauen.",
      "Üblich ist: Text nochmal lesen. Bei uns kommt erst die Frage. Das Sich-Anstrengen, sich zu erinnern, ist selbst schon der Lerneffekt.",
    ],
    en: [
      "Recall first, then check.",
      "Usually you re-read the text. With us the question comes first. The effort of remembering is itself the learning effect.",
    ],
  },
  {
    from: 0.7,
    to: 0.825,
    index: ["C · Active Recall", "C · Active recall"],
    de: [
      "Wiederholt, kurz bevor du vergisst.",
      "Ein Algorithmus wie bei Anki legt fest, wann es wiederkommt: Was leicht war, später, was schwer war, früher. So hält es länger, ohne dass du mehr Zeit brauchst.",
    ],
    en: [
      "Repeated just before you forget.",
      "An algorithm like Anki's decides when it comes back: later if it was easy, sooner if it was hard. So it lasts longer without costing you more time.",
    ],
  },
] as const;

const card = "rounded-2xl border border-[#8F3A1F]/16 bg-[#FFFBF4]/95 shadow-[0_14px_34px_rgba(86,34,18,0.10)]";

function Panel({ from, to, children, inLen = 0.03, outLen = 0.025 }: { from: number; to: number; children: ReactNode; inLen?: number; outLen?: number }) {
  return (
    <div
      data-beat=""
      data-scrub=""
      data-from={from}
      data-to={to}
      data-in={inLen}
      data-out={outLen}
      aria-hidden="true"
      className="pointer-events-none invisible absolute inset-0 flex items-center justify-center opacity-0"
    >
      <div className="tb-panel w-full max-w-[22rem] sm:max-w-[26rem]">{children}</div>
    </div>
  );
}

function Tag({ children, tone = "ink" }: { children: ReactNode; tone?: "ink" | "orange" }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 font-mono text-[0.58rem] font-semibold uppercase tracking-[0.14em] ${
        tone === "orange" ? "bg-[#F26A21] text-white" : "bg-[#24150F]/8 text-[#24150F]/60"
      }`}
    >
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Bubbles (Orbit)
// ---------------------------------------------------------------------------

/** Tipp auf eine Bubble: zur Station scrollen (Fortschritt p innerhalb der Szene). */
function jumpTo(p: number) {
  const spacer = document.getElementById("lerntechniken");
  if (!spacer) return;
  const top = spacer.getBoundingClientRect().top + window.scrollY;
  const y = top + p * (spacer.offsetHeight - window.innerHeight);
  window.scrollTo({ top: y, behavior: reducedMotionNow() ? "auto" : "smooth" });
}

function Orbit() {
  const t = useT();
  const bubbles = [
    {
      i: 0,
      letter: "A",
      short: "Feynman",
      full: "Feynman Technique",
      p: 0.105,
      pos: "left-[17%] top-[50%] lg:left-[27.5%] lg:top-[23.3%]",
      size: "h-[4.4rem] w-[4.4rem] lg:h-32 lg:w-32 xl:h-36 xl:w-36",
      label: t("A: Feynman-Technik", "A: Feynman technique"),
    },
    {
      i: 1,
      letter: "B",
      short: t("Projekt", "Project"),
      full: t("Situiertes Lernen", "Situated learning"),
      p: 0.335,
      pos: "left-[50%] top-[50%] lg:left-[50%] lg:top-[73.3%]",
      size: "h-[5.2rem] w-[5.2rem] lg:h-40 lg:w-40 xl:h-44 xl:w-44",
      label: t("B: Situiertes Lernen", "B: Situated learning"),
    },
    {
      i: 2,
      letter: "C",
      short: "Recall",
      full: "Active Recall",
      p: 0.59,
      pos: "left-[83%] top-[50%] lg:left-[72.5%] lg:top-[23.3%]",
      size: "h-[4.4rem] w-[4.4rem] lg:h-32 lg:w-32 xl:h-36 xl:w-36",
      label: t("C: Active Recall", "C: Active recall"),
    },
  ];

  return (
    <div className="relative aspect-[7/2] w-full max-w-[22rem] shrink-0 lg:aspect-[4/3] lg:w-[26rem] lg:max-w-none xl:w-[30rem]">
      {/* Verbindungen: erst A→B, dann B→C (Mobil in einer Reihe, Desktop als Dreieck) */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full lg:hidden" viewBox="0 0 350 100" fill="none" aria-hidden="true">
        <path d="M 78 50 L 160 50" stroke="#F26A21" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: "calc(1 - clamp(0, (var(--p) - 0.1) / 0.1, 1))" }} />
        <path d="M 190 50 L 272 50" stroke="#F26A21" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: "calc(1 - clamp(0, (var(--p) - 0.33) / 0.1, 1))" }} />
      </svg>
      <svg className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block" viewBox="0 0 400 300" fill="none" aria-hidden="true">
        <path d="M 110 118 L 196 152" stroke="#F26A21" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: "calc(1 - clamp(0, (var(--p) - 0.1) / 0.1, 1))" }} />
        <path d="M 290 118 L 204 152" stroke="#F26A21" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: "calc(1 - clamp(0, (var(--p) - 0.33) / 0.1, 1))" }} />
      </svg>

      {bubbles.map((b) => (
        <button
          key={b.i}
          type="button"
          data-i={b.i}
          aria-label={b.label}
          onClick={() => jumpTo(b.p)}
          className={`tb pointer-events-auto absolute ${b.pos} ${b.size} flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center rounded-full border border-[#8F3A1F]/14 bg-[#FFFBF4] text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F26A21]/60`}
          style={{ opacity: `clamp(0, (var(--p) + ${0.02 + b.i * 0.02}) / 0.05, 1)` }}
        >
          <span className="tb-letter font-mono text-[0.55rem] font-semibold uppercase tracking-[0.16em] text-[#F26A21]/70">{b.letter}</span>
          <span className="mt-0.5 px-1 text-[0.68rem] font-semibold leading-tight text-[#1C120C] lg:hidden">{b.short}</span>
          <span className="mt-1 hidden px-2 text-sm font-semibold leading-tight text-[#1C120C] lg:block">
            {b.i === 1 ? (
              <span className="font-serif text-xl leading-[1.05] tracking-[-0.03em]">
                <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">{t("Situiertes", "Situated")}</span>
                <span className="block text-[#1C120C]">{t("Lernen", "Learning")}</span>
              </span>
            ) : (
              b.full
            )}
          </span>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Start: das Beispiel
// ---------------------------------------------------------------------------

function IntroPanel() {
  const t = useT();
  const steps = [
    { k: "A", text: t("Aufschreiben und erklären", "Write down and explain") },
    { k: "B", text: t("Auf dein Leben anwenden", "Apply to your life") },
    { k: "C", text: t("Abrufen und wiederholen", "Recall and repeat") },
  ];
  return (
    <Panel from={-0.05} to={0.095} inLen={0.05}>
      <div className={`${card} px-5 py-4 sm:px-6 sm:py-5`}>
        <Tag>{t("Unser Beispiel", "Our example")}</Tag>
        <p className="mt-3 font-serif text-[1.9rem] font-medium leading-none tracking-[-0.03em] text-[#24150F] sm:text-[2.3rem]" style={wipe(0.0, 0.3)}>
          {t("Meritokratie", "Meritocracy")}
        </p>
        <ul className="mt-4 space-y-2">
          {steps.map((s, i) => (
            <li key={s.k} className="flex items-center gap-3 text-[0.85rem] text-[#24150F]" style={rise(0.25 + i * 0.2, 0.45 + i * 0.2, 8)}>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F26A21] font-mono text-[0.68rem] font-bold text-white">{s.k}</span>
              {s.text}
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// A1: frei assoziieren, aufschreiben und zeichnen
// ---------------------------------------------------------------------------

const NOTES = [
  { x: 56, y: 38, text: "Leistung", path: "M 112 74 Q 92 52 80 42", anchor: "middle" as const },
  { x: 266, y: 40, text: "fair?", path: "M 208 74 Q 238 54 254 46", anchor: "middle" as const },
  { x: 62, y: 146, text: "Startlinie", path: "M 114 96 Q 94 122 84 136", anchor: "middle" as const },
  { x: 262, y: 144, text: "Verdienst", path: "M 206 96 Q 232 120 246 134", anchor: "middle" as const },
];

function AssociatePanel() {
  const t = useT();
  const notes = [t("Leistung", "merit"), t("fair?", "fair?"), t("Startlinie", "starting line"), t("Verdienst", "reward")];
  return (
    <Panel from={0.1} to={0.205}>
      <div className={`${card} px-3 pb-3 pt-3 sm:px-4`}>
        <div className="flex items-center justify-between px-1">
          <Tag>{t("Schritt 1 · Frei assoziieren", "Step 1 · Free association")}</Tag>
          <span className="hidden font-mono text-[0.56rem] uppercase tracking-[0.12em] text-[#24150F]/45 sm:inline">{t("schreiben + zeichnen", "write + draw")}</span>
        </div>
        <svg viewBox="0 0 320 170" className="mt-2 block w-full" aria-hidden="true">
          {/* Papier-Punktraster */}
          <defs>
            <pattern id="tb-dots" width="14" height="14" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="0.9" fill="#8F3A1F" fillOpacity="0.16" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="320" height="170" rx="10" fill="url(#tb-dots)" />
          {/* Mitte */}
          <ellipse cx="160" cy="85" rx="62" ry="22" fill="#FFF6EC" stroke="#24150F" strokeWidth="1.6" pathLength={1} style={draw(0.0, 0.14)} />
          <text x="160" y="91" textAnchor="middle" fontSize="16" fontFamily="Georgia, serif" fontStyle="italic" fill="#24150F" style={{ opacity: ease(0.08, 0.18) }}>
            {t("Meritokratie", "Meritocracy")}
          </text>
          {/* Assoziationen */}
          {NOTES.map((n, i) => {
            const a = 0.16 + i * 0.14;
            return (
              <g key={n.text}>
                <path d={n.path} fill="none" stroke="#C65220" strokeWidth="1.4" strokeLinecap="round" pathLength={1} style={draw(a, a + 0.1)} />
                <text x={n.x} y={n.y} textAnchor={n.anchor} fontSize="14" fontFamily="Georgia, serif" fontStyle="italic" fill="#3A1D12" style={{ opacity: ease(a + 0.07, a + 0.14) }}>
                  {notes[i]}
                </text>
              </g>
            );
          })}
          {/* Zeichnungen: Leiter (Aufstieg) und Waage (Fairness) */}
          <g fill="none" stroke="#24150F" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.8">
            <path d="M 16 62 L 16 110 M 32 62 L 32 110 M 16 74 L 32 74 M 16 87 L 32 87 M 16 100 L 32 100" pathLength={1} style={draw(0.72, 0.84)} />
            <path d="M 292 62 L 292 108 M 274 72 L 310 72 M 274 72 L 268 90 M 274 72 L 280 90 M 262 90 Q 274 98 286 90 M 310 72 L 304 90 M 310 72 L 316 90 M 298 90 Q 310 98 322 90" pathLength={1} style={draw(0.84, 0.97)} />
          </g>
        </svg>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// A2: dreimal erklären, Lücke finden, Bausteine
// ---------------------------------------------------------------------------

const AUDIENCES = [
  {
    icon: "🎒",
    label: ["Grundschüler", "Primary schooler"],
    text: ["Wettrennen: Gewinnen soll, wer am schnellsten läuft. Manche Kinder starten weiter vorn.", "A race: the fastest should win. Some kids start further ahead."],
  },
  {
    icon: "🎧",
    label: ["Jugendlicher", "Teenager"],
    text: ["„Streng dich an“ stimmt oft. Aber „Verdienst“ zählt mit, wer mit Nachhilfe startet.", "“Work hard” is often true. But “merit” counts who starts with tutoring."],
  },
  {
    icon: "🎓",
    label: ["Politikwissenschaftlerin", "Political scientist"],
    text: ["Status nach Leistung. Wunder Punkt: Die Messung trägt ungleiche Startbedingungen schon in sich.", "Status by performance. Sore point: the measuring carries unequal starting conditions."],
  },
] as const;

function ExplainPanel() {
  const t = useT();
  const blocks = [t("Leistung", "Merit"), t("Verdienst", "Reward"), t("Startlinie", "Starting line")];
  return (
    <Panel from={0.21} to={0.318}>
      <div className="flex flex-col gap-1.5">
        <div className="px-1">
          <Tag>{t("Schritt 2 · Erklären", "Step 2 · Explain")}</Tag>
        </div>
        {AUDIENCES.map((a, i) => (
          <div key={a.label[0]} className={`${card} relative flex items-start gap-2 px-3 py-2`} style={rise(0.02 + i * 0.17, 0.17 + i * 0.17, 10)}>
            <span className="mt-0.5 text-base leading-none" aria-hidden="true">
              {a.icon}
            </span>
            <p className="text-[0.7rem] leading-[1.05rem] text-[#6B3B24] sm:text-[0.78rem] sm:leading-[1.15rem]">
              <span className="font-semibold text-[#24150F]">{t(a.label[0], a.label[1])}: </span>
              {t(a.text[0], a.text[1])}
            </p>
            {i === 1 && (
              <>
                <span className="absolute -right-1 -top-2 rounded-full bg-[#E8A317] px-2 py-0.5 font-mono text-[0.52rem] font-bold uppercase tracking-[0.1em] text-[#24150F]" style={{ opacity: `calc(${ease(0.36, 0.44)} * (1 - ${ease(0.6, 0.66)}))` }}>
                  {t("Lücke", "Gap")}
                </span>
                <span className="absolute -right-1 -top-2 rounded-full bg-[#2E7D46] px-2 py-0.5 font-mono text-[0.52rem] font-bold uppercase tracking-[0.1em] text-white" style={{ opacity: ease(0.62, 0.7) }}>
                  {t("Lücke geschlossen ✓", "Gap closed ✓")}
                </span>
              </>
            )}
          </div>
        ))}
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 px-1" style={rise(0.74, 0.86, 6)}>
          <span className="font-mono text-[0.56rem] uppercase tracking-[0.12em] text-[#24150F]/55">{t("Bausteine", "Building blocks")}</span>
          {blocks.map((b, i) => (
            <span key={b} className="rounded-full border border-dashed border-[#F26A21]/60 bg-[#FFFBF4] px-2.5 py-1 text-[0.72rem] font-semibold text-[#8F3A1F]" style={rise(0.78 + i * 0.07, 0.88 + i * 0.07, 6)}>
              {b}
            </span>
          ))}
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// B1: Bausteine + Lebenswelt → Projekt
// ---------------------------------------------------------------------------

function TransferPanel() {
  const t = useT();
  const blocks = [t("Leistung", "Merit"), t("Verdienst", "Reward"), t("Startlinie", "Starting line")];
  const world = [
    { icon: "🎒", label: t("Schule", "School") },
    { icon: "🛒", label: t("Nebenjob", "Part-time job") },
    { icon: "🏠", label: t("Familie", "Family") },
    { icon: "⚽", label: t("Hobby", "Hobby") },
  ];
  const connector = (a: number, b: number) => <div className="mx-auto h-3.5 w-px origin-top bg-[#F26A21]/55" style={{ transform: `scaleY(${ease(a, b)})` }} />;
  return (
    <Panel from={0.33} to={0.44}>
      <div className={`${card} px-3.5 py-3 sm:px-4`}>
        <div style={rise(0.0, 0.16, 8)}>
          <p className="font-mono text-[0.56rem] uppercase tracking-[0.12em] text-[#24150F]/50">{t("Bausteine aus A", "Building blocks from A")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {blocks.map((b) => (
              <span key={b} className="rounded-full border border-dashed border-[#F26A21]/60 bg-[#FFF6EC] px-2.5 py-1 text-[0.72rem] font-semibold text-[#8F3A1F]">
                {b}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-2.5" style={rise(0.2, 0.36, 8)}>
          <p className="font-mono text-[0.56rem] uppercase tracking-[0.12em] text-[#24150F]/50">{t("Deine Lebenswelt", "Your own world")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {world.map((w, i) => (
              <span
                key={w.label}
                className="rounded-full border px-2.5 py-1 text-[0.72rem] font-semibold"
                style={{
                  borderColor: i === 1 ? `color-mix(in srgb, #F26A21 calc(${ease(0.46, 0.58)} * 100%), rgba(143,58,31,0.18))` : "rgba(143,58,31,0.18)",
                  background: i === 1 ? `color-mix(in srgb, #FFE3CF calc(${ease(0.46, 0.58)} * 100%), #FFFBF4)` : "#FFFBF4",
                  color: "#3A1D12",
                  opacity: i === 1 ? 1 : `calc(1 - 0.45 * ${ease(0.46, 0.58)})`,
                }}
              >
                {w.icon} {w.label}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-1.5">{connector(0.58, 0.7)}</div>
        <div className="rounded-xl border border-[#F26A21]/40 bg-[#FFF3EA] px-3 py-2" style={rise(0.68, 0.86, 8)}>
          <p className="font-mono text-[0.56rem] font-semibold uppercase tracking-[0.12em] text-[#C65220]">{t("Projekt", "Project")}</p>
          <p className="font-serif text-[1.05rem] leading-tight text-[#24150F]">{t("„Meine Startlinie“", "“My starting line”")}</p>
          <p className="text-[0.7rem] leading-4 text-[#6B3B24]">{t("Beispiel: dein Nebenjob neben der Schule", "Example: your part-time job next to school")}</p>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// B2: im Projekt anwenden
// ---------------------------------------------------------------------------

function ApplyPanel() {
  const t = useT();
  return (
    <Panel from={0.445} to={0.57}>
      <div className="overflow-hidden rounded-2xl border border-[#F26A21]/28 bg-[#FFFBF4] shadow-[0_16px_38px_rgba(86,34,18,0.12)]">
        <div className="flex items-center justify-between border-b border-[#8F3A1F]/10 bg-[#FFF6EC] px-3.5 py-2">
          <span className="font-mono text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-[#C65220]">{t("Projekt · „Meine Startlinie“", "Project · “My starting line”")}</span>
          <span className="font-mono text-[0.54rem] uppercase tracking-[0.12em] text-[#24150F]/45">{t("Englisch", "English")}</span>
        </div>
        <div
          className="px-3.5 py-2.5 font-serif text-[0.8rem] leading-[1.75rem] text-[#3A1D12] sm:text-[0.9rem]"
          style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 27px, rgba(143,58,31,0.10) 27px, rgba(143,58,31,0.10) 28px)" }}
        >
          <span className="block" style={wipe(0.05, 0.3)}>
            Dad lost his job the year I turned sixteen, so I&apos;ve stacked shelves every weekend since.
          </span>
          <span className="block" style={wipe(0.28, 0.62)}>
            My classmates spent those Saturdays at revision workshops.{" "}
            <span className="rounded bg-[#F26A21]/16 px-1 font-semibold text-[#8F3A1F] underline decoration-[#F26A21]/55 decoration-2 underline-offset-2">If I hadn&apos;t needed that money, I&apos;d have had the same shot</span> they did.
          </span>
        </div>
        <div className="border-t border-[#8F3A1F]/10 bg-[#FFFBF4] px-3.5 py-2 text-[0.7rem] leading-4 text-[#6B3B24]" style={rise(0.7, 0.88, 6)}>
          {t("Du liest es in der nächsten Stunde vor, und daraus wird ein echtes Gespräch.", "You read it aloud next lesson, and it turns into a real conversation.")}
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// C1: Flip-Karte
// ---------------------------------------------------------------------------

function FlipPanel() {
  const t = useT();
  const flip = `calc(${ease(0.35, 0.68)} * 180deg)`;
  return (
    <Panel from={0.585} to={0.695}>
      <div className="mx-auto w-full max-w-[19rem] sm:max-w-[22rem]" style={{ perspective: "1400px" }}>
        <div className="relative h-44 w-full sm:h-48" style={{ transformStyle: "preserve-3d", transform: `rotateY(${flip})` }}>
          <div className={`${card} absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center`} style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
            <Tag>{t("Verständnis-Check", "Understanding check")}</Tag>
            <span className="font-serif text-[1rem] leading-snug text-[#24150F] sm:text-[1.1rem]">
              {t("Meritokratie: Wer sich anstrengt, kommt nach oben. Was übersieht dieser Satz?", "Meritocracy: work hard and you'll rise. What does that sentence overlook?")}
            </span>
            <span className="text-[0.7rem] text-[#8F3A1F]/65">{t("Erst selbst beantworten, dann aufdecken", "Answer it yourself first, then flip")}</span>
          </div>
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#F26A21]/40 bg-[#FFF3EA] p-4 text-center shadow-[0_14px_34px_rgba(86,34,18,0.12)]"
            style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
          >
            <Tag tone="orange">{t("Kern der Antwort", "The gist")}</Tag>
            <span className="font-serif text-[1.3rem] leading-tight text-[#24150F]">{t("Ungleiche Startlinien", "Unequal starting lines")}</span>
            <span className="text-[0.74rem] leading-[1.1rem] text-[#6B3B24]">
              {t("„Verdienst“ misst oft mit, wer von Anfang an Bücher, Nachhilfe und Kontakte hatte, nicht die Anstrengung allein.", "“Merit” quietly measures who had books, tutoring and contacts from the start, not effort alone.")}
            </span>
          </div>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// C2: Bewertung und Vergessenskurve
// ---------------------------------------------------------------------------

const CURVE = "M 14 14 C 40 14 52 70 74 84 L 74 18 C 100 18 112 62 140 74 L 140 22 C 170 22 186 52 222 62 L 222 28 C 250 28 268 40 296 44";
const BASELINE = "M 14 14 C 40 14 52 70 74 84 C 110 106 200 108 296 110";
const RECALLS = [74, 140, 222];

function CurvePanel() {
  const t = useT();
  const ratings = [
    { label: t("Nochmal", "Again"), color: "#C1432B" },
    { label: t("Schwer", "Hard"), color: "#C65220" },
    { label: t("Gut", "Good"), color: "#3FA34D" },
    { label: t("Leicht", "Easy"), color: "#2E7D46" },
  ];
  return (
    <Panel from={0.7} to={0.825}>
      <div className={`${card} px-3.5 pb-3 pt-3 sm:px-4`}>
        <div className="grid grid-cols-4 gap-1.5" style={rise(0.0, 0.14, 8)}>
          {ratings.map((r, i) => {
            const picked = i === 2;
            return (
              <div
                key={r.label}
                className="rounded-lg border px-1 py-1.5 text-center text-[0.68rem] font-semibold sm:text-[0.74rem]"
                style={{
                  borderColor: "rgba(143,58,31,0.16)",
                  background: picked ? `color-mix(in srgb, ${r.color} calc(${ease(0.1, 0.2)} * 100%), #FFFBF4)` : "#FFFBF4",
                  color: picked ? `color-mix(in srgb, #FFFFFF calc(${ease(0.1, 0.2)} * 100%), #24150F)` : "#24150F",
                }}
              >
                {r.label}
              </div>
            );
          })}
        </div>
        <p className="mt-1.5 text-center text-[0.72rem] leading-[1.1rem] text-[#6B3B24]" style={rise(0.18, 0.3, 6)}>
          {t("Du sagst, wie leicht es war.", "You say how easy it was.")} <span className="font-semibold text-[#2E7D46]">{t("Nächste Wiederholung: in 4 Tagen", "Next review: in 4 days")}</span>
        </p>
        <svg viewBox="0 0 310 124" className="mt-1.5 block w-full" aria-hidden="true">
          <line x1="14" y1="112" x2="300" y2="112" stroke="#24150F" strokeOpacity="0.4" />
          <line x1="14" y1="10" x2="14" y2="112" stroke="#24150F" strokeOpacity="0.4" />
          <path d={BASELINE} fill="none" stroke="#24150F" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="0.012 0.012" pathLength={1} style={{ opacity: ease(0.25, 0.4) }} />
          <path d={CURVE} fill="none" stroke="#24150F" strokeWidth="2.2" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: `calc(1 - ${ease(0.3, 0.88)})` }} />
          {RECALLS.map((x, i) => (
            <g key={x} style={{ opacity: ease(0.4 + i * 0.16, 0.48 + i * 0.16) }}>
              <line x1={x} y1="112" x2={x} y2="22" stroke="#24150F" strokeOpacity="0.25" strokeDasharray="2 3" />
              <circle cx={x} cy={i === 0 ? 18 : i === 1 ? 22 : 28} r="4" fill="#F26A21" stroke="#24150F" strokeWidth="1" />
              <text x={x} y="10" textAnchor="middle" fontSize="8.5" fontFamily="ui-monospace, Menlo, monospace" fill="#24150F" fillOpacity="0.7">
                {i + 1}
              </text>
            </g>
          ))}
          <text x="296" y="123" textAnchor="end" fontSize="8.5" fontFamily="ui-monospace, Menlo, monospace" fill="#24150F" fillOpacity="0.5">
            {t("Zeit", "time")}
          </text>
        </svg>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[0.64rem] text-[#24150F]/60">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-[#24150F] bg-[#F26A21]" />
            {t("Wiederholung", "Review")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-px w-5 border-t border-dashed border-[#24150F]/60" />
            {t("ohne Wiederholung", "no repetition")}
          </span>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Abschluss: das Wort in drei Schritten
// ---------------------------------------------------------------------------

function RecapPanel() {
  const t = useT();
  const rows = [
    { k: "A", text: t("aufgeschrieben, gezeichnet und erklärt", "written down, drawn and explained") },
    { k: "B", text: t("im eigenen Projekt angewendet", "applied in your own project") },
    { k: "C", text: t("abrufbar und im Takt wiederholt", "retrievable and reviewed on schedule") },
  ];
  return (
    <Panel from={0.845} to={1.02} inLen={0.04}>
      <div className="flex flex-col gap-2">
        <p className="px-1 font-serif text-[1.5rem] leading-none tracking-[-0.03em] text-[#24150F]" style={rise(0.0, 0.2, 8)}>
          {t("Meritokratie", "Meritocracy")}
        </p>
        {rows.map((r, i) => (
          <div key={r.k} className={`${card} flex items-center gap-3 px-3.5 py-2.5`} style={rise(0.12 + i * 0.2, 0.34 + i * 0.2, 12)}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F26A21] font-mono text-[0.7rem] font-bold text-white">{r.k}</span>
            <p className="text-[0.84rem] leading-5 text-[#24150F]">
              {r.text} <span className="text-[#2E7D46]">✓</span>
            </p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Fallback bei reduzierter Bewegung: dieselben Inhalte als ruhige Liste
// ---------------------------------------------------------------------------

function StaticTechniques() {
  const t = useT();
  const groups = [
    { k: "A", title: t("Feynman-Technik", "Feynman technique"), beats: [BEATS[1], BEATS[2]] },
    { k: "B", title: t("Situiertes Lernen", "Situated learning"), beats: [BEATS[3], BEATS[4]] },
    { k: "C", title: "Active Recall", beats: [BEATS[5], BEATS[6]] },
  ];
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 text-[#24150F] sm:py-24">
      <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{t("Lerntechniken", "Learning techniques")}</p>
      <h2 className="mt-3 font-serif text-3xl font-medium leading-[1.02] tracking-[-0.035em] sm:text-5xl">{t(BEATS[0].de[0], BEATS[0].en[0])}</h2>
      <p className="mt-4 max-w-xl text-base leading-7 opacity-75">{t(BEATS[0].de[1], BEATS[0].en[1])}</p>
      <div className="mt-10 space-y-6">
        {groups.map((g) => (
          <div key={g.k} className={`${card} p-5 sm:p-6`}>
            <p className="flex items-center gap-3 text-lg font-semibold">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F26A21] font-mono text-sm font-bold text-white">{g.k}</span>
              {g.title}
            </p>
            <ul className="mt-3 space-y-3">
              {g.beats.map((b) => (
                <li key={b.de[0]} className="text-[0.95rem] leading-6">
                  <span className="font-semibold">{t(b.de[0], b.en[0])}</span> <span className="text-[#6B3B24]">{t(b.de[1], b.en[1])}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Szene
// ---------------------------------------------------------------------------

export function TechniquesScroll() {
  const t = useT();
  const finalTitle = t("Aufschreiben, anwenden, abrufen.", "Write down, apply, recall.");
  const finalSub = t(
    "In jeder Stunde, an deinem Thema, in deinem Tempo. Das unterscheidet uns von Nachhilfe, die nur Stoff wiederholt.",
    "In every lesson, on your topic, at your pace. That is what sets us apart from tutoring that only repeats material.",
  );

  return (
    <PinnedStage
      id="lerntechniken"
      label={t("Die drei Lerntechniken am Beispiel Meritokratie", "The three learning techniques, shown on the example of meritocracy")}
      scrollVh={340}
      scrollVhMobile={300}
      createScene={createPaperScene}
      background="#EFE0CC"
      ambient={false}
      steps={STEPS}
      reducedFallback={<StaticTechniques />}
      srContent={
        <>
          <h2>{t("Die drei Lerntechniken am Beispiel Meritokratie", "The three learning techniques, shown on the example of meritocracy")}</h2>
          <ol>
            {BEATS.map((b) => (
              <li key={b.de[0]}>
                {t(b.index[0], b.index[1])}: {t(b.de[0], b.en[0])} {t(b.de[1], b.en[1])}
              </li>
            ))}
          </ol>
          <p>
            {finalTitle} {finalSub}
          </p>
        </>
      }
    >
      {/* Bühne: Bubbles (Mobil oben als Reihe, Desktop links als Dreieck) und daneben bzw. darunter das Bild */}
      <div className="tb-stage pointer-events-none absolute inset-x-0 top-[92px] z-[5] flex flex-col items-center gap-1 px-5 lg:top-[104px] lg:flex-row lg:justify-center lg:gap-16 xl:gap-24" style={{ bottom: "calc(var(--inset-b, 220px) + 8px)" }}>
        <Orbit />
        <div className="relative min-h-0 w-full flex-1 lg:h-full lg:max-w-[28rem]">
          <IntroPanel />
          <AssociatePanel />
          <ExplainPanel />
          <TransferPanel />
          <ApplyPanel />
          <FlipPanel />
          <CurvePanel />
          <RecapPanel />
        </div>
      </div>

      {BEATS.map((b) => (
        <Beat key={b.de[0]} from={b.from} to={b.to} index={t(b.index[0], b.index[1])} title={t(b.de[0], b.en[0])} sub={t(b.de[1], b.en[1])} tone="light" inLen={0.03} scrim />
      ))}
      <Beat from={0.85} to={1.02} index={t("Lerntechniken", "Learning techniques")} title={finalTitle} sub={finalSub} tone="light" size="lg" inLen={0.035} scrim />
    </PinnedStage>
  );
}
