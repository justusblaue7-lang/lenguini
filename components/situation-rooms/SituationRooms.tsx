"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { ROOMS, SKILLS, type RoomId } from "@/lib/situation-rooms/rooms";
import { isUnlocked, tasksOf, useSituationState } from "@/lib/situation-rooms/store";
import { posterSrc } from "./posters";

/**
 * Situation Rooms auf der Startseite: Raumwahl (A–F) mit gestochen scharfem Vorschaubild, darunter
 * der Ablauf in drei Schritten. „Raum betreten“ öffnet den begehbaren Raum im Vollbild; die
 * 3D-Engine wird erst geladen, wenn die Sektion in die Nähe kommt (im Leerlauf vorgeladen, ebenso
 * Lenguini für den ersten Raum – er wird in einem Worker gerechnet).
 */
const RoomViewer = dynamic(() => import("./RoomViewer"), { ssr: false });


export function SituationRooms() {
  const t = useT();
  const { locale } = useLocale();
  const state = useSituationState();
  const [active, setActive] = useState<RoomId>("job");
  const [open, setOpen] = useState<RoomId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<RoomId>("job");
  const warm = useRef(false);
  const room = ROOMS.find((r) => r.id === active) ?? ROOMS[0];

  // Fernsicht des gewählten Raums vorab laden (nachdem die Sektion in Sicht war)
  useEffect(() => {
    activeRef.current = active;
    if (warm.current) void import("@/lib/situation-rooms/engine/backdrop-urls").then((m) => m.prefetchBackdropFor(active));
  }, [active]);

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
          void import("@/lib/situation-rooms/engine/tiger").then((m) => m.prewarmTiger([{ pose: "sit", seat: 0.44 }]));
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
          "Ein Situation Room verbindet räumliches und situatives Denken mit einem Projekt, das sich in der Lebenswelt des Lernenden abspielt.",
          "A Situation Room connects spatial and situational thinking with a project set in the learner’s own world.",
        )}
      </p>

      <div className="mt-10 sm:mt-12">
        {/* Bühne */}
        <div className="group relative aspect-[16/9] w-full overflow-hidden rounded-[1.75rem] bg-[#EFE6D8] shadow-[0_30px_80px_rgba(86,34,18,0.18)] ring-1 ring-[#1C120C]/8">
          {ROOMS.map((r) => (
            <Image
              key={r.id}
              src={posterSrc(r.id, locale)}
              alt={t(`Situation Room ${r.letter}: ${r.place.de}`, `Situation Room ${r.letter}: ${r.place.en}`)}
              fill
              sizes="(min-width: 1280px) 1216px, 100vw"
              className={`object-cover transition-[opacity,transform] duration-700 ease-out motion-safe:group-hover:scale-[1.015] ${r.id === active ? "opacity-100" : "opacity-0"}`}
            />
          ))}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#1C120C]/78 via-[#1C120C]/28 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-5 p-6 text-white sm:flex-row sm:items-end sm:justify-between sm:p-9">
            <div className="max-w-xl">
              <p className="flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#F6A160]">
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
              onClick={() => setOpen(room.id)}
              className="inline-flex shrink-0 items-center gap-3 self-start rounded-full bg-white px-6 py-3.5 text-[1rem] font-semibold text-[#1C120C] shadow-[0_14px_34px_rgba(0,0,0,0.25)] transition hover:bg-[#FFF1E6] sm:self-auto"
            >
              {t("Raum betreten", "Enter the room")}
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
              onClick={() => setActive(r.id)}
              onDoubleClick={() => setOpen(r.id)}
              className={`group relative overflow-hidden rounded-2xl text-left ring-1 transition ${r.id === active ? "ring-2 ring-[#F26A21]" : "ring-[#1C120C]/10 hover:ring-[#1C120C]/25"}`}
            >
              <span className="relative block aspect-[16/10] w-full bg-[#EFE6D8]">
                <Image src={posterSrc(r.id, locale)} alt="" fill sizes="(min-width: 1280px) 200px, 33vw" className={`object-cover transition duration-500 ${r.id === active ? "" : "opacity-80 saturate-[0.7] group-hover:opacity-100 group-hover:saturate-100"}`} />
              </span>
              <span className="flex items-center gap-2 bg-[#FFFBF6] px-3 py-2">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[0.75rem] font-bold ${r.id === active ? "bg-[#F26A21] text-white" : "bg-[#1C120C]/8 text-[#1C120C]/70"}`}>{r.letter}</span>
                <span className="truncate text-[0.82rem] font-semibold text-[#1C120C]">{t(r.title.de, r.title.en)}</span>
              </span>
            </button>
          ))}
        </div>

        {/* Ablauf */}
        <ol className="mt-14 grid gap-8 border-t border-[#1C120C]/12 pt-8 sm:grid-cols-3">
          {[
            [
              t("Betreten", "Enter"),
              t("Jeder Raum ist begehbar. Jedes Objekt trägt sein Wort in der Zielsprache – Vokabeln mit Ort statt Liste, zum Anhören per Klick.", "Every room is walkable. Every object carries its word in the target language – vocabulary with a place instead of a list, audible with one click."),
            ],
            [
              t("Lösen", "Solve"),
              t("Vier Aufgaben trainieren adaptives Problemlösen, Kreativität und Abstraktion – genau das, was Schule selten abfragt. Lenguini gibt Tipps und bewertet jede Abgabe.", "Four tasks train adaptive problem solving, creativity and abstraction – exactly what school rarely asks for. Lenguini gives tips and assesses every submission."),
            ],
            [
              t("Gestalten", "Design"),
              t("Hat Lenguini alle vier Aufgaben als bestanden bewertet, gestaltest du den Raum frei: Wände, Boden, Licht, eigene Bilder, Möbel.", "Once Lenguini has passed all four tasks, you design the room freely: walls, floor, light, your own pictures, furniture."),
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
