"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Footer } from "@/components/Footer";
import { ErklaerVideos } from "@/components/institutionen/ErklaerVideos";
import { Fliessschema } from "@/components/institutionen/Fliessschema";
import { Fragen } from "@/components/institutionen/Fragen";
import { GrainOverlay } from "@/components/GrainOverlay";
import { RoomsHeading } from "@/components/RoomsHeading";
import { SiteHeader } from "@/components/SiteHeader";
import { useLocale, useT } from "@/lib/i18n";

const KNOPF =
  "inline-flex h-12 items-center justify-center whitespace-nowrap rounded-[2px] bg-[#B8400E] px-6 text-[0.98rem] font-semibold text-white transition-colors duration-200 hover:bg-[#8F2F08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8400E] disabled:cursor-wait disabled:opacity-70";

/**
 * „Für Lehrkräfte“: zwei Seiten zum Ausprobieren – die der Lehrkraft (eigener Test-Server) und die der
 * Lernenden. Der Test-Server läuft im Browser (lib/schule/demo); freigeschaltet ist das Politik-Bankett.
 * Darüber das Fließschema mit Bildausschnitten (Fliessschema), darunter Erklärvideos und häufige Fragen.
 */
export function InstitutionenPage() {
  const t = useT();
  const { locale } = useLocale();
  const router = useRouter();
  const [vorhanden, setVorhanden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState(false);

  useEffect(() => {
    let alive = true;
    void import("@/lib/schule/demo/server")
      .then((m) => m.testServerVorhanden())
      .then((x) => alive && setVorhanden(x))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const lernende = async () => {
    setBusy(true);
    setFehler(false);
    try {
      const { probeauftrag } = await import("@/lib/schule/demo/server");
      router.push(`/a/${await probeauftrag()}`);
    } catch {
      setBusy(false);
      setFehler(true);
    }
  };

  return (
    <main id="top" className="relative min-h-screen overflow-x-clip bg-[#F4ECE0] text-[#1C120C]">
      <GrainOverlay />
      <SiteHeader view="institutionen" />

      <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-14 sm:pb-28 sm:pt-20 lg:pt-24">
        <RoomsHeading as="h1" sub={t("für Ihren Sprachunterricht", "for your language classes")} />
        <p className="mt-6 max-w-2xl text-base leading-7 text-[#6B3B24] sm:text-lg sm:leading-8">
          {t("Erstellen Sie Ihren eigenen Test-Server und probieren Sie beide Seiten aus: als Lehrkraft und als Lernende.", "Create your own test server and try both sides: as a teacher and as a learner.")}
        </p>

        <Fliessschema />

        <h2 className="mt-14 border-t border-[#8F3A1F]/16 pt-10 text-2xl font-semibold leading-tight tracking-[-0.03em] sm:mt-20 sm:pt-14 sm:text-3xl">{t("Ausprobieren!", "Try it out!")}</h2>

        {/* zwei Spalten, Zeilen gemeinsam (subgrid): Überschrift, Text und Knopf stehen auf einer Höhe */}
        <div className="mt-8 grid gap-14 sm:mt-10 md:grid-cols-2 md:grid-rows-[auto_auto_auto] md:gap-x-10 md:gap-y-0 lg:gap-x-14">
          <section className="flex flex-col items-start md:row-span-3 md:grid md:grid-rows-subgrid">
            <h3 className="text-xl font-semibold leading-tight tracking-[-0.02em] sm:text-2xl">{t("Lehrkräfte-Seite", "Teacher side")}</h3>
            <p className="mt-3 max-w-xl text-base leading-7 text-[#6B3B24] sm:text-lg sm:leading-8">
              {t(
                "Auftrag im Politik-Bankett anlegen, Projekte aus dem Aufgabenpool wählen, Material ins Bücherregal stellen, per QR-Code teilen und Abgaben zurückmelden.",
                "Create an assignment in the Political banquet, choose projects from the task pool, put material on the bookshelf, share it by QR code and give feedback on submissions.",
              )}
            </p>
            <div className="mt-6">
              <Link href="/lehrkraft" className={KNOPF}>
                {vorhanden ? t("Test-Server öffnen", "Open test server") : t("Test-Server erstellen", "Create test server")}
              </Link>
            </div>
          </section>

          <section className="flex flex-col items-start md:row-span-3 md:grid md:grid-rows-subgrid">
            <h3 className="text-xl font-semibold leading-tight tracking-[-0.02em] sm:text-2xl">{t("Lernenden-Seite", "Learner side")}</h3>
            <p className="mt-3 max-w-xl text-base leading-7 text-[#6B3B24] sm:text-lg sm:leading-8">
              {t(
                "Ohne Konto beitreten, sich im Raum bewegen, Projekte in der Zielsprache bearbeiten, abgeben und die Rückmeldung lesen.",
                "Join without an account, move through the room, work on projects in the target language, hand them in and read the feedback.",
              )}
            </p>
            <div className="mt-6">
              <button type="button" onClick={() => void lernende()} disabled={busy} className={KNOPF}>
                {busy ? t("Einen Moment …", "One moment …") : t("Lernenden-Seite ausprobieren", "Try the learner side")}
              </button>
              {fehler && (
                <p role="alert" className="mt-3 max-w-md text-sm leading-6 text-[#A3360F]">
                  {t(
                    "Ihr Browser erlaubt hier keinen Speicher, etwa in einem privaten Fenster. Bitte öffnen Sie die Seite in einem normalen Fenster.",
                    "Your browser does not allow storage here, for example in a private window. Please open the page in a normal window.",
                  )}
                </p>
              )}
            </div>
          </section>
        </div>

        <ErklaerVideos />
        <Fragen />

        <p className="mt-14 max-w-3xl border-t border-[#8F3A1F]/16 pt-6 text-sm leading-6 text-[#6B3B24]/85 sm:mt-20">
          {t(
            "Testserver laufen ausschließlich in Ihrem Browser und werden nicht übertragen.",
            "Test servers run only in your browser and are not transmitted.",
          )}
          {locale !== "de" && ` ${t("Die Oberfläche des Test-Servers ist auf Deutsch; die Räume sprechen die gewählte Zielsprache.", "The test server’s interface is in German; the rooms speak the chosen target language.")}`}
        </p>
      </div>

      <Footer />
    </main>
  );
}

