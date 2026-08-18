"use client";

import Image from "next/image";
import { useState } from "react";

interface LenguiniCompanionProps {
  tips: string[];
  accentColor: string;
}

/**
 * Zeigt kuratierte Tipps als kleine Karten-Rotation. Bewusst ohne jede
 * Chat-/Eingabe-Metapher, damit später der echte KI-Agent diese Komponente
 * 1:1 ersetzen kann, ohne dass sich das Layout drumherum ändert.
 */
export function LenguiniCompanion({ tips, accentColor }: LenguiniCompanionProps) {
  const [index, setIndex] = useState(0);

  if (tips.length === 0) return null;

  function showNext() {
    setIndex((i) => (i + 1) % tips.length);
  }

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-white/70 bg-white/55 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl sm:p-6">
      <div className="flex items-start gap-4">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-white/80 bg-white/70 sm:h-16 sm:w-16">
          <Image
            src="/lenguini-logo-transparent.png"
            alt="Lenguini"
            fill
            sizes="64px"
            className="object-contain p-1.5"
          />
        </div>
        <div className="min-w-0 flex-1">
          <span
            className="text-xs font-semibold uppercase tracking-[0.22em]"
            style={{ color: accentColor }}
          >
            Lenguini-Tipp
          </span>
          <p key={index} className="mt-1.5 text-sm leading-relaxed text-[#3A2A1E] sm:text-base">
            {tips[index]}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={showNext}
        className="mt-4 rounded-full border border-black/10 bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#6B3B24] transition hover:border-black/20 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        Nächster Tipp
      </button>
    </div>
  );
}
