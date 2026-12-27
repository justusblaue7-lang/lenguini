"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LangKey } from "../../lib/lernwelten-data";
import {
  isTypingAnswerCorrect,
  seededShuffle,
  typingVocab,
  TYPING_LEVELS_BY_LANG,
  type TypingLevel,
  type TypingPrompt,
} from "../../lib/tennis-game-data";
import { useT } from "../../lib/i18n";
import { fluid } from "@/lib/fluid";

interface TennisTypingGameProps {
  lang: LangKey;
  accentColor: string;
}

const LEVEL_META: Record<TypingLevel, { label: string; hintDe: string; hintEn: string }> = {
  A1: { label: "A1", hintDe: "Grundwortschatz", hintEn: "Basic vocabulary" },
  A2B1: { label: "A2–B1", hintDe: "Alltagssprache", hintEn: "Everyday language" },
  B2: { label: "B2", hintDe: "Abstrakter Wortschatz", hintEn: "Abstract vocabulary" },
  C1C2: { label: "C1–C2", hintDe: "Anspruchsvoll & nuanciert", hintEn: "Advanced & nuanced" },
  S1: { label: "5.–7. Klasse", hintDe: "Grammatik & Grundlagen", hintEn: "Grammar & basics" },
  S2: { label: "8.–10. Klasse", hintDe: "Drama, Epochen & Stilmittel", hintEn: "Drama, eras & devices" },
  S3: { label: "11.–13. Klasse", hintDe: "Abitur: Lyrik, Prosa & Rhetorik", hintEn: "Abitur level: poetry, prose & rhetoric" },
};

/**
 * Alles, was das Spiel pro Lernwelt einheitlich braucht: Fähnchen, Sprachname
 * (für "Übersetze ins X" bzw. "die x-e Übersetzung") und das Seitenverhältnis
 * des jeweiligen Lenguini-Trikots (siehe SPRITE_RATIO – die vier PNGs sind
 * sich ähnlich, aber nicht pixelgleich, deshalb keine gemeinsame feste
 * Konstante mehr wie in der ursprünglichen, nur-englischen Fassung).
 */
const KIT_META: Record<
  LangKey,
  { flag: string; name: string; nameEn: string; adjDe: string; intoDe: string; intoEn: string; intoEs: string; intoFr: string; kitEs: string; kitFr: string }
> = {
  de: { flag: "🇩🇪", name: "Deutsch", nameEn: "German", adjDe: "deutsche", intoDe: "ins Deutsche", intoEn: "into German", intoEs: "al alemán", intoFr: "en allemand", kitEs: "alemana", kitFr: "allemand" },
  en: { flag: "🇬🇧", name: "Englisch", nameEn: "English", adjDe: "englische", intoDe: "ins Englische", intoEn: "into English", intoEs: "al inglés", intoFr: "en anglais", kitEs: "inglesa", kitFr: "anglais" },
  es: { flag: "🇪🇸", name: "Spanisch", nameEn: "Spanish", adjDe: "spanische", intoDe: "ins Spanische", intoEn: "into Spanish", intoEs: "al español", intoFr: "en espagnol", kitEs: "española", kitFr: "espagnol" },
  fr: { flag: "🇫🇷", name: "Französisch", nameEn: "French", adjDe: "französische", intoDe: "ins Französische", intoEn: "into French", intoEs: "al francés", intoFr: "en français", kitEs: "francesa", kitFr: "français" },
};

/**
 * Der Gegner ist immer ein Lenguini im Trikot einer ANDEREN Lernwelt – eine
 * feste Ringfolge (en schlägt es gegen es, es gegen fr, fr gegen de, de
 * gegen en), damit jede Lernwelt einen eigenen, aber immer denselben Rivalen
 * hat, statt eine beliebige Kombination bei jedem Aufruf neu zu würfeln.
 */
const OPPONENT_KIT: Record<LangKey, LangKey> = { en: "es", es: "fr", fr: "de", de: "en" };

/** Höhe/Breite-Verhältnis der vier Trikot-PNGs unter /public/lenguini/ (echte Pixelmaße). */
const SPRITE_RATIO: Record<LangKey, number> = {
  de: 1311 / 754,
  en: 1268 / 761,
  es: 1327 / 759,
  fr: 1303 / 755,
};

// ---------------------------------------------------------------------------
// Spielidee
// ---------------------------------------------------------------------------
//
// Zwei Modi wechseln sich ab:
//
//   1. FLASHCARD  – ein Prompt im vor Spielstart gewählten Niveau/in der
//      gewählten Klassenstufe erscheint, die Antwort wird getippt statt
//      erkannt (aktiver Abruf statt Multiple Choice). Drei richtige
//      Antworten in Folge lösen einen POWER-PUNKT aus (2 statt 1 Punkt) –
//      ein Anreiz, tatsächlich am Stück dranzubleiben statt nur zu raten.
//
//   2. RALLY      – ein einzelner, entscheidender Ballwechsel auf einem
//      echten Tennis-Court: der eigene Lenguini (Trikot der aktuellen
//      Lernwelt) gegen den Rivalen (siehe OPPONENT_KIT). Ausgelöst durch
//      (a) eine falsche Antwort – dann verteidigt die Rally den bisherigen
//      Punktestand – oder (b) den 10. Punkt – dann entscheidet die Rally
//      den Matchgewinn. Verloren wird eine Rally immer komplett: Punktestand
//      UND Serie fallen auf null zurück. Gewonnen wird nur, wer 10 Punkte
//      UND den abschließenden Matchball gewinnt.
//
// Die KI wird über eine Sitzung hinweg schrittweise stärker (siehe
// `confirmedWinsRef`), startet aber bereits deutlich robuster als eine reine
// Einsteiger-KI und wird bei mehreren Siegen in Folge beinahe fehlerfrei –
// "adaptiv", aber nach oben gedeckelt, damit das Spiel nie unfair wird.
// ---------------------------------------------------------------------------

type Stage = "intro" | "flashcard" | "rally" | "victory";
type RallyReason = "save" | "matchpoint";
type RallyOutcome = "won" | "lost";

const WIN_POINTS = 10;
const STREAK_FOR_POWER = 3;

// Court-Geometrie – Seitenverhältnis von /public/tennis-lenguini.png (echtes
// Court-Foto, bereits im Zonen-Tennisspiel bewährt).
const COURT_W = 480;
const COURT_H = Math.round(COURT_W * (500 / 274));
const NET_Y = COURT_H / 2;
const BALL_R = 9;

// Ballphysik – zügig, aber vor allem zuverlässig zurückspielbar. Tempo
// steigt zusätzlich pro Kontakt (siehe SPEED_RAMP), bis MAX_SPEED erreicht
// ist.
//
// Eine frühere Fassung hatte BASE_SPEED/MAX_SPEED grob vervierfacht (17/30),
// um eine zuvor viel zu träge Version (2,6s pro Grundlinie-zu-Grundlinie-
// Strecke) spürbar zu beschleunigen – das schoss über das Ziel hinaus: in
// einer Playwright-Simulation mit einer bewusst NICHT übermenschlichen
// "Spieler:in" (Reaktionsverzögerung ~120ms, gedeckelte Handgeschwindigkeit
// statt sofortiger Perfekt-Verfolgung, siehe scratchpad/tennis-
// returnability.mjs) landete das bei 17/30 nur noch 3 von 16 Ballwechseln.
// Die aktuellen Werte (rund halbiert) kamen in derselben Simulation auf 15
// von 16 – schnell genug, um nicht mehr gemütlich zu wirken, aber praktisch
// immer zurückspielbar. Alle Bewegungen im Rally-Loop skalieren zusätzlich
// mit `dtFactor` (Zeit statt Frame-Anzahl als Maßeinheit) – ohne das liefe
// derselbe Code auf einem 120-Hz-Handy doppelt so schnell wie auf einem
// 60-Hz-Bildschirm, weil jeder requestAnimationFrame-Tick unabhängig von der
// tatsächlich vergangenen Zeit denselben festen Schritt machte. Damit ist
// die Geschwindigkeit geräteunabhängig identisch.
const BASE_SPEED = 9;
const MAX_SPEED = 15;
const SPEED_RAMP = 1.07;
const MAX_VX = 11;
const ARC_LIFT = 44;
const PLAYER_KEY_SPEED = 18;
const REF_FRAME_MS = 1000 / 60;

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

const P_RACKET_DIR = normalizeDir(-0.3, -1);
const O_RACKET_DIR = normalizeDir(0.35, 1);

/**
 * Alle vom Trikot-Seitenverhältnis abhängigen Maße an einem Ort statt als
 * verstreute Modul-Konstanten: seit Spieler UND Gegner jetzt pro Lernwelt
 * wechseln (siehe SPRITE_RATIO), können diese Werte nicht mehr fix sein –
 * sie werden einmal pro Sprachpaar berechnet (siehe `useMemo` im Aufrufort)
 * statt bei jedem Frame neu.
 */
function computeGeometry(playerRatio: number, opponentRatio: number) {
  const P_SPRITE_W = 112;
  const P_SPRITE_H = Math.round(P_SPRITE_W * playerRatio);
  const P_BOTTOM_MARGIN = 4;
  const P_SPRITE_Y = COURT_H - P_BOTTOM_MARGIN - P_SPRITE_H;
  const P_BASE_Y = P_SPRITE_Y + P_SPRITE_H * 0.34;
  const P_REACH_Y = 34;
  const P_REACH_X = 62;

  // Gegner kleiner und weiter oben, für einen Tiefeneindruck ("weiter weg auf dem Court").
  const O_SCALE = 0.64;
  const O_SPRITE_W = Math.round(P_SPRITE_W * O_SCALE);
  const O_SPRITE_H = Math.round(O_SPRITE_W * opponentRatio);
  const O_TOP_MARGIN = 8;
  const O_SPRITE_Y = O_TOP_MARGIN;
  const O_BASE_Y = O_SPRITE_Y + O_SPRITE_H * 0.34;
  const O_REACH_Y = 30;
  const O_REACH_X = 52;

  const P_GRIP = { x: P_SPRITE_W * 0.185, y: P_SPRITE_H * 0.3 };
  const O_GRIP = { x: O_SPRITE_W * 0.68, y: O_SPRITE_H * 0.51 };
  const P_RACKET = { shaft: P_SPRITE_W * 0.34, head: P_SPRITE_W * 0.3, headW: P_SPRITE_W * 0.19, handle: P_SPRITE_W * 0.16 };
  const O_RACKET = { shaft: O_SPRITE_W * 0.34, head: O_SPRITE_W * 0.3, headW: O_SPRITE_W * 0.19, handle: O_SPRITE_W * 0.16 };

  return {
    P_SPRITE_W,
    P_SPRITE_H,
    P_SPRITE_Y,
    P_BASE_Y,
    P_REACH_Y,
    P_REACH_X,
    O_SPRITE_W,
    O_SPRITE_H,
    O_SPRITE_Y,
    O_BASE_Y,
    O_REACH_Y,
    O_REACH_X,
    P_GRIP,
    O_GRIP,
    P_RACKET,
    O_RACKET,
  };
}

type Geometry = ReturnType<typeof computeGeometry>;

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
  const opponentLang = OPPONENT_KIT[lang];
  const geo = useMemo<Geometry>(
    () => computeGeometry(SPRITE_RATIO[lang], SPRITE_RATIO[opponentLang]),
    [lang, opponentLang],
  );
  const playerKitSrc = `/lenguini/lenguini-${lang}.png`;
  const opponentKitSrc = `/lenguini/lenguini-${opponentLang}.png`;

  // Deutsch prüft Schulstoff (Grammatik, Dramentheorie, Epochen, Stilmittel)
  // statt Vokabeln – die Übung ist dort "Frage beantworten", nicht
  // "übersetzen". Alle übrige Rahmen-Copy bleibt sprachneutral formuliert
  // ("richtige Antwort" statt "richtige Übersetzung"), nur diese eine
  // Anleitungszeile unterscheidet sich wirklich.
  const mode: "translate" | "answer" = lang === "de" ? "answer" : "translate";

  const levels = TYPING_LEVELS_BY_LANG[lang];
  const levelDecks = typingVocab[lang];

  const [stage, setStage] = useState<Stage>("intro");
  const [level, setLevel] = useState<TypingLevel>(levels[0]);
  const prompts = levelDecks?.[level];
  const [points, setPoints] = useState(0);
  const [streak, setStreak] = useState(0);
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

  const streakRef = useRef(0);
  const confirmedWinsRef = useRef(0);
  const resolvingRef = useRef(false);

  const ballRef = useRef<BallState>({
    x: COURT_W / 2,
    y: geo.P_BASE_Y,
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
  // Zeitstempel des letzten Rally-Ticks – Grundlage für `dtFactor` (siehe
  // Rally-Loop). Wird in `beginRally` zurückgesetzt, damit der erste Frame
  // eines neuen Ballwechsels nie die Pause davor (Feedback lesen, "Weiter"
  // klicken …) als Zeitsprung mitrechnet.
  const lastTimeRef = useRef<number | null>(null);

  const courtImgRef = useRef<HTMLImageElement | null>(null);
  const playerImgRef = useRef<HTMLImageElement | null>(null);
  const oppImgRef = useRef<HTMLImageElement | null>(null);

  const allPromptsRef = useRef<TypingPrompt[]>(prompts ?? []);
  useEffect(() => {
    allPromptsRef.current = prompts ?? [];
  }, [prompts]);

  // Assets einmal vorladen, unabhängig vom Spielstart. Reagiert auf
  // playerKitSrc/opponentKitSrc, falls sich lang/opponentLang je ändern
  // sollte (praktisch fix pro Seitenaufruf, aber korrekt statt zufällig
  // richtig).
  useEffect(() => {
    const court = new window.Image();
    court.src = "/tennis-lenguini.png";
    courtImgRef.current = court;
    const player = new window.Image();
    player.src = playerKitSrc;
    playerImgRef.current = player;
    const opp = new window.Image();
    opp.src = opponentKitSrc;
    oppImgRef.current = opp;
  }, [playerKitSrc, opponentKitSrc]);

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
    streakRef.current = 0;
    setStreak(0);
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
      streakRef.current += 1;
      setStreak(streakRef.current);
      const isPower = streakRef.current > 0 && streakRef.current % STREAK_FOR_POWER === 0;
      const gained = isPower ? 2 : 1;
      setFeedback({
        kind: "correct",
        text: isPower ? t("Power-Punkt! +2 ✓", "Power point! +2 ✓") : t("Richtig! ✓", "Correct! ✓"),
      });
      const nextPoints = points + gained;
      setPoints(nextPoints);

      window.setTimeout(() => {
        if (nextPoints >= WIN_POINTS) {
          beginRally("matchpoint");
        } else {
          nextFlashcard();
          window.setTimeout(() => inputRef.current?.focus(), 60);
        }
      }, 450);
    } else {
      setInputLocked(true);
      streakRef.current = 0;
      setStreak(0);
      dueSoonRef.current.push({ id: prompt.id, dueAtDraw: drawCountRef.current + 3 });
      setFeedback({
        kind: "wrong",
        text: t(`Richtig wäre: „${prompt.answer}“`, `The correct answer: "${prompt.answer}"`, `Lo correcto sería: «${prompt.answer}»`, `La bonne réponse : « ${prompt.answer} »`),
      });
      window.setTimeout(() => beginRally("save"), 900);
    }
  }

  function beginRally(reason: RallyReason) {
    setRallyReason(reason);
    setRallyOutcome(null);
    rallyOverRef.current = false;
    resolvingRef.current = false;

    ballRef.current = {
      x: COURT_W / 2,
      y: geo.P_BASE_Y - 6,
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
    lastTimeRef.current = null;

    setStage("rally");

    // Kurzer Wind-up statt eines vollen Sekundenbruchteils Wartezeit – lang
    // genug, um den Aufschlag als Aufschlag zu lesen, kurz genug, um nicht
    // selbst zur Langeweile beizutragen.
    if (serveTimeoutRef.current) window.clearTimeout(serveTimeoutRef.current);
    serveTimeoutRef.current = window.setTimeout(() => {
      const b = ballRef.current;
      b.vx = (Math.random() - 0.5) * 1.6;
      b.vy = -speedRef.current;
      b.flightElapsed = 0;
      b.flightDuration = Math.max(1, (b.y - geo.O_BASE_Y) / speedRef.current);
    }, 350);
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
      streakRef.current = 0;
      setStreak(0);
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
      playerXRef.current = clamp(x, geo.P_REACH_X / 2, COURT_W - geo.P_REACH_X / 2);
    }
    canvas.addEventListener("pointermove", onPointerMove);

    function tick(now: number) {
      rafRef.current = requestAnimationFrame(tick);
      if (!ctx || rallyOverRef.current) return;

      // Zeit statt Frame-Anzahl als Maßeinheit: ein Tick auf einem
      // 120-Hz-Display kommt doppelt so oft wie auf 60 Hz, würde bei
      // fixen Pro-Frame-Schritten also alles doppelt so schnell bewegen.
      // `dtFactor` normalisiert auf "Vielfache eines 60-Hz-Referenzframes",
      // damit Ball-, Spieler- und KI-Geschwindigkeit auf jedem Gerät gleich
      // schnell *in echter Zeit* sind. Nach oben gedeckelt gegen einen
      // Zeitsprung (Tab-Wechsel, gedrosselter Hintergrund-Tab), der den Ball
      // sonst in einem Schritt durch den Schläger "teleportieren" könnte.
      const last = lastTimeRef.current ?? now;
      lastTimeRef.current = now;
      const dtFactor = clamp((now - last) / REF_FRAME_MS, 0, 2.5);

      if (keysRef.current.left)
        playerXRef.current = Math.max(geo.P_REACH_X / 2, playerXRef.current - PLAYER_KEY_SPEED * dtFactor);
      if (keysRef.current.right)
        playerXRef.current = Math.min(
          COURT_W - geo.P_REACH_X / 2,
          playerXRef.current + PLAYER_KEY_SPEED * dtFactor,
        );

      const b = ballRef.current;
      // KI-Stärke: startet robust (0.36), wächst pro gewonnener Rally
      // (+0.075) und deckelt bei 0.85 – etwas entschärft gegenüber der
      // früheren Kurve (0.42 / +0.09 / 0.95), aber weiter ein Gegner.
      const skillNow = clamp(0.36 + confirmedWinsRef.current * 0.075, 0.36, 0.85);

      // KI: reagiert erst, sobald der Ball tief genug in ihre Hälfte fliegt
      // (Reaktionsverzögerung), zielt danach mit Vorhersage + Zufallsfehler.
      if (b.vy < 0) {
        const reactY = lerp(geo.O_BASE_Y + (NET_Y - geo.O_BASE_Y) * 0.2, NET_Y * 0.97, skillNow);
        if (!aiReactedRef.current && b.y <= reactY) {
          aiReactedRef.current = true;
          const tRemain = Math.max(1, (b.y - geo.O_BASE_Y) / Math.max(0.4, -b.vy));
          const predicted = b.x + b.vx * tRemain;
          const error = lerp(64, 5, skillNow);
          aiTargetXRef.current = clamp(
            predicted + (Math.random() - 0.5) * 2 * error,
            geo.O_REACH_X / 2,
            COURT_W - geo.O_REACH_X / 2,
          );
        }
      } else {
        aiReactedRef.current = false;
        aiTargetXRef.current = COURT_W / 2;
      }
      const aiMaxSpeed = lerp(9.2, 18, skillNow) * dtFactor;
      const aiDelta = clamp(aiTargetXRef.current - aiXRef.current, -aiMaxSpeed, aiMaxSpeed);
      aiXRef.current += aiDelta;

      const prevY = b.y;
      b.x += b.vx * dtFactor;
      b.y += b.vy * dtFactor;
      b.flightElapsed += dtFactor;

      if (b.x - BALL_R < 0) {
        b.x = BALL_R;
        b.vx *= -1;
      } else if (b.x + BALL_R > COURT_W) {
        b.x = COURT_W - BALL_R;
        b.vx *= -1;
      }

      // Bei den höheren Geschwindigkeiten (und erst recht bei einem
      // dtFactor > 1 nach einem gedrosselten Frame) kann der Ball die
      // Schläger-Zone theoretisch in einem einzigen Tick komplett
      // überspringen. Statt nur die Endposition zu prüfen, wird deshalb die
      // gesamte Strecke seit dem letzten Tick (`prevY` → `b.y`) gegen die
      // Zone getestet – ein "durchgerutschter" Punkt nur wegen eines
      // Frame-Rucklers wäre für Kinder frustrierender als jeder generische Bug.
      const enteredPlayerBand = prevY <= geo.P_BASE_Y + geo.P_REACH_Y && b.y >= geo.P_BASE_Y - geo.P_REACH_Y;

      // Spieler-Kollision (Ball fliegt zu ihr/ihm herunter, vy > 0)
      if (
        b.vy > 0 &&
        enteredPlayerBand &&
        Math.abs(b.x - playerXRef.current) <= geo.P_REACH_X / 2 + BALL_R
      ) {
        const offset = clamp((b.x - playerXRef.current) / (geo.P_REACH_X / 2), -1, 1);
        speedRef.current = Math.min(speedRef.current * SPEED_RAMP, MAX_SPEED);
        b.vy = -speedRef.current;
        b.vx = offset * MAX_VX;
        b.y = geo.P_BASE_Y;
        b.flightElapsed = 0;
        b.flightDuration = Math.max(1, (b.y - geo.O_BASE_Y) / speedRef.current);
        playerSwingRef.current = performance.now();
      } else if (b.vy > 0 && b.y - BALL_R > geo.P_BASE_Y + geo.P_REACH_Y) {
        resolveRally("lost");
      }

      // KI-Kollision (Ball fliegt zu ihr hinauf, vy < 0) – dieselbe
      // Strecken- statt Endpositions-Prüfung wie oben bei der Spieler-Zone.
      const enteredAiBand = prevY >= geo.O_BASE_Y - geo.O_REACH_Y && b.y <= geo.O_BASE_Y + geo.O_REACH_Y;
      if (
        b.vy < 0 &&
        enteredAiBand &&
        Math.abs(b.x - aiXRef.current) <= geo.O_REACH_X / 2 + BALL_R
      ) {
        const offset = clamp((b.x - aiXRef.current) / (geo.O_REACH_X / 2), -1, 1);
        speedRef.current = Math.min(speedRef.current * SPEED_RAMP, MAX_SPEED);
        b.vy = speedRef.current;
        b.vx = offset * MAX_VX;
        b.y = geo.O_BASE_Y;
        b.flightElapsed = 0;
        b.flightDuration = Math.max(1, (geo.P_BASE_Y - b.y) / speedRef.current);
        aiSwingRef.current = performance.now();
        aiReactedRef.current = false;
      } else if (b.vy < 0 && b.y + BALL_R < geo.O_BASE_Y - geo.O_REACH_Y) {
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
      ctx.strokeRect(10, geo.O_BASE_Y - 14, COURT_W - 20, geo.P_BASE_Y - geo.O_BASE_Y + 28);
      ctx.restore();

      // Grundlinien
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, geo.P_BASE_Y);
      ctx.lineTo(COURT_W, geo.P_BASE_Y);
      ctx.moveTo(0, geo.O_BASE_Y);
      ctx.lineTo(COURT_W, geo.O_BASE_Y);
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
      const oX = aiXRef.current - geo.O_SPRITE_W / 2;
      const aiSwingT = clamp((performance.now() - aiSwingRef.current) / 220, 0, 1);
      const aiKick = aiSwingT < 1 ? Math.sin(aiSwingT * Math.PI) * 0.85 : 0;
      const aiPulse = aiSwingT < 1 ? 1 + Math.sin(aiSwingT * Math.PI) * 0.05 : 1;
      if (opp && opp.complete && opp.naturalWidth > 0) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.3)";
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 2;
        ctx.translate(oX + geo.O_SPRITE_W / 2, geo.O_SPRITE_Y + geo.O_SPRITE_H / 2);
        ctx.scale(aiPulse, aiPulse);
        ctx.translate(-(oX + geo.O_SPRITE_W / 2), -(geo.O_SPRITE_Y + geo.O_SPRITE_H / 2));
        ctx.drawImage(opp, oX, geo.O_SPRITE_Y, geo.O_SPRITE_W, geo.O_SPRITE_H);
        ctx.restore();
        drawRacket(ctx, oX + geo.O_GRIP.x, geo.O_SPRITE_Y + geo.O_GRIP.y, O_RACKET_DIR, geo.O_RACKET, aiKick, "#012169");
      }

      // Spieler (unten)
      const player = playerImgRef.current;
      const pX = playerXRef.current - geo.P_SPRITE_W / 2;
      const pSwingT = clamp((performance.now() - playerSwingRef.current) / 220, 0, 1);
      const pKick = pSwingT < 1 ? -Math.sin(pSwingT * Math.PI) * 0.85 : 0;
      const pPulse = pSwingT < 1 ? 1 + Math.sin(pSwingT * Math.PI) * 0.05 : 1;
      if (player && player.complete && player.naturalWidth > 0) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.35)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        ctx.translate(pX + geo.P_SPRITE_W / 2, geo.P_SPRITE_Y + geo.P_SPRITE_H / 2);
        ctx.scale(pPulse, pPulse);
        ctx.translate(-(pX + geo.P_SPRITE_W / 2), -(geo.P_SPRITE_Y + geo.P_SPRITE_H / 2));
        ctx.drawImage(player, pX, geo.P_SPRITE_Y, geo.P_SPRITE_W, geo.P_SPRITE_H);
        ctx.restore();
        drawRacket(ctx, pX + geo.P_GRIP.x, geo.P_SPRITE_Y + geo.P_GRIP.y, P_RACKET_DIR, geo.P_RACKET, pKick, "#C8102E");
      } else {
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.roundRect(playerXRef.current - geo.P_REACH_X / 2, geo.P_BASE_Y - 6, geo.P_REACH_X, 12, 6);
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
  }, [stage, accentColor, geo]);

  if (!levelDecks || !prompts) {
    return null;
  }

  const pips = Array.from({ length: WIN_POINTS }, (_, i) => i < points);
  const gridColsClass = levels.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4";

  return (
    <div className="rounded-[3px] border border-white/70 bg-white/60 p-6  sm:p-10">
      <div className="flex items-start gap-4 sm:items-center">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[2px] border-2 border-white">
          <Image src={playerKitSrc} alt="Lenguini" fill sizes={fluid(56)} className="object-cover object-top" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-serif text-2xl text-[#1C120C] sm:text-3xl">Lenguini Tennis</h3>
            <span
              className="rounded-[2px] border px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.14em]"
              style={{ borderColor: `${accentColor}55`, color: accentColor }}
            >
              {LEVEL_META[level].label}
            </span>
          </div>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#6B3B24] sm:text-base">
            {mode === "translate"
              ? t(
                  `Tippe die ${KIT_META[lang].adjDe} Übersetzung – jede falsche Antwort musst du in einem echten Ballwechsel verteidigen.`,
                  `Type the ${KIT_META[lang].nameEn} translation – every wrong answer has to be defended in a real rally.`,
                  `Escribe la traducción ${KIT_META[lang].intoEs}: cada respuesta incorrecta tendrás que defenderla en un peloteo de verdad.`,
                  `Tape la traduction ${KIT_META[lang].intoFr} : chaque mauvaise réponse devra être défendue dans un vrai échange.`,
                )
              : t(
                  "Beantworte die Frage – jede falsche Antwort musst du in einem echten Ballwechsel verteidigen.",
                  "Answer the question – every wrong answer has to be defended in a real rally.",
                )}
          </p>
        </div>
      </div>

      {stage === "intro" ? (
        <div className="mt-6">
          <ul className="grid gap-2.5 text-sm text-[#3A1D12]/80 sm:grid-cols-2">
            {[
              t(
                "Richtige Antwort tippen = 1 Punkt. Aktiver Abruf statt Multiple Choice.",
                "Type the correct answer = 1 point. Active recall, not multiple choice.",
              ),
              t(
                `Drei richtige Antworten in Folge = Power-Punkt (2 statt 1). Ein Fehler setzt die Serie zurück.`,
                `Three correct answers in a row = a power point (2 instead of 1). One mistake resets the streak.`,
              ),
              t(
                `Falsche Antwort? Du verteidigst deinen Punktestand gegen Lenguini im ${KIT_META[opponentLang].adjDe}n Trikot.`,
                `Wrong answer? You defend your score against Lenguini in the ${KIT_META[opponentLang].nameEn} kit.`,
                `¿Respuesta incorrecta? Defiendes tu puntuación contra Lenguini con la camiseta ${KIT_META[opponentLang].kitEs}.`,
                `Mauvaise réponse ? Tu défends ton score contre Lenguini en maillot ${KIT_META[opponentLang].kitFr}.`,
              ),
              t(
                "Bei 10 Punkten entscheidet ein letzter Ballwechsel über den Matchgewinn. Verloren = zurück auf null.",
                "At 10 points, one final rally decides the match. Lose it and it's back to zero.",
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
            {lang === "de" ? t("Klassenstufe wählen", "Choose your grade level") : t("Niveau wählen", "Choose your level")}
          </p>
          <div className={`mt-2.5 grid grid-cols-2 gap-2 ${gridColsClass}`}>
            {levels.map((key) => {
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
            className="mt-6 rounded-[2px] px-6 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-base"
            style={{ backgroundColor: accentColor }}
          >
            {t("Spiel starten", "Start game")}
          </button>
        </div>
      ) : null}

      {stage === "flashcard" && prompt ? (
        <div className="mt-6">
          <ScoreBar points={points} pips={pips} streak={streak} accentColor={accentColor} t={t} />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAnswer();
            }}
            className="mt-5 rounded-[3px] border border-[#8F3A1F]/12 bg-[#FFFBF4] p-6 text-center sm:p-8"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8F3A1F]/55">
              {mode === "translate"
                ? t(`Übersetze ${KIT_META[lang].intoDe}`, `Translate ${KIT_META[lang].intoEn}`, `Traduce ${KIT_META[lang].intoEs}`, `Traduis ${KIT_META[lang].intoFr}`)
                : t("Beantworte die Frage", "Answer the question")}
            </p>
            <p className="mt-3 font-serif text-2xl text-[#1C120C] sm:text-3xl">{prompt.de}</p>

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
                className="rounded-[2px] px-6 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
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
              Lenguini {KIT_META[lang].flag} <span className="mx-1 text-[#3A1D12]/40">vs</span> Lenguini{" "}
              {KIT_META[opponentLang].flag}
            </span>
          </div>

          <div ref={containerRef} className="relative mx-auto mt-3 w-full max-w-[23.75rem] select-none">
            <canvas
              ref={canvasRef}
              className="block w-full touch-none rounded-2xl border border-black/10 shadow-inner"
              style={{ aspectRatio: `${COURT_W} / ${COURT_H}` }}
            />

            {rallyOutcome ? (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#1C120C]/82 p-6 text-center">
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
                  className="mt-1 rounded-[2px] px-6 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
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
        <div className="relative mt-6 overflow-hidden rounded-[3px] border border-[#8F3A1F]/14 bg-[#FFFBF4] p-8 text-center sm:p-12">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {["10%", "28%", "48%", "66%", "84%"].map((left, i) => (
              <span
                key={left}
                className="absolute top-0 inline-block h-3 w-3 animate-bounce rounded-[2px]"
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
              `10 von 10 richtige Antworten gesichert – inklusive Matchball gegen Lenguini im ${KIT_META[opponentLang].adjDe}n Trikot.`,
              `10 out of 10 correct answers secured – including the match point against Lenguini in the ${KIT_META[opponentLang].nameEn} kit.`,
              `10 de 10 respuestas correctas, incluido el punto de partido contra Lenguini con la camiseta ${KIT_META[opponentLang].kitEs}.`,
              `10 bonnes réponses sur 10, balle de match contre Lenguini en maillot ${KIT_META[opponentLang].kitFr} comprise.`,
            )}
          </p>
          <button
            type="button"
            onClick={() => setStage("intro")}
            className="relative mt-6 rounded-[2px] px-6 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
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
  streak,
  accentColor,
  t,
}: {
  points: number;
  pips: boolean[];
  streak: number;
  accentColor: string;
  t: (de: string, en: string) => string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6B3B24]/80">
        {t("Punkte", "Points")} {points} / 10
      </span>
      {streak >= 2 ? (
        <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F26A21]">
          {"🔥".repeat(Math.min(streak, 5))} {t("Serie", "Streak")}: {streak}
        </span>
      ) : null}
      <div className="flex items-center gap-1.5">
        {pips.map((filled, i) => (
          <span
            key={i}
            className="h-2.5 w-2.5 rounded-[2px] border transition-colors duration-300"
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
