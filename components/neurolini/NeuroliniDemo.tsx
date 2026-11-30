"use client";

import { useEffect, useRef, useState } from "react";
import { AUDIENCES, DEMOCRACY, type Audience, type FragmentId } from "@/lib/neurolini/democracy";
import { pairKey } from "@/lib/neurolini/kitchen";
import { VOICE, type Lang, type Text } from "@/lib/neurolini/lang";
import { usePrefersReducedMotion } from "@/lib/motion";
import { useT } from "@/lib/i18n";
import { ConceptNet, type NetLink, type NetNode } from "./ConceptNet";
import { KitchenScene, type SceneJar } from "./KitchenScene";
import { MethodLogo, type Tech } from "@/components/TechniqueTrio";
import { SituationRoomCard } from "@/components/situation-rooms/SituationRoomCard";

/*
 * Der Ablauf an einem Wort (für Eltern): oben die drei Schritte als verbundener Pfad
 * (A Feynman-Technik → B Situation Rooms → C Active Recall), darunter Lenguinis Küche im
 * Kinoformat und darunter links in ruhigen Worten, was passiert, rechts das Begriffsnetz
 * (bzw. der Situation Room).
 * Beispiel: „Democracy“ in der gewählten Sprache, fünf Grundpfeiler.
 * Läuft in ruhigem Tempo von selbst, solange es im Bild ist; ein Klick auf einen Schritt hält an.
 * Bei reduzierter Bewegung: kein Selbstlauf, jeder Schritt vollständig.
 */

type BeatId = "collect" | "toddler" | "teen" | "professor" | "project" | "recall" | "end";
// zügig, aber lesbar: ein Durchlauf dauert gut 40 Sekunden
const IDEA_MS = 800;
const ROUND_MS = 4300;
const BEATS: { id: BeatId; ms: number }[] = [
  { id: "collect", ms: IDEA_MS * 5 + 1200 },
  { id: "toddler", ms: 4600 },
  { id: "teen", ms: 5200 },
  { id: "professor", ms: 5800 },
  { id: "project", ms: 6800 },
  { id: "recall", ms: ROUND_MS * 3 },
  { id: "end", ms: 4800 },
];
const TICK = 200;

/** Fünf Grundpfeiler genügen, um das Prinzip zu sehen. */
const DEMO_IDS: FragmentId[] = ["people", "vote", "majority", "speech", "courts"];
/** Verbindungen, die beim Erklären wachsen – je Erklärung mehr Tiefe. */
const DEMO_LINKS: Record<Audience, Array<[FragmentId, FragmentId]>> = {
  toddler: [
    ["people", "vote"],
    ["vote", "majority"],
  ],
  teen: [
    ["people", "speech"],
    ["vote", "speech"],
  ],
  professor: [
    ["courts", "majority"],
    ["courts", "speech"],
    ["people", "courts"],
  ],
};
/** Was das Projekt aufgreift und worauf die drei Abruffragen zielen. */
const PROJECT_IDS: FragmentId[] = ["people", "vote", "speech", "courts"];
const RECALL_IDS: FragmentId[] = ["people", "vote", "courts"];
const AUDIENCE: Record<Audience, Text> = {
  toddler: ["Erklärt einem Kleinkind", "Explained to a toddler"],
  teen: ["Erklärt einem Jugendlichen", "Explained to a teenager"],
  professor: ["Erklärt einem Professor", "Explained to a professor"],
};
const isAudience = (b: BeatId): b is Audience => (AUDIENCES as string[]).includes(b);
const PHASE: Record<BeatId, 0 | 1 | 2 | 3> = { collect: 0, toddler: 0, teen: 0, professor: 0, project: 1, recall: 2, end: 3 };

export function NeuroliniDemo({ lang, onTry }: { lang: Lang; onTry: () => void }) {
  const t = useT();
  const lesson = DEMOCRACY[lang];
  const voice = VOICE[lang];
  const word = (id: FragmentId) => lesson.fragments[id];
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
    const io = new IntersectionObserver((entries) => setVisible(entries.some((e) => e.isIntersecting)), { threshold: 0.3 });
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

  const beat = BEATS[pos.beat].id;
  const time = playing ? pos.t : BEATS[pos.beat].ms;
  const at = (id: BeatId) => BEATS.findIndex((b) => b.id === id);
  const past = (id: BeatId) => pos.beat > at(id);
  const phase = PHASE[beat];

  // --- Netz aus dem Zeitpunkt ableiten ------------------------------------------------
  const shown = beat === "collect" ? Math.min(DEMO_IDS.length, Math.floor(time / IDEA_MS) + 1) : DEMO_IDS.length;
  const ids = DEMO_IDS.slice(0, shown);
  const explained = AUDIENCES.filter((id) => past(id) || (beat === id && time > 700));
  const weights = new Map<string, number>();
  for (const aud of explained) for (const [a, b] of DEMO_LINKS[aud]) weights.set(pairKey(word(a), word(b)), (weights.get(pairKey(word(a), word(b))) ?? 0) + 1);
  // Angehalten: die Frage, bei der man steht (nach einem Klick auf den Schritt die erste), mit Antwort
  const round = beat === "recall" ? Math.min(lesson.recall.length - 1, Math.floor((playing ? time : pos.t) / ROUND_MS)) : -1;
  const answerShown = beat === "recall" && (time % ROUND_MS >= ROUND_MS * 0.5 || !playing);
  const recalled = beat === "end" ? RECALL_IDS.length : beat === "recall" ? round + (answerShown ? 1 : 0) : 0;
  RECALL_IDS.slice(0, recalled).forEach((id) => {
    for (const k of [...weights.keys()]) if (k.split("|").includes(word(id))) weights.set(k, weights.get(k)! + 1);
  });
  const links: NetLink[] = [...weights].map(([k, w]) => {
    const [a, b] = k.split("|");
    return { a, b, w };
  });
  const used = new Set(explained.flatMap((aud) => DEMO_LINKS[aud].flat()));
  const current = new Set<FragmentId>(isAudience(beat) ? DEMO_LINKS[beat].flat() : beat === "recall" ? [RECALL_IDS[round]] : beat === "collect" ? [ids[ids.length - 1]] : []);
  const nodes: NetNode[] = ids.map((id) => ({
    label: word(id),
    used: used.has(id),
    project: phase >= 1 && PROJECT_IDS.includes(id),
    active: current.has(id),
    pruned: false,
    degree: links.filter((l) => l.a === word(id) || l.b === word(id)).length,
  }));
  const heat = [0.3, 0.65, 0.9, 1][phase];
  const sceneJars: SceneJar[] = DEMO_IDS.map((id, i) => ({
    label: word(id),
    shown: i < ids.length,
    active: current.has(id),
    project: phase >= 1 && PROJECT_IDS.includes(id),
  }));
  // Lenguinis Sprechblase (in der Sprache des Beispiels, darüber eine kurze Einordnung)
  const speech =
    beat === "collect"
      ? { tag: t("Sammeln", "Collecting"), text: voice.collectAsk(lesson.word), lang }
      : isAudience(beat)
        ? { tag: tt(AUDIENCE[beat]), text: voice.quote(lesson.quotes[beat]), lang }
        : beat === "project"
          ? { tag: "Situation Room B", text: voice.projectNow(lesson.project.title), lang }
          : beat === "recall"
            ? { tag: answerShown ? t("Antwort aus dem Gedächtnis", "Answer from memory") : `${t("Frage", "Question")} ${round + 1} / ${lesson.recall.length}`, text: answerShown ? lesson.recall[round].answer : lesson.recall[round].question, lang }
            : { text: lesson.essence, lang };
  const chalk = ["A", "B", "C"].map((n, i) => ({ n, done: phase > i, on: phase === i }));

  // --- Text zum Schritt -----------------------------------------------------------------
  const copy = (() => {
    if (beat === "collect")
      return {
        sub: t("Sammeln", "Collect"),
        title: t("Freie Assoziation rund um den Begriff", "Free association around the concept"),
        body: t(
          "Wörter, die zum Kernbegriff passen, werden gesammelt und spannen ein Netz an Assoziationen.",
          "Words that fit the core concept are collected and span a network of associations.",
        ),
      };
    if (isAudience(beat))
      return {
        sub: t("Erklären", "Explain"),
        title: t("Adressatengerechte Erklärung auf drei Komplexitätsebenen", "Audience-appropriate explanation on three levels of complexity"),
        body: t(
          "Der Begriff wird einem Kleinkind, einem Jugendlichen und einem Professor erklärt. Wer erklärt, muss Zusammenhänge herstellen – das führt zum tatsächlichen Verstehen.",
          "The concept is explained to a toddler, a teenager and a professor. Explaining means making connections – that is what leads to real understanding.",
        ),
      };
    if (beat === "project")
      return {
        sub: t("Situation Room B: Politische Verhandlung", "Situation Room B: Political negotiation"),
        title: t("Anwenden im eigenen Projekt", "Applying it in a project"),
        body: t(
          "Das Wissen wird in Form eines Projekts in einem begehbaren Raum angewendet: Als Vermittler leitest du die Verhandlung zwischen drei Parteien – die Kerngedanken von Demokratie sollen hierbei herausgestellt werden.",
          "The knowledge is applied as a project in a room you can walk through: as the mediator you lead the negotiation between three parties – bringing out the core ideas of democracy along the way.",
        ),
      };
    if (beat === "recall")
      return {
        sub: `${t("Frage", "Question")} ${round + 1} / ${lesson.recall.length}`,
        title: t("Festigung durch gezielte Abfrage", "Consolidation through targeted retrieval"),
        body: t(
          "Gezielte Fragen holen das Wissen ohne Nachsehen aus dem Gedächtnis. Jede Antwort stärkt die Verbindungen – so wird es langfristig gespeichert.",
          "Targeted questions bring the knowledge back from memory without looking it up. Every answer strengthens the connections – that is how it is stored long term.",
        ),
      };
    return {
      sub: t("Ergebnis", "Result"),
      title: t("Drei Schritte. Ein Begriff, der sitzt.", "Three steps. A concept that sticks."),
      body: t(
        "Aus losen Wörtern ist ein Netz geworden: verstanden, in einem eigenen Projekt angewendet und gezielt abgefragt. So wird aus Vokabeln Sprache, die man benutzen kann.",
        "Loose words have become a network: understood, applied in a project of one's own and retrieved on purpose. That is how vocabulary becomes language you can use.",
      ),
    };
  })();

  const steps: { tech: Tech; n: string; name: string; sub: string; beat: BeatId; span: BeatId[] }[] = [
    { tech: "A", n: "A", name: t("Feynman-Technik", "Feynman technique"), sub: t("Echtes Verständnis", "Real understanding"), beat: "collect", span: ["collect", "toddler", "teen", "professor"] },
    { tech: "B", n: "B", name: "Situation Rooms", sub: t("Projekte", "Projects"), beat: "project", span: ["project"] },
    { tech: "C", n: "C", name: "Active Recall", sub: t("Gezielte Abfrage", "Targeted retrieval"), beat: "recall", span: ["recall"] },
  ];
  // Fortschritt je Schritt (0 … 1)
  const progress = (span: BeatId[]) => {
    const total = span.reduce((s, id) => s + BEATS[at(id)].ms, 0);
    let done = 0;
    for (const id of span) {
      if (past(id)) done += BEATS[at(id)].ms;
      else if (beat === id) done += time;
    }
    return Math.min(1, done / total);
  };

  return (
    <div ref={ref}>
      {/* Die drei Schritte als verbundener Pfad: Kreise auf einer Linie, die sich mit dem Ablauf füllt */}
      <ol className="relative grid grid-cols-3" aria-label={t("Die drei Schritte", "The three steps")}>
        <span aria-hidden="true" className="absolute left-[16.67%] right-[16.67%] top-[2.25rem] h-[2px] rounded-full bg-[#8F3A1F]/12 sm:top-[2.75rem]" />
        <span
          aria-hidden="true"
          className="absolute left-[16.67%] top-[2.25rem] h-[2px] rounded-full bg-gradient-to-r from-[#F6A160] to-[#F26A21] transition-[width] duration-300 ease-linear sm:top-[2.75rem]"
          style={{ width: `${(phase === 3 ? 1 : Math.min(1, (phase + progress(steps[phase].span)) / 2)) * 66.66}%` }}
        />
        {steps.map((s, i) => {
          const on = phase === i;
          const done = phase > i;
          return (
            <li key={s.n} className="relative flex justify-center">
              <button
                type="button"
                aria-current={on ? "step" : undefined}
                onClick={() => {
                  setPos({ beat: at(s.beat), t: 0 });
                  setPaused(true);
                }}
                className="group flex flex-col items-center text-center focus-visible:outline-none"
              >
                <span className={`relative rounded-full bg-[#FFFBF4] p-1 transition duration-500 ${on ? "ring-2 ring-[#F26A21] shadow-[0_14px_32px_rgba(242,106,33,0.25)]" : done ? "ring-2 ring-[#F6A160]/70" : "ring-1 ring-[#8F3A1F]/15 group-hover:ring-[#F26A21]/60"} group-focus-visible:ring-2 group-focus-visible:ring-[#1C120C]`}>
                  <MethodLogo tech={s.tech} className={`h-[3.75rem] w-[3.75rem] transition-transform duration-500 sm:h-[4.75rem] sm:w-[4.75rem] ${on ? "scale-105" : ""}`} />
                </span>
                <span className="mt-3 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{s.sub}</span>
                <span className={`mt-1 font-serif text-lg font-semibold leading-tight tracking-[-0.02em] transition-colors sm:text-xl ${on || phase === 3 ? "text-[#1C120C]" : "text-[#1C120C]/50"}`}>{s.name}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Die Küche im Kinoformat über die ganze Breite */}
      <div className="mt-10">
        <KitchenScene word={lesson.word} jars={sceneJars} speech={speech} steps={chalk} served={phase >= 1} />
      </div>

      {/* Darunter: links in ruhigen Worten, was passiert – rechts das Begriffsnetz bzw. der Situation Room */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-12">
        <div className="min-w-0" aria-live="polite">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{copy.sub}</p>
          <h4 className="mt-2 font-serif text-[1.7rem] font-semibold leading-[1.12] tracking-[-0.025em] text-[#1C120C]">{copy.title}</h4>
          <p className="mt-3 max-w-xl text-[1.02rem] leading-7 text-[#4A2A18]/85">{copy.body}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!reduced && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#1C120C] ring-1 ring-[#8F3A1F]/15 transition hover:ring-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
              >
                <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
                  {paused ? <path d="M6 4.5v11l9-5.5z" fill="currentColor" /> : <path d="M6 4.5h3v11H6zM11 4.5h3v11h-3z" fill="currentColor" />}
                </svg>
                {paused ? t("Abspielen", "Play") : t("Anhalten", "Pause")}
              </button>
            )}
            <button
              type="button"
              onClick={onTry}
              className="inline-flex items-center gap-2 rounded-full px-2 py-2 text-sm font-semibold text-[#C65220] transition hover:text-[#1C120C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
            >
              {t("Mit eigenem Wort ausprobieren", "Try it with your own word")}
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>

        <div className="flex min-h-[18.5rem] min-w-0 flex-col justify-center">
          {phase === 1 ? (
            <SituationRoomCard roomId="frieden" spot="vertrag" task={lesson.project.taskShort} taskLang={lang} compact />
          ) : (
            <div className="rounded-[1.75rem] bg-white/75 p-4 ring-1 ring-[#8F3A1F]/10 sm:p-5">
              <ConceptNet
                core={lesson.word}
                summary={[t(`${ids.length} Begriffe`, `${ids.length} concepts`), t(`${links.length} Verbindungen`, `${links.length} links`)]}
                nodes={nodes}
                links={links}
                emphasis={new Set(isAudience(beat) ? DEMO_LINKS[beat].map(([a, b]) => pairKey(word(a), word(b))) : [])}
                heat={heat}
                focus={focus}
                onFocus={setFocus}
                plain
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
