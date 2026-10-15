"use client";

import { useMemo } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { reducedMotionNow, usePrefersReducedMotion } from "@/lib/motion";
import { EXPLANATIONS, GAP, MEANING, PROJECT, RECALL, WORD } from "@/lib/neuro/learning-content";
import { TL, createLearningScene, type LearningLabels } from "@/lib/neuro/learning-scene";
import { Beat, PinnedStage } from "./PinnedStage";

/**
 * Lerntechniken: eine einzige gepinnte Szene, in der ein Wort ("Democracy") alle drei Techniken
 * durchläuft und am Ende als Verständnis stehen bleibt, das auch Neues trägt.
 *
 *   A  Feynman-Technik: der Begriff zerfällt in die Grundpfeiler der Demokratie; beim Erklären
 *      (Kleinkind, junger Erwachsener, Professor) wachsen sie zu einem Netz zusammen.
 *   B  Projekt: das Wissen wird in einer erfundenen Diktatur im Deutschland von heute angewendet;
 *      emotional bedeutsame Inhalte aktivieren die Amygdala, die die Speicherung im Hippocampus
 *      verstärkt.
 *   C  Active Recall: der präfrontale Cortex sucht die Spur, die der Hippocampus gelegt hat; die
 *      Wiederholungen kommen mit wachsendem Abstand.
 *
 * Die Szene (Canvas) steht in lib/neuro/learning-scene.ts, ihre Inhalte auf Englisch in
 * lib/neuro/learning-content.ts: im Englischunterricht sind das Wort selbst, die Grundpfeiler,
 * Erklärungen, Projekt und Fragen englisch. Die Erklärungen zur Technik (hier) und alle
 * Beschriftungen folgen dem Sprachschalter. Die Zeitfenster der Textblöcke hängen an TL.
 *
 * Aussagen beschränken sich auf Belegtes; die Studienlage steht unten in der Bühne.
 *
 * Bei reduzierter Bewegung gibt es keine Pin-Strecke: erst die drei Strategien als getrennte
 * Karten, danach das Endprodukt als Standbild – dieselbe Trennung wie im Ablauf (erst die
 * Technik, dann das, was sie hervorbringt).
 */

interface BeatDef {
  from: number;
  to: number;
  index: [string, string];
  de: [string, string];
  en: [string, string];
}

const BEATS: BeatDef[] = [
  {
    from: 0,
    to: 0.05,
    index: ["Lerntechniken", "Learning techniques"],
    de: ["Drei Techniken. Ein Wort.", "Jede Stunde läuft nach demselben Muster. Wir zeigen es im Englischunterricht an einem Begriff: Democracy."],
    en: ["Three techniques. One word.", "Every lesson follows the same pattern. We show it on one term, as in an English lesson: democracy."],
  },
  {
    from: 0.075,
    to: 0.205,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: [
      "Erst zerlegst du den Begriff.",
      "Was gehört zu „Democracy“? Du sammelst die Grundpfeiler, ohne Ordnung: freie Wahlen, Pressefreiheit, unabhängige Gerichte … Noch hängt nichts zusammen.",
    ],
    en: [
      "First, you take the term apart.",
      "What belongs to “democracy”? You collect the pillars, in no particular order: free elections, a free press, independent courts … Nothing is connected yet.",
    ],
  },
  {
    from: 0.225,
    to: 0.355,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Dann erklärst du es, dreimal anders.", "Einem Kleinkind, einem jungen Erwachsenen, einem Professor. Wer erklärt, muss Zusammenhänge herstellen, und wo er stockt, zeigt sich die Lücke."],
    en: ["Then you explain it, three ways.", "To a toddler, a young adult, a professor. Explaining means making connections, and where you stall, the gap shows."],
  },
  {
    from: 0.365,
    to: 0.445,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Aus den Pfeilern wird ein Netz.", "Du schließt die Lücke, und die Pfeiler greifen ineinander. Das ist Verstehen: Du kannst erklären, warum etwas gilt, statt nur Begriffe aufzusagen."],
    en: ["The pillars become a network.", "You close the gap and the pillars interlock. That is understanding: you can explain why something holds, instead of just reciting terms."],
  },
  {
    from: 0.46,
    to: 0.56,
    index: ["B · Projekt", "B · Project"],
    de: [
      "Dann wendest du es an.",
      "Das Wissen kommt in ein Projekt: eine erfundene Dystopie im Deutschland von heute, in der ein autoritärer Staat die Pfeiler abgebaut hat. Du schreibst aus der Sicht einer Person und überlegst, was im Alltag fehlt und was du zuerst wieder aufbauen würdest. Dauer: 30 bis 40 Minuten.",
    ],
    en: [
      "Then you apply it.",
      "The knowledge goes into a project: an invented dystopia set in Germany today, where an authoritarian state has taken the pillars apart. You write from one person’s view and think about what is missing in daily life and which pillar you would rebuild first. It takes 30 to 40 minutes.",
    ],
  },
  {
    from: 0.575,
    to: 0.655,
    index: ["B · Projekt", "B · Project"],
    de: [
      "Was dich bewegt, bleibt besser hängen.",
      "Wer sich in eine Lage hineinversetzt, erlebt Gefühle. Emotional bedeutsame Erfahrungen aktivieren die Amygdala, und sie verstärkt die Speicherung im Hippocampus. Das nennt man affektives Lernen.",
    ],
    en: [
      "What moves you sticks better.",
      "Putting yourself in someone’s situation brings up feelings. Emotionally significant experiences activate the amygdala, and it strengthens storage in the hippocampus. This is called affective learning.",
    ],
  },
  {
    from: 0.67,
    to: 0.78,
    index: ["C · Active Recall", "C · Active recall"],
    de: [
      "Jetzt holst du es dir selbst zurück.",
      "Erst die Frage, dann die Antwort, ohne nachzuschauen. Dein präfrontaler Cortex sucht die Spur, die der Hippocampus gelegt hat. Dieser Abruf stärkt das Gedächtnis mehr als erneutes Lesen.",
    ],
    en: [
      "Now you fetch it back yourself.",
      "First the question, then the answer, without looking. Your prefrontal cortex searches for the trace the hippocampus laid down. This retrieval strengthens memory more than re-reading.",
    ],
  },
  {
    from: 0.79,
    to: 0.865,
    index: ["C · Active Recall", "C · Active recall"],
    de: [
      "Mit wachsendem Abstand wiederholen.",
      "Das Vergessen setzt ein, der Abruf frischt die Spur wieder auf, und die Abstände dürfen länger werden. So hält das Gelernte länger, ohne dass du mehr Zeit brauchst.",
    ],
    en: [
      "Repeat with growing gaps.",
      "Forgetting sets in, retrieval refreshes the trace, and the gaps may grow longer. So what you learned lasts longer without costing you more time.",
    ],
  },
  {
    from: 0.875,
    to: 0.93,
    index: ["Ergebnis", "Result"],
    de: ["Verstehen heißt: Es trägt auch im Neuen.", "Wer die Pfeiler verstanden hat, kann sie auf neue Lagen anwenden: eine Klassenwahl, einen Vereinsvorstand, eine Verfassung."],
    en: ["Understanding means it works in new situations too.", "Having understood the pillars, you can apply them to new situations: a class vote, a club board, a constitution."],
  },
  {
    from: 0.948,
    to: 1.02,
    index: ["Ergebnis", "Result"],
    de: ["Aufschreiben, anwenden, abrufen.", "In jeder Stunde, an deinem Thema, in deinem Tempo. Das unterscheidet uns von Nachhilfe, die nur Stoff wiederholt."],
    en: ["Write down, apply, recall.", "In every lesson, on your topic, at your pace. That is what sets us apart from tutoring that only repeats material."],
  },
];

/** Studienlage je Technik – steht unten in der Bühne und in den statischen Karten. */
const EVIDENCE = {
  A: "Chi et al. 1994 · Fiorella & Mayer 2013",
  B: "Brown et al. 1989 · McGaugh 2004",
  C: "Roediger & Karpicke 2006 · Cepeda et al. 2006",
} as const;

const EVIDENCE_WINDOWS: Array<{ key: keyof typeof EVIDENCE; from: number; to: number }> = [
  { key: "A", from: 0.085, to: 0.45 },
  { key: "B", from: 0.46, to: 0.665 },
  { key: "C", from: 0.67, to: 0.93 },
];

/** Stationen des Steppers: Schwelle (Fortschritt), ab der die Station aktiv ist. */
const STATIONS = [
  { key: "A", de: "Feynman", en: "Feynman", p: TL.split[0] + 0.004 },
  { key: "B", de: "Projekt", en: "Project", p: TL.pull[0] },
  { key: "C", de: "Active Recall", en: "Active recall", p: TL.toPfc[0] - 0.012 },
  { key: "✓", de: "Ergebnis", en: "Result", p: TL.transfer[0] - 0.006 },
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
    audience: de ? ["Erklärt einem Kleinkind", "Erklärt einem jungen Erwachsenen", "Erklärt einem Professor"] : ["Explained to a toddler", "Explained to a young adult", "Explained to a professor"],
    gap: de ? "Lücke" : "Gap",
    gapClosed: de ? "Lücke geschlossen" : "Gap closed",
    project: de ? "Projekt" : "Project",
    conditions: de ? "Rahmenbedingungen" : "Conditions",
    task: de ? "Aufgabe" : "Task",
    question: de ? "Frage" : "Question",
    round: de ? "Runde" : "Round",
    spacing: de ? "wachsende Abstände" : "growing intervals",
    newContext: de ? "Neue Lage" : "New situation",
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
      data-to={0.935}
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
          key={e.key}
          data-beat=""
          data-from={e.from}
          data-to={e.to}
          data-in="0.02"
          data-out="0.02"
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[clamp(1rem,3vh,1.75rem)] right-[clamp(1.25rem,5vw,4.5rem)] z-10 max-w-[26rem] text-right font-mono max-lg:bottom-[calc(var(--inset-b,220px)+4px)] max-lg:left-[clamp(1.25rem,5vw,4.5rem)] max-lg:right-auto max-lg:text-left text-[0.6rem] font-medium uppercase leading-relaxed tracking-[0.12em] text-[#8F3A1F]/70 opacity-0 [@media(max-height:520px)]:hidden"
        >
          <span className="block">{t("Schematische Darstellung, keine Messung", "Schematic illustration, not a measurement")}</span>
          <span className="block">
            {t("Studienlage", "Evidence")}: {EVIDENCE[e.key]}
          </span>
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
      lead: t("Zerlegen und erklären", "Take apart and explain"),
      body: t(
        "Du zerlegst den Begriff in die Grundpfeiler und erklärst ihn einem Kleinkind, einem jungen Erwachsenen und einem Professor. Beim Erklären entstehen die Zusammenhänge, und Lücken fallen auf.",
        "You take the term apart into its pillars and explain it to a toddler, a young adult and a professor. Explaining creates the connections, and gaps show up.",
      ),
      sample: EXPLANATIONS[0].quote,
      tag: t("Erklärt einem Kleinkind", "Explained to a toddler"),
      evidence: EVIDENCE.A,
    },
    {
      k: "B",
      title: t("Projekt", "Project"),
      lead: t("Anwenden und fühlen", "Apply and feel"),
      body: t(
        "Das Wissen wird in einem Projekt angewendet: eine erfundene Dystopie im Deutschland von heute. Du schreibst aus der Sicht einer Person ohne die Pfeiler. Was dich bewegt, aktiviert die Amygdala, die die Speicherung im Hippocampus verstärkt.",
        "The knowledge is applied in a project: a fictional dystopia in Germany today. You write from the view of a person without the pillars. What moves you activates the amygdala, which strengthens storage in the hippocampus.",
      ),
      sample: PROJECT.title,
      tag: `${t("Projekt", "Project")} · ${PROJECT.minutes} min`,
      evidence: EVIDENCE.B,
    },
    {
      k: "C",
      title: "Active Recall",
      lead: t("Abrufen und wiederholen", "Recall and repeat"),
      body: t(
        "Erst die Frage, dann die Antwort. Der präfrontale Cortex sucht die Spur, die der Hippocampus gelegt hat. Wiederholt wird mit wachsendem Abstand, kurz bevor du vergisst.",
        "First the question, then the answer. The prefrontal cortex searches for the trace the hippocampus laid down. Repetition comes with growing gaps, just before you forget.",
      ),
      sample: RECALL[0].question,
      tag: t("Frage", "Question"),
      evidence: EVIDENCE.C,
    },
  ];
  return (
    <div id="lerntechniken" className="mx-auto max-w-5xl px-6 pb-4 pt-6 text-[#24150F]">
      <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{t("Die drei Strategien", "The three strategies")}</p>
      <h2 className="mt-3 max-w-3xl font-serif text-3xl font-medium leading-[1.02] tracking-[-0.035em] sm:text-5xl">{t("Drei Techniken. Ein Wort.", "Three techniques. One word.")}</h2>
      <p className="mt-4 max-w-xl text-base leading-7 opacity-75">{t(BEATS[0].de[1], BEATS[0].en[1])}</p>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {groups.map((g) => (
          <div key={g.k} className={`${card} flex flex-col p-5 sm:p-6`}>
            <p className="flex items-center gap-3 text-lg font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F26A21] font-mono text-sm font-bold text-white">{g.k}</span>
              {g.title}
            </p>
            <p className="mt-3 font-serif text-xl leading-tight tracking-[-0.02em]">{g.lead}</p>
            <p className="mt-2 text-[0.95rem] leading-6 text-[#6B3B24]">{g.body}</p>
            <div className="mt-auto pt-5">
              <p className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-[#C65220]">{g.tag}</p>
              <p className="mt-1 font-serif text-[1.02rem] italic leading-snug text-[#24150F]">{t(`„${g.sample}“`, `“${g.sample}”`)}</p>
              <p className="mt-3 font-mono text-[0.58rem] uppercase tracking-[0.12em] text-[#8F3A1F]/70">
                {t("Studienlage", "Evidence")}: {g.evidence}
              </p>
            </div>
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
        scrollVh={820}
        scrollVhMobile={740}
        createScene={createScene}
        background="#EFE0CC"
        staticProgress={0.996}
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
              <li>{GAP.question}</li>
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
              <li>{MEANING.join(" ")}</li>
            </ul>
          </>
        }
        staticOverlay={
          <div className="absolute inset-x-0 bottom-0 z-10 px-[clamp(1.25rem,5vw,4.5rem)] pb-[clamp(2rem,7vh,4rem)] text-[#24150F]">
            <div className="max-w-[40rem]">
              <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{t("Das Endprodukt", "The end product")}</p>
              <h3 className="mt-3 text-balance font-serif text-[clamp(1.75rem,4.3vw,3.5rem)] font-medium leading-[1.02] tracking-[-0.035em]">
                {t(BEATS[8].de[0], BEATS[8].en[0])}
              </h3>
              <p className="mt-4 max-w-[30rem] text-[clamp(0.95rem,1.25vw,1.08rem)] leading-relaxed opacity-70">{t(BEATS[8].de[1], BEATS[8].en[1])}</p>
            </div>
          </div>
        }
      >
        <Stepper />
        <Evidence />

        {BEATS.map((b) => (
          <Beat key={b.de[0]} from={b.from} to={b.to} index={t(b.index[0], b.index[1])} title={t(b.de[0], b.en[0])} sub={t(b.de[1], b.en[1])} tone="light" scrim inLen={0.022} outLen={0.018} />
        ))}
      </PinnedStage>
    </>
  );
}
