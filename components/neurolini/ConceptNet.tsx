"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { Text } from "@/lib/neurolini/kitchen";
import { useT } from "@/lib/i18n";
import { Icon } from "./icons";

/*
 * Das Netz eines Begriffs – wie in der Lerntechniken-Szene: der Begriff im Kern, die frei
 * assoziierten Zutaten im Ring darum. Bildsprache nach der Neurolini-Syntax:
 *   Neuron      → leuchtender Kreis, pulsiert, solange er im gerade geschriebenen Text vorkommt
 *   Dendriten   → feine Linien von jeder Zutat in den Kern
 *   Synapse     → Ring auf jeder Verbindung zwischen zwei Zutaten; seine Dicke zeigt, wie oft
 *                 sie zusammen erklärt wurden
 *   Axon        → Zutaten, die im Projekt stecken, schicken Lichtpunkte in den Kern
 *   Plastizität → neue Verbindungen wachsen sichtbar, wiederholte werden dicker, vergessene
 *                 werden gestrichelt; nie verbundene Zutaten verblassen (Pruning)
 */

export type Lens = "kitchen" | "brain";

export interface NetNode {
  label: string;
  /** In mindestens einer Erklärung verwendet. */
  used: boolean;
  /** Im Projekt verwendet. */
  project: boolean;
  /** Kommt im gerade bearbeiteten Text vor. */
  active: boolean;
  pruned: boolean;
  degree: number;
}

export interface NetLink {
  a: string;
  b: string;
  w: number;
}

const ORANGE = "#F26A21";
const INK = "#2A1810";
const CREAM = "#FFF9F1";
const RUST = "#8F3A1F";
const halo = { stroke: "#FFFBF4", strokeWidth: 4, strokeLinejoin: "round" as const, paintOrder: "stroke" };

interface Layout {
  W: number;
  H: number;
  cx: number;
  cy: number;
  coreR: number;
  one: [number, number];
  inner: [number, number];
  outer: [number, number];
  nodeR: number;
  font: number;
  wrap: number;
  narrow: boolean;
}

const WIDE: Layout = { W: 720, H: 520, cx: 360, cy: 258, coreR: 54, one: [235, 182], inner: [158, 122], outer: [268, 205], nodeR: 9, font: 14, wrap: 16, narrow: false };
const NARROW: Layout = { W: 360, H: 480, cx: 180, cy: 240, coreR: 38, one: [120, 168], inner: [94, 116], outer: [138, 196], nodeR: 7, font: 11.5, wrap: 11, narrow: true };

type Pt = { x: number; y: number };

/** Lange Zutaten auf zwei Zeilen umbrechen. */
function wrapLabel(label: string, max: number): string[] {
  if (label.length <= max || !label.includes(" ")) return [label];
  const mid = label.length / 2;
  let best = -1;
  for (let i = 0; i < label.length; i++) if (label[i] === " " && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return [label.slice(0, best), label.slice(best + 1)];
}

export function ConceptNet({
  core,
  coreSub,
  nodes,
  links,
  heat,
  focus,
  onFocus,
}: {
  core: string;
  /** Zwei kurze Zeilen unter dem Begriff, z. B. „8 Zutaten“ und „13 Verbindungen“. */
  coreSub: [string, string];
  nodes: NetNode[];
  links: NetLink[];
  /** 0 … 1: wie weit das Gericht ist (Kern glüht stärker). */
  heat: number;
  focus: string | null;
  onFocus: (label: string | null) => void;
}) {
  const t = useT();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 560));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const L = narrow ? NARROW : WIDE;
  const center = { x: L.cx, y: L.cy };

  // Positionen: ein Ring bis 9 Zutaten, darüber zwei versetzte Ringe
  const pos = new Map<string, Pt & { a: number }>();
  const n = nodes.length;
  const innerCount = n <= 9 ? n : Math.ceil(n / 2);
  nodes.forEach((node, i) => {
    const ring = n <= 9 ? L.one : i < innerCount ? L.inner : L.outer;
    const count = n <= 9 || i < innerCount ? innerCount : n - innerCount;
    const k = n <= 9 || i < innerCount ? i : i - innerCount;
    const a = -Math.PI / 2 + ((k + (n > 9 && i >= innerCount ? 0.5 : 0)) / count) * Math.PI * 2;
    pos.set(node.label, { x: L.cx + ring[0] * Math.cos(a), y: L.cy + ring[1] * Math.sin(a), a });
  });

  const touches = (label: string) => focus === null || focus === label || links.some((l) => (l.a === focus && l.b === label) || (l.b === focus && l.a === label));

  const pulse = (a: number) =>
    ({
      "--s": (1 + 0.12 * a).toFixed(3),
      "--o0": (0.15 + 0.3 * a).toFixed(2),
      "--o1": (0.25 + 0.5 * a).toFixed(2),
      "--d": `${(2.8 - 1.2 * a).toFixed(2)}s`,
    }) as CSSProperties;

  const toward = (p: Pt, q: Pt, d: number): Pt => {
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { x: p.x + ((q.x - p.x) / len) * d, y: p.y + ((q.y - p.y) / len) * d };
  };

  return (
    <div ref={wrapRef} className="w-full">
      <style>{`
        .nl-pulse { transform-box: fill-box; transform-origin: center; animation: nlPulse var(--d) ease-in-out infinite; }
        @keyframes nlPulse { 0%,100% { transform: scale(1); opacity: var(--o0); } 50% { transform: scale(var(--s)); opacity: var(--o1); } }
        .nl-grow { stroke-dasharray: 1; stroke-dashoffset: 1; animation: nlGrow 0.9s ease-out forwards; }
        @keyframes nlGrow { to { stroke-dashoffset: 0; } }
        .nl-pop { transform-box: fill-box; transform-origin: center; animation: nlPop .5s cubic-bezier(.3,1.6,.5,1); }
        @keyframes nlPop { from { transform: scale(0); opacity: 0; } }
        .nl-fade { transition: opacity 400ms ease, stroke-width 600ms ease; }
        [data-motion="reduce"] .nl-pulse, [data-motion="reduce"] .nl-pop { animation: none; }
        [data-motion="reduce"] .nl-grow { animation: none; stroke-dashoffset: 0; }
        [data-motion="reduce"] .nl-dot { display: none; }
        .nl-node:focus-visible .nl-ring { stroke: ${ORANGE}; stroke-width: 3; stroke-opacity: 1; }
      `}</style>
      <svg
        viewBox={`0 0 ${L.W} ${L.H}`}
        className="h-auto w-full select-none"
        role="group"
        aria-label={t(`Das Netz zum Begriff ${core}`, `The network around ${core}`)}
        onMouseLeave={() => onFocus(null)}
      >
        {/* Dendriten: jede Zutat führt in den Kern */}
        {nodes.map((node, i) => {
          if (node.pruned) return null;
          const p = pos.get(node.label)!;
          const from = toward(p, center, L.nodeR + 2);
          const to = toward(center, p, L.coreR + 3);
          const d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)} L${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
          return (
            <g key={`sp-${node.label}`} className="nl-fade" opacity={touches(node.label) ? 1 : 0.2}>
              <path
                d={d}
                stroke={node.project || node.used ? ORANGE : RUST}
                strokeOpacity={node.project ? 0.85 : node.used ? 0.4 : 0.22}
                strokeWidth={node.project ? 2.6 : node.used ? 1.4 : 1}
                strokeDasharray={node.project || node.used ? undefined : "2 5"}
                strokeLinecap="round"
                className="nl-fade"
              />
              {node.project && (
                <circle r={L.narrow ? 2.2 : 2.8} fill="#FFFFFF" stroke={ORANGE} strokeWidth={1} className="nl-dot">
                  <animateMotion dur="2.2s" begin={`${(i * 0.37) % 2.2}s`} repeatCount="indefinite" path={d} />
                </circle>
              )}
            </g>
          );
        })}

        {/* Synapsen: Verbindungen zwischen Zutaten, die zusammen erklärt wurden */}
        {links.map((l) => {
          const a = pos.get(l.a);
          const b = pos.get(l.b);
          if (!a || !b) return null;
          // Leicht nach innen gewölbt, aber immer am Kern vorbei
          const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          let dx = mid.x - L.cx;
          let dy = mid.y - L.cy;
          let len = Math.hypot(dx, dy);
          if (len < 1) {
            dx = a.y - b.y;
            dy = b.x - a.x;
            len = 0;
          }
          const norm = Math.hypot(dx, dy) || 1;
          const clear = L.coreR + (L.narrow ? 16 : 22);
          const dist = Math.max(0.85 * len, 2 * clear - len);
          const c = { x: L.cx + (dx / norm) * dist, y: L.cy + (dy / norm) * dist };
          const s = { x: 0.25 * a.x + 0.5 * c.x + 0.25 * b.x, y: 0.25 * a.y + 0.5 * c.y + 0.25 * b.y };
          const faded = l.w <= 0;
          const w = Math.max(0, Math.min(l.w, 5));
          const on = focus !== null && (l.a === focus || l.b === focus);
          return (
            <g key={`ln-${l.a}|${l.b}`} className="nl-fade" opacity={focus === null || on ? 1 : 0.12}>
              <path
                d={`M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`}
                fill="none"
                stroke={faded ? RUST : ORANGE}
                strokeOpacity={faded ? 0.35 : 0.45 + 0.1 * w}
                strokeWidth={faded ? 1 : 1 + 1.6 * w}
                strokeDasharray={faded ? "4 5" : undefined}
                strokeLinecap="round"
                pathLength={faded ? undefined : 1}
                className={faded ? "nl-fade" : "nl-grow nl-fade"}
              />
              {!faded && <circle cx={s.x} cy={s.y} r={(L.narrow ? 2 : 2.6) + 1.1 * w} fill={CREAM} stroke={ORANGE} strokeWidth={1 + 0.7 * w} className="nl-pop" />}
            </g>
          );
        })}

        {/* Zutaten */}
        {nodes.map((node) => {
          const p = pos.get(node.label)!;
          const r = L.nodeR + Math.min(4, node.degree) * (L.narrow ? 0.7 : 1);
          const cos = Math.cos(p.a);
          const sin = Math.sin(p.a);
          const anchor = L.narrow ? "middle" : cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle";
          const lines = wrapLabel(node.label, L.wrap);
          const off = r + (L.narrow ? 6 : 9);
          const lx = L.narrow ? p.x : p.x + cos * off;
          const below = L.narrow ? sin >= 0 : sin > 0.3;
          const above = L.narrow ? sin < 0 : sin < -0.3;
          const ly = below ? p.y + off + L.font * 0.8 : above ? p.y - off - (lines.length - 1) * L.font * 1.1 : p.y + L.font * 0.35 - ((lines.length - 1) * L.font * 1.1) / 2;
          const on = focus === node.label;
          return (
            <g
              key={node.label}
              role="button"
              tabIndex={0}
              aria-label={node.label}
              className="nl-node nl-fade"
              style={{ cursor: "pointer", outline: "none" }}
              opacity={node.pruned ? 0.35 : touches(node.label) ? 1 : 0.4}
              onMouseEnter={() => onFocus(node.label)}
              onFocus={() => onFocus(node.label)}
              onClick={() => onFocus(node.label)}
              onKeyDown={(e: KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onFocus(node.label);
                }
              }}
            >
              <g className="nl-pop">
                {node.active && <circle cx={p.x} cy={p.y} r={r + 7} fill={ORANGE} className="nl-pulse" style={pulse(1)} />}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={r}
                  fill={CREAM}
                  stroke={on ? ORANGE : node.used || node.project ? ORANGE : INK}
                  strokeOpacity={on || node.used || node.project ? 1 : 0.35}
                  strokeWidth={on ? 3 : 2}
                  strokeDasharray={node.pruned ? "3 3" : undefined}
                  className="nl-ring"
                />
                {(node.used || node.project) && <circle cx={p.x} cy={p.y} r={Math.max(2, r - 3.5) * (node.project ? 1 : 0.6)} fill={ORANGE} fillOpacity={0.9} />}
              </g>
              <text x={lx} y={ly} textAnchor={anchor} fill={node.pruned ? RUST : INK} {...halo} style={{ fontSize: L.font, fontWeight: node.project || node.used ? 700 : 500 }}>
                {lines.map((line, k) => (
                  <tspan key={k} x={lx} dy={k === 0 ? 0 : L.font * 1.1}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}

        {/* Der Kern: der Begriff */}
        <g aria-hidden="true">
          <circle cx={L.cx} cy={L.cy} r={L.coreR + 12} fill={ORANGE} className="nl-pulse" style={pulse(heat)} />
          <circle cx={L.cx} cy={L.cy} r={L.coreR} fill={CREAM} stroke={INK} strokeOpacity={0.3} strokeWidth={1.8} />
          <circle cx={L.cx} cy={L.cy} r={L.coreR - 2} fill={ORANGE} fillOpacity={0.06 + 0.3 * heat} />
          <Icon id="pot" x={L.cx} y={L.cy - L.coreR * 0.5} size={L.coreR * 0.4} width={1.6} />
          <text x={L.cx} y={L.cy + L.coreR * 0.06} textAnchor="middle" fill={INK} className="font-serif" style={{ fontSize: L.narrow ? 15 : 21, fontWeight: 700 }}>
            {core}
          </text>
          {coreSub.map((line, k) => (
            <text key={k} x={L.cx} y={L.cy + L.coreR * (0.4 + k * 0.27)} textAnchor="middle" fill={RUST} style={{ fontSize: L.narrow ? 8.5 : 10.5, fontWeight: 600 }}>
              {line}
            </text>
          ))}
        </g>
      </svg>
    </div>
  );
}

/** Der schwarze Lenguini-Topf aus dem Maskottchen-Bild – mit Deckel, der sich beim Servieren hebt. */
export function Pot({ cx, cy, r, heat, lettering, lid = false }: { cx: number; cy: number; r: number; heat: number; lettering: boolean; lid?: boolean }) {
  const w = r * 1.3;
  const x0 = cx - w / 2;
  const top = cy + r * 0.02;
  const bottom = cy + r * 0.58;
  const rad = r * 0.18;
  const body = `M${x0} ${top} V${bottom - rad} Q${x0} ${bottom} ${x0 + rad} ${bottom} H${x0 + w - rad} Q${x0 + w} ${bottom} ${x0 + w} ${bottom - rad} V${top} Z`;
  return (
    <g aria-hidden="true">
      {heat > 0.15 &&
        [-0.22, 0, 0.22].map((dx, i) => (
          <path
            key={dx}
            d={`M${cx + dx * r} ${top - r * 0.12} c${-r * 0.07} ${-r * 0.1} ${r * 0.07} ${-r * 0.16} 0 ${-r * 0.26} c${-r * 0.07} ${-r * 0.1} ${r * 0.07} ${-r * 0.16} 0 ${-r * 0.24}`}
            fill="none"
            stroke={RUST}
            strokeWidth={r * 0.035}
            strokeLinecap="round"
            className="nl-steam"
            style={{ "--o": (0.25 + 0.5 * heat).toFixed(2), animationDelay: `${i * 0.9}s` } as CSSProperties}
          />
        ))}
      <rect x={x0 - r * 0.15} y={top + r * 0.1} width={r * 0.2} height={r * 0.11} rx={r * 0.055} fill={INK} />
      <rect x={x0 + w - r * 0.05} y={top + r * 0.1} width={r * 0.2} height={r * 0.11} rx={r * 0.055} fill={INK} />
      <path d={body} fill={INK} />
      <rect x={x0 - r * 0.06} y={top - r * 0.07} width={w + r * 0.12} height={r * 0.12} rx={r * 0.06} fill="#3E2A20" />
      <ellipse cx={cx} cy={top - r * 0.01} rx={w / 2 - r * 0.04} ry={r * 0.035} fill={ORANGE} fillOpacity={0.35 + 0.65 * heat} />
      {lid && (
        <g className="nl-lid">
          <ellipse cx={cx} cy={top - r * 0.08} rx={w / 2 + r * 0.02} ry={r * 0.09} fill="#3E2A20" />
          <rect x={cx - r * 0.1} y={top - r * 0.24} width={r * 0.2} height={r * 0.1} rx={r * 0.05} fill={INK} />
        </g>
      )}
      {lettering && (
        <text x={cx} y={top + r * 0.36} textAnchor="middle" fill={CREAM} style={{ fontSize: r * 0.17, fontWeight: 800, letterSpacing: "0.06em" }}>
          LENGUINI
        </text>
      )}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Legende – je Erklär-Ebene andere Wörter, dieselben Zeichen
// ---------------------------------------------------------------------------
type GlyphKind = "node" | "link" | "thick" | "light" | "faded";

const LEGEND: Record<Lens, { glyph: GlyphKind; text: Text }[]> = {
  kitchen: [
    { glyph: "node", text: ["Zutat = dein Einfall", "Ingredient = your idea"] },
    { glyph: "link", text: ["Verbindung = beim Erklären verrührt", "Link = mixed while explaining"] },
    { glyph: "thick", text: ["dicker = öfter zusammen erklärt", "thicker = explained together more often"] },
    { glyph: "light", text: ["Lichtpunkte = steckt im Projekt", "Dots of light = part of the project"] },
  ],
  brain: [
    { glyph: "node", text: ["Neuron = ein Begriff in deinem Kopf", "Neuron = a concept in your head"] },
    { glyph: "link", text: ["Synapse = was zusammen feuert, verbindet sich", "Synapse = what fires together wires together"] },
    { glyph: "light", text: ["Axon = Signal in den Kern", "Axon = signal into the core"] },
    { glyph: "faded", text: ["verblasst = nie verbunden, wird abgebaut", "faded = never linked, gets pruned"] },
  ],
};

function LegendGlyph({ glyph }: { glyph: GlyphKind }) {
  const shapes: Record<GlyphKind, ReactNode> = {
    node: (
      <>
        <circle cx={14} cy={9} r={6.5} fill={CREAM} stroke={ORANGE} strokeWidth={1.8} />
        <circle cx={14} cy={9} r={3} fill={ORANGE} />
      </>
    ),
    link: (
      <>
        <path d="M2 13 Q14 3 26 13" fill="none" stroke={ORANGE} strokeWidth={1.8} />
        <circle cx={14} cy={8} r={3} fill={CREAM} stroke={ORANGE} strokeWidth={1.6} />
      </>
    ),
    thick: (
      <>
        <path d="M2 13 Q14 3 26 13" fill="none" stroke={ORANGE} strokeWidth={4.5} strokeLinecap="round" />
        <circle cx={14} cy={8} r={4} fill={CREAM} stroke={ORANGE} strokeWidth={3} />
      </>
    ),
    light: (
      <>
        <path d="M2 9h24" stroke={ORANGE} strokeWidth={2.6} strokeLinecap="round" />
        <circle cx={16} cy={9} r={2.8} fill="#FFFFFF" stroke={ORANGE} strokeWidth={1} />
      </>
    ),
    faded: <circle cx={14} cy={9} r={6.5} fill={CREAM} stroke={RUST} strokeOpacity={0.6} strokeWidth={1.6} strokeDasharray="3 3" />,
  };
  return (
    <svg viewBox="0 0 28 18" className="h-[18px] w-7 shrink-0" aria-hidden="true">
      {shapes[glyph]}
    </svg>
  );
}

export function NetLegend({ lens }: { lens: Lens }) {
  const t = useT();
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#3A1D12]/75">
      {LEGEND[lens].map((item) => (
        <li key={item.text[0]} className="flex items-center gap-1.5">
          <LegendGlyph glyph={item.glyph} />
          {t(item.text[0], item.text[1])}
        </li>
      ))}
    </ul>
  );
}
