"use client";

/**
 * Einstellungen der Lehrkraft: Name, Passwort; für die Verwaltung zusätzlich Kollegium (einladen,
 * Passwort-Link, entfernen) und die Angaben der Schule für die Datenschutzhinweise.
 */

import { useEffect, useState } from "react";
import type { LehrkraftOeffentlich } from "@/lib/schule/typen";
import { EINGABE, Feld, GEFAHR, HAUPT, KARTE, LEISE, Meldung, TEXTFELD, ZWEIT, anfrage, datumLang } from "../ui";
import { serverAdresse, useLehrkraft } from "./Rahmen";
import { kopiere } from "./TeilenTab";
import { DEMO } from "@/lib/schule/demo/schalter";

type Antwort = { lehrkraft: LehrkraftOeffentlich | null; schule: { name: string; kontakt: string } | null };

export function Konto() {
  const { lk, neu } = useLehrkraft();
  // Test-Server: kein Passwort, kein Kollegium – dafür alles auf einmal löschen
  if (DEMO)
    return (
      <div className="space-y-10">
        <div>
          <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.03em]">Einstellungen</h1>
          <p className="mt-1 text-[0.92rem] text-[#1C120C]/60">Test-Server in diesem Browser</p>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Profil name={lk.name} onFertig={neu} />
          <TestServerLoeschen />
        </div>
        <Schule />
      </div>
    );
  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.03em]">Einstellungen</h1>
        <p className="mt-1 text-[0.92rem] text-[#1C120C]/60">
          Angemeldet als {lk.login}
          {lk.admin && " · Verwaltung"}
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Profil name={lk.name} onFertig={neu} />
        <Passwort login={lk.login} />
      </div>
      {lk.admin && (
        <>
          <Kollegium ich={lk.id} />
          <Schule />
        </>
      )}
      {!lk.admin && <p className="max-w-2xl text-[0.86rem] leading-6 text-[#1C120C]/60">Konten, Passwort-Links und die Angaben der Schule verwaltet das Verwaltungskonto des Schulservers.</p>}
    </div>
  );
}

function Profil({ name, onFertig }: { name: string; onFertig: () => void }) {
  const [v, setV] = useState(name);
  const [stand, setStand] = useState<{ ok: boolean; text: string } | null>(null);
  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await anfrage<Antwort>("/api/schule/ich", { method: "PATCH", json: { name: v } });
    setStand(r.ok ? { ok: true, text: "Gespeichert." } : { ok: false, text: r.fehler });
    if (r.ok) onFertig();
  };
  return (
    <form onSubmit={senden} className={`${KARTE} space-y-4 p-5`}>
      <h2 className="text-[1.1rem] font-semibold">Ihr Name</h2>
      <Feld id="anzeigename" label="So sehen Lernende Sie" hinweis="z. B. „Frau Berger“ oder „Herr Okafor“">
        <input id="anzeigename" value={v} maxLength={60} onChange={(e) => setV(e.target.value)} required className={EINGABE} />
      </Feld>
      <button type="submit" disabled={!v.trim() || v === name} className={ZWEIT}>
        Speichern
      </button>
      {stand && <Meldung art={stand.ok ? "ok" : "fehler"}>{stand.text}</Meldung>}
    </form>
  );
}

function TestServerLoeschen() {
  const [frage, setFrage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const loeschen = async () => {
    setBusy(true);
    try {
      const { testServerLoeschen } = await import("@/lib/schule/demo/server");
      await testServerLoeschen();
      window.location.href = "/bildungsinstitutionen";
    } catch {
      setBusy(false);
      setFehler("Das hat nicht geklappt. Bitte gleich noch einmal versuchen.");
    }
  };
  return (
    <section className={`${KARTE} space-y-4 p-5`}>
      <h2 className="text-[1.1rem] font-semibold">Test-Server löschen</h2>
      <p className="text-[0.9rem] leading-6 text-[#1C120C]/65">Löscht alle Aufträge, Materialien und Abgaben in diesem Browser. Danach können Sie einen neuen Test-Server erstellen.</p>
      {frage ? (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy} onClick={() => void loeschen()} className={GEFAHR}>
            {busy ? "Wird gelöscht …" : "Ja, alles löschen"}
          </button>
          <button type="button" disabled={busy} onClick={() => setFrage(false)} className={LEISE}>
            Abbrechen
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setFrage(true)} className={ZWEIT}>
          Test-Server löschen …
        </button>
      )}
      {fehler && <Meldung art="fehler">{fehler}</Meldung>}
    </section>
  );
}

function Passwort({ login }: { login: string }) {
  const [alt, setAlt] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [stand, setStand] = useState<{ ok: boolean; text: string } | null>(null);
  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw !== pw2) return;
    setBusy(true);
    const r = await anfrage<Antwort>("/api/schule/ich", { method: "PATCH", json: { alt, neu: pw } });
    setBusy(false);
    if (!r.ok) return setStand({ ok: false, text: r.fehler });
    setAlt("");
    setPw("");
    setPw2("");
    setStand({ ok: true, text: "Neues Passwort gespeichert. Andere Geräte sind jetzt abgemeldet." });
  };
  return (
    <form onSubmit={senden} className={`${KARTE} space-y-4 p-5`}>
      <h2 className="text-[1.1rem] font-semibold">Passwort ändern</h2>
      <input type="text" name="username" value={login} autoComplete="username" readOnly hidden />
      <Feld id="pw-alt" label="Bisheriges Passwort">
        <input id="pw-alt" type="password" value={alt} onChange={(e) => setAlt(e.target.value)} autoComplete="current-password" required className={EINGABE} />
      </Feld>
      <Feld id="pw-neu" label="Neues Passwort" hinweis="mindestens 10 Zeichen">
        <input id="pw-neu" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={10} required className={EINGABE} />
      </Feld>
      <Feld id="pw-neu2" label="Neues Passwort wiederholen" fehler={pw2 && pw !== pw2 ? "Die Passwörter sind nicht gleich." : null}>
        <input id="pw-neu2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required className={EINGABE} />
      </Feld>
      <button type="submit" disabled={busy || !alt || pw.length < 10 || pw !== pw2} className={ZWEIT}>
        Passwort ändern
      </button>
      {stand && <Meldung art={stand.ok ? "ok" : "fehler"}>{stand.text}</Meldung>}
    </form>
  );
}

/** Link mit Kopierknopf (Einladung, Passwort-Link) – nur einmal sichtbar */
function LinkZeigen({ titel, link, hinweis }: { titel: string; link: string; hinweis: string }) {
  const [kopiert, setKopiert] = useState<boolean | null>(null);
  return (
    <div className="mt-3 rounded-[2px] border border-[#F26A21]/40 bg-[#FFF4EA] p-4">
      <p className="text-[0.88rem] font-semibold">{titel}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label={titel} className={`${EINGABE} min-w-0 flex-1 basis-64 font-mono text-[0.85rem]`} />
        <button type="button" onClick={() => void kopiere(link).then(setKopiert)} className={HAUPT}>
          {kopiert ? "Kopiert" : "Kopieren"}
        </button>
      </div>
      {kopiert === false && <p className="mt-2 text-[0.82rem] text-[#7A2E0E]">Bitte den Link markieren und kopieren.</p>}
      <p className="mt-2 text-[0.8rem] leading-5 text-[#1C120C]/60">{hinweis}</p>
    </div>
  );
}

function Kollegium({ ich }: { ich: string }) {
  const [liste, setListe] = useState<LehrkraftOeffentlich[] | null>(null);
  const [einladung, setEinladung] = useState<string | null>(null);
  const [link, setLink] = useState<{ id: string; link: string } | null>(null);
  const [weg, setWeg] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const herkunft = serverAdresse(useLehrkraft().adresse);

  useEffect(() => {
    let alive = true;
    void anfrage<{ liste: LehrkraftOeffentlich[] }>("/api/schule/kollegium").then((r) => {
      if (!alive) return;
      if (r.ok) setListe(r.daten.liste.sort((x, y) => x.name.localeCompare(y.name, "de")));
      else setFehler(r.fehler);
    });
    return () => {
      alive = false;
    };
  }, [version]);

  const einladen = async () => {
    setFehler(null);
    const r = await anfrage<{ einladung: string }>("/api/schule/kollegium", { method: "POST" });
    if (r.ok) setEinladung(`${herkunft}/lehrkraft#einladung=${r.daten.einladung}`);
    else setFehler(r.fehler);
  };
  const passwortLink = async (id: string) => {
    setFehler(null);
    const r = await anfrage<{ link: string }>(`/api/schule/kollegium/${id}`, { method: "POST" });
    if (r.ok) setLink({ id, link: `${herkunft}/lehrkraft#zuruecksetzen=${r.daten.link}` });
    else setFehler(r.fehler);
  };
  const entfernen = async (id: string) => {
    const r = await anfrage(`/api/schule/kollegium/${id}`, { method: "DELETE" });
    setWeg(null);
    if (r.ok) setVersion((v) => v + 1);
    else setFehler(r.fehler);
  };

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[1.3rem] font-semibold">Kollegium</h2>
          <p className="mt-1 max-w-2xl text-[0.88rem] leading-6 text-[#1C120C]/65">Laden Sie Lehrkräfte Ihrer Schule ein. Jede Lehrkraft sieht nur ihre eigenen Aufträge und Abgaben.</p>
        </div>
        <button type="button" onClick={() => void einladen()} className={HAUPT}>
          Lehrkraft einladen
        </button>
      </div>
      {einladung && <LinkZeigen titel="Einladungslink" link={einladung} hinweis="Gilt sieben Tage und für ein Konto. Bitte über einen dienstlichen Weg schicken (z. B. dienstliche E-Mail oder Schul-Messenger)." />}
      {fehler && (
        <div className="mt-3">
          <Meldung art="fehler">{fehler}</Meldung>
        </div>
      )}
      {liste && (
        <ul className={`${KARTE} mt-4 divide-y divide-[#1C120C]/8`}>
          {liste.map((l) => (
            <li key={l.id} className="p-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {l.name}
                    {l.admin && <span className="ml-2 text-[0.78rem] font-semibold text-[#C65220]">Verwaltung</span>}
                    {l.id === ich && <span className="ml-2 text-[0.78rem] font-normal text-[#1C120C]/50">(Sie)</span>}
                  </p>
                  <p className="text-[0.82rem] text-[#1C120C]/55">
                    {l.login} · seit {datumLang(l.erstellt)}
                  </p>
                </div>
                {l.id !== ich && (
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" onClick={() => void passwortLink(l.id)} className={LEISE}>
                      Passwort-Link
                    </button>
                    {weg === l.id ? (
                      <>
                        <button type="button" onClick={() => void entfernen(l.id)} className={`${GEFAHR} h-9 px-3 text-[0.85rem]`}>
                          Ja, mit allen Aufträgen entfernen
                        </button>
                        <button type="button" onClick={() => setWeg(null)} className={LEISE}>
                          Abbrechen
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => setWeg(l.id)} className={LEISE}>
                        Entfernen …
                      </button>
                    )}
                  </div>
                )}
              </div>
              {weg === l.id && <p className="mt-2 text-[0.82rem] leading-5 text-[#7A2E0E]">Entfernt das Konto mit allen Aufträgen, dem Material und allen Abgaben der Lernenden. Für ein vergessenes Passwort genügt der Passwort-Link.</p>}
              {link?.id === l.id && <LinkZeigen titel={`Passwort-Link für ${l.name}`} link={link.link} hinweis="Gilt drei Tage und einmal. Damit legt die Lehrkraft ein neues Passwort fest; ihre Aufträge bleiben erhalten." />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Schule() {
  const [v, setV] = useState<{ name: string; kontakt: string } | null>(null);
  const [stand, setStand] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    let alive = true;
    void anfrage<Antwort>("/api/schule/ich").then((r) => {
      if (alive && r.ok) setV(r.daten.schule ?? { name: "", kontakt: "" });
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!v) return null;
  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await anfrage<Antwort>("/api/schule/ich", { method: "PATCH", json: DEMO ? { schule: v.name } : { schule: v.name, kontakt: v.kontakt } });
    setStand(r.ok ? { ok: true, text: "Gespeichert." } : { ok: false, text: r.fehler });
  };
  return (
    <section>
      <h2 className="text-[1.3rem] font-semibold">Schule</h2>
      <form onSubmit={senden} className={`${KARTE} mt-4 max-w-2xl space-y-4 p-5`}>
        <Feld id="schulname" label="Name der Schule" hinweis={DEMO ? "Erscheint oben auf allen Seiten." : "Erscheint oben auf allen Seiten und in den Datenschutzhinweisen."}>
          <input id="schulname" value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} required className={EINGABE} />
        </Feld>
        {!DEMO && (
          <Feld id="dskontakt" label="Kontakt für Datenschutzfragen" hinweis="z. B. die oder der Datenschutzbeauftragte der Schule mit E-Mail-Adresse.">
            <textarea id="dskontakt" value={v.kontakt} maxLength={300} rows={3} onChange={(e) => setV({ ...v, kontakt: e.target.value })} required className={TEXTFELD} />
          </Feld>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className={ZWEIT}>
            Speichern
          </button>
          {!DEMO && (
            <a href="/datenschutz" target="_blank" rel="noopener" className={LEISE}>
              Datenschutzhinweise ansehen ↗
            </a>
          )}
        </div>
        {stand && <Meldung art={stand.ok ? "ok" : "fehler"}>{stand.text}</Meldung>}
      </form>
    </section>
  );
}
