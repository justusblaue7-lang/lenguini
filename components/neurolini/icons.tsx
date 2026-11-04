import type { ToolId } from "@/lib/neurolini/kitchen";

/** Schlichte Linien-Symbole (24 × 24) für die Werkzeuge und das Gewürzglas. */
const PATHS: Record<ToolId | "jar", string[]> = {
  knife: ["M4.5 19.5 9 15", "M9 15 19 5c1.2 3.6-.6 7.8-6.2 10.4L11 16.5"],
  bowl: ["M3 11h18", "M3.5 11a8.5 7 0 0 0 17 0", "M9 20h6"],
  pan: ["M2.5 10.5h13v1.8a4 4 0 0 1-4 4h-5a4 4 0 0 1-4-4z", "M15.5 11.4h6"],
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
