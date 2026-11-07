import { HIPPOCAMPUS_D, insideBrain, type Pt } from "@/lib/neuro/brain-shape";
import { mulberry32 } from "@/lib/neuro/math";
import type { Text } from "./lang";

/*
 * Die Gehirn-Ansicht von Neurolini: dasselbe Lernen wie in der Küche, nur so, wie es im Gehirn
 * aussieht. Die Zutaten sind Neuronen im Großhirn, Verbindungen Synapsen. Je nach Lerntechnik
 * arbeiten andere Areale (schematisch, Nachbarschaften und Rollen wie im Neuroplastizitäts-
 * Modell der Seite):
 *
 *   A Sammeln     Temporallappen – hält Wortschatz und Bedeutungswissen
 *   A Erklären    Broca (formt Sätze) und Wernicke (ordnet Bedeutung), verbunden über den
 *                 Fasciculus arcuatus
 *   B Projekt     Amygdala markiert, was berührt, und verstärkt die Speicherung im Hippocampus
 *   C Abruf       Präfrontaler Cortex sucht die Spur, die der Hippocampus gelegt hat
 *
 * Koordinaten: die 640×470-viewBox der Hirn-Silhouette (lib/neuro/brain-shape.ts).
 */

export type Phase = "collect" | "explain" | "project" | "served" | "recall" | "end";
export type Region = "pfc" | "broca" | "wernicke" | "temporal" | "amygdala" | "hippocampus";
export type Pathway = "arcuate" | "amygdala" | "tract";

export const REGION_SHAPE: Record<Exclude<Region, "hippocampus">, { cx: number; cy: number; rx: number; ry: number; rot?: number }> = {
  pfc: { cx: 176, cy: 188, rx: 76, ry: 74 },
  broca: { cx: 288, cy: 252, rx: 30, ry: 21 },
  wernicke: { cx: 396, cy: 292, rx: 38, ry: 26 },
  temporal: { cx: 344, cy: 324, rx: 86, ry: 34 },
  amygdala: { cx: 292, cy: 322, rx: 15, ry: 13 },
};
export { HIPPOCAMPUS_D };

/** Medial gelegen: in der Seitenansicht verdeckt, deshalb durchscheinend und gestrichelt. */
export const DEEP: Region[] = ["amygdala", "hippocampus"];

export const PATHWAY_D: Record<Pathway, string> = {
  // Fasciculus arcuatus: bogenförmig um die Sylvische Furche, von Broca nach Wernicke
  arcuate: "M292 248 C318 212, 388 208, 410 246 C418 262, 412 280, 400 288",
  // von der Amygdala in den Kopf des Hippocampus und an ihm entlang
  amygdala: "M292 322 C304 312, 326 306, 346 308 C366 312, 374 330, 364 344",
  // Bahn vom Hippocampus zum präfrontalen Cortex
  tract: "M330 336 C300 300, 250 236, 186 194",
};

export const REGION_NAME: Record<Region, Text> = {
  pfc: ["Präfrontaler Cortex", "Prefrontal cortex"],
  broca: ["Broca-Areal", "Broca's area"],
  wernicke: ["Wernicke-Areal", "Wernicke's area"],
  temporal: ["Temporallappen", "Temporal lobe"],
  amygdala: ["Amygdala", "Amygdala"],
  hippocampus: ["Hippocampus", "Hippocampus"],
};

/** Wie stark jedes Areal in jeder Phase arbeitet (0–1) und welche Bahn Signale trägt. */
export const ACTIVITY: Record<Phase, { regions: Partial<Record<Region, number>>; paths: Pathway[] }> = {
  collect: { regions: { temporal: 1, wernicke: 0.25 }, paths: [] },
  explain: { regions: { broca: 1, wernicke: 1, temporal: 0.35 }, paths: ["arcuate"] },
  project: { regions: { amygdala: 1, hippocampus: 1, temporal: 0.25 }, paths: ["amygdala"] },
  served: { regions: { hippocampus: 0.9, amygdala: 0.45, temporal: 0.3 }, paths: ["amygdala"] },
  recall: { regions: { pfc: 1, hippocampus: 0.9 }, paths: ["tract"] },
  end: { regions: { pfc: 0.5, broca: 0.5, wernicke: 0.5, temporal: 0.4, amygdala: 0.5, hippocampus: 0.55 }, paths: ["arcuate", "amygdala", "tract"] },
};

/** Die drei Lerntechniken auf der Tafel – mit den Arealen, die sie ansprechen. */
export const METHODS: { tech: "A" | "B" | "C"; name: Text; regions: Text; phases: Phase[] }[] = [
  { tech: "A", name: ["Feynman-Technik", "Feynman technique"], regions: ["Temporallappen · Broca · Wernicke", "Temporal lobe · Broca · Wernicke"], phases: ["collect", "explain"] },
  { tech: "B", name: ["Projekt", "Project"], regions: ["Amygdala → Hippocampus", "Amygdala → hippocampus"], phases: ["project", "served"] },
  { tech: "C", name: ["Active Recall", "Active recall"], regions: ["Präfrontaler Cortex ↔ Hippocampus", "Prefrontal cortex ↔ hippocampus"], phases: ["recall"] },
];

/** Was gerade passiert – zwei kurze Zeilen unter der aktiven Technik. */
export const PHASE_NOTE: Record<Phase, readonly [Text, Text]> = {
  collect: [
    ["Jeder Einfall weckt ein Neuron im", "Every idea wakes a neuron in the"],
    ["Bedeutungsnetz des Temporallappens.", "temporal lobe's network of meaning."],
  ],
  explain: [
    ["Broca formt Sätze, Wernicke ordnet", "Broca shapes sentences, Wernicke"],
    ["die Bedeutung: Synapsen wachsen.", "orders meaning: synapses grow."],
  ],
  project: [
    ["Was berührt, markiert die Amygdala –", "The amygdala tags what moves us –"],
    ["der Hippocampus speichert es stärker.", "the hippocampus stores it more firmly."],
  ],
  served: [
    ["Der Hippocampus überführt das Projekt", "The hippocampus turns the project"],
    ["in dauerhaftes Gedächtnis.", "into lasting memory."],
  ],
  recall: [
    ["Der präfrontale Cortex sucht die Spur,", "The prefrontal cortex searches for"],
    ["die der Hippocampus gelegt hat.", "the trace the hippocampus laid down."],
  ],
  end: [
    ["Erklärt, angewendet, abgerufen:", "Explained, applied, recalled:"],
    ["aus Neuronen wird ein Netz.", "neurons become a network."],
  ],
};

// ---------------------------------------------------------------------------
// Das Netz der Lernenden
// ---------------------------------------------------------------------------

/** Das Neuron des Begriffs selbst. */
export const CORE: Pt = [330, 186];

/**
 * Plätze für bis zu 15 Zutaten-Neuronen: im Großhirn so verteilt, dass auch zweizeilige
 * Beschriftungen einander und dem Begriff nicht in die Quere kommen (Abstand zum Rand,
 * Platz unter jedem Neuron), sortiert nach Nähe zum Begriff – die ersten Einfälle liegen innen.
 */
export const SLOTS: Pt[] = [
  [418, 201],
  [238, 171],
  [331, 120],
  [421, 150],
  [361, 258],
  [223, 222],
  [247, 123],
  [283, 270],
  [439, 264],
  [496, 210],
  [157, 168],
  [292, 318],
  [130, 228],
  [406, 318],
  [514, 270],
];

/** Feines Netz im ganzen Großhirn – die vielen Neuronen, die schon da sind (rein dekorativ). */
export const MESH: { dots: string; edges: string } = (() => {
  const rng = mulberry32(4711);
  const pts: Pt[] = [];
  for (let guard = 0; pts.length < 96 && guard < 8000; guard++) {
    const x = 108 + rng() * 434;
    const y = 92 + rng() * 270;
    if (![[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].every(([dx, dy]) => insideBrain(x + dx, y + dy))) continue;
    if (pts.some((q) => Math.hypot(q[0] - x, q[1] - y) < 20)) continue;
    pts.push([x, y]);
  }
  const seen = new Set<string>();
  const edges: string[] = [];
  pts.forEach((a, i) => {
    pts
      .map((b, j) => ({ j, d: Math.hypot(a[0] - b[0], a[1] - b[1]) }))
      .filter((o) => o.j !== i && o.d < 40)
      .sort((u, v) => u.d - v.d)
      .slice(0, 3)
      .forEach(({ j }) => {
        const k = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(k)) return;
        seen.add(k);
        const b = pts[j];
        edges.push(`M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`);
      });
  });
  return { dots: pts.map((p) => `M${p[0].toFixed(1)} ${p[1].toFixed(1)}h0`).join(""), edges: edges.join("") };
})();
