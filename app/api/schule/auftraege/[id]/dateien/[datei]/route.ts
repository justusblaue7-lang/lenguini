import { route, json, fehler, lehrkraftAus } from "@/lib/schule/server/http";
import { dateiAntwort, dateiEntfernen, eigenerAuftrag } from "@/lib/schule/server/auftraege";

export const GET = route<{ id: string; datei: string }>(async (req, { id, datei }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await eigenerAuftrag(lk, id);
  const r = a ? await dateiAntwort(a, datei, req.nextUrl.searchParams.has("herunterladen")) : null;
  return r ?? fehler(404, "Datei nicht gefunden");
});

export const DELETE = route<{ id: string; datei: string }>(async (req, { id, datei }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  return json({ auftrag: await dateiEntfernen(lk, id, datei) });
});
