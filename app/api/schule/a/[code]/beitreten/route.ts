import { route, json, fehler, koerper, erlaubt, fehlversuch, setzeSchuelerCookie, zuVieleFehler } from "@/lib/schule/server/http";
import { auftragZumCode } from "@/lib/schule/server/auftraege";
import { beitreten, ichStand, weiterarbeiten } from "@/lib/schule/server/abgaben";
import { codeNormal } from "@/lib/schule/typen";

/** Mit Namen beitreten oder mit dem Weiterarbeiten-Code auf einem weiteren Gerät anmelden */
export const POST = route<{ code: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr).");
  const b = await koerper(req);
  const geteilt = b.geteilt === true;
  if (b.weiter !== undefined) {
    // nur falsche Codes zählen – eine ganze Klasse teilt sich oft eine IP-Adresse (31¹⁰ Codes)
    if (zuVieleFehler(req, "weiter", 100)) return fehler(429, "Zu viele falsche Codes. Bitte in 10 Minuten erneut versuchen.");
    const r = await weiterarbeiten(a, b.weiter, geteilt);
    if (!r) {
      fehlversuch(req, "weiter", 10 * 60 * 1000);
      return fehler(400, "Dieser Code passt nicht. Prüfe ihn oder frag deine Lehrkraft.", "weiter");
    }
    const res = json({ ich: ichStand(r.schueler) });
    setzeSchuelerCookie(res, req, a.code, r.cookie, geteilt);
    return res;
  }
  if (!erlaubt(req, "beitreten", 400, 10 * 60 * 1000)) return fehler(429, "Gerade melden sich sehr viele an. Bitte gleich noch einmal versuchen.");
  if (!a.offen) return fehler(403, "Deine Lehrkraft hat diesen Auftrag geschlossen.");
  const r = await beitreten(a, b.name, geteilt);
  const res = json({ ich: ichStand(r.schueler), weiter: r.weiter }, 201);
  setzeSchuelerCookie(res, req, a.code, r.cookie, geteilt);
  return res;
});
