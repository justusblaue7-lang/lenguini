"use client";

import { useT } from "@/lib/i18n";

/**
 * Start der Seite: Lenguini (aus der Raum-Engine, im LENGUINI-INTERNATIONAL-Shirt) geht in ein Buch
 * vertieft von links nach rechts über den Bildschirm. Aus seiner Hosentasche fallen Bleistift-
 * entwürfe der Situation Rooms und segeln die Seite hinunter zu den Räumen.
 *
 * Reines CSS: Laufzyklus als Bildstreifen (public/lenguini/walk-reading.webp, 8 Phasen, Füße auf
 * der Grundlinie), der Weg als Transform; jede Skizze startet dort, wo Lenguini gerade ist (gleiche
 * Schleifenlänge, Verzögerung = Zeitpunkt auf dem Weg). Bei reduzierter Bewegung steht er still
 * und liest, drei Skizzen liegen neben ihm.
 */

const LOOP = 17; // s: Weg über den Bildschirm + Pause
const WALK = 13; // s: davon der Weg
const FROM = -16; // % der Breite
const TO = 104;
const SKETCHES: { room: string; at: number; spin: number }[] = [
  { room: "job", at: 0.2, spin: -1 },
  { room: "frieden", at: 0.33, spin: 1 },
  { room: "zukunft", at: 0.46, spin: -1 },
  { room: "bestseller", at: 0.59, spin: 1 },
  { room: "studio", at: 0.72, spin: -1 },
  { room: "business", at: 0.85, spin: 1 },
];

export function StartWalk() {
  const t = useT();
  return (
    <div className="sw relative h-[clamp(13.5rem,34vw,24rem)] w-full select-none" aria-hidden="true">
      {/* Boden: eine Bleistiftlinie mit ein paar Strichen */}
      <svg viewBox="0 0 1000 20" preserveAspectRatio="none" className="absolute inset-x-[4%] bottom-[11%] h-[0.9rem] w-[92%] text-[#3a3430]/45">
        <path d="M0 11 C 120 9, 230 13, 360 10.5 S 610 9, 740 11.5 S 900 10, 1000 10.8" fill="none" stroke="currentColor" strokeWidth="1.4" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
        <path d="M30 14 C 150 13, 300 15.5, 420 14 M520 15 C 640 14, 780 16, 930 14.5" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
      </svg>

      {/* Lenguini auf seinem Weg */}
      <div className="sw-path pointer-events-none absolute inset-x-0 bottom-[11%]">
        <div className="sw-body relative h-[clamp(9.5rem,21vw,15.5rem)] w-[calc(clamp(9.5rem,21vw,15.5rem)*0.7266)]">
          <span className="absolute -bottom-[0.25rem] left-[22%] h-[0.7rem] w-[56%] rounded-[50%] bg-[#3a2418]/15 blur-[3px]" />
          <div className="absolute inset-0 overflow-hidden">
            <div className="sw-sheet h-full w-[800%] bg-[url('/lenguini/walk-reading.webp')] bg-[length:100%_100%] bg-no-repeat" />
          </div>
        </div>
      </div>

      {/* Skizzen aus der Hosentasche */}
      {SKETCHES.map((s, i) => (
        <div key={s.room} className="sw-drop pointer-events-none absolute bottom-[calc(11%+clamp(4rem,9vw,6.5rem))]" style={{ left: `calc(${FROM + s.at * (TO - FROM)}% + clamp(4rem,9vw,6.6rem))`, animationDelay: `${(s.at * WALK).toFixed(2)}s`, ["--spin" as string]: s.spin }}>
          <div className="-translate-x-1/2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/lenguini/sketch-${s.room}.webp`} alt="" width={680} height={408} loading="lazy" decoding="async" className="w-[clamp(5.2rem,9.5vw,8.6rem)] rounded-[2px] shadow-[0_8px_18px_rgba(60,30,15,0.22)]" style={{ transform: `rotate(${(i % 2 ? 1 : -1) * (4 + i)}deg)` }} />
          </div>
        </div>
      ))}

      {/* Ohne Bewegung: drei Skizzen liegen neben ihm */}
      <div className="sw-rest pointer-events-none absolute bottom-[11%] left-[24%] hidden items-end gap-3">
        {["job", "zukunft", "business"].map((r, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={r} src={`/lenguini/sketch-${r}.webp`} alt="" width={680} height={408} loading="lazy" className="w-[clamp(5rem,9vw,8rem)] shadow-[0_6px_14px_rgba(60,30,15,0.2)]" style={{ transform: `rotate(${[-6, 3, -2][i]}deg) translateY(${[0.2, 0, 0.3][i]}rem)` }} />
        ))}
      </div>

      <span className="sr-only">{t("Lenguini geht lesend über die Seite und verliert Skizzen der Situation Rooms.", "Lenguini walks across the page reading and drops sketches of the Situation Rooms.")}</span>

      <style>{`
        .sw-path { animation: swPath ${LOOP}s linear infinite; transform: translateX(${FROM}%); will-change: transform; }
        @keyframes swPath {
          0% { transform: translateX(${FROM}%); }
          ${((WALK / LOOP) * 100).toFixed(2)}% { transform: translateX(${TO}%); }
          100% { transform: translateX(${TO}%); }
        }
        .sw-sheet { animation: swStep 0.92s steps(8) infinite; }
        @keyframes swStep { to { transform: translateX(-100%); } }
        .sw-drop { opacity: 0; animation: swDrop ${LOOP}s linear infinite both; will-change: transform, opacity; }
        @keyframes swDrop {
          0% { opacity: 0; transform: translate(0, 0) rotate(0deg) scale(0.4); }
          2.5% { opacity: 1; transform: translate(-0.6rem, 0.6rem) rotate(calc(var(--spin) * -14deg)) scale(1); }
          9% { transform: translate(1.4rem, 6rem) rotate(calc(var(--spin) * 10deg)) scale(1); }
          16% { transform: translate(-1.2rem, 13rem) rotate(calc(var(--spin) * -8deg)) scale(1); }
          23% { opacity: 1; transform: translate(1rem, 21rem) rotate(calc(var(--spin) * 7deg)) scale(0.98); }
          29% { opacity: 0; transform: translate(0, 27rem) rotate(calc(var(--spin) * -4deg)) scale(0.96); }
          100% { opacity: 0; transform: translate(0, 27rem) rotate(0deg) scale(0.96); }
        }
        [data-motion="reduce"] .sw-path { animation: none; transform: translateX(56%); }
        [data-motion="reduce"] .sw-sheet { animation: none; }
        [data-motion="reduce"] .sw-drop { display: none; }
        [data-motion="reduce"] .sw-rest { display: flex; }
      `}</style>
    </div>
  );
}
