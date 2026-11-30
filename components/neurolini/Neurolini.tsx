"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { DAY, GUESTS, GUEST_IDS, analyse, clockNow, guestChecks, guestTip, guestsFor, helpFor, sameWord, sentences, type Analysis, type Guest } from "@/lib/neurolini/kitchen";
import { DISHES, PRODUCTS } from "@/lib/neurolini/dishes";
import { LANGS, MODES, MODE_IDS, VOICE, type Lang, type Mode, type Text } from "@/lib/neurolini/lang";
import { EMPTY_WORK, resetNeurolini, setNeuroliniMode, updateWork, useNeurolini, workKey, type Work } from "@/lib/neurolini/store";
import { useT } from "@/lib/i18n";
import { ConceptNet, NetLegend, type NetLink, type NetNode } from "./ConceptNet";
import { MethodLogo, type Tech } from "@/components/TechniqueTrio";
import type { IconId } from "./icons";
import { KitchenScene, type SceneJar, type SceneSpeech } from "./KitchenScene";
import { ProductScene } from "./ProductScene";
import { SituationRoomCard } from "@/components/situation-rooms/SituationRoomCard";

/*
 * Neurolini – Lenguinis Küche, „Selbst kochen“ im Abschnitt Lerntechniken.
 *
 * Gebaut nach den drei Lerntechniken der Seite, nicht als Lückentext:
 *   A Feynman-Technik  Zutaten frei sammeln, dann den Begriff für drei Gäste erklären –
 *                      Verbindungen entstehen und vertiefen sich im Netz.
 *   B Situation Room   Anwendung im begehbaren Raum (politische Verhandlung) mit fertigem Produkt:
 *                      der Eröffnungsrede als Vermittler.
 *   C Active Recall    Den Begriff aus dem Gedächtnis erklären: erst einem Kindergartenkind, dann
 *                      jemandem aus der Oberstufe, dann der Politik. Nach jeder Antwort sagt man,
 *                      wie schwer es war – und die nächste Stufe kommt sofort.
 * Die Schritte bauen aufeinander auf, sind aber frei begehbar: Zutaten lassen sich jederzeit
 * nachlegen, Erklärungen jederzeit verfeinern. Gekocht wird in der Kochsprache (lang), die
 * NeuroliniSection auswählt; jede Sprache hat ihre eigene Arbeit pro Gericht.
 */

type Step = "collect" | "explain" | "project" | "served" | "recall";
type Rating = "hard" | "medium" | "easy";
const RATINGS: { id: Rating; name: Text }[] = [
  { id: "hard", name: ["Schwer", "Hard"] },
  { id: "medium", name: ["Mittel", "Intermediate"] },
  { id: "easy", name: ["Einfach", "Simple"] },
];
const RATING_NAME = Object.fromEntries(RATINGS.map((r) => [r.id, r.name])) as Record<Rating, Text>;
interface Recall {
  /** Welche der drei Stufen gerade dran ist (3 = fertig). */
  i: number;
  answer: string;
  ratings: Rating[];
}

/** So viele Zutaten braucht es mindestens – einfach reichen drei. */
const minIngredients = (mode: Mode) => (mode === "easy" ? 3 : 5);
/** So viele Gläser passen ins Regal. */
const MAX_INGREDIENTS = 15;
const SPRINT_MS = 120_000;

/** Wo es mit einem Gericht weitergeht: beim Produkt, beim Projekt, beim Erklären oder beim Sammeln. */
function startStep(w: Work | undefined, lang: Lang, mode: Mode): Step {
  if (!w) return "collect";
  const x = { ...EMPTY_WORK, ...w };
  if (x.served) return "served";
  const enough = x.ingredients.length >= minIngredients(mode);
  if (enough && guestsFor(mode).every((g) => guestChecks(g, analyse(x.explain[g] ?? "", x.ingredients, lang), lang).every((c) => c.ok))) return "project";
  if (enough && Object.keys(x.explain).length > 0) return "explain";
  return "collect";
}

// ---------------------------------------------------------------------------
// Kleine Bausteine
// ---------------------------------------------------------------------------
function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[1.5rem] border border-[#8F3A1F]/12 bg-[#FFFBF4]/90 p-5 shadow-[0_18px_44px_rgba(80,45,24,0.08)] ${className}`}>{children}</div>;
}

/** Kopf jeder Aufgabe: das Logo der Lerntechnik, damit klar ist, welche Methode gerade läuft. */
function MethodHead({ tech, name, extra }: { tech: Tech; name: string; extra?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <MethodLogo tech={tech} className="h-12 w-12" />
      <div className="min-w-0">
        <div className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">{extra}</div>
        <div className="font-serif text-lg font-semibold leading-tight text-[#1C120C]">{name}</div>
      </div>
    </div>
  );
}

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]";
const primaryBtn = `rounded-full bg-[#F26A21] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(242,106,33,0.3)] transition hover:bg-[#D4521A] disabled:cursor-not-allowed disabled:bg-[#8F3A1F]/25 disabled:shadow-none ${focusRing}`;
const secondaryBtn = `rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
const field = "w-full rounded-xl border border-[#8F3A1F]/20 bg-white px-3.5 py-3 text-base leading-7 text-[#1C120C] outline-none transition placeholder:text-[#3A1D12]/35 focus:border-[#F26A21]";

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className={`flex items-start gap-2 text-sm leading-6 ${ok ? "text-[#1C120C]" : "text-[#3A1D12]/60"}`}>
      <span className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${ok ? "border-[#F26A21] bg-[#F26A21] text-white" : "border-[#8F3A1F]/30"}`} aria-hidden="true">
        {ok && (
          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5">
            <path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <span>
        <span className="sr-only">{ok ? "✓ " : "○ "}</span>
        {children}
      </span>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Neurolini
// ---------------------------------------------------------------------------
export function Neurolini({
  lang,
  initialDish,
  onDish,
}: {
  lang: Lang;
  initialDish?: string;
  /** Meldet das gewählte Gericht, damit es beim Sprachwechsel erhalten bleibt. */
  onDish?: (id: string) => void;
}) {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  const data = useNeurolini();
  const mode: Mode = data.mode ?? "easy";
  const dishes = DISHES[lang][mode];
  const guests = guestsFor(mode);
  const MIN_INGREDIENTS = minIngredients(mode);
  const info = LANGS[lang];
  const voice = VOICE[lang];
  const [dishId, setDishId] = useState(dishes.some((d) => d.id === initialDish) ? initialDish! : dishes[0].id);
  const [step, setStep] = useState<Step>(() => startStep(data.work[workKey(lang, dishId)], lang, mode));
  const [guestChoice, setGuest] = useState<Guest>("toddler");
  const guest = guests.includes(guestChoice) ? guestChoice : guests[0];
  const [focus, setFocus] = useState<string | null>(null);
  const [entry, setEntry] = useState("");
  const [deHelp, setDeHelp] = useState<{ raw: string; words: string[] } | null>(null);
  const [addNote, setAddNote] = useState<Text | null>(null);
  const [sprintEnd, setSprintEnd] = useState<number | null>(null);
  const [recall, setRecall] = useState<Recall | null>(null);
  const [now, setNow] = useState(0);

  // Uhr: im Sprint jede halbe Sekunde, sonst jede Minute
  useEffect(() => {
    const tick = () => setNow(clockNow());
    const raf = requestAnimationFrame(tick);
    const id = window.setInterval(tick, sprintEnd ? 500 : 60_000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, [sprintEnd]);

  const dish = dishes.find((d) => d.id === dishId) ?? dishes[0];
  const key = workKey(lang, dish.id);
  const work: Work = data.work[key] ?? EMPTY_WORK;
  const ing = work.ingredients;

  // --- Was im Netz passiert ------------------------------------------------------
  const explained = Object.fromEntries(GUEST_IDS.map((g) => [g, analyse(work.explain[g] ?? "", ing, lang)])) as Record<Guest, Analysis>;
  const proj = analyse(work.project, ing, lang);
  const weights = new Map<string, number>();
  for (const a of [...GUEST_IDS.map((g) => explained[g]), proj]) for (const p of a.pairs) weights.set(p, (weights.get(p) ?? 0) + 1);
  for (const [k, b] of Object.entries(work.boost)) if (weights.has(k)) weights.set(k, weights.get(k)! + b);
  const links: NetLink[] = [...weights].map(([k, w]) => {
    const [a, b] = k.split("|");
    return { a, b, w };
  });
  const liveLinks = links.filter((l) => l.w > 0);
  const usedExplain = new Set(GUEST_IDS.flatMap((g) => explained[g].used));
  const usedProject = new Set(proj.used);
  const active = new Set(step === "explain" ? explained[guest].used : step === "project" ? proj.used : []);
  const nodes: NetNode[] = ing.map((label, i) => {
    const degree = liveLinks.filter((l) => l.a === label || l.b === label).length;
    return {
      label,
      used: usedExplain.has(i),
      project: usedProject.has(i),
      active: active.has(i),
      pruned: Boolean(work.served) && !usedExplain.has(i) && !usedProject.has(i) && degree === 0,
      degree,
    };
  });

  // --- Fortschritt -----------------------------------------------------------------
  const guestOk = (g: Guest) => guestChecks(g, explained[g], lang).every((c) => c.ok);
  const guestsDone = guests.filter(guestOk).length;
  const allGuests = guestsDone === guests.length;
  const canExplain = ing.length >= MIN_INGREDIENTS;
  const canProject = canExplain && allGuests;
  const [minWords, maxWords] = dish.project.words;
  const checksDone = dish.project.conditions.every((_, k) => work.checks[k]);
  const canServe = canProject && proj.words >= minWords && checksDone;
  const heat =
    step === "collect"
      ? Math.min(0.3, (ing.length / MIN_INGREDIENTS) * 0.3)
      : step === "explain"
        ? 0.3 + 0.4 * (guestsDone / guests.length)
        : step === "project"
          ? 0.7 + 0.3 * Math.min(1, proj.words / minWords)
          : 1;

  // --- Handlungen ----------------------------------------------------------------
  const chooseDish = (id: string) => {
    setDishId(id);
    onDish?.(id);
    setStep(startStep(data.work[workKey(lang, id)], lang, mode));
    setFocus(null);
    setRecall(null);
    setDeHelp(null);
    setEntry("");
    setAddNote(null);
    setSprintEnd(null);
  };

  const add = (raw: string, force = false) => {
    const w = raw.replace(/\|/g, "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 32);
    if (!w) return;
    if (sameWord(w, dish.word, lang)) {
      setAddNote(["Das ist der Begriff selbst – was fällt dir dazu ein?", "That's the concept itself – what does it make you think of?"]);
      return;
    }
    if (ing.includes(w)) {
      setEntry("");
      setDeHelp(null);
      return;
    }
    if (ing.length >= MAX_INGREDIENTS) {
      setAddNote([`Der Ring ist voll – ${MAX_INGREDIENTS} Zutaten reichen für ein gutes Gericht.`, `The ring is full – ${MAX_INGREDIENTS} ingredients are plenty for a good dish.`]);
      return;
    }
    if (!force) {
      const words = helpFor(w, lang);
      if (words.length) {
        setDeHelp({ raw: w, words });
        return;
      }
    }
    updateWork(key, (x) => ({ ...x, ingredients: [...x.ingredients, w] }));
    setEntry("");
    setDeHelp(null);
    setAddNote(null);
  };

  const remove = (label: string) => {
    updateWork(key, (x) => ({ ...x, ingredients: x.ingredients.filter((i) => i !== label), hard: x.hard.filter((k) => !k.split("|").includes(label)) }));
    if (focus === label) setFocus(null);
  };

  const serve = () => {
    if (!canServe) return;
    updateWork(key, (x) => ({ ...x, served: clockNow() }));
    setStep("served");
    setFocus(null);
  };

  // C: dreimal derselbe Begriff, jedes Mal für ein anspruchsvolleres Publikum
  const recallPrompts = voice.recallPrompts(dish.word);
  const recallPairs = recall && recall.i < recallPrompts.length ? analyse(recall.answer, ing, lang).pairs.filter((k) => weights.has(k)) : [];

  const startRecall = () => {
    setRecall({ i: 0, answer: "", ratings: [] });
    setStep("recall");
    setFocus(null);
  };

  const rate = (rating: Rating) => {
    if (!recall) return;
    // Was aus dem Gedächtnis wieder verbunden wurde, wird dicker
    if (recallPairs.length) updateWork(key, (x) => ({ ...x, boost: recallPairs.reduce((b, k) => ({ ...b, [k]: (b[k] ?? 0) + 1 }), x.boost) }));
    const ratings = [...recall.ratings, rating];
    if (ratings.length < recallPrompts.length) {
      setRecall({ i: ratings.length, answer: "", ratings });
      return;
    }
    updateWork(key, (x) => ({ ...x, recall: { at: clockNow(), known: ratings.filter((r) => r === "easy").length, total: ratings.length } }));
    setRecall({ ...recall, i: ratings.length, ratings });
  };

  // --- Bildunterschrift ------------------------------------------------------------
  const netFocus = focus;
  const caption = (() => {
    if (focus) {
      const node = nodes.find((x) => x.label === focus);
      if (!node) return null;
      const partners = liveLinks.filter((l) => l.a === focus || l.b === focus).map((l) => (l.a === focus ? l.b : l.a));
      return (
        <p>
          <span className="font-bold text-[#1C120C]">{focus}</span> ·{" "}
          {partners.length
            ? t(`verbunden mit ${partners.join(", ")}`, `linked with ${partners.join(", ")}`)
            : node.pruned
              ? t("nie verbunden – verblasst", "never linked – fading")
              : t("noch nicht verbunden: Benutz die Zutat in einem Satz mit einer anderen.", "not linked yet: use it in one sentence with another ingredient.")}
          {node.project && t(" · steckt im Projekt", " · part of the project")}
        </p>
      );
    }
    const text: Record<Exclude<Step, "served">, Text> = {
      collect: ["Jeder Einfall wird eine Zutat. Verbunden wird beim Erklären.", "Every idea becomes an ingredient. Linking happens when you explain."],
      explain: [
        "Zwei Zutaten, die im Satz aufeinanderfolgen, verbinden sich. Kommt die Verbindung wieder vor, wird sie dicker.",
        "Two ingredients that follow each other in a sentence get linked. When the link comes back, it gets thicker.",
      ],
      project: ["Was im Projekt steckt, wird orange: Aus deinen Wörtern wird ein eigenes Gericht.", "What is in the project turns orange: your words become your own dish."],
      recall: ["Aus dem Gedächtnis: Jede Verbindung, die du beim Erklären wieder abrufst, wird dicker.", "From memory: every link you retrieve while explaining gets thicker."],
    };
    return <p>{tt(text[step === "served" ? "project" : step])}</p>;
  })();

  // --- Schritte --------------------------------------------------------------------
  const STEPS: { id: Exclude<Step, "served">; tech: string; name: Text; icon: IconId; open: boolean; done: boolean }[] = [
    { id: "collect", tech: "A", name: ["Zutaten sammeln", "Gather ingredients"], icon: "net", open: true, done: canExplain },
    { id: "explain", tech: "A", name: mode === "easy" ? ["Einfach erklären", "Explain simply"] : ["Für drei Gäste erklären", "Explain to three guests"], icon: "net", open: canExplain, done: allGuests },
    { id: "project", tech: "B", name: ["Situation Room", "Situation Room"], icon: "sheet", open: canProject, done: Boolean(work.served) },
    { id: "recall", tech: "C", name: ["Nachkochen", "Re-cook"], icon: "recall", open: Boolean(work.served), done: Boolean(work.recall) },
  ];

  const ingredientInput = (compact: boolean) => (
    <form
      className={compact ? "flex gap-2" : "mt-4 flex gap-2"}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        add(entry);
      }}
    >
      <input
        type="text"
        value={entry}
        onChange={(e) => {
          setEntry(e.target.value);
          setDeHelp(null);
          setAddNote(null);
        }}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={40}
        lang={lang}
        aria-label={tt(info.field)}
        placeholder={compact ? t("Zutat nachlegen …", "Add an ingredient …") : tt(info.aWord)}
        className={`${field} ${compact ? "py-2 text-sm" : ""}`}
      />
      <button type="submit" className={`${compact ? secondaryBtn : primaryBtn} shrink-0`}>
        {t("Dazu", "Add")}
      </button>
    </form>
  );

  const helpRow = (deHelp || addNote) && (
    <div className="mt-2 text-sm leading-6 text-[#8F3A1F]" aria-live="polite">
      {addNote && tt(addNote)}
      {deHelp && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span>{t(`„${deHelp.raw}“ ${info.inLang[0]}:`, `“${deHelp.raw}” ${info.inLang[1]}:`)}</span>
          {deHelp.words.map((w) => (
            <button key={w} type="button" lang={lang} onClick={() => add(w, true)} className={`rounded-full border border-[#F26A21] bg-white px-2.5 py-0.5 font-semibold text-[#1C120C] ${focusRing}`}>
              {w}
            </button>
          ))}
          <button type="button" onClick={() => add(deHelp.raw, true)} className="text-xs underline underline-offset-2">
            {t("so übernehmen", "keep as is")}
          </button>
        </div>
      )}
    </div>
  );

  const panel = (() => {
    // ---------------- C · Nachkochen ----------------
    if (step === "recall") {
      const head = <MethodHead tech="C" name="Active Recall" extra={t("Lerntechnik C", "Technique C")} />;
      if (!recall) {
        return (
          <div>
            {head}
            <h4 className="mt-2 font-serif text-2xl text-[#1C120C]">{t("Nachkochen", "Re-cook")}</h4>
            <p className="mt-2 text-sm leading-6 text-[#3A1D12]/80">
              {t(
                `„${dish.word}“ dreimal aus dem Gedächtnis erklären, ohne nachzusehen – für ein Kindergartenkind, für die Oberstufe, für die Politik. Nach jeder Antwort: Wie schwer war es? Dann kommt direkt die nächste Stufe.`,
                `Explain “${dish.word}” three times from memory, without looking – to a kindergarten kid, a high school student, a politician. After each answer: how hard was it? Then the next level follows straight away.`,
              )}
            </p>
            <ol className="mt-3 space-y-1.5">
              {recallPrompts.map((q, k) => (
                <li key={k} lang={lang} className="flex items-start gap-2 font-serif text-[0.98rem] leading-snug text-[#1C120C]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1C120C] font-sans text-[0.65rem] font-bold text-white">{k + 1}</span>
                  {q}
                </li>
              ))}
            </ol>
            <button type="button" className={`${primaryBtn} mt-4`} onClick={startRecall}>
              {t("Los geht's", "Let's go")}
            </button>
          </div>
        );
      }
      if (recall.i >= recallPrompts.length) {
        const hard = recall.ratings.filter((r) => r === "hard").length;
        return (
          <div aria-live="polite">
            {head}
            <h4 className="mt-2 font-serif text-2xl text-[#1C120C]">{t("Dreimal aus dem Gedächtnis erklärt", "Explained three times from memory")}</h4>
            <ul className="mt-3 space-y-2">
              {recallPrompts.map((q, k) => (
                <li key={k} className="flex items-start justify-between gap-3">
                  <span lang={lang} className="font-serif text-[0.98rem] leading-snug text-[#1C120C]">
                    {q}
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${recall.ratings[k] === "easy" ? "bg-[#F26A21] text-white" : recall.ratings[k] === "hard" ? "bg-[#1C120C] text-white" : "border border-[#8F3A1F]/25 text-[#3A1D12]"}`}>
                    {tt(RATING_NAME[recall.ratings[k]])}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm leading-6 text-[#3A1D12]/80">
              {hard
                ? t(
                    "Was schwer war, in ein paar Tagen noch einmal nachkochen – mit etwas Abstand bleibt am meisten hängen. Jede Verbindung, die du wieder abgerufen hast, ist im Netz dicker geworden.",
                    "Re-cook what was hard again in a few days – a little distance makes the most of it stick. Every link you retrieved is thicker in the network now.",
                  )
                : t(
                    "Jede Verbindung, die du wieder abgerufen hast, ist im Netz dicker geworden. In ein paar Tagen noch einmal – mit etwas Abstand bleibt am meisten hängen.",
                    "Every link you retrieved is thicker in the network now. Once more in a few days – a little distance makes the most of it stick.",
                  )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={primaryBtn} onClick={() => setStep("served")}>
                {t("Zur Eröffnungsrede", "To the opening statement")}
              </button>
              <button type="button" className={secondaryBtn} onClick={startRecall}>
                {t("Noch einmal", "Once more")}
              </button>
            </div>
          </div>
        );
      }
      const ready = recall.answer.trim().length >= 3;
      return (
        <div>
          <div className="flex items-center justify-between gap-3">
            {head}
            <span className="flex shrink-0 gap-1" aria-label={`${recall.i + 1} / ${recallPrompts.length}`}>
              {recallPrompts.map((_, k) => (
                <span key={k} className={`h-1.5 w-6 rounded-full ${k < recall.i ? "bg-[#F26A21]" : k === recall.i ? "bg-[#1C120C]" : "bg-[#8F3A1F]/15"}`} />
              ))}
            </span>
          </div>
          <p key={recall.i} lang={lang} className="mt-3 font-serif text-xl leading-snug text-[#1C120C]" aria-live="polite">
            {recallPrompts[recall.i]}
          </p>
          <p className="mt-1 text-xs text-[#3A1D12]/60">{t("Aus dem Gedächtnis – ohne nachzusehen.", "From memory – without looking.")}</p>
          <textarea
            key={`a${recall.i}`}
            value={recall.answer}
            onChange={(e) => setRecall({ ...recall, answer: e.target.value })}
            rows={4}
            spellCheck
            autoFocus={recall.i > 0}
            lang={lang}
            aria-label={t("Deine Erklärung", "Your explanation")}
            className={`${field} mt-3 font-serif`}
          />
          <p className="mt-1.5 min-h-5 text-xs leading-5 text-[#6B3B24]">
            {recallPairs.length > 0 && (
              <>
                <span className="font-semibold">{t("Wieder abgerufen:", "Retrieved again:")}</span> {recallPairs.map((k) => k.replace("|", " – ")).join(" · ")}
              </>
            )}
          </p>
          <p className="mt-2 text-sm font-semibold text-[#3A1D12]">{t("Wie schwer war das?", "How hard was that?")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {RATINGS.map((r) => (
              <button key={r.id} type="button" className={secondaryBtn} disabled={!ready} onClick={() => rate(r.id)}>
                {tt(r.name)}
              </button>
            ))}
          </div>
        </div>
      );
    }

    // ---------------- B · Projekt ----------------
    if (step === "project") {
      const pct = Math.min(1, proj.words / maxWords);
      return (
        <div>
          <MethodHead tech="B" name="Situation Rooms" extra={`${t("Lerntechnik B", "Technique B")} · ${tt(PRODUCTS[dish.project.product])}`} />
          <div className="mt-3">
            <SituationRoomCard roomId="frieden" spot="vertrag" task={dish.project.task} taskLang={lang} compact />
          </div>
          <h4 lang={lang} className="mt-4 font-serif text-2xl leading-tight text-[#1C120C]">
            {dish.project.title}
          </h4>
          <fieldset className="mt-3">
            <legend className="text-xs font-semibold text-[#8F3A1F]">{t("Deine Vorgaben – abhaken, wenn erledigt", "Your brief – tick off when done")}</legend>
            <ul className="mt-1.5 space-y-1.5">
              {dish.project.conditions.map((c, k) => (
                <li key={k}>
                  <label lang={lang} className="flex cursor-pointer items-start gap-2 text-sm leading-6 text-[#1C120C]">
                    <input
                      type="checkbox"
                      checked={Boolean(work.checks[k])}
                      onChange={(e) =>
                        updateWork(key, (x) => {
                          const checks = [...x.checks];
                          checks[k] = e.target.checked;
                          return { ...x, checks };
                        })
                      }
                      className="mt-1 h-4 w-4 accent-[#F26A21]"
                    />
                    {c}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          {/* Die Lage im Situation Room steht schon da, darunter beginnt die eigene Eröffnungsrede */}
          <div lang={lang} className="mt-3 overflow-hidden rounded-xl border border-[#8F3A1F]/20 bg-[#FFFDF8] transition focus-within:border-[#F26A21]">
            <div className="flex items-baseline justify-between gap-3 border-b border-[#8F3A1F]/10 bg-[#1C120C] px-4 py-1.5 text-[0.6rem] font-bold uppercase tracking-[0.24em] text-[#F6A160]">
              <span>{dish.who}</span>
              <span>{voice.paper.statement}</span>
            </div>
            <p className="px-4 pt-3 font-serif text-[0.98rem] italic leading-7 text-[#3A1D12]/80">{dish.project.setting}</p>
            <textarea
              value={work.project}
              onChange={(e) => updateWork(key, (x) => ({ ...x, project: e.target.value }))}
              rows={7}
              spellCheck
              lang={lang}
              aria-label={t(`${dish.project.title} – deine Eröffnungsrede`, `${dish.project.title} – your opening statement`)}
              placeholder={t("… hier beginnt deine Eröffnungsrede.", "… your opening statement starts here.")}
              className="block w-full resize-y bg-transparent px-4 pb-3 pt-2 font-serif text-base leading-7 text-[#1C120C] outline-none placeholder:text-[#3A1D12]/40"
            />
          </div>
          <div className="mt-2 flex items-center gap-3 text-xs text-[#6B3B24]">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#8F3A1F]/12">
              <span className={`block h-full rounded-full transition-[width] ${proj.words > maxWords ? "bg-[#8F3A1F]" : "bg-[#F26A21]"}`} style={{ width: `${Math.round(pct * 100)}%` }} />
            </span>
            <span className="shrink-0 font-semibold">
              {proj.words} / {minWords}–{maxWords} {t("Wörter", "words")}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label={t("Zutaten im Text", "Ingredients in the text")}>
            {ing.map((w, i) => (
              <span
                key={w}
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${usedProject.has(i) ? "bg-[#F26A21] text-white" : "border border-[#8F3A1F]/15 text-[#3A1D12]/55"}`}
              >
                {w}
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-[#3A1D12]/55">
            {t(`${usedProject.size} von ${ing.length} Zutaten stecken im Text.`, `${usedProject.size} of ${ing.length} ingredients are in the text.`)}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className={`${primaryBtn} px-7`} disabled={!canServe} onClick={serve}>
              {work.served ? t("Neu servieren", "Serve again") : t("Servieren", "Serve")}
            </button>
            {!canServe && (
              <span className="text-xs leading-5 text-[#3A1D12]/60">
                {proj.words < minWords
                  ? t(`Noch ${minWords - proj.words} Wörter.`, `${minWords - proj.words} more words.`)
                  : t("Hak alle Vorgaben ab, die du erfüllt hast.", "Tick off every point of the brief you've covered.")}
              </span>
            )}
            {canServe && proj.words > maxWords && <span className="text-xs text-[#8F3A1F]">{t("Etwas lang – kürzen macht es stärker.", "A bit long – trimming makes it stronger.")}</span>}
          </div>
        </div>
      );
    }

    // ---------------- A · Erklären ----------------
    if (step === "explain") {
      const a = explained[guest];
      const checks = guestChecks(guest, a, lang);
      return (
        <div>
          <MethodHead tech="A" name={t("Feynman-Technik", "Feynman technique")} extra={t("Lerntechnik A", "Technique A")} />
          <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{mode === "easy" ? t("Für ein Kleinkind erklären", "Explain it to a toddler") : t("Für drei Gäste erklären", "Explain to three guests")}</h4>
          <p className="mt-1.5 text-sm leading-6 text-[#3A1D12]/80">
            {mode === "easy"
              ? t(`Erklär „${dish.word}“ ${info.inLang[0]}, ganz einfach – in deinen eigenen Worten.`, `Explain “${dish.word}” ${info.inLang[1]}, very simply – in your own words.`)
              : t(`Erklär „${dish.word}“ ${info.inLang[0]} – dreimal, jedes Mal anders, in deinen eigenen Worten.`, `Explain “${dish.word}” ${info.inLang[1]} – three times, each time differently, in your own words.`)}
          </p>
          {guests.length > 1 && (
          <div className="mt-4 grid grid-cols-3 gap-1.5" role="tablist" aria-label={t("Gäste", "Guests")}>
            {guests.map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={guest === g}
                onClick={() => setGuest(g)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold transition ${focusRing} ${
                  guest === g ? "border-[#F26A21] bg-white text-[#1C120C]" : "border-[#8F3A1F]/12 bg-white/50 text-[#6B3B24] hover:border-[#F26A21]/50"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${guestOk(g) ? "bg-[#F26A21]" : "bg-[#8F3A1F]/20"}`} aria-hidden="true" />
                {tt(GUESTS[g].name)}
              </button>
            ))}
          </div>
          )}
          <p className="mt-3 text-xs leading-5 text-[#6B3B24]">{tt(guestTip(guest, lang))}</p>
          <textarea
            key={guest}
            value={work.explain[guest] ?? ""}
            onChange={(e) => updateWork(key, (x) => ({ ...x, explain: { ...x.explain, [guest]: e.target.value } }))}
            rows={4}
            spellCheck
            lang={lang}
            aria-label={t(`Erklärung für: ${GUESTS[guest].name[0]}`, `Explanation for: ${GUESTS[guest].name[1]}`)}
            placeholder={dish.opener}
            className={`${field} mt-2 font-serif`}
          />
          <ul className="mt-3 space-y-1">
            {checks.map((c) => (
              <Check key={c.label[0]} ok={c.ok}>
                {tt(c.label)}
              </Check>
            ))}
          </ul>
          {a.pairs.length > 0 && (
            <p className="mt-3 text-xs leading-5 text-[#6B3B24]">
              <span className="font-semibold">{t("Verbunden in diesem Text:", "Linked in this text:")}</span> {a.pairs.map((k) => k.replace("|", " – ")).join(" · ")}
            </p>
          )}

          <button type="button" className={`${primaryBtn} mt-5`} disabled={!canProject} onClick={() => setStep("project")}>
            {t("Weiter: B · Projekt", "Next: B · Project")}
          </button>
          {!canProject && guests.length > 1 && <p className="mt-2 text-xs text-[#3A1D12]/55">{t(`${guestsDone} von ${guests.length} Gästen sind zufrieden.`, `${guestsDone} of ${guests.length} guests are satisfied.`)}</p>}
        </div>
      );
    }

    // ---------------- A · Sammeln ----------------
    const sprintLeft = sprintEnd ? Math.max(0, sprintEnd - now) : 0;
    const pantry = dish.pantry.filter((w) => !ing.includes(w.toLowerCase()));
    return (
      <div>
        <MethodHead tech="A" name={t("Feynman-Technik", "Feynman technique")} extra={t("Lerntechnik A", "Technique A")} />
        <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{t("Zutaten sammeln", "Gather ingredients")}</h4>
        <p lang={lang} className="mt-2 font-serif text-lg italic leading-snug text-[#4A2A18]">
          {dish.prompt}
        </p>
        <p className="mt-2 text-sm leading-6 text-[#3A1D12]/75">
          {t(
            `Schreib ${info.everyWord[0]} auf, das dir einfällt – ohne zu bewerten. Fehlt dir ein Wort, tipp es auf Deutsch.`,
            `Write down ${info.everyWord[1]} that comes to mind – without judging. Missing a word? Type it in German.`,
          )}
        </p>
        {ingredientInput(false)}
        {helpRow}
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {ing.map((w) => (
            <li key={w} lang={lang} className="flex items-center gap-1 rounded-full border border-[#F26A21]/40 bg-white py-0.5 pl-2.5 pr-1 text-sm font-semibold text-[#1C120C]">
              {w}
              <button type="button" onClick={() => remove(w)} aria-label={t(`${w} entfernen`, `Remove ${w}`)} className={`flex h-5 w-5 items-center justify-center rounded-full text-[#8F3A1F]/60 hover:bg-[#FDE3C8] hover:text-[#8F3A1F] ${focusRing}`}>
                ×
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#6B3B24]">
          <span className="font-semibold">
            {ing.length} {mode === "easy" ? t("Zutaten · gut sind 3–8", "ingredients · 3–8 is good") : t("Zutaten · gut sind 6–12", "ingredients · 6–12 is good")}
          </span>
          {sprintEnd === null ? (
            <button type="button" className={`rounded-full border border-[#8F3A1F]/20 bg-white px-3 py-1 font-semibold text-[#3A1D12] hover:border-[#F26A21] ${focusRing}`} onClick={() => setSprintEnd(clockNow() + SPRINT_MS)}>
              {t("2-Minuten-Sprint", "2-minute sprint")}
            </button>
          ) : sprintLeft > 0 ? (
            <span className="rounded-full bg-[#1C120C] px-3 py-1 font-mono font-bold text-white" aria-live="off">
              {Math.floor(sprintLeft / 60000)}:{String(Math.floor((sprintLeft % 60000) / 1000)).padStart(2, "0")}
            </span>
          ) : (
            <span className="font-semibold text-[#D85A21]" aria-live="polite">
              {t("Zeit! Alles, was jetzt im Ring liegt, ist dein Rohstoff.", "Time! Everything in the ring now is your raw material.")}
            </span>
          )}
        </div>
        {pantry.length > 0 && (
          <details className="group mt-4">
            <summary className={`cursor-pointer list-none rounded text-sm font-semibold text-[#8F3A1F] hover:text-[#F26A21] ${focusRing}`}>
              <span className="mr-1 inline-block transition group-open:rotate-90">›</span>
              {t("Nichts fällt mehr ein? Ein Blick in die Vorratskammer", "Stuck? A look into the pantry")}
            </summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {pantry.map((w) => (
                <button key={w} type="button" lang={lang} onClick={() => add(w, true)} className={`rounded-full border border-dashed border-[#8F3A1F]/30 px-2.5 py-0.5 text-xs font-semibold text-[#6B3B24] hover:border-[#F26A21] ${focusRing}`}>
                  + {w}
                </button>
              ))}
            </div>
          </details>
        )}
        <button type="button" className={`${primaryBtn} mt-5`} disabled={!canExplain} onClick={() => setStep("explain")}>
          {mode === "easy" ? t("Weiter: Einfach erklären", "Next: explain simply") : t("Weiter: Für drei Gäste erklären", "Next: explain to three guests")}
        </button>
        {!canExplain && <p className="mt-2 text-xs text-[#3A1D12]/55">{t(`Mindestens ${MIN_INGREDIENTS} Zutaten.`, `At least ${MIN_INGREDIENTS} ingredients.`)}</p>}
      </div>
    );
  })();

  // --- Kochbuch ----------------------------------------------------------------------
  const recallNote = work.recall
    ? t(`Zuletzt nachgekocht: ${work.recall.known} von ${work.recall.total} Erklärungen fielen leicht.`, `Last re-cook: ${work.recall.known} of ${work.recall.total} explanations felt simple.`)
    : work.served && now > 0 && now < work.served + DAY
      ? t("Am besten ab morgen – mit etwas Abstand bleibt mehr hängen.", "Best from tomorrow – a little distance makes more of it stick.")
      : t("Jetzt ist ein guter Zeitpunkt.", "Now is a good time.");

  // Worum es gerade geht: die Verbindungen dieses Textes, beim Abruf die wieder abgerufenen
  const emphasis = new Set(step === "explain" ? explained[guest].pairs : step === "project" ? proj.pairs : step === "recall" ? recallPairs : []);
  const looseCount = nodes.filter((x) => x.degree === 0 && !x.pruned).length;
  const net = (
    <ConceptNet
      core={dish.word}
      summary={[t(`${ing.length} Zutaten`, `${ing.length} ingredients`), t(`${liveLinks.length} Verbindungen`, `${liveLinks.length} links`), ...(looseCount ? [t(`${looseCount} noch lose`, `${looseCount} still loose`)] : [])]}
      nodes={nodes}
      links={links}
      emphasis={emphasis}
      heat={heat}
      focus={focus}
      onFocus={setFocus}
    />
  );

  // --- Küche: Gläser und was Lenguini sagt ---------------------------------------
  const jars: SceneJar[] = nodes.map((node, i) => ({
    label: node.label,
    shown: true,
    used: step === "collect" || node.used,
    project: node.project,
    active: step === "collect" ? i === ing.length - 1 : node.active,
    pruned: node.pruned,
  }));
  // Lenguini spricht kurz – lange Sätze kürzt die Küche sauber an einem Satzzeichen
  const lastOf = (text: string) => sentences(text).at(-1) ?? "";
  const speechText =
    step === "collect"
      ? voice.collectAsk(dish.word)
      : step === "explain"
        ? work.explain[guest]?.trim()
          ? voice.quote(lastOf(work.explain[guest] ?? ""))
          : voice.explainNow(dish.word, guest)
        : step === "project"
          ? work.project.trim()
            ? voice.quote(lastOf(work.project))
            : voice.projectNow(dish.project.title)
          : step === "served"
            ? voice.quote(sentences(work.project)[0] ?? "")
            : recall && recall.i < recallPrompts.length
              ? recallPrompts[recall.i]
              : recall
                ? voice.recallDone(recall.ratings.filter((r) => r === "easy").length, recallPrompts.length)
                : voice.recallReady;
  const FOR_GUEST: Record<Guest, Text> = {
    toddler: ["Erklärt einem Kleinkind", "Explained to a toddler"],
    teen: ["Erklärt einem Jugendlichen", "Explained to a teenager"],
    professor: ["Erklärt einem Professor", "Explained to a professor"],
  };
  const speechTag =
    step === "collect"
      ? t("Sammeln", "Collecting")
      : step === "explain"
        ? tt(FOR_GUEST[guest])
        : step === "project" || step === "served"
          ? "Situation Room B"
          : recall && recall.i < recallPrompts.length
            ? `${t("Frage", "Question")} ${recall.i + 1} / ${recallPrompts.length}`
            : "Active Recall";
  const speech: SceneSpeech = { tag: speechTag, text: speechText, lang };
  const currentStep = step === "served" ? "project" : step;
  const chalkSteps = STEPS.map((x, i) => ({ n: String(i + 1), done: x.done, on: x.id === currentStep }));


  return (
    <div className="text-left">
      {/* Leiste: die vier Schritte als verbundener Pfad (wie oben A → B → C), rechts die Schwierigkeit */}
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
        <ol className="relative grid w-full max-w-[34rem] grid-cols-4" aria-label={t("Schritte", "Steps")}>
          <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-[1.45rem] h-[2px] rounded-full bg-[#8F3A1F]/12" />
          <span
            aria-hidden="true"
            className="absolute left-[12.5%] top-[1.45rem] h-[2px] rounded-full bg-gradient-to-r from-[#F6A160] to-[#F26A21] transition-[width] duration-500 ease-out"
            style={{ width: `${(Math.max(0, STEPS.findIndex((x) => x.id === (step === "served" ? "project" : step))) / (STEPS.length - 1)) * 75}%` }}
          />
          {STEPS.map((s) => {
            const current = step === s.id || (s.id === "project" && step === "served");
            return (
              <li key={s.id} className="relative flex justify-center">
                <button
                  type="button"
                  disabled={!s.open}
                  aria-current={current ? "step" : undefined}
                  onClick={() => (s.id === "project" && work.served ? setStep("served") : setStep(s.id))}
                  className="group flex flex-col items-center text-center focus-visible:outline-none disabled:cursor-not-allowed"
                >
                  <span
                    className={`relative rounded-full bg-[#FFFBF4] p-[3px] transition duration-300 ${
                      current ? "ring-2 ring-[#F26A21] shadow-[0_10px_24px_rgba(242,106,33,0.22)]" : s.done ? "ring-2 ring-[#F6A160]/70" : "ring-1 ring-[#8F3A1F]/15 group-enabled:group-hover:ring-[#F26A21]/60"
                    } ${s.open ? "" : "opacity-40 grayscale"} group-focus-visible:ring-2 group-focus-visible:ring-[#1C120C]`}
                  >
                    <MethodLogo tech={s.tech as Tech} className="h-10 w-10" />
                    {s.done && (
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#1C120C] text-[0.55rem] font-bold text-[#F6A160] ring-2 ring-[#FFFBF4]" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </span>
                  <span className={`mt-2 text-[0.8rem] font-semibold leading-tight tracking-[-0.01em] transition-colors ${current ? "text-[#1C120C]" : s.open ? "text-[#1C120C]/55 group-hover:text-[#1C120C]" : "text-[#1C120C]/30"}`}>
                    {tt(s.name)}
                    {s.done && <span className="sr-only"> ({t("erledigt", "done")})</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="flex items-center gap-4">
          <button
            type="button"
            title={t("Dein Lernstand bleibt nur in diesem Browser gespeichert.", "Your progress is stored only in this browser.")}
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-semibold text-[#6B3B24]/70 transition hover:text-[#1C120C] ${focusRing}`}
            onClick={() => {
              if (window.confirm(t("Lernstand wirklich zurücksetzen? Er ist nur in diesem Browser gespeichert.", "Really reset your progress? It is stored only in this browser."))) {
                resetNeurolini();
                chooseDish(dishes[0].id);
                setStep("collect");
              }
            }}
          >
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M4.5 10a5.5 5.5 0 1 0 1.6-3.9M4.5 4v3.5H8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t("Zurücksetzen", "Reset")}
          </button>
          <div role="radiogroup" aria-label={t("Schwierigkeit", "Difficulty")} className="flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-[#8F3A1F]/10">
            {MODE_IDS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                title={tt(MODES[m].hint)}
                onClick={() => setNeuroliniMode(m)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${focusRing} ${mode === m ? "bg-[#1C120C] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"}`}
              >
                {tt(MODES[m].name)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Küche und Netz links, die Aufgabe rechts – oder die fertige Eröffnungsrede */}
      {step === "served" && work.served ? (
        <div className="mt-6">
          <ProductScene
            key={`${dish.id}-${work.served}`}
            dish={dish}
            work={work}
            stats={{ ingredients: ing.length, links: liveLinks.length, inProject: usedProject.size, pruned: nodes.filter((x) => x.pruned).length }}
            recallNote={recallNote}
            onEdit={() => setStep("project")}
            onRecall={() => {
              setRecall(null);
              setStep("recall");
            }}
          />
        </div>
      ) : (
        <div className="mt-6">
          {/* Lenguinis Küche über die ganze Breite (wie in der Vorschau oben) */}
          <KitchenScene word={dish.word} jars={jars} speech={speech} steps={chalkSteps} served={Boolean(work.served)} focus={netFocus} onFocus={setFocus} />
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-3">
              <Card className="p-3 sm:p-4">
                {net}
                {focus && <div className="mt-1 px-1 text-xs leading-5 text-[#3A1D12]/80">{caption}</div>}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
                  <NetLegend />
                  {step !== "collect" && <div className="w-full max-w-[16rem]">{ingredientInput(true)}</div>}
                </div>
                {step !== "collect" && helpRow}
              </Card>
            </div>
            <div className="relative min-h-[26rem]">
              <Card className="overflow-y-auto lg:absolute lg:inset-0">{panel}</Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
