"use client";

import { useT } from "@/lib/i18n";
import { setMotionChoice, usePrefersReducedMotion } from "@/lib/motion";

/**
 * Schalter "Bewegung reduzieren" – schaltet die scrollgesteuerten Szenen auf ihre
 * ruhige Standbild-Fassung und alle CSS-Animationen ab. Die Wahl wird gespeichert
 * und gilt vor der Systemeinstellung (siehe lib/motion.ts).
 *
 * `icon`: runder Knopf für die Kopfzeile; `row`: Schalterzeile mit Beschriftung
 * (mobiles Menü, Footer).
 */
export function MotionSwitch({ variant = "row", className = "" }: { variant?: "icon" | "row"; className?: string }) {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const label = t("Bewegung reduzieren", "Reduce motion");
  const toggle = () => setMotionChoice(reduced ? "full" : "reduce");

  if (variant === "icon") {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={reduced}
        aria-label={label}
        title={label}
        onClick={toggle}
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#8F3A1F]/16 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] backdrop-blur-xl transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
          reduced ? "bg-[#8F3A1F] text-white" : "bg-white/70 text-[#6B3B24] hover:text-[#8F3A1F]"
        } ${className}`}
      >
        <MotionIcon />
      </button>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={reduced}
      onClick={toggle}
      className={`inline-flex items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold text-[#3A1D12]/78 transition hover:bg-[#F3EAE0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${reduced ? "bg-[#8F3A1F]" : "bg-[#8F3A1F]/22"}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] ${reduced ? "left-[1.1rem]" : "left-0.5"}`}
        />
      </span>
      {label}
    </button>
  );
}

function MotionIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M3 8c3-3 6-3 9 0s6 3 9 0" />
      <path d="M3 14c3-3 6-3 9 0s6 3 9 0" />
      <path d="M4 20 20 4" />
    </svg>
  );
}
