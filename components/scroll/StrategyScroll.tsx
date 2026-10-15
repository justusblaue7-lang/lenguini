"use client";

import type { CSSProperties, ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { createPaperScene } from "@/lib/neuro/paper-scene";
import { Beat, PinnedStage } from "./PinnedStage";

/**
 * Strategy Scroll: die drei Lerntechniken an EINEM Beispiel ("Meritokratie") als
 * gepinnte Scroll-Szene. Sie ersetzt die frühere Orbit-Auswahl (drei Bubbles zum
 * Antippen): statt Technik für Technik anzuklicken, läuft man beim Scrollen durch
 * dasselbe Wort –
 *
 *   Start  Üblich: Definition auswendig lernen, nach einer Woche weg
 *   A      Feynman-Technik: erst selbst erklären, ein Bild bauen, für drei
 *          Zielgruppen vereinfachen – dort, wo man stockt, sitzt die Lücke
 *   B      Situiertes Lernen: Sprache entsteht an einem eigenen Projekt
 *          ("Meine Startlinie"), nicht an einer Formel
 *   C      Active Recall: erst die Frage, dann die Antwort; die Wiederholung
 *          kommt, kurz bevor man vergisst (Spaced Repetition)
 *
 * Jede Station sagt in einem Satz, was sie ist, was bei uns anders läuft als in der
 * üblichen Nachhilfe und woran man es am Beispiel sieht. Die Bühnenelemente sind
 * DOM, kein Canvas: PinnedStage setzt an jedem `data-scrub`-Element den lokalen
 * Fortschritt `--k` (0..1 zwischen data-from und data-to), und alles Bewegte hier
 * ist reines CSS aus `--k` (clamp/calc) – so scrubbt jedes Detail mit dem Daumen.
 *
 * Die Zeitfenster der Panels und Textblöcke müssen zueinander passen (siehe PANELS).
 */

const STEPS = [0, 0.115, 0.44, 0.69, 0.93];

/** Rampe 0..1 von a bis b des lokalen Fortschritts --k. */
const ramp = (a: number, b: number) => `clamp(0, (var(--k) - ${a}) / ${b - a}, 1)`;
/** Dieselbe Rampe als Smoothstep. */
const ease = (a: number, b: number) => {
  const x = ramp(a, b);
  return `calc(${x} * ${x} * (3 - 2 * ${x}))`;
};
/** Einblenden von a bis b: Deckkraft plus kleiner Versatz von unten. */
const rise = (a: number, b: number, dy = 12): CSSProperties => ({
  opacity: ease(a, b),
  transform: `translateY(calc((1 - ${ease(a, b)}) * ${dy}px))`,
});
/** Von links nach rechts aufdecken (Tippen, Schreiben, Wischen). */
const wipe = (a: number, b: number): CSSProperties => ({
  clipPath: `inset(-4px calc((1 - ${ease(a, b)}) * 100%) -4px 0)`,
});

const BEATS = [
  {
    from: 0.0,
    to: 0.118,
    index: ["Start", "Start"],
    de: [
      "Ein Wort. Drei Techniken.",
      "Nehmen wir „Meritokratie“. Üblich ist: Definition abschreiben, auswendig lernen, nach einer Woche vergessen. Wir zeigen dir, wie wir stattdessen an genau diesem Wort arbeiten.",
    ],
    en: [
      "One word. Three techniques.",
      "Take “meritocracy”. The usual way: copy the definition, memorise it, forget it within a week. Here is how we work on exactly this word instead.",
    ],
  },
  {
    from: 0.125,
    to: 0.228,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: [
      "Erst erklärst du.",
      "Üblich erklärt die Nachhilfe und du nickst. Bei uns schreibst du zuerst auf, was du schon weißt, in eigenen Worten. So sehen wir sofort, was sitzt und was nicht.",
    ],
    en: [
      "You explain first.",
      "Usually the tutor explains and you nod along. With us you first write down what you already know, in your own words. That shows right away what holds and what does not.",
    ],
  },
  {
    from: 0.235,
    to: 0.336,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: [
      "Dann machst du ein Bild daraus.",
      "Ein Bild zwingt dich, das Abstrakte konkret zu machen: Alle laufen gleich schnell, aber nicht alle starten an derselben Linie. Das ist Meritokratie auf einen Blick.",
    ],
    en: [
      "Then you turn it into a picture.",
      "A picture forces you to make the abstract concrete: everyone runs at the same speed, but not everyone starts on the same line. That is meritocracy at a glance.",
    ],
  },
  {
    from: 0.343,
    to: 0.432,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: [
      "Und erklärst es dreimal anders.",
      "Einem Grundschulkind, einem Teenager, einer Politikwissenschaftlerin. Wo du stockst oder in Fachwörter ausweichst, ist die Lücke. Genau dort setzen wir an.",
    ],
    en: [
      "And explain it three ways.",
      "To a primary schooler, a teenager, a political scientist. Where you stall or reach for jargon is the gap. That is exactly where we start.",
    ],
  },
  {
    from: 0.445,
    to: 0.55,
    index: ["B · Situiertes Lernen", "B · Situated learning"],
    de: [
      "Sprache entsteht im Projekt.",
      "Üblich sind Regeln und dann ein Lückentext. Bei uns schreibst du über etwas, das dich selbst betrifft: deine Startlinie. Die Grammatik holst du dir dabei selbst, weil du sie brauchst.",
    ],
    en: [
      "Language grows in a project.",
      "Usually you get a rule and then a fill-in-the-blank. With us you write about something that concerns you: your own starting line. You reach for the grammar yourself because you need it.",
    ],
  },
  {
    from: 0.558,
    to: 0.682,
    index: ["B · Situiertes Lernen", "B · Situated learning"],
    de: [
      "Dein Fall macht die Grammatik sinnvoll.",
      "Was dich betrifft, merkt sich das Gehirn besser. In der nächsten Stunde liest du deinen Text vor, und daraus wird ein echtes Gespräch statt einer Korrektur.",
    ],
    en: [
      "Your own case makes the grammar make sense.",
      "The brain remembers what concerns you better. Next lesson you read your text aloud, and it becomes a real conversation instead of a correction.",
    ],
  },
  {
    from: 0.7,
    to: 0.805,
    index: ["C · Active Recall", "C · Active recall"],
    de: [
      "Erst abrufen, dann nachschauen.",
      "Üblich ist: Text nochmal lesen. Bei uns kommt erst die Frage. Der Moment, in dem du dich anstrengst, dich zu erinnern, ist selbst schon der Lerneffekt.",
    ],
    en: [
      "Recall first, then check.",
      "Usually you re-read the text. With us the question comes first. The moment you struggle to remember is itself the learning effect.",
    ],
  },
  {
    from: 0.812,
    to: 0.918,
    index: ["C · Active Recall", "C · Active recall"],
    de: [
      "Wiederholt, kurz bevor du es vergisst.",
      "Ein Algorithmus wie bei Anki legt fest, wann das Wort wiederkommt: Was leicht war, später, was schwer war, früher. So sitzt es länger, ohne dass du mehr Zeit brauchst.",
    ],
    en: [
      "Repeated just before you forget it.",
      "An algorithm like Anki's decides when the word comes back: later if it was easy, sooner if it was hard. So it lasts longer without costing you more time.",
    ],
  },
] as const;

/** Karte im Papier-Look, wie auf den anderen Bühnen. */
const card = "rounded-2xl border border-[#8F3A1F]/16 bg-[#FFFBF4]/95 shadow-[0_14px_34px_rgba(86,34,18,0.10)]";

function Panel({ from, to, children, inLen = 0.035, outLen = 0.03 }: { from: number; to: number; children: ReactNode; inLen?: number; outLen?: number }) {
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
      <div className="sc-panel-inner w-full max-w-[22rem] sm:max-w-[30rem]">{children}</div>
    </div>
  );
}

function Tag({ children, tone = "ink" }: { children: ReactNode; tone?: "ink" | "orange" }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.16em] ${
        tone === "orange" ? "bg-[#F26A21] text-white" : "bg-[#24150F]/8 text-[#24150F]/60"
      }`}
    >
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Start: die übliche Methode – Definition, die verblasst
// ---------------------------------------------------------------------------

function UsualPanel() {
  const t = useT();
  return (
    <Panel from={-0.05} to={0.118} inLen={0.05}>
      <div className={`${card} px-5 py-5 sm:px-7 sm:py-6`}>
        <div className="flex items-center justify-between">
          <Tag>{t("Üblich", "The usual way")}</Tag>
          <span className="font-mono text-[0.6rem] uppercase tracking-[0.16em] text-[#24150F]/45">{t("Definition lernen", "Learn the definition")}</span>
        </div>
        <p className="mt-4 font-serif text-[2rem] font-medium leading-none tracking-[-0.03em] text-[#24150F] sm:text-[2.6rem]">{t("Meritokratie", "Meritocracy")}</p>
        <p
          className="mt-3 text-[0.95rem] leading-6 text-[#24150F]/80 sm:text-base"
          style={{ opacity: `calc(1 - 0.85 * ${ease(0.25, 0.95)})`, filter: `blur(calc(${ease(0.35, 0.95)} * 2.2px))` }}
        >
          {t("Gesellschaftsordnung, in der Positionen nach Leistung und Verdienst vergeben werden.", "A social order in which positions are allocated by performance and merit.")}
        </p>
        <div className="mt-5">
          <div className="flex justify-between font-mono text-[0.58rem] uppercase tracking-[0.14em] text-[#24150F]/50">
            <span>{t("Montag", "Monday")}</span>
            <span style={{ opacity: ease(0.45, 0.8) }}>{t("nächste Woche", "next week")}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#24150F]/10">
            <div className="h-full origin-left rounded-full bg-[#C65220]" style={{ transform: `scaleX(calc(1 - 0.88 * ${ease(0.15, 0.95)}))` }} />
          </div>
          <p className="mt-2 text-[0.72rem] leading-4 text-[#24150F]/55">{t("Erinnerung an die auswendig gelernte Definition (schematisch)", "Memory of the memorised definition (schematic)")}</p>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// A1: das Wort selbst eintippen, erste Gedanken
// ---------------------------------------------------------------------------

function ThoughtPanel() {
  const t = useT();
  const chips = [t("Leistung zählt", "merit counts"), t("fair?", "fair?"), t("… Startlinie?", "… starting line?")];
  return (
    <Panel from={0.125} to={0.228}>
      <div className={`${card} px-4 py-3.5 sm:px-5`}>
        <p className="font-mono text-[0.58rem] uppercase tracking-[0.16em] text-[#24150F]/45">{t("Dein Begriff", "Your term")}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="font-serif text-[1.7rem] font-medium leading-none tracking-[-0.03em] text-[#24150F] sm:text-[2.1rem]" style={wipe(0.04, 0.4)}>
            {t("Meritokratie", "Meritocracy")}
          </span>
          <span className="h-6 w-px animate-pulse bg-[#F26A21]" aria-hidden="true" />
        </div>
      </div>
      <div className="mx-auto h-7 w-px origin-top bg-[#F26A21]/45" style={{ transform: `scaleY(${ease(0.38, 0.52)})` }} />
      <div className="flex flex-wrap justify-center gap-2">
        {chips.map((c, i) => (
          <span
            key={c}
            className="rounded-full border border-dashed border-[#F26A21]/55 bg-[#FFFBF4] px-3.5 py-1.5 text-[0.8rem] font-semibold text-[#8F3A1F]"
            style={rise(0.5 + i * 0.13, 0.64 + i * 0.13, 10)}
          >
            {c}
          </span>
        ))}
      </div>
      <p className="mt-5 text-center text-[0.78rem] leading-5 text-[#24150F]/60" style={rise(0.78, 0.95, 6)}>
        {t("Alles, was dir einfällt – noch ohne Anspruch auf „richtig“.", "Whatever comes to mind, with no pressure to be “right” yet.")}
      </p>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// A2: das Bild – alle laufen gleich schnell, aber nicht von derselben Linie
// ---------------------------------------------------------------------------

const LANES = [
  { start: 122, y: 30 },
  { start: 88, y: 66 },
  { start: 54, y: 102 },
  { start: 20, y: 138 },
];
const RUN = 178; // gleiche Strecke für alle: wer weiter vorn startet, ist zuerst am Ziel
const FINISH = 304;

function RacePanel() {
  const t = useT();
  const run = ease(0.12, 0.88);
  return (
    <Panel from={0.235} to={0.336}>
      <div className={`${card} px-3 pb-4 pt-3 sm:px-5`}>
        <div className="flex items-center justify-between px-1">
          <Tag>{t("Das Bild", "The picture")}</Tag>
          <span className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-[#24150F]/45">{t("Wettrennen", "Race")}</span>
        </div>
        <svg viewBox="0 0 330 172" className="mt-2 block w-full" role="img" aria-hidden="true">
          {/* Ziellinie */}
          <line x1={FINISH} y1="12" x2={FINISH} y2="160" stroke="#24150F" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="4 4" />
          <text x={FINISH - 4} y="9" textAnchor="end" fontSize="8" fontFamily="ui-monospace, Menlo, monospace" fill="#24150F" fillOpacity="0.5" letterSpacing="1">
            {t("ZIEL", "FINISH")}
          </text>
          {LANES.map((l, i) => (
            <g key={l.y}>
              <line x1="8" y1={l.y} x2={FINISH} y2={l.y} stroke="#24150F" strokeOpacity="0.1" />
              {/* Startlinie */}
              <line x1={l.start} y1={l.y - 14} x2={l.start} y2={l.y + 14} stroke="#C65220" strokeWidth="2" strokeLinecap="round" />
              {/* Spur */}
              <rect
                x={l.start}
                y={l.y - 1.2}
                width={RUN}
                height="2.4"
                rx="1.2"
                fill={i === 0 ? "#F26A21" : "#24150F"}
                fillOpacity={i === 0 ? 0.55 : 0.22}
                style={{ transformBox: "fill-box", transformOrigin: "left center", transform: `scaleX(${run})` }}
              />
              {/* Läufer */}
              <circle
                cx={l.start}
                cy={l.y}
                r="7.5"
                fill={i === 0 ? "#F26A21" : "#24150F"}
                style={{ transform: `translateX(calc(${run} * ${RUN}px))` }}
              />
            </g>
          ))}
          <text x="124" y="52" fontSize="8.5" fontFamily="ui-monospace, Menlo, monospace" fill="#C65220" letterSpacing="0.8" style={{ opacity: ease(0.1, 0.3) }}>
            {t("↑ Vorsprung", "↑ head start")}
          </text>
        </svg>
        <div className="mt-2 grid grid-cols-2 gap-2 text-center text-[0.72rem] font-semibold leading-4 text-[#24150F]/75">
          <span className="rounded-lg bg-[#24150F]/6 px-2 py-1.5">{t("Gleiche Leistung", "Same effort")}</span>
          <span className="rounded-lg bg-[#F26A21]/14 px-2 py-1.5 text-[#8F3A1F]" style={{ opacity: `calc(0.45 + 0.55 * ${ease(0.3, 0.6)})` }}>
            {t("Verschiedene Startlinien", "Different starting lines")}
          </span>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// A3: dreimal anders erklärt
// ---------------------------------------------------------------------------

const AUDIENCES = [
  {
    icon: "🎒",
    label: ["Grundschüler", "Primary schooler"],
    text: [
      "Stell dir ein Wettrennen vor: Gewinnen soll, wer am schnellsten läuft – nur dürfen ein paar Kinder viel weiter vorne starten.",
      "Picture a race: whoever runs fastest should win – except a few kids get to start much further ahead.",
    ],
  },
  {
    icon: "🎧",
    label: ["Jugendlicher", "Teenager"],
    text: [
      "„Streng dich an, dann klappt das schon.“ Stimmt oft – nur zählt beim „Verdienst“ mit, wer mit Nachhilfe, Laptop und Kontakten losläuft.",
      "“Just work hard and it'll happen.” Often true – but “merit” quietly counts who set off with tutoring, a laptop and contacts.",
    ],
  },
  {
    icon: "🎓",
    label: ["Politikwissenschaftlerin", "Political scientist"],
    text: [
      "Statusverteilung nach gemessener Leistung. Der wunde Punkt ist die Messung: „Leistung“ trägt die ungleichen Startbedingungen schon in sich.",
      "Status allocated by measured performance. The sore point is the measuring: “performance” already carries the unequal starting conditions.",
    ],
  },
] as const;

function AudiencePanel() {
  const t = useT();
  return (
    <Panel from={0.343} to={0.432}>
      <div className="flex flex-col gap-2.5">
        {AUDIENCES.map((a, i) => (
          <div key={a.label[0]} className={`${card} flex items-start gap-2.5 px-3.5 py-2.5 sm:px-4 sm:py-3`} style={rise(0.04 + i * 0.26, 0.26 + i * 0.26, 14)}>
            <span className="mt-0.5 text-lg leading-none" aria-hidden="true">
              {a.icon}
            </span>
            <p className="text-[0.72rem] leading-[1.1rem] text-[#6B3B24] sm:text-[0.85rem] sm:leading-6">
              <span className="font-semibold text-[#24150F]">{t(a.label[0], a.label[1])}: </span>
              {t(a.text[0], a.text[1])}
            </p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// B1: Formel vs. Projekt
// ---------------------------------------------------------------------------

function ProjectPanel() {
  const t = useT();
  return (
    <Panel from={0.445} to={0.55}>
      <div className="rounded-xl border border-[#8F3A1F]/12 bg-[#F3EAE0]/90 px-4 py-3" style={rise(0.0, 0.18, 8)}>
        <div className="flex items-center justify-between">
          <Tag>{t("So nicht", "Not like this")}</Tag>
          <span className="font-mono text-[0.56rem] uppercase tracking-[0.14em] text-[#24150F]/45">{t("Beispiel Englisch", "English example")}</span>
        </div>
        <div className="relative mt-2 inline-block">
          <span className="font-serif text-[1rem] text-[#7A5B4C] sm:text-[1.1rem]">If I hadn&apos;t …, I would have …</span>
          <span className="absolute left-0 top-1/2 h-px w-full origin-left bg-[#C1432B]" style={{ transform: `scaleX(${ease(0.2, 0.4)})` }} />
        </div>
        <p className="mt-1 text-[0.7rem] leading-4 text-[#7A5B4C]/80">{t("Formel auswendig, ohne eigenen Fall", "A formula by heart, with no case of your own")}</p>
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl border border-[#F26A21]/28 bg-[#FFFBF4] shadow-[0_16px_38px_rgba(86,34,18,0.12)]" style={rise(0.3, 0.5, 14)}>
        <div className="flex items-center justify-between border-b border-[#8F3A1F]/10 bg-[#FFF6EC] px-3.5 py-2">
          <span className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-[#C65220]">{t("Projekt · „Meine Startlinie“", "Project · “My starting line”")}</span>
          <span className="font-mono text-[0.56rem] uppercase tracking-[0.12em] text-[#24150F]/45">{t("1 Absatz", "1 paragraph")}</span>
        </div>
        <div
          className="px-3.5 py-2.5 font-serif text-[0.8rem] leading-[1.75rem] text-[#3A1D12] sm:text-[0.92rem]"
          style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 27px, rgba(143,58,31,0.10) 27px, rgba(143,58,31,0.10) 28px)" }}
        >
          <span className="block" style={wipe(0.45, 0.68)}>
            Dad lost his job the year I turned sixteen, so I&apos;ve stacked shelves every weekend since.
          </span>
          <span className="block" style={wipe(0.62, 0.92)}>
            My classmates spent those Saturdays at revision workshops.{" "}
            <span className="rounded bg-[#F26A21]/16 px-1 font-semibold text-[#8F3A1F] underline decoration-[#F26A21]/55 decoration-2 underline-offset-2">If I hadn&apos;t needed that money, I&apos;d have had the same shot</span> they did.
          </span>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// B2: warum es hängen bleibt
// ---------------------------------------------------------------------------

function StickPanel() {
  const t = useT();
  const nodes = [
    { n: "1", title: t("Dein echter Fall", "Your own case"), body: t("Du schreibst über deine Startlinie.", "You write about your starting line.") },
    { n: "2", title: t("Du brauchst die Struktur", "You need the structure"), body: t("„Hätte … gehabt“ ist das einzige Wort, das deinen Gedanken trägt.", "“Would have had” is the only way to say what you mean.") },
    { n: "3", title: t("Sie bleibt hängen", "It sticks"), body: t("Gefühl und Gedächtnis arbeiten zusammen, das Gelernte sitzt.", "Feeling and memory work together, so it sticks.") },
  ];
  return (
    <Panel from={0.558} to={0.682}>
      <div className="flex flex-col">
        {nodes.map((nd, i) => (
          <div key={nd.n}>
            <div
              className={`${card} flex items-start gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3 ${i === 2 ? "!border-[#F26A21]/45" : ""}`}
              style={rise(0.04 + i * 0.3, 0.2 + i * 0.3, 14)}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[0.7rem] font-bold ${i === 2 ? "bg-[#F26A21] text-white" : "bg-[#24150F] text-[#F6EBDD]"}`}
              >
                {nd.n}
              </span>
              <div>
                <p className="text-[0.88rem] font-semibold leading-5 text-[#24150F]">{nd.title}</p>
                <p className="text-[0.74rem] leading-[1.1rem] text-[#6B3B24] sm:text-[0.82rem]">{nd.body}</p>
              </div>
            </div>
            {i < 2 && <div className="mx-auto h-4 w-px origin-top bg-[#F26A21]/50" style={{ transform: `scaleY(${ease(0.18 + i * 0.3, 0.32 + i * 0.3)})` }} />}
          </div>
        ))}
        <p className="mt-3 text-center font-mono text-[0.56rem] uppercase tracking-[0.16em] text-[#24150F]/45" style={rise(0.88, 1, 4)}>
          {t("Schematische Darstellung, keine Messung", "Schematic illustration, not a measurement")}
        </p>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// C1: Flip-Karte
// ---------------------------------------------------------------------------

function FlipPanel() {
  const t = useT();
  const flip = `calc(${ease(0.35, 0.65)} * 180deg)`;
  return (
    <Panel from={0.7} to={0.805}>
      <div className="mx-auto w-full max-w-[19rem] sm:max-w-[24rem]" style={{ perspective: "1400px" }}>
        <div className="relative h-52 w-full sm:h-56" style={{ transformStyle: "preserve-3d", transform: `rotateY(${flip})` }}>
          <div
            className={`${card} absolute inset-0 flex flex-col items-center justify-center gap-2 p-5 text-center`}
            style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
          >
            <Tag>{t("Verständnis-Check", "Understanding check")}</Tag>
            <span className="font-serif text-[1.05rem] leading-snug text-[#24150F] sm:text-[1.2rem]">
              {t("Meritokratie: Wer sich anstrengt, kommt nach oben. Was übersieht dieser Satz?", "Meritocracy: work hard and you'll rise. What does that sentence overlook?")}
            </span>
            <span className="text-[0.72rem] text-[#8F3A1F]/65">{t("Erst selbst beantworten, dann aufdecken", "Answer it yourself first, then flip")}</span>
          </div>
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#F26A21]/40 bg-[#FFF3EA] p-5 text-center shadow-[0_14px_34px_rgba(86,34,18,0.12)]"
            style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
          >
            <Tag tone="orange">{t("Kern der Antwort", "The gist")}</Tag>
            <span className="font-serif text-[1.35rem] leading-tight text-[#24150F] sm:text-[1.6rem]">{t("Ungleiche Startlinien", "Unequal starting lines")}</span>
            <span className="text-[0.76rem] leading-[1.15rem] text-[#6B3B24] sm:text-[0.85rem] sm:leading-5">
              {t(
                "„Verdienst“ misst oft mit, wer von Anfang an Bücher, Nachhilfe und Kontakte hatte, nicht die Anstrengung allein.",
                "“Merit” quietly measures who had books, tutoring and contacts from the start, not effort alone.",
              )}
            </span>
          </div>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// C2: Bewertung und Vergessenskurve mit Wiederholungen
// ---------------------------------------------------------------------------

// Vergessenskurve (schematisch): fällt, die Wiederholungen heben sie wieder an, und
// jedes Mal fällt sie flacher ab. pathLength=1, damit sich der Strich per --k zeichnen lässt.
const CURVE = "M 14 14 C 40 14 52 70 74 84 L 74 18 C 100 18 112 62 140 74 L 140 22 C 170 22 186 52 222 62 L 222 28 C 250 28 268 40 296 44";
const BASELINE = "M 14 14 C 40 14 52 70 74 84 C 110 106 200 108 296 110";
const RECALLS = [74, 140, 222];

function CurvePanel() {
  const t = useT();
  const ratings = [
    { label: t("Nochmal", "Again"), next: t("in 10 Min.", "in 10 min"), color: "#C1432B" },
    { label: t("Schwer", "Hard"), next: t("in 1 Tag", "in 1 day"), color: "#C65220" },
    { label: t("Gut", "Good"), next: t("in 4 Tagen", "in 4 days"), color: "#3FA34D" },
    { label: t("Leicht", "Easy"), next: t("in 9 Tagen", "in 9 days"), color: "#2E7D46" },
  ];
  return (
    <Panel from={0.812} to={0.918}>
      <div className={`${card} px-3.5 pb-3.5 pt-3 sm:px-5`}>
        <div className="grid grid-cols-4 gap-1.5" style={rise(0.0, 0.16, 8)}>
          {ratings.map((r, i) => {
            const picked = i === 2;
            return (
              <div
                key={r.label}
                className="rounded-lg border px-1 py-1.5 text-center text-[0.7rem] font-semibold sm:text-[0.78rem]"
                style={{
                  borderColor: "rgba(143,58,31,0.16)",
                  background: picked ? `color-mix(in srgb, ${r.color} calc(${ease(0.12, 0.22)} * 100%), #FFFBF4)` : "#FFFBF4",
                  color: picked ? `color-mix(in srgb, #FFFFFF calc(${ease(0.12, 0.22)} * 100%), #24150F)` : "#24150F",
                }}
              >
                {r.label}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-center text-[0.74rem] leading-5 text-[#6B3B24]" style={rise(0.2, 0.32, 6)}>
          {t("Du sagst, wie leicht es war.", "You say how easy it was.")}{" "}
          <span className="font-semibold text-[#2E7D46]">{t("Nächste Wiederholung: in 4 Tagen", "Next review: in 4 days")}</span>
        </p>
        <svg viewBox="0 0 310 124" className="mt-2 block w-full" aria-hidden="true">
          <line x1="14" y1="112" x2="300" y2="112" stroke="#24150F" strokeOpacity="0.4" />
          <line x1="14" y1="10" x2="14" y2="112" stroke="#24150F" strokeOpacity="0.4" />
          <path d={BASELINE} fill="none" stroke="#24150F" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="0.012 0.012" pathLength={1} style={{ opacity: ease(0.25, 0.4) }} />
          <path
            d={CURVE}
            fill="none"
            stroke="#24150F"
            strokeWidth="2.2"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray="1 1"
            style={{ strokeDashoffset: `calc(1 - ${ease(0.3, 0.88)})` }}
          />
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
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[0.66rem] text-[#24150F]/60">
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
// Abschluss: drei Techniken in einer Zeile
// ---------------------------------------------------------------------------

function RecapPanel() {
  const t = useT();
  const rows = [
    { k: "A", name: t("Feynman-Technik", "Feynman technique"), body: t("in drei Versionen erklärt", "explained three ways") },
    { k: "B", name: t("Situiertes Lernen", "Situated learning"), body: t("im Projekt „Meine Startlinie“", "in the “My starting line” project") },
    { k: "C", name: "Active Recall", body: t("im Takt wiederholt", "reviewed on schedule") },
  ];
  return (
    <Panel from={0.925} to={1.02} inLen={0.04}>
      <div className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <div key={r.k} className={`${card} flex items-center gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3`} style={rise(0.0 + i * 0.22, 0.28 + i * 0.22, 12)}>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F26A21] font-mono text-[0.75rem] font-bold text-white">{r.k}</span>
            <p className="text-[0.88rem] leading-5 text-[#24150F]">
              <span className="font-semibold">{r.name}</span>
              <span className="text-[#6B3B24]"> · {r.body}</span>
            </p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Szene
// ---------------------------------------------------------------------------

function Stepper() {
  const t = useT();
  const names = [t("Start", "Start"), "A · Feynman", t("B · Projekt", "B · Project"), "C · Recall"];
  return (
    <div className="sc-stepper pointer-events-none absolute inset-x-0 top-[100px] z-10 flex justify-center px-4 sm:top-[108px]" aria-hidden="true">
      <ol className="flex items-center gap-1.5 rounded-full border border-[#8F3A1F]/14 bg-[#FFFBF4]/80 px-2.5 py-1.5 backdrop-blur-md sm:gap-2.5 sm:px-4">
        {names.map((n, i) => (
          <li key={n} className="sc-dot flex items-center gap-1.5" data-i={i}>
            <span className="sc-dot-mark flex h-5 w-5 items-center justify-center rounded-full border border-[#24150F]/35 font-mono text-[0.6rem] font-bold text-[#24150F]/55">{i === 0 ? "·" : "ABC"[i - 1]}</span>
            <span className="sc-dot-name hidden font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#24150F]/55 sm:inline">{n}</span>
            {i < 3 && <span className="sc-dot-line h-px w-4 bg-[#24150F]/25 sm:w-7" />}
          </li>
        ))}
      </ol>
    </div>
  );
}

function StaticStrategies() {
  const t = useT();
  const rows = [
    {
      k: "A",
      title: t("Feynman-Technik", "Feynman technique"),
      beats: [BEATS[1], BEATS[2], BEATS[3]],
    },
    { k: "B", title: t("Situiertes Lernen", "Situated learning"), beats: [BEATS[4], BEATS[5]] },
    { k: "C", title: "Active Recall", beats: [BEATS[6], BEATS[7]] },
  ];
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 text-[#24150F] sm:py-24">
      <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{t("Konzept", "Concept")}</p>
      <h2 className="mt-3 font-serif text-3xl font-medium leading-[1.02] tracking-[-0.035em] sm:text-5xl">{t("Ein Wort. Drei Techniken.", "One word. Three techniques.")}</h2>
      <p className="mt-4 max-w-xl text-base leading-7 opacity-75">{t(BEATS[0].de[1], BEATS[0].en[1])}</p>
      <div className="mt-10 space-y-8">
        {rows.map((r) => (
          <div key={r.k} className={`${card} p-5 sm:p-6`}>
            <p className="flex items-center gap-3 text-lg font-semibold">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F26A21] font-mono text-sm font-bold text-white">{r.k}</span>
              {r.title}
            </p>
            <ul className="mt-3 space-y-3">
              {r.beats.map((b) => (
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

export function StrategyScroll() {
  const t = useT();
  const posterTitle = t("Drei Techniken. Ein Wort. Wirklich verstanden.", "Three techniques. One word. Truly understood.");
  const posterSub = t(
    "Erklären, anwenden, abrufen: in jeder Stunde, an deinem Thema, in deinem Tempo. Das unterscheidet uns von Nachhilfe, die nur Stoff wiederholt.",
    "Explain, apply, recall: in every lesson, on your topic, at your pace. That is what sets us apart from tutoring that only repeats material.",
  );

  return (
    <PinnedStage
      id="strategie"
      label={t("Die drei Lerntechniken am Beispiel Meritokratie", "The three learning techniques, shown on the example of meritocracy")}
      scrollVh={1050}
      scrollVhMobile={900}
      createScene={createPaperScene}
      background="#EFE0CC"
      ambient={false}
      steps={STEPS}
      reducedFallback={<StaticStrategies />}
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
            {posterTitle} {posterSub}
          </p>
        </>
      }
    >
      <Stepper />

      {/* Bühne für die Bilder: zwischen Schrittanzeige und Textblock (--inset-b misst PinnedStage) */}
      <div className="sc-stage pointer-events-none absolute inset-x-0 top-[136px] z-[5] px-5 sm:top-[148px]" style={{ bottom: "calc(var(--inset-b, 220px) + 10px)" }}>
        <div className="relative mx-auto h-full w-full max-w-[34rem]">
          <UsualPanel />
          <ThoughtPanel />
          <RacePanel />
          <AudiencePanel />
          <ProjectPanel />
          <StickPanel />
          <FlipPanel />
          <CurvePanel />
          <RecapPanel />
        </div>
      </div>

      {BEATS.map((b) => (
        <Beat key={b.de[0]} from={b.from} to={b.to} index={t(b.index[0], b.index[1])} title={t(b.de[0], b.en[0])} sub={t(b.de[1], b.en[1])} tone="light" inLen={0.035} scrim />
      ))}
      <Beat from={0.935} to={1.02} index={t("Konzept", "Concept")} title={posterTitle} sub={posterSub} tone="light" size="lg" inLen={0.035} scrim />
    </PinnedStage>
  );
}
