import * as THREE from "three";
import { B, C, G, M, RB, group, mat, glow, rod, type V3 } from "./kit";
import { canvasTex, rng, pencil, wrapLines, SANS, HAND, INK, ORANGE } from "./textures";

/**
 * Requisiten der Ideenwerkstatt (F – Mein erstes Business): Neonschrift, Ärgernis-Wand,
 * zerlegter Wasserkocher auf der Schneidematte, Was-wäre-wenn-Würfel, Materialbibliothek,
 * Paletten-Sofa, Marktstand aus Obstkisten, Kreidetafeln, Lasercutter, Lastenrad, Pakete.
 * Ursprung unten mittig, Vorderseite nach +z; Wandobjekte stehen in der XY-Ebene.
 */
type Mat = THREE.Material;
type T = (de: string, en: string) => string;

// ---------------------------------------------------------------------------
// Neon und Tafeln
// ---------------------------------------------------------------------------

/** Neonschrift auf Abstandshaltern (Leuchtröhre als gezeichnete Linie, Lichthof weich). */
export function neonSign(text: string, w: number, o: { color: string; mount: Mat; hdr?: number }) {
  const g = group();
  const px = 2400;
  const ph = 560;
  const h = (w * ph) / px;
  const draw = (core: boolean) =>
    canvasTex(
      px,
      ph,
      (c, cw, ch) => {
        c.clearRect(0, 0, cw, ch);
        c.font = `700 300px ${HAND}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineJoin = "round";
        c.lineCap = "round";
        if (!core) {
          c.shadowColor = o.color;
          c.shadowBlur = 60;
          c.strokeStyle = o.color;
          c.globalAlpha = 0.55;
          c.lineWidth = 34;
          c.strokeText(text, cw / 2, ch / 2 + 10);
          c.shadowBlur = 0;
          c.globalAlpha = 1;
        }
        c.strokeStyle = core ? "#fff3e6" : o.color;
        c.lineWidth = core ? 9 : 18;
        c.strokeText(text, cw / 2, ch / 2 + 10);
      },
      { wrap: false },
    );
  const halo = glow("#ffffff", { map: draw(false), transparent: true, hdr: (o.hdr ?? 1.5) * 0.8 });
  (halo as THREE.MeshBasicMaterial).depthWrite = false;
  const core = glow("#ffffff", { map: draw(true), transparent: true, hdr: o.hdr ?? 1.5 });
  (core as THREE.MeshBasicMaterial).depthWrite = false;
  M(G.plane(w, h), halo, [0, h / 2, 0.02], undefined, g, { soft: true, noShadow: true });
  M(G.plane(w, h), core, [0, h / 2, 0.075], undefined, g, { soft: true, noShadow: true });
  // vier Abstandshalter
  for (const [x, y] of [
    [-w * 0.46, h * 0.12],
    [w * 0.46, h * 0.12],
    [-w * 0.46, h * 0.88],
    [w * 0.46, h * 0.88],
  ])
    M(G.cyl(0.012, 0.012, 0.06, 10), o.mount, [x, y, 0.03], [Math.PI / 2, 0, 0], g);
  rod(g, [w * 0.46, h * 0.12, 0.01], [w * 0.5, -0.6, 0.01], 0.005, o.mount, 6);
  return g;
}

/** Kreidetafel mit Schrift: erste Zeile groß (#), „~“ = Kreidestriche. */
export function chalkTex(lines: string[], o: { w?: number; h?: number; seed?: number } = {}) {
  const W = o.w ?? 900;
  const H = o.h ?? 1200;
  return canvasTex(
    W,
    H,
    (g, w, h) => {
      const r = rng(o.seed ?? 3);
      g.fillStyle = "#2c302d";
      g.fillRect(0, 0, w, h);
      // Wischspuren
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(255,255,255,${0.015 + r() * 0.03})`;
        g.beginPath();
        g.ellipse(r() * w, r() * h, 60 + r() * 160, 20 + r() * 50, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      let y = 110;
      for (const raw of lines) {
        const big = raw.startsWith("#");
        const orange = raw.startsWith("!");
        const text = raw.replace(/^[#!]\s*/, "");
        if (text === "~") {
          g.strokeStyle = "rgba(240,236,226,0.5)";
          g.lineWidth = 4;
          pencil(g, 70, y - 14, 70 + 240 + r() * 360, y - 14, r, 2);
          y += 56;
          continue;
        }
        g.font = `${big ? 700 : 600} ${big ? 92 : 58}px ${HAND}`;
        g.fillStyle = orange ? "#F6A160" : big ? "#fbf6ea" : "rgba(246,242,232,0.9)";
        for (const l of wrapLines(g, text, w - 140)) {
          g.fillText(l, 70, y);
          y += big ? 104 : 72;
        }
        if (big) {
          g.strokeStyle = "#F6A160";
          g.lineWidth = 5;
          pencil(g, 70, y - 70, 70 + Math.min(w - 140, g.measureText(text).width), y - 72, r, 2);
          y += 20;
        }
      }
    },
    { wrap: false },
  );
}

/** Ärgernis-Wand: Kork, Polaroids mit Skizzen, Zitate, rote Fäden, Punkte für die Häufigsten. */
export function annoyanceWallTex(t: T) {
  return canvasTex(
    2600,
    1300,
    (g, w, h) => {
      const r = rng(14);
      g.fillStyle = "#c79c6c";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16000; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? "92,56,26" : "238,204,154"},${0.1 + r() * 0.2})`;
        g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3);
      }
      // Titel auf Papierstreifen
      g.save();
      g.translate(70, 60);
      g.rotate(-0.02);
      g.fillStyle = "#fbf8f2";
      g.fillRect(0, 0, 760, 150);
      g.font = `700 108px ${HAND}`;
      g.fillStyle = INK;
      g.fillText(t("Was nervt?", "What bugs you?"), 34, 112);
      g.restore();
      g.font = `500 40px ${HAND}`;
      g.fillStyle = "rgba(28,18,12,0.7)";
      g.fillText(t("gesammelt im Hof · ein Punkt = „nervt mich auch“", "collected in the yard · one dot = “bugs me too”"), 880, 150);

      // Skizzen für die Polaroids
      const ink = (lw = 7) => {
        g.strokeStyle = INK;
        g.lineWidth = lw;
        g.lineCap = "round";
        g.lineJoin = "round";
      };
      const icons: Record<string, (cx: number, cy: number) => void> = {
        cable: (cx, cy) => {
          ink();
          g.beginPath();
          for (let k = 0; k < 90; k++) {
            const a = k * 0.31;
            const rr = 40 + 30 * Math.sin(k * 0.7);
            const x = cx + Math.cos(a) * rr + Math.sin(k * 0.13) * 25;
            const y = cy + Math.sin(a * 1.3) * rr * 0.7;
            if (k) g.lineTo(x, y);
            else g.moveTo(x, y);
          }
          g.stroke();
          g.fillStyle = INK;
          g.fillRect(cx + 70, cy + 40, 26, 18);
        },
        umbrella: (cx, cy) => {
          ink();
          g.beginPath();
          g.arc(cx, cy, 80, Math.PI, 0);
          g.closePath();
          g.stroke();
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx, cy + 80);
          g.arc(cx + 14, cy + 80, 14, Math.PI, 0, true);
          g.stroke();
          g.font = `700 60px ${HAND}`;
          g.fillStyle = ORANGE;
          g.fillText("?", cx + 60, cy + 70);
        },
        keys: (cx, cy) => {
          ink();
          g.beginPath();
          g.arc(cx - 30, cy - 10, 24, 0, Math.PI * 2);
          g.moveTo(cx - 6, cy - 10);
          g.lineTo(cx + 70, cy - 10);
          g.moveTo(cx + 50, cy - 10);
          g.lineTo(cx + 50, cy + 12);
          g.moveTo(cx + 66, cy - 10);
          g.lineTo(cx + 66, cy + 8);
          g.stroke();
          g.font = `700 54px ${HAND}`;
          g.fillStyle = ORANGE;
          g.fillText("??", cx - 40, cy + 80);
        },
        plant: (cx, cy) => {
          ink();
          g.beginPath();
          g.moveTo(cx - 40, cy + 30);
          g.lineTo(cx - 30, cy + 90);
          g.lineTo(cx + 30, cy + 90);
          g.lineTo(cx + 40, cy + 30);
          g.closePath();
          g.moveTo(cx, cy + 30);
          g.quadraticCurveTo(cx + 10, cy - 30, cx + 60, cy - 10);
          g.moveTo(cx, cy + 30);
          g.quadraticCurveTo(cx - 20, cy - 20, cx - 70, cy + 10);
          g.stroke();
        },
        battery: (cx, cy) => {
          ink();
          g.strokeRect(cx - 40, cy - 70, 80, 150);
          g.fillStyle = INK;
          g.fillRect(cx - 16, cy - 84, 32, 14);
          g.fillStyle = "#d9553e";
          g.fillRect(cx - 30, cy + 50, 60, 20);
        },
        lunch: (cx, cy) => {
          ink();
          g.strokeRect(cx - 80, cy - 30, 160, 80);
          g.beginPath();
          g.moveTo(cx - 84, cy - 30);
          g.lineTo(cx + 84, cy - 46);
          g.stroke();
          g.fillStyle = "rgba(120,160,200,0.8)";
          for (let k = 0; k < 4; k++) {
            g.beginPath();
            g.arc(cx - 50 + k * 30, cy + 70 + (k % 2) * 14, 8, 0, Math.PI * 2);
            g.fill();
          }
        },
        bike: (cx, cy) => {
          ink();
          g.beginPath();
          g.arc(cx - 55, cy + 30, 36, 0, Math.PI * 2);
          g.moveTo(cx + 91, cy + 30);
          g.arc(cx + 55, cy + 30, 36, 0, Math.PI * 2);
          g.moveTo(cx - 55, cy + 30);
          g.lineTo(cx - 10, cy - 30);
          g.lineTo(cx + 40, cy - 30);
          g.lineTo(cx + 55, cy + 30);
          g.moveTo(cx - 10, cy - 30);
          g.lineTo(cx + 5, cy + 30);
          g.lineTo(cx + 40, cy - 30);
          g.stroke();
          g.strokeStyle = "#d9553e";
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(cx + 60, cy - 70);
          g.lineTo(cx + 95, cy - 40);
          g.moveTo(cx + 95, cy - 70);
          g.lineTo(cx + 60, cy - 40);
          g.stroke();
        },
        clock: (cx, cy) => {
          ink();
          g.beginPath();
          g.arc(cx, cy + 10, 62, 0, Math.PI * 2);
          g.moveTo(cx, cy + 10);
          g.lineTo(cx, cy - 30);
          g.moveTo(cx, cy + 10);
          g.lineTo(cx + 30, cy + 22);
          g.stroke();
          g.font = `700 40px ${HAND}`;
          g.fillStyle = ORANGE;
          g.fillText("Zzz", cx + 50, cy - 50);
        },
      };
      const photos: { icon: string; cap: string; x: number; y: number; dots: number }[] = [
        { icon: "cable", cap: t("Kabelsalat", "Cable chaos"), x: 120, y: 300, dots: 7 },
        { icon: "umbrella", cap: t("Schirm vergessen", "Forgot the umbrella"), x: 480, y: 330, dots: 2 },
        { icon: "keys", cap: t("Schlüssel weg", "Keys gone"), x: 840, y: 290, dots: 5 },
        { icon: "plant", cap: t("Urlaub = Pflanze tot", "Holiday = dead plant"), x: 1480, y: 300, dots: 3 },
        { icon: "battery", cap: t("Akku leer, unterwegs", "Battery dead, on the go"), x: 1840, y: 320, dots: 6 },
        { icon: "lunch", cap: t("Brotdose läuft aus", "Lunchbox leaks"), x: 2200, y: 300, dots: 4 },
        { icon: "bike", cap: t("Licht schon wieder geklaut", "Bike light stolen again"), x: 1180, y: 760, dots: 5 },
        { icon: "clock", cap: t("Wecker überhört", "Slept through the alarm"), x: 1900, y: 790, dots: 1 },
      ];
      const pinAt = (x: number, y: number, col = "#d9553e") => {
        g.fillStyle = "rgba(0,0,0,0.25)";
        g.beginPath();
        g.arc(x + 4, y + 5, 11, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = col;
        g.beginPath();
        g.arc(x, y, 11, 0, Math.PI * 2);
        g.fill();
      };
      // rote Fäden zuerst (liegen hinter den Bildern nicht – Bilder darüber)
      const centers = photos.map((p) => [p.x + 140, p.y + 20] as [number, number]);
      g.strokeStyle = "rgba(200,40,40,0.85)";
      g.lineWidth = 4;
      for (const [a, b] of [
        [0, 4],
        [4, 5],
        [2, 6],
        [0, 6],
        [3, 7],
      ]) {
        g.beginPath();
        g.moveTo(...centers[a]);
        g.quadraticCurveTo((centers[a][0] + centers[b][0]) / 2, Math.max(centers[a][1], centers[b][1]) + 60, ...centers[b]);
        g.stroke();
      }
      photos.forEach((p, i) => {
        g.save();
        g.translate(p.x + 140, p.y + 170);
        g.rotate((r() - 0.5) * 0.12);
        g.fillStyle = "rgba(40,22,10,0.25)";
        g.fillRect(-132, -152, 280, 330);
        g.fillStyle = "#fbfaf6";
        g.fillRect(-140, -160, 280, 330);
        g.fillStyle = ["#e6ecef", "#efe7dc", "#e9efe6", "#f1e6e6"][i % 4];
        g.fillRect(-120, -140, 240, 220);
        icons[p.icon](0, -40);
        g.font = `600 34px ${HAND}`;
        g.fillStyle = INK;
        const ls = wrapLines(g, p.cap, 250);
        ls.forEach((l, k) => g.fillText(l, -124, 118 + k * 36));
        g.restore();
        pinAt(p.x + 140, p.y + 20);
        // Punkte
        for (let k = 0; k < p.dots; k++) {
          g.fillStyle = ORANGE;
          g.beginPath();
          g.arc(p.x + 30 + k * 34, p.y + 370, 13, 0, Math.PI * 2);
          g.fill();
        }
      });
      // Zitate auf Klebezetteln
      const quotes = [
        t("„Ich trag drei Ladekabel mit mir rum. Keins passt.“", "“I carry three chargers. None fits.”"),
        t("„Ich will nichts Neues kaufen – nur was reparieren.“", "“I don’t want to buy new – just fix things.”"),
        t("„Warum gibt’s das nicht in klein?“", "“Why isn’t there a small version?”"),
        t("„Teilen würde ich’s sofort.“", "“I’d share it straight away.”"),
        t("„Bloß keine App mehr.“", "“Please, no more apps.”"),
        t("„Das fliegt nach einer Woche in die Ecke.“", "“It ends up in a corner after a week.”"),
      ];
      quotes.forEach((q, i) => {
        const x = [130, 470, 2200, 2240, 760, 1480][i];
        const y = [790, 850, 820, 1060, 860, 820][i];
        g.save();
        g.translate(x + 140, y + 110);
        g.rotate((r() - 0.5) * 0.1);
        g.fillStyle = "rgba(40,22,10,0.2)";
        g.fillRect(-134, -104, 280, 220);
        g.fillStyle = i % 3 === 0 ? "#f6a160" : i % 3 === 1 ? "#f9e38a" : "#f4c6c6";
        g.fillRect(-140, -110, 280, 220);
        g.font = `600 33px ${HAND}`;
        g.fillStyle = INK;
        wrapLines(g, q, 240).forEach((l, k) => g.fillText(l, -122, -56 + k * 38));
        g.restore();
      });
      void h;
    },
    { wrap: false },
  );
}

// ---------------------------------------------------------------------------
// Zerlegt-Tisch
// ---------------------------------------------------------------------------

export function cuttingMatTex() {
  return canvasTex(
    1600,
    900,
    (g, w, h) => {
      g.fillStyle = "#3f7d5e";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(235,245,235,0.28)";
      g.lineWidth = 1.5;
      for (let x = 20; x < w; x += 25) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      for (let y = 20; y < h; y += 25) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      g.strokeStyle = "rgba(235,245,235,0.6)";
      g.lineWidth = 3;
      for (let x = 20; x < w; x += 250) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      for (let y = 20; y < h; y += 250) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      g.font = `600 18px ${SANS}`;
      g.fillStyle = "rgba(235,245,235,0.7)";
      for (let i = 0; i < 64; i++) g.fillText(String(i), 24 + i * 25, 15);
      // Teile-Nummern
      g.font = `700 30px ${HAND}`;
      g.fillStyle = "#fbf6ea";
      const n = [
        [120, 360],
        [420, 360],
        [700, 360],
        [980, 360],
        [1260, 360],
        [120, 760],
        [420, 760],
        [700, 760],
        [980, 760],
        [1260, 760],
      ];
      n.forEach(([x, y], i) => g.fillText(`${i + 1}`, x, y));
    },
    { wrap: false },
  );
}

/** Ein Wasserkocher in seinen Teilen, sauber auf der Matte ausgelegt (Mitte, Matte 1,6 × 0,9 m). */
export function knolledKettle(o: { shell: Mat; dark: Mat; metal: Mat; copper: Mat; pcb: Mat; accent: Mat }) {
  const g = group();
  const col = (i: number) => -0.66 + i * 0.28;
  const row = (j: number) => -0.2 + j * 0.42;
  // 1 Gehäuse (auf der Seite liegend, aufgeschnitten)
  const shellG = G.lathe(
    "kettleShell",
    [
      [0.0, 0],
      [0.085, 0],
      [0.095, 0.03],
      [0.09, 0.2],
      [0.07, 0.24],
      [0.0, 0.24],
    ],
    32,
  );
  M(shellG, o.shell, [col(0), 0.096, row(0) - 0.12], [Math.PI / 2, 0, 0], g);
  // 2 Deckel
  C(g, 0.075, 0.08, 0.025, o.shell, col(1), 0, row(0), 28);
  C(g, 0.02, 0.02, 0.03, o.dark, col(1), 0.025, row(0), 12);
  // 3 Griff (Halbbogen)
  M(G.torus(0.09, 0.016, 8, 28, Math.PI), o.dark, [col(2), 0.016, row(0)], [Math.PI / 2, 0, 0], g);
  // 4 Heizspirale
  M(G.torus(0.065, 0.007, 8, 40, Math.PI * 1.85), o.copper, [col(3), 0.008, row(0)], [Math.PI / 2, 0, 0], g);
  M(G.torus(0.045, 0.007, 8, 40, Math.PI * 1.85), o.copper, [col(3), 0.008, row(0)], [Math.PI / 2, 0, 0.4], g);
  // 5 Bodenplatte + Sockel mit Kabel
  C(g, 0.1, 0.1, 0.012, o.metal, col(4), 0, row(0), 32);
  C(g, 0.1, 0.11, 0.035, o.dark, col(4), 0, row(0) + 0.21, 32);
  // 6 Schalter, 7 Thermostat, 8 Platine
  B(g, 0.05, 0.025, 0.03, o.accent, col(0), 0, row(1));
  C(g, 0.022, 0.022, 0.012, o.metal, col(1), 0, row(1), 16);
  B(g, 0.12, 0.006, 0.08, o.pcb, col(2), 0, row(1));
  for (let k = 0; k < 4; k++) B(g, 0.012, 0.01, 0.018, o.dark, col(2) - 0.04 + k * 0.026, 0.006, row(1) - 0.015);
  // 9 Kalkfilter
  RB(g, 0.06, 0.01, 0.05, 0.004, o.shell, col(3), 0, row(1));
  // 10 Kabel aufgerollt, Dichtring
  for (let k = 0; k < 3; k++) M(G.torus(0.06 - k * 0.004, 0.0045, 6, 36), o.dark, [col(4), 0.005 + k * 0.009, row(1)], [Math.PI / 2, 0, 0], g);
  M(G.torus(0.05, 0.005, 6, 32), o.dark, [col(4) + 0.15, 0.005, row(1)], [Math.PI / 2, 0, 0], g);
  // Schrauben in einer Reihe
  for (let k = 0; k < 9; k++) C(g, 0.004, 0.004, 0.018, o.metal, -0.7 + k * 0.03, 0, 0.42, 8);
  return g;
}

/** Was-wäre-wenn-Würfel: sechs Fragen auf einer Atlas-Textur (3 × 2). */
export function ideaDice(t: T, s = 0.2) {
  const words = [t("kleiner?", "smaller?"), t("ohne Strom?", "no power?"), t("für Kinder?", "for kids?"), t("zum Teilen?", "to share?"), t("zum Mieten?", "to rent?"), t("aus Abfall?", "from waste?")];
  const tex = canvasTex(
    1536,
    1024,
    (g, w, h) => {
      for (let i = 0; i < 6; i++) {
        const x = (i % 3) * 512;
        const y = Math.floor(i / 3) * 512;
        g.fillStyle = i % 2 ? "#f6efe2" : "#F26A21";
        g.fillRect(x, y, 512, 512);
        g.strokeStyle = "rgba(28,18,12,0.35)";
        g.lineWidth = 10;
        g.strokeRect(x + 14, y + 14, 484, 484);
        g.font = `700 74px ${HAND}`;
        g.fillStyle = i % 2 ? INK : "#fffaf2";
        g.textAlign = "center";
        const ls = wrapLines(g, words[i], 440);
        ls.forEach((l, k) => g.fillText(l, x + 256, y + 270 - (ls.length - 1) * 42 + k * 84));
        g.textAlign = "start";
      }
      void w;
      void h;
    },
    { wrap: false },
  );
  const geo = G.custom(`dice${s}`, () => {
    const b = new THREE.BoxGeometry(s, s, s);
    const uv = b.attributes.uv as THREE.BufferAttribute;
    for (let f = 0; f < 6; f++) {
      const cx = f % 3;
      const cy = Math.floor(f / 3);
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        uv.setXY(i, (cx + uv.getX(i)) / 3, 1 - (cy + 1 - uv.getY(i)) / 2);
      }
    }
    return b;
  });
  const g = group();
  M(geo, mat("#ffffff", { map: tex }), [0, s / 2, 0], [0.0, 0.5, 0], g);
  return g;
}

// ---------------------------------------------------------------------------
// Materialbibliothek
// ---------------------------------------------------------------------------

function swatchTex(kind: number, seed: number) {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      const r = rng(seed);
      const base = ["#c69a6a", "#7d8c99", "#efe6cf", "#e8e2d8", "#d2b48c", "#b87333", "#c9ccce", "#8a5a3b", "#4a4a4a", "#9fc3d1", "#e4d6bf", "#5b6e4f"][kind % 12];
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      if (kind % 12 === 0 || kind % 12 === 2) {
        for (let i = 0; i < 1400; i++) {
          g.fillStyle = `rgba(${r() < 0.5 ? "80,50,25" : "250,235,210"},${0.15 + r() * 0.25})`;
          g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3);
        }
      } else if (kind % 12 === 3) {
        const cols = ["#F26A21", "#3A6EA5", "#1C120C", "#7bb37b", "#ffffff", "#e7c85a"];
        for (let i = 0; i < 260; i++) {
          g.fillStyle = cols[Math.floor(r() * cols.length)];
          g.beginPath();
          g.arc(r() * w, r() * h, 3 + r() * 9, 0, Math.PI * 2);
          g.fill();
        }
      } else if (kind % 12 === 4) {
        for (let x = 0; x < w; x += 22) {
          g.fillStyle = `rgba(120,90,50,${0.2 + r() * 0.2})`;
          g.fillRect(x, 0, 3, h);
        }
      } else {
        for (let i = 0; i < 500; i++) {
          g.fillStyle = `rgba(255,255,255,${r() * 0.12})`;
          g.fillRect(r() * w, r() * h, 2, 2);
        }
      }
    },
    { wrap: false },
  );
}

/** Regal mit Materialproben (Kork, Filz, Myzel, Recycling-Terrazzo, Bambus, Kupfer …) und Gläsern. */
export function materialLibrary(w: number, h: number, o: { frame: Mat; shelf: Mat; label: Mat }) {
  const g = group();
  const rows = 5;
  const d = 0.42;
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2 + 0.02, d / 2 - 0.02]) B(g, 0.035, h, 0.035, o.frame, x, 0, z);
  const swatches = Array.from({ length: 12 }, (_, k) => mat("#ffffff", { map: swatchTex(k, 40 + k) }));
  const r = rng(77);
  for (let j = 0; j < rows; j++) {
    const y = 0.12 + (j * (h - 0.25)) / (rows - 1);
    B(g, w, 0.025, d, o.shelf, 0, y, 0);
    if (j === rows - 1) {
      // Gläser mit Granulat
      for (let k = 0; k < 7; k++) {
        const x = -w / 2 + 0.2 + k * ((w - 0.4) / 6);
        C(g, 0.06, 0.06, 0.16, mat(["#F26A21", "#e9e2d4", "#5b6e4f", "#3A6EA5", "#b87333", "#1C120C", "#d9c39a"][k]), x, y + 0.025, 0, 18);
        C(g, 0.065, 0.065, 0.03, o.frame, x, y + 0.185, 0, 18);
      }
      continue;
    }
    const n = Math.floor(w / 0.25);
    for (let k = 0; k < n; k++) {
      const x = -w / 2 + 0.15 + k * ((w - 0.3) / (n - 1));
      const s = 0.17 + r() * 0.04;
      const m = swatches[(j * 5 + k * 7) % 12];
      const tile = group(g, [x, y + 0.025, 0.02]);
      tile.rotation.x = -0.18;
      B(tile, s, s, 0.02, m, 0, 0, 0);
      // Schildchen
      B(g, 0.12, 0.03, 0.004, o.label, x, y - 0.035, d / 2 + 0.002);
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Paletten, Kisten, Stand
// ---------------------------------------------------------------------------

/** Europalette 1,2 × 0,8 × 0,144 m, lange Seite entlang x. */
export function pallet(o: { wood: Mat; dark?: Mat }) {
  const g = group();
  const dk = o.dark ?? o.wood;
  for (const z of [-0.35, 0, 0.35]) B(g, 1.2, 0.022, 0.1, o.wood, 0, 0, z);
  for (const x of [-0.545, 0, 0.545]) for (const z of [-0.35, 0, 0.35]) B(g, 0.145, 0.078, 0.1, dk, x, 0.022, z);
  for (const x of [-0.545, 0, 0.545]) B(g, 0.145, 0.022, 0.8, o.wood, x, 0.1, 0);
  for (const z of [-0.3275, -0.165, 0, 0.165, 0.3275]) B(g, 1.2, 0.022, z === 0 ? 0.145 : 0.1, o.wood, 0, 0.122, z);
  return g;
}

/** Sofa aus zwei mal zwei Paletten mit Polstern; Sitzhöhe genau 0,44 m. Vorderseite +z. */
export function palletSofa(o: { wood: Mat; dark: Mat; cushion: Mat; back: Mat; pillow?: Mat }) {
  const g = group();
  for (const x of [-0.6, 0.6])
    for (const k of [0, 1]) {
      const p = pallet({ wood: o.wood, dark: o.dark });
      p.position.set(x, k * 0.144, 0);
      g.add(p);
    }
  for (const x of [-0.6, 0.6]) RB(g, 1.18, 0.152, 0.78, 0.05, o.cushion, x, 0.288, 0.0);
  for (const x of [-0.6, 0.6]) {
    const b = group(g, [x, 0.44, -0.3]);
    b.rotation.x = -0.22;
    RB(b, 1.14, 0.5, 0.16, 0.06, o.back, 0, 0, 0);
  }
  if (o.pillow) {
    const p = group(g, [-1.0, 0.44, -0.12]);
    p.rotation.set(-0.2, 0.3, 0.1);
    RB(p, 0.42, 0.4, 0.13, 0.06, o.pillow, 0, 0, 0);
  }
  return g;
}

/** Obstkiste aus Latten (offen nach oben), 0,5 × 0,3 × 0,3 m. */
export function crate(o: { wood: Mat }, w = 0.5, d = 0.32, h = 0.3) {
  const g = group();
  for (const s of [-1, 1]) {
    B(g, 0.02, h, d, o.wood, s * (w / 2 - 0.01), 0, 0);
    for (const y of [0.02, h * 0.55]) B(g, w, h * 0.3, 0.012, o.wood, 0, y, s * (d / 2 - 0.006));
  }
  for (const x of [-w / 3, 0, w / 3]) B(g, w / 3.4, 0.012, d - 0.02, o.wood, x, 0.0, 0);
  return g;
}

export function stripeTex(a: string, b: string, n = 8) {
  return canvasTex(
    1024,
    512,
    (g, w, h) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? b : a;
        g.fillRect((i * w) / n, 0, w / n + 1, h);
      }
      // Volant mit Bögen
      g.fillStyle = "rgba(0,0,0,0.08)";
      g.fillRect(0, h * 0.84, w, h * 0.16);
    },
    { wrap: false },
  );
}

/**
 * Marktstand aus Obstkisten mit gestreifter Markise, Kreidetafel (Preis/Pitch) und Ware.
 * Breite 2,0 m, Verkaufsseite nach +z. Gibt auch die Tafel zurück (für den Hotspot).
 */
export function marketStall(board: THREE.Texture, o: { wood: Mat; frame: Mat; awning: THREE.Texture; products: THREE.Object3D[]; till: Mat; accent: Mat }) {
  const g = group();
  // Kisten als Theke (2 Lagen à 4)
  for (let k = 0; k < 4; k++)
    for (let l = 0; l < 2; l++) {
      const c = crate({ wood: o.wood }, 0.5, 0.36, 0.42);
      c.position.set(-0.75 + k * 0.5, l * 0.42, 0.05);
      g.add(c);
    }
  B(g, 2.1, 0.04, 0.6, o.wood, 0, 0.84, 0.05);
  // Pfosten und Markise
  for (const x of [-1.0, 1.0]) {
    B(g, 0.05, 2.25, 0.05, o.frame, x, 0, -0.28);
    B(g, 0.04, 1.9, 0.04, o.frame, x, 0.86, 0.32);
  }
  B(g, 2.06, 0.04, 0.04, o.frame, 0, 2.22, -0.28);
  const aw = group(g, [0, 2.24, -0.28]);
  aw.rotation.x = 0.42;
  const awM = mat("#ffffff", { map: o.awning, side: THREE.DoubleSide });
  M(G.plane(2.2, 0.9), awM, [0, 0, 0.45], [-Math.PI / 2, 0, 0], aw);
  // Volant vorn
  M(G.plane(2.2, 0.16), awM, [0, -0.08, 0.9], undefined, aw);
  // Kreidetafel auf der Theke (schräg, zum Kunden)
  const tafel = group(g, [0.55, 0.88, 0.22]);
  tafel.rotation.x = -0.18;
  B(tafel, 0.62, 0.8, 0.025, o.wood, 0, 0, 0);
  M(G.plane(0.56, 0.74), mat("#ffffff", { map: board }), [0, 0.4, 0.014], undefined, tafel, { noShadow: true });
  // Ware
  o.products.forEach((p, i) => {
    p.position.set(-0.85 + i * 0.16, 0.86, 0.1 + (i % 2) * 0.12);
    g.add(p);
  });
  // Kasse (Geldkassette) und Kartenleser
  B(g, 0.3, 0.09, 0.2, o.till, -0.35, 0.86, -0.12);
  B(g, 0.07, 0.025, 0.13, mat("#1C120C"), -0.12, 0.86, -0.1);
  B(g, 0.05, 0.004, 0.035, o.accent, -0.12, 0.886, -0.13);
  return { group: g, board: tafel };
}

/** Kundenstopper (A-Tafel); Vorderseite +z. */
export function aFrame(tex: THREE.Texture, o: { wood: Mat }) {
  const g = group();
  for (const s of [-1, 1]) {
    const p = group(g, [0, 0, s * 0.2]);
    p.rotation.x = s * 0.2;
    B(p, 0.62, 0.95, 0.03, o.wood, 0, 0, 0);
    M(G.plane(0.52, 0.82), mat("#ffffff", { map: tex }), [0, 0.475, s * 0.016], s < 0 ? [0, Math.PI, 0] : undefined, p, { noShadow: true });
  }
  return g;
}

// ---------------------------------------------------------------------------
// Maschinen und Fahrzeuge
// ---------------------------------------------------------------------------

export function laserCutter(o: { body: Mat; dark: Mat; lid: Mat; accent: Mat }) {
  const g = group();
  B(g, 1.0, 0.82, 0.72, o.body, 0, 0, 0);
  B(g, 1.0, 0.04, 0.72, o.dark, 0, 0.82, 0);
  const lid = group(g, [0, 0.86, -0.34]);
  lid.rotation.x = -0.05;
  B(lid, 0.96, 0.16, 0.7, o.dark, 0, 0, 0.35);
  M(G.plane(0.7, 0.5), o.lid, [0, 0.162, 0.37], [-Math.PI / 2, 0, 0], lid, { soft: true, noShadow: true });
  B(g, 0.2, 0.12, 0.02, o.dark, 0.32, 0.6, 0.36);
  C(g, 0.025, 0.025, 0.02, o.accent, 0.38, 0.64, 0.37, 16);
  B(g, 0.8, 0.02, 0.02, o.accent, 0, 0.78, 0.361);
  return g;
}

/** Lastenrad (Long John) mit Holzkasten vorn; Fahrtrichtung +x. */
export function cargoBike(o: { frame: Mat; tyre: Mat; box: Mat; seat: Mat; label?: Mat }) {
  const g = group();
  const wheel = (x: number, rr: number) => {
    M(G.torus(rr, 0.022, 8, 36), o.tyre, [x, rr, 0], undefined, g);
    C(g, 0.03, 0.03, 0.06, o.frame, x, rr - 0.03, 0, 10).rotation.x = Math.PI / 2;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      rod(g, [x, rr, 0], [x + Math.cos(a) * rr * 0.95, rr + Math.sin(a) * rr * 0.95, 0], 0.003, o.frame, 4);
    }
  };
  wheel(-0.75, 0.33);
  wheel(1.15, 0.25);
  rod(g, [-0.75, 0.33, 0], [-0.25, 0.42, 0], 0.02, o.frame);
  rod(g, [-0.25, 0.42, 0], [-0.32, 0.95, 0], 0.02, o.frame);
  rod(g, [-0.32, 0.95, 0], [0.25, 0.9, 0], 0.02, o.frame);
  rod(g, [-0.25, 0.42, 0], [0.25, 0.9, 0], 0.02, o.frame);
  rod(g, [-0.75, 0.33, 0], [-0.32, 0.95, 0], 0.014, o.frame);
  rod(g, [-0.25, 0.42, 0], [1.15, 0.28, 0], 0.024, o.frame);
  rod(g, [0.25, 0.9, 0], [0.3, 1.12, 0], 0.016, o.frame);
  rod(g, [0.3, 1.12, -0.28], [0.3, 1.12, 0.28], 0.013, o.frame);
  rod(g, [0.3, 0.9, 0], [1.15, 0.25, 0], 0.016, o.frame);
  RB(g, 0.24, 0.06, 0.12, 0.02, o.seat, -0.33, 0.97, 0);
  // Holzkasten
  const box = group(g, [0.68, 0.36, 0]);
  B(box, 0.74, 0.03, 0.6, o.box, 0, 0, 0);
  for (const s of [-1, 1]) {
    B(box, 0.74, 0.4, 0.025, o.box, 0, 0.03, s * 0.29);
    B(box, 0.025, 0.4, 0.6, o.box, s * 0.36, 0.03, 0);
  }
  if (o.label) M(G.plane(0.5, 0.18), o.label, [0, 0.24, 0.304], undefined, box, { noShadow: true });
  return g;
}

/** Paketstapel mit Klebeband. */
export function parcels(o: { card: Mat; tape: Mat }, seed = 5) {
  const g = group();
  const r = rng(seed);
  let y = 0;
  for (let k = 0; k < 4; k++) {
    const w = 0.35 + r() * 0.25;
    const d = 0.3 + r() * 0.2;
    const h = 0.18 + r() * 0.16;
    const box = group(g, [(r() - 0.5) * 0.08, y, (r() - 0.5) * 0.08]);
    box.rotation.y = (r() - 0.5) * 0.3;
    B(box, w, h, d, o.card, 0, 0, 0);
    B(box, 0.05, 0.004, d + 0.004, o.tape, 0, h, 0);
    B(box, 0.05, h * 0.5, 0.004, o.tape, 0, h * 0.5, d / 2);
    y += h;
  }
  return g;
}

/** Karton-Prototypen: Lampe, Handyständer, Fahrradlicht-Klotz. */
export function cardboardProtos(o: { card: Mat; dark: Mat; foam: Mat; accent: Mat }) {
  const g = group();
  // Lampe aus Karton
  C(g, 0.06, 0.07, 0.02, o.card, -0.3, 0, 0, 20);
  rod(g, [-0.3, 0.02, 0], [-0.28, 0.3, 0], 0.008, o.dark, 6);
  M(G.cone(0.09, 0.12, 6, ), o.card, [-0.26, 0.33, 0], [0, 0, -0.5], g);
  // Handyständer (gefaltet)
  const st = group(g, [0, 0, 0.02]);
  B(st, 0.12, 0.006, 0.12, o.card, 0, 0, 0);
  const b = group(st, [0, 0, -0.04]);
  b.rotation.x = -0.35;
  B(b, 0.12, 0.16, 0.006, o.card, 0, 0, 0);
  // Schaumstoff-Klotz mit orangem Knopf (Fahrradlicht)
  RB(g, 0.09, 0.05, 0.06, 0.012, o.foam, 0.26, 0, 0);
  C(g, 0.012, 0.012, 0.01, o.accent, 0.26, 0.05, 0, 12);
  return g;
}

/** Whiteboard auf Rollen; Tafel 1,6 × 1,0 m, Vorderseite +z. */
export function rollingBoard(tex: THREE.Texture, o: { frame: Mat; wheel: Mat }) {
  const g = group();
  for (const s of [-1, 1]) {
    B(g, 0.04, 1.9, 0.04, o.frame, s * 0.85, 0.08, 0);
    B(g, 0.05, 0.04, 0.6, o.frame, s * 0.85, 0.06, 0);
    for (const z of [-0.27, 0.27]) C(g, 0.035, 0.035, 0.03, o.wheel, s * 0.85, 0.02, z, 12).rotation.z = Math.PI / 2;
  }
  B(g, 1.74, 1.04, 0.03, o.frame, 0, 0.8, 0);
  M(G.plane(1.66, 0.96), mat("#ffffff", { map: tex }), [0, 1.32, 0.017], undefined, g, { noShadow: true });
  B(g, 1.0, 0.025, 0.07, o.frame, 0, 0.8, 0.05);
  return g;
}

/** Feuerlöscher an der Wand. */
export function extinguisher(o: { red: Mat; dark: Mat }) {
  const g = group();
  C(g, 0.075, 0.075, 0.48, o.red, 0, 0, 0.09, 20);
  M(G.sph(0.075, 18, 10), o.red, [0, 0.48, 0.09], undefined, g, { scale: [1, 0.5, 1] });
  B(g, 0.05, 0.06, 0.04, o.dark, 0, 0.5, 0.09);
  rod(g, [0.03, 0.52, 0.09], [0.09, 0.2, 0.12], 0.008, o.dark, 6);
  B(g, 0.1, 0.06, 0.02, o.dark, 0, 0.36, 0.01);
  return g;
}

/** Schiebetor aus Stahl mit Wellblech; steht in der XY-Ebene, Unterkante 0. */
export function slidingGate(w: number, h: number, o: { frame: Mat; sheet: Mat }) {
  const g = group();
  B(g, w, h, 0.04, o.sheet, 0, 0, 0);
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) B(g, 0.08, h, 0.06, o.frame, x, 0, 0);
  for (const y of [0, h / 2 - 0.04, h - 0.08]) B(g, w, 0.08, 0.06, o.frame, 0, y, 0);
  rod(g, [-w / 2 + 0.1, 0.1, 0.035], [w / 2 - 0.1, h - 0.1, 0.035], 0.02, o.frame, 6);
  return g;
}

export function corrugatedTex(base = "#7d8a8c") {
  return canvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        const gr = g.createLinearGradient(x, 0, x + 16, 0);
        gr.addColorStop(0, "rgba(255,255,255,0.18)");
        gr.addColorStop(0.5, "rgba(0,0,0,0.12)");
        gr.addColorStop(1, "rgba(255,255,255,0.18)");
        g.fillStyle = gr;
        g.fillRect(x, 0, 16, h);
      }
    },
    { repeat: [3, 2] },
  );
}

export type { V3 };

/** Karte „Ärger → Erfindung“ für die Ideen-Galerie (Hochformat). */
export function inventionTex(o: { year: string; title: string; annoy: string; idea: string; who: string; icon: number; seed: number }) {
  return canvasTex(
    720,
    960,
    (g, w, h) => {
      const r = rng(o.seed);
      g.fillStyle = "#fbf8f2";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(242,106,33,0.12)";
      g.fillRect(0, 0, w, 300);
      g.font = `800 150px ${SANS}`;
      g.fillStyle = ORANGE;
      g.fillText(o.year, 44, 190);
      g.strokeStyle = INK;
      g.lineWidth = 7;
      g.lineCap = "round";
      g.lineJoin = "round";
      const cx = w - 150;
      const cy = 150;
      g.beginPath();
      if (o.icon === 0) {
        // Klette
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          g.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30);
          g.lineTo(cx + Math.cos(a) * 70, cy + Math.sin(a) * 70);
          g.arc(cx + Math.cos(a) * 76, cy + Math.sin(a) * 76, 6, a + Math.PI, a + Math.PI * 2);
        }
      } else if (o.icon === 1) {
        // Filtertüte
        g.moveTo(cx - 70, cy - 60);
        g.lineTo(cx + 70, cy - 60);
        g.lineTo(cx + 30, cy + 70);
        g.lineTo(cx - 30, cy + 70);
        g.closePath();
      } else if (o.icon === 2) {
        // Scheibe mit Wischer
        g.arc(cx, cy + 60, 100, Math.PI * 1.15, Math.PI * 1.85);
        g.moveTo(cx, cy + 60);
        g.lineTo(cx - 60, cy - 20);
      } else if (o.icon === 3) {
        // Teller im Gestell
        for (let k = 0; k < 4; k++) {
          g.moveTo(cx - 60 + k * 36 + 60, cy);
          g.ellipse(cx - 60 + k * 36, cy, 14, 60, 0, 0, Math.PI * 2);
        }
        g.moveTo(cx - 90, cy + 70);
        g.lineTo(cx + 80, cy + 70);
      } else {
        // Zettel
        g.rect(cx - 60, cy - 60, 120, 120);
        g.moveTo(cx - 40, cy - 20);
        g.lineTo(cx + 40, cy - 20);
        g.moveTo(cx - 40, cy + 10);
        g.lineTo(cx + 20, cy + 10);
      }
      g.stroke();
      g.font = `700 54px ${HAND}`;
      g.fillStyle = INK;
      let y = 380;
      for (const l of wrapLines(g, o.title, w - 88)) {
        g.fillText(l, 44, y);
        y += 62;
      }
      y += 14;
      const block = (label: string, text: string, col: string) => {
        g.font = `700 30px ${SANS}`;
        g.fillStyle = col;
        g.fillText(label.toUpperCase(), 44, y);
        y += 46;
        g.font = `500 38px ${HAND}`;
        g.fillStyle = "rgba(28,18,12,0.85)";
        for (const l of wrapLines(g, text, w - 88)) {
          g.fillText(l, 44, y);
          y += 46;
        }
        y += 18;
      };
      block(o.annoy.split("|")[0], o.annoy.split("|")[1], "#c8372d");
      block(o.idea.split("|")[0], o.idea.split("|")[1], "#2f5d4f");
      g.font = `italic 500 28px ${SANS}`;
      g.fillStyle = "rgba(28,18,12,0.55)";
      g.fillText(o.who, 44, h - 44);
      void r;
    },
    { wrap: false },
  );
}
