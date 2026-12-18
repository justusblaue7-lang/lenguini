import { route, json, fehler, lehrkraftAus } from "@/lib/schule/server/http";
import { einladen, lehrkraefte, oeffentlich } from "@/lib/schule/server/konten";

/** Konten der Schule (nur Verwaltung) */
export const GET = route(async (req) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  if (!lk.admin) return fehler(403, "Nur für die Verwaltung");
  return json({ liste: (await lehrkraefte()).map(oeffentlich) });
});

/** Einladung erzeugen: Link für eine Kollegin oder einen Kollegen (7 Tage, einmal gültig) */
export const POST = route(async (req) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const s = await einladen(lk);
  return json({ einladung: s });
});
