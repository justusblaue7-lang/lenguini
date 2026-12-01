"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useLocale, useT } from "@/lib/i18n";
import { ROOMS, roomById, type RoomId } from "@/lib/situation-rooms/rooms";
import { RECALL } from "@/lib/situation-rooms/recall";
import { TARGET_LANGS, VOCAB, type TargetLang } from "@/lib/situation-rooms/vocab";
import {
  forgetWord,
  noteQuestion,
  noteWord,
  recallOf,
  removeNotedWord,
  removeQuestion,
  setRecallAnswer,
  setRecallMark,
  useSituationState,
  type RecallMark,
  type RecallState,
} from "@/lib/situation-rooms/store";

/**
 * Der Fragenkatalog eines Situation Rooms – Active Recall direkt in Lenguini, ohne Umweg über
 * andere Programme. Er sammelt, was im Raum gelernt wird: angeklickte Wörter (automatisch),
 * selbst notierte Wörter, die Denkfragen des Raums (lib/situation-rooms/recall.ts) und eigene
 * Fragen. „Abfrage“ geht alles als Karten durch: erst erinnern, dann aufdecken, dann ehrlich
 * einschätzen (Schwer / Mittel / Einfach). Schweres kommt beim nächsten Mal zuerst.
 */

const PANEL = "rounded-2xl bg-[#FFFBF6]/94 shadow-[0_18px_48px_rgba(60,30,15,0.18)] ring-1 ring-[#1C120C]/8 backdrop-blur-xl";
const CHIP = "rounded-full px-3 py-1.5 text-[0.8rem] font-semibold transition-colors";
const INPUT = "min-w-0 rounded-xl bg-white px-3 py-2 text-[0.85rem] ring-1 ring-[#1C120C]/12 placeholder:text-[#1C120C]/35 focus:outline-none focus:ring-2 focus:ring-[#F26A21]";

type Scope = "room" | "all";
type CardKind = "word" | "noted" | "question" | "own";

interface Card {
  id: string;
  kind: CardKind;
  room: RoomId;
  /** Was man sieht */
  prompt: string;
  promptLang?: string;
  /** Was nach dem Aufdecken erscheint */
  answer?: string;
  /** Übersetzung der Frage */
  translation?: string;
  help?: string[];
  /** Eintrag zum Entfernen im Katalog */
  remove?: () => void;
}

const ORDER: Record<RecallMark | "neu", number> = { schwer: 0, neu: 1, mittel: 2, einfach: 3 };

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

function buildCards(r: RecallState, rooms: RoomId[], lang: TargetLang, ml: TargetLang, explain: string): { words: Card[]; questions: Card[] } {
  const words: Card[] = [];
  const questions: Card[] = [];
  for (const w of r.words) {
    if (w.lang !== lang || !rooms.includes(w.room)) continue;
    words.push({ id: `w:${lang}:${w.key}`, kind: "word", room: w.room, prompt: VOCAB[w.key][ml], answer: VOCAB[w.key][lang], remove: () => forgetWord(w.key, w.lang) });
  }
  for (const n of r.noted) {
    if (n.lang !== lang || !rooms.includes(n.room)) continue;
    words.push(
      n.meaning
        ? { id: `n:${n.id}`, kind: "noted", room: n.room, prompt: n.meaning, answer: n.text, remove: () => removeNotedWord(n.id) }
        : { id: `n:${n.id}`, kind: "noted", room: n.room, prompt: n.text, promptLang: lang, translation: explain, remove: () => removeNotedWord(n.id) },
    );
  }
  for (const room of rooms) {
    RECALL[room].forEach((q, i) =>
      questions.push({ id: `q:${lang}:${room}:${i}`, kind: "question", room, prompt: q[lang], promptLang: lang, translation: q[ml], help: q.words.map((k) => VOCAB[k][lang]) }),
    );
    for (const o of r.questions) {
      if (o.lang !== lang || o.room !== room) continue;
      questions.push({ id: `o:${o.id}`, kind: "own", room, prompt: o.text, promptLang: lang, remove: () => removeQuestion(o.id) });
    }
  }
  return { words, questions };
}

/** Wie viele Karten im Raum noch nicht sitzen – für das Abzeichen am Knopf. */
export function useRecallDue(roomId: RoomId, lang: TargetLang): number {
  const state = useSituationState();
  const { locale } = useLocale();
  return useMemo(() => {
    const r = recallOf(state);
    const ml: TargetLang = lang === locale ? (locale === "de" ? "en" : "de") : locale;
    const { words, questions } = buildCards(r, [roomId], lang, ml, "");
    return [...words, ...questions].filter((c) => r.marks[c.id] !== "einfach").length;
  }, [state, roomId, lang, locale]);
}

function MarkDot({ mark }: { mark?: RecallMark }) {
  if (mark === "einfach") return <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#1C120C] text-[0.5rem] font-bold text-[#F6A160]">✓</span>;
  return <span className={`h-2 w-2 rounded-full ${mark === "schwer" ? "bg-[#F26A21]" : mark === "mittel" ? "bg-[#F26A21]/45" : "ring-[1.5px] ring-inset ring-[#1C120C]/30"}`} />;
}

export function RecallPanel({ roomId, lang, onClose }: { roomId: RoomId; lang: TargetLang; onClose: () => void }) {
  const t = useT();
  const { locale } = useLocale();
  const state = useSituationState();
  const r = recallOf(state);
  const room = roomById(roomId);
  const [scope, setScope] = useState<Scope>("room");
  const [view, setView] = useState<"katalog" | "abfrage">("katalog");

  const langInfo = TARGET_LANGS.find((l) => l.id === lang)!;
  const langName = t(langInfo.de, langInfo.en);
  const ml: TargetLang = lang === locale ? (locale === "de" ? "en" : "de") : locale;
  const explain = t("Erklär das Wort in eigenen Worten.", "Explain the word in your own words.");

  const rooms: RoomId[] = useMemo(() => {
    if (scope === "room") return [roomId];
    const seen = new Set<RoomId>([...(state.visited ?? []), roomId]);
    return ROOMS.map((x) => x.id).filter((id) => seen.has(id));
  }, [scope, roomId, state.visited]);

  const { words, questions } = useMemo(() => buildCards(r, rooms, lang, ml, explain), [r, rooms, lang, ml, explain]);
  const all = [...words, ...questions];
  const sitting = all.filter((c) => r.marks[c.id] === "einfach").length;

  // Notieren
  const [wText, setWText] = useState("");
  const [wMeaning, setWMeaning] = useState("");
  const [qText, setQText] = useState("");
  const addWord = (e: FormEvent) => {
    e.preventDefault();
    if (!wText.trim()) return;
    noteWord(wText.trim(), wMeaning.trim(), lang, roomId);
    setWText("");
    setWMeaning("");
  };
  const addQuestion = (e: FormEvent) => {
    e.preventDefault();
    if (!qText.trim()) return;
    noteQuestion(qText.trim(), lang, roomId);
    setQText("");
  };

  // Abfrage
  const [deck, setDeck] = useState<Card[]>([]);
  const [pos, setPos] = useState(0);
  const [shown, setShown] = useState(false);
  const [draft, setDraft] = useState("");
  const [tally, setTally] = useState<Record<RecallMark, number>>({ schwer: 0, mittel: 0, einfach: 0 });
  const start = (only?: RecallMark) => {
    const pool = only ? all.filter((c) => r.marks[c.id] === only) : all;
    const sorted = [...pool].sort((a, b) => ORDER[r.marks[a.id] ?? "neu"] - ORDER[r.marks[b.id] ?? "neu"]);
    setDeck(sorted);
    setPos(0);
    setShown(false);
    setDraft("");
    setTally({ schwer: 0, mittel: 0, einfach: 0 });
    setView("abfrage");
  };
  const card = deck[pos];
  const reveal = () => {
    if (card && draft.trim()) setRecallAnswer(card.id, draft.trim());
    setShown(true);
  };
  const rate = (m: RecallMark) => {
    if (!card) return;
    setRecallMark(card.id, m);
    setTally((x) => ({ ...x, [m]: x[m] + 1 }));
    setPos((p) => p + 1);
    setShown(false);
    setDraft("");
  };
  const prevAnswer = card ? r.answers[card.id] : undefined;
  const isQuestion = card && (card.kind === "question" || card.kind === "own" || (card.kind === "noted" && !card.answer));

  const kindLabel = (k: CardKind) => (k === "word" ? t("Wort aus dem Raum", "Word from the room") : k === "noted" ? t("Notiertes Wort", "Noted word") : k === "own" ? t("Eigene Frage", "Your question") : t("Denkfrage", "Thinking question"));

  return (
    <aside data-sr-hud aria-label={t("Fragenkatalog", "Question catalogue")} className={`${PANEL} absolute bottom-4 right-4 top-[8.5rem] flex w-[27rem] flex-col overflow-hidden`}>
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">Active Recall · {langName}</p>
          <h3 className="mt-1.5 text-[1.35rem] font-semibold leading-tight tracking-[-0.03em]">{t("Fragenkatalog", "Question catalogue")}</h3>
        </div>
        <button type="button" onClick={onClose} className="-mr-2 -mt-1 rounded-full px-2 text-xl leading-none text-[#1C120C]/50 hover:text-[#1C120C]" aria-label={t("Schließen", "Close")}>
          ×
        </button>
      </div>

      {view === "katalog" ? (
        <>
          <div className="mx-5 mt-4 flex gap-1 rounded-full bg-[#1C120C]/6 p-1" role="tablist" aria-label={t("Umfang", "Scope")}>
            {(
              [
                ["room", t(`Raum ${room.letter}`, `Room ${room.letter}`)],
                ["all", t("Alle besuchten Räume", "All visited rooms")],
              ] as [Scope, string][]
            ).map(([s, label]) => (
              <button key={s} type="button" role="tab" aria-selected={scope === s} onClick={() => setScope(s)} className={`${CHIP} flex-1 ${scope === s ? "bg-white text-[#1C120C] shadow-sm" : "text-[#1C120C]/60 hover:text-[#1C120C]"}`}>
                {label}
              </button>
            ))}
          </div>

          <div className="mt-4 flex-1 overflow-y-auto px-5 pb-4">
            <section>
              <h4 className="flex items-baseline justify-between text-[0.78rem] font-semibold uppercase tracking-[0.14em] text-[#1C120C]/55">
                <span>{t("Wörter", "Words")}</span>
                <span className="font-mono text-[0.72rem] normal-case tracking-normal">{words.length}</span>
              </h4>
              {words.length === 0 ? (
                <p className="mt-2 rounded-xl bg-[#1C120C]/4 px-3 py-3 text-[0.85rem] leading-snug text-[#4A2A18]">
                  {t("Klick Gegenstände im Raum an – jedes Wort, das du dir ansiehst, landet hier. Oder notier dir unten eigene.", "Click objects in the room – every word you look at lands here. Or note your own below.")}
                </p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {words.map((c) => (
                    <li key={c.id} className={`group flex items-center gap-1.5 rounded-full bg-white py-1 pl-2.5 pr-1 text-[0.84rem] ${c.kind === "noted" ? "outline-dashed outline-1 outline-[#C65220]/45" : "ring-1 ring-[#1C120C]/10"}`}>
                      <MarkDot mark={r.marks[c.id]} />
                      <span lang={lang} className="font-semibold">
                        {c.answer ?? c.prompt}
                      </span>
                      {c.answer && <span className="text-[0.74rem] text-[#1C120C]/45">{c.prompt}</span>}
                      <button type="button" onClick={c.remove} className="flex h-5 w-5 items-center justify-center rounded-full text-[#1C120C]/30 hover:bg-[#1C120C]/8 hover:text-[#1C120C]" aria-label={t("Entfernen", "Remove")}>
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={addWord} className="mt-2.5 flex gap-1.5">
                <input value={wText} onChange={(e) => setWText(e.target.value)} lang={lang} placeholder={t(`Wort auf ${langName}`, `Word in ${langName}`)} className={`${INPUT} flex-[1.1]`} />
                <input value={wMeaning} onChange={(e) => setWMeaning(e.target.value)} placeholder={t("Bedeutung", "Meaning")} className={`${INPUT} flex-1`} />
                <button type="submit" disabled={!wText.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1C120C] text-lg font-semibold text-white hover:bg-[#3A2216] disabled:opacity-30" aria-label={t("Wort notieren", "Note word")}>
                  +
                </button>
              </form>
            </section>

            <section className="mt-6">
              <h4 className="flex items-baseline justify-between text-[0.78rem] font-semibold uppercase tracking-[0.14em] text-[#1C120C]/55">
                <span>{t("Fragen", "Questions")}</span>
                <span className="font-mono text-[0.72rem] normal-case tracking-normal">{questions.length}</span>
              </h4>
              <div className="mt-2 space-y-3">
                {rooms.map((id) => {
                  const list = questions.filter((q) => q.room === id);
                  return (
                    <div key={id}>
                      {rooms.length > 1 && (
                        <p className="mb-1 text-[0.72rem] font-semibold text-[#C65220]">
                          {roomById(id).letter} · {t(roomById(id).title.de, roomById(id).title.en)}
                        </p>
                      )}
                      <ol className="space-y-1.5">
                        {list.map((q, i) => (
                          <li key={q.id} className={`group flex items-start gap-2.5 rounded-xl bg-white px-3 py-2 ring-1 ${q.kind === "own" ? "ring-[#C65220]/30" : "ring-[#1C120C]/8"}`}>
                            <span className="mt-[0.3rem]">
                              <MarkDot mark={r.marks[q.id]} />
                            </span>
                            <span lang={lang} className="flex-1 font-serif text-[0.9rem] leading-snug">
                              {q.prompt}
                            </span>
                            {q.remove ? (
                              <button type="button" onClick={q.remove} className="-mr-1 rounded-full px-1 text-[#1C120C]/30 hover:text-[#1C120C]" aria-label={t("Frage entfernen", "Remove question")}>
                                ×
                              </button>
                            ) : (
                              <span className="font-mono text-[0.68rem] font-bold text-[#F26A21]/70">{i + 1}</span>
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={addQuestion} className="mt-2.5 flex gap-1.5">
                <input value={qText} onChange={(e) => setQText(e.target.value)} lang={lang} placeholder={t("Eigene Frage notieren …", "Note your own question …")} className={`${INPUT} flex-1`} />
                <button type="submit" disabled={!qText.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1C120C] text-lg font-semibold text-white hover:bg-[#3A2216] disabled:opacity-30" aria-label={t("Frage notieren", "Note question")}>
                  +
                </button>
              </form>
            </section>

            <p className="mt-5 flex items-center gap-3 text-[0.72rem] text-[#1C120C]/50">
              <span className="flex items-center gap-1.5">
                <MarkDot mark="schwer" /> {t("schwer", "hard")}
              </span>
              <span className="flex items-center gap-1.5">
                <MarkDot mark="mittel" /> {t("mittel", "medium")}
              </span>
              <span className="flex items-center gap-1.5">
                <MarkDot mark="einfach" /> {t("sitzt", "got it")}
              </span>
              <span className="flex items-center gap-1.5">
                <MarkDot /> {t("neu", "new")}
              </span>
            </p>
          </div>

          <div className="border-t border-[#1C120C]/8 bg-[#FFF8F0]/80 p-4">
            <div className="mb-3 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1C120C]/8">
                <div className="h-full rounded-full bg-[#F26A21] transition-[width] duration-500" style={{ width: `${all.length ? (sitting / all.length) * 100 : 0}%` }} />
              </div>
              <span className="text-[0.75rem] font-semibold text-[#1C120C]/60">{t(`${sitting} von ${all.length} sitzen`, `${sitting} of ${all.length} mastered`)}</span>
            </div>
            <button type="button" onClick={() => start()} disabled={all.length === 0} className={`${CHIP} w-full bg-[#F26A21] py-2.5 text-[0.88rem] text-white hover:bg-[#C65220] disabled:opacity-50`}>
              {t(`Abfrage starten · ${all.length} Karten`, `Start recall · ${all.length} cards`)}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="mx-5 mt-4 flex items-center gap-3">
            <button type="button" onClick={() => setView("katalog")} className={`${CHIP} -ml-2 px-2 text-[#1C120C]/60 hover:text-[#1C120C]`}>
              ← {t("Katalog", "Catalogue")}
            </button>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1C120C]/8">
              <div className="h-full rounded-full bg-[#F26A21] transition-[width] duration-300" style={{ width: `${deck.length ? (Math.min(pos, deck.length) / deck.length) * 100 : 0}%` }} />
            </div>
            <span className="font-mono text-[0.75rem] text-[#1C120C]/55">
              {Math.min(pos + 1, deck.length)}/{deck.length}
            </span>
          </div>

          {card ? (
            <div className="flex flex-1 flex-col overflow-y-auto px-5 pb-4 pt-4">
              <div key={card.id} className="rc-in flex flex-1 flex-col rounded-2xl bg-white p-5 ring-1 ring-[#1C120C]/8">
                <p className="flex items-center justify-between text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#C65220]/80">
                  <span>{kindLabel(card.kind)}</span>
                  <span className="text-[#1C120C]/40">{roomById(card.room).letter}</span>
                </p>

                {isQuestion ? (
                  <>
                    <div className="mt-3 flex items-start gap-2">
                      <p lang={card.promptLang} className="flex-1 font-serif text-[1.22rem] leading-[1.4] text-[#1C120C]">
                        {card.prompt}
                      </p>
                      <SpeakButton onClick={() => speak(card.prompt, lang)} label={t("Anhören", "Listen")} />
                    </div>
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      lang={lang}
                      rows={4}
                      readOnly={shown}
                      placeholder={t(`Antworte auf ${langName} – laut oder hier notiert …`, `Answer in ${langName} – out loud or noted here …`)}
                      className="mt-4 w-full resize-none rounded-xl bg-[#FBF6EE] px-3 py-2.5 text-[0.9rem] leading-snug ring-1 ring-[#1C120C]/8 placeholder:text-[#1C120C]/35 focus:outline-none focus:ring-2 focus:ring-[#F26A21]"
                    />
                    {shown && (
                      <div className="rc-in mt-4 space-y-3 border-t border-[#1C120C]/8 pt-4">
                        {card.translation && <p className="text-[0.86rem] leading-snug text-[#6B3B24]">{card.translation}</p>}
                        {card.help && (
                          <div className="flex flex-wrap gap-1.5">
                            {card.help.map((h) => (
                              <span key={h} lang={lang} className="rounded-full bg-[#F26A21]/10 px-2.5 py-1 text-[0.8rem] font-semibold text-[#7A2E0E]">
                                {h}
                              </span>
                            ))}
                          </div>
                        )}
                        {prevAnswer && prevAnswer !== draft.trim() && (
                          <div className="rounded-xl bg-[#1C120C]/4 px-3 py-2">
                            <p className="text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-[#1C120C]/45">{t("Deine Antwort vom letzten Mal", "Your answer last time")}</p>
                            <p lang={lang} className="mt-1 whitespace-pre-line text-[0.86rem] leading-snug">
                              {prevAnswer}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
                    <p className="text-[1.6rem] font-semibold tracking-[-0.02em] text-[#1C120C]">{card.prompt}</p>
                    <p className="mt-1.5 text-[0.82rem] text-[#1C120C]/50">{t(`Wie heißt das auf ${langName}?`, `What is it in ${langName}?`)}</p>
                    {shown && (
                      <div className="rc-in mt-6 flex items-center gap-2">
                        <p lang={lang} className="text-[2rem] font-semibold tracking-[-0.03em] text-[#C65220]">
                          {card.answer}
                        </p>
                        <SpeakButton onClick={() => speak(card.answer ?? "", lang)} label={t("Anhören", "Listen")} />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4">
                {!shown ? (
                  <button type="button" onClick={reveal} className={`${CHIP} w-full bg-[#1C120C] py-2.5 text-[0.88rem] text-white hover:bg-[#3A2216]`}>
                    {t("Aufdecken", "Reveal")}
                  </button>
                ) : (
                  <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("Wie gut wusstest du es?", "How well did you know it?")}>
                    {(
                      [
                        ["schwer", t("Schwer", "Hard"), "bg-[#F26A21] text-white hover:bg-[#C65220]"],
                        ["mittel", t("Mittel", "Medium"), "bg-[#F26A21]/15 text-[#7A2E0E] hover:bg-[#F26A21]/25"],
                        ["einfach", t("Einfach", "Easy"), "bg-[#1C120C] text-white hover:bg-[#3A2216]"],
                      ] as [RecallMark, string, string][]
                    ).map(([m, label, cls]) => (
                      <button key={m} type="button" onClick={() => rate(m)} className={`${CHIP} py-2.5 text-[0.85rem] ${cls}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rc-in flex flex-1 flex-col items-center justify-center px-8 text-center">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Durchgang geschafft", "Round complete")}</p>
              <p className="mt-2 text-[1.5rem] font-semibold tracking-[-0.03em]">{t(`${deck.length} Karten abgerufen`, `${deck.length} cards recalled`)}</p>
              <div className="mt-5 grid w-full grid-cols-3 gap-2">
                {(
                  [
                    ["schwer", t("Schwer", "Hard")],
                    ["mittel", t("Mittel", "Medium")],
                    ["einfach", t("Einfach", "Easy")],
                  ] as [RecallMark, string][]
                ).map(([m, label]) => (
                  <div key={m} className="rounded-xl bg-white py-3 ring-1 ring-[#1C120C]/8">
                    <p className="text-[1.4rem] font-semibold">{tally[m]}</p>
                    <p className="text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-[#1C120C]/50">{label}</p>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-[0.85rem] leading-snug text-[#4A2A18]">
                {tally.schwer > 0
                  ? t("Was schwer war, holst du am besten gleich noch einmal ab – das festigt die Verbindung.", "Recall the hard ones once more right away – that strengthens the connection.")
                  : t("Stark! Morgen noch einmal abrufen, dann sitzt es langfristig.", "Strong! Recall again tomorrow and it will stick for the long term.")}
              </p>
              <div className="mt-5 flex w-full gap-2">
                {tally.schwer > 0 && (
                  <button type="button" onClick={() => start("schwer")} className={`${CHIP} flex-1 bg-[#F26A21] py-2.5 text-white hover:bg-[#C65220]`}>
                    {t("Schwere nochmal", "Hard ones again")}
                  </button>
                )}
                <button type="button" onClick={() => setView("katalog")} className={`${CHIP} flex-1 bg-[#1C120C]/6 py-2.5 hover:bg-[#1C120C]/12`}>
                  {t("Zum Katalog", "To the catalogue")}
                </button>
              </div>
            </div>
          )}
        </>
      )}
      <style>{`.rc-in { animation: rcIn .35s ease; } @keyframes rcIn { from { opacity: 0; transform: translateY(6px); } } [data-motion="reduce"] .rc-in { animation: none; }`}</style>
    </aside>
  );
}

function SpeakButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F26A21]/10 text-[#C65220] hover:bg-[#F26A21]/20">
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
        <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
        <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </button>
  );
}
