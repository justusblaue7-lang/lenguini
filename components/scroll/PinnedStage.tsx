"use client";

import { Fragment, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/motion";
import { clamp, smooth } from "@/lib/neuro/math";
import type { SceneFactory, SceneInstance } from "@/lib/neuro/scene";

/**
 * Gepinnte Scroll-Bühne ("Apple-Produktseiten-Technik", wie sie 40kts.de mit
 * GSAP ScrollTrigger + Canvas-Bildsequenz baut – hier ohne Bibliothek und ohne
 * vorgerenderte Frames):
 *
 *   <section  class="pin-spacer">   ← hohes Element, erzeugt die Scrollstrecke
 *     <div class="pin-sticky">      ← position: sticky; top: 0; Höhe = Viewport
 *       <canvas/>                   ← prozedurale Szene, rein f(Scrollfortschritt)
 *       Beats                       ← Textblöcke, die per Fortschritt ein-/ausblenden
 *     </div>
 *   </section>
 *
 * Wichtig für `sticky`: kein Vorfahre darf overflow: hidden/auto haben, und
 * die Bühne muss ein direktes Kind von <main> sein (siehe LearningSequenceBar).
 *
 * Der angezeigte Fortschritt wird gegenüber der echten Scrollposition leicht
 * gedämpft (frameratenunabhängig), damit Mausrad-Rucke nicht als Ruckeln im
 * Bild ankommen. Zusätzlich läuft eine ruhige Umgebungsanimation (Zeit-
 * parameter) mit höchstens 30 fps – nur solange die Bühne im Blickfeld ist.
 *
 * `prefers-reduced-motion` (nur auf Geräten mit Maus/Trackpad, siehe lib/motion.ts):
 * keine Pin-Strecke, keine Kamerafahrt. Die Szene wird einmalig im aufgelösten
 * Endzustand (`staticProgress`) gezeichnet. Auf Touch-Geräten läuft immer die
 * volle Scroll-Mechanik – dort setzt schon der Stromsparmodus die Einstellung.
 */

export type { SceneFactory, SceneInstance };
export { usePrefersReducedMotion };

export interface PinnedStageProps {
  id?: string;
  /** Zugänglicher Name der Region. */
  label: string;
  /** Scrollstrecke in Viewport-Höhen (inkl. der einen Höhe, in der die Bühne steht). */
  scrollVh: number;
  scrollVhMobile?: number;
  createScene: SceneFactory;
  /** CSS-Hintergrund hinter dem Canvas (auch vor dem ersten Frame sichtbar). */
  background: string;
  /** Fortschritt, bei dem die statische Variante (reduced motion) gezeichnet wird. */
  staticProgress?: number;
  /** Animierte Textebene (Beats etc.) – nur im Pin-Modus. */
  children: ReactNode;
  /** Statische Textebene – nur bei reduzierter Bewegung. */
  staticOverlay?: ReactNode;
  /**
   * Aufbau der statischen Variante: "overlay" legt `staticOverlay` über die ganze Bühne (Standard),
   * "stacked" zeichnet die Bühne allein und setzt `staticOverlay` darunter in den normalen Fluss –
   * so können sich Bild und Text nicht überlappen.
   */
  staticLayout?: "overlay" | "stacked";
  /** Vollständiger Inhalt für Screenreader (die animierten Beats sind aria-hidden). */
  srContent: ReactNode;
  /** Ambiente Zeitanimation erlauben (Standard: ja). */
  ambient?: boolean;
  /**
   * Fortschrittsschwellen der Stationen: `holder.dataset.step` ist der Index der letzten
   * erreichten Schwelle (für Schrittanzeigen per CSS).
   */
  steps?: number[];
  /** Ersetzt bei reduzierter Bewegung die ganze Sektion (statt Standbild der Szene). */
  reducedFallback?: ReactNode;
  className?: string;
}

export function PinnedStage({
  id,
  label,
  scrollVh,
  scrollVhMobile,
  createScene,
  background,
  staticProgress = 1,
  children,
  staticOverlay,
  staticLayout = "overlay",
  srContent,
  ambient = true,
  steps,
  reducedFallback,
  className = "",
}: PinnedStageProps) {
  const reduced = usePrefersReducedMotion();
  const spacerRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const staticStageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const holder = reduced ? (staticLayout === "stacked" ? staticStageRef.current : spacerRef.current) : stickyRef.current;
    if (!canvas || !holder) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Die Szene wird erst erzeugt, wenn die Bühne fast ins Bild kommt: Weltaufbau und
    // Bitmap-Ebenen kosten ein paar hundert Millisekunden und sollen nicht mit der
    // Hero-Animation um den Haupt-Thread konkurrieren.
    let scene: SceneInstance | null = null;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let inView = false;
    let dirty = true;
    let target = reduced ? staticProgress : 0;
    let shown = target;
    let last = performance.now();
    let ambientAcc = 0;
    let frame = 0;

    const measure = () => {
      const rect = holder.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, w < 800 ? 1.6 : 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      scene?.resize(w, h, dpr);
      dirty = true;
    };
    measure();

    const beats = Array.from(holder.querySelectorAll<HTMLElement>("[data-beat]"));
    const beatBodies = Array.from(holder.querySelectorAll<HTMLElement>("[data-beat-body]"));

    // Höhe des höchsten Textblocks (inkl. unterem Abstand): darüber muss die Szene Platz lassen.
    let bottomInset = 0;
    const measureInsets = () => {
      let m = 0;
      for (const body of beatBodies) {
        const beat = body.closest<HTMLElement>("[data-beat]");
        const pb = beat ? parseFloat(getComputedStyle(beat).paddingBottom) || 0 : 0;
        m = Math.max(m, body.offsetHeight + pb);
      }
      if (Math.abs(m - bottomInset) > 0.5) {
        bottomInset = m;
        holder.style.setProperty("--inset-b", `${m}px`);
        scene?.setInsets?.({ bottom: m });
        dirty = true;
      }
    };

    const ensureScene = (): SceneInstance => {
      if (!scene) {
        scene = createScene(canvas, ctx);
        if (bottomInset > 0) scene.setInsets?.({ bottom: bottomInset });
        scene.resize(w, h, dpr);
        dirty = true;
      }
      return scene;
    };

    measureInsets();

    const updateBeats = (p: number) => {
      for (const el of beats) {
        const from = Number(el.dataset.from);
        const to = Number(el.dataset.to);
        const inLen = Number(el.dataset.in ?? 0.05);
        const outLen = Number(el.dataset.out ?? 0.04);
        const enter = smooth(from, from + inLen, p);
        const exit = to >= 1 ? 1 : 1 - smooth(to - outLen, to, p);
        const vis = Math.min(enter, exit);
        if (vis < 0.003) {
          if (el.style.visibility !== "hidden") {
            el.style.visibility = "hidden";
            el.style.opacity = "0";
          }
          continue;
        }
        el.style.visibility = "visible";
        el.style.opacity = vis.toFixed(3);
        if (el.dataset.scrub !== undefined) {
          // Bühnenelement (kein Textblock): Sichtbarkeit wie beim Beat, dazu der lokale
          // Fortschritt --k (0 bei from, 1 bei to) und --e (Einblendung) für CSS.
          el.style.setProperty("--k", clamp((p - from) / Math.max(1e-6, to - from)).toFixed(4));
          el.style.setProperty("--e", enter.toFixed(4));
          continue;
        }
        el.style.transform = `translate3d(0, ${((1 - enter) * 24 - (1 - exit) * 18).toFixed(1)}px, 0)`;
        const words = el.querySelectorAll<HTMLElement>("[data-w]");
        const n = words.length;
        for (let i = 0; i < n; i++) {
          const st = from + (i / Math.max(1, n)) * inLen * 1.15;
          const we = smooth(st, st + inLen * 0.85, p);
          words[i].style.transform = `translate3d(0, ${((1 - we) * 110).toFixed(1)}%, 0)`;
        }
      }
    };

    const draw = (now: number) => {
      const sc = ensureScene();
      sc.draw(shown, now / 1000, frame++);
      if (!reduced) {
        holder.style.setProperty("--p", shown.toFixed(4));
        updateBeats(shown);
        if (steps) {
          let step = 0;
          for (let i = 0; i < steps.length; i++) if (shown >= steps[i]) step = i;
          if (holder.dataset.step !== String(step)) holder.dataset.step = String(step);
        }
      }
      dirty = false;
    };

    if (reduced) {
      // Statische Variante: einmal im aufgelösten Endzustand zeichnen, sobald sie nahe genug ist.
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) draw(performance.now());
        },
        { rootMargin: "100% 0px 100% 0px" },
      );
      io.observe(holder);
      const ro = new ResizeObserver(() => {
        measure();
        if (scene) draw(performance.now());
      });
      ro.observe(holder);
      return () => {
        io.disconnect();
        ro.disconnect();
        scene?.dispose?.();
      };
    }

    const spacer = spacerRef.current;
    if (!spacer) return;

    const computeTarget = () => {
      const r = spacer.getBoundingClientRect();
      const total = r.height - holder.offsetHeight;
      target = total > 0 ? clamp(-r.top / total) : 0;
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      computeTarget();
      const diff = target - shown;
      if (Math.abs(diff) > 0.00012) {
        // Etwas weicher gedämpft (vorher 9): bei der kurzen Strecke bewegt jeder Mausrad-Ruck mehr Bild
        shown += diff * (1 - Math.exp(-dt * 6.5));
        dirty = true;
      } else if (shown !== target) {
        shown = target;
        dirty = true;
      }
      ambientAcc += dt;
      const ambientDue = ambient && ambientAcc >= 1 / 30;
      if (dirty || ambientDue) {
        if (ambientDue) ambientAcc = 0;
        draw(now);
      }
      if (inView) raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    // Zwei Beobachter: Der weite baut die Szene vorab und zeichnet ein Standbild, damit die
    // Bühne beim Hereinscrollen schon fertig ist. Die Zeichenschleife läuft aber nur, solange
    // die Bühne wirklich im Bild ist – sonst zeichnet sie unsichtbar weiter und bremst die
    // Sektionen darunter (gemessen: ~50 ms pro Frame bei 4-fach gedrosselter CPU).
    const warm = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || inView) return;
        computeTarget();
        shown = target;
        draw(performance.now());
      },
      { rootMargin: "120% 0px 120% 0px" },
    );
    warm.observe(spacer);

    // Die Szene (Weltaufbau, Bitmap-Ebenen: einige hundert Millisekunden) schon in einer
    // Leerlaufphase nach dem Laden bauen – nicht erst beim Heranscrollen, wo sie sonst als
    // Ruckler mitten im Scrollen ankommt.
    const prebuild = () => {
      if (scene || inView) return;
      computeTarget();
      shown = target;
      draw(performance.now());
    };
    const idleId = window.requestIdleCallback ? window.requestIdleCallback(prebuild, { timeout: 4000 }) : null;
    const idleTimer = idleId === null ? window.setTimeout(prebuild, 1800) : null;

    const io = new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting);
      if (inView) {
        computeTarget();
        shown = target;
        ensureScene();
        start();
      }
    });
    io.observe(spacer);

    const ro = new ResizeObserver(() => {
      measure();
      measureInsets();
      if (scene) {
        computeTarget();
        shown = target;
        draw(performance.now());
      }
    });
    ro.observe(holder);
    // Der Text kann sich auch ohne neue Bühnengröße umbrechen (Webfont lädt nach, Sprache wechselt).
    const bodyRo = new ResizeObserver(measureInsets);
    beatBodies.forEach((b) => bodyRo.observe(b));

    return () => {
      inView = false;
      if (raf) cancelAnimationFrame(raf);
      if (idleId !== null) window.cancelIdleCallback(idleId);
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      warm.disconnect();
      io.disconnect();
      ro.disconnect();
      bodyRo.disconnect();
      scene?.dispose?.();
    };
  }, [reduced, createScene, staticProgress, ambient, steps, staticLayout]);

  const sr = <div className="sr-only">{srContent}</div>;

  if (reduced && reducedFallback) {
    return (
      <section id={id} aria-label={label} className={className}>
        {reducedFallback}
      </section>
    );
  }

  if (reduced && staticLayout === "stacked") {
    return (
      <section id={id} ref={spacerRef} aria-label={label} className={`relative overflow-hidden ${className}`} style={{ background }}>
        <div ref={staticStageRef} className="relative h-[min(78svh,50rem)] min-h-[26rem] w-full">
          <canvas ref={canvasRef} data-stacked="1" aria-hidden="true" className="absolute inset-0 block h-full w-full" />
        </div>
        {staticOverlay}
        {sr}
      </section>
    );
  }

  if (reduced) {
    return (
      <section
        id={id}
        ref={spacerRef}
        aria-label={label}
        className={`relative h-[100svh] min-h-[34rem] overflow-hidden ${className}`}
        style={{ background }}
      >
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />
        {staticOverlay}
        {sr}
      </section>
    );
  }

  const spacerStyle = {
    "--pin-vh": scrollVh,
    "--pin-vh-m": scrollVhMobile ?? scrollVh,
  } as CSSProperties;

  return (
    <section id={id} ref={spacerRef} aria-label={label} className={`pin-spacer relative ${className}`} style={spacerStyle}>
      <div ref={stickyRef} className="pin-sticky" style={{ background }}>
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />
        {children}
      </div>
      {sr}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Beat: ein Textblock der Bühne. Sichtbarkeit, Versatz und das wortweise
// Hochgleiten der Überschrift steuert PinnedStage anhand von data-from/-to.
// ---------------------------------------------------------------------------

export interface BeatProps {
  from: number;
  to: number;
  index: string;
  title: string;
  sub?: string;
  tone?: "dark" | "light";
  /** Dunkler Verlauf hinter dem Text (für Beats über hellen Bildteilen). */
  scrim?: boolean;
  /** Länge der Einblendung / Ausblendung in Fortschrittseinheiten. */
  inLen?: number;
  outLen?: number;
  position?: "bottom-left" | "center";
  /** "sm" für lange Überschriften, "xl"/"lg" für Schlusszeilen (Poster): "lg" lässt der Bühne darüber mehr Platz. */
  size?: "sm" | "md" | "lg" | "xl";
}

export function Beat({
  from,
  to,
  index,
  title,
  sub,
  tone = "dark",
  scrim = false,
  inLen = 0.05,
  outLen = 0.04,
  position = "bottom-left",
  size = "md",
}: BeatProps) {
  const words = title.split(" ");
  const color = tone === "dark" ? "text-[#F6EBDD]" : "text-[#24150F]";
  const place =
    position === "center"
      ? "inset-0 flex items-center justify-center px-6 text-center"
      : "inset-x-0 bottom-0 px-[clamp(1.25rem,5vw,4.5rem)] pb-[clamp(2.25rem,10vh,6rem)] pt-48 max-sm:pb-10";

  return (
    <div
      data-beat=""
      data-from={from}
      data-to={to}
      data-in={inLen}
      data-out={outLen}
      aria-hidden="true"
      className={`pointer-events-none invisible absolute z-10 opacity-0 will-change-[transform,opacity] ${place} ${color}`}
    >
      {scrim && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 -z-10 ${
            tone === "dark"
              ? "bg-gradient-to-t from-[#0B0604]/80 via-[#0B0604]/36 to-transparent"
              : // flach-ok: Papier-Schleier für lesbaren Text auf dem Foto, kein Glow
                "bg-[radial-gradient(ellipse_at_bottom_left,rgba(239,224,204,0.97)_0%,rgba(239,224,204,0.8)_36%,rgba(239,224,204,0)_72%)]"
          }`}
        />
      )}
      <div data-beat-body="" className={position === "center" ? "max-w-[46rem]" : size === "xl" ? "max-w-[64rem]" : size === "lg" ? "max-w-[52rem]" : size === "sm" ? "max-w-[36rem]" : "max-w-[34rem]"}>
        <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{index}</p>
        <h3
          className={`mt-3 text-balance font-serif font-medium leading-[1.02] tracking-[-0.035em] ${
            size === "xl"
              ? "text-[clamp(2.1rem,6.4vw,5.4rem)] leading-[0.98]"
              : size === "lg"
                ? "text-[clamp(1.85rem,4.6vw,3.9rem)] leading-[1]"
                : size === "sm"
                  ? "text-[clamp(1.4rem,2.9vw,2.5rem)] leading-[1.1]"
                  : "text-[clamp(1.75rem,4.3vw,3.5rem)]"
          }`}
        >
          {words.map((word, i) => (
            <Fragment key={i}>
              <span className="inline-block overflow-hidden pb-[0.16em] align-bottom -mb-[0.16em]">
                <span data-w="" className="inline-block will-change-transform" style={{ transform: "translate3d(0,110%,0)" }}>
                  {word}
                </span>
              </span>
              {i < words.length - 1 ? " " : null}
            </Fragment>
          ))}
        </h3>
        {sub && (
          <p
            className={`mt-4 max-w-[28rem] text-[clamp(0.95rem,1.25vw,1.08rem)] leading-relaxed opacity-70 max-sm:mt-3 max-sm:text-[0.9rem] max-sm:leading-[1.5] [@media(max-height:600px)]:hidden ${
              position === "center" ? "mx-auto" : ""
            }`}
          >
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}
