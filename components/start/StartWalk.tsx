"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";

/**
 * Start der Seite: Links auf der Linie steht schon ein Stapel aus vier Sprachbüchern (Deutsch,
 * Englisch, Spanisch, Französisch – jeder Rücken mit Flagge und Namen). Lenguini (Raum-Engine,
 * Pose „walkPad“, den Zeichenblock vor sich) kommt von rechts, geht hinüber, dreht sich um und setzt
 * sich zurück auf den Stapel (Pose „sitDown“, Bild für Bild), dann zeichnet er (Pose „sitDraw“). Sobald er dort ist, wird rechts neben ihm die Überschrift „Sprachbildung durch
 * Projekte“ getippt – wie auf einer Tastatur: Silben in schnellen Anschlägen, kurze Lücken zwischen
 * den Silben, etwas längere vor jedem neuen Wort. Er zeichnet, holt aus und wirft seine Skizzen der
 * sechs Situation Rooms hinunter; sie flattern zur Überschrift der Situation Rooms und bleiben dort
 * in der Luft stehen. Ohne Bewegung zeigt die Seite dieses Endbild.
 *
 * Der Gang ist echt: die Bilder folgen dem zurückgelegten Weg (16 je Doppelschritt, Schrittlänge aus
 * Kamera und Pose), am Halt landet er in der Stand-Pose. Passt die Überschrift nicht in eine Zeile
 * (Handy), bricht sie in ausgewogene Zeilen rechts vom Stapel um.
 */

// Bilder (gemeinsamer Maßstab): walk-pad.webp 16 × 332 × 480 + walk-pad-stand.webp,
// seat-draw.webp 10 × 303 × 484 (8 Zeichnen, Ausholen, Wurf), seat-pile.webp (nur der Stapel, deckungsgleich)
const WALK_AR = 332 / 480;
const SEAT_W = 303 / 480; // relativ zur Bildhöhe H des Gangs
const SEAT_H = 484 / 480;
const FRAMES = 16;
const STRIDE = 0.355; // Weg je Doppelschritt auf dem Bildschirm (Bildhöhen) – der Fuß bleibt am Boden
const CYCLES = 2.5; // Doppelschritte pro Sekunde
const K = 3.0; // Bildhöhe : Schriftgröße
const FEET = 0.965; // Fußsohle im Gangbild (Anteil der Höhe)
const SEAT_GROUND = 0.946; // Boden unter dem Stapel im Sitzbild (die Vorderkante liegt perspektivisch etwas tiefer)
// Hinsetzen (sit-down.webp, 14 Bilder je 467 × 493, Stapel inklusive): 0 steht er rechts am Stapel,
// 1–6 dreht er sich um, 7–13 rutscht er zurück und setzt sich (13 = Sitzbild 0). Lage relativ zum
// Sitzbild in Bildhöhen H (aus der Aufnahme eingemessen):
const SD_FRAMES = 14;
const SD_W = 467 / 480;
const SD_H = 493 / 480;
const SD_TOP = -24 / 1215;
const STOP_X = 402 / 1215; // Gangbild am Halt: so weit rechts von der linken Kante des Sitzbilds
const STOP_Y = -18 / 1215; // … und so weit darüber
const SD_TURN = 65; // ms je Bild beim Umdrehen
const SD_SIT = 78; // ms je Bild beim Hinsetzen
const PAW_WIND: [number, number] = [0.179, 0.141]; // Pfote beim Ausholen (Anteile des Sitzbilds)
const PAW_THROW: [number, number] = [0.135, 0.515]; // Pfote beim Wurf
const TEXT_GAP = 0.3; // em zwischen Stapel und Überschrift
const allow = (k: number) => SEAT_W * k + TEXT_GAP; // em links vom Satz für Stapel und Lenguini
const MAX_FS = 4.6; // rem – wächst mit der Desktop-Skalierung (globals.css)
const MIN_SINGLE = 27; // kleiner wird die eine Zeile nicht – dann mehrere Zeilen
const TEXT_LIFT = 0.2; // em zwischen Unterkante der Zeile und Linie (Platz für Unterlängen)
const SKETCHES = ["job", "frieden", "zukunft", "bestseller", "studio", "business"] as const;
const SKETCH_AR = 408 / 680;
const TILT = [-7, 5, -4, 8, -6, 3];
/** Silbentrennung für den Tipp-Rhythmus */
const SYLLABLES: Record<string, string> = {
  "Projektbasiertes Sprachenlernen": "Pro|jekt|ba|sier|tes Spra|chen|ler|nen",
  "Project-based language learning": "Pro|ject-|based lan|guage learn|ing",
};

interface Geo {
  W: number;
  fs: number;
  k: number;
  x0: number; // linke Kante des Sitzbilds
  tx: number; // linke Kante der Überschrift
  rowH: number;
  top: number; // Oberkante der ersten Zeile im Rahmen
  rows: [number, number][];
}

interface Slot {
  x: number;
  y: number;
  w: number;
}

/** Worte in ausgewogene Zeilen teilen (so wenige wie möglich, dann möglichst gleich lang) */
function balance(words: [number, number][], width: (a: number, b: number) => number, max: number) {
  const n = words.length;
  let best: { rows: [number, number][]; key: [number, number, number] } | null = null;
  for (let mask = 0; mask < 1 << (n - 1); mask++) {
    const rows: [number, number][] = [];
    let start = 0;
    for (let k = 0; k < n; k++) {
      if (k === n - 1 || mask & (1 << k)) {
        rows.push([words[start][0], words[k][1]]);
        start = k + 1;
      }
    }
    const ws = rows.map(([a, b]) => width(a, b));
    const top = Math.max(...ws);
    if (top > max) continue;
    const key: [number, number, number] = [rows.length, Math.round(top), Math.round(ws.reduce((s, w) => s + (top - w) ** 2, 0))];
    if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && (key[1] < best.key[1] || (key[1] === best.key[1] && key[2] < best.key[2])))) best = { rows, key };
  }
  return best?.rows ?? words.map((w) => w);
}

/**
 * Tastatur-Rhythmus: Zeitpunkt (ms ab Beginn) jedes Anschlags. Innerhalb einer Silbe schnelle
 * Anschläge, zwischen Silben eine kurze Lücke, die Leertaste gleich hinter dem Wort, vor dem nächsten
 * Wort etwas länger; Großbuchstaben brauchen die Umschalttaste.
 */
function keystrokes(text: string) {
  let seed = 23;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const marked = SYLLABLES[text] ?? text;
  const times: number[] = [];
  let t = 0;
  let prev = "";
  let boundary = false;
  for (const c of marked) {
    if (c === "|") {
      boundary = true;
      continue;
    }
    if (times.length) {
      let dt = 52 + rnd() * 30; // innerhalb der Silbe: schnell
      if (boundary) dt += 55 + rnd() * 50; // neue Silbe
      if (c === " ") dt = 64 + rnd() * 24; // Daumen gleich auf die Leertaste
      if (prev === " ") dt += 135 + rnd() * 70; // zum nächsten Wort greifen
      if (c !== c.toLowerCase()) dt += 55; // Umschalttaste
      t += dt;
    }
    times.push(t);
    prev = c;
    boundary = false;
  }
  return times;
}

/** Schrittphase über den Weg: am Halt genau ein halber Doppelschritt mehr (Stand-nahe Pose) */
function phaseOf(stop: number, cycle: number) {
  const n = Math.max(1, Math.round(stop / cycle - 0.5)) + 0.5;
  return (D: number) => (D / stop) * n;
}

/** Flug eines Blatts von der Pfote zu seinem Platz: Schwung, Fallen, Pendeln, Kippen, Ausschweben */
function flight(dx: number, dy: number, w: number, k: number): Keyframe[] {
  const N = 36;
  const phase = k * 1.7;
  const sway = w * (0.38 + (k % 3) * 0.06);
  const turns = 1.25 + (k % 2) * 0.3;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const fade = Math.pow(1 - t, 1.25);
    const osc = Math.sin(2 * Math.PI * turns * t + phase);
    const px = 1 - Math.pow(1 - t, 2.2); // der Wurf trägt es schnell vom Arm weg
    const py = 1 - Math.pow(1 - t, 1.7); // dann sinkt es und schwebt aus
    const lift = -w * 0.5 * Math.sin(Math.PI * Math.min(1, t * 2.2)) * (1 - t); // kleiner Bogen nach oben am Anfang
    const x = dx * (1 - px) + sway * fade * osc;
    const y = dy * (1 - py) + lift;
    const rz = (k % 2 ? 1 : -1) * 40 * (1 - t) * (1 - t) + 15 * fade * Math.cos(2 * Math.PI * turns * t + phase);
    const rx = 36 * fade * Math.sin(2 * Math.PI * turns * t + phase + 0.7);
    const s = t < 0.1 ? 0.55 + 0.45 * Math.sin((t / 0.1) * (Math.PI / 2)) : 1;
    frames.push({
      offset: t,
      transform: `perspective(700px) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rz.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${s.toFixed(3)})`,
    });
  }
  return frames;
}

type Stage = "idle" | "walk" | "sitdown" | "seated" | "wind" | "throw" | "done";

export function StartWalk() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const sentence = t("Projektbasiertes Sprachenlernen", "Project-based language learning");
  const boxRef = useRef<HTMLDivElement>(null);
  const measRef = useRef<HTMLSpanElement>(null);
  const firstRowRef = useRef<HTMLSpanElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const standRef = useRef<HTMLDivElement>(null);
  const flyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const langRef = useRef<HTMLParagraphElement>(null);
  const btnRef = useRef<HTMLAnchorElement>(null);
  const [btnPos, setBtnPos] = useState<{ x: number; y: number } | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [typedN, setTypedN] = useState(0);
  const [typing, setTyping] = useState<"no" | "yes" | "done">("no");
  const [landed, setLanded] = useState(false);
  // erst loslegen, wenn die Schrift steht – sonst verschiebt das Nachmessen alles mitten im Lauf
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let on = true;
    void (document.fonts?.ready ?? Promise.resolve()).then(() => on && setFontsReady(true));
    return () => {
      on = false;
    };
  }, []);

  // Maße: Überschrift einmal in 100 px messen, daraus Schriftgröße und Zeilen
  useLayoutEffect(() => {
    const el = boxRef.current;
    const meas = measRef.current;
    if (!el || !meas) return;
    let lastW = -1;
    const measure = () => {
      const W = el.getBoundingClientRect().width;
      const node = meas.firstChild;
      if (!node || !W || Math.abs(W - lastW) < 1) return;
      lastW = W;
      const ml = meas.getBoundingClientRect().left;
      const n = sentence.length;
      const range = document.createRange();
      const left: number[] = [];
      for (let i = 0; i < n; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        left.push(range.getBoundingClientRect().left - ml);
      }
      const end = meas.getBoundingClientRect().width;
      const R100 = left.map((_, i) => (i + 1 < n ? left[i + 1] : end));
      const words: [number, number][] = [];
      for (let i = 0; i < n; i++) if (sentence[i] !== " " && (i === 0 || sentence[i - 1] === " ")) words.push([i, sentence.indexOf(" ", i) < 0 ? n : sentence.indexOf(" ", i)]);
      const w100 = (a: number, b: number) => R100[b - 1] - left[a];
      const m = Math.max(16, W * 0.05);
      const avail = W - 2 * m;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const k = K;
      let fs = Math.min(MAX_FS * rem, avail / (w100(0, n) / 100 + allow(k)));
      let rows: [number, number][] = [[0, n]];
      if (fs < MIN_SINGLE) {
        const longest = Math.max(...words.map(([a, b]) => w100(a, b)));
        fs = Math.min(Math.max(26, W * 0.08), avail / (longest / 100 + allow(k)));
        rows = balance(words, (a, b) => (w100(a, b) * fs) / 100, avail - allow(k) * fs);
      }
      const widest = Math.max(...rows.map(([a, b]) => (w100(a, b) * fs) / 100));
      const x0 = Math.max(m, (W - widest - allow(k) * fs) / 2);
      const H = fs * k;
      setGeo({ W, fs, k, x0, tx: x0 + allow(k) * fs, rowH: H * 1.02 + (rows.length > 1 ? fs * 0.3 : 0), top: 0, rows });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    void document.fonts?.ready.then(() => {
      lastW = -1;
      measure();
    });
    return () => ro.disconnect();
  }, [sentence]);

  // Oberkante der ersten Zeile nachmessen (hängt am Innenabstand)
  useLayoutEffect(() => {
    const el = boxRef.current;
    const row = firstRowRef.current;
    if (!geo || !el || !row) return;
    const top = row.getBoundingClientRect().top - el.getBoundingClientRect().top;
    if (Math.abs(top - geo.top) > 0.5) setGeo({ ...geo, top });
  }, [geo]);

  const H = geo ? geo.fs * geo.k : 0;
  const ww = H * WALK_AR;
  const sw = H * SEAT_W;
  const sh = H * SEAT_H;
  const lastRow = geo ? geo.rows.length - 1 : 0;
  const lineY = geo ? geo.top + (lastRow + 1) * geo.rowH : 0;
  const seatLeft = geo?.x0 ?? 0;
  const seatTop = lineY - sh * SEAT_GROUND;
  // Halt: genau dort, wo ihn das erste Bild des Hinsetzens neben dem Stapel zeigt
  const stopLeft = seatLeft + H * STOP_X;
  const walkTop = seatTop + H * STOP_Y;

  // Plätze der schwebenden Skizzen: zwischen Stapel und Überschrift der Situation Rooms, locker verstreut
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!geo || !geo.top || !el) return;
    const place = () => {
      const box = el.getBoundingClientRect();
      const rel = (r: DOMRect) => ({ l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top });
      const head = document.querySelector("#warum h2");
      const arrow = document.querySelector("[data-seam-arrow] > span");
      const W = geo.W;
      const m = Math.max(12, W * 0.03);
      const w = Math.max(58, Math.min(130, W * 0.075));
      const h = w * SKETCH_AR;
      const top = lineY + h * 0.75 + 10;
      const headTop = head ? rel(head.getBoundingClientRect()).t : top + 4 * h;
      // deutlicher Abstand zur Überschrift der Situation Rooms
      const bottom = Math.max(top + h * 0.8, headTop - h * 0.6 - Math.max(110, W * 0.1));
      const left = m + w / 2;
      // Desktop: links vom Pfeil; Handy: ganze Breite, am Pfeil vorbei
      const right = W < 640 ? W - m - w / 2 : Math.min(W - m - w / 2, Math.max(left + 3 * w, W * 0.44 - w * 0.5));
      const FX = [0.04, 0.3, 0.52, 0.77, 0.97, 0.2];
      const FY = [0.3, 0.92, 0.18, 0.7, 0.32, 0.55];
      // Knopf „Projektstunde ansehen“ im freien Gang rechts, auf der Höhe der Skizzen
      const btn = btnRef.current;
      const bw = btn?.offsetWidth ?? 200;
      const bh = btn?.offsetHeight ?? 44;
      const ar = arrow ? rel(arrow.getBoundingClientRect()) : null;
      // Handy: mittig unter dem Pfeil (rechts daneben ist kein Platz)
      const narrow = W < 640;
      const bx = narrow ? W / 2 : Math.min(W - m - bw / 2, W * 0.74);
      const by = narrow && ar ? ar.b + 14 + bh / 2 : (top + bottom) / 2;
      setBtnPos({ x: bx, y: by });
      const lang = langRef.current;
      const avoid = [
        ar,
        { l: bx - bw / 2, r: bx + bw / 2, t: by - bh / 2, b: by + bh / 2 },
        lang ? rel(lang.getBoundingClientRect()) : null,
      ].filter((r): r is { l: number; r: number; t: number; b: number } => !!r);
      setSlots(
        FX.map((fx, k) => {
          let x = left + (right - left) * fx;
          let y = top + (bottom - top) * FY[k];
          for (const a of avoid) {
            if (!(x + w / 2 > a.l - 12 && x - w / 2 < a.r + 12 && y + h / 2 > a.t - 12 && y - h / 2 < a.b + 12)) continue;
            const toLeft = x < (a.l + a.r) / 2;
            if (toLeft && a.l - 12 - w / 2 >= left) x = a.l - 12 - w / 2;
            else if (!toLeft && a.r + 12 + w / 2 <= W - m - w / 2) x = a.r + 12 + w / 2;
            else y = a.b + 12 + h / 2;
          }
          return { x, y, w };
        }),
      );
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [geo, lineY]);

  // Ablauf starten, sobald der Start im Bild ist (einmal)
  useEffect(() => {
    if (reduced || !geo || !slots || !fontsReady || stage !== "idle") return;
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          setStage("walk");
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced, geo, slots, fontsReady, stage]);

  // Gehen: von rechts außerhalb bis vor den Stapel, die letzten Schritte sanft abbremsen
  useEffect(() => {
    if (stage !== "walk" || !geo) return;
    const walker = walkerRef.current;
    const sheet = sheetRef.current;
    const stand = standRef.current;
    if (!walker || !sheet || !stand) return;
    const startLeft = geo.W + ww * 0.05;
    const dist = startLeft - stopLeft;
    const cycle = STRIDE * H;
    const v = (CYCLES * cycle) / 1000;
    const ramp = Math.min(dist, cycle * 0.5);
    const t1 = (dist - ramp) / v;
    const t2 = t1 + (2 * ramp) / v;
    const stepOf = phaseOf(dist, cycle);
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const tt = now - t0;
      const D = tt < t1 ? tt * v : tt < t2 ? dist - ramp + ramp * (1 - (1 - (tt - t1) / (t2 - t1)) ** 2) : dist;
      walker.style.transform = `translateX(${(startLeft - D - stopLeft).toFixed(2)}px)`;
      const f = ((Math.round(stepOf(D) * FRAMES) % FRAMES) + FRAMES) % FRAMES;
      sheet.style.transform = `translateX(${(-f * 100) / FRAMES}%)`;
      if (tt >= t2) {
        sheet.style.visibility = "hidden";
        stand.style.visibility = "visible";
        window.setTimeout(() => setStage("sitdown"), 140);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // Hinsetzen: umdrehen, zurückrutschen, sitzen – Bild für Bild; das Tippen beginnt, sobald er sich setzt
  const sdRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (stage !== "sitdown") return;
    const sheet = sdRef.current;
    if (!sheet) return;
    const ids: number[] = [];
    let at = 120;
    for (let k = 1; k < SD_FRAMES; k++) {
      ids.push(
        window.setTimeout(() => {
          sheet.style.transform = `translateX(${(-k * 100) / SD_FRAMES}%)`;
          if (k === 10) setTyping("yes"); // er sitzt schon fast – der Textanfang ist frei
        }, at),
      );
      at += k <= 6 ? SD_TURN : SD_SIT;
    }
    ids.push(window.setTimeout(() => setStage("seated"), at));
    return () => ids.forEach((i) => window.clearTimeout(i));
  }, [stage]);

  // Tippen: Anschlag für Anschlag nach dem Tastatur-Rhythmus
  useEffect(() => {
    if (typing !== "yes") return;
    const times = keystrokes(sentence);
    const t0 = performance.now();
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const tt = now - t0;
      let n = last;
      while (n < times.length && times[n] <= tt) n++;
      if (n !== last) {
        last = n;
        setTypedN(n);
      }
      if (n >= times.length) {
        setTyping("done");
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [typing, sentence]);

  // Werfen: kurz nachdem die Überschrift steht, holt er aus und wirft die Skizzen
  const flights = useRef<Animation[]>([]);
  useEffect(() => () => flights.current.forEach((a) => a.cancel()), []);
  const thrown = useRef(false);
  const throwIds = useRef<number[]>([]);
  useEffect(() => () => throwIds.current.forEach((i) => window.clearTimeout(i)), []);
  useEffect(() => {
    if (typing !== "done" || stage !== "seated" || !slots || thrown.current) return;
    thrown.current = true; // einmal – die Abfolge läuft weiter, auch wenn sich die Stufe ändert
    const ids = throwIds.current;
    ids.push(window.setTimeout(() => setStage("wind"), 650));
    ids.push(
      window.setTimeout(() => {
        setStage("throw");
        const px = seatLeft + sw * PAW_THROW[0];
        const py = seatTop + sh * PAW_THROW[1];
        let done = 0;
        slots.forEach((s, k) => {
          const el = flyRefs.current[k];
          if (!el) return;
          el.style.opacity = "1";
          const a = el.animate(flight(px - s.x, py - s.y, s.w, k), { duration: 1750 + k * 140, delay: k * 70, easing: "linear", fill: "backwards" });
          flights.current.push(a);
          a.onfinish = () => {
            done++;
            if (done === slots.length) setLanded(true);
          };
        });
      }, 650 + 300),
    );
    ids.push(window.setTimeout(() => setStage("done"), 650 + 300 + 380));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typing, stage, slots]);

  // ändert sich die Größe mitten im Ablauf, gilt das Endbild
  const lastW = useRef(0);
  useEffect(() => {
    if (!geo) return;
    if (lastW.current && Math.abs(lastW.current - geo.W) > 40 && stage !== "idle" && stage !== "done") {
      setStage("done");
      setTyping("done");
      setTypedN(sentence.length);
      setLanded(true);
    }
    lastW.current = geo.W;
  }, [geo, stage, sentence]);

  const final = reduced || stage === "done";
  const seated = final || stage === "seated" || stage === "wind" || stage === "throw";
  const n = reduced ? sentence.length : typedN;
  const caretOn = !reduced && typing !== "no";
  const caretRow = geo ? geo.rows.reduce((k, [a], r) => (a <= n ? r : k), 0) : 0;
  const rows = geo?.rows ?? [[0, sentence.length] as [number, number]];
  const sketchesShown = reduced || stage === "throw" || stage === "done";
  // Bild im Sitz-Streifen: 0–7 zeichnen (Schleife), 8 ausholen, 9 werfen
  const seatFrame = stage === "wind" ? 8 : stage === "throw" ? 9 : -1;

  return (
    <div ref={boxRef} className="relative w-full select-none overflow-x-clip pb-[clamp(5rem,10vw,8.5rem)] pt-[clamp(2.75rem,5.5vw,5.5rem)]">
      {/* Messsatz (100 px, gleiche Schrift) */}
      <span ref={measRef} aria-hidden="true" className="invisible absolute left-0 top-0 whitespace-pre font-serif text-[100px] font-medium tracking-[-0.025em]">
        {sentence}
      </span>

      <h1 className="relative font-serif font-medium leading-none tracking-[-0.025em] text-[#1C120C]" style={{ fontSize: geo?.fs ?? "clamp(1.85rem,4.2vw,4rem)" }}>
        <span className="sr-only">{sentence}</span>
        {rows.map(([a, b], r) => (
          <span key={a} ref={r === 0 ? firstRowRef : undefined} aria-hidden="true" className="relative block" style={{ height: geo ? geo.rowH : "2.9em" }}>
            {/* die Linie */}
            <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[linear-gradient(90deg,transparent_0%,rgba(58,36,24,0.3)_9%,rgba(58,36,24,0.3)_91%,transparent_100%)]" />
            <span className="absolute whitespace-pre" style={{ left: geo?.tx ?? "5%", bottom: `${TEXT_LIFT}em` }}>
              {sentence.slice(a, Math.min(b, n))}
              {r === caretRow && caretOn && (
                <span className={`sw-caret ml-[0.03em] inline-block h-[0.78em] w-[0.055em] translate-y-[0.06em] rounded-full bg-[#F26A21] ${typing === "done" ? "sw-fade" : ""}`} />
              )}
            </span>
          </span>
        ))}
      </h1>

      {/* Unter dem Strich, ganz dezent: die Sprachen */}
      <p
        ref={langRef}
        className={`absolute font-medium uppercase leading-[1.5] tracking-[0.12em] text-[#4A2A18]/55 sm:tracking-[0.18em] transition-opacity duration-700 ${reduced || typing === "done" ? "opacity-100" : "opacity-0"}`}
        style={{ left: geo ? (geo.rows.length > 1 ? Math.max(16, geo.W * 0.05) : geo.tx) : "5%", top: lineY + (geo ? Math.max(8, geo.fs * 0.16) : 8), fontSize: geo ? Math.max(11.5, Math.min(14, geo.fs * 0.19)) : 12, maxWidth: geo ? geo.W - (geo.rows.length > 1 ? Math.max(16, geo.W * 0.05) : geo.tx) - 12 : undefined }}
      >
        {t("Deutsch · Englisch · Spanisch · Französisch", "German · English · Spanish · French")}
      </p>

      {/* Zur Projektstunde – im freien Gang rechts, auf der Höhe der Skizzen */}
      <a
        ref={btnRef}
        href="#konzept"
        className={`absolute z-20 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-white/90 px-5 py-2.5 text-sm font-semibold text-[#C2410C] shadow-[0_12px_30px_rgba(194,65,12,0.16)] ring-1 ring-[#F26A21]/25 backdrop-blur transition duration-500 hover:bg-white hover:text-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C] ${btnPos && (reduced || landed || stage === "done") ? "opacity-100" : "pointer-events-none opacity-0"}`}
        style={{ left: btnPos?.x ?? 0, top: btnPos?.y ?? 0 }}
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
          <path d="M6.5 4.2v11.6L15.5 10z" fill="currentColor" />
        </svg>
        {t("Projektstunde ansehen", "Watch a project lesson")}
      </a>

      {geo && (
        <>
          {/* Der Stapel steht schon da – sitzt Lenguini, zeigt das Sitzbild ihn mit Stapel */}
          <div aria-hidden="true" className="absolute" style={{ left: seatLeft, top: seatTop, width: sw, height: sh }}>
            <span className="absolute rounded-[50%] bg-[#3a2418]/22 blur-[4px]" style={{ left: sw * 0.02, width: sw * 0.95, top: sh * SEAT_GROUND - sh * 0.03, height: sh * 0.06 }} />
            <div className={`absolute inset-0 bg-[url('/lenguini/seat-pile.webp')] bg-[length:100%_100%] bg-no-repeat ${!seated && (stage === "idle" || stage === "walk") ? "" : "opacity-0"}`} />
            <div className={`absolute inset-0 overflow-hidden ${seated ? "" : "opacity-0"}`}>
              <div
                className={`h-full w-[1000%] bg-[url('/lenguini/seat-draw.webp')] bg-[length:100%_100%] bg-no-repeat ${seatFrame < 0 && !reduced ? "sw-draw" : ""}`}
                style={seatFrame >= 0 ? { transform: `translateX(${-seatFrame * 10}%)` } : undefined}
              />
            </div>
            {/* beim Ausholen: die Skizzen in der Pfote */}
            {stage === "wind" && (
              <div className="absolute" style={{ left: sw * PAW_WIND[0], top: sh * PAW_WIND[1], width: H * 0.24, transform: "translate(-50%, -60%) rotate(-18deg)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/lenguini/sketch-zukunft.webp" alt="" width={680} height={408} className="block w-full rounded-[2px] shadow-[0_6px_14px_rgba(70,35,15,0.25)]" />
              </div>
            )}
          </div>

          {/* Hinsetzen (mit Stapel) */}
          {stage === "sitdown" && (
            <div aria-hidden="true" className="absolute overflow-hidden" style={{ left: seatLeft, top: seatTop + H * SD_TOP, width: H * SD_W, height: H * SD_H }}>
              <div ref={sdRef} className="h-full bg-[url('/lenguini/sit-down.webp')] bg-[length:100%_100%] bg-no-repeat" style={{ width: `${SD_FRAMES * 100}%` }} />
            </div>
          )}

          {/* Lenguini auf dem Weg zum Stapel */}
          {!seated && stage !== "sitdown" && (
            <div ref={walkerRef} aria-hidden="true" className={`absolute ${stage === "idle" ? "invisible" : ""}`} style={{ left: stopLeft, top: walkTop, width: ww, height: H, transform: `translateX(${geo.W + ww * 0.05 - stopLeft}px)` }}>
              <span className="absolute rounded-[50%] bg-[#3a2418]/22 blur-[3px]" style={{ left: ww * 0.25, width: ww * 0.5, top: H * FEET - H * 0.025, height: H * 0.05 }} />
              <div className="absolute inset-0 overflow-hidden">
                <div ref={sheetRef} className="h-full w-[1600%] bg-[url('/lenguini/walk-pad.webp')] bg-[length:100%_100%] bg-no-repeat" />
                <div ref={standRef} className="invisible absolute inset-0 bg-[url('/lenguini/walk-pad-stand.webp')] bg-[length:100%_100%] bg-no-repeat" />
              </div>
            </div>
          )}
        </>
      )}

      {/* Die Skizzen der sechs Räume */}
      {slots &&
        SKETCHES.map((room, k) => {
          const s = slots[k];
          return (
            <div key={room} aria-hidden="true" className="pointer-events-none absolute z-30" style={{ left: s.x - s.w / 2, top: s.y - (s.w * SKETCH_AR) / 2, width: s.w }}>
              <div ref={(el) => void (flyRefs.current[k] = el)} style={{ opacity: sketchesShown ? 1 : 0 }}>
                <div className={landed && !reduced ? "sw-float" : ""} style={{ animationDelay: `${-k * 1.3}s`, animationDuration: `${4.6 + (k % 3) * 0.7}s` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/lenguini/sketch-${room}.webp`}
                    alt=""
                    width={680}
                    height={408}
                    decoding="async"
                    className="block w-full rounded-[2px] shadow-[0_10px_22px_rgba(70,35,15,0.2)]"
                    style={{ transform: `rotate(${TILT[k]}deg)` }}
                  />
                </div>
              </div>
            </div>
          );
        })}

      <style>{`
        .sw-draw { animation: swDraw 0.9s steps(8) infinite; }
        @keyframes swDraw { to { transform: translateX(-80%); } }
        .sw-fade { animation: swBlink 1.05s steps(1) 4, swOut 0.4s 4.2s forwards; }
        @keyframes swBlink { 50% { opacity: 0; } }
        @keyframes swOut { to { opacity: 0; } }
        .sw-float { animation: swFloat 5s ease-in-out infinite; }
        @keyframes swFloat { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-5px) rotate(1.2deg); } }
        [data-motion="reduce"] .sw-caret { display: none; }
        [data-motion="reduce"] .sw-draw, [data-motion="reduce"] .sw-float { animation: none; }
      `}</style>
    </div>
  );
}
