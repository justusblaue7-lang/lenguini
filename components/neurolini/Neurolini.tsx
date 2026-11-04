"use client";

import Image from "next/image";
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
  type Text,
} from "@/lib/neurolini/kitchen";
import { addSpice, resetNeurolini, updateNeurolini, useNeurolini } from "@/lib/neurolini/store";
import { WORDS, WORD_INDEX, type ShelfKey, type Word } from "@/lib/neurolini/words-en";
import { useLocale, useT } from "@/lib/i18n";
import { KitchenNetwork, NetLegend, type Focus, type Lens } from "./KitchenNetwork";

/*
 * Neurolini – Lenguinis Sprachküche. Aufklappbares Werkzeug in „Lenguini's Brain“.
 *
 * Ablauf für Lernende: Gericht (Gesprächssituation) wählen → Zutaten
 * vorbereiten (Active Recall: deutsches Wort sehen, englisches abrufen) →
 * zusehen, wie die Wege im Netz dicker werden → servieren (das Gespräch
 * lesen und anhören). Drei Erklär-Level: Küche, Gehirn, KI.
 */

const ROUND = 8;
const QUICK_MS = 4000;

const LANGS: { id: string; name: Text; ready: boolean }[] = [
  { id: "en", name: ["Englisch", "English"], ready: true },
  { id: "de", name: ["Deutsch", "German"], ready: false },
  { id: "es", name: ["Spanisch", "Spanish"], ready: false },
  { id: "fr", name: ["Französisch", "French"], ready: false },
];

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

function Bar({ value, className = "h-2" }: { value: number; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-full bg-[#8F3A1F]/12 ${className}`}>
      <div className="h-full rounded-full bg-[#F26A21] transition-[width] duration-700" style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }} />
    </div>
  );
}

const primaryBtn =
  "rounded-full bg-[#F26A21] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(242,106,33,0.3)] transition hover:bg-[#D4521A] disabled:cursor-not-allowed disabled:bg-[#8F3A1F]/25 disabled:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C]";
const secondaryBtn =
  "rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]";
const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]";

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
  const [later, setLater] = useState(false);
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

  const viewNow = now + (later ? 7 * DAY : 0);
  const dish = DISHES.find((d) => d.id === dishId) ?? DISHES[0];
  const net = runNetwork(dish, data.words, data.spice, viewNow);
  const readiness = (d: Dish) => runNetwork(d, data.words, data.spice, viewNow).y;
  const fmtPct = (v: number) => `${Math.round(v * 100)} %`;
  const nf = (v: number) => v.toLocaleString(locale === "de" ? "de-DE" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const status = (y: number): Text =>
    y >= SERVE_AT ? ["Servierbereit", "Ready to serve"] : y >= 0.5 ? ["Fast gar", "Almost done"] : y >= 0.25 ? ["Köchelt", "Simmering"] : ["Noch roh", "Still raw"];

  // --- Vorrat ---------------------------------------------------------------
  const learned = useMemo(() => WORDS.filter((w) => (data.words[w.en]?.s ?? 0) > 0).length, [data.words]);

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
    setLater(false);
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

  // --- Bildunterschrift zum gewählten Kreis ------------------------------------
  const caption = (() => {
    if (!focus) {
      const how: Record<Lens, Text> = {
        1: [
          "Jede Zutat wandert zu einem Werkzeug und von dort in den Lenguini-Topf. Je öfter du übst, desto dicker werden die Wege – und desto heißer kocht der Topf.",
          "Every ingredient travels to a tool and from there into the Lenguini pot. The more you practise, the thicker the paths get – and the hotter the pot cooks.",
        ],
        2: [
          "Jeder Kreis ist ein Neuron. Über feine Dendriten kommen Signale herein, über das dicke Axon gehen sie weiter. Üben macht die Synapsen dicker, ohne Üben verblassen sie: Das ist Neuroplastizität.",
          "Every circle is a neuron. Signals come in through fine dendrites and move on through the thick axon. Practice thickens the synapses, and without practice they fade: that is neuroplasticity.",
        ],
        3: [
          "Jeder Knoten rechnet a = σ(Σ w·x + b). Dein Üben erhöht die Gewichte w. Echte KI-Netze verbinden meist jeden Knoten mit jedem – hier siehst du nur die wichtigen Wege.",
          "Every node computes a = σ(Σ w·x + b). Your practice raises the weights w. Real AI networks usually connect every node to every other – here you only see the important paths.",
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
            <span className="font-bold text-[#1C120C]">{w.en}</span> – {w.de} · {t("geht ins Werkzeug", "goes to the")} {inp && tt(TOOLS[inp.tool].name)}
            <br />
            {lens === 3 ? (
              <span className="font-mono text-xs">
                x = {nf(inp?.x ?? 0)} · w = {nf(inp?.g ?? 0.4)} · S = {nf(ws?.s ?? 0)} {t("Tage", "days")}
              </span>
            ) : !ws || ws.s <= 0 ? (
              t("Noch nicht geübt – der Weg ist erst gestrichelt.", "Not practised yet – the path is only dotted.")
            ) : (
              `${t("Frische", "Freshness")} ${fmtPct(inp?.x ?? 0)} · ${t(
                lens === 1 ? "Je voller der Kreis, desto leichter fällt dir das Wort ein." : "So leicht ruft dein Gehirn das Wort gerade ab.",
                lens === 1 ? "The fuller the circle, the easier the word comes to you." : "How easily your brain retrieves the word right now.",
              )}`
            )}
          </p>
        </div>
      );
    }
    if (focus.kind === "tool") {
      const tool = TOOLS[focus.id];
      const a = net.h[focus.id];
      return (
        <p>
          <span className="font-bold text-[#1C120C]">
            {tt(tool.name)} · {tt(tool.skill)}
          </span>{" "}
          – {tt(tool.what)} <span className="whitespace-nowrap font-mono text-xs text-[#8F3A1F]">{tool.example}</span>
          <br />
          {lens === 3 ? <span className="font-mono text-xs">a = σ(Σ w·x) = {nf(a)}</span> : `${lens === 1 ? t("Hitze", "Heat") : t("Aktivität", "Activity")}: ${fmtPct(a)}`}
        </p>
      );
    }
    if (focus.kind === "spice") {
      const sp = SPICES[focus.id];
      return (
        <p>
          <span className="font-bold text-[#1C120C]">{tt(sp.name)}</span> ({fmtPct(data.spice[focus.id])}) – {tt(sp.how)}
          <br />
          {lens === 1
            ? t("Gewürze stehen in keinem Vokabelheft, aber ohne sie schmeckt kein Gespräch.", "Spices aren't in any vocabulary book, but no conversation tastes good without them.")
            : lens === 2
              ? t("Wie eine Grundspannung macht ein Gewürz das Neuron leichter erregbar.", "Like a resting tone, a spice makes the neuron easier to excite.")
              : t("Im Netz ist ein Gewürz ein Bias b: ein fester Wert, der zur Summe dazukommt.", "In the network a spice is a bias b: a fixed value added to the sum.")}
        </p>
      );
    }
    return (
      <p>
        <span className="font-bold text-[#1C120C]">{tt(dish.title)}</span>: {fmtPct(net.y)} · {tt(status(net.y))}
        <br />
        {lens === 3 ? (
          <span className="font-mono text-xs">
            y = σ(Σ v·a + b) · b = {nf(net.bias)}
          </span>
        ) : (
          t(`Ab ${fmtPct(SERVE_AT)} kannst du servieren: Dann klappt das Gespräch spontan.`, `From ${fmtPct(SERVE_AT)} you can serve: the conversation then flows on its own.`)
        )}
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
              {t("Die Wege deiner Zutaten sind dicker geworden. Morgen noch einmal üben – mit Pause dazwischen merkt sich dein Gehirn mehr.", "The paths of your ingredients got thicker. Practise again tomorrow – with a break in between, your brain keeps more.")}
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
          <div className="flex items-center justify-between gap-3">
            <Kicker>
              {session.source === "dish" ? t("Zutaten vorbereiten", "Preparing ingredients") : t("Vorrat auffüllen", "Restocking")} · {session.i + 1}/{session.queue.length}
            </Kicker>
            <div className="flex gap-1" aria-hidden="true">
              {session.queue.map((w, k) => (
                <span
                  key={w.en}
                  className={`h-1.5 w-3 rounded-full ${k < session.results.length ? (session.results[k] ? "bg-[#F26A21]" : "bg-[#8F3A1F]/40") : k === session.i ? "bg-[#1C120C]/60" : "bg-[#8F3A1F]/15"}`}
                />
              ))}
            </div>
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
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-base font-semibold transition ${focusRing} ${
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
          <div aria-live="polite" className="min-h-[4.5rem]">
            {session.picked && (
              <div className="mt-4 flex items-start gap-3 rounded-xl bg-white/80 p-3">
                <SpeakButton text={current.en} label={t(`„${current.en}“ anhören`, `Listen to “${current.en}”`)} />
                <p className="text-sm leading-6 text-[#3A1D12]">
                  <span className="font-bold">{correct ? t("Richtig!", "Correct!") : t("Fast.", "Almost.")}</span>{" "}
                  {correct
                    ? lens === 2
                      ? t("Die Synapse dieses Wortes wird stärker.", "This word's synapse gets stronger.")
                      : lens === 3
                        ? t("Das Gewicht w dieses Worts steigt.", "This word's weight w goes up.")
                        : t("Der Weg dieser Zutat ist dicker geworden.", "This ingredient's path just got thicker.")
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
          <p className="mt-3 hidden text-xs text-[#3A1D12]/50 sm:block">
            {t("Tasten 1–4 zum Antworten, Enter für weiter. Schnelle Antworten geben eine Prise Mut.", "Keys 1–4 to answer, Enter for next. Quick answers add a pinch of courage.")}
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
              {t("Gespräch anhören", "Play the conversation")}
            </button>
            <button type="button" className={secondaryBtn} onClick={() => setShowDe((v) => !v)} aria-pressed={showDe}>
              {showDe ? t("Deutsch ausblenden", "Hide German") : t("Deutsch zeigen", "Show German")}
            </button>
          </div>
          <p className="mt-4 text-sm leading-6 text-[#3A1D12]/75">
            {t("Jetzt du: Lies Rolle B laut – erst mit, dann ohne Text.", "Your turn: read part B out loud – first with, then without the text.")}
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
        <Kicker>
          {tt(COURSES[dish.course])} · Level {dish.course}
        </Kicker>
        <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{tt(dish.title)}</h4>
        <p className="mt-1 text-sm text-[#6B3B24]">{tt(dish.situation)}</p>
        <div className="mt-5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-semibold text-[#3A1D12]">{t("Gesprächsbereit", "Ready to talk")}</span>
            <span className="font-bold text-[#1C120C]">
              {fmtPct(net.y)} · {tt(status(net.y))}
            </span>
          </div>
          <Bar value={net.y} className="mt-1.5 h-2.5" />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className={ready ? secondaryBtn : primaryBtn} onClick={() => startPractice("dish")}>
            {t("Zutaten vorbereiten", "Prepare ingredients")}
          </button>
          <button
            type="button"
            className={ready ? primaryBtn : secondaryBtn}
            disabled={!ready}
            onClick={() => setPanel("dinner")}
            title={ready ? undefined : t(`Ab ${fmtPct(SERVE_AT)} servierbereit`, `Ready from ${fmtPct(SERVE_AT)}`)}
          >
            {t("Servieren", "Serve")}
          </button>
        </div>
        <p className="mt-3 text-xs leading-5 text-[#3A1D12]/55">
          {t(`${dish.ingredients.length} Zutaten · ab ${fmtPct(SERVE_AT)} wird serviert`, `${dish.ingredients.length} ingredients · served from ${fmtPct(SERVE_AT)}`)}
        </p>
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

  const LENSES: { id: Lens; name: Text }[] = [
    { id: 1, name: ["Küche", "Kitchen"] },
    { id: 2, name: ["Gehirn", "Brain"] },
    { id: 3, name: ["KI", "AI"] },
  ];

  return (
    <div className="text-left">
      {/* Kopf: Lenguini kocht */}
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-7">
        <Image
          src="/neurolini/chef.png"
          width={164}
          height={197}
          alt={t(
            "Lenguini als Koch rührt im Lenguini-Topf und denkt an vier Zutaten in den Farben Deutschlands, Großbritanniens, Frankreichs und Spaniens.",
            "Lenguini as a chef stirs the Lenguini pot, thinking of four ingredients in the colours of Germany, Britain, France and Spain.",
          )}
          className="h-auto w-32 shrink-0 sm:w-40"
        />
        <div className="max-w-2xl text-center sm:text-left">
          <h4 className="font-serif text-[1.7rem] leading-tight tracking-[-0.02em] text-[#1C120C] sm:text-3xl">{t("Aus Wörtern wird ein Gespräch.", "Words become a conversation.")}</h4>
          <p className="mt-2 text-sm leading-7 text-[#3A1D12]/80 sm:text-base">
            {t(
              "Wörter sind deine Zutaten, Grammatik ist dein Werkzeug, und das Gespräch ist das fertige Essen. Dein Kopf ist die Küche: Jedes Mal, wenn du übst, werden die Wege darin dicker.",
              "Words are your ingredients, grammar is your tool, and the conversation is the finished meal. Your head is the kitchen: every time you practise, the paths inside get thicker.",
            )}
          </p>
          <ul className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start" aria-label={t("Sprache", "Language")}>
            {LANGS.map((l) => (
              <li
                key={l.id}
                className={`flex items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3 text-xs font-semibold ${
                  l.ready ? "bg-[#1C120C] text-white" : "border border-dashed border-[#8F3A1F]/25 text-[#8F3A1F]/60"
                }`}
              >
                <Image src={`/neurolini/flag-${l.id}.png`} width={24} height={24} alt="" className={`h-6 w-6 object-contain ${l.ready ? "" : "opacity-60 grayscale-[40%]"}`} />
                {tt(l.name)}
                {l.ready ? <span className="font-normal text-white/60">· 1000 {t("Wörter", "words")}</span> : <span className="font-normal">· {t("bald", "soon")}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Speisekarte */}
      <div className="mt-8">
        <Kicker>{t("Was kochen wir heute?", "What are we cooking today?")}</Kicker>
        <div className="-mx-1 mt-2 flex snap-x gap-2 overflow-x-auto px-1 pb-2 lg:grid lg:grid-cols-6 lg:overflow-visible">
          {DISHES.map((d) => {
            const y = readiness(d);
            const active = d.id === dish.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => chooseDish(d.id)}
                aria-pressed={active}
                className={`min-w-[9.5rem] snap-start rounded-2xl border px-3 py-2.5 text-left transition ${focusRing} lg:min-w-0 ${
                  active ? "border-[#F26A21] bg-white shadow-[0_10px_24px_rgba(242,106,33,0.16)]" : "border-[#8F3A1F]/10 bg-white/55 hover:border-[#F26A21]/50"
                }`}
              >
                <div className="text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-[#8F3A1F]/55">{tt(COURSES[d.course])}</div>
                <div className="mt-0.5 text-sm font-semibold leading-snug text-[#1C120C]">{tt(d.title)}</div>
                <Bar value={y} className="mt-2 h-1" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Küche + Seitenleiste */}
      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:items-start">
        <Card className="p-3 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div role="radiogroup" aria-label={t("Erklären als", "Explain as")} className="inline-flex items-center rounded-full border border-[#8F3A1F]/15 bg-white p-0.5">
              <span className="px-2 text-[0.68rem] font-semibold text-[#8F3A1F]/65">{t("Erklärt als", "Explained as")}</span>
              {LENSES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={lens === l.id}
                  onClick={() => setLens(l.id)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${focusRing} ${lens === l.id ? "bg-[#F26A21] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"}`}
                >
                  {tt(l.name)}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={later}
              onClick={() => setLater((v) => !v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${focusRing} ${
                later ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#8F3A1F]/15 bg-white text-[#6B3B24] hover:text-[#1C120C]"
              }`}
            >
              {later ? t("Zurück zu heute", "Back to today") : t("Eine Woche nicht üben?", "Skip practice for a week?")}
            </button>
          </div>

          <div className="mt-2">
            <KitchenNetwork net={net} lens={lens} spices={data.spice} focus={focus} onFocus={setFocus} flash={flash} />
          </div>

          {later && (
            <p className="mb-2 rounded-xl border border-dashed border-[#8F3A1F]/25 px-3 py-2 text-xs leading-5 text-[#6B3B24]" aria-live="polite">
              {lens === 3
                ? t("Frische x = e^(−t/S) sinkt mit der Zeit t – je größer die Stabilität S, desto langsamer.", "Freshness x = e^(−t/S) drops over time t – the larger the stability S, the slower.")
                : t(
                    "Eine Woche später: Ohne Üben verblassen die Wege, ganz vergessene verschwinden. Wörter, die du mit Pausen mehrmals geübt hast, halten länger.",
                    "A week later: without practice the paths fade, and fully forgotten ones disappear. Words you practised several times with breaks in between last longer.",
                  )}
            </p>
          )}

          <div className="min-h-[4.5rem] rounded-xl bg-white/70 px-3.5 py-3 text-sm leading-6 text-[#3A1D12]/80">{caption}</div>
          <div className="mt-3 px-1">
            <NetLegend lens={lens} />
          </div>
        </Card>

        <Card>{sidePanel}</Card>
      </div>

      {/* Vorratskammer */}
      <Card className="mt-4 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <Kicker>{t("Vorratskammer", "Pantry")}</Kicker>
              <span className="text-sm font-semibold text-[#1C120C]">
                {learned} / {WORDS.length} {t("Wörter", "words")}
              </span>
            </div>
            <Bar value={learned / WORDS.length} className="mt-2 h-2" />
            <p className="mt-1.5 text-xs text-[#3A1D12]/60">
              {t("Die 1000 häufigsten englischen Wörter – fällige Wiederholungen kommen zuerst.", "The 1000 most common English words – words due for review come first.")}
            </p>
          </div>
          <button type="button" className={`${primaryBtn} shrink-0`} onClick={() => startPractice("pantry")}>
            {t(`${ROUND} Zutaten holen`, `Fetch ${ROUND} ingredients`)}
          </button>
        </div>
        <details className="group mt-3">
          <summary className={`cursor-pointer list-none rounded text-sm font-semibold text-[#8F3A1F] hover:text-[#F26A21] ${focusRing}`}>
            <span className="mr-1 inline-block transition group-open:rotate-90">›</span>
            {t("Vorrat ansehen", "Browse the pantry")}
          </summary>
          <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Regal", "Shelf")}>
            {(["f", "n", "v", "a"] as ShelfKey[]).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={shelfView === k}
                onClick={() => setShelfView(k)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${focusRing} ${
                  shelfView === k ? "border-[#F26A21] bg-white text-[#1C120C]" : "border-[#8F3A1F]/12 text-[#6B3B24] hover:border-[#F26A21]/50"
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SHELVES[k].color }} />
                {tt(SHELVES[k].name)}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-[#3A1D12]/60">{tt(SHELVES[shelfView].what)}</p>
          <ul className="mt-2 flex max-h-56 flex-wrap gap-1.5 overflow-y-auto pr-1">
            {WORDS.filter((w) => w.shelf === shelfView).map((w) => {
              const x = freshness(data.words[w.en], viewNow);
              const known = (data.words[w.en]?.s ?? 0) > 0;
              return (
                <li key={w.en}>
                  <button
                    type="button"
                    onClick={() => listen(w.en)}
                    title={w.de}
                    className={`rounded-full border px-2.5 py-1 text-xs transition hover:border-[#F26A21] ${focusRing} ${
                      known ? "border-[#F26A21]/40 text-[#1C120C]" : "border-[#8F3A1F]/12 text-[#3A1D12]/60"
                    }`}
                    style={{ backgroundColor: known ? `rgba(242,106,33,${0.08 + 0.3 * x})` : "#FFFFFF" }}
                  >
                    {w.en}
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      </Card>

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
