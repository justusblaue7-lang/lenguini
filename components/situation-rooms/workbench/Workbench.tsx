"use client";

import { useEffect, useRef, useState } from "react";
import { fillRoom } from "@/lib/situation-rooms/room-i18n";
import type { TargetLang } from "@/lib/situation-rooms/vocab";
import { CATS, CONNS, PARTS, type Cat, type Conn, type PartDef } from "@/lib/situation-rooms/craft/parts";
import type { BenchStats, BenchView, Mode, Selection, TestReport } from "@/lib/situation-rooms/craft/bench";
import type { TestKind } from "@/lib/situation-rooms/craft/sim";

/**
 * Werkbank der Ideenwerkstatt: Teile aus dem Inventar in 3D zusammensetzen, verbinden, verkabeln,
 * zerlegen – und mit echter Physik prüfen (Steht es? Rollt es? Strom an? Fallprobe? Schwimmt es?).
 * Der Aufbau bleibt im Browser gespeichert. Alles in der Sprache des Raums.
 */
interface Props {
  t: (de: string, en: string) => string;
  lang: TargetLang;
  onClose: () => void;
}

const BTN = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#1C120C]/14 bg-white px-3 text-[0.82rem] font-semibold text-[#1C120C] transition-colors hover:border-[#1C120C]/30 hover:bg-[#FBF7F1] disabled:opacity-35";
const BTN_ON = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#1C120C] bg-[#1C120C] px-3 text-[0.82rem] font-semibold text-white";
const LABEL = "text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#1C120C]/55";

const TESTS: { k: TestKind; de: string; en: string; sub: [string, string] }[] = [
  { k: "stehen", de: "Steht es?", en: "Does it stand?", sub: ["Drei Sekunden Schwerkraft", "Three seconds of gravity"] },
  { k: "rollen", de: "Rollt es?", en: "Does it roll?", sub: ["Ein kräftiger Schubs", "A firm push"] },
  { k: "strom", de: "Strom an", en: "Power on", sub: ["Kabel, Lampen, Motoren", "Wires, lamps, motors"] },
  { k: "fallen", de: "Fallprobe", en: "Drop test", sub: ["Aus einem Meter Höhe", "From one metre up"] },
  { k: "wasser", de: "Schwimmt es?", en: "Does it float?", sub: ["Im Wasserbecken", "In the water tank"] },
];

export function Workbench({ t, lang, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<BenchView | null>(null);
  const [cat, setCat] = useState<Cat>("bau");
  const [ghost, setGhostState] = useState<string | null>(null);
  const [mode, setModeState] = useState<Mode>("bauen");
  const [conn, setConnState] = useState<Conn>("schraube");
  const [stats, setStats] = useState<BenchStats | null>(null);
  const [sel, setSel] = useState<Selection | null>(null);
  const [hint, setHint] = useState<"ungueltig" | "kabelZiel" | null>(null);
  const [running, setRunning] = useState<TestKind | null>(null);
  const [report, setReport] = useState<TestReport | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [exploded, setExploded] = useState(false);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const money = new Intl.NumberFormat(lang === "en" ? "en-GB" : lang, { style: "currency", currency: "EUR" });
  const num = new Intl.NumberFormat(lang === "en" ? "en-GB" : lang, { maximumFractionDigits: 0 });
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
      v = new mod.BenchView(canvasRef.current, { onChange: (s) => setStats(s), onSelect: setSel, onHint: setHint }, (d) => d.name[lang]);
      viewRef.current = v;
      setStats(v.stats());
      setReady(true);
      // Vorschaubilder fürs Inventar nach und nach (jedes Teil einmal gerendert)
      const list = [...PARTS];
      const next = () => {
        if (!alive || !list.length || !v) return;
        const d = list.shift()!;
        const url = v.thumbnail(d);
        setThumbs((m) => ({ ...m, [d.id]: url }));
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
    viewRef.current?.setGhost(id);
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
        if (e.key === "Escape" && !v.testing) setReport(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [sel, onClose]);

  const run = async (k: TestKind) => {
    const v = viewRef.current;
    if (!v || running) return;
    setReport(null);
    setRunning(k);
    setGhostState(null);
    setExploded(false);
    const r = await v.runTest(k);
    setRunning(null);
    setReport(r);
  };
  const resetTest = () => {
    viewRef.current?.stopTest();
    setReport(null);
  };

  const connName = (c: Conn | "achse") => (c === "achse" ? t("Achse", "Axle") : (CONNS.find((x) => x.id === c)?.name[lang] ?? c));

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
          <p className="truncate text-[0.78rem] text-[#1C120C]/60">{t("Teile zusammensetzen, zerlegen und prüfen", "Assemble parts, take them apart and test them")}</p>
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
        <aside className="flex w-[268px] shrink-0 flex-col border-r border-[#1C120C]/12 bg-[#FBF8F3] max-md:order-3 max-md:h-[34%] max-md:w-full max-md:border-r-0 max-md:border-t">
          <p className={`${LABEL} px-4 pt-3`}>{t("Inventar", "Inventory")}</p>
          <div className="flex flex-wrap gap-1 px-3 pb-2 pt-2">
            {CATS.map((c) => (
              <button key={c.id} type="button" onClick={() => setCat(c.id)} className={`rounded-[2px] px-2 py-1 text-[0.76rem] font-semibold ${cat === c.id ? "bg-[#1C120C] text-white" : "text-[#1C120C]/70 hover:bg-[#1C120C]/6"}`}>
                {c.name[lang]}
              </button>
            ))}
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto px-3 pb-3 max-md:grid-cols-4">
            {PARTS.filter((p) => p.cat === cat).map((p) => (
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
                <span className="px-2 pb-1.5 pt-1 text-[0.74rem] font-semibold leading-tight">{nameOf(p)}</span>
                <span className="px-2 pb-2 text-[0.7rem] tabular-nums text-[#1C120C]/55">{p.price ? money.format(p.price) : t("aus der Kiste", "from the box")}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* 3D */}
        <div className="relative min-h-0 min-w-0 flex-1 max-md:order-1">
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none outline-none" />
          {!ready && <p className="absolute inset-0 grid place-items-center text-[0.9rem] text-[#1C120C]/55">{t("Werkbank wird aufgebaut …", "Setting up the workbench …")}</p>}
          {/* Hinweis */}
          <div className="pointer-events-none absolute inset-x-3 bottom-[4.1rem] flex justify-center max-md:bottom-[6.6rem]">
          <p className="border border-[#1C120C]/12 bg-[#FBF8F3]/95 px-3 py-1.5 text-center text-[0.8rem]">
            {running
              ? t("Die Prüfung läuft …", "Test running …")
              : hint === "ungueltig"
                ? t("Hier ist kein Platz: Das Teil würde ein anderes durchdringen.", "No room here: the part would cut into another one.")
                : hint === "kabelZiel"
                  ? t("Jetzt den zweiten Anschluss anklicken.", "Now click the second terminal.")
                  : mode === "kabel"
                    ? t("Anschluss anklicken – rot ist Plus, schwarz ist Minus. Gleiches Kabel noch einmal: entfernen.", "Click a terminal – red is plus, black is minus. Same wire again: remove it.")
                    : ghost
                      ? t("Klicken: aufsetzen · R: drehen · F: andere Seite · Esc: abbrechen", "Click: place · R: rotate · F: other side · Esc: cancel")
                      : stats && stats.count === 0
                        ? t("Wähle links ein Teil und setze es auf die Matte.", "Pick a part on the left and place it on the mat.")
                        : t("Teil anklicken zum Auswählen · Ziehen dreht die Ansicht · Mausrad zoomt", "Click a part to select it · drag to turn the view · scroll to zoom")}
          </p>
          </div>
          {/* Werkzeuge: Modus und Verbindung unten, Zerlegen/Rückgängig/Neu oben links */}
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
            {CONNS.map((c) => (
              <button key={c.id} type="button" onClick={() => setConn(c.id)} className={conn === c.id ? BTN_ON : BTN} disabled={!!running} title={t("Verbinden mit", "Join with")}>
                {c.name[lang]}
              </button>
            ))}
          </div>
          </div>
        </div>

        {/* Prüfen und Auswahl */}
        <aside className="flex w-[300px] shrink-0 flex-col gap-4 overflow-y-auto border-l border-[#1C120C]/12 bg-[#FBF8F3] p-4 max-md:order-2 max-md:max-h-[38%] max-md:w-full max-md:border-l-0 max-md:border-t">
          {sel && (
            <section>
              <p className={LABEL}>{t("Ausgewählt", "Selected")}</p>
              <p className="mt-1 text-[1rem] font-bold">{nameOf(sel.def)}</p>
              {lang !== "de" && <p className="text-[0.78rem] text-[#1C120C]/55">{sel.def.name.de}</p>}
              <p className="mt-1 text-[0.8rem] text-[#1C120C]/70">
                {parent
                  ? sel.kind === "spin"
                    ? t("Dreht sich frei auf seiner Achse.", "Turns freely on its axle.")
                    : fillRoom(t("Verbunden mit: {conn}", "Joined with: {conn}"), { conn: connName(sel.conn ?? "schraube") })
                  : t("Liegt auf der Werkbank.", "Lies on the bench.")}
              </p>
              {parent && sel.kind !== "spin" && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {CONNS.map((c) => (
                    <button key={c.id} type="button" onClick={() => viewRef.current?.setSelectedConn(c.id)} className={sel.conn === c.id ? BTN_ON : BTN}>
                      {c.name[lang]}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1">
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

          <section>
            <p className={LABEL}>{t("Prüfen", "Test")}</p>
            <div className="mt-2 grid gap-1.5">
              {TESTS.map((x) => (
                <button
                  key={x.k}
                  type="button"
                  onClick={() => void run(x.k)}
                  disabled={!!running || !ready}
                  className={`flex items-baseline justify-between gap-3 rounded-[2px] border px-3 py-2 text-left transition-colors disabled:opacity-40 ${running === x.k ? "border-[#F26A21] bg-[#FFF4EC]" : "border-[#1C120C]/14 bg-white hover:border-[#1C120C]/35"}`}
                >
                  <span className="text-[0.88rem] font-semibold">{t(x.de, x.en)}</span>
                  <span className="text-right text-[0.72rem] text-[#1C120C]/55">{t(x.sub[0], x.sub[1])}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <p className={LABEL}>{t("Beispiele", "Examples")}</p>
            <div className="mt-2 grid gap-1.5">
              {(
                [
                  ["lampe", t("Lampe aus dem Wasserkocher", "Lamp from the kettle")],
                  ["fahrzeug", t("Fahrzeug mit zwei Motoren", "Vehicle with two motors")],
                  ["floss", t("Floß aus Flaschen", "Raft made of bottles")],
                ] as ["lampe" | "fahrzeug" | "floss", string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  disabled={!!running || !ready}
                  className="rounded-[2px] border border-[#1C120C]/14 bg-white px-3 py-2 text-left text-[0.84rem] font-semibold hover:border-[#1C120C]/35 disabled:opacity-40"
                  onClick={() => {
                    if (stats?.count && !window.confirm(t("Den eigenen Aufbau durch das Beispiel ersetzen? (Rückgängig holt ihn zurück.)", "Replace your build with the example? (Undo brings it back.)"))) return;
                    setReport(null);
                    setExploded(false);
                    viewRef.current?.template(k);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {rep && report && (
            <section className={`border-l-2 pl-3 ${report.ok ? "border-[#4E7D45]" : "border-[#B0473B]"}`}>
              <p className={LABEL}>{t("Prüfbericht", "Test report")}</p>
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
          {running && (
            <button type="button" className={BTN} onClick={resetTest}>
              {t("Abbrechen", "Cancel")}
            </button>
          )}

          {stats && (
            <section className="mt-auto border-t border-[#1C120C]/10 pt-3 text-[0.78rem] text-[#1C120C]/65 md:hidden">
              {statLine(stats)}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
