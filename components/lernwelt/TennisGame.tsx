"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { LangKey } from "../../lib/lernwelten-data";
import { seededShuffle, tennisVocab, type TennisPrompt } from "../../lib/tennis-game-data";
import { useT } from "../../lib/i18n";

interface TennisGameProps {
  lang: LangKey;
  accentColor: string;
}

/**
 * Logisches Koordinatensystem des Spielfelds (unabhängig von der tatsächlichen
 * Pixelgröße – die Canvas skaliert per devicePixelRatio + CSS-Größe darauf).
 */
const COURT_W = 480;
// Seitenverhältnis von /public/tennis-lenguini.png (928 × 1695) – so passt das
// Court-Foto später als Hintergrund, ohne beschnitten oder verzerrt zu werden.
const COURT_H = Math.round((COURT_W * 1695) / 928);
const PADDLE_W = 100;
const PADDLE_H = 14;
const PADDLE_Y = COURT_H - Math.round(COURT_H * 0.075);
const BALL_R = 10;
const ZONE_LINE_Y = Math.round(COURT_H * 0.1);
const WIN_SCORE = 5;
// Flugtempo gegenüber der ersten Fassung um 30% gedrosselt.
const BASE_SPEED = 4.6 * 0.7;
const MAX_SPEED = 9.5 * 0.7;
const SPEED_RAMP = 1.07;
const MAX_VX = 6.2 * 0.7;
// Seitenverhältnis von /public/lenguini/lenguini-es.png, damit das Sprite beim
// Zeichnen nicht gestaucht wird.
const PLAYER_SPRITE_W = 96;
const PLAYER_SPRITE_H = Math.round(PLAYER_SPRITE_W * (1327 / 759));
// Feste vertikale Position des Sprites (bewegt sich nur horizontal).
const SPRITE_Y = PADDLE_Y + PADDLE_H - PLAYER_SPRITE_H;

// Netz exakt in der Courtmitte – auf gleicher Höhe wie die Mittellinie im
// Court-Foto (dort liegt der Netzpfosten bei echten Tennisplätzen).
const NET_Y = COURT_H / 2;

// Geometrie des aufgemalten Tennisschlägers: Griff sitzt an der erhobenen
// Pfote im Sprite, der Kopf zeigt von dort schräg nach oben. Alles hängt nur
// von festen Konstanten ab, daher lässt sich daraus auch der exakte
// "Sweetspot" berechnen, an dem der Ball immer abprallen soll.
const RACKET_GRIP_X = PLAYER_SPRITE_W * 0.18;
const RACKET_GRIP_Y = PLAYER_SPRITE_H * 0.3;
const RACKET_DIR_RAW = { x: -0.28, y: -1 };
const RACKET_DIR_LEN = Math.hypot(RACKET_DIR_RAW.x, RACKET_DIR_RAW.y);
const RACKET_DIR_X = RACKET_DIR_RAW.x / RACKET_DIR_LEN;
const RACKET_DIR_Y = RACKET_DIR_RAW.y / RACKET_DIR_LEN;
const RACKET_SHAFT_LEN = PLAYER_SPRITE_W * 0.34;
const RACKET_HEAD_LEN = PLAYER_SPRITE_W * 0.3;
const RACKET_HEAD_WIDTH = PLAYER_SPRITE_W * 0.19;
const RACKET_HANDLE_LEN = PLAYER_SPRITE_W * 0.16;
// Sweetspot = Mitte des Schlägerkopfs, in festen Court-Koordinaten (nur die
// X-Position wandert später mit dem Sprite mit).
const RACKET_SWEET_Y =
  SPRITE_Y + RACKET_GRIP_Y + RACKET_DIR_Y * (RACKET_SHAFT_LEN + RACKET_HEAD_LEN);
const CATCH_MARGIN = 30;

interface Rally {
  prompt: TennisPrompt;
  /** Reihenfolge, in der die drei Optionen auf die Zonen 0/1/2 verteilt sind. */
  zoneOrder: number[];
  power: boolean;
}

type ZoneFlash = { zone: number; kind: "correct" | "wrong" } | null;

function buildDeck(seed: number, prompts: TennisPrompt[]): TennisPrompt[] {
  return seededShuffle(prompts, seed || 1);
}

/**
 * Zeichnet einen simplen Tennisschläger, dessen Griff an `gripX/gripY`
 * ansetzt und dessen Kopf entlang RACKET_DIR nach oben zeigt – damit Lenguini
 * nicht mehr leer dasteht, sondern sichtbar spielbereit ist.
 */
function drawRacket(ctx: CanvasRenderingContext2D, gripX: number, gripY: number) {
  const shaftEndX = gripX + RACKET_DIR_X * RACKET_SHAFT_LEN;
  const shaftEndY = gripY + RACKET_DIR_Y * RACKET_SHAFT_LEN;
  const headCenterX = shaftEndX + RACKET_DIR_X * RACKET_HEAD_LEN;
  const headCenterY = shaftEndY + RACKET_DIR_Y * RACKET_HEAD_LEN;
  const handleStartX = gripX - RACKET_DIR_X * RACKET_HANDLE_LEN;
  const handleStartY = gripY - RACKET_DIR_Y * RACKET_HANDLE_LEN;
  const angle = Math.atan2(RACKET_DIR_Y, RACKET_DIR_X);

  ctx.save();
  ctx.lineCap = "round";

  // Griff + Schaft
  ctx.strokeStyle = "#3A2415";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(handleStartX, handleStartY);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  // Kopf (Bespannung + Rahmen), entlang der Schlägerachse rotiert
  ctx.translate(headCenterX, headCenterY);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(0, 0, RACKET_HEAD_LEN, RACKET_HEAD_WIDTH, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(244,228,193,0.92)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#C1432B";
  ctx.stroke();

  ctx.strokeStyle = "rgba(120,90,50,0.45)";
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i += 1) {
    const t = (i * RACKET_HEAD_WIDTH) / 2.5;
    ctx.beginPath();
    ctx.moveTo(-RACKET_HEAD_LEN * 0.8, t);
    ctx.lineTo(RACKET_HEAD_LEN * 0.8, t);
    ctx.stroke();
  }
  for (let i = -2; i <= 2; i += 1) {
    const t = (i * RACKET_HEAD_LEN) / 2.5;
    ctx.beginPath();
    ctx.moveTo(t, -RACKET_HEAD_WIDTH * 0.8);
    ctx.lineTo(t, RACKET_HEAD_WIDTH * 0.8);
    ctx.stroke();
  }

  ctx.restore();
}

export function TennisGame({ lang, accentColor }: TennisGameProps) {
  const t = useT();
  const prompts = tennisVocab[lang];

  const [started, setStarted] = useState(false);
  const [playerScore, setPlayerScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [rally, setRally] = useState<Rally | null>(null);
  const [zoneFlash, setZoneFlash] = useState<ZoneFlash>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [phase, setPhase] = useState<"playing" | "won" | "lost">("playing");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const paddleXRef = useRef(COURT_W / 2);
  const keysRef = useRef({ left: false, right: false });
  const ballRef = useRef({ x: COURT_W / 2, y: ZONE_LINE_Y + 20, vx: 0, vy: BASE_SPEED });
  const speedRef = useRef(BASE_SPEED);
  const deckRef = useRef<TennisPrompt[]>([]);
  const deckIndexRef = useRef(0);
  const rallyRef = useRef<Rally | null>(null);
  const streakRef = useRef(0);
  const lockedRef = useRef(false);
  const phaseRef = useRef<"playing" | "won" | "lost">("playing");
  const courtImgRef = useRef<HTMLImageElement | null>(null);
  const playerImgRef = useRef<HTMLImageElement | null>(null);

  // `phase` wird auch in verzögerten setTimeout-Callbacks gebraucht (siehe
  // resolveMiss/resolveZone) – dort wäre der State-Wert aus dem Render-Closure
  // zum Zeitpunkt des Feuerns veraltet, daher zusätzlich ein Ref mitführen.
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Court-Hintergrund und Spieler-Sprite einmal vorladen, unabhängig vom
  // Spielstart, damit beim ersten Aufschlag kein Frame lang etwas fehlt.
  useEffect(() => {
    const court = new window.Image();
    court.src = "/tennis-lenguini.png";
    courtImgRef.current = court;
    const player = new window.Image();
    player.src = "/lenguini/lenguini-es.png";
    playerImgRef.current = player;
  }, []);

  function drawZoneWord(order: number[], prompt: TennisPrompt, zone: number): string {
    const optionIndex = order[zone];
    return prompt.options[optionIndex];
  }

  function nextPrompt(): Rally {
    if (deckIndexRef.current >= deckRef.current.length) {
      deckIndexRef.current = 0;
      deckRef.current = buildDeck(Date.now(), prompts ?? []);
    }
    const prompt = deckRef.current[deckIndexRef.current];
    deckIndexRef.current += 1;

    // Zufällige, aber deterministisch aus dem Prompt abgeleitete Zuordnung der
    // drei Optionen auf die Zonen – vermeidet, dass "richtig" immer mittig liegt.
    const order = seededShuffle([0, 1, 2], prompt.id.length * 97 + deckIndexRef.current * 13);
    const power = streakRef.current > 0 && streakRef.current % 3 === 0;
    return { prompt, zoneOrder: order, power };
  }

  function serve(r: Rally) {
    rallyRef.current = r;
    setRally(r);
    ballRef.current = { x: COURT_W / 2, y: ZONE_LINE_Y + 20, vx: (Math.random() - 0.5) * 2, vy: 0 };
    speedRef.current = BASE_SPEED;
    // Kurzer Moment "in der Luft", bevor der Ball fällt, damit Spieler:innen den
    // neuen Begriff lesen können, bevor Reflexe gefragt sind.
    ballRef.current.vy = 0;
    window.setTimeout(() => {
      if (!lockedRef.current) ballRef.current.vy = speedRef.current;
    }, 550);
  }

  function startGame() {
    if (!prompts || prompts.length === 0) return;
    lockedRef.current = false;
    deckRef.current = buildDeck(Date.now(), prompts);
    deckIndexRef.current = 0;
    streakRef.current = 0;
    setStreak(0);
    setPlayerScore(0);
    setOpponentScore(0);
    setPhase("playing");
    setToast(null);
    paddleXRef.current = COURT_W / 2;
    setStarted(true);
    serve(nextPrompt());
  }

  function flashToast(text: string, ms = 900) {
    setToast(text);
    window.setTimeout(() => setToast((t) => (t === text ? null : t)), ms);
  }

  function resolveMiss() {
    lockedRef.current = true;
    streakRef.current = 0;
    setStreak(0);
    setOpponentScore((s) => {
      const next = s + 1;
      if (next >= WIN_SCORE) {
        setPhase("lost");
      }
      return next;
    });
    flashToast(t("Verpasst!", "Missed!"));
    window.setTimeout(() => {
      if (phaseRef.current !== "playing") return;
      lockedRef.current = false;
      serve(nextPrompt());
    }, 700);
  }

  function resolveZone(zone: number) {
    const r = rallyRef.current;
    if (!r || lockedRef.current) return;
    const optionIndex = r.zoneOrder[zone];
    const isCorrect = optionIndex === r.prompt.correctIndex;

    setZoneFlash({ zone, kind: isCorrect ? "correct" : "wrong" });
    window.setTimeout(() => setZoneFlash(null), 500);

    if (isCorrect) {
      lockedRef.current = true;
      const gained = r.power ? 2 : 1;
      streakRef.current += 1;
      setStreak(streakRef.current);
      flashToast(r.power ? `¡Power! +${gained}` : "¡Correcto!");
      setPlayerScore((s) => {
        const next = s + gained;
        if (next >= WIN_SCORE) {
          setPhase("won");
        }
        return next;
      });
      window.setTimeout(() => {
        if (phaseRef.current !== "playing") return;
        lockedRef.current = false;
        serve(nextPrompt());
      }, 750);
    } else {
      streakRef.current = 0;
      setStreak(0);
      flashToast(
        t(
          `Nein – richtig: „${r.prompt.options[r.prompt.correctIndex]}“`,
          `No – correct: "${r.prompt.options[r.prompt.correctIndex]}"`,
        ),
        1100,
      );
      const b = ballRef.current;
      speedRef.current = Math.min(speedRef.current * SPEED_RAMP, MAX_SPEED);
      b.vy = speedRef.current;
      b.vx = (Math.random() - 0.5) * MAX_VX * 0.8;
    }
  }

  // Game loop
  useEffect(() => {
    if (!started) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function resize() {
      const container = containerRef.current;
      if (!container || !canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = container.clientWidth;
      const height = (width * COURT_H) / COURT_W;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const c = canvas.getContext("2d");
      if (c) c.setTransform((width * dpr) / COURT_W, 0, 0, (height * dpr) / COURT_H, 0, 0);
    }
    resize();
    const ro = new ResizeObserver(resize);
    if (containerRef.current) ro.observe(containerRef.current);

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") keysRef.current.left = true;
      if (e.key === "ArrowRight") keysRef.current.right = true;
    }
    function onKeyUp(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") keysRef.current.left = false;
      if (e.key === "ArrowRight") keysRef.current.right = false;
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    function onPointerMove(e: PointerEvent) {
      const c = canvasRef.current;
      if (!c) return;
      const rect = c.getBoundingClientRect();
      const ratio = COURT_W / rect.width;
      const x = (e.clientX - rect.left) * ratio;
      paddleXRef.current = Math.max(PADDLE_W / 2, Math.min(COURT_W - PADDLE_W / 2, x));
    }
    canvas.addEventListener("pointermove", onPointerMove);

    function tick() {
      rafRef.current = requestAnimationFrame(tick);
      if (phase !== "playing" || !ctx) return;

      if (keysRef.current.left) paddleXRef.current = Math.max(PADDLE_W / 2, paddleXRef.current - 7);
      if (keysRef.current.right) paddleXRef.current = Math.min(COURT_W - PADDLE_W / 2, paddleXRef.current + 7);

      const b = ballRef.current;
      b.x += b.vx;
      b.y += b.vy;

      if (b.x - BALL_R < 0) {
        b.x = BALL_R;
        b.vx *= -1;
      } else if (b.x + BALL_R > COURT_W) {
        b.x = COURT_W - BALL_R;
        b.vx *= -1;
      }

      // Zonenlinie oben erreicht (nur wenn Ball nach oben fliegt)
      if (b.vy < 0 && b.y - BALL_R <= ZONE_LINE_Y) {
        const zone = Math.max(0, Math.min(2, Math.floor((b.x / COURT_W) * 3)));
        b.y = ZONE_LINE_Y + BALL_R;
        resolveZone(zone);
      }

      // Schläger-Kollision: Fangfenster um die feste Sweetspot-Höhe, damit der
      // Ball IMMER exakt auf Schlägerhöhe abprallt statt irgendwo am Paddle.
      const px = paddleXRef.current;
      if (
        b.vy > 0 &&
        b.y >= RACKET_SWEET_Y - CATCH_MARGIN &&
        b.y <= RACKET_SWEET_Y + CATCH_MARGIN &&
        b.x >= px - PADDLE_W / 2 - BALL_R &&
        b.x <= px + PADDLE_W / 2 + BALL_R
      ) {
        const offset = Math.max(-1, Math.min(1, (b.x - px) / (PADDLE_W / 2)));
        speedRef.current = Math.min(speedRef.current * SPEED_RAMP, MAX_SPEED);
        b.vy = -speedRef.current;
        b.vx = offset * MAX_VX;
        b.y = RACKET_SWEET_Y;
      } else if (b.vy > 0 && b.y - BALL_R > RACKET_SWEET_Y + CATCH_MARGIN) {
        resolveMiss();
      }

      // Zeichnen
      ctx.clearRect(0, 0, COURT_W, COURT_H);

      // Feld: echtes Court-Foto, solange geladen; sonst schlichter Fallback
      const court = courtImgRef.current;
      if (court && court.complete && court.naturalWidth > 0) {
        ctx.drawImage(court, 0, 0, COURT_W, COURT_H);
      } else {
        ctx.fillStyle = "#B3402C";
        ctx.fillRect(0, 0, COURT_W, COURT_H);
      }

      // Netz in der Courtmitte – so, als würde man wirklich darüber spielen.
      ctx.save();
      ctx.fillStyle = "#241712";
      ctx.fillRect(4, NET_Y - 24, 4, 48);
      ctx.fillRect(COURT_W - 8, NET_Y - 24, 4, 48);
      const netBandH = 16;
      ctx.fillStyle = "rgba(20,14,10,0.3)";
      ctx.fillRect(0, NET_Y - netBandH / 2, COURT_W, netBandH);
      ctx.strokeStyle = "rgba(255,255,255,0.4)";
      ctx.lineWidth = 1;
      for (let x = -netBandH; x < COURT_W + netBandH; x += 9) {
        ctx.beginPath();
        ctx.moveTo(x, NET_Y - netBandH / 2);
        ctx.lineTo(x + netBandH, NET_Y + netBandH / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + netBandH, NET_Y - netBandH / 2);
        ctx.lineTo(x, NET_Y + netBandH / 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, NET_Y - netBandH / 2 - 2, COURT_W, 3);
      ctx.restore();

      // Zielzonen-Linie oben, dezent über dem Court-Foto
      ctx.beginPath();
      ctx.moveTo(0, ZONE_LINE_Y);
      ctx.lineTo(COURT_W, ZONE_LINE_Y);
      ctx.strokeStyle = "#FFFFFF";
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Spieler-Sprite (kleiner Lenguini im Spanien-Trikot) statt Balken;
      // Trefferfläche bleibt unsichtbar das PADDLE_W/PADDLE_H-Rechteck.
      const player = playerImgRef.current;
      const spriteX = px - PLAYER_SPRITE_W / 2;
      if (player && player.complete && player.naturalWidth > 0) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.35)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        ctx.drawImage(player, spriteX, SPRITE_Y, PLAYER_SPRITE_W, PLAYER_SPRITE_H);
        ctx.restore();
        drawRacket(ctx, spriteX + RACKET_GRIP_X, SPRITE_Y + RACKET_GRIP_Y);
      } else {
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.roundRect(px - PADDLE_W / 2, PADDLE_Y, PADDLE_W, PADDLE_H, 7);
        ctx.fill();
      }

      // Ball: echter gelber Tennisball mit den zwei charakteristischen Nähten
      const isPower = rallyRef.current?.power ?? false;
      ctx.save();
      ctx.beginPath();
      ctx.fillStyle = "#D7E639";
      ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(b.x - BALL_R * 0.35, b.y, BALL_R * 0.85, -0.85, 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x + BALL_R * 0.35, b.y, BALL_R * 0.85, Math.PI - 0.85, Math.PI + 0.85);
      ctx.stroke();
      ctx.restore();
      if (isPower) {
        ctx.beginPath();
        ctx.strokeStyle = accentColor;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 3;
        ctx.arc(b.x, b.y, BALL_R + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointermove", onPointerMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, accentColor, phase]);

  if (!prompts || prompts.length === 0) {
    return null;
  }

  return (
    <div className="rounded-[2rem] border border-white/70 bg-white/60 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl sm:p-10">
      <div className="flex items-center gap-4">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-white shadow-md">
          <Image src="/lenguini/lenguini-es.png" alt="Lenguini" fill sizes="56px" className="object-cover object-top" />
        </div>
        <div>
          <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">Lenguini Tennis</h3>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#6B3B24] sm:text-base">
            {t(
              "Triff die Zone mit der richtigen Übersetzung – Zielen entscheidet über den Punkt.",
              "Hit the zone with the correct translation – aim decides the point.",
            )}
          </p>
        </div>
      </div>

      {!started ? (
        <button
          type="button"
          onClick={startGame}
          className="mt-6 rounded-full px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-base"
          style={{ backgroundColor: accentColor }}
        >
          {t("Spiel starten", "Start game")}
        </button>
      ) : (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#6B3B24]/80">
            <span>
              {t("Du", "You")} {playerScore} : {opponentScore} {t("Gegner", "Opponent")}
            </span>
            {streak > 0 ? (
              <span>
                {"🔥".repeat(Math.min(streak, 5))} {t("Serie", "Streak")}: {streak}
              </span>
            ) : (
              <span />
            )}
          </div>

          <div ref={containerRef} className="relative mx-auto mt-3 w-full max-w-[360px] select-none">
            {/* Zonen-Labels */}
            <div className="pointer-events-none absolute left-0 right-0 top-0 z-10 grid grid-cols-3 gap-1 px-1 pt-1.5">
              {[0, 1, 2].map((zone) => {
                const word = rally ? drawZoneWord(rally.zoneOrder, rally.prompt, zone) : "";
                const flash = zoneFlash?.zone === zone ? zoneFlash.kind : null;
                return (
                  <div
                    key={zone}
                    className="rounded-lg border px-1.5 py-1 text-center text-[0.65rem] font-semibold leading-tight transition sm:text-xs"
                    style={
                      flash === "correct"
                        ? { backgroundColor: "#3FA34D", borderColor: "#3FA34D", color: "#fff" }
                        : flash === "wrong"
                          ? { backgroundColor: "#C1432B", borderColor: "#C1432B", color: "#fff" }
                          : { backgroundColor: "rgba(255,255,255,0.85)", borderColor: "rgba(0,0,0,0.1)", color: "#1C120C" }
                    }
                  >
                    {word}
                  </div>
                );
              })}
            </div>

            <canvas
              ref={canvasRef}
              className="block w-full touch-none rounded-2xl border border-black/10 shadow-inner"
              style={{ aspectRatio: `${COURT_W} / ${COURT_H}` }}
            />

            {/* Großes, gut lesbares Zielwort direkt über dem Spieler-Sprite */}
            {rally ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-[30%] z-10 flex justify-center px-4">
                <span
                  className="rounded-2xl border-2 bg-white/95 px-5 py-2 text-center font-serif text-2xl leading-tight text-[#1C120C] shadow-lg sm:text-3xl"
                  style={{ borderColor: accentColor }}
                >
                  {t(rally.prompt.de, rally.prompt.deEn)}
                </span>
              </div>
            ) : null}

            {toast ? (
              <div
                className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-lg"
                style={{ backgroundColor: "#1C120C", opacity: 0.9 }}
              >
                {toast}
              </div>
            ) : null}

            {phase !== "playing" ? (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 rounded-2xl bg-[#1C120C]/80 p-6 text-center backdrop-blur-sm">
                <p className="font-serif text-2xl text-white">
                  {phase === "won" ? "¡Ganaste! 🏆" : t("Fast geschafft!", "Almost there!")}
                </p>
                <p className="text-sm text-white/80">
                  {t("Endstand", "Final score")}: {playerScore} : {opponentScore}
                </p>
                <button
                  type="button"
                  onClick={startGame}
                  className="rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{ backgroundColor: accentColor }}
                >
                  {t("Nochmal spielen", "Play again")}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
