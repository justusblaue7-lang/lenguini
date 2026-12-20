"use client";

/** Whiteboard und interaktives Modell des Raums: an/aus, Vorlage, Thema, Lage (Stadtmodell) */

import { MODELL } from "@/lib/schule/raum";
import { GRENZEN } from "@/lib/schule/typen";
import { EINGABE, Feld, KARTE, Meldung } from "../ui";
import type { Aendere, Eingabe } from "./useAuftragBearbeiten";

export function WerkzeugeTab({ e, aendere }: { e: Eingabe; aendere: Aendere }) {
  const m = MODELL[e.raum];
  const wbAufgaben = e.aufgaben.filter((t) => t.bearbeitung === "whiteboard").length;
  const mdAufgaben = e.aufgaben.filter((t) => t.bearbeitung === "modell").length;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className={`${KARTE} p-5`}>
        <h2 className="text-[1.15rem] font-semibold">Whiteboard</h2>
        <p className="mt-1 text-[0.88rem] leading-6 text-[#1C120C]/65">Jede Aufgabe hat ihr eigenes Whiteboard: Notizen, Formen, Verbindungen, Zeichnen, Bilder. Bei der Abgabe geht ein Bild davon an Sie.</p>
        <label className="mt-4 flex cursor-pointer items-center gap-3 text-[0.95rem] font-semibold">
          <input
            type="checkbox"
            checked={e.whiteboard.an}
            onChange={(ev) => {
              const an = ev.target.checked;
              // ohne Whiteboard werden Whiteboard-Aufgaben zu Textaufgaben
              aendere((x) => ({ ...x, whiteboard: { ...x.whiteboard, an }, aufgaben: an ? x.aufgaben : x.aufgaben.map((t) => (t.bearbeitung === "whiteboard" ? { ...t, bearbeitung: "text" } : t)) }));
            }}
            className="h-5 w-5 accent-[#F26A21]"
          />
          Whiteboard im Raum nutzen
        </label>
        {!e.whiteboard.an && wbAufgaben > 0 && <p className="mt-2 text-[0.82rem] text-[#7A2E0E]">{wbAufgaben} Aufgabe(n) werden als Text bearbeitet.</p>}
        {e.whiteboard.an && (
          <fieldset className="mt-4">
            <legend className="text-[0.84rem] font-semibold text-[#1C120C]/75">Beim ersten Öffnen</legend>
            <div className="mt-2 space-y-2">
              {(
                [
                  ["leer", "Leeres Whiteboard"],
                  ["mindmap", "Mindmap-Vorlage (Feynman): Thema in der Mitte, Äste zum Erklären"],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="flex cursor-pointer items-start gap-3 text-[0.92rem] leading-6">
                  <input type="radio" name="vorlage" checked={e.whiteboard.vorlage === k} onChange={() => aendere((x) => ({ ...x, whiteboard: { ...x.whiteboard, vorlage: k } }))} className="mt-1 h-4 w-4 accent-[#F26A21]" />
                  {l}
                </label>
              ))}
            </div>
            {e.whiteboard.vorlage === "mindmap" && (
              <div className="mt-3">
                <Feld id="thema" label="Thema in der Mitte" hinweis="Leer: das Thema des Raums">
                  <input id="thema" lang={e.sprache} value={e.whiteboard.thema} maxLength={GRENZEN.thema} onChange={(ev) => aendere((x) => ({ ...x, whiteboard: { ...x.whiteboard, thema: ev.target.value } }))} className={EINGABE} />
                </Feld>
              </div>
            )}
          </fieldset>
        )}
      </section>

      <section className={`${KARTE} p-5`}>
        <h2 className="text-[1.15rem] font-semibold">Modell: {m.de}</h2>
        <p className="mt-1 text-[0.88rem] leading-6 text-[#1C120C]/65">{m.was}. Bei Aufgaben mit „{m.de}“ geht mit der Abgabe eine kurze Zusammenfassung dessen an Sie, was die Lernenden im Modell gemacht haben.</p>
        <label className="mt-4 flex cursor-pointer items-center gap-3 text-[0.95rem] font-semibold">
          <input
            type="checkbox"
            checked={e.modell.an}
            onChange={(ev) => {
              const an = ev.target.checked;
              aendere((x) => ({ ...x, modell: { ...x.modell, an }, aufgaben: an ? x.aufgaben : x.aufgaben.map((t) => (t.bearbeitung === "modell" ? { ...t, bearbeitung: "text" } : t)) }));
            }}
            className="h-5 w-5 accent-[#F26A21]"
          />
          {m.de} im Raum nutzen
        </label>
        {!e.modell.an && mdAufgaben > 0 && <p className="mt-2 text-[0.82rem] text-[#7A2E0E]">{mdAufgaben} Aufgabe(n) werden als Text bearbeitet.</p>}
        {e.modell.an && e.raum === "zukunft" && (
          <fieldset className="mt-4">
            <legend className="text-[0.84rem] font-semibold text-[#1C120C]/75">Lage beim Betreten</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  ["normal", "Normal"],
                  ["hitze", "Hitzewelle (strengere Anforderungen an Grün und Strom)"],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className={`cursor-pointer rounded-[2px] border px-3 py-2 text-[0.88rem] font-semibold ${e.modell.szenario === k ? "border-[#F26A21] bg-[#FFF4EA]" : "border-[#1C120C]/15 bg-white"}`}>
                  <input type="radio" name="szenario" checked={e.modell.szenario === k} onChange={() => aendere((x) => ({ ...x, modell: { ...x.modell, szenario: k } }))} className="sr-only" />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {!e.modell.an && (
          <div className="mt-4">
            <Meldung>Ohne Modell bleibt der Raum zum Erkunden, Lesen und Schreiben – das Modell ist dann nicht erreichbar.</Meldung>
          </div>
        )}
      </section>
    </div>
  );
}
