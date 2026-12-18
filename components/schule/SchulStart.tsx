"use client";

/**
 * Startseite des Schulservers: Lernende geben den Code ihres Auftrags ein (oder öffnen Link bzw.
 * QR-Code direkt), Lehrkräfte melden sich an. Keine Werbung, keine Tracker, keine Cookies.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { EINGABE, HAUPT, KARTE, KICKER, Meldung, SchulRahmen, ZWEIT, anfrage } from "./ui";

export function SchulStart() {
  const [info, setInfo] = useState<{ einrichtung: boolean; schule: string | null } | null>(null);
  const [c, setC] = useState("");
  useEffect(() => {
    void anfrage<{ einrichtung: boolean; schule: string | null }>("/api/schule/status").then((r) => r.ok && setInfo(r.daten));
  }, []);
  const n = c.toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    <SchulRahmen schule={info?.schule}>
      <p className={KICKER}>Situation Rooms</p>
      <h1 className="mt-2 font-serif text-[2.2rem] leading-[1.08] tracking-[-0.03em] sm:text-[2.8rem]">Willkommen bei Lenguini</h1>
      <p className="mt-3 max-w-xl text-[1.02rem] leading-7 text-[#1C120C]/70">
        Begehbare Räume für den Sprachunterricht. Deine Lehrkraft hat dir einen Link, einen QR-Code oder einen Code gegeben – damit öffnest du deinen Auftrag.
      </p>

      {info?.einrichtung && (
        <div className="mt-6">
          <Meldung>
            Dieser Schulserver ist noch nicht eingerichtet.{" "}
            <Link href="/lehrkraft" className="font-semibold text-[#8F3A1F] underline underline-offset-2">
              Zur Einrichtung
            </Link>
          </Meldung>
        </div>
      )}

      <form
        className={`${KARTE} mt-8 max-w-xl p-5 sm:p-6`}
        onSubmit={(e) => {
          e.preventDefault();
          if (n.length >= 6) window.location.href = `/a/${n}`;
        }}
      >
        <label htmlFor="code" className="block text-[0.95rem] font-semibold">
          Code des Auftrags
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            id="code"
            value={c}
            onChange={(e) => setC(e.target.value)}
            placeholder="z. B. abcd-2345"
            maxLength={12}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={`${EINGABE} max-w-[15rem] font-mono text-[1.1rem] tracking-wider`}
          />
          <button type="submit" disabled={n.length < 6} className={HAUPT}>
            Auftrag öffnen
          </button>
        </div>
      </form>

      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-[#1C120C]/10 pt-6">
        <span className="text-[0.95rem] text-[#1C120C]/65">Sie unterrichten?</span>
        <Link href="/lehrkraft" className={ZWEIT}>
          Anmelden für Lehrkräfte
        </Link>
      </div>
    </SchulRahmen>
  );
}
