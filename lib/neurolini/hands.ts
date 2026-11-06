import { Caveat, Kalam, Patrick_Hand, Shadows_Into_Light_Two } from "next/font/google";

/*
 * Jede Figur hat ihre eigene Handschrift im Kochbuch: Mila schreibt rund und sorgfältig, Tariq schnell,
 * Aylin ordentlich wie im Schulheft, Nele schmal und aufrecht. Die Schriften werden erst geladen, wenn
 * ein fertiges Produkt zu sehen ist (preload: false) – die Startseite bleibt schlank. Alle haben
 * lateinische Erweiterungen für Spanisch und Französisch (ñ, ¿, é, ç, œ).
 */
const kalam = Kalam({ weight: "400", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const caveat = Caveat({ weight: "500", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const patrick = Patrick_Hand({ weight: "400", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const shadows = Shadows_Into_Light_Two({ weight: "400", subsets: ["latin", "latin-ext"], display: "swap", preload: false });

export const HANDS: Record<string, { font: string; size: string }> = {
  home: { font: kalam.className, size: "text-[1.08rem] leading-8 sm:text-[1.14rem]" },
  friendship: { font: caveat.className, size: "text-[1.42rem] leading-8 sm:text-[1.55rem]" },
  courage: { font: patrick.className, size: "text-[1.2rem] leading-8 sm:text-[1.28rem]" },
  democracy: { font: shadows.className, size: "text-[1.16rem] leading-8 sm:text-[1.24rem]" },
};
