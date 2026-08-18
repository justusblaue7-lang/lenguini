"use client";

import { useState } from "react";
import type { LangKey, VocabSet } from "../../lib/lernwelten-data";
import { QuizWidget } from "./QuizWidget";
import { useLocalProgress } from "./useLocalProgress";

interface VocabSectionProps {
  lang: LangKey;
  sets: VocabSet[];
  accentColor: string;
}

export function VocabSection({ lang, sets, accentColor }: VocabSectionProps) {
  const [activeSetId, setActiveSetId] = useState(sets[0]?.id ?? "");
  const activeSet = sets.find((set) => set.id === activeSetId) ?? sets[0];

  const [known, setKnown] = useLocalProgress<Record<string, boolean>>(
    `lenguini:progress:${lang}:${activeSet?.id ?? "none"}`,
    {},
  );
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});

  if (!activeSet) return null;

  const knownCount = activeSet.cards.filter((card) => known[card.id]).length;
  const progressPercent = Math.round((knownCount / activeSet.cards.length) * 100);

  function toggleFlip(id: string) {
    setFlipped((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function markCard(id: string, value: boolean) {
    setKnown({ ...known, [id]: value });
  }

  return (
    <div>
      <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">Vokabeln, die hängen bleiben</h3>
      <p className="mt-2 max-w-2xl text-sm text-[#6B3B24] sm:text-base">
        Karte antippen zum Umdrehen, dann ehrlich einschätzen: gewusst oder nochmal üben. Der Fortschritt
        wird lokal in diesem Browser gespeichert.
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Vokabel-Themen">
        {sets.map((set) => {
          const isActive = set.id === activeSetId;
          return (
            <button
              key={set.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveSetId(set.id)}
              className="rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-sm"
              style={
                isActive
                  ? { backgroundColor: accentColor, borderColor: accentColor, color: "#FFFFFF" }
                  : { backgroundColor: "transparent", borderColor: "rgba(0,0,0,0.12)", color: "#6B3B24" }
              }
            >
              {set.title}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/10">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${progressPercent}%`, backgroundColor: accentColor }}
          />
        </div>
        <span className="shrink-0 text-xs font-semibold text-[#6B3B24]/80">
          {knownCount} / {activeSet.cards.length} gewusst
        </span>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {activeSet.cards.map((card) => {
          const isFlipped = Boolean(flipped[card.id]);
          const isKnown = Boolean(known[card.id]);
          return (
            <div key={card.id} className="grid gap-2">
              <button
                type="button"
                onClick={() => toggleFlip(card.id)}
                aria-pressed={isFlipped}
                className="text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ perspective: "1200px" }}
              >
                <div
                  className="relative h-32 w-full transition-transform duration-500"
                  style={{ transformStyle: "preserve-3d", transform: isFlipped ? "rotateY(180deg)" : "none" }}
                >
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-white/70 bg-white/70 p-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl"
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    {isKnown ? (
                      <span
                        className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: accentColor }}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="font-serif text-lg text-[#1C120C]">{card.front}</span>
                  </div>
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-2xl border p-4 text-center text-white"
                    style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)", backgroundColor: accentColor }}
                  >
                    <span className="text-sm font-medium">{card.back}</span>
                    <span className="text-xs italic text-white/80">{card.example}</span>
                  </div>
                </div>
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => markCard(card.id, true)}
                  className="flex-1 rounded-full border border-black/10 bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#1F6B3A] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Gewusst
                </button>
                <button
                  type="button"
                  onClick={() => markCard(card.id, false)}
                  className="flex-1 rounded-full border border-black/10 bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#B23A24] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Nochmal
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <QuizWidget questions={activeSet.quiz} accentColor={accentColor} />
      </div>
    </div>
  );
}
