"use client";

import { Caveat } from "next/font/google";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useT } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";

/**
 * Start der Seite: vier Teppiche in den Flaggen der Sprachen werden hintereinander ausgerollt,
 * Lenguini (aus der Raum-Engine, Pose „walkWrite“) läuft darüber und schreibt dabei mit dem Stift
 * in sein Notizbuch. Hinter ihm entsteht in Handschrift „Projektbasierte Sprachbildung für
 * jeden“ – die Schrift wächst genau mit seinem Stift mit. Am Ende steht er hinter dem Satz.
 * Ohne Bewegung zeigt die Seite dieses Endbild.
 *
 * Teppiche: public/lenguini/rug-*.webp (gewebt, mit Fransen) auf einer Ebene in echter
 * Perspektive (CSS 3D). Laufzyklus: walk-write.webp (8 Phasen), Stehen: stand-write.webp.
 */

const hand = Caveat({ subsets: ["latin"], weight: ["600"], display: "swap" });

const SPRITE = 523 / 640; // Breite : Höhe eines Bildes
const PEN_X = 0.86; // Stift im Bild (Anteil der Breite, von links)
const RUGS = ["de", "en", "es", "fr"] as const;
const RUG_ASPECT = 1192 / 626;
const UNROLL_MS = 900;
const UNROLL_GAP = 420;
const WALK_DELAY = 350;

export function StartWalk() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const sentence = t("Projektbasierte Sprachbildung für jeden", "Project-based language learning for everyone");
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLHeadingElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const markRef = useRef<HTMLSpanElement>(null);
  const rugRefs = useRef<(HTMLDivElement | null)[]>([]);
  const walkerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 1440, h: 480 });
  const [lay, setLay] = useState<{ feetY: number; rugW: number; textLeft: number; textW: number } | null>(null);
  const [phase, setPhase] = useState<"idle" | "walking" | "done">("idle");

  // Maße: Lage der Teppichmitte auf dem Bildschirm, Breite eines Teppichs, Lage des Satzes
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ w: r.width, h: r.height });
      const mark = markRef.current?.getBoundingClientRect();
      const rug = rugRefs.current[1]?.getBoundingClientRect();
      const line = lineRef.current;
      if (!mark || !rug || !line) return;
      setLay({ feetY: mark.top - r.top, rugW: rug.width, textLeft: (textRef.current?.offsetLeft ?? 0) + line.offsetLeft, textW: line.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // erst mit geladener Handschrift stimmt die Breite des Satzes
    void document.fonts?.load(`600 32px ${hand.style.fontFamily}`).then(measure);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [sentence]);

  const W = box.w;
  const H = box.h;
  const spriteH = lay ? Math.min(H * 0.52, lay.rugW * 0.74) : H * 0.45;
  const spriteW = spriteH * SPRITE;
  const textEnd = lay ? lay.textLeft + lay.textW : W * 0.8;
  // Passt der Satz samt Lenguini nebeneinander (Desktop), steht der Satz hinter ihm auf
  // Brusthöhe und er bleibt kurz dahinter stehen; sonst (Handy) steht er über ihm.
  const above = textEnd + spriteW * 1.1 > W * 0.98;
  const stopLeft = above ? Math.min(W * 0.56, W - spriteW * 1.02) : Math.min(textEnd + W * 0.022 - spriteW * 0.3, W - spriteW * 1.02);
  const startLeft = -spriteW * 1.05;
  const speed = Math.max(170, W * 0.17); // px/s
  const walkMs = ((stopLeft - startLeft) / speed) * 1000;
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
    const text = textRef.current;
    if (!walker || !text) return;
    const anims: Animation[] = [];
    // Teppiche: hintereinander ausrollen
    rugRefs.current.forEach((rug, i) => {
      if (!rug) return;
      const delay = i * UNROLL_GAP;
      anims.push(rug.animate([{ clipPath: "inset(-20% 100% -20% 0)" }, { clipPath: "inset(-20% 0% -20% 0)" }], { duration: UNROLL_MS, delay, easing: "cubic-bezier(0.3, 0.6, 0.35, 1)", fill: "both" }));
      const roll = rug.querySelector<HTMLElement>("[data-roll]");
      if (roll)
        anims.push(
          roll.animate(
            [
              { left: "0%", transform: "translateX(-50%) translateZ(1.1rem) scaleX(1)", opacity: 1 },
              { left: "100%", transform: "translateX(-50%) translateZ(0.35rem) scaleX(0.35)", opacity: 1, offset: 0.96 },
              { left: "100%", transform: "translateX(-50%) translateZ(0.3rem) scaleX(0.3)", opacity: 0 },
            ],
            { duration: UNROLL_MS, delay, easing: "cubic-bezier(0.3, 0.6, 0.35, 1)", fill: "both" },
          ),
        );
    });
    // Lenguini geht los
    const move = walker.animate([{ transform: `translateX(${startLeft - stopLeft}px)` }, { transform: "translateX(0px)" }], { duration: walkMs, delay: WALK_DELAY, easing: "linear", fill: "both" });
    anims.push(move);
    // Die Schrift wächst mit dem Stift: sichtbar bis zur Stiftspitze
    const pen0 = startLeft + spriteW * PEN_X;
    const t0 = above ? WALK_DELAY + walkMs * 0.12 : WALK_DELAY + ((lay.textLeft - pen0) / speed) * 1000;
    const t1 = above ? WALK_DELAY + walkMs : WALK_DELAY + ((textEnd + 8 - pen0) / speed) * 1000;
    anims.push(text.animate([{ ["--sw-ink" as string]: "0px" }, { ["--sw-ink" as string]: `${lay.textW + 24}px` }], { duration: Math.max(1, t1 - t0), delay: Math.max(0, t0), easing: "linear", fill: "both" }));
    move.onfinish = () => setPhase("done");
    return () => anims.forEach((a) => a.cancel());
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

  return (
    <div ref={boxRef} className="sw relative h-[clamp(15.5rem,36vw,27rem)] w-full select-none overflow-hidden">
      {/* Die Teppiche: eine Bahn in Perspektive, darauf läuft er */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[66%] [perspective:70rem] [perspective-origin:50%_-10%]">
        <div className="absolute inset-x-[2.5%] bottom-[10%] max-sm:inset-x-[-14%] flex items-center gap-[0.6%] [transform-style:preserve-3d] [transform:rotateX(60deg)] [transform-origin:50%_100%]">
          {RUGS.map((id, i) => (
            <div
              key={id}
              ref={(el) => {
                rugRefs.current[i] = el;
              }}
              className={`relative flex-1 [transform-style:preserve-3d] ${hidden ? "[clip-path:inset(0_100%_0_0)]" : ""}`}
              style={{ aspectRatio: RUG_ASPECT }}
            >
              <span className="absolute inset-[6%_3%_2%_4%] rounded-[2px] bg-[#5a3420]/22 blur-[6px]" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/lenguini/rug-${id}.webp`} alt="" width={1192} height={626} decoding="async" className="relative block h-full w-full" />
              {/* die noch aufgerollte Rolle (Rückseite aus Jute) */}
              <span
                data-roll=""
                className="pointer-events-none absolute -bottom-[1%] -top-[1%] left-0 w-[4.5%] rounded-full bg-[linear-gradient(90deg,#8f7656_0%,#d9c4a0_35%,#efe0c2_55%,#b89c75_80%,#7d6446_100%)] opacity-0 shadow-[0_0_0.4rem_rgba(60,30,15,0.3)]"
              />
              {i === 1 && <span ref={markRef} className="absolute left-1/2 top-1/2 h-px w-px" />}
            </div>
          ))}
        </div>
      </div>

      {/* Der Satz in seiner Handschrift – wächst mit dem Stift */}
      <h1
        ref={textRef}
        className={`${hand.className} sw-ink absolute left-[5%] whitespace-nowrap text-[clamp(1.4rem,5vw,4.5rem)] font-semibold leading-none tracking-[0.005em] text-[#2a1a12]`}
        style={{ bottom: lay ? H - lay.feetY + spriteH * (above ? 1.06 : 0.38) : "40%", ["--sw-ink" as string]: hidden ? "0px" : "200vw" } as CSSProperties}
      >
        <span ref={lineRef}>{sentence}</span>
      </h1>

      {/* Lenguini */}
      {lay && (
        <div ref={walkerRef} aria-hidden="true" className={`absolute top-0 ${hidden ? "invisible" : ""}`} style={{ left: stopLeft, width: spriteW, height: H }}>
          <span className="absolute rounded-[50%] bg-[#3a2418]/22 blur-[4px]" style={{ left: spriteW * 0.22, width: spriteW * 0.6, top: lay.feetY - spriteH * 0.035, height: spriteH * 0.07 }} />
          <div className="absolute overflow-hidden" style={{ left: 0, top: lay.feetY - spriteH, width: spriteW, height: spriteH }}>
            {walking ? (
              <div className="sw-sheet h-full w-[800%] bg-[url('/lenguini/walk-write.webp')] bg-[length:100%_100%] bg-no-repeat" style={{ animationDuration: `${cycle.toFixed(3)}s` }} />
            ) : (
              <div className="h-full w-full bg-[url('/lenguini/stand-write.webp')] bg-[length:100%_100%] bg-no-repeat" />
            )}
          </div>
        </div>
      )}

      <style>{`
        @property --sw-ink { syntax: "<length>"; inherits: false; initial-value: 0px; }
        .sw-ink {
          -webkit-mask-image: linear-gradient(90deg, #000 calc(var(--sw-ink) - 0.45em), transparent var(--sw-ink));
          mask-image: linear-gradient(90deg, #000 calc(var(--sw-ink) - 0.45em), transparent var(--sw-ink));
        }
        .sw-sheet { animation: swStep 0.6s steps(8) infinite; }
        @keyframes swStep { to { transform: translateX(-100%); } }
      `}</style>
    </div>
  );
}
