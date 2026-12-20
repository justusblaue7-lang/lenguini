"use client";

/**
 * Abgaben: Übersicht Lernende × Aufgaben, Abgabe ansehen (Text, Bild des Whiteboards, Stand des
 * Modells), Rückmeldung mit „Bestanden“ oder „Überarbeiten“. Entwürfe sieht die Lehrkraft nicht –
 * nur, dass jemand an einer Aufgabe arbeitet.
 */

import { useEffect, useRef, useState } from "react";
import { codeAnzeige, istVollstaendig, woerterIn, type AbgabeInhalt, type Auftrag, type Status } from "@/lib/schule/typen";
import { GEFAHR, HAUPT, KARTE, LEISE, Meldung, TEXTFELD, ZWEIT, anfrage, datumKurz } from "../ui";
import type { Eingabe } from "./useAuftragBearbeiten";

type Stand = { status: Status; abgabe: AbgabeInhalt | null; rueckmeldung: { text: string; at: number } | null; arbeitet?: boolean };
type Person = { id: string; name: string; erstellt: number; aktiv: number; aufgaben: Record<string, Stand> };
type Auswahl = { sid: string; tid: string | null };

/**
 * Getippte, noch nicht gesendete Rückmeldungen („<Auftrag>/<Person>/<Aufgabe>“) – bleiben beim
 * Blättern zwischen Abgaben und Reitern erhalten, bis die Lehrkraft sie sendet
 */
const ENTWUERFE = new Map<string, string>();
export const offeneRueckmeldungen = () => ENTWUERFE.size > 0;
function verwirfEntwuerfe(anfang: string) {
  for (const k of [...ENTWUERFE.keys()]) if (k.startsWith(anfang)) ENTWUERFE.delete(k);
}

const STATUS: Record<Status | "arbeitet" | "leer", { text: string; cls: string }> = {
  leer: { text: "–", cls: "text-[#1C120C]/30" },
  arbeitet: { text: "arbeitet", cls: "text-[#1C120C]/55" },
  open: { text: "–", cls: "text-[#1C120C]/30" },
  submitted: { text: "abgegeben", cls: "bg-[#F26A21] text-white" },
  revise: { text: "überarbeiten", cls: "bg-[#FBE3D3] text-[#7A2E0E]" },
  approved: { text: "bestanden", cls: "bg-[#E3EBDD] text-[#2f4a2a]" },
};

function art(st: Stand | undefined): keyof typeof STATUS {
  if (!st) return "leer";
  if (st.status === "open") return st.arbeitet ? "arbeitet" : "leer";
  return st.status;
}

const nachName = (x: Person, y: Person) => x.name.localeCompare(y.name, "de", { sensitivity: "base" });

export function AbgabenTab({ a, e, onNeu }: { a: Auftrag; e: Eingabe; onNeu: (n: number) => void }) {
  const [liste, setListe] = useState<Person[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [auswahl, setAuswahl] = useState<Auswahl | null>(null);
  const [allesWeg, setAllesWeg] = useState<"frage" | "laeuft" | null>(null);
  const detail = useRef<HTMLDivElement>(null);
  // unvollständige Aufgaben sehen Lernende (noch) nicht – außer, es gibt schon Abgaben dazu
  const aufgaben = e.aufgaben.filter((t) => istVollstaendig(t) || liste?.some((p) => p.aufgaben[t.id]?.abgabe));

  // neu laden = Version erhöhen; sonst alle 30 Sekunden und beim Zurückkehren zur Seite
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    const holen = async () => {
      const r = await anfrage<{ liste: Person[] }>(`/api/schule/auftraege/${a.id}/abgaben`);
      if (!alive) return;
      if (!r.ok) return setFehler(r.fehler);
      setFehler(null);
      const l = r.daten.liste.sort(nachName);
      setListe(l);
      onNeu(l.reduce((n, s) => n + Object.values(s.aufgaben).filter((t) => t.status === "submitted").length, 0));
    };
    void holen();
    const t = window.setInterval(() => document.visibilityState === "visible" && void holen(), 30000);
    const sichtbar = () => document.visibilityState === "visible" && void holen();
    document.addEventListener("visibilitychange", sichtbar);
    return () => {
      alive = false;
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", sichtbar);
    };
  }, [a.id, onNeu, version]);

  const waehle = (x: Auswahl | null) => {
    setAuswahl(x);
    if (x) window.setTimeout(() => detail.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  };

  /** nächste Abgabe, die auf Rückmeldung wartet (zeilenweise nach der aktuellen) */
  const naechste = (von: Auswahl | null): Auswahl | null => {
    if (!liste) return null;
    const zellen: Auswahl[] = [];
    for (const p of liste) for (const t of aufgaben) if (p.aufgaben[t.id]?.status === "submitted") zellen.push({ sid: p.id, tid: t.id });
    if (!zellen.length) return null;
    const i = von ? zellen.findIndex((z) => z.sid === von.sid && z.tid === von.tid) : -1;
    return zellen.find((_, k) => k > i) ?? zellen.find((z) => !(von && z.sid === von.sid && z.tid === von.tid)) ?? null;
  };

  const aktualisiere = (sid: string, f: (p: Person) => Person | null) => {
    if (!liste) return;
    const neu = liste.flatMap((p) => {
      if (p.id !== sid) return [p];
      const x = f(p);
      return x ? [x] : [];
    });
    setListe(neu);
    onNeu(neu.reduce((n, s) => n + Object.values(s.aufgaben).filter((t) => t.status === "submitted").length, 0));
  };

  const allesLoeschen = async () => {
    setAllesWeg("laeuft");
    const r = await anfrage(`/api/schule/auftraege/${a.id}/abgaben`, { method: "DELETE" });
    setAllesWeg(null);
    if (!r.ok) return setFehler(r.fehler);
    verwirfEntwuerfe(`${a.id}/`);
    setAuswahl(null);
    setVersion((v) => v + 1);
  };

  if (!liste) return fehler ? <Meldung art="fehler">{fehler}</Meldung> : <p className="text-[#1C120C]/55">Laden …</p>;

  const offen = liste.reduce((n, s) => n + Object.values(s.aufgaben).filter((t) => t.status === "submitted").length, 0);
  const person = auswahl ? liste.find((p) => p.id === auswahl.sid) ?? null : null;
  const aufgabe = auswahl?.tid ? aufgaben.find((t) => t.id === auswahl.tid) ?? null : null;
  const weiter = naechste(auswahl);

  return (
    <div>
      {fehler && (
        <div className="mb-4">
          <Meldung art="fehler">{fehler}</Meldung>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-[0.95rem] text-[#1C120C]/70">
          <strong className="text-[#1C120C]">{liste.length}</strong> {liste.length === 1 ? "Person" : "Personen"} beigetreten ·{" "}
          <strong className="text-[#1C120C]">{offen}</strong> {offen === 1 ? "Abgabe wartet" : "Abgaben warten"} auf Rückmeldung
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {offen > 0 && (
            <button type="button" onClick={() => waehle(naechste(null))} className={HAUPT}>
              Abgaben durchsehen
            </button>
          )}
          {liste.length > 0 && (
            <a href={`/lehrkraft/auftrag/${a.id}/druck`} target="_blank" rel="noopener" className={LEISE}>
              Alles drucken ↗
            </a>
          )}
        </div>
      </div>

      {!liste.length ? (
        <div className={`${KARTE} mt-5 p-6`}>
          <p className="font-semibold">Noch ist niemand beigetreten.</p>
          <p className="mt-1 max-w-xl text-[0.9rem] leading-6 text-[#1C120C]/65">Teilen Sie den Link oder QR-Code (Reiter „Teilen“). Lernende geben einen Namen oder ein Kürzel ein und erscheinen dann hier. Abgaben sehen Sie, sobald jemand auf „Abgeben“ tippt – Entwürfe bleiben privat.</p>
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto border border-[#1C120C]/12 bg-white">
          <table className="w-full min-w-max border-collapse text-[0.88rem]">
            <thead>
              <tr className="border-b border-[#1C120C]/12 bg-[#FFFBF6] text-left">
                <th scope="col" className="sticky left-0 z-10 bg-[#FFFBF6] px-3 py-2.5 font-semibold">
                  Name
                </th>
                {aufgaben.map((t, i) => (
                  <th key={t.id} scope="col" title={t.titel} className="px-2 py-2.5 text-center font-semibold">
                    <span className="block">{i + 1}</span>
                    <span className="block max-w-[7.5rem] truncate text-[0.72rem] font-normal text-[#1C120C]/55">{t.titel}</span>
                  </th>
                ))}
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Zuletzt aktiv
                </th>
              </tr>
            </thead>
            <tbody>
              {liste.map((p) => (
                <tr key={p.id} className={`border-b border-[#1C120C]/8 last:border-0 ${auswahl?.sid === p.id ? "bg-[#FFF4EA]" : ""}`}>
                  <th scope="row" className="sticky left-0 z-10 bg-inherit px-1 py-1 text-left font-normal">
                    <button type="button" onClick={() => waehle({ sid: p.id, tid: null })} className="max-w-[12rem] truncate rounded-[2px] bg-white/0 px-2 py-1.5 text-left font-semibold hover:underline">
                      {p.name}
                    </button>
                  </th>
                  {aufgaben.map((t, i) => {
                    const st = p.aufgaben[t.id];
                    const k = art(st);
                    const s = STATUS[k];
                    const gewaehlt = auswahl?.sid === p.id && auswahl.tid === t.id;
                    return (
                      <td key={t.id} className="px-1 py-1 text-center">
                        {st?.abgabe ? (
                          <button
                            type="button"
                            onClick={() => waehle({ sid: p.id, tid: t.id })}
                            aria-label={`${p.name}, Aufgabe ${i + 1}: ${s.text}`}
                            className={`inline-flex h-8 min-w-[6.5rem] items-center justify-center rounded-[2px] px-2 text-[0.78rem] font-semibold ${s.cls} ${gewaehlt ? "outline-2 outline-offset-1 outline-[#1C120C]" : ""}`}
                          >
                            {s.text}
                          </button>
                        ) : (
                          <span aria-label={`${p.name}, Aufgabe ${i + 1}: ${k === "arbeitet" ? "arbeitet daran" : "noch nichts abgegeben"}`} className={`inline-flex h-8 min-w-[6.5rem] items-center justify-center text-[0.78rem] ${s.cls}`}>
                            {s.text}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-3 py-1 text-right text-[0.8rem] whitespace-nowrap text-[#1C120C]/55">{datumKurz(p.aktiv)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div ref={detail} className="scroll-mt-6">
        {person && aufgabe && auswahl?.tid && (
          <AbgabeAnsicht
            key={`${person.id}-${aufgabe.id}`}
            a={a}
            person={person}
            nr={aufgaben.findIndex((t) => t.id === aufgabe.id) + 1}
            aufgabe={aufgabe}
            stand={person.aufgaben[aufgabe.id]}
            weiter={weiter}
            onWeiter={() => waehle(weiter)}
            onSchliessen={() => setAuswahl(null)}
            onPerson={() => waehle({ sid: person.id, tid: null })}
            onAufgaben={(x) => aktualisiere(person.id, (p) => ({ ...p, aufgaben: x }))}
          />
        )}
        {person && auswahl && !auswahl.tid && (
          <PersonAnsicht
            key={person.id}
            a={a}
            person={person}
            aufgaben={aufgaben}
            onAufgabe={(tid) => waehle({ sid: person.id, tid })}
            onSchliessen={() => setAuswahl(null)}
            onGeloescht={() => {
              verwirfEntwuerfe(`${a.id}/${person.id}/`);
              setAuswahl(null);
              aktualisiere(person.id, () => null);
            }}
          />
        )}
      </div>

      {liste.length > 0 && (
        <section className="mt-10 border-t border-[#1C120C]/10 pt-5">
          <h2 className="text-[1.05rem] font-semibold">Alle Abgaben löschen</h2>
          <p className="mt-1 max-w-xl text-[0.86rem] leading-6 text-[#1C120C]/65">Löscht alle Lernenden dieses Auftrags mit ihren Abgaben und Ihren Rückmeldungen – z. B. bevor Sie den Auftrag mit einer neuen Klasse nutzen. Aufgaben und Material bleiben. Ohnehin werden Abgaben automatisch gelöscht, wenn die Aufbewahrungsfrist abläuft.</p>
          {allesWeg === "frage" ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => void allesLoeschen()} className={GEFAHR}>
                Ja, alle {liste.length} löschen
              </button>
              <button type="button" onClick={() => setAllesWeg(null)} className={LEISE}>
                Abbrechen
              </button>
            </div>
          ) : (
            <button type="button" disabled={allesWeg === "laeuft"} onClick={() => setAllesWeg("frage")} className={`${GEFAHR} mt-3`}>
              Alle Abgaben löschen …
            </button>
          )}
        </section>
      )}
    </div>
  );
}

function AbgabeAnsicht({
  a,
  person,
  nr,
  aufgabe,
  stand,
  weiter,
  onWeiter,
  onSchliessen,
  onPerson,
  onAufgaben,
}: {
  a: Auftrag;
  person: Person;
  nr: number;
  aufgabe: Eingabe["aufgaben"][number];
  stand: Stand | undefined;
  weiter: Auswahl | null;
  onWeiter: () => void;
  onSchliessen: () => void;
  onPerson: () => void;
  onAufgaben: (x: Record<string, Stand>) => void;
}) {
  const gesendet = stand?.rueckmeldung?.text ?? "";
  const schluessel = `${a.id}/${person.id}/${aufgabe.id}`;
  const [text, setText] = useState(() => ENTWUERFE.get(schluessel) ?? gesendet);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const ab = stand?.abgabe;
  const ungesendet = text.trim() !== gesendet.trim();

  const schreibe = (s: string) => {
    setText(s);
    if (s.trim() === gesendet.trim()) ENTWUERFE.delete(schluessel);
    else ENTWUERFE.set(schluessel, s);
  };
  const setze = async (status: Status) => {
    setBusy(true);
    setFehler(null);
    const r = await anfrage<{ aufgaben: Record<string, Stand> }>(`/api/schule/auftraege/${a.id}/abgaben/${person.id}`, { method: "PATCH", json: { aufgabe: aufgabe.id, status, text, gesehen: ab?.at } });
    setBusy(false);
    if (!r.ok) {
      // inzwischen neu abgegeben: gleich die neue Fassung zeigen, die getippte Rückmeldung bleibt
      const neu = (r.daten as { aufgaben?: Record<string, Stand> } | null)?.aufgaben;
      if (r.status === 409 && neu) onAufgaben(neu);
      return setFehler(r.fehler);
    }
    ENTWUERFE.delete(schluessel);
    onAufgaben(r.daten.aufgaben);
  };

  if (!ab || !stand) return null;
  const woerter = woerterIn(ab.text);
  const s = STATUS[art(stand)];
  return (
    <section className={`${KARTE} mt-6 p-5 sm:p-6`} aria-label={`Abgabe von ${person.name}, Aufgabe ${nr}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.84rem] text-[#1C120C]/60">
            <button type="button" onClick={onPerson} className="font-semibold text-[#1C120C] hover:underline">
              {person.name}
            </button>{" "}
            · Aufgabe {nr} · abgegeben {datumKurz(ab.at)}
          </p>
          <h3 className="mt-1 text-[1.2rem] leading-snug font-semibold" lang={a.sprache}>
            {aufgabe.titel}
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <span className={`inline-flex h-7 items-center rounded-[2px] px-2 text-[0.78rem] font-semibold ${s.cls}`}>{s.text}</span>
          <button type="button" onClick={onSchliessen} className={LEISE} aria-label="Abgabe schließen">
            Schließen
          </button>
        </div>
      </div>
      <details className="mt-2 text-[0.86rem] text-[#1C120C]/65">
        <summary className="cursor-pointer font-semibold text-[#8F3A1F]">Aufgabenstellung</summary>
        <p className="mt-1 whitespace-pre-wrap" lang={a.sprache}>
          {aufgabe.auftrag}
        </p>
      </details>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-5">
          {ab.text.trim() ? (
            <div>
              <p className="text-[0.78rem] font-semibold tracking-[0.08em] text-[#1C120C]/50 uppercase">
                Text · {woerter} {woerter === 1 ? "Wort" : "Wörter"}
                {aufgabe.woerter > 0 && ` (Richtwert ${aufgabe.woerter})`}
              </p>
              <div lang={a.sprache} className="mt-2 border-l-2 border-[#F26A21]/50 pl-4 text-[1rem] leading-7 break-words whitespace-pre-wrap">
                {ab.text}
              </div>
            </div>
          ) : (
            <p className="text-[0.9rem] text-[#1C120C]/55">Ohne Text abgegeben.</p>
          )}
          {ab.bild && (
            <div>
              <p className="text-[0.78rem] font-semibold tracking-[0.08em] text-[#1C120C]/50 uppercase">Whiteboard</p>
              <a href={`/api/schule/auftraege/${a.id}/abgaben/${person.id}/bild/${aufgabe.id}?v=${ab.at}`} target="_blank" rel="noopener" className="mt-2 block border border-[#1C120C]/12" title="In voller Größe öffnen">
                {/* eslint-disable-next-line @next/next/no-img-element -- Bild kommt geschützt vom Schulserver */}
                <img src={`/api/schule/auftraege/${a.id}/abgaben/${person.id}/bild/${aufgabe.id}?v=${ab.at}`} alt={`Whiteboard von ${person.name} zu Aufgabe ${nr}`} className="block h-auto w-full" />
              </a>
            </div>
          )}
          {ab.modell && (
            <div>
              <p className="text-[0.78rem] font-semibold tracking-[0.08em] text-[#1C120C]/50 uppercase">{ab.modell.titel}</p>
              <ul className="mt-2 space-y-1 text-[0.9rem] leading-6">
                {ab.modell.zeilen.map((z, i) => (
                  <li key={i} className="border-b border-[#1C120C]/8 pb-1 last:border-0">
                    {z}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="rueckmeldung" className="block text-[0.84rem] font-semibold text-[#1C120C]/75">
            Rückmeldung an {person.name}
          </label>
          <textarea id="rueckmeldung" value={text} onChange={(ev) => schreibe(ev.target.value)} rows={6} maxLength={4000} placeholder="Was ist gelungen? Was soll noch besser werden?" className={`${TEXTFELD} mt-1.5`} />
          <p className="mt-1 text-[0.78rem] leading-5 text-[#1C120C]/50">Erscheint in der Übersicht und im Raum bei der Aufgabe. Bei „Überarbeiten“ kann {person.name} neu abgeben.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void setze("approved")} className={HAUPT}>
              Bestanden
            </button>
            <button type="button" disabled={busy} onClick={() => void setze("revise")} className={ZWEIT}>
              Überarbeiten
            </button>
          </div>
          {stand.status !== "submitted" && (
            <button type="button" disabled={busy} onClick={() => void setze("submitted")} className={`${LEISE} mt-2`}>
              Bewertung zurücknehmen
            </button>
          )}
          {ungesendet ? (
            <p className="mt-2 text-[0.8rem] font-semibold text-[#A3360F]">Noch nicht gesendet – {person.name} sieht die Rückmeldung nach „Bestanden“ oder „Überarbeiten“.</p>
          ) : (
            stand.rueckmeldung && <p className="mt-2 text-[0.78rem] text-[#1C120C]/50">Rückmeldung gesendet am {datumKurz(stand.rueckmeldung.at)}</p>
          )}
          {fehler && (
            <div className="mt-3">
              <Meldung art="fehler">{fehler}</Meldung>
            </div>
          )}
          <div className="mt-5 border-t border-[#1C120C]/10 pt-4">
            {weiter ? (
              <button type="button" onClick={onWeiter} className={ZWEIT}>
                Nächste Abgabe →
              </button>
            ) : (
              <p className="text-[0.84rem] text-[#1C120C]/55">Keine weiteren Abgaben warten auf Rückmeldung.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function PersonAnsicht({
  a,
  person,
  aufgaben,
  onAufgabe,
  onSchliessen,
  onGeloescht,
}: {
  a: Auftrag;
  person: Person;
  aufgaben: Eingabe["aufgaben"];
  onAufgabe: (tid: string) => void;
  onSchliessen: () => void;
  onGeloescht: () => void;
}) {
  const [code, setCode] = useState<string | null>(null);
  const [weg, setWeg] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const neuerCode = async () => {
    setBusy(true);
    const r = await anfrage<{ weiter: string }>(`/api/schule/auftraege/${a.id}/abgaben/${person.id}`, { method: "POST" });
    setBusy(false);
    if (r.ok) setCode(r.daten.weiter);
    else setFehler(r.fehler);
  };
  const loeschen = async () => {
    setBusy(true);
    const r = await anfrage(`/api/schule/auftraege/${a.id}/abgaben/${person.id}`, { method: "DELETE" });
    setBusy(false);
    if (r.ok) onGeloescht();
    else setFehler(r.fehler);
  };

  return (
    <section className={`${KARTE} mt-6 p-5 sm:p-6`} aria-label={person.name}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[1.2rem] font-semibold">{person.name}</h3>
          <p className="mt-0.5 text-[0.84rem] text-[#1C120C]/60">
            beigetreten {datumKurz(person.erstellt)} · zuletzt aktiv {datumKurz(person.aktiv)}
          </p>
        </div>
        <button type="button" onClick={onSchliessen} className={LEISE}>
          Schließen
        </button>
      </div>
      <ol className="mt-4 space-y-1.5">
        {aufgaben.map((t, i) => {
          const st = person.aufgaben[t.id];
          const s = STATUS[art(st)];
          return (
            <li key={t.id} className="flex flex-wrap items-center gap-3 text-[0.9rem]">
              <span className="w-5 text-right font-semibold text-[#1C120C]/50">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate" lang={a.sprache}>
                {t.titel}
              </span>
              {st?.abgabe ? (
                <button type="button" onClick={() => onAufgabe(t.id)} className={`inline-flex h-7 items-center rounded-[2px] px-2 text-[0.78rem] font-semibold ${s.cls}`}>
                  {s.text} – ansehen
                </button>
              ) : (
                <span className={`text-[0.8rem] ${s.cls}`}>{art(st) === "arbeitet" ? "arbeitet daran" : "noch nichts abgegeben"}</span>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-6 grid gap-5 border-t border-[#1C120C]/10 pt-5 sm:grid-cols-2">
        <div>
          <p className="text-[0.9rem] font-semibold">Weiterarbeiten-Code vergessen?</p>
          <p className="mt-1 text-[0.84rem] leading-5 text-[#1C120C]/60">Ein neuer Code ersetzt den alten. Er wird nur jetzt angezeigt – bitte direkt weitergeben.</p>
          {code ? (
            <p className="mt-3 font-mono text-[1.6rem] font-semibold tracking-[0.08em]" aria-live="polite">
              {codeAnzeige(code)}
            </p>
          ) : (
            <button type="button" disabled={busy} onClick={() => void neuerCode()} className={`${ZWEIT} mt-3`}>
              Neuen Code erzeugen
            </button>
          )}
        </div>
        <div>
          <p className="text-[0.9rem] font-semibold">Daten löschen</p>
          <p className="mt-1 text-[0.84rem] leading-5 text-[#1C120C]/60">Löscht {person.name} mit allen Entwürfen, Abgaben und Rückmeldungen dieses Auftrags.</p>
          {weg ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" disabled={busy} onClick={() => void loeschen()} className={GEFAHR}>
                Ja, löschen
              </button>
              <button type="button" onClick={() => setWeg(false)} className={LEISE}>
                Abbrechen
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setWeg(true)} className={`${GEFAHR} mt-3`}>
              Löschen …
            </button>
          )}
        </div>
      </div>
      {fehler && (
        <div className="mt-4">
          <Meldung art="fehler">{fehler}</Meldung>
        </div>
      )}
    </section>
  );
}
