/**
 * Projektmodus: Womit eine Aufgabe bearbeitet wird. Links im Splitview steht das Medium – der
 * begehbare Raum, das Modell des Raums oder das Whiteboard –, rechts halten Lernende ihr Ergebnis
 * schriftlich und mündlich fest. Läuft im Browser und auf dem Schulserver (reine Daten).
 */
import type { L, Medium, RoomId, RoomTask } from "./rooms";

/** Das interaktive Modell jedes Raums: Name, Knopf und der Gegenstand, an dem es steht */
export const MODELL: Record<RoomId, { de: string; en: string; auf: L; spot: string; was: string }> = {
  job: { de: "Berufskompass", en: "Career Compass", auf: { de: "Berufskompass öffnen", en: "Open the Career Compass" }, spot: "kompass", was: "60 Berufe, Interessen wählen, Top 5, Wege in den Beruf" },
  frieden: { de: "Stadtparlament", en: "City council", auf: { de: "Stadtparlament öffnen", en: "Open the city council" }, spot: "karte", was: "Stadtplan von Lengione, Maßnahmen beschließen, Wahlen" },
  zukunft: { de: "Stadtmodell", en: "City model", auf: { de: "Zum Stadtmodell", en: "Go to the city model" }, spot: "modell", was: "Stadt aus Bausteinen bauen, sechs Anzeigen, Hitzewelle" },
  bestseller: { de: "Verlag Legerio", en: "Legerio Publishing", auf: { de: "Zum Verlag Legerio", en: "Go to Legerio Publishing" }, spot: "verlag", was: "Manuskript schreiben, Umschlag wählen, Urteil des Verlags" },
  studio: { de: "Filmset", en: "Film set", auf: { de: "Filmset öffnen", en: "Open the film set" }, spot: "kamera", was: "Kulisse, Besetzung, Kostüme, Kamera und Aufnahmen" },
  business: { de: "Werkbank", en: "Workbench", auf: { de: "Zur Werkbank", en: "Go to the workbench" }, spot: "prototypen", was: "Produkt aus Alltagsdingen bauen und testen" },
};

/** Gegenstände, an denen das Modell im Raum steht: Aufgaben dort werden mit dem Modell bearbeitet */
export const MODELL_OBJEKT: Partial<Record<RoomId, string>> = { frieden: "karte", zukunft: "modell", studio: "kamera", business: "prototypen" };

/** Modelle, die im Projektmodus direkt neben dem Ergebnis stehen (die übrigen legen sich darüber) */
export const MODELL_IM_SPLIT: Partial<Record<RoomId, true>> = { frieden: true, zukunft: true };

export function mediumVon(room: RoomId, task: Pick<RoomTask, "medium" | "spot">): Medium {
  if (task.medium) return task.medium;
  return task.spot && MODELL_OBJEKT[room] === task.spot ? "modell" : "raum";
}

export function mediumName(room: RoomId, m: Medium): L {
  if (m === "modell") return { de: MODELL[room].de, en: MODELL[room].en };
  if (m === "whiteboard") return { de: "Whiteboard", en: "Whiteboard" };
  return { de: "Raumansicht", en: "Room view" };
}
