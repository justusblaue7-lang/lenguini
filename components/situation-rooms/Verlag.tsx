"use client";

import dynamic from "next/dynamic";
import { useDeferredValue, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { COVER_ART, COVERS, coverOf, drawCover, loadCovers } from "@/lib/situation-rooms/covers";
import {
  COVER_IDS,
  GENRES,
  MAP_TOPIC,
  NEED,
  SAMPLE_BOOKS,
  boardIdOf,
  checkBook,
  feeOf,
  mentions,
  mentionsPlace,
  newBook,
  partsDone,
  priceOf,
  publishedBooks,
  readMap,
  soldOf,
  words,
  type Book,
  type CoverId,
  type MapInfo,
  type MapKind,
  type NoteId,
  type PraiseId,
  type Reply,
  type VerlagState,
} from "@/lib/situation-rooms/verlag";
import { loadBoard, saveBoard, type BoardDoc, type BoardItem } from "./whiteboard/model";
import type { TargetLang } from "@/lib/situation-rooms/vocab";

// Das Whiteboard erst laden, wenn eine Mindmap geöffnet wird
const Whiteboard = dynamic(() => import("./whiteboard/Whiteboard").then((m) => m.Whiteboard), { ssr: false });

/**
 * Buchhandlung & Verlag Legerio (Raum D, Schreiberstube): das Manuskript in fünf Teilen –
 * A–C Mindmaps auf dem Whiteboard (Feynman-Vorlage), D Klappentext und E erste Szene am
 * Schreibtisch –, dazu der Umschlag (zehn Motive, Titel, eigener Name). Legerio liest und
 * entscheidet nach festen, sichtbaren Kriterien; angenommene Bücher stehen im Laden und im
 * Schaufenster. Den Zustand hält RoomViewer (gespeichert im Browser).
 */

type T = (de: string, en: string) => string;
type TV = (de: string, en: string, vars: Record<string, string | number>) => string;
export type VerlagTab = "manuskript" | "umschlag" | "laden";
type PartId = MapKind | "blurb" | "scene";
type Overlay = { kind: "map"; map: MapKind } | { kind: "text"; part: "blurb" | "scene" } | null;

const MAX_BOOKS = 12;

const BTN = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#1C120C]/14 bg-white px-3 text-[0.82rem] font-semibold text-[#1C120C] transition-colors hover:border-[#1C120C]/30 hover:bg-[#FBF7F1] disabled:opacity-35";
const BTN_GO = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#C65220] bg-[#F26A21] px-3 text-[0.82rem] font-semibold text-white hover:bg-[#C65220] disabled:opacity-40";
const LABEL = "text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#1C120C]/55";
const INPUT = "mt-1 block h-10 w-full rounded-[2px] border border-[#1C120C]/18 bg-white px-2.5 text-[0.95rem] text-[#1C120C] outline-none placeholder:text-[#1C120C]/35 focus:border-[#1C120C]/60";
const seg = (on: boolean) => `rounded-[2px] border text-[0.8rem] font-semibold transition-colors ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/14 bg-white text-[#1C120C] hover:border-[#1C120C]/35"}`;

const PARTS: { id: PartId; letter: string; title: [string, string] }[] = [
  { id: "figuren", letter: "A", title: ["Figuren und ihre Beziehungen", "Characters and their relationships"] },
  { id: "orte", letter: "B", title: ["Orte der Geschichte", "Places in the story"] },
  { id: "themen", letter: "C", title: ["Themen, Gefühle, Genre", "Themes, feelings, genre"] },
  { id: "blurb", letter: "D", title: ["Klappentext", "Blurb"] },
  { id: "scene", letter: "E", title: ["Erste Szene", "First scene"] },
];
const partOf = (id: PartId) => PARTS.find((p) => p.id === id) ?? PARTS[0];

/** Was Legerio noch fehlt – in seinen Worten */
const NOTE: Record<NoteId, [string, string]> = {
  title: ["Dein Buch braucht einen Titel.", "Your book needs a title."],
  author: ["Auf den Umschlag gehört dein Name.", "Your name belongs on the cover."],
  heroName: ["Gib deiner Hauptfigur einen Namen – in der Mitte der Figuren-Mindmap.", "Give your main character a name – in the centre of the character map."],
  cast: ["Ich möchte mindestens {need} weitere Figuren kennenlernen.", "I’d like to meet at least {need} more characters."],
  links: ["Beschrifte mindestens {need} Verbindungen: Wie stehen die Figuren zueinander?", "Label at least {need} connections: how are the characters related?"],
  places: ["Zeig mir mindestens {need} Orte deiner Geschichte.", "Show me at least {need} places in your story."],
  themes: ["Sammle mindestens {need} Themen, Gefühle oder typische Dinge deines Genres.", "Collect at least {need} themes, feelings or things typical of your genre."],
  blurbShort: ["Der Klappentext ist noch zu knapp: {min} bis {max} Wörter, bitte.", "The blurb is still too short: {min} to {max} words, please."],
  blurbLong: ["Der Klappentext ist zu lang – auf die Rückseite passen höchstens {max} Wörter.", "The blurb is too long – at most {max} words fit on the back cover."],
  blurbHero: ["Nenne deine Hauptfigur im Klappentext beim Namen.", "Mention your main character by name in the blurb."],
  sceneShort: ["Die erste Szene braucht mindestens {need} Wörter.", "The first scene needs at least {need} words."],
  sceneHero: ["Lass deine Hauptfigur gleich in der ersten Szene auftreten.", "Let your main character appear right in the first scene."],
  scenePlace: ["Die erste Szene sollte an einem Ort aus deiner Orte-Mindmap spielen.", "The first scene should take place somewhere from your map of places."],
};
const NOTE_VARS: Partial<Record<NoteId, Record<string, number>>> = {
  cast: { need: NEED.cast },
  links: { need: NEED.links },
  places: { need: NEED.places },
  themes: { need: NEED.themes },
  blurbShort: { min: NEED.blurbMin, max: NEED.blurbMax },
  blurbLong: { max: NEED.blurbMax },
  sceneShort: { need: NEED.scene },
};
/** Was ihm gefällt */
const PRAISE: Record<PraiseId, [string, string]> = {
  dialogue: ["Die wörtliche Rede bringt Leben in die Szene.", "The dialogue brings the scene to life."],
  hook: ["Der Klappentext endet offen – da will man weiterlesen.", "The blurb ends on an open note – it makes me want to read on."],
  richCast: ["Was für ein reiches Figurenensemble!", "What a rich cast of characters!"],
  manyPlaces: ["Deine Welt hat viele Schauplätze – das macht neugierig.", "Your world has many settings – that makes me curious."],
  richThemes: ["Deine Themen haben Tiefe.", "Your themes have depth."],
  longScene: ["Eine ausführliche erste Szene – stark.", "A detailed first scene – strong."],
};

const LOCALE: Record<TargetLang, string> = { de: "de-DE", en: "en-GB", es: "es-ES", fr: "fr-FR" };
const eur = (lang: TargetLang, v: number) => new Intl.NumberFormat(LOCALE[lang], { style: "currency", currency: "EUR" }).format(v);
const day = (lang: TargetLang, at: number) => new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "long", year: "numeric" }).format(at);

function readAll(id: string): Record<MapKind, MapInfo> {
  return {
    figuren: readMap(loadBoard(boardIdOf(id, "figuren"))),
    orte: readMap(loadBoard(boardIdOf(id, "orte"))),
    themen: readMap(loadBoard(boardIdOf(id, "themen"))),
  };
}

/** Aufgeschlagenes Buch (Kopfzeile und Handy-Menü) */
export const BOOK_PATH = "M12 6.6C10.2 5.2 7.4 4.5 4 4.5v13c3.4 0 6.2.7 8 2.1 1.8-1.4 4.6-2.1 8-2.1v-13c-3.4 0-6.2.7-8 2.1zM12 6.6v13";
export function BookIcon({ className = "h-5 w-5 text-[#F26A21]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d={BOOK_PATH} />
    </svg>
  );
}

/** Umschlag als Bild (zeichnet neu, sobald Schriften und Gemälde geladen sind) */
function CoverArt({ id, title, author, w, h, label, className = "" }: { id: CoverId; title: string; author: string; w: number; h: number; label?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fonts, setFonts] = useState(false);
  useEffect(() => {
    let alive = true;
    loadCovers().then(() => {
      if (alive) setFonts(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    drawCover(g, id, title, author, cv.width, cv.height);
  }, [id, title, author, w, h, fonts]);
  return <canvas ref={ref} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={`block shrink-0 bg-[#E9E1D3] ${className}`} style={{ width: w, height: h }} />;
}

function Field({ label, children, aside }: { label: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mt-5 first:mt-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className={LABEL}>{label}</p>
        {aside && <span className="text-[0.76rem] tabular-nums text-[#1C120C]/60">{aside}</span>}
      </div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function Tick({ ok }: { ok: boolean }) {
  return (
    <span aria-hidden="true" className={`mt-[0.2em] flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] text-[0.66rem] font-bold ${ok ? "bg-[#1C120C] text-white" : "border border-[#1C120C]/30"}`}>
      {ok ? "✓" : ""}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Bedienelement
// ---------------------------------------------------------------------------

interface Props {
  t: T;
  tv: TV;
  lang: TargetLang;
  state: VerlagState;
  /** Zustand ändern: bekommt eine frische Kopie zum Bearbeiten */
  change(fn: (s: VerlagState) => void): void;
  tab: VerlagTab;
  onTab(tab: VerlagTab): void;
  /** Legerio hat entschieden (für seine Geste im Raum) */
  onVerdict(ok: boolean): void;
  /** Mindmap oder Schreibtisch offen: der Raum darf ruhen */
  onOverlay(open: boolean): void;
  onClose(): void;
}

export function VerlagPanel(p: Props) {
  const { t, tv, lang, state, change, tab, onTab, onVerdict, onOverlay, onClose } = p;
  const book = state.books.find((b) => b.id === state.current) ?? state.books[0];
  // Die Mindmaps dieses Buchs (RoomViewer hängt das Panel je Buch neu ein)
  const [maps, setMaps] = useState(() => readAll(book.id));
  const [overlay, setOverlayState] = useState<Overlay>(null);
  const [fresh, setFresh] = useState(false);
  const [now, setNow] = useState(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const overlayCb = useRef(onOverlay);
  useLayoutEffect(() => {
    overlayCb.current = onOverlay;
  });
  // beim Schließen des Panels gilt auch keine Mindmap mehr als offen
  useEffect(() => () => overlayCb.current(false), []);
  // Verkäufe laufen weiter, solange das Panel offen ist
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 30000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);

  const setOverlay = (o: Overlay) => {
    setOverlayState(o);
    onOverlay(o !== null);
  };
  const edit = (fn: (b: Book) => void) =>
    change((s) => {
      const b = s.books.find((x) => x.id === book.id);
      if (b) fn(b);
    });
  const check = checkBook(book, maps);
  const done = partsDone(check, book);
  const nDone = Object.values(done).filter(Boolean).length;
  const published = book.status === "published";

  const add = () =>
    change((s) => {
      if (s.books.length >= MAX_BOOKS) return;
      const used = new Set(s.books.map((b) => b.cover));
      const b = newBook(COVER_IDS.find((c) => !used.has(c)) ?? "nacht");
      s.books.push(b);
      s.current = b.id;
    });
  const remove = () => {
    if (!window.confirm(t("Dieses Manuskript löschen? Die Mindmaps dazu werden auch gelöscht.", "Delete this manuscript? Its mind maps will be deleted too."))) return;
    for (const k of ["figuren", "orte", "themen"] as MapKind[]) saveBoard(boardIdOf(book.id, k), { v: 1, items: [] });
    change((s) => {
      s.books = s.books.filter((b) => b.id !== book.id);
      if (!s.books.length) s.books.push(newBook());
      s.current = s.books[0].id;
    });
  };
  const submit = () => {
    const m = readAll(book.id);
    setMaps(m);
    const c = checkBook(book, m);
    const ok = c.notes.length === 0;
    const at = Date.now();
    edit((b) => {
      b.reply = { at, ok, notes: c.notes, praise: c.praise };
      if (ok) {
        b.status = "published";
        b.published = at;
      }
    });
    setFresh(true);
    onVerdict(ok);
    onTab("manuskript");
    bodyRef.current?.scrollTo({ top: 0 });
  };
  const openPart = (id: PartId) => {
    if (id === "blurb" || id === "scene") return setOverlay({ kind: "text", part: id });
    // Die Mindmap hängt an der Nummer des Manuskripts: Ein neues muss dafür schon gespeichert sein
    change(() => {});
    setOverlay({ kind: "map", map: id });
  };

  const tabs: [VerlagTab, string][] = [
    ["manuskript", t("Manuskript", "Manuscript")],
    ["umschlag", t("Umschlag", "Cover")],
    ["laden", t("Im Laden", "In the shop")],
  ];
  const untitled = t("Ohne Titel", "Untitled");

  return (
    <>
      <aside
        data-sr-hud
        data-sr-panel
        data-sr-shift
        aria-label={t("Buchhandlung & Verlag Legerio", "Legerio Books & Publishing")}
        className="absolute bottom-4 left-4 top-[var(--sr-top,6rem)] z-[6] flex w-[25rem] flex-col overflow-hidden rounded-[2px] border border-[#1C120C]/14 bg-[#FFFBF6] text-[#1C120C] phone:inset-x-2 phone:bottom-[5.25rem] phone:top-auto phone:h-[58%] phone:w-auto [@media(max-height:520px)]:!bottom-2 [@media(max-height:520px)]:!right-auto [@media(max-height:520px)]:!top-14 [@media(max-height:520px)]:!h-auto [@media(max-height:520px)]:!w-[min(23rem,56vw)]"
      >
        <header className="flex items-start justify-between gap-3 px-5 pb-2 pt-3.5 phone:px-4 phone:pt-2 [@media(max-height:520px)]:pb-1">
          <div className="min-w-0 [@media(max-height:520px)]:flex [@media(max-height:520px)]:flex-1 [@media(max-height:520px)]:items-center [@media(max-height:520px)]:gap-3">
            <p className="truncate font-serif text-[0.86rem] italic text-[#C65220] phone:hidden">{t("Buchhandlung & Verlag Legerio", "Legerio Books & Publishing")}</p>
            <h3 lang={book.title.trim() ? lang : undefined} className="truncate text-[1.2rem] font-semibold leading-tight tracking-[-0.02em] [@media(max-height:520px)]:min-w-0 [@media(max-height:520px)]:flex-1 [@media(max-height:520px)]:text-[1.05rem]">
              {book.title.trim() || t("Dein Manuskript", "Your manuscript")}
            </h3>
            <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[0.78rem] [@media(max-height:520px)]:mt-0 [@media(max-height:520px)]:shrink-0 [@media(max-height:520px)]:flex-nowrap">
              {state.books.length > 1 && (
                <select
                  value={book.id}
                  onChange={(e) =>
                    change((s) => {
                      s.current = e.target.value;
                    })
                  }
                  aria-label={t("Manuskript wählen", "Choose a manuscript")}
                  className="h-7 max-w-[13rem] rounded-[2px] border border-[#1C120C]/14 bg-white px-1.5 text-[0.78rem] text-[#1C120C] [@media(max-height:520px)]:max-w-[7.5rem]"
                >
                  {state.books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {(b.title.trim() || untitled) + (b.status === "published" ? ` · ${t("verlegt", "published")}` : "")}
                    </option>
                  ))}
                </select>
              )}
              <button type="button" onClick={add} disabled={state.books.length >= MAX_BOOKS} className="h-7 font-semibold text-[#C65220] hover:underline disabled:opacity-40">
                + {t("Neues Manuskript", "New manuscript")}
              </button>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={t("Schließen", "Close")} className="-mr-2 h-10 w-10 shrink-0 text-2xl leading-none text-[#1C120C]/50 hover:text-[#1C120C] [@media(max-height:520px)]:h-8">
            ×
          </button>
        </header>
        <div role="tablist" aria-label={t("Buchhandlung & Verlag Legerio", "Legerio Books & Publishing")} className="grid grid-cols-3 border-b border-[#1C120C]/12 px-5 phone:px-4">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => onTab(id)}
              className={`-mb-px h-10 border-b-2 text-[0.86rem] font-semibold transition-colors [@media(max-height:520px)]:h-9 ${tab === id ? "border-[#F26A21] text-[#1C120C]" : "border-transparent text-[#1C120C]/55 hover:text-[#1C120C]"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-4 phone:px-4 [@media(max-height:520px)]:py-2">
          {tab === "manuskript" && (
            <div>
              {book.reply && <Letter t={t} tv={tv} lang={lang} book={book} reply={book.reply} fresh={fresh} />}
              <button type="button" onClick={() => onTab("umschlag")} className={`flex w-full items-center gap-3 text-left ${book.reply ? "mt-4" : ""}`}>
                <CoverArt id={book.cover} title={book.title} author={book.author} w={44} h={66} className="border border-[#1C120C]/14" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.95rem] font-semibold leading-tight">{t("Umschlag", "Cover")}</span>
                  <span className="mt-0.5 block truncate text-[0.78rem] text-[#1C120C]/60">
                    {[book.title.trim() || untitled, book.author.trim() || t("ohne Namen", "no name yet")].join(" · ")}
                  </span>
                </span>
                <Tick ok={done.cover} />
              </button>
              <ol className="mt-3 divide-y divide-[#1C120C]/10 border-y border-[#1C120C]/10">
                {PARTS.map((part) => {
                  const ok = done[part.id];
                  return (
                    <li key={part.id}>
                      <button type="button" onClick={() => openPart(part.id)} className="group flex w-full items-start gap-3 py-3 text-left [@media(max-height:520px)]:py-2">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] font-serif text-[1rem] font-bold ${ok ? "bg-[#1C120C] text-white" : "border border-[#1C120C]/25 text-[#1C120C]"}`}>{part.letter}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.95rem] font-semibold leading-tight">{t(...part.title)}</span>
                          <PartStatus t={t} tv={tv} id={part.id} maps={maps} book={book} />
                        </span>
                        <span className="mt-1 flex shrink-0 items-center gap-2 text-[0.78rem] font-semibold text-[#C65220] group-hover:underline">
                          {part.id === "blurb" || part.id === "scene" ? t("Schreiben", "Write") : t("Mindmap", "Mind map")}
                          <Tick ok={ok} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-3 text-[0.76rem] leading-snug text-[#1C120C]/55">
                {t("Legerio prüft, ob alle Teile vollständig sind. Wie gut deine Geschichte ist, besprichst du mit deinem Tutor.", "Legerio checks that every part is complete. How good your story is, you discuss with your tutor.")}
              </p>
              {!published && (
                <button type="button" onClick={remove} className="mt-3 text-[0.76rem] font-semibold text-[#1C120C]/50 hover:text-[#9B3322] hover:underline">
                  {t("Manuskript löschen", "Delete manuscript")}
                </button>
              )}
            </div>
          )}
          {tab === "umschlag" && <CoverTab t={t} lang={lang} book={book} edit={edit} />}
          {tab === "laden" && <ShopTab t={t} tv={tv} lang={lang} state={state} now={now} />}
        </div>
        {tab !== "laden" && (
          <div className="border-t border-[#1C120C]/12 p-4 phone:p-3 [@media(max-height:520px)]:!p-2">
            {published ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-[0.82rem] leading-snug text-[#1C120C]/70">{tv("Verlegt am {date}", "Published on {date}", { date: day(lang, book.published ?? book.created) })}</p>
                <button type="button" onClick={() => onTab("laden")} className={BTN}>
                  {t("Im Laden ansehen", "See it in the shop")}
                </button>
              </div>
            ) : (
              <>
                <div className="mb-2.5 flex items-center gap-3 [@media(max-height:520px)]:hidden">
                  <div className="h-1 flex-1 bg-[#1C120C]/8">
                    <div className="h-full bg-[#F26A21] transition-[width] duration-500" style={{ width: `${(nDone / 6) * 100}%` }} />
                  </div>
                  <span className="text-[0.76rem] tabular-nums text-[#1C120C]/60">{tv("{n} von 6 Teilen fertig", "{n} of 6 parts ready", { n: nDone })}</span>
                </div>
                <button type="button" onClick={submit} className={`${BTN_GO} h-11 w-full text-[0.9rem] [@media(max-height:520px)]:h-9`}>
                  <BookIcon className="h-5 w-5" />
                  {t("Legerio vorlegen", "Submit to Legerio")}
                </button>
              </>
            )}
          </div>
        )}
      </aside>

      {overlay?.kind === "text" && (
        <Writer
          t={t}
          tv={tv}
          lang={lang}
          part={overlay.part}
          book={book}
          maps={maps}
          onCommit={(text) =>
            edit((b) => {
              b[overlay.part] = text;
            })
          }
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay?.kind === "map" && (
        <Whiteboard
          key={boardIdOf(book.id, overlay.map)}
          roomId="bestseller"
          boardId={boardIdOf(book.id, overlay.map)}
          letter={partOf(overlay.map).letter}
          title={t(...partOf(overlay.map).title)}
          kicker={t("Manuskript für Legerio", "Manuscript for Legerio")}
          t={t}
          topic={[MAP_TOPIC[overlay.map].de, MAP_TOPIC[overlay.map].en]}
          autoFeynman
          brief={(items) => <MapBrief t={t} tv={tv} kind={overlay.map} items={items} />}
          onClose={(doc: BoardDoc) => {
            const kind = overlay.map;
            setMaps((m) => ({ ...m, [kind]: readMap(doc) }));
            setOverlay(null);
          }}
        />
      )}
    </>
  );
}

/** Stand eines Teils in einer Zeile */
function PartStatus({ t, tv, id, maps, book }: { t: T; tv: TV; id: PartId; maps: Record<MapKind, MapInfo>; book: Book }) {
  const cls = "mt-0.5 block text-[0.78rem] leading-snug text-[#1C120C]/60";
  if (id === "figuren") {
    const a = maps.figuren;
    return (
      <span className={cls}>
        {a.hero ? tv("Hauptfigur: {name}", "Main character: {name}", { name: a.hero }) : t("Hauptfigur noch ohne Namen", "Main character not named yet")}
        {" · "}
        {tv("Figuren: {n} (mindestens {need})", "Characters: {n} (at least {need})", { n: a.names.length, need: NEED.cast })}
        {" · "}
        {tv("Beschriftete Verbindungen: {n} (mindestens {need})", "Labelled connections: {n} (at least {need})", { n: a.links, need: NEED.links })}
      </span>
    );
  }
  if (id === "orte") return <span className={cls}>{tv("Orte: {n} (mindestens {need})", "Places: {n} (at least {need})", { n: maps.orte.names.length, need: NEED.places })}</span>;
  if (id === "themen") return <span className={cls}>{tv("Einträge: {n} (mindestens {need})", "Entries: {n} (at least {need})", { n: maps.themen.names.length, need: NEED.themes })}</span>;
  if (id === "blurb") return <span className={cls}>{tv("Wörter: {n} ({min} bis {max})", "Words: {n} ({min} to {max})", { n: words(book.blurb), min: NEED.blurbMin, max: NEED.blurbMax })}</span>;
  return <span className={cls}>{tv("Wörter: {n} (mindestens {need})", "Words: {n} (at least {need})", { n: words(book.scene), need: NEED.scene })}</span>;
}

/** Legerios Antwort als Brief */
function Letter({ t, tv, lang, book, reply, fresh }: { t: T; tv: TV; lang: TargetLang; book: Book; reply: Reply; fresh: boolean }) {
  const name = book.author.trim();
  return (
    <section aria-live="polite" aria-label={t("Antwort von Legerio", "Reply from Legerio")} className={`border bg-[#FFFDF8] px-4 py-3.5 ${fresh ? "border-[#1C120C]/40" : "border-[#1C120C]/14"}`}>
      <div className="flex items-baseline justify-between gap-3 border-b border-[#1C120C]/10 pb-2">
        <p className="font-serif text-[0.74rem] uppercase tracking-[0.16em] text-[#1C120C]/60">Legerio · {t("Bücher und Verlag", "Books and publishing")}</p>
        <p className="shrink-0 text-[0.72rem] tabular-nums text-[#1C120C]/50">{day(lang, reply.at)}</p>
      </div>
      <p className={`mt-2.5 font-serif text-[1.25rem] font-semibold leading-tight ${reply.ok ? "text-[#2C5A3A]" : "text-[#9B3322]"}`}>{reply.ok ? t("Angenommen!", "Accepted!") : t("Noch nicht ganz.", "Not quite yet.")}</p>
      <div className="mt-2 font-serif text-[0.98rem] leading-[1.55] text-[#3A2216]">
        <p>{name ? tv("Hallo {name},", "Hello {name},", { name }) : t("Hallo,", "Hello,")}</p>
        <p className="mt-1">
          {reply.ok
            ? tv("ich habe „{title}“ gelesen – und ich verlege es! Ab heute steht dein Buch in meinem Schaufenster.", "I’ve read “{title}” – and I’m publishing it! From today your book is in my shop window.", { title: book.title.trim() })
            : t("ich habe dein Manuskript gelesen. Bevor ich es verlegen kann, fehlt mir noch etwas:", "I’ve read your manuscript. Before I can publish it, I still need a few things:")}
        </p>
        {!reply.ok && (
          <ul className="mt-2 space-y-1.5">
            {reply.notes.map((n) => (
              <li key={n} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-[0.75em] h-px w-3 shrink-0 bg-[#9B3322]" />
                <span>{tv(NOTE[n][0], NOTE[n][1], NOTE_VARS[n] ?? {})}</span>
              </li>
            ))}
          </ul>
        )}
        {reply.praise.length > 0 && (
          <>
            <p className="mt-2.5">{t("Was mir schon gefällt:", "What I already like:")}</p>
            <ul className="mt-1 space-y-1">
              {reply.praise.map((n) => (
                <li key={n} className="flex gap-2.5">
                  <span aria-hidden="true" className="mt-[0.75em] h-px w-3 shrink-0 bg-[#2C5A3A]" />
                  <span>{t(...PRAISE[n])}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {reply.ok && <p className="mt-2">{tv("Ladenpreis {price} – 10 % davon gehen als Honorar an dich.", "Cover price {price} – 10% of it goes to you as your royalty.", { price: eur(lang, priceOf(book)) })}</p>}
        <p className="mt-2.5 italic">{t("Herzlich, dein Legerio", "Warmly, Legerio")}</p>
      </div>
    </section>
  );
}

function CoverTab({ t, lang, book, edit }: { t: T; lang: TargetLang; book: Book; edit(fn: (b: Book) => void): void }) {
  // Die zehn Vorschaubilder zeichnen den Titel etwas verzögert (flüssiges Tippen)
  const title = useDeferredValue(book.title);
  const author = useDeferredValue(book.author);
  return (
    <div>
      <div className="flex gap-4">
        <CoverArt id={book.cover} title={book.title} author={book.author} w={124} h={186} label={t("Vorschau des Umschlags", "Cover preview")} className="border border-[#1C120C]/14" />
        <div className="min-w-0 flex-1 space-y-3">
          <label className="block">
            <span className={LABEL}>{t("Titel", "Title")}</span>
            <input
              value={book.title}
              onChange={(e) =>
                edit((b) => {
                  b.title = e.target.value;
                })
              }
              maxLength={80}
              lang={lang}
              spellCheck
              placeholder={t("Titel deines Buchs", "Your book’s title")}
              className={INPUT}
            />
          </label>
          <label className="block">
            <span className={LABEL}>{t("Dein Name", "Your name")}</span>
            <input
              value={book.author}
              onChange={(e) =>
                edit((b) => {
                  b.author = e.target.value;
                })
              }
              maxLength={40}
              autoComplete="off"
              placeholder={t("So steht es auf dem Umschlag", "As it will appear on the cover")}
              className={INPUT}
            />
          </label>
        </div>
      </div>
      <Field label={t("Genre", "Genre")}>
        <div className="grid grid-cols-2 gap-1.5">
          {GENRES.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={book.genre === g.id}
              onClick={() =>
                edit((b) => {
                  b.genre = b.genre === g.id ? null : g.id;
                })
              }
              className={`${seg(book.genre === g.id)} h-9 px-2`}
            >
              {t(g.name.de, g.name.en)}
            </button>
          ))}
        </div>
      </Field>
      <Field label={t("Motiv", "Design")} aside={t(coverOf(book.cover).name.de, coverOf(book.cover).name.en)}>
        <ul className="grid grid-cols-4 gap-2">
          {COVERS.map((c) => {
            const on = book.cover === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={t(c.name.de, c.name.en)}
                  title={t(c.name.de, c.name.en)}
                  onClick={() =>
                    edit((b) => {
                      b.cover = c.id;
                    })
                  }
                  className={`block w-full rounded-[2px] p-[3px] transition-colors ${on ? "outline outline-2 outline-[#1C120C]" : "outline outline-1 outline-[#1C120C]/14 hover:outline-[#1C120C]/45"}`}
                >
                  <CoverArt id={c.id} title={title} author={author} w={56} h={84} className="mx-auto" />
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[0.72rem] leading-snug text-[#1C120C]/55">
          {COVER_ART[book.cover].von}, {COVER_ART[book.cover].jahr} · {t("gemeinfrei", "public domain")}
        </p>
      </Field>
    </div>
  );
}

function ShopTab({ t, tv, lang, state, now }: { t: T; tv: TV; lang: TargetLang; state: VerlagState; now: number }) {
  const pub = publishedBooks(state);
  const at = now || 0;
  const total = pub.reduce((s, b) => s + feeOf(b, at), 0);
  return (
    <div>
      <Field label={t("Deine Bücher im Laden", "Your books in the shop")}>
        {pub.length ? (
          <>
            <ul className="divide-y divide-[#1C120C]/10 border-y border-[#1C120C]/10">
              {pub.map((b) => (
                <li key={b.id} className="flex gap-3 py-3">
                  <CoverArt id={b.cover} title={b.title} author={b.author} w={56} h={84} className="border border-[#1C120C]/14" />
                  <div className="min-w-0 flex-1">
                    <p lang={lang} className="truncate text-[0.95rem] font-semibold leading-tight">
                      {b.title}
                    </p>
                    <p className="truncate text-[0.8rem] text-[#1C120C]/60">{b.author}</p>
                    <dl className="mt-1.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-[0.78rem] tabular-nums">
                      <dt className="text-[#1C120C]/55">{t("Ladenpreis", "Cover price")}</dt>
                      <dd className="text-right">{eur(lang, priceOf(b))}</dd>
                      <dt className="text-[#1C120C]/55">{t("Verkauft", "Sold")}</dt>
                      <dd className="text-right">{soldOf(b, at)}</dd>
                      <dt className="text-[#1C120C]/55">{t("Dein Honorar (10 %)", "Your royalty (10%)")}</dt>
                      <dd className="text-right font-semibold">{eur(lang, feeOf(b, at))}</dd>
                    </dl>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex items-baseline justify-between gap-3 text-[0.86rem]">
              <span className="font-semibold">{t("Honorar insgesamt", "Total royalties")}</span>
              <span className="font-semibold tabular-nums">{eur(lang, total)}</span>
            </p>
            <p className="mt-1 text-[0.74rem] leading-snug text-[#1C120C]/50">{t("Spielgeld: Legerio rechnet mit etwa vier verkauften Büchern am Tag.", "Play money: Legerio reckons on about four copies sold a day.")}</p>
          </>
        ) : (
          <p className="text-[0.86rem] leading-snug text-[#1C120C]/65">
            {t("Noch steht kein Buch von dir im Laden. Leg Legerio dein Manuskript vor – was er annimmt, steht hier und im Schaufenster.", "None of your books is in the shop yet. Submit your manuscript to Legerio – whatever he accepts appears here and in the shop window.")}
          </p>
        )}
      </Field>
      <Field label={t("Außerdem im Programm", "Also on the list")} aside={tv("{n} Bücher", "{n} books", { n: SAMPLE_BOOKS.length })}>
        <ul className="grid grid-cols-4 gap-x-2 gap-y-3">
          {SAMPLE_BOOKS.map((s) => (
            <li key={s.cover}>
              <CoverArt id={s.cover} title={s.title[lang]} author={s.author} w={72} h={108} label={`${s.title[lang]} – ${s.author}`} className="border border-[#1C120C]/10" />
              <p lang={lang} className="mt-1 line-clamp-2 text-[0.7rem] font-semibold leading-tight">
                {s.title[lang]}
              </p>
              <p className="truncate text-[0.66rem] text-[#1C120C]/55">{s.author}</p>
            </li>
          ))}
        </ul>
      </Field>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Auftrag neben der Mindmap (im Whiteboard)
// ---------------------------------------------------------------------------

function MapBrief({ t, tv, kind, items }: { t: T; tv: TV; kind: MapKind; items: BoardItem[] }) {
  const info = readMap({ items });
  const [open, setOpen] = useState(() => typeof window === "undefined" || window.innerWidth >= 768);
  const part = partOf(kind);
  const rows: [boolean, string][] =
    kind === "figuren"
      ? [
          [!!info.hero, info.hero ? tv("Hauptfigur: {name}", "Main character: {name}", { name: info.hero }) : t("Name der Hauptfigur in die Mitte", "Main character’s name in the centre")],
          [info.names.length >= NEED.cast, tv("Figuren: {n} (mindestens {need})", "Characters: {n} (at least {need})", { n: info.names.length, need: NEED.cast })],
          [info.links >= NEED.links, tv("Beschriftete Verbindungen: {n} (mindestens {need})", "Labelled connections: {n} (at least {need})", { n: info.links, need: NEED.links })],
        ]
      : kind === "orte"
        ? [[info.names.length >= NEED.places, tv("Orte: {n} (mindestens {need})", "Places: {n} (at least {need})", { n: info.names.length, need: NEED.places })]]
        : [[info.names.length >= NEED.themes, tv("Einträge: {n} (mindestens {need})", "Entries: {n} (at least {need})", { n: info.names.length, need: NEED.themes })]];
  const brief =
    kind === "figuren"
      ? t("Schreib den Namen deiner Hauptfigur in die Mitte, ringsum die anderen Figuren. Verbinde sie und beschrifte die Verbindungen: Wer ist wem was?", "Write your main character’s name in the centre and the other characters around it. Connect them and label the connections: who is what to whom?")
      : kind === "orte"
        ? t("Sammle die Orte deiner Geschichte. Notiere zu jedem, wie er aussieht, klingt oder riecht.", "Collect the places in your story. Note how each one looks, sounds or smells.")
        : t("Themen, Gefühle und was für dein Genre typisch ist: Worum geht es, wie fühlt es sich an?", "Themes, feelings and what is typical of your genre: what is it about, how does it feel?");
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="pointer-events-auto flex max-w-[22rem] items-center gap-2.5 rounded-[2px] border border-[#1C120C]/14 bg-white py-2 pl-2 pr-3.5 text-left hover:border-[#1C120C]/40"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] bg-[#1C120C] font-serif text-[0.85rem] font-bold text-white">{part.letter}</span>
        <span className="min-w-0 truncate text-[0.88rem] font-semibold">{t(...part.title)}</span>
        <span aria-hidden="true" className="text-[#1C120C]/40">
          ▾
        </span>
      </button>
    );
  return (
    <section aria-label={t("Für Legerio", "For Legerio")} className="pointer-events-auto w-[23rem] max-w-full rounded-[2px] border border-[#1C120C]/14 bg-white p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] bg-[#1C120C] font-serif text-[0.85rem] font-bold text-white">{part.letter}</span>
        <span className="text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-[#C65220]">{t("Für Legerio", "For Legerio")}</span>
        <span className="flex-1" />
        <button type="button" onClick={() => setOpen(false)} aria-label={t("Einklappen", "Collapse")} aria-expanded={true} className="-mr-1 flex h-7 w-7 items-center justify-center rounded-[2px] text-[#1C120C]/45 hover:bg-[#1C120C]/6 hover:text-[#1C120C]">
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
            <path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <h3 className="mt-2.5 text-[1.02rem] font-semibold leading-snug">{t(...part.title)}</h3>
      <p className="mt-1 text-[0.86rem] leading-snug text-[#4A2A18]">{brief}</p>
      <ul className="mt-3 space-y-1.5 border-t border-[#1C120C]/10 pt-3">
        {rows.map(([ok, label]) => (
          <li key={label} className="flex gap-2 text-[0.82rem] leading-snug">
            <Tick ok={ok} />
            <span className={ok ? "" : "text-[#1C120C]/70"}>{label}</span>
          </li>
        ))}
      </ul>
      {kind === "figuren" && <p className="mt-2.5 text-[0.74rem] leading-snug text-[#1C120C]/55">{t("Doppelklick auf eine Verbindung: beschriften.", "Double-click a connection to label it.")}</p>}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Schreibtisch: Klappentext (D) und erste Szene (E)
// ---------------------------------------------------------------------------

function Writer({
  t,
  tv,
  lang,
  part,
  book,
  maps,
  onCommit,
  onClose,
}: {
  t: T;
  tv: TV;
  lang: TargetLang;
  part: "blurb" | "scene";
  book: Book;
  maps: Record<MapKind, MapInfo>;
  onCommit(text: string): void;
  onClose(): void;
}) {
  const [text, setText] = useState(book[part]);
  const areaId = useId();
  const area = () => document.getElementById(areaId) as HTMLTextAreaElement | null;
  const latest = useRef({ text, onCommit, onClose });
  useLayoutEffect(() => {
    latest.current = { text, onCommit, onClose };
  });
  // speichern, sobald das Tippen kurz ruht
  useEffect(() => {
    const id = window.setTimeout(() => latest.current.onCommit(text), 450);
    return () => window.clearTimeout(id);
  }, [text]);
  useEffect(() => {
    (document.getElementById(areaId) as HTMLTextAreaElement | null)?.focus({ preventScroll: true });
    // Escape schließt den Schreibtisch (vor dem Raum, der sonst das Panel schließen würde)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      latest.current.onCommit(latest.current.text);
      latest.current.onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [areaId]);
  const close = () => {
    onCommit(text);
    onClose();
  };
  const insert = (s: string) => {
    const el = area();
    const a = el?.selectionStart ?? text.length;
    const b = el?.selectionEnd ?? text.length;
    const before = text.slice(0, a);
    const pad = before && !/\s$/.test(before) ? " " : "";
    const next = before + pad + s + text.slice(b);
    setText(next);
    const at = (before + pad + s).length;
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at, at);
    });
  };

  const n = words(text);
  const hero = maps.figuren.hero;
  const isBlurb = part === "blurb";
  const placeOk = maps.orte.names.some((p) => mentionsPlace(text, p));
  const rows: [boolean, string][] = isBlurb
    ? [
        [n >= NEED.blurbMin && n <= NEED.blurbMax, tv("{min} bis {max} Wörter", "{min} to {max} words", { min: NEED.blurbMin, max: NEED.blurbMax })],
        [!!hero && mentions(text, hero), hero ? tv("nennt die Hauptfigur: {name}", "names the main character: {name}", { name: hero }) : t("nennt die Hauptfigur (Name in Mindmap A)", "names the main character (name in map A)")],
      ]
    : [
        [n >= NEED.scene, tv("mindestens {need} Wörter", "at least {need} words", { need: NEED.scene })],
        [!!hero && mentions(text, hero), hero ? tv("die Hauptfigur tritt auf: {name}", "the main character appears: {name}", { name: hero }) : t("die Hauptfigur tritt auf (Name in Mindmap A)", "the main character appears (name in map A)")],
        [placeOk, t("spielt an einem Ort aus Mindmap B", "is set in a place from map B")],
      ];
  const tip = isBlurb ? t("Tipp: Ende mit einer offenen Frage – dann will man das Buch aufschlagen.", "Tip: end on an open question – it makes people want to open the book.") : t("Tipp: Beginne ab ovo – mit dem Ort und der Hauptfigur, bevor die Handlung Fahrt aufnimmt. Wörtliche Rede macht die Szene lebendig.", "Tip: begin ab ovo – with the place and the main character, before the plot picks up speed. Dialogue brings the scene to life.");
  const groups: [string, string[], (s: string) => boolean][] = [
    [t("Figuren", "Characters"), [...(hero ? [hero] : []), ...maps.figuren.names], (s) => mentions(text, s)],
    [t("Orte", "Places"), maps.orte.names, (s) => mentionsPlace(text, s)],
    ...(isBlurb ? ([[t("Themen und Gefühle", "Themes and feelings"), maps.themen.names, (s: string) => mentions(text, s)]] as [string, string[], (s: string) => boolean][]) : []),
  ];
  const p = partOf(part);

  return (
    <div role="dialog" aria-modal="true" aria-label={t(...p.title)} className="absolute inset-0 z-[40] flex flex-col bg-[#F3EEE6] text-[#1C120C]">
      <header className="flex items-center justify-between gap-3 border-b border-[#1C120C]/12 bg-[#FFFBF6] px-5 py-3 phone:px-3 phone:py-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] bg-[#1C120C] font-serif text-lg font-bold text-white phone:h-9 phone:w-9">{p.letter}</span>
          <div className="min-w-0">
            <p className="truncate font-serif text-[0.86rem] italic text-[#C65220]">{book.title.trim() ? tv("Manuskript „{title}“", "Manuscript “{title}”", { title: book.title.trim() }) : t("Manuskript für Legerio", "Manuscript for Legerio")}</p>
            <h3 className="truncate text-[1.15rem] font-semibold leading-tight">{t(...p.title)}</h3>
          </div>
        </div>
        <button type="button" onClick={close} className="h-11 shrink-0 rounded-[2px] bg-[#1C120C] px-5 text-[0.92rem] font-semibold text-white hover:bg-[#3a2a20] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]">
          {t("Fertig", "Done")}
        </button>
      </header>
      <div className="flex min-h-0 flex-1 gap-6 overflow-hidden p-6 phone:flex-col phone:gap-2 phone:p-2">
        <div className="flex min-h-0 flex-1 justify-center">
          <div className="flex min-h-0 w-full max-w-[44rem] flex-col border border-[#1C120C]/14 bg-white">
            <textarea
              id={areaId}
              value={text}
              onChange={(e) => setText(e.target.value)}
              lang={lang}
              spellCheck
              aria-label={t(...p.title)}
              placeholder={
                isBlurb
                  ? t("Worum geht es? Wer ist die Hauptfigur, was will sie, was steht auf dem Spiel? Verrate nicht das Ende.", "What is it about? Who is the main character, what do they want, what is at stake? Don’t give away the ending.")
                  : t("Wo beginnt deine Geschichte? Beschreibe den Ort mit allen Sinnen und lass deine Hauptfigur auftreten.", "Where does your story begin? Describe the place with all your senses and let your main character appear.")
              }
              className="min-h-0 flex-1 resize-none bg-transparent px-10 py-8 font-serif text-[1.12rem] leading-[1.75] text-[#2A1A10] outline-none placeholder:text-[#1C120C]/35 phone:px-4 phone:py-4 phone:text-[1.02rem]"
            />
            <div className="flex items-center justify-between gap-3 border-t border-[#1C120C]/10 px-4 py-2 text-[0.8rem] tabular-nums text-[#1C120C]/60">
              <span>{tv("Wörter: {n}", "Words: {n}", { n })}</span>
              <span>{isBlurb ? tv("{min} bis {max} Wörter", "{min} to {max} words", { min: NEED.blurbMin, max: NEED.blurbMax }) : tv("mindestens {need} Wörter", "at least {need} words", { need: NEED.scene })}</span>
            </div>
          </div>
        </div>
        {/* Handy: oben kompakt – Kriterien in einer Zeile, Namen in waagrecht scrollenden Reihen */}
        <aside className="w-[19rem] shrink-0 overflow-y-auto phone:order-first phone:max-h-[38%] phone:w-auto">
          <section className="border border-[#1C120C]/14 bg-white p-4 phone:px-3 phone:py-2">
            <p className="text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-[#C65220] phone:hidden">{t("Legerio achtet auf", "Legerio looks for")}</p>
            <ul aria-label={t("Legerio achtet auf", "Legerio looks for")} className="mt-2 space-y-1.5 phone:mt-0 phone:flex phone:flex-wrap phone:gap-x-4 phone:gap-y-1 phone:space-y-0">
              {rows.map(([ok, label]) => (
                <li key={label} className="flex gap-2 text-[0.84rem] leading-snug phone:text-[0.78rem]">
                  <Tick ok={ok} />
                  <span className={ok ? "" : "text-[#1C120C]/70"}>{label}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[0.78rem] leading-snug text-[#1C120C]/60 phone:hidden">{tip}</p>
          </section>
          <section className="mt-3 border border-[#1C120C]/14 bg-white p-4 phone:mt-1.5 phone:px-3 phone:py-2">
            <p className="text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-[#C65220] phone:hidden">{t("Aus deinen Mindmaps", "From your mind maps")}</p>
            {groups.every(([, list]) => !list.length) ? (
              <p className="mt-2 text-[0.8rem] leading-snug text-[#1C120C]/60">{t("Noch leer – was du in den Mindmaps A bis C sammelst, steht hier zum Einfügen bereit.", "Still empty – whatever you collect in maps A to C appears here, ready to insert.")}</p>
            ) : (
              groups.map(([label, list, has]) =>
                list.length ? (
                  <div key={label} className="mt-2.5 phone:mt-1 phone:flex phone:items-center phone:gap-2 phone:first:mt-0">
                    <p className="text-[0.72rem] font-semibold text-[#1C120C]/55 phone:w-[4.5rem] phone:shrink-0 phone:truncate">{label}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5 phone:mt-0 phone:min-w-0 phone:flex-1 phone:flex-nowrap phone:overflow-x-auto phone:pb-0.5">
                      {list.map((s, i) => {
                        const used = has(s);
                        return (
                          <button
                            key={`${s}-${i}`}
                            type="button"
                            onClick={() => insert(s)}
                            title={t("Einfügen", "Insert")}
                            className={`max-w-full shrink-0 truncate rounded-[2px] border px-2 py-1 text-[0.8rem] ${i === 0 && label === t("Figuren", "Characters") && hero ? "font-semibold" : ""} ${used ? "border-[#1C120C]/45 bg-[#1C120C]/5" : "border-[#1C120C]/16 bg-white hover:border-[#1C120C]/45"}`}
                          >
                            {used && <span aria-hidden="true">✓ </span>}
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null,
              )
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
