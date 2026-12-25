"use client";

/**
 * Projektmodus: Nach „Aufgabe beginnen“ arbeitet man ohne Ablenkung an genau einer Aufgabe.
 * Splitview: links das Bearbeitungsmedium (Stadtparlament, Raumansicht, Whiteboard …), rechts die
 * Aufgabe und das Ergebnis – schreiben und sprechen gehören zu jeder Aufgabe. Auf schmalen
 * Bildschirmen stehen beide Hälften untereinander, auf dem Handy wechselt man zwischen ihnen.
 *
 * Die Ansicht liegt über dem Raum (z 120–123). Der Raum selbst (Canvas) sitzt bei der Raumansicht
 * genau im linken Feld – RoomViewer legt ihn mit pmBereiche() dorthin.
 */

import Image from "next/image";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { operatorVon, OPERATOREN } from "@/lib/situation-rooms/operatoren";
import type { RoomTask } from "@/lib/situation-rooms/rooms";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import { AUFNAHME_LAENGE, aufnahmeFormat, aufnahmeLoeschen, aufnahmenVon, aufnahmeSpeichern, kannAufnehmen, type Aufnahme } from "@/lib/situation-rooms/aufnahmen";
import { useRoomT, useRoomTv } from "./room-t";
import { GermanToggle, TaskLang } from "./task-lang-ui";

export type PmLayout = "seite" | "oben" | "tabs";
export type PmTab = "medium" | "ergebnis";

const KOPF = "3.5rem";
const REITER = "2.75rem";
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

/** Felder des Splitviews (absolute Lage im Raum-Dialog) */
export function pmBereiche(layout: PmLayout): { medium: CSSProperties; ergebnis: CSSProperties } {
  if (layout === "seite") return { medium: { left: 0, top: KOPF, bottom: 0, right: RECHTS }, ergebnis: { right: 0, top: KOPF, bottom: 0, width: RECHTS } };
  if (layout === "oben") return { medium: { left: 0, right: 0, top: KOPF, bottom: "45%" }, ergebnis: { left: 0, right: 0, top: "55%", bottom: 0 } };
  const top = `calc(${KOPF} + ${REITER})`;
  return { medium: { left: 0, right: 0, top, bottom: 0 }, ergebnis: { left: 0, right: 0, top, bottom: 0 } };
}

const KNOPF = "rounded-[2px] px-3 py-1.5 text-[0.8rem] font-semibold transition-colors";
const LABEL = "text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[#C65220]";

export function ProjektModus({
  task,
  mediumName,
  layout,
  tab,
  onTab,
  onEnde,
  schreiben,
  unten,
  aufnahmeScope,
  aufnahmeHinweis,
  medium,
  durchsichtig,
}: {
  task: RoomTask;
  mediumName: string;
  layout: PmLayout;
  tab: PmTab;
  onTab: (t: PmTab) => void;
  onEnde: () => void;
  /** Feld zum Schreiben (im Auftrag mit Speichern auf dem Schulserver) */
  schreiben: ReactNode;
  /** unter dem Sprechen: Rückmeldung und Abgabe im Auftrag */
  unten?: ReactNode;
  aufnahmeScope: string;
  aufnahmeHinweis: string;
  /** Inhalt des linken Felds */
  medium: ReactNode;
  /** Raumansicht: Das Feld ist ein Fenster auf den Raum dahinter */
  durchsichtig: boolean;
}) {
  const t = useRoomT();
  const tv = useRoomTv();
  const tl = useContext(TaskLang);
  const txLang = tl.german ? "de" : tl.lang;
  const op = operatorVon(task);
  const tx = (f: "title" | "body" | "hint") => taskIn(tl.room, task, f, tl.lang, tl.german);
  const b = pmBereiche(layout);
  const endeRef = useRef<HTMLButtonElement>(null);

  // Fokus in die Arbeitsansicht (Tastatur und Vorlesehilfe beginnen oben)
  useEffect(() => {
    endeRef.current?.focus({ preventScroll: true });
  }, [task.id]);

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
            <span className="font-normal text-[#1C120C]/55"> · {mediumName}</span>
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
              ["medium", mediumName],
              ["ergebnis", t("Aufgabe und Ergebnis", "Task and result")],
            ] as [PmTab, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => onTab(id)} className={`flex-1 border-b-2 text-[0.86rem] font-semibold transition-colors ${tab === id ? "border-[#F26A21] text-[#1C120C]" : "border-transparent text-[#1C120C]/55 hover:text-[#1C120C]"}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {/* links: das Medium */}
      <section aria-label={mediumName} className={`absolute z-[122] overflow-hidden ${durchsichtig ? "pointer-events-none" : "bg-[#F7F3EE]"}`} style={b.medium}>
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

        {unten && <div className="shrink-0 border-t border-[#1C120C]/10 px-5 py-4 phone:px-4">{unten}</div>}
      </section>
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

function AufnahmeZeile({ a, nr, onWeg }: { a: Aufnahme; nr: number; onWeg: () => void }) {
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
      <button type="button" onClick={onWeg} aria-label={tv("Aufnahme {n} löschen", "Delete recording {n}", { n: nr })} title={t("Löschen", "Delete")} className="flex h-8 w-8 shrink-0 items-center justify-center text-[#1C120C]/45 hover:bg-[#1C120C]/6 hover:text-[#A3360F]">
        <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M4 6h12M8 9v6M12 9v6M5.5 6l1 10h7l1-10M8 6V3.5h4V6" />
        </svg>
      </button>
    </li>
  );
}
