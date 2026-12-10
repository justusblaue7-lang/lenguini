/**
 * Smart Factory – Leitstand und Maschinen: sieben Stationen in Reihe, dazu Takt, Transportfahrzeuge,
 * Prüfmodus, Personal und Energiemodus. Sechs Kennzahlen (Ausbringung, OEE, Ausschuss, Energie,
 * Termintreue, Sicherheit) zeigen, ob die Linie trägt. Lagen: Eilauftrag, Störung der
 * Roboterzelle, Materialengpass. Dazu die Inbetriebnahme der Cobot-Zelle in sechs Schritten.
 * Reine Daten und Rechnung, ohne three.js.
 */
import type { L } from "./rooms";

export type StationId = "lager" | "cnc" | "roboter" | "druck" | "pruefung" | "cobot" | "pack";
export type StationMode = "auto" | "aus" | "wartung";
export type LineEvent = "normal" | "eilauftrag" | "stoerung" | "engpass";
export type LineMetric = "ausbringung" | "oee" | "ausschuss" | "energie" | "termin" | "sicherheit";
export type StationStatus = "laeuft" | "steht" | "wartung" | "stoerung" | "langsam";

export interface LineState {
  modes: Record<StationId, StationMode>;
  /** Takt: 1 langsam, 2 normal, 3 schnell */
  speed: 1 | 2 | 3;
  agv: number;
  inspect: "stichprobe" | "voll";
  staff: number;
  energy: "eco" | "normal" | "boost";
  event: LineEvent;
  /** Störung der Roboterzelle behoben (Instandhaltung war da) */
  fixed: boolean;
  /** Instandhaltung gerufen (kommt, sobald die Zelle in Wartung steht) */
  called: boolean;
  /** Material nachbestellt (Engpass) */
  reordered: boolean;
  /** Schritte der Cobot-Inbetriebnahme, in der Reihenfolge geklickt */
  cobot: string[];
}

export const STATIONS: { id: StationId; name: L; vocab: string }[] = [
  { id: "lager", name: { de: "Hochregallager", en: "High-bay store" }, vocab: "highBayRack" },
  { id: "cnc", name: { de: "CNC-Fräse", en: "CNC mill" }, vocab: "cncMachine" },
  { id: "roboter", name: { de: "Roboterzelle", en: "Robot cell" }, vocab: "industrialRobot" },
  { id: "druck", name: { de: "3D-Druck", en: "3D printing" }, vocab: "printer3d" },
  { id: "pruefung", name: { de: "KI-Prüfung", en: "AI inspection" }, vocab: "inspectionCamera" },
  { id: "cobot", name: { de: "Cobot-Montage", en: "Cobot assembly" }, vocab: "cobot" },
  { id: "pack", name: { de: "Palettierung", en: "Palletising" }, vocab: "palletizer" },
];

export const LINE_EVENTS: { id: LineEvent; name: L; text: L }[] = [
  { id: "normal", name: { de: "Normalbetrieb", en: "Normal operation" }, text: { de: "Ziel: 100 Teile pro Stunde, alle Kennzahlen im grünen Bereich.", en: "Target: 100 parts per hour, every KPI in the green." } },
  { id: "eilauftrag", name: { de: "Eilauftrag", en: "Rush order" }, text: { de: "Ein Kunde braucht 30 % mehr: Ziel 130 Teile pro Stunde – ohne dass Qualität und Sicherheit leiden.", en: "A customer needs 30% more: target 130 parts per hour – without hurting quality or safety." } },
  { id: "stoerung", name: { de: "Störung Roboterzelle", en: "Robot cell fault" }, text: { de: "Fehler E-417: Achse 4 überhitzt. Zelle in Wartung schalten, Instandhaltung rufen, wieder anfahren.", en: "Error E-417: axis 4 overheating. Switch the cell to maintenance, call maintenance, restart." } },
  { id: "engpass", name: { de: "Materialengpass", en: "Material shortage" }, text: { de: "Im Lager gehen die Rohteile aus: Material nachbestellen, sonst halbiert sich die Ausbringung.", en: "The store is running out of raw parts: reorder material, or output halves." } },
];

export const LINE_METRICS: { id: LineMetric; name: L }[] = [
  { id: "ausbringung", name: { de: "Ausbringung", en: "Output" } },
  { id: "oee", name: { de: "OEE", en: "OEE" } },
  { id: "ausschuss", name: { de: "Ausschuss", en: "Scrap" } },
  { id: "energie", name: { de: "Energie je Teil", en: "Energy per part" } },
  { id: "termin", name: { de: "Termintreue", en: "On-time delivery" } },
  { id: "sicherheit", name: { de: "Sicherheit", en: "Safety" } },
];

/** Inbetriebnahme der Cobot-Zelle: richtige Reihenfolge */
export const COBOT_STEPS: { id: string; label: L }[] = [
  { id: "brille", label: { de: "Schutzbrille aufsetzen", en: "Put on safety glasses" } },
  { id: "bereich", label: { de: "Arbeitsbereich prüfen: nichts im Weg", en: "Check the work area is clear" } },
  { id: "programm", label: { de: "Programm „Montage A“ wählen", en: "Select programme “Assembly A”" } },
  { id: "teile", label: { de: "Teile in die Zuführung legen", en: "Load parts into the feeder" } },
  { id: "start", label: { de: "Start drücken", en: "Press start" } },
  { id: "zyklus", label: { de: "Ersten Zyklus beobachten", en: "Watch the first cycle" } },
];
export const cobotReady = (s: LineState) => s.cobot.length === COBOT_STEPS.length;

export const START_LINE: LineState = {
  modes: { lager: "auto", cnc: "auto", roboter: "auto", druck: "auto", pruefung: "auto", cobot: "aus", pack: "auto" },
  speed: 2,
  agv: 2,
  inspect: "stichprobe",
  staff: 3,
  energy: "normal",
  event: "normal",
  fixed: false,
  called: false,
  reordered: false,
  cobot: [],
};

export const faulted = (s: LineState) => s.event === "stoerung" && !s.fixed;

export function stationStatus(s: LineState, id: StationId): StationStatus {
  const m = s.modes[id];
  if (id === "roboter" && faulted(s) && m !== "wartung") return "stoerung";
  if (m === "wartung") return "wartung";
  if (m === "aus") return "steht";
  if (id === "cobot" && !cobotReady(s)) return "steht";
  if (id === "lager" && s.event === "engpass" && !s.reordered) return "langsam";
  return "laeuft";
}

export interface LineEval {
  target: number;
  output: number;
  scrap: number;
  energy: number;
  oee: number;
  safety: number;
  /** Personal, das die Linie braucht */
  need: number;
  /** Transportfahrzeuge, die der Takt braucht */
  agvNeed: number;
  /** Anteil 0…1 je Kennzahl (grün ab 1) – für die Balken */
  scores: Record<LineMetric, number>;
  ok: Record<LineMetric, boolean>;
  works: boolean;
  /** Stationen, die die Linie aufhalten */
  blocking: StationId[];
}

export function evaluateLine(s: LineState): LineEval {
  const target = s.event === "eilauftrag" ? 130 : 100;
  const speedK = s.speed === 1 ? 0.8 : s.speed === 2 ? 1 : 1.3;
  const energyK = s.energy === "eco" ? 0.92 : s.energy === "boost" ? 1.08 : 1;
  const blocking: StationId[] = [];
  let cap = 120 * speedK * energyK;
  for (const st of STATIONS) {
    const status = stationStatus(s, st.id);
    if (status === "laeuft") continue;
    if (status === "langsam") {
      cap *= 0.5;
      blocking.push(st.id);
      continue;
    }
    cap = 0;
    blocking.push(st.id);
  }
  const agvNeed = s.speed + 1;
  if (s.agv < agvNeed) cap *= s.agv / agvNeed;
  const need = 2 + (s.inspect === "stichprobe" ? 1 : 0) + (s.speed === 3 ? 1 : 0);
  if (s.staff < need) cap *= Math.max(0.4, s.staff / need);
  const scrap = (s.speed === 1 ? 1.4 : s.speed === 2 ? 2.2 : 4.6) * (s.inspect === "voll" ? 0.5 : 1) * (s.energy === "boost" ? 1.2 : 1);
  const output = Math.round(cap * (1 - scrap / 100));
  const running = STATIONS.filter((st) => stationStatus(s, st.id) === "laeuft").length;
  const availability = running / STATIONS.length;
  const performance = Math.min(1, cap / (120 * 1.3));
  const oee = cap > 0 ? availability * Math.min(1, 0.55 + performance * 0.45) * (1 - scrap / 100) : 0;
  const energy = cap > 0 ? (s.energy === "eco" ? 0.82 : s.energy === "boost" ? 1.25 : 1) * (s.speed === 3 ? 1.12 : s.speed === 1 ? 0.96 : 1) * (s.inspect === "voll" ? 1.04 : 1) + Math.max(0, s.agv - agvNeed) * 0.04 + Math.max(0, s.staff - need - 1) * 0.02 : 0;
  let safety = 1;
  if (faulted(s) && s.modes.roboter !== "wartung") safety -= 0.45;
  if (s.staff < need) safety -= 0.3;
  if (s.speed === 3 && s.energy === "boost") safety -= 0.25;
  if (s.speed === 3 && s.staff < need + 1) safety -= 0.1;
  safety = Math.max(0, safety);
  const scores: Record<LineMetric, number> = {
    ausbringung: Math.min(1.2, output / target),
    oee: Math.min(1.2, oee / 0.75),
    ausschuss: scrap <= 0 ? 1.2 : Math.min(1.2, 3 / scrap),
    energie: energy <= 0 ? 0 : Math.min(1.2, 1.1 / energy),
    termin: Math.min(1.2, output / target),
    sicherheit: Math.min(1.2, safety / 0.8),
  };
  const ok = Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, v >= 1 - 1e-9])) as Record<LineMetric, boolean>;
  if (cap <= 0) {
    ok.energie = false;
    ok.ausschuss = false;
  }
  return { target, output, scrap, energy, oee, safety, need, agvNeed, scores, ok, works: Object.values(ok).every(Boolean), blocking };
}

/** Anzeige einer Kennzahl als Text */
export function metricText(m: LineMetric, e: LineEval, t: (de: string, en: string) => string) {
  switch (m) {
    case "ausbringung":
      return `${e.output} / ${e.target} ${t("Teile/h", "parts/h")}`;
    case "oee":
      return `${Math.round(e.oee * 100)} %`;
    case "ausschuss":
      return `${e.scrap.toFixed(1).replace(".", t(",", "."))} %`;
    case "energie":
      return e.energy > 0 ? `${e.energy.toFixed(2).replace(".", t(",", "."))} kWh` : "–";
    case "termin":
      return `${Math.min(999, Math.round((e.output / e.target) * 100))} %`;
    case "sicherheit":
      return `${Math.round(e.safety * 100)} %`;
  }
}
