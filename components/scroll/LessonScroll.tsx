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
    de: ["Ein komplexes Thema. Keine Strategie.", "So beginnt Sprachenlernen oft: viele Zellen, aber keine Verbindung zwischen ihnen."],
    en: ["A complex topic. No strategy.", "That is how language learning often starts: plenty of cells, but no connection between them."],
  },
  {
    from: 0.12,
    to: 0.235,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Erst frei assoziieren.", "Du sammelst alles zum Thema, analog, in Worten und Bildern. So entstehen die ersten Verbindungen."],
    en: ["Start by associating freely.", "You collect everything about the topic by hand, in words and pictures. That is how the first connections form."],
  },
  {
    from: 0.235,
    to: 0.37,
    index: ["A · Feynman-Technik", "A · Feynman technique"],
    de: ["Dann auf drei Ebenen erklären.", "Dem Kleinkind, dem jungen Erwachsenen, dem Universitätsprofessor – jedes Mal anders. So entstehen viele Wege zum selben Thema."],
    en: ["Then explain it on three levels.", "To a toddler, a young adult, a university professor – differently each time. That builds many paths to the same topic."],
  },
  {
    from: 0.38,
    to: 0.485,
    index: ["B · Projektphase", "B · Project phase"],
    de: ["Jetzt wird es persönlich.", "Jedes Thema wird zu einem Projekt aus deiner Lebenswelt. Vier Sprachen, vier Projekte."],
    en: ["Now it gets personal.", "Every topic becomes a project from your own world. Four languages, four projects."],
  },
  {
    from: 0.485,
    to: 0.6,
    index: ["B · Projektphase", "B · Project phase"],
    de: ["Was du fühlst, bleibt.", "Steckst du Emotionen in ein Thema, springt die Verbindung zwischen Amygdala und Hippocampus an. Das Erarbeitete bleibt länger hängen."],
    en: ["What you feel, stays.", "When you put emotion into a topic, the link between amygdala and hippocampus switches on. What you worked out sticks for longer."],
  },
  {
    from: 0.61,
    to: 0.745,
    index: ["C · Active Recall", "C · Active recall"],
    de: ["Aus dem Projekt wird Wortschatz.", "Die Wörter deiner Projekte wandern in den Abruf. Ein Algorithmus sortiert: Was sitzt, ruht. Was hakt, kommt wieder."],
    en: ["The project becomes vocabulary.", "The words from your projects move into recall. An algorithm sorts them: what sticks rests, what snags comes back."],
  },
  {
    from: 0.745,
    to: 0.895,
    index: ["C · Active Recall", "C · Active recall"],
    de: ["Wiederholen, wo es hakt.", "Nur die schwierigen Wörter immer wieder abzurufen stärkt die Spur zwischen Hippocampus und präfrontalem Cortex besonders effizient."],
    en: ["Repeat where it snags.", "Retrieving only the difficult words again and again strengthens the path between hippocampus and prefrontal cortex especially efficiently."],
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
          task: "Entwickeln Sie ein Zeitreisegespräch zwischen einer Person aus dem Jahr 1900 und einer Person aus dem Jahr 2050, in dem unterschiedliche Sprachgewohnheiten und Zukunftsvisionen aufeinandertreffen.",
        },
        {
          title: "Civil Rights Movement",
          task: "Verfassen Sie ein Streitgespräch zwischen historischen Akteuren der Bürgerrechtsbewegung, in dem unterschiedliche Interessen, Erfahrungen und Vorstellungen von Gleichberechtigung sichtbar werden.",
        },
        {
          title: "Vergangenheitsformen",
          task: "Gestalten Sie eine illustrierte Geschichte, in der drei Personen dasselbe einschneidende Ereignis aus unterschiedlichen Perspektiven schildern, und verwenden Sie dabei verschiedene spanische Vergangenheitsformen.",
        },
        {
          title: "Französische Revolution",
          task: "Gestalten Sie ein digitales Museum zur Französischen Revolution mit Briefen und Exponaten, die zeigen, wie verschiedene Gesellschaftsschichten die Revolution erlebt und bewertet haben.",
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
        task: "Develop a time-travel dialogue between a person from the year 1900 and a person from the year 2050, in which different language habits and visions of the future collide.",
      },
      {
        title: "Civil Rights Movement",
        task: "Write a debate between historical figures of the Civil Rights Movement in which different interests, experiences and ideas of equality become visible.",
      },
      {
        title: "Past tenses",
        task: "Create an illustrated story in which three people recount the same life-changing event from different perspectives, using different Spanish past tenses.",
      },
      {
        title: "French Revolution",
        task: "Create a digital museum on the French Revolution with letters and exhibits that show how different social classes experienced and judged the revolution.",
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
    "Vier Sprachen, ein Gehirn. Und Kommunikation, die in Zeiten von KI wichtiger wird als je zuvor, auf einem neuen Level.",
    "Four languages, one brain. And communication, which matters more than ever in the age of AI, at a new level.",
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
