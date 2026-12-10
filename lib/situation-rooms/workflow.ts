/**
 * Büro 2035 – die Workflow-Wand: Ein Ablauf besteht aus Schritten; jeden Schritt übernimmt ein
 * Mensch, ein KI-Agent, ein Roboter oder das Remote-Team, wahlweise mit menschlichem Kontrollpunkt.
 * Fünf Anzeigen bewerten den Ablauf (Tempo, Kosten, Qualität, Team, Vertrauen). Lagen wie ein
 * Datenschutz-Audit verschieben die Maßstäbe. Reine Daten und Rechnung, ohne three.js.
 */
import type { L } from "./rooms";

export type Actor = "mensch" | "agent" | "roboter" | "remote";
export type StepKind = "routine" | "analyse" | "kreativ" | "kontakt" | "physisch" | "entscheidung";
export type FlowMetric = "tempo" | "kosten" | "qualitaet" | "team" | "vertrauen";
export type FlowEvent = "normal" | "audit" | "kunde" | "ausfall";
export type ProcessId = "anfrage" | "onboarding" | "launch";

export interface FlowStep {
  id: string;
  kind: StepKind;
  /** eigener Text (leer = Vorlage) */
  label: string;
  /** Vorlage (Index in PROCESSES[…].steps) oder -1 für eigene Schritte */
  tpl: number;
  actor: Actor;
  check: boolean;
}

export interface FlowState {
  process: ProcessId;
  steps: FlowStep[];
  event: FlowEvent;
}

export const ACTORS: { id: Actor; name: L; short: L; color: string }[] = [
  { id: "mensch", name: { de: "Mensch", en: "Person" }, short: { de: "Mensch", en: "Person" }, color: "#C65220" },
  { id: "agent", name: { de: "KI-Agent", en: "AI agent" }, short: { de: "KI", en: "AI" }, color: "#2F6F73" },
  { id: "roboter", name: { de: "Roboter", en: "Robot" }, short: { de: "Robo", en: "Robot" }, color: "#5B5F97" },
  { id: "remote", name: { de: "Remote-Team", en: "Remote team" }, short: { de: "Remote", en: "Remote" }, color: "#8A6B2E" },
];

export const KINDS: Record<StepKind, L> = {
  routine: { de: "Routine", en: "Routine" },
  analyse: { de: "Analyse", en: "Analysis" },
  kreativ: { de: "Kreativ", en: "Creative" },
  kontakt: { de: "Kontakt", en: "Contact" },
  physisch: { de: "Physisch", en: "Physical" },
  entscheidung: { de: "Entscheidung", en: "Decision" },
};

export const FLOW_METRICS: { id: FlowMetric; name: L }[] = [
  { id: "tempo", name: { de: "Tempo", en: "Speed" } },
  { id: "kosten", name: { de: "Kosten", en: "Cost" } },
  { id: "qualitaet", name: { de: "Qualität", en: "Quality" } },
  { id: "team", name: { de: "Team", en: "Team" } },
  { id: "vertrauen", name: { de: "Vertrauen", en: "Trust" } },
];

export const FLOW_EVENTS: { id: FlowEvent; name: L; text: L }[] = [
  { id: "normal", name: { de: "Normalbetrieb", en: "Business as usual" }, text: { de: "Alle Anzeigen sollen mindestens 60 % erreichen.", en: "Every gauge should reach at least 60%." } },
  { id: "audit", name: { de: "Datenschutz-Audit", en: "Data protection audit" }, text: { de: "Vertrauen braucht jetzt 80 %. Entscheidungen und Kundenkontakt eines KI-Agenten ohne Kontrolle fallen durch.", en: "Trust now needs 80%. Decisions and customer contact by an AI agent without a check fail." } },
  { id: "kunde", name: { de: "Großkunde", en: "Key account" }, text: { de: "Der wichtigste Kunde will persönlichen Kontakt: Kontakt-Schritte gehören zu einem Menschen.", en: "Your biggest client wants personal contact: contact steps belong to a person." } },
  { id: "ausfall", name: { de: "Krankheitswelle", en: "Flu wave" }, text: { de: "Zwei Leute fallen aus: Mehr als zwei Schritte bei Menschen überlasten das Team.", en: "Two people are off sick: more than two steps with people overload the team." } },
];

export const PROCESSES: { id: ProcessId; name: L; steps: { kind: StepKind; label: L }[] }[] = [
  {
    id: "anfrage",
    name: { de: "Von der Anfrage zum Angebot", en: "From enquiry to quote" },
    steps: [
      { kind: "routine", label: { de: "Anfragen sortieren", en: "Sort enquiries" } },
      { kind: "kontakt", label: { de: "Bedarf im Gespräch klären", en: "Clarify needs in a call" } },
      { kind: "analyse", label: { de: "Preise und Daten recherchieren", en: "Research prices and data" } },
      { kind: "kreativ", label: { de: "Angebot entwerfen", en: "Draft the quote" } },
      { kind: "entscheidung", label: { de: "Angebot freigeben", en: "Approve the quote" } },
      { kind: "physisch", label: { de: "Muster verschicken", en: "Send samples" } },
    ],
  },
  {
    id: "onboarding",
    name: { de: "Eine neue Kollegin einarbeiten", en: "Onboarding a new colleague" },
    steps: [
      { kind: "routine", label: { de: "Zugänge und Geräte einrichten", en: "Set up accounts and devices" } },
      { kind: "kontakt", label: { de: "Willkommensgespräch führen", en: "Hold the welcome talk" } },
      { kind: "analyse", label: { de: "Lernplan erstellen", en: "Create a learning plan" } },
      { kind: "physisch", label: { de: "Arbeitsplatz vorbereiten", en: "Prepare the workstation" } },
      { kind: "kontakt", label: { de: "Mentoring in den ersten Wochen", en: "Mentoring in the first weeks" } },
      { kind: "entscheidung", label: { de: "Feedback zur Probezeit", en: "Probation feedback" } },
    ],
  },
  {
    id: "launch",
    name: { de: "Einen Produktlaunch planen", en: "Planning a product launch" },
    steps: [
      { kind: "analyse", label: { de: "Markt analysieren", en: "Analyse the market" } },
      { kind: "kreativ", label: { de: "Ideen entwickeln", en: "Develop ideas" } },
      { kind: "kreativ", label: { de: "Kampagne texten", en: "Write the campaign" } },
      { kind: "kontakt", label: { de: "Testkunden befragen", en: "Interview test customers" } },
      { kind: "entscheidung", label: { de: "Budget freigeben", en: "Approve the budget" } },
      { kind: "physisch", label: { de: "Ware ausliefern", en: "Ship the goods" } },
    ],
  },
];

/** Wer kann was – und wie gut? [Tempo, Kosten, Qualität, Team, Vertrauen]; null = geht nicht */
const FIT: Record<Actor, Record<StepKind, number[] | null>> = {
  mensch: {
    routine: [0.3, 0.3, 0.75, 0.3, 0.95],
    analyse: [0.45, 0.4, 0.8, 0.65, 0.95],
    kreativ: [0.5, 0.45, 0.9, 0.95, 0.9],
    kontakt: [0.6, 0.55, 1, 0.9, 1],
    physisch: [0.4, 0.35, 0.8, 0.45, 0.9],
    entscheidung: [0.6, 0.55, 1, 0.85, 1],
  },
  agent: {
    routine: [1, 1, 0.9, 0.95, 0.75],
    analyse: [1, 0.95, 0.7, 0.8, 0.6],
    kreativ: [0.95, 0.9, 0.5, 0.55, 0.6],
    kontakt: [0.9, 0.9, 0.4, 0.5, 0.35],
    physisch: null,
    entscheidung: [1, 1, 0.45, 0.55, 0.15],
  },
  roboter: {
    routine: [0.7, 0.7, 0.75, 0.85, 0.8],
    analyse: null,
    kreativ: null,
    kontakt: null,
    physisch: [1, 0.9, 0.9, 0.95, 0.85],
    entscheidung: null,
  },
  remote: {
    routine: [0.55, 0.8, 0.75, 0.55, 0.85],
    analyse: [0.7, 0.8, 0.85, 0.85, 0.85],
    kreativ: [0.7, 0.8, 0.9, 0.9, 0.85],
    kontakt: [0.6, 0.8, 0.7, 0.75, 0.85],
    physisch: null,
    entscheidung: [0.6, 0.8, 0.9, 0.8, 0.9],
  },
};

export const canDo = (a: Actor, k: StepKind) => FIT[a][k] !== null;

/** Kontrollpunkt: ein Mensch prüft, bevor es weitergeht */
const CHECK = [-0.15, -0.1, 0.3, -0.05, 0.4];

const ORDER: FlowMetric[] = ["tempo", "kosten", "qualitaet", "team", "vertrauen"];

export function needOf(m: FlowMetric, ev: FlowEvent) {
  return ev === "audit" && m === "vertrauen" ? 0.8 : 0.6;
}

export interface FlowEval {
  scores: Record<FlowMetric, number>;
  /** Schritte, die so nicht gehen (Index) */
  invalid: number[];
  /** Schritte, die in der aktuellen Lage scheitern (Index) */
  flagged: number[];
  people: number;
  works: boolean;
}

export function evaluateFlow(f: FlowState): FlowEval {
  const sum = [0, 0, 0, 0, 0];
  const invalid: number[] = [];
  const flagged: number[] = [];
  let people = 0;
  f.steps.forEach((s, i) => {
    const fit = FIT[s.actor][s.kind];
    if (!fit) {
      invalid.push(i);
      return;
    }
    const v = fit.slice();
    if (s.check && s.actor !== "mensch") CHECK.forEach((d, k) => (v[k] = Math.min(1, Math.max(0, v[k] + d))));
    if (s.check && s.actor === "mensch") v[2] = Math.min(1, v[2] + 0.05);
    if (s.actor === "mensch") people++;
    if (f.event === "audit" && s.actor === "agent" && !s.check && (s.kind === "entscheidung" || s.kind === "kontakt")) {
      v[4] = 0;
      flagged.push(i);
    }
    if (f.event === "kunde" && s.kind === "kontakt" && s.actor !== "mensch") {
      v[2] = Math.min(v[2], 0.2);
      flagged.push(i);
    }
    v.forEach((x, k) => (sum[k] += x));
  });
  const n = Math.max(1, f.steps.length);
  const scores = Object.fromEntries(ORDER.map((m, k) => [m, sum[k] / n])) as Record<FlowMetric, number>;
  if (f.event === "ausfall" && people > 2) scores.team = Math.max(0, scores.team - 0.18 * (people - 2));
  // Ungültige Schritte bleiben liegen: alles leidet
  if (invalid.length) for (const m of ORDER) scores[m] = Math.max(0, scores[m] - 0.15 * invalid.length);
  const works = f.steps.length >= 3 && !invalid.length && ORDER.every((m) => scores[m] >= needOf(m, f.event) - 1e-9);
  return { scores, invalid, flagged, people, works };
}

/** Ablauf von heute: alles bei Menschen, ohne Kontrollpunkte */
export function startFlow(process: ProcessId = "anfrage", event: FlowEvent = "normal"): FlowState {
  const p = PROCESSES.find((x) => x.id === process) ?? PROCESSES[0];
  return {
    process: p.id,
    event,
    steps: p.steps.map((s, i) => ({ id: `s${i}`, kind: s.kind, label: "", tpl: i, actor: "mensch", check: false })),
  };
}

export function stepLabel(f: FlowState, s: FlowStep, t: (de: string, en: string) => string) {
  if (s.label.trim()) return s.label.trim();
  const p = PROCESSES.find((x) => x.id === f.process);
  const tpl = p?.steps[s.tpl];
  return tpl ? t(tpl.label.de, tpl.label.en) : t(KINDS[s.kind].de, KINDS[s.kind].en);
}
