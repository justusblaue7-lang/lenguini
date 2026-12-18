import { route, json, fehler, koerper, lehrkraftAus, setzeLehrkraftCookie } from "@/lib/schule/server/http";
import { lehrkraft, oeffentlich, profilAendern, schulInfo, schulInfoAendern } from "@/lib/schule/server/konten";

/** Eigenes Konto (und für die Verwaltung: Angaben der Schule) */
export const GET = route(async (req) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const s = await schulInfo();
  return json({ lehrkraft: oeffentlich(lk), schule: s ? { name: s.name, kontakt: s.kontakt } : null });
});

export const PATCH = route(async (req) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const b = await koerper(req);
  if (b.schule !== undefined || b.kontakt !== undefined) await schulInfoAendern(lk, { schule: b.schule, kontakt: b.kontakt });
  const neu = await profilAendern(lk, { name: b.name, alt: b.alt, neu: b.neu });
  const ich = await lehrkraft(lk.id);
  const s = await schulInfo();
  const res = json({ lehrkraft: ich ? oeffentlich(ich) : null, schule: s ? { name: s.name, kontakt: s.kontakt } : null });
  if (neu) setzeLehrkraftCookie(res, req, neu.schluessel, neu.maxAge);
  return res;
});
