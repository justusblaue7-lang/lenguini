"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { Text } from "@/lib/neurolini/kitchen";
import { PRODUCTS, type Dish } from "@/lib/neurolini/dishes";
import { useT } from "@/lib/i18n";

/*
 * Lenguinis Küche: Lenguini steht als Koch und Meister der Sprachen am Herd und rührt im
 * Lenguini-Topf. Die Zutaten der Lernenden stehen als Gläser im Regal – je öfter benutzt, desto
 * voller. Was gerade im Text vorkommt, fliegt als Lichtpunkte in den Topf. Lenguini spricht mit
 * den Wörtern und Sätzen der Lernenden (Sprechblase) – so wird aus Zutaten ein Gespräch. Erst
 * beim Servieren steht das fertige Produkt auf dem Teller an der Theke.
 *
 * Eine Kulisse in Tigerfarben (Creme, Orange, Tintenbraun), zwei Aufteilungen: breit und schmal.
 * Wohnlich durch ruhige Details, die stillstehen: warmes Licht, gemusterte Fliesen, Holz, Pflanzen,
 * Tassen und ein Stapel der Kochbücher. Bewegen darf sich nur, was zum Kochen gehört.
 */

export interface Jar {
  label: string;
  used: boolean;
  project: boolean;
  active: boolean;
  pruned: boolean;
}

const ORANGE = "#F26A21";
const INK = "#2A1810";
const CREAM = "#FFF9F1";
const RUST = "#8F3A1F";
const WOOD = "#B5652F";

interface Layout {
  w: number;
  h: number;
  img: { x: number; y: number; w: number };
  counter: number;
  shelves: { x0: number; x1: number; y: number[]; per: number; gap: number; first: number };
  jar: { w: number; h: number; font: number };
  bubble: { x: number; y: number; w: number; h: number };
  plate: { x: number };
  window: { x: number; y: number; w: number; h: number } | null;
  board: { x: number; y: number; w: number; h: number; big: boolean };
  rail: { x0: number; x1: number; y: number } | null;
  lamp: { x: number } | null;
  narrow: boolean;
}

const WIDE: Layout = {
  w: 1200,
  h: 500,
  img: { x: 490, y: 84, w: 300 },
  counter: 432,
  shelves: { x0: 822, x1: 1180, y: [118, 234, 350], per: 5, gap: 70, first: 858 },
  jar: { w: 44, h: 58, font: 12 },
  bubble: { x: 232, y: 198, w: 276, h: 86 },
  plate: { x: 1015 },
  window: { x: 40, y: 58, w: 160, h: 186 },
  board: { x: 232, y: 30, w: 222, h: 156, big: true },
  rail: { x0: 250, x1: 460, y: 304 },
  lamp: { x: 707 },
  narrow: false,
};

const NARROW: Layout = {
  w: 600,
  h: 852,
  img: { x: 312, y: 488, w: 270 },
  counter: 804,
  shelves: { x0: 12, x1: 588, y: [92, 218, 344], per: 5, gap: 112, first: 76 },
  jar: { w: 60, h: 62, font: 18 },
  bubble: { x: 16, y: 496, w: 322, h: 104 },
  plate: { x: 140 },
  window: null,
  board: { x: 20, y: 394, w: 262, h: 90, big: false },
  rail: null,
  lamp: null,
  narrow: true,
};

/** Maße des Maskottchen-Bilds (public/neurolini/chef.png) und markante Punkte darin. */
const CHEF = { w: 329, h: 395, mouth: { x: 128, y: 168 }, pot: { x: 129, y: 284 }, potL: 22, potR: 236 };

/** Lange Zutaten auf zwei Zeilen umbrechen, am Leerzeichen nahe der Mitte. */
export function wrapJar(label: string): string[] {
  if (label.length <= 10 || !label.includes(" ")) return [label];
  const mid = label.length / 2;
  let best = -1;
  for (let i = 0; i < label.length; i++) if (label[i] === " " && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return [label.slice(0, best), label.slice(best + 1)];
}

/** Ein Stapel der vier Kochbücher, in ihren Umschlagfarben, oben eine Tasse. */
function BookStack({ x, y, s = 1, mug = true }: { x: number; y: number; s?: number; mug?: boolean }) {
  const books = [
    { w: 96, h: 14, fill: "#4A1F10", band: "#F9C89A", dx: 0 },
    { w: 88, h: 12, fill: "#1C120C", band: ORANGE, dx: 5 },
    { w: 92, h: 13, fill: ORANGE, band: CREAM, dx: -2 },
    { w: 82, h: 12, fill: "#FFF1DE", band: RUST, dx: 6 },
  ];
  let top = 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} aria-hidden="true">
      <ellipse cx={2} cy={1} rx={56} ry={4} fill={INK} opacity="0.14" />
      {books.map((b, k) => {
        top -= b.h;
        return (
          <g key={k}>
            <rect x={b.dx - b.w / 2} y={top} width={b.w} height={b.h} rx="2.5" fill={b.fill} stroke={INK} strokeOpacity="0.55" strokeWidth="1.4" />
            <rect x={b.dx - b.w / 2 + 9} y={top + 1.4} width="4" height={b.h - 2.8} fill={b.band} opacity="0.85" />
            <rect x={b.dx + b.w / 2 - 16} y={top + 1.4} width="2.4" height={b.h - 2.8} fill={b.band} opacity="0.6" />
          </g>
        );
      })}
      {mug && (
        <g transform={`translate(10 ${top})`}>
          <path d="M11 -19c7 -1 8 11 0 12" fill="none" stroke={INK} strokeOpacity="0.6" strokeWidth="2.4" />
          <path d="M-12 -24h24l-2 22a3 3 0 0 1-3 2h-14a3 3 0 0 1-3-2z" fill="#FFFDF8" stroke={INK} strokeOpacity="0.6" strokeWidth="1.6" />
          <path d="M-11 -17h22" stroke={ORANGE} strokeWidth="3" />
        </g>
      )}
    </g>
  );
}

/** Eine kleine Pflanze im Terrakotta-Topf (Blätter in warmen Tönen). */
function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} aria-hidden="true">
      <g stroke={RUST} strokeOpacity="0.45" strokeWidth="1">
        <path d="M0 -20c-18 -6 -24 -20 -20 -34c14 6 22 18 20 34z" fill="#C9773F" />
        <path d="M0 -20c17 -8 21 -23 15 -36c-13 8 -19 21 -15 36z" fill="#D98A4B" />
        <path d="M0 -20c-5 -14 -3 -32 3 -44c7 13 6 31 -3 44z" fill="#B5652F" />
        <path d="M0 -20c-14 2 -25 -3 -31 -13c14 -4 26 1 31 13z" fill="#E0A066" />
        <path d="M0 -20c13 2 24 -2 30 -11c-13 -5 -25 -1 -30 11z" fill="#C9773F" />
      </g>
      <path d="M-14 -22h28l-4 22h-20z" fill="#A9592A" stroke={INK} strokeOpacity="0.5" strokeWidth="1.4" />
      <rect x="-16" y="-26" width="32" height="6" rx="2" fill="#C9773F" stroke={INK} strokeOpacity="0.5" strokeWidth="1.4" />
    </g>
  );
}

/** Eine Tasse am Haken. */
function HangingMug({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g aria-hidden="true">
      <path d={`M${x} ${y}v5`} stroke={INK} strokeOpacity="0.6" strokeWidth="1.8" strokeLinecap="round" />
      <path d={`M${x + 10} ${y + 10}c7 0 7 11 0 11`} fill="none" stroke={INK} strokeOpacity="0.55" strokeWidth="2.2" />
      <path d={`M${x - 11} ${y + 5}h22v17a4 4 0 0 1-4 4h-14a4 4 0 0 1-4-4z`} fill={color} stroke={INK} strokeOpacity="0.55" strokeWidth="1.6" />
    </g>
  );
}

/** Eine Schnur getrockneter Chilis. */
function ChiliString({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g aria-hidden="true">
      <path d={`M${x} 0V${y + n * 13}`} stroke={RUST} strokeWidth="1.8" />
      {Array.from({ length: n }, (_, k) => {
        const side = k % 2 ? 1 : -1;
        const cy = y + k * 13;
        return <path key={k} d={`M${x} ${cy}c${side * 8} 1 ${side * 12} 8 ${side * 9} 20c${-side * 5} -5 ${-side * 10} -11 ${-side * 9} -20z`} fill={k % 3 === 1 ? RUST : ORANGE} stroke={INK} strokeOpacity="0.4" strokeWidth="1" />;
      })}
      <circle cx={x} cy={y + n * 13} r="3" fill={RUST} />
    </g>
  );
}

export function KitchenStage({
  dish,
  jars,
  speech,
  steps,
  heat,
  served,
  focus,
  onFocus,
}: {
  dish: Dish;
  jars: Jar[];
  speech: string;
  steps: { label: Text; tech: string; done: boolean }[];
  heat: number;
  served: boolean;
  focus: string | null;
  onFocus: (label: string | null) => void;
}) {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  const ref = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 640));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const L = narrow ? NARROW : WIDE;
  const s = L.img.w / CHEF.w;
  const imgH = CHEF.h * s;
  const mouth = { x: L.img.x + CHEF.mouth.x * s, y: L.img.y + CHEF.mouth.y * s };
  const pot = { x: L.img.x + CHEF.pot.x * s, y: L.img.y + CHEF.pot.y * s };
  const potL = L.img.x + CHEF.potL * s;
  const potR = L.img.x + CHEF.potR * s;

  // Gläser auf die Regalbretter verteilen
  const slots = L.shelves.y.length * L.shelves.per;
  const jarPos = (i: number) => ({ x: L.shelves.first + (i % L.shelves.per) * L.shelves.gap, y: L.shelves.y[Math.floor(i / L.shelves.per)] });
  const shown = jars.slice(0, slots);
  const placeholders = shown.length === 0 ? 3 : 0;

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const b = L.bubble;
  const tail = `M${b.x + b.w - 2} ${b.y + b.h * 0.34} L${b.x + b.w + (L.narrow ? 26 : 30)} ${mouth.y + (L.narrow ? 4 : 6)} L${b.x + b.w - 2} ${b.y + b.h * 0.72} Z`;

  return (
    <div ref={ref} className="relative w-full select-none overflow-hidden rounded-[1.5rem] border border-[#8F3A1F]/12 shadow-[0_18px_44px_rgba(80,45,24,0.1)]">
      <style>{`
        .ks-bob { transform-box: fill-box; transform-origin: 50% 100%; animation: ksBob 3.6s ease-in-out infinite; }
        @keyframes ksBob { 0%,100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-3px) rotate(-0.6deg); } }
        .ks-swing { transform-box: fill-box; transform-origin: 50% 0; animation: ksSwing 4.5s ease-in-out infinite; }
        @keyframes ksSwing { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
        .ks-steam { transform-box: fill-box; animation: ksSteam 3.4s ease-in-out infinite; }
        @keyframes ksSteam { 0% { transform: translateY(6px); opacity: 0; } 40% { opacity: var(--o, .5); } 100% { transform: translateY(-14px); opacity: 0; } }
        .ks-pop { transform-box: fill-box; transform-origin: 50% 100%; animation: ksPop .55s cubic-bezier(.3,1.6,.5,1); }
        @keyframes ksPop { from { transform: scale(0.2) translateY(-30px); opacity: 0; } }
        .ks-glow { transform-box: fill-box; transform-origin: center; animation: ksGlow 2.2s ease-in-out infinite; }
        @keyframes ksGlow { 0%,100% { opacity: .25; } 50% { opacity: .6; } }
        .ks-say { animation: ksSay .45s ease; }
        @keyframes ksSay { from { opacity: 0; transform: translateY(4px); } }
        [data-motion="reduce"] .ks-bob, [data-motion="reduce"] .ks-swing, [data-motion="reduce"] .ks-steam, [data-motion="reduce"] .ks-pop, [data-motion="reduce"] .ks-glow, [data-motion="reduce"] .ks-say { animation: none; }
        [data-motion="reduce"] .ks-dot { display: none; }
        .ks-jar:focus-visible .ks-glass { stroke: ${ORANGE}; stroke-width: 3; }
      `}</style>
      <svg viewBox={`0 0 ${L.w} ${L.h}`} className="block h-auto w-full" role="img" aria-label={t("Lenguini kocht in seiner Küche", "Lenguini cooking in his kitchen")}>
        <defs>
          <linearGradient id="ks-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFF6EA" />
            <stop offset="1" stopColor="#FBE3C6" />
          </linearGradient>
          <linearGradient id="ks-pane" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFF1DC" />
            <stop offset="1" stopColor="#F9BE85" />
          </linearGradient>
          <radialGradient id="ks-lamp" cx="0.5" cy="0.3" r="0.7">
            <stop offset="0" stopColor="#FFE2B8" stopOpacity="0.9" />
            <stop offset="1" stopColor="#FFE2B8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ks-pot" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={ORANGE} stopOpacity="0.55" />
            <stop offset="1" stopColor={ORANGE} stopOpacity="0" />
          </radialGradient>
          <pattern id="ks-tiles" width="102" height="102" patternUnits="userSpaceOnUse">
            <rect width="102" height="102" fill="#FDEBD6" />
            <rect x="34" y="34" width="34" height="34" fill="#FBE0C2" />
            <path d="M51 39l5 7l7 5l-7 5l-5 7l-5 -7l-7 -5l7 -5z" fill={ORANGE} opacity="0.4" />
            <circle cx="51" cy="51" r="2.2" fill="#FDEBD6" />
            <circle cx="0" cy="0" r="5" fill={RUST} opacity="0.1" />
            <circle cx="102" cy="0" r="5" fill={RUST} opacity="0.1" />
            <circle cx="0" cy="102" r="5" fill={RUST} opacity="0.1" />
            <circle cx="102" cy="102" r="5" fill={RUST} opacity="0.1" />
            <path d="M0 0.5H102M0 34.5H102M0 68.5H102M0.5 0V102M34.5 0V102M68.5 0V102" stroke={RUST} strokeOpacity="0.14" strokeWidth="1" />
          </pattern>
          <linearGradient id="ks-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#C9773F" />
            <stop offset="1" stopColor={RUST} />
          </linearGradient>
          <linearGradient id="ks-cab" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F7D9B6" />
            <stop offset="1" stopColor="#EFC597" />
          </linearGradient>
          <radialGradient id="ks-corners" cx="0.55" cy="0.42" r="0.78">
            <stop offset="0.55" stopColor="#8F3A1F" stopOpacity="0" />
            <stop offset="1" stopColor="#8F3A1F" stopOpacity="0.13" />
          </radialGradient>
          <filter id="ks-blur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.6" />
          </filter>
          {L.window && (
            <clipPath id="ks-glass">
              <rect x={L.window.x} y={L.window.y} width={L.window.w} height={L.window.h} rx="8" />
            </clipPath>
          )}
        </defs>

        {/* Wand, Fliesenspiegel, Lichtstimmung */}
        <rect width={L.w} height={L.h} fill="url(#ks-wall)" />
        <rect y={L.counter - (L.narrow ? 120 : 132)} width={L.w} height={L.narrow ? 120 : 132} fill="url(#ks-tiles)" />
        <rect y={L.counter - (L.narrow ? 124 : 136)} width={L.w} height="4" fill={RUST} opacity="0.22" />
        {L.lamp && <ellipse cx={L.lamp.x} cy={220} rx={260} ry={210} fill="url(#ks-lamp)" />}
        <ellipse cx={pot.x} cy={pot.y + 20} rx={(potR - potL) * 0.9} ry={90} fill="url(#ks-pot)" opacity={0.2 + 0.6 * heat} className="ks-glow" />

        {/* Fenster mit warmem Licht */}
        {L.window && (
          <g>
            <polygon
              points={`${L.window.x + 10},${L.window.y + L.window.h} ${L.window.x + L.window.w - 10},${L.window.y + L.window.h} ${L.window.x + L.window.w + 170},${L.counter} ${L.window.x + 40},${L.counter}`}
              fill="#FFF3E2"
              opacity="0.55"
            />
            <rect x={L.window.x} y={L.window.y} width={L.window.w} height={L.window.h} rx="10" fill="url(#ks-pane)" stroke={INK} strokeOpacity="0.75" strokeWidth="6" />
            <g clipPath="url(#ks-glass)">
              <circle cx={L.window.x + L.window.w * 0.66} cy={L.window.y + L.window.h * 0.36} r="22" fill="#FFF8EE" opacity="0.9" />
              <g fill="#FFFAF2" opacity="0.8">
                <ellipse cx={L.window.x + 42} cy={L.window.y + 66} rx="22" ry="8" />
                <ellipse cx={L.window.x + 34} cy={L.window.y + 60} rx="11" ry="8" />
                <ellipse cx={L.window.x + 50} cy={L.window.y + 58} rx="13" ry="10" />
              </g>
              <path d={`M${L.window.x} ${L.window.y + L.window.h - 46} q40 -30 80 -6 t80 -8 V${L.window.y + L.window.h} H${L.window.x} Z`} fill="#EDB07C" opacity="0.7" />
              <path d={`M${L.window.x} ${L.window.y + L.window.h - 22} q50 -22 96 -4 t64 -4 V${L.window.y + L.window.h} H${L.window.x} Z`} fill="#D98A4B" opacity="0.7" />
            </g>
            <path d={`M${L.window.x + L.window.w / 2} ${L.window.y}V${L.window.y + L.window.h}M${L.window.x} ${L.window.y + L.window.h / 2}H${L.window.x + L.window.w}`} stroke={INK} strokeOpacity="0.75" strokeWidth="5" />
            <path
              d={`M${L.window.x - 12} ${L.window.y - 6} H${L.window.x + L.window.w + 12} V${L.window.y + 18} ${Array.from({ length: 6 }, (_, k) => {
                const step = (L.window!.w + 24) / 6;
                const x2 = L.window!.x + L.window!.w + 12 - k * step;
                return `Q${x2 - step / 2} ${L.window!.y + 38} ${x2 - step} ${L.window!.y + 18}`;
              }).join(" ")} Z`}
              fill={ORANGE}
              stroke={RUST}
              strokeWidth="2"
            />
            <rect x={L.window.x - 14} y={L.window.y + L.window.h - 2} width={L.window.w + 28} height="12" rx="4" fill="url(#ks-wood)" />
            <Plant x={L.window.x + L.window.w - 30} y={L.window.y + L.window.h - 2} s={0.82} />
          </g>
        )}

        {/* Tafel: heute im Topf */}
        <g>
          <rect x={L.board.x} y={L.board.y} width={L.board.w} height={L.board.h} rx="8" fill="#3A2A22" stroke={WOOD} strokeWidth="8" />
          <text x={L.board.x + 18} y={L.board.y + (L.board.big ? 30 : 26)} fill={CREAM} opacity="0.7" style={{ fontSize: L.board.big ? 11 : 15, fontWeight: 700, letterSpacing: "0.18em" }}>
            {t("HEUTE IM TOPF", "TODAY IN THE POT")}
          </text>
          <text x={L.board.x + 18} y={L.board.y + (L.board.big ? 64 : 56)} fill={CREAM} className="font-serif" lang={dish.lang} style={{ fontSize: L.board.big ? 30 : 34, fontWeight: 700 }}>
            {dish.word}
          </text>
          <text x={L.board.x + 18} y={L.board.y + (L.board.big ? 84 : 77)} fill="#F9C89A" style={{ fontSize: L.board.big ? 12 : 15 }}>
            → {tt(PRODUCTS[dish.project.product])}
          </text>
          {L.board.big &&
            steps.map((st, k) => (
              <text key={k} x={L.board.x + 18} y={L.board.y + 106 + k * 14} fill={CREAM} opacity={st.done ? 0.95 : 0.55} style={{ fontSize: 11 }}>
                {st.done ? "✓" : "○"} {st.tech} · {tt(st.label)}
              </text>
            ))}
        </g>

        {/* Hängelampe */}
        {L.lamp && (
          <g>
            <polygon points={`${L.lamp.x - 18},68 ${L.lamp.x + 18},68 ${L.lamp.x + 150},${L.counter} ${L.lamp.x - 150},${L.counter}`} fill="#FFE9C7" opacity="0.2" />
            <path d={`M${L.lamp.x} 0V40`} stroke={INK} strokeWidth="2.5" />
            <path d={`M${L.lamp.x - 30} 66 L${L.lamp.x - 14} 38 H${L.lamp.x + 14} L${L.lamp.x + 30} 66 Z`} fill={INK} />
            <ellipse cx={L.lamp.x} cy="67" rx="16" ry="5" fill="#FFE9C7" />
          </g>
        )}

        {/* Chilis zum Trocknen, Wandbord mit Tassen und Gewürzen */}
        {!L.narrow && (
          <g>
            <ChiliString x={480} y={18} n={6} />
            <rect x="36" y="338" width="170" height="8" rx="3" fill="url(#ks-wood)" />
            <path d="M56 346l8 12h3l-5 -12zM186 346l-8 12h-3l5 -12z" fill={RUST} opacity="0.7" />
            <Plant x={70} y={338} s={0.58} />
            <g stroke={INK} strokeOpacity="0.5" strokeWidth="1.4">
              <rect x="108" y="312" width="22" height="26" rx="3" fill="#FFF1DE" />
              <rect x="108" y="312" width="22" height="7" rx="2" fill={RUST} />
              <rect x="136" y="318" width="22" height="20" rx="3" fill="#F9C89A" />
              <rect x="136" y="318" width="22" height="6" rx="2" fill={RUST} />
              <rect x="164" y="314" width="22" height="24" rx="3" fill="#FFF1DE" />
              <rect x="164" y="314" width="22" height="7" rx="2" fill={ORANGE} />
            </g>
            <HangingMug x={92} y={346} color="#FFFDF8" />
            <HangingMug x={132} y={346} color={ORANGE} />
            <HangingMug x={172} y={346} color="#FFF1DE" />
          </g>
        )}

        {/* Wandbord mit Kochbüchern und Pflanze (schmal) */}
        {L.narrow && (
          <g>
            <rect x="24" y="688" width="272" height="9" rx="3" fill="url(#ks-wood)" />
            <path d="M50 697l9 13h3l-6 -13zM270 697l-9 13h-3l6 -13z" fill={RUST} opacity="0.7" />
            <BookStack x={92} y={688} s={0.86} mug={false} />
            <Plant x={236} y={688} s={0.92} />
          </g>
        )}

        {/* Hakenleiste mit Kochlöffel, Schneebesen, Kelle, Pfannenwender */}
        {L.rail && (
          <g>
            <rect x={L.rail.x0} y={L.rail.y - 4} width={L.rail.x1 - L.rail.x0} height="8" rx="4" fill={INK} opacity="0.8" />
            {[0, 1, 2, 3].map((k) => {
              const x = L.rail!.x0 + 30 + k * ((L.rail!.x1 - L.rail!.x0 - 60) / 3);
              const y = L.rail!.y + 2;
              const shapes = [
                <g key="l">
                  <path d={`M${x} ${y}V${y + 62}`} stroke={RUST} strokeWidth="5" strokeLinecap="round" />
                  <ellipse cx={x} cy={y + 76} rx="13" ry="16" fill={WOOD} stroke={RUST} strokeWidth="2" />
                </g>,
                <g key="w" fill="none" stroke={INK} strokeOpacity="0.75" strokeWidth="2.2">
                  <path d={`M${x} ${y}V${y + 40}`} strokeWidth="5" strokeLinecap="round" stroke={INK} />
                  <path d={`M${x} ${y + 40}c-14 8-16 40 0 52c16-12 14-44 0-52z`} />
                  <path d={`M${x} ${y + 40}c-5 10-6 38 0 52c6-14 5-42 0-52z`} />
                </g>,
                <g key="k">
                  <path d={`M${x} ${y}V${y + 56}`} stroke={INK} strokeOpacity="0.8" strokeWidth="5" strokeLinecap="round" />
                  <path d={`M${x - 14} ${y + 58} a14 12 0 0 0 28 0z`} fill="#D9C2AE" stroke={INK} strokeOpacity="0.8" strokeWidth="2" />
                </g>,
                <g key="s">
                  <path d={`M${x} ${y}V${y + 52}`} stroke={RUST} strokeWidth="5" strokeLinecap="round" />
                  <rect x={x - 11} y={y + 52} width="22" height="30" rx="5" fill={WOOD} stroke={RUST} strokeWidth="2" />
                </g>,
              ];
              return (
                <g key={k} className="ks-swing" style={{ animationDelay: `${k * 0.6}s` }}>
                  <circle cx={x} cy={y} r="3" fill={INK} />
                  {shapes[k]}
                </g>
              );
            })}
          </g>
        )}

        {/* Regal mit den Zutaten-Gläsern */}
        {L.shelves.y.map((y) => (
          <g key={y}>
            <rect x={L.shelves.x0 + 4} y={y + 10} width={L.shelves.x1 - L.shelves.x0 - 8} height="7" fill={INK} opacity="0.1" filter="url(#ks-blur)" />
            <rect x={L.shelves.x0} y={y} width={L.shelves.x1 - L.shelves.x0} height="10" rx="3" fill="url(#ks-wood)" />
            <path d={`M${L.shelves.x0 + 18} ${y + 10}l10 16h4l-6-16zM${L.shelves.x1 - 18} ${y + 10}l-10 16h-4l6-16z`} fill={RUST} opacity="0.7" />
          </g>
        ))}
        {Array.from({ length: placeholders }, (_, k) => {
          const p = jarPos(k);
          return (
            <g key={`ph${k}`} opacity="0.45">
              <rect x={p.x - L.jar.w / 2} y={p.y - L.jar.h} width={L.jar.w} height={L.jar.h} rx="9" fill="none" stroke={RUST} strokeWidth="2" strokeDasharray="4 4" />
              <text x={p.x} y={p.y - L.jar.h / 2 + 6} textAnchor="middle" fill={RUST} style={{ fontSize: L.jar.font + 4, fontWeight: 700 }}>
                ?
              </text>
            </g>
          );
        })}

        {/* Was gerade benutzt wird, fliegt in den Topf */}
        {shown.map((jar, i) => {
          if (!jar.active) return null;
          const p = jarPos(i);
          const from = { x: p.x, y: p.y - L.jar.h - 4 };
          const to = { x: pot.x + ((i % 5) - 2) * 14, y: pot.y + 4 };
          const d = `M${from.x} ${from.y} Q${(from.x + to.x) / 2} ${Math.min(from.y, to.y) - (L.narrow ? 70 : 90)} ${to.x} ${to.y}`;
          return (
            <g key={`fly-${jar.label}`}>
              <path d={d} fill="none" stroke={ORANGE} strokeOpacity="0.35" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
              {[0, 1].map((k) => (
                <circle key={k} r={L.narrow ? 5 : 4} fill="#FFFFFF" stroke={ORANGE} strokeWidth="1.5" className="ks-dot">
                  <animateMotion dur="2.4s" begin={`${k * 1.2 + (i % 4) * 0.3}s`} repeatCount="indefinite" path={d} />
                </circle>
              ))}
            </g>
          );
        })}

        {shown.map((jar, i) => {
          const p = jarPos(i);
          const { w, h } = L.jar;
          const fill = jar.pruned ? 0 : jar.project ? 0.86 : jar.used ? 0.6 : 0.24;
          const on = focus === jar.label;
          const lines = wrapJar(jar.label);
          const longest = Math.max(...lines.map((x) => x.length));
          // So groß wie möglich, ohne in das Nachbarglas zu laufen (auch bei „tribunales independientes“)
          const font = Math.max(L.narrow ? 13 : 8.5, Math.min(L.jar.font, (L.shelves.gap - 8) / (0.6 * longest)));
          const lx = p.x;
          return (
            <g
              key={jar.label}
              role="button"
              tabIndex={0}
              aria-label={jar.label}
              className="ks-jar"
              style={{ cursor: "pointer", outline: "none" }}
              opacity={jar.pruned ? 0.45 : 1}
              onMouseEnter={() => onFocus(jar.label)}
              onMouseLeave={() => onFocus(null)}
              onFocus={() => onFocus(jar.label)}
              onClick={() => onFocus(jar.label)}
              onKeyDown={(e: KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onFocus(jar.label);
                }
              }}
            >
              <title>{jar.label}</title>
              <g className="ks-pop">
                {(jar.active || on) && <ellipse cx={p.x} cy={p.y - h / 2} rx={w * 0.85} ry={h * 0.7} fill={ORANGE} className="ks-glow" />}
                <ellipse cx={p.x} cy={p.y} rx={w * 0.48} ry="3" fill={INK} opacity="0.14" />
                <rect x={p.x - w * 0.36} y={p.y - h - 8} width={w * 0.72} height="10" rx="3" fill={jar.project ? ORANGE : RUST} />
                <rect
                  x={p.x - w / 2}
                  y={p.y - h}
                  width={w}
                  height={h}
                  rx="9"
                  fill="#FFFDF8"
                  fillOpacity="0.85"
                  stroke={on ? ORANGE : INK}
                  strokeOpacity={on ? 1 : 0.5}
                  strokeWidth={on ? 3 : 2}
                  strokeDasharray={jar.pruned ? "4 4" : undefined}
                  className="ks-glass"
                />
                {fill > 0 && (
                  <rect x={p.x - w / 2 + 3} y={p.y - 3 - (h - 6) * fill} width={w - 6} height={(h - 6) * fill} rx="6" fill={jar.used || jar.project ? ORANGE : "#F9C89A"} fillOpacity={jar.project ? 0.95 : 0.75} style={{ transition: "y 600ms ease, height 600ms ease" }} />
                )}
                <rect x={p.x - w / 2 + 6} y={p.y - h + 8} width="5" height={h * 0.45} rx="2.5" fill="#FFFFFF" opacity="0.7" />
              </g>
              <text x={lx} y={p.y + (L.narrow ? 31 : 24)} textAnchor="middle" lang={dish.lang} fill={jar.pruned ? RUST : INK} style={{ fontSize: font, fontWeight: jar.used || jar.project ? 700 : 600 }}>
                {lines.map((line, k) => (
                  <tspan key={k} x={lx} dy={k === 0 ? 0 : font * 1.08}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}

        {/* Theke */}
        <rect y={L.counter} width={L.w} height="16" fill="url(#ks-wood)" />
        <rect y={L.counter} width={L.w} height="2" fill="#E8A36A" opacity="0.8" />
        <path d={`M0 ${L.counter + 6}C${L.w * 0.2} ${L.counter + 4} ${L.w * 0.35} ${L.counter + 9} ${L.w * 0.55} ${L.counter + 6}S${L.w * 0.85} ${L.counter + 8} ${L.w} ${L.counter + 5}M0 ${L.counter + 11}C${L.w * 0.25} ${L.counter + 13} ${L.w * 0.45} ${L.counter + 9} ${L.w * 0.7} ${L.counter + 12}S${L.w * 0.9} ${L.counter + 10} ${L.w} ${L.counter + 12}`} fill="none" stroke={RUST} strokeOpacity="0.28" strokeWidth="1" />
        <rect y={L.counter + 16} width={L.w} height={L.h - L.counter - 16} fill="url(#ks-cab)" />
        <rect y={L.counter + 16} width={L.w} height="5" fill={INK} opacity="0.1" />
        {Array.from({ length: Math.ceil(L.w / 200) }, (_, k) => (
          <g key={k}>
            <rect x={k * 200 + 8} y={L.counter + 23} width="184" height={L.h - L.counter - 29} rx="5" fill="#F8DEC0" fillOpacity="0.55" stroke={RUST} strokeOpacity="0.22" strokeWidth="1.5" />
            <path d={`M${k * 200 + 86} ${L.counter + (L.narrow ? 28 : 33)}h28v2a14 7 0 0 1-28 0z`} fill="#B5652F" stroke={RUST} strokeOpacity="0.6" strokeWidth="1" />
          </g>
        ))}

        {/* Warmer Schatten unter dem Topf */}
        <ellipse cx={pot.x} cy={L.counter + 2} rx={(potR - potL) * 0.56} ry={L.narrow ? 7 : 8} fill={INK} opacity="0.2" filter="url(#ks-blur)" />

        {/* Steinguttopf mit Holzlöffeln und ein Stapel Kochbücher (breit) */}
        {!L.narrow && (
          <g>
            <g stroke={RUST} strokeWidth="4" strokeLinecap="round">
              <path d={`M46 ${L.counter - 26}L36 ${L.counter - 60}`} />
              <path d={`M56 ${L.counter - 26}L60 ${L.counter - 64}`} />
            </g>
            <ellipse cx="35" cy={L.counter - 63} rx="6" ry="8" fill="#C9773F" stroke={RUST} strokeWidth="1.5" />
            <ellipse cx="61" cy={L.counter - 67} rx="5.5" ry="7.5" fill="#C9773F" stroke={RUST} strokeWidth="1.5" />
            <path d={`M30 ${L.counter - 34}h42l-3 34h-36z`} fill="#FFF1DE" stroke={INK} strokeOpacity="0.55" strokeWidth="1.6" />
            <path d={`M31 ${L.counter - 22}h40`} stroke={ORANGE} strokeWidth="3.5" />
            <BookStack x={880} y={L.counter} s={0.86} />
          </g>
        )}

        {/* Schneidebrett mit Messer (breit) */}
        {!L.narrow && (
          <g>
            <rect x="96" y={L.counter - 12} width="170" height="14" rx="7" fill="#D9A06B" stroke={RUST} strokeWidth="2" />
            <path d={`M130 ${L.counter - 14} l70 -4 q8 0 8 4 z`} fill="#F3E6D8" stroke={INK} strokeOpacity="0.7" strokeWidth="1.5" />
            <rect x="208" y={L.counter - 18} width="34" height="7" rx="3.5" fill={INK} />
            {[0, 1, 2, 3].map((k) => (
              <circle key={k} cx={150 + k * 22} cy={L.counter - 16 + (k % 2) * 2} r="4" fill={k % 2 ? "#F9C89A" : ORANGE} />
            ))}
          </g>
        )}

        {/* Teller an der Theke: erst beim Servieren mit Produkt */}
        <g>
          <ellipse cx={L.plate.x + 2} cy={L.counter + 5} rx={L.narrow ? 82 : 74} ry={L.narrow ? 11 : 9} fill={INK} opacity="0.16" filter="url(#ks-blur)" />
          <ellipse cx={L.plate.x} cy={L.counter + 1} rx={L.narrow ? 80 : 72} ry={L.narrow ? 13 : 11} fill={CREAM} stroke={INK} strokeOpacity="0.5" strokeWidth="2" />
          {served ? (
            <g className="ks-pop">
              <ellipse cx={L.plate.x} cy={L.counter - 40} rx="70" ry="50" fill={ORANGE} opacity="0.18" className="ks-glow" />
              <g transform={`rotate(-6 ${L.plate.x} ${L.counter - 40})`}>
                <rect x={L.plate.x - 34} y={L.counter - 86} width="68" height="84" rx="6" fill="#FFFDF8" stroke={INK} strokeOpacity="0.6" strokeWidth="2" />
                {(dish.project.product === "post" || dish.project.product === "speech") && <rect x={L.plate.x - 34} y={L.counter - 86} width="68" height="18" rx="6" fill={ORANGE} />}
                {dish.project.product === "diary" && <rect x={L.plate.x - 34} y={L.counter - 86} width="8" height="84" fill={RUST} />}
                {[0, 1, 2, 3].map((k) => (
                  <path key={k} d={`M${L.plate.x - 22} ${L.counter - 56 + k * 12}H${L.plate.x + (k === 3 ? 4 : 22)}`} stroke={INK} strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
                ))}
              </g>
            </g>
          ) : (
            <g>
              <path d={`M${L.plate.x - 58} ${L.counter - 2} a58 50 0 0 1 116 0z`} fill="#EFE0CC" stroke={INK} strokeOpacity="0.45" strokeWidth="2" />
              <path d={`M${L.plate.x - 36} ${L.counter - 26} a40 34 0 0 1 22 -18`} fill="none" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="5" strokeLinecap="round" />
              <circle cx={L.plate.x} cy={L.counter - 56} r="7" fill={RUST} />
            </g>
          )}
        </g>

        {/* Dampf aus dem Topf */}
        {heat > 0.1 &&
          [potL + 12, potR - 12].map((x, k) => (
            <path
              key={k}
              d={`M${x} ${pot.y - 4} c-10 -14 10 -24 0 -38 c-10 -14 10 -24 0 -38`}
              fill="none"
              stroke="#C9A27A"
              strokeWidth="6"
              strokeLinecap="round"
              filter="url(#ks-blur)"
              className="ks-steam"
              style={{ "--o": (0.25 + 0.5 * heat).toFixed(2), animationDelay: `${k * 1.3}s` } as CSSProperties}
            />
          ))}

        {/* Lenguini, Koch und Meister der Sprachen */}
        <image href="/neurolini/chef.png" x={L.img.x} y={L.img.y} width={L.img.w} height={imgH} className="ks-bob" preserveAspectRatio="xMidYMid meet" />

        {/* Warmes Abdunkeln zu den Ecken */}
        <rect width={L.w} height={L.h} fill="url(#ks-corners)" pointerEvents="none" />

        {/* Sprechblase */}
        <path d={tail} fill={CREAM} stroke={INK} strokeOpacity="0.55" strokeWidth="2" strokeLinejoin="round" />
        <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="22" fill={CREAM} stroke={INK} strokeOpacity="0.55" strokeWidth="2" />
        <path d={`M${b.x + b.w - 1} ${b.y + b.h * 0.36} V${b.y + b.h * 0.7}`} stroke={CREAM} strokeWidth="4" />
      </svg>

      {/* Text der Sprechblase als HTML, damit er sauber umbricht */}
      <div
        className="pointer-events-none absolute flex items-center"
        style={{ left: pct(b.x + 14, L.w), top: pct(b.y + 6, L.h), width: pct(b.w - 28, L.w), height: pct(b.h - 12, L.h) }}
        aria-live="polite"
      >
        <p key={speech} lang={dish.lang} className={`ks-say line-clamp-3 font-serif leading-snug text-[#1C120C] ${L.narrow ? "text-[0.72rem]" : "text-[0.95rem]"}`}>
          {speech}
        </p>
      </div>
    </div>
  );
}
