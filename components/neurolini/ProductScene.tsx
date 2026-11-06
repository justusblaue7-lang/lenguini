"use client";

import { useState, type ReactNode } from "react";
import { analyse, markWords, sentences } from "@/lib/neurolini/kitchen";
import { PRODUCTS, type Dish } from "@/lib/neurolini/dishes";
import { HANDS } from "@/lib/neurolini/hands";
import { LANGS, VOICE } from "@/lib/neurolini/lang";
import type { Work } from "@/lib/neurolini/store";
import { useT } from "@/lib/i18n";
import { BOOK_CSS, BOOK_THEME, BookArt } from "./BookArt";

/*
 * B fertig: Das Kochbuch schlägt sich auf. Links die Seite der Figur – ihre Geschichte und die
 * eigenen Zutaten –, rechts der eigene Text, Satz für Satz, in der Handschrift der Figur und auf
 * ihrem Papier: Milas Rezeptkarte mit Flecken, Tariqs Luftpostbrief, Aylins Schulheft, Neles Seite
 * bei Kerzenlicht. Die eigenen Zutaten sind im Text markiert. Ein fertiges Produkt, das bleibt
 * (kopieren, herunterladen, zur nächsten Stunde mitbringen).
 */

const START = 0.9;
const GAP = 0.3;

/** Das Papier der rechten Seite. */
function Paper({ id, label, date, title, children }: { id: string; label: string; date: string; title: string; children: ReactNode }) {
  if (id === "home")
    return (
      <div className="relative flex h-full flex-col bg-[#FFFBF2] p-5 sm:p-8">
        <span aria-hidden="true" className="pointer-events-none absolute right-6 top-24 h-28 w-28 rounded-full border-[6px] border-[#C98B4A]/10" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-16 left-5 h-16 w-20 rounded-[50%] bg-[#E9B57F]/15 blur-[2px]" />
        <div className="relative -mx-5 -mt-5 mb-5 bg-[#F26A21] px-5 py-3 text-white sm:-mx-8 sm:-mt-8 sm:px-8">
          <div className="text-[0.6rem] font-bold uppercase tracking-[0.24em] text-white/80">{label}</div>
          <div className="mt-0.5 font-serif text-lg font-semibold leading-tight sm:text-xl">{title}</div>
        </div>
        <div className="relative flex-1">{children}</div>
        <div className="relative mt-5 text-right text-xs italic text-[#8F3A1F]/70">{date}</div>
      </div>
    );
  if (id === "friendship")
    return (
      <div className="relative h-full p-[9px]" style={{ background: "repeating-linear-gradient(135deg, #2A1810 0 14px, #FFF1E2 14px 22px, #F26A21 22px 36px, #FFF1E2 36px 44px)" }}>
        <div className="relative flex h-full flex-col bg-[#FFFDF7] p-5 sm:p-7" style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 31px, rgba(143,58,31,0.1) 31px, rgba(143,58,31,0.1) 32px)" }}>
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <div className="text-[0.6rem] font-bold uppercase tracking-[0.24em] text-[#8F3A1F]/75">{label}</div>
              <div className="mt-0.5 text-xs italic text-[#6B3B24]">{date}</div>
            </div>
            <div aria-hidden="true" className="relative h-14 w-12 shrink-0 rotate-3 border-2 border-dotted border-[#8F3A1F]/60 bg-[#FFF1E2] p-1">
              <svg viewBox="0 0 36 44" className="h-full w-full">
                <path d="M6 12c6 2 10 7 10 13M30 12c-6 2-10 7-10 13M6 30c4-2 7-3 12-3s8 1 12 3" fill="none" stroke="#2A1810" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
              <span className="absolute -left-5 top-1 h-10 w-10 rounded-full border border-[#8F3A1F]/50" />
            </div>
          </div>
          <div className="flex-1">{children}</div>
        </div>
      </div>
    );
  if (id === "courage")
    return (
      <div className="relative flex h-full flex-col bg-[#FFFDF8] py-5 pl-10 pr-5 sm:py-7 sm:pl-14 sm:pr-7" style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 31px, rgba(42,24,16,0.1) 31px, rgba(42,24,16,0.1) 32px)" }}>
        <span aria-hidden="true" className="absolute inset-y-0 left-7 w-px bg-[#D85A21]/55 sm:left-10" />
        {[18, 50, 82].map((top) => (
          <span key={top} aria-hidden="true" className="absolute left-2.5 h-3 w-3 rounded-full bg-[#2A1810]/80 shadow-inner sm:left-3.5" style={{ top: `${top}%` }} />
        ))}
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <div className="text-[0.6rem] font-bold uppercase tracking-[0.24em] text-[#8F3A1F]/75">{label}</div>
          <div className="text-xs italic text-[#6B3B24]">{date}</div>
        </div>
        <div className="flex-1">{children}</div>
      </div>
    );
  return (
    <div className="relative flex h-full flex-col bg-[#F7E4C6] p-5 sm:p-8" style={{ backgroundImage: "radial-gradient(ellipse at 12% 8%, rgba(255,214,160,0.75), transparent 45%), radial-gradient(ellipse at 100% 100%, rgba(94,42,20,0.22), transparent 55%)" }}>
      <div className="relative mb-3 flex items-baseline justify-between gap-3">
        <div className="text-[0.6rem] font-bold uppercase tracking-[0.24em] text-[#5E2A14]/80">{label}</div>
        <div className="text-xs italic text-[#5E2A14]/80">{date}</div>
      </div>
      <div className="relative flex-1">{children}</div>
    </div>
  );
}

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
  const lang = dish.lang;
  const theme = BOOK_THEME[dish.id];
  const hand = HANDS[dish.id];
  const type = dish.project.product;
  const label = VOICE[lang].paper[type];

  const paragraphs = work.project
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => sentences(p));
  // Laufende Nummer jedes Satzes, damit sie nacheinander erscheinen
  const offsets = paragraphs.map((_, k) => paragraphs.slice(0, k).reduce((sum, para) => sum + para.length, 0));
  // Das Produkt steht ganz in der Kochsprache – auch das Datum
  const date = work.served ? new Date(work.served).toLocaleDateString(LANGS[lang].locale, { day: "numeric", month: "long", year: "numeric" }) : "";
  const total = paragraphs.flat().length;
  const after = START + total * GAP + 0.4;
  const used = new Set(analyse(work.project, work.ingredients, lang).used);

  const fileText = `${dish.project.title}\n${dish.who} · ${date}\n\n${work.project.trim()}\n\n— Neurolini · ${dish.word}`;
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

  return (
    <div className="nl-serve overflow-hidden rounded-[1.5rem] border border-[#8F3A1F]/12 bg-[radial-gradient(circle_at_50%_0%,#FDE3C8_0%,#FFFBF4_60%)] px-3 py-6 shadow-[0_18px_44px_rgba(80,45,24,0.08)] sm:px-8 sm:py-9">
      <style>{`
        ${BOOK_CSS}
        .nl-book { perspective: 1800px; }
        .nl-cover { transform-origin: 100% 50%; animation: nlOpen 1s .1s cubic-bezier(.25,.8,.3,1) both; backface-visibility: hidden; }
        @keyframes nlOpen { from { transform: rotateY(62deg); opacity: .4; } to { transform: rotateY(0); opacity: 1; } }
        .nl-page { animation: nlPage .7s .35s ease both; }
        @keyframes nlPage { from { opacity: 0; transform: translateX(-14px); } to { opacity: 1; transform: none; } }
        .nl-ink { opacity: 0; animation: nlInk .7s ease forwards; }
        @keyframes nlInk { to { opacity: 1; } }
        .nl-later { opacity: 0; animation: nlInk .6s ease forwards; }
        @media (max-width: 767px) { .nl-cover { transform-origin: 50% 0; animation-name: nlOpenDown; } @keyframes nlOpenDown { from { transform: rotateX(-40deg); opacity: .4; } to { transform: none; opacity: 1; } } }
        [data-motion="reduce"] .nl-cover, [data-motion="reduce"] .nl-page { animation: none; }
        [data-motion="reduce"] .nl-ink, [data-motion="reduce"] .nl-later { animation: none; opacity: 1; }
      `}</style>

      {/* Das aufgeschlagene Kochbuch */}
      <article lang={lang} className="nl-book mx-auto max-w-5xl">
        <div className="relative grid overflow-hidden rounded-[0.6rem] shadow-[0_30px_60px_rgba(60,28,12,0.3),0_0_0_1px_rgba(60,28,12,0.12)] md:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
          {/* Links: die Seite der Figur */}
          <div className="nl-cover relative overflow-hidden" style={{ background: theme.bg }}>
            <div className="relative aspect-[11/8] w-full overflow-hidden md:aspect-[11/9]">
              <BookArt id={dish.id} uid={`open-${dish.id}`} crop className="absolute inset-0 h-full w-full" />
            </div>
            <div className={`relative p-5 sm:p-7 ${dish.id === "friendship" ? "bg-[#FFF8EE]" : ""}`}>
              <div className="text-[0.62rem] font-bold uppercase tracking-[0.22em]" style={{ color: dish.id === "friendship" ? "#8F3A1F" : theme.sub }}>
                {dish.who}
              </div>
              <h4 className="mt-1 font-serif text-[1.55rem] font-semibold leading-[1.15] sm:text-[1.8rem]" style={{ color: dish.id === "friendship" ? "#2A1810" : theme.ink }}>
                {dish.project.title}
              </h4>
              <p className="mt-3 font-serif text-[0.95rem] italic leading-relaxed" style={{ color: dish.id === "friendship" ? "#4A2A18" : theme.ink, opacity: 0.88 }}>
                {dish.project.setting}
              </p>
              <div className="mt-5 text-[0.6rem] font-bold uppercase tracking-[0.22em]" style={{ color: dish.id === "friendship" ? "#8F3A1F" : theme.sub }}>
                {VOICE[lang].ingredients}
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {work.ingredients.map((w, i) => (
                  <li
                    key={w}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${used.has(i) ? "bg-[#F26A21] text-white" : "border"}`}
                    style={used.has(i) ? undefined : { borderColor: dish.id === "friendship" ? "rgba(143,58,31,0.35)" : `${theme.sub}66`, color: dish.id === "friendship" ? "#6B3B24" : theme.sub }}
                  >
                    {w}
                  </li>
                ))}
              </ul>
            </div>
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-10 bg-[linear-gradient(90deg,transparent,rgba(0,0,0,0.2))] md:block" />
          </div>

          {/* Rechts: dein Text */}
          <div className="nl-page relative min-h-[22rem]">
            <Paper id={dish.id} label={label} date={date} title={dish.project.title}>
              <div className={`space-y-4 ${hand.font} ${hand.size} ${dish.id === "democracy" ? "text-[#3A1608]" : "text-[#2A1810]"}`}>
                {paragraphs.map((para, k) => (
                  <p key={k}>
                    {para.map((sentence, j) => {
                      const delay = START + (offsets[k] + j) * GAP;
                      return (
                        <span key={j} className="nl-ink" style={{ animationDelay: `${delay}s` }}>
                          {markWords(sentence, work.ingredients, lang).map((part, m) =>
                            part.hit ? (
                              <mark key={m} className="text-inherit [background:linear-gradient(transparent_60%,rgba(242,106,33,0.34)_60%)]">
                                {part.text}
                              </mark>
                            ) : (
                              <span key={m}>{part.text}</span>
                            ),
                          )}{" "}
                        </span>
                      );
                    })}
                  </p>
                ))}
              </div>
            </Paper>
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 hidden w-8 bg-[linear-gradient(270deg,transparent,rgba(0,0,0,0.13))] md:block" />
          </div>
        </div>
      </article>

      <div className="nl-later mx-auto mt-6 max-w-3xl" style={{ animationDelay: `${after + 0.2}s` }}>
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
          {t(`${t(PRODUCTS[type][0], PRODUCTS[type][1])} mitbringen in die nächste Stunde: Dein Lenguini-Tutor gibt dir Feedback zur Sprache.`, `Bring your ${t(PRODUCTS[type][0], PRODUCTS[type][1]).toLowerCase()} to your next lesson: your Lenguini tutor gives you feedback on the language.`)}
        </p>

        {/* Was im Netz passiert ist */}
        <div className="mt-6 rounded-[1.25rem] border border-[#8F3A1F]/12 bg-[#FFFBF4] p-5">
          <div className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">{t("Dein Netz", "Your network")}</div>
          <div className="mx-auto mt-2 max-w-xl">{net}</div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
            {[
              [stats.ingredients, t("Zutaten", "ingredients")],
              [stats.links, t("Verbindungen", "links")],
              [stats.inProject, t("im Projekt", "in the project")],
              [stats.pruned, t("verblasst", "faded")],
            ].map(([v, name]) => (
              <div key={String(name)} className="rounded-xl bg-white p-3">
                <div className="text-2xl font-bold text-[#1C120C]">{v}</div>
                <div className="text-xs text-[#6B3B24]">{name}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm leading-6 text-[#3A1D12]/85">
            {stats.pruned > 0
              ? stats.pruned === 1
                ? t("Eine Zutat hast du nie mit anderen verbunden – sie verblasst. Was im Projekt steckt, bleibt.", "You never linked one ingredient with others – it fades. What's in the project stays.")
                : t(`${stats.pruned} Zutaten hast du nie mit anderen verbunden – sie verblassen. Was im Projekt steckt, bleibt.`, `You never linked ${stats.pruned} ingredients with others – they fade. What's in the project stays.`)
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
