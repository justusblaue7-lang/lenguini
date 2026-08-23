"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { LangKey } from "../../lib/lernwelten-data";
import {
  isTypingAnswerCorrect,
  seededShuffle,
  typingVocab,
  TYPING_LEVELS,
  type TypingLevel,
  type TypingPrompt,
} from "../../lib/tennis-game-data";
import { useT } from "../../lib/i18n";

interface TennisTypingGameProps {
  lang: LangKey;
  accentColor: string;
}

const LEVEL_META: Record<TypingLevel, { label: string; hintDe: string; hintEn: string }> = {
  A1: { label: "A1", hintDe: "Grundwortschatz", hintEn: "Basic vocabulary" },
  A2B1: { label: "A2–B1", hintDe: "Alltagssprache", hintEn: "Everyday language" },
  B2: { label: "B2", hintDe: "Abstrakter Wortschatz", hintEn: "Abstract vocabulary" },
  C1C2: { label: "C1–C2", hintDe: "Anspruchsvoll & nuanciert", hintEn: "Advanced & nuanced" },
};

// ---------------------------------------------------------------------------
// Spielidee
// ---------------------------------------------------------------------------
//
// Zwei Modi wechseln sich ab:
//
//   1. FLASHCARD  – ein deutsches Wort/eine Wendung im vor Spielstart
//      gewählten Niveau (A1 / A2–B1 / B2 / C1–C2) erscheint, die englische
//      Übersetzung wird getippt statt erkannt (aktiver Abruf statt Multiple
//      Choice – siehe Kommentar bei `typingVocab`). Richtig = Punkt.
//
//   2. RALLY      – ein einzelner, entscheidender Ballwechsel auf einem
//      echten Tennis-Court: Lenguini im England-Trikot (Spieler:in) gegen
//      Lenguini im Spanien-Trikot (KI). Ausgelöst durch (a) eine falsche
//      Übersetzung – dann verteidigt die Rally den bisherigen Punktestand –
//      oder (b) den 10. richtigen Punkt – dann entscheidet die Rally den
//      Matchgewinn. Verloren wird eine Rally immer komplett: der Punktestand
//      fällt auf null zurück, ganz gleich aus welchem Anlass sie gespielt
//      wurde. Gewonnen wird nur, wer 10 Punkte UND den abschließenden
//      Matchball gewinnt.
//
// Die KI wird über eine Sitzung hinweg schrittweise stärker (siehe
// `confirmedWinsRef`) – "adaptiv", aber nach oben gedeckelt, damit das Spiel
// nie unfair wird.
// ---------------------------------------------------------------------------

type Stage = "intro" | "flashcard" | "rally" | "victory";
type RallyReason = "save" | "matchpoint";
type RallyOutcome = "won" | "lost";

const WIN_POINTS = 10;

// Court-Geometrie – Seitenverhältnis von /public/tennis-lenguini.png (echtes
// Court-Foto, bereits im Zonen-Tennisspiel bewährt).
const COURT_W = 480;
const COURT_H = Math.round(COURT_W * (500 / 274));
const NET_Y = COURT_H / 2;
const BALL_R = 9;

// Spieler-Sprite (Lenguini im England-Trikot) – Seitenverhältnis von
// /public/lenguini/lenguini-en.png (761 × 1268).
const P_SPRITE_W = 112;
const P_SPRITE_H = Math.round(P_SPRITE_W * (1268 / 761));
const P_BOTTOM_MARGIN = 4;
const P_SPRITE_Y = COURT_H - P_BOTTOM_MARGIN - P_SPRITE_H;
const P_BASE_Y = P_SPRITE_Y + P_SPRITE_H * 0.34;
const P_REACH_Y = 34;
const P_REACH_X = 62;

// Gegner-Sprite (Lenguini im Spanien-Trikot) – kleiner und weiter oben, für
// einen Tiefeneindruck ("weiter weg auf dem Court"). Seitenverhältnis von
// /public/lenguini/lenguini-es.png (759 × 1327).
const O_SCALE = 0.64;
const O_SPRITE_W = Math.round(P_SPRITE_W * O_SCALE);
const O_SPRITE_H = Math.round(O_SPRITE_W * (1327 / 759));
const O_TOP_MARGIN = 8;
const O_SPRITE_Y = O_TOP_MARGIN;
const O_BASE_Y = O_SPRITE_Y + O_SPRITE_H * 0.34;
const O_REACH_Y = 30;
const O_REACH_X = 52;

// Schlägerform (gemeinsam für beide Seiten, siehe `drawRacket`).
const P_RACKET_DIR = normalizeDir(-0.3, -1);
const O_RACKET_DIR = normalizeDir(0.35, 1);
const P_GRIP = { x: P_SPRITE_W * 0.185, y: P_SPRITE_H * 0.3 };
const O_GRIP = { x: O_SPRITE_W * 0.68, y: O_SPRITE_H * 0.51 };
const P_RACKET = {
  shaft: P_SPRITE_W * 0.34,
  head: P_SPRITE_W * 0.3,
  headW: P_SPRITE_W * 0.19,
  handle: P_SPRITE_W * 0.16,
};
const O_RACKET = {
  shaft: O_SPRITE_W * 0.34,
  head: O_SPRITE_W * 0.3,
  headW: O_SPRITE_W * 0.19,
  handle: O_SPRITE_W * 0.16,
};

// Ballphysik – zügig von der ersten Sekunde an, damit sich der Ballwechsel
// wie echtes Tennis anfühlt statt wie eine gemütliche Übung. Tempo steigt
// zusätzlich pro Kontakt (siehe SPEED_RAMP), bis MAX_SPEED erreicht ist.
const BASE_SPEED = 4.5;
const MAX_SPEED = 9.2;
const SPEED_RAMP = 1.09;
const MAX_VX = 5.6;
const ARC_LIFT = 44;

function normalizeDir(x: number, y: number) {
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Zeichnet einen einfachen Tennisschläger: Griff+Schaft als Linie, Kopf als
 * bespannte Ellipse. `dir` zeigt vom Griff zum Kopf; `swingKick` dreht diese
 * Richtung kurzzeitig für einen sichtbaren Schwung (siehe Aufruf in `tick`).
 */
function drawRacket(
  ctx: CanvasRenderingContext2D,
  gripX: number,
  gripY: number,
  dir: { x: number; y: number },
  geo: { shaft: number; head: number; headW: number; handle: number },
  swingKick: number,
  frameColor: string,
) {
  const cosK = Math.cos(swingKick);
  const sinK = Math.sin(swingKick);
  const dX = dir.x * cosK - dir.y * sinK;
  const dY = dir.x * sinK + dir.y * cosK;
  const shaftEndX = gripX + dX * geo.shaft;
  const shaftEndY = gripY + dY * geo.shaft;
  const headCenterX = shaftEndX + dX * geo.head;
  const headCenterY = shaftEndY + dY * geo.head;
  const handleStartX = gripX - dX * geo.handle;
  const handleStartY = gripY - dY * geo.handle;
  const angle = Math.atan2(dY, dX);

  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#3A2415";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(handleStartX, handleStartY);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  ctx.translate(headCenterX, headCenterY);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(0, 0, geo.head, geo.headW, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(244,228,193,0.92)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = frameColor;
  ctx.stroke();

  ctx.strokeStyle = "rgba(120,90,50,0.4)";
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i += 1) {
    const t = (i * geo.headW) / 2.5;
    ctx.beginPath();
    ctx.moveTo(-geo.head * 0.8, t);
    ctx.lineTo(geo.head * 0.8, t);
    ctx.stroke();
  }
  for (let i = -2; i <= 2; i += 1) {
    const t = (i * geo.head) / 2.5;
    ctx.beginPath();
    ctx.moveTo(t, -geo.headW * 0.8);
    ctx.lineTo(t, geo.headW * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  flightElapsed: number;
  flightDuration: number;
}

export function TennisTypingGame({ lang, accentColor }: TennisTypingGameProps) {
  const t = useT();
  const levelDecks = typingVocab[lang];

  const [stage, setStage] = useState<Stage>("intro");
  const [level, setLevel] = useState<TypingLevel>("B2");
  const prompts = levelDecks?.[level];
  const [points, setPoints] = useState(0);
  const [rallyReason, setRallyReason] = useState<RallyReason>("save");
  const [rallyOutcome, setRallyOutcome] = useState<RallyOutcome | null>(null);
  const [prompt, setPrompt] = useState<TypingPrompt | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "correct" | "wrong"; text: string } | null>(
    null,
  );
  const [inputLocked, setInputLocked] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const deckRef = useRef<TypingPrompt[]>([]);
  const deckIndexRef = useRef(0);
  const dueSoonRef = useRef<Array<{ id: string; dueAtDraw: number }>>([]);
  const drawCountRef = useRef(0);

  const confirmedWinsRef = useRef(0);
  const resolvingRef = useRef(false);

  const ballRef = useRef<BallState>({
    x: COURT_W / 2,
    y: P_BASE_Y,
    vx: 0,
    vy: 0,
    flightElapsed: 0,
    flightDuration: 1,
  });
  const speedRef = useRef(BASE_SPEED);
  const playerXRef = useRef(COURT_W / 2);
  const aiXRef = useRef(COURT_W / 2);
  const aiTargetXRef = useRef(COURT_W / 2);
  const aiReactedRef = useRef(false);
  const keysRef = useRef({ left: false, right: false });
  const trailRef = useRef<Array<{ x: number; y: number; h: number }>>([]);
  const playerSwingRef = useRef(-9999);
  const aiSwingRef = useRef(-9999);
  const rallyOverRef = useRef(false);
  const serveTimeoutRef = useRef<number | null>(null);

  const courtImgRef = useRef<HTMLImageElement | null>(null);
  const playerImgRef = useRef<HTMLImageElement | null>(null);
  const oppImgRef = useRef<HTMLImageElement | null>(null);

  const allPromptsRef = useRef<TypingPrompt[]>(prompts ?? []);
  useEffect(() => {
    allPromptsRef.current = prompts ?? [];
  }, [prompts]);

  // Assets einmal vorladen, unabhängig vom Spielstart.
  useEffect(() => {
    const court = new window.Image();
    court.src = "/tennis-lenguini.png";
    courtImgRef.current = court;
    const player = new window.Image();
    player.src = "/lenguini/lenguini-en.png";
    playerImgRef.current = player;
    const opp = new window.Image();
    opp.src = "/lenguini/lenguini-es.png";
    oppImgRef.current = opp;
  }, []);

  function nextFlashcard() {
    const all = allPromptsRef.current;
    if (all.length === 0) return;
    drawCountRef.current += 1;

    const dueIndex = dueSoonRef.current.findIndex((d) => d.dueAtDraw <= drawCountRef.current);
    if (dueIndex !== -1) {
      const due = dueSoonRef.current[dueIndex];
      dueSoonRef.current = dueSoonRef.current.filter((_, i) => i !== dueIndex);
      const found = all.find((p) => p.id === due.id);
      if (found) {
        setPrompt(found);
        setAnswer("");
        setFeedback(null);
        setInputLocked(false);
        return;
      }
    }

    if (deckIndexRef.current >= deckRef.current.length) {
      deckIndexRef.current = 0;
      deckRef.current = seededShuffle(all, Date.now() % 2147483647 || 1);
    }
    const next = deckRef.current[deckIndexRef.current];
    deckIndexRef.current += 1;
    setPrompt(next);
    setAnswer("");
    setFeedback(null);
    setInputLocked(false);
  }

  function startGame() {
    if (!prompts || prompts.length === 0) return;
    deckRef.current = seededShuffle(prompts, Date.now() % 2147483647 || 1);
    deckIndexRef.current = 0;
    dueSoonRef.current = [];
    drawCountRef.current = 0;
    setPoints(0);
    setStage("flashcard");
    nextFlashcard();
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }

  function submitAnswer() {
    if (inputLocked || !prompt) return;
    const correct = isTypingAnswerCorrect(answer, prompt);

    if (correct) {
      setInputLocked(true);
      setFeedback({ kind: "correct", text: t("Richtig! ✓", "Correct! ✓") });
      const nextPoints = points + 1;
      setPoints(nextPoints);

      window.setTimeout(() => {
        if (nextPoints >= WIN_POINTS) {
          beginRally("matchpoint");
        } else {
          nextFlashcard();
          window.setTimeout(() => inputRef.current?.focus(), 60);
        }
      }, 650);
    } else {
      setInputLocked(true);
      dueSoonRef.current.push({ id: prompt.id, dueAtDraw: drawCountRef.current + 3 });
      setFeedback({
        kind: "wrong",
        text: t(`Richtig wäre: „${prompt.answer}“`, `The correct answer: "${prompt.answer}"`),
      });
      window.setTimeout(() => beginRally("save"), 1300);
    }
  }

  function beginRally(reason: RallyReason) {
    setRallyReason(reason);
    setRallyOutcome(null);
    rallyOverRef.current = false;
    resolvingRef.current = false;

    ballRef.current = {
      x: COURT_W / 2,
      y: P_BASE_Y - 6,
      vx: 0,
      vy: 0,
      flightElapsed: 0,
      flightDuration: 1,
    };
    speedRef.current = BASE_SPEED;
    playerXRef.current = COURT_W / 2;
    aiXRef.current = COURT_W / 2;
    aiTargetXRef.current = COURT_W / 2;
    aiReactedRef.current = false;
    trailRef.current = [];
    playerSwingRef.current = -9999;
    aiSwingRef.current = -9999;

    setStage("rally");

    if (serveTimeoutRef.current) window.clearTimeout(serveTimeoutRef.current);
    serveTimeoutRef.current = window.setTimeout(() => {
      const b = ballRef.current;
      b.vx = (Math.random() - 0.5) * 1.6;
      b.vy = -speedRef.current;
      b.flightElapsed = 0;
      b.flightDuration = Math.max(1, (b.y - O_BASE_Y) / speedRef.current);
    }, 620);
  }

  function resolveRally(outcome: RallyOutcome) {
    if (resolvingRef.current) return;
    resolvingRef.current = true;
    rallyOverRef.current = true;
    if (outcome === "won") confirmedWinsRef.current += 1;
    setRallyOutcome(outcome);
  }

  function continueAfterRally() {
    const wasMatchpoint = rallyReason === "matchpoint";
    if (rallyOutcome === "won") {
      if (wasMatchpoint) {
        setStage("victory");
        return;
      }
      setStage("flashcard");
      nextFlashcard();
    } else {
      setPoints(0);
      dueSoonRef.current = [];
      drawCountRef.current = 0;
      deckIndexRef.current = deckRef.current.length; // erzwingt frischen Shuffle
      setStage("flashcard");
      nextFlashcard();
    }
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }

  // Rally-Loop
  useEffect(() => {
    if (stage !== "rally") return;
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
      playerXRef.current = clamp(x, P_REACH_X / 2, COURT_W - P_REACH_X / 2);
    }
    canvas.addEventListener("pointermove", onPointerMove);

    function tick() {
      rafRef.current = requestAnimationFrame(tick);
      if (!ctx || rallyOverRef.current) return;

      if (keysRef.current.left) playerXRef.current = Math.max(P_REACH_X / 2, playerXRef.current - 10.5);
      if (keysRef.current.right)
        playerXRef.current = Math.min(COURT_W - P_REACH_X / 2, playerXRef.current + 10.5);

      const b = ballRef.current;
      const skillNow = clamp(0.3 + confirmedWinsRef.current * 0.06, 0.3, 0.82);

      // KI: reagiert erst, sobald der Ball tief genug in ihre Hälfte fliegt
      // (Reaktionsverzögerung), zielt danach mit Vorhersage + Zufallsfehler.
      if (b.vy < 0) {
        const reactY = lerp(O_BASE_Y + (NET_Y - O_BASE_Y) * 0.22, NET_Y * 0.94, skillNow);
        if (!aiReactedRef.current && b.y <= reactY) {
          aiReactedRef.current = true;
          const tRemain = Math.max(1, (b.y - O_BASE_Y) / Math.max(0.4, -b.vy));
          const predicted = b.x + b.vx * tRemain;
          const error = lerp(90, 18, skillNow);
          aiTargetXRef.current = clamp(
            predicted + (Math.random() - 0.5) * 2 * error,
            O_REACH_X / 2,
            COURT_W - O_REACH_X / 2,
          );
        }
      } else {
        aiReactedRef.current = false;
        aiTargetXRef.current = COURT_W / 2;
      }
      const aiMaxSpeed = lerp(3.6, 7.8, skillNow);
      const aiDelta = clamp(aiTargetXRef.current - aiXRef.current, -aiMaxSpeed, aiMaxSpeed);
      aiXRef.current += aiDelta;

      b.x += b.vx;
      b.y += b.vy;
      b.flightElapsed += 1;

      if (b.x - BALL_R < 0) {
        b.x = BALL_R;
        b.vx *= -1;
      } else if (b.x + BALL_R > COURT_W) {
        b.x = COURT_W - BALL_R;
        b.vx *= -1;
      }

      // Spieler-Kollision (Ball fliegt zu ihr/ihm herunter, vy > 0)
      if (
        b.vy > 0 &&
        b.y >= P_BASE_Y - P_REACH_Y &&
        b.y <= P_BASE_Y + P_REACH_Y &&
        Math.abs(b.x - playerXRef.current) <= P_REACH_X / 2 + BALL_R
      ) {
        const offset = clamp((b.x - playerXRef.current) / (P_REACH_X / 2), -1, 1);
        speedRef.current = Math.min(speedRef.current * SPEED_RAMP, MAX_SPEED);
        b.vy = -speedRef.current;
        b.vx = offset * MAX_VX;
        b.y = P_BASE_Y;
        b.flightElapsed = 0;
        b.flightDuration = Math.max(1, (b.y - O_BASE_Y) / speedRef.current);
        playerSwingRef.current = performance.now();
      } else if (b.vy > 0 && b.y - BALL_R > P_BASE_Y + P_REACH_Y) {
        resolveRally("lost");
      }

      // KI-Kollision (Ball fliegt zu ihr hinauf, vy < 0)
      if (
        b.vy < 0 &&
        b.y <= O_BASE_Y + O_REACH_Y &&
        b.y >= O_BASE_Y - O_REACH_Y &&
        Math.abs(b.x - aiXRef.current) <= O_REACH_X / 2 + BALL_R
      ) {
        const offset = clamp((b.x - aiXRef.current) / (O_REACH_X / 2), -1, 1);
        speedRef.current = Math.min(speedRef.current * SPEED_RAMP, MAX_SPEED);
        b.vy = speedRef.current;
        b.vx = offset * MAX_VX;
        b.y = O_BASE_Y;
        b.flightElapsed = 0;
        b.flightDuration = Math.max(1, (P_BASE_Y - b.y) / speedRef.current);
        aiSwingRef.current = performance.now();
        aiReactedRef.current = false;
      } else if (b.vy < 0 && b.y + BALL_R < O_BASE_Y - O_REACH_Y) {
        resolveRally("won");
      }

      const heightT = clamp(b.flightElapsed / b.flightDuration, 0, 1);
      const height = b.vy === 0 ? 0 : Math.sin(Math.PI * heightT);

      trailRef.current.push({ x: b.x, y: b.y - height * ARC_LIFT, h: height });
      if (trailRef.current.length > 7) trailRef.current.shift();

      // -------------------------------------------------------------- Zeichnen
      ctx.clearRect(0, 0, COURT_W, COURT_H);

      const court = courtImgRef.current;
      if (court && court.complete && court.naturalWidth > 0) {
        ctx.drawImage(court, 0, 0, COURT_W, COURT_H);
      } else {
        ctx.fillStyle = "#B3402C";
        ctx.fillRect(0, 0, COURT_W, COURT_H);
      }

      // Seitenlinien (dekorativ)
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(10, O_BASE_Y - 14, COURT_W - 20, P_BASE_Y - O_BASE_Y + 28);
      ctx.restore();

      // Grundlinien
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, P_BASE_Y);
      ctx.lineTo(COURT_W, P_BASE_Y);
      ctx.moveTo(0, O_BASE_Y);
      ctx.lineTo(COURT_W, O_BASE_Y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();

      // Netz
      ctx.save();
      ctx.fillStyle = "#241712";
      ctx.fillRect(4, NET_Y - 22, 4, 44);
      ctx.fillRect(COURT_W - 8, NET_Y - 22, 4, 44);
      const netBandH = 15;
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

      // Gegner (oben, kleiner)
      const opp = oppImgRef.current;
      const oX = aiXRef.current - O_SPRITE_W / 2;
      const aiSwingT = clamp((performance.now() - aiSwingRef.current) / 220, 0, 1);
      const aiKick = aiSwingT < 1 ? Math.sin(aiSwingT * Math.PI) * 0.85 : 0;
      const aiPulse = aiSwingT < 1 ? 1 + Math.sin(aiSwingT * Math.PI) * 0.05 : 1;
      if (opp && opp.complete && opp.naturalWidth > 0) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.3)";
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 2;
        ctx.translate(oX + O_SPRITE_W / 2, O_SPRITE_Y + O_SPRITE_H / 2);
        ctx.scale(aiPulse, aiPulse);
        ctx.translate(-(oX + O_SPRITE_W / 2), -(O_SPRITE_Y + O_SPRITE_H / 2));
        ctx.drawImage(opp, oX, O_SPRITE_Y, O_SPRITE_W, O_SPRITE_H);
        ctx.restore();
        drawRacket(ctx, oX + O_GRIP.x, O_SPRITE_Y + O_GRIP.y, O_RACKET_DIR, O_RACKET, aiKick, "#012169");
      }

      // Spieler (unten)
      const player = playerImgRef.current;
      const pX = playerXRef.current - P_SPRITE_W / 2;
      const pSwingT = clamp((performance.now() - playerSwingRef.current) / 220, 0, 1);
      const pKick = pSwingT < 1 ? -Math.sin(pSwingT * Math.PI) * 0.85 : 0;
      const pPulse = pSwingT < 1 ? 1 + Math.sin(pSwingT * Math.PI) * 0.05 : 1;
      if (player && player.complete && player.naturalWidth > 0) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.35)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        ctx.translate(pX + P_SPRITE_W / 2, P_SPRITE_Y + P_SPRITE_H / 2);
        ctx.scale(pPulse, pPulse);
        ctx.translate(-(pX + P_SPRITE_W / 2), -(P_SPRITE_Y + P_SPRITE_H / 2));
        ctx.drawImage(player, pX, P_SPRITE_Y, P_SPRITE_W, P_SPRITE_H);
        ctx.restore();
        drawRacket(ctx, pX + P_GRIP.x, P_SPRITE_Y + P_GRIP.y, P_RACKET_DIR, P_RACKET, pKick, "#C8102E");
      } else {
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.roundRect(playerXRef.current - P_REACH_X / 2, P_BASE_Y - 6, P_REACH_X, 12, 6);
        ctx.fill();
      }

      // Schatten des Balls (bleibt auf dem Court, während der Ball optisch abhebt)
      ctx.save();
      const shadowScale = 1 - height * 0.55;
      ctx.globalAlpha = 0.28 * (1 - height * 0.6);
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, BALL_R * 0.9 * shadowScale, BALL_R * 0.4 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Spur (Bewegungsunschärfe)
      trailRef.current.forEach((p, i) => {
        const a = ((i + 1) / trailRef.current.length) * 0.35;
        const r = BALL_R * (0.5 + height * 0.4) * ((i + 1) / trailRef.current.length);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = "#D7E639";
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Ball (optisch angehoben um `height * ARC_LIFT`, mit Nahtlinien)
      const drawY = b.y - height * ARC_LIFT;
      const drawR = BALL_R * (1 + height * 0.55);
      ctx.save();
      ctx.beginPath();
      ctx.fillStyle = "#D7E639";
      ctx.arc(b.x, drawY, drawR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(b.x - drawR * 0.35, drawY, drawR * 0.85, -0.85, 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x + drawR * 0.35, drawY, drawR * 0.85, Math.PI - 0.85, Math.PI + 0.85);
      ctx.stroke();
      ctx.restore();
    }
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointermove", onPointerMove);
      if (serveTimeoutRef.current) window.clearTimeout(serveTimeoutRef.current);
    };
  }, [stage, accentColor]);

  if (!levelDecks) {
    return null;
  }

  const pips = Array.from({ length: WIN_POINTS }, (_, i) => i < points);

  return (
    <div className="rounded-[2rem] border border-white/70 bg-white/60 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl sm:p-10">
      <div className="flex items-start gap-4 sm:items-center">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-white shadow-md">
          <Image
            src="/lenguini/lenguini-en.png"
            alt="Lenguini"
            fill
            sizes="56px"
            className="object-cover object-top"
          />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">Lenguini Tennis</h3>
            <span
              className="rounded-full border px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.14em]"
              style={{ borderColor: `${accentColor}55`, color: accentColor }}
            >
              {LEVEL_META[level].label}
            </span>
          </div>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#6B3B24] sm:text-base">
            {t(
              "Tippe die englische Übersetzung – jede falsche Antwort musst du in einem echten Ballwechsel verteidigen.",
              "Type the English translation – every wrong answer has to be defended in a real rally.",
            )}
          </p>
        </div>
      </div>

      {stage === "intro" ? (
        <div className="mt-6">
          <ul className="grid gap-2.5 text-sm text-[#3A1D12]/80 sm:grid-cols-2">
            {[
              t(
                "Richtige Übersetzung tippen = 1 Punkt. Aktiver Abruf statt Multiple Choice.",
                "Type the correct translation = 1 point. Active recall, not multiple choice.",
              ),
              t(
                "Falsche Antwort? Du verteidigst deinen Punktestand gegen Lenguini in spanischem Trikot.",
                "Wrong answer? You defend your score against Lenguini in the Spanish kit.",
              ),
              t(
                "Bei 10 Punkten entscheidet ein letzter Ballwechsel über den Matchgewinn.",
                "At 10 points, one final rally decides the match.",
              ),
              t(
                "Ballwechsel verloren = zurück auf null. Also: gut zielen.",
                "Lose a rally and it's back to zero. So aim well.",
              ),
            ].map((line) => (
              <li
                key={line}
                className="flex items-start gap-2.5 rounded-2xl border border-[#8F3A1F]/12 bg-[#FFFBF4] px-4 py-3 leading-relaxed"
              >
                <span className="mt-0.5 text-base" aria-hidden="true">
                  🎾
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ul>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-[#8F3A1F]/60">
            {t("Niveau wählen", "Choose your level")}
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TYPING_LEVELS.map((key) => {
              const meta = LEVEL_META[key];
              const isSelected = level === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setLevel(key)}
                  className="rounded-2xl border px-4 py-3 text-left transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={
                    isSelected
                      ? { borderColor: accentColor, backgroundColor: `${accentColor}14` }
                      : { borderColor: "rgba(143,58,31,0.16)", backgroundColor: "#FFFBF4" }
                  }
                >
                  <span
                    className="block text-sm font-bold"
                    style={{ color: isSelected ? accentColor : "#1C120C" }}
                  >
                    {meta.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-[#6B3B24]/75">
                    {t(meta.hintDe, meta.hintEn)}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={startGame}
            className="mt-6 rounded-full px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-base"
            style={{ backgroundColor: accentColor }}
          >
            {t("Spiel starten", "Start game")}
          </button>
        </div>
      ) : null}

      {stage === "flashcard" && prompt ? (
        <div className="mt-6">
          <ScoreBar points={points} pips={pips} accentColor={accentColor} t={t} />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAnswer();
            }}
            className="mt-5 rounded-[1.75rem] border border-[#8F3A1F]/12 bg-[#FFFBF4] p-6 text-center sm:p-8"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/55">
              {t("Übersetze ins Englische", "Translate into English")}
            </p>
            <p className="mt-3 font-serif text-3xl text-[#1C120C] sm:text-4xl">{prompt.de}</p>

            <input
              ref={inputRef}
              type="text"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={answer}
              disabled={inputLocked}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={t("deine Antwort …", "your answer …")}
              className="mt-5 w-full max-w-sm rounded-xl border border-[#8F3A1F]/20 bg-white px-4 py-3 text-center text-lg text-[#1C120C] outline-none transition focus:border-[#F26A21] focus:ring-2 focus:ring-[#F26A21]/25 disabled:opacity-70"
            />

            <div className="mt-4 flex justify-center">
              <button
                type="submit"
                disabled={inputLocked || answer.trim().length === 0}
                className="rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: accentColor }}
              >
                {t("Prüfen", "Check")}
              </button>
            </div>

            <div className="mt-4 min-h-[1.75rem]" aria-live="polite">
              {feedback ? (
                <p
                  className={`text-sm font-semibold ${
                    feedback.kind === "correct" ? "text-[#3FA34D]" : "text-[#C1432B]"
                  }`}
                >
                  {feedback.text}
                </p>
              ) : (
                <p className="text-xs text-[#3A1D12]/45">
                  {t(
                    "Groß-/Kleinschreibung egal, Synonyme werden akzeptiert.",
                    "Case doesn't matter, synonyms are accepted.",
                  )}
                </p>
              )}
            </div>
          </form>
        </div>
      ) : null}

      {stage === "rally" ? (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#6B3B24]/80">
            <span>
              {rallyReason === "matchpoint"
                ? t("🏆 Matchball – gewinne den Punkt!", "🏆 Match point – win the rally!")
                : t("🛡️ Verteidige deinen Punktestand!", "🛡️ Defend your score!")}
            </span>
            <span>
              Lenguini 🇬🇧 <span className="mx-1 text-[#3A1D12]/40">vs</span> Lenguini 🇪🇸
            </span>
          </div>

          <div ref={containerRef} className="relative mx-auto mt-3 w-full max-w-[380px] select-none">
            <canvas
              ref={canvasRef}
              className="block w-full touch-none rounded-2xl border border-black/10 shadow-inner"
              style={{ aspectRatio: `${COURT_W} / ${COURT_H}` }}
            />

            {rallyOutcome ? (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#1C120C]/82 p-6 text-center backdrop-blur-sm">
                <p className="font-serif text-2xl text-white">
                  {rallyOutcome === "won"
                    ? t("Punkt gewonnen! 🎾", "Point won! 🎾")
                    : t("Punkt verloren …", "Point lost …")}
                </p>
                <p className="max-w-[26ch] text-sm text-white/80">
                  {rallyOutcome === "won"
                    ? rallyReason === "matchpoint"
                      ? t("Der Matchball gehört dir.", "The match point is yours.")
                      : t("Dein Punktestand bleibt erhalten.", "Your score is safe.")
                    : t(
                        "Der Punktestand fällt zurück auf null – nochmal von vorn.",
                        "Your score resets to zero – here we go again.",
                      )}
                </p>
                <button
                  type="button"
                  onClick={continueAfterRally}
                  className="mt-1 rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{ backgroundColor: accentColor }}
                >
                  {t("Weiter", "Continue")}
                </button>
              </div>
            ) : null}
          </div>

          <p className="mt-3 text-center text-xs text-[#3A1D12]/45">
            {t(
              "Steuerung: Maus/Finger ziehen oder ←/→. Triff den Ball auf Höhe deines Schlägers.",
              "Controls: drag with mouse/finger or ←/→. Hit the ball at racket height.",
            )}
          </p>
        </div>
      ) : null}

      {stage === "victory" ? (
        <div className="relative mt-6 overflow-hidden rounded-[1.75rem] border border-[#8F3A1F]/14 bg-[#FFFBF4] p-8 text-center sm:p-12">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {["10%", "28%", "48%", "66%", "84%"].map((left, i) => (
              <span
                key={left}
                className="absolute top-0 inline-block h-3 w-3 animate-bounce rounded-full"
                style={{
                  left,
                  backgroundColor: i % 2 === 0 ? accentColor : "#F26A21",
                  animationDelay: `${i * 140}ms`,
                  animationDuration: "1.6s",
                }}
              />
            ))}
          </div>
          <p className="relative text-5xl">🏆</p>
          <h4 className="relative mt-3 font-serif text-3xl text-[#1C120C] sm:text-4xl">
            {t("Match gewonnen!", "Match won!")}
          </h4>
          <p className="relative mx-auto mt-2 max-w-sm text-sm text-[#6B3B24] sm:text-base">
            {t(
              `10 von 10 Übersetzungen gesichert – inklusive Matchball gegen Lenguini España.`,
              `10 out of 10 translations secured – including the match point against Lenguini España.`,
            )}
          </p>
          <button
            type="button"
            onClick={() => setStage("intro")}
            className="relative mt-6 rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ backgroundColor: accentColor }}
          >
            {t("Nochmal spielen", "Play again")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ScoreBar({
  points,
  pips,
  accentColor,
  t,
}: {
  points: number;
  pips: boolean[];
  accentColor: string;
  t: (de: string, en: string) => string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6B3B24]/80">
        {t("Punkte", "Points")} {points} / 10
      </span>
      <div className="flex items-center gap-1.5">
        {pips.map((filled, i) => (
          <span
            key={i}
            className="h-2.5 w-2.5 rounded-full border transition-colors duration-300"
            style={
              filled
                ? { backgroundColor: accentColor, borderColor: accentColor }
                : { backgroundColor: "transparent", borderColor: "rgba(107,59,36,0.3)" }
            }
          />
        ))}
      </div>
    </div>
  );
}
