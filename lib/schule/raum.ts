/**
 * Räume aus Sicht des Schulservers: Gegenstände, an die Lehrkräfte Aufgaben hängen, das
 * interaktive Modell je Raum, Lenguinis Beispielaufgaben als Vorlage und die Umwandlung von
 * Auftragsaufgaben in Raumaufgaben (für den 3D-Raum). Läuft im Browser und auf dem Server.
 */
import { ROOMS, roomById, type RoomId, type RoomTask } from "../situation-rooms/rooms";
import { taskIn } from "../situation-rooms/task-lang";
import type { TargetLang } from "../situation-rooms/vocab";
import type { AuftragAufgabe, Bearbeitung, Hilfe } from "./typen";

export const RAUM_IDS = ROOMS.map((r) => r.id) as RoomId[];
export const SPRACHEN: TargetLang[] = ["en", "fr", "es", "de"];
export const SPRACHE_NAME: Record<TargetLang, string> = { en: "Englisch", fr: "Französisch", es: "Spanisch", de: "Deutsch" };

/** Das interaktive Modell jedes Raums: Name und Knopf auf Deutsch und Englisch (im Raum übersetzt) */
export const MODELL: Record<RoomId, { de: string; en: string; auf: { de: string; en: string }; spot: string; was: string }> = {
  job: { de: "Berufskompass", en: "Career Compass", auf: { de: "Berufskompass öffnen", en: "Open the Career Compass" }, spot: "kompass", was: "60 Berufe, Interessen wählen, Top 5, Wege in den Beruf" },
  frieden: { de: "Stadtparlament", en: "City council", auf: { de: "Stadtparlament öffnen", en: "Open the city council" }, spot: "karte", was: "Stadtplan von Lengione, Maßnahmen beschließen, Wahlen" },
  zukunft: { de: "Stadtmodell", en: "City model", auf: { de: "Zum Stadtmodell", en: "Go to the city model" }, spot: "modell", was: "Stadt aus Bausteinen bauen, sechs Anzeigen, Hitzewelle" },
  bestseller: { de: "Verlag Legerio", en: "Legerio Publishing", auf: { de: "Zum Verlag Legerio", en: "Go to Legerio Publishing" }, spot: "verlag", was: "Manuskript schreiben, Umschlag wählen, Urteil des Verlags" },
  studio: { de: "Filmset", en: "Film set", auf: { de: "Filmset öffnen", en: "Open the film set" }, spot: "kamera", was: "Kulisse, Besetzung, Kostüme, Kamera und Aufnahmen" },
  business: { de: "Werkbank", en: "Workbench", auf: { de: "Zur Werkbank", en: "Go to the workbench" }, spot: "prototypen", was: "Produkt aus Alltagsdingen bauen und testen" },
};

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

/** Wo das Modell im Raum steht: Aufgaben an diesem Gegenstand werden mit dem Modell bearbeitet */
const MODELL_OBJEKT: Partial<Record<RoomId, string>> = { frieden: "karte", zukunft: "modell", studio: "kamera", business: "prototypen" };

/**
 * Lenguinis vier Aufgaben des Raums als Vorlage – in der Zielsprache, mit deutscher Hilfe.
 * `neueId` liefert die IDs (Server: zufällig; Browser: ebenfalls zufällig).
 */
export function beispielAufgaben(raum: RoomId, sprache: TargetLang, neueId: () => string): AuftragAufgabe[] {
  const room = roomById(raum);
  return room.tasks.map((task: RoomTask) => {
    const f = (k: "title" | "body" | "hint") => taskIn(raum, task, k, sprache);
    const de = (k: "title" | "body" | "hint") => taskIn(raum, task, k, sprache, true);
    const hilfe: Hilfe | null = sprache === "de" ? null : { titel: de("title"), auftrag: de("body"), tipp: de("hint") };
    const bearbeitung: Bearbeitung = MODELL_OBJEKT[raum] === task.spot ? "modell" : "text";
    return { id: neueId(), objekt: task.spot, titel: f("title"), auftrag: f("body"), tipp: f("hint"), bearbeitung, woerter: 0, hilfe };
  });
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
  };
}
