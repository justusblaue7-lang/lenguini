import { route, json, fehler, loescheCookie, schuelerAus, schuelerCookie } from "@/lib/schule/server/http";
import { auftragZumCode } from "@/lib/schule/server/auftraege";
import { abmelden, ichStand, schuelerLoeschen } from "@/lib/schule/server/abgaben";
import { codeNormal } from "@/lib/schule/typen";

/** Eigener Stand (Status, Entwürfe ohne Whiteboard, Rückmeldungen) */
export const GET = route<{ code: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr).");
  const x = await schuelerAus(req, a);
  return x ? json({ ich: ichStand(x) }) : fehler(401, "Nicht angemeldet");
});

/** Abmelden (nur dieses Gerät) */
export const POST = route<{ code: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr).");
  const x = await schuelerAus(req, a);
  const wert = req.cookies.get(schuelerCookie(a.code))?.value;
  if (x && wert) await abmelden(a, x, wert);
  const res = json({ ok: true });
  loescheCookie(res, schuelerCookie(a.code));
  return res;
});

/** Alles über mich in diesem Auftrag löschen (Recht auf Löschung) */
export const DELETE = route<{ code: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr).");
  const x = await schuelerAus(req, a);
  if (!x) return fehler(401, "Nicht angemeldet");
  await schuelerLoeschen(a, x.id);
  const res = json({ ok: true });
  loescheCookie(res, schuelerCookie(a.code));
  return res;
});
