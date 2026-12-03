"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";

/**
 * Start der Seite: Lenguini (aus der Raum-Engine, Pose „walkLaptop“) läuft über einen Boden in
 * Perspektive, auf dem die vier Sprachen als Flaggenteppiche liegen, und tippt dabei auf seinem
 * Laptop „Projektbasierte Sprachbildung für jeden“. Jeder Buchstabe erscheint genau dann, wenn
 * der Laptop unter ihm vorbeikommt (ein feiner Lichtstrahl zieht die Spur), am Ende bleibt er
 * hinter dem fertigen Satz stehen. Ohne Bewegung zeigt die Seite genau dieses Endbild.
 *
 * Laufzyklus: public/lenguini/walk-laptop.webp (8 Phasen, Füße auf der Grundlinie), Stehen:
 * stand-laptop.webp. Boden und Teppiche werden für die gemessene Größe berechnet.
 */

const SPRITE = 473 / 640; // Breite : Höhe eines Bildes
const LAPTOP_X = 0.86; // Laptop im Bild (Anteil der Breite, von links)
const LAPTOP_Y = 0.6; // Laptop über den Füßen (Anteil der Höhe)
// Boden: Tiefe Z von ZN (unten) bis ZF (hinten), Horizont bei HOR · Höhe
const HOR = 0.42;
const ZN = 1;
const ZF = 2.6;
const ZPATH = 1.45;
const RUGS: { id: "de" | "en" | "es" | "fr"; label: string; at: number }[] = [
  { id: "de", label: "Deutsch", at: 0.17 },
  { id: "en", label: "English", at: 0.39 },
  { id: "es", label: "Español", at: 0.61 },
  { id: "fr", label: "Français", at: 0.83 },
];

type Pt = [number, number];
type Poly = { c: string; p: Pt[] };

/** Flagge in Teppich-Koordinaten (u nach rechts 0…1, v von hinten 0 nach vorn 1) */
function flag(id: (typeof RUGS)[number]["id"], aspect: number): Poly[] {
  const band = (c: string, v0: number, v1: number): Poly => ({ c, p: [[0, v0], [1, v0], [1, v1], [0, v1]] });
  const col = (c: string, u0: number, u1: number): Poly => ({ c, p: [[u0, 0], [u1, 0], [u1, 1], [u0, 1]] });
  if (id === "de") return [band("#1d1a18", 0, 1 / 3), band("#d21f1b", 1 / 3, 2 / 3), band("#f4c020", 2 / 3, 1)];
  if (id === "fr") return [col("#1f4fa0", 0, 1 / 3), col("#fbf8f2", 1 / 3, 2 / 3), col("#e2433a", 2 / 3, 1)];
  if (id === "es") return [band("#b8221c", 0, 0.25), band("#f1bf2a", 0.25, 0.75), band("#b8221c", 0.75, 1)];
  // Union Jack, in physischen Einheiten (Breite = aspect, Höhe = 1) gebaut
  const a = aspect;
  const toUV = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x / a, y]);
  const diag = (x0: number, y0: number, x1: number, y1: number, t: number, off = 0): Pt[] => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l = Math.hypot(dx, dy);
    const nx = (-dy / l) * (t / 2);
    const ny = (dx / l) * (t / 2);
    const ox = (-dy / l) * off;
    const oy = (dx / l) * off;
    return [
      [x0 + nx + ox, y0 + ny + oy],
      [x1 + nx + ox, y1 + ny + oy],
      [x1 - nx + ox, y1 - ny + oy],
      [x0 - nx + ox, y0 - ny + oy],
    ];
  };
  return [
    { c: "#1d2f6e", p: [[0, 0], [1, 0], [1, 1], [0, 1]] },
    { c: "#fbf8f2", p: toUV(diag(0, 0, a, 1, 0.2)) },
    { c: "#fbf8f2", p: toUV(diag(0, 1, a, 0, 0.2)) },
    { c: "#c8202f", p: toUV(diag(0, 0, a, 1, 0.067, 0.033)) },
    { c: "#c8202f", p: toUV(diag(0, 1, a, 0, 0.067, -0.033)) },
    { c: "#fbf8f2", p: toUV([[0, 0.333], [a, 0.333], [a, 0.667], [0, 0.667]]) },
    { c: "#fbf8f2", p: toUV([[a / 2 - 0.167, 0], [a / 2 + 0.167, 0], [a / 2 + 0.167, 1], [a / 2 - 0.167, 1]]) },
    { c: "#c8202f", p: toUV([[0, 0.4], [a, 0.4], [a, 0.6], [0, 0.6]]) },
    { c: "#c8202f", p: toUV([[a / 2 - 0.1, 0], [a / 2 + 0.1, 0], [a / 2 + 0.1, 1], [a / 2 - 0.1, 1]]) },
  ];
}

export function StartWalk() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const sentence = t("Projektbasierte Sprachbildung für jeden", "Project-based language learning for everyone");
  const words = sentence.split(" ");
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLHeadingElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 1440, h: 480 });
  const [lay, setLay] = useState<{ textEnd: number; textBottom: number; charH: number; multi: boolean; chars: number[] } | null>(null);
  const [phase, setPhase] = useState<"idle" | "walking" | "done">("idle");

  // Maße: Boden, Lenguini, Satz
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ w: r.width, h: r.height });
      const spans = textRef.current ? [...textRef.current.querySelectorAll<HTMLElement>("[data-ch]")] : [];
      if (!spans.length) return;
      const rects = spans.map((s) => s.getBoundingClientRect());
      const charH = rects[0].height;
      setLay({
        textEnd: Math.max(...rects.map((q) => q.right)) - r.left,
        textBottom: Math.max(...rects.map((q) => q.bottom)) - r.top,
        charH,
        // umbrochen (Handy, Tablet): dann tippt er den Satz über den ganzen Weg verteilt
        multi: Math.max(...rects.map((q) => q.top)) - Math.min(...rects.map((q) => q.top)) > charH * 0.5,
        chars: rects.map((q) => (q.left + q.right) / 2 - r.left),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sentence]);

  const W = box.w;
  const H = box.h;
  const proj = (X: number, Z: number): Pt => [W / 2 + ((X / Z) * W) / 2, H * HOR + (H * (1 - HOR) * ZN) / Z];
  const floorY = proj(0, ZPATH)[1];
  const spriteH = Math.min(H * 0.48, W * 0.36);
  const spriteW = spriteH * SPRITE;
  // Endposition: der Laptop steht kurz hinter dem letzten Buchstaben
  const lapStop = lay ? Math.min(lay.multi ? W * 0.84 : lay.textEnd + W * 0.012, W - spriteW * 0.16) : W * 0.8;
  const stopLeft = lapStop - spriteW * LAPTOP_X;
  const startLeft = -spriteW * 1.05;
  const speed = Math.max(170, W * 0.17); // px/s
  const walkMs = ((stopLeft - startLeft) / speed) * 1000;
  // Schrittlänge passend zur Geschwindigkeit (kein Gleiten): ~0,55 Bildhöhen je Zyklus
  const cycle = (spriteH * 0.55) / speed;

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
    const spans = textRef.current ? [...textRef.current.querySelectorAll<HTMLElement>("[data-ch]")] : [];
    if (!walker) return;
    const anims: Animation[] = [];
    const move = walker.animate([{ transform: `translateX(${startLeft - stopLeft}px)` }, { transform: "translateX(0px)" }], { duration: walkMs, easing: "linear", fill: "both" });
    anims.push(move);
    const lap0 = startLeft + spriteW * LAPTOP_X;
    spans.forEach((s, i) => {
      const at = lay.multi ? (i / Math.max(1, spans.length - 1)) * walkMs * 0.94 + walkMs * 0.04 : ((lay.chars[i] - lap0) / speed) * 1000;
      anims.push(
        s.animate(
          [
            { opacity: 0, transform: "translateY(0.35em)", color: "#F26A21" },
            { opacity: 1, transform: "translateY(0)", color: "#F26A21", offset: 0.35 },
            { opacity: 1, transform: "translateY(0)", color: "#1C120C" },
          ],
          { duration: 700, delay: Math.max(0, at), easing: "ease-out", fill: "both" },
        ),
      );
    });
    move.onfinish = () => setPhase("done");
    return () => anims.forEach((a) => a.cancel());
    // Maße sind beim Start festgelegt; ein späteres Umbrechen springt ans Ende (siehe unten)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Größenänderung mitten im Lauf: gleich das Endbild zeigen
  const lastW = useRef(W);
  useEffect(() => {
    if (Math.abs(lastW.current - W) > 40 && phase === "walking") setPhase("done");
    lastW.current = W;
  }, [W, phase]);

  const walking = phase === "walking";
  const hidden = phase === "idle" && !reduced;

  // Boden: Dielen, die zum Horizont laufen, und die vier Teppiche
  const floor = useMemo(() => {
    const far = proj(0, ZF)[1];
    const planks: [Pt, Pt][] = [];
    for (let X = -4; X <= 4.001; X += 0.22) planks.push([proj(X, ZN * 0.62), proj(X, ZF)]);
    const seams: number[] = [];
    for (const Z of [1.12, 1.27, 1.45, 1.66, 1.92]) seams.push(proj(0, Z)[1]);
    const rugs = RUGS.map((r) => {
      const xs = W * r.at;
      const Xc = ((xs - W / 2) / (W / 2)) * ZPATH;
      // Teppichbreite aus dem Abstand der Teppiche: knapp ein Fünftel der Breite
      const rw = 0.37 * ZPATH;
      const rd = 0.42;
      const aspect = rw / rd;
      const at = (u: number, v: number): Pt => proj(Xc - rw / 2 + u * rw, ZPATH + rd / 2 - v * rd);
      const quad = (pts: Pt[]) => pts.map(([u, v]) => at(u, v));
      const fr: [Pt, Pt][] = [];
      for (let k = 0; k <= 10; k++) {
        const v = k / 10;
        fr.push([at(0, v), at(-0.035, v)]);
        fr.push([at(1, v), at(1.035, v)]);
      }
      return {
        ...r,
        shadow: quad([[0.01, 0.06], [1.02, 0.06], [1.02, 1.06], [0.01, 1.06]]),
        body: quad([[0, 0], [1, 0], [1, 1], [0, 1]]),
        inner: quad([[0.035, 0.08], [0.965, 0.08], [0.965, 0.92], [0.035, 0.92]]),
        polys: flag(r.id, aspect * 0.92).map((p) => ({ c: p.c, p: p.p.map(([u, v]) => at(0.035 + u * 0.93, 0.08 + v * 0.84)) })),
        fringe: fr,
        // Name vor dem Teppich, nicht über den Rand hinaus
        labelAt: [Math.min(W - 44, Math.max(44, at(0.5, 1.22)[0])), at(0.5, 1.22)[1]] as Pt,
      };
    });
    return { far, planks, seams, rugs };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H]);

  const pts = (p: Pt[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const beamTop = lay ? lay.textBottom + 4 : 0;
  const lapY = floorY - spriteH * LAPTOP_Y;

  return (
    <div ref={boxRef} className="sw relative h-[clamp(19rem,40vw,30rem)] w-full select-none overflow-hidden">
      {/* Boden mit Teppichen */}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="absolute inset-0" aria-hidden="true">
        <defs>
          <linearGradient id="sw-floor" x1="0" y1={floor.far} x2="0" y2={H} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#f3dcc4" stopOpacity="0" />
            <stop offset="0.18" stopColor="#efd2b2" stopOpacity="0.7" />
            <stop offset="1" stopColor="#e2b98f" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="sw-side" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" />
            <stop offset="0.1" stopColor="#fff" />
            <stop offset="0.9" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <mask id="sw-mask">
            <rect x="0" y="0" width={W} height={H} fill="url(#sw-side)" />
          </mask>
        </defs>
        <g mask="url(#sw-mask)">
          <rect x="0" y={floor.far} width={W} height={H - floor.far} fill="url(#sw-floor)" />
          {floor.planks.map(([a, b], i) => (
            <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#8a5a3a" strokeOpacity="0.14" strokeWidth="1" />
          ))}
          {floor.seams.map((y, i) => (
            <line key={`s${i}`} x1="0" y1={y} x2={W} y2={y} stroke="#8a5a3a" strokeOpacity="0.07" strokeWidth="1" />
          ))}
          <line x1="0" y1={floor.far} x2={W} y2={floor.far} stroke="#8a5a3a" strokeOpacity="0.16" strokeWidth="1" />
        </g>
        {floor.rugs.map((r) => (
          <g key={r.id}>
            <polygon points={pts(r.shadow)} fill="#5a3420" fillOpacity="0.14" />
            {r.fringe.map(([a, b], k) => (
              <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#efe3cf" strokeWidth="1.3" strokeLinecap="round" />
            ))}
            <polygon points={pts(r.body)} fill="#efe3cf" />
            {r.polys.map((p, k) => (
              <polygon key={k} points={pts(p.p)} fill={p.c} />
            ))}
            <polygon points={pts(r.inner)} fill="none" stroke="#1C120C" strokeOpacity="0.12" strokeWidth="1" />
            <text x={r.labelAt[0]} y={r.labelAt[1]} textAnchor="middle" fontSize={Math.max(9.5, Math.min(13, W / 110))} fontWeight="600" letterSpacing={W < 500 ? "0.06em" : "0.12em"} fill="#1C120C" fillOpacity="0.5">
              {r.label.toUpperCase()}
            </text>
          </g>
        ))}
      </svg>

      {/* Der Satz, den er tippt */}
      <h1
        ref={textRef}
        aria-label={sentence}
        className="absolute left-[6%] right-[6%] top-[9%] text-[clamp(1.85rem,3.7vw,3.4rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-[#1C120C] lg:right-auto"
      >
        {words.map((w, wi) => (
          <span key={wi} aria-hidden="true" className="inline-block whitespace-nowrap">
            {[...w].map((ch, ci) => (
              <span key={ci} data-ch="" className={`inline-block ${hidden ? "opacity-0" : ""}`}>
                {ch}
              </span>
            ))}
            {wi < words.length - 1 && <span className="inline-block w-[0.26em]" />}
          </span>
        ))}
      </h1>

      {/* Lenguini */}
      {lay && (
        <div
          ref={walkerRef}
          className={`absolute top-0 ${hidden ? "invisible" : ""}`}
          style={{ left: stopLeft, width: spriteW, height: H }}
        >
          {/* Spur: Lichtstrahl vom Laptop zur Schreibstelle, darüber der Cursor */}
          <span
            className={`absolute w-[2px] rounded-full bg-gradient-to-t from-[#F26A21]/0 via-[#F26A21]/45 to-[#F26A21] transition-opacity duration-500 ${walking ? "opacity-100" : "opacity-0"}`}
            style={{ left: spriteW * LAPTOP_X, top: beamTop, height: Math.max(0, lapY - beamTop - spriteH * 0.06) }}
          />
          {!lay.multi && <span className={`absolute w-[3px] rounded-full bg-[#F26A21] ${phase === "done" || reduced ? "sw-blink" : ""}`} style={{ left: spriteW * LAPTOP_X - 1, top: lay.textBottom - lay.charH * 0.86, height: lay.charH * 0.72 }} />}
          <span className="absolute rounded-[50%] bg-[#3a2418]/18 blur-[3px]" style={{ left: spriteW * 0.24, width: spriteW * 0.58, top: floorY - spriteH * 0.03, height: spriteH * 0.06 }} />
          <div className="absolute overflow-hidden" style={{ left: 0, top: floorY - spriteH, width: spriteW, height: spriteH }}>
            {walking ? (
              <div className="sw-sheet h-full w-[800%] bg-[url('/lenguini/walk-laptop.webp')] bg-[length:100%_100%] bg-no-repeat" style={{ animationDuration: `${cycle.toFixed(3)}s` }} />
            ) : (
              <div className="h-full w-full bg-[url('/lenguini/stand-laptop.webp')] bg-[length:100%_100%] bg-no-repeat" />
            )}
          </div>
        </div>
      )}

      <style>{`
        .sw-sheet { animation: swStep 0.6s steps(8) infinite; }
        @keyframes swStep { to { transform: translateX(-100%); } }
        .sw-blink { animation: swBlink 1.05s steps(1) 6 forwards; }
        @keyframes swBlink { 50% { opacity: 0; } 100% { opacity: 0; } }
        [data-motion="reduce"] .sw-blink { animation: none; opacity: 0; }
      `}</style>
    </div>
  );
}
