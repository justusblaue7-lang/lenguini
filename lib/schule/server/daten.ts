/**
 * Datenablage des Schulservers: ein Ordner mit JSON-Dateien und hochgeladenem Material – leicht zu
 * sichern, zu prüfen und zu löschen. Schreiben ist atomar (temporäre Datei, dann umbenennen) und je
 * Datei nacheinander (Sperre im Prozess). Der Ordner kommt aus LENGUINI_DATEN, sonst ./schule-daten.
 *
 * Aufbau:
 *   schule.json                     Name der Schule, Datenschutz-Kontakt
 *   lehrkraefte.json                Konten (Passwort nur als scrypt-Hash)
 *   sitzungen.json, einladungen.json  nur Hashes der Schlüssel
 *   auftraege/<id>.json             Aufträge
 *   dateien/<auftrag>/<datei>.pdf   Material im Bücherregal
 *   abgaben/<auftrag>/<schueler>.json, abgaben/<auftrag>/<schueler>-<aufgabe>.png
 *   abgaben/<auftrag>/<schueler>.raum  Modell, Markierungen, Wortkarten, Notizen (JSON)
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

// turbopackIgnore: der Datenordner kommt erst zur Laufzeit – ohne den Hinweis würde der Build das
// ganze Projekt in den eigenständigen Server kopieren
export function datenOrdner() {
  return path.resolve(/*turbopackIgnore: true*/ process.env.LENGUINI_DATEN || path.join(/*turbopackIgnore: true*/ process.cwd(), "schule-daten"));
}

/** ein Pfadsegment: nur Buchstaben, Ziffern, _ und - (also nie „..“ oder „/“), dazu eine feste Endung */
const SEGMENT = /^[A-Za-z0-9_-]{1,90}(\.(json|pdf|png|raum))?$/;

/** Pfad im Datenordner; jedes Segment muss eine einfache ID oder ein fester Name sein */
export function pfad(...teile: string[]) {
  for (const t of teile) if (!SEGMENT.test(t)) throw new Error("unsicherer Pfad");
  const p = path.join(/*turbopackIgnore: true*/ datenOrdner(), ...teile);
  if (!p.startsWith(datenOrdner() + path.sep)) throw new Error("Pfad außerhalb des Datenordners");
  return p;
}

// im ganzen Prozess eine Sperrtabelle (Route Handler können eigene Modulkopien haben)
const G = globalThis as unknown as { __lenguiniSperren?: Map<string, Promise<unknown>> };
const sperren = (G.__lenguiniSperren ??= new Map<string, Promise<unknown>>());

/** Arbeiten an einer Datei nacheinander ausführen */
export async function gesperrt<T>(schluessel: string, arbeit: () => Promise<T>): Promise<T> {
  const vorher = sperren.get(schluessel) ?? Promise.resolve();
  let fertig!: () => void;
  const jetzt = new Promise<void>((r) => (fertig = r));
  const kette = vorher.then(() => jetzt);
  kette.catch(() => {});
  sperren.set(schluessel, kette);
  try {
    await vorher.catch(() => {});
    return await arbeit();
  } finally {
    fertig();
    if (sperren.get(schluessel) === kette) sperren.delete(schluessel);
  }
}

export async function lies<T>(datei: string): Promise<T | null> {
  try {
    const roh = await fs.readFile(datei, "utf8");
    return JSON.parse(roh) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

/** Atomar schreiben: erst in eine temporäre Datei, dann umbenennen (nie halbe Dateien) */
export async function schreib(datei: string, daten: unknown) {
  await fs.mkdir(path.dirname(datei), { recursive: true, mode: 0o700 });
  const tmp = `${datei}.${randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(daten), { mode: 0o600 });
  await fs.rename(tmp, datei);
}

export async function schreibBinaer(datei: string, daten: Uint8Array) {
  await fs.mkdir(path.dirname(datei), { recursive: true, mode: 0o700 });
  const tmp = `${datei}.${randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tmp, daten, { mode: 0o600 });
  await fs.rename(tmp, datei);
}

/** Lesen, ändern, schreiben – unter Sperre */
export async function aendere<T>(datei: string, leer: () => T, f: (d: T) => T | Promise<T>): Promise<T> {
  return gesperrt(datei, async () => {
    const alt = (await lies<T>(datei)) ?? leer();
    const neu = await f(alt);
    await schreib(datei, neu);
    return neu;
  });
}

export async function loesche(p: string) {
  await fs.rm(p, { recursive: true, force: true });
}

export async function eintraege(ordner: string): Promise<string[]> {
  try {
    return await fs.readdir(ordner);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

export async function groesse(datei: string): Promise<number | null> {
  try {
    return (await fs.stat(datei)).size;
  } catch {
    return null;
  }
}
