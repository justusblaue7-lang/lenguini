"use client";

import { COURSES, PRODUCTS, type Dish } from "@/lib/neurolini/dishes";
import { LANGS, type Text } from "@/lib/neurolini/lang";
import { useT } from "@/lib/i18n";
import { BOOK_CSS, BOOK_THEME, BookArt } from "./BookArt";

/*
 * Das Regal: vier gestaltete Kochbücher, je eines pro Figur und Geschichte. Es ist zugleich die
 * Speisekarte (welches Gericht kommt in den Topf?) und das Kochbuch selbst: Wer serviert hat, findet
 * das eigene Produkt in diesem Buch (components/neurolini/ProductScene.tsx); dann trägt es ein Lesezeichen.
 */

const WOOD = "linear-gradient(180deg, #C9773F 0%, #A9592A 55%, #8F3A1F 100%)";

export function Cookbooks({
  dishes,
  current,
  progress,
  onChoose,
}: {
  dishes: Dish[];
  current: string;
  /** Stand je Gericht: „6 Zutaten“ oder „Serviert“. */
  progress: (d: Dish) => { label: string; served: boolean } | null;
  onChoose: (id: string) => void;
}) {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  return (
    <section aria-label={t("Kochbücher", "Cookbooks")}>
      <style>{BOOK_CSS}</style>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">{t(`Das Regal ${LANGS[dishes[0].lang].inLang[0]} – wessen Geschichte kochst du?`, `The shelf ${LANGS[dishes[0].lang].inLang[1]} – whose story are you cooking?`)}</div>
        <div className="text-xs font-semibold text-[#6B3B24]">{t("von einfach → bis anspruchsvoll", "from simple → to demanding")}</div>
      </div>
      <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:overflow-visible sm:px-0">
        <ul className="grid min-w-[46rem] grid-cols-4 sm:min-w-0">
          {dishes.map((d) => {
            const on = d.id === current;
            const prog = progress(d);
            const theme = BOOK_THEME[d.id];
            return (
              <li key={d.id} className="flex flex-col">
                <button type="button" onClick={() => onChoose(d.id)} aria-pressed={on} className="group block w-full text-left focus-visible:outline-none">
                  {/* Das Buch steht auf dem Brett */}
                  <div className="relative px-2.5 pt-3 sm:px-4 lg:px-6">
                    <div
                      className={`relative aspect-[11/15] w-full origin-bottom rounded-r-[0.45rem] rounded-l-[0.2rem] transition duration-300 ease-out group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-[#F26A21] ${
                        on
                          ? "-translate-y-2 shadow-[0_22px_34px_rgba(60,28,12,0.42),0_0_0_3px_rgba(242,106,33,0.85)]"
                          : "shadow-[0_12px_20px_rgba(60,28,12,0.28)] group-hover:-translate-y-1.5 group-hover:-rotate-1 group-hover:shadow-[0_18px_28px_rgba(60,28,12,0.36)]"
                      }`}
                      style={{ background: theme.bg }}
                    >
                      {/* Buchblock rechts */}
                      <span aria-hidden="true" className="absolute -right-[5px] bottom-[3px] top-[3px] w-[5px] rounded-r-[2px] bg-[repeating-linear-gradient(180deg,#FFF8EE_0,#FFF8EE_1px,#E3CDB0_1px,#E3CDB0_2px)]" />
                      <div className="absolute inset-0 overflow-hidden rounded-r-[0.45rem] rounded-l-[0.2rem]">
                        <BookArt id={d.id} uid={`shelf-${d.id}`} className="absolute inset-0 h-full w-full" />
                        {/* Schrift des Umschlags */}
                        <div lang={d.lang} className={`absolute inset-x-0 top-0 ${d.id === "friendship" ? "px-[10%] pt-[32%]" : "px-[11%] pt-[10%]"}`}>
                          <div className="text-[0.58rem] font-bold uppercase tracking-[0.2em] sm:text-[0.62rem]" style={{ color: theme.sub }}>
                            {d.who}
                          </div>
                          <div className={`mt-1 font-serif font-semibold leading-[1.12] tracking-[-0.01em] ${d.id === "friendship" ? "text-[0.92rem] sm:text-[1.02rem] lg:text-[1.12rem]" : "text-[1rem] sm:text-[1.08rem] lg:text-[1.2rem]"} `} style={{ color: theme.ink }}>
                            {d.project.title}
                          </div>
                        </div>
                        {/* Falz am Rücken */}
                        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[7%] bg-[linear-gradient(90deg,rgba(0,0,0,0.26),rgba(0,0,0,0.04)_55%,rgba(255,255,255,0.14)_78%,rgba(0,0,0,0.12))]" />
                      </div>
                      {/* Lesezeichen: Hier steckt dein fertiges Produkt */}
                      {prog?.served && (
                        <span aria-hidden="true" className="absolute -bottom-[10px] right-[14%] h-9 w-4 [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]" style={{ background: "#F26A21" }} />
                      )}
                    </div>
                  </div>
                  {/* Das Regalbrett läuft durch */}
                  <div aria-hidden="true" className="relative z-10 h-[11px] shadow-[0_8px_12px_rgba(60,28,12,0.22)]" style={{ background: WOOD }} />
                  <div className="px-2.5 pt-3 sm:px-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-start gap-1.5">
                        <span className="shrink-0 rounded-full bg-[#1C120C] px-2 py-0.5 text-[0.6rem] font-bold text-white">{d.cefr}</span>
                        <span className="pt-0.5 text-[0.58rem] font-semibold uppercase leading-[1.35] tracking-[0.14em] text-[#8F3A1F]/60">
                          {tt(COURSES[d.level])} · {tt(PRODUCTS[d.project.product])}
                        </span>
                      </span>
                      {prog && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.6rem] font-bold ${prog.served ? "bg-[#F26A21] text-white" : "bg-[#F26A21]/12 text-[#D85A21]"}`}>{prog.label}</span>}
                    </div>
                    <div className={`mt-1 font-serif text-lg leading-snug ${on ? "text-[#D85A21]" : "text-[#1C120C]"}`}>
                      <span lang={d.lang}>{d.word}</span> <span className="text-sm text-[#6B3B24]/70">· {tt(d.gloss)}</span>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-[#6B3B24]">{tt(d.teaser)}</p>
                    <p lang={d.lang} className="mt-1.5 text-[0.7rem] font-semibold leading-4 text-[#D85A21]">
                      {d.focus}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
