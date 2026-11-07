/** Schlichte Linien-Symbole (24 × 24): Topf und die drei Lerntechniken. */
const PATHS = {
  pot: ["M4.5 9.5h15v6.5a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4z", "M2.5 9.5h19", "M10 6.5h4", "M12 6.5v-1.5"],
  /** A: Begriffe um einen Kern */
  net: ["M12 9.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4z", "M12 4.4v3.2M12 16.4v3.2M4.4 12h3.2M16.4 12h3.2", "M6.3 6.3l2.3 2.3M15.4 15.4l2.3 2.3M17.7 6.3l-2.3 2.3M8.6 15.4l-2.3 2.3"],
  /** B: Projektblatt */
  sheet: ["M6.5 3.5h8l3 3v14h-11z", "M14.5 3.5v3h3", "M9 11h6M9 14h6M9 17h4"],
  /** C: Abruf */
  recall: ["M19 12a7 7 0 1 1-2.05-4.95", "M19 4.5V8h-3.5", "M12 9v3l2 1.5"],
} as const;

export type IconId = keyof typeof PATHS;

export function Icon({ id, x, y, size, color = "#2A1810", width = 1.8 }: { id: IconId; x: number; y: number; size: number; color?: string; width?: number }) {
  const s = size / 24;
  return (
    <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${s})`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[id].map((d) => (
        <path key={d} d={d} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
}

/** Dasselbe Symbol als eigenständiges kleines SVG für Fließtext und Knöpfe. */
export function Glyph({ id, className = "h-4 w-4", color = "currentColor" }: { id: IconId; className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <Icon id={id} x={12} y={12} size={22} color={color} width={1.8} />
    </svg>
  );
}
