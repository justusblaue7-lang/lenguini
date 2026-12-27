/**
 * Ablage des Test-Servers: ein Schlüssel-Wert-Speicher in IndexedDB dieses Browsers (Aufträge,
 * Material, Abgaben). Schreibende Vorgänge laufen nacheinander – auch über Tabs hinweg (Web Locks),
 * denn Lehrkraft und Lernende arbeiten oft in zwei Tabs desselben Browsers.
 */

const DB = "lenguini-test-server";
const STORE = "daten";
/** Einträge in localStorage (Gerät der Lernenden) beginnen hiermit */
export const LS = "lenguini-test-";

let offen: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  return (offen ??= new Promise<IDBDatabase>((ok, fehler) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => {
      const d = r.result;
      // anderer Tab löscht oder erneuert die Datenbank: loslassen, beim nächsten Zugriff neu öffnen
      d.onversionchange = () => {
        d.close();
        offen = null;
      };
      ok(d);
    };
    r.onerror = () => {
      offen = null;
      fehler(r.error ?? new Error("IndexedDB"));
    };
  }));
}

function anfrage<T>(modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((ok, fehler) => {
        const tx = d.transaction(STORE, modus);
        const r = f(tx.objectStore(STORE));
        tx.oncomplete = () => ok(r.result as T);
        tx.onerror = () => fehler(tx.error ?? new Error("IndexedDB"));
        tx.onabort = () => fehler(tx.error ?? new Error("IndexedDB"));
      }),
  );
}

const bereich = (praefix: string) => IDBKeyRange.bound(praefix, `${praefix}\uffff`);

export async function hole<T>(k: string): Promise<T | null> {
  return ((await anfrage<T | undefined>("readonly", (s) => s.get(k))) ?? null) as T | null;
}

export async function lege(k: string, v: unknown) {
  await anfrage("readwrite", (s) => s.put(v, k));
}

export async function weg(k: string) {
  await anfrage("readwrite", (s) => s.delete(k));
}

/** alle Einträge, deren Schlüssel so beginnt */
export async function wegAb(praefix: string) {
  await anfrage("readwrite", (s) => s.delete(bereich(praefix)));
}

export async function alleAb<T>(praefix: string): Promise<T[]> {
  return anfrage<T[]>("readonly", (s) => s.getAll(bereich(praefix)));
}

/** alles löschen: Ablage und die Einträge in localStorage */
export async function allesLeeren() {
  await anfrage("readwrite", (s) => s.clear());
  try {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "");
    for (const k of keys) if (k.startsWith(LS)) localStorage.removeItem(k);
  } catch {
    /* kein localStorage */
  }
}

// ohne Web Locks (ältere Browser): wenigstens innerhalb dieses Tabs nacheinander
let kette: Promise<unknown> = Promise.resolve();

/** Lesen, ändern, schreiben ohne Einmischung eines anderen Tabs */
export function exklusiv<T>(f: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (locks?.request) return locks.request("lenguini-test-server", f) as Promise<T>;
  const p = kette.then(f, f);
  kette = p.catch(() => {});
  return p;
}
