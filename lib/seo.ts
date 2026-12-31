import type { Metadata } from "next";
import { SCHULE } from "@/lib/schule/typen";

/** Die eine Adresse, unter der lenguini.com indexiert wird (lenguini.com und http leiten hierher um) */
export const SITE_URL = "https://www.lenguini.com";

const OG_BILD = { url: "/lenguini-og-image.png", width: 1200, height: 630, alt: "Lenguini – Sprachbildung" };

/**
 * Metadaten einer öffentlichen Seite: eigener Titel, eigene Beschreibung, eigene kanonische Adresse
 * und passende Vorschau (Open Graph, X). Ohne das erben Unterseiten Canonical und Vorschau der
 * Startseite. Auf dem Schulserver nur Titel und Beschreibung – keine Verweise auf lenguini.com.
 */
export function seite(pfad: string, titel: string, beschreibung: string): Metadata {
  if (SCHULE) return { title: titel, description: beschreibung };
  const url = `${SITE_URL}${pfad}`;
  const voll = `${titel} | Lenguini`;
  return {
    title: titel,
    description: beschreibung,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "de_DE",
      siteName: "Lenguini",
      url,
      title: voll,
      description: beschreibung,
      images: [OG_BILD],
    },
    twitter: { card: "summary_large_image", title: voll, description: beschreibung, images: [OG_BILD.url] },
  };
}

/** Strukturierte Daten für Suchmaschinen (schema.org): Lenguini als Bildungsanbieter und die Website */
export const STRUKTURDATEN = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE_URL}/#organisation`,
      name: "Lenguini",
      url: SITE_URL,
      logo: `${SITE_URL}/lenguini-logo.png`,
      image: `${SITE_URL}/lenguini-og-image.png`,
      email: "lenguini_edu@icloud.com",
      description:
        "Projektbasierte 1:1-Sprachbildung in Deutsch, Englisch, Spanisch und Französisch – mit begehbaren Situation Rooms, Active Recall und der Feynman-Technik. Situation Rooms auch für den Sprachunterricht an Schulen.",
      knowsLanguage: ["de", "en", "es", "fr"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Lenguini",
      url: SITE_URL,
      inLanguage: "de",
      publisher: { "@id": `${SITE_URL}/#organisation` },
    },
  ],
};
