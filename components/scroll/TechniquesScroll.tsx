"use client";

import { useMemo } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { reducedMotionNow, usePrefersReducedMotion } from "@/lib/motion";
import { EXPLANATIONS, PROJECT, RECALL, WORD } from "@/lib/neuro/learning-content";
import { TL, createLearningScene, type LearningLabels } from "@/lib/neuro/learning-scene";
import { Beat, PinnedStage } from "./PinnedStage";

/**
 * Lerntechniken: eine einzige gepinnte Szene, in der ein Wort ("Democracy") alle drei Techniken
 * durchläuft und am Ende als ganzheitliches, vernetztes Verständnis stehen bleibt.
 *
 *   A  Feynman-Technik: der Begriff zerfällt in die Grundpfeiler der Demokratie; die Erklärung
 *      auf drei Komplexitätsebenen (Kleinkind, Jugendlicher, Professor) lässt sie zu einem Netz
 *      zusammenwachsen.
 *   B  Projektorientierte Anwendung: eine erfundene Dystopie im Deutschland von heute; emotional
 *      bedeutsame Inhalte aktivieren die Amygdala, die die Speicherung im Hippocampus verstärkt.
 *   C  Active Recall: der präfrontale Cortex sucht die Spur, die der Hippocampus gelegt hat;
 *      gezieltes Wiederholen festigt die Verbindung und führt zur Langzeitspeicherung.
 *   Ergebnis: Zoom-out auf das ganze Gehirn, die Ergebnisse der drei Techniken treten nacheinander
 *      auf, am Ende steht das fertige Gefüge.
 *
 * Die Szene (Canvas) steht in lib/neuro/learning-scene.ts, ihre Inhalte auf Englisch in
 * lib/neuro/learning-content.ts: im Englischunterricht sind das Wort selbst, die Grundpfeiler,
 * Erklärungen, Projekt und Fragen englisch. Die Texte hier und alle Beschriftungen folgen dem
 * Sprachschalter und sprechen niemanden direkt an. Die Zeitfenster der Textblöcke hängen an TL.
 *
 * Aussagen beschränken sich auf Belegtes; die Studienlage steht unten in der Bühne.
 *
 * Bei reduzierter Bewegung gibt es keine Pin-Strecke: erst die drei Strategien als getrennte
 * Karten, danach das Endprodukt (Standbild, darunter der Text) – dieselbe Trennung wie im
 * Ablauf (erst die Techniken, dann das, was sie hervorbringen).
 */

interface BeatDef {
  from: number;
  to: number;
  index: [string, string];
  de: [string, string];
  en: [string, string];
  size: "sm" | "md";
}

const BEATS: BeatDef[] = [
  {
    from: 0,
    to: 0.05,
    size: "md",
    index: ["Lerntechniken", "Learning techniques"],
    de: ["Drei Techniken. Ein Wort.", "Jede Stunde folgt demselben Muster. Gezeigt wird es wie im Englischunterricht an einem Begriff: Democracy."],
    en: ["Three techniques. One word.", "Every lesson follows the same pattern. It is shown here as in an English lesson, on one term: democracy."],
  },
  {
    from: 0.075,
    to: 0.205,
    size: "sm",
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: [
      "Zerlegung des Begriffs in seine Grundpfeiler.",
      "Zu „Democracy“ werden die Grundpfeiler gesammelt, zunächst ohne Ordnung: freie Wahlen, Pressefreiheit, unabhängige Gerichte … Noch hängt nichts zusammen.",
    ],
    en: [
      "Taking the term apart into its pillars.",
      "The pillars of “democracy” are collected first, in no particular order: free elections, a free press, independent courts … Nothing is connected yet.",
    ],
  },
  {
    from: 0.225,
    to: 0.355,
    size: "sm",
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Adressatengerechte Erklärung auf drei Komplexitätsebenen", "Einem Kleinkind, einem Jugendlichen und einem Professor."],
    en: ["Audience-appropriate explanation on three levels of complexity", "To a toddler, a teenager and a professor."],
  },
  {
    from: 0.365,
    to: 0.445,
    size: "sm",
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Aus den Pfeilern wird ein Netz.", "Wer erklärt, muss Zusammenhänge herstellen, die zum tatsächlichen Verstehen eines Sachverhaltes führen."],
    en: ["The pillars become a network.", "Explaining means making connections that lead to genuine understanding of a subject."],
  },
  {
    from: 0.46,
    to: 0.56,
    size: "sm",
    index: ["B · Projekt", "B · Project"],
    de: [
      "Projektorientierte Anwendung",
      "Das Wissen wird in einem Projekt angewendet: eine erfundene Dystopie im Deutschland von heute, in der ein autoritärer Staat die Pfeiler abgebaut hat. Aus der Sicht einer Person wird reflektiert, was im Alltag fehlt und welcher Pfeiler zuerst wieder aufgebaut werden müsste. Dauer: 30 bis 40 Minuten.",
    ],
    en: [
      "Project-based application",
      "The knowledge is applied in a project: an invented dystopia set in Germany today, where an authoritarian state has taken the pillars apart. From one person’s point of view, the project reflects on what is missing in daily life and which pillar would have to be rebuilt first. Duration: 30 to 40 minutes.",
    ],
  },
  {
    from: 0.575,
    to: 0.655,
    size: "sm",
    index: ["B · Projekt", "B · Project"],
    de: [
      "Was eine emotionale Ebene adressiert, bleibt besser hängen.",
      "Das Hineinversetzen in eine Lage ruft Gefühle hervor. Emotional bedeutsame Erfahrungen aktivieren die Amygdala, und sie verstärkt die Speicherung im Hippocampus. Das nennt man affektives Lernen.",
    ],
    en: [
      "What addresses an emotional level sticks better.",
      "Putting oneself into a situation brings up feelings. Emotionally significant experiences activate the amygdala, and it strengthens storage in the hippocampus. This is called affective learning.",
    ],
  },
  {
    from: 0.67,
    to: 0.85,
    size: "sm",
    index: ["C · Active Recall", "C · Active recall"],
    de: ["Festigung der Verbindung und Langzeitspeicherung durch gezieltes Wiederholen schwieriger Inhalte.", ""],
    en: ["Strengthening the connection and long-term storage through targeted repetition of difficult content.", ""],
  },
  {
    from: 0.875,
    to: 1.02,
    size: "md",
    index: ["Ergebnis", "Result"],
    de: ["Ganzheitliches, vernetztes Verstehen.", "Zusammenhänge, Anwendung und Langzeitspeicherung greifen ineinander. Das ist die Grundlage dafür, Wissen auf neue Kontexte anzuwenden."],
    en: ["Holistic, connected understanding.", "Connections, application and long-term storage interlock. That is the basis for applying knowledge to new contexts."],
  },
];

/** Studienlage je Technik – steht unten in der Bühne und in den statischen Karten. */
const EVIDENCE = {
  A: "Chi et al. 1994 · Fiorella & Mayer 2013",
  B: "Brown et al. 1989 · McGaugh 2004",
  C: "Roediger & Karpicke 2006 · Cepeda et al. 2006",
} as const;

const EVIDENCE_WINDOWS: Array<{ key: keyof typeof EVIDENCE | null; from: number; to: number }> = [
  { key: "A", from: 0.085, to: 0.45 },
  { key: "B", from: 0.46, to: 0.665 },
  { key: "C", from: 0.67, to: 0.85 },
  { key: null, from: 0.875, to: 1.02 },
];

/** Stationen des Steppers: Schwelle (Fortschritt), ab der die Station aktiv ist. */
const STATIONS = [
  { key: "A", de: "Feynman", en: "Feynman", p: TL.split[0] + 0.004 },
  { key: "B", de: "Projekt", en: "Project", p: TL.pull[0] },
  { key: "C", de: "Active Recall", en: "Active recall", p: TL.toPfc[0] - 0.012 },
  { key: "✓", de: "Ergebnis", en: "Result", p: TL.zoomOut[0] },
] as const;
const STEPS = [0, ...STATIONS.map((s) => s.p)];

function buildLabels(locale: string): LearningLabels {
  const de = locale === "de";
  return {
    hippocampus: "Hippocampus",
    hippocampusSub: de ? "SPEICHERN" : "STORING",
    amygdala: "Amygdala",
    amygdalaSub: "EMOTION",
    prefrontal: de ? "Präfrontaler Cortex" : "Prefrontal cortex",
    prefrontalSub: de ? "ABRUF" : "RECALL",
    strengthens: de ? "verstärkt die Speicherung" : "strengthens storage",
    knowledge: de ? "Wissen" : "Knowledge",
    emotion: "Emotion",
    audience: de ? ["Erklärt einem Kleinkind", "Erklärt einem Jugendlichen", "Erklärt einem Professor"] : ["Explained to a toddler", "Explained to a teenager", "Explained to a professor"],
    project: de ? "Projekt" : "Project",
    conditions: de ? "Rahmenbedingungen" : "Conditions",
    task: de ? "Aufgabe" : "Task",
    question: de ? "Frage" : "Question",
    round: de ? "Runde" : "Round",
    spacing: de ? "wachsende Abstände" : "growing intervals",
    consolidation: de ? "Festigung der Verbindung" : "Connection strengthened",
    longTerm: de ? "Langzeitspeicherung" : "Long-term storage",
    result: de ? "Ergebnis" : "Result",
    resultA: de ? "Zusammenhänge verstanden" : "Connections understood",
    resultB: de ? "Anwendung emotional verankert" : "Application anchored emotionally",
    resultC: de ? "Langzeitspeicherung gefestigt" : "Long-term storage secured",
    whole: de ? "Ganzheitliches, vernetztes Verstehen" : "Holistic, connected understanding",
  };
}

/** Tipp auf eine Station: zur Stelle in der Szene scrollen. */
function jumpTo(p: number) {
  const spacer = document.getElementById("lerntechniken");
  if (!spacer) return;
  const top = spacer.getBoundingClientRect().top + window.scrollY;
  const y = top + p * (spacer.offsetHeight - window.innerHeight);
  window.scrollTo({ top: y, behavior: reducedMotionNow() ? "auto" : "smooth" });
}

function Stepper() {
  const t = useT();
  return (
    <div
      data-beat=""
      data-scrub=""
      data-from={0.06}
      data-to={1.02}
      data-in={0.02}
      data-out={0.02}
      aria-hidden="true"
      className="ls-stepper pointer-events-none invisible absolute inset-x-0 top-[92px] z-[6] flex justify-center px-3 opacity-0 lg:top-[100px] [@media(max-height:520px)]:hidden"
    >
      <ol className="pointer-events-auto flex items-center gap-1 rounded-full border border-[#8F3A1F]/16 bg-[#FFFBF4]/85 p-1 shadow-[0_10px_28px_rgba(86,34,18,0.10)] backdrop-blur-md sm:gap-1.5">
        {STATIONS.map((s, i) => (
          <li key={s.key} className="contents">
            <button
              type="button"
              tabIndex={-1}
              data-i={i}
              onClick={() => jumpTo(s.p + 0.004)}
              aria-label={t(s.de, s.en)}
              className="ls-step flex h-8 items-center gap-2 rounded-full px-2 text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-[#3A1D12]/50 transition duration-300 sm:px-3"
            >
              <span className="ls-step-dot flex h-5 w-5 items-center justify-center rounded-full border border-[#8F3A1F]/25 text-[0.64rem] font-bold tracking-normal">{s.key}</span>
              <span className="ls-step-name hidden sm:inline">{t(s.de, s.en)}</span>
            </button>
            {i < STATIONS.length - 1 && <span aria-hidden="true" className="h-px w-3 bg-[#8F3A1F]/22 sm:w-5" />}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Studienlage unten rechts in der Bühne (wechselt mit der Technik). */
function Evidence() {
  const t = useT();
  return (
    <>
      {EVIDENCE_WINDOWS.map((e) => (
        <div
          key={e.key ?? "result"}
          data-beat=""
          data-from={e.from}
          data-to={e.to}
          data-in="0.02"
          data-out="0.02"
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[clamp(1rem,3vh,1.75rem)] right-[clamp(1.25rem,5vw,4.5rem)] z-10 max-w-[26rem] text-right font-mono text-[0.6rem] font-medium uppercase leading-relaxed tracking-[0.12em] text-[#8F3A1F]/70 opacity-0 max-lg:bottom-[calc(var(--inset-b,220px)+4px)] max-lg:left-[clamp(1.25rem,5vw,4.5rem)] max-lg:right-auto max-lg:text-left [@media(max-height:520px)]:hidden"
        >
          <span className="block">{t("Schematische Darstellung, keine Messung", "Schematic illustration, not a measurement")}</span>
          {e.key && (
            <span className="block">
              {t("Studienlage", "Evidence")}: {EVIDENCE[e.key]}
            </span>
          )}
        </div>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Statische Ansicht (reduzierte Bewegung): erst die drei Strategien, getrennt davon das Endprodukt
// ---------------------------------------------------------------------------

const card = "rounded-2xl border border-[#8F3A1F]/16 bg-[#FFFBF4]/95 shadow-[0_14px_34px_rgba(86,34,18,0.10)]";

function StaticStrategies() {
  const t = useT();
  const groups = [
    {
      k: "A",
      title: t("Feynman-Technik", "Feynman technique"),
      lead: t("Adressatengerechte Erklärung auf drei Komplexitätsebenen", "Audience-appropriate explanation on three levels of complexity"),
      body: t(
        "Der Begriff wird in seine Grundpfeiler zerlegt und einem Kleinkind, einem Jugendlichen und einem Professor erklärt. Wer erklärt, muss Zusammenhänge herstellen, die zum tatsächlichen Verstehen eines Sachverhaltes führen.",
        "The term is taken apart into its pillars and explained to a toddler, a teenager and a professor. Explaining means making connections that lead to genuine understanding of a subject.",
      ),
      tag: t("Erklärt einem Kleinkind", "Explained to a toddler"),
      sample: EXPLANATIONS[0].quote,
      evidence: EVIDENCE.A,
    },
    {
      k: "B",
      title: t("Projekt", "Project"),
      lead: t("Projektorientierte Anwendung", "Project-based application"),
      body: t(
        "Das Wissen wird in einer erfundenen Dystopie im Deutschland von heute angewendet. Aus der Sicht einer Person wird reflektiert, was ohne die Pfeiler fehlt. Was eine emotionale Ebene adressiert, bleibt besser hängen: Die Amygdala verstärkt die Speicherung im Hippocampus.",
        "The knowledge is applied in an invented dystopia set in Germany today. From one person’s point of view, the project reflects on what is missing without the pillars. What addresses an emotional level sticks better: the amygdala strengthens storage in the hippocampus.",
      ),
      tag: `${t("Projekt", "Project")} · ${PROJECT.minutes} min`,
      sample: PROJECT.title,
      evidence: EVIDENCE.B,
    },
    {
      k: "C",
      title: "Active Recall",
      lead: t("Festigung der Verbindung und Langzeitspeicherung durch gezieltes Wiederholen schwieriger Inhalte", "Strengthening the connection and long-term storage through targeted repetition of difficult content"),
      body: t(
        "Der präfrontale Cortex sucht die Spur, die der Hippocampus gelegt hat. Wiederholt wird mit wachsendem Abstand, kurz bevor das Vergessen einsetzt.",
        "The prefrontal cortex searches for the trace the hippocampus laid down. Repetition comes with growing gaps, just before forgetting sets in.",
      ),
      tag: t("Frage", "Question"),
      sample: RECALL[0].question,
      evidence: EVIDENCE.C,
    },
  ];
  const quote = (text: string) => t(`„${text}“`, `“${text}”`);
  return (
    <div id="lerntechniken" className="mx-auto max-w-5xl px-6 pb-12 pt-6 text-[#24150F] sm:pb-16">
      <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{t("Die drei Strategien", "The three strategies")}</p>
      <h2 className="mt-3 max-w-3xl font-serif text-3xl font-medium leading-[1.04] tracking-[-0.035em] sm:text-5xl">{t("Drei Techniken. Ein Wort.", "Three techniques. One word.")}</h2>
      <p className="mt-4 max-w-xl text-base leading-7 opacity-75">{t(BEATS[0].de[1], BEATS[0].en[1])}</p>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {groups.map((g) => (
          <div key={g.k} className={`${card} flex flex-col p-5 sm:p-6`}>
            <p className="flex items-center gap-3 text-lg font-semibold">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F26A21] font-mono text-sm font-bold text-white">{g.k}</span>
              {g.title}
            </p>
            <p className="mt-4 font-serif text-[1.15rem] leading-[1.2] tracking-[-0.015em]">{g.lead}</p>
            <p className="mt-3 text-[0.92rem] leading-6 text-[#6B3B24]">{g.body}</p>
            <div className="mt-auto pt-5">
              <div className="border-t border-[#8F3A1F]/12" />
              <p className="mt-4 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-[#C65220]">{g.tag}</p>
              <p className="mt-1 font-serif text-[1rem] italic leading-snug">{quote(g.sample)}</p>
              <p className="mt-3 font-mono text-[0.58rem] uppercase leading-relaxed tracking-[0.12em] text-[#8F3A1F]/70">
                {t("Studienlage", "Evidence")}: {g.evidence}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Text zum Endprodukt: steht in der statischen Ansicht unter dem Standbild, nicht darüber. */
function StaticEnd() {
  const t = useT();
  const end = BEATS[BEATS.length - 1];
  return (
    <div className="mx-auto max-w-5xl px-6 pb-16 pt-8 text-[#24150F] sm:pb-24">
      <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{t("Das Endprodukt", "The end product")}</p>
      <h3 className="mt-3 max-w-2xl text-balance font-serif text-3xl font-medium leading-[1.04] tracking-[-0.035em] sm:text-4xl">{t(end.de[0], end.en[0])}</h3>
      <p className="mt-4 max-w-xl text-base leading-7 opacity-75">{t(end.de[1], end.en[1])}</p>
      <p className="mt-6 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[#8F3A1F]/70">{t("Schematische Darstellung, keine Messung", "Schematic illustration, not a measurement")}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Szene
// ---------------------------------------------------------------------------

export function TechniquesScroll() {
  const t = useT();
  const { locale } = useLocale();
  const reduced = usePrefersReducedMotion();

  const labels = useMemo(() => buildLabels(locale), [locale]);
  const createScene = useMemo(() => createLearningScene(labels), [labels]);

  const title = t("Die drei Lerntechniken am Beispiel Democracy", "The three learning techniques, shown on the example of democracy");

  return (
    <>
      {reduced && <StaticStrategies />}
      <PinnedStage
        id={reduced ? undefined : "lerntechniken"}
        label={title}
        scrollVh={800}
        scrollVhMobile={720}
        createScene={createScene}
        background="#EFE0CC"
        staticProgress={0.998}
        staticLayout="stacked"
        steps={STEPS}
        srContent={
          <>
            <h2>{title}</h2>
            <ol>
              {BEATS.map((b) => (
                <li key={b.de[0]}>
                  {t(b.index[0], b.index[1])}: {t(b.de[0], b.en[0])} {t(b.de[1], b.en[1])}
                </li>
              ))}
            </ol>
            <p>{WORD}</p>
            <ul>
              {EXPLANATIONS.map((ex) => (
                <li key={ex.audience}>{ex.quote}</li>
              ))}
              <li>{PROJECT.title}</li>
              <li>{PROJECT.setting}</li>
              {PROJECT.conditions.map((c) => (
                <li key={c}>{c}</li>
              ))}
              <li>{PROJECT.task}</li>
              {RECALL.map((r) => (
                <li key={r.round}>
                  {r.question} {r.answer}
                </li>
              ))}
            </ul>
          </>
        }
        staticOverlay={<StaticEnd />}
      >
        <Stepper />
        <Evidence />

        {BEATS.map((b) => (
          <Beat
            key={b.de[0]}
            from={b.from}
            to={b.to}
            index={t(b.index[0], b.index[1])}
            title={t(b.de[0], b.en[0])}
            sub={b.de[1] ? t(b.de[1], b.en[1]) : undefined}
            tone="light"
            size={b.size}
            scrim
            inLen={0.022}
            outLen={0.018}
          />
        ))}
      </PinnedStage>
    </>
  );
}
