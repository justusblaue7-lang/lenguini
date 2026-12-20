"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";

/**
 * Start der Seite – ein stehendes Bild: Links auf der Linie sitzt Lenguini auf seinem Stapel aus vier
 * Sprachbüchern und zeichnet, darunter liegen seine Skizzen der sechs Situation Rooms. Bewegt ist
 * nur die Überschrift: Sie wird wie auf einer Tastatur getippt – Silben in schnellen Anschlägen,
 * kurze Lücken zwischen den Silben, etwas längere vor jedem neuen Wort. Mit „Bewegung reduzieren“
 * steht sie sofort da.
 *
 * Auf jedem Gerät eine Zeile wie auf dem Desktop – die Schriftgröße passt sich der Breite an.
 */

// seat.webp (303 × 484): Lenguini mit Zeichenblock auf dem Stapel. Maße relativ zur Bildhöhe H
const SEAT_W = 303 / 480;
const SEAT_H = 484 / 480;
const K = 3.0; // Bildhöhe H : Schriftgröße
const SEAT_GROUND = 0.946; // Boden unter dem Stapel (die Vorderkante liegt perspektivisch etwas tiefer)
const TEXT_GAP = 0.3; // em zwischen Stapel und Überschrift
const ALLOW = SEAT_W * K + TEXT_GAP; // em links vom Satz für Stapel und Lenguini
const MAX_FS = 4.6; // rem – wächst mit der Desktop-Skalierung (globals.css)
const TEXT_LIFT = 0.2; // em zwischen Unterkante der Zeile und Linie (Platz für Unterlängen)
const TYPE_DELAY = 350; // ms, bevor das Tippen beginnt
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
  desktop: boolean; // Desktop-Komposition (ab 1200 px Fensterbreite, wie in globals.css)
  rem: number; // Grundschrift – wächst ab 1200 px mit dem Bildschirm (globals.css)
  fs: number;
  x0: number; // linke Kante des Sitzbilds
  tx: number; // linke Kante der Überschrift
  rowH: number;
  top: number; // Oberkante der Zeile im Rahmen
}

interface Slot {
  x: number;
  y: number;
  w: number;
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

export function StartScene() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const sentence = t("Projektbasiertes Sprachenlernen", "Project-based language learning");
  const boxRef = useRef<HTMLDivElement>(null);
  const measRef = useRef<HTMLSpanElement>(null);
  const rowRef = useRef<HTMLSpanElement>(null);
  const langRef = useRef<HTMLParagraphElement>(null);
  const btnRef = useRef<HTMLAnchorElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [btnPos, setBtnPos] = useState<{ x: number; y: number } | null>(null);
  const [typedN, setTypedN] = useState(0);
  const [typed, setTyped] = useState(false); // fertig getippt – gilt auch nach einem Sprachwechsel
  // erst tippen, wenn die Schrift steht (sonst verschiebt das Nachmessen die Zeile mitten im Tippen)
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let on = true;
    void (document.fonts?.ready ?? Promise.resolve()).then(() => on && setFontsReady(true));
    return () => {
      on = false;
    };
  }, []);

  // Maße: Breite der Überschrift messen, daraus Schriftgröße und Lage
  useLayoutEffect(() => {
    const el = boxRef.current;
    const meas = measRef.current;
    if (!el || !meas) return;
    let lastW = -1;
    let lastRem = -1;
    const measure = () => {
      const W = el.getBoundingClientRect().width;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      if (!W || (Math.abs(W - lastW) < 1 && Math.abs(rem - lastRem) < 0.05)) return;
      lastW = W;
      lastRem = rem;
      const widthAt = (px: number) => {
        meas.style.fontSize = `${px}px`;
        return meas.getBoundingClientRect().width;
      };
      const m = Math.max(18, W * 0.045);
      const avail = W - 2 * m;
      // In der echten Größe messen: Safaris Serifenschrift (New York) läuft klein deutlich breiter als groß
      let fs = Math.min(MAX_FS * rem, avail / (widthAt(100) / 100 + ALLOW));
      for (let i = 0; i < 4; i++) fs = Math.min(fs, avail / (widthAt(fs) / fs + ALLOW));
      const x0 = Math.max(m, (W - widthAt(fs) - ALLOW * fs) / 2);
      setGeo({ W, desktop: window.matchMedia("(min-width: 1200px)").matches, rem, fs, x0, tx: x0 + ALLOW * fs, rowH: fs * K * 1.02, top: 0 });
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

  // Oberkante der Zeile nachmessen (hängt am Innenabstand)
  useLayoutEffect(() => {
    const el = boxRef.current;
    const row = rowRef.current;
    if (!geo || !el || !row) return;
    const top = row.getBoundingClientRect().top - el.getBoundingClientRect().top;
    if (Math.abs(top - geo.top) > 0.5) setGeo({ ...geo, top });
  }, [geo]);

  const H = geo ? geo.fs * K : 0;
  const sw = H * SEAT_W;
  const sh = H * SEAT_H;
  const lineY = geo ? geo.top + geo.rowH : 0;

  // Plätze der Skizzen: zwischen Stapel und Überschrift der Situation Rooms, locker verstreut
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!geo || !geo.top || !el) return;
    const place = () => {
      const box = el.getBoundingClientRect();
      const rel = (r: DOMRect) => ({ l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top });
      const head = document.querySelector("#warum h2");
      const W = geo.W;
      const m = Math.max(12, W * 0.03);
      // Desktop: fest in rem, also auf jedem Bildschirm gleich groß im Verhältnis zur Seite
      const desktop = geo.desktop;
      const w = desktop ? 7.25 * geo.rem : W >= 640 ? Math.max(76, W * 0.085) : 58;
      const h = w * SKETCH_AR;
      const lang = langRef.current;
      const langBottom = lang ? rel(lang.getBoundingClientRect()).b : lineY + 24;
      const top = langBottom + h * 0.65 + 12; // unter der Sprachenzeile
      const headTop = head ? rel(head.getBoundingClientRect()).t : top + 4 * h;
      // deutlicher Abstand zur Überschrift der Situation Rooms
      const bottom = Math.max(top + h * 0.8, headTop - h * 0.6 - (desktop ? 8 * geo.rem : 100));
      const left = m + w / 2;
      // links vom Knopf
      const right = Math.min(W - m - w / 2, Math.max(left + 3 * w, W * 0.56 - w * 0.5));
      // gleichmäßig verteilt, auf und ab – nichts überlappt
      const FX = [0.01, 0.4, 0.79, 0.6, 0.99, 0.2];
      const FY = [0.2, 0.05, 0.12, 0.95, 0.75, 0.85];
      // Knopf „Projektstunde ansehen“ im freien Gang rechts, auf der Höhe der Skizzen
      const btn = btnRef.current;
      const bw = btn?.offsetWidth ?? 200;
      const bh = btn?.offsetHeight ?? 44;
      const narrow = W < 640;
      const bx = narrow ? W / 2 : Math.min(W - m - bw / 2, W * 0.74);
      // Handy: Knopf mittig zwischen zwei Reihen aus je drei Skizzen
      const by = narrow ? langBottom + h + 56 + bh / 2 : (top + bottom) / 2;
      setBtnPos({ x: bx, y: by });
      if (narrow) {
        const y1 = langBottom + 14 + h / 2;
        const y2 = by + bh / 2 + 24 + h / 2;
        setSlots(
          [
            [0.15, y1],
            [0.5, y1 + 18],
            [0.85, y1 + 4],
            [0.82, y2 + 2],
            [0.48, y2 + 16],
            [0.17, y2 + 6],
          ].map(([fx, y]) => ({ x: W * fx, y, w })),
        );
        return;
      }
      setSlots(FX.map((fx, k) => ({ x: left + (right - left) * fx, y: top + (bottom - top) * FY[k], w })));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [geo, lineY]);

  // Tippen: Anschlag für Anschlag nach dem Tastatur-Rhythmus
  const ready = geo !== null && fontsReady;
  useEffect(() => {
    if (!ready || typed || reduced) return;
    const times = keystrokes(sentence);
    const t0 = performance.now() + TYPE_DELAY;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      let n = last;
      while (n < times.length && times[n] <= now - t0) n++;
      if (n !== last) {
        last = n;
        setTypedN(n);
      }
      if (n >= times.length) {
        setTyped(true);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, typed, reduced, sentence]);

  return (
    <div ref={boxRef} className="relative w-full select-none overflow-x-clip pb-[clamp(7rem,10vw,8.5rem)] pt-[clamp(2.75rem,5.5vw,5.5rem)]">
      {/* Messsatz (gleiche Schrift, Größe setzt measure) */}
      <span ref={measRef} aria-hidden="true" className="invisible absolute left-0 top-0 whitespace-pre font-serif text-[100px] font-medium tracking-[-0.025em]">
        {sentence}
      </span>

      <h1 className="relative font-serif font-medium leading-none tracking-[-0.025em] text-[#1C120C]" style={{ fontSize: geo?.fs ?? "clamp(1.85rem,4.2vw,4rem)" }}>
        <span className="sr-only">{sentence}</span>
        <span ref={rowRef} aria-hidden="true" className="relative block" style={{ height: geo ? geo.rowH : "2.9em" }}>
          {/* die Linie */}
          <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[linear-gradient(90deg,transparent_0%,rgba(58,36,24,0.3)_9%,rgba(58,36,24,0.3)_91%,transparent_100%)]" />
          <span className="absolute whitespace-pre" style={{ left: geo?.tx ?? "5%", bottom: `${TEXT_LIFT}em` }}>
            {typed || reduced ? sentence : sentence.slice(0, typedN)}
            {ready && !reduced && (
              <span className={`sw-caret ml-[0.03em] inline-block h-[0.78em] w-[0.055em] translate-y-[0.06em] rounded-[2px] bg-[#F26A21] ${typed ? "sw-fade" : ""}`} />
            )}
          </span>
        </span>
      </h1>

      {/* Unter dem Strich, ganz dezent: die Sprachen */}
      <p
        ref={langRef}
        className={`absolute font-medium uppercase leading-[1.5] tracking-[0.1em] text-[#4A2A18]/55 sm:tracking-[0.18em] ${geo ? "" : "invisible"}`}
        style={{ left: geo ? (geo.W < 640 ? geo.x0 : geo.tx) : "5%", top: lineY + (geo ? Math.max(8, geo.fs * 0.16) : 8), fontSize: geo ? (geo.desktop ? Math.max(14, 0.9375 * geo.rem) : geo.W >= 640 ? 13 : 11) : 12, maxWidth: geo ? geo.W - (geo.W < 640 ? geo.x0 : geo.tx) - 12 : undefined }}
      >
        {t("Deutsch · Englisch · Spanisch · Französisch", "German · English · Spanish · French")}
      </p>

      {/* Zur Projektstunde – im freien Gang rechts, auf der Höhe der Skizzen */}
      <a
        ref={btnRef}
        href="#konzept"
        className={`absolute z-20 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-[2px] bg-white/90 px-5 py-2.5 text-sm font-semibold text-[#C2410C]  ring-1 ring-[#F26A21]/25 transition duration-500 hover:bg-white hover:text-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C] ${btnPos ? "" : "invisible"}`}
        style={{ left: btnPos?.x ?? 0, top: btnPos?.y ?? 0 }}
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
          <path d="M6.5 4.2v11.6L15.5 10z" fill="currentColor" />
        </svg>
        {t("Projektstunde ansehen", "Watch a project lesson")}
      </a>

      {/* Lenguini auf seinem Bücherstapel */}
      {geo && (
        <div aria-hidden="true" className="absolute" style={{ left: geo.x0, top: lineY - sh * SEAT_GROUND, width: sw, height: sh }}>
          <span className="absolute rounded-[2px] bg-[#3a2418]/22 blur-[4px]" style={{ left: sw * 0.02, width: sw * 0.95, top: sh * SEAT_GROUND - sh * 0.03, height: sh * 0.06 }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lenguini/seat.webp" alt="" width={303} height={484} className="absolute inset-0 h-full w-full" />
        </div>
      )}

      {/* Die Skizzen der sechs Räume */}
      {slots?.map((s, k) => (
        <div key={SKETCHES[k]} aria-hidden="true" className="pointer-events-none absolute z-30" style={{ left: s.x - s.w / 2, top: s.y - (s.w * SKETCH_AR) / 2, width: s.w }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/lenguini/sketch-${SKETCHES[k]}.webp`}
            alt=""
            width={680}
            height={408}
            decoding="async"
            className="block w-full rounded-[2px]"
            style={{ transform: `rotate(${TILT[k]}deg)` }}
          />
        </div>
      ))}

      <style>{`
        .sw-fade { animation: swBlink 1.05s steps(1) 4, swOut 0.4s 4.2s forwards; }
        @keyframes swBlink { 50% { opacity: 0; } }
        @keyframes swOut { to { opacity: 0; } }
        [data-motion="reduce"] .sw-caret { display: none; }
      `}</style>
    </div>
  );
}
