/**
 * Landschaftsgemälde für die Rahmen der Situation Rooms – gemalt auf Canvas, je Raum ein eigenes
 * Motiv mit passender Stimmung:
 *
 *   coast    A Der ideale Job      Küste am Morgen: helle Klippen, ruhiges Meer, tiefe Sonne
 *   alps     B Verhandlung         Alpensee im Abendlicht: Schneegipfel, Spiegelung, Kiefern
 *   aurora   D Stadt der Zukunft   Polarlicht über dem Fjord, eine Hütte mit warmem Licht
 *   storm    C Der Bestseller      Leuchtturm an der Sturmküste in der Dämmerung
 *   canyon   E Filmstudio          Straße durch den Canyon bei Sonnenuntergang
 *
 * Bergkämme per Mittelpunktverschiebung, Licht über Verläufe, darüber feine Pinselstriche und
 * Leinwandkorn. Alles deterministisch (fester Zufall je Motiv).
 */

export type LandscapeKind = "coast" | "alps" | "aurora" | "storm" | "canyon";
export const LANDSCAPES: LandscapeKind[] = ["coast", "alps", "aurora", "storm", "canyon"];

type G = CanvasRenderingContext2D;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function ridgeLine(levels: number, rough: number, r: () => number) {
  const N = 1 << levels;
  const a = new Array<number>(N + 1).fill(0);
  a[0] = r() * 2 - 1;
  a[N] = r() * 2 - 1;
  let step = N;
  let scale = 1;
  while (step > 1) {
    const half = step / 2;
    for (let i = half; i < N; i += step) a[i] = (a[i - half] + a[i + half]) / 2 + (r() * 2 - 1) * scale;
    step = half;
    scale *= rough;
  }
  return a;
}

/** Bergkamm als Pfad: y = Grundlinie (Anteil der Höhe), amp = Höhe der Spitzen */
function ridgePath(g: G, w: number, h: number, o: { y: number; amp: number; rough?: number; seed: number; shape?: (t: number) => number; bottom?: number }) {
  const r = rng(o.seed);
  const a = ridgeLine(9, o.rough ?? 0.52, r);
  const N = a.length - 1;
  g.beginPath();
  g.moveTo(0, (o.bottom ?? 1) * h);
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const lift = o.shape ? o.shape(t) : 1;
    g.lineTo(t * w, (o.y - Math.abs(a[i]) * o.amp * lift) * h);
  }
  g.lineTo(w, (o.bottom ?? 1) * h);
  g.closePath();
}

function vgrad(g: G, h: number, stops: [number, string][], y0 = 0, y1 = 1) {
  const gr = g.createLinearGradient(0, y0 * h, 0, y1 * h);
  for (const [p, c] of stops) gr.addColorStop(p, c);
  return gr;
}

function glow(g: G, x: number, y: number, r: number, color: string, alpha: number) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color.replace("A", String(alpha)));
  gr.addColorStop(1, color.replace("A", "0"));
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function clouds(g: G, w: number, h: number, r: () => number, o: { n: number; y: [number, number]; color: string; alpha: number; size: number }) {
  for (let i = 0; i < o.n; i++) {
    const cx = r() * w;
    const cy = (o.y[0] + r() * (o.y[1] - o.y[0])) * h;
    const s = (0.5 + r()) * o.size * w;
    for (let k = 0; k < 7; k++) {
      g.fillStyle = o.color.replace("A", String(o.alpha * (0.4 + r() * 0.6)));
      g.beginPath();
      g.ellipse(cx + (r() - 0.5) * s * 1.6, cy + (r() - 0.5) * s * 0.22, s * (0.3 + r() * 0.4), s * (0.07 + r() * 0.07), 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function pines(g: G, x: number, base: number, hgt: number, color: string, r: () => number) {
  g.fillStyle = color;
  const tiers = 5;
  for (let k = 0; k < tiers; k++) {
    const y0 = base - hgt * (k / tiers) * 0.85;
    const wdt = hgt * 0.32 * (1 - k / tiers) + hgt * 0.05;
    g.beginPath();
    g.moveTo(x - wdt, y0);
    g.lineTo(x + wdt, y0);
    g.lineTo(x + (r() - 0.5) * hgt * 0.02, y0 - hgt * 0.34);
    g.closePath();
    g.fill();
  }
  g.fillRect(x - hgt * 0.015, base - hgt * 0.05, hgt * 0.03, hgt * 0.08);
}

/** Feine Pinselstriche und Leinwandkorn über allem */
function brushwork(g: G, w: number, h: number, r: () => number, strength = 1) {
  g.save();
  g.lineCap = "round";
  for (let i = 0; i < 2600; i++) {
    const x = r() * w;
    const y = r() * h;
    const len = (6 + r() * 22) * (w / 1024);
    const a = (r() - 0.5) * 0.6;
    g.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${(0.03 + r() * 0.05) * strength})` : `rgba(30,20,10,${(0.02 + r() * 0.04) * strength})`;
    g.lineWidth = (1 + r() * 2.4) * (w / 1024);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "255,250,240" : "40,28,18"},${0.03 + r() * 0.04})`;
    g.fillRect(r() * w, r() * h, 1.2, 1.2);
  }
  // leichte Vignette
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(20,10,5,0.22)");
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  g.restore();
}

function coast(g: G, w: number, h: number) {
  const r = rng(61);
  g.fillStyle = vgrad(g, h, [
    [0, "#9fc3d4"],
    [0.4, "#f3dcc4"],
    [0.6, "#fbe6cf"],
  ]);
  g.fillRect(0, 0, w, h);
  glow(g, w * 0.3, h * 0.5, w * 0.45, "rgba(255,214,160,A)", 0.85);
  g.fillStyle = "#fff4e0";
  g.beginPath();
  g.arc(w * 0.3, h * 0.52, w * 0.055, 0, Math.PI * 2);
  g.fill();
  clouds(g, w, h, r, { n: 5, y: [0.12, 0.38], color: "rgba(255,246,236,A)", alpha: 0.55, size: 0.22 });
  // ferne Landzungen
  ridgePath(g, w, h, { y: 0.58, amp: 0.05, seed: 3, bottom: 0.6, shape: (t) => (t > 0.55 ? 1 : 0.4) });
  g.fillStyle = "rgba(130,160,175,0.8)";
  g.fill();
  // Meer
  g.fillStyle = vgrad(g, h, [
    [0.58, "#a9cdd6"],
    [1, "#3f7f93"],
  ], 0, 1);
  g.fillRect(0, h * 0.585, w, h);
  g.strokeStyle = "rgba(255,240,220,0.55)";
  for (let i = 0; i < 70; i++) {
    const y = h * (0.6 + Math.pow(r(), 1.6) * 0.38);
    const x = w * (0.12 + r() * 0.36) + (y - h * 0.6) * (r() - 0.5);
    g.lineWidth = 1 + (y / h) * 3;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w * (0.02 + r() * 0.06), y);
    g.stroke();
  }
  // Klippe rechts mit Grasnarbe
  g.beginPath();
  g.moveTo(w, h * 0.42);
  g.bezierCurveTo(w * 0.8, h * 0.44, w * 0.7, h * 0.5, w * 0.62, h * 0.62);
  g.lineTo(w * 0.58, h * 0.78);
  g.bezierCurveTo(w * 0.62, h * 0.9, w * 0.7, h, w * 0.75, h);
  g.lineTo(w, h);
  g.closePath();
  g.fillStyle = vgrad(g, h, [
    [0.42, "#d9b98c"],
    [1, "#8c6a48"],
  ]);
  g.fill();
  g.beginPath();
  g.moveTo(w, h * 0.415);
  g.bezierCurveTo(w * 0.8, h * 0.435, w * 0.7, h * 0.49, w * 0.62, h * 0.61);
  g.lineTo(w * 0.66, h * 0.6);
  g.bezierCurveTo(w * 0.74, h * 0.52, w * 0.84, h * 0.47, w, h * 0.455);
  g.closePath();
  g.fillStyle = "#7f9a5f";
  g.fill();
  // Brandung am Fuß
  g.strokeStyle = "rgba(255,255,255,0.7)";
  g.lineWidth = w * 0.006;
  g.beginPath();
  g.moveTo(w * 0.57, h * 0.8);
  g.quadraticCurveTo(w * 0.6, h * 0.9, w * 0.72, h * 0.99);
  g.stroke();
  // Möwen
  g.strokeStyle = "rgba(60,50,45,0.7)";
  g.lineWidth = w * 0.003;
  for (const [x, y, s] of [
    [0.52, 0.3, 1],
    [0.58, 0.26, 0.8],
    [0.47, 0.34, 0.7],
  ]) {
    g.beginPath();
    g.moveTo(w * x - w * 0.018 * s, h * y);
    g.quadraticCurveTo(w * x - w * 0.008 * s, h * y - w * 0.01 * s, w * x, h * y);
    g.quadraticCurveTo(w * x + w * 0.008 * s, h * y - w * 0.01 * s, w * x + w * 0.018 * s, h * y);
    g.stroke();
  }
  brushwork(g, w, h, r);
}

function alps(g: G, w: number, h: number) {
  const r = rng(73);
  g.fillStyle = vgrad(g, h, [
    [0, "#3c4a6b"],
    [0.32, "#c97b62"],
    [0.5, "#f2b36a"],
    [0.58, "#f8d39a"],
  ]);
  g.fillRect(0, 0, w, h);
  glow(g, w * 0.62, h * 0.52, w * 0.5, "rgba(255,200,120,A)", 0.75);
  clouds(g, w, h, r, { n: 6, y: [0.1, 0.34], color: "rgba(250,190,150,A)", alpha: 0.4, size: 0.25 });
  // Berge mit Schnee
  const mountains = (mirror: boolean) => {
    const y = 0.58;
    ridgePath(g, w, h, { y, amp: 0.3, rough: 0.5, seed: 11, bottom: y + 0.01, shape: (t) => 0.45 + Math.sin(t * Math.PI) * 0.6 });
    g.fillStyle = mirror ? "rgba(70,78,105,0.5)" : vgrad(g, h, [
      [0.28, "#8790a8"],
      [0.58, "#4a5370"],
    ]);
    g.fill();
    if (!mirror) {
      g.save();
      g.clip();
      g.fillStyle = vgrad(g, h, [
        [0.26, "rgba(255,246,236,0.95)"],
        [0.38, "rgba(255,226,200,0.35)"],
        [0.46, "rgba(255,226,200,0)"],
      ]);
      g.fillRect(0, 0, w, h);
      // Licht von rechts auf den Flanken
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(255,${190 + Math.round(r() * 40)},150,${0.04 + r() * 0.06})`;
        const x = r() * w;
        g.beginPath();
        g.moveTo(x, h * 0.25);
        g.lineTo(x + w * 0.05, h * 0.25);
        g.lineTo(x - w * 0.08, h * 0.6);
        g.lineTo(x - w * 0.11, h * 0.6);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
    ridgePath(g, w, h, { y: 0.6, amp: 0.08, seed: 19, bottom: 0.61 });
    g.fillStyle = mirror ? "rgba(30,48,38,0.55)" : "#2f4a3a";
    g.fill();
  };
  mountains(false);
  // See mit Spiegelung
  g.fillStyle = vgrad(g, h, [
    [0.6, "#e9b27a"],
    [1, "#3c4a6b"],
  ]);
  g.fillRect(0, h * 0.6, w, h * 0.4);
  g.save();
  g.beginPath();
  g.rect(0, h * 0.6, w, h * 0.4);
  g.clip();
  g.translate(0, h * 1.2);
  g.scale(1, -1);
  mountains(true);
  g.restore();
  g.strokeStyle = "rgba(255,236,210,0.45)";
  for (let i = 0; i < 90; i++) {
    const y = h * (0.61 + r() * 0.36);
    const x = w * (0.45 + (r() - 0.5) * 0.5);
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w * (0.02 + r() * 0.07), y);
    g.stroke();
  }
  // Kiefern im Vordergrund
  for (let i = 0; i < 7; i++) pines(g, w * (0.02 + i * 0.045 + r() * 0.02), h * (0.98 + r() * 0.03), h * (0.28 + r() * 0.16), "#1d2c22", r);
  for (let i = 0; i < 4; i++) pines(g, w * (0.86 + i * 0.045), h * (0.99 + r() * 0.02), h * (0.24 + r() * 0.14), "#1d2c22", r);
  brushwork(g, w, h, r, 1.2);
}

function aurora(g: G, w: number, h: number) {
  const r = rng(89);
  g.fillStyle = vgrad(g, h, [
    [0, "#081226"],
    [0.45, "#10324a"],
    [0.62, "#1d4d5a"],
  ]);
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 380; i++) {
    g.fillStyle = `rgba(255,255,240,${0.3 + r() * 0.6})`;
    const s = r() < 0.93 ? 1.2 : 2.4;
    g.fillRect(r() * w, r() * h * 0.6, s, s);
  }
  // Polarlicht: Vorhänge aus senkrechten Strichen
  const curtain = (y0: number, len: number, phase: number, hue: [number, number, number], alpha: number) => {
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 220; i++) {
      const t = i / 220;
      const x = t * w;
      const y = h * (y0 + Math.sin(t * 5 + phase) * 0.05 + Math.sin(t * 13 + phase * 2) * 0.015);
      const l = h * len * (0.6 + 0.4 * Math.sin(t * 9 + phase));
      const gr = g.createLinearGradient(0, y - l, 0, y);
      gr.addColorStop(0, `rgba(${hue.join(",")},0)`);
      gr.addColorStop(0.7, `rgba(${hue.join(",")},${alpha})`);
      gr.addColorStop(1, `rgba(${hue.join(",")},0)`);
      g.strokeStyle = gr;
      g.lineWidth = w / 110;
      g.beginPath();
      g.moveTo(x, y - l);
      g.lineTo(x + w * 0.01, y);
      g.stroke();
    }
    g.restore();
  };
  curtain(0.36, 0.26, 0.3, [90, 230, 170], 0.16);
  curtain(0.3, 0.2, 1.7, [120, 255, 200], 0.12);
  curtain(0.24, 0.14, 3.1, [230, 120, 200], 0.08);
  // Fjord
  const fjord = (mirror: boolean) => {
    ridgePath(g, w, h, { y: 0.64, amp: 0.26, rough: 0.48, seed: 5, bottom: 0.65, shape: (t) => (t < 0.4 ? 1.1 - t : t > 0.62 ? 0.4 + (t - 0.62) * 2 : 0.15) });
    g.fillStyle = mirror ? "rgba(6,16,24,0.6)" : "#0b1a24";
    g.fill();
  };
  fjord(false);
  g.fillStyle = vgrad(g, h, [
    [0.64, "#173d49"],
    [1, "#06121c"],
  ]);
  g.fillRect(0, h * 0.645, w, h);
  g.save();
  g.beginPath();
  g.rect(0, h * 0.645, w, h);
  g.clip();
  g.globalAlpha = 0.5;
  g.translate(0, h * 1.29);
  g.scale(1, -1);
  curtain(0.36, 0.26, 0.3, [90, 230, 170], 0.1);
  g.globalAlpha = 1;
  fjord(true);
  g.restore();
  // Hütte mit warmem Fenster
  const hx = w * 0.7;
  const hy = h * 0.655;
  g.fillStyle = "#120d0a";
  g.fillRect(hx, hy - h * 0.035, w * 0.06, h * 0.035);
  g.beginPath();
  g.moveTo(hx - w * 0.008, hy - h * 0.035);
  g.lineTo(hx + w * 0.03, hy - h * 0.065);
  g.lineTo(hx + w * 0.068, hy - h * 0.035);
  g.fill();
  glow(g, hx + w * 0.02, hy - h * 0.018, w * 0.07, "rgba(255,170,90,A)", 0.55);
  g.fillStyle = "#ffc47a";
  g.fillRect(hx + w * 0.012, hy - h * 0.026, w * 0.014, h * 0.012);
  g.strokeStyle = "rgba(255,190,110,0.5)";
  g.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(hx + w * 0.012, hy + h * (0.01 + i * 0.012));
    g.lineTo(hx + w * (0.03 + r() * 0.02), hy + h * (0.01 + i * 0.012));
    g.stroke();
  }
  brushwork(g, w, h, r, 0.7);
}

function storm(g: G, w: number, h: number) {
  const r = rng(97);
  g.fillStyle = vgrad(g, h, [
    [0, "#2c2f3a"],
    [0.4, "#5b5868"],
    [0.55, "#e39a5c"],
    [0.6, "#f3c27f"],
  ]);
  g.fillRect(0, 0, w, h);
  clouds(g, w, h, r, { n: 9, y: [0.05, 0.45], color: "rgba(40,40,52,A)", alpha: 0.55, size: 0.32 });
  clouds(g, w, h, r, { n: 4, y: [0.42, 0.54], color: "rgba(255,190,120,A)", alpha: 0.35, size: 0.2 });
  // Meer
  g.fillStyle = vgrad(g, h, [
    [0.58, "#5f6670"],
    [1, "#1f2730"],
  ]);
  g.fillRect(0, h * 0.585, w, h);
  for (let i = 0; i < 160; i++) {
    const y = h * (0.6 + Math.pow(r(), 1.3) * 0.4);
    const x = r() * w;
    const s = (y / h - 0.55) * w * 0.06;
    g.strokeStyle = `rgba(240,235,225,${0.25 + r() * 0.4})`;
    g.lineWidth = 1 + (y / h) * 2.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + s * 0.5, y - s * 0.25, x + s, y);
    g.stroke();
  }
  // Klippe links mit Leuchtturm
  g.beginPath();
  g.moveTo(0, h * 0.5);
  g.lineTo(w * 0.22, h * 0.52);
  g.bezierCurveTo(w * 0.3, h * 0.55, w * 0.34, h * 0.7, w * 0.4, h * 0.82);
  g.lineTo(w * 0.46, h);
  g.lineTo(0, h);
  g.closePath();
  g.fillStyle = vgrad(g, h, [
    [0.5, "#4a3f3a"],
    [1, "#1e1916"],
  ]);
  g.fill();
  const lx = w * 0.14;
  const ly = h * 0.515;
  const lw = w * 0.05;
  const lh = h * 0.22;
  g.beginPath();
  g.moveTo(lx - lw / 2, ly);
  g.lineTo(lx + lw / 2, ly);
  g.lineTo(lx + lw * 0.34, ly - lh);
  g.lineTo(lx - lw * 0.34, ly - lh);
  g.closePath();
  g.fillStyle = "#efe8dc";
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = "#b8362a";
  for (let k = 0; k < 3; k++) g.fillRect(lx - lw, ly - lh * (0.18 + k * 0.3), lw * 2, lh * 0.12);
  g.restore();
  g.fillStyle = "#2a2520";
  g.fillRect(lx - lw * 0.42, ly - lh - h * 0.012, lw * 0.84, h * 0.012);
  g.fillStyle = "#ffe2a4";
  g.fillRect(lx - lw * 0.28, ly - lh - h * 0.04, lw * 0.56, h * 0.028);
  g.fillStyle = "#2a2520";
  g.beginPath();
  g.moveTo(lx - lw * 0.38, ly - lh - h * 0.04);
  g.lineTo(lx + lw * 0.38, ly - lh - h * 0.04);
  g.lineTo(lx, ly - lh - h * 0.07);
  g.closePath();
  g.fill();
  // Lichtkegel aufs Meer
  const bx = lx;
  const by = ly - lh - h * 0.026;
  const beam = g.createLinearGradient(bx, by, w, by);
  beam.addColorStop(0, "rgba(255,230,170,0.55)");
  beam.addColorStop(1, "rgba(255,230,170,0)");
  g.fillStyle = beam;
  g.beginPath();
  g.moveTo(bx, by);
  g.lineTo(w, by - h * 0.12);
  g.lineTo(w, by + h * 0.06);
  g.closePath();
  g.fill();
  glow(g, bx, by, w * 0.08, "rgba(255,220,150,A)", 0.7);
  brushwork(g, w, h, r, 1.1);
}

function canyon(g: G, w: number, h: number) {
  const r = rng(113);
  g.fillStyle = vgrad(g, h, [
    [0, "#3b2a55"],
    [0.3, "#b4587a"],
    [0.48, "#f08a4b"],
    [0.56, "#ffd08a"],
  ]);
  g.fillRect(0, 0, w, h);
  glow(g, w * 0.5, h * 0.56, w * 0.5, "rgba(255,190,110,A)", 0.8);
  g.fillStyle = "#ffe0a0";
  g.beginPath();
  g.arc(w * 0.5, h * 0.56, w * 0.09, Math.PI, 0);
  g.fill();
  clouds(g, w, h, r, { n: 5, y: [0.12, 0.36], color: "rgba(255,170,140,A)", alpha: 0.35, size: 0.24 });
  // Tafelberge in Schichten
  const mesa = (y: number, color: string, seed: number, scale: number) => {
    const rr = rng(seed);
    g.beginPath();
    g.moveTo(0, h);
    let x = 0;
    g.lineTo(0, h * y);
    while (x < w) {
      const flat = w * (0.06 + rr() * 0.12) * scale;
      const top = h * (y - (0.04 + rr() * 0.12) * scale);
      const slope = w * (0.015 + rr() * 0.03);
      g.lineTo(x + slope, top);
      g.lineTo(x + slope + flat, top);
      g.lineTo(x + slope * 2 + flat, h * y);
      x += slope * 2 + flat + w * rr() * 0.08;
      g.lineTo(x, h * y);
    }
    g.lineTo(w, h);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  mesa(0.57, "rgba(150,80,90,0.85)", 7, 0.7);
  mesa(0.6, "#9a4b3c", 9, 1);
  mesa(0.64, "#6e3127", 13, 1.2);
  // Wüste und Straße
  g.fillStyle = vgrad(g, h, [
    [0.62, "#c97a4a"],
    [1, "#6a3420"],
  ]);
  g.fillRect(0, h * 0.635, w, h);
  g.beginPath();
  g.moveTo(w * 0.495, h * 0.64);
  g.lineTo(w * 0.505, h * 0.64);
  g.lineTo(w * 0.86, h);
  g.lineTo(w * 0.14, h);
  g.closePath();
  g.fillStyle = "#3a2a2a";
  g.fill();
  g.fillStyle = "#ffd28a";
  for (let k = 0; k < 12; k++) {
    const t0 = Math.pow(k / 12, 1.8);
    const t1 = Math.pow((k + 0.45) / 12, 1.8);
    const y0 = h * (0.64 + t0 * 0.36);
    const y1 = h * (0.64 + t1 * 0.36);
    const w0 = w * (0.002 + t0 * 0.012);
    const w1 = w * (0.002 + t1 * 0.012);
    g.beginPath();
    g.moveTo(w * 0.5 - w0, y0);
    g.lineTo(w * 0.5 + w0, y0);
    g.lineTo(w * 0.5 + w1, y1);
    g.lineTo(w * 0.5 - w1, y1);
    g.closePath();
    g.fill();
  }
  // Kakteen
  const cactus = (x: number, base: number, s: number) => {
    g.fillStyle = "#2a1d1a";
    const tw = w * 0.018 * s;
    g.fillRect(x - tw / 2, base - h * 0.16 * s, tw, h * 0.16 * s);
    g.fillRect(x - tw * 2, base - h * 0.1 * s, tw * 1.5, tw * 0.7);
    g.fillRect(x - tw * 2, base - h * 0.14 * s, tw * 0.7, h * 0.05 * s);
    g.fillRect(x + tw * 0.5, base - h * 0.08 * s, tw * 1.3, tw * 0.7);
    g.fillRect(x + tw * 1.2, base - h * 0.12 * s, tw * 0.7, h * 0.045 * s);
  };
  cactus(w * 0.1, h * 0.95, 1.3);
  cactus(w * 0.88, h * 0.9, 1);
  cactus(w * 0.72, h * 0.75, 0.5);
  brushwork(g, w, h, r, 1);
}

export function paintLandscape(g: G, w: number, h: number, kind: LandscapeKind) {
  ({ coast, alps, aurora, storm, canyon })[kind](g, w, h);
}
