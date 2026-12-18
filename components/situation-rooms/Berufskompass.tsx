"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BERUFE, berufById } from "@/lib/situation-rooms/berufe-liste";
import {
  DIRS,
  FUTUROMAT_URL,
  INTERESTS,
  KI_YEARS,
  NIVEAU,
  PLACES,
  SAETZE,
  SOCIAL,
  START,
  STEP,
  STRENGTHS,
  berufenetUrl,
  dauer,
  dirIndex,
  freshKompass,
  loadKompass,
  nadel,
  niveauOf,
  pick,
  profilBeruf,
  profilWahl,
  saveKompass,
  type Beruf,
  type DirId,
  type InterestId,
  type Kluft,
  type KompassStand,
  type Step,
  type Treffer,
  type Weg,
  type WegFilter,
} from "@/lib/situation-rooms/berufe";
import { NAMEN } from "@/lib/situation-rooms/berufe-namen";
import { TOP, kompassFaceOf, treffer } from "@/lib/situation-rooms/berufskompass";
import type { KompassFace } from "@/lib/situation-rooms/kompass-face";
import { TARGET_LANGS, type TargetLang } from "@/lib/situation-rooms/vocab";

/**
 * Berufskompass (Raum A, Berufs-Atelier): 48 Berufsbilder – Ausbildung und Studium – als kleine
 * Datenbank. Schülerinnen und Schüler wählen Interessen, Arbeitsweise, Arbeitsort und Weg; der
 * Kompass zeigt die passenden Berufe, das Berufsprofil alle Wege in den Beruf, der Vergleich legt
 * Interessen und Stärken über einen oder zwei Berufe. Alles in der Raumsprache, gespeichert im
 * Browser. Das große Zifferblatt im Raum und Lenguinis Arbeitskleidung folgen dem Panel.
 *
 * Feste Nummern (Nr. 1–48) und Reiter-Namen sind Ankerpunkte für Aufgaben von Lehrkräften.
 */

type T = (de: string, en: string) => string;
type TV = (de: string, en: string, vars: Record<string, string | number>) => string;
export type KompassTab = "interessen" | "kompass" | "beruf" | "vergleich";

/** Was das Panel im Raum bewegt (RoomViewer reicht es an die Engine weiter) */
export interface KompassApi {
  /** Zifferblatt neu malen, Nadel ausrichten (Grad ab Norden, null = keine klare Richtung) */
  face(face: KompassFace, needle: number | null): void;
  /** Lenguinis Arbeitskleidung (null = er selbst) */
  outfit(k: Kluft | null): void;
  /** Lenguini weiterdrehen (Bogenmaß, positiv = gegen den Uhrzeigersinn von oben) */
  turn(delta: number): void;
  /** Lenguini wieder nach vorn drehen */
  front(): void;
  /** Lenguini sagt etwas (Sprechblase) */
  say(text: string): void;
}

const INK = "#1C120C";
const BTN = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#1C120C]/14 bg-white px-3 text-[0.82rem] font-semibold text-[#1C120C] transition-colors hover:border-[#1C120C]/30 hover:bg-[#FBF7F1] disabled:opacity-35";
const BTN_GO = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#C65220] bg-[#F26A21] px-3 text-[0.82rem] font-semibold text-white hover:bg-[#C65220] disabled:opacity-40";
const LABEL = "text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#1C120C]/55";
const MUTED = "text-[0.8rem] leading-snug text-[#1C120C]/60";
const FIELD = "block h-10 w-full rounded-[2px] border border-[#1C120C]/18 bg-white px-2.5 text-[0.9rem] text-[#1C120C] outline-none placeholder:text-[#1C120C]/35 focus:border-[#1C120C]/60";
const seg = (on: boolean) => `h-9 rounded-[2px] border px-1 text-[0.78rem] font-semibold leading-tight transition-colors ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/14 bg-white text-[#1C120C] hover:border-[#1C120C]/35"}`;

const LOCALE: Record<TargetLang, string> = { de: "de-DE", en: "en-GB", es: "es-ES", fr: "fr-FR" };
/** Prozent: Englisch ohne Leerzeichen, sonst mit geschütztem Leerzeichen */
const pct = (lang: TargetLang, v: number) => (lang === "en" ? `${v}%` : `${v}\u00a0%`);
const num = (lang: TargetLang, v: number) => new Intl.NumberFormat(LOCALE[lang]).format(v);
function list(lang: TargetLang, items: string[], type: "conjunction" | "disjunction") {
  try {
    return new Intl.ListFormat(LOCALE[lang], { style: "long", type }).format(items);
  } catch {
    return items.join(type === "disjunction" ? " / " : ", ");
  }
}
/** Bezeichnungen, die selbst „&“ oder „y/et/and“ enthalten: nur Kommas (sonst „A y B, C y D y E y F“) */
const labels = (items: string[]) => items.join(", ");
const nameOf = (id: string, lang: TargetLang) => (NAMEN[id] ? pick(NAMEN[id], lang) : id);
const INTEREST = Object.fromEntries(INTERESTS.map((i) => [i.id, i]));
const SOCIAL_BY = Object.fromEntries(SOCIAL.map((i) => [i.id, i]));
const PLACE_BY = Object.fromEntries(PLACES.map((i) => [i.id, i]));
const STRENGTH_BY = Object.fromEntries(STRENGTHS.map((i) => [i.id, i]));
const BY_NR = [...BERUFE].sort((a, b) => a.nr - b.nr);

/** Wege eines Berufs: nur ohne Studium, nur mit Studium oder beides */
const artOf = (b: Beruf): "a" | "s" | "as" => {
  const a = b.wege.some((w) => w.t === "a");
  const s = b.wege.some((w) => w.t === "s");
  return a && s ? "as" : a ? "a" : "s";
};

/** Zeit eines Wegs in Jahren (ohne freiwillige Schritte; Schritte ohne Dauer zählen nicht) */
function laneYears(w: Weg): [number, number] | null {
  let lo = 0;
  let hi = 0;
  let any = false;
  const span = (v: Step["y"]): [number, number] => (v === undefined ? [0, 0] : typeof v === "number" ? [v, v] : [v[0], v[1]]);
  for (const s of w.s) {
    if (s.opt || (s.y === undefined && s.m === undefined)) continue;
    any = true;
    const y = span(s.y);
    const m = span(s.m);
    lo += y[0] + m[0] / 12;
    hi += y[1] + m[1] / 12;
  }
  if (!any) return null;
  const r = (v: number) => Math.round(v * 2) / 2;
  return [r(lo), r(hi)];
}
const yearsText = (y: [number, number], lang: TargetLang) => dauer({ k: "praxis", y: y[0] === y[1] ? y[0] : y }, lang) ?? "";

function speak(text: string, lang: TargetLang) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = TARGET_LANGS.find((l) => l.id === lang)?.speech ?? "en-GB";
    u.rate = 0.92;
    synth.speak(u);
  } catch {
    // keine Sprachausgabe verfügbar
  }
}

/** Achteck mit Nadel – Knopf in der Kopfzeile und im Handy-Menü */
export const COMPASS_PATH = "M8.3 3.5h7.4l4.8 4.8v7.4l-4.8 4.8H8.3l-4.8-4.8V8.3zM15.6 8.4l-2.2 5-5 2.2 2.2-5z";

// ---------------------------------------------------------------------------
// Bausteine
// ---------------------------------------------------------------------------

function Section({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6 first:mt-0">
      <div className="flex items-baseline justify-between gap-3 border-b border-[#1C120C]/10 pb-1.5">
        <h4 className={LABEL}>{label}</h4>
        {aside != null && <span className="shrink-0 text-[0.74rem] tabular-nums text-[#1C120C]/55">{aside}</span>}
      </div>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex min-h-9 items-center gap-2 rounded-[2px] border px-2.5 py-1.5 text-left text-[0.8rem] font-semibold leading-tight transition-colors ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/14 bg-white text-[#1C120C] hover:border-[#1C120C]/35"}`}
    >
      <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-[1px] border ${on ? "border-[#F26A21] bg-[#F26A21]" : "border-[#1C120C]/30"}`} />
      <span className="min-w-0">{children}</span>
    </button>
  );
}

/** Himmelsrichtung im Kästchen (Norden in Rost) */
function Abc({ children, north }: { children: ReactNode; north?: boolean }) {
  return (
    <span className={`inline-flex h-5 min-w-[1.4rem] shrink-0 items-center justify-center rounded-[2px] border px-1 font-serif text-[0.68rem] font-bold ${north ? "border-[#C65220] text-[#C65220]" : "border-[#1C120C]/25 text-[#1C120C]/75"}`}>
      {children}
    </span>
  );
}

function Tick({ ok }: { ok: boolean }) {
  return (
    <span aria-hidden="true" className={`mt-[0.15em] flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] text-[0.66rem] font-bold ${ok ? "bg-[#1C120C] text-white" : "border border-[#1C120C]/30"}`}>
      {ok ? "✓" : ""}
    </span>
  );
}

/** Weg-Filter: alle Wege, ohne Studium, mit Studium */
function WegSeg({ t, value, onChange }: { t: T; value: WegFilter; onChange(v: WegFilter): void }) {
  const opts: [WegFilter, string][] = [
    ["alle", t("Alle Wege", "All routes")],
    ["a", t("Ohne Studium", "Without a degree")],
    ["s", t("Mit Studium", "With a degree")],
  ];
  return (
    <div role="radiogroup" aria-label={t("Dein Weg", "Your route")} className="grid grid-cols-3 gap-1">
      {opts.map(([id, label]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)} className={seg(value === id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * Netzdiagramm über die acht Richtungen (Norden oben): eigene Interessen orange, Beruf A gestrichelt,
 * Beruf B blau, dazu auf Wunsch die Nadel. Null liegt auf einem kleinen Achteck um die Nabe (wie auf
 * dem Zifferblatt im Raum) – so bleibt auch ein Profil mit nur einer Richtung als Fläche sichtbar.
 */
function Radar({ size, abc, wahl, a, b, needle, label }: { size: number; abc: string[]; wahl: readonly number[]; a?: readonly number[] | null; b?: readonly number[] | null; needle?: number | null; label: string }) {
  const C = 60;
  const R = 41;
  const R0 = 8;
  const xy = (i: number, r: number): [number, number] => {
    const th = (i * Math.PI) / 4;
    return [C + r * Math.sin(th), C - r * Math.cos(th)];
  };
  const pt = (i: number, r: number) => xy(i, r).map((v) => v.toFixed(2)).join(",");
  const at = (v: number) => R0 + (R - R0) * Math.max(0, Math.min(1, v));
  const ring = (r: number) => abc.map((_, i) => pt(i, r)).join(" ");
  const poly = (v: readonly number[]) => v.map((x, i) => pt(i, at(x))).join(" ");
  const any = (v: readonly number[]) => v.some((x) => x > 0);
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={label} className="block shrink-0">
      <circle cx={C} cy={C} r={58} fill="#F4EDE2" stroke={INK} strokeOpacity={0.22} strokeWidth={0.6} />
      {[1 / 3, 2 / 3, 1].map((f) => (
        <polygon key={f} points={ring(at(f))} fill="none" stroke={INK} strokeOpacity={f === 1 ? 0.24 : 0.12} strokeWidth={0.5} />
      ))}
      {abc.map((_, i) => {
        const [x0, y0] = xy(i, R0);
        const [x1, y1] = xy(i, R);
        return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={INK} strokeOpacity={0.12} strokeWidth={0.5} />;
      })}
      {abc.map((l, i) => {
        const th = (i * Math.PI) / 4;
        return (
          <text key={i} x={C + 50 * Math.sin(th)} y={C - 50 * Math.cos(th)} textAnchor="middle" dominantBaseline="central" className="font-serif" fontSize={l.length > 1 ? 6.4 : 7.6} fontWeight={700} fill={i === 0 ? "#C65220" : INK} fillOpacity={i === 0 ? 1 : 0.7}>
            {l}
          </text>
        );
      })}
      {any(wahl) && <polygon points={poly(wahl)} fill="#F26A21" fillOpacity={0.22} stroke="#F26A21" strokeWidth={1.5} strokeLinejoin="round" />}
      {any(wahl) &&
        wahl.map((v, i) => {
          if (v <= 0) return null;
          const [x, y] = xy(i, at(v));
          return <rect key={i} x={x - 1.6} y={y - 1.6} width={3.2} height={3.2} fill="#F26A21" />;
        })}
      {a && any(a) && <polygon points={poly(a)} fill="none" stroke={INK} strokeWidth={1.1} strokeDasharray="3 2" strokeLinejoin="round" />}
      {b && any(b) && <polygon points={poly(b)} fill="none" stroke="#3A6EA5" strokeWidth={1.2} strokeLinejoin="round" />}
      {needle != null && (
        <g transform={`rotate(${needle.toFixed(1)} ${C} ${C})`}>
          <path d={`M${C} ${C - R - 3}L${C + 2.8} ${C}L${C - 2.8} ${C}Z`} fill="#F26A21" stroke="#C65220" strokeWidth={0.4} strokeLinejoin="round" />
          <path d={`M${C} ${C + R * 0.5}L${C + 2.8} ${C}L${C - 2.8} ${C}Z`} fill={INK} />
        </g>
      )}
      <circle cx={C} cy={C} r={3.4} fill={INK} />
    </svg>
  );
}

function JobRow({ t, lang, b, hit, on, top, onClick }: { t: T; lang: TargetLang; b: Beruf; hit?: Treffer; on: boolean; top: boolean; onClick(): void }) {
  const art = artOf(b);
  const p = hit ? Math.round(hit.p * 100) : null;
  return (
    <li>
      <button type="button" onClick={onClick} aria-current={on || undefined} className="group flex w-full items-start gap-3 py-2.5 text-left">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] text-[0.72rem] font-bold tabular-nums ${on ? "bg-[#1C120C] text-white" : top ? "bg-[#F26A21] text-white" : "border border-[#1C120C]/25 text-[#1C120C]/80"}`}>{b.nr}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9rem] font-semibold leading-tight group-hover:underline">{pick(b.name, lang)}</span>
          <span className="mt-0.5 block text-[0.74rem] leading-snug text-[#1C120C]/60">
            {pick(DIRS[dirIndex(b.dir)].name, lang)} · {art === "as" ? t("mit oder ohne Studium", "with or without a degree") : art === "a" ? t("ohne Studium", "without a degree") : t("mit Studium", "with a degree")}
          </span>
          {hit && hit.fach.length > 0 && (
            <span className="mt-0.5 block text-[0.74rem] leading-snug text-[#C65220]">
              {labels(hit.fach.map((i) => pick(INTEREST[i].name, lang)))}
            </span>
          )}
        </span>
        {p !== null && (
          <span className="w-12 shrink-0 pt-0.5 text-right">
            <span className="block text-[0.8rem] font-semibold tabular-nums">{pct(lang, p)}</span>
            <span className="mt-1 block h-1 bg-[#1C120C]/8">
              <span className="block h-full bg-[#F26A21]" style={{ width: `${p}%` }} />
            </span>
          </span>
        )}
      </button>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

interface Props {
  t: T;
  tv: TV;
  lang: TargetLang;
  /** null = Panel entscheidet (mit gewählten Interessen gleich der Kompass) */
  tab: KompassTab | null;
  onTab(tab: KompassTab): void;
  api: KompassApi;
  onClose(): void;
}

export function Berufskompass({ t, tv, lang, tab, onTab, api, onClose }: Props) {
  const [s, setS] = useState<KompassStand>(() => loadKompass());
  const [dirF, setDirF] = useState<DirId | "alle">("alle");
  const [q, setQ] = useState("");
  const [more, setMore] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const hits = useMemo(() => treffer(s), [s]);
  const hitOf = useMemo(() => new Map(hits.map((x) => [x.b.id, x])), [hits]);
  const topIds = useMemo(() => new Set(hits.slice(0, TOP).map((x) => x.b.id)), [hits]);
  const sel = berufById(s.sel);
  const cmp = berufById(s.cmp);
  const shown: KompassTab = tab ?? (s.fach.length ? "kompass" : "interessen");
  const abc = DIRS.map((d) => pick(d.abc, lang));
  const wahl = profilWahl(s.fach);
  const n = nadel(s.fach);
  const needle = n?.deg ?? null;
  const topDirs = (n?.top ?? []).map((id) => DIRS[dirIndex(id)]);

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

  const flip = (key: "fach" | "sozial" | "orte" | "staerken", id: string) =>
    setS((p) => {
      const arr = p[key] as readonly string[];
      return { ...p, [key]: arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id] } as KompassStand;
    });
  const setWeg = (weg: WegFilter) => setS((p) => ({ ...p, weg }));
  const go = (next: KompassTab) => {
    onTab(next);
    bodyRef.current?.scrollTo({ top: 0 });
  };
  const choose = (b: Beruf, next: KompassTab | null = "beruf") => {
    if (s.sel !== b.id) api.say(tv("{name}: so sehe ich bei der Arbeit aus.", "{name}: this is how I look at work.", { name: pick(b.name, lang) }));
    setS((p) => ({ ...p, sel: b.id, cmp: p.cmp === b.id ? null : p.cmp }));
    if (next) go(next);
  };
  const reset = () => {
    if (!window.confirm(t("Alle Interessen, Stärken und den gewählten Beruf zurücksetzen?", "Reset all interests, strengths and the chosen job?"))) return;
    setS(freshKompass());
    setMore(false);
    go("interessen");
  };

  const tabs: [KompassTab, string][] = [
    ["interessen", t("Interessen", "Interests")],
    ["kompass", t("Kompass", "Compass")],
    ["beruf", t("Beruf", "Job")],
    ["vergleich", t("Vergleich", "Compare")],
  ];

  return (
    <aside
      data-sr-hud
      data-sr-panel
      data-sr-shift
      lang={lang}
      aria-label={t("Berufskompass", "Career Compass")}
      className="absolute bottom-4 left-4 top-[var(--sr-top,6rem)] z-[6] flex w-[25rem] flex-col overflow-hidden rounded-[2px] border border-[#1C120C]/14 bg-[#FFFBF6] text-[#1C120C] phone:inset-x-2 phone:bottom-[5.25rem] phone:top-auto phone:h-[58%] phone:w-auto [@media(max-height:520px)]:!bottom-2 [@media(max-height:520px)]:!right-auto [@media(max-height:520px)]:!top-14 [@media(max-height:520px)]:!h-auto [@media(max-height:520px)]:!w-[min(23rem,56vw)]"
    >
      <header className="flex items-start justify-between gap-3 px-5 pb-2 pt-3.5 phone:px-4 phone:pt-2 [@media(max-height:520px)]:pb-1">
        <div className="min-w-0">
          <p className="truncate font-serif text-[0.86rem] italic text-[#C65220] phone:hidden">{t("Berufskompass", "Career Compass")}</p>
          <h3 className="truncate text-[1.2rem] font-semibold leading-tight tracking-[-0.02em] [@media(max-height:520px)]:text-[1.05rem]">{sel ? pick(sel.name, lang) : t("Was passt zu dir?", "What suits you?")}</h3>
          <p className="mt-0.5 truncate text-[0.78rem] text-[#1C120C]/60 [@media(max-height:520px)]:hidden">
            {sel
              ? `${tv("Nr. {nr}", "No. {nr}", { nr: sel.nr })} · ${pick(DIRS[dirIndex(sel.dir)].name, lang)}`
              : tv("{n} von 32 Interessen gewählt · 48 Berufe", "{n} of 32 interests chosen · 48 jobs", { n: s.fach.length })}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label={t("Schließen", "Close")} className="-mr-2 h-10 w-10 shrink-0 text-2xl leading-none text-[#1C120C]/50 hover:text-[#1C120C] [@media(max-height:520px)]:h-8">
          ×
        </button>
      </header>
      <div role="tablist" aria-label={t("Berufskompass", "Career Compass")} className="grid grid-cols-4 border-b border-[#1C120C]/12 px-5 phone:px-4">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={shown === id}
            onClick={() => go(id)}
            className={`-mb-px h-10 truncate border-b-2 px-0.5 text-[0.84rem] font-semibold transition-colors [@media(max-height:520px)]:h-9 ${shown === id ? "border-[#F26A21] text-[#1C120C]" : "border-transparent text-[#1C120C]/55 hover:text-[#1C120C]"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-4 phone:px-4 [@media(max-height:520px)]:py-2">
        {shown === "interessen" && (
          <div>
            <p className="text-[0.86rem] leading-snug text-[#1C120C]/75">
              {t("Wähle aus, was dich interessiert. Der Kompass zeigt dann, welche Berufe dazu passen – mit Ausbildung oder mit Studium.", "Choose what interests you. The compass then shows which jobs match – with an apprenticeship or with a degree.")}
            </p>
            <div className="mt-5">
              <Section label={t("Fachliche Interessen", "Subject interests")} aside={tv("{n} gewählt", "{n} chosen", { n: s.fach.length })}>
                {DIRS.map((d, di) => (
                  <div key={d.id} className="mt-3.5 first:mt-0">
                    <p className="flex items-center gap-2 text-[0.8rem] font-semibold text-[#1C120C]/85">
                      <Abc north={di === 0}>{pick(d.abc, lang)}</Abc>
                      {pick(d.name, lang)}
                    </p>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {INTERESTS.filter((i) => i.dir === d.id).map((i) => (
                        <Toggle key={i.id} on={s.fach.includes(i.id)} onClick={() => flip("fach", i.id)}>
                          {pick(i.name, lang)}
                        </Toggle>
                      ))}
                    </div>
                  </div>
                ))}
              </Section>
              <Section label={t("So möchtest du arbeiten", "How you like to work")} aside={s.sozial.length ? tv("{n} gewählt", "{n} chosen", { n: s.sozial.length }) : undefined}>
                <div className="grid grid-cols-2 gap-1.5">
                  {SOCIAL.map((i) => (
                    <Toggle key={i.id} on={s.sozial.includes(i.id)} onClick={() => flip("sozial", i.id)}>
                      {pick(i.name, lang)}
                    </Toggle>
                  ))}
                </div>
              </Section>
              <Section label={t("Wo möchtest du arbeiten?", "Where would you like to work?")}>
                <div className="grid grid-cols-2 gap-1.5">
                  {PLACES.map((i) => (
                    <Toggle key={i.id} on={s.orte.includes(i.id)} onClick={() => flip("orte", i.id)}>
                      {pick(i.name, lang)}
                    </Toggle>
                  ))}
                </div>
              </Section>
              <Section label={t("Dein Weg", "Your route")}>
                <WegSeg t={t} value={s.weg} onChange={setWeg} />
                <p className={`mt-2 ${MUTED}`}>
                  {t("Ohne Studium heißt: Ausbildung, Fachschule oder Weiterbildung. Ein Studium ist oft auch später möglich – mit Ausbildung und Berufserfahrung sogar ohne Abitur.", "Without a degree means: apprenticeship, technical college or further training. A degree is often possible later too – with training and work experience even without Abitur.")}
                </p>
              </Section>
              <Section label={t("Deine Stärken", "Your strengths")} aside={s.staerken.length ? tv("{n} gewählt", "{n} chosen", { n: s.staerken.length }) : undefined}>
                <p className={`mb-2 ${MUTED}`}>{t("Sie zählen nicht für die Treffer – im Vergleich legst du sie über einen Beruf.", "They don’t count for the matches – in Compare you lay them over a job.")}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {STRENGTHS.map((i) => (
                    <Toggle key={i.id} on={s.staerken.includes(i.id)} onClick={() => flip("staerken", i.id)}>
                      {pick(i.name, lang)}
                    </Toggle>
                  ))}
                </div>
              </Section>
              <button type="button" onClick={reset} className="mt-5 text-[0.76rem] font-semibold text-[#1C120C]/50 hover:text-[#9B3322] hover:underline">
                {t("Auswahl zurücksetzen", "Reset choices")}
              </button>
            </div>
          </div>
        )}

        {shown === "kompass" && (
          <div>
            <div className="flex items-center gap-4">
              <Radar size={132} abc={abc} wahl={wahl} a={sel ? profilBeruf(sel) : null} needle={needle} label={t("Deine Interessen über die acht Richtungen", "Your interests across the eight directions")} />
              <div className="min-w-0 flex-1">
                <p className={LABEL}>{t("Deine Nadel", "Your needle")}</p>
                {!s.fach.length ? (
                  <>
                    <p className="mt-1 text-[0.9rem] leading-snug">{t("Noch keine Interessen gewählt.", "No interests chosen yet.")}</p>
                    <button type="button" onClick={() => go("interessen")} className="mt-2 text-[0.82rem] font-semibold text-[#C65220] hover:underline">
                      {t("Interessen wählen", "Choose interests")} →
                    </button>
                  </>
                ) : needle === null ? (
                  <>
                    <p className="mt-1 text-[1.08rem] font-semibold leading-tight">{t("Vielseitig", "All-rounder")}</p>
                    <p className={`mt-1 ${MUTED}`}>
                      {topDirs.length <= 3
                        ? tv("Gleich stark: {list}. Die Nadel legt sich nicht fest.", "Equally strong: {list}. The needle doesn’t settle.", {
                            list: labels(topDirs.map((d) => pick(d.name, lang))),
                          })
                        : tv("Deine Interessen verteilen sich gleich stark auf {n} Richtungen – die Nadel legt sich nicht fest.", "Your interests spread equally across {n} directions – the needle doesn’t settle.", { n: topDirs.length })}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-[1.08rem] font-semibold leading-tight">
                      {topDirs.map((d) => pick(d.name, lang)).join(" / ")}
                    </p>
                    <p className={`mt-1 ${MUTED}`}>{tv("Richtung {abc} · aus {n} Interessen", "Heading {abc} · from {n} interests", { abc: topDirs.map((d) => pick(d.abc, lang)).join("–"), n: s.fach.length })}</p>
                  </>
                )}
              </div>
            </div>
            <div className="mt-4">
              <WegSeg t={t} value={s.weg} onChange={setWeg} />
            </div>
            <div className="mt-5">
              <Section label={t("Passende Berufe", "Matching jobs")} aside={s.fach.length ? tv("{n} Treffer", "{n} matches", { n: hits.length }) : undefined}>
                {!s.fach.length ? (
                  <p className={MUTED}>{t("Wähle Interessen – dann stehen hier die Berufe, die am besten zu dir passen.", "Choose interests – the jobs that suit you best will appear here.")}</p>
                ) : !hits.length ? (
                  <p className={MUTED}>{t("Kein Beruf passt zu dieser Auswahl. Lass den Weg offen oder wähle weitere Interessen.", "No job matches this selection. Leave the route open or choose more interests.")}</p>
                ) : (
                  <>
                    <ol className="divide-y divide-[#1C120C]/10">
                      {(more ? hits : hits.slice(0, TOP)).map((x) => (
                        <JobRow key={x.b.id} t={t} lang={lang} b={x.b} hit={x} on={x.b.id === s.sel} top={topIds.has(x.b.id)} onClick={() => choose(x.b)} />
                      ))}
                    </ol>
                    {hits.length > TOP && (
                      <button type="button" onClick={() => setMore((m) => !m)} className="mt-1 text-[0.8rem] font-semibold text-[#C65220] hover:underline">
                        {more ? t("Weniger zeigen", "Show fewer") : tv("Alle {n} Treffer zeigen", "Show all {n} matches", { n: hits.length })}
                      </button>
                    )}
                    <p className={`mt-2 ${MUTED}`}>{t("Passung: wie stark sich deine Interessen mit den Schwerpunkten des Berufs decken – fachlich zählt mehr als die Arbeitsweise.", "Match: how far your interests overlap with the job’s main areas – subject interests count more than the way of working.")}</p>
                  </>
                )}
              </Section>
              <AllJobs t={t} tv={tv} lang={lang} q={q} onQ={setQ} dirF={dirF} onDir={setDirF} sel={s.sel} hitOf={hitOf} topIds={topIds} onPick={(b) => choose(b)} />
            </div>
          </div>
        )}

        {shown === "beruf" &&
          (sel ? (
            <BerufView t={t} tv={tv} lang={lang} b={sel} hit={hitOf.get(sel.id)} s={s} onCompare={() => go("vergleich")} />
          ) : (
            <div>
              <p className="text-[0.9rem] leading-snug">{t("Wähle im Kompass einen Beruf – aus deinen Treffern oder aus allen 48 Berufen.", "Choose a job in the compass – from your matches or from all 48 jobs.")}</p>
              <button type="button" onClick={() => go("kompass")} className={`${BTN} mt-3`}>
                {t("Zum Kompass", "Go to the compass")}
              </button>
            </div>
          ))}

        {shown === "vergleich" && (
          <Vergleich
            t={t}
            tv={tv}
            lang={lang}
            s={s}
            a={sel}
            b={cmp}
            hitOf={hitOf}
            abc={abc}
            wahl={wahl}
            onA={(id) => {
              const b = berufById(id);
              if (b) choose(b, null);
              else setS((p) => ({ ...p, sel: null }));
            }}
            onB={(id) => setS((p) => ({ ...p, cmp: id || null }))}
            onInterests={() => go("interessen")}
          />
        )}
      </div>

      {shown === "interessen" && (
        <div className="border-t border-[#1C120C]/12 p-4 phone:p-3 [@media(max-height:520px)]:!p-2">
          <button type="button" onClick={() => go("kompass")} className={`${BTN_GO} h-11 w-full text-[0.9rem] [@media(max-height:520px)]:h-9`}>
            {s.fach.length ? tv("Kompass ansehen · {n} Treffer", "See the compass · {n} matches", { n: hits.length }) : t("Kompass ansehen", "See the compass")}
          </button>
        </div>
      )}
      {shown === "beruf" && sel && (
        <div className="flex items-center gap-1.5 border-t border-[#1C120C]/12 px-4 py-3 phone:px-3 phone:py-2 [@media(max-height:520px)]:!py-1.5">
          <span className="mr-auto min-w-0 truncate text-[0.82rem] font-semibold" title={t("Lenguini drehen – oder im Raum an ihm ziehen", "Turn Lenguini – or drag him in the room")}>
            {t("Lenguini drehen", "Turn Lenguini")}
          </span>
          <button type="button" onClick={() => api.turn(Math.PI / 4)} aria-label={t("Gegen den Uhrzeigersinn drehen", "Turn anticlockwise")} title={t("Gegen den Uhrzeigersinn drehen", "Turn anticlockwise")} className={`${BTN} w-10 px-0`}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5.2 13.5A7 7 0 1 0 7 7.1M7 3v4.1h4.1" />
            </svg>
          </button>
          <button type="button" onClick={() => api.turn(-Math.PI / 4)} aria-label={t("Im Uhrzeigersinn drehen", "Turn clockwise")} title={t("Im Uhrzeigersinn drehen", "Turn clockwise")} className={`${BTN} w-10 px-0`}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18.8 13.5A7 7 0 1 1 17 7.1M17 3v4.1h-4.1" />
            </svg>
          </button>
          <button type="button" onClick={api.front} className={`${BTN} whitespace-nowrap`}>
            {t("Von vorn", "Front")}
          </button>
        </div>
      )}
    </aside>
  );
}

// ---------------------------------------------------------------------------
// Alle 48 Berufe: Suche und Richtung
// ---------------------------------------------------------------------------

const fold = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function AllJobs(p: { t: T; tv: TV; lang: TargetLang; q: string; onQ(q: string): void; dirF: DirId | "alle"; onDir(d: DirId | "alle"): void; sel: string | null; hitOf: Map<string, Treffer>; topIds: Set<string>; onPick(b: Beruf): void }) {
  const { t, lang, q, dirF, hitOf, topIds } = p;
  const query = fold(q.trim());
  const rows = BY_NR.filter((b) => (dirF === "alle" || b.dir === dirF) && (!query || String(b.nr) === query || fold(pick(b.name, lang)).includes(query) || fold(b.name[0]).includes(query)));
  return (
    <Section label={t("Alle 48 Berufe", "All 48 jobs")} aside={rows.length < BERUFE.length ? rows.length : undefined}>
      <input type="search" value={q} onChange={(e) => p.onQ(e.target.value)} placeholder={t("Beruf oder Nummer suchen", "Search for a job or number")} aria-label={t("Beruf oder Nummer suchen", "Search for a job or number")} className={FIELD} />
      <div role="radiogroup" aria-label={t("Richtung", "Direction")} className="mt-2 grid grid-cols-9 gap-1">
        <button type="button" role="radio" aria-checked={dirF === "alle"} onClick={() => p.onDir("alle")} className={`${seg(dirF === "alle")} h-8 truncate px-0 text-[0.72rem]`}>
          {t("Alle", "All")}
        </button>
        {DIRS.map((d) => (
          <button key={d.id} type="button" role="radio" aria-checked={dirF === d.id} onClick={() => p.onDir(d.id)} title={pick(d.name, lang)} aria-label={pick(d.name, lang)} className={`${seg(dirF === d.id)} h-8 px-0 font-serif text-[0.72rem]`}>
            {pick(d.abc, lang)}
          </button>
        ))}
      </div>
      {dirF !== "alle" && <p className="mt-2 text-[0.8rem] font-semibold">{pick(DIRS[dirIndex(dirF)].name, lang)}</p>}
      {rows.length ? (
        <ol className="mt-1 divide-y divide-[#1C120C]/10">
          {rows.map((b) => (
            <JobRow key={b.id} t={t} lang={lang} b={b} hit={hitOf.get(b.id)} on={b.id === p.sel} top={topIds.has(b.id)} onClick={() => p.onPick(b)} />
          ))}
        </ol>
      ) : (
        <p className={`mt-3 ${MUTED}`}>{t("Kein Beruf gefunden.", "No job found.")}</p>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Berufsprofil
// ---------------------------------------------------------------------------

function Weight({ w }: { w: number }) {
  return (
    <span aria-hidden="true" className="flex gap-[2px]">
      {[1, 2, 3].map((i) => (
        <span key={i} className={`h-1.5 w-1.5 ${i <= w ? "bg-current" : "bg-current opacity-25"}`} />
      ))}
    </span>
  );
}

function Tag({ on, children }: { on: boolean; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-1 text-[0.78rem] font-semibold leading-tight ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/18 bg-white text-[#1C120C]"}`}>{children}</span>;
}

function BerufView({ t, tv, lang, b, hit, s, onCompare }: { t: T; tv: TV; lang: TargetLang; b: Beruf; hit?: Treffer; s: KompassStand; onCompare(): void }) {
  const art = artOf(b);
  const niv = niveauOf(b.kldb);
  const fach = (Object.entries(b.fach) as [InterestId, number][]).sort((x, y) => y[1] - x[1]);
  const others = (["de", "en", "es", "fr"] as TargetLang[]).filter((l) => l !== lang);
  const order = [lang, ...others];
  const ki = b.ki;
  return (
    <div>
      <p className="font-serif text-[1.06rem] leading-[1.45] text-[#3A2216]">{pick(b.kurz, lang)}</p>
      <dl className="mt-3 grid grid-cols-3 divide-x divide-[#1C120C]/10 border-y border-[#1C120C]/10 text-[0.78rem]">
        <div className="py-2 pr-2">
          <dt className="text-[0.64rem] font-bold uppercase tracking-[0.12em] text-[#1C120C]/50">{t("Weg", "Route")}</dt>
          <dd className="mt-0.5 font-semibold leading-tight">{art === "as" ? t("mit oder ohne Studium", "with or without a degree") : art === "a" ? t("ohne Studium", "without a degree") : t("mit Studium", "with a degree")}</dd>
        </div>
        <div className="px-2 py-2">
          <dt className="text-[0.64rem] font-bold uppercase tracking-[0.12em] text-[#1C120C]/50">{t("Anforderung", "Level")}</dt>
          <dd className="mt-0.5 font-semibold leading-tight">{pick(NIVEAU[niv], lang)}</dd>
        </div>
        <div className="py-2 pl-2">
          <dt className="text-[0.64rem] font-bold uppercase tracking-[0.12em] text-[#1C120C]/50">{t("Passung", "Match")}</dt>
          <dd className="mt-0.5 font-semibold leading-tight tabular-nums">{hit ? pct(lang, Math.round(hit.p * 100)) : "–"}</dd>
        </div>
      </dl>

      <div className="mt-5">
        <Section label={t("Das machst du", "What you do")}>
          <ul className="space-y-1.5">
            {b.tun.map((x, i) => (
              <li key={i} className="flex gap-2.5 text-[0.88rem] leading-snug">
                <span aria-hidden="true" className="mt-[0.45em] h-1.5 w-1.5 shrink-0 bg-[#F26A21]" />
                {pick(x, lang)}
              </li>
            ))}
          </ul>
        </Section>

        <Section label={t("Was dich interessieren sollte", "What should interest you")}>
          <p className="text-[0.74rem] font-semibold text-[#1C120C]/60">{t("Fachlich", "Subjects")}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {fach.map(([id, w]) => (
              <Tag key={id} on={s.fach.includes(id)}>
                {pick(INTEREST[id].name, lang)}
                <Weight w={w} />
              </Tag>
            ))}
          </div>
          <p className="mt-3 text-[0.74rem] font-semibold text-[#1C120C]/60">{t("Sozial: so arbeitest du", "Social: how you work")}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {b.sozial.map((id) => (
              <Tag key={id} on={s.sozial.includes(id)}>
                {pick(SOCIAL_BY[id].name, lang)}
              </Tag>
            ))}
          </div>
          <p className="mt-3 text-[0.8rem] leading-snug">
            <span className="font-semibold text-[#1C120C]/60">{t("Arbeitsorte", "Workplaces")}: </span>
            {labels(b.orte.map((o) => pick(PLACE_BY[o].name, lang)))}
          </p>
          <p className={`mt-2 ${MUTED}`}>{t("Dunkel: passt zu deiner Auswahl. Striche: wie wichtig das Interesse im Beruf ist.", "Dark: matches your choices. Bars: how important the interest is in the job.")}</p>
        </Section>

        <Section label={t("Wege in den Beruf", "Routes into the job")} aside={tv("{n} Wege", "{n} routes", { n: b.wege.length })}>
          <Wege t={t} tv={tv} lang={lang} b={b} />
        </Section>

        {b.weiter.length > 0 && (
          <Section label={t("Weiterbildung und Aufstieg", "Further training and promotion")}>
            <ul className="space-y-1">
              {b.weiter.map((w) => (
                <li key={w} className="flex gap-2.5 text-[0.86rem] leading-snug">
                  <span aria-hidden="true" className="mt-[0.2em] text-[#C65220]">↗</span>
                  {nameOf(w, lang)}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {b.azubis && (
          <Section label={t("Ausbildungsstart 2024", "Apprenticeship starts 2024")}>
            <p className="text-[0.86rem] leading-snug">
              <span className="text-[1.3rem] font-semibold tabular-nums">{num(lang, b.azubis.n)}</span> {t("Menschen haben 2024 diese Ausbildung begonnen.", "people started this apprenticeship in 2024.")}{" "}
              {b.azubis.ab === "msa"
                ? tv("Die größte Gruppe – {p} – hatte einen mittleren Schulabschluss.", "The largest group – {p} – had an intermediate school certificate.", { p: pct(lang, b.azubis.p) })
                : tv("Die größte Gruppe – {p} – hatte Abitur oder Fachhochschulreife.", "The largest group – {p} – had Abitur or Fachhochschulreife.", { p: pct(lang, b.azubis.p) })}
            </p>
            {b.azubis.b && <p className={`mt-1 ${MUTED}`}>{b.azubis.b === "hw" ? t("Zahlen aus dem Handwerk.", "Figures for the skilled crafts.") : t("Zahlen aus Industrie und Handel.", "Figures for industry and commerce.")}</p>}
          </Section>
        )}

        <Section label={t("Computer und KI", "Computers and AI")}>
          <div className="flex items-start gap-3">
            <span className="text-[1.9rem] font-semibold leading-none tabular-nums">{pct(lang, ki.p)}</span>
            <p className="text-[0.8rem] leading-snug text-[#1C120C]/75">
              {t("der Kerntätigkeiten könnten Computer oder computergesteuerte Maschinen heute schon erledigen (2022).", "of the core tasks could already be done by computers or computer-controlled machines (2022).")}
            </p>
          </div>
          <div className="mt-3 grid h-[5.2rem] grid-cols-4 items-end gap-3" role="img" aria-label={KI_YEARS.map((y, i) => `${y}: ${ki.h[i] == null ? "–" : pct(lang, ki.h[i] ?? 0)}`).join(", ")}>
            {ki.h.map((v, i) => (
              <div key={i} className="flex h-full flex-col items-center justify-end">
                <span className="text-[0.7rem] tabular-nums text-[#1C120C]/70">{v == null ? "–" : pct(lang, v)}</span>
                <span className={`mt-1 block w-full ${i === 3 ? "bg-[#F26A21]" : "bg-[#1C120C]/25"}`} style={{ height: `${Math.max(1, (v ?? 0) * 0.45)}px` }} />
                <span className="mt-1 text-[0.68rem] tabular-nums text-[#1C120C]/55">{KI_YEARS[i]}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[0.74rem] font-semibold leading-tight text-[#1C120C]/60">{t("Könnten Computer übernehmen", "Computers could take over")}</p>
              <ul className="mt-1 space-y-1">
                {ki.ja.map((x, i) => (
                  <li key={i} className="flex gap-2 text-[0.8rem] leading-snug">
                    <span aria-hidden="true" className="mt-[0.35em] h-2 w-2 shrink-0 bg-[#F26A21]" />
                    {pick(x, lang)}
                  </li>
                ))}
                {!ki.ja.length && <li className={MUTED}>–</li>}
              </ul>
            </div>
            <div>
              <p className="text-[0.74rem] font-semibold leading-tight text-[#1C120C]/60">{t("Können Computer (noch) nicht", "Computers can’t (yet)")}</p>
              <ul className="mt-1 space-y-1">
                {ki.nein.map((x, i) => (
                  <li key={i} className="flex gap-2 text-[0.8rem] leading-snug">
                    <span aria-hidden="true" className="mt-[0.35em] h-2 w-2 shrink-0 border border-[#1C120C]/45" />
                    {pick(x, lang)}
                  </li>
                ))}
                {!ki.nein.length && <li className={MUTED}>–</li>}
              </ul>
            </div>
          </div>
          {ki.x && <p className="mt-3 text-[0.8rem] leading-snug">{pick(ki.x, lang)}</p>}
          <p className={`mt-2 ${MUTED}`}>{t("Ein Potenzial heißt nicht, dass der Beruf verschwindet: Meist ändern sich die Aufgaben – und neue kommen hinzu.", "A potential doesn’t mean the job will disappear: usually the tasks change – and new ones appear.")}</p>
        </Section>

        <Section label={t("Sprache im Beruf", "Language at work")}>
          <p className="text-[0.88rem] leading-snug">{pick(b.sprache, lang)}</p>
        </Section>

        <Section label={t("Fachwörter", "Key terms")}>
          <table className="w-full table-fixed text-[0.8rem]">
            <thead>
              <tr>
                {order.map((l) => (
                  <th key={l} scope="col" className="pb-1 text-left text-[0.64rem] font-bold uppercase tracking-[0.12em] text-[#1C120C]/45">
                    {l}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C120C]/10 border-t border-[#1C120C]/10">
              {b.wort.map((w, i) => (
                <tr key={i}>
                  {order.map((l) => (
                    <td key={l} lang={l} className={`hyphens-auto break-words py-1.5 pr-2 align-top leading-snug ${l === lang ? "font-semibold" : "text-[#1C120C]/65"}`}>
                      {l === lang ? (
                        <button type="button" onClick={() => speak(pick(w, l), l)} title={t("Anhören", "Listen")} className="text-left hover:text-[#C65220] hover:underline">
                          {pick(w, l)}
                        </button>
                      ) : (
                        pick(w, l)
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        {b.reg && (
          <Section label={t("Rechtliches", "Legal")}>
            <p className="text-[0.84rem] leading-snug">{pick(b.reg, lang)}</p>
          </Section>
        )}

        <div className="mt-5">
          <button type="button" onClick={onCompare} className={BTN}>
            {t("Mit deinen Interessen vergleichen", "Compare with your interests")} →
          </button>
        </div>

        <div className="mt-6 border-t border-[#1C120C]/10 pt-3 text-[0.74rem] leading-snug text-[#1C120C]/60">
          <p>
            {t("Quellen", "Sources")}:{" "}
            <a href={berufenetUrl(b.bnet)} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#C65220] hover:underline">
              BERUFENET
            </a>{" "}
            {t("der Bundesagentur für Arbeit", "of the Federal Employment Agency")} ·{" "}
            <a href={FUTUROMAT_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#C65220] hover:underline">
              IAB Job-Futuromat
            </a>
          </p>
          <p className="mt-1">{tv("Berufskennziffer (KldB 2010): {k}", "Occupation code (KldB 2010): {k}", { k: b.kldb })}</p>
        </div>
      </div>
    </div>
  );
}

/** Die Wege in den Beruf: jeder Weg eine Spur von der Schule bis zum Beruf, dazwischen „oder“ */
function Wege({ t, tv, lang, b }: { t: T; tv: TV; lang: TargetLang; b: Beruf }) {
  return (
    <div>
      {b.wege.map((w, i) => {
        const yrs = laneYears(w);
        return (
          <div key={i}>
            {i > 0 && <p className="my-1.5 text-center font-serif text-[0.95rem] italic text-[#C65220]">{t("oder", "or")}</p>}
            <div className="rounded-[2px] border border-[#1C120C]/14 bg-white">
              <div className="flex items-baseline justify-between gap-3 border-b border-[#1C120C]/10 px-3 py-2">
                <span className="text-[0.8rem] font-bold">
                  {tv("Weg {n}", "Route {n}", { n: i + 1 })} <span className="font-semibold text-[#1C120C]/55">· {w.t === "s" ? t("mit Studium", "with a degree") : t("ohne Studium", "without a degree")}</span>
                </span>
                {yrs && <span className="shrink-0 text-[0.74rem] tabular-nums text-[#1C120C]/60">≈ {yearsText(yrs, lang)}</span>}
              </div>
              <ol className="px-3 pb-1 pt-2.5">
                <li className="relative pb-3 pl-6 before:absolute before:bottom-0 before:left-[5px] before:top-4 before:w-px before:bg-[#1C120C]/18">
                  <span aria-hidden="true" className="absolute left-0 top-[0.25rem] h-[11px] w-[11px] rounded-[1px] border border-[#1C120C]/45 bg-[#FFFBF6]" />
                  <p className="text-[0.74rem] font-semibold uppercase tracking-[0.08em] text-[#1C120C]/50">{t("Start", "Start")}</p>
                  <p className="text-[0.84rem] leading-snug">{pick(START[w.ab], lang)}</p>
                </li>
                {w.s.map((st, j) => {
                  const d = dauer(st, lang);
                  return (
                    <li key={j} className="relative pb-3 pl-6 before:absolute before:bottom-0 before:left-[5px] before:top-4 before:w-px before:bg-[#1C120C]/18">
                      <span aria-hidden="true" className={`absolute left-0 top-[0.25rem] h-[11px] w-[11px] rounded-[1px] ${st.opt ? "border border-dashed border-[#1C120C]/55 bg-white" : "bg-[#1C120C]"}`} />
                      <p className="text-[0.86rem] font-semibold leading-tight">
                        {pick(STEP[st.k], lang)}
                        {d && <span className="font-normal text-[#1C120C]/60"> · {d}</span>}
                        {st.opt && <span className="font-normal italic text-[#1C120C]/55"> · {t("freiwillig", "optional")}</span>}
                      </p>
                      {st.n && st.n.length > 0 && (
                        <p className="mt-0.5 text-[0.82rem] leading-snug text-[#1C120C]/85">
                          {list(
                            lang,
                            st.n.map((x) => nameOf(x, lang)),
                            "disjunction",
                          )}
                        </p>
                      )}
                      {st.x && <p className="mt-0.5 text-[0.76rem] leading-snug text-[#1C120C]/60">{pick(st.x, lang)}</p>}
                    </li>
                  );
                })}
                <li className="relative pb-2 pl-6">
                  <span aria-hidden="true" className="absolute left-0 top-[0.2rem] h-[11px] w-[11px] rounded-[1px] bg-[#F26A21]" />
                  <p className="text-[0.86rem] font-semibold leading-tight text-[#C65220]">{pick(b.name, lang)}</p>
                </li>
              </ol>
              {w.x && <p className="border-t border-[#1C120C]/10 px-3 py-2 text-[0.76rem] leading-snug text-[#1C120C]/70">{pick(w.x, lang)}</p>}
            </div>
          </div>
        );
      })}
      <p className="mt-2 text-[0.72rem] leading-snug text-[#1C120C]/50">{t("≈ Zeit nach der Schule, ohne freiwillige Schritte. Gestrichelt: freiwillig.", "≈ time after school, without optional steps. Dashed: optional.")}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Vergleich
// ---------------------------------------------------------------------------

function Vergleich(p: {
  t: T;
  tv: TV;
  lang: TargetLang;
  s: KompassStand;
  a: Beruf | null;
  b: Beruf | null;
  hitOf: Map<string, Treffer>;
  abc: string[];
  wahl: number[];
  onA(id: string): void;
  onB(id: string): void;
  onInterests(): void;
}) {
  const { t, tv, lang, s, a, b, hitOf, abc, wahl } = p;
  const jobs = [a, b].filter((x): x is Beruf => !!x);
  const of = (x: number, y: number) => tv("{n} von {m}", "{n} of {m}", { n: x, m: y });
  const shortest = (j: Beruf) => {
    const ys = j.wege.map(laneYears).filter((y): y is [number, number] => !!y);
    if (!ys.length) return "–";
    const lo = Math.min(...ys.map((y) => y[0]));
    return `≈ ${yearsText([lo, lo], lang)}`;
  };
  const rows: [string, (j: Beruf) => string][] = [
    [t("Passung", "Match"), (j) => (hitOf.get(j.id) ? pct(lang, Math.round((hitOf.get(j.id)?.p ?? 0) * 100)) : "–")],
    [t("Deine Interessen", "Your interests"), (j) => of(Object.keys(j.fach).filter((i) => s.fach.includes(i as InterestId)).length, Object.keys(j.fach).length)],
    [t("Arbeitsweise", "Way of working"), (j) => of(j.sozial.filter((i) => s.sozial.includes(i)).length, j.sozial.length)],
    [t("Deine Stärken", "Your strengths"), (j) => of(j.staerken.filter((i) => s.staerken.includes(i)).length, j.staerken.length)],
    [t("Weg", "Route"), (j) => (artOf(j) === "as" ? t("mit oder ohne Studium", "with or without a degree") : artOf(j) === "a" ? t("ohne Studium", "without a degree") : t("mit Studium", "with a degree"))],
    [t("Kürzester Weg", "Shortest route"), shortest],
    [t("Computer und KI (2022)", "Computers and AI (2022)"), (j) => pct(lang, j.ki.p)],
    [t("Anforderung", "Level"), (j) => pick(NIVEAU[niveauOf(j.kldb)], lang)],
  ];
  const select = (value: string | null, onChange: (id: string) => void, label: string, none: string) => (
    <label className="block min-w-0">
      <span className={LABEL}>{label}</span>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)} className="mt-1 block h-10 w-full rounded-[2px] border border-[#1C120C]/18 bg-white px-1.5 text-[0.84rem] text-[#1C120C]">
        <option value="">{none}</option>
        {BY_NR.map((j) => (
          <option key={j.id} value={j.id}>
            {j.nr}. {pick(j.name, lang)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div>
      <p className="text-[0.86rem] leading-snug text-[#1C120C]/75">{t("Leg deine Interessen über einen Beruf – oder zwei Berufe übereinander. Was passt, was nicht?", "Lay your interests over a job – or two jobs over each other. What fits, what doesn’t?")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {select(s.sel, p.onA, t("Beruf A", "Job A"), t("– wählen –", "– choose –"))}
        {select(s.cmp, p.onB, t("Beruf B", "Job B"), t("– keiner –", "– none –"))}
      </div>

      <div className="mt-4 flex justify-center">
        <Radar size={224} abc={abc} wahl={wahl} a={a ? profilBeruf(a) : null} b={b ? profilBeruf(b) : null} label={t("Deine Interessen und die Berufe über die acht Richtungen", "Your interests and the jobs across the eight directions")} />
      </div>
      <ul className="mt-2 space-y-1 text-[0.78rem]">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-4 border-2 border-[#F26A21] bg-[#F26A21]/25" />
          {t("Deine Interessen", "Your interests")}
          {!s.fach.length && (
            <button type="button" onClick={p.onInterests} className="font-semibold text-[#C65220] hover:underline">
              ({t("noch keine – wählen", "none yet – choose")})
            </button>
          )}
        </li>
        {a && (
          <li className="flex items-center gap-2">
            <svg aria-hidden="true" width="16" height="4" className="shrink-0">
              <line x1="0" y1="2" x2="16" y2="2" stroke={INK} strokeWidth="1.6" strokeDasharray="4 2.5" />
            </svg>
            A: {pick(a.name, lang)}
          </li>
        )}
        {b && (
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="h-[2px] w-4 shrink-0 bg-[#3A6EA5]" />
            B: {pick(b.name, lang)}
          </li>
        )}
      </ul>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-[#1C120C]/10 pt-2 text-[0.74rem] leading-snug text-[#1C120C]/70">
        {DIRS.map((d, i) => (
          <div key={d.id} className="flex items-center gap-1.5">
            <dt>
              <Abc north={i === 0}>{abc[i]}</Abc>
            </dt>
            <dd className="min-w-0">{pick(d.name, lang)}</dd>
          </div>
        ))}
      </dl>

      {jobs.length > 0 && (
        <div className="mt-5">
          <Section label={t("Im Vergleich", "Side by side")}>
            <table className="w-full table-fixed text-[0.8rem]">
              <thead>
                <tr>
                  <th className="w-[36%]" />
                  {jobs.map((j, i) => (
                    <th key={j.id} scope="col" className="hyphens-auto pb-1.5 pl-2 text-left align-bottom text-[0.76rem] font-semibold leading-tight [overflow-wrap:anywhere]">
                      <span className="text-[#1C120C]/50">{i === 0 ? "A" : "B"} · </span>
                      {pick(j.name, lang)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C120C]/10 border-t border-[#1C120C]/10">
                {rows.map(([label, f]) => (
                  <tr key={label}>
                    <th scope="row" className="py-1.5 pr-2 text-left align-top text-[0.74rem] font-semibold leading-snug text-[#1C120C]/60">
                      {label}
                    </th>
                    {jobs.map((j) => (
                      <td key={j.id} className="hyphens-auto py-1.5 pl-2 align-top leading-snug tabular-nums [overflow-wrap:anywhere]">
                        {f(j)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section label={t("Deine Stärken im Beruf", "Your strengths in the job")}>
            {!s.staerken.length && (
              <p className={`mb-2 ${MUTED}`}>
                {t("Du hast noch keine Stärken gewählt.", "You haven’t chosen any strengths yet.")}{" "}
                <button type="button" onClick={p.onInterests} className="font-semibold text-[#C65220] hover:underline">
                  {t("Stärken wählen", "Choose strengths")}
                </button>
              </p>
            )}
            <div className={`grid gap-3 ${jobs.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
              {jobs.map((j, i) => (
                <div key={j.id} className="min-w-0">
                  {jobs.length > 1 && <p className="mb-1 text-[0.74rem] font-semibold text-[#1C120C]/55">{i === 0 ? "A" : "B"}</p>}
                  <ul className="space-y-1">
                    {j.staerken.map((id) => (
                      <li key={id} className="flex gap-2 text-[0.8rem] leading-snug">
                        <Tick ok={s.staerken.includes(id)} />
                        <span className="min-w-0 hyphens-auto break-words">{pick(STRENGTH_BY[id].name, lang)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Section>
        </div>
      )}

      <div className="mt-5">
        <Section label={t("Satzanfänge für deine Begründung", "Sentence starters for your reasoning")}>
          <ol className="space-y-1.5">
            {SAETZE.map((x, i) => (
              <li key={i} className="flex gap-2.5 font-serif text-[0.95rem] leading-snug text-[#3A2216]">
                <span className="w-4 shrink-0 text-right font-sans text-[0.74rem] font-bold tabular-nums text-[#C65220]">{i + 1}</span>
                {pick(x, lang)}
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </div>
  );
}
