"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { pairKey, type Text } from "@/lib/neurolini/kitchen";
import { layoutNet, type LayoutSpace } from "@/lib/neurolini/net-layout";
import { useT } from "@/lib/i18n";
import { Icon } from "./icons";
import { useTweenedPositions } from "./useTweenedPositions";

/*
 * Das Netz eines Begriffs, zum Lesen gebaut. Das Wort ist der Knoten, die Linie die Verbindung –
 * mehr Zeichen gibt es nicht:
 *   gestrichelt, außen   noch lose: dieses Wort ist mit nichts verbunden
 *   Kontur               verbunden
 *   orange gefüllt       steckt im Projekt
 *   Linie                zwei Wörter, die im Satz aufeinanderfolgten; dicker = öfter
 * Verbundene Wörter rücken zusammen (lib/neurolini/net-layout.ts). Was gerade wichtig ist – der
 * Text, an dem man schreibt, die Frage beim Abruf – ist kräftig, der Rest tritt zurück.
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
const CREAM = "#FFFBF4";
const RUST = "#8F3A1F";

interface Layout {
  W: number;
  H: number;
  font: number;
  pad: number;
  line: number;
  wrap: number;
  hub: number;
  link: number;
  space: LayoutSpace;
}

const WIDE: Layout = {
  W: 640,
  H: 450,
  font: 15.5,
  pad: 13,
  line: 19,
  wrap: 16,
  hub: 46,
  link: 1,
  space: { name: "card-wide", x0: 6, y0: 6, x1: 634, y1: 444, cx: 320, cy: 225, ringX: 248, ringY: 180, hubX: 82, hubY: 74, rest: 158, gap: 14 },
};

const NARROW: Layout = {
  W: 360,
  H: 440,
  font: 12.5,
  pad: 10,
  line: 15.5,
  wrap: 13,
  hub: 32,
  link: 0.8,
  space: { name: "card-narrow", x0: 4, y0: 6, x1: 356, y1: 434, cx: 180, cy: 220, ringX: 124, ringY: 178, hubX: 54, hubY: 58, rest: 100, gap: 8 },
};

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
  summary,
  nodes,
  links,
  emphasis,
  solo,
  heat,
  focus,
  onFocus,
}: {
  core: string;
  /** Kurze Zählung über dem Netz, z. B. „8 Zutaten“, „5 Verbindungen“, „2 noch lose“. */
  summary: string[];
  nodes: NetNode[];
  links: NetLink[];
  /** Verbindungen, um die es gerade geht (pairKey) – der Rest tritt zurück. */
  emphasis?: ReadonlySet<string>;
  /** Beim Abruf: nur dieses Wortpaar zeigen, alles andere tritt ganz zurück. */
  solo?: readonly [string, string];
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
  const center = { x: L.space.cx, y: L.space.cy };
  const measured = nodes.map((node) => {
    const lines = wrapLabel(node.label, L.wrap);
    const longest = Math.max(...lines.map((x) => x.length));
    return { id: node.label, lines, w: longest * L.font * 0.56 + L.pad * 2, h: lines.length * L.line + L.pad * 0.95 };
  });
  const target = layoutNet(measured, links, L.space);
  const pos = useTweenedPositions(target, center);
  const at = (id: string) => pos.get(id) ?? target.get(id) ?? center;

  const partners = (label: string) => links.filter((l) => l.w > 0 && (l.a === label || l.b === label)).map((l) => (l.a === label ? l.b : l.a));
  const near = focus ? new Set([focus, ...partners(focus)]) : solo ? new Set(solo) : null;
  const soloKey = solo ? pairKey(solo[0], solo[1]) : null;
  const hasEmphasis = Boolean(emphasis && emphasis.size);

  return (
    <div ref={wrapRef} className="w-full">
      <style>{`
        .nl-grow { stroke-dasharray: 1; stroke-dashoffset: 1; animation: nlGrow 0.8s ease-out forwards; }
        @keyframes nlGrow { to { stroke-dashoffset: 0; } }
        .nl-pop { transform-box: fill-box; transform-origin: center; animation: nlPop .45s cubic-bezier(.3,1.5,.5,1); }
        @keyframes nlPop { from { transform: scale(0.3); opacity: 0; } }
        .nl-halo { animation: nlHalo 1.8s ease-in-out infinite; }
        @keyframes nlHalo { 0%,100% { opacity: .18; } 50% { opacity: .5; } }
        .nl-fade { transition: opacity 300ms ease, stroke-width 500ms ease; }
        [data-motion="reduce"] .nl-pop, [data-motion="reduce"] .nl-halo { animation: none; }
        [data-motion="reduce"] .nl-grow { animation: none; stroke-dasharray: none; stroke-dashoffset: 0; }
        .nl-node:focus-visible .nl-pill { stroke: ${INK}; stroke-width: 2.5; }
      `}</style>

      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs font-semibold text-[#6B3B24]">
        {summary.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>

      <svg viewBox={`0 0 ${L.W} ${L.H}`} className="mt-1 h-auto w-full select-none" role="group" aria-label={t(`Das Netz zum Begriff ${core}`, `The network around ${core}`)} onMouseLeave={() => onFocus(null)}>
        {/* Der Begriff */}
        <g aria-hidden="true">
          <circle cx={center.x} cy={center.y} r={L.hub + 12} fill={ORANGE} opacity={0.06 + 0.16 * heat} />
          <circle cx={center.x} cy={center.y} r={L.hub} fill={CREAM} stroke={ORANGE} strokeOpacity={0.35 + 0.6 * heat} strokeWidth={2} />
          <Icon id="pot" x={center.x} y={center.y - L.hub * 0.42} size={L.hub * 0.42} width={1.6} />
          <text x={center.x} y={center.y + L.hub * 0.26} textAnchor="middle" fill={INK} className="font-serif" style={{ fontSize: Math.min(L.hub * 0.42, ((L.hub * 1.75) / Math.max(core.length, 1)) * 1.75), fontWeight: 700 }}>
            {core}
          </text>
        </g>

        {/* Verbindungen */}
        {links.map((l) => {
          const a = at(l.a);
          const b = at(l.b);
          if (!pos.has(l.a) && !target.has(l.a)) return null;
          if (!pos.has(l.b) && !target.has(l.b)) return null;
          const key = pairKey(l.a, l.b);
          const faded = l.w <= 0;
          const strong = focus ? l.a === focus || l.b === focus : soloKey ? key === soloKey : !hasEmphasis || emphasis!.has(key);
          const w = Math.max(1, Math.min(l.w, 5));
          const opacity = (focus || soloKey) && !strong ? 0.1 : strong ? (faded ? 0.5 : 0.92) : 0.28;
          return (
            <g key={key} className="nl-fade" opacity={opacity}>
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={faded ? RUST : ORANGE}
                strokeWidth={faded ? 1.4 : (0.6 + 1.7 * w) * L.link}
                strokeDasharray={faded ? "4 6" : undefined}
                strokeLinecap="round"
                pathLength={faded ? undefined : 1}
                className={faded ? "nl-fade" : "nl-grow nl-fade"}
              />
              {focus && strong && !faded && (
                <g>
                  <circle cx={(a.x + b.x) / 2} cy={(a.y + b.y) / 2} r={narrow ? 8 : 10} fill={CREAM} stroke={ORANGE} strokeWidth={1.5} />
                  <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 + (narrow ? 3 : 3.8)} textAnchor="middle" fill={RUST} style={{ fontSize: narrow ? 9 : 11, fontWeight: 700 }}>
                    {l.w}×
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Wörter */}
        {nodes.map((node, i) => {
          const m = measured[i];
          const p = at(node.label);
          const loose = node.degree === 0 && !node.project;
          const on = focus === node.label;
          const dim = near && !near.has(node.label);
          const fill = node.project ? ORANGE : loose ? CREAM : "#FFF1E2";
          const ink = node.project ? "#FFFFFF" : node.pruned ? RUST : INK;
          return (
            <g
              key={node.label}
              role="button"
              tabIndex={0}
              aria-label={node.label}
              className="nl-node nl-fade"
              style={{ cursor: "pointer", outline: "none" }}
              opacity={node.pruned ? 0.4 : dim ? 0.25 : 1}
              transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}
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
                {node.active && <rect x={-m.w / 2 - 6} y={-m.h / 2 - 6} width={m.w + 12} height={m.h + 12} rx={m.h / 2 + 6} fill={ORANGE} className="nl-halo" />}
                <rect
                  x={-m.w / 2}
                  y={-m.h / 2}
                  width={m.w}
                  height={m.h}
                  rx={Math.min(m.h / 2, 16)}
                  fill={fill}
                  stroke={on ? INK : loose ? RUST : ORANGE}
                  strokeOpacity={on ? 1 : loose ? 0.45 : 1}
                  strokeWidth={on ? 2.5 : loose ? 1.4 : 2}
                  strokeDasharray={loose ? "4 4" : undefined}
                  className="nl-pill"
                />
                <text textAnchor="middle" fill={ink} fillOpacity={loose && !on ? 0.7 : 1} style={{ fontSize: L.font, fontWeight: loose ? 500 : 700 }}>
                  {m.lines.map((line, k) => (
                    <tspan key={k} x={0} y={(k - (m.lines.length - 1) / 2) * L.line + L.font * 0.35}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Die Verbindungen als Liste: stärkste zuerst, dazu was noch lose ist. Für die Gehirn-Ansicht, in der die Bühne das Netz zeigt. */
export function LinkList({
  lens,
  nodes,
  links,
  emphasis,
  focus,
  onFocus,
  lang,
}: {
  lens: Lens;
  nodes: NetNode[];
  links: NetLink[];
  emphasis?: ReadonlySet<string>;
  focus: string | null;
  onFocus: (label: string | null) => void;
  lang: string;
}) {
  const t = useT();
  const live = links.filter((l) => l.w > 0).sort((a, b) => b.w - a.w || a.a.localeCompare(b.a));
  const shown = live.slice(0, 8);
  const loose = nodes.filter((n) => n.degree === 0 && !n.pruned);
  return (
    <div className="px-1">
      <h5 className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/65">
        {lens === "brain" ? t("Deine Synapsen", "Your synapses") : t("Deine Verbindungen", "Your links")}
      </h5>
      {live.length === 0 ? (
        <p className="mt-2 text-sm leading-6 text-[#3A1D12]/65">
          {t("Noch keine. Sobald zwei Zutaten im Satz aufeinanderfolgen, entsteht hier die erste.", "None yet. As soon as two ingredients follow each other in a sentence, the first one appears here.")}
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {shown.map((l) => {
            const key = pairKey(l.a, l.b);
            const on = focus === l.a || focus === l.b;
            const now = emphasis?.has(key);
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => onFocus(l.a)}
                  onMouseEnter={() => onFocus(l.a)}
                  onMouseLeave={() => onFocus(null)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F26A21] ${on ? "bg-[#FDE3C8]" : now ? "bg-[#FFF1E2]" : "hover:bg-[#FFF1E2]"}`}
                >
                  <span lang={lang} className="min-w-0 flex-1 truncate font-semibold text-[#1C120C]">
                    {l.a} <span className="font-normal text-[#8F3A1F]/60">–</span> {l.b}
                  </span>
                  <span className="flex shrink-0 gap-0.5" aria-label={t(`${l.w}-mal`, `${l.w} times`)}>
                    {[0, 1, 2, 3].map((k) => (
                      <span key={k} className={`h-2 w-2 rounded-full ${k < l.w ? "bg-[#F26A21]" : "bg-[#8F3A1F]/12"}`} />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {live.length > shown.length && (
        <p className="mt-1 px-2 text-xs text-[#3A1D12]/55">
          {t(`und ${live.length - shown.length} weitere`, `and ${live.length - shown.length} more`)}
        </p>
      )}
      {loose.length > 0 && (
        <p className="mt-3 px-2 text-xs leading-5 text-[#6B3B24]">
          <span className="font-semibold">{t("Noch lose:", "Still loose:")}</span> <span lang={lang}>{loose.map((n) => n.label).join(", ")}</span>
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Legende – je Erklär-Ebene andere Wörter, dieselben Zeichen
// ---------------------------------------------------------------------------
type GlyphKind = "loose" | "linked" | "line" | "project";

const LEGEND: Record<Lens, { glyph: GlyphKind; text: Text }[]> = {
  kitchen: [
    { glyph: "loose", text: ["noch lose", "still loose"] },
    { glyph: "linked", text: ["verbunden", "linked"] },
    { glyph: "line", text: ["dicker = öfter zusammen erklärt", "thicker = explained together more often"] },
    { glyph: "project", text: ["steckt im Projekt", "in the project"] },
  ],
  brain: [
    { glyph: "loose", text: ["Neuron ohne Synapse", "neuron without a synapse"] },
    { glyph: "linked", text: ["verbundenes Neuron", "connected neuron"] },
    { glyph: "line", text: ["Synapse: dicker = öfter zusammen gefeuert", "synapse: thicker = fired together more often"] },
    { glyph: "project", text: ["im Projekt gefestigt", "consolidated in the project"] },
  ],
};

function LegendGlyph({ glyph }: { glyph: GlyphKind }) {
  const pill = (fill: string, stroke: string, dash?: string) => <rect x={1.5} y={2.5} width={25} height={13} rx={6.5} fill={fill} stroke={stroke} strokeWidth={1.6} strokeDasharray={dash} />;
  const shapes: Record<GlyphKind, ReactNode> = {
    loose: pill(CREAM, RUST, "3 3"),
    linked: pill("#FFF1E2", ORANGE),
    line: (
      <>
        <path d="M2 14 L12 8" stroke={ORANGE} strokeWidth={1.6} strokeLinecap="round" />
        <path d="M14 13 L26 5" stroke={ORANGE} strokeWidth={4.6} strokeLinecap="round" />
      </>
    ),
    project: pill(ORANGE, ORANGE),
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
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#3A1D12]/75">
      {LEGEND[lens].map((item) => (
        <li key={item.text[0]} className="flex items-center gap-1.5">
          <LegendGlyph glyph={item.glyph} />
          {t(item.text[0], item.text[1])}
        </li>
      ))}
    </ul>
  );
}
