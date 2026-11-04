"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { DAY, GUESTS, GUEST_IDS, analyse, clockNow, englishFor, guestChecks, pairKey, sentences, type Analysis, type Guest, type Text } from "@/lib/neurolini/kitchen";
import { COURSES, DISHES, PRODUCTS, type Dish } from "@/lib/neurolini/dishes-en";
import { EMPTY_WORK, resetNeurolini, updateWork, useNeurolini, type Work } from "@/lib/neurolini/store";
import { useT } from "@/lib/i18n";
import { ConceptNet, NetLegend, type Lens, type NetLink, type NetNode } from "./ConceptNet";
import { Glyph, type IconId } from "./icons";
import { KitchenStage, type Jar } from "./KitchenStage";
import { ProductScene } from "./ProductScene";

/*
 * Neurolini – Lenguinis Küche. Aufklappbares Werkzeug in „Lenguini's Brain“.
 *
 * Gebaut nach den drei Lerntechniken der Seite, nicht als Lückentext:
 *   A Feynman-Technik  Zutaten frei sammeln, dann den Begriff für drei Gäste erklären –
 *                      Verbindungen entstehen und vertiefen sich im Netz.
 *   B Projekt          Perspektivwechsel mit fertigem Produkt.
 *   C Active Recall    Die schwierigsten eigenen Verbindungen aus dem Gedächtnis nachkochen.
 * Die Schritte bauen aufeinander auf, sind aber frei begehbar: Zutaten lassen sich jederzeit
 * nachlegen, Erklärungen jederzeit verfeinern.
 */

type Step = "collect" | "explain" | "project" | "served" | "recall";
type Prompt = { kind: "link"; a: string; b: string } | { kind: "core" };
interface Recall {
  prompts: Prompt[];
  i: number;
  answer: string;
  revealed: boolean;
  known: number;
}

const MIN_INGREDIENTS = 5;
const MAX_INGREDIENTS = 16;
const SPRINT_MS = 120_000;

const LANGS: { id: string; name: Text; ready: boolean }[] = [
  { id: "en", name: ["Englisch", "English"], ready: true },
  { id: "de", name: ["Deutsch", "German"], ready: false },
  { id: "es", name: ["Spanisch", "Spanish"], ready: false },
  { id: "fr", name: ["Französisch", "French"], ready: false },
];

// ---------------------------------------------------------------------------
// Kleine Bausteine
// ---------------------------------------------------------------------------
function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[1.5rem] border border-[#8F3A1F]/12 bg-[#FFFBF4]/90 p-5 shadow-[0_18px_44px_rgba(80,45,24,0.08)] ${className}`}>{children}</div>;
}

function Kicker({ children }: { children: ReactNode }) {
  return <div className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">{children}</div>;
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
export function Neurolini() {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  const data = useNeurolini();
  const [dishId, setDishId] = useState(DISHES[0].id);
  const [step, setStep] = useState<Step>("collect");
  const [guest, setGuest] = useState<Guest>("toddler");
  const [lens, setLens] = useState<Lens>("kitchen");
  const [focus, setFocus] = useState<string | null>(null);
  const [entry, setEntry] = useState("");
  const [deHelp, setDeHelp] = useState<{ raw: string; en: string[] } | null>(null);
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

  const dish = DISHES.find((d) => d.id === dishId) ?? DISHES[0];
  const work: Work = data.work[dish.id] ?? EMPTY_WORK;
  const ing = work.ingredients;

  // --- Was im Netz passiert ------------------------------------------------------
  const explained = Object.fromEntries(GUEST_IDS.map((g) => [g, analyse(work.explain[g] ?? "", ing)])) as Record<Guest, Analysis>;
  const proj = analyse(work.project, ing);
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
  const guestOk = (g: Guest) => guestChecks(g, explained[g]).every((c) => c.ok);
  const guestsDone = GUEST_IDS.filter(guestOk).length;
  const canExplain = ing.length >= MIN_INGREDIENTS;
  const canProject = canExplain && guestsDone === 3;
  const [minWords, maxWords] = dish.project.words;
  const checksDone = dish.project.conditions.every((_, k) => work.checks[k]);
  const canServe = canProject && proj.words >= minWords && checksDone;
  const heat =
    step === "collect"
      ? Math.min(0.3, (ing.length / MIN_INGREDIENTS) * 0.3)
      : step === "explain"
        ? 0.3 + 0.4 * (guestsDone / 3)
        : step === "project"
          ? 0.7 + 0.3 * Math.min(1, proj.words / minWords)
          : 1;

  // --- Handlungen ----------------------------------------------------------------
  const startFor = (id: string): Step => {
    const w = { ...EMPTY_WORK, ...data.work[id] };
    if (w.served) return "served";
    const g = Object.fromEntries(GUEST_IDS.map((x) => [x, analyse(w.explain[x] ?? "", w.ingredients)])) as Record<Guest, Analysis>;
    if (w.ingredients.length >= MIN_INGREDIENTS && GUEST_IDS.every((x) => guestChecks(x, g[x]).every((c) => c.ok))) return "project";
    if (w.ingredients.length >= MIN_INGREDIENTS && w.ingredients.length > 0 && Object.keys(w.explain).length > 0) return "explain";
    return "collect";
  };

  const chooseDish = (id: string) => {
    setDishId(id);
    setStep(startFor(id));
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
    if (w === dish.word.toLowerCase()) {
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
      const en = englishFor(w);
      if (en.length) {
        setDeHelp({ raw: w, en });
        return;
      }
    }
    updateWork(dish.id, (x) => ({ ...x, ingredients: [...x.ingredients, w] }));
    setEntry("");
    setDeHelp(null);
    setAddNote(null);
  };

  const remove = (label: string) => {
    updateWork(dish.id, (x) => ({ ...x, ingredients: x.ingredients.filter((i) => i !== label), hard: x.hard.filter((k) => !k.split("|").includes(label)) }));
    if (focus === label) setFocus(null);
  };

  const serve = () => {
    if (!canServe) return;
    updateWork(dish.id, (x) => ({ ...x, served: clockNow() }));
    setStep("served");
    setFocus(null);
  };

  const startRecall = () => {
    const hard = work.hard.filter((k) => (weights.get(k) ?? 0) > 0);
    const weakest = liveLinks
      .map((l) => pairKey(l.a, l.b))
      .filter((k) => !hard.includes(k))
      .sort((x, y) => (weights.get(x) ?? 0) - (weights.get(y) ?? 0));
    const prompts: Prompt[] = [
      ...[...hard, ...weakest].slice(0, 2).map((k) => {
        const [a, b] = k.split("|");
        return { kind: "link" as const, a, b };
      }),
      { kind: "core" },
    ];
    setRecall({ prompts, i: 0, answer: "", revealed: false, known: 0 });
    setStep("recall");
    setFocus(null);
  };

  const rate = (score: 1 | 0 | -1) => {
    if (!recall) return;
    const p = recall.prompts[recall.i];
    if (p.kind === "link" && score !== 0) {
      const k = pairKey(p.a, p.b);
      updateWork(dish.id, (x) => ({ ...x, boost: { ...x.boost, [k]: (x.boost[k] ?? 0) + score } }));
    }
    const known = recall.known + (score === 1 ? 1 : 0);
    if (recall.i + 1 < recall.prompts.length) {
      setRecall({ ...recall, i: recall.i + 1, answer: "", revealed: false, known });
    } else {
      const total = recall.prompts.length;
      updateWork(dish.id, (x) => ({ ...x, recall: { at: clockNow(), known, total } }));
      setRecall({ ...recall, i: total, known });
    }
  };

  // --- Bildunterschrift ------------------------------------------------------------
  const netFocus = focus ?? (step === "recall" && recall && recall.prompts[recall.i]?.kind === "link" ? (recall.prompts[recall.i] as { a: string }).a : null);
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
    const text: Record<Exclude<Step, "served">, Record<Lens, Text>> = {
      collect: {
        kitchen: [
          "Freie Assoziation: Jeder Einfall wird eine Zutat im Ring um den Begriff. Verbunden ist noch nichts – das passiert beim Erklären.",
          "Free association: every idea becomes an ingredient in the ring around the concept. Nothing is linked yet – that happens when explaining.",
        ],
        brain: ["Jeder Einfall aktiviert ein Neuron rund um den Begriff. Verbunden sind sie noch nicht.", "Every idea activates a neuron around the concept. They aren't connected yet."],
      },
      explain: {
        kitchen: [
          "Zutaten im selben Satz werden verrührt: Es wächst eine Verbindung. Taucht sie in einer weiteren Erklärung wieder auf, wird sie dicker.",
          "Ingredients in the same sentence get mixed: a link grows. When it comes back in another explanation, it gets thicker.",
        ],
        brain: [
          "Was zusammen feuert, verbindet sich: Begriffe im selben Satz bilden eine Synapse. Jede weitere Erklärung verstärkt sie.",
          "What fires together wires together: concepts in the same sentence form a synapse. Every further explanation strengthens it.",
        ],
      },
      project: {
        kitchen: ["Jede Zutat, die im Projekt steckt, schickt Lichtpunkte in den Kern: Aus Wissen wird ein eigenes Gericht.", "Every ingredient in the project sends dots of light into the core: knowledge becomes your own dish."],
        brain: [
          "Im Projekt bekommen die Verbindungen Bedeutung – persönlich und mit Gefühl. Beides hilft dem Gehirn, sie zu behalten.",
          "In the project, the links gain meaning – personal and emotional. Both help the brain keep them.",
        ],
      },
      recall: {
        kitchen: ["Nachkochen aus dem Gedächtnis: Gewusste Verbindungen werden dicker, vergessene gestrichelt.", "Re-cooking from memory: links you knew get thicker, forgotten ones turn dashed."],
        brain: [
          "Abrufen stärkt die Bahn zwischen Hippocampus und präfrontalem Cortex – am meisten, wenn es etwas Mühe kostet.",
          "Retrieval strengthens the pathway between hippocampus and prefrontal cortex – most of all when it takes some effort.",
        ],
      },
    };
    return <p>{tt(text[step === "served" ? "project" : step][lens])}</p>;
  })();

  // --- Schritte --------------------------------------------------------------------
  const STEPS: { id: Exclude<Step, "served">; tech: string; name: Text; icon: IconId; open: boolean; done: boolean }[] = [
    { id: "collect", tech: "A", name: ["Zutaten sammeln", "Gather ingredients"], icon: "net", open: true, done: canExplain },
    { id: "explain", tech: "A", name: ["Für drei Gäste erklären", "Explain to three guests"], icon: "net", open: canExplain, done: guestsDone === 3 },
    { id: "project", tech: "B", name: ["Projekt", "Project"], icon: "sheet", open: canProject, done: Boolean(work.served) },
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
        aria-label={t("Neue Zutat (englisches Wort)", "New ingredient (English word)")}
        placeholder={compact ? t("Zutat nachlegen …", "Add an ingredient …") : t("Ein englisches Wort …", "An English word …")}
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
          <span>{t(`„${deHelp.raw}“ auf Englisch:`, `“${deHelp.raw}” in English:`)}</span>
          {deHelp.en.map((w) => (
            <button key={w} type="button" onClick={() => add(w, true)} className={`rounded-full border border-[#F26A21] bg-white px-2.5 py-0.5 font-semibold text-[#1C120C] ${focusRing}`}>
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
      if (!recall) {
        return (
          <div>
            <Kicker>C · Active Recall</Kicker>
            <h4 className="mt-2 font-serif text-2xl text-[#1C120C]">{t("Nachkochen", "Re-cook")}</h4>
            <p className="mt-2 text-sm leading-6 text-[#3A1D12]/80">
              {t("Drei Fragen zu deinem eigenen Netz – aus dem Gedächtnis, ohne nachzusehen.", "Three questions about your own network – from memory, without looking.")}
            </p>
            <button type="button" className={`${primaryBtn} mt-4`} onClick={startRecall}>
              {t("Los geht's", "Let's go")}
            </button>
          </div>
        );
      }
      if (recall.i >= recall.prompts.length) {
        return (
          <div aria-live="polite">
            <Kicker>C · Active Recall</Kicker>
            <h4 className="mt-2 font-serif text-2xl text-[#1C120C]">
              {recall.known} / {recall.prompts.length} {t("gewusst", "recalled")}
            </h4>
            <p className="mt-2 text-sm leading-6 text-[#3A1D12]/80">
              {t(
                "Gewusste Verbindungen sind jetzt dicker, vergessene gestrichelt – die kommen beim nächsten Nachkochen zuerst. Am meisten bringt es mit ein paar Tagen Abstand.",
                "Links you knew are thicker now, forgotten ones dashed – they come first next time. It works best with a few days in between.",
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={primaryBtn} onClick={() => setStep("served")}>
                {t("Zum fertigen Produkt", "To the finished product")}
              </button>
              <button type="button" className={secondaryBtn} onClick={startRecall}>
                {t("Noch einmal", "Once more")}
              </button>
            </div>
          </div>
        );
      }
      const p = recall.prompts[recall.i];
      const own =
        p.kind === "link"
          ? [...GUEST_IDS.map((g) => explained[g]), proj].flatMap((a) =>
              a.sentences.filter((s) => s.hits.map((h) => ing[h]).includes(p.a) && s.hits.map((h) => ing[h]).includes(p.b)).map((s) => s.text),
            )
          : [work.explain.toddler ?? ""];
      return (
        <div>
          <div className="flex items-center justify-between">
            <Kicker>C · Active Recall</Kicker>
            <span className="text-xs font-semibold text-[#6B3B24]">
              {recall.i + 1} / {recall.prompts.length}
            </span>
          </div>
          <p className="mt-3 font-serif text-xl leading-snug text-[#1C120C]">
            {p.kind === "link" ? (
              <>
                How are <span className="text-[#D85A21]">“{p.a}”</span> and <span className="text-[#D85A21]">“{p.b}”</span> connected?
              </>
            ) : (
              <>Explain “{dish.word}” to a toddler.</>
            )}
          </p>
          <p className="mt-1 text-xs text-[#3A1D12]/60">{t("Aus dem Gedächtnis – ein, zwei Sätze.", "From memory – one or two sentences.")}</p>
          <textarea
            value={recall.answer}
            onChange={(e) => setRecall({ ...recall, answer: e.target.value })}
            rows={3}
            disabled={recall.revealed}
            aria-label={t("Deine Antwort", "Your answer")}
            className={`${field} mt-3`}
          />
          {!recall.revealed ? (
            <button type="button" className={`${primaryBtn} mt-3`} disabled={recall.answer.trim().length < 3} onClick={() => setRecall({ ...recall, revealed: true })}>
              {t("Aufdecken", "Reveal")}
            </button>
          ) : (
            <div className="mt-3" aria-live="polite">
              <div className="rounded-xl bg-white/80 p-3">
                <div className="text-xs font-semibold text-[#8F3A1F]">{t("So hattest du es selbst erklärt:", "This is how you explained it yourself:")}</div>
                <ul className="mt-1.5 space-y-1">
                  {own.slice(0, 3).map((s, k) => (
                    <li key={k} className="font-serif text-[0.98rem] leading-relaxed text-[#1C120C]">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-3 text-sm font-semibold text-[#3A1D12]">{t("Und heute?", "And today?")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={primaryBtn} onClick={() => rate(1)}>
                  {t("Gewusst", "Knew it")}
                </button>
                <button type="button" className={secondaryBtn} onClick={() => rate(0)}>
                  {t("Halb", "Partly")}
                </button>
                <button type="button" className={secondaryBtn} onClick={() => rate(-1)}>
                  {t("Vergessen", "Forgot")}
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }

    // ---------------- B · Projekt ----------------
    if (step === "project") {
      const pct = Math.min(1, proj.words / maxWords);
      return (
        <div>
          <Kicker>
            B · {t("Projekt", "Project")} · {dish.project.minutes} min · {tt(PRODUCTS[dish.project.product])}
          </Kicker>
          <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{dish.project.title}</h4>
          <p className="mt-2 font-serif text-[0.98rem] italic leading-relaxed text-[#4A2A18]">{dish.project.setting}</p>
          <p className="mt-2 text-[0.95rem] font-semibold leading-relaxed text-[#1C120C]">{dish.project.task}</p>
          <fieldset className="mt-3">
            <legend className="text-xs font-semibold text-[#8F3A1F]">{t("Deine Vorgaben – abhaken, wenn erledigt", "Your brief – tick off when done")}</legend>
            <ul className="mt-1.5 space-y-1.5">
              {dish.project.conditions.map((c, k) => (
                <li key={k}>
                  <label className="flex cursor-pointer items-start gap-2 text-sm leading-6 text-[#1C120C]">
                    <input
                      type="checkbox"
                      checked={Boolean(work.checks[k])}
                      onChange={(e) =>
                        updateWork(dish.id, (x) => {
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
          <textarea
            value={work.project}
            onChange={(e) => updateWork(dish.id, (x) => ({ ...x, project: e.target.value }))}
            rows={10}
            spellCheck
            lang="en"
            aria-label={dish.project.title}
            placeholder={t("Hier entsteht dein Text …", "Your text grows here …")}
            className={`${field} mt-3 font-serif`}
          />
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
      const checks = guestChecks(guest, a);
      return (
        <div>
          <Kicker>A · {t("Feynman-Technik", "Feynman technique")}</Kicker>
          <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{t("Für drei Gäste erklären", "Explain to three guests")}</h4>
          <p className="mt-1.5 text-sm leading-6 text-[#3A1D12]/80">
            {t(
              `Erklär „${dish.word}“ auf Englisch – dreimal, jedes Mal anders. Benutz deine Zutaten: Was im selben Satz steht, verbindet sich.`,
              `Explain “${dish.word}” in English – three times, each time differently. Use your ingredients: whatever shares a sentence gets linked.`,
            )}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-1.5" role="tablist" aria-label={t("Gäste", "Guests")}>
            {GUEST_IDS.map((g) => (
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
          <p className="mt-3 text-xs leading-5 text-[#6B3B24]">{tt(GUESTS[guest].tip)}</p>
          <textarea
            key={guest}
            value={work.explain[guest] ?? ""}
            onChange={(e) => updateWork(dish.id, (x) => ({ ...x, explain: { ...x.explain, [guest]: e.target.value } }))}
            rows={5}
            spellCheck
            lang="en"
            aria-label={t(`Erklärung für: ${GUESTS[guest].name[0]}`, `Explanation for: ${GUESTS[guest].name[1]}`)}
            placeholder={`${dish.word} is …`}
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

          {guestsDone === 3 && (
            <div className="mt-5 rounded-xl border border-[#F26A21]/25 bg-white/80 p-3.5">
              <p className="text-sm font-semibold text-[#1C120C]">{t("Welche Verbindung war am schwersten zu erklären?", "Which link was the hardest to explain?")}</p>
              <p className="mt-0.5 text-xs text-[#3A1D12]/60">{t("Bis zu zwei – sie kommen beim Nachkochen zuerst dran.", "Up to two – they come first when you re-cook.")}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {liveLinks.map((l) => {
                  const k = pairKey(l.a, l.b);
                  const on = work.hard.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        updateWork(dish.id, (x) => ({ ...x, hard: on ? x.hard.filter((h) => h !== k) : [...x.hard, k].slice(-2) }))
                      }
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold transition ${focusRing} ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#8F3A1F]/20 bg-white text-[#3A1D12] hover:border-[#F26A21]"}`}
                    >
                      {l.a} – {l.b}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button type="button" className={`${primaryBtn} mt-5`} disabled={!canProject} onClick={() => setStep("project")}>
            {t("Weiter: B · Projekt", "Next: B · Project")}
          </button>
          {!canProject && <p className="mt-2 text-xs text-[#3A1D12]/55">{t(`${guestsDone} von 3 Gästen sind zufrieden.`, `${guestsDone} of 3 guests are satisfied.`)}</p>}
        </div>
      );
    }

    // ---------------- A · Sammeln ----------------
    const sprintLeft = sprintEnd ? Math.max(0, sprintEnd - now) : 0;
    const pantry = dish.pantry.filter((w) => !ing.includes(w.toLowerCase()));
    return (
      <div>
        <Kicker>A · {t("Feynman-Technik", "Feynman technique")}</Kicker>
        <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{t("Zutaten sammeln", "Gather ingredients")}</h4>
        <p className="mt-2 font-serif text-lg italic leading-snug text-[#4A2A18]">{dish.prompt}</p>
        <p className="mt-2 text-sm leading-6 text-[#3A1D12]/75">
          {t(
            "Schreib jedes englische Wort auf, das dir einfällt – ohne zu bewerten. Fehlt dir ein Wort, tipp es auf Deutsch.",
            "Write down every English word that comes to mind – without judging. Missing a word? Type it in German.",
          )}
        </p>
        {ingredientInput(false)}
        {helpRow}
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {ing.map((w) => (
            <li key={w} className="flex items-center gap-1 rounded-full border border-[#F26A21]/40 bg-white py-0.5 pl-2.5 pr-1 text-sm font-semibold text-[#1C120C]">
              {w}
              <button type="button" onClick={() => remove(w)} aria-label={t(`${w} entfernen`, `Remove ${w}`)} className={`flex h-5 w-5 items-center justify-center rounded-full text-[#8F3A1F]/60 hover:bg-[#FDE3C8] hover:text-[#8F3A1F] ${focusRing}`}>
                ×
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#6B3B24]">
          <span className="font-semibold">
            {ing.length} {t("Zutaten · gut sind 6–12", "ingredients · 6–12 is good")}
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
                <button key={w} type="button" onClick={() => add(w, true)} className={`rounded-full border border-dashed border-[#8F3A1F]/30 px-2.5 py-0.5 text-xs font-semibold text-[#6B3B24] hover:border-[#F26A21] ${focusRing}`}>
                  + {w}
                </button>
              ))}
            </div>
          </details>
        )}
        <button type="button" className={`${primaryBtn} mt-5`} disabled={!canExplain} onClick={() => setStep("explain")}>
          {t("Weiter: Für drei Gäste erklären", "Next: explain to three guests")}
        </button>
        {!canExplain && <p className="mt-2 text-xs text-[#3A1D12]/55">{t(`Mindestens ${MIN_INGREDIENTS} Zutaten.`, `At least ${MIN_INGREDIENTS} ingredients.`)}</p>}
      </div>
    );
  })();

  // --- Kochbuch ----------------------------------------------------------------------
  const served = DISHES.filter((d) => data.work[d.id]?.served);
  const recallNote = work.recall
    ? t(`Zuletzt nachgekocht: ${work.recall.known} von ${work.recall.total} gewusst.`, `Last re-cook: ${work.recall.known} of ${work.recall.total} recalled.`)
    : work.served && now > 0 && now < work.served + DAY
      ? t("Am besten ab morgen – mit etwas Abstand bleibt mehr hängen.", "Best from tomorrow – a little distance makes more of it stick.")
      : t("Jetzt ist ein guter Zeitpunkt.", "Now is a good time.");

  const net = (
    <ConceptNet
      core={dish.word}
      coreSub={
        lens === "kitchen"
          ? [t(`${ing.length} Zutaten`, `${ing.length} ingredients`), t(`${liveLinks.length} Verbindungen`, `${liveLinks.length} links`)]
          : [t(`${ing.length} Neuronen`, `${ing.length} neurons`), t(`${liveLinks.length} Synapsen`, `${liveLinks.length} synapses`)]
      }
      nodes={nodes}
      links={links}
      heat={heat}
      focus={netFocus}
      onFocus={setFocus}
    />
  );

  // --- Küche: Gläser und was Lenguini sagt ---------------------------------------
  const jars: Jar[] = nodes.map((node, i) => ({
    label: node.label,
    used: node.used,
    project: node.project,
    active: step === "collect" ? i === ing.length - 1 : node.active,
    pruned: node.pruned,
  }));
  const clip = (text: string, max = 120) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
  const lastOf = (text: string) => sentences(text).at(-1) ?? "";
  const GUEST_EN: Record<Guest, string> = { toddler: "a toddler", teen: "a teenager", professor: "a professor" };
  const prompt = step === "recall" && recall ? recall.prompts[recall.i] : undefined;
  const speech =
    step === "collect"
      ? ing.length
        ? `${dish.word} … ${ing.slice(-3).join(", ")} … what else?`
        : `${dish.word}? Tell me everything that comes to mind!`
      : step === "explain"
        ? work.explain[guest]?.trim()
          ? `“${clip(lastOf(work.explain[guest] ?? ""))}”`
          : `Now explain “${dish.word}” to ${GUEST_EN[guest]}.`
        : step === "project"
          ? work.project.trim()
            ? `“${clip(lastOf(work.project))}”`
            : `Let's cook something real: ${dish.project.title}.`
          : step === "served"
            ? `“${clip(sentences(work.project)[0] ?? "")}”`
            : prompt
              ? prompt.kind === "link"
                ? `How are “${prompt.a}” and “${prompt.b}” connected?`
                : `Explain “${dish.word}” to a toddler – from memory.`
              : recall
                ? `${recall.known} of ${recall.prompts.length} from memory. That's how cooking turns into talking.`
                : "Ready to re-cook from memory?";

  const progressOf = (d: Dish) => {
    const w = data.work[d.id];
    if (!w) return null;
    if (w.served) return t("Serviert", "Served");
    if (w.ingredients.length) return t(`${w.ingredients.length} Zutaten`, `${w.ingredients.length} ingredients`);
    return null;
  };

  return (
    <div className="text-left">
      {/* Lenguinis Küche */}
      <KitchenStage dish={dish} jars={jars} speech={speech} steps={STEPS.map((x) => ({ label: x.name, tech: x.tech, done: x.done }))} heat={heat} served={Boolean(work.served)} focus={focus} onFocus={setFocus} />
      <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h4 className="font-serif text-[1.6rem] leading-tight tracking-[-0.02em] text-[#1C120C] sm:text-3xl">{t("Lenguini kocht mit deinen Wörtern.", "Lenguini cooks with your words.")}</h4>
          <p className="mt-2 text-sm leading-7 text-[#3A1D12]/80 sm:text-base">
            {t(
              "Koch und Meister der Sprachen: Lenguini mischt Zutaten, bis daraus ein großartiges Gericht wird – ein spontanes Gespräch. Gekocht wird nach den drei Lenguini-Lerntechniken: frei sammeln und drei Gästen erklären, ein eigenes Projekt servieren, aus dem Gedächtnis nachkochen.",
              "Chef and master of languages: Lenguini mixes ingredients until they become a great dish – a spontaneous conversation. Cooking follows the three Lenguini learning techniques: gather freely and explain to three guests, serve your own project, re-cook from memory.",
            )}
          </p>
        </div>
        <ul className="flex shrink-0 flex-wrap gap-2" aria-label={t("Sprache", "Language")}>
          {LANGS.map((l) => (
            <li
              key={l.id}
              className={`flex items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3 text-xs font-semibold ${l.ready ? "bg-[#1C120C] text-white" : "border border-dashed border-[#8F3A1F]/25 text-[#8F3A1F]/60"}`}
            >
              <Image src={`/neurolini/flag-${l.id}.png`} width={24} height={24} alt="" className={`h-6 w-6 object-contain ${l.ready ? "" : "opacity-60 grayscale-[40%]"}`} />
              {tt(l.name)}
              {!l.ready && <span className="font-normal">· {t("bald", "soon")}</span>}
            </li>
          ))}
        </ul>
      </div>

      {/* Speisekarte: Begriffe */}
      <div className="mt-8">
        <Kicker>{t("Welcher Begriff kommt in den Topf?", "Which concept goes in the pot?")}</Kicker>
        <div className="-mx-1 mt-2 flex snap-x gap-2.5 overflow-x-auto px-1 pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4">
          {DISHES.map((d) => {
            const activeDish = d.id === dish.id;
            const prog = progressOf(d);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => chooseDish(d.id)}
                aria-pressed={activeDish}
                className={`min-w-[14rem] snap-start rounded-2xl border p-3.5 text-left transition ${focusRing} sm:min-w-0 ${
                  activeDish ? "border-[#F26A21] bg-white shadow-[0_10px_24px_rgba(242,106,33,0.16)]" : "border-[#8F3A1F]/10 bg-white/55 hover:border-[#F26A21]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-[#8F3A1F]/55">{tt(COURSES[d.level])}</span>
                  {prog && <span className="rounded-full bg-[#F26A21]/12 px-2 py-0.5 text-[0.6rem] font-bold text-[#D85A21]">{prog}</span>}
                </div>
                <div className="mt-1 font-serif text-xl leading-snug text-[#1C120C]">
                  {d.word} <span className="text-sm text-[#6B3B24]/70">· {tt(d.gloss)}</span>
                </div>
                <div className="mt-0.5 text-xs leading-5 text-[#6B3B24]">{tt(d.teaser)}</div>
                <div className="mt-2 inline-flex items-center gap-1 text-[0.68rem] font-semibold text-[#8F3A1F]/70">
                  <Glyph id="sheet" className="h-3.5 w-3.5" />
                  {tt(PRODUCTS[d.project.product])}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Die drei Lerntechniken als Schritte – frei begehbar, sobald freigeschaltet */}
      <ol className="mt-4 flex flex-wrap gap-2" aria-label={t("Schritte", "Steps")}>
        {STEPS.map((s) => {
          const current = step === s.id || (s.id === "project" && step === "served");
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={!s.open}
                aria-current={current ? "step" : undefined}
                onClick={() => (s.id === "project" && work.served ? setStep("served") : setStep(s.id))}
                className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${focusRing} disabled:cursor-not-allowed disabled:opacity-40 ${
                  current ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#8F3A1F]/15 bg-white text-[#3A1D12] hover:border-[#F26A21]"
                }`}
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[0.6rem] ${s.done ? "bg-[#F26A21] text-white" : current ? "bg-white/15" : "bg-[#8F3A1F]/10"}`}>{s.tech}</span>
                {tt(s.name)}
              </button>
            </li>
          );
        })}
      </ol>

      {/* Netz + Arbeitsfläche – oder das fertige Produkt */}
      {step === "served" && work.served ? (
        <div className="mt-3">
          <ProductScene
            key={`${dish.id}-${work.served}`}
            dish={dish}
            work={work}
            stats={{ ingredients: ing.length, links: liveLinks.length, inProject: usedProject.size, pruned: nodes.filter((x) => x.pruned).length }}
            net={net}
            recallNote={recallNote}
            onEdit={() => setStep("project")}
            onRecall={() => {
              setRecall(null);
              setStep("recall");
            }}
          />
        </div>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
          <Card className="order-2 p-3 sm:p-5 lg:order-1">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div role="radiogroup" aria-label={t("Erklären als", "Explain as")} className="inline-flex items-center rounded-full border border-[#8F3A1F]/15 bg-white p-0.5">
                <span className="px-2 text-[0.68rem] font-semibold text-[#8F3A1F]/65">{t("Erklärt als", "Explained as")}</span>
                {(
                  [
                    ["kitchen", ["Küche", "Kitchen"]],
                    ["brain", ["Gehirn", "Brain"]],
                  ] as [Lens, Text][]
                ).map(([id, name]) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={lens === id}
                    onClick={() => setLens(id)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${focusRing} ${lens === id ? "bg-[#F26A21] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"}`}
                  >
                    {tt(name)}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2">
              {net}
            </div>
            {step !== "collect" && (
              <div className="mb-3 px-1">
                {ingredientInput(true)}
                {helpRow}
              </div>
            )}
            <div className="min-h-[4.5rem] rounded-xl bg-white/70 px-3.5 py-3 text-sm leading-6 text-[#3A1D12]/80">{caption}</div>
            <div className="mt-3 px-1">
              <NetLegend lens={lens} />
            </div>
          </Card>
          <Card className="order-1 lg:order-2">{panel}</Card>
        </div>
      )}

      {/* Kochbuch: die fertigen Produkte */}
      <Card className="mt-4 py-4">
        <Kicker>{t("Dein Kochbuch", "Your cookbook")}</Kicker>
        {served.length === 0 ? (
          <p className="mt-2 text-sm leading-6 text-[#3A1D12]/65">
            {t("Noch leer. Jedes servierte Projekt landet hier – als fertiges Ergebnis zum Wiederlesen.", "Still empty. Every project you serve lands here – a finished result to reread.")}
          </p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {served.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => {
                    chooseDish(d.id);
                    setStep("served");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border border-[#8F3A1F]/15 bg-white px-3 py-1.5 text-sm font-semibold text-[#1C120C] transition hover:border-[#F26A21] ${focusRing}`}
                >
                  <Glyph id="sheet" className="h-4 w-4 text-[#8F3A1F]" />
                  {d.project.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="mt-4 text-center text-xs text-[#3A1D12]/45">
        {t("Dein Lernstand bleibt nur in diesem Browser gespeichert.", "Your progress is stored only in this browser.")}{" "}
        <button
          type="button"
          className="underline underline-offset-2 hover:text-[#8F3A1F]"
          onClick={() => {
            if (window.confirm(t("Lernstand wirklich zurücksetzen?", "Really reset your progress?"))) {
              resetNeurolini();
              chooseDish(DISHES[0].id);
              setStep("collect");
            }
          }}
        >
          {t("Zurücksetzen", "Reset")}
        </button>
      </p>
    </div>
  );
}
