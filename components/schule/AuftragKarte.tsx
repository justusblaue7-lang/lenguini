"use client";

/**
 * Aufgabe aus einem Auftrag der Lehrkraft im Raum: Aufgabenstellung (Zielsprache, „Auf Deutsch“),
 * Antwortfeld mit Wortzähler und automatischem Speichern, Whiteboard bzw. Modell, Abgeben und die
 * Rückmeldung der Lehrkraft. Alle Texte in der Raumsprache (room-i18n).
 */

import Image from "next/image";
import { useContext, useEffect, useRef, useState } from "react";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import type { RoomTask } from "@/lib/situation-rooms/rooms";
import { woerterIn, type Status } from "@/lib/schule/typen";
import { TaskLang, GermanToggle } from "@/components/situation-rooms/task-lang-ui";
import { useRoomT, useRoomTv } from "@/components/situation-rooms/room-t";
import type { Abgabefehler } from "@/lib/schule/abgleich";
import { useAuftrag, type AbgabeTeile } from "./AuftragKontext";
import { Fassungen, useSpeicherText } from "./Fassungen";

const CHIP = "rounded-[2px] px-3 py-1.5 text-[0.8rem] font-semibold transition-colors";

export function useStatusText() {
  const t = useRoomT();
  return (st: Status): [string, string] => {
    if (st === "approved") return [t("Bestanden", "Passed"), "bg-[#1C120C] text-[#F6A160]"];
    if (st === "submitted") return [t("Abgegeben – deine Lehrkraft prüft", "Submitted – your teacher is checking"), "bg-[#F6A160]/25 text-[#8F3A1F]"];
    if (st === "revise") return [t("Überarbeiten", "Revise"), "bg-[#C65220]/12 text-[#C65220]"];
    return [t("Offen", "Open"), "bg-[#1C120C]/6 text-[#1C120C]/60"];
  };
}

/** Abgeben einer Aufgabe mit Meldungen (Karte im Raum und Projektmodus) */
export function useAbgabe(tid: string, teile?: AbgabeTeile) {
  const t = useRoomT();
  const au = useAuftrag();
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState<Abgabefehler | "ok" | null>(null);
  const abgeben = async () => {
    if (!au) return;
    setBusy(true);
    setMeldung(null);
    const f = await au.abgeben(tid, teile);
    setBusy(false);
    setMeldung(f ?? "ok");
  };

  const fehlerText: Record<Abgabefehler, string> = {
    leer: t("Schreib zuerst etwas oder arbeite am Whiteboard.", "Write something first or work on the whiteboard."),
    geschlossen: t("Deine Lehrkraft hat die Abgabe geschlossen.", "Your teacher has closed submissions."),
    bestanden: t("Diese Aufgabe ist schon bestanden.", "This task has already been passed."),
    offline: t("Gerade offline – deine Arbeit ist gesichert. Gib ab, sobald du wieder online bist.", "Offline right now – your work is safe. Submit once you’re back online."),
    konflikt: t("Entscheide oben zuerst, welche Fassung gelten soll.", "First decide above which version to keep."),
    neuer: t("Du hast inzwischen auf einem anderen Gerät weitergearbeitet. Hier steht jetzt dein neuester Stand. Sieh ihn dir an und gib dann ab.", "You’ve since continued on another device. This is now your latest version. Check it, then submit."),
    "zu groß": t("Das Whiteboard ist zu groß zum Speichern. Nimm bitte ein paar Bilder heraus.", "The whiteboard is too large to save. Please remove a few images."),
    entfernt: t("Deine Lehrkraft hat diese Aufgabe entfernt. Änderungen werden nicht mehr gespeichert.", "Your teacher has removed this task. Changes are no longer saved."),
    abgemeldet: t("Du bist auf diesem Gerät nicht mehr angemeldet. Geh zurück zur Übersicht.", "You’re no longer signed in on this device. Go back to the overview."),
    fehler: t("Das hat nicht geklappt. Versuch es gleich noch einmal.", "That didn’t work. Please try again in a moment."),
  };

  return { busy, meldung, abgeben, fehlerText };
}

/** Im eigenen Feld nach oben rücken (scrollIntoView verschöbe auch den Raum dahinter) */
function rolleZu(el: HTMLElement | null) {
  const feld = el?.closest<HTMLElement>("[data-rolle]");
  if (el && feld) feld.scrollTop += el.getBoundingClientRect().top - feld.getBoundingClientRect().top - 12;
}

export function AuftragKarte({
  index,
  task,
  expanded,
  focus,
  onShow,
  onBeginnen,
  onBoard,
  onRegal,
  onModell,
  modellText,
}: {
  index: number;
  task: RoomTask;
  /** im Objekt-Panel: mit Tipp und Antwortfeld; in der Liste kompakt */
  expanded?: boolean;
  /** aus der Liste gewählt: nach oben rücken – bei jeder Wahl eine neue Zahl, 0 = nicht gewählt */
  focus?: number;
  onShow?: () => void;
  /** in den Projektmodus */
  onBeginnen?: () => void;
  onBoard?: () => void;
  /** nur wenn die Lehrkraft Texte ins Bücherregal gestellt hat */
  onRegal?: () => void;
  onModell?: () => void;
  /** Beschriftung, etwa „Stadtmodell öffnen“ */
  modellText?: string;
}) {
  const t = useRoomT();
  const tv = useRoomTv();
  const tl = useContext(TaskLang);
  const au = useAuftrag();
  const statusText = useStatusText();
  const speicherText = useSpeicherText();
  const { busy, meldung, abgeben, fehlerText } = useAbgabe(task.id);
  const karte = useRef<HTMLLIElement>(null);
  const frage = useRef<HTMLDivElement>(null);
  const gerollt = useRef(0);
  const zweiFassungen = !!au?.konflikt(task.id);
  // Gewählte Aufgabe nach oben rücken. Gibt es zwei Fassungen, zählt zuerst die Frage danach – auch
  // wenn sie erst eben entstanden ist (dann aber nicht, während hier jemand tippt)
  useEffect(() => {
    if (!focus) return;
    const neu = gerollt.current !== focus;
    gerollt.current = focus;
    const tippt = document.activeElement instanceof HTMLTextAreaElement;
    if (zweiFassungen && (neu || !tippt)) rolleZu(frage.current);
    else if (neu) rolleZu(karte.current);
  }, [focus, zweiFassungen]);
  if (!au) return null;
  const q = au.quelle(task.id);
  const st = au.status[task.id] ?? "open";
  const tx = (f: "title" | "body" | "hint") => taskIn(tl.room, task, f, tl.lang, tl.german);
  const txLang = tl.german ? "de" : tl.lang;
  const text = au.text(task.id);
  const n = woerterIn(text);
  const soll = q?.woerter ?? 0;
  const rm = au.rueckmeldung(task.id);
  const zu = !au.a.offen;
  const fertig = st === "approved";
  const darf = !au.vorschau && !zu && !fertig;
  const neu = st === "submitted" && au.neuSeitAbgabe(task.id);
  const [label, cls] = statusText(st);
  const konflikt = au.konflikt(task.id);
  const speicher = speicherText(au.zustand(task.id), au.fehler(task.id));
  const art = q?.bearbeitung ?? "text";

  return (
    <li ref={karte} className={`list-none rounded-[2px] border p-4 ${fertig ? "border-[#1C120C]/10 bg-white/70" : "border-[#1C120C]/12 bg-white"}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#C65220]/80">
          {t("Aufgabe", "Task")} {index + 1}
        </p>
        <span className={`shrink-0 rounded-[2px] px-2 py-0.5 text-[0.68rem] font-semibold ${cls}`}>{label}</span>
      </div>
      <div className="mt-1.5 flex items-start justify-between gap-3">
        <p lang={txLang} className="font-semibold leading-snug">
          {tx("title")}
        </p>
        {expanded && <GermanToggle className="-mt-0.5" />}
      </div>
      <p lang={txLang} className={`mt-1 whitespace-pre-line text-[0.88rem] leading-[1.45] text-[#4A2A18] ${expanded ? "" : "line-clamp-3"}`}>
        {tx("body")}
      </p>
      {expanded && tx("hint") && (
        <p className="mt-2 flex gap-2 rounded-[2px] bg-[#F26A21]/8 px-2.5 py-2 text-[0.82rem] leading-5 text-[#6B3B24]">
          <span className="relative mt-0.5 h-5 w-5 shrink-0 overflow-hidden rounded-[2px] bg-[#F26A21]">
            <Image src="/lenguini-face.png" width={20} height={20} alt="" className="h-full w-full object-cover" />
          </span>
          <span lang={txLang} className="whitespace-pre-line">
            {tx("hint")}
          </span>
        </p>
      )}

      {rm && (
        <div className="mt-3 border-l-2 border-[#F26A21] bg-[#FFF4EA] px-3 py-2">
          <p className="text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-[#C65220]">{t("Rückmeldung deiner Lehrkraft", "Feedback from your teacher")}</p>
          <p lang="de" className="mt-1 whitespace-pre-line text-[0.88rem] leading-[1.45] text-[#3A2216]">
            {rm.text}
          </p>
        </div>
      )}

      {konflikt &&
        (expanded ? (
          <div ref={frage}>
            <Fassungen tid={task.id} />
          </div>
        ) : (
          <p className="mt-2 text-[0.82rem] font-semibold text-[#A3360F]">{t("Zwei Fassungen – öffne die Aufgabe und entscheide, welche gilt.", "Two versions – open the task and decide which one to keep.")}</p>
        ))}

      {expanded && (
        <div className="mt-3">
          <label className="block text-[0.74rem] font-semibold text-[#1C120C]/60" htmlFor={`antwort-${task.id}`}>
            {art === "whiteboard"
              ? t("Notiz zu deinem Whiteboard (freiwillig)", "Note on your whiteboard (optional)")
              : art === "modell"
                ? t("Beschreibe, was du im Modell gemacht hast", "Describe what you did in the model")
                : t("Deine Antwort", "Your answer")}
          </label>
          <textarea
            id={`antwort-${task.id}`}
            lang={au.a.sprache}
            value={text}
            readOnly={!darf && !au.vorschau}
            disabled={au.vorschau}
            onChange={(e) => au.setText(task.id, e.target.value)}
            rows={art === "text" ? 7 : 3}
            maxLength={20000}
            spellCheck={false}
            autoCorrect="off"
            placeholder={au.vorschau ? t("Vorschau: Hier schreiben die Lernenden ihre Antwort.", "Preview: students write their answer here.") : undefined}
            className="mt-1 block w-full resize-y rounded-[2px] border border-[#1C120C]/15 bg-white px-3 py-2 text-base leading-[1.45] text-[#1C120C] outline-none focus:border-[#F26A21] disabled:bg-[#1C120C]/4 read-only:bg-[#1C120C]/4"
          />
          <div className="mt-1 flex items-center justify-between gap-3 text-[0.74rem] text-[#1C120C]/55">
            <span>{soll ? tv("{n} von etwa {soll} Wörtern", "{n} of about {soll} words", { n, soll }) : tv("{n} Wörter", "{n} words", { n })}</span>
            <span aria-live="polite" className={speicher?.problem ? "font-semibold text-[#A3360F]" : undefined}>
              {speicher?.text}
            </span>
          </div>
          {speicher?.problem && !konflikt && <p className="mt-1 text-[0.8rem] leading-snug text-[#A3360F]">{speicher.problem}</p>}
          {art === "modell" && modellText && (
            <p className="mt-1.5 text-[0.78rem] leading-snug text-[#1C120C]/60">{t("Beim Abgeben bekommt deine Lehrkraft dazu eine kurze Zusammenfassung von dem, was du im Modell gemacht hast.", "When you submit, your teacher also gets a short summary of what you did in the model.")}</p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {onBeginnen && !fertig && (
          <button type="button" onClick={onBeginnen} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
            {t("Aufgabe beginnen", "Start task")}
          </button>
        )}
        {onShow && (
          <button type="button" onClick={onShow} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
            {expanded ? t("Im Raum zeigen", "Show in room") : t("Zur Aufgabe", "Go to the task")}
          </button>
        )}
        {onBoard && (
          <button type="button" onClick={onBoard} className={`${CHIP} ${art === "whiteboard" ? "bg-[#1C120C] text-white hover:bg-[#3A2216]" : "bg-[#1C120C]/6 hover:bg-[#1C120C]/12"}`}>
            {t("Am Whiteboard arbeiten", "Work on the whiteboard")}
          </button>
        )}
        {onRegal && (
          <button type="button" onClick={onRegal} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
            {t("Texte im Bücherregal", "Texts on the bookshelf")}
          </button>
        )}
        {onModell && modellText && (
          <button type="button" onClick={onModell} className={`${CHIP} ${art === "modell" ? "bg-[#1C120C] text-white hover:bg-[#3A2216]" : "bg-[#1C120C]/6 hover:bg-[#1C120C]/12"}`}>
            {modellText}
          </button>
        )}
        {expanded && darf && (st !== "submitted" || neu) && (
          <button type="button" onClick={abgeben} disabled={busy} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220] disabled:opacity-60`}>
            {st === "submitted" || st === "revise" ? t("Neu abgeben", "Submit again") : t("Abgeben", "Submit")}
          </button>
        )}
      </div>
      {expanded && zu && !fertig && <p className="mt-2 text-[0.8rem] text-[#8F3A1F]">{t("Deine Lehrkraft hat die Abgabe geschlossen.", "Your teacher has closed submissions.")}</p>}
      {expanded && meldung && meldung !== "ok" && (
        <p role="alert" className="mt-2 text-[0.82rem] leading-snug text-[#A3360F]">
          {fehlerText[meldung]}
        </p>
      )}
      {expanded && meldung === "ok" && st === "submitted" && <p className="mt-2 text-[0.82rem] text-[#4f6a44]">{t("Abgegeben. Deine Lehrkraft sieht jetzt deine Arbeit.", "Submitted. Your teacher can now see your work.")}</p>}
    </li>
  );
}
