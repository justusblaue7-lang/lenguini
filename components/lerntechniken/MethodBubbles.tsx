"use client";

import Image from "next/image";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { fluid } from "@/lib/fluid";

/**
 * Die drei Lerntechniken als Bildtafeln über der Stunde: B Situation Rooms groß in der Mitte, A und C
 * ergänzen. Ein Klick auf die Tafel dreht sie um: hinten steht, was die Technik ist (darunter ein
 * dezenter Hinweis). Den Ablauf der Stunde steuert die gemeinsame Zeitleiste unter dem Raum.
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

export function MethodBubbles({ active }: { active: Idx }) {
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
            aria-label={flip ? t(`${name}: Erklärung schließen`, `${name}: close explanation`, `${name}: cerrar la explicación`, `${name} : fermer l’explication`) : t(`${name}: Erklärung zeigen`, `${name}: show explanation`, `${name}: ver la explicación`, `${name} : afficher l’explication`)}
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

          {/* Buchstabe */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -left-[3%] top-[3%] flex items-center justify-center rounded-[2px] border-2 border-[#FFFBF4] bg-[#F26A21] font-mono font-bold leading-none text-white transition-opacity duration-300 ${m.big ? "h-[22%] w-[22%] text-[clamp(0.8rem,1.7vw,1.15rem)]" : "h-[24%] w-[24%] text-[clamp(0.62rem,1.2vw,0.85rem)]"} ${flip ? "opacity-0" : "opacity-100"}`}
          >
            {m.key}
          </span>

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
    <div>
      <ol aria-label={t("Die drei Lerntechniken", "The three learning techniques")} className="flex items-center justify-center gap-[clamp(0.3rem,1.4vw,1rem)] pb-[clamp(1.8rem,3.4vw,2.6rem)] pt-[2.4rem] lg:justify-start lg:pt-[clamp(0.4rem,1vw,0.8rem)]">
        {bubble(0)}
        {arrow(0)}
        {bubble(1)}
        {arrow(1)}
        {bubble(2)}
      </ol>
      <p className="mb-3 mt-1 text-center font-serif text-[0.8rem] italic text-[#1C120C]/45 lg:text-left">
        {t("Ein Klick auf eine Lerntechnik zeigt ihre Erklärung.", "Click a learning technique to see what it is.")}
      </p>
      <style>{`[data-motion="reduce"] .mb-flip { transition: none; }`}</style>
    </div>
  );
}
