"use client";

/*
 * Die Umschläge der vier Kochbücher, gezeichnet in Tigerfarben – je ein Bild zu einer Geschichte:
 *   home        Zwei Hände halten eine dampfende Schüssel Linsensuppe (Rosas Hände erinnern sich)
 *   friendship  Luftpost-Rand und zwei Walkie-Talkies, zwischen ihnen die Funkstille
 *   courage     Handy im Dunkeln: fünf Striche, ein Cursor, der blinkt und nichts abschickt
 *   democracy   Eine Kerze in der Nacht von 1989, dahinter viele kleine Lichter
 */

export const BOOK_THEME: Record<string, { bg: string; ink: string; sub: string; accent: string }> = {
  home: { bg: "#FFF1DE", ink: "#2A1810", sub: "#8F3A1F", accent: "#F26A21" },
  friendship: { bg: "#F26A21", ink: "#2A1810", sub: "#8F3A1F", accent: "#F26A21" },
  courage: { bg: "#1C120C", ink: "#FFF1E2", sub: "#F9C89A", accent: "#F26A21" },
  democracy: { bg: "#4A1F10", ink: "#FFF1E2", sub: "#F9C89A", accent: "#F9C89A" },
};

const INK = "#2A1810";
const ORANGE = "#F26A21";
const RUST = "#8F3A1F";
const CREAM = "#FFF1E2";
const AMBER = "#F9C89A";

function SoupArt({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <pattern id={`${uid}-linen`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 3H6M3 0V6" stroke={RUST} strokeOpacity="0.07" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="220" height="300" fill={`url(#${uid}-linen)`} />
      <rect x="11" y="11" width="198" height="278" rx="3" fill="none" stroke={RUST} strokeOpacity="0.5" strokeWidth="1.4" />
      <rect x="15" y="15" width="190" height="270" rx="2" fill="none" stroke={RUST} strokeOpacity="0.25" strokeWidth="0.8" />
      {/* Dampf */}
      <g fill="none" stroke={RUST} strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round">
        <path className="bk-steam" d="M92 174c-7-9 7-14 0-23c-7-9 7-14 0-22" />
        <path className="bk-steam" style={{ animationDelay: "-1.1s" }} d="M110 170c-7-9 7-14 0-23c-7-9 7-14 0-22" />
        <path className="bk-steam" style={{ animationDelay: "-2.2s" }} d="M128 174c-7-9 7-14 0-23c-7-9 7-14 0-22" />
      </g>
      {/* Schüssel mit Linsensuppe */}
      <ellipse cx="110" cy="188" rx="58" ry="12" fill={ORANGE} stroke={INK} strokeWidth="2.6" />
      <g fill="#8F3A1F">
        <circle cx="86" cy="187" r="2.6" />
        <circle cx="98" cy="191" r="2.3" />
        <circle cx="112" cy="186" r="2.7" />
        <circle cx="124" cy="191" r="2.3" />
        <circle cx="136" cy="186" r="2.5" />
      </g>
      <path d="M52 189c2 26 22 42 58 42s56-16 58-42c-8 9-30 13-58 13s-50-4-58-13z" fill={CREAM} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M62 207c6 11 18 18 36 20" fill="none" stroke={RUST} strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
      {/* Rosas Hände halten die Schüssel: Daumen an der Seite, die Finger darunter */}
      {[0, 1].map((k) => (
        <g key={k} transform={k ? "translate(220 0) scale(-1 1)" : undefined} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          <path d="M14 292C20 270 32 252 47 241C43 229 43 215 51 206C56 200 63 202 63 209C63 218 62 226 67 232C79 236 94 236 106 240C113 242 113 253 105 254C90 258 79 268 74 292Z" fill="#F4A15E" />
          <path d="M71 245C82 244 93 245 103 247M68 253C78 251 87 251 96 253" fill="none" strokeWidth="1.8" strokeOpacity="0.75" />
          <path d="M52 216C54 221 54 226 54 231" fill="none" strokeWidth="1.4" strokeOpacity="0.45" />
        </g>
      ))}
    </>
  );
}

function RadioArt({ uid }: { uid: string }) {
  const walkie = (x: number, y: number, s: number, rot: number) => (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M9 -2V-30" fill="none" />
      <circle cx="9" cy="-32" r="2.6" fill={INK} />
      <rect x="-16" y="-2" width="36" height="62" rx="7" fill={ORANGE} />
      <rect x="-9" y="6" width="22" height="13" rx="2" fill={CREAM} />
      <g stroke={INK} strokeWidth="1.8">
        <path d="M-9 28H13M-9 34H13M-9 40H13" />
      </g>
      <circle cx="2" cy="51" r="3.4" fill={INK} />
    </g>
  );
  return (
    <>
      <defs>
        <pattern id={`${uid}-air`} width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="28" height="28" fill={CREAM} />
          <rect width="9" height="28" fill={INK} />
          <rect x="14" width="9" height="28" fill={ORANGE} />
        </pattern>
      </defs>
      <rect width="220" height="300" fill={`url(#${uid}-air)`} />
      <rect x="11" y="11" width="198" height="278" rx="2" fill="#FFF8EE" />
      {/* Briefmarke mit Poststempel */}
      <g transform="translate(160 22)">
        <rect width="36" height="44" fill={CREAM} stroke={RUST} strokeWidth="1.4" strokeDasharray="2.5 2" />
        <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
          <path d="M6 12c6 2 10 7 10 13M30 12c-6 2-10 7-10 13M6 30c4-2 7-3 12-3s8 1 12 3" />
        </g>
      </g>
      <g fill="none" stroke={RUST} strokeOpacity="0.55" strokeWidth="1.3">
        <circle cx="150" cy="52" r="20" />
        <circle cx="150" cy="52" r="15" />
        <path d="M122 46h42M122 58h42" />
      </g>
      {/* Zwei Geräte, dazwischen Funkstille */}
      <path className="bk-signal" d="M72 196C90 160 130 160 150 186" fill="none" stroke={RUST} strokeWidth="2" strokeDasharray="2 8" strokeLinecap="round" />
      {walkie(54, 196, 1.05, -8)}
      {walkie(152, 206, 0.8, 9)}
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
  home: "0 112 220 180",
  friendship: "0 128 220 180",
  courage: "0 122 220 180",
  democracy: "0 112 220 180",
};

export function BookArt({ id, uid, crop = false, className = "" }: { id: string; uid: string; crop?: boolean; className?: string }) {
  return (
    <svg viewBox={crop ? CROP[id] : "0 0 220 300"} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      {id === "home" && <SoupArt uid={uid} />}
      {id === "friendship" && <RadioArt uid={uid} />}
      {id === "courage" && <PhoneArt />}
      {id === "democracy" && <CandleArt uid={uid} />}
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
