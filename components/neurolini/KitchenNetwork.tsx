"use client";

import { useEffect, useRef, useState } from "react";
import {
  PREP_TO_STATION,
  PREP_TOOLS,
  SHELVES,
  SPICES,
  STATIONS,
  type Dish,
  type LinkState,
  type NetResult,
  type SpiceId,
  type Spices,
  type Text,
  type ToolId,
} from "@/lib/neurolini/kitchen";
import { useT } from "@/lib/i18n";
import { Icon } from "./icons";

/*
 * Die Küche als neuronales Netz – Bildsprache nach der Neurolini-Syntax:
 *   Neuron      → leuchtender Kreis, pulsiert mit seiner Aktivierung
 *   Dendriten   → feine Linien, die trichterförmig in einen Knoten laufen
 *   Axon        → eine dickere Hauptlinie aus dem Knoten; Lichtpunkte wandern zur nächsten Schicht
 *   Synapse     → Ring an der Kontaktstelle; seine Dicke zeigt das Gewicht
 *   Plastizität → Wege werden beim Üben dicker, verblassen ohne Übung, verschwinden (Pruning)
 * Breit: von links nach rechts. Schmal (Handy): von oben nach unten.
 */

export type Lens = 1 | 2 | 3;
export type Focus = { kind: "word"; en: string } | { kind: "tool"; id: ToolId } | { kind: "out" } | { kind: "spice"; id: SpiceId };

interface P {
  x: number;
  y: number;
  r: number;
}

const ORANGE = "#F26A21";
const INK = "#2A1810";
const CREAM = "#FFF9F1";

const HEADS: Record<Lens, Text[]> = {
  1: [["Zutaten", "Ingredients"], ["Vorbereiten", "Prep"], ["Kochen", "Cooking"], ["Abendessen", "Dinner"]],
  2: [["Eingänge", "Inputs"], ["Neuronen · Schicht 1", "Neurons · layer 1"], ["Neuronen · Schicht 2", "Neurons · layer 2"], ["Ausgang", "Output"]],
  3: [["Input-Layer", "Input layer"], ["Hidden Layer 1", "Hidden layer 1"], ["Hidden Layer 2", "Hidden layer 2"], ["Output-Layer", "Output layer"]],
};
const SPICE_HEAD: Record<Lens, Text> = {
  1: ["Gewürze", "Spices"],
  2: ["Gewürze · Grundspannung", "Spices · resting tone"],
  3: ["Bias b", "Bias b"],
};
const CALLOUTS: Record<Lens, { funnel: Text; axon: Text; synapse: Text }> = {
  1: { funnel: ["Trichter", "Funnel"], axon: ["Durchreiche", "Serving hatch"], synapse: ["Rezeptmenge", "Recipe amount"] },
  2: { funnel: ["Dendriten", "Dendrites"], axon: ["Axon", "Axon"], synapse: ["Synapse", "Synapse"] },
  3: { funnel: ["Σ w·x + b", "Σ w·x + b"], axon: ["Ausgabe a", "Output a"], synapse: ["Gewicht w", "Weight w"] },
};

type Pt = { x: number; y: number };
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Kubische Kurve an t teilen (de Casteljau). */
function split(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number) {
  const a = lerpPt(p0, p1, t);
  const b = lerpPt(p1, p2, t);
  const c = lerpPt(p2, p3, t);
  const d = lerpPt(a, b, t);
  const e = lerpPt(b, c, t);
  const f = lerpPt(d, e, t);
  return { left: [p0, a, d, f] as const, right: [f, e, c, p3] as const, at: f };
}
const fmtC = (pts: readonly Pt[]) => `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} C${pts.slice(1).map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(", ")}`;

interface LinkGeo {
  key: string;
  edge: Pt;
  hill: Pt;
  mouth: Pt;
  branch: string;
  dendrite: string;
  full: string;
  synapse: Pt;
}

function linkGeo(key: string, a: P, b: P, vertical: boolean): LinkGeo {
  const edge = vertical ? { x: a.x, y: a.y + a.r } : { x: a.x + a.r, y: a.y };
  const hill = vertical ? { x: a.x, y: a.y + a.r + 20 } : { x: a.x + a.r + 24, y: a.y };
  const mouth = vertical ? { x: b.x, y: b.y - b.r - 14 } : { x: b.x - b.r - 14, y: b.y };
  const c1 = vertical ? { x: hill.x, y: (hill.y + mouth.y) / 2 } : { x: (hill.x + mouth.x) / 2, y: hill.y };
  const c2 = vertical ? { x: mouth.x, y: (hill.y + mouth.y) / 2 } : { x: (hill.x + mouth.x) / 2, y: mouth.y };
  const s = split(hill, c1, c2, mouth, 0.6);
  const into = vertical ? { x: b.x, y: b.y - b.r } : { x: b.x - b.r, y: b.y };
  return {
    key,
    edge,
    hill,
    mouth,
    branch: fmtC(s.left),
    dendrite: `${fmtC(s.right)} L${into.x.toFixed(1)} ${into.y.toFixed(1)}`,
    full: `M${edge.x.toFixed(1)} ${edge.y.toFixed(1)} L${hill.x.toFixed(1)} ${hill.y.toFixed(1)} ${fmtC([hill, c1, c2, mouth]).slice(1).replace(/^[^C]*/, "")} L${into.x.toFixed(1)} ${into.y.toFixed(1)}`,
    synapse: s.at,
  };
}

interface Props {
  net: NetResult;
  dish: Dish;
  lens: Lens;
  spices: Spices;
  focus: Focus | null;
  onFocus: (f: Focus | null) => void;
  /** Gerade geübtes Wort: seine Verbindungen leuchten kurz auf. */
  flash: { en: string; correct: boolean; n: number } | null;
}

export function KitchenNetwork({ net, dish, lens, spices, focus, onFocus, flash }: Props) {
  const t = useT();
  const tt = (x: Text) => t(x[0], x[1]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [vertical, setVertical] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setVertical(el.clientWidth < 620));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // --- Positionen -----------------------------------------------------------
  const W = vertical ? 400 : 900;
  const H = vertical ? 800 : 540;
  const pos = new Map<string, P>();
  const words = net.inputs;
  if (vertical) {
    words.forEach((inp, i) => pos.set(`w:${inp.word.en}`, { x: 56 + (i % 4) * 96, y: i < 4 ? 78 : 168, r: 16 }));
    PREP_TOOLS.forEach((id, i) => pos.set(`t:${id}`, { x: 80 + i * 120, y: 330, r: 27 }));
    STATIONS.forEach((id, i) => pos.set(`t:${id}`, { x: 80 + i * 120, y: 488, r: 27 }));
    pos.set("out", { x: 200, y: 646, r: 40 });
    pos.set("s:say", { x: 92, y: 752, r: 13 });
    pos.set("s:brave", { x: 308, y: 752, r: 13 });
    pos.set("s:culture", { x: 362, y: 590, r: 13 });
  } else {
    words.forEach((inp, i) => pos.set(`w:${inp.word.en}`, { x: 150, y: 70 + i * 58, r: 16 }));
    PREP_TOOLS.forEach((id, i) => pos.set(`t:${id}`, { x: 395, y: 150 + i * 125, r: 30 }));
    STATIONS.forEach((id, i) => pos.set(`t:${id}`, { x: 600, y: 150 + i * 125, r: 30 }));
    pos.set("out", { x: 805, y: 275, r: 46 });
    pos.set("s:culture", { x: 520, y: 492, r: 15 });
    pos.set("s:say", { x: 745, y: 462, r: 15 });
    pos.set("s:brave", { x: 855, y: 462, r: 15 });
  }

  // --- Verbindungen ---------------------------------------------------------
  interface L {
    geo: LinkGeo;
    from: string;
    to: string;
    w: number; // Gewicht (für Ring und Linienstärke)
    a: number; // Aktivierung der Quelle (für Leuchten und Lichtpunkte)
    state: LinkState;
    word?: string;
  }
  const links: L[] = [];
  const add = (from: string, to: string, w: number, a: number, state: LinkState, word?: string) => {
    const pa = pos.get(from)!;
    const pb = pos.get(to)!;
    links.push({ geo: linkGeo(`${from}>${to}`, pa, pb, vertical), from, to, w, a, state, word });
  };
  for (const inp of words) {
    for (const tool of PREP_TOOLS) add(`w:${inp.word.en}`, `t:${tool}`, net.w1[inp.word.en][tool], inp.x, inp.state, inp.word.en);
  }
  for (const tool of PREP_TOOLS) for (const st of STATIONS) add(`t:${tool}`, `t:${st}`, PREP_TO_STATION[tool][st], net.h1[tool], "active");
  for (const st of STATIONS) add(`t:${st}`, "out", dish.stations[st], net.h2[st], "active");

  const sources = new Map<string, { geo: LinkGeo; a: number }>();
  for (const l of links) if (!sources.has(l.from)) sources.set(l.from, { geo: l.geo, a: l.a });
  const targets = new Map<string, LinkGeo>();
  for (const l of links) if (!targets.has(l.to)) targets.set(l.to, l.geo);

  const nodeActivation = (key: string) => {
    if (key === "out") return net.y;
    if (key.startsWith("t:")) {
      const id = key.slice(2) as ToolId;
      return id in net.h1 ? net.h1[id as keyof typeof net.h1] : net.h2[id as keyof typeof net.h2];
    }
    return 0;
  };

  const focused = (key: string) =>
    focus &&
    ((focus.kind === "word" && key === `w:${focus.en}`) ||
      (focus.kind === "tool" && key === `t:${focus.id}`) ||
      (focus.kind === "out" && key === "out") ||
      (focus.kind === "spice" && key === `s:${focus.id}`));
  const linkTouchesFocus = (l: L) => Boolean(focused(l.from) || focused(l.to));

  const nodeHandlers = (f: Focus, label: string) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": label,
    onMouseEnter: () => onFocus(f),
    onFocus: () => onFocus(f),
    onClick: () => onFocus(f),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onFocus(f);
      }
    },
    style: { cursor: "pointer", outline: "none" },
  });

  const pulse = (a: number) =>
    ({
      "--s": (1 + 0.1 * a).toFixed(3),
      "--o0": (0.18 + 0.35 * a).toFixed(2),
      "--o1": (0.3 + 0.6 * a).toFixed(2),
      "--d": `${(2.8 - 1.5 * a).toFixed(2)}s`,
    }) as React.CSSProperties;

  // --- Spaltenköpfe ---------------------------------------------------------
  const heads = HEADS[lens].map((h) => tt(h));
  const headPos: Pt[] = vertical
    ? [
        { x: 16, y: 34 },
        { x: 16, y: 280 },
        { x: 16, y: 438 },
        { x: 16, y: 588 },
      ]
    : [
        { x: 150, y: 30 },
        { x: 395, y: 72 },
        { x: 600, y: 72 },
        { x: 805, y: 188 },
      ];

  // Beispielstellen für die Beschriftung (nur im Querformat)
  // Beispiel-Synapse: ein sichtbarer Weg in die Pfanne (bevorzugt ein geübter), sonst keine Beschriftung
  const exampleLink =
    links.find((l) => l.to === "t:pan" && l.word && l.state === "active") ??
    links.find((l) => l.to === "t:pan" && l.word && l.state !== "pruned");
  const panFunnel = targets.get("t:pan");
  const knifeAxon = sources.get("t:knife");
  const callouts = CALLOUTS[lens];

  return (
    <div ref={wrapRef} className="w-full">
      <style>{`
        .nl-pulse { transform-box: fill-box; transform-origin: center; animation: nlPulse var(--d) ease-in-out infinite; }
        @keyframes nlPulse { 0%,100% { transform: scale(1); opacity: var(--o0); } 50% { transform: scale(var(--s)); opacity: var(--o1); } }
        .nl-link { transition: stroke-width 700ms ease, stroke-opacity 700ms ease; }
        .nl-flash { animation: nlFlash 1.2s ease-out; }
        @keyframes nlFlash { 0% { stroke-opacity: 1; stroke-width: 5; } 100% { } }
        .nl-flash-bad { animation: nlFlashBad 1.2s ease-out; }
        @keyframes nlFlashBad { 0% { stroke: #8F3A1F; stroke-opacity: .9; stroke-dasharray: 3 4; } 100% { } }
        [data-motion="reduce"] .nl-pulse, [data-motion="reduce"] .nl-flash, [data-motion="reduce"] .nl-flash-bad { animation: none; }
        [data-motion="reduce"] .nl-dot { display: none; }
        .nl-node:focus-visible .nl-ring { stroke: ${ORANGE}; stroke-width: 3; }
      `}</style>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="group" aria-label={t("Neurolini-Küche als neuronales Netz", "Neurolini kitchen as a neural network")}>
        {/* Spaltenköpfe */}
        {heads.map((h, i) => (
          <text
            key={h}
            x={headPos[i].x}
            y={headPos[i].y}
            textAnchor={vertical ? "start" : "middle"}
            className="fill-[#8F3A1F]"
            style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.75 }}
          >
            {h}
          </text>
        ))}

        {/* Dendriten-Zweige mit Synapsen */}
        {links.map((l) => {
          if (l.state === "pruned") return null;
          const wn = Math.min(1, l.w / 1.2);
          const dim = focus && !linkTouchesFocus(l);
          const isNew = l.state === "new";
          const faded = l.state === "faded";
          const strength = isNew ? 0.12 : faded ? 0.25 : 0.25 + 0.6 * l.a;
          const isFlash = flash && l.word === flash.en;
          return (
            <g key={`${l.geo.key}${isFlash ? `#${flash!.n}` : ""}`} opacity={dim ? 0.18 : 1}>
              <path
                d={l.geo.branch}
                fill="none"
                stroke={isNew ? "#8F3A1F" : ORANGE}
                strokeOpacity={strength}
                strokeWidth={isNew ? 1 : 0.8 + 1.6 * wn * (faded ? 0.5 : 1)}
                strokeDasharray={isNew || faded ? "3 4" : undefined}
                className={`nl-link${isFlash ? (flash!.correct ? " nl-flash" : " nl-flash-bad") : ""}`}
              />
              <path d={l.geo.dendrite} fill="none" stroke={isNew ? "#8F3A1F" : INK} strokeOpacity={isNew ? 0.12 : 0.28} strokeWidth={0.8} strokeDasharray={isNew ? "2 3" : undefined} />
              <circle
                cx={l.geo.synapse.x}
                cy={l.geo.synapse.y}
                r={isNew ? 2 : 2.4 + 2.2 * wn}
                fill={CREAM}
                stroke={isNew ? "#8F3A1F" : ORANGE}
                strokeOpacity={isNew ? 0.3 : faded ? 0.45 : 0.9}
                strokeWidth={isNew ? 0.8 : 0.8 + 2.4 * wn * (faded ? 0.5 : 1)}
                className="nl-link"
              />
              {!isNew && !faded && l.a > 0.15 && (
                <circle r={2.4} fill={ORANGE} className="nl-dot" opacity={0.35 + 0.65 * l.a}>
                  <animateMotion dur={`${(3 - 1.6 * l.a).toFixed(2)}s`} begin={`${((l.geo.synapse.y * 7 + l.geo.synapse.x) % 23) / 10}s`} repeatCount="indefinite" path={l.geo.full} />
                </circle>
              )}
            </g>
          );
        })}

        {/* Axone: eine kräftige Hauptlinie aus jedem Knoten */}
        {[...sources.entries()].map(([key, s]) => {
          const isWord = key.startsWith("w:");
          const inp = isWord ? words.find((w) => `w:${w.word.en}` === key) : null;
          if (inp && (inp.state === "pruned" || inp.state === "new")) return null;
          const a = isWord ? s.a : nodeActivation(key);
          return (
            <line
              key={`ax-${key}`}
              x1={s.geo.edge.x}
              y1={s.geo.edge.y}
              x2={s.geo.hill.x}
              y2={s.geo.hill.y}
              stroke={ORANGE}
              strokeOpacity={0.3 + 0.7 * a}
              strokeWidth={2.2 + 2.4 * a}
              strokeLinecap="round"
              className="nl-link"
            />
          );
        })}

        {/* Trichter: hier laufen die Dendriten in den Knoten */}
        {[...targets.entries()].map(([key, g]) => {
          const p = pos.get(key)!;
          const pts = vertical
            ? `${g.mouth.x - 10},${g.mouth.y} ${g.mouth.x + 10},${g.mouth.y} ${p.x + 3.5},${p.y - p.r} ${p.x - 3.5},${p.y - p.r}`
            : `${g.mouth.x},${g.mouth.y - 10} ${g.mouth.x},${g.mouth.y + 10} ${p.x - p.r},${p.y + 3.5} ${p.x - p.r},${p.y - 3.5}`;
          return <polygon key={`fn-${key}`} points={pts} fill={ORANGE} fillOpacity={0.12} stroke={ORANGE} strokeOpacity={0.35} strokeWidth={0.8} />;
        })}

        {/* Gewürze (Bias) */}
        {(["culture", "say", "brave"] as SpiceId[]).map((id) => {
          const p = pos.get(`s:${id}`)!;
          const target = pos.get(id === "culture" ? "t:plate" : "out")!;
          const v = spices[id];
          const isF = focused(`s:${id}`);
          return (
            <g key={id} className="nl-node" {...nodeHandlers({ kind: "spice", id }, `${tt(SPICES[id].name)}: ${Math.round(v * 100)} %`)}>
              <line x1={p.x} y1={p.y - p.r} x2={target.x} y2={target.y + (vertical && id !== "culture" ? target.r : 0)} stroke={SPICES[id].color} strokeOpacity={0.15 + 0.6 * v} strokeWidth={0.8 + 2.2 * v} strokeDasharray="1 4" strokeLinecap="round" />
              <circle cx={p.x} cy={p.y} r={p.r + 4} fill={CREAM} stroke={isF ? ORANGE : SPICES[id].color} strokeWidth={isF ? 2.4 : 1.4} className="nl-ring" />
              <rect x={p.x - p.r + 3} y={p.y + p.r - 3 - (2 * p.r - 6) * v} width={2 * p.r - 6} height={(2 * p.r - 6) * v} rx={2} fill={SPICES[id].color} fillOpacity={0.75} />
              <Icon id="jar" x={p.x} y={p.y} size={p.r * 1.5} width={1.4} />
              <text x={p.x} y={p.y + p.r + 18} textAnchor="middle" style={{ fontSize: vertical ? 12 : 13, fontWeight: 600 }} className="fill-[#3A1D12]">
                {lens === 3 ? `b(${tt(SPICES[id].name)})` : tt(SPICES[id].name)}
              </text>
            </g>
          );
        })}
        <text
          x={vertical ? 16 : 690}
          y={vertical ? 718 : 532}
          textAnchor={vertical ? "start" : "middle"}
          className="fill-[#8F3A1F]"
          style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.65 }}
        >
          {tt(SPICE_HEAD[lens])}
        </text>

        {/* Zutaten (Wörter) */}
        {words.map((inp) => {
          const key = `w:${inp.word.en}`;
          const p = pos.get(key)!;
          const color = SHELVES[inp.word.shelf].color;
          const isF = focused(key);
          const pruned = inp.state === "pruned";
          return (
            <g key={key} className="nl-node" opacity={pruned ? 0.45 : 1} {...nodeHandlers({ kind: "word", en: inp.word.en }, `${inp.word.en} – ${inp.word.de}`)}>
              {inp.x > 0.05 && <circle cx={p.x} cy={p.y} r={p.r + 7} fill={ORANGE} className="nl-pulse" style={pulse(inp.x)} />}
              <circle cx={p.x} cy={p.y} r={p.r} fill={CREAM} stroke={isF ? ORANGE : color} strokeWidth={isF ? 3 : 2.4} className="nl-ring" />
              <circle cx={p.x} cy={p.y} r={Math.max(0, p.r - 4) * inp.x} fill={ORANGE} fillOpacity={0.85} />
              {vertical ? (
                <text x={p.x} y={p.y + p.r + 17} textAnchor="middle" style={{ fontSize: 13.5, fontWeight: 700 }} className="fill-[#1C120C]">
                  {inp.word.en}
                </text>
              ) : (
                <text x={p.x - p.r - 10} y={p.y + 6} textAnchor="end" style={{ fontSize: 18, fontWeight: 700 }} className="fill-[#1C120C]">
                  {inp.word.en}
                </text>
              )}
              {lens === 3 && (
                <text x={vertical ? p.x : p.x} y={vertical ? p.y - p.r - 6 : p.y - p.r - 5} textAnchor="middle" style={{ fontSize: 11, fontFamily: "ui-monospace, monospace" }} className="fill-[#8F3A1F]">
                  x={inp.x.toFixed(2)}
                </text>
              )}
            </g>
          );
        })}

        {/* Werkzeuge und Kochstellen */}
        {[...PREP_TOOLS, ...STATIONS].map((id) => {
          const key = `t:${id}`;
          const p = pos.get(key)!;
          const a = nodeActivation(key);
          const isF = focused(key);
          return (
            <g key={key} className="nl-node" {...nodeHandlers({ kind: "tool", id }, `${id}`)}>
              <circle cx={p.x} cy={p.y} r={p.r + 9} fill={ORANGE} className="nl-pulse" style={pulse(a)} />
              <circle cx={p.x} cy={p.y} r={p.r} fill={CREAM} stroke={isF ? ORANGE : INK} strokeOpacity={isF ? 1 : 0.35} strokeWidth={isF ? 3 : 1.6} className="nl-ring" />
              <circle cx={p.x} cy={p.y} r={p.r * (0.35 + 0.6 * a)} fill={ORANGE} fillOpacity={0.15 + 0.55 * a} />
              <Icon id={id} x={p.x} y={p.y} size={p.r * 1.15} width={1.7} />
              <ToolLabel id={id} p={p} a={a} lens={lens} vertical={vertical} />
            </g>
          );
        })}

        {/* Abendessen */}
        {(() => {
          const p = pos.get("out")!;
          const isF = focused("out");
          return (
            <g className="nl-node" {...nodeHandlers({ kind: "out" }, `${t("Abendessen", "Dinner")}: ${Math.round(net.y * 100)} %`)}>
              <circle cx={p.x} cy={p.y} r={p.r + 12} fill={ORANGE} className="nl-pulse" style={pulse(net.y)} />
              <circle cx={p.x} cy={p.y} r={p.r} fill={CREAM} stroke={isF ? ORANGE : INK} strokeOpacity={isF ? 1 : 0.4} strokeWidth={isF ? 3 : 2} className="nl-ring" />
              <circle cx={p.x} cy={p.y} r={p.r * (0.3 + 0.65 * net.y)} fill={ORANGE} fillOpacity={0.18 + 0.6 * net.y} />
              <Icon id="dinner" x={p.x} y={p.y - 4} size={p.r * 1.1} width={1.8} />
              <text x={p.x} y={p.y + p.r * 0.58} textAnchor="middle" style={{ fontSize: 16, fontWeight: 800, fontFamily: "ui-monospace, monospace" }} className="fill-[#1C120C]">
                {lens === 3 ? `y=${net.y.toFixed(2)}` : `${Math.round(net.y * 100)} %`}
              </text>
              <text x={p.x} y={p.y + p.r + 24} textAnchor="middle" style={{ fontSize: vertical ? 13 : 15, fontWeight: 700 }} className="fill-[#3A1D12]">
                {lens === 1 ? t("Gespräch", "Conversation") : lens === 2 ? t("Sprechen", "Speaking") : t("Gesprächsbereitschaft", "Readiness")}
              </text>
            </g>
          );
        })()}

        {/* Beschriftung von Trichter, Axon, Synapse an je einer Beispielstelle */}
        {!vertical && panFunnel && knifeAxon && exampleLink && (
          <g style={{ fontSize: 13, fontWeight: 700 }} className="fill-[#8F3A1F]" aria-hidden="true">
            <Callout from={{ x: panFunnel.mouth.x + 4, y: panFunnel.mouth.y + 8 }} to={{ x: panFunnel.mouth.x - 26, y: panFunnel.mouth.y + 58 }} label={tt(callouts.funnel)} />
            <Callout from={{ x: (knifeAxon.geo.edge.x + knifeAxon.geo.hill.x) / 2, y: knifeAxon.geo.edge.y - 4 }} to={{ x: knifeAxon.geo.hill.x + 10, y: knifeAxon.geo.edge.y - 48 }} label={tt(callouts.axon)} />
            <Callout from={{ x: exampleLink.geo.synapse.x, y: exampleLink.geo.synapse.y - 6 }} to={{ x: exampleLink.geo.synapse.x + 6, y: Math.max(20, exampleLink.geo.synapse.y - 52) }} label={tt(callouts.synapse)} />
          </g>
        )}
      </svg>
    </div>
  );
}

function Callout({ from, to, label }: { from: Pt; to: Pt; label: string }) {
  return (
    <>
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y + (to.y > from.y ? -12 : 4)} stroke="#8F3A1F" strokeOpacity={0.5} strokeWidth={0.8} />
      <circle cx={from.x} cy={from.y} r={2} fill="#8F3A1F" />
      <text x={to.x} y={to.y} textAnchor="middle" stroke="#FFFBF4" strokeWidth={4} paintOrder="stroke">
        {label}
      </text>
    </>
  );
}

const TOOL_NAMES: Record<ToolId, Text> = {
  knife: ["Messer", "Knife"],
  bowl: ["Schüssel", "Bowl"],
  pan: ["Pfanne", "Pan"],
  stove: ["Herd", "Stove"],
  pot: ["Topf", "Pot"],
  plate: ["Anrichten", "Plating"],
};

function ToolLabel({ id, p, a, lens, vertical }: { id: ToolId; p: P; a: number; lens: Lens; vertical: boolean }) {
  const t = useT();
  const name = t(TOOL_NAMES[id][0], TOOL_NAMES[id][1]);
  const sub = lens === 1 ? null : lens === 2 ? t("Neuron", "Neuron") : `a=${a.toFixed(2)}`;
  return (
    <>
      <text x={p.x} y={p.y + p.r + (vertical ? 17 : 22)} textAnchor="middle" style={{ fontSize: vertical ? 12.5 : 15, fontWeight: 700 }} className="fill-[#1C120C]">
        {name}
      </text>
      {sub && (
        <text x={p.x} y={p.y + p.r + (vertical ? 31 : 38)} textAnchor="middle" style={{ fontSize: vertical ? 11 : 12.5, fontFamily: lens === 3 ? "ui-monospace, monospace" : undefined }} className="fill-[#8F3A1F]">
          {sub}
        </text>
      )}
    </>
  );
}
