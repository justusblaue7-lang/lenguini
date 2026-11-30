"use client";

import Image from "next/image";
import { useT } from "@/lib/i18n";

/**
 * Lenguinis Küche: ein Standbild aus der Raum-Engine im Kinoformat (gleicher Stil wie die
 * Situation Rooms; public/neurolini/kitchen-wide.webp, Szene in lib/situation-rooms/bake/kitchen-room.ts).
 * Darüber als HTML, was sich ändert: das Gericht auf der Kreidetafel mit den drei Schritten, die
 * Etiketten der fünf Gläser und Lenguinis Sprechblase. Lenguini steht still.
 *
 * Die Prozentwerte stammen aus der Aufnahme (Projektion der Ankerpunkte der Szene).
 */
const A = {
  jars: [
    [36.11, 27.7],
    [42.45, 27.66],
    [48.82, 27.63],
    [55.22, 27.59],
    [61.64, 27.56],
  ],
  board: { l: 14.5, t: 23.55, r: 29.56, b: 49.21 },
  plate: [66.37, 68.66],
};

export interface SceneJar {
  label: string;
  /** schon im Topf (gesammelt) */
  shown: boolean;
  /** gerade wichtig */
  active: boolean;
  /** im Projekt verwendet */
  project: boolean;
}

export interface SceneStep {
  n: string;
  done: boolean;
  on: boolean;
}

const CHALK = "'Bradley Hand', 'Segoe Print', 'Chalkboard SE', 'Marker Felt', cursive";

export function KitchenScene({ word, jars, speech, steps, served }: { word: string; jars: SceneJar[]; speech: { tag?: string; text: string; lang?: string }; steps: SceneStep[]; served: boolean }) {
  const t = useT();
  // lange Wörter (z. B. „independientes“) etwas kleiner setzen, damit sie in das Etikett passen
  const jarFont = (label: string) => 0.98 * Math.min(1, 9.6 / Math.max(...label.split(/\s+/).map((w) => w.length)));
  const wordFont = Math.min(2.7, 27 / Math.max(8, word.length));
  return (
    <div className="relative w-full overflow-hidden rounded-[1.75rem] bg-[#EFE6D8] shadow-[0_28px_70px_rgba(80,45,24,0.16)] ring-1 ring-[#8F3A1F]/10 [container-type:inline-size]">
      <div className="relative aspect-[3840/1646] w-full">
        <Image src="/neurolini/kitchen-wide.webp" alt={t("Lenguini in seiner Küche, hinter ihm das Regal mit fünf Gläsern", "Lenguini in his kitchen, the shelf with five jars behind him")} fill sizes="(min-width: 1152px) 1152px, 100vw" quality={90} className="object-cover" />

        {/* Kreidetafel: das Gericht und die drei Schritte */}
        <div
          className="absolute flex flex-col items-start justify-center px-[1.5cqw] text-[#F6F2E8]"
          style={{ left: `${A.board.l}%`, top: `${A.board.t}%`, width: `${A.board.r - A.board.l}%`, height: `${A.board.b - A.board.t}%`, fontFamily: CHALK }}
        >
          <span className="text-[0.95cqw] uppercase tracking-[0.16em] text-[#F6A160]">{t("Heute im Topf", "Today’s dish")}</span>
          <span className="mt-[0.2cqw] whitespace-nowrap font-bold leading-none [text-shadow:0_0_0.4cqw_rgba(255,255,255,0.18)]" style={{ fontSize: `${wordFont}cqw` }}>
            {word}
          </span>
          <span className="mt-[0.7cqw] h-[0.12cqw] w-[70%] rounded-full bg-[#F6A160]/70" />
          <span className="mt-[0.8cqw] flex items-center gap-[0.55cqw]" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s.n} className="flex items-center gap-[0.55cqw]">
                {i > 0 && <span className={`h-[0.12cqw] w-[1.1cqw] rounded-full transition-colors duration-500 ${s.done || s.on ? "bg-[#F6A160]" : "bg-white/35"}`} />}
                <span
                  className={`flex h-[2.05cqw] w-[2.05cqw] items-center justify-center rounded-full border-[0.12cqw] text-[1.05cqw] font-bold leading-none transition-all duration-500 ${
                    s.on ? "border-[#F6A160] bg-[#F6A160] text-[#2c302d]" : s.done ? "border-[#F6A160] text-[#F6A160]" : "border-white/45 text-white/55"
                  }`}
                >
                  {s.done ? "✓" : s.n}
                </span>
              </span>
            ))}
          </span>
        </div>

        {/* Etiketten der fünf Gläser */}
        {jars.slice(0, 5).map((j, i) => (
          <span
            key={i}
            className={`absolute flex w-[5.9cqw] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[0.45cqw] px-[0.3cqw] py-[0.35cqw] text-center font-semibold leading-[1.1] shadow-[0_0.25cqw_0.7cqw_rgba(42,24,16,0.18)] transition-all duration-500 ${
              !j.shown ? "scale-90 opacity-0" : j.active ? "bg-[#F26A21] text-white ring-[0.25cqw] ring-[#F26A21]/25" : j.project ? "bg-[#FFE3CC] text-[#7A2E0E]" : "bg-[#FBF6EA] text-[#2A1810]"
            }`}
            style={{ left: `${A.jars[i][0]}%`, top: `${A.jars[i][1] + 0.6}%`, minHeight: "2.9cqw", fontSize: `${jarFont(j.label)}cqw` }}
          >
            {j.label}
          </span>
        ))}

        {/* Sprechblase rechts neben Lenguini */}
        <div
          key={speech.text}
          className="ks-say absolute rounded-[1.2cqw] bg-white px-[1.5cqw] py-[1.05cqw] text-[#1C120C] shadow-[0_1cqw_2.6cqw_rgba(42,24,16,0.2)]"
          style={{ left: "57.6%", top: "35%", width: "27%" }}
        >
          {speech.tag && <span className="mb-[0.3cqw] block text-[0.82cqw] font-semibold uppercase tracking-[0.14em] text-[#C65220]">{speech.tag}</span>}
          <span lang={speech.lang} className="block font-serif text-[1.42cqw] leading-[1.38]">
            {speech.text}
          </span>
          <span aria-hidden="true" className="absolute -left-[0.85cqw] top-[1.6cqw] h-0 w-0 border-y-[0.75cqw] border-r-[1cqw] border-y-transparent border-r-white" />
        </div>

        {/* Serviert: kleines Schild am Teller */}
        <span
          className={`absolute -translate-x-1/2 -translate-y-full rounded-full bg-[#1C120C] px-[1.1cqw] py-[0.45cqw] text-[1.1cqw] font-semibold text-white transition-all duration-500 ${served ? "opacity-100" : "translate-y-[-80%] opacity-0"}`}
          style={{ left: `${A.plate[0]}%`, top: `${A.plate[1] - 7}%` }}
        >
          {t("Serviert", "Served")} ✓
        </span>
      </div>
      <style>{`.ks-say { animation: ksSay .45s ease; } @keyframes ksSay { from { opacity: 0; transform: translateY(4px); } } [data-motion="reduce"] .ks-say { animation: none; }`}</style>
    </div>
  );
}
