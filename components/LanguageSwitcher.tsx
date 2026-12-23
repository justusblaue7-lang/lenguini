"use client";

import { useLocale, type Locale } from "@/lib/i18n";

const OPTIONS: { code: Locale; label: string }[] = [
  { code: "de", label: "DE" },
  { code: "en", label: "EN" },
];

/** Anzeigesprache der Website: nur Schrift, beide in derselben Farbe; die gewählte ist fein unterstrichen. */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useLocale();

  return (
    <div role="group" aria-label="Website-Sprache · Website language" className={`inline-flex h-full shrink-0 items-center ${className}`}>
      {OPTIONS.map((option) => {
        const isActive = option.code === locale;
        return (
          <button
            key={option.code}
            type="button"
            onClick={() => setLocale(option.code)}
            aria-pressed={isActive}
            className={`h-full px-2 text-[0.875rem] tracking-[-0.01em] text-[#1C120C] transition-colors duration-200 last:-mr-2 hover:text-[#C4121A] focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-[#D0421B] sm:text-[0.8125rem] ${
              isActive ? "underline decoration-1 underline-offset-[6px]" : ""
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
