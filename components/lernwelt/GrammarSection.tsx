"use client";

import { useState } from "react";
import type { CEFRBand, GrammarChapter, GrammarRole } from "../../lib/lernwelten-data";
import { QuizWidget } from "./QuizWidget";

interface GrammarSectionProps {
  chapters: GrammarChapter[];
  accentColor: string;
}

const ROLE_STYLES: Record<GrammarRole, { bg: string; fg: string; label: string }> = {
  subject: { bg: "#DCE9FA", fg: "#1E3A6B", label: "Subjekt" },
  verb: { bg: "#FBE4D5", fg: "#8F3A1F", label: "Verb" },
  object: { bg: "#DFF3E1", fg: "#1F6B3A", label: "Objekt / Ergänzung" },
  connector: { bg: "#EDE2F9", fg: "#5B3A8F", label: "Konnektor" },
  modifier: { bg: "#F1EEE9", fg: "#5C5049", label: "Angabe" },
};

const LEVELS: CEFRBand[] = ["A1–A2", "B1", "B2–C1"];

export function GrammarSection({ chapters, accentColor }: GrammarSectionProps) {
  const [levelFilter, setLevelFilter] = useState<CEFRBand | "alle">("alle");
  const [openChapter, setOpenChapter] = useState<string | null>(chapters[0]?.id ?? null);
  const [activeRole, setActiveRole] = useState<GrammarRole | null>(null);

  const visibleChapters = chapters.filter(
    (chapter) => levelFilter === "alle" || chapter.level === levelFilter,
  );

  return (
    <div>
      <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">Grammatik verstehen, nicht auswendig lernen</h3>
      <p className="mt-2 max-w-2xl text-sm text-[#6B3B24] sm:text-base">
        Jede Regel mit Gegenbeispiel und einem farbcodierten Satzbau, der Rollen im Satz sichtbar macht –
        statt einer Liste abstrakter Regeln.
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Nach Niveau filtern">
        {(["alle", ...LEVELS] as const).map((level) => {
          const isActive = levelFilter === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => setLevelFilter(level)}
              aria-pressed={isActive}
              className="rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-sm"
              style={
                isActive
                  ? { backgroundColor: accentColor, borderColor: accentColor, color: "#FFFFFF" }
                  : { backgroundColor: "transparent", borderColor: "rgba(0,0,0,0.12)", color: "#6B3B24" }
              }
            >
              {level === "alle" ? "Alle Niveaus" : level}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4">
        {visibleChapters.map((chapter) => {
          const isOpen = openChapter === chapter.id;
          return (
            <div
              key={chapter.id}
              className="rounded-[1.75rem] border border-white/70 bg-white/55 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-xl sm:p-6"
            >
              <button
                type="button"
                onClick={() => setOpenChapter(isOpen ? null : chapter.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span className="flex items-center gap-3">
                  <span
                    className="rounded-full px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-white"
                    style={{ backgroundColor: accentColor }}
                  >
                    {chapter.level}
                  </span>
                  <span className="font-serif text-lg text-[#1C120C] sm:text-xl">{chapter.title}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white transition-transform"
                  style={{ backgroundColor: accentColor, transform: isOpen ? "rotate(45deg)" : "none" }}
                >
                  +
                </span>
              </button>

              {isOpen ? (
                <div className="mt-4 grid gap-5 border-t border-black/5 pt-4">
                  <p className="text-sm leading-relaxed text-[#3A2A1E] sm:text-base">{chapter.intro}</p>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-black/10 bg-white/70 p-4">
                      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6B3B24]/70">
                        {chapter.compareLabelA}
                      </span>
                      <p className="mt-1.5 font-medium text-[#1C120C]">{chapter.compareExampleA}</p>
                    </div>
                    <div
                      className="rounded-2xl border p-4"
                      style={{ borderColor: `${accentColor}55`, backgroundColor: `${accentColor}14` }}
                    >
                      <span className="text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: accentColor }}>
                        {chapter.compareLabelB}
                      </span>
                      <p className="mt-1.5 font-medium text-[#1C120C]">{chapter.compareExampleB}</p>
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6B3B24]/70">
                      {chapter.breakdownLabel}
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {chapter.breakdown.map((token, tokenIndex) => {
                        const style = ROLE_STYLES[token.role];
                        const isDimmed = activeRole !== null && activeRole !== token.role;
                        return (
                          <span
                            key={tokenIndex}
                            className="rounded-xl px-3 py-1.5 text-sm font-medium transition-opacity sm:text-base"
                            style={{
                              backgroundColor: style.bg,
                              color: style.fg,
                              opacity: isDimmed ? 0.35 : 1,
                            }}
                          >
                            {token.text}
                          </span>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-3">
                      {(Object.keys(ROLE_STYLES) as GrammarRole[])
                        .filter((role) => chapter.breakdown.some((token) => token.role === role))
                        .map((role) => (
                          <button
                            key={role}
                            type="button"
                            onMouseEnter={() => setActiveRole(role)}
                            onMouseLeave={() => setActiveRole(null)}
                            onFocus={() => setActiveRole(role)}
                            onBlur={() => setActiveRole(null)}
                            className="flex items-center gap-1.5 text-xs text-[#6B3B24]/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                          >
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: ROLE_STYLES[role].fg }}
                            />
                            {ROLE_STYLES[role].label}
                          </button>
                        ))}
                    </div>
                  </div>

                  <QuizWidget questions={chapter.quiz} accentColor={accentColor} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
