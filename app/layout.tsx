import type { Metadata } from "next";
import Script from "next/script";
import { LocaleProvider } from "@/lib/i18n";
import { MOTION_INIT_SCRIPT } from "@/lib/motion-init";
import "./globals.css";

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

// Google-Tag (Google Analytics 4). Steht im Root-Layout und damit genau einmal auf jeder Seite;
// next/script lädt es nach der Hydration und nur ein einziges Mal, auch bei Seitenwechseln.
// Nur im Produktivbuild, damit lokale Entwicklung und Tests keine Besuche in die Statistik schreiben.
const GA_MEASUREMENT_ID = "G-YP7ZYQQ86H";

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
        <LocaleProvider>{children}</LocaleProvider>
        {process.env.NODE_ENV === "production" && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} strategy="afterInteractive" />
            <Script id="google-analytics" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
