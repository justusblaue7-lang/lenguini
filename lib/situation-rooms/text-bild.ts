/**
 * Text für die PDFs der Lernenden (Randnotizen, Recall): Zeilenumbruch und, für Zeichen, die den
 * Standardschriften einer PDF fehlen (Kyrillisch, Arabisch, Türkisch, Polnisch, Emojis …), der Text
 * als Bild – der Browser hat Schriften dafür. Wer Wörter in der Familiensprache notiert, bekäme
 * sonst Fragezeichen.
 */

/** Text auf Zeilen der Breite `max` verteilen: Absätze bleiben, überlange Wörter (Links, Chinesisch) werden geteilt */
export function umbrechen(text: string, max: number, breite: (s: string) => number): string[] {
  const out: string[] = [];
  for (const absatz of text.trim().split(/\r?\n/)) {
    let zeile = "";
    for (const wort of absatz.split(/\s+/).filter(Boolean)) {
      const mit = zeile ? `${zeile} ${wort}` : wort;
      if (breite(mit) <= max) {
        zeile = mit;
        continue;
      }
      if (zeile) out.push(zeile);
      zeile = "";
      for (const z of wort) {
        if (zeile && breite(zeile + z) > max) {
          out.push(zeile);
          zeile = z;
        } else zeile += z;
      }
    }
    out.push(zeile);
  }
  return out;
}

export interface TextBild {
  png: string;
  /** Höhe in Punkt */
  hoehe: number;
}
export type TextZeichner = (text: string, groesse: number, max: number, o?: { farbe?: string; fett?: boolean }) => TextBild;

/** `groesse` (Schrift) und `max` (Breite) in Punkt; die erste Grundlinie liegt beim 1,06-Fachen der Schriftgröße */
export const textAlsBild: TextZeichner = (text, groesse, max, { farbe = "#1C120C", fett = false } = {}) => {
  const s = 30 / groesse; // 30 Pixel Schriftgröße bleiben auch gedruckt scharf
  const cv = document.createElement("canvas");
  const g = cv.getContext("2d")!;
  const schrift = `${fett ? "bold " : ""}30px system-ui, "Helvetica Neue", Arial, sans-serif`;
  g.font = schrift;
  const zeilen = umbrechen(text, max * s, (z) => g.measureText(z).width);
  const hoehe = 44;
  cv.width = Math.ceil(max * s);
  cv.height = zeilen.length * hoehe;
  g.font = schrift;
  g.fillStyle = farbe;
  // Arabisch und Hebräisch: von rechts
  const rechts = /^[^A-Za-z\u00C0-\u024F]*[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/.test(text);
  g.direction = rechts ? "rtl" : "ltr";
  g.textAlign = rechts ? "right" : "left";
  zeilen.forEach((z, i) => g.fillText(z, rechts ? cv.width : 0, i * hoehe + 32));
  return { png: cv.toDataURL("image/png"), hoehe: cv.height / s };
};
