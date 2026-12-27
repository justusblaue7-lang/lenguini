"use client";

import { useLocale, type Locale } from "@/lib/i18n";
import { setTargetLang } from "@/lib/situation-rooms/store";

const OPTIONS: { code: Locale; label: string }[] = [
  { code: "de", label: "DE" },
  { code: "en", label: "EN" },
  { code: "es", label: "ES" },
  { code: "fr", label: "FR" },
];

/**
 * Anzeigesprache der Website: nur Schrift, alle in derselben Farbe; die gewählte ist fein unterstrichen.
 * Eine Sprache für alles: die Wahl gilt auch in den Situation Rooms.
 */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useLocale();
  const waehle = (code: Locale) => {
    setLocale(code);
    setTargetLang(code);
  };

  return (
    <>
      {/* Handy: vier Sprachen passen nicht neben Marke und Ansicht – eine schlichte Auswahl */}
      <label className={`relative flex h-full shrink-0 items-center sm:hidden ${className}`}>
        <span className="sr-only">Website-Sprache · Website language</span>
        <select
          value={locale}
          onChange={(e) => waehle(e.target.value as Locale)}
          className="h-10 cursor-pointer appearance-none bg-transparent pl-1 pr-4 text-[0.875rem] tracking-[-0.01em] text-[#1C120C] underline decoration-1 underline-offset-[6px] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#D0421B]"
        >
          {OPTIONS.map((o) => (
            <option key={o.code} value={o.code}>
              {o.label}
            </option>
          ))}
        </select>
        <svg aria-hidden="true" viewBox="0 0 10 6" className="pointer-events-none absolute right-0 h-1.5 w-2.5 text-[#1C120C]/60">
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      </label>
      <div role="group" aria-label="Website-Sprache · Website language" className={`hidden h-full shrink-0 items-center sm:inline-flex ${className}`}>
        {OPTIONS.map((option) => {
          const isActive = option.code === locale;
          return (
            <button
              key={option.code}
              type="button"
              onClick={() => waehle(option.code)}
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
    </>
  );
}
