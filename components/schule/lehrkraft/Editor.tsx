"use client";

/**
 * Auftrag bearbeiten: Aufgaben an den Gegenständen, Whiteboard und Modell, Material im Regal,
 * Teilen (Link, QR-Code, Aushang), Abgaben mit Rückmeldung, Einstellungen. Änderungen werden
 * automatisch gespeichert, sobald sie gültig sind (dieselbe Prüfung wie auf dem Server).
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { roomById } from "@/lib/situation-rooms/rooms";
import { SPRACHE_NAME } from "@/lib/schule/raum";
import { auftragEingabe } from "@/lib/schule/pruefen";
import { codeAnzeige, type Auftrag, type AuftragEingabe } from "@/lib/schule/typen";
import { Meldung, anfrage } from "../ui";
import { AufgabenTab } from "./AufgabenTab";
import { WerkzeugeTab } from "./WerkzeugeTab";
import { MaterialTab } from "./MaterialTab";
import { TeilenTab } from "./TeilenTab";
import { AbgabenTab } from "./AbgabenTab";
import { EinstellungenTab } from "./EinstellungenTab";

export type Eingabe = Omit<AuftragEingabe, "dateien">;
export type Aendere = (f: (x: Eingabe) => Eingabe) => void;

type Tab = "aufgaben" | "werkzeuge" | "material" | "teilen" | "abgaben" | "einstellungen";
type Stand = "gespeichert" | "wartet" | "speichert" | "ungueltig" | "fehler";

const eingabeVon = (a: Auftrag): Eingabe => ({
  titel: a.titel,
  klasse: a.klasse,
  raum: a.raum,
  sprache: a.sprache,
  aufgaben: a.aufgaben,
  whiteboard: a.whiteboard,
  modell: a.modell,
  offen: a.offen,
  bis: a.bis,
  aufbewahrung: a.aufbewahrung,
});

export function Editor({ id }: { id: string }) {
  const router = useRouter();
  const such = useSearchParams();
  const [a, setA] = useState<Auftrag | null>(null);
  const [e, setE] = useState<Eingabe | null>(null);
  const [ladeFehler, setLadeFehler] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() => (such.get("tab") === "abgaben" ? "abgaben" : "aufgaben"));
  const [stand, setStand] = useState<Stand>("gespeichert");
  const [meldung, setMeldung] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [neueAbgaben, setNeueAbgaben] = useState(0);

  const eRef = useRef(e);
  // Änderungen, die noch nicht beim Server sind (Version der letzten Änderung bzw. Speicherung)
  const zuletzt = useRef({ geaendert: 0, gesichert: 0 });
  useEffect(() => {
    eRef.current = e;
  });

  useEffect(() => {
    let alive = true;
    void anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${id}`).then((r) => {
      if (!alive) return;
      if (!r.ok) return setLadeFehler(r.status === 404 ? "Diesen Auftrag gibt es nicht (mehr) – oder er gehört einer anderen Lehrkraft." : r.fehler);
      setA(r.daten.auftrag);
      setE(eingabeVon(r.daten.auftrag));
    });
    return () => {
      alive = false;
    };
  }, [id]);

  const aendere = useCallback<Aendere>((f) => {
    setE((x) => (x ? f(x) : x));
    setStand("wartet");
    zuletzt.current.geaendert++;
    setVersion((v) => v + 1);
  }, []);

  const sichern = useCallback(
    async () => {
      const x = eRef.current;
      if (!x) return;
      try {
        auftragEingabe(x);
      } catch (err) {
        setStand("ungueltig");
        setMeldung(err instanceof Error ? err.message : "Bitte Eingaben prüfen");
        return;
      }
      setStand("speichert");
      const nr = zuletzt.current.geaendert;
      const r = await anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${id}`, { method: "PUT", json: x });
      if (!r.ok) {
        setStand("fehler");
        setMeldung(r.fehler);
        return;
      }
      setA(r.daten.auftrag);
      setMeldung(null);
      zuletzt.current.gesichert = Math.max(zuletzt.current.gesichert, nr);
      // inzwischen weiter getippt? dann folgt gleich die nächste Speicherung
      setStand((s) => (s === "speichert" && zuletzt.current.gesichert === zuletzt.current.geaendert ? "gespeichert" : s));
    },
    [id],
  );

  useEffect(() => {
    if (!version) return;
    const t = window.setTimeout(() => void sichern(), 900);
    return () => window.clearTimeout(t);
  }, [version, sichern]);

  // Seite verlassen mit ungespeicherten Änderungen: noch senden (keepalive) bzw. warnen
  const offen = stand === "wartet" || stand === "speichert";
  useEffect(() => {
    if (!offen) return;
    const warn = (ev: BeforeUnloadEvent) => {
      ev.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [offen]);
  useEffect(
    () => () => {
      const x = eRef.current;
      if (!x || zuletzt.current.gesichert === zuletzt.current.geaendert) return;
      try {
        auftragEingabe(x);
        void fetch(`/api/schule/auftraege/${id}`, { method: "PUT", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(x) });
      } catch {
        // ungültig: nichts senden
      }
    },
    [id],
  );

  if (ladeFehler)
    return (
      <div>
        <Link href="/lehrkraft" className="text-[0.9rem] font-semibold text-[#8F3A1F] hover:underline">
          ← Alle Aufträge
        </Link>
        <div className="mt-6">
          <Meldung art="fehler">{ladeFehler}</Meldung>
        </div>
      </div>
    );
  if (!a || !e) return <p className="text-[#1C120C]/55">Laden …</p>;

  const room = roomById(e.raum);
  const tabs: [Tab, string][] = [
    ["aufgaben", `Aufgaben (${e.aufgaben.length})`],
    ["werkzeuge", "Whiteboard & Modell"],
    ["material", `Material (${a.dateien.length})`],
    ["teilen", "Teilen"],
    ["abgaben", neueAbgaben ? `Abgaben · ${neueAbgaben} neu` : "Abgaben"],
    ["einstellungen", "Einstellungen"],
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/lehrkraft" className="text-[0.9rem] font-semibold text-[#8F3A1F] hover:underline">
          ← Alle Aufträge
        </Link>
        <SpeicherStand stand={stand} meldung={meldung} />
      </div>

      <label htmlFor="titel" className="sr-only">
        Titel
      </label>
      <input
        id="titel"
        value={e.titel}
        onChange={(ev) => aendere((x) => ({ ...x, titel: ev.target.value }))}
        maxLength={120}
        placeholder="Titel des Auftrags"
        className="mt-3 block w-full border-b border-transparent bg-transparent font-serif text-[1.9rem] leading-tight tracking-[-0.03em] outline-none hover:border-[#1C120C]/15 focus:border-[#F26A21] sm:text-[2.2rem]"
      />
      <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[0.88rem] text-[#1C120C]/60">
        <span>
          {room.letter} · {room.title.de}
        </span>
        <span>{SPRACHE_NAME[e.sprache]}</span>
        {e.klasse && <span>{e.klasse}</span>}
        <span className="font-mono">Code {codeAnzeige(a.code)}</span>
        <span className={e.offen ? "text-[#4f6a44]" : "text-[#A3360F]"}>{e.offen ? "nimmt Abgaben an" : "Abgabe geschlossen"}</span>
      </p>

      <div className="mt-6 overflow-x-auto border-b border-[#1C120C]/12" role="tablist" aria-label="Bereiche des Auftrags">
        <div className="flex min-w-max gap-1">
          {tabs.map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              id={`tab-${k}`}
              aria-selected={tab === k}
              aria-controls={`panel-${k}`}
              onClick={() => setTab(k)}
              className={`-mb-px border-b-2 px-3 py-2.5 text-[0.92rem] font-semibold transition-colors ${tab === k ? "border-[#F26A21] text-[#1C120C]" : "border-transparent text-[#1C120C]/55 hover:text-[#1C120C]"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="pt-6">
        {tab === "aufgaben" && <AufgabenTab e={e} aendere={aendere} />}
        {tab === "werkzeuge" && <WerkzeugeTab e={e} aendere={aendere} />}
        {tab === "material" && <MaterialTab a={a} onAuftrag={setA} />}
        {tab === "teilen" && <TeilenTab a={a} e={e} aendere={aendere} onAuftrag={setA} />}
        {tab === "abgaben" && <AbgabenTab a={a} e={e} onNeu={setNeueAbgaben} />}
        {tab === "einstellungen" && (
          <EinstellungenTab
            a={a}
            e={e}
            aendere={aendere}
            onGeloescht={() => router.push("/lehrkraft")}
            onKopie={(nid) => router.push(`/lehrkraft/auftrag/${nid}`)}
          />
        )}
      </div>
      {/* Zahl neuer Abgaben auch ohne geöffneten Reiter */}
      {tab !== "abgaben" && <AbgabenZaehler id={a.id} onNeu={setNeueAbgaben} />}
    </div>
  );
}

function SpeicherStand({ stand, meldung }: { stand: Stand; meldung: string | null }) {
  if (stand === "ungueltig" || stand === "fehler")
    return (
      <span role="status" className="max-w-xl text-right text-[0.85rem] font-semibold text-[#A3360F]">
        Nicht gespeichert: {meldung}
      </span>
    );
  return (
    <span role="status" className="text-[0.85rem] text-[#1C120C]/55">
      {stand === "gespeichert" ? "Alle Änderungen gespeichert" : "Speichert …"}
    </span>
  );
}

function AbgabenZaehler({ id, onNeu }: { id: string; onNeu: (n: number) => void }) {
  useEffect(() => {
    let alive = true;
    const holen = async () => {
      const r = await anfrage<{ liste: { aufgaben: Record<string, { status: string }> }[] }>(`/api/schule/auftraege/${id}/abgaben`);
      if (alive && r.ok) onNeu(r.daten.liste.reduce((n, s) => n + Object.values(s.aufgaben).filter((t) => t.status === "submitted").length, 0));
    };
    void holen();
    const t = window.setInterval(() => document.visibilityState === "visible" && void holen(), 45000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [id, onNeu]);
  return null;
}
