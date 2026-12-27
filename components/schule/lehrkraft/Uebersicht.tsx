"use client";

/**
 * Aufträge der Lehrkraft: Liste mit Überblick (Teilnehmende, neue Abgaben) und „Neuer Auftrag“
 * mit Raum, Sprache und – auf Wunsch – Lenguinis Beispielaufgaben als Ausgangspunkt.
 */

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ROOMS, roomById, type RoomId } from "@/lib/situation-rooms/rooms";
import type { TargetLang } from "@/lib/situation-rooms/vocab";
import { MODELL, SPRACHEN, SPRACHE_NAME, beispielAufgaben } from "@/lib/schule/raum";
import { DEMO, DEMO_RAUM, raumGesperrt } from "@/lib/schule/demo/schalter";
import { AUFBEWAHRUNG_STANDARD, codeAnzeige, type Auftrag } from "@/lib/schule/typen";
import { neueIdBrowser } from "@/lib/schule/id";
import { posterSrc } from "@/components/situation-rooms/posters";
import { EINGABE, Feld, GEFAHR, HAUPT, KARTE, KICKER, LEISE, Meldung, ZWEIT, anfrage, datumKurz, datumLang } from "../ui";
import { useLehrkraft } from "./Rahmen";

type Eintrag = { id: string; code: string; titel: string; klasse: string; raum: RoomId; sprache: TargetLang; aufgaben: number; dateien: number; offen: boolean; bis: string | null; geaendert: number; schueler: number; neu: number; loeschtAm: number };

export function Uebersicht() {
  const { lk } = useLehrkraft();
  const [liste, setListe] = useState<Eintrag[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [neu, setNeu] = useState(false);

  useEffect(() => {
    let alive = true;
    const holen = async () => {
      const r = await anfrage<{ liste: Eintrag[] }>("/api/schule/auftraege");
      if (!alive) return;
      if (r.ok) setListe(r.daten.liste);
      else setFehler(r.fehler);
    };
    void holen();
    const id = window.setInterval(() => document.visibilityState === "visible" && void holen(), 60000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={KICKER}>{lk.name}</p>
          <h1 className="mt-1 font-serif text-[2rem] leading-tight tracking-[-0.03em]">Ihre Aufträge</h1>
        </div>
        {!neu && (
          <button type="button" onClick={() => setNeu(true)} className={HAUPT}>
            + Neuer Auftrag
          </button>
        )}
      </div>

      {neu && <NeuerAuftrag onAbbrechen={() => setNeu(false)} />}
      {fehler && (
        <div className="mt-6">
          <Meldung art="fehler">{fehler}</Meldung>
        </div>
      )}

      {liste && liste.length === 0 && !neu && (
        <div className={`${KARTE} mt-8 p-6`}>
          <p className="text-[1.05rem] font-semibold">So funktioniert es</p>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-[0.95rem] leading-6 text-[#1C120C]/75">
            <li>Auftrag anlegen: Raum und Sprache wählen, eigene Projekte schreiben (oder Lenguinis Beispielprojekte anpassen) und gleich im Projekttool ausprobieren.</li>
            <li>Festlegen, ob Whiteboard und Modell des Raums genutzt werden, und Material ins Bücherregal legen (PDF oder Bild).</li>
            <li>Link oder QR-Code an die Klasse geben – im Unterricht oder als Hausaufgabe. Lernende brauchen kein Konto, nur einen Namen.</li>
            <li>Abgaben ansehen, als bestanden markieren oder mit Kommentar zur Überarbeitung zurückgeben.</li>
          </ol>
        </div>
      )}

      {liste && liste.length > 0 && (
        <ul className="mt-8 grid gap-3 md:grid-cols-2">
          {liste.map((a) => (
            <AuftragEintrag key={a.id} a={a} onGeloescht={() => setListe((l) => l && l.filter((x) => x.id !== a.id))} onFehler={setFehler} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Ein Auftrag in der Liste: öffnen oder – nach Rückfrage – endgültig löschen */
function AuftragEintrag({ a, onGeloescht, onFehler }: { a: Eintrag; onGeloescht: () => void; onFehler: (f: string | null) => void }) {
  const r = roomById(a.raum);
  const [weg, setWeg] = useState<null | "fragen" | "laeuft">(null);
  const loeschen = async () => {
    setWeg("laeuft");
    onFehler(null);
    const res = await anfrage(`/api/schule/auftraege/${a.id}`, { method: "DELETE" });
    if (!res.ok) {
      setWeg(null);
      return onFehler(res.fehler);
    }
    onGeloescht();
  };
  return (
    <li className={`${KARTE} list-none transition-colors hover:border-[#1C120C]/35`}>
      <Link href={`/lehrkraft/auftrag/${a.id}`} className="flex gap-4 p-4 pb-2">
        <span className="relative hidden h-20 w-28 shrink-0 overflow-hidden rounded-[2px] bg-[#1C120C] sm:block">
          <Image src={posterSrc(a.raum, "de")} alt="" fill sizes="112px" className="object-cover" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span className="block min-w-0 truncate text-[1.05rem] font-semibold">{a.titel}</span>
            {a.neu > 0 && <span className="shrink-0 rounded-[2px] bg-[#F26A21] px-2 py-0.5 text-[0.72rem] font-bold text-white">{a.neu} neu</span>}
          </span>
          <span className="mt-0.5 block text-[0.82rem] text-[#1C120C]/60">
            {[a.klasse, `${r.letter} · ${r.title.de}`, SPRACHE_NAME[a.sprache]].filter(Boolean).join(" · ")}
          </span>
          <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.8rem] text-[#1C120C]/55">
            <span>{a.aufgaben === 1 ? "1 Projekt" : `${a.aufgaben} Projekte`}</span>
            <span>{a.schueler} Lernende</span>
            <span className="font-mono">{codeAnzeige(a.code)}</span>
            <span>{a.offen ? (a.bis ? `bis ${datumLang(a.bis)}` : "offen") : "geschlossen"}</span>
            <span>geändert {datumKurz(a.geaendert)}</span>
          </span>
        </span>
      </Link>
      <div className="flex flex-wrap items-center justify-end gap-2 px-4 pb-3">
        {weg === null ? (
          <button type="button" onClick={() => setWeg("fragen")} aria-label={`Auftrag „${a.titel}“ löschen`} className={LEISE}>
            Löschen
          </button>
        ) : (
          <>
            <span className="mr-auto text-[0.8rem] leading-5 text-[#7A2E0E]">
              {a.schueler === 0 ? "Löscht den Auftrag mit dem Bücherregal." : `Löscht den Auftrag mit dem Bücherregal und den Abgaben von ${a.schueler === 1 ? "1 Lernenden" : `${a.schueler} Lernenden`}.`} Der Link funktioniert danach nicht mehr. Das lässt sich nicht rückgängig machen.
            </span>
            <button type="button" onClick={() => void loeschen()} disabled={weg === "laeuft"} className={`${GEFAHR} h-9 px-3 text-[0.85rem]`}>
              {weg === "laeuft" ? "Wird gelöscht …" : "Endgültig löschen"}
            </button>
            <button type="button" onClick={() => setWeg(null)} disabled={weg === "laeuft"} className={LEISE}>
              Abbrechen
            </button>
          </>
        )}
      </div>
    </li>
  );
}

function NeuerAuftrag({ onAbbrechen }: { onAbbrechen: () => void }) {
  const router = useRouter();
  const [titel, setTitel] = useState("");
  const [klasse, setKlasse] = useState("");
  const [raum, setRaum] = useState<RoomId>(DEMO ? DEMO_RAUM : "job");
  const [sprache, setSprache] = useState<TargetLang>("en");
  const [beispiel, setBeispiel] = useState(true);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const anlegen = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFehler(null);
    const body: Omit<Auftrag, "v" | "id" | "code" | "lk" | "dateien" | "erstellt" | "geaendert" | "aktiv"> = {
      titel,
      klasse,
      raum,
      sprache,
      aufgaben: beispiel ? beispielAufgaben(raum, sprache, neueIdBrowser) : [],
      whiteboard: { an: true, vorlage: "leer", thema: "" },
      modell: { an: true, szenario: "normal" },
      offen: true,
      bis: null,
      aufbewahrung: AUFBEWAHRUNG_STANDARD,
    };
    const r = await anfrage<{ auftrag: Auftrag }>("/api/schule/auftraege", { method: "POST", json: body });
    if (!r.ok) {
      setBusy(false);
      return setFehler(r.fehler);
    }
    router.push(`/lehrkraft/auftrag/${r.daten.auftrag.id}`);
  };

  return (
    <form onSubmit={anlegen} className={`${KARTE} mt-6 p-5 sm:p-6`}>
      <h2 className="text-[1.2rem] font-semibold">Neuer Auftrag</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_14rem]">
        <Feld id="titel" label="Titel" hinweis="Sehen die Lernenden, z. B. „Job interview – Unit 4“">
          <input id="titel" value={titel} onChange={(e) => setTitel(e.target.value)} maxLength={120} required className={EINGABE} />
        </Feld>
        <Feld id="klasse" label="Klasse oder Kurs (freiwillig)">
          <input id="klasse" value={klasse} onChange={(e) => setKlasse(e.target.value)} maxLength={40} placeholder="z. B. 9b Englisch" className={EINGABE} />
        </Feld>
      </div>

      <fieldset className="mt-5">
        <legend className="text-[0.84rem] font-semibold text-[#1C120C]/75">Raum</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
          {ROOMS.map((r) => {
            const zu = raumGesperrt(r.id);
            return (
              <label key={r.id} className={`flex gap-3 rounded-[2px] border p-2.5 transition-colors ${zu ? "cursor-not-allowed border-[#1C120C]/10 bg-[#1C120C]/[0.03] opacity-50" : raum === r.id ? "cursor-pointer border-[#F26A21] bg-[#FFF4EA]" : "cursor-pointer border-[#1C120C]/12 bg-white hover:border-[#1C120C]/35"}`}>
                <input type="radio" name="raum" value={r.id} checked={raum === r.id} disabled={zu} onChange={() => setRaum(r.id)} className="sr-only" />
                <span className="relative hidden h-14 w-20 shrink-0 overflow-hidden rounded-[2px] bg-[#1C120C] sm:block">
                  <Image src={posterSrc(r.id, "de")} alt="" fill sizes="80px" className="object-cover" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.92rem] font-semibold leading-snug">
                    {r.letter} · {r.title.de}
                  </span>
                  <span className="mt-0.5 block text-[0.76rem] leading-snug text-[#1C120C]/55">{zu ? "In der Demo gesperrt" : `Modell: ${MODELL[r.id].de}`}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-[0.84rem] font-semibold text-[#1C120C]/75">Sprache im Raum</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {SPRACHEN.map((l) => (
            <label key={l} className={`cursor-pointer rounded-[2px] border px-4 py-2.5 text-[0.92rem] font-semibold transition-colors ${sprache === l ? "border-[#F26A21] bg-[#FFF4EA]" : "border-[#1C120C]/12 bg-white hover:border-[#1C120C]/35"}`}>
              <input type="radio" name="sprache" value={l} checked={sprache === l} onChange={() => setSprache(l)} className="sr-only" />
              {SPRACHE_NAME[l]}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-[0.8rem] text-[#1C120C]/55">Bedienung, Gegenstände und Wörter im Raum erscheinen in dieser Sprache. Deutsch eignet sich für DaZ/DaF.</p>
      </fieldset>

      <label className="mt-5 flex cursor-pointer items-start gap-3 text-[0.92rem] leading-6">
        <input type="checkbox" checked={beispiel} onChange={(e) => setBeispiel(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#F26A21]" />
        <span>
          <span className="font-semibold">Lenguinis vier Beispielprojekte übernehmen</span> – in der gewählten Sprache. Sie können sie danach frei ändern, löschen oder ergänzen.
        </span>
      </label>

      {fehler && (
        <div className="mt-4">
          <Meldung art="fehler">{fehler}</Meldung>
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="submit" disabled={busy || !titel.trim()} className={HAUPT}>
          {busy ? "Wird angelegt …" : "Anlegen"}
        </button>
        <button type="button" onClick={onAbbrechen} className={ZWEIT}>
          Abbrechen
        </button>
      </div>
    </form>
  );
}
