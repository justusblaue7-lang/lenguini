"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fillRoom } from "@/lib/situation-rooms/room-i18n";
import type { TargetLang } from "@/lib/situation-rooms/vocab";
import { CATS, CONNS, PAINTS, PARTS, PART, baseSize, type Cat, type Conn, type PartDef, type V3 } from "@/lib/situation-rooms/craft/parts";
import type { BenchDoc, BenchStats, BenchView, Mode, Product, Selection, Telemetry, Template, TestReport } from "@/lib/situation-rooms/craft/bench";
import type { TestKind } from "@/lib/situation-rooms/craft/sim";

/**
 * Werkbank der Ideenwerkstatt: Teile aus dem Inventar in 3D zusammensetzen, zuschneiden, lackieren,
 * beschriften, verbinden, verkabeln, zerlegen – und mit echter Physik prüfen: auf der Werkbank
 * (stehen, rollen, Strom, Fallprobe, Wasser) oder auf dem Testgelände im Hof (fahren, fliegen) mit
 * der Fernsteuerung. Aus dem Aufbau wird ein Produkt mit Kalkulation und Produktblatt; alles lässt
 * sich herunterladen (3D-Modell, Druckdatei, Foto, Produktblatt, Projektdatei).
 */
interface Props {
  t: (de: string, en: string) => string;
  lang: TargetLang;
  onClose: () => void;
}

const BTN = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#1C120C]/14 bg-white px-3 text-[0.82rem] font-semibold text-[#1C120C] transition-colors hover:border-[#1C120C]/30 hover:bg-[#FBF7F1] disabled:opacity-35";
const BTN_ON = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#1C120C] bg-[#1C120C] px-3 text-[0.82rem] font-semibold text-white";
const BTN_GO = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#C65220] bg-[#F26A21] px-3 text-[0.82rem] font-semibold text-white hover:bg-[#C65220] disabled:opacity-40";
const LABEL = "text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#1C120C]/55";
const INPUT = "h-9 w-full rounded-[2px] border border-[#1C120C]/18 bg-white px-2.5 text-[0.85rem] outline-none focus:border-[#1C120C]/50";

const TESTS: { k: TestKind; de: string; en: string; sub: [string, string] }[] = [
  { k: "stehen", de: "Steht es?", en: "Does it stand?", sub: ["Drei Sekunden Schwerkraft", "Three seconds of gravity"] },
  { k: "rollen", de: "Rollt es?", en: "Does it roll?", sub: ["Ein kräftiger Schubs", "A firm push"] },
  { k: "strom", de: "Strom an", en: "Power on", sub: ["Kabel, Lampen, Motoren", "Wires, lamps, motors"] },
  { k: "fallen", de: "Fallprobe", en: "Drop test", sub: ["Aus einem Meter Höhe", "From one metre up"] },
  { k: "wasser", de: "Schwimmt es?", en: "Does it float?", sub: ["Im Wasserbecken", "In the water tank"] },
  { k: "fahren", de: "Fahren", en: "Drive", sub: ["Testgelände, Fernsteuerung", "Test yard, remote control"] },
  { k: "fliegen", de: "Fliegen", en: "Fly", sub: ["Testgelände, Fernsteuerung", "Test yard, remote control"] },
];

const EXAMPLES: { k: Template; de: string; en: string; group: "technik" | "gestalten" }[] = [
  { k: "auto", de: "Ferngesteuertes Auto", en: "Remote-control car", group: "technik" },
  { k: "drohne", de: "Drohne mit Flugsteuerung", en: "Drone with flight controller", group: "technik" },
  { k: "flugzeug", de: "Flugzeug mit Rudern", en: "Plane with control surfaces", group: "technik" },
  { k: "fahrzeug", de: "Fahrzeug mit zwei Motoren", en: "Vehicle with two motors", group: "technik" },
  { k: "lampe", de: "Lampe aus dem Wasserkocher", en: "Lamp from the kettle", group: "technik" },
  { k: "floss", de: "Floß aus Flaschen", en: "Raft made of bottles", group: "technik" },
  { k: "leuchte", de: "Tischleuchte „Luma“", en: "Table lamp “Luma”", group: "gestalten" },
  { k: "vase", de: "Vase auf Sockel", en: "Vase on a plinth", group: "gestalten" },
];

const DEFAULT_PRODUCT: Product = { name: "", who: "", what: "", minutes: 30, wage: 15, margin: 40 };
const FIELD: TestKind[] = ["fahren", "fliegen"];

/** Datei im Browser speichern */
function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res) => c.toBlob((b) => res(b ?? new Blob()), "image/png"));

export function Workbench({ t, lang, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<BenchView | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [cat, setCat] = useState<Cat>("material");
  const [query, setQuery] = useState("");
  const [ghost, setGhostState] = useState<string | null>(null);
  const [gdim, setGdim] = useState<V3 | null>(null);
  const [gcolor, setGcolor] = useState<string | undefined>(undefined);
  const [gtext, setGtext] = useState("Lenguini");
  const [mode, setModeState] = useState<Mode>("bauen");
  const [conn, setConnState] = useState<Conn>("schraube");
  const [stats, setStats] = useState<BenchStats | null>(null);
  const [doc, setDocState] = useState<BenchDoc | null>(null);
  const [sel, setSel] = useState<Selection | null>(null);
  const [sdim, setSdim] = useState<V3 | null>(null);
  const [hint, setHint] = useState<"ungueltig" | "kabelZiel" | null>(null);
  const [running, setRunning] = useState<TestKind | null>(null);
  const [report, setReport] = useState<TestReport | null>(null);
  const [tel, setTel] = useState<Telemetry | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [exploded, setExploded] = useState(false);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const [tab, setTab] = useState<"pruefen" | "produkt" | "download">("pruefen");
  const [product, setProduct] = useState<Product>(DEFAULT_PRODUCT);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const loc = lang === "en" ? "en-GB" : lang;
  const money = new Intl.NumberFormat(loc, { style: "currency", currency: "EUR" });
  const num = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
  const num1 = new Intl.NumberFormat(loc, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const nameOf = (d: PartDef) => d.name[lang];

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    let alive = true;
    let v: BenchView | null = null;
    void (async () => {
      const mod = await import("@/lib/situation-rooms/craft/bench");
      if (!alive || !canvasRef.current) return;
      v = new mod.BenchView(
        canvasRef.current,
        {
          onChange: (s, d) => {
            setStats(s);
            setDocState({ ...d });
          },
          onSelect: (s) => {
            setSel(s);
            setSdim(s?.dim ? [...s.dim] : null);
          },
          onHint: setHint,
          onTelemetry: setTel,
        },
        (d) => d.name[lang],
      );
      viewRef.current = v;
      if (process.env.NODE_ENV !== "production") (window as unknown as { bench?: BenchView }).bench = v;
      setStats(v.stats());
      const d = v.getDoc();
      setDocState(d);
      setProduct({ ...DEFAULT_PRODUCT, ...(d.product ?? {}) });
      setReady(true);
      // Vorschaubilder fürs Inventar nach und nach (jedes Teil einmal gerendert)
      const list = [...PARTS];
      const next = () => {
        if (!alive || !list.length || !v) return;
        const p = list.shift()!;
        const url = v.thumbnail(p);
        setThumbs((m) => ({ ...m, [p.id]: url }));
        window.setTimeout(next, 16);
      };
      window.setTimeout(next, 60);
    })();
    return () => {
      alive = false;
      v?.dispose();
      viewRef.current = null;
    };
  }, [lang]);

  const setGhost = (id: string | null) => {
    const def = id ? PART.get(id) : undefined;
    const dim = def ? baseSize(def) : null;
    setGdim(dim ? [...dim] : null);
    const look = { dim: dim ?? undefined, color: def?.paint ? gcolor : undefined, text: def?.text ? gtext : undefined };
    viewRef.current?.setGhost(id, look);
    setGhostState(id);
    if (id) setModeState("bauen");
    setReport(null);
  };
  const setMode = (m: Mode) => {
    viewRef.current?.setMode(m);
    setModeState(m);
    if (m !== "bauen") setGhostState(null);
  };
  const setConn = (c: Conn) => {
    viewRef.current?.setConn(c);
    setConnState(c);
  };

  // Tasten: R drehen, F andere Seite, Entf löschen, Esc abbrechen, Strg+Z rückgängig
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const v = viewRef.current;
      if (!v) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (running && FIELD.includes(running) && /^(w|a|s|d|arrow)/i.test(e.key)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        v.undo();
        return;
      }
      if (e.key === "Escape" && !v.ghostId && !v.testing && !sel) {
        onClose();
        return;
      }
      if (["r", "R", "f", "F", "Escape", "Delete", "Backspace"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        v.key(e.key, e.shiftKey);
        setGhostState(v.ghostId);
        if (e.key === "Escape" && !v.testing) {
          setReport(null);
          setRunning(null);
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [sel, onClose, running]);

  // Fernsteuerung: Tasten während Fahren und Fliegen
  useEffect(() => {
    if (!running || !FIELD.includes(running)) return;
    const down = new Set<string>();
    const fly = running === "fliegen";
    const apply = () => {
      const k = (...ks: string[]) => ks.some((x) => down.has(x));
      const ax = (pos: boolean, neg: boolean) => (pos ? 1 : 0) - (neg ? 1 : 0);
      viewRef.current?.setControl(
        fly
          ? { throttle: ax(k("w"), k("s")), yaw: ax(k("d"), k("a")), pitch: ax(k("arrowup"), k("arrowdown")), roll: ax(k("arrowright"), k("arrowleft")), steer: 0 }
          : { throttle: ax(k("w", "arrowup"), k("s", "arrowdown")), steer: ax(k("d", "arrowright"), k("a", "arrowleft")), pitch: 0, roll: 0, yaw: 0 },
      );
    };
    const kd = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (!/^(w|a|s|d|arrowup|arrowdown|arrowleft|arrowright)$/.test(key)) return;
      e.preventDefault();
      down.add(key);
      apply();
    };
    const ku = (e: KeyboardEvent) => {
      down.delete(e.key.toLowerCase());
      apply();
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      viewRef.current?.setControl({ throttle: 0, steer: 0, pitch: 0, roll: 0, yaw: 0 });
    };
  }, [running]);

  const run = async (k: TestKind) => {
    const v = viewRef.current;
    if (!v || running) return;
    setReport(null);
    setTel(null);
    setRunning(k);
    setGhostState(null);
    setExploded(false);
    const r = await v.runTest(k);
    setRunning(null);
    setReport(r);
    setDocState(v.getDoc());
  };
  const resetTest = () => {
    viewRef.current?.stopTest();
    setReport(null);
    setRunning(null);
  };

  const connName = (c: Conn | "achse") => (c === "achse" ? t("Achse", "Axle") : (CONNS.find((x) => x.id === c)?.name[lang] ?? c));
  const testName = (k: TestKind) => {
    const x = TESTS.find((y) => y.k === k)!;
    return t(x.de, x.en);
  };

  /** Prüfbericht in der Raumsprache */
  const describe = (r: TestReport): { title: string; lines: string[] } => {
    const d = r.data;
    const cm = (m = 0) => num.format(m * 100);
    if (d.empty) return { title: t("Noch nichts gebaut", "Nothing built yet"), lines: [t("Setze erst ein paar Teile auf die Matte.", "Put a few parts on the mat first.")] };
    switch (r.kind) {
      case "stehen":
        if (r.ok) return { title: t("Steht stabil", "Stands firmly"), lines: [t("Nichts kippt, nichts rutscht.", "Nothing tips, nothing slides.")] };
        return {
          title: t("Steht nicht sicher", "Not stable"),
          lines: [
            ...((d.fell ?? 0) > 0 ? [fillRoom(t("{n} Teile fallen von der Werkbank.", "{n} parts fall off the bench."), { n: d.fell ?? 0 })] : []),
            ...((d.tilt ?? 0) > 12 ? [fillRoom(t("Kippt um {deg}°.", "Tips over by {deg}°."), { deg: num.format(d.tilt ?? 0) })] : []),
            fillRoom(t("Größte Bewegung: {cm} cm.", "Largest movement: {cm} cm."), { cm: cm(d.moved) }),
            t("Tipp: breitere Grundfläche, Schweres nach unten.", "Tip: a wider base, heavy parts low down."),
          ],
        };
      case "rollen":
        if (!d.wheels) return { title: t("Rollt nicht", "Does not roll"), lines: [fillRoom(t("Keine Räder – es rutscht nur {cm} cm.", "No wheels – it only slides {cm} cm."), { cm: cm(d.distance) })] };
        if (r.ok) return { title: t("Rollt", "Rolls"), lines: [fillRoom(t("{cm} cm weit nach einem Schubs.", "{cm} cm after one push."), { cm: cm(d.distance) })] };
        return { title: t("Rollt kaum", "Barely rolls"), lines: [fillRoom(t("Nur {cm} cm. Sitzen die Räder frei und berühren sie den Boden?", "Only {cm} cm. Do the wheels turn freely and touch the ground?"), { cm: cm(d.distance) })] };
      case "strom": {
        const c = d.circuit;
        const names = d.names ?? {};
        if (!c || (!c.sources.length && !c.loads.length)) return { title: t("Kein Stromkreis", "No circuit"), lines: [t("Es fehlen Stromquelle und Verbraucher (Batterie, Lampe, Motor).", "A power source and a load are missing (battery, lamp, motor).")] };
        const lines: string[] = [];
        if (!c.sources.length) lines.push(t("Keine Stromquelle – eine Batterie oder Solarzelle fehlt.", "No power source – a battery or solar cell is missing."));
        if (!c.wires) lines.push(t("Noch keine Kabel: Werkzeug „Verkabeln“ wählen und zwei Anschlüsse anklicken.", "No wires yet: choose the “Wire” tool and click two terminals."));
        for (const s of c.shorts) lines.push(fillRoom(t("Kurzschluss an {name}! Plus und Minus hängen direkt zusammen.", "Short circuit at {name}! Plus and minus are joined directly."), { name: names[s] ?? "" }));
        for (const s of c.sources) if (s.volt === 0) lines.push(fillRoom(t("{name} bekommt kein Licht (Oberseite nach oben drehen).", "{name} gets no light (turn the top face up)."), { name: names[s.uid] ?? "" }));
        for (const l of c.loads) {
          const n = names[l.uid] ?? "";
          const v = num.format(l.volt);
          if (l.on) lines.push(fillRoom(t("{name}: läuft mit {v} V.", "{name}: running on {v} V."), { name: n, v }));
          else if (l.why === "zuWenig") lines.push(fillRoom(t("{name}: zu wenig Spannung ({v} V).", "{name}: not enough voltage ({v} V)."), { name: n, v }));
          else if (l.why === "falschrum") lines.push(fillRoom(t("{name}: falsch herum angeschlossen (Plus an Plus).", "{name}: connected the wrong way round (plus to plus)."), { name: n }));
          else if (l.why === "zuViel") lines.push(fillRoom(t("{name}: zu viel Spannung – brennt durch.", "{name}: too much voltage – it would burn out."), { name: n }));
          else lines.push(fillRoom(t("{name}: kein geschlossener Stromkreis.", "{name}: no closed circuit."), { name: n }));
        }
        if ((d.distance ?? 0) > 0.05) lines.push(fillRoom(t("Der Aufbau fährt {cm} cm.", "The build drives {cm} cm."), { cm: cm(d.distance) }));
        return { title: r.ok ? t("Strom fließt", "Current flows") : t("Strom fließt nicht", "No current"), lines };
      }
      case "fallen":
        if (r.ok) return { title: t("Hält den Sturz aus", "Survives the drop"), lines: [fillRoom(t("Aufprall bis {n} N – alle Verbindungen halten.", "Impact up to {n} N – every joint holds."), { n: num.format(d.peak ?? 0) })] };
        return {
          title: t("Geht beim Sturz kaputt", "Breaks in the drop"),
          lines: [...(d.broken ?? []).map((b) => fillRoom(t("{a} löst sich von {b} – {conn} hält nicht.", "{a} comes off {b} – the {conn} does not hold."), { a: b.a, b: b.b, conn: connName(b.conn) })), t("Tipp: schwere Teile verschrauben statt kleben.", "Tip: screw heavy parts instead of gluing them.")],
        };
      case "wasser":
        if (r.ok) return { title: t("Schwimmt", "Floats"), lines: [fillRoom(t("Ragt {cm} cm aus dem Wasser.", "Sticks {cm} cm out of the water."), { cm: cm(d.freeboard) })] };
        if (d.floats) return { title: t("Kentert", "Capsizes"), lines: [fillRoom(t("Schwimmt, legt sich aber um {deg}° auf die Seite.", "Floats but heels over by {deg}°."), { deg: num.format(d.tilt ?? 0) }), t("Tipp: Auftrieb (Flaschen) weiter außen, Gewicht in die Mitte.", "Tip: buoyancy (bottles) further out, weight in the middle.")] };
        return { title: t("Geht unter", "Sinks"), lines: [t("Zu schwer für sein Volumen. Leere Flaschen oder Dosen tragen.", "Too heavy for its volume. Empty bottles or cans give lift.")] };
      case "fahren": {
        const lines: string[] = [fillRoom(t("Strecke {m} m, höchstens {kmh} km/h.", "Distance {m} m, top speed {kmh} km/h."), { m: num1.format(d.distance ?? 0), kmh: num1.format((d.maxSpeed ?? 0) * 3.6) })];
        if (!d.drive) lines.push(t("Kein Antrieb: einen Motor mit Rad auf der Welle einbauen und anschließen.", "No drive: fit a motor with a wheel on its shaft and wire it up."));
        if (d.drive && !d.remote) lines.push(t("Ohne Empfänger läuft der Motor mit Vollgas und lässt sich nicht steuern.", "Without a receiver the motor runs flat out and cannot be controlled."));
        if (d.remote && !d.steer) lines.push(t("Ohne Lenkservo lässt es sich nicht lenken.", "Without a steering servo it cannot steer."));
        if (d.overturned) lines.push(t("Ist umgekippt. Tipp: Schwerpunkt tiefer, Spur breiter.", "It tipped over. Tip: lower centre of gravity, wider track."));
        if (d.cones) lines.push(fillRoom(t("{n} Pylonen umgefahren.", "{n} cones knocked over."), { n: d.cones }));
        return { title: r.ok ? t("Fährt", "Drives") : t("Fährt nicht richtig", "Does not drive properly"), lines };
      }
      case "fliegen": {
        const lines: string[] = [];
        if ((d.airTime ?? 0) > 0.2) lines.push(fillRoom(t("{s} s in der Luft, bis {m} m hoch.", "{s} s in the air, up to {m} m high."), { s: num1.format(d.airTime ?? 0), m: num1.format(d.maxHeight ?? 0) }));
        if (!d.rotors && !d.balloons && !d.lift) lines.push(t("Nichts erzeugt Auftrieb: Propeller an einem Motor, Tragflächen oder Ballons fehlen.", "Nothing creates lift: propellers on a motor, wings or balloons are missing."));
        if ((d.rotors ?? 0) >= 3 && !d.flightCtl && !d.fcNeedsRemote) lines.push(t("Eine Drohne kippt ohne Flugsteuerung sofort – baue eine ein (mit Empfänger).", "A drone flips at once without a flight controller – fit one (with a receiver)."));
        if (d.fcNeedsRemote) lines.push(t("Die Flugsteuerung braucht einen Empfänger, sonst bleiben die Motoren aus ihrer Kontrolle.", "The flight controller needs a receiver, otherwise it cannot control the motors."));
        if ((d.rotors ?? 0) > 0 && !d.remote) lines.push(t("Ohne Empfänger laufen die Motoren mit Vollgas.", "Without a receiver the motors run flat out."));
        if (d.crash) lines.push(t("Bruchlandung: Der Aufprall war zu hart.", "Crash landing: the impact was too hard."));
        if (!r.ok && !d.crash && (d.airTime ?? 0) < 2) lines.push(t("Zum Bestehen: mindestens 2 s in der Luft und 0,5 m hoch.", "To pass: at least 2 s in the air and 0.5 m high."));
        return { title: r.ok ? t("Fliegt", "Flies") : d.crash ? t("Abgestürzt", "Crashed") : t("Fliegt nicht", "Does not fly"), lines };
      }
    }
  };

  const statLine = (st: BenchStats) =>
    fillRoom(st.count === 1 ? t("{n} Teil · {g} g · {eur} Material", "{n} part · {g} g · {eur} materials") : t("{n} Teile · {g} g · {eur} Material", "{n} parts · {g} g · {eur} materials"), {
      n: st.count,
      g: num.format(st.grams),
      eur: money.format(st.euro),
    });
  const rep = report ? describe(report) : null;
  const parent = sel?.parent != null ? sel : null;
  const ghostDef = ghost ? PART.get(ghost) : undefined;
  const field = running && FIELD.includes(running);

  const shownParts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PARTS.filter((p) => p.cat === cat);
    return PARTS.filter((p) => Object.values(p.name).some((n) => n.toLowerCase().includes(q)));
  }, [cat, query]);

  // Kalkulation
  const material = stats?.euro ?? 0;
  const labour = (product.minutes / 60) * product.wage;
  const cost = material + labour;
  const price = cost * (1 + product.margin / 100);
  const updateProduct = (p: Partial<Product>) => {
    const np = { ...product, ...p };
    setProduct(np);
    viewRef.current?.setProduct(np);
  };

  const fileBase = () =>
    (product.name || t("werkbank", "workbench"))
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 40) || "werkbank";

  const sizeLabel = (d: V3) => d.map((v) => num1.format(v * 100)).join(" × ") + " cm";

  const download = async (kind: "glb" | "stl" | "png" | "sheet" | "json") => {
    const v = viewRef.current;
    if (!v || busy) return;
    if (!stats?.count && kind !== "json") {
      setNote(t("Erst etwas bauen – die Werkbank ist leer.", "Build something first – the bench is empty."));
      return;
    }
    setBusy(kind);
    setNote(null);
    try {
      const base = fileBase();
      if (kind === "glb") saveBlob(await v.exportGLB(), `${base}.glb`);
      else if (kind === "stl") saveBlob(await v.exportSTL(), `${base}.stl`);
      else if (kind === "png") saveBlob(await canvasBlob(v.photo(2000, 1500)), `${base}.png`);
      else if (kind === "json") saveBlob(new Blob([JSON.stringify(v.getDoc(), null, 1)], { type: "application/json" }), `${base}.json`);
      else {
        const { drawSheet } = await import("@/lib/situation-rooms/craft/sheet");
        const b = v.bom();
        const d = v.getDoc();
        const st = v.stats();
        const tests = d.tests ?? {};
        const rows: [string, string, string, string][] = [
          ...b.parts.map((r) => [
            `${r.count} ×`,
            nameOf(r.def) + (r.color ? ` (${PAINTS.find((p) => p.hex === r.color)?.name[lang] ?? r.color})` : ""),
            r.dim ? sizeLabel(r.dim) : "",
            r.unit ? money.format(r.unit * r.count) : t("vorhanden", "available"),
          ] as [string, string, string, string]),
          ...b.conns.map((c) => [`${c.count} ×`, connName(c.conn), "", money.format(c.unit * c.count)] as [string, string, string, string]),
          ...(b.wires.count ? [[`${b.wires.count} ×`, t("Kabel", "Wire"), "", money.format(b.wires.count * b.wires.unit)] as [string, string, string, string]] : []),
        ];
        const canvas = drawSheet({
          photo: v.photo(2000, 1160),
          kicker: t("Lenguini Ideenwerkstatt", "Lenguini idea workshop"),
          title: t("Produktblatt", "Product sheet"),
          date: new Date().toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" }),
          name: product.name || t("Ohne Namen", "Untitled"),
          who: product.who ? `${t("Für wen", "For whom")}: ${product.who}` : "",
          what: product.what ? `${t("Wozu", "What for")}: ${product.what}` : "",
          factsTitle: t("Kennzahlen", "Key figures"),
          facts: [
            [t("Maße (L × B × H)", "Size (L × W × H)"), `${st.size[0]} × ${st.size[2]} × ${st.size[1]} cm`],
            [t("Gewicht", "Weight"), `${num.format(st.grams)} g`],
            [t("Teile", "Parts"), String(st.count)],
            [t("Kabel", "Wires"), String(st.wires)],
          ],
          calcTitle: t("Kalkulation je Stück", "Costing per unit"),
          calc: [
            [t("Material", "Materials"), money.format(material)],
            [fillRoom(t("Arbeit ({min} min × {wage}/h)", "Labour ({min} min × {wage}/h)"), { min: product.minutes, wage: money.format(product.wage) }), money.format(labour)],
            [t("Herstellkosten", "Production cost"), money.format(cost), true],
            [fillRoom(t("Aufschlag {p} %", "Mark-up {p} %"), { p: product.margin }), money.format(price - cost)],
            [t("Verkaufspreis", "Selling price"), money.format(price), true],
          ],
          bomTitle: t("Stückliste", "Bill of materials"),
          bomHead: [t("Menge", "Qty"), t("Teil", "Part"), t("Maß", "Size"), t("Preis", "Price")],
          bom: rows,
          more: t("… weitere Teile in der Projektdatei", "… more parts in the project file"),
          testsTitle: t("Prüfungen", "Tests"),
          tests: TESTS.map((x) => [t(x.de, x.en), tests[x.k] === undefined ? "none" : tests[x.k] ? "ok" : "fail", tests[x.k] === undefined ? t("nicht geprüft", "not tested") : tests[x.k] ? t("bestanden", "passed") : t("nicht bestanden", "failed")]),
          footer: t("Gebaut und geprüft in der Werkbank auf lenguini.com", "Built and tested in the workbench on lenguini.com"),
        });
        saveBlob(await canvasBlob(canvas), `${base}-${t("produktblatt", "product-sheet")}.png`);
      }
    } catch (e) {
      console.error(e);
      setNote(t("Das hat nicht geklappt. Bitte noch einmal versuchen.", "That did not work. Please try again."));
    }
    setBusy(null);
  };

  const openFile = async (f: File) => {
    try {
      const d = JSON.parse(await f.text()) as BenchDoc;
      if (d?.v !== 1 || !Array.isArray(d.parts)) throw new Error("format");
      viewRef.current?.setDoc(d);
      setProduct({ ...DEFAULT_PRODUCT, ...(d.product ?? {}) });
      setReport(null);
      setNote(t("Projekt geladen.", "Project loaded."));
    } catch {
      setNote(t("Diese Datei ist kein Werkbank-Projekt.", "This file is not a workbench project."));
    }
  };

  const onGhostDim = (d: V3) => {
    setGdim(d);
    viewRef.current?.setGhostLook({ dim: d });
  };
  const onGhostColor = (hex: string | undefined) => {
    setGcolor(hex);
    viewRef.current?.setGhostLook({ color: hex });
  };
  const onSelColor = (hex: string | undefined) => viewRef.current?.setSelectedLook({ color: hex });
  const onSelDim = (d: V3) => {
    if (!viewRef.current?.resizeSelected(d)) {
      setSdim(sel?.dim ? [...sel.dim] : null);
      setNote(t("So passt es nicht: Das Teil würde ein anderes durchdringen.", "That does not fit: the part would cut into another one."));
    }
  };
  const onControl = (c: Ctl) => viewRef.current?.setControl(c);
  const tests = doc?.tests ?? {};

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("Werkbank", "Workbench")}
      className={`fixed inset-0 z-[130] flex select-none flex-col bg-[#F7F3EE] text-[#1C120C] transition-[opacity,transform] duration-300 ease-out ${shown ? "scale-100 opacity-100" : "scale-[0.985] opacity-0"}`}
    >
      {/* Kopf */}
      <header className="flex h-14 shrink-0 items-center gap-4 border-b border-[#1C120C]/12 bg-[#FBF8F3] px-4">
        <div className="min-w-0">
          <p className="text-[1.02rem] font-bold leading-tight">{t("Werkbank", "Workbench")}</p>
          <p className="truncate text-[0.78rem] text-[#1C120C]/60">{t("Bauen, prüfen, zum Produkt machen", "Build, test, turn it into a product")}</p>
        </div>
        {stats && (
          <p className="ml-auto hidden text-[0.8rem] tabular-nums text-[#1C120C]/70 md:block">
            {statLine(stats)}
            {stats.count > 0 && ` · ${stats.size.join(" × ")} cm`}
          </p>
        )}
        <button type="button" onClick={onClose} className={`${BTN} ml-auto md:ml-2`} aria-label={t("Werkbank schließen", "Close the workbench")}>
          {t("Schließen", "Close")}
          <span aria-hidden="true" className="text-[1.05rem] leading-none">×</span>
        </button>
      </header>

      <div className="flex min-h-0 flex-1 max-md:flex-col">
        {/* Inventar */}
        <aside className="flex w-[280px] shrink-0 flex-col border-r border-[#1C120C]/12 bg-[#FBF8F3] max-md:order-3 max-md:h-[34%] max-md:w-full max-md:border-r-0 max-md:border-t">
          <div className="flex items-center gap-2 px-4 pt-3">
            <p className={LABEL}>{t("Inventar", "Inventory")}</p>
            <span className="text-[0.7rem] text-[#1C120C]/45">{PARTS.length}</span>
          </div>
          <div className="px-3 pt-2">
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Teil suchen …", "Search parts …")} className={`${INPUT} h-8 text-[0.8rem]`} />
          </div>
          {!query && (
            <div className="flex flex-wrap gap-1 px-3 pb-2 pt-2">
              {CATS.map((c) => (
                <button key={c.id} type="button" onClick={() => setCat(c.id)} className={`rounded-[2px] px-2 py-1 text-[0.74rem] font-semibold ${cat === c.id ? "bg-[#1C120C] text-white" : "text-[#1C120C]/70 hover:bg-[#1C120C]/6"}`}>
                  {c.name[lang]}
                </button>
              ))}
            </div>
          )}
          <div className={`grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto px-3 pb-3 max-md:grid-cols-4 ${query ? "pt-2" : ""}`}>
            {shownParts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setGhost(ghost === p.id ? null : p.id)}
                className={`flex flex-col items-stretch overflow-hidden rounded-[2px] border bg-white text-left transition-colors ${ghost === p.id ? "border-[#F26A21] ring-1 ring-[#F26A21]" : "border-[#1C120C]/12 hover:border-[#1C120C]/35"}`}
              >
                <span className="relative block aspect-square w-full bg-[#F3EEE6]">
                  {thumbs[p.id] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbs[p.id]} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
                  )}
                </span>
                <span className="px-2 pb-1 pt-1 text-[0.74rem] font-semibold leading-tight">{nameOf(p)}</span>
                <span className="px-2 pb-2 text-[0.7rem] tabular-nums text-[#1C120C]/55">{p.price ? money.format(p.price) : t("aus der Kiste", "from the box")}</span>
              </button>
            ))}
            {!shownParts.length && <p className="col-span-2 py-6 text-center text-[0.8rem] text-[#1C120C]/55">{t("Kein Teil gefunden.", "No part found.")}</p>}
          </div>
          {/* nächstes Teil: Zuschnitt, Farbe, Schrift */}
          {ghostDef && (ghostDef.resize || ghostDef.paint || ghostDef.text) && (
            <div className="max-h-[45%] shrink-0 overflow-y-auto border-t border-[#1C120C]/12 px-4 py-3">
              <p className={LABEL}>{t("Nächstes Teil", "Next part")}</p>
              <p className="mt-0.5 text-[0.86rem] font-bold">{nameOf(ghostDef)}</p>
              {ghostDef.resize && gdim && (
                <DimEditor def={ghostDef} dim={gdim} onInput={onGhostDim} t={t} fmt={num1} />
              )}
              {ghostDef.paint && (
                <Swatches value={gcolor} onPick={onGhostColor} t={t} lang={lang} />
              )}
              {ghostDef.text && (
                <input
                  className={`${INPUT} mt-2`}
                  maxLength={24}
                  value={gtext}
                  onChange={(e) => {
                    setGtext(e.target.value);
                    viewRef.current?.setGhostLook({ text: e.target.value });
                  }}
                  aria-label={t("Beschriftung", "Lettering")}
                />
              )}
            </div>
          )}
        </aside>

        {/* 3D */}
        <div className="relative min-h-0 min-w-0 flex-1 max-md:order-1">
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none outline-none" />
          {!ready && <p className="absolute inset-0 grid place-items-center text-[0.9rem] text-[#1C120C]/55">{t("Werkbank wird aufgebaut …", "Setting up the workbench …")}</p>}

          {/* Testgelände: Anzeige und Fernsteuerung */}
          {field && (
            <>
              <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-center">
                <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 border border-[#1C120C]/12 bg-[#FBF8F3]/95 px-4 py-2 text-[0.82rem] tabular-nums">
                  <span>
                    <b className="text-[1.05rem]">{num1.format((tel?.speed ?? 0) * 3.6)}</b> km/h
                  </span>
                  <span>
                    {t("Höhe", "Height")} <b>{num1.format(tel?.height ?? 0)}</b> m
                  </span>
                  {running === "fliegen" && !tel?.flightCtl && (
                    <span>
                      {t("Gas", "Throttle")} <b>{num.format((tel?.level ?? 0) * 100)}</b> %
                    </span>
                  )}
                  <span className="text-[#1C120C]/60">{num.format(tel?.time ?? 0)} s</span>
                </div>
              </div>
              <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
                <Pad
                  onControl={onControl}
                  items={
                    running === "fliegen"
                      ? [
                          ["1 / 2", "▲", { throttle: 1 }],
                          ["2 / 1", "↺", { yaw: -1 }],
                          ["2 / 3", "↻", { yaw: 1 }],
                          ["3 / 2", "▼", { throttle: -1 }],
                        ]
                      : [
                          ["1 / 2", "▲", { throttle: 1 }],
                          ["2 / 1", "◀", { steer: -1 }],
                          ["2 / 3", "▶", { steer: 1 }],
                          ["3 / 2", "▼", { throttle: -1 }],
                        ]
                  }
                />
                <div className="pointer-events-auto flex flex-col items-center gap-1.5">
                  <p className="max-w-[26rem] border border-[#1C120C]/12 bg-[#FBF8F3]/95 px-3 py-1.5 text-center text-[0.76rem] max-md:hidden">
                    {running === "fliegen"
                      ? t("W/S: Gas bzw. steigen und sinken · A/D: drehen · ↑/↓: vor und zurück · ←/→: seitlich", "W/S: throttle or climb and sink · A/D: turn · ↑/↓: forward and back · ←/→: sideways")
                      : t("W/S oder ↑/↓: Gas und Rückwärts · A/D oder ←/→: lenken", "W/S or ↑/↓: throttle and reverse · A/D or ←/→: steer")}
                  </p>
                  <button type="button" className={BTN_GO} onClick={() => viewRef.current?.finishRun()}>
                    {running === "fliegen" ? t("Flug beenden", "End flight") : t("Fahrt beenden", "End drive")}
                  </button>
                </div>
                {running === "fliegen" ? (
                  <Pad
                    onControl={onControl}
                    items={[
                      ["1 / 2", "↑", { pitch: 1 }],
                      ["2 / 1", "←", { roll: -1 }],
                      ["2 / 3", "→", { roll: 1 }],
                      ["3 / 2", "↓", { pitch: -1 }],
                    ]}
                  />
                ) : (
                  <span />
                )}
              </div>
            </>
          )}

          {!field && (
            <>
              <div className="pointer-events-none absolute inset-x-3 bottom-[4.1rem] flex justify-center max-md:bottom-[6.6rem]">
                <p className="border border-[#1C120C]/12 bg-[#FBF8F3]/95 px-3 py-1.5 text-center text-[0.8rem]">
                  {running
                    ? t("Die Prüfung läuft …", "Test running …")
                    : report && FIELD.includes(report.kind)
                      ? t("Ziehen dreht die Ansicht · rechts „Zurück an die Werkbank“", "Drag to turn the view · “Back to the bench” on the right")
                      : hint === "ungueltig"
                        ? t("Hier ist kein Platz: Das Teil würde ein anderes durchdringen.", "No room here: the part would cut into another one.")
                        : hint === "kabelZiel"
                          ? t("Jetzt den zweiten Anschluss anklicken.", "Now click the second terminal.")
                          : mode === "kabel"
                            ? t("Anschluss anklicken – rot ist Plus, schwarz ist Minus. Gleiches Kabel noch einmal: entfernen.", "Click a terminal – red is plus, black is minus. Same wire again: remove it.")
                            : ghost
                              ? t("Klicken: aufsetzen · R: drehen · F: andere Seite · Esc: abbrechen", "Click: place · R: rotate · F: other side · Esc: cancel")
                              : stats && stats.count === 0
                                ? t("Wähle links ein Teil und setze es auf die Matte – oder lade rechts ein Beispiel.", "Pick a part on the left and place it on the mat – or load an example on the right.")
                                : t("Teil anklicken zum Auswählen · Ziehen dreht die Ansicht · Mausrad zoomt", "Click a part to select it · drag to turn the view · scroll to zoom")}
                </p>
              </div>
              <div className="absolute left-3 top-3 flex gap-1.5 max-md:top-14">
                <button type="button" className={BTN} disabled={!!running || !stats?.count} onClick={() => setExploded(viewRef.current?.toggleExplode() ?? false)}>
                  {exploded ? t("Zusammensetzen", "Reassemble") : t("Zerlegen", "Take apart")}
                </button>
                <button type="button" className={BTN} disabled={!!running} onClick={() => viewRef.current?.undo()}>
                  {t("Rückgängig", "Undo")}
                </button>
                <button
                  type="button"
                  className={BTN}
                  disabled={!!running || !stats?.count}
                  onClick={() => {
                    if (window.confirm(t("Alles von der Werkbank räumen?", "Clear everything off the bench?"))) viewRef.current?.clear();
                  }}
                >
                  {t("Neu", "New")}
                </button>
              </div>
              <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 border border-[#1C120C]/12 bg-[#FBF8F3]/96 p-1.5">
                  {(
                    [
                      ["bauen", t("Bauen", "Build")],
                      ["waehlen", t("Auswählen", "Select")],
                      ["kabel", t("Verkabeln", "Wire")],
                    ] as [Mode, string][]
                  ).map(([m, label]) => (
                    <button key={m} type="button" onClick={() => setMode(m)} className={mode === m ? BTN_ON : BTN} disabled={!!running}>
                      {label}
                    </button>
                  ))}
                  <span className="mx-1.5 h-6 w-px bg-[#1C120C]/12" />
                  {mode === "kabel" ? (
                    <button
                      type="button"
                      className={BTN}
                      disabled={!!running}
                      onClick={() => {
                        const n = viewRef.current?.autoWire() ?? 0;
                        setNote(n ? fillRoom(t("{n} Verbraucher angeschlossen.", "{n} loads connected."), { n }) : t("Nichts anzuschließen: Es fehlt eine Stromquelle oder alles hat schon Kabel.", "Nothing to connect: a power source is missing or everything is wired already."));
                      }}
                    >
                      {t("Alles anschließen", "Connect everything")}
                    </button>
                  ) : (
                    CONNS.map((c) => (
                      <button key={c.id} type="button" onClick={() => setConn(c.id)} className={conn === c.id ? BTN_ON : BTN} disabled={!!running} title={t("Verbinden mit", "Join with")}>
                        {c.name[lang]}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Auswahl, Prüfen, Produkt, Download */}
        <aside className="flex w-[320px] shrink-0 flex-col overflow-y-auto border-l border-[#1C120C]/12 bg-[#FBF8F3] max-md:order-2 max-md:max-h-[38%] max-md:w-full max-md:border-l-0 max-md:border-t">
          {sel && !running && (
            <section className="border-b border-[#1C120C]/10 p-4">
              <p className={LABEL}>{t("Ausgewählt", "Selected")}</p>
              <p className="mt-1 text-[1rem] font-bold">{nameOf(sel.def)}</p>
              {lang !== "de" && <p className="text-[0.78rem] text-[#1C120C]/55">{sel.def.name.de}</p>}
              <p className="mt-1 text-[0.8rem] text-[#1C120C]/70">
                {parent
                  ? sel.kind === "spin"
                    ? t("Dreht sich frei auf seiner Achse.", "Turns freely on its axle.")
                    : sel.kind === "steer"
                      ? t("Schwenkt beim Lenken um seine Hochachse.", "Swivels about its upright axis when steering.")
                      : sel.kind === "spring"
                        ? t("Federt entlang seiner Hochachse.", "Springs along its upright axis.")
                        : fillRoom(t("Verbunden mit: {conn}", "Joined with: {conn}"), { conn: connName(sel.conn ?? "schraube") })
                  : t("Liegt auf der Werkbank.", "Lies on the bench.")}
              </p>
              {parent && sel.kind === "fix" && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {CONNS.map((c) => (
                    <button key={c.id} type="button" onClick={() => viewRef.current?.setSelectedConn(c.id)} className={sel.conn === c.id ? BTN_ON : BTN}>
                      {c.name[lang]}
                    </button>
                  ))}
                </div>
              )}
              {sel.def.resize && sdim && (
                <div className="mt-3">
                  <p className={LABEL}>{t("Zuschnitt", "Cut to size")}</p>
                  {sel.canResize ? (
                    <DimEditor def={sel.def} dim={sdim} onInput={setSdim} onCommit={onSelDim} t={t} fmt={num1} />
                  ) : (
                    <p className="mt-1 text-[0.76rem] text-[#1C120C]/60">
                      {sizeLabel(sdim)} · {t("Erst die angebauten Teile entfernen, dann zuschneiden.", "Remove the parts fitted to it first, then cut it.")}
                    </p>
                  )}
                </div>
              )}
              {sel.def.paint && (
                <div className="mt-3">
                  <p className={LABEL}>{t("Farbe", "Colour")}</p>
                  <Swatches value={sel.color} onPick={onSelColor} t={t} lang={lang} />
                </div>
              )}
              {sel.def.text && (
                <div className="mt-3">
                  <p className={LABEL}>{t("Beschriftung", "Lettering")}</p>
                  <input
                    className={`${INPUT} mt-1.5`}
                    maxLength={24}
                    defaultValue={sel.text ?? ""}
                    key={sel.uid}
                    onBlur={(e) => viewRef.current?.setSelectedLook({ text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") viewRef.current?.setSelectedLook({ text: (e.target as HTMLInputElement).value });
                    }}
                  />
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-1">
                <button type="button" className={BTN} onClick={() => viewRef.current?.rotateSelected()}>
                  {t("Drehen", "Rotate")}
                </button>
                <button type="button" className={BTN} disabled={!parent} onClick={() => viewRef.current?.detachSelected()}>
                  {t("Lösen", "Detach")}
                </button>
                <button type="button" className={BTN} onClick={() => viewRef.current?.removeSelected()}>
                  {t("Entfernen", "Remove")}
                </button>
              </div>
            </section>
          )}

          <div className="flex border-b border-[#1C120C]/10 px-2 pt-2" role="tablist">
            {(
              [
                ["pruefen", t("Prüfen", "Test")],
                ["produkt", t("Produkt", "Product")],
                ["download", t("Download", "Download")],
              ] as ["pruefen" | "produkt" | "download", string][]
            ).map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 py-2 text-[0.82rem] font-semibold ${tab === k ? "border-[#1C120C] text-[#1C120C]" : "border-transparent text-[#1C120C]/55 hover:text-[#1C120C]"}`}>
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-4 p-4">
            {note && (
              <p className="flex items-start justify-between gap-2 border-l-2 border-[#1C120C]/40 pl-3 text-[0.8rem] text-[#1C120C]/80">
                {note}
                <button type="button" onClick={() => setNote(null)} className="text-[#1C120C]/45 hover:text-[#1C120C]" aria-label={t("Schließen", "Close")}>
                  ×
                </button>
              </p>
            )}

            {tab === "pruefen" && (
              <>
                {rep && report && (
                  <section className={`border-l-2 pl-3 ${report.ok ? "border-[#4E7D45]" : "border-[#B0473B]"}`}>
                    <p className={LABEL}>{fillRoom(t("Prüfbericht: {test}", "Test report: {test}"), { test: testName(report.kind) })}</p>
                    <p className={`mt-1 text-[0.98rem] font-bold ${report.ok ? "text-[#3F6A38]" : "text-[#9A3A2F]"}`}>{rep.title}</p>
                    <ul className="mt-1 space-y-1 text-[0.82rem] leading-snug text-[#1C120C]/80">
                      {rep.lines.map((l, i) => (
                        <li key={i}>{l}</li>
                      ))}
                    </ul>
                    <button type="button" className={`${BTN} mt-3`} onClick={resetTest}>
                      {t("Zurück an die Werkbank", "Back to the bench")}
                    </button>
                  </section>
                )}
                {running && !field && (
                  <button type="button" className={BTN} onClick={resetTest}>
                    {t("Abbrechen", "Cancel")}
                  </button>
                )}
                {field && (
                  <button type="button" className={BTN} onClick={resetTest}>
                    {t("Abbrechen und zurück", "Cancel and go back")}
                  </button>
                )}
                <section>
                  <p className={LABEL}>{t("Auf der Werkbank", "On the bench")}</p>
                  <div className="mt-2 grid gap-1.5">
                    {TESTS.filter((x) => !FIELD.includes(x.k)).map((x) => (
                      <TestButton key={x.k} x={x} st={tests[x.k]} active={running === x.k} disabled={!!running || !ready} onRun={() => void run(x.k)} t={t} />
                    ))}
                  </div>
                  <p className={`${LABEL} mt-4`}>{t("Auf dem Testgelände", "On the test yard")}</p>
                  <div className="mt-2 grid gap-1.5">
                    {TESTS.filter((x) => FIELD.includes(x.k)).map((x) => (
                      <TestButton key={x.k} x={x} st={tests[x.k]} active={running === x.k} disabled={!!running || !ready} onRun={() => void run(x.k)} t={t} />
                    ))}
                  </div>
                </section>
                <section>
                  <p className={LABEL}>{t("Beispiele", "Examples")}</p>
                  {(["technik", "gestalten"] as const).map((g) => (
                    <div key={g} className="mt-2">
                      <p className="mb-1 text-[0.72rem] font-semibold text-[#1C120C]/55">{g === "technik" ? t("Technik", "Engineering") : t("Gestalten", "Design")}</p>
                      <div className="grid gap-1.5">
                        {EXAMPLES.filter((e) => e.group === g).map((e) => (
                          <button
                            key={e.k}
                            type="button"
                            disabled={!!running || !ready}
                            className="rounded-[2px] border border-[#1C120C]/14 bg-white px-3 py-2 text-left text-[0.84rem] font-semibold hover:border-[#1C120C]/35 disabled:opacity-40"
                            onClick={() => {
                              if (stats?.count && !window.confirm(t("Den eigenen Aufbau durch das Beispiel ersetzen? (Rückgängig holt ihn zurück.)", "Replace your build with the example? (Undo brings it back.)"))) return;
                              setReport(null);
                              setExploded(false);
                              viewRef.current?.template(e.k);
                              // Produktname aus dem Beispiel, solange kein eigener eingetragen ist
                              if (!product.name || EXAMPLES.some((x) => t(x.de, x.en) === product.name)) updateProduct({ name: t(e.de, e.en) });
                            }}
                          >
                            {t(e.de, e.en)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </section>
              </>
            )}

            {tab === "produkt" && (
              <>
                <section className="grid gap-2">
                  <p className={LABEL}>{t("Dein Produkt", "Your product")}</p>
                  <label className="grid gap-1 text-[0.78rem] text-[#1C120C]/70">
                    {t("Name", "Name")}
                    <input className={INPUT} value={product.name} maxLength={40} onChange={(e) => updateProduct({ name: e.target.value })} placeholder={t("z. B. Luma Tischleuchte", "e.g. Luma table lamp")} />
                  </label>
                  <label className="grid gap-1 text-[0.78rem] text-[#1C120C]/70">
                    {t("Für wen?", "For whom?")}
                    <input className={INPUT} value={product.who} maxLength={80} onChange={(e) => updateProduct({ who: e.target.value })} placeholder={t("z. B. Schüler, die abends lesen", "e.g. students who read at night")} />
                  </label>
                  <label className="grid gap-1 text-[0.78rem] text-[#1C120C]/70">
                    {t("Wozu? Welches Problem löst es?", "What for? Which problem does it solve?")}
                    <textarea className={`${INPUT} h-16 py-1.5`} value={product.what} maxLength={200} onChange={(e) => updateProduct({ what: e.target.value })} />
                  </label>
                </section>
                <section>
                  <p className={LABEL}>{t("Kalkulation je Stück", "Costing per unit")}</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(
                      [
                        ["minutes", t("Arbeit (min)", "Labour (min)"), 0, 600, 5],
                        ["wage", t("Lohn (€/h)", "Wage (€/h)"), 0, 100, 1],
                        ["margin", t("Aufschlag (%)", "Mark-up (%)"), 0, 300, 5],
                      ] as [keyof Product, string, number, number, number][]
                    ).map(([k, label, min, max, step]) => (
                      <label key={k} className="grid gap-1 text-[0.72rem] text-[#1C120C]/70">
                        {label}
                        <input className={`${INPUT} tabular-nums`} type="number" min={min} max={max} step={step} value={product[k] as number} onChange={(e) => updateProduct({ [k]: Math.max(min, Math.min(max, Number(e.target.value) || 0)) })} />
                      </label>
                    ))}
                  </div>
                  <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[0.82rem] tabular-nums">
                    <dt className="text-[#1C120C]/65">{t("Material", "Materials")}</dt>
                    <dd className="text-right">{money.format(material)}</dd>
                    <dt className="text-[#1C120C]/65">{t("Arbeit", "Labour")}</dt>
                    <dd className="text-right">{money.format(labour)}</dd>
                    <dt className="border-t border-[#1C120C]/12 pt-1 font-semibold">{t("Herstellkosten", "Production cost")}</dt>
                    <dd className="border-t border-[#1C120C]/12 pt-1 text-right font-semibold">{money.format(cost)}</dd>
                    <dt className="text-[#1C120C]/65">{fillRoom(t("Aufschlag {p} %", "Mark-up {p} %"), { p: product.margin })}</dt>
                    <dd className="text-right">{money.format(price - cost)}</dd>
                    <dt className="border-t border-[#1C120C]/12 pt-1 font-bold">{t("Verkaufspreis", "Selling price")}</dt>
                    <dd className="border-t border-[#1C120C]/12 pt-1 text-right font-bold">{money.format(price)}</dd>
                  </dl>
                </section>
                <section>
                  <p className={LABEL}>{t("Prüfungen", "Tests")}</p>
                  <ul className="mt-2 grid gap-1 text-[0.8rem]">
                    {TESTS.map((x) => (
                      <li key={x.k} className="flex justify-between gap-2">
                        <span>{t(x.de, x.en)}</span>
                        <span className={tests[x.k] === undefined ? "text-[#1C120C]/45" : tests[x.k] ? "font-semibold text-[#3F6A38]" : "font-semibold text-[#9A3A2F]"}>
                          {tests[x.k] === undefined ? t("nicht geprüft", "not tested") : tests[x.k] ? t("bestanden", "passed") : t("nicht bestanden", "failed")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
                <button type="button" className={BTN_GO} disabled={!!busy} onClick={() => void download("sheet")}>
                  {busy === "sheet" ? t("Wird erstellt …", "Creating …") : t("Produktblatt herunterladen", "Download product sheet")}
                </button>
              </>
            )}

            {tab === "download" && (
              <section className="grid gap-2">
                <p className={LABEL}>{t("Herunterladen", "Download")}</p>
                {(
                  [
                    ["glb", t("3D-Modell (.glb)", "3D model (.glb)"), t("Für Blender, den 3D-Viewer von Windows oder eine Präsentation.", "For Blender, the Windows 3D viewer or a presentation.")],
                    ["stl", t("Druckdatei (.stl)", "Print file (.stl)"), t("Für den 3D-Drucker, in Millimetern.", "For the 3D printer, in millimetres.")],
                    ["png", t("Produktfoto (.png)", "Product photo (.png)"), t("Freigestellt vor hellem Hintergrund.", "On a plain light background.")],
                    ["sheet", t("Produktblatt (.png)", "Product sheet (.png)"), t("A4 mit Kalkulation, Stückliste und Prüfungen.", "A4 with costing, bill of materials and tests.")],
                    ["json", t("Projektdatei (.json)", "Project file (.json)"), t("Zum Weiterbauen auf einem anderen Gerät.", "To keep building on another device.")],
                  ] as ["glb" | "stl" | "png" | "sheet" | "json", string, string][]
                ).map(([k, label, sub]) => (
                  <button key={k} type="button" disabled={!!busy || !ready} onClick={() => void download(k)} className="flex flex-col items-start rounded-[2px] border border-[#1C120C]/14 bg-white px-3 py-2 text-left hover:border-[#1C120C]/35 disabled:opacity-40">
                    <span className="text-[0.86rem] font-semibold">{busy === k ? t("Wird erstellt …", "Creating …") : label}</span>
                    <span className="text-[0.74rem] text-[#1C120C]/60">{sub}</span>
                  </button>
                ))}
                <button type="button" className={`${BTN} mt-1`} disabled={!ready} onClick={() => fileRef.current?.click()}>
                  {t("Projektdatei öffnen …", "Open project file …")}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void openFile(f);
                    e.target.value = "";
                  }}
                />
              </section>
            )}
          </div>

          {stats && (
            <section className="mt-auto border-t border-[#1C120C]/10 p-4 pt-3 text-[0.78rem] text-[#1C120C]/65 md:hidden">
              {statLine(stats)}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

type T = (de: string, en: string) => string;
type Ctl = Partial<Record<"throttle" | "steer" | "pitch" | "roll" | "yaw", number>>;

/** Zuschnitt-Regler (cm, Stärke in mm) */
function DimEditor({ def, dim, onInput, onCommit, t, fmt }: { def: PartDef; dim: V3; onInput: (d: V3) => void; onCommit?: (d: V3) => void; t: T; fmt: Intl.NumberFormat }) {
  const r = def.resize!;
  const labels = [t("Länge", "Length"), r.max[1] > 0.06 ? t("Höhe", "Height") : t("Stärke", "Thickness"), t("Breite", "Width")];
  return (
    <div className="mt-2 grid gap-1.5">
      {[0, 2, 1].map((k) => {
        if (Math.abs(r.max[k] - r.min[k]) < 1e-6) return null;
        const mm = r.max[k] <= 0.05;
        const step = mm ? 0.0005 : 0.005;
        const val = (e: { target: EventTarget }) => {
          const d = [...dim] as V3;
          d[k] = Number((e.target as HTMLInputElement).value);
          return d;
        };
        return (
          <label key={k} className="grid grid-cols-[4.6rem_1fr_3.6rem] items-center gap-2 text-[0.76rem]">
            <span className="text-[#1C120C]/70">{labels[k]}</span>
            <input type="range" min={r.min[k]} max={r.max[k]} step={step} value={dim[k]} onChange={(e) => onInput(val(e))} onPointerUp={(e) => onCommit?.(val(e))} onKeyUp={(e) => onCommit?.(val(e))} className="accent-[#1C120C]" />
            <span className="text-right tabular-nums">{mm ? `${fmt.format(dim[k] * 1000)} mm` : `${fmt.format(dim[k] * 100)} cm`}</span>
          </label>
        );
      })}
    </div>
  );
}

/** Lack- und Filamentfarben */
function Swatches({ value, onPick, t, lang }: { value?: string; onPick: (hex: string | undefined) => void; t: T; lang: TargetLang }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      <button type="button" onClick={() => onPick(undefined)} title={t("Natur", "Natural")} className={`h-6 rounded-[2px] border px-1.5 text-[0.68rem] font-semibold ${!value ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/20 bg-white"}`}>
        {t("Natur", "Natural")}
      </button>
      {PAINTS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onPick(p.hex)}
          title={p.name[lang]}
          aria-label={p.name[lang]}
          className={`h-6 w-6 rounded-[2px] border ${value === p.hex ? "outline outline-2 outline-offset-1 outline-[#1C120C]" : "border-[#1C120C]/20"}`}
          style={{ background: p.hex }}
        />
      ))}
    </div>
  );
}

/** Touch-Knüppel für Fahren und Fliegen */
function Pad({ items, onControl }: { items: [string, string, Ctl][]; onControl: (c: Ctl) => void }) {
  const zero = (c: Ctl) => Object.fromEntries(Object.keys(c).map((k) => [k, 0])) as Ctl;
  return (
    <div className="pointer-events-auto grid grid-cols-3 gap-1">
      {items.map(([pos, label, c], i) => (
        <button
          key={i}
          type="button"
          className={`${BTN} h-11 min-w-11 select-none touch-none px-2`}
          style={{ gridArea: pos }}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            onControl(c);
          }}
          onPointerUp={() => onControl(zero(c))}
          onPointerCancel={() => onControl(zero(c))}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Knopf einer Prüfung mit letztem Ergebnis */
function TestButton({ x, st, active, disabled, onRun, t }: { x: (typeof TESTS)[number]; st?: boolean; active: boolean; disabled: boolean; onRun: () => void; t: T }) {
  return (
    <button
      type="button"
      onClick={onRun}
      disabled={disabled}
      className={`flex items-baseline justify-between gap-3 rounded-[2px] border px-3 py-2 text-left transition-colors disabled:opacity-40 ${active ? "border-[#F26A21] bg-[#FFF4EC]" : "border-[#1C120C]/14 bg-white hover:border-[#1C120C]/35"}`}
    >
      <span className="text-[0.88rem] font-semibold">
        {t(x.de, x.en)}
        {st !== undefined && <span className={`ml-1.5 text-[0.78rem] ${st ? "text-[#3F6A38]" : "text-[#9A3A2F]"}`}>{st ? "✓" : "✗"}</span>}
      </span>
      <span className="text-right text-[0.72rem] text-[#1C120C]/55">{t(x.sub[0], x.sub[1])}</span>
    </button>
  );
}
