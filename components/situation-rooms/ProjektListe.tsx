"use client";

import { useContext } from "react";
import { OPERATOREN, nachOperator } from "@/lib/situation-rooms/operatoren";
import { mediumName, mediumVon } from "@/lib/situation-rooms/projekt";
import type { RoomTask } from "@/lib/situation-rooms/rooms";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import { useRoomT, useRoomTv } from "./room-t";
import { TaskLang } from "./task-lang-ui";

/**
 * Die Projekte des Raums, geordnet nach Anforderungsbereich und Operator (über jedem Operator steht
 * sein AFB). Eine Aufgabe ist
 * höchstens aufgeklappt; „Aufgabe beginnen“ führt sofort in den Projektmodus.
 */
export function ProjektListe({ list, offen, onOffen, onBeginnen }: { list: RoomTask[]; offen: string | null; onOffen: (id: string | null) => void; onBeginnen: (task: RoomTask) => void }) {
  const t = useRoomT();
  const tv = useRoomTv();
  const { room, lang, german } = useContext(TaskLang);
  const anzeige = german ? "de" : lang;
  return (
    <div className="mt-2">
      {nachOperator(list).map((g) => (
        <section key={g.afb ?? "ohne"} className="mt-3 first:mt-1">
          {g.operatoren.map((o) => (
            <div key={o.id ?? "ohne"} className="mt-2 border-t border-[#1C120C]/12 first:mt-0">
              {/* über dem Operator: sein Anforderungsbereich */}
              <p className="pt-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#1C120C]/50">{g.afb ? tv("AFB {n}", "Level {n}", { n: g.afb }) : t("Weitere Aufgaben", "More tasks")}</p>
              {o.id && (
                <p lang={anzeige} className="text-[0.86rem] font-semibold text-[#C65220]">
                  {OPERATOREN[o.id][anzeige]}
                </p>
              )}
              <ul>
                {o.aufgaben.map((task) => {
                  const auf = offen === task.id;
                  const tx = (f: "title" | "body" | "hint") => taskIn(room, task, f, lang, german);
                  const titel = tx("title");
                  const m = mediumName(room, mediumVon(room, task));
                  return (
                    <li key={task.id} className="border-b border-[#1C120C]/8 last:border-b-0">
                      <button
                        type="button"
                        onClick={() => onOffen(auf ? null : task.id)}
                        aria-expanded={auf}
                        aria-controls={`projekt-${task.id}`}
                        className="group flex w-full items-start gap-3 py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
                      >
                        <span lang={anzeige} className={`min-w-0 flex-1 text-[0.92rem] leading-snug transition-colors group-hover:text-[#C65220] ${auf ? "text-[#C65220]" : "text-[#3A2216]"}`}>
                          {titel && <span className="block font-semibold">{titel}</span>}
                          <span className={`block ${auf ? "" : "line-clamp-2"}`}>{tx("body")}</span>
                        </span>
                        <svg viewBox="0 0 16 16" aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 text-[#C65220] transition-transform motion-reduce:transition-none ${auf ? "rotate-180" : ""}`}>
                          <path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                      {auf && (
                        <div id={`projekt-${task.id}`} className="pb-4">
                          {tx("hint") && (
                            <p className="mb-3 border-l-2 border-[#F26A21] pl-3 text-[0.86rem] leading-[1.45] text-[#6B3B24]">
                              <span className="font-semibold text-[#C65220]">{t("Tipp: ", "Tip: ")}</span>
                              <span lang={anzeige}>{tx("hint")}</span>
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[0.8rem] text-[#1C120C]/60">
                              {t("Bearbeitung", "Work with")}: <span className="font-semibold text-[#1C120C]/80">{t(m.de, m.en)}</span>
                            </span>
                            <button type="button" onClick={() => onBeginnen(task)} className="rounded-[2px] bg-[#F26A21] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#C65220]">
                              {t("Aufgabe beginnen", "Start task")}
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
