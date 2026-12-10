"use client";

import { useEffect, useMemo, useState } from "react";
import { useRoomT, useRoomTv } from "./room-t";
import { flowOf, lineOf, markKnown, learnWord, resetLine, setFlow, setLine, setSim, simOf, useSituationState } from "@/lib/situation-rooms/store";
import { ACTORS, FLOW_EVENTS, FLOW_METRICS, KINDS, PROCESSES, canDo, evaluateFlow, needOf, startFlow, type Actor, type FlowState, type StepKind } from "@/lib/situation-rooms/workflow";
import { COBOT_STEPS, LINE_EVENTS, LINE_METRICS, STATIONS, evaluateLine, faulted, metricText, stationStatus, type LineState, type StationId, type StationMode, type StationStatus } from "@/lib/situation-rooms/production";
import { ACTIONS, SCENARIOS, act, callDoctor, newsOf, ordersOf, riskOf, scenarioOf, startSim, vitalsOf, type ActionId } from "@/lib/situation-rooms/simulation";
import { TARGET_LANGS, VOCAB, type TargetLang, type VocabKey } from "@/lib/situation-rooms/vocab";
import type { RoomId } from "@/lib/situation-rooms/rooms";

/**
 * Panels der Corporate-Education-Räume (rechts im Objekt-Panel): Workflow-Wand (Büro), Leitstand,
 * Cobot-Inbetriebnahme und Roboterzelle (Smart Factory), Patientensimulation, Telemedizin (SBAR) und
 * Debriefing (Klinik) – dazu der Vokabel-Check, mit dem die Dinge im Raum ihr Fachwort abfragen.
 * Alles steht in der Raumsprache (useRoomT).
 */

const CHIP = "rounded-[2px] px-2.5 py-1.5 text-[0.78rem] font-semibold transition-colors";
const BOX = "mt-5 rounded-[3px] bg-white p-4 ring-1 ring-[#1C120C]/8";
const EYEBROW = "text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80";
const OK = "#4f6a44";
const WARN = "#C65220";

function speak(text: string, lang: TargetLang) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text.replace(/^(der|die|das|el|la|los|las|le|la|les|l’)\s+/i, ""));
  u.lang = TARGET_LANGS.find((l) => l.id === lang)?.speech ?? "en-GB";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

function Gauge({ label, value, ok, text }: { label: string; value: number; ok: boolean; text?: string }) {
  return (
    <li className="list-none">
      <div className="flex items-baseline justify-between gap-2 text-[0.78rem] font-semibold">
        <span className="truncate">{label}</span>
        <span className="shrink-0" style={{ color: ok ? OK : WARN }}>
          {text ?? `${Math.round(value * 100)} %`}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden bg-[#1C120C]/8">
        <div className={`h-full transition-[width] duration-500 ${ok ? "bg-[#6f8a5c]" : "bg-[#F26A21]"}`} style={{ width: `${Math.max(3, Math.min(100, value * 100))}%` }} />
      </div>
    </li>
  );
}

function Seg<T extends string | number>({ items, value, onPick, disabled }: { items: [T, string][]; value: T; onPick: (v: T) => void; disabled?: (v: T) => boolean }) {
  return (
    <div className="flex flex-wrap gap-1">
      {items.map(([v, label]) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => onPick(v)}
          disabled={disabled?.(v)}
          aria-pressed={value === v}
          className={`${CHIP} disabled:cursor-not-allowed disabled:opacity-30 ${value === v ? "bg-[#1C120C] text-white" : "bg-[#1C120C]/6 hover:bg-[#1C120C]/12"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Büro 2035: Workflow-Wand
// ---------------------------------------------------------------------------

export function WorkflowPanel() {
  const t = useRoomT();
  const state = useSituationState();
  const f = flowOf(state);
  const e = evaluateFlow(f);
  const ev = FLOW_EVENTS.find((x) => x.id === f.event) ?? FLOW_EVENTS[0];
  const update = (patch: Partial<FlowState>) => setFlow({ ...f, ...patch });
  const setStep = (i: number, patch: Partial<FlowState["steps"][number]>) => update({ steps: f.steps.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= f.steps.length) return;
    const steps = f.steps.slice();
    [steps[i], steps[j]] = [steps[j], steps[i]];
    update({ steps });
  };
  const failing = FLOW_METRICS.filter((m) => e.scores[m.id] < needOf(m.id, f.event) - 1e-9);
  return (
    <div className={BOX}>
      <p className={EYEBROW}>{t("Ablauf", "Process")}</p>
      <div className="mt-2">
        <Seg items={PROCESSES.map((p) => [p.id, t(p.name.de, p.name.en)])} value={f.process} onPick={(id) => setFlow(startFlow(id, f.event))} />
      </div>
      <p className={`${EYEBROW} mt-4`}>{t("Lage", "Situation")}</p>
      <div className="mt-2">
        <Seg items={FLOW_EVENTS.map((x) => [x.id, t(x.name.de, x.name.en)])} value={f.event} onPick={(event) => update({ event })} />
      </div>
      <p className="mt-2 text-[0.78rem] leading-5 text-[#1C120C]/60">{t(ev.text.de, ev.text.en)}</p>

      <ol className="mt-4 space-y-2.5">
        {f.steps.map((s, i) => {
          const bad = e.invalid.includes(i) || e.flagged.includes(i);
          const tpl = PROCESSES.find((p) => p.id === f.process)?.steps[s.tpl];
          return (
            <li key={s.id} className={`list-none border-l-[3px] bg-[#FBF7F0] p-2.5 ${bad ? "border-[#C0391B]" : "border-[#1C120C]/15"}`}>
              <div className="flex items-center gap-2">
                <span className="w-4 shrink-0 text-[0.8rem] font-bold text-[#1C120C]/40">{i + 1}</span>
                <input
                  type="text"
                  value={s.label}
                  maxLength={48}
                  onChange={(ev2) => setStep(i, { label: ev2.target.value })}
                  placeholder={tpl ? t(tpl.label.de, tpl.label.en) : t("Eigener Schritt", "Your own step")}
                  aria-label={t("Schritt benennen", "Name the step")}
                  className="min-w-0 flex-1 border-b border-[#1C120C]/12 bg-transparent py-0.5 text-[0.86rem] font-semibold outline-none placeholder:text-[#1C120C]/75 focus:border-[#F26A21]"
                />
                <span className="shrink-0 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#1C120C]/45">{t(KINDS[s.kind].de, KINDS[s.kind].en)}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {ACTORS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!canDo(a.id, s.kind)}
                    onClick={() => setStep(i, { actor: a.id as Actor })}
                    aria-pressed={s.actor === a.id}
                    title={canDo(a.id, s.kind) ? undefined : t("Passt nicht zu diesem Schritt", "Doesn’t suit this step")}
                    className={`${CHIP} px-2 py-1 disabled:cursor-not-allowed disabled:opacity-25 ${s.actor === a.id ? "text-white" : "bg-[#1C120C]/6 hover:bg-[#1C120C]/12"}`}
                    style={s.actor === a.id ? { backgroundColor: a.color } : undefined}
                  >
                    {t(a.name.de, a.name.en)}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-1">
                <label className="mr-auto flex cursor-pointer items-center gap-1.5 text-[0.74rem] font-semibold text-[#1C120C]/70">
                  <input type="checkbox" checked={s.check} onChange={(ev2) => setStep(i, { check: ev2.target.checked })} className="h-3.5 w-3.5 accent-[#1C120C]" />
                  {t("Mensch prüft", "Human check")}
                </label>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("Nach oben", "Move up")} className="h-7 w-7 text-[#1C120C]/55 hover:text-[#1C120C] disabled:opacity-25">
                  ↑
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === f.steps.length - 1} aria-label={t("Nach unten", "Move down")} className="h-7 w-7 text-[#1C120C]/55 hover:text-[#1C120C] disabled:opacity-25">
                  ↓
                </button>
                <button type="button" onClick={() => update({ steps: f.steps.filter((_, k) => k !== i) })} aria-label={t("Schritt entfernen", "Remove step")} className="h-7 w-7 text-[#C65220] hover:text-[#8F3A1F]">
                  ×
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {f.steps.length < 8 && (
        <>
          <p className="mt-3 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#1C120C]/45">{t("Schritt hinzufügen", "Add a step")}</p>
          <div className="mt-1.5 grid grid-cols-3 gap-1">
            {(Object.keys(KINDS) as StepKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => update({ steps: [...f.steps, { id: `s${Date.now().toString(36)}`, kind: k, label: "", tpl: -1, actor: "mensch", check: false }] })}
                className={`${CHIP} truncate bg-[#1C120C]/6 text-left hover:bg-[#1C120C]/12`}
              >
                + {t(KINDS[k].de, KINDS[k].en)}
              </button>
            ))}
          </div>
        </>
      )}

      <p className={`${EYEBROW} mt-5`}>{t("Anzeigen", "Gauges")}</p>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
        {FLOW_METRICS.map((m) => (
          <Gauge key={m.id} label={t(m.name.de, m.name.en)} value={e.scores[m.id]} ok={e.scores[m.id] >= needOf(m.id, f.event) - 1e-9} />
        ))}
      </ul>
      <p className={`mt-3 px-3 py-2 text-[0.84rem] font-semibold leading-snug ${e.works ? "bg-[#6f8a5c]/14 text-[#3f5a3a]" : "bg-[#F26A21]/10 text-[#8F3A1F]"}`}>
        {e.works
          ? t("Der Ablauf trägt – in dieser Lage.", "The workflow holds – in this situation.")
          : e.invalid.length
            ? t("Ein Schritt passt nicht zu seinem Akteur (rot markiert).", "A step doesn’t suit its actor (marked red).")
            : `${t("Noch nicht", "Not yet")}: ${failing.map((m) => t(m.name.de, m.name.en)).join(", ")}${e.flagged.length ? ` · ${t("rot markierte Schritte scheitern in dieser Lage", "steps marked red fail in this situation")}` : ""}`}
      </p>
      <button type="button" onClick={() => setFlow(startFlow(f.process, f.event))} className="mt-3 text-[0.75rem] font-semibold text-[#1C120C]/50 underline-offset-2 hover:underline">
        {t("Zurück zum Ablauf von heute", "Back to today’s workflow")}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Smart Factory
// ---------------------------------------------------------------------------

const ST_COLOR: Record<StationStatus, string> = { laeuft: "#4f6a44", steht: "#6b7378", wartung: "#a4741c", stoerung: "#b3311f", langsam: "#a4741c" };
function stName(st: StationStatus, t: (de: string, en: string) => string) {
  return st === "laeuft" ? t("läuft", "running") : st === "steht" ? t("steht", "stopped") : st === "wartung" ? t("Wartung", "maintenance") : st === "stoerung" ? t("Störung", "fault") : t("gedrosselt", "throttled");
}

/** Lage wechseln: Merker der Lage zurücksetzen */
function eventPatch(event: LineState["event"], line: LineState): Partial<LineState> {
  return { event, fixed: false, called: false, reordered: false, modes: { ...line.modes, roboter: line.modes.roboter === "wartung" ? "auto" : line.modes.roboter } };
}

export function LinePanel({ onSay }: { onSay: (text: string) => void }) {
  const t = useRoomT();
  const state = useSituationState();
  const line = lineOf(state);
  const e = evaluateLine(line);
  const ev = LINE_EVENTS.find((x) => x.id === line.event) ?? LINE_EVENTS[0];
  const setMode = (id: StationId, m: StationMode) => {
    const patch: Partial<LineState> = { modes: { ...line.modes, [id]: m } };
    if (id === "roboter" && m === "wartung" && line.called && line.event === "stoerung") patch.fixed = true;
    setLine(patch);
  };
  const failing = LINE_METRICS.filter((m) => !e.ok[m.id]);
  return (
    <div className={BOX}>
      <p className={EYEBROW}>{t("Lage", "Situation")}</p>
      <div className="mt-2">
        <Seg items={LINE_EVENTS.map((x) => [x.id, t(x.name.de, x.name.en)])} value={line.event} onPick={(event) => setLine(eventPatch(event, line))} />
      </div>
      <p className="mt-2 text-[0.78rem] leading-5 text-[#1C120C]/60">{t(ev.text.de, ev.text.en)}</p>
      {faulted(line) && (
        <button type="button" onClick={() => (line.modes.roboter === "wartung" ? (setLine({ fixed: true, called: true }), onSay(t("Die Instandhaltung ist da: Achse 4 gekühlt, Lüfter getauscht. Jetzt wieder anfahren.", "Maintenance is here: axis 4 cooled, fan replaced. Now restart the cell."))) : (setLine({ called: true }), onSay(t("Erst die Zelle in Wartung schalten – sonst darf niemand hinein.", "Switch the cell to maintenance first – otherwise nobody may go in."))))} className={`${CHIP} mt-2 w-full bg-[#b3311f] text-white hover:bg-[#8f2618]`}>
          {t("Instandhaltung rufen", "Call maintenance")}
        </button>
      )}
      {line.event === "engpass" && !line.reordered && (
        <button type="button" onClick={() => (setLine({ reordered: true }), onSay(t("Material ist bestellt – das Lager läuft wieder voll.", "Material ordered – the store is filling up again.")))} className={`${CHIP} mt-2 w-full bg-[#a4741c] text-white hover:bg-[#87600f]`}>
          {t("Material nachbestellen", "Reorder material")}
        </button>
      )}

      <p className={`${EYEBROW} mt-4`}>{t("Stationen", "Stations")}</p>
      <ul className="mt-2 space-y-1.5">
        {STATIONS.map((s, i) => {
          const st = stationStatus(line, s.id);
          return (
            <li key={s.id} className="flex list-none items-center gap-2 bg-[#FBF7F0] px-2 py-1.5">
              <span className="h-2.5 w-2.5 shrink-0" style={{ backgroundColor: ST_COLOR[st] }} />
              <span className="min-w-0 flex-1 truncate text-[0.8rem] font-semibold">
                {i + 1} · {t(s.name.de, s.name.en)}
              </span>
              <span className="w-[4.6rem] shrink-0 truncate text-right text-[0.68rem] font-semibold" style={{ color: ST_COLOR[st] }}>
                {stName(st, t)}
              </span>
              <select
                value={line.modes[s.id]}
                onChange={(ev2) => setMode(s.id, ev2.target.value as StationMode)}
                aria-label={t(s.name.de, s.name.en)}
                className="shrink-0 border border-[#1C120C]/12 bg-white px-1 py-0.5 text-[0.72rem] font-semibold outline-none focus:border-[#F26A21]"
              >
                <option value="auto">{t("Auto", "Auto")}</option>
                <option value="aus">{t("Aus", "Off")}</option>
                <option value="wartung">{t("Wartung", "Maint.")}</option>
              </select>
            </li>
          );
        })}
      </ul>
      {!(line.cobot.length === COBOT_STEPS.length) && <p className="mt-2 text-[0.76rem] leading-5 text-[#8F3A1F]">{t("Die Cobot-Zelle ist noch nicht in Betrieb – nimm sie an ihrem Tablet in Betrieb.", "The cobot cell isn’t running yet – start it up at its tablet.")}</p>}

      <div className="mt-4 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-[0.78rem] font-semibold">
        <span>{t("Takt", "Speed")}</span>
        <Seg items={[[1, t("langsam", "slow")], [2, t("normal", "normal")], [3, t("schnell", "fast")]]} value={line.speed} onPick={(speed) => setLine({ speed: speed as 1 | 2 | 3 })} />
        <span>{t("Prüfung", "Inspection")}</span>
        <Seg items={[["stichprobe", t("Stichprobe", "Sampling")], ["voll", t("100 % KI", "100% AI")]]} value={line.inspect} onPick={(inspect) => setLine({ inspect })} />
        <span>{t("Energie", "Energy")}</span>
        <Seg items={[["eco", "Eco"], ["normal", t("Normal", "Normal")], ["boost", "Boost"]]} value={line.energy} onPick={(energy) => setLine({ energy })} />
        <span>{t("Fahrzeuge", "AGVs")}</span>
        <Seg items={[1, 2, 3, 4].map((n) => [n, String(n)] as [number, string])} value={line.agv} onPick={(agv) => setLine({ agv })} />
        <span>{t("Personal", "Staff")}</span>
        <Seg items={[1, 2, 3, 4, 5, 6].map((n) => [n, String(n)] as [number, string])} value={line.staff} onPick={(staff) => setLine({ staff })} />
      </div>

      <p className={`${EYEBROW} mt-5`}>{t("Kennzahlen", "KPIs")}</p>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
        {LINE_METRICS.map((m) => (
          <Gauge key={m.id} label={t(m.name.de, m.name.en)} value={e.scores[m.id] / 1.2} ok={e.ok[m.id]} text={metricText(m.id, e, t)} />
        ))}
      </ul>
      <p className={`mt-3 px-3 py-2 text-[0.84rem] font-semibold leading-snug ${e.works ? "bg-[#6f8a5c]/14 text-[#3f5a3a]" : "bg-[#F26A21]/10 text-[#8F3A1F]"}`}>
        {e.works ? t("Die Linie läuft im grünen Bereich.", "The line is running in the green.") : `${t("Noch nicht", "Not yet")}: ${failing.map((m) => t(m.name.de, m.name.en)).join(", ")}`}
      </p>
      <button type="button" onClick={() => resetLine()} className="mt-3 text-[0.75rem] font-semibold text-[#1C120C]/50 underline-offset-2 hover:underline">
        {t("Schicht neu beginnen", "Restart the shift")}
      </button>
    </div>
  );
}

/** Cobot-Zelle in Betrieb nehmen: Schritte in der richtigen Reihenfolge anklicken */
export function CobotPanel({ onSay }: { onSay: (text: string) => void }) {
  const t = useRoomT();
  const state = useSituationState();
  const line = lineOf(state);
  const [err, setErr] = useState<string | null>(null);
  const order = useMemo(() => {
    const a = COBOT_STEPS.slice();
    // feste Mischung (gleich bei jedem Öffnen)
    return [a[3], a[0], a[5], a[2], a[4], a[1]];
  }, []);
  const done = line.cobot;
  const next = COBOT_STEPS[done.length];
  const click = (id: string) => {
    if (done.includes(id) || !next) return;
    if (id !== next.id) {
      setErr(t("Halt – das kommt noch nicht dran. Was muss vorher passieren?", "Stop – not yet. What has to happen first?"));
      return;
    }
    setErr(null);
    const last = done.length + 1 === COBOT_STEPS.length;
    setLine({ cobot: [...done, id], ...(last ? { modes: { ...line.modes, cobot: "auto" as StationMode } } : {}) });
    if (last) onSay(t("Die Cobot-Zelle läuft! Jetzt die Arbeitsanweisung schreiben.", "The cobot cell is running! Now write the work instruction."));
  };
  return (
    <div className={BOX}>
      <p className={EYEBROW}>{t("Inbetriebnahme", "Start-up")}</p>
      <p className="mt-2 text-[0.8rem] leading-5 text-[#1C120C]/65">{t("Tippe die Schritte in der richtigen Reihenfolge an. Das Tablet an der Zelle zeigt mit.", "Tap the steps in the right order. The tablet at the cell follows along.")}</p>
      <ol className="mt-3 space-y-1">
        {done.map((id, i) => {
          const s = COBOT_STEPS.find((x) => x.id === id)!;
          return (
            <li key={id} className="flex list-none items-center gap-2 bg-[#6f8a5c]/12 px-2.5 py-1.5 text-[0.82rem] font-semibold text-[#3f5a3a]">
              <span className="w-4">{i + 1}</span>
              {t(s.label.de, s.label.en)}
            </li>
          );
        })}
      </ol>
      {next ? (
        <div className="mt-3 grid gap-1.5">
          {order
            .filter((s) => !done.includes(s.id))
            .map((s) => (
              <button key={s.id} type="button" onClick={() => click(s.id)} className={`${CHIP} bg-[#1C120C]/6 py-2 text-left hover:bg-[#1C120C]/12`}>
                {t(s.label.de, s.label.en)}
              </button>
            ))}
        </div>
      ) : (
        <p className="mt-3 bg-[#6f8a5c]/14 px-3 py-2 text-[0.84rem] font-semibold text-[#3f5a3a]">{t("Zelle läuft – Zyklus 24 Sekunden.", "Cell running – 24-second cycle.")}</p>
      )}
      {err && <p className="mt-2 text-[0.8rem] font-semibold text-[#8F3A1F]">{err}</p>}
      <button type="button" onClick={() => (setErr(null), setLine({ cobot: [], modes: { ...line.modes, cobot: "aus" } }))} className="mt-3 text-[0.75rem] font-semibold text-[#1C120C]/50 underline-offset-2 hover:underline">
        {t("Zelle abschalten und neu beginnen", "Shut the cell down and start again")}
      </button>
    </div>
  );
}

/** Roboterzelle: Störung erkennen, sichern, melden, wieder anfahren */
export function RobotPanel({ onSay }: { onSay: (text: string) => void }) {
  const t = useRoomT();
  const state = useSituationState();
  const line = lineOf(state);
  const st = stationStatus(line, "roboter");
  const steps = [
    { id: "wartung", label: t("Zelle in Wartung schalten", "Switch the cell to maintenance"), done: line.modes.roboter === "wartung" || line.fixed },
    { id: "rufen", label: t("Instandhaltung rufen", "Call maintenance"), done: line.fixed },
    { id: "anfahren", label: t("Wieder anfahren", "Restart"), done: line.fixed && line.modes.roboter === "auto" },
  ];
  const run = (id: string) => {
    if (id === "wartung") setLine({ modes: { ...line.modes, roboter: "wartung" }, ...(line.called ? { fixed: true } : {}) });
    if (id === "rufen") {
      if (line.modes.roboter !== "wartung") {
        setLine({ called: true });
        onSay(t("Erst die Zelle in Wartung schalten – sonst darf niemand hinein.", "Switch the cell to maintenance first – otherwise nobody may go in."));
      } else {
        setLine({ called: true, fixed: true });
        onSay(t("Die Instandhaltung ist da: Achse 4 gekühlt, Lüfter getauscht. Jetzt wieder anfahren.", "Maintenance is here: axis 4 cooled, fan replaced. Now restart the cell."));
      }
    }
    if (id === "anfahren") {
      if (!line.fixed) return onSay(t("Die Ursache ist noch nicht behoben.", "The cause hasn’t been fixed yet."));
      setLine({ modes: { ...line.modes, roboter: "auto" } });
      onSay(t("Zelle läuft wieder. Jetzt die Störmeldung schreiben!", "The cell is running again. Now write the fault report!"));
    }
  };
  return (
    <div className={BOX}>
      <div className="flex items-center justify-between gap-3">
        <p className={EYEBROW}>{t("Status", "Status")}</p>
        <span className="px-2 py-0.5 text-[0.72rem] font-bold text-white" style={{ backgroundColor: ST_COLOR[st] }}>
          {stName(st, t)}
        </span>
      </div>
      {line.event !== "stoerung" ? (
        <>
          <p className="mt-2 text-[0.82rem] leading-5 text-[#1C120C]/70">{t("Die Zelle schweißt im Takt. Übe den Ernstfall: Löse eine Störung aus.", "The cell is welding in rhythm. Practise the emergency: trigger a fault.")}</p>
          <button type="button" onClick={() => setLine(eventPatch("stoerung", line))} className={`${CHIP} mt-3 w-full bg-[#b3311f] text-white hover:bg-[#8f2618]`}>
            {t("Störung auslösen", "Trigger a fault")}
          </button>
        </>
      ) : (
        <>
          <div className="mt-2 border-l-[3px] border-[#b3311f] bg-[#b3311f]/8 px-3 py-2 text-[0.82rem] leading-5">
            <p className="font-bold text-[#8f2618]">E-417 · {t("Achse 4 · Übertemperatur 92 °C", "Axis 4 · overtemperature 92 °C")}</p>
            <p className="text-[#1C120C]/70">{t("Seit 06:12 · Linie 2 · Roboterzelle 2", "Since 06:12 · line 2 · robot cell 2")}</p>
          </div>
          <ol className="mt-3 space-y-1.5">
            {steps.map((s, i) => (
              <li key={s.id} className="list-none">
                <button type="button" onClick={() => run(s.id)} disabled={s.done} className={`${CHIP} flex w-full items-center gap-2 py-2 text-left ${s.done ? "bg-[#6f8a5c]/14 text-[#3f5a3a]" : "bg-[#1C120C]/6 hover:bg-[#1C120C]/12"}`}>
                  <span className="w-4">{s.done ? "✓" : i + 1}</span>
                  {s.label}
                </button>
              </li>
            ))}
          </ol>
          <p className={`${EYEBROW} mt-4`}>{t("Für die Störmeldung", "For the fault report")}</p>
          <ul className="mt-1.5 space-y-0.5 text-[0.8rem] leading-5 text-[#1C120C]/70">
            {[t("Was ist passiert?", "What happened?"), t("Wo genau?", "Where exactly?"), t("Seit wann?", "Since when?"), t("Was hast du schon getan?", "What have you already done?"), t("Was brauchst du?", "What do you need?")].map((q) => (
              <li key={q} className="list-none">— {q}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Gesundheitsstation: Simulation, Telemedizin, Debriefing
// ---------------------------------------------------------------------------

const GROUPS: { id: (typeof ACTIONS)[number]["group"]; de: string; en: string }[] = [
  { id: "K", de: "Kontakt und Überwachung", en: "Contact and monitoring" },
  { id: "A", de: "A – Atemwege", en: "A – Airway" },
  { id: "B", de: "B – Atmung", en: "B – Breathing" },
  { id: "C", de: "C – Kreislauf", en: "C – Circulation" },
  { id: "D", de: "D – Bewusstsein", en: "D – Disability" },
  { id: "E", de: "E – Untersuchung", en: "E – Exposure" },
  { id: "Ä", de: "Ärztliche Anordnung", en: "Doctor’s orders" },
];

function VitalTile({ label, value, unit, color }: { label: string; value: string; unit?: string; color: string }) {
  return (
    <div className="bg-[#0b100e] px-2.5 py-2">
      <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em]" style={{ color }}>
        {label}
      </p>
      <p className={`mt-0.5 truncate font-mono font-bold leading-none ${value.length > 6 ? "text-[0.95rem]" : "text-[1.35rem]"}`} style={{ color }}>
        {value}
        {unit && <span className="ml-1 text-[0.62rem] font-semibold opacity-70">{unit}</span>}
      </p>
    </div>
  );
}

export function SimPanel({ onSay }: { onSay: (text: string) => void }) {
  const t = useRoomT();
  const tv = useRoomTv();
  const state = useSituationState();
  const sim = simOf(state);
  const [last, setLast] = useState<string | null>(null);
  if (!sim)
    return (
      <div className={BOX}>
        <p className={EYEBROW}>{t("Szenario wählen", "Choose a scenario")}</p>
        <ul className="mt-2 space-y-2">
          {SCENARIOS.map((sc) => (
            <li key={sc.id} className="list-none">
              <button type="button" onClick={() => (setSim(startSim(sc.id)), onSay(t("Die Simulation läuft. Beginne mit dem, was du immer zuerst tust.", "The simulation is running. Start with what you always do first.")))} className="w-full bg-[#FBF7F0] p-3 text-left ring-1 ring-[#1C120C]/8 transition hover:ring-[#F26A21]">
                <span className="block text-[0.9rem] font-semibold">{t(sc.name.de, sc.name.en)}</span>
                <span className="mt-0.5 block text-[0.78rem] font-semibold text-[#C65220]">
                  {sc.patient}, {sc.age}
                </span>
                <span className="mt-1 block text-[0.78rem] leading-5 text-[#1C120C]/65">{t(sc.story.de, sc.story.en)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  const sc = scenarioOf(sim.scenario);
  const v = vitalsOf(sim);
  const n = newsOf(sim);
  const risk = riskOf(n.score, n.red);
  const on = sim.done.includes("monitor");
  const riskCol = ["#4f6a44", "#a4741c", "#c2622a", "#b3311f"][risk.level];
  const running = sim.status === "laeuft" || sim.status === "stabil";
  const doIt = (id: ActionId) => {
    const r = act(sim, id, t);
    if (r.state !== sim) setSim(r.state);
    if (r.say) onSay(t(r.say.de, r.say.en));
    setLast(r.finding ?? (r.say ? t(r.say.de, r.say.en) : null));
  };
  return (
    <div className={BOX}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={EYEBROW}>{t(sc.name.de, sc.name.en)}</p>
          <p className="mt-1 text-[0.95rem] font-semibold">
            {sc.patient}, {sc.age}
          </p>
        </div>
        <span className="shrink-0 px-2 py-0.5 text-[0.72rem] font-bold text-white" style={{ backgroundColor: sim.status === "stabil" ? "#4f6a44" : sim.status === "kritisch" ? "#b3311f" : "#1C120C" }}>
          {sim.status === "stabil" ? t("stabil", "stable") : sim.status === "kritisch" ? t("kritisch", "critical") : tv("Minute {min}", "Minute {min}", { min: sim.min })}
        </span>
      </div>
      <p className="mt-1.5 text-[0.78rem] leading-5 text-[#1C120C]/65">{t(sc.story.de, sc.story.en)}</p>

      <div className="mt-3 grid grid-cols-3 gap-1">
        <VitalTile label={t("HF", "HR")} value={on ? String(v.hr) : "–"} unit="/min" color="#57e07b" />
        <VitalTile label="SpO₂" value={on ? String(v.spo2) : "–"} unit="%" color="#58d3e8" />
        <VitalTile label={t("RR", "BP")} value={on ? `${v.sys}/${v.dia}` : "–"} color="#f0f0f0" />
        <VitalTile label={t("AF", "RR")} value={on ? String(v.rr) : "–"} unit="/min" color="#e8d558" />
        <VitalTile label={t("Temp", "Temp")} value={sim.done.includes("temp") ? v.temp.toFixed(1).replace(".", t(",", ".")) : "–"} unit="°C" color="#f0a0c8" />
        <VitalTile label={t("Bewusstsein", "Conscious")} value={v.avpu === "A" ? t("wach", "alert") : v.avpu === "C" ? t("verwirrt", "confused") : v.avpu === "V" ? t("schläfrig", "drowsy") : t("kaum", "barely")} color="#f0f0f0" />
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 px-2.5 py-2 text-white" style={{ backgroundColor: on ? riskCol : "#6b7378" }}>
        <span className="text-[0.86rem] font-bold">NEWS2 {on ? n.score : "–"}</span>
        <span className="text-right text-[0.74rem] font-semibold">{on ? t(risk.label.de, risk.label.en) : t("Monitoring anschließen", "Attach monitoring")}</span>
      </div>
      {sim.done.includes("bz") && <p className="mt-1 text-[0.76rem] font-semibold text-[#1C120C]/65">{tv("Blutzucker {mg} mg/dl", "Blood glucose {mg} mg/dl", { mg: v.bz })}</p>}
      {last && <p className="mt-2 border-l-[3px] border-[#F26A21] bg-[#F26A21]/8 px-3 py-2 text-[0.82rem] leading-5">{last}</p>}

      <div className="mt-3 space-y-2.5">
        {GROUPS.map((g) => {
          const acts = ACTIONS.filter((a) => a.group === g.id);
          return (
            <div key={g.id}>
              <p className="text-[0.66rem] font-bold uppercase tracking-[0.14em] text-[#1C120C]/45">{t(g.de, g.en)}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {acts.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!running}
                    onClick={() => doIt(a.id)}
                    className={`${CHIP} px-2 py-1 disabled:opacity-35 ${sim.done.includes(a.id) ? "bg-[#6f8a5c]/16 text-[#3f5a3a]" : a.order && !sim.order ? "bg-[#1C120C]/4 text-[#1C120C]/55 hover:bg-[#1C120C]/10" : "bg-[#1C120C]/6 hover:bg-[#1C120C]/12"}`}
                    title={a.order && !sim.order ? t("Braucht eine ärztliche Anordnung (SBAR)", "Needs a doctor’s order (SBAR)") : undefined}
                  >
                    {t(a.label.de, a.label.en)}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={() => (setLast(null), setSim(startSim(sim.scenario)))} className="text-[0.75rem] font-semibold text-[#1C120C]/50 underline-offset-2 hover:underline">
          {t("Szenario neu starten", "Restart the scenario")}
        </button>
        <button type="button" onClick={() => (setLast(null), setSim(null))} className="text-[0.75rem] font-semibold text-[#1C120C]/50 underline-offset-2 hover:underline">
          {t("Anderes Szenario", "Another scenario")}
        </button>
      </div>
    </div>
  );
}

export function TelePanel({ onSay }: { onSay: (text: string) => void }) {
  const t = useRoomT();
  const state = useSituationState();
  const sim = simOf(state);
  const [local, setLocal] = useState({ s: "", b: "", a: "", r: "" });
  const sbar = sim?.sbar ?? local;
  const put = (k: keyof typeof sbar, val: string) => (sim ? setSim({ ...sim, sbar: { ...sim.sbar, [k]: val } }) : setLocal({ ...local, [k]: val }));
  const fields: [keyof typeof sbar, string, string][] = [
    ["s", t("S – Situation", "S – Situation"), t("Hier ist …, Station … Ich rufe an wegen …", "This is …, ward … I’m calling about …")],
    ["b", t("B – Hintergrund", "B – Background"), t("Frau/Herr …, … Jahre, seit … bei uns, weil …", "Mrs/Mr …, aged …, with us since … because …")],
    ["a", t("A – Einschätzung", "A – Assessment"), t("Ich denke, …, weil der NEWS2 bei … liegt.", "I think …, because the NEWS2 is …")],
    ["r", t("R – Empfehlung", "R – Recommendation"), t("Ich bitte Sie, … Bis wann …?", "I would like you to … By when …?")],
  ];
  const ready = fields.every(([k]) => sbar[k].trim().length >= 3);
  return (
    <div className={BOX}>
      <p className={EYEBROW}>SBAR</p>
      {!sim && <p className="mt-2 text-[0.8rem] leading-5 text-[#8F3A1F]">{t("Starte zuerst am Patientenmonitor ein Szenario – dann weißt du, worüber du sprichst.", "Start a scenario at the patient monitor first – then you know what you’re talking about.")}</p>}
      <div className="mt-2 space-y-2.5">
        {fields.map(([k, label, ph]) => (
          <label key={k} className="block">
            <span className="text-[0.74rem] font-bold text-[#1C120C]/70">{label}</span>
            <textarea value={sbar[k]} onChange={(e) => put(k, e.target.value)} placeholder={ph} rows={2} className="mt-1 w-full resize-none border border-[#1C120C]/12 bg-[#FBF7F0] px-2.5 py-1.5 text-[0.84rem] leading-5 outline-none placeholder:text-[#1C120C]/40 focus:border-[#F26A21]" />
          </label>
        ))}
      </div>
      {sim?.order ? (
        <div className="mt-3 border-l-[3px] border-[#4f6a44] bg-[#6f8a5c]/12 px-3 py-2 text-[0.82rem] leading-5">
          <p className="font-bold text-[#3f5a3a]">{t("Anordnung von Dr. Brandt", "Orders from Dr Brandt")}</p>
          <p className="mt-0.5">{t(ordersOf(sim.scenario).de, ordersOf(sim.scenario).en)}</p>
        </div>
      ) : (
        <button
          type="button"
          disabled={!sim || !ready || (sim.status !== "laeuft" && sim.status !== "stabil")}
          onClick={() => sim && (setSim(callDoctor(sim, t)), onSay(t("Klare Übergabe! Die Anordnungen stehen jetzt auf dem Bildschirm.", "Clear handover! The orders are on the screen now.")))}
          className={`${CHIP} mt-3 w-full bg-[#1C120C] py-2 text-white hover:bg-[#3A2216] disabled:opacity-35`}
        >
          {t("Übergabe senden", "Send handover")}
        </button>
      )}
    </div>
  );
}

export function DebriefPanel() {
  const t = useRoomT();
  const tv = useRoomTv();
  const state = useSituationState();
  const sim = simOf(state);
  if (!sim || sim.log.length < 2)
    return (
      <div className={BOX}>
        <p className="text-[0.84rem] leading-5 text-[#1C120C]/70">{t("Noch keine Simulation. Starte am Patientenmonitor ein Szenario – danach steht hier die Zeitleiste.", "No simulation yet. Start a scenario at the patient monitor – the timeline will appear here afterwards.")}</p>
      </div>
    );
  const sc = scenarioOf(sim.scenario);
  const first = sim.log[0].news;
  const lastNews = sim.log[sim.log.length - 1].news;
  return (
    <div className={BOX}>
      <p className={EYEBROW}>{t("Ergebnis", "Outcome")}</p>
      <p className="mt-1.5 text-[0.88rem] font-semibold leading-snug">
        {sim.status === "stabil" ? t("Stabilisiert", "Stabilised") : sim.status === "kritisch" ? t("Kritisch – Notfallteam", "Critical – emergency team") : t("Läuft noch", "Still running")}
        <span className="ml-2 font-normal text-[#1C120C]/60">{tv("{min} Minuten · NEWS2 {a} → {b}", "{min} minutes · NEWS2 {a} → {b}", { min: sim.min, a: first, b: lastNews })}</span>
      </p>
      <p className={`${EYEBROW} mt-4`}>{t("Was Teams hier tun", "What teams do here")}</p>
      <ul className="mt-1.5 space-y-1">
        {sc.key.map((k) => {
          const a = ACTIONS.find((x) => x.id === k)!;
          const at = sim.log.find((l) => l.action === k);
          return (
            <li key={k} className={`flex list-none items-center justify-between gap-2 px-2.5 py-1.5 text-[0.8rem] font-semibold ${at ? "bg-[#6f8a5c]/12 text-[#3f5a3a]" : "bg-[#F26A21]/8 text-[#8F3A1F]"}`}>
              <span>
                {at ? "✓" : "–"} {t(a.label.de, a.label.en)}
              </span>
              {at && <span className="shrink-0 font-mono text-[0.72rem]">{tv("Min {min}", "Min {min}", { min: at.min })}</span>}
            </li>
          );
        })}
      </ul>
      <p className={`${EYEBROW} mt-4`}>{t("Zeitleiste", "Timeline")}</p>
      <ol className="mt-1.5 max-h-56 space-y-1 overflow-y-auto pr-1">
        {sim.log.map((l, i) => (
          <li key={i} className="grid list-none grid-cols-[3.2rem_1fr] gap-2 text-[0.76rem] leading-5">
            <span className="font-mono font-semibold text-[#C65220]">{tv("Min {min}", "Min {min}", { min: l.min })}</span>
            <span className="text-[#1C120C]/75">{l.note}</span>
          </li>
        ))}
      </ol>
      <p className={`${EYEBROW} mt-4`}>{t("Fragen fürs Debriefing", "Debriefing questions")}</p>
      <ul className="mt-1.5 space-y-0.5 text-[0.8rem] leading-5 text-[#1C120C]/70">
        {[t("Was ist passiert?", "What happened?"), t("Was lief gut – und warum?", "What went well – and why?"), t("Was würdest du beim nächsten Mal anders machen?", "What would you do differently next time?"), t("Was nimmt dein Team mit?", "What does your team take away?")].map((q) => (
          <li key={q} className="list-none">— {q}</li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Vokabel-Check: Was ist das?
// ---------------------------------------------------------------------------

export function VocabQuiz({ k, x, y, seed, pool, lang, roomId, onClose }: { k: VocabKey; x: number; y: number; seed: number; pool: VocabKey[]; lang: TargetLang; roomId: RoomId; onClose: () => void }) {
  const t = useRoomT();
  const [pick, setPick] = useState<VocabKey | null>(null);
  const options = useMemo(() => {
    const right = VOCAB[k][lang];
    const others = pool.filter((p) => p !== k && VOCAB[p][lang] !== right);
    // zwei andere Wörter aus dem Raum, Reihenfolge gemischt (fest je Frage)
    let h = seed * 7919 + [...k].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
    const rnd = (n: number) => {
      h = (h * 16807 + 12345) % 2147483647;
      return Math.abs(h) % n;
    };
    const out: VocabKey[] = [k];
    while (out.length < 3 && others.length) out.push(others.splice(rnd(others.length), 1)[0]);
    for (let i = out.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }, [k, lang, pool, seed]);
  useEffect(() => {
    if (pick !== k) return;
    const id = window.setTimeout(onClose, 1800);
    return () => window.clearTimeout(id);
  }, [pick, k, onClose]);
  const answer = (o: VocabKey) => {
    if (pick) return;
    setPick(o);
    learnWord(k, lang, roomId);
    if (o === k) markKnown(roomId, lang, k);
    speak(VOCAB[k][lang], lang);
  };
  const left = typeof window === "undefined" ? x : Math.max(8, Math.min(x - 120, window.innerWidth - 268));
  const top = typeof window === "undefined" ? y : Math.max(68, Math.min(y - 40, window.innerHeight - 230));
  return (
    <div data-sr-hud className="absolute z-20 w-[16.5rem] bg-[#FFFBF6] p-3 shadow-[0_10px_30px_rgba(60,30,15,0.22)] ring-1 ring-[#1C120C]/10" style={{ left, top }}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-[#C65220]">{t("Vokabel-Check", "Vocab check")}</p>
        <button type="button" onClick={onClose} aria-label={t("Schließen", "Close")} className="-mr-1 h-7 w-7 text-lg leading-none text-[#1C120C]/45 hover:text-[#1C120C]">
          ×
        </button>
      </div>
      <p className="mt-1 text-[0.95rem] font-semibold">{t("Wie heißt das?", "What’s this called?")}</p>
      <div className="mt-2 grid gap-1">
        {options.map((o) => {
          const right = o === k;
          const chosen = pick === o;
          const cls = !pick ? "bg-[#1C120C]/6 hover:bg-[#1C120C]/12" : right ? "bg-[#6f8a5c] text-white" : chosen ? "bg-[#b3311f] text-white" : "bg-[#1C120C]/4 text-[#1C120C]/45";
          return (
            <button key={o} type="button" onClick={() => answer(o)} className={`px-3 py-2 text-left text-[0.9rem] font-semibold transition-colors ${cls}`}>
              {VOCAB[o][lang]}
            </button>
          );
        })}
      </div>
      {pick && <p className="mt-2 text-[0.8rem] font-semibold" style={{ color: pick === k ? OK : "#8f2618" }}>{pick === k ? t("Richtig!", "Correct!") : t("Fast – merk dir das grüne Wort.", "Almost – remember the green word.")}</p>}
    </div>
  );
}
