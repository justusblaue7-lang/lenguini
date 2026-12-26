import * as THREE from "three";
import { B, G, M, bake, group, item, mat, rod } from "./kit";
import { panelFrame } from "./architecture";
import { shelving } from "./furniture";
import { model } from "./models";
import { bookOpen } from "./props";
import { canvasTex, rng, HAND, HANDS, SERIF } from "./textures";
import type { RoomCtx } from "./ctx";
import { LEGERIO, VERLAG_SPOT } from "../verlag";

/**
 * Buchhandlung und Verlag Legerio – eine Ladenecke unter der Dachschräge der Schreiberstube.
 * Zwei Schaufensterfronten in Flaschengrün mit Goldschrift (Norden zur Stube, Westen mit der Tür),
 * die Ladentür steht offen, darüber die Glocke; ein Ausleger mit Schild und eine Kreidetafel laden
 * ein. Drinnen Regale bis unter die Schräge, die Theke mit Kasse, grüner Bankierslampe und
 * Manuskriptstapeln – dahinter sitzt Legerio, der Verleger, und liest. In den Schaufenstern stehen
 * die Neuerscheinungen: zuerst die veröffentlichten Bücher der lernenden Person, dann Legerios
 * Programm (Umschläge über `ctx.coverSlot("shop", …)`).
 *
 * Fronten in eigenen Koordinaten: u läuft an der Front entlang, y nach oben, w zeigt nach außen.
 */
export interface ShopSpec {
  /** Westfront (x), Nordfront (z), Ostwand und Südgiebel (Innenkanten) */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Höhe der Dachschräge über x */
  roofAt(x: number): number;
  wood: THREE.Material;
  woodDark: THREE.Material;
  woodWarm: THREE.Material;
  brass: THREE.Material;
  paper: THREE.Material;
  cream: THREE.Material;
  /** Teppich (Läufer vor der Theke) */
  rug: THREE.Material;
}

/** Legerio, der Verleger (Figur) und der Spot an seiner Theke (öffnet das Manuskript) */

const GREEN = "#23402E";
const GOLD = "#D2AE5E";
const T = 0.07;

interface Hole {
  u0: number;
  u1: number;
  y0: number;
  y1: number;
}

/** Wandscheibe einer Front: Umriss bis unter die Schräge, Fenster als Löcher, Türen aus der Unterkante */
function slab(L: number, top: (u: number) => number, windows: Hole[], doors: Hole[], m: THREE.Material) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  for (const d of [...doors].sort((a, b) => a.u0 - b.u0)) {
    sh.lineTo(d.u0, 0);
    sh.lineTo(d.u0, d.y1);
    sh.lineTo(d.u1, d.y1);
    sh.lineTo(d.u1, 0);
  }
  sh.lineTo(L, 0);
  sh.lineTo(L, top(L));
  sh.lineTo(0, top(0));
  sh.closePath();
  for (const w of windows) {
    const p = new THREE.Path();
    p.moveTo(w.u0, w.y0);
    p.lineTo(w.u0, w.y1);
    p.lineTo(w.u1, w.y1);
    p.lineTo(w.u1, w.y0);
    p.closePath();
    sh.holes.push(p);
  }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false });
  geo.translate(0, 0, -T / 2);
  return new THREE.Mesh(geo, m);
}

/** Rahmen in einer Öffnung (Leisten innen an den Kanten), Sprossen nach Wunsch */
function frameIn(p: THREE.Object3D, h: Hole, bar: number, m: THREE.Material, o: { bottom?: boolean; cols?: number[]; rows?: number[]; mullion?: number } = {}) {
  const w = h.u1 - h.u0;
  const d = T + 0.04;
  B(p, w, bar, d, m, (h.u0 + h.u1) / 2, h.y1 - bar, 0);
  if (o.bottom !== false) B(p, w, bar, d, m, (h.u0 + h.u1) / 2, h.y0, 0);
  for (const u of [h.u0 + bar / 2, h.u1 - bar / 2]) B(p, bar, h.y1 - h.y0, d, m, u, h.y0, 0);
  const mb = o.mullion ?? 0.028;
  for (const u of o.cols ?? []) B(p, mb, h.y1 - h.y0, 0.05, m, u, h.y0, 0);
  for (const y of o.rows ?? []) B(p, w, mb, 0.05, m, (h.u0 + h.u1) / 2, y - mb / 2, 0);
}

/** Schild mit Goldschrift: erst in der Systemschrift, nach dem Laden der Umschlagschriften neu */
function lettering(ctx: RoomCtx, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number, fine: boolean) => void) {
  const tex = canvasTex(w, h, (g, cw, ch) => draw(g, cw, ch, false), { wrap: false });
  const p = import("../covers")
    .then((m) => m.loadCoverFonts())
    .then(() => {
      if (!ctx.alive()) return;
      const cv = tex.image as HTMLCanvasElement;
      const g = cv.getContext("2d");
      if (!g) return;
      g.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0);
      g.clearRect(0, 0, w, h);
      draw(g, w, h, true);
      tex.needsUpdate = true;
      ctx.invalidate();
    });
  ctx.wait(p, 1500);
  return tex;
}

/** Schild mit leichtem Eigenleuchten (bleibt nachts lesbar) */
function signMat(tex: THREE.Texture, ei = 0.05) {
  const m = mat("#ffffff", { map: tex, unique: true, surf: "paper" }) as THREE.MeshLambertMaterial;
  m.emissive = new THREE.Color("#ffffff");
  m.emissiveMap = tex;
  m.emissiveIntensity = ei;
  return m;
}

const cinzel = (px: number, fine: boolean) => (fine ? `700 ${px}px 'SR Cinzel', ${SERIF}` : `700 ${px}px ${SERIF}`);
const cormorantI = (px: number, fine: boolean) => (fine ? `italic 500 ${px}px 'SR Cormorant', ${SERIF}` : `italic 500 ${px}px ${SERIF}`);

function spaced(g: CanvasRenderingContext2D, s: string, x: number, y: number, sp: number) {
  let w = 0;
  for (const ch of s) w += g.measureText(ch).width + sp;
  w -= sp;
  let cx = x - w / 2;
  g.textAlign = "left";
  for (const ch of s) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + sp;
  }
  return w;
}

/** Schriftband: dunkelgrün, doppelte Goldlinie, Rauten an den Enden */
function fascia(ctx: RoomCtx, wM: number, hM: number, main: string, sub: string | null) {
  const px = 700;
  const W = Math.round(wM * px);
  const H = Math.round(hM * px);
  return lettering(ctx, W, H, (g, w, h, fine) => {
    g.fillStyle = "#14261B";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = GOLD;
    g.lineWidth = 5;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.lineWidth = 2;
    g.strokeRect(28, 28, w - 56, h - 56);
    g.fillStyle = GOLD;
    g.textBaseline = "alphabetic";
    const big = Math.min(h * (sub ? 0.46 : 0.5), (w - 260) / Math.max(4, main.length * 0.86));
    g.font = cinzel(big, fine);
    const mw = spaced(g, main, w / 2, sub ? h * 0.6 : h / 2 + big * 0.36, big * 0.12);
    for (const s of [-1, 1]) {
      const cx = w / 2 + s * (mw / 2 + big * 0.7);
      const cy = sub ? h * 0.6 - big * 0.36 : h / 2;
      g.beginPath();
      g.moveTo(cx, cy - big * 0.18);
      g.lineTo(cx + big * 0.18, cy);
      g.lineTo(cx, cy + big * 0.18);
      g.lineTo(cx - big * 0.18, cy);
      g.closePath();
      g.fill();
    }
    if (sub) {
      g.font = cormorantI(h * 0.2, fine);
      spaced(g, sub, w / 2, h * 0.84, h * 0.012);
    }
  });
}

/** Buch mit dem Umschlag nach vorn (+z), leicht nach hinten gelehnt, auf einem Messingständer */
function faceBook(cover: THREE.Material, cloth: THREE.Material, pages: THREE.Material, brass: THREE.Material, w = 0.17, h = 0.255) {
  const g = group();
  const d = 0.026;
  const lean = group(g, [0, 0.012, 0.02]);
  lean.rotation.x = -0.16;
  // Deckel vorn und hinten, Rücken links, Buchblock dazwischen (oben, unten, rechts sichtbar)
  B(lean, w, h, 0.003, cloth, 0, 0, -0.0015);
  B(lean, w, h, 0.003, cloth, 0, 0, -d + 0.0015);
  B(lean, 0.004, h, d, cloth, -w / 2 + 0.002, 0, -d / 2);
  B(lean, w - 0.008, h - 0.008, d - 0.006, pages, 0.002, 0.004, -d / 2);
  M(G.plane(w, h), cover, [0, h / 2, 0.0004], undefined, lean, { noShadow: true });
  // Ständer: Fußleiste vorn, Stütze hinten
  B(g, w * 0.7, 0.012, 0.03, brass, 0, 0, 0.03);
  rod(g, [0, 0.01, -0.07], [0, h * 0.62, -0.03], 0.004, brass, 6);
  return g;
}

/** Glocke an der Feder (über der Tür) */
function shopBell(brass: THREE.Material, iron: THREE.Material) {
  const g = group();
  B(g, 0.02, 0.06, 0.012, iron, 0, -0.03, 0);
  rod(g, [0, 0, 0.006], [0, 0.0, 0.16], 0.005, iron, 6);
  rod(g, [0, 0, 0.16], [0, -0.07, 0.2], 0.004, iron, 6);
  M(
    G.lathe("ladenglocke", [
      [0, 0],
      [0.008, 0],
      [0.012, -0.01],
      [0.022, -0.04],
      [0.034, -0.068],
      [0.036, -0.074],
      [0, -0.074],
    ], 24),
    brass,
    [0, -0.07, 0.2],
    undefined,
    g,
  );
  return g;
}

/** Grüne Bankierslampe: Messingfuß, Schirm aus grünem Glas, Licht nach unten */
function bankersLamp(brass: THREE.Material, bulb: THREE.Material) {
  const g = group();
  const shade = mat("#1E5A39", { surf: "glass", side: THREE.DoubleSide });
  M(G.cyl(0.075, 0.085, 0.02, 24), brass, [0, 0.01, 0], undefined, g);
  rod(g, [0, 0.02, -0.02], [0, 0.3, -0.02], 0.009, brass, 10);
  rod(g, [0, 0.3, -0.02], [0, 0.32, 0.02], 0.007, brass, 8);
  // halber Zylinder als Schirm, längs zur Theke
  M(G.custom("bankers-shade", () => new THREE.CylinderGeometry(0.07, 0.07, 0.3, 24, 1, true, 0, Math.PI)), shade, [0, 0.32, 0.03], [0, 0, Math.PI / 2], g);
  for (const s of [-1, 1]) M(G.custom("bankers-cap", () => new THREE.CircleGeometry(0.07, 16, 0, Math.PI)), shade, [s * 0.15, 0.32, 0.03], [0, Math.PI / 2, 0], g);
  M(G.box(0.26, 0.012, 0.03), bulb, [0, 0.3, 0.03], undefined, g, { soft: true, noShadow: true });
  // Zugkette
  rod(g, [0.08, 0.31, 0.06], [0.08, 0.21, 0.07], 0.002, brass, 4);
  return g;
}

/** Kassenbuch: Spalten mit Zahlen in Handschrift */
function ledgerTexture() {
  return canvasTex(
    1400,
    900,
    (g, w, h) => {
      const r = rng(41);
      g.fillStyle = "#f3ead6";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(120,90,50,0.25)";
      g.fillRect(w / 2 - 2, 0, 4, h);
      for (let side = 0; side < 2; side++) {
        const x0 = side * (w / 2) + 60;
        g.strokeStyle = "rgba(160,60,50,0.55)";
        g.lineWidth = 2;
        for (const cx of [x0 + 330, x0 + 470]) {
          g.beginPath();
          g.moveTo(cx, 60);
          g.lineTo(cx, h - 50);
          g.stroke();
        }
        g.strokeStyle = "rgba(60,90,140,0.35)";
        g.lineWidth = 1.5;
        for (let y = 110; y < h - 40; y += 52) {
          g.beginPath();
          g.moveTo(x0 - 20, y);
          g.lineTo(x0 + 600, y);
          g.stroke();
        }
        g.fillStyle = "rgba(28,18,12,0.78)";
        g.font = `600 34px ${HAND}`;
        for (let y = 100; y < h - 60; y += 52) {
          let x = x0;
          while (x < x0 + 300) {
            const ww = 24 + r() * 70;
            g.fillRect(x, y - 12, ww, 5);
            x += ww + 14;
          }
          g.fillText(`${(9 + r() * 30).toFixed(2).replace(".", ",")}`, x0 + 360, y - 4);
        }
      }
    },
    { wrap: false },
  );
}

/** Kreidetafel (Kundenstopper) vor der Tür */
function aBoard(t: RoomCtx["t"], wood: THREE.Material) {
  const g = group();
  const tex = canvasTex(
    600,
    800,
    (c, w, h) => {
      const r = rng(3);
      c.fillStyle = "#26302B";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = `rgba(255,255,255,${0.012 + r() * 0.025})`;
        c.fillRect(r() * w, r() * h, 2 + r() * 30, 1 + r() * 3);
      }
      c.fillStyle = "rgba(246,241,230,0.92)";
      c.textAlign = "center";
      c.font = `400 78px ${HANDS.marker}`;
      c.fillText("Legerio", w / 2, 150);
      c.font = `400 50px ${HANDS.marker}`;
      const lines = t("Manuskripte|willkommen!", "Manuscripts|welcome!").split("|");
      lines.forEach((l, i) => c.fillText(l, w / 2, 300 + i * 70));
      c.strokeStyle = "rgba(246,241,230,0.8)";
      c.lineWidth = 4;
      // Schreibfeder
      c.beginPath();
      c.moveTo(w / 2 - 110, 620);
      c.quadraticCurveTo(w / 2 + 10, 520, w / 2 + 120, 470);
      c.quadraticCurveTo(w / 2 + 40, 580, w / 2 - 110, 620);
      c.stroke();
      c.beginPath();
      c.moveTo(w / 2 - 130, 640);
      c.lineTo(w / 2 + 60, 530);
      c.stroke();
      c.fillStyle = "#E0A84A";
      c.font = `400 40px ${HANDS.marker}`;
      c.fillText(t("Heute geöffnet", "Open today"), w / 2, 730);
    },
    { wrap: false },
  );
  const face = mat("#ffffff", { map: tex, unique: true, surf: "matte" });
  const H = 0.82;
  const W = 0.52;
  // zwei Tafeln, unten gespreizt, oben aneinander
  for (const s of [-1, 1]) {
    const side = group(g, [0, 0, s * 0.17]);
    side.rotation.x = -s * 0.2;
    B(side, W, H, 0.028, wood, 0, 0, 0);
    M(G.plane(W - 0.07, H - 0.07), face, [0, H / 2, s * 0.0145], [0, s > 0 ? 0 : Math.PI, 0], side, { noShadow: true });
  }
  return g;
}

export function bookshop(ctx: RoomCtx, s: ShopSpec) {
  const { t } = ctx;
  const { x0, z0, x1, z1, roofAt } = s;
  const paint = mat(GREEN, { surf: "lacquer" });
  const iron = mat("#2a2420", { surf: "metal" });
  const cloth = ctx.accent;
  const bulb = ctx.bulb;

  // -------------------------------------------------------------------------
  // Nordfront (zur Stube): langes Schaufenster, Schriftband „Bücher & Verlag“
  // -------------------------------------------------------------------------
  const NL = x1 - x0;
  const nTop = (u: number) => roofAt(x1 - u) - 0.012;
  const nWin: Hole = { u0: x1 - 3.8, u1: x1 - 2.35, y0: 0.66, y1: 2.02 };
  const north = group(ctx.root, [x1, 0, z0], Math.PI);
  const nFront = group(north);
  nFront.add(slab(NL, nTop, [nWin], [], paint));
  // Brüstung unter dem Fenster: zwei Füllungen
  for (const k of [0, 1]) {
    const pf = panelFrame(0.62, 0.42, s.woodDark, 0.03);
    pf.position.set((nWin.u0 + nWin.u1) / 2 + (k - 0.5) * 0.76, 0.13, T / 2);
    nFront.add(pf);
  }
  // Ostteil unter der Schräge: zwei Füllungen
  for (const k of [0, 1]) {
    const pf = panelFrame(0.5, 0.5, s.woodDark, 0.03);
    pf.position.set(0.3 + k * 0.62, 0.15, T / 2);
    nFront.add(pf);
  }
  // Fensterbank außen, Sockel, Pfeiler
  B(nFront, nWin.u1 - nWin.u0 + 0.16, 0.045, 0.13, s.woodDark, (nWin.u0 + nWin.u1) / 2, nWin.y0 - 0.045, T / 2 + 0.03);
  B(nFront, NL - 0.02, 0.1, 0.02, s.woodDark, NL / 2, 0, T / 2 + 0.01);
  B(nFront, 0.12, nTop(nWin.u0 - 0.08) - 0.02, 0.05, paint, nWin.u0 - 0.08, 0, T / 2 + 0.025);
  // Schriftband und Gesims
  // über dem Fenster mittig; das Gesims reicht gerade noch unter die Schräge
  const nfU0 = x1 - 3.78;
  const nfU1 = x1 - 2.38;
  const nfY = 2.1;
  const nfH = 0.3;
  const nSignTex = fascia(ctx, nfU1 - nfU0, nfH, t("BÜCHER & VERLAG", "BOOKS & PUBLISHING"), null);
  const nSign = group(north, [(nfU0 + nfU1) / 2, nfY, T / 2]);
  B(nSign, nfU1 - nfU0 + 0.04, nfH + 0.04, 0.03, s.woodDark, 0, -0.02, 0.015);
  M(G.plane(nfU1 - nfU0, nfH), signMat(nSignTex), [0, nfH / 2, 0.031], undefined, nSign, { noShadow: true });
  item(nSign, { vocab: "sign", block: false, noBlob: true });
  B(nFront, nfU1 - nfU0 + 0.12, 0.05, 0.12, s.woodDark, (nfU0 + nfU1) / 2, nfY + nfH + 0.02, T / 2 + 0.05);
  item(nFront, { vocab: "bookshop", block: false, noBlob: true });
  // Fensterrahmen und Sprossen (eigenes Wort: Schaufenster)
  const nFrame = group(north);
  frameIn(nFrame, nWin, 0.06, s.woodDark, { cols: [(nWin.u0 + nWin.u1) / 2], rows: [1.72] });
  for (let k = 1; k < 4; k++) B(nFrame, 0.022, nWin.y1 - 1.72, 0.04, s.woodDark, nWin.u0 + ((nWin.u1 - nWin.u0) * k) / 4, 1.72, 0);
  item(nFrame, { vocab: "shopWindow", block: false, noBlob: true });

  // -------------------------------------------------------------------------
  // Westfront (Eingang): Schaufenster, Tür mit Oberlicht, Schriftband „LEGERIO“
  // -------------------------------------------------------------------------
  const WL = z1 - z0;
  const H = roofAt(x0) - 0.012;
  const wTop = () => H;
  const wWin: Hole = { u0: 0.27, u1: 1.4, y0: 0.66, y1: 2.1 };
  const wDoor: Hole = { u0: 1.63, u1: 2.51, y0: 0, y1: 2.22 };
  const wTransom: Hole = { u0: 1.67, u1: 2.47, y0: 2.3, y1: 2.6 };
  const west = group(ctx.root, [x0, 0, z0], -Math.PI / 2);
  const wFront = group(west);
  wFront.add(slab(WL, wTop, [wWin, wTransom], [wDoor], paint));
  const pf = panelFrame(0.98, 0.42, s.woodDark, 0.03);
  pf.position.set((wWin.u0 + wWin.u1) / 2, 0.13, T / 2);
  wFront.add(pf);
  B(wFront, wWin.u1 - wWin.u0 + 0.16, 0.045, 0.13, s.woodDark, (wWin.u0 + wWin.u1) / 2, wWin.y0 - 0.045, T / 2 + 0.03);
  B(wFront, WL - 0.02, 0.1, 0.02, s.woodDark, WL / 2, 0, T / 2 + 0.01);
  // Pfeiler zwischen Fenster und Tür und am Giebel
  for (const u of [1.515, WL - 0.07]) B(wFront, 0.14, 2.62, 0.05, paint, u, 0, T / 2 + 0.025);
  // Türgewände, Schwelle
  for (const u of [wDoor.u0 - 0.035, wDoor.u1 + 0.035]) B(wFront, 0.07, wDoor.y1 + 0.07, T + 0.06, s.woodDark, u, 0, 0);
  B(wFront, wDoor.u1 - wDoor.u0 + 0.14, 0.07, T + 0.06, s.woodDark, (wDoor.u0 + wDoor.u1) / 2, wDoor.y1, 0);
  B(wFront, wDoor.u1 - wDoor.u0, 0.025, T + 0.12, s.woodDark, (wDoor.u0 + wDoor.u1) / 2, 0, 0);
  // Schriftband „LEGERIO“ über die ganze Front, Gesims darüber
  const wfY = 2.74;
  const wfH = 0.44;
  const wfU0 = 0.12;
  const wfU1 = WL - 0.14;
  const wSignTex = fascia(ctx, wfU1 - wfU0, wfH, "LEGERIO", t("Bücher und Verlag", "Books and publishing"));
  const wSign = group(west, [(wfU0 + wfU1) / 2, wfY, T / 2]);
  B(wSign, wfU1 - wfU0 + 0.05, wfH + 0.05, 0.035, s.woodDark, 0, -0.025, 0.0175);
  M(G.plane(wfU1 - wfU0, wfH), signMat(wSignTex), [0, wfH / 2, 0.036], undefined, wSign, { noShadow: true });
  item(wSign, { vocab: "sign", block: false, noBlob: true });
  B(wFront, WL + 0.04, 0.06, 0.14, s.woodDark, WL / 2, wfY + wfH + 0.03, T / 2 + 0.06);
  B(wFront, WL + 0.06, 0.03, 0.17, s.woodDark, WL / 2, wfY + wfH + 0.09, T / 2 + 0.075);
  item(wFront, { vocab: "bookshop", block: false, noBlob: true });
  const wFrame = group(west);
  frameIn(wFrame, wWin, 0.06, s.woodDark, { rows: [1.8] });
  for (let k = 1; k < 3; k++) B(wFrame, 0.022, wWin.y1 - 1.8, 0.04, s.woodDark, wWin.u0 + ((wWin.u1 - wWin.u0) * k) / 3, 1.8, 0);
  frameIn(wFrame, wTransom, 0.045, s.woodDark, { cols: [(wTransom.u0 + wTransom.u1) / 2] });
  item(wFrame, { vocab: "shopWindow", block: false, noBlob: true });

  // Eckpfosten
  const corner = group(ctx.root, [x0, 0, z0]);
  B(corner, 0.17, H, 0.17, paint, 0, 0, 0);
  B(corner, 0.21, 0.12, 0.21, s.woodDark, 0, 0, 0);
  item(corner, { vocab: "bookshop", block: false, noBlob: true });

  for (const g of [nFront, nFrame, wFront, wFrame, corner]) bake(g);
  // Laufwege: Fronten sperren, Tür frei
  ctx.block(x0 - 0.1, z0 - 0.06, x1, z0 + 0.06);
  ctx.block(x0 - 0.06, z0, x0 + 0.06, z0 + wDoor.u0 - 0.04);
  ctx.block(x0 - 0.06, z0 + wDoor.u1 + 0.04, x0 + 0.06, z1);

  // Ladentür: steht nach innen offen (Angel am Südgewände), oben verglast mit Sprossen
  const leaf = group(ctx.root, [x0 + 0.03, 0, z0 + wDoor.u1 - 0.01], -1.3);
  const lw = wDoor.u1 - wDoor.u0 - 0.02;
  const lh = wDoor.y1 - 0.02;
  B(leaf, 0.045, 1.02, lw, paint, 0, 0.01, -lw / 2);
  B(leaf, 0.045, 0.11, lw, paint, 0, lh - 0.1, -lw / 2);
  B(leaf, 0.045, lh - 1.13, 0.1, paint, 0, 1.03, -0.05);
  B(leaf, 0.045, lh - 1.13, 0.1, paint, 0, 1.03, -lw + 0.05);
  for (const z of [-lw / 3, (-2 * lw) / 3]) B(leaf, 0.03, lh - 1.13, 0.022, s.woodDark, 0, 1.03, z);
  for (const y of [1.38, 1.74]) B(leaf, 0.03, 0.022, lw - 0.2, s.woodDark, 0, y, -lw / 2);
  for (const sd of [-1, 1]) {
    const lp = panelFrame(lw - 0.24, 0.62, s.woodDark, 0.026);
    lp.position.set(sd * 0.0225, 0.24, -lw / 2);
    lp.rotation.y = (sd * Math.PI) / 2;
    leaf.add(lp);
  }
  for (const sd of [-1, 1]) {
    M(G.cyl(0.011, 0.011, 0.12, 10), s.brass, [sd * 0.05, 1.02, -lw + 0.09], [Math.PI / 2, 0, 0], leaf);
    B(leaf, 0.006, 0.15, lw - 0.06, s.brass, sd * 0.025, 0.03, -lw / 2);
  }
  item(leaf, { vocab: "door", block: false, noBlob: true });
  bake(leaf);
  ctx.block(x0 + 0.02, z0 + wDoor.u1 - 0.28, x0 + 0.9, z0 + wDoor.u1 + 0.02);
  // Glocke über der Tür (innen)
  const bell = shopBell(s.brass, iron);
  bell.position.set(x0 + 0.06, 2.3, z0 + wDoor.u0 + 0.18);
  bell.rotation.y = Math.PI / 2;
  ctx.root.add(item(bell, { vocab: "shopBell", block: false, noBlob: true }));

  // Ausleger mit Schild am Pfeiler neben der Tür; tief genug, dass er von unten
  // gesehen nicht vor das Schriftband ragt
  const arm = group(ctx.root, [x0 - T / 2 - 0.05, 2.45, z0 + 1.515]);
  rod(arm, [0, 0, 0], [-0.62, 0, 0], 0.013, iron, 8);
  rod(arm, [0, -0.3, 0], [-0.42, 0, 0], 0.009, iron, 8);
  M(G.custom("ausleger-schnecke", () => new THREE.TorusGeometry(0.06, 0.007, 6, 24, Math.PI * 1.5)), iron, [-0.62, -0.06, 0], [0, 0, Math.PI / 2], arm);
  const boardTex = lettering(ctx, 700, 520, (g, w, h, fine) => {
    g.fillStyle = "#14261B";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = GOLD;
    g.lineWidth = 8;
    g.strokeRect(18, 18, w - 36, h - 36);
    // aufgeschlagenes Buch
    g.fillStyle = GOLD;
    const cx = w / 2;
    const cy = h * 0.36;
    for (const sd of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, cy + 50);
      g.quadraticCurveTo(cx + sd * 70, cy + 20, cx + sd * 140, cy + 40);
      g.lineTo(cx + sd * 140, cy - 60);
      g.quadraticCurveTo(cx + sd * 70, cy - 80, cx, cy - 50);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = "#14261B";
    g.lineWidth = 4;
    for (const sd of [-1, 1])
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(cx + sd * 24, cy - 30 + k * 24);
        g.quadraticCurveTo(cx + sd * 70, cy - 48 + k * 24, cx + sd * 118, cy - 34 + k * 24);
        g.stroke();
      }
    g.fillStyle = GOLD;
    g.font = cinzel(96, fine);
    g.textBaseline = "alphabetic";
    spaced(g, "LEGERIO", w / 2, h * 0.82, 10);
  });
  const boardMat = signMat(boardTex);
  const board = group(arm, [-0.36, -0.08, 0]);
  for (const x of [-0.2, 0.2]) rod(board, [x, 0, 0], [x, -0.07, 0], 0.003, iron, 4);
  B(board, 0.5, 0.38, 0.03, s.woodDark, 0, -0.45, 0);
  for (const sd of [-1, 1]) M(G.plane(0.46, 0.34), boardMat, [0, -0.26, sd * 0.0155], [0, sd > 0 ? 0 : Math.PI, 0], board, { noShadow: true });
  ctx.root.add(item(bake(arm), { vocab: "sign", block: false, noBlob: true }));

  // Kreidetafel vor dem Schaufenster
  ctx.place(item(aBoard(t, s.woodWarm), { vocab: "chalkboard" }), x0 - 0.62, z0 + 0.95, -1.2);

  // -------------------------------------------------------------------------
  // Drinnen
  // -------------------------------------------------------------------------
  // Regale am Südgiebel, gestuft unter der Schräge
  const units: [number, number, number, number][] = [
    [x0 + 0.52, 0.8, 2.7, 7],
    [x0 + 1.36, 0.82, roofAt(x0 + 1.77) - 0.22, 6],
    [x0 + 2.2, 0.8, roofAt(x0 + 2.6) - 0.16, 4],
    [x0 + 2.95, 0.62, roofAt(x0 + 3.26) - 0.14, 3],
  ];
  units.forEach(([x, w, h, rows], i) => {
    ctx.place(item(shelving(w, h, 0.32, { frame: s.wood, rows, seed: 140 + i * 17, decor: s.cream }), { vocab: "bookshelf" }), x, z1 - 0.17, Math.PI);
  });

  // Läufer von der Tür zur Theke
  const rug = group();
  M(G.plane(1.35, 0.78), s.rug, [0, 0.005, 0], [-Math.PI / 2, 0, 0], rug, { noShadow: true });
  ctx.place(item(rug, { vocab: "rug", block: false, noBlob: true }), x0 + 0.78, z0 + 2.07, 0);

  // Schaufensterauslagen: Podest mit Tuch, hinten eine Stufe; Bücher mit dem Umschlag nach außen
  const covers: THREE.Material[] = [];
  const cover = (i: number) => (covers[i] ??= ctx.coverSlot("shop", i, { ei: 0.06 }));
  const spineCols = ["#14213f", "#13201d", "#5a4128", "#3b4652", "#8e2a22", "#2a3a4a", "#27306a", "#191512"];
  const bookAt = (p: THREE.Object3D, i: number, x: number, y: number, z: number, ry: number) => {
    const b = faceBook(cover(i), mat(spineCols[i % spineCols.length], { surf: "linen" }), s.paper, s.brass);
    b.position.set(x, y, z);
    b.rotation.y = ry;
    p.add(b);
  };
  // Als L gebaut: die Westauslage läuft bis in die Ecke, die Nordauslage schließt an.
  // Die Bücher stehen jeweils mittig vor ihrem Fenster.
  const wdz0 = z0 + 0.04;
  const wdz1 = z0 + wWin.u1 - 0.02;
  const wcz = z0 + (wWin.u0 + wWin.u1) / 2;
  const ndx0 = x0 + 0.46;
  const ndx1 = x1 - nWin.u0 - 0.02;
  const ncx = x1 - (nWin.u0 + nWin.u1) / 2;
  // Nordfenster (Umschläge nach Norden, −z)
  const nDisp = group();
  B(nDisp, ndx1 - ndx0, 0.64, 0.44, s.woodDark, (ndx0 + ndx1) / 2, 0, z0 + 0.26);
  B(nDisp, ndx1 - ndx0, 0.012, 0.44, cloth, (ndx0 + ndx1) / 2, 0.64, z0 + 0.26);
  B(nDisp, ndx1 - ndx0 - 0.2, 0.24, 0.18, cloth, (ndx0 + ndx1) / 2, 0.652, z0 + 0.38);
  bookAt(nDisp, 0, ncx, 0.652, z0 + 0.16, Math.PI);
  bookAt(nDisp, 1, ncx - 0.44, 0.652, z0 + 0.16, Math.PI - 0.12);
  bookAt(nDisp, 2, ncx + 0.44, 0.652, z0 + 0.16, Math.PI + 0.12);
  bookAt(nDisp, 3, ncx - 0.22, 0.892, z0 + 0.37, Math.PI);
  bookAt(nDisp, 4, ncx + 0.22, 0.892, z0 + 0.37, Math.PI);
  ctx.root.add(item(bake(nDisp), { vocab: "book", block: false, noBlob: true }));
  ctx.block(ndx0, z0, ndx1, z0 + 0.5);
  // Westfenster (Umschläge nach Westen, −x)
  const wDisp = group();
  B(wDisp, 0.42, 0.64, wdz1 - wdz0, s.woodDark, x0 + 0.25, 0, (wdz0 + wdz1) / 2);
  B(wDisp, 0.42, 0.012, wdz1 - wdz0, cloth, x0 + 0.25, 0.64, (wdz0 + wdz1) / 2);
  B(wDisp, 0.16, 0.24, wWin.u1 - wWin.u0 - 0.34, cloth, x0 + 0.36, 0.652, wcz);
  bookAt(wDisp, 5, x0 + 0.15, 0.652, wcz - 0.25, -Math.PI / 2 - 0.1);
  bookAt(wDisp, 6, x0 + 0.15, 0.652, wcz + 0.25, -Math.PI / 2 + 0.1);
  bookAt(wDisp, 7, x0 + 0.36, 0.892, wcz, -Math.PI / 2);
  ctx.root.add(item(bake(wDisp), { vocab: "book", block: false, noBlob: true }));
  ctx.block(x0, wdz0, x0 + 0.46, wdz1);

  // Theke: Korpus mit Füllungen zur Kundschaft, Platte mit grünem Leder und Messingkante
  const cx = x0 + 1.8;
  const cz = z0 + 1.6;
  const CW = 0.6;
  const CL = 1.5;
  const CH = 0.78;
  const counter = group();
  B(counter, CW + 0.02, 0.08, CL + 0.02, s.woodDark, 0, 0, 0);
  B(counter, CW, CH - 0.12, CL, s.wood, 0, 0.08, 0);
  B(counter, CW + 0.08, 0.04, CL + 0.08, s.woodDark, 0, CH - 0.04, 0);
  B(counter, CW - 0.1, 0.004, CL - 0.16, mat("#2C4A36", { surf: "leather" }), 0.02, CH, 0);
  B(counter, 0.012, 0.03, CL + 0.08, s.brass, -CW / 2 - 0.04, CH - 0.035, 0);
  for (const k of [-1, 1]) {
    const p2 = panelFrame(0.6, 0.46, s.woodWarm, 0.03);
    p2.position.set(-CW / 2, 0.14, k * 0.37);
    p2.rotation.y = -Math.PI / 2;
    counter.add(p2);
  }
  ctx.place(item(counter, { vocab: "counter" }), cx, cz, 0);
  ctx.spot(VERLAG_SPOT, counter, { eye: [x0 + 0.42, 1.56, cz + 0.4], look: [cx + 0.62, 1.12, cz - 0.04], plain: true });
  // auf der Theke: Kasse, Lampe, Manuskripte, Kassenbuch, Pflanze
  ctx.place(item(model("CashRegister_01", { scale: 0.46 }), { vocab: "till", block: false, noBlob: true }), cx + 0.02, cz - 0.52, -Math.PI / 2, { y: CH + 0.004 });
  const lamp = bankersLamp(s.brass, bulb);
  ctx.place(item(lamp, { vocab: "deskLamp", block: false, noBlob: true }), cx + 0.08, cz + 0.5, -Math.PI / 2, { y: CH + 0.004 });
  ctx.lampLight([cx - 0.1, 1.3, cz + 0.45]);
  const stacks = group();
  const r = rng(5);
  for (const [dx, dz, n, ry] of [
    [0.17, -0.1, 4, 0.08],
    [0.17, 0.25, 2, -0.15],
  ] as [number, number, number, number][]) {
    let y = 0;
    for (let k = 0; k < n; k++) {
      const th = 0.022 + r() * 0.012;
      const sheet = group(stacks, [dx + (r() - 0.5) * 0.02, y, dz + (r() - 0.5) * 0.02], ry + (r() - 0.5) * 0.12);
      B(sheet, 0.22, th, 0.3, s.paper, 0, 0, 0);
      B(sheet, 0.225, 0.004, 0.012, mat("#8a3a2a"), 0, th - 0.001, 0);
      y += th;
    }
  }
  ctx.place(item(stacks, { vocab: "manuscript", block: false, noBlob: true }), cx, cz, 0, { y: CH + 0.004 });
  const ledger = bookOpen({ cover: mat("#3a2418", { surf: "leather" }), pages: s.paper, tex: ledgerTexture() });
  ctx.place(item(ledger, { vocab: "ledger", block: false, noBlob: true }), cx - 0.13, cz - 0.05, -Math.PI / 2 + 0.08, { y: CH + 0.004 });
  ctx.place(item(model("potted_plant_04", { scale: 1.1 }), { vocab: "plant", block: false, noBlob: true }), cx - 0.18, cz + 0.62, 0.4, { y: CH + 0.004 });

  // Legerio: Goldtiger mit runder Brille, Fliege und kariertem Jackett, liest ein Manuskript
  const chairX = Math.min(x1 - 0.62, cx + CW / 2 + 0.5);
  ctx.place(item(model("GreenChair_01"), { vocab: "armchair" }), chairX, cz, -Math.PI / 2);
  ctx.figure({
    id: LEGERIO,
    cast: "leo",
    outfit: { color: "#3E6B45", pattern: "check", print: false, hat: "none", glasses: "round", neck: "bow" },
    pose: "sitBook",
    seat: 0.47,
    x: chairX - 0.1,
    z: cz,
    ry: -Math.PI / 2,
    meta: { vocab: "publisher", spot: VERLAG_SPOT },
  });

}
