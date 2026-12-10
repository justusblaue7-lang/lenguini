"use client";

import { useLocale, type Locale } from "@/lib/i18n";

const OPTIONS: { code: Locale; label: string }[] = [
  { code: "de", label: "DE" },
  { code: "en", label: "EN" },
];

/**
 * Anzeigesprache der Website – nicht zu verwechseln mit den vier
 * Lernwelten (Deutsch/Englisch/Spanisch/Französisch als Lernziel). Bewusst
 * als schmale Zwei-Wege-Pille gebaut, damit sie in jeder Nav-Leiste (Start-
 * seite wie Lernwelten) an derselben Stelle Platz findet, ohne die ohnehin
 * volle Kopfzeile zu sprengen.
 */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useLocale();

  return (
    <div
      role="group"
      aria-label="Website-Sprache · Website language"
      className={`inline-flex shrink-0 items-center rounded-[2px] border border-[#8F3A1F]/16 bg-white/70 p-1  ${className}`}
    >
      {OPTIONS.map((option) => {
        const isActive = option.code === locale;
        return (
          <button
            key={option.code}
            type="button"
            onClick={() => setLocale(option.code)}
            aria-pressed={isActive}
            className={`rounded-[2px] px-3.5 py-2.5 text-xs sm:px-3 sm:py-1.5 font-bold tracking-[0.08em] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isActive
                ? "bg-[#8F3A1F] text-white"
                : "text-[#6B3B24] hover:text-[#8F3A1F]"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
