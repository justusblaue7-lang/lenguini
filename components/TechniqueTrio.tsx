"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n";

/**
 * Die drei Lerntechniken als ein ruhiges Bild: B Situation Rooms ist der Kern und steht groß in der
 * Mitte, A Feynman-Technik und C Active Recall ergänzen ihn links und rechts – durch Pfeile zu einem
 * Ablauf verbunden.
 *
 * A und C zeigen in flacher Linienzeichnung, was Neurolini darunter vorführt (Creme, Orange,
 * Tintenbraun): A ein Netz aus Begriffen, C die Bahn zwischen Hippocampus und präfrontalem Cortex.
 * Das Gehirn ist dieselbe Silhouette wie im "Brain"-Modell (BRAIN_OUTLINE_D in app/page.tsx).
 * B zeigt einen Situation Room als Schnittmodell – den Salon der Friedensverhandlung mit Lenguini,
 * aufgenommen aus der Raum-Engine. Bewegung: nur ein sanftes Einblenden (globals.css).
 */

const INK = "#2A1810";
const ORANGE = "#F26A21";
const CREAM = "#FFF9F1";

// Umriss, Kleinhirn, Hirnstamm (SVG-Koordinaten des Neuroplastizitäts-Modells, 640×470)
const BRAIN_D =
  "M104 226 C106 178, 146 134, 206 112 C270 88, 350 90, 416 122 C478 152, 528 198, 538 244 C544 274, 530 296, 502 306 C488 312, 476 316, 466 322 C446 338, 418 352, 388 358 C352 364, 312 356, 284 340 C264 328, 250 314, 246 300 C243 288, 249 279, 260 275 C242 268, 202 262, 168 258 C134 254, 102 250, 104 226 Z";
const CEREBELLUM_D =
  "M466 322 C498 310, 532 318, 546 340 C560 364, 540 390, 508 396 C474 402, 446 390, 436 370 C428 352, 444 330, 466 322 Z";
const STEM_D = "M388 358 C392 382, 400 406, 412 424 C418 434, 432 432, 434 420 C438 398, 434 370, 428 350";
const HIPPOCAMPUS_D = "M300 330 C342 348 394 336 432 292";
const TRACT_D = "M376 338 C330 300 262 262 178 190";

/** Gehirn im Ausschnitt `view`; die Areale liegen als `children` darüber. */
function Brain({ children, view }: { children: ReactNode; view: string }) {
  return (
    <svg viewBox={view} className="absolute inset-0 h-full w-full" aria-hidden="true">
      <path d={CEREBELLUM_D} fill="#FBD5B0" stroke={INK} strokeOpacity="0.6" strokeWidth="4" />
      <path d={STEM_D} fill="none" stroke={INK} strokeOpacity="0.6" strokeWidth="4" strokeLinecap="round" />
      <path d={BRAIN_D} fill="#FDE3C8" stroke={INK} strokeOpacity="0.78" strokeWidth="5" strokeLinejoin="round" />
      {children}
    </svg>
  );
}

/** A: sechs Begriffe um einen Kern, durch Linien verbunden. */
function NetworkMotif() {
  const nodes = Array.from({ length: 6 }, (_, k) => {
    const a = (-90 + k * 60) * (Math.PI / 180);
    return { x: 60 + Math.cos(a) * 36, y: 60 + Math.sin(a) * 36 };
  });
  return (
    <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <g fill="none" strokeWidth="1.8" strokeLinecap="round">
        {nodes.map((n, k) => (
          <path key={`s${k}`} d={`M60 60 L${n.x} ${n.y}`} stroke={ORANGE} />
        ))}
        {nodes.map((n, k) => {
          const m = nodes[(k + 1) % 6];
          return <path key={`r${k}`} d={`M${n.x} ${n.y} L${m.x} ${m.y}`} stroke={INK} strokeOpacity="0.55" />;
        })}
      </g>
      {nodes.map((n, k) => (
        <circle key={k} cx={n.x} cy={n.y} r="5.5" fill={CREAM} stroke={ORANGE} strokeWidth="2.2" />
      ))}
      <circle cx="60" cy="60" r="9" fill={INK} stroke={ORANGE} strokeWidth="2.4" />
    </svg>
  );
}

/** B: ein Situation Room als Schnittmodell (Salon der Friedensverhandlung mit Lenguini). */
function RoomMotif({ sizes }: { sizes: string }) {
  return <Image src="/situation-rooms/situation-room.webp" alt="" fill sizes={sizes} className="scale-[1.14] object-cover" />;
}

/** C: Gehirn mit präfrontalem Cortex und der kräftigen Bahn zum Hippocampus. */
function RecallMotif() {
  return (
    <Brain view="84 62 384 384">
      <ellipse cx="176" cy="188" rx="66" ry="64" fill={ORANGE} fillOpacity="0.25" stroke={ORANGE} strokeOpacity="0.7" strokeWidth="4" strokeDasharray="10 8" />
      <path d={HIPPOCAMPUS_D} fill="none" stroke={ORANGE} strokeOpacity="0.4" strokeWidth="22" strokeLinecap="round" />
      <path d={TRACT_D} fill="none" stroke={ORANGE} strokeWidth="16" strokeLinecap="round" />
      <circle cx="176" cy="190" r="14" fill={CREAM} stroke={INK} strokeWidth="5" />
      <circle cx="376" cy="338" r="11" fill={CREAM} stroke={ORANGE} strokeWidth="5" />
    </Brain>
  );
}

export type Tech = "A" | "B" | "C";

/** Das Logo einer Lerntechnik – derselbe Kreis wie oben im Abschnitt, damit die Zuordnung eindeutig ist. */
export function MethodLogo({ tech, className = "h-10 w-10" }: { tech: Tech; className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 ${className}`} aria-hidden="true">
      <span className="absolute inset-0 overflow-hidden rounded-full border border-[#8F3A1F]/20 bg-[#FFFBF4]">
        {tech === "A" ? <NetworkMotif /> : tech === "B" ? <RoomMotif sizes="64px" /> : <RecallMotif />}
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

  const side = (key: "A" | "C", name: string, motif: ReactNode, delay: number) => (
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
        <p className="mt-1 text-[clamp(0.52rem,1.1vw,0.7rem)] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/60">{t("Ergänzung", "Complement")}</p>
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
      {side("A", t("Feynman-Technik", "Feynman technique"), <NetworkMotif />, 0.2)}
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
          <p className="mt-1 text-[clamp(0.55rem,1.15vw,0.74rem)] font-semibold uppercase tracking-[0.2em] text-[#C65220]">{t("Der Kern", "The core")}</p>
        </div>
      </div>
      {arrow(0.5)}
      {side("C", "Active Recall", <RecallMotif />, 0.6)}
    </div>
  );
}
