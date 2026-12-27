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

/** Aufgabe an keinem Gegenstand: Lernende finden sie in der Aufgabenliste, im Raum steht kein Marker */
export const FREI = "frei";

/**
 * Die zwei Gegenstände je Raum, an die Aufgaben gehängt werden (für jedes Bearbeitungsmedium gleich):
 * das Modell des Raums oder „Frei“ (an keinem Gegenstand).
 */
export function objekteVon(raum: RoomId) {
  const m = MODELL[raum];
  return [
    { id: m.spot, titel: { de: `Modell · ${m.de}`, en: `Model · ${m.en}` }, text: { de: `Die Aufgabe hängt am ${m.de}; „Zeigen“ führt dorthin.`, en: `The task hangs at the ${m.en}.` } },
    { id: FREI, titel: { de: "Frei", en: "Free" }, text: { de: "An keinem Gegenstand – Lernende finden die Aufgabe in der Aufgabenliste.", en: "Not tied to an object – learners find the task in the task list." } },
  ];
}

export function istObjekt(raum: RoomId, id: string) {
  return id === FREI || id === MODELL[raum].spot;
}

/** Gegenstand einer (auch älteren) Aufgabe: das Modell bleibt, alles andere wird „Frei“ */
export const objektIn = (raum: RoomId, id: string | undefined) => (id === MODELL[raum].spot ? id : FREI);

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
 * mit Operator und Bearbeitungsmedium. Aufgaben mit dem Modell hängen am Modell, alle anderen sind „Frei“.
 */
export function ausDemPool(raum: RoomId, task: RoomTask, sprache: TargetLang, id: string): AuftragAufgabe {
  const f = (k: "title" | "body" | "hint") => taskIn(raum, task, k, sprache);
  const de = (k: "title" | "body" | "hint") => taskIn(raum, task, k, sprache, true);
  const hilfe: Hilfe | null = sprache === "de" ? null : { titel: de("title"), auftrag: de("body"), tipp: de("hint") };
  const medium = mediumVon(raum, task);
  const objekt = task.spot === MODELL[raum].spot || medium === "modell" ? MODELL[raum].spot : FREI;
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
export function alsRaumAufgabe(a: AuftragAufgabe, sprache: TargetLang, raum: RoomId): RoomTask {
  const de = (k: keyof Hilfe, haupt: string) => (sprache === "de" ? haupt : a.hilfe?.[k]?.trim() || haupt);
  return {
    id: a.id,
    // nur das Modell ist ein Gegenstand; „Frei“ und Gegenstände älterer Aufträge: ohne Marker
    spot: objektIn(raum, a.objekt) === FREI ? undefined : a.objekt,
    title: { de: de("titel", a.titel), en: a.titel },
    body: { de: de("auftrag", a.auftrag), en: a.auftrag },
    hint: { de: de("tipp", a.tipp), en: a.tipp },
    operator: a.operator,
    // der Gegenstand entscheidet, womit das Projekt beginnt: am Modell direkt im Modell, sonst frei im Raum
    medium: objektIn(raum, a.objekt) === FREI ? (a.bearbeitung === "whiteboard" ? "whiteboard" : "raum") : "modell",
  };
}
