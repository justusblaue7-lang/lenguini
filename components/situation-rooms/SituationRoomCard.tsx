"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { roomById, type RoomId } from "@/lib/situation-rooms/rooms";
import { posterSrc } from "./posters";

const RoomViewer = dynamic(() => import("./RoomViewer"), { ssr: false });

/**
 * Ein Situation Room als anklickbare Karte (Neurolini): Vorschaubild des Raums, darunter der
 * Auftrag. Klick öffnet den begehbaren Raum im Vollbild – auf Wunsch direkt an einem Objekt.
 */
export function SituationRoomCard({ roomId, task, taskLang, spot, compact = false }: { roomId: RoomId; task: string; taskLang?: string; spot?: string; compact?: boolean }) {
  const t = useT();
  const { locale } = useLocale();
  const [open, setOpen] = useState<RoomId | null>(null);
  const room = roomById(roomId);
  const label = (
    <span className="flex items-center gap-2 text-white">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F26A21] text-sm font-bold">{room.letter}</span>
      <span className="text-sm font-semibold leading-tight">
        <span className="block text-[0.6rem] font-bold uppercase tracking-[0.2em] text-[#F6A160]">Situation Room</span>
        {t(room.title.de, room.title.en)}
      </span>
    </span>
  );
  const enter = (
    <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#1C120C] shadow-lg transition group-hover:bg-[#FFF1E6]">
      {t("Raum betreten", "Enter the room")}
      <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-[#F26A21] text-white">
        →
      </span>
    </span>
  );
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(roomId)}
        className="group block w-full overflow-hidden rounded-2xl bg-white text-left shadow-[0_14px_36px_rgba(80,45,24,0.14)] ring-1 ring-[#8F3A1F]/14 transition hover:ring-2 hover:ring-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
        aria-label={t(`Situation Room ${room.letter} betreten: ${room.title.de}`, `Enter Situation Room ${room.letter}: ${room.title.en}`)}
      >
        {compact ? (
          // Kompakt: Raum und Auftrag in einem Bild – beides auf einen Blick
          <span className="relative block aspect-[16/8.4] w-full overflow-hidden bg-[#EFE6D8]">
            <Image src={posterSrc(roomId, locale)} alt="" fill sizes="(min-width: 1024px) 600px, 100vw" quality={90} className="object-cover transition duration-700 ease-out motion-safe:group-hover:scale-[1.03]" />
            <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(28,18,12,0.55)_0%,rgba(28,18,12,0)_26%,rgba(28,18,12,0)_40%,rgba(28,18,12,0.86)_100%)]" />
            <span className="absolute inset-x-3 top-3 flex items-start justify-between gap-3">
              {label}
              {enter}
            </span>
            <span className="absolute inset-x-3.5 bottom-3">
              <span className="block text-[0.6rem] font-bold uppercase tracking-[0.18em] text-[#F6A160]">{t("Der Auftrag", "The brief")}</span>
              <span lang={taskLang} className="mt-0.5 block font-serif text-[0.98rem] leading-snug text-white">
                {task}
              </span>
            </span>
          </span>
        ) : (
          <>
            <span className="relative block aspect-[16/9] w-full overflow-hidden bg-[#EFE6D8]">
              <Image src={posterSrc(roomId, locale)} alt="" fill sizes="(min-width: 1024px) 600px, 100vw" quality={90} className="object-cover transition duration-700 ease-out motion-safe:group-hover:scale-[1.03]" />
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#1C120C]/70 to-transparent" />
              <span className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
                {label}
                {enter}
              </span>
            </span>
            <span className="block p-3.5">
              <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-[#D85A21]">{t("Der Auftrag", "The brief")}</span>
              <span lang={taskLang} className="mt-1 block font-serif text-[1.02rem] leading-relaxed text-[#1C120C]">
                {task}
              </span>
            </span>
          </>
        )}
      </button>
      {open && <RoomViewer roomId={open} initialSpot={open === roomId ? spot : undefined} onClose={() => setOpen(null)} onSwitch={(id) => setOpen(id)} />}
    </>
  );
}
