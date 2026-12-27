"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { TITEL } from "@/components/titel";
import { useT } from "@/lib/i18n";
import { lehrkraefteSichtbar } from "@/lib/startseite";

export type SiteView = "lernende" | "institutionen";

const FOKUS = "focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-[#D0421B]";
/** Reiter der Abschnitte: Serife der Überschriften */
const REITER = `whitespace-nowrap text-[1rem] leading-none transition-colors duration-200 ${TITEL} ${FOKUS}`;
/** Wahl der Ansicht: seitlich neben dem Logo, fett in Dunkelorange; die gewählte fein unterstrichen */
const ANSICHT = `whitespace-nowrap text-[0.875rem] font-bold leading-[1.35] tracking-[0.01em] text-[#B8400E] transition-colors duration-200 hover:text-[#8F2F08] ${FOKUS}`;
const ANSICHT_AN = "underline decoration-1 underline-offset-[5px]";
/** „Kostenlose Probestunde“: flacher dunkelorangener Kasten */
const KASTEN = `flex h-10 items-center whitespace-nowrap rounded-[2px] bg-[#B8400E] px-4 text-[0.95rem] font-semibold leading-none text-white transition-colors duration-200 hover:bg-[#8F2F08] ${FOKUS}`;
/** in Ruhe schwarz, beim Überfahren rot */
const RUHIG = "text-[#1C120C] hover:text-[#C4121A]";
/** angeklickt: rot-orange */
const GEWAEHLT = "text-[#D4440F]";

/**
 * Zuletzt angeklickte Ansicht. Beim Öffnen der Seite ist nichts angeklickt, beide Einträge sind schwarz;
 * der Wert überlebt den Wechsel zwischen den Ansichten, aber kein neues Laden.
 */
let angeklickt: SiteView | null = null;

/**
 * Kopf der Seite: eine weiße Leiste. Links die Marke (großer Tigerkopf, daneben „Lenguini“), gleich daneben – durch eine Haarlinie
 * getrennt und übereinander – die Wahl der Ansicht „Für Lernende“ (/) / „Für Lehrkräfte“
 * (/bildungsinstitutionen). Auf der Seite für Lernende (mit `onBook`) folgen die Reiter der Abschnitte,
 * rechts die Sprache. Unter 1200 px stehen die Reiter in einer zweiten Zeile, auf dem Handy seitlich
 * verschiebbar.
 */
export function SiteHeader({ view, onBook }: { view: SiteView; onBook?: () => void }) {
  const t = useT();
  const [gewaehlt, setGewaehlt] = useState(() => (angeklickt === view ? view : null));
  const [reiter, setReiter] = useState<string | null>(null);
  const views: { key: SiteView; href: string; label: string }[] = [
    { key: "lernende", href: "/", label: t("Für Lernende", "For learners") },
    { key: "institutionen", href: "/bildungsinstitutionen", label: t("Für Lehrkräfte", "For teachers") },
  ];
  const abschnitte: { id: string; label: string }[] = [
    { id: "warum", label: "Situation Rooms" },
    { id: "konzept", label: t("Beispielstunde", "Sample lesson") },
    { id: "sprachen", label: t("Sprachangebot", "Languages", "Idiomas", "Langues") },
    { id: "konditionen", label: t("Konditionen", "Terms") },
    { id: "probestunde", label: t("Kostenlose Probestunde", "Free trial lesson") },
    { id: "team", label: t("Team", "Team") },
  ];

  const reiterListe = onBook && (
    <nav aria-label={t("Abschnitte", "Sections")} className="flex h-full items-center gap-6 xl:gap-8">
      {abschnitte.map(({ id, label }) =>
        id === "probestunde" ? (
          <button
            key={id}
            type="button"
            onClick={() => {
              setReiter(id);
              onBook();
            }}
            className={KASTEN}
          >
            {label}
          </button>
        ) : (
          <a key={id} href={`#${id}`} onClick={() => setReiter(id)} className={`flex h-full items-center ${REITER} ${reiter === id ? GEWAEHLT : RUHIG}`}>
            {label}
          </a>
        ),
      )}
    </nav>
  );

  return (
    <header className="relative z-20 bg-white">
      <div className="mx-auto flex h-[4.25rem] max-w-[84rem] items-center gap-3 px-4 sm:gap-5 sm:px-8 lg:h-[4.75rem]">
        <Link href="/" aria-label={t("Lenguini Startseite", "Lenguini home")} className={`flex h-full shrink-0 items-center ${FOKUS}`}>
          {/* Die Marke: großer Tigerkopf links, daneben der Name in der Serife der Überschriften */}
          <Image src="/lenguini-kopf-tiger.webp" alt="" width={313} height={300} preload className="h-10 w-auto sm:h-12 lg:h-[3.4rem]" />
          <span aria-hidden="true" className={`ml-2 whitespace-nowrap pt-[0.12em] text-[1.4rem] sm:ml-2.5 sm:text-[1.65rem] leading-none text-[#1C120C] lg:text-[1.9rem] ${TITEL}`}>
            Lenguini
          </span>
        </Link>

        {lehrkraefteSichtbar && <nav aria-label={t("Ansicht wählen", "Choose a view")} className="flex shrink-0 flex-col justify-center border-l border-[#1C120C]/15 pl-4">
          {views.map(({ key, href, label }) => (
            <Link
              key={key}
              href={href}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return; // neuer Tab: hier bleibt alles, wie es ist
                angeklickt = key;
                setGewaehlt(key);
              }}
              aria-current={key === view ? "page" : undefined}
              className={`py-px ${ANSICHT} ${key === gewaehlt ? ANSICHT_AN : ""}`}
            >
              {label}
            </Link>
          ))}
        </nav>}

        {/* Ab 1200 px: die Reiter in der Leiste */}
        <div className="hidden h-full flex-1 justify-center lg:flex">{reiterListe}</div>
        <div className="flex-1 lg:hidden" />

        <div className="flex h-full shrink-0 items-center">
          <LanguageSwitcher />
        </div>
      </div>

      {/* Unter 1200 px: die Reiter in einer zweiten Zeile, auf dem Handy seitlich verschiebbar */}
      {reiterListe && (
        <div className="h-11 overflow-x-auto border-t border-[#1C120C]/8 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
          <div className="mx-auto flex h-full w-max px-5 sm:px-8">{reiterListe}</div>
        </div>
      )}
    </header>
  );
}
