import * as THREE from "three";
import type RAPIER_NS from "@dimforge/rapier3d-compat";
import { CONN, shapeHalf, shapeVolume, type Conn, type PartDef } from "./parts";

/**
 * Physik der Werkbank (Rapier, WebAssembly – erst geladen, wenn jemand prüft). Jedes Teil ist ein
 * Körper; angebaute Teile hängen über feste Verbindungen (Schraube, Heißkleber, Klebeband) oder
 * Drehgelenke (Rad, Propeller) am Teil darunter. Körper starten ungedreht, die Lage des Teils steckt
 * in der Form – so stimmen die Gelenkachsen beider Seiten überein.
 */
type R = typeof RAPIER_NS;
let lib: R | null = null;
export async function physics(): Promise<R> {
  if (lib) return lib;
  const mod = (await import("@dimforge/rapier3d-compat")) as unknown as { default?: R } & R;
  const r = (mod.default ?? mod) as R;
  await r.init();
  lib = r;
  return r;
}

export interface SimPart {
  uid: number;
  def: PartDef;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}
export interface SimLink {
  a: number;
  b: number;
  kind: "fix" | "spin";
  conn: Conn;
  /** Welt: Ansatzpunkt und Achse (Normale der Fläche) */
  anchor: THREE.Vector3;
  axis: THREE.Vector3;
}

export type TestKind = "stehen" | "rollen" | "strom" | "fallen" | "wasser";

export interface SimOpts {
  water?: { level: number; x0: number; x1: number; z0: number; z1: number };
  /** Motoren: uid → Drehzahl (rad/s, Vorzeichen = Richtung) */
  motors?: Map<number, number>;
  /** Bruchprobe (Fallprobe): Verbindungen geben nach, wenn die Kraft ihre Haltekraft übersteigt */
  breakable?: boolean;
  /** Feststellbremse: Räder ohne Motor drehen nicht (Standprobe) */
  brake?: boolean;
  /** Rollwiderstand der Räder (Winkeldämpfung) */
  rolling?: number;
}

interface Body {
  part: SimPart;
  body: RAPIER_NS.RigidBody;
  q0: THREE.Quaternion;
  half: THREE.Vector3;
}

/** Punkte eines 24-seitigen Prismas (Achse y) für die Hülle */
function prism(r: number, h: number, n = 24) {
  const a = new Float32Array(n * 2 * 3);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + Math.PI / n;
    const x = Math.cos(t) * r;
    const z = Math.sin(t) * r;
    a.set([x, -h / 2, z, x, h / 2, z], i * 6);
  }
  return a;
}

export class Sim {
  readonly world: RAPIER_NS.World;
  private bodies = new Map<number, Body>();
  /** fest verbundene Teile tragen ihren Auftrieb gemeinsam (über das schwerste Teil der Gruppe) */
  private carrier = new Map<number, Body>();
  private joints: { link: SimLink; joint: RAPIER_NS.ImpulseJoint; broken: boolean }[] = [];
  private events: RAPIER_NS.EventQueue;
  private ground: RAPIER_NS.Collider[] = [];
  readonly broken: SimLink[] = [];
  /** größte Aufprallkraft (N) */
  peakForce = 0;
  time = 0;

  constructor(
    private R: R,
    parts: SimPart[],
    links: SimLink[],
    private o: SimOpts = {},
  ) {
    const world = new R.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = 1 / 120;
    this.world = world;
    this.events = new R.EventQueue(true);
    // Werkbank (oben bei y = 0) bzw. Becken
    const gb = world.createRigidBody(R.RigidBodyDesc.fixed());
    // Werkbankplatte (3,2 × 1,4 m) und darunter der Hallenboden: wer über die Kante fährt, fällt
    const g = world.createCollider(R.ColliderDesc.cuboid(1.6, 0.05, 0.7).setTranslation(0, -0.05, 0).setFriction(0.8), gb);
    const floor = world.createCollider(R.ColliderDesc.cuboid(20, 0.05, 20).setTranslation(0, -0.96, 0).setFriction(0.9), gb);
    for (const c of [g, floor]) {
      c.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS);
      c.setContactForceEventThreshold(0);
      this.ground.push(c);
    }
    if (o.water) {
      const w = o.water;
      const hgt = w.level + 0.15;
      const wall = (cx: number, cz: number, hx: number, hz: number) => world.createCollider(R.ColliderDesc.cuboid(hx, hgt / 2, hz).setTranslation(cx, hgt / 2, cz), gb);
      wall(w.x0 - 0.01, (w.z0 + w.z1) / 2, 0.01, (w.z1 - w.z0) / 2 + 0.02);
      wall(w.x1 + 0.01, (w.z0 + w.z1) / 2, 0.01, (w.z1 - w.z0) / 2 + 0.02);
      wall((w.x0 + w.x1) / 2, w.z0 - 0.01, (w.x1 - w.x0) / 2 + 0.02, 0.01);
      wall((w.x0 + w.x1) / 2, w.z1 + 0.01, (w.x1 - w.x0) / 2 + 0.02, 0.01);
    }
    for (const p of parts) {
      const d = p.def;
      const desc = R.RigidBodyDesc.dynamic().setTranslation(p.pos.x, p.pos.y, p.pos.z).setLinearDamping(0.05).setAngularDamping(d.spin ? (o.rolling ?? 0.6) : 0.15);
      const body = world.createRigidBody(desc);
      body.enableCcd(true);
      const s = d.shape;
      const vol = Math.max(shapeVolume(s), 1e-7);
      // Runde Teile als feines Vieleck (24 Seiten): ein glatter Zylinder rollt in der Simulation ohne
      // Rollwiderstand von selbst los; das Vieleck liegt ruhig und rollt erst nach einem Schubs
      const cd = (s.kind === "box" ? R.ColliderDesc.cuboid(s.size[0] / 2, s.size[1] / 2, s.size[2] / 2) : s.kind === "cyl" ? (R.ColliderDesc.convexHull(prism(s.r, s.h, d.spin ? 48 : 24)) ?? R.ColliderDesc.cylinder(s.h / 2, s.r)) : R.ColliderDesc.ball(s.r))
        .setRotation({ x: p.quat.x, y: p.quat.y, z: p.quat.z, w: p.quat.w })
        .setDensity(d.mass / vol)
        .setFriction(d.friction ?? 0.6)
        .setRestitution(0.05);
      world.createCollider(cd, body);
      this.bodies.set(p.uid, { part: p, body, q0: p.quat.clone(), half: new THREE.Vector3(...shapeHalf(s)) });
    }
    const id = { w: 1, x: 0, y: 0, z: 0 };
    for (const l of links) {
      const A = this.bodies.get(l.a);
      const B = this.bodies.get(l.b);
      if (!A || !B) continue;
      const la = l.anchor.clone().sub(A.part.pos);
      const lb = l.anchor.clone().sub(B.part.pos);
      // Standprobe: Räder blockiert (fest), sonst drehbar
      const turns = l.kind === "spin" && !(o.brake && !o.motors?.has(l.a) && !o.motors?.has(l.b));
      const data = turns ? R.JointData.revolute({ x: la.x, y: la.y, z: la.z }, { x: lb.x, y: lb.y, z: lb.z }, { x: l.axis.x, y: l.axis.y, z: l.axis.z }) : R.JointData.fixed({ x: la.x, y: la.y, z: la.z }, id, { x: lb.x, y: lb.y, z: lb.z }, id);
      const joint = world.createImpulseJoint(data, A.body, B.body, true);
      joint.setContactsEnabled(false);
      // Motor treibt an, was an seiner Welle sitzt
      if (turns) {
        const sp = o.motors?.get(l.b) ?? o.motors?.get(l.a);
        if (sp !== undefined) {
          // Kraftmodell: Drehmoment = Faktor × (Soll − Ist); beim Anfahren etwa 0,25 Nm wie ein kleiner Getriebemotor
          const rj = joint as RAPIER_NS.RevoluteImpulseJoint;
          rj.configureMotorModel(R.MotorModel.ForceBased);
          rj.configureMotorVelocity(sp, 0.02);
        }
      }
      this.joints.push({ link: l, joint, broken: false });
    }
    // Gruppen starr verbundener Teile (Union-Find über feste Verbindungen)
    const root = new Map<number, number>();
    const find = (u: number): number => {
      let r = u;
      while (root.has(r) && root.get(r) !== r) r = root.get(r)!;
      return r;
    };
    for (const p of parts) root.set(p.uid, p.uid);
    for (const l of links) if (l.kind === "fix") root.set(find(l.a), find(l.b));
    const heavy = new Map<number, Body>();
    this.bodies.forEach((b, uid) => {
      const r = find(uid);
      const h = heavy.get(r);
      if (!h || b.part.def.mass > h.part.def.mass) heavy.set(r, b);
    });
    this.bodies.forEach((b, uid) => this.carrier.set(uid, heavy.get(find(uid)) ?? b));
  }

  /** Masse der Teile, die über intakte Verbindungen mit `uid` zusammenhängen, ohne die Verbindung `skip` */
  private sideMass(uid: number, skip: number) {
    const seen = new Set<number>([uid]);
    const st = [uid];
    let m = 0;
    while (st.length) {
      const u = st.pop()!;
      m += this.bodies.get(u)?.part.def.mass ?? 0;
      this.joints.forEach((j, i) => {
        if (j.broken || i === skip) return;
        const v = j.link.a === u ? j.link.b : j.link.b === u ? j.link.a : -1;
        if (v >= 0 && !seen.has(v)) {
          seen.add(v);
          st.push(v);
        }
      });
    }
    return m;
  }

  step(dt = 1 / 60) {
    const R = this.R;
    const n = Math.max(1, Math.round(dt / this.world.timestep));
    let total = 0;
    this.bodies.forEach((b) => (total += b.part.def.mass));
    for (let k = 0; k < n; k++) {
      if (this.o.water) this.buoyancy();
      this.world.step(this.events);
      let f = 0;
      this.events.drainContactForceEvents((e) => {
        f = Math.max(f, e.totalForceMagnitude());
      });
      this.peakForce = Math.max(this.peakForce, f);
      if (this.o.breakable && f > 0) {
        const acc = f / Math.max(total, 0.01);
        this.joints.forEach((j, i) => {
          if (j.broken) return;
          const strength = j.link.kind === "spin" ? 300 : (CONN.get(j.link.conn)?.strength ?? 100);
          const load = Math.min(this.sideMass(j.link.a, i), this.sideMass(j.link.b, i)) * acc;
          if (load > strength) {
            j.broken = true;
            this.world.removeImpulseJoint(j.joint, true);
            this.broken.push(j.link);
          }
        });
      }
      void R;
    }
    this.time += dt;
  }

  /**
   * Auftrieb je Teil (Anteil unter Wasser aus der gedrehten Hülle), getragen von der Gruppe; dazu
   * Wasserwiderstand am Träger – je mehr Volumen eintaucht, desto zäher bewegt sich der Aufbau.
   */
  private buoyancy() {
    const w = this.o.water!;
    const q = new THREE.Quaternion();
    // Kräfte und Drehmomente (addForceAtPoint erzeugt beide) vor jedem Schritt löschen
    this.bodies.forEach((b) => {
      b.body.resetForces(true);
      b.body.resetTorques(true);
    });
    const sub = new Map<Body, number>();
    const cell = new THREE.Vector3();
    const ext = new THREE.Vector3();
    this.bodies.forEach((b) => {
      const r = b.body.rotation();
      const t = b.body.translation();
      q.set(r.x, r.y, r.z, r.w).multiply(b.q0);
      if (!(t.x > w.x0 && t.x < w.x1 && t.z > w.z0 && t.z < w.z1)) return;
      // in Zellen von etwa 4 cm teilen: so wandert der Auftrieb zum tiefer eingetauchten Ende
      const n = [b.half.x, b.half.y, b.half.z].map((h) => Math.max(1, Math.min(6, Math.round((2 * h) / 0.04))));
      const hc = new THREE.Vector3(b.half.x / n[0], b.half.y / n[1], b.half.z / n[2]);
      // halbe Höhe einer gedrehten Zelle
      const ax = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)].map((a) => a.applyQuaternion(q));
      const hy = Math.abs(ax[0].y) * hc.x + Math.abs(ax[1].y) * hc.y + Math.abs(ax[2].y) * hc.z;
      const vol = (b.part.def.displace ?? shapeVolume(b.part.def.shape)) / (n[0] * n[1] * n[2]);
      const c = this.carrier.get(b.part.uid) ?? b;
      for (let i = 0; i < n[0]; i++)
        for (let j = 0; j < n[1]; j++)
          for (let k = 0; k < n[2]; k++) {
            cell.set(-b.half.x + (2 * i + 1) * hc.x, -b.half.y + (2 * j + 1) * hc.y, -b.half.z + (2 * k + 1) * hc.z).applyQuaternion(q);
            ext.set(cell.x + t.x, cell.y + t.y, cell.z + t.z);
            const lo = ext.y - hy;
            const f = THREE.MathUtils.clamp((w.level - lo) / Math.max(2 * hy, 1e-4), 0, 1);
            if (f <= 0) continue;
            const cy = lo + (Math.min(w.level, ext.y + hy) - lo) / 2;
            // vom Träger der Gruppe getragen: leichte Flaschen reißen sonst an ihrer Verbindung
            c.body.addForceAtPoint({ x: 0, y: 1000 * 9.81 * vol * f, z: 0 }, { x: ext.x, y: cy, z: ext.z }, true);
            sub.set(c, (sub.get(c) ?? 0) + vol * f);
          }
    });
    new Set(this.carrier.values()).forEach((c) => {
      const k = Math.min(1, (sub.get(c) ?? 0) / 0.0004);
      c.body.setLinearDamping(0.05 + 7 * k);
      c.body.setAngularDamping((c.part.def.spin ? (this.o.rolling ?? 0.6) : 0.15) + 7 * k);
    });
  }

  /** Lage eines Teils jetzt (Welt) */
  pose(uid: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const b = this.bodies.get(uid);
    if (!b) return false;
    const t = b.body.translation();
    const r = b.body.rotation();
    pos.set(t.x, t.y, t.z);
    quat.set(r.x, r.y, r.z, r.w).multiply(b.q0);
    return true;
  }

  /** allen Teilen dieselbe Anfangsgeschwindigkeit geben (Schubs) */
  push(v: THREE.Vector3) {
    this.bodies.forEach((b) => b.body.setLinvel({ x: v.x, y: v.y, z: v.z }, true));
  }

  dispose() {
    this.events.free();
    this.world.free();
  }
}
