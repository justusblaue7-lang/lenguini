/** Anordnung des Projektmodus: nebeneinander, untereinander oder (Handy) im Wechsel */
export type PmLayout = "seite" | "oben" | "tabs";

// fest gewählte Anordnung (Projekttool im Auftragseditor: das Feld groß, das Ergebnis als Reiter).
// Klein gehalten, damit die Schülerseite es setzen kann, ohne den Raum mitzuladen.
let fest: PmLayout | null = null;
export function pmLayoutFest(l: PmLayout | null) {
  fest = l;
}
export const pmLayoutFestGewaehlt = () => fest;
