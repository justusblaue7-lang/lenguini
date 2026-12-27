"use client";

/**
 * Bereich für Lehrkräfte: Ersteinrichtung (mit Einrichtungscode aus dem Serverprotokoll),
 * Anmeldung, Konto per Einladung, danach Kopfzeile und der jeweilige Inhalt.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { LehrkraftOeffentlich } from "@/lib/schule/typen";
import { EINGABE, Feld, HAUPT, KARTE, KICKER, LEISE, Meldung, SchulRahmen, TEXTFELD, anfrage } from "../ui";
import { darfVerlassen, vorDemAbmelden } from "./verlassen";
import { DEMO } from "@/lib/schule/demo/schalter";

type Status = { einrichtung: boolean; schule: string | null; adresse: string | null; lehrkraft: LehrkraftOeffentlich | null };

const Ctx = createContext<{ lk: LehrkraftOeffentlich; schule: string | null; adresse: string | null; neu: () => void } | null>(null);
export function useLehrkraft() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useLehrkraft außerhalb des Rahmens");
  return c;
}

/**
 * Adresse für Links, QR-Codes und Einladungen: die feste des Servers (LENGUINI_ADRESSE), sonst die,
 * unter der diese Seite gerade offen ist
 */
export function serverAdresse(fest: string | null | undefined) {
  return fest || (typeof window === "undefined" ? "" : window.location.origin);
}

export function LehrkraftRahmen({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Status | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [einladung, setEinladung] = useState<string | null>(null);
  const [zurueck, setZurueck] = useState<string | null>(null);
  const pfad = usePathname();

  // neu laden = Version erhöhen (das Laden selbst läuft im Effekt)
  const [version, setVersion] = useState(0);
  const laden = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    void anfrage<Status>("/api/schule/status").then((r) => {
      if (!alive) return;
      if (!r.ok) return setFehler(r.status === 404 ? "Dieser Server ist kein Lenguini-Schulserver." : r.fehler);
      setFehler(null);
      setS(r.daten);
      const m = /(?:^#|&)einladung=([A-Za-z0-9_-]{20,80})/.exec(window.location.hash);
      setEinladung(m ? m[1] : null);
      const z = /(?:^#|&)zuruecksetzen=([A-Za-z0-9_-]{20,80})/.exec(window.location.hash);
      setZurueck(z ? z[1] : null);
    });
    return () => {
      alive = false;
    };
  }, [version]);

  if (!s)
    return (
      <SchulRahmen>
        {fehler ? <Meldung art="fehler">{fehler}</Meldung> : <p className="text-[#1C120C]/55">Laden …</p>}
      </SchulRahmen>
    );
  if (s.einrichtung) return DEMO ? <TestServerErstellen onFertig={laden} /> : <Einrichtung onFertig={laden} />;
  if (zurueck)
    return (
      <PasswortNeu
        link={zurueck}
        schule={s.schule}
        onFertig={() => {
          history.replaceState(null, "", window.location.pathname);
          laden();
        }}
      />
    );
  if (!s.lehrkraft && einladung) return <Registrieren einladung={einladung} schule={s.schule} onFertig={() => {
    history.replaceState(null, "", window.location.pathname);
    laden();
  }} />;
  if (!s.lehrkraft) return <Anmelden schule={s.schule} onFertig={laden} />;

  const abmelden = async () => {
    if (!(await vorDemAbmelden())) return;
    await anfrage("/api/schule/abmelden", { method: "POST" });
    window.location.href = "/lehrkraft";
  };
  const nav = (href: string, label: string) => {
    const an = href === "/lehrkraft" ? pfad === "/lehrkraft" || pfad.startsWith("/lehrkraft/auftrag") : pfad.startsWith(href);
    return (
      <Link
        href={href}
        onNavigate={(ev) => {
          if (!darfVerlassen()) ev.preventDefault();
        }}
        aria-current={an ? "page" : undefined}
        className={`rounded-[2px] px-3 py-2 text-[0.9rem] font-semibold transition-colors ${an ? "bg-[#1C120C] text-white" : "text-[#1C120C]/70 hover:bg-[#1C120C]/6"}`}
      >
        {label}
      </Link>
    );
  };

  return (
    <Ctx.Provider value={{ lk: s.lehrkraft, schule: s.schule, adresse: s.adresse ?? null, neu: laden }}>
      <SchulRahmen
        schule={s.schule}
        breit
        darfWeg={darfVerlassen}
        kopfRechts={
          <nav className="flex flex-wrap items-center justify-end gap-1" aria-label="Bereich für Lehrkräfte">
            {nav("/lehrkraft", "Aufträge")}
            {nav("/lehrkraft/einstellungen", "Einstellungen")}
            <span className="hidden px-2 text-[0.85rem] text-[#1C120C]/55 md:inline">{s.lehrkraft.name}</span>
            {/* Test-Server: ohne Passwort, also auch ohne Abmelden */}
            {!DEMO && (
              <button type="button" onClick={abmelden} className={LEISE}>
                Abmelden
              </button>
            )}
          </nav>
        }
      >
        {children}
      </SchulRahmen>
    </Ctx.Provider>
  );
}

function Anmelden({ schule, onFertig }: { schule: string | null; onFertig: () => void }) {
  const [login, setLogin] = useState("");
  const [pw, setPw] = useState("");
  const [bleiben, setBleiben] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFehler(null);
    const r = await anfrage("/api/schule/anmelden", { method: "POST", json: { login, passwort: pw, bleiben } });
    setBusy(false);
    if (!r.ok) return setFehler(r.fehler);
    onFertig();
  };
  return (
    <SchulRahmen schule={schule}>
      <p className={KICKER}>Für Lehrkräfte</p>
      <h1 className="mt-2 font-serif text-[2rem] leading-tight tracking-[-0.03em]">Anmelden</h1>
      <form onSubmit={senden} className={`${KARTE} mt-6 max-w-md space-y-4 p-5 sm:p-6`}>
        <Feld id="login" label="Benutzername">
          <input id="login" value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className={EINGABE} />
        </Feld>
        <Feld id="pw" label="Passwort" fehler={fehler}>
          <input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required aria-invalid={!!fehler} className={EINGABE} />
        </Feld>
        <label className="flex cursor-pointer items-start gap-3 text-[0.9rem] leading-6">
          <input type="checkbox" checked={bleiben} onChange={(e) => setBleiben(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#F26A21]" />
          <span>Angemeldet bleiben (30 Tage) – nur auf dem eigenen Gerät</span>
        </label>
        <button type="submit" disabled={busy} className={`${HAUPT} w-full`}>
          {busy ? "Einen Moment …" : "Anmelden"}
        </button>
        <p className="text-[0.82rem] leading-5 text-[#1C120C]/55">Noch kein Konto? Die Verwaltung des Schulservers schickt Ihnen eine Einladung. Passwort vergessen? Die Verwaltung gibt Ihnen einen Link, mit dem Sie ein neues festlegen – Ihre Aufträge bleiben erhalten.</p>
      </form>
    </SchulRahmen>
  );
}

function KontoFelder({ v, set, fehler }: { v: { name: string; login: string; pw: string; pw2: string }; set: (k: "name" | "login" | "pw" | "pw2", x: string) => void; fehler: { text: string; feld?: string } | null }) {
  // Feldnamen des Servers (pruefen.ts) → Eingabefelder
  const FELD: Record<string, string> = { name: "name", Anzeigename: "name", login: "login", Benutzername: "login", passwort: "pw" };
  const f = (k: string) => (fehler && FELD[fehler.feld ?? ""] === k ? fehler.text : null);
  return (
    <>
      <Feld id="name" label="Ihr Name, wie ihn Lernende sehen" hinweis="z. B. „Frau Berger“ oder „Herr Okafor“" fehler={f("name")}>
        <input id="name" value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={60} required className={EINGABE} />
      </Feld>
      <Feld id="login" label="Benutzername" hinweis="3–40 Zeichen: a–z, Ziffern, Punkt, Bindestrich" fehler={f("login")}>
        <input id="login" value={v.login} onChange={(e) => set("login", e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className={EINGABE} />
      </Feld>
      <Feld id="pw" label="Passwort" hinweis="mindestens 10 Zeichen" fehler={f("pw")}>
        <input id="pw" type="password" value={v.pw} onChange={(e) => set("pw", e.target.value)} autoComplete="new-password" minLength={10} required className={EINGABE} />
      </Feld>
      <Feld id="pw2" label="Passwort wiederholen" fehler={v.pw2 && v.pw !== v.pw2 ? "Die Passwörter sind nicht gleich." : null}>
        <input id="pw2" type="password" value={v.pw2} onChange={(e) => set("pw2", e.target.value)} autoComplete="new-password" required className={EINGABE} />
      </Feld>
    </>
  );
}

function Einrichtung({ onFertig }: { onFertig: () => void }) {
  const [code, setCode] = useState("");
  const [schule, setSchule] = useState("");
  const [kontakt, setKontakt] = useState("");
  const [v, setV] = useState({ name: "", login: "", pw: "", pw2: "" });
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<{ text: string; feld?: string } | null>(null);
  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (v.pw !== v.pw2) return;
    setBusy(true);
    setFehler(null);
    const r = await anfrage("/api/schule/einrichtung", { method: "POST", json: { code, schule, kontakt, name: v.name, login: v.login, passwort: v.pw } });
    setBusy(false);
    if (!r.ok) return setFehler({ text: r.fehler, feld: r.feld });
    onFertig();
  };
  return (
    <SchulRahmen>
      <p className={KICKER}>Ersteinrichtung</p>
      <h1 className="mt-2 font-serif text-[2rem] leading-tight tracking-[-0.03em]">Lenguini-Schulserver einrichten</h1>
      <p className="mt-3 max-w-2xl text-[0.98rem] leading-7 text-[#1C120C]/70">
        Einmalig: Sie legen die Schule und das erste Konto an. Dieses Konto ist die Verwaltung – es lädt Kolleginnen und Kollegen ein. Den Einrichtungscode zeigt der Server beim Start in seinem Protokoll (z. B. <code className="font-mono text-[0.9em]">docker compose logs lenguini</code>); er steht auch in der Datei <code className="font-mono text-[0.9em]">einrichtung.json</code> im Datenordner.
      </p>
      <form onSubmit={senden} className={`${KARTE} mt-6 max-w-xl space-y-4 p-5 sm:p-6`}>
        <Feld id="code" label="Einrichtungscode" fehler={fehler?.feld === "code" ? fehler.text : null}>
          <input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} required className={`${EINGABE} font-mono tracking-wider`} />
        </Feld>
        <Feld id="schule" label="Name der Schule" fehler={fehler?.feld === "Name der Schule" ? fehler.text : null}>
          <input id="schule" value={schule} onChange={(e) => setSchule(e.target.value)} maxLength={120} required className={EINGABE} />
        </Feld>
        <Feld id="kontakt" label="Kontakt für Datenschutzfragen" hinweis="Erscheint in den Datenschutzhinweisen, z. B. Datenschutzbeauftragte der Schule mit E-Mail-Adresse." fehler={fehler?.feld === "Datenschutz-Kontakt" ? fehler.text : null}>
          <textarea id="kontakt" value={kontakt} onChange={(e) => setKontakt(e.target.value)} maxLength={300} rows={3} required className={TEXTFELD} />
        </Feld>
        <div className="border-t border-[#1C120C]/10 pt-4">
          <p className="mb-4 text-[0.95rem] font-semibold">Ihr Konto (Verwaltung)</p>
          <div className="space-y-4">
            <KontoFelder v={v} set={(k, x) => setV((p) => ({ ...p, [k]: x }))} fehler={fehler} />
          </div>
        </div>
        {fehler && !["code", "Name der Schule", "Datenschutz-Kontakt", "name", "Anzeigename", "login", "Benutzername", "passwort"].includes(fehler.feld ?? "") && <Meldung art="fehler">{fehler.text}</Meldung>}
        <button type="submit" disabled={busy || v.pw !== v.pw2} className={`${HAUPT} w-full`}>
          {busy ? "Einen Moment …" : "Einrichten"}
        </button>
      </form>
    </SchulRahmen>
  );
}

/** Test-Server (lenguini.com): Schule und Name genügen – kein Code, kein Passwort, alles bleibt im Browser */
function TestServerErstellen({ onFertig }: { onFertig: () => void }) {
  const [schule, setSchule] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<{ text: string; feld?: string } | null>(null);
  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFehler(null);
    const r = await anfrage("/api/schule/einrichtung", { method: "POST", json: { schule, name } });
    setBusy(false);
    if (!r.ok) return setFehler({ text: r.fehler, feld: r.feld });
    onFertig();
  };
  return (
    <SchulRahmen>
      <p className={KICKER}>Test-Server</p>
      <h1 className="mt-2 font-serif text-[2rem] leading-tight tracking-[-0.03em]">Ihren Test-Server erstellen</h1>
      <p className="mt-3 max-w-2xl text-[0.98rem] leading-7 text-[#1C120C]/70">
        So wie auf dem Schulserver Ihrer Schule – nur ohne Konto und Passwort. Der Test-Server läuft allein in diesem Browser: Aufträge, Material und Abgaben bleiben hier und werden nicht an Lenguini übertragen. Freigeschaltet ist das Politik-Bankett.
      </p>
      <form onSubmit={senden} className={`${KARTE} mt-6 max-w-xl space-y-4 p-5 sm:p-6`}>
        <Feld id="schule" label="Name der Schule" hinweis="z. B. „Goethe-Gymnasium“ – frei erfunden geht auch." fehler={fehler?.feld === "Name der Schule" ? fehler.text : null}>
          <input id="schule" value={schule} onChange={(e) => setSchule(e.target.value)} maxLength={120} required className={EINGABE} />
        </Feld>
        <Feld id="name" label="Ihr Name, wie ihn Lernende sehen" hinweis="z. B. „Frau Berger“ oder „Herr Okafor“" fehler={fehler?.feld === "Anzeigename" ? fehler.text : null}>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required className={EINGABE} />
        </Feld>
        {fehler && fehler.feld !== "Name der Schule" && fehler.feld !== "Anzeigename" && <Meldung art="fehler">{fehler.text}</Meldung>}
        <button type="submit" disabled={busy || !schule.trim() || !name.trim()} className={`${HAUPT} w-full`}>
          {busy ? "Einen Moment …" : "Test-Server erstellen"}
        </button>
      </form>
    </SchulRahmen>
  );
}

function Registrieren({ einladung, schule, onFertig }: { einladung: string; schule: string | null; onFertig: () => void }) {
  const [v, setV] = useState({ name: "", login: "", pw: "", pw2: "" });
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<{ text: string; feld?: string } | null>(null);
  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (v.pw !== v.pw2) return;
    setBusy(true);
    setFehler(null);
    const r = await anfrage("/api/schule/registrieren", { method: "POST", json: { einladung, name: v.name, login: v.login, passwort: v.pw } });
    setBusy(false);
    if (!r.ok) return setFehler({ text: r.fehler, feld: r.feld });
    onFertig();
  };
  return (
    <SchulRahmen schule={schule}>
      <p className={KICKER}>Einladung</p>
      <h1 className="mt-2 font-serif text-[2rem] leading-tight tracking-[-0.03em]">Konto anlegen</h1>
      <p className="mt-3 max-w-xl text-[0.98rem] leading-7 text-[#1C120C]/70">Sie wurden zum Lenguini-Schulserver{schule ? ` der ${schule}` : ""} eingeladen. Die Einladung gilt einmal und sieben Tage lang.</p>
      <form onSubmit={senden} className={`${KARTE} mt-6 max-w-xl space-y-4 p-5 sm:p-6`}>
        <KontoFelder v={v} set={(k, x) => setV((p) => ({ ...p, [k]: x }))} fehler={fehler} />
        {fehler && !["name", "Anzeigename", "login", "Benutzername", "passwort"].includes(fehler.feld ?? "") && <Meldung art="fehler">{fehler.text}</Meldung>}
        <button type="submit" disabled={busy || v.pw !== v.pw2} className={`${HAUPT} w-full`}>
          {busy ? "Einen Moment …" : "Konto anlegen"}
        </button>
      </form>
    </SchulRahmen>
  );
}

function PasswortNeu({ link, schule, onFertig }: { link: string; schule: string | null; onFertig: () => void }) {
  const [konto, setKonto] = useState<{ gueltig: boolean; name?: string; login?: string } | null>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void anfrage<{ gueltig: boolean; name?: string; login?: string }>(`/api/schule/passwort?link=${encodeURIComponent(link)}`).then((r) => {
      if (alive) setKonto(r.ok ? r.daten : { gueltig: false });
    });
    return () => {
      alive = false;
    };
  }, [link]);
  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw !== pw2) return;
    setBusy(true);
    setFehler(null);
    const r = await anfrage("/api/schule/passwort", { method: "POST", json: { link, passwort: pw } });
    setBusy(false);
    if (!r.ok) return setFehler(r.fehler);
    onFertig();
  };
  return (
    <SchulRahmen schule={schule}>
      <p className={KICKER}>Für Lehrkräfte</p>
      <h1 className="mt-2 font-serif text-[2rem] leading-tight tracking-[-0.03em]">Neues Passwort</h1>
      {!konto ? (
        <p className="mt-4 text-[#1C120C]/55">Laden …</p>
      ) : !konto.gueltig ? (
        <div className="mt-6 max-w-xl space-y-4">
          <Meldung art="fehler">Dieser Link ist abgelaufen oder wurde schon benutzt. Bitten Sie die Verwaltung des Schulservers um einen neuen.</Meldung>
          <button type="button" onClick={onFertig} className={LEISE}>
            Zur Anmeldung
          </button>
        </div>
      ) : (
        <form onSubmit={senden} className={`${KARTE} mt-6 max-w-md space-y-4 p-5 sm:p-6`}>
          <p className="text-[0.95rem] leading-6">
            Konto: <strong>{konto.name}</strong> <span className="text-[#1C120C]/55">(Benutzername {konto.login})</span>
          </p>
          <input type="text" name="username" value={konto.login ?? ""} autoComplete="username" readOnly hidden />
          <Feld id="pw" label="Neues Passwort" hinweis="mindestens 10 Zeichen">
            <input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={10} required className={EINGABE} />
          </Feld>
          <Feld id="pw2" label="Passwort wiederholen" fehler={pw2 && pw !== pw2 ? "Die Passwörter sind nicht gleich." : fehler}>
            <input id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required className={EINGABE} />
          </Feld>
          <button type="submit" disabled={busy || pw !== pw2} className={`${HAUPT} w-full`}>
            {busy ? "Einen Moment …" : "Passwort speichern und anmelden"}
          </button>
          <p className="text-[0.82rem] leading-5 text-[#1C120C]/55">Danach sind alle anderen Geräte abgemeldet.</p>
        </form>
      )}
    </SchulRahmen>
  );
}
