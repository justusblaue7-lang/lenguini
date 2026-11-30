"use client";

import { useEffect, useRef, useState } from "react";
import { AUDIENCES, DEMOCRACY, type Audience, type FragmentId } from "@/lib/neurolini/democracy";
import { pairKey } from "@/lib/neurolini/kitchen";
import { VOICE, type Lang, type Text } from "@/lib/neurolini/lang";
import { usePrefersReducedMotion } from "@/lib/motion";
import { useT } from "@/lib/i18n";
import { ConceptNet, type NetLink, type NetNode } from "./ConceptNet";
import { KitchenScene, type SceneJar } from "./KitchenScene";
import { TechniquePath } from "@/components/TechniqueTrio";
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
// zügig, aber lesbar: ein Durchlauf dauert gut eine halbe Minute
const IDEA_MS = 600;
const ROUND_MS = 5600;
const BEATS: { id: BeatId; ms: number }[] = [
  { id: "collect", ms: IDEA_MS * 5 + 900 },
  { id: "toddler", ms: 3600 },
  { id: "teen", ms: 4000 },
  { id: "professor", ms: 4400 },
  { id: "project", ms: 5000 },
  { id: "recall", ms: ROUND_MS * 2 },
  { id: "end", ms: 3600 },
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
const RECALL_IDS: FragmentId[] = ["speech", "courts"];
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
  const explained = AUDIENCES.filter((id) => past(id) || (beat === id && time > 500));
  const weights = new Map<string, number>();
  for (const aud of explained) for (const [a, b] of DEMO_LINKS[aud]) weights.set(pairKey(word(a), word(b)), (weights.get(pairKey(word(a), word(b))) ?? 0) + 1);
  // Angehalten: die Frage, bei der man steht (nach einem Klick auf den Schritt die erste), mit Antwort
  const round = beat === "recall" ? Math.min(lesson.recall.length - 1, Math.floor((playing ? time : pos.t) / ROUND_MS)) : -1;
  // die Frage kurz stehen lassen, dann die Antwort (sie ist länger und braucht die Zeit)
  const answerShown = beat === "recall" && (time % ROUND_MS >= ROUND_MS * 0.34 || !playing);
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

  /** Wohin ein Klick auf A, B oder C springt */
  const STEP_BEAT: BeatId[] = ["collect", "project", "recall"];

  return (
    <div ref={ref}>
      {/* Die drei Techniken als Ablauf (B groß in der Mitte); ein Klick springt zum Schritt */}
      <TechniquePath
        phase={phase}
        onSelect={(i) => {
          setPos({ beat: at(STEP_BEAT[i]), t: 0 });
          setPaused(true);
        }}
      />

      {/* Die Küche im Kinoformat über die ganze Breite */}
      <div className="-mx-2 mt-6 sm:mx-0">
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
