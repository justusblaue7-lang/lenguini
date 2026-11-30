import type { Metadata, Viewport } from "next";
import { Analytics } from "@/components/Analytics";
import { CookieBanner } from "@/components/CookieBanner";
import { LocaleProvider } from "@/lib/i18n";
import { MOTION_INIT_SCRIPT } from "@/lib/motion-init";
import "./globals.css";

/**
 * Eine Seite für alle Bildschirme: Handys und Tablets setzen die Seite in 1440 px Breite – der
 * Referenzbreite des Entwurfs – und verkleinern sie auf den Bildschirm. Desktop-Browser ignorieren
 * diese Angabe; dort skaliert globals.css die Seite stufenlos mit dem Fenster (lib/fluid.ts). So
 * sehen Schrift, Grafiken und Anordnung überall genau gleich aus.
 */
export const viewport: Viewport = {
  width: 1440,
  // Ohne Startzoom passt der Browser die Seite selbst auf die Bildschirmbreite ein
  initialScale: undefined,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.lenguini.com"),
  title: {
    default: "Lenguini – Sprachnachhilfe, wissenschaftlich fundiert",
    template: "%s | Lenguini",
  },
  description:
    "1:1 Sprachnachhilfe für Deutsch, Englisch, Spanisch und Französisch – auf Basis von Active Recall, situiertem Lernen und der Feynman-Technik. Kostenloses Erstgespräch.",
  keywords: [
    "Sprachnachhilfe",
    "Nachhilfe",
    "Sprachenlernen",
    "Deutsch Nachhilfe",
    "Englisch Nachhilfe",
    "Spanisch Nachhilfe",
    "Französisch Nachhilfe",
    "Online Sprachunterricht",
  ],
  authors: [{ name: "Justus Blaue" }],
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: "https://www.lenguini.com",
    siteName: "Lenguini",
    title: "Lenguini – Sprachnachhilfe, wissenschaftlich fundiert",
    description:
      "1:1 Sprachnachhilfe für Deutsch, Englisch, Spanisch und Französisch – wissenschaftlich fundiert, individuell abgestimmt.",
    images: [
      {
        url: "/lenguini-og-image.png",
        width: 1200,
        height: 630,
        alt: "Lenguini – Sprachbildung",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lenguini – Sprachnachhilfe, wissenschaftlich fundiert",
    description:
      "1:1 Sprachnachhilfe für Deutsch, Englisch, Spanisch und Französisch.",
    images: ["/lenguini-og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
    },
  },
  alternates: {
    canonical: "https://www.lenguini.com",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="de" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MOTION_INIT_SCRIPT }} />
      </head>
      <body>
        <LocaleProvider>
          {children}
          <Analytics />
          <CookieBanner />
        </LocaleProvider>
      </body>
    </html>
  );
}
