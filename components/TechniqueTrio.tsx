"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n";

/**
 * Die drei Lerntechniken als ein ruhiges Bild: B Situation Rooms ist der Kern und steht groß in der
 * Mitte, A Feynman-Technik und C Active Recall ergänzen ihn links und rechts – durch Pfeile zu einem
 * Ablauf verbunden.
 *
 * A zeigt Feynman beim Erklären, C ein Buch, aus dem ein Netz von Neuronen wächst – beide als
 * Illustration im selben Stil (Gouache-Korn, Koralle, Creme, Pflaume).
 * B zeigt einen Situation Room als Schnittmodell – den Salon der politischen Verhandlung mit Lenguini,
 * aufgenommen aus der Raum-Engine. Bewegung: nur ein sanftes Einblenden (globals.css).
 */

const ORANGE = "#F26A21";

/** A: Feynman erklärt – was man verstanden hat, kommt als klarer Strahl wieder heraus. */
function FeynmanMotif({ sizes }: { sizes: string }) {
  return <Image src="/feynman-icon.webp" alt="" fill sizes={sizes} quality={90} className="object-cover" />;
}

/** B: ein Situation Room als Schnittmodell (Salon der politischen Verhandlung mit Lenguini). */
function RoomMotif({ sizes }: { sizes: string }) {
  return <Image src="/situation-rooms/situation-room.webp" alt="" fill sizes={sizes} quality={90} className="scale-[1.14] object-cover" />;
}

/** C: aus dem aufgeschlagenen Buch wächst ein Netz von Neuronen – Abrufen macht die Spur hell. */
function RecallMotif({ sizes }: { sizes: string }) {
  return <Image src="/active-recall-icon.webp" alt="" fill sizes={sizes} quality={90} className="object-cover" />;
}

export type Tech = "A" | "B" | "C";

/** Das Logo einer Lerntechnik – derselbe Kreis wie oben im Abschnitt, damit die Zuordnung eindeutig ist. */
export function MethodLogo({ tech, className = "h-10 w-10" }: { tech: Tech; className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 ${className}`} aria-hidden="true">
      <span className="absolute inset-0 overflow-hidden rounded-full border border-[#8F3A1F]/20 bg-[#FFFBF4]">
        {tech === "A" ? <FeynmanMotif sizes="160px" /> : tech === "B" ? <RoomMotif sizes="160px" /> : <RecallMotif sizes="160px" />}
      </span>
      <span className="absolute -left-1 -top-1 flex h-[42%] w-[42%] items-center justify-center rounded-full border-2 border-[#FFFBF4] bg-[#F26A21] font-mono text-[0.6rem] font-bold leading-none text-white">{tech}</span>
    </span>
  );
}

export function TechniqueTrio() {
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
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const side = (key: "A" | "C", name: string, sub: string, motif: ReactNode, delay: number) => (
    <div role="listitem" className="tt-col relative flex w-[clamp(4.6rem,19vw,10.5rem)] shrink-0 flex-col items-center" style={{ transitionDelay: `${delay}s` }}>
      <div className="relative aspect-square w-full">
        <div className="absolute inset-0 overflow-hidden rounded-full border border-[#8F3A1F]/16 bg-[#FFFBF4]">{motif}</div>
        <span
          aria-hidden="true"
          className="absolute -left-0.5 top-[6%] z-10 flex h-[clamp(1.4rem,2.8vw,1.95rem)] w-[clamp(1.4rem,2.8vw,1.95rem)] items-center justify-center rounded-full border-2 border-[#FFFBF4] bg-[#F26A21] font-mono text-[clamp(0.62rem,1.2vw,0.85rem)] font-bold text-white sm:-left-1"
        >
          {key}
        </span>
      </div>
      <div className="absolute left-1/2 top-full mt-[clamp(0.55rem,1.4vw,1rem)] w-[calc(100%+2.4rem)] -translate-x-1/2 text-center">
        <p className="text-balance font-serif text-[clamp(0.68rem,1.9vw,1.08rem)] font-medium leading-[1.15] tracking-[-0.02em] text-[#1C120C]">{name}</p>
        <p className="mt-1 text-[clamp(0.52rem,1.1vw,0.7rem)] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/60">{sub}</p>
      </div>
    </div>
  );
  const arrow = (delay: number) => (
    <svg aria-hidden="true" viewBox="0 0 48 24" className="tt-col h-[clamp(0.8rem,2.4vw,1.4rem)] w-[clamp(0.9rem,4vw,2.6rem)] shrink-0 overflow-visible" style={{ transitionDelay: `${delay}s` }}>
      <path d="M2 12 H42 M34 5 L44 12 L34 19" fill="none" stroke={ORANGE} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  return (
    <div
      ref={ref}
      data-on={on ? "true" : "false"}
      role="list"
      aria-label={t("Die drei Lerntechniken", "The three learning techniques")}
      className="tt -mx-2 flex max-w-[60rem] items-center justify-center gap-[clamp(0.2rem,1.8vw,1.25rem)] pb-[clamp(3.2rem,8vw,5.2rem)] sm:mx-auto"
    >
      {side("A", t("Feynman-Technik", "Feynman technique"), t("Echtes Verständnis", "Real understanding"), <FeynmanMotif sizes="(min-width: 1024px) 168px, 19vw" />, 0.2)}
      {arrow(0.3)}
      <div role="listitem" className="tt-col relative flex w-[clamp(9.5rem,40vw,23rem)] shrink-0 flex-col items-center" style={{ transitionDelay: "0s" }}>
        <div className="relative aspect-square w-full">
          <div className="absolute inset-0 overflow-hidden rounded-full border-2 border-[#F26A21]/35 bg-[#FFFBF4] shadow-[0_28px_60px_rgba(143,58,31,0.18)]">
            <RoomMotif sizes="(min-width: 1024px) 368px, 40vw" />
          </div>
          <span
            aria-hidden="true"
            className="absolute left-[7%] top-[7%] z-10 flex h-[clamp(2rem,4.4vw,3rem)] w-[clamp(2rem,4.4vw,3rem)] items-center justify-center rounded-full border-[3px] border-[#FFFBF4] bg-[#F26A21] font-mono text-[clamp(0.85rem,1.9vw,1.25rem)] font-bold text-white"
          >
            B
          </span>
        </div>
        <div className="absolute left-1/2 top-full mt-[clamp(0.7rem,1.8vw,1.25rem)] w-full -translate-x-1/2 text-center">
          <p className="font-serif text-[clamp(1.05rem,3.2vw,1.9rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-[#1C120C]">Situation Rooms</p>
          <p className="mt-1 text-[clamp(0.55rem,1.15vw,0.74rem)] font-semibold uppercase tracking-[0.2em] text-[#C65220]">{t("Projekte", "Projects")}</p>
        </div>
      </div>
      {arrow(0.5)}
      {side("C", "Active Recall", t("Gezielte Abfrage", "Targeted retrieval"), <RecallMotif sizes="(min-width: 1024px) 168px, 19vw" />, 0.6)}
    </div>
  );
}
