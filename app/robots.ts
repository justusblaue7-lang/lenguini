import type { MetadataRoute } from "next";
import { SCHULE } from "@/lib/schule/typen";

export default function robots(): MetadataRoute.Robots {
  // Schulserver: nichts davon gehört in Suchmaschinen
  if (SCHULE) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: "https://lenguini.com/sitemap.xml",
  };
}
