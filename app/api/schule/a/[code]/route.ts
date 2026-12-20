import { route, json, fehler, fehlversuch, istGeteilt, lehrkraftAus, schuelerAus, zuVieleFehler } from "@/lib/schule/server/http";
import { auftragZumCode, oeffentlicheAnsicht } from "@/lib/schule/server/auftraege";
import { ichStand } from "@/lib/schule/server/abgaben";
import { codeNormal } from "@/lib/schule/typen";

/** Auftrag für Lernende (und Vorschau für die Lehrkraft, der er gehört) */
export const GET = route<{ code: string }>(async (req, p) => {
  // falsche Codes zählen (gegen Durchprobieren); richtige nicht. Großzügig: eine ganze Schule kann
  // sich eine IP-Adresse teilen, und bei 31⁸ möglichen Codes hilft Durchprobieren ohnehin nicht.
  if (zuVieleFehler(req, "code-falsch", 300)) return fehler(429, "Zu viele Versuche. Bitte später erneut versuchen.");
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) {
    fehlversuch(req, "code-falsch", 10 * 60 * 1000);
    return fehler(404, "Diesen Auftrag gibt es nicht (mehr). Prüfe den Link oder frag deine Lehrkraft.");
  }
  const lk = await lehrkraftAus(req);
  const ich = await schuelerAus(req, a);
  return json({ auftrag: await oeffentlicheAnsicht(a), ich: ich ? ichStand(ich) : null, geteilt: !!ich && istGeteilt(req, a, ich), vorschau: !!lk && lk.id === a.lk });
});
