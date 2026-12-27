"use client";

import { useState } from "react";
import {
  CEFR_LEVELS,
  evaluate,
  getLernwelt,
  nextItem,
  placementMailto,
  placementProgress,
  startPlacement,
  submitAnswer,
  type LangKey,
  type PlacementItem,
  type PlacementResult,
  type PlacementState,
  type Confidence,
} from "../../lib/lernwelten-data";
import { LERNWELT_META_EN, useT } from "../../lib/i18n";

/** Verlässlichkeit des Ergebnisses auf Englisch, Spanisch, Französisch */
const VERLAESSLICH: Record<Confidence, [string, string, string]> = {
  hoch: ["high", "alta", "élevée"],
  mittel: ["medium", "media", "moyenne"],
  niedrig: ["low", "baja", "faible"],
};

interface PlacementTestProps {
  lang: LangKey;
  accentColor: string;
}

/**
 * Zerlegt einen Lückensatz an "___" in Vorher/Nachher, damit die Lücke als
 * eigenes Element gestylt werden kann statt als drei Unterstriche im Fließtext.
 */
function splitGap(sentence: string): [string, string] {
  const index = sentence.indexOf("___");
  if (index === -1) return [sentence, ""];
  return [sentence.slice(0, index), sentence.slice(index + 3)];
}

export function PlacementTest({ lang, accentColor }: PlacementTestProps) {
  const t = useT();
  const { meta } = getLernwelt(lang);
  const metaEn = LERNWELT_META_EN[lang];

  const [state, setState] = useState<PlacementState | null>(null);
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  const [result, setResult] = useState<PlacementResult | null>(null);

  function start() {
    // Der Seed darf erst hier entstehen: dieser Code läuft ausschließlich als
    // Reaktion auf einen Klick, also im Browser nach der Hydration – niemals
    // während des Renderns, wo Server- und Client-Wert auseinanderlaufen könnten.
    const seed = Math.floor(Date.now() % 100000);
    setResult(null);
    setPendingIndex(null);
    setState(startPlacement(lang, seed));
  }

  function choose(item: PlacementItem, index: number) {
    if (pendingIndex !== null || !state) return;
    setPendingIndex(index);

    // Kurze Pause, damit die Auswahl sichtbar bleibt, bevor die nächste Frage
    // einblendet. Keine Lösungsanzeige hier – die Erklärung gehört ans Ende.
    window.setTimeout(() => {
      const next = submitAnswer(state, item, index);
      setState(next);
      setPendingIndex(null);
      if (next.finished) setResult(evaluate(next));
    }, 450);
  }

  // Intro
  if (!state) {
    return (
      <div className="rounded-[3px] border border-white/70 bg-white/60 p-6  sm:p-10">
        <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">
          {t("Wo stehst du gerade?", "Where do you stand right now?")}
        </h3>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#6B3B24] sm:text-base">
          {t(
            "Ein adaptiver Kurztest, keine Prüfung: rund 10–16 Fragen, die sich an dein Niveau anpassen. Er prüft nur Verständnis – Sprechen und Schreiben klärt am besten das Erstgespräch.",
            "An adaptive short test, not an exam: around 10–16 questions that adapt to your level. It only tests comprehension – speaking and writing are best clarified in the intro call.",
          )}
        </p>
        <button
          type="button"
          onClick={start}
          className="mt-6 rounded-[2px] px-6 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-base"
          style={{ backgroundColor: accentColor }}
        >
          {t("Einstufungstest starten", "Start placement test")}
        </button>
      </div>
    );
  }

  // Ergebnis
  if (result) {
    const mailto = placementMailto(lang, result);
    return (
      <div className="rounded-[3px] border border-white/70 bg-white/60 p-6  sm:p-10">
        <span
          className="inline-block rounded-[2px] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-white"
          style={{ backgroundColor: accentColor }}
        >
          {t("Dein Niveau", "Your level")}: {result.level}
        </span>
        <h3 className="mt-4 font-serif text-2xl text-[#1C120C] sm:text-3xl">
          {t(result.report.headline, result.report.headlineEn)}
        </h3>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#6B3B24] sm:text-base">
          {t(result.report.summary, result.report.summaryEn)}
        </p>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#6B3B24] sm:text-base">
          {t(result.report.gap, result.report.gapEn)}
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {result.weakFocuses.length > 0 ? (
            <div className="rounded-[3px] border border-white/70 bg-white/70 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/70">
                {t("Das sehen wir uns zuerst an", "This is what we'll look at first")}
              </p>
              <ul className="mt-2 grid gap-1.5 text-sm text-[#6B3B24]">
                {result.weakFocuses.map((focus, i) => (
                  <li key={focus}>· {t(focus, result.weakFocusesEn[i])}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="rounded-[3px] border border-white/70 bg-white/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/70">
              {t("Nächste Bausteine", "Next building blocks")}
            </p>
            <ul className="mt-2 grid gap-1.5 text-sm text-[#6B3B24]">
              {result.nextFocus.map((focus, i) => (
                <li key={focus}>· {t(focus, result.nextFocusEn[i])}</li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-6 text-xs text-[#6B3B24]/70">
          {t(
            `${result.correctCount} von ${result.itemsAnswered} richtig · Verlässlichkeit: ${result.confidence}.`,
            `${result.correctCount} of ${result.itemsAnswered} correct · Confidence: ${VERLAESSLICH[result.confidence][0]}.`,
            `${result.correctCount} de ${result.itemsAnswered} correctas · Fiabilidad: ${VERLAESSLICH[result.confidence][1]}.`,
            `${result.correctCount} sur ${result.itemsAnswered} justes · Fiabilité : ${VERLAESSLICH[result.confidence][2]}.`,
          )}{" "}
          {t(result.confidenceNote, result.confidenceNoteEn)}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={mailto}
            className="rounded-[2px] px-6 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-base"
            style={{ backgroundColor: accentColor }}
          >
            {t("Ergebnis besprechen", "Discuss result")}
          </a>
          <button
            type="button"
            onClick={start}
            className="rounded-[2px] border border-black/10 bg-white/70 px-6 py-3 text-sm font-semibold text-[#1C120C] transition hover:border-black/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-base"
          >
            {t("Test wiederholen", "Retake test")}
          </button>
        </div>
      </div>
    );
  }

  // Laufender Test
  const item = nextItem(state);
  if (!item) {
    // Sollte durch `finished` bereits abgefangen sein; Absicherung gegen eine
    // leere Item-Bank statt einer weißen Seite.
    return null;
  }

  const [before, after] = item.sentence ? splitGap(item.sentence) : ["", ""];
  const progress = Math.round(placementProgress(state) * 100);

  return (
    <div className="rounded-[3px] border border-white/70 bg-white/60 p-6  sm:p-10">
      <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.2em] text-[#6B3B24]/70">
        <span>
          {t("Frage", "Question")} {state.answers.length + 1}
        </span>
        <span>{t(meta.name, metaEn.name)}</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-[2px] bg-black/5">
        <div
          className="h-full rounded-[2px] transition-all duration-500"
          style={{ width: `${progress}%`, backgroundColor: accentColor }}
        />
      </div>

      <div key={item.id} className="mt-6">
        <p className="text-sm font-medium text-[#6B3B24]">{t(item.prompt, item.promptEn)}</p>

        {item.sentence ? (
          <p className="mt-3 font-serif text-xl leading-relaxed text-[#1C120C] sm:text-2xl">
            {before}
            <span
              className="mx-1 inline-block min-w-[3ch] border-b-2 text-transparent"
              style={{ borderColor: accentColor }}
            >
              ___
            </span>
            {after}
          </p>
        ) : null}

        <div className="mt-6 grid gap-3">
          {item.options.map((option, index) => {
            const isChosen = pendingIndex === index;
            return (
              <button
                key={option}
                type="button"
                disabled={pendingIndex !== null}
                onClick={() => choose(item, index)}
                aria-pressed={isChosen}
                className="rounded-[3px] border px-5 py-3.5 text-left text-sm font-medium transition disabled:cursor-default sm:text-base"
                style={
                  isChosen
                    ? { backgroundColor: accentColor, borderColor: accentColor, color: "#FFFFFF" }
                    : { backgroundColor: "rgba(255,255,255,0.7)", borderColor: "rgba(0,0,0,0.1)", color: "#1C120C" }
                }
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>

      <p className="sr-only">
        {t("Aktuelles Niveau der Testfrage", "Current level of the test question")}:{" "}
        {CEFR_LEVELS[state.levelIndex]}
      </p>
    </div>
  );
}
