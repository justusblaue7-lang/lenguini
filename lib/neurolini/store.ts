"use client";

import { useSyncExternalStore } from "react";
import type { Guest } from "./kitchen";

/*
 * Lernstand von Neurolini – nur im Browser des Lernenden (localStorage),
 * kein Konto, kein Server. Über useSyncExternalStore angebunden: Server und
 * erster Client-Render sehen denselben leeren Stand (kein Hydration-Mismatch),
 * danach übernimmt der gespeicherte Stand. Gespeichert wird bei jeder Eingabe,
 * damit nichts verloren geht.
 */

export interface Work {
  /** A: frei assoziierte Zutaten. */
  ingredients: string[];
  /** A: Erklärungen für die drei Gäste. */
  explain: Partial<Record<Guest, string>>;
  /** A: Verbindungen, die am schwersten zu erklären waren (für C). */
  hard: string[];
  /** B: der Projekttext und die selbst abgehakten Vorgaben. */
  project: string;
  checks: boolean[];
  /** Zeitpunkt des Servierens (ms) – ab dann ist das Produkt fertig. */
  served?: number;
  /** C: letzter Abruf. */
  recall?: { at: number; known: number; total: number };
  /** C: Stärkung (+) oder Schwächung (−) einzelner Verbindungen durch den Abruf. */
  boost: Record<string, number>;
}

export interface NeuroliniData {
  v: 3;
  work: Record<string, Work>;
}

export const EMPTY_WORK: Work = { ingredients: [], explain: {}, hard: [], project: "", checks: [], boost: {} };

const KEY = "neurolini-v3";
const EVENT = "neurolini-change";
const EMPTY: NeuroliniData = { v: 3, work: {} };

let cache: NeuroliniData | null = null;

function load(): NeuroliniData {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const data = JSON.parse(raw) as Partial<NeuroliniData>;
    if (data.v !== 3 || typeof data.work !== "object" || !data.work) return EMPTY;
    const work: Record<string, Work> = {};
    for (const [id, w] of Object.entries(data.work)) work[id] = { ...EMPTY_WORK, ...w };
    return { v: 3, work };
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): NeuroliniData {
  if (!cache) cache = load();
  return cache;
}

function getServerSnapshot(): NeuroliniData {
  return EMPTY;
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function update(fn: (data: NeuroliniData) => NeuroliniData) {
  cache = fn(getSnapshot());
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // gesperrt (z. B. privater Modus): gilt bis zum Neuladen
  }
  window.dispatchEvent(new Event(EVENT));
}

export function updateWork(id: string, fn: (w: Work) => Work) {
  update((d) => ({ ...d, work: { ...d.work, [id]: fn(d.work[id] ?? EMPTY_WORK) } }));
}

export function resetNeurolini() {
  update(() => EMPTY);
}

export function useNeurolini(): NeuroliniData {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
