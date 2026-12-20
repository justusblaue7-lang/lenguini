"use client";

import { Footer } from "@/components/Footer";
import { GrainOverlay } from "@/components/GrainOverlay";
import { SiteHeader } from "@/components/SiteHeader";
import { useT } from "@/lib/i18n";

/**
 * „Für Bildungsinstitutionen“: Kernüberschrift und der Ablauf in vier Schritten. Zu jedem Schritt
 * kommt eine Bildschirmaufnahme mit Ton; bis dahin hält ein Platzhalter (16:9) ihren Platz.
 */
export function InstitutionenPage() {
  const t = useT();
  const steps = [
    {
      title: t("Auftrag anlegen", "Create an assignment"),
      text: t(
        "Sie wählen einen Raum, legen eigene Aufgaben an die Gegenstände und stellen Ihr Material ins Bücherregal.",
        "You choose a room, attach your own tasks to its objects and place your material on the bookshelf.",
      ),
    },
    {
      title: t("Per QR-Code teilen", "Share by QR code"),
      text: t(
        "Ihre Lerngruppe öffnet den Auftrag per QR-Code oder Link, ohne Konto und ohne E‑Mail‑Adresse.",
        "Your learners open the assignment by QR code or link, with no account and no email address.",
      ),
    },
    {
      title: t("Im Raum arbeiten", "Work in the room"),
      text: t(
        "Die Lernenden bewegen sich durch den Raum, bearbeiten Ihre Aufgaben in der Zielsprache und geben sie dort ab.",
        "Learners move through the room, work on your tasks in the target language and hand them in there.",
      ),
    },
    {
      title: t("Rückmeldung geben", "Give feedback"),
      text: t(
        "Sie lesen die Abgaben und schreiben eine Rückmeldung, die direkt im Raum erscheint.",
        "You read the submissions and write feedback that appears right in the room.",
      ),
    },
  ];

  return (
    <main id="top" className="relative min-h-screen overflow-x-clip bg-[#F4ECE0] text-[#1C120C]">
      <GrainOverlay />
      <SiteHeader view="institutionen" />

      <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-14 sm:pb-28 sm:pt-20 lg:pt-24">
        <h1 className="max-w-5xl font-semibold tracking-[-0.04em]">
          <span className="block pb-[0.14em] text-[2.4rem] leading-[1.02] text-[#D9381E] sm:text-6xl lg:text-7xl">Lenguini Situation Rooms</span>
          <span className="-mt-[0.1em] block text-[1.5rem] leading-[1.1] sm:text-3xl lg:text-[2.6rem]">
            {t("für Ihren Sprachunterricht", "for your language classes")}
          </span>
        </h1>

        <ol className="mt-14 sm:mt-20">
          {steps.map(({ title, text }, i) => (
            <li key={i} className="grid gap-6 border-t border-[#8F3A1F]/16 py-10 sm:py-14 md:grid-cols-[5fr_7fr] md:gap-8 lg:gap-14">
              <div className="flex gap-5 sm:gap-7">
                <span aria-hidden="true" className="w-8 shrink-0 text-5xl font-semibold leading-[0.8] tracking-[-0.04em] text-[#C65220] sm:w-10 sm:text-6xl sm:leading-[0.8]">
                  {i + 1}
                </span>
                <div>
                  <h2 className="text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">{title}</h2>
                  <p className="mt-3 max-w-md text-base leading-7 text-[#6B3B24] sm:text-lg sm:leading-8">{text}</p>
                </div>
              </div>
              <VideoPlaceholder label={t("Video folgt", "Video coming soon")} />
            </li>
          ))}
        </ol>
      </div>

      <Footer />
    </main>
  );
}

function VideoPlaceholder({ label }: { label: string }) {
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-[3px] border border-[#8F3A1F]/16 bg-[#FFFBF6]">
      <svg viewBox="0 0 20 20" className="h-10 w-10 text-[#EB5F24] sm:h-12 sm:w-12" aria-hidden="true">
        <path d="M5.5 3.2v13.6L16.5 10z" fill="currentColor" />
      </svg>
      <p className="text-sm font-medium text-[#6B3B24]">{label}</p>
    </div>
  );
}
