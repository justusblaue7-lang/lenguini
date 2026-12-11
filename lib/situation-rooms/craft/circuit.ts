import { PART, type PartDef } from "./parts";

/**
 * Stromkreis der Werkbank: Anschlüsse (je Teil 0 = Plus/Anode, 1 = Minus/Kathode) sind Knoten,
 * Kabel verbinden Knoten, Schalter verbinden ihre Anschlüsse (wenn an). Jede Quelle sucht alle
 * Wege von Plus nach Minus; Verbraucher auf einem Weg liegen in Reihe und teilen sich die Spannung.
 * Ergebnis je Verbraucher: an/aus, Spannung, Richtung (Motor dreht rückwärts, LED sperrt) und warum.
 */
export interface WireEnd {
  uid: number;
  t: 0 | 1;
}
export interface Wire {
  a: WireEnd;
  b: WireEnd;
}
export interface CircuitPart {
  uid: number;
  def: PartDef;
  /** Solarzelle bekommt Licht (Oberseite zeigt nach oben) */
  lit?: boolean;
}

export type LoadState = { uid: number; on: boolean; volt: number; dir: 1 | -1; why: "ok" | "keinKreis" | "zuWenig" | "zuViel" | "falschrum" | "ausgeschaltet" };
export interface CircuitResult {
  loads: LoadState[];
  shorts: number[];
  /** Quellen, die einen geschlossenen Kreis haben */
  sources: { uid: number; volt: number; used: boolean }[];
  wires: number;
}

const key = (e: WireEnd) => `${e.uid}:${e.t}`;

export function analyse(parts: CircuitPart[], wires: Wire[], switchesOn = true): CircuitResult {
  const byUid = new Map(parts.map((p) => [p.uid, p]));
  // Kanten: Kabel (0 Ω), geschlossene Schalter (0 Ω), Verbraucher (Last)
  type Edge = { to: string; load?: number; from: string };
  const adj = new Map<string, Edge[]>();
  const add = (a: string, b: string, load?: number) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push({ to: b, load, from: a });
    adj.get(b)!.push({ to: a, load, from: b });
  };
  for (const w of wires) if (byUid.has(w.a.uid) && byUid.has(w.b.uid)) add(key(w.a), key(w.b));
  const loads: CircuitPart[] = [];
  const sources: CircuitPart[] = [];
  for (const p of parts) {
    const e = p.def.elec;
    if (!e) continue;
    const a = `${p.uid}:0`;
    const b = `${p.uid}:1`;
    if (e.kind === "switch") {
      if (switchesOn) add(a, b);
    } else if (e.kind === "battery" || e.kind === "solar") sources.push(p);
    else {
      loads.push(p);
      add(a, b, p.uid);
    }
  }
  const best = new Map<number, { volt: number; dir: 1 | -1 }>();
  const shorts: number[] = [];
  const srcOut: CircuitResult["sources"] = [];
  for (const s of sources) {
    const volt = s.def.elec!.kind === "solar" && !s.lit ? 0 : s.def.elec!.volt;
    const start = `${s.uid}:0`;
    const goal = `${s.uid}:1`;
    let used = false;
    // Tiefensuche über einfache Wege (kleine Schaltungen – begrenzt)
    const seen = new Set<string>([start]);
    const path: { load?: number; enter?: number }[] = [];
    let count = 0;
    const visit = (node: string) => {
      if (count > 400) return;
      if (node === goal) {
        count++;
        const ls = path.filter((x) => x.load !== undefined);
        if (!ls.length) {
          if (!shorts.includes(s.uid)) shorts.push(s.uid);
          return;
        }
        used = true;
        const per = volt / ls.length;
        for (const l of ls) {
          const prev = best.get(l.load!);
          const dir: 1 | -1 = l.enter === 0 ? 1 : -1;
          if (!prev || per > prev.volt) best.set(l.load!, { volt: per, dir });
        }
        return;
      }
      for (const e of adj.get(node) ?? []) {
        if (seen.has(e.to)) continue;
        // nicht durch eine andere Quelle hindurch
        const owner = Number(e.to.split(":")[0]);
        const op = byUid.get(owner);
        if (op && (op.def.elec?.kind === "battery" || op.def.elec?.kind === "solar") && owner !== s.uid) continue;
        seen.add(e.to);
        const enter = e.load !== undefined ? (Number(e.from.split(":")[1]) as 0 | 1) : undefined;
        path.push({ load: e.load, enter });
        visit(e.to);
        path.pop();
        seen.delete(e.to);
      }
    };
    visit(start);
    srcOut.push({ uid: s.uid, volt, used });
  }
  const out: LoadState[] = loads.map((l) => {
    const e = l.def.elec!;
    const b = best.get(l.uid);
    if (!b) return { uid: l.uid, on: false, volt: 0, dir: 1, why: switchesOn ? "keinKreis" : "ausgeschaltet" };
    if (e.kind === "led" && b.dir < 0) return { uid: l.uid, on: false, volt: b.volt, dir: -1, why: "falschrum" };
    if (b.volt < e.volt) return { uid: l.uid, on: false, volt: b.volt, dir: b.dir, why: "zuWenig" };
    if (e.max && b.volt > e.max * 1.5) return { uid: l.uid, on: false, volt: b.volt, dir: b.dir, why: "zuViel" };
    return { uid: l.uid, on: true, volt: b.volt, dir: b.dir, why: "ok" };
  });
  return { loads: out, shorts, sources: srcOut, wires: wires.length };
}

export const isElec = (id: string) => !!PART.get(id)?.elec;
