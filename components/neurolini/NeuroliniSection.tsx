"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { NeuroliniDemo } from "./NeuroliniDemo";

// Das Werkzeug erst laden, wenn jemand selbst kochen will: Die Startseite bleibt schlank.
const Neurolini = dynamic(() => import("./Neurolini").then((m) => m.Neurolini), {
  ssr: false,
  loading: () => <div className="h-96 animate-pulse rounded-[1.5rem] bg-white/50" aria-hidden="true" />,
});

/**
 * Neurolini im Abschnitt Lerntechniken: „Zuschauen“ zeigt die drei Techniken an Democracy in
 * Lenguinis Küche (ersetzt die frühere gepinnte Szene), „Selbst kochen“ öffnet das Werkzeug.
 */
export function NeuroliniSection() {
  const t = useT();
  const [mode, setMode] = useState<"watch" | "cook">("watch");

  const tabs: { id: "watch" | "cook"; label: string }[] = [
    { id: "watch", label: t("Zuschauen", "Watch") },
    { id: "cook", label: t("Selbst kochen", "Cook yourself") },
  ];

  return (
    <div id="neurolini" className="mx-auto max-w-6xl scroll-mt-24">
      <div className="rounded-[2rem] border border-[#8F3A1F]/14 bg-[#FFFBF4]/80 shadow-[0_24px_60px_rgba(80,45,24,0.12)] backdrop-blur-sm">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-5 sm:p-6">
          <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-5">
            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full bg-[#F26A21] shadow-[0_10px_24px_rgba(242,106,33,0.35)] ring-2 ring-white sm:h-16 sm:w-16">
              <Image src="/neurolini/chef-face.png" width={64} height={64} alt="" className="h-full w-full object-cover" />
            </span>
            <span className="min-w-0">
              <span className="block text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/65">{t("Lenguinis Küche", "Lenguini's kitchen")}</span>
              <span className="mt-0.5 block font-serif text-2xl font-semibold tracking-[-0.02em] text-[#1C120C] sm:text-3xl">Neurolini</span>
              <span className="mt-1 block text-sm leading-6 text-[#6B3B24]">
                {t("Die drei Techniken an einem Wort – zum Zuschauen oder selbst Kochen.", "The three techniques on one word – to watch, or to cook yourself.")}
              </span>
            </span>
          </div>
          <div role="tablist" aria-label="Neurolini" className="inline-flex shrink-0 self-start rounded-full border border-[#8F3A1F]/15 bg-white p-1 sm:self-center">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                aria-controls="neurolini-panel"
                onClick={() => setMode(tab.id)}
                className={`rounded-full px-4 py-2 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] ${
                  mode === tab.id ? "bg-[#1C120C] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <div id="neurolini-panel" role="tabpanel" className="border-t border-[#8F3A1F]/10 px-4 pb-6 pt-5 sm:px-6">
          {mode === "watch" ? <NeuroliniDemo onCook={() => setMode("cook")} /> : <Neurolini initialDish="democracy" />}
        </div>
      </div>
    </div>
  );
}
