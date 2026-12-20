"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useT } from "@/lib/i18n";

export type SiteView = "lernende" | "institutionen";

/**
 * Kopf der Seite: die orange Leiste und direkt daran die Wahl zwischen den beiden Ansichten
 * „Für Lernende“ (/) und „Für Bildungsinstitutionen“ (/bildungsinstitutionen). Beide Hälften sind auf
 * jedem Gerät sichtbar, deshalb gibt es kein Menü. `children`: Knopf rechts in der Leiste.
 */
export function SiteHeader({ view, children }: { view: SiteView; children?: ReactNode }) {
  const t = useT();
  const views: { key: SiteView; href: string; label: string }[] = [
    { key: "lernende", href: "/", label: t("Für Lernende", "For learners") },
    { key: "institutionen", href: "/bildungsinstitutionen", label: t("Für Bildungsinstitutionen", "For educational institutions") },
  ];

  return (
    // Innen- statt Außenabstand: ein margin-top rutscht durch <main> und lässt oben einen weißen Streifen
    <header className="relative z-20 px-3 pt-4 sm:px-5 sm:pt-5">
      <div className="mx-auto max-w-7xl overflow-hidden rounded-[3px] border border-[#8F3A1F]/16">
        <div className="flex items-center justify-between gap-2 bg-[#EB5F24] px-4 py-3 max-[399px]:px-3">
          <Link href="/" aria-label={t("Lenguini Startseite", "Lenguini home")} className="flex shrink-0 items-center gap-3">
            <Image
              src="/lenguini-logo-transparent.png"
              alt="Lenguini Logo"
              width={300}
              height={360}
              preload
              className="h-14 w-auto shrink-0 object-contain min-[400px]:h-20"
            />
            <span className="hidden leading-none sm:block">
              <span className="block text-[1.35rem] font-semibold tracking-[-0.045em] text-white">Lenguini</span>
              <span className="mt-1.5 block text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-white/75">
                {t("Sprachbildung", "Language education")}
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher className="max-[399px]:[&>button]:px-2.5" />
            {children}
          </div>
        </div>

        <nav aria-label={t("Ansicht wählen", "Choose a view")} className="grid grid-cols-[2fr_3fr] sm:grid-cols-2">
          {views.map(({ key, href, label }, i) => {
            const active = key === view;
            return (
              <Link
                key={key}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 items-center justify-center border-b-[3px] px-2 pb-2.5 pt-3 text-center text-[0.85rem] font-semibold leading-tight tracking-[-0.015em] transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#8F3A1F] sm:min-h-14 sm:text-lg ${i ? "border-l border-l-[#8F3A1F]/16" : ""} ${
                  active ? "border-b-[#EB5F24] bg-[#FFFBF6] text-[#1C120C]" : "border-b-transparent bg-[#F0E2D0] text-[#6B3B24] hover:bg-[#F7EDE0] hover:text-[#8F3A1F]"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
