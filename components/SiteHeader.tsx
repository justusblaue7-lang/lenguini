"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useT } from "@/lib/i18n";

export type SiteView = "lernende" | "institutionen";

/** Schrift der Leiste: klein, dünn, ohne Fläche */
const ITEM =
  "whitespace-nowrap text-[0.875rem] font-normal tracking-[-0.01em] transition-colors duration-200 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-[#D0421B] sm:text-[0.8125rem]";
/** in Ruhe schwarz, beim Überfahren rot */
const RUHIG = "text-[#1C120C] hover:text-[#C4121A]";
/** angeklickt: rot-orange */
const GEWAEHLT = "text-[#D4440F]";

/**
 * Zuletzt angeklickte Ansicht. Beim Öffnen der Seite ist nichts angeklickt, beide Einträge sind schwarz;
 * der Wert überlebt den Wechsel zwischen den Ansichten, aber kein neues Laden.
 */
let angeklickt: SiteView | null = null;
const merke = (view: SiteView) => {
  angeklickt = view;
};

/**
 * Kopf der Seite: eine schmale weiße Leiste. In der Mitte die Wahl zwischen den beiden Ansichten
 * „Für Lernende“ (/) und „Für Bildungsinstitutionen“ (/bildungsinstitutionen), links das Logo, rechts
 * Probestunde (nur mit `onBook`) und Sprache. Auf dem Handy steht die Wahl in einer zweiten Zeile.
 */
export function SiteHeader({ view, onBook }: { view: SiteView; onBook?: () => void }) {
  const t = useT();
  const [gewaehlt, setGewaehlt] = useState(() => (angeklickt === view ? view : null));
  const views: { key: SiteView; href: string; label: string }[] = [
    { key: "lernende", href: "/", label: t("Für Lernende", "For learners") },
    { key: "institutionen", href: "/bildungsinstitutionen", label: t("Für Bildungsinstitutionen", "For educational institutions") },
  ];

  return (
    <header className="relative z-20 bg-white">
      <div className="mx-auto grid max-w-[68rem] grid-cols-[1fr_auto] items-center px-5 sm:h-12 sm:grid-cols-[1fr_auto_1fr]">
        <Link href="/" aria-label={t("Lenguini Startseite", "Lenguini home")} className={`flex h-12 items-center gap-2 justify-self-start ${RUHIG} ${ITEM}`}>
          <Image src="/lenguini-kopf.webp" alt="" width={222} height={240} preload className="h-8 w-auto" />
          <span className="text-[0.9375rem]">Lenguini</span>
        </Link>

        <nav
          aria-label={t("Ansicht wählen", "Choose a view")}
          className="order-last col-span-2 flex h-11 items-center justify-center gap-8 sm:order-none sm:col-span-1 sm:h-12 sm:gap-9 lg:gap-12"
        >
          {views.map(({ key, href, label }) => (
            <Link
              key={key}
              href={href}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return; // neuer Tab: hier bleibt alles, wie es ist
                merke(key);
                setGewaehlt(key);
              }}
              aria-current={key === view ? "page" : undefined}
              className={`flex h-full items-center ${ITEM} ${key === gewaehlt ? GEWAEHLT : RUHIG}`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex h-12 items-center gap-6 justify-self-end lg:gap-8">
          {onBook && (
            <button type="button" onClick={onBook} className={`h-full ${RUHIG} ${ITEM}`}>
              {/* Handy und Tablet: kurze Fassung, sonst fehlt der Platz */}
              <span className="lg:hidden">{t("Probestunde", "Trial lesson")}</span>
              <span className="max-lg:hidden">{t("Kostenlose Probestunde", "Free trial lesson")}</span>
            </button>
          )}
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
