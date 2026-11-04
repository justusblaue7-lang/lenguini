"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  COURSES,
  HEATS,
  TOOL_IDS,
  TOOLS,
  checkTyped,
  clockNow,
  linkState,
  review,
  strength,
  tileKey,
  words,
  type Heat,
  type Step,
  type Story,
  type Text,
  type ToolId,
} from "@/lib/neurolini/kitchen";
import { STORIES } from "@/lib/neurolini/stories-en";
import { resetNeurolini, updateNeurolini, useNeurolini } from "@/lib/neurolini/store";
import { WORD_INDEX } from "@/lib/neurolini/words-en";
import { useT } from "@/lib/i18n";
import { KitchenNetwork, NetLegend, type Focus, type Lens, type NetIn, type NetTool } from "./KitchenNetwork";
import { Glyph } from "./icons";
import { ServeScene, type CookResult } from "./ServeScene";

/*
 * Neurolini – Lenguinis Erzählküche. Aufklappbares Werkzeug in „Lenguini's Brain“.
 *
 * Ablauf (selbstgesteuertes Lernen):
 *   1. Vorher: Geschichte wählen, Schärfe wählen, einschätzen, wie viele Sätze
 *      beim ersten Versuch gelingen.
 *   2. Kochen: Satz für Satz aus Zutaten bauen. Werkzeug-Zutaten (Herd,
 *      Messer, Gewürze, Schneebesen) verlangen eine Grammatik-Entscheidung.
 *      Tipps nur auf Wunsch; nach jedem Satz die eigene Sicherheit angeben.
 *   3. Servieren: Die Geschichte kommt auf den Teller – mit ihrem Schluss –,
 *      danach der Rückblick.
 * Das Netz daneben zeigt live, welche Zutat zu welchem Werkzeug läuft, und
 * wie dick die Wege durch richtiges Benutzen geworden sind.
 */

const LANGS: { id: string; name: Text; ready: boolean }[] = [
  { id: "en", name: ["Englisch", "English"], ready: true },
  { id: "de", name: ["Deutsch", "German"], ready: false },
  { id: "es", name: ["Spanisch", "Spanish"], ready: false },
  { id: "fr", name: ["Französisch", "French"], ready: false },
];

interface TrayTile {
  id: number;
  /** Index der Zutat im Satz; bei der falschen Zusatz-Zutat (mild) die Zutat, von der sie abgeleitet ist. */
  tile: number;
  text: string;
  /** Fertige Form – oder null, wenn erst ein Werkzeug sie herstellen muss. */
  form: string | null;
  fake: boolean;
}

interface Placed {
  id: number;
  form: string;
}

type Rating = "sure" | "unsure" | "guess";
type Phase = "intro" | "cook" | "ready" | "serve";

interface Cook {
  story: string;
  heat: Heat;
  predicted: number;
  i: number;
  tray: TrayTile[];
  placed: Placed[];
  choosing: { id: number; options: string[] } | null;
  typed: string;
  attempts: number;
  hint: boolean;
  /** Zutaten (Position im Satz), die beim letzten Abschmecken nicht stimmten. */
  wrong: number[];
  missedTiles: number[];
  missedTools: ToolId[];
  verdict: "right" | "failed" | null;
  note: Text | null;
  firstTry: number;
  used: Partial<Record<ToolId, number>>;
  missed: Partial<Record<ToolId, number>>;
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Zutaten für einen Satz bereitlegen – je nach Schärfe fertig oder roh, bei „mild“ mit einer falschen dazu. */
function makeTray(step: Step, heat: Heat, i: number): TrayTile[] {
  const tray: TrayTile[] = step.tiles.map((tile, k) => {
    const ready = heat === "mild" || tile.tool === "pan";
    return { id: k, tile: k, text: ready ? tile.w : (tile.base ?? "?"), form: ready ? tile.w : null, fake: false };
  });
  if (heat === "mild") {
    const withOptions = step.tiles.map((_, k) => k).filter((k) => step.tiles[k].options);
    if (withOptions.length) {
      const k = withOptions[i % withOptions.length];
      const wrong = step.tiles[k].options!.filter((o) => o !== step.tiles[k].w);
      const w = wrong[i % wrong.length];
      tray.push({ id: step.tiles.length, tile: k, text: w, form: w, fake: true });
    }
  }
  return shuffle(tray);
}

const freshStep = (story: Story, heat: Heat, i: number) => ({
  i,
  tray: makeTray(story.steps[i], heat, i),
  placed: [] as Placed[],
  choosing: null,
  typed: "",
  attempts: 0,
  hint: false,
  wrong: [] as number[],
  missedTiles: [] as number[],
  missedTools: [] as ToolId[],
  verdict: null,
  note: null,
});

const unique = <T,>(list: T[]) => [...new Set(list)];

function speak(text: string) {
  try {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    // keine Sprachausgabe
  }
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
      onClick={() => speak(text)}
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

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]";
const primaryBtn = `rounded-full bg-[#F26A21] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(242,106,33,0.3)] transition hover:bg-[#D4521A] disabled:cursor-not-allowed disabled:bg-[#8F3A1F]/25 disabled:shadow-none ${focusRing}`;
const secondaryBtn = `rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
const chip = `inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[0.95rem] font-semibold transition ${focusRing}`;

/** Welche Werkzeuge dieser Satz braucht – als Tipp (ohne Lösung) oder als Rezept (mit Lösung). */
function Recipe({ step, solved }: { step: Step; solved: boolean }) {
  const t = useT();
  const tools = step.tiles.filter((tile) => tile.tool !== "pan" && tile.label);
  if (!tools.length)
    return (
      <p className="text-sm text-[#3A1D12]/80">
        <Glyph id="pan" className="mr-1 inline h-4 w-4 align-[-3px] text-[#8F3A1F]" />
        {t("Nur die Pfanne: Hier kommt es auf die Reihenfolge an.", "Just the pan: this one is all about word order.")}
      </p>
    );
  return (
    <ul className="space-y-1.5">
      {tools.map((tile, k) => (
        <li key={k} className="flex items-start gap-2 text-sm leading-6 text-[#3A1D12]/85">
          <Glyph id={tile.tool} className="mt-1 h-4 w-4 text-[#8F3A1F]" />
          <span>
            <span className="font-semibold text-[#1C120C]">{t(TOOLS[tile.tool].name[0], TOOLS[tile.tool].name[1])}</span> · {t(tile.label![0], tile.label![1])}
            {solved ? (
              <span className="ml-1 whitespace-nowrap font-semibold text-[#D85A21]">
                {tile.base && tile.base !== tile.w ? `${tile.base} → ` : "→ "}
                {tile.w}
              </span>
            ) : (
              tile.base && <span className="ml-1 text-[#6B3B24]">({tile.base})</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Neurolini
// ---------------------------------------------------------------------------
export function Neurolini() {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  const data = useNeurolini();
  const [lens, setLens] = useState<Lens>("kitchen");
  const [storyId, setStoryId] = useState(STORIES[0].id);
  const [phase, setPhase] = useState<Phase>("intro");
  const [heat, setHeat] = useState<Heat>("medium");
  const [predicted, setPredicted] = useState<number | null>(null);
  const [cook, setCook] = useState<Cook | null>(null);
  const [result, setResult] = useState<CookResult | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [flash, setFlash] = useState<{ n: number; ok: boolean } | null>(null);
  const [now, setNow] = useState(0);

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

  const story = STORIES.find((s) => s.id === storyId) ?? STORIES[0];
  const n = story.steps.length;
  const stepIndex = phase === "cook" && cook ? cook.i : phase === "ready" ? n - 1 : 0;
  const step = story.steps[stepIndex];
  const solved = phase === "ready" || (phase === "cook" && cook?.verdict != null);
  const viewHeat = cook && phase !== "intro" ? cook.heat : heat;

  // --- Was gerade auf dem Brett liegt ----------------------------------------
  const inUse = new Set<number>();
  if (phase === "cook" && cook) {
    if (cook.heat === "hot") {
      const typed = new Set(words(cook.typed));
      step.tiles.forEach((tile, k) => {
        if (words(tile.w).every((w) => typed.has(w))) inUse.add(k);
      });
    } else {
      for (const p of cook.placed) {
        const tray = cook.tray.find((x) => x.id === p.id);
        if (tray && !tray.fake) inUse.add(tray.tile);
      }
    }
  }

  const showForm = (k: number) => solved || viewHeat === "mild" || step.tiles[k].tool === "pan";
  const inputs: NetIn[] = step.tiles.map((tile, k) => {
    const ws = data.words[tileKey(tile)];
    return {
      key: String(k),
      label: showForm(k) ? tile.w : (tile.base ?? "?"),
      tool: tile.tool,
      g: strength(ws, now),
      state: linkState(ws, now),
      active: solved || inUse.has(k) ? 1 : 0.15,
      wrong: !solved && phase === "cook" && Boolean(cook?.wrong.includes(k)),
    };
  });

  const tools = Object.fromEntries(
    TOOL_IDS.map((id) => {
      const own = inputs.filter((i) => i.tool === id);
      const label = step.tiles.find((tile) => tile.tool === id && tile.label)?.label;
      const reveal = label && (solved || (phase === "cook" && cook?.hint));
      const tool: NetTool = {
        used: own.length > 0,
        active: phase === "intro" || own.length === 0 ? 0 : own.filter((i) => i.active > 0.5).length / own.length,
        g: strength(data.tools[id], now),
        setting: reveal ? tt(label).split(" – ")[0] : null,
      };
      return [id, tool];
    }),
  ) as Record<ToolId, NetTool>;

  const done = phase === "ready" || phase === "serve" ? n : phase === "cook" && cook ? cook.i + (cook.verdict === "right" ? 1 : 0) : 0;
  const partial = phase === "cook" && cook && !cook.verdict ? (inUse.size / step.tiles.length) * 0.6 : 0;
  const out = { value: (done + partial) / n, big: `${done}/${n}`, small: t("Sätze im Topf", "sentences in the pot") };

  // --- Ablauf ------------------------------------------------------------------
  const chooseStory = (id: string) => {
    setStoryId(id);
    setPhase("intro");
    setCook(null);
    setPredicted(null);
    setResult(null);
    setFocus(null);
    setFlash(null);
    const last = data.served[id];
    if (last) setHeat(last.heat);
  };

  const startCooking = () => {
    if (predicted === null) return;
    setCook({ story: story.id, heat, predicted, firstTry: 0, used: {}, missed: {}, ...freshStep(story, heat, 0) });
    setPhase("cook");
    setFocus(null);
    setFlash(null);
  };

  const patch = (p: Partial<Cook>) => cook && setCook({ ...cook, ...p });

  const pick = (tray: TrayTile) => {
    if (!cook || cook.verdict || cook.placed.some((p) => p.id === tray.id)) return;
    if (tray.form) {
      patch({ placed: [...cook.placed, { id: tray.id, form: tray.form }], choosing: null, wrong: [], note: null });
      return;
    }
    const tile = step.tiles[tray.tile];
    patch({ choosing: { id: tray.id, options: shuffle(tile.options ?? [tile.w]) }, note: null });
  };

  const choose = (form: string) => {
    if (!cook?.choosing) return;
    patch({ placed: [...cook.placed, { id: cook.choosing.id, form }], choosing: null, wrong: [], note: null });
  };

  const unplace = (pos: number) => {
    if (!cook || cook.verdict) return;
    patch({ placed: cook.placed.filter((_, k) => k !== pos), wrong: [], note: null });
  };

  const taste = () => {
    if (!cook || cook.verdict) return;
    let wrongTiles: number[] = [];
    let tools: ToolId[] = [];
    if (cook.heat === "hot") {
      if (!cook.typed.trim()) return;
      const res = checkTyped(step, cook.typed);
      if (!res.ok) {
        wrongTiles = res.wrongTiles;
        tools = unique([...wrongTiles.map((k) => step.tiles[k].tool), ...(res.orderOff ? (["pan"] as ToolId[]) : [])]);
      }
    } else {
      if (cook.placed.length < step.tiles.length) {
        patch({ note: ["Es fehlen noch Zutaten.", "Some ingredients are still missing."] });
        return;
      }
      if (cook.placed.length > step.tiles.length) {
        patch({ note: ["Eine Zutat ist zu viel – eine gehört nicht in diesen Satz.", "One ingredient too many – one doesn't belong in this sentence."] });
        return;
      }
      step.tiles.forEach((tile, k) => {
        const p = cook.placed[k];
        if (p.form === tile.w) return;
        wrongTiles.push(k);
        const src = cook.tray.find((x) => x.id === p.id)!;
        const srcTile = step.tiles[src.tile];
        tools.push(src.fake || (srcTile.tool !== "pan" && p.form !== srcTile.w) ? srcTile.tool : "pan");
      });
      tools = unique(tools);
    }

    const ok = wrongTiles.length === 0 && tools.length === 0;
    setFlash((f) => ({ n: (f?.n ?? 0) + 1, ok }));
    if (ok) {
      patch({ verdict: "right", wrong: [], note: null, choosing: null });
      return;
    }
    const attempts = cook.attempts + 1;
    patch({
      attempts,
      wrong: wrongTiles,
      missedTiles: unique([...cook.missedTiles, ...wrongTiles]),
      missedTools: unique([...cook.missedTools, ...tools]),
      verdict: attempts >= 2 ? "failed" : null,
      choosing: null,
      note:
        attempts >= 2
          ? null
          : [
              `Noch nicht ganz. Schau auf ${tools.map((x) => TOOLS[x].name[0]).join(" und ")} – die markierten Zutaten passen noch nicht.`,
              `Not quite. Check the ${tools.map((x) => TOOLS[x].name[1].toLowerCase()).join(" and ")} – the marked ingredients don't fit yet.`,
            ],
    });
  };

  const finishStep = (rating: Rating | null) => {
    if (!cook || !cook.verdict) return;
    const ok = cook.verdict === "right";
    const real = clockNow();
    const usedTools = unique(step.tiles.map((tile) => tile.tool));
    const damp = rating === "unsure" ? 0.6 : 1;
    updateNeurolini((d) => {
      // Jede Zutat einmal pro Satz – auch wenn sie (wie „I“) doppelt vorkommt.
      const right = new Map<string, boolean>();
      step.tiles.forEach((tile, k) => right.set(tileKey(tile), (right.get(tileKey(tile)) ?? true) && ok && !cook.missedTiles.includes(k)));
      const wordsNext = { ...d.words };
      for (const [key, good] of right) wordsNext[key] = review(wordsNext[key], good, real, damp);
      const toolsNext = { ...d.tools };
      for (const id of usedTools) {
        const good = ok && !cook.missedTools.includes(id) && !cook.hint && rating !== "guess";
        toolsNext[id] = review(toolsNext[id], good, real, damp);
      }
      return { ...d, words: wordsNext, tools: toolsNext };
    });
    const used = { ...cook.used };
    const missed = { ...cook.missed };
    for (const id of usedTools) {
      used[id] = (used[id] ?? 0) + 1;
      if (cook.missedTools.includes(id)) missed[id] = (missed[id] ?? 0) + 1;
    }
    const firstTry = cook.firstTry + (ok && cook.attempts === 0 && !cook.hint ? 1 : 0);
    setFlash(null);
    setFocus(null);
    if (cook.i + 1 < n) {
      setCook({ ...cook, ...freshStep(story, cook.heat, cook.i + 1), firstTry, used, missed });
    } else {
      setCook({ ...cook, firstTry, used, missed });
      setPhase("ready");
    }
  };

  const serve = () => {
    if (!cook) return;
    const entry = { at: clockNow(), heat: cook.heat, predicted: cook.predicted, firstTry: cook.firstTry, steps: n };
    updateNeurolini((d) => ({ ...d, served: { ...d.served, [story.id]: entry } }));
    setResult({ ...entry, used: cook.used, missed: cook.missed });
    setPhase("serve");
  };

  const replay = (id: string) => {
    setStoryId(id);
    setResult(null);
    setCook(null);
    setPhase("serve");
  };

  // --- Bildunterschrift ------------------------------------------------------------
  const caption = (() => {
    if (!focus) {
      return (
        <p>
          {lens === "kitchen"
            ? t(
                "So kocht dein Kopf einen Satz: Jede Zutat läuft zu dem Werkzeug, das sie braucht. Der Herd stellt die Zeit ein, das Messer die Form, Gewürze geben den Geschmack, der Schneebesen verbindet, die Pfanne bringt alles in Reihenfolge. Was du gerade benutzt, leuchtet – was du oft richtig benutzt, bekommt einen dicken Weg.",
                "This is how your head cooks a sentence: every ingredient runs to the tool it needs. The stove sets the time, the knife the form, spices add flavour, the whisk links, the pan puts everything in order. What you're using lights up – what you often use correctly gets a thick path.",
              )
            : t(
                "Jede Zutat ist ein Signal aus deinem Gedächtnis. Über feine Dendriten erreicht es eine Neuronen-Gruppe, die ein Grammatik-Muster gelernt hat – etwa „Vergangenheit“. Ihr Axon trägt es weiter in deinen Satz. Jedes richtige Benutzen macht die Synapsen dicker; ohne Übung verblassen sie wieder.",
                "Every ingredient is a signal from your memory. Through fine dendrites it reaches a group of neurons that has learned a grammar pattern – say, “past”. Their axon carries it on into your sentence. Every correct use thickens the synapses; without practice they fade again.",
              )}
        </p>
      );
    }
    if (focus.kind === "input") {
      const k = Number(focus.key);
      const tile = step.tiles[k];
      const inp = inputs[k];
      if (!tile || !inp) return null;
      return (
        <p>
          <span className="font-bold text-[#1C120C]">{inp.label}</span> → {tt(TOOLS[tile.tool].name)} ({tt(TOOLS[tile.tool].short)})
          <br />
          {inp.state === "new"
            ? t("Noch nie gekocht – der Weg ist erst gestrichelt.", "Never cooked yet – the path is only dotted.")
            : lens === "kitchen"
              ? t(`Wegstärke ${Math.round(inp.g * 100)} % – je öfter du die Zutat richtig verwendest, desto dicker.`, `Path strength ${Math.round(inp.g * 100)} % – the more often you use it correctly, the thicker.`)
              : t(`Gedächtnisspur ${Math.round(inp.g * 100)} % – sie wird mit jedem richtigen Abruf stabiler.`, `Memory trace ${Math.round(inp.g * 100)} % – every correct recall makes it more stable.`)}
        </p>
      );
    }
    if (focus.kind === "tool") {
      const tool = TOOLS[focus.id];
      const g = tools[focus.id].g;
      return (
        <p>
          <span className="font-bold text-[#1C120C]">
            {tt(tool.name)} · {tt(tool.skill)}
          </span>{" "}
          – {lens === "kitchen" ? tt(tool.what) : tt(tool.brain)} <span className="whitespace-nowrap text-xs font-semibold text-[#D85A21]">{tool.example}</span>
          <br />
          {g > 0
            ? t(`Stärke dieses Werkzeugs bei dir: ${Math.round(g * 100)} %.`, `Your strength with this tool: ${Math.round(g * 100)} %.`)
            : t("Dieses Werkzeug hast du noch nicht benutzt.", "You haven't used this tool yet.")}
        </p>
      );
    }
    return (
      <p>
        <span className="font-bold text-[#1C120C]">{story.title[1]}</span>: {out.big} {out.small}.
        <br />
        {t("Wenn alle Sätze im Topf sind, wird serviert – und erst dann erfährst du, wie die Geschichte ausgeht.", "Once every sentence is in the pot, you serve – and only then do you find out how the story ends.")}
      </p>
    );
  })();

  // --- Seitenleiste ------------------------------------------------------------------
  const storyTools = unique(story.steps.flatMap((s) => s.tiles.map((tile) => tile.tool))).filter((id) => id !== "pan");
  const last = data.served[story.id];

  const panel = (() => {
    if (phase === "ready" && cook) {
      return (
        <div>
          <Kicker>{t("Alles gar", "All cooked")}</Kicker>
          <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{story.title[1]}</h4>
          <p className="mt-2 text-sm leading-6 text-[#3A1D12]/80">
            {t(`Alle ${n} Sätze sind im Topf, ${cook.firstTry} davon beim ersten Versuch ohne Tipp.`, `All ${n} sentences are in the pot, ${cook.firstTry} of them on the first try without a hint.`)}
          </p>
          <p className="mt-2 text-sm leading-6 text-[#3A1D12]/80">{t("Beim Servieren kommt die ganze Geschichte auf den Teller – mit ihrem Schluss.", "When you serve, the whole story comes onto the plate – with its ending.")}</p>
          <button type="button" className={`${primaryBtn} mt-5 px-7 py-3 text-base`} onClick={serve}>
            {t("Servieren", "Serve")}
          </button>
        </div>
      );
    }

    if (phase === "cook" && cook) {
      const placedIds = new Set(cook.placed.map((p) => p.id));
      const choosingTray = cook.choosing ? cook.tray.find((x) => x.id === cook.choosing!.id) : null;
      const choosingTile = choosingTray ? step.tiles[choosingTray.tile] : null;
      return (
        <div>
          <div className="flex items-center justify-between gap-3">
            <Kicker>
              {t(`Satz ${cook.i + 1} von ${n}`, `Sentence ${cook.i + 1} of ${n}`)} · {tt(HEATS.find((h) => h.id === cook.heat)!.name)}
            </Kicker>
            <div className="flex gap-1" aria-hidden="true">
              {story.steps.map((_, k) => (
                <span key={k} className={`h-1.5 w-3 rounded-full ${k < cook.i ? "bg-[#F26A21]" : k === cook.i ? "bg-[#1C120C]/60" : "bg-[#8F3A1F]/15"}`} />
              ))}
            </div>
          </div>
          <p className="mt-3 text-sm text-[#6B3B24]">{t("Koch diesen Satz auf Englisch:", "Cook this sentence in English:")}</p>
          <p className="mt-1 font-serif text-xl leading-snug text-[#1C120C]">{step.de}</p>

          {cook.heat === "hot" ? (
            <form
              className="mt-4"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                taste();
              }}
            >
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Rohe Zutaten", "Raw ingredients")}>
                {cook.tray.map((x) => {
                  const tile = step.tiles[x.tile];
                  return (
                    <span key={x.id} className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#8F3A1F]/25 px-2 py-0.5 text-xs font-semibold text-[#6B3B24]">
                      {tile.tool !== "pan" && <Glyph id={tile.tool} className="h-3.5 w-3.5" />}
                      {x.text}
                    </span>
                  );
                })}
              </div>
              <input
                type="text"
                value={cook.typed}
                disabled={Boolean(cook.verdict)}
                onChange={(e) => patch({ typed: e.target.value, wrong: [], note: null })}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-label={t("Dein Satz auf Englisch", "Your sentence in English")}
                placeholder={t("Schreib den Satz auf Englisch …", "Write the sentence in English …")}
                className={`mt-3 w-full rounded-xl border bg-white px-3.5 py-3 text-base text-[#1C120C] outline-none transition focus:border-[#F26A21] ${cook.wrong.length ? "border-[#8F3A1F]/60" : "border-[#8F3A1F]/20"}`}
              />
            </form>
          ) : (
            <>
              <div
                className={`mt-4 flex min-h-[3.25rem] flex-wrap items-center gap-1.5 rounded-xl border border-dashed p-2 ${cook.verdict === "right" ? "border-[#F26A21] bg-[#FFF3E6]" : "border-[#8F3A1F]/25 bg-white/70"}`}
                role="group"
                aria-label={t("Dein Satz", "Your sentence")}
              >
                {cook.placed.length === 0 && <span className="px-1.5 text-sm text-[#3A1D12]/45">{t("Tipp die Zutaten in der richtigen Reihenfolge an.", "Tap the ingredients in the right order.")}</span>}
                {cook.placed.map((p, pos) => (
                  <button
                    key={`${p.id}-${pos}`}
                    type="button"
                    onClick={() => unplace(pos)}
                    disabled={Boolean(cook.verdict)}
                    className={`${chip} ${cook.wrong.includes(pos) ? "border-[#8F3A1F] bg-[#8F3A1F]/10 text-[#8F3A1F]" : "border-[#F26A21]/40 bg-white text-[#1C120C] hover:border-[#F26A21]"}`}
                  >
                    {p.form}
                  </button>
                ))}
              </div>
              {!cook.verdict && (
                <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={t("Zutaten", "Ingredients")}>
                  {cook.tray
                    .filter((x) => !placedIds.has(x.id))
                    .map((x) => {
                      const tile = step.tiles[x.tile];
                      const raw = x.form === null;
                      return (
                        <button
                          key={x.id}
                          type="button"
                          onClick={() => pick(x)}
                          aria-expanded={raw ? cook.choosing?.id === x.id : undefined}
                          className={`${chip} ${
                            raw
                              ? cook.choosing?.id === x.id
                                ? "border-[#F26A21] bg-[#FDE3C8] text-[#1C120C]"
                                : "border-[#8F3A1F]/30 bg-[#FFF3E6] text-[#4A2A18] hover:border-[#F26A21]"
                              : "border-[#8F3A1F]/15 bg-white text-[#1C120C] hover:border-[#F26A21]"
                          }`}
                        >
                          {raw && <Glyph id={tile.tool} className="h-4 w-4 text-[#8F3A1F]" />}
                          <span className={raw ? "italic" : undefined}>{x.text}</span>
                        </button>
                      );
                    })}
                </div>
              )}
              {cook.choosing && choosingTile && (
                <div className="mt-3 rounded-xl bg-[#FDE3C8]/60 p-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-[#4A2A18]">
                    <Glyph id={choosingTile.tool} className="h-4 w-4" />
                    {tt(TOOLS[choosingTile.tool].ask)}
                    {choosingTile.base && <span className="font-normal italic">({choosingTile.base})</span>}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={tt(TOOLS[choosingTile.tool].ask)}>
                    {cook.choosing.options.map((o) => (
                      <button key={o} type="button" onClick={() => choose(o)} className={`${chip} border-[#8F3A1F]/20 bg-white text-[#1C120C] hover:border-[#F26A21]`}>
                        {o}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {cook.hint && !cook.verdict && (
            <div className="mt-3 rounded-xl border border-[#F26A21]/25 bg-white/80 p-3">
              <div className="mb-1.5 text-xs font-semibold text-[#8F3A1F]">{t("Rezept-Tipp: Diese Werkzeuge braucht der Satz", "Recipe tip: this sentence needs these tools")}</div>
              <Recipe step={step} solved={false} />
            </div>
          )}

          <div aria-live="polite">
            {cook.note && <p className="mt-3 text-sm leading-6 text-[#8F3A1F]">{tt(cook.note)}</p>}
            {cook.verdict && (
              <div className={`mt-4 rounded-xl p-3.5 ${cook.verdict === "right" ? "bg-[#FFF3E6]" : "bg-white/80"}`}>
                <p className="text-sm font-bold text-[#1C120C]">{cook.verdict === "right" ? t("Gekocht!", "Cooked!") : t("Hier ist das Rezept:", "Here's the recipe:")}</p>
                <div className="mt-1 flex items-start gap-2.5">
                  <SpeakButton text={step.en} label={t("Satz anhören", "Listen to the sentence")} />
                  <p className="font-serif text-lg leading-snug text-[#1C120C]">{step.en}</p>
                </div>
                <div className="mt-3">
                  <Recipe step={step} solved />
                </div>
              </div>
            )}
          </div>

          {!cook.verdict ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" className={primaryBtn} onClick={taste}>
                {t("Abschmecken", "Taste it")}
              </button>
              <button type="button" className={secondaryBtn} disabled={cook.hint} onClick={() => patch({ hint: true })}>
                {t("Rezept-Tipp", "Recipe tip")}
              </button>
              {cook.heat !== "hot" && cook.placed.length > 0 && (
                <button
                  type="button"
                  className="px-2 text-sm font-semibold text-[#8F3A1F] underline decoration-[#8F3A1F]/30 underline-offset-4 hover:text-[#F26A21]"
                  onClick={() => patch({ placed: [], wrong: [], choosing: null, note: null })}
                >
                  {t("Leeren", "Clear")}
                </button>
              )}
            </div>
          ) : cook.verdict === "right" ? (
            <div className="mt-4">
              <p className="text-sm font-semibold text-[#3A1D12]">{t("Wie sicher warst du?", "How sure were you?")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={primaryBtn} onClick={() => finishStep("sure")}>
                  {t("Sicher", "Sure")}
                </button>
                <button type="button" className={secondaryBtn} onClick={() => finishStep("unsure")}>
                  {t("Unsicher", "Unsure")}
                </button>
                <button type="button" className={secondaryBtn} onClick={() => finishStep("guess")}>
                  {t("Geraten", "Guessed")}
                </button>
              </div>
              <p className="mt-2 text-xs leading-5 text-[#3A1D12]/55">
                {t("Deine ehrliche Einschätzung entscheidet, wie stark der Weg wächst – Geratenes kommt bald wieder.", "Your honest answer decides how much the path grows – guesses come back soon.")}
              </p>
            </div>
          ) : (
            <button type="button" className={`${primaryBtn} mt-4`} onClick={() => finishStep(null)}>
              {cook.i + 1 < n ? t("Nächster Satz", "Next sentence") : t("Weiter", "Continue")}
            </button>
          )}
        </div>
      );
    }

    // Vorher: Schärfe wählen und einschätzen
    return (
      <div>
        <Kicker>
          {tt(COURSES[story.level])} · Level {story.level}
        </Kicker>
        <h4 className="mt-2 font-serif text-2xl leading-tight text-[#1C120C]">{story.title[1]}</h4>
        <p className="mt-1 text-sm leading-6 text-[#6B3B24]">{tt(story.teaser)}</p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-[#4A2A18]">
          <span className="font-semibold text-[#8F3A1F]/70">{t("Werkzeuge in dieser Geschichte:", "Tools in this story:")}</span>
          {storyTools.map((id) => (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-semibold">
              <Glyph id={id} className="h-3.5 w-3.5 text-[#8F3A1F]" />
              {tt(TOOLS[id].name)}
            </span>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-[#3A1D12]/60">{tt(story.focus)}</p>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-[#3A1D12]">{t("Wie scharf soll es sein?", "How hot do you want it?")}</legend>
          <div className="mt-2 inline-flex rounded-full border border-[#8F3A1F]/15 bg-white p-0.5" role="radiogroup" aria-label={t("Schärfe", "Heat")}>
            {HEATS.map((h, k) => (
              <button
                key={h.id}
                type="button"
                role="radio"
                aria-checked={heat === h.id}
                onClick={() => setHeat(h.id)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${focusRing} ${heat === h.id ? "bg-[#F26A21] text-white" : "text-[#6B3B24] hover:text-[#1C120C]"}`}
              >
                <Chili count={k + 1} />
                {tt(h.name)}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs leading-5 text-[#3A1D12]/65">{tt(HEATS.find((h) => h.id === heat)!.what)}</p>
        </fieldset>

        <fieldset className="mt-4">
          <legend className="text-sm font-semibold text-[#3A1D12]">
            {t(`Wie viele der ${n} Sätze schaffst du beim ersten Versuch ohne Tipp?`, `How many of the ${n} sentences will you get right first time, without a hint?`)}
          </legend>
          <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Deine Einschätzung", "Your estimate")}>
            {Array.from({ length: n + 1 }, (_, k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={predicted === k}
                onClick={() => setPredicted(k)}
                className={`h-9 w-9 rounded-full border text-sm font-bold transition ${focusRing} ${predicted === k ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#8F3A1F]/20 bg-white text-[#3A1D12] hover:border-[#F26A21]"}`}
              >
                {k}
              </button>
            ))}
          </div>
        </fieldset>

        {last && (
          <p className="mt-4 text-xs leading-5 text-[#3A1D12]/65">
            {t(
              `Schon im Kochbuch: zuletzt ${last.firstTry} von ${last.steps} beim ersten Versuch (${HEATS.find((h) => h.id === last.heat)!.name[0]}). Diesmal schärfer?`,
              `Already in your cookbook: last time ${last.firstTry} of ${last.steps} first try (${HEATS.find((h) => h.id === last.heat)!.name[1]}). Hotter this time?`,
            )}
          </p>
        )}

        <button type="button" className={`${primaryBtn} mt-5`} disabled={predicted === null} onClick={startCooking}>
          {t("Loskochen", "Start cooking")}
        </button>
        {predicted === null && <p className="mt-2 text-xs text-[#3A1D12]/50">{t("Erst einschätzen, dann kochen.", "Make your guess first, then cook.")}</p>}
      </div>
    );
  })();

  // --- Kochbuch ------------------------------------------------------------------
  const servedStories = STORIES.filter((s) => data.served[s.id]);
  const cookedWords = new Set(servedStories.flatMap((s) => s.steps.flatMap((st) => words(st.en))).filter((w) => WORD_INDEX.has(w) || WORD_INDEX.has(w.toUpperCase())));
  const nextStory = STORIES.find((s) => s.id !== story.id && !data.served[s.id] && s.level >= story.level) ?? STORIES.find((s) => s.id !== story.id && !data.served[s.id]) ?? null;

  const LENSES: { id: Lens; name: Text }[] = [
    { id: "kitchen", name: ["Küche", "Kitchen"] },
    { id: "brain", name: ["Gehirn", "Brain"] },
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
          <h4 className="font-serif text-[1.7rem] leading-tight tracking-[-0.02em] text-[#1C120C] sm:text-3xl">{t("Aus Wörtern wird eine Geschichte.", "Words become a story.")}</h4>
          <p className="mt-2 text-sm leading-7 text-[#3A1D12]/80 sm:text-base">
            {t(
              "Jede Geschichte ist ein Gericht. Wörter sind die Zutaten, Grammatik ist das Werkzeug: Der Herd stellt die Zeit ein, Gewürze wie would und could geben den Geschmack. Koch Satz für Satz – erst beim Servieren erfährst du, wie die Geschichte endet.",
              "Every story is a dish. Words are the ingredients, grammar is the tool: the stove sets the time, spices like would and could add the flavour. Cook it sentence by sentence – only when you serve do you find out how the story ends.",
            )}
          </p>
          <ul className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start" aria-label={t("Sprache", "Language")}>
            {LANGS.map((l) => (
              <li
                key={l.id}
                className={`flex items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3 text-xs font-semibold ${l.ready ? "bg-[#1C120C] text-white" : "border border-dashed border-[#8F3A1F]/25 text-[#8F3A1F]/60"}`}
              >
                <Image src={`/neurolini/flag-${l.id}.png`} width={24} height={24} alt="" className={`h-6 w-6 object-contain ${l.ready ? "" : "opacity-60 grayscale-[40%]"}`} />
                {tt(l.name)}
                {l.ready ? (
                  <span className="font-normal text-white/60">
                    · {STORIES.length} {t("Geschichten", "stories")}
                  </span>
                ) : (
                  <span className="font-normal">· {t("bald", "soon")}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Speisekarte */}
      <div className="mt-8">
        <Kicker>{t("Welche Geschichte kochen wir?", "Which story are we cooking?")}</Kicker>
        <div className="-mx-1 mt-2 flex snap-x gap-2.5 overflow-x-auto px-1 pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3">
          {STORIES.map((s) => {
            const active = s.id === story.id;
            const served = data.served[s.id];
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => chooseStory(s.id)}
                aria-pressed={active}
                className={`min-w-[15rem] snap-start rounded-2xl border p-3.5 text-left transition ${focusRing} sm:min-w-0 ${
                  active ? "border-[#F26A21] bg-white shadow-[0_10px_24px_rgba(242,106,33,0.16)]" : "border-[#8F3A1F]/10 bg-white/55 hover:border-[#F26A21]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-[#8F3A1F]/55">
                    {tt(COURSES[s.level])} · L{s.level}
                  </span>
                  {served && <span className="rounded-full bg-[#F26A21]/12 px-2 py-0.5 text-[0.6rem] font-bold text-[#D85A21]">{t("Im Kochbuch", "In your cookbook")}</span>}
                </div>
                <div className="mt-1 font-serif text-lg leading-snug text-[#1C120C]">{s.title[1]}</div>
                <div className="mt-0.5 text-xs leading-5 text-[#6B3B24]">{tt(s.teaser)}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Küche + Kochstelle – oder der servierte Teller */}
      {phase === "serve" ? (
        <div className="mt-3">
          <ServeScene
            key={`${story.id}-${result ? "fresh" : "replay"}`}
            story={story}
            result={result}
            strengthOf={(id) => strength(data.tools[id], now)}
            next={nextStory}
            onMenu={() => chooseStory(story.id)}
            onStory={chooseStory}
          />
        </div>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
          <Card className="order-2 p-3 sm:p-5 lg:order-1">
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
            </div>
            <div className="mt-2">
              <KitchenNetwork inputs={inputs} tools={tools} out={out} lens={lens} focus={focus} onFocus={setFocus} flash={flash} />
            </div>
            <div className="min-h-[4.5rem] rounded-xl bg-white/70 px-3.5 py-3 text-sm leading-6 text-[#3A1D12]/80">{caption}</div>
            <div className="mt-3 px-1">
              <NetLegend lens={lens} />
            </div>
          </Card>
          <Card className="order-1 lg:order-2">{panel}</Card>
        </div>
      )}

      {/* Kochbuch */}
      <Card className="mt-4 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Kicker>{t("Dein Kochbuch", "Your cookbook")}</Kicker>
          {cookedWords.size > 0 && (
            <span className="text-xs text-[#3A1D12]/60">
              {t(`${cookedWords.size} der 1000 häufigsten Wörter schon gekocht`, `${cookedWords.size} of the 1000 most common words cooked so far`)}
            </span>
          )}
        </div>
        {servedStories.length === 0 ? (
          <p className="mt-2 text-sm leading-6 text-[#3A1D12]/65">
            {t("Noch leer. Jede servierte Geschichte landet hier – zum Wiederlesen und Anhören.", "Still empty. Every story you serve lands here – to reread and listen to.")}
          </p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {servedStories.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => replay(s.id)} className={`${chip} border-[#8F3A1F]/15 bg-white text-sm text-[#1C120C] hover:border-[#F26A21]`}>
                  <Glyph id="pot" className="h-4 w-4 text-[#8F3A1F]" />
                  {s.title[1]}
                  <span className="text-xs font-normal text-[#6B3B24]">
                    {data.served[s.id].firstTry}/{data.served[s.id].steps}
                  </span>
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
              chooseStory(STORIES[0].id);
            }
          }}
        >
          {t("Zurücksetzen", "Reset")}
        </button>
      </p>
    </div>
  );
}

/** Kleine Chilis für die Schärfe. */
function Chili({ count }: { count: number }) {
  return (
    <span className="inline-flex" aria-hidden="true">
      {Array.from({ length: count }, (_, k) => (
        <svg key={k} viewBox="0 0 12 16" className="-ml-0.5 h-3 w-2.5 first:ml-0">
          <path d="M6.5 4.2c2.6.4 3.6 2.6 2.9 5.3C8.6 12.6 5.6 15 2.6 15c-.8 0-.9-.6-.3-.9 2.3-1.3 3.3-3.3 3.3-6.2 0-1.9.2-3.4.9-3.7z" fill="currentColor" />
          <path d="M6.6 4.3c0-1.3.6-2.4 1.8-3" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      ))}
    </span>
  );
}
