"use client";

import { useState } from "react";
import { analyse, markWords, sentences } from "@/lib/neurolini/kitchen";
import { PRODUCTS, type Dish } from "@/lib/neurolini/dishes";
import { HAND } from "@/lib/neurolini/hands";
import { LANGS, VOICE } from "@/lib/neurolini/lang";
import type { Work } from "@/lib/neurolini/store";
import { useT } from "@/lib/i18n";

/*
 * B fertig: die Eröffnungsrede aus dem Situation Room „Politische Verhandlung“ schlägt sich auf.
 * Links die Mappe (Tinte und Gold, mit den eigenen Zutaten), rechts das Blatt in Handschrift:
 * zuerst die Lage, dann – Satz für Satz – die eigene Rede; die Zutaten sind darin markiert.
 * Darunter Unterschriftenzeilen beider Städte und ein Siegel. Ein fertiges Produkt, das bleibt
 * (kopieren, herunterladen, zur nächsten Stunde mitbringen – und im Raum halten).
 */

const START = 0.9;
const GAP = 0.3;
const COVER =
  "radial-gradient(circle at 24% 16%, rgba(242,106,33,0.28) 0%, transparent 50%), radial-gradient(circle at 88% 94%, rgba(217,164,69,0.22) 0%, transparent 46%), linear-gradient(158deg, #3A2216 0%, #2A1810 40%, #1C120C 72%, #120b07 100%)";

export function ProductScene({
  dish,
  work,
  stats,
  recallNote,
  onEdit,
  onRecall,
}: {
  dish: Dish;
  work: Work;
  stats: { ingredients: number; links: number; inProject: number; pruned: number };
  recallNote: string;
  onEdit: () => void;
  onRecall: () => void;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const lang = dish.lang;
  const type = dish.project.product;

  const paragraphs = work.project
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => sentences(p));
  // Laufende Nummer jedes Satzes, damit sie nacheinander erscheinen
  const offsets = paragraphs.map((_, k) => paragraphs.slice(0, k).reduce((sum, para) => sum + para.length, 0));
  // Die Rede steht ganz in der Kochsprache – auch das Datum
  const date = work.served ? new Date(work.served).toLocaleDateString(LANGS[lang].locale, { day: "numeric", month: "long", year: "numeric" }) : "";
  const total = paragraphs.flat().length;
  const after = START + total * GAP + 0.4;
  const used = new Set(analyse(work.project, work.ingredients, lang).used);

  const fileText = `${dish.project.title}\n${date}\n\n${dish.project.setting}\n\n${work.project.trim()}\n\n— Neurolini · ${dish.word}`;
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
    a.download = `neurolini-${dish.lang}-political-negotiation.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="nl-serve rounded-[1.5rem] border border-[#8F3A1F]/12 bg-[#FFFBF4]/90 p-4 shadow-[0_18px_44px_rgba(80,45,24,0.08)] sm:p-6">
      <style>{`
        .nl-book { perspective: 1800px; }
        .nl-cover { transform-origin: 100% 50%; animation: nlOpen 1.1s .1s cubic-bezier(.25,.8,.3,1) both; backface-visibility: hidden; }
        @keyframes nlOpen { from { transform: rotateY(62deg); opacity: .4; } to { transform: rotateY(0); opacity: 1; } }
        .nl-page { animation: nlPage .8s .4s ease both; }
        @keyframes nlPage { from { opacity: 0; transform: translateX(-14px); } to { opacity: 1; transform: none; } }
        .nl-ink { opacity: 0; animation: nlInk .8s ease forwards; }
        @keyframes nlInk { to { opacity: 1; } }
        .nl-later { opacity: 0; animation: nlInk .6s ease forwards; }
        [data-motion="reduce"] .nl-cover, [data-motion="reduce"] .nl-page { animation: none; }
        [data-motion="reduce"] .nl-ink, [data-motion="reduce"] .nl-later { animation: none; opacity: 1; }
      `}</style>

      {/* Die Eröffnungsrede, aufgeschlagen */}
      <article lang={lang} className="nl-book">
        <div className="grid overflow-hidden rounded-[0.6rem] shadow-[0_26px_50px_rgba(28,18,12,0.32),0_0_0_1px_rgba(28,18,12,0.22)] grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          {/* Links: die Mappe */}
          <div className="nl-cover relative overflow-hidden p-7 text-[#FFF1E2]" style={{ background: COVER }}>
            <span aria-hidden="true" className="absolute inset-y-0 right-6 w-3 bg-[linear-gradient(90deg,#120b07,#2A1810_55%,#120b07)] opacity-90" />
            <div className="relative pr-8">
              <div className="text-[0.62rem] font-bold uppercase tracking-[0.28em] text-[#F6A160]">{dish.who}</div>
              <h4 className="mt-2 font-serif text-[2rem] font-semibold leading-[1.05] tracking-[-0.01em]">{dish.project.title}</h4>
              <div aria-hidden="true" className="mt-4 h-px w-24 bg-[linear-gradient(90deg,#D9A445,transparent)]" />
              <div className="mt-6 text-[0.6rem] font-bold uppercase tracking-[0.24em] text-[#F6A160]">{VOICE[lang].ingredients}</div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {work.ingredients.map((w, i) => (
                  <li key={w} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${used.has(i) ? "bg-[#F26A21] text-white" : "border border-[#F6A160]/45 text-[#F6A160]"}`}>
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Rechts: die Rede in Handschrift, darunter die Unterschriften */}
          <div className="nl-page relative min-h-[22rem] bg-[#FFFDF8] py-6 pl-12 pr-6" style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 31px, rgba(143,58,31,0.09) 31px, rgba(143,58,31,0.09) 32px)" }}>
            <span aria-hidden="true" className="absolute inset-y-0 left-8 w-px bg-[#C65220]/40" />
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-[linear-gradient(270deg,transparent,rgba(0,0,0,0.1))]" />
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <div className="text-[0.6rem] font-bold uppercase tracking-[0.24em] text-[#8F3A1F]/80">{VOICE[lang].paper[type]}</div>
              <div className="text-xs italic text-[#8F3A1F]/75">{date}</div>
            </div>
            <div className={`space-y-4 text-[#1C120C] ${HAND.font} ${HAND.size}`}>
              {/* Die Lage im Raum */}
              <p className="nl-ink text-[#3A1D12]/75" style={{ animationDelay: `${START - 0.5}s` }}>
                {dish.project.setting}
              </p>
              {paragraphs.map((para, k) => (
                <p key={k}>
                  {para.map((sentence, j) => (
                    <span key={j} className="nl-ink" style={{ animationDelay: `${START + (offsets[k] + j) * GAP}s` }}>
                      {markWords(sentence, work.ingredients, lang).map((part, m) =>
                        part.hit ? (
                          <mark key={m} className="text-inherit [background:linear-gradient(transparent_60%,rgba(242,106,33,0.3)_60%)]">
                            {part.text}
                          </mark>
                        ) : (
                          <span key={m}>{part.text}</span>
                        ),
                      )}{" "}
                    </span>
                  ))}
                </p>
              ))}
            </div>
            <div className="nl-later mt-6 flex items-end justify-between gap-4 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[#8F3A1F]/70" style={{ animationDelay: `${after}s` }}>
              {dish.project.signatories.map((name) => (
                <span key={name} className="flex-1 border-t border-[#8F3A1F]/35 pt-1.5">
                  {name}
                </span>
              ))}
              <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ff8a45,#F26A21_55%,#C65220)] font-serif text-xl font-bold normal-case tracking-normal text-white shadow-[0_6px_14px_rgba(198,82,32,0.45)]">
                C
              </span>
            </div>
          </div>
        </div>
      </article>

      <div className="nl-later mt-5 flex flex-wrap items-center justify-between gap-3" style={{ animationDelay: `${after + 0.2}s` }}>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copy}
            className="rounded-full bg-[#F26A21] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(242,106,33,0.3)] transition hover:bg-[#D4521A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C]"
          >
            {copied ? t("Kopiert", "Copied") : t("Text kopieren", "Copy text")}
          </button>
          <button type="button" onClick={download} className="rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]">
            {t("Herunterladen", "Download")}
          </button>
          <button type="button" onClick={onEdit} className="rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]">
            {t("Weiter verfeinern", "Keep refining")}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-[#6B3B24]">
            {t(`${stats.ingredients} Zutaten · ${stats.links} Verbindungen · ${stats.inProject} in der Rede`, `${stats.ingredients} ingredients · ${stats.links} links · ${stats.inProject} in the statement`)}
          </span>
          <button
            type="button"
            onClick={onRecall}
            className="rounded-full bg-[#1C120C] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#3A1D12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
          >
            C · {t("Nachkochen (Active Recall)", "Re-cook (active recall)")}
          </button>
        </div>
      </div>
      <p className="nl-later mt-2 text-xs leading-5 text-[#3A1D12]/60" style={{ animationDelay: `${after + 0.3}s` }}>
        {t(`${PRODUCTS[type][0]} mitbringen in die nächste Stunde: Dein Lenguini-Tutor gibt dir Feedback zur Sprache – und du hältst sie im Situation Room.`, "Bring your opening statement to your next lesson: your Lenguini tutor gives you feedback on the language – and you deliver it in the Situation Room.")} {recallNote}
      </p>
    </div>
  );
}
