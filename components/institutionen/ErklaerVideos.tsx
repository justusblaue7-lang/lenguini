"use client";

import { useT } from "@/lib/i18n";

/**
 * „Für Lehrkräfte“: die sechs Erklärvideos (public/videos/lehrkraefte), beschriftet mit der Phase
 * aus dem Fließschema. Laden erst beim Abspielen (preload="none"), bis dahin steht das Standbild.
 */
const ORDNER = "/videos/lehrkraefte/";

export function ErklaerVideos() {
  const t = useT();
  const phase = (n: string, name: string) => `${t("Phase", "Phase")} ${n} · ${name}`;
  const videos = [
    { datei: "1-intro", phase: t("Einführung", "Introduction"), titel: t("Der Raum", "The room") },
    { datei: "2-projekt-anlegen", phase: phase("1", t("Vorbereiten", "Prepare")), titel: t("Auftrag anlegen", "Create an assignment") },
    { datei: "3-projekt-festlegen", phase: phase("1", t("Vorbereiten", "Prepare")), titel: t("Projekt festlegen", "Set up the project") },
    { datei: "4-lernende-bearbeitung", phase: phase("2 & 3", t("Teilen und bearbeiten", "Share and work")), titel: t("Im Raum arbeiten", "Work in the room") },
    { datei: "5-abgabe", phase: phase("3", t("Bearbeiten", "Work")), titel: t("Ergebnis abgeben", "Hand in the result") },
    { datei: "6-lehrkraft-ansicht", phase: phase("4", t("Zurückmelden", "Give feedback")), titel: t("Abgabe zurückmelden", "Give feedback on a submission") },
  ];
  return (
    <section aria-labelledby="videos-titel" className="mt-14 border-t border-[#8F3A1F]/16 pt-10 sm:mt-20 sm:pt-14">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B8400E]">{t("Erklärvideos", "Explainer videos")}</p>
      <h2 id="videos-titel" className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">
        {t("Den Ablauf im Video ansehen", "Watch the process on video")}
      </h2>
      <ul className="mt-8 grid gap-x-8 gap-y-10 sm:mt-10 md:grid-cols-2 lg:grid-cols-3">
        {videos.map((v) => (
          <li key={v.datei}>
            <div className="overflow-hidden rounded-[3px] border border-[#8F3A1F]/16 bg-[#1C120C]">
              <video src={`${ORDNER}${v.datei}.mp4`} poster={`${ORDNER}${v.datei}-standbild.jpg`} controls playsInline preload="none" aria-label={`${v.phase}: ${v.titel}`} className="block aspect-[1440/936] w-full" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#B8400E]">{v.phase}</p>
            <h3 className="mt-1.5 text-lg font-semibold leading-snug tracking-[-0.01em]">{v.titel}</h3>
          </li>
        ))}
      </ul>
    </section>
  );
}
