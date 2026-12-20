"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { LERNWELT_META_EN, useT } from "@/lib/i18n";
import type { LangKey } from "@/lib/lernwelten-data";

/** Spiel und Test (mit ihren Wort- und Fragenbeständen) erst laden, wenn sie geöffnet werden */
const TennisTypingGame = dynamic(() => import("./TennisTypingGame").then((m) => m.TennisTypingGame), { ssr: false });
const PlacementTest = dynamic(() => import("./PlacementTest").then((m) => m.PlacementTest), { ssr: false });

export type SprachToolArt = "tennis" | "einstufung";

/** Kräftige Farbe je Sprache: trägt weiße Schrift auf den Knöpfen */
const ACCENT: Record<LangKey, string> = { de: "#D22130", en: "#315DAA", es: "#AA151B", fr: "#0055A4" };

/**
 * „Lenguini Tennis“ und „Einstufungstest“ einer Sprache, direkt über der Seite: kein Seitenwechsel,
 * Schließen (× oder Escape) führt genau dorthin zurück, wo man war.
 */
export function SprachTool({ lang, name, art, onClose }: { lang: LangKey; name: string; art: SprachToolArt; onClose: () => void }) {
  const t = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  const title = art === "tennis" ? "Lenguini Tennis" : t("Einstufungstest", "Placement test");

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={`${title} – ${t(name, LERNWELT_META_EN[lang].name)}`} className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[#F4ECE0]">
      <div className="sticky top-0 z-10 bg-white">
        <div className="mx-auto flex h-12 max-w-4xl items-center justify-between px-5 text-[0.875rem] tracking-[-0.01em] text-[#1C120C]">
          <p>
            {title} <span className="text-[#1C120C]/55">· {t(name, LERNWELT_META_EN[lang].name)}</span>
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="-mr-3 h-full px-3 transition-colors duration-200 hover:text-[#D0421B] focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-[#D0421B]"
          >
            {t("Schließen", "Close")} <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-5 sm:py-10">
        {art === "tennis" ? <TennisTypingGame lang={lang} accentColor={ACCENT[lang]} /> : <PlacementTest lang={lang} accentColor={ACCENT[lang]} />}
      </div>
    </div>
  );
}
