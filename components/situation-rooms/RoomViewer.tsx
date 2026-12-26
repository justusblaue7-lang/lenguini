"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/lib/i18n";
import { usePrefersReducedMotion } from "@/lib/motion";
import { ROOMS, roomById, type RoomId, type RoomTask } from "@/lib/situation-rooms/rooms";
import {
  cityOf,
  getSituationState,
  learnWord,
  lookOf,
  resetCity,
  resetLook,
  setCityPieces,
  setScenario,
  setTargetLang,
  updateLook,
  useSituationState,
  type CatalogKind,
  type FloorId,
  type LightId,
  type TaskStatus,
} from "@/lib/situation-rooms/store";
import { METRICS, PIECES, evaluate, type CityPiece, type Metric, type PieceKind } from "@/lib/situation-rooms/city";
import { TARGET_LANGS, VOCAB, type TargetLang, type VocabKey } from "@/lib/situation-rooms/vocab";
import { speak } from "@/lib/situation-rooms/speak";
import type { PickInfo, PlanData, RoomViewer as Engine } from "@/lib/situation-rooms/engine";
import { boardPreview, loadBoard, type BoardDoc } from "./whiteboard/model";
import { RecallPanel } from "./RecallPanel";
import { posterSrc } from "./posters";
import { ShelfPanel, type ShelfDoc } from "./ShelfPanel";
import { taskIn } from "@/lib/situation-rooms/task-lang";
import { projekteVon } from "@/lib/situation-rooms/operatoren";
import { ProjektListe } from "./ProjektListe";
import { FreiSchreiben, PmModellLeiste, ProjektModus, pmBereiche, usePmLayout, type PmTab, type PmTeil, type PmWerkzeug } from "./ProjektModus";
import { ProjektErgebnis } from "./ProjektErgebnis";
import { TEILE, WERKZEUGE, benutzt, gelesen, pmStandLaden, pmStandSichern, teilGewaehlt, type PmStand, type Teil, type Werkzeug } from "@/lib/situation-rooms/ergebnis";
import { mediumVon } from "@/lib/situation-rooms/projekt";
import { alteAufnahmenLoeschen } from "@/lib/situation-rooms/aufnahmen";
import { AuftragAbgabe, AuftragSchreiben } from "@/components/schule/AuftragErgebnis";
import { GermanToggle, TaskLang } from "./task-lang-ui";
import { useRoomT, useRoomTv } from "./room-t";
import { CLAPPER_PATH, ClapperIcon, FilmPanel, Viewfinder, type FilmApi, type FilmTab, type Take } from "./FilmSet";
import { loadFilm, saveFilm, type FilmState } from "@/lib/situation-rooms/film";
import { LEGERIO, bookFaces, loadVerlag, saveVerlag, type VerlagState } from "@/lib/situation-rooms/verlag";
import type { VerlagTab } from "./Verlag";
import { loadLengione, saveLengione, type LengioneState } from "@/lib/situation-rooms/lengione";
import type { KompassApi } from "./Berufskompass";
import { useAuftrag } from "@/components/schule/AuftragKontext";
import { AuftragKarte } from "@/components/schule/AuftragKarte";
import { useSpeicherText } from "@/components/schule/Fassungen";
import { MODELL, nummernKurz } from "@/lib/schule/raum";

// Das Whiteboard erst laden, wenn es jemand öffnet
const Whiteboard = dynamic(() => import("./whiteboard/Whiteboard").then((m) => m.Whiteboard), { ssr: false });
// … und den PDF-Leser erst, wenn jemand einen Text aus dem Regal liest
const PdfReader = dynamic(() => import("./PdfReader").then((m) => m.PdfReader), { ssr: false });
// Werkbank der Ideenwerkstatt (3D-Baukasten mit Physik) erst beim Öffnen laden
const Workbench = dynamic(() => import("./workbench/Workbench").then((m) => m.Workbench), { ssr: false });
// Verlag Legerio (Schreiberstube) mit den Buchumschlägen erst beim Öffnen laden
const VerlagPanel = dynamic(() => import("./Verlag").then((m) => m.VerlagPanel), { ssr: false });
// Stadtparlament von Lengione (Politik-Bankett) mit dem großen Stadtplan erst beim Öffnen laden
const Stadtparlament = dynamic(() => import("./Stadtparlament").then((m) => m.Stadtparlament), { ssr: false });
// Berufskompass (Berufs-Atelier) mit den 48 Berufsbildern erst beim Öffnen laden
const Berufskompass = dynamic(() => import("./Berufskompass").then((m) => m.Berufskompass), { ssr: false });

/**
 * Der begehbare Situation Room im Vollbild: Raum (Canvas), Aufgaben, Inspektion, Wörter im Raum,
 * Grundriss, Lenguini als Tutor (Sprechblase, Tipps, Bewertung) – und nach Freigabe freie Gestaltung.
 * In der Stadt der Zukunft zusätzlich das Stadtmodell mit Anzeigen und Baukasten.
 */

const KEINE: RoomTask[] = [];

type Mode = "explore" | "project" | "design";
type PhoneTool = Mode | "board" | "shelf" | "recall" | "tutor" | "film" | "verlag" | "parlament" | "kompass" | "werkbank" | "stadtmodell";

const INK = "#1C120C";
const PANEL = "rounded-[2px] border border-[#1C120C]/14 bg-[#FFFBF6]";
const CHIP = "rounded-[2px] px-3 py-1.5 text-[0.8rem] font-semibold transition-colors";

const WALLS = ["#f4efe7", "#e9dcc4", "#dfe3d6", "#ecd9cc", "#d6dde3", "#2b2522"];
const ACCENTS = ["#F26A21", "#C65220", "#2b2522", "#6f8a5c", "#3A6EA5", "#e9dcc4"];
const FLOORS: { id: FloorId; de: string; en: string; swatch: string }[] = [
  { id: "eiche", de: "Eiche", en: "Oak", swatch: "linear-gradient(90deg,#dcbb92 0 30%,#d2ae84 30% 62%,#e2c39c 62%)" },
  { id: "nuss", de: "Nussbaum", en: "Walnut", swatch: "linear-gradient(90deg,#8d5f40 0 40%,#7f5236 40% 70%,#956847 70%)" },
  { id: "fischgrat", de: "Fischgrät", en: "Parquet", swatch: "repeating-linear-gradient(45deg,#c99a68 0 8px,#b8885a 8px 16px)" },
  { id: "beton", de: "Beton", en: "Concrete", swatch: "radial-gradient(circle at 30% 30%,#d9d4cd,#c9c3bb)" },
  { id: "terrazzo", de: "Terrazzo", en: "Terrazzo", swatch: "radial-gradient(circle at 20% 30%,#F26A21 0 2px,transparent 3px),radial-gradient(circle at 70% 60%,#1C120C 0 2px,transparent 3px),radial-gradient(circle at 45% 80%,#a89a8b 0 2px,transparent 3px),#ebe4d9" },
  { id: "studio", de: "Studioboden", en: "Studio floor", swatch: "radial-gradient(circle at 30% 30%,#635c56,#4b4540)" },
];
const LIGHTS: { id: LightId; de: string; en: string }[] = [
  { id: "morgen", de: "Morgen", en: "Morning" },
  { id: "mittag", de: "Mittag", en: "Noon" },
  { id: "abend", de: "Abend", en: "Evening" },
  { id: "nacht", de: "Nacht", en: "Night" },
];
/** Zugang zum vollständigen Aufgabenpool mit Kennwort – aus, solange die Pools leer sind (pools.ts) */
const POOL_ZUGANG = false;

/** Foto, das im Raum als Hauptbild hängt (public/situation-rooms/fotos), solange im Gestalten nichts anderes gewählt ist */
const RAUM_FOTO: Partial<Record<RoomId, string>> = { job: "atrium", frieden: "parlament", zukunft: "jewel", bestseller: "bibliothek" };
const ROOM_LIGHT: Record<RoomId, LightId> = { job: "mittag", frieden: "mittag", zukunft: "mittag", bestseller: "nacht", studio: "abend", business: "mittag" };
const CATALOG: { kind: CatalogKind; de: string; en: string }[] = [
  { kind: "pflanze", de: "Pflanze", en: "Plant" },
  { kind: "leuchte", de: "Leuchte", en: "Lamp" },
  { kind: "sessel", de: "Sessel", en: "Armchair" },
  { kind: "regal", de: "Regal", en: "Bookcase" },
  { kind: "tisch", de: "Tisch", en: "Table" },
  { kind: "skulptur", de: "Skulptur", en: "Sculpture" },
];
const PALETTE: PieceKind[] = ["windrad", "solar", "tram", "park", "farm", "klinik", "schule", "wasser", "wohnhaus", "hochhaus", "idee"];

/** Regal mit Büchern */
const SHELF_PATH = "M4 3.5v17M20 3.5v17M4 20.5h16M4 12h16M6.5 12V5.5h2V12M9.5 12V6.5h2V12M13 12l1.6-5.8 1.9.5-1.6 5.3M6.5 20.5v-6h2v6M10 20.5v-5h2.5v5";
function ShelfIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F26A21]" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={SHELF_PATH} />
    </svg>
  );
}

/** Aufgeschlagenes Buch – Verlag Legerio */
const BOOK_PATH = "M12 6.6C10.2 5.2 7.4 4.5 4 4.5v13c3.4 0 6.2.7 8 2.1 1.8-1.4 4.6-2.1 8-2.1v-13c-3.4 0-6.2.7-8 2.1zM12 6.6v13";
/** Rathaus mit Säulen – Stadtparlament */
const PARLIAMENT_PATH = "M3.5 20h17M4.5 17.5h15M6 17.5v-7M10 17.5v-7M14 17.5v-7M18 17.5v-7M3.5 10.5h17L12 4.5z";
/** Achteck mit Nadel – Berufskompass (wie COMPASS_PATH im Panel) */
const COMPASS_PATH = "M8.3 3.5h7.4l4.8 4.8v7.4l-4.8 4.8H8.3l-4.8-4.8V8.3zM15.6 8.4l-2.2 5-5 2.2 2.2-5z";
const BENCH_PATH = "M3 9.5h18v3H3zM5 12.5v7M19 12.5v7M5 16h14M8 9.5V6.5h3v3M14.5 9.5l2-4 2 1-1.5 3";
const CITY_PATH = "M3.5 20h17M5 20V10.5l4-2.5V20M9 20V5.5h6V20M15 20v-8h4.5v8M11 8.5h2M11 11.5h2M11 14.5h2";

/** Karte mit Pfeil im Kreis – Active Recall */
function RecallIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F26A21]" aria-hidden="true">
      <rect x="4" y="4.5" width="12" height="15" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7.5 9h5M7.5 12h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M19.5 10.5a4.5 4.5 0 1 1-3.4 7.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="m19.9 7.6-.3 3.1-3-.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}


/** Handy und hochkantes Tablet – wie die Variante „phone“ in app/globals.css */
const NARROW = "(max-width: 1023.98px), (max-height: 520px)";
/** Ohne Auftrag steht wenig Text in den Feldern: nur so hoch wie der Inhalt, damit der Raum sichtbar bleibt */
const KNAPP_LINKS = "h-fit max-h-[calc(100%-var(--sr-top,6rem)-1rem)] phone:max-h-[calc(100%-10rem)] [@media(max-height:520px)]:!max-h-[calc(100%-4rem)]";
const KNAPP_RECHTS = "h-fit max-h-[calc(100%-var(--sr-top-r,8.5rem)-1rem)] phone:max-h-[calc(100%-10rem)] [@media(max-height:520px)]:!max-h-[calc(100%-4rem)]";
const KNAPP_OBJEKT = "roomy:h-fit roomy:max-h-[calc(100%-var(--sr-top-r,8.5rem)-1rem)]";

/** Warum es keinen 3D-Raum gibt: Das Gerät kann es nicht, er ließ sich nicht laden, oder so gewollt */
type NoRoom = "webgl" | "load" | "flat";

export default function RoomViewer({
  roomId,
  onClose,
  onSwitch,
  initialSpot,
  startTask,
  flat = false,
}: {
  roomId: RoomId;
  onClose: () => void;
  onSwitch: (id: RoomId) => void;
  initialSpot?: string;
  /** Auftrag: gleich zu dieser Aufgabe gehen (in der Übersicht gewählt) */
  startTask?: string;
  /** Auftrag ohne 3D-Raum bearbeiten (ältere Geräte, Vorlesehilfe): Aufgaben, Whiteboard und Material */
  flat?: boolean;
}) {
  const t = useRoomT();
  const tv = useRoomTv();
  const { locale } = useLocale();
  const reduced = usePrefersReducedMotion();
  const state = useSituationState();
  const room = roomById(roomId);
  const look = lookOf(state, roomId);
  // Auftrag einer Lehrkraft (Schulserver): eigene Aufgaben, feste Sprache, Whiteboard und Modell nach Vorgabe
  const auftrag = useAuftrag();
  // Ohne Auftrag hängt keine Aufgabe an den Gegenständen: Der Raum ist frei, Aufgaben wählt man unter „Projekte“
  const roomTasks = auftrag ? auftrag.aufgaben : KEINE;
  const tasks: Record<string, TaskStatus> = auftrag ? auftrag.status : {};
  const unlocked = !auftrag || (roomTasks.length > 0 && roomTasks.every((x) => tasks[x.id] === "approved"));
  // Beispielprojekte (öffentlich) – oder der ganze Pool, wenn er aufgeschlossen ist (/api/pool)
  const [poolVoll, setPoolVoll] = useState<{ room: RoomId; tasks: RoomTask[] } | null>(null);
  const poolOffen = !auftrag && poolVoll?.room === roomId && poolVoll.tasks.length > 0;
  const projekte = useMemo(() => projekteVon(poolOffen && poolVoll ? poolVoll.tasks : room.tasks), [room, poolOffen, poolVoll]);
  const ladePool = useCallback(
    () =>
      fetch(`/api/pool?raum=${roomId}`, { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ tasks?: RoomTask[] }>) : null))
        .then((j) => {
          if (j?.tasks) setPoolVoll({ room: roomId, tasks: j.tasks });
          return !!j;
        })
        .catch(() => false),
    [roomId],
  );
  // Sprachaufnahmen gibt es nicht mehr: alte Aufnahmen früherer Versionen aus dem Browser löschen
  useEffect(() => alteAufnahmenLoeschen(), []);
  // schon aufgeschlossen (Cookie)? Dann gleich den ganzen Pool zeigen
  useEffect(() => {
    if (!auftrag && POOL_ZUGANG) void ladePool();
  }, [auftrag, ladePool]);
  const projekteName = poolOffen ? t("Aufgabenpool", "Task pool") : t("Beispielprojekte", "Example projects");
  // das aufgeklappte (= gewählte) Projekt; IDs sind nur je Raum eindeutig
  const [gewaehlt, setGewaehlt] = useState<{ room: RoomId; id: string } | null>(null);
  const projekt = gewaehlt?.room === roomId ? gewaehlt.id : null;
  const lang: TargetLang = auftrag ? auftrag.a.sprache : (state.lang ?? (locale === "de" ? "en" : "de"));
  const boardOn = !auftrag || auftrag.a.whiteboard.an;
  const modelOn = !auftrag || auftrag.a.modell.an;
  const city = cityOf(state);
  const cityEval = useMemo(() => evaluate(city.pieces, city.scenario), [city.pieces, city.scenario]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const leaveInspect = useCallback(() => engineRef.current?.leaveInspect(), []);
  const markerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hoverRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<SVGGElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const headRef = useRef<HTMLDivElement>(null);

  const [failed, setFailed] = useState<NoRoom | null>(flat ? "flat" : null);
  // Auftrag ohne 3D-Raum: Die Aufgabenliste ist dann die ganze Ansicht und bleibt immer offen
  const ohneRaum = !!failed && !!auftrag;
  const [mode, setMode] = useState<Mode>(flat ? "project" : "explore");
  const [hover, setHover] = useState<PickInfo | null>(null);
  const [word, setWord] = useState<{ key: VocabKey; x: number; y: number } | null>(null);
  const [inspecting, setInspecting] = useState<string | null>(null);
  // Blick auf eine Bildwand: der Grundriss würde eine Ecke verdecken
  const [onWall, setOnWall] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [bubble, setBubble] = useState<{ text: string; n: number } | null>(null);
  // Handy: Werkzeuge und Objekttexte öffnen sich nur auf Wunsch
  const [menu, setMenu] = useState(false);
  const [details, setDetails] = useState(false);
  // aus der Aufgabenliste gewählt: diese Aufgabe steht im Feld des Gegenstands ganz oben
  const zurAufgabe = useRef<string | null>(null);
  // Projektmodus: die Aufgabe, an der gerade ohne Ablenkung gearbeitet wird – im Auftrag gleich die,
  // die in der Übersicht mit „Aufgabe beginnen“ gewählt wurde
  const [arbeit, setArbeit] = useState<{ room: RoomId; id: string } | null>(startTask ? { room: roomId, id: startTask } : null);
  const [pmTab, setPmTab] = useState<PmTab>("medium");
  const pmLayout = usePmLayout();
  const wbApi = useRef<{ fertig: () => void; sichern: () => void } | null>(null);
  // für die Engine (Whiteboard, Recall, Regal im Raum angeklickt): das Werkzeug wechseln
  const pmWechsle = useRef<(w: Werkzeug) => void>(() => {});
  // Projektmodus: dieses Modell (Kompass, Verlag) wurde bewusst aus der Aufgabe heraus geöffnet
  const pmOeffnet = useRef<string | null>(null);
  // Projektmodus: gewähltes Werkzeug (null = das Bearbeitungsmedium der Aufgabe), offener Text, Ergebnis
  const [pmWahl, setPmWahl] = useState<Werkzeug | null>(null);
  const [pmLesen, setPmLesen] = useState<ShelfDoc | null>(null);
  const [pmErgebnis, setPmErgebnis] = useState<{ board: BoardDoc | null } | null>(null);
  const [pmStandHier, setPmStandHier] = useState<{ scope: string; s: PmStand } | null>(null);
  // Whiteboard der Aufgabe im Projektmodus (Auftrag: Stand beim Öffnen, wie beim großen Whiteboard)
  const [pmBoard, setPmBoard] = useState<BoardDoc | undefined>(() => (startTask && auftrag?.quelle(startTask)?.bearbeitung === "whiteboard" ? auftrag.boardOeffnen(startTask) : undefined));
  const [fokus, setFokus] = useState<{ task: string | null; n: number }>(flat && startTask ? { task: startTask, n: 1 } : { task: null, n: 0 });
  // Auftrag: Wer von einer Aufgabe aus ans Regal, zu Lenguini oder ans Modell geht, steht beim
  // Schließen wieder bei ihr. Geht man selbst weiter, vergisst onInspect das.
  const [herkunft, setHerkunft] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [celebrate, setCelebrate] = useState<RoomId | null>(null);
  const [citySel, setCitySel] = useState<string | null>(null);
  const [engineTick, setEngineTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const [board, setBoard] = useState(false);
  const [bench, setBench] = useState(false);
  const [boardTask, setBoardTask] = useState<string | null>(null);
  // Auftrag: Stand des Whiteboards beim Öffnen
  const [boardStart, setBoardStart] = useState<BoardDoc | undefined>(undefined);
  const speicherText = useSpeicherText();
  const [recallOpen, setRecallOpen] = useState(false);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [reading, setReading] = useState<ShelfDoc | null>(null);
  const [taskGerman, setTaskGerman] = useState(false);
  // Filmset im Szenenraum: Set, Besetzung, Kamera (gespeichert im Browser), Sucher, Aufnahmen
  const [film, setFilm] = useState<FilmState>(() => loadFilm());
  const [filmOpen, setFilmOpen] = useState(false);
  const [filmTab, setFilmTab] = useState<FilmTab>("set");
  const [filmSel, setFilmSel] = useState(0);
  const [finder, setFinder] = useState(false);
  const [takes, setTakes] = useState<Take[]>([]);
  const filmHere = roomId === "studio" && modelOn;
  const filmShown = filmOpen && filmHere && !finder;
  // Verlag Legerio in der Schreiberstube: Manuskripte (gespeichert im Browser), Panel, Mindmap/Schreibtisch offen
  const [verlag, setVerlag] = useState<VerlagState>(() => loadVerlag());
  const verlagRef = useRef(verlag);
  const [verlagOpen, setVerlagOpen] = useState(false);
  const [verlagTab, setVerlagTab] = useState<VerlagTab>("manuskript");
  const [verlagOverlay, setVerlagOverlay] = useState(false);
  const verlagHere = roomId === "bestseller" && modelOn;
  const verlagShown = verlagOpen && verlagHere;
  const verlagBusy = verlagShown && verlagOverlay;
  // Stadtparlament im Politik-Bankett: Lengione (gespeichert im Browser) und das Parlament im Vollbild
  const [lengione, setLengione] = useState<LengioneState>(() => loadLengione());
  const [parlOpen, setParlOpen] = useState(false);
  const parlHere = roomId === "frieden" && modelOn;
  const parlShown = parlOpen && parlHere;
  // Berufskompass im Berufs-Atelier: das Panel hält seinen Stand selbst (gespeichert im Browser)
  const [berufOpen, setBerufOpen] = useState(false);
  const berufHere = roomId === "job" && modelOn;
  const berufShown = berufOpen && berufHere;
  // Werkbank (Ideenwerkstatt) und Stadtmodell (Zukunftsstadt): wie die übrigen Modelle als Reiter oben
  const benchHere = roomId === "business" && modelOn;
  const stadtHere = roomId === "zukunft" && modelOn;
  // Touch-Geräte bekommen Hinweise fürs Wischen und Tippen (der Raum öffnet sich nur im Browser)
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);

  const placeName = t(room.place.de, room.place.en);
  const loadKey = `${engineTick}|${roomId}|${locale}`;
  const ready = engineTick > 0 && loadedKey === loadKey;

  // Projektmodus: Aufgabe und Medium. Modell bzw. Whiteboard aus (Auftrag) → Raumansicht. Modelle,
  // die nicht ins linke Feld passen, legen sich darüber – solange ist der Projektmodus verdeckt.
  const arbeitTask = arbeit?.room === roomId ? ((auftrag ? roomTasks : projekte).find((x) => x.id === arbeit.id) ?? null) : null;
  const pmMediumRoh = arbeitTask ? mediumVon(roomId, arbeitTask) : null;
  const pmMedium = pmMediumRoh === "modell" && !modelOn ? "raum" : pmMediumRoh === "whiteboard" && !boardOn ? "raum" : pmMediumRoh;
  // Werkzeuge im Projektmodus: was es im Raum bzw. im Auftrag gibt (Regal im Auftrag nur mit Material)
  const pmWerkzeuge = WERKZEUGE.filter((w) => (w === "modell" ? modelOn : w === "whiteboard" ? boardOn : w === "regal" ? !auftrag || auftrag.dateien.length > 0 : true));
  const pmWz: Werkzeug | null = pmMedium ? (pmWahl && pmWerkzeuge.includes(pmWahl) ? pmWahl : pmMedium) : null;
  const pmAn = !!arbeitTask && !(berufShown || verlagShown || filmShown || bench || finder);
  // ein Modell liegt über dem Projektmodus (aus der Aufgabe heraus geöffnet)
  const pmModellOffen = !!arbeitTask && !pmAn && !finder;
  // links der Raum selbst (Raumansicht, Stadtmodell, Modelle zum Öffnen) – sonst ruht er
  const pmCanvas = pmAn && !failed && !pmErgebnis && (pmWz === "raum" || (pmWz === "modell" && roomId !== "frieden"));
  const pmStadtmodell = pmAn && pmWz === "modell" && roomId === "zukunft";
  // woraus sich das Ergebnis zusammensetzt (im Browser, je Person, Auftrag und Aufgabe)
  const pmScope = arbeitTask ? `${auftrag ? `a-${auftrag.code}` : "frei"}:${roomId}:${arbeitTask.id}` : "";
  const pmStand: PmStand = pmStandHier?.scope === pmScope ? pmStandHier.s : pmScope ? pmStandLaden(pmScope) : { teile: {}, texte: [] };
  const lookKey = JSON.stringify(look);
  const cityKey = JSON.stringify(city);

  const say = (text: string) => setBubble((b) => ({ text, n: (b?.n ?? 0) + 1 }));

  // Auftrag: jede Aufgabe hat ihr eigenes Whiteboard – ohne gewählte Aufgabe das der ersten offenen
  // (zuerst die, die am Whiteboard bearbeitet werden)
  const boardDefault = auftrag
    ? (roomTasks.find((x) => tasks[x.id] !== "approved" && auftrag.quelle(x.id)?.bearbeitung === "whiteboard") ?? roomTasks.find((x) => tasks[x.id] !== "approved") ?? roomTasks[0])?.id ?? null
    : null;
  const boardFor = auftrag ? (boardTask ?? boardDefault) : projekt;
  const boardKey = auftrag ? auftrag.boardKey(boardFor ?? "notizen") : roomId;
  const boardRev = auftrag?.boardRev(boardFor ?? "notizen") ?? 0;
  const readBoard = () => (auftrag ? auftrag.board(boardFor ?? "notizen") : loadBoard(roomId));
  const showBoard = (task = boardFor) => {
    if (auftrag) {
      // ab jetzt fest bei dieser Aufgabe, auch wenn sich inzwischen ändert, welche die erste offene ist
      setBoardTask(task);
      setBoardStart(auftrag.boardOeffnen(task ?? "notizen"));
    }
    setBoard(true);
  };
  // Ohne 3D-Raum bleiben im Auftrag die Aufgaben: Die Liste zeigt sie dann samt Antwortfeld
  const noRoom = (why: NoRoom) => {
    setFailed(why);
    if (!auftrag) return;
    setMode("project");
    const task = zurAufgabe.current;
    zurAufgabe.current = null;
    if (task) setFokus((f) => ({ task, n: f.n + 1 }));
  };

  // Aufgaben je Gegenstand (im Auftrag können es mehrere sein – oder keine)
  const spotTasks: Record<string, RoomTask[]> = {};
  for (const task of roomTasks) if (task.spot) (spotTasks[task.spot] ??= []).push(task);
  // Handy: Im Auftrag öffnet ein Gegenstand mit Aufgaben gleich sein Feld, sonst erst auf Wunsch
  const taskFirst = (spot: string | null) => !!auftrag && !!spot && !!spotTasks[spot];
  // Nummer am Gegenstand: die der Aufgaben im Auftrag („Aufgabe 3“ ist Marker 3), ohne Aufgabe keine
  const spotLabel = (spot: string) => nummernKurz((spotTasks[spot] ?? []).map((x) => roomTasks.indexOf(x) + 1));

  // Neueste Werte für Engine-Rückrufe (außerhalb des Renderns aktualisiert)
  const latest = useRef({ roomId, lang, look, placeName, mode, works: cityEval.works, t, say, initialSpot, reduced, boardOn, modelOn, readBoard, showBoard, taskFirst, noRoom, pmAn, pmStadtmodell });
  useLayoutEffect(() => {
    latest.current = { roomId, lang, look, placeName, mode, works: cityEval.works, t, say, initialSpot, reduced, boardOn, modelOn, readBoard, showBoard, taskFirst, noRoom, pmAn, pmStadtmodell };
  });

  // Engine starten (einmal je Überlagerung)
  useEffect(() => {
    if (flat) return;
    let alive = true;
    (async () => {
      const mod = await import("@/lib/situation-rooms/engine").catch(() => null);
      if (!alive || !canvasRef.current) return;
      if (!mod) return latest.current.noRoom("load"); // keine Verbindung
      try {
        const eng = new mod.RoomViewer(
          canvasRef.current,
          {
            onHover: (info) => setHover(info),
            onWord: (info, x, y) => {
              if (!info.vocab || latest.current.pmAn) return;
              setWord({ key: info.vocab, x, y });
              // angeklickte Wörter wandern in den Fragenkatalog
              learnWord(info.vocab, latest.current.lang, latest.current.roomId);
            },
            onInspect: (spot) => {
              // Projektmodus: Gegenstände nur ansehen (Text im linken Feld) – Werkzeuge öffnen sich nicht
              const gewollt = !!spot && spot === pmOeffnet.current;
              pmOeffnet.current = null;
              if (latest.current.pmAn && !gewollt) {
                if (spot && ["whiteboard", "recall", "shelf", "verlag", "kompass"].includes(spot)) {
                  window.setTimeout(() => engineRef.current?.leaveInspect(), 0);
                  // Whiteboard, Recall und Regal im Raum angeklickt: dieses Werkzeug nehmen
                  const w = spot === "shelf" ? "regal" : spot;
                  if (w === "whiteboard" || w === "recall" || w === "regal") pmWechsle.current(w);
                  return;
                }
                setInspecting(spot);
                setOnWall(engineRef.current?.isWall(spot) ?? false);
                return;
              }
              setInspecting(spot);
              setHerkunft(null);
              const narrow = window.matchMedia(NARROW).matches;
              setDetails(narrow && latest.current.taskFirst(spot));
              // auf dem Handy liegt die Aufgabenliste vor dem Raum: Sie weicht dem Gegenstand
              if (narrow && spot) setMode((m) => (m === "project" ? "explore" : m));
              // beim Laden meldet die Engine erst „nichts gewählt“ – die gewünschte Aufgabe bleibt bis zum Gegenstand
              const task = spot ? zurAufgabe.current : null;
              if (spot) zurAufgabe.current = null;
              setFokus((f) => ({ task, n: f.n + 1 }));
              setMenu(false);
              setOnWall(engineRef.current?.isWall(spot) ?? false);
              if (spot) {
                setTutorOpen(false);
                setFilmOpen(false);
                if (spot !== "verlag") setVerlagOpen(false);
                if (spot !== "kompass") setBerufOpen(false);
                if (spot !== "recall") setRecallOpen(false);
                if (spot !== "shelf") setShelfOpen(false);
                const sp = roomById(latest.current.roomId).spots.find((x) => x.id === spot);
                if (sp) learnWord(sp.vocab, latest.current.lang, latest.current.roomId);
              }
              // Auftrag ohne Whiteboard bzw. Modell: Tafel und Modell bleiben zu
              if ((spot === "whiteboard" && !latest.current.boardOn) || ((spot === "kompass" || spot === "verlag") && !latest.current.modelOn)) {
                window.setTimeout(() => engineRef.current?.leaveInspect(), 0);
                return;
              }
              // Die Kamera fliegt vor die Tafel, dann öffnet sich das Whiteboard
              if (spot === "whiteboard") window.setTimeout(() => latest.current.showBoard(), latest.current.reduced ? 0 : 480);
              // … vor die Werkbank der Ideenwerkstatt, dann öffnet sich der Baukasten (er läge sonst über der Aufgabe)
              if (spot === "prototypen" && latest.current.roomId === "business" && latest.current.modelOn && !latest.current.taskFirst(spot)) window.setTimeout(() => setBench(true), latest.current.reduced ? 0 : 480);
              // … vor den Karteischrank, dann öffnet sich der Fragenkatalog
              if (spot === "recall") window.setTimeout(() => setRecallOpen(true), latest.current.reduced ? 0 : 420);
              // … vor das Bücherregal, dann öffnet sich das Regal mit den Texten
              if (spot === "shelf") window.setTimeout(() => setShelfOpen(true), latest.current.reduced ? 0 : 420);
              // … an Legerios Theke, dann öffnet sich der Verlag
              if (spot === "verlag") window.setTimeout(() => setVerlagOpen(true), latest.current.reduced ? 0 : 480);
              // … an den Berufskompass, dann öffnet sich das Panel (Lenguini steht in der Mitte)
              if (spot === "kompass") window.setTimeout(() => setBerufOpen(true), latest.current.reduced ? 0 : 480);
            },
            onSelect: (id) => setSelected(id),
            onLayout: (layout, added) => updateLook(latest.current.roomId, { layout, added }),
            onPlan: (p) => setPlan(p),
            onTutor: () => {
              if (!latest.current.pmAn) setTutorOpen(true);
            },
            onCity: (pieces: CityPiece[]) => {
              const before = latest.current.works;
              setCityPieces(pieces);
              const after = evaluate(pieces, cityOf(getSituationState()).scenario).works;
              if (after && !before) {
                engineRef.current?.tutorGesture("cheer");
                latest.current.say(latest.current.t("Die Stadt funktioniert! Alle sechs Anzeigen sind grün.", "The city works! All six gauges are green."));
              }
            },
            onCitySelect: (id) => setCitySel(id),
            // Filmset: Kamera im Sucher bewegt oder Figur im Studio gezogen → übernehmen und speichern
            onFilm: (s) => {
              setFilm(s);
              saveFilm(s);
            },
            // Figur im Studio angeklickt: ihr Kostüm und ihr Platz im Bedienelement
            onActor: (i) => {
              if (latest.current.pmAn) return;
              engineRef.current?.leaveInspect();
              setFilmSel(i);
              setFilmTab("cast");
              setMode("explore");
              setTutorOpen(false);
              setRecallOpen(false);
              setShelfOpen(false);
              setFilmOpen(true);
            },
          },
          { reducedMotion: reduced },
        );
        engineRef.current = eng;
        setEngineTick((n) => n + 1);
      } catch {
        latest.current.noRoom("webgl");
      }
    })();
    return () => {
      alive = false;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
    // Die Engine lebt so lange wie die Überlagerung; Bewegung reduzieren gilt ab dem Öffnen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // „Zur Aufgabe“ & Co., solange der Raum noch lädt (langsame Schulrechner): der Wunsch wird gemerkt
  // und nach dem Laden erfüllt, statt still zu verpuffen
  const geladen = useRef(false);
  const wartet = useRef<string | null>(null);
  const zeige = (spot: string, task?: string) => {
    zurAufgabe.current = task ?? null;
    if (geladen.current && engineRef.current) engineRef.current.inspect(spot);
    else wartet.current = spot;
  };
  /** Auftrag: die Aufgabe, vor der man steht – oder von der man zum offenen Werkzeug kam */
  const beiAufgabe = (): string | null => {
    const da = (auftrag && inspecting && spotTasks[inspecting]) || [];
    const task = da.find((x) => x.id === fokus.task) ?? da.find((x) => tasks[x.id] !== "approved") ?? da[0];
    return task?.id ?? herkunft;
  };
  /** Werkzeug zu: zurück zur Aufgabe, von der man kam (false: es gab keine) */
  const zurAufgabeZurueck = () => {
    const task = roomTasks.find((x) => x.id === herkunft);
    if (herkunft) setHerkunft(null);
    if (!task?.spot || failed) return false;
    zeige(task.spot, task.id);
    return true;
  };

  // Raum laden (bei Raum- oder Sprachwechsel)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    let alive = true;
    const key = loadKey;
    geladen.current = false;
    eng
      .load(roomId, latest.current.look, lang, latest.current.placeName)
      .then(() => {
        if (!alive) return;
        // nach dem Laden steht die Engine wieder in der Halle, nicht im Sucher
        setFinder(false);
        eng.setMode(latest.current.mode === "design" ? "customize" : "explore");
        if (roomId === "zukunft") {
          const c = cityOf(getSituationState());
          eng.setCity(c.pieces, c.scenario);
        }
        setLoadedKey(key);
        geladen.current = true;
        const gewuenscht = wartet.current;
        wartet.current = null;
        const spot = gewuenscht ?? latest.current.initialSpot;
        if (spot) {
          latest.current.initialSpot = undefined;
          window.setTimeout(() => eng.inspect(spot), gewuenscht ? 300 : 900);
        }
      })
      .catch(() => {
        if (alive) latest.current.noRoom("load");
      });
    return () => {
      alive = false;
    };
  }, [loadKey, roomId, lang]);

  // Das eigene Board als Vorschau auf die Tafel im Raum legen
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    boardPreview(latest.current.readBoard()).then((cv) => {
      if (alive) engineRef.current?.setBoardImage(cv);
    });
    return () => {
      alive = false;
    };
  }, [ready, boardKey, boardRev]);

  // Solange das Whiteboard oder ein Text offen ist, ruht der Raum (spart Akku und GPU)
  useEffect(() => {
    const pmRuht = pmAn && !pmCanvas;
    if (!board && !reading && !bench && !verlagBusy && !parlShown && !pmRuht) return;
    const id = window.setTimeout(() => engineRef.current?.suspend(true), 320);
    return () => {
      window.clearTimeout(id);
      engineRef.current?.suspend(false);
    };
  }, [board, reading, bench, verlagBusy, parlShown, pmAn, pmCanvas]);

  // Stadtparlament: Der Stadtplan auf dem Kartentisch zeigt den Stand von Lengione (neu gemalt, wenn das Parlament zu ist)
  useEffect(() => {
    if (!ready || roomId !== "frieden" || parlShown) return;
    const id = window.setTimeout(() => engineRef.current?.setLengione(lengione), 150);
    return () => window.clearTimeout(id);
  }, [ready, roomId, lengione, parlShown]);

  // Verlag: eigene Bücher und Legerios Programm als Umschläge in den Raum (kurz nach dem Tippen)
  useEffect(() => {
    if (!ready || roomId !== "bestseller") return;
    const id = window.setTimeout(() => {
      const f = bookFaces(verlag, lang);
      engineRef.current?.setBooks(f.own, f.shop);
    }, 350);
    return () => window.clearTimeout(id);
  }, [ready, roomId, verlag, lang]);

  // Lenguini kommt erst auf Wunsch in den Raum: über den Knopf „Tutor“ – und als Modell für die
  // Arbeitskleidung, solange der Berufskompass offen ist
  const tutorDa = tutorOpen || berufShown || inspecting === "kompass";
  useEffect(() => {
    if (ready) engineRef.current?.setTutor(tutorDa);
  }, [ready, tutorDa]);

  // Berufskompass: solange das Panel offen ist, lässt sich Lenguini anfassen und drehen
  useEffect(() => {
    if (!ready || roomId !== "job") return;
    engineRef.current?.setSpin(berufShown);
  }, [ready, roomId, berufShown]);
  const kompassApi = useMemo<KompassApi>(
    () => ({
      face: (f, needle) => engineRef.current?.setKompass(f, needle),
      outfit: (k) => engineRef.current?.setOutfit(k),
      turn: (d) => engineRef.current?.spinTutor(d),
      front: () => {
        engineRef.current?.setSpin(false);
        engineRef.current?.setSpin(true);
      },
      wave: () => engineRef.current?.tutorGesture("wave"),
    }),
    [],
  );

  const closeBoard = (doc: BoardDoc) => {
    setBoard(false);
    // Im Auftrag gehört jedes Whiteboard zu einer Aufgabe: Dort wird abgegeben und, falls es zwei
    // Fassungen gibt, entschieden – „Fertig“ führt deshalb immer zu ihr
    const task = auftrag && !failed ? roomTasks.find((x) => x.id === boardFor) : undefined;
    if (task?.spot) zeige(task.spot, task.id);
    else engineRef.current?.leaveInspect();
    auftrag?.boardFertig(boardFor ?? "notizen", doc);
    boardPreview(doc).then((cv) => engineRef.current?.setBoardImage(cv));
  };
  // Whiteboard: aus einer Aufgabe heraus geöffnet, zeigt es genau diese Aufgabe an. Im Auftrag ist es
  // sonst das der Aufgabe, vor der man steht, und dann das zuletzt benutzte (es hängt an der Wand)
  const openBoard = (taskId?: string) => {
    const zuletzt = boardTask && tasks[boardTask] !== "approved" ? boardTask : null;
    const wahl = taskId ?? (auftrag ? beiAufgabe() ?? zuletzt : null);
    if (failed) return showBoard(wahl ?? boardDefault);
    setBoardTask(wahl);
    setMode("explore");
    setTutorOpen(false);
    engineRef.current?.inspect("whiteboard");
  };

  /** „Aufgabe beginnen“: sofort in den Projektmodus – alles andere schließt sich */
  const beginne = (task: RoomTask) => {
    setMenu(false);
    setTutorOpen(false);
    setRecallOpen(false);
    setShelfOpen(false);
    setFilmOpen(false);
    setVerlagOpen(false);
    setBerufOpen(false);
    setParlOpen(false);
    setFinder(false);
    setBench(false);
    setHerkunft(null);
    setWord(null);
    setPmTab("medium");
    setPmWahl(null);
    setPmLesen(null);
    setPmErgebnis(null);
    if (inspecting) leaveInspect();
    if (!ohneRaum) setMode("explore");
    const m = mediumVon(roomId, task);
    setPmBoard(auftrag && m === "whiteboard" ? auftrag.boardOeffnen(task.id) : undefined);
    setArbeit({ room: roomId, id: task.id });
    // Stadt der Zukunft: Die Kamera geht ans Stadtmodell, sein Bedienfeld steht im linken Feld
    if (m === "modell" && roomId === "zukunft" && modelOn) zeige("modell");
  };
  /** Projektmodus verlassen: zurück zur Liste der Aufgaben */
  const beende = () => {
    wbApi.current?.fertig();
    setArbeit(null);
    setPmLesen(null);
    setPmErgebnis(null);
    if (inspecting) leaveInspect();
    setMode("project");
    setGewaehlt(arbeitTask && !auftrag ? { room: roomId, id: arbeitTask.id } : null);
    window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 0);
  };
  const pmBoardZu = (doc: BoardDoc) => {
    if (arbeitTask) auftrag?.boardFertig(arbeitTask.id, doc);
    boardPreview(doc).then((cv) => engineRef.current?.setBoardImage(cv));
  };
  const aendereStand = (f: (s: PmStand) => PmStand) => {
    if (!pmScope) return;
    const neu = f(pmStand);
    if (neu === pmStand) return;
    pmStandSichern(pmScope, neu);
    setPmStandHier({ scope: pmScope, s: neu });
  };
  /** Projektmodus: anderes Werkzeug ins linke Feld – sein Teil kommt ins Ergebnis */
  const wechsle = (w: Werkzeug) => {
    if (!arbeitTask || !pmWerkzeuge.includes(w)) return;
    setPmTab("medium");
    setPmErgebnis(null);
    if (w === pmWz) return;
    if (pmWz === "whiteboard") wbApi.current?.fertig();
    setPmLesen(null);
    if (inspecting) leaveInspect();
    if (mode === "design" && w !== "raum") setMode("explore");
    if (w === "whiteboard") setPmBoard(auftrag ? auftrag.boardOeffnen(arbeitTask.id) : undefined);
    if (w === "modell" && roomId === "zukunft") zeige("modell");
    setPmWahl(w);
    // das Regal zählt erst, wenn ein Text gelesen wird (gelesen())
    if (w !== "regal") aendereStand((s) => benutzt(s, w));
  };
  useEffect(() => {
    pmWechsle.current = wechsle;
  });
  const pmBoardJetzt = (): BoardDoc | null => {
    if (!arbeitTask || !boardOn) return null;
    wbApi.current?.sichern();
    return auftrag ? auftrag.board(arbeitTask.id) : loadBoard(roomId);
  };

  // Gestaltung und Stadtmodell an die Engine geben
  useEffect(() => {
    if (ready) engineRef.current?.applyLook(latest.current.look);
  }, [lookKey, ready]);

  useEffect(() => {
    if (!ready || roomId !== "zukunft") return;
    const c = cityOf(getSituationState());
    engineRef.current?.setCity(c.pieces, c.scenario);
  }, [cityKey, ready, roomId]);

  useEffect(() => {
    if (ready) engineRef.current?.setMode(mode === "design" ? "customize" : "explore");
  }, [mode, ready]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !ready) return;
    eng.bindMarkers(markerRefs.current);
    eng.bindHoverLabel(hoverRef.current);
    eng.bindPlayer(playerRef.current);
    eng.bindTutorBubble(bubbleRef.current);
  }, [ready, plan, mode]);

  // Lenguinis Sprechblase weicht offenen Panels aus (Projekt links, Objekt/Tutor/Recall rechts)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !ready) return;
    const update = () => {
      const panels = [...document.querySelectorAll<HTMLElement>("[data-sr-panel]")];
      let l = 0;
      let r = 0;
      const w = window.innerWidth;
      for (const el of panels) {
        const b = el.getBoundingClientRect();
        if (b.width === 0) continue;
        if (b.left + b.width / 2 < w / 2) l = Math.max(l, b.right);
        else r = Math.max(r, w - b.left);
      }
      eng.setBubbleInsets(l, r);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [ready, mode, inspecting, tutorOpen, recallOpen, shelfOpen, board, filmShown, verlagShown, berufShown]);

  // Filmset, Verlag oder Berufskompass offen: das Raumbild rückt in den freien Teil neben bzw. über
  // dem Panel, damit man das Podest, Legerio bzw. den Kompass sieht (Panels kommen nachgeladen – kurz warten)
  const shifted = filmShown || verlagShown || berufShown;
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !ready) return;
    if (!shifted) {
      eng.setViewShift(0, 0);
      return;
    }
    let tries = 0;
    let timer = 0;
    // die Bühne wächst und schrumpft mit dem, was neben ihr steht (z. B. der Liste aller Berufe)
    let seen: HTMLElement | null = null;
    const ro = new ResizeObserver(() => update());
    const update = () => {
      // eigene Oberfläche mit Bühne (Berufskompass): das Bild wird in die Bühne eingepasst
      const stage = document.querySelector<HTMLElement>("[data-sr-stage]");
      if (stage) {
        if (seen !== stage) {
          if (seen) ro.unobserve(seen);
          ro.observe(stage);
          seen = stage;
        }
        const b = stage.getBoundingClientRect();
        eng.setStage({ x: b.left, y: b.top, w: b.width, h: b.height });
        return;
      }
      const el = document.querySelector<HTMLElement>("[data-sr-shift]");
      if (!el) {
        if (tries++ < 60) timer = window.setTimeout(update, 50);
        return;
      }
      const b = el.getBoundingClientRect();
      const h = window.innerHeight;
      if (b.top > h * 0.3) eng.setViewShift(0, Math.round((h - b.top) / 2 - 26));
      else eng.setViewShift(-Math.round(b.right / 2), 0);
    };
    update();
    window.addEventListener("resize", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", update);
      ro.disconnect();
      eng.setViewShift(0, 0);
    };
  }, [ready, shifted]);

  // Projektmodus, Stadtmodell: das Bild rückt in den freien Teil links neben (bzw. über) den Baukasten
  // und zoomt so weit heraus, dass die ganze Stadt sichtbar bleibt – Modell und Bedienfeld überlappen nicht
  const pmStadtRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const eng = engineRef.current;
    const el = pmStadtRef.current;
    const canvas = canvasRef.current;
    if (!eng || !ready || !pmStadtmodell || !el || !canvas) return;
    const update = () => {
      const c = canvas.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      if (!c.width || !c.height) return;
      // freie Fläche im Feld (relativ zur Bühne): über dem Baukasten bzw. links davon
      const unten = b.top > c.top + c.height * 0.3;
      const w = unten ? c.width - 24 : b.left - c.left - 24;
      const h = unten ? b.top - c.top - 24 : c.height - 24;
      eng.setStage({ x: 12, y: 12, w: Math.max(40, w), h: Math.max(40, h) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    ro.observe(canvas);
    return () => {
      ro.disconnect();
      eng.setViewShift(0, 0);
    };
  }, [ready, pmStadtmodell, inspecting]);

  // Die Kopfzeile bricht je nach Sprache und Breite in zwei oder drei Reihen um. Gemessen wird, was
  // über den Panels liegt: --sr-top für die Panels links (eine Reihe: 6rem), --sr-top-r für die
  // rechts (8.5rem), --sr-top-c für Hinweise in der Mitte
  useEffect(() => {
    const head = headRef.current;
    const root = head?.parentElement;
    if (!head || !root) return;
    const update = () => {
      const box = root.getBoundingClientRect();
      let l = 0;
      let r = 0;
      let c = 0;
      for (const el of head.children) {
        const b = el.getBoundingClientRect();
        if (b.width === 0) continue;
        const bottom = b.bottom - box.top;
        c = Math.max(c, bottom);
        if (b.left - box.left < 432) l = Math.max(l, bottom);
        if (box.right - b.right < 432) r = Math.max(r, bottom);
      }
      root.style.setProperty("--sr-top", `${Math.max(96, l + 8)}px`);
      root.style.setProperty("--sr-top-r", `${Math.max(136, r + 8)}px`);
      root.style.setProperty("--sr-top-c", `${Math.max(96, c + 8)}px`);
    };
    update();
    // auch die Gruppen selbst: beim Sprachwechsel kann eine Gruppe umbrechen, ohne dass die Kopfzeile höher wird
    const ro = new ResizeObserver(update);
    ro.observe(head);
    for (const el of head.children) ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sprechblase blendet sich nach einer Weile aus
  useEffect(() => {
    if (!bubble) return;
    const id = window.setTimeout(() => setBubble(null), Math.min(14000, 4500 + bubble.text.length * 55));
    return () => window.clearTimeout(id);
  }, [bubble]);

  // Seite sperren, Fokus
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.setProperty("overflow", "hidden");
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      html.style.setProperty("overflow", prev);
      back?.focus?.({ preventScroll: true });
    };
  }, []);

  // Recall: der Knopf öffnet das Panel (im Raum steht dafür kein eigener Gegenstand mehr)
  const openRecall = () => {
    const von = beiAufgabe();
    setTutorOpen(false);
    setShelfOpen(false);
    setFilmOpen(false);
    setVerlagOpen(false);
    setBerufOpen(false);
    if (inspecting) leaveInspect();
    setRecallOpen(true);
    setHerkunft(von);
  };
  const closeRecall = () => {
    setRecallOpen(false);
    if (!zurAufgabeZurueck() && inspecting === "recall") leaveInspect();
  };
  // Bücherregal: der Knopf fliegt zum Regal im Raum, dort öffnet sich das Panel (onInspect)
  const openShelf = () => {
    const von = beiAufgabe();
    setTutorOpen(false);
    setRecallOpen(false);
    setFilmOpen(false);
    setVerlagOpen(false);
    setBerufOpen(false);
    if (engineRef.current && !failed && inspecting !== "shelf") engineRef.current.inspect("shelf");
    else setShelfOpen(true);
    setHerkunft(von);
  };
  const closeShelf = () => {
    setShelfOpen(false);
    if (!zurAufgabeZurueck() && inspecting === "shelf") leaveInspect();
  };
  // Filmset (Raum E): die Engine rechnet, die Oberfläche fragt nur in Ereignissen nach
  const filmApi = useMemo<FilmApi>(
    () => ({
      frame: (shot) => engineRef.current?.filmFrame(shot) ?? null,
      mask: (set) => engineRef.current?.filmMask(set) ?? null,
      gesture: (i, kind) => engineRef.current?.filmGesture(i, kind),
      moveActor: (i, x, z) => engineRef.current?.filmMoveActor(i, x, z) ?? false,
      info: () => engineRef.current?.filmInfo() ?? null,
      still: () => engineRef.current?.filmStill() ?? null,
    }),
    [],
  );
  // Änderung vom Bedienelement: auf dem neuesten Stand der Engine aufsetzen (die Kamera kann im
  // Sucher gerade bewegt worden sein), übernehmen, speichern, an die Engine geben
  const changeFilm = (fn: (s: FilmState) => void) => {
    const eng = engineRef.current;
    const next = eng?.filmState() ?? structuredClone(film);
    fn(next);
    setFilm(next);
    saveFilm(next);
    eng?.setFilm(next);
  };
  const openFilm = (tab?: FilmTab) => {
    const von = beiAufgabe();
    if (tab) setFilmTab(tab);
    setMode("explore");
    setTutorOpen(false);
    setRecallOpen(false);
    setShelfOpen(false);
    setFilmOpen(true);
    setHerkunft(von);
  };
  const closeFilm = () => {
    setFilmOpen(false);
    zurAufgabeZurueck();
  };
  const openFinder = () => {
    const von = beiAufgabe();
    setTutorOpen(false);
    setRecallOpen(false);
    setShelfOpen(false);
    setMenu(false);
    setMode("explore");
    setFinder(true);
    engineRef.current?.filmView(true);
    setHerkunft(von);
  };
  const closeFinder = () => {
    setFinder(false);
    engineRef.current?.filmView(false);
    // War das Filmset offen, ist es jetzt wieder da – sonst geht es zurück zur Aufgabe
    if (!filmOpen) zurAufgabeZurueck();
  };
  const goRoom = (id: RoomId) => {
    setFinder(false);
    setFilmOpen(false);
    setVerlagOpen(false);
    setBerufOpen(false);
    onSwitch(id);
  };
  // Verlag (Raum D): Änderung auf dem neuesten Stand aufsetzen, übernehmen und speichern
  const changeVerlag = (fn: (s: VerlagState) => void) => {
    const next = structuredClone(verlagRef.current);
    fn(next);
    verlagRef.current = next;
    setVerlag(next);
    saveVerlag(next);
  };
  // der Knopf fliegt an Legerios Theke, dort öffnet sich das Panel (onInspect)
  const openVerlag = () => {
    const von = beiAufgabe();
    setMode("explore");
    setTutorOpen(false);
    setRecallOpen(false);
    setShelfOpen(false);
    setFilmOpen(false);
    if (engineRef.current && inspecting !== "verlag") {
      pmOeffnet.current = "verlag";
      engineRef.current.inspect("verlag");
    }
    else setVerlagOpen(true);
    setHerkunft(von);
  };
  const closeVerlag = () => {
    setVerlagOpen(false);
    setVerlagOverlay(false);
    if (!zurAufgabeZurueck() && inspecting === "verlag") leaveInspect();
  };
  // Berufskompass (Raum A): der Knopf fliegt an den Kompass, dort öffnet sich das Panel (onInspect)
  const openBeruf = () => {
    const von = beiAufgabe();
    setMode("explore");
    setTutorOpen(false);
    setRecallOpen(false);
    setShelfOpen(false);
    if (engineRef.current && inspecting !== "kompass") {
      pmOeffnet.current = "kompass";
      engineRef.current.inspect("kompass");
    }
    else setBerufOpen(true);
    setHerkunft(von);
  };
  const closeBeruf = () => {
    setBerufOpen(false);
    if (!zurAufgabeZurueck() && inspecting === "kompass") leaveInspect();
  };
  // Werkbank (Raum F): an einem Gegenstand mit Aufgaben bleibt man nach dem Bauen stehen
  const closeBench = () => {
    setBench(false);
    if ((inspecting === "prototypen" || inspecting === "zerlegt") && !taskFirst(inspecting)) leaveInspect();
  };
  const closeTutor = () => {
    setTutorOpen(false);
    if (!zurAufgabeZurueck()) engineRef.current?.leaveTutor();
  };
  // Gegenstand verlassen: im Auftrag aus dem Stadtmodell zurück zur Aufgabe, sonst in den Raum
  const verlassen = () => {
    if (!zurAufgabeZurueck()) leaveInspect();
  };
  // Stadtparlament (Raum B): Änderung übernehmen und im Browser speichern
  const changeLengione = (s: LengioneState) => {
    setLengione(s);
    saveLengione(s);
  };
  const openParl = () => {
    setMenu(false);
    setTutorOpen(false);
    setRecallOpen(false);
    setShelfOpen(false);
    setParlOpen(true);
  };
  const zu = { finder: closeFinder, recall: closeRecall, shelf: closeShelf, verlag: closeVerlag, beruf: closeBeruf, film: closeFilm, tutor: closeTutor, objekt: verlassen };
  const schliesse = useRef(zu);
  useLayoutEffect(() => {
    schliesse.current = zu;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || board || bench || verlagBusy || parlShown) return;
      e.preventDefault();
      // Escape in einem Eingabefeld verlässt nur das Feld
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) {
        el.blur();
        return;
      }
      // Projektmodus: Escape beendet ihn nicht (dafür gibt es den Knopf) – nur Auswahl und Gegenstand
      if (pmAn) {
        if (pmErgebnis) setPmErgebnis(null);
        else if (selected) engineRef.current?.deselect();
        else if (inspecting && !pmStadtmodell) leaveInspect();
        return;
      }
      const zu = schliesse.current;
      if (finder) zu.finder();
      else if (word) setWord(null);
      else if (citySel) engineRef.current?.cityDeselect();
      else if (inspecting === "recall" || recallOpen) zu.recall();
      else if (inspecting === "shelf" || shelfOpen) zu.shelf();
      else if (inspecting === "verlag" || verlagShown) zu.verlag();
      else if (inspecting === "kompass" || berufShown) zu.beruf();
      else if (inspecting) zu.objekt();
      else if (filmOpen) zu.film();
      else if (tutorOpen) zu.tutor();
      else if (selected) engineRef.current?.deselect();
      else if (mode !== "explore" && !ohneRaum) setMode("explore");
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [word, inspecting, selected, mode, ohneRaum, onClose, tutorOpen, recallOpen, shelfOpen, citySel, board, bench, finder, filmOpen, verlagShown, verlagBusy, parlShown, berufShown, pmAn, pmStadtmodell, pmErgebnis, leaveInspect]);


  useEffect(() => {
    if (!word) return;
    const id = window.setTimeout(() => setWord(null), 3500);
    return () => window.clearTimeout(id);
  }, [word]);

  const approvedCount = roomTasks.filter((task) => tasks[task.id] === "approved").length;
  // am Reiter: im Auftrag der Stand, sonst die Größe des Aufgabenpools
  const zaehler = auftrag ? `${approvedCount}/${roomTasks.length}` : `${projekte.length}`;

  // Alle Werkzeuge gehören in die oberste Reihe, in jeder Sprache und Breite. Passt die Kopfzeile
  // nicht, wird sie stufenweise dichter (data-fit am Element, ohne React-Zustand, vor dem Zeichnen):
  // a – Wort „Sprache“ und Text am Schließen-Knopf weg, b – Sprachwahl als Auswahlliste,
  // c – Raumbuchstaben A–F weg, d – Werkzeuge nur mit Symbol, e – Titel und Reiter schmaler
  useLayoutEffect(() => {
    const head = headRef.current;
    if (!head) return;
    const stufen = ["", "a", "a b", "a b c", "a b c d", "a b c d e"];
    const passt = () => {
      const tops: number[] = [];
      for (const el of head.children) {
        const b = el.getBoundingClientRect();
        if (b.width > 0) tops.push(b.top);
      }
      return tops.every((t) => Math.abs(t - tops[0]) < 2);
    };
    const fit = () => {
      for (const s of stufen) {
        head.dataset.fit = s;
        if (passt()) return;
      }
    };
    fit();
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    window.addEventListener("resize", fit);
    return () => {
      alive = false;
      window.removeEventListener("resize", fit);
    };
  }, [lang, roomId, auftrag, projekteName, zaehler, ohneRaum, boardOn, unlocked]);
  // Zähler bei Lenguini: Aufgaben, zu denen es eine Rückmeldung gibt
  const waiting = roomTasks.filter((task) => tasks[task.id] === "revise").length;
  const inspectSpot = inspecting ? room.spots.find((s) => s.id === inspecting) ?? null : null;
  const inspectTasks = inspecting ? spotTasks[inspecting] ?? [] : [];
  const spotIndex = inspecting ? room.spots.findIndex((s) => s.id === inspecting) : -1;
  const isModel = roomId === "zukunft" && inspecting === "modell" && modelOn;
  const zurueckText = herkunft ? tv("Zurück zu Aufgabe {n}", "Back to task {n}", { n: roomTasks.findIndex((x) => x.id === herkunft) + 1 }) : t("Zurück in den Raum", "Back to the room");
  // Modell des Raums aus einer Aufgabe heraus öffnen
  const modelName = t(MODELL[roomId].de, MODELL[roomId].en);
  const modelText = t(MODELL[roomId].auf.de, MODELL[roomId].auf.en);
  const werkzeugName = (w: Werkzeug) => (w === "raum" ? t("Raum", "Room") : w === "modell" ? modelName : w === "whiteboard" ? t("Whiteboard", "Whiteboard") : w === "recall" ? t("Recall", "Recall") : t("Bücherregal", "Bookshelf"));
  const teilName = (x: Teil) => (x === "text" ? t("Text", "Text") : werkzeugName(x));
  const pmTeile = TEILE.filter((x) => x === "text" || pmWerkzeuge.includes(x));
  const openModel = (taskId: string) => {
    // Stadtparlament und Werkbank legen sich über den Raum – man bleibt bei der Aufgabe stehen
    if (roomId === "frieden") return openParl();
    if (roomId === "business") return setBench(true);
    if (roomId === "job") openBeruf();
    else if (roomId === "bestseller") openVerlag();
    else if (roomId === "studio") {
      if (inspecting) leaveInspect();
      openFilm();
    } else engineRef.current?.inspect("modell");
    setHerkunft(taskId);
  };

  // Rückmeldungen der Lehrkraft (Abfrage im Hintergrund): Lenguini freut sich mit bzw. zeigt darauf
  const statusKey = auftrag ? roomTasks.map((x) => `${x.id}:${tasks[x.id] ?? "open"}`).join("|") : "";
  const prevStatus = useRef<string | null>(null);
  useEffect(() => {
    if (!auftrag || !ready) return;
    const prev = prevStatus.current;
    prevStatus.current = statusKey;
    if (prev === null || prev === statusKey) return;
    const before = new Map(prev.split("|").map((p) => p.split(":") as [string, string]));
    const now = (st: TaskStatus) => roomTasks.filter((x) => tasks[x.id] === st && before.get(x.id) !== st);
    const approved = now("approved");
    const revise = now("revise");
    const submitted = now("submitted");
    const all = roomTasks.length > 0 && roomTasks.every((x) => tasks[x.id] === "approved");
    const id = window.setTimeout(() => {
      const title = (x: RoomTask) => taskIn(roomId, x, "title", lang);
      if (approved.length && all) {
        engineRef.current?.tutorGesture("cheer");
        setCelebrate(roomId);
        say(t("Alle Aufgaben bestanden – der Raum gehört dir!", "All tasks passed – the room is yours!"));
      } else if (approved.length) {
        engineRef.current?.tutorGesture("cheer");
        say(tv("„{title}“: bestanden. Stark gemacht!", "“{title}”: passed. Well done!", { title: title(approved[0]) }));
      } else if (revise.length) {
        engineRef.current?.tutorGesture("nod");
        say(t("Deine Lehrkraft hat dir eine Rückmeldung gegeben. Schau in die Aufgabe.", "Your teacher has sent you feedback. Take a look at the task."));
      } else if (submitted.length) {
        say(tv("Danke! Deine Lehrkraft schaut sich „{title}“ an.", "Thanks! Your teacher will take a look at “{title}”.", { title: title(submitted[0]) }));
      }
    }, 400);
    return () => window.clearTimeout(id);
    // nur bei geändertem Stand
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusKey, ready]);

  const nextSpot = () => {
    const next = room.spots[(spotIndex + 1) % room.spots.length];
    engineRef.current?.inspect(next.id);
  };
  const panelOpen = (mode !== "explore" && !ohneRaum) || tutorOpen || recallOpen || shelfOpen || filmShown || verlagShown || berufShown;
  // Menü auf dem Handy
  const phoneTool = (id: PhoneTool) => {
    if (id === "board") return openBoard();
    if (id === "recall") return recallOpen ? closeRecall() : openRecall();
    if (id === "shelf") return shelfOpen ? closeShelf() : openShelf();
    if (id === "film") {
      if (filmShown) return closeFilm();
      if (inspecting) leaveInspect();
      return openFilm();
    }
    if (id === "verlag") return verlagShown ? closeVerlag() : openVerlag();
    if (id === "kompass") return berufShown ? closeBeruf() : openBeruf();
    if (id === "parlament") return openParl();
    if (id === "werkbank") return bench ? closeBench() : setBench(true);
    if (id === "stadtmodell") return inspecting === "modell" ? leaveInspect() : zeige("modell");
    if (id === "tutor") {
      if (tutorOpen) return closeTutor();
      setRecallOpen(false);
      setShelfOpen(false);
      if (!ohneRaum) setMode("explore");
      return askTutor();
    }
    setRecallOpen(false);
    setShelfOpen(false);
    setTutorOpen(false);
    setFilmOpen(false);
    setVerlagOpen(false);
    setBerufOpen(false);
    // Knopf unten rechts aus einem Werkzeug heraus: erst zur Aufgabe zurück, von der man kam
    if (id === "explore" && zurAufgabeZurueck()) return;
    setHerkunft(null);
    if (inspecting) leaveInspect();
    setMode(ohneRaum ? "project" : id === "project" && mode === "project" ? "explore" : id);
  };
  const askTutor = () => {
    const von = beiAufgabe();
    setRecallOpen(false);
    setShelfOpen(false);
    setFilmOpen(false);
    setVerlagOpen(false);
    setBerufOpen(false);
    setTutorOpen(true);
    engineRef.current?.talkToTutor();
    setHerkunft(von);
  };

  const hoverWord = hover?.vocab ? VOCAB[hover.vocab] : null;
  const hoverSpot = hover?.spot ? room.spots.find((s) => s.id === hover.spot) : null;
  const other = (k: VocabKey) => VOCAB[k][lang === locale ? (locale === "de" ? "en" : "de") : locale];

  const cityPanel = isModel && (
    <CityPanel
      pieces={city.pieces}
      evalResult={cityEval}
      heat={city.scenario === "hitze"}
      selected={citySel}
      lang={lang}
      onAdd={(k) => engineRef.current?.cityAdd(k, k === "idee" ? { label: t("Neue Idee", "New idea"), boost: "klima" } : {})}
      onRotate={(id) => engineRef.current?.cityRotate(id)}
      onRemove={(id) => engineRef.current?.cityRemove(id)}
      onUpdate={(id, patch) => setCityPieces(city.pieces.map((p) => (p.id === id ? { ...p, ...patch } : p)))}
      onReset={() => {
        resetCity();
        engineRef.current?.cityDeselect();
      }}
    />
  );

  // Über ein Portal direkt in <body>: Vorfahren mit backdrop-filter oder transform (z. B. Neurolini)
  // würden „fixed“ sonst auf ihren eigenen Kasten begrenzen.
  return createPortal(
    <TaskLang.Provider value={{ room: roomId, lang, german: taskGerman, setGerman: setTaskGerman, tasks: auftrag ? roomTasks : projekte, statuses: tasks, only: boardFor, pool: !auftrag }}>
    <div role="dialog" aria-modal="true" aria-label={`Situation Room ${room.letter} – ${t(room.title.de, room.title.en)}`} className="fixed inset-0 z-[100] overflow-hidden bg-[#F6F1EA] text-[#1C120C] supports-[overflow:clip]:overflow-clip">
      <canvas ref={canvasRef} style={pmCanvas ? pmBereiche(pmLayout).medium : undefined} className={`absolute block touch-none select-none outline-none ${pmCanvas ? "z-[121]" : "inset-0 h-full w-full"}`} />

      {/* Vorschaubild, bis der Raum steht */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}>
        <Image src={posterSrc(roomId, locale)} alt="" fill sizes="100vw" className="object-cover" loading="eager" />
        {!failed && (
          <div className="absolute inset-0 grid place-items-center">
            <span className="h-10 w-10 animate-spin rounded-[2px] border-[3px] border-white/50 border-t-[#F26A21]" />
          </div>
        )}
      </div>
      {failed && !auftrag && (
        <div className="absolute inset-0 grid place-items-center">
          <div role="alert" className={`${PANEL} px-5 py-3 text-sm font-semibold`}>
            {failed === "webgl" ? t("Dieser Browser kann den Raum nicht darstellen (WebGL fehlt).", "This browser can’t display the room (WebGL missing).") : t("Der Raum konnte nicht geladen werden.", "The room couldn’t be loaded.")}
            {failed === "load" && <RetryButton />}
          </div>
        </div>
      )}

      {/* Hotspots */}
      {ready &&
        room.spots.map((s) => {
          const list = spotTasks[s.id] ?? [];
          const st: TaskStatus = list.length && list.every((x) => tasks[x.id] === "approved") ? "approved" : "open";
          // Gegenstände ohne Aufgabe bleiben zurückhaltend (nur Wörter und Text)
          const quiet = !list.length;
          return (
            <button
              key={s.id}
              ref={(el) => {
                markerRefs.current[s.id] = el;
              }}
              type="button"
              data-sr-hud
              onClick={() => engineRef.current?.inspect(s.id)}
              className="group absolute left-0 top-0 -ml-5 -mt-5 flex h-10 w-10 items-center justify-center rounded-[2px] opacity-0 transition-opacity duration-200 focus-visible:outline-none"
              aria-label={`${quiet ? "" : `${t("Aufgabe", "Task")} ${spotLabel(s.id)}: `}${t(s.title.de, s.title.en)}`}
            >
              {!quiet && <span className="absolute inset-0 rounded-[2px] bg-[#F26A21]/25 motion-safe:animate-ping" style={{ animationDuration: "2.4s" }} />}
              <span className={`relative flex items-center justify-center rounded-[2px] font-bold ring-2 ring-white ${quiet ? "h-6 w-6 bg-white text-[0.7rem] text-[#1C120C]/55" : `h-8 min-w-8 whitespace-nowrap px-1.5 text-sm ${st === "approved" ? "bg-[#1C120C] text-[#F6A160]" : "bg-[#F26A21] text-white"}`} group-focus-visible:ring-[#1C120C]`}>
                {quiet ? "Aa" : st === "approved" ? "✓" : spotLabel(s.id)}
              </span>
              <span className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[2px] bg-[#1C120C] px-3 py-1 text-[0.8rem] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {t(s.title.de, s.title.en)}
              </span>
            </button>
          );
        })}

      {/* Whiteboard im Raum */}
      {ready && boardOn && (
        <button
          ref={(el) => {
            markerRefs.current.whiteboard = el;
          }}
          type="button"
          data-sr-hud
          onClick={() => openBoard()}
          className="group absolute left-0 top-0 -ml-5 -mt-5 flex h-10 w-10 items-center justify-center rounded-[2px] opacity-0 transition-opacity duration-200 focus-visible:outline-none"
          aria-label={t("Whiteboard öffnen", "Open the whiteboard")}
        >
          <span className="relative flex h-8 w-8 items-center justify-center rounded-[2px] bg-white text-[#1C120C] ring-2 ring-[#F26A21] group-hover:bg-[#F26A21] group-hover:text-white group-focus-visible:ring-[#1C120C]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path d="m4.5 19.5 1-4L16 5l3 3L8.5 18.5zM14 7l3 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[2px] bg-[#1C120C] px-3 py-1 text-[0.8rem] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            Whiteboard
          </span>
        </button>
      )}

      {/* Verlag Legerio im Raum (Schreiberstube) */}
      {ready && verlagHere && (
        <button
          ref={(el) => {
            markerRefs.current.verlag = el;
          }}
          type="button"
          data-sr-hud
          onClick={openVerlag}
          className="group absolute left-0 top-0 -ml-5 -mt-5 flex h-10 w-10 items-center justify-center rounded-[2px] opacity-0 transition-opacity duration-200 focus-visible:outline-none"
          aria-label={t("Buchhandlung & Verlag Legerio", "Legerio Books & Publishing")}
        >
          <span className="relative flex h-8 w-8 items-center justify-center rounded-[2px] bg-white text-[#1C120C] ring-2 ring-[#F26A21] group-hover:bg-[#F26A21] group-hover:text-white group-focus-visible:ring-[#1C120C]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={BOOK_PATH} />
            </svg>
          </span>
          <span className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[2px] bg-[#1C120C] px-3 py-1 text-[0.8rem] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            {t("Buchhandlung & Verlag Legerio", "Legerio Books & Publishing")}
          </span>
        </button>
      )}

      {/* Berufskompass im Raum (Berufs-Atelier) */}
      {ready && berufHere && (
        <button
          ref={(el) => {
            markerRefs.current.kompass = el;
          }}
          type="button"
          data-sr-hud
          onClick={openBeruf}
          className="group absolute left-0 top-0 -ml-5 -mt-5 flex h-10 w-10 items-center justify-center rounded-[2px] opacity-0 transition-opacity duration-200 focus-visible:outline-none"
          aria-label={t("Berufskompass", "Career Compass")}
        >
          <span className="relative flex h-8 w-8 items-center justify-center rounded-[2px] bg-white text-[#1C120C] ring-2 ring-[#F26A21] group-hover:bg-[#F26A21] group-hover:text-white group-focus-visible:ring-[#1C120C]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={COMPASS_PATH} />
            </svg>
          </span>
          <span className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[2px] bg-[#1C120C] px-3 py-1 text-[0.8rem] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            {t("Berufskompass", "Career Compass")}
          </span>
        </button>
      )}

      {/* Lenguinis Sprechblase über dem Kopf */}
      <div ref={bubbleRef} data-sr-hud data-on="0" className={`group/bubble pointer-events-none absolute left-0 top-0 z-[5] transition-opacity duration-300 data-[on='0']:opacity-0 ${berufShown ? "invisible" : ""}`}>
        {ready && bubble && tutorDa && (
          <div className="absolute bottom-2 left-0 w-max max-w-[17rem] -translate-x-1/2">
            <button
              type="button"
              onClick={askTutor}
              className="pointer-events-auto relative block rounded-2xl bg-white px-4 py-2.5 text-left text-[0.88rem] leading-snug text-[#1C120C] ring-1 ring-[#1C120C]/10 transition hover:ring-[#F26A21]"
            >
              <span className="block text-[0.62rem] font-bold uppercase tracking-[0.18em] text-[#C65220]">Lenguini</span>
              {bubble.text}
              <span aria-hidden="true" className="absolute -bottom-1.5 left-[calc(50%+clamp(-7rem,var(--tail,0px),7rem))] h-3 w-3 -translate-x-1/2 rotate-45 bg-white ring-0" />
            </button>
          </div>
        )}
      </div>

      {/* Ist Lenguini nicht da, steht die Meldung als schlichter Hinweis unten in der Mitte */}
      {ready && bubble && !tutorDa && (
        <div role="status" data-sr-hud className="pointer-events-none absolute inset-x-4 bottom-6 z-[6] flex justify-center phone:bottom-24">
          <p className={`${PANEL} max-w-[26rem] px-4 py-2.5 text-center text-[0.88rem] leading-snug`}>{bubble.text}</p>
        </div>
      )}

      {/* Wort unter dem Zeiger */}
      <div ref={hoverRef} aria-hidden="true" data-sr-hud className="pointer-events-none absolute left-0 top-0 z-10">
        {ready && !touch && (hoverWord || hoverSpot) && !word && (
          <div className="ml-4 mt-4 rounded-xl bg-[#1C120C]/88 px-3 py-2 text-white">
            {hover?.tutor && <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#F6A160]">{t("Lenguini · dein Tutor", "Lenguini · your tutor")}</p>}
            {hoverWord && (
              <p className="text-[0.95rem] font-semibold leading-tight">
                {hoverWord[lang]}
                <span className="ml-2 text-[0.75rem] font-medium text-white/55">{lang === locale ? hoverWord[locale === "de" ? "en" : "de"] : hoverWord[locale]}</span>
              </p>
            )}
            {hoverSpot && <p className="mt-0.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#F6A160]">{spotTasks[hoverSpot.id] ? t("Klicken: Aufgabe ansehen", "Click: view task") : t("Klicken: Objekt ansehen", "Click: view object")}</p>}
            {hover?.spot === "whiteboard" && <p className="mt-0.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#F6A160]">{t("Klicken: Whiteboard öffnen", "Click: open the whiteboard")}</p>}
            {hover?.spot === "verlag" && <p className="mt-0.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#F6A160]">{t("Klicken: Manuskript vorlegen", "Click: submit your manuscript")}</p>}
            {hover?.spot === "kompass" && <p className="mt-0.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#F6A160]">{t("Klicken: Berufskompass öffnen", "Click: open the Career Compass")}</p>}
            {hover?.tutor && <p className="mt-0.5 text-[0.72rem] text-white/65">{berufShown ? t("Ziehen: Lenguini drehen", "Drag: turn Lenguini") : auftrag ? t("Klicken: Tipps zu den Aufgaben", "Click: tips for the tasks") : t("Klicken: Lenguini ansprechen", "Click: talk to Lenguini")}</p>}
            {hover?.piece && <p className="mt-0.5 text-[0.72rem] text-white/65">{t("Ziehen: verschieben · Klicken: auswählen", "Drag: move · Click: select")}</p>}
            {hover?.actor != null && <p className="mt-0.5 text-[0.72rem] text-white/65">{t("Ziehen: Platz ändern · Klicken: Kostüm", "Drag: move · Click: costume")}</p>}
            {hover?.movable && mode === "design" && <p className="mt-0.5 text-[0.72rem] text-white/65">{t("Klicken zum Auswählen", "Click to select")}</p>}
          </div>
        )}
      </div>

      {/* Wort nach Klick: kurz und klein, antippen spricht es vor */}
      {word && (
        <button
          type="button"
          data-sr-hud
          onClick={() => speak(VOCAB[word.key][lang], lang)}
          aria-label={`${VOCAB[word.key][lang]} – ${t("Anhören", "Listen")}`}
          className={`${PANEL} absolute z-20 flex items-center gap-2.5 whitespace-nowrap px-3.5 py-2 text-left`}
          style={{ left: Math.max(8, Math.min(word.x - 60, window.innerWidth - 240)), top: Math.max(68, word.y - 66) }}
        >
          <SpeakerIcon />
          <span className="text-[1.02rem] font-semibold leading-tight">{VOCAB[word.key][lang]}</span>
          <span className="max-w-[7rem] truncate text-xs text-[#1C120C]/55">{other(word.key)}</span>
        </button>
      )}

      {/* Kopfzeile */}
      {/* Desktop und Tablet: Titel, Modus und Werkzeuge, Sprache und Schließen (bricht bei Bedarf
          um, der Schließen-Knopf bleibt sichtbar). Handy: nur Titel, Sprache und Schließen – Modus
          und Werkzeuge stehen dort in der Leiste unten (PhoneBar). */}
      <div ref={headRef} data-sr-hud className={`pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-x-4 gap-y-2 p-4 phone:flex-nowrap phone:gap-2 phone:p-2 ${finder || berufShown || (pmModellOffen && (verlagShown || filmShown)) ? "invisible" : ""}`}>
        <div className={`${PANEL} pointer-events-auto flex min-w-0 items-center gap-3 py-2 pl-2 pr-4 phone:h-11 phone:gap-2 phone:bg-[#FFFBF6]/80 phone:px-3.5 phone:py-0`}>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F26A21] text-lg font-bold text-white phone:hidden">{room.letter}</span>
          <div className="min-w-0">
            <p className="max-w-[16rem] truncate [[data-fit~=e]_&]:max-w-[8rem] text-[0.98rem] font-semibold leading-tight phone:max-w-none">{t(room.title.de, room.title.en)}</p>
          </div>
          {!auftrag && (
          <div className="ml-2 hidden items-center gap-1 border-l border-[#1C120C]/10 pl-3 lg:flex [[data-fit~=c]_&]:hidden" role="group" aria-label={t("Raum wechseln", "Switch room")}>
            {ROOMS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => goRoom(r.id)}
                aria-current={r.id === roomId}
                title={t(r.title.de, r.title.en)}
                className={`h-7 w-7 rounded-lg text-[0.78rem] font-bold transition-colors ${r.id === roomId ? "bg-[#1C120C] text-white" : "text-[#1C120C]/60 hover:bg-[#1C120C]/8"}`}
              >
                {r.letter}
              </button>
            ))}
          </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2 phone:hidden">
          {!ohneRaum && (
          <div className={`${PANEL} flex items-center gap-1 p-1.5`} role="tablist" aria-label={t("Modus", "Mode")}>
            {(
              [
                ["explore", t("Erkunden", "Explore")],
                ["project", auftrag ? t("Projekt", "Project") : projekteName],
                ["design", t("Gestalten", "Design")],
              ] as [Mode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  if (m === "design" && !unlocked) {
                    setMode("project");
                    say(t("Gestalten wird frei, sobald deine Lehrkraft alle Aufgaben als bestanden bewertet hat.", "Design unlocks as soon as your teacher has marked all tasks as passed."));
                    return;
                  }
                  setMode(m);
                  setFilmOpen(false);
                  setVerlagOpen(false);
                  setBerufOpen(false);
                  setHerkunft(null);
                  if (inspecting) leaveInspect();
                }}
                className={`${CHIP} flex items-center gap-1.5 [[data-fit~=e]_&]:px-2 ${mode === m ? "bg-[#1C120C] text-white" : "text-[#1C120C]/70 hover:bg-[#1C120C]/6"}`}
              >
                {label}
                {m === "design" && !unlocked && <LockIcon />}
                {m === "project" && <span className={`rounded-[2px] px-1.5 text-[0.7rem] ${mode === m ? "bg-white/15" : "bg-[#F26A21]/12 text-[#C65220]"}`}>{zaehler}</span>}
              </button>
            ))}
          </div>
          )}
          {filmHere && (
            <button
              type="button"
              onClick={() => (filmShown ? closeFilm() : openFilm())}
              disabled={!ready}
              aria-pressed={filmShown}
              title={t("Filmset einrichten: Set, Besetzung, Kamera", "Set up the film set: set, cast, camera")}
              className={`${PANEL} relative flex h-12 items-center gap-2 px-3.5 text-sm font-semibold hover:bg-white disabled:opacity-50 ${filmShown ? "ring-2 ring-[#F26A21]" : ""}`}
            >
              <ClapperIcon />
              <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Filmset", "Film set")}</span>
            </button>
          )}
          {verlagHere && (
            <button
              type="button"
              onClick={() => (verlagShown ? closeVerlag() : openVerlag())}
              disabled={!ready}
              aria-pressed={verlagShown}
              title={t("Buchhandlung & Verlag Legerio: dein Manuskript", "Legerio Books & Publishing: your manuscript")}
              className={`${PANEL} relative flex h-12 items-center gap-2 px-3.5 text-sm font-semibold hover:bg-white disabled:opacity-50 ${verlagShown ? "ring-2 ring-[#F26A21]" : ""}`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F26A21]" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={BOOK_PATH} />
              </svg>
              <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Verlag", "Publisher")}</span>
            </button>
          )}
          {berufHere && (
            <button
              type="button"
              onClick={() => (berufShown ? closeBeruf() : openBeruf())}
              disabled={!ready}
              aria-pressed={berufShown}
              title={t("Berufskompass: 60 Berufe, deine Interessen, deine Top 5", "Career Compass: 60 jobs, your interests, your top 5")}
              className={`${PANEL} relative flex h-12 items-center gap-2 px-3.5 text-sm font-semibold hover:bg-white disabled:opacity-50 ${berufShown ? "ring-2 ring-[#F26A21]" : ""}`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F26A21]" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={COMPASS_PATH} />
              </svg>
              <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Kompass", "Compass")}</span>
            </button>
          )}
          {parlHere && (
            <button
              type="button"
              onClick={openParl}
              aria-pressed={parlShown}
              title={t("Stadtparlament Lengione: abstimmen, Anträge stellen, wählen", "Lengione city council: vote, table motions, hold elections")}
              className={`${PANEL} relative flex h-12 items-center gap-2 px-3.5 text-sm font-semibold hover:bg-white ${parlShown ? "ring-2 ring-[#F26A21]" : ""}`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F26A21]" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={PARLIAMENT_PATH} />
              </svg>
              <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Stadtparlament", "City council")}</span>
            </button>
          )}
          {stadtHere && (
            <button
              type="button"
              onClick={() => (inspecting === "modell" ? leaveInspect() : zeige("modell"))}
              disabled={!ready}
              aria-pressed={inspecting === "modell"}
              title={t("Stadtmodell: Stadt aus Bausteinen bauen, sechs Anzeigen", "City model: build a city from blocks, six gauges")}
              className={`${PANEL} relative flex h-12 items-center gap-2 px-3.5 text-sm font-semibold hover:bg-white disabled:opacity-50 ${inspecting === "modell" ? "ring-2 ring-[#F26A21]" : ""}`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F26A21]" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={CITY_PATH} />
              </svg>
              <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Stadtmodell", "City model")}</span>
            </button>
          )}
          {benchHere && (
            <button
              type="button"
              onClick={() => (bench ? closeBench() : setBench(true))}
              aria-pressed={bench}
              title={t("Werkbank: ein Produkt aus Alltagsdingen bauen und testen", "Workbench: build and test a product from everyday things")}
              className={`${PANEL} relative flex h-12 items-center gap-2 px-3.5 text-sm font-semibold hover:bg-white ${bench ? "ring-2 ring-[#F26A21]" : ""}`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F26A21]" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={BENCH_PATH} />
              </svg>
              <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Werkbank", "Workbench")}</span>
            </button>
          )}
          {boardOn && (
          <button
            type="button"
            onClick={() => openBoard()}
            disabled={!ready && !failed}
            title={t("Whiteboard öffnen", "Open the whiteboard")}
            className={`${PANEL} flex h-12 items-center gap-2 px-3.5 text-sm font-semibold hover:bg-white disabled:opacity-50`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F26A21]" aria-hidden="true">
              <path d="M3.5 4.5h17v11h-17zM8 19.5l4-4 4 4M7 9.5l3 2 3-3 4 2.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Whiteboard", "Whiteboard")}</span>
          </button>
          )}
          <button
            type="button"
            onClick={() => (shelfOpen ? closeShelf() : openShelf())}
            aria-pressed={shelfOpen}
            title={t("Bücherregal: Texte zum Raum", "Bookshelf: texts for this room")}
            className={`${PANEL} relative flex h-12 items-center gap-2 px-3.5 text-sm font-semibold hover:bg-white ${shelfOpen ? "ring-2 ring-[#F26A21]" : ""}`}
          >
            <ShelfIcon />
            <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Bücherregal", "Bookshelf")}</span>
          </button>
          <button
            type="button"
            onClick={() => (recallOpen ? closeRecall() : openRecall())}
            aria-pressed={recallOpen}
            title={t("Recall", "Recall")}
            className={`${PANEL} relative flex h-12 items-center gap-2 px-3.5 text-sm font-semibold hover:bg-white ${recallOpen ? "ring-2 ring-[#F26A21]" : ""}`}
          >
            <RecallIcon />
            <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Recall", "Recall")}</span>
          </button>
          <button
            type="button"
            onClick={askTutor}
            aria-label={t("Lenguini fragen", "Ask Lenguini")}
            title={t("Lenguini fragen", "Ask Lenguini")}
            className={`${PANEL} relative flex h-12 items-center gap-2 py-1.5 pl-1.5 pr-3 text-sm font-semibold hover:bg-white ${tutorOpen ? "ring-2 ring-[#F26A21]" : ""}`}
          >
            <span className="relative h-9 w-9 overflow-hidden rounded-[2px] bg-[#F26A21] ring-2 ring-white">
              <Image src="/lenguini-face.png" width={36} height={36} alt="" className="h-full w-full object-cover" />
            </span>
            <span className="hidden lg:inline [[data-fit~=d]_&]:hidden">{t("Tutor", "Tutor")}</span>
            {waiting > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-[2px] bg-[#F26A21] px-1 text-[0.7rem] font-bold text-white ring-2 ring-white">{waiting}</span>}
          </button>
        </div>

        <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-2">
          {!auftrag && (
          <div className={`${PANEL} flex items-center gap-1 p-1.5 phone:hidden [[data-fit~=b]_&]:hidden`} role="group" aria-label={t("Sprache im Raum", "Language of the room")}>
            <span className="hidden px-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[#1C120C]/45 xl:inline [[data-fit~=a]_&]:hidden">{t("Sprache", "Language")}</span>
            {TARGET_LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setTargetLang(l.id)}
                aria-pressed={lang === l.id}
                title={t(l.de, l.en)}
                className={`${CHIP} px-2.5 uppercase ${lang === l.id ? "bg-[#F26A21] text-white" : "text-[#1C120C]/60 hover:bg-[#1C120C]/6"}`}
              >
                {l.id}
              </button>
            ))}
          </div>
          )}
          {!auftrag && (
          <label className={`${PANEL} hidden h-12 items-center px-1.5 [[data-fit~=b]_&]:flex phone:!hidden`}>
            <span className="sr-only">{t("Sprache im Raum", "Language of the room")}</span>
            <select
              value={lang}
              onChange={(e) => setTargetLang(e.target.value as TargetLang)}
              className="h-9 cursor-pointer rounded-[2px] bg-[#F26A21] px-2 text-[0.8rem] font-semibold uppercase text-white"
            >
              {TARGET_LANGS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.id.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          )}
          <button ref={closeRef} type="button" onClick={onClose} aria-label={auftrag ? t("Zur Übersicht", "To the overview") : t("Zurück zur Seite", "Back to the page")} className={`${PANEL} flex h-12 items-center gap-2 whitespace-nowrap px-4 text-sm font-semibold hover:bg-white phone:h-11 phone:bg-[#FFFBF6]/80`}>
            <span aria-hidden="true" className="text-lg leading-none">×</span>
            <span className="hidden xl:inline [[data-fit~=a]_&]:hidden">{auftrag ? t("Zur Übersicht", "To the overview") : t("Zurück zur Seite", "Back to the page")}</span>
          </button>
        </div>
      </div>

      {/* Touch: Geh-Stick links unten */}
      {touch && ready && !panelOpen && !inspecting && !board && !menu && !finder && <WalkStick label={t("Gehen", "Walk")} onMove={(x, y) => engineRef.current?.setStick(x, y)} />}

      {/* Handy: ein Knopf rechts unten – öffnet das Menü oder führt aus einem Panel zurück in den Raum */}
      {!inspectSpot && !finder && !berufShown && (
        <button
          type="button"
          data-sr-hud
          onClick={() => (panelOpen ? phoneTool("explore") : setMenu((m) => !m))}
          aria-expanded={menu}
          aria-label={panelOpen ? zurueckText : t("Menü", "Menu")}
          className={`${PANEL} absolute bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[7] flex h-12 w-12 items-center justify-center !rounded-[2px] roomy:hidden`}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-[#C65220]" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d={menu || panelOpen ? "M6.5 6.5l11 11M17.5 6.5l-11 11" : "M5 8h14M5 12h14M5 16h14"} />
          </svg>
          {waiting > 0 && !menu && !panelOpen && <span className="absolute right-0 top-0 h-3 w-3 rounded-[2px] bg-[#F26A21] ring-2 ring-white" />}
        </button>
      )}
      {menu && !panelOpen && !inspectSpot && !finder && (
      <nav data-sr-hud aria-label={t("Werkzeuge", "Tools")} className={`${PANEL} absolute bottom-20 right-4 z-[6] grid w-[17rem] [@media(max-height:520px)]:!bottom-4 [@media(max-height:520px)]:!right-20 grid-cols-3 gap-1 p-2 roomy:hidden`}>
        {(
          [
            ...(ohneRaum ? [] : ([["project", auftrag ? t("Projekt", "Project") : projekteName, false, "M8 5.5h11M8 12h11M8 18.5h11M4.5 5.5h.01M4.5 12h.01M4.5 18.5h.01"]] as const)),
            ...(filmHere ? ([["film", t("Filmset", "Film set"), filmShown, CLAPPER_PATH]] as const) : []),
            ...(verlagHere ? ([["verlag", t("Verlag", "Publisher"), verlagShown, BOOK_PATH]] as const) : []),
            ...(berufHere ? ([["kompass", t("Kompass", "Compass"), berufShown, COMPASS_PATH]] as const) : []),
            ...(parlHere ? ([["parlament", t("Parlament", "Council"), parlShown, PARLIAMENT_PATH]] as const) : []),
            ...(stadtHere ? ([["stadtmodell", t("Stadtmodell", "City model"), inspecting === "modell", CITY_PATH]] as const) : []),
            ...(benchHere ? ([["werkbank", t("Werkbank", "Workbench"), bench, BENCH_PATH]] as const) : []),
            ...(unlocked && !ohneRaum ? ([["design", t("Gestalten", "Design"), false, "M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM14 7l3 3"]] as const) : []),
            ...(boardOn ? ([["board", t("Whiteboard", "Whiteboard"), false, "M3.5 4.5h17v11h-17zM8 19.5l4-4 4 4M7 9.5l3 2 3-3 4 2.5"]] as const) : []),
            ["shelf", t("Regal", "Shelf"), shelfOpen, SHELF_PATH],
            ["recall", t("Recall", "Recall"), recallOpen, "M5 4.5h10.5a1.5 1.5 0 0 1 1.5 1.5v12.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5ZM7.5 9h5.5M7.5 12.5h3.5M20.5 8v9"],
            ["tutor", t("Tutor", "Tutor"), tutorOpen, ""],
          ] as [PhoneTool, string, boolean, string][]
        ).map(([id, label, on, d]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setMenu(false);
              phoneTool(id);
            }}
            disabled={(id === "verlag" || id === "kompass" || id === "stadtmodell" || (id === "board" && !failed)) && !ready}
            aria-pressed={on}
            className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[0.66rem] font-semibold transition-colors disabled:opacity-40 ${on ? "bg-[#1C120C] text-white" : "text-[#1C120C]/70"}`}
          >
            {id === "tutor" ? (
              <span className="relative h-6 w-6 overflow-hidden rounded-[2px] bg-[#F26A21] ring-1 ring-white">
                <Image src="/lenguini-face.png" width={24} height={24} alt="" className="h-full w-full object-cover" />
              </span>
            ) : (
              <svg viewBox="0 0 24 24" className={`h-6 w-6 ${on ? "text-[#F6A160]" : "text-[#F26A21]"}`} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={d} />
              </svg>
            )}
            {label}
            {id === "project" && <span className={`absolute right-1 top-0.5 rounded-[2px] px-1 text-[0.58rem] ${on ? "bg-white/15" : "bg-[#F26A21]/12 text-[#C65220]"}`}>{zaehler}</span>}
            {id === "tutor" && waiting > 0 && <span className="absolute right-2 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-[2px] bg-[#F26A21] px-1 text-[0.6rem] font-bold text-white">{waiting}</span>}
          </button>
        ))}
        {!auftrag && (
        <>
        <div className="col-span-3 mt-1 grid grid-cols-6 gap-1 border-t border-[#1C120C]/10 pt-2" role="group" aria-label={t("Raum wechseln", "Switch room")}>
          {ROOMS.map((r) => (
            <button key={r.id} type="button" onClick={() => { setMenu(false); goRoom(r.id); }} aria-current={r.id === roomId} aria-label={t(r.title.de, r.title.en)} className={`h-10 rounded-lg text-sm font-bold ${r.id === roomId ? "bg-[#1C120C] text-white" : "text-[#1C120C]/60"}`}>
              {r.letter}
            </button>
          ))}
        </div>
        <div className="col-span-3 grid grid-cols-4 gap-1" role="group" aria-label={t("Sprache im Raum", "Language of the room")}>
          {TARGET_LANGS.map((l) => (
            <button key={l.id} type="button" onClick={() => setTargetLang(l.id)} aria-pressed={lang === l.id} aria-label={t(l.de, l.en)} className={`h-10 rounded-lg text-sm font-bold uppercase ${lang === l.id ? "bg-[#F26A21] text-white" : "text-[#1C120C]/60"}`}>
              {l.id}
            </button>
          ))}
        </div>
        </>
        )}
      </nav>
      )}

      {/* Projekt */}
      {mode === "project" && (
        <aside data-sr-hud data-sr-panel className={`${PANEL} absolute bottom-4 left-4 top-[var(--sr-top,6rem)] ${auftrag ? "" : KNAPP_LINKS} flex ${ohneRaum ? "w-[min(42rem,calc(100vw-27.5rem))]" : "w-[25rem]"} flex-col overflow-hidden phone:inset-x-2 phone:bottom-[5.25rem] phone:top-[4.75rem] phone:w-auto [@media(max-height:520px)]:!bottom-2 [@media(max-height:520px)]:!right-20 [@media(max-height:520px)]:!top-14`}>
          <div data-rolle className="overflow-y-auto p-5">
            {auftrag ? (
              <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Projektauftrag", "Project brief")}</p>
              <GermanToggle />
            </div>
                <p className="mt-2 font-serif text-[1.08rem] leading-[1.45] text-[#3A2216]">{auftrag.a.titel}</p>
                <p className="mt-1 text-[0.8rem] text-[#1C120C]/55">
                  {[auftrag.a.klasse, auftrag.a.lehrkraft].filter(Boolean).join(" · ")}
                  {auftrag.a.bis && (
                    <>
                      {auftrag.a.klasse || auftrag.a.lehrkraft ? " · " : ""}
                      {tv("Abgabe bis {datum}", "Due {datum}", { datum: new Date(`${auftrag.a.bis}T12:00:00`).toLocaleDateString(lang === "en" ? "en-GB" : lang, { day: "numeric", month: "long" }) })}
                    </>
                  )}
                </p>
            <div className="mt-4 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-[2px] bg-[#1C120C]/8">
                <div className="h-full rounded-[2px] bg-[#F26A21] transition-[width] duration-500" style={{ width: `${(approvedCount / Math.max(1, roomTasks.length)) * 100}%` }} />
              </div>
              <span className="text-xs font-semibold text-[#1C120C]/60">
                {approvedCount}/{roomTasks.length} {t("bestanden", "passed")}
              </span>
            </div>
            {failed && (
              <div role="status" className="mt-4 border-l-2 border-[#F26A21] bg-[#FFF4EA] px-3 py-2 text-[0.86rem] leading-[1.45] text-[#4A2A18]">
                {failed === "webgl"
                  ? t("Dieses Gerät kann den 3D-Raum nicht darstellen. Aufgaben, Whiteboard und Material hast du trotzdem hier.", "This device can’t display the 3D room. You still have your tasks, the whiteboard and the materials here.")
                  : failed === "load"
                    ? t("Der 3D-Raum konnte nicht geladen werden. Aufgaben, Whiteboard und Material hast du trotzdem hier.", "The 3D room couldn’t be loaded. You still have your tasks, the whiteboard and the materials here.")
                    : t("Du arbeitest ohne 3D-Raum.", "You’re working without the 3D room.")}
                {modelOn && roomId !== "frieden" && ` ${tv("Nur „{name}“ braucht den Raum.", "Only “{name}” needs the room.", { name: modelName })}`}
                {failed === "load" && <RetryButton />}
              </div>
            )}
            <ol className="mt-5 space-y-3">
              {roomTasks.map((task, i) => (
                  <AuftragKarte key={task.id} index={i} task={task} expanded={!!failed} focus={failed && fokus.task === task.id ? fokus.n : 0} onShow={failed || !task.spot ? undefined : () => zeige(task.spot!, task.id)} onBeginnen={() => beginne(task)} onBoard={failed && boardOn ? () => openBoard(task.id) : undefined} onRegal={failed && auftrag.dateien.length ? openShelf : undefined} onModell={failed && modelOn && roomId === "frieden" ? () => openModel(task.id) : undefined} modellText={modelText} />
              ))}
            </ol>
            {unlocked ? (
              <div className="mt-5 rounded-xl bg-[#1C120C] p-4 text-white">
                <p className="font-semibold">{ohneRaum ? t("Alle Aufgaben bestanden", "All tasks passed") : t("Freigeschaltet. Der Raum gehört dir.", "Unlocked. The room is yours.")}</p>
                {!ohneRaum && (
                  <button type="button" onClick={() => setMode("design")} className={`${CHIP} mt-3 bg-[#F26A21] text-white hover:bg-[#ff7a33]`}>
                    {t("Jetzt gestalten", "Design it now")}
                  </button>
                )}
              </div>
            ) : ohneRaum ? null : (
              <p className="mt-5 flex gap-2 text-[0.84rem] leading-5 text-[#6B3B24]">
                <LockIcon />
                {t("Gestalten wird frei, sobald deine Lehrkraft alle Aufgaben als bestanden bewertet hat.", "Design unlocks as soon as your teacher has marked all tasks as passed.")}
              </p>
            )}
              </>
            ) : (
              <>
                <div className="flex min-h-8 items-center justify-between gap-3">
                  <h2 className="text-[1.35rem] font-semibold tracking-[-0.03em]">{projekteName}</h2>
                  <GermanToggle />
                </div>
                {!poolOffen && (
                  <p className="mt-1 text-[0.86rem] leading-snug text-[#1C120C]/65">
                    {t("So sehen Aufgaben bei Lenguini aus: vier Beispielprojekte aus verschiedenen Anforderungsbereichen, jeweils mit Werkzeug zum Bearbeiten.", "This is what tasks look like at Lenguini: four example projects from different levels, each with a tool to work on it.")}
                  </p>
                )}
                <ProjektListe list={projekte} offen={projekt} onOffen={(id) => setGewaehlt(id ? { room: roomId, id } : null)} onBeginnen={beginne} />
                {!poolOffen && POOL_ZUGANG && <PoolZugang onOffen={ladePool} />}
              </>
            )}
          </div>
          {auftrag && (
          <div className="mt-auto border-t border-[#1C120C]/8 bg-[#FFF8F0]/80 p-4 phone:hidden">
            <button type="button" onClick={askTutor} className="flex w-full items-center gap-3 rounded-xl bg-white p-2 pr-4 text-left ring-1 ring-[#1C120C]/8 transition hover:ring-[#F26A21]">
              <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-[2px] bg-[#F26A21]">
                <Image src="/lenguini-face.png" width={40} height={40} alt="" className="h-full w-full object-cover" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{t("Lenguini fragen", "Ask Lenguini")}</span>
                <span className="block text-[0.78rem] text-[#1C120C]/55">{t("Tipps zu jeder Aufgabe", "Tips for every task")}</span>
              </span>
            </button>
          </div>
          )}
        </aside>
      )}

      {/* Filmset: Set, Besetzung, Kamera */}
      {filmShown && ready && (
        <FilmPanel
          t={t}
          lang={lang}
          film={film}
          tab={filmTab}
          onTab={setFilmTab}
          sel={filmSel}
          onSel={setFilmSel}
          change={changeFilm}
          api={filmApi}
          takes={takes}
          onFinder={openFinder}
          onClose={closeFilm}
        />
      )}

      {/* Buchhandlung & Verlag Legerio: Manuskript, Umschlag, Laden (je Buch neu eingehängt) */}
      {verlagShown && ready && (
        <VerlagPanel
          key={verlag.current}
          t={t}
          tv={tv}
          lang={lang}
          state={verlag}
          change={changeVerlag}
          tab={verlagTab}
          onTab={setVerlagTab}
          onVerdict={(ok) => engineRef.current?.figureGesture(LEGERIO, ok ? "cheer" : "nod")}
          onOverlay={setVerlagOverlay}
          onClose={closeVerlag}
        />
      )}

      {/* aus dem Projektmodus geöffnet: die Aufgabe bleibt oben stehen (statt der Kopfzeile des Raums) */}
      {pmModellOffen && arbeitTask && (verlagShown || filmShown) && ready && <PmModellLeiste task={arbeitTask} modell={modelName} onZurueck={verlagShown ? closeVerlag : closeFilm} className="z-[9]" />}

      {/* Berufskompass: Interessen, Treffer, Berufsprofil mit allen Wegen, Vergleich */}
      {berufShown && ready && <Berufskompass lang={lang} api={kompassApi} onClose={closeBeruf} kopf={pmModellOffen && arbeitTask ? <PmModellLeiste task={arbeitTask} modell={modelName} onZurueck={closeBeruf} /> : undefined} />}

      {/* Lenguini, der Tutor */}
      {tutorOpen && !inspectSpot && (
        <TutorPanel
          room={room}
          list={roomTasks}
          assignment={!!auftrag}
          tasks={tasks}
          onProjekte={() => {
            closeTutor();
            setMode("project");
          }}
          onShow={(spot, task) => {
            if (!ohneRaum) return zeige(spot, task);
            setTutorOpen(false);
            setFokus((f) => ({ task, n: f.n + 1 }));
          }}
          onClose={closeTutor}
          heat={roomId === "zukunft" ? city.scenario === "hitze" : null}
          onHeat={(on) => {
            setScenario(on ? "hitze" : "normal");
            engineRef.current?.tutorGesture("nod");
            say(
              on
                ? t("Achtung, Hitzewelle! Jetzt braucht jede Wohnung Grün direkt nebenan – und Kühlen kostet Strom.", "Heatwave alert! Every home now needs green right next door – and cooling costs power.")
                : t("Die Hitzewelle ist vorbei.", "The heatwave is over."),
            );
          }}
        />
      )}

      {/* Fragenkatalog */}
      {/* Bücherregal und Lesen */}
      {shelfOpen && !inspectSpot && !tutorOpen && !recallOpen && <ShelfPanel roomId={roomId} docs={auftrag?.dateien} onRead={(d) => setReading(d)} onClose={closeShelf} />}
      {reading && <PdfReader key={reading.id} doc={reading} t={t} onClose={() => setReading(null)} />}

      {recallOpen && !inspectSpot && !tutorOpen && <RecallPanel key={`${roomId}-${lang}`} roomId={roomId} lang={lang} onClose={closeRecall} />}

      {/* Inspektion: auf dem Handy bleibt das Objekt frei, darunter nur sein Name */}
      {inspectSpot && !details && mode !== "project" && (
        <div data-sr-hud className={`${PANEL} absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[6] mx-auto flex h-14 max-w-md items-center gap-1 pl-4 pr-1.5 roomy:hidden`}>
          <button type="button" onClick={() => setDetails(true)} aria-expanded={false} className="flex min-w-0 flex-1 items-center gap-2 self-stretch text-left">
            <span className="truncate text-[0.95rem] font-semibold">{t(inspectSpot.title.de, inspectSpot.title.en)}</span>
            <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-[#C65220]" aria-hidden="true"><path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" onClick={nextSpot} aria-label={t("Nächstes Objekt", "Next object")} className="h-11 w-11 text-xl text-[#C65220]">→</button>
          <button type="button" onClick={verlassen} aria-label={zurueckText} className="h-11 w-11 text-2xl leading-none text-[#1C120C]/60">×</button>
        </div>
      )}
      {inspectSpot && (
        <aside data-sr-hud data-sr-panel className={`${PANEL} absolute bottom-4 right-4 top-[var(--sr-top-r,8.5rem)] phone:inset-x-2 phone:bottom-2 phone:top-auto phone:z-[7] ${taskFirst(inspecting) ? "phone:max-h-[80%]" : "phone:max-h-[58%]"} [@media(max-height:520px)]:!max-h-[84%] ${auftrag ? "" : KNAPP_OBJEKT} phone:w-auto ${details && mode !== "project" ? "" : "phone:hidden"} flex ${isModel ? "w-[26rem]" : "w-[24rem]"} flex-col overflow-hidden`}>
          {/* je Gegenstand neu eingehängt, damit das Feld oben beginnt */}
          <div key={inspecting} data-rolle className="overflow-y-auto p-5">
            {herkunft && (
              <button type="button" onClick={verlassen} className={`${CHIP} mb-3 bg-[#F26A21] text-white hover:bg-[#C65220]`}>
                ← {zurueckText}
              </button>
            )}
            <div className="flex items-start justify-between gap-3">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">
                {t("Objekt", "Object")}
                {!auftrag && ` ${spotIndex + 1} / ${room.spots.length}`}
              </p>
              <button type="button" onClick={() => (details && !herkunft ? setDetails(false) : verlassen())} className="-mr-2 -mt-2 rounded-[2px] px-2 phone:h-11 phone:w-11 phone:text-2xl text-xl leading-none text-[#1C120C]/50 hover:text-[#1C120C]" aria-label={t("Schließen", "Close")}>
                ×
              </button>
            </div>
            <h3 className="mt-2 text-[1.45rem] font-semibold leading-tight tracking-[-0.03em]">{t(inspectSpot.title.de, inspectSpot.title.en)}</h3>
            <p className="mt-2 text-[0.95rem] leading-6 text-[#4A2A18]">{t(inspectSpot.text.de, inspectSpot.text.en)}</p>
            <button type="button" onClick={() => speak(VOCAB[inspectSpot.vocab][lang], lang)} className="mt-3 flex items-center gap-2 rounded-xl bg-[#1C120C]/5 px-3 py-2 text-left hover:bg-[#1C120C]/10">
              <SpeakerIcon />
              <span className="text-[0.95rem] font-semibold">{VOCAB[inspectSpot.vocab][lang]}</span>
              <span className="text-xs text-[#1C120C]/50">{other(inspectSpot.vocab)}</span>
            </button>
            {filmHere && inspectSpot.id === "kamera" && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={openFinder} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
                  {t("Durch den Sucher schauen", "Look through the viewfinder")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    leaveInspect();
                    openFilm("kamera");
                  }}
                  className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}
                >
                  {t("Filmset einrichten", "Set up the film set")}
                </button>
              </div>
            )}
            {filmHere && inspectSpot.id === "kostuem" && (
              <button
                type="button"
                onClick={() => {
                  leaveInspect();
                  openFilm("cast");
                }}
                className={`${CHIP} mt-3 bg-[#F26A21] text-white hover:bg-[#C65220]`}
              >
                {t("Kostüme anprobieren", "Try on costumes")}
              </button>
            )}
            {inspectSpot.id === "karte" && parlHere && (
              <button type="button" onClick={openParl} className={`${CHIP} mt-3 bg-[#F26A21] text-white hover:bg-[#C65220]`}>
                {t("Stadtparlament öffnen", "Open the city council")}
              </button>
            )}
            {(inspectSpot.id === "prototypen" || inspectSpot.id === "zerlegt") && roomId === "business" && modelOn && (
              <button type="button" onClick={() => setBench(true)} className={`${CHIP} mt-3 bg-[#F26A21] text-white hover:bg-[#C65220]`}>
                {t("An der Werkbank bauen", "Build at the workbench")}
              </button>
            )}
            {/* im Auftrag zuerst die Aufgabe, dann das Stadtmodell */}
            {!auftrag && cityPanel}
            {auftrag && inspectTasks.length > 0 && (
              <ol className="mt-5 space-y-3">
                {inspectTasks.map((task) => (
                    <AuftragKarte
                      key={task.id}
                      index={roomTasks.indexOf(task)}
                      task={task}
                      expanded
                      focus={fokus.task === task.id ? fokus.n : 0}
                      onBeginnen={() => beginne(task)}
                      onBoard={boardOn ? () => openBoard(task.id) : undefined}
                      onRegal={auftrag.dateien.length ? openShelf : undefined}
                      onModell={modelOn && !(roomId === "zukunft" && inspecting === "modell") ? () => openModel(task.id) : undefined}
                      modellText={modelText}
                    />
                ))}
              </ol>
            )}
            {auftrag && cityPanel}
            {auftrag && (
              <button type="button" onClick={() => phoneTool("project")} className={`${CHIP} mt-4 bg-[#1C120C]/6 hover:bg-[#1C120C]/12 roomy:hidden`}>
                {t("Alle Aufgaben", "All tasks")}
              </button>
            )}
          </div>
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#1C120C]/8 bg-[#FFF8F0]/80 p-4 phone:hidden">
            <button type="button" onClick={() => setMode("project")} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
              {auftrag ? t("Alle Aufgaben", "All tasks") : projekteName}
            </button>
            <button type="button" onClick={nextSpot} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
              {t("Nächstes Objekt", "Next object")} →
            </button>
          </div>
        </aside>
      )}

      {/* Gestalten */}
      {mode === "design" && unlocked && !pmAn && !inspectSpot && !tutorOpen && !recallOpen && !shelfOpen && (
        <DesignPanel
          roomId={roomId}
          look={look}
          selected={selected}
          onRotate={(d) => engineRef.current?.rotateSelected(d)}
          onRemove={() => engineRef.current?.removeSelected()}
          onAdd={(k) => engineRef.current?.addItem(k)}
        />
      )}

      {/* Freischaltung */}
      {celebrate === roomId && (
        <div data-sr-hud className="pointer-events-none absolute inset-x-0 top-[var(--sr-top-c,6rem)] flex justify-center">
          <div className={`${PANEL} pointer-events-auto flex items-center gap-4 px-5 py-4`}>
            <span className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-[#F26A21] text-lg text-white">✓</span>
            <div>
              <p className="font-semibold">{t("Alle Aufgaben bestanden – der Raum ist freigeschaltet.", "All tasks passed – the room is unlocked.")}</p>
              <p className="text-sm text-[#6B3B24]">{t("Wände, Boden, Licht, Bilder, Möbel: jetzt gehört er dir.", "Walls, floor, light, pictures, furniture: now it’s yours.")}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCelebrate(null);
                setTutorOpen(false);
                setMode("design");
              }}
              className={`${CHIP} bg-[#1C120C] text-white`}
            >
              {t("Gestalten", "Design")}
            </button>
          </div>
        </div>
      )}

      {/* Grundriss */}
      {plan && ready && (
        <MiniMap plan={plan} playerRef={playerRef} spots={room.spots.map((s) => ({ id: s.id, label: spotLabel(s.id) }))} approved={room.spots.filter((sp) => (spotTasks[sp.id] ?? []).length > 0 && spotTasks[sp.id].every((x) => tasks[x.id] === "approved")).map((sp) => sp.id)} onTeleport={(x, z) => engineRef.current?.teleport(x, z)} onSpot={zeige} hidden={mode === "project" || onWall || touch || finder || filmShown || verlagShown || berufShown} />
      )}

      {/* Sucher der A-Kamera */}
      {finder && filmHere && ready && (
        <Viewfinder t={t} lang={lang} film={film} change={changeFilm} api={filmApi} takes={takes} onTake={(k) => setTakes((l) => [...l.slice(-7), k])} touch={touch} onClose={closeFinder} />
      )}

      {/* Whiteboard des Raums */}
      {board &&
        (auftrag ? (
          <Whiteboard
            key={boardKey}
            roomId={roomId}
            boardId={boardKey}
            letter={room.letter}
            title={auftrag.a.titel}
            t={t}
            topic={auftrag.a.whiteboard.thema ? [auftrag.a.whiteboard.thema, auftrag.a.whiteboard.thema] : undefined}
            autoFeynman={auftrag.a.whiteboard.vorlage === "mindmap"}
            start={boardStart}
            onSave={(doc) => auftrag.boardSichern(boardFor ?? "notizen", doc)}
            status={boardFor ? speicherText(auftrag.zustand(boardFor), auftrag.fehler(boardFor)) : null}
            onClose={closeBoard}
          />
        ) : (
          <Whiteboard key={roomId} roomId={roomId} letter={room.letter} title={t(room.title.de, room.title.en)} t={t} onClose={closeBoard} />
        ))}

      {/* Stadtparlament von Lengione (Politik-Bankett) */}
      {parlShown && <Stadtparlament t={t} lang={lang} state={lengione} onState={changeLengione} onClose={() => setParlOpen(false)} reduced={reduced} />}

      {/* Werkbank der Ideenwerkstatt */}
      {bench && (
        <Workbench
          t={t}
          lang={lang}
          onClose={closeBench}
          kopf={pmModellOffen && arbeitTask ? <PmModellLeiste task={arbeitTask} modell={modelName} onZurueck={closeBench} fest /> : undefined}
        />
      )}
      {/* Projektmodus: ohne Ablenkung an einer Aufgabe – links das Medium, rechts Aufgabe und Ergebnis */}
      {pmAn && arbeitTask && pmMedium && pmWz && (
        <ProjektModus
          task={arbeitTask}
          layout={pmLayout}
          tab={pmTab}
          onTab={setPmTab}
          onEnde={beende}
          durchsichtig={pmCanvas}
          schreiben={auftrag ? <AuftragSchreiben tid={arbeitTask.id} /> : <FreiSchreiben key={`${roomId}:${arbeitTask.id}`} speicher={`sr-ergebnis:${roomId}:${arbeitTask.id}`} lang={lang} />}
          werkzeuge={pmWerkzeuge.map((w): PmWerkzeug => ({ id: w, name: werkzeugName(w) }))}
          werkzeug={pmWz}
          empfohlen={pmMedium}
          onWerkzeug={wechsle}
          teile={pmTeile.map((x): PmTeil => ({ id: x, name: teilName(x), an: teilGewaehlt(pmStand, x, pmMedium) }))}
          onTeil={(x, an) => aendereStand((s) => ({ ...s, teile: { ...s.teile, [x]: an } }))}
          ergebnisOffen={!!pmErgebnis}
          onErgebnis={(offen) => setPmErgebnis(offen ? { board: pmBoardJetzt() } : null)}
          ergebnisKnopf={auftrag && !auftrag.vorschau ? t("Ergebnis ansehen und abgeben", "View and submit your result") : t("Ergebnis ansehen", "View your result")}
          ergebnis={
            pmErgebnis && (
              <ProjektErgebnis
                roomId={roomId}
                task={arbeitTask}
                lang={lang}
                teile={pmTeile.filter((x) => teilGewaehlt(pmStand, x, pmMedium))}
                teilName={teilName}
                text={auftrag ? auftrag.text(arbeitTask.id) : pmFreiText(roomId, arbeitTask.id)}
                board={pmErgebnis.board}
                modellAn={modelOn}
                texte={pmStand.texte}
                hinweis={
                  auftrag
                    ? t("An deine Lehrkraft gehen beim Abgeben dein Text, das Whiteboard und der Stand im Modell, wenn sie angehakt sind. Recall und Notizen zu Texten bleiben auf diesem Gerät.", "When you submit, your teacher gets your text, the whiteboard and the state of the model, if ticked. Recall and notes on texts stay on this device.")
                    : t("Dein Ergebnis bleibt in diesem Browser.", "Your result stays in this browser.")
                }
                unten={auftrag ? <AuftragAbgabe tid={arbeitTask.id} teile={{ whiteboard: teilGewaehlt(pmStand, "whiteboard", pmMedium), modell: teilGewaehlt(pmStand, "modell", pmMedium) }} /> : undefined}
              />
            )
          }
          medium={
            pmWz === "recall" ? (
              <RecallPanel key={`${roomId}-${lang}`} eingebettet roomId={roomId} lang={lang} onClose={() => {}} />
            ) : pmWz === "regal" ? (
              <>
                <ShelfPanel
                  eingebettet
                  roomId={roomId}
                  docs={auftrag?.dateien}
                  onRead={(d) => {
                    setPmLesen(d);
                    aendereStand((s) => gelesen(s, d));
                  }}
                  onClose={() => {}}
                />
                {pmLesen && <PdfReader key={pmLesen.id} eingebettet doc={pmLesen} t={t} onClose={() => setPmLesen(null)} />}
              </>
            ) : pmWz === "modell" && roomId === "frieden" ? (
              <Stadtparlament eingebettet t={t} lang={lang} state={lengione} onState={changeLengione} onClose={() => {}} reduced={reduced} />
            ) : pmWz === "whiteboard" ? (
              auftrag ? (
                <Whiteboard
                  key={auftrag.boardKey(arbeitTask.id)}
                  eingebettet
                  apiRef={wbApi}
                  roomId={roomId}
                  boardId={auftrag.boardKey(arbeitTask.id)}
                  letter={room.letter}
                  title={auftrag.a.titel}
                  t={t}
                  topic={auftrag.a.whiteboard.thema ? [auftrag.a.whiteboard.thema, auftrag.a.whiteboard.thema] : undefined}
                  autoFeynman={auftrag.a.whiteboard.vorlage === "mindmap"}
                  start={pmBoard}
                  onSave={(doc) => auftrag.boardSichern(arbeitTask.id, doc)}
                  status={speicherText(auftrag.zustand(arbeitTask.id), auftrag.fehler(arbeitTask.id))}
                  onClose={pmBoardZu}
                />
              ) : (
                <Whiteboard key={roomId} eingebettet apiRef={wbApi} roomId={roomId} letter={room.letter} title={t(room.title.de, room.title.en)} t={t} onClose={pmBoardZu} />
              )
            ) : failed ? (
              <div className="absolute inset-0">
                <Image src={posterSrc(roomId, locale)} alt="" fill sizes="60vw" className="object-cover" />
                {(() => {
                  const sp = arbeitTask.spot ? room.spots.find((x) => x.id === arbeitTask.spot) : null;
                  return (
                    <div className={`${PANEL} absolute bottom-3 left-3 right-3 max-w-[26rem] p-4`}>
                      <p className="text-[0.86rem] leading-snug text-[#4A2A18]">{t("Der 3D-Raum lässt sich auf diesem Gerät nicht zeigen – das Bild zeigt ihn.", "The 3D room can’t be shown on this device – the picture shows it.")}</p>
                      {sp && (
                        <>
                          <p className="mt-3 font-semibold">{t(sp.title.de, sp.title.en)}</p>
                          <p className="mt-1 text-[0.86rem] leading-snug text-[#4A2A18]">{t(sp.text.de, sp.text.en)}</p>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <>
                <div className="pointer-events-auto absolute left-3 top-3 flex flex-wrap items-center gap-2">
                  {(!auftrag || unlocked || arbeitTask.operator === "gestalten") && !pmStadtmodell && (
                    <div className={`${PANEL} flex items-center gap-1 p-1`} role="group" aria-label={t("Modus", "Mode")}>
                      {(
                        [
                          ["explore", t("Umsehen", "Look around")],
                          ["design", t("Gestalten", "Design")],
                        ] as [Mode, string][]
                      ).map(([m, label]) => (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={mode === m}
                          onClick={() => {
                            if (inspecting) leaveInspect();
                            setMode(m);
                          }}
                          className={`${CHIP} ${mode === m ? "bg-[#1C120C] text-white" : "text-[#1C120C]/70 hover:bg-[#1C120C]/6"}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                  {pmWz === "modell" && !pmStadtmodell && (
                    <button type="button" onClick={() => openModel(arbeitTask.id)} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
                      {modelText}
                    </button>
                  )}
                </div>
                {inspectSpot && !pmStadtmodell && (
                  <div className={`${PANEL} pointer-events-auto absolute bottom-3 left-3 w-[min(24rem,calc(100%-1.5rem))] p-4`}>
                    <p className="font-semibold">{t(inspectSpot.title.de, inspectSpot.title.en)}</p>
                    <p className="mt-1 text-[0.86rem] leading-snug text-[#4A2A18]">{t(inspectSpot.text.de, inspectSpot.text.en)}</p>
                    <button type="button" onClick={leaveInspect} className={`${CHIP} mt-3 bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
                      {t("Zurück in den Raum", "Back to the room")}
                    </button>
                  </div>
                )}
                {pmStadtmodell && cityPanel && (
                  // schmales Feld: der Baukasten liegt unten, die Stadt darüber (sonst rechts daneben)
                  <div className="@container pointer-events-none absolute inset-0">
                    <aside ref={pmStadtRef} className="pointer-events-auto absolute right-3 top-3 max-h-[calc(100%-1.5rem)] w-[min(21rem,calc(100%-1.5rem))] overflow-y-auto [&>div]:mt-0 @max-[46rem]:left-3 @max-[46rem]:top-auto @max-[46rem]:bottom-3 @max-[46rem]:max-h-[46%] @max-[46rem]:w-auto">
                      {cityPanel}
                    </aside>
                  </div>
                )}
                {mode === "design" && !pmStadtmodell && (
                  <DesignPanel
                    imFeld
                    roomId={roomId}
                    look={look}
                    selected={selected}
                    onRotate={(d) => engineRef.current?.rotateSelected(d)}
                    onRemove={() => engineRef.current?.removeSelected()}
                    onAdd={(k) => engineRef.current?.addItem(k)}
                  />
                )}
              </>
            )
          }
        />
      )}
    </div>
    </TaskLang.Provider>,
    document.body,
  );
}

/** Projektmodus ohne Auftrag: der geschriebene Text (FreiSchreiben) */
function pmFreiText(room: RoomId, id: string): string {
  try {
    return localStorage.getItem(`sr-ergebnis:${room}:${id}`) ?? "";
  } catch {
    return "";
  }
}

/** Geh-Stick: Daumen ziehen geht, der andere Daumen sieht sich um. Ohne Text, fast durchsichtig. */
function WalkStick({ label, onMove }: { label: string; onMove: (x: number, y: number) => void }) {
  const [k, setK] = useState({ x: 0, y: 0, on: false });
  const move = useRef(onMove);
  useEffect(() => {
    move.current = onMove;
  });
  useEffect(() => () => move.current(0, 0), []);
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - b.left - b.width / 2) / (b.width * 0.36);
    const y = (e.clientY - b.top - b.height / 2) / (b.height * 0.36);
    const l = Math.max(1, Math.hypot(x, y));
    const dead = Math.hypot(x, y) < 0.15;
    setK({ x: x / l, y: y / l, on: true });
    onMove(dead ? 0 : x / l, dead ? 0 : -y / l);
  };
  const stop = () => {
    setK({ x: 0, y: 0, on: false });
    onMove(0, 0);
  };
  return (
    <div
      data-sr-hud
      aria-label={label}
      role="application"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && drag(e)}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={(e) => e.preventDefault()}
      className={`absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-[6] h-28 w-28 touch-none select-none rounded-[2px] border-2 border-white/60 bg-[#1C120C]/15 transition-opacity ${k.on ? "opacity-100" : "opacity-75"}`}
    >
      <span className="absolute left-1/2 top-1/2 -ml-6 -mt-6 h-12 w-12 rounded-[2px] bg-white/80" style={{ transform: `translate(${k.x * 32}px, ${k.y * 32}px)` }} />
    </div>
  );
}

function TutorPanel({
  room,
  list,
  assignment,
  tasks,
  onProjekte,
  onShow,
  onClose,
  heat,
  onHeat,
}: {
  room: ReturnType<typeof roomById>;
  /** Aufgaben (im Auftrag die der Lehrkraft) */
  list: RoomTask[];
  /** Auftrag: bewertet wird von der Lehrkraft, nicht hier */
  assignment: boolean;
  tasks: Record<string, TaskStatus>;
  /** ohne Auftrag: zum Aufgabenpool des Raums */
  onProjekte: () => void;
  onShow: (spot: string, task: string) => void;
  onClose: () => void;
  heat: boolean | null;
  onHeat: (on: boolean) => void;
}) {
  const t = useRoomT();
  const tl = useContext(TaskLang);
  const [openHint, setOpenHint] = useState<string | null>(() => list.find((x) => (tasks[x.id] ?? "open") !== "approved")?.id ?? null);
  return (
    <aside data-sr-hud data-sr-panel className={`${PANEL} absolute bottom-4 right-4 top-[var(--sr-top-r,8.5rem)] phone:inset-x-2 phone:bottom-[5.25rem] phone:top-[4.75rem] phone:w-auto [@media(max-height:520px)]:!bottom-2 [@media(max-height:520px)]:!right-20 [@media(max-height:520px)]:!top-14 ${assignment ? "" : KNAPP_RECHTS} flex w-[24rem] flex-col overflow-hidden`} aria-label={t("Lenguini, dein Tutor", "Lenguini, your tutor")}>
      <div className="flex items-center gap-3 border-b border-[#1C120C]/8 p-4">
        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[2px] bg-[#F26A21] ring-2 ring-white">
          <Image src="/lenguini-face.png" width={48} height={48} alt="" className="h-full w-full object-cover" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Dein Tutor", "Your tutor")}</p>
          <p className="text-lg font-semibold leading-tight">Lenguini</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-[2px] px-2 text-xl leading-none text-[#1C120C]/50 hover:text-[#1C120C]" aria-label={t("Schließen", "Close")}>
          ×
        </button>
      </div>
      <div className="overflow-y-auto p-5">
        <p className="rounded-2xl rounded-tl-sm bg-white p-3.5 text-[0.92rem] leading-6 text-[#3A2216] ring-1 ring-[#1C120C]/8">{t(room.greeting.de, room.greeting.en)}</p>
        {!assignment && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={onProjekte} className={`${CHIP} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
              {t("Beispielprojekte ansehen", "View example projects")}
            </button>
            {heat !== null && (
              <button type="button" onClick={() => onHeat(!heat)} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
                {heat ? t("Hitzewelle beenden", "End the heatwave") : t("Hitzewelle ausrufen", "Declare a heatwave")}
              </button>
            )}
          </div>
        )}
        {assignment && (
        <>
        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#1C120C]/45">{t("Tipps und Abgaben", "Tips and submissions")}</p>
          <GermanToggle />
        </div>
        <ol className="mt-2 space-y-2">
          {list.map((task, i) => {
            const st = tasks[task.id] ?? "open";
            const open = openHint === task.id;
            return (
              <li key={task.id} className="list-none rounded-xl border border-[#1C120C]/10 bg-white">
                <button type="button" onClick={() => setOpenHint(open ? null : task.id)} className="flex w-full items-center gap-3 p-3 text-left" aria-expanded={open}>
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] text-xs font-bold ${st === "approved" ? "bg-[#1C120C] text-[#F6A160]" : st === "submitted" ? "bg-[#F6A160] text-[#1C120C]" : "bg-[#F26A21]/12 text-[#C65220]"}`}>{st === "approved" ? "✓" : i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span lang={tl.german ? "de" : tl.lang} className="block truncate text-[0.92rem] font-semibold">
                      {taskIn(tl.room, task, "title", tl.lang, tl.german)}
                    </span>
                    <span className="block text-[0.74rem] text-[#1C120C]/50">{statusLabel(st, t)}</span>
                  </span>
                  <span aria-hidden="true" className={`text-[#1C120C]/40 transition-transform ${open ? "rotate-90" : ""}`}>›</span>
                </button>
                {open && (
                  <div className="border-t border-[#1C120C]/6 px-3 pb-3 pt-2.5">
                    {taskIn(tl.room, task, "hint", tl.lang, tl.german).trim() ? (
                      <p className="text-[0.86rem] leading-[1.5] text-[#4A2A18]">
                        <span className="font-semibold text-[#C65220]">{t("Tipp: ", "Tip: ")}</span>
                        <span lang={tl.german ? "de" : tl.lang}>{taskIn(tl.room, task, "hint", tl.lang, tl.german)}</span>
                      </p>
                    ) : (
                      <p className="text-[0.86rem] leading-[1.5] text-[#4A2A18]">{t("Zu dieser Aufgabe gibt es keinen Tipp. Lies sie noch einmal genau – und frag deine Lehrkraft, wenn du nicht weiterkommst.", "There’s no tip for this task. Read it again carefully – and ask your teacher if you’re stuck.")}</p>
                    )}
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button type="button" onClick={() => task.spot && onShow(task.spot, task.id)} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
                        {t("Zur Aufgabe", "Go to the task")}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        </>
        )}
      </div>
    </aside>
  );
}

function statusLabel(st: TaskStatus, t: (de: string, en: string) => string) {
  return st === "approved" ? t("Bestanden", "Passed") : st === "submitted" ? t("Abgegeben – deine Lehrkraft prüft", "Submitted – your teacher is checking") : st === "revise" ? t("Überarbeiten", "Revise") : t("Offen", "Open");
}

function CityPanel({
  pieces,
  evalResult,
  heat,
  selected,
  lang,
  onAdd,
  onRotate,
  onRemove,
  onUpdate,
  onReset,
}: {
  pieces: CityPiece[];
  evalResult: ReturnType<typeof evaluate>;
  heat: boolean;
  selected: string | null;
  lang: TargetLang;
  onAdd: (k: PieceKind) => void;
  onRotate: (id: string) => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<CityPiece>) => void;
  onReset: () => void;
}) {
  const t = useRoomT();
  const tv = useRoomTv();
  const sel = selected ? pieces.find((p) => p.id === selected) ?? null : null;
  const need = (m: Metric) => (heat && m === "gruen" ? 1 : 0.8);
  const failing = METRICS.filter((m) => evalResult.scores[m.id] < need(m.id) - 1e-9);
  return (
    <div className="mt-5 rounded-2xl bg-white p-4 ring-1 ring-[#1C120C]/8">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Anzeigen", "Gauges")}</p>
        {heat && <span className="rounded-[2px] bg-[#C65220] px-2.5 py-0.5 text-[0.7rem] font-bold text-white">{t("Hitzewelle", "Heatwave")}</span>}
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
        {METRICS.map((m) => {
          const v = evalResult.scores[m.id];
          const ok = v >= need(m.id) - 1e-9;
          return (
            <li key={m.id} className="list-none">
              <div className="flex items-baseline justify-between text-[0.78rem] font-semibold">
                <span>{t(m.name.de, m.name.en)}</span>
                <span className={ok ? "text-[#4f6a44]" : "text-[#C65220]"}>{Math.round(v * 100)} %</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-[2px] bg-[#1C120C]/8">
                <div className={`h-full rounded-[2px] transition-[width] duration-500 ${ok ? "bg-[#6f8a5c]" : "bg-[#F26A21]"}`} style={{ width: `${Math.max(3, v * 100)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className={`mt-3 rounded-xl px-3 py-2 text-[0.84rem] font-semibold leading-snug ${evalResult.works ? "bg-[#6f8a5c]/14 text-[#3f5a3a]" : "bg-[#F26A21]/10 text-[#8F3A1F]"}`}>
        {evalResult.works
          ? t("Die Stadt funktioniert. ", "The city works. ")
          : evalResult.units < 8
            ? t("Zu wenige Wohnungen – eine Stadt braucht mindestens acht.", "Too few homes – a city needs at least eight.")
            : tv("Noch nicht: {list}.", "Not yet: {list}.", { list: failing.map((m) => t(m.name.de, m.name.en)).join(", ") })}
        <span className="font-normal opacity-75">{tv(" {units} Wohnungen · Strom {supply} / {demand}", " {units} homes · power {supply} / {demand}", { units: evalResult.units, supply: evalResult.supply, demand: Math.round(evalResult.demand * 10) / 10 })}</span>
      </p>
      <p className="mt-2 text-[0.76rem] leading-5 text-[#1C120C]/55">{t("Bausteine im Modell ziehen, um sie zu verschieben. Orangefarbene Ringe: Hier fehlt noch etwas.", "Drag pieces in the model to move them. Orange rings: something is still missing here.")}</p>

      {sel ? (
        <div className="mt-3 rounded-xl bg-[#1C120C]/5 p-3">
          <p className="text-[0.92rem] font-semibold">
            {t(PIECES[sel.kind].name.de, PIECES[sel.kind].name.en)}
            <span className="ml-2 text-[0.8rem] font-medium text-[#C65220]">{VOCAB[PIECES[sel.kind].vocab][lang]}</span>
          </p>
          <p className="mt-0.5 text-[0.78rem] leading-5 text-[#1C120C]/60">{t(PIECES[sel.kind].hint.de, PIECES[sel.kind].hint.en)}</p>
          {sel.kind === "idee" && <InventionFields key={sel.id} piece={sel} onUpdate={(patch) => onUpdate(sel.id, patch)} />}
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => onRotate(sel.id)} className={`${CHIP} bg-white hover:bg-[#FFF1E6]`}>
              ⟳ 90°
            </button>
            <button type="button" onClick={() => onRemove(sel.id)} className={`${CHIP} bg-white text-[#C65220] hover:bg-[#FFF1E6]`}>
              {t("Entfernen", "Remove")}
            </button>
            <button type="button" onClick={() => speak(VOCAB[PIECES[sel.kind].vocab][lang], lang)} className={`${CHIP} bg-white hover:bg-[#FFF1E6]`} aria-label={t("Anhören", "Listen")}>
              <SpeakerIcon />
            </button>
          </div>
        </div>
      ) : null}

      <p className="mt-4 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#1C120C]/45">{t("Baukasten", "Building kit")}</p>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {PALETTE.map((k) => (
          <button key={k} type="button" onClick={() => onAdd(k)} className={`${CHIP} truncate text-left ${k === "idee" ? "col-span-2 bg-[#1C120C] text-white hover:bg-[#3A2216]" : "bg-[#1C120C]/6 hover:bg-[#1C120C]/12"}`} title={VOCAB[PIECES[k].vocab][lang]}>
            + {t(PIECES[k].name.de, PIECES[k].name.en)}
          </button>
        ))}
      </div>
      <button type="button" onClick={onReset} className="mt-3 text-[0.75rem] font-semibold text-[#1C120C]/50 underline-offset-2 hover:underline">
        {t("Modell zurücksetzen (Stadt von heute)", "Reset model (today’s city)")}
      </button>
    </div>
  );
}

function InventionFields({ piece, onUpdate }: { piece: CityPiece; onUpdate: (patch: Partial<CityPiece>) => void }) {
  const t = useRoomT();
  const [name, setName] = useState(piece.label ?? "");
  const commit = () => {
    const v = name.trim().slice(0, 28);
    if (v && v !== piece.label) onUpdate({ label: v });
  };
  return (
    <div className="mt-2 space-y-2">
      <label className="block text-[0.74rem] font-semibold text-[#1C120C]/60">
        {t("Name deiner Erfindung", "Name of your invention")}
        <input
          type="text"
          value={name}
          maxLength={28}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
          }}
          className="mt-1 w-full rounded-lg border border-[#1C120C]/12 bg-white px-2.5 py-1.5 text-[0.9rem] font-semibold text-[#1C120C] outline-none focus:border-[#F26A21]"
        />
      </label>
      <label className="block text-[0.74rem] font-semibold text-[#1C120C]/60">
        {t("Sie hilft bei …", "It helps with …")}
        <select
          value={piece.boost ?? "klima"}
          onChange={(e) => onUpdate({ boost: e.target.value as Metric })}
          className="mt-1 w-full rounded-lg border border-[#1C120C]/12 bg-white px-2 py-1.5 text-[0.88rem] font-semibold text-[#1C120C] outline-none focus:border-[#F26A21]"
        >
          {METRICS.map((m) => (
            <option key={m.id} value={m.id}>
              {t(m.name.de, m.name.en)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function DesignPanel({ roomId, look, selected, onRotate, onRemove, onAdd, imFeld = false }: { roomId: RoomId; look: ReturnType<typeof lookOf>; selected: string | null; onRotate: (deg: number) => void; onRemove: () => void; onAdd: (k: CatalogKind) => void; imFeld?: boolean }) {
  const t = useRoomT();
  const fileRef = useRef<HTMLInputElement>(null);
  const light = look.light ?? ROOM_LIGHT[roomId];

  const upload = (file: File) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      updateLook(roomId, { artData: c.toDataURL("image/jpeg", 0.85), art: null });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <aside data-sr-hud={imFeld ? undefined : true} data-sr-panel={imFeld ? undefined : true} className={`${PANEL} absolute flex flex-col overflow-hidden ${imFeld ? "pointer-events-auto bottom-3 right-3 top-14 w-[min(20rem,calc(100%-1.5rem))] phone:top-auto phone:h-[48%]" : "bottom-4 right-4 top-[var(--sr-top-r,8.5rem)] w-[22rem] phone:inset-x-2 phone:bottom-[5.25rem] phone:top-[4.75rem] phone:w-auto [@media(max-height:520px)]:!bottom-2 [@media(max-height:520px)]:!right-20 [@media(max-height:520px)]:!top-14"}`}>
      <div className="space-y-6 overflow-y-auto p-5">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">{t("Dein Raum", "Your room")}</p>
          <input
            type="text"
            maxLength={32}
            value={look.name}
            placeholder={t("Name des Raums", "Name of the room")}
            onChange={(e) => updateLook(roomId, { name: e.target.value })}
            className="mt-2 w-full rounded-xl border border-[#1C120C]/12 bg-white px-3 py-2 text-[0.95rem] font-semibold outline-none focus:border-[#F26A21]"
          />
        </div>
        <Section title={t("Wände", "Walls")}>
          <Swatches colors={WALLS} value={look.wall} onPick={(c) => updateLook(roomId, { wall: c })} onReset={() => updateLook(roomId, { wall: null })} />
        </Section>
        <Section title={t("Akzent", "Accent")}>
          <Swatches colors={ACCENTS} value={look.accent} onPick={(c) => updateLook(roomId, { accent: c })} onReset={() => updateLook(roomId, { accent: null })} />
        </Section>
        <Section title={t("Boden", "Floor")}>
          <div className="grid grid-cols-5 gap-2">
            {FLOORS.map((f) => (
              <button key={f.id} type="button" onClick={() => updateLook(roomId, { floor: f.id })} aria-pressed={look.floor === f.id} className="group text-center">
                <span className={`block h-10 rounded-lg ring-2 ring-offset-2 ring-offset-[#FFFBF6] transition ${look.floor === f.id ? "ring-[#F26A21]" : "ring-transparent group-hover:ring-[#1C120C]/15"}`} style={{ background: f.swatch }} />
                <span className="mt-1 block truncate text-[0.68rem] font-semibold text-[#1C120C]/65">{t(f.de, f.en)}</span>
              </button>
            ))}
          </div>
        </Section>
        <Section title={t("Licht", "Light")}>
          <div className="grid grid-cols-4 gap-2">
            {LIGHTS.map((l) => (
              <button key={l.id} type="button" onClick={() => updateLook(roomId, { light: l.id })} aria-pressed={light === l.id} className={`${CHIP} ${light === l.id ? "bg-[#1C120C] text-white" : "bg-[#1C120C]/6 hover:bg-[#1C120C]/12"}`}>
                {t(l.de, l.en)}
              </button>
            ))}
          </div>
        </Section>
        {/* Hauptbild: nur das Foto des Raums oder ein eigenes Bild – keine generischen Motive */}
        {RAUM_FOTO[roomId] && (
        <Section title={t("Hauptbild", "Main picture")}>
          <div className="grid grid-cols-4 gap-2">
              <button type="button" onClick={() => updateLook(roomId, { art: null, artData: null })} aria-pressed={!look.artData} title={t("Foto des Raums", "Photo of the room")} className={`overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-[#FFFBF6] ${!look.artData ? "ring-[#F26A21]" : "ring-transparent hover:ring-[#1C120C]/15"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/situation-rooms/fotos/${RAUM_FOTO[roomId]}-s.webp`} alt="" className="block aspect-[4/5] w-full object-cover" />
              </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="flex aspect-[4/5] flex-col items-center justify-center rounded-md border border-dashed border-[#1C120C]/25 text-[0.68rem] font-semibold text-[#1C120C]/60 hover:border-[#F26A21] hover:text-[#C65220]">
              <span className="text-lg leading-none">+</span>
              {t("Eigenes", "Own")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
          </div>
        </Section>
        )}
        <Section title={t("Möbel", "Furniture")}>
          {selected ? (
            <div className="rounded-xl bg-[#1C120C]/5 p-3">
              <p className="text-[0.82rem] text-[#1C120C]/70">{t("Ziehen zum Verschieben. Drehen mit Q / E.", "Drag to move. Rotate with Q / E.")}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => onRotate(-15)} className={`${CHIP} bg-white hover:bg-[#FFF1E6]`}>
                  ⟲ 15°
                </button>
                <button type="button" onClick={() => onRotate(15)} className={`${CHIP} bg-white hover:bg-[#FFF1E6]`}>
                  ⟳ 15°
                </button>
                <button type="button" onClick={onRemove} className={`${CHIP} bg-white text-[#C65220] hover:bg-[#FFF1E6]`}>
                  {t("Entfernen", "Remove")}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-[0.82rem] leading-5 text-[#1C120C]/60">{t("Klicke ein Möbelstück im Raum an, um es zu verschieben, zu drehen oder zu entfernen.", "Click a piece of furniture in the room to move, rotate or remove it.")}</p>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {CATALOG.map((c) => (
              <button key={c.kind} type="button" onClick={() => onAdd(c.kind)} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
                + {t(c.de, c.en)}
              </button>
            ))}
          </div>
        </Section>
      </div>
      <div className="mt-auto border-t border-[#1C120C]/8 bg-[#FFF8F0]/80 p-4 phone:hidden">
        <button type="button" onClick={() => resetLook(roomId)} className={`${CHIP} bg-[#1C120C]/6 hover:bg-[#1C120C]/12`}>
          {t("Alles zurücksetzen", "Reset everything")}
        </button>
      </div>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#1C120C]/45">{title}</p>
      {children}
    </div>
  );
}

function Swatches({ colors, value, onPick, onReset }: { colors: string[]; value: string | null; onPick: (c: string) => void; onReset: () => void }) {
  const t = useRoomT();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {colors.map((c) => (
        <button key={c} type="button" onClick={() => onPick(c)} aria-label={c} aria-pressed={value === c} className={`h-8 w-8 rounded-[2px] ring-2 ring-offset-2 ring-offset-[#FFFBF6] ${value === c ? "ring-[#F26A21]" : "ring-[#1C120C]/10 hover:ring-[#1C120C]/25"}`} style={{ background: c }} />
      ))}
      <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-[2px] ring-2 ring-[#1C120C]/10 ring-offset-2 ring-offset-[#FFFBF6]" title={t("Freie Farbe", "Any colour")} style={{ background: "conic-gradient(#F26A21,#f6d365,#6f8a5c,#3A6EA5,#8f6a9a,#F26A21)" }}>
        <input type="color" value={value ?? "#ffffff"} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <button type="button" onClick={onReset} className="ml-1 text-[0.75rem] font-semibold text-[#1C120C]/50 underline-offset-2 hover:underline">
        {t("Original", "Original")}
      </button>
    </div>
  );
}

/** Grundriss; `label` „“ = Gegenstand ohne Aufgabe (im Auftrag) */
function MiniMap({ plan, playerRef, spots, approved, onTeleport, onSpot, hidden }: { plan: PlanData; playerRef: React.RefObject<SVGGElement | null>; spots: { id: string; label: string }[]; approved: string[]; onTeleport: (x: number, z: number) => void; onSpot: (id: string) => void; hidden: boolean }) {
  const t = useRoomT();
  const svgRef = useRef<SVGSVGElement>(null);
  const pad = 0.6;
  const vb = `${-plan.w / 2 - pad} ${-plan.d / 2 - pad} ${plan.w + pad * 2} ${plan.d + pad * 2}`;
  const width = 220;
  const height = (width * (plan.d + pad * 2)) / (plan.w + pad * 2);
  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = svg.getScreenCTM();
    if (!m) return;
    const p = pt.matrixTransform(m.inverse());
    onTeleport(p.x, p.y);
  };
  return (
    <div data-sr-hud className={`${PANEL} absolute bottom-4 left-4 p-3 transition-opacity duration-300 phone:hidden [@media(max-height:620px)]:hidden ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}>
      <p className="mb-1.5 flex items-center justify-between text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-[#1C120C]/45">
        {t("Grundriss", "Floor plan")}
        <span className="normal-case tracking-normal text-[#1C120C]/35">{t("Klick: hingehen", "Click: go there")}</span>
      </p>
      <svg ref={svgRef} viewBox={vb} style={{ width: `${width / 16}rem`, height: `${height / 16}rem` }} onClick={click} className="block cursor-crosshair" role="img" aria-label={t("Grundriss des Raums", "Floor plan of the room")}>
        <defs>
          <pattern id="sr-hatch" width="0.35" height="0.35" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="0.35" stroke={INK} strokeOpacity="0.18" strokeWidth="0.06" />
          </pattern>
        </defs>
        <rect x={-plan.w / 2} y={-plan.d / 2} width={plan.w} height={plan.d} fill="#FFFDF9" stroke={INK} strokeWidth="0.22" />
        {plan.rects.map((r, i) => (
          <rect key={i} x={r.x0} y={r.z0} width={r.x1 - r.x0} height={r.z1 - r.z0} fill={r.kind === "gallery" ? "url(#sr-hatch)" : r.kind === "stair" ? "#1C120C14" : "#F26A2118"} stroke={INK} strokeOpacity="0.35" strokeWidth="0.06" strokeDasharray={r.kind === "gallery" ? "0.3 0.2" : undefined} />
        ))}
        {plan.items.map((it, i) => (
          <rect
            key={i}
            x={-it.w / 2}
            y={-it.d / 2}
            width={it.w}
            height={it.d}
            transform={`translate(${it.x} ${it.z}) rotate(${(-it.rot * 180) / Math.PI})`}
            fill={it.level === 1 ? "none" : "#1C120C12"}
            stroke={INK}
            strokeOpacity={it.level === 1 ? 0.3 : 0.45}
            strokeWidth="0.05"
            strokeDasharray={it.level === 1 ? "0.15 0.12" : undefined}
          />
        ))}
        {plan.spots.map((s) => {
          const label = spots.find((x) => x.id === s.id)?.label;
          if (label === undefined) return null;
          const done = approved.includes(s.id);
          const w = Math.max(0.84, 0.4 + label.length * 0.3);
          return (
            <g
              key={s.id}
              transform={`translate(${s.x} ${s.z})`}
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onSpot(s.id);
              }}
            >
              {label ? (
                <>
                  {w > 0.84 && !done ? <rect x={-w / 2} y="-0.42" width={w} height="0.84" fill="#F26A21" /> : <circle r="0.42" fill={done ? INK : "#F26A21"} />}
                  <text y="0.16" textAnchor="middle" fontSize="0.48" fontWeight="700" fill="#fff">
                    {done ? "✓" : label}
                  </text>
                </>
              ) : (
                <circle r="0.26" fill="#fff" stroke={INK} strokeOpacity="0.45" strokeWidth="0.07" />
              )}
            </g>
          );
        })}
        <g ref={playerRef}>
          <path d="M0 -0.75 L0.42 0.4 L0 0.15 L-0.42 0.4 Z" fill={INK} />
          <path d="M0 0 L-1.6 -2.6 A3 3 0 0 1 1.6 -2.6 Z" fill="#F26A21" fillOpacity="0.16" />
        </g>
      </svg>
    </div>
  );
}

/** Nach einem Ladefehler: Seite neu laden (Gespeichertes bleibt) */
function RetryButton() {
  const t = useRoomT();
  return (
    <button type="button" onClick={() => window.location.reload()} className="ml-2 font-semibold text-[#8F3A1F] underline underline-offset-2">
      {t("Noch einmal versuchen", "Try again")}
    </button>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" opacity="0.85" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-[#F26A21]" aria-hidden="true">
      <path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor" />
      <path d="M13 7.2a4 4 0 0 1 0 5.6M15.2 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Zugang zum vollständigen Aufgabenpool (Website): Kennwort wie beim Bücherregal, das Cookie setzt
 * /api/pool. Danach lädt der Raum den Pool (`onOffen`).
 */
function PoolZugang({ onOffen }: { onOffen: () => Promise<boolean> }) {
  const t = useRoomT();
  const [auf, setAuf] = useState(false);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await fetch("/api/pool", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) })
      .then((r) => r.ok)
      .catch(() => false);
    if (ok) await onOffen();
    setBusy(false);
    setWrong(!ok);
  };
  return (
    <div className="mt-5 border-t border-[#1C120C]/12 pt-4">
      <p className="text-[0.86rem] leading-snug text-[#1C120C]/70">
        {t("Den vollständigen Aufgabenpool mit allen Operatoren gibt es für Lehrkräfte und Bildungseinrichtungen mit Kennwort.", "The full task pool with every operator is available to teachers and schools with a password.")}
      </p>
      {!auf ? (
        <button type="button" onClick={() => setAuf(true)} className="mt-2 text-[0.86rem] font-semibold text-[#C65220] underline-offset-2 hover:underline">
          {t("Kennwort eingeben", "Enter password")}
        </button>
      ) : (
        <form onSubmit={senden} className="mt-3">
          <label htmlFor="sr-pool-pw" className="block text-[0.86rem] font-semibold">{t("Kennwort", "Password")}</label>
          <div className="mt-1.5 flex gap-2">
            <input id="sr-pool-pw" type="password" autoComplete="current-password" autoCapitalize="none" required value={pw} onChange={(e) => { setPw(e.target.value); setWrong(false); }} aria-invalid={wrong} className="h-10 min-w-0 flex-1 rounded-[2px] bg-white px-3 text-base outline-none ring-1 ring-[#1C120C]/15 focus:ring-2 focus:ring-[#F26A21]" />
            <button type="submit" disabled={busy} className="h-10 shrink-0 rounded-[2px] bg-[#F26A21] px-4 text-sm font-semibold text-white hover:bg-[#C65220] disabled:opacity-60">{t("Öffnen", "Open")}</button>
          </div>
          {wrong && <p role="alert" className="mt-2 text-[0.84rem] text-[#A3360F]">{t("Das Kennwort stimmt nicht.", "That password isn’t right.")}</p>}
        </form>
      )}
    </div>
  );
}
