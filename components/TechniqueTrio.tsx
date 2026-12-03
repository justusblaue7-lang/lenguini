"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { fluid } from "@/lib/fluid";

/**
 * Die drei Lerntechniken: Motive, Logo (MethodLogo) und der verbundene Ablauf (TechniquePath)
 * über der Unterrichtsstunde im Situation Room „Stadt der Zukunft“ (components/lerntechniken).
 *
 * A zeigt Feynman beim Erklären (Illustration), C ein Bild aus dem gebauten Abfragetool (Recall).
 * B zeigt den Situation Room „Stadt der Zukunft“ (aus der Raum-Engine), in dem die Stunde darunter
 * spielt. Unter jedem Kreis sagt ein kleiner Knopf, dass man den Schritt ansehen kann.
 * Bewegung: nur ein sanftes Einblenden (globals.css).
 */

const ORANGE = "#F26A21";

/** A: Feynman erklärt – was man verstanden hat, kommt als klarer Strahl wieder heraus. */
function FeynmanMotif({ sizes }: { sizes: string }) {
  return <Image src="/feynman-icon.webp" alt="" fill sizes={sizes} quality={90} className="object-cover" />;
}

/** B: der Situation Room „Stadt der Zukunft“ – das umgebaute Stadtmodell vor der Skyline. */
function RoomMotif({ sizes }: { sizes: string }) {
  return <Image src="/lerntechniken/lesson-circle.webp" alt="" fill sizes={sizes} quality={90} className="object-cover" />;
}

/** C: ein Bild aus dem gebauten Abfragetool (Recall in den Situation Rooms): Karte, Antwort, Einschätzung. */
function RecallMotif({ sizes }: { sizes: string }) {
  return <Image src="/active-recall-frame.webp" alt="" fill sizes={sizes} quality={90} className="object-cover" />;
}

export type Tech = "A" | "B" | "C";

/** Das Logo einer Lerntechnik – derselbe Kreis wie oben im Abschnitt, damit die Zuordnung eindeutig ist. */
export function MethodLogo({ tech, className = "h-10 w-10" }: { tech: Tech; className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 ${className}`} aria-hidden="true">
      <span className="absolute inset-0 overflow-hidden rounded-full border border-[#8F3A1F]/20 bg-[#FFFBF4]">
        {tech === "A" ? <FeynmanMotif sizes={fluid(160)} /> : tech === "B" ? <RoomMotif sizes={fluid(160)} /> : <RecallMotif sizes={fluid(160)} />}
      </span>
      <span className="absolute -left-1 -top-1 flex h-[42%] w-[42%] items-center justify-center rounded-full border-2 border-[#FFFBF4] bg-[#F26A21] font-mono text-[0.6rem] font-bold leading-none text-white">{tech}</span>
    </span>
  );
}

/**
 * Die drei Lerntechniken als verbundener Ablauf: B Situation Rooms ist der Kern und steht groß in
 * der Mitte, A Feynman-Technik und C Active Recall ergänzen ihn links und rechts, Pfeile verbinden
 * sie. Jeder Kreis ist ein Knopf (springt zum Schritt der Vorschau darunter); der laufende
 * Schritt trägt einen orangen Ring, erledigte Pfeile sind kräftig, kommende blass.
 * `phase` 3 = alle drei durchlaufen.
 */
export function TechniquePath({ phase, onSelect }: { phase: 0 | 1 | 2 | 3; onSelect: (i: 0 | 1 | 2) => void }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Ring um den laufenden Schritt: freistehend (ohne Füllung), damit er auf jedem Farbton des
  // Verlaufs sauber sitzt
  const ring = (i: number, big = false) => (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-full border-[2.5px] border-[#F26A21] transition-[opacity,transform] duration-500 ease-out ${big ? "-inset-[0.5625rem]" : "-inset-[0.4375rem]"} ${phase === i ? "scale-100 opacity-100" : "scale-[0.97] opacity-0"}`}
    />
  );
  // Knopf unter jedem Kreis: zeigt, dass man den Schritt ansehen kann (bzw. dass er gerade läuft)
  const cta = (i: 0 | 1 | 2, name: string) => (
    <button
      type="button"
      onClick={() => onSelect(i)}
      aria-label={t(`${name} ansehen`, `Watch ${name}`)}
      className={`pointer-events-auto mt-[clamp(0.4rem,1vw,0.65rem)] inline-flex items-center gap-1.5 rounded-full px-[clamp(0.55rem,1.2vw,0.8rem)] py-[clamp(0.2rem,0.5vw,0.3rem)] text-[clamp(0.6rem,1.15vw,0.76rem)] font-semibold transition ${
        phase === i ? "bg-[#F26A21] text-white shadow-[0_6px_16px_rgba(242,106,33,0.3)]" : "bg-white text-[#C65220] ring-1 ring-[#F26A21]/35 hover:bg-[#FFF1E6]"
      } focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C]`}
    >
      {phase === i ? (
        <>
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white" />
          {t("Läuft", "Playing")}
        </>
      ) : (
        <>
          <svg viewBox="0 0 10 10" className="h-2 w-2" aria-hidden="true">
            <path d="M2 1.2v7.6L8.6 5z" fill="currentColor" />
          </svg>
          {t("Ansehen", "Watch")}
        </>
      )}
    </button>
  );
  const nameTone = (i: number) => (phase === i || phase === 3 ? "text-[#1C120C]" : "text-[#1C120C]/60");
  const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[0.625rem] focus-visible:outline-[#1C120C]";

  const side = (i: 0 | 2, key: "A" | "C", name: string, sub: string, motif: ReactNode, delay: number) => (
    <li className="tt-col relative flex w-[clamp(4.6rem,19vw,10.5rem)] shrink-0 flex-col items-center" style={{ transitionDelay: `${delay}s` }}>
      <button type="button" onClick={() => onSelect(i)} aria-current={phase === i ? "step" : undefined} aria-label={`${key}: ${name} – ${sub}`} className={`group relative block aspect-square w-full rounded-full ${focus}`}>
        {ring(i)}
        <span
          className={`absolute inset-0 overflow-hidden rounded-full border border-[#8F3A1F]/16 bg-[#FFFBF4] transition-[box-shadow,transform] duration-500 ease-out group-hover:scale-[1.03] ${phase === i ? "shadow-[0_18px_44px_rgba(242,106,33,0.26)]" : "shadow-[0_10px_26px_rgba(143,58,31,0.08)]"}`}
        >
          {motif}
        </span>
        <span
          aria-hidden="true"
          className="absolute -left-0.5 top-[6%] z-10 flex h-[clamp(1.4rem,2.8vw,1.95rem)] w-[clamp(1.4rem,2.8vw,1.95rem)] items-center justify-center rounded-full border-2 border-[#FFFBF4] bg-[#F26A21] font-mono text-[clamp(0.62rem,1.2vw,0.85rem)] font-bold text-white sm:-left-1"
        >
          {key}
        </span>
      </button>
      <div className="pointer-events-none absolute left-1/2 top-full mt-[clamp(0.7rem,1.6vw,1.15rem)] w-[calc(100%+2.4rem)] -translate-x-1/2 text-center">
        <p className={`text-balance font-serif text-[clamp(0.68rem,1.9vw,1.08rem)] font-medium leading-[1.15] tracking-[-0.02em] transition-colors duration-500 ${nameTone(i)}`}>{name}</p>
        <p className="mt-1 text-[clamp(0.52rem,1.1vw,0.7rem)] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/60">{sub}</p>
        {cta(i, name)}
      </div>
    </li>
  );
  const arrow = (i: number, delay: number) => (
    <li aria-hidden="true" className="tt-col flex shrink-0 items-center" style={{ transitionDelay: `${delay}s` }}>
      <svg viewBox="0 0 48 24" className={`h-[clamp(0.8rem,2.4vw,1.4rem)] w-[clamp(0.9rem,4vw,2.6rem)] overflow-visible transition-opacity duration-500 ${phase > i ? "opacity-100" : "opacity-30"}`}>
        <path d="M2 12 H42 M34 5 L44 12 L34 19" fill="none" stroke={ORANGE} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </li>
  );

  return (
    <div ref={ref} data-on={on ? "true" : "false"} className="tt">
      <ol aria-label={t("Die drei Lerntechniken", "The three learning techniques")} className="-mx-2 flex items-center justify-center gap-[clamp(0.2rem,1.8vw,1.25rem)] pb-[clamp(5.4rem,11vw,7.6rem)] sm:mx-auto">
        {side(0, "A", t("Feynman-Technik", "Feynman technique"), t("Echtes Verständnis", "Real understanding"), <FeynmanMotif sizes={fluid(336)} />, 0.2)}
        {arrow(0, 0.3)}
        <li className="tt-col relative flex w-[clamp(9.5rem,40vw,23rem)] shrink-0 flex-col items-center" style={{ transitionDelay: "0s" }}>
          <button type="button" onClick={() => onSelect(1)} aria-current={phase === 1 ? "step" : undefined} aria-label={`B: Situation Rooms – ${t("Projekte", "Projects")}`} className={`group relative block aspect-square w-full rounded-full ${focus}`}>
            {ring(1, true)}
            <span
              className={`absolute inset-0 overflow-hidden rounded-full border-2 border-[#F26A21]/35 bg-[#FFFBF4] transition-[box-shadow,transform] duration-500 ease-out group-hover:scale-[1.015] ${phase === 1 ? "shadow-[0_32px_70px_rgba(242,106,33,0.28)]" : "shadow-[0_28px_60px_rgba(143,58,31,0.18)]"}`}
            >
              <RoomMotif sizes={fluid(736)} />
            </span>
            <span
              aria-hidden="true"
              className="absolute left-[7%] top-[7%] z-10 flex h-[clamp(2rem,4.4vw,3rem)] w-[clamp(2rem,4.4vw,3rem)] items-center justify-center rounded-full border-[3px] border-[#FFFBF4] bg-[#F26A21] font-mono text-[clamp(0.85rem,1.9vw,1.25rem)] font-bold text-white"
            >
              B
            </span>
          </button>
          <div className="pointer-events-none absolute left-1/2 top-full mt-[clamp(0.8rem,1.8vw,1.3rem)] w-full -translate-x-1/2 text-center">
            <p className={`font-serif text-[clamp(1.05rem,3.2vw,1.9rem)] font-semibold leading-[1.05] tracking-[-0.03em] transition-colors duration-500 ${nameTone(1)}`}>Situation Rooms</p>
            <p className="mt-1 text-[clamp(0.55rem,1.15vw,0.74rem)] font-semibold uppercase tracking-[0.2em] text-[#C65220]">{t("Projekte", "Projects")}</p>
            {cta(1, "Situation Rooms")}
          </div>
        </li>
        {arrow(1, 0.5)}
        {side(2, "C", "Active Recall", t("Gezielte Abfrage", "Targeted retrieval"), <RecallMotif sizes={fluid(336)} />, 0.6)}
      </ol>
    </div>
  );
}
