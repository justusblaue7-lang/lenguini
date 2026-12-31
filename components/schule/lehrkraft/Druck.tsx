"use client";

/**
 * Druckansichten: Aushang mit QR-Code für das Klassenzimmer und alle Abgaben eines Auftrags
 * (z. B. zum Korrigieren auf Papier oder für die Akte). Ohne Kopf- und Fußzeile der Seite.
 */

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { roomById } from "@/lib/situation-rooms/rooms";
import { SPRACHE_NAME } from "@/lib/schule/raum";
import { codeAnzeige, woerterIn, type AbgabeInhalt, type Auftrag, type LehrkraftOeffentlich, type Status } from "@/lib/schule/typen";
import { HAUPT, LEISE, Meldung, SchulBild, anfrage, datumKurz, datumLang } from "../ui";
import { serverAdresse } from "./Rahmen";
import { alsDatenUrl, qrOderNichts, qrSvg, useTeilLink } from "./TeilenTab";
import { DEMO } from "@/lib/schule/demo/schalter";

type Laden<T> = { ok: true; d: T } | { ok: false; fehler: string; anmelden: boolean } | null;

/** lädt einmal je Auftrag (`laden` ist eine feste Funktion auf Modulebene) */
function useLaden<T>(laden: (id: string) => Promise<Laden<T>>, id: string): Laden<T> {
  const [x, setX] = useState<Laden<T>>(null);
  useEffect(() => {
    let alive = true;
    void laden(id).then((r) => {
      if (alive) setX(r);
    });
    return () => {
      alive = false;
    };
  }, [laden, id]);
  return x;
}

function Blatt({ children, x }: { children: ReactNode; x: Laden<unknown> }) {
  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#1C120C] print:bg-white">
      <div className="mx-auto max-w-[210mm] px-5 py-8 print:max-w-none print:p-0">
        {!x ? (
          <p className="text-[#1C120C]/55">Laden …</p>
        ) : !x.ok ? (
          <div className="space-y-4">
            <Meldung art="fehler">{x.fehler}</Meldung>
            {x.anmelden && (
              <Link href="/lehrkraft" className={LEISE}>
                Zur Anmeldung
              </Link>
            )}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function DruckKnopf({ zurueck }: { zurueck: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-4 print:hidden">
      <button type="button" onClick={() => window.print()} className={HAUPT}>
        Drucken
      </button>
      <Link href={zurueck} className={LEISE}>
        ← Zurück zum Auftrag
      </Link>
    </div>
  );
}

async function auftragLaden(id: string) {
  const r = await anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${id}`);
  if (!r.ok) return { ok: false as const, fehler: r.status === 401 ? "Bitte zuerst als Lehrkraft anmelden." : r.status === 404 || r.status === 400 ? "Diesen Auftrag gibt es nicht (mehr)." : r.fehler, anmelden: r.status === 401 };
  return { ok: true as const, a: r.daten.auftrag };
}

// ---------------------------------------------------------------------------
// Aushang
// ---------------------------------------------------------------------------

async function aushangLaden(id: string): Promise<Laden<{ a: Auftrag; schule: string | null; lk: string; adresse: string | null }>> {
  const r = await auftragLaden(id);
  if (!r.ok) return r;
  const s = await anfrage<{ schule: string | null; adresse: string | null; lehrkraft: LehrkraftOeffentlich | null }>("/api/schule/status");
  return { ok: true, d: { a: r.a, schule: s.ok ? s.daten.schule : null, lk: s.ok ? s.daten.lehrkraft?.name ?? "" : "", adresse: s.ok ? s.daten.adresse : null } };
}

export function Aushang({ id }: { id: string }) {
  const x = useLaden(aushangLaden, id);
  const herkunft = serverAdresse(x?.ok ? x.d.adresse : null);
  // Test-Server: Der QR-Code trägt den Auftrag selbst (lib/schule/demo/link.ts); einen Code zum Eintippen gibt es dort nicht
  const teil = useTeilLink(x?.ok ? x.d.a : null, herkunft);
  const qr = x?.ok ? (DEMO ? (teil ? qrOderNichts(teil) : null) : qrSvg(`${herkunft}/a/${x.d.a.code}`)) : null;

  return (
    <Blatt x={x}>
      {x?.ok && (
        <>
          <DruckKnopf zurueck={`/lehrkraft/auftrag/${id}`} />
          <article className="bg-white p-10 print:p-0">
            <p className="text-[0.85rem] font-semibold tracking-[0.18em] text-[#C65220] uppercase">
              Lenguini Situation Rooms{x.d.schule ? ` · ${x.d.schule}` : ""}
            </p>
            <h1 className="mt-3 font-serif text-[2.6rem] leading-[1.05] tracking-[-0.03em]">{x.d.a.titel}</h1>
            <p className="mt-2 text-[1.05rem] text-[#1C120C]/70">
              {[x.d.a.klasse, x.d.lk, `${roomById(x.d.a.raum).title.de} · ${SPRACHE_NAME[x.d.a.sprache]}`].filter(Boolean).join(" · ")}
            </p>
            {x.d.a.bis && <p className="mt-1 text-[1.05rem] font-semibold">Abgabe bis {datumLang(x.d.a.bis)}</p>}

            <div className="mt-8 grid grid-cols-[1fr_1.1fr] items-center gap-10">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element -- QR-Code als Daten-URL
                <img src={alsDatenUrl(qr)} alt="QR-Code zum Auftrag" className="block aspect-square w-full [image-rendering:pixelated]" />
              ) : (
                <p className="text-[1rem] leading-7 text-[#1C120C]/65">{DEMO && teil ? "Für einen QR-Code enthält dieser Auftrag zu viel. Bitte den Link aus dem Reiter „Teilen“ verschicken." : "QR-Code wird erstellt …"}</p>
              )}
              {DEMO ? (
                <p className="text-[1rem] leading-7 text-[#1C120C]/65">Mit der Kamera von Tablet oder Handy scannen. Der Auftrag öffnet sich dann auf diesem Gerät.</p>
              ) : (
                <div>
                  <p className="text-[1rem] text-[#1C120C]/65">Mit der Kamera scannen – oder im Browser öffnen:</p>
                  <p className="mt-2 font-mono text-[1.15rem] font-semibold break-all">{herkunft.replace(/^https?:\/\//, "")}</p>
                  <p className="mt-6 text-[1rem] text-[#1C120C]/65">und diesen Code eingeben:</p>
                  <p className="mt-1 font-mono text-[2.6rem] font-semibold tracking-[0.08em]">{codeAnzeige(x.d.a.code)}</p>
                </div>
              )}
            </div>

            <ol className="mt-10 space-y-3 text-[1.1rem] leading-7">
              {[
                "Namen oder Kürzel eingeben – keine E-Mail, kein Passwort.",
                "Den Weiterarbeiten-Code notieren (für ein anderes Gerät oder später).",
                "Raum betreten. Alle Aufgaben stehen in der Aufgabenliste; „Aufgabe beginnen“ öffnet den Projektmodus.",
                "Jede Aufgabe abgeben. Die Rückmeldung steht später unter demselben Link.",
              ].map((t, i) => (
                <li key={i} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] bg-[#F26A21] font-semibold text-white print:border print:border-[#1C120C] print:bg-white print:text-[#1C120C]">{i + 1}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
            <p className="mt-10 border-t border-[#1C120C]/15 pt-4 text-[0.85rem] leading-6 text-[#1C120C]/60">
              Alles bleibt auf dem Server der Schule. Datenschutzhinweise: {herkunft.replace(/^https?:\/\//, "")}/datenschutz
            </p>
          </article>
        </>
      )}
    </Blatt>
  );
}

// ---------------------------------------------------------------------------
// Alle Abgaben
// ---------------------------------------------------------------------------

type Stand = { status: Status; abgabe: AbgabeInhalt | null; rueckmeldung: { text: string; at: number } | null };
type Person = { id: string; name: string; erstellt: number; aktiv: number; aufgaben: Record<string, Stand> };

const STATUS_TEXT: Record<Status, string> = { open: "offen", submitted: "abgegeben – noch ohne Rückmeldung", revise: "überarbeiten", approved: "bestanden" };

async function abgabenLaden(id: string): Promise<Laden<{ a: Auftrag; at: number; liste: Person[] }>> {
  const r = await auftragLaden(id);
  if (!r.ok) return r;
  const s = await anfrage<{ liste: Person[] }>(`/api/schule/auftraege/${id}/abgaben`);
  if (!s.ok) return { ok: false, fehler: s.fehler, anmelden: s.status === 401 };
  return { ok: true, d: { a: r.a, at: Date.now(), liste: s.daten.liste.sort((p, q) => p.name.localeCompare(q.name, "de", { sensitivity: "base" })) } };
}

export function AbgabenDruck({ id }: { id: string }) {
  const [neueSeite, setNeueSeite] = useState(true);
  const x = useLaden(abgabenLaden, id);

  return (
    <Blatt x={x}>
      {x?.ok && (
        <>
          <DruckKnopf zurueck={`/lehrkraft/auftrag/${id}?tab=abgaben`} />
          <label className="mb-6 flex cursor-pointer items-center gap-3 text-[0.92rem] print:hidden">
            <input type="checkbox" checked={neueSeite} onChange={(e) => setNeueSeite(e.target.checked)} className="h-5 w-5 accent-[#F26A21]" />
            Jede Person auf einer neuen Seite
          </label>
          <header className="bg-white p-8 print:p-0">
            <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.03em]">{x.d.a.titel}</h1>
            <p className="mt-1 text-[0.95rem] text-[#1C120C]/65">
              {[x.d.a.klasse, roomById(x.d.a.raum).title.de, SPRACHE_NAME[x.d.a.sprache], `${x.d.liste.length} ${x.d.liste.length === 1 ? "Person" : "Personen"}`, `Stand ${datumKurz(x.d.at)}`].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-2 text-[0.8rem] text-[#1C120C]/50">Enthält personenbezogene Daten der Lernenden – vertraulich behandeln und nach Gebrauch vernichten.</p>
          </header>
          {!x.d.liste.length && <p className="mt-6 text-[#1C120C]/60">Noch keine Abgaben.</p>}
          {x.d.liste.map((p, k) => (
            <section key={p.id} className={`mt-6 bg-white p-8 print:mt-8 print:p-0 ${neueSeite && k > 0 ? "print:break-before-page" : ""}`}>
              <h2 className="border-b-2 border-[#1C120C] pb-1 text-[1.4rem] font-semibold">{p.name}</h2>
              {x.d.a.aufgaben.map((t, i) => {
                const st = p.aufgaben[t.id];
                const ab = st?.abgabe;
                return (
                  <div key={t.id} className="mt-5 break-inside-avoid-page">
                    <h3 className="text-[1.02rem] font-semibold" lang={x.d.a.sprache}>
                      {i + 1}. {t.titel}
                    </h3>
                    <p className="text-[0.82rem] text-[#1C120C]/60">
                      {ab ? `${STATUS_TEXT[st.status]} · abgegeben ${datumKurz(ab.at)}` : "nicht abgegeben"}
                      {ab && ab.text.trim() ? ` · ${woerterIn(ab.text)} Wörter` : ""}
                    </p>
                    {ab?.text.trim() && (
                      <div lang={x.d.a.sprache} className="mt-2 border-l-2 border-[#1C120C]/25 pl-3 text-[0.95rem] leading-6 break-words whitespace-pre-wrap">
                        {ab.text}
                      </div>
                    )}
                    {ab?.bild && <SchulBild src={`/api/schule/auftraege/${id}/abgaben/${p.id}/bild/${t.id}?v=${ab.at}`} alt={`Whiteboard von ${p.name} zu Aufgabe ${i + 1}`} className="mt-2 block max-h-[150mm] w-auto max-w-full border border-[#1C120C]/15" />}
                    {ab?.modell && (
                      <div className="mt-2 text-[0.88rem] leading-6">
                        <p className="font-semibold">{ab.modell.titel}</p>
                        <ul className="list-disc pl-5">
                          {ab.modell.zeilen.map((z, j) => (
                            <li key={j}>{z}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {st?.rueckmeldung && (
                      <p className="mt-2 text-[0.9rem] leading-6 whitespace-pre-wrap">
                        <span className="font-semibold">Rückmeldung: </span>
                        {st.rueckmeldung.text}
                      </p>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </>
      )}
    </Blatt>
  );
}
