import { type NextRequest } from "next/server";
import { route, json, fehler, koerper, erlaubt, setzeLehrkraftCookie } from "@/lib/schule/server/http";
import { einladungGueltig, oeffentlich, registrieren } from "@/lib/schule/server/konten";

export const GET = route(async (req: NextRequest) => {
  if (!erlaubt(req, "einladung", 60, 15 * 60 * 1000)) return fehler(429, "Zu viele Versuche");
  return json({ gueltig: await einladungGueltig(req.nextUrl.searchParams.get("einladung")) });
});

/** Konto mit Einladung anlegen */
export const POST = route(async (req) => {
  if (!erlaubt(req, "registrieren", 20, 15 * 60 * 1000)) return fehler(429, "Zu viele Versuche. Bitte später erneut versuchen.");
  const b = await koerper(req);
  const { lk, sitzung } = await registrieren({ einladung: b.einladung, name: b.name, login: b.login, passwort: b.passwort });
  const res = json({ lehrkraft: oeffentlich(lk) });
  setzeLehrkraftCookie(res, req, sitzung.schluessel, sitzung.maxAge);
  return res;
});
