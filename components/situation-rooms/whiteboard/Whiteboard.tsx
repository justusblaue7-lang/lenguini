"use client";

import { fillRoom } from "@/lib/situation-rooms/room-i18n";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  FILLS,
  FONT_PX,
  INKS,
  INK_IDS,
  NOTE_FILLS,
  SHAPE_FILLS,
  boxOf,
  contentBox,
  edgeD,
  edgeMid,
  intersects,
  isEdge,
  isNode,
  isStroke,
  loadBoard,
  makeEdge,
  makeNode,
  feynmanItems,
  nearStroke,
  renderBoard,
  saveBoard,
  shrinkImage,
  simplify,
  strokeD,
  textInset,
  textOn,
  uid,
  unionBox,
  type BoardDoc,
  type BoardEdge,
  type BoardItem,
  type BoardNode,
  type BoardStroke,
  type Box,
  type ColorId,
  type InkId,
  type Shape,
  type SizeId,
  type View,
} from "./model";
import { WhiteboardTask } from "../task-lang-ui";

/**
 * Das digitale Whiteboard eines Situation Rooms – sauber und direkt wie Mural: unendliche Fläche
 * mit Punktraster, Notizzettel, Formen, Text, Verbinder, Äste (+ an jeder Seite, Tab), Feynman (freie Assoziationen),
 * Stift und Textmarker, Radierer, Bilder (einfügen, ziehen, auswählen), Mehrfachauswahl,
 * Größe ändern, Rückgängig/Wiederholen, Kopieren, Zoom und Export als PNG. Gespeichert wird je
 * Raum im Browser. Bedienung mit Maus, Trackpad (Pinch), Stift und Touch (zwei Finger).
 */

type Tool = "select" | "hand" | "note" | "text" | "shape" | "connect" | "pen" | "marker" | "eraser";
type Dir = "n" | "e" | "s" | "w";
type Handle = "nw" | "ne" | "sw" | "se" | "e" | "w";

type Drag =
  | { kind: "pan"; sx: number; sy: number; vx: number; vy: number }
  | { kind: "move"; sx: number; sy: number; ids: string[]; orig: Map<string, { x: number; y: number } | number[]>; before: BoardItem[]; moved: boolean; hit: string | null; shift: boolean }
  | { kind: "marquee"; sx: number; sy: number; base: string[] }
  | { kind: "resize"; handle: Handle; id: string; box: Box; before: BoardItem[]; sx: number; sy: number; ratio: number }
  | { kind: "draw"; pts: number[] }
  | { kind: "erase"; before: BoardItem[]; removed: Set<string> }
  | { kind: "create"; shape: Shape; wx: number; wy: number; sx: number; sy: number; moved: boolean }
  | { kind: "link"; from: string; dir: Dir | null; sx: number; sy: number; moved: boolean }
  | { kind: "pinch"; d0: number; cx: number; cy: number; v: View };

interface Props {
  roomId: string;
  /** eigenes Board statt des Raum-Boards (z. B. eine Mindmap im Manuskript) */
  boardId?: string;
  letter: string;
  title: string;
  /** Zeile über dem Titel (Standard: „Whiteboard“) */
  kicker?: string;
  t: (de: string, en: string) => string;
  /** Thema in der Mitte der Feynman-Vorlage (sonst bleibt die Mitte leer) */
  topic?: [string, string];
  /** leeres Board gleich mit der Feynman-Vorlage öffnen */
  autoFeynman?: boolean;
  /** eigener Auftrag statt der Aufgabenstellung des Raums (bekommt den aktuellen Inhalt) */
  brief?: (items: BoardItem[]) => ReactNode;
  /** Stand beim Öffnen und Speichern, falls nicht im Browser unter `boardId` (Auftrag im Schulserver) */
  start?: BoardDoc;
  onSave?(doc: BoardDoc): void;
  /** Anzeige zum Speichern in der Kopfzeile; `problem` steht zusätzlich als Hinweis unten */
  status?: { text: string; problem?: string | null } | null;
  onClose(doc: BoardDoc): void;
  /** im Projektmodus links neben dem Ergebnis: füllt sein Feld, ohne „Fertig“ und ohne eigene Aufgabenstellung */
  eingebettet?: boolean;
  /** eingebettet: „fertig“ sichert und meldet den Stand (vor dem Verlassen des Projektmodus), „sichern“ speichert sofort */
  apiRef?: MutableRefObject<{ fertig: () => void; sichern: () => void } | null>;
}

const MIN_K = 0.1;
const MAX_K = 4;
const ORANGE = "#F26A21";
/** gespeichert wird so kurz nach einer Änderung – bei pausenlosem Tippen spätestens nach MAX */
const SAVE_MS = 400;
const SAVE_MAX_MS = 3000;
/** Firefox kennt reine Textfelder („plaintext-only“) erst ab 136; davor ein gewöhnliches, das keine Formatierung annimmt */
const NUR_TEXT = (() => {
  if (typeof document === "undefined") return true;
  const d = document.createElement("div");
  d.setAttribute("contenteditable", "plaintext-only");
  return d.contentEditable === "plaintext-only";
})();
const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Text eines Knotens setzen; ein leeres Textfeld verschwindet samt seinen Verbindern */
function withText(list: BoardItem[], id: string, raw: string): BoardItem[] {
  const cur = list.find((i) => i.id === id);
  if (!cur || !isNode(cur)) return list;
  const text = raw.replace(/\u00a0/g, " ").replace(/\n+$/, "");
  if (cur.shape === "text" && !text.trim()) return list.filter((i) => i.id !== id && !(isEdge(i) && (i.from === id || i.to === id)));
  return list.map((i) => (i === cur ? { ...cur, text } : i));
}

export function Whiteboard({ roomId, boardId, letter, title, kicker, t, topic, autoFeynman = false, brief, start, onSave, status, onClose, eingebettet = false, apiRef }: Props) {
  const key = boardId ?? roomId;
  // beim Öffnen laden (das Board wird je Schlüssel neu eingehängt); leer + Vorlage → Feynman
  const [initial] = useState<BoardDoc>(() => {
    const d = start ?? loadBoard(key);
    if (d.items.length || !autoFeynman) return d;
    const portrait = typeof window !== "undefined" && window.innerHeight > window.innerWidth * 1.15;
    return { v: 1, items: feynmanItems(roomId, 0, 0, t, portrait, topic) };
  });
  const [items, setItemsState] = useState<BoardItem[]>(initial.items);
  const [view, setViewState] = useState<View>(initial.view ?? { x: 0, y: 0, k: 1 });
  const [sel, setSel] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [shapeKind, setShapeKind] = useState<Shape>("rect");
  const [noteFill, setNoteFill] = useState<ColorId>("yellow");
  const [penColor, setPenColor] = useState<InkId>("ink");
  const [penWidth, setPenWidth] = useState(4);
  const [draft, setDraft] = useState<number[] | null>(null);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [link, setLink] = useState<{ from: string; x: number; y: number; over: string | null } | null>(null);
  const [createBox, setCreateBox] = useState<Box | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [space, setSpace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  /** Doppelklick auf einen Verbinder: Beschriftungsfeld fokussieren */
  const [labelAsk, setLabelAsk] = useState(0);

  const stageRef = useRef<HTMLDivElement>(null);
  // Rechtsklick → Einfügen: ein unsichtbares Eingabefeld unter dem Mauszeiger, damit das
  // Kontextmenü des Browsers „Einfügen“ anbietet; eingefügt wird an dieser Stelle
  const pasteRef = useRef<HTMLTextAreaElement>(null);
  const pasteAt = useRef<[number, number] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef(items);
  const viewRef = useRef(view);
  const selRef = useRef(sel);
  const editingRef = useRef(editing);
  const editBefore = useRef<BoardItem[] | null>(null);
  const past = useRef<BoardItem[][]>([]);
  const future = useRef<BoardItem[][]>([]);
  const [hist, setHist] = useState({ u: 0, r: 0 });
  const [dragKind, setDragKind] = useState<Drag["kind"] | null>(null);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number; type: string }>());
  const lastTap = useRef<{ t: number; x: number; y: number; id: string | null } | null>(null);
  const clipboard = useRef<BoardItem[]>([]);
  const toastTimer = useRef(0);

  useLayoutEffect(() => {
    itemsRef.current = items;
    viewRef.current = view;
    selRef.current = sel;
    editingRef.current = editing;
  });

  const setItems = useCallback((next: BoardItem[]) => {
    itemsRef.current = next;
    setItemsState(next);
  }, []);
  const setView = useCallback((v: View) => {
    viewRef.current = v;
    setViewState(v);
  }, []);
  const say = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  /** Änderung mit Rückgängig-Schritt (vorheriger Stand = before) */
  const commit = useCallback(
    (next: BoardItem[], before: BoardItem[] = itemsRef.current) => {
      if (next === before) return;
      past.current.push(before);
      if (past.current.length > 150) past.current.shift();
      future.current = [];
      setItems(next);
      setHist({ u: past.current.length, r: 0 });
    },
    [setItems],
  );

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(itemsRef.current);
    setItems(prev);
    setSel((s) => s.filter((id) => prev.some((i) => i.id === id)));
    setHist({ u: past.current.length, r: future.current.length });
  }, [setItems]);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(itemsRef.current);
    setItems(next);
    setHist({ u: past.current.length, r: future.current.length });
  }, [setItems]);

  // ---------------------------------------------------------------------------
  // Ansicht
  // ---------------------------------------------------------------------------

  const stageSize = () => {
    const r = stageRef.current?.getBoundingClientRect();
    return { w: r?.width ?? 1200, h: r?.height ?? 800, l: r?.left ?? 0, t: r?.top ?? 0 };
  };
  const toWorld = useCallback((cx: number, cy: number): [number, number] => {
    const s = stageRef.current?.getBoundingClientRect();
    const v = viewRef.current;
    return [(cx - (s?.left ?? 0) - v.x) / v.k, (cy - (s?.top ?? 0) - v.y) / v.k];
  }, []);
  const zoomAt = useCallback(
    (sx: number, sy: number, factor: number) => {
      const v = viewRef.current;
      const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor));
      setView({ k, x: sx - ((sx - v.x) * k) / v.k, y: sy - ((sy - v.y) * k) / v.k });
    },
    [setView],
  );
  const fit = useCallback(
    (list: BoardItem[] = itemsRef.current, maxK = 1.1) => {
      const { w, h } = stageSize();
      const box = contentBox({ v: 1, items: list });
      if (!box) {
        setView({ x: w / 2, y: h / 2, k: 1 });
        return;
      }
      const k = Math.min(maxK, Math.max(MIN_K, Math.min((w - 200) / Math.max(box.w, 1), (h - 220) / Math.max(box.h, 1))));
      setView({ k, x: w / 2 - (box.x + box.w / 2) * k, y: h / 2 + 10 - (box.y + box.h / 2) * k });
    },
    [setView],
  );
  const centerWorld = (): [number, number] => {
    const { w, h, l, t: top } = stageSize();
    return toWorld(l + w / 2, top + h / 2);
  };

  // Startansicht: gespeicherte Ansicht oder Inhalt einpassen
  useLayoutEffect(() => {
    if (initial.view) return;
    fit(initial.items, 1);
    // nur beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Speichern: kurz nach jeder Änderung, auch mitten im Tippen (der Text eines offenen Zettels steht
  // sonst nur auf dem Bildschirm) – und sofort, wenn die Seite verdeckt oder das Whiteboard entfernt
  // wird: Tablets beenden Tabs im Hintergrund ohne Vorwarnung.
  const saving = useRef({ timer: 0, since: 0 });
  const onSaveRef = useRef(onSave);
  useLayoutEffect(() => {
    onSaveRef.current = onSave;
  });
  const saveNow = useCallback(() => {
    if (!saving.current.timer) return;
    window.clearTimeout(saving.current.timer);
    saving.current = { timer: 0, since: 0 };
    const id = editingRef.current;
    const el = id ? stageRef.current?.querySelector<HTMLElement>(`[data-edit="${id}"]`) : null;
    const doc: BoardDoc = { v: 1, items: id && el ? withText(itemsRef.current, id, el.innerText) : itemsRef.current, view: viewRef.current };
    if (onSaveRef.current) onSaveRef.current(doc);
    else if (!saveBoard(key, doc)) say(t("Speicher voll – bitte ein paar Bilder entfernen.", "Storage full – please remove a few images."));
  }, [key, say, t]);
  const saveSoon = useCallback(() => {
    const s = saving.current;
    window.clearTimeout(s.timer);
    s.since ||= performance.now();
    s.timer = window.setTimeout(saveNow, Math.min(SAVE_MS, Math.max(1, SAVE_MAX_MS - (performance.now() - s.since))));
  }, [saveNow]);
  useEffect(() => saveSoon(), [items, view, saveSoon]);
  useEffect(() => {
    const hidden = () => {
      if (document.visibilityState === "hidden") saveNow();
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", saveNow);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", saveNow);
    };
  }, [saveNow]);
  // solange das Textfeld noch da ist: Layout-Effekte räumen vor dem Entfernen auf
  useLayoutEffect(() => saveNow, [saveNow]);

  // ---------------------------------------------------------------------------
  // Bearbeiten
  // ---------------------------------------------------------------------------

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const focusEditor = (id: string, selectAll: boolean) => {
    const el = stageRef.current?.querySelector<HTMLElement>(`[data-edit="${id}"]`);
    if (!el) return;
    el.focus({ preventScroll: true });
    const r = document.createRange();
    r.selectNodeContents(el);
    if (!selectAll) r.collapse(false);
    const s = window.getSelection();
    s?.removeAllRanges();
    s?.addRange(r);
  };

  const startEdit = useCallback((id: string, selectAll = false) => {
    const n = itemsRef.current.find((i) => i.id === id);
    if (!n || !isNode(n) || n.shape === "image") return;
    editBefore.current = itemsRef.current;
    flushSync(() => {
      setSel([id]);
      setEditing(id);
    });
    focusEditor(id, selectAll);
  }, []);

  const commitText = useCallback(
    (id: string, text: string) => {
      if (editingRef.current !== id) return;
      const before = editBefore.current ?? itemsRef.current;
      editBefore.current = null;
      editingRef.current = null;
      setEditing(null);
      const next = withText(itemsRef.current, id, text);
      if (next === itemsRef.current) return;
      const prev = before.find((i) => i.id === id) as BoardNode | undefined;
      const now = next.find((i) => i.id === id) as BoardNode | undefined;
      if (!now) setSel([]);
      const changed = !prev || !now || prev.text !== now.text || prev.h !== now.h || before.length !== next.length;
      if (changed) commit(next, before);
      else setItems(next);
    },
    [commit, setItems],
  );

  const growNode = useCallback(
    (id: string, h: number) => {
      const cur = itemsRef.current.find((i) => i.id === id);
      if (!cur || !isNode(cur)) return;
      const nh = cur.shape === "text" ? Math.max(32, Math.ceil(h)) : Math.max(cur.h, Math.ceil(h));
      if (nh === cur.h) return;
      setItems(itemsRef.current.map((i) => (i.id === id ? { ...(i as BoardNode), h: nh } : i)));
    },
    [setItems],
  );

  /** Ansicht so verschieben, dass ein Knoten mit Rand sichtbar ist. */
  const reveal = useCallback(
    (n: Box) => {
      const { w, h } = stageSize();
      const v = viewRef.current;
      const m = 110;
      const x0 = n.x * v.k + v.x;
      const y0 = n.y * v.k + v.y;
      const x1 = (n.x + n.w) * v.k + v.x;
      const y1 = (n.y + n.h) * v.k + v.y;
      let dx = 0;
      let dy = 0;
      if (x1 > w - m) dx = w - m - x1;
      if (x0 + dx < m) dx = m - x0;
      if (y1 > h - m) dy = h - m - y1;
      if (y0 + dy < m + 40) dy = m + 40 - y0;
      if (dx || dy) setView({ ...v, x: v.x + dx, y: v.y + dy });
    },
    [setView],
  );

  /** Mindmap-Ast: neuer Knoten neben `pid` in Richtung dir, verbunden, sofort beschriftbar. */
  const addChild = useCallback(
    (pid: string, dir: Dir, at?: [number, number]) => {
      const list = itemsRef.current;
      const p = list.find((i) => i.id === pid);
      if (!p || !isNode(p)) return;
      const shape: Shape = p.shape === "ellipse" || p.shape === "diamond" || p.shape === "triangle" ? "pill" : p.shape === "image" || p.shape === "text" ? "note" : p.shape;
      const [cw, ch] = shape === "pill" ? [240, 84] : shape === "note" ? [180, 180] : [p.w, p.h];
      const fills: ColorId[] = ["yellow", "blue", "green", "pink", "purple", "orange"];
      const kids = list.filter((e): e is BoardEdge => isEdge(e) && e.from === pid).map((e) => list.find((i) => i.id === e.to)).filter((n): n is BoardNode => !!n && isNode(n));
      const pcx = p.x + p.w / 2;
      const pcy = p.y + p.h / 2;
      const side = (n: BoardNode): Dir => {
        const dx = n.x + n.w / 2 - pcx;
        const dy = n.y + n.h / 2 - pcy;
        const horiz = Math.abs(dx) > (p.w + n.w) / 2 - 8 || Math.abs(dx) / (p.w + n.w) >= Math.abs(dy) / (p.h + n.h);
        return horiz ? (dx > 0 ? "e" : "w") : dy > 0 ? "s" : "n";
      };
      const same = kids.filter((k) => side(k) === dir);
      let cx: number;
      let cy: number;
      if (at) [cx, cy] = at;
      else if (dir === "e" || dir === "w") {
        // in der Spalte der Geschwister, darunter
        cx = same.length ? same[same.length - 1].x + same[same.length - 1].w / 2 : dir === "e" ? p.x + p.w + 110 + cw / 2 : p.x - 110 - cw / 2;
        cy = same.length ? Math.max(...same.map((k) => k.y + k.h)) + 28 + ch / 2 : pcy;
      } else {
        cy = same.length ? same[same.length - 1].y + same[same.length - 1].h / 2 : dir === "s" ? p.y + p.h + 90 + ch / 2 : p.y - 90 - ch / 2;
        cx = same.length ? Math.max(...same.map((k) => k.x + k.w)) + 28 + cw / 2 : pcx;
      }
      const fill: ColorId = p.shape === "ellipse" ? fills[kids.length % fills.length] : p.fill === "none" ? "white" : p.fill;
      const n = makeNode(shape, cx, cy, { w: cw, h: ch, fill, size: "m", bold: shape === "pill" });
      const e = makeEdge(pid, n.id, { color: "ink" });
      editBefore.current = list;
      const next = [...list, e, n];
      setItems(next);
      reveal(n);
      flushSync(() => {
        setSel([n.id]);
        setEditing(n.id);
      });
      focusEditor(n.id, true);
    },
    [reveal, setItems],
  );

  const deleteSel = useCallback(() => {
    const ids = new Set(selRef.current);
    if (!ids.size) return;
    const next = itemsRef.current.filter((i) => !ids.has(i.id) && !(isEdge(i) && (ids.has(i.from) || ids.has(i.to))));
    commit(next);
    setSel([]);
  }, [commit]);

  const cloneItems = useCallback((src: BoardItem[], dx: number, dy: number) => {
    const map = new Map<string, string>();
    const out: BoardItem[] = [];
    for (const i of src) {
      if (isNode(i)) {
        const id = uid();
        map.set(i.id, id);
        out.push({ ...i, id, x: i.x + dx, y: i.y + dy });
      } else if (isStroke(i)) out.push({ ...i, id: uid(), pts: i.pts.map((v, k) => v + (k % 2 ? dy : dx)) });
    }
    for (const i of src) if (isEdge(i) && map.has(i.from) && map.has(i.to)) out.push({ ...i, id: uid(), from: map.get(i.from)!, to: map.get(i.to)! });
    return out;
  }, []);

  const selectedItems = useCallback(() => {
    const ids = new Set(selRef.current);
    const list = itemsRef.current;
    // Verbinder zwischen ausgewählten Knoten gehören dazu
    return list.filter((i) => ids.has(i.id) || (isEdge(i) && ids.has(i.from) && ids.has(i.to)));
  }, []);

  const duplicate = useCallback(() => {
    const src = selectedItems();
    if (!src.length) return;
    const out = cloneItems(src, 32, 32);
    commit([...itemsRef.current, ...out]);
    setSel(out.filter((i) => !isEdge(i)).map((i) => i.id));
  }, [cloneItems, commit, selectedItems]);

  const toFront = useCallback(() => {
    const ids = new Set(selRef.current);
    const list = itemsRef.current;
    commit([...list.filter((i) => !ids.has(i.id)), ...list.filter((i) => ids.has(i.id))]);
  }, [commit]);

  const patchSel = useCallback(
    (fn: (i: BoardItem) => BoardItem) => {
      const ids = new Set(selRef.current);
      commit(itemsRef.current.map((i) => (ids.has(i.id) ? fn(i) : i)));
    },
    [commit],
  );

  /** Beschriftung eines Verbinders setzen (nach ID – die Auswahl kann schon gewechselt haben) */
  const setEdgeLabel = useCallback(
    (id: string, label: string) => {
      const v = label.trim();
      const list = itemsRef.current;
      const e = list.find((i) => i.id === id);
      if (!e || !isEdge(e) || (e.label ?? "") === v) return;
      commit(list.map((i) => (i.id === id ? { ...e, label: v || undefined } : i)));
    },
    [commit],
  );

  const insertItems = useCallback(
    (list: BoardItem[], select: string[], edit?: string) => {
      commit([...itemsRef.current, ...list]);
      setSel(select);
      if (edit) {
        editBefore.current = itemsRef.current;
        flushSync(() => setEditing(edit));
        focusEditor(edit, true);
      }
    },
    [commit],
  );

  // Feynman: leere Mitte (oder das vorgegebene Thema), vier Pfade zu leeren Blasen für freie Assoziationen
  const startFeynman = useCallback(() => {
    const [cx, cy] = centerWorld();
    const st = stageRef.current?.getBoundingClientRect();
    const list = feynmanItems(roomId, cx, cy, t, !!st && st.height > st.width * 1.15, topic);
    commit([...itemsRef.current, ...list]);
    setSel([list[0].id]);
    setTool("select");
    requestAnimationFrame(() => fit([...itemsRef.current], 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commit, fit, roomId, t, topic]);

  const addImage = useCallback(
    async (file: Blob, at?: [number, number]) => {
      if (!file.type.startsWith("image/")) return;
      setBusy(true);
      const img = await shrinkImage(file);
      setBusy(false);
      if (!img) {
        say(t("Dieses Bild konnte nicht gelesen werden.", "This image could not be read."));
        return;
      }
      const [cx, cy] = at ?? centerWorld();
      const k = Math.min(1, 440 / img.w, 440 / img.h);
      const n = makeNode("image", cx, cy, { w: Math.round(img.w * k), h: Math.round(img.h * k), src: img.src, fill: "none" });
      commit([...itemsRef.current, n]);
      setSel([n.id]);
      setTool("select");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commit, say, t],
  );

  const exportPng = useCallback(async () => {
    const doc = { v: 1 as const, items: itemsRef.current };
    const box = contentBox(doc);
    if (!box) return;
    setBusy(true);
    const scale = Math.min(2, 4096 / Math.max(box.w + 160, box.h + 160));
    const cv = await renderBoard(doc, Math.round((box.w + 160) * scale), Math.round((box.h + 160) * scale), { pad: 80 * scale, maxScale: scale });
    setBusy(false);
    if (!cv) return;
    cv.toBlob((b) => {
      if (!b) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = `Whiteboard-${letter}-${title.replace(/[^\p{L}\p{N}]+/gu, "-")}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, "image/png");
  }, [letter, title]);

  const close = useCallback(() => {
    const active = document.activeElement as HTMLElement | null;
    if (active?.isContentEditable) active.blur();
    const doc: BoardDoc = { v: 1, items: itemsRef.current, view: viewRef.current };
    window.clearTimeout(saving.current.timer);
    saving.current.timer = 0;
    if (!onSaveRef.current) saveBoard(key, doc);
    onClose(doc);
  }, [onClose, key]);
  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = { fertig: close, sichern: saveNow };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, close, saveNow]);

  // ---------------------------------------------------------------------------
  // Zeiger
  // ---------------------------------------------------------------------------

  const eraseAt = (wx: number, wy: number, d: Extract<Drag, { kind: "erase" }>) => {
    const r = 10 / viewRef.current.k;
    const hit = itemsRef.current.filter((i) => isStroke(i) && !d.removed.has(i.id) && nearStroke(i, wx, wy, r));
    if (!hit.length) return;
    hit.forEach((h) => d.removed.add(h.id));
    setItems(itemsRef.current.filter((i) => !d.removed.has(i.id)));
  };

  const nodeAt = (cx: number, cy: number, not?: string) => {
    for (const el of document.elementsFromPoint(cx, cy)) {
      const id = (el as HTMLElement).closest<HTMLElement>("[data-node]")?.dataset.node;
      if (id && id !== not) return id;
    }
    return null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const catcher = pasteRef.current;
    if (e.button === 2 && catcher && stageRef.current) {
      // kein mousedown: sonst nimmt der Browser dem Feld den Fokus gleich wieder
      e.preventDefault();
      const s = stageRef.current.getBoundingClientRect();
      catcher.style.left = `${e.clientX - s.left - 12}px`;
      catcher.style.top = `${e.clientY - s.top - 12}px`;
      catcher.style.pointerEvents = "auto";
      catcher.focus({ preventScroll: true });
      pasteAt.current = toWorld(e.clientX, e.clientY);
      return;
    }
    if (catcher && document.activeElement === catcher) catcher.blur();
    begin(e);
    setDragKind(drag.current?.kind ?? null);
  };

  const begin = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-edit]")) return;
    const stage = stageRef.current;
    if (!stage) return;
    stage.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    const active = document.activeElement as HTMLElement | null;
    if (active?.isContentEditable) active.blur();
    if (pointers.current.size === 2) {
      // zweiter Finger: Zoomen und Verschieben
      const d = drag.current;
      if (d?.kind === "move" && d.moved) commit(itemsRef.current, d.before);
      setDraft(null);
      setMarquee(null);
      setLink(null);
      setCreateBox(null);
      const [a, b] = [...pointers.current.values()];
      drag.current = { kind: "pinch", d0: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, v: viewRef.current };
      return;
    }
    if (pointers.current.size > 2) return;
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    const handle = target.closest<HTMLElement>("[data-handle]")?.dataset.handle as Handle | undefined;
    const plus = target.closest<HTMLElement>("[data-plus]")?.dataset.plus as Dir | undefined;
    const nodeId = target.closest<HTMLElement>("[data-node]")?.dataset.node ?? null;
    const id = nodeId ?? target.closest<HTMLElement>("[data-edge]")?.dataset.edge ?? target.closest<HTMLElement>("[data-stroke]")?.dataset.stroke ?? null;
    const v = viewRef.current;
    const pan = tool === "hand" || space || e.button === 1 || (e.pointerType === "touch" && tool === "select" && !id && !handle && !plus);
    if (pan) {
      drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y };
      return;
    }
    if (tool === "pen" || tool === "marker") {
      drag.current = { kind: "draw", pts: [wx, wy] };
      setDraft([wx, wy]);
      return;
    }
    if (tool === "eraser") {
      const d: Drag = { kind: "erase", before: itemsRef.current, removed: new Set() };
      drag.current = d;
      eraseAt(wx, wy, d);
      return;
    }
    if (tool === "note" || tool === "text" || tool === "shape") {
      drag.current = { kind: "create", shape: tool === "shape" ? shapeKind : tool, wx, wy, sx: e.clientX, sy: e.clientY, moved: false };
      return;
    }
    if (tool === "connect") {
      if (nodeId) {
        drag.current = { kind: "link", from: nodeId, dir: null, sx: e.clientX, sy: e.clientY, moved: false };
        setLink({ from: nodeId, x: wx, y: wy, over: null });
      } else drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y };
      return;
    }
    // Auswahlwerkzeug
    if (handle && selRef.current.length === 1) {
      const n = itemsRef.current.find((i) => i.id === selRef.current[0]);
      if (n && isNode(n)) drag.current = { kind: "resize", handle, id: n.id, box: { x: n.x, y: n.y, w: n.w, h: n.h }, before: itemsRef.current, sx: e.clientX, sy: e.clientY, ratio: n.w / n.h };
      return;
    }
    if (plus && selRef.current.length === 1) {
      drag.current = { kind: "link", from: selRef.current[0], dir: plus, sx: e.clientX, sy: e.clientY, moved: false };
      return;
    }
    if (id) {
      const shift = e.shiftKey || e.metaKey || e.ctrlKey;
      let next = selRef.current;
      if (shift) next = next.includes(id) ? next.filter((x) => x !== id) : [...next, id];
      else if (!next.includes(id)) next = [id];
      setSel(next);
      const list = itemsRef.current;
      const movable = list.filter((i) => next.includes(i.id) && !isEdge(i));
      const orig = new Map<string, { x: number; y: number } | number[]>();
      movable.forEach((i) => orig.set(i.id, isNode(i) ? { x: i.x, y: i.y } : [...(i as BoardStroke).pts]));
      drag.current = { kind: "move", sx: e.clientX, sy: e.clientY, ids: movable.map((i) => i.id), orig, before: list, moved: false, hit: id, shift };
      return;
    }
    if (!e.shiftKey) setSel([]);
    drag.current = { kind: "marquee", sx: e.clientX, sy: e.clientY, base: e.shiftKey ? selRef.current : [] };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointers.current.get(e.pointerId);
    if (p) {
      p.x = e.clientX;
      p.y = e.clientY;
    }
    const d = drag.current;
    if (!d) return;
    const v = viewRef.current;
    if (d.kind === "pinch") {
      const pts = [...pointers.current.values()];
      if (pts.length < 2) return;
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      const s = stageSize();
      const k = Math.min(MAX_K, Math.max(MIN_K, (d.v.k * dist) / Math.max(1, d.d0)));
      const ax = d.cx - s.l;
      const ay = d.cy - s.t;
      setView({ k, x: cx - s.l - ((ax - d.v.x) * k) / d.v.k, y: cy - s.t - ((ay - d.v.y) * k) / d.v.k });
      return;
    }
    if (d.kind === "pan") {
      setView({ ...v, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy });
      return;
    }
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    switch (d.kind) {
      case "move": {
        if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 3) return;
        d.moved = true;
        const dx = (e.clientX - d.sx) / v.k;
        const dy = (e.clientY - d.sy) / v.k;
        setItems(
          itemsRef.current.map((i) => {
            const o = d.orig.get(i.id);
            if (!o) return i;
            if (isNode(i)) {
              const q = o as { x: number; y: number };
              return { ...i, x: Math.round(q.x + dx), y: Math.round(q.y + dy) };
            }
            return { ...(i as BoardStroke), pts: (o as number[]).map((val, k) => val + (k % 2 ? dy : dx)) };
          }),
        );
        return;
      }
      case "marquee": {
        const [x0, y0] = toWorld(d.sx, d.sy);
        const box = { x: Math.min(x0, wx), y: Math.min(y0, wy), w: Math.abs(wx - x0), h: Math.abs(wy - y0) };
        setMarquee(box);
        const map = new Map(itemsRef.current.map((i) => [i.id, i]));
        const hits = itemsRef.current.filter((i) => !isEdge(i)).filter((i) => {
          const b = boxOf(i, map);
          return b && intersects(b, box);
        });
        setSel([...new Set([...d.base, ...hits.map((i) => i.id)])]);
        return;
      }
      case "resize": {
        const dx = (e.clientX - d.sx) / v.k;
        const dy = (e.clientY - d.sy) / v.k;
        let { x, y, w, h } = d.box;
        const n = itemsRef.current.find((i) => i.id === d.id) as BoardNode | undefined;
        if (!n) return;
        if (d.handle.includes("e")) w = d.box.w + dx;
        if (d.handle.includes("w")) {
          w = d.box.w - dx;
          x = d.box.x + dx;
        }
        if (d.handle.includes("s")) h = d.box.h + dy;
        if (d.handle.includes("n")) {
          h = d.box.h - dy;
          y = d.box.y + dy;
        }
        const keep = n.shape === "image" || e.shiftKey;
        if (keep && d.handle.length === 2) {
          h = w / d.ratio;
          if (d.handle.includes("n")) y = d.box.y + d.box.h - h;
        }
        const minW = n.shape === "text" ? 60 : 40;
        if (w < minW) {
          if (d.handle.includes("w")) x -= minW - w;
          w = minW;
        }
        if (h < 30 && n.shape !== "text") {
          if (d.handle.includes("n")) y -= 30 - h;
          h = 30;
        }
        setItems(itemsRef.current.map((i) => (i.id === d.id ? { ...(i as BoardNode), x: Math.round(x), y: Math.round(y), w: Math.round(w), h: n.shape === "text" ? n.h : Math.round(h) } : i)));
        return;
      }
      case "draw": {
        const lx = d.pts[d.pts.length - 2];
        const ly = d.pts[d.pts.length - 1];
        if (Math.hypot(wx - lx, wy - ly) < 1.2 / v.k) return;
        d.pts.push(wx, wy);
        setDraft([...d.pts]);
        return;
      }
      case "erase":
        eraseAt(wx, wy, d);
        return;
      case "create": {
        if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
        d.moved = true;
        if (d.shape === "note") return;
        setCreateBox({ x: Math.min(d.wx, wx), y: Math.min(d.wy, wy), w: Math.abs(wx - d.wx), h: Math.abs(wy - d.wy) });
        return;
      }
      case "link": {
        if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
        d.moved = true;
        setLink({ from: d.from, x: wx, y: wy, over: nodeAt(e.clientX, e.clientY, d.from) });
        return;
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    if (d?.kind === "pinch") {
      if (pointers.current.size === 0) {
        drag.current = null;
        setDragKind(null);
      }
      return;
    }
    drag.current = null;
    setDragKind(null);
    if (!d) return;
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    let click = false;
    let tapId: string | null = null;
    switch (d.kind) {
      case "pan":
        click = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4;
        if (click && e.pointerType === "touch") setSel([]);
        break;
      case "move":
        if (d.moved) commit(itemsRef.current, d.before);
        else {
          click = true;
          tapId = d.hit;
          if (!d.shift && d.hit) setSel([d.hit]);
        }
        break;
      case "marquee":
        click = !marquee || (marquee.w * viewRef.current.k < 4 && marquee.h * viewRef.current.k < 4);
        setMarquee(null);
        break;
      case "resize":
        commit(itemsRef.current, d.before);
        break;
      case "draw": {
        setDraft(null);
        const pts = simplify(d.pts, 0.6 / viewRef.current.k);
        const s: BoardStroke = { id: uid(), kind: "stroke", pts, color: penColor, width: tool === "marker" ? penWidth * 4 : penWidth, marker: tool === "marker" || undefined };
        commit([...itemsRef.current, s]);
        break;
      }
      case "erase":
        if (d.removed.size) commit(itemsRef.current, d.before);
        break;
      case "create": {
        setCreateBox(null);
        let n: BoardNode;
        if (d.moved && d.shape !== "note") {
          const x = Math.min(d.wx, wx);
          const y = Math.min(d.wy, wy);
          const w = Math.max(40, Math.abs(wx - d.wx));
          const h = d.shape === "text" ? 48 : Math.max(30, Math.abs(wy - d.wy));
          n = makeNode(d.shape, x + w / 2, y + h / 2, { w, h });
        } else n = makeNode(d.shape, d.wx, d.wy);
        if (d.shape === "note") n.fill = noteFill;
        setTool("select");
        insertItems([n], [n.id], n.id);
        break;
      }
      case "link": {
        setLink(null);
        const over = d.moved ? nodeAt(e.clientX, e.clientY, d.from) : null;
        if (over) {
          const exists = itemsRef.current.some((i) => isEdge(i) && ((i.from === d.from && i.to === over) || (i.from === over && i.to === d.from)));
          if (!exists) commit([...itemsRef.current, makeEdge(d.from, over, { arrow: tool === "connect" })]);
          setSel([over]);
        } else if (d.moved) {
          const p = itemsRef.current.find((i) => i.id === d.from);
          if (p && isNode(p)) {
            const dx = wx - (p.x + p.w / 2);
            const dy = wy - (p.y + p.h / 2);
            const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "e" : "w") : dy > 0 ? "s" : "n";
            addChild(d.from, dir, [wx, wy]);
          }
        } else if (d.dir) addChild(d.from, d.dir);
        if (tool === "connect") setTool("select");
        break;
      }
    }
    if (!click) return;
    // Doppelklick / Doppeltipp
    const now = performance.now();
    const lt = lastTap.current;
    if (lt && now - lt.t < 340 && Math.hypot(lt.x - e.clientX, lt.y - e.clientY) < 10 && lt.id === tapId) {
      lastTap.current = null;
      const n = tapId ? itemsRef.current.find((i) => i.id === tapId) : null;
      if (n && isNode(n)) startEdit(n.id, false);
      else if (n && isEdge(n)) setLabelAsk((k) => k + 1);
      else if (!tapId && tool === "select") {
        const note = makeNode("note", wx, wy, { fill: noteFill });
        insertItems([note], [note.id], note.id);
      }
      return;
    }
    lastTap.current = { t: now, x: e.clientX, y: e.clientY, id: tapId };
  };

  // Rad: verschieben, mit Strg/⌘ (Trackpad-Pinch) zoomen; Safari-Gesten
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0105));
        zoomAt(e.clientX - r.left, e.clientY - r.top, f);
      } else {
        const v = viewRef.current;
        const m = e.deltaMode === 1 ? 24 : 1;
        setView({ ...v, x: v.x - e.deltaX * m, y: v.y - e.deltaY * m });
      }
    };
    let g0 = 1;
    const onGS = (e: Event) => {
      e.preventDefault();
      g0 = 1;
    };
    const onGC = (e: Event) => {
      e.preventDefault();
      const ge = e as Event & { scale: number; clientX: number; clientY: number };
      const r = el.getBoundingClientRect();
      zoomAt(ge.clientX - r.left, ge.clientY - r.top, ge.scale / g0);
      g0 = ge.scale;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGS);
    el.addEventListener("gesturechange", onGC);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGS);
      el.removeEventListener("gesturechange", onGC);
    };
  }, [setView, zoomAt]);

  // Einfügen (Bilder, Text, kopierte Elemente)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const aktiv = document.activeElement as HTMLElement | null;
      if (aktiv?.isContentEditable) return;
      // Einfügen in ein Eingabefeld daneben (Projektmodus: das Ergebnis) gehört nicht aufs Board
      if ((aktiv?.tagName === "TEXTAREA" || aktiv?.tagName === "INPUT") && aktiv !== pasteRef.current) return;
      const viaMenu = e.target === pasteRef.current;
      const at = viaMenu ? (pasteAt.current ?? undefined) : undefined;
      if (viaMenu) pasteRef.current?.blur();
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (file) {
        e.preventDefault();
        void addImage(file, at);
        return;
      }
      const text = e.clipboardData?.getData("text/plain")?.trim();
      if (text && !clipboard.current.length) {
        e.preventDefault();
        const [cx, cy] = at ?? centerWorld();
        const n = makeNode("note", cx, cy, { fill: noteFill, text: text.slice(0, 600) });
        insertItems([n], [n.id]);
        return;
      }
      if (clipboard.current.length) {
        e.preventDefault();
        const out = cloneItems(clipboard.current, 40, 40);
        clipboard.current = out;
        commit([...itemsRef.current, ...out]);
        setSel(out.filter((i) => !isEdge(i)).map((i) => i.id));
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addImage, cloneItems, commit, insertItems, noteFill]);

  // Tastatur
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.isContentEditable || el?.tagName === "INPUT" || el?.tagName === "TEXTAREA") return;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (e.key === " " && !e.repeat) {
        setSpace(true);
        e.preventDefault();
        return;
      }
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && k === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && k === "a") {
        e.preventDefault();
        setSel(itemsRef.current.filter((i) => !isEdge(i)).map((i) => i.id));
        return;
      }
      if (mod && k === "d") {
        e.preventDefault();
        duplicate();
        return;
      }
      if (mod && k === "c") {
        clipboard.current = selectedItems();
        return;
      }
      if (mod && k === "x") {
        clipboard.current = selectedItems();
        deleteSel();
        return;
      }
      if (mod && (k === "=" || k === "+")) {
        e.preventDefault();
        const s = stageSize();
        zoomAt(s.w / 2, s.h / 2, 1.25);
        return;
      }
      if (mod && k === "-") {
        e.preventDefault();
        const s = stageSize();
        zoomAt(s.w / 2, s.h / 2, 0.8);
        return;
      }
      if (mod && k === "0") {
        e.preventDefault();
        const s = stageSize();
        zoomAt(s.w / 2, s.h / 2, 1 / viewRef.current.k);
        return;
      }
      if (mod) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (help) setHelp(false);
        else if (confirmClear) setConfirmClear(false);
        else if (tool !== "select") setTool("select");
        else if (selRef.current.length) setSel([]);
        else if (!eingebettet) close();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSel();
        return;
      }
      if (e.key === "Enter" && selRef.current.length === 1) {
        e.preventDefault();
        startEdit(selRef.current[0], false);
        return;
      }
      if (e.key === "Tab" && selRef.current.length === 1) {
        e.preventDefault();
        addChild(selRef.current[0], e.shiftKey ? "s" : "e");
        return;
      }
      if (e.key.startsWith("Arrow") && selRef.current.length) {
        e.preventDefault();
        const st = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -st : e.key === "ArrowRight" ? st : 0;
        const dy = e.key === "ArrowUp" ? -st : e.key === "ArrowDown" ? st : 0;
        patchSel((i) => (isNode(i) ? { ...i, x: i.x + dx, y: i.y + dy } : isStroke(i) ? { ...i, pts: i.pts.map((v, j) => v + (j % 2 ? dy : dx)) } : i));
        return;
      }
      const tools: Record<string, Tool> = { v: "select", h: "hand", n: "note", t: "text", s: "shape", r: "shape", o: "shape", c: "connect", l: "connect", p: "pen", m: "marker", e: "eraser" };
      if (tools[k]) {
        e.preventDefault();
        if (k === "r") setShapeKind("rect");
        if (k === "o") setShapeKind("ellipse");
        setTool(tools[k]);
        return;
      }
      if (k === "1" && e.shiftKey) fit();
      if (e.key === "?") setHelp((h) => !h);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === " ") setSpace(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onUp);
    };
  }, [addChild, close, confirmClear, eingebettet, deleteSel, duplicate, fit, help, patchSel, redo, selectedItems, startEdit, tool, undo, zoomAt]);

  // ---------------------------------------------------------------------------
  // Darstellung
  // ---------------------------------------------------------------------------

  const nodes = items.filter(isNode);
  const edges = items.filter(isEdge);
  const strokes = items.filter(isStroke);
  const selSet = useMemo(() => new Set(sel), [sel]);
  const selItems = items.filter((i) => selSet.has(i.id));
  const selBox = unionBox(selItems.map((i) => boxOf(i, byId)));
  const single = selItems.length === 1 && isNode(selItems[0]) ? (selItems[0] as BoardNode) : null;
  const scr = (x: number, y: number) => [x * view.k + view.x, y * view.k + view.y] as const;
  const dragging = !!dragKind && dragKind !== "pan";
  const empty = items.length === 0;
  const mod = isMac() ? "⌘" : "Strg";
  const cursor = space || tool === "hand" ? "grab" : tool === "pen" || tool === "marker" ? "crosshair" : tool === "eraser" ? "cell" : tool === "note" || tool === "text" || tool === "shape" ? "crosshair" : "default";
  const linkFrom = link ? (byId.get(link.from) as BoardNode | undefined) : undefined;
  const grid = 24 * view.k * (view.k < 0.4 ? 4 : view.k < 0.8 ? 2 : 1);

  return (
    <div
      role={eingebettet ? "region" : "dialog"}
      aria-modal={eingebettet ? undefined : true}
      aria-label={fillRoom(t("Whiteboard – Raum {letter}", "Whiteboard – room {letter}"), { letter })}
      className={`${eingebettet ? "absolute inset-0" : "fixed inset-0 z-[130]"} select-none bg-[#F7F3EE] text-[#1C120C] transition-[opacity,transform] duration-300 ease-out ${shown ? "scale-100 opacity-100" : "scale-[0.985] opacity-0"}`}
      onDragOver={(e) => {
        if ([...e.dataTransfer.items].some((i) => i.kind === "file")) e.preventDefault();
      }}
      onDrop={(e) => {
        const f = [...e.dataTransfer.files].find((x) => x.type.startsWith("image/"));
        if (!f) return;
        e.preventDefault();
        void addImage(f, toWorld(e.clientX, e.clientY));
      }}
    >
      {/* Fläche */}
      <div
        ref={stageRef}
        className="absolute inset-0 touch-none overflow-hidden outline-none supports-[overflow:clip]:overflow-clip"
        style={{
          cursor: dragKind === "pan" ? "grabbing" : cursor,
          backgroundImage: "radial-gradient(circle, rgba(28,18,12,0.17) 1.1px, transparent 1.4px)",
          backgroundSize: `${grid}px ${grid}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(e) => {
          // nur über dem Einfüge-Feld das Menü des Browsers zeigen (mit „Einfügen“)
          if (e.target !== pasteRef.current) e.preventDefault();
        }}
      >
        <textarea
          ref={pasteRef}
          aria-hidden="true"
          tabIndex={-1}
          className="pointer-events-none absolute z-10 h-6 w-6 resize-none opacity-0"
          style={{ left: -100, top: -100 }}
          onInput={(e) => (e.currentTarget.value = "")}
          onKeyDown={(e) => {
            if (!((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "v")) e.currentTarget.blur();
          }}
          onBlur={(e) => {
            e.currentTarget.style.pointerEvents = "none";
            e.currentTarget.style.left = "-100px";
          }}
        />
        <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          {/* Verbinder */}
          <svg className="absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden="true">
            <defs>
              {INK_IDS.map((c) => (
                <marker key={c} id={`wb-arrow-${c}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" fill={INKS[c].c} />
                </marker>
              ))}
            </defs>
            {edges.map((e) => {
              const a = byId.get(e.from);
              const b = byId.get(e.to);
              if (!a || !b || !isNode(a) || !isNode(b)) return null;
              const d = edgeD(a, b, e.curve);
              const on = selSet.has(e.id);
              return (
                <g key={e.id}>
                  {on && <path d={d} fill="none" stroke={ORANGE} strokeOpacity={0.35} strokeWidth={10} strokeLinecap="round" />}
                  <path d={d} fill="none" stroke={INKS[e.color].c} strokeWidth={2.5} strokeLinecap="round" strokeDasharray={e.dashed ? "10 8" : undefined} markerEnd={e.arrow ? `url(#wb-arrow-${e.color})` : undefined} />
                  <path data-edge={e.id} d={d} fill="none" stroke="transparent" strokeWidth={Math.max(16, 16 / view.k)} style={{ pointerEvents: tool === "select" ? "stroke" : "none", cursor: "pointer" }} />
                </g>
              );
            })}
            {link && linkFrom && (
              <path
                d={(() => {
                  const target = link.over ? (byId.get(link.over) as BoardNode | undefined) : undefined;
                  if (target) return edgeD(linkFrom, target, "curve");
                  const ghost = { ...linkFrom, id: "ghost", x: link.x - 1, y: link.y - 1, w: 2, h: 2, shape: "rect" as const };
                  return edgeD(linkFrom, ghost, "curve");
                })()}
                fill="none"
                stroke={ORANGE}
                strokeWidth={2.5 / Math.max(view.k, 0.5)}
                strokeDasharray="8 6"
              />
            )}
          </svg>

          {/* Beschriftungen der Verbinder */}
          {edges.map((e) => {
            if (!e.label?.trim()) return null;
            const a = byId.get(e.from);
            const b = byId.get(e.to);
            if (!a || !b || !isNode(a) || !isNode(b)) return null;
            const [mx, my] = edgeMid(a, b, e.curve);
            return (
              <div
                key={`l-${e.id}`}
                data-edge={e.id}
                className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-[2px] border-[1.5px] bg-white px-2 py-[3px] text-[15px] font-semibold leading-[18px] text-[#1C120C] ${selSet.has(e.id) ? "outline outline-2 outline-[#F26A21]" : ""}`}
                style={{ left: mx, top: my, borderColor: INKS[e.color].c, pointerEvents: tool === "select" ? "auto" : "none", cursor: "pointer" }}
              >
                {e.label.trim()}
              </div>
            );
          })}

          {/* Knoten */}
          {nodes.map((n) => (
            <NodeView key={n.id} n={n} editing={editing === n.id} linkOver={link?.over === n.id} tool={tool} spell={!onSave} onCommit={commitText} onGrow={growNode} onType={saveSoon} onTab={(id, text) => {
              commitText(id, text);
              addChild(id, "e");
            }} />
          ))}

          {/* Stift */}
          <svg className="absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden="true">
            {strokes.map((s) => {
              const d = strokeD(s.pts);
              return (
                <g key={s.id}>
                  {selSet.has(s.id) && <path d={d} fill="none" stroke={ORANGE} strokeOpacity={0.3} strokeWidth={s.width + 10} strokeLinecap="round" strokeLinejoin="round" />}
                  <path d={d} fill="none" stroke={INKS[s.color].c} strokeOpacity={s.marker ? 0.35 : 1} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" />
                  <path data-stroke={s.id} d={d} fill="none" stroke="transparent" strokeWidth={Math.max(s.width + 10, 14 / view.k)} strokeLinecap="round" style={{ pointerEvents: tool === "select" ? "stroke" : "none" }} />
                </g>
              );
            })}
            {draft && <path d={strokeD(draft)} fill="none" stroke={INKS[penColor].c} strokeOpacity={tool === "marker" ? 0.35 : 1} strokeWidth={tool === "marker" ? penWidth * 4 : penWidth} strokeLinecap="round" strokeLinejoin="round" />}
          </svg>

          {createBox && (
            <div className="pointer-events-none absolute rounded-md border-2 border-dashed border-[#F26A21] bg-[#F26A21]/5" style={{ left: createBox.x, top: createBox.y, width: createBox.w, height: createBox.h }} />
          )}
        </div>

        {/* Auswahl (in Bildschirmpixeln, damit Griffe bei jedem Zoom gleich groß bleiben) */}
        {selBox && !editing && (
          <>
            {selItems
              .filter((i) => !isEdge(i))
              .map((i) => {
                const b = boxOf(i, byId)!;
                const [x, y] = scr(b.x, b.y);
                return <div key={i.id} className="pointer-events-none absolute rounded-[3px] ring-2 ring-[#F26A21]" style={{ left: x - 3, top: y - 3, width: b.w * view.k + 6, height: b.h * view.k + 6 }} />;
              })}
            {selItems.length > 1 &&
              (() => {
                const [x, y] = scr(selBox.x, selBox.y);
                return <div className="pointer-events-none absolute rounded-md border border-dashed border-[#F26A21]/70" style={{ left: x - 8, top: y - 8, width: selBox.w * view.k + 16, height: selBox.h * view.k + 16 }} />;
              })()}
            {single && tool === "select" && !dragging && (
              <>
                {(single.shape === "text" ? (["e", "w"] as Handle[]) : (["nw", "ne", "sw", "se"] as Handle[])).map((h) => {
                  const hx = h.includes("w") ? single.x : single.x + single.w;
                  const hy = h.length === 1 ? single.y + single.h / 2 : h.includes("n") ? single.y : single.y + single.h;
                  const [x, y] = scr(hx, hy);
                  return (
                    <div
                      key={h}
                      data-handle={h}
                      className="absolute z-[2] h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-[4px] border-2 border-[#F26A21] bg-white shadow-sm"
                      style={{ left: x + (h.includes("w") ? -3 : 3), top: y + (h.length === 1 ? 0 : h.includes("n") ? -3 : 3), cursor: h === "nw" || h === "se" ? "nwse-resize" : h === "ne" || h === "sw" ? "nesw-resize" : "ew-resize" }}
                    />
                  );
                })}
                {single.shape !== "image" &&
                  (["n", "e", "s", "w"] as Dir[]).map((d) => {
                    const cx = d === "e" ? single.x + single.w : d === "w" ? single.x : single.x + single.w / 2;
                    const cy = d === "s" ? single.y + single.h : d === "n" ? single.y : single.y + single.h / 2;
                    const [x, y] = scr(cx, cy);
                    const off = 30;
                    return (
                      <button
                        key={d}
                        type="button"
                        data-plus={d}
                        title={t("Ast hinzufügen (ziehen: verbinden)", "Add branch (drag: connect)")}
                        aria-label={t("Ast hinzufügen", "Add branch")}
                        className="group absolute z-[2] flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[2px] bg-white text-[#F26A21] shadow-[0_2px_8px_rgba(60,30,15,0.2)] ring-1 ring-[#F26A21]/40 transition hover:scale-110 hover:bg-[#F26A21] hover:text-white"
                        style={{ left: x + (d === "e" ? off : d === "w" ? -off : 0), top: y + (d === "s" ? off : d === "n" ? -off : 0) }}
                      >
                        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                          <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                        </svg>
                      </button>
                    );
                  })}
              </>
            )}
          </>
        )}
        {marquee &&
          (() => {
            const [x, y] = scr(marquee.x, marquee.y);
            return <div className="pointer-events-none absolute rounded-sm border border-[#F26A21] bg-[#F26A21]/8" style={{ left: x, top: y, width: marquee.w * view.k, height: marquee.h * view.k }} />;
          })()}
      </div>

      {/* Kontextleiste über der Auswahl */}
      {selBox && !editing && !dragging && tool === "select" && (
        <ContextBar
          key={sel.join(",")}
          lift={single && single.shape !== "image" ? 34 : 0}
          items={selItems}
          box={selBox}
          view={view}
          t={t}
          onFill={(f) => patchSel((i) => (isNode(i) && i.shape !== "image" && i.shape !== "text" ? { ...i, fill: f } : i))}
          onShape={(s) => patchSel((i) => (isNode(i) && i.shape !== "image" && i.shape !== "note" && i.shape !== "text" ? { ...i, shape: s } : i))}
          onSize={(s) => patchSel((i) => (isNode(i) ? { ...i, size: s } : i))}
          onBold={() => {
            const on = !selItems.every((i) => isNode(i) && i.bold);
            patchSel((i) => (isNode(i) ? { ...i, bold: on } : i));
          }}
          onInk={(c) => patchSel((i) => (isEdge(i) || isStroke(i) ? { ...i, color: c } : i))}
          onEdge={(p) => patchSel((i) => (isEdge(i) ? { ...i, ...p } : i))}
          focusLabel={labelAsk}
          onLabel={setEdgeLabel}
          onDuplicate={duplicate}
          onFront={toFront}
          onDelete={deleteSel}
          onEdit={() => single && startEdit(single.id, false)}
        />
      )}

      {/* Kopfzeile */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-3 p-4 max-md:gap-2 max-md:p-2">
        <div className="pointer-events-auto flex min-w-0 items-center gap-3 rounded-2xl bg-white/95 py-2 pl-2 pr-4 max-md:gap-2 max-md:pr-2 ring-1 ring-[#1C120C]/8">
          {!eingebettet && <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F26A21] text-lg font-bold text-white">{letter}</span>}
          <div className={`min-w-0 ${eingebettet && !status ? "hidden" : ""}`}>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80">
              <span className={status ? (eingebettet ? "hidden" : "max-md:hidden") : undefined}>{kicker ?? "Whiteboard"}</span>
              {status && (
                <span role="status" className={`normal-case tracking-normal md:ml-2 ${status.problem ? "text-[#A3360F]" : "font-medium text-[#1C120C]/55"}`}>
                  {status.text}
                </span>
              )}
            </p>
            {!eingebettet && <p className="max-w-[16rem] truncate text-[0.98rem] font-semibold leading-tight max-md:max-w-[9rem]">{title}</p>}
          </div>
          <div className={`flex items-center gap-0.5 ${eingebettet && !status ? "" : "ml-2 border-l border-[#1C120C]/10 pl-2 max-md:ml-0 max-md:pl-1"}`}>
            <IconButton label={`${t("Rückgängig", "Undo")} (${mod}+Z)`} onClick={undo} disabled={!hist.u}>
              <Icon d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
            </IconButton>
            <IconButton label={`${t("Wiederholen", "Redo")} (${mod}+⇧+Z)`} onClick={redo} disabled={!hist.r}>
              <Icon d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
            </IconButton>
          </div>
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-2xl bg-white/95 p-1.5 ring-1 ring-[#1C120C]/8">
            <TextButton onClick={startFeynman}>
              <Icon d="M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM9.8 11 5.5 7.5M14.2 11l4.3-3.5M9.8 13l-4.3 3.5M14.2 13l4.3 3.5M3.5 6.5h3M17.5 6.5h3M3.5 17.5h3M17.5 17.5h3" />
              Feynman
            </TextButton>
            <TextButton onClick={exportPng} disabled={empty}>
              <Icon d="M12 4v11M7 10l5 5 5-5M5 20h14" />
              <span className="max-md:hidden">{t("Als Bild", "As image")}</span>
            </TextButton>
            <IconButton label={t("Board leeren", "Clear board")} onClick={() => setConfirmClear(true)} disabled={empty}>
              <Icon d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
            </IconButton>
          </div>
          {!eingebettet && (
            <button type="button" onClick={close} className="rounded-2xl bg-[#1C120C] px-5 py-3 text-[0.92rem] font-semibold text-white transition hover:bg-[#3a2a20] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21]">
              {t("Fertig", "Done")}
            </button>
          )}
        </div>
      </div>

      {/* Aufgabenstellung */}
      <div className="pointer-events-none absolute right-4 top-[5.25rem] z-[3] flex justify-end flat:right-2 flat:top-[4.75rem] stack:max-md:left-2 stack:max-md:right-2 stack:max-md:top-[7.75rem]">
        {brief ? brief(items) : eingebettet ? null : <WhiteboardTask />}
      </div>

      {/* Werkzeuge – auf dem Handy unter der Kopfzeile, bei wenig Höhe zweispaltig */}
      <div className="absolute left-4 top-1/2 flex -translate-y-1/2 items-start gap-2 flat:left-2 flat:top-[4.75rem] flat:translate-y-0 stack:max-md:left-2 stack:max-md:top-[7.75rem] stack:max-md:translate-y-0">
        <div role="toolbar" aria-orientation="vertical" aria-label={t("Werkzeuge", "Tools")} className={WERKZEUGE}>
          <ToolButton on={tool === "select"} label={`${t("Auswählen", "Select")} (V)`} onClick={() => setTool("select")}>
            <Icon d="M5.5 3.5 18 11l-5.6 1.4L9.4 18z" />
          </ToolButton>
          <ToolButton on={tool === "hand"} label={`${t("Verschieben", "Pan")} (H · ${t("Leertaste", "Space")})`} onClick={() => setTool("hand")}>
            <Icon d="M8 13V6a1.5 1.5 0 0 1 3 0v5.5M11 5.5a1.5 1.5 0 0 1 3 0v6M14 7a1.5 1.5 0 0 1 3 0v6.5c0 3.9-2.6 7-6.4 7-2.6 0-4.2-1.3-5.4-3.3l-1.6-3a1.5 1.5 0 0 1 2.6-1.5L8 15" />
          </ToolButton>
          <Sep />
          <ToolButton on={tool === "note"} label={`${t("Notizzettel", "Sticky note")} (N)`} onClick={() => setTool("note")}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path d="M5 4.5h14v10l-5 5H5z" fill={FILLS[noteFill].bg} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M14 19.5v-5h5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </ToolButton>
          <ToolButton on={tool === "text"} label={`${t("Text", "Text")} (T)`} onClick={() => setTool("text")}>
            <Icon d="M5 7V5h14v2M12 5v14M9 19h6" />
          </ToolButton>
          <ToolButton on={tool === "shape"} label={`${t("Formen", "Shapes")} (S)`} onClick={() => setTool("shape")}>
            <ShapeIcon s={shapeKind} />
          </ToolButton>
          <ToolButton on={tool === "connect"} label={`${t("Verbinder", "Connector")} (C)`} onClick={() => setTool("connect")}>
            <Icon d="M6.5 17.5c0-6 11-5 11-11M14.5 5.8 17.5 6.5l-.5 3M4.5 17.5a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z" />
          </ToolButton>
          <Sep />
          <ToolButton on={tool === "pen"} label={`${t("Stift", "Pen")} (P)`} onClick={() => setTool("pen")}>
            <Icon d="m4.5 19.5 1-4L16 5l3 3L8.5 18.5zM14 7l3 3" />
          </ToolButton>
          <ToolButton on={tool === "marker"} label={`${t("Textmarker", "Highlighter")} (M)`} onClick={() => setTool("marker")}>
            <Icon d="m9 15-4 4h5l2-2M8.5 13.5l7-9 4.5 3.5-7 9zM4 21h16" />
          </ToolButton>
          <ToolButton on={tool === "eraser"} label={`${t("Radierer", "Eraser")} (E)`} onClick={() => setTool("eraser")}>
            <Icon d="m4 15.5 8.5-9.5 6.5 6-7 7.5H8zM9.5 19.5H20" />
          </ToolButton>
          <Sep />
          <ToolButton on={false} label={t("Bild einfügen", "Insert image")} onClick={() => fileRef.current?.click()}>
            <Icon d="M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5a1.5 1.5 0 1 0 0-.01" />
          </ToolButton>
        </div>

        {/* Optionen des Werkzeugs */}
        {(tool === "note" || tool === "shape" || tool === "pen" || tool === "marker") && (
          <div className={WERKZEUGE}>
            {tool === "note" &&
              NOTE_FILLS.map((f) => (
                <button key={f} type="button" title={t(...FILLS[f].label)} aria-label={t(...FILLS[f].label)} onClick={() => setNoteFill(f)} className={`h-8 w-8 rounded-lg transition ${noteFill === f ? "ring-2 ring-[#F26A21] ring-offset-2" : "ring-1 ring-[#1C120C]/10 hover:scale-105"}`} style={{ background: FILLS[f].bg }} />
              ))}
            {tool === "shape" &&
              (["rect", "pill", "ellipse", "diamond", "triangle"] as Shape[]).map((s) => (
                <ToolButton key={s} on={shapeKind === s} label={shapeLabel(s, t)} onClick={() => setShapeKind(s)}>
                  <ShapeIcon s={s} />
                </ToolButton>
              ))}
            {(tool === "pen" || tool === "marker") && (
              <>
                {INK_IDS.map((c) => (
                  <button key={c} type="button" title={t(...INKS[c].label)} aria-label={t(...INKS[c].label)} onClick={() => setPenColor(c)} className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${penColor === c ? "bg-[#1C120C]/8" : "hover:bg-[#1C120C]/5"}`}>
                    <span className={`block h-4 w-4 rounded-[2px] ${penColor === c ? "ring-2 ring-[#F26A21] ring-offset-2" : ""}`} style={{ background: INKS[c].c }} />
                  </button>
                ))}
                <Sep />
                {[2, 4, 8].map((w) => (
                  <button key={w} type="button" title={`${w}px`} aria-label={fillRoom(t("Strichstärke {w}", "Stroke width {w}"), { w })} onClick={() => setPenWidth(w)} className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${penWidth === w ? "bg-[#1C120C]/8" : "hover:bg-[#1C120C]/5"}`}>
                    <span className="block rounded-[2px] bg-[#1C120C]" style={{ width: w + 3, height: w + 3 }} />
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void addImage(f);
          e.target.value = "";
        }}
      />

      {/* Zoom */}
      <div className="absolute bottom-4 right-4 flex items-center gap-0.5 rounded-2xl bg-white/95 p-1.5 ring-1 ring-[#1C120C]/8 flat:bottom-2 flat:right-2">
        <IconButton label={`${t("Verkleinern", "Zoom out")} (${mod} −)`} onClick={() => zoomAt(stageSize().w / 2, stageSize().h / 2, 0.8)}>
          <Icon d="M6 12h12" />
        </IconButton>
        <button type="button" onClick={() => zoomAt(stageSize().w / 2, stageSize().h / 2, 1 / view.k)} title={t("Auf 100 % zoomen", "Zoom to 100%")} className="w-14 rounded-lg py-1.5 text-center text-[0.82rem] font-semibold tabular-nums hover:bg-[#1C120C]/6">
          {Math.round(view.k * 100)} %
        </button>
        <IconButton label={`${t("Vergrößern", "Zoom in")} (${mod} +)`} onClick={() => zoomAt(stageSize().w / 2, stageSize().h / 2, 1.25)}>
          <Icon d="M12 6v12M6 12h12" />
        </IconButton>
        <IconButton label={`${t("Alles zeigen", "Fit to screen")} (⇧1)`} onClick={() => fit()}>
          <Icon d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </IconButton>
      </div>

      {/* Hilfe */}
      <div className="absolute bottom-4 left-4 flat:bottom-2 flat:left-[7.25rem]">
        <button type="button" onClick={() => setHelp((h) => !h)} aria-expanded={help} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 text-[1.05rem] font-semibold ring-1 ring-[#1C120C]/8 hover:text-[#F26A21]" aria-label={t("Tastenkürzel", "Shortcuts")}>
          ?
        </button>
        {help && (
          <div className="absolute bottom-14 left-0 w-[22rem] rounded-2xl bg-white p-5 text-[0.85rem] ring-1 ring-[#1C120C]/8">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-[#C65220]/80">{t("So geht’s", "How it works")}</p>
            <ul className="mt-3 space-y-1.5">
              {[
                [t("Doppelklick auf die Fläche", "Double-click the canvas"), t("Notiz anlegen", "New sticky note")],
                [t("Doppelklick auf ein Element", "Double-click an item"), t("Text bearbeiten", "Edit text")],
                [t("+ an einer Seite · Tab", "+ on a side · Tab"), t("Neue Blase (Ast)", "New bubble (branch)")],
                [t("+ ziehen", "Drag +"), t("Verbinden oder neuer Ast", "Connect or new branch")],
                [t("Leertaste + ziehen · zwei Finger", "Space + drag · two fingers"), t("Verschieben", "Pan")],
                [`${mod} + ${t("Rad", "wheel")} · Pinch`, "Zoom"],
                [`${mod}+Z · ${mod}+⇧+Z`, t("Rückgängig · Wiederholen", "Undo · Redo")],
                [`${mod}+D · ${mod}+C · ${mod}+V`, t("Duplizieren · Kopieren · Einfügen", "Duplicate · Copy · Paste")],
                ["V H N T S C P M E", t("Werkzeuge", "Tools")],
              ].map(([a, b]) => (
                <li key={a} className="flex justify-between gap-4">
                  <span className="font-semibold">{a}</span>
                  <span className="text-right text-[#4A2A18]/80">{b}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[0.78rem] text-[#4A2A18]/70">
              {onSave
                ? t("Bilder hineinziehen oder einfügen – mit Strg/⌘+V oder Rechtsklick → Einfügen. Bitte keine Fotos, auf denen Personen zu erkennen sind. Alles wird automatisch auf dem Server deiner Schule gespeichert.", "Drag or paste images in – with Ctrl/⌘+V or right-click → Paste. Please don’t use photos that show recognisable people. Everything is saved automatically on your school’s server.")
                : t("Bilder hineinziehen oder einfügen – mit Strg/⌘+V oder Rechtsklick → Einfügen. Alles wird automatisch in diesem Browser gespeichert.", "Drag or paste images in – with Ctrl/⌘+V or right-click → Paste. Everything is saved automatically in this browser.")}
            </p>
          </div>
        )}
      </div>

      {/* Leeres Board */}
      {empty && !draft && (
        <div className={`pointer-events-none absolute inset-0 grid place-items-center p-6 ${eingebettet ? "" : "roomy:max-[1320px]:pr-[26rem]"} flat:pb-2 flat:pl-[7.75rem] flat:pr-[14rem] flat:pt-[4.75rem] stack:max-md:pl-[7.25rem] stack:max-md:pr-2 stack:max-md:pt-[11rem]`}>
          <div className="pointer-events-auto w-full max-w-md rounded-[3px] bg-white/96 p-7 text-center ring-1 ring-[#1C120C]/8 flat:p-3.5 stack:max-md:p-4">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#C65220]/80 flat:hidden">{t("Dein Whiteboard", "Your whiteboard")}</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] flat:mt-0 flat:text-lg stack:max-md:text-lg stack:max-md:leading-tight">{t("Ideen sammeln, ordnen, verbinden", "Collect, organise and connect ideas")}</h2>
            <p className="mt-2 text-[0.95rem] leading-6 text-[#4A2A18]/85 flat:mt-1 flat:text-[0.84rem] flat:leading-5 stack:max-md:text-[0.88rem] stack:max-md:leading-5">{t("Notizen, Formen, Pfeile, Skizzen und Bilder – oder mit Feynman freie Assoziationen zum Thema sammeln.", "Sticky notes, shapes, arrows, sketches and images – or collect free associations on the topic with Feynman.")}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2 flat:mt-3 stack:max-md:mt-4">
              <button type="button" onClick={startFeynman} className="rounded-[2px] bg-[#F26A21] px-5 py-2.5 text-[0.9rem] font-semibold text-white transition hover:bg-[#C65220]">
                {t("Feynman starten", "Start Feynman")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const [cx, cy] = centerWorld();
                  const n = makeNode("note", cx, cy, { fill: noteFill });
                  insertItems([n], [n.id], n.id);
                }}
                className="rounded-[2px] bg-[#1C120C]/6 px-5 py-2.5 text-[0.9rem] font-semibold transition hover:bg-[#1C120C]/12"
              >
                {t("Notiz anlegen", "Add a sticky note")}
              </button>
            </div>
            <p className="mt-4 text-[0.8rem] text-[#4A2A18]/60 phone:hidden">{t("Tipp: Doppelklick auf die Fläche legt eine Notiz an.", "Tip: double-click the canvas to add a sticky note.")}</p>
          </div>
        </div>
      )}

      {/* Leeren bestätigen */}
      {confirmClear && (
        <div className="absolute inset-0 grid place-items-center bg-[#1C120C]/20 p-6">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6">
            <h2 className="text-lg font-semibold">{t("Ganzes Board leeren?", "Clear the whole board?")}</h2>
            <p className="mt-1.5 text-[0.92rem] text-[#4A2A18]/80">{t("Mit Rückgängig lässt sich das wiederherstellen, solange das Board offen ist.", "You can undo this as long as the board is open.")}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmClear(false)} className="rounded-[2px] px-4 py-2 text-[0.88rem] font-semibold hover:bg-[#1C120C]/6">
                {t("Abbrechen", "Cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  commit([]);
                  setSel([]);
                  setConfirmClear(false);
                }}
                className="rounded-[2px] bg-[#D2453B] px-4 py-2 text-[0.88rem] font-semibold text-white hover:bg-[#b5372e]"
              >
                {t("Leeren", "Clear")}
              </button>
            </div>
          </div>
        </div>
      )}

      {status?.problem && (
        <p role="alert" className="pointer-events-none absolute bottom-20 left-1/2 w-max max-w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 rounded-[2px] border border-[#A3360F]/40 bg-white px-4 py-2.5 text-[0.88rem] font-semibold leading-snug text-[#A3360F] flat:bottom-2 flat:left-[10.75rem] flat:right-[13.5rem] flat:w-auto flat:translate-x-0 flat:px-3 flat:py-1.5 flat:text-[0.8rem]">
          {status.problem}
        </p>
      )}

      {(toast || busy) && (
        <div role="status" className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 rounded-[2px] bg-[#1C120C] px-4 py-2 text-[0.85rem] font-semibold text-white">
          {busy ? t("Einen Moment …", "One moment …") : toast}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Knoten
// ---------------------------------------------------------------------------

const NodeView = memo(function NodeView({
  n,
  editing,
  linkOver,
  tool,
  spell,
  onCommit,
  onGrow,
  onType,
  onTab,
}: {
  n: BoardNode;
  editing: boolean;
  linkOver: boolean;
  tool: Tool;
  /** Rechtschreibprüfung des Browsers – im Auftrag aus, wie im Antwortfeld (manche Browser schicken den Text dafür ins Netz) */
  spell: boolean;
  onCommit(id: string, text: string): void;
  onGrow(id: string, h: number): void;
  onType(): void;
  onTab(id: string, text: string): void;
}) {
  const ins = textInset(n);
  const f = FILLS[n.fill];
  const fs = FONT_PX[n.size];
  const textColor = n.shape === "text" ? "#1C120C" : textOn(n.fill);
  const box = { left: n.x, top: n.y, width: n.w, height: n.h };
  const measure = (el: HTMLElement) => {
    const need = el.scrollHeight + ins.y * 2 + (ins.top ?? 0);
    if (n.shape === "text") onGrow(n.id, el.scrollHeight + 8);
    else if (need > n.h + 1) onGrow(n.id, n.shape === "diamond" || n.shape === "ellipse" || n.shape === "triangle" ? need * 1.15 : need);
  };
  const textStyle: React.CSSProperties = {
    fontSize: fs,
    lineHeight: 1.25,
    fontWeight: n.bold || n.shape === "text" ? 700 : 500,
    color: textColor,
    letterSpacing: n.size === "xl" || n.size === "l" ? "-0.02em" : undefined,
  };
  const cursorStyle = tool === "select" ? (editing ? "text" : "move") : tool === "connect" ? "crosshair" : undefined;
  const pe = tool === "select" || tool === "connect" ? "auto" : "none";

  if (n.shape === "image") {
    return (
      <div data-node={n.id} className="absolute overflow-hidden rounded-lg bg-white" style={{ ...box, cursor: cursorStyle, pointerEvents: pe }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={n.src} alt="" draggable={false} className="h-full w-full object-cover" />
      </div>
    );
  }

  const shapeSvg =
    n.shape === "note" || n.shape === "text" ? null : (
      <svg className="absolute inset-0 overflow-visible" width={n.w} height={n.h} viewBox={`0 0 ${n.w} ${n.h}`} aria-hidden="true">
        <ShapePath n={n} fill={n.fill === "none" ? "transparent" : f.bg} stroke={n.fill === "white" || n.fill === "none" ? "#1C120C" : f.line} />
      </svg>
    );

  return (
    <div
      data-node={n.id}
      className={`absolute ${n.shape === "note" ? "rounded-[4px] shadow-[0_1px_1px_rgba(60,30,15,0.08),0_6px_16px_rgba(60,30,15,0.16)]" : ""} ${linkOver ? "outline outline-[3px] outline-offset-4 outline-[#F26A21]" : ""}`}
      style={{ ...box, height: n.shape === "text" ? "auto" : n.h, minHeight: n.shape === "text" ? n.h : undefined, background: n.shape === "note" ? f.bg : undefined, cursor: cursorStyle, pointerEvents: pe }}
    >
      {shapeSvg}
      <div
        className={`flex ${n.shape === "text" ? "relative items-start justify-start text-left" : "absolute inset-0 items-center justify-center text-center"}`}
        style={n.shape === "text" ? { padding: `${ins.y}px ${ins.x}px` } : { padding: `${ins.y + (ins.top ?? 0)}px ${ins.x}px ${ins.y}px` }}
      >
        {editing ? (
          <div
            data-edit={n.id}
            contentEditable={NUR_TEXT ? "plaintext-only" : true}
            suppressContentEditableWarning
            spellCheck={spell}
            className="max-h-full w-full cursor-text whitespace-pre-wrap break-words outline-none [overflow-wrap:anywhere]"
            style={{ ...textStyle, userSelect: "text", WebkitUserSelect: "text" }}
            onPointerDown={(e) => e.stopPropagation()}
            onInput={(e) => {
              measure(e.currentTarget);
              onType();
            }}
            onBlur={(e) => onCommit(n.id, e.currentTarget.innerText)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.preventDefault();
                e.currentTarget.blur();
              } else if (e.key === "Tab") {
                e.preventDefault();
                onTab(n.id, e.currentTarget.innerText);
              } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                e.currentTarget.blur();
              } else if (!NUR_TEXT && e.key === "Enter") {
                e.preventDefault();
                document.execCommand("insertLineBreak"); // sonst je Zeile ein Absatz, und leere Zeilen zählten doppelt
              } else if (!NUR_TEXT && (e.metaKey || e.ctrlKey) && /^[biu]$/i.test(e.key)) e.preventDefault();
            }}
            onPaste={
              NUR_TEXT
                ? undefined
                : (e) => {
                    e.preventDefault();
                    document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
                  }
            }
          >
            {n.text}
          </div>
        ) : (
          <div className={`w-full whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${n.shape === "text" ? "" : "max-h-full overflow-hidden"}`} style={textStyle}>
            {n.text || (n.shape === "text" ? <span className="opacity-40">Text</span> : "")}
          </div>
        )}
      </div>
    </div>
  );
});

function ShapePath({ n, fill, stroke }: { n: BoardNode; fill: string; stroke: string }) {
  const { w, h } = n;
  const common = { fill, stroke, strokeWidth: 2, strokeLinejoin: "round" as const };
  switch (n.shape) {
    case "ellipse":
      return <ellipse cx={w / 2} cy={h / 2} rx={w / 2 - 1} ry={h / 2 - 1} {...common} />;
    case "pill":
      return <rect x={1} y={1} width={w - 2} height={h - 2} rx={(h - 2) / 2} {...common} />;
    case "diamond":
      return <path d={`M${w / 2},1 L${w - 1},${h / 2} L${w / 2},${h - 1} L1,${h / 2} Z`} {...common} />;
    case "triangle":
      return <path d={`M${w / 2},1 L${w - 1},${h - 1} L1,${h - 1} Z`} {...common} />;
    default:
      return <rect x={1} y={1} width={w - 2} height={h - 2} rx={12} {...common} />;
  }
}

// ---------------------------------------------------------------------------
// Kontextleiste
// ---------------------------------------------------------------------------

function ContextBar({
  lift,
  items,
  box,
  view,
  t,
  onFill,
  onShape,
  onSize,
  onBold,
  onInk,
  onEdge,
  focusLabel,
  onLabel,
  onDuplicate,
  onFront,
  onDelete,
  onEdit,
}: {
  lift: number;
  items: BoardItem[];
  box: Box;
  view: View;
  t: (de: string, en: string) => string;
  onFill(f: ColorId): void;
  onShape(s: Shape): void;
  onSize(s: SizeId): void;
  onBold(): void;
  onInk(c: InkId): void;
  onEdge(p: Partial<BoardEdge>): void;
  /** Zähler: bei jeder Erhöhung das Beschriftungsfeld fokussieren */
  focusLabel: number;
  onLabel(id: string, label: string): void;
  onDuplicate(): void;
  onFront(): void;
  onDelete(): void;
  onEdit(): void;
}) {
  const [open, setOpen] = useState<"fill" | "shape" | "size" | "ink" | null>(null);
  const nodes = items.filter(isNode);
  const textNodes = nodes.filter((n) => n.shape !== "image");
  const notes = nodes.filter((n) => n.shape === "note");
  const shapes = nodes.filter((n) => n.shape !== "note" && n.shape !== "image" && n.shape !== "text");
  const edges = items.filter(isEdge);
  const strokes = items.filter(isStroke);
  const lines = [...edges, ...strokes];
  const fills = notes.length && !shapes.length ? NOTE_FILLS : SHAPE_FILLS;
  const curFill = (shapes[0] ?? notes[0])?.fill;
  const curInk = lines[0]?.color;
  const x = (box.x + box.w / 2) * view.k + view.x;
  const yTop = box.y * view.k + view.y;
  const below = yTop - lift < 150;
  const y = below ? (box.y + box.h) * view.k + view.y + 18 + lift : yTop - 18 - lift;
  const pop = "absolute left-1/2 top-full mt-2 -translate-x-1/2 rounded-2xl bg-white p-2 ring-1 ring-[#1C120C]/8";
  const firstEdge = edges[0];
  const labelEdge = edges.length === 1 && items.length === 1 ? firstEdge : null;
  const labelRef = useRef<HTMLInputElement>(null);
  // getippte, noch nicht übernommene Beschriftung – wird auch beim Abwählen übernommen
  const labelDraft = useRef<{ id: string; v: string } | null>(null);
  const onLabelRef = useRef(onLabel);
  useLayoutEffect(() => {
    onLabelRef.current = onLabel;
  });
  useEffect(() => {
    if (focusLabel) labelRef.current?.focus();
  }, [focusLabel]);
  useEffect(
    () => () => {
      const d = labelDraft.current;
      if (d) onLabelRef.current(d.id, d.v);
    },
    [],
  );

  return (
    <div
      className={`pointer-events-auto absolute z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-2xl bg-white p-1 ring-1 ring-[#1C120C]/8 ${below ? "" : "-translate-y-full"}`}
      style={{ left: Math.max(180, Math.min(x, (typeof window !== "undefined" ? window.innerWidth : 1200) - 180)), top: y }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {(notes.length > 0 || shapes.length > 0) && (
        <div className="relative">
          <IconButton label={t("Farbe", "Colour")} onClick={() => setOpen(open === "fill" ? null : "fill")}>
            <span className="block h-5 w-5 rounded-[2px] ring-1 ring-[#1C120C]/20" style={{ background: curFill && curFill !== "none" ? FILLS[curFill].bg : "repeating-linear-gradient(45deg,#fff 0 3px,#ddd 3px 6px)" }} />
          </IconButton>
          {open === "fill" && (
            <div className={`${pop} grid w-max grid-cols-5 gap-1.5`}>
              {fills.map((f) => (
                <button key={f} type="button" title={t(...FILLS[f].label)} aria-label={t(...FILLS[f].label)} onClick={() => onFill(f)} className={`h-7 w-7 rounded-[2px] transition hover:scale-110 ${curFill === f ? "ring-2 ring-[#F26A21] ring-offset-2" : "ring-1 ring-[#1C120C]/15"}`} style={{ background: f === "none" ? "repeating-linear-gradient(45deg,#fff 0 3px,#ddd 3px 6px)" : FILLS[f].bg }} />
              ))}
            </div>
          )}
        </div>
      )}
      {shapes.length > 0 && (
        <div className="relative">
          <IconButton label={t("Form", "Shape")} onClick={() => setOpen(open === "shape" ? null : "shape")}>
            <ShapeIcon s={shapes[0].shape} />
          </IconButton>
          {open === "shape" && (
            <div className={`${pop} flex gap-0.5`}>
              {(["rect", "pill", "ellipse", "diamond", "triangle"] as Shape[]).map((s) => (
                <IconButton key={s} label={shapeLabel(s, t)} onClick={() => onShape(s)} on={shapes[0].shape === s}>
                  <ShapeIcon s={s} />
                </IconButton>
              ))}
            </div>
          )}
        </div>
      )}
      {textNodes.length > 0 && (
        <>
          <div className="relative">
            <button type="button" title={t("Schriftgröße", "Font size")} onClick={() => setOpen(open === "size" ? null : "size")} className="flex h-9 items-center gap-1 rounded-xl px-2.5 text-[0.85rem] font-semibold hover:bg-[#1C120C]/6">
              Aa
              <span className="text-[0.7rem] uppercase text-[#1C120C]/55">{textNodes[0].size}</span>
            </button>
            {open === "size" && (
              <div className={`${pop} flex gap-0.5`}>
                {(["s", "m", "l", "xl"] as SizeId[]).map((s) => (
                  <button key={s} type="button" onClick={() => onSize(s)} className={`flex h-9 w-10 items-center justify-center rounded-xl font-semibold ${textNodes[0].size === s ? "bg-[#1C120C] text-white" : "hover:bg-[#1C120C]/6"}`} style={{ fontSize: 10 + FONT_PX[s] * 0.25 }}>
                    {s.toUpperCase()}
                  </button>
                ))}
              </div>
            )}
          </div>
          <IconButton label={t("Fett", "Bold")} onClick={onBold} on={textNodes.every((n) => n.bold)}>
            <span className="text-[0.95rem] font-black">B</span>
          </IconButton>
          {textNodes.length === 1 && (
            <IconButton label={t("Text bearbeiten (Enter)", "Edit text (Enter)")} onClick={onEdit}>
              <Icon d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
            </IconButton>
          )}
        </>
      )}
      {lines.length > 0 && (
        <div className="relative">
          <IconButton label={t("Linienfarbe", "Line colour")} onClick={() => setOpen(open === "ink" ? null : "ink")}>
            <span className="block h-1.5 w-5 rounded-[2px]" style={{ background: curInk ? INKS[curInk].c : "#1C120C" }} />
          </IconButton>
          {open === "ink" && (
            <div className={`${pop} flex gap-1.5`}>
              {INK_IDS.map((c) => (
                <button key={c} type="button" title={t(...INKS[c].label)} aria-label={t(...INKS[c].label)} onClick={() => onInk(c)} className={`h-7 w-7 rounded-[2px] transition hover:scale-110 ${curInk === c ? "ring-2 ring-[#F26A21] ring-offset-2" : ""}`} style={{ background: INKS[c].c }} />
              ))}
            </div>
          )}
        </div>
      )}
      {labelEdge && (
        <input
          ref={labelRef}
          type="text"
          defaultValue={labelEdge.label ?? ""}
          maxLength={40}
          placeholder={t("Beschriftung …", "Label …")}
          aria-label={t("Beschriftung der Verbindung", "Connection label")}
          onChange={(e) => (labelDraft.current = { id: labelEdge.id, v: e.currentTarget.value })}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            labelDraft.current = null;
            onLabel(labelEdge.id, e.currentTarget.value);
          }}
          className="mx-0.5 h-9 w-44 rounded-[2px] border border-[#1C120C]/15 bg-white px-2.5 text-[0.86rem] outline-none placeholder:text-[#1C120C]/40 focus:border-[#F26A21]"
        />
      )}
      {firstEdge && (
        <>
          <IconButton label={firstEdge.curve === "curve" ? t("Gerade Linie", "Straight line") : t("Kurve", "Curve")} onClick={() => onEdge({ curve: firstEdge.curve === "curve" ? "straight" : "curve" })}>
            <Icon d={firstEdge.curve === "curve" ? "M4 18 20 6" : "M4 18c0-8 16-4 16-12"} />
          </IconButton>
          <IconButton label={t("Pfeilspitze", "Arrowhead")} onClick={() => onEdge({ arrow: !firstEdge.arrow })} on={firstEdge.arrow}>
            <Icon d="M4 12h15M14 7l5 5-5 5" />
          </IconButton>
          <IconButton label={t("Gestrichelt", "Dashed")} onClick={() => onEdge({ dashed: !firstEdge.dashed })} on={!!firstEdge.dashed}>
            <Icon d="M3 12h3M9 12h3M15 12h3M21 12h0" />
          </IconButton>
        </>
      )}
      <span className="mx-1 h-6 w-px bg-[#1C120C]/10" />
      <IconButton label={t("Duplizieren", "Duplicate")} onClick={onDuplicate}>
        <Icon d="M8 8h11v11H8zM5 16V5h11" />
      </IconButton>
      <IconButton label={t("Nach vorn", "Bring to front")} onClick={onFront}>
        <Icon d="M12 4 3 9l9 5 9-5zM3 14l9 5 9-5" />
      </IconButton>
      <IconButton label={t("Löschen", "Delete")} onClick={onDelete}>
        <Icon d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
      </IconButton>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kleine Bausteine
// ---------------------------------------------------------------------------

function shapeLabel(s: Shape, t: (de: string, en: string) => string) {
  return {
    rect: t("Rechteck (R)", "Rectangle (R)"),
    pill: t("Kapsel", "Pill"),
    ellipse: t("Ellipse (O)", "Ellipse (O)"),
    diamond: t("Raute", "Diamond"),
    triangle: t("Dreieck", "Triangle"),
    note: t("Notiz", "Note"),
    text: "Text",
    image: t("Bild", "Image"),
  }[s];
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ShapeIcon({ s }: { s: Shape }) {
  const c = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      {s === "ellipse" ? <ellipse cx="12" cy="12" rx="8.5" ry="6" {...c} /> : s === "pill" ? <rect x="3" y="7.5" width="18" height="9" rx="4.5" {...c} /> : s === "diamond" ? <path d="M12 3.5 20.5 12 12 20.5 3.5 12z" {...c} /> : s === "triangle" ? <path d="M12 4 20.5 19.5h-17z" {...c} /> : <rect x="4" y="6" width="16" height="12" rx="2.5" {...c} />}
    </svg>
  );
}

function ToolButton({ on, label, onClick, children }: { on: boolean; label: string; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${on ? "bg-[#1C120C] text-white" : "text-[#1C120C]/80 hover:bg-[#1C120C]/6 hover:text-[#1C120C]"} focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F26A21]`}
    >
      {children}
    </button>
  );
}

function IconButton({ label, onClick, disabled, on, children }: { label: string; onClick(): void; disabled?: boolean; on?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-9 w-9 items-center justify-center rounded-xl transition disabled:opacity-30 ${on ? "bg-[#1C120C]/10 text-[#1C120C]" : "text-[#1C120C]/80 hover:bg-[#1C120C]/6 hover:text-[#1C120C]"} focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F26A21]`}
    >
      {children}
    </button>
  );
}

function TextButton({ onClick, disabled, children }: { onClick(): void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-[0.85rem] font-semibold transition hover:bg-[#1C120C]/6 disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F26A21]">
      {children}
    </button>
  );
}

const WERKZEUGE = "flex flex-col gap-1 rounded-2xl bg-white/95 p-1.5 ring-1 ring-[#1C120C]/8 knapp:grid knapp:grid-cols-2 flat:max-h-[calc(100dvh-5.25rem)] flat:overflow-y-auto";

function Sep() {
  return <span className="mx-auto my-0.5 h-px w-6 bg-[#1C120C]/10 knapp:hidden" />;
}


