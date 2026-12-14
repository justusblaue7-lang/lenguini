import * as THREE from "three";
import type RAPIER_NS from "@dimforge/rapier3d-compat";
import { CONN, shapeHalf, shapeVolume, type Conn, type PartDef, type Shape } from "./parts";

/**
 * Physik der Werkbank (Rapier, WebAssembly – erst geladen, wenn jemand prüft).
 *
 * Fest verbundene Teile (Schraube, Kleber, Band) bilden zusammen einen starren Körper mit mehreren
 * Formen – so fliegt eine Drohne ruhig und ein Auto verwindet sich nicht. Bewegliche Verbindungen
 * sind Gelenke: Räder drehen frei oder vom Motor getrieben, ein Lenkservo schwenkt um seine
 * Hochachse, ein Federbein federt entlang seiner Hochachse. Nur bei der Fallprobe ist jedes Teil ein
 * eigener Körper, damit Verbindungen einzeln reißen können.
 *
 * Kräfte je Schritt: Auftrieb im Wasser, Luft (Widerstand, Auftrieb flacher Platten und Flügel,
 * Ruder), Propellerschub samt Gegendrehmoment, Heliumballons. Eine Flugsteuerung hält Drohnen
 * waagerecht und die Höhe, gesteuert über die Fernsteuerung (Empfänger).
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
export type LinkKind = "fix" | "spin" | "steer" | "spring";
export interface SimLink {
  a: number;
  b: number;
  kind: LinkKind;
  conn: Conn;
  /** Welt: Ansatzpunkt und Normale der Fläche */
  anchor: THREE.Vector3;
  axis: THREE.Vector3;
  /** Lenk- bzw. Federachse (Hochachse des Teils, Welt) */
  joint?: THREE.Vector3;
}

export type TestKind = "stehen" | "rollen" | "strom" | "fallen" | "wasser" | "fahren" | "fliegen";

/** Knüppel der Fernsteuerung, je −1 … 1 */
export interface Control {
  throttle: number;
  steer: number;
  pitch: number;
  roll: number;
  yaw: number;
}

export interface SimOpts {
  water?: { level: number; x0: number; x1: number; z0: number; z1: number };
  /** Motoren mit Strom: uid → Spannung und Richtung (Polung) */
  motors?: Map<number, { volt: number; dir: 1 | -1 }>;
  /** Bruchprobe (Fallprobe): Verbindungen geben nach, wenn die Kraft ihre Haltekraft übersteigt */
  breakable?: boolean;
  /** Feststellbremse: Räder ohne Motor drehen nicht (Standprobe) */
  brake?: boolean;
  /** Rollwiderstand der Räder (Winkeldämpfung) */
  rolling?: number;
  /** Testgelände statt Werkbank */
  field?: boolean;
  /** Empfänger an Bord: Motoren, Servos und Ruder hören auf die Fernsteuerung */
  remote?: boolean;
  control?: Control;
  /** Fahrt-/Flugrichtung (Welt, beim Start) */
  forward?: THREE.Vector3;
  /** Gas der Propeller ohne Flugsteuerung beim Start (0 … 1) */
  level?: number;
}

const RHO = 1.2;
const G = 9.81;
const UP = new THREE.Vector3(0, 1, 0);
/** Drehsinn des Gelenkmotors gegenüber der Anbau-Normale (in Rapier: Körper 2 relativ zu Körper 1) */
const MOTOR_SIGN = -1;
const STEER_SIGN = -1;
/** Gegendrehmoment eines Propellers je Newton Schub (m) */
const KQ = 0.016;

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
interface Rotor {
  pr: PartRef;
  /** Achse und Punkt im Körper (lokal) */
  axis: THREE.Vector3;
  tmax: number;
  dir: 1 | -1;
  force: number;
  angle: number;
}
interface Aero {
  pr: PartRef;
  kind: "plate" | "blob" | "balloon";
  /** Normale der Platte (im Teil) */
  n: THREE.Vector3;
  area: number;
  ar: number;
  camber: number;
  flap: boolean;
  lift: number;
  /** Streifen einer langen Fläche: Mitte des Streifens (im Teil) */
  off?: THREE.Vector3;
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

/** 4×4 lösen (Gauß mit Pivot) */
function solve4(M: number[][], d: number[]) {
  const A = M.map((row, i) => [...row, d[i]]);
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let r = c + 1; r < 4; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    const v = A[c][c] || 1e-9;
    for (let r = 0; r < 4; r++) {
      if (r === c) continue;
      const f = A[r][c] / v;
      for (let k = c; k < 5; k++) A[r][k] -= f * A[c][k];
    }
  }
  return A.map((row, i) => row[4] / (row[i] || 1e-9));
}

const v3 = (v: { x: number; y: number; z: number }) => new THREE.Vector3(v.x, v.y, v.z);

export class Sim {
  readonly world: RAPIER_NS.World;
  private bodies: Body[] = [];
  private refs = new Map<number, PartRef>();
  /** Träger des Auftriebs im Wasser (Fallprobe: schwerstes Teil der fest verbundenen Gruppe) */
  private carrier = new Map<number, Body>();
  private joints: { link: SimLink; joint: RAPIER_NS.ImpulseJoint; broken: boolean }[] = [];
  /** angetriebene Räder; `side`: links (−1) oder rechts (+1) der Mitte – zum Lenken wie ein Kettenfahrzeug */
  private drives: { joint: RAPIER_NS.RevoluteImpulseJoint; vmax: number; factor: number; sign: number; at: THREE.Vector3; side: number }[] = [];
  private steers: { joint: RAPIER_NS.RevoluteImpulseJoint; max: number; sign: number }[] = [];
  private rotors: Rotor[] = [];
  private aero: Aero[] = [];
  private fc: { b: Body; rotors: Rotor[] } | null = null;
  private events: RAPIER_NS.EventQueue;
  private cones: RAPIER_NS.RigidBody[] = [];
  readonly broken: SimLink[] = [];
  readonly main: Body;
  private forward: THREE.Vector3;
  /** Gas der Propeller ohne Flugsteuerung */
  level: number;
  /** größte Aufprallkraft (N) */
  peakForce = 0;
  /** Kraft im letzten Schritt (N) */
  lastForce = 0;
  time = 0;
  readonly totalMass: number;

  constructor(
    private R: R,
    parts: SimPart[],
    links: SimLink[],
    private o: SimOpts = {},
  ) {
    const world = new R.World({ x: 0, y: -G, z: 0 });
    world.timestep = 1 / 120;
    world.numSolverIterations = 8;
    this.world = world;
    this.events = new R.EventQueue(true);
    this.forward = (o.forward ?? new THREE.Vector3(1, 0, 0)).clone().normalize();
    this.level = o.level ?? 0;
    const gb = world.createRigidBody(R.RigidBodyDesc.fixed());
    const ground: RAPIER_NS.Collider[] = [];
    if (o.field) {
      // Testgelände im Hof: Betonfläche, Rampe aus Sperrholz, Pylonen für den Slalom
      ground.push(world.createCollider(R.ColliderDesc.cuboid(200, 0.05, 200).setTranslation(0, -0.05, 0).setFriction(0.9), gb));
      const ang = Math.atan2(0.2, 1.0);
      const rq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang);
      ground.push(
        world.createCollider(
          R.ColliderDesc.cuboid(0.51, 0.009, 0.4)
            .setTranslation(...FIELD.ramp)
            .setRotation({ x: rq.x, y: rq.y, z: rq.z, w: rq.w })
            .setFriction(0.8),
          gb,
        ),
      );
      ground.push(world.createCollider(R.ColliderDesc.cuboid(0.02, 0.1, 0.4).setTranslation(FIELD.ramp[0] + 0.5, 0.1, 0), gb));
      for (const [x, z] of FIELD.cones) {
        const cb = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, 0.075, z).setLinearDamping(0.2).setAngularDamping(0.4));
        world.createCollider(R.ColliderDesc.cone(0.075, 0.055).setDensity(300).setFriction(0.7), cb);
        this.cones.push(cb);
      }
    } else {
      // Werkbankplatte (3,2 × 1,4 m) und darunter der Hallenboden: wer über die Kante fährt, fällt
      ground.push(world.createCollider(R.ColliderDesc.cuboid(1.6, 0.05, 0.7).setTranslation(0, -0.05, 0).setFriction(0.8), gb));
      ground.push(world.createCollider(R.ColliderDesc.cuboid(20, 0.05, 20).setTranslation(0, -0.96, 0).setFriction(0.9), gb));
    }
    for (const c of ground) {
      c.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS);
      c.setContactForceEventThreshold(0);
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

    const byUid = new Map(parts.map((p) => [p.uid, p]));
    const isRotorLink = (l: SimLink) => l.kind === "spin" && !!byUid.get(l.a)?.def.thrust;

    // Gruppen: fest verbunden (und Propeller auf ihrer Welle) = ein Körper; Fallprobe: jedes Teil allein
    const root = new Map<number, number>();
    const find = (u: number): number => {
      let r = u;
      while (root.get(r) !== r) r = root.get(r)!;
      return r;
    };
    for (const p of parts) root.set(p.uid, p.uid);
    if (!o.breakable) for (const l of links) if ((l.kind === "fix" || isRotorLink(l)) && byUid.has(l.a) && byUid.has(l.b)) root.set(find(l.a), find(l.b));
    const groups = new Map<number, SimPart[]>();
    for (const p of parts) {
      const r = find(p.uid);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r)!.push(p);
    }
    let total = 0;
    groups.forEach((list) => {
      let m = 0;
      const ref = new THREE.Vector3();
      for (const p of list) {
        m += p.def.mass;
        ref.addScaledVector(p.pos, p.def.mass);
      }
      ref.divideScalar(Math.max(m, 1e-6));
      total += m;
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
        const vol = Math.max(shapeVolume(d.shape), 1e-7);
        const off = p.pos.clone().sub(ref);
        const cd = colliderFor(R, d.shape, !!d.spin)
          .setTranslation(off.x, off.y, off.z)
          .setRotation({ x: p.quat.x, y: p.quat.y, z: p.quat.z, w: p.quat.w })
          .setDensity(d.mass / vol)
          .setFriction(d.friction ?? 0.6)
          .setRestitution(0.05);
        world.createCollider(cd, body);
        this.refs.set(p.uid, { part: p, b: B, off, q: p.quat.clone() });
      }
    });
    this.totalMass = total;
    this.main = this.bodies.reduce((a, b) => (b.mass > a.mass ? b : a), this.bodies[0]);

    // Gelenke zwischen den Körpern
    const id = { w: 1, x: 0, y: 0, z: 0 };
    for (const l of links) {
      const A = this.refs.get(l.a);
      const B = this.refs.get(l.b);
      if (!A || !B || A.b === B.b) continue;
      const la = l.anchor.clone().sub(A.b.ref);
      const lb = l.anchor.clone().sub(B.b.ref);
      const motor = o.motors?.get(l.b) ?? o.motors?.get(l.a);
      const motorDef = o.motors?.has(l.b) ? B.part.def : A.part.def;
      let kind: LinkKind = l.kind;
      if (o.breakable && kind !== "spin") kind = "fix";
      if (kind === "spin" && o.brake && !motor) kind = "fix";
      if (kind === "steer" && o.brake) kind = "fix";
      const ax = (kind === "spin" ? l.axis : (l.joint ?? UP)).clone().normalize();
      let data: RAPIER_NS.JointData;
      if (kind === "spin" || kind === "steer") data = R.JointData.revolute({ x: la.x, y: la.y, z: la.z }, { x: lb.x, y: lb.y, z: lb.z }, { x: ax.x, y: ax.y, z: ax.z });
      else if (kind === "spring") data = R.JointData.prismatic({ x: la.x, y: la.y, z: la.z }, { x: lb.x, y: lb.y, z: lb.z }, { x: ax.x, y: ax.y, z: ax.z });
      else data = R.JointData.fixed({ x: la.x, y: la.y, z: la.z }, id, { x: lb.x, y: lb.y, z: lb.z }, id);
      const joint = world.createImpulseJoint(data, A.b.body, B.b.body, true);
      joint.setContactsEnabled(false);
      if (kind === "spin" && motor && motorDef.motor) {
        const rj = joint as RAPIER_NS.RevoluteImpulseJoint;
        rj.configureMotorModel(R.MotorModel.ForceBased);
        const vmax = motorDef.motor.radPerVolt * motor.volt;
        // ferngesteuert dreht jedes Rad bei Gas nach vorn (wie ein Fahrtregler, der richtig herum angeschlossen ist)
        const roll = new THREE.Vector3().crossVectors(UP, l.axis).setY(0);
        const fwd = o.remote && o.control && o.forward ? Math.sign(roll.dot(o.forward)) : 0;
        this.drives.push({ joint: rj, vmax, factor: motorDef.motor.torque, sign: fwd || MOTOR_SIGN * motor.dir, at: l.anchor.clone(), side: 0 });
      }
      if (kind === "steer") {
        const rj = joint as RAPIER_NS.RevoluteImpulseJoint;
        const max = A.part.def.steer ?? 0.4;
        rj.setLimits(-max, max);
        rj.configureMotorModel(R.MotorModel.ForceBased);
        rj.configureMotorPosition(0, 4, 0.15);
        // Lenkachse nach unten eingebaut: Ausschlag umkehren
        this.steers.push({ joint: rj, max, sign: STEER_SIGN * Math.sign(ax.y || 1) });
      }
      if (kind === "spring") {
        const pj = joint as RAPIER_NS.PrismaticImpulseJoint;
        const sp = A.part.def.spring ?? { travel: 0.01, k: 400, c: 8 };
        pj.setLimits(-sp.travel, sp.travel);
        pj.configureMotorModel(R.MotorModel.ForceBased);
        pj.configureMotorPosition(0, sp.k, sp.c);
      }
      this.joints.push({ link: l, joint, broken: false });
    }
    // ohne Lenkung: angetriebene Räder links und rechts der Mitte lenken durch unterschiedliches Tempo
    if (o.remote && o.forward && !this.steers.length && this.drives.length > 1) {
      const lat = new THREE.Vector3().crossVectors(o.forward, UP).normalize();
      const mid = this.drives.reduce((a, d) => a.add(d.at), new THREE.Vector3()).divideScalar(this.drives.length);
      for (const d of this.drives) {
        const off = d.at.clone().sub(mid).dot(lat);
        d.side = Math.abs(off) > 0.01 ? Math.sign(off) : 0;
      }
    }

    // Träger des Auftriebs: im Verbund der eigene Körper, bei der Fallprobe das schwerste Teil der festen Gruppe
    if (o.breakable) {
      const r2 = new Map<number, number>();
      const f2 = (u: number): number => {
        let r = u;
        while (r2.get(r) !== r) r = r2.get(r)!;
        return r;
      };
      for (const p of parts) r2.set(p.uid, p.uid);
      for (const l of links) if (l.kind !== "spin" && byUid.has(l.a) && byUid.has(l.b)) r2.set(f2(l.a), f2(l.b));
      const heavy = new Map<number, PartRef>();
      this.refs.forEach((pr, uid) => {
        const k = f2(uid);
        const h = heavy.get(k);
        if (!h || pr.part.def.mass > h.part.def.mass) heavy.set(k, pr);
      });
      this.refs.forEach((pr, uid) => this.carrier.set(uid, heavy.get(f2(uid))?.b ?? pr.b));
    } else this.refs.forEach((pr, uid) => this.carrier.set(uid, pr.b));

    // Propeller: Schub aus Motor und Spannung
    if (!o.breakable)
      for (const l of links) {
        if (!isRotorLink(l)) continue;
        const pr = this.refs.get(l.a)!;
        const mot = this.refs.get(l.b);
        const pw = o.motors?.get(l.b);
        const md = mot?.part.def.motor;
        const tmax = pw && md ? pr.part.def.thrust! * md.prop * Math.min(1.4, pw.volt / md.vnom) ** 2 : 0;
        this.rotors.push({ pr, axis: l.axis.clone().normalize(), tmax, dir: pw?.dir ?? 1, force: 0, angle: 0 });
      }
    // Flugsteuerung: braucht den Empfänger und mindestens drei Propeller, die nach oben drücken
    const fcPart = parts.find((p) => p.def.role === "flightctl");
    if (fcPart && o.remote) {
      const b = this.refs.get(fcPart.uid)!.b;
      const rs = this.rotors.filter((r) => r.pr.b === b && r.tmax > 0 && r.axis.y > 0.7);
      if (rs.length >= 3) this.fc = { b, rotors: rs };
    }

    // Luft: flache Platten und Flügel tragen, alles andere bremst
    for (const p of parts) {
      const pr = this.refs.get(p.uid)!;
      const d = p.def;
      if (d.gas) {
        this.aero.push({ pr, kind: "balloon", n: UP.clone(), area: Math.PI * (d.shape as { r: number }).r ** 2, ar: 1, camber: 0, flap: false, lift: RHO * d.gas * G });
        continue;
      }
      if (d.shape.kind === "box") {
        const s = d.shape.size;
        const k = [0, 1, 2].reduce((a, b) => (s[b] < s[a] ? b : a), 0);
        const o2 = [0, 1, 2].filter((x) => x !== k);
        if (s[k] < 0.25 * Math.min(s[o2[0]], s[o2[1]])) {
          const area = s[o2[0]] * s[o2[1]];
          const si = s[o2[0]] >= s[o2[1]] ? o2[0] : o2[1];
          const span = s[si];
          const n = new THREE.Vector3().setComponent(k, 1);
          // lange Flächen in Streifen: so dämpft der Flügel das Rollen wie ein echter
          const strips = THREE.MathUtils.clamp(Math.round((span * span) / area), 1, 6);
          for (let i = 0; i < strips; i++) {
            const off = new THREE.Vector3().setComponent(si, ((i + 0.5) / strips - 0.5) * span);
            this.aero.push({ pr, kind: "plate", n, area: area / strips, ar: (span * span) / area, camber: d.wing ?? 0, flap: !!d.flap, lift: 0, off });
          }
          continue;
        }
      }
      const h = shapeHalf(d.shape);
      this.aero.push({ pr, kind: "blob", n: UP.clone(), area: 2 * (h[0] * h[1] + h[1] * h[2] + h[0] * h[2]), ar: 1, camber: 0, flap: false, lift: 0 });
    }
  }

  get hasDrive() {
    return this.drives.length > 0;
  }
  get hasSteer() {
    return this.steers.length > 0;
  }
  get hasFlightCtl() {
    return !!this.fc;
  }
  get rotorCount() {
    return this.rotors.filter((r) => r.tmax > 0).length;
  }
  get liftParts() {
    return this.aero.filter((a) => a.kind === "plate" && a.area > 0.01).length;
  }

  /** Masse der Teile, die über intakte Verbindungen mit `uid` zusammenhängen, ohne die Verbindung `skip` */
  private sideMass(uid: number, skip: number) {
    const seen = new Set<number>([uid]);
    const st = [uid];
    let m = 0;
    while (st.length) {
      const u = st.pop()!;
      m += this.refs.get(u)?.part.def.mass ?? 0;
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
    const n = Math.max(1, Math.round(dt / this.world.timestep));
    const h = this.world.timestep;
    const c = this.o.control;
    const remote = !!this.o.remote && !!c;
    // Antrieb und Lenkung nach Knüppel
    for (const d of this.drives) {
      const cmd = remote ? THREE.MathUtils.clamp(c!.throttle - c!.steer * d.side * 0.8, -1, 1) : 1;
      d.joint.configureMotorVelocity(d.sign * d.vmax * cmd, d.factor);
    }
    for (const s of this.steers) s.joint.configureMotorPosition(remote ? -c!.steer * s.max * s.sign : 0, 4, 0.15);
    if (remote) this.level = THREE.MathUtils.clamp(this.level + c!.throttle * dt * 0.7, 0, 1);
    else if (this.rotors.some((r) => r.tmax > 0)) this.level = 1;
    let frameForce = 0;
    for (let k = 0; k < n; k++) {
      for (const b of this.bodies) {
        b.body.resetForces(true);
        b.body.resetTorques(true);
      }
      if (this.o.water) this.buoyancy();
      this.air();
      this.thrust(h);
      this.world.step(this.events);
      let f = 0;
      this.events.drainContactForceEvents((e) => {
        f = Math.max(f, e.totalForceMagnitude());
      });
      frameForce = Math.max(frameForce, f);
      this.peakForce = Math.max(this.peakForce, f);
      if (this.o.breakable && f > 0) {
        const acc = f / Math.max(this.totalMass, 0.01);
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
    }
    this.lastForce = frameForce;
    for (const r of this.rotors) r.angle += Math.min(1.25, (r.force / Math.max(r.tmax, 1e-6)) * 2.4 + (r.force > 0 ? 0.3 : 0)) * r.dir;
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

  /** Luft: Widerstand, Auftrieb flacher Platten und Flügel, Ruder, Heliumballons */
  private air() {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const n = new THREE.Vector3();
    const vhat = new THREE.Vector3();
    const ld = new THREE.Vector3();
    const F = new THREE.Vector3();
    const c = this.o.control;
    const remote = !!this.o.remote && !!c;
    for (const a of this.aero) {
      this.worldOf(a.pr, pos, quat);
      if (a.off) pos.add(a.off.clone().applyQuaternion(quat));
      const body = a.pr.b.body;
      const v = v3(body.velocityAtPoint({ x: pos.x, y: pos.y, z: pos.z }));
      const sp = v.length();
      F.set(0, 0, 0);
      if (a.kind === "balloon") {
        F.set(0, a.lift, 0);
        if (sp > 1e-3) F.addScaledVector(v, -0.5 * RHO * 0.47 * a.area * sp);
      } else if (a.kind === "blob") {
        if (sp < 0.05) continue;
        F.copy(v).multiplyScalar(-0.5 * RHO * 1.0 * a.area * sp);
      } else {
        if (sp < 0.05) continue;
        n.copy(a.n).applyQuaternion(quat);
        vhat.copy(v).divideScalar(sp);
        // Anstellwinkel: Luft trifft von unten → positiv
        const sinA = THREE.MathUtils.clamp(-vhat.dot(n), -1, 1);
        let al = Math.asin(sinA);
        // Wölbung wirkt nur, wenn die Fläche vorwärts fliegt
        const fwd = this.forward.clone().applyQuaternion(v3q(body.rotation()));
        if (a.camber && v.dot(fwd) > 0) al += a.camber;
        if (a.flap && remote) al += this.flapAngle(a, pos, n, body);
        const cla = (2 * Math.PI * a.ar) / (a.ar + 2);
        const lin = cla * al;
        const post = 0.95 * Math.sin(2 * al);
        const s0 = 0.24;
        const s1 = 0.36;
        const t = THREE.MathUtils.clamp((Math.abs(al) - s0) / (s1 - s0), 0, 1);
        const cl = Math.abs(al) <= s0 ? lin : THREE.MathUtils.lerp(cla * s0 * Math.sign(al), post, t);
        const cd = 0.025 + (cl * cl) / (Math.PI * a.ar * 0.85) + 1.1 * Math.sin(al) ** 2;
        ld.copy(n).addScaledVector(vhat, -vhat.dot(n));
        const ll = ld.length();
        const q = 0.5 * RHO * sp * sp * a.area;
        if (ll > 1e-4) F.addScaledVector(ld, (q * cl) / ll);
        F.addScaledVector(vhat, -q * cd);
      }
      // Grenzen gegen Ausreißer bei sehr leichten Teilen
      const lim = 60 + 40 * a.pr.b.mass * G;
      if (F.length() > lim) F.setLength(lim);
      body.addForceAtPoint({ x: F.x, y: F.y, z: F.z }, { x: pos.x, y: pos.y, z: pos.z }, true);
    }
  }

  /** Ausschlag eines Ruders aus seiner Lage: Querruder (seitlich), Höhenruder (hinten, waagerecht), Seitenruder (senkrecht) */
  private flapAngle(a: Aero, pos: THREE.Vector3, n: THREE.Vector3, body: RAPIER_NS.RigidBody) {
    const c = this.o.control!;
    const q = v3q(body.rotation());
    const f = this.forward.clone().applyQuaternion(q);
    const up = UP.clone().applyQuaternion(q);
    const right = new THREE.Vector3().crossVectors(f, up);
    const r = pos.clone().sub(v3(body.worldCom()));
    const lat = r.dot(right);
    const lon = r.dot(f);
    const D = 0.3;
    const ny = n.dot(up);
    // Lagekreisel im Empfänger (wie bei Einsteigermodellen): Knüppel = Soll-Querlage bzw. Soll-Steigwinkel
    const w = v3(body.angvel());
    if (Math.abs(ny) > 0.7) {
      if (Math.abs(lat) > 0.08) {
        const bank = Math.asin(THREE.MathUtils.clamp(-right.y, -1, 1));
        const u = THREE.MathUtils.clamp(2 * (c.roll * 0.6 - bank) - 0.35 * w.dot(f), -1, 1);
        return -u * D * Math.sign(lat) * Math.sign(ny);
      }
      const climb = Math.asin(THREE.MathUtils.clamp(f.y, -1, 1));
      const u = THREE.MathUtils.clamp(2.2 * (0.06 - c.pitch * 0.35 - climb) - 0.4 * w.dot(right), -1, 1);
      return -u * D * Math.sign(-lon || -1) * Math.sign(ny);
    }
    if (Math.abs(ny) < 0.4) {
      const want = right.clone().multiplyScalar(-Math.sign(-lon || -1));
      return c.yaw * D * Math.sign(n.dot(want) || 1);
    }
    return 0;
  }

  /** Propeller: ohne Flugsteuerung gleiches Gas für alle, mit Flugsteuerung Lage- und Höhenregelung */
  private thrust(dt: number) {
    if (!this.rotors.length) return;
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    for (const r of this.rotors) r.force = r.tmax * this.level;
    if (this.fc) this.flightCtl(dt);
    for (const r of this.rotors) {
      if (r.force <= 0) continue;
      this.worldOf(r.pr, pos, quat);
      const body = r.pr.b.body;
      const ax = r.axis.clone().applyQuaternion(v3q(body.rotation()));
      body.addForceAtPoint({ x: ax.x * r.force, y: ax.y * r.force, z: ax.z * r.force }, { x: pos.x, y: pos.y, z: pos.z }, true);
      // Zugpropeller am Flugzeug: Motorsturz gleicht das Drehmoment größtenteils aus
      const tq = -r.dir * KQ * r.force * (Math.abs(r.axis.y) < 0.5 ? 0.2 : 1);
      body.addTorque({ x: ax.x * tq, y: ax.y * tq, z: ax.z * tq }, true);
    }
  }

  private flightCtl(dt: number) {
    void dt;
    const { b, rotors } = this.fc!;
    const body = b.body;
    const c = this.o.control!;
    const m = body.mass();
    const In = v3(body.principalInertia());
    const I = (In.x + In.y + In.z) / 3;
    const q = v3q(body.rotation());
    const up = UP.clone().applyQuaternion(q);
    const f = this.forward.clone().applyQuaternion(q);
    const fh = f.clone().setY(0);
    if (fh.lengthSq() < 1e-6) fh.set(1, 0, 0);
    fh.normalize();
    const rh = new THREE.Vector3().crossVectors(fh, UP);
    const w = v3(body.angvel());
    const v = v3(body.linvel());
    const com = v3(body.worldCom());
    // Soll-Lage: nach vorn/seitlich neigen, um zu fliegen
    const ud = UP.clone().addScaledVector(fh, c.pitch * 0.42).addScaledVector(rh, c.roll * 0.42).normalize();
    const e = new THREE.Vector3().crossVectors(up, ud);
    const wy = w.dot(up);
    const wperp = w.clone().addScaledVector(up, -wy);
    const alpha = e.multiplyScalar(30).addScaledVector(wperp, -9).addScaledVector(up, 6 * (-c.yaw * 2.2 - wy));
    const tau = alpha.multiplyScalar(I);
    // Höhe halten: Knüppel = Steig-/Sinkgeschwindigkeit
    const vz = c.throttle * 1.8;
    const tilt = Math.max(0.5, up.y);
    const T = THREE.MathUtils.clamp((m * (G + 4.5 * (vz - v.y))) / tilt, 0, rotors.reduce((s, r) => s + r.tmax, 0));
    // Aufteilen auf die Propeller (kleinste Kräfte, die Schub und Drehmoment liefern)
    const cols = rotors.map((r) => {
      const ax = r.axis.clone().applyQuaternion(q);
      const p = r.pr.off.clone().applyQuaternion(q).add(v3(body.translation())).sub(com);
      const t = new THREE.Vector3().crossVectors(p, ax).addScaledVector(ax, -r.dir * KQ);
      return [ax.dot(up), t.x, t.y, t.z];
    });
    const d = [T, tau.x, tau.y, tau.z];
    const solveOnce = (rhs: number[]) => {
      const M = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => cols.reduce((s, cc) => s + cc[i] * cc[j], 0) + (i === j ? 1e-7 : 0)));
      const y = solve4(M, rhs);
      return cols.map((cc) => cc[0] * y[0] + cc[1] * y[1] + cc[2] * y[2] + cc[3] * y[3]);
    };
    let fs = solveOnce(d).map((x, i) => THREE.MathUtils.clamp(x, 0, rotors[i].tmax));
    // ein Nachschritt nach dem Begrenzen
    const res = d.map((di, i) => di - cols.reduce((s, cc, j) => s + cc[i] * fs[j], 0));
    const df = solveOnce(res);
    fs = fs.map((x, i) => THREE.MathUtils.clamp(x + df[i], 0, rotors[i].tmax));
    rotors.forEach((r, i) => (r.force = fs[i]));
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
    this.refs.forEach((pr, uid) => {
      this.worldOf(pr, pos, q);
      if (!(pos.x > w.x0 && pos.x < w.x1 && pos.z > w.z0 && pos.z < w.z1)) return;
      const half = shapeHalf(pr.part.def.shape);
      // in Zellen von etwa 4 cm teilen: so wandert der Auftrieb zum tiefer eingetauchten Ende
      const n = half.map((hh) => Math.max(1, Math.min(6, Math.round((2 * hh) / 0.04))));
      const hc = new THREE.Vector3(half[0] / n[0], half[1] / n[1], half[2] / n[2]);
      const ax = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)].map((a) => a.applyQuaternion(q));
      const hy = Math.abs(ax[0].y) * hc.x + Math.abs(ax[1].y) * hc.y + Math.abs(ax[2].y) * hc.z;
      const vol = (pr.part.def.displace ?? shapeVolume(pr.part.def.shape)) / (n[0] * n[1] * n[2]);
      const c = this.carrier.get(uid) ?? pr.b;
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

  /** Lage eines Teils jetzt (Welt); Propeller samt ihrer Drehung */
  pose(uid: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const pr = this.refs.get(uid);
    if (!pr) return false;
    this.worldOf(pr, pos, quat);
    const r = this.rotors.find((x) => x.pr === pr);
    if (r && r.angle) quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.angle));
    return true;
  }

  /** Pylonen auf dem Testgelände */
  conePose(i: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const b = this.cones[i];
    if (!b) return false;
    const t = b.translation();
    pos.set(t.x, t.y, t.z);
    quat.copy(v3q(b.rotation()));
    return true;
  }

  /** Geschwindigkeit (m/s), Schwerpunkt und Hochachse des Hauptkörpers */
  telemetry() {
    const b = this.main.body;
    const v = v3(b.linvel());
    return { speed: v.length(), ground: Math.hypot(v.x, v.z), climb: v.y, com: v3(b.worldCom()), up: UP.clone().applyQuaternion(v3q(b.rotation())), level: this.level };
  }

  /** allen Teilen dieselbe Anfangsgeschwindigkeit geben (Schubs, Handstart) */
  push(v: THREE.Vector3) {
    for (const b of this.bodies) b.body.setLinvel({ x: v.x, y: v.y, z: v.z }, true);
  }

  dispose() {
    this.events.free();
    this.world.free();
  }
}

const v3q = (r: { x: number; y: number; z: number; w: number }) => new THREE.Quaternion(r.x, r.y, r.z, r.w);

/** Aufbau des Testgeländes (Welt; Start bei 0, Fahrtrichtung +x) */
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

/** Fahrtrichtung aus den angetriebenen Rädern (ohne Simulation, für die Startaufstellung) */
/**
 * Fahrtrichtung (Aufbau, waagerecht) aus den angetriebenen Rädern; null ohne Antrieb.
 * Mit Lenkung ist vorn dort, wo die Lenkachse sitzt – sonst dorthin, wohin die Motoren schieben.
 */
export function wheelForward(links: SimLink[], parts: Map<number, PartDef>, motors: Map<number, { volt: number; dir: 1 | -1 }>) {
  const push = new THREE.Vector3();
  const axle = new THREE.Vector3();
  const drive = new THREE.Vector3();
  let n = 0;
  for (const l of links) {
    if (l.kind !== "spin" || parts.get(l.a)?.thrust) continue;
    const m = motors.get(l.b);
    if (!m) continue;
    push.addScaledVector(new THREE.Vector3().crossVectors(UP, l.axis).setY(0), MOTOR_SIGN * m.dir);
    const a = l.axis.clone().setY(0);
    if (axle.dot(a) < 0) a.negate();
    axle.add(a);
    drive.add(l.anchor);
    n++;
  }
  if (!n) return null;
  drive.divideScalar(n);
  const across = axle.lengthSq() > 1e-6 ? new THREE.Vector3().crossVectors(UP, axle).setY(0).normalize() : null;
  const steer = links.filter((l) => l.kind === "steer");
  if (across && steer.length) {
    const d = steer.reduce((s, l) => s.add(l.anchor), new THREE.Vector3()).divideScalar(steer.length).sub(drive).setY(0);
    const ref = d.lengthSq() > 1e-4 ? d : push;
    return ref.dot(across) < 0 ? across.negate() : across;
  }
  if (push.lengthSq() > 1e-6) return push.normalize();
  return across;
}
