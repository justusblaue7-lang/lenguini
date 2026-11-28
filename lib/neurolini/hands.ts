import { Caveat } from "next/font/google";

/*
 * Handschrift auf dem fertigen Produkt (Eröffnungsrede). Die Schrift wird erst geladen, wenn es zu sehen ist
 * (preload: false) – die Startseite bleibt schlank. Mit lateinischen Erweiterungen für Spanisch und
 * Französisch (ñ, ¿, é, ç, œ).
 */
const caveat = Caveat({ weight: "500", subsets: ["latin", "latin-ext"], display: "swap", preload: false });

export const HAND = { font: caveat.className, size: "text-[1.4rem] leading-8 sm:text-[1.5rem]" };
