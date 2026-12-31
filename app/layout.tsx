import type { Metadata, Viewport } from "next";
import { Analytics } from "@/components/Analytics";
import { CookieBanner } from "@/components/CookieBanner";
import { LocaleProvider } from "@/lib/i18n";
import { MOTION_INIT_SCRIPT } from "@/lib/motion-init";
import { SCROLL_INIT_SCRIPT } from "@/lib/scroll-init";
import { ALT_BROWSER_SCRIPT } from "@/lib/schule/alt-browser";
import { SCHULE } from "@/lib/schule/typen";
import { SITE_URL, STRUKTURDATEN } from "@/lib/seo";
import "./globals.css";

/**
 * Echte Gerätebreite: Handys und Tablets zeigen ihre eigenen, gut lesbaren Layouts; ab 1200 px
 * skaliert globals.css die Desktop-Komposition stufenlos mit dem Fenster (lib/fluid.ts).
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

/** Schulserver: eigener Titel, keine Verweise auf lenguini.com, nicht in Suchmaschinen */
const SCHUL_METADATA: Metadata = {
  title: { default: "Lenguini Situation Rooms", template: "%s | Lenguini" },
  description: "Situation Rooms für den Sprachunterricht – auf dem Server der Schule.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const metadata: Metadata = SCHULE ? SCHUL_METADATA : {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Lenguini – Sprachnachhilfe, wissenschaftlich fundiert",
    template: "%s | Lenguini",
  },
  description:
    "1:1 Sprachnachhilfe für Deutsch, Englisch, Spanisch und Französisch – projektbasiert in begehbaren Situation Rooms, mit Active Recall und der Feynman-Technik. Kostenlose Probestunde.",
  keywords: [
    "Sprachnachhilfe",
    "Nachhilfe",
    "Sprachenlernen",
    "Deutsch Nachhilfe",
    "Englisch Nachhilfe",
    "Spanisch Nachhilfe",
    "Französisch Nachhilfe",
    "Online Sprachunterricht",
    "Situation Rooms",
    "Sprachunterricht Schule",
  ],
  authors: [{ name: "Justus Blaue" }],
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: SITE_URL,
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
    canonical: SITE_URL,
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
        <script dangerouslySetInnerHTML={{ __html: SCROLL_INIT_SCRIPT }} />
        {SCHULE && <script dangerouslySetInnerHTML={{ __html: ALT_BROWSER_SCRIPT }} />}
      </head>
      <body>
        {/* schema.org: wer hinter der Seite steht (nur lenguini.com) */}
        {!SCHULE && (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUKTURDATEN).replace(/</g, "\\u003c") }} />
        )}
        <LocaleProvider>
          {children}
          {/* Schulserver: keine Statistik, also auch kein Einwilligungsbanner */}
          {!SCHULE && <Analytics />}
          {!SCHULE && <CookieBanner />}
        </LocaleProvider>
      </body>
    </html>
  );
}
