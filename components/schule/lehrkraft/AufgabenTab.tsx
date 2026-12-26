"use client";

/**
 * Aufgaben des Auftrags: je Aufgabe Operator, Bearbeitungsmedium (Raumansicht, Whiteboard, Modell),
 * Gegenstand im Raum, Arbeitsauftrag, freiwillig Titel und Tipp, Richtwert für die Länge und – für
 * die Zielsprache – eine deutsche Hilfe, die Lernende mit „Auf Deutsch“ einblenden. Aufgaben lassen
 * sich selbst schreiben oder aus Lenguinis Aufgabenpool übernehmen. Lernende starten jede Aufgabe
 * im Projektmodus: links das Medium, rechts schreiben und sprechen sie.
 */

import { useState } from "react";
import { MODELL, ausDemPool, nummernKurz, objekteVon } from "@/lib/schule/raum";
import { GRENZEN, istVollstaendig, type AuftragAufgabe, type Bearbeitung } from "@/lib/schule/typen";
import { neueIdBrowser } from "@/lib/schule/id";
import { roomById, type RoomTask } from "@/lib/situation-rooms/rooms";
import { AFB_NAME, OPERATOREN, OPERATOR_IDS, istOperator, nachOperator, projekteVon } from "@/lib/situation-rooms/operatoren";
import { usePool } from "@/lib/situation-rooms/pool-laden";
import { mediumName, mediumVon } from "@/lib/situation-rooms/projekt";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import { EINGABE, Feld, GEFAHR, KARTE, LEISE, TEXTFELD, ZWEIT } from "../ui";
import type { Aendere, Eingabe } from "./useAuftragBearbeiten";

export function AufgabenTab({ e, aendere }: { e: Eingabe; aendere: Aendere }) {
  const objekte = objekteVon(e.raum);
  const room = roomById(e.raum);
  const voll = e.aufgaben.length >= GRENZEN.aufgaben;

  const setze = (i: number, f: (x: AuftragAufgabe) => AuftragAufgabe) => aendere((x) => ({ ...x, aufgaben: x.aufgaben.map((t, j) => (j === i ? f(t) : t)) }));
  const schiebe = (i: number, d: -1 | 1) =>
    aendere((x) => {
      const l = [...x.aufgaben];
      const j = i + d;
      if (j < 0 || j >= l.length) return x;
      [l[i], l[j]] = [l[j], l[i]];
      return { ...x, aufgaben: l };
    });
  const entferne = (i: number) => aendere((x) => ({ ...x, aufgaben: x.aufgaben.filter((_, j) => j !== i) }));
  const neu = () =>
    aendere((x) => {
      const frei = objekte.find((o) => !x.aufgaben.some((t) => t.objekt === o.id)) ?? objekte[0];
      return { ...x, aufgaben: [...x.aufgaben, { id: neueIdBrowser(), objekt: frei.id, titel: "", auftrag: "", tipp: "", bearbeitung: "text", woerter: 0, hilfe: null }] };
    });
  const [pool, setPool] = useState(false);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
      <div>
        {e.aufgaben.length === 0 && (
          <div className={`${KARTE} p-5 text-[0.95rem] leading-6 text-[#1C120C]/70`}>
            Noch keine Aufgaben. Schreiben Sie eigene Aufgaben oder übernehmen Sie welche aus Lenguinis Aufgabenpool. Lernende beginnen jede Aufgabe im Projektmodus: links das Medium, rechts schreiben und sprechen sie.
          </div>
        )}
        <ol className="space-y-4">
          {e.aufgaben.map((t, i) => (
            <AufgabeKarte
              key={t.id}
              i={i}
              t={t}
              n={e.aufgaben.length}
              e={e}
              objekte={objekte}
              setze={(f) => setze(i, f)}
              schiebe={(d) => schiebe(i, d)}
              entferne={() => entferne(i)}
            />
          ))}
        </ol>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={neu} disabled={voll} className={ZWEIT}>
            + Aufgabe
          </button>
          <button type="button" onClick={() => setPool(!pool)} aria-expanded={pool} className={ZWEIT}>
            {pool ? "Aufgabenpool schließen" : "Aus Lenguinis Aufgabenpool wählen"}
          </button>
          {voll && <span className="self-center text-[0.82rem] text-[#1C120C]/55">Höchstens {GRENZEN.aufgaben} Aufgaben je Auftrag.</span>}
        </div>
        {pool && <PoolWahl e={e} aendere={aendere} voll={voll} />}
      </div>

      <aside className="space-y-3 text-[0.88rem] leading-6 text-[#1C120C]/70">
        <p className="font-semibold text-[#1C120C]">
          Gegenstände in {room.letter} · {room.title.de}
        </p>
        <ol className="space-y-2">
          {objekte.map((o) => {
            const nr = nummernKurz(e.aufgaben.flatMap((t, i) => (t.objekt === o.id ? [i + 1] : [])));
            return (
              <li key={o.id} className={`${KARTE} list-none p-3`}>
                <span className="flex items-center justify-between gap-2 font-semibold text-[#1C120C]">
                  {o.titel.de}
                  {nr && (
                    <span className="flex h-6 min-w-6 shrink-0 items-center justify-center whitespace-nowrap rounded-[2px] bg-[#F26A21] px-1.5 text-[0.75rem] font-bold text-white">
                      <span className="sr-only">Aufgabe </span>
                      {nr}
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-[0.8rem] leading-5">{o.text.de}</span>
              </li>
            );
          })}
        </ol>
        <p className="text-[0.8rem]">Die Nummer zeigt, welche Aufgabe dort hängt – so steht sie auch im Raum. Mehrere Aufgaben am selben Gegenstand sind möglich. Gegenstände ohne Aufgabe bleiben zum Entdecken (Wörter, Texte).</p>
        <p className="text-[0.8rem]">„Aufgabe beginnen“ führt Lernende in den Projektmodus: links das Bearbeitungsmedium (Raumansicht, Whiteboard oder {MODELL[e.raum].de}), rechts halten sie ihr Ergebnis schriftlich fest und sprechen es ein. Sprachaufnahmen bleiben auf dem Gerät.</p>
      </aside>
    </div>
  );
}

function AufgabeKarte({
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
  const [hilfeAuf, setHilfeAuf] = useState(!!t.hilfe);
  const id = (k: string) => `a${i}-${k}`;
  const arten: [Bearbeitung, string, boolean][] = [
    ["text", "Raumansicht", true],
    ["whiteboard", "Whiteboard", e.whiteboard.an],
    ["modell", MODELL[e.raum].de, e.modell.an],
  ];
  const hilfe = t.hilfe ?? { titel: "", auftrag: "", tipp: "" };
  const setHilfe = (k: keyof typeof hilfe, v: string) => setze((x) => ({ ...x, hilfe: { ...(x.hilfe ?? { titel: "", auftrag: "", tipp: "" }), [k]: v } }));

  return (
    <li className={`${KARTE} list-none p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-[#C65220]">Aufgabe {i + 1}</p>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => schiebe(-1)} disabled={i === 0} aria-label={`Aufgabe ${i + 1} nach oben`} className="h-9 w-9 rounded-[2px] text-[#1C120C]/60 hover:bg-[#1C120C]/6 disabled:opacity-30">
            ↑
          </button>
          <button type="button" onClick={() => schiebe(1)} disabled={i === n - 1} aria-label={`Aufgabe ${i + 1} nach unten`} className="h-9 w-9 rounded-[2px] text-[#1C120C]/60 hover:bg-[#1C120C]/6 disabled:opacity-30">
            ↓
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
      {weg && <p className="mt-1 text-[0.8rem] text-[#7A2E0E]">Abgaben zu dieser Aufgabe werden danach nicht mehr angezeigt.</p>}
      {!istVollstaendig(t) && <p className="mt-1 text-[0.82rem] text-[#7A2E0E]">Noch unvollständig: Lernende sehen die Aufgabe, sobald der Arbeitsauftrag ausgefüllt ist.</p>}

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
        <Feld id={id("objekt")} label="Gegenstand im Raum">
          <select id={id("objekt")} value={t.objekt} onChange={(ev) => setze((x) => ({ ...x, objekt: ev.target.value }))} className={EINGABE}>
            {objekte.map((o) => (
              <option key={o.id} value={o.id}>
                {o.titel.de}
              </option>
            ))}
          </select>
        </Feld>
        <fieldset>
          <legend className="text-[0.84rem] font-semibold text-[#1C120C]/75">Bearbeitungsmedium</legend>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {arten.map(([k, l, an]) => (
              <label key={k} className={`rounded-[2px] border px-3 py-2.5 text-[0.88rem] font-semibold transition-colors ${!an ? "cursor-not-allowed opacity-40" : "cursor-pointer"} ${t.bearbeitung === k ? "border-[#F26A21] bg-[#FFF4EA]" : "border-[#1C120C]/15 bg-white hover:border-[#1C120C]/35"}`} title={!an ? "Im Reiter „Whiteboard & Modell“ einschalten" : undefined}>
                <input type="radio" name={id("art")} value={k} checked={t.bearbeitung === k} disabled={!an} onChange={() => setze((x) => ({ ...x, bearbeitung: k }))} className="sr-only" />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="mt-4 space-y-4">
        <Feld id={id("titel")} label={`Titel (freiwillig, ${e.sprache === "de" ? "Deutsch" : "in der Zielsprache"})`}>
          <input id={id("titel")} lang={e.sprache} value={t.titel} onChange={(ev) => setze((x) => ({ ...x, titel: ev.target.value }))} maxLength={GRENZEN.aufgabeTitel} className={EINGABE} />
        </Feld>
        <Feld id={id("auftrag")} label="Arbeitsauftrag">
          <textarea id={id("auftrag")} lang={e.sprache} value={t.auftrag} onChange={(ev) => setze((x) => ({ ...x, auftrag: ev.target.value }))} maxLength={GRENZEN.aufgabeAuftrag} rows={4} className={TEXTFELD} />
        </Feld>
        <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
          <Feld id={id("tipp")} label="Tipp von Lenguini (freiwillig)" hinweis="Erscheint unter der Aufgabe und im Tutor-Panel.">
            <textarea id={id("tipp")} lang={e.sprache} value={t.tipp} onChange={(ev) => setze((x) => ({ ...x, tipp: ev.target.value }))} maxLength={GRENZEN.aufgabeTipp} rows={2} className={TEXTFELD} />
          </Feld>
          <Feld id={id("woerter")} label="Richtwert Wörter" hinweis="0 = keiner">
            <input id={id("woerter")} type="number" inputMode="numeric" min={0} max={GRENZEN.woerter} value={t.woerter || ""} placeholder="0" onChange={(ev) => setze((x) => ({ ...x, woerter: Math.max(0, Math.min(GRENZEN.woerter, Math.round(Number(ev.target.value) || 0))) }))} className={EINGABE} />
          </Feld>
        </div>
        {e.sprache !== "de" && (
          <div className="border-t border-[#1C120C]/10 pt-3">
            <button type="button" onClick={() => setHilfeAuf(!hilfeAuf)} aria-expanded={hilfeAuf} className={LEISE}>
              {hilfeAuf ? "▾" : "▸"} Hilfe auf Deutsch {t.hilfe ? "" : "(freiwillig)"}
            </button>
            {hilfeAuf && (
              <div className="mt-3 space-y-3">
                <p className="text-[0.8rem] leading-5 text-[#1C120C]/55">Lernende blenden sie mit „Auf Deutsch“ ein. Leer gelassen, bleibt der Text in der Zielsprache.</p>
                <Feld id={id("h-titel")} label="Titel auf Deutsch">
                  <input id={id("h-titel")} lang="de" value={hilfe.titel} onChange={(ev) => setHilfe("titel", ev.target.value)} maxLength={GRENZEN.aufgabeTitel} className={EINGABE} />
                </Feld>
                <Feld id={id("h-auftrag")} label="Arbeitsauftrag auf Deutsch">
                  <textarea id={id("h-auftrag")} lang="de" value={hilfe.auftrag} onChange={(ev) => setHilfe("auftrag", ev.target.value)} maxLength={GRENZEN.aufgabeAuftrag} rows={3} className={TEXTFELD} />
                </Feld>
                <Feld id={id("h-tipp")} label="Tipp auf Deutsch">
                  <textarea id={id("h-tipp")} lang="de" value={hilfe.tipp} onChange={(ev) => setHilfe("tipp", ev.target.value)} maxLength={GRENZEN.aufgabeTipp} rows={2} className={TEXTFELD} />
                </Feld>
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

/** Lenguinis Aufgabenpool des Raums nach Anforderungsbereich und Operator – übernommen wird in der Zielsprache mit deutscher Hilfe */
function PoolWahl({ e, aendere, voll }: { e: Eingabe; aendere: Aendere; voll: boolean }) {
  // der ganze Pool kommt vom Server (nur für angemeldete Lehrkräfte), bis dahin die Beispielprojekte
  const ganz = usePool(e.raum);
  const pool = projekteVon(ganz ?? roomById(e.raum).tasks);
  const uebernehmen = (task: RoomTask) =>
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
  const drin = (task: RoomTask) => {
    const text = taskIn(e.raum, task, "body", e.sprache);
    return e.aufgaben.some((a) => a.auftrag.trim() === text.trim());
  };
  return (
    <section aria-label="Lenguinis Aufgabenpool" className={`${KARTE} mt-4 p-4 sm:p-5`}>
      <p className="font-semibold text-[#1C120C]">Lenguinis Aufgabenpool · {roomById(e.raum).title.de}</p>
      <p className="mt-1 text-[0.84rem] leading-5 text-[#1C120C]/65">
        Übernommen wird {e.sprache === "de" ? "auf Deutsch" : "in der Zielsprache, mit deutscher Hilfe"}, mit Operator und Bearbeitungsmedium. Danach können Sie die Aufgabe frei anpassen. Wird das Medium dafür gebraucht, schaltet es sich ein.
      </p>
      {nachOperator(pool).map((g) => (
        <div key={g.afb ?? "ohne"} className="mt-4">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[#1C120C]/50">{g.afb ? AFB_NAME[g.afb].de : "Weitere Aufgaben"}</p>
          {g.operatoren.map((o) => (
            <div key={o.id ?? "ohne"} className="mt-2 border-t border-[#1C120C]/10 pt-2">
              {o.id && <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-[#1C120C]/50">AFB {OPERATOREN[o.id].afb}</p>}
              {o.id && <p className="text-[0.84rem] font-semibold text-[#C65220]">{OPERATOREN[o.id].de}</p>}
              <ul>
                {o.aufgaben.map((task) => {
                  const schon = drin(task);
                  const m = mediumName(e.raum, mediumVon(e.raum, task));
                  const titel = taskIn(e.raum, task, "title", "de");
                  return (
                    <li key={task.id} className="flex items-start gap-3 py-2">
                      <span className="min-w-0 flex-1 text-[0.9rem] leading-6 text-[#1C120C]/85">
                        {titel && <span className="block font-semibold">{titel}</span>}
                        {taskIn(e.raum, task, "body", "de")}
                        <span className="mt-0.5 block text-[0.78rem] text-[#1C120C]/50">Bearbeitungsmedium: {m.de}</span>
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
