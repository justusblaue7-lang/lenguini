"use client";

/**
 * Projektmodus: Nach „Aufgabe beginnen“ arbeitet man ohne Ablenkung an genau einer Aufgabe.
 * Splitview: links die Werkzeuge – die lernende Person wählt, womit sie arbeitet (Raum, Modell,
 * Whiteboard, Recall, Bücherregal); vorgewählt ist das Bearbeitungsmedium der Aufgabe. Rechts die
 * Aufgabe, Schreiben (gehört zu jeder Aufgabe) und „Mein Ergebnis“: Was dazugehört,
 * hakt sie an. „Ergebnis ansehen“ zeigt alles zusammen (ProjektErgebnis), im Auftrag mit der Abgabe.
 * Auf schmalen Bildschirmen stehen beide Hälften untereinander, auf dem Handy wechselt man.
 *
 * Die Ansicht liegt über dem Raum (z 120–124). Der Raum selbst (Canvas) sitzt bei der Raumansicht
 * genau im Feld unter der Werkzeugleiste – RoomViewer legt ihn mit pmBereiche().feld dorthin.
 */

import Image from "next/image";
import { useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { operatorVon, OPERATOREN } from "@/lib/situation-rooms/operatoren";
import type { RoomTask } from "@/lib/situation-rooms/rooms";
import type { Teil, Werkzeug } from "@/lib/situation-rooms/ergebnis";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import { useRoomT, useRoomTv } from "./room-t";
import { pmLayoutFestGewaehlt } from "@/lib/situation-rooms/pm-layout";
import { GermanToggle, TaskLang } from "./task-lang-ui";

export type { PmLayout } from "@/lib/situation-rooms/pm-layout";
import type { PmLayout } from "@/lib/situation-rooms/pm-layout";
export type PmTab = "medium" | "ergebnis";

const KOPF = "3.5rem";
const REITER = "2.75rem";
const LEISTE = "2.75rem";
const RECHTS = "min(30rem, 40vw)";

function layoutJetzt(): PmLayout {
  const fest = pmLayoutFestGewaehlt();
  if (fest) return fest;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w >= 1024 && h > 520) return "seite";
  if (w >= 700 && h >= 760) return "oben";
  return "tabs";
}
const abo = (f: () => void) => {
  window.addEventListener("resize", f);
  return () => window.removeEventListener("resize", f);
};

/** Wie der Splitview steht: nebeneinander, untereinander oder (Handy) im Wechsel */
export function usePmLayout(): PmLayout {
  return useSyncExternalStore(abo, layoutJetzt, () => "seite");
}

/** Felder des Splitviews (absolute Lage im Raum-Dialog): links Werkzeugleiste und Feld, rechts das Ergebnis */
export function pmBereiche(layout: PmLayout): { medium: CSSProperties; feld: CSSProperties; ergebnis: CSSProperties } {
  const unter = (top: string) => `calc(${top} + ${LEISTE})`;
  // medium mit ausdrücklicher Breite und Höhe: es ist auch die Bühne des Raums (<canvas>), und ein
  // Canvas dehnt sich nicht über left/right/top/bottom – es bliebe sonst so groß wie das Fenster
  if (layout === "seite") return { medium: { left: 0, top: KOPF, bottom: 0, right: RECHTS, width: `calc(100% - ${RECHTS})`, height: `calc(100% - ${KOPF})` }, feld: { left: 0, top: unter(KOPF), bottom: 0, right: RECHTS }, ergebnis: { right: 0, top: KOPF, bottom: 0, width: RECHTS } };
  if (layout === "oben") return { medium: { left: 0, right: 0, top: KOPF, bottom: "45%", width: "100%", height: `calc(55% - ${KOPF})` }, feld: { left: 0, right: 0, top: unter(KOPF), bottom: "45%" }, ergebnis: { left: 0, right: 0, top: "55%", bottom: 0 } };
  const top = `calc(${KOPF} + ${REITER})`;
  return { medium: { left: 0, right: 0, top, bottom: 0, width: "100%", height: `calc(100% - ${top})` }, feld: { left: 0, right: 0, top: unter(top), bottom: 0 }, ergebnis: { left: 0, right: 0, top, bottom: 0 } };
}

const ICON: Record<Werkzeug, string> = {
  raum: "M4 20V8.5l8-4.5 8 4.5V20M4 8.5l8 4.5 8-4.5M12 13v7",
  modell: "M4 6.5l5-2 6 2 5-2v13l-5 2-6-2-5 2zM9 4.5v13M15 6.5v13",
  whiteboard: "M3.5 4.5h17v11h-17zM8 19.5l4-4 4 4M7 9.5l3 2 3-3 4 2.5",
  recall: "M8 4.5h11v12H8zM5 7.5v12h11",
  regal: "M5 4v16M9 4v16M13.5 4.5l4 15M3 20h18",
};

export interface PmWerkzeug {
  id: Werkzeug;
  name: string;
}
export interface PmTeil {
  id: Teil;
  name: string;
  an: boolean;
}

const KNOPF = "rounded-[2px] px-3 py-1.5 text-[0.8rem] font-semibold transition-colors";
const LABEL = "text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[#C65220]";

export function ProjektModus({
  task,
  layout,
  tab,
  onTab,
  onEnde,
  schreiben,
  werkzeuge,
  werkzeug,
  empfohlen,
  onWerkzeug,
  medium,
  durchsichtig,
  teile,
  onTeil,
  ergebnisOffen,
  onErgebnis,
  ergebnisKnopf,
  ergebnis,
}: {
  task: RoomTask;
  layout: PmLayout;
  tab: PmTab;
  onTab: (t: PmTab) => void;
  onEnde: () => void;
  /** Feld zum Schreiben (im Auftrag mit Speichern auf dem Schulserver) */
  schreiben: ReactNode;
  /** Werkzeuge, die es in diesem Raum (bzw. Auftrag) gibt */
  werkzeuge: PmWerkzeug[];
  werkzeug: Werkzeug;
  /** Bearbeitungsmedium der Aufgabe (Beispielprojekte); im Schulauftrag keins – Lernende wählen selbst */
  empfohlen?: Werkzeug;
  onWerkzeug: (w: Werkzeug) => void;
  /** Inhalt des linken Felds (unter der Werkzeugleiste) */
  medium: ReactNode;
  /** Raumansicht: Das Feld ist ein Fenster auf den Raum dahinter */
  durchsichtig: boolean;
  /** Teile, die ins Ergebnis können, und ob sie gewählt sind */
  teile: PmTeil[];
  onTeil: (t: Teil, an: boolean) => void;
  ergebnisOffen: boolean;
  onErgebnis: (offen: boolean) => void;
  /** „Ergebnis ansehen“ bzw. „… und abgeben“ */
  ergebnisKnopf: string;
  /** das Ergebnis als Ganzes (nur solange es offen ist) */
  ergebnis: ReactNode;
}) {
  const t = useRoomT();
  const tv = useRoomTv();
  const tl = useContext(TaskLang);
  const txLang = tl.german ? "de" : tl.lang;
  const op = operatorVon(task);
  const tx = (f: "title" | "body" | "hint") => taskIn(tl.room, task, f, tl.lang, tl.german);
  const b = pmBereiche(layout);
  const endeRef = useRef<HTMLButtonElement>(null);
  const zurueckRef = useRef<HTMLButtonElement>(null);
  const ansehenRef = useRef<HTMLButtonElement>(null);
  const wzName = werkzeuge.find((w) => w.id === werkzeug)?.name ?? "";

  // Fokus in die Arbeitsansicht (Tastatur und Vorlesehilfe beginnen oben)
  useEffect(() => {
    endeRef.current?.focus({ preventScroll: true });
  }, [task.id]);
  // Ergebnis auf: Fokus auf „Zurück zur Arbeit“; wieder zu: zurück auf „Ergebnis ansehen“
  const warOffen = useRef(ergebnisOffen);
  useEffect(() => {
    if (ergebnisOffen) zurueckRef.current?.focus({ preventScroll: true });
    else if (warOffen.current) ansehenRef.current?.focus({ preventScroll: true });
    warOffen.current = ergebnisOffen;
  }, [ergebnisOffen]);

  const opName = op ? op[txLang] : t("Aufgabe", "Task");
  const afb = op ? OPERATOREN[task.operator!].afb : null;

  return (
    <>
      {/* deckt den Raum ab – nur das linke Feld zeigt ihn bei der Raumansicht */}
      <div aria-hidden="true" className="absolute inset-0 z-[120] bg-[#F7F3EE]" />

      <header className="absolute inset-x-0 top-0 z-[123] flex h-14 items-center gap-3 border-b border-[#1C120C]/12 bg-[#FBF8F3] px-4 phone:gap-2 phone:px-3">
        <div className="min-w-0 flex-1">
          <p className={`${LABEL} truncate`}>
            {t("Projektmodus", "Project mode")}
            {afb && <span className="text-[#1C120C]/45"> · {tv("AFB {n}", "Level {n}", { n: afb })}</span>}
          </p>
          <p className="truncate text-[0.98rem] font-semibold leading-snug">
            <span lang={op ? txLang : undefined}>{opName}</span>
            <span className="font-normal text-[#1C120C]/55"> · {ergebnisOffen ? t("Ergebnis", "Result") : wzName}</span>
          </p>
        </div>
        <GermanToggle />
        <button ref={endeRef} type="button" onClick={onEnde} className={`${KNOPF} flex h-9 items-center gap-2 border border-[#1C120C]/15 bg-white px-3 hover:border-[#1C120C]/35`}>
          <span className="phone:hidden">{t("Projektmodus beenden", "Leave project mode")}</span>
          <span className="hidden phone:inline">{t("Beenden", "Leave")}</span>
          <span aria-hidden="true" className="text-[1.05rem] leading-none">
            ×
          </span>
        </button>
      </header>

      {layout === "tabs" && (
        <div role="tablist" aria-label={t("Ansicht", "View")} className="absolute inset-x-0 top-14 z-[123] flex h-11 border-b border-[#1C120C]/12 bg-[#FBF8F3]">
          {(
            [
              ["medium", wzName],
              ["ergebnis", t("Aufgabe und Ergebnis", "Task and result")],
            ] as [PmTab, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => onTab(id)} className={`flex-1 border-b-2 text-[0.86rem] font-semibold transition-colors ${tab === id ? "border-[#F26A21] text-[#1C120C]" : "border-transparent text-[#1C120C]/55 hover:text-[#1C120C]"}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {/* links: Werkzeugleiste und das gewählte Werkzeug */}
      <div className={`absolute z-[122] ${layout === "tabs" && tab !== "medium" ? "hidden" : ""}`} style={{ ...b.medium, bottom: "auto", height: LEISTE }}>
        <div role="toolbar" aria-label={t("Werkzeuge", "Tools")} className="flex h-full items-stretch overflow-x-auto border-b border-[#1C120C]/12 bg-[#FBF8F3] px-2 [scrollbar-width:none]">
          {werkzeuge.map((w) => (
            <button
              key={w.id}
              type="button"
              aria-pressed={werkzeug === w.id}
              onClick={() => onWerkzeug(w.id)}
              title={w.id === empfohlen ? t("Für diese Aufgabe vorgesehen", "Intended for this task") : undefined}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 text-[0.82rem] font-semibold transition-colors phone:px-2.5 ${werkzeug === w.id ? "border-[#F26A21] text-[#1C120C]" : "border-transparent text-[#1C120C]/55 hover:text-[#1C120C]"}`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d={ICON[w.id]} />
              </svg>
              {w.name}
              {w.id === empfohlen && (
                <>
                  <span aria-hidden="true" className="block h-1.5 w-1.5 shrink-0 bg-[#F26A21]" />
                  <span className="sr-only">{t("(für diese Aufgabe vorgesehen)", "(intended for this task)")}</span>
                </>
              )}
            </button>
          ))}
        </div>
      </div>
      <section aria-label={wzName} className={`absolute z-[122] overflow-hidden ${durchsichtig ? "pointer-events-none" : "bg-[#F7F3EE]"}`} style={b.feld}>
        {medium}
      </section>

      {/* rechts: Aufgabe und Ergebnis */}
      <section
        aria-label={t("Aufgabe und Ergebnis", "Task and result")}
        className={`absolute z-[123] flex flex-col overflow-y-auto overscroll-contain bg-[#FBF8F3] ${layout === "seite" ? "border-l" : "border-t"} border-[#1C120C]/12 ${layout === "tabs" && tab !== "ergebnis" ? "hidden" : ""}`}
        style={b.ergebnis}
      >
        <div className="shrink-0 border-b border-[#1C120C]/10 px-5 pb-4 pt-4 phone:px-4">
          <p className={LABEL}>{t("Aufgabe", "Task")}</p>
          {tx("title") && (
            <h2 lang={txLang} className="mt-1.5 text-[1.05rem] font-semibold leading-snug">
              {tx("title")}
            </h2>
          )}
          <p lang={txLang} className="mt-1.5 whitespace-pre-line text-[0.98rem] leading-[1.5] text-[#3A2216]">
            {tx("body")}
          </p>
          {tx("hint") && (
            <p className="mt-3 flex gap-2 border-l-2 border-[#F26A21] pl-3 text-[0.86rem] leading-[1.45] text-[#6B3B24]">
              <span className="relative mt-0.5 h-5 w-5 shrink-0 overflow-hidden rounded-[2px] bg-[#F26A21]">
                <Image src="/lenguini-face.png" width={20} height={20} alt="" className="h-full w-full object-cover" />
              </span>
              <span lang={txLang} className="whitespace-pre-line">
                {tx("hint")}
              </span>
            </p>
          )}
        </div>

        <div className="flex min-h-[16rem] flex-1 flex-col px-5 pt-4 phone:px-4">
          <p className={LABEL}>{t("Schreiben", "Writing")}</p>
          {schreiben}
        </div>

        <fieldset className="shrink-0 border-t border-[#1C120C]/10 px-5 py-4 phone:px-4">
          <legend className="sr-only">{t("Mein Ergebnis", "My result")}</legend>
          <p aria-hidden="true" className={LABEL}>
            {t("Mein Ergebnis", "My result")}
          </p>
          <p className="mt-1 text-[0.8rem] leading-snug text-[#1C120C]/60">{t("Hake an, was zu deinem Ergebnis gehört. Womit du arbeitest, kommt von selbst dazu.", "Tick what belongs to your result. Whatever you work with is added automatically.")}</p>
          <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
            {teile.map((x) => (
              <li key={x.id}>
                <label className="flex cursor-pointer items-center gap-2 text-[0.86rem]">
                  <input type="checkbox" checked={x.an} onChange={(e) => onTeil(x.id, e.target.checked)} className="h-4 w-4 shrink-0 accent-[#F26A21]" />
                  {x.name}
                </label>
              </li>
            ))}
          </ul>
          <button ref={ansehenRef} type="button" onClick={() => onErgebnis(true)} className={`${KNOPF} mt-3.5 h-10 w-full bg-[#F26A21] text-[0.88rem] text-white hover:bg-[#C65220]`}>
            {ergebnisKnopf}
          </button>
        </fieldset>
      </section>

      {/* am Ende: das Ergebnis als Ganzes, über beiden Hälften */}
      {ergebnisOffen && (
        <section aria-label={t("Dein Ergebnis", "Your result")} className="absolute inset-x-0 bottom-0 z-[124] overflow-y-auto overscroll-contain bg-[#F7F3EE]" style={{ top: KOPF }}>
          <div className="sticky top-0 z-[1] flex h-12 items-center justify-between gap-3 border-b border-[#1C120C]/12 bg-[#FBF8F3] px-4">
            <p className={LABEL}>{t("Dein Ergebnis", "Your result")}</p>
            <button ref={zurueckRef} type="button" onClick={() => onErgebnis(false)} className={`${KNOPF} h-9 border border-[#1C120C]/15 bg-white hover:border-[#1C120C]/35`}>
              ← {t("Zurück zur Arbeit", "Back to work")}
            </button>
          </div>
          <div className="px-4 py-6 phone:px-0 phone:py-0">{ergebnis}</div>
        </section>
      )}
    </>
  );
}

/** Schreiben ohne Auftrag: bleibt in diesem Browser, je Raum und Aufgabe */
export function FreiSchreiben({ speicher, lang }: { speicher: string; lang: string }) {
  const t = useRoomT();
  const tv = useRoomTv();
  const [text, setText] = useState(() => {
    try {
      return localStorage.getItem(speicher) ?? "";
    } catch {
      return "";
    }
  });
  const [stand, setStand] = useState<"" | "ok" | "voll">("");
  const timer = useRef(0);
  const sichern = useCallback(
    (v: string) => {
      try {
        if (v) localStorage.setItem(speicher, v);
        else localStorage.removeItem(speicher);
        setStand("ok");
      } catch {
        setStand("voll");
      }
    },
    [speicher],
  );
  // beim Verlassen sofort sichern
  const letzter = useRef(text);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      sichern(letzter.current);
    },
    [sichern],
  );
  const n = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (
    <>
      <textarea
        value={text}
        onChange={(e) => {
          const v = e.target.value;
          setText(v);
          letzter.current = v;
          setStand("");
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => sichern(v), 500);
        }}
        onBlur={() => {
          window.clearTimeout(timer.current);
          sichern(letzter.current);
        }}
        lang={lang}
        aria-label={t("Dein Ergebnis", "Your result")}
        placeholder={t("Halte hier dein Ergebnis fest …", "Write down your result here …")}
        spellCheck={false}
        autoCorrect="off"
        maxLength={20000}
        className="mt-2 block min-h-[12rem] w-full flex-1 resize-none rounded-[2px] border border-[#1C120C]/15 bg-white px-3.5 py-3 text-base leading-[1.55] text-[#1C120C] outline-none focus:border-[#F26A21]"
      />
      <div className="mb-1 mt-1.5 flex items-center justify-between gap-3 text-[0.74rem] text-[#1C120C]/55">
        <span>{tv("{n} Wörter", "{n} words", { n })}</span>
        <span aria-live="polite" className={stand === "voll" ? "font-semibold text-[#A3360F]" : undefined}>
          {stand === "ok" ? t("In diesem Browser gespeichert", "Saved in this browser") : stand === "voll" ? t("Speichern nicht möglich – Speicher voll", "Can’t save – storage full") : ""}
        </span>
      </div>
    </>
  );
}



/**
 * Modell aus der Aufgabe heraus geöffnet (Berufskompass, Verlag, Filmset, Werkbank): oben bleibt die
 * Aufgabe stehen – wie die Kopfzeile des Projektmodus –, ein Klick führt zurück an die Arbeit.
 */
export function PmModellLeiste({ task, modell, onZurueck, fest = false, className = "" }: { task: RoomTask; modell: string; onZurueck: () => void; fest?: boolean; className?: string }) {
  const t = useRoomT();
  const tv = useRoomTv();
  const tl = useContext(TaskLang);
  const txLang = tl.german ? "de" : tl.lang;
  const op = operatorVon(task);
  const afb = op ? OPERATOREN[task.operator!].afb : null;
  const body = taskIn(tl.room, task, "body", tl.lang, tl.german);
  return (
    <header className={`pointer-events-auto flex h-14 items-center gap-3 border-b border-[#1C120C]/12 bg-[#FBF8F3] px-4 text-[#1C120C] phone:h-12 phone:gap-2 phone:px-3 ${fest ? "relative shrink-0" : "absolute inset-x-0 top-0"} ${className}`}>
      <div className="min-w-0 flex-1">
        <p className={`${LABEL} truncate`}>
          {t("Projektmodus", "Project mode")}
          {afb && <span className="text-[#1C120C]/45"> · {tv("AFB {n}", "Level {n}", { n: afb })}</span>}
          <span className="text-[#1C120C]/45"> · {modell}</span>
        </p>
        <p className="truncate text-[0.92rem] leading-snug phone:text-[0.84rem]" title={body}>
          {op && (
            <span lang={txLang} className="font-semibold">
              {op[txLang]}:{" "}
            </span>
          )}
          <span lang={txLang}>{body}</span>
        </p>
      </div>
      <GermanToggle />
      <button type="button" onClick={onZurueck} className={`${KNOPF} flex h-9 shrink-0 items-center gap-2 border border-[#1C120C]/15 bg-white px-3 hover:border-[#1C120C]/35`}>
        <span aria-hidden="true">←</span>
        <span className="phone:hidden">{t("Zurück zur Aufgabe", "Back to the task")}</span>
        <span className="hidden phone:inline">{t("Aufgabe", "Task")}</span>
      </button>
    </header>
  );
}
