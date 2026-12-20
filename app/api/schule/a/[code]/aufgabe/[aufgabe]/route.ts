import { route, json, fehler, istAnderePerson, koerper, schuelerAus } from "@/lib/schule/server/http";
import { auftragZumCode } from "@/lib/schule/server/auftraege";
import { boardVon, ichStand, speichern } from "@/lib/schule/server/abgaben";
import { drossel } from "@/lib/schule/server/drosseln";
import { codeNormal } from "@/lib/schule/typen";

/**
 * Geteiltes Gerät, zwei Tabs: Hat sich inzwischen jemand anderes angemeldet, darf der alte Tab nicht
 * unter dessen Namen weiterspeichern oder dessen Whiteboard laden.
 */
const ANDERE = "Auf diesem Gerät ist inzwischen jemand anderes angemeldet.";

/** Whiteboard-Entwurf dieser Aufgabe (zum Weiterarbeiten auf einem anderen Gerät) */
export const GET = route<{ code: string; aufgabe: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr).");
  const x = await schuelerAus(req, a);
  if (!x) return fehler(401, "Nicht angemeldet");
  if (istAnderePerson(x, req.nextUrl.searchParams.get("person"))) return fehler(401, ANDERE);
  return json(boardVon(x, p.aufgabe));
});

/** Entwurf speichern oder abgeben */
export const PUT = route<{ code: string; aufgabe: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr).");
  const x = await schuelerAus(req, a);
  if (!x) return fehler(401, "Nicht angemeldet");
  // automatisches Speichern beim Schreiben: im Mittel höchstens einmal je Sekunde
  if (!drossel(`speichern:${a.id}:${x.id}`, 600, 10 * 60 * 1000)) return fehler(429, "Zu viele Speichervorgänge. Bitte kurz warten.");
  const b = await koerper(req, 8 * 1024 * 1024);
  if (istAnderePerson(x, b.person)) return fehler(401, ANDERE);
  const y = await speichern(a, x.id, p.aufgabe, { text: b.text, board: b.board, modell: b.modell, bild: b.bild, abgeben: b.abgeben, basis: b.basis });
  return json({ ich: ichStand(y) });
});
