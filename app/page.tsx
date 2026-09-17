"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  FormEvent,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import { GrainOverlay } from "@/components/GrainOverlay";
import { Footer } from "@/components/Footer";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useT, useLocale, LERNWELT_META_EN, type Locale } from "@/lib/i18n";
import type { LangKey } from "@/lib/lernwelten-data";

// ---------------------------------------------------------------------------
// Hand-drawn landmark icons — untouched by design, only their container
// styling elsewhere changes.
// ---------------------------------------------------------------------------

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

const learningTools = {
  anki: { name: "Anki" },
  sudowrite: { name: "Sudowrite" },
  chatgpt: { name: "ChatGPT" },
  deepl: { name: "DeepL" },
};

function ToolChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2.5 rounded-full border border-[#8F3A1F]/16 bg-white px-4 py-2 text-sm font-semibold text-[#1C120C] shadow-[0_10px_22px_rgba(80,45,24,0.08)] transition duration-300 hover:-translate-y-0.5 hover:border-[#8F3A1F]/32">
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#F26A21]" />
      {name}
    </span>
  );
}

function usePrefersReducedMotion() {
  // Lazy-Initializer statt setState im Effekt (react-hooks/set-state-in-effect):
  // der Effekt darunter abonniert nur noch Änderungen, den Anfangswert liefert
  // die Initializer-Funktion direkt beim ersten Render.
  const [reduced, setReduced] = useState(() =>
    typeof window === "undefined"
      ? false
      : window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = () => setReduced(mql.matches);
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);
  return reduced;
}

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
                Lesart wie beim Hero und bei KonzeptFlow (entsättigt = im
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

        <p className="mt-2 max-w-xs leading-7 text-[#1C120C]/62">
          {t(language.subtitle, LERNWELT_META_EN[langKey(language.code)].subtitle)}
        </p>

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

type NavIconId = "concept" | "technique" | "world" | "lesson" | "pricing" | "contact";

const learningSequence: Array<{ de: string; en: string; icon: NavIconId }> = [
  { de: "Konzept", en: "Concept", icon: "concept" },
  { de: "Lerntechniken", en: "Learning techniques", icon: "technique" },
  { de: "Lernwelten", en: "Learning worlds", icon: "world" },
  { de: "Beispielstunde", en: "Example lesson", icon: "lesson" },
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
    case "lesson":
      // Sprechblase mit Puls – ein echter Gesprächsausschnitt.
      return (
        <svg {...shared}>
          <path d="M4 6.3c0-1.1.9-2 2-2h12c1.1 0 2 .9 2 2v8.2c0 1.1-.9 2-2 2H10l-4.2 3.3c-.5.4-1.2 0-1.2-.6v-2.7H6c-1.1 0-2-.9-2-2V6.3Z" />
          <path d="M7.6 10.9l2-2.3 1.8 2.6 2.1-3.5 2.9 3.9" />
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
// Hinweis zur Zuordnung: id="warum" trägt inhaltlich die Konzept-Erzählung
// (KonzeptFlow), id="konzept" die Lerntechniken (ConceptOrbit) – historisch
// benannt, aber genau so bewusst zugeordnet.
const sequenceSectionIds = [
  "warum",
  "konzept",
  "sprachen",
  "beispielstunde",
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
  const suppressObserver = useRef(false);
  const suppressTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spotlightFrame = useRef<number | null>(null);
  // "Beispielstunde"/"Lerntechniken"/"Konditionen" sind zu lang für sechs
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

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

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
  // Viewports bei gleichzeitig sehr hohen Sections (Konzept/Beispielstunde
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
    <div className="sticky top-4 z-30 mx-auto -mt-12 w-full max-w-[1040px] px-4 pb-6 sm:-mt-14 sm:px-6 lg:-mt-16">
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

/** Eingeklappte Theorie – der Praxisteil trägt die Sektion, die Erklärung bleibt einen Klick entfernt verfügbar statt den Raum zu dominieren. */
function TheoryAccordion({ children }: { children: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-6 rounded-2xl border border-[#8F3A1F]/10 bg-[#FFF3EA]/60">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/70 transition hover:text-[#8F3A1F]"
      >
        {t("Warum das wirkt", "Why this works")}
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={`h-4 w-4 shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 7.5 10 12.5 15 7.5" />
        </svg>
      </button>
      <div
        className="grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out"
        style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <div className="px-4 pb-4 text-sm leading-7 text-[#6B3B24]">{children}</div>
        </div>
      </div>
    </div>
  );
}

// --- Active Recall: echte Flip-Karte + Spaced-Repetition-Simulation --------

type CardRating = "again" | "hard" | "good" | "easy";

// reviewX/dipY/boostY/endY speisen die Vergessenskurve unten (ForgettingCurve):
// reviewX  – wo auf der Zeitachse (0–100) die nächste Wiederholung liegt.
//            Je leichter die Bewertung, desto später (Anki verlängert das
//            Intervall genau dann) – die Achse ist bewusst nicht linear zur
//            echten Zeit (10 Min. vs. 9 Tage passen sonst nicht ins selbe Bild),
//            sondern zeigt die relative Reihenfolge.
// dipY     – wie viel Erinnerung kurz vor dieser Wiederholung noch da ist.
// boostY   – wie stark die Wiederholung die Erinnerung wieder auffrischt.
//            Bei "Nochmal" schwächer, weil der Abruf ja gerade misslungen ist.
// endY     – wo die Kurve danach wieder ankommt: flacher zweiter Abfall bei
//            leichten Bewertungen, steiler bei schweren.
const recallRatings: {
  key: CardRating;
  label: string;
  labelEn: string;
  next: string;
  nextEn: string;
  color: string;
  reviewX: number;
  dipY: number;
  boostY: number;
  endY: number;
}[] = [
  { key: "again", label: "Nochmal", labelEn: "Again", next: "in 10 Min.", nextEn: "in 10 min", color: "#C1432B", reviewX: 20, dipY: 55, boostY: 82, endY: 30 },
  { key: "hard", label: "Schwer", labelEn: "Hard", next: "in 1 Tag", nextEn: "in 1 day", color: "#C65220", reviewX: 40, dipY: 48, boostY: 90, endY: 48 },
  { key: "good", label: "Gut", labelEn: "Good", next: "in 4 Tagen", nextEn: "in 4 days", color: "#3FA34D", reviewX: 65, dipY: 42, boostY: 96, endY: 68 },
  { key: "easy", label: "Leicht", labelEn: "Easy", next: "in 9 Tagen", nextEn: "in 9 days", color: "#2E7D46", reviewX: 85, dipY: 52, boostY: 98, endY: 88 },
];

// --- Vergessenskurve: reagiert live auf die gewählte Bewertung -------------
//
// Zwei Pfade in einem Koordinatensystem: die graue Baseline zeigt, wie
// schnell die Erinnerung OHNE jede Wiederholung verblasst (Ebbinghaus:
// steiler Anfang, abflachendes Ende). Die farbige Kurve folgt demselben
// Abfall bis zum individuellen Wiederholungspunkt der gewählten Bewertung –
// dann ein Sprung zurück nach oben (die Wiederholung frischt auf) und ein
// zweites, je nach Bewertung flacheres Abklingen danach.
//
// Schematisch, nicht wissenschaftlich exakt – siehe Disclaimer im Render.

const CURVE_X = { min: 14, max: 286 };
const CURVE_Y = { top: 14, bottom: 108 }; // top = 100 % Retention, bottom = 0 %

function curveX(t: number) {
  return CURVE_X.min + (t / 100) * (CURVE_X.max - CURVE_X.min);
}
function curveY(retention: number) {
  return CURVE_Y.top + ((100 - retention) / 100) * (CURVE_Y.bottom - CURVE_Y.top);
}

/** Konkaves Abklingsegment (steiler Start, flacheres Ende) zwischen zwei
 *  Punkten – erzeugt die typische Ebbinghaus-Form, ohne pro Aufruf eigene
 *  Kontrollpunkte von Hand ausrechnen zu müssen. */
function decaySegment(t0: number, r0: number, t1: number, r1: number) {
  const x0 = curveX(t0);
  const y0 = curveY(r0);
  const x1 = curveX(t1);
  const y1 = curveY(r1);
  const c1x = x0 + (x1 - x0) * 0.28;
  const c1y = y0 + (y1 - y0) * 0.75;
  const c2x = x0 + (x1 - x0) * 0.72;
  const c2y = y0 + (y1 - y0) * 0.95;
  return `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

const FORGETTING_BASELINE_PATH = `M ${curveX(0)} ${curveY(100)} ${decaySegment(0, 100, 100, 15)}`;

function ForgettingCurve({ rating }: { rating: (typeof recallRatings)[number] }) {
  const t = useT();
  const spacedPath =
    `M ${curveX(0)} ${curveY(100)} ${decaySegment(0, 100, rating.reviewX, rating.dipY)} ` +
    `L ${curveX(rating.reviewX)} ${curveY(rating.boostY)} ` +
    decaySegment(rating.reviewX, rating.boostY, 100, rating.endY);

  return (
    <div className="mt-5 rounded-2xl border border-[#8F3A1F]/10 bg-white/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/55">
          {t("Deine Erinnerungskurve", "Your memory curve")}
        </p>
        <span className="flex items-center gap-3 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-[#8F3A1F]/50">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-0.5 w-3 rounded-full bg-[#8F3A1F]/25" />
            {t("Ohne Wiederholung", "Without review")}
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ backgroundColor: rating.color }} />
            {t("Mit Active Recall", "With Active Recall")}
          </span>
        </span>
      </div>

      <svg
        viewBox="0 0 300 122"
        className="mt-3 h-28 w-full"
        role="img"
        aria-label={t(
          `Vergessenskurve: mit der Bewertung „${rating.label}“ wird die Karte ${rating.next} wiederholt und die Erinnerung dabei aufgefrischt.`,
          `Forgetting curve: with the "${rating.labelEn}" rating, the card is reviewed ${rating.nextEn}, refreshing the memory.`,
        )}
      >
        {/* Baseline: verblasst ohne jede Wiederholung */}
        <path d={FORGETTING_BASELINE_PATH} fill="none" stroke="#8F3A1F" strokeOpacity={0.28} strokeWidth={2} strokeDasharray="4 4" />

        {/* Wiederholungspunkt: senkrechte Markierung von "kurz davor" zu "aufgefrischt" */}
        <line
          x1={curveX(rating.reviewX)}
          x2={curveX(rating.reviewX)}
          y1={curveY(rating.dipY)}
          y2={curveY(rating.boostY)}
          stroke={rating.color}
          strokeWidth={1.5}
          strokeDasharray="2 3"
          strokeOpacity={0.5}
        />

        {/* Aktive Kurve: zeichnet sich per stroke-dashoffset selbst ein.
            `key={rating.key}` erzwingt bei jedem Bewertungswechsel einen
            frischen DOM-Knoten, damit die CSS-Animation zuverlässig von
            vorn beginnt statt an einem bereits fertig gezeichneten Pfad
            hängen zu bleiben. */}
        <path
          key={rating.key}
          d={spacedPath}
          fill="none"
          stroke={rating.color}
          strokeWidth={2.75}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={100}
          className="animate-curve-draw"
        />

        <circle
          key={`${rating.key}-dot`}
          cx={curveX(rating.reviewX)}
          cy={curveY(rating.boostY)}
          r={3.5}
          fill={rating.color}
          className="animate-curve-dot-in"
        />
      </svg>

      <div className="mt-1 flex items-center justify-between text-[0.65rem] font-medium text-[#8F3A1F]/55">
        <span>{t("Jetzt", "Now")}</span>
        <span className="font-semibold" style={{ color: rating.color }}>
          {t("Wiederholung", "Review")} {t(rating.next, rating.nextEn)}
        </span>
        <span>{t("Später", "Later")}</span>
      </div>

      <p className="mt-3 text-[0.68rem] leading-4 text-[#3A1D12]/45">
        {t(
          "Schematisch: reale Vergessenskurven hängen auch von Vorwissen, Interferenz und Schlaf ab, nicht nur von der Bewertung.",
          "Schematic: real forgetting curves also depend on prior knowledge, interference, and sleep, not just the rating.",
        )}
      </p>
    </div>
  );
}

function ActiveRecallDemo({ onPulse }: { onPulse?: (region: BrainRegionId) => void }) {
  const t = useT();
  const [ref, visible] = useRevealOnScroll<HTMLDivElement>();
  const [flipped, setFlipped] = useState(false);
  const [rating, setRating] = useState<CardRating | null>(null);
  const chosen = recallRatings.find((r) => r.key === rating) ?? null;

  function reset() {
    setFlipped(false);
    setRating(null);
  }

  // Zwei unterschiedliche Momente, zwei unterschiedliche Areale: der Versuch
  // dich zu erinnern (vor dem Aufdecken) ist die gezielte Suche des
  // präfrontalen Cortex; das Aufdecken selbst gleicht mit der im
  // Hippocampus abgelegten Spur ab und festigt sie neu.
  function flip() {
    setFlipped(true);
    onPulse?.("praefrontal");
  }

  function rate(key: CardRating) {
    setRating(key);
    onPulse?.("hippocampus");
  }

  return (
    <div ref={ref} className="mt-6">
      <RevealIn show={visible}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/62">
          {t("Live-Demo · selbst ausprobieren", "Live demo · try it yourself")}
        </p>
      </RevealIn>

      <RevealIn show={visible} delayMs={140} className="mx-auto mt-4 w-full max-w-xs">
        <div style={{ perspective: "1400px" }}>
          <button
            type="button"
            onClick={flip}
            disabled={flipped}
            aria-label={
              flipped
                ? t(
                    "Antwort: Meritokratie übersieht die ungleichen Startlinien.",
                    "Answer: meritocracy overlooks the unequal starting lines.",
                  )
                : t(
                    "Karte aufdecken: Meritokratie sagt, wer sich anstrengt, kommt nach oben – was übersieht dieser Satz?",
                    "Flip the card: meritocracy says work hard and you'll rise – what does that sentence overlook?",
                  )
            }
            className="group relative block h-52 w-full transition-transform duration-300 hover:-translate-y-1 disabled:hover:translate-y-0"
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Vorderseite – eine Frage, die wirklich Verständnis prüft */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#8F3A1F]/14 bg-white p-5 text-center shadow-[0_18px_40px_rgba(86,34,18,0.12)] transition-shadow duration-300 group-hover:border-[#F26A21]/30 group-hover:shadow-[0_26px_54px_rgba(86,34,18,0.18)]"
              style={{
                backfaceVisibility: "hidden",
                transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                transition: "transform 0.6s cubic-bezier(0.22,1,0.36,1)",
              }}
            >
              <span className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/50">
                {t("Verständnis-Check", "Understanding check")}
              </span>
              <span className="font-serif text-[0.95rem] leading-snug text-[#1C120C]">
                {t(
                  "Meritokratie: Wer sich anstrengt, kommt nach oben. Was übersieht dieser Satz?",
                  "Meritocracy: work hard and you'll rise. What does that sentence overlook?",
                )}
              </span>
              <span className="mt-1 text-[0.7rem] text-[#8F3A1F]/60">{t("Erst selbst beantworten, dann aufdecken →", "Answer it yourself first, then flip →")}</span>
            </div>

            {/* Rückseite */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#F26A21]/30 bg-[#FFF3EA] p-5 text-center shadow-[0_18px_40px_rgba(86,34,18,0.12)]"
              style={{
                backfaceVisibility: "hidden",
                transform: flipped ? "rotateY(0deg)" : "rotateY(-180deg)",
                transition: "transform 0.6s cubic-bezier(0.22,1,0.36,1)",
              }}
            >
              <span className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-[#F26A21]/60">
                {t("Kern der Antwort", "The gist")}
              </span>
              <span className="font-serif text-xl text-[#1C120C]">{t("Ungleiche Startlinien", "Unequal starting lines")}</span>
              <span className="mt-1 text-[0.72rem] leading-[1.15rem] text-[#6B3B24]">
                {t(
                  "„Verdienst“ misst oft mit, wer von Anfang an Bücher, Nachhilfe und Kontakte hatte – nicht die Anstrengung allein.",
                  "“Merit” quietly measures who had books, tutoring and contacts from the start – not effort alone.",
                )}
              </span>
            </div>

            <TapHint hideWhenClass="group-disabled:hidden" />
          </button>
        </div>
      </RevealIn>

      {flipped ? (
        <RevealIn show={flipped} className="mx-auto mt-5 w-full max-w-md">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {recallRatings.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => rate(r.key)}
                aria-pressed={rating === r.key}
                className="rounded-xl border px-3 py-2.5 text-sm font-semibold transition hover:-translate-y-0.5"
                style={
                  rating === r.key
                    ? { backgroundColor: r.color, borderColor: r.color, color: "#fff" }
                    : { backgroundColor: "#FFFBF4", borderColor: "rgba(143,58,31,0.16)", color: "#1C120C" }
                }
              >
                {t(r.label, r.labelEn)}
              </button>
            ))}
          </div>

          <div className="mt-4 min-h-[28px] text-center">
            {chosen ? (
              <p className="text-sm text-[#6B3B24]">
                {t("So planen Spaced-Repetition-Systeme wie", "This is how spaced-repetition systems like")}{" "}
                <span className="font-semibold text-[#1C120C]">Anki</span>{" "}
                {t("die nächste Wiederholung:", "schedule the next review:")}{" "}
                <span className="font-semibold" style={{ color: chosen.color }}>
                  {t(chosen.next, chosen.nextEn)}
                </span>
                .
              </p>
            ) : (
              <p className="text-sm text-[#8F3A1F]/55">{t("Wie leicht fiel dir die Erinnerung?", "How easily did you remember it?")}</p>
            )}
          </div>

          {chosen ? <ForgettingCurve rating={chosen} /> : null}

          {rating ? (
            <button
              type="button"
              onClick={reset}
              className="mx-auto mt-2 block text-xs font-semibold uppercase tracking-[0.16em] text-[#8F3A1F]/50 transition hover:text-[#8F3A1F] hover:underline hover:underline-offset-4"
            >
              {t("Nochmal versuchen", "Try again")}
            </button>
          ) : null}
        </RevealIn>
      ) : null}

      <RevealIn show={visible} delayMs={200} className="mt-6 flex flex-wrap justify-center gap-3">
        <ToolChip name={learningTools.anki.name} />
      </RevealIn>
    </div>
  );
}

// --- Feynman Technique: "Meritokratie" von der ersten Erklärung bis zur ---
// --- adressatengerechten Vereinfachung -------------------------------------

const meritocracyAudiences = [
  {
    icon: "🎒",
    label: "Grundschüler",
    labelEn: "Primary schooler",
    text: "Stell dir ein Wettrennen vor: Gewinnen soll, wer am schnellsten läuft – nur dürfen ein paar Kinder viel weiter vorne starten.",
    textEn: "Picture a race: whoever runs fastest should win – except a few kids get to start much further ahead.",
  },
  {
    icon: "🎧",
    label: "Jugendlicher",
    labelEn: "Teenager",
    text: "„Streng dich an, dann klappt das schon.“ Stimmt oft – nur zählt beim „Verdienst“ mit, wer mit Nachhilfe, Laptop und Kontakten losläuft.",
    textEn: "“Just work hard and it'll happen.” Often true – but “merit” quietly counts who set off with tutoring, a laptop and contacts.",
  },
  {
    icon: "🎓",
    label: "Politikwissenschaftlerin",
    labelEn: "Political scientist",
    text: "Statusverteilung nach gemessener Leistung. Der wunde Punkt ist die Messung: „Leistung“ trägt die ungleichen Startbedingungen schon in sich.",
    textEn: "Status allocated by measured performance. The sore point is the measuring: “performance” already carries the unequal starting conditions.",
  },
] as const;

/**
 * Getippte Suchzeile, die den Fachbegriff selbst eintippt statt ihn fertig
 * hinzustellen – der Auftakt der neuen Feynman-Sequenz. Eigene, kleinere
 * Variante von TypewriterHeadline (siehe dort): gleiche Grundmechanik
 * (Zeichen für Zeichen per verschachtelten setTimeouts, blinkender Caret aus
 * `animate-caret-blink`), aber mit einer bewusst eingebauten Zäsur nach den
 * ersten zwei Silben ("Meri…") statt gleichmäßigem Jitter – genau das macht
 * den Unterschied zwischen "getippt wirkend" und "wirklich überlegend
 * wirkend". `key={text}` am Aufrufort sorgt für einen sauberen Neustart bei
 * Sprachwechsel, exakt wie beim Hero-Pendant.
 */
function TypingConceptInput({ text, onDone }: { text: string; onDone?: () => void }) {
  const [revealed, setRevealed] = useState(0);
  const [caretSettled, setCaretSettled] = useState(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout>;
    let settleTimeoutId: ReturnType<typeof setTimeout>;
    let index = 0;

    // Zäsur nach 4 Zeichen: "Meri" ist im Deutschen wie im Englischen exakt
    // die ersten zwei Silben von Meritokratie/Meritocracy – danach eine
    // kurze, deutliche Pause, als würde man kurz überlegen, wie das Wort
    // weitergeht, bevor man zügig fertigschreibt.
    const HESITATE_AFTER_CHAR = 4;
    const HESITATION_MS = 560;

    function scheduleNext(delay: number) {
      timeoutId = setTimeout(tick, delay);
    }

    function tick() {
      if (cancelled) return;
      index += 1;
      setRevealed(index);

      if (index >= text.length) {
        onDoneRef.current?.();
        settleTimeoutId = setTimeout(() => {
          if (!cancelled) setCaretSettled(true);
        }, 500);
        return;
      }

      const delay = index === HESITATE_AFTER_CHAR ? HESITATION_MS : 42 + Math.random() * 58;
      scheduleNext(delay);
    }

    scheduleNext(280);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      clearTimeout(settleTimeoutId);
    };
  }, [text]);

  return (
    <div className="inline-flex items-center gap-2.5 rounded-full border border-[#8F3A1F]/16 bg-white px-4 py-2.5 shadow-[0_10px_26px_rgba(86,34,18,0.08)]">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8F3A1F]/40">
        <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="min-h-[1.6em] font-serif text-lg text-[#1C120C]">
        {text.slice(0, revealed)}
        <span
          aria-hidden="true"
          className={`ml-0.5 inline-block h-[0.85em] w-[2px] translate-y-[0.1em] rounded-full bg-[#F26A21] align-middle transition-opacity duration-500 ${
            caretSettled ? "opacity-0" : "animate-caret-blink"
          }`}
        />
      </span>
    </div>
  );
}

/**
 * Vertikale Verbindungslinie zwischen zwei Mindmap-Ebenen. Animiert per
 * `height` statt `transform: scaleY` – ein Transform würde den Layout-Raum
 * sofort in voller Höhe reservieren (sichtbare Lücke, bevor die Linie
 * "wächst"), eine wachsende Höhe nimmt ihren Platz erst während der
 * Animation tatsächlich ein.
 */
function MindConnector({ show, delayMs = 0 }: { show: boolean; delayMs?: number }) {
  return (
    <div
      aria-hidden="true"
      className="w-px bg-gradient-to-b from-[#F26A21]/55 to-[#F26A21]/15 transition-[height] duration-500 ease-out"
      style={{ height: show ? "20px" : "0px", transitionDelay: show ? `${delayMs}ms` : "0ms" }}
    />
  );
}

/**
 * Eine Verzweigung der Mindmap: ein horizontaler Ast wächst aus der Mitte,
 * darunter poppen die einzelnen Knoten nacheinander auf (leichtes
 * Überschwingen per cubic-bezier statt linearem ease-out – wirkt organischer,
 * eher "hingesetzt" als "eingeblendet"). Trägt beliebige Node-Inhalte
 * (schmale Chips für die freien Assoziationen, breitere Karten für die
 * Zielgruppen), die Ast-Mechanik bleibt identisch.
 */
function MindBranchRow({
  show,
  items,
  branchWidthPx = 260,
}: {
  show: boolean;
  items: { key: string; node: ReactNode }[];
  branchWidthPx?: number;
}) {
  return (
    <div className="flex flex-col items-center">
      <div
        aria-hidden="true"
        className="h-px bg-[#F26A21]/35 transition-[width] duration-500 ease-out"
        style={{ width: show ? `${branchWidthPx}px` : "0px", maxWidth: "92%" }}
      />
      <div className="mt-0 flex flex-wrap justify-center gap-x-3 gap-y-3">
        {items.map((item, i) => (
          <div key={item.key} className="flex flex-col items-center">
            <div
              aria-hidden="true"
              className="w-px bg-[#F26A21]/35 transition-[height] duration-300 ease-out"
              style={{ height: show ? "10px" : "0px", transitionDelay: show ? `${260 + i * 100}ms` : "0ms" }}
            />
            <div
              className="transition-all duration-500"
              style={{
                transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)",
                transitionDelay: show ? `${320 + i * 100}ms` : "0ms",
                opacity: show ? 1 : 0,
                transform: show ? "scale(1) translateY(0)" : "scale(0.65) translateY(-8px)",
              }}
            >
              {item.node}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Die Analogie-Zeichnung, die die Feynman-Erklärung von "Meritokratie" auf
 * EIN Bild eindampft: zwei Läufer, exakt gleich lange Laufstrecke (gleich
 * lange Balken, gleiche Dauer, gleiches Easing – also sichtbar dieselbe
 * Anstrengung), nur die Startlinie ist verschieden. Wer vorne startet, reißt
 * das Zielband; wer bei null startet, bleibt trotz identischer Anstrengung
 * auf der Strecke. Genau das ist der Einwand gegen "wer sich anstrengt,
 * kommt nach oben", ins Bild übersetzt.
 *
 * Bewegt wird ausschließlich per `transform` (scaleX für die Balken,
 * translateX für die Punkte) statt der rohen SVG-Attribute x2/cx – Browser
 * unterstützen CSS-Transitions auf Transforms zuverlässig, auf rohen
 * Linien-Attributen dagegen nicht einheitlich. `transformBox: fill-box`
 * verankert den Ursprung am Element selbst statt am viewBox-Ursprung.
 */
function MeritRaceVisual({
  visible,
  start,
  effortLabel,
  headStartLabel,
}: {
  /** Card selbst sichtbar (Fade/Slide-in) – unabhängig davon, ob die Läufer
   *  bereits losgelaufen sind. Getrennt von `start`, damit die Karte erst in
   *  Ruhe ankommt, bevor irgendetwas darin sich bewegt. */
  visible: boolean;
  start: boolean;
  effortLabel: string;
  headStartLabel: string;
}) {
  const t = useT();

  const FINISH_X = 200;
  const RUN = 76; // beide laufen exakt gleich weit
  const HEAD_Y = 22;
  const EFFORT_Y = 44;
  const HEAD_START_X = FINISH_X - RUN; // 124 – endet genau auf der Ziellinie
  const EFFORT_START_X = 22; // startet bei ~null
  const EFFORT_END_X = EFFORT_START_X + RUN; // 98 – weit vom Ziel

  return (
    <div
      className="mt-4 transition-all duration-500 ease-out"
      style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(10px)" }}
    >
      <svg viewBox="0 0 220 64" className="w-full" aria-hidden="true">
        <defs>
          <linearGradient id="meritRaceGradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#D92F16" />
            <stop offset="100%" stopColor="#F26A21" />
          </linearGradient>
        </defs>

        {/* zwei Bahnen */}
        <line x1="12" y1={HEAD_Y} x2={FINISH_X} y2={HEAD_Y} stroke="#8F3A1F" strokeOpacity="0.12" strokeWidth="1.5" strokeDasharray="1 5" strokeLinecap="round" />
        <line x1="12" y1={EFFORT_Y} x2={FINISH_X} y2={EFFORT_Y} stroke="#8F3A1F" strokeOpacity="0.12" strokeWidth="1.5" strokeDasharray="1 5" strokeLinecap="round" />

        {/* Ziellinie über beide Bahnen */}
        <line x1={FINISH_X} y1="8" x2={FINISH_X} y2="58" stroke="#1C120C" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />

        {/* Startmarken – die ungleichen Startlinien sind schon vor dem Lauf da */}
        <line x1={HEAD_START_X} y1={HEAD_Y - 7} x2={HEAD_START_X} y2={HEAD_Y + 7} stroke="#8F3A1F" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
        <line x1={EFFORT_START_X} y1={EFFORT_Y - 7} x2={EFFORT_START_X} y2={EFFORT_Y + 7} stroke="#8F3A1F" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />

        {/* Vorsprung: gleich langer Balken, startet aber direkt vor dem Ziel */}
        <line
          x1={HEAD_START_X}
          y1={HEAD_Y}
          x2={FINISH_X}
          y2={HEAD_Y}
          stroke="#8F3A1F"
          strokeOpacity="0.5"
          strokeWidth="3"
          strokeLinecap="round"
          style={{
            transform: start ? "scaleX(1)" : "scaleX(0)",
            transformOrigin: "0% 50%",
            transformBox: "fill-box",
            transition: "transform 1200ms cubic-bezier(0.22,1,0.36,1)",
          }}
        />
        <circle
          cx={HEAD_START_X}
          cy={HEAD_Y}
          r="4.5"
          fill="#FFFBF4"
          stroke="#8F3A1F"
          strokeOpacity="0.55"
          strokeWidth="2"
          style={{
            transform: start ? `translateX(${RUN}px)` : "translateX(0px)",
            transformBox: "fill-box",
            transition: "transform 1200ms cubic-bezier(0.22,1,0.36,1)",
          }}
        />

        {/* Leistung: exakt gleich langer Balken, gleiche Dauer – nur von null */}
        <line
          x1={EFFORT_START_X}
          y1={EFFORT_Y}
          x2={EFFORT_END_X}
          y2={EFFORT_Y}
          stroke="url(#meritRaceGradient)"
          strokeWidth="3"
          strokeLinecap="round"
          style={{
            transform: start ? "scaleX(1)" : "scaleX(0)",
            transformOrigin: "0% 50%",
            transformBox: "fill-box",
            transition: "transform 1200ms cubic-bezier(0.22,1,0.36,1)",
          }}
        />
        <circle
          cx={EFFORT_START_X}
          cy={EFFORT_Y}
          r="5"
          fill="#D7352A"
          style={{
            transform: start ? `translateX(${RUN}px)` : "translateX(0px)",
            transformBox: "fill-box",
            transition: "transform 1200ms cubic-bezier(0.22,1,0.36,1)",
          }}
        />

        {/* was Leistung trotz gleicher Anstrengung noch fehlt */}
        <line
          x1={EFFORT_END_X}
          y1={EFFORT_Y}
          x2={FINISH_X}
          y2={EFFORT_Y}
          stroke="#D7352A"
          strokeOpacity="0.5"
          strokeWidth="2"
          strokeDasharray="3 3"
          strokeLinecap="round"
          style={{
            opacity: start ? 1 : 0,
            transition: "opacity 400ms ease-out",
            transitionDelay: start ? "1250ms" : "0ms",
          }}
        />

        {/* Vorsprung reißt das Band – zwei kurze Flicks rechts der Ziellinie */}
        <path
          d={`M203 ${HEAD_Y - 5} l7 -3 M203 ${HEAD_Y + 5} l7 3 M205 ${HEAD_Y} l6 0`}
          stroke="#F26A21"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
          style={{
            opacity: start ? 1 : 0,
            transition: "opacity 300ms ease-out",
            transitionDelay: start ? "1150ms" : "0ms",
          }}
        />
      </svg>

      <div className="relative mt-1.5 h-8 text-[0.6rem] font-semibold uppercase tracking-[0.09em]">
        <span className="absolute -translate-x-1/2 text-[#8F3A1F]/55" style={{ left: `${(HEAD_START_X / 220) * 100}%` }}>
          {headStartLabel}
        </span>
        <span className="absolute -translate-x-1/2 text-[#D7352A]" style={{ left: `${(EFFORT_START_X / 220) * 100}%` }}>
          {effortLabel}
        </span>
      </div>

      <p className="mt-1 text-center text-[0.72rem] leading-4 text-[#6B3B24]">
        {t(
          "Gleich lange Strecke, gleiche Anstrengung – nur die Startlinie war anders.",
          "Same distance, same effort – only the starting line was different.",
        )}
      </p>
    </div>
  );
}

/**
 * Feynman-Technik als eine einzige, durchgehend animierte Mindmap statt
 * separater Textkarten: Alles hängt an EINEM Stamm, der sich Stufe für Stufe
 * aufbaut – exakt in der Reihenfolge, in der man die Technik auch wirklich
 * anwendet. Jede Stufe steuert GENAU EIN Element; keine verschachtelten,
 * zusätzlich verzögerten Wrapper-Divs, deren eigene Verzögerung sich mit der
 * internen Verzögerung des Kindelements überlagern könnte (führte in einer
 * Zwischenversion dazu, dass die Rennlinien schon fertig gewachsen waren,
 * bevor ihr Container überhaupt sichtbar wurde) – jede Stufe schaltet ihr
 * Element stattdessen erst GENAU DANN frei, wenn es an der Reihe ist.
 *
 *   0 → 1  Begriff eingetippt (TypingConceptInput, wartet auf echtes Ende).
 *   1 → 2  Ideen-Ast (3 freie Assoziationen) fertig aufgeblüht.
 *   2 → 3  Verbindungslinie zum Bild fertig gewachsen.
 *   3 → 4  Renngrafik fertig gelaufen.
 *   4 → 5  Verbindungslinie zur Zielgruppen-Verzweigung fertig gewachsen.
 *   5      Zielgruppen-Ast (3 Karten) blüht auf.
 */
function FeynmanMeritocracyDemo({ onPulse }: { onPulse?: (region: BrainRegionId) => void }) {
  const t = useT();
  const { locale } = useLocale();
  const [ref, visible] = useRevealOnScroll<HTMLDivElement>();
  const [stage, setStage] = useState(0);

  useEffect(() => {
    if (!visible) return undefined;

    const ADVANCE_AFTER: Partial<Record<number, number>> = {
      1: 900, // Ideen-Ast braucht bis ~ (260+2*100+500)ms zum vollen Aufblühen
      2: 500, // Verbindungslinie zum Bild
      3: 1900, // volle Renn-Animation (1200ms Lauf) + Zielband + Rest-Distanz
      4: 500, // Verbindungslinie zur Zielgruppen-Verzweigung
    };
    const delay = ADVANCE_AFTER[stage];
    if (delay === undefined) return undefined;

    const id = window.setTimeout(() => {
      setStage((s) => s + 1);
      if (stage === 2) onPulse?.("broca");
      if (stage === 4) onPulse?.("praefrontal");
    }, delay);
    return () => window.clearTimeout(id);
  }, [stage, visible, onPulse]);

  const ideaItems = [t("Leistung zählt", "merit counts"), t("fair?", "fair?"), t("… Startlinie?", "… starting line?")].map(
    (label) => ({
      key: label,
      node: (
        <span className="rounded-full border border-dashed border-[#F26A21]/40 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#8F3A1F]">
          {label}
        </span>
      ),
    }),
  );

  const audienceItems = meritocracyAudiences.map((a) => ({
    key: a.label,
    node: (
      <div className="flex h-full w-[13.5rem] max-w-[80vw] items-start gap-2 rounded-2xl border border-[#F26A21]/16 bg-white px-3.5 py-3 text-left shadow-[0_10px_24px_rgba(86,34,18,0.06)]">
        <span className="text-lg" aria-hidden="true">
          {a.icon}
        </span>
        <p className="text-xs leading-5 text-[#6B3B24]">
          <span className="font-semibold text-[#1C120C]">{t(a.label, a.labelEn)}: </span>
          {t(a.text, a.textEn)}
        </p>
      </div>
    ),
  }));

  return (
    <div ref={ref} className="mt-6 flex flex-col items-center">
      <TypingConceptInput
        key={locale}
        text={t("Meritokratie", "Meritocracy")}
        onDone={() => {
          setStage(1);
          onPulse?.("wernicke");
        }}
      />

      <MindConnector show={stage >= 1} />
      <MindBranchRow show={stage >= 1} items={ideaItems} branchWidthPx={200} />

      <MindConnector show={stage >= 2} />
      <div className="w-full max-w-xs">
        <MeritRaceVisual
          visible={stage >= 2}
          start={stage >= 3}
          effortLabel={t("Leistung", "Effort")}
          headStartLabel={t("Vorsprung", "Head start")}
        />
      </div>

      <MindConnector show={stage >= 4} />
      <MindBranchRow show={stage >= 5} items={audienceItems} branchWidthPx={340} />
    </div>
  );
}

// --- Situiertes Lernen: isolierte Grammatik-Formel vs. dieselbe Konstruktion
// --- in einem echten Projekt. Der Schüler schreibt einen kurzen Text über
// --- die eigene "Startlinie" – Vorteile und Nachteile, mit denen er in die
// --- Meritokratie gestartet ist. Der irreale Konditional entsteht dabei von
// --- selbst, weil man ihn zum Durchdenken des eigenen Wegs braucht – nicht,
// --- weil er in der Tabelle steht. --------------------------------------

function SituatedLearningDemo({ onPulse }: { onPulse?: (region: BrainRegionId) => void }) {
  const t = useT();
  const [ref, visible] = useRevealOnScroll<HTMLDivElement>();

  // Der Moment, in dem der eigene Satz nach der Struktur verlangt (delayMs 300,
  // siehe unten): Bedeutung, Erinnerung und die selbst erlebte Situation docken
  // gleichzeitig an – anders als bei der isolierten Formel links. Die drei
  // beteiligten Areale pulsen deshalb kurz nacheinander statt alle auf einmal,
  // um genau dieses Zusammenspiel spürbar zu machen.
  useEffect(() => {
    if (!visible || !onPulse) return;
    const timeouts = [
      window.setTimeout(() => onPulse("temporal"), 300),
      window.setTimeout(() => onPulse("hippocampus"), 460),
      window.setTimeout(() => onPulse("motor"), 620),
    ];
    return () => timeouts.forEach(window.clearTimeout);
  }, [visible, onPulse]);

  return (
    <div ref={ref} className="mt-7">
      <div className="grid gap-4 md:grid-cols-[0.8fr_auto_1.2fr] md:items-center">
        <RevealIn show={visible} className="rounded-2xl border border-[#8F3A1F]/10 bg-[#F3EAE0] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/45">{t("So nicht: isoliert", "Not like this: isolated")}</p>
          <p className="mt-3 font-serif text-[0.95rem] leading-snug text-[#7A5B4C] sm:text-lg">„If I hadn&apos;t …, I would have …“</p>
          <p className="mt-1 text-sm text-[#7A5B4C]/75">{t("= die Wenn-dann-Formel für den Rückblick – auswendig, ohne eigenen Fall", "= the if-then formula for looking back – memorized, with no case of your own")}</p>
        </RevealIn>

        <RevealIn show={visible} delayMs={150} className="flex items-center justify-center gap-2 md:flex-col">
          <span aria-hidden="true" className="h-px w-8 bg-[#F26A21]/40 md:h-8 md:w-px" />
          <span className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-[#C65220]">{t("im Projekt", "in a project")}</span>
          <span aria-hidden="true" className="h-px w-8 bg-[#F26A21]/40 md:h-8 md:w-px" />
        </RevealIn>

        <RevealIn show={visible} delayMs={300}>
          <div className="mx-auto max-w-sm overflow-hidden rounded-[1.5rem] border border-[#F26A21]/20 bg-white shadow-[0_18px_40px_rgba(86,34,18,0.10)]">
            <div className="flex items-center justify-between gap-3 border-b border-[#8F3A1F]/10 bg-[#FFF6EC] px-4 py-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F26A21]/70">
                {t("Projekt · „Meine Startlinie“", "Project · “My starting line”")}
              </p>
              <span className="shrink-0 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#8F3A1F]/45">
                {t("1 Absatz", "1 paragraph")}
              </span>
            </div>

            <div
              className="px-4 py-4 font-serif text-[0.95rem] leading-7 text-[#3A1D12]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(to bottom, transparent 0, transparent 27px, rgba(143,58,31,0.10) 27px, rgba(143,58,31,0.10) 28px)",
              }}
            >
              <RevealIn show={visible} delayMs={520}>
                <span className="block">Dad lost his job the year I turned sixteen, so I&apos;ve stacked shelves every weekend since.</span>
              </RevealIn>
              <RevealIn show={visible} delayMs={900}>
                <span className="block">
                  My classmates spent those Saturdays at revision workshops.{" "}
                  <span className="rounded bg-[#F26A21]/14 px-1 font-semibold text-[#8F3A1F] underline decoration-[#F26A21]/50 decoration-2 underline-offset-2">
                    If I hadn&apos;t needed that money, I&apos;d have had the same shot
                  </span>{" "}
                  they did.
                </span>
              </RevealIn>
            </div>

            <div className="border-t border-[#8F3A1F]/10 bg-[#FFFBF4] px-4 py-2.5 text-[0.7rem] leading-4 text-[#6B3B24]">
              {t("Liest du nächste Stunde vor – daraus wird eine echte Diskussion.", "You read it aloud next lesson – it turns into a real discussion.")}
            </div>
          </div>
        </RevealIn>
      </div>

      <RevealIn show={visible} delayMs={1200}>
        <p className="mt-5 border-l-2 border-[#F26A21]/30 pl-4 text-sm leading-7 text-[#6B3B24]">
          {t(
            "Kein Lückentext. Du denkst deinen eigenen Weg durch – und brauchst das „hätte … gehabt“ genau dann, um zu sagen, was ohne den Startnachteil möglich gewesen wäre. So sitzt die Konstruktion.",
            "No fill-in-the-blank. You think through your own path – and you need the “would have” exactly when you say what would have been possible without the head start you didn't get. That's what makes the construction stick.",
          )}
        </p>
      </RevealIn>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Drei echte Stunden statt einer erfundenen Marketing-Szene: Deutsch
// (Grundpfeiler einer Dramenanalyse), Englisch (Demokratie vs. Autokratie)
// und Spanisch (Kolonialismus & Sprache in Südamerika). In jeder Stunde
// wenden dieselben drei Techniken (A Active Recall, B Situiertes Lernen,
// C Feynman-Technik) sich auf GENAU DEN gleichen Sachverhalt an, statt drei
// beliebig zusammengewürfelte Beispiele zu zeigen. `ExampleLessonId` ist
// bewusst von `Locale` (der UI-Sprache der Seite) getrennt: Kartentext,
// Chat-Zeilen und getippter Fachbegriff bleiben fest in ihrer eigenen
// Stunden-Sprache, unabhängig vom DE/EN-Schalter – nur die erklärenden
// Bildunterschriften folgen weiter `t()`.
// ---------------------------------------------------------------------------

type ExampleLessonId = "de" | "en" | "es";

interface ExampleLessonMeta {
  id: ExampleLessonId;
  icon: (props: { className?: string }) => ReactNode;
  gradient: string;
  name: string;
  nameEn: string;
  subject: string;
  subjectEn: string;
}

const EXAMPLE_LESSONS: ExampleLessonMeta[] = [
  {
    id: "de",
    icon: BrandenburgerTorIcon,
    gradient: "from-[#1C120C] via-[#723018] to-[#F26A21]",
    name: "Deutsch",
    nameEn: "German",
    subject: "Grundpfeiler einer Dramenanalyse",
    subjectEn: "Foundations of drama analysis",
  },
  {
    id: "en",
    icon: BigBenIcon,
    gradient: "from-[#8F3A1F] via-[#D85A21] to-[#F6A160]",
    name: "Englisch",
    nameEn: "English",
    subject: "Demokratie vs. Autokratie",
    subjectEn: "Democracy vs. autocracy",
  },
  {
    id: "es",
    icon: SagradaFamiliaIcon,
    gradient: "from-[#D92F16] via-[#F26A21] to-[#FBCBA0]",
    name: "Spanisch",
    nameEn: "Spanish",
    subject: "Kolonialismus & Sprache in Südamerika",
    subjectEn: "Colonialism & language in South America",
  },
];

// --- A) Active Recall: Flip-Karte + Spaced-Repetition-Bewertung, je Stunde -
// --- ein anderer Fachbegriff, dieselbe Mechanik wie bei jeder Anki-Karte ---

interface ExampleRecallContent {
  kicker: string;
  kickerEn: string;
  front: string;
  frontCaption: string;
  frontCaptionEn: string;
  backLabel: string;
  backLabelEn: string;
  backTitle: string;
  backTitleEn: string;
  backDetail: string;
  backDetailEn: string;
  ariaQuestion: string;
  ariaQuestionEn: string;
  ariaAnswer: string;
  ariaAnswerEn: string;
}

const EXAMPLE_RECALL_CONTENT: Record<ExampleLessonId, ExampleRecallContent> = {
  de: {
    kicker: "Fachbegriff",
    kickerEn: "Literary term",
    front: "Antagonist",
    frontCaption: "Erst überlegen, dann aufdecken →",
    frontCaptionEn: "Think first, then flip →",
    backLabel: "Bedeutung",
    backLabelEn: "Meaning",
    backTitle: "Der Gegenspieler der Hauptfigur",
    backTitleEn: "The protagonist's opposing force",
    backDetail:
      "In einem bürgerlichen Trauerspiel wie „Kabale und Liebe“ ist das z. B. der Vater, der die Verbindung der Liebenden aus Standesgründen verhindern will – aus genau diesem Widerstand entsteht der Konflikt.",
    backDetailEn:
      "In a domestic tragedy like Schiller's “Kabale und Liebe,” it's the father who blocks the lovers' match on grounds of social class – the conflict grows directly out of that resistance.",
    ariaQuestion: "Karte aufdecken: Was ist ein Antagonist?",
    ariaQuestionEn: "Flip the card: what is an antagonist?",
    ariaAnswer: "Ein Antagonist ist der Gegenspieler der Hauptfigur.",
    ariaAnswerEn: "An antagonist is the protagonist's opposing force.",
  },
  en: {
    kicker: "Begriff",
    kickerEn: "Concept",
    front: "checks and balances",
    frontCaption: "Erst überlegen, dann aufdecken →",
    frontCaptionEn: "Think first, then flip →",
    backLabel: "Bedeutung",
    backLabelEn: "Meaning",
    backTitle: "Macht ist verteilt, nicht konzentriert",
    backTitleEn: "Power is distributed, not concentrated",
    backDetail:
      "Exekutive, Legislative und Judikative begrenzen sich gegenseitig. Wird die Unabhängigkeit der Gerichte angetastet, kippt genau diese Kontrolle zuerst – oft der erste Schritt auf dem Weg zur Autokratie.",
    backDetailEn:
      "The executive, legislature, and judiciary each limit the others. Undermine the courts' independence and that check usually falls first – often the opening move on the road to autocracy.",
    ariaQuestion: "Karte aufdecken: Was bedeutet „checks and balances“?",
    ariaQuestionEn: "Flip the card: what does “checks and balances” mean?",
    ariaAnswer: "„Checks and balances“ bedeutet, dass sich die drei Gewalten gegenseitig kontrollieren.",
    ariaAnswerEn: "“Checks and balances” means the three branches of power keep each other in check.",
  },
  es: {
    kicker: "Vokabel",
    kickerEn: "Vocabulary",
    front: "el mestizaje",
    frontCaption: "Erst überlegen, dann aufdecken →",
    frontCaptionEn: "Think first, then flip →",
    backLabel: "Bedeutung",
    backLabelEn: "Meaning",
    backTitle: "Die Vermischung von Kulturen und Ethnien",
    backTitleEn: "The blending of cultures and ethnicities",
    backDetail:
      "Entstanden in der Kolonialzeit, als sich indigene und spanische Bevölkerung vermischten – bis heute prägt „el mestizaje“ die Identität weiter Teile Lateinamerikas, während dabei viele indigene Sprachen an den Rand gedrängt wurden.",
    backDetailEn:
      "Born of the colonial era, when Indigenous and Spanish populations intermixed – “el mestizaje” still shapes identity across much of Latin America today, even as many Indigenous languages were pushed to the margins in the process.",
    ariaQuestion: "Karte aufdecken: Was bedeutet „el mestizaje“?",
    ariaQuestionEn: "Flip the card: what does “el mestizaje” mean?",
    ariaAnswer: "„El mestizaje“ bezeichnet die Vermischung von Kulturen und Ethnien.",
    ariaAnswerEn: "“El mestizaje” refers to the blending of cultures and ethnicities.",
  },
};

function LessonRecallDemo({ lesson }: { lesson: ExampleLessonId }) {
  const t = useT();
  const [ref, visible] = useRevealOnScroll<HTMLDivElement>();
  const [flipped, setFlipped] = useState(false);
  const [rating, setRating] = useState<CardRating | null>(null);
  const content = EXAMPLE_RECALL_CONTENT[lesson];
  const chosen = recallRatings.find((r) => r.key === rating) ?? null;

  return (
    <div ref={ref} className="mt-6">
      <RevealIn show={visible}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/62">
          {t("Live-Demo · selbst ausprobieren", "Live demo · try it yourself")}
        </p>
      </RevealIn>

      <RevealIn show={visible} delayMs={140} className="mx-auto mt-4 w-full max-w-xs">
        <div style={{ perspective: "1400px" }}>
          <button
            type="button"
            onClick={() => setFlipped(true)}
            disabled={flipped}
            aria-label={flipped ? t(content.ariaAnswer, content.ariaAnswerEn) : t(content.ariaQuestion, content.ariaQuestionEn)}
            className="group relative block h-44 w-full transition-transform duration-300 hover:-translate-y-1 disabled:hover:translate-y-0"
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Vorderseite */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#8F3A1F]/14 bg-white p-6 text-center shadow-[0_18px_40px_rgba(86,34,18,0.12)] transition-shadow duration-300 group-hover:border-[#F26A21]/30 group-hover:shadow-[0_26px_54px_rgba(86,34,18,0.18)]"
              style={{
                backfaceVisibility: "hidden",
                transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                transition: "transform 0.6s cubic-bezier(0.22,1,0.36,1)",
              }}
            >
              <span className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/50">
                {t(content.kicker, content.kickerEn)}
              </span>
              <span className="font-serif text-2xl text-[#1C120C]">{content.front}</span>
              <span className="mt-1 text-xs text-[#8F3A1F]/60">{t(content.frontCaption, content.frontCaptionEn)}</span>
            </div>

            {/* Rückseite */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#F26A21]/30 bg-[#FFF3EA] p-6 text-center shadow-[0_18px_40px_rgba(86,34,18,0.12)]"
              style={{
                backfaceVisibility: "hidden",
                transform: flipped ? "rotateY(0deg)" : "rotateY(-180deg)",
                transition: "transform 0.6s cubic-bezier(0.22,1,0.36,1)",
              }}
            >
              <span className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#F26A21]/60">
                {t(content.backLabel, content.backLabelEn)}
              </span>
              <span className="font-serif text-2xl text-[#1C120C]">{t(content.backTitle, content.backTitleEn)}</span>
              <span className="mt-1 text-xs leading-5 text-[#6B3B24]">{t(content.backDetail, content.backDetailEn)}</span>
            </div>

            <TapHint hideWhenClass="group-disabled:hidden" />
          </button>
        </div>
      </RevealIn>

      {flipped ? (
        <RevealIn show={flipped} className="mx-auto mt-5 w-full max-w-md">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {recallRatings.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRating(r.key)}
                aria-pressed={rating === r.key}
                className="rounded-xl border px-3 py-2.5 text-sm font-semibold transition hover:-translate-y-0.5"
                style={
                  rating === r.key
                    ? { backgroundColor: r.color, borderColor: r.color, color: "#fff" }
                    : { backgroundColor: "#FFFBF4", borderColor: "rgba(143,58,31,0.16)", color: "#1C120C" }
                }
              >
                {t(r.label, r.labelEn)}
              </button>
            ))}
          </div>

          <div className="mt-4 min-h-[28px] text-center">
            {chosen ? (
              <p className="text-sm text-[#6B3B24]">
                {t("So planen Spaced-Repetition-Systeme wie", "This is how spaced-repetition systems like")}{" "}
                <span className="font-semibold text-[#1C120C]">Anki</span>{" "}
                {t("die nächste Wiederholung:", "schedule the next review:")}{" "}
                <span className="font-semibold" style={{ color: chosen.color }}>
                  {t(chosen.next, chosen.nextEn)}
                </span>
                .
              </p>
            ) : (
              <p className="text-sm text-[#8F3A1F]/55">{t("Wie leicht fiel dir die Erinnerung?", "How easily did you remember it?")}</p>
            )}
          </div>

          {chosen ? <ForgettingCurve rating={chosen} /> : null}

          {rating ? (
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setRating(null);
              }}
              className="mx-auto mt-2 block text-xs font-semibold uppercase tracking-[0.16em] text-[#8F3A1F]/50 transition hover:text-[#8F3A1F] hover:underline hover:underline-offset-4"
            >
              {t("Nochmal versuchen", "Try again")}
            </button>
          ) : null}
        </RevealIn>
      ) : null}

      <RevealIn show={visible} delayMs={200} className="mt-6 flex flex-wrap justify-center gap-3">
        <ToolChip name={learningTools.anki.name} />
      </RevealIn>
    </div>
  );
}

// --- C) Feynman-Technik: getippter Begriff → Assoziationen → ein Bild, das -
// --- zum jeweiligen Sachverhalt passt → adressatengerechte Erklärungen -----

interface ExampleFeynmanAudience {
  icon: string;
  label: string;
  labelEn: string;
  text: string;
  textEn: string;
}

interface ExampleFeynmanContent {
  /** Fest in der Stundensprache, unabhängig vom DE/EN-Schalter – wie der
   *  Flip-Karten-Begriff in LessonRecallDemo. */
  term: string;
  /** Drei kurze Assoziations-Chips, ebenfalls fest in der Stundensprache. */
  ideas: string[];
  audiences: ExampleFeynmanAudience[];
}

const EXAMPLE_FEYNMAN_CONTENT: Record<ExampleLessonId, ExampleFeynmanContent> = {
  de: {
    term: "Peripetie",
    ideas: ["Wendepunkt", "kein Zurück mehr", "Höhepunkt?"],
    audiences: [
      {
        icon: "🎒",
        label: "Grundschüler",
        labelEn: "Primary schooler",
        text: "Das ist der Moment in der Geschichte, an dem sich plötzlich alles ändert – wie eine Achterbahn kurz vor dem großen Sturz.",
        textEn: "It's the moment in the story where everything suddenly flips – like a rollercoaster right before the big drop.",
      },
      {
        icon: "🎧",
        label: "Mitschülerin",
        labelEn: "Classmate",
        text: "Der Punkt, an dem es kein Zurück mehr gibt – ab da steuert die Handlung nur noch auf die Katastrophe oder die Lösung zu.",
        textEn: "The point of no return – from here the plot only drives toward the catastrophe or the resolution.",
      },
      {
        icon: "🎓",
        label: "Deutschlehrerin",
        labelEn: "German teacher",
        text: "Der Umschlagpunkt nach Freytags Pyramide, an dem sich das Handlungsglück der Hauptfigur unwiderruflich wendet – von altgr. „peripéteia“, Umschwung.",
        textEn: "The turning point in Freytag's pyramid where the protagonist's fortune irreversibly reverses – from Ancient Greek “peripéteia,” reversal.",
      },
    ],
  },
  en: {
    term: "Autocracy",
    ideas: ["one person decides", "no checks?", "elections?"],
    audiences: [
      {
        icon: "🎒",
        label: "Grundschüler",
        labelEn: "Primary schooler",
        text: "Eine einzige Person trifft alle wichtigen Entscheidungen, und niemand kann sie wirklich abwählen.",
        textEn: "One single person makes all the big decisions, and nobody can really vote them out.",
      },
      {
        icon: "🎧",
        label: "Jugendlicher",
        labelEn: "Teenager",
        text: "Klingt effizient – keine endlosen Debatten. Aber was passiert, sobald genau diese eine Person sich irrt?",
        textEn: "Sounds efficient – no endless debates. But what happens the moment that one person gets it wrong?",
      },
      {
        icon: "🎓",
        label: "Politikwissenschaftlerin",
        labelEn: "Political scientist",
        text: "Macht konzentriert sich in einem Amt oder einer Partei, bei schwacher oder fehlender Gewaltenteilung – von griech. „autokrateia“, Selbstherrschaft.",
        textEn: "Power concentrated in one office or party, with weak or absent checks and balances – from Greek “autokrateia,” rule by oneself.",
      },
    ],
  },
  es: {
    term: "la colonización lingüística",
    ideas: ["lengua impuesta", "identidad", "resistencia"],
    audiences: [
      {
        icon: "🎒",
        label: "Grundschüler",
        labelEn: "Primary schooler",
        text: "Als die Spanier kamen, mussten viele Menschen plötzlich eine ganz neue Sprache lernen, statt ihrer eigenen.",
        textEn: "When the Spanish arrived, lots of people suddenly had to learn a whole new language instead of their own.",
      },
      {
        icon: "🎧",
        label: "Jugendlicher",
        labelEn: "Teenager",
        text: "Heute ist Spanisch fast überall in Südamerika die Amtssprache – aber Hunderte indigene Sprachen sind dadurch bedroht oder schon verschwunden.",
        textEn: "Today Spanish is the official language almost everywhere in South America – but hundreds of Indigenous languages became endangered or disappeared because of it.",
      },
      {
        icon: "🎓",
        label: "Linguistin",
        labelEn: "Linguist",
        text: "Sprachverschiebung als Herrschaftsinstrument: Kolonialverwaltung und Kirche institutionalisierten Spanisch systematisch – mit Folgen für Identität und Bildungszugang bis heute.",
        textEn: "Language shift as an instrument of rule: colonial administration and the Church systematically institutionalized Spanish – with consequences for identity and access to education that persist today.",
      },
    ],
  },
};

/**
 * Drei fachlich unterschiedliche Zwischenbilder statt eines universellen
 * Diagramms – ein Spannungsbogen passt zur Dramenanalyse, ein Spektrum zu
 * Demokratie/Autokratie, ein Zeitstrahl zur Sprachverdrängung. Reine
 * CSS-Transitions auf `stroke-dashoffset`/`transform`/`height`, ausgelöst
 * durch den Wechsel von `start` (kein Keyframe-Remount nötig), damit sie
 * sich exakt einmal aufbauen, sobald diese Stufe der Feynman-Sequenz dran
 * ist.
 */
function DramaArcVisual({ visible, start }: { visible: boolean; start: boolean }) {
  const t = useT();
  return (
    <div
      className="mt-4 transition-all duration-500 ease-out"
      style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(10px)" }}
    >
      <svg viewBox="0 0 220 70" className="w-full" aria-hidden="true">
        <defs>
          <linearGradient id="dramaArcGradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#D92F16" />
            <stop offset="100%" stopColor="#F26A21" />
          </linearGradient>
        </defs>

        <line x1="10" y1="58" x2="210" y2="58" stroke="#8F3A1F" strokeOpacity="0.14" strokeWidth="1.5" strokeDasharray="1 5" strokeLinecap="round" />

        <path
          d="M14 54 C 46 54, 55 16, 92 14 C 118 12, 150 30, 206 54"
          fill="none"
          stroke="url(#dramaArcGradient)"
          strokeWidth="3"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={100}
          style={{
            strokeDashoffset: start ? 0 : 100,
            transition: "stroke-dashoffset 1400ms cubic-bezier(0.22,1,0.36,1)",
          }}
        />

        <circle
          cx="92"
          cy="14"
          r="9"
          fill="none"
          stroke="#F26A21"
          strokeWidth="1.5"
          style={{ opacity: start ? 0.5 : 0, transition: "opacity 300ms ease-out", transitionDelay: start ? "1250ms" : "0ms" }}
        />
        <circle
          cx="92"
          cy="14"
          r="5"
          fill="#F26A21"
          style={{ opacity: start ? 1 : 0, transition: "opacity 300ms ease-out", transitionDelay: start ? "1250ms" : "0ms" }}
        />
      </svg>

      <div className="relative mt-1 h-8 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-[#8F3A1F]/55">
        <span className="absolute left-0">{t("Exposition", "Exposition")}</span>
        <span className="absolute -translate-x-1/2 text-[#F26A21]" style={{ left: "42%" }}>
          {t("Peripetie", "Peripeteia")}
        </span>
        <span className="absolute right-0">{t("Lösung", "Resolution")}</span>
      </div>
    </div>
  );
}

function DemocracySpectrumVisual({ visible, start }: { visible: boolean; start: boolean }) {
  const t = useT();
  const checkpoints = [
    { x: 46, delay: 0 },
    { x: 92, delay: 220 },
    { x: 138, delay: 440 },
    { x: 184, delay: 660 },
  ];

  return (
    <div
      className="mt-4 transition-all duration-500 ease-out"
      style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(10px)" }}
    >
      <svg viewBox="0 0 220 60" className="w-full" aria-hidden="true">
        <line x1="16" y1="34" x2="204" y2="34" stroke="#8F3A1F" strokeOpacity="0.18" strokeWidth="2" strokeLinecap="round" />

        <path
          d="M20 48 l7 9 -14 0 z"
          fill="#D7352A"
          style={{
            transform: start ? "translateX(184px)" : "translateX(0px)",
            transformBox: "fill-box",
            transition: "transform 1500ms cubic-bezier(0.22,1,0.36,1)",
            transitionDelay: start ? "260ms" : "0ms",
          }}
        />

        {checkpoints.map((c) => (
          <circle
            key={c.x}
            cx={c.x}
            cy="34"
            r="5"
            fill={start ? "#2F9E58" : "#FFFFFF"}
            stroke="#8F3A1F"
            strokeOpacity="0.35"
            strokeWidth="1.5"
            style={{
              transform: start ? "scale(1)" : "scale(0.4)",
              transformOrigin: `${c.x}px 34px`,
              transformBox: "fill-box",
              transition: "transform 420ms cubic-bezier(0.34,1.56,0.64,1)",
              transitionDelay: start ? `${300 + c.delay}ms` : "0ms",
            }}
          />
        ))}
      </svg>

      <div className="mt-1 flex items-center justify-between text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-[#8F3A1F]/55">
        <span>{t("Autokratie", "Autocracy")}</span>
        <span>{t("Demokratie", "Democracy")}</span>
      </div>
      <p className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[0.6rem] leading-4 text-[#8F3A1F]/50">
        <span>{t("freie Wahlen", "free elections")}</span>
        <span>{t("unabhängige Gerichte", "independent courts")}</span>
        <span>{t("freie Presse", "free press")}</span>
        <span>{t("friedliche Machtübergabe", "peaceful transfer of power")}</span>
      </p>
    </div>
  );
}

function LanguageShiftVisual({ visible, start }: { visible: boolean; start: boolean }) {
  const t = useT();
  const eras: { key: string; label: string; labelEn: string; indigenous: number; spanish: number; delay: number }[] = [
    { key: "before", label: "vor 1492", labelEn: "before 1492", indigenous: 100, spanish: 0, delay: 0 },
    { key: "colonial", label: "Kolonialzeit", labelEn: "colonial era", indigenous: 55, spanish: 45, delay: 220 },
    { key: "today", label: "heute", labelEn: "today", indigenous: 15, spanish: 85, delay: 440 },
  ];

  return (
    <div
      className="mt-4 w-full transition-all duration-500 ease-out"
      style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(10px)" }}
    >
      <div className="flex items-end justify-between gap-4">
        {eras.map((era) => (
          <div key={era.key} className="flex flex-1 flex-col items-center gap-1">
            {/* Feste Pixelhöhe statt `h-full`: Ein Prozent-`height` auf einem
                Kind greift nur, wenn der Elternknoten selbst eine definierte
                Höhe hat – ein `flex-col`-Container ohne eigene Höhenangabe
                bleibt "auto" und lässt die Balken sonst unsichtbar
                kollabieren, egal welcher Prozentwert gesetzt ist. */}
            <div className="flex h-16 w-full items-end gap-1">
              <div
                className="flex-1 rounded-t-md bg-[#8F3A1F]/55"
                style={{
                  height: start ? `${(era.indigenous / 100) * 64}px` : "0px",
                  transition: "height 900ms cubic-bezier(0.22,1,0.36,1)",
                  transitionDelay: start ? `${era.delay}ms` : "0ms",
                }}
              />
              <div
                className="flex-1 rounded-t-md bg-gradient-to-t from-[#D92F16] to-[#F26A21]"
                style={{
                  height: start ? `${(era.spanish / 100) * 64}px` : "0px",
                  transition: "height 900ms cubic-bezier(0.22,1,0.36,1)",
                  transitionDelay: start ? `${era.delay + 80}ms` : "0ms",
                }}
              />
            </div>
            <span className="text-[0.55rem] font-semibold uppercase tracking-[0.06em] text-[#8F3A1F]/55">
              {t(era.label, era.labelEn)}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-center gap-3 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-[#8F3A1F]/50">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 rounded-sm bg-[#8F3A1F]/55" />
          {t("indigene Sprachen", "Indigenous languages")}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 rounded-sm bg-[#F26A21]" />
          {t("Spanisch", "Spanish")}
        </span>
      </div>
      <p className="mt-2 text-center text-[0.62rem] leading-4 text-[#3A1D12]/45">
        {t(
          "Illustrativ vereinfacht – der reale Sprachrückgang unterscheidet sich stark je nach Region.",
          "Simplified for illustration – the real decline varies sharply by region.",
        )}
      </p>
    </div>
  );
}

function LessonFeynmanDemo({ lesson }: { lesson: ExampleLessonId }) {
  const t = useT();
  const [ref, visible] = useRevealOnScroll<HTMLDivElement>();
  const [stage, setStage] = useState(0);
  const content = EXAMPLE_FEYNMAN_CONTENT[lesson];

  useEffect(() => {
    if (!visible) return undefined;

    const ADVANCE_AFTER: Partial<Record<number, number>> = {
      1: 900, // Ideen-Ast braucht bis ~ (260+2*100+500)ms zum vollen Aufblühen
      2: 500, // Verbindungslinie zum Bild
      3: 2000, // volle Visual-Animation aller drei Stunden-Varianten
      4: 500, // Verbindungslinie zur Zielgruppen-Verzweigung
    };
    const delay = ADVANCE_AFTER[stage];
    if (delay === undefined) return undefined;

    const id = window.setTimeout(() => setStage((s) => s + 1), delay);
    return () => window.clearTimeout(id);
  }, [stage, visible]);

  const ideaItems = content.ideas.map((label) => ({
    key: label,
    node: (
      <span className="rounded-full border border-dashed border-[#F26A21]/40 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#8F3A1F]">
        {label}
      </span>
    ),
  }));

  const audienceItems = content.audiences.map((a) => ({
    key: a.label,
    node: (
      <div className="flex h-full w-[13.5rem] max-w-[80vw] items-start gap-2 rounded-2xl border border-[#F26A21]/16 bg-white px-3.5 py-3 text-left shadow-[0_10px_24px_rgba(86,34,18,0.06)]">
        <span className="text-lg" aria-hidden="true">
          {a.icon}
        </span>
        <p className="text-xs leading-5 text-[#6B3B24]">
          <span className="font-semibold text-[#1C120C]">{t(a.label, a.labelEn)}: </span>
          {t(a.text, a.textEn)}
        </p>
      </div>
    ),
  }));

  return (
    <div ref={ref} className="mt-6 flex flex-col items-center">
      <TypingConceptInput
        text={content.term}
        onDone={() => setStage(1)}
      />

      <MindConnector show={stage >= 1} />
      <MindBranchRow show={stage >= 1} items={ideaItems} branchWidthPx={200} />

      <MindConnector show={stage >= 2} />
      <div className="w-full max-w-xs">
        {lesson === "de" && <DramaArcVisual visible={stage >= 2} start={stage >= 3} />}
        {lesson === "en" && <DemocracySpectrumVisual visible={stage >= 2} start={stage >= 3} />}
        {lesson === "es" && <LanguageShiftVisual visible={stage >= 2} start={stage >= 3} />}
      </div>

      <MindConnector show={stage >= 4} />
      <MindBranchRow show={stage >= 5} items={audienceItems} branchWidthPx={340} />
    </div>
  );
}

// --- B) Situiertes Lernen: nicht "Begriff taucht im Gespräch auf", sondern
// --- ein echtes Projekt mit sichtbarem Ergebnis. Die Besucherin bekommt einen
// --- kreativen Auftrag (eine Regieanweisung, eine öffentliche Stellungnahme,
// --- ein Museumsschild) und trifft die Autor:innen-Entscheidung selbst – erst
// --- dadurch entsteht das Verständnis, nicht durch eine vorgesetzte Regel.
// --- Genau so laufen Justus' Stunden: gearbeitet wird an einer Sache, die
// --- wirklich jemand liest oder sieht. -----------------------------------

interface ExampleSituatedContent {
  isolatedTerm: string;
  isolatedGloss: string;
  isolatedGlossEn: string;
  /** Label über der Auftrags-Karte – benennt das Artefakt, das entsteht. */
  taskLabel: string;
  taskLabelEn: string;
  /** Eine Zeile, die die echte Situation aufspannt (wofür ist das Ergebnis da). */
  situation: string;
  situationEn: string;
  /** Der eigentliche Auftrag: eine kreative Aufgabe mit sichtbarem Ergebnis. */
  brief: string;
  briefEn: string;
  /** Die Textstelle, an der gearbeitet wird – als Zitat-Pille hervorgehoben. */
  highlightBefore: string;
  highlightPhrase: string;
  highlightAfter: string;
  /** Frage direkt vor den beiden Entwürfen. */
  choicePrompt: string;
  choicePromptEn: string;
  /** Zwei Fassungen des Artefakts, fest in der Stundensprache (mit Übersetzung
   *  für die jeweils andere UI-Sprache). B trägt in allen drei Stunden die
   *  Bedeutung – aber als Autor:innen-Entscheidung, nicht als "richtige Lösung". */
  optionA: string;
  optionAEn: string;
  optionB: string;
  optionBEn: string;
  leadInIfA: string;
  leadInIfAEn: string;
  leadInIfB: string;
  leadInIfBEn: string;
  explanation: string;
  explanationEn: string;
  /** Wo das fertige Ergebnis landet – nennt das echte Publikum. */
  outcome: string;
  outcomeEn: string;
}

const EXAMPLE_SITUATED_CONTENT: Record<ExampleLessonId, ExampleSituatedContent> = {
  de: {
    isolatedTerm: "Subtext",
    isolatedGloss: "= das Gemeinte hinter dem Gesagten – auswendig, in keiner einzigen Szene",
    isolatedGlossEn: "= what's meant beneath what's said – memorized, in not a single scene",
    taskLabel: "Auftrag · Regieanweisung",
    taskLabelEn: "Brief · stage direction",
    situation: "Eure Kursgruppe bringt die Vater-Tochter-Szene aus „Kabale und Liebe“ auf die Bühne.",
    situationEn: "Your course group is staging the father–daughter scene from Schiller's “Kabale und Liebe.”",
    brief: "Schreib die Regieanweisung für Luises Antwort „Ich werde tun, was sich gehört.“ – wie soll die Schauspielerin den Satz sprechen, damit das Publikum hört, was Luise wirklich meint?",
    briefEn: "Write the stage direction for Luise's reply “Ich werde tun, was sich gehört.” – how should the actor deliver the line so the audience hears what Luise really means?",
    highlightBefore: "Ich werde tun, ",
    highlightPhrase: "was sich gehört",
    highlightAfter: ".",
    choicePrompt: "Zwei Regieanweisungen. Welche schreibst du ins Textbuch?",
    choicePromptEn: "Two stage directions. Which one goes into the script?",
    optionA: "(freundlich, mit einem zustimmenden Nicken)",
    optionAEn: "(warmly, with an approving nod)",
    optionB: "(sehr leise, den Blick gesenkt, eine Spur zu beherrscht)",
    optionBEn: "(very quietly, eyes lowered, a shade too composed)",
    leadInIfA: "Verständlich – die Worte klingen ja gehorsam. Aber so verschenkst du die Szene: ",
    leadInIfAEn: "Understandable – the words do sound obedient. But that throws the scene away: ",
    leadInIfB: "Genau die Fassung. ",
    leadInIfBEn: "Exactly that version. ",
    explanation:
      "Luise sagt äußerlich Zustimmung, meint aber leisen Widerstand – ihre Ruhe ist kein Einverständnis. Mit der zweiten Regieanweisung hast du den Subtext nicht bloß benannt, sondern spielbar gemacht: eine Entscheidung über die Figur, begründet am Text. Genau das ist Dramenanalyse – nicht das Nacherzählen der Handlung.",
    explanationEn:
      "Luise voices agreement on the surface but means quiet resistance – her calm isn't consent. With the second stage direction you didn't just name the subtext, you made it playable: a decision about the character, justified from the text. That's what drama analysis is – not retelling the plot.",
    outcome: "Steht so im Textbuch – die Schauspielerin spielt bei der Aufführung deine Lesart.",
    outcomeEn: "It goes into the script – at the performance, the actor plays your reading.",
  },
  en: {
    isolatedTerm: "separation of powers",
    isolatedGloss: "= Gewaltenteilung – die Lehrbuchdefinition, ohne einen einzigen Fall",
    isolatedGlossEn: "= power split across institutions – the textbook line, with not one real case",
    taskLabel: "Auftrag · öffentliche Stellungnahme",
    taskLabelEn: "Brief · public statement",
    situation: "The government wants to replace the judges who just blocked its new law. The court will publish a short statement.",
    situationEn: "The government wants to replace the judges who just blocked its new law. The court will publish a short statement.",
    brief: "Draft the court's statement to the public: in one or two plain sentences, why does it matter that judges can't simply be swapped out when they rule against those in power?",
    briefEn: "Draft the court's statement to the public: in one or two plain sentences, why does it matter that judges can't simply be swapped out when they rule against those in power?",
    highlightBefore: "replace the ",
    highlightPhrase: "judges who just blocked its new law",
    highlightAfter: "",
    choicePrompt: "Two opening sentences. Which one do you publish?",
    choicePromptEn: "Two opening sentences. Which one do you publish?",
    optionA: "The government is entitled to appoint judges it trusts to back its program.",
    optionAEn: "The government is entitled to appoint judges it trusts to back its program.",
    optionB: "A court that can be dissolved the moment it rules against the government has stopped being a court.",
    optionBEn: "A court that can be dissolved the moment it rules against the government has stopped being a court.",
    leadInIfA: "That's the government's line, not the court's – and it gives away exactly what's at stake: ",
    leadInIfAEn: "That's the government's line, not the court's – and it gives away exactly what's at stake: ",
    leadInIfB: "Exactly. ",
    leadInIfBEn: "Exactly. ",
    explanation:
      "Once judges can be removed for ruling the \"wrong\" way, the courts stop being an independent check – and separation of powers only holds as long as no branch can control the others. Writing that sentence isn't reciting a definition; it's making the argument the term exists for.",
    explanationEn:
      "Once judges can be removed for ruling the \"wrong\" way, the courts stop being an independent check – and separation of powers only holds as long as no branch can control the others. Writing that sentence isn't reciting a definition; it's making the argument the term exists for.",
    outcome: "This goes out as the court's public statement – read by people still deciding what they think about the law.",
    outcomeEn: "This goes out as the court's public statement – read by people still deciding what they think about the law.",
  },
  es: {
    isolatedTerm: "desplazada",
    isolatedGloss: "= verdrängt, ersetzt – auswendig aus der Vokabelliste, ohne einen Fall",
    isolatedGlossEn: "= displaced, replaced – memorized from a word list, without a single case",
    taskLabel: "Auftrag · zweisprachiges Museumsschild",
    taskLabelEn: "Brief · bilingual museum label",
    situation: "Ein Museum gestaltet einen Saal über die Sprachen Südamerikas. Das Schild zu Paraguay fehlt noch.",
    situationEn: "A museum is putting together a room on the languages of South America. The label about Paraguay is still missing.",
    brief: "Schreib die spanische Zeile für das Schild: Warum wurde das Guaraní nicht verdrängt wie die anderen indigenen Sprachen des Kontinents?",
    briefEn: "Write the Spanish line for the label: why wasn't Guaraní displaced like the continent's other Indigenous languages?",
    highlightBefore: "las lenguas indígenas quedaron ",
    highlightPhrase: "desplazadas",
    highlightAfter: " por el español",
    choicePrompt: "Dos frases para el cartel. ¿Cuál cuelgas en la sala?",
    choicePromptEn: "Two lines for the label. Which one do you hang in the room?",
    optionA: "En Paraguay los colonizadores nunca llegaron, y por eso el guaraní sobrevivió.",
    optionAEn: "En Paraguay los colonizadores nunca llegaron, y por eso el guaraní sobrevivió.",
    optionB: "Paraguay también fue colonizado; el guaraní sobrevivió porque lo hablaba todo el pueblo, no una minoría – y desde 1992 es lengua oficial.",
    optionBEn: "Paraguay también fue colonizado; el guaraní sobrevivió porque lo hablaba todo el pueblo, no una minoría – y desde 1992 es lengua oficial.",
    leadInIfA: "Das ist der häufigste Mythos – aber er passt nicht: ",
    leadInIfAEn: "That's the most common myth – but it doesn't fit: ",
    leadInIfB: "Genau so. ",
    leadInIfBEn: "Exactly. ",
    explanation:
      "Paraguay wurde kolonialisiert wie der Rest des Kontinents. Der Unterschied: Guaraní wurde nie auf eine Minderheitensprache reduziert, sondern von der ganzen Bevölkerung im Alltag gesprochen – bis es 1992 gleichgestellt wurde. Diese Fassung zu wählen heißt nicht, das richtige Kästchen anzukreuzen, sondern eine Position einzunehmen und sie mit Fakten zu belegen.",
    explanationEn:
      "Paraguay was colonized like the rest of the continent. The difference: Guaraní was never reduced to a minority language – it was spoken in everyday life by the whole population until it was made co-equal in 1992. Choosing this line isn't ticking the right box, it's taking a position and backing it with facts.",
    outcome: "Hängt im Sprachensaal – jede Besucherin, die hereinkommt, liest es.",
    outcomeEn: "It hangs in the languages room – every visitor who walks in reads it.",
  },
};

function LessonSituatedDemo({ lesson }: { lesson: ExampleLessonId }) {
  const t = useT();
  const [ref, visible] = useRevealOnScroll<HTMLDivElement>();
  const [choice, setChoice] = useState<"a" | "b" | null>(null);
  const content = EXAMPLE_SITUATED_CONTENT[lesson];
  const pickedB = choice === "b";

  const optionButton =
    "rounded-xl border border-[#8F3A1F]/16 bg-white px-4 py-3 text-left font-serif text-[0.95rem] leading-6 text-[#1C120C] transition hover:-translate-y-0.5 hover:border-[#8F3A1F]/35";

  return (
    <div ref={ref} className="mt-6 grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
      <div>
        <RevealIn show={visible} className="rounded-2xl border border-[#8F3A1F]/10 bg-[#F3EAE0] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/45">{t("So nicht: isoliert", "Not like this: isolated")}</p>
          <p className="mt-2 font-serif text-lg text-[#7A5B4C]">{content.isolatedTerm}</p>
          <p className="mt-1 text-sm text-[#7A5B4C]/75">{t(content.isolatedGloss, content.isolatedGlossEn)}</p>
        </RevealIn>

        <RevealIn
          show={visible}
          delayMs={150}
          className="mt-4 rounded-[2rem] border border-white/70 bg-white/60 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl sm:p-7"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/55">
            {t(content.taskLabel, content.taskLabelEn)}
          </p>

          <p className="mt-4 text-sm leading-6 text-[#6B3B24]">{t(content.situation, content.situationEn)}</p>

          <p className="mt-3 text-sm font-medium leading-6 text-[#1C120C]">{t(content.brief, content.briefEn)}</p>

          <p className="mt-4 rounded-full border border-[#D7352A]/22 bg-white px-3.5 py-2 text-xs font-medium leading-5 text-[#6B3B24]">
            {content.highlightBefore}
            <span className="border-b-2 border-dashed border-[#D7352A]/60 font-semibold">{content.highlightPhrase}</span>
            {content.highlightAfter}
          </p>
        </RevealIn>
      </div>

      {/* Die Autor:innen-Entscheidung – der einzige echte Klick hier */}
      <RevealIn
        show={visible}
        delayMs={660}
        className="rounded-[2rem] border border-[#F26A21]/18 bg-[#FFFBF4] p-6 shadow-[0_26px_58px_rgba(86,34,18,0.10)] sm:p-8"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/65">
          {t("Dein Entwurf", "Your draft")}
        </p>

        <p className="mt-4 text-sm leading-7 text-[#6B3B24]">{t(content.choicePrompt, content.choicePromptEn)}</p>

        {!choice ? (
          <div className="mt-4 grid gap-2.5">
            <button type="button" onClick={() => setChoice("a")} className={optionButton}>
              {t(content.optionA, content.optionAEn)}
            </button>
            <button type="button" onClick={() => setChoice("b")} className={optionButton}>
              {t(content.optionB, content.optionBEn)}
            </button>
          </div>
        ) : (
          <RevealIn show={Boolean(choice)} className="mt-4 rounded-2xl border border-[#8F3A1F]/12 bg-white p-5">
            <p className="text-sm leading-7 text-[#6B3B24]">
              {pickedB
                ? t(content.leadInIfB, content.leadInIfBEn)
                : t(content.leadInIfA, content.leadInIfAEn)}
              {t(content.explanation, content.explanationEn)}
            </p>

            {pickedB ? (
              <div className="mt-4 rounded-xl border border-[#F26A21]/20 bg-[#FFF6EC] p-4">
                <p className="text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-[#F26A21]/70">
                  {t("Fertig – und im Einsatz", "Finished – and in use")}
                </p>
                <p className="mt-2 font-serif text-[0.95rem] leading-6 text-[#1C120C]">{t(content.optionB, content.optionBEn)}</p>
                <p className="mt-2 text-xs leading-5 text-[#6B3B24]">{t(content.outcome, content.outcomeEn)}</p>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setChoice(choice === "a" ? "b" : "a")}
              className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#8F3A1F]/50 transition hover:text-[#8F3A1F] hover:underline hover:underline-offset-4"
            >
              {t("Andere Fassung ansehen", "See the other version")}
            </button>
          </RevealIn>
        )}
      </RevealIn>
    </div>
  );
}

/**
 * Trägt die ganze Sektion: oben die Sprachauswahl (Deutsch/Englisch/Spanisch,
 * dieselben Icons/Gradients wie bei den Lernwelt-Karten), darunter die
 * Technik-Auswahl (A/B/C) – bewusst als schlichte Pill-Reihe statt der
 * kreisförmigen Orbit-Grafik aus der Konzept-Sektion weiter oben, damit die
 * Seite dieselbe Grafik nicht zweimal zeigt. CTA und Abschlusssatz bleiben
 * unabhängig von der gewählten Technik immer sichtbar – das Buchen soll
 * nicht hinter einem Tab-Klick verschwinden.
 */
function ExampleLessonShowcase({ onBook }: { onBook: () => void }) {
  const t = useT();
  const [lessonId, setLessonId] = useState<ExampleLessonId>("de");
  const [technique, setTechnique] = useState<ConceptId>("situiert");
  const activeLesson = EXAMPLE_LESSONS.find((l) => l.id === lessonId) ?? EXAMPLE_LESSONS[0];

  const techniqueTabs: { id: ConceptId; marker: string; label: string; labelEn: string }[] = [
    { id: "recall", marker: "A", label: "Active Recall", labelEn: "Active Recall" },
    { id: "situiert", marker: "B", label: "Situiertes Lernen", labelEn: "Situated Learning" },
    { id: "feynman", marker: "C", label: "Feynman-Technik", labelEn: "Feynman Technique" },
  ];

  return (
    <div className="mt-10">
      <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:justify-center sm:gap-2.5">
        {EXAMPLE_LESSONS.map((lesson) => {
          const isActive = lesson.id === lessonId;
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => setLessonId(lesson.id)}
              aria-pressed={isActive}
              aria-label={`${t("Exemplarische Stunde", "Example lesson")} – ${t(lesson.name, lesson.nameEn)}`}
              className={`flex items-center justify-center gap-1.5 rounded-full border px-2 py-2 transition duration-300 sm:justify-start sm:gap-2 sm:px-3.5 ${
                isActive
                  ? "border-[#F26A21]/40 bg-white shadow-[0_14px_30px_rgba(86,34,18,0.14)]"
                  : "border-[#8F3A1F]/14 bg-white/60 hover:-translate-y-0.5 hover:bg-white"
              }`}
            >
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br sm:h-7 sm:w-7 ${lesson.gradient}`}>
                <lesson.icon className="h-3.5 w-3.5 text-white sm:h-4 sm:w-4" />
              </span>
              <span className={`text-[0.82rem] font-semibold sm:text-sm ${isActive ? "text-[#1C120C]" : "text-[#8F3A1F]/70"}`}>
                {t(lesson.name, lesson.nameEn)}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mx-auto mt-4 max-w-xl text-center font-serif text-xl text-[#1C120C] sm:text-2xl">
        {t(activeLesson.subject, activeLesson.subjectEn)}
      </p>

      <div className="mx-auto mt-6 flex max-w-xl flex-wrap justify-center gap-2">
        {techniqueTabs.map((tech) => {
          const isActive = tech.id === technique;
          return (
            <button
              key={tech.id}
              type="button"
              onClick={() => setTechnique(tech.id)}
              aria-pressed={isActive}
              className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] transition ${
                isActive
                  ? "border-[#1C120C] bg-[#1C120C] text-white"
                  : "border-[#8F3A1F]/16 bg-white/50 text-[#8F3A1F]/70 hover:bg-white"
              }`}
            >
              <span className={isActive ? "text-[#F6A160]" : "text-[#F26A21]/70"}>{tech.marker}</span>{" "}
              {t(tech.label, tech.labelEn)}
            </button>
          );
        })}
      </div>

      <div className="relative z-10 mt-8 rounded-[2rem] border border-[#8F3A1F]/12 bg-[#FFFBF4] p-6 shadow-[0_34px_78px_rgba(86,34,18,0.14)] sm:p-8">
        {technique === "recall" && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/62">
              {t("A · Aktives Testen", "A · Active testing")}
            </p>
            <h3 className="mt-4 text-3xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#1C120C]">
              Active{" "}
              <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">
                Recall
              </span>
            </h3>

            <LessonRecallDemo key={lessonId} lesson={lessonId} />

            <TheoryAccordion>
              {t(
                "Aktives Abrufen und gezielte Wiederholung machen Wissen langfristig verfügbar – der kurze Moment des Sich-Erinnern-Müssens ist selbst schon der Lerneffekt, nicht nur die Kontrolle danach. Spaced-Repetition-Software wie Anki setzt genau darauf: Je leichter dir eine Karte fiel, desto später taucht sie wieder auf.",
                "Active recall and targeted repetition make knowledge available long-term – the brief moment of having to remember is itself the learning effect, not just the check afterward. Spaced-repetition software like Anki relies on exactly this: the easier a card felt, the later it comes back around.",
              )}
            </TheoryAccordion>
          </div>
        )}

        {technique === "feynman" && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/62">
              {t("C · Kreatives Erklären", "C · Creative explaining")}
            </p>
            <h3 className="mt-4 text-3xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#1C120C]">
              <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">
                Feynman
              </span>{" "}
              Technique
            </h3>

            <LessonFeynmanDemo key={lessonId} lesson={lessonId} />

            <TheoryAccordion>
              {t(
                "Die Feynman-Technik hat vier Schritte: einen Begriff wählen, ihn in einfachen Worten erklären – als würde man ihn einem Kind beibringen –, die eigenen Erklärungslücken aufspüren (genau dort, wo man ins Stocken gerät oder auf Fachbegriffe ausweicht), und dann mit einem konkreten Bild oder einer Analogie so lange vereinfachen, bis nichts Abstraktes mehr übrig bleibt. Wer einen Begriff nur wiedergeben, aber nicht in einfachen Worten weitergeben kann, hat ihn noch nicht wirklich verstanden.",
                "The Feynman Technique has four steps: choose a concept, explain it in plain language – as if teaching it to a child –, hunt down the gaps in your own explanation (exactly where you stall or reach for jargon), and then simplify with a concrete picture or analogy until nothing abstract is left. If you can only repeat a term but not pass it on in simple words, you haven't really understood it yet.",
              )}
            </TheoryAccordion>
          </div>
        )}

        {technique === "situiert" && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/70">
              {t("B · Am echten Projekt", "B · On a real project")}
            </p>
            <h3 className="mt-4 text-3xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#1C120C]">
              <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">
                {t("Situiertes", "Situated")}
              </span>{" "}
              {t("Lernen", "Learning")}
            </h3>

            <LessonSituatedDemo key={lessonId} lesson={lessonId} />

            <TheoryAccordion>
              {t(
                "Situiertes Lernen heißt: Sprache entsteht an einem echten Projekt. Statt Regeln abzufragen, arbeitest du an einer Aufgabe mit sichtbarem Ergebnis – einem Text, einer Szene, einem Schild, das wirklich jemand liest oder sieht. Die Struktur, die du dafür brauchst, holst du dir selbst; sie bleibt hängen, weil sie an deiner eigenen Arbeit klebt und nicht an einer Vokabelliste.",
                "Situated learning means language grows out of a real project. Instead of being quizzed on rules, you work on a task with a visible result – a text, a scene, a sign that someone actually reads or sees. The structure you need for it, you reach for yourself; it sticks because it's bound to your own work, not to a vocabulary list.",
              )}
            </TheoryAccordion>

            <div className="mt-6 flex flex-wrap gap-3">
              <ToolChip name={learningTools.sudowrite.name} />
              <ToolChip name={learningTools.chatgpt.name} />
              <ToolChip name={learningTools.deepl.name} />
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto mt-8 max-w-2xl text-center">
        <p className="border-l-2 border-[#8F3A1F]/20 pl-4 text-left text-sm leading-7 text-[#3A1D12]/60">
          {t(
            "Nicht das Fehlerzählen bringt dich weiter – sondern Aufmerksamkeit für die eigenen Muster. Genau daran arbeiten wir gemeinsam, live, in jeder Stunde.",
            "Counting mistakes isn't what moves you forward – noticing your own patterns is. That's exactly what we work on together, live, in every lesson.",
          )}
        </p>

        <button
          type="button"
          onClick={onBook}
          className="mt-6 rounded-full bg-[#8F3A1F] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#723018] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t("Kostenloses Erstgespräch buchen", "Book a free intro call")}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lesson Builder – "jetzt du": dieselben drei Methoden wie in
// ExampleLessonShowcase oben, aber statt eines festen Beispiels pro Sprache
// wählt man Sprache, Thema und Kontext selbst und sieht dem Aufbau live
// zu (getippte Kommandozeile + Build-Log, wie ein kleines CLI-Tool).
//
// Bewusst ehrlich begrenzt statt einer echten KI-Anbindung vorzugaukeln:
// sieben handverfasste Themen (mindestens eines pro Lernwelt), aber dafür
// ist jede der 4 Sprachen × Themen × 2 Kontexte mögliche Kombination
// vollständig ausgearbeiteter Inhalt – kein generischer Platzhaltertext.
// ---------------------------------------------------------------------------

type LessonContext = "school" | "personal";

interface LessonTopic {
  lang: LangKey;
  slug: string;
  title: string;
  level: string;
  levelEn: string;
  subject: string;
  subjectEn: string;
  duration: string;
  durationEn: string;
  flagged?: boolean;
  flagNoteDe?: string;
  flagNoteEn?: string;
  feynman: { explain: string; analogy: string; gap: string };
  situated: Record<LessonContext, string>;
  recall: [string, string][];
}

const LESSON_LANG_META: Record<LangKey, { flag: string; labelDe: string; labelEn: string }> = {
  de: { flag: "🇩🇪", labelDe: "Deutsch", labelEn: "German" },
  en: { flag: "🇬🇧", labelDe: "Englisch", labelEn: "English" },
  es: { flag: "🇪🇸", labelDe: "Spanisch", labelEn: "Spanish" },
  fr: { flag: "🇫🇷", labelDe: "Französisch", labelEn: "French" },
};

const LESSON_CONTEXT_META: Record<LessonContext, { labelDe: string; labelEn: string }> = {
  school: { labelDe: "Schule", labelEn: "School" },
  personal: { labelDe: "Eigenständiges Lernen", labelEn: "Independent learning" },
};

/**
 * Inhalt bewusst nicht per t() übersetzt: wie schon `prompt.de` im
 * Tennis-Tippspiel (TennisTypingGame) bleibt der eigentliche Lehrinhalt
 * unabhängig vom UI-Sprachschalter – nur die Bedienoberfläche drumherum
 * (Terminal-Log, Labels, Buttons) ist zweisprachig. Bei den drei
 * englischsprachigen Themen (democracy, revolution, trump) ist die
 * Erklärung passend dazu bereits auf Englisch verfasst.
 */
const LESSON_TOPICS: Record<string, LessonTopic> = {
  democracy: {
    lang: "en",
    slug: "democracy",
    title: "Democracy",
    level: "B1/B2",
    levelEn: "B1/B2",
    subject: "Gesellschaft",
    subjectEn: "Civics",
    duration: "15 Min",
    durationEn: "15 min",
    feynman: {
      explain:
        "Erklär's einem Zehnjährigen: Demokratie heißt, dass alle mitentscheiden dürfen, meistens per Abstimmung – damit nicht eine Person allein bestimmt.",
      analogy: "Wie eine WG, die gemeinsam entscheidet, wer wann kocht – nicht nur der Lauteste.",
      gap: "Lücke gefunden? Erklär jetzt, warum eine Mehrheit trotzdem nicht „alles darf“ bedeutet (Minderheitenschutz).",
    },
    situated: {
      school:
        "Klassenrat-Simulation: Die Klasse braucht eine neue Pausenregel. In Gruppen: Antrag schreiben → Kurzrede auf Englisch halten → abstimmen. Danach: Wie hätte eine Diktatur entschieden?",
      personal:
        "Wähl ein aktuelles Ereignis aus den Nachrichten und schreib 5 Sätze auf Englisch: Wo siehst du hier Demokratie in Aktion – oder eben nicht? Kein Schulbeispiel, dein eigener Nachrichtenkonsum.",
    },
    recall: [
      [
        "Direct vs. representative democracy – what's the difference?",
        "Direct: everyone votes on every issue. Representative: you elect someone to vote for you.",
      ],
      ["Name one check on majority power.", "Minority rights / constitutional limits."],
      ["One English word for „Wahlbeteiligung“?", "Voter turnout."],
    ],
  },
  indefinido: {
    lang: "es",
    slug: "indefinido",
    title: "Indefinido",
    level: "A2/B1",
    levelEn: "A2/B1",
    subject: "Grammatik",
    subjectEn: "Grammar",
    duration: "15 Min",
    durationEn: "15 min",
    feynman: {
      explain:
        "Indefinido = ein abgeschlossener Moment in der Vergangenheit, wie ein Foto-Klick. Passiert, fertig, vorbei.",
      analogy:
        "Imperfecto ist der Film drumherum (was lief im Hintergrund), Indefinido ist der eine Schnappschuss.",
      gap: "Warum heißt es „fui“ und nicht „iba“, wenn ich sage „Ich ging gestern ins Kino“ (einmalig)?",
    },
    situated: {
      school:
        "Interview zu zweit: Befrag deine Sitznachbarin/deinen Sitznachbarn zu den letzten Sommerferien und notiere die Antworten im Indefinido – danach stellst du sie der Klasse vor.",
      personal:
        "Schreib dein eigenes Wochenende in 5 Sätzen im Indefinido – reale Handlungen, die du wirklich gemacht hast (comí, salí, viajé…).",
    },
    recall: [
      ["yo – hacer (indefinido)?", "hice"],
      ["él/ella – ir / ser (indefinido)?", "fue – beide Verben, gleiche Form!"],
      ["Signalwörter für Indefinido?", "ayer, anoche, el año pasado, de repente"],
    ],
  },
  lese: {
    lang: "de",
    slug: "leseverstaendnis-6",
    title: "Leseverständnis, 6. Klasse",
    level: "Klasse 6",
    levelEn: "Grade 6",
    subject: "Leseverständnis",
    subjectEn: "Reading comprehension",
    duration: "15 Min",
    durationEn: "15 min",
    feynman: {
      explain:
        "Erklär's einem Grundschulkind: Beim Lesen wie ein Detektiv denken – erst die W-Fragen stellen (Wer? Was? Wo? Wann? Warum?), dann im Text die Spuren suchen.",
      analogy: "Der Text ist der Tatort, die W-Fragen sind deine Lupe.",
      gap: "Kannst du an einem Beispielsatz zeigen, wo der Unterschied zwischen einer „Wer“- und einer „Warum“-Frage liegt?",
    },
    situated: {
      school:
        "Lies eine Ankündigung vom schwarzen Brett deiner Schule (Ausflug, Vertretungsplan) und beantworte: Was muss ich tun? Bis wann?",
      personal:
        "Lies eine WhatsApp-Nachricht eines Freundes oder eine Busfahrplan-Ansage und beantworte: Was muss ich tun? Bis wann?",
    },
    recall: [
      ["Hauptaussage des letzten Absatzes, ohne nachzuschauen?", "Selbst formulieren – dann im Text gegenprüfen."],
      [
        "Ein unbekanntes Wort aus dem Text – Bedeutung aus dem Zusammenhang raten?",
        "Erst raten, dann nachschlagen und vergleichen.",
      ],
      [
        "In 3 Tagen: Text in einem Satz zusammenfassen.",
        "Wenn das klappt, sitzt der Inhalt – nicht nur die Erinnerung ans Lesen.",
      ],
    ],
  },
  revolution: {
    lang: "en",
    slug: "american-revolution",
    title: "American Revolution",
    level: "B2",
    levelEn: "B2",
    subject: "Geschichte",
    subjectEn: "History",
    duration: "20 Min",
    durationEn: "20 min",
    feynman: {
      explain:
        "The colonies felt they were paying taxes to a government that never asked their opinion – like paying rent to a landlord you never get to vote for.",
      analogy: "Imagine your parents raised your allowance rules from another country, without ever asking you.",
      gap: "Can you explain „no taxation without representation“ without using the word „tax“?",
    },
    situated: {
      school:
        "Town-Hall-Debatte 1775: Die Klasse teilt sich in Loyalists und Patriots. Jede Gruppe bereitet eine 2-Minuten-Rede auf Englisch vor und verteidigt ihre Position vor der „Stadtversammlung“.",
      personal:
        "Stell dir vor, du hättest 1775 in den Kolonien gelebt: Schreib einen Tagebucheintrag auf Englisch aus deiner eigenen Perspektive – wärst du Loyalist oder Patriot gewesen, und warum?",
    },
    recall: [
      [
        "Reihenfolge: Boston Tea Party, Declaration of Independence, Stamp Act?",
        "Stamp Act (1765) → Boston Tea Party (1773) → Declaration of Independence (1776).",
      ],
      ["What was the Boston Tea Party a protest against?", "Taxation on tea without political representation."],
      ["One word for „jemand, der für die Unabhängigkeit war“?", "Patriot."],
    ],
  },
  trump: {
    lang: "en",
    slug: "donald-trump",
    title: "Donald Trump – Rhetorik-Analyse",
    level: "C1",
    levelEn: "C1",
    subject: "Medienkompetenz",
    subjectEn: "Media literacy",
    duration: "20 Min",
    durationEn: "20 min",
    flagged: true,
    flagNoteDe:
      "Bei Personen und Politik generiert der Builder bewusst einen neutralen, faktenbasierten Medienkompetenz-Rahmen – Sprache analysieren, keine Meinung bilden.",
    flagNoteEn:
      "For real people and politics, the builder deliberately generates a neutral, fact-based media-literacy framing – analyzing language, not forming an opinion.",
    feynman: {
      explain:
        "Erklär's neutral: Politiker:innen nutzen bestimmte Sprachmuster – Wiederholung, kurze Sätze, starke Adjektive – um Botschaften einprägsam zu machen, unabhängig vom Inhalt.",
      analogy: "Wie ein Refrain in einem Song: Die Wiederholung bleibt hängen, nicht unbedingt der Text.",
      gap: "Nenn ein rhetorisches Mittel (z. B. repetition, hyperbole) und erklär es an einem selbst gewählten, neutralen Beispiel.",
    },
    situated: {
      school:
        "Medienkompetenz-Aufgabe: Analysiere einen kurzen, öffentlich zugänglichen Redeausschnitt auf rhetorische Mittel – nicht auf politischen Inhalt. Markiere Wiederholungen, Superlative, kurze Sätze. Ziel: Sprache erkennen, nicht bewerten.",
      personal:
        "Achte das nächste Mal, wenn dir selbst eine politische Rede oder ein Interview im Netz begegnet, gezielt auf Wiederholungen und kurze Sätze – notier dir 2 Beispiele, bevor du bewertest, WAS gesagt wurde.",
    },
    recall: [
      ["What is „hyperbole“?", "Deliberate exaggeration for effect."],
      ["Why do short sentences feel „stronger“ in a speech?", "Easier to remember, more direct rhythm."],
      ["One media-literacy question to ask about any political speech?", "What is being repeated, and why?"],
    ],
  },
  konjunktiv: {
    lang: "de",
    slug: "konjunktiv-ii",
    title: "Konjunktiv II",
    level: "B1",
    levelEn: "B1",
    subject: "Grammatik",
    subjectEn: "Grammar",
    duration: "15 Min",
    durationEn: "15 min",
    feynman: {
      explain:
        "Konjunktiv II ist für Wünsche und Unwirkliches: „Wenn ich reich wäre, würde ich reisen.“ Nicht Fakt, sondern Wunsch.",
      analogy: "Wie ein Tagtraum-Modus der Sprache – „wäre“, „hätte“, „würde“ sind die Signalwörter dafür.",
      gap: "Warum sagt man „Ich wäre froh“ und nicht „Ich bin froh“, wenn es (noch) nicht wahr ist?",
    },
    situated: {
      school:
        "Rollenspiel: Jede:r zieht eine Wunschkarte („Millionär sein“, „fliegen können“ …) und sagt dazu 2 Sätze im Konjunktiv II vor der Klasse.",
      personal:
        "„Was würdest du tun, wenn du im Lotto gewinnst?“ – schreib 5 Sätze im Konjunktiv II über dein erfundenes Leben danach.",
    },
    recall: [
      ["Konjunktiv II von „haben“ (ich)?", "hätte"],
      ["Konjunktiv II von „sein“ (du)?", "wärst"],
      [
        "Wann nutzt man „würde“ + Infinitiv statt der echten Form?",
        "Bei fast allen Verben außer sein/haben/Modalverben – die echte Form („ich ginge“) klingt sonst ungebräuchlich.",
      ],
    ],
  },
  subjonctif: {
    lang: "fr",
    slug: "subjonctif",
    title: "Subjonctif",
    level: "B1/B2",
    levelEn: "B1/B2",
    subject: "Grammatik",
    subjectEn: "Grammar",
    duration: "15 Min",
    durationEn: "15 min",
    feynman: {
      explain:
        "Der Subjonctif zeigt: Das hier ist keine Tatsache, sondern ein Wunsch, ein Zweifel oder eine Notwendigkeit. Nach „il faut que“, „je veux que“, „je doute que“ steht automatisch der Subjonctif.",
      analogy:
        "Wie ein kleines Warnlicht: Sobald es angeht (nach diesen Auslöser-Wendungen), weißt du – hier kommt kein Fakt, sondern etwas Gedachtes oder Gewolltes.",
      gap: "Warum heißt es „il faut que tu viennes“ und nicht „tu viens“, obwohl beides „du kommst“ bedeutet?",
    },
    situated: {
      school:
        "Rollenspiel „Elternabend“: Formuliert zu zweit 5 Sätze, die eine Lehrkraft typischerweise sagt – „Il faut que vous…“, „Je souhaite que la classe…“ – und spielt die Szene vor.",
      personal:
        "Schreib 5 echte Sätze über dein eigenes Leben mit „Il faut que je…“, „J'aimerais que…“ – Dinge, die du wirklich willst oder für nötig hältst, nicht erfunden.",
    },
    recall: [
      ["Subjonctif von être (que tu)?", "que tu sois"],
      ["Subjonctif von avoir (que nous)?", "que nous ayons"],
      ["Nenne einen Satzanfang, der immer den Subjonctif auslöst.", "z. B. „il faut que“, „je doute que“, „bien que“"],
    ],
  },
};

const LESSON_TOPICS_BY_LANG: Record<LangKey, string[]> = {
  de: ["konjunktiv", "lese"],
  en: ["democracy", "revolution", "trump"],
  es: ["indefinido"],
  fr: ["subjonctif"],
};

function LessonMethodIcon({ kind }: { kind: "feynman" | "situated" | "recall" }) {
  if (kind === "feynman") {
    return (
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 5.5h16a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1H9.5l-4 3.2V16H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z" />
        <path d="M10.3 9.3c0-1.05.86-1.9 1.9-1.9s1.7.75 1.7 1.6c0 .95-.65 1.3-1.25 1.75-.5.37-.75.68-.75 1.25" />
      </svg>
    );
  }
  if (kind === "situated") {
    return (
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 21s-6.8-5.8-6.8-10.8a6.8 6.8 0 1 1 13.6 0C18.8 15.2 12 21 12 21Z" />
        <circle cx="12" cy="10.2" r="2.3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.6" y="8.2" width="13.5" height="9.6" rx="2" transform="rotate(-7 10.35 13)" />
      <rect x="7" y="6.2" width="14" height="10" rx="2" />
    </svg>
  );
}

/** Eine Karteikarte für Methode C: Vorderseite (Frage) bis zum Antippen, dann die Antwort. */
function LessonFlashcard({ front, back }: { front: string; back: string }) {
  const t = useT();
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setFlipped((f) => !f)}
      aria-label={t("Karte umdrehen", "Flip card")}
      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
        flipped ? "border-[#3FA34D]/50 bg-[#EAF6EC]" : "border-[#8F3A1F]/16 bg-white hover:border-[#F26A21]/40"
      }`}
    >
      <span className="flex-1">
        {flipped ? <span className="font-medium text-[#2E7D3F]">{back}</span> : front}
      </span>
      <svg
        viewBox="0 0 24 24"
        width="15"
        height="15"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`shrink-0 text-[#8F3A1F]/45 transition-transform duration-200 motion-reduce:transition-none ${
          flipped ? "rotate-180 text-[#3FA34D]" : ""
        }`}
      >
        <path d="M4 4v6h6" />
        <path d="M20 20v-6h-6" />
        <path d="M5.5 15A8 8 0 0 0 20 12" />
        <path d="M18.5 9A8 8 0 0 0 4 12" />
      </svg>
    </button>
  );
}

/** Das fertige Eins-Seiten-Blatt – bekommt eine feste id, damit die Druckvorschau (siehe `handlePrint` in LessonBuilder) genau dieses Element isolieren kann. */
function LessonSheet({ topic, lang, context }: { topic: LessonTopic; lang: LangKey; context: LessonContext }) {
  const t = useT();
  const langMeta = LESSON_LANG_META[lang];
  const contextMeta = LESSON_CONTEXT_META[context];

  const tags: { text: string; flag?: boolean }[] = [
    { text: `${langMeta.flag} ${t(langMeta.labelDe, langMeta.labelEn)}` },
    { text: `${t(topic.level, topic.levelEn)} · ${t(topic.subject, topic.subjectEn)}` },
    { text: t(topic.duration, topic.durationEn) },
    { text: t(contextMeta.labelDe, contextMeta.labelEn) },
  ];
  if (topic.flagged) tags.push({ text: t("Sensibles Thema", "Sensitive topic"), flag: true });

  return (
    <div
      id="lesson-builder-sheet"
      className="rounded-[1.4rem] border border-[#8F3A1F]/14 bg-white p-6 shadow-[0_34px_64px_-34px_rgba(28,18,12,0.28)] sm:p-8"
    >
      <div className="mb-5 flex items-center gap-2.5">
        <span className="h-0 flex-1 border-t-2 border-dashed border-[#E4C9A6]" />
        <span className="font-mono text-[0.62rem] uppercase tracking-[0.06em] text-[#C6A784] whitespace-nowrap">
          {t("Schnittkante", "Cut line")}
        </span>
        <span className="h-0 flex-1 border-t-2 border-dashed border-[#E4C9A6]" />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EFE0CC] pb-4">
        <h4 className="max-w-md font-serif text-2xl text-[#1C120C]">{topic.title}</h4>
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag.text}
              className={`whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[0.66rem] uppercase tracking-[0.03em] ${
                tag.flag ? "border-[#D7352A] bg-[#F8DAD6] text-[#D7352A]" : "border-[#E4C9A6] bg-[#FFF3EA] text-[#6B3B24]"
              }`}
            >
              {tag.text}
            </span>
          ))}
        </div>
      </div>

      {topic.flagged ? (
        <div className="mt-4 flex gap-2.5 rounded-xl border border-[#D7352A] bg-[#F8DAD6] p-3.5 text-sm leading-relaxed text-[#1C120C]">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-[#D7352A]">
            <path d="M12 9v4" />
            <circle cx="12" cy="16.3" r="0.2" fill="currentColor" />
            <path d="M10.6 3.9 2.9 17.5A1.7 1.7 0 0 0 4.4 20h15.2a1.7 1.7 0 0 0 1.5-2.5L13.4 3.9a1.7 1.7 0 0 0-2.8 0Z" />
          </svg>
          <span>{t(topic.flagNoteDe ?? "", topic.flagNoteEn ?? "")}</span>
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-3 rounded-2xl border border-[#EFE0CC] bg-[#FFFBF4] p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FBE3C9] text-[#8F3A1F]">
              <LessonMethodIcon kind="feynman" />
            </span>
            <div>
              <p className="font-mono text-[0.62rem] uppercase tracking-[0.05em] text-[#8F3A1F]/70">
                {t("Methode A — Feynman", "Method A — Feynman")}
              </p>
              <p className="font-serif text-[1.02rem] text-[#1C120C]">{t("Einfach erklärt", "Explained simply")}</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-[#1C120C]">{topic.feynman.explain}</p>
          <div>
            <p className="font-mono text-[0.6rem] uppercase tracking-[0.05em] text-[#8F3A1F]/80">{t("Analogie", "Analogy")}</p>
            <p className="text-sm italic leading-relaxed text-[#6B3B24]">{topic.feynman.analogy}</p>
          </div>
          <div>
            <p className="font-mono text-[0.6rem] uppercase tracking-[0.05em] text-[#8F3A1F]/80">{t("Lücken-Check", "Gap check")}</p>
            <p className="text-sm leading-relaxed text-[#1C120C]">{topic.feynman.gap}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#EFE0CC] bg-[#FFFBF4] p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FBE3C9] text-[#8F3A1F]">
              <LessonMethodIcon kind="situated" />
            </span>
            <div>
              <p className="font-mono text-[0.62rem] uppercase tracking-[0.05em] text-[#8F3A1F]/70">
                {t("Methode B — Situiertes Lernen", "Method B — Situated Learning")}
              </p>
              <p className="font-serif text-[1.02rem] text-[#1C120C]">{t("Echte Aufgabe", "Real task")}</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-[#1C120C]">{topic.situated[context]}</p>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#EFE0CC] bg-[#FFFBF4] p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FBE3C9] text-[#8F3A1F]">
              <LessonMethodIcon kind="recall" />
            </span>
            <div>
              <p className="font-mono text-[0.62rem] uppercase tracking-[0.05em] text-[#8F3A1F]/70">
                {t("Methode C — Active Recall", "Method C — Active Recall")}
              </p>
              <p className="font-serif text-[1.02rem] text-[#1C120C]">{t("Abfragen", "Recall cards")}</p>
            </div>
          </div>
          <p className="font-mono text-[0.62rem] text-[#8F3A1F]/60">
            {t("Tippen zum Umdrehen · in 3 Tagen wiederholen", "Tap to flip · revisit in 3 days")}
          </p>
          <div className="flex flex-col gap-2">
            {topic.recall.map(([front, back]) => (
              <LessonFlashcard key={front} front={front} back={back} />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE0CC] pt-3.5 font-mono text-[0.64rem] uppercase tracking-[0.03em] text-[#8F3A1F]/60">
        <span>Lenguini Lesson Builder · {new Date().toLocaleDateString(t("de-DE", "en-GB"))}</span>
        <span>{t("Seite 1/1", "Page 1/1")}</span>
      </div>
    </div>
  );
}

/**
 * Terminal-Konsole: getippte Kommandozeile + Build-Log, bevor das fertige
 * Blatt erscheint. Beim ersten Rendern (Server wie Client identisch) ist
 * `phase` bereits "done" mit dem Default Deutsch/Konjunktiv II/Schule –
 * kein useEffect nötig, also kein Aufblitzen einer leeren Konsole vor dem
 * ersten Insert. Der Tippeffekt läuft ausschließlich bei einem selbst
 * ausgelösten `runBuild()`-Klick, respektiert dabei `prefers-reduced-motion`
 * (dann sofortige Endanzeige statt Zeichen-für-Zeichen).
 */
function LessonBuilder() {
  const t = useT();

  const [lang, setLang] = useState<LangKey>("de");
  const [topicId, setTopicId] = useState<string>("konjunktiv");
  const [context, setContext] = useState<LessonContext>("school");

  const [built, setBuilt] = useState<{ lang: LangKey; topicId: string; context: LessonContext }>({
    lang: "de",
    topicId: "konjunktiv",
    context: "school",
  });
  const [phase, setPhase] = useState<"typing" | "logging" | "done">("done");
  const [typedLen, setTypedLen] = useState(0);
  const [visibleLog, setVisibleLog] = useState(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  function handleLangChange(nextLang: LangKey) {
    setLang(nextLang);
    setTopicId(LESSON_TOPICS_BY_LANG[nextLang][0]);
  }

  function commandText(sel: { lang: LangKey; topicId: string; context: LessonContext }) {
    const topic = LESSON_TOPICS[sel.topicId];
    return `$ lenguini lesson --lang=${sel.lang} --topic=${topic.slug} --context=${sel.context}`;
  }

  function logLines(sel: { lang: LangKey; topicId: string; context: LessonContext }) {
    const topic = LESSON_TOPICS[sel.topicId];
    const langMeta = LESSON_LANG_META[sel.lang];
    const contextMeta = LESSON_CONTEXT_META[sel.context];
    const lines = [
      t(`Sprache erkannt: ${langMeta.labelDe}`, `Language detected: ${langMeta.labelEn}`),
      t(
        `Niveau & Fachbereich zugeordnet: ${topic.level} · ${topic.subject}`,
        `Level & subject assigned: ${topic.levelEn} · ${topic.subjectEn}`,
      ),
    ];
    if (topic.flagged) {
      lines.push(t("Sensibles Thema erkannt — neutraler Rahmen aktiviert", "Sensitive topic detected — neutral framing applied"));
    }
    lines.push(t("Methode A geladen — Feynman-Technik", "Method A loaded — Feynman Technique"));
    lines.push(
      t(
        `Methode B geladen — Situiertes Lernen (${contextMeta.labelDe})`,
        `Method B loaded — Situated Learning (${contextMeta.labelEn})`,
      ),
    );
    lines.push(t("Methode C geladen — Active Recall", "Method C loaded — Active Recall"));
    lines.push(t("Layout gerendert — Eins-Seiten-PDF", "Layout rendered — one-page PDF"));
    return lines;
  }

  function runBuild() {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    const nextBuilt = { lang, topicId, context };
    const reduceMotion =
      typeof window !== "undefined" &&
      !!window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      setBuilt(nextBuilt);
      setPhase("done");
      return;
    }

    const cmd = commandText(nextBuilt);
    const lines = logLines(nextBuilt);

    setBuilt(nextBuilt);
    setPhase("typing");
    setTypedLen(0);
    setVisibleLog(0);

    let i = 0;
    const typeStep = () => {
      i += 1;
      setTypedLen(i);
      if (i < cmd.length) {
        timersRef.current.push(window.setTimeout(typeStep, 15));
      } else {
        timersRef.current.push(
          window.setTimeout(() => {
            setPhase("logging");
            logStep(0);
          }, 220),
        );
      }
    };
    const logStep = (idx: number) => {
      if (idx >= lines.length) {
        timersRef.current.push(window.setTimeout(() => setPhase("done"), 160));
        return;
      }
      setVisibleLog(idx + 1);
      timersRef.current.push(window.setTimeout(() => logStep(idx + 1), 130));
    };
    timersRef.current.push(window.setTimeout(typeStep, 15));
  }

  function handlePrint() {
    // Isoliert nur #lesson-builder-sheet für den Druck (siehe globals.css) –
    // die Klasse wird direkt vor window.print() gesetzt und danach wieder
    // entfernt, damit der Rest der Seite auf dem Bildschirm unverändert bleibt.
    document.body.classList.add("print-lesson-only");
    const cleanup = () => {
      document.body.classList.remove("print-lesson-only");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.setTimeout(cleanup, 2000);
    window.print();
  }

  const builtTopic = LESSON_TOPICS[built.topicId];
  const cmd = commandText(built);
  const lines = logLines(built);
  const controlsDisabled = phase !== "done";

  return (
    <div className="mt-16">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/60">{t("Jetzt du", "Now you")}</p>
      <h3 className="mt-4 max-w-2xl font-serif text-2xl text-[#1C120C] sm:text-3xl">
        {t("Baue deine eigene Lektion.", "Build your own lesson.")}
      </h3>
      <p className="mt-3 max-w-2xl text-base leading-7 text-[#6B3B24]">
        {t(
          "Sprache, Thema und Kontext wählen – derselbe Methoden-Dreiklang wie oben, live für dein eigenes Thema zusammengestellt.",
          "Pick a language, topic and context – the same three-method mix as above, compiled live for your own topic.",
        )}
      </p>

      <div className="mt-6 overflow-hidden rounded-2xl border border-black/10 bg-[#17110C] font-mono shadow-[0_24px_48px_-28px_rgba(23,17,12,0.5)]">
        <div className="flex items-center gap-2 border-b border-white/10 bg-[#221910] px-3.5 py-2.5">
          <span className="h-2 w-2 rounded-full bg-[#FF8A4C]" />
          <span className="h-2 w-2 rounded-full bg-white/15" />
          <span className="h-2 w-2 rounded-full bg-white/15" />
          <span className="ml-1.5 text-[0.68rem] tracking-[0.03em] text-[#B98A63]">lenguini — lesson-builder</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 px-3.5 pb-1 pt-3.5">
          <label className="inline-flex items-center gap-1.5 text-[0.76rem] text-[#B98A63]">
            --lang
            <select
              value={lang}
              disabled={controlsDisabled}
              onChange={(e) => handleLangChange(e.target.value as LangKey)}
              aria-label={t("Sprache", "Language")}
              className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[0.76rem] text-[#F3E7D8] disabled:opacity-50"
            >
              {(Object.keys(LESSON_LANG_META) as LangKey[]).map((code) => (
                <option key={code} value={code}>
                  {LESSON_LANG_META[code].flag} {t(LESSON_LANG_META[code].labelDe, LESSON_LANG_META[code].labelEn)}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-[0.76rem] text-[#B98A63]">
            --topic
            <select
              value={topicId}
              disabled={controlsDisabled}
              onChange={(e) => setTopicId(e.target.value)}
              aria-label={t("Thema", "Topic")}
              className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[0.76rem] text-[#F3E7D8] disabled:opacity-50"
            >
              {LESSON_TOPICS_BY_LANG[lang].map((id) => (
                <option key={id} value={id}>
                  {LESSON_TOPICS[id].title}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-[0.76rem] text-[#B98A63]">
            --context
            <select
              value={context}
              disabled={controlsDisabled}
              onChange={(e) => setContext(e.target.value as LessonContext)}
              aria-label={t("Kontext", "Context")}
              className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[0.76rem] text-[#F3E7D8] disabled:opacity-50"
            >
              <option value="school">{t("Schule", "School")}</option>
              <option value="personal">{t("Eigenständiges Lernen", "Independent learning")}</option>
            </select>
          </label>

          <button
            type="button"
            onClick={runBuild}
            disabled={controlsDisabled}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-[#FF8A4C] bg-[#FF8A4C] px-3.5 py-1.5 text-[0.78rem] font-semibold text-[#1B140F] transition hover:brightness-110 disabled:opacity-55"
          >
            <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor">
              <path d="M6 4l14 8-14 8V4Z" />
            </svg>
            {t("Lektion bauen", "Build lesson")}
          </button>
        </div>

        <pre className="whitespace-pre-wrap break-words px-3.5 pb-4 pt-2 text-[0.8rem] leading-[1.7] text-[#F3E7D8]" aria-live="polite">
          {phase === "typing" ? (
            <span className="font-semibold text-[#FF8A4C]">
              {cmd.slice(0, typedLen)}
              <span className="ml-0.5 animate-caret-blink motion-reduce:animate-none">▍</span>
            </span>
          ) : (
            <>
              <div className="font-semibold text-[#FF8A4C]">{cmd}</div>
              {(phase === "done" ? lines : lines.slice(0, visibleLog)).map((line) => (
                <div key={line} className="text-[#B98A63]">
                  {"  " + line}
                </div>
              ))}
              {phase === "done" ? (
                <div className="mt-0.5 font-semibold text-[#6FCF8E]">
                  {t(`✓ Fertig — „${builtTopic.title}“ ist startklar`, `✓ Done — "${builtTopic.title}" is ready to go`)}
                </div>
              ) : null}
              {phase === "done" ? (
                <div className="text-[#FF8A4C]">
                  ${" "}
                  <span className="ml-0.5 animate-caret-blink motion-reduce:animate-none">▍</span>
                </div>
              ) : null}
            </>
          )}
        </pre>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[0.72rem] text-[#8F3A1F]/70">
          {t("Entwurf für", "Draft for")} <b className="font-semibold text-[#1C120C]">{builtTopic.title}</b>
        </span>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-2 rounded-full border border-[#8F3A1F]/20 bg-white px-4 py-2 text-sm font-medium text-[#1C120C] transition hover:border-[#F26A21] hover:text-[#8F3A1F]"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9V3h12v6" />
            <rect x="6" y="13" width="12" height="8" />
            <path d="M6 17H3v-5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v5h-3" />
          </svg>
          {t("Vorschau drucken / als PDF speichern", "Print preview / save as PDF")}
        </button>
      </div>

      <div className="mt-3">
        <LessonSheet topic={builtTopic} lang={built.lang} context={built.context} />
      </div>
    </div>
  );
}

type ConceptId = "recall" | "situiert" | "feynman";

/**
 * Kleines Hinweis-Badge, das an jeder nicht-aktiven Orbit-Bubble am Rand
 * aufblitzt und per `group-hover` einblendet: hier steckt eine
 * Tap-Interaktion, die nicht sofort sichtbar ist (Kartenauswahl, Flip-Karte,
 * …). `hideWhenClass` steuert, wann es wieder verschwinden soll – je
 * nachdem, ob der Elternknoten über `aria-pressed` oder `disabled` "erledigt"
 * signalisiert.
 */
function TapHint({
  hideWhenClass = "group-aria-pressed:hidden",
}: {
  hideWhenClass?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#F26A21]/25 bg-white text-[#F26A21] opacity-0 shadow-[0_6px_16px_rgba(86,34,18,0.14)] transition duration-300 group-hover:opacity-100 ${hideWhenClass}`}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 4.5v9.6M9 4.5 5.5 8M9 4.5 12.5 8" />
        <path d="M4 16.5c1.5 2 3.5 3 5 3s3.2-.6 4.4-2.1c.8-1 1.1-2.2.9-3.6l-.6-3.6a1.6 1.6 0 0 0-3.1.4" />
      </svg>
    </span>
  );
}

function ConceptOrbit({
  active,
  onActiveChange,
  onPulse,
}: {
  active: ConceptId;
  onActiveChange: (id: ConceptId) => void;
  onPulse: (region: BrainRegionId) => void;
}) {
  const t = useT();

  const nodeBase =
    "group absolute flex cursor-pointer flex-col items-center justify-center rounded-full border text-center transition duration-500 will-change-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F26A21]/60";
  const nodeInactive =
    "animate-invite-pulse border-[#8F3A1F]/14 bg-[#FFFBF4] shadow-[0_14px_34px_rgba(86,34,18,0.10)] hover:-translate-y-1 hover:bg-white hover:shadow-[0_22px_46px_rgba(86,34,18,0.16)]";
  const nodeActive =
    "border-[#F26A21]/40 bg-white shadow-[0_26px_58px_rgba(86,34,18,0.18)] scale-[1.04]";

  return (
    <div>
      <p className="mx-auto max-w-[440px] text-center text-xs font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/55">
        {t("Tippe eine Technik an – alle drei am selben Beispiel: Meritokratie", "Tap a technique – all three on one example: meritocracy")}
      </p>

      {/* Orbit-Auswahl: zwei Satelliten (Techniken), ein Kern (Prinzip) */}
      <div
        className="relative mx-auto mt-5 w-full max-w-[420px]"
        style={{ aspectRatio: "4 / 3" }}
      >
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 400 300"
          fill="none"
          aria-hidden="true"
        >
          <line
            x1="110" y1="118" x2="196" y2="152"
            stroke="#F26A21" strokeOpacity={active === "recall" ? 0.55 : 0.25}
            strokeWidth="1.5"
          />
          <line
            x1="290" y1="118" x2="204" y2="152"
            stroke="#F26A21" strokeOpacity={active === "feynman" ? 0.55 : 0.25}
            strokeWidth="1.5"
          />
        </svg>

        {/* Satellit A: Active Recall */}
        <button
          type="button"
          onClick={() => onActiveChange("recall")}
          aria-pressed={active === "recall"}
          className={`${nodeBase} h-24 w-24 sm:h-32 sm:w-32 ${active === "recall" ? nodeActive : nodeInactive}`}
          style={{ left: "27.5%", top: "23.3%", transform: "translate(-50%, -50%)" }}
        >
          <span className="text-[0.55rem] font-semibold uppercase tracking-[0.16em] text-[#F26A21]/65">A</span>
          <span className="mt-1 px-2 text-[0.7rem] font-semibold leading-tight text-[#1C120C] sm:text-sm">
            Active Recall
          </span>
          <TapHint />
        </button>

        {/* Satellit C: Feynman Technique */}
        <button
          type="button"
          onClick={() => onActiveChange("feynman")}
          aria-pressed={active === "feynman"}
          className={`${nodeBase} h-24 w-24 sm:h-32 sm:w-32  ${active === "feynman" ? nodeActive : nodeInactive}`}
          style={{ left: "72.5%", top: "23.3%", transform: "translate(-50%, -50%)" }}
        >
          <span className="text-[0.55rem] font-semibold uppercase tracking-[0.16em] text-[#F26A21]/65">C</span>
          <span className="mt-1 px-2 text-[0.7rem] font-semibold leading-tight text-[#1C120C] sm:text-sm">
            Feynman Technique
          </span>
          <TapHint />
        </button>

        {/* Kern B: Situiertes Lernen */}
        <button
          type="button"
          onClick={() => onActiveChange("situiert")}
          aria-pressed={active === "situiert"}
          className={`${nodeBase} h-36 w-36 sm:h-40 sm:w-40  ${active === "situiert" ? nodeActive : nodeInactive}`}
          style={{ left: "50%", top: "73.3%", transform: "translate(-50%, -50%)" }}
        >
          <span className="text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-[#F26A21]/70">
            {t("Kernprinzip", "Core principle")}
          </span>
          <span className="mt-1.5 font-serif text-lg leading-[1.05] tracking-[-0.03em] sm:text-2xl">
            <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">
              {t("Situiertes", "Situated")}
            </span>
            <span className="block text-[#1C120C]">{t("Lernen", "Learning")}</span>
          </span>
          <TapHint />
        </button>
      </div>

      {/* Gemeinsames Detail-Panel – wechselt Inhalt, Kreise bleiben immer rund */}
      <div className="relative z-10 mt-8 rounded-[2rem] border border-[#8F3A1F]/12 bg-[#FFFBF4] p-8 shadow-[0_34px_78px_rgba(86,34,18,0.14)] transition-all duration-300">
        {active === "recall" && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/62">
              {t("A · Aktives Testen", "A · Active testing")}
            </p>
            <h3 className="mt-4 text-3xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#1C120C]">
              Active{" "}
              <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">
                Recall
              </span>
            </h3>

            <ActiveRecallDemo onPulse={onPulse} />

            <TheoryAccordion>
              {t(
                "Aktives Abrufen und gezielte Wiederholung machen Wissen langfristig verfügbar – der kurze Moment des Sich-Erinnern-Müssens ist selbst schon der Lerneffekt, nicht nur die Kontrolle danach. Spaced-Repetition-Software wie Anki setzt genau darauf: Je leichter dir eine Karte fiel, desto später taucht sie wieder auf.",
                "Active recall and targeted repetition make knowledge available long-term – the brief moment of having to remember is itself the learning effect, not just the check afterward. Spaced-repetition software like Anki relies on exactly this: the easier a card felt, the later it comes back around.",
              )}
            </TheoryAccordion>
          </div>
        )}

        {active === "feynman" && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/62">
              {t("C · Kreatives Erklären", "C · Creative explaining")}
            </p>
            <h3 className="mt-4 text-3xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#1C120C]">
              <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">
                Feynman
              </span>{" "}
              Technique
            </h3>

            <FeynmanMeritocracyDemo onPulse={onPulse} />

            <TheoryAccordion>
              {t(
                "Die Feynman-Technik hat vier Schritte: einen Begriff wählen, ihn in einfachen Worten erklären – als würde man ihn einem Kind beibringen –, die eigenen Erklärungslücken aufspüren (genau dort, wo man ins Stocken gerät oder auf Fachbegriffe ausweicht), und dann mit einem konkreten Bild oder einer Analogie so lange vereinfachen, bis nichts Abstraktes mehr übrig bleibt. Wer einen Begriff nur wiedergeben, aber nicht in einfachen Worten weitergeben kann, hat ihn noch nicht wirklich verstanden.",
                "The Feynman Technique has four steps: choose a concept, explain it in plain language – as if teaching it to a child –, hunt down the gaps in your own explanation (exactly where you stall or reach for jargon), and then simplify with a concrete picture or analogy until nothing abstract is left. If you can only repeat a term but not pass it on in simple words, you haven't really understood it yet.",
              )}
            </TheoryAccordion>
          </div>
        )}

        {active === "situiert" && (
          <div>
            <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/70">
                  {t("B · Kernprinzip", "B · Core principle")}
                </p>
                <h3 className="mt-5 text-4xl font-semibold leading-[0.94] tracking-[-0.06em] text-[#1C120C] md:text-5xl">
                  <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">
                    {t("Situiertes", "Situated")}
                  </span>
                  <span className="block text-[#1C120C]">{t("Lernen", "Learning")}</span>
                </h3>
              </div>
              <div className="rounded-2xl border border-[#F26A21]/18 bg-[#F26A21]/9 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]">
                {t("Zentrum", "Core")}
              </div>
            </div>

            <SituatedLearningDemo onPulse={onPulse} />

            <TheoryAccordion>
              {t(
                "Situiertes Lernen heißt: Sprache entsteht an einem echten Projekt. Statt Regeln abzufragen, arbeitest du an einer Aufgabe mit sichtbarem Ergebnis – einem Text, einer Szene, einem Schild, das wirklich jemand liest oder sieht. Die Struktur, die du dafür brauchst, holst du dir selbst; sie bleibt hängen, weil sie an deiner eigenen Arbeit klebt und nicht an einer Vokabelliste.",
                "Situated learning means language grows out of a real project. Instead of being quizzed on rules, you work on a task with a visible result – a text, a scene, a sign that someone actually reads or sees. The structure you need for it, you reach for yourself; it sticks because it's bound to your own work, not to a vocabulary list.",
              )}
            </TheoryAccordion>

            <div className="mt-6 flex flex-wrap gap-3">
              <ToolChip name={learningTools.sudowrite.name} />
              <ToolChip name={learningTools.chatgpt.name} />
              <ToolChip name={learningTools.deepl.name} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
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

// Deckt die vollständige Preisstaffel ab: 30 €/40 € einzeln, 99 €/139 € im
// 4er-Paket, 139 €/199 € im 6er-Paket, 179 €/249 € im 8er-Paket.
const pricingTable: Record<SessionFrequency, Record<SessionDuration, number>> = {
  single: { 50: 30, 80: 40 },
  x4: { 50: 99, 80: 139 },
  x6: { 50: 139, 80: 199 },
  x8: { 50: 179, 80: 249 },
};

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
  const [duration, setDuration] = useState<SessionDuration>(80);
  const [frequency, setFrequency] = useState<SessionFrequency>("x4");

  const price = pricingTable[frequency][duration];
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
              {frequency === "single" ? t("einmalig", "one-time") : t("/ Monat", "/ month")}
            </span>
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
// Lenguini's Brain
//
// Seitenansicht der linken Hemisphäre. Der Umriss dient gleichzeitig als
// clipPath: die Areale sind großzügige Ellipsen, die sauber am Rand
// beschnitten werden – so muss keine Region pixelgenau nachgezeichnet werden
// und kann trotzdem nie über den Umriss hinauslaufen.
//
// Der Hippocampus liegt medial und wäre in dieser Ansicht eigentlich
// verdeckt. Er ist deshalb gestrichelt gezeichnet, statt so zu tun, als läge
// er an der Oberfläche.
// ---------------------------------------------------------------------------

type BrainRegionId =
  | "praefrontal"
  | "motor"
  | "broca"
  | "wernicke"
  | "temporal"
  | "hippocampus"
  | "cerebellum";

const brainRegions: Record<BrainRegionId, { label: string; labelEn: string; note: string; noteEn: string }> = {
  praefrontal: {
    label: "Präfrontaler Cortex",
    labelEn: "Prefrontal cortex",
    note: "Steuert die Suchstrategie und hält die Aufmerksamkeit beim Abruf.",
    noteEn: "Directs the search strategy and holds attention during recall.",
  },
  motor: {
    label: "Sensomotorischer Cortex",
    labelEn: "Sensorimotor cortex",
    note: "Koppelt Sprache an Aussprache, Gestik und Handlung.",
    noteEn: "Couples language to pronunciation, gesture, and action.",
  },
  broca: {
    label: "Broca-Areal",
    labelEn: "Broca's area",
    note: "Formt Gedachtes in gesprochene Sätze.",
    noteEn: "Shapes thoughts into spoken sentences.",
  },
  wernicke: {
    label: "Wernicke-Areal",
    labelEn: "Wernicke's area",
    note: "Ordnet Wortbedeutung und Satzverständnis.",
    noteEn: "Organizes word meaning and sentence comprehension.",
  },
  temporal: {
    label: "Temporallappen",
    labelEn: "Temporal lobe",
    note: "Hält Wortschatz und Bedeutungswissen.",
    noteEn: "Holds vocabulary and semantic knowledge.",
  },
  hippocampus: {
    label: "Hippocampus",
    labelEn: "Hippocampus",
    note: "Überführt Erlebtes in dauerhaftes Gedächtnis.",
    noteEn: "Converts experience into lasting memory.",
  },
  cerebellum: {
    label: "Kleinhirn",
    labelEn: "Cerebellum",
    note: "Feinabstimmung von Bewegungsabläufen – Technik-Training und Aussprache.",
    noteEn: "Fine-tunes movement sequences – technique training and pronunciation.",
  },
};

// ---------------------------------------------------------------------------
// Neuroplastizitäts-Modell: dieselben drei Lerntechniken plus vier weitere
// Alltagsgewohnheiten, jede mit echtem Vorzeichen (fördert / belastet) statt
// eines einzigen "aktiv"-Zustands. Ein Faktor ist immer über `regions`
// direkt mit den Arealen der Gehirn-Illustration verdrahtet – die Kopplung
// an echte Anatomie statt eine Beschriftungsliste ist der Kern der Idee.
// ---------------------------------------------------------------------------

type Polarity = "positive" | "negative";
type FactorId = ConceptId | "sleep" | "exercise" | "reading" | "social";

interface NeuroFactor {
  id: FactorId;
  polarity: Polarity;
  marker: string;
  /** Kurzform für die Orbit-Bubble – die volle Bezeichnung steht im Panel. */
  short: string;
  shortEn: string;
  label: string;
  labelEn: string;
  regions: BrainRegionId[];
  /** Ein Satz: was der Gewohnheit auf neuronaler Ebene passiert. */
  mechanism: string;
  mechanismEn: string;
  /** Ausführlicherer Absatz für das Detail-Panel. */
  detail: string;
  detailEn: string;
  study: { citation: string; source: string; sourceEn: string };
}

const NEURO_FACTORS: NeuroFactor[] = [
  {
    id: "recall",
    polarity: "positive",
    marker: "A",
    short: "Recall",
    shortEn: "Recall",
    label: "Active Recall",
    labelEn: "Active Recall",
    regions: ["praefrontal", "hippocampus"],
    mechanism: "Stärkt die Abrufbahn zwischen Hippocampus und präfrontalem Cortex.",
    mechanismEn: "Strengthens the retrieval pathway between the hippocampus and prefrontal cortex.",
    detail:
      "Beim aktiven Abruf sucht der präfrontale Cortex gezielt nach der Spur, die der Hippocampus angelegt hat. Diese Suche festigt die Verbindung – das bloße Wiederlesen tut das nicht.",
    detailEn:
      "During active recall, the prefrontal cortex deliberately searches for the trace the hippocampus laid down. That search consolidates the connection – simply re-reading doesn't.",
    study: {
      citation: "Roediger & Karpicke, 2006",
      source: "Psychological Science – aktiver Abruf verbessert Behalten stärker als wiederholtes Lesen.",
      sourceEn: "Psychological Science – active recall improves retention more than repeated reading.",
    },
  },
  {
    id: "situiert",
    polarity: "positive",
    marker: "B",
    short: "Situiert",
    shortEn: "Situated",
    label: "Situiertes Lernen",
    labelEn: "Situated Learning",
    regions: ["temporal", "hippocampus", "motor"],
    mechanism: "Verknüpft Sprache mit Ort, Handlung und Sinneseindruck – mehrere Abrufwege statt einem.",
    mechanismEn: "Links language to place, action, and sensory impression – multiple retrieval paths instead of one.",
    detail:
      "Wird Sprache beim Arbeiten an einer echten Aufgabe benutzt, verknüpft der Hippocampus sie mit Ort, Handlung und Sinneseindruck. Der Abruf hat danach mehr als einen Weg – nicht nur den über die Vokabelliste.",
    detailEn:
      "When language is used while working on a real task, the hippocampus links it to place, action, and sensory impression. Retrieval then has more than one path – not just the one through the vocabulary list.",
    study: {
      citation: "Godden & Baddeley, 1975",
      source: "British Journal of Psychology – kontextabhängiges Gedächtnis.",
      sourceEn: "British Journal of Psychology – context-dependent memory.",
    },
  },
  {
    id: "feynman",
    polarity: "positive",
    marker: "C",
    short: "Feynman",
    shortEn: "Feynman",
    label: "Feynman Technique",
    labelEn: "Feynman Technique",
    regions: ["wernicke", "broca", "praefrontal"],
    mechanism: "Erklären zwingt zur Neuordnung von Bedeutung – Lücken fallen dort auf, wo die Sprache stockt.",
    mechanismEn: "Explaining forces you to reorganize meaning – gaps show up exactly where the words falter.",
    detail:
      "Erklären zwingt dazu, Bedeutung neu zu ordnen und in eigene Sätze zu bringen. Lücken fallen genau dort auf, wo die Formulierung stockt.",
    detailEn:
      "Explaining forces you to reorganize meaning and put it into your own words. Gaps show up exactly where the phrasing falters.",
    study: {
      citation: "Fiorella & Mayer, 2013",
      source: "Contemporary Educational Psychology – Lernen durchs Erklären (\"Protégé-Effekt\").",
      sourceEn: "Contemporary Educational Psychology – learning by explaining (the \"protégé effect\").",
    },
  },
  {
    id: "sleep",
    polarity: "positive",
    marker: "D",
    short: "Schlaf",
    shortEn: "Sleep",
    label: "Schlaf",
    labelEn: "Sleep",
    regions: ["hippocampus", "praefrontal"],
    mechanism: "Im Tiefschlaf verschiebt der Hippocampus Tagesinhalte Stück für Stück in die Großhirnrinde.",
    mechanismEn: "During deep sleep, the hippocampus shifts the day's contents piece by piece into the neocortex.",
    detail:
      "Im Tiefschlaf spielt der Hippocampus die Erlebnisse des Tages noch einmal ab und schiebt sie in die Großhirnrinde – das macht das Gelernte dauerhaft abrufbar.",
    detailEn:
      "During deep sleep, the hippocampus replays the day's experiences and pushes them into the neocortex – making what you learned reliably retrievable long-term.",
    study: {
      citation: "Diekelmann & Born, 2010",
      source: "Nature Reviews Neuroscience – Gedächtnisfunktion des Schlafs.",
      sourceEn: "Nature Reviews Neuroscience – the memory function of sleep.",
    },
  },
  {
    id: "exercise",
    polarity: "positive",
    marker: "E",
    short: "Tennis",
    shortEn: "Tennis",
    label: "Sport (z. B. Tennis)",
    labelEn: "Exercise (e.g. tennis)",
    regions: ["hippocampus", "cerebellum", "motor"],
    mechanism: "Ausdauerbewegung fördert neue Zellen im Hippocampus, Technik-Training schult das Kleinhirn.",
    mechanismEn: "Endurance exercise promotes new cells in the hippocampus; technique training trains the cerebellum.",
    detail:
      "Ausdauerbewegung erhöht die Ausschüttung von BDNF, einem Wachstumsfaktor, der im Hippocampus neue Nervenzellen fördert – Tennis trainiert zusätzlich das Kleinhirn.",
    detailEn:
      "Endurance exercise increases the release of BDNF, a growth factor that promotes new nerve cells in the hippocampus – tennis additionally trains the cerebellum.",
    study: {
      citation: "Erickson et al., 2011",
      source: "PNAS – Ausdauertraining vergrößert den Hippocampus messbar.",
      sourceEn: "PNAS – endurance training measurably enlarges the hippocampus.",
    },
  },
  {
    id: "reading",
    polarity: "positive",
    marker: "F",
    short: "Lesen",
    shortEn: "Reading",
    label: "Lesen",
    labelEn: "Reading",
    regions: ["wernicke", "temporal"],
    mechanism: "Jeder gelesene Satz übt Wortverständnis und baut Wortschatz auf.",
    mechanismEn: "Every sentence you read trains word comprehension and builds vocabulary.",
    detail:
      "Lesen trainiert das Wernicke-Areal beim Verstehen von Bedeutung und baut im Temporallappen Wortschatz auf – wer viel liest, liest dadurch leichter.",
    detailEn:
      "Reading trains Wernicke's area in understanding meaning and builds vocabulary in the temporal lobe – the more you read, the easier reading gets.",
    study: {
      citation: "Stanovich, 1986",
      source: "Reading Research Quarterly – „Matthäus-Effekt“: Lesemenge sagt späteren Wortschatz vorher.",
      sourceEn: "Reading Research Quarterly – the \"Matthew effect\": reading volume predicts later vocabulary.",
    },
  },
  {
    id: "social",
    polarity: "negative",
    marker: "!",
    short: "Social Media",
    shortEn: "Social media",
    label: "Social Media",
    labelEn: "Social Media",
    regions: ["praefrontal"],
    mechanism: "Ständiges Wechseln zwischen Kurzreizen erschwert dem präfrontalen Cortex, bei einer Sache zu bleiben.",
    mechanismEn: "Constantly switching between short stimuli makes it harder for the prefrontal cortex to stay on one thing.",
    detail:
      "Kurztaktige Inhalte belohnen das Gehirn im Sekundentakt – der präfrontale Cortex bekommt kaum Gelegenheit, Aufmerksamkeit auf ein Ziel zu üben.",
    detailEn:
      "Short-cycle content rewards the brain every few seconds – the prefrontal cortex gets little chance to practice sustaining attention on one goal.",
    study: {
      citation: "Ophir, Nass & Wagner, 2009",
      source: "PNAS – vieles Medien-Multitasking hängt mit schwächerer Aufmerksamkeitskontrolle zusammen (Zusammenhang, kein Beweis für Ursache).",
      sourceEn: "PNAS – heavy media multitasking is associated with weaker attentional control (correlation, not proof of causation).",
    },
  },
];

/** Positionen der sieben Orbit-Bubbles, in Prozent der äußeren Bühne
 *  (0/0 oben links). Von Hand auf einem Kreisbogen um die Bühnenmitte
 *  (50, 50) platziert, der die untere linke Ecke bewusst ausspart – dort
 *  sitzt Lenguini und blickt ins Gehirn. */
const ORBIT_POSITION: Record<FactorId, { left: number; top: number }> = {
  reading: { left: 53.8, top: 91.9 },
  exercise: { left: 79.7, top: 81.0 },
  social: { left: 93.3, top: 57.3 },
  situiert: { left: 89.0, top: 30.6 },
  feynman: { left: 68.6, top: 11.9 },
  recall: { left: 40.5, top: 9.0 },
  sleep: { left: 16.3, top: 23.0 },
};

/** Mittelpunkte derselben sieben Areale, ebenfalls in Prozent der äußeren
 *  Bühne – umgerechnet aus den SVG-Koordinaten der Gehirn-Illustration
 *  (viewBox 640×470), damit die Signalbahn exakt auf der Region endet. */
const REGION_CENTROID: Record<BrainRegionId, { left: number; top: number }> = {
  praefrontal: { left: 31.6, top: 41.8 },
  motor: { left: 52.3, top: 40.1 },
  broca: { left: 45.9, top: 52.9 },
  wernicke: { left: 59.8, top: 59.8 },
  temporal: { left: 53.1, top: 65.3 },
  hippocampus: { left: 52.3, top: 65.9 },
  cerebellum: { left: 71.6, top: 71.0 },
};

const POSITIVE_COLOR = "#2F9E58";
const NEGATIVE_COLOR = "#D7352A";

// ---------------------------------------------------------------------------
// Synapsen-Netz: Neuroplastizität heißt "neue Verbindungen", nicht "ein
// Areal leuchtet". Die Areal-Glut oben (Ebene 6.5) zeigt WO etwas passiert,
// dieses Netz zeigt DASS gerade etwas verknüpft wird – eine wachsende Bahn
// zwischen den beteiligten Arealen plus ein Funke, der zwischen ihnen pendelt.
// Bei einem belastenden Faktor kehrt sich das Bild um: der Funke schafft es
// nur bis zur Hälfte und fällt zurück, statt eine Bahn aufzubauen.
//
// Die Koordinaten hier MÜSSEN mit den Ellipsen-Mittelpunkten aus Ebene 5/6.5
// übereinstimmen (dieselbe viewBox 640×470) – sonst setzt der Funke nicht
// mittig auf dem Areal auf.
// ---------------------------------------------------------------------------
const REGION_SVG_CENTROID: Record<BrainRegionId, { x: number; y: number }> = {
  praefrontal: { x: 176, y: 188 },
  motor: { x: 338, y: 178 },
  broca: { x: 288, y: 252 },
  wernicke: { x: 396, y: 292 },
  temporal: { x: 344, y: 324 },
  // Absichtlich nicht der geometrische Mittelpunkt (der läge fast auf dem
  // Temporallappen-Mittelpunkt, beide Areale überlappen sich anatomisch in
  // dieser Ansicht) – sondern ein Punkt am oberen linken Rand der Hippocampus-
  // Form, damit eine Bahn zum Temporallappen überhaupt sichtbare Länge hat.
  hippocampus: { x: 314, y: 309 },
  cerebellum: { x: 501, y: 360 },
};

/** Verbindet ein Areal mit dem nächsten in der Liste (Kette statt vollem
 *  Graph) – bei drei Arealen also zwei Bahnen, bei einem keine. */
function regionChainPairs(
  regions: BrainRegionId[],
): [BrainRegionId, BrainRegionId][] {
  const pairs: [BrainRegionId, BrainRegionId][] = [];
  for (let i = 0; i < regions.length - 1; i++) {
    pairs.push([regions[i], regions[i + 1]]);
  }
  return pairs;
}

/** Sanft gebogene Bahn zwischen zwei Arealmittelpunkten statt einer
 *  Geraden – der seitliche Versatz steht senkrecht zur Verbindungslinie,
 *  damit die Bahn organisch wirkt statt wie eine technische Zeichnung. */
function synapseLinkD(a: { x: number; y: number }, b: { x: number; y: number }) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const bow = 16;
  const cx = mx + (-dy / len) * bow;
  const cy = my + (dx / len) * bow;
  return `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
}

/** Drei feste Versatzpunkte um einen Arealmittelpunkt – stellvertretend für
 *  neue dendritische Dornfortsätze. Bewusst keine Zufallszahlen: dieselben
 *  drei Punkte bei jedem Render, sonst "springen" die Knoten bei jedem
 *  State-Update. */
const SYNAPSE_NODE_OFFSETS = [
  { dx: -13, dy: -9 },
  { dx: 11, dy: 7 },
  { dx: -4, dy: 13 },
];

// Gemeinsamer Umriss aller Ebenen: die Silhouette bleibt exakt die des
// ursprünglichen Profils, damit Lenguinis Blick nach oben rechts weiterhin
// an derselben Stelle "in" das Gehirn trifft. Die Tiefenwirkung entsteht
// nicht durch eine neue Form, sondern durch Schichtung + Schattierung.
const BRAIN_OUTLINE_D =
  "M104 226 C106 178, 146 134, 206 112 C270 88, 350 90, 416 122 " +
  "C478 152, 528 198, 538 244 C544 274, 530 296, 502 306 " +
  "C488 312, 476 316, 466 322 C446 338, 418 352, 388 358 " +
  "C352 364, 312 356, 284 340 C264 328, 250 314, 246 300 " +
  "C243 288, 249 279, 260 275 C242 268, 202 262, 168 258 " +
  "C134 254, 102 250, 104 226 Z";

const CEREBELLUM_D =
  "M466 322 C498 310, 532 318, 546 340 C560 364, 540 390, 508 396 " +
  "C474 402, 446 390, 436 370 C428 352, 444 330, 466 322 Z";

const BRAINSTEM_D =
  "M388 358 C392 382, 400 406, 412 424 C418 434, 432 432, 434 420 " +
  "C438 398, 434 370, 428 350";

const HIPPOCAMPUS_D =
  "M306 322 C320 306, 350 304, 366 316 C378 326, 376 342, 362 346 " +
  "C348 350, 336 342, 338 332";

/** Ruhelage der 3D-Neigung – ein dezenter Dreiviertel-Blick statt der
 *  flachen Profilansicht. Bewusst klein gehalten, damit die Silhouette
 *  jederzeit erkennbar bleibt. */
const BRAIN_BASE_TILT = { rx: 7, ry: -9 };
/** Maximale zusätzliche Neigung, die die Zeigerposition auslösen darf. */
const BRAIN_TILT_RANGE = { rx: 9, ry: 13 };

/** Kleine Signalbahn-Kurve von einer Orbit-Bubble zu einem Areal-Mittelpunkt –
 *  ein Bezier-Bogen, dessen Kontrollpunkt leicht zur Bühnenmitte gezogen ist,
 *  statt einer geraden Linie. Alle Koordinaten sind Prozent derselben äußeren
 *  Bühne, deshalb funktioniert das unabhängig von der tatsächlichen Größe. */
function factorPathwayD(
  from: { left: number; top: number },
  to: { left: number; top: number },
) {
  const mx = (from.left + to.left) / 2;
  const my = (from.top + to.top) / 2;
  const cx = mx + (50 - mx) * 0.35;
  const cy = my + (50 - my) * 0.35;
  return `M ${from.left} ${from.top} Q ${cx} ${cy} ${to.left} ${to.top}`;
}

/** Ein Icon pro Faktor – bewusst als reduziertes Liniensymbol statt eines
 *  Fotos, damit alle sieben in derselben 72px-Bubble gleich viel Gewicht
 *  tragen. */
function FactorIcon({ id, className }: { id: FactorId; className?: string }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
  };
  switch (id) {
    case "recall":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7.6" />
          <circle cx="12" cy="12" r="4.1" />
          <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case "situiert":
      return (
        <svg {...common}>
          <path d="M12 21s-6.5-5.7-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.3-6.5 11-6.5 11Z" />
          <circle cx="12" cy="9.8" r="2.3" />
        </svg>
      );
    case "feynman":
      return (
        <svg {...common}>
          <path d="M4 5.5h16v10H9.6L5.5 19.2v-3.7H4v-10Z" />
          <path d="M7.7 9.4h8.6M7.7 12.4h5.4" />
        </svg>
      );
    case "sleep":
      return (
        <svg {...common}>
          <path d="M20.1 14.3A8 8 0 1 1 9.7 3.9a6.35 6.35 0 0 0 10.4 10.4Z" />
        </svg>
      );
    case "exercise":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M5.3 8.3c2.6 2.4 3.9 6 2.3 10.6M18.7 15.7c-2.6-2.4-3.9-6-2.3-10.6" />
        </svg>
      );
    case "reading":
      return (
        <svg {...common}>
          <path d="M12 6.3c-1.6-1.4-4-2.1-6.6-2.1v12.5c2.6 0 5 .7 6.6 2.1 1.6-1.4 4-2.1 6.6-2.1V4.2c-2.6 0-5 .7-6.6 2.1Z" />
          <path d="M12 6.3v12.5" />
        </svg>
      );
    case "social":
      return (
        <svg {...common}>
          <rect x="7.2" y="3" width="9.6" height="18" rx="2.3" />
          <path d="M10.4 18.1h3.2" />
        </svg>
      );
    default:
      return null;
  }
}

function NeuroFactorOrb({
  factor,
  active,
  onSelect,
}: {
  factor: NeuroFactor;
  active: boolean;
  onSelect: () => void;
}) {
  const t = useT();
  const positive = factor.polarity === "positive";
  const pos = ORBIT_POSITION[factor.id];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      aria-label={t(
        `${factor.label} – ${positive ? "fördert" : "belastet"} die Neuroplastizität`,
        `${factor.labelEn} – ${positive ? "supports" : "impairs"} neuroplasticity`,
      )}
      className={`group relative flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-2 bg-[#FFFBF4] text-center shadow-[0_14px_30px_rgba(86,34,18,0.10)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_rgba(86,34,18,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#F26A21]/50 lg:absolute lg:left-[var(--orbit-left)] lg:top-[var(--orbit-top)] lg:h-[72px] lg:w-[72px] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:hover:-translate-x-1/2 lg:hover:-translate-y-[calc(50%+2px)] ${
        active
          ? positive
            ? "scale-[1.06] border-[#2F9E58] bg-white shadow-[0_22px_46px_rgba(47,158,88,0.24)] lg:scale-[1.08]"
            : "scale-[1.06] border-[#D7352A] bg-white shadow-[0_22px_46px_rgba(215,53,42,0.24)] lg:scale-[1.08]"
          : positive
            ? "border-[#2F9E58]/28 hover:border-[#2F9E58]/55"
            : "border-[#D7352A]/32 hover:border-[#D7352A]/60"
      }`}
      // `left`/`top` selbst als Klasse (nicht inline), sonst würde die
      // Prozentangabe wegen des `relative` oben auch unterhalb von `lg`
      // greifen (dort als Verschiebung aus dem Fluss, nicht als Ring-
      // Position) und die umbrechende Reihe auf Mobile zerreißen.
      style={{ "--orbit-left": `${pos.left}%`, "--orbit-top": `${pos.top}%` } as React.CSSProperties}
    >
      <FactorIcon
        id={factor.id}
        className={`h-5 w-5 ${active ? (positive ? "text-[#227A44]" : "text-[#B02A20]") : "text-[#8F3A1F]/70"}`}
      />
      <span className="mt-1 break-words px-1 text-[0.5rem] font-semibold leading-tight text-[#3A1D12]/75 lg:text-[0.55rem]">
        {t(factor.short, factor.shortEn)}
      </span>
      <span
        aria-hidden="true"
        className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-white ${
          positive ? "bg-[#2F9E58]" : "bg-[#D7352A]"
        }`}
      />
    </button>
  );
}

function NeuroplasticityModel({
  technique,
  pulse,
}: {
  technique: ConceptId;
  /** Einmaliger Ausschlag aus einer Live-Demo (Karte geflippt, Bewertung
   *  gewählt, …) – zusätzlich zum dauerhaften Glühen des aktiven Faktors. */
  pulse: { region: BrainRegionId; key: number } | null;
}) {
  const t = useT();
  const [tilt, setTilt] = useState(BRAIN_BASE_TILT);
  const [sheen, setSheen] = useState({ x: 30, y: 22 });
  const [spiking, setSpiking] = useState<BrainRegionId | null>(null);
  // Alle sieben Habits laufen rein lokal, auch die drei Sprachtechniken
  // (siehe selectFactor unten) – nur der Anfangszustand kommt von außen
  // (`technique`, geteilt mit ConceptOrbit). `null` heißt "zeig, was
  // `technique` gerade sagt".
  const [localFactor, setLocalFactor] = useState<FactorId | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // Eine der drei Sprachdemos oben feuert ihre Pulse-Kaskade automatisch beim
  // Sichtbarwerden – bis zu drei Ausschläge über ~650ms verteilt, nicht ein
  // einzelner. Klickt man währenddessen unten einen anderen Faktor (z. B.
  // "Schlaf") an, soll diese schon laufende Kaskade ihn nicht mehr
  // zurücküberschreiben können, auch wenn ihr letzter Ausschlag erst danach
  // feuert. Ein einfacher Riegel statt eines Zeitstempel-Vergleichs: sobald
  // manuell weggeklickt wurde, ist die aktuelle Kaskade stummgeschaltet – bis
  // die nächste Technik (ob per Klick hier oder in ConceptOrbit) sie neu
  // auslöst. Echter State statt eines Refs: er entscheidet mit, was in
  // diesem Durchlauf gerendert wird – genau dafür sind Refs nicht gedacht.
  const [suppressPulse, setSuppressPulse] = useState(false);

  // Zwei Props von außen ändern, was hier angezeigt wird – ein lokal
  // gewählter Faktor darf beiden nicht im Weg stehen. Reagiert wird beim
  // Rendern selbst (Vergleich mit dem zuletzt gesehenen Wert), nicht in
  // einem Effect: so passiert der Reset im selben Durchlauf, kein
  // zusätzlicher, kaskadierender Render danach.
  const [prevTechnique, setPrevTechnique] = useState(technique);
  if (technique !== prevTechnique) {
    setPrevTechnique(technique);
    setLocalFactor(null);
    if (suppressPulse) setSuppressPulse(false);
  }
  const [prevPulseKey, setPrevPulseKey] = useState<number | null>(pulse?.key ?? null);
  if (pulse && pulse.key !== prevPulseKey) {
    setPrevPulseKey(pulse.key);
    if (!suppressPulse) {
      setLocalFactor(null);
      setSpiking(pulse.region);
    }
  }

  const activeFactorId: FactorId = localFactor ?? technique;
  const activeFactor =
    NEURO_FACTORS.find((f) => f.id === activeFactorId) ?? NEURO_FACTORS[0];
  const isOn = (region: BrainRegionId) => activeFactor.regions.includes(region);
  const isPositiveFactor = activeFactor.polarity === "positive";
  const pulseColor = isPositiveFactor ? POSITIVE_COLOR : NEGATIVE_COLOR;
  const synapsePairs = regionChainPairs(activeFactor.regions);

  // Der eigentliche Seiteneffekt hier ist nur der Timer: er räumt den
  // Ausschlag 900ms nach dem jeweils letzten Pulse wieder ab. `pulse` selbst
  // bleibt danach unverändert stehen (Home löscht es nie), deshalb hängt der
  // Timer an `pulse` (referenzwechselt bei jedem neuen Ausschlag) statt an
  // `spiking` (könnte bei zwei Pulsen derselben Region unverändert bleiben).
  useEffect(() => {
    if (!pulse) return;
    const timeout = window.setTimeout(() => setSpiking(null), 900);
    return () => window.clearTimeout(timeout);
  }, [pulse]);

  // Rein lokal für alle sieben Habits, auch die drei Sprachtechniken: ein
  // Klick hier darf NICHT `onTechniqueChange` nach oben melden. Das würde
  // `brainTechnique` in Home() setzen und damit ConceptOrbit weiter oben
  // (aktuell außerhalb des Viewports) neu rendern lassen – dessen
  // Demo-Panel wechselt dabei je nach Technik spürbar die Höhe, wodurch
  // sich der gesamte Seiteninhalt unterhalb (inklusive dieser Sektion, die
  // man gerade ansieht) lautlos nach oben oder unten verschiebt. Ohne
  // sichtbaren Auslöser wirkt das wie ein Sprung an eine andere Stelle der
  // Seite. Die Sync-Richtung ConceptOrbit -> Gehirn (über die `technique`-
  // Prop) bleibt bestehen: dort passiert der Klick sichtbar an Ort und
  // Stelle, kein verstecktes Reflow-Risiko.
  function selectFactor(id: FactorId) {
    setLocalFactor(id);
    setSuppressPulse(true);
  }

  // Klassen statt Inline-Opacity, damit dieselbe Regel die Puls-Animation
  // trägt und `prefers-reduced-motion` sie zentral abschalten kann. Anders
  // als die anatomische Einfärbung darunter bedeutet Farbe hier ausschließlich
  // Wirkrichtung: grün fördert, rot belastet.
  const overlayClass = (region: BrainRegionId) =>
    `factor-overlay${isOn(region) ? " factor-overlay--on" : ""}${
      spiking === region ? " factor-overlay--spike" : ""
    }`;

  // Zeigerposition -> Neigung + Glanzlicht-Position. Reine State-Updates,
  // die CSS-Transition auf `.brain-stage` erledigt das Abfedern – keine
  // eigene Animationslogik, die mit React um das `transform` konkurrieren
  // könnte. Nur Maus: Touch feuert nie ein zuverlässiges pointerleave beim
  // Loslassen, das Gehirn bliebe sonst nach einem Tap dauerhaft schräg
  // stehen statt in die Grundneigung zurückzufedern.
  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    setTilt({
      rx: BRAIN_BASE_TILT.rx - (py - 0.5) * BRAIN_TILT_RANGE.rx,
      ry: BRAIN_BASE_TILT.ry + (px - 0.5) * BRAIN_TILT_RANGE.ry,
    });
    setSheen({ x: px * 100, y: py * 100 });
  }
  function handlePointerLeave() {
    setTilt(BRAIN_BASE_TILT);
    setSheen({ x: 30, y: 22 });
  }

  return (
    <div>
      <style>{`
        .brain-region {
          fill-opacity: 0.08;
        }
        .brain-stage {
          transition: transform 480ms cubic-bezier(0.22,1,0.36,1);
          will-change: transform;
        }
        .brain-sheen {
          transition: background-position 480ms cubic-bezier(0.22,1,0.36,1);
        }
        .brain-caption {
          transition: opacity 400ms ease, transform 400ms cubic-bezier(0.22,1,0.36,1);
        }
        .factor-overlay {
          fill-opacity: 0;
          transition: fill-opacity 400ms ease;
        }
        .factor-overlay--on {
          animation: factorPulse 1.9s ease-in-out infinite;
        }
        @keyframes factorPulse {
          0%, 100% { fill-opacity: 0.22; }
          50%      { fill-opacity: 0.58; }
        }
        /* Kurzer, deutlich kräftigerer Ausschlag oben auf dem Dauerglühen –
           die Reaktion auf eine konkrete Aktion (Karte geflippt, Bewertung
           gewählt) statt des trägen "dieser Faktor ist gerade aktiv". Läuft
           per "both" einmal durch, keine Schleife. */
        .factor-overlay--spike {
          animation: factorSpike 900ms cubic-bezier(0.16,1,0.3,1) both;
        }
        @keyframes factorSpike {
          0%   { fill-opacity: 0.95; }
          100% { fill-opacity: 0.22; }
        }
        .factor-path {
          fill: none;
          stroke-linecap: round;
          opacity: 0;
          transition: opacity 400ms ease;
        }
        .factor-path--on {
          opacity: 0.85;
          stroke-dasharray: 7 6;
          animation: factorDash 1s linear infinite;
        }
        @keyframes factorDash {
          to { stroke-dashoffset: -26; }
        }
        /* Synapsen-Bahn: wächst einmal von Areal zu Areal (pathLength=1
           macht "0 -> 1" unabhängig von der tatsächlichen Pfadlänge),
           bleibt danach als gedämpfte Dauerverbindung sichtbar – "wired
           together" statt eines einmaligen Aufblitzens. */
        .synapse-link--positive {
          fill: none;
          stroke-dasharray: 1 1;
          animation: synapseGrow 950ms cubic-bezier(0.16,1,0.3,1) both;
        }
        @keyframes synapseGrow {
          0%   { stroke-dashoffset: 1; opacity: 0; }
          40%  { opacity: 0.9; }
          100% { stroke-dashoffset: 0; opacity: 0.55; }
        }
        /* Belastender Faktor: keine Bahn baut sich auf, die Linie flackert
           gedämpft statt zu wachsen – ein gestörtes statt ein neues Signal. */
        .synapse-link--negative {
          fill: none;
          stroke-dasharray: 3 5;
          animation: synapseFlicker 1.7s ease-in-out infinite;
        }
        @keyframes synapseFlicker {
          0%, 100% { opacity: 0.12; }
          45%      { opacity: 0.5; }
          55%      { opacity: 0.08; }
          80%      { opacity: 0.34; }
        }
        /* Dendritische Dornfortsätze: kleine Knoten, die je Areal versetzt
           auf- und abschwellen – "neue Synapsen entstehen", nicht nur "das
           Areal ist an". Bei belastenden Faktoren dieselbe Unruhe, aber
           kleiner und dumpfer statt wachsend. */
        .synapse-node--positive {
          transform-origin: center;
          transform-box: fill-box;
          animation: synapseNodeGrow 2.2s ease-in-out infinite;
        }
        @keyframes synapseNodeGrow {
          0%, 100% { opacity: 0.3; transform: scale(0.7); }
          50%      { opacity: 0.95; transform: scale(1.2); }
        }
        .synapse-node--negative {
          transform-origin: center;
          transform-box: fill-box;
          animation: synapseNodeFlicker 1.3s ease-in-out infinite;
        }
        @keyframes synapseNodeFlicker {
          0%, 100% { opacity: 0.45; transform: scale(0.85); }
          50%      { opacity: 0.1; transform: scale(0.6); }
        }
        @media (prefers-reduced-motion: reduce) {
          .factor-overlay--on { animation: none; fill-opacity: 0.45; }
          .factor-overlay--spike { animation: none; fill-opacity: 0.7; }
          .factor-path--on { animation: none; }
          .brain-stage, .brain-sheen, .brain-caption { transition: none; }
          .synapse-link--positive { animation: none; stroke-dasharray: none; opacity: 0.55; }
          .synapse-link--negative { animation: none; opacity: 0.25; }
          .synapse-node--positive, .synapse-node--negative { animation: none; opacity: 0.5; transform: none; }
          .synapse-spark { display: none; }
        }
      `}</style>

      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        {/* Gehirn + Maskottchen + Orbit-Ring. Unter lg bewusst nicht
            spaltenfüllend: ein schmaleres, zentriertes Gehirn wirkt auf dem
            Handy weniger wie ein aufgeblasenes Vollbild-Element und spart
            nebenbei etwas Höhe (die Bubbles wandern als umbrechende Reihe
            darunter, siehe Orbit-Knoten unten). */}
        <div className="relative mx-auto max-w-[300px] sm:max-w-[360px] lg:mx-0 lg:max-w-none">
          {/* Rand für den Orbit-Ring: nur ab lg reserviert. */}
          <div className="relative lg:mx-[9%] lg:my-[7%]">
          {/* `perspective` muss auf dem ELTERN der 3D-transformierten Bühne
              sitzen, nicht auf der Bühne selbst. */}
          <div
            className="relative w-full"
            style={{ perspective: "1400px" }}
            role="img"
            aria-label={t(
              `Schematische Seitenansicht des Gehirns, dreidimensional geschichtet. ${
                activeFactor.polarity === "positive" ? "Positiv beeinflusst" : "Negativ beeinflusst"
              }: ${activeFactor.regions.map((r) => brainRegions[r].label).join(", ")}.`,
              `Schematic side view of the brain, layered in 3D. ${
                activeFactor.polarity === "positive" ? "Positively affects" : "Negatively affects"
              }: ${activeFactor.regions.map((r) => brainRegions[r].labelEn).join(", ")}.`,
            )}
          >
            <div
              ref={stageRef}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              className="brain-stage relative w-full"
              style={{
                aspectRatio: "640 / 470",
                transformStyle: "preserve-3d",
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              }}
            >
              {/* Ebene 1 – Kontaktschatten. Weit hinten, damit sie sich beim
                  Neigen langsamer mitbewegt als der Rest: genau dieser
                  Geschwindigkeitsunterschied verkauft die Tiefe. */}
              <svg
                viewBox="0 0 640 470"
                aria-hidden="true"
                focusable="false"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(-90px)" }}
              >
                <defs>
                  <filter id="brainShadowBlur" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="14" />
                  </filter>
                </defs>
                <ellipse
                  cx="352" cy="404" rx="220" ry="34"
                  fill="#3A1D12" opacity="0.16"
                  filter="url(#brainShadowBlur)"
                />
              </svg>

              {/* Ebene 2 – Kleinhirn + Hirnstamm. Anatomisch hinter/unter
                  der Großhirnrinde, deshalb weit zurückgesetzt. */}
              <svg
                viewBox="0 0 640 470"
                aria-hidden="true"
                focusable="false"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(-50px)" }}
              >
                <defs>
                  <radialGradient id="gradCerebellum" cx="35%" cy="25%" r="80%">
                    <stop offset="0%" stopColor="#FBEFDD" />
                    <stop offset="55%" stopColor="#EFD8C2" />
                    <stop offset="100%" stopColor="#D8B98D" />
                  </radialGradient>
                </defs>
                <path d={CEREBELLUM_D} fill="url(#gradCerebellum)" stroke="#8F3A1F" strokeWidth="2.8" />
                <path d={BRAINSTEM_D} fill="url(#gradCerebellum)" stroke="#8F3A1F" strokeWidth="2.8" />
                <g fill="none" stroke="#8F3A1F" strokeWidth="1.4" strokeOpacity="0.36">
                  <path d="M460 322 C488 314, 516 318, 534 330" />
                  <path d="M452 340 C484 330, 516 336, 536 352" />
                  <path d="M446 358 C480 348, 512 354, 534 370" />
                  <path d="M450 376 C480 370, 508 374, 526 386" />
                </g>
              </svg>

              {/* Ebene 3 – Grundfläche der Hemisphäre. Lichtgradient von
                  oben links (dort, wo Lenguini hinschaut) nach unten
                  rechts gibt der Masse ein 
                  men, statt flach zu wirken. */}
              <svg
                viewBox="0 0 640 470"
                aria-hidden="true"
                focusable="false"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(-25px)" }}
              >
                <defs>
                  <linearGradient id="gradBase" x1="12%" y1="8%" x2="88%" y2="96%">
                    <stop offset="0%" stopColor="#FDEFDD" />
                    <stop offset="55%" stopColor="#F7E4D2" />
                    <stop offset="100%" stopColor="#E6C9A4" />
                  </linearGradient>
                </defs>
                <path d={BRAIN_OUTLINE_D} fill="url(#gradBase)" />
              </svg>

              {/* Ebene 4 – Hippocampus. Medial gelegen und in dieser
                  Seitenansicht eigentlich verdeckt: statt das nur über eine
                  gestrichelte Linie zu behaupten, sitzt er hier tatsächlich
                  hinter der Oberfläche und schimmert nur gedämpft durch. */}
              <svg
                viewBox="0 0 640 470"
                aria-hidden="true"
                focusable="false"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(-12px)" }}
              >
                <defs>
                  <clipPath id="brainClipHippo">
                    <path d={BRAIN_OUTLINE_D} />
                  </clipPath>
                  <filter id="brainHippoBlur" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="1.1" />
                  </filter>
                </defs>
                <g clipPath="url(#brainClipHippo)">
                  <path
                    d={HIPPOCAMPUS_D}
                    fill="#F26A21"
                    className="brain-region"
                    stroke="#8F3A1F"
                    strokeWidth="2.2"
                    strokeDasharray="5 4"
                    strokeOpacity="0.75"
                    filter="url(#brainHippoBlur)"
                  />
                </g>
              </svg>

              {/* Ebene 5 – die vier Areal-Ellipsen. Radiale Gradienten statt
                  Flächenfarbe: jede Region wirkt gewölbt, nicht aufgeklebt.
                  Positionen unverändert gegenüber der ursprünglichen
                  Zuordnung, damit "Beteiligte Areale" weiterhin stimmt. */}
              <svg
                viewBox="0 0 640 470"
                aria-hidden="true"
                focusable="false"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(0px)" }}
              >
                <defs>
                  <clipPath id="brainClipRegions">
                    <path d={BRAIN_OUTLINE_D} />
                  </clipPath>
                  <radialGradient id="gradPraefrontal" cx="35%" cy="30%" r="75%">
                    <stop offset="0%" stopColor="#FBCBA0" />
                    <stop offset="55%" stopColor="#F26A21" />
                    <stop offset="100%" stopColor="#B94B1E" />
                  </radialGradient>
                  <radialGradient id="gradMotor" cx="38%" cy="24%" r="78%">
                    <stop offset="0%" stopColor="#F3A79E" />
                    <stop offset="55%" stopColor="#D7352A" />
                    <stop offset="100%" stopColor="#8F241C" />
                  </radialGradient>
                  <radialGradient id="gradBroca" cx="35%" cy="28%" r="78%">
                    <stop offset="0%" stopColor="#F5988A" />
                    <stop offset="55%" stopColor="#D92F16" />
                    <stop offset="100%" stopColor="#8F1D0D" />
                  </radialGradient>
                  <radialGradient id="gradWernicke" cx="35%" cy="28%" r="78%">
                    <stop offset="0%" stopColor="#EFB98C" />
                    <stop offset="55%" stopColor="#C65220" />
                    <stop offset="100%" stopColor="#8A3712" />
                  </radialGradient>
                </defs>
                <g clipPath="url(#brainClipRegions)">
                  <ellipse cx="176" cy="188" rx="76" ry="74" fill="url(#gradPraefrontal)" className="brain-region" />
                  <ellipse cx="338" cy="178" rx="28" ry="76" transform="rotate(-11 338 178)" fill="url(#gradMotor)" className="brain-region" />
                  <ellipse cx="288" cy="252" rx="28" ry="20" fill="url(#gradBroca)" className="brain-region" />
                  <ellipse cx="396" cy="292" rx="38" ry="26" fill="url(#gradWernicke)" className="brain-region" />
                  <ellipse cx="344" cy="324" rx="86" ry="34" fill="url(#gradWernicke)" className="brain-region" />
                </g>
              </svg>

              {/* Ebene 6 – Gyri, Furchen, Umriss und ein schmales Streiflicht
                  entlang der oberen linken Kante (dort, wo das Licht sitzt).
                  Erst diese Detaildichte lässt die Form organisch statt
                  wie ein Icon wirken. */}
              <svg
                viewBox="0 0 640 470"
                aria-hidden="true"
                focusable="false"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(16px)" }}
              >
                {/* Sylvische Furche */}
                <path d="M258 276 C296 274, 344 270, 388 268 C412 267, 432 269, 444 274" fill="none" stroke="#8F3A1F" strokeWidth="2.6" strokeLinecap="round" />
                {/* Zentralfurche */}
                <path d="M350 102 C340 146, 326 200, 316 252" fill="none" stroke="#8F3A1F" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.7" />

                {/* Gyri */}
                <g fill="none" stroke="#8F3A1F" strokeWidth="1.7" strokeOpacity="0.28" strokeLinecap="round">
                  <path d="M214 122 C244 110, 278 108, 306 116" />
                  <path d="M154 178 C188 162, 226 158, 256 170" />
                  <path d="M150 214 C186 202, 222 200, 250 212" />
                  <path d="M190 136 C222 126, 258 124, 286 134" />
                  <path d="M388 120 C418 138, 444 164, 456 194" />
                  <path d="M410 176 C438 190, 458 210, 468 234" />
                  <path d="M426 146 C456 166, 476 192, 484 222" />
                  <path d="M462 212 C486 228, 502 248, 504 270" />
                  <path d="M300 306 C336 298, 378 298, 408 308" />
                  <path d="M320 340 C352 332, 388 332, 414 340" />
                  <path d="M294 330 C330 322, 372 322, 400 332" />
                </g>

                {/* Ambient Occlusion: leicht nach innen versetzte, weiche
                    dunkle Linie knapp innerhalb des Randes. */}
                <path
                  d={BRAIN_OUTLINE_D}
                  fill="none"
                  stroke="#3A1D12"
                  strokeWidth="7"
                  strokeOpacity="0.10"
                  transform="scale(0.985) translate(5 4)"
                />

                {/* Hauptumriss */}
                <path d={BRAIN_OUTLINE_D} fill="none" stroke="#8F3A1F" strokeWidth="3.2" />

                {/* Streiflicht oben links – kurzer heller Bogen, kein
                    Vollkreis, damit die Lichtrichtung eindeutig bleibt. */}
                <path
                  d="M132 214 C128 172, 164 128, 218 108 C266 90, 318 88, 362 98"
                  fill="none"
                  stroke="#FFF3EA"
                  strokeWidth="3"
                  strokeOpacity="0.55"
                  strokeLinecap="round"
                />
              </svg>

              {/* Ebene 6.5 – Aktivitätssignal. Getrennt von der anatomischen
                  Einfärbung in Ebene 5 (die bleibt konstant gedämpft), damit
                  Farbe hier ausschließlich eine Sache bedeutet: grün pulsiert
                  = fördert Neuroplastizität, rot pulsiert = belastet sie. Über
                  der Detailzeichnung platziert, damit das Signal nicht von
                  Furchen/Gyri überdeckt wird. */}
              <svg
                viewBox="0 0 640 470"
                aria-hidden="true"
                focusable="false"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(20px)" }}
              >
                <defs>
                  <filter id="factorGlow" x="-60%" y="-60%" width="220%" height="220%">
                    <feGaussianBlur stdDeviation="7" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <g clipPath="url(#brainClipRegions)" filter="url(#factorGlow)">
                  <ellipse cx="176" cy="188" rx="76" ry="74" fill={pulseColor} className={overlayClass("praefrontal")} />
                  <ellipse cx="338" cy="178" rx="28" ry="76" transform="rotate(-11 338 178)" fill={pulseColor} className={overlayClass("motor")} />
                  <ellipse cx="288" cy="252" rx="28" ry="20" fill={pulseColor} className={overlayClass("broca")} />
                  <ellipse cx="396" cy="292" rx="38" ry="26" fill={pulseColor} className={overlayClass("wernicke")} />
                  <ellipse cx="344" cy="324" rx="86" ry="34" fill={pulseColor} className={overlayClass("temporal")} />
                  <path d={HIPPOCAMPUS_D} fill={pulseColor} className={overlayClass("hippocampus")} />
                  <path d={CEREBELLUM_D} fill={pulseColor} className={overlayClass("cerebellum")} />
                </g>
              </svg>

              {/* Ebene 6.6 – Synapsen-Netz. Das eigentliche "Neuroplastizität
                  sichtbar machen": statt nur zu zeigen, WELCHES Areal
                  reagiert, zeigt diese Ebene, DASS sich gerade eine
                  Verbindung zwischen den beteiligten Arealen bildet – eine
                  wachsende Bahn plus ein Funke, der zwischen ihnen pendelt,
                  dazu kleine Knoten je Areal für neue Dornfortsätze. Bei
                  einem belastenden Faktor kehrt sich das Bild um: die Bahn
                  flackert statt zu wachsen, der Funke schafft nur die
                  halbe Strecke. `key={activeFactor.id}` erzwingt einen
                  Remount bei jedem Faktorwechsel, damit die "both"-Animation
                  jedes Mal frisch von vorn abläuft statt eingefroren zu
                  bleiben. */}
              <svg
                viewBox="0 0 640 470"
                aria-hidden="true"
                focusable="false"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(26px)" }}
              >
                <g key={activeFactor.id} clipPath="url(#brainClipRegions)">
                  {synapsePairs.map(([from, to]) => {
                    const a = REGION_SVG_CENTROID[from];
                    const b = REGION_SVG_CENTROID[to];
                    const d = synapseLinkD(a, b);
                    return (
                      <g key={`${from}-${to}`}>
                        <path
                          d={d}
                          pathLength={1}
                          stroke={pulseColor}
                          strokeWidth={2}
                          strokeLinecap="round"
                          className={isPositiveFactor ? "synapse-link--positive" : "synapse-link--negative"}
                        />
                        <circle r={3.4} fill={pulseColor} className="synapse-spark">
                          {isPositiveFactor ? (
                            <animateMotion
                              path={d}
                              dur="2.2s"
                              repeatCount="indefinite"
                              calcMode="linear"
                              keyPoints="0;1;0"
                              keyTimes="0;0.5;1"
                            />
                          ) : (
                            <animateMotion
                              path={d}
                              dur="1.5s"
                              repeatCount="indefinite"
                              calcMode="linear"
                              keyPoints="0;0.42;0"
                              keyTimes="0;0.5;1"
                            />
                          )}
                        </circle>
                      </g>
                    );
                  })}

                  {activeFactor.regions.map((region) => {
                    const c = REGION_SVG_CENTROID[region];
                    return (
                      <g key={region}>
                        {SYNAPSE_NODE_OFFSETS.map((offset, i) => (
                          <circle
                            key={i}
                            cx={c.x + offset.dx}
                            cy={c.y + offset.dy}
                            r={2.2}
                            fill={pulseColor}
                            stroke="#FFFBF4"
                            strokeWidth={0.6}
                            className={isPositiveFactor ? "synapse-node--positive" : "synapse-node--negative"}
                            style={{ animationDelay: `${i * 260}ms` }}
                          />
                        ))}
                      </g>
                    );
                  })}
                </g>
              </svg>

              {/* Ebene 7 – Gedankenblasen-Spur zum Maskottchen, ganz vorn. */}
              <svg
                viewBox="0 0 640 470"
                aria-hidden="true"
                focusable="false"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(32px)" }}
              >
                <g fill="#F26A21">
                  <circle cx="214" cy="330" r="9" opacity="0.55" />
                  <circle cx="182" cy="368" r="6.5" opacity="0.45" />
                  <circle cx="158" cy="398" r="4.5" opacity="0.36" />
                  <circle cx="140" cy="418" r="3" opacity="0.28" />
                </g>
              </svg>

              {/* Glanzlicht – folgt dem Zeiger, simuliert eine glatte,
                  reflektierende Oberfläche statt einer matten Fläche. */}
              <div
                aria-hidden="true"
                className="brain-sheen pointer-events-none absolute inset-0"
                style={{
                  transform: "translateZ(40px)",
                  mixBlendMode: "overlay",
                  backgroundImage:
                    "radial-gradient(closest-side, rgba(255,255,255,0.6), rgba(255,255,255,0) 70%)",
                  backgroundSize: "55% 55%",
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: `${sheen.x}% ${sheen.y}%`,
                }}
              />
            </div>
          </div>

          {/* Live-Caption: benennt, welches Areal gerade wegen einer
              konkreten Aktion in einer der drei Demos ausgeschlagen hat.
              Bewusst außerhalb des `role="img"`-Knotens (der sein eigenes
              statisches Label trägt) und als eigene aria-live-Region, sonst
              würde ein Screenreader den Text nie zu hören bekommen. */}
          {pulse ? (
            <div
              aria-live="polite"
              className={`brain-caption pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#F26A21]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#8F3A1F] shadow-[0_12px_28px_rgba(86,34,18,0.18)] ${
                spiking ? "-translate-y-[130%] opacity-100" : "-translate-y-1/2 opacity-0"
              }`}
            >
              {t(`${brainRegions[pulse.region].label} aktiv`, `${brainRegions[pulse.region].labelEn} active`)}
            </div>
          ) : null}

          {/* Lenguini schaut nach oben rechts in sein eigenes Gehirn – Position
              und Größe unverändert gegenüber der bisherigen Komposition,
              bewusst außerhalb der 3D-Bühne, damit sein Blickwinkel fix bleibt. */}
          <div className="pointer-events-none absolute bottom-0 left-0 w-[30%] max-w-[190px]">
            <Image
              src="/lenguini/lenguini-brain.png"
              alt=""
              aria-hidden="true"
              width={420}
              height={520}
              className="h-auto w-full object-contain drop-shadow-[0_16px_28px_rgba(80,45,24,0.20)]"
            />
          </div>
          </div>

          {/* Signalbahn: eine Kurve je betroffenem Areal, vom aktiven
              Orbit-Knoten zur Region. Nur ab lg sichtbar – darunter haben die
              Knoten keine geometrische Position, zu der eine Linie führen
              könnte. */}
          <svg
            className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {activeFactor.regions.map((region) => (
              <path
                key={region}
                d={factorPathwayD(ORBIT_POSITION[activeFactor.id], REGION_CENTROID[region])}
                className="factor-path factor-path--on"
                style={{ stroke: pulseColor }}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>

          {/* Orbit-Knoten: ab lg als Ring um die Bühne, darunter eine
              umbrechende Reihe direkt unter dem Gehirn. */}
          <div className="mt-7 flex flex-wrap justify-center gap-2.5 lg:absolute lg:inset-0 lg:mt-0 lg:block">
            {NEURO_FACTORS.map((f) => (
              <NeuroFactorOrb
                key={f.id}
                factor={f}
                active={f.id === activeFactor.id}
                onSelect={() => selectFactor(f.id)}
              />
            ))}
          </div>
        </div>

        {/* Auswahl + Erklärung */}
        <div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#3A1D12]/65">
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#2F9E58]" />
              {t("fördert Neuroplastizität", "supports neuroplasticity")}
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#D7352A]" />
              {t("belastet Neuroplastizität", "impairs neuroplasticity")}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.65rem] font-bold uppercase tracking-[0.16em] ${
                activeFactor.polarity === "positive"
                  ? "bg-[#2F9E58]/12 text-[#227A44]"
                  : "bg-[#D7352A]/12 text-[#B02A20]"
              }`}
            >
              {activeFactor.polarity === "positive" ? t("Positiver Einfluss", "Positive impact") : t("Negativer Einfluss", "Negative impact")}
            </span>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/55">
              {activeFactor.marker}
            </span>
          </div>

          <h3 className="mt-2.5 text-3xl font-semibold leading-[1.03] tracking-[-0.04em] text-[#1C120C] sm:text-4xl">
            {t(activeFactor.label, activeFactor.labelEn)}
          </h3>

          <p className="mt-4 text-base font-semibold leading-7 text-[#1C120C]">
            {t(activeFactor.mechanism, activeFactor.mechanismEn)}
          </p>
          <p className="mt-2 text-base leading-7 text-[#6B3B24]">{t(activeFactor.detail, activeFactor.detailEn)}</p>

          {/* Studie: die Legitimation, die eine reine Behauptung nicht hätte.
              Zwei Quellen in einer Karte, sauber getrennt: oben die konkrete
              Studie zu genau diesem Faktor (ändert sich mit der Auswahl),
              darunter – mit dem echten Buchcover statt eines generischen
              Icons – die neuroanatomische Grundlage, auf der die Areal-
              Zuordnung im ganzen Modell beruht (bleibt konstant, dieselbe
              Quelle trägt alle sieben Faktoren). */}
          <div className="mt-4 rounded-2xl border border-[#8F3A1F]/14 bg-[#FFFBF4] p-3.5">
            <div className="flex items-start gap-3">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="mt-0.5 h-5 w-5 shrink-0 text-[#8F3A1F]/50"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 5.4c2.1-1 5-1 7 0v13.2c-2-1-4.9-1-7 0V5.4Z" />
                <path d="M20 5.4c-2.1-1-5-1-7 0v13.2c2-1 4.9-1 7 0V5.4Z" />
              </svg>
              <p className="text-sm leading-6 text-[#3A1D12]/80">
                <span className="font-semibold text-[#1C120C]">{activeFactor.study.citation}</span>
                {" · "}
                {t(activeFactor.study.source, activeFactor.study.sourceEn)}
              </p>
            </div>

            <div className="mt-3.5 flex items-center gap-3 border-t border-[#8F3A1F]/10 pt-3.5">
              {/* Echtes Buchcover statt Icon: leicht angeschrägt und mit
                  weichem Schatten, wie ein Buch, das gegen die Karte lehnt –
                  das einzige Element in der ganzen Sektion, das nicht
                  gezeichnet, sondern fotografisch echt ist. Genau das soll
                  aus der Masse der Vektor-Icons herausstechen. */}
              <div
                className="relative h-14 w-10 shrink-0 overflow-hidden rounded-[3px] shadow-[0_8px_16px_rgba(58,29,18,0.28)] ring-1 ring-black/10"
                style={{ transform: "rotate(-4deg)" }}
              >
                <Image
                  src="/kandel1.png"
                  alt=""
                  aria-hidden="true"
                  fill
                  sizes="40px"
                  className="scale-[1.06] object-cover"
                />
              </div>
              <p className="text-xs leading-5 text-[#3A1D12]/60">
                <span className="font-semibold text-[#8F3A1F]/80">
                  {t("Neuroanatomische Grundlage:", "Neuroanatomical basis:")}
                </span>{" "}
                {t(
                  "Kandel, Schwartz, Jessell, Siegelbaum & Hudspeth – Principles of Neural Science, 5. Auflage (2013).",
                  "Kandel, Schwartz, Jessell, Siegelbaum & Hudspeth – Principles of Neural Science, 5th edition (2013).",
                )}
              </p>
            </div>
          </div>

          {/* Kompakte Pillen statt Titel+Beschreibung pro Areal: die
              Beschreibung bleibt als Tooltip (title) erhalten, kostet aber
              keine eigene Zeile mehr – Platzeffizienz, damit Gehirn und Text
              auf einem Screen sichtbar bleiben. */}
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]/60">
            {t("Beteiligte Areale", "Regions involved")}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {(Object.keys(brainRegions) as BrainRegionId[]).map((id) => {
              const on = isOn(id);
              const dot =
                activeFactor.polarity === "positive" ? "bg-[#2F9E58]" : "bg-[#D7352A]";
              return (
                <span
                  key={id}
                  title={t(brainRegions[id].note, brainRegions[id].noteEn)}
                  className={`inline-flex cursor-default items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold tracking-[-0.01em] transition-all duration-300 ${
                    on
                      ? "border-[#8F3A1F]/16 bg-white text-[#1C120C] shadow-[0_8px_18px_rgba(86,34,18,0.08)]"
                      : "border-transparent bg-[#8F3A1F]/6 text-[#3A1D12]/45"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300 ${
                      on ? dot : "bg-[#8F3A1F]/30"
                    }`}
                  />
                  {t(brainRegions[id].label, brainRegions[id].labelEn)}
                </span>
              );
            })}
          </div>

          {/* Fachlich ehrlicher Vorbehalt: Lokalisation ist eine Vereinfachung,
              und bei Social Media ist die Studienlage ein Zusammenhang, kein
              bewiesener Kausaleffekt. */}
          <p className="mt-5 border-l-2 border-[#8F3A1F]/20 pl-4 text-xs leading-6 text-[#3A1D12]/55">
            {t(
              "Vereinfachte Darstellung: Lernen entsteht im Zusammenspiel verteilter Netzwerke. Bei Social Media zeigen Studien einen Zusammenhang, keinen bewiesenen Kausaleffekt.",
              "Simplified illustration: learning arises from the interplay of distributed networks. For social media, studies show a correlation, not a proven causal effect.",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Wirkungskette: Ursache → schulische Praxis → Lenguini-Ansatz → Ergebnis.
//
// Die drei Bahnen laufen strikt parallel; jede Zeile ist ein durchgehendes
// Argument von links nach rechts. Die mittlere Station ist bewusst optisch
// schwächer gestaltet (gedämpfte Farben, gestrichelter Rand, kein Schatten) –
// dasselbe Behandlungsmuster wie die "isoliert"-Karte in ConceptOrbit. Das
// Gewichtsverhältnis zwischen den Spalten trägt die Aussage, bevor jemand
// den Text gelesen hat.
//
// Die drei Ergebnisse bleiben in einem gemeinsamen Knoten (Konvergenz), sind
// aber je einer Bahn zugeordnet: beim Aktivieren leuchtet das zugehörige
// Ergebnis auf. Ohne diese Zuordnung wäre die Interaktion reine Dekoration.
// ---------------------------------------------------------------------------

type KonzeptLane = {
  id: string;
  cause: string;
  causeEn: string;
  causeDetail: string;
  causeDetailEn: string;
  school: string;
  schoolEn: string;
  schoolDetail: string;
  schoolDetailEn: string;
  lenguini: string;
  lenguiniEn: string;
  lenguiniDetail: string;
  lenguiniDetailEn: string;
  result: string;
  resultEn: string;
};

const konzeptLanes: KonzeptLane[] = [
  {
    id: "fehlerkultur",
    cause: "Fehlerkultur",
    causeEn: "Culture around mistakes",
    causeDetail: "Wer einen Fehler fürchtet, sagt lieber gar nichts.",
    causeDetailEn: "If you fear making a mistake, you'd rather say nothing at all.",
    school: "Architektur der Beschämung",
    schoolEn: "An architecture of shame",
    schoolDetail: "Korrektur vor der Klasse, rot markiert, benotet.",
    schoolDetailEn: "Corrected in front of the class, marked in red, graded.",
    lenguini: "Redefluss vor Genauigkeit",
    lenguiniEn: "Flow before accuracy",
    lenguiniDetail:
      "Erst sprechen, dann feilen. Die Korrektur folgt der Äußerung – nicht umgekehrt.",
    lenguiniDetailEn:
      "Speak first, refine after. Correction follows the utterance – not the other way around.",
    result: "Vom Sicherheitsmodus in den Entdeckermodus",
    resultEn: "From safety mode to discovery mode",
  },
  {
    id: "motivation",
    cause: "Motivationsverlust",
    causeEn: "Loss of motivation",
    causeDetail: "Gelernt wird für die Note, nicht für die Sache.",
    causeDetailEn: "Learning happens for the grade, not for the subject itself.",
    school: "Extrinsischer Fokus",
    schoolEn: "Extrinsic focus",
    schoolDetail: "Punkte und Ranglisten ersetzen den Grund zu lernen.",
    schoolDetailEn: "Points and leaderboards replace the reason to learn.",
    lenguini: "Projektbasiertes situiertes Lernen",
    lenguiniEn: "Project-based, situated learning",
    lenguiniDetail:
      "Sprache entsteht an einer Aufgabe, die ein sichtbares Ergebnis hat.",
    lenguiniDetailEn:
      "Language emerges from a task that has a visible outcome.",
    result: "Anhaltender Lernerfolg, der motiviert",
    resultEn: "Lasting progress that keeps you motivated",
  },
  {
    id: "alltagsbezug",
    cause: "Mangelnder Alltagsbezug",
    causeEn: "Disconnected from everyday life",
    causeDetail: "Das Gelernte kommt außerhalb des Klassenraums nicht vor.",
    causeDetailEn: "What's learned never comes up outside the classroom.",
    school: "Unzeitgemäße Lehrpläne",
    schoolEn: "Outdated curricula",
    schoolDetail: "Themen und Texte, die an der Lebensrealität vorbeigehen.",
    schoolDetailEn: "Topics and texts that miss learners' actual lives.",
    lenguini: "Individueller Bezug zur Lebenswelt",
    lenguiniEn: "Individual connection to real life",
    lenguiniDetail:
      "Inhalte kommen aus dem Alltag der Lernenden – und gehen dorthin zurück.",
    lenguiniDetailEn:
      "Content comes from learners' everyday lives – and goes back into it.",
    result: "Handlungskompetenz",
    resultEn: "The ability to actually use it",
  },
];

/**
 * Verbindungslinien zwischen zwei Stationen.
 *
 * `preserveAspectRatio="none"` lässt das SVG die volle Spaltenhöhe füllen,
 * `vector-effect="non-scaling-stroke"` hält die Strichstärke dabei konstant –
 * ohne das würde die Linie beim vertikalen Strecken mitwachsen.
 */
function LaneConnectors({
  active,
  converge = false,
}: {
  active: number | null;
  converge?: boolean;
}) {
  const rows = [50, 150, 250];

  return (
    <svg
      viewBox="0 0 100 300"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="h-full w-full"
      fill="none"
    >
      {rows.map((y, index) => {
        const isActive = active === index;
        const isDimmed = active !== null && !isActive;

        const d = converge
          ? index === 1
            ? "M0,150 L100,150"
            : `M0,${y} C55,${y} 45,150 100,150`
          : `M0,${y} L100,${y}`;

        return (
          <path
            key={y}
            d={d}
            stroke={isActive ? "#D7352A" : "#8F3A1F"}
            strokeOpacity={isActive ? 0.85 : isDimmed ? 0.12 : 0.3}
            strokeWidth={isActive ? 2 : 1.5}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="transition-all duration-500"
          />
        );
      })}
    </svg>
  );
}

function StationLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-4 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/55">
      {children}
    </p>
  );
}

/**
 * Mobil: eine „Bühne" pro Ursache, die im horizontalen Snap-Karussell von
 * `KonzeptFlow` liegt. Vier Beats von oben nach unten – Ursache, ✕ Schule,
 * ✓ Lenguini, → Ergebnis – mit denselben Farbrollen wie die Desktop-Spalten
 * (Schule gedämpft/gestrichelt, Lenguini papierweiß mit Orange-Kante). Alle
 * Karten liegen als gleich hohe Flex-Kinder nebeneinander; `mt-auto` hält das
 * Ergebnis unten bündig, sodass es beim Durchwischen an Ort und Stelle bleibt.
 * Die drei Ergebnisse laufen zusätzlich – wie die Konvergenz-Spalte auf dem
 * Desktop – in der dunklen Karte unter dem Karussell zusammen.
 */
function KonzeptStage({
  lane,
  index,
  total,
}: {
  lane: KonzeptLane;
  index: number;
  total: number;
}) {
  const t = useT();

  return (
    <article className="flex shrink-0 basis-[85%] snap-start flex-col rounded-[1.5rem] border border-[#8F3A1F]/14 bg-[#FFFBF4] p-5 shadow-[0_18px_44px_rgba(86,34,18,0.10)] sm:basis-[24rem]">
      {/* Beat 1 – Ursache */}
      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/55">
        {t("Ursache", "Cause")} {index + 1}
        <span className="text-[#8F3A1F]/35"> / {total}</span>
      </p>
      <p className="mt-1.5 text-xl font-semibold tracking-[-0.03em] text-[#1C120C]">
        {t(lane.cause, lane.causeEn)}
      </p>
      <p className="mt-1.5 text-[0.9rem] leading-6 text-[#6B3B24]/85">
        {t(lane.causeDetail, lane.causeDetailEn)}
      </p>

      {/* Beat 2 – die eine Antwort: die Schule verschärft die Ursache */}
      <div className="mt-4 rounded-xl border border-dashed border-[#8F3A1F]/22 bg-[#F3EAE0] p-3.5">
        <p className="flex items-center gap-1.5 text-[0.56rem] font-semibold uppercase tracking-[0.18em] text-[#7A5B4C]/70">
          <span aria-hidden="true" className="text-[0.8rem] leading-none">✕</span>
          {t("In der Schule", "At school")}
        </p>
        <p className="mt-1.5 text-[0.9rem] font-semibold leading-snug tracking-[-0.02em] text-[#7A5B4C]">
          {t(lane.school, lane.schoolEn)}
        </p>
        <p className="mt-1 text-[0.78rem] leading-5 text-[#7A5B4C]/70">
          {t(lane.schoolDetail, lane.schoolDetailEn)}
        </p>
      </div>

      {/* Bruchstelle – dasselbe Wort wie im rotierten Desktop-Pill */}
      <p className="my-2 text-center text-[0.56rem] font-semibold uppercase tracking-[0.22em] text-[#C65220]">
        {t("stattdessen", "instead")}
      </p>

      {/* Beat 3 – die andere Antwort: der Lenguini-Ansatz */}
      <div className="relative overflow-hidden rounded-xl border border-[#F26A21]/22 bg-white py-3.5 pl-4 pr-3.5 shadow-[0_10px_24px_rgba(86,34,18,0.07)]">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-[#F26A21]" />
        <p className="flex items-center gap-1.5 text-[0.56rem] font-semibold uppercase tracking-[0.18em] text-[#F26A21]/80">
          <span aria-hidden="true" className="text-[0.8rem] leading-none">✓</span>
          {t("Bei Lenguini", "At Lenguini")}
        </p>
        <p className="mt-1.5 text-[0.9rem] font-semibold leading-snug tracking-[-0.02em] text-[#1C120C]">
          {t(lane.lenguini, lane.lenguiniEn)}
        </p>
        <p className="mt-1 text-[0.78rem] leading-5 text-[#6B3B24]">
          {t(lane.lenguiniDetail, lane.lenguiniDetailEn)}
        </p>
      </div>

      {/* Beat 4 – Endpunkt dieser Ursache */}
      <div className="mt-auto flex items-start gap-2.5 border-t border-[#8F3A1F]/12 pt-4">
        <span aria-hidden="true" className="mt-[0.15rem] text-base font-semibold text-[#C65220]">
          →
        </span>
        <div>
          <p className="text-[0.55rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/70">
            {t("Ergebnis", "Result")}
          </p>
          <p className="mt-0.5 text-[0.95rem] font-semibold leading-6 tracking-[-0.02em] text-[#1C120C]">
            {t(lane.result, lane.resultEn)}
          </p>
        </div>
      </div>
    </article>
  );
}

function KonzeptFlow() {
  const t = useT();
  const [active, setActive] = useState<number | null>(null);

  // isDimmed-Spalten verlieren zusätzlich zur Opacity ihre Farbe (`grayscale`):
  // Sättigung als Bedeutungsträger, nicht nur Deko – die verfolgte Bahn bleibt
  // vollfarbig, die anderen beiden fallen auf Grau zurück. Entspricht derselben
  // Lesart wie beim Hero (entsättigt = im Hintergrund, gesättigt = im Fokus).
  const laneState = (index: number) => ({
    isActive: active === index,
    isDimmed: active !== null && active !== index,
  });

  const hover = (index: number) => ({
    onMouseEnter: () => setActive(index),
    onMouseLeave: () => setActive(null),
  });

  // Mobil: welche Bühne (Ursache) im Snap-Karussell gerade vorne liegt –
  // steuert die Fortschrittspunkte. Der Index wird aus scrollLeft / Kartenraster
  // abgeleitet, damit Wischen und Punkt-Tippen dieselbe Quelle nutzen.
  const [activeStage, setActiveStage] = useState(0);
  const stageScrollerRef = useRef<HTMLDivElement>(null);

  const handleStageScroll = () => {
    const el = stageScrollerRef.current;
    if (!el || el.children.length < 2) return;
    const first = el.children[0] as HTMLElement;
    const second = el.children[1] as HTMLElement;
    const step = second.offsetLeft - first.offsetLeft;
    if (step <= 0) return;
    const index = Math.round(el.scrollLeft / step);
    setActiveStage(Math.max(0, Math.min(el.children.length - 1, index)));
  };

  const scrollToStage = (index: number) => {
    const el = stageScrollerRef.current;
    const target = el?.children[index] as HTMLElement | undefined;
    const first = el?.children[0] as HTMLElement | undefined;
    if (!el || !target || !first) return;
    el.scrollTo({ left: target.offsetLeft - first.offsetLeft, behavior: "smooth" });
  };

  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* Desktop: vier Stationen nebeneinander, drei Bahnen untereinander.  */}
      {/* ------------------------------------------------------------------ */}
      <div className="hidden lg:block">
        <div className="grid grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)_3.5rem_minmax(0,1.05fr)_4rem_minmax(0,0.95fr)] gap-x-0">
          <StationLabel>{t("Ausgangslage", "Starting point")}</StationLabel>
          <div />
          <StationLabel>{t("Schulische Praxis", "School practice")}</StationLabel>
          <div />
          <StationLabel>{t("Der Lenguini-Ansatz", "The Lenguini approach")}</StationLabel>
          <div />
          <StationLabel>{t("Ergebnis", "Result")}</StationLabel>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)_3.5rem_minmax(0,1.05fr)_4rem_minmax(0,0.95fr)] grid-rows-3">
          {/* Spalte 1 – Ursachen. Einziger echter Bedienpunkt: von hier aus
              lässt sich eine Bahn per Klick oder Tastatur festhalten. */}
          {konzeptLanes.map((lane, index) => {
            const { isActive, isDimmed } = laneState(index);
            return (
              <button
                key={lane.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActive(isActive ? null : index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                {...hover(index)}
                style={{ gridColumn: "1", gridRow: `${index + 1}` }}
                className={`my-2 flex flex-col justify-center rounded-2xl border p-5 text-left transition-all duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F26A21]/50 ${
                  isActive
                    ? "border-[#D7352A]/35 bg-[#FFFBF4] shadow-[0_18px_40px_rgba(86,34,18,0.12)]"
                    : "border-[#8F3A1F]/12 bg-[#FFFBF4]/80 shadow-[0_10px_26px_rgba(86,34,18,0.06)]"
                } ${isDimmed ? "opacity-45 grayscale" : "opacity-100"}`}
              >
                <p
                  className={`text-lg font-semibold tracking-[-0.03em] transition-colors duration-500 ${
                    isActive ? "text-[#D7352A]" : "text-[#1C120C]"
                  }`}
                >
                  {t(lane.cause, lane.causeEn)}
                </p>
                <p className="mt-2 text-sm leading-6 text-[#6B3B24]/85">
                  {t(lane.causeDetail, lane.causeDetailEn)}
                </p>
              </button>
            );
          })}

          <div style={{ gridColumn: "2", gridRow: "1 / span 3" }}>
            <LaneConnectors active={active} />
          </div>

          {/* Spalte 2 – schulische Praxis. Gedämpft, gestrichelt, ohne
              Schatten: die Station, an der das Problem bestehen bleibt. */}
          {konzeptLanes.map((lane, index) => {
            const { isActive, isDimmed } = laneState(index);
            return (
              <div
                key={lane.id}
                {...hover(index)}
                style={{ gridColumn: "3", gridRow: `${index + 1}` }}
                className={`my-2 flex flex-col justify-center rounded-2xl border border-dashed p-5 transition-all duration-500 ${
                  isActive
                    ? "border-[#8F3A1F]/30 bg-[#F0E4D6]"
                    : "border-[#8F3A1F]/16 bg-[#F3EAE0]"
                } ${isDimmed ? "opacity-40 grayscale" : "opacity-100"}`}
              >
                <p className="text-base font-semibold leading-snug tracking-[-0.025em] text-[#7A5B4C]">
                  {t(lane.school, lane.schoolEn)}
                </p>
                <p className="mt-2 text-sm leading-6 text-[#7A5B4C]/75">
                  {t(lane.schoolDetail, lane.schoolDetailEn)}
                </p>
              </div>
            );
          })}

          {/* Bruchstelle: ein Wort trägt die logische Beziehung zwischen den
              beiden Antworten – kein Pfeil kann das leisten. */}
          <div
            style={{ gridColumn: "4", gridRow: "1 / span 3" }}
            className="relative"
          >
            <LaneConnectors active={active} />
            <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap rounded-full bg-[#FFFBF4] px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-[#C65220] shadow-[0_6px_16px_rgba(86,34,18,0.10)]">
              {t("stattdessen", "instead")}
            </span>
          </div>

          {/* Spalte 3 – Lenguini. Papierweiß, Orange-Akzent, echte Tiefe. */}
          {konzeptLanes.map((lane, index) => {
            const { isActive, isDimmed } = laneState(index);
            return (
              <div
                key={lane.id}
                {...hover(index)}
                style={{ gridColumn: "5", gridRow: `${index + 1}` }}
                className={`relative my-2 flex flex-col justify-center overflow-hidden rounded-2xl border bg-white p-5 transition-all duration-500 will-change-transform motion-reduce:transition-none ${
                  isActive
                    ? "-translate-y-0.5 border-[#F26A21]/45 shadow-[0_26px_54px_rgba(86,34,18,0.16)]"
                    : "border-[#F26A21]/18 shadow-[0_14px_34px_rgba(86,34,18,0.08)]"
                } ${isDimmed ? "opacity-45 grayscale" : "opacity-100"}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-1 transition-all duration-500 ${
                    isActive ? "bg-[#F26A21]" : "bg-[#F26A21]/28"
                  }`}
                />
                <p className="pl-2 text-base font-semibold leading-snug tracking-[-0.025em] text-[#1C120C]">
                  {t(lane.lenguini, lane.lenguiniEn)}
                </p>
                <p className="mt-2 pl-2 text-sm leading-6 text-[#6B3B24]">
                  {t(lane.lenguiniDetail, lane.lenguiniDetailEn)}
                </p>
              </div>
            );
          })}

          <div style={{ gridColumn: "6", gridRow: "1 / span 3" }}>
            <LaneConnectors active={active} converge />
          </div>

          {/* Spalte 4 – Konvergenz. Dunkle Streifenkarte wie der Preisrechner:
              der Zielpunkt darf optisch am schwersten sein. */}
          <div
            style={{ gridColumn: "7", gridRow: "1 / span 3" }}
            className="relative my-2 overflow-hidden rounded-[1.75rem] border border-black/10 p-6 shadow-[0_30px_70px_rgba(20,16,13,0.24)]"
            aria-label={t("Ergebnisse", "Results")}
            role="group"
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  "repeating-linear-gradient(115deg, rgba(242,106,33,0.10) 0px, rgba(242,106,33,0.10) 10px, transparent 10px, transparent 34px), radial-gradient(140% 120% at 100% 100%, #F26A21 0%, #7A3410 26%, #14100D 60%), #0B0908",
              }}
            />
            <GrainOverlay opacity={0.06} blend="overlay" />

            <div className="relative flex h-full flex-col justify-center gap-4">
              {konzeptLanes.map((lane, index) => {
                const { isActive, isDimmed } = laneState(index);
                return (
                  <div
                    key={lane.id}
                    {...hover(index)}
                    className={`flex items-start gap-3 transition-all duration-500 ${
                      isDimmed ? "opacity-35 grayscale" : "opacity-100"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full transition-all duration-500 ${
                        isActive ? "scale-150 bg-[#F26A21]" : "bg-[#F0997B]/70"
                      }`}
                    />
                    <p
                      className={`text-base font-medium leading-6 tracking-[-0.02em] transition-colors duration-500 ${
                        isActive ? "text-white" : "text-white/78"
                      }`}
                    >
                      {t(lane.result, lane.resultEn)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Mobil: horizontales Snap-Karussell – eine „Bühne" pro Ursache      */}
      {/* (Ursache → ✕ Schule → ✓ Lenguini → → Ergebnis), plus die dunkle    */}
      {/* Sammelkarte, in der alle drei Wege zusammenlaufen. Statt der drei  */}
      {/* untereinander gestapelten Bahnen (~2,8 Screens) liegt jetzt jede   */}
      {/* Ursache auf einer eigenen Karte; die angeschnittene Folgekarte     */}
      {/* lädt zum Wischen ein.                                              */}
      {/* ------------------------------------------------------------------ */}
      <div className="lg:hidden">
        {/* Wisch-Hinweis + Fortschrittspunkte (Punkte sind zugleich Sprung-
            marken: Tippen scrollt die zugehörige Bühne nach vorn). */}
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-[#8F3A1F]/45">
            {t("Wische durch die drei Ursachen", "Swipe through the three causes")}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {konzeptLanes.map((lane, index) => (
              <button
                key={lane.id}
                type="button"
                onClick={() => scrollToStage(index)}
                aria-label={t(`Ursache ${index + 1} anzeigen`, `Show cause ${index + 1}`)}
                aria-current={activeStage === index}
                className="flex h-6 items-center px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F26A21]/50"
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    activeStage === index ? "w-5 bg-[#D7352A]" : "w-1.5 bg-[#8F3A1F]/25"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <div
          ref={stageScrollerRef}
          onScroll={handleStageScroll}
          aria-label={t("Die drei Ursachen", "The three causes")}
          className="-mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-6 px-6 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {konzeptLanes.map((lane, index) => (
            <KonzeptStage
              key={lane.id}
              lane={lane}
              index={index}
              total={konzeptLanes.length}
            />
          ))}
        </div>

        {/* Konvergenz: die drei Wege münden in dieselbe dunkle Karte */}
        <div className="mt-5 flex flex-col items-center">
          <span aria-hidden="true" className="h-5 w-px bg-[#8F3A1F]/25" />
          <p className="mt-2 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/55">
            {t("Ein Ergebnis", "One result")}
          </p>
        </div>

        {/* Konvergenz-Karte – identisch zur dunklen Spalte 4 auf dem Desktop */}
        <div
          className="relative mt-3 overflow-hidden rounded-[1.5rem] border border-black/10 p-5 shadow-[0_24px_56px_rgba(20,16,13,0.24)]"
          role="group"
          aria-label={t("Ergebnisse", "Results")}
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                "repeating-linear-gradient(115deg, rgba(242,106,33,0.10) 0px, rgba(242,106,33,0.10) 10px, transparent 10px, transparent 34px), radial-gradient(140% 120% at 100% 100%, #F26A21 0%, #7A3410 26%, #14100D 60%), #0B0908",
            }}
          />
          <GrainOverlay opacity={0.06} blend="overlay" />
          <div className="relative flex flex-col gap-3.5">
            {konzeptLanes.map((lane) => (
              <div key={lane.id} className="flex items-start gap-3">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F0997B]/70" />
                <p className="text-[0.95rem] font-medium leading-6 tracking-[-0.02em] text-white/85">
                  {t(lane.result, lane.resultEn)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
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
    title: "Deutsch-, Englisch- & Spanischlehrer",
    titleEn: "German, English & Spanish teacher",
    place: "Lenguini",
    placeEn: "Lenguini",
    icon: "work",
  },
];

// Léopold – gleichrangige Lehrkraft, gleiche Karten- und Timeline-Struktur wie
// Justus und Ana. Seine Timeline ist kürzer; die letzte Station – wie bei allen
// dreien – ist die Lenguini-Lehrstation, hier "Französischlehrer". Die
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
    title: "Französischlehrer",
    titleEn: "French teacher",
    place: "Lenguini",
    placeEn: "Lenguini",
    icon: "work",
  },
];

// Ana – dritte Lehrkraft (mittlere Karte), exakt dieselbe Karten- und
// Timeline-Struktur wie Justus und Léopold. Jede Timeline endet mit der
// Lenguini-Lehrstation, benannt nach den unterrichteten Sprachen; die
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
    title: "Englisch- & Spanischlehrerin",
    titleEn: "English & Spanish teacher",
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
// zwei Lehrkräfte nebeneinander.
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
  // Objekt-Ausrichtung des Bilds im Rahmen. Beide Karten teilen denselben
  // Rahmen (aspect 150/207), damit die Namenszeilen auf einer Höhe stehen.
  // leopold-portrait.png ist genau auf dieses Format zugeschnitten (ohne die
  // Haare seitlich zu beschneiden) und füllt ihn per `object-cover`; Justus'
  // hochformatigere Aufnahme wird per `object-contain` eingepasst – dadurch
  // sind beide Köpfe gleich groß (je ~69 % der Rahmenhöhe), links/rechts von
  // Justus bleibt ein schmaler Rand.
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
      const base = 34 + Math.random() * 40;
      const pause = /\s/.test(justTyped) ? 70 : /[.,–—!?]/.test(justTyped) ? 150 : 0;
      scheduleNext(base + pause);
    }

    scheduleNext(300);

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

export default function Home() {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [heroMounted, setHeroMounted] = useState(false);
  const [heroTypingDone, setHeroTypingDone] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const t = useT();

  // Ein Technik-Zustand für ConceptOrbit UND LenguiniBrain: beide zeigten
  // vorher unabhängig voneinander dieselben drei Techniken, mit zwei
  // getrennten Auswahl-UIs, die nie voneinander wussten. Jetzt treibt jede
  // Interaktion in einer der beiden Komponenten auch die andere – wer die
  // Karte in der Active-Recall-Demo flippt, sieht ohne weiteren Klick auch
  // das Gehirn reagieren.
  const [brainTechnique, setBrainTechnique] = useState<ConceptId>("situiert");
  const [brainPulse, setBrainPulse] = useState<{ region: BrainRegionId; key: number } | null>(
    null,
  );

  // `key: Date.now()` statt eines reinen Region-Strings, damit zwei
  // aufeinanderfolgende Pulse derselben Region (z. B. zweimal "Nochmal"
  // hintereinander bewertet) jeweils einen neuen Effekt-Durchlauf in
  // LenguiniBrain auslösen, statt wegen identischen States ignoriert zu werden.
  // `useCallback` hält die Funktionsidentität über Re-Renders von `Home`
  // hinweg stabil (z. B. wenn `bookingOpen` wechselt) – sonst würden die
  // `useEffect`s in den Feynman-/Situiert-Demos, die `onPulse` in ihrer
  // Dependency-Liste führen, bei jedem unabhängigen Re-Render erneut
  // auslösen und ihre Puls-Kaskade grundlos wiederholen.
  const pulseBrain = useCallback((region: BrainRegionId) => {
    setBrainPulse({ region, key: Date.now() });
  }, []);

  // Kicker-Zeile blendet sofort nach dem Mount ein (Übergang statt Sprung),
  // die H1 tippt sich parallel, Absatz + CTAs folgen erst wenn sie fertig ist.
  useEffect(() => {
    const rafId = requestAnimationFrame(() => setHeroMounted(true));
    // Sicherheitsnetz: falls der Tipp-Effekt aus irgendeinem Grund nie
    // `onDone` feuert, bleiben Absatz/CTAs nicht dauerhaft unsichtbar.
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
  // beide bei der nächsten Sektion-Umbenennung (siehe "Beispielstunde")
  // leicht auseinander.
  const navLinks: Array<[string, string]> = [
    ["#warum", t("Konzept", "Concept")],
    ["#konzept", t("Lerntechniken", "Learning techniques")],
    ["#sprachen", t("Lernwelten", "Learning worlds")],
    ["#beispielstunde", t("Beispielstunde", "Example lesson")],
    ["#konditionen", t("Konditionen", "Pricing")],
    ["#kontakt", t("Kontakt", "Contact")],
  ];

  return (
    <main id="top" className="relative min-h-screen bg-[#EFE0CC] text-[#1C120C]">
      <GrainOverlay />
      <BookingModal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} />

      <section className="relative min-h-screen overflow-hidden bg-[#F26A21]">
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#FFF9F1_0%,#FBE9D6_38%,#F6A160_72%,#F26A21_100%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_8%,rgba(255,255,255,0.92)_0%,transparent_42%),radial-gradient(circle_at_76%_66%,rgba(255,255,255,0.14)_0%,transparent_48%)]" />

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
            </nav>
          </div>
        )}

        <div className="relative z-10 mx-auto max-w-7xl px-6 py-16 lg:py-20">
          <div className="relative z-20 max-w-[610px]">
            <RevealIn show={heroMounted}>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C65220]/82 sm:text-sm">
                {t("Wissenschaftlich. Innovativ. Wirksam.", "Science-based. Innovative. Effective.")}
              </p>
            </RevealIn>

            <TypewriterHeadline
              key={t("Wissenschaftlich fundierte Sprachbildung", "Language education, grounded in science")}
              text={t("Wissenschaftlich fundierte Sprachbildung", "Language education, grounded in science")}
              onDone={() => setHeroTypingDone(true)}
              className="mt-7 max-w-[610px] font-serif text-[2.15rem] font-medium leading-[1.02] tracking-[-0.045em] text-[#24150F] sm:text-6xl sm:leading-[0.96] lg:text-7xl"
            />

            <RevealIn show={heroTypingDone}>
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

            <RevealIn show={heroTypingDone} delayMs={150}>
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

          <RevealIn show={heroTypingDone} delayMs={300}>
            <div className="relative z-10 mt-14 lg:mt-16">
              <NeuroHeroVisual />
            </div>
          </RevealIn>
        </div>
      </section>

      {/* Reine Übergangs-Deko – der Bar-Container direkt darunter ist ein
          eigenes, direktes Kind von <main>, NICHT hier verschachtelt: eine
          `sticky`-Positionierung bleibt nur innerhalb der Höhe ihres
          direkten Elternelements "kleben". Genestet in dieser knappen
          Übergangs-Section (nur ~100px hoch) würde die Bar sofort wieder
          mitscrollen, statt für den Rest der Seite fixiert zu bleiben. */}
      <section
        aria-hidden="true"
        className="relative isolate -mt-px h-16 overflow-hidden bg-[#EFE0CC] sm:h-20 lg:h-24"
      >
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#F26A21_0%,#F7A968_46%,#EFE0CC_100%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_24%,rgba(255,255,255,0.16)_0%,transparent_42%),radial-gradient(ellipse_at_82%_58%,rgba(255,255,255,0.18)_0%,transparent_44%)]" />
      </section>

      <LearningSequenceBar />

      <section
        id="warum"
        className="relative -mt-px overflow-hidden bg-[#EFE0CC] px-6 pb-20 pt-16 text-[#1C120C] sm:pb-28 sm:pt-28 lg:pt-32"
      >
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#EFE0CC_0%,#FBF3E7_46%,#EFE0CC_100%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_16%,rgba(255,255,255,0.55)_0%,transparent_42%),radial-gradient(circle_at_88%_78%,rgba(242,106,33,0.07)_0%,transparent_38%)]" />

        <div className="relative mx-auto max-w-7xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/60">
            {t("Warum Lenguini", "Why Lenguini")}
          </p>

          <h2 className="mt-6 max-w-4xl text-[1.9rem] font-semibold leading-[1.05] tracking-[-0.045em] text-[#1C120C] sm:text-5xl sm:leading-[0.98] lg:text-6xl">
            {t("Drei Ursachen. Zwei Antworten.", "Three causes. Two answers.")}{" "}
            <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">
              {t("Ein Ergebnis.", "One result.")}
            </span>
          </h2>

          <p className="mt-7 max-w-2xl text-lg leading-8 text-[#6B3B24]">
            {t(
              "Hinter fast jeder Lernblockade stehen dieselben drei Ursachen. Entscheidend ist nicht, sie zu benennen – sondern was darauf folgt.",
              "Almost every learning block comes down to the same three causes. Naming them isn't what matters — what follows is.",
            )}
          </p>

          <p className="mt-4 hidden max-w-2xl text-sm leading-6 text-[#3A1D12]/55 lg:block">
            {t(
              "Eine Ursache anklicken, um ihren Weg bis zum Ergebnis zu verfolgen.",
              "Click a cause to trace its path through to the result.",
            )}
          </p>

          <div className="mt-10 sm:mt-14">
            <KonzeptFlow />
          </div>
        </div>
      </section>

      <section
        id="konzept"
        className="relative -mt-px overflow-hidden bg-[#EFE0CC] px-6 pb-14 pt-14 text-[#1C120C] sm:pb-24 sm:pt-24 lg:pb-32 lg:pt-28"
      >
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#EFE0CC_0%,#F9C89A_52%,#EFE0CC_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_12%,rgba(255,255,255,0.6)_0%,transparent_44%),radial-gradient(circle_at_76%_68%,rgba(198,82,32,0.16)_0%,transparent_48%)]" />
        <div className="relative mx-auto max-w-7xl">
          <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:items-center lg:gap-16">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#F26A21]/65">
                {t("Konzept", "Concept")}
              </p>

              <h2 className="mt-6 max-w-4xl text-[2rem] font-semibold leading-[1.03] tracking-[-0.04em] text-[#1C120C] sm:text-6xl sm:leading-[0.95]">
                {t(
                  "Individuelle Lernstrategie statt zufälliger Nachhilfe.",
                  "An individual learning strategy instead of random tutoring.",
                )}
              </h2>

              <div className="mt-10 inline-flex rounded-2xl border border-[#F26A21]/16 bg-white px-5 py-3 text-sm font-semibold text-[#8F3A1F] shadow-[0_18px_44px_rgba(239,65,53,0.10)]">
                {t("Science-based learning strategies", "Science-based learning strategies")}
              </div>
            </div>

            <ConceptOrbit
              active={brainTechnique}
              onActiveChange={setBrainTechnique}
              onPulse={pulseBrain}
            />
          </div>

          {/* Neurowissenschaftliche Einordnung: von den drei Techniken zum
              vollständigen Neuroplastizitäts-Modell. Zentriert statt
              linksbündig, und bewusst knapper als die Sektion oben – das
              Modell selbst trägt hier den Raum. */}
          <div className="mt-8 border-t border-[#8F3A1F]/12 pt-6 sm:mt-12 sm:pt-8">
            <div className="mx-auto max-w-xl text-center">
              <h3 className="text-3xl font-semibold leading-[0.98] tracking-[-0.045em] text-[#1C120C] sm:text-4xl">
                Lenguini&apos;s{" "}
                <span className="bg-gradient-to-r from-[#D92F16] via-[#D7352A] to-[#F26A21] bg-clip-text text-transparent">
                  Brain
                </span>
              </h3>

              <p className="mt-3 text-base leading-7 text-[#6B3B24]">
                {t(
                  "Manche Gewohnheiten stärken die Verbindungen im Gehirn, andere schwächen sie. Einen Faktor anklicken und sehen, welches Areal reagiert.",
                  "Some habits strengthen the brain's connections, others weaken them. Click a factor to see which region responds.",
                )}
              </p>
            </div>

            <div className="mt-6">
              <NeuroplasticityModel technique={brainTechnique} pulse={brainPulse} />
            </div>
          </div>
        </div>
      </section>

      <section
  id="sprachen"
  className="relative -mt-px overflow-hidden bg-[#F7F3EA] px-6 pb-20 pt-16 sm:pb-32 sm:pt-32 lg:pt-44"
>
  <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#EFE0CC_0%,#F6A160_48%,#F7F3EA_100%)]" />

  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_10%,rgba(255,255,255,0.32)_0%,transparent_38%),radial-gradient(circle_at_20%_70%,rgba(198,82,32,0.14)_0%,transparent_42%)]" />

  <div className="relative mx-auto max-w-7xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/60">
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
            priority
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
            priority
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 bottom-[61%] z-20 h-auto w-[62px] -translate-x-[54%] drop-shadow-[0_8px_12px_rgba(42,26,18,0.12)] transition duration-500 md:w-[95px] lg:w-[120px]"
          />
        </span>
        {t("en.", " worlds.")}
      </span>
    </h2>

    <div className="mt-9 max-w-xl">
  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C65220]/70">
    {t("Individuelle Förderung", "Individual support")}
  </p>

  <p className="mt-3 text-2xl font-medium leading-tight tracking-[-0.035em] text-[#1C120C] md:text-3xl">
    {t("Auf jeden Lernenden individuell abgestimmt.", "Tailored individually to every learner.")}
  </p>

  <div className="mt-5 h-px w-24 bg-gradient-to-r from-[#C65220]/55 to-transparent" />
</div>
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

      <section
        id="beispielstunde"
        className="relative -mt-px overflow-hidden bg-[#F7F3EA] px-6 pb-20 pt-16 sm:pb-32 sm:pt-24"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_16%_18%,rgba(255,255,255,0.5)_0%,transparent_40%),radial-gradient(circle_at_86%_78%,rgba(242,106,33,0.09)_0%,transparent_42%)]" />

        <div className="relative mx-auto max-w-6xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/60">
            {t("Exemplarische Stunde", "Example lesson")}
          </p>

          <h2 className="mt-6 max-w-3xl text-[1.9rem] font-semibold leading-[1.05] tracking-[-0.045em] text-[#1C120C] sm:text-5xl sm:leading-[0.98]">
            {t("So klingt eine echte Stunde.", "This is what a real lesson sounds like.")}
          </h2>

          <p className="mt-7 max-w-2xl text-lg leading-8 text-[#6B3B24]">
            {t(
              "Drei echte Themen, dieselben drei Lernmethoden: Wähle eine Sprache und probiere Active Recall, Feynman-Technik und Situiertes Lernen direkt an einem echten Unterrichtsinhalt aus.",
              "Three real subjects, the same three learning methods: pick a language and try Active Recall, the Feynman Technique, and Situated Learning directly on real lesson content.",
            )}
          </p>

          <ExampleLessonShowcase onBook={() => setBookingOpen(true)} />
          <LessonBuilder />
        </div>
      </section>

      <section
  id="konditionen"
  className="relative -mt-px overflow-hidden bg-[#EFE0CC] px-6 pb-20 pt-16 sm:pb-32 sm:pt-32 lg:pt-44"
>
  <div className="absolute inset-0 bg-[linear-gradient(180deg,#F7F3EA_0%,#FBF3E7_50%,#EFE0CC_100%)]" />

  <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(255,255,255,0.62)_0%,transparent_40%),radial-gradient(circle_at_84%_82%,rgba(242,106,33,0.08)_0%,transparent_38%)]" />

        <div className="relative mx-auto max-w-7xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#F26A21]/70">
            {t("Transparente Konditionen", "Transparent terms")}
          </p>

          <h2 className="mt-6 max-w-4xl text-[2rem] font-semibold leading-[1.03] tracking-[-0.04em] text-[#1C120C] sm:text-6xl sm:leading-[0.95]">
            {t("Klare Konditionen. Ohne Kleingedrucktes.", "Clear terms. No fine print.")}
          </h2>

          <p className="mt-8 max-w-2xl text-xl leading-9 text-[#6B3B24]">
            {t(
              "Dauer und Frequenz wählen – der Preis rechnet live mit, ganz ohne versteckte Staffelungen.",
              "Choose duration and frequency — the price updates live, with no hidden tiers.",
            )}
          </p>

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

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              t("Planbar", "Predictable"),
              t("Transparent", "Transparent"),
              t("Fortschrittsorientiert", "Progress-focused"),
            ].map((item) => (
              <div
                key={item}
                className="rounded-2xl border border-black/10 bg-white/60 px-4 py-3 text-center text-sm font-semibold text-[#8F3A1F] shadow-[0_12px_26px_rgba(80,45,24,0.07)]"
              >
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="kontakt"
        className="relative -mt-px overflow-hidden bg-[#EFE0CC] px-6 py-20 sm:py-28"
      >
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#EFE0CC_0%,#FBF3E7_55%,#FFF9F1_100%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_10%,rgba(255,255,255,0.52),transparent_38%),radial-gradient(circle_at_84%_82%,rgba(242,106,33,0.07),transparent_34%)]" />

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

            <p className="mt-6 text-lg leading-8 text-[#1C120C]/65">
              {t(
                "Starte mit einem kostenlosen 25-minütigen Kennenlernen und einer ersten Einschätzung des Lernstands.",
                "Start with a free 25-minute get-to-know-you call and a first assessment of your level.",
              )}
            </p>

            <p className="mt-2 text-sm text-[#3A1D12]/55">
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

          {/* Drei gleichrangige Lehrkräfte statt „Tutor + Team": identische
              Karten für Justus, Ana und Léopold, nebeneinander (ab lg im
              3er-Grid, Ana mittig). Jede Timeline endet gleich – der
              Lenguini-Lehrstation seit 2026, benannt nach den unterrichteten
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
                photo="/justus-portrait.png"
                frameClass="aspect-[150/207]"
                imageClass="object-contain object-bottom"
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

      <Footer />
    </main>
  );
}
