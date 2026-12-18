import { route, json, fehler, lehrkraftAus } from "@/lib/schule/server/http";
import { neuerCode } from "@/lib/schule/server/auftraege";

/** Neuer Link (der alte führt danach ins Leere) – z. B. wenn der Link in falsche Hände geraten ist */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  return json({ auftrag: await neuerCode(lk, id) });
});
