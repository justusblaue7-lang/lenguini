/**
 * Ungespeichertes beim Verlassen: Links in der App und „Abmelden“ fragen hier nach. (Beim Schließen
 * des Tabs fragt der Browser selbst – das regeln die Seiten mit „beforeunload“.)
 */

interface Waechter {
  /** Speichern geht gerade nicht (keine Verbindung, Konflikt, ungültig) */
  haengt: boolean;
  sichern: () => Promise<boolean>;
}
const wachen = new Set<Waechter>();

/** Ungespeichertes anmelden; Rückgabe meldet es wieder ab */
export function bewache(w: Waechter) {
  wachen.add(w);
  return () => {
    wachen.delete(w);
  };
}

const FRAGE = "Ihre letzten Änderungen sind noch nicht gespeichert und gehen verloren. Trotzdem verlassen?";

/** vor einem Link in der App */
export function darfVerlassen(): boolean {
  return ![...wachen].some((w) => w.haengt) || window.confirm(FRAGE);
}

/** vor dem Abmelden: erst speichern, sonst nachfragen */
export async function vorDemAbmelden(): Promise<boolean> {
  for (const w of [...wachen]) if (!(await w.sichern())) return window.confirm(FRAGE);
  return true;
}
