/**
 * Gesundheitsstation der Zukunft – Patientensimulation wie in einem Simulationszentrum: vier
 * Szenarien, deren Verlauf von den Maßnahmen abhängt. Jede Maßnahme kostet Simulationszeit; wer
 * nichts tut, sieht den Zustand kippen. Arzneimittel und Infusionen brauchen eine ärztliche
 * Anordnung (SBAR-Übergabe am Telemedizin-Bildschirm). Vitalzeichen → NEWS2 (Royal College of
 * Physicians, 2017; Skala 2 für Sauerstoffziel 88–92 % bei COPD). Rundenbasiert, ohne Echtzeit.
 * Reine Daten und Rechnung, ohne three.js.
 */
import type { L } from "./rooms";

export type SimId = "sepsis" | "copd" | "hypo" | "anaphylaxie";
export type Avpu = "A" | "C" | "V" | "P" | "U";
export type SimStatus = "bereit" | "laeuft" | "stabil" | "kritisch";
export type ActionId =
  | "vorstellen"
  | "monitor"
  | "atemweg"
  | "lagerung"
  | "o2"
  | "o2hoch"
  | "o2aus"
  | "zugang"
  | "bz"
  | "temp"
  | "untersuchen"
  | "glukoseOral"
  | "ausloeser"
  | "blutkultur"
  | "infusion"
  | "antibiose"
  | "glukoseIv"
  | "adrenalin"
  | "vernebler"
  | "warten"
  | "doku";

export interface Vitals {
  hr: number;
  sys: number;
  dia: number;
  spo2: number;
  rr: number;
  temp: number;
  avpu: Avpu;
  bz: number;
}

export interface SimLog {
  min: number;
  action: ActionId | "start" | "sbar" | "ende";
  note: string;
  news: number;
}

export interface SimState {
  scenario: SimId;
  status: SimStatus;
  /** Schweregrad 0 (gesund) … 1 (kritisch) */
  s: number;
  min: number;
  /** erledigte Maßnahmen und Merker */
  done: string[];
  /** Sauerstoff in l/min */
  o2: number;
  /** ärztliche Anordnung liegt vor (nach SBAR) */
  order: boolean;
  /** Minuten mit 10 l/min Sauerstoff (COPD: macht schläfrig) */
  hiO2: number;
  log: SimLog[];
  sbar: { s: string; b: string; a: string; r: string };
}

export const SCENARIOS: {
  id: SimId;
  name: L;
  patient: string;
  age: number;
  story: L;
  /** Vitalzeichen gesund (s = 0) und kritisch (s = 1) */
  base: Vitals;
  worst: Vitals;
  s0: number;
  /** Verschlechterung je Minute ohne Behandlung */
  drift: number;
  /** Skala 2 (COPD: Ziel 88–92 %) */
  scale2?: boolean;
  /** was erfahrene Teams in diesem Fall tun (Debriefing) */
  key: ActionId[];
  findings: Partial<Record<ActionId, L>>;
}[] = [
  {
    id: "sepsis",
    name: { de: "Sepsis nach Operation", en: "Sepsis after surgery" },
    patient: "Frau Weber",
    age: 67,
    story: {
      de: "Zweiter Tag nach einer Darmoperation. Sie fühlt sich „ganz schlapp“, ist warm und etwas verwirrt.",
      en: "Second day after bowel surgery. She feels “completely drained”, is warm and slightly confused.",
    },
    base: { hr: 82, sys: 128, dia: 78, spo2: 97, rr: 16, temp: 37.2, avpu: "A", bz: 118 },
    worst: { hr: 138, sys: 76, dia: 44, spo2: 88, rr: 31, temp: 39.7, avpu: "C", bz: 160 },
    s0: 0.4,
    drift: 0.028,
    key: ["vorstellen", "monitor", "o2", "zugang", "blutkultur", "infusion", "antibiose", "doku"],
    findings: {
      atemweg: { de: "Atemwege frei, spricht in kurzen Sätzen.", en: "Airway clear, speaks in short sentences." },
      untersuchen: { de: "Haut warm und marmoriert, Wunde gerötet, Bauch druckschmerzhaft.", en: "Skin warm and mottled, wound red, abdomen tender." },
    },
  },
  {
    id: "copd",
    name: { de: "Atemnot bei COPD", en: "Breathlessness in COPD" },
    patient: "Herr Yilmaz",
    age: 72,
    story: {
      de: "Bekannte COPD, seit dem Morgen zunehmend Luftnot. Er sitzt vornübergebeugt und atmet mit gespitzten Lippen.",
      en: "Known COPD, increasingly short of breath since the morning. He sits leaning forward and breathes through pursed lips.",
    },
    base: { hr: 86, sys: 136, dia: 84, spo2: 93, rr: 18, temp: 37.3, avpu: "A", bz: 124 },
    worst: { hr: 126, sys: 152, dia: 92, spo2: 79, rr: 33, temp: 37.9, avpu: "V", bz: 130 },
    s0: 0.48,
    drift: 0.028,
    scale2: true,
    key: ["vorstellen", "monitor", "lagerung", "o2", "vernebler", "doku"],
    findings: {
      atemweg: { de: "Atemwege frei, Giemen beidseits, Lippenbremse.", en: "Airway clear, wheezing on both sides, pursed-lip breathing." },
      untersuchen: { de: "Lippen leicht bläulich, Atemhilfsmuskulatur arbeitet sichtbar.", en: "Lips slightly blue, accessory breathing muscles visibly working." },
    },
  },
  {
    id: "hypo",
    name: { de: "Unterzucker", en: "Hypoglycaemia" },
    patient: "Herr Novak",
    age: 58,
    story: {
      de: "Typ-1-Diabetes, hat das Frühstück ausgelassen. Er ist schweißnass, zittrig und antwortet langsam.",
      en: "Type 1 diabetes, skipped breakfast. He is drenched in sweat, shaky and answers slowly.",
    },
    base: { hr: 76, sys: 130, dia: 80, spo2: 98, rr: 15, temp: 36.7, avpu: "A", bz: 112 },
    worst: { hr: 118, sys: 142, dia: 88, spo2: 96, rr: 21, temp: 36.0, avpu: "P", bz: 26 },
    s0: 0.48,
    drift: 0.04,
    key: ["vorstellen", "monitor", "bz", "glukoseOral", "doku"],
    findings: {
      atemweg: { de: "Atemwege frei, Sprache verwaschen.", en: "Airway clear, slurred speech." },
      untersuchen: { de: "Haut kalt und schweißnass, Hände zittern.", en: "Skin cold and clammy, hands trembling." },
    },
  },
  {
    id: "anaphylaxie",
    name: { de: "Allergische Reaktion", en: "Allergic reaction" },
    patient: "Frau Ruiz",
    age: 34,
    story: {
      de: "Vor zehn Minuten lief ein Antibiotikum an. Jetzt juckt die Haut, die Stimme wird heiser, das Atmen fällt schwer.",
      en: "An antibiotic was started ten minutes ago. Now her skin itches, her voice is getting hoarse and breathing is hard.",
    },
    base: { hr: 80, sys: 122, dia: 76, spo2: 98, rr: 16, temp: 36.9, avpu: "A", bz: 104 },
    worst: { hr: 142, sys: 68, dia: 38, spo2: 84, rr: 32, temp: 37.0, avpu: "C", bz: 110 },
    s0: 0.42,
    drift: 0.05,
    key: ["ausloeser", "monitor", "adrenalin", "o2", "lagerung", "infusion", "doku"],
    findings: {
      atemweg: { de: "Heisere Stimme, leises Pfeifen beim Einatmen (Stridor), Lippen geschwollen.", en: "Hoarse voice, faint whistling on breathing in (stridor), swollen lips." },
      untersuchen: { de: "Quaddeln an Armen und Brust, Haut gerötet.", en: "Hives on arms and chest, skin flushed." },
    },
  },
];

export const scenarioOf = (id: SimId) => SCENARIOS.find((x) => x.id === id) ?? SCENARIOS[0];

/** Maßnahmen, geordnet nach ABCDE */
export const ACTIONS: { id: ActionId; group: "K" | "A" | "B" | "C" | "D" | "E" | "Ä"; label: L; min: number; order?: boolean; needs?: ActionId }[] = [
  { id: "vorstellen", group: "K", label: { de: "Vorstellen und erklären", en: "Introduce yourself and explain" }, min: 1 },
  { id: "monitor", group: "K", label: { de: "Monitoring anschließen", en: "Attach monitoring" }, min: 1 },
  { id: "atemweg", group: "A", label: { de: "Atemwege prüfen", en: "Check the airway" }, min: 1 },
  { id: "lagerung", group: "B", label: { de: "Oberkörper hochlagern", en: "Sit the patient up" }, min: 1 },
  { id: "o2", group: "B", label: { de: "Sauerstoff 2 l/min", en: "Oxygen 2 l/min" }, min: 1 },
  { id: "o2hoch", group: "B", label: { de: "Sauerstoff 10 l/min (Maske)", en: "Oxygen 10 l/min (mask)" }, min: 1 },
  { id: "o2aus", group: "B", label: { de: "Sauerstoff abstellen", en: "Stop oxygen" }, min: 1 },
  { id: "zugang", group: "C", label: { de: "Venösen Zugang legen", en: "Insert an IV line" }, min: 2 },
  { id: "blutkultur", group: "C", label: { de: "Blutkulturen abnehmen", en: "Take blood cultures" }, min: 1, needs: "zugang" },
  { id: "infusion", group: "C", label: { de: "Infusion 500 ml", en: "IV fluids 500 ml" }, min: 2, order: true, needs: "zugang" },
  { id: "bz", group: "D", label: { de: "Blutzucker messen", en: "Check blood glucose" }, min: 1 },
  { id: "glukoseOral", group: "D", label: { de: "Traubenzucker zu trinken geben", en: "Give glucose to drink" }, min: 1 },
  { id: "glukoseIv", group: "D", label: { de: "Glukose 40 % i. v.", en: "Glucose 40% IV" }, min: 1, order: true, needs: "zugang" },
  { id: "temp", group: "E", label: { de: "Temperatur messen", en: "Take the temperature" }, min: 1 },
  { id: "untersuchen", group: "E", label: { de: "Haut und Körper ansehen", en: "Examine skin and body" }, min: 1 },
  { id: "ausloeser", group: "E", label: { de: "Antibiotika-Infusion stoppen", en: "Stop the antibiotic infusion" }, min: 1 },
  { id: "antibiose", group: "Ä", label: { de: "Antibiotikum geben", en: "Give antibiotics" }, min: 1, order: true, needs: "zugang" },
  { id: "adrenalin", group: "Ä", label: { de: "Adrenalin i. m.", en: "Adrenaline IM" }, min: 1, order: true },
  { id: "vernebler", group: "Ä", label: { de: "Inhalation mit Salbutamol", en: "Salbutamol nebuliser" }, min: 2, order: true },
  { id: "warten", group: "K", label: { de: "1 Minute beobachten", en: "Observe for 1 minute" }, min: 1 },
  { id: "doku", group: "K", label: { de: "Dokumentieren", en: "Document" }, min: 1 },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function vitalsOf(st: SimState): Vitals {
  const sc = scenarioOf(st.scenario);
  const s = clamp(st.s);
  const v: Vitals = {
    hr: Math.round(lerp(sc.base.hr, sc.worst.hr, s)),
    sys: Math.round(lerp(sc.base.sys, sc.worst.sys, s)),
    dia: Math.round(lerp(sc.base.dia, sc.worst.dia, s)),
    spo2: Math.round(lerp(sc.base.spo2, sc.worst.spo2, s)),
    rr: Math.round(lerp(sc.base.rr, sc.worst.rr, s)),
    temp: Math.round(lerp(sc.base.temp, sc.worst.temp, s) * 10) / 10,
    avpu: s > 0.82 ? sc.worst.avpu : s > 0.55 && sc.worst.avpu !== "A" ? "C" : "A",
    bz: Math.round(lerp(sc.base.bz, sc.worst.bz, s)),
  };
  // Sauerstoff hebt die Sättigung; bei COPD macht zu viel davon schläfrig (CO₂)
  if (st.o2 >= 2) v.spo2 = Math.min(100, v.spo2 + (st.o2 >= 10 ? 6 : 3));
  if (sc.scale2 && st.hiO2 >= 3) v.avpu = "V";
  if (st.done.includes("lagerung") && (sc.id === "copd" || sc.id === "anaphylaxie")) v.rr = Math.max(12, v.rr - 2);
  return v;
}

/** NEWS2 aus den Vitalzeichen */
export function news2(v: Vitals, o2: number, scale2 = false): { score: number; red: boolean } {
  const parts: number[] = [];
  parts.push(v.rr <= 8 ? 3 : v.rr <= 11 ? 1 : v.rr <= 20 ? 0 : v.rr <= 24 ? 2 : 3);
  if (!scale2) parts.push(v.spo2 <= 91 ? 3 : v.spo2 <= 93 ? 2 : v.spo2 <= 95 ? 1 : 0);
  else if (v.spo2 <= 87 || o2 === 0) parts.push(v.spo2 <= 83 ? 3 : v.spo2 <= 85 ? 2 : v.spo2 <= 87 ? 1 : 0);
  else parts.push(v.spo2 <= 92 ? 0 : v.spo2 <= 94 ? 1 : v.spo2 <= 96 ? 2 : 3);
  parts.push(o2 > 0 ? 2 : 0);
  parts.push(v.sys <= 90 ? 3 : v.sys <= 100 ? 2 : v.sys <= 110 ? 1 : v.sys <= 219 ? 0 : 3);
  parts.push(v.hr <= 40 ? 3 : v.hr <= 50 ? 1 : v.hr <= 90 ? 0 : v.hr <= 110 ? 1 : v.hr <= 130 ? 2 : 3);
  parts.push(v.avpu === "A" ? 0 : 3);
  parts.push(v.temp <= 35 ? 3 : v.temp <= 36 ? 1 : v.temp <= 38 ? 0 : v.temp <= 39 ? 1 : 2);
  return { score: parts.reduce((a, b) => a + b, 0), red: parts.some((p) => p === 3) };
}

export function newsOf(st: SimState) {
  return news2(vitalsOf(st), st.o2, scenarioOf(st.scenario).scale2);
}

export function riskOf(score: number, red: boolean): { level: 0 | 1 | 2 | 3; label: L } {
  if (score >= 7) return { level: 3, label: { de: "hohes Risiko – Notfallteam", en: "high risk – emergency team" } };
  if (score >= 5) return { level: 2, label: { de: "mittleres Risiko – Ärztin sofort", en: "medium risk – doctor now" } };
  if (red) return { level: 1, label: { de: "Einzelwert 3 – Ärztin informieren", en: "single score of 3 – inform the doctor" } };
  return { level: 0, label: { de: "niedriges Risiko", en: "low risk" } };
}

export function startSim(id: SimId): SimState {
  const sc = scenarioOf(id);
  const st: SimState = { scenario: id, status: "laeuft", s: sc.s0, min: 0, done: [], o2: 0, order: false, hiO2: 0, log: [], sbar: { s: "", b: "", a: "", r: "" } };
  st.log.push({ min: 0, action: "start", note: `${sc.patient}, ${sc.age}`, news: newsOf(st).score });
  return st;
}

export interface ActResult {
  state: SimState;
  /** Rückmeldung für den Text im Panel (deutsch/englisch) */
  say: L | null;
  /** Befund als Text (wird geloggt) */
  finding: string | null;
  blocked?: boolean;
}

/** Eine Maßnahme ausführen: Wirkung, Zeit, Verlauf */
export function act(prev: SimState, id: ActionId, t: (de: string, en: string) => string): ActResult {
  // nach der Stabilisierung geht es weiter (Dokumentation, Übergabe); nur „kritisch“ beendet die Simulation
  if (prev.status !== "laeuft" && prev.status !== "stabil") return { state: prev, say: null, finding: null, blocked: true };
  const a = ACTIONS.find((x) => x.id === id)!;
  const sc = scenarioOf(prev.scenario);
  if (a.needs && !prev.done.includes(a.needs)) return { state: prev, say: { de: "Dafür brauchst du zuerst einen venösen Zugang.", en: "You need an IV line for that first." }, finding: null, blocked: true };
  if (a.order && !prev.order) return { state: prev, say: { de: "Das braucht eine ärztliche Anordnung: erst die Ärztin anrufen (SBAR am Telemedizin-Bildschirm).", en: "That needs a doctor’s order: call the doctor first (SBAR at the telemedicine screen)." }, finding: null, blocked: true };
  const st: SimState = { ...prev, done: [...prev.done], log: [...prev.log] };
  let ds = 0;
  let say: L | null = null;
  let finding: string | null = null;
  const v0 = vitalsOf(st);
  const once = (k: string) => {
    if (st.done.includes(k)) return false;
    st.done.push(k);
    return true;
  };
  switch (id) {
    case "vorstellen":
      if (once("vorstellen")) ds -= 0.02;
      finding = t("Patient ist informiert und einverstanden.", "Patient is informed and consents.");
      break;
    case "monitor":
      once("monitor");
      finding = fill(t("Monitoring läuft: HF {hr}, RR {sys}/{dia}, SpO₂ {spo2} %, AF {rr}.", "Monitoring on: HR {hr}, BP {sys}/{dia}, SpO₂ {spo2}%, RR {rr}."), { hr: v0.hr, sys: v0.sys, dia: v0.dia, spo2: v0.spo2, rr: v0.rr });
      break;
    case "atemweg":
      once("atemweg");
      finding = sc.findings.atemweg ? t(sc.findings.atemweg.de, sc.findings.atemweg.en) : t("Atemwege frei.", "Airway clear.");
      break;
    case "untersuchen":
      once("untersuchen");
      finding = sc.findings.untersuchen ? t(sc.findings.untersuchen.de, sc.findings.untersuchen.en) : t("Keine Auffälligkeiten.", "Nothing unusual.");
      break;
    case "temp":
      once("temp");
      finding = fill(t("Temperatur {temp} °C.", "Temperature {temp} °C."), { temp: v0.temp.toFixed(1).replace(".", t(",", ".")) });
      break;
    case "bz":
      once("bz");
      finding = fill(t("Blutzucker {mg} mg/dl ({mmol} mmol/l).", "Blood glucose {mg} mg/dl ({mmol} mmol/l)."), { mg: v0.bz, mmol: (v0.bz / 18).toFixed(1).replace(".", t(",", ".")) });
      if (sc.id === "hypo") say = { de: "Unterzucker bestätigt. Was jetzt – und wie, bei diesem Bewusstsein?", en: "Hypoglycaemia confirmed. What now – and how, at this level of consciousness?" };
      break;
    case "lagerung":
      if (once("lagerung")) ds -= sc.id === "copd" ? 0.06 : sc.id === "anaphylaxie" ? 0.03 : 0.01;
      finding = t("Oberkörper hochgelagert.", "Patient sat upright.");
      break;
    case "o2":
      st.o2 = 2;
      once("o2");
      if (sc.id === "copd") ds -= 0.08;
      else if (v0.spo2 < 94) ds -= 0.04;
      finding = t("Sauerstoff 2 l/min über Nasenbrille.", "Oxygen 2 l/min via nasal cannula.");
      break;
    case "o2hoch":
      st.o2 = 10;
      once("o2hoch");
      if (sc.id === "copd") {
        say = { de: "Vorsicht: Bei COPD ist das Ziel 88–92 %. Zu viel Sauerstoff kann schläfrig machen.", en: "Careful: in COPD the target is 88–92%. Too much oxygen can make him drowsy." };
      } else ds -= v0.spo2 < 94 ? 0.07 : 0.01;
      finding = t("Sauerstoff 10 l/min über Maske.", "Oxygen 10 l/min via mask.");
      break;
    case "o2aus":
      st.o2 = 0;
      finding = t("Sauerstoff abgestellt.", "Oxygen stopped.");
      break;
    case "zugang":
      once("zugang");
      finding = t("Venöser Zugang am linken Unterarm.", "IV line in the left forearm.");
      break;
    case "blutkultur":
      once("blutkultur");
      finding = t("Zwei Paar Blutkulturen abgenommen.", "Two sets of blood cultures taken.");
      break;
    case "infusion":
      once("infusion");
      ds -= sc.id === "sepsis" ? 0.14 : sc.id === "anaphylaxie" ? 0.08 : 0.02;
      finding = t("500 ml Vollelektrolytlösung laufen.", "500 ml balanced crystalloid running.");
      break;
    case "antibiose":
      if (sc.id === "anaphylaxie") {
        say = { de: "Stopp! Das Antibiotikum ist hier vermutlich der Auslöser.", en: "Stop! The antibiotic is probably the trigger here." };
        ds += 0.15;
        finding = t("Antibiotikum erneut gegeben – Zustand verschlechtert sich.", "Antibiotic given again – condition worsens.");
        break;
      }
      once("antibiose");
      if (sc.id === "sepsis") {
        ds -= 0.12;
      }
      finding = t("Antibiotikum nach Anordnung gegeben.", "Antibiotics given as ordered.");
      break;
    case "glukoseOral":
      if (v0.avpu !== "A" && v0.avpu !== "C") {
        say = { de: "Nicht bei getrübtem Bewusstsein – er kann sich verschlucken. Glukose i. v. nach Anordnung.", en: "Not with reduced consciousness – he could choke. IV glucose on order." };
        finding = t("Orale Glukose abgebrochen: Aspirationsgefahr.", "Oral glucose abandoned: risk of aspiration.");
        break;
      }
      once("glukoseOral");
      if (sc.id === "hypo") {
        ds -= 0.45;
      }
      finding = t("20 g Traubenzucker getrunken.", "20 g of glucose taken by mouth.");
      break;
    case "glukoseIv":
      once("glukoseIv");
      if (sc.id === "hypo") {
        ds -= 0.6;
      }
      finding = t("Glukose 40 % i. v. nach Anordnung.", "Glucose 40% IV as ordered.");
      break;
    case "ausloeser":
      once("ausloeser");
      finding = t("Antibiotika-Infusion gestoppt, Leitung belassen.", "Antibiotic infusion stopped, line kept.");
      break;
    case "adrenalin":
      once("adrenalin");
      if (sc.id === "anaphylaxie") {
        ds -= 0.34;
      }
      finding = t("Adrenalin 0,5 mg i. m. in den Oberschenkel.", "Adrenaline 0.5 mg IM into the thigh.");
      break;
    case "vernebler":
      once("vernebler");
      if (sc.id === "copd") {
        ds -= 0.2;
      }
      finding = t("Inhalation mit Salbutamol läuft.", "Salbutamol nebuliser running.");
      break;
    case "warten":
      finding = null;
      break;
    case "doku":
      once("doku");
      finding = t("Befunde und Maßnahmen dokumentiert.", "Findings and interventions documented.");
      break;
  }
  // Zeit vergeht: ohne die entscheidende Behandlung kippt der Zustand
  const treated = (k: string) => st.done.includes(k);
  let rate = sc.drift;
  if (sc.id === "sepsis" && treated("antibiose")) rate = treated("infusion") ? -0.03 : -0.01;
  else if (sc.id === "sepsis" && treated("infusion")) rate *= 0.6;
  if (sc.id === "copd" && treated("vernebler")) rate = st.o2 >= 10 ? 0.01 : -0.03;
  else if (sc.id === "copd" && st.o2 >= 10) rate *= 1.4;
  if (sc.id === "hypo" && (treated("glukoseOral") || treated("glukoseIv"))) rate = -0.04;
  if (sc.id === "anaphylaxie" && treated("adrenalin")) rate = -0.05;
  else if (sc.id === "anaphylaxie" && treated("ausloeser")) rate *= 0.5;
  st.min += a.min;
  if (st.o2 >= 10) st.hiO2 += a.min;
  st.s = clamp(st.s + ds + rate * a.min);
  const n = newsOf(st);
  st.log.push({ min: st.min, action: id, note: finding ?? t("Beobachtet.", "Observed."), news: n.score });
  const keyDone = (sc.id === "sepsis" && treated("antibiose")) || (sc.id === "copd" && treated("vernebler") && st.o2 < 10) || (sc.id === "hypo" && (treated("glukoseOral") || treated("glukoseIv"))) || (sc.id === "anaphylaxie" && treated("adrenalin"));
  if (st.s >= 0.995) {
    st.status = "kritisch";
    st.log.push({ min: st.min, action: "ende", note: t("Zustand kritisch: Notfallteam übernimmt. Ab ins Debriefing.", "Critical condition: the emergency team takes over. Time for the debriefing."), news: n.score });
    say = { de: "Kritisch – das Notfallteam übernimmt. Kein Drama: Genau dafür gibt es das Debriefing.", en: "Critical – the emergency team takes over. No drama: that’s exactly what the debriefing is for." };
  } else if (st.status === "laeuft" && keyDone && st.s <= 0.22) {
    st.status = "stabil";
    st.log.push({ min: st.min, action: "ende", note: t("Patient stabilisiert.", "Patient stabilised."), news: n.score });
    say = { de: "Stabil! Gut gemacht. Jetzt die Übergabe und dann das Debriefing.", en: "Stable! Well done. Now the handover, then the debriefing." };
  }
  return { state: st, say, finding };
}

/** SBAR-Übergabe: die Ärztin ordnet an */
export function callDoctor(prev: SimState, t: (de: string, en: string) => string): SimState {
  if (prev.status !== "laeuft" && prev.status !== "stabil") return prev;
  const st: SimState = { ...prev, order: true, done: [...prev.done, "arzt"], log: [...prev.log], min: prev.min + 2 };
  st.log.push({ min: st.min, action: "sbar", note: t("SBAR-Übergabe an Dr. Brandt – Anordnungen liegen vor.", "SBAR handover to Dr Brandt – orders received."), news: newsOf(st).score });
  return st;
}

/** Was die Ärztin nach der Übergabe anordnet (für den Bildschirm) */
export function ordersOf(id: SimId): L {
  switch (id) {
    case "sepsis":
      return { de: "Blutkulturen, 500 ml Infusion, Antibiotikum sofort. Vitalzeichen alle 15 Minuten.", en: "Blood cultures, 500 ml fluids, antibiotics now. Vital signs every 15 minutes." };
    case "copd":
      return { de: "Sauerstoff auf 88–92 % einstellen, Salbutamol-Inhalation, Blutgase.", en: "Titrate oxygen to 88–92%, salbutamol nebuliser, blood gases." };
    case "hypo":
      return { de: "Bei Bewusstseinstrübung Glukose 40 % i. v., Blutzucker alle 15 Minuten.", en: "If consciousness is reduced: glucose 40% IV, blood glucose every 15 minutes." };
    case "anaphylaxie":
      return { de: "Adrenalin 0,5 mg i. m. sofort, Infusion 500 ml, Sauerstoff, Auslöser stoppen.", en: "Adrenaline 0.5 mg IM now, 500 ml fluids, oxygen, stop the trigger." };
  }
}
