"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { HEATS, TOOL_IDS, TOOLS, type Heat, type Story, type ToolId } from "@/lib/neurolini/kitchen";
import { useT } from "@/lib/i18n";
import { Glyph } from "./icons";
import { Pot } from "./KitchenNetwork";

/*
 * Servieren: Der Deckel hebt sich, die gekochten Sätze landen nacheinander
 * auf dem Teller – und erst jetzt kommt der Schluss der Geschichte heraus.
 * Danach der Rückblick (selbstgesteuertes Lernen): Einschätzung vorher
 * gegen Ergebnis, welches Werkzeug noch Übung braucht, was als Nächstes.
 */

export interface CookResult {
  heat: Heat;
  predicted: number;
  firstTry: number;
  steps: number;
  used: Partial<Record<ToolId, number>>;
  missed: Partial<Record<ToolId, number>>;
}

const LINE_START = 0.9;
const LINE_GAP = 0.5;

/** Kleine Zutaten, die beim Öffnen aus dem Topf springen. */
const BITS = [
  { dx: -46, dy: -58, c: "#F26A21", r: 3.2 },
  { dx: -24, dy: -76, c: "#D9A03F", r: 2.6 },
  { dx: -4, dy: -88, c: "#8F3A1F", r: 2.4 },
  { dx: 18, dy: -72, c: "#F26A21", r: 3 },
  { dx: 40, dy: -60, c: "#D9A03F", r: 2.8 },
  { dx: 56, dy: -40, c: "#C9A27A", r: 2.2 },
  { dx: -58, dy: -34, c: "#C9A27A", r: 2.4 },
];

export function ServeScene({
  story,
  result,
  strengthOf,
  next,
  onMenu,
  onStory,
}: {
  story: Story;
  result: CookResult | null;
  strengthOf: (tool: ToolId) => number;
  next: Story | null;
  onMenu: () => void;
  onStory: (id: string) => void;
}) {
  const t = useT();
  const [showDe, setShowDe] = useState(false);
  const [reading, setReading] = useState<number | null>(null);

  const lines = [...story.steps.map((s) => ({ en: s.en, de: s.de, end: false })), ...story.ending.map((e) => ({ ...e, end: true }))];
  const endAt = LINE_START + story.steps.length * LINE_GAP + 0.6;
  const afterAt = endAt + story.ending.length * 0.9 + 0.6;

  useEffect(() => () => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // keine Sprachausgabe
    }
  }, []);

  const readAll = () => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (reading !== null) {
      synth.cancel();
      setReading(null);
      return;
    }
    synth.cancel();
    let k = 0;
    const speakNext = () => {
      if (k >= lines.length) {
        setReading(null);
        return;
      }
      const idx = k;
      const u = new SpeechSynthesisUtterance(lines[idx].en);
      u.lang = "en-US";
      u.rate = 0.88;
      u.onstart = () => setReading(idx);
      u.onend = () => {
        k++;
        speakNext();
      };
      u.onerror = () => setReading(null);
      synth.speak(u);
    };
    speakNext();
  };

  // Rückblick
  const heatName = HEATS.find((h) => h.id === result?.heat)?.name ?? HEATS[1].name;
  const usedTools = TOOL_IDS.filter((id) => (result?.used[id] ?? 0) > 0);
  const weakest = usedTools.filter((id) => (result?.missed[id] ?? 0) > 0).sort((a, b) => (result!.missed[b] ?? 0) - (result!.missed[a] ?? 0))[0];
  const calibration = (() => {
    if (!result) return null;
    const diff = result.firstTry - result.predicted;
    if (diff === 0) return t("Punktlandung: Du hast dich genau richtig eingeschätzt.", "Spot on: you judged yourself exactly right.");
    if (Math.abs(diff) === 1) return t("Fast genau eingeschätzt – gutes Gespür.", "Almost exactly right – good instinct.");
    if (diff > 1) return t("Du kannst mehr, als du dachtest. Trau dir beim nächsten Mal mehr Schärfe zu.", "You can do more than you thought. Try a hotter level next time.");
    return t(
      "Diesmal war es schärfer als gedacht. Das ist normal – wer sich ehrlich einschätzt, übt gezielter.",
      "This one was hotter than expected. That's normal – an honest self-check helps you practise smarter.",
    );
  })();

  return (
    <div className="nl-serve overflow-hidden rounded-[1.5rem] border border-[#8F3A1F]/12 bg-[radial-gradient(circle_at_50%_0%,#FDE3C8_0%,#FFFBF4_55%)] px-4 py-6 shadow-[0_18px_44px_rgba(80,45,24,0.08)] sm:px-8 sm:py-8">
      <style>{`
        .nl-serve .nl-lid { transform-box: fill-box; transform-origin: 15% 100%; animation: nlLid 0.9s 0.2s cubic-bezier(.3,1.5,.5,1) forwards; }
        @keyframes nlLid { to { transform: translate(-22px, -30px) rotate(-26deg); } }
        .nl-bit { opacity: 0; animation: nlBit 1.1s var(--d) cubic-bezier(.2,.8,.3,1) forwards; }
        @keyframes nlBit { 0% { opacity: 0; transform: translate(0, 0) scale(.6); } 25% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), var(--y)) scale(1); } }
        .nl-ladle { opacity: 0; animation: nlLadle .7s cubic-bezier(.2,.9,.3,1.1) forwards; }
        @keyframes nlLadle { from { opacity: 0; transform: translateY(-26px) scale(.97); filter: blur(2px); } to { opacity: 1; transform: none; filter: none; } }
        .nl-ending { opacity: 0; animation: nlEnding 1.1s ease forwards; }
        @keyframes nlEnding { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
        .nl-later { opacity: 0; animation: nlLater .6s ease forwards; }
        @keyframes nlLater { to { opacity: 1; } }
        [data-motion="reduce"] .nl-serve .nl-lid { animation: none; transform: translate(-22px, -30px) rotate(-26deg); }
        [data-motion="reduce"] .nl-bit { display: none; }
        [data-motion="reduce"] .nl-ladle, [data-motion="reduce"] .nl-ending, [data-motion="reduce"] .nl-later { animation: none; opacity: 1; }
      `}</style>

      {/* Der Topf öffnet sich */}
      <div className="flex flex-col items-center text-center">
        <svg viewBox="0 0 200 150" className="w-36 sm:w-44" aria-hidden="true">
          <g transform="translate(0 6)">
            {BITS.map((b, i) => (
              <circle
                key={i}
                cx={100}
                cy={86}
                r={b.r}
                fill={b.c}
                className="nl-bit"
                style={{ "--x": `${b.dx}px`, "--y": `${b.dy}px`, "--d": `${0.45 + i * 0.06}s` } as CSSProperties}
              />
            ))}
            <Pot cx={100} cy={86} r={70} heat={1} lettering lid />
          </g>
        </svg>
        <div className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">{t("Serviert", "Served")}</div>
        <h4 className="mt-1 font-serif text-3xl leading-tight tracking-[-0.02em] text-[#1C120C]">{story.title[1]}</h4>
        <p className="mt-0.5 text-sm text-[#6B3B24]">{t(story.teaser[0], story.teaser[1])}</p>
      </div>

      {/* Der Teller */}
      <div className="mx-auto mt-6 max-w-2xl rounded-[2rem] bg-white p-5 shadow-[0_24px_50px_rgba(80,45,24,0.12)] ring-[10px] ring-[#FFF1E2] sm:p-8">
        <ol className="space-y-2.5">
          {lines
            .filter((l) => !l.end)
            .map((l, i) => (
              <li
                key={i}
                className={`nl-ladle rounded-lg px-2 py-0.5 font-serif text-[1.08rem] leading-relaxed text-[#1C120C] transition-colors sm:text-lg ${reading === i ? "bg-[#FDE3C8]" : ""}`}
                style={{ animationDelay: `${LINE_START + i * LINE_GAP}s` }}
              >
                {l.en}
                {showDe && <span className="block font-sans text-xs leading-5 text-[#6B3B24]">{l.de}</span>}
              </li>
            ))}
        </ol>
        <div className="mt-5 border-t border-dashed border-[#8F3A1F]/20 pt-4">
          <div className="nl-later text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#D85A21]" style={{ animationDelay: `${endAt - 0.3}s` }}>
            {t("Und dann …", "And then …")}
          </div>
          <div className="mt-2 space-y-2">
            {lines
              .map((l, i) => ({ ...l, i }))
              .filter((l) => l.end)
              .map((l, k) => (
                <p
                  key={l.i}
                  className={`nl-ending rounded-xl px-3 py-1.5 font-serif text-[1.08rem] italic leading-relaxed text-[#4A2A18] transition-colors sm:text-lg ${reading === l.i ? "bg-[#FDE3C8]" : "bg-[#FFF6EC]"}`}
                  style={{ animationDelay: `${endAt + k * 0.9}s` }}
                >
                  {l.en}
                  {showDe && <span className="block font-sans text-xs not-italic leading-5 text-[#6B3B24]">{l.de}</span>}
                </p>
              ))}
          </div>
        </div>
      </div>

      <div className="nl-later mt-5 flex flex-wrap justify-center gap-2" style={{ animationDelay: `${afterAt}s` }}>
        <button
          type="button"
          onClick={readAll}
          className="rounded-full bg-[#F26A21] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(242,106,33,0.3)] transition hover:bg-[#D4521A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C]"
        >
          {reading !== null ? t("Vorlesen stoppen", "Stop reading") : t("Geschichte vorlesen", "Read the story aloud")}
        </button>
        <button
          type="button"
          onClick={() => setShowDe((v) => !v)}
          aria-pressed={showDe}
          className="rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
        >
          {showDe ? t("Deutsch ausblenden", "Hide German") : t("Deutsch zeigen", "Show German")}
        </button>
      </div>

      {/* Rückblick */}
      {result && (
        <div className="nl-later mx-auto mt-6 max-w-2xl rounded-[1.25rem] border border-[#8F3A1F]/12 bg-[#FFFBF4] p-5" style={{ animationDelay: `${afterAt + 0.3}s` }}>
          <div className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">{t("Dein Rückblick", "Looking back")}</div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-center sm:grid-cols-3">
            <div className="rounded-xl bg-white p-3">
              <div className="text-2xl font-bold text-[#1C120C]">{result.predicted}</div>
              <div className="text-xs text-[#6B3B24]">{t("vorher geschätzt", "your guess")}</div>
            </div>
            <div className="rounded-xl bg-white p-3">
              <div className="text-2xl font-bold text-[#F26A21]">
                {result.firstTry}/{result.steps}
              </div>
              <div className="text-xs text-[#6B3B24]">{t("beim ersten Versuch", "first try")}</div>
            </div>
            <div className="col-span-2 rounded-xl bg-white p-3 sm:col-span-1">
              <div className="text-2xl font-bold text-[#1C120C]">{t(heatName[0], heatName[1])}</div>
              <div className="text-xs text-[#6B3B24]">{t("Schärfe", "heat")}</div>
            </div>
          </div>
          <p className="mt-3 text-sm leading-6 text-[#3A1D12]/85">{calibration}</p>

          <ul className="mt-4 space-y-2">
            {usedTools.map((id) => (
              <li key={id} className="flex items-center gap-2.5 text-sm">
                <Glyph id={id} className="h-5 w-5 text-[#8F3A1F]" />
                <span className="w-28 shrink-0 font-semibold text-[#1C120C] sm:w-32">{t(TOOLS[id].name[0], TOOLS[id].name[1])}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#8F3A1F]/12">
                  <span className="block h-full rounded-full bg-[#F26A21] transition-[width] duration-700" style={{ width: `${Math.round(strengthOf(id) * 100)}%` }} />
                </span>
                <span className="w-20 shrink-0 text-right text-xs text-[#6B3B24]">
                  {(result.missed[id] ?? 0) > 0 ? t(`${result.missed[id]}× daneben`, `${result.missed[id]}× off`) : t("sauber", "clean")}
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-4 text-sm leading-6 text-[#3A1D12]/85">
            {weakest
              ? t(
                  `Am meisten Übung braucht gerade: ${TOOLS[weakest].name[0]} (${TOOLS[weakest].skill[0]}).`,
                  `What needs the most practice right now: the ${TOOLS[weakest].name[1].toLowerCase()} (${TOOLS[weakest].skill[1].toLowerCase()}).`,
                )
              : t("Kein Werkzeug ist dir aus der Hand gerutscht.", "No tool slipped out of your hand.")}{" "}
            {t(
              "Koch die Geschichte in ein paar Tagen noch einmal – mit Pause dazwischen bleibt mehr hängen.",
              "Cook this story again in a few days – with a break in between, more of it sticks.",
            )}
          </p>
        </div>
      )}

      <div className="nl-later mt-6 flex flex-wrap justify-center gap-2" style={{ animationDelay: `${afterAt + (result ? 0.6 : 0)}s` }}>
        {next && (
          <button
            type="button"
            onClick={() => onStory(next.id)}
            className="rounded-full bg-[#1C120C] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#3A1D12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
          >
            {t("Nächste Geschichte:", "Next story:")} {next.title[1]}
          </button>
        )}
        <button
          type="button"
          onClick={onMenu}
          className="rounded-full border border-[#8F3A1F]/25 bg-white px-4 py-2 text-sm font-semibold text-[#3A1D12] transition hover:border-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
        >
          {t("Zur Speisekarte", "Back to the menu")}
        </button>
      </div>
    </div>
  );
}
