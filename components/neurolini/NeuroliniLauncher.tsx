"use client";

import dynamic from "next/dynamic";
import { useId, useState } from "react";
import { useT } from "@/lib/i18n";
import { Icon } from "./icons";

// Erst beim Aufklappen laden: Die Startseite bleibt so schlank wie bisher.
const Neurolini = dynamic(() => import("./Neurolini").then((m) => m.Neurolini), {
  ssr: false,
  loading: () => <div className="h-40 animate-pulse rounded-[1.5rem] bg-white/50" aria-hidden="true" />,
});

/** Aufklappbarer Einstieg in Neurolini unter dem Brain-Modell. */
export function NeuroliniLauncher() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div id="neurolini" className="mx-auto mt-10 max-w-6xl scroll-mt-24">
      <div className="rounded-[2rem] border border-[#8F3A1F]/14 bg-[#FFFBF4]/80 shadow-[0_24px_60px_rgba(80,45,24,0.12)] backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex w-full items-center gap-4 rounded-[2rem] p-5 text-left transition hover:bg-white/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] sm:gap-5 sm:p-6"
        >
          <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#F26A21] shadow-[0_10px_24px_rgba(242,106,33,0.35)] sm:h-16 sm:w-16">
            <svg viewBox="0 0 48 48" className="h-9 w-9 sm:h-10 sm:w-10" aria-hidden="true">
              <Icon id="dinner" x={24} y={24} size={30} color="#FFFFFF" width={2} />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/65">
              {t("Interaktives Werkzeug", "Interactive tool")}
            </span>
            <span className="mt-0.5 block font-serif text-2xl font-semibold tracking-[-0.02em] text-[#1C120C] sm:text-3xl">Neurolini</span>
            <span className="mt-1 block text-sm leading-6 text-[#6B3B24]">
              {t(
                "Die Sprachküche: Sieh zu, wie in deinem Kopf aus Wörtern ein Gespräch wird – und übe dabei die 1000 häufigsten englischen Wörter.",
                "The language kitchen: watch words turn into a conversation in your head – and practise the 1000 most common English words along the way.",
              )}
            </span>
          </span>
          <span className="hidden shrink-0 items-center gap-2 rounded-full bg-[#1C120C] px-4 py-2.5 text-sm font-bold text-white sm:flex">
            {open ? t("Schließen", "Close") : t("Öffnen", "Open")}
            <svg viewBox="0 0 20 20" className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} aria-hidden="true">
              <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <svg viewBox="0 0 20 20" className={`h-5 w-5 shrink-0 text-[#8F3A1F] transition sm:hidden ${open ? "rotate-180" : ""}`} aria-hidden="true">
            <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <div id={panelId} className="border-t border-[#8F3A1F]/10 px-4 pb-6 pt-5 sm:px-6">
            <Neurolini />
          </div>
        )}
      </div>
    </div>
  );
}
