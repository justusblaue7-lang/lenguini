import { route, json, fehler, koerper, lehrkraftAus } from "@/lib/schule/server/http";
import { vorlageSetzen } from "@/lib/schule/server/auftraege";
import { GRENZEN } from "@/lib/schule/typen";

/** Vorlage aus dem Projekttool: Whiteboard einer Aufgabe oder Recall (lib/schule/vorlage.ts) */
export const PUT = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await vorlageSetzen(lk, id, await koerper(req, GRENZEN.vorlageBoard * 2));
  return json({ vorlage: a.vorlage ?? null });
});
