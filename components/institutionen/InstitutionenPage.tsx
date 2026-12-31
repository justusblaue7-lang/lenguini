"use client";

import { Footer } from "@/components/Footer";
import { ErklaerVideos } from "@/components/institutionen/ErklaerVideos";
import { Fragen } from "@/components/institutionen/Fragen";
import { GrainOverlay } from "@/components/GrainOverlay";
import { RoomsHeading } from "@/components/RoomsHeading";
import { SiteHeader } from "@/components/SiteHeader";
import { useT } from "@/lib/i18n";

/**
 * „Für Lehrkräfte“: Erklärvideo mit Kapiteln (ErklaerVideos) und häufige Fragen in Kurzform (Fragen).
 * Die Knöpfe zum Ausprobieren (Test-Server, Lernenden-Seite) sind seit 2026-12-31 nicht mehr auf der
 * Seite; der Test-Server bleibt unter /lehrkraft erreichbar (lib/schule/demo).
 */
export function InstitutionenPage() {
  const t = useT();

  return (
    <main id="top" className="relative min-h-screen overflow-x-clip bg-[#F4ECE0] text-[#1C120C]">
      <GrainOverlay />
      <SiteHeader view="institutionen" />

      <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-14 sm:pb-28 sm:pt-20 lg:pt-24">
        <RoomsHeading as="h1" sub={t("für Ihren Sprachunterricht", "for your language classes")} />
        <p className="mt-6 max-w-2xl text-base leading-7 text-[#6B3B24] sm:text-lg sm:leading-8">
          {t("Verbinden Sie Unterrichtsthemen mit interaktiven Projekten.", "Connect lesson topics with interactive projects.")}
        </p>

        <ErklaerVideos />
        <Fragen />
      </div>

      <Footer />
    </main>
  );
}
