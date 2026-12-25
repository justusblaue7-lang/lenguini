"use client";

/**
 * Projektmodus: Nach „Aufgabe beginnen“ arbeitet man ohne Ablenkung an genau einer Aufgabe.
 * Splitview: links die Werkzeuge – die lernende Person wählt, womit sie arbeitet (Raum, Modell,
 * Whiteboard, Recall, Bücherregal); vorgewählt ist das Bearbeitungsmedium der Aufgabe. Rechts die
 * Aufgabe, Schreiben und Sprechen (gehören zu jeder Aufgabe) und „Mein Ergebnis“: Was dazugehört,
 * hakt sie an. „Ergebnis ansehen“ zeigt alles zusammen (ProjektErgebnis), im Auftrag mit der Abgabe.
 * Auf schmalen Bildschirmen stehen beide Hälften untereinander, auf dem Handy wechselt man.
 *
 * Die Ansicht liegt über dem Raum (z 120–124). Der Raum selbst (Canvas) sitzt bei der Raumansicht
 * genau im Feld unter der Werkzeugleiste – RoomViewer legt ihn mit pmBereiche().feld dorthin.
 */

import Image from "next/image";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { operatorVon, OPERATOREN } from "@/lib/situation-rooms/operatoren";
import type { RoomTask } from "@/lib/situation-rooms/rooms";
import type { Teil, Werkzeug } from "@/lib/situation-rooms/ergebnis";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import { AUFNAHME_LAENGE, aufnahmeFormat, aufnahmeLoeschen, aufnahmenVon, aufnahmeSpeichern, kannAufnehmen, type Aufnahme } from "@/lib/situation-rooms/aufnahmen";
import { useRoomT, useRoomTv } from "./room-t";
import { GermanToggle, TaskLang } from "./task-lang-ui";

export type PmLayout = "seite" | "oben" | "tabs";
export type PmTab = "medium" | "ergebnis";

const KOPF = "3.5rem";
const REITER = "2.75rem";
const LEISTE = "2.75rem";
const RECHTS = "min(30rem, 40vw)";

function layoutJetzt(): PmLayout {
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
  if (layout === "seite") return { medium: { left: 0, top: KOPF, bottom: 0, right: RECHTS }, feld: { left: 0, top: unter(KOPF), bottom: 0, right: RECHTS }, ergebnis: { right: 0, top: KOPF, bottom: 0, width: RECHTS } };
  if (layout === "oben") return { medium: { left: 0, right: 0, top: KOPF, bottom: "45%" }, feld: { left: 0, right: 0, top: unter(KOPF), bottom: "45%" }, ergebnis: { left: 0, right: 0, top: "55%", bottom: 0 } };
  const top = `calc(${KOPF} + ${REITER})`;
  return { medium: { left: 0, right: 0, top, bottom: 0 }, feld: { left: 0, right: 0, top: unter(top), bottom: 0 }, ergebnis: { left: 0, right: 0, top, bottom: 0 } };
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
  aufnahmeScope,
  aufnahmeHinweis,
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
  aufnahmeScope: string;
  aufnahmeHinweis: string;
  /** Werkzeuge, die es in diesem Raum (bzw. Auftrag) gibt */
  werkzeuge: PmWerkzeug[];
  werkzeug: Werkzeug;
  /** Bearbeitungsmedium der Aufgabe */
  empfohlen: Werkzeug;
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
            {afb && <span className="text-[#1C120C]/45 phone:hidden"> · {tv("AFB {n}", "Level {n}", { n: afb })}</span>}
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

        <div className="shrink-0 border-t border-[#1C120C]/10 px-5 py-4 phone:px-4">
          <Sprechen scope={aufnahmeScope} hinweis={aufnahmeHinweis} />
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

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Sprechen: sich selbst aufnehmen und anhören – die Aufnahmen bleiben auf dem Gerät */
function Sprechen({ scope, hinweis }: { scope: string; hinweis: string }) {
  const t = useRoomT();
  const tv = useRoomTv();
  const [liste, setListe] = useState<Aufnahme[]>([]);
  const [laeuft, setLaeuft] = useState(false);
  const [sek, setSek] = useState(0);
  const [fehler, setFehler] = useState<"" | "erlaubnis" | "geraet" | "speichern">("");
  const [kann] = useState(kannAufnehmen);
  const rec = useRef<{ mr: MediaRecorder; stream: MediaStream; start: number; tick: number } | null>(null);

  const laden = useCallback(async () => setListe(await aufnahmenVon(scope)), [scope]);
  useEffect(() => {
    let alive = true;
    aufnahmenVon(scope).then((l) => {
      if (alive) setListe(l);
    });
    return () => {
      alive = false;
    };
  }, [scope]);

  const stopp = useCallback(() => {
    const r = rec.current;
    if (!r) return;
    window.clearInterval(r.tick);
    if (r.mr.state !== "inactive") r.mr.stop();
  }, []);
  // Aufgabe verlassen: Aufnahme beenden (sie wird noch gesichert) und das Mikrofon freigeben
  useEffect(() => stopp, [stopp]);

  const start = async () => {
    setFehler("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      setFehler(e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError") ? "erlaubnis" : "geraet");
      return;
    }
    const fmt = aufnahmeFormat();
    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(stream, fmt ? { mimeType: fmt } : undefined);
    } catch {
      stream.getTracks().forEach((x) => x.stop());
      setFehler("geraet");
      return;
    }
    const teile: Blob[] = [];
    const startAt = Date.now();
    mr.ondataavailable = (e) => {
      if (e.data.size) teile.push(e.data);
    };
    mr.onstop = async () => {
      stream.getTracks().forEach((x) => x.stop());
      rec.current = null;
      setLaeuft(false);
      const dauer = Math.max(1, Math.round((Date.now() - startAt) / 1000));
      if (!teile.length) return;
      const blob = new Blob(teile, { type: mr.mimeType || fmt || "audio/webm" });
      const ok = await aufnahmeSpeichern({ id: `${startAt}-${Math.random().toString(36).slice(2, 8)}`, scope, at: startAt, dauer, blob });
      if (!ok) setFehler("speichern");
      void laden();
    };
    const tick = window.setInterval(() => {
      const s = (Date.now() - startAt) / 1000;
      setSek(s);
      if (s >= AUFNAHME_LAENGE) stopp();
    }, 250);
    rec.current = { mr, stream, start: startAt, tick };
    setSek(0);
    setLaeuft(true);
    mr.start(1000);
  };

  const fehlerText = {
    erlaubnis: t("Das Mikrofon ist nicht freigegeben. Erlaube es in den Einstellungen des Browsers und versuch es noch einmal.", "The microphone isn’t allowed. Allow it in your browser settings and try again."),
    geraet: t("Kein Mikrofon gefunden oder es wird gerade von einer anderen App benutzt.", "No microphone found, or another app is using it."),
    speichern: t("Die Aufnahme ließ sich auf diesem Gerät nicht speichern.", "The recording couldn’t be saved on this device."),
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className={LABEL}>{t("Sprechen", "Speaking")}</p>
        {kann && (
          <button
            type="button"
            onClick={() => (laeuft ? stopp() : void start())}
            aria-pressed={laeuft}
            className={`${KNOPF} flex h-9 items-center gap-2 ${laeuft ? "bg-[#1C120C] text-white hover:bg-[#3A2216]" : "bg-[#F26A21] text-white hover:bg-[#C65220]"}`}
          >
            {laeuft && <span aria-hidden="true" className="block h-2.5 w-2.5 bg-[#F26A21] motion-safe:animate-pulse" />}
            {laeuft ? tv("Stopp · {zeit}", "Stop · {zeit}", { zeit: mmss(sek) }) : t("Aufnehmen", "Record")}
          </button>
        )}
      </div>
      <p className="mt-1 text-[0.8rem] leading-snug text-[#1C120C]/60">{kann ? t("Sprich dein Ergebnis laut aus und hör es dir an.", "Say your result out loud and listen back.") : t("Dieser Browser kann hier nicht aufnehmen. Sprich dein Ergebnis trotzdem laut aus.", "This browser can’t record here. Say your result out loud anyway.")}</p>
      {fehler && (
        <p role="alert" className="mt-2 text-[0.8rem] leading-snug text-[#A3360F]">
          {fehlerText[fehler]}
        </p>
      )}
      {liste.length > 0 && (
        <ol className="mt-3 space-y-2">
          {liste.map((a, i) => (
            <AufnahmeZeile key={a.id} a={a} nr={liste.length - i} onWeg={async () => {
              await aufnahmeLoeschen(a.id);
              void laden();
            }} />
          ))}
        </ol>
      )}
      {kann && <p className="mt-2 text-[0.72rem] leading-snug text-[#1C120C]/45">{hinweis}</p>}
    </div>
  );
}

/** Eine Aufnahme zum Anhören; mit `onWeg` auch zum Löschen */
export function AufnahmeZeile({ a, nr, onWeg }: { a: Aufnahme; nr: number; onWeg?: () => void }) {
  const t = useRoomT();
  const tv = useRoomTv();
  const url = useMemo(() => URL.createObjectURL(a.blob), [a.blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <li className="flex items-center gap-2 border border-[#1C120C]/10 bg-white px-2.5 py-2">
      <span className="w-[4.75rem] shrink-0 text-[0.74rem] leading-tight text-[#1C120C]/60">
        <span className="block font-semibold text-[#1C120C]">{tv("Aufnahme {n}", "Recording {n}", { n: nr })}</span>
        {mmss(a.dauer)}
      </span>
      <audio controls preload="metadata" src={url} className="h-9 min-w-0 flex-1" />
      {onWeg && (
        <button type="button" onClick={onWeg} aria-label={tv("Aufnahme {n} löschen", "Delete recording {n}", { n: nr })} title={t("Löschen", "Delete")} className="flex h-8 w-8 shrink-0 items-center justify-center text-[#1C120C]/45 hover:bg-[#1C120C]/6 hover:text-[#A3360F]">
          <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M4 6h12M8 9v6M12 9v6M5.5 6l1 10h7l1-10M8 6V3.5h4V6" />
          </svg>
        </button>
      )}
    </li>
  );
}
