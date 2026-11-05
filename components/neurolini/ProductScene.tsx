"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { sentences } from "@/lib/neurolini/kitchen";
import { PRODUCTS, type Dish } from "@/lib/neurolini/dishes";
import { LANGS, VOICE } from "@/lib/neurolini/lang";
import type { Work } from "@/lib/neurolini/store";
import { useT } from "@/lib/i18n";
import { Pot } from "./ConceptNet";

/*
 * B fertig: Das Projekt wird serviert. Der Topf öffnet sich, der eigene Text erscheint Satz für
 * Satz auf einer Rezeptkarte, einem Briefbogen oder einer Tagebuchseite – ein fertiges Produkt,
 * das bleibt (kopieren, herunterladen, zur nächsten Stunde mitbringen).
 */

const BITS = [
  { dx: -46, dy: -58, c: "#F26A21", r: 3.2 },
  { dx: -24, dy: -76, c: "#D9A03F", r: 2.6 },
  { dx: -4, dy: -88, c: "#8F3A1F", r: 2.4 },
  { dx: 18, dy: -72, c: "#F26A21", r: 3 },
  { dx: 40, dy: -60, c: "#D9A03F", r: 2.8 },
  { dx: 56, dy: -40, c: "#C9A27A", r: 2.2 },
  { dx: -58, dy: -34, c: "#C9A27A", r: 2.4 },
];

const START = 1;
const GAP = 0.32;

export function ProductScene({
  dish,
  work,
  stats,
  net,
  recallNote,
  onEdit,
  onRecall,
}: {
  dish: Dish;
  work: Work;
  stats: { ingredients: number; links: number; inProject: number; pruned: number };
  /** Das fertige Netz – das ganze Bild am Ende. */
  net: ReactNode;
  recallNote: string;
  onEdit: () => void;
  onRecall: () => void;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const paragraphs = work.project
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => sentences(p));
  // Laufende Nummer jedes Satzes, damit sie nacheinander erscheinen
  const offsets = paragraphs.map((_, k) => paragraphs.slice(0, k).reduce((sum, para) => sum + para.length, 0));
  // Das Produkt steht ganz in der Kochsprache – auch das Datum
  const date = work.served ? new Date(work.served).toLocaleDateString(LANGS[dish.lang].locale, { day: "numeric", month: "long", year: "numeric" }) : "";
  const paperName = VOICE[dish.lang].paper;
  const total = paragraphs.flat().length;
  const after = START + total * GAP + 0.4;
  const type = dish.project.product;

  const fileText = `${dish.project.title}\n${date}\n\n${work.project.trim()}\n\n— Neurolini · ${dish.word}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fileText);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([fileText], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `neurolini-${dish.lang}-${dish.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const paper: Record<typeof type, string> = {
    recipe: "rounded-[1.75rem] bg-white shadow-[0_24px_50px_rgba(80,45,24,0.14)] ring-[10px] ring-[#FFF1E2]",
    letter:
      "rounded-md bg-[#FFFDF8] shadow-[0_24px_50px_rgba(80,45,24,0.14)] bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_31px,rgba(143,58,31,0.09)_31px,rgba(143,58,31,0.09)_32px)]",
    diary: "rounded-r-2xl rounded-l-md border-l-[10px] border-[#8F3A1F] bg-[#FFF8EE] shadow-[0_24px_50px_rgba(80,45,24,0.14)]",
  };

  return (
    <div className="nl-serve overflow-hidden rounded-[1.5rem] border border-[#8F3A1F]/12 bg-[radial-gradient(circle_at_50%_0%,#FDE3C8_0%,#FFFBF4_55%)] px-4 py-6 shadow-[0_18px_44px_rgba(80,45,24,0.08)] sm:px-8 sm:py-8">
      <style>{`
        .nl-serve .nl-lid { transform-box: fill-box; transform-origin: 15% 100%; animation: nlLid 0.9s 0.2s cubic-bezier(.3,1.5,.5,1) forwards; }
        @keyframes nlLid { to { transform: translate(-22px, -30px) rotate(-26deg); } }
        .nl-steam { transform-box: fill-box; animation: nlSteam 3.2s ease-in-out infinite; }
        @keyframes nlSteam { 0% { transform: translateY(4px); opacity: 0; } 40% { opacity: var(--o, .6); } 100% { transform: translateY(-6px); opacity: 0; } }
        .nl-bit { opacity: 0; animation: nlBit 1.1s var(--d) cubic-bezier(.2,.8,.3,1) forwards; }
        @keyframes nlBit { 0% { opacity: 0; transform: translate(0, 0) scale(.6); } 25% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), var(--y)) scale(1); } }
        .nl-paper { opacity: 0; animation: nlPaper .8s .5s cubic-bezier(.2,.9,.3,1.05) forwards; }
        @keyframes nlPaper { from { opacity: 0; transform: translateY(-36px) scale(.94) rotate(-1.5deg); } to { opacity: 1; transform: none; } }
        .nl-ink { opacity: 0; animation: nlInk .7s ease forwards; }
        @keyframes nlInk { to { opacity: 1; } }
        .nl-later { opacity: 0; animation: nlInk .6s ease forwards; }
        [data-motion="reduce"] .nl-serve .nl-lid { animation: none; transform: translate(-22px, -30px) rotate(-26deg); }
        [data-motion="reduce"] .nl-bit { display: none; }
        [data-motion="reduce"] .nl-steam { animation: none; }
        [data-motion="reduce"] .nl-paper, [data-motion="reduce"] .nl-ink, [data-motion="reduce"] .nl-later { animation: none; opacity: 1; }
      `}</style>

      <div className="flex flex-col items-center text-center">
        <svg viewBox="0 0 200 150" className="w-32 sm:w-40" aria-hidden="true">
          <g transform="translate(0 6)">
            {BITS.map((b, i) => (
              <circle key={i} cx={100} cy={86} r={b.r} fill={b.c} className="nl-bit" style={{ "--x": `${b.dx}px`, "--y": `${b.dy}px`, "--d": `${0.45 + i * 0.06}s` } as CSSProperties} />
            ))}
            <Pot cx={100} cy={86} r={70} heat={1} lettering lid />
          </g>
        </svg>
        <div className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">
          {t("Serviert", "Served")} · {t(PRODUCTS[type][0], PRODUCTS[type][1])}
        </div>
      </div>

      {/* Das Produkt */}
      <article lang={dish.lang} className={`nl-paper mx-auto mt-5 max-w-2xl p-6 text-left sm:p-9 ${paper[type]}`}>
        {type === "recipe" ? (
          <header className="-mx-6 -mt-6 mb-5 rounded-t-[1.75rem] bg-[#F26A21] px-6 py-4 text-white sm:-mx-9 sm:-mt-9 sm:px-9">
            <div className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-white/75">{paperName.recipe}</div>
            <h4 className="mt-1 font-serif text-2xl leading-tight sm:text-3xl">{dish.project.title}</h4>
          </header>
        ) : (
          <header className="mb-4 flex items-baseline justify-between gap-4">
            <span className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/70">{paperName[type]}</span>
            <span className="font-serif text-sm italic text-[#6B3B24]">{date}</span>
          </header>
        )}
        <div className="space-y-4 font-serif text-[1.08rem] leading-8 text-[#1C120C] sm:text-lg sm:leading-8">
          {paragraphs.map((para, k) => (
            <p key={k}>
              {para.map((s, j) => {
                const delay = START + (offsets[k] + j) * GAP;
                return (
                  <span key={j} className="nl-ink" style={{ animationDelay: `${delay}s` }}>
                    {s}{" "}
                  </span>
                );
              })}
            </p>
          ))}
        </div>
        <footer className="nl-later mt-6 border-t border-dashed border-[#8F3A1F]/20 pt-3 text-xs text-[#8F3A1F]/70" style={{ animationDelay: `${after}s` }}>
          Neurolini · {dish.word}
          {type === "recipe" && date ? ` · ${date}` : ""}
        </footer>
      </article>

      <div className="nl-later mx-auto mt-6 max-w-2xl" style={{ animationDelay: `${after + 0.2}s` }}>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={copy}
            className="rounded-full bg-[#F26A21] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(242,106,33,0.3)] transition hover:bg-[#D4521A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C]"
          >
            {copied ? t("Kopiert", "Copied") : t("Text kopieren", "Copy text")}
          </button>
          <button
            type="button"
            onClick={download}
            className="rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
          >
            {t("Herunterladen", "Download")}
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
          >
            {t("Weiter verfeinern", "Keep refining")}
          </button>
        </div>
        <p className="mt-3 text-center text-xs leading-5 text-[#3A1D12]/60">
          {t("Mitbringen in die nächste Stunde: Dein Lenguini-Tutor gibt dir Feedback zur Sprache.", "Bring it to your next lesson: your Lenguini tutor gives you feedback on the language.")}
        </p>

        {/* Was im Netz passiert ist */}
        <div className="mt-6 rounded-[1.25rem] border border-[#8F3A1F]/12 bg-[#FFFBF4] p-5">
          <div className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">{t("Dein Netz", "Your network")}</div>
          <div className="mx-auto mt-2 max-w-md">{net}</div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
            {[
              [stats.ingredients, t("Zutaten", "ingredients")],
              [stats.links, t("Verbindungen", "links")],
              [stats.inProject, t("im Projekt", "in the project")],
              [stats.pruned, t("verblasst", "faded")],
            ].map(([v, label]) => (
              <div key={String(label)} className="rounded-xl bg-white p-3">
                <div className="text-2xl font-bold text-[#1C120C]">{v}</div>
                <div className="text-xs text-[#6B3B24]">{label}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm leading-6 text-[#3A1D12]/85">
            {stats.pruned > 0
              ? stats.pruned === 1
                ? t("Eine Zutat hast du nie mit anderen verbunden – sie verblasst. Was im Projekt steckt, bleibt.", "You never linked one ingredient with others – it fades. What's in the project stays.")
                : t(
                    `${stats.pruned} Zutaten hast du nie mit anderen verbunden – sie verblassen. Was im Projekt steckt, bleibt.`,
                    `You never linked ${stats.pruned} ingredients with others – they fade. What's in the project stays.`,
                  )
              : t("Jede Zutat ist verbunden – nichts verblasst. Was im Projekt steckt, bleibt.", "Every ingredient is linked – nothing fades. What's in the project stays.")}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onRecall}
              className="rounded-full bg-[#1C120C] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#3A1D12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
            >
              C · {t("Nachkochen (Active Recall)", "Re-cook (active recall)")}
            </button>
            <span className="text-xs leading-5 text-[#3A1D12]/60">{recallNote}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
