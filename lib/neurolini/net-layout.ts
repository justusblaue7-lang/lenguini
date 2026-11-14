/*
 * Die Anordnung der Netze von Neurolini – so, dass man sie lesen kann:
 *   - Verbundene Wörter rücken zusammen: Ein Cluster heißt „das gehört für mich zusammen“.
 *   - Lose Wörter bleiben außen auf einem Ring: Man sieht sofort, was noch nicht verknüpft ist.
 *   - Beschriftungen überlappen sich nicht, Linien laufen möglichst nicht durch die Mitte und
 *     kreuzen sich so selten wie möglich (zuletzt werden Plätze getauscht, wenn das hilft).
 *
 * Reine Funktion ohne Zufall: gleiche Eingabe, gleiches Bild. Ergebnisse werden gemerkt, damit das
 * Tippen im Textfeld nichts neu berechnet, solange sich keine Verbindung ändert.
 */

export interface LayoutBox {
  id: string;
  /** Platzbedarf der Beschriftung (Mittelpunkt = gemeldete Position). */
  w: number;
  h: number;
}

export interface LayoutLink {
  a: string;
  b: string;
  w: number;
}

export interface LayoutSpace {
  /** Name des Raums (Teil des Merk-Schlüssels). */
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  /** Ring für lose Wörter. */
  ringX: number;
  ringY: number;
  /** Sperrzone in der Mitte (halbe Breite und Höhe) – dort steht der Begriff. */
  hubX: number;
  hubY: number;
  /** Ruhelänge einer Verbindung. */
  rest: number;
  /** Abstand zwischen Beschriftungen. */
  gap: number;
  /** Optional: weitere Form, die nicht verlassen werden darf (das Großhirn). */
  inside?: (x: number, y: number) => boolean;
}

export type Pos = { x: number; y: number };
export type Positions = ReadonlyMap<string, Pos>;

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

function segmentsCross(a: Pos, b: Pos, c: Pos, d: Pos): boolean {
  const o = (p: Pos, q: Pos, r: Pos) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/** Wie viele Linienpaare kreuzen sich? (Paare mit gemeinsamem Wort zählen nicht.) */
export function countCrossings(pos: Positions, links: readonly LayoutLink[]): number {
  let n = 0;
  for (let i = 0; i < links.length; i++) {
    const a = pos.get(links[i].a);
    const b = pos.get(links[i].b);
    if (!a || !b) continue;
    for (let j = i + 1; j < links.length; j++) {
      if (links[i].a === links[j].a || links[i].a === links[j].b || links[i].b === links[j].a || links[i].b === links[j].b) continue;
      const c = pos.get(links[j].a);
      const d = pos.get(links[j].b);
      if (c && d && segmentsCross(a, b, c, d)) n++;
    }
  }
  return n;
}

function compute(boxes: readonly LayoutBox[], links: readonly LayoutLink[], s: LayoutSpace): Map<string, Pos> {
  const n = boxes.length;
  const index = new Map(boxes.map((b, i) => [b.id, i]));
  const edges = links
    .filter((l) => l.w > 0)
    .map((l) => ({ i: index.get(l.a), j: index.get(l.b), w: l.w }))
    .filter((e): e is { i: number; j: number; w: number } => e.i !== undefined && e.j !== undefined);
  const linked = boxes.map((_, i) => edges.some((e) => e.i === i || e.j === i));
  const angle = boxes.map((_, i) => -Math.PI / 2 + i * GOLDEN);
  const x = angle.map((a) => s.cx + s.ringX * 0.82 * Math.cos(a));
  const y = angle.map((a) => s.cy + s.ringY * 0.82 * Math.sin(a));

  const keep = (i: number) => {
    const b = boxes[i];
    x[i] = clamp(x[i], s.x0 + b.w / 2, s.x1 - b.w / 2);
    y[i] = clamp(y[i], s.y0 + b.h / 2, s.y1 - b.h / 2);
    if (s.inside && !s.inside(x[i], y[i])) {
      for (let t = 0.08; t <= 1; t += 0.08) {
        const nx = x[i] + (s.cx - x[i]) * t;
        const ny = y[i] + (s.cy - y[i]) * t;
        if (s.inside(nx, ny)) {
          x[i] = nx;
          y[i] = ny;
          break;
        }
      }
    }
  };

  const relax = (iterations: number) => {
    for (let it = 0; it < iterations; it++) {
      const heat = 1 - it / iterations;
      const fx = new Array<number>(n).fill(0);
      const fy = new Array<number>(n).fill(0);
      // Abstoßung: Beschriftungen brauchen Platz, in der Breite mehr als in der Höhe
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const dx = x[j] - x[i];
          const dy = y[j] - y[i];
          const d = Math.hypot(dx / ((boxes[i].w + boxes[j].w) / 2 + s.gap), dy / ((boxes[i].h + boxes[j].h) / 2 + s.gap)) || 0.01;
          if (d >= 2.4) continue;
          const f = (2.4 - d) * 8;
          const len = Math.hypot(dx, dy) || 1;
          const ux = len > 0.01 ? dx / len : Math.cos(i);
          const uy = len > 0.01 ? dy / len : Math.sin(i);
          fx[i] -= ux * f;
          fy[i] -= uy * f;
          fx[j] += ux * f;
          fy[j] += uy * f;
        }
      // Verbindungen ziehen zusammen, starke kürzer
      for (const e of edges) {
        const dx = x[e.j] - x[e.i];
        const dy = y[e.j] - y[e.i];
        const len = Math.hypot(dx, dy) || 1;
        const rest = Math.max((boxes[e.i].w + boxes[e.j].w) * 0.42, s.rest - 8 * Math.min(e.w, 4));
        const f = (len - rest) * 0.13;
        fx[e.i] += (dx / len) * f;
        fy[e.i] += (dy / len) * f;
        fx[e.j] -= (dx / len) * f;
        fy[e.j] -= (dy / len) * f;
      }
      for (let i = 0; i < n; i++) {
        if (linked[i]) {
          // Verbundene sammeln sich um den Begriff
          fx[i] += (s.cx - x[i]) * 0.006;
          fy[i] += (s.cy - y[i]) * 0.01;
        } else {
          // Lose bleiben auf dem Ring
          fx[i] += (s.cx + s.ringX * Math.cos(angle[i]) - x[i]) * 0.09;
          fy[i] += (s.cy + s.ringY * Math.sin(angle[i]) - y[i]) * 0.09;
        }
        // Sperrzone um den Begriff
        const nx = (x[i] - s.cx) / (s.hubX + boxes[i].w / 2);
        const ny = (y[i] - s.cy) / (s.hubY + boxes[i].h / 2);
        const nd = Math.hypot(nx, ny);
        if (nd < 1) {
          const len = nd || 0.01;
          const push = (1 - nd) * 26;
          fx[i] += ((nx || 0.6) / len) * push;
          fy[i] += ((ny || -0.8) / len) * push;
        }
      }
      // Linien nicht durch den Begriff
      if (s.hubX > 0)
        for (const e of edges) {
          const ax = (x[e.i] - s.cx) / s.hubX;
          const ay = (y[e.i] - s.cy) / s.hubY;
          const bx = (x[e.j] - s.cx) / s.hubX;
          const by = (y[e.j] - s.cy) / s.hubY;
          const vx = bx - ax;
          const vy = by - ay;
          const t = clamp(-(ax * vx + ay * vy) / (vx * vx + vy * vy || 1), 0, 1);
          const px = ax + vx * t;
          const py = ay + vy * t;
          const d = Math.hypot(px, py);
          if (d < 1.15) {
            const len = d || 0.01;
            const push = (1.15 - d) * 16;
            const ox = ((px || 0.7) / len) * push;
            const oy = ((py || 0.7) / len) * push;
            fx[e.i] += ox;
            fy[e.i] += oy;
            fx[e.j] += ox;
            fy[e.j] += oy;
          }
        }
      const step = 1.5 + 11 * heat;
      for (let i = 0; i < n; i++) {
        x[i] += clamp(fx[i], -step, step);
        y[i] += clamp(fy[i], -step, step);
        keep(i);
      }
    }
  };

  const separate = () => {
    for (let pass = 0; pass < 70; pass++) {
      let moved = false;
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const ox = (boxes[i].w + boxes[j].w) / 2 + s.gap - Math.abs(x[j] - x[i]);
          const oy = (boxes[i].h + boxes[j].h) / 2 + s.gap - Math.abs(y[j] - y[i]);
          if (ox <= 0 || oy <= 0) continue;
          moved = true;
          // Bevorzugt übereinander schieben: Text ist breiter als hoch
          if (oy < ox * 1.2) {
            const sign = y[j] > y[i] || (y[j] === y[i] && j > i) ? 1 : -1;
            y[i] -= (sign * oy) / 2 + 0.5 * sign;
            y[j] += (sign * oy) / 2 + 0.5 * sign;
          } else {
            const sign = x[j] >= x[i] ? 1 : -1;
            x[i] -= (sign * ox) / 2 + 0.5 * sign;
            x[j] += (sign * ox) / 2 + 0.5 * sign;
          }
          keep(i);
          keep(j);
        }
      if (!moved) break;
    }
  };

  const crossings = () => {
    let c = 0;
    const at = (i: number): Pos => ({ x: x[i], y: y[i] });
    for (let p = 0; p < edges.length; p++)
      for (let q = p + 1; q < edges.length; q++) {
        const A = edges[p];
        const B = edges[q];
        if (A.i === B.i || A.i === B.j || A.j === B.i || A.j === B.j) continue;
        if (segmentsCross(at(A.i), at(A.j), at(B.i), at(B.j))) c++;
      }
    return c;
  };

  relax(240);
  // Plätze tauschen, wenn dadurch weniger Linien kreuzen
  if (edges.length > 2)
    for (let round = 0; round < 3; round++) {
      let best = crossings();
      if (best === 0) break;
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          [x[i], x[j]] = [x[j], x[i]];
          [y[i], y[j]] = [y[j], y[i]];
          const c = crossings();
          if (c < best) best = c;
          else {
            [x[i], x[j]] = [x[j], x[i]];
            [y[i], y[j]] = [y[j], y[i]];
          }
        }
      relax(50);
    }
  separate();

  // Auf eine Stelle gerundet: Winkelfunktionen rechnen in Server und Browser minimal verschieden
  return new Map(boxes.map((b, i) => [b.id, { x: Math.round(x[i] * 10) / 10, y: Math.round(y[i] * 10) / 10 }]));
}

const CACHE = new Map<string, Map<string, Pos>>();

export function layoutNet(boxes: readonly LayoutBox[], links: readonly LayoutLink[], space: LayoutSpace): Positions {
  const key = `${space.name}:${[space.x0, space.y0, space.x1, space.y1, space.cx, space.cy, space.ringX, space.ringY, space.hubX, space.hubY, space.rest, space.gap].join(",")}#${boxes.map((b) => `${b.id}:${Math.round(b.w)}:${Math.round(b.h)}`).join(",")}#${links
    .filter((l) => l.w > 0)
    .map((l) => `${l.a}|${l.b}:${Math.min(l.w, 4)}`)
    .sort()
    .join(",")}`;
  const hit = CACHE.get(key);
  if (hit) return hit;
  const result = compute(boxes, links, space);
  if (CACHE.size > 200) CACHE.clear();
  CACHE.set(key, result);
  return result;
}
