import { route, json, fehler, koerper, lehrkraftAus } from "@/lib/schule/server/http";
import { eigenerAuftrag } from "@/lib/schule/server/auftraege";
import { neuerWeiterCode, rueckmelden, schueler, schuelerLoeschen } from "@/lib/schule/server/abgaben";

/** Rückmeldung zu einer Aufgabe: bestanden oder überarbeiten, mit Kommentar */
export const PATCH = route<{ id: string; schueler: string }>(async (req, p) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await eigenerAuftrag(lk, p.id);
  if (!a || !(await schueler(a, p.schueler))) return fehler(404, "Nicht gefunden");
  const b = await koerper(req);
  const x = await rueckmelden(a, p.schueler, String(b.aufgabe ?? ""), { status: b.status, text: b.text });
  return json({ aufgaben: Object.fromEntries(Object.entries(x.aufgaben).map(([tid, st]) => [tid, { status: st.status, abgabe: st.abgabe, rueckmeldung: st.rueckmeldung }])) });
});

/** Neuer Weiterarbeiten-Code (falls vergessen) – wird nur dieses eine Mal angezeigt */
export const POST = route<{ id: string; schueler: string }>(async (req, p) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await eigenerAuftrag(lk, p.id);
  if (!a || !(await schueler(a, p.schueler))) return fehler(404, "Nicht gefunden");
  return json({ weiter: await neuerWeiterCode(a, p.schueler) });
});

/** Alle Daten dieser lernenden Person löschen */
export const DELETE = route<{ id: string; schueler: string }>(async (req, p) => {
  const lk = await lehrkraftAus(req);
  if (!lk) return fehler(401, "Nicht angemeldet");
  const a = await eigenerAuftrag(lk, p.id);
  if (!a) return fehler(404, "Nicht gefunden");
  await schuelerLoeschen(a, p.schueler);
  return json({ ok: true });
});
