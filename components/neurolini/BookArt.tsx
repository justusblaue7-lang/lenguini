"use client";

/*
 * Die Umschläge der acht Kochbücher, gezeichnet in Tigerfarben – je ein Bild zur Geschichte:
 *   nature       die alte Eiche im Herbst, darunter die Bank des Großvaters
 *   loyalty      Handy im Dunkeln: fünf Striche, ein Cursor, der blinkt und nichts abschickt
 *   materialism  eine Einkaufstüte mit Preisschild über 800 €
 *   addiction    ein Handy, in das Münzen fallen, und eine Hand, die es loslassen will
 *   democracy    eine Kerze in der Nacht von 1989, dahinter viele kleine Lichter
 *   sports       ein Ball fliegt ins Netz
 *   adrenalin    der Zehn-Meter-Turm über dem Becken, eine Herzschlag-Linie
 *   adventure    ein Nachtzug am Meer unter dem Mond
 */

export const BOOK_THEME: Record<string, { bg: string; ink: string; sub: string; accent: string }> = {
  nature: { bg: "#FFF1DE", ink: "#2A1810", sub: "#8F3A1F", accent: "#F26A21" },
  loyalty: { bg: "#1C120C", ink: "#FFF1E2", sub: "#F9C89A", accent: "#F26A21" },
  materialism: { bg: "#FDE3C8", ink: "#2A1810", sub: "#8F3A1F", accent: "#F26A21" },
  addiction: { bg: "#2A1810", ink: "#FFF1E2", sub: "#F9C89A", accent: "#F26A21" },
  democracy: { bg: "#4A1F10", ink: "#FFF1E2", sub: "#F9C89A", accent: "#F9C89A" },
  sports: { bg: "#FFF8EE", ink: "#2A1810", sub: "#D85A21", accent: "#F26A21" },
  adrenalin: { bg: "#F26A21", ink: "#2A1810", sub: "#FFF1E2", accent: "#2A1810" },
  adventure: { bg: "#1F120B", ink: "#FFF1E2", sub: "#F9C89A", accent: "#F9C89A" },
};

const INK = "#2A1810";
const ORANGE = "#F26A21";
const RUST = "#8F3A1F";
const CREAM = "#FFF1E2";
const AMBER = "#F9C89A";

function TreeArt() {
  return (
    <>
      <rect x="11" y="11" width="198" height="278" rx="3" fill="none" stroke={RUST} strokeOpacity="0.45" strokeWidth="1.4" />
      <circle cx="176" cy="150" r="16" fill={AMBER} opacity="0.8" />
      <g fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round">
        <path d="M30 150q5 -6 10 0q5 -6 10 0" />
        <path d="M52 140q4 -5 8 0q4 -5 8 0" />
      </g>
      <path d="M97 228C99 250 94 270 88 286H132C126 270 121 250 123 228Z" fill={RUST} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <g stroke={INK} strokeWidth="2.4">
        <circle cx="110" cy="196" r="44" fill={ORANGE} />
        <circle cx="70" cy="212" r="28" fill="#D98A4B" />
        <circle cx="150" cy="212" r="30" fill={AMBER} />
        <circle cx="86" cy="170" r="26" fill={AMBER} />
        <circle cx="136" cy="170" r="28" fill="#D98A4B" />
      </g>
      <g fill={RUST}>
        <circle cx="62" cy="238" r="3" />
        <circle cx="160" cy="246" r="3" />
        <circle cx="178" cy="262" r="2.6" />
      </g>
      <g stroke={INK} strokeWidth="2.2" strokeLinecap="round">
        <path d="M146 270H192M150 262H188" />
        <path d="M152 270V286M186 270V286" />
      </g>
      <path d="M16 287H204" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function BagArt() {
  return (
    <>
      <g stroke={INK} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M84 180c0 -24 10 -36 26 -36s26 12 26 36" fill="none" stroke={ORANGE} strokeWidth="5" />
        <path d="M56 176H164L174 286H46Z" fill={CREAM} />
        <path d="M56 176L66 196H154L164 176" fill="none" strokeOpacity="0.35" />
        <path d="M86 236h48" stroke={ORANGE} strokeWidth="4" />
      </g>
      <g transform="rotate(14 160 168)">
        <path d="M148 146L188 146L200 168L188 190H148Z" fill={ORANGE} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="188" cy="168" r="3.4" fill={CREAM} stroke={INK} strokeWidth="1.6" />
        <text x="166" y="173" textAnchor="middle" fill={CREAM} style={{ fontSize: 15, fontWeight: 800 }}>
          800 €
        </text>
      </g>
      <path d="M190 172C200 160 196 150 186 146" fill="none" stroke={INK} strokeWidth="1.6" />
      <g fill={RUST}>
        <path d="M36 150l2 5l5 2l-5 2l-2 5l-2 -5l-5 -2l5 -2z" />
        <path d="M188 230l2 5l5 2l-5 2l-2 5l-2 -5l-5 -2l5 -2z" />
      </g>
    </>
  );
}

function BetArt() {
  return (
    <>
      <ellipse cx="110" cy="226" rx="88" ry="64" fill={ORANGE} opacity="0.1" />
      <g fill={AMBER} stroke={INK} strokeWidth="1.8">
        <ellipse cx="150" cy="130" rx="11" ry="11" />
        <ellipse cx="170" cy="154" rx="10" ry="10" />
        <ellipse cx="142" cy="166" rx="9" ry="9" />
      </g>
      <g fill="none" stroke={INK} strokeWidth="1.2" strokeOpacity="0.6">
        <path d="M150 124v12M170 149v10M142 161v10" />
      </g>
      <rect x="70" y="150" width="84" height="134" rx="12" fill="#1C120C" stroke={CREAM} strokeWidth="2.6" />
      <rect x="78" y="162" width="68" height="110" rx="4" fill="#120B07" />
      <g stroke={AMBER} strokeOpacity="0.4" strokeWidth="3" strokeLinecap="round">
        <path d="M86 178h28M86 190h40M86 202h22" />
      </g>
      <rect x="88" y="236" width="48" height="22" rx="11" fill={ORANGE} />
      <text x="112" y="251" textAnchor="middle" fill={CREAM} style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em" }}>
        BET
      </text>
      <path d="M40 286C44 262 54 248 70 244" fill="none" stroke={AMBER} strokeWidth="2.4" strokeLinecap="round" strokeDasharray="3 5" />
    </>
  );
}

function BallArt() {
  return (
    <>
      <g stroke={RUST} strokeOpacity="0.35" strokeWidth="1.2">
        {Array.from({ length: 9 }, (_, k) => (
          <path key={`v${k}`} d={`M${96 + k * 12} 168V262`} />
        ))}
        {Array.from({ length: 8 }, (_, k) => (
          <path key={`h${k}`} d={`M96 ${168 + k * 12}H192`} />
        ))}
      </g>
      <path d="M96 262V166H200V262" fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <g stroke={ORANGE} strokeWidth="3" strokeLinecap="round">
        <path d="M24 214h30M30 230h22M36 198h18" />
      </g>
      <g transform="translate(88 214)">
        <circle r="24" fill="#FFFDF8" stroke={INK} strokeWidth="2.6" />
        <path d="M0 -9l8.5 6l-3.3 10h-10.4l-3.3 -10z" fill={INK} />
        <path d="M0 -9V-24M8.5 -3L22 -8M5.2 7L13 19M-5.2 7L-13 19M-8.5 -3L-22 -8" stroke={INK} strokeWidth="1.8" />
      </g>
      <path d="M16 286H204" stroke={ORANGE} strokeWidth="5" />
    </>
  );
}

function TowerArt() {
  return (
    <>
      <path d="M0 254C30 246 50 262 80 254S130 246 160 254S200 262 220 254V300H0Z" fill="#FFF1E2" opacity="0.9" />
      <path d="M0 270C30 262 50 278 80 270S130 262 160 270S200 278 220 270" fill="none" stroke={ORANGE} strokeWidth="2" opacity="0.6" />
      <g stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M150 254V150M184 254V150" />
        <path d="M150 182H184M150 214H184M150 182L184 214M184 182L150 214" strokeWidth="1.8" />
        <path d="M100 150H186" strokeWidth="5" />
      </g>
      <g fill={INK}>
        <circle cx="108" cy="122" r="6" />
        <path d="M104 130h8l2 18h-12z" />
      </g>
      <path d="M14 180H40L48 166L58 196L66 176L72 180H96" fill="none" stroke="#FFF1E2" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function TrainArt() {
  return (
    <>
      <g fill={AMBER}>
        {[
          [24, 140, 1.2],
          [60, 156, 1],
          [190, 146, 1.3],
          [160, 170, 0.9],
          [38, 184, 0.9],
        ].map(([x, y, r], k) => (
          <circle key={k} cx={x} cy={y} r={r} className="bk-twinkle" style={{ animationDelay: `${-k * 0.5}s` }} />
        ))}
      </g>
      <circle cx="160" cy="160" r="16" fill="#FFF1E2" />
      <circle cx="167" cy="155" r="14" fill="#1F120B" />
      <path d="M0 262C30 256 50 268 80 262S130 256 160 262S200 268 220 262V300H0Z" fill={ORANGE} opacity="0.35" />
      <path d="M0 276C30 270 50 282 80 276S130 270 160 276S200 282 220 276" fill="none" stroke={AMBER} strokeWidth="1.6" opacity="0.7" />
      <path d="M8 246H212" stroke={AMBER} strokeWidth="2" opacity="0.6" />
      <g>
        <path d="M20 244V214Q20 206 28 206H150Q176 206 186 228L192 244Z" fill="#3A2216" stroke="#FFF1E2" strokeWidth="2" strokeLinejoin="round" />
        {[34, 62, 90, 118].map((x) => (
          <rect key={x} x={x} y="214" width="18" height="13" rx="2" fill={AMBER} />
        ))}
        <path d="M148 214H170L178 228H148Z" fill={AMBER} opacity="0.85" />
        <circle cx="44" cy="246" r="5" fill="#1F120B" stroke="#FFF1E2" strokeWidth="1.6" />
        <circle cx="130" cy="246" r="5" fill="#1F120B" stroke="#FFF1E2" strokeWidth="1.6" />
        <circle cx="174" cy="246" r="5" fill="#1F120B" stroke="#FFF1E2" strokeWidth="1.6" />
      </g>
    </>
  );
}

function PhoneArt() {
  return (
    <>
      <ellipse cx="110" cy="226" rx="92" ry="66" fill={ORANGE} opacity="0.12" />
      {/* Fünf Striche: fünfmal getippt, fünfmal gelöscht */}
      <g stroke={ORANGE} strokeWidth="3.2" strokeLinecap="round">
        <path d="M24 170v30M34 170v30M44 170v30M54 170v30" />
        <path d="M17 194L62 176" />
      </g>
      {/* Das Handy */}
      <g>
        <rect x="76" y="144" width="104" height="146" rx="14" fill="#2A1810" stroke={CREAM} strokeWidth="2.6" />
        <rect x="84" y="155" width="88" height="124" rx="5" fill="#120B07" />
        <rect x="90" y="162" width="58" height="14" rx="7" fill={AMBER} opacity="0.3" />
        <rect x="90" y="181" width="44" height="14" rx="7" fill={AMBER} opacity="0.3" />
        {[0, 1, 2].map((k) => (
          <g key={k} transform={`translate(${126 + k * 15} ${212 - (k % 2) * 3})`}>
            <circle r="6.4" fill={AMBER} opacity="0.85" />
            <path d="M-3 -0.5a3 3 0 0 0 6 0" fill="none" stroke="#120B07" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="-2.2" cy="-2.4" r="0.9" fill="#120B07" />
            <circle cx="2.2" cy="-2.4" r="0.9" fill="#120B07" />
          </g>
        ))}
        {/* Das Eingabefeld: der Cursor blinkt, nichts wird abgeschickt */}
        <rect x="90" y="250" width="76" height="20" rx="10" fill="none" stroke={CREAM} strokeOpacity="0.7" strokeWidth="1.5" />
        <rect className="bk-caret" x="100" y="255" width="2.4" height="10" fill={ORANGE} />
      </g>
    </>
  );
}

function CandleArt({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-night`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A1009" />
          <stop offset="1" stopColor="#5E2A14" />
        </linearGradient>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0" stopColor="#FFD9A8" stopOpacity="0.95" />
          <stop offset="0.5" stopColor={ORANGE} stopOpacity="0.32" />
          <stop offset="1" stopColor={ORANGE} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="220" height="300" fill={`url(#${uid}-night)`} />
      {/* Viele kleine Lichter: die Menschen am Ring */}
      <g fill="#FFD9A8">
        {[
          [18, 258, 1.6],
          [38, 244, 1.2],
          [56, 262, 1.9],
          [78, 250, 1.2],
          [152, 248, 1.3],
          [172, 262, 1.9],
          [190, 244, 1.2],
          [205, 258, 1.5],
          [28, 276, 2.2],
          [66, 280, 2.1],
          [160, 280, 2.2],
          [196, 276, 2.1],
          [100, 268, 1.2],
          [126, 272, 1.3],
        ].map(([x, y, r], k) => (
          <circle key={k} cx={x} cy={y} r={r} className="bk-twinkle" style={{ animationDelay: `${-k * 0.37}s` }} />
        ))}
      </g>
      <circle cx="110" cy="176" r="74" fill={`url(#${uid}-glow)`} className="bk-breathe" />
      {/* Die Kerze */}
      <rect x="97" y="196" width="26" height="82" rx="3" fill={CREAM} stroke={INK} strokeWidth="2.2" />
      <path d="M97 204c5 7 9 2 13-1c5 4 8 8 13-1" fill="none" stroke="#E7CBA7" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M110 197v-9" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <g className="bk-flame">
        <path d="M110 188c-11-8-11-22 0-38c11 16 11 30 0 38z" fill={ORANGE} />
        <path d="M110 186c-5-5-5-13 0-22c5 9 5 17 0 22z" fill="#FFE9C7" />
      </g>
      <text x="110" y="292" textAnchor="middle" fill={AMBER} fillOpacity="0.8" style={{ fontSize: 10, letterSpacing: "0.36em", fontWeight: 600 }}>
        LEIPZIG 1989
      </text>
    </>
  );
}

/** Ausschnitt fürs aufgeschlagene Buch: nur das Bild, ohne den Platz für den Titel. */
const CROP: Record<string, string> = {
  nature: "0 110 220 180",
  loyalty: "0 122 220 180",
  materialism: "0 112 220 180",
  addiction: "0 112 220 180",
  democracy: "0 112 220 180",
  sports: "0 120 220 180",
  adrenalin: "0 112 220 180",
  adventure: "0 120 220 180",
};

export function BookArt({ id, uid, crop = false, className = "" }: { id: string; uid: string; crop?: boolean; className?: string }) {
  return (
    <svg viewBox={crop ? CROP[id] : "0 0 220 300"} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      {id === "nature" && <TreeArt />}
      {id === "loyalty" && <PhoneArt />}
      {id === "materialism" && <BagArt />}
      {id === "addiction" && <BetArt />}
      {id === "democracy" && <CandleArt uid={uid} />}
      {id === "sports" && <BallArt />}
      {id === "adrenalin" && <TowerArt />}
      {id === "adventure" && <TrainArt />}
    </svg>
  );
}

/** Die kleinen Bewegungen der Umschläge – einmal einbinden, wo Bücher zu sehen sind. */
export const BOOK_CSS = `
  .bk-steam { animation: bkSteam 3.3s ease-in-out infinite; }
  @keyframes bkSteam { 0%,100% { opacity: .25; transform: translateY(4px); } 50% { opacity: .85; transform: translateY(-4px); } }
  .bk-caret { animation: bkCaret 1.05s steps(1) infinite; }
  @keyframes bkCaret { 0%,50% { opacity: 1; } 51%,100% { opacity: 0; } }
  .bk-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: bkFlame .9s ease-in-out infinite alternate; }
  @keyframes bkFlame { from { transform: scale(1, .94) skewX(-3deg); } to { transform: scale(.94, 1.06) skewX(3deg); } }
  .bk-breathe { transform-box: fill-box; transform-origin: center; animation: bkBreathe 2.6s ease-in-out infinite; }
  @keyframes bkBreathe { 0%,100% { opacity: .75; } 50% { opacity: 1; } }
  .bk-twinkle { animation: bkTwinkle 2.9s ease-in-out infinite; }
  @keyframes bkTwinkle { 0%,100% { opacity: .35; } 50% { opacity: 1; } }
  .bk-signal { animation: bkSignal 1.9s linear infinite; }
  @keyframes bkSignal { to { stroke-dashoffset: -20; } }
  [data-motion="reduce"] .bk-steam, [data-motion="reduce"] .bk-caret, [data-motion="reduce"] .bk-flame, [data-motion="reduce"] .bk-breathe, [data-motion="reduce"] .bk-twinkle, [data-motion="reduce"] .bk-signal { animation: none; }
`;
