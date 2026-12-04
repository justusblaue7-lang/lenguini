"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";

/**
 * Start der Seite: Lenguini (aus der Raum-Engine, Pose „drawStand“) ist so in seinen Zeichenblock
 * vertieft, dass er nicht selbst geht – ein Stapel aus vier Sprachbüchern (Deutsch, Englisch,
 * Spanisch, Französisch; jeder Rücken mit Flagge und Namen) schiebt ihn über die Linie. Hinter dem
 * Stapel erscheint dabei die Überschrift „Sprachbildung durch Projekte“, Buchstabe für Buchstabe.
 * Unterwegs gleiten seine Skizzen der sechs Situation Rooms aus der Tasche, flattern herab und
 * bleiben zwischen ihm und der Überschrift der Situation Rooms in der Luft stehen. Unter der Linie
 * steht mittig „für Schule, Studium & Beruf“.
 *
 * Passt die Überschrift nicht in eine Zeile (Handy), bricht sie in ausgewogene Zeilen mit je einer
 * Linie um; am Zeilenende fährt der Stapel mit ihm rechts hinaus und links auf der nächsten Linie
 * wieder herein. Ohne Bewegung zeigt die Seite das Endbild: Stapel und Lenguini rechts neben dem
 * Satz, die Skizzen schwebend darunter.
 */

// Maße der Bilder (public/lenguini/draw.webp: 8 Bilder je 337 × 546, books.webp: 334 × 328)
const TW = 337 / 546; // Lenguini: Breite : Höhe
const PILE_SCALE = 1.15; // Bücher etwas größer, damit Flaggen und Namen gut zu lesen sind
const PW = (334 / 546) * PILE_SCALE; // Stapel: Breite relativ zur Bildhöhe H
const PH = (328 / 546) * PILE_SCALE; // Stapel: Höhe relativ zu H
const K = 2.65; // Bildhöhe : Schriftgröße
const FEET = 0.993; // Fußsohle im Bild (Anteil der Höhe)
const PILE_AT = 0.2; // die rechte Kante des Stapels liegt an seinem Rücken (Anteil der Bildbreite)
const PILE_DROP = 0.025; // Unterkante des Stapels etwas unter der Linie (vorn, perspektivisch), Anteil H
const PILE_LEFT = PILE_AT - (0.99 * PW) / TW; // linke Kante des Stapelbilds (Anteil der Bildbreite)
const BACK = PILE_LEFT + (0.03 * PW) / TW; // hier erscheinen die Buchstaben: links am Stapel
const FRONT = 0.989; // vorderster Punkt (Ecke des Zeichenblocks)
const POCKET: [number, number] = [0.62, 0.6]; // Tasche, aus der die Skizzen gleiten (Anteile des Bilds)
const GAP = 0.06; // em zwischen Satzende und Stapel
const END = 0.03; // nach dem letzten Buchstaben noch ein Stück weiter (Anteil der Bildbreite)
const ALLOW = (FRONT - BACK + END) * TW * K + GAP + 0.12; // em, die Stapel und Lenguini rechts vom Satz brauchen
const MAX_FS = 4.6; // rem – wächst mit der Desktop-Skalierung (globals.css)
const MIN_SINGLE = 27; // kleiner wird die eine Zeile nicht – dann mehrere Zeilen
const TEXT_LIFT = 0.2; // em zwischen Unterkante der Zeile und Linie (Platz für Unterlängen)
const SPEED = 0.9; // Bildhöhen pro Sekunde
const SKETCHES = ["job", "frieden", "zukunft", "bestseller", "studio", "business"] as const;
const SKETCH_AR = 408 / 680;
const TILT = [-7, 5, -4, 8, -6, 3];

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

interface Seg {
  t0: number;
  t1: number;
  d0: number;
  d1: number;
  /** sanft abbremsen (letztes Stück) */
  ease?: boolean;
}

/** Ablauf: Wegstücke (Weg D über die Zeit), wann wie viele Zeichen stehen, wo die Skizzen fallen */
function plan(g: Geo, slots: Slot[]) {
  const H = g.fs * K;
  const sw = H * TW;
  const v0 = (SPEED * H) / 1000; // px/ms
  const gap = GAP * g.fs;
  const segs: Seg[] = [];
  const ev: { t: number; n: number }[] = [];
  const rowsD: { R: number; bIn: number; len: number }[] = [];
  let t = 0;
  let d = 0;
  const walk = (to: number, v: number, ease = false) => {
    if (to <= d) return;
    // Abbremsen (ease-out, quadratisch): doppelte Dauer, Anfangstempo = v
    const dt = ((ease ? 2 : 1) * (to - d)) / v;
    segs.push({ t0: t, t1: t + dt, d0: d, d1: to, ease });
    t += dt;
    d = to;
  };
  g.rows.forEach(([a, b], r) => {
    const last = r === g.rows.length - 1;
    const bIn = -sw * (FRONT + 0.05) + BACK * sw; // ganz links außerhalb
    const bOut = last ? g.x0 + g.right[b - 1] + gap + END * sw : g.W + (BACK - PILE_LEFT + 0.05) * sw;
    const R = d;
    rowsD.push({ R, bIn, len: bOut - bIn });
    for (let i = a; i < b; i++) {
      walk(R + g.x0 + g.right[i] + gap - bIn, v0);
      ev.push({ t, n: i + 1 });
    }
    if (last) walk(R + bOut - bIn, v0, true);
    else {
      walk(R + bOut - bIn, v0 * 1.25); // rechts hinaus …
      ev.push({ t, n: g.rows[r + 1][0] }); // … und weiter auf der nächsten Linie
    }
  });
  // Jede Skizze gleitet aus der Tasche, kurz bevor er über ihrem Platz ist (auf der letzten Linie) –
  // so trägt sie ihr Schwung nur ein Stück weiter
  const lastD = rowsD[rowsD.length - 1];
  const pocketAt = (x: number) => lastD.R + (x - POCKET[0] * sw + BACK * sw - lastD.bIn);
  let prev = lastD.R + lastD.len * 0.02;
  const drops = slots.map((sl) => {
    const want = pocketAt(sl.x - sl.w * 1.1);
    const d = Math.min(lastD.R + lastD.len * 0.97, Math.max(prev + lastD.len * 0.05, want));
    prev = d;
    return d;
  });
  return { segs, ev, rowsD, drops, end: t };
}

/** Flug eines Blatts aus der Tasche zu seinem Platz: Fallen, Pendeln, Kippen, Ausschweben */
function flight(dx: number, dy: number, w: number, k: number): Keyframe[] {
  const N = 36;
  const phase = k * 1.7;
  const sway = w * (0.42 + (k % 3) * 0.06);
  const turns = 1.35 + (k % 2) * 0.3;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const fade = Math.pow(1 - t, 1.25);
    const osc = Math.sin(2 * Math.PI * turns * t + phase);
    const px = 1 - Math.pow(1 - t, 1.5); // nimmt seinen Schwung mit, der abklingt
    const py = 1 - Math.pow(1 - t, 1.9); // fällt, wird langsamer und schwebt aus
    const x = dx * (1 - px) + sway * fade * osc;
    const y = dy * (1 - py) - Math.abs(osc) * w * 0.06 * fade;
    const rz = (k % 2 ? 1 : -1) * 26 * (1 - t) * (1 - t) + 16 * fade * Math.cos(2 * Math.PI * turns * t + phase);
    const rx = 38 * fade * Math.sin(2 * Math.PI * turns * t + phase + 0.7);
    const s = t < 0.12 ? 0.35 + 0.65 * Math.sin((t / 0.12) * (Math.PI / 2)) : 1;
    frames.push({
      offset: t,
      opacity: t < 0.07 ? t / 0.07 : 1,
      transform: `perspective(700px) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rz.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${s.toFixed(3)})`,
    });
  }
  return frames;
}

export function StartWalk() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const sentence = t("Sprachbildung durch Projekte", "Language learning through projects");
  const subline = t("für Schule, Studium & Beruf", "for school, university & work");
  const boxRef = useRef<HTMLDivElement>(null);
  const measRef = useRef<HTMLSpanElement>(null);
  const firstRowRef = useRef<HTMLSpanElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const flyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [phase, setPhase] = useState<"idle" | "walking" | "done">("idle");
  const [typedN, setTypedN] = useState(0);
  const [dropped, setDropped] = useState(0);
  const [landed, setLanded] = useState<boolean[]>(() => SKETCHES.map(() => false));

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
      const widest = Math.max(...rows.map(([a, b]) => (w100(a, b) * fs) / 100));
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

  const H = geo ? geo.fs * K : 0;
  const sw = H * TW;
  const groundY = (r: number) => (geo ? geo.top + (r + 1) * geo.rowH : 0);
  const lastRow = geo ? geo.rows.length - 1 : 0;
  const finalLeft = geo ? geo.x0 + geo.right[geo.rows[lastRow][1] - 1] + GAP * geo.fs + (END - BACK) * sw : 0;
  const finalTop = groundY(lastRow) - H * FEET;

  // Plätze der schwebenden Skizzen: unter seiner Tasche bis kurz über der Überschrift der Situation
  // Rooms, im Zickzack; Unterzeile und Pfeil bleiben frei
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!geo || !geo.top || !el) return;
    const place = () => {
      const box = el.getBoundingClientRect();
      const rel = (r: DOMRect) => ({ l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top });
      const head = document.querySelector("#warum h2");
      const arrow = document.querySelector("[data-seam-arrow] > span");
      const sub = subRef.current;
      const avoid = [sub, arrow].filter((x): x is Element => !!x).map((x) => rel(x.getBoundingClientRect()));
      const W = geo.W;
      const m = Math.max(12, W * 0.03);
      const w = Math.max(62, Math.min(135, W * 0.075));
      const h = w * SKETCH_AR;
      const px = finalLeft + POCKET[0] * sw;
      const py = finalTop + POCKET[1] * H;
      const hr = head ? rel(head.getBoundingClientRect()) : null;
      // Diagonale: oben rechts neben seiner Tasche, unten kurz über dem Ende der Überschrift
      const yTop = py + h * 0.85;
      const yBot = Math.max(yTop + h, (hr ? hr.t : yTop + 6 * h) - h * 0.55 - 14);
      const xTop = Math.min(W - m - w / 2, px + w * 0.55);
      const xBot = Math.min(xTop - w * 0.3, Math.max(m + w / 2, (hr ? Math.min(hr.r, W * 0.72) : W * 0.6) + w * 0.2));
      const n = SKETCHES.length;
      const out: Slot[] = [];
      for (let k = 0; k < n; k++) {
        const f = 1 - k / (n - 1); // 1 = zuerst gefallen, ganz unten
        let y = yTop + (yBot - yTop) * f + (k % 2 ? 1 : -1) * h * 0.16;
        let x = xTop + (xBot - xTop) * f + (k % 2 ? 1 : -1) * w * 0.07;
        x = Math.min(W - m - w / 2, Math.max(m + w / 2, x));
        for (const a of avoid) {
          const hit = x + w / 2 > a.l - 8 && x - w / 2 < a.r + 8 && y + h / 2 > a.t - 8 && y - h / 2 < a.b + 8;
          if (!hit) continue;
          if (a.r + 8 + w / 2 <= W - m) x = a.r + 8 + w / 2;
          else y = a.b + 8 + h / 2;
        }
        out.push({ x, y, w });
      }
      setSlots(out);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [geo, finalLeft, finalTop, sw, H]);

  // Ablauf starten, sobald der Start im Bild ist (einmal)
  useEffect(() => {
    if (reduced || !geo || !slots || phase !== "idle") return;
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
  }, [reduced, geo, slots, phase]);

  // Laufende Flüge der Skizzen (sie fliegen weiter, auch wenn der Stapel schon steht)
  const flights = useRef<Animation[]>([]);
  useEffect(() => () => flights.current.forEach((a) => a.cancel()), []);

  useEffect(() => {
    if (phase !== "walking" || !geo || !slots) return;
    const walker = walkerRef.current;
    if (!walker) return;
    const { segs, ev, rowsD, drops, end } = plan(geo, slots);
    const pileOffset = -BACK * sw; // Abstand Lenguinis linker Bildkante von der Stelle, an der Buchstaben erscheinen
    let raf = 0;
    let lastN = 0;
    let nextDrop = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const tt = now - t0;
      const seg = segs.find((s) => tt < s.t1) ?? segs[segs.length - 1];
      let u = Math.min(1, Math.max(0, (tt - seg.t0) / (seg.t1 - seg.t0)));
      if (seg.ease) u = 1 - (1 - u) * (1 - u);
      const D = seg.d0 + (seg.d1 - seg.d0) * u;
      let r = rowsD.findIndex((x) => D <= x.R + x.len + 0.01);
      if (r < 0) r = rowsD.length - 1;
      const left = rowsD[r].bIn + (D - rowsD[r].R) + pileOffset;
      const dy = groundY(r) - groundY(lastRow);
      walker.style.transform = `translate(${(left - finalLeft).toFixed(2)}px, ${dy.toFixed(1)}px)`;
      // Skizzen aus der Tasche
      while (nextDrop < drops.length && D >= drops[nextDrop]) {
        const k = nextDrop++;
        const el = flyRefs.current[k];
        const s = slots[k];
        if (el && s) {
          const fx = left + POCKET[0] * sw;
          const fy = groundY(r) - H * FEET + POCKET[1] * H;
          el.style.opacity = "1";
          const a = el.animate(flight(fx - s.x, fy - s.y, s.w, k), { duration: 2300 + k * 90, easing: "linear", fill: "backwards" });
          flights.current.push(a);
          a.onfinish = () => setLanded((l) => l.map((v, i) => v || i === k));
        }
        setDropped(nextDrop);
      }
      let n = 0;
      for (const e of ev) {
        if (e.t > tt) break;
        n = e.n;
      }
      if (n !== lastN) {
        lastN = n;
        setTypedN(n);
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
    };
    // Maße sind beim Start festgelegt; ändert sich die Größe mitten im Lauf, gilt das Endbild
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const lastW = useRef(0);
  useEffect(() => {
    if (!geo) return;
    if (lastW.current && Math.abs(lastW.current - geo.W) > 40 && phase === "walking") {
      setPhase("done");
      setDropped(SKETCHES.length);
    }
    lastW.current = geo.W;
  }, [geo, phase]);

  const walking = phase === "walking";
  const finished = phase === "done" || reduced;
  const hidden = phase === "idle" && !reduced;
  const n = finished ? sentence.length : typedN;
  const rows = geo?.rows ?? [[0, sentence.length] as [number, number]];
  const subFs = geo ? Math.max(18, geo.fs * 0.48) : undefined;
  const pw = PW * H;
  const ph = PH * H;
  // Eine Skizze ist zu sehen, sobald sie gefallen ist – ohne Bewegung alle
  const sketchShown = (k: number) => reduced || k < dropped;

  return (
    <div ref={boxRef} className="relative w-full select-none overflow-x-clip pb-[clamp(3.5rem,7vw,6rem)] pt-[clamp(2.75rem,5.5vw,5.5rem)]">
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
              {[...sentence.slice(a, Math.min(b, n))].map((ch, k) => (
                <span key={a + k} className={reduced ? "" : "sw-ch"}>
                  {ch}
                </span>
              ))}
            </span>
          </span>
        ))}
      </h1>

      {/* Unter der Linie: mittig, kompakt und etwas kräftiger */}
      <p
        ref={subRef}
        className={`relative mt-[0.55em] px-4 text-center font-semibold leading-[1.15] tracking-[-0.025em] text-[#3A1D12] transition-[opacity,transform] duration-700 ease-out ${finished ? "translate-y-0 opacity-100" : "translate-y-[0.4em] opacity-0"}`}
        style={{ fontSize: subFs ?? "clamp(1.06rem,1.7vw,1.65rem)" }}
      >
        {subline}
      </p>

      {/* Bücherstapel und Lenguini */}
      {geo && (
        <div ref={walkerRef} aria-hidden="true" className={`absolute left-0 top-0 ${hidden ? "invisible" : ""}`} style={{ left: finalLeft, top: finalTop, width: sw, height: H }}>
          <div className={`absolute ${walking ? "sw-push" : ""}`} style={{ left: PILE_LEFT * sw, top: H * (FEET + PILE_DROP) - ph * 0.99, width: pw, height: ph }}>
            <span className="absolute rounded-[50%] bg-[#3a2418]/22 blur-[4px]" style={{ left: pw * 0.04, width: pw * 0.92, bottom: -ph * 0.03, height: ph * 0.1 }} />
            <div className="absolute inset-0 bg-[url('/lenguini/books.webp')] bg-[length:100%_100%] bg-no-repeat" />
          </div>
          <span className="absolute rounded-[50%] bg-[#3a2418]/22 blur-[3px]" style={{ left: sw * 0.3, width: sw * 0.5, top: H * FEET - H * 0.025, height: H * 0.05 }} />
          <div className="absolute inset-0 overflow-hidden">
            <div className={`h-full w-[800%] bg-[url('/lenguini/draw.webp')] bg-[length:100%_100%] bg-no-repeat ${hidden ? "" : "sw-draw"}`} />
          </div>
        </div>
      )}

      {/* Die Skizzen der sechs Räume */}
      {slots &&
        SKETCHES.map((room, k) => {
          const s = slots[k];
          return (
            <div key={room} aria-hidden="true" className="pointer-events-none absolute z-30" style={{ left: s.x - s.w / 2, top: s.y - (s.w * SKETCH_AR) / 2, width: s.w }}>
              <div ref={(el) => void (flyRefs.current[k] = el)} style={{ opacity: sketchShown(k) ? 1 : 0 }}>
                <div className={landed[k] || (phase === "done" && !reduced) ? "sw-float" : ""} style={{ animationDelay: `${-k * 1.3}s`, animationDuration: `${4.6 + (k % 3) * 0.7}s` }}>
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
        .sw-ch { animation: swIn 0.22s ease-out both; }
        @keyframes swIn { from { opacity: 0; } }
        .sw-draw { animation: swDraw 0.95s steps(8) infinite; }
        @keyframes swDraw { to { transform: translateX(-100%); } }
        .sw-push { transform-origin: 100% 100%; animation: swPush 0.62s ease-in-out infinite alternate; }
        @keyframes swPush { from { transform: rotate(-0.7deg); } to { transform: rotate(0.5deg) translateY(-0.5px); } }
        .sw-float { animation: swFloat 5s ease-in-out infinite; }
        @keyframes swFloat { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-5px) rotate(1.2deg); } }
        [data-motion="reduce"] .sw-ch, [data-motion="reduce"] .sw-draw, [data-motion="reduce"] .sw-push, [data-motion="reduce"] .sw-float { animation: none; }
      `}</style>
    </div>
  );
}
