import { route, json, fehler, lehrkraftAus } from "@/lib/schule/server/http";
import { eigenerAuftrag } from "@/lib/schule/server/auftraege";
import { alleAbgabenLoeschen, alleSchueler } from "@/lib/schule/server/abgaben";

/** Abgaben aller Lernenden – nur Abgegebenes, keine Entwürfe */
export const GET = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await eigenerAuftrag(lk, id);
  if (!a) return fehler(404, "Auftrag nicht gefunden");
  const liste = (await alleSchueler(a)).map((x) => ({
    id: x.id,
    name: x.name,
    erstellt: x.erstellt,
    aktiv: x.aktiv,
    aufgaben: Object.fromEntries(Object.entries(x.aufgaben).map(([tid, st]) => [tid, { status: st.status, abgabe: st.abgabe, rueckmeldung: st.rueckmeldung, arbeitet: !!st.entwurf && st.status !== "approved" }])),
  }));
  return json({ liste });
});

/** Alle Abgaben dieses Auftrags löschen (Auftrag und Material bleiben) */
export const DELETE = route<{ id: string }>(async (req, { id }) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await eigenerAuftrag(lk, id);
  if (!a) return fehler(404, "Auftrag nicht gefunden");
  await alleAbgabenLoeschen(a);
  return json({ ok: true });
});
