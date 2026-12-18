/**
 * Geteilte Geräte (Schul-iPads, Laptopwagen): Was der Raum im Browser speichert – Fortschritt,
 * Whiteboards, Modelle, Markierungen, Wortkarten –, liegt im Schulserver je Auftrag und Person
 * unter eigenem Schlüssel. So sieht die nächste Person auf demselben Gerät nichts davon, und
 * „Abmelden“ löscht genau diese Daten. Betroffen sind nur die Schlüssel der Situation Rooms.
 */

const BETROFFEN = (k: string) => (k.startsWith("lenguini-situation-rooms") || k.startsWith("lenguini-sr-") || k.startsWith("sr-")) && !k.startsWith("sr-speed-");

type Zustand = { praefix: string | null };
const W = () => window as unknown as { __lenguiniSpeicher?: Zustand };

/**
 * Speicher dieser Person zuordnen. Muss laufen, bevor der Raum etwas liest. Liefert true, wenn auf
 * dieser Seite schon eine andere Person aktiv war – dann neu laden (die Raumdaten im Arbeitsspeicher
 * gehören sonst noch der anderen Person).
 */
export function speicherTrennen(code: string, sid: string): boolean {
  const praefix = `schule:${code}:${sid}:`;
  const w = W();
  if (w.__lenguiniSpeicher) {
    const andere = w.__lenguiniSpeicher.praefix !== null && w.__lenguiniSpeicher.praefix !== praefix;
    w.__lenguiniSpeicher.praefix = praefix;
    return andere;
  }
  const zustand: Zustand = { praefix };
  w.__lenguiniSpeicher = zustand;
  const P = Storage.prototype;
  const get = P.getItem;
  const set = P.setItem;
  const rem = P.removeItem;
  const lokal = (s: Storage) => {
    try {
      return s === window.localStorage;
    } catch {
      return false;
    }
  };
  const k = (s: Storage, key: string) => (zustand.praefix && lokal(s) && BETROFFEN(key) ? zustand.praefix + key : key);
  P.getItem = function (this: Storage, key: string) {
    return get.call(this, k(this, String(key)));
  };
  P.setItem = function (this: Storage, key: string, v: string) {
    return set.call(this, k(this, String(key)), v);
  };
  P.removeItem = function (this: Storage, key: string) {
    return rem.call(this, k(this, String(key)));
  };
  return false;
}

/** Alles löschen, was diese Person in diesem Auftrag auf dem Gerät gespeichert hat */
export function speicherLoeschen(code: string, sid: string) {
  try {
    const praefix = `schule:${code}:${sid}:`;
    const weg: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(praefix)) weg.push(key);
    }
    // die Schlüssel beginnen mit „schule:“ – removeItem reicht sie unverändert durch
    for (const key of weg) localStorage.removeItem(key);
  } catch {
    // ohne Speicher
  }
}
