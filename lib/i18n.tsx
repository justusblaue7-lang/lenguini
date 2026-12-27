"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { LangKey } from "./lernwelten-data";
import { trSite } from "./site-i18n";

export type Locale = "de" | "en" | "es" | "fr";
export const LOCALES: readonly Locale[] = ["de", "en", "es", "fr"];
export const istLocale = (x: unknown): x is Locale => typeof x === "string" && (LOCALES as readonly string[]).includes(x);

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "de",
  setLocale: () => {},
});

const STORAGE_KEY = "lenguini-locale";

/**
 * Ein einziger globaler Sprachschalter für die ganze Seite – kein Routing
 * über /de und /en, sondern reiner Client-State. Passt zum Rest der Seite,
 * die ohnehin durchgehend clientseitig rendert (Formulare, Modals,
 * Einstufungstest); ein serverseitiger Locale-Split hätte jede einzelne
 * Komponente in zwei Bäume aufgespalten, ohne echten Vorteil, da es keine
 * SEO-relevanten, statisch vorgerenderten Sprachpfade geben muss.
 *
 * Persistiert in localStorage, damit ein einmal gewählter Sprachstand über
 * Navigation zwischen Startseite und Lernwelten hinweg erhalten bleibt.
 * Start-Default ist Deutsch, bis der gespeicherte Wert nach dem Mounten
 * gelesen wurde – so bleibt Server- und Client-Render beim ersten Paint
 * identisch (kein Hydration-Mismatch).
 */
const LOCALE_EVENT = "lenguini-locale-change";
// Fallback, falls localStorage gesperrt ist (z. B. privater Modus): die Wahl gilt dann bis zum Neuladen.
let memoryLocale: Locale | null = null;

function readLocale(): Locale {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (istLocale(stored)) return stored;
  } catch {
    // gesperrt
  }
  return memoryLocale ?? "de";
}

function subscribeLocale(onChange: () => void) {
  window.addEventListener(LOCALE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(LOCALE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  // Server und erster Client-Render liefern "de" (getServerSnapshot), danach gilt der gespeicherte Wert.
  const locale = useSyncExternalStore<Locale>(subscribeLocale, readLocale, () => "de");

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  function setLocale(next: Locale) {
    memoryLocale = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // gesperrt: memoryLocale trägt die Wahl
    }
    window.dispatchEvent(new Event(LOCALE_EVENT));
  }

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}

/**
 * `t("Deutscher Text", "English text")` statt eines Schlüssel-Wörterbuchs:
 * Bei einer derart textlastigen, individuell layouteten Marketingseite hält
 * das die Übersetzung direkt neben der Verwendung – leichter zu prüfen und
 * zu pflegen als hunderte entkoppelte i18n-Keys in einer separaten Datei.
 * Spanisch und Französisch: aus lib/site-i18n.ts (nach dem deutschen Text);
 * Texte mit Platzhaltern bringen beide als drittes und viertes Argument mit.
 */
export function useT() {
  const { locale } = useLocale();
  return (de: string, en: string, es?: string, fr?: string) => (locale === "es" && es !== undefined ? es : locale === "fr" && fr !== undefined ? fr : trSite(locale, de, en));
}

/** Gebietsschema für Datums- und Zahlenformate */
export const INTL: Record<Locale, string> = { de: "de-DE", en: "en-GB", es: "es-ES", fr: "fr-FR" };

/**
 * Englische Anzeigenamen der vier Lernwelten (Sprachname, Kurzclaim,
 * Hero-Badge). Bewusst getrennt von lernwelten-data.ts gehalten: dort liegt
 * ausschließlich Original-Lehrinhalt (Regionstexte, Einstufungstest-Items),
 * der laut Dateikopf mit Bedacht konstruiert ist. Dieser Lehrinhalt ist
 * inzwischen ebenfalls zweisprachig (eigene `...En`-Felder auf Region- und
 * PlacementItem-Ebene) – nur `meta.name` / `meta.subtitle` / `meta.heroKicker`
 * bleiben dort unübersetzt, weil genau diese Handvoll UI-Labels hier separat
 * gepflegt wird. Verwendung z. B. über `t(meta.name, LERNWELT_META_EN[lang].name)`.
 */
export const LERNWELT_META_EN: Record<
  LangKey,
  { name: string; subtitle: string; heroKicker: string }
> = {
  de: {
    name: "German",
    subtitle: "Precision. Expression. Understanding.",
    heroKicker: "German learning world",
  },
  en: {
    name: "English",
    subtitle: "Global. Communicative. Confident.",
    heroKicker: "English learning world",
  },
  es: {
    name: "Spanish",
    subtitle: "Vibrant. Expressive. Connecting.",
    heroKicker: "Spanish learning world",
  },
  fr: {
    name: "French",
    subtitle: "Elegant. Cultural. Inspiring.",
    heroKicker: "French learning world",
  },
};
