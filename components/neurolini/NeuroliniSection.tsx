"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { LANGS, LANG_IDS, type Lang } from "@/lib/neurolini/lang";
import { setNeuroliniLang, useNeurolini } from "@/lib/neurolini/store";
import { useT } from "@/lib/i18n";
import { NeuroliniDemo } from "./NeuroliniDemo";

// Das Werkzeug erst laden, wenn jemand es selbst ausprobieren will: Die Startseite bleibt schlank.
const Neurolini = dynamic(() => import("./Neurolini").then((m) => m.Neurolini), {
  ssr: false,
  loading: () => <div className="h-96 animate-pulse rounded-[1.5rem] bg-white/50" aria-hidden="true" />,
});

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]";

/**
 * Neurolini im Abschnitt Lerntechniken – ohne eigenen Rahmen direkt in die Seite gesetzt: eine
 * Überschrift, die Wahl der Beispielsprache und der Ablauf der drei Techniken an einem Wort.
 * „Mit eigenem Wort ausprobieren“ öffnet darunter das Werkzeug (erst dann geladen).
 */
export function NeuroliniSection() {
  const t = useT();
  const data = useNeurolini();
  const lang: Lang = data.lang ?? "en";
  const [tool, setTool] = useState(false);

  const openTool = () => {
    setTool(true);
    requestAnimationFrame(() => document.getElementById("neurolini-tool")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div id="neurolini" className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h3 className="max-w-2xl text-3xl font-semibold leading-[1.08] tracking-[-0.04em] text-[#1C120C] sm:text-4xl">
          {t("Ganzheitliches Lernen – am Beispiel relevanter Themen", "Holistic learning – shown with topics that matter")}
        </h3>
        <div role="radiogroup" aria-label={t("Sprache des Beispiels", "Language of the example")} className="flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-[#8F3A1F]/10">
          {LANG_IDS.map((id) => {
            const on = id === lang;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                lang={id}
                onClick={() => setNeuroliniLang(id)}
                title={t(LANGS[id].name[0], LANGS[id].name[1])}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${focusRing} ${on ? "bg-[#1C120C] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"}`}
              >
                {LANGS[id].own}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-10">
        <NeuroliniDemo lang={lang} onTry={openTool} />
      </div>

      {tool && (
        <div id="neurolini-tool" className="mt-12 scroll-mt-28 rounded-[2rem] bg-[#FFFBF4]/85 p-4 ring-1 ring-[#8F3A1F]/12 sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-4">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Selbst ausprobieren", "Try it yourself")}</p>
            <button type="button" onClick={() => setTool(false)} className={`rounded-full px-3 py-1.5 text-sm font-semibold text-[#6B3B24] hover:text-[#1C120C] ${focusRing}`}>
              {t("Schließen", "Close")} ×
            </button>
          </div>
          <Neurolini key={lang} lang={lang} initialDish="democracy" />
        </div>
      )}
    </div>
  );
}
