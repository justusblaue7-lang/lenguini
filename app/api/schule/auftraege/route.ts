import { route, json, fehler, koerper, lehrkraftAus } from "@/lib/schule/server/http";
import { anlegen, auftraegeVon } from "@/lib/schule/server/auftraege";
import { alleSchueler } from "@/lib/schule/server/abgaben";
import { loeschtAm } from "@/lib/schule/typen";

/** Eigene Aufträge mit Überblick: Teilnehmende, offene Abgaben */
export const GET = route(async (req) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const liste = await Promise.all(
    (await auftraegeVon(lk)).map(async (a) => {
      const s = await alleSchueler(a);
      const neu = s.reduce((n, x) => n + Object.values(x.aufgaben).filter((t) => t.status === "submitted").length, 0);
      return { id: a.id, code: a.code, titel: a.titel, klasse: a.klasse, raum: a.raum, sprache: a.sprache, aufgaben: a.aufgaben.length, dateien: a.dateien.length, offen: a.offen, bis: a.bis, geaendert: a.geaendert, schueler: s.length, neu, loeschtAm: loeschtAm(a) };
    }),
  );
  return json({ liste });
});

export const POST = route(async (req) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await anlegen(lk, await koerper(req, 256 * 1024));
  return json({ auftrag: a }, 201);
});
