"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { SHELVES, SPICES, TOOL_IDS, TOOLS, type NetResult, type SpiceId, type Spices, type Text, type ToolId } from "@/lib/neurolini/kitchen";
import { useT } from "@/lib/i18n";
import { Icon } from "./icons";

/*
 * Die Küche als neuronales Netz – drei Spalten, sonst nichts:
 *   Zutaten (Wörter) → Werkzeuge (Messer, Schüssel, Pfanne) → Lenguini-Topf
 * Bildsprache nach der Neurolini-Syntax:
 *   Neuron      → leuchtender Kreis, pulsiert mit seiner Aktivierung
 *   Dendriten   → feine Linien, die trichterförmig in ein Werkzeug laufen
 *   Axon        → dickere Linie vom Werkzeug zum Topf, mit wandernden Lichtpunkten
 *   Synapse     → Ring auf der Linie; seine Dicke zeigt das Gewicht
 *   Plastizität → Wege werden beim Üben dicker, verblassen ohne Übung, verschwinden (Pruning)
 *   Gewürze     → Bias: Gläser über dem Topf, die hineinrieseln
 */

export type Lens = 1 | 2 | 3;
export type Focus = { kind: "word"; en: string } | { kind: "tool"; id: ToolId } | { kind: "out" } | { kind: "spice"; id: SpiceId };

const ORANGE = "#F26A21";
const INK = "#2A1810";
const CREAM = "#FFF9F1";
const RUST = "#8F3A1F";

interface Layout {
  W: number;
  H: number;
  headY: number;
  headX: [number, number, number];
  wordX: number;
  wordY0: number;
  wordGap: number;
  wordR: number;
  label: number;
  toolX: number;
  toolY: number[];
  toolR: number;
  potX: number;
  potY: number;
  potR: number;
  jarY: number;
  jarX: number[];
  jarR: number;
  narrow: boolean;
}

const WIDE: Layout = {
  W: 720,
  H: 430,
  headY: 30,
  headX: [124, 380, 592],
  wordX: 172,
  wordY0: 72,
  wordGap: 47,
  wordR: 12,
  label: 17,
  toolX: 380,
  toolY: [118, 238, 358],
  toolR: 31,
  potX: 592,
  potY: 238,
  potR: 62,
  jarY: 104,
  jarX: [536, 592, 648],
  jarR: 14,
  narrow: false,
};

const NARROW: Layout = {
  W: 360,
  H: 410,
  headY: 22,
  headX: [58, 200, 304],
  wordX: 96,
  wordY0: 58,
  wordGap: 46,
  wordR: 10,
  label: 14,
  toolX: 200,
  toolY: [112, 222, 332],
  toolR: 23,
  potX: 304,
  potY: 222,
  potR: 42,
  jarY: 96,
  jarX: [270, 304, 338],
  jarR: 10,
  narrow: true,
};

const HEADS: Record<Lens, [Text, Text, Text]> = {
  1: [["Zutaten", "Ingredients"], ["Werkzeuge", "Tools"], ["Lenguini-Topf", "Lenguini pot"]],
  2: [["Eingänge", "Inputs"], ["Neuronen", "Neurons"], ["Ausgang", "Output"]],
  3: [["Input", "Input"], ["Hidden Layer", "Hidden layer"], ["Output", "Output"]],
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
  net: NetResult;
  lens: Lens;
  spices: Spices;
  focus: Focus | null;
  onFocus: (f: Focus) => void;
  /** Gerade geübtes Wort: sein Weg leuchtet kurz auf. */
  flash: { en: string; correct: boolean; n: number } | null;
}

export function KitchenNetwork({ net, lens, spices, focus, onFocus, flash }: Props) {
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
  const words = TOOL_IDS.flatMap((tool) => net.inputs.filter((i) => i.tool === tool));
  const toolPos = (id: ToolId): Pt => ({ x: L.toolX, y: L.toolY[TOOL_IDS.indexOf(id)] });
  const pot = { x: L.potX, y: L.potY };

  const isFocus = (f: Focus) => focus !== null && JSON.stringify(focus) === JSON.stringify(f);
  const dimmed = (word: string, tool: ToolId) =>
    focus !== null &&
    !(
      (focus.kind === "word" && focus.en === word) ||
      (focus.kind === "tool" && focus.id === tool)
    );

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
      "--o0": (0.15 + 0.3 * a).toFixed(2),
      "--o1": (0.25 + 0.55 * a).toFixed(2),
      "--d": `${(2.8 - 1.4 * a).toFixed(2)}s`,
    }) as CSSProperties;

  // Schmal ist „Lenguini-Topf“ zu lang für die Spalte.
  const heads: Text[] = L.narrow && lens === 1 ? [HEADS[1][0], HEADS[1][1], ["Topf", "Pot"]] : HEADS[lens];

  return (
    <div ref={wrapRef} className="w-full">
      <style>{`
        .nl-pulse { transform-box: fill-box; transform-origin: center; animation: nlPulse var(--d) ease-in-out infinite; }
        @keyframes nlPulse { 0%,100% { transform: scale(1); opacity: var(--o0); } 50% { transform: scale(var(--s)); opacity: var(--o1); } }
        .nl-link { transition: stroke-width 700ms ease, stroke-opacity 700ms ease, opacity 300ms ease; }
        .nl-flash { animation: nlFlash 1.2s ease-out; }
        @keyframes nlFlash { 0% { stroke-opacity: 1; stroke-width: 5; } 100% { } }
        .nl-flash-bad { animation: nlFlashBad 1.2s ease-out; }
        @keyframes nlFlashBad { 0% { stroke: ${RUST}; stroke-opacity: .9; stroke-dasharray: 3 4; } 100% { } }
        .nl-sprinkle { animation: nlSprinkle 1.4s linear infinite; }
        @keyframes nlSprinkle { to { stroke-dashoffset: -12; } }
        .nl-steam { transform-box: fill-box; animation: nlSteam 3.2s ease-in-out infinite; }
        @keyframes nlSteam { 0% { transform: translateY(4px); opacity: 0; } 40% { opacity: var(--o, .6); } 100% { transform: translateY(-6px); opacity: 0; } }
        [data-motion="reduce"] .nl-pulse, [data-motion="reduce"] .nl-flash, [data-motion="reduce"] .nl-flash-bad,
        [data-motion="reduce"] .nl-sprinkle, [data-motion="reduce"] .nl-steam { animation: none; }
        [data-motion="reduce"] .nl-dot { display: none; }
        .nl-node:focus-visible .nl-ring { stroke: ${ORANGE}; stroke-width: 3; stroke-opacity: 1; }
      `}</style>
      <svg viewBox={`0 0 ${L.W} ${L.H}`} className="h-auto w-full select-none" role="group" aria-label={t("Lenguinis Küche als neuronales Netz", "Lenguini's kitchen as a neural network")}>
        {/* Spaltenköpfe */}
        {heads.map((h, i) => (
          <text
            key={i}
            x={L.headX[i]}
            y={L.headY}
            textAnchor="middle"
            fill={RUST}
            style={{ fontSize: L.narrow ? 11 : 13, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.7 }}
          >
            {tt(h)}
          </text>
        ))}

        {/* Dendriten: jede Zutat läuft in ihr Werkzeug, mit einer Synapse unterwegs */}
        {TOOL_IDS.map((tool) => {
          const own = words.filter((w) => w.tool === tool);
          const step = Math.min(0.3, 1.1 / Math.max(1, own.length));
          return own.map((inp, k) => {
            const row = words.indexOf(inp);
            const from = { x: L.wordX + L.wordR + 3, y: L.wordY0 + row * L.wordGap };
            const pts = intoCircle(from, toolPos(tool), L.toolR + 2, ((own.length - 1) / 2 - k) * step);
            if (inp.state === "pruned") return null;
            const isNew = inp.state === "new";
            const faded = inp.state === "faded";
            const wn = Math.min(1, (inp.g - 0.4) / 1.2);
            const syn = at(pts, 0.5);
            const isFlash = flash?.en === inp.word.en;
            return (
              <g key={`${inp.word.en}${isFlash ? `#${flash.n}` : ""}`} className="nl-link" opacity={dimmed(inp.word.en, tool) ? 0.15 : 1}>
                <path
                  d={curve(pts)}
                  fill="none"
                  stroke={isNew ? RUST : ORANGE}
                  strokeOpacity={isNew ? 0.22 : faded ? 0.35 : 0.35 + 0.55 * inp.x}
                  strokeWidth={isNew ? 1 : 1.2 + 3 * wn * (faded ? 0.5 : 1) + 1.2 * inp.x}
                  strokeDasharray={isNew ? "2 5" : faded ? "5 5" : undefined}
                  strokeLinecap="round"
                  className={`nl-link${isFlash ? (flash.correct ? " nl-flash" : " nl-flash-bad") : ""}`}
                />
                {!isNew && (
                  <circle
                    cx={syn.x}
                    cy={syn.y}
                    r={(L.narrow ? 2.6 : 3.2) + 2.4 * wn}
                    fill={CREAM}
                    stroke={ORANGE}
                    strokeOpacity={faded ? 0.45 : 0.95}
                    strokeWidth={1 + 2.6 * wn * (faded ? 0.5 : 1)}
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
          const a = net.h[tool];
          const pts = intoCircle({ x: p.x + L.toolR + 2, y: p.y }, pot, L.potR + 4, (1 - i) * 0.5);
          const syn = at(pts, 0.78);
          const dim = focus !== null && !(focus.kind === "tool" && focus.id === tool) && focus.kind !== "out";
          return (
            <g key={`ax-${tool}`} className="nl-link" opacity={dim ? 0.2 : 1}>
              <path d={curve(pts)} fill="none" stroke={ORANGE} strokeOpacity={0.25 + 0.65 * a} strokeWidth={(L.narrow ? 2 : 2.6) + 4.5 * a} strokeLinecap="round" className="nl-link" />
              <circle cx={syn.x} cy={syn.y} r={(L.narrow ? 3 : 4) + 3 * net.share[tool]} fill={CREAM} stroke={ORANGE} strokeWidth={1 + 3 * net.share[tool]} />
              {a > 0.15 && (
                <circle r={L.narrow ? 2.4 : 3} fill="#FFFFFF" stroke={ORANGE} strokeWidth={1} className="nl-dot" opacity={0.5 + 0.5 * a}>
                  <animateMotion dur={`${(3.2 - 1.8 * a).toFixed(2)}s`} begin={`${i * 0.7}s`} repeatCount="indefinite" path={curve(pts)} />
                </circle>
              )}
            </g>
          );
        })}

        {/* Gewürze (Bias): rieseln von oben in den Topf */}
        {!L.narrow && (
          <text x={L.potX} y={L.jarY - L.jarR - 16} textAnchor="middle" fill={RUST} style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.6 }}>
            {lens === 3 ? "Bias b" : t("Gewürze", "Spices")}
          </text>
        )}
        {(["say", "brave", "culture"] as SpiceId[]).map((id, i) => {
          const x = L.jarX[i];
          const y = L.jarY;
          const v = spices[id];
          const f: Focus = { kind: "spice", id };
          const target = { x: pot.x + (x - pot.x) * 0.45, y: pot.y - L.potR + 6 };
          return (
            <g key={id} {...handlers(f, `${tt(SPICES[id].name)}: ${Math.round(v * 100)} %`)} opacity={focus && !isFocus(f) && focus.kind !== "out" ? 0.45 : 1}>
              <line
                x1={x}
                y1={y + L.jarR + 4}
                x2={target.x}
                y2={target.y}
                stroke={SPICES[id].color}
                strokeOpacity={0.2 + 0.7 * v}
                strokeWidth={1.5 + 1.5 * v}
                strokeDasharray="1.5 4.5"
                strokeLinecap="round"
                className={v > 0.02 ? "nl-sprinkle" : undefined}
              />
              <circle cx={x} cy={y} r={L.jarR + 3} fill={CREAM} stroke={isFocus(f) ? ORANGE : SPICES[id].color} strokeWidth={isFocus(f) ? 2.4 : 1.4} className="nl-ring" />
              <rect x={x - L.jarR + 3} y={y + L.jarR - 3 - (2 * L.jarR - 6) * v} width={2 * L.jarR - 6} height={(2 * L.jarR - 6) * v} rx={2} fill={SPICES[id].color} fillOpacity={0.7} />
              <Icon id="jar" x={x} y={y} size={L.jarR * 1.5} width={1.4} />
            </g>
          );
        })}

        {/* Zutaten */}
        {words.map((inp, row) => {
          const y = L.wordY0 + row * L.wordGap;
          const f: Focus = { kind: "word", en: inp.word.en };
          const pruned = inp.state === "pruned";
          const on = isFocus(f);
          return (
            <g key={inp.word.en} {...handlers(f, `${inp.word.en} – ${inp.word.de}`)} opacity={pruned ? 0.4 : focus && !on && !(focus.kind === "tool" && focus.id === inp.tool) ? 0.55 : 1}>
              {inp.x > 0.05 && <circle cx={L.wordX} cy={y} r={L.wordR + 6} fill={ORANGE} className="nl-pulse" style={pulse(inp.x)} />}
              <circle
                cx={L.wordX}
                cy={y}
                r={L.wordR}
                fill={CREAM}
                stroke={on ? ORANGE : SHELVES[inp.word.shelf].color}
                strokeWidth={on ? 3 : 2.2}
                strokeDasharray={pruned ? "3 3" : undefined}
                className="nl-ring"
              />
              <circle cx={L.wordX} cy={y} r={Math.max(0, L.wordR - 3.5) * inp.x} fill={ORANGE} fillOpacity={0.9} />
              <text x={L.wordX - L.wordR - 9} y={y + L.label * 0.34} textAnchor="end" fill={INK} style={{ fontSize: L.label, fontWeight: 700 }}>
                {inp.word.en}
              </text>
            </g>
          );
        })}

        {/* Werkzeuge */}
        {TOOL_IDS.map((id) => {
          const p = toolPos(id);
          const a = net.h[id];
          const f: Focus = { kind: "tool", id };
          const on = isFocus(f);
          const sub = lens === 1 ? tt(TOOLS[id].skill) : lens === 2 ? t("Neuron", "Neuron") : `a = ${a.toFixed(2)}`;
          return (
            <g key={id} {...handlers(f, `${tt(TOOLS[id].name)} – ${tt(TOOLS[id].skill)}`)}>
              <circle cx={p.x} cy={p.y} r={L.toolR + 9} fill={ORANGE} className="nl-pulse" style={pulse(a)} />
              <circle cx={p.x} cy={p.y} r={L.toolR} fill={CREAM} stroke={on ? ORANGE : INK} strokeOpacity={on ? 1 : 0.3} strokeWidth={on ? 3 : 1.6} className="nl-ring" />
              <circle cx={p.x} cy={p.y} r={L.toolR * (0.35 + 0.6 * a)} fill={ORANGE} fillOpacity={0.12 + 0.45 * a} />
              <Icon id={id} x={p.x} y={p.y} size={L.toolR * 1.1} width={1.7} />
              <text x={p.x} y={p.y + L.toolR + (L.narrow ? 16 : 21)} textAnchor="middle" fill={INK} style={{ fontSize: L.narrow ? 12.5 : 15, fontWeight: 700 }}>
                {tt(TOOLS[id].name)}
              </text>
              <text
                x={p.x}
                y={p.y + L.toolR + (L.narrow ? 30 : 38)}
                textAnchor="middle"
                fill={RUST}
                style={{ fontSize: L.narrow ? 11 : 13, fontFamily: lens === 3 ? "ui-monospace, monospace" : undefined }}
              >
                {sub}
              </text>
            </g>
          );
        })}

        {/* Der Lenguini-Topf (Ausgabe) */}
        <g {...handlers({ kind: "out" }, `${t("Gespräch", "Conversation")}: ${Math.round(net.y * 100)} %`)}>
          <circle cx={pot.x} cy={pot.y} r={L.potR + 12} fill={ORANGE} className="nl-pulse" style={pulse(net.y)} />
          <circle cx={pot.x} cy={pot.y} r={L.potR} fill={CREAM} stroke={isFocus({ kind: "out" }) ? ORANGE : INK} strokeOpacity={isFocus({ kind: "out" }) ? 1 : 0.3} strokeWidth={isFocus({ kind: "out" }) ? 3 : 1.8} className="nl-ring" />
          <circle cx={pot.x} cy={pot.y} r={L.potR - 2} fill={ORANGE} fillOpacity={0.04 + 0.26 * net.y} />
          <Pot cx={pot.x} cy={pot.y} r={L.potR} heat={net.y} lettering={!L.narrow} />
          <text x={pot.x} y={pot.y + L.potR + (L.narrow ? 24 : 32)} textAnchor="middle" fill={INK} style={{ fontSize: L.narrow ? 17 : 24, fontWeight: 800, fontVariantNumeric: "tabular-nums", fontFamily: lens === 3 ? "ui-monospace, monospace" : undefined }}>
            {lens === 3 ? `y = ${net.y.toFixed(2)}` : `${Math.round(net.y * 100)} %`}
          </text>
          <text x={pot.x} y={pot.y + L.potR + (L.narrow ? 41 : 54)} textAnchor="middle" fill={RUST} style={{ fontSize: L.narrow ? 11.5 : 14, fontWeight: 600 }}>
            {lens === 2 ? t("Sprechen", "Speaking") : t("Gesprächsbereit", "Ready to talk")}
          </text>
        </g>
      </svg>
    </div>
  );
}

/** Der schwarze Lenguini-Topf aus dem Maskottchen-Bild, mit Suppe, die mit der Aktivierung heißer wird. */
function Pot({ cx, cy, r, heat, lettering }: { cx: number; cy: number; r: number; heat: number; lettering: boolean }) {
  const w = r * 1.3;
  const x0 = cx - w / 2;
  const top = cy + r * 0.02;
  const bottom = cy + r * 0.58;
  const rad = r * 0.18;
  const body = `M${x0} ${top} V${bottom - rad} Q${x0} ${bottom} ${x0 + rad} ${bottom} H${x0 + w - rad} Q${x0 + w} ${bottom} ${x0 + w} ${bottom - rad} V${top} Z`;
  return (
    <g aria-hidden="true">
      {heat > 0.2 &&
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
      {lettering && (
        <text x={cx} y={top + r * 0.36} textAnchor="middle" fill={CREAM} style={{ fontSize: r * 0.17, fontWeight: 800, letterSpacing: "0.06em" }}>
          LENGUINI
        </text>
      )}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Legende unter dem Netz – je Erklär-Level andere Wörter, dieselben Zeichen
// ---------------------------------------------------------------------------
type Glyph = "word" | "tool" | "path" | "ring" | "axon" | "jar";

const LEGEND: Record<Lens, { glyph: Glyph; text: Text }[]> = {
  1: [
    { glyph: "word", text: ["Zutat = ein Wort", "Ingredient = a word"] },
    { glyph: "tool", text: ["Werkzeug = eine Fähigkeit", "Tool = a skill"] },
    { glyph: "path", text: ["Dicker Weg = gut geübt", "Thick path = well practised"] },
    { glyph: "jar", text: ["Gewürz = Aussprache, Mut, Kultur", "Spice = pronunciation, courage, culture"] },
  ],
  2: [
    { glyph: "tool", text: ["Neuron – leuchtet, wenn es arbeitet", "Neuron – glows when it works"] },
    { glyph: "path", text: ["Dendriten – Signale kommen herein", "Dendrites – signals come in"] },
    { glyph: "axon", text: ["Axon – Signal geht weiter", "Axon – the signal moves on"] },
    { glyph: "ring", text: ["Synapse – dicker heißt stärker", "Synapse – thicker means stronger"] },
  ],
  3: [
    { glyph: "tool", text: ["Knoten: a = σ(Σ w·x + b)", "Node: a = σ(Σ w·x + b)"] },
    { glyph: "word", text: ["Eingabe x = Frische des Worts", "Input x = how fresh the word is"] },
    { glyph: "ring", text: ["Gewicht w = Ringdicke", "Weight w = ring thickness"] },
    { glyph: "jar", text: ["Bias b = Gewürze", "Bias b = spices"] },
  ],
};

function GlyphIcon({ glyph }: { glyph: Glyph }) {
  const shapes: Record<Glyph, ReactNode> = {
    word: (
      <>
        <circle cx={14} cy={9} r={6} fill={CREAM} stroke={RUST} strokeWidth={1.8} />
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
    jar: <Icon id="jar" x={14} y={9} size={17} width={1.4} />,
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
          <GlyphIcon glyph={item.glyph} />
          <span className={lens === 3 && item.glyph === "tool" ? "font-mono" : undefined}>{t(item.text[0], item.text[1])}</span>
        </li>
      ))}
    </ul>
  );
}
