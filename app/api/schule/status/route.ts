import { route, json, lehrkraftAus, oeffentlicheAdresse } from "@/lib/schule/server/http";
import { brauchtEinrichtung, einrichtungsCode, oeffentlich, schulInfo } from "@/lib/schule/server/konten";

/** Zustand des Servers: eingerichtet? angemeldet? (ohne personenbezogene Daten anderer) */
export const GET = route(async (req) => {
  const einrichtung = await brauchtEinrichtung();
  if (einrichtung) await einrichtungsCode();
  const lk = einrichtung ? null : await lehrkraftAus(req);
  const s = await schulInfo();
  // Name der Schule und Datenschutz-Kontakt sind öffentlich (Datenschutzhinweise), ebenso die
  // Adresse des Servers für Links und QR-Codes
  return json({ einrichtung, schule: s?.name ?? null, kontakt: s?.kontakt ?? null, adresse: oeffentlicheAdresse(), lehrkraft: lk ? oeffentlich(lk) : null });
});
