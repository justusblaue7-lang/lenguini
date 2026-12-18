/**
 * Drosselung gegen Ausprobieren (Passwörter, Codes) und Überlastung. Nur im Arbeitsspeicher;
 * IP-Adressen gehen nur als gesalzener Hash ein (Salz neu bei jedem Start) und verfallen mit dem
 * Zeitfenster – gespeichert wird davon nichts.
 */
import { createHash, randomBytes } from "node:crypto";

// prozessweit (Route Handler können eigene Modulkopien haben)
const G = globalThis as unknown as { __lenguiniDrossel?: { salz: string; eimer: Map<string, { n: number; bis: number }>; uhr: boolean } };
const D = (G.__lenguiniDrossel ??= { salz: randomBytes(16).toString("hex"), eimer: new Map(), uhr: false });
const salz = D.salz;
const eimer = D.eimer;

/** Abgelaufene Zähler verwerfen – alle fünf Minuten, auch wenn gerade niemand anfragt */
export function verwerfeAbgelaufene(jetzt = Date.now()) {
  for (const [k, v] of eimer) if (v.bis < jetzt) eimer.delete(k);
}
if (!D.uhr) {
  D.uhr = true;
  setInterval(() => verwerfeAbgelaufene(), 5 * 60 * 1000).unref();
}

export const ipSchluessel = (ip: string) => createHash("sha256").update(salz + ip).digest("hex").slice(0, 24);

/** true = erlaubt. `max` Versuche je `fensterMs` und Schlüssel. */
export function drossel(schluessel: string, max: number, fensterMs: number): boolean {
  const jetzt = Date.now();
  if (eimer.size > 20000) verwerfeAbgelaufene(jetzt);
  const e = eimer.get(schluessel);
  if (!e || e.bis < jetzt) {
    eimer.set(schluessel, { n: 1, bis: jetzt + fensterMs });
    return true;
  }
  e.n++;
  return e.n <= max;
}

/** Nur nachsehen, ob das Limit erreicht ist (zählt nicht mit) – für „nur Fehlversuche zählen“ */
export function ueberLimit(schluessel: string, max: number): boolean {
  const e = eimer.get(schluessel);
  return !!e && e.bis >= Date.now() && e.n >= max;
}

/** Zähler zurücksetzen (z. B. nach erfolgreicher Anmeldung) */
export function freigeben(schluessel: string) {
  eimer.delete(schluessel);
}

/** nur für Tests */
export function allesFreigeben() {
  eimer.clear();
}
