"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { BRAINSTEM_D, BRAIN_OUTLINE_D, CENTRAL_D, CEREBELLUM_D, FOLIA_D, GYRI_D, SYLVIAN_D, insideBrain, type Pt } from "@/lib/neuro/brain-shape";
import { ACTIVITY, CORE, DEEP, HIPPOCAMPUS_D, MESH, METHODS, PATHWAY_D, PHASE_NOTE, REGION_NAME, REGION_SHAPE, type Phase, type Region } from "@/lib/neurolini/brain";
import type { Dish } from "@/lib/neurolini/dishes";
import { pairKey } from "@/lib/neurolini/kitchen";
import type { Text } from "@/lib/neurolini/lang";
import { layoutNet, type LayoutSpace } from "@/lib/neurolini/net-layout";
import { useT } from "@/lib/i18n";
import type { NetLink } from "./ConceptNet";
import { wrapJar, type Jar } from "./KitchenStage";
import { useTweenedPositions } from "./useTweenedPositions";

/*
 * Lenguinis Gehirn: dieselbe Arbeit wie in der Küche, so gezeigt, wie sie im Gehirn aussieht.
 * Die Zutaten sind Neuronen im Großhirn, mit Namensschild. Eine Linie ist eine Synapse – je öfter
 * zusammen erklärt, desto dicker; verbundene Neuronen rücken zusammen, was noch lose ist, bleibt am
 * Rand (lib/neurolini/net-layout.ts). Was gerade wichtig ist, ist kräftig, der Rest tritt zurück.
 * Darunter arbeiten die Areale der gewählten Technik (lib/neurolini/brain.ts):
 * Temporallappen beim Sammeln, Broca und Wernicke beim Erklären, Amygdala und Hippocampus im
 * Projekt, präfrontaler Cortex und Hippocampus beim Abruf. Die Tafel links nennt sie.
 *
 * Gleiche Maße wie die Küche (breit 1200×500, schmal 600×852), damit beim Umschalten nichts
 * springt. Tigerfarben auf Tintenbraun.
 */

const BG = "#1C120C";
const PANEL = "#2A1810";
const CREAM = "#FFF1E2";
const AMBER = "#F9C89A";
const ORANGE = "#F26A21";
const RUST = "#8F3A1F";

type Anchor = "start" | "middle" | "end";

interface Layout {
  w: number;
  h: number;
  /** Hirn-Koordinaten → Szene: x·k + tx, y·k + ty. */
  k: number;
  tx: number;
  ty: number;
  board: { x: number; y: number; w: number };
  bubble: { x: number; y: number; w: number; h: number };
  avatar: { x: number; y: number; r: number };
  labels: Record<Region, { x: number; y: number; anchor: Anchor; to: Pt }>;
  font: { label: number; region: number; kicker: number; title: number; row: number; sub: number; note: number; core: number };
  soma: number;
  narrow: boolean;
}

const WIDE: Layout = {
  w: 1200,
  h: 500,
  k: 1.3,
  tx: 314.7,
  ty: -92.4,
  board: { x: 28, y: 26, w: 268 },
  bubble: { x: 28, y: 290, w: 268, h: 96 },
  avatar: { x: 64, y: 436, r: 30 },
  labels: {
    pfc: { x: 92, y: 140, anchor: "end", to: [150, 170] },
    broca: { x: 212, y: 302, anchor: "middle", to: [278, 258] },
    wernicke: { x: 556, y: 268, anchor: "start", to: [414, 288] },
    temporal: { x: 300, y: 400, anchor: "middle", to: [326, 350] },
    amygdala: { x: 238, y: 352, anchor: "end", to: [284, 326] },
    hippocampus: { x: 378, y: 414, anchor: "end", to: [352, 346] },
  },
  font: { label: 12.5, region: 12, kicker: 10.5, title: 17, row: 12.5, sub: 11, note: 11.5, core: 17 },
  soma: 6.5,
  narrow: false,
};

const NARROW: Layout = {
  w: 600,
  h: 852,
  k: 1.25,
  tx: -113.5,
  ty: -92,
  board: { x: 20, y: 462, w: 560 },
  bubble: { x: 112, y: 748, w: 468, h: 90 },
  avatar: { x: 60, y: 793, r: 38 },
  labels: {
    pfc: { x: 104, y: 300, anchor: "start", to: [168, 236] },
    broca: { x: 104, y: 300, anchor: "start", to: [276, 258] },
    wernicke: { x: 562, y: 430, anchor: "end", to: [404, 298] },
    temporal: { x: 300, y: 416, anchor: "middle", to: [326, 350] },
    amygdala: { x: 104, y: 330, anchor: "start", to: [284, 326] },
    hippocampus: { x: 300, y: 416, anchor: "middle", to: [346, 346] },
  },
  font: { label: 15.5, region: 16, kicker: 15, title: 23, row: 18, sub: 15, note: 15.5, core: 21 },
  soma: 9,
  narrow: true,
};

/** Fünf Dendriten mit kleiner Gabelung – je Platz fest, damit nichts springt. */
function dendrites(x: number, y: number, seed: number, len: number): string {
  let d = "";
  for (let k = 0; k < 5; k++) {
    const a = seed * 1.7 + k * ((Math.PI * 2) / 5) + Math.sin(seed * 3 + k) * 0.35;
    const l = len * (0.85 + 0.3 * Math.abs(Math.sin(seed + k * 1.3)));
    const ex = x + Math.cos(a) * l;
    const ey = y + Math.sin(a) * l;
    const fx = x + Math.cos(a) * l * 0.6;
    const fy = y + Math.sin(a) * l * 0.6;
    const b = a + (k % 2 ? 0.6 : -0.6);
    d += `M${x.toFixed(1)} ${y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}M${fx.toFixed(1)} ${fy.toFixed(1)}l${(Math.cos(b) * l * 0.45).toFixed(1)} ${(Math.sin(b) * l * 0.45).toFixed(1)}`;
  }
  return d;
}

export function BrainStage({
  dish,
  jars,
  links,
  emphasis,
  solo,
  speech,
  phase,
  steps,
  heat,
  focus,
  onFocus,
}: {
  dish: Dish;
  jars: Jar[];
  links: NetLink[];
  /** Synapsen, um die es gerade geht (pairKey) – der Rest tritt zurück. */
  emphasis?: ReadonlySet<string>;
  /** Beim Abruf: nur dieses Wortpaar zeigen. */
  solo?: readonly [string, string];
  speech: string;
  phase: Phase;
  /** Fortschritt wie auf der Küchentafel: Sammeln, Erklären, Projekt, Abruf. */
  steps: { done: boolean }[];
  heat: number;
  focus: string | null;
  onFocus: (label: string | null) => void;
}) {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  const ref = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 640));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const L = narrow ? NARROW : WIDE;
  const S = (p: Pt): [number, number] => [L.tx + p[0] * L.k, L.ty + p[1] * L.k];
  const brainT = `translate(${L.tx} ${L.ty}) scale(${L.k})`;
  const act = ACTIVITY[phase];
  const level = (r: Region) => act.regions[r] ?? 0;

  // --- Netz ------------------------------------------------------------------------
  const shown = jars.slice(0, 15);
  const core = S(CORE);
  const coreP = { x: core[0], y: core[1] };
  const inBrain = (x: number, y: number) => {
    const bx = (x - L.tx) / L.k;
    const by = (y - L.ty) / L.k;
    const mx = L.narrow ? 26 : 22;
    const my = L.narrow ? 16 : 14;
    return insideBrain(bx, by) && insideBrain(bx + mx, by) && insideBrain(bx - mx, by) && insideBrain(bx, by + my) && insideBrain(bx, by - my);
  };
  const space: LayoutSpace = {
    name: L.narrow ? "brain-narrow" : "brain-wide",
    x0: L.tx + 104 * L.k,
    y0: L.ty + 92 * L.k,
    x1: L.tx + 538 * L.k,
    y1: L.ty + 356 * L.k,
    cx: core[0],
    cy: core[1],
    ringX: 178 * L.k,
    ringY: 118 * L.k,
    hubX: L.narrow ? 74 : 62,
    hubY: L.narrow ? 46 : 38,
    rest: L.narrow ? 112 : 104,
    gap: L.narrow ? 8 : 9,
    inside: inBrain,
  };
  const pillH = L.font.label + (L.narrow ? 10 : 8);
  const measured = shown.map((j) => {
    const lines = wrapJar(j.label);
    const longest = Math.max(...lines.map((x) => x.length));
    const h = (lines.length - 1) * L.font.label * 1.14 + pillH;
    return { id: j.label, lines, w: longest * L.font.label * 0.58 + (L.narrow ? 16 : 14), h, full: h + L.soma * 2 + 2 };
  });
  const target = layoutNet(
    measured.map((m) => ({ id: m.id, w: m.w, h: m.full })),
    links,
    space,
  );
  const positions = useTweenedPositions(target, coreP);
  const mOf = new Map(measured.map((m) => [m.id, m]));
  /** Der Zellkörper sitzt oben, das Namensschild darunter; Synapsen enden am Zellkörper. */
  const somaOf = (id: string) => {
    const p = positions.get(id) ?? target.get(id) ?? coreP;
    const m = mOf.get(id);
    return { x: p.x, y: p.y - (m ? m.full / 2 : 0) + L.soma };
  };
  const synapses = links
    .filter((l) => mOf.has(l.a) && mOf.has(l.b))
    .map((l) => {
      const a = somaOf(l.a);
      const b = somaOf(l.b);
      return { ...l, key: pairKey(l.a, l.b), a0: a, b0: b, d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}` };
    });
  const hasEmphasis = Boolean(emphasis && emphasis.size);
  const partnerOf = (label: string) => links.filter((l) => l.w > 0 && (l.a === label || l.b === label)).map((l) => (l.a === label ? l.b : l.a));
  const near = focus ? new Set([focus, ...partnerOf(focus)]) : solo ? new Set(solo) : null;
  const soloKey = solo ? pairKey(solo[0], solo[1]) : null;

  // Signale: nur über die Synapsen, um die es gerade geht – und beim Sammeln vom Begriff zum neuen Einfall
  const firing = synapses.filter((x) => x.w > 0 && (hasEmphasis ? emphasis!.has(x.key) : shown.find((j) => j.label === x.a)?.active && shown.find((j) => j.label === x.b)?.active)).slice(0, 8);
  const newest = phase === "collect" ? shown.find((j) => j.active) : undefined;

  const anyActive = shown.some((j) => j.active);
  const activeNames = (Object.keys(act.regions) as Region[]).filter((r) => level(r) >= 0.5).map((r) => tt(REGION_NAME[r]));

  // --- Tafel -------------------------------------------------------------------------
  const B = L.board;
  const pad = L.narrow ? 24 : 18;
  const rowGap = L.narrow ? 44 : 40;
  const noteGap = L.narrow ? 21 : 15;
  const done = [steps[1]?.done, steps[2]?.done, steps[3]?.done];
  const rows: { m: (typeof METHODS)[number]; on: boolean; done: boolean; y: number }[] = [];
  let y = B.y + (L.narrow ? 98 : 80);
  for (let k = 0; k < METHODS.length; k++) {
    const on = METHODS[k].phases.includes(phase);
    rows.push({ m: METHODS[k], on, done: Boolean(done[k]), y });
    y += rowGap + (on ? noteGap * 2 + 6 : 0);
  }
  const boardH = (phase === "end" ? y + noteGap * 2 + 6 : y) - B.y - (L.narrow ? 14 : 12);

  const bub = L.bubble;
  const av = L.avatar;
  // Schwanz der Sprechblase zu Lenguini: nach unten (breit) oder nach links (schmal)
  const tail =
    av.x + av.r < bub.x
      ? `M${bub.x + 2} ${bub.y + bub.h / 2 - 13} L${av.x + av.r - 4} ${av.y} L${bub.x + 2} ${bub.y + bub.h / 2 + 13} Z`
      : `M${bub.x + 34} ${bub.y + bub.h - 2} L${av.x + av.r * 0.2} ${av.y - av.r + 4} L${bub.x + 64} ${bub.y + bub.h - 2} Z`;
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const halo = { paintOrder: "stroke", stroke: BG, strokeOpacity: 0.85, strokeLinejoin: "round" } as const;

  return (
    <div ref={ref} className="relative w-full select-none overflow-hidden rounded-[1.5rem] border border-[#8F3A1F]/30 shadow-[0_18px_44px_rgba(28,18,12,0.28)]">
      <style>{`
        .bs-breathe { animation: bsBreathe 2.8s ease-in-out infinite; }
        @keyframes bsBreathe { 0%,100% { opacity: var(--o); } 50% { opacity: calc(var(--o) * 0.55); } }
        .bs-fire { transform-box: fill-box; transform-origin: center; animation: bsFire 1.7s ease-out infinite; }
        @keyframes bsFire { 0% { transform: scale(0.6); opacity: 0.6; } 100% { transform: scale(1.6); opacity: 0; } }
        .bs-flow { animation: bsFlow 1.3s linear infinite; }
        @keyframes bsFlow { to { stroke-dashoffset: -28; } }
        .bs-pop { transform-box: fill-box; transform-origin: center; animation: bsPop .6s cubic-bezier(.3,1.6,.5,1); }
        @keyframes bsPop { from { transform: scale(0.2); opacity: 0; } }
        .bs-say { animation: bsSay .45s ease; }
        @keyframes bsSay { from { opacity: 0; transform: translateY(4px); } }
        .bs-neuron:focus-visible .bs-soma { stroke: ${ORANGE}; stroke-width: 3; }
        [data-motion="reduce"] .bs-breathe, [data-motion="reduce"] .bs-flow, [data-motion="reduce"] .bs-pop, [data-motion="reduce"] .bs-say { animation: none; }
        [data-motion="reduce"] .bs-fire { animation: none; opacity: 0.35; }
        [data-motion="reduce"] .bs-dot { display: none; }
      `}</style>
      <svg
        viewBox={`0 0 ${L.w} ${L.h}`}
        className="block h-auto w-full"
        role="img"
        aria-label={t(`Lenguinis Gehirn: ${shown.length} Neuronen rund um „${dish.word}“${activeNames.length ? `, aktiv: ${activeNames.join(", ")}` : ""}`, `Lenguini's brain: ${shown.length} neurons around “${dish.word}”${activeNames.length ? `, active: ${activeNames.join(", ")}` : ""}`)}
      >
        <defs>
          <radialGradient id="bs-bg" cx="0.6" cy="0.45" r="0.75">
            <stop offset="0" stopColor="#3A2216" />
            <stop offset="1" stopColor={BG} />
          </radialGradient>
          <radialGradient id="bs-cortex" cx="0.38" cy="0.32" r="0.8">
            <stop offset="0" stopColor="#5A3420" />
            <stop offset="0.6" stopColor="#3E2416" />
            <stop offset="1" stopColor="#2A1810" />
          </radialGradient>
          <radialGradient id="bs-glow">
            <stop offset="0" stopColor={ORANGE} stopOpacity="0.95" />
            <stop offset="0.55" stopColor={ORANGE} stopOpacity="0.45" />
            <stop offset="1" stopColor={ORANGE} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bs-core" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#FFC08A" />
            <stop offset="0.5" stopColor={ORANGE} />
            <stop offset="1" stopColor={RUST} />
          </radialGradient>
          <filter id="bs-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <filter id="bs-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id="bs-clip">
            <path d={BRAIN_OUTLINE_D} />
          </clipPath>
          <clipPath id="bs-avatar">
            <circle cx={av.x} cy={av.y} r={av.r} />
          </clipPath>
        </defs>

        <rect width={L.w} height={L.h} fill="url(#bs-bg)" />

        {/* Das Gehirn */}
        <g transform={brainT}>
          <path d={BRAIN_OUTLINE_D} fill="none" stroke={ORANGE} strokeWidth="16" strokeOpacity={0.1 + 0.12 * heat} filter="url(#bs-blur)" />
          <path d={CEREBELLUM_D} fill="#33200F" stroke={CREAM} strokeOpacity="0.32" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          <path d={BRAINSTEM_D} fill="#33200F" stroke={CREAM} strokeOpacity="0.32" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          <g fill="none" stroke={CREAM} strokeOpacity="0.14" strokeWidth="1">
            {FOLIA_D.map((d) => (
              <path key={d} d={d} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <path d={BRAIN_OUTLINE_D} fill="url(#bs-cortex)" />

          {/* Die vielen Neuronen, die schon da sind */}
          <g clipPath="url(#bs-clip)">
            <path d={MESH.edges} fill="none" stroke={CREAM} strokeOpacity={0.035 + 0.04 * heat} strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
            <path d={MESH.dots} fill="none" stroke={AMBER} strokeOpacity={0.1 + 0.08 * heat} strokeWidth="2.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />

            {/* Areale der Hirnrinde */}
            {(["pfc", "broca", "wernicke", "temporal"] as const).map((r) => {
              const g = REGION_SHAPE[r];
              const o = 0.06 + 0.8 * level(r);
              return (
                <ellipse
                  key={r}
                  cx={g.cx}
                  cy={g.cy}
                  rx={g.rx * 1.25}
                  ry={g.ry * 1.25}
                  fill="url(#bs-glow)"
                  opacity={o}
                  className={level(r) >= 0.6 ? "bs-breathe" : undefined}
                  style={{ "--o": o, transition: "opacity 700ms ease" } as CSSProperties}
                />
              );
            })}
          </g>

          {/* Windungen und Furchen */}
          <g fill="none" stroke={CREAM} strokeLinecap="round">
            {GYRI_D.map((d) => (
              <path key={d} d={d} strokeOpacity="0.07" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={SYLVIAN_D} strokeOpacity="0.26" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
            <path d={CENTRAL_D} strokeOpacity="0.2" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
          </g>

          {/* Tiefe Strukturen: durchscheinend und gestrichelt */}
          {DEEP.map((r) => {
            const o = level(r);
            const common = {
              stroke: CREAM,
              strokeOpacity: 0.22 + 0.5 * o,
              strokeWidth: 1.4,
              strokeDasharray: "4 3",
              vectorEffect: "non-scaling-stroke" as const,
              style: { transition: "fill-opacity 700ms ease" },
            };
            return r === "hippocampus" ? (
              <path key={r} d={HIPPOCAMPUS_D} fill={ORANGE} fillOpacity={0.08 + 0.7 * o} {...common} />
            ) : (
              <ellipse key={r} cx={REGION_SHAPE.amygdala.cx} cy={REGION_SHAPE.amygdala.cy} rx={REGION_SHAPE.amygdala.rx} ry={REGION_SHAPE.amygdala.ry} fill={ORANGE} fillOpacity={0.08 + 0.75 * o} {...common} />
            );
          })}

          <path d={BRAIN_OUTLINE_D} fill="none" stroke={CREAM} strokeOpacity="0.55" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />

          {/* Bahnen, die in dieser Technik Signale tragen */}
          {act.paths.map((p) => (
            <g key={p}>
              <path d={PATHWAY_D[p]} fill="none" stroke={ORANGE} strokeOpacity="0.85" strokeWidth="3" strokeDasharray="7 7" strokeLinecap="round" className="bs-flow" vectorEffect="non-scaling-stroke" filter="url(#bs-soft)" />
              {[0, 1].map((k) => (
                <circle key={k} r={4.2 / L.k} fill={CREAM} className="bs-dot">
                  <animateMotion dur="2.2s" begin={`${k * 1.1}s`} repeatCount="indefinite" path={PATHWAY_D[p]} keyPoints={p === "tract" && k === 1 ? "1;0" : "0;1"} keyTimes="0;1" calcMode="linear" />
                </circle>
              ))}
            </g>
          ))}
        </g>

        {/* Das Netz der Lernenden: Neuronen und Synapsen */}
        <g>
          <g filter="url(#bs-soft)">
            {synapses.map((x) => {
              const live = x.w > 0;
              const strong = focus ? x.a === focus || x.b === focus : soloKey ? x.key === soloKey : !hasEmphasis || emphasis!.has(x.key);
              return (
                <path
                  key={x.key}
                  d={x.d}
                  fill="none"
                  stroke={(focus || soloKey) && strong ? CREAM : ORANGE}
                  strokeOpacity={(focus || soloKey) && !strong ? 0.1 : strong ? (live ? 0.95 : 0.45) : 0.28}
                  strokeWidth={(live ? 0.7 + 1.7 * Math.min(x.w, 4) : 1) * (L.narrow ? 1.35 : 1)}
                  strokeDasharray={live ? undefined : "4 5"}
                  strokeLinecap="round"
                  style={{ transition: "stroke-opacity 300ms ease" }}
                />
              );
            })}
          </g>
          {firing.map((x, k) => (
            <circle key={x.key} r={L.narrow ? 4.5 : 3.4} fill={CREAM} className="bs-dot">
              <animateMotion dur="1.8s" begin={`${(k % 4) * 0.45}s`} repeatCount="indefinite" path={x.d} />
            </circle>
          ))}
          {newest && (
            <g key={newest.label}>
              <path d={`M${core[0].toFixed(1)} ${core[1].toFixed(1)}L${somaOf(newest.label).x.toFixed(1)} ${somaOf(newest.label).y.toFixed(1)}`} stroke={AMBER} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 5" />
              <circle r={L.narrow ? 4.5 : 3.4} fill={CREAM} className="bs-dot">
                <animateMotion dur="1.4s" repeatCount="indefinite" path={`M${core[0].toFixed(1)} ${core[1].toFixed(1)}L${somaOf(newest.label).x.toFixed(1)} ${somaOf(newest.label).y.toFixed(1)}`} />
              </circle>
            </g>
          )}

          {/* Der Begriff */}
          <g opacity={near ? 0.5 : 1}>
            {anyActive && <circle cx={core[0]} cy={core[1]} r={L.narrow ? 30 : 22} fill={ORANGE} opacity="0.4" className="bs-fire" />}
            <path d={dendrites(core[0], core[1], 0.4, L.narrow ? 32 : 24)} stroke={AMBER} strokeOpacity="0.6" strokeWidth={L.narrow ? 2.2 : 1.8} strokeLinecap="round" fill="none" />
            <circle cx={core[0]} cy={core[1]} r={L.narrow ? 19 : 14} fill="url(#bs-core)" stroke={CREAM} strokeWidth="2" />
            <text x={core[0]} y={core[1] + (L.narrow ? 46 : 36)} textAnchor="middle" lang={dish.lang} className="font-serif" fill={CREAM} style={{ fontSize: L.font.core, fontWeight: 700, ...halo, strokeWidth: 5 }}>
              {dish.word}
            </text>
          </g>

          {/* Die Neuronen der Zutaten */}
          {shown.map((j, i) => {
            const m = measured[i];
            const c = somaOf(j.label);
            const on = focus === j.label;
            const lit = j.used || j.project;
            const loose = !lit;
            const dim = near && !near.has(j.label);
            const py = c.y + L.soma + 2;
            return (
              <g
                key={j.label}
                role="button"
                tabIndex={0}
                aria-label={j.label}
                className="bs-neuron"
                style={{ cursor: "pointer", outline: "none", transition: "opacity 300ms ease" }}
                opacity={j.pruned ? 0.35 : dim ? 0.3 : 1}
                onMouseEnter={() => onFocus(j.label)}
                onMouseLeave={() => onFocus(null)}
                onFocus={() => onFocus(j.label)}
                onClick={() => onFocus(j.label)}
                onKeyDown={(e: KeyboardEvent) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onFocus(j.label);
                  }
                }}
              >
                <title>{j.label}</title>
                <g className="bs-pop">
                  {j.active && <circle cx={c.x} cy={c.y} r={L.soma * 2.6} fill={ORANGE} className="bs-fire" />}
                  <path d={dendrites(c.x, c.y, i + 1, L.soma * 1.9)} stroke={lit ? AMBER : CREAM} strokeOpacity={lit ? 0.65 : 0.3} strokeWidth={L.narrow ? 1.6 : 1.2} strokeLinecap="round" fill="none" strokeDasharray={j.pruned ? "2 3" : undefined} />
                  {on && <circle cx={c.x} cy={c.y} r={L.soma + 6} fill="none" stroke={CREAM} strokeWidth="2" />}
                  <circle cx={c.x} cy={c.y} r={L.soma} className="bs-soma" fill={j.pruned ? "none" : j.project ? ORANGE : j.used ? AMBER : "#6A4128"} stroke={CREAM} strokeOpacity={j.pruned ? 0.5 : 0.9} strokeWidth="1.5" strokeDasharray={j.pruned ? "2 2" : undefined} />
                </g>
                <rect
                  x={c.x - m.w / 2}
                  y={py}
                  width={m.w}
                  height={m.h}
                  rx={Math.min(m.h / 2, 11)}
                  fill={j.project ? ORANGE : BG}
                  fillOpacity={j.project ? 1 : 0.86}
                  stroke={on ? CREAM : j.project ? ORANGE : lit ? AMBER : CREAM}
                  strokeOpacity={on ? 1 : lit ? 0.75 : 0.28}
                  strokeWidth={on ? 1.6 : 1}
                  strokeDasharray={loose && !on ? "3 3" : undefined}
                />
                <text textAnchor="middle" lang={dish.lang} fill={j.project ? "#FFFFFF" : CREAM} fillOpacity={lit ? 1 : 0.72} style={{ fontSize: L.font.label, fontWeight: lit ? 700 : 500 }}>
                  {m.lines.map((line, k) => (
                    <tspan key={k} x={c.x} y={py + pillH / 2 + L.font.label * 0.35 + k * L.font.label * 1.14}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
        </g>

        {/* Namen der arbeitenden Areale */}
        {(Object.keys(L.labels) as Region[]).map((r) => {
          if (level(r) < 0.6) return null;
          const lab = L.labels[r];
          const name = tt(REGION_NAME[r]);
          const [lx, ly] = S([lab.x, lab.y]);
          const [px, py] = S(lab.to);
          // Hinweislinie von der Seite des Namens, die zum Areal zeigt – nie quer durch die Schrift
          const w = name.length * L.font.region * 0.58;
          const x0 = lab.anchor === "end" ? lx - w : lab.anchor === "middle" ? lx - w / 2 : lx;
          const x1 = x0 + w;
          const side = px > x1 + 4 ? "right" : px < x0 - 4 ? "left" : "vertical";
          const fromX = side === "right" ? x1 + 5 : side === "left" ? x0 - 5 : lx;
          const fromY = side === "vertical" ? (py < ly ? ly - L.font.region - 2 : ly + 5) : ly - L.font.region * 0.35;
          return (
            <g key={r} style={{ transition: "opacity 600ms ease" }}>
              <path d={`M${fromX} ${fromY}L${px} ${py}`} stroke={AMBER} strokeOpacity="0.55" strokeWidth="1" />
              <circle cx={px} cy={py} r={L.narrow ? 3.5 : 2.8} fill={AMBER} />
              <text x={lx} y={ly} textAnchor={lab.anchor} fill={AMBER} style={{ fontSize: L.font.region, fontWeight: 700, letterSpacing: "0.03em", ...halo, strokeWidth: 4 }}>
                {name}
              </text>
            </g>
          );
        })}

        {/* Tafel: die drei Techniken und ihre Areale */}
        <g>
          <rect x={B.x} y={B.y} width={B.w} height={boardH} rx="18" fill={PANEL} fillOpacity="0.92" stroke={CREAM} strokeOpacity="0.12" />
          <text x={B.x + pad} y={B.y + (L.narrow ? 34 : 28)} fill={AMBER} fillOpacity="0.8" style={{ fontSize: L.font.kicker, fontWeight: 700, letterSpacing: "0.18em" }}>
            {t("IM GEHIRN", "IN THE BRAIN")}
          </text>
          <text x={B.x + pad} y={B.y + (L.narrow ? 66 : 52)} fill={CREAM} className="font-serif" style={{ fontSize: L.font.title, fontWeight: 700 }}>
            {t("Was beim Lernen passiert", "What happens as you learn")}
          </text>
          {rows.map(({ m, on, done: ok, y: ry }) => {
            const r = L.narrow ? 13 : 10;
            const cx = B.x + pad + r;
            const tx0 = cx + r + (L.narrow ? 14 : 10);
            return (
              <g key={m.tech} opacity={on || phase === "end" ? 1 : 0.62} style={{ transition: "opacity 500ms ease" }}>
                <circle cx={cx} cy={ry} r={r} fill={on ? ORANGE : ok ? "#5A3420" : "none"} stroke={on ? ORANGE : CREAM} strokeOpacity={on ? 1 : 0.35} strokeWidth="1.4" />
                <text x={cx} y={ry + r * 0.4} textAnchor="middle" fill={on ? "#FFFFFF" : CREAM} style={{ fontSize: r * 1.1, fontWeight: 700 }}>
                  {ok && !on ? "✓" : m.tech}
                </text>
                <text x={tx0} y={ry - (L.narrow ? 2 : 1)} fill={CREAM} style={{ fontSize: L.font.row, fontWeight: 700 }}>
                  {m.tech} · {tt(m.name)}
                </text>
                <text x={tx0} y={ry + L.font.sub + (L.narrow ? 2 : 1)} fill={AMBER} fillOpacity={on ? 0.95 : 0.6} style={{ fontSize: L.font.sub }}>
                  {tt(m.regions)}
                </text>
                {on &&
                  PHASE_NOTE[phase].map((line, k) => (
                    <text key={k} x={tx0} y={ry + L.font.sub + 6 + noteGap * (k + 1)} fill={CREAM} fillOpacity="0.78" style={{ fontSize: L.font.note, fontStyle: "italic" }}>
                      {tt(line)}
                    </text>
                  ))}
              </g>
            );
          })}
          {phase === "end" &&
            PHASE_NOTE.end.map((line, k) => (
              <text key={k} x={B.x + pad} y={y - 4 + noteGap * k} fill={CREAM} fillOpacity="0.85" style={{ fontSize: L.font.note, fontStyle: "italic" }}>
                {tt(line)}
              </text>
            ))}
        </g>

        {/* Lenguini denkt mit: die Sätze der Lernenden */}
        <path d={tail} fill={CREAM} />
        <rect x={bub.x} y={bub.y} width={bub.w} height={bub.h} rx="20" fill={CREAM} />
        <circle cx={av.x} cy={av.y} r={av.r + 3} fill={ORANGE} />
        <image href="/neurolini/chef-face.png" x={av.x - av.r} y={av.y - av.r} width={av.r * 2} height={av.r * 2} clipPath="url(#bs-avatar)" preserveAspectRatio="xMidYMid slice" />
      </svg>

      <div className="pointer-events-none absolute flex items-center" style={{ left: pct(bub.x + 14, L.w), top: pct(bub.y + 6, L.h), width: pct(bub.w - 28, L.w), height: pct(bub.h - 12, L.h) }} aria-live="polite">
        <p key={speech} lang={dish.lang} className={`bs-say line-clamp-3 font-serif leading-snug text-[#1C120C] ${L.narrow ? "text-[0.72rem]" : "text-[0.92rem]"}`}>
          {speech}
        </p>
      </div>
    </div>
  );
}
