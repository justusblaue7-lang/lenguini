"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type {
  CSSProperties,
  FormEvent,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import { GrainOverlay } from "@/components/GrainOverlay";
import { Footer } from "@/components/Footer";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { MotionSwitch } from "@/components/MotionSwitch";
import { TechniqueTrio } from "@/components/TechniqueTrio";
import { NeuroliniSection } from "@/components/neurolini/NeuroliniSection";
import { SituationRooms } from "@/components/situation-rooms/SituationRooms";
import { useT, useLocale, LERNWELT_META_EN, type Locale } from "@/lib/i18n";
import { reducedMotionNow, usePrefersReducedMotion } from "@/lib/motion";
import type { LangKey } from "@/lib/lernwelten-data";

// ---------------------------------------------------------------------------
// Hand-drawn landmark icons — untouched by design, only their container
// styling elsewhere changes.
// ---------------------------------------------------------------------------

/** Der rote Verlauf der Seite für hervorgehobene Wörter in Überschriften. */
const RED_GRADIENT = "bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent";

function BigBenIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 60 80"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
    >
      <path d="M22 78 L22 30 L38 30 L38 78" />
      <path d="M18 30 L18 20 L42 20 L42 30" />
      <path d="M18 20 L22 8 L38 8 L42 20" />
      <path d="M27 8 L27 3 M33 3 L33 8" />
      <path d="M22 45 L38 45 M22 60 L38 60" />
    </svg>
  );
}

function BrandenburgerTorIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 70 60"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
    >
      <path d="M5 58 L5 20 L65 20 L65 58" />
      <path d="M2 20 L68 20 L68 12 L2 12 Z" />
      <path d="M12 20 L12 58 M20 20 L20 58 M28 20 L28 58 M36 20 L36 58 M44 20 L44 58 M52 20 L52 58 M60 20 L60 58" />
      <path d="M28 2 L28 8 M32 4 L32 8 M36 2 L36 8 M40 4 L40 8" />
      <path d="M22 12 L22 4 L48 4 L48 12" />
    </svg>
  );
}

function SagradaFamiliaIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 90 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
    >
      <path d="M6 92 L84 92" />
      <path d="M18 92 L18 75 L26 65 L34 75 L34 92" />
      <path d="M38 92 L38 70 L46 55 L54 70 L54 92" />
      <path d="M58 92 L58 75 L66 65 L74 75 L74 92" />
      <circle cx="46" cy="60" r="3" />
      <path d="M46 55 L46 50" />
      <circle cx="46" cy="48" r="1.4" fill="currentColor" stroke="none" />

      <path d="M12 92 L15 33 M24 92 L21 33" />
      <path d="M13.5 45 L19.5 45 M13 58 L20 58 M12.5 71 L20.5 71 M12 84 L21 84" />
      <path d="M15 33 L21 33 L18 22 L15 33" />
      <circle cx="18" cy="19" r="1.8" />

      <path d="M28 92 L31 20 M40 92 L37 20" />
      <path d="M29.5 35 L38.5 35 M29 50 L39 50 M28.5 65 L39.5 65 M28 80 L40 80" />
      <path d="M31 20 L37 20 L34 9 L31 20" />
      <circle cx="34" cy="6" r="1.8" />

      <path d="M50 92 L53 20 M62 92 L59 20" />
      <path d="M51.5 35 L60.5 35 M51 50 L61 50 M50.5 65 L61.5 65 M50 80 L62 80" />
      <path d="M53 20 L59 20 L56 9 L53 20" />
      <circle cx="56" cy="6" r="1.8" />

      <path d="M66 92 L69 33 M78 92 L75 33" />
      <path d="M67.5 45 L73.5 45 M67 58 L75 58 M66.5 71 L75.5 71 M66 84 L75 84" />
      <path d="M69 33 L75 33 L72 22 L69 33" />
      <circle cx="72" cy="19" r="1.8" />
    </svg>
  );
}

function EiffelTurmIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 60 90"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
    >
      <path d="M30 3 L30 10" />
      <path d="M26 22 L30 10 L34 22" />
      <path d="M23 22 L37 22" />
      <path d="M26 22 L20 40 M34 22 L40 40" />
      <path d="M17 40 L43 40" />
      <path d="M20 40 Q12 65 6 86 M40 40 Q48 65 54 86" />
      <path d="M4 86 L56 86" />
      <path d="M13 86 Q30 58 47 86" />
      <path d="M20 40 L36 86 M40 40 L24 86" opacity="0.5" />
    </svg>
  );
}

/**
 * Vereinfachtes, wiedererkennbares Google-Meet-Symbol: vier Farbfelder im
 * Pinwheel um einen Mittelpunkt, durch eine abgerundete Umrandung geclippt.
 * Keine pixelgenaue Markenkopie, aber auf einen Blick als Video-Icon in den
 * bekannten Google-Farben lesbar – für den rein informativen Hinweis
 * "Unterricht findet hier statt" völlig ausreichend.
 */
function GoogleMeetIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <defs>
        <clipPath id="meetClip">
          <rect x="3" y="3" width="30" height="30" rx="9" />
        </clipPath>
      </defs>
      <g clipPath="url(#meetClip)">
        <rect x="3" y="3" width="30" height="30" fill="#FFFFFF" />
        <polygon points="18,18 3,3 33,3" fill="#00AC47" />
        <polygon points="18,18 33,3 33,33" fill="#2684FC" />
        <polygon points="18,18 33,33 3,33" fill="#FFBA00" />
        <polygon points="18,18 3,33 3,3" fill="#EA4335" />
        <circle cx="18" cy="18" r="5.5" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Content + design tokens
//
// Tiger palette, applied stringently across the page:
//   ink        #1C120C  – primary text / dark headings
//   ink-soft    #3A1D12  – secondary text
//   rust        #8F3A1F  – eyebrows, secondary accents, hover states
//   rust-deep   #723018  – pressed / hover-dark
//   orange      #F26A21  – primary brand orange
//   orange-mid  #D85A21  – buttons, mid gradient stop
//   ember       #D92F16 / #D7352A – accent gradient text (stripe red)
//   paper       #FFFBF4 / #FFF3EA – solid card surfaces (glass replaced with this)
//   cream       #EFE0CC / #F7F3EA / #FBF3E7 – section backgrounds
// The four language badges use tonal variants within this same family
// (charcoal → rust → orange → pale amber) instead of national flag colors,
// so the language grid still reads as four distinct choices without
// breaking the single tiger identity.
// ---------------------------------------------------------------------------

// Die vier Gradienten sind tonale Abstufungen INNERHALB der Tigerpalette
// (ink -> rust -> orange -> creme), keine Flaggenfarben — deckt sich mit dem
// Prinzip oben ("tonal variants... instead of national flag colors"). Jede
// Sprache bekommt eine eigene Temperatur, ohne die Familie zu verlassen;
// zusammen ergeben die vier Karten einen Verlauf von dunkel (DE) zu hell (FR).
const languages = [
  {
    href: "/deutsch",
    code: "DE",
    name: "Deutsch",
    subtitle: "Präzise & Ausdrucksstark",
    gradient: "from-[#1C120C] via-[#723018] to-[#F26A21]",
    icon: BrandenburgerTorIcon,
  },
  {
    href: "/englisch",
    code: "EN",
    name: "Englisch",
    subtitle: "Global & Selbstbewusst",
    gradient: "from-[#8F3A1F] via-[#D85A21] to-[#F6A160]",
    icon: BigBenIcon,
  },
  {
    href: "/spanisch",
    code: "ES",
    name: "Spanisch",
    subtitle: "Lebendig & Verbindend",
    gradient: "from-[#D92F16] via-[#F26A21] to-[#FBCBA0]",
    icon: SagradaFamiliaIcon,
  },
  {
    href: "/franzoesisch",
    code: "FR",
    name: "Französisch",
    subtitle: "Elegant & Inspirierend",
    gradient: "from-[#3A1D12] via-[#C65220] to-[#F7E4D2]",
    icon: EiffelTurmIcon,
  },
];

/** DE/EN/ES/FR-Code der `languages`-Einträge auf den lowercase LangKey von
 *  LERNWELT_META_EN gemappt – für die englischen Anzeigenamen/Claims. */
function langKey(code: string): LangKey {
  return code.toLowerCase() as LangKey;
}

/**
 * Die vier Regionen je Lernwelt – Name + Panorama-Foto (public/panorama/,
 * 24:9). Bewusst als schlanke lokale Kopie statt Import aus lernwelten-data.ts:
 * jene Datei zieht die kompletten A1–C2-Item-Bänke mit ins Landing-Bundle. Die
 * Namen/Pfade dort sind die Quelle der Wahrheit; hier reicht die Teilmenge, die
 * die Panorama-Karten (LernweltCard) für ihren Ken-Burns-Durchlauf brauchen.
 */
const lernweltRegions: Record<string, Array<{ name: string; nameEn: string; panorama: string }>> = {
  DE: [
    { name: "Berlin", nameEn: "Berlin", panorama: "/panorama/berlin.jpg" },
    { name: "München", nameEn: "Munich", panorama: "/panorama/muenchen.jpg" },
    { name: "Hamburg", nameEn: "Hamburg", panorama: "/panorama/hamburg.jpg" },
    { name: "Köln", nameEn: "Cologne", panorama: "/panorama/koeln.jpg" },
  ],
  EN: [
    { name: "London", nameEn: "London", panorama: "/panorama/london.jpg" },
    { name: "New York", nameEn: "New York", panorama: "/panorama/newyork.jpg" },
    { name: "Sydney", nameEn: "Sydney", panorama: "/panorama/sydney.jpg" },
    { name: "Dublin", nameEn: "Dublin", panorama: "/panorama/dublin.jpg" },
  ],
  ES: [
    { name: "Madrid", nameEn: "Madrid", panorama: "/panorama/madrid.jpg" },
    { name: "Barcelona", nameEn: "Barcelona", panorama: "/panorama/barcelona.jpg" },
    { name: "Sevilla", nameEn: "Seville", panorama: "/panorama/sevilla.jpg" },
    { name: "Buenos Aires", nameEn: "Buenos Aires", panorama: "/panorama/buenosaires.jpg" },
  ],
  FR: [
    { name: "Paris", nameEn: "Paris", panorama: "/panorama/paris.jpg" },
    { name: "Provence", nameEn: "Provence", panorama: "/panorama/provence.jpg" },
    { name: "Elsass", nameEn: "Alsace", panorama: "/panorama/elsass.jpg" },
    { name: "Québec", nameEn: "Québec", panorama: "/panorama/quebec.jpg" },
  ],
};

/**
 * Eine Lernwelt-Karte als lebendiges Fenster in die Sprache statt der bisherigen
 * flachen Verlaufs-Plakette:
 *
 *   - Das obere Feld zeigt echte Panorama-Fotos der vier Regionen und wandert
 *     im Ken-Burns-Takt durch alle vier (Auto-Advance nur im Viewport, pausiert
 *     unter dem Cursor – dort steuern die Punkte per Hover).
 *   - Cursor-Parallaxe: Foto und (stärker) die geätzte Landmarke verschieben
 *     sich gegen den Zeiger. Alles über CSS-Variablen am `<a>` – kein Re-Render
 *     pro Pointermove.
 *   - Marken-Tönung (`language.gradient`, multiply) hält die Sprach-Identität
 *     und den Textkontrast, damit Badge/Regionsname lesbar bleiben.
 *
 * `prefers-reduced-motion`: kein Auto-Advance, keine Parallaxe – die Karte zeigt
 * dann still das erste Regionsfoto (immer noch ein echtes Bild statt Verlauf).
 */
function LernweltCard({ language }: { language: (typeof languages)[number] }) {
  const t = useT();
  const reducedMotion = usePrefersReducedMotion();
  const regions = lernweltRegions[language.code] ?? [];
  const [region, setRegion] = useState(0);
  const cardRef = useRef<HTMLAnchorElement>(null);
  const hoveringRef = useRef(false);
  const inViewRef = useRef(false);

  useEffect(() => {
    if (reducedMotion || regions.length < 2) return;
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
      },
      { threshold: 0.35 },
    );
    observer.observe(el);

    const timer = window.setInterval(() => {
      if (!inViewRef.current || hoveringRef.current) return;
      setRegion((current) => (current + 1) % regions.length);
    }, 4200);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [reducedMotion, regions.length]);

  const handlePointerMove = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType !== "mouse" || reducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty(
      "--mx",
      `${(event.clientX - rect.left) / rect.width - 0.5}`,
    );
    event.currentTarget.style.setProperty(
      "--my",
      `${(event.clientY - rect.top) / rect.height - 0.5}`,
    );
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    hoveringRef.current = false;
    event.currentTarget.style.setProperty("--mx", "0");
    event.currentTarget.style.setProperty("--my", "0");
  };

  const activeRegion = regions[region];

  return (
    <Link
      ref={cardRef}
      href={language.href}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => {
        hoveringRef.current = true;
      }}
      onPointerLeave={handlePointerLeave}
      className="group relative flex min-h-[430px] w-full flex-col overflow-hidden rounded-[1.75rem] border border-[#8F3A1F]/12 bg-[#FFFBF4] shadow-[0_22px_50px_rgba(80,45,24,0.10)] transition duration-500 will-change-transform hover:-translate-y-2 hover:shadow-[0_34px_78px_rgba(80,45,24,0.20)] sm:min-h-[450px] md:w-auto"
    >
      {/* Panorama-Fenster */}
      <div className="relative h-48 overflow-hidden sm:h-52">
        {regions.map((entry, index) => (
          <div
            key={entry.panorama}
            aria-hidden={index !== region}
            className="absolute inset-0 transition-opacity duration-[1100ms] ease-out motion-reduce:transition-none"
            style={{ opacity: index === region ? 1 : 0 }}
          >
            {/* Sättigung als Einladung: das Panorama liegt in Ruhe leicht
                gedämpft (saturate-[0.82]) und blüht beim Hover auf – dieselbe
                Lesart wie beim Hero (entsättigt = im
                Hintergrund, gesättigt = im Fokus), hier: „komm näher". Bewusst
                kein volles grayscale – die Panoramen sollen im Ruhezustand
                weiter als echte Fotos erkennbar bleiben, nicht wie ein
                defektes Bild wirken. */}
            <div
              className="absolute inset-0 saturate-[0.82] transition-[transform,filter] duration-500 ease-out will-change-transform motion-reduce:!transform-none group-hover:saturate-[1.15]"
              style={{
                transform:
                  "translate3d(calc(var(--mx, 0) * 14px), calc(var(--my, 0) * 9px), 0) scale(1.16)",
              }}
            >
              <Image
                src={entry.panorama}
                alt=""
                fill
                sizes="(min-width: 768px) 340px, 100vw"
                loading="lazy"
                className="object-cover"
              />
            </div>
          </div>
        ))}

        {/* Marken-Tönung (hält die Farbfamilie) + Verläufe für Textkontrast.
            Das Foto zeigt die Landmarke bereits – eine zusätzliche Icon-Ätzung
            wäre hier nur Doppelung. */}
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${language.gradient} opacity-[0.32] mix-blend-multiply`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C120C]/58 via-[#1C120C]/6 to-[#1C120C]/12" />
        <GrainOverlay opacity={0.06} />

        <span className="absolute left-5 top-5 rounded-lg bg-white/22 px-2.5 py-1 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] backdrop-blur-md">
          {language.code}
        </span>

        {/* Aktive Region – rechts unten, damit das Medaillon links unten frei
            bleibt. Name oben, Fortschrittspunkte darunter. */}
        <div className="absolute bottom-4 right-5 flex flex-col items-end gap-1.5">
          <span className="flex items-center gap-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-white [text-shadow:0_1px_12px_rgba(0,0,0,0.6)]">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21s7-6.5 7-11a7 7 0 0 0-14 0c0 4.5 7 11 7 11Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            {t(activeRegion?.name ?? "", activeRegion?.nameEn ?? "")}
          </span>

          <span className="flex gap-1.5">
            {regions.map((entry, index) => (
              <span
                key={entry.panorama}
                onPointerEnter={() => {
                  if (!reducedMotion) setRegion(index);
                }}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  index === region ? "w-4 bg-white" : "w-1.5 bg-white/45"
                }`}
              />
            ))}
          </span>
        </div>
      </div>

      {/* Medaillon – überlappt Panorama und Kartenkörper */}
      <div className="relative z-10 -mt-9 ml-6 flex h-[70px] w-[70px] shrink-0 items-center justify-center rounded-full border-4 border-[#FFFBF4] shadow-[0_16px_34px_rgba(80,45,24,0.24)] transition duration-500 group-hover:-translate-y-1">
        <div className={`absolute inset-0 rounded-full bg-gradient-to-br ${language.gradient}`} />
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.5),transparent_55%)]" />
        <language.icon className="relative h-9 w-9 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.3)]" />
      </div>

      <div className="relative flex flex-1 flex-col px-6 pb-6 pt-3">
        <h3 className="text-2xl font-semibold tracking-tight text-[#1C120C] sm:text-3xl">
          {t(language.name, LERNWELT_META_EN[langKey(language.code)].name)}
        </h3>

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full border border-[#8F3A1F]/14 bg-white px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-[#8F3A1F]/75">
            A1 – C2
          </span>
          <span className="rounded-full border border-[#8F3A1F]/14 bg-white px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-[#8F3A1F]/75">
            {t("4 Regionen", "4 regions")}
          </span>
        </div>

        <div className="relative mt-auto flex items-center justify-between border-t border-[#8F3A1F]/10 pt-4">
          <span className="text-sm font-semibold text-[#8F3A1F]/65">
            {t("Lernwelt öffnen", "Open learning world")}
          </span>

          <span
            className={`flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${language.gradient} text-white shadow-[0_14px_30px_rgba(80,45,24,0.18)] transition duration-500 group-hover:translate-x-1 group-hover:-translate-y-0.5`}
          >
            →
          </span>
        </div>
      </div>
    </Link>
  );
}

const HERO_VISUAL_SRC = "/hero-visual.png";
// Grobe %-Position des Gehirns auf der 1672×941-Illustration für den
// Glow-Overlay – aus dem Bild abgelesen, keine Pixelgenauigkeit nötig, da
// rein ambient/dekorativ.
const HERO_BRAIN_GLOW = { left: 75, top: 51 };

// Funken, die beim Scroll-„Hochfahren" vom Fließband Richtung Gehirn steigen.
// Feste Choreografie (Position + Versatz), Sichtbarkeit über --hero-p.
const HERO_EMBERS = [
  { left: "33%", top: "60%", delay: "0s", size: 5 },
  { left: "39%", top: "50%", delay: "0.8s", size: 4 },
  { left: "45%", top: "63%", delay: "1.5s", size: 6 },
  { left: "51%", top: "47%", delay: "0.35s", size: 4 },
  { left: "57%", top: "57%", delay: "1.15s", size: 5 },
  { left: "63%", top: "45%", delay: "2s", size: 4 },
  { left: "69%", top: "53%", delay: "0.6s", size: 5 },
];

/**
 * Die Illustration aus dem Kundengespräch – aber als „Maschine, die anläuft",
 * nicht als Standbild:
 *
 *   - Scroll-„Hochfahren" per Sättigung statt Helligkeit: eine Ladefront wischt
 *     beim Vorbeiscrollen Farbe von links (entsättigtes, stumpfes Auswendig-
 *     lernen) nach rechts (das volle Spektrum des vernetzten Wissens) ins Bild.
 *     Farbe trägt hier die Bedeutung – entsättigt = totes Faktenwissen,
 *     gesättigt = verstandenes, verknüpftes Wissen – nicht nur Deko. Technisch
 *     zwei Ebenen derselben Bild-URL (ein Download, zwei Decodes): eine fest
 *     entsättigte Basis, darüber eine volltonige Kopie, deren `mask-image` dem
 *     Scroll-Fortschritt `--hero-p` folgt (CSS-Variable am Container, alle
 *     Ebenen leiten sich daraus ab – keine Re-Renders pro Frame).
 *   - Glühende Kante an der Ladefront, aufsteigende Funken vom Fließband, der
 *     Gehirn-Glow wächst mit dem Fortschritt.
 *   - Bleibt: Reveal-Einblendung, Ken-Burns-Atmen, Cursor-Parallaxe und das per
 *     Pointer geführte Marken-Spotlight.
 *
 * `prefers-reduced-motion`: `--hero-p` wird fest auf 1 gesetzt (Bild sofort voll
 * gesättigt), Funken/Kante sind per `motion-reduce:hidden` aus.
 */
function NeuroHeroVisual() {
  const t = useT();
  const [containerRef, visible] = useRevealOnScroll<HTMLDivElement>(0.2);
  const reducedMotion = usePrefersReducedMotion();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [spot, setSpot] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (reducedMotion) {
      el.style.setProperty("--hero-p", "1");
      return;
    }

    let frame: number | null = null;
    const update = () => {
      frame = null;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // 0, sobald die Oberkante bei ~82% der Viewporthöhe steht; 1, sobald sie
      // auf ~16% gestiegen ist. Dazwischen scrubbt die Ladefront durchs Bild.
      const progress = (vh * 0.82 - rect.top) / (vh * 0.66);
      el.style.setProperty(
        "--hero-p",
        Math.min(1, Math.max(0, progress)).toFixed(4),
      );
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [containerRef, reducedMotion]);

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    // Nur Maus: Touch feuert pointermove auch bei einem simplen Tap (der
    // Finger rutscht beim Aufsetzen minimal), aber nie ein zuverlässiges
    // pointerleave beim Loslassen – das Spotlight bliebe sonst dauerhaft an
    // der zuletzt berührten Stelle hängen.
    if (event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    setSpot({ left: px * 100, top: py * 100 });
    if (reducedMotion) return;
    setTilt({ x: px - 0.5, y: py - 0.5 });
  }

  function handlePointerLeave() {
    setSpot(null);
    setTilt({ x: 0, y: 0 });
  }

  return (
    <div className="relative">
      {/* Restwärme-Blur hinter der Illustration – sie soll auf der Seite
          „sitzen", nicht wie ein aufgeklebter Sticker wirken. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-10 -inset-y-10 rounded-[3rem] bg-[radial-gradient(ellipse_at_58%_48%,rgba(242,106,33,0.22)_0%,rgba(246,161,96,0.12)_45%,transparent_75%)] blur-2xl"
      />

      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative will-change-transform motion-reduce:!transform-none"
        style={{ transform: "translate3d(0, calc(var(--hero-p, 0) * -14px), 0)" }}
      >
        {/* 1672×941 – volle Bildfläche, nichts angeschnitten. */}
        <div
          className="relative w-full motion-safe:animate-hero-kenburns"
          style={{ aspectRatio: "1672 / 941" }}
        >
          {/* Basis: fest entsättigt – der Ausgangszustand "stumpfes
              Auswendiglernen", unabhängig vom Scroll-Fortschritt. */}
          <Image
            src={HERO_VISUAL_SRC}
            alt={t(
              "Illustration: Aus stumpfem Auswendiglernen am Fließband baut Lenguini ein leuchtendes, vernetztes Wissensnetz aus vier Lernprinzipien – Beschreiben, Anwenden, Hinterfragen, Ideen vernetzen.",
              "Illustration: from dull, assembly-line rote memorization, Lenguini builds a glowing, connected web of knowledge from four learning principles – describe, apply, question, connect ideas.",
            )}
            fill
            sizes="(min-width: 1024px) 1100px, 100vw"
            priority
            className={`object-contain transition-opacity duration-[1200ms] ease-out motion-reduce:transition-none ${
              visible ? "opacity-100" : "opacity-0"
            }`}
            style={{
              filter: "grayscale(1) brightness(0.94) contrast(1.06)",
              transform: `scale(1.04) translate3d(${tilt.x * -14}px, ${tilt.y * -8}px, 0)`,
              transition: "transform 400ms ease-out",
            }}
          />

          {/* Farb-Ebene: dieselbe Illustration in voller Sättigung – dieselbe
              src wie oben, also kein zweiter Download, nur ein zweites Decode.
              `mask-image` gibt sie von links nach rechts frei, der Stopp folgt
              --hero-p. Bei --hero-p=1 liegen beide Stopps jenseits von 100%,
              die Maske ist dann über die ganze Fläche deckend – voll gesättigt. */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-[1200ms] ${
              visible ? "opacity-100" : "opacity-0"
            }`}
            style={{
              maskImage:
                "linear-gradient(100deg, #000 calc(var(--hero-p, 0) * 132% - 24%), transparent calc(var(--hero-p, 0) * 132% - 4%))",
              WebkitMaskImage:
                "linear-gradient(100deg, #000 calc(var(--hero-p, 0) * 132% - 24%), transparent calc(var(--hero-p, 0) * 132% - 4%))",
            }}
          >
            <Image
              src={HERO_VISUAL_SRC}
              alt=""
              aria-hidden="true"
              fill
              sizes="(min-width: 1024px) 1100px, 100vw"
              className="object-contain"
              style={{
                transform: `scale(1.04) translate3d(${tilt.x * -14}px, ${tilt.y * -8}px, 0)`,
                transition: "transform 400ms ease-out",
              }}
            />
          </div>

          {/* Glühende Ladefront-Kante – nur in der Mitte des Scrubs sichtbar. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-[7%] w-[2px] mix-blend-screen motion-reduce:hidden"
            style={{
              left: "calc(var(--hero-p, 0) * 100%)",
              opacity: "calc(var(--hero-p, 0) * (1 - var(--hero-p, 0)) * 3.4)",
              background:
                "linear-gradient(to bottom, transparent, #FFD9A0 22%, #FF8A3D 78%, transparent)",
              boxShadow: "0 0 34px 12px rgba(255,150,60,0.5)",
            }}
          />

          {/* Funken vom Fließband Richtung Gehirn – tauchen mit dem Fortschritt auf. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 motion-reduce:hidden"
          >
            {HERO_EMBERS.map((ember, index) => (
              <span
                key={index}
                className="absolute rounded-full bg-[#FFC078] shadow-[0_0_10px_2px_rgba(255,150,60,0.7)] motion-safe:animate-hero-ember"
                style={{
                  left: ember.left,
                  top: ember.top,
                  width: ember.size,
                  height: ember.size,
                  animationDelay: ember.delay,
                  opacity: "calc((var(--hero-p, 0) - 0.12) * 1.7)",
                }}
              />
            ))}
          </div>

          {/* Cursor-geführtes Marken-Spotlight – macht das Bild aktiv
              interaktiv statt rein ambient. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 mix-blend-soft-light transition-opacity duration-300"
            style={{
              opacity: spot ? 1 : 0,
              background: spot
                ? `radial-gradient(circle at ${spot.left}% ${spot.top}%, rgba(255,150,60,0.95) 0%, rgba(217,47,22,0.55) 30%, transparent 62%)`
                : undefined,
            }}
          />

          {/* Gehirn-Glow: blendet mit dem Reveal ein, atmet per Keyframe – und
              WÄCHST zusätzlich mit dem Scroll-Fortschritt. */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute transition-opacity duration-[1400ms] ${
              visible ? "opacity-100" : "opacity-0"
            }`}
            style={{
              left: `${HERO_BRAIN_GLOW.left}%`,
              top: `${HERO_BRAIN_GLOW.top}%`,
              width: "34%",
              height: "56%",
              transform: "translate(-50%, -50%)",
            }}
          >
            <div
              className="h-full w-full rounded-full bg-[#F6A160] mix-blend-screen blur-[46px] motion-safe:animate-hero-glow"
              style={{ transform: "scale(calc(0.55 + var(--hero-p, 0) * 0.6))" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

type NavIconId = "concept" | "technique" | "world" | "pricing" | "contact";

const learningSequence: Array<{ de: string; en: string; icon: NavIconId }> = [
  { de: "Situation Rooms", en: "Situation Rooms", icon: "concept" },
  { de: "Lerntechniken", en: "Learning techniques", icon: "technique" },
  { de: "Lernwelten", en: "Learning worlds", icon: "world" },
  { de: "Konditionen", en: "Pricing", icon: "pricing" },
  { de: "Kontakt", en: "Contact", icon: "contact" },
];

/** Handgezeichnete Icons im selben Stil wie BigBenIcon/BrandenburgerTorIcon
 *  weiter oben (reines Stroke, kein Fill) – eins pro Nav-Kategorie. */
function NavCategoryIcon({ id, className }: { id: NavIconId; className?: string }) {
  const shared = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  switch (id) {
    case "concept":
      // Glühbirne – der Geistesblitz hinter dem Konzept.
      return (
        <svg {...shared}>
          <path d="M12 3.5c-3.3 0-6 2.6-6 5.9 0 2.1 1.1 3.5 2.1 4.5.6.6.9 1.1.9 1.8v.8h6v-.8c0-.7.3-1.2.9-1.8 1-1 2.1-2.4 2.1-4.5 0-3.3-2.7-5.9-6-5.9Z" />
          <path d="M9.5 19.3h5M10 21.3h4" />
        </svg>
      );
    case "technique":
      // Karteikarten-Stapel – Übung/Methode statt reiner Theorie.
      return (
        <svg {...shared}>
          <rect x="5.5" y="8.2" width="13" height="9.3" rx="1.8" transform="rotate(-4 12 12.8)" />
          <rect x="5.5" y="6.5" width="13" height="9.3" rx="1.8" fill="#FFFBF4" />
          <path d="M8.3 11.1h7.4M8.3 13.7h4.6" />
        </svg>
      );
    case "world":
      // Globus – die vier Lernwelten/Sprachen.
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="8.3" />
          <path d="M3.7 12h16.6M12 3.7c2.4 2.3 3.7 5.2 3.7 8.3s-1.3 6-3.7 8.3c-2.4-2.3-3.7-5.2-3.7-8.3s1.3-6 3.7-8.3Z" />
        </svg>
      );
    case "pricing":
      // Preisschild – Konditionen.
      return (
        <svg {...shared}>
          <path d="M12.3 3.6h5.1c1.1 0 2 .9 2 2v5.1c0 .5-.2 1-.6 1.4l-7.6 7.6c-.8.8-2 .8-2.8 0l-5.5-5.5c-.8-.8-.8-2 0-2.8l7.6-7.6c.4-.4.9-.6 1.4-.6Z" />
          <circle cx="16.3" cy="7.7" r="1.3" />
        </svg>
      );
    case "contact":
      // Papierflieger – die Nachricht ist unterwegs.
      return (
        <svg {...shared}>
          <path d="M20.3 3.7 3 10.6c-.5.2-.5.9 0 1.1l6.6 2.5 2.5 6.6c.2.5.9.5 1.1 0l7-16.6c.2-.5-.3-1-.9-.5Z" />
          <path d="M9.6 14.2 20.3 3.7" />
        </svg>
      );
  }
}

// Reihenfolge deckt sich 1:1 mit learningSequence UND mit der tatsächlichen
// Reihenfolge der Abschnitte auf der Seite – die Leiste führt damit
// chronologisch durch die Seite statt Ziele zu improvisieren.
// Hinweis zur Zuordnung: id="warum" trägt den Ansatz (Situation Rooms),
// id="konzept" die Lerntechniken (ConceptOrbit) – historisch
// benannt, aber genau so bewusst zugeordnet. Die Lerntechniken-Sektion enthält
// auch Neurolini: die drei Techniken an einem Wort, zum Zuschauen oder Selbstkochen.
const sequenceSectionIds = [
  "warum",
  "konzept",
  "sprachen",
  "konditionen",
  "kontakt",
] as const;

// "mindestens 6–7mm um den Cursor" (~26px) – großzügig bemessen für klare
// Sichtbarkeit, nicht als hartes Minimum. Der Farbverlauf zündet exakt an
// der Cursor-Position (nicht an der Zeilen-/Button-Mitte) und kühlt nach
// außen ab: Rot am Cursor, hell werdend bis zur Ruhefarbe außerhalb des
// Radius. `--spot-x`/`--spot-y` werden direkt per Ref gesetzt (kein
// State/Re-Render pro Pointermove), der Ruhezustand zeigt dank des weit
// außerhalb liegenden Default-Werts nur den äußersten (Ruhe-)Farbstopp.
const SPOTLIGHT_RADIUS = 74;
const SPOTLIGHT_FAR = -9999;

function spotlightGradient(restColor: string) {
  return `radial-gradient(circle ${SPOTLIGHT_RADIUS}px at var(--spot-x, ${SPOTLIGHT_FAR}px) var(--spot-y, ${SPOTLIGHT_FAR}px), #D92F16 0%, #E8604A 30%, #F26A21 62%, ${restColor} 100%)`;
}

function LearningSequenceBar() {
  const t = useT();
  const [activeIndex, setActiveIndex] = useState(0);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const suppressObserver = useRef(false);
  const suppressTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spotlightFrame = useRef<number | null>(null);
  // "Lerntechniken"/"Konditionen" sind zu lang für fünf
  // gleich breite Grid-Spalten auf schmalen Screens (sie wurden abgeschnitten).
  // Statt fester Spalten sizen die Buttons jetzt nach eigenem Inhalt, der
  // Indikator misst die aktive Position wie bei SegmentedToggle – dieselbe
  // Lehre wie dort: unterschiedlich lange Labels vertragen keine
  // Gleichbreiten-Annahme.
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  // Direkte DOM-Mutation statt State: bei 6 Buttons und hochfrequenten
  // Pointermove-Events spart das ein Re-Render pro Bewegung. rAF-throttled,
  // damit nicht mehr als einmal pro Frame gemessen/geschrieben wird. Nur
  // Maus: Touch feuert nie ein zuverlässiges pointerleave beim Loslassen,
  // das Spotlight bliebe sonst nach einem Tap an der Stelle hängen – der
  // aktive Zustand (Pille + gefülltes Icon) gibt auf Touch schon genug
  // Feedback.
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    const clientX = event.clientX;
    const clientY = event.clientY;
    if (spotlightFrame.current !== null) return;
    spotlightFrame.current = requestAnimationFrame(() => {
      spotlightFrame.current = null;
      buttonRefs.current.forEach((button) => {
        if (!button) return;
        const rect = button.getBoundingClientRect();
        button.style.setProperty("--spot-x", `${clientX - rect.left}px`);
        button.style.setProperty("--spot-y", `${clientY - rect.top}px`);
      });
    });
  };

  const handlePointerLeave = () => {
    buttonRefs.current.forEach((button) => {
      if (!button) return;
      button.style.setProperty("--spot-x", `${SPOTLIGHT_FAR}px`);
      button.style.setProperty("--spot-y", `${SPOTLIGHT_FAR}px`);
    });
  };

  const scrollToStep = (index: number) => {
    const target = document.getElementById(sequenceSectionIds[index]);
    if (!target) return;

    suppressObserver.current = true;
    if (suppressTimeout.current) clearTimeout(suppressTimeout.current);

    const prefersReducedMotion = reducedMotionNow();

    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });

    suppressTimeout.current = setTimeout(() => {
      suppressObserver.current = false;
    }, 900);
  };

  const activateStep = (index: number) => {
    setActiveIndex(index);
    buttonRefs.current[index]?.focus();
    scrollToStep(index);
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    let nextIndex = currentIndex;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % learningSequence.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex =
        (currentIndex - 1 + learningSequence.length) %
        learningSequence.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = learningSequence.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    activateStep(nextIndex);
  };

  // Bewusst kein IntersectionObserver mit Prozent-Threshold mehr: der
  // brauchte z. B. 20% der SECTION-eigenen Höhe sichtbar innerhalb einer
  // (durch rootMargin verkleinerten) Trigger-Zone. Auf kurzen Mobile-
  // Viewports bei gleichzeitig sehr hohen Sections (Lerntechniken mit Neurolini
  // deutlich über 1000px) ist dieses Verhältnis geometrisch unerfüllbar –
  // der Indikator blieb dann auf der zuletzt erfolgreich getriggerten
  // Section hängen, während man längst weitergescrollt war. Stattdessen:
  // welche Section überdeckt gerade eine feste Referenzlinie knapp unter
  // der oberen Kante (unter der sticky Bar)? Funktioniert unabhängig von
  // Section- und Viewport-Höhe. rAF-throttled wie die übrigen
  // scroll-getriebenen Messungen in dieser Datei.
  useEffect(() => {
    const sections = sequenceSectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (sections.length !== sequenceSectionIds.length) return;

    let frame: number | null = null;

    function updateActive() {
      frame = null;
      // Klebt die Leiste oben? Dann blendet ein Milchglas-Schleier darüber ein, damit kein
      // Inhalt im Spalt über der Leiste sichtbar durchrutscht (direkt am DOM, ohne Re-Render).
      const bar = barRef.current;
      if (bar) {
        const stuck = String(bar.getBoundingClientRect().top <= 17);
        if (bar.dataset.stuck !== stuck) bar.dataset.stuck = stuck;
      }
      if (suppressObserver.current) return;
      const referenceY = Math.min(window.innerHeight * 0.3, 220);
      let bestIndex = 0;
      for (let i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top <= referenceY) {
          bestIndex = i;
        }
      }
      setActiveIndex(bestIndex);
    }

    function scheduleUpdate() {
      if (frame !== null) return;
      frame = requestAnimationFrame(updateActive);
    }

    updateActive();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  // Miss die tatsächliche Position/Breite des aktiven Buttons (siehe
  // SegmentedToggle) statt sie aus dem Index zu errechnen – rein visuelle
  // Positionierung der Indikator-Pille, kein Scrollen.
  useEffect(() => {
    function measure() {
      const list = listRef.current;
      const button = buttonRefs.current[activeIndex];
      if (!list || !button) return;
      setIndicator({ left: button.offsetLeft, width: button.offsetWidth });
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeIndex]);

  // Zentriert den aktiven Button im horizontal scrollbaren Container – wichtig,
  // sobald der aktive Schritt auf schmalen Screens außerhalb des sichtbaren
  // Ausschnitts liegt. Bewusst NUR bei einer TATSÄCHLICHEN Änderung von
  // activeIndex (ein Ref mit dem zuletzt gesehenen Wert erkennt das zuverlässig,
  // auch wenn React – Strict Mode, Effect-Re-Runs – den Effect mehrfach feuert).
  //
  // Bewusst `list.scrollTo` auf dem Overflow-Container statt
  // `button.scrollIntoView`: scrollIntoView scrollt ALLE Scroll-Vorfahren mit,
  // also auch `window`. Wird es während des programmatischen Seiten-Scrolls von
  // `scrollToStep` ausgelöst (die Scrollspy hebt ihre Sperre nach 900ms, ein
  // weiter Sprung dauert länger), bricht der zweite Smooth-Scroll den ersten auf
  // halbem Weg ab – der Zielabschnitt wird nie ganz erreicht. Ein reiner
  // Horizontal-Scroll des Containers rührt `window` nicht an; zusätzlich pausiert
  // die Zentrierung, solange `suppressObserver` aktiv ist.
  const previousActiveIndexRef = useRef(activeIndex);
  useEffect(() => {
    if (previousActiveIndexRef.current === activeIndex) return;
    previousActiveIndexRef.current = activeIndex;
    if (suppressObserver.current) return;

    const list = listRef.current;
    const button = buttonRefs.current[activeIndex];
    if (!list || !button) return;

    const centeredLeft =
      button.offsetLeft - (list.clientWidth - button.offsetWidth) / 2;
    const maxLeft = list.scrollWidth - list.clientWidth;
    list.scrollTo({
      left: Math.max(0, Math.min(centeredLeft, maxLeft)),
      behavior: "smooth",
    });
  }, [activeIndex]);

  const progress =
    (activeIndex / (learningSequence.length - 1)) * 100;

  return (
    <div ref={barRef} className="group sticky top-4 z-30 mx-auto -mt-12 w-full max-w-[1040px] px-4 pb-6 transition-[opacity,transform] duration-500 ease-out data-[over=true]:pointer-events-none data-[over=true]:-translate-y-3 data-[over=true]:opacity-0 sm:-mt-14 sm:px-6 lg:-mt-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[-1rem] -z-10 h-[calc(100%-0.25rem)] w-screen -translate-x-1/2 bg-[#FFF8F1]/60 opacity-0 backdrop-blur-xl transition-opacity duration-300 [-webkit-mask-image:linear-gradient(180deg,#000_0%,#000_40%,transparent_100%)] [mask-image:linear-gradient(180deg,#000_0%,#000_40%,transparent_100%)] group-data-[stuck=true]:opacity-100"
      />
      <div className="relative isolate overflow-hidden rounded-[1.75rem] border border-white/62 bg-white/76 shadow-[inset_0_1px_0_rgba(255,255,255,0.82),0_22px_56px_rgba(80,45,24,0.17)] backdrop-blur-2xl">
        {/* Glas-Materiallicht + ein warmer Schein von rechts (Richtung
            "Kontakt" – das Ende der Sequenz). */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.44),rgba(255,255,255,0.04)_46%,rgba(242,106,33,0.09))]" />

        {indicator && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1.5 z-0 rounded-[1.4rem] border border-[#F26A21]/22 bg-gradient-to-b from-white to-[#FFF1E6] shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_12px_30px_rgba(198,82,32,0.16)] transition-[left,width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ left: indicator.left, width: indicator.width }}
          >
            {/* Der Tiger "reitet" auf dem Indikator mit – derselbe
                left/width-Übergang trägt ihn automatisch mit, kein
                zusätzliches Tracking nötig. Er markiert "hier bist du"
                genauso wie die Pille selbst, nur greifbarer. */}
            <div className="absolute -top-3 left-1/2 h-7 w-7 -translate-x-1/2 overflow-hidden rounded-full border-2 border-white shadow-[0_4px_12px_rgba(80,45,24,0.3)] sm:-top-3.5 sm:h-8 sm:w-8">
              <Image
                src="/lenguini-face.png"
                alt=""
                aria-hidden="true"
                width={64}
                height={64}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        )}

        <div
          ref={listRef}
          role="tablist"
          aria-label={t("Schritte des Lenguini Lernprozesses", "Steps of the Lenguini learning process")}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="relative z-10 flex gap-x-0.5 overflow-x-auto p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {learningSequence.map((step, index) => {
            const isActive = activeIndex === index;

            return (
              <button
                key={step.de}
                ref={(element) => {
                  buttonRefs.current[index] = element;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                onClick={() => activateStep(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className="group flex min-h-[52px] flex-none items-center justify-center gap-2 whitespace-nowrap rounded-[1.4rem] px-3 pb-[7px] pt-[5px] outline-none focus-visible:ring-2 focus-visible:ring-[#F26A21]/55 sm:min-h-[54px] sm:gap-2.5 sm:px-4 lg:px-[1.15rem]"
              >
                <span
                  aria-hidden="true"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-300 sm:h-[34px] sm:w-[34px] ${
                    isActive
                      ? "border-transparent bg-gradient-to-br from-[#F26A21] to-[#D92F16] text-white shadow-[0_8px_18px_rgba(217,47,22,0.34)]"
                      : "border-[#8F3A1F]/14 bg-[#FFFBF4] text-[#B0602E] group-hover:border-[#F26A21]/35 group-hover:text-[#D85A21]"
                  }`}
                >
                  <NavCategoryIcon id={step.icon} className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" />
                </span>

                <span
                  style={{ backgroundImage: spotlightGradient(isActive ? "#B4441C" : "#8A5C46") }}
                  className="bg-clip-text text-center text-[0.7rem] font-semibold tracking-[-0.01em] text-transparent sm:text-xs lg:text-[0.8rem]"
                >
                  {t(step.de, step.en)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Fortschritts-Schiene: wie weit trägt die Sequenz durch die Seite?
            Von overflow-hidden + rounded an den Enden dezent beschnitten,
            dadurch integriert statt aufgesetzt. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] bg-[#8F3A1F]/12"
        >
          <div
            className="h-full rounded-r-full bg-gradient-to-r from-[#F26A21] to-[#D92F16] transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lerntechniken-Demos: statt Fließtext über die drei Techniken zu erklären,
// zeigt jede ihre eigene kleine Praxis-Vignette. Gemeinsame Basis:
// `useRevealOnScroll` löst einmalig aus, sobald der Demo-Block in den
// Viewport scrollt (auch dann, wenn er beim Wechseln der Technik bereits
// sichtbar ist), `RevealIn` (siehe Hero weiter unten) staffelt die einzelnen
// Schritte darauf per transitionDelay.
// ---------------------------------------------------------------------------

// threshold=0: löst schon beim ersten sichtbaren Pixel aus. Die Demo-Blöcke
// sind teils deutlich höher als der Viewport – ein höherer threshold (z.B.
// 0.2 = 20% der Elementhöhe sichtbar) verfehlt bei so einem hohen Element
// leicht die Marke, gerade wenn direkt nach einem Klick auf eine andere
// Orbit-Bubble nur ein schmaler Streifen im Viewport steht.
function useRevealOnScroll<T extends HTMLElement>(threshold = 0) {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Kein rootMargin-Abzug: bei den hohen, mehrstufigen Demo-Blöcken reicht
    // nach einem Klick auf eine andere Orbit-Bubble oft nur ein schmaler
    // Streifen in den Viewport – ein negativer Bottom-Margin hätte genau den
    // je wieder aus der Trigger-Zone herausgeschnitten.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, visible] as const;
}

type SessionDuration = 50 | 80;
type SessionFrequency = "single" | "x4" | "x6" | "x8";

const durationOptions: { value: SessionDuration; label: string; labelEn: string }[] = [
  { value: 50, label: "50 Min", labelEn: "50 min" },
  { value: 80, label: "80 Min", labelEn: "80 min" },
];

const frequencyOptions: { value: SessionFrequency; label: string; labelEn: string }[] = [
  { value: "single", label: "Einzeln", labelEn: "Single" },
  { value: "x4", label: "4×", labelEn: "4×" },
  { value: "x6", label: "6×", labelEn: "6×" },
  { value: "x8", label: "8×", labelEn: "8×" },
];

// Preise je Einheit und Dauer. Einzelstunde: 25 € (50 Min.) bzw. 35 € (80 Min.); Monatspakete
// (4×, 6×, 8×): 50 Min. 89 €, 129 €, 159 € und 80 Min. 119 €, 189 €, 219 €.
const pricingTable: Record<SessionFrequency, Record<SessionDuration, number>> = {
  single: { 50: 25, 80: 35 },
  x4: { 50: 89, 80: 119 },
  x6: { 50: 129, 80: 189 },
  x8: { 50: 159, 80: 219 },
};
const sessionsPerPackage: Record<SessionFrequency, number> = { single: 1, x4: 4, x6: 6, x8: 8 };

function SegmentedToggle<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  // Der weiße Schieber folgt der TATSÄCHLICHEN Breite/Position des aktiven
  // Buttons statt eines gleichmäßigen Viertels/Halbs der Gesamtbreite:
  // "Einzeln" ist deutlich länger als "4×", ohne Messung würde der Schieber
  // an der falschen Stelle landen, sobald Labels unterschiedlich lang sind.
  useEffect(() => {
    function measure() {
      const container = containerRef.current;
      const button = buttonRefs.current[activeIndex];
      if (!container || !button) return;
      const containerBox = container.getBoundingClientRect();
      const buttonBox = button.getBoundingClientRect();
      setIndicator({ left: buttonBox.left - containerBox.left, width: buttonBox.width });
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeIndex, options.length]);

  return (
    <div ref={containerRef} className="relative inline-flex w-full rounded-full bg-white/10 p-1">
      {indicator ? (
        <div
          aria-hidden="true"
          className="absolute inset-y-1 rounded-full bg-white transition-[left,width] duration-300 ease-out"
          style={{ left: indicator.left, width: indicator.width }}
        />
      ) : null}
      {options.map((option, index) => (
        <button
          key={option.value}
          ref={(el) => {
            buttonRefs.current[index] = el;
          }}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={`relative z-10 flex-1 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition sm:text-sm ${
            value === option.value ? "text-[#14100D]" : "text-white/75 hover:text-white"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function PricingCalculator() {
  const t = useT();
  const [duration, setDuration] = useState<SessionDuration>(50);
  const [frequency, setFrequency] = useState<SessionFrequency>("x4");

  const isSingle = frequency === "single";
  const price = pricingTable[frequency][duration];
  const sessions = sessionsPerPackage[frequency];
  const localizedDurationOptions = durationOptions.map((o) => ({ value: o.value, label: t(o.label, o.labelEn) }));
  const localizedFrequencyOptions = frequencyOptions.map((o) => ({ value: o.value, label: t(o.label, o.labelEn) }));

  return (
    <div
      className="relative overflow-hidden rounded-[2rem] border border-black/10 p-8 shadow-[0_34px_78px_rgba(20,16,13,0.22)] sm:p-10"
      style={{
        background:
          "repeating-linear-gradient(115deg, rgba(242,106,33,0.10) 0px, rgba(242,106,33,0.10) 10px, transparent 10px, transparent 34px), radial-gradient(140% 120% at 100% 100%, #F26A21 0%, #7A3410 26%, #14100D 60%), #0B0908",
      }}
    >
      <GrainOverlay opacity={0.06} blend="overlay" />
      <div className="relative flex h-full flex-col justify-between gap-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F0997B]">
            {t("Klare Konditionen, live berechnet", "Clear pricing, calculated live")}
          </p>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <span className="w-20 shrink-0 text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
              {t("Dauer", "Duration")}
            </span>
            <div className="max-w-[220px]">
              <SegmentedToggle options={localizedDurationOptions} value={duration} onChange={setDuration} />
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <span className="w-20 shrink-0 text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
              {t("Frequenz", "Frequency")}
            </span>
            <div className="max-w-[280px]">
              <SegmentedToggle options={localizedFrequencyOptions} value={frequency} onChange={setFrequency} />
            </div>
          </div>
          <p className="mt-2 text-xs text-white/40">
            {t("4×, 6× oder 8× im Monat – du wählst die Taktung.", "4×, 6×, or 8× a month – you choose the cadence.")}
          </p>
        </div>

        <div>
          <p className="font-serif text-5xl text-white sm:text-6xl">
            {price} €
            <span className="ml-2 font-sans text-sm font-medium text-[#F0997B]">
              {isSingle ? t("einmalig", "one-time") : t("/ Monat", "/ month")}
            </span>
          </p>
          <p className="mt-2 text-sm text-white/50">
            {sessions} × {duration} {t("Min.", "min")}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Booking: replaces the previously dead "Erstgespräch vereinbaren" button.
// No backend required — composes a pre-filled mailto to lenguini_edu@icloud.com
// so it works the moment this file is dropped into the project. The date
// picker below selects a *Wunschtermin* (preference), not a confirmed slot —
// there is no calendar backend wired up, and the copy says so honestly.
// This is the one deliberate, purposeful use of a blurred backdrop: an
// overlay that genuinely floats above the page, not decoration.
// ---------------------------------------------------------------------------

const TOPIC_OPTIONS = [
  "Grammatik",
  "Wortschatz",
  "Aussprache & Sprechen",
  "Hörverständnis",
  "Schreiben",
  "Prüfungsvorbereitung",
  "Business-Sprache",
  "Reise & Alltag",
] as const;

const TOPIC_OPTIONS_EN = [
  "Grammar",
  "Vocabulary",
  "Pronunciation & speaking",
  "Listening comprehension",
  "Writing",
  "Exam preparation",
  "Business language",
  "Travel & everyday life",
] as const;

const GOAL_OPTIONS = [
  "Note verbessern",
  "Flüssiger sprechen",
  "Prüfung bestehen (z. B. Abitur, Sprachzertifikat)",
  "Sicherer im Beruf kommunizieren",
  "Fit werden für Auslandsaufenthalt",
  "Nach längerer Pause wieder einsteigen",
  "Grundlagen von null aufbauen",
] as const;

const GOAL_OPTIONS_EN = [
  "Improve my grade",
  "Speak more fluently",
  "Pass an exam (e.g. Abitur, language certificate)",
  "Communicate more confidently at work",
  "Get ready for time abroad",
  "Get back into it after a long break",
  "Build the basics from zero",
] as const;

// Sprechstunden für den kostenlosen Kennenlerncall: Wochentag (JS-Index,
// 0 = Sonntag) → Start-/Endstunde des Buchungsfensters. Einziger Ort, an dem
// sich die Verfügbarkeit ändert – Tage und Zeitraster unten leiten sich
// ausschließlich hieraus ab.
const BOOKING_AVAILABILITY: Partial<Record<number, { startHour: number; endHour: number }>> = {
  0: { startHour: 10, endHour: 20 }, // Sonntag
  2: { startHour: 15, endHour: 20 }, // Dienstag
  3: { startHour: 15, endHour: 20 }, // Mittwoch
  5: { startHour: 15, endHour: 20 }, // Freitag
};

interface BookingSlot {
  start: string;
  end: string;
}

/**
 * 25-Minuten-Termine im Halbstundentakt für einen Wochentag: xx:00–xx:25,
 * dann xx:30–xx:55, dann die nächste volle Stunde – 5 Minuten Puffer nach
 * jedem Termin, deckungsgleich mit der Dauer des Erstgesprächs selbst. Leer,
 * falls an diesem Wochentag keine Sprechstunde stattfindet.
 */
function buildDaySlots(weekday: number): BookingSlot[] {
  const window = BOOKING_AVAILABILITY[weekday];
  if (!window) return [];
  const slots: BookingSlot[] = [];
  for (let hour = window.startHour; hour < window.endHour; hour += 1) {
    const h = String(hour).padStart(2, "0");
    slots.push({ start: `${h}:00`, end: `${h}:25` });
    slots.push({ start: `${h}:30`, end: `${h}:55` });
  }
  return slots;
}

// Nächste `count` Tage ab morgen, an denen laut BOOKING_AVAILABILITY
// überhaupt eine Sprechstunde stattfindet.
function buildUpcomingDays(count: number): Date[] {
  const days: Date[] = [];
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() + 1);

  while (days.length < count) {
    if (cursor.getDay() in BOOKING_AVAILABILITY) {
      days.push(new Date(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function formatDayShort(date: Date, locale: Locale = "de") {
  const intlLocale = locale === "de" ? "de-DE" : "en-GB";
  return {
    weekday: date.toLocaleDateString(intlLocale, { weekday: "short" }),
    day: date.toLocaleDateString(intlLocale, { day: "2-digit", month: "2-digit" }),
  };
}

function formatDayLong(date: Date, locale: Locale = "de") {
  const intlLocale = locale === "de" ? "de-DE" : "en-GB";
  return date.toLocaleDateString(intlLocale, {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });
}

function ToggleChip({
  label,
  selected,
  onToggle,
}: {
  label: string;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={`rounded-xl border px-3.5 py-2 text-left text-sm font-semibold transition duration-200 ${
        selected
          ? "border-[#F26A21] bg-[#F26A21] text-white shadow-[0_10px_22px_rgba(242,106,33,0.25)]"
          : "border-[#8F3A1F]/18 bg-white text-[#3A1D12]/75 hover:border-[#8F3A1F]/35"
      }`}
    >
      {label}
    </button>
  );
}

function FormSection({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-[#8F3A1F]/10 pt-5 first:border-t-0 first:pt-0">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/70">
        {label}
      </p>
      {hint && <p className="mt-1 text-xs text-[#3A1D12]/50">{hint}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

function BookingModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const [step, setStep] = useState<"form" | "success">("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [hasLearningDifficulty, setHasLearningDifficulty] = useState<"yes" | "no" | null>(null);
  const [learningDifficultyDetails, setLearningDifficultyDetails] = useState("");
  const [freeMessage, setFreeMessage] = useState("");
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<BookingSlot | null>(null);
  const [days] = useState(() => buildUpcomingDays(12));
  const firstFieldRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const focusTimeout = setTimeout(() => firstFieldRef.current?.focus(), 50);

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      clearTimeout(focusTimeout);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      // Beim Schließen zurück auf den Formularschritt – so startet das Modal
      // beim nächsten Öffnen frisch, auch wenn es zuletzt auf der
      // Erfolgsansicht verlassen wurde (Reset im Cleanup statt synchron im
      // Effekt-Body, das löst sonst eine Kaskaden-Render-Warnung aus).
      setStep("form");
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleInArray = (
    value: string,
    list: string[],
    setList: (next: string[]) => void,
  ) => {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const canSubmit = name.trim().length > 0 && email.trim().length > 0 && selectedLanguages.length > 0;

  const buildMailtoHref = () => {
    const subject = `Erstgespräch-Anfrage – ${selectedLanguages.join(", ") || "Sprache offen"}`;

    const terminLine =
      selectedDayIndex !== null && selectedSlot
        ? `${formatDayLong(days[selectedDayIndex])}, ${selectedSlot.start}–${selectedSlot.end} Uhr`
        : "kein Wunschtermin ausgewählt";

    const learningDifficultyLine =
      hasLearningDifficulty === "yes"
        ? `Ja – ${learningDifficultyDetails.trim() || "keine Details angegeben"}`
        : hasLearningDifficulty === "no"
          ? "Nein"
          : "keine Angabe";

    const body = [
      `Name: ${name || "–"}`,
      `E-Mail: ${email || "–"}`,
      `Zielsprache(n): ${selectedLanguages.join(", ") || "–"}`,
      `Themen, wichtigstes zuerst: ${selectedTopics.join(" > ") || "–"}`,
      `Ziel: ${selectedGoals.join(", ") || "–"}`,
      `Lernschwäche: ${learningDifficultyLine}`,
      `Wunschtermin: ${terminLine}`,
      "",
      "Nachricht:",
      freeMessage.trim() || "–",
    ].join("\n");

    return `mailto:lenguini_edu@icloud.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    window.location.href = buildMailtoHref();
    setStep("success");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-[#1A1210]/62 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-[#8F3A1F]/14 bg-[#FFFBF4] shadow-[0_40px_100px_rgba(26,18,13,0.35)]"
      >
        <div className="relative shrink-0 bg-gradient-to-br from-[#F26A21] via-[#D85A21] to-[#8F3A1F] px-7 py-6">
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Schließen", "Close")}
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl bg-white/18 text-white transition hover:bg-white/28"
          >
            ✕
          </button>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/75">
            {t("Kostenlos · 25 Minuten", "Free · 25 minutes")}
          </p>
          <h3 id="booking-modal-title" className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-white">
            {t("Erstgespräch anfragen", "Request an intro call")}
          </h3>
        </div>

        {step === "form" ? (
          <form onSubmit={handleSubmit} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-7 py-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="booking-name" className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8F3A1F]/70">
                  {t("Name", "Name")} *
                </label>
                <input
                  ref={firstFieldRef}
                  id="booking-name"
                  type="text"
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t("Dein Name", "Your name")}
                  className="mt-2 w-full rounded-xl border border-[#8F3A1F]/18 bg-white px-4 py-2.5 text-[#1C120C] outline-none transition focus:border-[#F26A21] focus:ring-2 focus:ring-[#F26A21]/25"
                />
              </div>

              <div>
                <label htmlFor="booking-email" className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8F3A1F]/70">
                  {t("E-Mail", "Email")} *
                </label>
                <input
                  id="booking-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={t("du@beispiel.de", "you@example.com")}
                  className="mt-2 w-full rounded-xl border border-[#8F3A1F]/18 bg-white px-4 py-2.5 text-[#1C120C] outline-none transition focus:border-[#F26A21] focus:ring-2 focus:ring-[#F26A21]/25"
                />
              </div>
            </div>

            <FormSection label={`${t("Zielsprache(n)", "Target language(s)")} *`} hint={t("Mehrfachauswahl möglich.", "Multiple selection possible.")}>
              <div className="flex flex-wrap gap-2">
                {languages.map((lang) => (
                  <ToggleChip
                    key={lang.code}
                    label={t(lang.name, LERNWELT_META_EN[langKey(lang.code)].name)}
                    selected={selectedLanguages.includes(lang.name)}
                    onToggle={() =>
                      toggleInArray(lang.name, selectedLanguages, setSelectedLanguages)
                    }
                  />
                ))}
              </div>
            </FormSection>

            <FormSection
              label={t("Kurze Beschreibung zum Schüler", "Brief description of the student")}
              hint={t("Themen, Klick-Reihenfolge = Priorität.", "Topics, click order = priority.")}
            >
              <div className="flex flex-wrap gap-2">
                {TOPIC_OPTIONS.map((topic, index) => (
                  <ToggleChip
                    key={topic}
                    label={t(topic, TOPIC_OPTIONS_EN[index])}
                    selected={selectedTopics.includes(topic)}
                    onToggle={() => toggleInArray(topic, selectedTopics, setSelectedTopics)}
                  />
                ))}
              </div>
              {selectedTopics.length > 0 && (
                <p className="mt-3 text-xs leading-5 text-[#8F3A1F]/70">
                  {t("Priorität:", "Priority:")}{" "}
                  {selectedTopics
                    .map((topic, index) => `${index + 1}. ${t(topic, TOPIC_OPTIONS_EN[TOPIC_OPTIONS.indexOf(topic as (typeof TOPIC_OPTIONS)[number])])}`)
                    .join("  ·  ")}
                </p>
              )}

              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#8F3A1F]/70">
                {t("Ziel", "Goal")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {GOAL_OPTIONS.map((goal, index) => (
                  <ToggleChip
                    key={goal}
                    label={t(goal, GOAL_OPTIONS_EN[index])}
                    selected={selectedGoals.includes(goal)}
                    onToggle={() => toggleInArray(goal, selectedGoals, setSelectedGoals)}
                  />
                ))}
              </div>

              <div className="mt-5">
                <label htmlFor="booking-message" className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8F3A1F]/70">
                  {t("Eigene Nachricht", "Your own message")}
                </label>
                <p className="mt-1 text-xs text-[#3A1D12]/50">
                  {t("Passt nichts von oben? Kurz frei beschreiben.", "Nothing above quite fits? Describe it freely.")}
                </p>
                <textarea
                  id="booking-message"
                  rows={3}
                  value={freeMessage}
                  onChange={(event) => setFreeMessage(event.target.value)}
                  placeholder={t("Worum geht's genau?", "What's it about exactly?")}
                  className="mt-2 w-full resize-none rounded-xl border border-[#8F3A1F]/18 bg-white px-4 py-2.5 text-[#1C120C] outline-none transition focus:border-[#F26A21] focus:ring-2 focus:ring-[#F26A21]/25"
                />
              </div>
            </FormSection>

            <FormSection label={t("Lernschwächen", "Learning difficulties")}>
              <div className="flex gap-2">
                <ToggleChip
                  label={t("Nein", "No")}
                  selected={hasLearningDifficulty === "no"}
                  onToggle={() => setHasLearningDifficulty("no")}
                />
                <ToggleChip
                  label={t("Ja", "Yes")}
                  selected={hasLearningDifficulty === "yes"}
                  onToggle={() => setHasLearningDifficulty("yes")}
                />
              </div>
              {hasLearningDifficulty === "yes" && (
                <textarea
                  rows={2}
                  value={learningDifficultyDetails}
                  onChange={(event) => setLearningDifficultyDetails(event.target.value)}
                  placeholder={t("Welche? z. B. LRS, ADHS, Konzentrationsschwierigkeiten …", "Which one(s)? e.g. dyslexia, ADHD, difficulty concentrating …")}
                  className="mt-3 w-full resize-none rounded-xl border border-[#8F3A1F]/18 bg-white px-4 py-2.5 text-[#1C120C] outline-none transition focus:border-[#F26A21] focus:ring-2 focus:ring-[#F26A21]/25"
                />
              )}
            </FormSection>

            <FormSection
              label={t("Wunschtermin für den Kennenlerncall", "Preferred time for the intro call")}
              hint={t("Vorschlag, keine feste Buchung — wir bestätigen per Mail.", "A suggestion, not a fixed booking — we'll confirm by email.")}
            >
              {/* Kalender-Karte im Lenguini-Look: Tage in einem horizontal
                  scrollbaren Streifen (12 Tage, ~4–5 passen auf einen
                  Mobile-Screen – die rechte Kante fadet bewusst statt hart
                  abzuschneiden, das signalisiert "geht weiter" ohne
                  Scroll-Pfeile), darunter das Zeitraster des gewählten Tages.
                  Beide Ebenen teilen sich denselben Verlaufshintergrund und
                  dieselbe Gradient-Sprache wie der Rest der Seite. */}
              <div className="rounded-2xl border border-[#8F3A1F]/14 bg-gradient-to-br from-white to-[#FBEEDD]/70 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                <div
                  className="flex gap-2.5 overflow-x-auto pb-1"
                  style={{
                    WebkitMaskImage:
                      "linear-gradient(to right, black calc(100% - 28px), transparent)",
                    maskImage:
                      "linear-gradient(to right, black calc(100% - 28px), transparent)",
                  }}
                >
                  {days.map((day, index) => {
                    const { weekday, day: dayLabel } = formatDayShort(day, locale);
                    const isSelected = selectedDayIndex === index;
                    return (
                      <button
                        key={day.toISOString()}
                        type="button"
                        onClick={() => {
                          setSelectedDayIndex(index);
                          setSelectedSlot(null);
                        }}
                        aria-pressed={isSelected}
                        className={`relative flex shrink-0 flex-col items-center gap-0.5 rounded-2xl border px-4 py-3 transition-all duration-300 active:scale-95 ${
                          isSelected
                            ? "-translate-y-0.5 border-transparent bg-gradient-to-br from-[#D92F16] via-[#D7352A] to-[#F26A21] text-white shadow-[0_16px_32px_rgba(215,53,42,0.32)]"
                            : "border-[#8F3A1F]/16 bg-white text-[#3A1D12]/80 hover:-translate-y-0.5 hover:border-[#F26A21]/45 hover:shadow-[0_10px_22px_rgba(143,58,31,0.14)]"
                        }`}
                      >
                        <span
                          className={`text-[0.62rem] font-bold uppercase tracking-[0.12em] ${
                            isSelected ? "text-white/80" : "text-[#8F3A1F]/55"
                          }`}
                        >
                          {weekday}
                        </span>
                        <span className="text-base font-bold leading-none">{dayLabel}</span>
                        {isSelected && (
                          <span
                            aria-hidden="true"
                            className="mt-1 h-1.5 w-1.5 rounded-full bg-white"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedDayIndex !== null && (
                  <div className="mt-4 border-t border-[#8F3A1F]/10 pt-4">
                    <div
                      className="max-h-[13rem] overflow-y-auto pr-1"
                      style={{
                        WebkitMaskImage:
                          "linear-gradient(to bottom, black calc(100% - 20px), transparent)",
                        maskImage:
                          "linear-gradient(to bottom, black calc(100% - 20px), transparent)",
                      }}
                    >
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {buildDaySlots(days[selectedDayIndex].getDay()).map((slot) => {
                          const isSelected = selectedSlot?.start === slot.start;
                          return (
                            <button
                              key={slot.start}
                              type="button"
                              onClick={() => setSelectedSlot(slot)}
                              aria-pressed={isSelected}
                              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold tabular-nums transition-all duration-200 active:scale-95 ${
                                isSelected
                                  ? "border-transparent bg-gradient-to-r from-[#F26A21] to-[#D7352A] text-white shadow-[0_10px_22px_rgba(242,106,33,0.3)]"
                                  : "border-[#8F3A1F]/16 bg-white text-[#3A1D12]/78 hover:-translate-y-0.5 hover:border-[#F26A21]/45"
                              }`}
                            >
                              {isSelected && <span aria-hidden="true">✓</span>}
                              {slot.start}–{slot.end}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {selectedDayIndex !== null && selectedSlot && (
                <p className="mt-3 text-xs font-semibold text-[#8F3A1F]">
                  ✓{" "}
                  {t(
                    `Wunschtermin: ${formatDayLong(days[selectedDayIndex])}, ${selectedSlot.start}–${selectedSlot.end} Uhr`,
                    `Preferred time: ${formatDayLong(days[selectedDayIndex], locale)}, ${selectedSlot.start}–${selectedSlot.end}`,
                  )}
                </p>
              )}
            </FormSection>

            <div className="pt-1">
              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full rounded-xl bg-[#1C120C] px-5 py-3.5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-[#2A1A12] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
              >
                {t("Anfrage per Mail senden", "Send request by email")}
              </button>

              <p className="mt-3 text-center text-xs text-[#3A1D12]/55">
                {t("* Pflichtfelder · öffnet dein Mail-Programm, adressiert an lenguini_edu@icloud.com", "* Required fields · opens your email app, addressed to lenguini_edu@icloud.com")}
              </p>
            </div>
          </form>
        ) : (
          <div className="overflow-y-auto px-7 py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F26A21]/12 text-2xl text-[#F26A21]">
              ✓
            </div>
            <h4 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-[#1C120C]">
              {t("Fast geschafft.", "Almost done.")}
            </h4>
            <p className="mt-2 text-sm leading-6 text-[#3A1D12]/70">
              {t("Dein Mail-Programm sollte sich gerade geöffnet haben. Falls nicht, schreib uns direkt an", "Your email app should have just opened. If not, write to us directly at")}{" "}
              <a
                href="mailto:lenguini_edu@icloud.com"
                className="font-semibold text-[#8F3A1F] underline underline-offset-2"
              >
                lenguini_edu@icloud.com
              </a>
              .
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-xl border border-[#8F3A1F]/20 px-5 py-2.5 text-sm font-semibold text-[#8F3A1F] transition hover:bg-[#8F3A1F]/6"
            >
              {t("Schließen", "Close")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tutor-Werdegang: vertikaler Zeitstrahl in der Kontakt-Sektion. Numerierung
// entfällt bewusst — die Chronologie selbst (Jahreszahl je Station) trägt die
// Ordnung, ein zusätzliches 01/02/03 wäre redundant.
// ---------------------------------------------------------------------------

type TimelineStation = {
  period: string;
  periodEn: string;
  title: string;
  titleEn: string;
  place: string;
  placeEn: string;
  icon: "study" | "work";
};

const tutorTimeline: TimelineStation[] = [
  {
    period: "2021 – 2025",
    periodEn: "2021 – 2025",
    title: "Bachelor Wirtschaftspädagogik & Englisch",
    titleEn: "Bachelor's in Economics Education & English",
    place: "Universität Lüneburg · Universität Zaragoza",
    placeEn: "Leuphana University Lüneburg · University of Zaragoza",
    icon: "study",
  },
  {
    period: "2025",
    periodEn: "2025",
    title: "Praktikant, Bundesministerium für Bildung und Forschung (BMBF)",
    titleEn: "Intern, Federal Ministry of Education and Research (BMBF)",
    place: "Berlin",
    placeEn: "Berlin",
    icon: "work",
  },
  {
    period: "seit 2026",
    periodEn: "since 2026",
    title: "Master Bildungswissenschaften, Schwerpunkt kognitive Neurowissenschaften",
    titleEn: "Master's in Educational Science, focus on cognitive neuroscience",
    place: "Universität Bielefeld",
    placeEn: "Bielefeld University",
    icon: "study",
  },
  {
    period: "seit 2026",
    periodEn: "since 2026",
    title: "Deutsch-, Englisch- & Spanischtutor",
    titleEn: "German, English & Spanish tutor",
    place: "Lenguini",
    placeEn: "Lenguini",
    icon: "work",
  },
];

// Léopold – gleichrangiger Tutor, gleiche Karten- und Timeline-Struktur wie
// Justus und Ana. Seine Timeline ist kürzer; die letzte Station – wie bei allen
// dreien – ist die Lenguini-Tutorenstation, hier "Französischtutor". Die
// unterschiedlichen Längen fängt der Flex-Fill (siehe TutorTimeline) auf, sodass
// die drei Karten exakt gleich hoch stehen.
const leopoldBackground: TimelineStation[] = [
  {
    period: "2024 – 2027",
    periodEn: "2024 – 2027",
    title: "Bachelor Geschichte",
    titleEn: "Bachelor's in History",
    place: "Université Paris Cité · Universität Bielefeld",
    placeEn: "Université Paris Cité · Bielefeld University",
    icon: "study",
  },
  {
    period: "seit 2026",
    periodEn: "since 2026",
    title: "Französischtutor",
    titleEn: "French tutor",
    place: "Lenguini",
    placeEn: "Lenguini",
    icon: "work",
  },
];

// Ana – dritte Tutorin (mittlere Karte), exakt dieselbe Karten- und
// Timeline-Struktur wie Justus und Léopold. Jede Timeline endet mit der
// Lenguini-Tutorenstation, benannt nach den unterrichteten Sprachen; die
// Flex-Fill-Timeline (siehe TutorTimeline) gleicht die unterschiedlich langen
// Werdegänge auf gleiche Kartenhöhe an.
const anaBackground: TimelineStation[] = [
  {
    period: "2022 – 2026",
    periodEn: "2022 – 2026",
    title: "Bachelor English Studies",
    titleEn: "Bachelor's in English Studies",
    place: "Universidad de Zaragoza · Università di Verona",
    placeEn: "Universidad de Zaragoza · Università di Verona",
    icon: "study",
  },
  {
    period: "seit 2026",
    periodEn: "since 2026",
    title: "Master Spanisch als Fremdsprache",
    titleEn: "Master's in Teaching Spanish as a Foreign Language",
    place: "Universidad de Salamanca",
    placeEn: "Universidad de Salamanca",
    icon: "study",
  },
  {
    period: "seit 2026",
    periodEn: "since 2026",
    title: "Englisch- & Spanischtutorin",
    titleEn: "English & Spanish tutor",
    place: "Lenguini",
    placeEn: "Lenguini",
    icon: "work",
  },
];

function TimelineIcon({ type, className }: { type: "study" | "work"; className?: string }) {
  if (type === "work") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="7.5" width="18" height="12" rx="2" />
        <path d="M8 7.5V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1.5" />
        <path d="M3 12.5h18" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" />
      <path d="M7 11.5v4.2c0 1.4 2.2 2.8 5 2.8s5-1.4 5-2.8v-4.2" />
      <path d="M21 9.5v5" />
    </svg>
  );
}

function TutorTimeline({
  stations,
  className = "mt-9",
}: {
  stations: TimelineStation[];
  className?: string;
}) {
  const t = useT();
  return (
    <ol className={className}>
      {stations.map((station, index) => {
        const isCurrent = index === stations.length - 1;
        const isLast = index === stations.length - 1;

        // Nur die vorletzte Station wächst: steht die <ol> als Flex-Spalte in
        // einer per lg:items-stretch gedehnten Karte, sammelt sich die Mehrhöhe
        // in genau einer Lücke – direkt vor der abschließenden Lenguini-Station.
        // So sitzt diese bei allen drei Karten unten bündig, während die oberen
        // Stationen kompakt bleiben (bei Justus, der die Höhe vorgibt, ist der
        // Zuwachs 0 – also wirkungslos).
        const growsToFill = index === stations.length - 2;

        return (
          <li
            key={station.title}
            className={`relative flex gap-4 pb-8 last:pb-0 ${growsToFill ? "grow" : ""}`}
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute left-[21px] top-11 bottom-0 w-px bg-gradient-to-b from-[#8F3A1F]/22 to-[#8F3A1F]/12"
              />
            )}

            <span
              className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border shadow-[0_10px_24px_rgba(80,45,24,0.08)] transition duration-300 ${
                isCurrent
                  ? "border-[#F26A21]/45 bg-[#F26A21]/10 text-[#D7352A]"
                  : "border-[#8F3A1F]/14 bg-white text-[#8F3A1F]"
              }`}
            >
              <TimelineIcon type={station.icon} className="h-5 w-5" />
            </span>

            <div className="pt-1.5">
              <p
                className={`text-xs font-semibold uppercase tracking-[0.16em] ${
                  isCurrent ? "text-[#D7352A]/85" : "text-[#C65220]/70"
                }`}
              >
                {t(station.period, station.periodEn)}
              </p>
              <p className="mt-1.5 text-base font-semibold leading-6 text-[#1C120C] sm:text-lg">
                {t(station.title, station.titleEn)}
              </p>
              <p className="mt-1 text-sm leading-6 text-[#3A1D12]/58">
                {t(station.place, station.placeEn)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------
// Ein Team-Mitglied: freigestelltes Foto, Name, unterrichtete Sprachen als
// Code-Kreise, gesprochene Sprachen, kurzer Werdegang. Justus und Léopold
// bekommen exakt dieselbe Karte – keine „Chef/Mitarbeiter"-Staffelung, nur
// zwei Tutoren nebeneinander.
// ---------------------------------------------------------------------------

function TeamMemberCard({
  name,
  photo,
  frameClass,
  imageClass = "object-contain object-bottom",
  teachesCodes,
  speaks,
  speaksEn,
  background,
}: {
  name: string;
  photo: string;
  frameClass: string;
  // Objekt-Ausrichtung des Bilds im Rahmen. Alle Karten teilen denselben
  // Rahmen (aspect 150/207), damit die Namenszeilen auf einer Höhe stehen.
  // justus.png, ana.png und leopold-portrait.png sind genau auf dieses Format
  // zugeschnitten (900×1242, freigestellt, Augenlinie bei ~45 % der Höhe,
  // ähnliche Gesichtsgröße) und füllen ihn per `object-cover`.
  imageClass?: string;
  teachesCodes: string[];
  speaks: string;
  speaksEn: string;
  background: TimelineStation[];
}) {
  const t = useT();
  const teaches = teachesCodes
    .map((code) => languages.find((language) => language.code === code))
    .filter((language): language is (typeof languages)[number] => Boolean(language));

  return (
    <article className="flex h-full flex-col rounded-[1.5rem] border border-[#8F3A1F]/12 bg-white/70 p-5 shadow-[0_18px_44px_rgba(80,45,24,0.08)] sm:p-6">
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">
        <div className={`relative w-[132px] shrink-0 overflow-hidden sm:w-[150px] ${frameClass}`}>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(62%_58%_at_50%_84%,rgba(242,106,33,0.20),transparent_72%)]" />
          <Image
            src={photo}
            alt={name}
            fill
            sizes="150px"
            className={`relative z-10 [filter:saturate(0.9)_sepia(0.1)_contrast(1.03)] ${imageClass}`}
          />
        </div>

        <div className="min-w-0">
          <h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#1C120C] sm:text-3xl">
            {name}
          </h3>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-[#8F3A1F]/55">
              {t("Unterrichtet", "Teaches")}
            </span>
            {teaches.map((language) => (
              <span
                key={language.code}
                title={t(language.name, LERNWELT_META_EN[langKey(language.code)].name)}
                className={`flex h-8 w-8 items-center justify-center rounded-full border border-white/85 bg-gradient-to-br text-[0.68rem] font-bold tracking-wide text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_rgba(80,45,24,0.14)] ${language.gradient}`}
              >
                {language.code}
              </span>
            ))}
          </div>

          <p className="mt-2.5 text-sm leading-6 text-[#3A1D12]/58">
            <span className="font-medium text-[#3A1D12]/72">{t("Spricht", "Speaks")}</span>{" "}
            {t(speaks, speaksEn)}
          </p>
        </div>
      </div>

      {/* flex flex-1 flex-col: die Timeline füllt die Resthöhe der Karte, damit
          zwei ungleich lange Werdegänge (Justus 3 Stationen, Léopold 2) neben-
          einander gleich hoch abschließen. */}
      <TutorTimeline stations={background} className="mt-6 flex flex-1 flex-col" />
    </article>
  );
}

// ---------------------------------------------------------------------------
// Hero-Intro: Eintipp-Effekt für die H1 + gestaffeltes Einblenden des Rests.
// Reine Inszenierung – am fertigen Zustand (Text, Farben, Layout, Umbrüche)
// ändert sich nichts, es kommt nur eine zeitliche Choreografie beim Laden
// dazu. Barrierefreiheit: `aria-label` trägt den vollen Text ab dem ersten
// Server-Render, unabhängig vom Animationsstand; die animierten Zeichen sind
// rein dekorativ (`aria-hidden`).
// ---------------------------------------------------------------------------

function TypewriterHeadline({
  text,
  className,
  onDone,
}: {
  text: string;
  className: string;
  onDone?: () => void;
}) {
  const [revealed, setRevealed] = useState(0);
  const [cursorPhase, setCursorPhase] = useState<"typing" | "linger" | "hidden">("typing");
  const onDoneRef = useRef(onDone);

  // Immer die aktuellste onDone-Referenz halten, ohne dass sie den Typing-
  // Effekt unten neu auslöst (der darf nur auf `text` reagieren – sonst würde
  // jeder Re-Render von Home() z.B. beim Öffnen des Booking-Modals die H1
  // erneut von vorne tippen lassen).
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    // Reset passiert strukturell über `key={text}` am Aufrufort (Home()) –
    // ein Sprachwechsel mountet die Komponente frisch, statt hier synchron
    // setState aufzurufen. Dieser Effekt reagiert also nur auf das, was nach
    // dem Mount passiert.
    //
    // Bewusst KEIN `prefers-reduced-motion`-Check hier: iOS setzt dieses
    // Media-Feature bereits im Stromsparmodus automatisch auf "reduce" –
    // unabhängig von der echten Bedienungshilfen-Einstellung. Genau das
    // sorgte dafür, dass der Tipp-Effekt auf dem iPhone unsichtbar blieb
    // (sofort voller Text), während er auf Mac/iPad normal lief. Für diese
    // kurze, kleinräumige Zeichen-Enthüllung ist das Risiko für Bewegungs-
    // unverträglichkeit vernachlässigbar – anders als bei Parallax/Zoom.
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout>;
    let lingerTimeoutId: ReturnType<typeof setTimeout>;

    let index = 0;

    function scheduleNext(delay: number) {
      timeoutId = setTimeout(tick, delay);
    }

    function tick() {
      if (cancelled) return;
      index += 1;
      setRevealed(index);

      if (index >= text.length) {
        onDoneRef.current?.();
        lingerTimeoutId = setTimeout(() => {
          if (!cancelled) setCursorPhase("hidden");
        }, 1100);
        return;
      }

      const justTyped = text[index - 1];
      // Leichtes Jitter pro Zeichen plus Mikropausen an Wort-/Satzgrenzen –
      // eine konstante Taktung wirkt maschinell statt getippt.
      const base = 22 + Math.random() * 22;
      const pause = /\s/.test(justTyped) ? 45 : /[.,–—!?]/.test(justTyped) ? 110 : 0;
      scheduleNext(base + pause);
    }

    scheduleNext(250);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      clearTimeout(lingerTimeoutId);
    };
  }, [text]);

  return (
    <h1 className={className} aria-label={text}>
      <span aria-hidden="true">
        {Array.from(text).map((char, index) => (
          <span key={index} style={{ visibility: index < revealed ? "visible" : "hidden" }}>
            {char}
          </span>
        ))}
      </span>
      <span
        aria-hidden="true"
        className={`ml-1 inline-block h-[0.82em] w-[3px] translate-y-[0.09em] rounded-full bg-current align-middle transition-opacity duration-300 ${
          cursorPhase === "hidden" ? "opacity-0" : "animate-caret-blink"
        }`}
      />
    </h1>
  );
}

function RevealIn({
  show,
  delayMs = 0,
  className,
  children,
}: {
  show: boolean;
  delayMs?: number;
  className?: string;
  children: ReactNode;
}) {
  // Bewusst ohne `motion-reduce:`-Handling – siehe Kommentar in
  // TypewriterHeadline: iOS aktiviert "reduce" schon im Stromsparmodus,
  // unabhängig von einer echten Bedienungshilfen-Präferenz. Für dieses
  // kurze Fade/Slide-up ist das kein nennenswertes Risiko.
  return (
    <div
      className={`transition-all duration-700 ease-out ${
        show ? "opacity-100 translate-y-0" : "translate-y-3 opacity-0"
      } ${className ?? ""}`}
      style={{ transitionDelay: show ? `${delayMs}ms` : "0ms" }}
    >
      {children}
    </div>
  );
}

/*
 * Farbfeld hinter allen Inhaltssektionen (von „Warum Lenguini“ bis „Kontakt“): EINE durchgehende
 * Ebene statt eines Hintergrunds pro Sektion – so kann es an Sektionsgrenzen keine Kanten geben.
 *
 * Oben setzt das Feld pixelgleich im Orange des Hero (#F26A21) an und klingt über ein Band weich
 * ins helle Pfirsich-Weiß aus – danach läuft der helle Orange-Verlauf ohne Unterbrechung bis zum
 * Footer. Die Lichter sind an der Oberkante der Lerntechniken verankert (--st / --sb, zur Laufzeit
 * gemessen, siehe Home()), damit sie bei jeder Seitenhöhe an derselben Stelle liegen.
 *
 * Dazwischen: weiße Mittelspalte für Text und Karten, oranges und pfirsichfarbenes Licht von den
 * Rändern, abwechselnd links und rechts. Alles klingt über neun Stufen derselben weichen Kurve
 * (Smootherstep) aus; ein feines Papierkorn (Dither) verhindert Treppenstufen (Banding).
 */
const FIELD_FALLOFF = [1, 0.984, 0.896, 0.725, 0.5, 0.275, 0.104, 0.016, 0];
const FIELD_ORANGE = "242,106,33";
const FIELD_PEACH = "246,161,96";
const FIELD_WHITE = "255,255,255";
const FIELD_BAND = 360;

function fieldGlow(x: string, y: string, rx: string, ry: string, rgb: string, alpha: number) {
  const stops = FIELD_FALLOFF.map((f, i) => `rgba(${rgb},${(alpha * f).toFixed(4)}) ${i * 12.5}%`).join(", ");
  return `radial-gradient(ellipse ${rx} ${ry} at ${x} ${y}, ${stops})`;
}

/** Farbstopps eines orangen Bands: volle Deckkraft an `edge`, weich ausklingend über FIELD_BAND px. */
function bandStops(edge: string, dir: 1 | -1) {
  const step = FIELD_BAND / (FIELD_FALLOFF.length - 1);
  const stops = FIELD_FALLOFF.map((f, i) => `rgba(${FIELD_ORANGE},${f.toFixed(3)}) calc(${edge} + ${(dir * i * step).toFixed(0)}px)`);
  return dir === 1 ? stops : [...stops].reverse();
}

/** Position unterhalb des Ankers (Oberkante der Lerntechniken). */
const below = (px: number) => `calc(var(--sb) + ${px}px)`;

const CONTENT_FIELD = [
  // Oranges Band an der Hero-Naht (ganz oben im Stapel)
  `linear-gradient(180deg, ${bandStops("0px", 1).join(", ")})`,
  // Weiße Mittelspalte: dort liegen Text und Karten, dort bleibt es hell
  fieldGlow("50%", "calc(var(--st) * 0.5)", "40%", "560px", FIELD_WHITE, 0.5),
  fieldGlow("50%", below(800), "40%", "640px", FIELD_WHITE, 0.5),
  fieldGlow("50%", below(1900), "40%", "640px", FIELD_WHITE, 0.5),
  fieldGlow("50%", below(3000), "40%", "640px", FIELD_WHITE, 0.5),
  fieldGlow("50%", below(4100), "40%", "640px", FIELD_WHITE, 0.5),
  fieldGlow("50%", "calc(100% - 1300px)", "40%", "640px", FIELD_WHITE, 0.45),
  // Orange Licht, abwechselnd vom rechten und linken Rand, groß und einander überlappend
  fieldGlow("100%", "calc(var(--st) * 0.45)", "75%", "620px", FIELD_ORANGE, 0.28),
  fieldGlow("0%", below(1100), "72%", "760px", FIELD_ORANGE, 0.24),
  fieldGlow("100%", below(2300), "72%", "760px", FIELD_PEACH, 0.36),
  fieldGlow("0%", below(3500), "75%", "760px", FIELD_ORANGE, 0.26),
  fieldGlow("100%", below(4700), "72%", "720px", FIELD_ORANGE, 0.22),
  fieldGlow("0%", "calc(100% - 1150px)", "75%", "700px", FIELD_PEACH, 0.3),
  // Grund: helles Pfirsich-Weiß, am Ende im Ton des Footers
  // Die ersten Pixel der Grundfläche im Orange des Bands: Chrome rastert die Ebenen dieses sehr
  // hohen Elements je nach Höhe um Bruchteile versetzt; so scheint an der Hero-Naht nie Pfirsich durch.
  "linear-gradient(180deg, #F26A21 0px, #F26A21 4px, #FCE6D3 5px, #FFF3E8 8%, #FEEEE2 30%, #FFF3E9 50%, #FEEEE2 70%, #FFF6EF 88%, #FFFCF7 100%)",
].join(", ");

const FIELD_GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.42  0 0 0 0 0.24  0 0 0 0 0.12  0 0 0 1 0'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>\")";

export default function Home() {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [heroMounted, setHeroMounted] = useState(false);
  const [heroTypingDone, setHeroTypingDone] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const t = useT();

  // Anker der Lichter im Farbfeld messen (Oberkante der Lerntechniken).
  const fieldRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const field = fieldRef.current;
    const scene = document.getElementById("konzept");
    if (!field || !scene) return;
    const update = () => {
      const f = field.getBoundingClientRect();
      const r = scene.getBoundingClientRect();
      field.style.setProperty("--st", `${Math.round(r.top - f.top)}px`);
      field.style.setProperty("--sb", `${Math.round(r.top - f.top)}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(field);
    ro.observe(scene);
    return () => ro.disconnect();
  }, []);

  // Badge, Absatz, Buttons und Bild blenden direkt nach dem Mount gestaffelt ein, während
  // sich die H1 parallel tippt – nichts wartet auf das Ende des Tippens (sonst steht der
  // Hero sekundenlang leer da). heroTypingDone färbt nur noch die Hervorhebung im Absatz.
  useEffect(() => {
    const rafId = requestAnimationFrame(() => setHeroMounted(true));
    // Sicherheitsnetz: falls der Tipp-Effekt aus irgendeinem Grund nie `onDone` feuert.
    const failsafe = setTimeout(() => setHeroTypingDone(true), 4000);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(failsafe);
    };
  }, []);

  // Mobiles Menü: Escape schließt, Body-Scroll ist gesperrt solange es offen
  // ist (sonst scrollt die Seite unsichtbar hinter dem Panel weiter), und ein
  // Resize über den md-Breakpoint hinaus (z. B. Tablet-Drehung ins Querformat)
  // schließt es, damit es nicht offen "hängen bleibt", während die Desktop-Nav
  // parallel sichtbar wird.
  useEffect(() => {
    if (!mobileNavOpen) return;

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);

    const mql = window.matchMedia("(min-width: 768px)");
    const onBreakpointChange = () => {
      if (mql.matches) setMobileNavOpen(false);
    };
    mql.addEventListener("change", onBreakpointChange);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      mql.removeEventListener("change", onBreakpointChange);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileNavOpen]);

  // Eine gemeinsame Liste für Desktop-Nav und mobiles Menü – sonst laufen
  // beide bei der nächsten Sektion-Umbenennung leicht auseinander.
  const navLinks: Array<[string, string]> = [
    ["#warum", t("Konzept", "Concept")],
    ["#konzept", t("Lerntechniken", "Learning techniques")],
    ["#sprachen", t("Lernwelten", "Learning worlds")],
    ["#konditionen", t("Konditionen", "Pricing")],
    ["#kontakt", t("Kontakt", "Contact")],
  ];

  return (
    <main id="top" className="relative min-h-screen overflow-x-clip bg-[#EFE0CC] text-[#1C120C]">
      <BookingModal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} />

      <section className="relative min-h-screen overflow-hidden bg-[#F26A21]">
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#FFF9F1_0%,#FBE9D6_38%,#F6A160_72%,#F26A21_100%)]" />
        {/* Die Maske blendet die weißen Lichtflecken nach unten aus: der untere
            Heldenrand muss exakt flaches #F26A21 sein, denn dort setzt das Farbfeld
            (CONTENT_FIELD) in genau diesem Orange an – ohne sichtbare Kante. */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_8%,rgba(255,255,255,0.92)_0%,transparent_42%),radial-gradient(circle_at_76%_66%,rgba(255,255,255,0.14)_0%,transparent_48%)] [-webkit-mask-image:linear-gradient(to_bottom,#000_70%,transparent_100%)] [mask-image:linear-gradient(to_bottom,#000_70%,transparent_100%)]" />
        <GrainOverlay />

        <nav className="relative z-20 mx-auto mt-5 flex max-w-7xl items-center justify-between rounded-[2rem] border border-white/70 bg-white/48 px-4 py-3 shadow-[0_24px_80px_rgba(80,45,24,0.10)] backdrop-blur-2xl">
          <a
            href="#top"
            aria-label={t("Lenguini Startseite", "Lenguini home")}
            className="group flex items-center gap-3"
          >
            <Image
              src="/lenguini-logo-transparent.png"
              alt="Lenguini Logo"
              width={300}
              height={360}
              priority
              className="h-20 w-auto object-contain drop-shadow-[0_18px_34px_rgba(80,45,24,0.16)] transition duration-300 group-hover:-translate-y-0.5 group-hover:scale-[1.025]"
            />

            <span className="hidden leading-none sm:block">
              <span className="block text-[1.35rem] font-semibold tracking-[-0.045em] text-[#1C120C]">
                Lenguini
              </span>
              <span className="mt-1.5 block text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/60">
                {t("Sprachbildung", "Language education")}
              </span>
            </span>
          </a>

          <div className="hidden items-center rounded-2xl border border-[#D9B08A]/50 bg-[#FFF8EF]/54 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.78),0_14px_34px_rgba(80,45,24,0.06)] backdrop-blur-xl md:flex">
            {navLinks.map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold tracking-[-0.015em] text-[#3A1D12]/68 transition duration-300 hover:-translate-y-0.5 hover:bg-white/68 hover:text-[#8F3A1F]"
              >
                {label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden md:inline-flex">
              <MotionSwitch variant="icon" />
            </span>
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => setBookingOpen(true)}
              className="rounded-xl bg-[#8F3A1F] px-4 py-3 text-sm font-semibold text-white shadow-[0_18px_44px_rgba(143,58,31,0.22)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#723018] sm:px-6"
            >
              <span className="sm:hidden">{t("Buchen", "Book")}</span>
              <span className="hidden sm:inline">
                {t("Erstgespräch buchen", "Book intro call")}
              </span>
            </button>

            {/* Mobiles Menü – die Desktop-Nav daneben ist ab md ausgeblendet,
                darunter gibt es sonst gar keinen Weg zu den Sektionen. */}
            <button
              type="button"
              onClick={() => setMobileNavOpen((open) => !open)}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav-panel"
              aria-label={
                mobileNavOpen
                  ? t("Menü schließen", "Close menu")
                  : t("Menü öffnen", "Open menu")
              }
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#8F3A1F]/16 bg-white/70 text-[#3A1D12] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] backdrop-blur-xl transition duration-300 hover:bg-white md:hidden"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none">
                <path
                  d={mobileNavOpen ? "M5 5l10 10M15 5L5 15" : "M3 5.5h14M3 10h14M3 14.5h14"}
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </nav>

        {mobileNavOpen && (
          <div
            id="mobile-nav-panel"
            className="relative z-20 mx-auto mt-2 max-w-7xl px-0 md:hidden"
          >
            <nav
              aria-label={t("Hauptnavigation", "Main navigation")}
              className="flex flex-col gap-1 rounded-[1.75rem] border border-white/70 bg-[#FFFBF4]/96 p-3 shadow-[0_24px_80px_rgba(80,45,24,0.14)] backdrop-blur-2xl"
            >
              {navLinks.map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-2xl px-4 py-3.5 text-base font-semibold tracking-[-0.015em] text-[#3A1D12]/78 transition duration-200 hover:bg-[#F3EAE0] hover:text-[#8F3A1F]"
                >
                  {label}
                </a>
              ))}
              <MotionSwitch />
            </nav>
          </div>
        )}

        {/* Legitimations-Badge: bewusst zentriert und als eigenes Element
            zwischen Nav und Hero-Textspalte (nicht in die linksbündige
            Hero-Copy verwoben) – die erste Frage, die sich ein Elternteil
            beim Begriff "wissenschaftlich fundierte Nachhilfe" stellt, ist
            "von wem?". Lehramtsstudierende bringen die didaktische
            Ausbildung, Muttersprachler:innen die authentische
            Sprachkompetenz – zusammen die eigentliche Begründung für den
            Wirksamkeits-Anspruch der Seite, nicht nur eine Randnotiz. */}
        <div className="relative z-20 mx-auto mt-6 max-w-7xl px-6 text-center lg:mt-8">
          <RevealIn show={heroMounted}>
            <p className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border border-white/64 bg-white/34 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#3A1D12]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.76),0_14px_34px_rgba(80,45,24,0.05)] backdrop-blur-xl sm:text-sm">
              {t(
                "Unterrichtet von Lehramtsstudierenden & Muttersprachler:innen",
                "Taught by trainee teachers & native speakers",
              )}
            </p>
          </RevealIn>
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-6 pb-16 pt-8 lg:pb-20 lg:pt-10">
          <div className="relative z-20 max-w-[610px]">
            <TypewriterHeadline
              key={t("Wissenschaftlich fundierte Sprachbildung", "Language education, grounded in science")}
              text={t("Wissenschaftlich fundierte Sprachbildung", "Language education, grounded in science")}
              onDone={() => setHeroTypingDone(true)}
              className="mt-2 max-w-[610px] font-serif text-[2.15rem] font-medium leading-[1.02] tracking-[-0.045em] text-[#24150F] sm:text-6xl sm:leading-[0.96] lg:text-7xl"
            />

            <RevealIn show={heroMounted} delayMs={250}>
              <div className="mt-7 flex max-w-[590px] items-stretch gap-4 sm:gap-5">
                <span
                  aria-hidden="true"
                  className="w-px shrink-0 bg-gradient-to-b from-[#8F3A1F]/45 to-[#8F3A1F]/10"
                />

                <p className="font-serif text-lg leading-8 tracking-[-0.025em] text-[#4A2A18] sm:text-xl sm:leading-9">
                  {t("Lenguini verbindet ", "Lenguini combines ")}
                  <span
                    className={`transition-colors duration-[900ms] ease-out ${
                      heroTypingDone ? "text-[#D7352A]" : "text-[#4A2A18]"
                    }`}
                    style={{ transitionDelay: heroTypingDone ? "450ms" : "0ms" }}
                  >
                    {t("evidenzbasierte Lernmethoden", "evidence-based learning methods")}
                  </span>
                  {t(
                    " mit individueller Förderung – für nachhaltigen Lernerfolg in vier Sprachen.",
                    " with individual support – for lasting progress in four languages.",
                  )}
                </p>
              </div>
            </RevealIn>

            <RevealIn show={heroMounted} delayMs={400}>
              <div className="mt-9 flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={() => setBookingOpen(true)}
                  className="rounded-xl bg-[#D85A21] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_18px_42px_rgba(216,90,33,0.22)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#B94B1E]"
                >
                  {t("Kostenloses Erstgespräch", "Free intro call")}
                </button>

                <a
                  href="#warum"
                  className="rounded-xl border border-white/64 bg-white/34 px-7 py-3.5 text-sm font-semibold text-[#3A1D12]/78 shadow-[inset_0_1px_0_rgba(255,255,255,0.76),0_14px_34px_rgba(80,45,24,0.05)] backdrop-blur-xl transition duration-300 hover:-translate-y-0.5 hover:bg-white/48"
                >
                  {t("Mehr über unser Konzept", "More about our concept")}
                </a>
              </div>
            </RevealIn>
          </div>

          <RevealIn show={heroMounted} delayMs={550}>
            <div className="relative z-10 mt-14 lg:mt-16">
              <NeuroHeroVisual />
            </div>
          </RevealIn>
        </div>
      </section>

      {/* Ab hier bis „Kontakt“ liegt alles auf EINEM Farbfeld (CONTENT_FIELD). Die Leiste ist
          direktes Kind dieser Ebene (kein overflow-Vorfahre): `sticky` klebt nur innerhalb des
          direkten Elternelements, und die Ebene umfasst den ganzen Rest der Seite. --st/--sb
          (Anker der Lichter) misst Home() zur Laufzeit; die Startwerte gelten bis zur ersten Messung. */}
      <div
        ref={fieldRef}
        className="relative -mt-px"
        style={{ "--st": "1700px", "--sb": "1700px" } as CSSProperties}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundImage: CONTENT_FIELD }} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.05]" style={{ backgroundImage: FIELD_GRAIN }} />
        <div aria-hidden="true" className="h-56" />

      <LearningSequenceBar />

      <section id="warum" className="relative overflow-x-clip px-6 py-24 text-[#1C120C] lg:py-28">

        <div className="relative mx-auto max-w-7xl">
          <h2 className="max-w-5xl text-[2rem] font-semibold leading-[1.03] tracking-[-0.04em] text-[#1C120C] sm:text-5xl lg:text-6xl">
            <span className={RED_GRADIENT}>{t("Individualisiertes Projektlernen", "Individualised project learning")}</span>{" "}
            – Lenguini Situation Rooms
          </h2>

          <SituationRooms />
        </div>
      </section>

      {/* Lerntechniken: Überschrift und die drei Techniken als Bild, darunter Neurolini –
          dieselben drei Techniken an einem Wort, zum Zuschauen oder Selbstkochen. Der untere
          Rand der Sektion ist flaches #EFE0CC; in diesem Ton beginnt Lenguini's Brain. */}
      <section id="konzept" className="relative overflow-x-clip px-6 py-24 text-[#1C120C] lg:py-28">
        <div className="relative mx-auto max-w-5xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Lerntechniken", "Learning techniques")}</p>

          <h2 className="mt-6 max-w-4xl text-[2rem] font-semibold leading-[1.03] tracking-[-0.04em] text-[#1C120C] sm:text-5xl lg:text-6xl">
            {t("Individuelle Lernstrategie statt zufälliger Nachhilfe.", "An individual learning strategy instead of random tutoring.")}
          </h2>

          <p className="mt-7 max-w-xl font-serif text-xl leading-[1.45] tracking-[-0.02em] text-[#4A2A18] sm:text-2xl sm:leading-[1.4]">
            {t("Innovative Bildungspraxis, gestützt von ", "Innovative educational practice, backed by ")}
            <span className="text-[#C65220]">{t("neurodidaktischen Erkenntnissen.", "neurodidactic insights.")}</span>
          </p>

          <div className="mt-14 sm:mt-20">
            <TechniqueTrio />
          </div>
        </div>

        <div className="relative mt-14 sm:mt-20">
          <NeuroliniSection />
        </div>
      </section>

      <section id="sprachen" className="relative overflow-x-clip px-6 py-24 text-[#1C120C] lg:py-28">
        <div className="relative mx-auto max-w-7xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">
            {t("Sprachen", "Languages")}
          </p>

          <div className="mt-6 grid gap-10 md:grid-cols-[1.25fr_0.75fr] md:items-end">
  <div className="relative">
    <h2 className="relative max-w-6xl font-semibold tracking-[-0.075em]">
      <span className="block text-5xl leading-[0.95] text-[#C96A33] md:text-6xl">
        {t("Vier", "Four")}
      </span>

      <span className="relative mt-2 block text-6xl leading-[0.86] text-[#1C120C] md:text-8xl lg:text-[7.6rem]">
        {t("Lern", "Learn")}
        <span className="relative isolate inline-block overflow-visible">
          {/* BACK-LAYER: Tiger hinter dem Wortteil, weiter oben positioniert */}
          <Image
            src="/lenguini-tiger-back-fixed.png"
            alt="Lenguini Maskottchen"
            width={560}
            height={560}
            className="pointer-events-none absolute left-1/2 bottom-[32%] z-0 h-auto w-[135px] -translate-x-[51%] drop-shadow-[0_22px_34px_rgba(42,26,18,0.16)] transition duration-500 md:w-[175px] lg:w-[220px]"
          />

          {/* TEXT-LAYER: Buchstaben liegen vor dem Körper */}
          <span className="relative z-10">{t("welt", "ing")}</span>

          {/* FRONT-LAYER: Pfoten liegen auf den Buchstaben auf */}
          <Image
            src="/lenguini-tiger-front-fixed.png"
            alt=""
            width={520}
            height={260}
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 bottom-[61%] z-20 h-auto w-[62px] -translate-x-[54%] drop-shadow-[0_8px_12px_rgba(42,26,18,0.12)] transition duration-500 md:w-[95px] lg:w-[120px]"
          />
        </span>
        {t("en.", " worlds.")}
      </span>
    </h2>

  </div>
</div>

          {/* Jede Karte ist ein Panorama-Fenster in die Sprache: das obere Feld
              zeigt echte Fotos der vier Regionen und wandert im Ken-Burns-Takt
              durch alle vier, mit Cursor-Parallaxe auf Foto und Landmarke. Die
              Marken-Tönung hält die Farbfamilie (siehe `languages`), das
              Icon-Medaillon überlappt Panorama und Körper per negativem Margin.
              Details siehe LernweltCard. */}
          {/* Mobil: dieselben vier Karten, nur einspaltig untereinander statt im
              4er-Grid – alle sofort sichtbar, kein verstecktes Wischen. */}
          <div className="mt-12 grid grid-cols-1 gap-6 sm:mt-14 md:mt-20 md:grid-cols-4 md:gap-8">
            {languages.map((language) => (
              <LernweltCard key={language.name} language={language} />
            ))}
          </div>
        </div>
      </section>

      <section id="konditionen" className="relative overflow-x-clip px-6 py-24 text-[#1C120C] lg:py-28">

        <div className="relative mx-auto max-w-7xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">
            {t("Transparente Konditionen", "Transparent terms")}
          </p>

          <h2 className="mt-6 max-w-4xl text-[2rem] font-semibold leading-[1.03] tracking-[-0.04em] text-[#1C120C] sm:text-5xl lg:text-6xl">
            {t("Klare Konditionen. Ohne Kleingedrucktes.", "Clear terms. No fine print.")}
          </h2>

          <div className="mt-14 grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-stretch">
            <PricingCalculator />

            <div className="relative flex flex-col justify-between overflow-hidden rounded-[2rem] border-2 border-dashed border-[#F26A21]/45 bg-[#FFFBF4] p-8">
              <div className="relative">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/75">
                  {t("Start hier", "Start here")}
                </p>

                <h3 className="mt-4 text-3xl font-semibold tracking-[-0.04em] text-[#1C120C]">
                  {t("Kostenloses Erstgespräch.", "Free intro call.")}
                </h3>

                <p className="mt-3 text-base leading-7 text-[#6B3B24]">
                  {t(
                    "25 Minuten Kennenlernen und erste Einschätzung des Lernstands und der Lernziele.",
                    "25 minutes to get acquainted and take a first look at your level and goals.",
                  )}
                </p>
              </div>

              <div className="relative mt-10 flex items-end justify-between gap-4">
                <p className="text-6xl font-semibold tracking-[-0.06em] text-[#1C120C]">
                  0 €
                </p>

                <button
                  type="button"
                  onClick={() => setBookingOpen(true)}
                  className="rounded-xl bg-[#F26A21] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_44px_rgba(242,106,33,0.28)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#D85A21]"
                >
                  {t("Buchen", "Book")}
                </button>
              </div>
            </div>
          </div>

        </div>
      </section>

      <section id="kontakt" className="relative overflow-x-clip px-6 py-24 text-[#1C120C] lg:py-28">

        <div className="relative mx-auto max-w-7xl">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-[1.9rem] font-semibold leading-[1.05] tracking-[-0.04em] text-[#1C120C] sm:text-5xl sm:leading-none">
              {t("Kostenloses Erstgespräch vereinbaren.", "Schedule a free intro call.")}
            </h2>

            <button
              type="button"
              onClick={() => setBookingOpen(true)}
              className="mt-7 rounded-xl bg-[#8F3A1F] px-8 py-4 font-semibold text-white shadow-[0_18px_42px_rgba(143,58,31,0.22)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#723018]"
            >
              {t("Erstgespräch vereinbaren", "Schedule intro call")}
            </button>

            <p className="mt-6 text-sm text-[#3A1D12]/55">
              {t("oder direkt per Mail:", "or directly by email:")}{" "}
              <a
                href="mailto:lenguini_edu@icloud.com"
                className="font-semibold text-[#8F3A1F] underline underline-offset-2 hover:text-[#723018]"
              >
                lenguini_edu@icloud.com
              </a>
            </p>

            {/* Meeting-Ort auf einen Blick: nimmt vorweg, wonach ohnehin als
                nächstes gefragt würde, statt es dem Teilnehmer erst nach der
                Buchung mitzuteilen. Ein Icon, ein Halbsatz – mehr braucht
                dieser Hinweis nicht. */}
            <div className="mt-5 inline-flex items-center gap-2.5 rounded-full border border-[#8F3A1F]/14 bg-white/70 px-4 py-2 text-sm text-[#3A1D12]/75 shadow-[0_10px_24px_rgba(80,45,24,0.06)] backdrop-blur-xl">
              <GoogleMeetIcon className="h-5 w-5 shrink-0" />
              <span>
                {t("Der Unterricht findet über", "Lessons take place over")}{" "}
                <span className="font-semibold text-[#1C120C]">Google Meet</span>{" "}
                {t("statt – kein Download nötig.", "— no download required.")}
              </span>
            </div>
          </div>

          {/* Drei gleichrangige Tutor:innen statt „Tutor + Team": identische
              Karten für Justus, Ana und Léopold, nebeneinander (ab lg im
              3er-Grid, Ana mittig). Jede Timeline endet gleich – der
              Lenguini-Tutorenstation seit 2026, benannt nach den unterrichteten
              Sprachen. Der gemeinsame Satz „auf Augenhöhe" steht bewusst über
              allen. Zusammen decken sie alle vier Sprachen ab. */}
          <div className="relative mt-12 overflow-hidden rounded-[2rem] border border-[#8F3A1F]/12 bg-[#FFFBF4] p-5 shadow-[0_30px_72px_rgba(80,45,24,0.12)] sm:mt-14 sm:p-7 lg:p-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/60">
                {t("Das Team", "The team")}
              </p>

              <p className="mt-3 text-2xl font-medium tracking-[-0.025em] text-[#3A1D12]/80 sm:text-3xl">
                {t("Persönliche Sprachbildung auf Augenhöhe.", "Personal language teaching, at eye level.")}
              </p>
            </div>

            <div className="mt-8 grid gap-5 lg:grid-cols-3 lg:items-stretch lg:gap-6">
              <TeamMemberCard
                name="Justus"
                photo="/justus.png"
                frameClass="aspect-[150/207]"
                imageClass="object-cover"
                teachesCodes={["DE", "EN", "ES"]}
                speaks="Deutsch, Englisch, Spanisch"
                speaksEn="German, English, Spanish"
                background={tutorTimeline}
              />

              <TeamMemberCard
                name="Ana"
                photo="/ana.png"
                frameClass="aspect-[150/207]"
                imageClass="object-cover"
                teachesCodes={["EN", "ES"]}
                speaks="Spanisch, Englisch, Französisch, Italienisch"
                speaksEn="Spanish, English, French, Italian"
                background={anaBackground}
              />

              <TeamMemberCard
                name="Léopold"
                photo="/leopold-portrait.png"
                frameClass="aspect-[150/207]"
                imageClass="object-cover"
                teachesCodes={["FR"]}
                speaks="Französisch, Englisch, Deutsch"
                speaksEn="French, English, German"
                background={leopoldBackground}
              />
            </div>
          </div>
        </div>
      </section>
      </div>

      <Footer />
    </main>
  );
}
