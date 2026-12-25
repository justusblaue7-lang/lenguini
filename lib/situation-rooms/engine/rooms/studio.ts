import * as THREE from "three";
import { B, C, G, M, RB, bake, group, item, mat, glow, rod, tube, type V3 } from "../kit";
import { door, mount, shell } from "../architecture";
import { canvasTex, rng, HAND, SANS, SERIF } from "../textures";
import {
  fresnel,
  standLight,
  cStand,
  sandbag,
  appleBox,
  butterfly,
  vFlat,
  lightingGrid,
  dollyTrack,
  boomMic,
  monitorCart,
  directorsChair,
  chairLabelTex,
  makeupStation,
  flightCase,
  onAirSign,
  cableDrum,
  foldingScreen,
  scriptCoverTexture,
  slateTexture,
  slate,
  slateStripes,
  scriptStack,
  studioWallTexture,
} from "../props-studio";
import type { RoomBuilder } from "../ctx";
import { STORY_WALL, fotoArt, storyWall } from "../walls";
import { picture } from "../props";
import { mobileWhiteboard, boardView, BOARD_ASPECT, besideBoard } from "../props-board";
import { roomShelf, shelfView } from "../props-shelf";
import { SETS, SHIRT_COLORS, STAGE, type SetId } from "../../film";
import { glassesProp, hatProp } from "../film/cast";
import type { StageSpec } from "../film/stage";

/**
 * E – Szenenraum: Halle 1 der Lenguini Film Studios. Im Norden steht das Filmset auf einem Podest
 * vor einem 17 m breiten, gebogenen Prospekt (Translight), der von hinten durch eine Wand aus
 * Flächenleuchten durchleuchtet wird. Welches Set dort steht – Shakespeares Bühne, der verwunschene Wald,
 * Florenz, Fifth Avenue oder die Rocky Mountains –, wer darin spielt und wie die Kamera es zeigt, bestimmt der Lerner
 * (film/stage.ts). Die Kamera fährt auf einer Schiene, ihr Bild läuft live auf den Monitoren der
 * Video Village.
 * Darum herum nur, was ein Drehtag braucht: Lichtgitter und Galerien, Scheinwerfer, Fahnen und
 * Aufheller, Tonangel und Tonwagen, Kamerawagen mit den vier Objektiven der Kamera, die Garderobe
 * mit genau den Kostümen, die man den Darstellern geben kann, die Maske, die Storyboard-Wand, die
 * Tafel mit dem Set des Tages, das Schallschutztor mit Rotlicht.
 */

type Mat = THREE.Material;
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/** Kein Schattenwurf für eine ganze Gruppe (Rigging über den Lichtquellen). */
function noShadows(g: THREE.Object3D) {
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });
}

/** Bemalte Fläche neu zeichnen (Tafel und Disposition wechseln mit dem Set) */
function repaint(tex: THREE.CanvasTexture, w: number, h: number, draw: Draw) {
  const c = tex.image as HTMLCanvasElement;
  const g = c.getContext("2d");
  if (!g) return;
  g.setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
  g.clearRect(0, 0, w, h);
  draw(g, w, h);
  tex.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Halle
// ---------------------------------------------------------------------------

/** Fachwerkbinder unter dem Dach (quer über die Halle) und Pfetten dazwischen */
function roofTrusses(W: number, D: number, H: number, m: Mat) {
  const g = group();
  const yt = H - 0.32;
  const yb = H - 1.12;
  const n = Math.round(W / 2);
  for (const z of [-9, -5, -1, 3, 7]) {
    B(g, W, 0.14, 0.18, m, 0, yt - 0.07, z);
    B(g, W, 0.12, 0.16, m, 0, yb - 0.06, z);
    for (let i = 0; i <= n; i++) {
      const x = -W / 2 + (i * W) / n;
      rod(g, [x, yb, z], [x, yt, z], 0.03, m, 6);
      if (i < n) rod(g, [x, i % 2 ? yt : yb, z], [x + W / n, i % 2 ? yb : yt, z], 0.026, m, 6);
    }
  }
  for (let x = -W / 2 + 2; x < W / 2; x += 4) B(g, 0.1, 0.14, D, m, x, yt + 0.07, 0);
  return g;
}

/**
 * Arbeitsgalerie an der Wand (für Licht und Rigging): Gitterrost auf Konsolen, Geländer mit
 * Knieleiste, Fußleiste. Lokal: Wand bei x = 0, Galerie nach +x, Länge entlang z, Rost bei y = 0.
 */
function catwalk(len: number, m: { grate: Mat; steel: Mat; rail: Mat }) {
  const g = group();
  const w = 0.9;
  B(g, w, 0.05, len, m.grate, w / 2, -0.05, 0);
  B(g, 0.02, 0.14, len, m.steel, w, -0.05, 0);
  for (let z = -len / 2; z <= len / 2 + 0.01; z += 2.5) {
    rod(g, [w, 0, z], [w, 1.1, z], 0.024, m.rail, 8);
    B(g, w, 0.08, 0.07, m.steel, w / 2, -0.13, z);
    rod(g, [0.02, -0.75, z], [w - 0.05, -0.1, z], 0.03, m.steel, 6);
  }
  rod(g, [w, 1.1, -len / 2], [w, 1.1, len / 2], 0.022, m.rail, 8);
  rod(g, [w, 0.55, -len / 2], [w, 0.55, len / 2], 0.016, m.rail, 8);
  return g;
}

/** Steigleiter mit Rückenschutz von der Galerie zum Boden. Lokal: Wand bei z = 0, Leiter nach +z. */
function cageLadder(h: number, m: { steel: Mat }) {
  const g = group();
  for (const s of [-1, 1]) rod(g, [s * 0.22, 0, 0.18], [s * 0.22, h + 1.0, 0.18], 0.022, m.steel, 6);
  for (let y = 0.3; y < h; y += 0.28) rod(g, [-0.22, y, 0.18], [0.22, y, 0.18], 0.012, m.steel, 5);
  for (let y = 2.3; y <= h + 1.0; y += 0.9) M(G.torus(0.36, 0.014, 5, 20, Math.PI), m.steel, [0, y, 0.18], [Math.PI / 2, 0, 0], g);
  for (const a of [-0.9, 0, 0.9]) rod(g, [Math.sin(a) * 0.36, 2.3, 0.18 + Math.cos(a) * 0.36], [Math.sin(a) * 0.36, h + 1.0, 0.18 + Math.cos(a) * 0.36], 0.01, m.steel, 4);
  return g;
}

/**
 * Rückleuchtwand des Prospekts: Traversentürme auf einem Bogen hinter dem Prospekt, dazwischen
 * Rohre mit Flächenleuchten, die den bedruckten Stoff von hinten gleichmäßig durchleuchten.
 */
function backlightRig(m: { truss: Mat; black: Mat; panel: Mat }) {
  const g = group();
  const { cx, cz, span } = STAGE.backing;
  const R = 12.35;
  const n = 8;
  const th0 = Math.PI - span / 2;
  const at = (th: number, r = R): [number, number] => [cx + r * Math.sin(th), cz + r * Math.cos(th)];
  const top = 8.3;
  for (let i = 0; i <= n; i++) {
    const th = th0 + (i / n) * span;
    const [x, z] = at(th);
    const tw = group(g, [x, 0, z], th);
    const s = 0.15;
    for (const [a, b] of [
      [-s, -s],
      [s, -s],
      [s, s],
      [-s, s],
    ])
      rod(tw, [a, 0, b], [a, top, b], 0.024, m.truss, 6);
    for (let y = 0.1; y < top - 0.5; y += 0.6)
      for (const b of [-s, s]) {
        rod(tw, [-s, y, b], [s, y + 0.3, b], 0.011, m.truss, 4);
        rod(tw, [s, y + 0.3, b], [-s, y + 0.6, b], 0.011, m.truss, 4);
      }
    B(tw, 0.7, 0.03, 0.7, m.black, 0, 0, 0);
  }
  for (const y of [1.5, 3.4, 5.3, 7.2]) {
    for (let i = 0; i < n; i++) {
      const a = at(th0 + (i / n) * span, R - 0.17);
      const b = at(th0 + ((i + 1) / n) * span, R - 0.17);
      rod(g, [a[0], y + 0.3, a[1]], [b[0], y + 0.3, b[1]], 0.024, m.truss, 8);
      for (const f of [0.28, 0.72]) {
        const th = th0 + ((i + f) / n) * span;
        const [px, pz] = at(th, R - 0.3);
        const pg = group(g, [px, y, pz], th + Math.PI);
        RB(pg, 1.05, 0.5, 0.08, 0.01, m.black, 0, -0.25, 0);
        M(G.plane(0.97, 0.42), m.panel, [0, 0, 0.042], undefined, pg, { soft: true, noShadow: true, noPick: true });
        rod(pg, [0, 0.25, 0], [0, 0.3, -0.12], 0.014, m.black, 6);
      }
    }
  }
  return g;
}

/** Schallschutztor (Schiebetor vor der Wand) mit Laufschiene, Rippen und Schlupftür. Vorderseite +z. */
function stageDoor(m: { steel: Mat; dark: Mat; rail: Mat; handle: Mat }) {
  const g = group();
  const w = 6.2;
  const h = 6.4;
  B(g, w, h, 0.22, m.steel, 0, 0.02, 0.11);
  for (let y = 0.6; y < h; y += 0.6) B(g, w - 0.1, 0.05, 0.04, m.dark, 0, y, 0.24);
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) B(g, 0.1, h, 0.05, m.dark, x, 0.02, 0.245);
  // Laufschiene oben über die halbe Wand, Rollen
  B(g, w * 2.1, 0.22, 0.18, m.rail, -w * 0.55, h + 0.1, 0.09);
  for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) M(G.cyl(0.12, 0.12, 0.1, 18), m.dark, [x, h + 0.08, 0.2], [Math.PI / 2, 0, 0], g);
  // Schlupftür mit Griff
  B(g, 1.05, 2.25, 0.02, m.dark, 1.6, 0.02, 0.24);
  B(g, 0.03, 0.3, 0.05, m.handle, 1.2, 1.0, 0.28);
  // Bügelgriff des Tores
  rod(g, [-w / 2 + 0.3, 1.0, 0.25], [-w / 2 + 0.3, 1.0, 0.36], 0.025, m.handle, 8);
  rod(g, [-w / 2 + 0.3, 1.6, 0.25], [-w / 2 + 0.3, 1.6, 0.36], 0.025, m.handle, 8);
  rod(g, [-w / 2 + 0.3, 1.0, 0.36], [-w / 2 + 0.3, 1.6, 0.36], 0.025, m.handle, 8);
  return g;
}

/** Fluchtwegschild (grün, Rettungszeichen mit laufender Figur und Pfeil), selbstleuchtend */
function exitSign() {
  const tex = canvasTex(
    640,
    320,
    (c, w, h) => {
      c.fillStyle = "#0d7a3e";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#ffffff";
      c.strokeStyle = "#ffffff";
      c.lineCap = "round";
      c.lineJoin = "round";
      // Tür
      c.fillRect(392, 52, 196, 216);
      c.fillStyle = "#0d7a3e";
      c.fillRect(410, 70, 160, 198);
      // laufende Figur
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(262, 78, 26, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = 30;
      c.beginPath();
      c.moveTo(250, 118);
      c.lineTo(216, 200);
      c.moveTo(250, 118);
      c.lineTo(310, 150);
      c.lineTo(352, 128);
      c.moveTo(250, 118);
      c.lineTo(196, 140);
      c.lineTo(168, 176);
      c.moveTo(216, 200);
      c.lineTo(270, 232);
      c.lineTo(262, 286);
      c.moveTo(216, 200);
      c.lineTo(168, 250);
      c.lineTo(122, 246);
      c.stroke();
      // Pfeil
      c.lineWidth = 24;
      c.beginPath();
      c.moveTo(118, 70);
      c.lineTo(40, 70);
      c.moveTo(70, 40);
      c.lineTo(40, 70);
      c.lineTo(70, 100);
      c.stroke();
    },
    { wrap: false },
  );
  const g = group();
  B(g, 0.44, 0.24, 0.06, mat("#e8e4dc", { surf: "plastic" }), 0, -0.12, 0.03);
  M(G.plane(0.4, 0.2), glow("#ffffff", { map: tex, hdr: 1.35 }), [0, 0, 0.061], undefined, g, { soft: true, noPick: true });
  return g;
}

/** Feuerlöscher im Wandhalter mit Hinweisschild darüber */
function extinguisher() {
  const g = group();
  const red = mat("#b4231c", { surf: "lacquer" });
  const black = mat("#1c1a19", { surf: "plastic" });
  C(g, 0.085, 0.085, 0.5, red, 0, 0.15, 0.1, 24);
  M(G.sph(0.085, 20, 10), red, [0, 0.65, 0.1], undefined, g, { scale: [1, 0.55, 1] });
  C(g, 0.025, 0.025, 0.08, black, 0, 0.72, 0.1, 12);
  B(g, 0.12, 0.025, 0.03, black, 0.03, 0.79, 0.1);
  M(tube("loeschschlauch", [[0.02, 0.76, 0.12], [0.11, 0.66, 0.16], [0.1, 0.35, 0.16], [0.06, 0.22, 0.17]], 0.011, 20), black, [0, 0, 0], undefined, g);
  B(g, 0.06, 0.32, 0.02, black, 0, 0.3, 0.0);
  const tex = canvasTex(
    256,
    256,
    (c, w, h) => {
      c.fillStyle = "#c8102e";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#ffffff";
      c.fillRect(104, 92, 48, 128);
      c.beginPath();
      c.arc(128, 92, 24, Math.PI, 0);
      c.fill();
      c.fillRect(120, 46, 16, 26);
      c.fillRect(136, 50, 52, 12);
      c.beginPath();
      c.moveTo(188, 44);
      c.lineTo(214, 34);
      c.lineTo(214, 76);
      c.lineTo(188, 66);
      c.fill();
    },
    { wrap: false },
  );
  M(G.plane(0.2, 0.2), mat("#ffffff", { map: tex }), [0, 1.12, 0.005], undefined, g);
  return g;
}

// ---------------------------------------------------------------------------
// Kamera, Ton, Video Village
// ---------------------------------------------------------------------------

/** Gravur auf dem Objektiv („35 mm“) */
function lensTag(f: number) {
  return mat("#ffffff", {
    map: canvasTex(
      256,
      96,
      (c, w, h) => {
        c.fillStyle = "#151312";
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#f2ede4";
        c.font = `700 64px ${SANS}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(`${f}`, w * 0.42, h / 2 + 3);
        c.fillStyle = "#F26A21";
        c.font = `600 30px ${SANS}`;
        c.fillText("mm", w * 0.8, h / 2 + 8);
      },
      { wrap: false },
    ),
  });
}

/**
 * Kamerawagen des Kameraassistenten: zwei Ablagen, Schiebebügel, oben der offene Objektivkoffer mit
 * genau den vier Festbrennweiten der Kamera (24, 35, 50, 85 mm), dazu ein kleiner Monitor mit dem
 * Kamerabild, Akkus und Schärfering-Markierungen. Vorderseite +z.
 */
function lensCart(feed: Mat, m: { black: Mat; alu: Mat; tire: Mat; foam: Mat; glass: Mat; accent: Mat }) {
  const g = group();
  const w = 0.92;
  const d = 0.58;
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04])
    for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) {
      C(g, 0.016, 0.016, 0.86, m.alu, x, 0.1, z, 10);
      M(G.cyl(0.05, 0.05, 0.035, 16), m.tire, [x, 0.05, z], [0, 0, Math.PI / 2], g);
    }
  for (const y of [0.2, 0.92]) B(g, w, 0.03, d, m.black, 0, y, 0);
  rod(g, [-w / 2, 0.95, -d / 2 - 0.02], [-w / 2, 1.12, -d / 2 - 0.08], 0.014, m.alu);
  rod(g, [w / 2, 0.95, -d / 2 - 0.02], [w / 2, 1.12, -d / 2 - 0.08], 0.014, m.alu);
  rod(g, [-w / 2, 1.12, -d / 2 - 0.08], [w / 2, 1.12, -d / 2 - 0.08], 0.016, m.accent);
  // Objektivkoffer, Deckel offen
  const box = group(g, [-0.12, 0.95, 0.03]);
  RB(box, 0.56, 0.16, 0.38, 0.01, m.black, 0, 0, 0);
  B(box, 0.53, 0.012, 0.35, m.foam, 0, 0.145, 0);
  const lid = group(box, [0, 0.16, -0.19]);
  lid.rotation.x = -1.95;
  RB(lid, 0.56, 0.05, 0.38, 0.01, m.black, 0, 0, 0.19);
  B(lid, 0.53, 0.01, 0.35, m.foam, 0, 0.05, 0.19);
  ([24, 35, 50, 85] as const).forEach((f, i) => {
    const x = -0.195 + i * 0.13;
    const len = f === 24 ? 0.1 : f === 35 ? 0.11 : f === 50 ? 0.105 : 0.13;
    const r = f === 85 ? 0.047 : 0.043;
    C(box, r, r, len, m.black, x, 0.08, 0.03, 26);
    for (const y of [0.11, 0.135]) C(box, r + 0.004, r + 0.004, 0.012, m.alu, x, 0.08 + y * (len / 0.13) * 0.6, 0.03, 26);
    M(G.circle(r * 0.82, 24), m.glass, [x, 0.081 + len, 0.03], [-Math.PI / 2, 0, 0], box, { noPick: true });
    // Beschriftung vorn am Schaumstoff
    M(G.plane(0.1, 0.0375), lensTag(f), [x, 0.12, 0.191], undefined, box);
  });
  // Monitor mit dem Kamerabild
  const mon = group(g, [0.3, 0.95, -0.05]);
  rod(mon, [0, 0, 0], [0, 0.22, 0], 0.012, m.alu);
  const scr = group(mon, [0, 0.3, 0]);
  scr.rotation.y = -0.35;
  RB(scr, 0.25, 0.155, 0.03, 0.006, m.black, 0, -0.0775, 0);
  M(G.plane(0.23, 0.13), feed, [0, 0, 0.016], undefined, scr, { soft: true, noPick: true });
  // Akkus auf der unteren Ablage
  for (let k = 0; k < 4; k++) RB(g, 0.09, 0.13, 0.05, 0.008, m.alu, -0.32 + k * 0.1, 0.23, 0.1);
  RB(g, 0.3, 0.12, 0.22, 0.01, m.black, 0.22, 0.23, -0.05);
  return g;
}

/** Tonwagen: Mischpult und Recorder, Funkempfänger, Kopfhörer, Kabeltrommeln unten. Vorderseite +z. */
function soundCart(m: { black: Mat; steel: Mat; tire: Mat; body: Mat; knob: Mat[]; cable: Mat }) {
  const g = group();
  for (const x of [-0.42, 0.42])
    for (const z of [-0.26, 0.26]) {
      C(g, 0.015, 0.015, 0.92, m.steel, x, 0.08, z, 10);
      M(G.cyl(0.045, 0.045, 0.03, 14), m.tire, [x, 0.045, z], [Math.PI / 2, 0, 0], g);
    }
  for (const y of [0.2, 0.62, 0.98]) B(g, 0.92, 0.03, 0.6, m.black, 0, y, 0);
  const mixer = group(g, [0, 1.01, 0.04]);
  mixer.rotation.x = -0.25;
  B(mixer, 0.66, 0.06, 0.4, m.body, 0, 0, 0);
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 3; j++) M(G.cyl(0.009, 0.009, 0.018, 10), m.knob[j], [-0.27 + i * 0.06, 0.07, -0.13 + j * 0.06], undefined, mixer);
  for (let i = 0; i < 10; i++) B(mixer, 0.012, 0.012, 0.08, m.steel, -0.27 + i * 0.06, 0.06, 0.11);
  // Empfänger im Rahmen über dem Pult
  rod(g, [-0.42, 0.98, -0.28], [-0.42, 1.42, -0.28], 0.014, m.steel);
  rod(g, [0.42, 0.98, -0.28], [0.42, 1.42, -0.28], 0.014, m.steel);
  B(g, 0.86, 0.025, 0.06, m.steel, 0, 1.4, -0.28);
  for (let k = 0; k < 4; k++) {
    RB(g, 0.17, 0.12, 0.06, 0.008, m.body, -0.3 + k * 0.2, 1.24, -0.27);
    rod(g, [-0.27 + k * 0.2, 1.36, -0.27], [-0.26 + k * 0.2, 1.52, -0.29], 0.004, m.black, 5);
  }
  // Recorder und Kopfhörer
  RB(g, 0.3, 0.1, 0.24, 0.01, m.body, -0.2, 0.65, 0);
  const hp = group(g, [0.28, 1.02, -0.18]);
  hp.rotation.set(0.4, 0.3, 0);
  M(G.torus(0.085, 0.01, 8, 28, Math.PI), m.black, [0, 0, 0], undefined, hp);
  for (const k of [-1, 1]) M(G.cyl(0.042, 0.042, 0.03, 18), m.black, [k * 0.085, 0, 0], [0, 0, Math.PI / 2], hp);
  for (const x of [-0.2, 0.2]) {
    const ax = group(g, [x, 0.38, 0]);
    ax.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) M(G.cyl(0.14, 0.14, 0.015, 24), m.steel, [0, s * 0.07, 0], undefined, ax);
    M(G.cyl(0.1, 0.1, 0.13, 24), m.cable, [0, 0, 0], undefined, ax);
  }
  return g;
}

/** Disposition (Tagesplan) des Drehtags – wechselt mit dem Set */
function callSheetDraw(t: (de: string, en: string) => string, set: SetId): Draw {
  const s = SETS.find((x) => x.id === set) ?? SETS[0];
  return (c, w, h) => {
    c.fillStyle = "#fbf8f2";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#1C120C";
    c.font = `800 46px ${SANS}`;
    c.fillText("LENGUINI FILM STUDIOS", 56, 96);
    c.font = `600 30px ${SANS}`;
    c.fillStyle = "#C65220";
    c.fillText(t("TAGESDISPOSITION · DREHTAG 1", "CALL SHEET · DAY 1"), 56, 146);
    c.fillStyle = "#1C120C";
    c.fillRect(56, 172, w - 112, 4);
    const rows: [string, string][] = [
      [t("Halle", "Stage"), "1"],
      [t("Motiv", "Location"), t(s.name.de, s.name.en)],
      [t("Szene", "Scene"), "1"],
      [t("Drehbeginn", "Call time"), "07:30"],
      [t("Regie", "Director"), "Lenguini"],
      [t("Kamera", "Camera"), t("A-Kamera am Kran", "A camera on the crane")],
    ];
    rows.forEach(([k, v], i) => {
      const y = 240 + i * 74;
      c.font = `600 30px ${SANS}`;
      c.fillStyle = "rgba(28,18,12,0.55)";
      c.fillText(k.toUpperCase(), 56, y);
      c.font = `600 38px ${SERIF}`;
      c.fillStyle = "#1C120C";
      c.fillText(v, 340, y);
      c.fillStyle = "rgba(28,18,12,0.12)";
      c.fillRect(56, y + 22, w - 112, 2);
    });
    c.font = `500 34px ${HAND}`;
    c.fillStyle = "#2b4c7e";
    c.fillText(t("Ruhe bei Rotlicht!", "Quiet when the red light is on!"), 56, h - 70);
  };
}

/** Tafel am Set: Set des Tages mit Kreide */
function setBoardDraw(t: (de: string, en: string) => string, set: SetId): Draw {
  const s = SETS.find((x) => x.id === set) ?? SETS[0];
  return (c, w, h) => {
    c.fillStyle = "#26302b";
    c.fillRect(0, 0, w, h);
    const r = rng(9);
    // Wischspuren
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(230,236,226,${0.015 + r() * 0.03})`;
      c.beginPath();
      c.ellipse(r() * w, r() * h, 40 + r() * 140, 8 + r() * 30, r() * 3, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "rgba(240,238,228,0.92)";
    c.textAlign = "center";
    c.font = `700 40px ${SANS}`;
    c.fillText(t("HALLE 1 · HEUTE AM SET", "STAGE 1 · ON SET TODAY"), w / 2, 92);
    c.fillRect(w * 0.2, 118, w * 0.6, 3);
    let size = 150;
    const name = t(s.name.de, s.name.en);
    c.font = `600 ${size}px ${HAND}`;
    while (c.measureText(name).width > w * 0.86 && size > 60) {
      size -= 6;
      c.font = `600 ${size}px ${HAND}`;
    }
    c.fillText(name, w / 2, 300);
    c.font = `500 44px ${HAND}`;
    c.fillStyle = "rgba(240,238,228,0.75)";
    c.fillText(t("Szene 1 · Einstellung 1 · Take 1", "Scene 1 · Shot 1 · Take 1"), w / 2, 430);
    c.strokeStyle = "rgba(242,106,33,0.85)";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(w * 0.24, 470);
    c.quadraticCurveTo(w / 2, 490, w * 0.76, 466);
    c.stroke();
    c.font = `500 36px ${HAND}`;
    c.fillStyle = "rgba(240,238,228,0.6)";
    c.fillText(t("Ruhe bitte – wir drehen!", "Quiet please – we’re rolling!"), w / 2, 620);
  };
}

// ---------------------------------------------------------------------------
// Garderobe
// ---------------------------------------------------------------------------

/** Umriss eines Oberteils von vorn (Schulter bei y = 0, nach unten), Breite ~0,5 m */
function shirtShape() {
  const s = new THREE.Shape();
  const p: [number, number][] = [
    [-0.075, 0],
    [-0.2, -0.035],
    [-0.31, -0.13],
    [-0.26, -0.22],
    [-0.19, -0.17],
    [-0.195, -0.66],
    [0.195, -0.66],
    [0.19, -0.17],
    [0.26, -0.22],
    [0.31, -0.13],
    [0.2, -0.035],
    [0.075, 0],
    [0, -0.06],
  ];
  s.moveTo(...p[0]);
  p.slice(1).forEach((q) => s.lineTo(...q));
  s.closePath();
  return s;
}

/** Stoffmuster für die Oberteile (UVs in Metern) */
function fabric(hex: string, second: string, pattern: "plain" | "stripes" | "check") {
  if (pattern === "plain") return mat(hex, { surf: "linen" });
  const tex = canvasTex(
    256,
    256,
    (c, w, h) => {
      c.fillStyle = hex;
      c.fillRect(0, 0, w, h);
      c.fillStyle = second;
      if (pattern === "stripes") {
        for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 26);
      } else {
        c.globalAlpha = 0.55;
        for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 22, h);
        for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 22);
        c.globalAlpha = 1;
      }
    },
    { repeat: [8, 8] },
  );
  return mat("#ffffff", { map: tex, surf: "linen" });
}

/**
 * Kostümstange der Produktion: die acht Farben, aus denen man Oberteile für die Darsteller wählt
 * (einige gestreift oder kariert), auf Bügeln, darunter die Schuhe. Stange entlang x, vorn +z.
 */
function wardrobeRail(m: { metal: Mat; tire: Mat; hanger: Mat; shoe: Mat; tag: Mat }) {
  const g = group();
  const w = 1.7;
  for (const s of [-1, 1]) {
    C(g, 0.016, 0.016, 1.72, m.metal, s * w / 2, 0.08, 0, 10);
    rod(g, [s * w / 2, 0.08, -0.26], [s * w / 2, 0.08, 0.26], 0.016, m.metal);
    for (const z of [-0.26, 0.26]) M(G.cyl(0.04, 0.04, 0.03, 14), m.tire, [s * w / 2, 0.04, z], [0, 0, Math.PI / 2], g);
  }
  rod(g, [-w / 2, 1.8, 0], [w / 2, 1.8, 0], 0.016, m.metal);
  B(g, w, 0.02, 0.42, m.metal, 0, 0.22, 0);
  const shape = new THREE.ExtrudeGeometry(shirtShape(), { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 4 });
  const geo = G.custom("garderobe-hemd", () => shape);
  const patterns: ("plain" | "stripes" | "check")[] = ["plain", "plain", "stripes", "plain", "check", "plain", "stripes", "plain"];
  SHIRT_COLORS.forEach((c, i) => {
    const x = -w / 2 + 0.16 + (i * (w - 0.32)) / (SHIRT_COLORS.length - 1);
    // Bügel
    M(G.torus(0.028, 0.004, 6, 12, Math.PI * 1.4), m.hanger, [x, 1.82, 0], [0, Math.PI / 2, 0], g);
    rod(g, [x, 1.79, 0], [x, 1.76, 0], 0.004, m.hanger);
    rod(g, [x, 1.74, -0.2], [x, 1.76, 0], 0.006, m.hanger);
    rod(g, [x, 1.74, 0.2], [x, 1.76, 0], 0.006, m.hanger);
    // Oberteil hängt quer zur Stange, leicht gedreht; Kragen in der Kontrastfarbe
    const sh = M(geo, fabric(c.hex, c.second, patterns[i]), [x - 0.009, 1.75, 0], [0, Math.PI / 2 + (i % 2 ? 0.12 : -0.1), 0], g);
    sh.castShadow = true;
    M(G.torus(0.06, 0.012, 6, 16, Math.PI), mat(c.trim, { surf: "linen" }), [x, 1.745, 0], [Math.PI, Math.PI / 2, 0], g);
    // Kärtchen mit Rollenname am Bügel
    if (i % 3 === 0) M(G.plane(0.05, 0.07), m.tag, [x + 0.012, 1.7, 0.16], [0, Math.PI / 2, 0], g);
  });
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) RB(g, 0.09, 0.07, 0.25, 0.03, m.shoe, -0.5 + k * 0.32 + s * 0.055, 0.24, 0.04);
  return g;
}

/**
 * Hutablage an der Wand: Brett mit Hutköpfen, darauf die sechs Hüte der Garderobe (Filzhut,
 * Strohhut, Cowboyhut, Tropenhelm, Baskenmütze, Wollmütze). Lokal: Wand bei z = 0, nach +z.
 */
function hatShelf(m: { wood: Mat; stand: Mat; label: (s: string) => Mat }, t: (de: string, en: string) => string) {
  const g = group();
  const ids = ["fedora", "boater", "cowboy", "pith", "beret", "beanie"] as const;
  const names = [t("Filzhut", "Fedora"), t("Strohhut", "Straw hat"), t("Cowboyhut", "Cowboy hat"), t("Tropenhelm", "Pith helmet"), t("Baskenmütze", "Beret"), t("Wollmütze", "Beanie")];
  const w = 3.1;
  for (const y of [0, 0.62]) {
    B(g, w, 0.035, 0.36, m.wood, 0, y, 0.18);
    for (const x of [-w / 2 + 0.1, 0, w / 2 - 0.1]) rod(g, [x, y - 0.01, 0.02], [x, y - 0.2, 0.02], 0.012, m.stand, 6);
  }
  ids.forEach((id, i) => {
    const row = i < 3 ? 0 : 1;
    const x = -w / 2 + 0.52 + (i % 3) * 1.03;
    const y = row * 0.62 + 0.035;
    // Hutkopf (Ständer)
    C(g, 0.022, 0.05, 0.16, m.stand, x, y, 0.2, 14);
    M(G.sph(0.082, 18, 12), m.stand, [x, y + 0.21, 0.2], undefined, g, { scale: [1, 0.9, 1.05] });
    const h = hatProp(id);
    if (h) {
      h.position.set(x, y + 0.2, 0.2);
      h.rotation.y = (i % 2 ? -0.25 : 0.3) + Math.PI * 0.12;
      g.add(h);
    }
    M(G.plane(0.34, 0.06), m.label(names[i]), [x, y - 0.0, 0.362], undefined, g);
  });
  return g;
}

/** Zubehörtisch der Garderobe: Sonnenbrille, runde Brille, Schal, Halstuch, Fliege */
function accessoryTable(m: { top: Mat; legs: Mat; felt: Mat }) {
  const g = group();
  B(g, 1.1, 0.035, 0.55, m.top, 0, 0.74, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(g, 0.016, 0.016, 0.74, m.legs, sx * 0.5, 0, sz * 0.23, 10);
  B(g, 1.0, 0.006, 0.46, m.felt, 0, 0.775, 0);
  const y = 0.781;
  ([["sun", -0.32], ["round", -0.06]] as const).forEach(([id, x]) => {
    const gl = glassesProp(id);
    if (!gl) return;
    gl.position.set(x, y - 0.17, 0.02);
    gl.rotation.y = 0.2;
    g.add(gl);
  });
  // Schal (gerollt), Halstuch (gefaltetes Dreieck), Fliege
  const scarf = mat("#8B2E2A", { surf: "teddy" });
  M(G.cyl(0.035, 0.035, 0.3, 16), scarf, [0.2, y + 0.035, -0.08], [0, 0.3, Math.PI / 2], g);
  M(tube("schalende", [[0.33, y + 0.035, -0.06], [0.4, y + 0.01, 0.0], [0.42, y + 0.005, 0.12]], 0.022, 12), scarf, [0, 0, 0], undefined, g);
  const tri = new THREE.Shape([new THREE.Vector2(-0.12, 0), new THREE.Vector2(0.12, 0), new THREE.Vector2(0, -0.13)]);
  M(G.custom("halstuch", () => new THREE.ShapeGeometry(tri)), mat("#C3462B", { surf: "linen", side: THREE.DoubleSide }), [0.15, y + 0.003, 0.14], [-Math.PI / 2, 0, 0.4], g);
  const bow = group(g, [-0.3, y + 0.015, 0.16]);
  for (const s of [-1, 1]) M(G.cone(0.03, 0.06, 4), mat("#1F2C4E", { surf: "velvet" }), [s * 0.03, 0, 0], [0, 0, (s * Math.PI) / 2], bow);
  M(G.sph(0.012, 10, 8), mat("#1F2C4E", { surf: "velvet" }), [0, 0, 0], undefined, bow);
  return g;
}

// ---------------------------------------------------------------------------
// Die Halle
// ---------------------------------------------------------------------------

export const buildStudio: RoomBuilder = (ctx) => {
  const { t } = ctx;
  const W = 26;
  const D = 22;
  const H = 12;
  const S = { w: W, d: D };
  // Wände: Schallschutzpaneele mit Schraubpunkten
  ctx.wall.map = studioWallTexture();
  const sh = shell({ w: W, d: D, h: H, wall: ctx.wall, floor: ctx.floor, ceiling: mat("#1d1a18"), wallTile: 4.8, floorTile: 6 });
  // Das „Sonnenlicht“ ist hier das Licht aus dem Gitter: Hülle und Dach werfen keinen Schatten
  sh.group.remove(sh.ceiling);
  sh.walls.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = false;
  });
  ctx.root.add(sh.group);
  const ceil = group();
  M(G.box(W + 0.6, 0.25, D + 0.6), mat("#1d1a18"), [0, H + 0.125, 0], undefined, ceil, { noShadow: true });
  ctx.root.add(item(ceil, { vocab: "ceiling", block: false, noBlob: true }));

  // Materialien
  const black = mat("#24201e");
  const alu = mat("#b7b4ae", { surf: "metal" });
  const steel = mat("#6f6a66", { surf: "steel" });
  const galv = mat("#8f8c87", { surf: "steel" });
  const lens = glow("#fff1da", { hdr: 2.6 });
  const rig = { black, alu, lens };
  const cable = mat("#1b1817", { surf: "rubber" });
  const cloth = mat("#141211", { side: THREE.DoubleSide, surf: "linen" });
  const bag = mat("#8a6a3e", { surf: "linen" });
  const strap = mat("#3b2c1f", { surf: "leather" });
  const wood = mat("#c9a274", { surf: "wood" });
  const tire = mat("#2b2624", { surf: "rubber" });
  const cream = mat("#efe6d6");
  const white = mat("#f4f0ea");
  const orange = mat("#F26A21");
  const bagM = { bag, strap };

  const roof = roofTrusses(W, D, H, galv);
  noShadows(roof);
  ctx.place(item(roof, { vocab: "beam", block: false, noBlob: true }), 0, 0, 0);

  // Arbeitsgalerien an Ost- und Westwand, Steigleiter nach unten
  const GY = 6.4;
  const cwM = { grate: mat("#4f4c48", { surf: "steel" }), steel: galv, rail: mat("#d8a43a", { surf: "lacquer" }) };
  for (const s of [-1, 1] as const) {
    const cw = catwalk(D - 1.2, cwM);
    noShadows(cw);
    ctx.place(item(cw, { vocab: "catwalk", block: false, noBlob: true }), s * (W / 2), 0, s < 0 ? 0 : Math.PI, { y: GY });
    // Seitenlicht von der Galerie aufs Set
    for (const z of [-6.4, -3.6, -0.8]) {
      const x = s * (W / 2 - 0.75);
      const dx = 0 - x;
      const dz = -3.6 - z;
      const f = fresnel(0.9, Math.atan2(GY + 0.9 - 1.6, Math.hypot(dx, dz)), rig);
      const lg = group(undefined, [0, 0, 0], Math.atan2(dx, dz));
      lg.add(f);
      noShadows(lg);
      ctx.place(item(lg, { vocab: "spotlight", block: false, noBlob: true }), x, z, Math.atan2(dx, dz), { y: GY + 1.25 });
    }
  }
  const ladder = cageLadder(GY, { steel: galv });
  noShadows(ladder);
  mount(ctx.root, item(ladder, { vocab: "ladder", block: false, noBlob: true }), S, "w", 9.6, 0);

  // -------------------------------------------------------------------------
  // Filmset: Podest, Prospekt, Kulisse, Darsteller, Kamerakran (film/stage.ts)
  // -------------------------------------------------------------------------
  const boardTex = canvasTex(1000, 720, setBoardDraw(t, "florenz"), { wrap: false });
  const sheetTex = canvasTex(900, 1200, callSheetDraw(t, "florenz"), { wrap: false });
  // A-Kamera: folgt der Kamera am Kran; B-Kamera filmt das Making-of von der Ostgalerie
  const feedA = ctx.feed({ eye: [0, 1.6, 3.0], look: [0, 1.4, -4.0], fov: 30 });
  const feedB = ctx.feed({ eye: [11.2, GY + 1.7, 2.4], look: [-0.5, 1.2, -4.2], fov: 42 });
  const filmSpec: StageSpec = {
    feed: feedA,
    board: (id) => {
      repaint(boardTex, 1000, 720, setBoardDraw(t, id));
      repaint(sheetTex, 900, 1200, callSheetDraw(t, id));
      ctx.invalidate();
    },
  };
  const stage = ctx.stage(filmSpec);
  ctx.plan({ x0: -STAGE.half, z0: STAGE.tank, x1: STAGE.half, z1: STAGE.front, kind: "stage" });
  ctx.spot("kamera", stage.rigRoot, { eye: [2.5, 1.85, 7.4], look: [0.0, 1.55, 2.4], follow: [0, 2.05, -0.1] });

  // Rückleuchtwand hinter dem Prospekt
  const backlight = backlightRig({ truss: galv, black, panel: glow("#fff4e4", { hdr: 1.5 }) });
  noShadows(backlight);
  ctx.place(item(backlight, { vocab: "scaffold", block: false, noBlob: true }), 0, 0, 0);
  // hinter den Prospekt geht niemand
  for (const s of [-1, 1]) ctx.block(Math.min(s * 8.2, s * 9.9), -10.6, Math.max(s * 8.2, s * 9.9), -4.4);

  // Kante des Podests: weißes Klebeband, Stufe
  const edge = group();
  B(edge, STAGE.half * 2, 0.004, 0.05, white, 0, STAGE.y, STAGE.front + 0.03);
  B(edge, STAGE.half * 2, 0.03, 0.004, white, 0, STAGE.y - 0.04, STAGE.front - 0.003);
  ctx.place(item(edge, { vocab: "stage", block: false, noBlob: true }), 0, 0, 0);
  const steps = group();
  B(steps, 1.2, 0.15, 0.34, black, 0, 0, 0.17);
  B(steps, 1.2, 0.004, 0.04, white, 0, 0.15, 0.31);
  ctx.place(item(steps, { vocab: "stairs", block: false, noBlob: true }), -3.4, STAGE.front, 0);

  // Tafel mit dem Set des Tages
  const easel = group();
  rod(easel, [-0.42, 0, 0.16], [-0.31, 1.92, -0.02], 0.02, wood);
  rod(easel, [0.42, 0, 0.16], [0.31, 1.92, -0.02], 0.02, wood);
  rod(easel, [0, 0, -0.55], [0, 1.86, -0.06], 0.018, wood);
  B(easel, 0.92, 0.04, 0.07, wood, 0, 0.9, 0.11);
  const bd = group(easel, [0, 1.3, 0.1]);
  bd.rotation.x = -0.08;
  RB(bd, 1.06, 0.78, 0.03, 0.006, wood, 0, -0.39, -0.016);
  M(G.plane(1.0, 0.72), mat("#ffffff", { map: boardTex, surf: "matte" }), [0, 0, 0.001], undefined, bd);
  ctx.place(item(easel, { vocab: "chalkboard" }), 6.4, -0.9, -0.32);

  // -------------------------------------------------------------------------
  // Kamera: Schiene, Kamerawagen des Assistenten
  // -------------------------------------------------------------------------
  const T = STAGE.track;
  const railLen = T.z1 - T.z0 + 1.3;
  ctx.place(item(dollyTrack(railLen, { rail: alu, tie: mat("#8a6a46", { surf: "wood" }) }), { vocab: "track", block: false }), T.x, (T.z0 + T.z1) / 2 + 0.2, Math.PI / 2);
  ctx.block(T.x - 0.5, T.z0 - 0.5, T.x + 0.5, T.z1 + 0.85);
  const feedMat = glow("#ffffff", { map: feedA, hdr: 1.0 });
  const cart = lensCart(feedMat, { black, alu, tire, foam: mat("#2e2b29", { surf: "velvet" }), glass: mat("#3a4a5c", { surf: "glass" }), accent: orange });
  ctx.place(item(cart, { vocab: "lens" }), 1.75, 1.2, -Math.PI / 2 + 0.25);
  // Apfelkisten für den Kameramann am Ende der Schiene
  const boxes = group();
  const appleM = { wood, hole: black };
  boxes.add(appleBox(0.6, 0.2, 0.3, appleM));
  const half = appleBox(0.6, 0.1, 0.3, appleM);
  half.position.set(0.02, 0.2, 0);
  half.rotation.y = 0.08;
  boxes.add(half);
  ctx.place(item(boxes, { vocab: "set" }), 1.3, 8.6, 0.25);

  // -------------------------------------------------------------------------
  // Licht: Gitter, Scheinwerfer auf Stativen, Fahnen, Aufheller, Overhead-Seide
  // -------------------------------------------------------------------------
  const lamps: { x: number; z: number; yaw: number; tilt: number; s?: number }[] = [];
  for (const x of [-6, -3, 0, 3, 6]) lamps.push({ x, z: 4, yaw: Math.PI + x * 0.02, tilt: 0.92 });
  for (const x of [-6, -2, 2, 6]) lamps.push({ x, z: 0, yaw: Math.PI, tilt: 1.3, s: 0.85 });
  for (const x of [-4.5, -1.5, 1.5, 4.5]) lamps.push({ x, z: -4, yaw: x * 0.04, tilt: 1.02, s: 0.9 });
  lamps.push({ x: 8, z: 2, yaw: -Math.PI / 2 - 0.5, tilt: 0.95, s: 0.8 }, { x: -8, z: 2, yaw: Math.PI / 2 + 0.5, tilt: 0.95, s: 0.8 });
  const grid = lightingGrid(18, 12, 2, lamps, { ...rig, cable });
  noShadows(grid);
  ctx.place(item(grid, { vocab: "lightingGrid", block: false, noBlob: true }), 0, -3.5, 0, { y: 9.6 });
  // Overhead-Seide über der Spielfläche (unter den Flutern des Gitters)
  const bf = butterfly(6.0, 3.6, 1.3, { frame: alu, silk: new THREE.MeshBasicMaterial({ color: "#b9b2a6", transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }), cable: black });
  noShadows(bf);
  ctx.place(item(bf, { vocab: "reflector", block: false, noBlob: true }), 0, -3.6, 0, { y: 8.3 });

  // HMI-Scheinwerfer an den Ecken des Podests, kleinere Stufenlinsen, Fahnen, Aufheller
  const aim = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  ctx.place(item(standLight(3.1, 1.6, 0.42, rig), { vocab: "spotlight" }), -8.3, -0.7, aim(-8.3, -0.7, -1.6, -3.8));
  ctx.place(item(standLight(3.0, 1.6, 0.42, rig), { vocab: "spotlight" }), 8.4, -0.4, aim(8.4, -0.4, 1.4, -3.8));
  ctx.place(item(standLight(2.3, 0.85, 0.3, rig), { vocab: "spotlight" }), -5.9, 0.4, aim(-5.9, 0.4, -1.0, -3.6));
  ctx.place(item(standLight(2.2, 0.85, 0.28, rig), { vocab: "spotlight" }), 6.0, 1.3, aim(6.0, 1.3, 1.4, -3.6));
  ctx.place(item(cStand(2.1, { ...rig, cloth }, [0.6, 0.75], -0.6), { vocab: "spotlight" }), -6.9, -0.9, 0.5);
  ctx.place(item(cStand(1.9, { ...rig, cloth }, [0.45, 0.6], 2.6), { vocab: "spotlight" }), 7.0, -1.0, -0.4);
  ctx.place(item(vFlat({ white, black }), { vocab: "reflector" }), -4.2, 0.1, Math.PI + 0.5);
  for (const [x, z, r] of [
    [-8.8, -0.2, 0.3],
    [8.9, 0.1, 1.2],
    [-6.4, 0.95, 2.0],
    [6.5, 1.85, 0.6],
    [-7.4, -0.35, 1.1],
    [7.5, -0.55, 2.4],
  ] as [number, number, number][])
    ctx.place(item(sandbag(bagM), { vocab: "sandbag", block: false }), x, z, r);

  // Tonangel über die Vorderkante, Tonwagen
  // Tonangel: die Angel bleibt beweglich (der Tonmann hält das Mikrofon über dem Bildrand)
  // (Stativ in der Bühnengasse links, außerhalb auch weiter Einstellungen)
  const boom = boomMic({ metal: alu, black, fur: mat("#8a8580", { surf: "teddy" }) }, 4.3, 2.4);
  const pole = boom.userData.pole as THREE.Object3D;
  bake(pole);
  pole.userData.keep = true;
  ctx.place(item(boom, { vocab: "boomMic" }), -5.35, -0.75, aim(-5.35, -0.75, -1.6, -3.7));
  filmSpec.boom = pole;
  const sc = soundCart({ black, steel, tire, body: mat("#3b3634"), knob: [orange, alu, cream], cable });
  ctx.place(item(sc, { vocab: "soundCart" }), -4.6, 3.1, 0.55);

  // -------------------------------------------------------------------------
  // Video Village: Monitore (A-Kamera live, B-Kamera), Regiestühle, Skripttisch
  // -------------------------------------------------------------------------
  const screenA = glow("#ffffff", { map: feedA, hdr: 1.0 });
  const screenB = glow("#ffffff", { map: feedB, hdr: 1.0 });
  ctx.place(item(monitorCart([screenA, screenB], { body: mat("#2b2624"), metal: steel, tire }), { vocab: "monitor" }), 4.4, 1.35, 0.2);
  ctx.lampLight([4.4, 2.1, 2.1]);
  const canvasM = mat("#2b2624", { surf: "linen" });
  const chairWood = mat("#a07a55", { surf: "wood" });
  const cx = 3.55;
  const cz = 3.05;
  const cry = -0.55;
  ctx.place(item(directorsChair({ wood: chairWood, canvas: canvasM, label: mat("#ffffff", { map: chairLabelTex("LENGUINI") }) }, 0.47), { vocab: "directorChair" }), cx, cz, cry);
  ctx.tutor({ x: cx + Math.sin(cry) * 0.1, z: cz + Math.cos(cry) * 0.1, ry: cry, pose: "sit", seat: 0.47 });
  ctx.place(item(directorsChair({ wood: chairWood, canvas: canvasM, label: mat("#ffffff", { map: chairLabelTex(t("DU", "YOU")) }) }, 0.47), { vocab: "directorChair", movable: true, id: "regiestuhl-du" }), 5.15, 2.75, -0.2);
  // Skripttisch: Drehbuch, Klappe, Disposition, Stoppuhr
  const table = group();
  B(table, 1.1, 0.04, 0.62, mat("#5a4a3c", { surf: "wood" }), 0, 0.72, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(table, 0.016, 0.016, 0.72, black, sx * 0.5, 0, sz * 0.26, 10);
  const script = scriptStack({ paper: mat("#fbf8f2"), cover: mat("#ffffff", { map: scriptCoverTexture(t) }), brass: mat("#c9a35a") });
  script.position.set(-0.24, 0.74, 0.02);
  script.rotation.y = 0.15;
  table.add(script);
  const sl = slate({ body: black, face: mat("#ffffff", { map: slateTexture(t) }), stripes: mat("#ffffff", { map: slateStripes() }) });
  sl.position.set(0.22, 0.74, 0.04);
  sl.rotation.y = -0.35;
  table.add(sl);
  M(G.plane(0.21, 0.28), mat("#ffffff", { map: sheetTex, surf: "paper" }), [0.03, 0.742, -0.17], [-Math.PI / 2, 0, 0.08], table);
  C(table, 0.03, 0.03, 0.012, mat("#c9a35a", { surf: "gold" }), 0.42, 0.74, -0.18, 20);
  M(G.circle(0.025, 20), cream, [0.42, 0.7525, -0.18], [-Math.PI / 2, 0, 0], table);
  ctx.place(item(table, { vocab: "script" }), 6.2, 3.2, -0.25);
  ctx.spot("drehbuch", table, { eye: [5.55, 1.62, 4.45], look: [6.2, 0.76, 3.2] });

  // -------------------------------------------------------------------------
  // Garderobe und Maske (Westen)
  // -------------------------------------------------------------------------
  const label = (s: string) =>
    mat("#ffffff", {
      map: canvasTex(
        512,
        90,
        (c, w, h) => {
          c.fillStyle = "#f4efe4";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#1C120C";
          c.font = `600 52px ${HAND}`;
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(s, w / 2, h / 2 + 4);
        },
        { wrap: false },
      ),
    });
  const rail = wardrobeRail({ metal: alu, tire, hanger: mat("#3b2a1f", { surf: "wood" }), shoe: mat("#2b2624", { surf: "leather" }), tag: label("Luna") });
  ctx.place(item(rail, { vocab: "clothesRack" }), -9.7, 1.6, Math.PI / 2 - 0.3);
  ctx.spot("kostuem", rail, { eye: [-7.3, 1.62, 3.25], look: [-9.9, 1.2, 1.4] });
  const hats = hatShelf({ wood: mat("#d6c4a4", { surf: "wood" }), stand: mat("#e8e0d2", { surf: "matte" }), label }, t);
  mount(ctx.root, item(hats, { vocab: "hat", block: false, noBlob: true }), S, "w", 3.6, 1.15, 0.0);
  ctx.place(item(accessoryTable({ top: mat("#e9e2d6"), legs: steel, felt: mat("#2f3b52", { surf: "velvet" }) }), { vocab: "costume" }), -11.55, 5.35, Math.PI / 2);
  const makeup = makeupStation({ top: mat("#e9e2d6"), body: mat("#3b3634"), frame: mat("#2b2624"), mirror: mat("#c5d0d4", { surf: "mirror" }), bulb: glow("#fff2d8", { hdr: 2.2 }), extra: [mat("#c9a35a"), mat("#b4532a"), mat("#2b2624"), mat("#e7c9b0")] });
  ctx.place(item(makeup, { vocab: "makeupMirror" }), -12.68, -0.9, Math.PI / 2);
  ctx.lampLight([-12.1, 1.9, -0.9]);
  ctx.place(item(directorsChair({ wood: mat("#3b3634"), canvas: canvasM }, 0.62), { vocab: "chair", movable: true, id: "maske-stuhl" }), -11.75, -0.85, Math.PI / 2 + 0.2);
  ctx.place(item(foldingScreen({ frame: chairWood, cloth: mat("#e9dcc4", { side: THREE.DoubleSide }) }), { vocab: "costume" }), -10.9, -2.85, 0.5);

  // -------------------------------------------------------------------------
  // Storyboard, Whiteboard, Regal (Südwesten)
  // -------------------------------------------------------------------------
  const story = storyWall(ctx, t);
  mount(ctx.root, item(story, { vocab: "storyboard", block: false, noBlob: true }), S, "w", 7.2, 0.9, 0.0);
  ctx.spot("storyboard", story, { eye: [-10.1, 1.68, 7.2], look: [-13, 1.76, 7.2], fit: { ...STORY_WALL, max: 4.6 } });
  // Motivfotos aus der Drehortsuche (Ostwand): Kino bei Nacht, Ausfallstraße im Abendlicht, Hotelzimmer
  // als große Plakate (3,6 × 2,4 m) unter der Galerie: Leuchtkästen wie im Kino, schwarze Rahmen
  const scout = group();
  ["kino", "strasse", "hotel"].forEach((n, i) => {
    const p = picture(3.6, 2.4, { frame: mat("#1f1b19"), art: fotoArt(ctx, n, { ei: n === "hotel" ? 0.85 : 0.6 }), depth: 0.1 });
    p.position.set((i - 1) * 4.0, 0, 0);
    scout.add(p);
  });
  mount(ctx.root, item(scout, { vocab: "locationPhoto", block: false, noBlob: true }), S, "e", 3.4, 3.0, 0.0);
  const wbX = -8.7;
  const wbZ = 6.4;
  const wbRy = 1.05;
  const wb = item(mobileWhiteboard(ctx.boardSlot(BOARD_ASPECT, { glow: 0.3 }), { frame: mat("#c9ccce"), dark: mat("#1f1b19") }), { vocab: "whiteboard" });
  ctx.place(wb, wbX, wbZ, wbRy);
  ctx.spot("whiteboard", wb, boardView(wbX, wbZ, wbRy));
  const [shX, shZ] = besideBoard(wbX, wbZ, wbRy, -1.65);
  const shelf = item(roomShelf("studio"), { vocab: "shelf" });
  ctx.place(shelf, shX, shZ, wbRy);
  ctx.spot("shelf", shelf, shelfView(shX, shZ, wbRy));

  // -------------------------------------------------------------------------
  // Süden: Schallschutztor, Personaltür mit Rotlicht, Fluchtweg, Feuerlöscher, Disposition
  // -------------------------------------------------------------------------
  const sd = stageDoor({ steel: mat("#4a4745", { surf: "paint" }), dark: mat("#353230", { surf: "paint" }), rail: galv, handle: mat("#d8a43a", { surf: "lacquer" }) });
  mount(ctx.root, item(sd, { vocab: "slidingDoor", block: false, noBlob: true }), S, "s", -6.2, 0, 0.02);
  // Hallennummer, groß an die Wand gemalt
  const stageNo = canvasTex(
    1600,
    560,
    (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = "#efe9de";
      c.font = `800 300px ${SANS}`;
      c.textBaseline = "alphabetic";
      c.fillText(t("HALLE 1", "STAGE 1"), 20, 330);
      c.font = `700 92px ${SANS}`;
      c.fillStyle = "#F26A21";
      c.fillText("LENGUINI FILM STUDIOS", 26, 486);
    },
    { wrap: false },
  );
  const sign = group();
  M(G.plane(4.6, 1.61), mat("#ffffff", { map: stageNo, transparent: true }), [0, 0, 0], undefined, sign, { noShadow: true });
  mount(ctx.root, item(sign, { vocab: "sign", block: false, noBlob: true }), S, "s", -6.0, 8.0, 0.012);
  const pdoor = door(1.2, 2.4, { frame: black, leaf: mat("#4a4542", { surf: "paint" }), handle: alu });
  mount(ctx.root, item(pdoor, { vocab: "door", block: false, noBlob: true }), S, "s", 4.4, 0, 0.0);
  const air = onAirSign(t("AUFNAHME", "ON AIR"), { box: black });
  mount(ctx.root, item(air, { vocab: "onAir", block: false, noBlob: true }), S, "s", 4.4, 2.95, 0.02);
  mount(ctx.root, item(exitSign(), { vocab: "sign", block: false, noBlob: true }), S, "s", 4.4, 3.4, 0.02);
  mount(ctx.root, item(extinguisher(), { vocab: "extinguisher", block: false, noBlob: true }), S, "s", 5.6, 0.0, 0.0);
  // Disposition am Brett neben der Tür
  const cork = group();
  B(cork, 0.9, 1.15, 0.03, mat("#b58a5a", { surf: "linen" }), 0, -0.575, 0.015);
  M(G.plane(0.42, 0.56), mat("#ffffff", { map: sheetTex, surf: "paper" }), [-0.18, 0.0, 0.032], [0, 0, 0.02], cork);
  M(G.plane(0.3, 0.4), mat("#ffffff", { map: scriptCoverTexture(t), surf: "paper" }), [0.24, -0.12, 0.032], [0, 0, -0.04], cork);
  for (const [x, y] of [[-0.18, 0.25], [0.24, 0.05]] as [number, number][]) M(G.sph(0.01, 8, 6), orange, [x, y, 0.04], undefined, cork);
  mount(ctx.root, item(cork, { vocab: "callSheet", block: false, noBlob: true }), S, "s", 6.9, 1.85, 0.0);

  // Transportkisten der Abteilungen, Kabeltrommel, Stromverteiler (Südosten)
  const caseLabel = (txt: string) =>
    mat("#ffffff", {
      map: canvasTex(
        512,
        160,
        (c, w, h) => {
          c.fillStyle = "#24201e";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#efe7da";
          c.font = `800 64px ${SANS}`;
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(txt, w / 2, h / 2 + 4);
        },
        { wrap: false },
      ),
    });
  const cases = group();
  const caseM = { body: mat("#24201e"), metal: alu };
  cases.add(flightCase(1.2, 0.7, 0.7, { ...caseM, label: caseLabel("CAM A") }));
  const c2 = flightCase(1.0, 0.55, 0.6, { ...caseM, label: caseLabel(t("OPTIK", "LENSES")) });
  c2.position.set(0.05, 0.7, 0.02);
  c2.rotation.y = 0.06;
  cases.add(c2);
  const c3 = flightCase(0.9, 0.9, 0.7, { ...caseM, label: caseLabel("GRIP") });
  c3.position.set(1.2, 0, -0.1);
  c3.rotation.y = -0.12;
  cases.add(c3);
  const c4 = flightCase(0.9, 0.6, 0.6, { ...caseM, label: caseLabel(t("LICHT", "LIGHTS")) });
  c4.position.set(2.25, 0, 0.0);
  c4.rotation.y = 0.1;
  cases.add(c4);
  ctx.place(item(cases, { vocab: "flightCase" }), 9.0, D / 2 - 0.8, Math.PI);
  ctx.place(item(flightCase(0.8, 0.5, 0.55, { ...caseM, label: caseLabel(t("TON", "SOUND")) }), { vocab: "flightCase" }), -5.9, 4.2, 0.9);
  ctx.place(item(cableDrum({ drum: orange, cable }), { vocab: "cable" }), 11.6, 6.6, 0.4);
  for (const s of [-1, 1]) {
    const distro = group();
    B(distro, 0.55, 0.5, 0.3, mat("#3b3634"), 0, 0, 0);
    for (let k = 0; k < 4; k++) M(G.circle(0.03, 16), mat("#d9a441"), [-0.18 + k * 0.12, 0.36, 0.151], undefined, distro);
    B(distro, 0.5, 0.06, 0.02, orange, 0, 0.42, 0.151);
    mount(ctx.root, item(distro, { vocab: "cable" }), S, s < 0 ? "w" : "e", -2.4, 0, 0.16);
  }
  // Kabel auf dem Boden: Scheinwerfer zum Verteiler, Kamera zu den Monitoren (mit Kabelbrücke)
  const cables = group();
  const run = (pts: [number, number][], key: string) => M(tube(key, pts.map(([x, z]) => [x, 0.014, z] as V3), 0.013, 60), cable, [0, 0, 0], undefined, cables, { noShadow: true });
  run([[-8.3, -0.7], [-9.4, -0.2], [-11.2, -1.2], [-12.7, -2.3]], "st-cab1");
  run([[8.4, -0.4], [9.6, 0.4], [11.3, -1.0], [12.7, -2.3]], "st-cab2");
  run([[-5.9, 0.4], [-7.0, 1.4], [-9.0, 0.2], [-11.0, -1.6], [-12.7, -2.5]], "st-cab3");
  // Kamerakabel: mit Schlaufe neben der Schiene, dann quer zur Bildregie
  run([[0.62, 7.4], [0.66, 5.0], [0.68, 2.7], [1.0, 2.08], [2.6, 2.02], [3.7, 1.78], [4.3, 1.4]], "st-cab4");
  run([[-4.6, 3.1], [-3.0, 2.6], [-1.0, 1.8], [-0.62, 0.9]], "st-cab5");
  ctx.place(item(cables, { vocab: "cable", block: false, noBlob: true }), 0, 0, 0);
  const ramp = group();
  B(ramp, 0.9, 0.05, 0.5, mat("#c4a12c", { surf: "rubber" }), 0, 0, 0);
  for (const z of [-0.18, 0.18]) B(ramp, 0.9, 0.051, 0.06, black, 0, 0, z);
  // längs über dem Kabel, wo der Weg vom Eingang zur Bühne es kreuzt
  ctx.place(item(ramp, { vocab: "cable", block: false }), 2.25, 2.03, 0.03);

  // -------------------------------------------------------------------------
  // Laufzonen: Hallenboden vor und neben dem Podest, Spielfläche auf dem Podest
  // -------------------------------------------------------------------------
  const m = 0.35;
  ctx.zone({ x0: -W / 2 + m, z0: STAGE.front, x1: W / 2 - m, z1: D / 2 - m, level: 0, y: 0 });
  ctx.zone({ x0: -W / 2 + m, z0: -D / 2 + m, x1: -STAGE.half, z1: STAGE.front, level: 0, y: 0 });
  ctx.zone({ x0: STAGE.half, z0: -D / 2 + m, x1: W / 2 - m, z1: STAGE.front, level: 0, y: 0 });
  ctx.zone({ x0: -STAGE.half + 0.3, z0: STAGE.tank + 0.35, x1: STAGE.half - 0.3, z1: STAGE.front, level: 0, y: STAGE.y });

  return {
    size: { w: W, d: D, h: H },
    spawn: { x: 2.0, z: 8.9, yaw: 0.17, pitch: 0.06 },
    sunAz: Math.PI / 2 - 0.3,
    sunSize: 0.075,
    defaults: { wall: "#3d3836", floor: "studio", accent: "#F26A21", light: "abend" },
    exposure: 1.0,
    envAt: [0, 1.8, 1.5],
    moods: {
      morgen: { elev: 0.95, az: -0.25, sun: "#eef2ff", si: 4.2, sky: "#c4c8cf", ground: "#4d4844", hi: 1.5, bulb: 2.0, exp: 1.35, lamp: 3 },
      mittag: { elev: 1.02, az: 0, sun: "#fff0dc", si: 4.6, sky: "#c8c2bb", ground: "#4a443f", hi: 1.35, bulb: 2.2, exp: 1.32, lamp: 4 },
      abend: { elev: 0.82, az: 0.35, sun: "#ffc68e", si: 4.8, sky: "#c9b8a6", ground: "#4f453e", hi: 1.3, bulb: 2.8, exp: 1.38, lamp: 7 },
      nacht: { elev: 0.9, az: 0, sun: "#9fb2d6", si: 2.4, sky: "#4a4f60", ground: "#2e2824", hi: 0.75, bulb: 4.2, exp: 1.6, lamp: 14 },
    },
  };
};
