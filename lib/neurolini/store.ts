"use client";

import { useSyncExternalStore } from "react";
import type { Heat, ToolId, WordState } from "./kitchen";

/*
 * Lernstand von Neurolini – nur im Browser des Lernenden (localStorage),
 * kein Konto, kein Server. Über useSyncExternalStore angebunden: Server und
 * erster Client-Render sehen denselben leeren Stand (kein Hydration-Mismatch),
 * danach übernimmt der gespeicherte Stand.
 */

export interface Served {
  /** Zeitpunkt des Servierens (ms). */
  at: number;
  heat: Heat;
  predicted: number;
  firstTry: number;
  steps: number;
}

export interface NeuroliniData {
  v: 2;
  /** Gedächtnis je Zutat (Wort oder Wortgruppe). */
  words: Record<string, WordState>;
  /** Gedächtnis je Werkzeug – die „Grammatik-Neuronen“. */
  tools: Partial<Record<ToolId, WordState>>;
  /** Servierte Geschichten – das Kochbuch. */
  served: Record<string, Served>;
}

const KEY = "neurolini-v2";
const EVENT = "neurolini-change";
const EMPTY: NeuroliniData = { v: 2, words: {}, tools: {}, served: {} };

let cache: NeuroliniData | null = null;

function load(): NeuroliniData {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const data = JSON.parse(raw) as Partial<NeuroliniData>;
    if (data.v !== 2) return EMPTY;
    return { v: 2, words: data.words ?? {}, tools: data.tools ?? {}, served: data.served ?? {} };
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

export function updateNeurolini(fn: (data: NeuroliniData) => NeuroliniData) {
  cache = fn(getSnapshot());
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // gesperrt (z. B. privater Modus): gilt bis zum Neuladen
  }
  window.dispatchEvent(new Event(EVENT));
}

export function resetNeurolini() {
  updateNeurolini(() => EMPTY);
}

export function useNeurolini(): NeuroliniData {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
