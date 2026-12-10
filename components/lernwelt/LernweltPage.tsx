"use client";

import Image from "next/image";
import Link from "next/link";
import { GrainOverlay } from "../GrainOverlay";
import { Footer } from "../Footer";
import { getLernwelt, lernweltList, type LangKey } from "../../lib/lernwelten-data";
import { LERNWELT_META_EN, useT } from "../../lib/i18n";
import { CultureSection } from "./CultureSection";
import { PlacementTest } from "./PlacementTest";
import { TennisTypingGame } from "./TennisTypingGame";
import { WorldNav } from "./WorldNav";
import { fluid } from "@/lib/fluid";

/** Großer Weg zurück zur Hauptseite: oben in der Lernwelt und noch einmal am Ende */
/** relative Helligkeit einer Hex-Farbe (0 … 1) */
function luminance(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function HomeButton({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <Link
      href="/"
      className={`inline-flex min-h-14 items-center justify-center gap-3 rounded-[2px] bg-[#1C120C] px-8 py-4 text-lg font-semibold text-white  transition hover:bg-[#3A2216] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1C120C] max-sm:w-full sm:text-xl ${className}`}
    >
      <span aria-hidden="true">←</span>
      {t("Zur Hauptseite", "Back to the main page")}
    </Link>
  );
}

interface LernweltPageProps {
  lang: LangKey;
}

export function LernweltPage({ lang }: LernweltPageProps) {
  const t = useT();
  const content = getLernwelt(lang);
  const { meta } = content;
  const metaEn = LERNWELT_META_EN[lang];
  // Knöpfe tragen weiße Schrift: ist die mittlere Flaggenfarbe zu hell (Frankreich: Weiß, Spanien: Gelb),
  // nimmt die Seite die kräftige erste Farbe
  const accentColor = luminance(meta.accent.via) > 0.5 ? meta.accent.from : meta.accent.via;

  const SECTIONS = [
    { id: "kultur", label: t("Kultur", "Culture") },
    { id: "einstufung", label: t("Einstufungstest", "Placement test") },
    { id: "spiel", label: t("Tennis-Spiel", "Tennis game") },
  ];

  return (
    <main className="relative overflow-hidden bg-[#FFFCF7]">
      {/* Hero */}
      <section className="relative overflow-hidden px-6 pb-16 pt-8 sm:pt-10">
        <div
          className="absolute inset-0"
          style={{ backgroundColor: "#F4ECE0" }}
        />
        <GrainOverlay opacity={0.05} />
        <div className="relative mx-auto max-w-4xl">
          <div className="mb-10 sm:mb-12">
            <HomeButton />
          </div>
          <span
            className="inline-block rounded-[2px] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-white"
            style={{ backgroundColor: accentColor }}
          >
            {t(meta.heroKicker, metaEn.heroKicker)}
          </span>
          <h1 className="mt-5 font-serif text-4xl leading-[1.05] text-[#1C120C] sm:text-6xl">
            {t(meta.name, metaEn.name)}
          </h1>
          <p className="mt-3 max-w-xl text-base text-[#6B3B24] sm:text-lg">
            {t(meta.subtitle, metaEn.subtitle)}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#kultur"
              className="rounded-[2px] px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ backgroundColor: accentColor }}
            >
              {t("Lernwelt erkunden", "Explore learning world")}
            </a>
            <Link
              href="/#kontakt"
              className="rounded-[2px] border border-black/10 bg-white/70 px-5 py-2.5 text-sm font-semibold text-[#1C120C] transition hover:border-black/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("Kostenloses Erstgespräch", "Free intro call")}
            </Link>
          </div>
        </div>

        <div className="pointer-events-none absolute -right-4 bottom-0 h-40 w-40 sm:-right-6 sm:h-56 sm:w-56 md:h-64 md:w-64">
          <div className="relative h-full w-full" style={{ position: "relative" }}>
            <Image
              src={meta.heroImage}
              alt={t(`Lenguini in der Lernwelt ${meta.name}`, `Lenguini in the ${metaEn.name} learning world`)}
              fill
              sizes={fluid(256)}
              className="object-contain"
            />
          </div>
        </div>
      </section>

      {/* Navigation */}
      <div className="relative bg-[#F26A21] pb-6 pt-4">
        <WorldNav currentLang={lang} accentColor={accentColor} sections={SECTIONS} languages={lernweltList.map((c) => c.meta)} />
      </div>

      {/* Inhalt */}
      <section
        className="relative px-6 py-16 sm:py-20"
        style={{ backgroundColor: "#FBF7F0", borderTop: "1px solid rgba(28,18,12,0.1)" }}
      >
        <div className="relative mx-auto grid max-w-5xl gap-16">
          <div id="kultur" className="scroll-mt-28">
            <CultureSection
              regions={content.regions}
              accentColor={accentColor}
              languageKey={content.meta.key}
            />
          </div>

          <div id="einstufung" className="scroll-mt-28">
            <PlacementTest lang={lang} accentColor={accentColor} />
          </div>

          <div id="spiel" className="scroll-mt-28">
            {/* Tennis-Illustration: alle vier Sprachwelten im selben Bild
                (Wortkarten + Bälle in den jeweiligen Landesfarben) – ein
                visueller Auftakt vor dem Spiel, keine reine Dekoration
                daneben. Die PNG bringt bereits einen weichen Alpha-Verlauf
                an den Rändern mit (siehe Datei), löst sich also von selbst
                in den Cremehintergrund der Sektion auf – kein zusätzlicher
                Rahmen oder Kartenhintergrund nötig. Der negative Abstand
                darunter zieht das Spiel dichter heran, weil das Bild selbst
                schon einen ausgeblendeten Rand mitbringt.  */}
            <div className="relative mx-auto aspect-[3/2] w-full max-w-2xl">
              <Image
                src="/tennis lw1.png"
                alt={t(
                  "Lenguini beim Tennis gegen sich selbst – mit Vokabelkarten in allen vier Sprachen",
                  "Lenguini playing tennis against himself – with vocab cards in all four languages",
                )}
                fill
                sizes={fluid(640)}
                className="object-contain"
              />
            </div>
            <div className="-mt-8 sm:-mt-14">
              <TennisTypingGame lang={lang} accentColor={accentColor} />
            </div>
          </div>
        </div>
      </section>

      {/* Abschluss-CTA */}
      <section className="relative overflow-hidden bg-[#FFFCF7] px-6 py-20">
        <div className="relative mx-auto max-w-3xl overflow-visible rounded-[3px] border border-white/70 bg-white/60 p-8 text-center  sm:p-12">
          <div className="pointer-events-none absolute -top-16 right-6 hidden h-24 w-24 sm:block">
            <Image
              src={meta.heroImage}
              alt=""
              fill
              sizes={fluid(96)}
              className="object-contain"
            />
          </div>
          <h2 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">
            {t(
              `Bereit, dein ${meta.name} auf ein neues Level zu bringen?`,
              `Ready to take your ${metaEn.name} to the next level?`,
            )}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#6B3B24] sm:text-base">
            {t(
              "Im kostenlosen Erstgespräch klären wir dein Lernziel und deine passende Lernstrategie.",
              "In the free intro call, we'll clarify your learning goal and find the right strategy for you.",
            )}
          </p>
          <Link
            href="/#kontakt"
            className="mt-6 inline-block rounded-[2px] px-6 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-base"
            style={{ backgroundColor: accentColor }}
          >
            {t("Kostenloses Erstgespräch buchen", "Book your free intro call")}
          </Link>
        </div>
        <div className="relative mt-10 text-center">
          <HomeButton />
        </div>
      </section>

      <Footer />
    </main>
  );
}
