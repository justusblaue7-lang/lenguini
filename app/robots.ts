import type { MetadataRoute } from "next";
import { SCHULE } from "@/lib/schule/typen";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Schulserver: nichts davon gehört in Suchmaschinen
  if (SCHULE) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    // /api liefert nur Daten; die Test-Server-Seiten (/lehrkraft, /a) tragen selbst noindex
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
