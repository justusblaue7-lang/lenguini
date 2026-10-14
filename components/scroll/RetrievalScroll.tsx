"use client";

import { useMemo } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { createRetrievalScene, type RetrievalLabels } from "@/lib/neuro/retrieval-scene";
import { Beat, PinnedStage } from "./PinnedStage";

/**
 * Retrieval Scroll: die zweite gepinnte Neuro-Szene, gedacht zwischen
 * "Lerntechniken" und "Lernwelten". Anders als die dunkle Synapse-Szene ist
 * sie eine Tuschezeichnung direkt auf dem Papierton der Seite (#EFE0CC) –
 * nahtlos zu beiden Nachbarsektionen, die Zeichnung entsteht "auf der Seite".
 *
 * Sie macht sichtbar, was Technik C (Active Recall) behauptet: ohne Abruf
 * verblasst eine Verbindung, jeder aktive Abruf frischt sie auf und sie hält
 * danach länger; am Ende hängt ein Konzept an vier Wörtern in vier Sprachen.
 * Schematisch, keine Messung (Label unten rechts).
 */

const BEATS = [
  {
    from: 0.07,
    to: 0.26,
    de: ["Gelernt ist noch nicht gespeichert.", "Direkt nach der Stunde ist jede Verbindung gleich schwach. Das neue Wort hängt am seidenen Faden."],
    en: ["Learned is not yet stored.", "Right after a lesson, every connection is equally weak. The new word hangs by a thread."],
  },
  {
    from: 0.26,
    to: 0.44,
    de: ["Ohne Abruf verblasst es.", "Mit den Tagen verlieren ungenutzte Verbindungen an Halt. Das ist normal und gut belegt."],
    en: ["Without recall, it fades.", "Over the days, unused connections lose their hold. That is normal and well documented."],
  },
  {
    from: 0.44,
    to: 0.62,
    de: ["Abrufen statt Nachlesen.", "Jedes aktive Erinnern frischt den Pfad auf, und er hält danach länger."],
    en: ["Retrieve, don't reread.", "Every act of active recall refreshes the path, and it lasts longer afterwards."],
  },
  {
    from: 0.62,
    to: 0.78,
    de: ["Aus dem Pfad wird eine Autobahn.", "Oft genutzte Verbindungen werden stabil und schnell. Sprechen wird zur Routine."],
    en: ["The path becomes a highway.", "Connections used often become stable and fast. Speaking becomes routine."],
  },
  {
    from: 0.78,
    to: 0.895,
    de: ["Ein Konzept. Vier Sprachen.", "Am Ende hängt dieselbe Idee an vier Wörtern. So bauen wir Sprache auf."],
    en: ["One concept. Four languages.", "In the end, the same idea hangs on four words. That is how we build language."],
  },
] as const;

export function RetrievalScroll() {
  const t = useT();
  const { locale } = useLocale();
  const total = String(BEATS.length).padStart(2, "0");

  const createScene = useMemo(() => {
    const labels: RetrievalLabels =
      locale === "de"
        ? {
            soma: "Zellkörper",
            dendrite: "Dendrit",
            axon: "Axon",
            synapse: "Synapse",
            cue: "REIZ",
            concept: "KONZEPT",
            graphTitle: "ERINNERUNG ÜBER DIE ZEIT",
            graphY: "stark",
            graphX: "Zeit",
            recall: "Abruf",
          }
        : {
            soma: "Cell body",
            dendrite: "Dendrite",
            axon: "Axon",
            synapse: "Synapse",
            cue: "CUE",
            concept: "CONCEPT",
            graphTitle: "MEMORY OVER TIME",
            graphY: "strong",
            graphX: "time",
            recall: "Recall",
          };
    return createRetrievalScene(labels);
  }, [locale]);

  const kicker = t("Active Recall", "Active recall");
  const posterTitle = t("Was du abrufst, bleibt.", "What you retrieve, stays.");
  const posterSub = t(
    "Genau das trainiert jede Lenguini-Stunde: aktiver Abruf, im richtigen Abstand, an echtem Inhalt.",
    "That is what every Lenguini lesson trains: active recall, well spaced, on real content.",
  );

  return (
    <PinnedStage
      id="abruf"
      label={t("Active Recall: wie Abruf Verbindungen stärkt", "Active recall: how retrieval strengthens connections")}
      scrollVh={480}
      scrollVhMobile={400}
      createScene={createScene}
      background="#EFE0CC"
      staticProgress={0.97}
      srContent={
        <>
          <h2>{kicker}</h2>
          <ol>
            {BEATS.map((b) => (
              <li key={b.de[0]}>
                {t(b.de[0], b.en[0])} {t(b.de[1], b.en[1])}
              </li>
            ))}
          </ol>
          <p>
            {posterTitle} {posterSub}
          </p>
        </>
      }
      staticOverlay={
        <div className="absolute inset-x-0 bottom-0 z-10 px-[clamp(1.25rem,5vw,4.5rem)] pb-[clamp(2.25rem,9vh,5rem)] text-[#24150F]">
          <div className="max-w-[64rem]">
            <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{kicker}</p>
            <h2 className="mt-3 text-balance font-serif text-[clamp(2.1rem,6.4vw,5.4rem)] font-medium leading-[0.98] tracking-[-0.035em]">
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
        <span className="opacity-50">
          {kicker} · {t("schematische Darstellung", "schematic illustration")}
        </span>
      </div>

      {BEATS.map((b, i) => (
        <Beat
          key={b.de[0]}
          from={b.from}
          to={b.to}
          index={`${String(i + 1).padStart(2, "0")} / ${total}`}
          title={t(b.de[0], b.en[0])}
          sub={t(b.de[1], b.en[1])}
          tone="light"
          scrim
        />
      ))}

      <Beat from={0.925} to={1.01} index={kicker} title={posterTitle} sub={posterSub} tone="light" size="xl" inLen={0.045} scrim />
    </PinnedStage>
  );
}
