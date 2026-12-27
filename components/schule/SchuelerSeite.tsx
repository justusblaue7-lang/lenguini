"use client";

/**
 * Auftrag für Lernende (/a/<code>): beitreten mit einem selbst gewählten Namen, auf einem anderen
 * Gerät mit dem Weiterarbeiten-Code fortsetzen, Überblick über die Aufgaben und Rückmeldungen,
 * Raum betreten, abmelden und die eigenen Daten löschen. Für die Lehrkraft des Auftrags: Vorschau.
 *
 * Die Seite hält den Abgleich mit dem Schulserver (lib/schule/abgleich.ts), damit im Raum Begonnenes
 * auch nach dem Verlassen des Raums noch gespeichert wird.
 */

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { roomById } from "@/lib/situation-rooms/rooms";
import { pmLayoutFest } from "@/lib/situation-rooms/pm-layout";
import { setScenario, setTargetLang, situationNeuLaden } from "@/lib/situation-rooms/store";
import { MODELL, SPRACHE_NAME } from "@/lib/schule/raum";
import { OPERATOREN } from "@/lib/situation-rooms/operatoren";
import { codeAnzeige, type AuftragOeffentlich, type IchStand, type ModellStand, type Status } from "@/lib/schule/typen";
import { abgleichFuer, type Abgleich, type AbgleichStand } from "@/lib/schule/abgleich";
import { modellZusammenfassung } from "@/lib/schule/modell-stand";
import type { Modellwahl } from "@/lib/schule/raumstand";
import { ruht } from "@/lib/schule/nutzung";
import { speicherAufraeumen, speicherLoeschen, speicherSperren, speicherTrennen, speicherVermerken } from "@/lib/schule/speicher";
import { posterSrc } from "@/components/situation-rooms/posters";
import { DEMO } from "@/lib/schule/demo/schalter";
import { AuftragProvider, useAbgleich } from "./AuftragKontext";
import { EINGABE, Feld, GEFAHR, HAUPT, KARTE, KICKER, LEISE, Meldung, SchulRahmen, ZWEIT, anfrage, datumKurz, datumLang } from "./ui";

const RoomViewer = dynamic(() => import("@/components/situation-rooms/RoomViewer"), { ssr: false });

/** `ich` ist, wer beim Laden angemeldet war – der laufende Stand kommt aus dem Abgleich */
type Daten = { auftrag: AuftragOeffentlich; ich: IchStand | null; geteilt: boolean; vorschau: boolean };

/** Rückmeldungen, Änderungen am Auftrag und Neueres von anderen Geräten holen */
const ABFRAGE = 45000;
/** So lange wartet „Raum betreten“ höchstens auf den neuesten Stand vom Schulserver */
const WARTEN = 8000;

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
  /** „flach“: Aufgaben ohne 3D-Raum (ältere Geräte, Vorlesehilfe) */
  const [gewaehlt, setImRaum] = useState<false | "3d" | "flach">(false);
  /** in der Übersicht gewählte Aufgabe: Der Raum öffnet sich gleich bei ihr */
  const [start, setStart] = useState<string | null>(null);
  const zuletzt = useRef<"3d" | "flach">("3d");
  /** Raum wird gleich geöffnet: Der neueste Stand wird noch geholt */
  const [oeffnet, setOeffnet] = useState(false);
  /**
   * Projekttool im Auftragseditor (?probe=<Projekt-ID>, eingebettet): nur die Vorschau der Lehrkraft,
   * gleich im Projektmodus dieses Projekts, ohne Seitenrahmen
   */
  const [probe] = useState(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("probe")));
  const probeLos = useRef(false);

  const sid = d && !d.vorschau ? (d.ich?.id ?? null) : null;
  const geteilt = !!d?.geteilt;
  const ab = useMemo(() => (sid ? abgleichFuer(code, sid) : null), [code, sid]);
  const stand = useAbgleich(ab);
  const ich = stand?.ich ?? null;
  // Geteiltes Gerät, Anmeldung abgelaufen: Die nächste Person soll den Raum nicht offen vorfinden
  const imRaum = geteilt && stand && !ich ? false : gewaehlt;

  /** Daten vom Server übernehmen; ist jemand angemeldet, beginnt der Abgleich */
  const uebernehmen = useCallback(
    (x: Daten) => {
      const wer = x.vorschau ? "vorschau" : x.ich?.id;
      if (wer) speicherVermerken(code, wer, x.auftrag.aufbewahrung, x.geteilt);
      speicherAufraeumen();
      if (x.ich && !x.vorschau) abgleichFuer(code, x.ich.id).vomServer(x.auftrag, x.ich);
      setD(x);
      setLaden(null);
    },
    [code],
  );

  const holen = useCallback(async () => {
    if (ab?.lesen().ich) {
      const r = await ab.abholen();
      if (r.ok) setD((x) => x && { ...x, auftrag: r.daten.auftrag });
      if (r.ok && r.daten.ich?.id === ab.sid && !ruht()) speicherVermerken(code, ab.sid, r.daten.auftrag.aufbewahrung, geteilt);
      return;
    }
    const r = await anfrage<Daten>(`/api/schule/a/${code}`);
    if (!r.ok) return setLaden({ status: r.status, text: r.fehler });
    // Im Raum bleibt, wer ihn betreten hat – auch wenn sich inzwischen jemand anderes angemeldet hat. Und
    // solange hier niemand neu angemeldet ist, bleibt der Hinweis stehen, dass die Anmeldung zu Ende ist.
    if (!ab || (!imRaum && r.daten.ich)) uebernehmen(r.daten);
    else setD((x) => x && { ...x, auftrag: r.daten.auftrag });
  }, [ab, code, imRaum, geteilt, uebernehmen]);

  useEffect(() => {
    let alive = true;
    void anfrage<Daten>(`/api/schule/a/${code}`).then((r) => {
      if (!alive) return;
      if (r.ok) uebernehmen(r.daten);
      else setLaden({ status: r.status, text: r.fehler });
    });
    return () => {
      alive = false;
    };
  }, [code, uebernehmen]);

  useEffect(() => {
    let alive = true;
    void anfrage<{ schule: string | null }>("/api/schule/status").then((r) => {
      if (alive && r.ok) setSchule(r.daten.schule);
    });
    return () => {
      alive = false;
    };
  }, []);

  /** Raum öffnen – vorher den neuesten Stand von Modell, Markierungen und Notizen in den Browser holen */
  const oeffnen = useCallback(
    async (wie: "3d" | "flach"): Promise<boolean> => {
      if (!d) return false;
      const wer = d.vorschau ? "vorschau" : sid;
      if (!wer) return false;
      // Raumdaten dieser Person getrennt von allen anderen auf dem Gerät (geteilte iPads)
      if (speicherTrennen(code, wer, ab?.raumGeschrieben)) {
        window.location.reload();
        return false;
      }
      if (ab) {
        setOeffnet(true);
        await Promise.race([holen(), new Promise((f) => window.setTimeout(f, WARTEN))]);
        setOeffnet(false);
        const s = ab.lesen();
        if (!s.ich || s.raum.frage) return false; // abgemeldet bzw. zwei Fassungen vom Modell: Die Seite fragt
        ab.raumBetreten();
      }
      situationNeuLaden();
      setTargetLang(d.auftrag.sprache);
      if (d.auftrag.raum === "zukunft" && d.auftrag.modell.an) setScenario(d.auftrag.modell.szenario);
      setImRaum(wie);
      return true;
    },
    [d, sid, code, ab, holen],
  );

  useEffect(() => {
    const abfragen = () => {
      if (document.visibilityState === "visible") void holen();
    };
    const neuOeffnen = async () => {
      if (!imRaum) return;
      setImRaum(false);
      setStart(null);
      await new Promise((f) => window.setTimeout(f, 50));
      await oeffnen(imRaum);
    };
    // In einem anderen Tab ging es weiter (QR-Code noch einmal gescannt): neu öffnen, bevor hier mit der
    // nächsten Änderung Älteres darübergeschrieben wird
    const andererTab = () => {
      if (!ab || !imRaum || !ab.raumAndererTab()) return false;
      speicherSperren();
      void neuOeffnen();
      return true;
    };
    // Auch Antworten und Whiteboards aus dem anderen Tab gelten sofort hier
    const imBlick = () => {
      ab?.wiederDa();
      return andererTab();
    };
    const wiederDa = async () => {
      if (document.visibilityState !== "visible" || imBlick()) return;
      await holen();
      // Inzwischen auf einem anderen Gerät am Modell weitergearbeitet: Raum mit dem neuen Stand öffnen
      if (ab?.lesen().raum.neuer) await neuOeffnen();
    };
    const id = window.setInterval(abfragen, ABFRAGE);
    document.addEventListener("visibilitychange", wiederDa);
    window.addEventListener("focus", imBlick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", wiederDa);
      window.removeEventListener("focus", imBlick);
    };
  }, [holen, ab, imRaum, oeffnen]);

  // Raum geschlossen (auch mit „Zurück“ im Browser): Letztes sichern, Neueres holen
  useEffect(() => {
    if (!imRaum || !ab) return;
    ab.raumBetreten();
    return () => ab.raumVerlassen();
  }, [imRaum, ab]);

  // Wieder online oder Seite verdeckt: gleich senden. Seite schließen, solange etwas nur hier liegt:
  // Der Browser fragt nach.
  useEffect(() => {
    if (!ab) return;
    const verdeckt = () => {
      if (document.visibilityState === "hidden") ab.gleichSenden();
    };
    const warnen = (ev: BeforeUnloadEvent) => {
      if (ab.istUngesichert()) ev.preventDefault();
    };
    window.addEventListener("online", ab.gleichSenden);
    document.addEventListener("visibilitychange", verdeckt);
    window.addEventListener("beforeunload", warnen);
    return () => {
      window.removeEventListener("online", ab.gleichSenden);
      document.removeEventListener("visibilitychange", verdeckt);
      window.removeEventListener("beforeunload", warnen);
    };
  }, [ab]);

  // „Zurück“ im Browser (auch versehentlich gewischt) führt aus dem Raum in die Übersicht, nicht von der Seite weg
  useEffect(() => {
    if (!imRaum) return;
    const zurueck = () => setImRaum(false);
    window.addEventListener("popstate", zurueck);
    return () => window.removeEventListener("popstate", zurueck);
  }, [imRaum]);

  /** Raum öffnen, auf Wunsch gleich bei einer Aufgabe – dann so, wie zuletzt gewählt (mit oder ohne 3D) */
  const betreten = async (wie: "3d" | "flach" | null, aufgabe: string | null = null) => {
    if (oeffnet) return;
    zuletzt.current = wie ?? zuletzt.current;
    setStart(aufgabe);
    // eingebettet kein Eintrag im Verlauf (er landete im Zurück-Knopf der ganzen Seite)
    if ((await oeffnen(zuletzt.current)) && !probe) window.history.pushState({ lenguiniRaum: true }, "");
  };
  // Projekttool: sobald der Auftrag da ist, gleich das Projekt öffnen (einmal)
  const betretenRef = useRef(betreten);
  useEffect(() => {
    betretenRef.current = betreten;
  });
  useEffect(() => {
    if (!probe || !d?.vorschau || probeLos.current || !d.auftrag.aufgaben.some((x) => x.id === probe)) return;
    probeLos.current = true;
    // im schmalen Vorschaufenster: Modell bzw. Raum groß, das Ergebnis als zweiter Reiter
    pmLayoutFest("tabs");
    void Promise.resolve().then(() => betretenRef.current("3d", probe));
  }, [probe, d]);
  const verlassen = () => {
    setImRaum(false);
    if ((window.history.state as { lenguiniRaum?: boolean } | null)?.lenguiniRaum) window.history.back();
    void holen();
  };

  if (!d) {
    return (
      <SchulRahmen schule={schule}>
        {laden ? <NichtGefunden text={laden.text} status={laden.status} onErneut={() => void holen()} /> : <p className="text-[#1C120C]/55">Auftrag wird geladen …</p>}
      </SchulRahmen>
    );
  }

  const a = d.auftrag;
  const room = roomById(a.raum);

  if (probe)
    return (
      <>
        <div className="flex min-h-screen items-center justify-center bg-[#F7F3EE] p-8 text-center">
          <div className="max-w-sm">
            {!d.vorschau ? (
              <p className="text-[0.95rem] leading-6 text-[#1C120C]/70">Das Projekttool gibt es nur für angemeldete Lehrkräfte.</p>
            ) : !a.aufgaben.some((x) => x.id === probe) ? (
              <p className="text-[0.95rem] leading-6 text-[#1C120C]/70">Dieses Projekt ist noch nicht gespeichert oder hat noch keinen Arbeitsauftrag.</p>
            ) : (
              <>
                <p className="text-[0.95rem] leading-6 text-[#1C120C]/70">Projekt geschlossen.</p>
                <button type="button" onClick={() => void betreten("3d", probe)} disabled={oeffnet} className={`${HAUPT} mt-4`}>
                  Projekt wieder öffnen
                </button>
              </>
            )}
          </div>
        </div>
        {imRaum && (
          <AuftragProvider code={code} auftrag={a} abgleich={ab}>
            <RoomViewer roomId={a.raum} onClose={verlassen} onSwitch={() => {}} startTask={start ?? undefined} flat={imRaum === "flach"} />
          </AuftragProvider>
        )}
      </>
    );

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

        {!ich && !d.vorschau ? (
          <Beitreten
            code={code}
            a={a}
            abgemeldet={stand ? { ungesichert: stand.ungesichert } : null}
            onIch={(neu, geteilt, weiter) => {
              setImRaum(false);
              uebernehmen({ ...d, ich: neu, geteilt });
              if (weiter) setWeiterNeu(weiter);
            }}
          />
        ) : weiterNeu ? (
          <WeiterCode code={weiterNeu} onFertig={() => setWeiterNeu(null)} />
        ) : (
          <>
            {ab && stand?.raum.frage && <ZweiModelle ab={ab} a={a} frage={stand.raum.frage} />}
            <Uebersicht a={a} ich={ich} stand={stand} oeffnet={oeffnet} onBetreten={(wie, aufgabe) => void betreten(wie, aufgabe)} onSichern={() => ab?.gleichSenden()} />
            {ab && ich && <Konto code={code} ich={ich} a={a} ab={ab} />}
          </>
        )}
      </SchulRahmen>

      {imRaum && (
        <AuftragProvider code={code} auftrag={a} abgleich={ab}>
          <RoomViewer roomId={a.raum} onClose={verlassen} onSwitch={() => {}} startTask={start ?? undefined} flat={imRaum === "flach"} />
        </AuftragProvider>
      )}
    </>
  );
}

function NichtGefunden({ text, status, onErneut }: { text: string; status: number; onErneut: () => void }) {
  const [c, setC] = useState("");
  return (
    <div className="max-w-lg">
      <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.03em]">{status === 404 ? "Auftrag nicht gefunden" : "Gerade nicht erreichbar"}</h1>
      <p className="mt-3 text-[#1C120C]/70">{text}</p>
      {status !== 404 && (
        <button type="button" onClick={onErneut} className={`${HAUPT} mt-5`}>
          Noch einmal versuchen
        </button>
      )}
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

function Beitreten({
  code,
  a,
  abgemeldet,
  onIch,
}: {
  code: string;
  a: AuftragOeffentlich;
  /** war auf dieser Seite angemeldet und ist es nicht mehr (z. B. in einem anderen Tab abgemeldet) */
  abgemeldet: { ungesichert: boolean } | null;
  onIch: (ich: IchStand, geteilt: boolean, weiter?: string) => void;
}) {
  const [name, setName] = useState("");
  /** null = noch nicht gewählt; bewusst ohne Vorgabe, denn wer sie überliest, bliebe auf dem Schul-iPad angemeldet */
  const [geteilt, setGeteilt] = useState<boolean | null>(null);
  const [geraetFehlt, setGeraetFehlt] = useState(false);
  const [weiter, setWeiter] = useState("");
  const [art, setArt] = useState<"neu" | "weiter">(abgemeldet ? "weiter" : "neu");
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (geteilt === null) return setGeraetFehlt(true);
    setBusy(true);
    setFehler(null);
    const r = await anfrage<{ ich: IchStand; weiter?: string }>(`/api/schule/a/${code}/beitreten`, { method: "POST", json: art === "neu" ? { name, geteilt } : { weiter, geteilt } });
    setBusy(false);
    if (!r.ok) return setFehler(r.fehler);
    onIch(r.daten.ich, geteilt, r.daten.weiter);
  };
  const geraet = (
    <WelchesGeraet
      geteilt={geteilt}
      fehlt={geraetFehlt}
      onWahl={(v) => {
        setGeteilt(v);
        setGeraetFehlt(false);
      }}
    />
  );

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_17rem]">
      {abgemeldet && (
        <div className="lg:col-span-2">
          <Meldung art={abgemeldet.ungesichert ? "fehler" : "hinweis"}>
            <strong>Du bist auf diesem Gerät nicht mehr angemeldet.</strong>{" "}
            {abgemeldet.ungesichert
              ? "Deine letzten Änderungen liegen noch auf diesem Gerät, aber nicht auf dem Schulserver. Melde dich mit deinem Weiterarbeiten-Code an, dann werden sie gespeichert. Code vergessen? Deine Lehrkraft kann dir einen neuen geben."
              : "Mit deinem Weiterarbeiten-Code geht es weiter, wo du aufgehört hast."}
          </Meldung>
        </div>
      )}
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
              {geraet}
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
            {geraet}
            <button type="submit" disabled={busy || weiter.replace(/[^a-z0-9]/gi, "").length < 10} className={`${HAUPT} w-full sm:w-auto`}>
              {busy ? "Einen Moment …" : "Weiterarbeiten"}
            </button>
          </div>
        )}
      </form>

      <aside className="text-[0.84rem] leading-6 text-[#1C120C]/65">
        <p className="font-semibold text-[#1C120C]">Deine Daten</p>
        {DEMO ? (
          <p className="mt-1">Im Test-Server bleibt alles, was du hier eingibst – dein Name und deine Arbeit –, in diesem Browser. Nichts wird an Lenguini übertragen. Du kannst deine Daten jederzeit selbst löschen.</p>
        ) : (
          <>
            <p className="mt-1">
              Gespeichert wird nur, was du hier eingibst – dein Name und deine Arbeit – auf dem Server deiner Schule, nicht bei Lenguini. {a.aufbewahrung} Tage nach deiner letzten Aktivität wird alles automatisch gelöscht. Du kannst deine Daten auch jederzeit selbst löschen.
            </p>
            <Link href="/datenschutz" className="mt-2 inline-block font-semibold text-[#8F3A1F] underline-offset-2 hover:underline">
              Datenschutzhinweise
            </Link>
          </>
        )}
      </aside>
    </div>
  );
}

function WelchesGeraet({ geteilt, fehlt, onWahl }: { geteilt: boolean | null; fehlt: boolean; onWahl: (geteilt: boolean) => void }) {
  return (
    <fieldset aria-describedby={fehlt ? "geraet-fehlt" : undefined}>
      <legend className="text-[0.84rem] font-semibold text-[#1C120C]/75">Auf welchem Gerät arbeitest du?</legend>
      <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
        {(
          [
            [false, "Mein eigenes Gerät", "Du bleibst angemeldet."],
            [true, "Schulgerät oder geteilt", "Melde dich am Ende ab. Vergisst du es, endet die Anmeldung nach zwei Stunden von selbst."],
          ] as const
        ).map(([v, titel, text]) => (
          <label key={titel} className={`flex cursor-pointer items-start gap-3 rounded-[2px] border bg-white p-3 text-[0.9rem] leading-5 transition-colors ${geteilt === v ? "border-[#F26A21]" : fehlt ? "border-[#A3360F]" : "border-[#1C120C]/20 hover:border-[#1C120C]/45"}`}>
            <input type="radio" name="geraet" checked={geteilt === v} onChange={() => onWahl(v)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#F26A21]" />
            <span>
              <span className="block font-semibold">{titel}</span>
              <span className="mt-0.5 block text-[0.8rem] text-[#1C120C]/60">{text}</span>
            </span>
          </label>
        ))}
      </div>
      {fehlt && (
        <p id="geraet-fehlt" role="alert" className="mt-1.5 text-[0.84rem] leading-5 text-[#A3360F]">
          Bitte wähle eins von beiden.
        </p>
      )}
    </fieldset>
  );
}

/** Auf zwei Geräten am Modell gearbeitet, ohne dass sie sich dazwischen abgleichen konnten */
function ZweiModelle({ ab, a, frage }: { ab: Abgleich; a: AuftragOeffentlich; frage: { hier: number; dort: number } }) {
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /** was in den beiden Fassungen steckt (null = leer oder noch nicht geladen) */
  const [inhalt, setInhalt] = useState<{ hier: ModellStand | null; dort: ModellStand | null; at: number } | null>(null);
  const [versuch, setVersuch] = useState(0);
  const raum = a.raum;
  useEffect(() => {
    let alive = true;
    let id = 0;
    void ab.raumFassungen().then(async (f) => {
      const [hier, dort] = await Promise.all([f?.hier, f?.dort].map((x) => (x ? modellZusammenfassung(raum, x) : null)));
      if (!alive) return;
      if (f) setInhalt({ hier, dort, at: f.at });
      else id = window.setTimeout(() => setVersuch((n) => n + 1), 8000); // keine Verbindung
    });
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [ab, raum, frage.hier, frage.dort, versuch]);

  const waehle = async (wahl: Modellwahl) => {
    setBusy(true);
    const f = await ab.raumEntscheiden(wahl, inhalt?.at ?? frage.dort);
    setBusy(false);
    setFehler(f === "offline" ? "Gerade gibt es keine Verbindung zum Schulserver. Versuche es gleich noch einmal." : f === "voll" ? "Auf diesem Gerät ist kein Platz mehr dafür. Beide Fassungen bleiben, wo sie sind." : null);
  };
  const spalte = (titel: string, at: number, stand: ModellStand | null, wahl: Modellwahl) => (
    <div className="flex flex-col rounded-[2px] border border-[#1C120C]/12 p-4">
      <p className="font-semibold">{titel}</p>
      {at > 0 && <p className="text-[0.84rem] text-[#1C120C]/60">zuletzt {datumKurz(at)}</p>}
      <ul className="mt-2 max-h-52 flex-1 space-y-1 overflow-y-auto text-[0.86rem] leading-[1.45] text-[#1C120C]/80">
        {inhalt && !stand && <li>Hier steht noch nichts.</li>}
        {stand?.zeilen.map((z, i) => (
          <li key={i} className="break-words">
            {z}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => void waehle(wahl)} disabled={busy} className={`${ZWEIT} mt-3 w-full`}>
        Nur diese behalten
      </button>
    </div>
  );
  return (
    <div className="mt-8" role="alert">
      <div className={`${KARTE} border-[#A3360F]/45 p-5`}>
        <h2 className="text-[1.1rem] font-semibold">{MODELL[raum].de}: Welche Fassung soll gelten?</h2>
        <p className="mt-1.5 max-w-2xl text-[0.92rem] leading-6 text-[#1C120C]/70">
          Du hast auf zwei Geräten daran gearbeitet, und eins davon konnte nicht rechtzeitig speichern.{" "}
          {raum === "bestseller" ? "Du kannst beide behalten: Dann stehen bei Legerio beide Manuskripte in der Liste." : "Die Fassung, die du nicht wählst, wird gelöscht."}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {spalte("Auf diesem Gerät", frage.hier, inhalt?.hier ?? null, "hier")}
          {spalte("Auf dem anderen Gerät", inhalt?.at ?? frage.dort, inhalt?.dort ?? null, "dort")}
        </div>
        {raum === "bestseller" && (
          <button type="button" onClick={() => void waehle("beide")} disabled={busy} className={`${HAUPT} mt-3 w-full sm:w-auto`}>
            Beide behalten
          </button>
        )}
        {fehler && <p className="mt-3 text-[0.88rem] text-[#A3360F]">{fehler}</p>}
      </div>
    </div>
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

/** Was noch nicht auf dem Schulserver liegt oder eine Entscheidung braucht */
function Speicherstand({ a, stand, onSichern }: { a: AuftragOeffentlich; stand: AbgleichStand; onSichern: () => void }) {
  const titel = (z: string) => a.aufgaben.filter((t) => stand.zustaende[t.id] === z).map((t) => `„${t.titel}“`);
  const konflikte = titel("konflikt");
  const fehler = titel("fehler");
  if (konflikte.length)
    return (
      <Meldung art="fehler">
        <strong>Zwei Fassungen bei {konflikte.join(", ")}:</strong> Du hast auch auf einem anderen Gerät oder in einem zweiten Tab daran gearbeitet. Geh in den Raum zu dieser Aufgabe und entscheide, welche Fassung gilt.
      </Meldung>
    );
  if (fehler.length)
    return (
      <Meldung art="fehler">
        <strong>Nicht gespeichert bei {fehler.join(", ")}.</strong> Im Raum steht bei der Aufgabe, woran es liegt.
      </Meldung>
    );
  if (stand.raum.voll)
    return (
      <Meldung art="fehler">
        <strong>Auf diesem Gerät ist kein Platz mehr.</strong> Dein neuester Stand bei „{MODELL[a.raum].de}“ ließ sich hier nicht laden. Er liegt sicher auf dem Schulserver – auf einem anderen Gerät kannst du damit weiterarbeiten.
      </Meldung>
    );
  if (!stand.ungesichert || stand.raum.frage) return null;
  if (!stand.offline) return <p className="text-[0.9rem] text-[#1C120C]/60">Deine letzten Änderungen werden gespeichert …</p>;
  return (
    <Meldung>
      <strong>Noch nicht auf dem Schulserver:</strong> Gerade gibt es keine Verbindung. Deine letzten Änderungen liegen auf diesem Gerät und werden von selbst gespeichert, sobald sie wieder steht.{" "}
      <button type="button" onClick={onSichern} className={LEISE}>
        Jetzt versuchen
      </button>
    </Meldung>
  );
}

function Uebersicht({ a, ich, stand, oeffnet, onBetreten, onSichern }: { a: AuftragOeffentlich; ich: IchStand | null; stand: AbgleichStand | null; oeffnet: boolean; onBetreten: (wie: "3d" | "flach" | null, aufgabe?: string) => void; onSichern: () => void }) {
  const room = roomById(a.raum);
  const st = (id: string): Status => ich?.aufgaben[id]?.status ?? "open";
  const fertig = a.aufgaben.filter((x) => st(x.id) === "approved").length;
  return (
    <div className="mt-8">
      {ich && <p className="text-[1.05rem]">Hallo {ich.name}!</p>}
      {stand && (
        <div className="mt-3 empty:hidden" role="status">
          <Speicherstand a={a} stand={stand} onSichern={onSichern} />
        </div>
      )}
      <button type="button" onClick={() => onBetreten("3d")} disabled={oeffnet || !!stand?.raum.frage} className="group relative disabled:cursor-not-allowed mt-4 block aspect-[16/8] w-full overflow-hidden rounded-[2px] border border-[#1C120C]/12 bg-[#1C120C] text-left sm:aspect-[16/7]">
        <Image src={posterSrc(a.raum, "de")} alt="" fill sizes="(min-width: 768px) 720px, 100vw" className="object-cover opacity-90 transition-opacity group-hover:opacity-100" priority />
        <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-[#1C120C]/78 px-4 py-3 text-white">
          <span>
            <span className="block text-[0.72rem] font-semibold uppercase tracking-[0.08em] whitespace-nowrap text-[#F6A160] sm:tracking-[0.18em]">Situation Room {room.letter}</span>
            <span className="block text-[1.1rem] font-semibold">{room.title.de}</span>
          </span>
          <span className="inline-flex h-11 shrink-0 items-center rounded-[2px] bg-[#F26A21] px-4 text-[0.95rem] font-semibold group-hover:bg-[#C65220] group-disabled:opacity-55">{oeffnet ? "Einen Moment …" : "Raum betreten →"}</span>
        </span>
      </button>
      <p className="mt-2 text-[0.8rem] text-[#1C120C]/55">
        Am besten am Laptop oder Tablet mit aktuellem Browser, es geht auch am Handy. Der Raum ruckelt oder öffnet sich nicht?{" "}
        <button type="button" onClick={() => onBetreten("flach")} disabled={oeffnet || !!stand?.raum.frage} className={LEISE}>
          Aufgaben ohne 3D öffnen
        </button>
      </p>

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
            const op = x.operator ? OPERATOREN[x.operator] : null;
            const rm = ich?.aufgaben[x.id]?.rueckmeldung;
            return (
              <li key={x.id} className={`${KARTE} flex items-start gap-3 p-4`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] bg-[#F26A21]/12 text-[0.85rem] font-bold text-[#C65220]">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p lang={a.sprache} className="min-w-0 leading-snug break-words">
                      {op && <span className="block text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-[#1C120C]/50">AFB {op.afb}</span>}
                      {x.titel ? <span className="block font-semibold">{x.titel}</span> : op && <span className="block font-semibold text-[#C65220]">{op[a.sprache]}</span>}
                      <span className="mt-0.5 line-clamp-3 block text-[0.92rem] text-[#1C120C]/80">{x.auftrag}</span>
                    </p>
                    <span className={`shrink-0 rounded-[2px] px-2 py-0.5 text-[0.72rem] font-semibold ${STATUS[s][1]}`}>{STATUS[s][0]}</span>
                  </div>
                  {rm && (
                    <div className="mt-2 border-l-2 border-[#F26A21] pl-3">
                      <p className="text-[0.8rem] font-semibold text-[#C65220]">Rückmeldung deiner Lehrkraft</p>
                      <p className="text-[0.92rem] leading-6 break-words whitespace-pre-wrap">{rm.text}</p>
                    </div>
                  )}
                  <button type="button" onClick={() => onBetreten(null, x.id)} disabled={oeffnet || !!stand?.raum.frage} aria-label={`Aufgabe ${i + 1} beginnen`} className={`${LEISE} mt-1.5 -ml-1`}>
                    Aufgabe beginnen →
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {!a.offen && <p className="mt-4 text-[0.9rem] text-[#8F3A1F]">Deine Lehrkraft hat die Abgabe für diesen Auftrag geschlossen.</p>}
    </div>
  );
}

function Konto({ code, ich, a, ab }: { code: string; ich: IchStand; a: AuftragOeffentlich; ab: Abgleich }) {
  const [loeschen, setLoeschen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /** Aufgaben mit Arbeit, die nur auf diesem Gerät liegt */
  const [offen, setOffen] = useState<{ konflikt: boolean; titel: string[] } | null>(null);

  const aufraeumen = () => {
    ab.beenden();
    speicherLoeschen(code, ich.id);
    window.location.reload();
  };
  const abmelden = async (trotzdem = false) => {
    setBusy(true);
    setFehler(null);
    // Abmelden löscht die Arbeit vom Gerät – also muss sie vorher auf dem Server sein
    if (!trotzdem && !(await ab.allesSichern())) {
      const { konflikte, zustaende, raum } = ab.lesen();
      setOffen({
        konflikt: !!raum.frage || Object.values(konflikte).some(Boolean),
        titel: [...a.aufgaben.filter((t) => ["konflikt", "offline", "fehler", "speichert"].includes(zustaende[t.id] ?? "")).map((t) => t.titel), ...(raum.ungesichert ? [MODELL[a.raum].de] : [])].map((t) => `„${t}“`),
      });
      setBusy(false);
      return;
    }
    const r = await anfrage(`/api/schule/a/${code}/ich?person=${ich.id}`, { method: "POST", frist: 20000 });
    // 401/404: ist hier schon abgemeldet bzw. der Auftrag gelöscht
    if (r.ok || r.status === 401 || r.status === 404) return aufraeumen();
    setBusy(false);
    setFehler(r.status === 0 ? "Keine Verbindung zum Schulserver: Du bist noch angemeldet, und deine Arbeit liegt noch auf diesem Gerät. Bitte versuche es gleich noch einmal." : r.fehler);
  };
  const allesLoeschen = async () => {
    setBusy(true);
    const r = await anfrage(`/api/schule/a/${code}/ich?person=${ich.id}`, { method: "DELETE", frist: 20000 });
    if (r.ok || r.status === 401 || r.status === 404) return aufraeumen();
    setBusy(false);
    setFehler(r.fehler);
  };
  return (
    <div className="mt-10 border-t border-[#1C120C]/10 pt-6 text-[0.9rem]">
      <p className="text-[#1C120C]/65">
        Angemeldet als <strong className="text-[#1C120C]">{ich.name}</strong>. Nicht du – oder fertig auf einem geteilten Gerät?
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void abmelden()} disabled={busy} className={ZWEIT}>
          {busy ? "Einen Moment …" : "Abmelden"}
        </button>
        {!loeschen ? (
          <button type="button" onClick={() => setLoeschen(true)} className={LEISE}>
            Meine Daten löschen
          </button>
        ) : (
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-[#7A2E0E]">Alles löschen – Name, Antworten, Whiteboards, Modell, Notizen und Rückmeldungen? Das lässt sich nicht rückgängig machen.</span>
            <button type="button" onClick={allesLoeschen} disabled={busy} className={GEFAHR}>
              Endgültig löschen
            </button>
            <button type="button" onClick={() => setLoeschen(false)} className={LEISE}>
              Abbrechen
            </button>
          </span>
        )}
      </div>
      {offen && !fehler && (
        <div className="mt-3">
          <Meldung art="fehler">
            <strong>Noch nicht abgemeldet.</strong>{" "}
            {offen.konflikt
              ? `Bei ${offen.titel.join(", ")} gibt es zwei Fassungen deiner Arbeit. Entscheide erst, welche gilt: im Raum bei der Aufgabe oder hier oben. Wenn du dich jetzt abmeldest, bleibt nur die vom anderen Gerät.`
              : `Deine letzten Änderungen bei ${offen.titel.join(", ")} sind noch nicht auf dem Schulserver. Wenn du dich jetzt abmeldest, gehen sie verloren.`}
            <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              {!offen.konflikt && (
                <button type="button" onClick={() => void abmelden()} disabled={busy} className={LEISE}>
                  Noch einmal versuchen
                </button>
              )}
              <button type="button" onClick={() => void abmelden(true)} disabled={busy} className={LEISE}>
                Trotzdem abmelden
              </button>
            </span>
          </Meldung>
        </div>
      )}
      {fehler && (
        <div className="mt-3">
          <Meldung art="fehler">{fehler}</Meldung>
        </div>
      )}
    </div>
  );
}
