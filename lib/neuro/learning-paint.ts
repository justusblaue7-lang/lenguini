import { TAU, clamp, type RGB, rgba } from "./math";
import type { IconKind } from "./learning-content";

/**
 * Zeichen-Helfer für die Bildschirmebene der Lerntechniken-Szene: Text mit Saum und
 * Wort-für-Wort-Einblendung, Glaskarten, Piktogramme für die Bruchstücke und die kleinen
 * Figuren der drei Erklärstufen. Reine Canvas2D-Funktionen ohne eigenen Zustand außer einem
 * Cache für Textbreiten.
 */

export const SERIF = 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif';
export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export function createPainter(ctx: CanvasRenderingContext2D) {
  const widths = new Map<string, number>();
  const wrapped = new Map<string, string[]>();
  const spaced = ctx as unknown as { letterSpacing: string };

  function tw(str: string, font: string): number {
    const k = `${font}|${str}`;
    let v = widths.get(k);
    if (v === undefined) {
      ctx.font = font;
      v = ctx.measureText(str).width;
      widths.set(k, v);
    }
    return v;
  }

  function wrap(str: string, font: string, maxW: number): string[] {
    const key = `${font}|${maxW}|${str}`;
    const hit = wrapped.get(key);
    if (hit) return hit;
    const lines: string[] = [];
    let cur = "";
    for (const word of str.split(" ")) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && tw(next, font) > maxW) {
        lines.push(cur);
        cur = word;
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    wrapped.set(key, lines);
    return lines;
  }

  /** Text mit optionalem dunklen Saum (hält Beschriftungen über Linien und Leuchten lesbar). */
  function text(
    str: string,
    x: number,
    y: number,
    font: string,
    color: string,
    align: CanvasTextAlign = "left",
    opts: { spacing?: string; halo?: string; haloWidth?: number } = {},
  ) {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    spaced.letterSpacing = opts.spacing ?? "0px";
    if (opts.halo) {
      ctx.lineJoin = "round";
      ctx.lineWidth = opts.haloWidth ?? 4.5;
      ctx.strokeStyle = opts.halo;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    spaced.letterSpacing = "0px";
  }

  /**
   * Umbrochener Text, dessen Wörter nacheinander einblenden (k = 0..1). Gibt die Zahl der
   * Zeilen zurück. Der Text wird links ausgerichtet gezeichnet.
   */
  function revealed(lines: string[], x: number, y: number, lineH: number, font: string, color: RGB, k: number, baseAlpha = 1) {
    let total = 0;
    for (const ln of lines) total += ln.split(" ").length;
    ctx.font = font;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    let idx = 0;
    lines.forEach((ln, li) => {
      let cx = x;
      for (const word of ln.split(" ")) {
        const a = clamp(k * (total + 1.5) - idx);
        idx++;
        if (a > 0.01) {
          ctx.fillStyle = rgba(color, a * baseAlpha);
          ctx.fillText(word, cx, y + li * lineH);
        }
        cx += tw(`${word} `, font);
      }
    });
    return lines.length;
  }

  /** Dunkle Glasfläche mit feiner heller Kante. */
  function glass(x: number, y: number, w: number, h: number, r: number, border: RGB | null = null, borderAlpha = 0.3) {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 5, w, h, r);
    ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, "rgba(46,30,44,0.9)");
    g.addColorStop(1, "rgba(24,14,26,0.93)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = border ? rgba(border, borderAlpha) : "rgba(255,224,196,0.2)";
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath();
    ctx.moveTo(x + r, y + 0.5);
    ctx.lineTo(x + w - r, y + 0.5);
    ctx.stroke();
  }

  /** Kleine Kapsel mit Großbuchstaben (Mono). Gibt die Breite zurück. */
  function chip(str: string, x: number, y: number, fg: string, bg: string, size = 9.5, align: "left" | "right" = "left"): number {
    const font = `600 ${size}px ${MONO}`;
    const padX = 8;
    const w = tw(str, font) + str.length * 1.1 + padX * 2;
    const h = size + 9;
    const x0 = align === "left" ? x : x - w;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x0, y - h / 2, w, h, h / 2);
    ctx.fill();
    text(str, x0 + padX, y + 0.5, font, fg, "left", { spacing: "1.1px" });
    return w;
  }

  /** Strich-Piktogramm, u = halbe Kantenlänge. */
  function icon(kind: IconKind, x: number, y: number, u: number, color: string, alpha = 1) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1, u * 0.17);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    switch (kind) {
      case "people":
        for (const ox of [-0.58, 0.58]) {
          ctx.moveTo(x + ox * u + u * 0.36, y - u * 0.42);
          ctx.arc(x + ox * u, y - u * 0.42, u * 0.36, 0, TAU);
          ctx.moveTo(x + ox * u - u * 0.7, y + u * 0.9);
          ctx.quadraticCurveTo(x + ox * u - u * 0.7, y + u * 0.18, x + ox * u, y + u * 0.18);
          ctx.quadraticCurveTo(x + ox * u + u * 0.7, y + u * 0.18, x + ox * u + u * 0.7, y + u * 0.9);
        }
        break;
      case "ballot":
        ctx.roundRect(x - u * 0.95, y - u * 0.05, u * 1.9, u * 1.0, u * 0.15);
        ctx.moveTo(x - u * 0.42, y + u * 0.3);
        ctx.lineTo(x + u * 0.42, y + u * 0.3);
        ctx.moveTo(x - u * 0.38, y - u * 0.05);
        ctx.lineTo(x - u * 0.38, y - u * 0.95);
        ctx.lineTo(x + u * 0.38, y - u * 0.95);
        ctx.lineTo(x + u * 0.38, y - u * 0.05);
        break;
      case "equal":
        ctx.moveTo(x - u * 0.95, y - u * 0.32);
        ctx.lineTo(x + u * 0.95, y - u * 0.32);
        ctx.moveTo(x - u * 0.95, y + u * 0.32);
        ctx.lineTo(x + u * 0.95, y + u * 0.32);
        break;
      case "crown":
        ctx.moveTo(x - u, y + u * 0.7);
        ctx.lineTo(x - u, y - u * 0.4);
        ctx.lineTo(x - u * 0.5, y + u * 0.1);
        ctx.lineTo(x, y - u * 0.85);
        ctx.lineTo(x + u * 0.5, y + u * 0.1);
        ctx.lineTo(x + u, y - u * 0.4);
        ctx.lineTo(x + u, y + u * 0.7);
        ctx.closePath();
        break;
      case "scales":
        ctx.moveTo(x, y - u * 0.9);
        ctx.lineTo(x, y + u * 0.9);
        ctx.moveTo(x - u * 0.5, y + u * 0.9);
        ctx.lineTo(x + u * 0.5, y + u * 0.9);
        ctx.moveTo(x - u * 1.05, y - u * 0.5);
        ctx.lineTo(x + u * 1.05, y - u * 0.5);
        for (const sx of [-1.05, 1.05]) {
          ctx.moveTo(x + sx * u, y - u * 0.5);
          ctx.lineTo(x + sx * u - u * 0.38, y + u * 0.2);
          ctx.lineTo(x + sx * u + u * 0.38, y + u * 0.2);
          ctx.closePath();
        }
        break;
      case "gavel":
        ctx.moveTo(x - u * 0.95, y + u * 0.95);
        ctx.lineTo(x + u * 0.2, y + u * 0.95);
        ctx.moveTo(x - u * 0.45, y + u * 0.15);
        ctx.lineTo(x + u * 0.55, y - u * 0.85);
        ctx.moveTo(x - u * 0.9, y - u * 0.35);
        ctx.lineTo(x - u * 0.35, y - u * 0.9);
        ctx.lineTo(x + u * 0.35, y - u * 0.2);
        ctx.lineTo(x - u * 0.2, y + u * 0.35);
        ctx.closePath();
        break;
      case "bars":
        ctx.rect(x - u * 1.0, y + u * 0.3, u * 0.55, u * 0.6);
        ctx.rect(x - u * 0.28, y - u * 0.9, u * 0.55, u * 1.8);
        ctx.rect(x + u * 0.45, y - u * 0.1, u * 0.55, u * 1.0);
        break;
      case "dot":
        ctx.moveTo(x - u * 0.15 + u * 0.62, y - u * 0.4);
        ctx.arc(x - u * 0.15, y - u * 0.4, u * 0.62, 0, TAU);
        ctx.moveTo(x + u * 0.85 + u * 0.42, y - u * 0.1);
        ctx.arc(x + u * 0.85, y - u * 0.1, u * 0.42, 0, TAU);
        ctx.moveTo(x - u * 0.55 + u * 0.24, y + u * 0.78);
        ctx.arc(x - u * 0.55, y + u * 0.78, u * 0.24, 0, TAU);
        break;
      case "bubble":
        ctx.roundRect(x - u * 1.1, y - u * 0.8, u * 2.2, u * 1.4, u * 0.4);
        ctx.moveTo(x - u * 0.4, y + u * 0.6);
        ctx.lineTo(x - u * 0.7, y + u * 1.1);
        ctx.lineTo(x - u * 0.05, y + u * 0.6);
        break;
      case "sign":
        ctx.roundRect(x - u * 0.95, y - u * 1.0, u * 1.9, u * 1.05, u * 0.12);
        ctx.moveTo(x, y + u * 0.05);
        ctx.lineTo(x, y + u * 1.05);
        ctx.moveTo(x - u * 0.5, y - u * 0.65);
        ctx.lineTo(x + u * 0.5, y - u * 0.65);
        ctx.moveTo(x - u * 0.5, y - u * 0.3);
        ctx.lineTo(x + u * 0.25, y - u * 0.3);
        break;
      case "paper":
        ctx.rect(x - u * 0.95, y - u * 0.95, u * 1.9, u * 1.9);
        ctx.moveTo(x - u * 0.6, y - u * 0.5);
        ctx.lineTo(x + u * 0.6, y - u * 0.5);
        ctx.moveTo(x - u * 0.6, y - u * 0.05);
        ctx.lineTo(x + u * 0.6, y - u * 0.05);
        ctx.moveTo(x - u * 0.6, y + u * 0.35);
        ctx.lineTo(x + u * 0.6, y + u * 0.35);
        ctx.moveTo(x - u * 0.6, y + u * 0.7);
        ctx.lineTo(x + u * 0.1, y + u * 0.7);
        break;
      case "arrows":
        ctx.moveTo(x - u * 0.95, y - u * 0.38);
        ctx.lineTo(x + u * 0.95, y - u * 0.38);
        ctx.moveTo(x + u * 0.45, y - u * 0.88);
        ctx.lineTo(x + u * 0.95, y - u * 0.38);
        ctx.lineTo(x + u * 0.45, y + u * 0.12);
        ctx.moveTo(x + u * 0.95, y + u * 0.42);
        ctx.lineTo(x - u * 0.95, y + u * 0.42);
        ctx.moveTo(x - u * 0.45, y - u * 0.08);
        ctx.lineTo(x - u * 0.95, y + u * 0.42);
        ctx.lineTo(x - u * 0.45, y + u * 0.92);
        break;
    }
    ctx.stroke();
    ctx.restore();
  }

  /** Figur in einer Scheibe: Kleinkind (0), junger Erwachsener (1), Professor (2). */
  function person(kind: 0 | 1 | 2, x: number, y: number, r: number, color: RGB, alpha: number) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = "rgba(24,14,26,0.92)";
    ctx.fill();
    ctx.strokeStyle = rgba(color, 0.85);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const head = [r * 0.27, r * 0.24, r * 0.24][kind];
    const body = [r * 0.4, r * 0.52, r * 0.56][kind];
    const hy = y - r * [0.06, 0.16, 0.2][kind];
    const shoulder = r * [0.6, 0.7, 0.72][kind];
    ctx.fillStyle = rgba(color, 0.95);
    ctx.beginPath();
    ctx.arc(x, hy, head, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - body, hy + head + shoulder);
    ctx.quadraticCurveTo(x - body, hy + head * 1.5, x, hy + head * 1.5);
    ctx.quadraticCurveTo(x + body, hy + head * 1.5, x + body, hy + head + shoulder);
    ctx.closePath();
    ctx.fill();
    if (kind === 2) {
      // Doktorhut
      ctx.beginPath();
      ctx.moveTo(x - head * 1.9, hy - head * 0.75);
      ctx.lineTo(x, hy - head * 1.6);
      ctx.lineTo(x + head * 1.9, hy - head * 0.75);
      ctx.lineTo(x, hy - head * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(color, 0.95);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + head * 1.5, hy - head * 0.75);
      ctx.lineTo(x + head * 1.5, hy + head * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  return { tw, wrap, text, revealed, glass, chip, icon, person };
}
