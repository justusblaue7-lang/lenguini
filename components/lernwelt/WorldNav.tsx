"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LangKey, LanguageMeta } from "../../lib/lernwelten-data";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { useT } from "../../lib/i18n";

interface WorldNavSection {
  id: string;
  label: string;
}

interface WorldNavProps {
  currentLang: LangKey;
  accentColor: string;
  sections: WorldNavSection[];
  languages: LanguageMeta[];
}

export function WorldNav({ currentLang, accentColor, sections, languages }: WorldNavProps) {
  const t = useT();
  const [activeId, setActiveId] = useState(sections[0]?.id ?? "");

  useEffect(() => {
    const elements = sections
      .map((section) => document.getElementById(section.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections.map((s) => s.id).join(",")]);

  function scrollToSection(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveId(id);
  }

  return (
    <div className="sticky top-4 z-30 mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[1.75rem] border border-white/70 bg-white/70 px-3 py-2 sm:rounded-full shadow-[0_10px_30px_rgba(58,30,18,0.12)] backdrop-blur-xl">
        <Link
          href="/#sprachen"
          className="shrink-0 rounded-full px-3 py-2.5 text-xs font-semibold uppercase sm:py-1.5 tracking-[0.18em] text-[#6B3B24]/80 transition hover:text-[#6B3B24] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t("← Alle Lernwelten", "← All learning worlds")}
        </Link>

        <nav
          aria-label={t("Bereiche dieser Lernwelt", "Sections of this learning world")}
          className="order-3 -mx-1 flex w-full items-center gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] sm:order-none sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0"
        >
          {sections.map((section) => {
            const isActive = section.id === activeId;
            return (
              <button
                key={section.id}
                type="button"
                aria-current={isActive ? "true" : undefined}
                onClick={() => scrollToSection(section.id)}
                className="shrink-0 whitespace-nowrap rounded-full px-3.5 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] transition sm:py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-sm"
                style={
                  isActive
                    ? { backgroundColor: accentColor, color: "#FFFFFF" }
                    : { color: "#6B3B24", backgroundColor: "transparent" }
                }
              >
                {section.label}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center gap-1">
            {languages.map((language) => (
              <Link
                key={language.key}
                href={`/${language.slug}`}
                aria-current={language.key === currentLang ? "true" : undefined}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[0.65rem] sm:h-7 sm:w-7 font-bold uppercase text-white shadow-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  backgroundImage: `linear-gradient(135deg, ${language.accent.from}, ${language.accent.to})`,
                  opacity: language.key === currentLang ? 1 : 0.45,
                }}
              >
                {language.key}
              </Link>
            ))}
          </div>

          {/* Website-Sprache – getrennt von den Lernziel-Flaggen oben durch
              einen dezenten Divider, damit der Unterschied sichtbar bleibt. */}
          <div className="h-5 w-px bg-[#8F3A1F]/15" aria-hidden="true" />
          <LanguageSwitcher />
        </div>
      </div>
    </div>
  );
}
