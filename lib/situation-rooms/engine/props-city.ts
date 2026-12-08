import * as THREE from "three";
import { canvasTex, rng } from "./textures";
import { G, M, bake, trackMat, LAYER_SOFT } from "./kit";
import { quality } from "./quality";

/**
 * Die Stadt unter dem Zukunftslabor: Straßenraster mit Alleen, ein Fluss mit Brücken, Parks, Küste
 * mit Windrädern, Hochhäuser mit geschossgenauen Fassaden (Glas, Naturstein, Balkone mit Pflanzen,
 * Terrakotta-Lamellen, Holz, „vertikaler Wald“), Dachgärten, Solardächer, Technikaufbauten,
 * Wahrzeichen (Fernsehturm, Doppeltürme mit Himmelsbrücke, verdrehter Turm, Hochbahn).
 * Bei Nacht leuchten Fenster und Straßen. Alles in wenigen, großen Netzen – eine Handvoll Draw Calls.
 *
 * Koordinaten: Stadtrahmen mit dem Labor im Ursprung, Straßenniveau bei `groundY`; der Rahmen ist
 * gegenüber dem Raum gedreht (`rot`), damit die Straßen nicht parallel zu den Stahlbögen laufen.
 */

const FLOOR = 3.5;
const TILE = 14;

type Kind = "glass" | "stone" | "balcony" | "terracotta" | "timber" | "forest" | "dark" | "brick";
const KINDS: Kind[] = ["glass", "stone", "balcony", "terracotta", "timber", "forest", "dark", "brick"];
const FUTURE_KINDS: Kind[] = ["glass", "stone", "balcony", "terracotta", "timber", "forest", "dark"];
const OLD_KINDS: Kind[] = ["brick", "brick", "brick", "stone", "terracotta", "balcony", "timber"];

// ---------------------------------------------------------------------------
// Texturen
// ---------------------------------------------------------------------------

/** Fassade: 4 × 4 Module à 3,5 m (eine Kachel = 14 m). `night`: nur die erleuchteten Fenster. */
function facadeTex(kind: Kind, night: boolean, size: number) {
  return canvasTex(size, size, (g, w, h) => {
    const r = rng(KINDS.indexOf(kind) * 31 + (night ? 7 : 1));
    const M = w / 4;
    const lit = (x: number, y: number, ww: number, hh: number, p: number) => {
      if (!night) return;
      if (r() > p) return;
      const warm = r() < 0.72;
      g.fillStyle = warm ? `rgba(255,${200 + r() * 40},${130 + r() * 50},${0.55 + r() * 0.45})` : `rgba(${190 + r() * 30},220,255,${0.45 + r() * 0.4})`;
      g.fillRect(x, y, ww, hh);
    };
    g.fillStyle = night ? "#000000" : "#888888";
    g.fillRect(0, 0, w, h);
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4; col++) {
        const x = col * M;
        const y = row * M;
        switch (kind) {
          case "glass": {
            if (!night) {
              const gr = g.createLinearGradient(x, y, x, y + M);
              const b = 0.85 + r() * 0.3;
              gr.addColorStop(0, `rgb(${170 * b},${192 * b},${206 * b})`);
              gr.addColorStop(1, `rgb(${96 * b},${118 * b},${136 * b})`);
              g.fillStyle = gr;
              g.fillRect(x, y, M, M);
              if (r() < 0.25) {
                g.fillStyle = "rgba(235,232,224,0.55)";
                g.fillRect(x, y + M * 0.12, M, M * (0.2 + r() * 0.5));
              }
              g.fillStyle = "#59626a";
              g.fillRect(x, y + M * 0.84, M, M * 0.16);
              g.fillStyle = "#d4d8da";
              g.fillRect(x, y, Math.max(1, M * 0.025), M);
              g.fillRect(x + M * 0.5, y, Math.max(1, M * 0.012), M * 0.84);
              g.fillRect(x, y + M * 0.84, M, Math.max(1, M * 0.02));
            } else lit(x + M * 0.03, y + M * 0.05, M * 0.94, M * 0.76, 0.42);
            break;
          }
          case "dark": {
            if (!night) {
              const b = 0.8 + r() * 0.35;
              g.fillStyle = `rgb(${58 * b},${66 * b},${74 * b})`;
              g.fillRect(x, y, M, M);
              g.fillStyle = "rgba(160,176,190,0.18)";
              g.fillRect(x, y, M, M * 0.35);
              g.fillStyle = "#2a2e32";
              g.fillRect(x, y + M * 0.86, M, M * 0.14);
              g.fillStyle = "#8a9197";
              g.fillRect(x, y, Math.max(1, M * 0.02), M);
            } else lit(x + M * 0.05, y + M * 0.05, M * 0.9, M * 0.78, 0.35);
            break;
          }
          case "stone": {
            if (!night) {
              g.fillStyle = "#e6dfd2";
              g.fillRect(x, y, M, M);
              for (const k of [0, 1]) {
                const wx = x + M * (0.1 + k * 0.48);
                const ww = M * 0.36;
                const wy = y + M * 0.18;
                const wh = M * 0.6;
                g.fillStyle = "#c4b9a7";
                g.fillRect(wx - 3, wy - 3, ww + 6, wh + 8);
                const b = 0.8 + r() * 0.4;
                g.fillStyle = `rgb(${70 * b},${84 * b},${96 * b})`;
                g.fillRect(wx, wy, ww, wh);
                if (r() < 0.4) {
                  g.fillStyle = "rgba(240,236,228,0.8)";
                  g.fillRect(wx, wy, ww, wh * (0.2 + r() * 0.6));
                }
              }
              g.fillStyle = "rgba(150,140,124,0.5)";
              g.fillRect(x, y + M * 0.92, M, M * 0.04);
            } else for (const k of [0, 1]) lit(x + M * (0.1 + k * 0.48), y + M * 0.18, M * 0.36, M * 0.6, 0.45);
            break;
          }
          case "balcony": {
            if (!night) {
              g.fillStyle = "#d9d4cc";
              g.fillRect(x, y, M, M);
              const b = 0.85 + r() * 0.3;
              g.fillStyle = `rgb(${82 * b},${98 * b},${110 * b})`;
              g.fillRect(x + M * 0.06, y + M * 0.08, M * 0.88, M * 0.66);
              // Balkonplatte und Brüstung
              g.fillStyle = "#f4f1ec";
              g.fillRect(x, y + M * 0.74, M, M * 0.12);
              g.fillStyle = "rgba(210,222,228,0.75)";
              g.fillRect(x, y + M * 0.56, M, M * 0.18);
              // Pflanzen
              for (let k = 0; k < 3; k++) {
                if (r() < 0.35) continue;
                g.fillStyle = ["#6d8f52", "#5c7d45", "#86a865"][k];
                g.beginPath();
                g.arc(x + M * (0.2 + k * 0.3 + (r() - 0.5) * 0.1), y + M * 0.62, M * (0.08 + r() * 0.08), 0, Math.PI * 2);
                g.fill();
              }
            } else lit(x + M * 0.06, y + M * 0.08, M * 0.88, M * 0.48, 0.5);
            break;
          }
          case "terracotta": {
            if (!night) {
              g.fillStyle = "#3f474e";
              g.fillRect(x, y, M, M);
              for (let k = 0; k < 4; k++) {
                const b = 0.9 + r() * 0.18;
                g.fillStyle = `rgb(${196 * b},${116 * b},${78 * b})`;
                g.fillRect(x + (k * M) / 4, y, M * 0.09, M);
              }
              g.fillStyle = "#b9693f";
              g.fillRect(x, y + M * 0.86, M, M * 0.14);
            } else lit(x + M * 0.1, y + M * 0.06, M * 0.85, M * 0.76, 0.4);
            break;
          }
          case "timber": {
            if (!night) {
              g.fillStyle = "#b98a5c";
              g.fillRect(x, y, M, M);
              for (let k = 0; k < 10; k++) {
                g.fillStyle = `rgba(${120 + r() * 40},${80 + r() * 20},${50 + r() * 10},0.5)`;
                g.fillRect(x + (k * M) / 10, y, M * 0.035, M);
              }
              const b = 0.85 + r() * 0.3;
              g.fillStyle = `rgb(${80 * b},${92 * b},${100 * b})`;
              g.fillRect(x + M * 0.04, y + M * 0.2, M * 0.92, M * 0.5);
              g.fillStyle = "#8f643f";
              g.fillRect(x, y + M * 0.88, M, M * 0.12);
            } else lit(x + M * 0.04, y + M * 0.2, M * 0.92, M * 0.5, 0.45);
            break;
          }
          case "brick": {
            if (!night) {
              g.fillStyle = "#9a4f37";
              g.fillRect(x, y, M, M);
              // Ziegelverband
              const rows = 18;
              for (let k = 0; k < rows; k++) {
                const yy = y + (k * M) / rows;
                g.fillStyle = "rgba(225,205,185,0.35)";
                g.fillRect(x, yy, M, Math.max(1, M * 0.008));
                for (let j = 0; j < 4; j++) {
                  const xx = x + ((j + (k % 2) * 0.5) * M) / 4;
                  g.fillRect(xx, yy, Math.max(1, M * 0.008), M / rows);
                  if (r() < 0.25) {
                    g.fillStyle = `rgba(${90 + r() * 60},${40 + r() * 20},${30 + r() * 15},0.35)`;
                    g.fillRect(xx + 1, yy + 1, M / 4 - 2, M / rows - 2);
                    g.fillStyle = "rgba(225,205,185,0.35)";
                  }
                }
              }
              // hohe Sprossenfenster mit Sturz und Sims
              const wx = x + M * 0.26;
              const ww = M * 0.48;
              const wy = y + M * 0.16;
              const wh = M * 0.62;
              g.fillStyle = "#7c3b28";
              g.fillRect(wx - M * 0.04, wy - M * 0.06, ww + M * 0.08, M * 0.06);
              g.fillStyle = "#e9e2d6";
              g.fillRect(wx - M * 0.03, wy + wh, ww + M * 0.06, M * 0.04);
              const b = 0.8 + r() * 0.35;
              g.fillStyle = `rgb(${62 * b},${70 * b},${76 * b})`;
              g.fillRect(wx, wy, ww, wh);
              g.fillStyle = "#2b2725";
              for (let k = 1; k < 3; k++) g.fillRect(wx + (k * ww) / 3, wy, Math.max(1, M * 0.012), wh);
              for (let k = 1; k < 4; k++) g.fillRect(wx, wy + (k * wh) / 4, ww, Math.max(1, M * 0.012));
            } else lit(x + M * 0.26, y + M * 0.16, M * 0.48, M * 0.62, 0.4);
            break;
          }
          case "forest": {
            if (!night) {
              g.fillStyle = "#cfcac1";
              g.fillRect(x, y, M, M);
              const b = 0.85 + r() * 0.3;
              g.fillStyle = `rgb(${76 * b},${88 * b},${96 * b})`;
              g.fillRect(x + M * 0.1, y + M * 0.12, M * 0.8, M * 0.56);
              g.fillStyle = "#e9e5de";
              g.fillRect(x, y + M * 0.72, M, M * 0.1);
              for (let k = 0; k < 6; k++) {
                g.fillStyle = ["#5c7d45", "#6d8f52", "#4f6f3c", "#86a865"][k % 4];
                g.beginPath();
                g.arc(x + r() * M, y + M * (0.6 + r() * 0.2), M * (0.07 + r() * 0.1), 0, Math.PI * 2);
                g.fill();
              }
            } else lit(x + M * 0.1, y + M * 0.12, M * 0.8, M * 0.5, 0.4);
            break;
          }
        }
      }
  });
}

/** Dachflächen: Kies mit Wartungswegen, begrüntes Dach, Solarfelder. */
function roofTex(kind: "gravel" | "green" | "solar", size: number) {
  return canvasTex(size, size, (g, w, h) => {
    const r = rng(kind.length * 13);
    if (kind === "solar") {
      g.fillStyle = "#c9c6bf";
      g.fillRect(0, 0, w, h);
      const n = 8;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n * 2; j++) {
          g.fillStyle = `rgb(${38 + r() * 8},${52 + r() * 10},${86 + r() * 14})`;
          g.fillRect((i * w) / n + 3, (j * h) / (n * 2) + 2, w / n - 6, h / (n * 2) - 4);
        }
      return;
    }
    g.fillStyle = kind === "green" ? "#7f9f5f" : "#b3ada3";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = kind === "green" ? `rgba(${60 + r() * 60},${100 + r() * 60},${40 + r() * 30},0.5)` : `rgba(${120 + r() * 60},${115 + r() * 60},${105 + r() * 50},0.5)`;
      g.fillRect(r() * w, r() * h, 3 + r() * 6, 3 + r() * 6);
    }

  });
}

/** Himmel als Kugeltextur (equirektangulär): Verlauf, Wolken, Berge am Horizont, Sterne bei Nacht. */
export function citySkyTexture(kind: "day" | "dusk" | "night") {
  const W = quality().tier === "phone" ? 2048 : 4096;
  return canvasTex(
    W,
    W / 2,
    (g, w, h) => {
      const r = rng(kind === "day" ? 3 : kind === "dusk" ? 5 : 9);
      const hz = h * 0.5;
      const sky = g.createLinearGradient(0, 0, 0, hz);
      if (kind === "day") {
        sky.addColorStop(0, "#6f9bc4");
        sky.addColorStop(0.55, "#a9c5dc");
        sky.addColorStop(0.9, "#dbe6ea");
        sky.addColorStop(1, "#e9eeec");
      } else if (kind === "dusk") {
        sky.addColorStop(0, "#4b5a85");
        sky.addColorStop(0.5, "#a98aa6");
        sky.addColorStop(0.82, "#f0b48a");
        sky.addColorStop(1, "#f7d2a8");
      } else {
        sky.addColorStop(0, "#070b18");
        sky.addColorStop(0.6, "#141d36");
        sky.addColorStop(0.95, "#2a3352");
        sky.addColorStop(1, "#3a3f58");
      }
      g.fillStyle = sky;
      g.fillRect(0, 0, w, hz + 2);
      g.fillStyle = kind === "day" ? "#e4eae8" : kind === "dusk" ? "#e8c3a2" : "#2c3148";
      g.fillRect(0, hz, w, h - hz);
      if (kind === "night") {
        for (let i = 0; i < 1400; i++) {
          g.fillStyle = `rgba(255,255,240,${0.2 + r() * 0.7})`;
          const s = r() < 0.05 ? 2.4 : 1.3;
          g.fillRect(r() * w, r() * hz * 0.9, s, s);
        }
        const mx = w * 0.4;
        const my = h * 0.18;
        const halo = g.createRadialGradient(mx, my, 6, mx, my, 120);
        halo.addColorStop(0, "rgba(255,246,220,0.6)");
        halo.addColorStop(1, "rgba(255,246,220,0)");
        g.fillStyle = halo;
        g.fillRect(mx - 130, my - 130, 260, 260);
        g.fillStyle = "#fff4d8";
        g.beginPath();
        g.arc(mx, my, 22, 0, Math.PI * 2);
        g.fill();
      } else {
        // Wolken: weiche Haufen, unten etwas dunkler, zum Horizont flacher
        const n = kind === "day" ? 70 : 50;
        for (let i = 0; i < n; i++) {
          const cx = r() * w;
          const el = Math.pow(r(), 1.6);
          const cy = hz - 18 - el * hz * 0.75;
          const s = (0.4 + (1 - el) * 0.9) * (w / 4096);
          const parts = 6 + Math.floor(r() * 8);
          for (let k = 0; k < parts; k++) {
            const px0 = cx + (r() - 0.5) * 260 * s;
            const py = cy + (r() - 0.5) * 40 * s;
            const pr = (30 + r() * 60) * s;
            const a0 = 0.55 + r() * 0.3;
            // nahtlos rundum: am Rand auch auf der anderen Seite zeichnen
            for (const px of [px0 - w, px0, px0 + w]) {
              if (px + pr * 1.7 < 0 || px - pr * 1.7 > w) continue;
              const gr = g.createRadialGradient(px, py - pr * 0.3, pr * 0.1, px, py, pr);
              const top = kind === "day" ? "255,255,255" : "255,226,200";
              const bot = kind === "day" ? "214,222,230" : "214,150,140";
              gr.addColorStop(0, `rgba(${top},${a0})`);
              gr.addColorStop(0.6, `rgba(${bot},${0.35})`);
              gr.addColorStop(1, `rgba(${bot},0)`);
              g.fillStyle = gr;
              g.beginPath();
              g.ellipse(px, py, pr * 1.6, pr * 0.8, 0, 0, Math.PI * 2);
              g.fill();
            }
          }
        }
        if (kind === "dusk") {
          const sx = w * 0.62;
          const glowG = g.createRadialGradient(sx, hz - 10, 4, sx, hz - 10, 420);
          glowG.addColorStop(0, "rgba(255,226,170,0.95)");
          glowG.addColorStop(0.2, "rgba(255,190,130,0.5)");
          glowG.addColorStop(1, "rgba(255,170,120,0)");
          g.fillStyle = glowG;
          g.fillRect(sx - 440, hz - 440, 880, 460);
        }
      }
      // Bergketten am Horizont (zwei Lagen, im Dunst)
      const ridge = (base: number, amp: number, col: string, seed: number) => {
        const rr = rng(seed);
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, hz + 2);
        let y = base;
        const ys: number[] = [];
        for (let x = 0; x <= w; x += 8) {
          y += (rr() - 0.5) * amp * 0.25;
          y = Math.max(base - amp, Math.min(base + amp * 0.2, y));
          ys.push(y);
        }
        // Anfang und Ende gleich hoch (nahtlos rundum)
        const drift = ys[ys.length - 1] - ys[0];
        for (let i = 0, x = 0; x <= w; x += 8, i++) {
          const yy = ys[i] - (drift * i) / (ys.length - 1);
          const peak = Math.max(0, Math.sin((x / w) * Math.PI * 7 + seed) * amp * 0.6);
          g.lineTo(x, hz - peak - (base - yy) * 0.6 - 2);
        }
        g.lineTo(w, hz + 2);
        g.closePath();
        g.fill();
      };
      if (kind === "day") {
        ridge(hz - 10, 34, "rgba(150,170,186,0.55)", 11);
        ridge(hz - 4, 18, "rgba(170,186,196,0.6)", 23);
      } else if (kind === "dusk") {
        ridge(hz - 10, 34, "rgba(150,120,150,0.55)", 11);
        ridge(hz - 4, 18, "rgba(190,140,140,0.5)", 23);
      } else {
        ridge(hz - 10, 34, "rgba(20,26,44,0.85)", 11);
        ridge(hz - 4, 18, "rgba(26,32,52,0.9)", 23);
        const glowN = g.createLinearGradient(0, hz - 60, 0, hz + 4);
        glowN.addColorStop(0, "rgba(255,180,120,0)");
        glowN.addColorStop(1, "rgba(255,180,120,0.25)");
        g.fillStyle = glowN;
        g.fillRect(0, hz - 60, w, 64);
      }
    },
    { wrap: false },
  );
}

// ---------------------------------------------------------------------------
// Geometrie-Sammler
// ---------------------------------------------------------------------------

class Batch {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  private quad(p: number[][], n: number[], uvs: number[][]) {
    const b = this.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      this.pos.push(p[i][0], p[i][1], p[i][2]);
      this.nor.push(n[0], n[1], n[2]);
      this.uv.push(uvs[i][0], uvs[i][1]);
    }
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  /**
   * Quader (Unterkante y0, Höhe h) mit Drehung um y. Seiten: u entlang der Wand, v = Höhe über
   * Straßenniveau, je in Kacheln; Deckel/Boden nach (x, z).
   */
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, yaw: number, gY: number, o: { top?: boolean; sides?: boolean; tile?: number } = {}) {
    const tile = o.tile ?? TILE;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const P = (lx: number, ly: number, lz: number) => [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];
    const hw = w / 2;
    const hd = d / 2;
    const y1 = y0 + h;
    const v0 = (y0 - gY) / tile;
    const v1 = (y1 - gY) / tile;
    if (o.sides !== false) {
      const faces: [number, number, number, number, number, number][] = [
        // lx0, lz0, lx1, lz1, nx, nz (lokal)
        [-hw, hd, hw, hd, 0, 1],
        [hw, -hd, -hw, -hd, 0, -1],
        [hw, hd, hw, -hd, 1, 0],
        [-hw, -hd, -hw, hd, -1, 0],
      ];
      for (const [ax, az, bx, bz, nx, nz] of faces) {
        const pa = P(ax, 0, az);
        const pb = P(bx, 0, bz);
        // u: Lage entlang der Wandrichtung in der Welt (läuft über Gebäude hinweg durch)
        const tx = pb[0] - pa[0];
        const tz = pb[2] - pa[2];
        const tl = Math.hypot(tx, tz) || 1;
        const ux = tx / tl;
        const uz = tz / tl;
        const ua = (pa[0] * ux + pa[2] * uz) / tile;
        const ub = ua + tl / tile;
        const wn = [nx * c + nz * s, 0, -nx * s + nz * c];
        this.quad(
          [
            [pa[0], y0, pa[2]],
            [pb[0], y0, pb[2]],
            [pb[0], y1, pb[2]],
            [pa[0], y1, pa[2]],
          ],
          wn,
          [
            [ua, v0],
            [ub, v0],
            [ub, v1],
            [ua, v1],
          ],
        );
      }
    }
    if (o.top !== false) {
      const q = [P(-hw, 0, hd), P(hw, 0, hd), P(hw, 0, -hd), P(-hw, 0, -hd)];
      this.quad(
        q.map((p) => [p[0], y1, p[2]]),
        [0, 1, 0],
        q.map((p) => [p[0] / tile, -p[2] / tile]),
      );
    }
  }
  /** Satteldach (First entlang x oder z) auf Höhe y0, Firsthöhe rise; Giebeldreiecke inklusive. */
  gable(cx: number, y0: number, cz: number, w: number, d: number, rise: number, alongX: boolean, tile = 7) {
    const hw = w / 2;
    const hd = d / 2;
    const P = (a: number, y: number, b: number) => (alongX ? [cx + a, y, cz + b] : [cx + b, y, cz + a]);
    const span = alongX ? hd : hw;
    const len = alongX ? hw : hd;
    const sl = Math.hypot(span, rise);
    for (const s2 of [-1, 1]) {
      const n = alongX ? [0, span / sl, (s2 * rise) / sl] : [(s2 * rise) / sl, span / sl, 0];
      const q = [P(-len, y0, s2 * span), P(len, y0, s2 * span), P(len, y0 + rise, 0), P(-len, y0 + rise, 0)];
      const ordered = (s2 > 0) === alongX ? q : [q[1], q[0], q[3], q[2]];
      this.quad(ordered, n, [
        [0, 0],
        [(2 * len) / tile, 0],
        [(2 * len) / tile, sl / tile],
        [0, sl / tile],
      ]);
    }
    for (const e of [-1, 1]) {
      const b = this.pos.length / 3;
      const pts = [P(e * len, y0, -span), P(e * len, y0, span), P(e * len, y0 + rise, 0)];
      const n = alongX ? [e, 0, 0] : [0, 0, e];
      for (const p of pts) {
        this.pos.push(p[0], p[1], p[2]);
        this.nor.push(n[0], n[1], n[2]);
        this.uv.push(0, 0);
      }
      if ((e > 0) === alongX) this.idx.push(b, b + 2, b + 1);
      else this.idx.push(b, b + 1, b + 2);
    }
  }
  /** Zylinder (rund oder vieleckig), u entlang des Umfangs. */
  cyl(cx: number, y0: number, cz: number, r0: number, r1: number, h: number, seg: number, gY: number, top = true, tile = TILE) {
    const b0 = this.pos.length / 3;
    const v0 = (y0 - gY) / tile;
    const v1 = (y0 + h - gY) / tile;
    const circ = 2 * Math.PI * r0;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const u = ((i / seg) * circ) / tile;
      this.pos.push(cx + ca * r0, y0, cz + sa * r0, cx + ca * r1, y0 + h, cz + sa * r1);
      const slope = (r0 - r1) / h;
      const nl = Math.hypot(1, slope);
      this.nor.push(ca / nl, slope / nl, sa / nl, ca / nl, slope / nl, sa / nl);
      this.uv.push(u, v0, u, v1);
    }
    for (let i = 0; i < seg; i++) {
      const a = b0 + i * 2;
      this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    if (top && r1 > 0.01) {
      const c0 = this.pos.length / 3;
      this.pos.push(cx, y0 + h, cz);
      this.nor.push(0, 1, 0);
      this.uv.push(cx / tile, -cz / tile);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        this.pos.push(cx + Math.cos(a) * r1, y0 + h, cz + Math.sin(a) * r1);
        this.nor.push(0, 1, 0);
        this.uv.push((cx + Math.cos(a) * r1) / tile, -(cz + Math.sin(a) * r1) / tile);
      }
      for (let i = 0; i < seg; i++) this.idx.push(c0, c0 + 2 + i, c0 + 1 + i);
    }
  }
  get empty() {
    return this.idx.length === 0;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// ---------------------------------------------------------------------------
// Stadtplan
// ---------------------------------------------------------------------------

interface Block {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  kind: "build" | "park" | "plaza" | "water";
}

const BX = 92;
const BZ = 76;
const ROAD = 20;
const AVE = 34;
const X0 = -1520;
const X1 = 1150;
const Z0 = -1420;
const Z1 = 420;

/** Fluss: Mittellinie z(x) und halbe Breite im Stadtrahmen. */
const riverZ = (x: number) => -360 + Math.sin(x / 260) * 70 + Math.sin(x / 97) * 14;
const RIVER_W = 46;
/** Küste: nördlich davon Meer. */
const coastZ = (x: number) => -1250 + Math.sin(x / 210) * 46 + Math.sin(x / 77) * 12;

function plan(seed: number, ox = 0) {
  const r = rng(seed);
  const blocks: Block[] = [];
  const xs: number[] = [];
  const zs: number[] = [];
  // Straßenachsen; jede vierte ist eine Allee
  let x = X0;
  let i = 0;
  while (x < X1) {
    xs.push(x);
    x += BX + (i % 4 === 3 ? AVE - ROAD : 0);
    i++;
  }
  let z = Z0;
  i = 0;
  while (z < Z1) {
    zs.push(z);
    z += BZ + (i % 4 === 1 ? AVE - ROAD : 0);
    i++;
  }
  for (let a = 0; a < xs.length; a++) xs[a] += ox;
  for (let a = 0; a < xs.length - 1; a++)
    for (let b = 0; b < zs.length - 1; b++) {
      const bx0 = xs[a] + (a % 4 === 0 ? AVE / 2 : ROAD / 2);
      const bx1 = xs[a + 1] - (a % 4 === 3 ? AVE / 2 : ROAD / 2);
      const bz0 = zs[b] + (b % 4 === 2 ? AVE / 2 : ROAD / 2);
      const bz1 = zs[b + 1] - (b % 4 === 1 ? AVE / 2 : ROAD / 2);
      const cx = (bx0 + bx1) / 2;
      const cz = (bz0 + bz1) / 2;
      if (cz < coastZ(cx) + 30) continue;
      if (Math.abs(cz - riverZ(cx)) < RIVER_W + (bz1 - bz0) / 2 + 4) {
        blocks.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1, kind: "water" });
        continue;
      }
      // großer Stadtpark nördlich des Flusses, kleine Parks verstreut, Platz am Labor
      const bigPark = cx > 120 && cx < 420 && cz > -820 && cz < -600;
      const kind = bigPark || r() < 0.06 ? "park" : r() < 0.03 ? "plaza" : "build";
      blocks.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1, kind });
    }
  return { blocks, xs, zs };
}

/** Stadtplan als Textur: Straßen, Gehwege, Höfe, Parks, Fluss, Küste. `night`: Straßenlicht. */
interface Foot {
  x: number;
  z: number;
  w: number;
  d: number;
  yaw: number;
  h: number;
}

function planTexture(p: ReturnType<typeof plan>, ex: [number, number, number, number], size: number, night: boolean, detail: boolean, shadows: { feet: Foot[]; dx: number; dz: number } | null = null) {
  const [ax0, az0, ax1, az1] = ex;
  return canvasTex(
    size,
    size,
    (g, w, h) => {
      const r = rng(night ? 77 : 33);
      const sx = w / (ax1 - ax0);
      const sz = h / (az1 - az0);
      const X = (x: number) => (x - ax0) * sx;
      const Z = (z: number) => (z - az0) * sz;
      g.fillStyle = night ? "#07080c" : "#6e6c68";
      g.fillRect(0, 0, w, h);
      if (night) {
        // Straßenlaternen als Lichtpunkte entlang der Achsen
        g.fillStyle = "rgba(255,196,120,0.9)";
        for (const x of p.xs) for (let z = az0; z < az1; z += 18) g.fillRect(X(x) - 1.2, Z(z), 2.4, 2.4);
        for (const z of p.zs) for (let x = ax0; x < ax1; x += 18) g.fillRect(X(x), Z(z) - 1.2, 2.4, 2.4);
        g.fillStyle = "rgba(255,170,100,0.25)";
        for (const x of p.xs) g.fillRect(X(x) - 3, 0, 6, h);
        for (const z of p.zs) g.fillRect(0, Z(z) - 3, w, 6);
      } else {
        // Fahrbahnmarkierung
        g.strokeStyle = "rgba(240,236,226,0.55)";
        g.lineWidth = Math.max(1, sx * 0.25);
        g.setLineDash([sx * 3, sx * 5]);
        for (const x of p.xs) {
          g.beginPath();
          g.moveTo(X(x), 0);
          g.lineTo(X(x), h);
          g.stroke();
        }
        for (const z of p.zs) {
          g.beginPath();
          g.moveTo(0, Z(z));
          g.lineTo(w, Z(z));
          g.stroke();
        }
        g.setLineDash([]);
      }
      for (const b of p.blocks) {
        const x0 = X(b.x0);
        const z0 = Z(b.z0);
        const bw = (b.x1 - b.x0) * sx;
        const bh = (b.z1 - b.z0) * sz;
        if (x0 > w || z0 > h || x0 + bw < 0 || z0 + bh < 0) continue;
        if (b.kind === "water") continue;
        if (night) {
          if (b.kind === "park") continue;
          g.fillStyle = "rgba(40,34,28,1)";
          g.fillRect(x0, z0, bw, bh);
          continue;
        }
        // Gehweg
        g.fillStyle = "#bdb7ad";
        g.fillRect(x0, z0, bw, bh);
        const inset = 4 * sx;
        if (b.kind === "park") {
          g.fillStyle = "#86a868";
          g.fillRect(x0 + inset, z0 + inset, bw - 2 * inset, bh - 2 * inset);
          g.strokeStyle = "#ddd3bf";
          g.lineWidth = Math.max(1.5, 2.5 * sx);
          g.beginPath();
          g.moveTo(x0 + inset, z0 + inset);
          g.quadraticCurveTo(x0 + bw * (0.3 + r() * 0.4), z0 + bh * (0.3 + r() * 0.4), x0 + bw - inset, z0 + bh - inset);
          g.moveTo(x0 + bw - inset, z0 + inset);
          g.quadraticCurveTo(x0 + bw * 0.5, z0 + bh * 0.5, x0 + inset, z0 + bh - inset);
          g.stroke();
          if (r() < 0.4) {
            g.fillStyle = "#7fa4b5";
            g.beginPath();
            g.ellipse(x0 + bw * 0.5, z0 + bh * 0.5, bw * 0.16, bh * 0.12, r(), 0, Math.PI * 2);
            g.fill();
          }
        } else if (b.kind === "plaza") {
          g.fillStyle = "#d6cdbd";
          g.fillRect(x0 + inset, z0 + inset, bw - 2 * inset, bh - 2 * inset);
          if (detail) {
            g.strokeStyle = "rgba(160,150,136,0.5)";
            g.lineWidth = 1;
            for (let k = 0; k < bw; k += 3 * sx) {
              g.beginPath();
              g.moveTo(x0 + k, z0);
              g.lineTo(x0 + k, z0 + bh);
              g.stroke();
            }
          }
        } else {
          g.fillStyle = "#cfc9bd";
          g.fillRect(x0 + inset, z0 + inset, bw - 2 * inset, bh - 2 * inset);
          // Höfe begrünt
          g.fillStyle = "#93ad78";
          g.fillRect(x0 + bw * 0.3, z0 + bh * 0.3, bw * 0.4, bh * 0.4);
        }
      }
      // Schlagschatten der Gebäude (für die Mittagssonne berechnet)
      if (!night && shadows) {
        g.fillStyle = "rgba(40,44,60,0.32)";
        for (const f of shadows.feet) {
          const c = Math.cos(f.yaw);
          const s2 = Math.sin(f.yaw);
          const corner = (lx: number, lz: number): [number, number] => [f.x + lx * c + lz * s2, f.z - lx * s2 + lz * c];
          const cs = [corner(-f.w / 2, -f.d / 2), corner(f.w / 2, -f.d / 2), corner(f.w / 2, f.d / 2), corner(-f.w / 2, f.d / 2)];
          const ox = shadows.dx * f.h;
          const oz = shadows.dz * f.h;
          // Hülle aus Grundriss und verschobenem Grundriss
          const pts = [...cs, ...cs.map(([a, b]) => [a + ox, b + oz] as [number, number])];
          const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length;
          const cz = pts.reduce((a, q) => a + q[1], 0) / pts.length;
          pts.sort((a, b2) => Math.atan2(a[1] - cz, a[0] - cx) - Math.atan2(b2[1] - cz, b2[0] - cx));
          // konvexe Hülle (Gift-Wrapping light: sortiert nach Winkel genügt für Prismenschatten)
          g.beginPath();
          pts.forEach(([a, b2], i) => (i ? g.lineTo(X(a), Z(b2)) : g.moveTo(X(a), Z(b2))));
          g.closePath();
          g.fill();
        }
      }
      if (!night && detail) {
        // Zebrastreifen an Kreuzungen
        g.fillStyle = "rgba(242,238,228,0.8)";
        for (const x of p.xs)
          for (const z of p.zs) {
            for (let k = -3; k <= 3; k++) {
              g.fillRect(X(x) + k * 1.6 * sx - 0.4 * sx, Z(z) - 13 * sz, 0.8 * sx, 3 * sz);
              g.fillRect(X(x) - 13 * sx, Z(z) + k * 1.6 * sz - 0.4 * sz, 3 * sx, 0.8 * sz);
            }
          }
      }
      // Fluss und Meer
      g.fillStyle = night ? "#05070d" : "#7c9fb0";
      g.beginPath();
      for (let x = ax0; x <= ax1; x += 6) g.lineTo(X(x), Z(riverZ(x) - RIVER_W));
      for (let x = ax1; x >= ax0; x -= 6) g.lineTo(X(x), Z(riverZ(x) + RIVER_W));
      g.closePath();
      g.fill();
      if (!night) {
        g.strokeStyle = "#a7a196";
        g.lineWidth = Math.max(1.5, 3 * sx);
        for (const sgn of [-1, 1]) {
          g.beginPath();
          for (let x = ax0; x <= ax1; x += 6) g.lineTo(X(x), Z(riverZ(x) + sgn * RIVER_W));
          g.stroke();
        }
      }
      g.fillStyle = night ? "#05070d" : "#7896a6";
      g.beginPath();
      g.moveTo(0, 0);
      for (let x = ax0; x <= ax1; x += 6) g.lineTo(X(x), Z(coastZ(x)));
      g.lineTo(w, 0);
      g.closePath();
      g.fill();
      if (!night) {
        g.strokeStyle = "#e2d6bd";
        g.lineWidth = Math.max(2, 6 * sx);
        g.beginPath();
        for (let x = ax0; x <= ax1; x += 6) g.lineTo(X(x), Z(coastZ(x) + 4));
        g.stroke();
      }
    },
    { wrap: false },
  );
}

// ---------------------------------------------------------------------------
// Stadt
// ---------------------------------------------------------------------------

export interface CityOpts {
  /** Straßenniveau (y) */
  groundY: number;
  /** Drehung des Stadtrahmens gegenüber dem Raum */
  rot: number;
  sunAz: number;
  sunElev: number;
  /** Welt (x, z) → sichtbar vom Raum aus? */
  visible: (x: number, z: number) => boolean;
  seed?: number;
  /** eine Nord-Süd-Straße genau bei dieser x-Lage (Stadtrahmen) – Raster wird verschoben */
  streetX?: number;
  /** Blöcke frei lassen (das eigene Gebäude); Standard: Block ums Labor */
  skip?: (x0: number, z0: number, x1: number, z1: number) => boolean;
  /** eigener Turm unter dem Raum bis zur Straße */
  host?: boolean;
  /** Altbauviertel: Ziegel, Wassertürme, Schornsteine; Hochhäuser nur in der Ferne */
  style?: "future" | "old";
  /** fein gezeichneter Bodenbereich (Stadtrahmen x0, z0, x1, z1) */
  near?: [number, number, number, number];
  /** Feinheit der Texturen (Backen der Fernsicht: 2–4) */
  detail?: number;
  /** echte Sonnenschatten statt gemalter auf dem Stadtplan (Backen) */
  realShadows?: boolean;
  /** nur Blöcke bis zu diesem Abstand */
  radius?: number;
}

export interface FutureCity {
  group: THREE.Group;
  setMood(id: "morgen" | "mittag" | "abend" | "nacht"): void;
}

/**
 * Baut die Stadt. `visible(x, z)` (Weltkoordinaten) blendet Blöcke aus, die man vom Labor aus
 * nie sieht (hinter den Wänden). `rot` dreht den Stadtrahmen.
 */
export function futureCity(o: CityOpts): FutureCity {
  const { groundY, rot, sunAz, sunElev, visible } = o;
  const seed = o.seed ?? 5;
  const old = o.style === "old";
  const q = quality();
  const DT = o.detail ?? 1;
  const fsz = (q.tier === "phone" ? 256 : 512) * DT;
  const r = rng(seed);
  const g = new THREE.Group();
  g.rotation.y = rot;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const toWorld = (x: number, z: number): [number, number] => [x * cr + z * sr, -x * sr + z * cr];

  // Materialien
  const day: Record<Kind, THREE.Texture> = {} as Record<Kind, THREE.Texture>;
  const night: Record<Kind, THREE.Texture> = {} as Record<Kind, THREE.Texture>;
  const facades: Record<Kind, THREE.MeshLambertMaterial> = {} as Record<Kind, THREE.MeshLambertMaterial>;
  for (const k of KINDS) {
    day[k] = facadeTex(k, false, fsz);
    night[k] = facadeTex(k, true, fsz / 2);
    // beim Backen: fotografierte Fassaden (Poly Haven, CC0) statt der gezeichneten
    const photo = (globalThis as { __SR_FACADES?: Partial<Record<Kind, THREE.Texture>> }).__SR_FACADES?.[k];
    const dark = (globalThis as { __SR_FACADES?: Record<string, THREE.Texture> }).__SR_FACADES?.[`n-${k}`];
    if (dark) night[k] = dark;
    facades[k] = trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: photo ?? day[k], emissive: new THREE.Color("#ffffff"), emissiveMap: night[k], emissiveIntensity: 0 }));
    // Nachttextur beim Verlassen des Raums mit freigeben
    trackMat(new THREE.MeshBasicMaterial({ map: night[k] }));
  }
  const roofs = {
    gravel: trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: roofTex("gravel", 256 * DT) })),
    green: trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: roofTex("green", 256 * DT) })),
    solar: trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: roofTex("solar", 256 * DT) })),
  };
  const white = trackMat(new THREE.MeshLambertMaterial({ color: "#efebe4" }));
  const concrete = trackMat(new THREE.MeshLambertMaterial({ color: "#bdb8ae" }));
  const steel = trackMat(new THREE.MeshLambertMaterial({ color: "#8d9499" }));
  const leaf = trackMat(new THREE.MeshLambertMaterial({ color: "#6f9256" }));
  const water = trackMat(new THREE.MeshLambertMaterial({ color: "#7d9fb0" }));
  const redLight = trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff4a3a").multiplyScalar(2.2) }));
  const tileRoof = trackMat(new THREE.MeshLambertMaterial({ color: "#9b5b45" }));

  const batches = new Map<THREE.Material, Batch>();
  const B = (m: THREE.Material) => {
    let b = batches.get(m);
    if (!b) {
      b = new Batch();
      batches.set(m, b);
    }
    return b;
  };
  const snap = (v: number) => Math.round(v / FLOOR) * FLOOR;
  const feet: Foot[] = [];

  let p = plan(seed);
  if (o.streetX !== undefined) {
    const sx = o.streetX;
    const nearest = p.xs.reduce((a, b) => (Math.abs(b - sx) < Math.abs(a - sx) ? b : a), p.xs[0]);
    p = plan(seed, sx - nearest);
  }
  // Innenstadt mit Hochhäusern weiter draußen; rund ums Labor mittelhohe Bebauung (freier Blick)
  const down: [number, number][] = [
    [-260, -860],
    [560, -640],
  ];
  const heightAt = (x: number, z: number) => {
    let hgt = 0;
    for (const [dx, dz] of down) {
      const d = Math.hypot(x - dx, z - dz);
      hgt = Math.max(hgt, Math.exp(-((d / 420) ** 2)));
    }
    return hgt;
  };

  // Gebäude je Block
  const trees: [number, number, number][] = [];
  const lotsOf = (b: Block) => {
    const w = b.x1 - b.x0 - 8;
    const d = b.z1 - b.z0 - 8;
    const lots: { x: number; z: number; w: number; d: number }[] = [];
    const nx = w > 60 && r() < 0.7 ? 2 : 1;
    const nz = d > 50 && r() < 0.6 ? 2 : 1;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const lw = w / nx;
        const ld = d / nz;
        lots.push({ x: b.x0 + 4 + lw * (i + 0.5), z: b.z0 + 4 + ld * (j + 0.5), w: lw - 3, d: ld - 3 });
      }
    return lots;
  };

  const tower = (x: number, z: number, w: number, d: number, hgt: number, kind: Kind) => {
    const podH = snap(10 + r() * 8);
    const fm = facades[kind];
    if (DT > 1) {
      hgt = snap(hgt * (0.55 + r() * 0.75));
      // Rundturm mit Sockel und abgestufter Krone
      if (r() < 0.22) {
        B(facades.stone).box(x, groundY, z, w, podH, d, 0, groundY);
        feet.push({ x, z, w, d, yaw: 0, h: podH });
        roofCap(x, groundY + podH, z, w, d, "green");
        const R = Math.min(w, d) * 0.36;
        B(fm).cyl(x, groundY + podH, z, R, R, hgt - podH, 28, groundY, false);
        B(concrete).cyl(x, groundY + hgt, z, R + 0.6, R + 0.6, 1.2, 28, groundY);
        B(fm).cyl(x, groundY + hgt + 1.2, z, R * 0.7, R * 0.55, FLOOR * 3, 28, groundY, false);
        B(concrete).cyl(x, groundY + hgt + 1.2 + FLOOR * 3, z, R * 0.6, R * 0.2, 4, 28, groundY);
        feet.push({ x, z, w: R * 2, d: R * 2, yaw: 0, h: hgt });
        return;
      }
    }
    B(facades.stone).box(x, groundY, z, w, podH, d, 0, groundY);
    feet.push({ x, z, w, d, yaw: 0, h: podH });
    roofCap(x, groundY + podH, z, w, d, "green");
    const tw = snap(Math.min(w, d) * (0.55 + r() * 0.25));
    const td = snap(tw * (0.8 + r() * 0.4));
    const yaw = r() < 0.15 ? (r() - 0.5) * 0.5 : 0;
    // Absätze nach oben
    let y = groundY + podH;
    let ww = tw;
    let dd = td;
    const steps = 1 + Math.floor(r() * 3);
    const total = hgt - podH;
    feet.push({ x, z, w: tw, d: td, yaw, h: hgt });
    for (let k = 0; k < steps; k++) {
      const seg = snap(total / steps);
      B(fm).box(x, y, z, ww, seg, dd, yaw, groundY);
      y += seg;
      if (k < steps - 1) roofCap(x, y, z, ww, dd, r() < 0.5 ? "green" : "gravel", yaw, true);
      ww = snap(ww * 0.82);
      dd = snap(dd * 0.82);
    }
    // Krone
    const crown = r();
    if (crown < 0.3) {
      B(steel).box(x, y, z, ww * 0.9, FLOOR * 2, dd * 0.9, yaw, groundY, { tile: 7 });
      B(steel).cyl(x, y + FLOOR * 2, z, 0.8, 0.15, 26 + r() * 30, 8, groundY);
      B(redLight).cyl(x, y + FLOOR * 2 + 52, z, 0.6, 0.6, 0.8, 6, groundY);
    } else if (crown < 0.6) {
      roofCap(x, y, z, ww, dd, "green", yaw, true);
      for (let k = 0; k < 4; k++) trees.push([x + (r() - 0.5) * ww * 0.6, y + 1, z + (r() - 0.5) * dd * 0.6]);
    } else {
      roofCap(x, y, z, ww, dd, "solar", yaw, true);
    }
  };

  const roofCap = (x: number, y: number, z: number, w: number, d: number, kind: "gravel" | "green" | "solar", yaw = 0, details = false) => {
    B(concrete).box(x, y, z, w + 0.6, 1.1, d + 0.6, yaw, groundY, { tile: 7 });
    B(roofs[kind]).box(x, y + 0.2, z, w - 0.4, 0.92, d - 0.4, yaw, groundY, { sides: false, tile: 14 });
    if (details && kind !== "solar") {
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) B(concrete).box(x + (r() - 0.5) * w * 0.5, y + 1.1, z + (r() - 0.5) * d * 0.5, 3 + r() * 5, 2 + r() * 3, 3 + r() * 5, yaw, groundY, { tile: 7 });
    }
  };

  const midrise = (x: number, z: number, w: number, d: number, hgt: number, kind: Kind) => {
    // beim Backen: ein Drittel Altbau (Ziegel, Steildach) zwischen den Neubauten
    if (DT > 1 && !old && hgt < 30 && r() < 0.35) {
      const k2: Kind = r() < 0.6 ? "brick" : "stone";
      B(facades[k2]).box(x, groundY, z, w, hgt, d, 0, groundY);
      feet.push({ x, z, w, d, yaw: 0, h: hgt + 4 });
      const ridgeAlongX = w > d;
      const rw = ridgeAlongX ? w : d;
      const rd = ridgeAlongX ? d : w;
      B(tileRoof).gable(x, groundY + hgt, z, w + 0.6, d + 0.6, Math.tan(0.62) * (rd / 2), ridgeAlongX);
      void rw;
      if (r() < 0.6) B(facades.brick).box(x + (r() - 0.5) * w * 0.4, groundY + hgt, z + (r() - 0.5) * d * 0.3, 1.0, Math.tan(0.62) * rd * 0.5 + 1.4, 1.0, 0, groundY, { tile: 7 });
      return;
    }
    B(facades[kind]).box(x, groundY, z, w, hgt, d, 0, groundY);
    feet.push({ x, z, w, d, yaw: 0, h: hgt });
    const roof = r();
    roofCap(x, groundY + hgt, z, w, d, roof < 0.45 ? "green" : roof < 0.75 ? "solar" : "gravel", 0, true);
    if (roof < 0.45) for (let k = 0; k < 3; k++) trees.push([x + (r() - 0.5) * w * 0.6, groundY + hgt + 1.1, z + (r() - 0.5) * d * 0.6]);
    if (old) {
      const top = groundY + hgt + 1.1;
      if (r() < 0.14) {
        // Wasserturm auf Stelzen
        const tx = x + (r() - 0.5) * w * 0.4;
        const tz = z + (r() - 0.5) * d * 0.4;
        for (const [lx, lz] of [
          [-1.6, -1.6],
          [1.6, -1.6],
          [-1.6, 1.6],
          [1.6, 1.6],
        ]) B(steel).box(tx + lx, top, tz + lz, 0.3, 5, 0.3, 0, groundY, { tile: 7 });
        B(facades.timber).cyl(tx, top + 5, tz, 2.6, 2.6, 5.5, 14, groundY, false);
        B(concrete).cyl(tx, top + 10.5, tz, 2.9, 0.2, 2.4, 14, groundY);
      } else if (r() < 0.08) {
        B(facades.brick).cyl(x + w * 0.3, top, z, 1.4, 1.0, 16 + r() * 10, 10, groundY);
      }
    }
  };

  for (const b of p.blocks) {
    const cx = (b.x0 + b.x1) / 2;
    const cz = (b.z0 + b.z1) / 2;
    const [wx, wz] = toWorld(cx, cz);
    if (!visible(wx, wz)) continue;
    // Platz für den eigenen Turm
    if (o.skip ? o.skip(b.x0, b.z0, b.x1, b.z1) : Math.abs(cx) < 70 && Math.abs(cz) < 60) continue;
    if (o.radius && Math.hypot(cx, cz) > o.radius) continue;
    if (b.kind === "water") continue;
    if (b.kind === "park" || b.kind === "plaza") {
      const n = b.kind === "park" ? 26 : 6;
      for (let k = 0; k < n; k++) trees.push([b.x0 + 6 + r() * (b.x1 - b.x0 - 12), groundY, b.z0 + 6 + r() * (b.z1 - b.z0 - 12)]);
      continue;
    }
    const dist = Math.hypot(cx, cz);
    const hf = heightAt(cx, cz);
    // Straßenbäume am Blockrand
    for (let k = 0; k < 6; k++) {
      const side = k % 4;
      const t = r();
      const tx = side < 2 ? b.x0 + t * (b.x1 - b.x0) : side === 2 ? b.x0 - 3 : b.x1 + 3;
      const tz = side >= 2 ? b.z0 + t * (b.z1 - b.z0) : side === 0 ? b.z0 - 3 : b.z1 + 3;
      trees.push([tx, groundY, tz]);
    }
    for (const lot of lotsOf(b)) {
      const roll = r();
      const pool = old ? OLD_KINDS : FUTURE_KINDS;
      const kind = pool[Math.floor(r() * pool.length)];
      const w = snap(lot.w);
      const d = snap(lot.d);
      if (w < 7 || d < 7) continue;
      if (hf > 0.25 && dist > (old ? 700 : 420) && roll < 0.3 + hf * 0.4) {
        const hgt = snap(60 + hf * (120 + r() * 200));
        tower(lot.x, lot.z, w, d, hgt, kind === "forest" || kind === "timber" ? kind : r() < 0.5 ? "glass" : r() < 0.5 ? "dark" : kind);
      } else {
        const near = dist < 260 ? 0.6 : 1;
        const hgt = old && dist < 700 ? snap(11 + r() * 14) : snap(dist > 1000 ? 8 + r() * 14 : (12 + r() * (18 + hf * 50)) * near);
        midrise(lot.x, lot.z, w, d, hgt, kind);
      }
    }
  }

  // Wahrzeichen
  const lm = (x: number, z: number) => {
    const [wx, wz] = toWorld(x, z);
    return visible(wx, wz);
  };
  // Fernsehturm
  const tvx = -560;
  const tvz = -560;
  if (lm(tvx, tvz)) {
    feet.push({ x: tvx, z: tvz, w: 8, d: 8, yaw: 0, h: 280 });
    B(concrete).cyl(tvx, groundY, tvz, 7, 3.2, 230, 24, groundY, false);
    B(white).cyl(tvx, groundY + 205, tvz, 9, 13, 8, 32, groundY);
    B(facades.dark).cyl(tvx, groundY + 213, tvz, 13, 13, 9, 32, groundY);
    B(white).cyl(tvx, groundY + 222, tvz, 13, 8, 6, 32, groundY);
    B(steel).cyl(tvx, groundY + 228, tvz, 1.4, 0.3, 60, 8, groundY);
    B(redLight).cyl(tvx, groundY + 287, tvz, 0.8, 0.8, 1, 6, groundY);
  }
  // Doppeltürme mit Himmelsbrücke
  if (lm(180, -760)) {
    for (const dx of [-24, 24]) {
      feet.push({ x: 180 + dx, z: -760, w: 28, d: 28, yaw: 0, h: 280 });
      B(facades.glass).box(180 + dx, groundY, -760, 28, 280, 28, 0, groundY);
      roofCap(180 + dx, groundY + 280, -760, 28, 28, "green", 0, true);
    }
    B(facades.dark).box(180, groundY + 168, -760, 20, 10.5, 12, 0, groundY);
  }
  // Verdrehter Turm aus gedrehten Scheiben
  if (lm(-330, -1000)) {
    const n = 72;
    feet.push({ x: -330, z: -1000, w: 34, d: 34, yaw: 0.8, h: n * FLOOR });
    for (let k = 0; k < n; k++) B(k % 6 === 5 ? facades.forest : facades.glass).box(-330, groundY + k * FLOOR, -1000, 34, FLOOR, 34, k * 0.022, groundY);
    roofCap(-330, groundY + n * FLOOR, -1000, 34, 34, "green", n * 0.022, true);
  }
  // Holz-Hochhaus mit Gärten
  if (lm(-80, -620)) {
    B(facades.timber).box(-80, groundY, -620, 30, 154, 30, 0.2, groundY);
    feet.push({ x: -80, z: -620, w: 30, d: 30, yaw: 0.2, h: 154 });
    roofCap(-80, groundY + 154, -620, 30, 30, "green", 0.2, true);
  }

  // Hochbahn (Magnetschwebebahn) quer durch die Stadt
  const rail: [number, number][] = [];
  for (let x = X0 + 40; x < X1 - 40; x += 40) rail.push([x, -180 + Math.sin(x / 330) * 120]);
  for (let k = 0; k < rail.length - 1; k++) {
    const [x0, z0] = rail[k];
    const [x1, z1] = rail[k + 1];
    const [wx, wz] = toWorld(x0, z0);
    if (!visible(wx, wz)) continue;
    const yaw = Math.atan2(-(z1 - z0), x1 - x0);
    B(white).box((x0 + x1) / 2, groundY + 24, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) + 0.5, 2.2, 7, yaw, groundY, { tile: 7 });
    B(concrete).cyl(x0, groundY, z0, 1.6, 1.4, 24, 10, groundY, false);
  }
  // Zug darauf
  {
    const k = Math.floor(rail.length * 0.55);
    const [x0, z0] = rail[k];
    const [x1, z1] = rail[k + 1];
    const yaw = Math.atan2(-(z1 - z0), x1 - x0);
    B(white).box((x0 + x1) / 2, groundY + 26.2, (z0 + z1) / 2, 34, 4, 4.2, yaw, groundY, { tile: 7 });
    B(facades.dark).box((x0 + x1) / 2, groundY + 27.4, (z0 + z1) / 2, 32, 1.4, 4.3, yaw, groundY, { tile: 7 });
  }

  // Brücken über den Fluss (an den Nord-Süd-Straßen)
  for (const x of p.xs) {
    const zc = riverZ(x);
    const [wx, wz] = toWorld(x, zc);
    if (!visible(wx, wz)) continue;
    B(concrete).box(x, groundY - 0.4, zc, 16, 1.6, RIVER_W * 2 + 24, 0, groundY, { tile: 7 });
    for (const s of [-1, 1]) B(white).box(x + s * 7.6, groundY + 1.2, zc, 0.6, 1.1, RIVER_W * 2 + 24, 0, groundY, { tile: 7 });
  }

  // Eigener Turm unter dem Labor (Fassade bis zur Straße)
  if (o.host !== false) B(facades.glass).box(0, groundY, 0, 17, -groundY - 0.3, 13, -rot, groundY, { top: false });

  // Bäume (instanziert): Stamm und eine Krone aus vier Ballen in zwei Grüntönen
  const treeGeo = new THREE.IcosahedronGeometry(1, DT > 1 ? 2 : 1);
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1, 6);
  const leafDark = trackMat(new THREE.MeshLambertMaterial({ color: "#5b7a47" }));
  const bark = trackMat(new THREE.MeshLambertMaterial({ color: "#6b5444" }));
  const tmA = new THREE.InstancedMesh(treeGeo, leaf, trees.length * 2);
  const tmB = new THREE.InstancedMesh(treeGeo, leafDark, trees.length * 2);
  const tm2 = new THREE.InstancedMesh(trunkGeo, bark, trees.length);
  const mtx = new THREE.Matrix4();
  const qn = new THREE.Quaternion();
  const eul = new THREE.Euler();
  let nA = 0;
  let nB = 0;
  trees.forEach(([x, y, z], k) => {
    const onGround = y <= groundY + 0.5;
    const s = (onGround ? 2.0 : 1.3) + r() * (onGround ? 2.0 : 1.0);
    const th = onGround ? 2.4 + r() * 1.2 : 0.9;
    mtx.compose(new THREE.Vector3(x, y + th / 2, z), qn.identity(), new THREE.Vector3(1 + s * 0.15, th + s * 0.4, 1 + s * 0.15));
    tm2.setMatrixAt(k, mtx);
    const cy = y + th + s * 0.72;
    const blobs: [number, number, number, number][] = [[0, 0, 0, s]];
    for (let j = 0; j < 3; j++) {
      const a2 = (j / 3) * Math.PI * 2 + r() * 1.5;
      blobs.push([Math.cos(a2) * s * 0.62, (r() - 0.2) * s * 0.45, Math.sin(a2) * s * 0.62, s * (0.55 + r() * 0.2)]);
    }
    blobs.forEach(([dx, dy, dz, rr], j) => {
      mtx.compose(new THREE.Vector3(x + dx, cy + dy, z + dz), qn.setFromEuler(eul.set(r() * 3, r() * 3, 0)), new THREE.Vector3(rr, rr * (0.8 + r() * 0.2), rr));
      if ((j + k) % 2) tmB.setMatrixAt(nB++, mtx);
      else tmA.setMatrixAt(nA++, mtx);
    });
    void k;
  });
  tmA.count = nA;
  tmB.count = nB;
  for (const m of [tmA, tmB, tm2]) {
    m.instanceMatrix.needsUpdate = true;
    m.castShadow = DT > 1;
    m.receiveShadow = DT > 1;
    m.userData.noPick = true;
    m.raycast = () => undefined;
    g.add(m);
  }

  // Verkehr: Autos und Busse auf den Fahrspuren (instanziert, bunte Lacke)
  {
    const cars: [number, number, number, number][] = [];
    const lane = (x0: number, z0: number, x1: number, z1: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.floor(len / 34);
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      for (let k = 0; k < n; k++) {
        if (r() < 0.45) continue;
        const t = (k + r() * 0.6) / n;
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        if (Math.abs(z - riverZ(x)) < RIVER_W && Math.abs(x1 - x0) > 1) continue;
        if (z < coastZ(x) + 20) continue;
        const [wx, wz] = toWorld(x, z);
        if (!visible(wx, wz) || Math.hypot(wx, wz) > 1300) continue;
        cars.push([x, z, yaw, r()]);
      }
    };
    for (const x of p.xs) {
      lane(x - 3.2, Z0, x - 3.2, Z1);
      lane(x + 3.2, Z1, x + 3.2, Z0);
    }
    for (const z of p.zs) {
      lane(X0, z + 3.2, X1, z + 3.2);
      lane(X1, z - 3.2, X0, z - 3.2);
    }
    const carGeo = new THREE.BoxGeometry(1.9, 1.5, 4.5);
    carGeo.translate(0, 0.75, 0);
    const carMat = trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff" }));
    const cm = new THREE.InstancedMesh(carGeo, carMat, cars.length);
    const palette = ["#f4f1ea", "#2b2e33", "#8a9198", "#b8352b", "#2f4f7a", "#d9a441", "#F26A21", "#e9e4da", "#4a5a52"];
    const col = new THREE.Color();
    const m4 = new THREE.Matrix4();
    const q4 = new THREE.Quaternion();
    cars.forEach(([x, z, yaw, v], k) => {
      const bus = v > 0.93;
      m4.compose(new THREE.Vector3(x, groundY, z), q4.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(bus ? 1.3 : 1, bus ? 2.0 : 1, bus ? 2.6 : 1));
      cm.setMatrixAt(k, m4);
      cm.setColorAt(k, col.set(bus ? "#F26A21" : palette[Math.floor(v * 97) % palette.length]));
    });
    cm.instanceMatrix.needsUpdate = true;
    if (cm.instanceColor) cm.instanceColor.needsUpdate = true;
    cm.castShadow = false;
    cm.userData.noPick = true;
    cm.raycast = () => undefined;
    g.add(cm);
  }

  // Windräder vor der Küste
  const turbines = new THREE.Group();
  for (let k = 0; k < 14; k++) {
    const x = -1300 + k * 170 + (r() - 0.5) * 60;
    const z = coastZ(x) - 160 - r() * 260;
    const [wx, wz] = toWorld(x, z);
    if (!visible(wx, wz)) continue;
    const t = new THREE.Group();
    t.position.set(x, groundY - 1, z);
    t.rotation.y = r() * 0.6 - 0.3;
    M(G.cyl(1.2, 2.4, 110, 10), white, [0, 55, 0], undefined, t, { noShadow: true });
    M(G.box(4, 4, 9), white, [0, 111, 0], undefined, t, { noShadow: true });
    const a0 = r() * Math.PI;
    for (let bl = 0; bl < 3; bl++) {
      const blade = M(G.box(1.8, 58, 0.6), white, [0, 0, 0], undefined, t, { noShadow: true });
      const a = a0 + (bl * Math.PI * 2) / 3;
      blade.position.set(Math.sin(a) * 29, 111 + Math.cos(a) * 29, 4.8);
      blade.rotation.z = -a;
    }
    turbines.add(t);
  }
  bake(turbines);
  turbines.traverse((o) => {
    o.userData.noPick = true;
    (o as THREE.Mesh).raycast = () => undefined;
  });
  g.add(turbines);

  // Netze aus den Sammlern
  const heavy: THREE.Mesh[] = [];
  batches.forEach((b, m) => {
    if (b.empty) return;
    const mesh = new THREE.Mesh(b.geometry(), m);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.noPick = true;
    mesh.raycast = () => undefined;
    if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial) mesh.layers.set(LAYER_SOFT);
    g.add(mesh);
    heavy.push(mesh);
  });

  // Boden: Stadtplan grob (ganze Stadt) und fein (rund um den Turm), Meer bis zum Horizont
  // Sonnenrichtung (Welt) → Schattenversatz je Meter Höhe im Stadtrahmen
  const sunW = new THREE.Vector3(Math.cos(sunAz) * Math.cos(sunElev), Math.sin(sunElev), Math.sin(sunAz) * Math.cos(sunElev));
  const k0 = -1 / Math.tan(sunElev);
  const swx = (sunW.x / Math.hypot(sunW.x, sunW.z)) * k0;
  const swz = (sunW.z / Math.hypot(sunW.x, sunW.z)) * k0;
  // Welt → Stadtrahmen (inverse Drehung)
  const shadow = o.realShadows ? null : { feet, dx: swx * cr - swz * sr, dz: swx * sr + swz * cr };
  const exFar: [number, number, number, number] = [X0 - 200, Z0 - 300, X1 + 200, Z1 + 200];
  const big = (q.tier === "phone" ? 2048 : 4096) * DT;
  const farDay = planTexture(p, exFar, big / (q.tex || 1), false, false, shadow);

  const exNear: [number, number, number, number] = o.near ?? [-420, -560, 300, 160];
  const nearDay = planTexture(p, exNear, (2048 * DT) / (q.tex || 1), false, true, shadow);

  // Straßenlicht bei Nacht: erst beim ersten Abend/Nacht zeichnen
  const groundMat = trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: farDay, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0 }));
  const nearMat = trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: nearDay, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const ensureNight = () => {
    if (groundMat.emissiveMap) return;
    groundMat.emissiveMap = planTexture(p, exFar, big / 2 / (q.tex || 1), true, false);
    nearMat.emissiveMap = planTexture(p, exNear, (1024 * DT) / (q.tex || 1), true, true);
    trackMat(new THREE.MeshBasicMaterial({ map: groundMat.emissiveMap }));
    trackMat(new THREE.MeshBasicMaterial({ map: nearMat.emissiveMap }));
    groundMat.needsUpdate = true;
    nearMat.needsUpdate = true;
  };
  const plane = (ex: [number, number, number, number], m: THREE.Material, y: number) => {
    const geo = new THREE.PlaneGeometry(ex[2] - ex[0], ex[3] - ex[1]);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set((ex[0] + ex[2]) / 2, y, (ex[1] + ex[3]) / 2);
    mesh.receiveShadow = false;
    mesh.userData.noPick = true;
    mesh.raycast = () => undefined;
    g.add(mesh);
    return mesh;
  };
  plane(exFar, groundMat, groundY - 0.05);
  plane(exNear, nearMat, groundY);
  // Meer im Norden bis zum Horizont, Land ringsum
  plane([-4000, -4200, 4000, Z0 - 300], water, groundY - 0.6);
  const land = trackMat(new THREE.MeshLambertMaterial({ color: "#a7aa98" }));
  for (const ex of [
    [-4000, Z0 - 300, X0 - 200, 4000],
    [X1 + 200, Z0 - 300, 4000, 4000],
    [X0 - 200, Z1 + 200, X1 + 200, 4000],
  ] as [number, number, number, number][])
    plane(ex, land, groundY - 0.8);
  const setMood: FutureCity["setMood"] = (id) => {
    const glowI = id === "nacht" ? 1.15 : id === "abend" ? 0.3 : 0;
    for (const k of KINDS) facades[k].emissiveIntensity = glowI;
    if (id === "nacht" || id === "abend") ensureNight();
    groundMat.emissiveIntensity = id === "nacht" ? 1.2 : id === "abend" ? 0.2 : 0;
    nearMat.emissiveIntensity = groundMat.emissiveIntensity;
  };
  return { group: g, setMood };
}
