"use client";

import { useEffect, useRef, useState } from "react";
import { AUDIENCES, DEMOCRACY, FRAGMENT_IDS, LINKS, type Audience, type FragmentId } from "@/lib/neurolini/democracy";
import { findDish } from "@/lib/neurolini/dishes";
import { pairKey } from "@/lib/neurolini/kitchen";
import { VOICE, type Lang, type Text } from "@/lib/neurolini/lang";
import { usePrefersReducedMotion } from "@/lib/motion";
import { useT } from "@/lib/i18n";
import { ConceptNet, type NetLink, type NetNode } from "./ConceptNet";
import type { Jar } from "./KitchenStage";
import { KitchenStage } from "./KitchenStage";
import { MethodLogo, type Tech } from "@/components/TechniqueTrio";

/*
 * „Zuschauen“: Die drei Lerntechniken laufen an einem Begriff (Democracy) in Lenguinis Küche
 * ab – in der gewählten Kochsprache, mit denselben Inhalten wie im Gericht (lib/neurolini/democracy.ts):
 *   A  Bruchstücke frei sammeln, dann für Kleinkind, Jugendlichen und Professor erklären –
 *      die Verbindungen wachsen im Netz
 *   B  Helens Tagebuch wird serviert
 *   C  Abruffragen festigen die schwierigsten Verbindungen
 * Läuft in ruhigem Tempo von selbst (die Einfälle kommen so langsam, wie Menschen sie haben),
 * solange die Bühne im Bild ist; ein Klick auf einen Schritt hält an. Das Logo der gerade
 * gezeigten Lerntechnik steht immer sichtbar daneben.
 * Bei reduzierter Bewegung: kein Selbstlauf, jeder Schritt vollständig.
 */

type BeatId = "collect" | "toddler" | "teen" | "professor" | "project" | "served" | "recall" | "end";
/** Ein Einfall alle 1,8 Sekunden – ungefähr so schnell, wie Menschen frei assoziieren. */
const IDEA_MS = 1800;
const ROUND_MS = 5200;
const BEATS: { id: BeatId; ms: number }[] = [
  { id: "collect", ms: IDEA_MS * 10 + 2400 },
  { id: "toddler", ms: 9000 },
  { id: "teen", ms: 10000 },
  { id: "professor", ms: 11000 },
  { id: "project", ms: 11000 },
  { id: "served", ms: 7000 },
  { id: "recall", ms: ROUND_MS * 3 },
  { id: "end", ms: 8000 },
];
const TICK = 200;
const AUDIENCE: Record<Audience, Text> = {
  toddler: ["Erklärt einem Kleinkind", "Explained to a toddler"],
  teen: ["Erklärt einem Jugendlichen", "Explained to a teenager"],
  professor: ["Erklärt einem Professor", "Explained to a professor"],
};
/** Die Pfeiler, die das Projekt aufgreift (je eine Rahmenbedingung) – plus die Menschen selbst. */
const PROJECT_IDS: FragmentId[] = ["vote", "assembly", "speech", "power", "people"];
/** Worauf die Abruffragen zielen. */
const RECALL_IDS: FragmentId[] = ["assembly", "speech", "people"];

const isAudience = (b: BeatId): b is Audience => (AUDIENCES as string[]).includes(b);

export function NeuroliniDemo({ lang, onCook }: { lang: Lang; onCook: () => void }) {
  const t = useT();
  const lesson = DEMOCRACY[lang];
  const voice = VOICE[lang];
  const dish = findDish(lang, "democracy")!;
  const word = (id: FragmentId) => lesson.fragments[id];
  const recallRounds = lesson.recall;
  const tt = (x: Text) => t(x[0], x[1]);
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pos, setPos] = useState({ beat: 0, t: 0 });
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => setVisible(entries.some((e) => e.isIntersecting)), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const playing = visible && !paused && !reduced;
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setPos((p) => (p.t + TICK >= BEATS[p.beat].ms ? { beat: (p.beat + 1) % BEATS.length, t: 0 } : { beat: p.beat, t: p.t + TICK }));
    }, TICK);
    return () => window.clearInterval(id);
  }, [playing]);

  // Angehalten oder ohne Bewegung: jeden Schritt vollständig zeigen
  const beat = BEATS[pos.beat].id;
  const time = playing ? pos.t : BEATS[pos.beat].ms;
  const at = (id: BeatId) => BEATS.findIndex((b) => b.id === id);
  const past = (id: BeatId) => pos.beat > at(id);
  const reached = (id: BeatId) => pos.beat >= at(id);

  // --- Netz und Gläser aus dem Zeitpunkt ableiten ---------------------------------
  const shownCount = beat === "collect" ? Math.min(FRAGMENT_IDS.length, Math.floor(time / IDEA_MS) + 1) : FRAGMENT_IDS.length;
  const fragments = FRAGMENT_IDS.slice(0, shownCount).map((id) => ({ id, word: word(id) }));
  const explained = AUDIENCES.filter((id) => past(id) || (beat === id && time > 1600));
  const weights = new Map<string, number>();
  for (const aud of explained)
    for (const [a, b] of LINKS[aud]) weights.set(pairKey(word(a), word(b)), (weights.get(pairKey(word(a), word(b))) ?? 0) + 1);
  const round = beat === "recall" ? Math.min(recallRounds.length - 1, Math.floor(time / ROUND_MS)) : -1;
  const recalled = beat === "end" ? recallRounds.length : beat === "recall" ? round + (time % ROUND_MS > ROUND_MS * 0.55 ? 1 : 0) : 0;
  // Abruf festigt die Verbindungen der gefragten Pfeiler
  RECALL_IDS.slice(0, recalled).forEach((id) => {
    for (const k of [...weights.keys()]) if (k.split("|").includes(word(id))) weights.set(k, weights.get(k)! + 1);
  });
  const links: NetLink[] = [...weights].map(([k, w]) => {
    const [a, b] = k.split("|");
    return { a, b, w };
  });

  const usedIds = new Set(explained.flatMap((aud) => LINKS[aud].flat()));
  const inProject = reached("project");
  const current = new Set<FragmentId>(
    beat === "collect"
      ? [fragments[fragments.length - 1].id]
      : isAudience(beat)
        ? LINKS[beat].flat()
        : beat === "project"
          ? PROJECT_IDS
          : beat === "recall"
            ? [RECALL_IDS[round]]
            : [],
  );
  const nodes: NetNode[] = fragments.map((f) => ({
    label: f.word,
    used: usedIds.has(f.id),
    project: inProject && PROJECT_IDS.includes(f.id),
    active: current.has(f.id) && beat !== "collect",
    pruned: false,
    degree: links.filter((l) => l.w > 0 && (l.a === f.word || l.b === f.word)).length,
  }));
  const jars: Jar[] = fragments.map((f) => ({
    label: f.word,
    used: usedIds.has(f.id),
    project: inProject && PROJECT_IDS.includes(f.id),
    active: current.has(f.id),
    pruned: false,
  }));

  const heat = beat === "collect" ? 0.2 : beat === "toddler" ? 0.35 : beat === "teen" ? 0.5 : beat === "professor" ? 0.65 : beat === "project" ? 0.85 : 1;
  const clip = (text: string, max = 120) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
  const speech =
    beat === "collect"
      ? `${lesson.word} … ${fragments
          .slice(-3)
          .map((f) => f.word)
          .join(", ")} …`
      : isAudience(beat)
        ? voice.quote(lesson.quotes[beat])
        : beat === "project"
          ? clip(lesson.project.taskShort, 118)
          : beat === "served"
            ? voice.served(lesson.project.title)
            : beat === "recall"
              ? time % ROUND_MS < ROUND_MS * 0.55
                ? recallRounds[round].question
                : recallRounds[round].answer
              : lesson.essence;

  const chalk: { label: Text; tech: string; done: boolean }[] = [
    { label: ["Zutaten sammeln", "Gather ingredients"], tech: "A", done: past("collect") },
    { label: ["Für drei Gäste erklären", "Explain to three guests"], tech: "A", done: past("professor") },
    { label: ["Projekt", "Project"], tech: "B", done: past("served") },
    { label: ["Nachkochen", "Re-cook"], tech: "C", done: past("recall") },
  ];

  // --- Text zum Schritt: die Techniken in den Worten der Seite (Substantivgruppen, ohne Anrede) ---
  const card = (() => {
    if (beat === "collect")
      return {
        tech: "A" as Tech,
        kicker: t("Lerntechnik A · Feynman-Technik", "Technique A · Feynman technique"),
        title: t("Freie Assoziation rund um den Begriff", "Free association around the concept"),
        body: t(
          "Alles, was zum Begriff gehört, kommt ungeordnet in den Topf: Menschen, Regeln, Rechte. Verbunden ist noch nichts.",
          "Everything that belongs to the concept goes into the pot, unsorted: people, rules, rights. Nothing is linked yet.",
        ),
        sample: null,
      };
    if (isAudience(beat))
      return {
        tech: "A" as Tech,
        kicker: t("Lerntechnik A · Feynman-Technik", "Technique A · Feynman technique"),
        title: t("Adressatengerechte Erklärung auf drei Komplexitätsebenen", "Audience-appropriate explanation on three levels of complexity"),
        body: t(
          "Der Begriff wird in seine Grundpfeiler zerlegt und einem Kleinkind, einem Jugendlichen und einem Professor erklärt. Wer erklärt, muss Zusammenhänge herstellen, die zum tatsächlichen Verstehen eines Sachverhaltes führen.",
          "The term is taken apart into its pillars and explained to a toddler, a teenager and a professor. Explaining means making connections that lead to genuine understanding of a subject.",
        ),
        sample: { tag: tt(AUDIENCE[beat]), text: voice.quote(lesson.quotes[beat]) },
      };
    if (beat === "project" || beat === "served")
      return {
        tech: "B" as Tech,
        kicker: t("Lerntechnik B · Projekt", "Technique B · Project"),
        title: t("Projektorientierte Anwendung", "Project-based application"),
        body: t(
          "Das Wissen wird in Helens Tagebuch angewendet: Sie ist 18, ihr Wahlrecht wurde ihr genommen, Proteste werden vom Militär aufgelöst, Bücher verboten. Aus ihrer Sicht wird reflektiert, was ohne Demokratie fehlt – für die Gesellschaft und für die eigene Zukunft. Was eine emotionale Ebene adressiert, bleibt besser hängen: Die Amygdala verstärkt die Speicherung im Hippocampus.",
          "The knowledge is applied in Helen's diary: she is 18, her right to vote has been taken away, protests are shut down by the military, books are banned. From her point of view, the project reflects on what is missing without democracy – for society and for her own future. What addresses an emotional level sticks better: the amygdala strengthens storage in the hippocampus.",
        ),
        sample: { tag: beat === "served" ? t("Das Endprodukt", "The end product") : lesson.project.title, text: beat === "served" ? lesson.project.title : lesson.project.taskShort },
      };
    if (beat === "recall")
      return {
        tech: "C" as Tech,
        kicker: t("Lerntechnik C · Active Recall", "Technique C · Active recall"),
        title: t(
          "Festigung der Verbindung und Langzeitspeicherung durch gezieltes Wiederholen schwieriger Inhalte",
          "Strengthening the connection and long-term storage through targeted repetition of difficult content",
        ),
        body: t(
          "Der präfrontale Cortex sucht die Spur, die der Hippocampus gelegt hat. Wiederholt wird zeitlich verteilt statt am Stück.",
          "The prefrontal cortex searches for the trace the hippocampus laid down. Repetition is spread out over time instead of done in one block.",
        ),
        sample: { tag: `${t("Frage", "Question")} ${round + 1}`, text: recallRounds[round].question, answer: time % ROUND_MS >= ROUND_MS * 0.55 || !playing ? recallRounds[round].answer : null },
      };
    return {
      tech: null,
      kicker: t("Das ganze Netz", "The whole network"),
      title: t("Drei Techniken. Ein Wort.", "Three techniques. One word."),
      body: t(
        "Aus losen Bruchstücken ist ein Netz geworden: erklärt, in einem eigenen Projekt angewendet und aus dem Gedächtnis abgerufen. So wird aus Zutaten ein Gericht – und aus Wissen ein Gespräch.",
        "Loose fragments have become a network: explained, applied in a project of one's own and recalled from memory. That is how ingredients become a dish – and knowledge becomes conversation.",
      ),
      sample: null,
    };
  })();

  const CHIPS: { label: Text; tech: string; beat: number; on: boolean }[] = [
    { label: ["Sammeln", "Gather"], tech: "A", beat: at("collect"), on: beat === "collect" },
    { label: ["Erklären", "Explain"], tech: "A", beat: at("toddler"), on: isAudience(beat) },
    { label: ["Projekt", "Project"], tech: "B", beat: at("project"), on: beat === "project" || beat === "served" },
    { label: ["Abruf", "Recall"], tech: "C", beat: at("recall"), on: beat === "recall" },
    { label: ["Ergebnis", "Result"], tech: "✓", beat: at("end"), on: beat === "end" },
  ];

  return (
    <div ref={ref}>
      {/* Schritte: springen und anhalten */}
      <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
        <ol className="flex shrink-0 gap-1.5" aria-label={t("Schritte der Vorschau", "Preview steps")}>
          {CHIPS.map((c) => (
            <li key={c.beat}>
              <button
                type="button"
                aria-current={c.on ? "step" : undefined}
                onClick={() => {
                  setPos({ beat: c.beat, t: 0 });
                  setPaused(true);
                }}
                className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border py-1 pl-1 pr-3.5 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] ${
                  c.on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#8F3A1F]/15 bg-white text-[#3A1D12] hover:border-[#F26A21]"
                }`}
              >
                {c.tech === "✓" ? (
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[0.7rem] ${c.on ? "bg-[#F26A21] text-white" : "bg-[#8F3A1F]/10"}`}>✓</span>
                ) : (
                  <MethodLogo tech={c.tech as Tech} className="h-7 w-7" />
                )}
                {tt(c.label)}
              </button>
            </li>
          ))}
        </ol>
        {!reduced && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? t("Vorschau abspielen", "Play preview") : t("Vorschau anhalten", "Pause preview")}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#8F3A1F]/15 bg-white text-[#3A1D12] transition hover:border-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
          >
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
              {paused ? <path d="M6 4.5v11l9-5.5z" fill="currentColor" /> : <path d="M6 4.5h3v11H6zM11 4.5h3v11h-3z" fill="currentColor" />}
            </svg>
          </button>
        )}
        <span className="ml-auto hidden h-1 w-32 overflow-hidden rounded-full bg-[#8F3A1F]/12 sm:block" aria-hidden="true">
          <span className="block h-full rounded-full bg-[#F26A21] transition-[width] duration-200 ease-linear" style={{ width: `${((pos.beat + time / BEATS[pos.beat].ms) / BEATS.length) * 100}%` }} />
        </span>
      </div>

      {/* Küche und Netz links, was gerade passiert rechts */}
      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <KitchenStage dish={dish} jars={jars} speech={speech} steps={chalk} heat={heat} served={reached("served")} focus={focus} onFocus={setFocus} />
          <div className="rounded-[1.5rem] border border-[#8F3A1F]/12 bg-[#FFFBF4]/90 p-3 shadow-[0_18px_44px_rgba(80,45,24,0.08)] sm:p-4">
            <ConceptNet
              core={lesson.word}
              summary={[t(`${fragments.length} Begriffe`, `${fragments.length} concepts`), t(`${links.length} Verbindungen`, `${links.length} links`)]}
              nodes={nodes}
              links={links}
              emphasis={new Set(isAudience(beat) ? LINKS[beat].map(([a, b]) => pairKey(word(a), word(b))) : [])}
              heat={heat}
              focus={focus}
              onFocus={setFocus}
            />
          </div>
        </div>
        <div className="relative min-h-[26rem]">
          <div className="flex flex-col overflow-y-auto rounded-[1.5rem] border border-[#8F3A1F]/12 bg-[#FFFBF4]/90 p-5 shadow-[0_18px_44px_rgba(80,45,24,0.08)] sm:p-6 lg:absolute lg:inset-0" aria-live="polite">
            <div className="flex items-center gap-4">
              {card.tech ? <MethodLogo key={card.tech} tech={card.tech} className="h-16 w-16" /> : null}
              <div className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">{card.kicker}</div>
            </div>
            <h4 className="mt-3 font-serif text-2xl leading-tight tracking-[-0.02em] text-[#1C120C]">{card.title}</h4>
            <p className="mt-3 text-sm leading-7 text-[#3A1D12]/80">{card.body}</p>
            {card.sample && (
              <div key={`${beat}-${round}`} className="mt-4 rounded-xl bg-white/85 p-3.5">
                <div className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-[#D85A21]">{card.sample.tag}</div>
                <p lang={lang} className="mt-1 font-serif text-[1.02rem] leading-relaxed text-[#1C120C]">
                  {card.sample.text}
                </p>
                {"answer" in card.sample && card.sample.answer && (
                  <p lang={lang} className="mt-1.5 text-sm leading-6 text-[#6B3B24]">
                    → {card.sample.answer}
                  </p>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={onCook}
              className="mt-auto self-start rounded-full bg-[#F26A21] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(242,106,33,0.3)] transition hover:bg-[#D4521A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C]"
            >
              {t("Selbst kochen", "Cook it yourself")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
