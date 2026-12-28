"use client";

import { useState, type FormEvent } from "react";
import { useRoomT } from "./room-t";
import { roomById, type RoomId } from "@/lib/situation-rooms/rooms";
import { TARGET_LANGS, VOCAB, type TargetLang } from "@/lib/situation-rooms/vocab";
import { speak } from "@/lib/situation-rooms/speak";
import { addRecallCard, forgetWord, recallOf, removeRecallCard, setRecallMark, useSituationState, type RecallMark } from "@/lib/situation-rooms/store";
import { useAuftrag } from "@/components/schule/AuftragKontext";

/**
 * Recall – bewusst schlicht, damit das Projekt im Vordergrund bleibt: eine Liste von Karten,
 * ein Feld für eigene Fragen mit Antwort, „Abfragen“ und „PDF“. Angeklickte Gegenstände im Raum
 * kommen von selbst als Karte dazu (Deutsch → Zielsprache).
 *
 * Abfragen wie in Anki, in der Zielsprache: Karte zeigen, erinnern, aufdecken, einschätzen.
 * „Schwer“ kommt gleich wieder (nach zwei Karten), „Mittel“ ans Ende der Runde, „Leicht“ ist für
 * diese Runde fertig. Beim nächsten Mal steht zuerst, was zuletzt schwer war.
 *
 * Im Auftrag einer Lehrkraft stehen oben ihre Karten (Vorlage aus dem Projekttool) – abfragen ja,
 * entfernen nein.
 */

const PANEL = "rounded-[2px] border border-[#1C120C]/14 bg-[#FFFBF6]";
const INPUT = "w-full rounded-xl bg-white px-3 py-2 text-[0.88rem] ring-1 ring-[#F26A21]/15 placeholder:text-[#1C120C]/35 focus:outline-none focus:ring-2 focus:ring-[#F26A21]";

interface Card {
  id: string;
  /** Schlüssel für die Einschätzung (je Sprache) */
  mk: string;
  word: boolean;
  q: string;
  a: string;
  /** fehlt bei Karten der Lehrkraft */
  remove?: () => void;
}

/** Die Abfrage spricht die Zielsprache */
const QUIZ: Record<TargetLang, { ask: string; show: string; rate: [string, string, string]; left: (n: number) => string; done: string; summary: (n: number) => string; again: string; back: string; listen: string }> = {
  es: { ask: "¿Cómo se dice en español?", show: "Mostrar respuesta", rate: ["Difícil", "Regular", "Fácil"], left: (n) => `quedan ${n}`, done: "¡Ronda completada!", summary: (n) => `${n} tarjetas repasadas`, again: "Repasar otra vez", back: "Volver a la lista", listen: "Escuchar" },
  fr: { ask: "Comment dit-on en français ?", show: "Afficher la réponse", rate: ["Difficile", "Moyen", "Facile"], left: (n) => `encore ${n}`, done: "Série terminée !", summary: (n) => `${n} cartes révisées`, again: "Réviser encore", back: "Retour à la liste", listen: "Écouter" },
  en: { ask: "What is it in English?", show: "Show answer", rate: ["Hard", "Medium", "Easy"], left: (n) => `${n} left`, done: "Round complete!", summary: (n) => `${n} cards reviewed`, again: "Review again", back: "Back to the list", listen: "Listen" },
  de: { ask: "Wie heißt das auf Deutsch?", show: "Antwort zeigen", rate: ["Schwer", "Mittel", "Leicht"], left: (n) => `noch ${n}`, done: "Runde geschafft!", summary: (n) => `${n} Karten wiederholt`, again: "Nochmal abfragen", back: "Zur Liste", listen: "Anhören" },
};

const MARKS: RecallMark[] = ["schwer", "mittel", "leicht"];
const ORDER: Record<RecallMark | "neu", number> = { schwer: 0, neu: 1, mittel: 2, leicht: 3 };


export function RecallPanel({ roomId, lang, onClose, eingebettet = false }: { roomId: RoomId; lang: TargetLang; onClose: () => void; /** Projektmodus: füllt das linke Feld, ohne Schließen */ eingebettet?: boolean }) {
  const t = useRoomT();
  const r = recallOf(useSituationState());
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [queue, setQueue] = useState<string[] | null>(null);
  const [shown, setShown] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [pdfBusy, setPdfBusy] = useState(false);
  const info = TARGET_LANGS.find((l) => l.id === lang)!;
  const Q = QUIZ[lang];

  // Wörter des Raums: Deutsch → Zielsprache (bei Zielsprache Deutsch: Englisch → Deutsch)
  const from: TargetLang = lang === "de" ? "en" : "de";
  const auftrag = useAuftrag();
  // in der Vorschau der Lehrkraft ist die Vorlage ihr eigener Stand (AuftragKontext)
  const vorgabe = auftrag && !auftrag.vorschau && auftrag.a.raum === roomId && auftrag.a.sprache === lang ? auftrag.a.vorlage?.recall : null;
  const eigene = new Set(r.words.filter((w) => w.lang === lang).map((w) => w.key as string));
  const cards: Card[] = [
    ...(vorgabe?.woerter ?? [])
      .filter((k): k is keyof typeof VOCAB => Object.prototype.hasOwnProperty.call(VOCAB, k) && !eigene.has(k))
      .map((k) => ({ id: `v:w:${k}`, mk: `${lang}:w:${k}`, word: true, q: VOCAB[k][from], a: VOCAB[k][lang] })),
    ...(vorgabe?.karten ?? []).map((c) => ({ id: `v:${c.id}`, mk: `v:${c.id}`, word: false, q: c.q, a: c.a })),
    ...r.words
      .filter((w) => w.lang === lang && w.room === roomId)
      .map((w) => ({ id: `w:${w.key}`, mk: `${lang}:w:${w.key}`, word: true, q: VOCAB[w.key][from], a: VOCAB[w.key][lang], remove: () => forgetWord(w.key, w.lang) })),
    ...r.cards.filter((c) => c.lang === lang && c.room === roomId).map((c) => ({ id: c.id, mk: c.id, word: false, q: c.q, a: c.a, remove: () => removeRecallCard(c.id) })),
  ];
  const byId = new Map(cards.map((c) => [c.id, c]));

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    addRecallCard(q.trim(), a.trim(), lang, roomId);
    setQ("");
    setA("");
  };

  const start = () => {
    const order = [...cards].sort((x, y) => ORDER[r.marks[x.mk] ?? "neu"] - ORDER[r.marks[y.mk] ?? "neu"]);
    setQueue(order.map((c) => c.id));
    setShown(false);
    setReviewed(0);
  };

  const rate = (m: RecallMark) => {
    if (!queue?.length) return;
    const [id, ...rest] = queue;
    const c = byId.get(id);
    if (c) setRecallMark(c.mk, m);
    const next = m === "schwer" ? [...rest.slice(0, 2), id, ...rest.slice(2)] : m === "mittel" ? [...rest, id] : rest;
    setQueue(next);
    setReviewed((n) => n + 1);
    setShown(false);
  };

  const downloadPdf = async () => {
    setPdfBusy(true);
    try {
      const { recallPdf } = await import("@/lib/situation-rooms/recall-pdf");
      const room = roomById(roomId);
      const fromInfo = TARGET_LANGS.find((l) => l.id === from)!;
      await recallPdf({
        room: `${room.letter} · ${room.title.de}`,
        letter: room.letter,
        langName: info.de,
        fromName: fromInfo.de,
        words: cards.filter((c) => c.word).map((c) => ({ q: c.q, a: c.a })),
        cards: cards.filter((c) => !c.word).map((c) => ({ q: c.q, a: c.a })),
        filename: `Lenguini-Recall-${room.letter}-${info.de}.pdf`,
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const current = queue?.length ? byId.get(queue[0]) : undefined;

  return (
    <aside data-sr-hud={eingebettet ? undefined : true} data-sr-panel={eingebettet ? undefined : true} aria-label={t("Recall", "Recall")} className={eingebettet ? "absolute inset-y-0 left-1/2 flex w-full max-w-[40rem] -translate-x-1/2 flex-col overflow-hidden border-x border-[#1C120C]/10 bg-[#FFFBF6]" : `${PANEL} absolute bottom-4 right-4 top-[var(--sr-top-r,8.5rem)] flex w-[24rem] flex-col overflow-hidden phone:inset-x-2 phone:bottom-[5.25rem] phone:top-[4.75rem] phone:w-auto [@media(max-height:520px)]:!bottom-2 [@media(max-height:520px)]:!right-20 [@media(max-height:520px)]:!top-14`}>
      <div className="flex items-center gap-2 px-5 pt-4">
        <p className="flex-1 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">Recall · {t(info.de, info.en)}</p>
        {!queue && (
          <button type="button" onClick={downloadPdf} disabled={!cards.length || pdfBusy} className="flex items-center gap-1.5 rounded-[2px] bg-white px-3 py-1.5 text-[0.75rem] font-semibold text-[#C65220] ring-1 ring-[#F26A21]/30 transition-colors hover:bg-[#FFF1E6] disabled:opacity-40" title={t("Liste als PDF laden", "Download the list as PDF")}>
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            PDF
          </button>
        )}
        {!eingebettet && (
          <button type="button" onClick={onClose} className="-mr-2 rounded-[2px] px-2 text-xl leading-none text-[#1C120C]/50 hover:text-[#1C120C]" aria-label={t("Schließen", "Close")}>
            ×
          </button>
        )}
      </div>

      {queue ? (
        // ── Abfrage ──────────────────────────────────────────────────────
        <div className="flex flex-1 flex-col px-5 pb-5 pt-3">
          <div className="flex items-center justify-between text-[0.75rem] font-semibold">
            <button type="button" onClick={() => setQueue(null)} className="text-[#1C120C]/55 hover:text-[#1C120C]">
              ← {Q.back}
            </button>
            {current && <span className="text-[#C65220]">{Q.left(queue.length)}</span>}
          </div>
          {current ? (
            <>
              <div key={`${current.id}-${reviewed}`} className="rc-in mt-3 flex flex-1 flex-col items-center justify-center rounded-2xl bg-white px-5 py-6 text-center ring-1 ring-[#F26A21]/15">
                <p className="text-[1.45rem] font-semibold leading-snug tracking-[-0.02em] text-[#1C120C]">{current.q}</p>
                {current.word && <p className="mt-1.5 text-[0.82rem] text-[#C65220]/80">{Q.ask}</p>}
                {shown && (
                  <div className="rc-in mt-6 flex flex-col items-center gap-2">
                    <span className="h-px w-16 bg-[#F26A21]/30" />
                    <p lang={current.word ? lang : undefined} className="mt-2 text-[1.7rem] font-semibold leading-tight tracking-[-0.02em] text-[#C65220]">
                      {current.a || "–"}
                    </p>
                    {current.word && (
                      <button type="button" onClick={() => speak(current.a, lang)} className="flex items-center gap-1.5 rounded-[2px] bg-[#F26A21]/10 px-3 py-1.5 text-[0.75rem] font-semibold text-[#C65220] hover:bg-[#F26A21]/20">
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
                          <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
                          <path d="M15.5 9a4 4 0 0 1 0 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                        {Q.listen}
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="mt-4">
                {!shown ? (
                  <button type="button" onClick={() => setShown(true)} className="w-full rounded-[2px] bg-[#F26A21] py-3 text-[0.9rem] font-semibold text-white transition-colors hover:bg-[#C65220]">
                    {Q.show}
                  </button>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {MARKS.map((m, i) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => rate(m)}
                        className={`rounded-[2px] py-3 text-[0.85rem] font-semibold transition-colors ${
                          m === "schwer" ? "bg-[#F26A21] text-white hover:bg-[#C65220]" : m === "mittel" ? "bg-[#F26A21]/15 text-[#7A2E0E] hover:bg-[#F26A21]/25" : "bg-white text-[#C65220] ring-1 ring-[#F26A21]/40 hover:bg-[#FFF1E6]"
                        }`}
                      >
                        {Q.rate[i]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="rc-in flex flex-1 flex-col items-center justify-center text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-[2px] bg-[#F26A21] text-2xl text-white">✓</span>
              <p className="mt-4 text-[1.35rem] font-semibold tracking-[-0.02em]">{Q.done}</p>
              <p className="mt-1 text-[0.88rem] text-[#1C120C]/55">{Q.summary(reviewed)}</p>
              <div className="mt-6 flex w-full flex-col gap-2">
                <button type="button" onClick={start} className="w-full rounded-[2px] bg-[#F26A21] py-3 text-[0.88rem] font-semibold text-white hover:bg-[#C65220]">
                  {Q.again}
                </button>
                <button type="button" onClick={() => setQueue(null)} className="w-full rounded-[2px] bg-white py-3 text-[0.88rem] font-semibold text-[#C65220] ring-1 ring-[#F26A21]/30 hover:bg-[#FFF1E6]">
                  {Q.back}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        // ── Liste ────────────────────────────────────────────────────────
        <>
          <div className="mt-3 flex-1 overflow-y-auto px-5 pb-4">
            {cards.length === 0 ? (
              <p className="mt-2 text-[0.88rem] leading-snug text-[#1C120C]/55">
                {t("Klick Gegenstände im Raum an oder schreib unten eine Frage mit Antwort.", "Click objects in the room or write a question and answer below.")}
              </p>
            ) : (
              <>
                <button type="button" onClick={start} className="mb-3 flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#F26A21] py-2.5 text-[0.88rem] font-semibold text-white transition-colors hover:bg-[#C65220]">
                  {t("Abfragen", "Review")}
                  <span className="rounded-[2px] bg-white/20 px-2 text-[0.75rem]">{cards.length}</span>
                </button>
                <ul className="space-y-2">
                  {cards.map((c) => {
                    const on = open === c.id;
                    const mark = r.marks[c.mk];
                    return (
                      <li key={c.id} className="group relative">
                        <button
                          type="button"
                          onClick={() => setOpen(on ? null : c.id)}
                          aria-expanded={on}
                          className={`block w-full rounded-xl bg-white px-4 py-3 pr-9 text-left ring-1 transition ${on ? "ring-[#F26A21]/60" : "ring-[#F26A21]/12 hover:ring-[#F26A21]/35"}`}
                        >
                          <span className="flex items-center gap-2">
                            {mark && <span title={mark} className={`h-1.5 w-1.5 shrink-0 rounded-[2px] ${mark === "schwer" ? "bg-[#F26A21]" : mark === "mittel" ? "bg-[#F26A21]/45" : "bg-[#F26A21]/15 ring-1 ring-[#F26A21]/40"}`} />}
                            <span className="text-[0.95rem] font-semibold leading-snug text-[#1C120C]">{c.q}</span>
                          </span>
                          {c.a && (
                            <span lang={c.word ? lang : undefined} className={`block overflow-hidden text-[0.95rem] leading-snug text-[#C65220] transition-all duration-300 ${on ? "mt-1.5 max-h-40 opacity-100" : "max-h-0 opacity-0"}`}>
                              {c.a}
                            </span>
                          )}
                        </button>
                        {c.remove && (
                        <button type="button" onClick={c.remove} className="absolute right-2 top-2.5 rounded-[2px] px-1.5 text-[#1C120C]/0 transition-colors hover:text-[#1C120C] group-hover:text-[#1C120C]/35 focus-visible:text-[#1C120C]" aria-label={t("Entfernen", "Remove")}>
                          ×
                        </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          <form onSubmit={add} className="space-y-2 border-t border-[#F26A21]/12 bg-[#FFF6EC] p-4">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Frage", "Question")} className={INPUT} />
            <input value={a} onChange={(e) => setA(e.target.value)} placeholder={t("Antwort", "Answer")} className={INPUT} />
            <button type="submit" disabled={!q.trim()} className="w-full rounded-[2px] bg-white py-2.5 text-[0.85rem] font-semibold text-[#C65220] ring-1 ring-[#F26A21]/35 transition-colors hover:bg-[#FFF1E6] disabled:opacity-40">
              {t("Hinzufügen", "Add")}
            </button>
          </form>
        </>
      )}
      <style>{`.rc-in { animation: rcIn .3s ease; } @keyframes rcIn { from { opacity: 0; transform: translateY(5px); } } [data-motion="reduce"] .rc-in { animation: none; }`}</style>
    </aside>
  );
}
