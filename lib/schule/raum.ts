/**
 * Räume aus Sicht des Schulservers: Gegenstände, an die Lehrkräfte Aufgaben hängen, das
 * interaktive Modell je Raum, Lenguinis Aufgabenpool als Vorlage und die Umwandlung von
 * Auftragsaufgaben in Raumaufgaben (für den 3D-Raum und den Projektmodus). Läuft im Browser und auf dem Server.
 */
import { ROOMS, roomById, type Medium, type RoomId, type RoomTask } from "../situation-rooms/rooms";
import { taskIn } from "../situation-rooms/task-lang";
import type { TargetLang } from "../situation-rooms/vocab";
import { nachOperator, projekteVon } from "../situation-rooms/operatoren";
import { MODELL, mediumVon } from "../situation-rooms/projekt";
import type { AuftragAufgabe, Bearbeitung, Hilfe } from "./typen";

export const RAUM_IDS = ROOMS.map((r) => r.id) as RoomId[];
export const SPRACHEN: TargetLang[] = ["en", "fr", "es", "de"];
export const SPRACHE_NAME: Record<TargetLang, string> = { en: "Englisch", fr: "Französisch", es: "Spanisch", de: "Deutsch" };

/** Das interaktive Modell jedes Raums (Name und Knopf auf Deutsch und Englisch, im Raum übersetzt) */
export { MODELL };

/** Gegenstände eines Raums, an die Aufgaben gehängt werden können */
export function objekteVon(raum: RoomId) {
  return roomById(raum).spots.map((s) => ({ id: s.id, titel: s.title, text: s.text }));
}

export function istObjekt(raum: RoomId, id: string) {
  return roomById(raum).spots.some((s) => s.id === id);
}

/** Nummern der Aufgaben an einem Gegenstand, kurz für den Marker: „2“, „1·3“, „1–3“ */
export function nummernKurz(n: number[]): string {
  const teile: [number, number][] = [];
  for (const x of [...n].sort((a, b) => a - b)) {
    const z = teile[teile.length - 1];
    if (z && x === z[1] + 1) z[1] = x;
    else teile.push([x, x]);
  }
  return teile.map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}·${b}` : `${a}–${b}`)).join("·");
}

/** Bearbeitungsmedium im Projektmodus ↔ Art der Bearbeitung im Auftrag */
export const MEDIUM_VON: Record<Bearbeitung, Medium> = { text: "raum", whiteboard: "whiteboard", modell: "modell" };
export const BEARBEITUNG_VON: Record<Medium, Bearbeitung> = { raum: "text", whiteboard: "whiteboard", modell: "modell" };

/**
 * Aufgabe aus Lenguinis Aufgabenpool als Auftragsaufgabe – in der Zielsprache, mit deutscher Hilfe,
 * mit Operator und Bearbeitungsmedium. Ohne eigenen Gegenstand hängt sie am Modell bzw. am ersten
 * Gegenstand des Raums (dort steht ihr Marker).
 */
export function ausDemPool(raum: RoomId, task: RoomTask, sprache: TargetLang, id: string): AuftragAufgabe {
  const f = (k: "title" | "body" | "hint") => taskIn(raum, task, k, sprache);
  const de = (k: "title" | "body" | "hint") => taskIn(raum, task, k, sprache, true);
  const hilfe: Hilfe | null = sprache === "de" ? null : { titel: de("title"), auftrag: de("body"), tipp: de("hint") };
  const medium = mediumVon(raum, task);
  const objekt = task.spot && istObjekt(raum, task.spot) ? task.spot : medium === "modell" && istObjekt(raum, MODELL[raum].spot) ? MODELL[raum].spot : objekteVon(raum)[0].id;
  return { id, objekt, titel: f("title"), auftrag: f("body"), tipp: f("hint"), bearbeitung: BEARBEITUNG_VON[medium], woerter: 0, hilfe, ...(task.operator ? { operator: task.operator } : {}) };
}

/**
 * Lenguinis Beispielaufgaben als Vorlage für einen neuen Auftrag: aus dem Pool des Raums je eine aus
 * jedem Anforderungsbereich und die letzte aus dem höchsten (höchstens vier).
 * `neueId` liefert die IDs (Server: zufällig; Browser: ebenfalls zufällig).
 */
export function beispielAufgaben(raum: RoomId, sprache: TargetLang, neueId: () => string): AuftragAufgabe[] {
  const pool = projekteVon(roomById(raum).tasks);
  const gruppen = nachOperator(pool);
  const wahl = pool.length <= 4 ? pool : [...gruppen.map((g) => g.operatoren[0].aufgaben[0]), gruppen[gruppen.length - 1].operatoren.at(-1)!.aufgaben.at(-1)!];
  return [...new Set(wahl)].slice(0, 4).map((task) => ausDemPool(raum, task, sprache, neueId()));
}

/**
 * Auftragsaufgabe → Aufgabe im Raum. Der Raum zeigt Aufgaben in der Zielsprache (`en`-Feld, für
 * es/fr fällt taskIn darauf zurück) und „Auf Deutsch“ das `de`-Feld – also die deutsche Hilfe,
 * sonst wieder der Text der Lehrkraft.
 */
export function alsRaumAufgabe(a: AuftragAufgabe, sprache: TargetLang): RoomTask {
  const de = (k: keyof Hilfe, haupt: string) => (sprache === "de" ? haupt : a.hilfe?.[k]?.trim() || haupt);
  return {
    id: a.id,
    spot: a.objekt,
    title: { de: de("titel", a.titel), en: a.titel },
    body: { de: de("auftrag", a.auftrag), en: a.auftrag },
    hint: { de: de("tipp", a.tipp), en: a.tipp },
    operator: a.operator,
    medium: MEDIUM_VON[a.bearbeitung] ?? "raum",
  };
}
