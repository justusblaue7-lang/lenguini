/**
 * Geteilte Geräte (Schul-iPads, Laptopwagen): Was der Raum im Browser speichert – Fortschritt,
 * Whiteboards, Modelle, Markierungen, Wortkarten –, liegt im Schulserver je Auftrag und Person
 * unter eigenem Schlüssel. So sieht die nächste Person auf demselben Gerät nichts davon, und
 * „Abmelden“ löscht genau diese Daten. Betroffen sind nur die Schlüssel der Situation Rooms.
 */

import { platzSchaffen } from "./abgleich";
import { aufnahmenLoeschenMit } from "../situation-rooms/aufnahmen";
import { GETEILT_RUHE, GETEILT_TAGE, TAG } from "./typen";

const BETROFFEN = (k: string) => (k.startsWith("lenguini-situation-rooms") || k.startsWith("lenguini-sr-") || k.startsWith("sr-")) && !k.startsWith("sr-speed-");

/** meldet, was der Raum in den Browser schreibt und was vorher dort stand; null = nichts (für den Abgleich mit dem Schulserver) */
export type Geschrieben = (key: string, wert: string | null, vorher: string | null) => void;
type Zustand = { praefix: string | null; geschrieben?: Geschrieben; gesperrt?: boolean };
const W = () => window as unknown as { __lenguiniSpeicher?: Zustand };

/**
 * Speicher dieser Person zuordnen. Muss laufen, bevor der Raum etwas liest. Liefert true, wenn auf
 * dieser Seite schon eine andere Person aktiv war – dann neu laden (die Raumdaten im Arbeitsspeicher
 * gehören sonst noch der anderen Person). `geschrieben` erfährt jede Änderung der Raumdaten.
 */
export function speicherTrennen(code: string, sid: string, geschrieben?: Geschrieben): boolean {
  const praefix = `schule:${code}:${sid}:`;
  const w = W();
  if (w.__lenguiniSpeicher) {
    const andere = w.__lenguiniSpeicher.praefix !== null && w.__lenguiniSpeicher.praefix !== praefix;
    w.__lenguiniSpeicher.praefix = praefix;
    w.__lenguiniSpeicher.geschrieben = geschrieben;
    w.__lenguiniSpeicher.gesperrt = false;
    return andere;
  }
  const zustand: Zustand = { praefix, geschrieben };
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
    const ziel = k(this, String(key));
    if (zustand.gesperrt && ziel !== String(key)) return;
    // nur Raumdaten dieser Person, und nur, wenn sich etwas ändert
    const vorher = ziel !== String(key) && zustand.geschrieben ? get.call(this, ziel) : undefined;
    try {
      set.call(this, ziel, v);
    } catch (e) {
      // voll: entbehrliche Whiteboards der anderen auf diesem Gerät löschen, dann noch einmal
      const [, c, s] = /^schule:([^:]+):([^:]+):/.exec(zustand.praefix ?? "") ?? [];
      if (!c || !lokal(this) || !platzSchaffen(c, s, this)) throw e;
      set.call(this, ziel, v);
    }
    if (vorher !== undefined && vorher !== String(v)) zustand.geschrieben?.(String(key), String(v), vorher);
  };
  P.removeItem = function (this: Storage, key: string) {
    const ziel = k(this, String(key));
    if (zustand.gesperrt && ziel !== String(key)) return;
    const vorher = ziel !== String(key) && zustand.geschrieben ? get.call(this, ziel) : null;
    rem.call(this, ziel);
    if (vorher !== null) zustand.geschrieben?.(String(key), null, vorher);
  };
  return false;
}

/**
 * Der offene Raum wird gleich geschlossen und sein Stand ist überholt (in einem anderen Tab ging es
 * weiter): Bis zum nächsten speicherTrennen() schreibt er nichts mehr.
 */
export function speicherSperren() {
  const z = W().__lenguiniSpeicher;
  if (z) z.gesperrt = true;
}

/** alle Einträge mit diesem Anfang löschen (sie beginnen mit „schule:“ – removeItem reicht sie unverändert durch), auch die Sprachaufnahmen */
function loescheAlle(praefix: string) {
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "");
  for (const key of keys) if (key.startsWith(praefix)) localStorage.removeItem(key);
  void aufnahmenLoeschenMit(praefix);
}

/** Alles löschen, was diese Person in diesem Auftrag auf dem Gerät gespeichert hat */
export function speicherLoeschen(code: string, sid: string) {
  try {
    loescheAlle(`schule:${code}:${sid}:`);
  } catch {
    // ohne Speicher
  }
}

/**
 * Löschfrist auch im Browser: Wer sich nicht abmeldet, dessen Daten lägen sonst für immer auf dem
 * Gerät. Merkt sich bei jeder Nutzung, bis wann die Daten dieser Person bleiben dürfen: so lange wie
 * auf dem Server, auf einem geteilten Gerät nur, bis die Anmeldung endet (siehe speicherAufraeumen).
 */
export function speicherVermerken(code: string, sid: string, tage: number, geteilt: boolean, jetzt = Date.now()) {
  try {
    const praefix = `schule:${code}:${sid}:`;
    localStorage.setItem(`${praefix}bis`, String(jetzt + (geteilt ? Math.min(tage, GETEILT_TAGE) : tage) * TAG));
    if (geteilt) localStorage.setItem(`${praefix}geteilt`, String(jetzt));
    else localStorage.removeItem(`${praefix}geteilt`);
  } catch {
    // ohne Speicher
  }
}

/** Liegt alles, was unter diesem Anfang im Browser steht, auch auf dem Schulserver? (abgleich.ts, raumstand.ts) */
function allesAufDemServer(praefix: string, keys: string[]): boolean {
  return keys.every((key) => {
    const art = key.startsWith(praefix) ? /^sr-schule-(text|board|raum)-/.exec(key.slice(praefix.length))?.[1] : undefined;
    if (!art) return true;
    try {
      const m = JSON.parse(localStorage.getItem(key) ?? "{}") as { ok?: boolean; dirty?: boolean; t?: number };
      return art === "text" ? m.ok !== false : art === "board" ? !m.dirty : !m.t;
    } catch {
      return true;
    }
  });
}

/**
 * Bei jedem Öffnen eines Auftrags: löschen, was auf diesem Gerät abgelaufen ist. Auf geteilten
 * Geräten holt das ein vergessenes Abmelden nach – nur was noch nicht auf dem Schulserver liegt,
 * bleibt noch ein paar Tage, damit die Person es mit ihrem Weiterarbeiten-Code retten kann.
 */
export function speicherAufraeumen(jetzt = Date.now()) {
  try {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "");
    for (const key of keys) {
      const [, praefix, art] = /^(schule:[^:]+:[^:]+:)(bis|geteilt)$/.exec(key) ?? [];
      if (!praefix) continue;
      const wert = Number(localStorage.getItem(key) ?? NaN);
      if (art === "bis" ? !(wert >= jetzt) : jetzt - wert > GETEILT_RUHE && allesAufDemServer(praefix, keys)) loescheAlle(praefix);
    }
  } catch {
    // ohne Speicher
  }
}
