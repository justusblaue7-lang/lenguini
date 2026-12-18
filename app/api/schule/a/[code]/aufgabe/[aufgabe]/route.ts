import { route, json, fehler, koerper, schuelerAus } from "@/lib/schule/server/http";
import { auftragZumCode } from "@/lib/schule/server/auftraege";
import { boardVon, ichStand, speichern } from "@/lib/schule/server/abgaben";
import { drossel } from "@/lib/schule/server/drosseln";
import { codeNormal } from "@/lib/schule/typen";

/** Whiteboard-Entwurf dieser Aufgabe (zum Weiterarbeiten auf einem anderen Gerät) */
export const GET = route<{ code: string; aufgabe: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr).");
  const x = await schuelerAus(req, a);
  if (!x) return fehler(401, "Nicht angemeldet");
  return json({ board: boardVon(x, p.aufgabe) });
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
  const y = await speichern(a, x.id, p.aufgabe, { text: b.text, board: b.board, modell: b.modell, bild: b.bild, abgeben: b.abgeben });
  return json({ ich: ichStand(y) });
});
