"use client";

import { useState } from "react";
import type { QuizQuestion } from "../../lib/lernwelten-data";

interface QuizWidgetProps {
  questions: QuizQuestion[];
  accentColor: string;
}

/**
 * Kleines Selbsttest-Widget: eine Frage nach der anderen, sofortiges
 * richtig/falsch-Feedback, kein Server, keine KI – reine Vergleichslogik.
 */
export function QuizWidget({ questions, accentColor }: QuizWidgetProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  if (questions.length === 0) return null;

  const question = questions[index];
  const isLast = index === questions.length - 1;
  const isAnswered = selected !== null;
  const isCorrect = selected === question.correctIndex;

  function handleSelect(optionIndex: number) {
    if (isAnswered) return;
    setSelected(optionIndex);
    if (optionIndex === question.correctIndex) {
      setCorrectCount((count) => count + 1);
    }
  }

  function handleNext() {
    if (isLast) {
      setIndex(0);
      setSelected(null);
      setCorrectCount(0);
      return;
    }
    setIndex((i) => i + 1);
    setSelected(null);
  }

  return (
    <div className="rounded-[1.75rem] border border-white/70 bg-white/60 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-xl sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8F3A1F]/70">
          Schnelltest · Frage {index + 1} / {questions.length}
        </span>
        {isLast && isAnswered ? (
          <span className="text-xs font-semibold text-[#8F3A1F]/70">
            {correctCount} / {questions.length} richtig
          </span>
        ) : null}
      </div>

      <p className="mt-3 text-base font-medium text-[#1C120C] sm:text-lg">{question.question}</p>

      <div className="mt-4 grid gap-2.5">
        {question.options.map((option, optionIndex) => {
          const isThisSelected = selected === optionIndex;
          const isThisCorrect = optionIndex === question.correctIndex;
          let stateClasses = "border-black/10 bg-white/70 hover:border-black/20";
          if (isAnswered && isThisCorrect) {
            stateClasses = "border-emerald-500/60 bg-emerald-50 text-emerald-900";
          } else if (isAnswered && isThisSelected && !isThisCorrect) {
            stateClasses = "border-rose-500/60 bg-rose-50 text-rose-900";
          }
          return (
            <button
              key={optionIndex}
              type="button"
              onClick={() => handleSelect(optionIndex)}
              disabled={isAnswered}
              className={`rounded-2xl border px-4 py-3 text-left text-sm font-medium text-[#1C120C] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default sm:text-base ${stateClasses}`}
            >
              {option}
            </button>
          );
        })}
      </div>

      {isAnswered ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium" style={{ color: isCorrect ? "#0F7B4E" : "#B23A24" }}>
            {isCorrect ? "Richtig!" : `Fast! Richtig wäre: "${question.options[question.correctIndex]}"`}
          </p>
          <button
            type="button"
            onClick={handleNext}
            className="rounded-full px-5 py-2 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ backgroundColor: accentColor }}
          >
            {isLast ? "Nochmal von vorn" : "Nächste Frage"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
