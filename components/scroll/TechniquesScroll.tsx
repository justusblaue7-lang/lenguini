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
 *   A  Feynman-Technik: der Begriff zerfällt in Bruchstücke; beim Erklären (Kleinkind, junger
 *      Erwachsener, Professor) wachsen sie zu einem Netz zusammen.
 *   B  Projekt: das Netz wird auf die Lebenswelt angewendet; Gefühle verstärken die Verbindung
 *      zwischen Amygdala und Hippocampus.
 *   C  Active Recall: der präfrontale Cortex findet die Spur, die der Hippocampus gelegt hat;
 *      jede Runde macht die Bahn stärker.
 *
 * Die Szene (Canvas) steht in lib/neuro/learning-scene.ts, ihre Inhalte auf Englisch in
 * lib/neuro/learning-content.ts: im Englischunterricht ist das Wort selbst, sind Bruchstücke,
 * Erklärungen, Projekt und Fragen englisch. Die Erklärungen zur Technik (hier) und alle
 * Beschriftungen folgen dem Sprachschalter. Die Zeitfenster der Textblöcke hängen an TL.
 *
 * Bei reduzierter Bewegung gibt es keine Pin-Strecke: erst die drei Strategien als getrennte
 * Karten, danach das Endprodukt als Standbild – dieselbe Trennung wie im Ablauf (erst die
 * Technik, dann das, was sie hervorbringt).
 */

type Tone = "light" | "dark";

interface BeatDef {
  from: number;
  to: number;
  tone: Tone;
  index: [string, string];
  de: [string, string];
  en: [string, string];
}

const BEATS: BeatDef[] = [
  {
    from: 0,
    to: 0.052,
    tone: "light",
    index: ["Lerntechniken", "Learning techniques"],
    de: ["Drei Techniken. Ein Wort.", "Jede Stunde läuft nach demselben Muster. Wir zeigen es an einem einzigen Begriff, wie im Englischunterricht: Democracy."],
    en: ["Three techniques. One word.", "Every lesson follows the same pattern. We show it on a single term, as in an English lesson: democracy."],
  },
  {
    from: 0.092,
    to: 0.226,
    tone: "dark",
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: [
      "Erst zerlegst du den Begriff.",
      "Was fällt dir zu „Democracy“ ein? Du schreibst und zeichnest alles auf, ohne Ordnung. Heraus kommt ein Haufen Bruchstücke, die noch nichts miteinander zu tun haben.",
    ],
    en: [
      "First, you take the term apart.",
      "What comes to mind for “democracy”? You write and draw everything down, in no particular order. What you get is a heap of fragments that have nothing to do with each other yet.",
    ],
  },
  {
    from: 0.238,
    to: 0.358,
    tone: "dark",
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Dann erklärst du es, dreimal anders.", "Einem Kleinkind, einem jungen Erwachsenen, einem Professor. Beim Erklären verbindest du die Teile miteinander, und wo du stockst, findest du die Lücke."],
    en: ["Then you explain it, three ways.", "To a toddler, a young adult, a professor. Explaining connects the pieces, and where you stall, you find the gap."],
  },
  {
    from: 0.366,
    to: 0.462,
    tone: "dark",
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Aus dem Haufen wird ein Netz.", "Du schließt die Lücke, und die Bruchstücke wachsen zusammen. Das ist echtes Verstehen: Du kannst den Begriff erklären, statt Wörter aufzusagen."],
    en: ["The heap grows into a network.", "You close the gap and the fragments grow together. That is real understanding: you can explain the term instead of reciting words."],
  },
  {
    from: 0.472,
    to: 0.582,
    tone: "dark",
    index: ["B · Projekt", "B · Project"],
    de: [
      "Dann holst du es in deine Lebenswelt.",
      "Das Netz wird in einem Projekt angewendet, das mit deiner Welt zu tun hat. Hier: eine Bewertung für „Democracy™“, geschrieben aus der Sicht von Menschen, die sie nicht erleben, aber gern hätten. Dauer: 30 bis 40 Minuten.",
    ],
    en: [
      "Then you bring it into your world.",
      "The network is applied in a project that touches your own world. Here: a customer review of “Democracy™”, written from the view of people who do not live it but would love to. It takes 30 to 40 minutes.",
    ],
  },
  {
    from: 0.594,
    to: 0.7,
    tone: "dark",
    index: ["B · Projekt", "B · Project"],
    de: [
      "Gefühle machen aus Wissen Erinnerung.",
      "Wer sich beim Schreiben hineinfühlt, aktiviert die Amygdala: Das ist affektives Lernen. Sie verstärkt die Verbindung zum Hippocampus. Das Gelernte wird fester gespeichert und lässt sich später verlässlicher abrufen.",
    ],
    en: [
      "Feelings turn knowledge into memory.",
      "When you feel your way into the topic as you write, the amygdala becomes active: this is affective learning. It strengthens the link to the hippocampus. What you learned is stored more firmly and can be retrieved more reliably later.",
    ],
  },
  {
    from: 0.708,
    to: 0.8,
    tone: "dark",
    index: ["C · Active Recall", "C · Active recall"],
    de: ["Jetzt holst du es dir selbst zurück.", "Erst die Frage, dann die Antwort. Dein präfrontaler Cortex sucht die Spur, die der Hippocampus gelegt hat, und findet sie."],
    en: ["Now you fetch it back yourself.", "First the question, then the answer. Your prefrontal cortex searches for the trace the hippocampus laid down, and finds it."],
  },
  {
    from: 0.808,
    to: 0.872,
    tone: "dark",
    index: ["C · Active Recall", "C · Active recall"],
    de: [
      "Jeder Abruf macht die Bahn stärker.",
      "Mit jeder erfolgreichen Suche wird der Weg dicker und schneller, und das ganze Netz meldet sich mit. Die Abstände wachsen: Wir wiederholen, kurz bevor du vergisst.",
    ],
    en: [
      "Every recall strengthens the path.",
      "With each successful search the route gets thicker and faster, and the whole network responds. The gaps grow: we repeat just before you forget.",
    ],
  },
  {
    from: 0.882,
    to: 0.934,
    tone: "dark",
    index: ["Ergebnis", "Result"],
    de: ["Verstehen heißt: Es trägt auch im Neuen.", "Wer den Begriff so durchdrungen hat, kann ihn auf neue Lagen anwenden: eine Klassenwahl, einen Vereinsvorstand, eine Verfassung."],
    en: ["Understanding means it works in new situations too.", "Having understood the term this deeply, you can apply it to new situations: a class vote, a club board, a constitution."],
  },
  {
    from: 0.968,
    to: 1.02,
    tone: "light",
    index: ["Ergebnis", "Result"],
    de: ["Aufschreiben, anwenden, abrufen.", "In jeder Stunde, an deinem Thema, in deinem Tempo. Das unterscheidet uns von Nachhilfe, die nur Stoff wiederholt."],
    en: ["Write down, apply, recall.", "In every lesson, on your topic, at your pace. That is what sets us apart from tutoring that only repeats material."],
  },
];

/** Stationen des Steppers: Schwelle (Fortschritt), ab der die Station aktiv ist. */
const STATIONS = [
  { key: "A", de: "Feynman", en: "Feynman", p: TL.hold[0] + 0.004 },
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
    knowledge: de ? "Wissen" : "Knowledge",
    emotion: "Emotion",
    audience: de ? ["Erklärt einem Kleinkind", "Erklärt einem jungen Erwachsenen", "Erklärt einem Professor"] : ["Explained to a toddler", "Explained to a young adult", "Explained to a professor"],
    gap: de ? "Lücke" : "Gap",
    gapClosed: de ? "Lücke geschlossen" : "Gap closed",
    project: de ? "Projekt" : "Project",
    blocks: de ? "Bausteine" : "Building blocks",
    question: de ? "Frage" : "Question",
    newContext: de ? "Neue Lage" : "New situation",
    synapse: "Synapse",
    stronger: de ? "stärkere Verbindung" : "stronger connection",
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
      data-from={0.074}
      data-to={0.93}
      data-in={0.02}
      data-out={0.02}
      aria-hidden="true"
      className="ls-stepper pointer-events-none invisible absolute inset-x-0 top-[92px] z-[6] flex justify-center px-3 opacity-0 lg:top-[100px] [@media(max-height:520px)]:hidden"
    >
      <ol className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/14 bg-[#12081a]/60 p-1 shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-md sm:gap-1.5">
        {STATIONS.map((s, i) => (
          <li key={s.key} className="contents">
            <button
              type="button"
              tabIndex={-1}
              data-i={i}
              onClick={() => jumpTo(s.p + 0.004)}
              aria-label={t(s.de, s.en)}
              className="ls-step flex h-8 items-center gap-2 rounded-full px-2 text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-[#F6EBDD]/55 transition duration-300 sm:px-3"
            >
              <span className="ls-step-dot flex h-5 w-5 items-center justify-center rounded-full border border-white/25 text-[0.64rem] font-bold tracking-normal">{s.key}</span>
              <span className="ls-step-name hidden sm:inline">{t(s.de, s.en)}</span>
            </button>
            {i < STATIONS.length - 1 && <span aria-hidden="true" className="h-px w-3 bg-white/20 sm:w-5" />}
          </li>
        ))}
      </ol>
    </div>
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
        "Du zerlegst den Begriff in Bruchstücke und erklärst ihn einem Kleinkind, einem jungen Erwachsenen und einem Professor. Beim Erklären wachsen die Teile zu einem Netz zusammen, und Lücken fallen auf.",
        "You take the term apart into fragments and explain it to a toddler, a young adult and a professor. Explaining makes the pieces grow into a network, and gaps show up.",
      ),
      sample: EXPLANATIONS[0].quote,
      tag: t("Erklärt einem Kleinkind", "Explained to a toddler"),
    },
    {
      k: "B",
      title: t("Projekt", "Project"),
      lead: t("Anwenden und fühlen", "Apply and feel"),
      body: t(
        "Das Netz wird in einem Projekt aus deiner Lebenswelt angewendet. Was dich bewegt, aktiviert die Amygdala und stärkt die Verbindung zum Hippocampus: Das Gelernte bleibt.",
        "The network is applied in a project from your own world. What moves you activates the amygdala and strengthens the link to the hippocampus: what you learned stays.",
      ),
      sample: PROJECT.title,
      tag: `${t("Projekt", "Project")} · ${PROJECT.minutes} min`,
    },
    {
      k: "C",
      title: "Active Recall",
      lead: t("Abrufen und wiederholen", "Recall and repeat"),
      body: t(
        "Erst die Frage, dann die Antwort. Der präfrontale Cortex sucht die Spur, die der Hippocampus gelegt hat. Jeder Abruf macht den Weg stärker; wir wiederholen, kurz bevor du vergisst.",
        "First the question, then the answer. The prefrontal cortex searches for the trace the hippocampus laid down. Every recall strengthens the path; we repeat just before you forget.",
      ),
      sample: RECALL[0].question,
      tag: t("Frage", "Question"),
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
              <p className="mt-1 font-serif text-[1.02rem] italic leading-snug text-[#24150F]">„{g.sample}“</p>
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
        scrollVh={1000}
        scrollVhMobile={900}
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
              <li>{PROJECT.brief}</li>
              {RECALL.map((r) => (
                <li key={r.day}>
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

        {/* Ehrlichkeits-Label: schematisch, keine Messung */}
        <div
          data-beat=""
          data-from="0.1"
          data-to="0.92"
          data-in="0.03"
          data-out="0.03"
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[clamp(1rem,3vh,1.75rem)] right-[clamp(1.25rem,5vw,4.5rem)] z-10 font-mono text-[0.64rem] font-medium uppercase tracking-[0.2em] text-[#F6EBDD] opacity-0 [@media(max-height:520px)]:hidden"
        >
          <span className="opacity-45">{t("Schematische Darstellung, keine Messung", "Schematic illustration, not a measurement")}</span>
        </div>

        {BEATS.map((b) => (
          <Beat
            key={b.de[0]}
            from={b.from}
            to={b.to}
            index={t(b.index[0], b.index[1])}
            title={t(b.de[0], b.en[0])}
            sub={t(b.de[1], b.en[1])}
            tone={b.tone}
            scrim
            inLen={0.022}
            outLen={0.018}
          />
        ))}
      </PinnedStage>
    </>
  );
}

