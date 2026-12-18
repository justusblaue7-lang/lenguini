"use client";

import { useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { BERUFE, berufById } from "@/lib/situation-rooms/berufe-liste";
import {
  DIRS,
  INTERESTS,
  PLACES,
  SAETZE,
  SOCIAL,
  START,
  STEP,
  berufenetUrl,
  dauer,
  dirIndex,
  freshKompass,
  kurzWege,
  loadKompass,
  pick,
  saveKompass,
  type Beruf,
  type InterestId,
  type Kluft,
  type KompassStand,
  type SocialId,
  type Treffer,
  type WegFilter,
} from "@/lib/situation-rooms/berufe";
import { NAMEN } from "@/lib/situation-rooms/berufe-namen";
import { TOP, kompassFaceOf, treffer } from "@/lib/situation-rooms/berufskompass";
import type { KompassFace } from "@/lib/situation-rooms/kompass-face";
import { fillRoom, trRoom } from "@/lib/situation-rooms/room-i18n";
import { TARGET_LANGS, type TargetLang } from "@/lib/situation-rooms/vocab";
import { GermanToggle, TaskLang } from "./task-lang-ui";

/**
 * Berufskompass (Raum A, Berufs-Atelier) mit eigener Oberfläche: links die Interessen, in der Mitte
 * Lenguini auf dem Zifferblatt und darunter die Top 5, rechts der gewählte Beruf – was man dort tut,
 * ob es zu einem passt, wie man hinkommt, ein paar Wörter und Satzanfänge zum Nachdenken. Alles auf
 * einen Blick; auf dem Handy dieselben drei Schritte nacheinander. Texte in der Raumsprache („Auf
 * Deutsch“ blendet alles auf Deutsch ein), gespeichert nur im Browser.
 *
 * Bewusst nicht dabei: Prozentwerte, Statistiken, Weiterbildung, Vergleiche. Die festen Nummern
 * (Nr. 1–60) sind Ankerpunkte für Aufgaben.
 */

/** Was der Kompass im Raum bewegt (RoomViewer reicht es an die Engine weiter) */
export interface KompassApi {
  /** Zifferblatt neu malen, Nadel ausrichten (Grad ab Norden, null = keine klare Richtung) */
  face(face: KompassFace, needle: number | null): void;
  /** Lenguinis Arbeitskleidung (null = er selbst) */
  outfit(k: Kluft | null): void;
  /** Lenguini weiterdrehen (Bogenmaß, positiv = gegen den Uhrzeigersinn von oben) */
  turn(delta: number): void;
  /** Lenguini wieder nach vorn drehen */
  front(): void;
  /** Lenguini winkt (neue Arbeitskleidung) */
  wave(): void;
}

/** Achteck mit Nadel – wie der Knopf in der Kopfzeile */
const COMPASS_PATH = "M8.3 3.5h7.4l4.8 4.8v7.4l-4.8 4.8H8.3l-4.8-4.8V8.3zM15.6 8.4l-2.2 5-5 2.2 2.2-5z";

const PAPER = "bg-[#FFFBF6]";
const LINE = "border-[#1C120C]/12";
const BTN = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#1C120C]/14 bg-white px-3 text-[0.82rem] font-semibold text-[#1C120C] transition-colors hover:border-[#1C120C]/30 hover:bg-[#FBF7F1]";
const BTN_GO = "inline-flex h-10 items-center justify-center gap-1.5 rounded-[2px] border border-[#C65220] bg-[#F26A21] px-4 text-[0.86rem] font-semibold text-white hover:bg-[#C65220]";
const LABEL = "text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#1C120C]/55";
const chip = (on: boolean) =>
  `rounded-[2px] border px-2.5 py-1.5 text-left text-[0.8rem] font-medium leading-snug transition-colors ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/14 bg-white text-[#1C120C] hover:border-[#1C120C]/40"}`;
const seg = (on: boolean) =>
  `h-8 flex-1 rounded-[2px] border px-1.5 text-[0.76rem] font-semibold leading-none transition-colors ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/14 bg-white text-[#1C120C] hover:border-[#1C120C]/35"}`;

const LOCALE: Record<TargetLang, string> = { de: "de-DE", en: "en-GB", es: "es-ES", fr: "fr-FR" };
function oder(lang: TargetLang, items: string[]) {
  try {
    return new Intl.ListFormat(LOCALE[lang], { style: "long", type: "disjunction" }).format(items);
  } catch {
    return items.join(" / ");
  }
}
const nameOf = (id: string, lang: TargetLang) => (NAMEN[id] ? pick(NAMEN[id], lang) : id);
const INTEREST = Object.fromEntries(INTERESTS.map((i) => [i.id, i])) as Record<InterestId, (typeof INTERESTS)[number]>;
const SOCIAL_BY = Object.fromEntries(SOCIAL.map((i) => [i.id, i])) as Record<SocialId, (typeof SOCIAL)[number]>;
const PLACE_BY = Object.fromEntries(PLACES.map((i) => [i.id, i]));
const BY_NR = [...BERUFE].sort((a, b) => a.nr - b.nr);

/** nur ohne Studium, nur mit Studium oder beides */
const artOf = (b: Beruf): "a" | "s" | "as" => {
  const a = b.wege.some((w) => w.t === "a");
  const s = b.wege.some((w) => w.t === "s");
  return a && s ? "as" : a ? "a" : "s";
};

function speak(text: string, lang: TargetLang) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = TARGET_LANGS.find((l) => l.id === lang)?.speech ?? "en-GB";
    u.rate = 0.9;
    synth.speak(u);
  } catch {
    // keine Sprachausgabe verfügbar
  }
}

/** Breiter Bildschirm (drei Spalten) bzw. Handy quer – wie die Varianten roomy und flat */
const ROOMY = "(min-width: 1024px) and (min-height: 520.02px)";
const FLAT = "(max-height: 520px)";
function useMedia(q: string, fallback: boolean) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(q);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(q).matches,
    () => fallback,
  );
}

type T = (de: string, en: string) => string;
type TV = (de: string, en: string, vars: Record<string, string | number>) => string;
type Schritt = "interessen" | "top" | "beruf";

// ---------------------------------------------------------------------------
// Bausteine
// ---------------------------------------------------------------------------

function StepTitle({ n, children, aside }: { n: number; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] bg-[#F26A21] text-[0.78rem] font-bold text-white">{n}</span>
      <h2 className="min-w-0 flex-1 text-[1rem] font-semibold leading-tight">{children}</h2>
      {aside}
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className={`${LABEL} border-b ${LINE} pb-1.5`}>{title}</h3>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function Turn({ api, T }: { api: KompassApi; T: T }) {
  const icon = (d: string) => (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
  return (
    <div
      className={`pointer-events-auto absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 border ${LINE} ${PAPER} p-1 phone:bottom-2 phone:left-auto phone:right-2 phone:translate-x-0`}
      title={T("Ziehen: Lenguini drehen", "Drag: turn Lenguini")}
    >
      <button type="button" onClick={() => api.turn(Math.PI / 4)} aria-label={T("Gegen den Uhrzeigersinn drehen", "Turn anticlockwise")} className={`${BTN} h-8 w-9 px-0`}>
        {icon("M5.2 13.5A7 7 0 1 0 7 7.1M7 3v4.1h4.1")}
      </button>
      <button type="button" onClick={api.front} className={`${BTN} h-8 whitespace-nowrap px-2.5`}>
        {T("Von vorn", "Front")}
      </button>
      <button type="button" onClick={() => api.turn(-Math.PI / 4)} aria-label={T("Im Uhrzeigersinn drehen", "Turn clockwise")} className={`${BTN} h-8 w-9 px-0`}>
        {icon("M18.8 13.5A7 7 0 1 1 17 7.1M17 3v4.1h-4.1")}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1 · Interessen
// ---------------------------------------------------------------------------

function Interessen({ s, L, T, flip, reset, next }: { s: KompassStand; L: TargetLang; T: T; flip: (key: "fach" | "sozial", id: string) => void; reset: () => void; next?: () => void }) {
  const chosen = s.fach.length + s.sozial.length;
  return (
    <>
      <div className={`border-b ${LINE} px-5 pb-3 pt-4 phone:px-4 phone:pt-3`}>
        <StepTitle n={1}>{T("Was interessiert dich?", "What are you interested in?")}</StepTitle>
        <p className="mt-1 pl-[2.1rem] text-[0.8rem] text-[#1C120C]/60">{T("Wähle so viele, wie du magst.", "Choose as many as you like.")}</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 phone:px-4">
        {DIRS.map((d) => (
          <div key={d.id} className="mt-4">
            <p className="mb-1.5 flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.1em] text-[#1C120C]/60">
              <span className="flex h-5 min-w-5 items-center justify-center rounded-[2px] border border-[#1C120C]/25 px-1 font-serif text-[0.7rem] normal-case tracking-normal text-[#1C120C]">{pick(d.abc, L)}</span>
              {pick(d.name, L)}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {INTERESTS.filter((i) => i.dir === d.id).map((i) => {
                const on = s.fach.includes(i.id);
                return (
                  <button key={i.id} type="button" aria-pressed={on} onClick={() => flip("fach", i.id)} className={chip(on)}>
                    {pick(i.name, L)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <p className="mb-1.5 mt-6 text-[0.95rem] font-semibold">{T("Wie arbeitest du gern?", "How do you like to work?")}</p>
        <div className="grid grid-cols-2 gap-1.5">
          {SOCIAL.map((x) => {
            const on = s.sozial.includes(x.id);
            return (
              <button key={x.id} type="button" aria-pressed={on} onClick={() => flip("sozial", x.id)} className={chip(on)}>
                {pick(x.name, L)}
              </button>
            );
          })}
        </div>
      </div>
      {(chosen > 0 || next) && (
        <div className={`flex items-center gap-2 border-t ${LINE} px-5 py-3 phone:px-4 phone:py-2.5`}>
          {chosen > 0 && (
            <button type="button" onClick={reset} className={BTN}>
              {T("Neu anfangen", "Start again")}
            </button>
          )}
          {next && (
            <button type="button" onClick={next} disabled={!s.fach.length} className={`${BTN_GO} ml-auto disabled:opacity-40`}>
              {T("Weiter zu deinen Top 5", "On to your top 5")} →
            </button>
          )}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// 2 · Top 5 (und alle Berufe)
// ---------------------------------------------------------------------------

function TopFive({
  s,
  hits,
  L,
  T,
  TV,
  alle,
  setAlle,
  q,
  setQ,
  setWeg,
  choose,
  card,
}: {
  s: KompassStand;
  hits: readonly Treffer[];
  L: TargetLang;
  T: T;
  TV: TV;
  alle: boolean;
  setAlle: (v: boolean) => void;
  q: string;
  setQ: (v: string) => void;
  setWeg: (w: WegFilter) => void;
  choose: (b: Beruf) => void;
  /** in der Mitte als Karte (breiter Bildschirm) */
  card: boolean;
}) {
  const top = hits.slice(0, TOP);
  const wayText = (b: Beruf) => {
    const a = artOf(b);
    return a === "as" ? T("mit oder ohne Studium", "with or without a degree") : a === "a" ? T("ohne Studium", "without a degree") : T("mit Studium", "with a degree");
  };
  const needle = q.trim().toLowerCase();
  const found = BY_NR.filter((b) => !needle || String(b.nr) === needle || pick(b.name, L).toLowerCase().includes(needle) || pick(b.name, "de").toLowerCase().includes(needle));

  const row = (b: Beruf, rank: number | null, why: InterestId[]) => {
    const on = s.sel === b.id;
    return (
      <li key={b.id}>
        <button
          type="button"
          onClick={() => choose(b)}
          aria-current={on || undefined}
          className={`flex w-full items-center gap-3 border-t ${LINE} px-1.5 py-2 text-left transition-colors hover:bg-[#F6EFE5] ${on ? "bg-[#F6EFE5]" : ""}`}
        >
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] text-[0.82rem] font-bold ${rank === null ? `border ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/25 text-[#1C120C]/70"}` : on ? "bg-[#1C120C] text-white" : "bg-[#F26A21] text-white"}`}>
            {rank ?? b.nr}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9rem] font-semibold leading-tight">{pick(b.name, L)}</span>
            <span className="mt-0.5 block truncate text-[0.74rem] text-[#1C120C]/55">
              {wayText(b)}
              {why.length > 0 && <span className="text-[#C65220]"> · {why.slice(0, 3).map((i) => pick(INTEREST[i].name, L)).join(", ")}</span>}
            </span>
          </span>
          {rank !== null && <span className="shrink-0 text-[0.7rem] text-[#1C120C]/40">{TV("Nr. {n}", "No. {n}", { n: b.nr })}</span>}
        </button>
      </li>
    );
  };

  return (
    <>
      <div className={card ? "px-4 pt-3" : "px-5 pt-4 phone:px-4 phone:pt-3"}>
        <StepTitle
          n={2}
          aside={
            <button type="button" onClick={() => setAlle(!alle)} aria-pressed={alle} className={`${BTN} h-8 px-2.5 text-[0.76rem]`}>
              {alle ? T("Deine Top 5", "Your top 5") : TV("Alle {n} Berufe", "All {n} jobs", { n: BERUFE.length })}
            </button>
          }
        >
          {alle ? TV("Alle {n} Berufe", "All {n} jobs", { n: BERUFE.length }) : top.length && top.length < TOP ? TV("Deine Top {n}", "Your top {n}", { n: top.length }) : T("Deine Top 5", "Your top 5")}
        </StepTitle>
        {alle ? (
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={T("Beruf oder Nummer suchen", "Search job or number")}
            className="mt-2.5 block h-9 w-full rounded-[2px] border border-[#1C120C]/18 bg-white px-2.5 text-[0.88rem] outline-none placeholder:text-[#1C120C]/35 focus:border-[#1C120C]/60"
          />
        ) : (
          <div className="mt-2.5 flex gap-1" role="group" aria-label={T("Weg", "Route")}>
            {(
              [
                ["alle", T("Alle Wege", "All routes")],
                ["a", T("Ohne Studium", "Without a degree")],
                ["s", T("Mit Studium", "With a degree")],
              ] as [WegFilter, string][]
            ).map(([w, label]) => (
              <button key={w} type="button" aria-pressed={s.weg === w} onClick={() => setWeg(w)} className={seg(s.weg === w)}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3 pt-2 ${card ? "px-4" : "px-5 phone:px-4"}`}>
        {alle ? (
          <ol>{found.map((b) => row(b, null, []))}</ol>
        ) : top.length ? (
          <ol>{top.map((h, i) => row(h.b, i + 1, h.fach))}</ol>
        ) : (
          <p className="border-t border-[#1C120C]/10 px-1 py-3 text-[0.86rem] leading-snug text-[#1C120C]/65">
            {s.fach.length
              ? T("Kein Beruf passt zu dieser Auswahl. Wähle mehr Interessen oder alle Wege.", "No job matches this choice. Pick more interests or all routes.")
              : T("Wähle aus, was dich interessiert. Dann zeigt dir der Kompass deine Top 5.", "Choose what interests you. The compass then shows you your top 5.")}
          </p>
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// 3 · Beruf
// ---------------------------------------------------------------------------

function Wege({ b, L, T, narrow }: { b: Beruf; L: TargetLang; T: T; narrow: boolean }) {
  const ws = kurzWege(b);
  const node = (key: string | number, mark: "start" | "step" | "goal", head: ReactNode, body?: ReactNode) => (
    <li key={key} className={`relative pb-3 pl-5 last:pb-0 ${mark === "goal" ? "" : "border-l border-[#1C120C]/20"}`}>
      <span
        aria-hidden="true"
        className={`absolute -left-[5px] top-[4px] h-[10px] w-[10px] rounded-[1px] ${mark === "start" ? "border border-[#1C120C]/45 bg-white" : mark === "goal" ? "bg-[#F26A21]" : "bg-[#1C120C]"}`}
      />
      <p className={`text-[0.84rem] leading-tight ${mark === "goal" ? "font-semibold text-[#C65220]" : "font-semibold"}`}>{head}</p>
      {body && <p className="mt-0.5 text-[0.8rem] leading-snug text-[#1C120C]/75">{body}</p>}
    </li>
  );
  return (
    <div className={`grid gap-2.5 ${ws.length > 1 && !narrow ? "grid-cols-2" : "grid-cols-1"}`}>
      {ws.map((w) => (
        <div key={w.t} className="rounded-[2px] border border-[#1C120C]/14 bg-white">
          <p className={`border-b ${LINE} px-3 py-2 text-[0.8rem] font-bold`}>{w.t === "a" ? T("Ohne Studium", "Without a degree") : T("Mit Studium", "With a degree")}</p>
          <ol className="px-3 pb-3 pl-[1.05rem] pt-2.5">
            {node("start", "start", <span className="font-normal text-[#1C120C]/60">{T("Start", "Start")}</span>, pick(START[w.ab], L))}
            {w.s.map((st, i) => {
              const d = dauer(st, L);
              return node(
                i,
                "step",
                <>
                  {pick(STEP[st.k], L)}
                  {d && <span className="whitespace-nowrap font-normal text-[#1C120C]/55"> · {d}</span>}
                </>,
                st.n?.length ? oder(L, st.n.map((x) => nameOf(x, L))) : undefined,
              );
            })}
            {node("goal", "goal", pick(b.name, L))}
          </ol>
          {w.dual && <p className={`border-t ${LINE} px-3 py-2 text-[0.76rem] text-[#1C120C]/65`}>{T("Auch als duales Studium möglich", "Also possible as a dual degree")}</p>}
        </div>
      ))}
    </div>
  );
}

function Profil({ b, s, lang, L, T, TV, narrow }: { b: Beruf; s: KompassStand; lang: TargetLang; L: TargetLang; T: T; TV: TV; narrow: boolean }) {
  const dir = DIRS[dirIndex(b.dir)];
  const fach = (Object.entries(b.fach) as [InterestId, number][]).sort((x, y) => y[1] - x[1]).map(([id]) => id);
  const tag = (on: boolean, text: string, key: string) => (
    <span key={key} className={`rounded-[2px] border px-2 py-1 text-[0.78rem] font-medium leading-none ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/18 bg-white text-[#1C120C]"}`}>
      {text}
    </span>
  );
  // Wörter: Zielsprache groß, darunter Deutsch (wer Deutsch lernt, sieht Englisch)
  const second: TargetLang = lang === "de" ? "en" : "de";
  return (
    <>
      <p className="text-[0.76rem] text-[#1C120C]/55">
        {TV("Nr. {n}", "No. {n}", { n: b.nr })} · {pick(dir.name, L)}
      </p>
      <h2 className="mt-1 font-serif text-[1.6rem] leading-[1.12] phone:text-[1.35rem]">{pick(b.name, L)}</h2>
      <p className="mt-2 text-[0.98rem] leading-snug">{pick(b.kurz, L)}</p>

      <Block title={T("Das machst du", "What you do")}>
        <ul className="space-y-1.5">
          {b.tun.map((x, i) => (
            <li key={i} className="flex gap-2.5 text-[0.9rem] leading-snug">
              <span aria-hidden="true" className="mt-[0.42rem] h-[7px] w-[7px] shrink-0 bg-[#F26A21]" />
              {pick(x, L)}
            </li>
          ))}
        </ul>
      </Block>

      <Block title={T("So kommst du hin", "How to get there")}>
        <Wege b={b} L={L} T={T} narrow={narrow} />
      </Block>

      <Block title={T("Passt das zu dir?", "Does it suit you?")}>
        <p className="mb-1.5 text-[0.76rem] font-semibold text-[#1C120C]/60">{T("Interessen", "Interests")}</p>
        <div className="flex flex-wrap gap-1.5">{fach.map((id) => tag(s.fach.includes(id), pick(INTEREST[id].name, L), id))}</div>
        <p className="mb-1.5 mt-3 text-[0.76rem] font-semibold text-[#1C120C]/60">{T("So arbeitest du", "How you work")}</p>
        <div className="flex flex-wrap gap-1.5">{b.sozial.map((id) => tag(s.sozial.includes(id), pick(SOCIAL_BY[id].name, L), id))}</div>
        <p className="mt-3 text-[0.8rem] leading-snug">
          <span className="font-semibold text-[#1C120C]/60">{T("Arbeitsort", "Workplace")}: </span>
          {b.orte.map((o) => pick(PLACE_BY[o].name, L)).join(", ")}
        </p>
        <p className="mt-2 text-[0.74rem] text-[#1C120C]/50">{T("Dunkel: Das hast du ausgewählt.", "Dark: you chose this.")}</p>
      </Block>

      <Block title={T("Wörter", "Words")}>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          {b.wort.map((w, i) => (
            <li key={i} className="flex items-start gap-2">
              <button type="button" onClick={() => speak(pick(w, lang), lang)} aria-label={T("Anhören", "Listen")} className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border border-[#1C120C]/18 bg-white text-[#C65220] hover:border-[#1C120C]/40">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
                </svg>
              </button>
              <span className="min-w-0">
                <span lang={lang} className="block text-[0.9rem] font-semibold leading-tight">
                  {pick(w, lang)}
                </span>
                <span lang={second} className="block text-[0.76rem] leading-tight text-[#1C120C]/55">
                  {pick(w, second)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={T("Und du?", "And you?")}>
        <ul className="space-y-1.5">
          {SAETZE.map((x, i) => (
            <li key={i} className={`border-l-2 border-[#F26A21] bg-white px-3 py-2 text-[0.88rem] leading-snug`}>
              {pick(x, L)}
            </li>
          ))}
        </ul>
      </Block>

      <p className="mt-5 text-[0.72rem] leading-snug text-[#1C120C]/45">
        {T("Quelle", "Source")}:{" "}
        <a href={berufenetUrl(b.bnet)} target="_blank" rel="noreferrer" className="underline decoration-[#1C120C]/25 underline-offset-2 hover:text-[#1C120C]">
          BERUFENET
        </a>{" "}
        · {T("Bundesagentur für Arbeit", "German Federal Employment Agency")}
      </p>
    </>
  );
}

function BerufSpalte({ sel, s, lang, L, T, TV, narrow, back }: { sel: Beruf | null; s: KompassStand; lang: TargetLang; L: TargetLang; T: T; TV: TV; narrow: boolean; back?: () => void }) {
  return (
    <>
      <div className={`border-b ${LINE} px-5 pb-3 pt-4 phone:px-4 phone:pt-3`}>
        <StepTitle n={3}>{T("Der Beruf", "The job")}</StepTitle>
      </div>
      <div key={sel?.id ?? "leer"} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 pt-4 phone:px-4">
        {sel ? (
          <Profil b={sel} s={s} lang={lang} L={L} T={T} TV={TV} narrow={narrow} />
        ) : (
          <p className="text-[0.9rem] leading-snug text-[#1C120C]/65">{T("Wähle einen Beruf aus deinen Top 5.", "Choose a job from your top 5.")}</p>
        )}
      </div>
      {back && (
        <div className={`border-t ${LINE} px-4 py-2.5`}>
          <button type="button" onClick={back} className={BTN}>
            ← {T("Zurück zu deinen Top 5", "Back to your top 5")}
          </button>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Der Berufskompass
// ---------------------------------------------------------------------------

export function Berufskompass({ lang, api, onClose }: { lang: TargetLang; api: KompassApi; onClose(): void }) {
  const { german } = useContext(TaskLang);
  const L: TargetLang = german ? "de" : lang;
  const T: T = (de, en) => trRoom(L, de, en);
  const TV: TV = (de, en, vars) => fillRoom(trRoom(L, de, en), vars);
  const roomy = useMedia(ROOMY, true);
  const flat = useMedia(FLAT, false);

  const [s, setS] = useState<KompassStand>(() => loadKompass());
  const [step, setStep] = useState<Schritt>(() => {
    const x = loadKompass();
    return x.sel ? "beruf" : x.fach.length ? "top" : "interessen";
  });
  const [alle, setAlle] = useState(false);
  const [q, setQ] = useState("");

  const hits = useMemo(() => treffer(s), [s]);
  const sel = berufById(s.sel);

  // im Browser speichern
  useEffect(() => saveKompass(s), [s]);
  // Zifferblatt im Raum (kurz nach dem Tippen) und Lenguinis Kleidung
  useEffect(() => {
    const id = window.setTimeout(() => {
      const k = kompassFaceOf(s, lang, hits);
      api.face(k.face, k.needle);
    }, 140);
    return () => window.clearTimeout(id);
  }, [s, lang, hits, api]);
  const kluft = sel?.kluft ?? null;
  useEffect(() => api.outfit(kluft), [kluft, api]);

  const flip = (key: "fach" | "sozial", id: string) =>
    setS((p) => {
      const arr = p[key] as readonly string[];
      return { ...p, [key]: arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id] } as KompassStand;
    });
  const setWeg = (weg: WegFilter) => setS((p) => ({ ...p, weg }));
  const choose = (b: Beruf) => {
    if (s.sel !== b.id) api.wave();
    setS((p) => ({ ...p, sel: b.id }));
    setAlle(false);
    setStep("beruf");
  };
  const reset = () => {
    setS(freshKompass());
    setAlle(false);
    setQ("");
    setStep("interessen");
  };

  const top = (card: boolean) => <TopFive s={s} hits={hits} L={L} T={T} TV={TV} alle={alle} setAlle={setAlle} q={q} setQ={setQ} setWeg={setWeg} choose={choose} card={card} />;

  return (
    <div data-sr-hud lang={L} className="pointer-events-none absolute inset-0 z-[6] text-[#1C120C]">
      {/* eigene Kopfzeile */}
      <header className={`pointer-events-auto absolute inset-x-0 top-0 flex h-14 items-center gap-3 border-b ${LINE} ${PAPER} px-4 phone:h-12 phone:gap-2 phone:px-3`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] bg-[#F26A21] text-white phone:h-8 phone:w-8">
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d={COMPASS_PATH} />
          </svg>
        </span>
        <div className="min-w-0">
          <h1 className="truncate font-serif text-[1.3rem] leading-none phone:text-[1.08rem]">{T("Berufskompass", "Career Compass")}</h1>
          <p className="mt-1 truncate text-[0.74rem] leading-none text-[#1C120C]/55 phone:hidden">{TV("{n} Berufe – mit Ausbildung oder Studium", "{n} jobs – through training or a degree", { n: BERUFE.length })}</p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <GermanToggle className="h-9 phone:h-8" />
          <button type="button" onClick={onClose} aria-label={T("Zurück in den Raum", "Back to the room")} className={`${BTN} phone:h-8 phone:w-8 phone:px-0`}>
            <span aria-hidden="true" className="text-lg leading-none">
              ×
            </span>
            <span className="phone:hidden">{T("Zurück in den Raum", "Back to the room")}</span>
          </button>
        </div>
      </header>

      {roomy ? (
        <>
          <aside data-sr-panel className={`pointer-events-auto absolute bottom-0 left-0 top-14 flex w-[19rem] flex-col border-r ${LINE} ${PAPER} xl:w-[22rem]`}>
            <Interessen s={s} L={L} T={T} flip={flip} reset={reset} />
          </aside>
          {/* Mitte: oben die Bühne (Lenguini auf dem Zifferblatt, das Raumbild wird dort eingepasst),
              darunter die Top 5 – die Bühne ist genau der Platz, den die Karte frei lässt */}
          <div className="absolute bottom-0 left-[19rem] right-[27rem] top-14 flex flex-col items-center px-4 pb-4 xl:left-[22rem] xl:right-[31rem]">
            <div data-sr-stage className="relative min-h-[9rem] w-full flex-1">
              <Turn api={api} T={T} />
            </div>
            <section className={`pointer-events-auto flex max-h-[calc(100%-9rem)] w-full max-w-[36rem] shrink-0 flex-col rounded-[2px] border border-[#1C120C]/14 ${PAPER}`}>
              {top(true)}
            </section>
          </div>
          <aside data-sr-panel className={`pointer-events-auto absolute bottom-0 right-0 top-14 flex w-[27rem] flex-col border-l ${LINE} ${PAPER} xl:w-[31rem]`}>
            <BerufSpalte sel={sel} s={s} lang={lang} L={L} T={T} TV={TV} narrow={false} />
          </aside>
        </>
      ) : (
        <>
          <div data-sr-stage className={flat ? "absolute bottom-0 left-0 top-12 w-[40%]" : "absolute inset-x-0 top-12 h-[calc(42%-3rem)]"}>
            <Turn api={api} T={T} />
          </div>
          <section data-sr-panel className={`pointer-events-auto absolute flex flex-col ${PAPER} ${flat ? `bottom-0 right-0 top-12 w-[60%] border-l ${LINE}` : `inset-x-0 bottom-0 top-[42%] border-t ${LINE}`}`}>
            <nav className={`grid grid-cols-3 border-b ${LINE}`} aria-label={T("Berufskompass", "Career Compass")}>
              {(
                [
                  ["interessen", T("Interessen", "Interests")],
                  ["top", T("Top 5", "Top 5")],
                  ["beruf", T("Beruf", "Job")],
                ] as [Schritt, string][]
              ).map(([id, label], i) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStep(id)}
                  aria-current={step === id || undefined}
                  className={`flex h-11 items-center justify-center gap-1.5 border-b-2 text-[0.82rem] font-semibold ${step === id ? "border-[#F26A21] text-[#1C120C]" : "border-transparent text-[#1C120C]/55"}`}
                >
                  <span className={`flex h-5 w-5 items-center justify-center rounded-[2px] text-[0.7rem] font-bold ${step === id ? "bg-[#F26A21] text-white" : "border border-[#1C120C]/25"}`}>{i + 1}</span>
                  {label}
                </button>
              ))}
            </nav>
            <div className="flex min-h-0 flex-1 flex-col">
              {step === "interessen" ? (
                <Interessen s={s} L={L} T={T} flip={flip} reset={reset} next={() => setStep("top")} />
              ) : step === "top" ? (
                top(false)
              ) : (
                <BerufSpalte sel={sel} s={s} lang={lang} L={L} T={T} TV={TV} narrow back={() => setStep("top")} />
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
