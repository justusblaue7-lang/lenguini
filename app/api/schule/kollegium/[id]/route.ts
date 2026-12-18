import { route, json, fehler, lehrkraftAus } from "@/lib/schule/server/http";
import { entfernen, passwortLink } from "@/lib/schule/server/konten";
import { alleLoeschen } from "@/lib/schule/server/auftraege";

/** Link zum Zurücksetzen des Passworts (nur Verwaltung; 3 Tage, einmal gültig) */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  if (!lk.admin) return fehler(403, "Nur für die Verwaltung");
  return json({ link: await passwortLink(lk, id) });
});

/** Konto entfernen – mit allen Aufträgen, Materialien und Abgaben dieser Lehrkraft */
export const DELETE = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  if (!lk.admin) return fehler(403, "Nur für die Verwaltung");
  if (id === lk.id) return fehler(400, "Das eigene Konto kann hier nicht entfernt werden.");
  await entfernen(lk, id);
  await alleLoeschen(id);
  return json({ ok: true });
});
