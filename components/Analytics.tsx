"use client";

import Script from "next/script";
import { useEffect } from "react";
import { useConsent } from "@/lib/consent";

/**
 * Google-Tag (Google Analytics 4) – lädt erst nach Einwilligung (siehe CookieBanner) und nur im
 * Produktivbuild, damit lokale Entwicklung keine Besuche in die Statistik schreibt. Steht im
 * Root-Layout, also genau einmal auf jeder Seite; next/script lädt es auch bei Seitenwechseln nur
 * einmal. Ohne Einwilligung (oder nach Widerruf) wird die Messung per `ga-disable-<ID>` abgeschaltet
 * und es werden keine _ga-Cookies behalten.
 */
const GA_MEASUREMENT_ID = "G-YP7ZYQQ86H";

function clearGaCookies() {
  const host = window.location.hostname;
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0].trim();
    if (!name.startsWith("_ga")) continue;
    for (const domain of ["", `;domain=${host}`, `;domain=.${host.replace(/^www\./, "")}`]) {
      document.cookie = `${name}=;path=/;max-age=0${domain}`;
    }
  }
}

export function Analytics() {
  const consent = useConsent();

  useEffect(() => {
    if (consent === undefined) return;
    (window as unknown as Record<string, unknown>)[`ga-disable-${GA_MEASUREMENT_ID}`] = consent !== "granted";
    if (consent !== "granted") clearGaCookies();
  }, [consent]);

  if (process.env.NODE_ENV !== "production" || consent !== "granted") return null;

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}');`}
      </Script>
    </>
  );
}
