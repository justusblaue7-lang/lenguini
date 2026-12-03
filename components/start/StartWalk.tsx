"use client";

import { Playwrite_DE_SAS } from "next/font/google";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";

/**
 * Start der Seite: vier Teppiche in den Flaggen der Sprachen werden nacheinander ausgerollt und
 * liegen überlappend als eine Bahn (natürliche, unterschiedliche Formen). Lenguini (aus der
 * Raum-Engine, Pose „walkWrite“) läuft darüber und schreibt dabei mit dem Stift in sein
 * Notizbuch. Hinter ihm entsteht in Schreibschrift (Schulausgangsschrift) „Projektbasierte
 * Sprachbildung für jeden“ – die Schrift wächst genau mit seinem Stift, nach einzelnen Wörtern
 * hält er kurz inne. Am Ende steht er hinter dem Satz; ohne Bewegung zeigt die Seite dieses Bild.
 *
 * Ablauf per requestAnimationFrame: Weg, Schrittbild (aus dem zurückgelegten Weg, kein Gleiten),
 * Pausen und Schrift hängen an derselben Zeit.
 */

const hand = Playwrite_DE_SAS({ weight: "400", display: "swap" });

const SPRITE = 448 / 640; // Breite : Höhe eines Bildes
const PEN_X = 0.76; // Stift im Bild (Anteil der Breite, von links)
const BODY_X = 0.33; // hier beginnt der Körper (davor nur der Schwanz)
const WALK_DELAY = 450;
const UNROLL_MS = 950;
const UNROLL_GAP = 380;
const PAUSES = [420, 600]; // Innehalten nach dem 1. und 2. Wort (ms)

/** Teppiche: Bild, Breite und Lage auf der Bahn (in % der Bahnbreite), Drehung, Versatz */
const RUGS = [
  { id: "de", w: 27, left: 0, ar: 1188 / 656, rot: -2, dy: 4 },
  { id: "en", w: 31, left: 23, ar: 1388 / 616, rot: 1.2, dy: -6 },
  { id: "es", w: 26, left: 50, ar: 1208 / 706, rot: -1, dy: 6 },
  { id: "fr", w: 28, left: 72, ar: 1248 / 666, rot: 2, dy: -2 },
] as const;

type Lay = { feetY: number; rugW: number; lines: { left: number; w: number }[]; breaks: number[]; fontPx: number };

export function StartWalk() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const sentence = t("Projektbasierte Sprachbildung für jeden", "Project-based language learning for everyone");
  const words = sentence.split(" ");
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLHeadingElement>(null);
  const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const markRef = useRef<HTMLSpanElement>(null);
  const rugRefs = useRef<(HTMLDivElement | null)[]>([]);
  const walkerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const standRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 1440, h: 440 });
  const [lay, setLay] = useState<Lay | null>(null);
  const [phase, setPhase] = useState<"idle" | "walking" | "done">("idle");

  const narrow = box.w < 760;
  // Handy: zwei Zeilen über ihm; sonst eine Zeile auf Brusthöhe hinter ihm
  const lines = narrow ? [words.slice(0, 2).join(" "), words.slice(2).join(" ")] : [sentence];

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ w: r.width, h: r.height });
      const mark = markRef.current?.getBoundingClientRect();
      const rug = rugRefs.current[1]?.getBoundingClientRect();
      const h1 = textRef.current;
      const ls = lineRefs.current.filter(Boolean) as HTMLSpanElement[];
      if (!mark || !rug || !h1 || !ls.length) return;
      // Wortenden der ersten Zeile (für das Innehalten)
      const breaks: number[] = [];
      const node = ls[0].firstChild;
      if (node && node.nodeType === Node.TEXT_NODE) {
        const txt = node.textContent ?? "";
        let i = txt.indexOf(" ");
        while (i > 0) {
          const range = document.createRange();
          range.setStart(node, 0);
          range.setEnd(node, i);
          breaks.push(range.getBoundingClientRect().right - r.left);
          i = txt.indexOf(" ", i + 1);
        }
      }
      setLay({
        feetY: mark.top - r.top,
        rugW: rug.width,
        lines: ls.map((l) => {
          const q = l.getBoundingClientRect();
          return { left: q.left - r.left, w: q.width };
        }),
        breaks,
        fontPx: parseFloat(getComputedStyle(h1).fontSize) || 32,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    void document.fonts?.load(`400 32px ${hand.style.fontFamily}`).then(measure);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [sentence, narrow]);

  const W = box.w;
  const H = box.h;
  const spriteH = lay ? Math.min(H * 0.55, lay.rugW * (narrow ? 0.78 : 0.7)) : H * 0.45;
  const spriteW = spriteH * SPRITE;
  const textEnd = lay ? Math.max(...lay.lines.map((l) => l.left + l.w)) : W * 0.8;
  const stopLeft = narrow ? Math.min(W * 0.56, W - spriteW * 1.02) : Math.min(textEnd + W * 0.018 - spriteW * BODY_X, W - spriteW * 1.02);
  const startLeft = -spriteW * 1.05;
  const speed = Math.max(170, W * 0.17); // px/s
  const dist = stopLeft - startLeft;
  const stepPx = (spriteH * 0.55) / 8; // Weg je Schrittbild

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
    const ls = lineRefs.current.filter(Boolean) as HTMLSpanElement[];
    if (!walker || !sheet || !stand || !ls.length) return;
    const anims: Animation[] = [];
    // Teppiche: nacheinander ausrollen
    rugRefs.current.forEach((rug, i) => {
      if (!rug) return;
      const delay = i * UNROLL_GAP;
      const ease = "cubic-bezier(0.3, 0.6, 0.35, 1)";
      anims.push(rug.animate([{ clipPath: "inset(-30% 100% -30% 0)" }, { clipPath: "inset(-30% 0% -30% 0)" }], { duration: UNROLL_MS, delay, easing: ease, fill: "both" }));
      const roll = rug.querySelector<HTMLElement>("[data-roll]");
      if (roll)
        anims.push(
          roll.animate(
            [
              { left: "0%", transform: "translateX(-50%) translateZ(1.2rem) scaleX(1)", opacity: 1 },
              { left: "100%", transform: "translateX(-50%) translateZ(0.4rem) scaleX(0.35)", opacity: 1, offset: 0.95 },
              { left: "100%", transform: "translateX(-50%) translateZ(0.3rem) scaleX(0.3)", opacity: 0 },
            ],
            { duration: UNROLL_MS, delay, easing: ease, fill: "both" },
          ),
        );
    });

    // Weg mit Pausen: Bewegungsabschnitte und Innehalten
    const pen0 = startLeft + spriteW * PEN_X;
    const stopsAt = narrow ? [0.34 * dist, 0.66 * dist] : lay.breaks.slice(0, PAUSES.length).map((b) => b + 2 - pen0);
    const segs: { d0: number; d1: number; ms: number; pause: boolean }[] = [];
    let d = 0;
    stopsAt.forEach((s, k) => {
      if (s <= d || s >= dist) return;
      segs.push({ d0: d, d1: s, ms: ((s - d) / speed) * 1000, pause: false });
      segs.push({ d0: s, d1: s, ms: PAUSES[k] ?? 400, pause: true });
      d = s;
    });
    segs.push({ d0: d, d1: dist, ms: ((dist - d) / speed) * 1000, pause: false });

    const ink = (el: HTMLElement, px: number) => el.style.setProperty("--sw-ink", `${px.toFixed(1)}px`);
    const draw = (travelled: number, paused: boolean) => {
      const x = startLeft + travelled;
      walker.style.transform = `translateX(${(x - stopLeft).toFixed(1)}px)`;
      const f = Math.floor(travelled / stepPx) % 8;
      sheet.style.transform = `translateX(${-f * 12.5}%)`;
      sheet.style.visibility = paused ? "hidden" : "visible";
      stand.style.visibility = paused ? "visible" : "hidden";
      if (narrow) {
        const p = travelled / dist;
        const map = (a: number, b: number) => Math.max(0, Math.min(1, (p - a) / (b - a)));
        ink(ls[0], map(0.04, 0.64) * (lay.lines[0].w + 30));
        if (ls[1]) ink(ls[1], map(0.68, 0.98) * (lay.lines[1].w + 30));
      } else {
        const pen = x + spriteW * PEN_X;
        ink(ls[0], Math.max(0, Math.min(lay.lines[0].w + 30, pen - lay.lines[0].left + 4)));
      }
    };
    draw(0, false);
    let raf = 0;
    const t0 = performance.now() + WALK_DELAY;
    const tick = (now: number) => {
      let rest = Math.max(0, now - t0);
      for (const s of segs) {
        if (rest <= s.ms) {
          draw(s.pause ? s.d0 : s.d0 + (s.d1 - s.d0) * (rest / s.ms), s.pause);
          raf = requestAnimationFrame(tick);
          return;
        }
        rest -= s.ms;
      }
      setPhase("done");
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      anims.forEach((a) => a.cancel());
      walker.style.transform = "";
      sheet.style.cssText = "";
      stand.style.cssText = "";
      // danach steht der Satz vollständig da (Endbild)
      ls.forEach((l) => l.style.setProperty("--sw-ink", "200vw"));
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
  const pad = lay ? lay.fontPx * 0.45 : 0;

  return (
    <div ref={boxRef} className="sw relative h-[clamp(17rem,36vw,27rem)] w-full select-none overflow-hidden">
      {/* Die Teppichbahn in Perspektive */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[66%] [perspective:70rem] [perspective-origin:50%_-10%]">
        <div className="absolute inset-x-[3%] bottom-[12%] aspect-[100/17] [transform-style:preserve-3d] [transform:rotateX(60deg)] [transform-origin:50%_100%] max-sm:inset-x-[-14%]">
          {RUGS.map((r, i) => (
            <div
              key={r.id}
              ref={(el) => {
                rugRefs.current[i] = el;
              }}
              className={`absolute top-1/2 [transform-style:preserve-3d] ${hidden ? "[clip-path:inset(0_100%_0_0)]" : ""}`}
              style={{ left: `${r.left}%`, width: `${r.w}%`, aspectRatio: r.ar, transform: `translateY(calc(-50% + ${r.dy}%)) rotate(${r.rot}deg)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/lenguini/rug2-${r.id}.webp`} alt="" decoding="async" className="block h-full w-full [filter:drop-shadow(0_0.35rem_0.45rem_rgba(70,35,15,0.22))]" />
              {/* die noch aufgerollte Rolle (Rückseite aus Jute) */}
              <span
                data-roll=""
                className="pointer-events-none absolute bottom-[4%] top-[4%] left-0 w-[4.8%] rounded-full bg-[linear-gradient(90deg,#8f7656_0%,#d9c4a0_35%,#efe0c2_55%,#b89c75_80%,#7d6446_100%)] opacity-0 shadow-[0_0_0.4rem_rgba(60,30,15,0.3)]"
              />
            </div>
          ))}
          <span ref={markRef} className="absolute left-1/2 top-1/2 h-px w-px" />
        </div>
      </div>

      {/* Der Satz in Schreibschrift – wächst mit dem Stift */}
      <h1
        ref={textRef}
        aria-label={sentence}
        className={`${hand.className} absolute left-[4.5%] right-[3%] text-[clamp(1.05rem,2.85vw,2.65rem)] font-normal leading-[1.2] text-[#2a1a12] [-webkit-text-stroke:0.012em_#2a1a12]`}
        style={{ bottom: lay ? H - lay.feetY + spriteH * (narrow ? 1.02 : 0.36) - pad : "40%" }}
      >
        {lines.map((l, i) => (
          <span
            key={`${l}-${i}`}
            aria-hidden="true"
            ref={(el) => {
              lineRefs.current[i] = el;
            }}
            className="sw-ink block w-max whitespace-nowrap"
            style={{ paddingBlock: `${pad}px`, marginBlock: `${-pad * 0.8}px`, ["--sw-ink" as string]: hidden ? "0px" : "200vw" } as CSSProperties}
          >
            {l}
          </span>
        ))}
      </h1>

      {/* Lenguini */}
      {lay && (
        <div ref={walkerRef} aria-hidden="true" className={`absolute top-0 ${hidden ? "invisible" : ""}`} style={{ left: stopLeft, width: spriteW, height: H }}>
          <span className="absolute rounded-[50%] bg-[#3a2418]/22 blur-[4px]" style={{ left: spriteW * 0.24, width: spriteW * 0.58, top: lay.feetY - spriteH * 0.035, height: spriteH * 0.07 }} />
          <div className="absolute overflow-hidden" style={{ left: 0, top: lay.feetY - spriteH, width: spriteW, height: spriteH }}>
            <div ref={sheetRef} className={`h-full w-[800%] bg-[url('/lenguini/walk-write-2.webp')] bg-[length:100%_100%] bg-no-repeat ${walking ? "" : "invisible"}`} />
            <div ref={standRef} className={`absolute inset-0 bg-[url('/lenguini/stand-write-2.webp')] bg-[length:100%_100%] bg-no-repeat ${walking ? "invisible" : ""}`} />
          </div>
        </div>
      )}

      <style>{`
        @property --sw-ink { syntax: "<length>"; inherits: false; initial-value: 0px; }
        .sw-ink {
          -webkit-mask-image: linear-gradient(90deg, #000 calc(var(--sw-ink) - 0.5em), transparent var(--sw-ink));
          mask-image: linear-gradient(90deg, #000 calc(var(--sw-ink) - 0.5em), transparent var(--sw-ink));
        }
      `}</style>
    </div>
  );
}
