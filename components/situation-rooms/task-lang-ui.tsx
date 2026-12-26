"use client";

import Image from "next/image";
import { createContext, useContext, useState } from "react";
import { useRoomT, useRoomTv } from "./room-t";
import { operatorVon } from "@/lib/situation-rooms/operatoren";
import type { RoomId, RoomTask } from "@/lib/situation-rooms/rooms";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import type { TaskStatus } from "@/lib/situation-rooms/store";
import type { TargetLang } from "@/lib/situation-rooms/vocab";

/**
 * Aufgabenstellungen stehen in der Zielsprache; „Auf Deutsch“ blendet sie auf Deutsch ein
 * (gilt für Projekt, Objekt, Tutor und Whiteboard gleichzeitig).
 */
export const TaskLang = createContext<{
  room: RoomId;
  lang: TargetLang;
  german: boolean;
  setGerman: (v: boolean) => void;
  /** Aufgaben der Lehrkraft (Auftrag) mit ihrem Stand – oder der Aufgabenpool des Raums („Projekte“) */
  tasks: RoomTask[];
  statuses: Record<string, TaskStatus>;
  /** Am Whiteboard nur diese Aufgabe zeigen: im Auftrag die des Whiteboards, sonst das gewählte Projekt */
  only: string | null;
  /** Aufgaben kommen aus dem Pool: mit Operator statt Nummer */
  pool: boolean;
}>({
  room: "job",
  lang: "en",
  german: false,
  setGerman: () => {},
  tasks: [],
  statuses: {},
  only: null,
  pool: false,
});

const ENDONYM: Record<TargetLang, string> = { en: "In English", es: "En español", fr: "En français", de: "Auf Deutsch" };

export function GermanToggle({ className = "" }: { className?: string }) {
  const { lang, german, setGerman } = useContext(TaskLang);
  if (lang === "de") return null;
  return (
    <button
      type="button"
      onClick={() => setGerman(!german)}
      aria-pressed={german}
      className={`shrink-0 rounded-[2px] px-2.5 py-1 text-[0.72rem] font-semibold transition-colors ${german ? "bg-[#1C120C] text-white hover:bg-[#3A2216]" : "bg-[#1C120C]/6 text-[#1C120C]/70 hover:bg-[#1C120C]/12"} ${className}`}
    >
      {german ? ENDONYM[lang] : "Auf Deutsch"}
    </button>
  );
}

/**
 * Die Aufgabenstellung im Whiteboard: kompakt oben rechts, mit Aufgabe und Lenguinis Tipp; zum kleinen
 * Reiter einklappbar. Ohne gewählte Aufgabe bleibt die Fläche frei.
 */
export function WhiteboardTask() {
  const t = useRoomT();
  const tv = useRoomTv();
  const tl = useContext(TaskLang);
  // auf dem Handy zunächst als kleiner Reiter, damit die Fläche frei bleibt
  const [open, setOpen] = useState(() => typeof window === "undefined" || (window.innerWidth >= 768 && window.innerHeight > 520));
  const task = tl.tasks.find((x) => x.id === tl.only);
  if (!task) return null;
  const txLang = tl.german ? "de" : tl.lang;
  const operator = tl.pool ? operatorVon(task) : null;
  // Nummer der Aufgabe im Auftrag; im Aufgabenpool steht stattdessen der Operator
  const nr = tl.pool ? null : tl.tasks.indexOf(task) + 1;
  const tx = (f: "title" | "body" | "hint") => taskIn(tl.room, task, f, tl.lang, tl.german);

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto flex max-w-[22rem] items-center gap-2.5 rounded-2xl bg-white/95 px-3.5 py-2 text-left ring-1 ring-[#1C120C]/8 hover:ring-[#F26A21]/50"
        aria-expanded={false}
      >
        {nr && <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F26A21] text-[0.8rem] font-bold text-white">{nr}</span>}
        <span lang={txLang} className="min-w-0 truncate text-[0.88rem] font-semibold">
          {tx("title") || (operator ? operator[txLang] : tx("body"))}
        </span>
        <span aria-hidden="true" className="text-[#1C120C]/40">
          ▾
        </span>
      </button>
    );

  return (
    <section aria-label={t("Aufgabenstellung", "Task")} className="pointer-events-auto max-h-[min(26rem,calc(100dvh-9rem))] w-[23rem] max-w-full overflow-y-auto overscroll-contain rounded-2xl bg-white/96 p-4 ring-1 ring-[#1C120C]/8">
      <div className="flex items-center gap-1.5">
        <span className="min-w-0">
          {operator && <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-[#1C120C]/50">{tv("AFB {n}", "Level {n}", { n: operator.afb })}</span>}
          <span lang={operator ? txLang : undefined} className="block text-[0.74rem] font-semibold text-[#C65220]">
            {operator ? operator[txLang] : `${t("Aufgabe", "Task")} ${nr}`}
          </span>
        </span>
        <span className="flex-1" />
        <GermanToggle />
        <button type="button" onClick={() => setOpen(false)} className="-mr-1 flex h-7 w-7 items-center justify-center rounded-lg text-[#1C120C]/45 hover:bg-[#1C120C]/6 hover:text-[#1C120C]" aria-label={t("Einklappen", "Collapse")} aria-expanded={true}>
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
            <path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {tx("title") && (
        <h3 lang={txLang} className="mt-3 text-[1.02rem] font-semibold leading-snug">
          {tx("title")}
        </h3>
      )}
      <p lang={txLang} className="mt-1 whitespace-pre-line text-[0.88rem] leading-[1.45] text-[#4A2A18]">
        {tx("body")}
      </p>
      {tx("hint") && (
        <p className="mt-2.5 flex gap-2 rounded-lg bg-[#F26A21]/8 px-2.5 py-2 text-[0.8rem] leading-[1.4] text-[#6B3B24]">
          <span className="relative mt-0.5 h-5 w-5 shrink-0 overflow-hidden rounded-[2px] bg-[#F26A21]">
            <Image src="/lenguini-face.png" width={20} height={20} alt="" className="h-full w-full object-cover" />
          </span>
          <span lang={txLang} className="whitespace-pre-line">
            {tx("hint")}
          </span>
        </p>
      )}
    </section>
  );
}
