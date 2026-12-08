import * as THREE from "three";
import { canvasTex, documentTex, rng, scribble, textBlock, wrapLines, HAND, INK, ORANGE, SANS, SERIF } from "../textures";
import { B, G, M, bakeStatic, group, item, mat, type ItemMeta, type V3 } from "../kit";
import { railing } from "../architecture";
import { model, type ModelOpts } from "../models";
import type { PlaceOpts, RoomCtx } from "../ctx";
import type { VocabKey } from "../../vocab";

/** Texturen mit Inhalt, die mehrere Räume brauchen: Folien, Handschrift-Tafeln, Tischkarten. */

export function slideTex(title: string, kicker: string, items: { n: string; text: string; blank?: boolean }[], o: { dark?: boolean } = {}) {
  return canvasTex(
    1920,
    1080,
    (g, w, h) => {
      g.fillStyle = o.dark ? "#1C120C" : "#FBF7F1";
      g.fillRect(0, 0, w, h);
      g.fillStyle = ORANGE;
      g.fillRect(120, 120, 90, 10);
      g.font = `700 34px ${SANS}`;
      g.fillStyle = o.dark ? "rgba(246,239,228,0.65)" : "rgba(28,18,12,0.55)";
      g.fillText(kicker.toUpperCase(), 120, 190);
      g.font = `700 92px ${SANS}`;
      g.fillStyle = o.dark ? "#F6EFE4" : INK;
      g.fillText(title, 120, 300);
      const colW = (w - 240) / items.length;
      items.forEach((it, i) => {
        const x = 120 + i * colW;
        g.strokeStyle = o.dark ? "rgba(246,239,228,0.25)" : "rgba(28,18,12,0.18)";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x, 420);
        g.lineTo(x + colW - 50, 420);
        g.stroke();
        g.font = `700 120px ${SANS}`;
        g.fillStyle = ORANGE;
        g.fillText(it.n, x, 560);
        textBlock(g, it.text, x, 650, colW - 70, 58, `600 46px ${SANS}`, o.dark ? "#F6EFE4" : INK);
        if (it.blank) {
          g.setLineDash([10, 14]);
          g.strokeStyle = o.dark ? "rgba(246,239,228,0.4)" : "rgba(28,18,12,0.35)";
          for (let k = 0; k < 3; k++) {
            g.beginPath();
            g.moveTo(x, 800 + k * 70);
            g.lineTo(x + colW - 70, 800 + k * 70);
            g.stroke();
          }
          g.setLineDash([]);
        }
      });
    },
    { wrap: false },
  );
}

/** Handschrift auf weißem Grund (Flipchart, Whiteboard, Plakat). Zeilen mit „#“ = Überschrift in Orange, „~“ = Gekritzel. */
export function handTex(lines: string[], o: { w?: number; h?: number; bg?: string; seed?: number; grid?: boolean; scale?: number } = {}) {
  const W = o.w ?? 1024;
  const H = o.h ?? 1400;
  return canvasTex(
    W,
    H,
    (g, w, h) => {
      const r = rng(o.seed ?? 4);
      g.fillStyle = o.bg ?? "#FDFCF9";
      g.fillRect(0, 0, w, h);
      if (o.grid) {
        g.strokeStyle = "rgba(60,80,120,0.10)";
        g.lineWidth = 2;
        for (let x = 0; x < w; x += 48) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, h);
          g.stroke();
        }
        for (let y = 0; y < h; y += 48) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(w, y);
          g.stroke();
        }
      }
      const k = (o.scale ?? 1) * w;
      let y = k * 0.16;
      const m = w * 0.09;
      for (const line of lines) {
        if (line === "~") {
          scribble(g, m, y, w - m * 2, 2, k * 0.05, r, "rgba(28,18,12,0.6)");
          y += k * 0.13;
          continue;
        }
        if (line === "") {
          y += k * 0.05;
          continue;
        }
        const head = line.startsWith("#");
        const text = head ? line.slice(1).trim() : line;
        const size = head ? k * 0.1 : k * 0.06;
        g.save();
        g.translate(m, y);
        g.rotate((r() - 0.5) * 0.03);
        g.font = `${head ? 700 : 500} ${Math.round(size)}px ${HAND}`;
        g.fillStyle = head ? ORANGE : "#22160f";
        const ls = wrapLines(g, text, w - m * 2);
        ls.forEach((l, i) => g.fillText(l, 0, i * size * 1.2));
        g.restore();
        y += size * 1.25 * ls.length + k * 0.02;
        if (head) {
          g.strokeStyle = ORANGE;
          g.lineWidth = k * 0.008;
          g.beginPath();
          g.moveTo(m, y - size * 0.55);
          g.quadraticCurveTo(m + k * 0.3, y - size * 0.45 + (r() - 0.5) * 8, m + k * 0.46, y - size * 0.6);
          g.stroke();
          y += k * 0.02;
        }
      }
    },
    { wrap: false },
  );
}

export function tentTex(text: string) {
  return canvasTex(
    1024,
    320,
    (g, w, h) => {
      g.fillStyle = "#FBF7F1";
      g.fillRect(0, 0, w, h);
      g.fillStyle = ORANGE;
      g.fillRect(0, h - 26, w, 26);
      let size = 120;
      g.font = `700 ${size}px ${SERIF}`;
      while (g.measureText(text).width > w * 0.88 && size > 30) g.font = `700 ${(size -= 4)}px ${SERIF}`;
      g.fillStyle = INK;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, w / 2, h * 0.45);
    },
    { wrap: false },
  );
}

export { documentTex };

/** Klebezettel-Wand: Raster aus farbigen Zetteln mit Handschrift (Zitate). */
export function notesTex(notes: { text: string; hot?: boolean }[], o: { w?: number; h?: number; cols?: number; seed?: number; bg?: string; title?: string } = {}) {
  const W = o.w ?? 2048;
  const H = o.h ?? 1152;
  return canvasTex(
    W,
    H,
    (g, w, h) => {
      const r = rng(o.seed ?? 3);
      g.fillStyle = o.bg ?? "#F3EEE6";
      g.fillRect(0, 0, w, h);
      if (o.title) {
        g.font = `700 ${Math.round(w * 0.03)}px ${SANS}`;
        g.fillStyle = INK;
        g.fillText(o.title, w * 0.04, w * 0.05);
      }
      const cols = o.cols ?? 6;
      const top = o.title ? w * 0.08 : w * 0.03;
      const cw = (w * 0.92) / cols;
      const ch = cw * 0.92;
      notes.forEach((n, i) => {
        const cx = w * 0.04 + (i % cols) * cw + cw / 2 + (r() - 0.5) * cw * 0.1;
        const cy = top + Math.floor(i / cols) * ch * 1.06 + ch / 2 + (r() - 0.5) * 12;
        g.save();
        g.translate(cx, cy);
        g.rotate((r() - 0.5) * 0.12);
        g.fillStyle = "rgba(40,25,15,0.12)";
        g.fillRect(-cw * 0.42 + 6, -ch * 0.42 + 8, cw * 0.84, ch * 0.84);
        g.fillStyle = n.hot ? "#F6A160" : r() < 0.5 ? "#FFF3B8" : "#FDFBF6";
        g.fillRect(-cw * 0.42, -ch * 0.42, cw * 0.84, ch * 0.84);
        g.font = `500 ${Math.round(cw * 0.085)}px ${HAND}`;
        g.fillStyle = "#22160f";
        const ls = wrapLines(g, n.text, cw * 0.72);
        ls.slice(0, 6).forEach((l, k) => g.fillText(l, -cw * 0.36, -ch * 0.24 + k * cw * 0.105));
        g.restore();
      });
    },
    { wrap: false },
  );
}


// ---------------------------------------------------------------------------
// Galerie (Zwischengeschoss) – Werkstatt und Atrium
// ---------------------------------------------------------------------------


export interface GalleryOpts {
  x0: number;
  x1: number;
  z0: number;
  /** Vorderkante (zum Raum) */
  z1: number;
  y: number;
  under: THREE.Material;
  beam: THREE.Material;
  post: THREE.Material;
  rail: THREE.Material;
  glass?: THREE.Material;
  columns: number[];
  railFrom: number;
  railTo: number;
}

/** Galerie mit Stahlträger, Stützen und Geländer; Oberfläche im (anpassbaren) Bodenmaterial. */
export function gallery(ctx: RoomCtx, o: GalleryOpts) {
  const w = o.x1 - o.x0;
  const d = o.z1 - o.z0;
  const cx = (o.x0 + o.x1) / 2;
  const cz = (o.z0 + o.z1) / 2;
  const slabG = group();
  B(slabG, w, 0.22, d, o.under, cx, o.y - 0.25, cz);
  bakeStatic(slabG, 2.4);
  const top = group();
  B(top, w, 0.03, d, ctx.floor, cx, o.y - 0.03, cz);
  bakeStatic(top, 2.4);
  top.userData.walk = 1;
  item(top, { vocab: "gallery", block: false, noBlob: true });
  item(slabG, { vocab: "gallery", block: false, noBlob: true });
  ctx.root.add(slabG, top);
  const beam = group();
  B(beam, w, 0.34, 0.14, o.beam, cx, o.y - 0.34, o.z1 + 0.07);
  for (const x of o.columns) {
    B(beam, 0.16, o.y - 0.34, 0.16, o.beam, x, 0, o.z1 - 0.06);
    ctx.block(x - 0.12, o.z1 - 0.18, x + 0.12, o.z1 + 0.06, 0);
  }
  item(beam, { vocab: "beam", block: false, noBlob: true });
  ctx.root.add(beam);
  const rl = railing(o.railTo - o.railFrom, { post: o.post, rail: o.rail, glass: o.glass, h: 1.0 });
  rl.position.set(o.railFrom, o.y, o.z1 + 0.04);
  ctx.root.add(rl);
  ctx.zone({ x0: o.x0 + 0.35, z0: o.z0 + 0.35, x1: o.x1 - 0.35, z1: o.z1 - 0.25, level: 1, y: o.y });
  ctx.plan({ x0: o.x0, z0: o.z0, x1: o.x1, z1: o.z1, kind: "gallery" });
  return { top, beam };
}

// ---------------------------------------------------------------------------
// Modelle stellen (siehe ../models.ts)
// ---------------------------------------------------------------------------

/** Möbelstück auf den Boden stellen (Hindernis, anklickbar) */
export function piece(ctx: RoomCtx, name: string, meta: ItemMeta, x: number, z: number, ry = 0, o: ModelOpts = {}, p: PlaceOpts = {}) {
  return ctx.place(item(model(name, o), meta), x, z, ry, p);
}

/** Kleines Ding auf Tisch, Regal oder Wand: kein Hindernis, kein gemalter Schatten */
export function prop(ctx: RoomCtx, name: string, vocab: VocabKey, at: V3, ry = 0, o: ModelOpts = {}) {
  return ctx.place(item(model(name, o), { vocab, block: false, noBlob: true }), at[0], at[2], ry, { y: at[1] });
}

/** Pflanze im Topf: gescannte Pflanze (Set-Teil), Topf aus Keramik oder Terrakotta */
export function potted(name: string, part: number, o: { scale?: number; pot?: THREE.Material; clay?: boolean; w?: number; h?: number; lift?: number } = {}) {
  const g = group();
  const w = o.w ?? 0.4;
  const h = o.h ?? 0.36;
  if (o.clay) g.add(model("planter_pot_clay", { scale: [w / 0.27, h / 0.22, w / 0.26] }));
  else {
    const r = w / 2;
    M(G.lathe(`topf${w},${h}`, [[0, 0], [r * 0.74, 0], [r * 0.8, 0.02], [r, h - 0.02], [r, h], [r * 0.92, h], [r * 0.9, h - 0.05], [0, h - 0.05]], 40), o.pot ?? mat("#f1ece3", { surf: "ceramic" }), [0, 0, 0], undefined, g);
  }
  M(G.cyl(w * 0.44, w * 0.44, 0.02, 24), mat("#3b2c22", { surf: "teddy" }), [0, h - 0.05, 0], undefined, g);
  g.add(model(name, { part, scale: o.scale ?? 1, y: h - 0.07 + (o.lift ?? 0) }));
  return g;
}
