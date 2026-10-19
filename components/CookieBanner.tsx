"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";
import { setConsent, useConsent } from "@/lib/consent";

/**
 * Bewusst unscheinbarer Hinweis am unteren Rand: ein Satz, zwei gleichwertige Schaltflächen
 * ("Ablehnen" ist nicht versteckt oder kleiner als "Akzeptieren"), ein Link zur Datenschutzerklärung.
 * Erscheint nur, solange noch nichts entschieden ist; der Fußbereich öffnet ihn über
 * "Cookie-Einstellungen" erneut (setConsent(null)).
 */
export function CookieBanner() {
  const t = useT();
  const consent = useConsent();
  if (consent !== null) return null;

  const button =
    "min-h-9 flex-1 rounded-lg border border-[#8F3A1F]/22 px-3 py-1.5 text-xs font-semibold text-[#6B3B24] transition hover:bg-[#8F3A1F]/6 sm:flex-none";

  return (
    <div
      role="region"
      aria-label={t("Hinweis zur Reichweitenmessung", "Notice on analytics")}
      className="fixed inset-x-3 bottom-3 z-40 rounded-xl border border-[#8F3A1F]/14 bg-[#FFFBF4]/96 px-4 py-3 text-xs leading-5 text-[#3A1D12]/75 shadow-[0_8px_24px_rgba(86,34,18,0.10)] backdrop-blur sm:inset-x-auto sm:bottom-4 sm:left-4 sm:max-w-sm"
    >
      <p>
        {t("Mit Ihrer Einwilligung messen wir die Nutzung dieser Website mit Google Analytics.", "With your consent, we measure the use of this website with Google Analytics.")}{" "}
        <Link href="/datenschutz" className="underline underline-offset-2 hover:text-[#8F3A1F]">
          {t("Datenschutz", "Privacy")}
        </Link>
      </p>
      <div className="mt-2.5 flex gap-2">
        <button type="button" onClick={() => setConsent("denied")} className={button}>
          {t("Ablehnen", "Decline")}
        </button>
        <button type="button" onClick={() => setConsent("granted")} className={button}>
          {t("Akzeptieren", "Accept")}
        </button>
      </div>
    </div>
  );
}
