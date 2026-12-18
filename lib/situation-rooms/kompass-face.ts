/**
 * Zifferblatt des Berufskompasses (Raum A, Berufs-Atelier): gemalt auf eine quadratische Leinwand,
 * die als Textur flach auf dem Boden liegt – oben auf der Leinwand ist Norden (−z im Raum).
 *
 * Von außen nach innen: Ring mit Skala und Himmelsrichtungen, Band mit den acht Interessensrichtungen
 * (Schrift folgt dem Bogen, von Süden aus lesbar), ein Kranz aus Marken – je Beruf eine, mit
 * seiner Nummer –, das Netzdiagramm (eigene Interessen orange, gewählter Beruf gestrichelt) und die
 * Nabe, auf der Lenguini steht. Flach wie Papier: Haarlinien, keine Verläufe.
 *
 * Vor dem ersten Zeichnen `loadCoverFonts()` (covers.ts) abwarten.
 */

export interface KompassFace {
  /** acht Richtungen ab Norden im Uhrzeigersinn: Name und Himmelsrichtung in der Raumsprache */
  dirs: readonly { name: string; abc: string }[];
  /** eigenes Profil über die acht Richtungen (0–1) */
  wahl: readonly number[];
  /** Profil des gewählten Berufs (0–1) oder null */
  beruf: readonly number[] | null;
  /** alle Berufe als Marken: Nummer, Richtung (0–7), 0 = ruhig, 1 = passt gut, 2 = gewählt */
  jobs: readonly { nr: number; dir: number; hot: 0 | 1 | 2 }[];
}

/** Seitenlänge der Leinwand (vor `texSize`) */
export const KOMPASS_TEX = 2048;

const PAPER = "#F4EDE2";
const BAND = "#EBE1D0";
const INK = "#2B2522";
const ORANGE = "#F26A21";
const RUST = "#C65220";
const TITLE = "'SR Cinzel', 'Iowan Old Style', Palatino, Georgia, serif";
const SANS = "'SR Josefin', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

/** Radien als Anteil des Außenradius */
export const KOMPASS_R = {
  rim: 0.985,
  scale: 0.925,
  names: 0.84,
  marks: 0.755,
  radar: 0.655,
  hub: 0.19,
} as const;

const rad = (deg: number) => (deg * Math.PI) / 180;

export function paintKompass(canvas: HTMLCanvasElement, f: KompassFace) {
  const S = canvas.width;
  const g = canvas.getContext("2d");
  if (!g) return;
  const c = S / 2;
  const R = S / 2;
  const k = S / 2048;
  const at = (deg: number, r: number): [number, number] => [c + r * Math.sin(rad(deg)), c - r * Math.cos(rad(deg))];
  const ring = (r: number, w: number, color: string, alpha = 1) => {
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = w * k;
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
  };

  // Papier, äußerer Ring etwas dunkler
  g.fillStyle = BAND;
  g.fillRect(0, 0, S, S);
  g.fillStyle = PAPER;
  g.beginPath();
  g.arc(c, c, KOMPASS_R.scale * R, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = BAND;
  g.beginPath();
  g.arc(c, c, KOMPASS_R.names * R, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = PAPER;
  g.beginPath();
  g.arc(c, c, (KOMPASS_R.names - 0.004) * R, 0, Math.PI * 2);
  g.fill();
  ring(KOMPASS_R.rim * R, 5, INK);
  ring(KOMPASS_R.scale * R, 3, INK);
  ring(KOMPASS_R.names * R, 3, INK);

  // Skala: alle 5°, an den acht Richtungen Platz für die Buchstaben
  g.strokeStyle = INK;
  for (let d = 0; d < 360; d += 2.5) {
    const near = Math.min(d % 45, 45 - (d % 45));
    if (near < 6) continue;
    const long = d % 15 === 0;
    const mid = d % 5 === 0;
    const r0 = KOMPASS_R.scale * R;
    const r1 = r0 + (long ? 0.04 : mid ? 0.026 : 0.014) * R;
    g.lineWidth = (long ? 4 : 2.5) * k;
    const [x0, y0] = at(d, r0);
    const [x1, y1] = at(d, r1);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  // Himmelsrichtungen: aufrecht (von Süden aus lesbar)
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "middle";
  f.dirs.forEach((d, i) => {
    const [x, y] = at(i * 45, ((KOMPASS_R.rim + KOMPASS_R.scale) / 2) * R);
    g.font = `700 ${(d.abc.length > 1 ? 46 : 58) * k}px ${TITLE}`;
    g.fillStyle = i === 0 ? RUST : INK;
    g.fillText(d.abc, x, y + 3 * k);
  });

  // Band mit den acht Richtungen: Schrift auf dem Bogen, Trennstriche dazwischen
  g.strokeStyle = INK;
  g.lineWidth = 3 * k;
  for (let i = 0; i < 8; i++) {
    const [x0, y0] = at(i * 45 + 22.5, KOMPASS_R.names * R);
    const [x1, y1] = at(i * 45 + 22.5, KOMPASS_R.scale * R);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  const bandMid = ((KOMPASS_R.names + KOMPASS_R.scale) / 2) * R;
  f.dirs.forEach((d, i) => arcText(g, d.name.toUpperCase(), c, c, bandMid, i * 45, 41 * k, (45 - 7) * 0.92, INK));

  // Kranz der Berufe: je Richtung ihre Marken, quadratisch, mit Nummer, mittig im Sektor
  const per = new Map<number, number>();
  const count = new Map<number, number>();
  for (const j of f.jobs) count.set(j.dir, (count.get(j.dir) ?? 0) + 1);
  const marks = [...f.jobs].sort((a, b) => a.nr - b.nr);
  const size = 46 * k;
  for (const j of marks) {
    const n = per.get(j.dir) ?? 0;
    per.set(j.dir, n + 1);
    const all = count.get(j.dir) ?? 1;
    const step = Math.min(7.2, 38 / Math.max(1, all - 1));
    const deg = j.dir * 45 + (n - (all - 1) / 2) * step;
    const [x, y] = at(deg, KOMPASS_R.marks * R);
    g.save();
    g.translate(x, y);
    g.rotate(rad(deg));
    if (j.hot === 2) {
      g.fillStyle = INK;
      g.fillRect(-size / 2, -size / 2, size, size);
    } else if (j.hot === 1) {
      g.fillStyle = ORANGE;
      g.fillRect(-size / 2, -size / 2, size, size);
    } else {
      g.fillStyle = PAPER;
      g.fillRect(-size / 2, -size / 2, size, size);
      g.strokeStyle = INK;
      g.globalAlpha = 0.55;
      g.lineWidth = 2.5 * k;
      g.strokeRect(-size / 2, -size / 2, size, size);
      g.globalAlpha = 1;
    }
    g.rotate(-rad(deg));
    g.fillStyle = j.hot ? PAPER : INK;
    g.globalAlpha = j.hot ? 1 : 0.72;
    g.font = `600 ${25 * k}px ${SANS}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(j.nr), 0, 2 * k);
    g.globalAlpha = 1;
    g.restore();
  }

  // Netz: drei Achtecke, acht Speichen
  const r0 = KOMPASS_R.hub * R + 26 * k;
  const r1 = KOMPASS_R.radar * R;
  const poly = (vals: readonly number[] | null, rr?: number) => {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = rr ?? r0 + (r1 - r0) * Math.max(0, Math.min(1, vals ? vals[i] : 1));
      const [x, y] = at(i * 45, r);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
  };
  g.strokeStyle = INK;
  for (const q of [1 / 3, 2 / 3, 1]) {
    g.globalAlpha = q === 1 ? 0.5 : 0.28;
    g.lineWidth = (q === 1 ? 3 : 2.5) * k;
    poly(null, r0 + (r1 - r0) * q);
    g.stroke();
  }
  g.globalAlpha = 0.28;
  g.lineWidth = 2.5 * k;
  for (let i = 0; i < 8; i++) {
    const [x0, y0] = at(i * 45, r0);
    const [x1, y1] = at(i * 45, r1);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  g.globalAlpha = 1;

  // eigenes Profil: orange Fläche mit Kante, Ecken als kleine Quadrate
  const any = f.wahl.some((v) => v > 0);
  if (any) {
    poly(f.wahl);
    g.fillStyle = ORANGE;
    g.globalAlpha = 0.24;
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = ORANGE;
    g.lineWidth = 7 * k;
    g.lineJoin = "miter";
    g.stroke();
    g.fillStyle = ORANGE;
    for (let i = 0; i < 8; i++) {
      if (f.wahl[i] <= 0) continue;
      const [x, y] = at(i * 45, r0 + (r1 - r0) * f.wahl[i]);
      g.fillRect(x - 9 * k, y - 9 * k, 18 * k, 18 * k);
    }
  }
  // gewählter Beruf: gestrichelte Tinte
  if (f.beruf) {
    poly(f.beruf);
    g.strokeStyle = INK;
    g.lineWidth = 6 * k;
    g.setLineDash([22 * k, 13 * k]);
    g.stroke();
    g.setLineDash([]);
  }

  // Nabe
  g.fillStyle = BAND;
  g.beginPath();
  g.arc(c, c, KOMPASS_R.hub * R, 0, Math.PI * 2);
  g.fill();
  ring(KOMPASS_R.hub * R, 3, INK);
}

/**
 * Schrift auf einem Bogen um (cx, cy), mittig bei `deg` (ab Norden im Uhrzeigersinn). In der oberen
 * Hälfte steht sie aufrecht nach außen, in der unteren läuft sie umgekehrt – so ist sie von Süden aus
 * überall lesbar. `maxDeg`: höchstens so viel Bogen, sonst wird die Schrift kleiner.
 */
function arcText(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number, deg: number, px: number, maxDeg: number, color: string) {
  const lower = deg > 90 && deg < 270;
  let size = px;
  const track = 0.12;
  const width = (s: number) => {
    g.font = `600 ${s}px ${SANS}`;
    let w = 0;
    for (const ch of text) w += g.measureText(ch).width + s * track;
    return w - s * track;
  };
  let w = width(size);
  const maxW = (rad(maxDeg) * r) | 0;
  if (w > maxW) {
    size = Math.max(px * 0.62, size * (maxW / w));
    w = width(size);
  }
  g.font = `600 ${size}px ${SANS}`;
  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "middle";
  // Winkel des Textanfangs (Bogenmaß, in Leserichtung)
  const span = w / r;
  const mid = rad(deg);
  let a = lower ? mid + span / 2 : mid - span / 2;
  for (const ch of text) {
    const cw = g.measureText(ch).width;
    const step = (cw + size * track) / r;
    const ac = lower ? a - cw / 2 / r : a + cw / 2 / r;
    const x = cx + r * Math.sin(ac);
    const y = cy - r * Math.cos(ac);
    g.save();
    g.translate(x, y);
    g.rotate(lower ? ac + Math.PI : ac);
    g.fillText(ch, 0, size * 0.06);
    g.restore();
    a = lower ? a - step : a + step;
  }
}
