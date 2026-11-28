"use client";

import { useSyncExternalStore } from "react";
import type { Guest } from "./kitchen";
import { isLang, isMode, type Lang, type Mode } from "./lang";

/*
 * Lernstand von Neurolini – nur im Browser des Lernenden (localStorage),
 * kein Konto, kein Server. Über useSyncExternalStore angebunden: Server und
 * erster Client-Render sehen denselben leeren Stand (kein Hydration-Mismatch),
 * danach übernimmt der gespeicherte Stand. Gespeichert wird bei jeder Eingabe,
 * damit nichts verloren geht. Jede Kochsprache hat ihre eigene Arbeit pro Gericht
 * (Schlüssel „es:nature“); gemerkt wird auch die zuletzt gewählte Sprache.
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
  v: 5;
  /** Arbeit pro Sprache und Gericht, Schlüssel workKey(lang, id). */
  work: Record<string, Work>;
  lang?: Lang;
  mode?: Mode;
}

export const workKey = (lang: Lang, id: string) => `${lang}:${id}`;

export const EMPTY_WORK: Work = { ingredients: [], explain: {}, hard: [], project: "", checks: [], boost: {} };

const KEY = "neurolini-v3";
const EVENT = "neurolini-change";
const EMPTY: NeuroliniData = { v: 5, work: {} };

let cache: NeuroliniData | null = null;

function load(): NeuroliniData {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const data = JSON.parse(raw) as Partial<NeuroliniData>;
    const v = data.v as number | undefined;
    if ((v !== 3 && v !== 4 && v !== 5) || typeof data.work !== "object" || !data.work) return EMPTY;
    const work: Record<string, Work> = {};
    for (const [raw, w] of Object.entries(data.work)) {
      // Ältere Stände kannten nur Englisch und speicherten ohne Sprache
      const id = raw.includes(":") ? raw : workKey("en", raw);
      const x = { ...EMPTY_WORK, ...w };
      // Bis Version 4 hatte Democracy ein anderes Projekt (Tagebuch): Dessen Entwurf gilt nicht mehr
      work[id] = v !== 5 && id.endsWith(":democracy") ? { ...x, project: "", checks: [], served: undefined, recall: undefined } : x;
    }
    const mode = data.mode as string | undefined;
    return { v: 5, work, lang: isLang(data.lang) ? data.lang : undefined, mode: isMode(mode) ? mode : mode === "medium" || mode === "hard" ? "advanced" : undefined };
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

export function updateWork(key: string, fn: (w: Work) => Work) {
  update((d) => ({ ...d, work: { ...d.work, [key]: fn(d.work[key] ?? EMPTY_WORK) } }));
}

export function setNeuroliniLang(lang: Lang) {
  update((d) => ({ ...d, lang }));
}

export function setNeuroliniMode(mode: Mode) {
  update((d) => ({ ...d, mode }));
}

export function resetNeurolini() {
  update((d) => ({ ...EMPTY, lang: d.lang, mode: d.mode }));
}

export function useNeurolini(): NeuroliniData {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
