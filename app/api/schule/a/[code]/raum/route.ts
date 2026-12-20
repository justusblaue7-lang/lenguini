import { route, json, fehler, istAnderePerson, koerper, schuelerAus } from "@/lib/schule/server/http";
import { auftragZumCode } from "@/lib/schule/server/auftraege";
import { raumteil, raumteilSpeichern } from "@/lib/schule/server/abgaben";
import { drossel } from "@/lib/schule/server/drosseln";
import { codeNormal } from "@/lib/schule/typen";

// Raumstand einer lernenden Person: Modell, Markierungen im Material, Wortkarten, freie Notizen. Nur
// sie selbst bekommt ihn zu sehen. Wie bei den Aufgaben nennt der Tab mit `person`, für wen er spricht.
const ANDERE = "Auf diesem Gerät ist inzwischen jemand anderes angemeldet.";

/** Einen Teil holen (`?teil=`), um auf einem anderen Gerät weiterzuarbeiten */
export const GET = route<{ code: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr).");
  const x = await schuelerAus(req, a);
  if (!x) return fehler(401, "Nicht angemeldet");
  if (istAnderePerson(x, req.nextUrl.searchParams.get("person"))) return fehler(401, ANDERE);
  return json(await raumteil(a, x, req.nextUrl.searchParams.get("teil")));
});

/** Einen Teil speichern */
export const PUT = route<{ code: string }>(async (req, p) => {
  const a = await auftragZumCode(codeNormal(p.code));
  if (!a) return fehler(404, "Diesen Auftrag gibt es nicht (mehr).");
  const x = await schuelerAus(req, a);
  if (!x) return fehler(401, "Nicht angemeldet");
  if (!drossel(`raum:${a.id}:${x.id}`, 600, 10 * 60 * 1000)) return fehler(429, "Zu viele Speichervorgänge. Bitte kurz warten.");
  const b = await koerper(req, 5 * 1024 * 1024);
  if (istAnderePerson(x, b.person)) return fehler(401, ANDERE);
  return json({ version: await raumteilSpeichern(a, x.id, { teil: b.teil, inhalt: b.inhalt, basis: b.basis, linie: b.linie }) });
});
