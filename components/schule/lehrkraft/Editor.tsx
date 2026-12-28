"use client";

/**
 * Auftrag bearbeiten: Aufgaben an den Gegenständen, Whiteboard und Modell, Material im Regal,
 * Teilen (Link, QR-Code, Aushang), Abgaben mit Rückmeldung, Einstellungen. Änderungen werden
 * automatisch gespeichert, sobald sie gültig sind (useAuftragBearbeiten).
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { roomById } from "@/lib/situation-rooms/rooms";
import { SPRACHE_NAME } from "@/lib/schule/raum";
import { TAG, codeAnzeige, type Auftrag } from "@/lib/schule/typen";
import { HAUPT, LEISE, Meldung, ZWEIT, anfrage, datumKurz, uhrzeit } from "../ui";
import { AufgabenTab } from "./AufgabenTab";
import { WerkzeugeTab } from "./WerkzeugeTab";
import { MaterialTab } from "./MaterialTab";
import { TeilenTab } from "./TeilenTab";
import { AbgabenTab, offeneRueckmeldungen } from "./AbgabenTab";
import { EinstellungenTab } from "./EinstellungenTab";
import { useAuftragBearbeiten, type Stand } from "./useAuftragBearbeiten";
import { useVorlage } from "./useVorlage";
import { bewache, darfVerlassen } from "./verlassen";

type Tab = "aufgaben" | "werkzeuge" | "material" | "teilen" | "abgaben" | "einstellungen";

export function Editor({ id }: { id: string }) {
  const router = useRouter();
  const such = useSearchParams();
  const { a, e, setA, aendere, stand, meldung, andere, ladeFehler, sichern, loesen } = useAuftragBearbeiten(id);
  // Whiteboard und Recall aus dem Projekttool – die Vorlage für die Lernenden
  const vorlage = useVorlage(id, a);
  const [tab, setTab] = useState<Tab>(() => (such.get("tab") === "abgaben" ? "abgaben" : "aufgaben"));
  const [neueAbgaben, setNeueAbgaben] = useState(0);

  // getippte, nicht gesendete Rückmeldungen bleiben beim Blättern erhalten – gefragt wird erst beim Schließen und Abmelden
  useEffect(() => {
    const warn = (ev: BeforeUnloadEvent) => {
      if (offeneRueckmeldungen()) ev.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    const frei = bewache({ haengt: false, sichern: () => Promise.resolve(!offeneRueckmeldungen()) });
    return () => {
      window.removeEventListener("beforeunload", warn);
      frei();
    };
  }, []);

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
    ["aufgaben", `Projekte (${e.aufgaben.length})`],
    ["werkzeuge", "Whiteboard & Modell"],
    ["material", `Material (${a.dateien.length})`],
    ["teilen", "Teilen"],
    ["abgaben", neueAbgaben ? `Abgaben · ${neueAbgaben} neu` : "Abgaben"],
    ["einstellungen", "Einstellungen"],
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/lehrkraft"
          onNavigate={(ev) => {
            if (!darfVerlassen()) ev.preventDefault();
          }}
          className="text-[0.9rem] font-semibold text-[#8F3A1F] hover:underline"
        >
          ← Alle Aufträge
        </Link>
        <SpeicherStand stand={stand} meldung={meldung} onErneut={() => void sichern()} />
      </div>
      {stand === "konflikt" && <KonfliktFrage id={a.id} andere={andere} meldung={meldung} loesen={loesen} />}

      <label htmlFor="titel" className="sr-only">
        Titel
      </label>
      <input
        id="titel"
        value={e.titel}
        onChange={(ev) => aendere((x) => ({ ...x, titel: ev.target.value }))}
        onBlur={() => !e.titel.trim() && aendere((x) => ({ ...x, titel: a.titel }))}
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
        {tab === "aufgaben" && <AufgabenTab e={e} aendere={aendere} code={a.code} stand={stand} vorlage={vorlage} />}
        {tab === "werkzeuge" && <WerkzeugeTab e={e} aendere={aendere} />}
        {tab === "material" && <MaterialTab a={a} onAuftrag={setA} />}
        {tab === "teilen" && <TeilenTab a={a} e={e} aendere={aendere} onAuftrag={setA} />}
        {tab === "abgaben" && <AbgabenTab a={a} e={e} onNeu={setNeueAbgaben} />}
        {tab === "einstellungen" && (
          <EinstellungenTab
            a={a}
            e={e}
            aendere={aendere}
            sichern={sichern}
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

function SpeicherStand({ stand, meldung, onErneut }: { stand: Stand; meldung: string | null; onErneut: () => void }) {
  if (stand === "ungueltig" || stand === "fehler" || stand === "konflikt")
    return (
      <span role="status" className="max-w-xl text-right text-[0.85rem] font-semibold text-[#A3360F]">
        Nicht gespeichert{stand === "konflikt" ? " – bitte entscheiden, welche Fassung gilt" : `: ${meldung}`}
        {stand === "fehler" && (
          <button type="button" onClick={onErneut} className={`${LEISE} ml-2`}>
            Jetzt speichern
          </button>
        )}
      </span>
    );
  return (
    <span role="status" className="text-[0.85rem] text-[#1C120C]/55">
      {stand === "gespeichert" ? "Alle Änderungen gespeichert" : "Speichert …"}
    </span>
  );
}

/** Der Auftrag wurde inzwischen woanders geändert: ansehen und entscheiden, nichts überschreiben */
function KonfliktFrage({ id, andere, meldung, loesen }: { id: string; andere: Auftrag | null; meldung: string | null; loesen: (wahl: "andere" | "meine") => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [geoeffnet] = useState(() => Date.now());
  const waehle = async (wahl: "andere" | "meine") => {
    setBusy(true);
    await loesen(wahl);
    setBusy(false);
  };
  const n = andere?.aufgaben.length ?? 0;
  return (
    <div role="alert" className="mt-4 rounded-[2px] border border-[#A3360F]/35 bg-white p-4 text-[0.92rem] leading-6 sm:p-5">
      <p className="font-semibold">Dieser Auftrag wurde auch in einem anderen Fenster oder auf einem anderen Gerät geändert.</p>
      <p className="mt-1 text-[#1C120C]/70">
        {andere && (
          <>
            Die andere Fassung ist von {geoeffnet - andere.geaendert < TAG / 2 ? `${uhrzeit(andere.geaendert)} Uhr` : datumKurz(andere.geaendert)} und hat {n === 1 ? "eine Aufgabe" : `${n} Aufgaben`}.{" "}
          </>
        )}
        Ihre letzten Änderungen hier sind noch nicht gespeichert. Welche Fassung soll gelten?
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy} onClick={() => void waehle("andere")} className={HAUPT}>
          Andere Fassung laden
        </button>
        <button type="button" disabled={busy} onClick={() => void waehle("meine")} className={ZWEIT}>
          Meine Fassung behalten
        </button>
        <a href={`/lehrkraft/auftrag/${id}`} target="_blank" rel="noopener" className={LEISE}>
          Andere Fassung im neuen Tab ansehen ↗
        </a>
      </div>
      {meldung && <p className="mt-2 text-[0.85rem] font-semibold text-[#A3360F]">{meldung}</p>}
    </div>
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
