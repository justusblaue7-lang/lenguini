"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { loadCoverFonts } from "@/lib/situation-rooms/covers";
import { APPROVAL_STEPS, DISTRICT_POLY, MAP_H, MAP_W, approvalColor, districtAt, drawLengione, markAt, siteOf, type P } from "@/lib/situation-rooms/lengione-map";
import {
  CATEGORIES,
  DISTRICTS,
  MAJORITY,
  MAX_OWN,
  MEASURES,
  PARTIES,
  SEATS,
  TERM_BUDGET,
  cityShares,
  decide,
  elect,
  euro,
  freshLengione,
  leaderOf,
  measureOf,
  motionOf,
  newOwnId,
  overall,
  partyOf,
  seatsOf,
  stateAt,
  statusOf,
  tallyOf,
  type Category,
  type Decision,
  type DistrictId,
  type ElectionResult,
  type L,
  type LengioneState,
  type Motion,
  type OwnMeasure,
  type PartyId,
  type PartyStand,
  type Tally,
  type Variant,
  type Vote,
} from "@/lib/situation-rooms/lengione";
import { fillRoom } from "@/lib/situation-rooms/room-i18n";
import type { TargetLang } from "@/lib/situation-rooms/vocab";

/**
 * Stadtparlament von Lengione (Raum B, Politik-Bankett): Demokratie erleben. Links der große
 * Stadtplan (verschieben, zoomen, antippen), rechts das Parlament mit 100 Sitzen, die
 * Tagesordnung mit Prognose und Abstimmung, eigene Anträge und die fünf Wahlkreise. Am Ende der
 * Legislatur wird gewählt. Den Zustand hält RoomViewer (gespeichert nur im Browser).
 */

type T = (de: string, en: string) => string;
type Tab = "agenda" | "own" | "districts";
type MapMode = "majority" | "approval";

/** Übersetzen und Zahlen schreiben – je Sprache */
interface Fmt {
  t: T;
  tv: (de: string, en: string, vars: Record<string, string | number>) => string;
  tl: (x: L) => string;
  lang: TargetLang;
  /** Prozent: „74 %“ bzw. „74%“ */
  pct: (n: number | string) => string;
  num: (n: number, digits?: number) => string;
  eur: (n: number) => string;
  /** Zitat mit den Anführungszeichen der Sprache */
  q: (s: string) => string;
  /** Doppelpunkt nach einer Bezeichnung; im Französischen mit geschütztem Leerzeichen davor */
  colon: string;
}
const LOCALE: Record<TargetLang, string> = { de: "de-DE", en: "en-GB", es: "es-ES", fr: "fr-FR" };
function fmtOf(t: T, lang: TargetLang): Fmt {
  return {
    t,
    tv: (de, en, vars) => fillRoom(t(de, en), vars),
    tl: (x) => t(x.de, x.en),
    lang,
    pct: (n) => (lang === "en" ? `${n}%` : `${n} %`),
    num: (n, digits = 0) => new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: digits }).format(n),
    eur: (n) => euro(n, lang),
    colon: lang === "fr" ? " :" : ":",
    q: (s) => (lang === "de" ? `„${s}“` : lang === "en" ? `“${s}”` : lang === "fr" ? `« ${s} »` : `«${s}»`),
  };
}

interface Focus {
  c: P;
  /** so viele Karteneinheiten sollen mindestens zu sehen sein */
  span: number;
  n: number;
}
export interface MapApi {
  zoom: (f: number) => void;
  fit: () => void;
}
interface Draft {
  title: string;
  desc: string;
  cat: Category;
  cost: number;
  at: P | null;
}

const BTN = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#1C120C]/14 bg-white px-3 text-[0.82rem] font-semibold text-[#1C120C] transition-colors hover:border-[#1C120C]/30 hover:bg-[#FBF7F1] disabled:opacity-35";
const BTN_GO = "inline-flex h-10 items-center justify-center gap-1.5 rounded-[2px] border border-[#C65220] bg-[#F26A21] px-4 text-[0.88rem] font-semibold text-white hover:bg-[#C65220] disabled:cursor-not-allowed disabled:opacity-40";
const LABEL = "text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#1C120C]/55";
const INPUT = "mt-1 block w-full rounded-[2px] border border-[#1C120C]/18 bg-white px-2.5 text-[0.92rem] text-[#1C120C] outline-none placeholder:text-[#1C120C]/35 focus:border-[#1C120C]/60";
const LINK = "font-semibold text-[#C65220] hover:underline";
const seg = (on: boolean) => `rounded-[2px] border text-[0.78rem] font-semibold transition-colors disabled:opacity-40 ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/14 bg-white text-[#1C120C] hover:border-[#1C120C]/35"}`;

const DRAFT_ID = "__entwurf";
const EMPTY_DRAFT: Draft = { title: "", desc: "", cat: "soziales", cost: 100_000, at: null };
/** wie viel Stadt beim Hinfahren zu sehen ist (Karteneinheiten; 1 Einheit = 5 m) */
const SPAN: Record<string, number> = { radwege: 1050, gruen: 720 };
const SPAN_SITE = 380;
const INTRO_KEY = "sr-lengione-intro";

/** Ausschnitt je Wahlkreis (aus seinem Umriss) */
const DISTRICT_VIEW = Object.fromEntries(
  DISTRICTS.map((d) => {
    const xs = DISTRICT_POLY[d.id].map((p) => p[0]);
    const ys = DISTRICT_POLY[d.id].map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return [d.id, { c: [(x0 + x1) / 2, (y0 + y1) / 2] as P, span: Math.max(x1 - x0, y1 - y0) * 1.08 }];
  }),
) as Record<DistrictId, { c: P; span: number }>;

/** Ergebnis, das zu einem Antrag gehört: der Beschluss – oder die gescheiterte Abstimmung über diese Fassung in dieser Legislatur */
function resultOf(s: LengioneState, id: string, variant: Variant): Decision | null {
  const all = s.decisions.filter((d) => d.id === id);
  const passed = all.find((d) => d.ok);
  if (passed) return passed;
  return all.filter((d) => d.term === s.term && d.variant === variant).pop() ?? null;
}

function readIntro() {
  try {
    return localStorage.getItem(INTRO_KEY) !== "0";
  } catch {
    return true;
  }
}

/** `eingebettet`: im Projektmodus links neben dem Ergebnis – ohne Schließen, füllt sein Feld */
export function Stadtparlament({ t, lang, state, onState, onClose, reduced, eingebettet = false }: { t: T; lang: TargetLang; state: LengioneState; onState: (s: LengioneState) => void; onClose: () => void; reduced: boolean; eingebettet?: boolean }) {
  const f = fmtOf(t, lang);
  const [shown, setShown] = useState(false);
  const [tab, setTab] = useState<Tab>("agenda");
  const [sel, setSel] = useState<string | null>(null);
  const [variant, setVariant] = useState<Variant>("base");
  const [mapMode, setMapMode] = useState<MapMode>("majority");
  const [district, setDistrict] = useState<DistrictId | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [ask, setAsk] = useState<null | "election" | "reset">(null);
  const [election, setElection] = useState<ElectionResult | null>(null);
  const [intro, setIntro] = useState(readIntro);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [lakeHint, setLakeHint] = useState(false);
  const mapApi = useRef<MapApi | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!eingebettet) rootRef.current?.focus({ preventScroll: true });
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [eingebettet]);

  // Escape: erst Rückfrage oder Wahlergebnis schließen, dann die Auswahl, dann das Parlament
  // Eingebettet (Projektmodus) nur, wenn hier etwas zu schließen ist und der Fokus nicht woanders liegt –
  // sonst gehört Escape dem Projektmodus (etwa um das Ergebnis zu schließen)
  const escRef = useRef(() => {});
  const nimmtEsc = useRef<() => boolean>(() => true);
  useLayoutEffect(() => {
    escRef.current = () => {
      if (ask) setAsk(null);
      else if (election) setElection(null);
      else if (sel) setSel(null);
      else if (!eingebettet) onClose();
    };
    nimmtEsc.current = () => {
      if (!eingebettet) return true;
      const fokus = document.activeElement;
      return !!(ask || election || sel) && (!fokus || fokus === document.body || !!rootRef.current?.contains(fokus));
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !nimmtEsc.current()) return;
      e.preventDefault();
      e.stopPropagation();
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return el.blur();
      escRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const seats = seatsOf(state.shares);
  const ownOf = (id: string) => state.own.find((x) => x.id === id);
  const titleOf = (id: string) => {
    const m = measureOf(id);
    return m ? f.tl(m.title) : ownOf(id)?.title || t("Zurückgezogener Antrag", "Withdrawn motion");
  };
  const labelOf = (id: string) => {
    const m = measureOf(id);
    if (m) return String(m.n);
    const i = state.own.findIndex((x) => x.id === id);
    return i >= 0 ? String.fromCharCode(65 + i) : "·";
  };
  const placeOf = (id: string): P | null => ownOf(id)?.at ?? siteOf(id);
  const fly = (c: P | null, span: number) => {
    if (c) setFocus((x) => ({ c, span, n: (x?.n ?? 0) + 1 }));
  };
  const toTop = () => bodyRef.current?.scrollTo({ top: 0 });

  const select = (id: string | null, flyTo: boolean) => {
    setSel(id);
    setAsk(null);
    if (!id) return;
    setTab("agenda");
    const st = statusOf(state, id);
    const m = measureOf(id);
    setVariant(st.status === "open" ? (st.triedBase && m?.comp && !st.triedComp ? "comp" : "base") : (st.decision?.variant ?? "base"));
    toTop();
    if (flyTo) fly(placeOf(id), SPAN[id] ?? SPAN_SITE);
  };

  // gewählter Antrag: Beschluss bzw. Abstimmung über diese Fassung – sonst die Prognose
  const status = sel ? statusOf(state, sel) : null;
  const result = sel ? resultOf(state, sel, variant) : null;
  const snap = result ? stateAt(state, result) : state;
  const mo = sel ? motionOf(snap, sel, result ? result.variant : variant) : null;
  const tally = mo ? tallyOf(snap, mo) : null;

  // Entwurf eines eigenen Antrags: wird schon durchgerechnet, solange man schreibt
  const draftDistrict = draft.at ? districtAt(draft.at) : null;
  const draftOwn: OwnMeasure | null = draft.at && draftDistrict ? { id: DRAFT_ID, title: draft.title.trim(), desc: draft.desc.trim(), cat: draft.cat, cost: draft.cost, at: draft.at, district: draftDistrict } : null;
  const draftState: LengioneState | null = draftOwn ? { ...state, own: [...state.own, draftOwn] } : null;
  const draftMo = draftState ? motionOf(draftState, DRAFT_ID) : null;
  const draftTally = draftState && draftMo ? tallyOf(draftState, draftMo) : null;
  const openOwn = state.own.filter((o) => statusOf(state, o.id).status !== "passed").length;

  const vote = () => {
    if (!sel || !mo || result || status?.status !== "open") return;
    const r = decide(state, sel, mo.variant);
    if (!r.decision) return;
    onState(r.state);
    if (r.decision.ok) fly(placeOf(sel), SPAN[sel] ?? SPAN_SITE);
  };
  const runElection = () => {
    const r = elect(state);
    onState(r.state);
    setElection(r.result);
    setAsk(null);
    setSel(null);
    setDistrict(null);
    setMapMode("majority");
    toTop();
    mapApi.current?.fit();
  };
  const submitOwn = () => {
    if (!draftOwn || draft.title.trim().length < 3 || openOwn >= MAX_OWN) return;
    const o: OwnMeasure = { ...draftOwn, id: newOwnId() };
    onState({ ...state, own: [...state.own, o] });
    setDraft({ ...EMPTY_DRAFT, cat: draft.cat });
    setSel(o.id);
    setVariant("base");
    setTab("agenda");
    toTop();
  };
  const withdraw = (id: string) => {
    onState({ ...state, own: state.own.filter((x) => x.id !== id) });
    setSel(null);
  };
  const restart = () => {
    onState(freshLengione());
    setAsk(null);
    setSel(null);
    setElection(null);
    setDistrict(null);
    setDraft(EMPTY_DRAFT);
    setTab("agenda");
    setMapMode("majority");
    mapApi.current?.fit();
  };
  const showIntro = (on: boolean) => {
    setIntro(on);
    try {
      localStorage.setItem(INTRO_KEY, on ? "1" : "0");
    } catch {
      /* egal */
    }
  };
  const pickDistrict = (d: DistrictId | null, scroll: boolean) => {
    setDistrict(d);
    if (!d) return;
    if (scroll) document.getElementById(`wk-${d}`)?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
    else fly(DISTRICT_VIEW[d].c, DISTRICT_VIEW[d].span);
  };

  const onTap = (p: P, hit: string | null) => {
    if (tab === "own") {
      if (districtAt(p)) {
        setDraft((d) => ({ ...d, at: p }));
        setLakeHint(false);
      } else setLakeHint(true);
      return;
    }
    if (hit) return select(hit, false);
    if (tab === "districts") pickDistrict(districtAt(p), true);
  };

  const canApproval = (tab === "agenda" && !!sel) || (tab === "own" && !!draftOwn);
  const effMode: MapMode = canApproval && mapMode === "approval" ? "approval" : "majority";
  const chamberVotes = !election && tab === "agenda" && result && result.term === state.term ? result.votes : null;

  const tabs: [Tab, string][] = [
    ["agenda", t("Tagesordnung", "Agenda")],
    ["own", t("Eigener Antrag", "Own motion")],
    ["districts", t("Wahlkreise", "Constituencies")],
  ];

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role={eingebettet ? "region" : "dialog"}
      aria-modal={eingebettet ? undefined : true}
      aria-label={t("Stadtparlament Lengione", "Lengione city council")}
      className={`${eingebettet ? "absolute inset-0" : "fixed inset-0 z-[130]"} @container flex flex-col bg-[#F7F3EE] text-[#1C120C] outline-none transition-[opacity,transform] duration-300 ease-out ${shown ? "scale-100 opacity-100" : "scale-[0.985] opacity-0"}`}
    >
      <header className="flex h-14 shrink-0 items-center gap-4 border-b border-[#1C120C]/12 bg-[#FBF8F3] px-4 stack:h-12 stack:gap-2 stack:px-3 flat:h-11 flat:gap-3 flat:px-3 @max-[46rem]:gap-2 @max-[46rem]:px-2">
        <div className="min-w-0 flex-1 @max-[46rem]:hidden">
          <p className={`${LABEL} truncate`}>
            <span className="stack:hidden flat:hidden">{t("Rathaus von Lengione", "Lengione town hall")} · </span>
            {f.tv("{n}. Legislatur", "Term {n}", { n: state.term })}
          </p>
          <h2 className="truncate text-[1.02rem] font-bold leading-snug stack:text-[0.95rem] flat:text-[0.92rem]">{t("Stadtparlament", "City council")}</h2>
        </div>
        {/* die Bereiche des Parlaments: immer oben in der Kopfzeile */}
        {!election && (
          <div role="tablist" aria-label={t("Stadtparlament", "City council")} className="flex shrink-0 self-stretch [scrollbar-width:none] @max-[46rem]:min-w-0 @max-[46rem]:flex-1 @max-[46rem]:overflow-x-auto">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => {
                  setTab(id);
                  setAsk(null);
                  if (id !== "agenda") setSel(null);
                  toTop();
                }}
                className={`-mb-px whitespace-nowrap border-b-2 px-3 text-[0.84rem] font-semibold transition-colors stack:text-[0.78rem] flat:text-[0.78rem] @max-[46rem]:shrink-0 @max-[46rem]:px-2 @max-[46rem]:text-[0.78rem] ${tab === id ? "border-[#F26A21] text-[#1C120C]" : "border-transparent text-[#1C120C]/55 hover:text-[#1C120C]"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {election && <div className="flex-1 @min-[46rem]:hidden" />}
        <div className="w-[14rem] shrink-0 flat:w-[10rem] @max-[64rem]:w-[9rem] @max-[46rem]:w-[3.75rem]" title={t("Haushalt dieser Legislatur", "Budget for this term")}>
          <div className="flex items-baseline justify-between gap-2 text-[0.74rem]">
            <span className="font-semibold text-[#1C120C]/60 stack:hidden @max-[64rem]:hidden">{t("Haushalt frei", "Budget left")}</span>
            <span className="font-bold tabular-nums stack:ml-auto @max-[64rem]:ml-auto">{f.eur(state.budget)}</span>
          </div>
          <div className="mt-1 h-1.5 bg-[#1C120C]/10">
            <div className="h-full bg-[#1C120C] transition-[width] duration-500" style={{ width: `${(state.budget / TERM_BUDGET) * 100}%` }} />
          </div>
        </div>
        {!eingebettet && (
          <button type="button" onClick={onClose} className={`${BTN} shrink-0 stack:w-9 stack:px-0`} aria-label={t("Stadtparlament schließen", "Close the city council")}>
            <span className="stack:hidden">{t("Schließen", "Close")}</span>
            <span aria-hidden="true" className="text-[1.1rem] leading-none">
              ×
            </span>
          </button>
        )}
      </header>

      <div className="flex min-h-0 flex-1 stack:flex-col">
        {/* Stadtplan */}
        <div className="relative min-h-0 min-w-0 flex-1 bg-[#E4DCCB] stack:h-[44%] stack:flex-none">
          <CityMap
            apiRef={mapApi}
            t={t}
            lang={lang}
            state={tab === "own" && draftState ? draftState : state}
            selected={tab === "own" ? (draftOwn ? DRAFT_ID : null) : tab === "agenda" ? sel : null}
            variant={tab === "agenda" && mo ? mo.variant : "base"}
            mode={effMode}
            pick={tab === "own" ? draft.at : null}
            district={tab === "districts" ? district : null}
            focus={focus}
            picking={tab === "own"}
            reduced={reduced}
            label={t("Stadtplan von Lengione", "City map of Lengione")}
            onTap={onTap}
          />
          <div className="absolute left-3 top-3 flex items-center gap-1 border border-[#1C120C]/14 bg-[#FBF8F3] p-1 stack:left-2 stack:top-2 flat:left-2 flat:top-2" role="group" aria-label={t("Die Karte zeigt", "The map shows")}>
            {(
              [
                ["majority", t("Mehrheit", "Majority")],
                ["approval", t("Zustimmung", "Approval")],
              ] as [MapMode, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMapMode(id)}
                disabled={id === "approval" && !canApproval}
                aria-pressed={effMode === id}
                title={id === "approval" && !canApproval ? t("Wähle zuerst eine Maßnahme", "Choose a measure first") : undefined}
                className={`${seg(effMode === id)} h-8 px-2.5 stack:h-7 stack:px-2 stack:text-[0.72rem] flat:h-7 flat:px-2 flat:text-[0.72rem]`}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "own" && (
            <p className={`absolute left-1/2 top-3 max-w-[22rem] -translate-x-1/2 border px-3 py-1.5 text-center text-[0.8rem] font-semibold leading-5 stack:top-11 stack:w-[calc(100%-1rem)] stack:max-w-none flat:left-auto flat:right-2 flat:top-2 flat:w-[13rem] flat:translate-x-0 flat:text-[0.74rem] ${lakeHint ? "border-[#9B3322]/40 bg-[#FBEDE8] text-[#9B3322]" : "border-[#1C120C]/14 bg-[#FBF8F3]"}`}>
              {lakeHint ? t("Im See kann nichts gebaut werden – tippe auf ein Stück Stadt.", "Nothing can be built in the lake – tap somewhere in town.") : draft.at ? t("Gewählt. Tippe woanders hin, um den Ort zu ändern.", "Chosen. Tap somewhere else to change the place.") : t("Tippe auf die Karte: Wo soll dein Antrag umgesetzt werden?", "Tap the map: where should your motion be carried out?")}
            </p>
          )}
          <Legend f={f} mode={effMode} />
          <div className="absolute bottom-3 right-3 flex flex-col border border-[#1C120C]/14 bg-[#FBF8F3] stack:bottom-2 stack:right-2 flat:bottom-2 flat:right-2" role="group" aria-label={t("Kartenausschnitt", "Map view")}>
            <button type="button" onClick={() => mapApi.current?.zoom(1.6)} aria-label={t("Näher heran", "Zoom in")} className="h-9 w-9 text-lg font-semibold hover:bg-white flat:h-8 flat:w-8">
              +
            </button>
            <button type="button" onClick={() => mapApi.current?.zoom(1 / 1.6)} aria-label={t("Weiter weg", "Zoom out")} className="h-9 w-9 border-t border-[#1C120C]/10 text-lg font-semibold hover:bg-white flat:h-8 flat:w-8">
              −
            </button>
            <button type="button" onClick={() => mapApi.current?.fit()} aria-label={t("Ganze Stadt zeigen", "Show the whole city")} title={t("Ganze Stadt zeigen", "Show the whole city")} className="flex h-9 w-9 items-center justify-center border-t border-[#1C120C]/10 hover:bg-white flat:h-8 flat:w-8">
              <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M3 7.5V3h4.5M12.5 3H17v4.5M17 12.5V17h-4.5M7.5 17H3v-4.5" />
              </svg>
            </button>
          </div>
        </div>

        {/* Parlament */}
        <aside className={`flex ${eingebettet ? "w-[22rem] xl:w-[24rem]" : "w-[26rem] xl:w-[28rem]"} shrink-0 flex-col overflow-hidden border-l border-[#1C120C]/12 bg-[#FBF8F3] stack:min-h-0 stack:w-full stack:flex-1 stack:border-l-0 stack:border-t flat:w-[min(24rem,46vw)]`}>
          <Chamber f={f} seats={seats} votes={chamberVotes} reduced={reduced} />
          {election ? (
            <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto border-t border-[#1C120C]/12">
              <ElectionView f={f} result={election} titleOf={titleOf} nextTerm={state.term} onDone={() => setElection(null)} />
            </div>
          ) : (
            <>
              <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {tab === "agenda" && !sel && <Agenda f={f} state={state} intro={intro} onIntro={showIntro} onSelect={(id) => select(id, true)} labelOf={labelOf} openOwn={openOwn} />}
                {tab === "agenda" && sel && mo && status && tally && (
                  <Detail
                    f={f}
                    state={state}
                    mo={mo}
                    status={status}
                    tally={tally}
                    result={result}
                    label={labelOf(sel)}
                    mapMode={effMode}
                    withdrawable={!!ownOf(sel) && !state.decisions.some((d) => d.id === sel && (d.ok || d.term === state.term))}
                    onVariant={setVariant}
                    onVote={vote}
                    onBack={() => setSel(null)}
                    onShow={() => fly(placeOf(sel), SPAN[sel] ?? SPAN_SITE)}
                    onApproval={() => setMapMode("approval")}
                    onWithdraw={() => withdraw(sel)}
                  />
                )}
                {tab === "own" && <OwnForm f={f} draft={draft} onDraft={setDraft} district={draftDistrict} mo={draftMo} tally={draftTally} full={openOwn >= MAX_OWN} onSubmit={submitOwn} />}
                {tab === "districts" && <Districts f={f} state={state} seats={seats} active={district} onPick={(d) => pickDistrict(d, false)} />}
              </div>
              <footer className="shrink-0 border-t border-[#1C120C]/12 px-4 py-3 stack:px-3 stack:py-2 flat:py-2">
                {ask === "election" && (
                  <div>
                    <p className="text-[0.82rem] leading-5">
                      {state.decisions.some((d) => d.term === state.term)
                        ? t("Die Legislatur endet, Lengione wählt neu. Wer Beliebtes durchgesetzt hat, gewinnt Stimmen. Wer Unbeliebtes beschlossen oder Beliebtes blockiert hat, verliert.", "The term ends and Lengione votes again. Whoever pushed through popular measures gains votes. Whoever passed unpopular ones or blocked popular ones loses.")
                        : t("In dieser Legislatur wurde noch nichts abgestimmt – die Wahl ändert dann kaum etwas.", "Nothing has been voted on this term yet – the election will hardly change anything.")}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={runElection} className={`${BTN_GO} flex-1`}>
                        {t("Jetzt wählen", "Hold the election")}
                      </button>
                      <button type="button" onClick={() => setAsk(null)} className={`${BTN} h-10`}>
                        {t("Abbrechen", "Cancel")}
                      </button>
                    </div>
                  </div>
                )}
                {ask === "reset" && (
                  <div>
                    <p className="text-[0.82rem] leading-5">{t("Lengione neu beginnen? Alle Beschlüsse, eigenen Anträge und Wahlen werden gelöscht.", "Start Lengione over? All decisions, your own motions and elections will be deleted.")}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={restart} className={`${BTN} h-10 flex-1 border-[#9B3322]/45 text-[#9B3322] hover:border-[#9B3322]`}>
                        {t("Ja, neu beginnen", "Yes, start over")}
                      </button>
                      <button type="button" onClick={() => setAsk(null)} className={`${BTN} h-10`}>
                        {t("Abbrechen", "Cancel")}
                      </button>
                    </div>
                  </div>
                )}
                {!ask && (
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setAsk("election")} className={`${BTN} h-10 flex-1`}>
                      {t("Legislatur beenden: Wahl", "End the term: election")}
                    </button>
                    <button type="button" onClick={() => setAsk("reset")} className="shrink-0 text-[0.76rem] font-semibold text-[#1C120C]/50 hover:text-[#1C120C] hover:underline">
                      {t("Neu beginnen", "Start over")}
                    </button>
                  </div>
                )}
              </footer>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stadtplan: verschieben, zoomen, antippen
// ---------------------------------------------------------------------------

interface MapProps {
  apiRef: Ref<MapApi>;
  t: T;
  lang: TargetLang;
  state: LengioneState;
  selected: string | null;
  variant: Variant;
  mode: MapMode;
  pick: P | null;
  district: DistrictId | null;
  focus: Focus | null;
  picking: boolean;
  reduced: boolean;
  label: string;
  onTap: (p: P, hit: string | null) => void;
}

interface MapCtl {
  zoom: (f: number) => void;
  fit: () => void;
  focus: (c: P, span: number) => void;
  redraw: () => void;
}

function CityMap(props: MapProps) {
  const { apiRef, state, selected, variant, mode, pick, district, focus, lang } = props;
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  const ctl = useRef<MapCtl | null>(null);
  const [fonts, setFonts] = useState(false);
  useLayoutEffect(() => {
    latest.current = props;
  });
  useImperativeHandle(apiRef, () => ({ zoom: (k) => ctl.current?.zoom(k), fit: () => ctl.current?.fit() }), []);

  useEffect(() => {
    let alive = true;
    void loadCoverFonts().then(() => {
      if (alive) setFonts(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const c = canvasRef.current;
    const g = c?.getContext("2d");
    if (!wrap || !c || !g) return;
    /** Ansicht: Bildpunkte je Karteneinheit und linke obere Ecke */
    const v = { s: 1, ox: 0, oy: 0 };
    const size = { w: 0, h: 0 };
    let raf = 0;
    type Cam = { s: number; cx: number; cy: number };
    let tween: { from: Cam; to: Cam; t0: number } | null = null;
    const fitS = () => Math.min(size.w / MAP_W, size.h / MAP_H);
    const minS = () => fitS() * 0.9;
    const maxS = () => 4.5;
    const clamp = () => {
      v.s = Math.max(minS(), Math.min(maxS(), v.s));
      const vw = size.w / v.s;
      const vh = size.h / v.s;
      v.ox = vw >= MAP_W ? (MAP_W - vw) / 2 : Math.max(-vw * 0.12, Math.min(MAP_W - vw * 0.88, v.ox));
      v.oy = vh >= MAP_H ? (MAP_H - vh) / 2 : Math.max(-vh * 0.12, Math.min(MAP_H - vh * 0.88, v.oy));
    };
    const cam = (): Cam => ({ s: v.s, cx: v.ox + size.w / 2 / v.s, cy: v.oy + size.h / 2 / v.s });
    const setCam = (k: Cam) => {
      v.s = k.s;
      v.ox = k.cx - size.w / 2 / k.s;
      v.oy = k.cy - size.h / 2 / k.s;
      clamp();
    };
    const req = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const go = (to: Cam) => {
      if (latest.current.reduced) {
        tween = null;
        setCam(to);
      } else tween = { from: cam(), to, t0: performance.now() };
      req();
    };
    const view = () => ({ scale: v.s, ox: v.ox, oy: v.oy });
    const toMap = (x: number, y: number): P => [v.ox + x / v.s, v.oy + y / v.s];
    function paint() {
      raf = 0;
      if (!c || !g || !size.w || !size.h) return;
      if (tween) {
        const u = Math.min(1, (performance.now() - tween.t0) / 560);
        const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
        const { from, to } = tween;
        setCam({ s: Math.exp(Math.log(from.s) + (Math.log(to.s) - Math.log(from.s)) * e), cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e });
        if (u < 1) raf = requestAnimationFrame(paint);
        else tween = null;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.round(size.w * dpr);
      const H = Math.round(size.h * dpr);
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
      }
      const p = latest.current;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = "#E4DCCB";
      g.fillRect(0, 0, W, H);
      // nur das Kartenblatt bemalen
      const k = v.s * dpr;
      g.save();
      g.setTransform(k, 0, 0, k, -v.ox * k, -v.oy * k);
      g.beginPath();
      g.rect(0, 0, MAP_W, MAP_H);
      g.clip();
      drawLengione(g, { scale: v.s, ox: v.ox, oy: v.oy, dpr }, { t: p.t, state: p.state, selected: p.selected, variant: p.variant, mode: p.mode, pick: p.pick, district: p.district });
      g.restore();
    }
    /** Startansicht: ganze Stadt – auf kleinen Flächen (Handy) die Höhe gefüllt, Altstadt in der Mitte, damit man noch etwas lesen kann */
    const home = (): Cam => {
      const small = fitS() < 0.4 && size.w / size.h < MAP_W / MAP_H;
      const s = small ? Math.max(fitS(), (size.h / MAP_H) * 0.98) : fitS();
      return { s, cx: small ? 770 : MAP_W / 2, cy: MAP_H / 2 };
    };
    const zoomAt = (x: number, y: number, k: number, smooth: boolean) => {
      const [ux, uy] = toMap(x, y);
      const s = Math.max(minS(), Math.min(maxS(), v.s * k));
      // der Punkt unter dem Zeiger bleibt stehen
      const to = { s, cx: ux - (x - size.w / 2) / s, cy: uy - (y - size.h / 2) / s };
      if (smooth) go(to);
      else {
        tween = null;
        setCam(to);
        req();
      }
    };
    ctl.current = {
      zoom: (k) => zoomAt(size.w / 2, size.h / 2, k, true),
      fit: () => go(home()),
      focus: (p, span) => {
        if (!size.w) return;
        go({ s: Math.max(minS(), Math.min(maxS(), Math.min(size.w, size.h) / span)), cx: p[0], cy: p[1] });
      },
      redraw: req,
    };

    const ro = new ResizeObserver(() => {
      const r = wrap.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const first = !size.w;
      const keep = cam();
      size.w = r.width;
      size.h = r.height;
      setCam(first ? home() : keep);
      req();
    });
    ro.observe(wrap);

    // Zeiger: ziehen = verschieben, zwei Finger = zoomen, kurz tippen = auswählen
    const pts = new Map<number, { x: number; y: number }>();
    let down: { x: number; y: number; t: number; moved: boolean } | null = null;
    let pinch: { d: number; s: number; ux: number; uy: number } | null = null;
    const local = (e: { clientX: number; clientY: number }) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const hitAt = (q: P) => {
      const lp = latest.current;
      return markAt(q, view(), { state: lp.state, selected: lp.selected, variant: lp.variant });
    };
    const onDown = (e: PointerEvent) => {
      if (e.button > 0) return;
      c.setPointerCapture(e.pointerId);
      const p = local(e);
      pts.set(e.pointerId, p);
      tween = null;
      if (pts.size === 1) down = { ...p, t: performance.now(), moved: false };
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const [ux, uy] = toMap((a.x + b.x) / 2, (a.y + b.y) / 2);
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: v.s, ux, uy };
        if (down) down.moved = true;
      }
    };
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      const prev = pts.get(e.pointerId);
      if (!prev) {
        if (e.pointerType === "mouse") c.style.cursor = latest.current.picking ? "crosshair" : hitAt(toMap(p.x, p.y)) ? "pointer" : "grab";
        return;
      }
      pts.set(e.pointerId, p);
      if (pts.size === 1 && down) {
        if (!down.moved && Math.hypot(p.x - down.x, p.y - down.y) > 6) down.moved = true;
        if (down.moved) {
          v.ox -= (p.x - prev.x) / v.s;
          v.oy -= (p.y - prev.y) / v.s;
          clamp();
          req();
          c.style.cursor = "grabbing";
        }
      } else if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        v.s = Math.max(minS(), Math.min(maxS(), (pinch.s * d) / pinch.d));
        v.ox = pinch.ux - mx / v.s;
        v.oy = pinch.uy - my / v.s;
        clamp();
        req();
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size < 2) pinch = null;
      if (pts.size > 0) return;
      if (down && !down.moved && e.type === "pointerup" && performance.now() - down.t < 700) {
        const p = local(e);
        const q = toMap(p.x, p.y);
        latest.current.onTap(q, hitAt(q));
      }
      down = null;
      c.style.cursor = "";
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      // Trackpad-Zoom kommt als Rad mit Strg und kleinen Schritten
      const k = e.ctrlKey ? 0.012 : e.deltaMode === 1 ? 0.05 : 0.0018;
      zoomAt(p.x, p.y, Math.exp(-e.deltaY * k), false);
    };
    const onDbl = (e: MouseEvent) => {
      const p = local(e);
      zoomAt(p.x, p.y, 2, true);
    };
    const onKey = (e: KeyboardEvent) => {
      const step = 80 / v.s;
      if (e.key === "+" || e.key === "=") zoomAt(size.w / 2, size.h / 2, 1.5, true);
      else if (e.key === "-") zoomAt(size.w / 2, size.h / 2, 1 / 1.5, true);
      else if (e.key.startsWith("Arrow")) {
        tween = null;
        if (e.key === "ArrowLeft") v.ox -= step;
        if (e.key === "ArrowRight") v.ox += step;
        if (e.key === "ArrowUp") v.oy -= step;
        if (e.key === "ArrowDown") v.oy += step;
        clamp();
        req();
      } else return;
      e.preventDefault();
    };
    c.addEventListener("pointerdown", onDown);
    c.addEventListener("pointermove", onMove);
    c.addEventListener("pointerup", onUp);
    c.addEventListener("pointercancel", onUp);
    c.addEventListener("wheel", onWheel, { passive: false });
    c.addEventListener("dblclick", onDbl);
    c.addEventListener("keydown", onKey);
    return () => {
      ro.disconnect();
      c.removeEventListener("pointerdown", onDown);
      c.removeEventListener("pointermove", onMove);
      c.removeEventListener("pointerup", onUp);
      c.removeEventListener("pointercancel", onUp);
      c.removeEventListener("wheel", onWheel);
      c.removeEventListener("dblclick", onDbl);
      c.removeEventListener("keydown", onKey);
      cancelAnimationFrame(raf);
      ctl.current = null;
    };
  }, []);

  // neu zeichnen, wenn sich etwas ändert
  useEffect(() => {
    ctl.current?.redraw();
  }, [fonts, state, selected, variant, mode, pick, district, lang]);
  // zur gewählten Stelle fahren
  useEffect(() => {
    if (focus) ctl.current?.focus(focus.c, focus.span);
  }, [focus]);

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="img"
        aria-label={props.label}
        className={`block h-full w-full touch-none select-none outline-none transition-opacity duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#F26A21] ${fonts ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}

function Legend({ f, mode }: { f: Fmt; mode: MapMode }) {
  const { t } = f;
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-4.5rem)] border border-[#1C120C]/14 bg-[#FBF8F3] px-3 py-2 text-[0.72rem] leading-5 stack:bottom-2 stack:left-2 stack:px-2 stack:py-1 stack:text-[0.66rem] flat:bottom-2 flat:left-2 flat:px-2 flat:py-1 flat:text-[0.66rem]">
      {mode === "approval" ? (
        <>
          <p className="font-bold">{t("Zustimmung im Wahlkreis", "Approval in each constituency")}</p>
          <ul className="stack:flex stack:flex-wrap stack:gap-x-2 flat:flex flat:flex-wrap flat:gap-x-2">
            {APPROVAL_STEPS.map(([a, de, en]) => (
              <li key={a} className="flex items-center gap-1.5">
                <span className="h-2.5 w-3.5 border border-[#1C120C]/30" style={{ background: approvalColor(a) }} />
                {t(de, en)}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="font-bold stack:hidden flat:hidden">{t("Mehrheit im Wahlkreis", "Majority in each constituency")}</p>
          <ul className="stack:flex stack:gap-x-2.5 flat:flex flat:gap-x-2.5">
            {PARTIES.map((p) => (
              <li key={p.id} className="flex items-center gap-1.5">
                <span className="h-2.5 w-3.5" style={{ background: p.color }} />
                <span className="stack:hidden flat:hidden">{f.tl(p.name)}</span>
                <span className="hidden stack:inline flat:inline">{f.tl(p.short)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 flex items-center gap-1.5 stack:hidden flat:hidden">
            <span className="h-3 w-3 border border-[#1C120C] bg-white" />
            {t("zur Abstimmung", "up for a vote")}
            <span className="ml-2 h-3 w-3 bg-[#1C120C]" />
            {t("beschlossen", "passed")}
          </p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Parlament: 100 Sitze im Halbrund
// ---------------------------------------------------------------------------

const ROWS = [13, 17, 20, 23, 27];
/** Sitze von links nach rechts (nach Winkel), innen vor außen */
const SEAT_POS: { x: number; y: number; deg: number }[] = (() => {
  const out: { x: number; y: number; a: number; r: number }[] = [];
  ROWS.forEach((n, i) => {
    const r = 40 + i * 12;
    for (let k = 0; k < n; k++) {
      const a = Math.PI - ((k + 0.5) / n) * Math.PI;
      out.push({ x: 100 + Math.cos(a) * r, y: 98 - Math.sin(a) * r, a, r });
    }
  });
  out.sort((p, q) => q.a - p.a || p.r - q.r);
  return out.map((p) => ({ x: p.x, y: p.y, deg: 90 - (p.a * 180) / Math.PI }));
})();

function Chamber({ f, seats, votes, reduced }: { f: Fmt; seats: Record<PartyId, number>; votes: Record<PartyId, Vote> | null; reduced: boolean }) {
  const { t, tv, tl } = f;
  const owner: PartyId[] = [];
  for (const p of PARTIES) for (let i = 0; i < seats[p.id]; i++) owner.push(p.id);
  let yes = 0;
  if (votes) for (const p of PARTIES) if (votes[p.id] === "ja") yes += seats[p.id];
  return (
    <div className="flex shrink-0 items-center gap-4 px-4 pb-2.5 pt-3 stack:gap-3 stack:px-3 stack:py-2 flat:gap-3 flat:py-1.5">
      <svg viewBox="0 0 200 104" className="h-[6.5rem] w-auto shrink-0 stack:h-[4.4rem] flat:h-[4rem]" role="img" aria-label={PARTIES.map((p) => `${tl(p.name)}: ${seats[p.id]}`).join(", ")}>
        {SEAT_POS.map((s, i) => {
          const party = owner[i] ?? "lenguini";
          const color = partyOf(party).color;
          const v = votes?.[party];
          return (
            <rect
              key={i}
              x={s.x - 3.6}
              y={s.y - 3.6}
              width={7.2}
              height={7.2}
              transform={`rotate(${s.deg} ${s.x} ${s.y})`}
              style={{
                fill: v === "nein" ? "#FFFFFF" : color,
                fillOpacity: v === "enthaltung" ? 0.28 : 1,
                stroke: v === "nein" ? color : "transparent",
                strokeWidth: 1.3,
                transition: reduced ? "none" : "fill 380ms ease, fill-opacity 380ms ease, stroke 380ms ease",
                transitionDelay: reduced || !votes ? "0ms" : `${i * 7}ms`,
              }}
            />
          );
        })}
        <line x1={100} y1={4} x2={100} y2={60} stroke="#1C120C" strokeOpacity={0.55} strokeWidth={0.7} strokeDasharray="2 2" />
        <text x={100} y={86} textAnchor="middle" fontSize={22} fontWeight={700} fill="#1C120C">
          {votes ? yes : SEATS}
        </text>
        <text x={100} y={99} textAnchor="middle" fontSize={7.5} fontWeight={600} fill="#1C120C" fillOpacity={0.6}>
          {votes ? tv("Ja · {n} nötig", "yes · {n} needed", { n: MAJORITY }) : t("Sitze", "seats")}
        </text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-1 text-[0.8rem] stack:space-y-0.5 stack:text-[0.76rem] flat:space-y-0.5 flat:text-[0.74rem]">
        {PARTIES.map((p) => (
          <li key={p.id} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0" style={{ background: p.color }} />
            <span className="min-w-0 flex-1 truncate font-semibold">{votes ? tl(p.short) : tl(p.name)}</span>
            {votes && <VoteTag f={f} vote={votes[p.id]} small />}
            <span className="w-6 text-right font-bold tabular-nums">{seats[p.id]}</span>
          </li>
        ))}
        <li className="pt-0.5 text-[0.72rem] text-[#1C120C]/55 flat:hidden">{tv("Mehrheit: {n} von {all} Stimmen", "Majority: {n} of {all} votes", { n: MAJORITY, all: SEATS })}</li>
      </ul>
    </div>
  );
}

function VoteTag({ f, vote, small }: { f: Fmt; vote: Vote; small?: boolean }) {
  const { t } = f;
  const label = vote === "ja" ? t("Ja", "Yes") : vote === "nein" ? t("Nein", "No") : t("Enthaltung", "Abstains");
  const cls = vote === "ja" ? "border-[#1C120C] bg-[#1C120C] text-white" : vote === "nein" ? "border-[#9B3322]/60 bg-white text-[#9B3322]" : "border-[#1C120C]/20 bg-[#1C120C]/5 text-[#1C120C]/70";
  return <span className={`shrink-0 rounded-[2px] border px-1.5 font-bold uppercase tracking-[0.06em] ${small ? "text-[0.58rem] leading-4" : "text-[0.64rem] leading-5"} ${cls}`}>{label}</span>;
}

// ---------------------------------------------------------------------------
// Tagesordnung
// ---------------------------------------------------------------------------

function Agenda({ f, state, intro, onIntro, onSelect, labelOf, openOwn }: { f: Fmt; state: LengioneState; intro: boolean; onIntro: (on: boolean) => void; onSelect: (id: string) => void; labelOf: (id: string) => string; openOwn: number }) {
  const { t, tv, tl } = f;
  const rows = [...MEASURES.map((m) => ({ id: m.id, title: tl(m.title), own: false })), ...state.own.map((o) => ({ id: o.id, title: o.title, own: true }))];
  return (
    <div className="pb-4">
      {intro && (
        <div className="mx-4 mt-3 border border-[#1C120C]/12 bg-white px-3.5 py-3 text-[0.82rem] leading-5 stack:mx-3">
          <div className="flex items-start justify-between gap-2">
            <p className="font-bold">{t("So funktioniert das Stadtparlament", "How the city council works")}</p>
            <button type="button" onClick={() => onIntro(false)} aria-label={t("Hinweis schließen", "Close the note")} className="-mr-1.5 -mt-1.5 h-7 w-7 shrink-0 text-lg leading-none text-[#1C120C]/45 hover:text-[#1C120C]">
              ×
            </button>
          </div>
          <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[#4A2A18]">
            <li>{tv("100 Sitze: Ein Antrag braucht {n} Ja-Stimmen.", "100 seats: a motion needs {n} votes in favour.", { n: MAJORITY })}</li>
            <li>{t("Deine Lenguini-Partei (orange) stellt die Anträge – allein hat sie keine Mehrheit.", "Your Lenguini Party (orange) tables the motions – it has no majority on its own.")}</li>
            <li>{t("Jede Maßnahme hat ihren Ort in der Stadt: Die Nummern auf der Karte zeigen, wo gebaut würde.", "Every measure has its place in town: the numbers on the map show where it would be built.")}</li>
            <li>{t("Die anderen Parteien stimmen nach ihrem Programm, nach ihren Wählerinnen und Wählern und nach dem Geld. Kompromisse helfen.", "The other parties vote by their programme, their voters and the money. Compromises help.")}</li>
            <li>{t("Am Ende der Legislatur wird gewählt: Beliebtes bringt Stimmen – am meisten dort, wo gebaut wird.", "At the end of the term there is an election: popular measures win votes – most of all where they are built.")}</li>
          </ol>
        </div>
      )}
      <ul className="mt-2">
        {rows.map((r) => {
          const st = statusOf(state, r.id);
          const mo = motionOf(state, r.id, st.status === "passed" ? (st.decision?.variant ?? "base") : "base");
          if (!mo) return null;
          return (
            <li key={r.id}>
              <button type="button" onClick={() => onSelect(r.id)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white stack:px-3">
                <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border text-[0.74rem] font-bold ${st.status === "passed" ? "border-[#1C120C] bg-[#1C120C] text-white" : st.status === "rejected" ? "border-[#9B3322]/60 text-[#9B3322]" : "border-[#1C120C]/40 bg-white"}`}>{labelOf(r.id)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.88rem] font-semibold leading-snug">{r.title}</span>
                  <span className="mt-0.5 block text-[0.74rem] tabular-nums text-[#1C120C]/60">
                    {f.eur(mo.cost)} · {t("Zustimmung", "Approval")} {f.pct(overall(mo.appr))}
                    {r.own ? ` · ${t("eigener Antrag", "own motion")}` : ""}
                  </span>
                </span>
                <StatusTag f={f} status={st.status} term={st.decision?.term} now={state.term} />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="px-4 pt-2 text-[0.76rem] leading-5 text-[#1C120C]/55 stack:px-3">
        {openOwn < MAX_OWN && <p>{t("Eigene Idee für Lengione? Unter „Eigener Antrag“ bringst du sie ein.", "Your own idea for Lengione? Table it under “Own motion”.")}</p>}
        {!intro && (
          <button type="button" onClick={() => onIntro(true)} className={`${LINK} mt-1`}>
            {t("So funktioniert das Stadtparlament", "How the city council works")}
          </button>
        )}
      </div>
    </div>
  );
}

function StatusTag({ f, status, term, now }: { f: Fmt; status: string; term?: number; now: number }) {
  const { t, tv } = f;
  if (status === "passed")
    return <span className="mt-0.5 shrink-0 rounded-[2px] bg-[#1C120C] px-1.5 text-[0.62rem] font-bold uppercase leading-5 tracking-[0.06em] text-white">{term && term < now ? tv("gebaut · {n}. Leg.", "built · term {n}", { n: term }) : t("beschlossen", "passed")}</span>;
  if (status === "rejected") return <span className="mt-0.5 shrink-0 rounded-[2px] border border-[#9B3322]/50 px-1.5 text-[0.62rem] font-bold uppercase leading-5 tracking-[0.06em] text-[#9B3322]">{t("abgelehnt", "rejected")}</span>;
  return null;
}

function Detail(p: {
  f: Fmt;
  state: LengioneState;
  mo: Motion;
  status: ReturnType<typeof statusOf>;
  tally: Tally;
  result: Decision | null;
  label: string;
  mapMode: MapMode;
  withdrawable: boolean;
  onVariant: (v: Variant) => void;
  onVote: () => void;
  onBack: () => void;
  onShow: () => void;
  onApproval: () => void;
  onWithdraw: () => void;
}) {
  const { f, state, mo, status, tally, result, label } = p;
  const { t, tv, tl } = f;
  const m = measureOf(mo.id);
  const own = state.own.find((x) => x.id === mo.id);
  const cat = CATEGORIES.find((c) => c.id === mo.cat);
  const title = m ? tl(m.title) : (own?.title ?? "");
  const desc = m ? tl(m.desc) : (own?.desc ?? "");
  const place = m ? tl(m.place) : own ? tl(DISTRICTS.find((d) => d.id === own.district)!.name) : "";
  const open = status.status === "open";
  const poor = mo.cost > state.budget;
  const votes: Record<PartyId, Vote> = result ? result.votes : (Object.fromEntries(tally.stands.map((s) => [s.party, s.vote])) as Record<PartyId, Vote>);
  // nach einer gescheiterten Abstimmung: Was ist in dieser Legislatur noch möglich?
  const otherLeft = !!m?.comp && !!result && !result.ok && (result.variant === "base" ? !status.triedComp : !status.triedBase);
  return (
    <div className="px-5 pb-6 pt-3 stack:px-3">
      <button type="button" onClick={p.onBack} className={`${LINK} text-[0.8rem]`}>
        ← {t("Tagesordnung", "Agenda")}
      </button>
      <p className={`${LABEL} mt-3`}>
        {own ? tv("Eigener Antrag {n}", "Own motion {n}", { n: label }) : tv("Antrag {n}", "Motion {n}", { n: label })}
        {cat ? ` · ${tl(cat.name)}` : ""}
      </p>
      <h3 className="mt-1 text-[1.22rem] font-semibold leading-tight tracking-[-0.02em]">{title}</h3>
      {desc && <p className="mt-2 text-[0.86rem] leading-6 text-[#4A2A18]">{desc}</p>}
      <p className="mt-2 text-[0.82rem] leading-5">
        <span className="font-semibold">{t("Ort", "Where")}{f.colon}</span> {place}{" "}
        <button type="button" onClick={p.onShow} className={`${LINK} ml-1`}>
          {t("Auf der Karte zeigen", "Show on the map")}
        </button>
      </p>

      {m?.comp && (open || result?.variant === "comp") && (
        <div className="mt-4">
          <p className={LABEL}>{t("Fassung", "Version")}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {(
              [
                ["base", t("Ursprünglicher Antrag", "Original motion"), m.cost],
                ["comp", t("Kompromiss", "Compromise"), m.comp.cost],
              ] as [Variant, string, number][]
            ).map(([v, l, cost]) => (
              <button key={v} type="button" onClick={() => p.onVariant(v)} disabled={!open} aria-pressed={mo.variant === v} className={`${seg(mo.variant === v)} flex flex-col items-start px-2.5 py-1.5 text-left`}>
                <span>{l}</span>
                <span className={`text-[0.72rem] font-normal tabular-nums ${mo.variant === v ? "text-white/75" : "text-[#1C120C]/60"}`}>{f.eur(cost)}</span>
              </button>
            ))}
          </div>
          {mo.variant === "comp" && (
            <div className="mt-2 border-l-2 border-[#F26A21] bg-white px-3 py-2 text-[0.82rem] leading-5">
              <p className="font-semibold">{tl(m.comp.label)}</p>
              <p className="mt-0.5 text-[#4A2A18]">{tl(m.comp.desc)}</p>
            </div>
          )}
        </div>
      )}

      <Section title={t("Kosten", "Cost")}>
        <div className="flex items-baseline justify-between gap-2 text-[0.84rem]">
          <span className="text-[1.05rem] font-bold tabular-nums">{f.eur(mo.cost)}</span>
          {open && !result && <span className="tabular-nums text-[#1C120C]/60">{tv("frei: {n}", "left: {n}", { n: f.eur(state.budget) })}</span>}
        </div>
        {open && !result && (
          <div className="relative mt-1.5 h-2 bg-[#1C120C]/10" aria-hidden="true">
            <div className="absolute inset-y-0 left-0 bg-[#1C120C]/25" style={{ width: `${(state.budget / TERM_BUDGET) * 100}%` }} />
            <div className={`absolute inset-y-0 left-0 ${poor ? "bg-[#9B3322]" : "bg-[#1C120C]"}`} style={{ width: `${Math.min(100, (mo.cost / TERM_BUDGET) * 100)}%` }} />
          </div>
        )}
      </Section>

      <Section
        title={t("Zustimmung in der Bevölkerung", "Public approval")}
        aside={
          p.mapMode !== "approval" ? (
            <button type="button" onClick={p.onApproval} className={`${LINK} text-[0.74rem]`}>
              {t("auf der Karte", "on the map")}
            </button>
          ) : null
        }
      >
        <Approval f={f} appr={mo.appr} where={mo.where} />
      </Section>

      <Section title={result ? t("So haben die Parteien gestimmt", "How the parties voted") : t("So würden die Parteien stimmen", "How the parties would vote")}>
        <ul>
          {tally.stands.map((st) => (
            <StandRow key={st.party} f={f} st={{ ...st, vote: votes[st.party] }} seats={tally.seats[st.party]} />
          ))}
        </ul>
      </Section>

      <div className="mt-4 border border-[#1C120C]/14 bg-white p-3">
        <p className={LABEL}>{result ? t("Ergebnis der Abstimmung", "Result of the vote") : t("Prognose", "Forecast")}</p>
        <TallyBar seats={tally.seats} votes={votes} />
        {result ? (
          <div className="mt-2.5 text-[0.84rem] leading-5">
            <p className={`text-[1.02rem] font-bold ${result.ok ? "" : "text-[#9B3322]"}`}>{result.ok ? t("Angenommen", "Passed") : t("Abgelehnt", "Rejected")}</p>
            <p className="tabular-nums">{tv("{yes} Ja · {no} Nein · {abstain} Enthaltungen", "{yes} yes · {no} no · {abstain} abstentions", { yes: result.yes, no: result.no, abstain: result.abstain })}</p>
            <p className="mt-1 text-[#4A2A18]">
              {result.ok
                ? result.term < state.term
                  ? tv("Beschlossen in der {n}. Legislatur – die Stadt hat es gebaut.", "Passed in term {n} – the city has built it.", { n: result.term })
                  : t("Die Maßnahme wird gebaut – auf der Karte siehst du, wo.", "The measure will be built – the map shows where.")
                : otherLeft
                  ? result.variant === "base"
                    ? t("Versuch es mit dem Kompromiss – vielleicht stimmt dann eine weitere Partei zu.", "Try the compromise – perhaps another party will agree then.")
                    : t("Du kannst noch über den ursprünglichen Antrag abstimmen lassen.", "You can still put the original motion to the vote.")
                  : t("In dieser Legislatur kommt der Antrag nicht mehr auf die Tagesordnung – nach der Wahl wieder.", "The motion can’t return to the agenda this term – it can after the election.")}
            </p>
          </div>
        ) : (
          <p className="mt-2.5 text-[0.84rem] leading-5">
            {tally.ok ? tv("{yes} von 100 Stimmen dafür – die Mehrheit steht.", "{yes} of 100 votes in favour – there is a majority.", { yes: tally.yes }) : tv("Nur {yes} Ja-Stimmen – es fehlen {miss} für die Mehrheit.", "Only {yes} votes in favour – {miss} short of a majority.", { yes: tally.yes, miss: MAJORITY - tally.yes })}
          </p>
        )}
      </div>
      {open && !result && (
        <>
          <button type="button" onClick={p.onVote} disabled={poor} className={`${BTN_GO} mt-3 w-full`}>
            {t("Zur Abstimmung stellen", "Put it to the vote")}
          </button>
          {poor && <p className="mt-1.5 text-[0.78rem] text-[#9B3322]">{tv("Dafür reicht das Geld nicht: frei sind noch {n}.", "There isn’t enough money: {n} left.", { n: f.eur(state.budget) })}</p>}
        </>
      )}
      {p.withdrawable && (
        <button type="button" onClick={p.onWithdraw} className="mt-3 text-[0.78rem] font-semibold text-[#1C120C]/55 hover:text-[#1C120C] hover:underline">
          {t("Antrag zurückziehen", "Withdraw the motion")}
        </button>
      )}
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className={LABEL}>{title}</p>
        {aside}
      </div>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

function Approval({ f, appr, where }: { f: Fmt; appr: Record<DistrictId, number>; where: DistrictId[] }) {
  const { t, tl } = f;
  return (
    <div>
      <p className="text-[0.84rem]">
        <span className="text-[1.05rem] font-bold tabular-nums">{f.pct(overall(appr))}</span> <span className="text-[#1C120C]/60">{t("in ganz Lengione", "across Lengione")}</span>
      </p>
      {/* Namensspalte so breit wie der längste Name samt „Bauort“, damit auch „Vieille Ville  CHANTIER“ ganz zu lesen ist */}
      <ul className="mt-1.5 grid grid-cols-[minmax(0,max-content)_minmax(3rem,1fr)_2.6rem] gap-x-2 gap-y-1">
        {DISTRICTS.map((d) => {
          const a = appr[d.id];
          const here = where.includes(d.id);
          return (
            <li key={d.id} className="col-span-3 grid grid-cols-subgrid items-center text-[0.78rem]">
              <span className={`flex min-w-0 items-center gap-1 ${here ? "font-semibold" : ""}`}>
                <span className="truncate">{tl(d.name)}</span>
                {here && <span className="shrink-0 rounded-[2px] bg-[#F26A21] px-1 text-[0.56rem] font-bold uppercase leading-4 text-white">{t("Bauort", "site")}</span>}
              </span>
              <span className="relative h-2.5 bg-[#1C120C]/8">
                <span className="absolute inset-y-0 left-0 border-r border-[#1C120C]/45" style={{ width: `${a}%`, background: approvalColor(a) }} />
                <span className="absolute -inset-y-0.5 left-1/2 w-px bg-[#1C120C]/45" />
              </span>
              <span className="text-right font-semibold tabular-nums">{f.pct(a)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StandRow({ f, st, seats }: { f: Fmt; st: PartyStand; seats: number }) {
  const { t, tv, tl } = f;
  const p = partyOf(st.party);
  return (
    <li className="border-t border-[#1C120C]/10 py-2 first:border-t-0 first:pt-0.5">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 shrink-0" style={{ background: p.color }} />
        <span className="min-w-0 flex-1 text-[0.84rem] font-semibold">
          {tl(p.name)} <span className="font-normal text-[#1C120C]/55">· {tv("{n} Sitze", "{n} seats", { n: seats })}</span>
        </span>
        <VoteTag f={f} vote={st.vote} />
      </div>
      <ul className="mt-1 space-y-0.5 pl-5 text-[0.78rem] leading-5 text-[#4A2A18]">
        {st.party === "lenguini" ? (
          <li>{t("Deine Partei stellt den Antrag und stimmt mit Ja.", "Your party tables the motion and votes yes.")}</li>
        ) : (
          st.reasons.map((r, i) => (
            <li key={i} className={r.kind === "program" ? "italic" : ""}>
              {r.kind === "program"
                ? r.text
                  ? f.q(tl(r.text))
                  : ""
                : r.kind === "voters-for"
                  ? tv("Ihre Wählerinnen und Wähler sind zu {n} dafür.", "{n} of its voters are in favour.", { n: f.pct(r.value ?? 0) })
                  : r.kind === "voters-against"
                    ? tv("Nur {n} ihrer Wählerinnen und Wähler sind dafür.", "Only {n} of its voters are in favour.", { n: f.pct(r.value ?? 0) })
                    : tv("Kostet {n} des freien Geldes – zu viel auf einmal.", "Costs {n} of the money left – too much in one go.", { n: f.pct(r.value ?? 0) })}
            </li>
          ))
        )}
      </ul>
    </li>
  );
}

/** 100 Stimmen als Balken: Ja (in den Farben der Parteien), Enthaltung, Nein – und die Marke bei 51 */
function TallyBar({ seats, votes }: { seats: Record<PartyId, number>; votes: Record<PartyId, Vote> }) {
  const parts: { id: string; w: number; color: string; kind: Vote }[] = [];
  for (const kind of ["ja", "enthaltung", "nein"] as Vote[]) for (const p of PARTIES) if (votes[p.id] === kind) parts.push({ id: p.id, w: seats[p.id], color: p.color, kind });
  return (
    <div className="relative mt-2 flex h-4 w-full border border-[#1C120C]/30 bg-white" aria-hidden="true">
      {parts.map((x) => (
        <span key={x.id} className="h-full border-r border-white/70 last:border-r-0" style={{ width: `${x.w}%`, background: x.kind === "ja" ? x.color : x.kind === "enthaltung" ? "rgba(28,18,12,0.12)" : "#FFFFFF" }} />
      ))}
      <span className="absolute -bottom-1.5 -top-1.5 w-0.5 bg-[#1C120C]" style={{ left: `${MAJORITY}%` }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Eigener Antrag
// ---------------------------------------------------------------------------

function OwnForm({ f, draft, onDraft, district, mo, tally, full, onSubmit }: { f: Fmt; draft: Draft; onDraft: (fn: (d: Draft) => Draft) => void; district: DistrictId | null; mo: Motion | null; tally: Tally | null; full: boolean; onSubmit: () => void }) {
  const { t, tv, tl } = f;
  const ready = draft.title.trim().length >= 3 && !!district && !full;
  return (
    <div className="px-5 pb-6 pt-3 stack:px-3">
      <p className="text-[0.84rem] leading-6 text-[#4A2A18]">{t("Was braucht Lengione? Schreib deinen Antrag, wähle den Bereich und die Kosten – und tippe auf die Karte, wo er umgesetzt werden soll.", "What does Lengione need? Write your motion, choose the area and the cost – and tap the map where it should be carried out.")}</p>
      <label className="mt-3 block">
        <span className={LABEL}>{t("Titel", "Title")}</span>
        <input value={draft.title} maxLength={70} onChange={(e) => onDraft((d) => ({ ...d, title: e.target.value }))} placeholder={t("z. B. Ein Jugendzentrum am Hafen", "e.g. A youth centre by the harbour")} className={`${INPUT} h-10`} />
      </label>
      <label className="mt-3 block">
        <span className={LABEL}>{t("Worum geht es?", "What is it about?")}</span>
        <textarea value={draft.desc} maxLength={280} rows={3} onChange={(e) => onDraft((d) => ({ ...d, desc: e.target.value }))} placeholder={t("Ein, zwei Sätze: Was soll entstehen, und wem hilft es?", "One or two sentences: what should be created, and who does it help?")} className={`${INPUT} resize-none py-2 leading-6`} />
      </label>
      <div className="mt-3">
        <p className={LABEL}>{t("Bereich", "Area")}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" onClick={() => onDraft((d) => ({ ...d, cat: c.id }))} aria-pressed={draft.cat === c.id} className={`${seg(draft.cat === c.id)} h-8 px-2.5`}>
              {tl(c.name)}
            </button>
          ))}
        </div>
      </div>
      <label className="mt-3 block">
        <span className="flex items-baseline justify-between">
          <span className={LABEL}>{t("Kosten", "Cost")}</span>
          <span className="text-[0.9rem] font-bold tabular-nums">{f.eur(draft.cost)}</span>
        </span>
        <input type="range" min={10_000} max={1_500_000} step={10_000} value={draft.cost} onChange={(e) => onDraft((d) => ({ ...d, cost: Number(e.target.value) }))} className="mt-2 block w-full accent-[#1C120C]" />
      </label>
      <p className="mt-3 text-[0.84rem]">
        <span className="font-semibold">{t("Ort", "Where")}{f.colon}</span> {district ? tl(DISTRICTS.find((d) => d.id === district)!.name) : <span className="text-[#C65220]">{t("noch nicht gewählt – tippe auf die Karte", "not chosen yet – tap the map")}</span>}
      </p>

      {mo && tally && (
        <>
          <Section title={t("Geschätzte Zustimmung", "Estimated approval")}>
            <Approval f={f} appr={mo.appr} where={mo.where} />
          </Section>
          <Section title={t("So würden die Parteien stimmen", "How the parties would vote")}>
            <ul>
              {tally.stands.map((st) => (
                <StandRow key={st.party} f={f} st={st} seats={tally.seats[st.party]} />
              ))}
            </ul>
            <TallyBar seats={tally.seats} votes={Object.fromEntries(tally.stands.map((s) => [s.party, s.vote])) as Record<PartyId, Vote>} />
            <p className="mt-2.5 text-[0.82rem]">{tally.ok ? tv("{yes} Ja-Stimmen – das würde reichen.", "{yes} votes in favour – that would be enough.", { yes: tally.yes }) : tv("Nur {yes} Ja-Stimmen – so reicht es nicht.", "Only {yes} votes in favour – not enough like this.", { yes: tally.yes })}</p>
          </Section>
        </>
      )}
      <button type="button" onClick={onSubmit} disabled={!ready} className={`${BTN_GO} mt-4 w-full`}>
        {t("Antrag einbringen", "Table the motion")}
      </button>
      {full ? (
        <p className="mt-1.5 text-[0.78rem] text-[#9B3322]">{tv("Höchstens {n} offene eigene Anträge – bring erst einen durch oder zieh einen zurück.", "At most {n} open motions of your own – pass one or withdraw one first.", { n: MAX_OWN })}</p>
      ) : (
        !ready && <p className="mt-1.5 text-[0.76rem] text-[#1C120C]/55">{t("Dazu braucht es einen Titel und einen Ort auf der Karte.", "It needs a title and a place on the map.")}</p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Wahlkreise und Parteien
// ---------------------------------------------------------------------------

function SharesBar({ sh, h = "h-2.5" }: { sh: Record<PartyId, number>; h?: string }) {
  const sum = PARTIES.reduce((a, p) => a + sh[p.id], 0);
  return (
    <span className={`flex w-full ${h}`}>
      {PARTIES.map((p) => (
        <span key={p.id} className="h-full border-r border-white/80 last:border-r-0" style={{ width: `${(sh[p.id] / sum) * 100}%`, background: p.color }} />
      ))}
    </span>
  );
}

function Districts({ f, state, seats, active, onPick }: { f: Fmt; state: LengioneState; seats: Record<PartyId, number>; active: DistrictId | null; onPick: (d: DistrictId) => void }) {
  const { t, tv, tl } = f;
  const city = cityShares(state.shares);
  return (
    <div className="pb-5">
      <ul>
        {DISTRICTS.map((d) => {
          const sh = state.shares[d.id];
          const lead = leaderOf(sh);
          const likes = CATEGORIES.filter((c) => d.pref[c.id] >= 2).map((c) => tl(c.name));
          const dislikes = CATEGORIES.filter((c) => d.pref[c.id] <= -1).map((c) => tl(c.name));
          return (
            <li key={d.id} id={`wk-${d.id}`}>
              <button type="button" onClick={() => onPick(d.id)} aria-pressed={active === d.id} className={`block w-full border-l-2 px-4 py-3 text-left transition-colors hover:bg-white stack:px-3 ${active === d.id ? "border-[#F26A21] bg-white" : "border-transparent"}`}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-[0.92rem] font-semibold">{tl(d.name)}</span>
                  <span className="text-[0.72rem] text-[#1C120C]/55">{tv("{n} Einwohner", "{n} inhabitants", { n: f.num(d.pop) })}</span>
                </span>
                <span className="mt-1.5 block">
                  <SharesBar sh={sh} />
                </span>
                <span className="mt-1 flex flex-wrap gap-x-3 text-[0.74rem] tabular-nums">
                  {PARTIES.map((p) => (
                    <span key={p.id} className={`flex items-center gap-1 ${p.id === lead ? "font-bold" : ""}`}>
                      <span className="h-2 w-2" style={{ background: p.color }} />
                      {tl(p.short)} {f.pct(Math.round(sh[p.id]))}
                    </span>
                  ))}
                </span>
                <span className="mt-1.5 block text-[0.78rem] leading-5 text-[#4A2A18]">{tl(d.about)}</span>
                <span className="mt-1 block text-[0.74rem] leading-5">
                  {likes.length > 0 && (
                    <span className="block">
                      <span className="font-semibold">{t("Besonders wichtig", "Matters most")}{f.colon}</span> {likes.join(", ")}
                    </span>
                  )}
                  {dislikes.length > 0 && (
                    <span className="block">
                      <span className="font-semibold">{t("Eher skeptisch", "Rather sceptical")}{f.colon}</span> {dislikes.join(", ")}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mx-4 mt-2 border-t border-[#1C120C]/12 pt-3 stack:mx-3">
        <p className={LABEL}>{t("Ganz Lengione", "All of Lengione")}</p>
        <div className="mt-1.5">
          <SharesBar sh={city} h="h-3" />
        </div>
        <p className="mt-1 flex flex-wrap gap-x-3 text-[0.76rem] tabular-nums">
          {PARTIES.map((p) => (
            <span key={p.id}>
              {tl(p.short)} {f.pct(f.num(city[p.id], 1))} · {tv("{n} Sitze", "{n} seats", { n: seats[p.id] })}
            </span>
          ))}
        </p>
        <p className={`${LABEL} mt-5`}>{t("Die Parteien", "The parties")}</p>
        <ul className="mt-1.5 space-y-2">
          {PARTIES.map((p) => (
            <li key={p.id} className="flex gap-2 text-[0.78rem] leading-5">
              <span className="mt-1 h-3 w-3 shrink-0" style={{ background: p.color }} />
              <span>
                <span className="font-semibold">{tl(p.name)}{f.colon}</span> <span className="text-[#4A2A18]">{tl(p.about)}</span>
              </span>
            </li>
          ))}
        </ul>
        {state.elections.length > 0 && (
          <>
            <p className={`${LABEL} mt-5`}>{t("Bisherige Wahlen", "Past elections")}</p>
            <ul className="mt-1.5 space-y-1 text-[0.76rem] tabular-nums">
              {state.elections.map((e) => (
                <li key={e.term}>
                  <span className="font-semibold">{tv("Nach der {n}. Legislatur", "After term {n}", { n: e.term })}{f.colon}</span> {PARTIES.map((p) => `${tl(p.short)} ${e.seatsBefore[p.id]} → ${e.seatsAfter[p.id]}`).join(" · ")}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Wahl
// ---------------------------------------------------------------------------

function ElectionView({ f, result, titleOf, nextTerm, onDone }: { f: Fmt; result: ElectionResult; titleOf: (id: string) => string; nextTerm: number; onDone: () => void }) {
  const { t, tv, tl } = f;
  const gain = result.seatsAfter.lenguini - result.seatsBefore.lenguini;
  const headline =
    gain > 0 ? tv("Die Lenguini-Partei gewinnt {n} Sitze dazu.", "The Lenguini Party wins {n} more seats.", { n: gain }) : gain < 0 ? tv("Die Lenguini-Partei verliert {n} Sitze.", "The Lenguini Party loses {n} seats.", { n: -gain }) : t("Die Lenguini-Partei behält ihre Sitze.", "The Lenguini Party keeps its seats.");
  const signed = (x: number) => (x > 0 ? "+" : x < 0 ? "−" : "±") + f.num(Math.abs(x), 1);
  return (
    <div className="px-5 pb-6 pt-4 stack:px-3">
      <p className={LABEL}>{tv("Wahl nach der {n}. Legislatur", "Election after term {n}", { n: result.term })}</p>
      <h3 className="mt-1 text-[1.22rem] font-semibold leading-tight tracking-[-0.02em]">{headline}</h3>
      <ul className="mt-3 space-y-1 text-[0.84rem]">
        {PARTIES.map((p) => {
          const d = result.seatsAfter[p.id] - result.seatsBefore[p.id];
          return (
            <li key={p.id} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5" style={{ background: p.color }} />
              <span className="flex-1 font-semibold">{tl(p.name)}</span>
              <span className="tabular-nums">
                {result.seatsBefore[p.id]} → <span className="font-bold">{result.seatsAfter[p.id]}</span>
              </span>
              <span className={`w-9 text-right text-[0.76rem] font-bold tabular-nums ${d > 0 ? "text-[#1C120C]" : d < 0 ? "text-[#9B3322]" : "text-[#1C120C]/45"}`}>{d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "±0"}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[0.78rem] leading-5 text-[#4A2A18]">
        {result.seatsAfter.lenguini >= MAJORITY
          ? t("Die Lenguini-Partei hat jetzt allein die Mehrheit.", "The Lenguini Party now holds a majority on its own.")
          : tv("Für eine Mehrheit braucht die Lenguini-Partei weiter eine zweite Partei: Allein fehlen ihr {n} Sitze.", "The Lenguini Party still needs a second party for a majority: on its own it is {n} seats short.", { n: MAJORITY - result.seatsAfter.lenguini })}
      </p>
      <p className={`${LABEL} mt-5`}>{t("In den Wahlkreisen", "In the constituencies")}</p>
      <ul className="mt-1">
        {DISTRICTS.map((d) => {
          const b = result.before[d.id];
          const a = result.after[d.id];
          const la = leaderOf(a);
          const why = result.why[d.id] ?? [];
          return (
            <li key={d.id} className="border-t border-[#1C120C]/10 py-2.5 first:border-t-0">
              <div className="flex items-baseline justify-between gap-2 text-[0.86rem]">
                <span className="font-semibold">{tl(d.name)}</span>
                <span className="text-[0.78rem] tabular-nums">
                  {tl(partyOf("lenguini").short)} {f.pct(f.num(b.lenguini, 1))} → <span className="font-bold">{f.pct(f.num(a.lenguini, 1))}</span>
                </span>
              </div>
              <div className="mt-1 space-y-0.5" aria-hidden="true">
                <SharesBar sh={b} h="h-1.5" />
                <SharesBar sh={a} h="h-2.5" />
              </div>
              {leaderOf(b) !== la && <p className="mt-1 text-[0.76rem] font-semibold">{tv("Neue Mehrheit: {p}", "New majority: {p}", { p: tl(partyOf(la).name) })}</p>}
              {why.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-[0.74rem] leading-5 text-[#4A2A18]">
                  {why.map((w) => (
                    <li key={w.id} className="flex justify-between gap-2">
                      <span className="min-w-0 truncate">{titleOf(w.id)}</span>
                      <span className={`shrink-0 font-semibold tabular-nums ${w.delta < 0 ? "text-[#9B3322]" : ""}`}>{signed(w.delta)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[0.74rem] leading-5 text-[#1C120C]/55">{t("Oberer Balken: vor der Wahl, unterer: danach. Zahlen rechts: Prozentpunkte für die Lenguini-Partei durch diese Entscheidung.", "Upper bar: before the election, lower: after. Numbers on the right: percentage points for the Lenguini Party from this decision.")}</p>
      <button type="button" onClick={onDone} className={`${BTN_GO} mt-4 w-full`}>
        {tv("Weiter in die {n}. Legislatur", "On to term {n}", { n: nextTerm })}
      </button>
    </div>
  );
}
