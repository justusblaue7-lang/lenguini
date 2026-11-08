"use client";

import { useState, type ReactNode } from "react";
import { analyse, markWords, sentences } from "@/lib/neurolini/kitchen";
import { PRODUCTS, type Dish, type Product } from "@/lib/neurolini/dishes";
import { HANDS } from "@/lib/neurolini/hands";
import { LANGS, VOICE } from "@/lib/neurolini/lang";
import type { Work } from "@/lib/neurolini/store";
import { useT } from "@/lib/i18n";
import { BOOK_CSS, BOOK_THEME, BookArt } from "./BookArt";

/*
 * B fertig: Das Kochbuch schlägt sich auf. Links die Seite der Figur – ihre Geschichte und die
 * eigenen Zutaten –, rechts der eigene Text, Satz für Satz, in der Handschrift der Figur und auf dem
 * passenden Papier: Brief, Tagebuch, Post, Rede, Kurzgeschichte, Postkarte (Neles Seite bei Kerzenlicht). Die eigenen Zutaten sind im Text markiert. Ein fertiges Produkt, das bleibt
 * (kopieren, herunterladen, zur nächsten Stunde mitbringen).
 */

const START = 0.9;
const GAP = 0.3;

const LINED = "repeating-linear-gradient(to bottom, transparent 0, transparent 31px, rgba(143,58,31,0.1) 31px, rgba(143,58,31,0.1) 32px)";

/** Kopfzeile jeder Seite: was es ist, und wann. */
function Head({ label, date, dark = false }: { label: string; date: string; dark?: boolean }) {
  return (
    <div className="relative mb-3 flex items-baseline justify-between gap-3">
      <div className={`text-[0.6rem] font-bold uppercase tracking-[0.24em] ${dark ? "text-[#5E2A14]/80" : "text-[#8F3A1F]/75"}`}>{label}</div>
      <div className={`text-xs italic ${dark ? "text-[#5E2A14]/80" : "text-[#6B3B24]"}`}>{date}</div>
    </div>
  );
}

/** Das Papier der rechten Seite – je nach Produkt: Brief, Tagebuch, Post, Rede, Kurzgeschichte, Postkarte. */
function Paper({ id, product, label, date, title, who, children }: { id: string; product: Product; label: string; date: string; title: string; who: string; children: ReactNode }) {
  // Neles Tagebuch bei Kerzenlicht
  if (id === "democracy")
    return (
      <div className="relative flex h-full flex-col bg-[#F7E4C6] p-5 sm:p-8" style={{ backgroundImage: "radial-gradient(ellipse at 12% 8%, rgba(255,214,160,0.75), transparent 45%), radial-gradient(ellipse at 100% 100%, rgba(94,42,20,0.22), transparent 55%)" }}>
        <Head label={label} date={date} dark />
        <div className="relative flex-1">{children}</div>
      </div>
    );
  if (product === "diary")
    return (
      <div className="relative flex h-full flex-col bg-[#FFFDF8] py-5 pl-10 pr-5 sm:py-7 sm:pl-14 sm:pr-7" style={{ backgroundImage: LINED }}>
        <span aria-hidden="true" className="absolute inset-y-0 left-7 w-px bg-[#D85A21]/55 sm:left-10" />
        {[18, 50, 82].map((top) => (
          <span key={top} aria-hidden="true" className="absolute left-2.5 h-3 w-3 rounded-full bg-[#2A1810]/80 shadow-inner sm:left-3.5" style={{ top: `${top}%` }} />
        ))}
        <Head label={label} date={date} />
        <div className="flex-1">{children}</div>
      </div>
    );
  if (product === "post")
    return (
      <div className="flex h-full items-start justify-center bg-[#FDE3C8]/60 p-4 sm:p-7">
        <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-[0_12px_30px_rgba(80,45,24,0.14)] sm:p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-full bg-[linear-gradient(135deg,#F26A21,#F9C89A)]" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#1C120C]">@{who.split(",")[0].toLowerCase()}</div>
              <div className="text-xs text-[#6B3B24]">{date}</div>
            </div>
          </div>
          {children}
          <div aria-hidden="true" className="mt-4 flex gap-5 border-t border-[#8F3A1F]/10 pt-3 text-[#8F3A1F]/70">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
            </svg>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M5 5h14v10H10l-4 3v-3H5z" />
            </svg>
          </div>
        </div>
      </div>
    );
  if (product === "speech")
    return (
      <div className="relative flex h-full flex-col bg-[#FFFDF8] py-6 pl-8 pr-5 sm:py-8 sm:pl-11 sm:pr-8">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2 bg-[#F26A21]" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="text-[0.6rem] font-bold uppercase tracking-[0.24em] text-[#8F3A1F]/75">{label}</div>
          <span className="rounded-full bg-[#1C120C] px-2.5 py-0.5 text-[0.65rem] font-bold text-white">3:00</span>
        </div>
        <div className="mb-4 font-serif text-xl font-semibold leading-tight text-[#1C120C]">{title}</div>
        <div className="flex-1">{children}</div>
      </div>
    );
  if (product === "story")
    return (
      <div className="relative flex h-full flex-col bg-[#FFFBF2] px-6 py-7 sm:px-10 sm:py-9">
        <div className="text-center text-[0.6rem] font-bold uppercase tracking-[0.3em] text-[#8F3A1F]/70">{label}</div>
        <div className="mt-2 text-center font-serif text-2xl font-semibold text-[#1C120C]">{title}</div>
        <div aria-hidden="true" className="mb-5 mt-2 text-center text-[#F26A21]">✦</div>
        <div className="flex-1">{children}</div>
      </div>
    );
  if (product === "postcard")
    return (
      <div className="flex h-full items-start justify-center bg-[#FDE3C8]/50 p-4 sm:p-7">
        <div className="relative grid w-full gap-4 rounded-md bg-[#FFFBF2] p-5 shadow-[0_12px_30px_rgba(80,45,24,0.16)] sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] sm:p-6">
          <div className="sm:border-r sm:border-[#8F3A1F]/20 sm:pr-5">{children}</div>
          <div className="relative min-h-[8rem]">
            <div aria-hidden="true" className="ml-auto h-16 w-14 rotate-3 border-2 border-dotted border-[#8F3A1F]/60 bg-[#F26A21]/80 p-1.5">
              <svg viewBox="0 0 40 48" className="h-full w-full">
                <circle cx="20" cy="18" r="7" fill="#FFF1E2" />
                <path d="M2 40c6-4 12-4 18 0s12 4 18 0" fill="none" stroke="#FFF1E2" strokeWidth="2.4" />
              </svg>
            </div>
            <span aria-hidden="true" className="absolute right-10 top-4 h-12 w-12 rounded-full border border-[#8F3A1F]/40" />
            <div className="mt-5 space-y-5" aria-hidden="true">
              {[0, 1, 2].map((k) => (
                <div key={k} className="h-px bg-[#8F3A1F]/30" />
              ))}
            </div>
            <div className="mt-3 text-right text-xs italic text-[#6B3B24]">{date}</div>
          </div>
        </div>
      </div>
    );
  // Brief
  return (
    <div className="relative flex h-full flex-col bg-[#FFFDF7] p-5 sm:p-8" style={{ backgroundImage: LINED }}>
      <Head label={label} date={date} />
      <div className="flex-1">{children}</div>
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
            <div className="relative p-5 sm:p-7">
              <div className="text-[0.62rem] font-bold uppercase tracking-[0.22em]" style={{ color: theme.sub }}>
                {dish.who}
              </div>
              <h4 className="mt-1 font-serif text-[1.55rem] font-semibold leading-[1.15] sm:text-[1.8rem]" style={{ color: theme.ink }}>
                {dish.book}
              </h4>
              <p className="mt-3 font-serif text-[0.95rem] italic leading-relaxed" style={{ color: theme.ink, opacity: 0.88 }}>
                {dish.project.setting}
              </p>
              <div className="mt-5 text-[0.6rem] font-bold uppercase tracking-[0.22em]" style={{ color: theme.sub }}>
                {VOICE[lang].ingredients}
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {work.ingredients.map((w, i) => (
                  <li
                    key={w}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${used.has(i) ? "text-white" : "border"}`}
                    style={used.has(i) ? { background: theme.bg === "#F26A21" ? "#2A1810" : "#F26A21" } : { borderColor: `${theme.sub}66`, color: theme.sub }}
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
            <Paper id={dish.id} product={type} label={label} date={date} title={dish.project.title} who={dish.who}>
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
