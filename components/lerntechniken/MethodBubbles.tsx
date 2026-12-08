"use client";

import Image from "next/image";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { fluid } from "@/lib/fluid";

/**
 * Die drei Lerntechniken als Kreise über der Stunde: B Situation Rooms groß in der Mitte, A und C
 * ergänzen. Der Ring um jeden Kreis zeigt, wie weit die Stunde in dieser Technik ist (ein Bogen je
 * Aufgabe; ein Klick auf einen Bogen springt zur Aufgabe). Der kleine Knopf am Kreis hält die
 * Stunde an und setzt sie fort – bei den anderen Kreisen startet er deren Schritt.
 * Ein Klick auf den Kreis selbst dreht ihn um: hinten steht, was die Technik ist.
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
    img: "/lerntechniken/city2-circle.webp",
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

/** Bogen auf dem Ring (Grad, 0 = oben, im Uhrzeigersinn) */
function arc(a0: number, a1: number, r = 48) {
  const p = (a: number) => [50 + r * Math.sin((a * Math.PI) / 180), 50 - r * Math.cos((a * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
}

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
    const gap = parts.length > 1 ? 7 : 0;
    const span = 360 / parts.length;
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
            className="group absolute inset-0 rounded-full [perspective:60rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[0.9rem] focus-visible:outline-[#1C120C]"
          >
            <span
              className={`mb-flip relative block h-full w-full rounded-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d] ${flip ? "[transform:rotateY(180deg)]" : "group-hover:[transform:rotateY(14deg)]"}`}
            >
              <span
                className={`absolute inset-0 overflow-hidden rounded-full bg-[#FFFBF4] [backface-visibility:hidden] ${m.big ? "border-2 border-[#F26A21]/35" : "border border-[#8F3A1F]/16"} ${on ? "shadow-[0_20px_48px_rgba(242,106,33,0.3)]" : "shadow-[0_12px_30px_rgba(143,58,31,0.12)]"}`}
              >
                <Image src={m.img} alt="" fill sizes={fluid(m.big ? 384 : 304)} quality={90} className="object-cover" />
              </span>
              <span className="absolute inset-0 flex flex-col items-center justify-center rounded-full bg-[linear-gradient(155deg,#FFFFFF_0%,#FFF4EA_46%,#FFD3B0_100%)] px-[12%] text-center shadow-[0_20px_48px_rgba(242,106,33,0.22)] ring-1 ring-[#F26A21]/25 [backface-visibility:hidden] [container-type:inline-size] [transform:rotateY(180deg)]">
                <span className="text-[5.4cqw] font-semibold uppercase tracking-[0.16em] text-[#C2301A]">{name}</span>
                <span lang={t("de", "en")} className="mt-[3.2cqw] text-balance bg-[linear-gradient(165deg,#1C0805_0%,#4E1008_50%,#B3261A_100%)] bg-clip-text font-serif text-[8.2cqw] font-medium leading-[1.2] tracking-[-0.01em] text-transparent [hyphens:manual]">
                  {t(...m.text)}
                </span>
              </span>
            </span>
          </button>

          {/* Fortschritt: ein Bogen je Aufgabe (über dem Kreis, klickbar nur auf dem Ring) */}
          <svg viewBox="0 0 100 100" className={`pointer-events-none absolute -inset-[8%] h-[116%] w-[116%] overflow-visible transition-opacity duration-300 ${flip ? "opacity-0" : "opacity-100"}`}>
            {parts.map((f, k) => {
              const a0 = k * span + gap / 2;
              const a1 = (k + 1) * span - gap / 2;
              return (
                <g key={k}>
                  <path d={arc(a0, a1 - 0.01)} fill="none" stroke="#1C120C" strokeOpacity="0.1" strokeWidth="2.6" strokeLinecap="round" />
                  {f > 0.004 && <path d={arc(a0, a0 + (a1 - a0) * Math.min(1, f) - 0.01)} fill="none" stroke="#F26A21" strokeWidth="2.6" strokeLinecap="round" />}
                  <path
                    d={arc(a0, a1 - 0.01)}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="8"
                    pointerEvents={flip ? "none" : "stroke"}
                    className="cursor-pointer outline-none"
                    role="button"
                    tabIndex={flip ? -1 : 0}
                    aria-label={t(`${name}: Aufgabe ${k + 1} ansehen`, `${name}: watch task ${k + 1}`)}
                    onClick={() => onSeek(i, k)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSeek(i, k);
                      }
                    }}
                  />
                </g>
              );
            })}
          </svg>

          {/* Buchstabe */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -left-[3%] top-[3%] flex items-center justify-center rounded-full border-2 border-[#FFFBF4] bg-[#F26A21] font-mono font-bold leading-none text-white transition-opacity duration-300 ${m.big ? "h-[22%] w-[22%] text-[clamp(0.8rem,1.7vw,1.15rem)]" : "h-[24%] w-[24%] text-[clamp(0.62rem,1.2vw,0.85rem)]"} ${flip ? "opacity-0" : "opacity-100"}`}
          >
            {m.key}
          </span>

          {/* Anhalten / Fortsetzen bzw. diesen Schritt starten */}
          {canPlay && (
            <button
              type="button"
              onClick={() => onControl(i)}
              aria-label={on ? (paused ? t("Fortsetzen", "Continue") : t("Anhalten", "Pause")) : t(`${name} starten`, `Start ${name}`)}
              className={`absolute bottom-[1%] right-[1%] flex h-[clamp(1.7rem,3.4vw,2.3rem)] w-[clamp(1.7rem,3.4vw,2.3rem)] items-center justify-center rounded-full border-2 border-[#FFFBF4] shadow-[0_6px_16px_rgba(60,30,15,0.25)] transition duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C] ${
                on ? "bg-[#1C120C] text-white hover:bg-[#3A1D12]" : "bg-white text-[#F26A21] hover:bg-[#FFF1E6]"
              } ${flip ? "pointer-events-none opacity-0" : "opacity-100"}`}
            >
              <svg viewBox="0 0 20 20" className="h-[45%] w-[45%]" aria-hidden="true">
                {on && !paused ? <path d="M5.5 4h3.2v12H5.5zM11.3 4h3.2v12h-3.2z" fill="currentColor" /> : <path d="M6.5 3.8v12.4L16 10z" fill="currentColor" />}
              </svg>
            </button>
          )}
        </div>

        <p className={`pointer-events-none absolute left-1/2 top-full mt-[clamp(0.55rem,1.3vw,0.9rem)] flex w-max -translate-x-1/2 items-center gap-1 font-serif font-semibold leading-none tracking-[-0.02em] transition-[color,opacity] duration-500 ${m.big ? "text-[clamp(0.82rem,1.7vw,1.15rem)]" : "text-[clamp(0.7rem,1.35vw,0.95rem)]"} ${on ? "text-[#1C120C]" : "text-[#1C120C]/55"} ${flip ? "opacity-0" : "opacity-100"}`}>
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
