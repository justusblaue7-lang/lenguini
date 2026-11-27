"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";
import { ROOMS, SKILLS, roomById, type RoomId, type RoomTask } from "@/lib/situation-rooms/rooms";
import {
  approveAll,
  getSituationState,
  isUnlocked,
  lookOf,
  resetLook,
  resetProgress,
  setTargetLang,
  setTaskStatus,
  tasksOf,
  updateLook,
  useSituationState,
  type CatalogKind,
  type FloorId,
  type LightId,
  type TaskStatus,
} from "@/lib/situation-rooms/store";
import { TARGET_LANGS, VOCAB, type TargetLang, type VocabKey } from "@/lib/situation-rooms/vocab";
import type { PickInfo, PlanData, RoomViewer as Engine } from "@/lib/situation-rooms/engine";

/**
 * Der begehbare Situation Room im Vollbild: Raum (Canvas), Aufgaben, Inspektion, Wörter im Raum,
 * Grundriss und – nach Freigabe durch den Tutor – freie Gestaltung.
 */

type Mode = "explore" | "project" | "design";

const INK = "#1C120C";
const PANEL = "rounded-2xl bg-[#FFFBF6]/94 shadow-[0_18px_48px_rgba(60,30,15,0.18)] ring-1 ring-[#1C120C]/8 backdrop-blur-xl";
const CHIP = "rounded-full px-3 py-1.5 text-[0.8rem] font-semibold transition-colors";

const WALLS = ["#f4efe7", "#e9dcc4", "#dfe3d6", "#ecd9cc", "#d6dde3", "#2b2522"];
const ACCENTS = ["#F26A21", "#C65220", "#2b2522", "#6f8a5c", "#3A6EA5", "#e9dcc4"];
const FLOORS: { id: FloorId; de: string; en: string; swatch: string }[] = [
  { id: "eiche", de: "Eiche", en: "Oak", swatch: "linear-gradient(90deg,#dcbb92 0 30%,#d2ae84 30% 62%,#e2c39c 62%)" },
  { id: "nuss", de: "Nussbaum", en: "Walnut", swatch: "linear-gradient(90deg,#8d5f40 0 40%,#7f5236 40% 70%,#956847 70%)" },
  { id: "fischgrat", de: "Fischgrät", en: "Parquet", swatch: "repeating-linear-gradient(45deg,#c99a68 0 8px,#b8885a 8px 16px)" },
  { id: "beton", de: "Beton", en: "Concrete", swatch: "radial-gradient(circle at 30% 30%,#d9d4cd,#c9c3bb)" },
  { id: "terrazzo", de: "Terrazzo", en: "Terrazzo", swatch: "radial-gradient(circle at 20% 30%,#F26A21 0 2px,transparent 3px),radial-gradient(circle at 70% 60%,#1C120C 0 2px,transparent 3px),radial-gradient(circle at 45% 80%,#a89a8b 0 2px,transparent 3px),#ebe4d9" },
];
const LIGHTS: { id: LightId; de: string; en: string }[] = [
  { id: "morgen", de: "Morgen", en: "Morning" },
  { id: "mittag", de: "Mittag", en: "Noon" },
  { id: "abend", de: "Abend", en: "Evening" },
  { id: "nacht", de: "Nacht", en: "Night" },
];
const CATALOG: { kind: CatalogKind; de: string; en: string }[] = [
  { kind: "pflanze", de: "Pflanze", en: "Plant" },
  { kind: "leuchte", de: "Leuchte", en: "Lamp" },
  { kind: "sessel", de: "Sessel", en: "Armchair" },
  { kind: "regal", de: "Regal", en: "Bookcase" },
  { kind: "tisch", de: "Tisch", en: "Table" },
  { kind: "skulptur", de: "Skulptur", en: "Sculpture" },
];

function speak(text: string, lang: TargetLang) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = TARGET_LANGS.find((l) => l.id === lang)?.speech ?? "en-GB";
    u.rate = 0.92;
    synth.speak(u);
  } catch {
    // keine Sprachausgabe verfügbar
  }
}

export default function RoomViewer({ roomId, onClose, onSwitch }: { roomId: RoomId; onClose: () => void; onSwitch: (id: RoomId) => void }) {
  const t = useT();
  const { locale } = useLocale();
  const reduced = usePrefersReducedMotion();
  const state = useSituationState();
  const room = roomById(roomId);
  const look = lookOf(state, roomId);
  const tasks = tasksOf(state, roomId);
  const unlocked = isUnlocked(state, roomId);
  const lang: TargetLang = state.lang ?? (locale === "de" ? "en" : "de");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const markerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hoverRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<SVGGElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<Mode>("explore");
  const [hover, setHover] = useState<PickInfo | null>(null);
  const [word, setWord] = useState<{ key: VocabKey; x: number; y: number } | null>(null);
  const [inspecting, setInspecting] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [tutor, setTutor] = useState(false);
  const [hint, setHint] = useState(true);
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [celebrate, setCelebrate] = useState<RoomId | null>(null);
  const [engineTick, setEngineTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");

  const placeName = locale === "de" ? room.place.de : room.place.en;
  const loadKey = `${engineTick}|${roomId}|${locale}`;
  const ready = engineTick > 0 && loadedKey === loadKey;
  const lookKey = JSON.stringify(look);

  // Neueste Werte für Engine-Rückrufe (außerhalb des Renderns aktualisiert)
  const latest = useRef({ roomId, look, placeName, mode });
  useLayoutEffect(() => {
    latest.current = { roomId, look, placeName, mode };
  });

  // Engine starten (einmal je Überlagerung)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const mod = await import("@/lib/situation-rooms/engine");
        if (!alive || !canvasRef.current) return;
        const eng = new mod.RoomViewer(
          canvasRef.current,
          {
            onHover: (info) => setHover(info),
            onWord: (info, x, y) => {
              if (info.vocab) setWord({ key: info.vocab, x, y });
            },
            onInspect: (spot) => setInspecting(spot),
            onSelect: (id) => setSelected(id),
            onLayout: (layout, added) => updateLook(latest.current.roomId, { layout, added }),
            onPlan: (p) => setPlan(p),
            onActivity: () => setHint(false),
          },
          { reducedMotion: reduced },
        );
        engineRef.current = eng;
        setEngineTick((n) => n + 1);
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
    // Die Engine lebt so lange wie die Überlagerung; Bewegung reduzieren gilt ab dem Öffnen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Raum laden (bei Raum- oder Sprachwechsel)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    let alive = true;
    const key = loadKey;
    eng
      .load(roomId, latest.current.look, locale, latest.current.placeName)
      .then(() => {
        if (!alive) return;
        eng.setMode(latest.current.mode === "design" ? "customize" : "explore");
        setLoadedKey(key);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [loadKey, roomId, locale]);

  // Gestaltung an die Engine geben
  useEffect(() => {
    if (ready) engineRef.current?.applyLook(latest.current.look);
  }, [lookKey, ready]);

  useEffect(() => {
    if (ready) engineRef.current?.setMode(mode === "design" ? "customize" : "explore");
  }, [mode, ready]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !ready) return;
    eng.bindMarkers(markerRefs.current);
    eng.bindHoverLabel(hoverRef.current);
    eng.bindPlayer(playerRef.current);
  }, [ready, plan, mode]);

  // Seite sperren, Fokus
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      html.style.overflow = prev;
      back?.focus?.({ preventScroll: true });
    };
  }, []);

  const leaveInspect = useCallback(() => engineRef.current?.leaveInspect(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (word) setWord(null);
      else if (inspecting) leaveInspect();
      else if (selected) engineRef.current?.deselect();
      else if (mode !== "explore") setMode("explore");
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [word, inspecting, selected, mode, onClose, leaveInspect]);

  useEffect(() => {
    if (!word) return;
    const id = window.setTimeout(() => setWord(null), 6000);
    return () => window.clearTimeout(id);
  }, [word]);

  // Bewertung: nach jeder Freigabe prüfen, ob der Raum damit freigeschaltet ist
  const grade = (taskId: string, status: TaskStatus) => {
    setTaskStatus(roomId, taskId, status);
    if (status === "approved" && isUnlocked(getSituationState(), roomId)) setCelebrate(roomId);
  };
  const gradeAll = () => {
    approveAll(roomId);
    setCelebrate(roomId);
  };

  const spotTask = useMemo(() => {
    const map: Record<string, RoomTask> = {};
    room.tasks.forEach((task) => (map[task.spot] = task));
    return map;
  }, [room]);

  const approvedCount = room.tasks.filter((task) => tasks[task.id] === "approved").length;
  const inspectSpot = inspecting ? room.spots.find((s) => s.id === inspecting) ?? null : null;
  const inspectTask = inspecting ? spotTask[inspecting] : null;
  const spotIndex = inspecting ? room.spots.findIndex((s) => s.id === inspecting) : -1;

  const startTour = () => {
    setMode("explore");
    engineRef.current?.inspect(room.spots[0].id);
  };
  const nextSpot = () => {
    const next = room.spots[(spotIndex + 1) % room.spots.length];
    engineRef.current?.inspect(next.id);
  };

  const hoverWord = hover?.vocab ? VOCAB[hover.vocab] : null;
  const hoverSpot = hover?.spot ? room.spots.find((s) => s.id === hover.spot) : null;

  return (
    <div role="dialog" aria-modal="true" aria-label={`Situation Room ${room.letter} – ${t(room.title.de, room.title.en)}`} className="fixed inset-0 z-[100] overflow-hidden bg-[#F6F1EA] text-[#1C120C]">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full touch-none select-none outline-none" />

      {/* Vorschaubild, bis der Raum steht */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}>
        <Image src={`/situation-rooms/${roomId}${locale === "en" ? "-en" : ""}.webp`} alt="" fill sizes="100vw" className="object-cover" priority />
        <div className="absolute inset-0 grid place-items-center">
          <div className={`${PANEL} flex items-center gap-3 px-5 py-3 text-sm font-semibold`}>
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#F26A21]" />
            {failed ? t("Dieser Browser kann den Raum nicht darstellen (WebGL fehlt).", "This browser can’t display the room (WebGL missing).") : t("Raum wird aufgebaut …", "Building the room …")}
          </div>
        </div>
      </div>

      {/* Hotspots */}
      {ready &&
        room.spots.map((s, i) => {
          const task = spotTask[s.id];
          const st: TaskStatus = task ? tasks[task.id] ?? "open" : "open";
          return (
            <button
              key={s.id}
              ref={(el) => {
                markerRefs.current[s.id] = el;
              }}
              type="button"
              data-sr-hud
              onClick={() => engineRef.current?.inspect(s.id)}
              className="group absolute left-0 top-0 -ml-5 -mt-5 flex h-10 w-10 items-center justify-center rounded-full opacity-0 transition-opacity duration-200 focus-visible:outline-none"
              aria-label={`${i + 1}: ${t(s.title.de, s.title.en)}`}
            >
              <span className="absolute inset-0 rounded-full bg-[#F26A21]/25 motion-safe:animate-ping" style={{ animationDuration: "2.4s" }} />
              <span className={`relative flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold shadow-[0_6px_16px_rgba(60,30,15,0.35)] ring-2 ring-white ${st === "approved" ? "bg-[#1C120C] text-[#F6A160]" : "bg-[#F26A21] text-white"} group-focus-visible:ring-[#1C120C]`}>
                {st === "approved" ? "✓" : i + 1}
              </span>
              <span className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-[#1C120C] px-3 py-1 text-[0.8rem] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {t(s.title.de, s.title.en)}
              </span>
            </button>
          );
        })}

      {/* Wort unter dem Zeiger */}
      <div ref={hoverRef} aria-hidden="true" data-sr-hud className="pointer-events-none absolute left-0 top-0 z-10">
        {ready && (hoverWord || hoverSpot) && !word && (
          <div className="ml-4 mt-4 rounded-xl bg-[#1C120C]/88 px-3 py-2 text-white shadow-lg backdrop-blur">
            {hoverWord && (
              <p className="text-[0.95rem] font-semibold leading-tight">
                {hoverWord[lang]}
                <span className="ml-2 text-[0.75rem] font-medium text-white/55">{lang === locale ? hoverWord[locale === "de" ? "en" : "de"] : hoverWord[locale]}</span>
              </p>
            )}
            {hoverSpot && <p className="mt-0.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#F6A160]">{t("Klicken: Aufgabe ansehen", "Click: view task")}</p>}
            {hover?.movable && mode === "design" && <p className="mt-0.5 text-[0.72rem] text-white/65">{t("Klicken zum Auswählen", "Click to select")}</p>}
          </div>
        )}
      </div>

      {/* Wortkarte nach Klick */}
      {word && (
        <div data-sr-hud className={`${PANEL} absolute z-20 w-64 p-4`} style={{ left: Math.min(word.x + 12, (typeof window !== "undefined" ? window.innerWidth : 1200) - 280), top: Math.max(12, word.y - 120) }}>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-[#C65220]/80">{t("Wort im Raum", "Word in the room")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-[-0.02em]">{VOCAB[word.key][lang]}</p>
          <p className="text-sm text-[#6B3B24]">{VOCAB[word.key][lang === locale ? (locale === "de" ? "en" : "de") : locale]}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => speak(VOCAB[word.key][lang], lang)} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
              {t("Anhören", "Listen")}
            </button>
            <button type="button" onClick={() => setWord(null)} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
              {t("Schließen", "Close")}
            </button>
          </div>
        </div>
      )}

      {/* Kopfzeile */}
      <div data-sr-hud className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4">
        <div className={`${PANEL} pointer-events-auto flex items-center gap-3 py-2 pl-2 pr-4`}>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F26A21] text-lg font-bold text-white">{room.letter}</span>
          <div className="min-w-0">
            <p className="whitespace-nowrap text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">Situation Room</p>
            <p className="max-w-[16rem] truncate text-[0.98rem] font-semibold leading-tight">{t(room.title.de, room.title.en)}</p>
          </div>
          <div className="ml-2 hidden items-center gap-1 border-l border-[#1C120C]/10 pl-3 md:flex" role="group" aria-label={t("Raum wechseln", "Switch room")}>
            {ROOMS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onSwitch(r.id)}
                aria-current={r.id === roomId}
                title={t(r.title.de, r.title.en)}
                className={`h-7 w-7 rounded-lg text-[0.78rem] font-bold transition-colors ${r.id === roomId ? "bg-[#1C120C] text-white" : "text-[#1C120C]/60 hover:bg-[#1C120C]/8"}`}
              >
                {r.letter}
              </button>
            ))}
          </div>
        </div>

        <div className={`${PANEL} pointer-events-auto flex items-center gap-1 p-1.5`} role="tablist" aria-label={t("Modus", "Mode")}>
          {(
            [
              ["explore", t("Erkunden", "Explore")],
              ["project", t("Projekt", "Project")],
              ["design", t("Gestalten", "Design")],
            ] as [Mode, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                if (m === "design" && !unlocked) {
                  setMode("project");
                  return;
                }
                setMode(m);
                if (inspecting) leaveInspect();
              }}
              className={`${CHIP} flex items-center gap-1.5 ${mode === m ? "bg-[#1C120C] text-white" : "text-[#1C120C]/70 hover:bg-[#1C120C]/6"}`}
            >
              {label}
              {m === "design" && !unlocked && <LockIcon />}
              {m === "project" && <span className={`rounded-full px-1.5 text-[0.7rem] ${mode === m ? "bg-white/15" : "bg-[#F26A21]/12 text-[#C65220]"}`}>{approvedCount}/4</span>}
            </button>
          ))}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className={`${PANEL} flex items-center gap-1 p-1.5`} role="group" aria-label={t("Wörter im Raum in", "Words in the room in")}>
            <span className="hidden px-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[#1C120C]/45 xl:inline">{t("Wörter", "Words")}</span>
            {TARGET_LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setTargetLang(l.id)}
                aria-pressed={lang === l.id}
                title={t(l.de, l.en)}
                className={`${CHIP} px-2.5 uppercase ${lang === l.id ? "bg-[#F26A21] text-white" : "text-[#1C120C]/60 hover:bg-[#1C120C]/6"}`}
              >
                {l.id}
              </button>
            ))}
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={t("Zurück zur Seite", "Back to the page")} className={`${PANEL} flex h-12 items-center gap-2 whitespace-nowrap px-4 text-sm font-semibold hover:bg-white`}>
            <span aria-hidden="true" className="text-lg leading-none">×</span>
            <span className="hidden xl:inline">{t("Zurück zur Seite", "Back to the page")}</span>
          </button>
        </div>
      </div>

      {/* Projekt */}
      {mode === "project" && (
        <aside data-sr-hud className={`${PANEL} absolute bottom-4 left-4 top-24 flex w-[25rem] flex-col overflow-hidden`}>
          <div className="overflow-y-auto p-5">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Projektauftrag", "Project brief")}</p>
            <p className="mt-2 font-serif text-[1.08rem] leading-[1.45] text-[#3A2216]">{t(room.brief.de, room.brief.en)}</p>
            <div className="mt-4 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1C120C]/8">
                <div className="h-full rounded-full bg-[#F26A21] transition-[width] duration-500" style={{ width: `${(approvedCount / room.tasks.length) * 100}%` }} />
              </div>
              <span className="text-xs font-semibold text-[#1C120C]/60">
                {approvedCount}/{room.tasks.length} {t("bestanden", "passed")}
              </span>
            </div>
            <ol className="mt-5 space-y-3">
              {room.tasks.map((task, i) => (
                <TaskCard key={task.id} index={i} task={task} status={tasks[task.id] ?? "open"} tutor={tutor} onGrade={grade} onShow={() => engineRef.current?.inspect(task.spot)} />
              ))}
            </ol>
            {unlocked ? (
              <div className="mt-5 rounded-xl bg-[#1C120C] p-4 text-white">
                <p className="font-semibold">{t("Freigeschaltet. Der Raum gehört dir.", "Unlocked. The room is yours.")}</p>
                <button type="button" onClick={() => setMode("design")} className={`${CHIP} mt-3 bg-[#F26A21] text-white hover:bg-[#ff7a33]`}>
                  {t("Jetzt gestalten", "Design it now")}
                </button>
              </div>
            ) : (
              <p className="mt-5 flex gap-2 text-[0.84rem] leading-5 text-[#6B3B24]">
                <LockIcon />
                {t("Gestalten wird frei, sobald dein Tutor alle vier Aufgaben als bestanden bewertet hat.", "Design unlocks as soon as your tutor has marked all four tasks as passed.")}
              </p>
            )}
          </div>
          <div className="mt-auto border-t border-[#1C120C]/8 bg-[#FFF8F0]/80 p-4">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
              <span>
                {t("Tutor-Ansicht", "Tutor view")} <span className="font-normal text-[#1C120C]/50">(Demo)</span>
              </span>
              <input type="checkbox" checked={tutor} onChange={(e) => setTutor(e.target.checked)} className="h-5 w-5 accent-[#F26A21]" />
            </label>
            <p className="mt-1 text-[0.78rem] leading-5 text-[#1C120C]/55">
              {t("Im Unterricht bewertet dein Tutor jede Abgabe. Hier kannst du es ausprobieren.", "In class, your tutor assesses every submission. Here you can try it out.")}
            </p>
            {tutor && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={gradeAll} className={`${CHIP} bg-[#1C120C] text-white hover:bg-[#3A2216]`}>
                  {t("Alle als bestanden bewerten", "Mark all as passed")}
                </button>
                <button type="button" onClick={() => resetProgress(roomId)} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
                  {t("Zurücksetzen", "Reset")}
                </button>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Inspektion */}
      {inspectSpot && (
        <aside data-sr-hud className={`${PANEL} absolute bottom-4 right-4 top-24 flex w-[24rem] flex-col overflow-hidden`}>
          <div className="overflow-y-auto p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">
                {t("Objekt", "Object")} {spotIndex + 1} / {room.spots.length}
              </p>
              <button type="button" onClick={leaveInspect} className="-mr-2 -mt-2 rounded-full px-2 text-xl leading-none text-[#1C120C]/50 hover:text-[#1C120C]" aria-label={t("Schließen", "Close")}>
                ×
              </button>
            </div>
            <h3 className="mt-2 text-[1.45rem] font-semibold leading-tight tracking-[-0.03em]">{t(inspectSpot.title.de, inspectSpot.title.en)}</h3>
            <p className="mt-2 text-[0.95rem] leading-6 text-[#4A2A18]">{t(inspectSpot.text.de, inspectSpot.text.en)}</p>
            <button type="button" onClick={() => speak(VOCAB[inspectSpot.vocab][lang], lang)} className="mt-3 flex items-center gap-2 rounded-xl bg-[#1C120C]/5 px-3 py-2 text-left hover:bg-[#1C120C]/10">
              <SpeakerIcon />
              <span className="text-[0.95rem] font-semibold">{VOCAB[inspectSpot.vocab][lang]}</span>
              <span className="text-xs text-[#1C120C]/50">{VOCAB[inspectSpot.vocab][lang === locale ? (locale === "de" ? "en" : "de") : locale]}</span>
            </button>
            {inspectTask && (
              <div className="mt-5">
                <TaskCard index={room.tasks.indexOf(inspectTask)} task={inspectTask} status={tasks[inspectTask.id] ?? "open"} tutor={tutor} onGrade={grade} expanded />
              </div>
            )}
          </div>
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#1C120C]/8 bg-[#FFF8F0]/80 p-4">
            <button type="button" onClick={() => setMode("project")} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
              {t("Alle Aufgaben", "All tasks")}
            </button>
            <button type="button" onClick={nextSpot} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
              {t("Nächstes Objekt", "Next object")} →
            </button>
          </div>
        </aside>
      )}

      {/* Gestalten */}
      {mode === "design" && unlocked && !inspectSpot && (
        <DesignPanel
          roomId={roomId}
          look={look}
          selected={selected}
          onRotate={(d) => engineRef.current?.rotateSelected(d)}
          onRemove={() => engineRef.current?.removeSelected()}
          onAdd={(k) => engineRef.current?.addItem(k)}
        />
      )}

      {/* Freischaltung */}
      {celebrate === roomId && (
        <div data-sr-hud className="pointer-events-none absolute inset-x-0 top-24 flex justify-center">
          <div className={`${PANEL} pointer-events-auto flex items-center gap-4 px-5 py-4`}>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F26A21] text-lg text-white">✓</span>
            <div>
              <p className="font-semibold">{t("Alle Aufgaben bestanden – der Raum ist freigeschaltet.", "All tasks passed – the room is unlocked.")}</p>
              <p className="text-sm text-[#6B3B24]">{t("Wände, Boden, Licht, Bilder, Möbel: jetzt gehört er dir.", "Walls, floor, light, pictures, furniture: now it’s yours.")}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCelebrate(null);
                setMode("design");
              }}
              className={`${CHIP} bg-[#1C120C] text-white`}
            >
              {t("Gestalten", "Design")}
            </button>
          </div>
        </div>
      )}

      {/* Grundriss */}
      {plan && ready && (
        <MiniMap plan={plan} playerRef={playerRef} spots={room.spots.map((s) => s.id)} approved={room.tasks.filter((x) => tasks[x.id] === "approved").map((x) => x.spot)} onTeleport={(x, z) => engineRef.current?.teleport(x, z)} onSpot={(id) => engineRef.current?.inspect(id)} hidden={mode === "project"} />
      )}

      {/* Bedienhinweis und Rundgang */}
      {ready && !inspectSpot && mode === "explore" && (
        <div data-sr-hud className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
          <div className={`${PANEL} pointer-events-auto flex items-center gap-4 py-2 pl-4 pr-2 transition-opacity duration-500 ${hint ? "opacity-100" : "opacity-90"}`}>
            <p className="text-[0.82rem] text-[#1C120C]/70">
              {hint
                ? t("Ziehen: umsehen · Klick auf den Boden: gehen · W A S D · Mausrad: zoomen · Objekte anklicken: Wort und Aufgabe", "Drag: look around · Click the floor: walk · W A S D · Wheel: zoom · Click objects: word and task")
                : t("Jedes Objekt trägt sein Wort – überfahren oder anklicken.", "Every object carries its word – hover or click it.")}
            </p>
            <button type="button" onClick={startTour} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
              {t("Rundgang", "Guided tour")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TaskCard({ index, task, status, tutor, onGrade, onShow, expanded }: { index: number; task: RoomTask; status: TaskStatus; tutor: boolean; onGrade: (taskId: string, status: TaskStatus) => void; onShow?: () => void; expanded?: boolean }) {
  const t = useT();
  const skill = SKILLS[task.skill];
  const label: Record<TaskStatus, [string, string, string]> = {
    open: ["Offen", "Open", "bg-[#1C120C]/6 text-[#1C120C]/60"],
    submitted: ["Abgegeben – wartet auf Tutor", "Submitted – awaiting tutor", "bg-[#F6A160]/25 text-[#8F3A1F]"],
    revise: ["Überarbeiten", "Revise", "bg-[#C65220]/12 text-[#C65220]"],
    approved: ["Bestanden", "Passed", "bg-[#1C120C] text-[#F6A160]"],
  };
  const [de, en, cls] = label[status];
  return (
    <li className={`list-none rounded-xl border p-4 ${status === "approved" ? "border-[#1C120C]/10 bg-white/70" : "border-[#1C120C]/10 bg-white"}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#C65220]/80">
          {t("Aufgabe", "Task")} {index + 1} · {t(skill.label.de, skill.label.en)}
        </p>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.68rem] font-semibold ${cls}`}>{t(de, en)}</span>
      </div>
      <p className="mt-1.5 font-semibold leading-snug">{t(task.title.de, task.title.en)}</p>
      <p className="mt-1 text-[0.88rem] leading-[1.45] text-[#4A2A18]">{t(task.body.de, task.body.en)}</p>
      {expanded && <p className="mt-2 text-[0.8rem] leading-5 text-[#1C120C]/55">{t(skill.why.de, skill.why.en)}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {onShow && (
          <button type="button" onClick={onShow} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
            {t("Im Raum zeigen", "Show in room")}
          </button>
        )}
        {!tutor && (status === "open" || status === "revise") && (
          <button type="button" onClick={() => onGrade(task.id, "submitted")} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
            {t("Abgeben", "Submit")}
          </button>
        )}
        {tutor && status !== "approved" && (
          <>
            <button type="button" onClick={() => onGrade(task.id, "approved")} className={`${CHIP} bg-[#1C120C] text-white hover:bg-[#3A2216]`}>
              {t("Bestanden", "Passed")}
            </button>
            {status === "submitted" && (
              <button type="button" onClick={() => onGrade(task.id, "revise")} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
                {t("Überarbeiten", "Revise")}
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

function DesignPanel({ roomId, look, selected, onRotate, onRemove, onAdd }: { roomId: RoomId; look: ReturnType<typeof lookOf>; selected: string | null; onRotate: (deg: number) => void; onRemove: () => void; onAdd: (k: CatalogKind) => void }) {
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [arts, setArts] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    import("@/lib/situation-rooms/engine/textures").then((m) => {
      if (!alive) return;
      const out: string[] = [];
      for (let i = 0; i < m.ART_STYLES; i++) {
        const tex = m.artwork(i, 120, 150);
        out.push((tex.image as HTMLCanvasElement).toDataURL());
        tex.dispose();
      }
      setArts(out);
    });
    return () => {
      alive = false;
    };
  }, []);

  const upload = (file: File) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      updateLook(roomId, { artData: c.toDataURL("image/jpeg", 0.85), art: null });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <aside data-sr-hud className={`${PANEL} absolute bottom-4 right-4 top-24 flex w-[22rem] flex-col overflow-hidden`}>
      <div className="space-y-6 overflow-y-auto p-5">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Dein Raum", "Your room")}</p>
          <input
            type="text"
            maxLength={32}
            value={look.name}
            placeholder={t("Name des Raums", "Name of the room")}
            onChange={(e) => updateLook(roomId, { name: e.target.value })}
            className="mt-2 w-full rounded-xl border border-[#1C120C]/12 bg-white px-3 py-2 text-[0.95rem] font-semibold outline-none focus:border-[#F26A21]"
          />
        </div>
        <Section title={t("Wände", "Walls")}>
          <Swatches colors={WALLS} value={look.wall} onPick={(c) => updateLook(roomId, { wall: c })} onReset={() => updateLook(roomId, { wall: null })} />
        </Section>
        <Section title={t("Akzent", "Accent")}>
          <Swatches colors={ACCENTS} value={look.accent} onPick={(c) => updateLook(roomId, { accent: c })} onReset={() => updateLook(roomId, { accent: null })} />
        </Section>
        <Section title={t("Boden", "Floor")}>
          <div className="grid grid-cols-5 gap-2">
            {FLOORS.map((f) => (
              <button key={f.id} type="button" onClick={() => updateLook(roomId, { floor: f.id })} aria-pressed={look.floor === f.id} className="group text-center">
                <span className={`block h-10 rounded-lg ring-2 ring-offset-2 ring-offset-[#FFFBF6] transition ${look.floor === f.id ? "ring-[#F26A21]" : "ring-transparent group-hover:ring-[#1C120C]/15"}`} style={{ background: f.swatch }} />
                <span className="mt-1 block truncate text-[0.68rem] font-semibold text-[#1C120C]/65">{t(f.de, f.en)}</span>
              </button>
            ))}
          </div>
        </Section>
        <Section title={t("Licht", "Light")}>
          <div className="grid grid-cols-4 gap-2">
            {LIGHTS.map((l) => (
              <button key={l.id} type="button" onClick={() => updateLook(roomId, { light: l.id })} aria-pressed={look.light === l.id} className={`${CHIP} ${look.light === l.id ? "bg-[#1C120C] text-white" : "bg-[#1C120C]/6 hover:bg-[#1C120C]/12"}`}>
                {t(l.de, l.en)}
              </button>
            ))}
          </div>
        </Section>
        <Section title={t("Hauptbild", "Main picture")}>
          <div className="grid grid-cols-4 gap-2">
            {arts.map((src, i) => (
              <button key={i} type="button" onClick={() => updateLook(roomId, { art: i, artData: null })} aria-pressed={look.art === i && !look.artData} className={`overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-[#FFFBF6] ${look.art === i && !look.artData ? "ring-[#F26A21]" : "ring-transparent hover:ring-[#1C120C]/15"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="block aspect-[4/5] w-full object-cover" />
              </button>
            ))}
            <button type="button" onClick={() => fileRef.current?.click()} className="flex aspect-[4/5] flex-col items-center justify-center rounded-md border border-dashed border-[#1C120C]/25 text-[0.68rem] font-semibold text-[#1C120C]/60 hover:border-[#F26A21] hover:text-[#C65220]">
              <span className="text-lg leading-none">+</span>
              {t("Eigenes", "Own")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
          </div>
        </Section>
        <Section title={t("Möbel", "Furniture")}>
          {selected ? (
            <div className="rounded-xl bg-[#1C120C]/5 p-3">
              <p className="text-[0.82rem] text-[#1C120C]/70">{t("Ziehen zum Verschieben. Drehen mit Q / E.", "Drag to move. Rotate with Q / E.")}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => onRotate(-15)} className={`${CHIP} bg-white hover:bg-[#FFF1E6]`}>
                  ⟲ 15°
                </button>
                <button type="button" onClick={() => onRotate(15)} className={`${CHIP} bg-white hover:bg-[#FFF1E6]`}>
                  ⟳ 15°
                </button>
                <button type="button" onClick={onRemove} className={`${CHIP} bg-white text-[#C65220] hover:bg-[#FFF1E6]`}>
                  {t("Entfernen", "Remove")}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-[0.82rem] leading-5 text-[#1C120C]/60">{t("Klicke ein Möbelstück im Raum an, um es zu verschieben, zu drehen oder zu entfernen.", "Click a piece of furniture in the room to move, rotate or remove it.")}</p>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {CATALOG.map((c) => (
              <button key={c.kind} type="button" onClick={() => onAdd(c.kind)} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
                + {t(c.de, c.en)}
              </button>
            ))}
          </div>
        </Section>
      </div>
      <div className="mt-auto border-t border-[#1C120C]/8 bg-[#FFF8F0]/80 p-4">
        <button type="button" onClick={() => resetLook(roomId)} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
          {t("Alles zurücksetzen", "Reset everything")}
        </button>
      </div>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#1C120C]/45">{title}</p>
      {children}
    </div>
  );
}

function Swatches({ colors, value, onPick, onReset }: { colors: string[]; value: string | null; onPick: (c: string) => void; onReset: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {colors.map((c) => (
        <button key={c} type="button" onClick={() => onPick(c)} aria-label={c} aria-pressed={value === c} className={`h-8 w-8 rounded-full ring-2 ring-offset-2 ring-offset-[#FFFBF6] ${value === c ? "ring-[#F26A21]" : "ring-[#1C120C]/10 hover:ring-[#1C120C]/25"}`} style={{ background: c }} />
      ))}
      <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-full ring-2 ring-[#1C120C]/10 ring-offset-2 ring-offset-[#FFFBF6]" title={t("Freie Farbe", "Any colour")} style={{ background: "conic-gradient(#F26A21,#f6d365,#6f8a5c,#3A6EA5,#8f6a9a,#F26A21)" }}>
        <input type="color" value={value ?? "#ffffff"} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <button type="button" onClick={onReset} className="ml-1 text-[0.75rem] font-semibold text-[#1C120C]/50 underline-offset-2 hover:underline">
        {t("Original", "Original")}
      </button>
    </div>
  );
}

function MiniMap({ plan, playerRef, spots, approved, onTeleport, onSpot, hidden }: { plan: PlanData; playerRef: React.RefObject<SVGGElement | null>; spots: string[]; approved: string[]; onTeleport: (x: number, z: number) => void; onSpot: (id: string) => void; hidden: boolean }) {
  const t = useT();
  const svgRef = useRef<SVGSVGElement>(null);
  const pad = 0.6;
  const vb = `${-plan.w / 2 - pad} ${-plan.d / 2 - pad} ${plan.w + pad * 2} ${plan.d + pad * 2}`;
  const width = 220;
  const height = (width * (plan.d + pad * 2)) / (plan.w + pad * 2);
  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = svg.getScreenCTM();
    if (!m) return;
    const p = pt.matrixTransform(m.inverse());
    onTeleport(p.x, p.y);
  };
  return (
    <div data-sr-hud className={`${PANEL} absolute bottom-4 left-4 p-3 transition-opacity duration-300 [@media(max-height:620px)]:hidden ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}>
      <p className="mb-1.5 flex items-center justify-between text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-[#1C120C]/45">
        {t("Grundriss", "Floor plan")}
        <span className="normal-case tracking-normal text-[#1C120C]/35">{t("Klick: hingehen", "Click: go there")}</span>
      </p>
      <svg ref={svgRef} viewBox={vb} width={width} height={height} onClick={click} className="block cursor-crosshair" role="img" aria-label={t("Grundriss des Raums", "Floor plan of the room")}>
        <defs>
          <pattern id="sr-hatch" width="0.35" height="0.35" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="0.35" stroke={INK} strokeOpacity="0.18" strokeWidth="0.06" />
          </pattern>
        </defs>
        <rect x={-plan.w / 2} y={-plan.d / 2} width={plan.w} height={plan.d} fill="#FFFDF9" stroke={INK} strokeWidth="0.22" />
        {plan.rects.map((r, i) => (
          <rect key={i} x={r.x0} y={r.z0} width={r.x1 - r.x0} height={r.z1 - r.z0} fill={r.kind === "gallery" ? "url(#sr-hatch)" : r.kind === "stair" ? "#1C120C14" : "#F26A2118"} stroke={INK} strokeOpacity="0.35" strokeWidth="0.06" strokeDasharray={r.kind === "gallery" ? "0.3 0.2" : undefined} />
        ))}
        {plan.items.map((it, i) => (
          <rect
            key={i}
            x={-it.w / 2}
            y={-it.d / 2}
            width={it.w}
            height={it.d}
            transform={`translate(${it.x} ${it.z}) rotate(${(-it.rot * 180) / Math.PI})`}
            fill={it.level === 1 ? "none" : "#1C120C12"}
            stroke={INK}
            strokeOpacity={it.level === 1 ? 0.3 : 0.45}
            strokeWidth="0.05"
            strokeDasharray={it.level === 1 ? "0.15 0.12" : undefined}
          />
        ))}
        {plan.spots
          .filter((s) => spots.includes(s.id))
          .map((s) => {
            const i = spots.indexOf(s.id);
            const done = approved.includes(s.id);
            return (
              <g
                key={s.id}
                transform={`translate(${s.x} ${s.z})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSpot(s.id);
                }}
              >
                <circle r="0.42" fill={done ? INK : "#F26A21"} />
                <text y="0.16" textAnchor="middle" fontSize="0.48" fontWeight="700" fill="#fff">
                  {done ? "✓" : i + 1}
                </text>
              </g>
            );
          })}
        <g ref={playerRef}>
          <path d="M0 -0.75 L0.42 0.4 L0 0.15 L-0.42 0.4 Z" fill={INK} />
          <path d="M0 0 L-1.6 -2.6 A3 3 0 0 1 1.6 -2.6 Z" fill="#F26A21" fillOpacity="0.16" />
        </g>
      </svg>
    </div>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" opacity="0.85" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-[#F26A21]" aria-hidden="true">
      <path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor" />
      <path d="M13 7.2a4 4 0 0 1 0 5.6M15.2 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
