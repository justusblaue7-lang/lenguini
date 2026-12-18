import { route, fehler, lehrkraftAus } from "@/lib/schule/server/http";
import { eigenerAuftrag } from "@/lib/schule/server/auftraege";
import { bildAntwort } from "@/lib/schule/server/abgaben";

/** Bild des abgegebenen Whiteboards */
export const GET = route<{ id: string; schueler: string; aufgabe: string }>(async (req, p) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await eigenerAuftrag(lk, p.id);
  const r = a ? await bildAntwort(a, p.schueler, p.aufgabe) : null;
  return r ?? fehler(404, "Nicht gefunden");
});
