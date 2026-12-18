import { route, json, fehler, koerper, lehrkraftAus } from "@/lib/schule/server/http";
import { aendern, eigenerAuftrag, loeschen } from "@/lib/schule/server/auftraege";

export const GET = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await eigenerAuftrag(lk, id);
  return a ? json({ auftrag: a }) : fehler(404, "Auftrag nicht gefunden");
});

export const PUT = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  return json({ auftrag: await aendern(lk, id, await koerper(req, 256 * 1024)) });
});

/** Auftrag mit Material und allen Abgaben löschen */
export const DELETE = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  await loeschen(lk, id);
  return json({ ok: true });
});
