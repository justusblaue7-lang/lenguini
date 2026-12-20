"use client";

import { useLocale, type Locale } from "@/lib/i18n";

const OPTIONS: { code: Locale; label: string }[] = [
  { code: "de", label: "DE" },
  { code: "en", label: "EN" },
];

/** Anzeigesprache der Website: nur Schrift, für die schmale weiße Leiste (SiteHeader). */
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
            className={`h-full px-2 text-[0.875rem] tracking-[-0.01em] transition-colors duration-200 last:-mr-2 hover:text-[#C4121A] focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-[#D0421B] sm:text-[0.8125rem] ${
              isActive ? "text-[#1C120C]" : "text-[#1C120C]/55"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
