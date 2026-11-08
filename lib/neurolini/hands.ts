import { Caveat, Kalam, Patrick_Hand, Shadows_Into_Light_Two } from "next/font/google";

/*
 * Jede Figur hat ihre eigene Handschrift im Kochbuch. Die Schriften werden erst geladen, wenn
 * ein fertiges Produkt zu sehen ist (preload: false) – die Startseite bleibt schlank. Alle haben
 * lateinische Erweiterungen für Spanisch und Französisch (ñ, ¿, é, ç, œ).
 */
const kalam = Kalam({ weight: "400", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const caveat = Caveat({ weight: "500", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const patrick = Patrick_Hand({ weight: "400", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const shadows = Shadows_Into_Light_Two({ weight: "400", subsets: ["latin", "latin-ext"], display: "swap", preload: false });

const K = { font: kalam.className, size: "text-[1.08rem] leading-8 sm:text-[1.14rem]" };
const C = { font: caveat.className, size: "text-[1.42rem] leading-8 sm:text-[1.55rem]" };
const P = { font: patrick.className, size: "text-[1.2rem] leading-8 sm:text-[1.28rem]" };
const S = { font: shadows.className, size: "text-[1.16rem] leading-8 sm:text-[1.24rem]" };

/** Jede Figur ihre Handschrift: Ida, Emre rund; Aylin, Sofia ordentlich; Lina, Paula schnell; Nele, Malik schmal. */
export const HANDS: Record<string, { font: string; size: string }> = {
  nature: K,
  loyalty: P,
  materialism: P,
  addiction: K,
  democracy: S,
  sports: C,
  adrenalin: S,
  adventure: C,
};
