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
  bubble: { x: 296, y: 198, w: 282, h: 86 },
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
  jar: { w: 60, h: 62, font: 20 },
  bubble: { x: 20, y: 496, w: 368, h: 104 },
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
  const tail = `M${b.x + b.w - 34} ${b.y + b.h - 2} L${mouth.x - 10} ${mouth.y + 2} L${b.x + b.w - 8} ${b.y + b.h - 26} Z`;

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
          <pattern id="ks-tiles" width="34" height="34" patternUnits="userSpaceOnUse">
            <rect width="34" height="34" fill="#FDEBD6" />
            <path d="M0 0.5H34M0.5 0V34" stroke={RUST} strokeOpacity="0.14" strokeWidth="1" />
          </pattern>
          <linearGradient id="ks-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#C9773F" />
            <stop offset="1" stopColor={RUST} />
          </linearGradient>
        </defs>

        {/* Wand, Fliesenspiegel, Lichtstimmung */}
        <rect width={L.w} height={L.h} fill="url(#ks-wall)" />
        <rect y={L.counter - (L.narrow ? 120 : 132)} width={L.w} height={L.narrow ? 120 : 132} fill="url(#ks-tiles)" />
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
            <circle cx={L.window.x + L.window.w * 0.66} cy={L.window.y + L.window.h * 0.36} r="22" fill="#FFF8EE" opacity="0.9" />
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
          </g>
        )}

        {/* Tafel: heute im Topf */}
        <g>
          <rect x={L.board.x} y={L.board.y} width={L.board.w} height={L.board.h} rx="8" fill="#3A2A22" stroke={WOOD} strokeWidth="8" />
          <text x={L.board.x + 18} y={L.board.y + (L.board.big ? 30 : 26)} fill={CREAM} opacity="0.7" style={{ fontSize: L.board.big ? 11 : 15, fontWeight: 700, letterSpacing: "0.18em" }}>
            {t("HEUTE IM TOPF", "TODAY IN THE POT")}
          </text>
          <text x={L.board.x + 18} y={L.board.y + (L.board.big ? 64 : 64)} fill={CREAM} className="font-serif" lang={dish.lang} style={{ fontSize: L.board.big ? 30 : 34, fontWeight: 700 }}>
            {dish.word}
          </text>
          <text x={L.board.x + 18} y={L.board.y + (L.board.big ? 84 : 78)} fill="#F9C89A" style={{ fontSize: L.board.big ? 12 : 15 }}>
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
            <path d={`M${L.lamp.x} 0V40`} stroke={INK} strokeWidth="2.5" />
            <path d={`M${L.lamp.x - 30} 66 L${L.lamp.x - 14} 38 H${L.lamp.x + 14} L${L.lamp.x + 30} 66 Z`} fill={INK} />
            <ellipse cx={L.lamp.x} cy="67" rx="16" ry="5" fill="#FFE9C7" />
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
              <text x={lx} y={p.y + (L.narrow ? 34 : 24)} textAnchor="middle" lang={dish.lang} fill={jar.pruned ? RUST : INK} style={{ fontSize: font, fontWeight: jar.used || jar.project ? 700 : 600 }}>
                {lines.map((line, k) => (
                  <tspan key={k} x={lx} dy={k === 0 ? 0 : font * 1.15}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}

        {/* Theke */}
        <rect y={L.counter} width={L.w} height="16" fill="url(#ks-wood)" />
        <rect y={L.counter + 16} width={L.w} height={L.h - L.counter - 16} fill="#F4D1AB" />
        {Array.from({ length: Math.ceil(L.w / 200) }, (_, k) => (
          <g key={k}>
            <path d={`M${k * 200 + 200} ${L.counter + 16}V${L.h}`} stroke={RUST} strokeOpacity="0.2" strokeWidth="2" />
            <rect x={k * 200 + 88} y={L.counter + 30} width="24" height="6" rx="3" fill={RUST} opacity="0.45" />
          </g>
        ))}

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
          <ellipse cx={L.plate.x} cy={L.counter + 1} rx={L.narrow ? 80 : 72} ry={L.narrow ? 13 : 11} fill={CREAM} stroke={INK} strokeOpacity="0.5" strokeWidth="2" />
          {served ? (
            <g className="ks-pop">
              <ellipse cx={L.plate.x} cy={L.counter - 40} rx="70" ry="50" fill={ORANGE} opacity="0.18" className="ks-glow" />
              <g transform={`rotate(-6 ${L.plate.x} ${L.counter - 40})`}>
                <rect x={L.plate.x - 34} y={L.counter - 86} width="68" height="84" rx="6" fill="#FFFDF8" stroke={INK} strokeOpacity="0.6" strokeWidth="2" />
                {dish.project.product === "recipe" && <rect x={L.plate.x - 34} y={L.counter - 86} width="68" height="18" rx="6" fill={ORANGE} />}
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
              stroke={RUST}
              strokeOpacity="0.5"
              strokeWidth="3"
              strokeLinecap="round"
              className="ks-steam"
              style={{ "--o": (0.25 + 0.5 * heat).toFixed(2), animationDelay: `${k * 1.3}s` } as CSSProperties}
            />
          ))}

        {/* Lenguini, Koch und Meister der Sprachen */}
        <image href="/neurolini/chef.png" x={L.img.x} y={L.img.y} width={L.img.w} height={imgH} className="ks-bob" preserveAspectRatio="xMidYMid meet" />

        {/* Sprechblase */}
        <path d={tail} fill={CREAM} stroke={INK} strokeOpacity="0.55" strokeWidth="2" strokeLinejoin="round" />
        <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="22" fill={CREAM} stroke={INK} strokeOpacity="0.55" strokeWidth="2" />
        <path d={`M${b.x + b.w - 33} ${b.y + b.h - 1.5} L${b.x + b.w - 9} ${b.y + b.h - 24}`} stroke={CREAM} strokeWidth="5" />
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
