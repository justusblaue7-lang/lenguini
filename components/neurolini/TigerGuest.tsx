"use client";

import type { CSSProperties } from "react";
import type { Guest } from "@/lib/neurolini/kitchen";

/*
 * Die drei Gäste an Lenguinis Theke: ein Tigerkind, ein Teenager mit Kopfhörern und eine Professorin
 * mit Brille. Für sie wird erklärt – deshalb hören sie zu, fragen nach und freuen sich, wenn sie es
 * verstanden haben. Gezeichnet im Stil des Maskottchens: kräftige Kontur, orange Fell, helle Schnauze.
 */

export type GuestMood = "wait" | "listen" | "happy";

const INK = "#1C120C";
const FUR = "#F2841F";
const FUR_OLD = "#E8A25A";
const CREAM = "#FFF4E4";
const RUST = "#8F3A1F";

export function TigerGuest({
  kind,
  x,
  base,
  r,
  mood,
  say,
  lang,
  font,
  index,
}: {
  kind: Guest;
  /** Mitte und Unterkante (Theke). */
  x: number;
  base: number;
  /** Größe des Kopfes. */
  r: number;
  mood: GuestMood;
  /** Was der Gast gerade sagt. */
  say?: string;
  lang: string;
  font: number;
  index: number;
}) {
  const fur = kind === "professor" ? FUR_OLD : FUR;
  const line = r * 0.08;
  const bodyH = r * (kind === "toddler" ? 0.75 : 1.05);
  const cy = base - bodyH - r * 0.62;
  const bodyW = r * (kind === "toddler" ? 1.75 : 2.2);
  const eyeR = r * (kind === "toddler" ? 0.25 : 0.2);
  const eyeX = r * 0.34;
  const eyeY = cy - r * 0.1;
  const bored = kind === "teen" && mood === "wait";
  const id = `ks-guest-${kind}`;
  const delay = `${-index * 1.7}s`;

  const bubbleW = say ? say.length * font * 0.56 + font * 1.5 : 0;
  const bubbleH = font * 1.9;
  // Sprechblase über dem Kopf, leicht zum Herd versetzt – am Rand der Bühne nicht abgeschnitten
  const bubbleX = Math.max(6, x - bubbleW / 2 + r * 0.25);
  // Der mittlere Gast spricht etwas höher, damit sich die Blasen nicht überdecken
  const bubbleY = cy - r * 1.55 - bubbleH - (index === 1 ? bubbleH + 3 : 0);

  return (
    <g aria-hidden="true">
      {say && (
        <g key={`${mood}-${say}`} className={mood === "happy" ? "ks-saygone" : "ks-saypop"} lang={lang}>
          <path d={`M${x + r * 0.05} ${bubbleY + bubbleH - 1} l${r * 0.1} ${r * 0.34 + (index === 1 ? bubbleH * 0.7 : 0)} l${r * 0.22} ${-r * 0.34 - (index === 1 ? bubbleH * 0.7 : 0)} z`} fill={CREAM} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
          <rect x={bubbleX} y={bubbleY} width={bubbleW} height={bubbleH} rx={bubbleH / 2} fill={CREAM} stroke={INK} strokeWidth={1.4} />
          <path d={`M${x + r * 0.08} ${bubbleY + bubbleH - 0.6} h${r * 0.25}`} stroke={CREAM} strokeWidth={2.4} />
          <text x={bubbleX + bubbleW / 2} y={bubbleY + bubbleH * 0.68} textAnchor="middle" fill={INK} className="font-serif" style={{ fontSize: font, fontWeight: 700 }}>
            {say}
          </text>
        </g>
      )}
      <g
        className={mood === "happy" ? "ks-hop" : mood === "listen" ? "ks-lean" : "ks-idle"}
        style={{ transformOrigin: `${x}px ${base}px`, animationDelay: mood === "wait" ? delay : undefined } as CSSProperties}
      >
        {/* Körper */}
        {kind === "teen" && <ellipse cx={x} cy={cy + r * 0.62} rx={r * 0.98} ry={r * 0.56} fill="#3A2A22" stroke={INK} strokeWidth={line} />}
        <path
          d={`M${x - bodyW / 2} ${base} C${x - bodyW / 2} ${base - bodyH * 0.8} ${x - bodyW * 0.3} ${base - bodyH} ${x} ${base - bodyH} C${x + bodyW * 0.3} ${base - bodyH} ${x + bodyW / 2} ${base - bodyH * 0.8} ${x + bodyW / 2} ${base} Z`}
          fill={kind === "toddler" ? fur : kind === "teen" ? "#3A2A22" : RUST}
          stroke={INK}
          strokeWidth={line}
        />
        {kind === "toddler" && (
          <g>
            <path d={`M${x - r * 0.52} ${base - bodyH * 0.72} Q${x} ${base - bodyH * 0.46} ${x + r * 0.52} ${base - bodyH * 0.72} L${x + r * 0.42} ${base} H${x - r * 0.42} Z`} fill={CREAM} stroke={INK} strokeWidth={line * 0.8} />
            <path d={`M${x - r * 0.22} ${base - r * 0.16} h${r * 0.44}`} stroke={FUR} strokeWidth={line * 1.2} strokeLinecap="round" />
          </g>
        )}
        {kind === "teen" && <path d={`M${x - r * 0.42} ${base - bodyH * 0.92} Q${x} ${base - bodyH * 0.5} ${x + r * 0.42} ${base - bodyH * 0.92}`} fill="none" stroke={CREAM} strokeOpacity={0.55} strokeWidth={line} strokeLinecap="round" />}
        {kind === "professor" && (
          <g>
            <path d={`M${x - r * 0.32} ${base - bodyH} L${x} ${base - bodyH * 0.26} L${x + r * 0.32} ${base - bodyH} Z`} fill={CREAM} stroke={INK} strokeWidth={line * 0.7} strokeLinejoin="round" />
            <path d={`M${x} ${base - bodyH * 0.8} l${-r * 0.26} ${-r * 0.13} v${r * 0.26} z M${x} ${base - bodyH * 0.8} l${r * 0.26} ${-r * 0.13} v${r * 0.26} z`} fill={INK} stroke={INK} strokeWidth={line * 0.5} strokeLinejoin="round" />
          </g>
        )}

        {/* Kopf */}
        <g className="ks-headtilt" style={{ transformOrigin: `${x}px ${cy + r}px`, animationDelay: delay } as CSSProperties}>
          {[-1, 1].map((side) => (
            <g key={side} className={side === 1 && mood === "listen" ? "ks-ear" : undefined} style={{ transformOrigin: `${x + side * r * 0.72}px ${cy - r * 0.45}px` }}>
              <circle cx={x + side * r * 0.72} cy={cy - r * 0.72} r={r * 0.31} fill={fur} stroke={INK} strokeWidth={line} />
              <circle cx={x + side * r * 0.72} cy={cy - r * 0.7} r={r * 0.15} fill={CREAM} />
            </g>
          ))}
          <clipPath id={id}>
            <ellipse cx={x} cy={cy} rx={r} ry={r * 0.93} />
          </clipPath>
          <ellipse cx={x} cy={cy} rx={r} ry={r * 0.93} fill={fur} />
          <g clipPath={`url(#${id})`}>
            <ellipse cx={x - r * 0.72} cy={cy + r * 0.42} rx={r * 0.44} ry={r * 0.4} fill={CREAM} />
            <ellipse cx={x + r * 0.72} cy={cy + r * 0.42} rx={r * 0.44} ry={r * 0.4} fill={CREAM} />
            <g fill="none" stroke={INK} strokeWidth={line * 1.15} strokeLinecap="round">
              <path d={`M${x} ${cy - r * 0.98} V${cy - r * 0.56}`} />
              <path d={`M${x - r * 0.32} ${cy - r * 0.96} Q${x - r * 0.3} ${cy - r * 0.68} ${x - r * 0.2} ${cy - r * 0.54}`} />
              <path d={`M${x + r * 0.32} ${cy - r * 0.96} Q${x + r * 0.3} ${cy - r * 0.68} ${x + r * 0.2} ${cy - r * 0.54}`} />
              <path d={`M${x - r * 1.02} ${cy - r * 0.2} L${x - r * 0.66} ${cy - r * 0.1}`} />
              <path d={`M${x + r * 1.02} ${cy - r * 0.2} L${x + r * 0.66} ${cy - r * 0.1}`} />
              <path d={`M${x - r * 1.02} ${cy + r * 0.12} L${x - r * 0.72} ${cy + r * 0.14}`} />
              <path d={`M${x + r * 1.02} ${cy + r * 0.12} L${x + r * 0.72} ${cy + r * 0.14}`} />
            </g>
          </g>
          <ellipse cx={x} cy={cy} rx={r} ry={r * 0.93} fill="none" stroke={INK} strokeWidth={line} />
          {kind === "toddler" && <path d={`M${x - r * 0.1} ${cy - r * 0.92} q${r * 0.08} ${-r * 0.34} ${r * 0.26} ${-r * 0.22}`} fill="none" stroke={INK} strokeWidth={line} strokeLinecap="round" />}

          {/* Augen schauen zum Herd */}
          {[-1, 1].map((side) => (
            <g key={side} className="ks-guesteye" style={{ transformOrigin: `${x + side * eyeX}px ${eyeY}px`, animationDelay: `${-index * 1.3 - (side + 1) * 0.02}s` }}>
              <circle cx={x + side * eyeX} cy={eyeY} r={eyeR} fill="#FFFFFF" stroke={INK} strokeWidth={line * 0.8} />
              <circle cx={x + side * eyeX + eyeR * 0.28} cy={eyeY + eyeR * 0.08} r={eyeR * 0.58} fill={INK} />
              <circle cx={x + side * eyeX + eyeR * 0.46} cy={eyeY - eyeR * 0.14} r={eyeR * 0.18} fill="#FFFFFF" />
            </g>
          ))}
          {bored &&
            [-1, 1].map((side) => (
              <path key={side} d={`M${x + side * eyeX - eyeR - 1} ${eyeY - eyeR * 0.15} A${eyeR + 1} ${eyeR + 1} 0 0 1 ${x + side * eyeX + eyeR + 1} ${eyeY - eyeR * 0.15} Z`} fill={fur} stroke={INK} strokeWidth={line * 0.8} />
            ))}
          {kind === "professor" && (
            <g fill="none" stroke={INK} strokeWidth={line * 0.9}>
              <circle cx={x - eyeX} cy={eyeY} r={eyeR * 1.4} />
              <circle cx={x + eyeX} cy={eyeY} r={eyeR * 1.4} />
              <path d={`M${x - eyeX + eyeR * 1.4} ${eyeY} H${x + eyeX - eyeR * 1.4}`} />
              <path d={`M${x - eyeX - eyeR * 1.05} ${eyeY - eyeR * 1.85} q${eyeR} ${-eyeR * 0.7} ${eyeR * 2.1} 0 M${x + eyeX - eyeR * 1.05} ${eyeY - eyeR * 1.85} q${eyeR} ${-eyeR * 0.7} ${eyeR * 2.1} 0`} stroke={CREAM} strokeWidth={line * 1.2} strokeLinecap="round" />
            </g>
          )}

          {/* Schnauze und Mund */}
          <ellipse cx={x} cy={cy + r * 0.42} rx={r * 0.43} ry={r * 0.31} fill={CREAM} stroke={INK} strokeWidth={line * 0.5} />
          <path d={`M${x - r * 0.12} ${cy + r * 0.2} H${x + r * 0.12} L${x} ${cy + r * 0.33} Z`} fill={RUST} stroke={INK} strokeWidth={line * 0.5} strokeLinejoin="round" />
          {mood === "happy" ? (
            <g>
              <path d={`M${x - r * 0.24} ${cy + r * 0.4} Q${x} ${cy + r * 0.86} ${x + r * 0.24} ${cy + r * 0.4} Q${x} ${cy + r * 0.5} ${x - r * 0.24} ${cy + r * 0.4} Z`} fill={RUST} stroke={INK} strokeWidth={line * 0.7} strokeLinejoin="round" />
              <ellipse cx={x} cy={cy + r * 0.61} rx={r * 0.09} ry={r * 0.06} fill="#F7A07A" />
            </g>
          ) : mood === "listen" ? (
            <ellipse cx={x} cy={cy + r * 0.5} rx={r * 0.07} ry={r * 0.09} fill={RUST} stroke={INK} strokeWidth={line * 0.6} />
          ) : (
            <path d={`M${x - r * 0.15} ${cy + r * 0.45} Q${x} ${cy + r * (bored ? 0.47 : 0.58)} ${x + r * 0.15} ${cy + r * 0.45}`} fill="none" stroke={INK} strokeWidth={line * 0.75} strokeLinecap="round" />
          )}
          <g stroke={INK} strokeOpacity={0.55} strokeWidth={line * 0.4} strokeLinecap="round">
            <path d={`M${x - r * 0.42} ${cy + r * 0.38} L${x - r * 0.9} ${cy + r * 0.3} M${x - r * 0.42} ${cy + r * 0.46} L${x - r * 0.88} ${cy + r * 0.5}`} />
            <path d={`M${x + r * 0.42} ${cy + r * 0.38} L${x + r * 0.9} ${cy + r * 0.3} M${x + r * 0.42} ${cy + r * 0.46} L${x + r * 0.88} ${cy + r * 0.5}`} />
          </g>

          {/* Kopfhörer des Teenagers */}
          {kind === "teen" && (
            <g>
              <path d={`M${x - r * 0.92} ${cy - r * 0.16} C${x - r * 0.95} ${cy - r * 1.28} ${x + r * 0.95} ${cy - r * 1.28} ${x + r * 0.92} ${cy - r * 0.16}`} fill="none" stroke={INK} strokeWidth={line * 1.3} strokeLinecap="round" />
              <rect x={x - r * 1.14} y={cy - r * 0.36} width={r * 0.34} height={r * 0.62} rx={r * 0.14} fill={CREAM} stroke={INK} strokeWidth={line * 0.9} />
              <rect x={x + r * 0.8} y={cy - r * 0.36} width={r * 0.34} height={r * 0.62} rx={r * 0.14} fill={CREAM} stroke={INK} strokeWidth={line * 0.9} />
            </g>
          )}
        </g>

        {/* Pfoten auf der Theke */}
        {[-1, 1].map((side) => (
          <g key={side}>
            <ellipse cx={x + side * bodyW * 0.36} cy={base - r * 0.09} rx={r * 0.25} ry={r * 0.16} fill={fur} stroke={INK} strokeWidth={line * 0.8} />
          </g>
        ))}
      </g>

      {/* Freude: zwei kleine Herzen */}
      {mood === "happy" &&
        [0, 1].map((k) => (
          <path
            key={k}
            d={`M${x + (k ? r * 0.72 : -r * 0.86)} ${cy - r * 0.72} c${-r * 0.14} ${-r * 0.2} ${-r * 0.36} ${-r * 0.02} ${-r * 0.1} ${r * 0.18} c${r * 0.3} ${-r * 0.2} ${r * 0.1} ${-r * 0.38} ${r * 0.1} ${-r * 0.18} z`}
            fill={k ? "#F26A21" : "#D9541C"}
            className="ks-heart"
            style={{ animationDelay: `${k * 0.5}s` }}
          />
        ))}
    </g>
  );
}
