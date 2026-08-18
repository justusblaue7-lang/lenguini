"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import type { HolidayEvent, Idiom, LangKey, Region } from "../../lib/lernwelten-data";
import Map, { Marker, AttributionControl, type MapRef } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";

interface CultureSectionProps {
  regions: Region[];
  idioms: Idiom[];
  holidays: HolidayEvent[];
  accentColor: string;
  /** Aus content.meta.key – bestimmt Lenguinis Trikot. Optional, damit ein
   *  vergessenes Durchreichen die Seite nicht zerlegt. */
  languageKey?: LangKey;
}

const MAP_PADDING = { top: 40, bottom: 40, left: 60, right: 60 } as const;

// Ein Outfit pro Sprache, nicht pro Stadt: vier Assets statt sechzehn, und
// das Trikot bleibt als Sprach-Signal lesbar, statt sich pro Klick zu ändern.
const LENGUINI_OUTFITS: Record<LangKey, string> = {
  de: "/lenguini/lenguini-de.png",
  en: "/lenguini/lenguini-en.png",
  es: "/lenguini/lenguini-es.png",
  fr: "/lenguini/lenguini-fr.png",
};

/**
 * Findet das schmalste Längengrad-Fenster, das alle Regionen enthält.
 *
 * Nötig, weil Längengrade zyklisch sind: Naives Min/Max liefert bei global
 * verteilten Städten (Sydney +151, New York −74) ein 225°-Fenster über
 * Eurasien statt des 135°-Fensters über den Pazifik – die Karte zoomt dann
 * auf den ganzen Globus heraus. Deshalb wird die größte Lücke zwischen
 * benachbarten Städten gesucht; das Komplement dieser Lücke ist der engste
 * Ausschnitt. Der Ostwert darf über 180 hinauslaufen, Mapbox liest das
 * korrekt als Überschreiten der Datumsgrenze.
 */
function computeBounds(regions: Region[]): [[number, number], [number, number]] {
  const lats = regions.map((r) => r.lat);
  const south = Math.min(...lats);
  const north = Math.max(...lats);

  const sorted = [...regions.map((r) => r.lng)].sort((a, b) => a - b);

  let gapStart = sorted[sorted.length - 1];
  let gapEnd = sorted[0] + 360;
  let widest = gapEnd - gapStart;

  for (let i = 0; i < sorted.length - 1; i++) {
    const gap = sorted[i + 1] - sorted[i];
    if (gap > widest) {
      widest = gap;
      gapStart = sorted[i];
      gapEnd = sorted[i + 1];
    }
  }

  const normalized = gapEnd % 360;
  const west = normalized > 180 ? normalized - 360 : normalized;
  const east = gapStart < west ? gapStart + 360 : gapStart;

  return [
    [west, south],
    [east, north],
  ];
}

function computeCenter(regions: Region[]) {
  const [[west, south], [east, north]] = computeBounds(regions);
  const lng = (west + east) / 2;
  return {
    longitude: lng > 180 ? lng - 360 : lng,
    latitude: (south + north) / 2,
  };
}

function PawPin({ active, color }: { active: boolean; color: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={active ? 26 : 20}
      height={active ? 26 : 20}
      className="transition-all duration-300"
      style={{ filter: "drop-shadow(0 2px 4px rgba(20,16,13,0.35))" }}
    >
      <ellipse cx="12" cy="16.2" rx="6" ry="5" fill={color} />
      <ellipse cx="4.8" cy="8.2" rx="2.3" ry="3" fill={color} />
      <ellipse cx="9.8" cy="5" rx="2.3" ry="3" fill={color} />
      <ellipse cx="14.6" cy="5" rx="2.3" ry="3" fill={color} />
      <ellipse cx="19.4" cy="8.2" rx="2.3" ry="3" fill={color} />
    </svg>
  );
}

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
  const [loaded, setLoaded] = useState(false);

  // Beim Städtewechsel zurücksetzen, sonst poppt das nächste Bild hart rein.
  useEffect(() => {
    setLoaded(false);
  }, [src]);

  return (
    <div className="relative aspect-[24/9] w-full overflow-hidden rounded-[1.5rem] border border-white/70 bg-[#EFE0CC] shadow-[0_22px_50px_rgba(80,45,24,0.14)]">
      <Image
        key={src}
        src={src}
        alt={`Panorama von ${cityName}`}
        fill
        sizes="(min-width: 1024px) 900px, 100vw"
        onLoad={() => setLoaded(true)}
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

export function CultureSection({
  regions,
  idioms,
  holidays,
  accentColor,
  languageKey,
}: CultureSectionProps) {
  const [selectedId, setSelectedId] = useState(regions[0]?.id ?? "");
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const mapRef = useRef<MapRef | null>(null);

  const selectedRegion = regions.find((r) => r.id === selectedId) ?? regions[0];
  const bounds = useMemo(() => computeBounds(regions), [regions]);
  const initialCenter = useMemo(() => computeCenter(regions), [regions]);

  // Fällt auf das deutsche Trikot zurück, falls die Prop fehlt oder einen
  // unbekannten Wert hat – besser ein falsches Outfit als ein leerer src.
  const lenguiniSrc = (languageKey && LENGUINI_OUTFITS[languageKey]) || LENGUINI_OUTFITS.de;

  // Panorama nur rendern, wenn wirklich ein Pfad in den Daten steht.
  const panoramaSrc = selectedRegion?.panorama?.trim() ? selectedRegion.panorama : null;

  // Reagiert auf Sprachwechsel (neue `regions`-Liste), falls die Komponente
  // wiederverwendet statt neu gemountet wird. `resize()` vor `fitBounds()`,
  // weil der Container seine Höhe über Tailwind bekommt und Mapbox sie sonst
  // gegen eine noch nicht vermessene Fläche rechnet.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.resize();
    map.fitBounds(bounds, { padding: MAP_PADDING, maxZoom: 11, duration: 600 });
  }, [bounds]);

  function toggleFlip(id: string) {
    setFlipped((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="grid gap-10">
      {/* Interaktive Karte */}
      <div>
        <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">Regionen entdecken</h3>
        <p className="mt-2 max-w-2xl text-sm text-[#6B3B24] sm:text-base">
          Lenguini war schon dort. Auf eine Pfote tippen und die jeweilige Region kennenlernen.
        </p>

        <p className="sr-only">
          Karte mit den Regionen {regions.map((r) => r.name).join(", ")}
        </p>

        <div className="mt-6 h-[220px] w-full overflow-hidden rounded-[1.75rem] border border-white/70 bg-[#FBF3E7] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] sm:h-[280px]">
          <Map
            ref={mapRef}
            mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
            initialViewState={{ ...initialCenter, zoom: 2 }}
            mapStyle="mapbox://styles/mapbox/light-v11"
            style={{ width: "100%", height: "100%" }}
            scrollZoom={false}
            cooperativeGestures
            onError={(e) => console.error("Mapbox error:", e.error?.message ?? e)}
            onLoad={() => {
              const map = mapRef.current;
              if (!map) return;
              map.resize();
              map.fitBounds(bounds, { padding: MAP_PADDING, maxZoom: 11, duration: 0 });
            }}
          >
            <AttributionControl compact />
            {regions.map((region) => {
              const isActive = region.id === selectedRegion?.id;
              return (
                <Marker key={region.id} longitude={region.lng} latitude={region.lat} anchor="bottom">
                  <button
                    type="button"
                    onClick={() => setSelectedId(region.id)}
                    aria-pressed={isActive}
                    aria-label={region.name}
                    className="cursor-pointer border-none bg-transparent p-0"
                  >
                    <PawPin active={isActive} color={isActive ? accentColor : "#8A6A4A"} />
                  </button>
                </Marker>
              );
            })}
          </Map>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {regions.map((region) => {
            const isActive = region.id === selectedRegion?.id;
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => setSelectedId(region.id)}
                aria-pressed={isActive}
                className="rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm"
                style={
                  isActive
                    ? { backgroundColor: accentColor, borderColor: accentColor, color: "#FFFFFF" }
                    : { backgroundColor: "transparent", borderColor: "rgba(0,0,0,0.12)", color: "#6B3B24" }
                }
              >
                {region.name}
              </button>
            );
          })}
        </div>

        {selectedRegion ? (
          <div className="mt-4 grid gap-4">
            {panoramaSrc ? (
              <CityPanorama
                src={panoramaSrc}
                cityName={selectedRegion.name}
                lenguiniSrc={lenguiniSrc}
                accentColor={accentColor}
              />
            ) : null}

            <div className="rounded-[1.5rem] border border-white/70 bg-white/60 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-xl">
              <p className="font-serif text-xl text-[#1C120C]">{selectedRegion.name}</p>
              <p className="mt-1 text-sm font-medium text-[#6B3B24]/80">{selectedRegion.teaser}</p>
              <p className="mt-3 text-sm leading-relaxed text-[#3A2A1E] sm:text-base">
                {selectedRegion.detail}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Redewendungen */}
      <div>
        <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">Redewendungen</h3>
        <p className="mt-2 max-w-2xl text-sm text-[#6B3B24] sm:text-base">
          Wörtlich genommen ergeben viele Redewendungen keinen Sinn – genau darin liegt der Charme. Karte
          antippen und die eigentliche Bedeutung aufdecken.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {idioms.map((idiom) => {
            const isFlipped = Boolean(flipped[idiom.id]);
            return (
              <button
                key={idiom.id}
                type="button"
                onClick={() => toggleFlip(idiom.id)}
                className="group text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ perspective: "1200px" }}
                aria-pressed={isFlipped}
              >
                <div
                  className="relative h-40 w-full transition-transform duration-500 sm:h-36"
                  style={{
                    transformStyle: "preserve-3d",
                    transform: isFlipped ? "rotateY(180deg)" : "none",
                  }}
                >
                  <div
                    className="absolute inset-0 flex flex-col justify-between rounded-[1.5rem] border border-white/70 bg-white/70 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl"
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/70">
                      Wörtlich
                    </span>
                    <p className="font-serif text-lg text-[#1C120C]">{idiom.phrase}</p>
                    <p className="text-sm text-[#6B3B24]/80">{idiom.literal}</p>
                  </div>
                  <div
                    className="absolute inset-0 flex flex-col justify-center rounded-[1.5rem] border border-white/70 p-5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
                    style={{
                      backfaceVisibility: "hidden",
                      transform: "rotateY(180deg)",
                      backgroundColor: accentColor,
                    }}
                  >
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">
                      Bedeutet eigentlich
                    </span>
                    <p className="mt-2 text-lg font-medium">{idiom.meaning}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Feiertage */}
      <div>
        <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">Feste & Feiertage</h3>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {holidays.map((holiday) => (
            <div
              key={holiday.id}
              className="rounded-[1.5rem] border border-white/70 bg-white/55 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-xl"
            >
              <span
                className="inline-block rounded-full px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-white"
                style={{ backgroundColor: accentColor }}
              >
                {holiday.month}
              </span>
              <p className="mt-2 font-serif text-base text-[#1C120C]">{holiday.name}</p>
              <p className="mt-1 text-sm leading-relaxed text-[#6B3B24]/80">{holiday.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
