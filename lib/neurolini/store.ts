"use client";

import { useSyncExternalStore } from "react";
import type { Spices, WordState } from "./kitchen";

/*
 * Lernstand von Neurolini – nur im Browser des Lernenden (localStorage),
 * kein Konto, kein Server. Über useSyncExternalStore angebunden: Server und
 * erster Client-Render sehen denselben leeren Stand (kein Hydration-Mismatch),
 * danach übernimmt der gespeicherte Stand.
 */

export interface NeuroliniData {
  v: 1;
  words: Record<string, WordState>;
  spice: Spices;
  /** Gerichte, deren Küchengeheimnis schon gelesen wurde. */
  secrets: string[];
}

const KEY = "neurolini-v1";
const EVENT = "neurolini-change";
const EMPTY: NeuroliniData = { v: 1, words: {}, spice: { say: 0, brave: 0, culture: 0 }, secrets: [] };

let cache: NeuroliniData | null = null;

function load(): NeuroliniData {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const data = JSON.parse(raw) as Partial<NeuroliniData>;
    if (data.v !== 1 || typeof data.words !== "object" || !data.spice) return EMPTY;
    return {
      v: 1,
      words: data.words ?? {},
      spice: { say: data.spice.say ?? 0, brave: data.spice.brave ?? 0, culture: data.spice.culture ?? 0 },
      secrets: Array.isArray(data.secrets) ? data.secrets : [],
    };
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

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function addSpice(id: keyof Spices, amount: number) {
  updateNeurolini((d) => ({ ...d, spice: { ...d.spice, [id]: clamp01(d.spice[id] + amount) } }));
}
