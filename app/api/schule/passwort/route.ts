import { type NextRequest } from "next/server";
import { route, json, fehler, koerper, erlaubt, setzeLehrkraftCookie } from "@/lib/schule/server/http";
import { oeffentlich, passwortLinkInfo, passwortSetzen } from "@/lib/schule/server/konten";

/** Link zum Zurücksetzen prüfen: für welches Konto? */
export const GET = route(async (req: NextRequest) => {
  if (!erlaubt(req, "passwort-link", 60, 15 * 60 * 1000)) return fehler(429, "Zu viele Versuche");
  const info = await passwortLinkInfo(req.nextUrl.searchParams.get("link"));
  return json(info ? { gueltig: true, ...info } : { gueltig: false });
});

/** Neues Passwort mit dem Link der Verwaltung setzen */
export const POST = route(async (req) => {
  if (!erlaubt(req, "passwort-setzen", 20, 15 * 60 * 1000)) return fehler(429, "Zu viele Versuche. Bitte später erneut versuchen.");
  const b = await koerper(req);
  const { lk, sitzung } = await passwortSetzen({ link: b.link, passwort: b.passwort });
  const res = json({ lehrkraft: oeffentlich(lk) });
  setzeLehrkraftCookie(res, req, sitzung.schluessel, sitzung.maxAge);
  return res;
});
