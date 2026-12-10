import { useSyncExternalStore } from "react";
import { ROOMS, type RoomId } from "./rooms";
import type { TargetLang, VocabKey } from "./vocab";
import { START_CITY, type CityPiece, type Scenario } from "./city";
import { startFlow, type FlowState } from "./workflow";
import { START_LINE, type LineState } from "./production";
import type { SimState } from "./simulation";

/**
 * Fortschritt und Gestaltung der Situation Rooms, gespeichert im Browser (localStorage).
 * Ablauf je Aufgabe: offen → abgegeben → (überarbeiten →) bestanden. „Bestanden“ setzt nur der
 * Tutor. Sind alle Aufgaben bestanden, ist der Raum freigeschaltet und frei gestaltbar.
 * Dazu das Stadtmodell der „Stadt der Zukunft“ (Bausteine und die aktuelle Lage: normal/Hitzewelle).
 */
export type TaskStatus = "open" | "submitted" | "revise" | "approved";
export type FloorId = "eiche" | "nuss" | "beton" | "terrazzo" | "fischgrat" | "studio";
export type LightId = "morgen" | "mittag" | "abend" | "nacht";
export type CatalogKind =
  | "pflanze"
  | "leuchte"
  | "sessel"
  | "regal"
  | "skulptur"
  | "tisch"
  // Corporate Education
  | "stehtisch"
  | "kabine"
  | "roboter"
  | "palette"
  | "fts"
  | "werkbank"
  | "infusion"
  | "rollstuhl"
  | "nachttisch";

export interface Placement {
  x: number;
  z: number;
  rot: number;
  removed?: boolean;
}

export interface AddedItem {
  id: string;
  kind: CatalogKind;
  x: number;
  z: number;
  rot: number;
  level: number;
}

export interface RoomLook {
  wall: string | null;
  floor: FloorId | null;
  accent: string | null;
  /** null = Lichtstimmung des Raums */
  light: LightId | null;
  art: number | null;
  artData: string | null;
  name: string;
  layout: Record<string, Placement>;
  added: AddedItem[];
}

/** Ein Wort, das die lernende Person im Raum angeklickt hat – es kommt in den Fragenkatalog. */
export interface LearnedWord {
  key: VocabKey;
  lang: TargetLang;
  room: RoomId;
  at: number;
}

/** Eine selbst notierte Frage mit Antwort. */
export interface RecallCard {
  id: string;
  q: string;
  a: string;
  lang: TargetLang;
  room: RoomId;
  at: number;
}

export type RecallMark = "schwer" | "mittel" | "leicht";

/** Recall: angeklickte Wörter (Deutsch → Zielsprache), eigene Fragen mit Antwort, letzte Einschätzung je Karte. */
export interface RecallState {
  words: LearnedWord[];
  cards: RecallCard[];
  marks: Record<string, RecallMark>;
}

export interface RoomProgress {
  tasks: Record<string, TaskStatus>;
}

interface State {
  v: 1;
  progress: Partial<Record<RoomId, RoomProgress>>;
  looks: Partial<Record<RoomId, RoomLook>>;
  lang: TargetLang | null;
  city?: { pieces: CityPiece[]; scenario: Scenario };
  recall?: RecallState;
  /** Corporate Education: Workflow-Wand (Büro), Linie (Smart Factory), Simulation (Klinik) */
  flow?: FlowState;
  line?: LineState;
  sim?: SimState | null;
  /** Vokabel-Check: gewusste Wörter je Raum und Sprache („office:en“) */
  quiz?: Record<string, VocabKey[]>;
}

const KEY = "lenguini-situation-rooms";
const EVENT = "lenguini-situation-rooms-change";

export const DEFAULT_LOOK: RoomLook = {
  wall: null,
  floor: null,
  accent: null,
  light: null,
  art: null,
  artData: null,
  name: "",
  layout: {},
  added: [],
};

const EMPTY: State = { v: 1, progress: {}, looks: {}, lang: null };
let state: State = EMPTY;
let loaded = false;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as State;
      if (parsed && parsed.v === 1) state = { ...EMPTY, ...parsed };
    }
  } catch {
    // gesperrt oder kaputt: frisch beginnen
  }
}

function commit(next: State) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Speicher voll oder gesperrt (z. B. großes eigenes Bild): gilt bis zum Neuladen
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    loaded = false;
    load();
    cb();
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshot() {
  load();
  return state;
}

/** Aktueller Stand außerhalb von React (in Ereignis-Handlern). */
/** Änderungen beobachten (3D-Engine); liefert die Abmeldung. */
export const subscribeSituation = (cb: () => void) => subscribe(cb);

export function getSituationState(): State {
  return snapshot();
}

export function useSituationState(): State {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

export function lookOf(s: State, id: RoomId): RoomLook {
  return { ...DEFAULT_LOOK, ...(s.looks[id] ?? {}) };
}

export function tasksOf(s: State, id: RoomId): Record<string, TaskStatus> {
  return s.progress[id]?.tasks ?? {};
}

/** Alle Aufgaben des Raums bestanden? */
export function allApproved(s: State, id: RoomId): boolean {
  const room = ROOMS.find((r) => r.id === id);
  if (!room) return false;
  const t = tasksOf(s, id);
  return room.tasks.every((task) => t[task.id] === "approved");
}

export function isUnlocked(s: State, id: RoomId): boolean {
  // Corporate Education: frei gestaltbar von Anfang an
  if (ROOMS.find((r) => r.id === id)?.group === "corporate") return true;
  return allApproved(s, id);
}

export function setTaskStatus(id: RoomId, taskId: string, status: TaskStatus) {
  load();
  const tasks = { ...tasksOf(state, id), [taskId]: status };
  commit({ ...state, progress: { ...state.progress, [id]: { tasks } } });
}

export function approveAll(id: RoomId) {
  load();
  const room = ROOMS.find((r) => r.id === id);
  if (!room) return;
  const tasks: Record<string, TaskStatus> = {};
  room.tasks.forEach((t) => (tasks[t.id] = "approved"));
  commit({ ...state, progress: { ...state.progress, [id]: { tasks } } });
}

export function resetProgress(id: RoomId) {
  load();
  const progress = { ...state.progress };
  delete progress[id];
  commit({ ...state, progress });
}

export function updateLook(id: RoomId, patch: Partial<RoomLook>) {
  load();
  const next = { ...lookOf(state, id), ...patch };
  commit({ ...state, looks: { ...state.looks, [id]: next } });
}

export function resetLook(id: RoomId) {
  load();
  const looks = { ...state.looks };
  delete looks[id];
  commit({ ...state, looks });
}

export function setTargetLang(lang: TargetLang) {
  load();
  commit({ ...state, lang });
}

export function cityOf(s: State): { pieces: CityPiece[]; scenario: Scenario } {
  return s.city ?? { pieces: START_CITY, scenario: "normal" };
}

export function setCityPieces(pieces: CityPiece[]) {
  load();
  commit({ ...state, city: { ...cityOf(state), pieces } });
}

export function setScenario(scenario: Scenario) {
  load();
  commit({ ...state, city: { ...cityOf(state), scenario } });
}

export function resetCity() {
  load();
  const next = { ...state };
  delete next.city;
  commit(next);
}

// ── Fragenkatalog (Active Recall) ─────────────────────────────────────────

const NO_RECALL: RecallState = { words: [], cards: [], marks: {} };

export function recallOf(s: State): RecallState {
  const r = s.recall;
  return { words: r?.words ?? [], cards: r?.cards ?? [], marks: r?.marks ?? {} };
}

function patchRecall(patch: (r: RecallState) => Partial<RecallState>) {
  load();
  const r = recallOf(state);
  commit({ ...state, recall: { ...NO_RECALL, ...r, ...patch(r) } });
}

/** Angeklicktes Wort aufnehmen (je Sprache nur einmal). */
export function learnWord(key: VocabKey, lang: TargetLang, room: RoomId) {
  load();
  if (recallOf(state).words.some((w) => w.key === key && w.lang === lang)) return;
  patchRecall((r) => ({ words: [...r.words, { key, lang, room, at: Date.now() }] }));
}

export function forgetWord(key: VocabKey, lang: TargetLang) {
  patchRecall((r) => ({ words: r.words.filter((w) => !(w.key === key && w.lang === lang)) }));
}

export function addRecallCard(q: string, a: string, lang: TargetLang, room: RoomId) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  patchRecall((r) => ({ cards: [...r.cards, { id, q, a, lang, room, at: Date.now() }] }));
}

export function setRecallMark(cardId: string, mark: RecallMark) {
  patchRecall((r) => ({ marks: { ...r.marks, [cardId]: mark } }));
}

export function removeRecallCard(id: string) {
  patchRecall((r) => ({ cards: r.cards.filter((c) => c.id !== id) }));
}

// ── Corporate Education ───────────────────────────────────────────────────

export function flowOf(s: State): FlowState {
  return s.flow ?? startFlow();
}

export function setFlow(flow: FlowState) {
  load();
  commit({ ...state, flow });
}

export function lineOf(s: State): LineState {
  return s.line ? { ...START_LINE, ...s.line, modes: { ...START_LINE.modes, ...s.line.modes } } : START_LINE;
}

export function setLine(patch: Partial<LineState>) {
  load();
  commit({ ...state, line: { ...lineOf(state), ...patch } });
}

export function resetLine() {
  load();
  const next = { ...state };
  delete next.line;
  commit(next);
}

export function simOf(s: State): SimState | null {
  return s.sim ?? null;
}

export function setSim(sim: SimState | null) {
  load();
  commit({ ...state, sim });
}

export function knownOf(s: State, room: RoomId, lang: TargetLang): VocabKey[] {
  return s.quiz?.[`${room}:${lang}`] ?? [];
}

/** Vokabel-Check: Wort gewusst (je Raum und Sprache einmal) */
export function markKnown(room: RoomId, lang: TargetLang, key: VocabKey) {
  load();
  const k = `${room}:${lang}`;
  const list = state.quiz?.[k] ?? [];
  if (list.includes(key)) return;
  commit({ ...state, quiz: { ...(state.quiz ?? {}), [k]: [...list, key] } });
}

export function resetKnown(room: RoomId, lang: TargetLang) {
  load();
  const quiz = { ...(state.quiz ?? {}) };
  delete quiz[`${room}:${lang}`];
  commit({ ...state, quiz });
}
