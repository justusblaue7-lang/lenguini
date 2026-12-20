import { route, json, fehler, koerper, lehrkraftAus } from "@/lib/schule/server/http";
import { dateienOrdnen, dateiHinzufuegen, liesBegrenzt } from "@/lib/schule/server/auftraege";
import { drossel } from "@/lib/schule/server/drosseln";
import { GRENZEN } from "@/lib/schule/typen";

/** Material ins Bücherregal laden (PDF; Bilder wandelt der Browser vorher in PDF um) */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  if (!drossel(`hochladen:${lk.id}`, 120, 60 * 60 * 1000)) return fehler(429, "Zu viele Dateien in kurzer Zeit.");
  if (Number(req.headers.get("content-length") ?? 0) > GRENZEN.datei) return fehler(413, "Die Datei ist zu groß (höchstens 20 MB).");
  let name = "Material.pdf";
  try {
    name = decodeURIComponent(req.headers.get("x-dateiname") ?? name);
  } catch {
    /* Standardname */
  }
  const inhalt = await liesBegrenzt(req.body, GRENZEN.datei);
  return json({ auftrag: await dateiHinzufuegen(lk, id, name, inhalt) }, 201);
});

/** Reihenfolge und Namen des Materials */
export const PUT = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  return json({ auftrag: await dateienOrdnen(lk, id, (await koerper(req)).dateien) });
});
