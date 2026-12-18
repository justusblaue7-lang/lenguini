import { route, json, fehler, koerper, erlaubt, setzeLehrkraftCookie } from "@/lib/schule/server/http";
import { einrichten, oeffentlich } from "@/lib/schule/server/konten";

/** Ersteinrichtung: Schule und erstes Konto (Verwaltung) – nur mit dem Einrichtungscode */
export const POST = route(async (req) => {
  if (!erlaubt(req, "einrichtung", 10, 15 * 60 * 1000)) return fehler(429, "Zu viele Versuche. Bitte in 15 Minuten erneut versuchen.");
  const b = await koerper(req);
  const { lk, sitzung } = await einrichten({ code: b.code, schule: b.schule, kontakt: b.kontakt, name: b.name, login: b.login, passwort: b.passwort });
  const res = json({ lehrkraft: oeffentlich(lk) });
  setzeLehrkraftCookie(res, req, sitzung.schluessel, sitzung.maxAge);
  return res;
});
