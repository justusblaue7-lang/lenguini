import * as THREE from "three";
import type RAPIER_NS from "@dimforge/rapier3d-compat";
import { shapeHalf, shapeVolume, type PartDef, type Shape } from "./parts";

/**
 * Physik der Werkbank (Rapier, WebAssembly – erst geladen, wenn jemand ausprobiert).
 *
 * Fest verbundene Teile bilden zusammen einen starren Körper mit mehreren Formen. Räder sitzen auf
 * Drehgelenken und drehen frei oder vom Motor getrieben. Kräfte je Schritt: Auftrieb im Wasser,
 * Luftwiderstand, Heliumballons. Im Hof lenken zwei Motoren links und rechts über ihr Tempo.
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
export type LinkKind = "fix" | "spin";
export interface SimLink {
  a: number;
  b: number;
  kind: LinkKind;
  /** Welt: Ansatzpunkt und Normale der Fläche (bei Rädern die Achse) */
  anchor: THREE.Vector3;
  axis: THREE.Vector3;
}

export type TestKind = "stehen" | "strom" | "wasser" | "fahren";

/** Steuerung beim Fahren, je −1 … 1 */
export interface Control {
  throttle: number;
  steer: number;
}

export interface SimOpts {
  water?: { level: number; x0: number; x1: number; z0: number; z1: number };
  /** Motoren mit Strom: uid → Spannung und Richtung (Polung) */
  motors?: Map<number, { volt: number; dir: 1 | -1 }>;
  /** Feststellbremse: Räder ohne Motor drehen nicht (Standprobe) */
  brake?: boolean;
  /** Rollwiderstand der Räder (Winkeldämpfung) */
  rolling?: number;
  /** im Hof fahren: Motoren hören auf die Steuerung */
  field?: boolean;
  control?: Control;
  /** Fahrtrichtung (Welt, beim Start) */
  forward?: THREE.Vector3;
}

const RHO = 1.2;
const G = 9.81;
const UP = new THREE.Vector3(0, 1, 0);
/** Drehsinn des Gelenkmotors gegenüber der Anbau-Normale (in Rapier: Körper 2 relativ zu Körper 1) */
const MOTOR_SIGN = -1;

interface Body {
  body: RAPIER_NS.RigidBody;
  ref: THREE.Vector3;
  mass: number;
}
interface PartRef {
  part: SimPart;
  b: Body;
  off: THREE.Vector3;
  q: THREE.Quaternion;
}
/** Luft: Ballon (trägt) oder alles andere (bremst) */
interface Air {
  pr: PartRef;
  area: number;
  lift: number;
}

/** Punkte eines Prismas (Achse y) für die Hülle */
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

function colliderFor(R: R, s: Shape, spin: boolean) {
  if (s.kind === "box") return R.ColliderDesc.cuboid(s.size[0] / 2, s.size[1] / 2, s.size[2] / 2);
  if (s.kind === "ball") return R.ColliderDesc.ball(s.r);
  if (s.kind === "hull") return R.ColliderDesc.convexHull(new Float32Array(s.pts)) ?? R.ColliderDesc.cuboid(...s.half);
  // Runde Teile als feines Vieleck: ein glatter Zylinder rollt in der Simulation von selbst los
  return R.ColliderDesc.convexHull(prism(s.r, s.h, spin ? 48 : 24)) ?? R.ColliderDesc.cylinder(s.h / 2, s.r);
}

const v3 = (v: { x: number; y: number; z: number }) => new THREE.Vector3(v.x, v.y, v.z);
const v3q = (r: { x: number; y: number; z: number; w: number }) => new THREE.Quaternion(r.x, r.y, r.z, r.w);

export class Sim {
  readonly world: RAPIER_NS.World;
  private bodies: Body[] = [];
  private refs = new Map<number, PartRef>();
  /** angetriebene Räder; `side`: links (−1) oder rechts (+1) der Mitte – zum Lenken über das Tempo */
  private drives: { joint: RAPIER_NS.RevoluteImpulseJoint; vmax: number; factor: number; sign: number; at: THREE.Vector3; side: number }[] = [];
  private air: Air[] = [];
  private cones: RAPIER_NS.RigidBody[] = [];
  readonly main: Body;
  time = 0;

  constructor(
    R: R,
    parts: SimPart[],
    links: SimLink[],
    private o: SimOpts = {},
  ) {
    const world = new R.World({ x: 0, y: -G, z: 0 });
    world.timestep = 1 / 120;
    world.numSolverIterations = 8;
    this.world = world;
    const gb = world.createRigidBody(R.RigidBodyDesc.fixed());
    if (o.field) {
      // Hof: Betonfläche, Rampe aus Sperrholz, Pylonen für den Slalom
      world.createCollider(R.ColliderDesc.cuboid(200, 0.05, 200).setTranslation(0, -0.05, 0).setFriction(0.9), gb);
      const rq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(0.2, 1.0));
      world.createCollider(
        R.ColliderDesc.cuboid(0.51, 0.009, 0.4)
          .setTranslation(...FIELD.ramp)
          .setRotation({ x: rq.x, y: rq.y, z: rq.z, w: rq.w })
          .setFriction(0.8),
        gb,
      );
      world.createCollider(R.ColliderDesc.cuboid(0.02, 0.1, 0.4).setTranslation(FIELD.ramp[0] + 0.5, 0.1, 0), gb);
      for (const [x, z] of FIELD.cones) {
        const cb = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, 0.075, z).setLinearDamping(0.2).setAngularDamping(0.4));
        world.createCollider(R.ColliderDesc.cone(0.075, 0.055).setDensity(300).setFriction(0.7), cb);
        this.cones.push(cb);
      }
    } else {
      // Werkbankplatte (3,2 × 1,4 m) und darunter der Hallenboden: wer über die Kante fährt, fällt
      world.createCollider(R.ColliderDesc.cuboid(1.6, 0.05, 0.7).setTranslation(0, -0.05, 0).setFriction(0.8), gb);
      world.createCollider(R.ColliderDesc.cuboid(20, 0.05, 20).setTranslation(0, -0.96, 0).setFriction(0.9), gb);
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

    // Gruppen: fest verbunden = ein Körper
    const byUid = new Map(parts.map((p) => [p.uid, p]));
    const root = new Map<number, number>();
    const find = (u: number): number => {
      let r = u;
      while (root.get(r) !== r) r = root.get(r)!;
      return r;
    };
    for (const p of parts) root.set(p.uid, p.uid);
    for (const l of links) if (l.kind === "fix" && byUid.has(l.a) && byUid.has(l.b)) root.set(find(l.a), find(l.b));
    const groups = new Map<number, SimPart[]>();
    for (const p of parts) {
      const r = find(p.uid);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r)!.push(p);
    }
    groups.forEach((list) => {
      let m = 0;
      const ref = new THREE.Vector3();
      for (const p of list) {
        m += p.def.mass;
        ref.addScaledVector(p.pos, p.def.mass);
      }
      ref.divideScalar(Math.max(m, 1e-6));
      const spinning = list.length === 1 && !!list[0].def.spin;
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(ref.x, ref.y, ref.z)
          .setLinearDamping(0.02)
          .setAngularDamping(spinning ? (o.rolling ?? 0.6) : 0.08)
          .setCcdEnabled(true),
      );
      const B: Body = { body, ref, mass: m };
      this.bodies.push(B);
      for (const p of list) {
        const d = p.def;
        const off = p.pos.clone().sub(ref);
        const cd = colliderFor(R, d.shape, !!d.spin)
          .setTranslation(off.x, off.y, off.z)
          .setRotation({ x: p.quat.x, y: p.quat.y, z: p.quat.z, w: p.quat.w })
          .setDensity(d.mass / Math.max(shapeVolume(d.shape), 1e-7))
          .setFriction(d.friction ?? 0.6)
          .setRestitution(0.05);
        world.createCollider(cd, body);
        this.refs.set(p.uid, { part: p, b: B, off, q: p.quat.clone() });
      }
    });
    this.main = this.bodies.reduce((a, b) => (b.mass > a.mass ? b : a), this.bodies[0]);

    // Räder: Drehgelenke, mit Motor angetrieben
    for (const l of links) {
      if (l.kind !== "spin") continue;
      const A = this.refs.get(l.a);
      const B = this.refs.get(l.b);
      if (!A || !B || A.b === B.b) continue;
      const motor = o.motors?.get(l.b) ?? o.motors?.get(l.a);
      const motorDef = o.motors?.has(l.b) ? B.part.def : A.part.def;
      const la = l.anchor.clone().sub(A.b.ref);
      const lb = l.anchor.clone().sub(B.b.ref);
      const ax = l.axis.clone().normalize();
      const data =
        o.brake && !motor
          ? R.JointData.fixed({ x: la.x, y: la.y, z: la.z }, { w: 1, x: 0, y: 0, z: 0 }, { x: lb.x, y: lb.y, z: lb.z }, { w: 1, x: 0, y: 0, z: 0 })
          : R.JointData.revolute({ x: la.x, y: la.y, z: la.z }, { x: lb.x, y: lb.y, z: lb.z }, { x: ax.x, y: ax.y, z: ax.z });
      const joint = world.createImpulseJoint(data, A.b.body, B.b.body, true);
      joint.setContactsEnabled(false);
      if (motor && motorDef.motor) {
        const rj = joint as RAPIER_NS.RevoluteImpulseJoint;
        rj.configureMotorModel(R.MotorModel.ForceBased);
        // im Hof dreht jedes Rad bei Gas nach vorn (positive Gelenkdrehung rollt entlang UP × Achse)
        const roll = new THREE.Vector3().crossVectors(UP, l.axis).setY(0);
        const fwd = o.field && o.forward ? Math.sign(roll.dot(o.forward)) : 0;
        this.drives.push({ joint: rj, vmax: motorDef.motor.radPerVolt * motor.volt, factor: motorDef.motor.torque, sign: fwd || MOTOR_SIGN * motor.dir, at: l.anchor.clone(), side: 0 });
      }
    }
    // Räder links und rechts der Mitte lenken durch unterschiedliches Tempo
    if (o.field && o.forward && this.drives.length > 1) {
      const lat = new THREE.Vector3().crossVectors(o.forward, UP).normalize();
      const mid = this.drives.reduce((a, d) => a.add(d.at), new THREE.Vector3()).divideScalar(this.drives.length);
      for (const d of this.drives) {
        const off = d.at.clone().sub(mid).dot(lat);
        d.side = Math.abs(off) > 0.01 ? Math.sign(off) : 0;
      }
    }

    // Luft: Ballons tragen, alles bremst
    for (const p of parts) {
      const pr = this.refs.get(p.uid)!;
      const d = p.def;
      const h = shapeHalf(d.shape);
      if (d.gas) this.air.push({ pr, area: Math.PI * (d.shape as { r: number }).r ** 2, lift: RHO * d.gas * G });
      else this.air.push({ pr, area: 2 * (h[0] * h[1] + h[1] * h[2] + h[0] * h[2]), lift: 0 });
    }
  }

  get hasDrive() {
    return this.drives.length > 0;
  }

  step(dt = 1 / 60) {
    const n = Math.max(1, Math.round(dt / this.world.timestep));
    const c = this.o.field ? this.o.control : undefined;
    for (const d of this.drives) {
      const cmd = c ? THREE.MathUtils.clamp(c.throttle - c.steer * d.side * 0.8, -1, 1) : 1;
      d.joint.configureMotorVelocity(d.sign * d.vmax * cmd, d.factor);
    }
    for (let k = 0; k < n; k++) {
      for (const b of this.bodies) {
        b.body.resetForces(true);
        b.body.resetTorques(true);
      }
      if (this.o.water) this.buoyancy();
      this.drag();
      this.world.step();
    }
    this.time += dt;
  }

  // -------------------------------------------------------------------------
  // Kräfte
  // -------------------------------------------------------------------------

  private worldOf(pr: PartRef, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const t = pr.b.body.translation();
    const r = pr.b.body.rotation();
    quat.set(r.x, r.y, r.z, r.w);
    pos.copy(pr.off).applyQuaternion(quat);
    pos.x += t.x;
    pos.y += t.y;
    pos.z += t.z;
    quat.multiply(pr.q);
  }

  /** Luftwiderstand und Heliumballons */
  private drag() {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const F = new THREE.Vector3();
    for (const a of this.air) {
      this.worldOf(a.pr, pos, quat);
      const body = a.pr.b.body;
      const v = v3(body.velocityAtPoint({ x: pos.x, y: pos.y, z: pos.z }));
      const sp = v.length();
      F.set(0, a.lift, 0);
      if (sp > 0.05) F.addScaledVector(v, -0.5 * RHO * (a.lift ? 0.47 : 1) * a.area * sp);
      if (F.lengthSq() < 1e-10) continue;
      // Grenze gegen Ausreißer bei sehr leichten Teilen
      const lim = 60 + 40 * a.pr.b.mass * G;
      if (F.length() > lim) F.setLength(lim);
      body.addForceAtPoint({ x: F.x, y: F.y, z: F.z }, { x: pos.x, y: pos.y, z: pos.z }, true);
    }
  }

  /**
   * Auftrieb je Teil (Anteil unter Wasser aus der gedrehten Hülle), getragen vom Körper; dazu
   * Wasserwiderstand – je mehr Volumen eintaucht, desto zäher bewegt sich der Aufbau.
   */
  private buoyancy() {
    const w = this.o.water!;
    const sub = new Map<Body, number>();
    const pos = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const cell = new THREE.Vector3();
    const ext = new THREE.Vector3();
    this.refs.forEach((pr) => {
      this.worldOf(pr, pos, q);
      if (!(pos.x > w.x0 && pos.x < w.x1 && pos.z > w.z0 && pos.z < w.z1)) return;
      const half = shapeHalf(pr.part.def.shape);
      // in Zellen von etwa 4 cm teilen: so wandert der Auftrieb zum tiefer eingetauchten Ende
      const n = half.map((hh) => Math.max(1, Math.min(6, Math.round((2 * hh) / 0.04))));
      const hc = new THREE.Vector3(half[0] / n[0], half[1] / n[1], half[2] / n[2]);
      const ax = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)].map((a) => a.applyQuaternion(q));
      const hy = Math.abs(ax[0].y) * hc.x + Math.abs(ax[1].y) * hc.y + Math.abs(ax[2].y) * hc.z;
      const vol = (pr.part.def.displace ?? shapeVolume(pr.part.def.shape)) / (n[0] * n[1] * n[2]);
      const c = pr.b;
      for (let i = 0; i < n[0]; i++)
        for (let j = 0; j < n[1]; j++)
          for (let k = 0; k < n[2]; k++) {
            cell.set(-half[0] + (2 * i + 1) * hc.x, -half[1] + (2 * j + 1) * hc.y, -half[2] + (2 * k + 1) * hc.z).applyQuaternion(q);
            ext.copy(cell).add(pos);
            const lo = ext.y - hy;
            const f = THREE.MathUtils.clamp((w.level - lo) / Math.max(2 * hy, 1e-4), 0, 1);
            if (f <= 0) continue;
            const cy = lo + (Math.min(w.level, ext.y + hy) - lo) / 2;
            c.body.addForceAtPoint({ x: 0, y: 1000 * G * vol * f, z: 0 }, { x: ext.x, y: cy, z: ext.z }, true);
            sub.set(c, (sub.get(c) ?? 0) + vol * f);
          }
    });
    for (const b of this.bodies) {
      const k = Math.min(1, (sub.get(b) ?? 0) / 0.0004);
      b.body.setLinearDamping(0.02 + 7 * k);
      b.body.setAngularDamping(0.08 + 7 * k);
    }
  }

  // -------------------------------------------------------------------------
  // Abfragen
  // -------------------------------------------------------------------------

  /** Lage eines Teils jetzt (Welt) */
  pose(uid: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const pr = this.refs.get(uid);
    if (!pr) return false;
    this.worldOf(pr, pos, quat);
    return true;
  }

  /** Pylonen im Hof */
  conePose(i: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const b = this.cones[i];
    if (!b) return false;
    const t = b.translation();
    pos.set(t.x, t.y, t.z);
    quat.copy(v3q(b.rotation()));
    return true;
  }

  /** Schwerpunkt und Hochachse des Hauptkörpers */
  telemetry() {
    const b = this.main.body;
    return { com: v3(b.worldCom()), up: UP.clone().applyQuaternion(v3q(b.rotation())) };
  }

  dispose() {
    this.world.free();
  }
}

/** Aufbau des Hofs (Welt; Start bei 0, Fahrtrichtung +x) */
export const FIELD = {
  ramp: [9.5, 0.1, 0] as [number, number, number],
  cones: [
    [2.5, 0.35],
    [3.5, -0.35],
    [4.5, 0.35],
    [5.5, -0.35],
    [6.5, 0.35],
    [14, 1.2],
    [14, -1.2],
    [20, 1.2],
    [20, -1.2],
  ] as [number, number][],
};

/** Fahrtrichtung (waagerecht) aus den angetriebenen Rädern: dorthin, wohin die Motoren schieben; null ohne Antrieb */
export function wheelForward(links: SimLink[], motors: Map<number, { volt: number; dir: 1 | -1 }>) {
  const push = new THREE.Vector3();
  const axle = new THREE.Vector3();
  let n = 0;
  for (const l of links) {
    if (l.kind !== "spin") continue;
    const m = motors.get(l.b);
    if (!m) continue;
    push.addScaledVector(new THREE.Vector3().crossVectors(UP, l.axis).setY(0), MOTOR_SIGN * m.dir);
    const a = l.axis.clone().setY(0);
    if (axle.dot(a) < 0) a.negate();
    axle.add(a);
    n++;
  }
  if (!n) return null;
  if (push.lengthSq() > 1e-6) return push.normalize();
  return axle.lengthSq() > 1e-6 ? new THREE.Vector3().crossVectors(UP, axle).setY(0).normalize() : null;
}
