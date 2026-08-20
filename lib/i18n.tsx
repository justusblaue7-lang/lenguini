"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Locale = "de" | "en";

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
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("de");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "de" || stored === "en") setLocaleState(stored);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  function setLocale(next: Locale) {
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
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
 */
export function useT() {
  const { locale } = useLocale();
  return (de: string, en: string) => (locale === "de" ? de : en);
}
