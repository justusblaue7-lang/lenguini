"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";

/**
 * „Für Lehrkräfte“: ein Erklärvideo über die volle Breite (public/videos/lehrkraefte/rundgang.mp4,
 * 1920 × 1248) mit sechs Kapiteln (eins je Arbeitsschritt). Unter dem Video eine Zeitleiste, in der jedes Kapitel ein eigenes Stück
 * ist, und die Kapitelliste mit Zeitmarken – ein Klick springt an den Arbeitsschritt, das laufende
 * Kapitel ist dunkelorange markiert. Dieselben Kapitel stehen als WebVTT-Spur im Video (rundgang-kapitel.vtt).
 * Das Video lädt erst beim Abspielen (preload="none"), bis dahin steht das Standbild.
 */
const ORDNER = "/videos/lehrkraefte/";
/** Länge des Videos in Sekunden */
const DAUER = 488.66;
const ORANGE = "#B8400E";

/** m:ss */
const zeit = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function ErklaerVideos() {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [jetzt, setJetzt] = useState(0);

  const phase = (n: string, name: string) => `${t("Phase", "Phase")} ${n} · ${name}`;
  const kapitel = [
    { ab: 0, phase: t("Einführung", "Introduction"), titel: t("Der Raum", "The room") },
    { ab: 20.7, phase: phase("1", t("Vorbereiten", "Prepare")), titel: t("Auftrag anlegen", "Create an assignment") },
    { ab: 149.9, phase: phase("1", t("Vorbereiten", "Prepare")), titel: t("Projekt festlegen", "Set up the project") },
    { ab: 197.8, phase: phase("2 & 3", t("Teilen und bearbeiten", "Share and work")), titel: t("Im Raum arbeiten", "Work in the room") },
    { ab: 361.2, phase: phase("3", t("Bearbeiten", "Work")), titel: t("Ergebnis abgeben", "Hand in the result") },
    { ab: 449.3, phase: phase("4", t("Zurückmelden", "Give feedback")), titel: t("Abgabe zurückmelden", "Give feedback on a submission") },
  ];
  const aktiv = kapitel.reduce((i, k, j) => (jetzt >= k.ab ? j : i), 0);
  const bis = (i: number) => kapitel[i + 1]?.ab ?? DAUER;

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const neu = () => setJetzt(v.currentTime);
    v.addEventListener("timeupdate", neu);
    v.addEventListener("seeked", neu);
    return () => {
      v.removeEventListener("timeupdate", neu);
      v.removeEventListener("seeked", neu);
    };
  }, []);

  const springe = (s: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = s;
    setJetzt(s);
    void v.play().catch(() => {});
  };

  return (
    <section aria-labelledby="videos-titel" className="mt-14 border-t border-[#8F3A1F]/16 pt-10 sm:mt-20 sm:pt-14">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B8400E]">{t("Erklärvideo", "Explainer video")}</p>
      <h2 id="videos-titel" className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">
        {t("Den Ablauf im Video ansehen", "Watch the process on video")}
      </h2>

      <div className="mt-8 overflow-hidden border border-[#8F3A1F]/16 bg-[#1C120C] sm:mt-10">
        <video
          ref={video}
          src={`${ORDNER}rundgang.mp4`}
          poster={`${ORDNER}rundgang-standbild.jpg`}
          controls
          playsInline
          preload="none"
          aria-label={t("Erklärvideo: der ganze Ablauf vom Anlegen bis zur Rückmeldung", "Explainer video: the whole process from creating to giving feedback")}
          className="block aspect-[1920/1248] w-full"
        >
          <track kind="chapters" src={`${ORDNER}rundgang-kapitel.vtt`} srcLang="de" label={t("Kapitel", "Chapters")} default />
        </video>
      </div>

      {/* Zeitleiste: jedes Kapitel ein Stück, so breit wie es dauert */}
      <div className="mt-3 flex gap-[3px]" aria-hidden="true">
        {kapitel.map((k, i) => {
          const anteil = Math.min(1, Math.max(0, (jetzt - k.ab) / (bis(i) - k.ab)));
          return (
            <button
              key={k.ab}
              type="button"
              tabIndex={-1}
              title={`${zeit(k.ab)} · ${k.titel}`}
              onClick={() => springe(k.ab)}
              style={{ flexGrow: bis(i) - k.ab }}
              className="relative h-2.5 basis-0 cursor-pointer bg-[#8F3A1F]/14 transition-colors hover:bg-[#8F3A1F]/28"
            >
              <span className="absolute inset-y-0 left-0" style={{ width: `${anteil * 100}%`, background: ORANGE }} />
            </button>
          );
        })}
      </div>

      <h3 className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-[#6B3B24]/80">{t("Kapitel", "Chapters")}</h3>
      <ol className="mt-3 grid border-t border-[#8F3A1F]/16 sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3">
        {kapitel.map((k, i) => {
          const an = i === aktiv && jetzt > 0;
          return (
            <li key={k.ab} className="border-b border-[#8F3A1F]/16">
              <button type="button" onClick={() => springe(k.ab)} aria-current={an ? "true" : undefined} className="group flex w-full items-baseline gap-4 py-3 text-left">
                <span className="w-11 shrink-0 font-mono text-[0.85rem] tabular-nums" style={{ color: an ? ORANGE : "rgba(107,59,36,0.75)" }}>
                  {zeit(k.ab)}
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.68rem] font-semibold uppercase tracking-[0.14em]" style={{ color: an ? ORANGE : "rgba(107,59,36,0.7)" }}>
                    {k.phase}
                  </span>
                  <span className="mt-0.5 block text-[0.98rem] font-semibold leading-snug underline-offset-4 group-hover:underline" style={{ color: an ? ORANGE : "#1C120C" }}>
                    {k.titel}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
