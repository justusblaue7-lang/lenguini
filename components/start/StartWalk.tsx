"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";

/**
 * Start der Seite: Lenguini (aus der Raum-Engine, Pose „walkLaptop“, zum Betrachter gedreht) läuft
 * auf einer schlichten Linie von links herein und tippt dabei auf seinem Laptop die Überschrift
 * „Projektbasierte Sprachbildung für jeden“. Die Buchstaben stehen auf derselben Linie und
 * erscheinen direkt hinter ihm – die Schreibmarke folgt ihm. Natürlicher Rhythmus: Tempo je Wort
 * leicht verschieden, kurzes Zögern nach den ersten beiden Wörtern (er bleibt stehen), einmal ein
 * Tippfehler, der gleich korrigiert wird.
 *
 * Passt der Satz nicht in eine Zeile (Handy), bricht er in ausgewogene Zeilen mit je einer Linie
 * um; am Zeilenende läuft Lenguini rechts hinaus und links auf der nächsten Linie wieder herein
 * (wie ein Wagenrücklauf). Am Ende steht er rechts neben dem Satz; ohne Bewegung zeigt die Seite
 * dieses Endbild.
 */

const SPRITE = 422 / 640; // Breite : Höhe eines Bildes
const K = 2.7; // Bildhöhe : Schriftgröße
const BACK = 0.36; // Schreibmarke direkt hinter ihm (Anteil der Bildbreite)
const FRONT = 0.99; // vorderster Punkt (Laptop)
const FEET = 0.9875; // Fußsohle im Bild (Anteil der Höhe)
const CARET_GAP = 0.08; // em zwischen Schreibmarke und ihm
const END = 0.24; // nach dem letzten Buchstaben noch ein Stück weiter (Schwanz frei vom Satz), Anteil der Bildbreite
const ALLOW = (FRONT - BACK + END) * SPRITE * K + CARET_GAP + 0.12; // em, die er rechts vom Satz braucht
const MAX_FS = 4.1; // rem – wächst mit der Desktop-Skalierung (globals.css)
const MIN_SINGLE = 27; // kleiner wird die eine Zeile nicht – dann mehrere Zeilen
const TEXT_LIFT = 0.2; // em zwischen Unterkante der Zeile und Linie (Platz für Unterlängen)
const CADENCE = 1.12; // Bildhöhen pro Sekunde

interface Geo {
  W: number;
  fs: number;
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

/** Ablauf: Wegstücke (Weg D über die Zeit, Stillstand = gleiches D) und getippter Text */
function plan(sentence: string, g: Geo) {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const NEAR: Record<string, string> = { n: "m", e: "r", r: "t", i: "o", a: "s", d: "f", g: "h", o: "p", s: "d", h: "j", l: "k", t: "z", u: "z", y: "t" };
  const H = g.fs * K;
  const sw = H * SPRITE;
  const v0 = (CADENCE * H) / 1000; // px/ms
  const gap = CARET_GAP * g.fs;
  const segs: { t0: number; t1: number; d0: number; d1: number }[] = [];
  const ev: { t: number; s: string }[] = [];
  const rowsD: { R: number; bIn: number; len: number }[] = [];
  let t = 0;
  let d = 0;
  const walk = (to: number, v: number) => {
    if (to <= d) return;
    const dt = (to - d) / v;
    segs.push({ t0: t, t1: t + dt, d0: d, d1: to });
    t += dt;
    d = to;
  };
  const hold = (ms: number) => {
    segs.push({ t0: t, t1: t + ms, d0: d, d1: d });
    t += ms;
  };
  const wordEnds = [...sentence].map((c, i) => (c !== " " && sentence[i + 1] === " " ? i : -1)).filter((i) => i >= 0);
  const typo = sentence.length - 3;
  let vf = 1;
  g.rows.forEach(([a, b], r) => {
    const last = r === g.rows.length - 1;
    const bIn = -sw * 1.05 + BACK * sw;
    const bOut = last ? g.x0 + g.right[b - 1] + gap + END * sw : g.W + BACK * sw + 6;
    rowsD.push({ R: d, bIn, len: bOut - bIn });
    const R = d;
    for (let i = a; i < b; i++) {
      if (sentence[i] === " ") vf = 0.9 + rnd() * 0.24;
      walk(R + g.x0 + g.right[i] + gap - bIn, v0 * vf);
      const prefix = sentence.slice(0, i);
      if (i === typo && NEAR[sentence[i]]) {
        ev.push({ t, s: prefix + NEAR[sentence[i]] });
        hold(320 + rnd() * 70);
        ev.push({ t, s: prefix });
        hold(130 + rnd() * 50);
      }
      ev.push({ t, s: sentence.slice(0, i + 1) });
      if (i === wordEnds[0]) hold(380 + rnd() * 80);
      if (i === wordEnds[1]) hold(520 + rnd() * 100);
    }
    // weiter: rechts hinaus zur nächsten Zeile – bzw. am Ende noch ein paar Schritte
    walk(R + bOut - bIn, last ? v0 * 0.85 : v0 * 1.25);
    if (!last) ev.push({ t, s: sentence.slice(0, g.rows[r + 1][0]) });
  });
  return { segs, ev, rowsD, end: t };
}

export function StartWalk() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const sentence = t("Projektbasierte Sprachbildung für jeden", "Project-based language learning for everyone");
  const boxRef = useRef<HTMLDivElement>(null);
  const measRef = useRef<HTMLSpanElement>(null);
  const firstRowRef = useRef<HTMLSpanElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const standRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [phase, setPhase] = useState<"idle" | "walking" | "done">("idle");
  const [typed, setTyped] = useState("");
  const [pausing, setPausing] = useState(false);

  // Maße: Satz einmal in 100 px messen, daraus Schriftgröße und Zeilen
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
      let fs = Math.min(MAX_FS * rem, avail / (w100(0, n) / 100 + ALLOW));
      let rows: [number, number][] = [[0, n]];
      if (fs < MIN_SINGLE) {
        const longest = Math.max(...words.map(([a, b]) => w100(a, b)));
        fs = Math.min(Math.max(26, W * 0.084), avail / (longest / 100 + ALLOW));
        rows = balance(words, (a, b) => (w100(a, b) * fs) / 100, avail - ALLOW * fs);
      }
      const right = R100.map((r, i) => {
        const row = rows.find(([a, b]) => i >= a && i < b) ?? rows[0];
        return ((r - left[row[0]]) * fs) / 100;
      });
      const widest = Math.max(...rows.map(([a, b]) => ((w100(a, b) * fs) / 100)));
      const x0 = Math.max(m, (W - widest - ALLOW * fs) / 2);
      const H = fs * K;
      setGeo({ W, fs, x0, rowH: H + (rows.length > 1 ? fs * 0.35 : 0), top: 0, rows, right });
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
    if (reduced || !geo || phase !== "idle") return;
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
  }, [reduced, geo, phase]);

  const H = geo ? geo.fs * K : 0;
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
    const { segs, ev, rowsD, end } = plan(sentence, geo);
    const stepPx = (0.55 * H) / 8;
    let raf = 0;
    let lastText = "";
    let lastPause = false;
    const t0 = performance.now();
    const tick = (now: number) => {
      const tt = now - t0;
      const seg = segs.find((s) => tt < s.t1) ?? segs[segs.length - 1];
      const paused = seg.d0 === seg.d1;
      const D = paused ? seg.d0 : seg.d0 + (seg.d1 - seg.d0) * Math.min(1, Math.max(0, (tt - seg.t0) / (seg.t1 - seg.t0)));
      let r = rowsD.findIndex((x) => D <= x.R + x.len + 0.01);
      if (r < 0) r = rowsD.length - 1;
      const left = rowsD[r].bIn + (D - rowsD[r].R) - BACK * sw;
      walker.style.transform = `translate(${(left - finalLeft).toFixed(1)}px, ${(groundY(r) - groundY(lastRow)).toFixed(1)}px)`;
      sheet.style.transform = `translateX(${-(Math.floor(D / stepPx) % 8) * 12.5}%)`;
      sheet.style.visibility = paused ? "hidden" : "visible";
      stand.style.visibility = paused ? "visible" : "hidden";
      let s = "";
      for (const e of ev) {
        if (e.t > tt) break;
        s = e.s;
      }
      if (s !== lastText) {
        lastText = s;
        setTyped(s);
      }
      if (paused !== lastPause) {
        lastPause = paused;
        setPausing(paused);
      }
      if (tt >= end + 120) {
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

  const walking = phase === "walking";
  const hidden = phase === "idle" && !reduced;
  const shown = phase === "done" || reduced ? sentence : typed;
  // Zeile mit der Schreibmarke: die letzte, die schon begonnen hat (nach dem Wagenrücklauf die neue)
  const caretRow = geo ? geo.rows.reduce((k, [a], r) => (a <= shown.length ? r : k), 0) : 0;
  const rows = geo?.rows ?? [[0, sentence.length] as [number, number]];

  return (
    <div ref={boxRef} className="relative w-full select-none overflow-hidden pb-[clamp(3.5rem,7vw,6rem)] pt-[clamp(2.75rem,5.5vw,5.5rem)]">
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
              {shown.slice(a, Math.min(b, shown.length))}
              {r === caretRow && (
                <span
                  className={`sw-caret ml-[0.03em] inline-block h-[0.78em] w-[0.055em] translate-y-[0.06em] rounded-full bg-[#F26A21] ${walking && !pausing ? "" : "sw-blink"} ${phase === "done" || reduced ? "sw-fade" : ""} ${hidden ? "invisible" : ""}`}
                />
              )}
            </span>
          </span>
        ))}
      </h1>

      {/* Lenguini */}
      {geo && (
        <div ref={walkerRef} aria-hidden="true" className={`absolute left-0 top-0 ${hidden ? "invisible" : ""}`} style={{ left: finalLeft, top: finalTop, width: sw, height: H }}>
          <span className="absolute rounded-[50%] bg-[#3a2418]/22 blur-[3px]" style={{ left: sw * 0.3, width: sw * 0.5, top: H * FEET - H * 0.025, height: H * 0.05 }} />
          <div className="absolute inset-0 overflow-hidden">
            <div ref={sheetRef} className={`h-full w-[800%] bg-[url('/lenguini/walk-laptop-2.webp')] bg-[length:100%_100%] bg-no-repeat ${walking ? "" : "invisible"}`} />
            <div ref={standRef} className={`absolute inset-0 bg-[url('/lenguini/stand-laptop-2.webp')] bg-[length:100%_100%] bg-no-repeat ${walking ? "invisible" : ""}`} />
          </div>
        </div>
      )}

      <style>{`
        .sw-blink { animation: swBlink 1.05s steps(1) infinite; }
        .sw-fade { animation: swBlink 1.05s steps(1) 4, swOut 0.4s 4.2s forwards; }
        @keyframes swBlink { 50% { opacity: 0; } }
        @keyframes swOut { to { opacity: 0; } }
        [data-motion="reduce"] .sw-caret { display: none; }
      `}</style>
    </div>
  );
}
