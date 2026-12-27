"use client";

import { useEffect, useState } from "react";
import { useRoomT } from "./room-t";
import { roomById, type RoomId } from "@/lib/situation-rooms/rooms";
import { DownloadButton } from "./DownloadButton";

/**
 * Das Bücherregal eines Situation Rooms: die PDFs, die im Projektordner „Bücherregale“ für den
 * Raum liegen (scripts/regale.mjs). Jeder Text lässt sich im Raum lesen
 * – mit Randnotizen und Markieren – oder herunterladen.
 */

const PANEL = "rounded-[2px] border border-[#1C120C]/14 bg-[#FFFBF6]";

export interface ShelfDoc {
  id: string;
  name: string;
  size: number | null;
  url: string;
}

type State = { kind: "loading" } | { kind: "ok"; files: ShelfDoc[] } | { kind: "error" } | { kind: "locked" };

// macOS speichert „10/11“ im Dateinamen als „10:11“; doppelte Endungen („.pdf.pdf“) fallen weg
const title = (name: string) => name.replace(/(\.pdf)+$/i, "").replace(/[_]+/g, " ").replace(/:/g, "/");

export function ShelfPanel({ roomId, docs, onRead, onClose, eingebettet = false }: { roomId: RoomId; /** Material eines Auftrags (Schulserver) statt des Lenguini-Regals */ docs?: ShelfDoc[]; onRead: (doc: ShelfDoc) => void; onClose: () => void; /** Projektmodus: füllt das linke Feld, ohne Schließen */ eingebettet?: boolean }) {
  const t = useRoomT();
  const [fetched, setState] = useState<State>({ kind: "loading" });
  const state: State = docs ? { kind: "ok", files: docs } : fetched;
  const room = roomById(roomId);

  const [tries, setTries] = useState(0);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const open = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await fetch("/api/regal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) })
      .then((r) => r.ok)
      .catch(() => false);
    setBusy(false);
    setWrong(!ok);
    if (ok) setTries((n) => n + 1);
  };

  useEffect(() => {
    if (docs) return;
    let alive = true;
    fetch(`/api/regal/${roomId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { files?: ShelfDoc[]; error?: string; locked?: boolean }) => {
        if (!alive) return;
        setState(j.locked ? { kind: "locked" } : j.error ? { kind: "error" } : { kind: "ok", files: j.files ?? [] });
      })
      .catch(() => alive && setState({ kind: "error" }));
    return () => {
      alive = false;
    };
  }, [roomId, tries, docs]);

  const meta = (d: ShelfDoc) => {
    const parts: string[] = [];
    if (d.size) parts.push(d.size > 1e6 ? `${(d.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(d.size / 1e3))} KB`);
    return parts.join(" · ");
  };

  return (
    <aside data-sr-hud={eingebettet ? undefined : true} data-sr-panel={eingebettet ? undefined : true} aria-label={t("Bücherregal", "Bookshelf")} className={eingebettet ? "absolute inset-y-0 left-1/2 flex w-full max-w-[40rem] -translate-x-1/2 flex-col overflow-hidden border-x border-[#1C120C]/10 bg-[#FFFBF6]" : `${PANEL} absolute bottom-4 right-4 top-[var(--sr-top-r,8.5rem)] flex w-[24rem] flex-col overflow-hidden phone:inset-x-2 phone:bottom-[5.25rem] phone:top-[4.75rem] phone:w-auto [@media(max-height:520px)]:!bottom-2 [@media(max-height:520px)]:!right-20 [@media(max-height:520px)]:!top-14`}>
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Bücherregal", "Bookshelf")}</p>
          <h3 className="mt-1.5 text-[1.3rem] font-semibold leading-tight tracking-[-0.03em]">{docs ? t("Material deiner Lehrkraft", "Material from your teacher") : t("Texte für diesen Raum", "Texts for this room")}</h3>
          <p className="mt-1 text-[0.8rem] text-[#1C120C]/50">
            {room.letter} · {t(room.title.de, room.title.en)}
          </p>
        </div>
        {!eingebettet && (
          <button type="button" onClick={onClose} className="-mr-2 rounded-[2px] px-2 text-xl leading-none text-[#1C120C]/50 hover:text-[#1C120C]" aria-label={t("Schließen", "Close")}>
            ×
          </button>
        )}
      </div>

      <div className="mt-4 flex-1 overflow-y-auto px-5 pb-5">
        {state.kind === "loading" && (
          <div className="space-y-2" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[4.5rem] animate-pulse rounded-xl bg-[#1C120C]/5" />
            ))}
          </div>
        )}
        {state.kind === "locked" && (
          <form onSubmit={open} className="rounded-xl bg-[#1C120C]/4 p-4">
            <label htmlFor="sr-regal-pw" className="block text-[0.92rem] font-semibold">{t("Kennwort", "Password")}</label>
            <div className="mt-2 flex gap-2">
              <input id="sr-regal-pw" type="password" autoComplete="current-password" autoCapitalize="none" required value={pw} onChange={(e) => { setPw(e.target.value); setWrong(false); }} aria-invalid={wrong} className="h-11 min-w-0 flex-1 rounded-xl bg-white px-3 text-base outline-none ring-1 ring-[#1C120C]/15 focus:ring-2 focus:ring-[#F26A21]" />
              <button type="submit" disabled={busy} className="h-11 shrink-0 rounded-xl bg-[#F26A21] px-4 text-sm font-semibold text-white hover:bg-[#C65220] disabled:opacity-60">{t("Öffnen", "Open")}</button>
            </div>
            {wrong && <p role="alert" className="mt-2 text-[0.84rem] text-[#A3360F]">{t("Das Kennwort stimmt nicht.", "That password isn’t right.")}</p>}
          </form>
        )}
        {state.kind === "error" && <p className="rounded-xl bg-[#C65220]/8 px-3 py-3 text-[0.86rem] leading-snug text-[#7A2E0E]">{t("Das Regal ist gerade nicht erreichbar. Versuch es gleich noch einmal.", "The shelf can’t be reached right now. Please try again shortly.")}</p>}
        {state.kind === "ok" && state.files.length === 0 && (
          <div className="rounded-xl bg-[#1C120C]/4 px-4 py-4 text-[0.88rem] leading-snug text-[#4A2A18]">
            <p className="font-semibold text-[#1C120C]">{t("Noch keine Texte im Regal", "No texts on the shelf yet")}</p>
            <p className="mt-1">
              {docs
                ? t("Hier stellt deine Lehrkraft Material für diesen Auftrag bereit – zum Lesen, Markieren und Notieren.", "Your teacher puts material for this assignment here – to read, highlight and annotate.")
                : t("Hier stellt dein Tutor Texte für diesen Raum bereit – zum Lesen, Markieren und Notieren.", "Your tutor puts texts for this room here – to read, highlight and annotate.")}
            </p>
          </div>
        )}
        {state.kind === "ok" && state.files.length > 0 && (
          <ul className="space-y-2">
            {state.files.map((d) => (
              <li key={d.id} className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-[#1C120C]/8">
                <span aria-hidden="true" className="flex h-11 w-9 shrink-0 items-end justify-center rounded-[3px] bg-[#FFF1E6] pb-1 text-[0.55rem] font-bold tracking-wider text-[#C65220] ring-1 ring-[#F26A21]/25">
                  PDF
                </span>
                <button type="button" onClick={() => onRead(d)} className="min-w-0 flex-1 text-left">
                  <span className="line-clamp-2 break-words text-[0.92rem] font-semibold leading-snug text-[#1C120C] hover:text-[#C65220]">{title(d.name)}</span>
                  {meta(d) && <span className="block text-[0.74rem] text-[#1C120C]/45">{meta(d)}</span>}
                </button>
                <button type="button" onClick={() => onRead(d)} className="shrink-0 rounded-[2px] bg-[#F26A21] px-3 py-1.5 text-[0.76rem] font-semibold text-white hover:bg-[#C65220]">
                  {t("Lesen", "Read")}
                </button>
                <DownloadButton doc={d} t={t} className="h-8 w-8 rounded-[2px] ring-1 ring-[#F26A21]/30" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
