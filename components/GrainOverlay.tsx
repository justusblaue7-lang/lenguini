"use client";

import { useId } from "react";

interface GrainOverlayProps {
  opacity?: number;
  blend?: "soft-light" | "overlay";
}

/**
 * Sehr feine, prozedural erzeugte Rauschtextur. Wird über Farbverläufe gelegt,
 * um Banding (sichtbare "Stufen" in großflächigen Gradients) zu kaschieren und
 * den Verläufen eine hochwertigere, fotografische Tiefe zu geben – eine
 * Standardtechnik bei großflächigen CSS-Gradients.
 *
 * useId() sorgt für eindeutige Filter-IDs, falls die Komponente mehrfach auf
 * derselben Seite verwendet wird (sonst würden doppelte SVG-IDs entstehen).
 */
export function GrainOverlay({ opacity = 0.05, blend = "soft-light" }: GrainOverlayProps) {
  const reactId = useId();
  const filterId = `lenguini-grain-${reactId.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      className={
        blend === "overlay"
          ? "pointer-events-none absolute inset-0 h-full w-full mix-blend-overlay"
          : "pointer-events-none absolute inset-0 h-full w-full mix-blend-soft-light"
      }
      style={{ opacity }}
    >
      <filter id={filterId}>
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} stitchTiles="stitch" />
        <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.6 0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${filterId})`} />
    </svg>
  );
}
