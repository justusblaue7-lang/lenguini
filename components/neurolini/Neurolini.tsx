"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  COURSES,
  DAY,
  DISHES,
  SERVE_AT,
  SHELVES,
  SPICES,
  TOOLS,
  clockNow,
  freshness,
  makeOptions,
  review,
  runNetwork,
  type Dish,
  type SpiceId,
  type Text,
} from "@/lib/neurolini/kitchen";
import { addSpice, resetNeurolini, updateNeurolini, useNeurolini } from "@/lib/neurolini/store";
import { WORDS, WORD_INDEX, type ShelfKey, type Word } from "@/lib/neurolini/words-en";
import { useLocale, useT } from "@/lib/i18n";
import { KitchenNetwork, type Focus, type Lens } from "./KitchenNetwork";

/*
 * Neurolini – die Sprachküche. Aufklappbares Werkzeug in „Lenguini's Brain“.
 *
 * Ablauf für Lernende: Gericht (Gesprächssituation) wählen → Zutaten
 * vorbereiten (Active Recall: deutsches Wort sehen, englisches abrufen) →
 * zusehen, wie die Verbindungen im Netz dicker werden → servieren (das
 * Gespräch lesen und anhören). Drei Erklär-Level: Küche, Gehirn, KI.
 */

const ROUND = 8;
const QUICK_MS = 4000;

interface Session {
  source: "dish" | "pantry";
  queue: Word[];
  i: number;
  options: string[];
  asked: number;
  picked: string | null;
  results: boolean[];
  yStart: number;
}

function speak(text: string) {
  try {
    if (!("speechSynthesis" in window)) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

function listen(text: string) {
  if (speak(text)) addSpice("say", 0.02);
}

// ---------------------------------------------------------------------------
// Kleine Bausteine
// ---------------------------------------------------------------------------
function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[1.5rem] border border-[#8F3A1F]/12 bg-[#FFFBF4]/90 p-5 shadow-[0_18px_44px_rgba(80,45,24,0.08)] ${className}`}>{children}</div>;
}

function Kicker({ children }: { children: ReactNode }) {
  return <div className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">{children}</div>;
}

function SpeakButton({ text, label }: { text: string; label: string }) {
  return (
    <button
      type="button"
      onClick={() => listen(text)}
      aria-label={label}
      title={label}
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#8F3A1F]/20 bg-white text-[#8F3A1F] transition hover:border-[#F26A21] hover:text-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
    >
      <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
        <path d="M3 8v4h3l4 3.5V4.5L6 8H3z" fill="currentColor" />
        <path d="M13 7.2a4 4 0 0 1 0 5.6M15.2 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  );
}

function Bar({ value, color = "#F26A21", className = "h-2" }: { value: number; color?: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-full bg-[#8F3A1F]/12 ${className}`}>
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`, backgroundColor: color }} />
    </div>
  );
}

const primaryBtn =
  "rounded-full bg-[#F26A21] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(242,106,33,0.3)] transition hover:bg-[#D4521A] disabled:cursor-not-allowed disabled:bg-[#8F3A1F]/25 disabled:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C]";
const secondaryBtn =
  "rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]";

/** Wörter des Dialogs, die Zutaten des Gerichts sind, hervorheben. */
function Highlight({ text, words }: { text: string; words: string[] }) {
  const set = new Set(words.map((w) => w.toLowerCase()));
  return (
    <>
      {text.split(/(\b[\w']+\b)/).map((part, i) =>
        set.has(part.toLowerCase()) ? (
          <mark key={i} className="rounded bg-[#FDE3C8] px-0.5 font-semibold text-[#1C120C]">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Neurolini
// ---------------------------------------------------------------------------
export function Neurolini() {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  const { locale } = useLocale();
  const data = useNeurolini();
  const [lens, setLens] = useState<Lens>(1);
  const [dishId, setDishId] = useState(DISHES[0].id);
  const [panel, setPanel] = useState<"dish" | "practice" | "dinner">("dish");
  const [session, setSession] = useState<Session | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [flash, setFlash] = useState<{ en: string; correct: boolean; n: number } | null>(null);
  const [travel, setTravel] = useState(0);
  const [now, setNow] = useState(0);
  const [showDe, setShowDe] = useState(false);
  const [secretOpen, setSecretOpen] = useState(false);
  const [shelfView, setShelfView] = useState<ShelfKey>("f");

  // Uhr: einmal nach dem Laden, dann jede Minute (Frische hängt von der Zeit ab)
  useEffect(() => {
    const tick = () => setNow(clockNow());
    const raf = requestAnimationFrame(tick);
    const id = window.setInterval(tick, 60_000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, []);

  const viewNow = now + travel * DAY;
  const dish = DISHES.find((d) => d.id === dishId) ?? DISHES[0];
  const net = runNetwork(dish, data.words, data.spice, viewNow);
  const readiness = (d: Dish) => runNetwork(d, data.words, data.spice, viewNow).y;
  const fmtPct = (v: number) => `${Math.round(v * 100)} %`;
  const nf = (v: number) => v.toLocaleString(locale === "de" ? "de-DE" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const status = (y: number): Text =>
    y >= SERVE_AT ? ["Servierbereit!", "Ready to serve!"] : y >= 0.5 ? ["Fast gar", "Almost done"] : y >= 0.25 ? ["Köchelt", "Simmering"] : ["Noch roh", "Still raw"];

  // --- Vorrat ---------------------------------------------------------------
  const pantry = useMemo(() => {
    const per = {} as Record<ShelfKey, { total: number; learned: number; fresh: number }>;
    for (const k of ["f", "n", "v", "a"] as ShelfKey[]) per[k] = { total: 0, learned: 0, fresh: 0 };
    let learned = 0;
    let fresh = 0;
    for (const w of WORDS) {
      const ws = data.words[w.en];
      per[w.shelf].total++;
      if (ws && ws.s > 0) {
        per[w.shelf].learned++;
        learned++;
        if (freshness(ws, viewNow) >= 0.7) {
          per[w.shelf].fresh++;
          fresh++;
        }
      }
    }
    return { per, learned, fresh };
  }, [data.words, viewNow]);

  // --- Üben -----------------------------------------------------------------
  const pickPantryWords = (): Word[] => {
    const real = clockNow();
    const due = WORDS.filter((w) => data.words[w.en]?.s > 0 && freshness(data.words[w.en], real) < 0.6).sort(
      (a, b) => freshness(data.words[a.en], real) - freshness(data.words[b.en], real),
    );
    const fresh = WORDS.filter((w) => !data.words[w.en] || data.words[w.en].s <= 0);
    return [...due, ...fresh].slice(0, ROUND);
  };

  const startPractice = (source: "dish" | "pantry") => {
    const real = clockNow();
    setTravel(0);
    setNow(real);
    const queue =
      source === "dish"
        ? dish.ingredients
            .map((en) => WORD_INDEX.get(en)!)
            .sort((a, b) => freshness(data.words[a.en], real) - freshness(data.words[b.en], real))
        : pickPantryWords();
    if (queue.length === 0) return;
    setSession({
      source,
      queue,
      i: 0,
      options: makeOptions(queue[0], WORDS),
      asked: real,
      picked: null,
      results: [],
      yStart: runNetwork(dish, data.words, data.spice, real).y,
    });
    setPanel("practice");
    setFocus(null);
  };

  const answer = (en: string) => {
    if (!session || session.picked) return;
    const word = session.queue[session.i];
    const real = clockNow();
    const correct = en === word.en;
    const quick = correct && real - session.asked < QUICK_MS;
    updateNeurolini((d) => ({
      ...d,
      words: { ...d.words, [word.en]: review(d.words[word.en], correct, real) },
      spice: quick ? { ...d.spice, brave: Math.min(1, d.spice.brave + 0.03) } : d.spice,
    }));
    setNow(real);
    setFlash((f) => ({ en: word.en, correct, n: (f?.n ?? 0) + 1 }));
    setSession({ ...session, picked: en, results: [...session.results, correct] });
  };

  const nextQuestion = () => {
    if (!session) return;
    const i = session.i + 1;
    if (i >= session.queue.length) {
      setSession({ ...session, i });
      return;
    }
    setSession({ ...session, i, options: makeOptions(session.queue[i], WORDS), asked: clockNow(), picked: null });
  };

  // Tastatur: 1–4 antworten, Enter weiter
  useEffect(() => {
    if (panel !== "practice" || !session) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (!session.picked && /^[1-4]$/.test(e.key)) {
        const opt = session.options[Number(e.key) - 1];
        if (opt) answer(opt);
      } else if (session.picked && e.key === "Enter") {
        e.preventDefault();
        nextQuestion();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const openSecret = () => {
    setSecretOpen(true);
    if (!data.secrets.includes(dish.id)) {
      updateNeurolini((d) => ({
        ...d,
        secrets: [...d.secrets, dish.id],
        spice: { ...d.spice, culture: Math.min(1, d.spice.culture + 0.2) },
      }));
    }
  };

  const chooseDish = (id: string) => {
    setDishId(id);
    setPanel("dish");
    setSession(null);
    setSecretOpen(false);
    setFocus(null);
  };

  // --- Bildunterschrift zum gewählten Knoten -----------------------------------
  const caption = (() => {
    if (!focus) {
      const how: Record<Lens, Text> = {
        1: [
          "So liest du die Küche: Je heller ein Werkzeug leuchtet, desto heißer arbeitet es gerade. Lichtpunkte sind Teller auf dem Weg zur nächsten Station. Dicke Ringe heißen: gut eingeübt.",
          "How to read the kitchen: the brighter a tool glows, the harder it is working. Dots of light are plates on their way to the next station. Thick rings mean: well practised.",
        ],
        2: [
          "Jeder Kreis ist ein Neuron. Über die feinen Dendriten kommen Signale herein, über das dickere Axon gehen sie weiter. Die Ringe sind Synapsen: Je öfter du übst, desto dicker werden sie – das ist Neuroplastizität.",
          "Every circle is a neuron. Signals come in through the fine dendrites and leave through the thicker axon. The rings are synapses: the more you practise, the thicker they get – that is neuroplasticity.",
        ],
        3: [
          "Jedes Neuron rechnet a = σ(Σ w·x + b): Eingaben x mal Gewichte w, plus Bias b, dann durch die Sigmoid-Funktion σ. Training verändert die Gewichte – hier durch deine Abrufe beim Üben.",
          "Every neuron computes a = σ(Σ w·x + b): inputs x times weights w, plus bias b, then through the sigmoid σ. Training changes the weights – here through your recall practice.",
        ],
      };
      return <p>{tt(how[lens])}</p>;
    }
    if (focus.kind === "word") {
      const w = WORD_INDEX.get(focus.en)!;
      const inp = net.inputs.find((i) => i.word.en === focus.en);
      const ws = data.words[focus.en];
      return (
        <div className="flex items-start gap-3">
          <SpeakButton text={w.en} label={t(`„${w.en}“ anhören`, `Listen to “${w.en}”`)} />
          <p>
            <span className="font-bold text-[#1C120C]">{w.en}</span> – {w.de} · {tt(SHELVES[w.shelf].name)}
            <br />
            {lens === 3 ? (
              <span className="font-mono text-xs">
                x = {nf(inp?.x ?? 0)} · {t("Stärke", "strength")} g = {nf(inp?.g ?? 0.4)} · S = {nf(ws?.s ?? 0)} {t("Tage", "days")}
              </span>
            ) : !ws || ws.s <= 0 ? (
              t("Noch nicht geübt – der Weg ist erst angedeutet.", "Not practised yet – the path is only sketched.")
            ) : (
              `${t("Frische", "Freshness")}: ${fmtPct(inp?.x ?? 0)} · ${t(
                lens === 1 ? "Wie gut die Zutat gerade greifbar ist." : "Wie leicht dein Gehirn das Wort gerade abruft.",
                lens === 1 ? "How easy the ingredient is to grab right now." : "How easily your brain retrieves the word right now.",
              )}`
            )}
          </p>
        </div>
      );
    }
    if (focus.kind === "tool") {
      const tool = TOOLS[focus.id];
      const a = focus.id in net.h1 ? net.h1[focus.id as keyof typeof net.h1] : net.h2[focus.id as keyof typeof net.h2];
      return (
        <p>
          <span className="font-bold text-[#1C120C]">
            {tt(tool.name)} – {tt(tool.skill)}
          </span>
          : {tt(tool.what)} <span className="whitespace-nowrap font-mono text-xs text-[#8F3A1F]">{tool.example}</span>
          <br />
          {lens === 3
            ? `a = σ(Σ w·x${focus.id === "plate" ? " + b" : ""}) = ${nf(a)}${focus.id === "plate" ? ` · b = ${nf(net.bias.plate)}` : ""}`
            : `${lens === 1 ? t("Hitze", "Heat") : t("Aktivität", "Activity")}: ${fmtPct(a)}`}
        </p>
      );
    }
    if (focus.kind === "spice") {
      const sp = SPICES[focus.id as SpiceId];
      return (
        <p>
          <span className="font-bold text-[#1C120C]">{tt(sp.name)}</span>: {tt(sp.how)} ({fmtPct(data.spice[focus.id])})
          <br />
          {lens === 1
            ? t("Gewürze stehen in keinem Vokabelheft – aber ohne sie schmeckt kein Gespräch.", "Spices aren't in any vocabulary book – but no conversation tastes good without them.")
            : lens === 2
              ? t("Wie eine Grundspannung macht ein Gewürz das Neuron leichter erregbar.", "Like a resting tone, a spice makes the neuron easier to excite.")
              : t("Im Netz ist ein Gewürz ein Bias b: ein fester Wert, der zur Summe dazukommt.", "In the network a spice is a bias b: a fixed value added to the sum.")}
        </p>
      );
    }
    return (
      <p>
        <span className="font-bold text-[#1C120C]">{tt(dish.title)}</span>: {fmtPct(net.y)} – {tt(status(net.y))}
        <br />
        {lens === 3
          ? `y = σ(Σ v·a + b) · b = ${nf(net.bias.out)}`
          : t("Das Abendessen ist das Ziel: ein Gespräch, das spontan und mit Freude gelingt.", "Dinner is the goal: a conversation that flows spontaneously and with joy.")}
      </p>
    );
  })();

  // --- Seitenleiste ---------------------------------------------------------
  const sessionDone = session && session.i >= session.queue.length;
  const current = session && !sessionDone ? session.queue[session.i] : null;

  const sidePanel = (() => {
    if (panel === "practice" && session) {
      if (sessionDone) {
        const right = session.results.filter(Boolean).length;
        return (
          <div aria-live="polite">
            <Kicker>{t("Runde fertig", "Round complete")}</Kicker>
            <h4 className="mt-2 font-serif text-2xl text-[#1C120C]">
              {right} / {session.queue.length} {t("richtig", "correct")}
            </h4>
            <p className="mt-2 text-sm leading-6 text-[#3A1D12]/75">
              {t("Schau aufs Netz: Die Wege deiner Zutaten sind dicker geworden. Morgen wieder üben macht sie noch stärker – mit Pause dazwischen merkt sich dein Gehirn mehr.", "Look at the network: the paths of your ingredients got thicker. Practising again tomorrow makes them even stronger – with a break in between, your brain keeps more.")}
            </p>
            <div className="mt-4">
              <div className="flex justify-between text-xs font-semibold text-[#6B3B24]">
                <span>{tt(dish.title)}</span>
                <span>
                  {fmtPct(session.yStart)} → {fmtPct(net.y)}
                </span>
              </div>
              <Bar value={net.y} className="mt-1.5 h-2.5" />
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {net.y >= SERVE_AT && (
                <button type="button" className={primaryBtn} onClick={() => setPanel("dinner")}>
                  {t("Servieren", "Serve")}
                </button>
              )}
              <button type="button" className={net.y >= SERVE_AT ? secondaryBtn : primaryBtn} onClick={() => startPractice(session.source)}>
                {t("Noch eine Runde", "Another round")}
              </button>
              <button type="button" className={secondaryBtn} onClick={() => setPanel("dish")}>
                {t("Zum Gericht", "Back to the dish")}
              </button>
            </div>
          </div>
        );
      }
      if (!current) return null;
      const correct = session.picked === current.en;
      return (
        <div>
          <div className="flex items-center justify-between">
            <Kicker>
              {session.source === "dish" ? t("Zutaten vorbereiten", "Preparing ingredients") : t("Vorrat auffüllen", "Restocking")} · {session.i + 1}/{session.queue.length}
            </Kicker>
            <span className="rounded-full px-2 py-0.5 text-[0.65rem] font-bold text-white" style={{ backgroundColor: SHELVES[current.shelf].color }}>
              {tt(SHELVES[current.shelf].name)}
            </span>
          </div>
          <p className="mt-4 text-sm text-[#6B3B24]">{t("Wie heißt das auf Englisch?", "What is this in English?")}</p>
          <p className="mt-1 font-serif text-3xl leading-tight text-[#1C120C]">{current.de}</p>
          <div className="mt-4 grid gap-2">
            {session.options.map((opt, k) => {
              const isRight = opt === current.en;
              const isPicked = opt === session.picked;
              const state = session.picked ? (isRight ? "right" : isPicked ? "wrong" : "idle") : "open";
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(session.picked)}
                  onClick={() => answer(opt)}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-base font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] ${
                    state === "right"
                      ? "border-[#F26A21] bg-[#FDE3C8] text-[#1C120C]"
                      : state === "wrong"
                        ? "border-[#8F3A1F]/40 bg-[#8F3A1F]/10 text-[#8F3A1F] line-through"
                        : state === "idle"
                          ? "border-[#8F3A1F]/10 bg-white text-[#3A1D12]/45"
                          : "border-[#8F3A1F]/20 bg-white text-[#1C120C] hover:border-[#F26A21]"
                  }`}
                >
                  <kbd className="rounded bg-[#EFE0CC] px-1.5 font-mono text-[0.7rem] text-[#8F3A1F]">{k + 1}</kbd>
                  {opt}
                </button>
              );
            })}
          </div>
          <div aria-live="polite" className="min-h-[5.5rem]">
            {session.picked && (
              <div className="mt-4 flex items-start gap-3 rounded-xl bg-white/80 p-3">
                <SpeakButton text={current.en} label={t(`„${current.en}“ anhören`, `Listen to “${current.en}”`)} />
                <p className="text-sm leading-6 text-[#3A1D12]">
                  <span className="font-bold">{correct ? t("Richtig!", "Correct!") : t("Fast.", "Almost.")}</span>{" "}
                  {correct
                    ? lens === 1
                      ? t("Der Weg dieser Zutat ist dicker geworden.", "This ingredient's path just got thicker.")
                      : lens === 2
                        ? t("Abruf gelungen – die Synapsen dieses Wortes werden stärker.", "Recall worked – this word's synapses get stronger.")
                        : t("Gewichte dieses Inputs steigen (S wächst).", "This input's weights go up (S grows).")
                    : t(`Richtig ist „${current.en}“. Beim nächsten Mal sitzt es besser.`, `The answer is “${current.en}”. It will stick better next time.`)}
                </p>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className={primaryBtn} disabled={!session.picked} onClick={nextQuestion}>
              {t("Weiter", "Next")}
            </button>
            <button type="button" className={secondaryBtn} onClick={() => setPanel("dish")}>
              {t("Abbrechen", "Stop")}
            </button>
          </div>
          <p className="mt-3 text-xs text-[#3A1D12]/50">
            {t("Tipp: Tasten 1–4 zum Antworten, Enter für weiter. Wer schnell antwortet, bekommt eine Prise Mut.", "Tip: keys 1–4 to answer, Enter for next. Quick answers earn a pinch of courage.")}
          </p>
        </div>
      );
    }

    if (panel === "dinner") {
      return (
        <div>
          <Kicker>{t("Serviert", "Served")}</Kicker>
          <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{tt(dish.title)}</h4>
          <p className="mt-1 text-sm text-[#6B3B24]">{tt(dish.situation)}</p>
          <ol className="mt-4 space-y-2.5">
            {dish.dialogue.map((line, i) => (
              <li key={i} className={`flex items-start gap-2.5 ${line.speaker === "B" ? "flex-row-reverse text-right" : ""}`}>
                <SpeakButton text={line.en} label={t("Satz anhören", "Listen to this line")} />
                <div className={`rounded-2xl px-3.5 py-2 text-[0.95rem] leading-6 ${line.speaker === "A" ? "rounded-tl-sm bg-white" : "rounded-tr-sm bg-[#FDE3C8]"}`}>
                  <Highlight text={line.en} words={dish.ingredients} />
                  {showDe && <div className="mt-0.5 text-xs text-[#6B3B24]">{line.de}</div>}
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={primaryBtn} onClick={() => listen(dish.dialogue.map((l) => l.en).join(" "))}>
              {t("Ganzes Gespräch anhören", "Play the whole conversation")}
            </button>
            <button type="button" className={secondaryBtn} onClick={() => setShowDe((v) => !v)} aria-pressed={showDe}>
              {showDe ? t("Deutsch ausblenden", "Hide German") : t("Deutsch zeigen", "Show German")}
            </button>
          </div>
          <p className="mt-4 text-sm leading-6 text-[#3A1D12]/75">
            {t("Jetzt du: Lies die Rolle B laut – erst mit, dann ohne Text. So wird aus dem Rezept ein echtes Gespräch.", "Your turn: read part B out loud – first with, then without the text. That's how a recipe turns into a real conversation.")}
          </p>
          <button type="button" className={`${secondaryBtn} mt-4`} onClick={() => setPanel("dish")}>
            {t("Zurück zum Gericht", "Back to the dish")}
          </button>
        </div>
      );
    }

    // Gericht
    const ready = net.y >= SERVE_AT;
    return (
      <div>
        <Kicker>{tt(COURSES[dish.course])} · Level {dish.course}</Kicker>
        <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{tt(dish.title)}</h4>
        <p className="mt-1 text-sm text-[#6B3B24]">{tt(dish.situation)}</p>
        <div className="mt-4">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-semibold text-[#3A1D12]">{t("Gesprächsbereit", "Ready to talk")}</span>
            <span className="font-mono font-bold text-[#1C120C]">
              {fmtPct(net.y)} · {tt(status(net.y))}
            </span>
          </div>
          <Bar value={net.y} className="mt-1.5 h-2.5" />
        </div>
        <div className="mt-4">
          <Kicker>{t("Zutaten", "Ingredients")}</Kicker>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {net.inputs.map((inp) => (
              <li key={inp.word.en}>
                <button
                  type="button"
                  onClick={() => {
                    setFocus({ kind: "word", en: inp.word.en });
                    listen(inp.word.en);
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-[#8F3A1F]/15 bg-white py-1 pl-1.5 pr-2.5 text-xs transition hover:border-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
                  title={inp.word.de}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: `rgba(242,106,33,${0.15 + 0.85 * inp.x})`, boxShadow: `0 0 0 1.5px ${SHELVES[inp.word.shelf].color}` }} />
                  <span className="font-semibold text-[#1C120C]">{inp.word.en}</span>
                  <span className="text-[#6B3B24]/70">{inp.word.de.split(",")[0]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className={ready ? secondaryBtn : primaryBtn} onClick={() => startPractice("dish")}>
            {t("Zutaten vorbereiten", "Prepare ingredients")}
          </button>
          <button type="button" className={ready ? primaryBtn : secondaryBtn} disabled={!ready} onClick={() => setPanel("dinner")} title={ready ? undefined : t(`Ab ${fmtPct(SERVE_AT)} servierbereit`, `Ready from ${fmtPct(SERVE_AT)}`)}>
            {t("Servieren", "Serve")}
          </button>
        </div>
        <div className="mt-5 border-t border-[#8F3A1F]/10 pt-4">
          {secretOpen ? (
            <p className="text-sm leading-6 text-[#3A1D12]/80">
              <span className="font-semibold text-[#8F3A1F]">{t("Küchengeheimnis: ", "Kitchen secret: ")}</span>
              {tt(dish.secret)}
            </p>
          ) : (
            <button type="button" onClick={openSecret} className="text-sm font-semibold text-[#8F3A1F] underline decoration-[#8F3A1F]/30 underline-offset-4 hover:text-[#F26A21]">
              {t("Küchengeheimnis lesen (+ Kultur)", "Read the kitchen secret (+ culture)")}
            </button>
          )}
        </div>
      </div>
    );
  })();

  // --- Erklär-Level ----------------------------------------------------------
  const LENSES: { id: Lens; name: Text; hint: Text }[] = [
    { id: 1, name: ["Küche", "Kitchen"], hint: ["Alles in Kochbegriffen – für alle verständlich.", "Everything in cooking terms – clear for everyone."] },
    { id: 2, name: ["Gehirn", "Brain"], hint: ["Dazu die Biologie: Neuronen, Dendriten, Axon, Synapsen.", "Plus the biology: neurons, dendrites, axon, synapses."] },
    { id: 3, name: ["KI", "AI"], hint: ["Dazu die Mathematik eines künstlichen neuronalen Netzes.", "Plus the maths of an artificial neural network."] },
  ];

  const TRAVEL = [
    { days: 0, label: ["Heute", "Today"] as Text },
    { days: 1, label: ["+1 Tag", "+1 day"] as Text },
    { days: 7, label: ["+1 Woche", "+1 week"] as Text },
    { days: 30, label: ["+1 Monat", "+1 month"] as Text },
  ];

  return (
    <div className="text-left">
      {/* Kopf */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm leading-7 text-[#3A1D12]/80 sm:text-base">
            {t(
              "Ein gutes Gespräch ist wie ein gutes Abendessen: Du brauchst Zutaten (Wörter), Werkzeuge (Grammatik) und Gewürze (Aussprache, Mut, Kultur). Dein Gehirn ist die Küche – und jedes Mal, wenn du übst, werden die Wege darin dicker.",
              "A good conversation is like a good dinner: you need ingredients (words), tools (grammar) and spices (pronunciation, courage, culture). Your brain is the kitchen – and every time you practise, the paths inside get thicker.",
            )}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-[#8F3A1F]/70">{t("Sprache:", "Language:")}</span>
            <span className="rounded-full bg-[#1C120C] px-2.5 py-1 font-semibold text-white">{t("Englisch · 1000 Wörter", "English · 1000 words")}</span>
            {[t("Deutsch", "German"), t("Spanisch", "Spanish"), t("Französisch", "French")].map((l) => (
              <span key={l} className="rounded-full border border-dashed border-[#8F3A1F]/25 px-2.5 py-1 text-[#8F3A1F]/55">
                {l} · {t("bald", "soon")}
              </span>
            ))}
          </div>
        </div>
        <div>
          <Kicker>{t("Erklär-Level", "Explanation level")}</Kicker>
          <div role="radiogroup" aria-label={t("Erklär-Level", "Explanation level")} className="mt-2 inline-flex rounded-full border border-[#8F3A1F]/15 bg-white p-1 shadow-sm">
            {LENSES.map((l) => (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={lens === l.id}
                onClick={() => setLens(l.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] ${
                  lens === l.id ? "bg-[#F26A21] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"
                }`}
              >
                {l.id} · {tt(l.name)}
              </button>
            ))}
          </div>
          <p className="mt-1.5 max-w-xs text-xs text-[#3A1D12]/55">{tt(LENSES[lens - 1].hint)}</p>
        </div>
      </div>

      {/* Speisekarte */}
      <div className="mt-6">
        <Kicker>{t("Speisekarte – such dir ein Gericht aus", "Menu – pick a dish")}</Kicker>
        <div className="-mx-1 mt-2 flex snap-x gap-2.5 overflow-x-auto px-1 pb-2 lg:grid lg:grid-cols-6 lg:overflow-visible">
          {DISHES.map((d) => {
            const y = readiness(d);
            const active = d.id === dish.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => chooseDish(d.id)}
                aria-pressed={active}
                className={`min-w-[10.5rem] snap-start rounded-2xl border p-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] lg:min-w-0 ${
                  active ? "border-[#F26A21] bg-white shadow-[0_10px_24px_rgba(242,106,33,0.18)]" : "border-[#8F3A1F]/12 bg-white/60 hover:border-[#F26A21]/50"
                }`}
              >
                <div className="text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-[#8F3A1F]/60">
                  {tt(COURSES[d.course])} · L{d.course}
                </div>
                <div className="mt-1 text-sm font-semibold leading-snug text-[#1C120C]">{tt(d.title)}</div>
                <div className="mt-2 flex items-center gap-2">
                  <Bar value={y} className="h-1.5 flex-1" />
                  <span className="font-mono text-[0.68rem] font-bold text-[#6B3B24]">{fmtPct(y)}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Küche + Seitenleiste */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)] lg:items-start">
        <Card className="order-2 p-3 sm:p-5 lg:order-1">
          <KitchenNetwork net={net} dish={dish} lens={lens} spices={data.spice} focus={focus} onFocus={setFocus} flash={flash} />
          <div className="mt-2 min-h-[4.5rem] rounded-xl bg-white/70 px-3.5 py-3 text-sm leading-6 text-[#3A1D12]/80">{caption}</div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#8F3A1F]/70">{t("Zeitreise – was passiert ohne Üben?", "Time travel – what happens without practice?")}</span>
            <div role="radiogroup" aria-label={t("Zeitreise", "Time travel")} className="inline-flex rounded-full border border-[#8F3A1F]/15 bg-white p-0.5">
              {TRAVEL.map((tr) => (
                <button
                  key={tr.days}
                  type="button"
                  role="radio"
                  aria-checked={travel === tr.days}
                  onClick={() => setTravel(tr.days)}
                  className={`rounded-full px-2.5 py-1 text-[0.7rem] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] ${
                    travel === tr.days ? "bg-[#1C120C] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"
                  }`}
                >
                  {tt(tr.label)}
                </button>
              ))}
            </div>
          </div>
          {travel > 0 && (
            <p className="mt-2 rounded-xl border border-dashed border-[#8F3A1F]/25 px-3 py-2 text-xs leading-5 text-[#6B3B24]" aria-live="polite">
              {lens === 1
                ? t("So sähe deine Küche ohne Üben aus: Zutaten werden welk, Wege verblassen, ganz vergessene verschwinden. Geübte Wörter halten länger.", "This is your kitchen without practice: ingredients wilt, paths fade, fully forgotten ones disappear. Well-practised words last longer.")
                : lens === 2
                  ? t("Ohne Abruf schwächen sich Synapsen ab (Vergessen); kaum genutzte Verbindungen baut das Gehirn ganz ab (Pruning).", "Without recall, synapses weaken (forgetting); barely used connections are removed entirely (pruning).")
                  : t("Frische x = e^(−t/S) sinkt mit der Zeit t; je größer die Stabilität S, desto langsamer.", "Freshness x = e^(−t/S) drops over time t; the larger the stability S, the slower.")}
            </p>
          )}
        </Card>

        <Card className="order-1 lg:order-2">{sidePanel}</Card>
      </div>

      {/* Vorratskammer */}
      <Card className="mt-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Kicker>{t("Vorratskammer", "Pantry")}</Kicker>
            <h4 className="mt-1.5 font-serif text-2xl text-[#1C120C]">
              {pantry.learned} / {WORDS.length} {t("Zutaten im Vorrat", "ingredients in stock")}
            </h4>
            <p className="mt-1 text-sm text-[#6B3B24]">
              {t("Die 1000 häufigsten englischen Wörter. Davon frisch:", "The 1000 most common English words. Fresh right now:")} {pantry.fresh}
            </p>
          </div>
          <button type="button" className={primaryBtn} onClick={() => startPractice("pantry")}>
            {t(`Vorrat auffüllen · ${ROUND} Wörter`, `Restock · ${ROUND} words`)}
          </button>
        </div>
        <Bar value={pantry.learned / WORDS.length} className="mt-4 h-2" />
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {(["f", "n", "v", "a"] as ShelfKey[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setShelfView(k)}
              aria-pressed={shelfView === k}
              className={`rounded-2xl border p-3.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] ${
                shelfView === k ? "border-[#F26A21] bg-white" : "border-[#8F3A1F]/10 bg-white/50 hover:border-[#F26A21]/50"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: SHELVES[k].color }} />
                <span className="font-semibold text-[#1C120C]">{tt(SHELVES[k].name)}</span>
                <span className="ml-auto font-mono text-xs text-[#6B3B24]">
                  {pantry.per[k].learned}/{pantry.per[k].total}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[#3A1D12]/65">{tt(SHELVES[k].what)}</p>
              <Bar value={pantry.per[k].learned / Math.max(1, pantry.per[k].total)} color={SHELVES[k].color} className="mt-2 h-1.5" />
            </button>
          ))}
        </div>
        <details className="group mt-4">
          <summary className="cursor-pointer list-none text-sm font-semibold text-[#8F3A1F] hover:text-[#F26A21]">
            <span className="mr-1 inline-block transition group-open:rotate-90">›</span>
            {t(`Regal „${tt(SHELVES[shelfView].name)}“ ansehen`, `Browse the “${tt(SHELVES[shelfView].name)}” shelf`)}
          </summary>
          <ul className="mt-3 flex max-h-64 flex-wrap gap-1.5 overflow-y-auto pr-1">
            {WORDS.filter((w) => w.shelf === shelfView).map((w) => {
              const x = freshness(data.words[w.en], viewNow);
              const learned = (data.words[w.en]?.s ?? 0) > 0;
              return (
                <li key={w.en}>
                  <button
                    type="button"
                    onClick={() => listen(w.en)}
                    title={`#${w.rank} · ${w.de}`}
                    className={`rounded-full border px-2.5 py-1 text-xs transition hover:border-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] ${
                      learned ? "border-[#F26A21]/40 text-[#1C120C]" : "border-[#8F3A1F]/12 text-[#3A1D12]/60"
                    }`}
                    style={{ backgroundColor: learned ? `rgba(242,106,33,${0.08 + 0.3 * x})` : "#FFFFFF" }}
                  >
                    {w.en}
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      </Card>

      {/* Was ist was? */}
      <Glossary lens={lens} />

      <p className="mt-4 text-center text-xs text-[#3A1D12]/45">
        {t("Dein Lernstand bleibt nur in diesem Browser gespeichert.", "Your progress is stored only in this browser.")}{" "}
        <button
          type="button"
          className="underline underline-offset-2 hover:text-[#8F3A1F]"
          onClick={() => {
            if (window.confirm(t("Lernstand wirklich zurücksetzen?", "Really reset your progress?"))) {
              resetNeurolini();
              setPanel("dish");
              setSession(null);
            }
          }}
        >
          {t("Zurücksetzen", "Reset")}
        </button>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Was ist was? – die Neurolini-Syntax als Tabelle
// ---------------------------------------------------------------------------
const GLOSSARY: { kitchen: Text; brain: Text; ai: Text; see: Text; language: Text }[] = [
  {
    kitchen: ["Zutaten", "Ingredients"],
    brain: ["Sinneseindrücke & Erinnerungen", "Senses & memories"],
    ai: ["Eingabewerte x", "Input values x"],
    see: ["Wortkreise links: Je voller, desto frischer", "Word circles on the left: the fuller, the fresher"],
    language: ["Die Wörter, die du kennst", "The words you know"],
  },
  {
    kitchen: ["Werkzeug / Kochstelle", "Tool / station"],
    brain: ["Neuron (Zellkörper)", "Neuron (cell body)"],
    ai: ["Knoten (Node)", "Node (unit)"],
    see: ["Leuchtender Kreis, pulsiert, je mehr er arbeitet", "Glowing circle that pulses the harder it works"],
    language: ["Eine Fähigkeit, z. B. Zeitformen bilden", "A skill, e.g. forming tenses"],
  },
  {
    kitchen: ["Trichter", "Funnel"],
    brain: ["Dendriten", "Dendrites"],
    ai: ["Eingangskanäle (Inputs)", "Input channels"],
    see: ["Feine Linien, die in den Kreis zusammenlaufen", "Fine lines that run together into the circle"],
    language: ["Wörter fließen in eine Fähigkeit ein", "Words flow into a skill"],
  },
  {
    kitchen: ["Durchreiche", "Serving hatch"],
    brain: ["Axon", "Axon"],
    ai: ["Ausgangskanal (Output)", "Output channel"],
    see: ["Dicke Linie mit wandernden Lichtpunkten", "Thick line with travelling dots of light"],
    language: ["Was fertig ist, geht zur nächsten Station", "What's ready goes to the next station"],
  },
  {
    kitchen: ["Rezeptmenge", "Recipe amount"],
    brain: ["Synapse", "Synapse"],
    ai: ["Gewicht w", "Weight w"],
    see: ["Ring an der Kontaktstelle – dicker heißt stärker", "Ring at the contact point – thicker means stronger"],
    language: ["Wie gut eine Verbindung eingeübt ist", "How well a connection is practised"],
  },
  {
    kitchen: ["Gewürze", "Spices"],
    brain: ["Grundspannung", "Resting tone"],
    ai: ["Bias b", "Bias b"],
    see: ["Gewürzgläser, die sich füllen", "Spice jars that fill up"],
    language: ["Aussprache, Mut, Kultur", "Pronunciation, courage, culture"],
  },
  {
    kitchen: ["Hitze ab einer Mindesttemperatur", "Heat above a minimum temperature"],
    brain: ["Feuerschwelle des Neurons", "The neuron's firing threshold"],
    ai: ["Aktivierungsfunktion σ", "Activation function σ"],
    see: ["Erst ab genug Zutaten wird es hell", "It only lights up once enough comes in"],
    language: ["Erst mit genug Wörtern klappt ein Satz", "A sentence only works with enough words"],
  },
  {
    kitchen: ["Üben macht den Koch", "Practice makes the chef"],
    brain: ["Neuroplastizität", "Neuroplasticity"],
    ai: ["Training", "Training"],
    see: ["Wege werden dicker, verblassen ohne Übung oder verschwinden", "Paths thicken, fade without practice or disappear"],
    language: ["Active Recall und Wiederholen mit Pausen", "Active recall and spaced repetition"],
  },
  {
    kitchen: ["Abendessen", "Dinner"],
    brain: ["Sprechen", "Speaking"],
    ai: ["Ausgabe y", "Output y"],
    see: ["Großer Kreis rechts mit Prozentzahl", "Big circle on the right with a percentage"],
    language: ["Ein echtes, spontanes Gespräch", "A real, spontaneous conversation"],
  },
];

function Glossary({ lens }: { lens: Lens }) {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  const cols: { key: keyof (typeof GLOSSARY)[number]; head: Text }[] = [
    { key: "kitchen", head: ["Küche", "Kitchen"] },
    ...(lens >= 2 ? [{ key: "brain" as const, head: ["Gehirn", "Brain"] as Text }] : []),
    ...(lens >= 3 ? [{ key: "ai" as const, head: ["KI (künstliches Netz)", "AI (artificial network)"] as Text }] : []),
    { key: "see", head: ["Was du siehst", "What you see"] },
    { key: "language", head: ["Für dein Englisch", "For your English"] },
  ];
  return (
    <Card className="mt-4">
      <Kicker>{t("Was ist was?", "What is what?")}</Kicker>
      <p className="mt-1.5 text-sm text-[#6B3B24]">
        {lens === 1
          ? t("Die Küche erklärt in einem Satz.", "The kitchen explained in one line each.")
          : lens === 2
            ? t("Küche und Gehirn nebeneinander.", "Kitchen and brain side by side.")
            : t("Küche, Gehirn und künstliches neuronales Netz nebeneinander.", "Kitchen, brain and artificial neural network side by side.")}
      </p>
      <div className="mt-3 hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.key} className="border-b border-[#8F3A1F]/15 px-3 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#8F3A1F]/70">
                  {tt(c.head)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {GLOSSARY.map((row) => (
              <tr key={row.kitchen[0]} className="align-top">
                {cols.map((c, i) => (
                  <td key={c.key} className={`border-b border-[#8F3A1F]/8 px-3 py-2.5 leading-6 ${i === 0 ? "font-semibold text-[#1C120C]" : "text-[#3A1D12]/75"}`}>
                    {tt(row[c.key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 space-y-2.5 md:hidden">
        {GLOSSARY.map((row) => (
          <li key={row.kitchen[0]} className="rounded-xl bg-white/70 p-3 text-sm leading-6">
            <div className="font-semibold text-[#1C120C]">
              {tt(row.kitchen)}
              {lens >= 2 && <span className="font-normal text-[#8F3A1F]"> · {tt(row.brain)}</span>}
              {lens >= 3 && <span className="font-normal text-[#8F3A1F]"> · {tt(row.ai)}</span>}
            </div>
            <div className="text-[#3A1D12]/75">{tt(row.see)}</div>
            <div className="text-xs text-[#6B3B24]">→ {tt(row.language)}</div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
