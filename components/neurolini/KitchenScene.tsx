"use client";

import Image from "next/image";
import { useT } from "@/lib/i18n";
import { fluid } from "@/lib/fluid";

/**
 * Lenguinis Küche: ein Standbild aus der Raum-Engine im Kinoformat (gleicher Stil wie die
 * Situation Rooms; public/neurolini/kitchen-shelves.webp, Szene in
 * lib/situation-rooms/bake/kitchen-room.ts). Darüber als HTML, was sich ändert: das Gericht auf
 * der Kreidetafel mit den Schritten, die Etiketten der Gläser und Lenguinis Sprechblase.
 * Lenguini steht still. Genutzt von der Vorschau (fünf Begriffe) und vom Werkzeug (bis zu
 * fünfzehn: zehn Gläser in zwei Reihen, der Rest als „+n“).
 *
 * Die Prozentwerte stammen aus der Aufnahme (Projektion der Ankerpunkte der Szene).
 */
const ROW_MID: [number, number][] = [
  [36.11, 27.7],
  [42.45, 27.66],
  [48.82, 27.63],
  [55.22, 27.59],
  [61.64, 27.56],
];
const ROW_TOP: [number, number][] = [
  [36.1, 17.23],
  [42.45, 17.17],
  [48.83, 17.12],
  [55.23, 17.06],
  [61.65, 17.0],
];
/** Reihenfolge, in der die Gläser beschriftet werden: erst die Reihe auf Augenhöhe, dann oben */
const SLOTS = [...ROW_MID, ...ROW_TOP];
const BOARD = { l: 14.5, t: 23.55, r: 29.56, b: 49.21 };
const PLATE: [number, number] = [66.37, 68.66];

export interface SceneJar {
  label: string;
  /** schon im Topf (gesammelt) */
  shown: boolean;
  /** gerade wichtig */
  active: boolean;
  /** im Projekt verwendet */
  project: boolean;
  /** schon mit anderen verbunden (fehlt = ja) */
  used?: boolean;
  /** beim Abruf nicht mehr gewusst */
  pruned?: boolean;
}

export interface SceneStep {
  n: string;
  done: boolean;
  on: boolean;
}

export interface SceneSpeech {
  tag?: string;
  text: string;
  lang?: string;
}

const CHALK = "'Bradley Hand', 'Segoe Print', 'Chalkboard SE', 'Marker Felt', cursive";

/*
 * Nahtloser Übergang: Das Bild hat keinen Rahmen, seine Ränder laufen in die Seite aus. Die Maske
 * folgt derselben weichen Kurve wie das Farbfeld der Seite (Smootherstep in neun Stufen); weil sie
 * nur Deckkraft wegnimmt, scheint darunter exakt der Ton der Seite an dieser Stelle durch – egal,
 * wo im Verlauf die Küche gerade liegt. Zwei Verläufe (waagerecht, senkrecht) werden multipliziert,
 * so bleiben auch die Ecken weich.
 */
const RAMP = [0, 0.016, 0.104, 0.275, 0.5, 0.725, 0.896, 0.984, 1];
function fade(deg: number, start: number, end: number) {
  const a = RAMP.map((v, i) => `rgba(0,0,0,${v}) ${((start * i) / 8).toFixed(3)}%`);
  const b = RAMP.map((v, i) => `rgba(0,0,0,${v}) ${(100 - (end * i) / 8).toFixed(3)}%`).reverse();
  return `linear-gradient(${deg}deg, ${a.join(", ")}, ${b.join(", ")})`;
}
const MASK = `${fade(90, 7.5, 7.5)}, ${fade(180, 10, 14)}`;
const MASK_STYLE = { WebkitMaskImage: MASK, maskImage: MASK, WebkitMaskComposite: "source-in", maskComposite: "intersect" } as const;

export function KitchenScene({
  word,
  jars,
  speech,
  steps,
  served,
  focus = null,
  onFocus,
  sizes = fluid(1152),
}: {
  word: string;
  jars: SceneJar[];
  speech: SceneSpeech;
  steps: SceneStep[];
  served: boolean;
  /** hervorgehobenes Glas (gleicher Begriff wie im Netz) */
  focus?: string | null;
  onFocus?: (label: string | null) => void;
  sizes?: string;
}) {
  const t = useT();
  const visible = jars.filter((j) => j.shown);
  const extra = Math.max(0, visible.length - SLOTS.length);
  // lange Wörter (z. B. „independientes“) etwas kleiner setzen, damit sie ins Etikett passen
  const jarFont = (label: string) => 0.98 * Math.min(1, 9.6 / Math.max(...label.split(/\s+/).map((w) => w.length)));
  // das Wort füllt die Tafelbreite (abzüglich Rand), höchstens 2,6 cqw
  const wordFont = Math.min(2.6, (BOARD.r - BOARD.l - 2.6) / (Math.max(6, word.length) * 0.62));
  const last = ROW_TOP[ROW_TOP.length - 1];

  return (
    <div className="relative w-full [container-type:inline-size]" style={MASK_STYLE}>
      <div className="relative aspect-[3840/1646] w-full">
        <Image src="/neurolini/kitchen-shelves.webp" alt={t("Lenguini in seiner Küche, hinter ihm das Regal mit den Gläsern", "Lenguini in his kitchen, the shelf with the jars behind him")} fill sizes={sizes} quality={90} className="object-cover" />

        {/* Kreidetafel: das Gericht und die Schritte */}
        <div
          className="absolute flex flex-col items-start justify-center px-[1.3cqw] text-[#F6F2E8]"
          style={{ left: `${BOARD.l}%`, top: `${BOARD.t}%`, width: `${BOARD.r - BOARD.l}%`, height: `${BOARD.b - BOARD.t}%`, fontFamily: CHALK }}
        >
          <span className="text-[0.95cqw] uppercase tracking-[0.16em] text-[#F6A160]">{t("Heute im Topf", "Today’s dish")}</span>
          <span className="mt-[0.2cqw] max-w-full truncate font-bold leading-[1.1] [text-shadow:0_0_0.4cqw_rgba(255,255,255,0.18)]" style={{ fontSize: `${wordFont}cqw` }}>
            {word}
          </span>
          <span className="mt-[0.6cqw] h-[0.12cqw] w-[70%] rounded-full bg-[#F6A160]/70" />
          <span className="mt-[0.8cqw] flex items-center gap-[0.5cqw]" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={`${s.n}${i}`} className="flex items-center gap-[0.5cqw]">
                {i > 0 && <span className={`h-[0.12cqw] w-[0.9cqw] rounded-full transition-colors duration-500 ${s.done || s.on ? "bg-[#F6A160]" : "bg-white/35"}`} />}
                <span
                  className={`flex h-[2cqw] w-[2cqw] items-center justify-center rounded-full border-[0.12cqw] text-[1.02cqw] font-bold leading-none transition-all duration-500 ${
                    s.on ? "border-[#F6A160] bg-[#F6A160] text-[#2c302d]" : s.done ? "border-[#F6A160] text-[#F6A160]" : "border-white/45 text-white/55"
                  }`}
                >
                  {s.done && !s.on ? "✓" : s.n}
                </span>
              </span>
            ))}
          </span>
        </div>

        {/* Etiketten der Gläser */}
        {SLOTS.map(([x, y], i) => {
          const j = visible[i];
          const shown = !!j;
          const on = shown && (j.active || focus === j.label);
          const look = !shown
            ? "scale-90 opacity-0"
            : on
              ? "bg-[#F26A21] text-white ring-[0.25cqw] ring-[#F26A21]/25"
              : j.pruned
                ? "bg-[#FBF6EA]/70 text-[#2A1810]/40"
                : j.project
                  ? "bg-[#FFE3CC] text-[#7A2E0E]"
                  : j.used === false
                    ? "bg-[#FBF6EA]/92 text-[#2A1810]/70 outline-dashed outline-[0.1cqw] outline-offset-[-0.25cqw] outline-[#8F3A1F]/35"
                    : "bg-[#FBF6EA] text-[#2A1810]";
          const cls = `absolute flex w-[5.9cqw] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[0.45cqw] px-[0.3cqw] py-[0.35cqw] text-center font-semibold leading-[1.1] shadow-[0_0.25cqw_0.7cqw_rgba(42,24,16,0.18)] transition-all duration-500 ${look}`;
          const style = { left: `${x}%`, top: `${y + 0.6}%`, minHeight: "2.9cqw", fontSize: shown ? `${jarFont(j.label)}cqw` : undefined };
          if (shown && onFocus)
            return (
              <button
                key={i}
                type="button"
                className={`${cls} cursor-pointer focus-visible:outline focus-visible:outline-[0.2cqw] focus-visible:outline-offset-[0.2cqw] focus-visible:outline-[#1C120C]`}
                style={style}
                aria-pressed={focus === j.label}
                onMouseEnter={() => onFocus(j.label)}
                onMouseLeave={() => onFocus(null)}
                onFocus={() => onFocus(j.label)}
                onBlur={() => onFocus(null)}
              >
                {j.label}
              </button>
            );
          return (
            <span key={i} className={cls} style={style} aria-hidden={!shown}>
              {shown ? j.label : ""}
            </span>
          );
        })}
        {extra > 0 && (
          <span
            className="absolute flex h-[2.9cqw] min-w-[2.9cqw] -translate-y-1/2 items-center justify-center rounded-full bg-[#1C120C] px-[0.7cqw] text-[1cqw] font-bold text-[#F6A160] shadow-[0_0.25cqw_0.7cqw_rgba(42,24,16,0.25)]"
            style={{ left: `${last[0] + 3.7}%`, top: `${last[1] + 0.6}%` }}
            title={t(`${extra} weitere Zutaten im Netz`, `${extra} more ingredients in the net`)}
          >
            +{extra}
          </span>
        )}

        {/* Sprechblase rechts neben Lenguini */}
        <div
          key={`${speech.tag ?? ""}|${speech.text}`}
          className="ks-say absolute rounded-[1.2cqw] bg-white px-[1.5cqw] py-[1.05cqw] text-[#1C120C] shadow-[0_1cqw_2.6cqw_rgba(42,24,16,0.2)]"
          style={{ left: "57.6%", top: "35%", width: "27%" }}
        >
          {speech.tag && <span className="mb-[0.3cqw] block text-[0.82cqw] font-semibold uppercase tracking-[0.14em] text-[#C65220]">{speech.tag}</span>}
          <span lang={speech.lang} className="block overflow-hidden font-serif text-[1.42cqw] leading-[1.38] [-webkit-box-orient:vertical] [-webkit-line-clamp:6] [display:-webkit-box]">
            {speech.text}
          </span>
          <span aria-hidden="true" className="absolute -left-[0.85cqw] top-[1.6cqw] h-0 w-0 border-y-[0.75cqw] border-r-[1cqw] border-y-transparent border-r-white" />
        </div>

        {/* Serviert: kleines Schild vor dem Teller (unter der Sprechblase, auch bei langen Antworten) */}
        <span
          className={`absolute -translate-x-1/2 rounded-full bg-[#1C120C] px-[1.1cqw] py-[0.45cqw] text-[1.1cqw] font-semibold text-white transition-all duration-500 ${served ? "opacity-100" : "translate-y-[20%] opacity-0"}`}
          style={{ left: `${PLATE[0] - 3.5}%`, top: `${PLATE[1] + 5}%` }}
        >
          {t("Serviert", "Served")} ✓
        </span>
      </div>
      <style>{`.ks-say { animation: ksSay .45s ease; } @keyframes ksSay { from { opacity: 0; transform: translateY(4px); } } [data-motion="reduce"] .ks-say { animation: none; }`}</style>
    </div>
  );
}
