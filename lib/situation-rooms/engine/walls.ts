import * as THREE from "three";
import { B, G, M, bake, group, mat, glow, rod, type V3 } from "./kit";
import { canvasTex, photoTexture, textBlock, wrapLines, HAND, HANDS, INK, SANS, SERIF } from "./textures";
import { quality } from "./quality";
import type { RoomCtx } from "./ctx";
import type { TargetLang } from "../vocab";

/**
 * Bildwände der Räume: Stellenwand (A), Bestseller (D), Storyboard (E),
 * Ideen-Generator, Druckergeschichte und Architekturskizzen (F). Jedes Bild ist ein eigener Abzug
 * mit Papierdicke – gestochen scharf und mit echtem Schatten; Schrift zeichnet der Canvas.
 *
 * Bilder in public/situation-rooms/walls (…-s.webp fürs Handy). Das Storyboard ist ein eigenes Rendering
 * (ohne Figur); der Ideen-Generator zeigt gemeinfreie Fotos von NASA/JPL-Caltech; die übrigen Fotos stammen
 * von Wikimedia Commons, Nachweise im Impressum.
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
// D – Bestseller: berühmte Romane in ihren Originaleinbänden
// ---------------------------------------------------------------------------

/** Bücherbord für die Wand, Unterkante bei y = 0; ein Platz gehört dem Roman der lernenden Person */
/**
 * Freier Platz im Bestsellerregal, solange es noch kein eigenes Buch gibt: ein Legerio-Umschlag
 * (Sternennacht) mit „Dein Roman“ – erst schlicht in der Grundfarbe, nach dem Laden mit dem Gemälde.
 */
function ownFallback(ctx: RoomCtx, t: T) {
  const tex = canvasTex(600, 900, (c, cw, ch) => {
    c.fillStyle = "#14213f";
    c.fillRect(0, 0, cw, ch);
  }, { wrap: false });
  const p = import("../covers")
    .then(async (m) => {
      await m.loadCovers();
      if (!ctx.alive()) return;
      const cv = tex.image as HTMLCanvasElement;
      const g = cv.getContext("2d");
      if (!g) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      m.drawCover(g, "nacht", t("Dein Roman", "Your novel"), t("Dein Name", "Your name"), cv.width, cv.height);
      tex.needsUpdate = true;
      ctx.invalidate();
    })
    .catch(() => {});
  ctx.wait(p, 1500);
  return tex;
}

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
        : ownFallback(ctx, t);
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
  // Ruhig wie in einer Ausstellung: vier rahmenlose Abzüge auf Trägerplatten in einer Reihe, darunter je
  // ein Schildchen mit Nummer und einem Wort, oben ein Titelschild. Echte Fotos (NASA/JPL-Caltech,
  // gemeinfrei): wie der Mars-Hubschrauber Ingenuity entstanden ist – derselbe, der auf der Leinwand der
  // Pitchbühne steht
  const { w: W, h: H } = IDEA_WALL;
  const g = group();
  void frame;
  const steps = [t("Erster Prototyp", "First prototype"), t("Bauen", "Building"), t("Testen", "Testing"), t("Fliegen", "Flying")];
  const S = 0.95;
  const gap = (W - S * steps.length) / (steps.length - 1);
  const cy = 1.25;
  const edge = mat("#2a2b2c", { surf: "matte" });
  const ink = "#1d1b1a";
  steps.forEach((label, i) => {
    const x = -W / 2 + S / 2 + i * (S + gap);
    // Trägerplatte mit dunkler Kante, darauf das Foto
    B(g, S, S, 0.012, edge, x, cy - S / 2, 0.006);
    M(G.plane(S, S), imageMat(photoTexture(url(`werden-${i + 1}`), "#6f6a64", ctx.invalidate), 0, 0.95), [x, cy, 0.0122], undefined, g, { noShadow: true });
    card(g, S, 0.09, 900, (c, w, h) => {
      c.fillStyle = "#fbfaf7";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#F26A21";
      c.font = `600 ${h * 0.5}px ${SANS}`;
      c.textBaseline = "middle";
      c.fillText(String(i + 1), h * 0.32, h * 0.54);
      c.fillStyle = ink;
      c.font = `500 ${h * 0.5}px ${SANS}`;
      c.fillText(label, h * 0.32 + c.measureText("0").width + h * 0.42, h * 0.54);
    }, x, cy - S / 2 - 0.1, { z: 0.001, side: "#e9e5de" });
  });
  // Titelschild über dem ersten Bild
  const tw = 1.55;
  card(g, tw, 0.15, 900, (c, w, h) => {
    c.fillStyle = "#fbfaf7";
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    c.textBaseline = "alphabetic";
    fit(c, t("Von der Idee zum Produkt", "From idea to product"), 600, Math.round(h * 0.42), SANS, w - h * 0.5);
    c.fillText(t("Von der Idee zum Produkt", "From idea to product"), h * 0.25, h * 0.52);
    c.fillStyle = "rgba(29,27,26,0.6)";
    fit(c, t("Mars-Hubschrauber Ingenuity · Fotos: NASA/JPL-Caltech", "Ingenuity Mars helicopter · Photos: NASA/JPL-Caltech"), 400, Math.round(h * 0.22), SANS, w - h * 0.5);
    c.fillText(t("Mars-Hubschrauber Ingenuity · Fotos: NASA/JPL-Caltech", "Ingenuity Mars helicopter · Photos: NASA/JPL-Caltech"), h * 0.25, h * 0.84);
  }, -W / 2 + tw / 2, H - 0.12, { z: 0.001, side: "#e9e5de" });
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
