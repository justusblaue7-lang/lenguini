"use client";

/**
 * Projekte des Auftrags – immer eines im Blick: Operator, Gegenstand (Modell oder Frei),
 * Arbeitsauftrag, optional Titel, Bearbeitungshinweis und Richtwert für die Länge. Womit Lernende ihr Ergebnis
 * festhalten, wählen sie im Projektmodus selbst (alle Werkzeuge des Auftrags stehen offen). Rechts
 * das Projekttool zum Ausprobieren (erst auf „Projekt-Modell“): die Vorschau des Auftrags, direkt im
 * Projektmodus dieses Projekts. Whiteboard und Recall, die die Lehrkraft dort gestaltet, sind die
 * Vorlage für ihre Lernenden (useVorlage).
 */

import { useEffect, useRef, useState } from "react";
import { FREI, ausDemPool, objektIn, objekteVon } from "@/lib/schule/raum";
import { GRENZEN, istVollstaendig, type AuftragAufgabe } from "@/lib/schule/typen";
import { neueIdBrowser } from "@/lib/schule/id";
import { roomById, type RoomTask } from "@/lib/situation-rooms/rooms";
import { AFB_NAME, OPERATOREN, OPERATOR_IDS, istOperator, nachOperator, projekteVon } from "@/lib/situation-rooms/operatoren";
import { usePool } from "@/lib/situation-rooms/pool-laden";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import { EINGABE, Feld, GEFAHR, HAUPT, KARTE, LEISE, TEXTFELD, ZWEIT } from "../ui";
import type { Aendere, Eingabe, Stand } from "./useAuftragBearbeiten";
import type { VorlageSpeicher } from "./useVorlage";

export function AufgabenTab({ e, aendere, code, stand, vorlage }: { e: Eingabe; aendere: Aendere; code: string; stand: Stand; vorlage: VorlageSpeicher }) {
  const objekte = objekteVon(e.raum);
  const voll = e.aufgaben.length >= GRENZEN.aufgaben;
  const [aktiv, setAktiv] = useState(0);
  const i = Math.max(0, Math.min(aktiv, e.aufgaben.length - 1));
  const t = e.aufgaben[i];

  const setze = (k: number, f: (x: AuftragAufgabe) => AuftragAufgabe) =>
    aendere((x) => {
      const aufgaben = x.aufgaben.map((a, j) => (j === k ? f(a) : a));
      // ein Projekt am Modell braucht das Modell – dann gleich einschalten
      const mitModell = aufgaben.some((a) => objektIn(x.raum, a.objekt) !== FREI);
      return { ...x, aufgaben, modell: mitModell && !x.modell.an ? { ...x.modell, an: true } : x.modell };
    });
  const schiebe = (k: number, d: -1 | 1) => {
    const j = k + d;
    if (j < 0 || j >= e.aufgaben.length) return;
    aendere((x) => {
      const l = [...x.aufgaben];
      [l[k], l[j]] = [l[j], l[k]];
      return { ...x, aufgaben: l };
    });
    setAktiv(j);
  };
  const entferne = (k: number) => {
    aendere((x) => ({ ...x, aufgaben: x.aufgaben.filter((_, j) => j !== k) }));
    setAktiv(Math.max(0, k - 1));
  };
  const neu = () => {
    aendere((x) => ({ ...x, aufgaben: [...x.aufgaben, { id: neueIdBrowser(), objekt: objekte[1].id, titel: "", auftrag: "", tipp: "", bearbeitung: "text", woerter: 0, hilfe: null }] }));
    setAktiv(e.aufgaben.length);
  };
  const [pool, setPool] = useState(false);
  // das Projekttool (ein ganzer Raum) läuft nur, solange es geöffnet ist – sonst bremst es den Editor
  const [probeAuf, setProbeAuf] = useState(false);
  const amModell = !!t && objektIn(e.raum, t.objekt) !== FREI;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div>
        {e.aufgaben.length === 0 ? (
          <div className={`${KARTE} p-5 text-[0.95rem] leading-6 text-[#1C120C]/70`}>Noch keine Projekte. Schreiben Sie ein eigenes Projekt oder übernehmen Sie eines aus Lenguinis Pool.</div>
        ) : (
          <>
            {e.aufgaben.length > 1 && (
              <div role="tablist" aria-label="Projekte" className="mb-3 flex flex-wrap gap-1.5">
                {e.aufgaben.map((a, k) => (
                  <button
                    key={a.id}
                    type="button"
                    role="tab"
                    aria-selected={k === i}
                    onClick={() => setAktiv(k)}
                    className={`h-9 rounded-[2px] border px-3 text-[0.85rem] font-semibold transition-colors ${k === i ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/15 bg-white text-[#1C120C] hover:border-[#1C120C]/35"} ${istVollstaendig(a) ? "" : "border-dashed"}`}
                  >
                    Projekt {k + 1}
                  </button>
                ))}
              </div>
            )}
            {t && <ProjektKarte key={t.id} i={i} t={t} n={e.aufgaben.length} e={e} objekte={objekte} setze={(f) => setze(i, f)} schiebe={(d) => schiebe(i, d)} entferne={() => entferne(i)} />}
          </>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={neu} disabled={voll} className={ZWEIT}>
            + Projekt
          </button>
          <button type="button" onClick={() => setPool(!pool)} aria-expanded={pool} className={ZWEIT}>
            {pool ? "Pool schließen" : "Projekt aus Lenguinis Pool"}
          </button>
          {voll && <span className="self-center text-[0.82rem] text-[#1C120C]/55">Höchstens {GRENZEN.aufgaben} Projekte je Auftrag.</span>}
        </div>
        {pool && <PoolWahl e={e} aendere={aendere} voll={voll} onNeu={() => setAktiv(e.aufgaben.length)} />}
      </div>

      <aside aria-label="Projekttool ausprobieren" className="lg:sticky lg:top-6 lg:self-start">
        {!t ? (
          <p className="text-[0.88rem] leading-6 text-[#1C120C]/60">Sobald es ein Projekt gibt, können Sie hier das Projekttool ausprobieren.</p>
        ) : probeAuf ? (
          <ProjektProbe key={`${t.id}-${amModell}`} code={code} t={t} nr={i + 1} stand={stand} vorlage={vorlage} onZu={() => setProbeAuf(false)} />
        ) : (
          <div className={`${KARTE} p-5`}>
            <p className="font-semibold text-[#1C120C]">Projekt {i + 1} ausprobieren</p>
            <button type="button" onClick={() => setProbeAuf(true)} className={`${HAUPT} mt-4`}>
              {amModell ? "Projekt-Modell" : "Situationsraum"}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

/** Das Projekttool, etwas verkleinert: die Vorschau des Auftrags, direkt im Projektmodus dieses Projekts */
function ProjektProbe({ code, t, nr, stand, vorlage, onZu }: { code: string; t: AuftragAufgabe; nr: number; stand: Stand; vorlage: VorlageSpeicher; onZu: () => void }) {
  const K = 0.8;
  const box = useRef<HTMLDivElement>(null);
  const [mass, setMass] = useState<{ w: number; h: number } | null>(null);
  const [laden, setLaden] = useState(0);
  // erst laden, wenn das Projekt einen Arbeitsauftrag hat und gespeichert ist – sonst kennt der Raum es noch nicht
  const bereit = istVollstaendig(t) && stand === "gespeichert";
  // einmal bereit, bleibt die Vorschau stehen (auch während später gespeichert wird)
  const [an, setAn] = useState(bereit);
  if (bereit && !an) setAn(true);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setMass({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold text-[#1C120C]">Projekt {nr} ausprobieren</p>
        <span className="flex items-center gap-1">
          <button type="button" onClick={() => void vorlage.senden().then(() => setLaden((x) => x + 1))} disabled={!an || stand !== "gespeichert"} className={LEISE}>
            Neu laden
          </button>
          <button type="button" onClick={onZu} className="h-9 rounded-[2px] border border-[#1C120C]/20 bg-white px-3 text-[0.85rem] font-semibold text-[#1C120C] hover:border-[#1C120C]/45">
            Schließen
          </button>
        </span>
      </div>
      <p className="mt-1 text-[0.8rem] leading-5 text-[#1C120C]/60">
        So arbeiten Lernende an diesem Projekt. Was Sie hier auf das Whiteboard legen und unter Recall eintragen, finden Ihre Lernenden so vor. Antworten und das Modell werden hier nicht gespeichert. Änderungen am Projekt erscheinen nach „Neu laden“.
      </p>
      <div ref={box} className="relative mt-3 h-[min(44rem,calc(100vh-9rem))] overflow-hidden rounded-[2px] border border-[#1C120C]/15 bg-[#F7F3EE]">
        {an && mass ? (
          <iframe
            key={laden}
            src={`/a/${encodeURIComponent(code)}?probe=${encodeURIComponent(t.id)}`}
            title={`Projekt ${nr} ausprobieren`}
            allow="fullscreen"
            className="absolute left-0 top-0 border-0"
            style={{ width: mass.w / K, height: mass.h / K, transform: `scale(${K})`, transformOrigin: "0 0" }}
          />
        ) : (
          <p className="p-5 text-[0.88rem] leading-6 text-[#1C120C]/60">{istVollstaendig(t) ? "Wird gespeichert …" : "Sobald der Arbeitsauftrag ausgefüllt ist, können Sie das Projekt hier ausprobieren."}</p>
        )}
      </div>
      <VorlageZeile tid={t.id} vorlage={vorlage} onGeleert={() => setLaden((x) => x + 1)} />
    </div>
  );
}

/** Was Lernende vorfinden: Whiteboard dieses Projekts und Recall – mit Speicherstand und „leeren“ */
function VorlageZeile({ tid, vorlage, onGeleert }: { tid: string; vorlage: VorlageSpeicher; onGeleert: () => void }) {
  const v = vorlage.vorlage;
  const board = !!v?.boards[tid];
  const karten = (v?.recall?.woerter.length ?? 0) + (v?.recall?.karten.length ?? 0);
  const [frage, setFrage] = useState<"board" | "recall" | null>(null);
  const leeren = async (teil: "board" | "recall") => {
    setFrage(null);
    if (await vorlage.leeren(teil, tid)) onGeleert();
  };
  const st = vorlage.stand === "fehler" ? (vorlage.meldung ?? "Nicht gespeichert") : vorlage.stand === "gespeichert" ? "gespeichert" : "wird gespeichert …";
  return (
    <div className="mt-3 border-t border-[#1C120C]/10 pt-3 text-[0.84rem] leading-6 text-[#1C120C]/70">
      <p>
        <span className="font-semibold text-[#1C120C]">Vorlage für Lernende:</span> Whiteboard {board ? "angelegt" : "leer"} · Recall {karten === 1 ? "1 Karte" : `${karten} Karten`}
        <span className={vorlage.stand === "fehler" ? "text-[#9B2C10]" : "text-[#1C120C]/50"}> · {st}</span>
      </p>
      {(board || karten > 0) && (
        <div className="mt-1 flex flex-wrap items-center gap-1">
          {frage ? (
            <>
              <span>{frage === "board" ? "Whiteboard dieses Projekts leeren?" : "Alle Recall-Karten der Vorlage entfernen?"}</span>
              <button type="button" onClick={() => void leeren(frage)} className={LEISE}>
                Ja, leeren
              </button>
              <button type="button" onClick={() => setFrage(null)} className={LEISE}>
                Abbrechen
              </button>
            </>
          ) : (
            <>
              {board && (
                <button type="button" onClick={() => setFrage("board")} className={LEISE}>
                  Whiteboard leeren
                </button>
              )}
              {karten > 0 && (
                <button type="button" onClick={() => setFrage("recall")} className={LEISE}>
                  Recall leeren
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ProjektKarte({
  i,
  t,
  n,
  e,
  objekte,
  setze,
  schiebe,
  entferne,
}: {
  i: number;
  t: AuftragAufgabe;
  n: number;
  e: Eingabe;
  objekte: ReturnType<typeof objekteVon>;
  setze: (f: (x: AuftragAufgabe) => AuftragAufgabe) => void;
  schiebe: (d: -1 | 1) => void;
  entferne: () => void;
}) {
  const [weg, setWeg] = useState(false);
  const id = (k: string) => `a${i}-${k}`;

  return (
    <section aria-label={`Projekt ${i + 1}`} className={`${KARTE} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-[#C65220]">Projekt {i + 1}</p>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => schiebe(-1)} disabled={i === 0} aria-label={`Projekt ${i + 1} nach vorn`} className="h-9 w-9 rounded-[2px] text-[#1C120C]/60 hover:bg-[#1C120C]/6 disabled:opacity-30">
            ←
          </button>
          <button type="button" onClick={() => schiebe(1)} disabled={i === n - 1} aria-label={`Projekt ${i + 1} nach hinten`} className="h-9 w-9 rounded-[2px] text-[#1C120C]/60 hover:bg-[#1C120C]/6 disabled:opacity-30">
            →
          </button>
          {!weg ? (
            <button type="button" onClick={() => setWeg(true)} className={LEISE}>
              Löschen
            </button>
          ) : (
            <span className="flex items-center gap-2">
              <button type="button" onClick={entferne} className={`${GEFAHR} h-9 px-3 text-[0.85rem]`}>
                Wirklich löschen
              </button>
              <button type="button" onClick={() => setWeg(false)} className={LEISE}>
                Nein
              </button>
            </span>
          )}
        </div>
      </div>
      {weg && <p className="mt-1 text-[0.8rem] text-[#7A2E0E]">Abgaben zu diesem Projekt werden danach nicht mehr angezeigt.</p>}
      {!istVollstaendig(t) && <p className="mt-1 text-[0.82rem] text-[#7A2E0E]">Noch unvollständig: Lernende sehen das Projekt, sobald der Arbeitsauftrag ausgefüllt ist.</p>}

      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Feld id={id("operator")} label="Operator">
          <select id={id("operator")} value={t.operator ?? ""} onChange={(ev) => setze((x) => ({ ...x, operator: istOperator(ev.target.value) ? ev.target.value : undefined }))} className={EINGABE}>
            <option value="">– ohne –</option>
            {([1, 2, 3] as const).map((afb) => (
              <optgroup key={afb} label={AFB_NAME[afb].de}>
                {OPERATOR_IDS.filter((o) => OPERATOREN[o].afb === afb).map((o) => (
                  <option key={o} value={o}>
                    {OPERATOREN[o].de}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Feld>
        <Feld id={id("objekt")} label="Gegenstand">
          <select id={id("objekt")} value={objektIn(e.raum, t.objekt)} onChange={(ev) => {
              const objekt = ev.target.value;
              // Modell: Lernende beginnen im Modell; Frei: im Raum
              setze((x) => ({ ...x, objekt, bearbeitung: objekt === FREI ? (x.bearbeitung === "modell" ? "text" : x.bearbeitung) : "modell" }));
            }} className={EINGABE}>
            {objekte.map((o) => (
              <option key={o.id} value={o.id}>
                {o.titel.de}
              </option>
            ))}
          </select>
        </Feld>
      </div>

      <div className="mt-4 space-y-4">
        <Feld id={id("titel")} label="Titel">
          <input id={id("titel")} lang={e.sprache} value={t.titel} onChange={(ev) => setze((x) => ({ ...x, titel: ev.target.value }))} maxLength={GRENZEN.aufgabeTitel} className={EINGABE} />
        </Feld>
        <Feld id={id("auftrag")} label="Arbeitsauftrag">
          <textarea id={id("auftrag")} lang={e.sprache} value={t.auftrag} onChange={(ev) => setze((x) => ({ ...x, auftrag: ev.target.value }))} maxLength={GRENZEN.aufgabeAuftrag} rows={5} className={TEXTFELD} />
        </Feld>
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <Feld id={id("tipp")} label="Bearbeitungshinweis (optional)">
            <textarea id={id("tipp")} lang={e.sprache} value={t.tipp} onChange={(ev) => setze((x) => ({ ...x, tipp: ev.target.value }))} maxLength={GRENZEN.aufgabeTipp} rows={2} className={TEXTFELD} />
          </Feld>
          <Feld id={id("woerter")} label="Richtwert Wörter (optional)">
            <input id={id("woerter")} type="number" inputMode="numeric" min={0} max={GRENZEN.woerter} value={t.woerter || ""} placeholder="0" onChange={(ev) => setze((x) => ({ ...x, woerter: Math.max(0, Math.min(GRENZEN.woerter, Math.round(Number(ev.target.value) || 0))) }))} className={EINGABE} />
          </Feld>
        </div>
      </div>
    </section>
  );
}

/** Lenguinis Pool des Raums nach Anforderungsbereich und Operator – übernommen wird in der Zielsprache */
function PoolWahl({ e, aendere, voll, onNeu }: { e: Eingabe; aendere: Aendere; voll: boolean; onNeu: () => void }) {
  // der ganze Pool kommt vom Server (nur für angemeldete Lehrkräfte), bis dahin die Beispielprojekte
  const ganz = usePool(e.raum);
  const pool = projekteVon(ganz ?? roomById(e.raum).tasks);
  const uebernehmen = (task: RoomTask) => {
    onNeu();
    aendere((x) => {
      if (x.aufgaben.length >= GRENZEN.aufgaben) return x;
      const neu = ausDemPool(x.raum, task, x.sprache, neueIdBrowser());
      return {
        ...x,
        aufgaben: [...x.aufgaben, neu],
        // das Medium der Aufgabe gleich einschalten
        modell: neu.bearbeitung === "modell" && !x.modell.an ? { ...x.modell, an: true } : x.modell,
        whiteboard: neu.bearbeitung === "whiteboard" && !x.whiteboard.an ? { ...x.whiteboard, an: true } : x.whiteboard,
      };
    });
  };
  const drin = (task: RoomTask) => {
    const text = taskIn(e.raum, task, "body", e.sprache);
    return e.aufgaben.some((a) => a.auftrag.trim() === text.trim());
  };
  return (
    <section aria-label="Lenguinis Pool" className={`${KARTE} mt-4 p-4 sm:p-5`}>
      <p className="font-semibold text-[#1C120C]">Lenguinis Pool · {roomById(e.raum).title.de}</p>
      <p className="mt-1 text-[0.84rem] leading-5 text-[#1C120C]/65">Übernommen wird {e.sprache === "de" ? "auf Deutsch" : "in der Zielsprache"}, mit Operator. Danach können Sie das Projekt frei anpassen.</p>
      {nachOperator(pool).map((g) => (
        <div key={g.afb ?? "ohne"} className="mt-4">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[#1C120C]/50">{g.afb ? AFB_NAME[g.afb].de : "Weitere Projekte"}</p>
          {g.operatoren.map((o) => (
            <div key={o.id ?? "ohne"} className="mt-2 border-t border-[#1C120C]/10 pt-2">
              {o.id && <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-[#1C120C]/50">AFB {OPERATOREN[o.id].afb}</p>}
              {o.id && <p className="text-[0.84rem] font-semibold text-[#C65220]">{OPERATOREN[o.id].de}</p>}
              <ul>
                {o.aufgaben.map((task) => {
                  const schon = drin(task);
                  const titel = taskIn(e.raum, task, "title", "de");
                  return (
                    <li key={task.id} className="flex items-start gap-3 py-2">
                      <span className="min-w-0 flex-1 text-[0.9rem] leading-6 text-[#1C120C]/85">
                        {titel && <span className="block font-semibold">{titel}</span>}
                        {taskIn(e.raum, task, "body", "de")}
                      </span>
                      <button type="button" onClick={() => uebernehmen(task)} disabled={voll || schon} className={`${ZWEIT} shrink-0`}>
                        {schon ? "Übernommen" : "Übernehmen"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
