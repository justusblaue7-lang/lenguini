"use client";

/**
 * Einstellungen des Auftrags: Klasse, Sprache, Raum, Aufbewahrung der Abgaben; Auftrag kopieren
 * (z. B. für die Parallelklasse) oder löschen.
 */

import { useState } from "react";
import { ROOMS, roomById, type RoomId } from "@/lib/situation-rooms/rooms";
import type { TargetLang } from "@/lib/situation-rooms/vocab";
import { MODELL, SPRACHEN, SPRACHE_NAME, objekteVon } from "@/lib/schule/raum";
import { auftragEingabe } from "@/lib/schule/pruefen";
import { AUFBEWAHRUNG, GRENZEN, loeschtAm, type Auftrag } from "@/lib/schule/typen";
import { EINGABE, Feld, GEFAHR, KARTE, LEISE, Meldung, ZWEIT, anfrage, datumLang } from "../ui";
import type { Aendere, Eingabe } from "./Editor";

/** Raum wechseln: Aufgaben wandern zum Gegenstand an gleicher Stelle im neuen Raum */
function raumWechsel(x: Eingabe, raum: RoomId): Eingabe {
  const alt = objekteVon(x.raum).map((o) => o.id);
  const neu = objekteVon(raum).map((o) => o.id);
  const ziel = (objekt: string) => {
    if (neu.includes(objekt)) return objekt;
    const i = Math.max(0, alt.indexOf(objekt));
    return neu[i % neu.length];
  };
  return { ...x, raum, aufgaben: x.aufgaben.map((t) => ({ ...t, objekt: ziel(t.objekt) })) };
}

export function EinstellungenTab({ a, e, aendere, onGeloescht, onKopie }: { a: Auftrag; e: Eingabe; aendere: Aendere; onGeloescht: () => void; onKopie: (id: string) => void }) {
  const [raum, setRaum] = useState<RoomId | null>(null);
  const [weg, setWeg] = useState<"frage" | "laeuft" | null>(null);
  const [kopie, setKopie] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const kopieren = async () => {
    setKopie(true);
    setFehler(null);
    // zuerst den aktuellen Stand sichern, damit die Kopie ihn sicher enthält
    try {
      auftragEingabe(e);
    } catch (err) {
      setKopie(false);
      return setFehler(`Bitte erst die Eingaben prüfen: ${err instanceof Error ? err.message : ""}`);
    }
    const s = await anfrage(`/api/schule/auftraege/${a.id}`, { method: "PUT", json: e });
    const r = s.ok ? await anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${a.id}/kopie`, { method: "POST" }) : s;
    setKopie(false);
    if (!r.ok) return setFehler(r.fehler);
    onKopie((r.daten as { auftrag: Auftrag }).auftrag.id);
  };
  const loeschen = async () => {
    setWeg("laeuft");
    const r = await anfrage(`/api/schule/auftraege/${a.id}`, { method: "DELETE" });
    if (!r.ok) {
      setWeg(null);
      return setFehler(r.fehler);
    }
    onGeloescht();
  };

  const frist = loeschtAm({ aktiv: Math.max(a.aktiv, a.geaendert), aufbewahrung: e.aufbewahrung });

  return (
    <div className="max-w-3xl space-y-8">
      <section className="grid gap-5 sm:grid-cols-2">
        <Feld id="klasse" label="Klasse oder Kurs" hinweis="Nur für Sie und Ihre Lernenden sichtbar, z. B. „7b“ oder „Q1 Englisch GK“.">
          <input id="klasse" value={e.klasse} maxLength={GRENZEN.klasse} onChange={(ev) => aendere((x) => ({ ...x, klasse: ev.target.value }))} className={EINGABE} />
        </Feld>
        <Feld id="sprache" label="Sprache im Raum" hinweis="Sprache der Oberfläche und der Vokabeln im Raum. Ihre Aufgabentexte werden nicht übersetzt.">
          <select id="sprache" value={e.sprache} onChange={(ev) => aendere((x) => ({ ...x, sprache: ev.target.value as TargetLang }))} className={EINGABE}>
            {SPRACHEN.map((s) => (
              <option key={s} value={s}>
                {SPRACHE_NAME[s]}
              </option>
            ))}
          </select>
        </Feld>
      </section>

      <section>
        <h2 className="text-[1.05rem] font-semibold">Raum</h2>
        <p className="mt-1 text-[0.88rem] text-[#1C120C]/65">
          Jetzt: {roomById(e.raum).letter} · {roomById(e.raum).title.de} (Modell: {MODELL[e.raum].de})
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <label htmlFor="raum" className="sr-only">
              Anderer Raum
            </label>
            <select id="raum" value={raum ?? ""} onChange={(ev) => setRaum((ev.target.value || null) as RoomId | null)} className={EINGABE}>
              <option value="">Anderen Raum wählen …</option>
              {ROOMS.filter((r) => r.id !== e.raum).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.letter} · {r.title.de}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={!raum}
            onClick={() => {
              if (!raum) return;
              aendere((x) => raumWechsel(x, raum));
              setRaum(null);
            }}
            className={ZWEIT}
          >
            Raum wechseln
          </button>
        </div>
        {raum && <p className="mt-2 text-[0.82rem] leading-5 text-[#7A2E0E]">Ihre Aufgaben wandern zu den Gegenständen an gleicher Stelle im neuen Raum. Prüfen Sie danach die Zuordnung im Reiter „Aufgaben“. Begonnene Whiteboards der Lernenden bleiben erhalten.</p>}
      </section>

      <section>
        <h2 className="text-[1.05rem] font-semibold">Aufbewahrung der Abgaben</h2>
        <p className="mt-1 max-w-2xl text-[0.88rem] leading-6 text-[#1C120C]/65">Namen, Entwürfe, Abgaben und Rückmeldungen werden automatisch gelöscht, wenn so lange niemand mehr an diesem Auftrag gearbeitet hat. Wählen Sie so kurz wie möglich, so lang wie nötig.</p>
        <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Aufbewahrung">
          {AUFBEWAHRUNG.map((t) => (
            <label key={t} className={`cursor-pointer rounded-[2px] border px-3 py-2 text-[0.9rem] font-semibold ${e.aufbewahrung === t ? "border-[#F26A21] bg-[#FFF4EA]" : "border-[#1C120C]/15 bg-white hover:border-[#1C120C]/35"}`}>
              <input type="radio" name="aufbewahrung" checked={e.aufbewahrung === t} onChange={() => aendere((x) => ({ ...x, aufbewahrung: t }))} className="sr-only" />
              {t === 365 ? "1 Jahr" : `${t} Tage`}
            </label>
          ))}
        </div>
        <p className="mt-2 text-[0.84rem] text-[#1C120C]/60">Ohne weitere Aktivität gelöscht am {datumLang(frist)}.</p>
      </section>

      <section className={`${KARTE} p-5`}>
        <h2 className="text-[1.05rem] font-semibold">Auftrag kopieren</h2>
        <p className="mt-1 text-[0.88rem] leading-6 text-[#1C120C]/65">Für eine andere Klasse oder das nächste Schuljahr: Aufgaben, Einstellungen und Material werden übernommen, Abgaben nicht. Die Kopie bekommt einen eigenen Link.</p>
        <button type="button" disabled={kopie} onClick={() => void kopieren()} className={`${ZWEIT} mt-3`}>
          {kopie ? "Kopiert …" : "Kopie anlegen"}
        </button>
      </section>

      <section className="border-t border-[#1C120C]/10 pt-5">
        <h2 className="text-[1.05rem] font-semibold">Auftrag löschen</h2>
        <p className="mt-1 max-w-2xl text-[0.88rem] leading-6 text-[#1C120C]/65">
          Löscht den Auftrag mit {a.dateien.length === 1 ? "einer Datei" : `${a.dateien.length} Dateien`} im Bücherregal und allen Abgaben. Der Link funktioniert danach nicht mehr. Das lässt sich nicht rückgängig machen.
        </p>
        {weg ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" disabled={weg === "laeuft"} onClick={() => void loeschen()} className={GEFAHR}>
              Ja, endgültig löschen
            </button>
            <button type="button" onClick={() => setWeg(null)} className={LEISE}>
              Abbrechen
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setWeg("frage")} className={`${GEFAHR} mt-3`}>
            Auftrag löschen …
          </button>
        )}
      </section>
      {fehler && <Meldung art="fehler">{fehler}</Meldung>}
    </div>
  );
}
