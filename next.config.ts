import type { NextConfig } from "next";

/**
 * Schulserver-Build (NEXT_PUBLIC_LENGUINI_SCHULE=1): eigenständiger Node-Server (output
 * "standalone", für Docker), nichts von Dritten (Content-Security-Policy nur mit eigenen
 * Quellen), keine Referrer (Codes in Links bleiben auf dem Server), nicht in Suchmaschinen.
 * LENGUINI_DIST erlaubt einen eigenen Build-Ordner – so läuft der Schulserver neben lenguini.com.
 */
const SCHULE = process.env.NEXT_PUBLIC_LENGUINI_SCHULE === "1";
const PROD = process.env.NODE_ENV === "production";

const CSP = [
  "default-src 'self'",
  // Next.js setzt kleine Inline-Skripte; WebAssembly für die Physik der Werkbank
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "frame-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const SCHUL_HEADER = [
  ...(PROD ? [{ key: "Content-Security-Policy", value: CSP }] : []),
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Mikrofon nur für die eigene Seite: Sprachaufnahmen im Projektmodus bleiben im Browser
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  ...(SCHULE ? { output: "standalone" as const } : {}),
  ...(process.env.LENGUINI_DIST ? { distDir: process.env.LENGUINI_DIST } : {}),
  // Bücherregal von lenguini.com: PDFs liegen geschützt beim Server, nicht in public
  // (scripts/regale.mjs). Der Schulserver hat kein solches Regal – sein Material bringen die
  // Lehrkräfte mit –, also gehört davon nichts in seinen Build.
  ...(SCHULE
    ? { outputFileTracingExcludes: { "/*": ["./regal-build/**/*", "./Bücherregale/**/*", "./schule-daten/**/*", "./tests/**/*", "./.env*"] } }
    : { outputFileTracingIncludes: { "/api/regal/*": ["./regal-build/**/*"], "/api/regal/datei/*": ["./regal-build/**/*"] } }),
  images: {
    // 90 für die detailreichen Bilder (Situation Rooms, Lerntechnik-Icons): Tuschelinien und
    // Schrift bleiben gestochen scharf; alles andere bleibt beim Standard 75.
    qualities: [75, 90],
  },
  ...(SCHULE
    ? {
        poweredByHeader: false,
        async headers() {
          return [{ source: "/:path*", headers: SCHUL_HEADER }];
        },
      }
    : {
        // Die Lernwelten als eigene Seiten gibt es nicht mehr: alte Links führen zum Sprachangebot
        async redirects() {
          return ["/deutsch", "/englisch", "/spanisch", "/franzoesisch"].map((source) => ({ source, destination: "/#sprachen", permanent: false }));
        },
      }),
};

export default nextConfig;
