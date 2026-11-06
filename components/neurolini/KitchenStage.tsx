"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { GUEST_IDS, type Guest, type Text } from "@/lib/neurolini/kitchen";
import { PRODUCTS, type Dish } from "@/lib/neurolini/dishes";
import { VOICE, type Lang } from "@/lib/neurolini/lang";
import { reducedMotionNow } from "@/lib/motion";
import { useT } from "@/lib/i18n";
import { TigerGuest, type GuestMood } from "./TigerGuest";

/*
 * Lenguinis Küche – ein Ort, an dem etwas los ist. Lenguini rührt, blinzelt und nickt, wenn er
 * spricht (das Maskottchen liegt dafür in Ebenen vor: Körper, Arm, Kopf, Gedankenblase). Im Topf
 * blubbert es, darunter brennt das Feuer – beides wird stärker, je weiter das Gericht ist. Jede
 * Zutat steht als Glas im Regal; kommt sie im Text vor, fliegt das Wort in den Topf und es spritzt.
 *
 * An der Theke sitzen die drei Gäste, für die erklärt wird. Sie hören zu, fragen nach und freuen
 * sich, wenn sie es verstanden haben. Beim Servieren hebt sich die Glocke vom Teller. Draußen
 * ziehen Wolken, auf dem Fensterbrett sitzt die Katze.
 *
 * Tigerfarben (Creme, Orange, Tintenbraun), zwei Aufteilungen: breit und schmal. Bei reduzierter
 * Bewegung steht alles still und zeigt nur den Zustand.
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
  plate: { x: number; y: number; s: number };
  guests: { x: number; r: number }[];
  guestFont: number;
  clock: { x: number; y: number; r: number } | null;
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
  bubble: { x: 232, y: 198, w: 276, h: 88 },
  plate: { x: 1015, y: 432, s: 1 },
  guests: [
    { x: 58, r: 31 },
    { x: 142, r: 35 },
    { x: 232, r: 36 },
  ],
  guestFont: 12,
  clock: { x: 548, y: 46, r: 26 },
  window: { x: 40, y: 58, w: 160, h: 186 },
  board: { x: 232, y: 30, w: 222, h: 156, big: true },
  rail: { x0: 276, x1: 470, y: 306 },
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
  plate: { x: 150, y: 664, s: 0.72 },
  guests: [
    { x: 50, r: 33 },
    { x: 140, r: 38 },
    { x: 240, r: 40 },
  ],
  guestFont: 17,
  clock: null,
  window: null,
  board: { x: 20, y: 394, w: 262, h: 90, big: false },
  rail: null,
  lamp: null,
  narrow: true,
};

/** Maße des Maskottchens (Ebenen public/neurolini/chef-*.png, alle gleich groß) und markante Punkte darin. */
const CHEF = { w: 329, h: 395, mouth: { x: 128, y: 168 }, pot: { x: 125, y: 285 }, potL: 22, potR: 236, stew: { rx: 80, ry: 12 }, shoulder: { x: 58, y: 228 }, neck: { x: 112, y: 188 }, base: 388 };

/** Wo die Sprachen in Lenguinis Gedankenblase liegen (Bildkoordinaten). */
const THOUGHT_FLAG: Record<Lang, { x: number; y: number; r: number }> = {
  en: { x: 270, y: 58, r: 28 },
  fr: { x: 219, y: 112, r: 28 },
  es: { x: 276, y: 113, r: 28 },
};

/** Ein Wort fliegt vom Glas in den Topf und es spritzt. Läuft genau einmal, sobald das Wort im Text auftaucht. */
function WordFlight({ label, lang, from, to, delay, font }: { label: string; lang: string; from: { x: number; y: number }; to: { x: number; y: number }; delay: number; font: number }) {
  const w = label.length * font * 0.56 + font * 1.1;
  const h = font * 1.7;
  // Bogen nach oben, aber nie aus dem Bild
  const up = Math.max(Math.min(from.y, to.y) - from.y - 46, h - from.y + 4);
  const dy = to.y - from.y;
  const d = `${delay}s`;
  return (
    <g className="ks-dot" aria-hidden="true" pointerEvents="none">
      <g style={{ transform: `translate(${from.x}px, ${from.y}px)` }}>
        <g className="ks-fx" style={{ "--dx": `${to.x - from.x}px`, animationDelay: d } as CSSProperties}>
          <g className="ks-fy" style={{ "--up": `${up}px`, "--dy": `${dy}px`, animationDelay: d } as CSSProperties}>
            <g className="ks-fz" style={{ animationDelay: d }}>
              <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill="#FFFDF8" stroke={ORANGE} strokeWidth={1.6} />
              <text textAnchor="middle" y={font * 0.35} lang={lang} fill={INK} style={{ fontSize: font, fontWeight: 700 }}>
                {label}
              </text>
            </g>
          </g>
        </g>
      </g>
      <g style={{ transform: `translate(${to.x}px, ${to.y}px)` }}>
        <ellipse rx={font * 2} ry={font * 0.7} fill="none" stroke="#FFFDF8" strokeWidth={2.2} className="ks-splash" style={{ animationDelay: `${delay + 1.2}s` }} />
        {[-1, -0.35, 0.35, 1].map((k) => (
          <circle key={k} r={font * 0.2} fill={k % 1 === 0 ? ORANGE : "#F9C89A"} className="ks-drop" style={{ "--x": `${k * font * 2.4}px`, "--y": `${-font * (2.6 - Math.abs(k))}px`, animationDelay: `${delay + 1.2}s` } as CSSProperties} />
        ))}
      </g>
    </g>
  );
}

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
  guests,
  pulse = 0,
  focus,
  onFocus,
}: {
  dish: Dish;
  jars: Jar[];
  speech: string;
  steps: { label: Text; tech: string; done: boolean }[];
  heat: number;
  served: boolean;
  /** Wie die drei Gäste gerade drauf sind. */
  guests: Record<Guest, GuestMood>;
  /** Wächst beim Tippen: Bei jeder Änderung zieht der Eintopf einen Ring. */
  pulse?: number;
  focus: string | null;
  onFocus: (label: string | null) => void;
}) {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  const ref = useRef<HTMLDivElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const mouthRef = useRef<SVGGElement>(null);
  const rippleRef = useRef<SVGEllipseElement>(null);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 640));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Spricht Lenguini etwas Neues, nickt er und bewegt den Mund
  useEffect(() => {
    if (reducedMotionNow()) return;
    headRef.current?.animate?.([{ transform: "rotate(0deg)" }, { transform: "rotate(-3deg)" }, { transform: "rotate(1.6deg)" }, { transform: "rotate(-2deg)" }, { transform: "rotate(0.8deg)" }, { transform: "rotate(0deg)" }], { duration: 1300, easing: "ease-in-out" });
    mouthRef.current?.animate?.(
      Array.from({ length: 13 }, (_, k) => ({ opacity: k % 2 ? 1 : 0 })),
      { duration: 1500, easing: "steps(1)" },
    );
  }, [speech]);

  // Beim Tippen zieht der Eintopf Ringe
  useEffect(() => {
    if (!pulse || reducedMotionNow()) return;
    rippleRef.current?.animate?.(
      [
        { transform: "scale(0.25)", opacity: 0.9 },
        { transform: "scale(1)", opacity: 0 },
      ],
      { duration: 620, easing: "ease-out" },
    );
  }, [pulse]);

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

  const chefX = (x: number) => L.img.x + x * s;
  const chefY = (y: number) => L.img.y + y * s;
  const stewRX = CHEF.stew.rx * s;
  const stewRY = CHEF.stew.ry * s;
  const stirMs = heat > 0.7 ? 2.3 : heat > 0.3 ? 3 : 3.8;
  const flames = heat > 0.02 ? 5 : 0;
  const bubbles = Math.round(2 + heat * 7);
  const voice = VOICE[dish.lang];
  const flag = THOUGHT_FLAG[dish.lang];

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const b = L.bubble;
  const tail = `M${b.x + b.w - 2} ${b.y + b.h * 0.34} L${b.x + b.w + (L.narrow ? 26 : 30)} ${mouth.y + (L.narrow ? 4 : 6)} L${b.x + b.w - 2} ${b.y + b.h * 0.72} Z`;

  return (
    <div ref={ref} className="relative w-full select-none overflow-hidden rounded-[1.5rem] border border-[#8F3A1F]/12 shadow-[0_18px_44px_rgba(80,45,24,0.1)]">
      <style>{`
        .ks-swing { transform-box: fill-box; transform-origin: 50% 0; animation: ksSwing 4.5s ease-in-out infinite; }
        @keyframes ksSwing { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
        .ks-steam { transform-box: fill-box; animation: ksSteam 3.4s ease-in-out infinite; }
        @keyframes ksSteam { 0% { transform: translateY(8px) scaleX(0.9); opacity: 0; } 35% { opacity: var(--o, .5); } 100% { transform: translateY(-26px) scaleX(1.25); opacity: 0; } }
        .ks-pop { transform-box: fill-box; transform-origin: 50% 100%; animation: ksPop .55s cubic-bezier(.3,1.6,.5,1); }
        @keyframes ksPop { from { transform: scale(0.2) translateY(-30px); opacity: 0; } }
        .ks-glow { transform-box: fill-box; transform-origin: center; animation: ksGlow 2.2s ease-in-out infinite; }
        @keyframes ksGlow { 0%,100% { opacity: .25; } 50% { opacity: .6; } }
        .ks-say { animation: ksSay .45s ease; }
        @keyframes ksSay { from { opacity: 0; transform: translateY(4px); } }
        .ks-jiggle { transform-box: fill-box; transform-origin: 50% 100%; animation: ksJiggle .7s ease-in-out; }
        @keyframes ksJiggle { 0%,100% { transform: rotate(0); } 20% { transform: rotate(-7deg) translateY(-3px); } 45% { transform: rotate(6deg); } 70% { transform: rotate(-3deg); } }

        /* Lenguini */
        .ks-stir { transform-box: view-box; animation: ksStir var(--stir, 3s) ease-in-out infinite; }
        @keyframes ksStir { 0%,100% { transform: rotate(-5deg) translateX(-2.5px); } 50% { transform: rotate(5deg) translateX(2.5px); } }
        .ks-head { transform-box: view-box; animation: ksHead 5.4s ease-in-out infinite; }
        @keyframes ksHead { 0%,100% { transform: rotate(-1.4deg); } 50% { transform: rotate(1.6deg); } }
        .ks-nod { transform-box: view-box; }
        .ks-lid { animation: ksBlink 5.2s linear infinite; opacity: 0; }
        @keyframes ksBlink { 0%,93.5%,97%,100% { opacity: 0; } 94%,96.5% { opacity: 1; } }
        .ks-float { animation: ksFloat 4.6s ease-in-out infinite; }
        @keyframes ksFloat { 0%,100% { transform: translateY(2.5px); } 50% { transform: translateY(-3px); } }
        .ks-flagring { transform-box: fill-box; transform-origin: center; animation: ksFlag 2.4s ease-in-out infinite; }
        @keyframes ksFlag { 0%,100% { transform: scale(1); opacity: .55; } 50% { transform: scale(1.08); opacity: 1; } }

        /* Topf und Feuer */
        .ks-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: ksFlame .62s ease-in-out infinite alternate; }
        @keyframes ksFlame { from { transform: scale(1, 0.82) skewX(-3deg); } to { transform: scale(0.9, 1.14) skewX(4deg); } }
        .ks-bubble { transform-box: fill-box; transform-origin: center; animation: ksBubble 1.9s ease-in infinite; }
        @keyframes ksBubble { 0% { transform: translateY(2px) scale(0.2); opacity: 0; } 25% { opacity: .95; } 80% { transform: translateY(-3px) scale(1); opacity: .95; } 92% { transform: translateY(-4px) scale(1.35); opacity: .4; } 100% { transform: translateY(-4px) scale(1.5); opacity: 0; } }
        .ks-ripple { transform-box: fill-box; transform-origin: center; opacity: 0; }

        /* Fliegende Wörter */
        .ks-fx { animation: ksFx 1.3s linear both; }
        @keyframes ksFx { from { transform: translateX(0); } to { transform: translateX(var(--dx)); } }
        .ks-fy { animation: ksFy 1.3s both; }
        @keyframes ksFy { 0% { transform: translateY(0); animation-timing-function: cubic-bezier(.2,.7,.4,1); } 42% { transform: translateY(var(--up)); animation-timing-function: cubic-bezier(.6,0,.9,.5); } 100% { transform: translateY(var(--dy)); } }
        .ks-fz { transform-box: fill-box; transform-origin: center; animation: ksFz 1.3s both; }
        @keyframes ksFz { 0% { opacity: 0; transform: scale(.5); } 10% { opacity: 1; transform: scale(1); } 86% { opacity: 1; transform: scale(.85); } 100% { opacity: 0; transform: scale(.35); } }
        .ks-splash { transform-box: fill-box; transform-origin: center; animation: ksSplash .6s ease-out both; }
        @keyframes ksSplash { 0% { transform: scale(.2); opacity: 0; } 8% { opacity: .95; } 100% { transform: scale(1.1); opacity: 0; } }
        .ks-drop { animation: ksDrop .6s ease-out both; }
        @keyframes ksDrop { 0% { transform: translate(0,0); opacity: 0; } 8% { opacity: 1; } 55% { transform: translate(calc(var(--x) * .7), var(--y)); opacity: 1; } 100% { transform: translate(var(--x), 2px); opacity: 0; } }

        /* Die Gäste */
        .ks-idle { transform-box: view-box; animation: ksIdle 4.4s ease-in-out infinite; }
        @keyframes ksIdle { 0%,100% { transform: rotate(-0.8deg); } 50% { transform: rotate(1deg); } }
        .ks-lean { transform-box: view-box; animation: ksLean .5s ease-out both, ksListen 2.2s .5s ease-in-out infinite; }
        @keyframes ksLean { from { transform: rotate(0); } to { transform: rotate(4deg); } }
        @keyframes ksListen { 0%,100% { transform: rotate(4deg); } 50% { transform: rotate(6.5deg); } }
        .ks-hop { transform-box: view-box; animation: ksHop .62s ease-out 3, ksIdle 4.4s 1.86s ease-in-out infinite; }
        @keyframes ksHop { 0%,100% { transform: translateY(0); } 42% { transform: translateY(-12px) rotate(-1.5deg); } }
        .ks-headtilt { transform-box: view-box; animation: ksTilt 6.2s ease-in-out infinite; }
        @keyframes ksTilt { 0%,100% { transform: rotate(-1.5deg); } 50% { transform: rotate(2deg); } }
        .ks-guesteye { transform-box: view-box; animation: ksEye 4.7s linear infinite; }
        @keyframes ksEye { 0%,94%,100% { transform: scaleY(1); } 96.5% { transform: scaleY(.08); } }
        .ks-ear { transform-box: view-box; animation: ksEar 1.6s ease-in-out infinite; }
        @keyframes ksEar { 0%,70%,100% { transform: rotate(0); } 80% { transform: rotate(12deg); } 90% { transform: rotate(-4deg); } }
        .ks-saypop { transform-box: fill-box; transform-origin: 50% 100%; animation: ksPop .4s cubic-bezier(.3,1.6,.5,1); }
        .ks-saygone { transform-box: fill-box; transform-origin: 50% 100%; animation: ksPop .4s cubic-bezier(.3,1.6,.5,1), ksGone .5s 2.8s ease forwards; }
        @keyframes ksGone { to { opacity: 0; } }
        .ks-heart { transform-box: fill-box; transform-origin: center; animation: ksHeart 1.7s ease-out 3 both; }
        @keyframes ksHeart { 0% { transform: translateY(0) scale(.4); opacity: 0; } 20% { opacity: 1; } 100% { transform: translateY(-34px) scale(1.15); opacity: 0; } }

        /* Was sonst so los ist */
        .ks-cloud { animation: ksCloud var(--t, 34s) linear infinite; }
        @keyframes ksCloud { from { transform: translateX(-90px); } to { transform: translateX(210px); } }
        .ks-bird { animation: ksBird 21s linear infinite; opacity: 0; }
        @keyframes ksBird { 0% { transform: translate(-30px, 26px); opacity: 0; } 4% { opacity: .8; } 30% { transform: translate(200px, 2px); opacity: .8; } 32%,100% { transform: translate(210px, 0); opacity: 0; } }
        .ks-tail { transform-box: view-box; animation: ksTail 3.2s ease-in-out infinite; }
        @keyframes ksTail { 0%,100% { transform: rotate(-14deg); } 50% { transform: rotate(16deg); } }
        .ks-lamp { transform-box: view-box; animation: ksLamp 6.4s ease-in-out infinite; }
        @keyframes ksLamp { 0%,100% { transform: rotate(-1.6deg); } 50% { transform: rotate(1.6deg); } }
        .ks-tick { transform-box: view-box; animation: ksTick 60s steps(60) infinite; }
        @keyframes ksTick { to { transform: rotate(360deg); } }
        .ks-leaf { transform-box: fill-box; transform-origin: 50% 100%; animation: ksLeaf 3.6s ease-in-out infinite; }
        @keyframes ksLeaf { 0%,100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }

        /* Servieren */
        .ks-lift { transform-box: fill-box; transform-origin: 50% 100%; animation: ksLift 1.25s .15s cubic-bezier(.3,.7,.3,1) both; }
        @keyframes ksLift { 0% { transform: none; opacity: 1; } 55% { transform: translateY(-56px) rotate(-8deg); opacity: 1; } 100% { transform: translateY(-96px) rotate(-14deg); opacity: 0; } }
        .ks-spark { transform-box: fill-box; transform-origin: center; animation: ksSpark 1.1s ease-out both; }
        @keyframes ksSpark { 0% { transform: translate(0,0) scale(.2) rotate(0); opacity: 0; } 25% { opacity: 1; } 100% { transform: translate(var(--x), var(--y)) scale(1) rotate(80deg); opacity: 0; } }

        [data-motion="reduce"] .ks-swing, [data-motion="reduce"] .ks-steam, [data-motion="reduce"] .ks-pop, [data-motion="reduce"] .ks-glow, [data-motion="reduce"] .ks-say, [data-motion="reduce"] .ks-jiggle,
        [data-motion="reduce"] .ks-stir, [data-motion="reduce"] .ks-head, [data-motion="reduce"] .ks-lid, [data-motion="reduce"] .ks-float, [data-motion="reduce"] .ks-flagring, [data-motion="reduce"] .ks-flame,
        [data-motion="reduce"] .ks-idle, [data-motion="reduce"] .ks-lean, [data-motion="reduce"] .ks-hop, [data-motion="reduce"] .ks-headtilt, [data-motion="reduce"] .ks-guesteye, [data-motion="reduce"] .ks-ear, [data-motion="reduce"] .ks-saypop,
        [data-motion="reduce"] .ks-cloud, [data-motion="reduce"] .ks-tail, [data-motion="reduce"] .ks-lamp, [data-motion="reduce"] .ks-tick, [data-motion="reduce"] .ks-leaf { animation: none; }
        [data-motion="reduce"] .ks-saygone { animation: none; opacity: 1; }
        [data-motion="reduce"] .ks-glow { opacity: .35; }
        [data-motion="reduce"] .ks-fx, [data-motion="reduce"] .ks-fy, [data-motion="reduce"] .ks-fz, [data-motion="reduce"] .ks-splash, [data-motion="reduce"] .ks-drop { animation: none; }
        [data-motion="reduce"] .ks-dot, [data-motion="reduce"] .ks-bubble, [data-motion="reduce"] .ks-bird, [data-motion="reduce"] .ks-heart, [data-motion="reduce"] .ks-spark, [data-motion="reduce"] .ks-lift { display: none; }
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
          <linearGradient id="ks-flame" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#D9541C" />
            <stop offset="0.55" stopColor={ORANGE} />
            <stop offset="1" stopColor="#F9C89A" />
          </linearGradient>
          {L.window && (
            <clipPath id="ks-glass">
              <rect x={L.window.x} y={L.window.y} width={L.window.w} height={L.window.h} rx="8" />
            </clipPath>
          )}
          <clipPath id="ks-stew">
            <ellipse cx={chefX(CHEF.pot.x)} cy={chefY(CHEF.pot.y)} rx={stewRX} ry={stewRY} />
          </clipPath>
          <filter id="ks-soft" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        </defs>

        {/* Wand, Fliesenspiegel, Lichtstimmung */}
        <rect width={L.w} height={L.h} fill="url(#ks-wall)" />
        <rect y={L.counter - (L.narrow ? 120 : 132)} width={L.w} height={L.narrow ? 120 : 132} fill="url(#ks-tiles)" />
        <ellipse cx={pot.x} cy={pot.y + 30} rx={(potR - potL) * 0.9} ry={100} fill="url(#ks-pot)" opacity={0.15 + 0.7 * heat} className="ks-glow" />

        {/* Fenster mit warmem Licht */}
        {L.window && (
          <g>
            <polygon
              points={`${L.window.x + 10},${L.window.y + L.window.h} ${L.window.x + L.window.w - 10},${L.window.y + L.window.h} ${L.window.x + L.window.w + 170},${L.counter} ${L.window.x + 40},${L.counter}`}
              fill="#FFF3E2"
              opacity="0.55"
            />
            <rect x={L.window.x} y={L.window.y} width={L.window.w} height={L.window.h} rx="10" fill="url(#ks-pane)" />
            <g clipPath="url(#ks-glass)">
              <circle cx={L.window.x + L.window.w * 0.66} cy={L.window.y + L.window.h * 0.36} r="22" fill="#FFF8EE" opacity="0.9" />
              {[
                { y: 0.26, t: 38, d: 0, s: 1 },
                { y: 0.5, t: 52, d: -19, s: 0.74 },
                { y: 0.13, t: 64, d: -40, s: 0.6 },
              ].map((c) => (
                <g key={c.y} className="ks-cloud" style={{ "--t": `${c.t}s`, animationDelay: `${c.d}s` } as CSSProperties}>
                  <g transform={`translate(${L.window!.x} ${L.window!.y + L.window!.h * c.y}) scale(${c.s})`} fill="#FFFAF2" opacity="0.92">
                    <ellipse cx="0" cy="0" rx="26" ry="11" />
                    <ellipse cx="-13" cy="-7" rx="13" ry="10" />
                    <ellipse cx="11" cy="-9" rx="15" ry="12" />
                  </g>
                </g>
              ))}
              <path d={`M${L.window.x} ${L.window.y + L.window.h} V${L.window.y + L.window.h - 34} l18 -14 l14 10 l20 -20 l26 22 l18 -12 l22 16 l24 -10 l18 14 V${L.window.y + L.window.h} Z`} fill="#E9A36C" opacity="0.55" />
              <g className="ks-bird" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round">
                <path d={`M${L.window.x} ${L.window.y + 44} q5 -6 10 0 q5 -6 10 0`} />
                <path d={`M${L.window.x + 26} ${L.window.y + 34} q3 -4 7 0 q3 -4 7 0`} />
              </g>
            </g>
            <rect x={L.window.x} y={L.window.y} width={L.window.w} height={L.window.h} rx="10" fill="none" stroke={INK} strokeOpacity="0.75" strokeWidth="6" />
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

            {/* Auf dem Fensterbrett: die Katze und ein Kräutertopf */}
            <g fill={INK}>
              <g className="ks-tail" style={{ transformOrigin: `${L.window.x + 16}px ${L.window.y + L.window.h - 6}px` }}>
                <path d={`M${L.window.x + 18} ${L.window.y + L.window.h - 5} C${L.window.x - 8} ${L.window.y + L.window.h - 2} ${L.window.x - 12} ${L.window.y + L.window.h - 26} ${L.window.x + 1} ${L.window.y + L.window.h - 34}`} fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
              </g>
              <path d={`M${L.window.x + 14} ${L.window.y + L.window.h - 2} C${L.window.x + 8} ${L.window.y + L.window.h - 26} ${L.window.x + 22} ${L.window.y + L.window.h - 42} ${L.window.x + 32} ${L.window.y + L.window.h - 40} C${L.window.x + 42} ${L.window.y + L.window.h - 34} ${L.window.x + 44} ${L.window.y + L.window.h - 14} ${L.window.x + 40} ${L.window.y + L.window.h - 2} Z`} />
              <circle cx={L.window.x + 33} cy={L.window.y + L.window.h - 46} r="10.5" />
              <path d={`M${L.window.x + 24} ${L.window.y + L.window.h - 52} l1 -11 l8 7 z M${L.window.x + 42} ${L.window.y + L.window.h - 52} l-1 -11 l-8 7 z`} />
            </g>
            <g>
              <g className="ks-leaf" fill="#C9773F">
                <path d={`M${L.window.x + L.window.w - 26} ${L.window.y + L.window.h - 18} c-14 -6 -16 -18 -12 -26 c10 4 15 14 12 26z`} />
                <path d={`M${L.window.x + L.window.w - 26} ${L.window.y + L.window.h - 18} c10 -8 11 -22 6 -31 c-9 7 -11 19 -6 31z`} fill="#D98A4B" />
                <path d={`M${L.window.x + L.window.w - 26} ${L.window.y + L.window.h - 18} c-2 -10 0 -24 2 -32 c5 8 3 22 -2 32z`} fill="#B5652F" />
              </g>
              <path d={`M${L.window.x + L.window.w - 38} ${L.window.y + L.window.h - 20} h24 l-3 18 h-18 z`} fill={RUST} />
              <rect x={L.window.x + L.window.w - 40} y={L.window.y + L.window.h - 23} width="28" height="5" rx="2" fill="#B5652F" />
            </g>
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
          <g className="ks-lamp" style={{ transformOrigin: `${L.lamp.x}px 0px` }}>
            <ellipse cx={L.lamp.x} cy={220} rx={250} ry={205} fill="url(#ks-lamp)" />
            <path d={`M${L.lamp.x} 0V40`} stroke={INK} strokeWidth="2.5" />
            <path d={`M${L.lamp.x - 30} 66 L${L.lamp.x - 14} 38 H${L.lamp.x + 14} L${L.lamp.x + 30} 66 Z`} fill={INK} />
            <ellipse cx={L.lamp.x} cy="67" rx="16" ry="5" fill="#FFE9C7" />
          </g>
        )}

        {/* Küchenuhr */}
        {L.clock && (
          <g>
            <circle cx={L.clock.x} cy={L.clock.y} r={L.clock.r} fill="#FFFDF8" stroke={INK} strokeOpacity="0.8" strokeWidth="4" />
            {Array.from({ length: 12 }, (_, k) => {
              const a = (k / 12) * Math.PI * 2;
              return <path key={k} d={`M${(L.clock!.x + Math.cos(a) * L.clock!.r * 0.72).toFixed(1)} ${(L.clock!.y + Math.sin(a) * L.clock!.r * 0.72).toFixed(1)}L${(L.clock!.x + Math.cos(a) * L.clock!.r * 0.84).toFixed(1)} ${(L.clock!.y + Math.sin(a) * L.clock!.r * 0.84).toFixed(1)}`} stroke={INK} strokeOpacity="0.55" strokeWidth={k % 3 ? 1 : 2} />;
            })}
            <path d={`M${L.clock.x} ${L.clock.y}L${L.clock.x + L.clock.r * 0.38} ${L.clock.y - L.clock.r * 0.36}M${L.clock.x} ${L.clock.y}L${L.clock.x - L.clock.r * 0.12} ${L.clock.y - L.clock.r * 0.62}`} stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
            <path d={`M${L.clock.x} ${L.clock.y + L.clock.r * 0.14}V${L.clock.y - L.clock.r * 0.7}`} stroke={ORANGE} strokeWidth="1.3" strokeLinecap="round" className="ks-tick" style={{ transformOrigin: `${L.clock.x}px ${L.clock.y}px` }} />
            <circle cx={L.clock.x} cy={L.clock.y} r="2.4" fill={ORANGE} />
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
              <g key={jar.active ? "on" : "off"} className={jar.active ? "ks-jiggle" : "ks-pop"}>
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
        <rect y={L.counter + 16} width={L.w} height={L.h - L.counter - 16} fill="#F4D1AB" />
        {Array.from({ length: Math.ceil(L.w / 200) }, (_, k) => (
          <g key={k}>
            <path d={`M${k * 200 + 200} ${L.counter + 16}V${L.h}`} stroke={RUST} strokeOpacity="0.2" strokeWidth="2" />
            <rect x={k * 200 + 88} y={L.counter + 30} width="24" height="6" rx="3" fill={RUST} opacity="0.45" />
          </g>
        ))}

        {/* Schneidebrett (breit) */}
        {!L.narrow && (
          <g>
            <rect x="828" y={L.counter - 10} width="118" height="12" rx="6" fill="#D9A06B" stroke={RUST} strokeWidth="2" />
            <path d={`M842 ${L.counter - 12} l52 -3 q7 0 7 3 z`} fill="#F3E6D8" stroke={INK} strokeOpacity="0.7" strokeWidth="1.5" />
            <rect x="901" y={L.counter - 16} width="28" height="6" rx="3" fill={INK} />
            {[0, 1, 2].map((k) => (
              <circle key={k} cx={856 + k * 16} cy={L.counter - 16 + (k % 2) * 2} r="3.4" fill={k % 2 ? "#F9C89A" : ORANGE} />
            ))}
          </g>
        )}

        {/* Die drei Gäste an der Theke */}
        {GUEST_IDS.map((g, k) => {
          const mood = guests[g];
          return (
            <TigerGuest
              key={g}
              kind={g}
              x={L.guests[k].x}
              base={L.counter + 2}
              r={L.guests[k].r}
              mood={mood}
              say={mood === "listen" ? voice.guestAsk[g] : mood === "happy" ? voice.guestHappy[g] : undefined}
              lang={dish.lang}
              font={L.guestFont}
              index={k}
            />
          );
        })}
        <rect y={L.counter} width={L.w} height="9" fill="url(#ks-wood)" />

        {/* Teller: erst beim Servieren mit Produkt */}
        <g transform={`translate(${L.plate.x} ${L.plate.y}) scale(${L.plate.s}) translate(${-L.plate.x} ${-L.plate.y})`}>
          {L.plate.y !== L.counter && <rect x={L.plate.x - 150} y={L.plate.y + 7} width="300" height="12" rx="4" fill="url(#ks-wood)" />}
          <ellipse cx={L.plate.x} cy={L.plate.y + 1} rx={72} ry={11} fill={CREAM} stroke={INK} strokeOpacity="0.5" strokeWidth="2" />
          {served ? (
            <g>
              <g className="ks-pop">
                <ellipse cx={L.plate.x} cy={L.plate.y - 40} rx="70" ry="50" fill={ORANGE} opacity="0.18" className="ks-glow" />
                <g transform={`rotate(-6 ${L.plate.x} ${L.plate.y - 40})`}>
                  <rect x={L.plate.x - 34} y={L.plate.y - 86} width="68" height="84" rx="6" fill="#FFFDF8" stroke={INK} strokeOpacity="0.6" strokeWidth="2" />
                  {dish.project.product === "recipe" && <rect x={L.plate.x - 34} y={L.plate.y - 86} width="68" height="18" rx="6" fill={ORANGE} />}
                  {dish.project.product === "diary" && <rect x={L.plate.x - 34} y={L.plate.y - 86} width="8" height="84" fill={RUST} />}
                  {[0, 1, 2, 3].map((k) => (
                    <path key={k} d={`M${L.plate.x - 22} ${L.plate.y - 56 + k * 12}H${L.plate.x + (k === 3 ? 4 : 22)}`} stroke={INK} strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
                  ))}
                </g>
              </g>
              <g className="ks-lift">
                <path d={`M${L.plate.x - 58} ${L.plate.y - 2} a58 50 0 0 1 116 0z`} fill="#EFE0CC" stroke={INK} strokeOpacity="0.45" strokeWidth="2" />
                <circle cx={L.plate.x} cy={L.plate.y - 56} r="7" fill={RUST} />
              </g>
              {[
                [-58, -92],
                [-26, -112],
                [20, -116],
                [56, -88],
                [70, -48],
                [-72, -44],
              ].map(([dx, dy], k) => (
                <path key={k} d={`M${L.plate.x} ${L.plate.y - 46} l2.4 6 l6 2.4 l-6 2.4 l-2.4 6 l-2.4 -6 l-6 -2.4 l6 -2.4 z`} fill={k % 2 ? ORANGE : "#F9C89A"} className="ks-spark" style={{ "--x": `${dx}px`, "--y": `${dy}px`, animationDelay: `${0.2 + k * 0.07}s` } as CSSProperties} />
              ))}
            </g>
          ) : (
            <g>
              <path d={`M${L.plate.x - 58} ${L.plate.y - 2} a58 50 0 0 1 116 0z`} fill="#EFE0CC" stroke={INK} strokeOpacity="0.45" strokeWidth="2" />
              <path d={`M${L.plate.x - 36} ${L.plate.y - 26} a40 34 0 0 1 22 -18`} fill="none" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="5" strokeLinecap="round" />
              <circle cx={L.plate.x} cy={L.plate.y - 56} r="7" fill={RUST} />
            </g>
          )}
        </g>

        {/* Herd: Rost und Feuer unter dem Topf */}
        <g>
          <rect x={chefX(6)} y={chefY(CHEF.base) - 4} width={(CHEF.potR + 22) * s} height="9" rx="4" fill={INK} opacity="0.92" />
          {Array.from({ length: flames }, (_, k) => {
            const x0 = chefX(28 + (k / (flames - 1)) * 196);
            const size = (L.narrow ? 1.05 : 1.2) * (0.7 + 0.9 * heat) * (k === 0 || k === flames - 1 ? 1.2 : 0.9);
            const base = chefY(CHEF.base) - 3;
            return (
              <g key={k} transform={`translate(${x0} ${base}) scale(${size})`}>
                <g className="ks-flame" style={{ animationDelay: `${-k * 0.17}s`, animationDuration: `${0.5 + (k % 3) * 0.11}s` }}>
                  <path d="M0 0 C-13 -6 -11 -20 -2 -34 C0 -24 12 -18 10 -6 C9 -2 5 0 0 0 Z" fill="url(#ks-flame)" />
                  <path d="M0 0 C-5 -3 -5 -10 -1 -17 C1 -11 6 -8 5 -3 C4 -1 2 0 0 0 Z" fill="#FFE9C7" />
                </g>
              </g>
            );
          })}
        </g>

        {/* Dampf aus dem Topf */}
        {heat > 0.05 &&
          [chefX(70), chefX(125), chefX(180)].map((x, k) => (
            <path
              key={k}
              d={`M${x} ${chefY(CHEF.pot.y) - 10} c-12 -16 12 -28 0 -44 c-12 -16 12 -28 0 -44`}
              fill="none"
              stroke="#C9A27A"
              strokeWidth="7"
              strokeLinecap="round"
              filter="url(#ks-soft)"
              className="ks-steam"
              style={{ "--o": (0.42 + 0.5 * heat).toFixed(2), animationDelay: `${k * 1.1}s`, animationDuration: `${3.6 - heat}s` } as CSSProperties}
            />
          ))}

        {/* Lenguini, Koch und Meister der Sprachen: Körper und Topf */}
        <image href="/neurolini/chef-body.png" x={L.img.x} y={L.img.y} width={L.img.w} height={imgH} preserveAspectRatio="xMidYMid meet" />

        {/* Im Topf blubbert es */}
        <g clipPath="url(#ks-stew)">
          {Array.from({ length: bubbles }, (_, k) => {
            const bx = Number((chefX(CHEF.pot.x) + Math.sin(k * 2.4) * stewRX * 0.85).toFixed(1));
            const by = Number((chefY(CHEF.pot.y) + Math.cos(k * 1.7) * stewRY * 0.55).toFixed(1));
            return <circle key={k} cx={bx} cy={by} r={(L.narrow ? 4 : 3.4) + (k % 3)} fill="#FFE3BC" fillOpacity="0.55" stroke="#FFF6E8" strokeWidth="1" className="ks-bubble" style={{ animationDelay: `${(-k * 0.53) % 1.9}s`, animationDuration: `${2.3 - 0.9 * heat}s` }} />;
          })}
          <ellipse ref={rippleRef} cx={chefX(CHEF.pot.x)} cy={chefY(CHEF.pot.y)} rx={stewRX * 0.8} ry={stewRY * 0.8} fill="none" stroke="#FFF6E8" strokeWidth="2" className="ks-ripple" />
        </g>

        {/* Der rührende Arm */}
        <g className="ks-stir" style={{ transformOrigin: `${chefX(CHEF.shoulder.x)}px ${chefY(CHEF.shoulder.y)}px`, "--stir": `${stirMs}s` } as CSSProperties}>
          <image href="/neurolini/chef-arm.png" x={L.img.x} y={L.img.y} width={L.img.w} height={imgH} preserveAspectRatio="xMidYMid meet" />
        </g>

        {/* Der Kopf: wiegt sich, nickt, blinzelt, spricht */}
        <g className="ks-head" style={{ transformOrigin: `${chefX(CHEF.neck.x)}px ${chefY(CHEF.neck.y)}px` }}>
          <g ref={headRef} className="ks-nod" style={{ transformOrigin: `${chefX(CHEF.neck.x)}px ${chefY(CHEF.neck.y)}px` }}>
            <image href="/neurolini/chef-head.png" x={L.img.x} y={L.img.y} width={L.img.w} height={imgH} preserveAspectRatio="xMidYMid meet" />
            <g className="ks-lid">
              <ellipse cx={chefX(96)} cy={chefY(124)} rx={17 * s} ry={20 * s} transform={`rotate(-8 ${chefX(96)} ${chefY(124)})`} fill="#F08A2C" stroke={INK} strokeWidth={1.6} />
              <path d={`M${chefX(81)} ${chefY(131)} Q${chefX(96)} ${chefY(141)} ${chefX(111)} ${chefY(127)}`} fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
              <ellipse cx={chefX(138)} cy={chefY(114)} rx={10.5 * s} ry={13 * s} transform={`rotate(8 ${chefX(138)} ${chefY(114)})`} fill="#F08A2C" stroke={INK} strokeWidth={1.4} />
              <path d={`M${chefX(129)} ${chefY(118)} Q${chefX(138)} ${chefY(126)} ${chefX(148)} ${chefY(116)}`} fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
            </g>
            <g ref={mouthRef} style={{ opacity: 0 }}>
              <path d={`M${chefX(108)} ${chefY(158)} Q${chefX(126)} ${chefY(151)} ${chefX(147)} ${chefY(153)} L${chefX(145)} ${chefY(170)} Q${chefX(127)} ${chefY(184)} ${chefX(112)} ${chefY(174)} Z`} fill="#FBEFD8" />
              <path d={`M${chefX(107)} ${chefY(160)} Q${chefX(125)} ${chefY(176)} ${chefX(149)} ${chefY(153)}`} fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
            </g>
          </g>
        </g>

        {/* Woran er denkt: die Gedankenblase, die gewählte Sprache leuchtet */}
        <g className="ks-float">
          <image href="/neurolini/chef-thought.png" x={L.img.x} y={L.img.y} width={L.img.w} height={imgH} preserveAspectRatio="xMidYMid meet" />
          <circle cx={chefX(flag.x)} cy={chefY(flag.y)} r={flag.r * s} fill="none" stroke={ORANGE} strokeWidth={L.narrow ? 3.5 : 3} className="ks-flagring" />
        </g>

        {/* Wörter, die gerade im Text vorkommen, fliegen in den Topf */}
        {shown.map((jar, i) => {
          if (!jar.active) return null;
          const p = jarPos(i);
          return (
            <WordFlight
              key={`fly-${jar.label}`}
              label={jar.label}
              lang={dish.lang}
              from={{ x: p.x, y: p.y - L.jar.h - 10 }}
              to={{ x: chefX(CHEF.pot.x) + ((i % 5) - 2) * stewRX * 0.32, y: chefY(CHEF.pot.y) }}
              delay={shown.slice(0, i).filter((x) => x.active).length * 0.32}
              font={L.narrow ? 18 : 13.5}
            />
          );
        })}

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
