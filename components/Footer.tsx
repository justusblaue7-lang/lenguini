"use client";

import Link from "next/link";
import { setConsent } from "@/lib/consent";
import { useT } from "@/lib/i18n";
import { MotionSwitch } from "./MotionSwitch";

/**
 * Ein einziger, immer gleicher Footer für die ganze Seite. Bewusst schmal
 * gehalten: die Mailadresse, drei Rechtslinks plus
 * "Cookie-Einstellungen" (öffnet den Hinweis zur Reichweitenmessung erneut),
 * eine Copyright-Zeile – mehr braucht ein Impressum an
 * Sichtbarkeit nicht, mehr würde von den eigentlichen Inhalten ablenken.
 *
 * Die Linkbeschriftungen selbst (Impressum/Datenschutz/AGB) bleiben bewusst
 * unübersetzt: Es sind feste deutsche Rechtsbegriffe, und die verlinkten
 * Seiten sind aus Gründen der Rechtssicherheit ebenfalls nur auf Deutsch
 * verfügbar – ein übersetztes Label würde auf einer deutschen Seite landen.
 */
const LEGAL_LINKS = [
  { href: "/impressum", label: "Impressum" },
  { href: "/datenschutz", label: "Datenschutz" },
  { href: "/agb", label: "AGB" },
];

export function Footer() {
  const t = useT();
  return (
    <footer className="relative border-t border-[#8F3A1F]/12 bg-[#FFFCF7] px-6 py-10">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 text-center">
        <nav
          aria-label={t("Kontakt und Rechtliches", "Contact and legal")}
          className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2"
        >
          <a href="mailto:lenguini_edu@icloud.com" className="inline-block py-2.5 text-sm font-semibold text-[#8F3A1F] transition hover:text-[#D0421B]">
            lenguini_edu@icloud.com
          </a>
          {LEGAL_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-block py-2.5 text-sm font-medium text-[#6B3B24] transition hover:text-[#8F3A1F]"
            >
              {link.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => setConsent(null)}
            className="inline-block py-2.5 text-sm font-medium text-[#6B3B24] transition hover:text-[#8F3A1F]"
          >
            Cookie-Einstellungen
          </button>
        </nav>

        <MotionSwitch />

        <p className="text-xs text-[#3A1D12]/45">
          © {new Date().getFullYear()} Lenguini · Justus Blaue
        </p>
      </div>
    </footer>
  );
}
