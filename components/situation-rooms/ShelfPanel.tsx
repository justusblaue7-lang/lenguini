"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { roomById, type RoomId } from "@/lib/situation-rooms/rooms";

/**
 * Das Bücherregal eines Situation Rooms: die PDFs, die der Tutor über Google Drive in den Raum
 * gestellt hat (app/api/shelf, lib/situation-rooms/drive.ts). Jeder Text lässt sich im Raum lesen
 * – mit Randnotizen und Markieren – oder herunterladen.
 */

const PANEL = "rounded-2xl bg-[#FFFBF6]/95 shadow-[0_18px_48px_rgba(60,30,15,0.18)] ring-1 ring-[#1C120C]/8 backdrop-blur-xl";

export interface ShelfDoc {
  id: string;
  name: string;
  size: number | null;
  modified: string | null;
}

type State = { kind: "loading" } | { kind: "ok"; files: ShelfDoc[] } | { kind: "error" };

const title = (name: string) => name.replace(/\.pdf$/i, "").replace(/[_]+/g, " ");

export function ShelfPanel({ roomId, onRead, onClose }: { roomId: RoomId; onRead: (doc: ShelfDoc) => void; onClose: () => void }) {
  const t = useT();
  const [state, setState] = useState<State>({ kind: "loading" });
  const room = roomById(roomId);

  useEffect(() => {
    let alive = true;
    fetch(`/api/shelf/${roomId}`)
      .then((r) => r.json())
      .then((j: { files?: ShelfDoc[]; error?: string }) => {
        if (!alive) return;
        setState(j.error ? { kind: "error" } : { kind: "ok", files: j.files ?? [] });
      })
      .catch(() => alive && setState({ kind: "error" }));
    return () => {
      alive = false;
    };
  }, [roomId]);

  const meta = (d: ShelfDoc) => {
    const parts: string[] = [];
    if (d.size) parts.push(d.size > 1e6 ? `${(d.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(d.size / 1e3))} KB`);
    if (d.modified) parts.push(new Date(d.modified).toLocaleDateString(t("de-DE", "en-GB"), { day: "numeric", month: "short", year: "numeric" }));
    return parts.join(" · ");
  };

  return (
    <aside data-sr-hud data-sr-panel aria-label={t("Bücherregal", "Bookshelf")} className={`${PANEL} absolute bottom-4 right-4 top-[8.5rem] flex w-[24rem] flex-col overflow-hidden max-md:inset-x-2 max-md:bottom-[5.25rem] max-md:top-[4.75rem] max-md:w-auto`}>
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Bücherregal", "Bookshelf")}</p>
          <h3 className="mt-1.5 text-[1.3rem] font-semibold leading-tight tracking-[-0.03em]">{t("Texte für diesen Raum", "Texts for this room")}</h3>
          <p className="mt-1 text-[0.8rem] text-[#1C120C]/50">
            {room.letter} · {t(room.title.de, room.title.en)}
          </p>
        </div>
        <button type="button" onClick={onClose} className="-mr-2 rounded-full px-2 text-xl leading-none text-[#1C120C]/50 hover:text-[#1C120C]" aria-label={t("Schließen", "Close")}>
          ×
        </button>
      </div>

      <div className="mt-4 flex-1 overflow-y-auto px-5 pb-5">
        {state.kind === "loading" && (
          <div className="space-y-2" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[4.5rem] animate-pulse rounded-xl bg-[#1C120C]/5" />
            ))}
          </div>
        )}
        {state.kind === "error" && <p className="rounded-xl bg-[#C65220]/8 px-3 py-3 text-[0.86rem] leading-snug text-[#7A2E0E]">{t("Das Regal ist gerade nicht erreichbar. Versuch es gleich noch einmal.", "The shelf can’t be reached right now. Please try again shortly.")}</p>}
        {state.kind === "ok" && state.files.length === 0 && (
          <div className="rounded-xl bg-[#1C120C]/4 px-4 py-4 text-[0.88rem] leading-snug text-[#4A2A18]">
            <p className="font-semibold text-[#1C120C]">{t("Noch keine Texte im Regal", "No texts on the shelf yet")}</p>
            <p className="mt-1">{t("Hier stellt dein Tutor Texte für diesen Raum bereit – zum Lesen, Markieren und Notieren.", "Your tutor puts texts for this room here – to read, highlight and annotate.")}</p>
          </div>
        )}
        {state.kind === "ok" && state.files.length > 0 && (
          <ul className="space-y-2">
            {state.files.map((d) => (
              <li key={d.id} className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-[#1C120C]/8">
                <span aria-hidden="true" className="flex h-11 w-9 shrink-0 items-end justify-center rounded-[0.35rem] bg-[#FFF1E6] pb-1 text-[0.55rem] font-bold tracking-wider text-[#C65220] ring-1 ring-[#F26A21]/25">
                  PDF
                </span>
                <button type="button" onClick={() => onRead(d)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-[0.92rem] font-semibold leading-snug text-[#1C120C] hover:text-[#C65220]">{title(d.name)}</span>
                  {meta(d) && <span className="block text-[0.74rem] text-[#1C120C]/45">{meta(d)}</span>}
                </button>
                <button type="button" onClick={() => onRead(d)} className="shrink-0 rounded-full bg-[#F26A21] px-3 py-1.5 text-[0.76rem] font-semibold text-white hover:bg-[#C65220]">
                  {t("Lesen", "Read")}
                </button>
                <a href={`/api/shelf/file/${d.id}?download=1`} download className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#C65220] ring-1 ring-[#F26A21]/30 hover:bg-[#FFF1E6]" aria-label={t(`${title(d.name)} herunterladen`, `Download ${title(d.name)}`)} title={t("Herunterladen", "Download")}>
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                    <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
