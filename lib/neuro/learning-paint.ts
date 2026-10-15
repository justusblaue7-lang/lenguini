import { TAU, clamp, type RGB, rgba } from "./math";

/**
 * Zeichen-Helfer für die Bildschirmebene der Lerntechniken-Szene: Text mit Papiersaum und
 * Wort-für-Wort-Einblendung, Papierkarten, Kapseln und die kleinen Figuren der drei Erklärstufen.
 * Reine Canvas2D-Funktionen ohne eigenen Zustand außer einem Cache für Textbreiten.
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

  /** Text mit optionalem Papiersaum (hält Beschriftungen über Linien lesbar). */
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

  /** Umbrochener Text, dessen Wörter nacheinander einblenden (k = 0..1). Links ausgerichtet. */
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

  /** Papierkarte: helle Fläche, feine Kante, weicher Schatten. */
  function card(x: number, y: number, w: number, h: number, r: number, accent: RGB | null = null) {
    ctx.fillStyle = "rgba(86,34,18,0.07)";
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 6, w, h, r);
    ctx.fill();
    ctx.fillStyle = "rgba(255,251,244,0.97)";
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = accent ? rgba(accent, 0.5) : "rgba(143,58,31,0.16)";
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

  /** Figur in einer Scheibe: Kleinkind (0), junger Erwachsener (1), Professor (2). */
  function person(kind: 0 | 1 | 2, x: number, y: number, r: number, color: RGB, alpha: number) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = "rgba(255,249,241,1)";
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

  return { tw, wrap, text, revealed, card, chip, person };
}
