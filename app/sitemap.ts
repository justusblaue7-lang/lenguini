import type { MetadataRoute } from "next";
import { SCHULE } from "@/lib/schule/typen";
import { SITE_URL } from "@/lib/seo";
import { lehrkraefteSichtbar } from "@/lib/startseite";

const BASE_URL = SITE_URL;

export default function sitemap(): MetadataRoute.Sitemap {
  if (SCHULE) return [];
  const now = new Date();

  return [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...(lehrkraefteSichtbar
      ? [
          {
            url: `${BASE_URL}/bildungsinstitutionen`,
            lastModified: now,
            changeFrequency: "weekly" as const,
            priority: 0.9,
          },
        ]
      : []),
    {
      url: `${BASE_URL}/impressum`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/datenschutz`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/agb`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/widerruf`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
