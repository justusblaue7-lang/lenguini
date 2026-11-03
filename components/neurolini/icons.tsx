import type { ToolId } from "@/lib/neurolini/kitchen";

/** Schlichte Linien-Symbole (24 × 24) für Werkzeuge, Abendessen und Gewürzglas. */
const PATHS: Record<ToolId | "dinner" | "jar", string[]> = {
  knife: ["M4.5 19.5 9 15", "M9 15 19 5c1.2 3.6-.6 7.8-6.2 10.4L11 16.5"],
  bowl: ["M3 11h18", "M3.5 11a8.5 7 0 0 0 17 0", "M9 20h6"],
  pan: ["M2.5 10.5h13v1.8a4 4 0 0 1-4 4h-5a4 4 0 0 1-4-4z", "M15.5 11.4h6"],
  stove: ["M12 3.2c.9 2.9 4 4.4 4 8.3a4 4 0 0 1-8 0c0-1.9.9-3.1 1.6-4 .4 1.4 1.3 2.1 2.3 2.1-.2-2 .9-3.9.1-6.4z", "M5 20.5h14"],
  pot: ["M4.5 9.5h15v6.5a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4z", "M2.5 9.5h19", "M10 6.5h4", "M12 6.5v-1.5"],
  plate: ["M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 1 0 0-15z", "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7z"],
  dinner: ["M3 17h18", "M4.5 16a7.5 7.5 0 0 1 15 0", "M12 8.5V7", "M10.5 7h3"],
  jar: ["M8.5 3.5h7v3h-7z", "M7.5 6.5h9v12a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2z", "M10 11h.01M14 13h.01M11 15.5h.01"],
};

export function Icon({ id, x, y, size, color = "#2A1810", width = 1.8 }: { id: keyof typeof PATHS; x: number; y: number; size: number; color?: string; width?: number }) {
  const s = size / 24;
  return (
    <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${s})`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[id].map((d) => (
        <path key={d} d={d} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
}
