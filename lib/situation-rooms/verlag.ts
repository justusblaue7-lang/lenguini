/**
 * Verlag Legerio (Raum D, Schreiberstube). In der Buchhandlung unter dem Dach legt die lernende
 * Person dem Verleger Legerio ihr Manuskript vor:
 *   A  Mindmap der Figuren und ihrer Beziehungen   (Whiteboard)
 *   B  Mindmap der Orte                              (Whiteboard)
 *   C  Mindmap mit Themen, Gefühlen, Typischem fürs Genre (Whiteboard)
 *   D  Klappentext
 *   E  die erste Szene – ab ovo: Ort und Hauptfigur werden eingeführt
 * dazu ein Umschlag (eines von zehn Motiven, Titel, eigener Name). Legerio liest und entscheidet;
 * verlegte Bücher stehen in seinem Laden. Gespeichert im Browser, ohne React und ohne three.js.
 */

import type { TargetLang } from "./vocab";

/** Legerio als Figur im Raum und sein Platz an der Theke (Spot) */
export const LEGERIO = "legerio";
export const VERLAG_SPOT = "verlag";

export type CoverId = "mond" | "wald" | "deko" | "wellen" | "leinen" | "bauhaus" | "botanik" | "gipfel" | "krimi" | "karte";
export type GenreId = "abenteuer" | "krimi" | "fantasy" | "liebe" | "scifi" | "grusel" | "komoedie" | "alltag";
export type MapKind = "figuren" | "orte" | "themen";
type T2 = { de: string; en: string };

export const MAP_KINDS: MapKind[] = ["figuren", "orte", "themen"];

/** Mitte der Mindmap (Feynman-Vorlage): bei den Figuren ein Platzhalter für den Namen der Hauptfigur */
export const MAP_TOPIC: Record<MapKind, T2> = {
  figuren: { de: "Hauptfigur", en: "Main character" },
  orte: { de: "Orte", en: "Places" },
  themen: { de: "Themen und Gefühle", en: "Themes and feelings" },
};
/** Platzhalter der Mitte in allen vier Sprachen (dann hat die Hauptfigur noch keinen Namen) */
const HERO_PLACEHOLDERS = ["hauptfigur", "main character", "protagonista", "personnage principal"];

export const GENRES: { id: GenreId; name: T2 }[] = [
  { id: "abenteuer", name: { de: "Abenteuer", en: "Adventure" } },
  { id: "krimi", name: { de: "Krimi", en: "Crime" } },
  { id: "fantasy", name: { de: "Fantasy", en: "Fantasy" } },
  { id: "liebe", name: { de: "Liebesgeschichte", en: "Love story" } },
  { id: "scifi", name: { de: "Science-Fiction", en: "Science fiction" } },
  { id: "grusel", name: { de: "Gruselgeschichte", en: "Ghost story" } },
  { id: "komoedie", name: { de: "Komödie", en: "Comedy" } },
  { id: "alltag", name: { de: "Alltagsgeschichte", en: "Everyday story" } },
];

/** Was Legerio mindestens sehen will */
export const NEED = { cast: 3, links: 2, places: 3, themes: 5, blurbMin: 40, blurbMax: 160, scene: 150 };

export type NoteId =
  | "title"
  | "author"
  | "heroName"
  | "cast"
  | "links"
  | "places"
  | "themes"
  | "blurbShort"
  | "blurbLong"
  | "blurbHero"
  | "sceneShort"
  | "sceneHero"
  | "scenePlace";
export type PraiseId = "dialogue" | "hook" | "richCast" | "manyPlaces" | "richThemes" | "longScene";

export interface Reply {
  at: number;
  ok: boolean;
  notes: NoteId[];
  praise: PraiseId[];
}

export interface Book {
  id: string;
  title: string;
  author: string;
  cover: CoverId;
  genre: GenreId | null;
  /** Klappentext */
  blurb: string;
  /** erste Szene */
  scene: string;
  status: "draft" | "published";
  /** letzte Antwort von Legerio */
  reply: Reply | null;
  published: number | null;
  created: number;
}

export interface VerlagState {
  v: 1;
  books: Book[];
  current: string;
}

// ---------------------------------------------------------------------------
// Mindmaps lesen (Whiteboard-Dokumente; nur die Felder, die hier zählen)
// ---------------------------------------------------------------------------

export interface MapDoc {
  items: readonly { kind: string; text?: string; shape?: string; topic?: boolean; label?: string }[];
}

/** Whiteboard einer Mindmap dieses Buchs */
export const boardIdOf = (book: string, kind: MapKind) => `verlag-${book}-${kind}`;

export interface MapInfo {
  /** Einträge außer der Mitte (Figuren, Orte, Themen) – je die erste Zeile */
  names: string[];
  /** Name der Hauptfigur (Mitte der Figuren-Mindmap), sonst null */
  hero: string | null;
  /** beschriftete Verbindungen */
  links: number;
}

const firstLine = (s: string) =>
  s
    .split(/\n/)[0]
    .replace(/\s+/g, " ")
    .trim();

export function readMap(doc: MapDoc | null): MapInfo {
  const out: MapInfo = { names: [], hero: null, links: 0 };
  if (!doc) return out;
  for (const i of doc.items) {
    if (i.kind === "node") {
      if (i.shape === "image") continue;
      const label = firstLine(i.text ?? "");
      if (!label) continue;
      if (i.topic) {
        if (!HERO_PLACEHOLDERS.includes(label.toLowerCase())) out.hero = label;
      } else out.names.push(label);
    } else if (i.kind === "edge" && (i.label ?? "").trim()) out.links++;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Texte prüfen
// ---------------------------------------------------------------------------

export const words = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

const STOP = new Set(
  "der die das dem den des ein eine einem einen einer eines und oder mit von vom zum zur beim unter neben hinter über ueber the and with from near under over into los las del una unos unas con para sobre entre les des une avec dans sous chez pour sur".split(" "),
);

/** Kommt der Name (oder ein Teil davon) als eigenes Wort im Text vor? */
export function mentions(text: string, name: string) {
  const t = ` ${fold(text).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  const parts = fold(name.split(/[,(–—:;/]/)[0])
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2 && !STOP.has(w));
  return parts.some((w) => t.includes(` ${w} `) || t.includes(` ${w}s `));
}

/** Ort im Text: ein tragendes Wort der Bezeichnung (gebeugt erlaubt: Wortanfang genügt) */
export function mentionsPlace(text: string, place: string) {
  const t = ` ${fold(text).replace(/[^\p{L}\p{N}]+/gu, " ")}`;
  const parts = fold(place)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 4 && !STOP.has(w));
  return parts.some((w) => t.includes(` ${w.slice(0, Math.max(4, w.length - 2))}`));
}

export interface Check {
  hero: string | null;
  cast: number;
  links: number;
  places: number;
  themes: number;
  blurb: number;
  scene: number;
  notes: NoteId[];
  praise: PraiseId[];
}

/** Legerio liest das Manuskript: was fehlt noch, was gefällt ihm? */
export function checkBook(b: Book, maps: Record<MapKind, MapInfo>): Check {
  const a = maps.figuren;
  const hero = a.hero;
  const blurb = words(b.blurb);
  const scene = words(b.scene);
  const notes: NoteId[] = [];
  if (b.title.trim().length < 2) notes.push("title");
  if (b.author.trim().length < 2) notes.push("author");
  if (!hero) notes.push("heroName");
  if (a.names.length < NEED.cast) notes.push("cast");
  if (a.links < NEED.links) notes.push("links");
  if (maps.orte.names.length < NEED.places) notes.push("places");
  if (maps.themen.names.length < NEED.themes) notes.push("themes");
  if (blurb < NEED.blurbMin) notes.push("blurbShort");
  else if (blurb > NEED.blurbMax) notes.push("blurbLong");
  if (hero && blurb >= NEED.blurbMin && !mentions(b.blurb, hero)) notes.push("blurbHero");
  if (scene < NEED.scene) notes.push("sceneShort");
  else {
    if (hero && !mentions(b.scene, hero)) notes.push("sceneHero");
    if (maps.orte.names.length && !maps.orte.names.some((p) => mentionsPlace(b.scene, p))) notes.push("scenePlace");
  }
  const praise: PraiseId[] = [];
  if (/[„“”"«»‹›]|^\s*[—–]\s/m.test(b.scene)) praise.push("dialogue");
  if (/[?…]|\.\.\./.test(b.blurb.trim().slice(-40))) praise.push("hook");
  if (a.names.length >= 5) praise.push("richCast");
  if (maps.orte.names.length >= 5) praise.push("manyPlaces");
  if (maps.themen.names.length >= 8) praise.push("richThemes");
  if (scene >= 400) praise.push("longScene");
  return { hero, cast: a.names.length, links: a.links, places: maps.orte.names.length, themes: maps.themen.names.length, blurb, scene, notes, praise };
}

/** Teile des Manuskripts und ob sie Legerios Mindestmaß erreichen */
export function partsDone(c: Check, b: Book) {
  const has = (...n: NoteId[]) => !n.some((x) => c.notes.includes(x));
  return {
    cover: has("title", "author"),
    figuren: has("heroName", "cast", "links"),
    orte: has("places"),
    themen: has("themes"),
    blurb: has("blurbShort", "blurbLong", "blurbHero"),
    scene: has("sceneShort", "sceneHero", "scenePlace") && b.scene.trim().length > 0,
  };
}

// ---------------------------------------------------------------------------
// Laden: Preis, Verkauf, Honorar
// ---------------------------------------------------------------------------

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Ladenpreis in Euro */
export const priceOf = (b: Book) => [12.9, 13.9, 14.9, 15.9, 16.9][hash(b.id) % 5];

/** verkaufte Exemplare: eins am ersten Tag, danach etwa vier am Tag */
export function soldOf(b: Book, now = Date.now()) {
  if (!b.published) return 0;
  const hours = Math.max(0, (now - b.published) / 3.6e6);
  return Math.min(9999, 1 + Math.floor(hours / 6));
}

/** Honorar der Autorin bzw. des Autors: zehn Prozent vom Ladenpreis je verkauftem Buch */
export const feeOf = (b: Book, now = Date.now()) => Math.round(soldOf(b, now) * priceOf(b) * 10) / 100;

// ---------------------------------------------------------------------------
// Legerios Programm und die Umschläge im Raum
// ---------------------------------------------------------------------------

/** Bücher anderer (erfundener) Autorinnen und Autoren in Legerios Laden */
export const SAMPLE_BOOKS: { cover: CoverId; title: Record<TargetLang, string>; author: string }[] = [
  { cover: "mond", title: { de: "Die Stadt unter dem Mond", en: "The Town Beneath the Moon", es: "La ciudad bajo la luna", fr: "La ville sous la lune" }, author: "Ida Wendel" },
  { cover: "karte", title: { de: "Die Karte des Kartografen", en: "The Cartographer’s Map", es: "El mapa del cartógrafo", fr: "La carte du cartographe" }, author: "Lea Marin" },
  { cover: "krimi", title: { de: "Das Schlüsselloch", en: "The Keyhole", es: "El ojo de la cerradura", fr: "Le trou de la serrure" }, author: "Max Kessler" },
  { cover: "wald", title: { de: "Der Fuchs im Tannenwald", en: "The Fox in the Pine Forest", es: "El zorro del bosque de abetos", fr: "Le renard de la forêt de sapins" }, author: "Jonas Brook" },
  { cover: "gipfel", title: { de: "Über den Wolken", en: "Above the Clouds", es: "Sobre las nubes", fr: "Au-dessus des nuages" }, author: "Tom Berger" },
  { cover: "botanik", title: { de: "Der Garten der Erinnerung", en: "The Garden of Memory", es: "El jardín de la memoria", fr: "Le jardin de la mémoire" }, author: "Rosa Ferreira" },
  { cover: "wellen", title: { de: "Sieben Wellen bis zur Insel", en: "Seven Waves to the Island", es: "Siete olas hasta la isla", fr: "Sept vagues jusqu’à l’île" }, author: "Mika Sato" },
  { cover: "leinen", title: { de: "Das Vermächtnis der Bibliothekarin", en: "The Librarian’s Legacy", es: "El legado de la bibliotecaria", fr: "L’héritage de la bibliothécaire" }, author: "Henriette Adler" },
  { cover: "deko", title: { de: "Das Hotel am Ende der Nacht", en: "The Hotel at the End of the Night", es: "El hotel al final de la noche", fr: "L’hôtel au bout de la nuit" }, author: "Clara Voss" },
  { cover: "bauhaus", title: { de: "Kreis, Quadrat, Dreieck", en: "Circle, Square, Triangle", es: "Círculo, cuadrado, triángulo", fr: "Cercle, carré, triangle" }, author: "Paul Lindner" },
];

export interface Face {
  cover: CoverId;
  title: string;
  author: string;
}
const face = (b: Book): Face => ({ cover: b.cover, title: b.title.trim(), author: b.author.trim() });

/**
 * Umschläge für den Raum: `own` – die eigenen Bücher (verlegte, das neueste zuerst; danach das
 * Manuskript in Arbeit, sobald es einen Titel hat) fürs Romanregal; `shop` – die Auslage in den
 * Schaufenstern: verlegte eigene Bücher vorn, dann Legerios Programm in der Raumsprache.
 */
export function bookFaces(s: VerlagState, lang: TargetLang, slots = 8): { own: Face[]; shop: Face[] } {
  const pub = publishedBooks(s).map(face);
  const cur = s.books.find((b) => b.id === s.current);
  const own = cur && cur.status === "draft" && cur.title.trim() ? [...pub, face(cur)] : pub;
  const samples = SAMPLE_BOOKS.map((b) => ({ cover: b.cover, title: b.title[lang], author: b.author }));
  return { own, shop: [...pub, ...samples].slice(0, slots) };
}

// ---------------------------------------------------------------------------
// Speichern
// ---------------------------------------------------------------------------

const KEY = "sr-verlag-1";
export const COVER_IDS: CoverId[] = ["mond", "wald", "deko", "wellen", "leinen", "bauhaus", "botanik", "gipfel", "krimi", "karte"];

const uid = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

export function newBook(cover: CoverId = "mond"): Book {
  return { id: uid(), title: "", author: "", cover, genre: null, blurb: "", scene: "", status: "draft", reply: null, published: null, created: Date.now() };
}

function fresh(): VerlagState {
  const b = newBook();
  return { v: 1, books: [b], current: b.id };
}

/** Stand aus dem Browser oder ein übergebener (Vergleich zweier Fassungen) */
export function loadVerlag(raw?: string): VerlagState {
  if (typeof window === "undefined") return fresh();
  try {
    const s = JSON.parse(raw ?? localStorage.getItem(KEY) ?? "null") as VerlagState | null;
    if (s && s.v === 1 && Array.isArray(s.books) && s.books.length) {
      const books = s.books
        .filter((b) => b && typeof b.id === "string")
        .map((b) => ({ ...newBook(), ...b, cover: COVER_IDS.includes(b.cover) ? b.cover : "mond" }));
      if (books.length) return { v: 1, books, current: books.some((b) => b.id === s.current) ? s.current : books[0].id };
    }
  } catch {
    // ohne Speicher: neues Manuskript
  }
  return fresh();
}

export function saveVerlag(s: VerlagState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    window.dispatchEvent(new CustomEvent("lenguini-sr-verlag"));
  } catch {
    // voll oder gesperrt: nur für diese Sitzung
  }
}

/** verlegte Bücher, das neueste zuerst */
export const publishedBooks = (s: VerlagState) => s.books.filter((b) => b.status === "published").sort((a, b) => (b.published ?? 0) - (a.published ?? 0));
