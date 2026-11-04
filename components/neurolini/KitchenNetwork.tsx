"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { TOOL_IDS, TOOLS, type LinkState, type Text, type ToolId } from "@/lib/neurolini/kitchen";
import { useT } from "@/lib/i18n";
import { Icon } from "./icons";

/*
 * Die Küche als neuronales Netz – drei Spalten:
 *   Zutaten (Wörter) → Werkzeuge (Grammatik) → Lenguini-Topf (Geschichte)
 * Bildsprache nach der Neurolini-Syntax:
 *   Neuron      → leuchtender Kreis, pulsiert, solange er arbeitet
 *   Dendriten   → feine Linien, die trichterförmig in ein Werkzeug laufen
 *   Axon        → dickere Linie vom Werkzeug zum Topf, mit wandernden Lichtpunkten
 *   Synapse     → Ring auf der Linie; seine Dicke zeigt, wie gut der Weg geübt ist
 *   Plastizität → Wege werden durch richtiges Benutzen dicker, verblassen ohne Übung
 * Was gerade gekocht wird, leuchtet; wie dick ein Weg ist, kommt aus dem Gedächtnis.
 */

export type Lens = "kitchen" | "brain";
export type Focus = { kind: "input"; key: string } | { kind: "tool"; id: ToolId } | { kind: "out" };

export interface NetIn {
  key: string;
  label: string;
  tool: ToolId;
  /** Gedächtnisstärke 0 … 1. */
  g: number;
  state: LinkState;
  /** Gerade im Einsatz (0 … 1). */
  active: number;
  wrong: boolean;
}

export interface NetTool {
  used: boolean;
  active: number;
  g: number;
  /** Einstellung des Werkzeugs in diesem Satz, z. B. „Vergangenheit“ – erst nach Tipp oder Lösung. */
  setting: string | null;
}

export interface NetOut {
  value: number;
  big: string;
  small: string;
}

const ORANGE = "#F26A21";
const INK = "#2A1810";
const CREAM = "#FFF9F1";
const RUST = "#8F3A1F";
/** Heller Rand um Beschriftungen, damit durchlaufende Wege sie nicht überdecken. */
const halo = { stroke: "#FFFBF4", strokeWidth: 4, strokeLinejoin: "round" as const, paintOrder: "stroke" };

interface Layout {
  W: number;
  H: number;
  headY: number;
  headX: [number, number, number];
  head: number;
  inX: number;
  inR: number;
  label: number;
  gapMax: number;
  spread: number;
  toolX: number;
  toolY: number[];
  toolR: number;
  potX: number;
  potY: number;
  potR: number;
  narrow: boolean;
}

const WIDE: Layout = {
  W: 720,
  H: 540,
  headY: 28,
  headX: [118, 400, 610],
  head: 12,
  inX: 190,
  inR: 11,
  label: 16,
  gapMax: 50,
  spread: 420,
  toolX: 400,
  toolY: [80, 180, 280, 380, 480],
  toolR: 25,
  potX: 610,
  potY: 280,
  potR: 64,
  narrow: false,
};

const NARROW: Layout = {
  W: 360,
  H: 490,
  headY: 20,
  headX: [62, 214, 312],
  head: 10.5,
  inX: 122,
  inR: 9,
  label: 13,
  gapMax: 46,
  spread: 380,
  toolX: 214,
  toolY: [66, 156, 246, 336, 426],
  toolR: 19,
  potX: 312,
  potY: 246,
  potR: 38,
  narrow: true,
};

const HEADS: Record<Lens, { wide: [Text, Text, Text]; narrow: [Text, Text, Text] }> = {
  kitchen: {
    wide: [["Zutaten · Wörter", "Ingredients · words"], ["Werkzeuge · Grammatik", "Tools · grammar"], ["Topf · Geschichte", "Pot · story"]],
    narrow: [["Wörter", "Words"], ["Grammatik", "Grammar"], ["Geschichte", "Story"]],
  },
  brain: {
    wide: [["Eingänge · Wörter", "Inputs · words"], ["Neuronen · Grammatik", "Neurons · grammar"], ["Ausgang · Satz", "Output · sentence"]],
    narrow: [["Eingänge", "Inputs"], ["Neuronen", "Neurons"], ["Ausgang", "Output"]],
  },
};

type Pt = { x: number; y: number };

/** Punkt auf einer kubischen Kurve. */
function at(p: Pt[], t: number): Pt {
  const u = 1 - t;
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return { x: k.reduce((s, c, i) => s + c * p[i].x, 0), y: k.reduce((s, c, i) => s + c * p[i].y, 0) };
}
const curve = (p: Pt[]) => `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)} C${p.slice(1).map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(", ")}`;

/** Linie, die von links in einen Kreis läuft und dort – leicht aufgefächert – auf den Rand trifft (Trichter). */
function intoCircle(from: Pt, center: Pt, r: number, spread: number): Pt[] {
  const end = { x: center.x - r * Math.cos(spread), y: center.y - r * Math.sin(spread) };
  const dx = end.x - from.x;
  return [from, { x: from.x + dx * 0.5, y: from.y }, { x: end.x - dx * 0.35 * Math.cos(spread), y: end.y - dx * 0.35 * Math.sin(spread) }, end];
}

interface Props {
  inputs: NetIn[];
  tools: Record<ToolId, NetTool>;
  out: NetOut;
  lens: Lens;
  focus: Focus | null;
  onFocus: (f: Focus) => void;
  /** Nach dem Abschmecken: Wege leuchten kurz auf (richtig) oder flackern (falsch). */
  flash: { n: number; ok: boolean } | null;
}

export function KitchenNetwork({ inputs, tools, out, lens, focus, onFocus, flash }: Props) {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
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

  // Zutaten nach Werkzeug sortiert: So kreuzen sich keine Wege.
  const sorted = TOOL_IDS.flatMap((tool) => inputs.filter((i) => i.tool === tool));
  const gap = sorted.length > 1 ? Math.min(L.gapMax, L.spread / (sorted.length - 1)) : 0;
  const inY = (row: number) => L.potY + (row - (sorted.length - 1) / 2) * gap;
  const toolPos = (id: ToolId): Pt => ({ x: L.toolX, y: L.toolY[TOOL_IDS.indexOf(id)] });
  const pot = { x: L.potX, y: L.potY };

  const same = (a: Focus, b: Focus | null) => b !== null && JSON.stringify(a) === JSON.stringify(b);
  const touches = (tool: ToolId, key?: string) =>
    focus === null || focus.kind === "out" || (focus.kind === "tool" && focus.id === tool) || (focus.kind === "input" && focus.key === key);

  const handlers = (f: Focus, label: string) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": label,
    onMouseEnter: () => onFocus(f),
    onFocus: () => onFocus(f),
    onClick: () => onFocus(f),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onFocus(f);
      }
    },
    className: "nl-node",
    style: { cursor: "pointer", outline: "none" } as CSSProperties,
  });

  const pulse = (a: number) =>
    ({
      "--s": (1 + 0.1 * a).toFixed(3),
      "--o0": (0.12 + 0.3 * a).toFixed(2),
      "--o1": (0.2 + 0.55 * a).toFixed(2),
      "--d": `${(2.8 - 1.4 * a).toFixed(2)}s`,
    }) as CSSProperties;

  const heads = HEADS[lens][L.narrow ? "narrow" : "wide"];
  const flashKey = flash ? `#${flash.n}` : "";

  return (
    <div ref={wrapRef} className="w-full">
      <style>{`
        .nl-pulse { transform-box: fill-box; transform-origin: center; animation: nlPulse var(--d) ease-in-out infinite; }
        @keyframes nlPulse { 0%,100% { transform: scale(1); opacity: var(--o0); } 50% { transform: scale(var(--s)); opacity: var(--o1); } }
        .nl-link { transition: stroke-width 600ms ease, stroke-opacity 400ms ease, opacity 300ms ease; }
        .nl-flash { animation: nlFlash 1.1s ease-out; }
        @keyframes nlFlash { 0% { stroke: ${ORANGE}; stroke-opacity: 1; stroke-width: 6; } 100% { } }
        .nl-flash-bad { animation: nlFlashBad 1.4s ease-out; }
        @keyframes nlFlashBad { 0%, 40% { stroke: ${RUST}; stroke-opacity: 1; stroke-dasharray: 3 4; stroke-width: 3; } 100% { } }
        .nl-steam { transform-box: fill-box; animation: nlSteam 3.2s ease-in-out infinite; }
        @keyframes nlSteam { 0% { transform: translateY(4px); opacity: 0; } 40% { opacity: var(--o, .6); } 100% { transform: translateY(-6px); opacity: 0; } }
        [data-motion="reduce"] .nl-pulse, [data-motion="reduce"] .nl-flash, [data-motion="reduce"] .nl-flash-bad, [data-motion="reduce"] .nl-steam { animation: none; }
        [data-motion="reduce"] .nl-dot { display: none; }
        .nl-node:focus-visible .nl-ring { stroke: ${ORANGE}; stroke-width: 3; stroke-opacity: 1; }
      `}</style>
      <svg viewBox={`0 0 ${L.W} ${L.H}`} className="h-auto w-full select-none" role="group" aria-label={t("Lenguinis Küche als neuronales Netz", "Lenguini's kitchen as a neural network")}>
        {/* Spaltenköpfe */}
        {heads.map((h, i) => (
          <text key={i} x={L.headX[i]} y={L.headY} textAnchor="middle" fill={RUST} style={{ fontSize: L.head, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.72 }}>
            {tt(h)}
          </text>
        ))}

        {/* Dendriten: jede Zutat läuft in ihr Werkzeug, mit einer Synapse unterwegs */}
        {TOOL_IDS.map((tool) => {
          const own = sorted.filter((w) => w.tool === tool);
          const step = Math.min(0.32, 1.1 / Math.max(1, own.length));
          return own.map((inp, k) => {
            if (inp.state === "pruned" && inp.active < 0.5) return null;
            const row = sorted.indexOf(inp);
            const pts = intoCircle({ x: L.inX + L.inR + 3, y: inY(row) }, toolPos(tool), L.toolR + 2, ((own.length - 1) / 2 - k) * step);
            const syn = at(pts, 0.5);
            const used = inp.active > 0.5;
            const sketch = inp.state === "new" && !used;
            const flashCls = flash && (flash.ok ? used : inp.wrong) ? (flash.ok ? " nl-flash" : " nl-flash-bad") : "";
            return (
              <g key={`${inp.key}${flashCls ? flashKey : ""}`} opacity={touches(tool, inp.key) ? 1 : 0.15} className="nl-link">
                <path
                  d={curve(pts)}
                  fill="none"
                  stroke={inp.wrong ? RUST : sketch ? RUST : ORANGE}
                  strokeOpacity={sketch ? 0.25 : inp.state === "faded" && !used ? 0.3 : 0.3 + 0.6 * inp.active}
                  strokeWidth={sketch ? 1 : 1.2 + 3.4 * inp.g + (used ? 0.8 : 0)}
                  strokeDasharray={sketch ? "2 5" : inp.state === "faded" && !used ? "5 5" : inp.wrong ? "4 4" : undefined}
                  strokeLinecap="round"
                  className={`nl-link${flashCls}`}
                />
                {!sketch && (
                  <circle
                    cx={syn.x}
                    cy={syn.y}
                    r={(L.narrow ? 2.4 : 3) + 2.6 * inp.g}
                    fill={CREAM}
                    stroke={inp.wrong ? RUST : ORANGE}
                    strokeOpacity={0.5 + 0.45 * inp.active}
                    strokeWidth={1 + 2.8 * inp.g}
                    className="nl-link"
                  />
                )}
              </g>
            );
          });
        })}

        {/* Axone: vom Werkzeug in den Topf, mit Lichtpunkten */}
        {TOOL_IDS.map((tool, i) => {
          const p = toolPos(tool);
          const tl = tools[tool];
          const pts = intoCircle({ x: p.x + L.toolR + 2, y: p.y }, pot, L.potR + 4, (2 - i) * 0.32);
          const syn = at(pts, 0.78);
          const flashCls = flash?.ok && tl.used ? " nl-flash" : "";
          return (
            <g key={`ax-${tool}${flashCls ? flashKey : ""}`} className="nl-link" opacity={!tl.used ? 0.25 : touches(tool) ? 1 : 0.2}>
              <path
                d={curve(pts)}
                fill="none"
                stroke={ORANGE}
                strokeOpacity={0.25 + 0.6 * tl.active}
                strokeWidth={(L.narrow ? 1.6 : 2) + 5 * tl.g}
                strokeLinecap="round"
                className={`nl-link${flashCls}`}
              />
              <circle cx={syn.x} cy={syn.y} r={(L.narrow ? 2.6 : 3.4) + 3 * tl.g} fill={CREAM} stroke={ORANGE} strokeWidth={1 + 3 * tl.g} strokeOpacity={0.4 + 0.5 * tl.active} />
              {tl.active > 0.3 && (
                <circle r={L.narrow ? 2.4 : 3} fill="#FFFFFF" stroke={ORANGE} strokeWidth={1} className="nl-dot" opacity={0.5 + 0.5 * tl.active}>
                  <animateMotion dur={`${(3.2 - 1.8 * tl.active).toFixed(2)}s`} begin={`${i * 0.5}s`} repeatCount="indefinite" path={curve(pts)} />
                </circle>
              )}
            </g>
          );
        })}

        {/* Zutaten */}
        {sorted.map((inp, row) => {
          const y = inY(row);
          const f: Focus = { kind: "input", key: inp.key };
          const on = same(f, focus);
          const avail = L.inX - L.inR - 12;
          const size = Math.max(9, Math.min(L.label, avail / (0.56 * Math.max(1, inp.label.length))));
          return (
            <g key={inp.key} {...handlers(f, inp.label)} opacity={touches(inp.tool, inp.key) ? (inp.state === "pruned" && inp.active < 0.5 ? 0.45 : 1) : 0.45}>
              {inp.active > 0.5 && <circle cx={L.inX} cy={y} r={L.inR + 6} fill={inp.wrong ? RUST : ORANGE} className="nl-pulse" style={pulse(inp.active)} />}
              <circle
                cx={L.inX}
                cy={y}
                r={L.inR}
                fill={CREAM}
                stroke={on ? ORANGE : inp.wrong ? RUST : INK}
                strokeOpacity={on || inp.wrong ? 1 : 0.35}
                strokeWidth={on ? 3 : 2}
                strokeDasharray={inp.state === "pruned" ? "3 3" : undefined}
                className="nl-ring"
              />
              <circle cx={L.inX} cy={y} r={Math.max(0, L.inR - 3.5) * Math.max(inp.g, inp.active > 0.5 ? 0.6 : 0)} fill={inp.wrong ? RUST : ORANGE} fillOpacity={0.9} />
              <text x={L.inX - L.inR - 8} y={y + size * 0.34} textAnchor="end" fill={inp.active > 0.5 ? INK : "#6B4A38"} style={{ fontSize: size, fontWeight: 700 }}>
                {inp.label}
              </text>
            </g>
          );
        })}

        {/* Werkzeuge */}
        {TOOL_IDS.map((id) => {
          const p = toolPos(id);
          const tl = tools[id];
          const f: Focus = { kind: "tool", id };
          const on = same(f, focus);
          return (
            <g key={id} {...handlers(f, `${tt(TOOLS[id].name)} – ${tt(TOOLS[id].skill)}`)} opacity={tl.used ? 1 : 0.4}>
              {tl.active > 0.05 && <circle cx={p.x} cy={p.y} r={L.toolR + 8} fill={ORANGE} className="nl-pulse" style={pulse(tl.active)} />}
              <circle cx={p.x} cy={p.y} r={L.toolR} fill={CREAM} stroke={on ? ORANGE : INK} strokeOpacity={on ? 1 : 0.3} strokeWidth={on ? 3 : 1.6} className="nl-ring" />
              <circle cx={p.x} cy={p.y} r={L.toolR * (0.35 + 0.6 * tl.active)} fill={ORANGE} fillOpacity={0.1 + 0.45 * tl.active} />
              <Icon id={id} x={p.x} y={p.y} size={L.toolR * 1.15} width={1.7} />
              <text x={p.x} y={p.y + L.toolR + (L.narrow ? 13 : 16)} textAnchor="middle" fill={INK} {...halo} style={{ fontSize: L.narrow ? 11.5 : 14, fontWeight: 700 }}>
                {tt(TOOLS[id].name)}
              </text>
              <text x={p.x} y={p.y + L.toolR + (L.narrow ? 25 : 31)} textAnchor="middle" fill={tl.setting ? ORANGE : RUST} {...halo} style={{ fontSize: L.narrow ? 10 : 12, fontWeight: tl.setting ? 700 : 500 }}>
                {tl.setting ?? tt(TOOLS[id].short)}
              </text>
            </g>
          );
        })}

        {/* Der Lenguini-Topf (Ausgang) */}
        <g {...handlers({ kind: "out" }, `${out.big} ${out.small}`)}>
          <circle cx={pot.x} cy={pot.y} r={L.potR + (L.narrow ? 9 : 12)} fill={ORANGE} className="nl-pulse" style={pulse(out.value)} />
          <circle
            cx={pot.x}
            cy={pot.y}
            r={L.potR}
            fill={CREAM}
            stroke={same({ kind: "out" }, focus) ? ORANGE : INK}
            strokeOpacity={same({ kind: "out" }, focus) ? 1 : 0.3}
            strokeWidth={same({ kind: "out" }, focus) ? 3 : 1.8}
            className="nl-ring"
          />
          <circle cx={pot.x} cy={pot.y} r={L.potR - 2} fill={ORANGE} fillOpacity={0.04 + 0.26 * out.value} />
          <Pot cx={pot.x} cy={pot.y} r={L.potR} heat={out.value} lettering={!L.narrow} />
          <text x={pot.x} y={pot.y + L.potR + (L.narrow ? 26 : 36)} textAnchor="middle" fill={INK} style={{ fontSize: L.narrow ? 17 : 24, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
            {out.big}
          </text>
          <text x={pot.x} y={pot.y + L.potR + (L.narrow ? 41 : 56)} textAnchor="middle" fill={RUST} style={{ fontSize: L.narrow ? 11 : 13.5, fontWeight: 600 }}>
            {out.small}
          </text>
        </g>
      </svg>
    </div>
  );
}

/** Der schwarze Lenguini-Topf aus dem Maskottchen-Bild; die Suppe wird mit der Aktivierung heißer. */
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
// Legende unter dem Netz
// ---------------------------------------------------------------------------
type GlyphKind = "word" | "tool" | "path" | "ring" | "axon" | "pot";

const LEGEND: Record<Lens, { glyph: GlyphKind; text: Text }[]> = {
  kitchen: [
    { glyph: "word", text: ["Zutat = Wort", "Ingredient = word"] },
    { glyph: "tool", text: ["Werkzeug = Grammatik", "Tool = grammar"] },
    { glyph: "path", text: ["Dicker Weg = oft richtig benutzt", "Thick path = often used correctly"] },
    { glyph: "pot", text: ["Topf = deine Geschichte", "Pot = your story"] },
  ],
  brain: [
    { glyph: "tool", text: ["Neuron – leuchtet, wenn es arbeitet", "Neuron – glows when it works"] },
    { glyph: "path", text: ["Dendriten – Signale kommen herein", "Dendrites – signals come in"] },
    { glyph: "axon", text: ["Axon – Signal geht weiter", "Axon – the signal moves on"] },
    { glyph: "ring", text: ["Synapse – dicker heißt stärker", "Synapse – thicker means stronger"] },
  ],
};

function LegendGlyph({ glyph }: { glyph: GlyphKind }) {
  const shapes: Record<GlyphKind, ReactNode> = {
    word: (
      <>
        <circle cx={14} cy={9} r={6} fill={CREAM} stroke={INK} strokeOpacity={0.4} strokeWidth={1.6} />
        <circle cx={14} cy={9} r={3} fill={ORANGE} />
      </>
    ),
    tool: (
      <>
        <circle cx={14} cy={9} r={8} fill={ORANGE} fillOpacity={0.25} />
        <circle cx={14} cy={9} r={6} fill={CREAM} stroke={INK} strokeOpacity={0.4} strokeWidth={1.4} />
        <circle cx={14} cy={9} r={3.5} fill={ORANGE} fillOpacity={0.6} />
      </>
    ),
    path: (
      <>
        <path d="M2 4 C10 4 14 9 26 9" fill="none" stroke={ORANGE} strokeOpacity={0.4} strokeWidth={1.2} />
        <path d="M2 15 C10 15 14 9 26 9" fill="none" stroke={ORANGE} strokeWidth={3.4} strokeLinecap="round" />
      </>
    ),
    ring: (
      <>
        <path d="M2 9h24" stroke={ORANGE} strokeWidth={2} />
        <circle cx={14} cy={9} r={5} fill={CREAM} stroke={ORANGE} strokeWidth={3} />
      </>
    ),
    axon: (
      <>
        <path d="M2 9h24" stroke={ORANGE} strokeWidth={4.5} strokeLinecap="round" strokeOpacity={0.8} />
        <circle cx={17} cy={9} r={2.6} fill="#FFFFFF" stroke={ORANGE} strokeWidth={1} />
      </>
    ),
    pot: <Icon id="pot" x={14} y={9} size={18} width={1.6} />,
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
