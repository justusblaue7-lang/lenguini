"use client";

import Image from "next/image";
import { useState } from "react";
import type { LangKey, Region } from "../../lib/lernwelten-data";
import { useT } from "../../lib/i18n";
import { fluid } from "@/lib/fluid";

interface CultureSectionProps {
  regions: Region[];
  accentColor: string;
  /** Aus content.meta.key – bestimmt Lenguinis Trikot. Optional, damit ein
   *  vergessenes Durchreichen die Seite nicht zerlegt. */
  languageKey?: LangKey;
}

// Ein Outfit pro Sprache, nicht pro Stadt: vier Assets statt sechzehn, und
// das Trikot bleibt als Sprach-Signal lesbar, statt sich pro Klick zu ändern.
const LENGUINI_OUTFITS: Record<LangKey, string> = {
  de: "/lenguini/lenguini-de.png",
  en: "/lenguini/lenguini-en.png",
  es: "/lenguini/lenguini-es.png",
  fr: "/lenguini/lenguini-fr.png",
};

/**
 * Stadt-Panorama mit Lenguini im Vordergrund.
 *
 * Der Farb-Overlay ist keine Dekoration, sondern Notwendigkeit: Stockfotos
 * aus verschiedenen Quellen haben unterschiedliche Weißabgleiche und
 * Sättigungen. Ohne vereinheitlichende Tönung wirkt die Bildstrecke
 * zusammengesucht und bricht die sonst stringente Tigerpalette. Entsättigung
 * + leichtes Sepia + Accent-Multiply zieht alle Motive in denselben
 * Farbraum, sodass Lenguini als Illustration nicht vor Fotorealismus steht.
 *
 * Die Werte (0.72 / 0.16 / 0.17) sind Startwerte – je nach Fotomaterial
 * nachjustieren.
 *
 * Beide <Image>-Elemente sind gegen leere Pfade abgesichert: fehlt eine
 * Datei oder ein Datenfeld, wird das jeweilige Bild einfach nicht gerendert,
 * statt einen leeren src auszuliefern (der laut Next.js die ganze Seite
 * erneut laden lassen kann).
 */
function CityPanorama({
  src,
  cityName,
  lenguiniSrc,
  accentColor,
}: {
  src: string;
  cityName: string;
  lenguiniSrc?: string;
  accentColor: string;
}) {
  const t = useT();
  // Geladen ist immer nur das Bild, dessen `src` zuletzt gemeldet wurde: beim Städtewechsel
  // gilt es automatisch als ungeladen, sonst poppt das nächste Bild hart rein.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const loaded = loadedSrc === src;

  return (
    <div className="relative aspect-[24/9] w-full overflow-hidden rounded-[1.5rem] border border-white/70 bg-[#EFE0CC] shadow-[0_22px_50px_rgba(80,45,24,0.14)]">
      <Image
        key={src}
        src={src}
        alt={t(`Panorama von ${cityName}`, `Panorama of ${cityName}`)}
        fill
        sizes={fluid(900)}
        onLoad={() => setLoadedSrc(src)}
        className={`object-cover transition-all duration-700 ${
          loaded ? "scale-100 opacity-100" : "scale-105 opacity-0"
        }`}
        style={{ filter: "saturate(0.72) sepia(0.16) contrast(1.04)" }}
      />

      {/* Vereinheitlichende Tönung – zieht alle Fotos in den Tiger-Farbraum. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mix-blend-multiply"
        style={{ backgroundColor: accentColor, opacity: 0.17 }}
      />

      {/* Verankerung nach unten, damit Lenguini nicht zu schweben scheint. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,251,244,0.10)_0%,transparent_38%,rgba(28,18,12,0.28)_100%)]"
      />

      {lenguiniSrc ? (
        <div className="pointer-events-none absolute bottom-0 right-[6%] h-[76%]">
          <Image
            src={lenguiniSrc}
            alt=""
            aria-hidden="true"
            width={420}
            height={620}
            className={`h-full w-auto object-contain drop-shadow-[0_18px_28px_rgba(28,18,12,0.42)] transition-all duration-700 delay-150 ${
              loaded ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
            }`}
          />
        </div>
      ) : null}

      <div className="pointer-events-none absolute bottom-4 left-5">
        <p className="font-serif text-2xl tracking-[-0.02em] text-white drop-shadow-[0_2px_10px_rgba(28,18,12,0.6)] sm:text-3xl">
          {cityName}
        </p>
      </div>
    </div>
  );
}

export function CultureSection({ regions, accentColor, languageKey }: CultureSectionProps) {
  const t = useT();
  const [selectedId, setSelectedId] = useState(regions[0]?.id ?? "");

  const selectedRegion = regions.find((r) => r.id === selectedId) ?? regions[0];

  // Fällt auf das deutsche Trikot zurück, falls die Prop fehlt oder einen
  // unbekannten Wert hat – besser ein falsches Outfit als ein leerer src.
  const lenguiniSrc = (languageKey && LENGUINI_OUTFITS[languageKey]) || LENGUINI_OUTFITS.de;

  // Panorama nur rendern, wenn wirklich ein Pfad in den Daten steht.
  const panoramaSrc = selectedRegion?.panorama?.trim() ? selectedRegion.panorama : null;

  return (
    <div className="grid gap-10">
      {/* Regionen: Auswahl und Stadt-Panorama */}
      <div>
        <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">
          {t("Regionen entdecken", "Discover regions")}
        </h3>
        <p className="mt-2 max-w-2xl text-sm text-[#6B3B24] sm:text-base">
          {t("Lenguini war schon dort. Eine Region wählen und sie kennenlernen.", "Lenguini has already been there. Pick a region to discover it.")}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {regions.map((region) => {
            const isActive = region.id === selectedRegion?.id;
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => setSelectedId(region.id)}
                aria-pressed={isActive}
                className="rounded-full border px-3.5 py-2.5 text-xs font-semibold transition sm:py-1.5 sm:text-sm"
                style={
                  isActive
                    ? { backgroundColor: accentColor, borderColor: accentColor, color: "#FFFFFF" }
                    : { backgroundColor: "transparent", borderColor: "rgba(0,0,0,0.12)", color: "#6B3B24" }
                }
              >
                {t(region.name, region.nameEn)}
              </button>
            );
          })}
        </div>

        {selectedRegion ? (
          <div className="mt-4 grid gap-4">
            {panoramaSrc ? (
              <CityPanorama
                src={panoramaSrc}
                cityName={t(selectedRegion.name, selectedRegion.nameEn)}
                lenguiniSrc={lenguiniSrc}
                accentColor={accentColor}
              />
            ) : null}

            <div className="rounded-[1.5rem] border border-white/70 bg-white/60 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-xl">
              <p className="font-serif text-xl text-[#1C120C]">{t(selectedRegion.name, selectedRegion.nameEn)}</p>
              <p className="mt-1 text-sm font-medium text-[#6B3B24]/80">{t(selectedRegion.teaser, selectedRegion.teaserEn)}</p>
              <p className="mt-3 text-sm leading-relaxed text-[#6B3B24] sm:text-base">
                {t(selectedRegion.detail, selectedRegion.detailEn)}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
