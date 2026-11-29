import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // 90 für die detailreichen Bilder (Situation Rooms, Lerntechnik-Icons): Tuschelinien und
    // Schrift bleiben gestochen scharf; alles andere bleibt beim Standard 75.
    qualities: [75, 90],
  },
};

export default nextConfig;
