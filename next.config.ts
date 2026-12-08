import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bücherregal: PDFs liegen geschützt beim Server, nicht in public (scripts/regale.mjs)
  outputFileTracingIncludes: { "/api/regal/*": ["./regal-build/**/*"], "/api/regal/datei/*": ["./regal-build/**/*"] },
  images: {
    // 90 für die detailreichen Bilder (Situation Rooms, Lerntechnik-Icons): Tuschelinien und
    // Schrift bleiben gestochen scharf; alles andere bleibt beim Standard 75.
    qualities: [75, 90],
  },
};

export default nextConfig;
