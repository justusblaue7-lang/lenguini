"use client";

import { useMemo } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { createLessonScene, type LessonLabels } from "@/lib/neuro/lesson-scene";
import { Beat, PinnedStage } from "./PinnedStage";

/**
 * Lesson Scroll: die zweite gepinnte Neuro-Szene, zwischen "Lerntechniken"
 * und "Lernwelten". Sie ersetzt die frühere Beispielstunde und erzählt eine
 * ganze Stunde als Veränderung eines einzigen Netzes (vier Sprachen, ein
 * Gehirn): aus losen Neuronen werden über
 *
 *   A  Feynman-Technik (frei assoziieren, auf drei Ebenen erklären),
 *   B  Projektphase (Lebenswelt, Gefühle, Amygdala ↔ Hippocampus),
 *   C  Active Recall (Wortfeld, nur Schwieriges kehrt wieder, Hippocampus ↔
 *      präfrontaler Cortex)
 *
 * ein starkes Netzwerk. Die Szene selbst steht in lib/neuro/lesson-scene.ts;
 * die Zeitfenster der Textblöcke hier müssen zu deren Fortschrittsplan passen.
 * Schematisch, keine Messung (Label unten rechts).
 */

const BEATS = [
  {
    from: 0.02,
    to: 0.115,
    index: ["Start", "Start"],
    de: ["Ein komplexes Thema. Keine Strategie.", "So fühlt sich Sprachenlernen oft an: viele einzelne Teile, aber nichts hängt zusammen."],
    en: ["A big topic. No plan.", "That is how language learning often feels: lots of loose pieces, nothing connected."],
  },
  {
    from: 0.12,
    to: 0.235,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Erst mal alles sammeln.", "Du schreibst und zeichnest auf Papier auf, was dir zum Thema einfällt. Dabei entstehen die ersten Verbindungen."],
    en: ["First, just collect everything.", "You write and draw on paper whatever comes to mind about the topic. That is where the first connections form."],
  },
  {
    from: 0.235,
    to: 0.37,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Dann erklärst du es, dreimal anders.", "Einem Kleinkind, einem jungen Erwachsenen, einem Uni-Professor. Wer das kann, hat es verstanden, und im Kopf führen jetzt viele Wege zum selben Thema."],
    en: ["Then you explain it, three ways.", "To a toddler, a young adult, a university professor. If you can do that, you have understood it, and many paths in your head now lead to the same topic."],
  },
  {
    from: 0.38,
    to: 0.485,
    index: ["B · Projektphase", "B · Project phase"],
    de: ["Jetzt wird es persönlich.", "Jedes Thema wird zu einem Projekt, das etwas mit deinem Alltag zu tun hat. Vier Sprachen, vier Projekte."],
    en: ["Now it gets personal.", "Every topic becomes a project that has something to do with your everyday life. Four languages, four projects."],
  },
  {
    from: 0.485,
    to: 0.6,
    index: ["B · Projektphase", "B · Project phase"],
    de: ["Was dich berührt, bleibt.", "Wenn dir ein Thema etwas bedeutet, arbeiten Amygdala und Hippocampus enger zusammen. Dann bleibt das Gelernte länger im Kopf."],
    en: ["What moves you, stays.", "When a topic means something to you, the amygdala and the hippocampus work more closely together. What you learned then stays in your head for longer."],
  },
  {
    from: 0.61,
    to: 0.745,
    index: ["C · Active Recall", "C · Active recall"],
    de: ["Aus dem Projekt wird Wortschatz.", "Die Wörter aus deinen Projekten kommen in den Abruf. Ein Algorithmus sortiert: Was sitzt, darf ruhen. Was hakt, kommt wieder."],
    en: ["The project becomes vocabulary.", "The words from your projects go into recall. An algorithm sorts them: what sticks may rest, what snags comes back."],
  },
  {
    from: 0.745,
    to: 0.895,
    index: ["C · Active Recall", "C · Active recall"],
    de: ["Üben, wo es hakt.", "Du wiederholst nur die Wörter, die dir schwerfallen. Das stärkt den Weg zwischen Hippocampus und präfrontalem Cortex besonders gut und spart dir Zeit."],
    en: ["Practise where it snags.", "You only repeat the words you find hard. That strengthens the path between hippocampus and prefrontal cortex especially well, and saves you time."],
  },
] as const;

export function buildLessonLabels(locale: string): LessonLabels {
  if (locale === "de") {
    return {
      stepStart: "Start",
      stepA: "Feynman",
      stepB: "Projekt",
      stepC: "Active Recall",
      hippocampus: "Hippocampus",
      hippocampusSub: "SPEICHERN",
      amygdala: "Amygdala",
      amygdalaSub: "EMOTION",
      prefrontal: "Präfrontaler Cortex",
      prefrontalSub: "ABRUF",
      projects: [
        {
          title: "Sprachwandel",
          task: "Stell dir vor, jemand aus dem Jahr 1900 trifft jemanden aus dem Jahr 2050. Schreib ihr Gespräch: Die beiden reden unterschiedlich und stellen sich die Zukunft ganz anders vor.",
        },
        {
          title: "Civil Rights Movement",
          task: "Schreib ein Streitgespräch zwischen Menschen aus der Bürgerrechtsbewegung. Alle haben anderes erlebt, wollen Unterschiedliches und verstehen unter Gleichberechtigung nicht dasselbe.",
        },
        {
          title: "Vergangenheitsformen",
          task: "Mach eine bebilderte Geschichte: Drei Menschen erleben dasselbe Ereignis, das alles verändert, und erzählen es ganz unterschiedlich. Nutze dafür verschiedene spanische Vergangenheitsformen.",
        },
        {
          title: "Revolution 1789",
          task: "Bau ein digitales Museum zur Französischen Revolution, mit Briefen und Ausstellungsstücken. Sie zeigen, wie Adel, Bürgertum und einfache Leute die Revolution erlebt und gesehen haben.",
        },
      ],
      projectTag: "PROJEKT",
      open: "offen",
      known: "sitzt",
      graphTitle: "ERINNERUNG ÜBER DIE ZEIT",
      graphY: "stark",
      graphX: "Zeit",
      graphRecall: "Abruf",
      graphBase: "ohne Wiederholung",
    };
  }
  return {
    stepStart: "Start",
    stepA: "Feynman",
    stepB: "Project",
    stepC: "Active recall",
    hippocampus: "Hippocampus",
    hippocampusSub: "STORING",
    amygdala: "Amygdala",
    amygdalaSub: "EMOTION",
    prefrontal: "Prefrontal cortex",
    prefrontalSub: "RECALL",
    projects: [
      {
        title: "Language change",
        task: "Imagine someone from the year 1900 meeting someone from the year 2050. Write their conversation: they speak differently and picture the future very differently.",
      },
      {
        title: "Civil Rights Movement",
        task: "Write an argument between people from the Civil Rights Movement. They have lived through different things, want different things, and do not mean the same by equality.",
      },
      {
        title: "Past tenses",
        task: "Make an illustrated story: three people go through the same life-changing event and tell it in three different ways. Use different Spanish past tenses for it.",
      },
      {
        title: "French Revolution",
        task: "Build a digital museum about the French Revolution, with letters and exhibits. They show how the nobility, townspeople and ordinary people lived through it and saw it.",
      },
    ],
    projectTag: "PROJECT",
    open: "open",
    known: "known",
    graphTitle: "MEMORY OVER TIME",
    graphY: "strong",
    graphX: "time",
    graphRecall: "recall",
    graphBase: "no repetition",
  };
}

export function LessonScroll() {
  const t = useT();
  const { locale } = useLocale();

  const labels = useMemo(() => buildLessonLabels(locale), [locale]);
  const createScene = useMemo(() => createLessonScene(labels), [labels]);

  const kicker = t("Die Stunde", "The lesson");
  const posterTitle = t("Aus einem wirren Netz wird ein starkes Netzwerk.", "A tangled web becomes a strong network.");
  const posterSub = t(
    "Vier Sprachen, ein Gehirn. Gerade in Zeiten von KI zählt, dass du dich gut ausdrücken kannst. Das bauen wir gemeinsam auf.",
    "Four languages, one brain. Especially in times of AI, being able to express yourself well counts. We build that together.",
  );

  return (
    <PinnedStage
      id="stunde"
      label={t("Die Stunde: wie aus losen Neuronen ein Netzwerk wird", "The lesson: how loose neurons become a network")}
      scrollVh={920}
      scrollVhMobile={780}
      createScene={createScene}
      background="#EFE0CC"
      staticProgress={0.985}
      srContent={
        <>
          <h2>{kicker}</h2>
          <ol>
            {BEATS.map((b) => (
              <li key={b.de[0]}>
                {t(b.index[0], b.index[1])}: {t(b.de[0], b.en[0])} {t(b.de[1], b.en[1])}
              </li>
            ))}
          </ol>
          <ul>
            {labels.projects.map((proj) => (
              <li key={proj.title}>
                {proj.title}: {proj.task}
              </li>
            ))}
          </ul>
          <p>
            {posterTitle} {posterSub}
          </p>
        </>
      }
      staticOverlay={
        <div className="absolute inset-x-0 bottom-0 z-10 px-[clamp(1.25rem,5vw,4.5rem)] pb-[clamp(2.25rem,9vh,5rem)] text-[#24150F]">
          <div className="max-w-[64rem]">
            <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{kicker}</p>
            <h2 className="mt-3 text-balance font-serif text-[clamp(1.85rem,4.6vw,3.9rem)] font-medium leading-[1] tracking-[-0.035em]">
              {posterTitle}
            </h2>
            <p className="mt-4 max-w-[30rem] text-[clamp(0.98rem,1.3vw,1.12rem)] leading-relaxed opacity-70">{posterSub}</p>
          </div>
        </div>
      }
    >
      {/* Ehrlichkeits-Label: schematisch, keine Messung */}
      <div
        data-beat=""
        data-from="0.08"
        data-to="0.92"
        data-in="0.03"
        data-out="0.03"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[clamp(1rem,3vh,1.75rem)] right-[clamp(1.25rem,5vw,4.5rem)] z-10 font-mono text-[0.64rem] font-medium uppercase tracking-[0.2em] text-[#24150F] opacity-0"
      >
        <span className="opacity-50">{t("Schematische Darstellung, keine Messung", "Schematic illustration, not a measurement")}</span>
      </div>

      {BEATS.map((b) => (
        <Beat
          key={b.de[0]}
          from={b.from}
          to={b.to}
          index={t(b.index[0], b.index[1])}
          title={t(b.de[0], b.en[0])}
          sub={t(b.de[1], b.en[1])}
          tone="light"
          scrim
        />
      ))}

      <Beat from={0.925} to={1.01} index={kicker} title={posterTitle} sub={posterSub} tone="light" size="lg" inLen={0.045} scrim />
    </PinnedStage>
  );
}
