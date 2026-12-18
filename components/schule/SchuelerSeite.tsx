"use client";

/**
 * Auftrag für Lernende (/a/<code>): beitreten mit einem selbst gewählten Namen, auf einem anderen
 * Gerät mit dem Weiterarbeiten-Code fortsetzen, Überblick über die Aufgaben und Rückmeldungen,
 * Raum betreten, abmelden und die eigenen Daten löschen. Für die Lehrkraft des Auftrags: Vorschau.
 */

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { roomById } from "@/lib/situation-rooms/rooms";
import { setScenario, setTargetLang } from "@/lib/situation-rooms/store";
import { SPRACHE_NAME } from "@/lib/schule/raum";
import { codeAnzeige, type AuftragOeffentlich, type IchStand, type Status } from "@/lib/schule/typen";
import { speicherLoeschen, speicherTrennen } from "@/lib/schule/speicher";
import { posterSrc } from "@/components/situation-rooms/posters";
import { AuftragProvider } from "./AuftragKontext";
import { EINGABE, Feld, GEFAHR, HAUPT, KARTE, KICKER, LEISE, Meldung, SchulRahmen, ZWEIT, anfrage, datumLang } from "./ui";

const RoomViewer = dynamic(() => import("@/components/situation-rooms/RoomViewer"), { ssr: false });

type Daten = { auftrag: AuftragOeffentlich; ich: IchStand | null; vorschau: boolean };

const STATUS: Record<Status, [string, string]> = {
  open: ["Offen", "bg-[#1C120C]/6 text-[#1C120C]/65"],
  submitted: ["Abgegeben", "bg-[#F6A160]/25 text-[#8F3A1F]"],
  revise: ["Überarbeiten", "bg-[#C65220]/12 text-[#C65220]"],
  approved: ["Bestanden", "bg-[#1C120C] text-[#F6A160]"],
};

export function SchuelerSeite({ code }: { code: string }) {
  const [d, setD] = useState<Daten | null>(null);
  const [laden, setLaden] = useState<{ status: number; text: string } | null>(null);
  const [schule, setSchule] = useState<string | null>(null);
  const [weiterNeu, setWeiterNeu] = useState<string | null>(null);
  const [imRaum, setImRaum] = useState(false);

  // neu laden = Version erhöhen (das Laden selbst läuft im Effekt)
  const [version, setVersion] = useState(0);
  const holen = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    void anfrage<Daten>(`/api/schule/a/${code}`).then((r) => {
      if (!alive) return;
      if (r.ok) {
        setD(r.daten);
        setLaden(null);
      } else setLaden({ status: r.status, text: r.fehler });
    });
    return () => {
      alive = false;
    };
  }, [code, version]);

  useEffect(() => {
    let alive = true;
    void anfrage<{ schule: string | null }>("/api/schule/status").then((r) => {
      if (alive && r.ok) setSchule(r.daten.schule);
    });
    return () => {
      alive = false;
    };
  }, []);

  // zurück auf der Übersicht: Rückmeldungen auffrischen, wenn die Seite wieder sichtbar wird
  useEffect(() => {
    if (imRaum) return;
    const sichtbar = () => {
      if (document.visibilityState === "visible") holen();
    };
    document.addEventListener("visibilitychange", sichtbar);
    return () => document.removeEventListener("visibilitychange", sichtbar);
  }, [imRaum, holen]);

  const betreten = () => {
    if (!d) return;
    const sid = d.vorschau ? "vorschau" : d.ich?.id;
    if (!sid) return;
    // Raumdaten dieser Person getrennt von allen anderen auf dem Gerät (geteilte iPads)
    if (speicherTrennen(code, sid)) {
      window.location.reload();
      return;
    }
    setTargetLang(d.auftrag.sprache);
    if (d.auftrag.raum === "zukunft" && d.auftrag.modell.an) setScenario(d.auftrag.modell.szenario);
    setImRaum(true);
  };

  if (!d) {
    return (
      <SchulRahmen schule={schule}>
        {laden ? <NichtGefunden text={laden.text} status={laden.status} /> : <p className="text-[#1C120C]/55">Auftrag wird geladen …</p>}
      </SchulRahmen>
    );
  }

  const a = d.auftrag;
  const room = roomById(a.raum);

  return (
    <>
      <SchulRahmen schule={schule}>
        {d.vorschau && (
          <div className="mb-6">
            <Meldung>
              <strong>Vorschau.</strong> So sehen Lernende diesen Auftrag. Sie sind als Lehrkraft angemeldet – hier wird nichts gespeichert oder abgegeben.{" "}
              <Link href="/lehrkraft" className="font-semibold text-[#8F3A1F] underline underline-offset-2">
                Zurück zu Ihren Aufträgen
              </Link>
            </Meldung>
          </div>
        )}

        <p className={KICKER}>
          Auftrag · {SPRACHE_NAME[a.sprache]}
          {a.klasse ? ` · ${a.klasse}` : ""}
        </p>
        <h1 className="mt-2 font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] sm:text-[2.4rem]">{a.titel}</h1>
        <p className="mt-2 text-[0.95rem] text-[#1C120C]/65">
          {a.lehrkraft && <>von {a.lehrkraft} · </>}
          Situation Room {room.letter}: {room.title.de}
          {a.bis && <> · Abgabe bis {datumLang(a.bis)}</>}
        </p>

        {!d.ich && !d.vorschau ? (
          <Beitreten code={code} d={d} onIch={(ich, weiter) => {
            setD({ ...d, ich });
            if (weiter) setWeiterNeu(weiter);
          }} />
        ) : (
          <>
            {weiterNeu && <WeiterCode code={weiterNeu} onFertig={() => setWeiterNeu(null)} />}
            {!weiterNeu && (
              <Uebersicht d={d} onBetreten={betreten} />
            )}
            {d.ich && !weiterNeu && <Konto code={code} ich={d.ich} />}
          </>
        )}
      </SchulRahmen>

      {imRaum && (
        <AuftragProvider
          code={code}
          auftrag={a}
          ich={d.ich}
          vorschau={d.vorschau}
          onAuftrag={(neu) => setD((x) => (x ? { ...x, auftrag: neu } : x))}
          onIch={(ich) => setD((x) => (x ? { ...x, ich } : x))}
        >
          <RoomViewer roomId={a.raum} onClose={() => setImRaum(false)} onSwitch={() => {}} />
        </AuftragProvider>
      )}
    </>
  );
}

function NichtGefunden({ text, status }: { text: string; status: number }) {
  const [c, setC] = useState("");
  return (
    <div className="max-w-lg">
      <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.03em]">{status === 404 ? "Auftrag nicht gefunden" : "Gerade nicht erreichbar"}</h1>
      <p className="mt-3 text-[#1C120C]/70">{text}</p>
      <form
        className="mt-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const n = c.toLowerCase().replace(/[^a-z0-9]/g, "");
          if (n) window.location.href = `/a/${n}`;
        }}
      >
        <input aria-label="Code des Auftrags" value={c} onChange={(e) => setC(e.target.value)} placeholder="z. B. abcd-2345" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={`${EINGABE} max-w-[14rem] font-mono tracking-wider`} />
        <button type="submit" className={HAUPT}>
          Öffnen
        </button>
      </form>
    </div>
  );
}

function Beitreten({ code, d, onIch }: { code: string; d: Daten; onIch: (ich: IchStand, weiter?: string) => void }) {
  const [name, setName] = useState("");
  const [geteilt, setGeteilt] = useState(false);
  const [weiter, setWeiter] = useState("");
  const [art, setArt] = useState<"neu" | "weiter">("neu");
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const a = d.auftrag;

  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFehler(null);
    const r = await anfrage<{ ich: IchStand; weiter?: string }>(`/api/schule/a/${code}/beitreten`, { method: "POST", json: art === "neu" ? { name, geteilt } : { weiter, geteilt } });
    setBusy(false);
    if (!r.ok) return setFehler(r.fehler);
    onIch(r.daten.ich, r.daten.weiter);
  };

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_17rem]">
      <form onSubmit={senden} className={`${KARTE} p-5 sm:p-6`}>
        <div className="flex gap-1 border-b border-[#1C120C]/10 pb-3" role="tablist" aria-label="Anmelden">
          {(
            [
              ["neu", "Neu beginnen"],
              ["weiter", "Weiterarbeiten"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={art === k}
              onClick={() => {
                setArt(k);
                setFehler(null);
              }}
              className={`rounded-[2px] px-3 py-2 text-[0.9rem] font-semibold transition-colors ${art === k ? "bg-[#1C120C] text-white" : "text-[#1C120C]/65 hover:bg-[#1C120C]/6"}`}
            >
              {l}
            </button>
          ))}
        </div>

        {art === "neu" ? (
          a.offen ? (
            <div className="mt-5 space-y-4">
              <Feld id="name" label="Dein Name" hinweis="Vorname oder ein Kürzel, an dem dich deine Lehrkraft erkennt. Kein Nachname nötig." fehler={fehler}>
                <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required autoComplete="off" autoCorrect="off" spellCheck={false} aria-invalid={!!fehler} className={EINGABE} />
              </Feld>
              <Geteilt geteilt={geteilt} setGeteilt={setGeteilt} />
              <button type="submit" disabled={busy || !name.trim()} className={`${HAUPT} w-full sm:w-auto`}>
                {busy ? "Einen Moment …" : "Los geht’s"}
              </button>
            </div>
          ) : (
            <div className="mt-5">
              <Meldung>Deine Lehrkraft hat diesen Auftrag geschlossen. Wenn du schon angefangen hast, kannst du mit deinem Weiterarbeiten-Code deine Arbeit ansehen.</Meldung>
            </div>
          )
        ) : (
          <div className="mt-5 space-y-4">
            <Feld id="weiter" label="Dein Weiterarbeiten-Code" hinweis="Du hast ihn beim ersten Mal bekommen. Vergessen? Deine Lehrkraft kann dir einen neuen geben." fehler={fehler}>
              <input id="weiter" value={weiter} onChange={(e) => setWeiter(e.target.value)} maxLength={14} required autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="abcde-fghjk" aria-invalid={!!fehler} className={`${EINGABE} font-mono tracking-wider`} />
            </Feld>
            <Geteilt geteilt={geteilt} setGeteilt={setGeteilt} />
            <button type="submit" disabled={busy || weiter.replace(/[^a-z0-9]/gi, "").length < 10} className={`${HAUPT} w-full sm:w-auto`}>
              {busy ? "Einen Moment …" : "Weiterarbeiten"}
            </button>
          </div>
        )}
      </form>

      <aside className="text-[0.84rem] leading-6 text-[#1C120C]/65">
        <p className="font-semibold text-[#1C120C]">Deine Daten</p>
        <p className="mt-1">
          Gespeichert wird nur, was du hier eingibst – dein Name und deine Arbeit – auf dem Server deiner Schule, nicht bei Lenguini. {a.aufbewahrung} Tage nach deiner letzten Aktivität wird alles automatisch gelöscht. Du kannst deine Daten auch jederzeit selbst löschen.
        </p>
        <Link href="/datenschutz" className="mt-2 inline-block font-semibold text-[#8F3A1F] underline-offset-2 hover:underline">
          Datenschutzhinweise
        </Link>
      </aside>
    </div>
  );
}

function Geteilt({ geteilt, setGeteilt }: { geteilt: boolean; setGeteilt: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-[0.9rem] leading-6">
      <input type="checkbox" checked={geteilt} onChange={(e) => setGeteilt(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#F26A21]" />
      <span>
        <span className="font-semibold">Geteiltes Gerät</span> (z. B. Schul-iPad): Du bleibst nur angemeldet, bis der Browser geschlossen wird. Melde dich am Ende trotzdem ab.
      </span>
    </label>
  );
}

function WeiterCode({ code, onFertig }: { code: string; onFertig: () => void }) {
  return (
    <div className={`${KARTE} mt-8 border-[#F26A21]/50 p-5 sm:p-6`}>
      <p className={KICKER}>Wichtig</p>
      <h2 className="mt-2 text-[1.3rem] font-semibold leading-snug">Dein Weiterarbeiten-Code</h2>
      <p className="mt-3 select-all font-mono text-[1.9rem] font-semibold tracking-[0.12em] text-[#1C120C]">{codeAnzeige(code)}</p>
      <p className="mt-3 max-w-xl text-[0.92rem] leading-6 text-[#1C120C]/70">
        Schreib ihn dir auf (z. B. ins Hausaufgabenheft). Damit arbeitest du auf einem anderen Gerät weiter – etwa zu Hause. Ohne den Code kann nur deine Lehrkraft dir einen neuen geben.
      </p>
      <button type="button" onClick={onFertig} className={`${HAUPT} mt-5`}>
        Notiert – weiter
      </button>
    </div>
  );
}

function Uebersicht({ d, onBetreten }: { d: Daten; onBetreten: () => void }) {
  const a = d.auftrag;
  const room = roomById(a.raum);
  const st = (id: string): Status => d.ich?.aufgaben[id]?.status ?? "open";
  const fertig = a.aufgaben.filter((x) => st(x.id) === "approved").length;
  return (
    <div className="mt-8">
      {d.ich && <p className="text-[1.05rem]">Hallo {d.ich.name}!</p>}
      <button type="button" onClick={onBetreten} className="group relative mt-4 block aspect-[16/8] w-full overflow-hidden rounded-[2px] border border-[#1C120C]/12 bg-[#1C120C] text-left sm:aspect-[16/7]">
        <Image src={posterSrc(a.raum, "de")} alt="" fill sizes="(min-width: 768px) 720px, 100vw" className="object-cover opacity-90 transition-opacity group-hover:opacity-100" priority />
        <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-[#1C120C]/78 px-4 py-3 text-white">
          <span>
            <span className="block text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[#F6A160]">Situation Room {room.letter}</span>
            <span className="block text-[1.1rem] font-semibold">{room.title.de}</span>
          </span>
          <span className="inline-flex h-11 shrink-0 items-center rounded-[2px] bg-[#F26A21] px-4 text-[0.95rem] font-semibold group-hover:bg-[#C65220]">Raum betreten →</span>
        </span>
      </button>
      <p className="mt-2 text-[0.8rem] text-[#1C120C]/55">Am besten am Laptop, Tablet oder Handy quer. Der Raum braucht einen aktuellen Browser.</p>

      <div className="mt-8 flex items-baseline justify-between gap-3">
        <h2 className="text-[1.15rem] font-semibold">Deine Aufgaben</h2>
        <span className="text-[0.85rem] text-[#1C120C]/55">
          {fertig} von {a.aufgaben.length} bestanden
        </span>
      </div>
      {a.aufgaben.length === 0 ? (
        <p className="mt-3 text-[#1C120C]/60">Deine Lehrkraft hat noch keine Aufgaben eingetragen.</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {a.aufgaben.map((x, i) => {
            const s = st(x.id);
            const spot = room.spots.find((p) => p.id === x.objekt);
            const rm = d.ich?.aufgaben[x.id]?.rueckmeldung;
            return (
              <li key={x.id} className={`${KARTE} flex items-start gap-3 p-4`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] bg-[#F26A21]/12 text-[0.85rem] font-bold text-[#C65220]">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p lang={a.sprache} className="font-semibold leading-snug">
                    {x.titel}
                  </p>
                  <p className="mt-0.5 text-[0.8rem] text-[#1C120C]/55">{spot ? `Am Gegenstand: ${spot.title.de}` : ""}</p>
                  {rm && <p className="mt-1.5 text-[0.84rem] font-semibold text-[#C65220]">Rückmeldung deiner Lehrkraft – im Raum bei der Aufgabe</p>}
                </div>
                <span className={`shrink-0 rounded-[2px] px-2 py-0.5 text-[0.72rem] font-semibold ${STATUS[s][1]}`}>{STATUS[s][0]}</span>
              </li>
            );
          })}
        </ol>
      )}
      {!a.offen && <p className="mt-4 text-[0.9rem] text-[#8F3A1F]">Deine Lehrkraft hat die Abgabe für diesen Auftrag geschlossen.</p>}
    </div>
  );
}

function Konto({ code, ich }: { code: string; ich: IchStand }) {
  const [loeschen, setLoeschen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const abmelden = async () => {
    setBusy(true);
    await anfrage(`/api/schule/a/${code}/ich`, { method: "POST" });
    speicherLoeschen(code, ich.id);
    window.location.reload();
  };
  const allesLoeschen = async () => {
    setBusy(true);
    const r = await anfrage(`/api/schule/a/${code}/ich`, { method: "DELETE" });
    if (!r.ok) {
      setBusy(false);
      return setFehler(r.fehler);
    }
    speicherLoeschen(code, ich.id);
    window.location.reload();
  };
  return (
    <div className="mt-10 border-t border-[#1C120C]/10 pt-6 text-[0.9rem]">
      <p className="text-[#1C120C]/65">
        Angemeldet als <strong className="text-[#1C120C]">{ich.name}</strong>. Nicht du – oder fertig auf einem geteilten Gerät?
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={abmelden} disabled={busy} className={ZWEIT}>
          Abmelden
        </button>
        {!loeschen ? (
          <button type="button" onClick={() => setLoeschen(true)} className={LEISE}>
            Meine Daten löschen
          </button>
        ) : (
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-[#7A2E0E]">Alles löschen – Name, Antworten, Whiteboards und Rückmeldungen? Das lässt sich nicht rückgängig machen.</span>
            <button type="button" onClick={allesLoeschen} disabled={busy} className={GEFAHR}>
              Endgültig löschen
            </button>
            <button type="button" onClick={() => setLoeschen(false)} className={LEISE}>
              Abbrechen
            </button>
          </span>
        )}
      </div>
      {fehler && (
        <div className="mt-3">
          <Meldung art="fehler">{fehler}</Meldung>
        </div>
      )}
    </div>
  );
}
