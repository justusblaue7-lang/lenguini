"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";

/**
 * Start der Seite: Lenguini (aus der Raum-Engine, Pose „walkCarry“) schleppt einen schweren Stapel
 * Sprachbücher (Deutsch, Englisch, Spanisch, Französisch – jeder Rücken mit Flagge und Namen) von
 * links nach rechts über eine schlichte Linie. Man sieht ihm die Last an: er lehnt sich zurück,
 * stapft mit gebeugten Knien, der Stapel wackelt, die Augen sind halb zu, ein Schweißtropfen fliegt.
 *
 * Hinter ihm wird die Überschrift „Sprachbildung durch Projekte“ getippt – Anschlag für Anschlag mit
 * Schreibmarke, die ihm folgt. Nach dem ersten Wort hält er einmal an und verschnauft (die
 * Schreibmarke blinkt), dann geht es weiter. Am Ende steht er rechts neben dem Satz.
 *
 * Der Gang ist echt: die Bilder folgen dem zurückgelegten Weg (16 je Doppelschritt, Schrittlänge
 * aus Kamera und Pose berechnet), an beiden Haltepunkten kommt er genau in der Stand-Pose an.
 * Passt die Überschrift nicht in eine Zeile (Handy), bricht sie in ausgewogene Zeilen mit je einer
 * Linie um; am Zeilenende geht er rechts hinaus und links auf der nächsten Linie wieder herein.
 * Ohne Bewegung zeigt die Seite das Endbild.
 */

// Bilder: public/lenguini/carry.webp (16 Bilder je 387 × 480), carry-stand.webp
const SPRITE = 387 / 480; // Breite : Höhe eines Bildes
const FRAMES = 16;
const STRIDE = 0.319; // Weg je Doppelschritt auf dem Bildschirm (Bildhöhen) – Fuß bleibt am Boden
const CYCLES = 2.2; // Doppelschritte pro Sekunde – schwer beladen, aber stetig
const CYCLES_ROWS = 2.5; // auf dem Handy (mehrere Zeilen) etwas zügiger
const K = 3.0; // Bildhöhe : Schriftgröße
const K_ROWS = 3.6; // auf dem Handy etwas größer – Flaggen lesbar, Wege kürzer
const BACK = 0.37; // Schreibmarke direkt hinter ihm (Anteil der Bildbreite)
const FRONT = 0.992; // vorderster Punkt (Bücherstapel)
const FEET = 0.973; // Fußsohle im Bild (Anteil der Höhe)
const CARET_GAP = 0.08; // em zwischen Schreibmarke und ihm
const END = 0.2; // nach dem letzten Buchstaben noch ein Stück weiter (Schwanz frei vom Satz), Anteil der Bildbreite
/** em, die er rechts vom Satz braucht */
const allow = (k: number) => (FRONT - BACK + END) * SPRITE * k + CARET_GAP + 0.12;
const MAX_FS = 4.6; // rem – wächst mit der Desktop-Skalierung (globals.css)
const MIN_SINGLE = 27; // kleiner wird die eine Zeile nicht – dann mehrere Zeilen
const TEXT_LIFT = 0.2; // em zwischen Unterkante der Zeile und Linie (Platz für Unterlängen)
const BREATH = 900; // ms Verschnaufen nach dem ersten Wort
const DROP: [number, number] = [0.31, 0.16]; // Schläfe, an der der Schweißtropfen sitzt (Anteile des Bilds)

interface Geo {
  W: number;
  fs: number;
  /** Bildhöhe : Schriftgröße */
  k: number;
  x0: number;
  rowH: number;
  top: number; // Oberkante der ersten Zeile im Rahmen
  rows: [number, number][]; // Zeichenbereiche [a, b)
  /** rechte Kante jedes Zeichens, relativ zum Zeilenanfang (px) */
  right: number[];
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

interface Seg {
  t0: number;
  t1: number;
  d0: number;
  d1: number;
  /** "in": anfahren, "out": abbremsen (quadratisch) */
  ease?: "in" | "out";
}

/** Ablauf: Wegstücke (Weg D über die Zeit), Anschläge, Haltepunkte */
function plan(sentence: string, g: Geo) {
  const H = g.fs * g.k;
  const sw = H * SPRITE;
  const v0 = ((g.rows.length > 1 ? CYCLES_ROWS : CYCLES) * STRIDE * H) / 1000; // px/ms
  const ramp = STRIDE * H * 0.5; // Weg zum Abbremsen bzw. Anfahren: ein halber Doppelschritt
  const gap = CARET_GAP * g.fs;
  const segs: Seg[] = [];
  const ev: { t: number; n: number }[] = [];
  const rowsD: { R: number; bIn: number; len: number }[] = [];
  const stops: number[] = [];
  let t = 0;
  let d = 0;
  let moving = false; // fährt er schon (sonst erst anfahren)?
  const push = (to: number, ease?: "in" | "out") => {
    if (to <= d) return;
    const dt = ((ease ? 2 : 1) * (to - d)) / v0;
    segs.push({ t0: t, t1: t + dt, d0: d, d1: to, ease });
    t += dt;
    d = to;
  };
  /** bis `to` gehen; mit stop: dort sanft anhalten */
  const go = (to: number, stop = false) => {
    if (to <= d) return;
    if (!moving) {
      const a = Math.min(to, d + ramp);
      push(a, "in");
      moving = true;
    }
    if (stop) {
      push(Math.max(d, to - ramp));
      push(to, "out");
      moving = false;
      stops.push(to);
    } else push(to);
  };
  const hold = (ms: number) => {
    segs.push({ t0: t, t1: t + ms, d0: d, d1: d });
    t += ms;
  };
  const firstWordEnd = sentence.indexOf(" ") - 1;
  moving = true; // er kommt schon gehend ins Bild
  g.rows.forEach(([a, b], r) => {
    const last = r === g.rows.length - 1;
    const bIn = -sw * 1.05 + BACK * sw;
    const bOut = last ? g.x0 + g.right[b - 1] + gap + END * sw : g.W + BACK * sw + 6;
    const R = d;
    rowsD.push({ R, bIn, len: bOut - bIn });
    for (let i = a; i < b; i++) {
      const at = R + g.x0 + g.right[i] + gap - bIn;
      if (i === firstWordEnd) {
        // kurz vor dem Wortende abbremsen, nach dem letzten Buchstaben stehen bleiben, verschnaufen
        go(at + 1, true);
        ev.push({ t: t - 1, n: i + 1 });
        hold(BREATH);
        continue;
      }
      go(at);
      ev.push({ t, n: i + 1 });
    }
    if (last) go(R + bOut - bIn, true);
    else {
      go(R + bOut - bIn); // rechts hinaus …
      ev.push({ t, n: g.rows[r + 1][0] }); // … und weiter auf der nächsten Linie
    }
  });
  // Anschläge nach der Zeit ordnen (beim Abbremsen liegen sie dichter am Halt)
  ev.sort((x, y) => x.t - y.t);
  return { segs, ev, rowsD, stops, end: t };
}

/** Schrittphase über den Weg: an jedem Haltepunkt genau ein ganzer Doppelschritt (Stand-Pose) */
function phaseOf(stops: number[], cycle: number) {
  const pts: [number, number][] = [[0, 0]];
  for (const s of stops) {
    const [d0, p0] = pts[pts.length - 1];
    pts.push([s, p0 + Math.max(1, Math.round((s - d0) / cycle))]);
  }
  return (D: number) => {
    for (let i = 1; i < pts.length; i++) {
      const [d0, p0] = pts[i - 1];
      const [d1, p1] = pts[i];
      if (D <= d1) return p0 + ((D - d0) / (d1 - d0)) * (p1 - p0);
    }
    const [dl, pl] = pts[pts.length - 1];
    return pl + (D - dl) / cycle;
  };
}

export function StartWalk() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const sentence = t("Sprachbildung durch Projekte", "Language learning through projects");
  const boxRef = useRef<HTMLDivElement>(null);
  const measRef = useRef<HTMLSpanElement>(null);
  const firstRowRef = useRef<HTMLSpanElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const standRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [phase, setPhase] = useState<"idle" | "walking" | "done">("idle");
  const [typedN, setTypedN] = useState(0);
  const [pausing, setPausing] = useState(false);
  // erst loslaufen, wenn die Schrift steht – sonst verschiebt das Nachmessen sein Ziel mitten im Lauf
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
      let k = K;
      let fs = Math.min(MAX_FS * rem, avail / (w100(0, n) / 100 + allow(k)));
      let rows: [number, number][] = [[0, n]];
      if (fs < MIN_SINGLE) {
        k = K_ROWS;
        const longest = Math.max(...words.map(([a, b]) => w100(a, b)));
        fs = Math.min(Math.max(26, W * 0.084), avail / (longest / 100 + allow(k)));
        rows = balance(words, (a, b) => (w100(a, b) * fs) / 100, avail - allow(k) * fs);
      }
      const right = R100.map((r, i) => {
        const row = rows.find(([a, b]) => i >= a && i < b) ?? rows[0];
        return ((r - left[row[0]]) * fs) / 100;
      });
      const widest = Math.max(...rows.map(([a, b]) => (w100(a, b) * fs) / 100));
      const x0 = Math.max(m, (W - widest - allow(k) * fs) / 2);
      const H = fs * k;
      setGeo({ W, fs, k, x0, rowH: H + (rows.length > 1 ? fs * 0.35 : 0), top: 0, rows, right });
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

  // Ablauf starten, sobald der Start im Bild ist (einmal)
  useEffect(() => {
    if (reduced || !geo || !fontsReady || phase !== "idle") return;
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          setPhase("walking");
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced, geo, fontsReady, phase]);

  const H = geo ? geo.fs * geo.k : 0;
  const sw = H * SPRITE;
  const groundY = (r: number) => (geo ? geo.top + (r + 1) * geo.rowH : 0);
  const lastRow = geo ? geo.rows.length - 1 : 0;
  const finalLeft = geo ? geo.x0 + geo.right[geo.rows[lastRow][1] - 1] + CARET_GAP * geo.fs + (END - BACK) * sw : 0;
  const finalTop = groundY(lastRow) - H * FEET;

  useEffect(() => {
    if (phase !== "walking" || !geo) return;
    const walker = walkerRef.current;
    const sheet = sheetRef.current;
    const stand = standRef.current;
    if (!walker || !sheet || !stand) return;
    const { segs, ev, rowsD, stops, end } = plan(sentence, geo);
    const stepOf = phaseOf(stops, STRIDE * H);
    let raf = 0;
    let lastN = 0;
    let lastPause = false;
    const t0 = performance.now();
    const tick = (now: number) => {
      const tt = now - t0;
      const seg = segs.find((s) => tt < s.t1) ?? segs[segs.length - 1];
      let u = Math.min(1, Math.max(0, (tt - seg.t0) / (seg.t1 - seg.t0)));
      if (seg.ease === "out") u = 1 - (1 - u) * (1 - u);
      else if (seg.ease === "in") u = u * u;
      const D = seg.d0 + (seg.d1 - seg.d0) * u;
      const paused = seg.d0 === seg.d1 || tt >= end;
      let r = rowsD.findIndex((x) => D <= x.R + x.len + 0.01);
      if (r < 0) r = rowsD.length - 1;
      const left = rowsD[r].bIn + (D - rowsD[r].R) - BACK * sw;
      walker.style.transform = `translate(${(left - finalLeft).toFixed(2)}px, ${(groundY(r) - groundY(lastRow)).toFixed(1)}px)`;
      const f = ((Math.round(stepOf(D) * FRAMES) % FRAMES) + FRAMES) % FRAMES;
      sheet.style.transform = `translateX(${(-f * 100) / FRAMES}%)`;
      sheet.style.visibility = paused ? "hidden" : "visible";
      stand.style.visibility = paused ? "visible" : "hidden";
      let n = 0;
      for (const e of ev) {
        if (e.t > tt) break;
        n = e.n;
      }
      if (n !== lastN) {
        lastN = n;
        setTypedN(n);
      }
      if (paused !== lastPause) {
        lastPause = paused;
        setPausing(paused);
      }
      if (tt >= end) {
        setPhase("done");
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      walker.style.transform = "";
      sheet.style.cssText = "";
      stand.style.cssText = "";
    };
    // Maße sind beim Start festgelegt; ändert sich die Größe mitten im Lauf, gilt das Endbild
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const lastW = useRef(0);
  useEffect(() => {
    if (!geo) return;
    if (lastW.current && Math.abs(lastW.current - geo.W) > 40 && phase === "walking") setPhase("done");
    lastW.current = geo.W;
  }, [geo, phase]);
  // ändert sich die Schriftgröße trotzdem mitten im Lauf, gilt das Endbild (kein Sprung)
  const lastFs = useRef(0);
  useEffect(() => {
    if (!geo) return;
    if (lastFs.current && Math.abs(lastFs.current - geo.fs) > 0.5 && phase === "walking") setPhase("done");
    lastFs.current = geo.fs;
  }, [geo, phase]);

  const walking = phase === "walking";
  const finished = phase === "done" || reduced;
  const hidden = phase === "idle" && !reduced;
  const n = finished ? sentence.length : typedN;
  // Zeile mit der Schreibmarke: die letzte, die schon begonnen hat (nach dem Wagenrücklauf die neue)
  const caretRow = geo ? geo.rows.reduce((k, [a], r) => (a <= n ? r : k), 0) : 0;
  const rows = geo?.rows ?? [[0, sentence.length] as [number, number]];

  return (
    <div ref={boxRef} className="relative w-full select-none overflow-hidden pb-[clamp(5rem,10vw,8.5rem)] pt-[clamp(2.75rem,5.5vw,5.5rem)]">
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
            <span className="absolute whitespace-pre" style={{ left: geo?.x0 ?? "5%", bottom: `${TEXT_LIFT}em` }}>
              {sentence.slice(a, Math.min(b, n))}
              {r === caretRow && (
                <span
                  className={`sw-caret ml-[0.03em] inline-block h-[0.78em] w-[0.055em] translate-y-[0.06em] rounded-full bg-[#F26A21] ${walking && !pausing ? "" : "sw-blink"} ${finished ? "sw-fade" : ""} ${hidden ? "invisible" : ""}`}
                />
              )}
            </span>
          </span>
        ))}
      </h1>

      {/* Lenguini mit seinem Bücherstapel */}
      {geo && (
        <div ref={walkerRef} aria-hidden="true" className={`absolute left-0 top-0 ${hidden ? "invisible" : ""}`} style={{ left: finalLeft, top: finalTop, width: sw, height: H }}>
          <span className="absolute rounded-[50%] bg-[#3a2418]/22 blur-[3px]" style={{ left: sw * 0.3, width: sw * 0.55, top: H * FEET - H * 0.025, height: H * 0.05 }} />
          <div className="absolute inset-0 overflow-hidden">
            <div ref={sheetRef} className={`h-full w-[1600%] bg-[url('/lenguini/carry.webp')] bg-[length:100%_100%] bg-no-repeat ${walking ? "" : "invisible"}`} />
            <div ref={standRef} className={`absolute inset-0 bg-[url('/lenguini/carry-stand.webp')] bg-[length:100%_100%] bg-no-repeat ${walking ? "invisible" : ""}`} />
          </div>
          {/* Schweißtropfen an der Schläfe: fliegt beim Gehen immer wieder nach hinten weg */}
          <svg viewBox="0 0 10 14" className={`absolute ${walking ? "sw-sweat" : ""}`} style={{ left: sw * DROP[0], top: H * DROP[1], width: H * 0.036, height: H * 0.05 }}>
            <path d="M5 0.6C3.2 3.6 1 6.4 1 9a4 4 0 0 0 8 0c0-2.6-2.2-5.4-4-8.4z" fill="#BFE3F7" stroke="#5DA9D6" strokeWidth="0.9" />
            <path d="M3.3 8.6c0-1 .5-2 1.2-2.9" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" />
          </svg>
        </div>
      )}

      <style>{`
        .sw-blink { animation: swBlink 1.05s steps(1) infinite; }
        .sw-fade { animation: swBlink 1.05s steps(1) 4, swOut 0.4s 4.2s forwards; }
        @keyframes swBlink { 50% { opacity: 0; } }
        @keyframes swOut { to { opacity: 0; } }
        .sw-sweat { animation: swSweat 1.6s ease-in infinite; }
        @keyframes swSweat {
          0%, 30% { transform: translate(0, 0) rotate(0deg) scale(0.6); opacity: 0; }
          42% { transform: translate(0, 0) rotate(-8deg) scale(1); opacity: 1; }
          100% { transform: translate(-160%, 90%) rotate(-40deg) scale(0.85); opacity: 0; }
        }
        [data-motion="reduce"] .sw-caret { display: none; }
        [data-motion="reduce"] .sw-sweat { animation: none; }
      `}</style>
    </div>
  );
}
