"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";
import { LANGS, LANG_IDS, type Lang } from "@/lib/neurolini/lang";
import { setNeuroliniLang, useNeurolini } from "@/lib/neurolini/store";
import { useT } from "@/lib/i18n";
import { NeuroliniDemo } from "./NeuroliniDemo";

// Das Werkzeug erst laden, wenn jemand selbst kochen will: Die Startseite bleibt schlank.
const Neurolini = dynamic(() => import("./Neurolini").then((m) => m.Neurolini), {
  ssr: false,
  loading: () => <div className="h-96 animate-pulse rounded-[1.5rem] bg-white/50" aria-hidden="true" />,
});

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]";

/**
 * Neurolini im Abschnitt Lerntechniken: „Zuschauen“ zeigt die drei Techniken an Democracy in
 * Lenguinis Küche (ersetzt die frühere gepinnte Szene), „Selbst kochen“ öffnet das Werkzeug.
 * Die Kochsprache (Englisch, Spanisch, Französisch) gilt für beides und bleibt gemerkt.
 */
export function NeuroliniSection() {
  const t = useT();
  const data = useNeurolini();
  const lang: Lang = data.lang ?? "en";
  const [mode, setMode] = useState<"watch" | "cook">("watch");
  const [cookDish, setCookDish] = useState("democracy");

  // Beim Wechsel die ganze Arbeitsfläche ins Bild holen
  const open = (next: "watch" | "cook") => {
    setMode(next);
    requestAnimationFrame(() => document.getElementById("neurolini")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const tabs: { id: "watch" | "cook"; label: string }[] = [
    { id: "watch", label: t("Zuschauen", "Watch") },
    { id: "cook", label: t("Selbst kochen", "Cook yourself") },
  ];

  return (
    <div id="neurolini" className="mx-auto max-w-6xl">
      <div className="rounded-[2rem] border border-[#8F3A1F]/14 bg-[#FFFBF4]/80 shadow-[0_24px_60px_rgba(80,45,24,0.12)] backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-2.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-[#F26A21] ring-2 ring-white">
              <Image src="/neurolini/chef-face.png" width={44} height={44} alt="" className="h-full w-full object-cover" />
            </span>
            <span className="min-w-0">
              <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/65">{t("Lenguinis Küche", "Lenguini's kitchen")}</span>
              <span className="block font-serif text-2xl font-semibold leading-tight tracking-[-0.02em] text-[#1C120C]">Neurolini</span>
            </span>
          </div>
          <div role="radiogroup" aria-label={t("Kochsprache", "Cooking language")} className="flex flex-wrap gap-1">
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
                  className={`flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-xs font-bold transition ${focusRing} ${
                    on ? "border-[#F26A21] bg-white text-[#1C120C]" : "border-transparent text-[#6B3B24] hover:border-[#8F3A1F]/20 hover:bg-white/60"
                  }`}
                >
                  <Image src={`/neurolini/flag-${id}.png`} width={20} height={20} alt="" className={`h-5 w-5 object-contain ${on ? "" : "opacity-70"}`} />
                  {LANGS[id].own}
                </button>
              );
            })}
          </div>
          <div role="tablist" aria-label="Neurolini" className="inline-flex rounded-full border border-[#8F3A1F]/15 bg-white p-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                aria-controls="neurolini-panel"
                onClick={() => open(tab.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-bold transition ${focusRing} ${mode === tab.id ? "bg-[#1C120C] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <div id="neurolini-panel" role="tabpanel" className="border-t border-[#8F3A1F]/10 px-4 pb-3 pt-3 sm:px-6">
          {mode === "watch" ? (
            <NeuroliniDemo
              lang={lang}
              onCook={() => {
                setCookDish("democracy");
                open("cook");
              }}
            />
          ) : (
            <Neurolini
              key={lang}
              lang={lang}
              initialDish={cookDish}
              onDish={setCookDish}
            />
          )}
        </div>
      </div>
    </div>
  );
}
