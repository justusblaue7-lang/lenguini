"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";

/**
 * Start der Seite: Lenguini (aus der Raum-Engine, Pose „walkLaptop“, zum Betrachter gedreht) läuft
 * über den Sprachen-Teppich (public/lenguini/carpet.webp) und tippt dabei auf seinem Laptop die
 * Überschrift „Projektbasierte Sprachbildung für jeden“ – in natürlichem Rhythmus: ungleichmäßige
 * Anschläge, kurzes Zögern nach Wörtern, einmal ein Tippfehler, der gleich korrigiert wird. Zögert
 * er, bleibt er stehen. Seine Füße folgen der Welle des Teppichs (gemessene Lauflinie).
 * Am Ende steht er hinter dem Satz; ohne Bewegung zeigt die Seite dieses Endbild.
 */

const SPRITE = 422 / 640; // Breite : Höhe eines Bildes
const FEET_X = 0.55; // Füße im Bild (Anteil der Breite)
const CARPET_AR = 2159 / 295;
/** Lauflinie auf dem Teppich: Höhe (Anteil der Bildhöhe) an 49 Stellen von links nach rechts */
const LINE = [
  0.715, 0.675, 0.6015, 0.5334, 0.5016, 0.5046, 0.5238, 0.5416, 0.5497, 0.5474, 0.5374, 0.5216, 0.5038, 0.4831, 0.4636, 0.4465, 0.4371, 0.4332, 0.4344, 0.4419, 0.4567, 0.4777, 0.5007, 0.5242, 0.5473,
  0.5704, 0.5902, 0.6078, 0.6191, 0.6244, 0.6197, 0.6057, 0.5789, 0.5437, 0.5012, 0.463, 0.4326, 0.4174, 0.417, 0.4302, 0.4538, 0.4799, 0.501, 0.5115, 0.5182, 0.5448, 0.5864, 0.6304, 0.6485,
];
const lineAt = (f: number) => {
  const x = Math.max(0.06, Math.min(0.94, f)) * (LINE.length - 1);
  const i = Math.floor(x);
  return LINE[i] + (LINE[Math.min(LINE.length - 1, i + 1)] - LINE[i]) * (x - i);
};

const TYPE_START = 700; // ms nach dem Start: erster Anschlag
const STOP_GAP = 260; // ab dieser Pause zwischen Anschlägen bleibt er stehen

/** Tippverlauf: Zeitpunkte und jeweiliger Text, mit Zögern und einem korrigierten Tippfehler */
function typingPlan(text: string) {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const NEAR: Record<string, string> = { n: "m", e: "r", r: "t", i: "o", a: "s", d: "f", g: "h", o: "p", s: "d", h: "j", l: "k", t: "z", u: "z", y: "t" };
  const ev: { t: number; s: string }[] = [];
  let t = TYPE_START;
  let s = "";
  const spaces = [...text].map((c, i) => (c === " " ? i : -1)).filter((i) => i >= 0);
  const typo = text.length - 3; // in den letzten Buchstaben einmal verrutschen
  [...text].forEach((ch, i) => {
    if (i > 0) t += 55 + rnd() * 75 + (text[i - 1] === " " ? 90 + rnd() * 90 : 0);
    if (i === spaces[0]) t += 430; // kurz überlegen nach dem ersten Wort
    if (i === spaces[1]) t += 620; // … und nach dem zweiten
    if (i === typo && NEAR[ch]) {
      s += NEAR[ch];
      ev.push({ t, s });
      t += 300 + rnd() * 80;
      s = s.slice(0, -1);
      ev.push({ t, s });
      t += 110 + rnd() * 50;
    }
    s += ch;
    ev.push({ t, s });
  });
  // Pausen, in denen er stehen bleibt
  const stops: [number, number][] = [];
  for (let i = 1; i < ev.length; i++) if (ev[i].t - ev[i - 1].t >= STOP_GAP) stops.push([ev[i - 1].t + 60, ev[i].t - 40]);
  return { ev, stops, end: t };
}

export function StartWalk() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const sentence = t("Projektbasierte Sprachbildung für jeden", "Project-based language learning for everyone");
  const boxRef = useRef<HTMLDivElement>(null);
  const carpetRef = useRef<HTMLImageElement>(null);
  const fullRef = useRef<HTMLSpanElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const standRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 1440, h: 480 });
  const [lay, setLay] = useState<{ cl: number; ct: number; cw: number; ch: number; textEnd: number; multi: boolean } | null>(null);
  const [phase, setPhase] = useState<"idle" | "walking" | "done">("idle");
  const [typed, setTyped] = useState("");
  const [pausing, setPausing] = useState(false);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ w: r.width, h: r.height });
      const c = carpetRef.current?.getBoundingClientRect();
      const node = fullRef.current?.firstChild;
      if (!c || !node) return;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()];
      if (!rects.length) return;
      setLay({
        cl: c.left - r.left,
        ct: c.top - r.top,
        cw: c.width,
        ch: c.height,
        textEnd: rects[rects.length - 1].right - r.left,
        multi: rects.length > 1 && Math.abs(rects[0].top - rects[rects.length - 1].top) > 4,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [sentence]);

  const W = box.w;
  const spriteH = lay ? lay.ch * 1.3 : 220;
  const spriteW = spriteH * SPRITE;
  const feetY = (feetX: number) => (lay ? lay.ct + lay.ch * lineAt((feetX - lay.cl) / lay.cw) : 0);
  // Ende: rechts neben dem Satz (bei zwei Zeilen im rechten Drittel)
  const stopLeft = lay ? Math.min(lay.multi ? W * 0.6 : lay.textEnd + W * 0.02 - spriteW * 0.22, W - spriteW * 1.02) : W * 0.7;
  const startLeft = -spriteW * 1.1;
  const stepPx = (spriteH * 0.55) / 8;
  const plan = typingPlan(sentence);

  // Ablauf starten, sobald der Start im Bild ist (einmal)
  useEffect(() => {
    if (reduced || !lay || phase !== "idle") return;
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
  }, [reduced, lay, phase]);

  useEffect(() => {
    if (phase !== "walking" || !lay) return;
    const walker = walkerRef.current;
    const sheet = sheetRef.current;
    const stand = standRef.current;
    if (!walker || !sheet || !stand) return;
    const { ev, stops, end } = plan;
    const stopped = stops.reduce((n, [a, b]) => n + (b - a), 0);
    const dist = stopLeft - startLeft;
    const speed = dist / (end - stopped); // px/ms – er kommt an, wenn der letzte Buchstabe getippt ist
    let raf = 0;
    let lastText = "";
    let lastPause = false;
    const t0 = performance.now();
    const place = (left: number, paused: boolean) => {
      const fx = left + spriteW * FEET_X;
      walker.style.transform = `translate(${(left - stopLeft).toFixed(1)}px, ${(feetY(fx) - feetY(stopLeft + spriteW * FEET_X)).toFixed(1)}px)`;
      const f = Math.floor((left - startLeft) / stepPx) % 8;
      sheet.style.transform = `translateX(${-f * 12.5}%)`;
      sheet.style.visibility = paused ? "hidden" : "visible";
      stand.style.visibility = paused ? "visible" : "hidden";
    };
    const tick = (now: number) => {
      const tt = now - t0;
      let moving = tt;
      let paused = false;
      for (const [a, b] of stops) {
        if (tt >= b) moving -= b - a;
        else if (tt > a) {
          moving -= tt - a;
          paused = true;
        }
      }
      place(Math.min(stopLeft, startLeft + moving * speed), paused);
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

  const lastW = useRef(W);
  useEffect(() => {
    if (Math.abs(lastW.current - W) > 40 && phase === "walking") setPhase("done");
    lastW.current = W;
  }, [W, phase]);

  const walking = phase === "walking";
  const hidden = phase === "idle" && !reduced;
  const shown = phase === "done" || reduced ? sentence : typed;
  const finalFeet = lay ? feetY(stopLeft + spriteW * FEET_X) : 0;

  return (
    <div ref={boxRef} className="sw relative h-[clamp(18rem,40vw,32rem)] w-full select-none overflow-hidden">
      {/* Der Satz, den er tippt: unsichtbar in voller Länge (hält den Platz), darüber der getippte Teil */}
      <h1 aria-label={sentence} className="absolute left-[5%] right-[5%] top-[8%] text-[clamp(1.85rem,4.2vw,3.9rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#1C120C]">
        <span className="relative inline-block max-w-full">
          <span ref={fullRef} aria-hidden="true" className="invisible">
            {sentence}
          </span>
          <span aria-hidden="true" className="absolute inset-0">
            {shown}
            <span className={`sw-caret ml-[0.04em] inline-block h-[0.82em] w-[0.06em] translate-y-[0.1em] rounded-full bg-[#F26A21] ${walking && !pausing ? "" : "sw-blink"} ${phase === "done" || reduced ? "sw-fade" : ""} ${hidden ? "invisible" : ""}`} />
          </span>
        </span>
      </h1>

      {/* Der Teppich */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={carpetRef}
        src="/lenguini/carpet.webp"
        alt=""
        aria-hidden="true"
        width={2159}
        height={295}
        decoding="async"
        className="absolute bottom-[3%] left-[2%] w-[96%] max-w-none [filter:drop-shadow(0_0.6rem_0.7rem_rgba(70,35,15,0.2))] max-sm:left-[-38%] max-sm:w-[176%]"
        style={{ aspectRatio: CARPET_AR }}
      />

      {/* Lenguini */}
      {lay && (
        <div ref={walkerRef} aria-hidden="true" className={`absolute left-0 top-0 ${hidden ? "invisible" : ""}`} style={{ left: stopLeft, top: finalFeet - spriteH, width: spriteW, height: spriteH }}>
          <span className="absolute rounded-[50%] bg-[#3a2418]/25 blur-[4px]" style={{ left: spriteW * 0.26, width: spriteW * 0.56, bottom: -spriteH * 0.03, height: spriteH * 0.07 }} />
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
