"use client";

/**
 * Projektmodus, am Ende: das Ergebnis als Ganzes. Es zeigt, was die lernende Person ins Ergebnis
 * gewählt hat – Text, Aufnahmen, Whiteboard, den Stand im Modell, Karten aus Recall und Notizen zu
 * den gelesenen Texten – in dieser Reihenfolge, wie ein Blatt. Darunter (im Auftrag) die Abgabe.
 */

import { useContext, useEffect, useState, type ReactNode } from "react";
import type { RoomId, RoomTask } from "@/lib/situation-rooms/rooms";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import { operatorVon } from "@/lib/situation-rooms/operatoren";
import { VOCAB, type TargetLang } from "@/lib/situation-rooms/vocab";
import { recallOf, useSituationState } from "@/lib/situation-rooms/store";
import { aufnahmenVon, type Aufnahme } from "@/lib/situation-rooms/aufnahmen";
import { loadAnn } from "@/lib/situation-rooms/pdf-annotate";
import { modellZusammenfassung } from "@/lib/schule/modell-stand";
import type { ModellStand } from "@/lib/schule/typen";
import type { GelesenerText, Teil } from "@/lib/situation-rooms/ergebnis";
import { contentBox, renderBoard, type BoardDoc } from "./whiteboard/model";
import { useRoomT, useRoomTv } from "./room-t";
import { AufnahmeZeile } from "./ProjektModus";
import { TaskLang } from "./task-lang-ui";

/** Whiteboard als Bild, so groß wie gezeichnet (höchstens 1600 px breit) */
async function boardBild(doc: BoardDoc) {
  const box = contentBox(doc);
  if (!box) return null;
  const k = Math.min(1, 1600 / (box.w + 120));
  return renderBoard(doc, Math.round((box.w + 120) * k), Math.round((box.h + 120) * k), { pad: 60 * k, maxScale: k });
}

const LABEL = "text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[#C65220]";
const LEER = "mt-2 text-[0.86rem] text-[#1C120C]/45";

export function ProjektErgebnis({
  roomId,
  task,
  lang,
  teile,
  teilName,
  text,
  aufnahmeScope,
  board,
  modellAn,
  texte,
  hinweis,
  unten,
}: {
  roomId: RoomId;
  task: RoomTask;
  lang: TargetLang;
  /** gewählte Teile, in der Reihenfolge des Blatts */
  teile: Teil[];
  teilName: (t: Teil) => string;
  text: string;
  aufnahmeScope: string;
  /** Whiteboard der Aufgabe beim Öffnen des Ergebnisses */
  board: BoardDoc | null;
  modellAn: boolean;
  texte: GelesenerText[];
  /** was davon wohin geht (im Auftrag: an die Lehrkraft) */
  hinweis: string;
  unten?: ReactNode;
}) {
  const t = useRoomT();
  const tv = useRoomTv();
  const tl = useContext(TaskLang);
  const txLang = tl.german ? "de" : tl.lang;
  const op = operatorVon(task);
  const r = recallOf(useSituationState());

  const [aufnahmen, setAufnahmen] = useState<Aufnahme[] | null>(null);
  const [bild, setBild] = useState<string | null | undefined>(undefined);
  const [modell, setModell] = useState<ModellStand | null | undefined>(undefined);

  const mitSprechen = teile.includes("sprechen");
  const mitBoard = teile.includes("whiteboard");
  const mitModell = teile.includes("modell") && modellAn;
  useEffect(() => {
    let alive = true;
    if (mitSprechen) aufnahmenVon(aufnahmeScope).then((l) => alive && setAufnahmen(l));
    if (mitBoard)
      (board ? boardBild(board) : Promise.resolve(null))
        .then((cv) => alive && setBild(cv ? cv.toDataURL("image/png") : null))
        .catch(() => alive && setBild(null));
    if (mitModell) modellZusammenfassung(roomId).then((m) => alive && setModell(m));
    return () => {
      alive = false;
    };
  }, [mitSprechen, mitBoard, mitModell, aufnahmeScope, board, roomId]);

  const from: TargetLang = lang === "de" ? "en" : "de";
  const karten = [
    ...r.words.filter((w) => w.lang === lang && w.room === roomId).map((w) => ({ id: `w:${w.key}`, mk: `${lang}:w:${w.key}`, q: VOCAB[w.key][from], a: VOCAB[w.key][lang] })),
    ...r.cards.filter((c) => c.lang === lang && c.room === roomId).map((c) => ({ id: c.id, mk: c.id, q: c.q, a: c.a })),
  ];
  const markName = { schwer: t("schwer", "hard"), mittel: t("mittel", "medium"), leicht: t("leicht", "easy") };

  const woerter = text.trim() ? text.trim().split(/\s+/).length : 0;

  const abschnitt = (teil: Teil): ReactNode => {
    switch (teil) {
      case "text":
        return text.trim() ? (
          <>
            <p lang={lang} className="mt-2 whitespace-pre-line text-[1rem] leading-[1.6] text-[#1C120C]">
              {text}
            </p>
            <p className="mt-2 text-[0.74rem] text-[#1C120C]/50">{tv("{n} Wörter", "{n} words", { n: woerter })}</p>
          </>
        ) : (
          <p className={LEER}>{t("Noch nichts geschrieben.", "Nothing written yet.")}</p>
        );
      case "sprechen":
        return aufnahmen === null ? null : aufnahmen.length ? (
          <ol className="mt-2 space-y-2">
            {aufnahmen.map((a, i) => (
              <AufnahmeZeile key={a.id} a={a} nr={aufnahmen.length - i} />
            ))}
          </ol>
        ) : (
          <p className={LEER}>{t("Noch keine Aufnahme.", "No recording yet.")}</p>
        );
      case "whiteboard":
        return bild === undefined ? null : bild ? (
          // eslint-disable-next-line @next/next/no-img-element -- Bild aus dem Whiteboard (data:), nicht optimierbar
          <img src={bild} alt={t("Dein Whiteboard", "Your whiteboard")} className="mt-2 block h-auto max-w-full border border-[#1C120C]/12 bg-[#FBF8F3]" />
        ) : (
          <p className={LEER}>{t("Das Whiteboard ist noch leer.", "The whiteboard is still empty.")}</p>
        );
      case "modell":
        if (!modellAn) return <p className={LEER}>{t("Das Modell ist für diesen Auftrag ausgeschaltet.", "The model is switched off for this assignment.")}</p>;
        return modell === undefined ? null : modell?.zeilen.length ? (
          <ul className="mt-2 space-y-1 text-[0.9rem] leading-[1.45] text-[#3A2216]">
            {modell.zeilen.map((z, i) => (
              <li key={i} lang="de">
                {z}
              </li>
            ))}
          </ul>
        ) : (
          <p className={LEER}>{t("Im Modell ist noch nichts passiert.", "Nothing has happened in the model yet.")}</p>
        );
      case "recall":
        return karten.length ? (
          <table className="mt-2 w-full border-collapse text-[0.9rem]">
            <tbody>
              {karten.map((k) => (
                <tr key={k.id} className="border-t border-[#1C120C]/10 first:border-t-0">
                  <td className="py-1.5 pr-3 align-top text-[#1C120C]/70">{k.q}</td>
                  <td lang={lang} className="py-1.5 pr-3 align-top font-semibold">
                    {k.a}
                  </td>
                  <td className="w-16 py-1.5 text-right align-top text-[0.74rem] text-[#1C120C]/50">{r.marks[k.mk] ? markName[r.marks[k.mk]!] : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={LEER}>{t("Noch keine Karten in diesem Raum.", "No cards in this room yet.")}</p>
        );
      case "regal":
        return texte.length ? (
          <ul className="mt-2 space-y-3">
            {texte.map((d) => {
              const ann = loadAnn(d.id);
              const notizen = ann.notes.filter((n) => n.text.trim()).sort((x, y) => x.page - y.page || x.y - y.y);
              return (
                <li key={d.id}>
                  <p className="text-[0.92rem] font-semibold">{d.name.replace(/\.pdf$/i, "")}</p>
                  <p className="text-[0.74rem] text-[#1C120C]/50">
                    {tv("{m} Markierungen · {n} Notizen", "{m} highlights · {n} notes", { m: ann.highlights.length, n: notizen.length })}
                  </p>
                  {notizen.length > 0 && (
                    <ul className="mt-1.5 space-y-1 border-l-2 border-[#F26A21]/50 pl-3 text-[0.88rem] leading-[1.45] text-[#3A2216]">
                      {notizen.map((n) => (
                        <li key={n.id}>
                          <span className="mr-1.5 text-[0.72rem] text-[#1C120C]/45">{tv("S. {n}", "p. {n}", { n: n.page })}</span>
                          {n.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={LEER}>{t("Noch keinen Text aus dem Bücherregal geöffnet.", "No text from the bookshelf opened yet.")}</p>
        );
    }
  };

  return (
    <article className="mx-auto w-full max-w-[46rem] border border-[#1C120C]/12 bg-white px-8 py-7 phone:border-x-0 phone:px-4 phone:py-5">
      {op && <p className="text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-[#1C120C]/50">{tv("AFB {n}", "Level {n}", { n: op.afb })}</p>}
      <p className={LABEL}>{op ? op[txLang] : t("Aufgabe", "Task")}</p>
      <p lang={txLang} className="mt-1.5 whitespace-pre-line text-[1.02rem] font-semibold leading-snug">
        {taskIn(tl.room, task, "body", tl.lang, tl.german)}
      </p>
      {teile.length === 0 && <p className={`${LEER} mt-6`}>{t("Wähle rechts aus, was zu deinem Ergebnis gehört.", "Choose on the right what belongs to your result.")}</p>}
      {teile.map((teil) => (
        <section key={teil} className="mt-6 border-t border-[#1C120C]/12 pt-4">
          <h3 className={LABEL}>{teilName(teil)}</h3>
          {abschnitt(teil)}
        </section>
      ))}
      <p className="mt-7 border-t border-[#1C120C]/12 pt-3 text-[0.76rem] leading-snug text-[#1C120C]/55">{hinweis}</p>
      {unten && <div className="mt-4">{unten}</div>}
    </article>
  );
}
