"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { ROOMS, type RoomId } from "@/lib/situation-rooms/rooms";
import { usePrefersReducedMotion } from "@/lib/motion";
import { ROOM_EVENT } from "@/lib/startseite";
import { posterSrc } from "./posters";
import { fluid } from "@/lib/fluid";
import { TITEL } from "@/components/titel";

/**
 * Situation Rooms auf der Startseite: Raumwahl (nur die Titel) mit gestochen scharfem Vorschaubild, darunter
 * der Ablauf in drei Schritten. „Erkunden“ öffnet den begehbaren Raum im Vollbild; die
 * 3D-Engine wird erst geladen, wenn die Sektion in die Nähe kommt (im Leerlauf vorgeladen, ebenso
 * Lenguini für den ersten Raum – er wird in einem Worker gerechnet).
 */
const RoomViewer = dynamic(() => import("./RoomViewer"), { ssr: false });

/** Raum, den die Seite zuerst zeigt: der erste Raum (A) */
const START_ROOM: RoomId = ROOMS[0].id;
/** So lange steht jedes große Bild, bis das nächste kommt (sechs Räume in 30 Sekunden) */
const SLIDE_MS = 5000;

export function SituationRooms() {
  const t = useT();
  const { locale } = useLocale();
  const [active, setActive] = useState<RoomId>(START_ROOM);
  const [open, setOpen] = useState<RoomId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<RoomId>(START_ROOM);
  const warm = useRef(false);
  const room = ROOMS.find((r) => r.id === active) ?? ROOMS[0];

  // Bilderwechsel: läuft, solange die Bühne sichtbar ist; wer selbst wählt oder pausiert, hält ihn an
  const stageRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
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
    if (!auto || !inView || hold || open || reduced) return;
    const id = window.setTimeout(() => setActive((a) => ROOMS[(ROOMS.findIndex((x) => x.id === a) + 1) % ROOMS.length].id), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [active, auto, inView, hold, open, reduced]);
  const pick = (id: RoomId) => {
    setAuto(false);
    setActive(id);
  };
  const enter = (id: RoomId) => {
    pick(id);
    setOpen(id);
  };

  // Aus der Collage am Seitenanfang gewählt
  useEffect(() => {
    const onRoom = (e: Event) => {
      setAuto(false);
      setActive((e as CustomEvent<RoomId>).detail);
    };
    window.addEventListener(ROOM_EVENT, onRoom);
    return () => window.removeEventListener(ROOM_EVENT, onRoom);
  }, []);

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

  return (
    <div ref={rootRef}>
      <div className="mt-8 sm:mt-10">
        {/* Bühne */}
        <div ref={stageRef} id="raeume" className="group relative scroll-mt-6 aspect-[4/5] w-full overflow-hidden rounded-[3px] sm:aspect-[16/10] md:aspect-[16/9] bg-[#EFE6D8] ring-1 ring-[#1C120C]/12">
          {ROOMS.map((r) => (
            <Image
              key={r.id}
              src={posterSrc(r.id, locale)}
              alt={t(`${r.title.de}: ${r.place.de}`, `${r.title.en}: ${r.place.en}`)}
              fill
              sizes={fluid(1232)}
              quality={90}
              className={`object-cover transition-[opacity,transform] duration-700 ease-out motion-safe:group-hover:scale-[1.015] ${r.id === active ? "opacity-100" : "opacity-0"}`}
            />
          ))}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#1C120C]/70 via-[#1C120C]/25 to-transparent" />
          <button
            type="button"
            onClick={() => setAuto((a) => !a)}
            aria-label={auto ? t("Bilderwechsel anhalten", "Pause slideshow") : t("Bilderwechsel starten", "Play slideshow")}
            className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-[2px] bg-[#1C120C]/45 text-white transition hover:bg-[#1C120C]/55 motion-reduce:hidden sm:right-5 sm:top-5"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 fill-current">
              {auto ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="M5 2.5v11l8-5.5z" />}
            </svg>
          </button>
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-5 p-5 text-white sm:flex-row sm:items-end sm:justify-between sm:p-9">
            <div className="max-w-xl">
              <h3 className={`text-3xl leading-[1.05] [text-shadow:0_1px_16px_rgba(28,18,12,0.6)] sm:text-[2.6rem] ${TITEL}`}>{t(room.title.de, room.title.en)}</h3>
            </div>
            <button
              type="button"
              onClick={() => enter(room.id)}
              onPointerEnter={() => setHold(true)}
              onPointerLeave={() => setHold(false)}
              onFocus={() => setHold(true)}
              onBlur={() => setHold(false)}
              className="inline-flex shrink-0 items-center gap-3 self-start rounded-[2px] bg-white px-6 py-3.5 text-[1rem] font-semibold text-[#1C120C] transition hover:bg-[#FFF1E6] sm:self-auto"
            >
              {t("Erkunden", "Explore")}
              <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-[2px] bg-[#F26A21] text-white">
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
              className={`group relative overflow-hidden rounded-[3px] text-left ring-1 transition ${r.id === active ? "ring-2 ring-[#F26A21]" : "ring-[#1C120C]/10 hover:ring-[#1C120C]/25"}`}
            >
              <span className="relative block aspect-[16/10] w-full bg-[#EFE6D8]">
                <Image src={posterSrc(r.id, locale)} alt="" fill sizes={fluid(200)} quality={90} className={`object-cover transition duration-500 ${r.id === active ? "" : "opacity-80 saturate-[0.7] group-hover:opacity-100 group-hover:saturate-100"}`} />
              </span>
              <span className="flex min-h-[3.25rem] items-center justify-center bg-[#FFFBF6] px-2.5 py-2 text-center sm:px-3">
                <span className={`line-clamp-2 hyphens-auto text-[1rem] leading-tight [overflow-wrap:anywhere] ${TITEL} ${r.id === active ? "text-[#C65220]" : "text-[#1C120C]"}`}>{t(r.title.de, r.title.en)}</span>
              </span>
            </button>
          ))}
        </div>

        {/* Ablauf */}
        <ol className="mt-14 grid gap-8 border-t border-[#1C120C]/12 pt-8 sm:grid-cols-3">
          {[
            [
              t("Konzept", "Concept"),
              t(
                "Situationsräume bieten eine immersive Umgebung, um Sprachbildung gezielt an eigenen Interessen und Stärken auszurichten",
                "Situation Rooms offer an immersive setting that aligns language learning with each learner’s own interests and strengths",
              ),
            ],
            [
              t("Projektbearbeitung", "Project work"),
              t(
                "Lernende arbeiten in der Zielsprache an Projekten ihrer Wahl – Tutoren schaffen Interaktion und begleiten den Lernprozess",
                "Learners work on projects of their choice in the target language – tutors create interaction and guide the learning process",
              ),
            ],
            [
              t("Evidenz", "Evidence"),
              t(
                "Situationsräume nutzen Feynman-Technik, situiertes Lernen und Active Recall, um den Lernerfolg zu maximieren",
                "Situation Rooms use the Feynman technique, situated learning and active recall to maximise learning success",
              ),
            ],
          ].map(([title, body], i) => (
            <li key={title} className="list-none">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">0{i + 1}</p>
              <p className={`mt-2 text-2xl text-[#1C120C] ${TITEL}`}>{title}</p>
              <p className="mt-2 text-[0.98rem] leading-[1.6] text-[#4A2A18]/85">{body}</p>
            </li>
          ))}
        </ol>
      </div>

      {open && <RoomViewer roomId={open} onClose={() => setOpen(null)} onSwitch={(id) => { setOpen(id); setActive(id); }} />}
    </div>
  );
}
