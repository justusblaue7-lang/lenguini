"use client";

import { useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n";
import type { RoomId } from "@/lib/situation-rooms/rooms";
import { TARGET_LANGS, VOCAB, type TargetLang } from "@/lib/situation-rooms/vocab";
import { addRecallCard, forgetWord, recallOf, removeRecallCard, useSituationState } from "@/lib/situation-rooms/store";

/**
 * Recall – bewusst schlicht, damit das Projekt im Vordergrund bleibt: eine Liste von Karten und
 * ein Feld für eigene Fragen mit Antwort. Angeklickte Gegenstände im Raum kommen von selbst als
 * Karte dazu (Deutsch → Zielsprache). Ein Klick auf eine Karte deckt die Antwort auf.
 */

const PANEL = "rounded-2xl bg-[#FFFBF6]/94 shadow-[0_18px_48px_rgba(60,30,15,0.18)] ring-1 ring-[#1C120C]/8 backdrop-blur-xl";
const INPUT = "w-full rounded-xl bg-white px-3 py-2 text-[0.88rem] ring-1 ring-[#1C120C]/12 placeholder:text-[#1C120C]/35 focus:outline-none focus:ring-2 focus:ring-[#F26A21]";

interface Card {
  id: string;
  q: string;
  a: string;
  remove: () => void;
}

export function RecallPanel({ roomId, lang, onClose }: { roomId: RoomId; lang: TargetLang; onClose: () => void }) {
  const t = useT();
  const r = recallOf(useSituationState());
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const langName = TARGET_LANGS.find((l) => l.id === lang)!;

  // Wörter des Raums: Deutsch → Zielsprache (bei Zielsprache Deutsch: Englisch → Deutsch)
  const from: TargetLang = lang === "de" ? "en" : "de";
  const cards: Card[] = [
    ...r.words.filter((w) => w.lang === lang && w.room === roomId).map((w) => ({ id: `w:${w.key}`, q: VOCAB[w.key][from], a: VOCAB[w.key][lang], remove: () => forgetWord(w.key, w.lang) })),
    ...r.cards.filter((c) => c.lang === lang && c.room === roomId).map((c) => ({ id: c.id, q: c.q, a: c.a, remove: () => removeRecallCard(c.id) })),
  ];

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    addRecallCard(q.trim(), a.trim(), lang, roomId);
    setQ("");
    setA("");
  };

  return (
    <aside data-sr-hud aria-label="Recall" className={`${PANEL} absolute bottom-4 right-4 top-[8.5rem] flex w-[24rem] flex-col overflow-hidden`}>
      <div className="flex items-center justify-between px-5 pt-4">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">Recall · {t(langName.de, langName.en)}</p>
        <button type="button" onClick={onClose} className="-mr-2 rounded-full px-2 text-xl leading-none text-[#1C120C]/50 hover:text-[#1C120C]" aria-label={t("Schließen", "Close")}>
          ×
        </button>
      </div>

      <div className="mt-3 flex-1 overflow-y-auto px-5 pb-4">
        {cards.length === 0 ? (
          <p className="mt-2 text-[0.88rem] leading-snug text-[#1C120C]/55">
            {t("Klick Gegenstände im Raum an oder schreib unten eine Frage mit Antwort.", "Click objects in the room or write a question and answer below.")}
          </p>
        ) : (
          <ul className="space-y-2">
            {cards.map((c) => {
              const shown = open === c.id;
              return (
                <li key={c.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => setOpen(shown ? null : c.id)}
                    aria-expanded={shown}
                    className={`block w-full rounded-xl bg-white px-4 py-3 pr-9 text-left ring-1 transition ${shown ? "ring-[#F26A21]/60" : "ring-[#1C120C]/8 hover:ring-[#1C120C]/20"}`}
                  >
                    <span className="block text-[0.95rem] font-semibold leading-snug text-[#1C120C]">{c.q}</span>
                    {c.a && (
                      <span lang={lang} className={`block overflow-hidden text-[0.95rem] leading-snug text-[#C65220] transition-all duration-300 ${shown ? "mt-1.5 max-h-40 opacity-100" : "max-h-0 opacity-0"}`}>
                        {c.a}
                      </span>
                    )}
                  </button>
                  <button type="button" onClick={c.remove} className="absolute right-2 top-2.5 rounded-full px-1.5 text-[#1C120C]/0 transition-colors hover:text-[#1C120C] group-hover:text-[#1C120C]/35 focus-visible:text-[#1C120C]" aria-label={t("Entfernen", "Remove")}>
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <form onSubmit={add} className="space-y-2 border-t border-[#1C120C]/8 bg-[#FFF8F0]/80 p-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Frage", "Question")} className={INPUT} />
        <input value={a} onChange={(e) => setA(e.target.value)} placeholder={t("Antwort", "Answer")} className={INPUT} />
        <button type="submit" disabled={!q.trim()} className="w-full rounded-full bg-[#F26A21] py-2.5 text-[0.85rem] font-semibold text-white transition-colors hover:bg-[#C65220] disabled:opacity-40">
          {t("Hinzufügen", "Add")}
        </button>
      </form>
    </aside>
  );
}
