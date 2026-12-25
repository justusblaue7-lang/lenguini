import * as THREE from "three";
import { B, G, M, bake, group, mat, glow, rod, type V3 } from "./kit";
import { canvasTex, photoTexture, rng, textBlock, wrapLines, HAND, HANDS, INK, SANS, SERIF } from "./textures";
import { quality } from "./quality";
import type { RoomCtx } from "./ctx";
import type { TargetLang } from "../vocab";

/**
 * Bildwände der Räume: Stellenwand (A), Ideen der Bevölkerung (C), Bestseller (D), Storyboard (E),
 * Ideen-Generator, Druckergeschichte und Architekturskizzen (F). Jedes Bild ist ein eigener Abzug
 * mit Papierdicke – gestochen scharf und mit echtem Schatten; Schrift zeichnet der Canvas.
 *
 * Bilder in public/situation-rooms/walls (…-s.webp fürs Handy). Storyboard und Ideen-Generator sind
 * eigene Renderings (ohne Figur); Fotos von Wikimedia Commons, Nachweise im Impressum.
 */
type T = (de: string, en: string) => string;
type G2 = CanvasRenderingContext2D;

const url = (n: string) => `/situation-rooms/walls/${n}${quality().tier === "phone" ? "-s" : ""}.webp`;

interface PrintOpts {
  z?: number;
  rot?: number;
  /** Farbe, bis das Bild geladen ist */
  tone?: string;
  /** weißer Rand ringsum (m) */
  border?: number;
  /** Eigenleuchten (dunkle Räume): das Bild bleibt farbig */
  ei?: number;
  /** Papierton in sonnigen Räumen (< 1: Weiß überstrahlt nicht) */
  dim?: number;
}

/** Material mit Bild; `ei` hellt es in dunklen Räumen auf */
function imageMat(map: THREE.Texture, ei = 0, dim = 1) {
  const m = mat("#ffffff", { map, unique: true, surf: "paper" }) as unknown as THREE.MeshStandardMaterial;
  m.color.setScalar(dim);
  if (ei) {
    m.emissive = new THREE.Color("#ffffff");
    m.emissiveMap = map;
    m.emissiveIntensity = ei;
  }
  return m;
}

/** Foto aus public/situation-rooms/fotos (vom Lenguini-Team ausgewählt) als Bildfläche für `picture` */
export function fotoArt(ctx: RoomCtx, n: string, o: { tone?: string; ei?: number; dim?: number } = {}) {
  const u = `/situation-rooms/fotos/${n}${quality().tier === "phone" ? "-s" : ""}.webp`;
  return imageMat(photoTexture(u, o.tone ?? "#8a8f94", ctx.invalidate), o.ei, o.dim);
}

/** Fotoabzug: Mitte bei (x, y), liegt auf der Fläche z */
function photo(ctx: RoomCtx, p: THREE.Object3D, n: string, w: number, h: number, x: number, y: number, o: PrintOpts = {}) {
  const g = group(p, [x, y, o.z ?? 0]);
  g.rotation.z = o.rot ?? 0;
  const b = o.border ?? 0;
  M(G.box(w + b * 2, h + b * 2, 0.004), mat("#fbfaf6", { surf: "paper" }), [0, 0, 0.002], undefined, g);
  M(G.plane(w, h), imageMat(photoTexture(url(n), o.tone ?? "#8a8f94", ctx.invalidate), o.ei, o.dim), [0, 0, 0.0048], undefined, g, { noShadow: true });
  return g;
}

/** Gezeichnete Karte (Schrift): Maße in m, gezeichnet in `px` Punkten je Meter */
function card(p: THREE.Object3D, w: number, h: number, px: number, draw: (g: G2, w: number, h: number) => void, x: number, y: number, o: PrintOpts & { thick?: number; side?: string } = {}) {
  const g = group(p, [x, y, o.z ?? 0]);
  g.rotation.z = o.rot ?? 0;
  const t = o.thick ?? 0.003;
  B(g, w, h, t, mat(o.side ?? "#f4f0e8", { surf: "paper" }), 0, -h / 2, t / 2);
  M(G.plane(w, h), imageMat(canvasTex(Math.round(w * px), Math.round(h * px), draw, { wrap: false }), o.ei, o.dim), [0, 0, t + 0.0006], undefined, g, { noShadow: true });
  return g;
}

/** Schriftgröße so weit verkleinern, dass die Zeile passt */
function fit(g: G2, text: string, weight: number, size: number, family: string, max: number) {
  let s = size;
  do g.font = `${weight} ${s}px ${family}`;
  while (g.measureText(text).width > max && (s -= 2) > 10);
  return s;
}

function pill(g: G2, x: number, y: number, w: number, h: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, h / 2);
  g.fill();
}

// ---------------------------------------------------------------------------
// A – Stellenwand: sechs Jobs mit Foto und Eigenschaften, in der Zielsprache
// ---------------------------------------------------------------------------

interface JobText {
  title: string;
  place: string;
  time: string;
  pay: string;
  task: string;
  /** Stärken; die erste ist mit dem Textmarker hervorgehoben */
  need: [string, string, string];
}
const JOB_LABELS: Record<TargetLang, [string, string, string]> = {
  de: ["Ort", "Zeit", "Gehalt"],
  en: ["Place", "Hours", "Salary"],
  es: ["Lugar", "Jornada", "Sueldo"],
  fr: ["Lieu", "Horaires", "Salaire"],
};
const JOB_HEAD: Record<TargetLang, string> = { de: "Welcher Job passt zu dir?", en: "Which job suits you?", es: "¿Qué trabajo va contigo?", fr: "Quel métier te correspond ?" };
const JOBS: { id: string; color: string; tone: string; dark?: boolean; text: Record<TargetLang, JobText> }[] = [
  {
    id: "dive",
    color: "#3f5f6e",
    tone: "#0e5e74",
    text: {
      de: { title: "Meeresbiologie", place: "Kanarische Inseln", time: "Vollzeit, viel draußen", pay: "ca. 3.600 € im Monat", task: "Korallen schützen, tauchen, Daten auswerten", need: ["Neugier", "Geduld", "Teamgeist"] },
      en: { title: "Marine biologist", place: "Canary Islands", time: "Full-time, mostly outdoors", pay: "approx. €3,600 a month", task: "Protect coral, dive, analyse data", need: ["Curiosity", "Patience", "Team spirit"] },
      es: { title: "Biología marina", place: "Islas Canarias", time: "Completa, al aire libre", pay: "unos 3.600 € al mes", task: "Proteger corales, bucear, analizar datos", need: ["Curiosidad", "Paciencia", "Trabajo en equipo"] },
      fr: { title: "Biologie marine", place: "Îles Canaries", time: "Temps plein, dehors", pay: "environ 3 600 € par mois", task: "Protéger les coraux, plonger, analyser des données", need: ["Curiosité", "Patience", "Esprit d’équipe"] },
    },
  },
  {
    id: "wind",
    color: "#667c69",
    tone: "#b9cfe6",
    text: {
      de: { title: "Windkrafttechnik", place: "Nordsee", time: "14 Tage Einsatz, 14 frei", pay: "ca. 4.100 € im Monat", task: "Rotorblätter prüfen, 120 m über dem Boden", need: ["Schwindelfrei", "Technik", "Sorgfalt"] },
      en: { title: "Wind turbine technician", place: "North Sea", time: "14 days on, 14 days off", pay: "approx. €4,100 a month", task: "Inspect rotor blades 120 m above the ground", need: ["Head for heights", "Technical skill", "Care"] },
      es: { title: "Técnica eólica", place: "Mar del Norte", time: "14 días sí, 14 libres", pay: "unos 4.100 € al mes", task: "Revisar las palas a 120 m de altura", need: ["Sin vértigo", "Técnica", "Precisión"] },
      fr: { title: "Technique éolienne", place: "Mer du Nord", time: "14 jours, puis 14 libres", pay: "environ 4 100 € par mois", task: "Contrôler les pales à 120 m du sol", need: ["Sans vertige", "Technique", "Rigueur"] },
    },
  },
  {
    id: "sound",
    color: "#b4583a",
    tone: "#4a2a18",
    text: {
      de: { title: "Sounddesign", place: "Berlin", time: "Flexibel, oft abends", pay: "ca. 3.200 € im Monat", task: "Klänge für Filme und Spiele erfinden", need: ["Gutes Gehör", "Fantasie", "Ausdauer"] },
      en: { title: "Sound designer", place: "Berlin", time: "Flexible, often evenings", pay: "approx. €3,200 a month", task: "Invent sounds for films and games", need: ["A good ear", "Imagination", "Stamina"] },
      es: { title: "Diseño de sonido", place: "Berlín", time: "Flexible, a menudo de noche", pay: "unos 3.200 € al mes", task: "Inventar sonidos para cine y videojuegos", need: ["Buen oído", "Fantasía", "Constancia"] },
      fr: { title: "Design sonore", place: "Berlin", time: "Flexible, souvent le soir", pay: "environ 3 200 € par mois", task: "Inventer des sons pour films et jeux", need: ["Bonne oreille", "Imagination", "Endurance"] },
    },
  },
  {
    id: "space",
    color: "#4b4a57",
    tone: "#0a0a0c",
    text: {
      de: { title: "Raumfahrt", place: "Köln und im All", time: "Missionen von 6 Monaten", pay: "ca. 6.000 € im Monat", task: "Experimente in der Schwerelosigkeit", need: ["Ruhe bewahren", "Englisch", "Fitness"] },
      en: { title: "Astronaut", place: "Cologne and in space", time: "6-month missions", pay: "approx. €6,000 a month", task: "Run experiments in zero gravity", need: ["Staying calm", "Languages", "Fitness"] },
      es: { title: "Astronauta", place: "Colonia y el espacio", time: "Misiones de 6 meses", pay: "unos 6.000 € al mes", task: "Hacer experimentos sin gravedad", need: ["Mantener la calma", "Idiomas", "Buena forma"] },
      fr: { title: "Astronaute", place: "Cologne et l’espace", time: "Missions de 6 mois", pay: "environ 6 000 € par mois", task: "Mener des expériences en apesanteur", need: ["Garder son calme", "Langues", "Forme physique"] },
    },
  },
  {
    id: "photo",
    color: "#8c4034",
    tone: "#8a1512",
    text: {
      de: { title: "Naturfotografie", place: "Weltweit", time: "Frei, oft vor Sonnenaufgang", pay: "je nach Auftrag", task: "Tiere und Landschaften für Magazine fotografieren", need: ["Abenteuerlust", "Auge fürs Detail", "Geduld"] },
      en: { title: "Nature photographer", place: "Worldwide", time: "Freelance, often at dawn", pay: "per assignment", task: "Photograph animals and landscapes for magazines", need: ["Love of adventure", "Eye for detail", "Patience"] },
      es: { title: "Fotografía de naturaleza", place: "Todo el mundo", time: "Por cuenta propia, al alba", pay: "según el encargo", task: "Fotografiar animales y paisajes para revistas", need: ["Espíritu aventurero", "Buen ojo", "Paciencia"] },
      fr: { title: "Photo de nature", place: "Dans le monde entier", time: "À son compte, dès l’aube", pay: "selon la mission", task: "Photographier animaux et paysages pour des magazines", need: ["Goût de l’aventure", "Sens du détail", "Patience"] },
    },
  },
  {
    id: "chef",
    color: "#d9b98c",
    tone: "#2a2c52",
    dark: true,
    text: {
      de: { title: "Spitzenküche", place: "Barcelona", time: "Schichten, abends", pay: "ca. 2.900 € im Monat", task: "Neue Gerichte entwickeln und anrichten", need: ["Kreativität", "Tempo", "Guter Geschmack"] },
      en: { title: "Head chef", place: "Barcelona", time: "Shifts, evenings", pay: "approx. €2,900 a month", task: "Create and plate new dishes", need: ["Creativity", "Speed", "A fine palate"] },
      es: { title: "Alta cocina", place: "Barcelona", time: "Turnos, por la noche", pay: "unos 2.900 € al mes", task: "Crear y emplatar platos nuevos", need: ["Creatividad", "Rapidez", "Buen paladar"] },
      fr: { title: "Haute cuisine", place: "Barcelone", time: "En équipe, le soir", pay: "environ 2 900 € par mois", task: "Créer et dresser de nouveaux plats", need: ["Créativité", "Rapidité", "Palais fin"] },
    },
  },
];

export const JOB_WALL = { w: 3.2, h: 1.86 };

/** Stellenwand; Unterkante bei y = 0 */
export function jobWall(ctx: RoomCtx, lang: TargetLang, frame: THREE.Material) {
  const { w: W, h: H } = JOB_WALL;
  const g = group();
  B(g, W + 0.05, H + 0.05, 0.03, frame, 0, -0.025, 0.015);
  B(g, W, H, 0.006, mat("#fffaf2", { surf: "paper" }), 0, 0, 0.033);
  const z = 0.037;
  card(g, W - 0.12, 0.17, 620, (c, w, h) => {
    c.fillStyle = "#fffaf2";
    c.fillRect(0, 0, w, h);
    c.fillStyle = INK;
    c.textBaseline = "middle";
    c.font = `900 78px ${SANS}`;
    c.fillText(JOB_HEAD[lang], 6, h / 2 + 4);
    const x = c.measureText(JOB_HEAD[lang]).width + 50;
    JOBS.forEach((j, i) => pill(c, x + i * 64, h / 2 - 20, 48, 40, j.color));
  }, 0, H - 0.115, { z, thick: 0.001 });
  const cw = 1.0;
  const ch = 0.79;
  JOBS.forEach((j, i) => {
    const tx = j.text[lang];
    const x = ((i % 3) - 1) * (cw + 0.045);
    const y = H - 0.22 - ch / 2 - Math.floor(i / 3) * (ch + 0.04);
    const pw = 0.52;
    card(g, cw, ch, 1000, (c, w, h) => {
      const fg = j.dark ? "#2a1a08" : "#ffffff";
      c.fillStyle = j.color;
      c.fillRect(0, 0, w, h);
      const x0 = pw * 1000 + 34;
      const mw = w - x0 - 26;
      // Titel: höchstens zwei Zeilen
      let s = 64;
      c.font = `900 ${s}px ${SANS}`;
      let ls = wrapLines(c, tx.title, mw);
      while (s > 34 && (ls.length > 2 || ls.some((l) => c.measureText(l).width > mw))) {
        c.font = `900 ${(s -= 2)}px ${SANS}`;
        ls = wrapLines(c, tx.title, mw);
      }
      c.fillStyle = fg;
      let yy = 34 + s * 0.86;
      for (const l of ls) {
        c.fillText(l, x0, yy);
        yy += s * 1.04;
      }
      yy += 2;
      JOB_LABELS[lang].forEach((lb, k) => {
        const v = [tx.place, tx.time, tx.pay][k];
        c.globalAlpha = 0.78;
        c.font = `800 23px ${SANS}`;
        c.fillText(lb.toUpperCase(), x0, yy);
        c.globalAlpha = 1;
        fit(c, v, 700, 40, SANS, mw);
        c.fillText(v, x0, yy + 39);
        yy += 80;
      });
      yy += 8;
      textBlock(c, tx.task, x0, yy, mw, 40, `500 35px ${SANS}`, fg);
      // Stärken als Schilder, die erste mit Textmarker
      let by = h - 26 - 3 * 59;
      tx.need.forEach((n, k) => {
        fit(c, n, 800, 35, SANS, mw - 46);
        const bw = c.measureText(n).width + 44;
        pill(c, x0 - 4, by, bw, 52, k === 0 ? "#f3d9a4" : j.dark ? "#2a1a08" : "#ffffff");
        c.fillStyle = k === 0 ? "#1c120c" : j.dark ? "#f3d9a4" : j.color;
        c.fillText(n, x0 + 18, by + 38);
        by += 59;
      });
    }, x, y, { z, thick: 0.005, side: j.color, ei: 0.12 });
    photo(ctx, g, `job-${j.id}`, pw - 0.04, ch - 0.04, x - cw / 2 + pw / 2 + 0.002, y, { z: z + 0.006, tone: j.tone, ei: 0.12 });
  });
  return g;
}

// ---------------------------------------------------------------------------
// C – Ideen der Bevölkerung: Magnettafel einer Bürgerwerkstatt – Fotoausdrucke von Vorbildern aus
// anderen Städten, darunter Moderationskarten, die Leute aus Lengione mit Filzstift oder Kuli
// beschrieben haben, und Klebepunkte der Abstimmung. Kein Banner, keine Leuchtbilder.
// ---------------------------------------------------------------------------

export const CITY_BOARD = { w: 2.76, h: 1.66 };

/** Rundmagnet (Ø 2,4 cm), Mitte bei (x, y), liegt auf der Fläche z */
function magnet(p: THREE.Object3D, x: number, y: number, z: number, m: THREE.Material) {
  M(G.cyl(0.012, 0.0115, 0.007, 20), m, [x, y, z + 0.0035], [Math.PI / 2, 0, 0], p);
}

/** Ausdruck vom Bürodrucker: Foto oben, darunter die gedruckte Bildunterschrift */
function printout(ctx: RoomCtx, p: THREE.Object3D, n: string, imgW: number, aspect: number, x: number, y: number, z: number, o: { tone: string; city: string; what: string; by?: string; rot: number }) {
  const ih = imgW / aspect;
  const m = 0.012;
  const capH = 0.064;
  const W = imgW + m * 2;
  const H = ih + m + capH;
  const g = group(p, [x, y, z]);
  g.rotation.z = o.rot;
  const paper = "#f6f5f0";
  B(g, W, H, 0.0006, mat(paper, { surf: "paper" }), 0, -H / 2, 0.0003);
  M(G.plane(imgW, ih), imageMat(photoTexture(url(n), o.tone, ctx.invalidate)), [0, H / 2 - m - ih / 2, 0.00068], undefined, g, { noShadow: true });
  M(
    G.plane(W, capH),
    imageMat(
      canvasTex(Math.round(W * 1500), Math.round(capH * 1500), (k, w, h) => {
        k.fillStyle = paper;
        k.fillRect(0, 0, w, h);
        k.textBaseline = "alphabetic";
        k.fillStyle = "#26231f";
        k.font = `700 40px ${SANS}`;
        k.fillText(o.city, 16, 50);
        const x0 = 16 + k.measureText(o.city).width + 14;
        k.fillStyle = "#47423d";
        fit(k, o.what, 400, 34, SANS, w - x0 - 14);
        k.fillText(o.what, x0, 50);
        if (o.by) {
          k.fillStyle = "#8a847c";
          k.font = `400 17px ${SANS}`;
          k.fillText(`Foto: ${o.by}`, 16, h - 14);
        }
      }),
    ),
    [0, -H / 2 + capH / 2, 0.00068],
    undefined,
    g,
    { noShadow: true },
  );
  return { g, W, H };
}

/** Moderationskarte (Karton), von Hand beschrieben */
function modCard(p: THREE.Object3D, text: string, x: number, y: number, z: number, o: { col: string; ink: string; hand: string; size: number; rot: number; weight?: number }) {
  const w = 0.235;
  const h = 0.118;
  const g = group(p, [x, y, z]);
  g.rotation.z = o.rot;
  B(g, w, h, 0.0006, mat(o.col, { surf: "paper" }), 0, -h / 2, 0.0003);
  M(
    G.plane(w, h),
    imageMat(
      canvasTex(Math.round(w * 2200), Math.round(h * 2200), (k, cw, ch) => {
        k.fillStyle = o.col;
        k.fillRect(0, 0, cw, ch);
        let sz = o.size;
        const font = () => `${o.weight ?? 400} ${sz}px ${o.hand}`;
        k.font = font();
        while ((wrapLines(k, text, cw - 50).length * sz * 1.06 > ch - 30 || wrapLines(k, text, cw - 50).length > 3) && sz > 20) {
          sz -= 2;
          k.font = font();
        }
        const ls = wrapLines(k, text, cw - 50);
        k.fillStyle = o.ink;
        k.textBaseline = "alphabetic";
        // jede Zeile leicht anders angesetzt – so schreibt eine Hand
        ls.forEach((l, q) => {
          k.save();
          k.translate(22 + ((q * 7) % 11), ch / 2 - (ls.length * sz * 1.06) / 2 + sz * 0.8 + q * sz * 1.06);
          k.rotate(((q % 2 ? 1 : -1) * 0.006) + o.rot * 0.2);
          k.fillText(l, 0, 0);
          k.restore();
        });
      }),
    ),
    [0, 0, 0.00068],
    undefined,
    g,
    { noShadow: true },
  );
  return g;
}

export function cityBoard(ctx: RoomCtx, t: T, o: { frame: THREE.Material; glass: THREE.Material }) {
  const { w: W, h: H } = CITY_BOARD;
  const g = group();
  void o.glass;
  for (const s of [-1, 1]) {
    B(g, 0.05, H + 0.5, 0.05, o.frame, s * (W / 2 + 0.03), 0, 0);
    B(g, 0.08, 0.03, 0.5, o.frame, s * (W / 2 + 0.03), 0, 0);
  }
  // weiße Emaille-Tafel (magnetisch) mit schmalem Alurahmen
  const cy = 0.46 + H / 2;
  B(g, W + 0.026, H + 0.026, 0.018, o.frame, 0, cy - H / 2 - 0.013, -0.006);
  M(G.plane(W, H), mat("#efeee9", { surf: "lacquer" }), [0, cy, 0.0032], undefined, g, { noShadow: true });
  const b = group(g, [0, cy, 0.0034]);
  const mag = mat("#2f2e2c", { surf: "lacquer" });

  // Kopf: schlichter Ausdruck
  const head = group(b, [-0.86, 0.715, 0.001]);
  head.rotation.z = 0.004;
  card(head, 0.6, 0.118, 1500, (k, w, h) => {
    k.fillStyle = "#f6f5f0";
    k.fillRect(0, 0, w, h);
    k.fillStyle = "#77716a";
    k.font = `600 24px ${SANS}`;
    const top = t("Bürgerwerkstatt Lengione", "Lengione citizens’ workshop").toUpperCase();
    k.letterSpacing = "3px";
    k.fillText(top, 46, 62);
    k.letterSpacing = "0px";
    k.fillStyle = "#26231f";
    fit(k, t("Ideen der Bevölkerung", "Ideas from the people"), 700, 60, SANS, w - 90);
    k.fillText(t("Ideen der Bevölkerung", "Ideas from the people"), 44, 136);
  }, 0, 0, { thick: 0.0006, side: "#f6f5f0" });
  magnet(b, -1.143, 0.757, 0.0012, mag);
  magnet(b, -0.577, 0.757, 0.0012, mag);

  // Vorbilder aus anderen Städten (Ausdrucke), je eine Idee aus Lengione daneben
  type Ex = { n: string; a: number; x: number; y: number; r: number; tone: string; city: string; what: string; by?: string; note: string; card: [string, string, string, number, number]; dx: number; dy: number; votes?: [number, number] };
  // card: Farbe, Tinte, Schrift, Größe, Neigung
  const W1 = "#f5efdf";
  const YEL = "#efe2a2";
  const GRN = "#d8e2c8";
  const BLU = "#d3e1e8";
  const BLK = "#1d1c1a";
  const BLUEINK = "#1e3270";
  const ex: Ex[] = [
    { n: "sing", a: 1.5, x: -1.0, y: 0.36, r: 0.006, tone: "#5a2a9a", city: t("Singapur", "Singapore"), what: t("Riesenbäume aus Stahl sammeln Sonnenstrom", "Giant steel trees collect solar power"), note: t("Bäume, die nachts leuchten und Strom sammeln!", "Trees that glow at night and collect power!"), card: [W1, BLK, HANDS.marker, 64, -0.022], dx: 0.15, dy: -0.04, votes: [4, 0] },
    { n: "nyc", a: 1.5, x: -0.33, y: 0.38, r: -0.004, tone: "#3c6a9c", city: "New York", what: t("Ein Park auf alten Bahngleisen", "A park on old railway tracks"), note: t("Auf den alten Gleisen picknicken.", "Let’s have picnics on the old tracks."), card: [YEL, BLUEINK, HANDS.ball, 62, 0.017], dx: 0.13, dy: -0.03, votes: [2, 0] },
    { n: "cph", a: 1.5, x: 0.34, y: 0.37, r: 0.004, tone: "#2c5a8c", city: t("Kopenhagen", "Copenhagen"), what: t("Eine Brücke nur für Fahrräder", "A bridge just for bicycles"), by: "News Oresund, CC BY 2.0", note: t("Mit dem Rad direkt übers Wasser zur Schule.", "Cycle to school right across the water."), card: [W1, BLK, HANDS.fine, 84, -0.012], dx: 0.16, dy: -0.035, votes: [6, 1] },
    { n: "med", a: 1.499, x: 1.0, y: 0.36, r: -0.007, tone: "#8a6a5a", city: "Medellín", what: t("Seilbahnen als Nahverkehr", "Cable cars as public transport"), by: "Jorge Láscar, CC BY 2.0", note: t("Eine Seilbahn über den Fluss!", "A cable car across the river!"), card: [GRN, BLK, HANDS.marker, 64, 0.02], dx: -0.1, dy: -0.04, votes: [1, 2] },
    { n: "seoul", a: 1.3333, x: -0.72, y: -0.2, r: -0.005, tone: "#7a8a6a", city: "Seoul", what: t("Ein Bach statt einer Schnellstraße", "A stream instead of a motorway"), by: "Sharon Hahn Darlin, CC BY 2.0", note: t("Holt den Bach zurück in die Stadt.", "Bring the stream back into town."), card: [YEL, BLK, HANDS.quick, 96, -0.016], dx: 0.15, dy: -0.03, votes: [3, 0] },
    { n: "frei", a: 1.6, x: 0.0, y: -0.17, r: 0.005, tone: "#7a7a6a", city: "Freiburg", what: t("Solardächer versorgen ein Viertel", "Solar roofs power a neighbourhood"), by: "Arnold Plesse, CC BY 3.0", note: t("Jedes Dach ein kleines Kraftwerk.", "Every roof a small power station."), card: [W1, BLUEINK, HANDS.ball, 62, 0.012], dx: 0.12, dy: -0.035 },
    { n: "ams", a: 1.3333, x: 0.74, y: -0.2, r: -0.004, tone: "#4a6a9a", city: "Amsterdam", what: t("Häuser, die schwimmen", "Houses that float"), by: "Gabriele Giuseppini, CC BY 3.0", note: t("Wohnen auf dem See – bei Hochwasser schwimmen wir mit.", "Living on the lake – when it floods, we float."), card: [BLU, BLK, HANDS.fine, 80, -0.018], dx: 0.14, dy: -0.03, votes: [2, 3] },
  ];
  const red = mat("#b0473b", { surf: "paper" });
  const green = mat("#557f4c", { surf: "paper" });
  const dot = (x: number, y: number, z: number, m: THREE.Material) => M(G.cyl(0.0095, 0.0095, 0.0005, 18), m, [x, y, z], [Math.PI / 2, 0, 0], b, { noShadow: true });
  ex.forEach((e, i) => {
    const imgW = e.a < 1.4 ? 0.37 : 0.44;
    const { H: ph } = printout(ctx, b, `city-${e.n}`, imgW, e.a, e.x, e.y, 0.001 + i * 0.0002, { tone: e.tone, city: e.city, what: e.what, by: e.by, rot: e.r });
    magnet(b, e.x + (i % 2 ? -0.02 : 0.03), e.y + ph / 2 - 0.02, 0.0012, mag);
    // Karte überlappt die untere Ecke des Ausdrucks
    const [col, ink, hand, size, rot] = e.card;
    const cx = e.x + e.dx;
    // knapp unter der Bildunterschrift, damit sie lesbar bleibt
    const cyy = e.y - ph / 2 + e.dy - 0.04;
    modCard(b, e.note, cx, cyy, 0.0032 + i * 0.0002, { col, ink, hand, size, rot });
    // der Magnet klemmt die Oberkante (nicht auf der Schrift)
    magnet(b, cx + (i % 2 ? 0.07 : -0.06), cyy + 0.058, 0.0042, mag);
    // Klebepunkte der Abstimmung (rot: dafür, grün: will ich mitmachen)
    const [nr, ng] = e.votes ?? [0, 0];
    for (let k = 0; k < nr + ng; k++) dot(cx + 0.145 + (k % 3) * 0.023, cyy + 0.035 - Math.floor(k / 3) * 0.023, 0.0042 + i * 0.0002, k < nr ? red : green);
  });

  // weitere Karten ohne Vorbild – das, was im Alltag fehlt
  const more: [string, number, number, string, string, string, number, number][] = [
    [t("Mehr Bänke im Schatten", "More benches in the shade"), -1.05, -0.64, W1, BLK, HANDS.marker, 64, 0.015],
    [t("Trinkbrunnen an jeder Haltestelle", "A drinking fountain at every stop"), -0.62, -0.66, YEL, BLUEINK, HANDS.ball, 62, -0.01],
    [t("Samstags Spielstraße vor der Schule", "Play street outside the school on Saturdays"), 0.02, -0.67, W1, BLK, HANDS.quick, 96, 0.008],
    [t("Busse auch nachts", "Buses at night too"), 0.48, -0.65, GRN, BLK, HANDS.fine, 88, -0.02],
  ];
  more.forEach(([text, x, y, col, ink, hand, size, rot], i) => {
    modCard(b, text, x, y, 0.0024 + i * 0.0002, { col, ink, hand, size, rot });
    magnet(b, x + (i % 2 ? 0.06 : -0.07), y + 0.058, 0.0034, mag);
  });
  dot(-0.88, -0.63, 0.003, red);
  dot(-0.86, -0.655, 0.003, red);
  dot(0.17, -0.62, 0.003, red);
  dot(0.195, -0.64, 0.003, green);
  dot(0.17, -0.645, 0.003, red);
  return g;
}

// ---------------------------------------------------------------------------
// D – Bestseller: berühmte Romane in ihren Originaleinbänden
// ---------------------------------------------------------------------------

/** Bücherbord für die Wand, Unterkante bei y = 0; ein Platz gehört dem Roman der lernenden Person */
export function novelShelf(ctx: RoomCtx, t: T, o: { wood: THREE.Material; brass: THREE.Material }) {
  const g = group();
  const W = 1.84;
  const H = 0.42;
  const UP = 0.55;
  const rows: [string, number, string][][] = [
    [["pride", 0.6514, "#14342f"], ["oz", 0.7956, "#8a9a6a"], ["drac", 0.6434, "#d8b01c"], ["island", 0.6957, "#3a4a7a"], ["hound", 0.6349, "#a8141c"]],
    [["alice", 0.7207, "#b5562c"], ["world", 0.6864, "#0f4a30"], ["", 0.68, "#6a1420"], ["huck", 0.7701, "#3f5a3c"], ["peter", 0.6377, "#7a7a3a"]],
  ];
  const pages = mat("#efe6d0", { surf: "paper" });
  rows.forEach((row, r) => {
    const y = r === 0 ? UP : 0;
    B(g, W, 0.028, 0.115, o.wood, 0, y, 0.0575);
    B(g, W, 0.03, 0.01, o.brass, 0, y, 0.119);
    const sum = row.reduce((a, [, as]) => a + as * H, 0);
    const gap = (W - 0.08 - sum) / (row.length - 1);
    let x = -W / 2 + 0.04;
    for (const [n, as, spine] of row) {
      const w = as * H;
      const b = group(g, [x + w / 2, y + 0.028, 0.072]);
      b.rotation.x = -0.1;
      x += w + gap;
      const D = 0.034;
      const cover = mat(spine, { surf: "linen" });
      M(G.box(w, H, 0.004), cover, [0, H / 2, 0], undefined, b);
      M(G.box(w, H, 0.004), cover, [0, H / 2, -D], undefined, b);
      M(G.box(0.005, H, D), cover, [-w / 2 + 0.0025, H / 2, -D / 2], undefined, b);
      M(G.box(w - 0.012, H - 0.01, D - 0.004), pages, [0, H / 2, -D / 2], undefined, b);
      const map = n
        ? photoTexture(url(`book-${n}`), spine, ctx.invalidate)
        : canvasTex(600, 882, (c, cw, ch) => {
            c.fillStyle = "#6a1420";
            c.fillRect(0, 0, cw, ch);
            for (let i = 0; i < 2600; i++) {
              c.fillStyle = `rgba(${i % 2 ? "255,200,180" : "20,0,0"},0.05)`;
              c.beginPath();
              c.arc((i * 173.3) % cw, (i * 97.7) % ch, 2 + (i % 5), 0, 7);
              c.fill();
            }
            c.strokeStyle = c.fillStyle = "#e8c063";
            c.lineWidth = 9;
            c.strokeRect(38, 38, cw - 76, ch - 76);
            c.lineWidth = 3;
            c.strokeRect(58, 58, cw - 116, ch - 116);
            c.textAlign = "center";
            c.font = `700 84px ${SERIF}`;
            c.fillText(t("Dein", "Your"), cw / 2, 300);
            c.fillText(t("Roman", "novel"), cw / 2, 400);
            c.font = `700 210px ${SERIF}`;
            c.fillText("?", cw / 2, 680);
          }, { wrap: false });
      // der freie Platz zeigt das neueste eigene Buch aus dem Verlag Legerio (sonst „Dein Roman ?“)
      M(G.plane(w, H), n ? imageMat(map, 0.05) : ctx.coverSlot("own", 0, { fallback: map, ei: 0.05 }), [0, H / 2, 0.0026], undefined, b, { noShadow: true });
    }
  });
  // Messingschild und Bilderleuchte
  const top = UP + H + 0.1;
  const plate = group(g, [0, top, 0]);
  B(plate, 0.82, 0.125, 0.012, o.brass, 0, 0, 0.006);
  M(G.plane(0.8, 0.105), imageMat(canvasTex(1200, 158, (c, w, h) => {
    c.fillStyle = "#2a1a10";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#f2cd78";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `700 104px ${SERIF}`;
    c.fillText(t("BESTSELLER", "BESTSELLERS"), w / 2, h / 2 + 5, w - 60);
  }, { wrap: false }), 0.06), [0, 0.0625, 0.0135], undefined, plate, { noShadow: true });
  const ly = top + 0.23;
  for (const x of [-0.3, 0.3]) rod(g, [x, ly, 0.005], [x, ly + 0.03, 0.16], 0.005, o.brass, 8).castShadow = false;
  M(G.cyl(0.019, 0.019, 0.82, 20), o.brass, [0, ly + 0.034, 0.17], [0, 0, Math.PI / 2], g, { noShadow: true });
  M(G.box(0.78, 0.006, 0.018), glow("#ffdca8", { hdr: 2.2 }), [0, ly + 0.014, 0.168], undefined, g, { soft: true, noShadow: true });
  return { group: bake(g), light: [0, ly + 0.3, 1.3] as V3 };
}

// ---------------------------------------------------------------------------
// E – Storyboard: Der Schatz der Wörter
// ---------------------------------------------------------------------------

export const STORY_WALL = { w: 4.26, h: 1.74 };

export function storyWall(ctx: RoomCtx, t: T) {
  // Schaumstofftafel des Szenenbilds: Ausdrucke der Szenen mit Stecknadeln, Titel auf Kreppband,
  // Szenennamen mit Filzstift darunter, daneben das Foto vom Drehort mit Notiz
  const { w: W, h: H } = STORY_WALL;
  const g = group();
  B(g, W + 0.06, H + 0.06, 0.05, mat("#e9e6df", { surf: "paper" }), 0, -0.03, 0.025);
  const z = 0.051;
  const pin = mat("#a83a2c", { surf: "plastic" });
  const pinAt = (p: THREE.Object3D, x: number, y: number) => {
    M(G.cyl(0.0028, 0.0028, 0.014, 8), mat("#b9bcbf", { surf: "steel" }), [x, y, 0.007], [Math.PI / 2, 0, 0], p);
    M(G.sph(0.009, 12, 8), pin, [x, y, 0.016], undefined, p);
  };
  // Titel auf einem Streifen Kreppband
  const title = t("Der Schatz der Wörter", "The treasure of words");
  card(g, 2.4, 0.12, 900, (c, w, h) => {
    c.fillStyle = "#e6d9bb";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#1d1b1a";
    c.textBaseline = "middle";
    fit(c, `Storyboard · ${title}`, 400, 64, HANDS.marker, w - 40);
    c.fillText(`Storyboard · ${title}`, 20, h / 2 + 4);
  }, -W / 2 + 0.07 + 1.2, H - 0.11, { z, thick: 0.0008, side: "#e6d9bb", rot: -0.006 });
  const fw = 1.05;
  const fh = (fw * 9) / 16;
  const scenes = [t("Die Karte", "The map"), t("Der Aufbruch", "Setting off"), t("Über den See", "Across the lake"), t("Nacht am Feuer", "Night by the fire"), t("Der Schatz", "The treasure"), t("Auf dem Gipfel", "On the summit")];
  const tones = ["#6a3a18", "#5a7a4a", "#1a8a94", "#2a2450", "#127a9a", "#8a7ab0"];
  scenes.forEach((s, i) => {
    const x = -W / 2 + 0.07 + fw / 2 + (i % 3) * (fw + 0.045);
    const y = H - 0.25 - fh / 2 - Math.floor(i / 3) * (fh + 0.135);
    const ph = photo(ctx, g, `story-${i + 1}`, fw, fh, x, y, { z, tone: tones[i], border: 0.012, rot: ((i * 13) % 5) * 0.0025 - 0.005 });
    pinAt(ph, 0, fh / 2 - 0.004);
    // Szenenname mit Filzstift direkt auf die Tafel
    card(g, fw, 0.08, 900, (c, w, h) => {
      c.fillStyle = "#e9e6df";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#1d1b1a";
      c.textBaseline = "middle";
      c.font = `400 50px ${HANDS.marker}`;
      c.fillText(`${i + 1}  ${s}`, 6, h / 2 + 4);
    }, x, y - fh / 2 - 0.05, { z: z - 0.0004, thick: 0.0002, side: "#e9e6df" });
  });
  // Drehort: Foto der Rocky Mountains (Maroon Bells, Colorado) mit Klebezettel
  const lw = 0.79;
  const lh = lw / 0.7803;
  const lx = W / 2 - 0.075 - lw / 2;
  const loc = photo(ctx, g, "location", lw, lh, lx, H - 0.16 - lh / 2, { z: z + 0.002, tone: "#8a7a4a", border: 0.016, rot: -0.015 });
  pinAt(loc, -lw / 2 + 0.05, lh / 2 - 0.02);
  pinAt(loc, lw / 2 - 0.05, lh / 2 - 0.02);
  card(g, 0.5, 0.3, 1200, (c, w, h) => {
    c.fillStyle = "#efe2a2";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#1e3270";
    c.textBaseline = "alphabetic";
    c.font = `400 74px ${HANDS.marker}`;
    c.fillText(t("Drehort?", "Location?"), 26, 96);
    c.font = `400 62px ${HANDS.fine}`;
    c.fillText("Rocky Mountains", 26, 182, w - 40);
    c.fillText("Maroon Bells, Colorado", 26, 250, w - 40);
  }, lx - 0.05, H - 0.16 - lh - 0.2, { z: z + 0.004, thick: 0.0008, side: "#efe2a2", rot: 0.03 });
  return bake(g);
}

// ---------------------------------------------------------------------------
// F – Ideen-Generator: vier Schritte, eine Lampe aus einem alten Wasserkocher
// ---------------------------------------------------------------------------

export const IDEA_WALL = { w: 4.5, h: 2.2 };

export function ideaGenerator(ctx: RoomCtx, t: T, frame: THREE.Material) {
  // Packpapier auf einer Holzleiste, darauf Fotoabzüge mit Kreppband, Schrift mit Filzstift
  const { w: W, h: H } = IDEA_WALL;
  const g = group();
  void frame;
  const steps: { title: string; qs: string[] }[] = [
    { title: t("Was fehlt uns im Alltag?", "What’s missing in everyday life?"), qs: [t("Was wünschst du dir jeden Tag?", "What do you wish for every day?"), t("Wem geht es auch so?", "Who else feels the same?")] },
    { title: t("Zerlegen und neu denken", "Take apart, think anew"), qs: [t("Aus welchen Teilen besteht das Ding?", "Which parts is the thing made of?"), t("Was lässt sich neu kombinieren?", "What can be combined in a new way?")] },
    { title: t("Prototyp und Preis", "Prototype and price"), qs: [t("Wie sieht die erste Version aus?", "What does the first version look like?"), t("Für wen ist sie gedacht?", "Who is it for?"), t("Was darf sie kosten?", "What may it cost?")] },
    { title: t("Der erste Verkauf", "The first sale"), qs: [t("Welche Geschichte erzählst du?", "Which story do you tell?"), t("Warum gerade dein Produkt?", "Why your product?"), t("Was sagst du, wenn jemand zweifelt?", "What do you say to a doubter?")] },
  ];
  const PX = 700;
  const cw = 0.92;
  const gap = (W - 0.3 - cw * 4) / 3;
  const top = H - 0.42;
  const xs = steps.map((_, i) => -W / 2 + 0.15 + cw / 2 + i * (cw + gap));
  const paper = canvasTex(Math.round(W * PX), Math.round(H * PX), (c, w, h) => {
    const r = rng(9);
    c.fillStyle = "#b8956a";
    c.fillRect(0, 0, w, h);
    // Fasern und Knitterfalten
    for (let i = 0; i < 2600; i++) {
      c.strokeStyle = r() < 0.5 ? "rgba(90,62,30,0.10)" : "rgba(235,210,170,0.10)";
      c.lineWidth = 0.6 + r() * 1.4;
      const x = r() * w;
      const y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 8);
      c.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const y = r() * h;
      const grd = c.createLinearGradient(0, y - 30, 0, y + 30);
      grd.addColorStop(0, "rgba(0,0,0,0)");
      grd.addColorStop(0.5, r() < 0.5 ? "rgba(70,45,20,0.10)" : "rgba(255,240,210,0.10)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = grd;
      c.fillRect(0, y - 30, w, 60);
    }
    const ink = "#1d1b1a";
    const mx = (x: number) => (x + W / 2) * PX;
    const my = (y: number) => (H - y) * PX;
    c.fillStyle = ink;
    c.textBaseline = "alphabetic";
    c.font = `400 118px ${HANDS.marker}`;
    const title = t("Ideen-Generator", "Idea generator");
    c.fillText(title, 0.15 * PX, 0.27 * PX);
    const tw = c.measureText(title).width;
    c.font = `400 58px ${HANDS.fine}`;
    c.fillText(t("So wird aus einem alten Wasserkocher eine Lampe. Und was machst du?", "How an old kettle becomes a lamp. What will you make?"), 0.15 * PX + tw + 50, 0.25 * PX, w - tw - 0.4 * PX);
    // Unterstrich mit leichtem Schwung
    c.strokeStyle = ink;
    c.lineWidth = 7;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(0.15 * PX, 0.31 * PX);
    c.quadraticCurveTo(0.15 * PX + tw / 2, 0.325 * PX, 0.15 * PX + tw, 0.305 * PX);
    c.stroke();
    steps.forEach((s, i) => {
      const x0 = mx(xs[i] - cw / 2);
      let y = my(top - cw - 0.03) + 70;
      // Nummer im Kreis, von Hand
      c.lineWidth = 5;
      c.beginPath();
      c.ellipse(x0 + 34, y - 24, 30, 28, 0.1, 0, Math.PI * 2);
      c.stroke();
      c.font = `400 50px ${HANDS.marker}`;
      c.fillText(String(i + 1), x0 + 22, y - 6);
      c.font = `400 52px ${HANDS.marker}`;
      for (const l of wrapLines(c, s.title, cw * PX - 90)) {
        c.fillText(l, x0 + 80, y);
        y += 60;
      }
      y += 16;
      c.font = `400 50px ${HANDS.fine}`;
      for (const q of s.qs) {
        const ls = wrapLines(c, q, cw * PX - 70);
        c.fillText("–", x0 + 8, y);
        for (const l of ls) {
          c.fillText(l, x0 + 44, y);
          y += 50;
        }
        y += 10;
      }
      // Pfeil zum nächsten Schritt, mit Filzstift
      if (i < 3) {
        const ax = mx(xs[i] + cw / 2) + 14;
        const bx = mx(xs[i + 1] - cw / 2) - 14;
        const ay = my(top - cw * 0.5);
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(ax, ay + 6);
        c.quadraticCurveTo((ax + bx) / 2, ay - 22, bx, ay);
        c.stroke();
        c.beginPath();
        c.moveTo(bx - 26, ay - 18);
        c.lineTo(bx, ay);
        c.lineTo(bx - 24, ay + 20);
        c.stroke();
      }
    });
  }, { wrap: false });
  // Holzleiste oben, Papier hängt daran
  B(g, W + 0.16, 0.06, 0.03, mat("#8a6a46", { surf: "wood" }), 0, H - 0.02, 0.015);
  M(G.plane(W, H), imageMat(paper, 0, 0.92), [0, H / 2, 0.022], undefined, g, { noShadow: true });
  const tape = mat("#e8dcc0", { surf: "paper" });
  steps.forEach((_, i) => {
    const r = ((i * 37) % 7) * 0.004 - 0.012;
    const ph = photo(ctx, g, `idea-${i + 1}`, cw, cw, xs[i], top - cw / 2, { z: 0.024, tone: "#8a7a6a", border: 0.018, rot: r, dim: 0.95 });
    // Kreppband an zwei Ecken
    for (const [sx, sy, a] of [
      [-1, 1, 0.6],
      [1, 1, -0.6],
    ] as [number, number, number][]) {
      const tp = M(G.box(0.12, 0.035, 0.0008), tape, [sx * (cw / 2 + 0.01), sy * (cw / 2 + 0.01), 0.006], [0, 0, a], ph);
      tp.castShadow = false;
    }
  });
  return bake(g);
}

// ---------------------------------------------------------------------------
// F – Vom Buchdruck zum 3D-Druck: eine Erfindung im Lauf der Zeit
// ---------------------------------------------------------------------------

export const PRINTER_WALL = { step: 0.705, n: 7 };

export function printerTimeline(ctx: RoomCtx, t: T) {
  const g = group();
  const cw = 0.655;
  const ch = 1.1;
  const items: { n: string; a: number; year: string; title: string; text: string; by: string; color: string; tone: string; dark?: boolean }[] = [
    { n: "1450", a: 0.94, year: t("um 1450", "c. 1450"), title: t("Druckerpresse", "Printing press"), text: t("Gutenberg setzt Seiten aus beweglichen Lettern.", "Gutenberg sets pages from movable type."), by: "Foto: dronepicr, CC BY 2.0", color: "#3f5f6e", tone: "#1c5a70" },
    { n: "1814", a: 1.335, year: "1814", title: t("Dampfdruck", "Steam press"), text: t("Dampf treibt die Walzen: 1.100 Zeitungsbogen in der Stunde.", "Steam drives the cylinders: 1,100 newspaper sheets an hour."), by: t("Schnellpresse von Koenig & Bauer", "Koenig & Bauer press"), color: "#a6563c", tone: "#d8d8d8" },
    { n: "1914", a: 0.94, year: t("ab 1914", "from 1914"), title: t("Automat", "Automatic press"), text: t("Der Heidelberger Tiegel legt das Papier mit Greifarmen selbst ein.", "The Heidelberg platen feeds the paper with its own gripper arms."), by: "Foto: Clemens Pfeiffer, Wien", color: "#4b4a57", tone: "#3a3c40" },
    { n: "1980", a: 1.5, year: "1980", title: t("Nadeldrucker", "Dot matrix"), text: t("Neun Nadeln bringen das Drucken an den Heimcomputer.", "Nine pins bring printing to the home computer."), by: "Foto: DTIHCG, CC0", color: "#d9b98c", tone: "#b8b09a", dark: true },
    { n: "1984", a: 0.94, year: t("ab 1984", "from 1984"), title: t("Laserdrucker", "Laser printer"), text: t("Licht zeichnet die Seite. Das Büro druckt leise und schnell.", "Light draws the page. Offices print quietly and fast."), by: "Foto: Norsk Teknisk Museum, CC BY-SA 4.0", color: "#4c6577", tone: "#d0d2d2" },
    { n: "2011", a: 0.94, year: "2011", title: t("3D-Drucker", "3D printer"), text: t("Aus Papier wird Kunststoff: Schicht für Schicht entsteht ein Ding.", "Paper gives way to plastic: objects grow layer by layer."), by: "Foto: Guy Sie, CC BY-SA 2.0", color: "#647d69", tone: "#8a9a6a" },
    { n: "now", a: 0.94, year: t("heute", "today"), title: t("Raketenteile", "Rocket parts"), text: t("Die NASA zündet Triebwerke mit Teilen aus dem 3D-Drucker.", "NASA fires engines with parts from a 3D printer."), by: "Foto: NASA/MSFC/David Olive", color: "#b4583a", tone: "#5a3a20" },
  ];
  const last = (items.length - 1) * PRINTER_WALL.step;
  // Zeitschiene hinter den Karten
  B(g, last + cw + 0.16, 0.012, 0.012, mat("#8a6a3a", { surf: "gold" }), last / 2, 1.155, 0.006);
  items.forEach((it, i) => {
    const x = i * PRINTER_WALL.step;
    // schlichte Museumsetiketten: helles Papier, dunkle Schrift (keine bunten Infokarten)
    it.color = "#f1ece2";
    const fg = "#2a2522";
    const ph = 0.615;
    card(g, cw, ch, 1000, (c, w, h) => {
      c.fillStyle = it.color;
      c.fillRect(0, 0, w, h);
      // Bildfeld
      c.fillStyle = "#fbf8f2";
      c.fillRect(25, 25, w - 50, ph * 1000 + 30);
      const y0 = ph * 1000 + 70;
      c.fillStyle = fg;
      fit(c, it.year, 500, 92, SERIF, w - 70);
      c.fillText(it.year, 34, y0 + 84);
      fit(c, it.title, 700, 52, SANS, w - 70);
      c.fillText(it.title, 36, y0 + 150);
      textBlock(c, it.text, 36, y0 + 216, w - 66, 45, `600 39px ${SANS}`, fg);
      c.globalAlpha = 0.8;
      fit(c, it.by, 500, 19, SANS, w - 70);
      c.fillText(it.by, 36, h - 22);
      c.globalAlpha = 1;
    }, x, ch / 2, { z: 0.018, thick: 0.02, side: it.color, dim: 0.74 });
    const pw = it.a > 1 ? cw - 0.075 : ph * it.a;
    photo(ctx, g, `print-${it.n}`, pw, pw / it.a, x, ch - 0.04 - ph / 2, { z: 0.0388, tone: it.tone, dim: 0.74 });
  });
  card(g, 3.3, 0.24, 620, (c, w, h) => {
    c.fillStyle = "#f1e4cb";
    c.fillRect(0, 0, w, h);
    c.fillStyle = INK;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const s = t("Vom Buchdruck zum 3D-Druck", "From letterpress to 3D printing");
    fit(c, s, 500, 96, SERIF, w - 80);
    c.fillText(s, w / 2, h / 2 + 6);
  }, last / 2, 1.33, { z: 0.004, thick: 0.006, side: "#f1e4cb", dim: 0.74 });
  return bake(g);
}

// ---------------------------------------------------------------------------
// F – Skizzen: moderne Formen der Architektur, mit Bleistift
// ---------------------------------------------------------------------------

export const SKETCH_WALL = { w: 1.94, h: 2.06 };

export function sketchWall(ctx: RoomCtx, t: T, frame: THREE.Material) {
  const { w: W, h: H } = SKETCH_WALL;
  const g = group();
  B(g, W + 0.05, H + 0.05, 0.025, frame, 0, -0.025, 0.0125);
  B(g, W, H, 0.006, mat("#c89a66", { surf: "wood" }), 0, 0, 0.028);
  const z = 0.032;
  const sheets: { n: number; w: number; a: number; x: number; y: number; r: number; name: string; idea: string }[] = [
    { n: 2, w: 1.08, a: 1.6484, x: -0.37, y: 1.548, r: -0.008, name: t("Schalenpavillon", "Shell pavilion"), idea: t("dünn wie eine Eierschale", "thin as an eggshell") },
    { n: 1, w: 0.51, a: 0.7895, x: 0.6, y: 1.553, r: 0.012, name: t("Drehturm", "Twisting tower"), idea: t("bremst den Wind", "tames the wind") },
    { n: 3, w: 0.78, a: 1.4218, x: -0.5, y: 0.856, r: 0.01, name: t("Terrassenhaus", "Terrace tower"), idea: t("jede Etage ein Garten", "a garden on every floor") },
    { n: 6, w: 0.86, a: 1.5974, x: 0.46, y: 0.862, r: -0.009, name: t("Schleifenhaus", "Loop house"), idea: t("ein Rundweg ohne Ende", "an endless walk") },
    { n: 4, w: 0.86, a: 2.259, x: -0.48, y: 0.3, r: -0.007, name: t("Baumdach", "Tree canopy"), idea: t("sammelt Regen und Sonne", "collects rain and sun") },
    { n: 5, w: 0.88, a: 2.381, x: 0.465, y: 0.306, r: 0.009, name: t("Kristallhalle", "Crystal hall"), idea: t("gefaltet wie Papier", "folded like paper") },
  ];
  sheets.forEach((s, i) => {
    const ih = s.w / s.a;
    const sh = group(g, [s.x, s.y, z + i * 0.0012]);
    sh.rotation.z = s.r;
    M(G.box(s.w + 0.024, ih + 0.076, 0.002), mat("#d6d3cc", { surf: "paper" }), [0, -0.024, 0.001], undefined, sh);
    M(G.plane(s.w, ih), imageMat(photoTexture(url(`arch-${s.n}`), "#e4e1da", ctx.invalidate), 0, 0.8), [0, 0, 0.0026], undefined, sh, { noShadow: true });
    M(G.plane(s.w, 0.05), imageMat(canvasTex(Math.round(s.w * 1500), 75, (c, w, h) => {
      c.fillStyle = "#faf7f0";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#2e2e36";
      c.textBaseline = "middle";
      const line = `${s.name}: ${s.idea}`;
      fit(c, line, 700, 56, HAND, w - 30);
      c.fillText(line, 14, h / 2);
    }, { wrap: false }), 0, 0.8), [0, -ih / 2 - 0.027, 0.0026], undefined, sh, { noShadow: true });
    M(G.sph(0.011, 14, 10), mat(i % 2 ? "#a6563c" : "#4c6577", { surf: "plastic" }), [0, ih / 2 - 0.004, 0.009], undefined, sh);
  });
  card(g, W - 0.06, 0.135, 900, (c, w, h) => {
    c.fillStyle = "#f1e4cb";
    c.fillRect(0, 0, w, h);
    c.fillStyle = INK;
    c.textBaseline = "middle";
    c.font = `900 92px ${SANS}`;
    c.fillText(t("Skizzen", "Sketches"), 34, h / 2 + 4);
    const x = 34 + c.measureText(t("Skizzen", "Sketches")).width + 40;
    c.font = `700 60px ${SANS}`;
    c.fillText(t("Moderne Formen der Architektur", "Modern forms in architecture"), x, h / 2 + 6, w - x - 30);
  }, 0, H - 0.092, { z, thick: 0.002, side: "#f1e4cb", dim: 0.8 });
  return bake(g);
}
