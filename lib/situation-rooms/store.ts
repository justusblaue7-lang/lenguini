import { useSyncExternalStore } from "react";
import { ROOMS, type RoomId } from "./rooms";
import type { TargetLang, VocabKey } from "./vocab";
import { START_CITY, type CityPiece, type Scenario } from "./city";

/**
 * Fortschritt und Gestaltung der Situation Rooms, gespeichert im Browser (localStorage).
 * Ablauf je Aufgabe: offen → abgegeben → (überarbeiten →) bestanden. „Bestanden“ setzt nur der
 * Tutor. Sind alle Aufgaben bestanden, ist der Raum freigeschaltet und frei gestaltbar.
 * Dazu das Stadtmodell der „Stadt der Zukunft“ (Bausteine und die aktuelle Lage: normal/Hitzewelle).
 */
export type TaskStatus = "open" | "submitted" | "revise" | "approved";
export type FloorId = "eiche" | "nuss" | "beton" | "terrazzo" | "fischgrat" | "studio";
export type LightId = "morgen" | "mittag" | "abend" | "nacht";
export type CatalogKind = "pflanze" | "leuchte" | "sessel" | "regal" | "skulptur" | "tisch";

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

/** Ein selbst notiertes Wort (in der Zielsprache, mit Bedeutung). */
export interface NotedWord {
  id: string;
  text: string;
  meaning: string;
  lang: TargetLang;
  room: RoomId;
  at: number;
}

/** Eine selbst notierte Frage. */
export interface NotedQuestion {
  id: string;
  text: string;
  lang: TargetLang;
  room: RoomId;
  at: number;
}

export type RecallMark = "schwer" | "mittel" | "einfach";

/** Der Fragenkatalog: gesammelte und notierte Wörter, eigene Fragen, Selbsteinschätzung, Antworten. */
export interface RecallState {
  words: LearnedWord[];
  noted: NotedWord[];
  questions: NotedQuestion[];
  /** Karten-ID → letzte Einschätzung */
  marks: Record<string, RecallMark>;
  /** Karten-ID → zuletzt notierte Antwort */
  answers: Record<string, string>;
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
  /** Räume, die schon einmal betreten wurden (für die Active-Recall-Fragen) */
  visited?: RoomId[];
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

export function isUnlocked(s: State, id: RoomId): boolean {
  const room = ROOMS.find((r) => r.id === id);
  if (!room) return false;
  const t = tasksOf(s, id);
  return room.tasks.every((task) => t[task.id] === "approved");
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

const NO_RECALL: RecallState = { words: [], noted: [], questions: [], marks: {}, answers: {} };

export function recallOf(s: State): RecallState {
  return { ...NO_RECALL, ...(s.recall ?? {}) };
}

function patchRecall(patch: (r: RecallState) => Partial<RecallState>) {
  load();
  const r = recallOf(state);
  commit({ ...state, recall: { ...r, ...patch(r) } });
}

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Angeklicktes Wort in den Katalog aufnehmen (je Sprache nur einmal). */
export function learnWord(key: VocabKey, lang: TargetLang, room: RoomId) {
  load();
  if (recallOf(state).words.some((w) => w.key === key && w.lang === lang)) return;
  patchRecall((r) => ({ words: [...r.words, { key, lang, room, at: Date.now() }] }));
}

export function forgetWord(key: VocabKey, lang: TargetLang) {
  patchRecall((r) => ({ words: r.words.filter((w) => !(w.key === key && w.lang === lang)) }));
}

export function noteWord(text: string, meaning: string, lang: TargetLang, room: RoomId) {
  patchRecall((r) => ({ noted: [...r.noted, { id: uid(), text, meaning, lang, room, at: Date.now() }] }));
}

export function removeNotedWord(id: string) {
  patchRecall((r) => ({ noted: r.noted.filter((w) => w.id !== id) }));
}

export function noteQuestion(text: string, lang: TargetLang, room: RoomId) {
  patchRecall((r) => ({ questions: [...r.questions, { id: uid(), text, lang, room, at: Date.now() }] }));
}

export function removeQuestion(id: string) {
  patchRecall((r) => ({ questions: r.questions.filter((q) => q.id !== id) }));
}

export function setRecallMark(cardId: string, mark: RecallMark) {
  patchRecall((r) => ({ marks: { ...r.marks, [cardId]: mark } }));
}

export function setRecallAnswer(cardId: string, answer: string) {
  patchRecall((r) => ({ answers: { ...r.answers, [cardId]: answer } }));
}

export function markVisited(room: RoomId) {
  load();
  if (state.visited?.includes(room)) return;
  commit({ ...state, visited: [...(state.visited ?? []), room] });
}
