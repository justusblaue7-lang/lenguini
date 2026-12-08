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
function HomeButton({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <Link
      href="/"
      className={`inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-[#1C120C] px-8 py-4 text-lg font-semibold text-white shadow-[0_14px_34px_rgba(58,30,18,0.28)] transition hover:bg-[#3A2216] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1C120C] max-sm:w-full sm:text-xl ${className}`}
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
  const accentColor = meta.accent.via;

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
          style={{
            backgroundImage: `linear-gradient(180deg, #FFFCF7 0%, #FDF0DE 22%, #FBE0C2 42%, #F8CBA0 62%, #F5A05C 80%, #F26A21 100%)`,
          }}
        />
        <GrainOverlay opacity={0.05} />
        <div className="relative mx-auto max-w-4xl">
          <div className="mb-10 sm:mb-12">
            <HomeButton />
          </div>
          <span
            className="inline-block rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-white shadow-md"
            style={{ backgroundImage: `linear-gradient(120deg, ${meta.accent.from}, ${meta.accent.via}, ${meta.accent.to})` }}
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
              className="rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ backgroundColor: accentColor }}
            >
              {t("Lernwelt erkunden", "Explore learning world")}
            </a>
            <Link
              href="/#kontakt"
              className="rounded-full border border-black/10 bg-white/70 px-5 py-2.5 text-sm font-semibold text-[#1C120C] backdrop-blur-xl transition hover:border-black/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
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
        style={{ backgroundImage: `linear-gradient(180deg, #F26A21 0%, #F7EFE2 18%, #FFFCF7 40%)` }}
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
        <div className="relative mx-auto max-w-3xl overflow-visible rounded-[2.5rem] border border-white/70 bg-white/60 p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl sm:p-12">
          <div className="pointer-events-none absolute -top-16 right-6 hidden h-24 w-24 sm:block">
            <Image
              src={meta.heroImage}
              alt=""
              fill
              sizes={fluid(96)}
              className="object-contain drop-shadow-[0_18px_30px_rgba(80,45,24,0.16)]"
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
            className="mt-6 inline-block rounded-full px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-base"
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
