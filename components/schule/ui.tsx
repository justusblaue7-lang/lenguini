"use client";

/**
 * Bausteine für die Seiten des Schulservers (Start, Lernende, Lehrkräfte, Datenschutz): flaches
 * Papier, gerade Kanten, Haarlinien – wie der Rest von Lenguini.
 */

import Link from "next/link";
import type { ImgHTMLAttributes, ReactNode } from "react";
import { ruheKopf } from "@/lib/schule/nutzung";
import { DEMO } from "@/lib/schule/demo/schalter";
import { useSchulDatei } from "@/lib/schule/demo/url";

export const KNOPF = "inline-flex h-12 items-center justify-center gap-2 rounded-[2px] px-5 text-[0.95rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55";
export const HAUPT = `${KNOPF} bg-[#F26A21] text-white hover:bg-[#C65220]`;
export const ZWEIT = `${KNOPF} border border-[#1C120C]/20 bg-white text-[#1C120C] hover:border-[#1C120C]/45`;
export const LEISE = "inline-flex items-center gap-1 rounded-[2px] px-1 py-1 text-[0.88rem] font-semibold text-[#8F3A1F] underline-offset-2 hover:underline disabled:opacity-55";
export const GEFAHR = `${KNOPF} border border-[#A3360F]/40 bg-white text-[#A3360F] hover:border-[#A3360F]`;
export const EINGABE = "block h-12 w-full rounded-[2px] border border-[#1C120C]/20 bg-white px-3 text-base text-[#1C120C] outline-none transition-colors placeholder:text-[#1C120C]/35 focus:border-[#F26A21] aria-[invalid=true]:border-[#A3360F]";
export const TEXTFELD = "block w-full rounded-[2px] border border-[#1C120C]/20 bg-white px-3 py-2 text-base leading-[1.45] text-[#1C120C] outline-none transition-colors placeholder:text-[#1C120C]/35 focus:border-[#F26A21]";
export const KARTE = "rounded-[2px] border border-[#1C120C]/12 bg-white";
export const KICKER = "text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]";

export function Feld({ id, label, hinweis, fehler, children }: { id: string; label: ReactNode; hinweis?: ReactNode; fehler?: string | null; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-[0.84rem] font-semibold text-[#1C120C]/75">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {hinweis && !fehler && <p className="mt-1.5 text-[0.8rem] leading-5 text-[#1C120C]/55">{hinweis}</p>}
      {fehler && (
        <p role="alert" className="mt-1.5 text-[0.84rem] leading-5 text-[#A3360F]">
          {fehler}
        </p>
      )}
    </div>
  );
}

export function Meldung({ art = "hinweis", children }: { art?: "hinweis" | "fehler" | "ok"; children: ReactNode }) {
  const cls = art === "fehler" ? "border-[#A3360F]/35 bg-[#A3360F]/6 text-[#7A2E0E]" : art === "ok" ? "border-[#4f6a44]/35 bg-[#6f8a5c]/10 text-[#2f4a2a]" : "border-[#1C120C]/12 bg-[#1C120C]/4 text-[#3A2216]";
  return (
    <div role={art === "fehler" ? "alert" : undefined} className={`rounded-[2px] border px-4 py-3 text-[0.9rem] leading-6 ${cls}`}>
      {children}
    </div>
  );
}

/** Kopf und Fuß der Schulseiten */
export function SchulRahmen({
  schule,
  breit = false,
  kopfRechts,
  darfWeg,
  children,
}: {
  schule?: string | null;
  breit?: boolean;
  kopfRechts?: ReactNode;
  /** false = Link nicht folgen (Ungespeichertes) */
  darfWeg?: () => boolean;
  children: ReactNode;
}) {
  const link = (ev: { preventDefault: () => void }) => {
    if (darfWeg && !darfWeg()) ev.preventDefault();
  };
  return (
    <div className="flex min-h-screen flex-col bg-[#F6F1EA] text-[#1C120C]">
      {DEMO && (
        <div className="border-b border-[#B8400E]/20 bg-[#FFF4EA] text-[0.8rem] leading-5 text-[#7A2E0E]">
          <div className={`mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2 ${breit ? "max-w-6xl" : "max-w-3xl"}`}>
            <span>
              <strong className="font-semibold">Test-Server</strong> · läuft nur in diesem Browser, nichts wird an Lenguini übertragen
            </span>
            <Link href="/bildungsinstitutionen" onNavigate={link} className="font-semibold text-[#8F3A1F] hover:underline">
              Zurück zu „Für Lehrkräfte“
            </Link>
          </div>
        </div>
      )}
      <header className="border-b border-[#1C120C]/10 bg-[#FFFBF6]">
        <div className={`mx-auto flex items-center justify-between gap-4 px-5 py-3 ${breit ? "max-w-6xl" : "max-w-3xl"}`}>
          <Link href="/" onNavigate={link} className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] bg-[#F26A21] font-serif text-lg font-bold text-white">L</span>
            <span className="min-w-0">
              <span className="block font-serif text-[1.15rem] leading-none tracking-[-0.02em]">Lenguini</span>
              {schule && <span className="block truncate text-[0.74rem] text-[#1C120C]/55">{schule}</span>}
            </span>
          </Link>
          {kopfRechts}
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 px-5 py-8 sm:py-10 ${breit ? "max-w-6xl" : "max-w-3xl"}`}>{children}</main>
      <footer className="border-t border-[#1C120C]/10 bg-[#FFFBF6]">
        <div className={`mx-auto flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-4 text-[0.8rem] text-[#1C120C]/55 ${breit ? "max-w-6xl" : "max-w-3xl"}`}>
          <span>Lenguini Situation Rooms · {DEMO ? "Test-Server" : "Schulserver"}</span>
          <Link href="/datenschutz" onNavigate={link} className="font-semibold text-[#8F3A1F] hover:underline">
            Datenschutz
          </Link>
          <Link href="/lehrkraft" onNavigate={link} className="font-semibold text-[#8F3A1F] hover:underline">
            Für Lehrkräfte
          </Link>
        </div>
      </footer>
    </div>
  );
}

/** Bild vom Schulserver (Whiteboard einer Abgabe) – im Test-Server aus dem Browser */
export function SchulBild({ src, alt, ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string; alt: string }) {
  const url = useSchulDatei(src);
  // eslint-disable-next-line @next/next/no-img-element -- Bild kommt geschützt vom Schulserver
  return url ? <img src={url} alt={alt} {...rest} /> : <span role="img" aria-label={alt} className={`${rest.className ?? ""} block aspect-[4/3] bg-[#1C120C]/4`} />;
}

/** Link auf eine Datei des Schulservers (neuer Tab) – im Test-Server aus dem Browser */
export function SchulDateiLink({ href, className, title, children }: { href: string; className?: string; title?: string; children: ReactNode }) {
  const url = useSchulDatei(href);
  return (
    <a href={url ?? href} target="_blank" rel="noopener" className={className} title={title} aria-disabled={!url || undefined} onClick={(e) => !url && e.preventDefault()}>
      {children}
    </a>
  );
}

export type Antwort<T> = { ok: true; daten: T; status: number } | { ok: false; fehler: string; feld?: string; status: number; daten: unknown };

/**
 * JSON-Anfrage an den Schulserver; Fehlermeldung des Servers als Text. Status 0 = keine Verbindung.
 * `frist` (ms) bricht Anfragen ab, die in einem wackligen WLAN hängen bleiben.
 */
export async function anfrage<T>(url: string, init?: RequestInit & { json?: unknown; frist?: number }): Promise<Antwort<T>> {
  const { json, frist, ...rest } = init ?? {};
  const abbruch = frist ? new AbortController() : null;
  const t = abbruch ? window.setTimeout(() => abbruch.abort(), frist) : 0;
  try {
    const r = await fetch(url, {
      cache: "no-store",
      ...(abbruch ? { signal: abbruch.signal } : {}),
      ...rest,
      headers: { ...ruheKopf(), ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
      ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
    });
    const d = (await r.json().catch(() => ({}))) as T & { fehler?: string; feld?: string };
    if (!r.ok) return { ok: false, fehler: d.fehler ?? (r.status === 429 ? "Zu viele Versuche. Bitte kurz warten." : "Das hat nicht geklappt. Bitte gleich noch einmal versuchen."), feld: d.feld, status: r.status, daten: d };
    return { ok: true, daten: d, status: r.status };
  } catch {
    return { ok: false, fehler: "Keine Verbindung zum Schulserver. Bitte die Internet- bzw. WLAN-Verbindung prüfen.", status: 0, daten: null };
  } finally {
    window.clearTimeout(t);
  }
}

export function datumLang(ms: number | string) {
  const d = typeof ms === "string" ? new Date(`${ms}T12:00:00`) : new Date(ms);
  return d.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
}

export function uhrzeit(ms: number) {
  return new Date(ms).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

export function datumKurz(ms: number) {
  return new Date(ms).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
