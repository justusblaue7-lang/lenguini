import * as THREE from "three";
import { canvasTex, rng, wrapLines, HAND, INK, ORANGE, SANS, SERIF, type Draw } from "./textures";
import { ACTORS, FLOW_EVENTS, FLOW_METRICS, KINDS, PROCESSES, evaluateFlow, needOf, stepLabel, type FlowState } from "../workflow";
import { COBOT_STEPS, LINE_EVENTS, LINE_METRICS, STATIONS, evaluateLine, faulted, metricText, stationStatus, type LineState, type StationStatus } from "../production";
import { ACTIONS, newsOf, ordersOf, riskOf, scenarioOf, vitalsOf, type SimState } from "../simulation";

/**
 * Bildschirme und Aushänge der Corporate-Education-Räume, als Leinwand gezeichnet. Was vom Stand
 * abhängt (Workflow-Wand, digitaler Zwilling, Patientenmonitor …), zeichnet `liveTex` neu, sobald
 * sich der Stand ändert – der Raum ruft dann `ctx.invalidate()`.
 */
export type T = (de: string, en: string) => string;

/** Textur, die sich neu zeichnen lässt (gleiches Format, gleiche Maße) */
export function liveTex(w: number, h: number, draw: Draw) {
  const tex = canvasTex(w, h, draw, { wrap: false });
  const c = tex.image as HTMLCanvasElement;
  const redraw = (d: Draw = draw) => {
    const g = c.getContext("2d")!;
    g.setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
    g.clearRect(0, 0, w, h);
    d(g, w, h);
    tex.needsUpdate = true;
  };
  return { tex, redraw };
}

export const UI = {
  bg: "#10161a",
  panel: "#1a2428",
  panel2: "#222e33",
  line: "rgba(238,242,240,0.14)",
  text: "#eef2f0",
  dim: "rgba(238,242,240,0.62)",
  ok: "#79a97d",
  warn: "#e0a347",
  bad: "#e0634a",
  off: "#59646a",
  petrol: "#3f8f94",
  orange: ORANGE,
};

function font(size: number, weight = 600, family = SANS) {
  return `${weight} ${Math.round(size)}px ${family}`;
}

/** Text in eine Breite zwingen (Schrift wird kleiner) */
function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, weight = 600, color: string = UI.text, family = SANS) {
  let s = size;
  g.font = font(s, weight, family);
  while (g.measureText(text).width > maxW && s > 10) g.font = font((s -= 1), weight, family);
  g.fillStyle = color;
  g.fillText(text, x, y);
  return s;
}

function lines(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, lh: number, color: string, weight = 500, max = 4, family = SANS) {
  g.font = font(size, weight, family);
  g.fillStyle = color;
  const ls = wrapLines(g, text, maxW).slice(0, max);
  ls.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return y + ls.length * lh;
}

function bar(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, v: number, color: string, back = "rgba(238,242,240,0.12)") {
  g.fillStyle = back;
  g.fillRect(x, y, w, h);
  g.fillStyle = color;
  g.fillRect(x, y, Math.max(0, Math.min(1, v)) * w, h);
}

function arrow(g: CanvasRenderingContext2D, x0: number, y: number, x1: number, color: string, wdt = 4) {
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = wdt;
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1 - 14, y);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y);
  g.lineTo(x1 - 16, y - 9);
  g.lineTo(x1 - 16, y + 9);
  g.closePath();
  g.fill();
}

function header(g: CanvasRenderingContext2D, w: number, title: string, sub: string, k = 1) {
  g.fillStyle = UI.orange;
  g.fillRect(56 * k, 52 * k, 70 * k, 8 * k);
  fitText(g, title, 56 * k, 120 * k, w * 0.62, 54 * k, 700);
  g.textAlign = "right";
  fitText(g, sub, w - 56 * k, 120 * k, w * 0.34, 30 * k, 500, UI.dim);
  g.textAlign = "left";
}

// ---------------------------------------------------------------------------
// Büro 2035
// ---------------------------------------------------------------------------

export function drawAgents(t: T): Draw {
  return (g, w, h) => {
    g.fillStyle = UI.bg;
    g.fillRect(0, 0, w, h);
    header(g, w, t("Agenten-Cockpit", "Agent cockpit"), t("Team Atlas · heute 09:42", "Team Atlas · today 09:42"));
    const cards = [
      { name: t("Recherche-Agent", "Research agent"), st: t("arbeitet", "working"), c: UI.ok, task: t("Vergleicht 214 Lieferantenpreise", "Comparing 214 supplier prices"), p: 0.72, note: t("38 Quellen geprüft", "38 sources checked") },
      { name: t("Kunden-Agent", "Customer agent"), st: t("wartet auf Freigabe", "awaiting approval"), c: UI.warn, task: t("Antwort an Frau Okafor (Reklamation)", "Reply to Ms Okafor (complaint)"), p: 1, note: t("Mensch gefragt: Ton und Kulanz", "Human needed: tone and goodwill") },
      { name: t("Planungs-Agent", "Planning agent"), st: t("fertig", "done"), c: UI.petrol, task: t("Schichtplan für KW 12", "Shift plan for week 12"), p: 1, note: t("2 Konflikte gelöst", "2 conflicts resolved") },
    ];
    const cw = (w - 56 * 2 - 40 * 2) / 3;
    cards.forEach((c, i) => {
      const x = 56 + i * (cw + 40);
      const y = 190;
      g.fillStyle = UI.panel;
      g.fillRect(x, y, cw, h - y - 150);
      g.fillStyle = c.c;
      g.fillRect(x, y, cw, 8);
      fitText(g, c.name, x + 32, y + 78, cw - 64, 42, 700);
      g.fillStyle = c.c;
      g.fillRect(x + 32, y + 104, 18, 18);
      fitText(g, c.st, x + 62, y + 121, cw - 94, 28, 600, c.c);
      lines(g, c.task, x + 32, y + 200, cw - 64, 34, 44, UI.text, 500, 3);
      bar(g, x + 32, y + 330, cw - 64, 12, c.p, c.c);
      lines(g, c.note, x + 32, y + 400, cw - 64, 28, 36, UI.dim, 500, 2);
    });
    g.fillStyle = UI.line;
    g.fillRect(56, h - 120, w - 112, 2);
    fitText(g, t("Regel im Team: Entscheidungen über Menschen trifft ein Mensch.", "Team rule: decisions about people are made by a person."), 56, h - 62, w - 112, 32, 500, UI.dim);
  };
}

/** Video-Kacheln: vier zugeschaltete Kolleginnen und Kollegen (Kamera aus, Name, Ort, Uhrzeit) */
export function drawVideo(t: T): Draw {
  return (g, w, h) => {
    g.fillStyle = "#0b0f12";
    g.fillRect(0, 0, w, h);
    const people = [
      { n: "Ana", c: "Lisboa", time: "08:42", col: "#3e5a5c" },
      { n: "Marc", c: "Montréal", time: "03:42", col: "#4a4560" },
      { n: "Wanjiru", c: "Nairobi", time: "10:42", col: "#5a4a3a" },
      { n: "Ji-woo", c: "Seoul", time: "16:42", col: "#3d4f3e" },
    ];
    fitText(g, t("Team-Call · Workflow 2035", "Team call · Workflow 2035"), 40, 70, w * 0.6, 40, 700);
    g.textAlign = "right";
    fitText(g, t("4 zugeschaltet · Live-Übersetzung an", "4 joined · live translation on"), w - 40, 70, w * 0.4, 28, 500, UI.dim);
    g.textAlign = "left";
    const top = 110;
    const tw = (w - 40 * 2 - 24) / 2;
    const th = (h - top - 150 - 24) / 2;
    people.forEach((p, i) => {
      const x = 40 + (i % 2) * (tw + 24);
      const y = top + Math.floor(i / 2) * (th + 24);
      g.fillStyle = p.col;
      g.fillRect(x, y, tw, th);
      // Silhouette (Kamera aus)
      g.fillStyle = "rgba(255,255,255,0.16)";
      const cx = x + tw / 2;
      const cy = y + th * 0.42;
      g.beginPath();
      g.arc(cx, cy, th * 0.16, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(cx - th * 0.32, y + th * 0.86);
      g.quadraticCurveTo(cx, y + th * 0.5, cx + th * 0.32, y + th * 0.86);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(0,0,0,0.45)";
      g.fillRect(x, y + th - 64, tw, 64);
      fitText(g, `${p.n} · ${p.c}`, x + 24, y + th - 22, tw * 0.6, 32, 600);
      g.textAlign = "right";
      fitText(g, p.time, x + tw - 24, y + th - 22, tw * 0.3, 30, 500, UI.dim);
      g.textAlign = "left";
      if (i === 2) {
        g.strokeStyle = UI.orange;
        g.lineWidth = 6;
        g.strokeRect(x + 3, y + 3, tw - 6, th - 6);
      }
    });
    g.fillStyle = "rgba(255,255,255,0.08)";
    g.fillRect(40, h - 120, w - 80, 80);
    fitText(g, t("Wanjiru: „Wer prüft, was der Agent an Kunden schreibt?“", "Wanjiru: “Who checks what the agent writes to customers?”"), 70, h - 68, w - 140, 32, 500, UI.text);
  };
}

export function drawRoadmap(t: T): Draw {
  return (g, w, h) => {
    const r = rng(12);
    g.fillStyle = "#fbf8f2";
    g.fillRect(0, 0, w, h);
    g.fillStyle = ORANGE;
    g.fillRect(70, 70, 80, 9);
    g.font = font(70, 700, SERIF);
    g.fillStyle = INK;
    g.fillText(t("Roadmap 2035", "Roadmap 2035"), 70, 160);
    const cols = ["2026", "2028", "2030", "2035"];
    const rows = [t("KI & Agenten", "AI & agents"), t("Robotik", "Robotics"), t("Hybrides Arbeiten", "Hybrid work")];
    const x0 = 340;
    const cw = (w - x0 - 70) / cols.length;
    const y0 = 230;
    const rh = (h - y0 - 80) / rows.length;
    g.font = font(34, 700);
    g.fillStyle = "rgba(28,18,12,0.55)";
    cols.forEach((c, i) => g.fillText(c, x0 + i * cw + 16, y0 - 20));
    rows.forEach((row, j) => {
      const y = y0 + j * rh;
      g.fillStyle = INK;
      lines(g, row, 70, y + 70, 240, 38, 44, INK, 700, 2);
      g.strokeStyle = "rgba(28,18,12,0.12)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(70, y);
      g.lineTo(w - 70, y);
      g.stroke();
      cols.forEach((_, i) => {
        const x = x0 + i * cw + 16;
        g.setLineDash([12, 10]);
        g.strokeStyle = "rgba(28,18,12,0.3)";
        g.strokeRect(x, y + 24, cw - 32, rh - 48);
        g.setLineDash([]);
      });
    });
    // ein paar Haftnotizen mit Fragen
    const notes = [
      [0, 1, t("Agenten im Kundenservice?", "Agents in customer service?")],
      [1, 2, t("Pilot: Lagerroboter", "Pilot: warehouse robots")],
      [2, 0, t("Remote-first?", "Remote-first?")],
    ] as const;
    notes.forEach(([row, col, text], k) => {
      const x = x0 + col * cw + 40 + r() * 20;
      const y = y0 + row * rh + 44 + r() * 10;
      g.save();
      g.translate(x, y);
      g.rotate((r() - 0.5) * 0.08);
      g.fillStyle = k === 1 ? "#F6A160" : "#FFF3B8";
      g.fillRect(0, 0, cw * 0.62, rh * 0.62);
      lines(g, text, 18, 52, cw * 0.62 - 36, 34, 40, "#22160f", 500, 3, HAND);
      g.restore();
    });
  };
}

export function drawWorldClock(): Draw {
  return (g, w, h) => {
    g.fillStyle = "#121619";
    g.fillRect(0, 0, w, h);
    const cities = [
      ["MONTRÉAL", "03:42"],
      ["LISBOA", "08:42"],
      ["BERLIN", "09:42"],
      ["NAIROBI", "11:42"],
      ["SEOUL", "16:42"],
    ];
    const cw = w / cities.length;
    cities.forEach(([c, tm], i) => {
      g.textAlign = "center";
      g.font = font(h * 0.2, 600);
      g.fillStyle = i === 2 ? UI.orange : "rgba(238,242,240,0.6)";
      g.fillText(c, cw * (i + 0.5), h * 0.36);
      g.font = font(h * 0.4, 500);
      g.fillStyle = i === 2 ? "#ffd9bf" : "#eef2f0";
      g.fillText(tm, cw * (i + 0.5), h * 0.82);
    });
    g.textAlign = "left";
  };
}

/** Gesicht des Serviceroboters: zwei Augen, ein Strich */
export function drawRobotFace(color = ORANGE): Draw {
  return (g, w, h) => {
    g.fillStyle = "#0e1214";
    g.fillRect(0, 0, w, h);
    g.fillStyle = color;
    g.fillRect(w * 0.27, h * 0.3, w * 0.12, h * 0.22);
    g.fillRect(w * 0.61, h * 0.3, w * 0.12, h * 0.22);
    g.fillRect(w * 0.42, h * 0.7, w * 0.16, h * 0.05);
  };
}

/** Die Workflow-Wand: Schritte mit Akteur, Kontrollpunkten und den fünf Anzeigen */
export function drawFlow(f: FlowState, t: T): Draw {
  return (g, w, h) => {
    const e = evaluateFlow(f);
    const p = PROCESSES.find((x) => x.id === f.process) ?? PROCESSES[0];
    const ev = FLOW_EVENTS.find((x) => x.id === f.event) ?? FLOW_EVENTS[0];
    g.fillStyle = "#f5f2ec";
    g.fillRect(0, 0, w, h);
    g.fillStyle = ORANGE;
    g.fillRect(60, 56, 80, 9);
    g.font = font(30, 700);
    g.fillStyle = "rgba(28,18,12,0.5)";
    g.fillText(t("WORKFLOW 2035", "WORKFLOW 2035"), 60, 110);
    fitText(g, t(p.name.de, p.name.en), 60, 176, w * 0.62, 62, 700, INK);
    g.textAlign = "right";
    fitText(g, t(ev.name.de, ev.name.en), w - 60, 176, w * 0.32, 40, 600, f.event === "normal" ? "rgba(28,18,12,0.55)" : "#B4471C");
    g.textAlign = "left";
    const n = Math.max(1, f.steps.length);
    const gap = 46;
    const cw = Math.min(360, (w - 120 - gap * (n - 1)) / n);
    const total = n * cw + (n - 1) * gap;
    const x0 = (w - total) / 2;
    const y0 = 250;
    const ch = 400;
    f.steps.forEach((s, i) => {
      const x = x0 + i * (cw + gap);
      const actor = ACTORS.find((a) => a.id === s.actor)!;
      const bad = e.invalid.includes(i) || e.flagged.includes(i);
      g.fillStyle = "#ffffff";
      g.fillRect(x, y0, cw, ch);
      g.fillStyle = actor.color;
      g.fillRect(x, y0, cw, 64);
      fitText(g, t(actor.name.de, actor.name.en), x + 22, y0 + 44, cw - 44, 32, 700, "#ffffff");
      g.font = font(48, 700);
      g.fillStyle = "rgba(28,18,12,0.18)";
      g.fillText(String(i + 1), x + 22, y0 + 128);
      lines(g, stepLabel(f, s, t), x + 22, y0 + 172, cw - 44, 32, 38, INK, 600, 3);
      fitText(g, t(KINDS[s.kind].de, KINDS[s.kind].en).toUpperCase(), x + 22, y0 + ch - 70, cw - 44, 22, 700, "rgba(28,18,12,0.45)");
      if (s.check) {
        g.fillStyle = "#1C120C";
        g.fillRect(x + 22, y0 + ch - 50, cw - 44, 34);
        fitText(g, t("✓ Mensch prüft", "✓ Human check"), x + 34, y0 + ch - 25, cw - 68, 22, 700, "#F6A160");
      }
      if (bad) {
        g.strokeStyle = "#C0391B";
        g.lineWidth = 8;
        g.strokeRect(x + 4, y0 + 4, cw - 8, ch - 8);
      }
      if (i < n - 1) arrow(g, x + cw + 6, y0 + ch / 2, x + cw + gap - 6, "rgba(28,18,12,0.45)");
    });
    // Anzeigen
    const gy = y0 + ch + 90;
    const gw = (w - 120 - 40 * 4) / 5;
    FLOW_METRICS.forEach((m, i) => {
      const x = 60 + i * (gw + 40);
      const v = e.scores[m.id];
      const ok = v >= needOf(m.id, f.event) - 1e-9;
      fitText(g, t(m.name.de, m.name.en), x, gy, gw * 0.7, 34, 700, INK);
      g.textAlign = "right";
      fitText(g, `${Math.round(v * 100)} %`, x + gw, gy, gw * 0.3, 34, 700, ok ? "#4f6a44" : "#B4471C");
      g.textAlign = "left";
      bar(g, x, gy + 22, gw, 16, v, ok ? "#6f8a5c" : ORANGE, "rgba(28,18,12,0.1)");
    });
    g.font = font(30, 600);
    g.fillStyle = e.works ? "#4f6a44" : "#8F3A1F";
    g.fillText(e.works ? t("Der Ablauf trägt.", "The workflow holds.") : e.invalid.length ? t("Ein Schritt passt nicht zu seinem Akteur.", "A step doesn’t suit its actor.") : t("Noch nicht im grünen Bereich.", "Not in the green yet."), 60, h - 50);
  };
}

// ---------------------------------------------------------------------------
// Smart Factory
// ---------------------------------------------------------------------------

export const STATUS_COLOR: Record<StationStatus, string> = { laeuft: UI.ok, steht: UI.off, wartung: UI.warn, stoerung: UI.bad, langsam: UI.warn };
export const statusName = (s: StationStatus, t: T) =>
  s === "laeuft" ? t("läuft", "running") : s === "steht" ? t("steht", "stopped") : s === "wartung" ? t("Wartung", "maintenance") : s === "stoerung" ? t("Störung", "fault") : t("gedrosselt", "throttled");

export function drawTwin(line: LineState, t: T): Draw {
  return (g, w, h) => {
    const e = evaluateLine(line);
    const ev = LINE_EVENTS.find((x) => x.id === line.event) ?? LINE_EVENTS[0];
    g.fillStyle = UI.bg;
    g.fillRect(0, 0, w, h);
    header(g, w, t("Digitaler Zwilling · Linie 2", "Digital twin · Line 2"), `${t(ev.name.de, ev.name.en)} · ${t("Frühschicht", "Early shift")}`);
    const n = STATIONS.length;
    const gap = 40;
    const sw = (w - 112 - gap * (n - 1)) / n;
    const y0 = 200;
    const sh = 250;
    STATIONS.forEach((s, i) => {
      const x = 56 + i * (sw + gap);
      const st = stationStatus(line, s.id);
      const c = STATUS_COLOR[st];
      g.fillStyle = UI.panel;
      g.fillRect(x, y0, sw, sh);
      g.fillStyle = c;
      g.fillRect(x, y0, sw, 12);
      g.font = font(64, 700);
      g.fillStyle = "rgba(238,242,240,0.14)";
      g.fillText(String(i + 1), x + 20, y0 + 86);
      lines(g, t(s.name.de, s.name.en), x + 20, y0 + 140, sw - 40, 32, 38, UI.text, 700, 2);
      g.fillStyle = c;
      g.fillRect(x + 20, y0 + sh - 52, 22, 22);
      fitText(g, statusName(st, t), x + 52, y0 + sh - 33, sw - 72, 28, 600, c);
      if (i < n - 1) arrow(g, x + sw + 4, y0 + sh / 2, x + sw + gap - 4, "rgba(238,242,240,0.4)", 3);
    });
    // Fahrzeuge und Personal
    const iy = y0 + sh + 70;
    fitText(g, `${t("Transportfahrzeuge", "AGVs")}: ${line.agv} / ${e.agvNeed}`, 56, iy, w * 0.3, 32, 600, line.agv >= e.agvNeed ? UI.text : UI.warn);
    fitText(g, `${t("Personal", "Staff")}: ${line.staff} / ${e.need}`, 56 + w * 0.32, iy, w * 0.3, 32, 600, line.staff >= e.need ? UI.text : UI.warn);
    fitText(g, `${t("Takt", "Speed")}: ${line.speed === 1 ? t("langsam", "slow") : line.speed === 2 ? t("normal", "normal") : t("schnell", "fast")} · ${line.inspect === "voll" ? t("100 % KI-Prüfung", "100% AI inspection") : t("Stichprobe", "sampling")}`, 56 + w * 0.64, iy, w * 0.33, 32, 600);
    // Kennzahlen
    const ky = iy + 50;
    const kw = (w - 112 - 30 * 5) / 6;
    LINE_METRICS.forEach((m, i) => {
      const x = 56 + i * (kw + 30);
      const ok = e.ok[m.id];
      g.fillStyle = UI.panel;
      g.fillRect(x, ky, kw, h - ky - 50);
      fitText(g, t(m.name.de, m.name.en), x + 20, ky + 50, kw - 40, 28, 600, UI.dim);
      fitText(g, metricText(m.id, e, t), x + 20, ky + 112, kw - 40, 46, 700, ok ? UI.ok : UI.bad);
      bar(g, x + 20, ky + 140, kw - 40, 10, e.scores[m.id] / 1.2, ok ? UI.ok : UI.bad);
    });
  };
}

/** Bedienfeld an einer Maschine */
export function drawHmi(title: string, line: LineState, which: "cnc" | "roboter" | "druck" | "pruefung", t: T): Draw {
  return (g, w, h) => {
    const st = stationStatus(line, which);
    g.fillStyle = UI.bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = STATUS_COLOR[st];
    g.fillRect(0, 0, w, h * 0.06);
    fitText(g, title, w * 0.06, h * 0.22, w * 0.88, h * 0.1, 700);
    fitText(g, statusName(st, t).toUpperCase(), w * 0.06, h * 0.4, w * 0.88, h * 0.12, 800, STATUS_COLOR[st]);
    const info =
      which === "roboter"
        ? faulted(line)
          ? t("E-417 · Achse 4 · Übertemperatur 92 °C", "E-417 · axis 4 · overtemperature 92 °C")
          : t("Schweißprogramm 12 · Zyklus 38 s", "Welding programme 12 · cycle 38 s")
        : which === "cnc"
          ? t("Programm 4711 · Spindel 12 000 1/min", "Programme 4711 · spindle 12,000 rpm")
          : which === "druck"
            ? t("Druckauftrag: Halter · 63 % · 41 min", "Print job: bracket · 63% · 41 min")
            : line.inspect === "voll"
              ? t("100 % geprüft · 0,9 % aussortiert", "100% inspected · 0.9% rejected")
              : t("Stichprobe 1 von 20", "Sampling 1 in 20");
    lines(g, info, w * 0.06, h * 0.58, w * 0.88, h * 0.075, h * 0.1, UI.text, 500, 3);
    g.fillStyle = UI.line;
    g.fillRect(w * 0.06, h * 0.84, w * 0.88, 2);
    fitText(g, t("Linie 2 · Frühschicht", "Line 2 · early shift"), w * 0.06, h * 0.93, w * 0.88, h * 0.055, 500, UI.dim);
  };
}

/** Tablet an der Cobot-Zelle: die Arbeitsanweisung, erledigte Schritte abgehakt */
export function drawCobotTablet(line: LineState, t: T): Draw {
  return (g, w, h) => {
    g.fillStyle = "#f4f1ea";
    g.fillRect(0, 0, w, h);
    g.fillStyle = ORANGE;
    g.fillRect(w * 0.06, h * 0.06, w * 0.1, h * 0.014);
    fitText(g, t("Arbeitsanweisung · Cobot-Zelle 3", "Work instruction · cobot cell 3"), w * 0.06, h * 0.14, w * 0.88, h * 0.06, 700, INK);
    const done = line.cobot.length;
    COBOT_STEPS.forEach((s, i) => {
      const y = h * 0.22 + i * h * 0.115;
      const ok = i < done;
      g.fillStyle = ok ? "#6f8a5c" : "rgba(28,18,12,0.08)";
      g.fillRect(w * 0.06, y, w * 0.08, h * 0.08);
      g.font = font(h * 0.05, 700);
      g.fillStyle = ok ? "#ffffff" : "rgba(28,18,12,0.5)";
      g.fillText(ok ? "✓" : String(i + 1), w * 0.085, y + h * 0.058);
      fitText(g, ok ? t(s.label.de, s.label.en) : "· · ·", w * 0.18, y + h * 0.056, w * 0.76, h * 0.045, 600, ok ? INK : "rgba(28,18,12,0.35)");
    });
    fitText(g, done === COBOT_STEPS.length ? t("Zelle läuft – Zyklus 24 s", "Cell running – cycle 24 s") : t("Zelle steht – Inbetriebnahme offen", "Cell stopped – start-up pending"), w * 0.06, h * 0.95, w * 0.88, h * 0.045, 700, done === COBOT_STEPS.length ? "#4f6a44" : "#8F3A1F");
  };
}

/** Pflichtzeichen am Halleneingang */
export function drawPpe(t: T): Draw {
  return (g, w, h) => {
    g.fillStyle = "#f7f7f4";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1f5aa6";
    g.fillRect(0, 0, w, h * 0.2);
    g.textAlign = "center";
    fitText(g, t("AB HIER PFLICHT", "MANDATORY FROM HERE"), w / 2, h * 0.14, w * 0.9, h * 0.1, 800, "#ffffff");
    const items = [t("Schutzbrille", "Safety glasses"), t("Sicherheitsschuhe", "Safety shoes"), t("Gehörschutz", "Ear defenders")];
    items.forEach((it, i) => {
      const cx = w * (0.18 + i * 0.32);
      const cy = h * 0.5;
      g.fillStyle = "#1f5aa6";
      g.beginPath();
      g.arc(cx, cy, h * 0.17, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#ffffff";
      g.lineWidth = h * 0.025;
      g.beginPath();
      if (i === 0) {
        g.rect(cx - h * 0.11, cy - h * 0.03, h * 0.09, h * 0.06);
        g.rect(cx + h * 0.02, cy - h * 0.03, h * 0.09, h * 0.06);
      } else if (i === 1) {
        g.moveTo(cx - h * 0.08, cy - h * 0.1);
        g.lineTo(cx - h * 0.08, cy + h * 0.06);
        g.lineTo(cx + h * 0.1, cy + h * 0.06);
        g.lineTo(cx + h * 0.1, cy + h * 0.01);
        g.lineTo(cx - h * 0.02, cy - h * 0.02);
        g.lineTo(cx - h * 0.02, cy - h * 0.1);
      } else {
        g.arc(cx, cy + h * 0.02, h * 0.1, Math.PI, 0);
        g.moveTo(cx - h * 0.12, cy + h * 0.02);
        g.rect(cx - h * 0.13, cy, h * 0.05, h * 0.08);
        g.rect(cx + h * 0.08, cy, h * 0.05, h * 0.08);
      }
      g.stroke();
      fitText(g, it, cx, h * 0.86, w * 0.3, h * 0.07, 700, INK);
    });
    g.textAlign = "left";
  };
}

/** Bodenmarkierungen der Halle (durchsichtig, liegt über dem Boden) */
export function drawFloorMarks(W: number, D: number, o: { walk: [number, number, number, number][]; hatch: [number, number, number, number][]; lanes: [number, number, number, number][] }): Draw {
  return (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const sx = w / W;
    const sz = h / D;
    const X = (x: number) => (x + W / 2) * sx;
    const Z = (z: number) => (z + D / 2) * sz;
    g.strokeStyle = "rgba(226,178,40,0.92)";
    g.lineWidth = 0.1 * sx;
    for (const [x0, z0, x1, z1] of o.walk) g.strokeRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
    for (const [x0, z0, x1, z1] of o.hatch) {
      g.save();
      g.beginPath();
      g.rect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
      g.clip();
      g.fillStyle = "rgba(226,178,40,0.9)";
      for (let k = -40; k < 80; k++) {
        const x = X(x0) + k * 0.5 * sx;
        g.beginPath();
        g.moveTo(x, Z(z0));
        g.lineTo(x + 0.16 * sx, Z(z0));
        g.lineTo(x + 0.16 * sx + (Z(z1) - Z(z0)), Z(z1));
        g.lineTo(x + (Z(z1) - Z(z0)), Z(z1));
        g.closePath();
        g.fill();
      }
      g.restore();
      g.strokeStyle = "rgba(226,178,40,0.92)";
      g.strokeRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
    }
    g.setLineDash([0.6 * sx, 0.4 * sx]);
    g.strokeStyle = "rgba(238,242,240,0.75)";
    g.lineWidth = 0.06 * sx;
    for (const [x0, z0, x1, z1] of o.lanes) {
      g.beginPath();
      g.moveTo(X(x0), Z(z0));
      g.lineTo(X(x1), Z(z1));
      g.stroke();
    }
    g.setLineDash([]);
  };
}

// ---------------------------------------------------------------------------
// Gesundheitsstation
// ---------------------------------------------------------------------------

function ecg(g: CanvasRenderingContext2D, x: number, y: number, w: number, amp: number, beats: number, color: string, kind: "ecg" | "pleth" | "resp") {
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.beginPath();
  const step = w / (beats * 60);
  for (let i = 0; i <= beats * 60; i++) {
    const p = (i % 60) / 60;
    let v = 0;
    if (kind === "ecg") v = p > 0.1 && p < 0.14 ? -0.15 : p > 0.2 && p < 0.23 ? 0.2 : p >= 0.23 && p < 0.26 ? -1 : p >= 0.26 && p < 0.29 ? 0.35 : p > 0.45 && p < 0.58 ? -0.22 * Math.sin(((p - 0.45) / 0.13) * Math.PI) : 0;
    else if (kind === "pleth") v = -Math.max(0, Math.sin(p * Math.PI * 2)) * 0.8 - (p > 0.5 && p < 0.62 ? 0.12 * Math.sin(((p - 0.5) / 0.12) * Math.PI) : 0);
    else v = -Math.sin(p * Math.PI * 2) * 0.6;
    const px = x + i * step;
    if (i === 0) g.moveTo(px, y + v * amp);
    else g.lineTo(px, y + v * amp);
  }
  g.stroke();
}

/** Patientenmonitor: Kurven links, Zahlen rechts, NEWS2 oben */
export function drawMonitor(sim: SimState | null, t: T): Draw {
  return (g, w, h) => {
    g.fillStyle = "#050807";
    g.fillRect(0, 0, w, h);
    const on = !!sim && sim.done.includes("monitor");
    if (!sim || !on) {
      g.textAlign = "center";
      fitText(g, sim ? t("Kein Signal – Monitoring anschließen", "No signal – attach monitoring") : t("Bereit · kein Szenario", "Ready · no scenario"), w / 2, h * 0.52, w * 0.8, h * 0.07, 600, "rgba(238,242,240,0.55)");
      g.textAlign = "left";
      return;
    }
    const v = vitalsOf(sim);
    const n = newsOf(sim);
    const sc = scenarioOf(sim.scenario);
    const risk = riskOf(n.score, n.red);
    const rc = [UI.ok, UI.warn, "#e58a3c", UI.bad][risk.level];
    fitText(g, `${sc.patient}, ${sc.age} · ${t("Bett 2", "Bed 2")}`, w * 0.03, h * 0.075, w * 0.5, h * 0.05, 600, UI.dim);
    g.textAlign = "right";
    fitText(g, `${t("Minute", "Minute")} ${sim.min}`, w * 0.68, h * 0.075, w * 0.2, h * 0.05, 600, UI.dim);
    g.textAlign = "left";
    const bpm = Math.max(1, Math.round(v.hr / 30));
    ecg(g, w * 0.03, h * 0.25, w * 0.62, h * 0.09, bpm, "#57e07b", "ecg");
    ecg(g, w * 0.03, h * 0.5, w * 0.62, h * 0.08, bpm, "#58d3e8", "pleth");
    ecg(g, w * 0.03, h * 0.75, w * 0.62, h * 0.06, Math.max(1, Math.round(v.rr / 6)), "#e8d558", "resp");
    const col = (label: string, val: string, unit: string, y: number, c: string) => {
      fitText(g, label, w * 0.7, y, w * 0.12, h * 0.04, 600, c);
      fitText(g, unit, w * 0.86, y, w * 0.12, h * 0.035, 500, "rgba(238,242,240,0.5)");
      fitText(g, val, w * 0.7, y + h * 0.1, w * 0.28, h * 0.1, 700, c);
    };
    g.fillStyle = rc;
    g.fillRect(w * 0.7, h * 0.03, w * 0.27, h * 0.1);
    fitText(g, `NEWS2 ${n.score}`, w * 0.72, h * 0.105, w * 0.24, h * 0.06, 800, "#0b0f0d");
    col(t("HF", "HR"), String(v.hr), "/min", h * 0.2, "#57e07b");
    col("SpO₂", String(v.spo2), "%", h * 0.38, "#58d3e8");
    col(t("RR", "BP"), `${v.sys}/${v.dia}`, "mmHg", h * 0.56, "#f0f0f0");
    col(t("AF", "RR"), String(v.rr), "/min", h * 0.74, "#e8d558");
    fitText(g, `${t("Temp", "Temp")} ${v.temp.toFixed(1).replace(".", t(",", "."))} °C${sim.o2 ? ` · O₂ ${sim.o2} l` : ""}`, w * 0.03, h * 0.95, w * 0.6, h * 0.045, 600, "#f0a0c8");
  };
}

/** Telemedizin: die diensthabende Ärztin, nach der Übergabe ihre Anordnungen */
export function drawTele(sim: SimState | null, t: T): Draw {
  return (g, w, h) => {
    g.fillStyle = "#0d1316";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#3a4e57";
    g.fillRect(w * 0.04, h * 0.08, w * 0.5, h * 0.78);
    const cx = w * 0.29;
    g.fillStyle = "rgba(255,255,255,0.22)";
    g.beginPath();
    g.arc(cx, h * 0.38, h * 0.13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.beginPath();
    g.moveTo(cx - h * 0.27, h * 0.86);
    g.quadraticCurveTo(cx, h * 0.46, cx + h * 0.27, h * 0.86);
    g.closePath();
    g.fill();
    g.fillStyle = "#3a4e57";
    g.beginPath();
    g.moveTo(cx - h * 0.05, h * 0.58);
    g.lineTo(cx, h * 0.72);
    g.lineTo(cx + h * 0.05, h * 0.58);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.5)";
    g.fillRect(w * 0.04, h * 0.76, w * 0.5, h * 0.1);
    fitText(g, t("Dr. A. Brandt · Innere Medizin", "Dr A. Brandt · internal medicine"), w * 0.06, h * 0.83, w * 0.46, h * 0.05, 600);
    const x = w * 0.58;
    const called = !!sim?.order;
    fitText(g, called ? t("VERBUNDEN", "CONNECTED") : t("ERREICHBAR", "AVAILABLE"), x, h * 0.16, w * 0.38, h * 0.06, 800, called ? UI.ok : UI.warn);
    if (called && sim) {
      const o = ordersOf(sim.scenario);
      fitText(g, t("Anordnung", "Orders"), x, h * 0.3, w * 0.38, h * 0.05, 700, UI.dim);
      lines(g, t(o.de, o.en), x, h * 0.4, w * 0.38, h * 0.05, h * 0.07, UI.text, 500, 7);
    } else {
      const sbar = [
        ["S", t("Situation", "Situation")],
        ["B", t("Hintergrund", "Background")],
        ["A", t("Einschätzung", "Assessment")],
        ["R", t("Empfehlung", "Recommendation")],
      ];
      sbar.forEach(([k, v], i) => {
        const y = h * (0.3 + i * 0.15);
        g.fillStyle = UI.orange;
        g.fillRect(x, y - h * 0.065, h * 0.09, h * 0.09);
        g.textAlign = "center";
        fitText(g, k, x + h * 0.045, y, h * 0.09, h * 0.065, 800, "#ffffff");
        g.textAlign = "left";
        fitText(g, v, x + h * 0.13, y - h * 0.005, w * 0.38 - h * 0.13, h * 0.055, 600);
      });
    }
  };
}

/** Debriefing: NEWS2-Verlauf und die letzten Maßnahmen */
export function drawDebrief(sim: SimState | null, t: T): Draw {
  return (g, w, h) => {
    g.fillStyle = "#f5f2ec";
    g.fillRect(0, 0, w, h);
    g.fillStyle = ORANGE;
    g.fillRect(60, 56, 80, 9);
    fitText(g, t("Debriefing", "Debriefing"), 60, 140, w * 0.5, 64, 700, INK);
    if (!sim || !sim.log.length) {
      lines(g, t("Noch keine Simulation. Starte am Patientenmonitor ein Szenario – hier erscheint danach die Zeitleiste.", "No simulation yet. Start a scenario at the patient monitor – the timeline will appear here afterwards."), 60, 240, w - 120, 40, 52, "rgba(28,18,12,0.65)", 500, 4);
      return;
    }
    const sc = scenarioOf(sim.scenario);
    g.textAlign = "right";
    fitText(g, `${t(sc.name.de, sc.name.en)} · ${sc.patient}`, w - 60, 140, w * 0.45, 36, 600, "rgba(28,18,12,0.6)");
    g.textAlign = "left";
    // Verlauf NEWS2
    const cx = 60;
    const cy = 200;
    const cw = w - 120;
    const ch = h * 0.3;
    g.strokeStyle = "rgba(28,18,12,0.15)";
    g.lineWidth = 2;
    g.strokeRect(cx, cy, cw, ch);
    const maxMin = Math.max(10, sim.min);
    const X = (m: number) => cx + (m / maxMin) * cw;
    const Y = (s: number) => cy + ch - (Math.min(14, s) / 14) * ch;
    g.fillStyle = "rgba(242,106,33,0.08)";
    g.fillRect(cx, Y(14), cw, Y(7) - Y(14));
    g.strokeStyle = ORANGE;
    g.lineWidth = 5;
    g.beginPath();
    sim.log.forEach((l, i) => (i ? g.lineTo(X(l.min), Y(l.news)) : g.moveTo(X(l.min), Y(l.news))));
    g.stroke();
    fitText(g, "NEWS2", cx + 14, cy + 34, 200, 26, 700, "rgba(28,18,12,0.5)");
    // Liste
    const rows = sim.log.slice(-7);
    rows.forEach((l, i) => {
      const y = cy + ch + 70 + i * ((h - cy - ch - 90) / 7);
      const a = ACTIONS.find((x) => x.id === l.action);
      fitText(g, `${t("Min", "Min")} ${l.min}`, 60, y, 140, 30, 700, ORANGE);
      fitText(g, a ? t(a.label.de, a.label.en) : l.action === "sbar" ? "SBAR" : l.action === "start" ? t("Start", "Start") : t("Ende", "End"), 210, y, w * 0.3, 30, 700, INK);
      fitText(g, l.note, 210 + w * 0.31, y, w - 270 - w * 0.31, 28, 500, "rgba(28,18,12,0.7)");
    });
  };
}

/** Regieraum: Steuerung der Simulation */
export function drawSimCtl(sim: SimState | null, t: T): Draw {
  return (g, w, h) => {
    g.fillStyle = UI.bg;
    g.fillRect(0, 0, w, h);
    fitText(g, t("SIM-STEUERUNG", "SIM CONTROL"), w * 0.05, h * 0.14, w * 0.9, h * 0.08, 800, UI.orange);
    if (!sim) {
      fitText(g, t("Kein Szenario geladen", "No scenario loaded"), w * 0.05, h * 0.3, w * 0.9, h * 0.07, 600, UI.dim);
      return;
    }
    const sc = scenarioOf(sim.scenario);
    fitText(g, t(sc.name.de, sc.name.en), w * 0.05, h * 0.3, w * 0.9, h * 0.08, 700);
    const status = sim.status === "laeuft" ? t("läuft", "running") : sim.status === "stabil" ? t("stabil", "stable") : sim.status === "kritisch" ? t("kritisch", "critical") : t("bereit", "ready");
    fitText(g, `${t("Status", "Status")}: ${status} · ${t("Minute", "minute")} ${sim.min}`, w * 0.05, h * 0.42, w * 0.9, h * 0.06, 600, UI.dim);
    fitText(g, t("Verlauf", "Trend"), w * 0.05, h * 0.56, w * 0.3, h * 0.05, 600, UI.dim);
    bar(g, w * 0.05, h * 0.6, w * 0.9, h * 0.05, sim.s, sim.s > 0.7 ? UI.bad : sim.s > 0.4 ? UI.warn : UI.ok);
    const last = sim.log.slice(-3);
    last.forEach((l, i) => fitText(g, `${l.min}′ ${l.note}`, w * 0.05, h * (0.76 + i * 0.08), w * 0.9, h * 0.045, 500, UI.text));
  };
}

export function drawPoster(kind: "abcde" | "sbar" | "hygiene", t: T): Draw {
  return (g, w, h) => {
    g.fillStyle = "#fbf8f2";
    g.fillRect(0, 0, w, h);
    g.fillStyle = kind === "hygiene" ? "#2f6f73" : ORANGE;
    g.fillRect(0, 0, w, h * 0.16);
    const title = kind === "abcde" ? t("ABCDE – Einschätzen", "ABCDE – Assessment") : kind === "sbar" ? t("SBAR – Übergabe", "SBAR – Handover") : t("5 Momente der Händehygiene", "5 moments of hand hygiene");
    fitText(g, title, w * 0.07, h * 0.11, w * 0.86, h * 0.07, 800, "#ffffff");
    const items =
      kind === "abcde"
        ? [
            ["A", t("Airway – Atemwege frei?", "Airway – is it clear?")],
            ["B", t("Breathing – Atmung, Sättigung", "Breathing – rate, saturation")],
            ["C", t("Circulation – Puls, Blutdruck", "Circulation – pulse, blood pressure")],
            ["D", t("Disability – Bewusstsein, Zucker", "Disability – consciousness, glucose")],
            ["E", t("Exposure – Haut, Temperatur", "Exposure – skin, temperature")],
          ]
        : kind === "sbar"
          ? [
              ["S", t("Situation: Wer, wo, was jetzt?", "Situation: who, where, what now?")],
              ["B", t("Background: Vorgeschichte", "Background: history")],
              ["A", t("Assessment: Ich denke …", "Assessment: I think …")],
              ["R", t("Recommendation: Ich bitte Sie …", "Recommendation: I would like you to …")],
            ]
          : [
              ["1", t("vor dem Patientenkontakt", "before touching a patient")],
              ["2", t("vor aseptischen Tätigkeiten", "before clean procedures")],
              ["3", t("nach Kontakt mit Körperflüssigkeiten", "after body fluid exposure")],
              ["4", t("nach dem Patientenkontakt", "after touching a patient")],
              ["5", t("nach Kontakt mit der Umgebung", "after touching surroundings")],
            ];
    items.forEach(([k, v], i) => {
      const y = h * 0.24 + i * h * 0.15;
      g.fillStyle = kind === "hygiene" ? "#2f6f73" : INK;
      g.fillRect(w * 0.07, y, h * 0.1, h * 0.1);
      g.textAlign = "center";
      fitText(g, k, w * 0.07 + h * 0.05, y + h * 0.075, h * 0.1, h * 0.07, 800, "#ffffff");
      g.textAlign = "left";
      lines(g, v, w * 0.07 + h * 0.14, y + h * 0.06, w * 0.86 - h * 0.14, h * 0.042, h * 0.05, INK, 600, 2);
    });
  };
}

export function newTex(draw: Draw, w: number, h: number): THREE.Texture {
  return canvasTex(w, h, draw, { wrap: false });
}
