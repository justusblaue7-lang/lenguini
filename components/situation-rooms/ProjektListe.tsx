"use client";

import { useContext } from "react";
import { operatorVon } from "@/lib/situation-rooms/operatoren";
import type { RoomTask } from "@/lib/situation-rooms/rooms";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import { useRoomT } from "./room-t";
import { TaskLang } from "./task-lang-ui";

const KNOPF = "rounded-[2px] px-3.5 py-1.5 text-sm font-semibold transition-colors";

/**
 * Der Aufgabenpool des Raums: je Zeile nur Titel und Operator, aufgeklappt die ganze Aufgabe.
 * Es ist höchstens eine Aufgabe offen – sie ist das gewählte Projekt und steht auch am Whiteboard.
 */
export function ProjektListe({ list, offen, onOffen, onShow, onBoard }: { list: RoomTask[]; offen: string | null; onOffen: (id: string | null) => void; onShow?: (spot: string) => void; onBoard: () => void }) {
  const t = useRoomT();
  const { room, lang, german } = useContext(TaskLang);
  const anzeige = german ? "de" : lang;
  return (
    <ul className="mt-3 border-t border-[#1C120C]/12">
      {list.map((task) => {
        const auf = offen === task.id;
        const operator = operatorVon(room, task.id);
        const tx = (f: "title" | "body" | "hint") => taskIn(room, task, f, lang, german);
        return (
          <li key={task.id} className="border-b border-[#1C120C]/12">
            <button
              type="button"
              onClick={() => onOffen(auf ? null : task.id)}
              aria-expanded={auf}
              aria-controls={`projekt-${task.id}`}
              className="group flex min-h-14 w-full items-center gap-3 py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]"
            >
              <span lang={anzeige} className="min-w-0 flex-1">
                <span className={`block text-[0.98rem] font-semibold leading-snug transition-colors group-hover:text-[#C65220] ${auf ? "text-[#C65220]" : ""}`}>{tx("title")}</span>
                {operator && <span className="mt-0.5 block text-[0.82rem] leading-snug text-[#1C120C]/60">{operator[anzeige]}</span>}
              </span>
              <svg viewBox="0 0 16 16" aria-hidden="true" className={`h-4 w-4 shrink-0 text-[#C65220] transition-transform motion-reduce:transition-none ${auf ? "rotate-180" : ""}`}>
                <path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {auf && (
              <div id={`projekt-${task.id}`} className="pb-5">
                <p lang={anzeige} className="whitespace-pre-line text-[0.94rem] leading-[1.5] text-[#3A2216]">
                  {tx("body")}
                </p>
                <p className="mt-3 border-l-2 border-[#F26A21] pl-3 text-[0.86rem] leading-[1.45] text-[#6B3B24]">
                  <span className="font-semibold text-[#C65220]">{t("Tipp: ", "Tip: ")}</span>
                  <span lang={anzeige}>{tx("hint")}</span>
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={onBoard} className={`${KNOPF} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
                    {t("Am Whiteboard arbeiten", "Work on the whiteboard")}
                  </button>
                  {onShow && (
                    <button type="button" onClick={() => onShow(task.spot)} className={`${KNOPF} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
                      {t("Im Raum zeigen", "Show in room")}
                    </button>
                  )}
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
