import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "../Footer";

/**
 * Gemeinsame Hülle für Impressum, Datenschutz, AGB und Widerruf.
 *
 * Bewusst schlicht: eine Spalte, seriöse Lesebreite (max-w-2xl), dieselbe
 * warme Grundfarbe und Serifenüberschrift wie der Rest der Seite, aber ohne
 * jede Deko – Rechtstexte sind der eine Ort, an dem "ästhetisch minimalistisch"
 * schlicht "gut lesbar und schnell überflogen" bedeutet.
 */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <main className="relative min-h-screen bg-[#FFFCF7] text-[#1C120C]">
      <div className="mx-auto max-w-2xl px-6 py-16 sm:py-20">
        <Link
          href="/"
          className="inline-block py-2 text-sm font-semibold text-[#8F3A1F] transition hover:text-[#723018]"
        >
          ← Zur Startseite
        </Link>

        {/* lange Wörter trennen nur an den Wortfugen (weiche Trennstriche im Titel), statt auf schmalen Handys überzustehen */}
        <h1 lang="de" className="mt-6 break-words font-serif text-[2rem] leading-[1.05] tracking-[-0.03em] text-[#1C120C] [hyphens:manual] min-[360px]:text-4xl sm:text-5xl">
          {title}
        </h1>

        {updated ? (
          <p className="mt-3 text-sm text-[#3A1D12]/50">{updated}</p>
        ) : null}

        <div className="mt-10">{children}</div>
      </div>

      <Footer />
    </main>
  );
}

export function H2({ children }: { children: ReactNode }) {
  return (
    <h2 className="mt-10 font-serif text-2xl tracking-[-0.02em] text-[#1C120C] first:mt-0">
      {children}
    </h2>
  );
}

export function P({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 text-base leading-7 text-[#3A1D12]/85">{children}</p>
  );
}

export function LegalLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className="font-semibold text-[#8F3A1F] underline underline-offset-2 hover:text-[#723018]"
    >
      {children}
    </a>
  );
}
