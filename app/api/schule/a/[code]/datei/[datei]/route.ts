import { route, fehler, lehrkraftAus, schuelerAus } from "@/lib/schule/server/http";
import { auftragZumCode, dateiAntwort } from "@/lib/schule/server/auftraege";
import { codeNormal } from "@/lib/schule/typen";

/** Material aus dem Bücherregal – für angemeldete Lernende und die Lehrkraft des Auftrags */
export const GET = route<{ code: string; datei: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Nicht gefunden");
  const lk = await lehrkraftAus(req);
  if (!(lk && lk.id === a.lk) && !(await schuelerAus(req, a))) return fehler(401, "Nicht angemeldet");
  return (await dateiAntwort(a, p.datei, req.nextUrl.searchParams.has("herunterladen"))) ?? fehler(404, "Datei nicht gefunden");
});
