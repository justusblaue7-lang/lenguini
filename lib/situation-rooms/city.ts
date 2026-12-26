/**
 * Stadt der Zukunft – das Stadtmodell als Spiel mit echten Abhängigkeiten. Auf einem Raster aus
 * 8 × 5 Feldern stehen Bausteine; ein Fluss teilt die Stadt. Jede Kennzahl ist nachvollziehbar:
 *
 *  Energie     Erzeugung (Sonne, Wind, Kohle) gegen Verbrauch (Wohnen, Schule, Klinik …)
 *  Mobilität   Anteil der Wohnungen höchstens zwei Felder von einer Tramhaltestelle
 *  Grün        Anteil der Wohnungen direkt neben einem Park oder einer vertikalen Farm
 *  Versorgung  Anteil der Wohnungen mit Schule und Klinik in drei Feldern Umkreis
 *  Wasser      Wasserwerke am Fluss versorgen je acht Wohnungen
 *  Klima       Kohle und Parkhäuser kosten Klima
 *
 * Die Stadt funktioniert, wenn mindestens acht Wohnungen da sind und jede Kennzahl ≥ 80 % liegt.
 * „Hitzewelle“ (nur im Auftrag, von der Lehrkraft gesetzt): Grün muss 100 % erreichen, Kühlen
 * kostet ein Viertel mehr Energie. Reine Daten und Rechnung, ohne three.js.
 */
import type { VocabKey } from "./vocab";

export type PieceKind = "wohnhaus" | "hochhaus" | "park" | "solar" | "windrad" | "tram" | "schule" | "klinik" | "wasser" | "farm" | "kohle" | "parkhaus" | "idee";
export type Metric = "energie" | "mobilitaet" | "gruen" | "versorgung" | "wasser" | "klima";
export type Scenario = "normal" | "hitze";

export interface CityPiece {
  id: string;
  kind: PieceKind;
  c: number;
  r: number;
  rot: number;
  /** Name der eigenen Erfindung (nur „idee“) */
  label?: string;
  /** Wobei die Erfindung hilft (nur „idee“) */
  boost?: Metric;
}

export const COLS = 8;
export const ROWS = 5;
export const RIVER: [number, number][] = [
  [5, 0],
  [5, 1],
  [4, 1],
  [4, 2],
  [4, 3],
  [4, 4],
];
const riverSet = new Set(RIVER.map(([c, r]) => `${c},${r}`));
export const isRiver = (c: number, r: number) => riverSet.has(`${c},${r}`);

type L = { de: string; en: string };

export const PIECES: Record<PieceKind, { name: L; hint: L; vocab: VocabKey; units?: number; energy: number; old?: boolean }> = {
  wohnhaus: { name: { de: "Wohnhaus", en: "Housing block" }, hint: { de: "Eine Wohnung braucht Strom, Tram, Grün, Schule und Klinik in der Nähe.", en: "A home needs power, a tram, green space, a school and a clinic nearby." }, vocab: "house", units: 1, energy: -1 },
  hochhaus: { name: { de: "Wohnturm", en: "Residential tower" }, hint: { de: "Zwei Wohnungen auf einem Feld – braucht doppelt so viel Strom.", en: "Two homes on one square – needs twice the power." }, vocab: "tower", units: 2, energy: -2 },
  park: { name: { de: "Park", en: "Park" }, hint: { de: "Grün für alle direkt angrenzenden Felder.", en: "Green space for every adjacent square." }, vocab: "park", energy: 0 },
  solar: { name: { de: "Solarfeld", en: "Solar field" }, hint: { de: "Erzeugt 2 Einheiten Strom, sauber.", en: "Generates 2 units of clean power." }, vocab: "solarPanel", energy: 2 },
  windrad: { name: { de: "Windrad", en: "Wind turbine" }, hint: { de: "Erzeugt 3 Einheiten Strom, sauber.", en: "Generates 3 units of clean power." }, vocab: "windTurbine", energy: 3 },
  tram: { name: { de: "Tramhaltestelle", en: "Tram stop" }, hint: { de: "Bringt alle Wohnungen in zwei Feldern Umkreis in Bewegung.", en: "Connects every home within two squares." }, vocab: "tram", energy: -0.5 },
  schule: { name: { de: "Schule", en: "School" }, hint: { de: "Versorgt drei Felder Umkreis.", en: "Serves a radius of three squares." }, vocab: "school", energy: -1 },
  klinik: { name: { de: "Klinik", en: "Clinic" }, hint: { de: "Versorgt drei Felder Umkreis.", en: "Serves a radius of three squares." }, vocab: "hospital", energy: -1 },
  wasser: { name: { de: "Wasserwerk", en: "Waterworks" }, hint: { de: "Muss am Fluss stehen; versorgt acht Wohnungen.", en: "Must stand by the river; supplies eight homes." }, vocab: "waterworks", energy: -1 },
  farm: { name: { de: "Vertikale Farm", en: "Vertical farm" }, hint: { de: "Gemüse im Turm: Grün für die Nachbarfelder.", en: "Vegetables in a tower: green space for its neighbours." }, vocab: "verticalFarm", energy: -1 },
  kohle: { name: { de: "Kohlekraftwerk", en: "Coal power plant" }, hint: { de: "Viel Strom (5), aber schlecht fürs Klima.", en: "Lots of power (5), but bad for the climate." }, vocab: "powerPlant", energy: 5, old: true },
  parkhaus: { name: { de: "Parkhaus", en: "Multi-storey car park" }, hint: { de: "Autos bringen ein Feld weit – und kosten Klima.", en: "Cars reach one square – and cost climate." }, vocab: "carPark", energy: 0, old: true },
  idee: { name: { de: "Deine Erfindung", en: "Your invention" }, hint: { de: "Etwas, das es noch nicht gibt. Gib ihm einen Namen und entscheide, wobei es hilft.", en: "Something that doesn’t exist yet. Name it and decide what it helps with." }, vocab: "invention", energy: -0.5 },
};

export const METRICS: { id: Metric; name: L }[] = [
  { id: "energie", name: { de: "Energie", en: "Energy" } },
  { id: "mobilitaet", name: { de: "Mobilität", en: "Mobility" } },
  { id: "gruen", name: { de: "Grün", en: "Green" } },
  { id: "versorgung", name: { de: "Versorgung", en: "Services" } },
  { id: "wasser", name: { de: "Wasser", en: "Water" } },
  { id: "klima", name: { de: "Klima", en: "Climate" } },
];

/** Die alte Stadt: funktioniert noch nicht (kein Grün, keine Tram, keine Klinik, Kohle). */
export const START_CITY: CityPiece[] = [
  { id: "w1", kind: "wohnhaus", c: 0, r: 0, rot: 0 },
  { id: "w2", kind: "wohnhaus", c: 1, r: 0, rot: 0 },
  { id: "w3", kind: "wohnhaus", c: 0, r: 2, rot: 1 },
  { id: "w4", kind: "wohnhaus", c: 2, r: 3, rot: 0 },
  { id: "w5", kind: "wohnhaus", c: 6, r: 1, rot: 2 },
  { id: "w6", kind: "wohnhaus", c: 7, r: 3, rot: 0 },
  { id: "t1", kind: "hochhaus", c: 1, r: 2, rot: 0 },
  { id: "t2", kind: "hochhaus", c: 6, r: 3, rot: 1 },
  { id: "k1", kind: "kohle", c: 7, r: 0, rot: 0 },
  { id: "p1", kind: "parkhaus", c: 2, r: 1, rot: 0 },
  { id: "s1", kind: "schule", c: 3, r: 2, rot: 0 },
  { id: "h2o", kind: "wasser", c: 3, r: 4, rot: 0 },
];

export const MIN_UNITS = 8;

export interface CityEval {
  units: number;
  scores: Record<Metric, number>;
  works: boolean;
  /** je Wohn-Baustein: welche Bedürfnisse fehlen */
  missing: Record<string, Metric[]>;
  supply: number;
  demand: number;
}

const cheb = (a: CityPiece, b: CityPiece) => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));

export function evaluate(pieces: CityPiece[], scenario: Scenario = "normal"): CityEval {
  const homes = pieces.filter((p) => PIECES[p.kind].units);
  const units = homes.reduce((s, p) => s + (PIECES[p.kind].units ?? 0), 0);
  let supply = 0;
  let demand = 0;
  for (const p of pieces) {
    const e = PIECES[p.kind].energy;
    if (e > 0) supply += e;
    else demand -= e;
  }
  if (scenario === "hitze") demand *= 1.25;
  const of = (k: PieceKind) => pieces.filter((p) => p.kind === k);
  const trams = of("tram");
  const cars = of("parkhaus");
  const greens = [...of("park"), ...of("farm")];
  const schools = of("schule");
  const clinics = of("klinik");
  const waterworks = of("wasser").filter((w) => [-1, 0, 1].some((dc) => [-1, 0, 1].some((dr) => (dc || dr) && isRiver(w.c + dc, w.r + dr))));
  const missing: Record<string, Metric[]> = {};
  let mob = 0;
  let green = 0;
  let serv = 0;
  for (const h of homes) {
    const u = PIECES[h.kind].units ?? 0;
    const m: Metric[] = [];
    if (trams.some((t) => cheb(t, h) <= 2) || cars.some((c) => cheb(c, h) <= 1)) mob += u;
    else m.push("mobilitaet");
    if (greens.some((g) => cheb(g, h) <= 1)) green += u;
    else m.push("gruen");
    if (schools.some((s) => cheb(s, h) <= 3) && clinics.some((c) => cheb(c, h) <= 3)) serv += u;
    else m.push("versorgung");
    missing[h.id] = m;
  }
  const ideas = of("idee");
  const boost = (k: Metric) => ideas.filter((i) => i.boost === k).length * 0.15;
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const scores: Record<Metric, number> = {
    energie: clamp01((demand > 0 ? supply / demand : supply > 0 ? 1 : 0) + boost("energie")),
    mobilitaet: clamp01((units ? mob / units : 0) + boost("mobilitaet")),
    gruen: clamp01((units ? green / units : 0) + boost("gruen")),
    versorgung: clamp01((units ? serv / units : 0) + boost("versorgung")),
    wasser: clamp01((units ? (waterworks.length * 8) / units : 0) + boost("wasser")),
    klima: clamp01(1 - 0.5 * of("kohle").length - 0.2 * cars.length + boost("klima")),
  };
  if (scores.energie < 0.8) for (const h of homes) missing[h.id].push("energie");
  const need = (k: Metric) => (scenario === "hitze" && k === "gruen" ? 1 : 0.8);
  const works = units >= MIN_UNITS && METRICS.every((m) => scores[m.id] >= need(m.id) - 1e-9);
  return { units, scores, works, missing, supply, demand };
}

/** Freies, bebaubares Feld möglichst nahe (c, r). */
export function freeCell(pieces: CityPiece[], c: number, r: number, ignore?: string): [number, number] | null {
  const taken = new Set(pieces.filter((p) => p.id !== ignore).map((p) => `${p.c},${p.r}`));
  let best: [number, number] | null = null;
  let bd = Infinity;
  for (let cc = 0; cc < COLS; cc++)
    for (let rr = 0; rr < ROWS; rr++) {
      if (taken.has(`${cc},${rr}`) || isRiver(cc, rr)) continue;
      const d = Math.hypot(cc - c, rr - r);
      if (d < bd) {
        bd = d;
        best = [cc, rr];
      }
    }
  return best;
}

export function cellFree(pieces: CityPiece[], c: number, r: number, ignore?: string) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS || isRiver(c, r)) return false;
  return !pieces.some((p) => p.id !== ignore && p.c === c && p.r === r);
}
