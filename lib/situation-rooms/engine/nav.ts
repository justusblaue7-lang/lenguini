/**
 * Begehbarkeit: Laufzonen (Rechtecke mit Höhe oder Rampe) und Hindernisse (Rechtecke pro Ebene).
 * Ebene 0 = Boden, 1 = Galerie, 2 = Treppe (dort gelten nur die Zonengrenzen).
 */
export interface WalkZone {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  level: number;
  y: number;
  ramp?: { axis: "x" | "z"; from: number; to: number; y0: number; y1: number };
}

export interface Blocker {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  level: number;
}

export interface Pos {
  x: number;
  y: number;
  z: number;
  level: number;
}

const STEP = 0.5;

export class Walker {
  zones: WalkZone[] = [];
  blockers = new Map<unknown, Blocker>();
  radius = 0.26;

  heightAt(zn: WalkZone, x: number, z: number) {
    if (!zn.ramp) return zn.y;
    const v = zn.ramp.axis === "x" ? x : z;
    const t = Math.min(1, Math.max(0, (v - zn.ramp.from) / (zn.ramp.to - zn.ramp.from)));
    return zn.ramp.y0 + (zn.ramp.y1 - zn.ramp.y0) * t;
  }

  private inside(zn: WalkZone, x: number, z: number) {
    return x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1;
  }

  free(x: number, z: number, level: number) {
    if (level === 2) return true;
    const r = this.radius;
    for (const b of this.blockers.values()) {
      if (b.level !== level) continue;
      const dx = Math.max(b.x0 - x, 0, x - b.x1);
      const dz = Math.max(b.z0 - z, 0, z - b.z1);
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  }

  /** Begehbarer Punkt in Reichweite der aktuellen Höhe – oder null. */
  resolve(x: number, z: number, curY: number, ignoreBlockers = false): Pos | null {
    let best: Pos | null = null;
    let bestD = Infinity;
    for (const zn of this.zones) {
      if (!this.inside(zn, x, z)) continue;
      const y = this.heightAt(zn, x, z);
      const d = Math.abs(y - curY);
      if (d > STEP || d >= bestD) continue;
      if (!ignoreBlockers && !this.free(x, z, zn.level)) continue;
      best = { x, y, z, level: zn.level };
      bestD = d;
    }
    return best;
  }

  /** Höhe ignorieren: irgendeine Zone an der Stelle (für Klicks auf Böden anderer Ebenen). */
  resolveAny(x: number, z: number, preferY: number): Pos | null {
    let best: Pos | null = null;
    let bestD = Infinity;
    for (const zn of this.zones) {
      if (!this.inside(zn, x, z)) continue;
      const y = this.heightAt(zn, x, z);
      const d = Math.abs(y - preferY);
      if (d >= bestD || !this.free(x, z, zn.level)) continue;
      best = { x, y, z, level: zn.level };
      bestD = d;
    }
    return best;
  }

  /** Schritt mit Gleiten an Hindernissen. */
  step(p: Pos, dx: number, dz: number): Pos {
    return this.resolve(p.x + dx, p.z + dz, p.y) ?? this.resolve(p.x + dx, p.z, p.y) ?? this.resolve(p.x, p.z + dz, p.y) ?? p;
  }

  /** Ist der gerade Weg frei (für Gleitflug statt Überblendung)? */
  clearPath(a: Pos, bx: number, bz: number) {
    const dist = Math.hypot(bx - a.x, bz - a.z);
    const n = Math.max(1, Math.ceil(dist / 0.12));
    let cur: Pos = a;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const next = this.resolve(a.x + (bx - a.x) * t, a.z + (bz - a.z) * t, cur.y);
      if (!next) return false;
      cur = next;
    }
    return true;
  }

  /** Nächster freier Punkt um (x, z) – für Ansichten, die knapp in Möbeln liegen. */
  nearestFree(x: number, z: number, y: number): Pos | null {
    const hit = this.resolveAny(x, z, y);
    if (hit) return hit;
    for (let r = 0.15; r < 2; r += 0.15)
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const p = this.resolveAny(x + Math.cos(a) * r, z + Math.sin(a) * r, y);
        if (p) return p;
      }
    return null;
  }
}
