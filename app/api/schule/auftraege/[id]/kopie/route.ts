import { route, json, fehler, lehrkraftAus } from "@/lib/schule/server/http";
import { kopieren } from "@/lib/schule/server/auftraege";

/** Auftrag mit Aufgaben, Einstellungen und Material kopieren – ohne Abgaben, mit neuem Link */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  return json({ auftrag: await kopieren(lk, id) }, 201);
});
