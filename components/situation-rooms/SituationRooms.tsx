"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { ROOMS, SKILLS, type RoomId } from "@/lib/situation-rooms/rooms";
import { isUnlocked, tasksOf, useSituationState } from "@/lib/situation-rooms/store";
import { posterSrc } from "./posters";
import { fluid } from "@/lib/fluid";

/**
 * Situation Rooms auf der Startseite: Raumwahl (A–F) mit gestochen scharfem Vorschaubild, darunter
 * der Ablauf in drei Schritten. „Ausprobieren – Raum betreten“ öffnet den begehbaren Raum im Vollbild; die
 * 3D-Engine wird erst geladen, wenn die Sektion in die Nähe kommt (im Leerlauf vorgeladen, ebenso
 * Lenguini für den ersten Raum – er wird in einem Worker gerechnet).
 */
const RoomViewer = dynamic(() => import("./RoomViewer"), { ssr: false });

/** Raum, den die Seite zuerst zeigt: die politische Verhandlung */
const START_ROOM: RoomId = "frieden";
/** So lange steht jedes große Bild, bis das nächste kommt (sechs Räume in 30 Sekunden) */
const SLIDE_MS = 5000;

export function SituationRooms() {
  const t = useT();
  const { locale } = useLocale();
  const state = useSituationState();
  const [active, setActive] = useState<RoomId>(START_ROOM);
  const [open, setOpen] = useState<RoomId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<RoomId>(START_ROOM);
  const warm = useRef(false);
  const room = ROOMS.find((r) => r.id === active) ?? ROOMS[0];

  // Bilderwechsel: läuft, solange die Bühne sichtbar ist; wer selbst wählt oder pausiert, hält ihn an
  const stageRef = useRef<HTMLDivElement>(null);
  const [auto, setAuto] = useState(true);
  const [inView, setInView] = useState(false);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!auto || !inView || hold || open || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setActive((a) => ROOMS[(ROOMS.findIndex((x) => x.id === a) + 1) % ROOMS.length].id), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [active, auto, inView, hold, open]);
  const pick = (id: RoomId) => {
    setAuto(false);
    setActive(id);
  };
  const enter = (id: RoomId) => {
    pick(id);
    setOpen(id);
  };

  // Fernsicht des selbst gewählten Raums vorab laden – nicht bei jedem Bilderwechsel
  useEffect(() => {
    activeRef.current = active;
    if (warm.current && (!auto || hold)) void import("@/lib/situation-rooms/engine/backdrop-urls").then((m) => m.prefetchBackdropFor(active));
  }, [active, auto, hold]);

  // Engine und Oberfläche im Leerlauf vorladen, sobald die Sektion naht
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let done = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || done) return;
        done = true;
        warm.current = true;
        io.disconnect();
        const load = () => {
          void import("@/lib/situation-rooms/engine/backdrop-urls").then((m) => m.prefetchBackdropFor(activeRef.current));
          void import("@/lib/situation-rooms/engine");
          void import("./RoomViewer");
          void import("@/lib/situation-rooms/engine/tiger").then((m) => m.prewarmTiger([{ pose: "stand" }]));
        };
        if (window.requestIdleCallback) window.requestIdleCallback(load, { timeout: 3000 });
        else window.setTimeout(load, 1200);
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const progress = (id: RoomId) => {
    const r = ROOMS.find((x) => x.id === id)!;
    const tk = tasksOf(state, id);
    return r.tasks.filter((x) => tk[x.id] === "approved").length;
  };

  return (
    <div ref={rootRef}>
      <p className="mt-7 max-w-2xl font-serif text-xl leading-[1.45] tracking-[-0.02em] text-[#4A2A18] sm:text-2xl sm:leading-[1.4]">
        {t(
          "Projekte, die sich in der Zielsprache der Lernenden an eigenen Interessen und Stärken orientieren",
          "Projects in the learners’ target language, built around their own interests and strengths",
        )}
      </p>

      <div className="mt-10 sm:mt-12">
        {/* Bühne */}
        <div ref={stageRef} className="group relative aspect-[4/5] w-full overflow-hidden rounded-[1.75rem] sm:aspect-[16/10] md:aspect-[16/9] bg-[#EFE6D8] shadow-[0_30px_80px_rgba(86,34,18,0.18)] ring-1 ring-[#1C120C]/8">
          {ROOMS.map((r) => (
            <Image
              key={r.id}
              src={posterSrc(r.id, locale)}
              alt={t(`Situation Room ${r.letter}: ${r.place.de}`, `Situation Room ${r.letter}: ${r.place.en}`)}
              fill
              sizes={fluid(1232)}
              quality={90}
              className={`object-cover transition-[opacity,transform] duration-700 ease-out motion-safe:group-hover:scale-[1.015] ${r.id === active ? "opacity-100" : "opacity-0"}`}
            />
          ))}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-full bg-gradient-to-t from-[#1C120C]/88 via-[#1C120C]/55 to-[#1C120C]/5 lg:h-2/3 lg:from-[#1C120C]/78 lg:via-[#1C120C]/28 lg:to-transparent" />
          <button
            type="button"
            onClick={() => setAuto((a) => !a)}
            aria-label={auto ? t("Bilderwechsel anhalten", "Pause slideshow") : t("Bilderwechsel starten", "Play slideshow")}
            className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#1C120C]/35 text-white backdrop-blur transition hover:bg-[#1C120C]/55 motion-reduce:hidden sm:right-5 sm:top-5"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 fill-current">
              {auto ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="M5 2.5v11l8-5.5z" />}
            </svg>
          </button>
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-5 p-5 text-white sm:flex-row sm:items-end sm:justify-between sm:p-9">
            <div className="max-w-xl">
              <p className="flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#FFB27A] [text-shadow:0_1px_10px_rgba(28,18,12,0.55)]">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F26A21] text-base tracking-normal text-white">{room.letter}</span>
                {t(room.place.de, room.place.en)}
              </p>
              <h3 className="mt-3 text-3xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[2.6rem]">{t(room.title.de, room.title.en)}</h3>
              <p className="mt-2 text-[1.02rem] leading-[1.5] text-white/80">{t(room.teaser.de, room.teaser.en)}</p>
              <p className="mt-3 flex flex-wrap gap-2 text-[0.78rem] font-semibold">
                {Array.from(new Set(room.tasks.map((x) => x.skill))).map((s) => (
                  <span key={s} className="rounded-full bg-white/12 px-3 py-1 backdrop-blur">
                    {t(SKILLS[s].label.de, SKILLS[s].label.en)}
                  </span>
                ))}
                {isUnlocked(state, room.id) ? (
                  <span className="rounded-full bg-[#F26A21] px-3 py-1">{t("Freigeschaltet", "Unlocked")}</span>
                ) : progress(room.id) > 0 ? (
                  <span className="rounded-full bg-white/12 px-3 py-1 backdrop-blur">
                    {progress(room.id)}/4 {t("bestanden", "passed")}
                  </span>
                ) : null}
              </p>
            </div>
            <button
              type="button"
              onClick={() => enter(room.id)}
              onPointerEnter={() => setHold(true)}
              onPointerLeave={() => setHold(false)}
              onFocus={() => setHold(true)}
              onBlur={() => setHold(false)}
              className="inline-flex shrink-0 items-center gap-3 self-start rounded-full bg-white px-6 py-3.5 text-[1rem] font-semibold text-[#1C120C] shadow-[0_14px_34px_rgba(0,0,0,0.25)] transition hover:bg-[#FFF1E6] sm:self-auto"
            >
              {t("Ausprobieren – Raum betreten", "Try it – enter the room")}
              <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F26A21] text-white">
                →
              </span>
            </button>
          </div>
        </div>

        {/* Raumwahl */}
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6" role="tablist" aria-label={t("Situation Room wählen", "Choose a Situation Room")}>
          {ROOMS.map((r) => (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={r.id === active}
              onClick={() => pick(r.id)}
              onDoubleClick={() => enter(r.id)}
              className={`group relative overflow-hidden rounded-2xl text-left ring-1 transition ${r.id === active ? "ring-2 ring-[#F26A21]" : "ring-[#1C120C]/10 hover:ring-[#1C120C]/25"}`}
            >
              <span className="relative block aspect-[16/10] w-full bg-[#EFE6D8]">
                <Image src={posterSrc(r.id, locale)} alt="" fill sizes={fluid(200)} quality={90} className={`object-cover transition duration-500 ${r.id === active ? "" : "opacity-80 saturate-[0.7] group-hover:opacity-100 group-hover:saturate-100"}`} />
              </span>
              <span className="flex min-h-[3.25rem] items-center gap-2 bg-[#FFFBF6] px-2.5 py-2 sm:px-3">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[0.75rem] font-bold ${r.id === active ? "bg-[#F26A21] text-white" : "bg-[#1C120C]/8 text-[#1C120C]/70"}`}>{r.letter}</span>
                <span className="line-clamp-2 hyphens-auto text-[0.82rem] font-semibold leading-tight text-[#1C120C] [overflow-wrap:anywhere]">{t(r.title.de, r.title.en)}</span>
              </span>
            </button>
          ))}
        </div>

        {/* Ablauf */}
        <ol className="mt-14 grid gap-8 border-t border-[#1C120C]/12 pt-8 sm:grid-cols-3">
          {[
            [
              t("Erkundung", "Exploration"),
              t("Situation Rooms liefern Inspiration für die Anwendung von Sprache in Projekten", "Situation Rooms provide inspiration for using language in projects"),
            ],
            [
              t("Angeleitete Bearbeitung", "Guided work"),
              t("Kontextrelevante Projekte, die Problemlösen und Kreativität in den Mittelpunkt stellen", "Context-relevant projects that put problem solving and creativity at the centre"),
            ],
            [
              t("Konstruktion", "Construction"),
              t(
                "Freie Gestaltung von Situation Rooms, um weiterführende Sprachanwendung in der Lebenswelt des Lernenden zu unterstützen",
                "Freely designing Situation Rooms to support further use of the language in the learner’s own world",
              ),
            ],
          ].map(([title, body], i) => (
            <li key={title} className="list-none">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">0{i + 1}</p>
              <p className="mt-2 text-xl font-semibold tracking-[-0.02em] text-[#1C120C]">{title}</p>
              <p className="mt-2 text-[0.98rem] leading-[1.6] text-[#4A2A18]/85">{body}</p>
            </li>
          ))}
        </ol>
      </div>

      {open && <RoomViewer roomId={open} onClose={() => setOpen(null)} onSwitch={(id) => { setOpen(id); setActive(id); }} />}
    </div>
  );
}
