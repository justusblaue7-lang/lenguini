import type { ToolId } from "@/lib/neurolini/kitchen";

/** Schlichte Linien-Symbole (24 × 24) für die Werkzeuge und den Topf. */
const PATHS: Record<ToolId | "pot", string[]> = {
  stove: ["M12 3.2c.9 2.9 4 4.4 4 8.3a4 4 0 0 1-8 0c0-1.9.9-3.1 1.6-4 .4 1.4 1.3 2.1 2.3 2.1-.2-2 .9-3.9.1-6.4z", "M5 20.5h14"],
  knife: ["M4.5 19.5 9 15", "M9 15 19 5c1.2 3.6-.6 7.8-6.2 10.4L11 16.5"],
  spice: ["M8.5 3.5h7v3h-7z", "M7.5 6.5h9v12a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2z", "M10 11h.01M14 13h.01M11 15.5h.01"],
  whisk: ["M12 21.5v-6", "M12 15.5c-3.4-1.6-4.8-6-3.6-9.4C9.2 3.9 10.5 3 12 3s2.8.9 3.6 3.1c1.2 3.4-.2 7.8-3.6 9.4z", "M12 15.5c-1.3-2.4-1.5-8.6 0-12.5M12 15.5c1.3-2.4 1.5-8.6 0-12.5"],
  pan: ["M2.5 10.5h13v1.8a4 4 0 0 1-4 4h-5a4 4 0 0 1-4-4z", "M15.5 11.4h6"],
  pot: ["M4.5 9.5h15v6.5a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4z", "M2.5 9.5h19", "M10 6.5h4", "M12 6.5v-1.5"],
};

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
