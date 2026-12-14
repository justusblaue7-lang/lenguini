/**
 * Produktblatt (A4 hoch, 150 dpi) als Bild: Foto, Name, Zielgruppe, Kennzahlen, Kalkulation,
 * Stückliste und Prüfergebnisse. Alle Texte kommen fertig übersetzt aus der Oberfläche.
 * Gestaltung wie ein gedrucktes Datenblatt: Papier, Haarlinien, keine Effekte.
 */
export interface SheetData {
  photo: HTMLCanvasElement;
  title: string;
  kicker: string;
  date: string;
  name: string;
  who: string;
  what: string;
  facts: [string, string][];
  calc: [string, string, boolean?][];
  bomTitle: string;
  bomHead: [string, string, string, string];
  bom: [string, string, string, string][];
  more?: string;
  testsTitle: string;
  tests: [string, "ok" | "fail" | "none", string][];
  factsTitle: string;
  calcTitle: string;
  footer: string;
}

const W = 1240;
const H = 1754;
const M = 90;
const INK = "#1c1a18";
const SOFT = "rgba(28,26,24,0.58)";
const LINE = "rgba(28,26,24,0.22)";
const ACC = "#c4501a";
const SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const w of para.split(/\s+/)) {
      const t = line ? `${line} ${w}` : w;
      if (g.measureText(t).width > maxW && line) {
        out.push(line);
        line = w;
      } else line = t;
    }
    if (line) out.push(line);
  }
  return out;
}

export function drawSheet(d: SheetData) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fbf9f5";
  g.fillRect(0, 0, W, H);
  g.textBaseline = "alphabetic";
  const hair = (y: number, x0 = M, x1 = W - M) => {
    g.fillStyle = LINE;
    g.fillRect(x0, y, x1 - x0, 1.5);
  };
  // Kopf
  g.fillStyle = ACC;
  g.font = `700 20px ${SANS}`;
  g.fillText(d.kicker.toUpperCase(), M, M + 8);
  g.fillStyle = SOFT;
  g.font = `500 20px ${SANS}`;
  g.textAlign = "right";
  g.fillText(d.date, W - M, M + 8);
  g.textAlign = "left";
  hair(M + 26);
  g.fillStyle = SOFT;
  g.font = `600 22px ${SANS}`;
  g.fillText(d.title.toUpperCase(), M, M + 72);
  g.fillStyle = INK;
  g.font = `800 66px ${SANS}`;
  let y = M + 146;
  for (const l of wrap(g, d.name, W - 2 * M).slice(0, 2)) {
    g.fillText(l, M, y);
    y += 72;
  }
  g.font = `400 26px ${SANS}`;
  g.fillStyle = INK;
  y -= 30;
  for (const l of [d.who, d.what].filter(Boolean).flatMap((s) => wrap(g, s, W - 2 * M)).slice(0, 4)) {
    y += 38;
    g.fillText(l, M, y);
  }
  // Foto
  y += 30;
  // Foto so groß, wie es die Stückliste (bis 14 Zeilen) zulässt
  const want = Math.min(d.bom.length, 14) + (d.bom.length > 14 ? 1 : 0);
  // gleiche Rechnung wie unten bei der Stückliste (Kopf, Zeilen, Reserve, Prüfungen)
  const below = 54 + 14 + 38 * Math.max(d.facts.length, d.calc.length) + 58 + 46 + (want + 1) * 31 + 60 + 70 + Math.ceil(d.tests.length / 2) * 36;
  const ph = clamp(H - M - y - below, 360, 640);
  const pw = W - 2 * M;
  const sr = Math.max(pw / d.photo.width, ph / d.photo.height);
  const sw = pw / sr;
  const sh = ph / sr;
  g.drawImage(d.photo, (d.photo.width - sw) / 2, (d.photo.height - sh) / 2, sw, sh, M, y, pw, ph);
  g.strokeStyle = LINE;
  g.lineWidth = 1.5;
  g.strokeRect(M + 0.75, y + 0.75, pw - 1.5, ph - 1.5);
  y += ph + 54;
  // Kennzahlen | Kalkulation
  const colW = (W - 2 * M - 60) / 2;
  const block = (x: number, title: string, rows: [string, string, boolean?][]) => {
    let yy = y;
    g.fillStyle = SOFT;
    g.font = `700 19px ${SANS}`;
    g.fillText(title.toUpperCase(), x, yy);
    yy += 14;
    hair(yy, x, x + colW);
    for (const [k, v, strong] of rows) {
      yy += 38;
      g.fillStyle = strong ? INK : SOFT;
      g.font = `${strong ? 700 : 500} 23px ${SANS}`;
      g.fillText(k, x, yy);
      g.textAlign = "right";
      g.fillStyle = INK;
      g.font = `${strong ? 800 : 600} 23px ${SANS}`;
      g.fillText(v, x + colW, yy);
      g.textAlign = "left";
      if (strong) hair(yy - 30, x, x + colW);
    }
    return yy;
  };
  const y1 = block(M, d.factsTitle, d.facts);
  const y2 = block(M + colW + 60, d.calcTitle, d.calc);
  y = Math.max(y1, y2) + 58;
  // Stückliste
  g.fillStyle = SOFT;
  g.font = `700 19px ${SANS}`;
  g.fillText(d.bomTitle.toUpperCase(), M, y);
  y += 14;
  hair(y);
  const cx = [M, M + 90, W - M - 300, W - M];
  y += 32;
  g.font = `600 19px ${SANS}`;
  g.fillStyle = SOFT;
  g.fillText(d.bomHead[0], cx[0], y);
  g.fillText(d.bomHead[1], cx[1], y);
  g.fillText(d.bomHead[2], cx[2], y);
  g.textAlign = "right";
  g.fillText(d.bomHead[3], cx[3], y);
  g.textAlign = "left";
  const testsH = 70 + Math.ceil(d.tests.length / 2) * 36;
  const maxRows = Math.max(3, Math.floor((H - M - 60 - testsH - y) / 31) - 1);
  const rows = d.bom.slice(0, maxRows);
  g.font = `500 21px ${SANS}`;
  for (const r of rows) {
    y += 31;
    g.fillStyle = INK;
    g.fillText(r[0], cx[0], y);
    let name = r[1];
    while (g.measureText(name).width > cx[2] - cx[1] - 16 && name.length > 4) name = name.slice(0, -2);
    if (name !== r[1]) name += "…";
    g.fillText(name, cx[1], y);
    g.fillStyle = SOFT;
    g.fillText(r[2], cx[2], y);
    g.textAlign = "right";
    g.fillStyle = INK;
    g.fillText(r[3], cx[3], y);
    g.textAlign = "left";
  }
  if (d.bom.length > rows.length && d.more) {
    y += 31;
    g.fillStyle = SOFT;
    g.fillText(d.more, cx[1], y);
  }
  // Prüfungen
  y += 52;
  g.fillStyle = SOFT;
  g.font = `700 19px ${SANS}`;
  g.fillText(d.testsTitle.toUpperCase(), M, y);
  y += 14;
  hair(y);
  d.tests.forEach(([label, st, word], i) => {
    const x = M + (i % 2) * (colW + 60);
    const yy = y + 36 + Math.floor(i / 2) * 36;
    g.fillStyle = st === "ok" ? "#3f6a38" : st === "fail" ? "#9a3a2f" : SOFT;
    g.font = `700 21px ${SANS}`;
    g.fillText(st === "ok" ? "✓" : st === "fail" ? "✗" : "–", x, yy);
    g.fillStyle = INK;
    g.font = `500 21px ${SANS}`;
    g.fillText(label, x + 30, yy);
    g.textAlign = "right";
    g.fillStyle = SOFT;
    g.fillText(word, x + colW, yy);
    g.textAlign = "left";
  });
  // Fuß
  hair(H - M + 10);
  g.fillStyle = SOFT;
  g.font = `500 18px ${SANS}`;
  g.fillText(d.footer, M, H - M + 40);
  return c;
}
