"use client";

import Image from "next/image";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { fluid } from "@/lib/fluid";

/**
 * Die drei Lerntechniken als Bildtafeln über der Stunde: B Situation Rooms groß in der Mitte, A und C
 * ergänzen. Die Leiste unter jeder Tafel zeigt, wie weit die Stunde in dieser Technik ist (ein
 * Abschnitt je Aufgabe; ein Klick auf einen Abschnitt springt zur Aufgabe). Der kleine Knopf an der
 * Tafel hält die Stunde an und setzt sie fort – bei den anderen Tafeln startet er deren Schritt.
 * Ein Klick auf die Tafel selbst dreht sie um: hinten steht, was die Technik ist.
 */

type Idx = 0 | 1 | 2;
const TECH: { key: string; name: [string, string]; img: string; text: [string, string]; big: boolean }[] = [
  {
    key: "A",
    name: ["Feynman-Technik", "Feynman technique"],
    img: "/feynman-icon.webp",
    text: ["Sammeln von Assoziationen zu einem Thema und anschließendes adressaten­gerechtes Erklären", "Collecting associations around a topic, then explaining it to fit the audience"],
    big: false,
  },
  {
    key: "B",
    name: ["Situation Rooms", "Situation Rooms"],
    img: "/lerntechniken/city3-circle.webp",
    text: ["Interaktive Projektarbeit an kreativen, zukunfts­weisenden Themen", "Interactive project work on creative, forward-looking topics"],
    big: true,
  },
  {
    key: "C",
    name: ["Active Recall", "Active Recall"],
    img: "/active-recall-frame.webp",
    text: ["Aktives Abfragen besonders schwieriger Wörter und Konzepte", "Actively retrieving especially difficult words and concepts"],
    big: false,
  },
];

export function MethodBubbles({
  active,
  progress,
  paused,
  canPlay,
  onControl,
  onSeek,
}: {
  active: Idx;
  /** je Technik: Fortschritt je Aufgabe (0 … 1) */
  progress: number[][];
  paused: boolean;
  canPlay: boolean;
  onControl: (i: Idx) => void;
  onSeek: (i: Idx, task: number) => void;
}) {
  const t = useT();
  // Immer nur ein Kreis umgedreht – auf dem Handy wachsen sie dabei über die Nachbarn
  const [flipped, setFlipped] = useState<Idx | null>(null);
  const toggle = (i: Idx) => setFlipped((f) => (f === i ? null : i));

  const arrow = (i: Idx) => (
    <li aria-hidden="true" className="flex shrink-0 items-center">
      <svg viewBox="0 0 48 24" className={`h-[clamp(0.7rem,1.6vw,1.1rem)] w-[clamp(0.8rem,2.6vw,2rem)] overflow-visible transition-opacity duration-500 ${active > i ? "opacity-100" : "opacity-30"}`}>
        <path d="M2 12 H42 M34 5 L44 12 L34 19" fill="none" stroke="#F26A21" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </li>
  );

  const bubble = (i: Idx) => {
    const m = TECH[i];
    const on = active === i;
    const flip = flipped === i;
    const parts = progress[i];
    const name = t(...m.name);
    return (
      <li className="relative flex shrink-0 flex-col items-center">
        <div
          className={`relative aspect-square transition-transform duration-500 ease-out ${m.big ? "w-[clamp(7rem,17vw,12rem)] [--k:1.85] lg:[--k:1.3]" : "w-[clamp(5.4rem,13vw,9.5rem)] [--k:2.4] lg:[--k:1.65]"} ${flip ? "z-30" : "z-0"}`}
          style={{ transform: flip ? "scale(var(--k))" : undefined, transformOrigin: i === 0 ? "12% 30%" : i === 2 ? "88% 30%" : "50% 30%" }}
        >
          {/* Der Kreis: vorne das Motiv, hinten die Erklärung */}
          <button
            type="button"
            onClick={() => toggle(i)}
            aria-pressed={flip}
            aria-label={flip ? t(`${name}: Erklärung schließen`, `${name}: close explanation`) : t(`${name}: Erklärung zeigen`, `${name}: show explanation`)}
            className="group absolute inset-0 rounded-[2px] [perspective:60rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[0.9rem] focus-visible:outline-[#1C120C]"
          >
            <span
              className={`mb-flip relative block h-full w-full rounded-[2px] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d] ${flip ? "[transform:rotateY(180deg)]" : "group-hover:[transform:rotateY(14deg)]"}`}
            >
              <span
                className={`absolute inset-0 overflow-hidden rounded-[2px] bg-[#FFFBF4] [backface-visibility:hidden] ${m.big ? "border-2 border-[#F26A21]/35" : "border border-[#8F3A1F]/16"} ${on ? "" : ""}`}
              >
                <Image src={m.img} alt="" fill sizes={fluid(m.big ? 384 : 304)} quality={90} className="object-cover" />
              </span>
              <span className="absolute inset-0 flex flex-col items-center justify-center rounded-[2px] bg-[#FFF4EA] px-[12%] text-center  ring-1 ring-[#F26A21]/25 [backface-visibility:hidden] [container-type:inline-size] [transform:rotateY(180deg)]">
                <span className="text-[5.4cqw] font-semibold uppercase tracking-[0.16em] text-[#C2301A]">{name}</span>
                <span lang={t("de", "en")} className="mt-[3.2cqw] text-balance font-serif text-[8.2cqw] font-medium leading-[1.2] tracking-[-0.01em] text-[#4E1008] [hyphens:manual]">
                  {t(...m.text)}
                </span>
              </span>
            </span>
          </button>

          {/* Fortschritt: ein Abschnitt je Aufgabe, gerade Leiste unter der Tafel (klickbar) */}
          <div className={`absolute inset-x-0 top-[calc(100%+0.35rem)] flex h-[0.3rem] gap-[0.3rem] transition-opacity duration-300 ${flip ? "pointer-events-none opacity-0" : "opacity-100"}`}>
            {parts.map((f, k) => (
              <button
                key={k}
                type="button"
                tabIndex={flip ? -1 : 0}
                onClick={() => onSeek(i, k)}
                aria-label={t(`${name}: Aufgabe ${k + 1} ansehen`, `${name}: watch task ${k + 1}`)}
                className="relative h-full flex-1 bg-[#1C120C]/10 before:absolute before:-inset-y-2 before:inset-x-0 before:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C]"
              >
                <span className="absolute inset-y-0 left-0 bg-[#F26A21] transition-[width] duration-300" style={{ width: `${Math.min(1, Math.max(0, f)) * 100}%` }} />
              </button>
            ))}
          </div>

          {/* Buchstabe */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -left-[3%] top-[3%] flex items-center justify-center rounded-[2px] border-2 border-[#FFFBF4] bg-[#F26A21] font-mono font-bold leading-none text-white transition-opacity duration-300 ${m.big ? "h-[22%] w-[22%] text-[clamp(0.8rem,1.7vw,1.15rem)]" : "h-[24%] w-[24%] text-[clamp(0.62rem,1.2vw,0.85rem)]"} ${flip ? "opacity-0" : "opacity-100"}`}
          >
            {m.key}
          </span>

          {/* Anhalten / Fortsetzen bzw. diesen Schritt starten */}
          {canPlay && (
            <button
              type="button"
              onClick={() => onControl(i)}
              aria-label={on ? (paused ? t("Fortsetzen", "Continue") : t("Anhalten", "Pause")) : t(`${name} starten`, `Start ${name}`)}
              className={`absolute bottom-[1%] right-[1%] flex h-[clamp(1.7rem,3.4vw,2.3rem)] w-[clamp(1.7rem,3.4vw,2.3rem)] items-center justify-center rounded-[2px] border-2 border-[#FFFBF4]  transition duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C] ${
                on ? "bg-[#1C120C] text-white hover:bg-[#3A1D12]" : "bg-white text-[#F26A21] hover:bg-[#FFF1E6]"
              } ${flip ? "pointer-events-none opacity-0" : "opacity-100"}`}
            >
              <svg viewBox="0 0 20 20" className="h-[45%] w-[45%]" aria-hidden="true">
                {on && !paused ? <path d="M5.5 4h3.2v12H5.5zM11.3 4h3.2v12h-3.2z" fill="currentColor" /> : <path d="M6.5 3.8v12.4L16 10z" fill="currentColor" />}
              </svg>
            </button>
          )}
        </div>

        <p className={`pointer-events-none absolute left-1/2 top-full mt-[clamp(1.05rem,1.8vw,1.35rem)] flex w-max -translate-x-1/2 items-center gap-1 font-serif font-semibold leading-none tracking-[-0.02em] transition-[color,opacity] duration-500 ${m.big ? "text-[clamp(0.82rem,1.7vw,1.15rem)]" : "text-[clamp(0.7rem,1.35vw,0.95rem)]"} ${on ? "text-[#1C120C]" : "text-[#1C120C]/55"} ${flip ? "opacity-0" : "opacity-100"}`}>
          {name}
          <svg viewBox="0 0 16 16" className="h-[0.85em] w-[0.85em] text-[#C65220]" aria-hidden="true">
            <path d="M12.5 6.2A5 5 0 1 0 13 10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M13.2 2.6v3.9H9.3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </p>
      </li>
    );
  };

  return (
    <>
      <ol aria-label={t("Die drei Lerntechniken", "The three learning techniques")} className="flex items-center justify-center gap-[clamp(0.3rem,1.4vw,1rem)] pb-[clamp(1.8rem,3.4vw,2.6rem)] pt-[2.4rem] lg:justify-start lg:pt-[clamp(0.4rem,1vw,0.8rem)]">
        {bubble(0)}
        {arrow(0)}
        {bubble(1)}
        {arrow(1)}
        {bubble(2)}
      </ol>
      <style>{`[data-motion="reduce"] .mb-flip { transition: none; }`}</style>
    </>
  );
}
