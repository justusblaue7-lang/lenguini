/**
 * Sprachaufnahmen im Projektmodus („Sprechen“): bleiben im Browser (IndexedDB) und gehen an
 * niemanden – weder an Lenguini noch an den Schulserver. `scope` trennt Aufgaben (und im
 * Schulserver die Personen auf einem geteilten Gerät, siehe speicherPraefix).
 */

export interface Aufnahme {
  id: string;
  scope: string;
  at: number;
  /** Sekunden */
  dauer: number;
  blob: Blob;
}

const DB = "lenguini-aufnahmen";
const STORE = "a";
/** je Aufgabe höchstens so viele – die älteste fällt weg */
export const AUFNAHMEN_MAX = 10;
/** Sekunden je Aufnahme */
export const AUFNAHME_LAENGE = 300;

function oeffnen(): Promise<IDBDatabase> {
  return new Promise((ok, fehler) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      const s = r.result.createObjectStore(STORE, { keyPath: "id" });
      s.createIndex("scope", "scope");
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fehler(r.error);
  });
}

async function mit<T>(modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await oeffnen();
  try {
    return await new Promise<T | undefined>((ok, fehler) => {
      const tx = db.transaction(STORE, modus);
      const req = f(tx.objectStore(STORE));
      tx.oncomplete = () => ok(req ? req.result : undefined);
      tx.onerror = () => fehler(tx.error);
      tx.onabort = () => fehler(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function aufnahmenVon(scope: string): Promise<Aufnahme[]> {
  try {
    const l = (await mit<Aufnahme[]>("readonly", (s) => s.index("scope").getAll(scope) as IDBRequest<Aufnahme[]>)) ?? [];
    return l.sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}

export async function aufnahmeSpeichern(a: Aufnahme): Promise<boolean> {
  try {
    await mit("readwrite", (s) => {
      s.put(a);
    });
    const alle = await aufnahmenVon(a.scope);
    for (const alt of alle.slice(AUFNAHMEN_MAX)) await aufnahmeLoeschen(alt.id);
    return true;
  } catch {
    return false;
  }
}

export async function aufnahmeLoeschen(id: string): Promise<void> {
  try {
    await mit("readwrite", (s) => {
      s.delete(id);
    });
  } catch {
    /* nichts zu tun */
  }
}

/** Alle Aufnahmen, deren scope so beginnt (Schulserver: eine andere Person übernimmt das Gerät) */
export async function aufnahmenLoeschenMit(praefix: string): Promise<void> {
  try {
    await mit("readwrite", (s) => {
      const c = s.openCursor();
      c.onsuccess = () => {
        const cur = c.result;
        if (!cur) return;
        if (String((cur.value as Aufnahme).scope).startsWith(praefix)) cur.delete();
        cur.continue();
      };
    });
  } catch {
    /* nichts zu tun */
  }
}

/** Format, das dieser Browser aufnehmen kann (Safari: mp4, sonst webm/opus) */
export function aufnahmeFormat(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) if (MediaRecorder.isTypeSupported(t)) return t;
  return "";
}

/** Schulserver: Anfang der Schlüssel der angemeldeten Person („schule:<code>:<id>:“, lib/schule/speicher.ts), sonst leer */
export function personPraefix(): string {
  if (typeof window === "undefined") return "";
  return (window as unknown as { __lenguiniSpeicher?: { praefix: string | null } }).__lenguiniSpeicher?.praefix ?? "";
}

export const kannAufnehmen = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
