import { route, json, fehler, koerper, fehlversuch, setzeLehrkraftCookie, zuVieleFehler } from "@/lib/schule/server/http";
import { anmelden, oeffentlich } from "@/lib/schule/server/konten";
import { drossel, freigeben, ueberLimit } from "@/lib/schule/server/drosseln";

const FENSTER = 15 * 60 * 1000;

export const POST = route(async (req) => {
  const b = await koerper(req);
  const login = typeof b.login === "string" ? b.login.trim().toLowerCase().slice(0, 40) : "";
  // Fehlversuche je Gerät und je Konto (das Konto-Limit hilft auch gegen wechselnde Adressen)
  if (zuVieleFehler(req, "anmelden", 30) || ueberLimit(`anmelden-konto:${login}`, 10)) {
    return fehler(429, "Zu viele Versuche. Bitte in 15 Minuten erneut versuchen.");
  }
  const r = await anmelden(login, b.passwort, b.bleiben === true);
  if (!r) {
    fehlversuch(req, "anmelden", FENSTER);
    drossel(`anmelden-konto:${login}`, Number.MAX_SAFE_INTEGER, FENSTER);
    await new Promise((ok) => setTimeout(ok, 400));
    return fehler(401, "Benutzername oder Passwort stimmen nicht.");
  }
  freigeben(`anmelden-konto:${login}`);
  const res = json({ lehrkraft: oeffentlich(r.lk) });
  setzeLehrkraftCookie(res, req, r.sitzung.schluessel, r.sitzung.maxAge);
  return res;
});
