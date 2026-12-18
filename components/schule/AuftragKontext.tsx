"use client";

/**
 * Ein Auftrag der Lehrkraft im Situation Room: Aufgaben an den Gegenständen, Entwürfe, Abgaben und
 * Rückmeldungen. Der Raum (RoomViewer) fragt diesen Kontext; ohne Kontext ist er der gewohnte
 * Lenguini-Raum mit seinen vier Aufgaben.
 *
 * Speichern: Text nach kurzer Tipp-Pause, Whiteboards nach jeder Änderung (verzögert). Jeder Stand
 * liegt zuerst im Browser – fällt das Netz aus, geht nichts verloren und wird nachgeholt. Auf einem
 * zweiten Gerät (Weiterarbeiten-Code) kommen Text und Whiteboard vom Server.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { RoomTask } from "@/lib/situation-rooms/rooms";
import { alsRaumAufgabe } from "@/lib/schule/raum";
import { modellZusammenfassung } from "@/lib/schule/modell-stand";
import type { AbgabeInhalt, AuftragAufgabe, AuftragOeffentlich, IchStand, Status } from "@/lib/schule/typen";
import { contentBox, loadBoard, renderBoard, type BoardDoc } from "@/components/situation-rooms/whiteboard/model";
import type { ShelfDoc } from "@/components/situation-rooms/ShelfPanel";

export type SpeicherZustand = "gespeichert" | "speichert" | "offline" | "fehler";
export type Abgabefehler = "leer" | "geschlossen" | "bestanden" | "offline" | "abgemeldet" | "fehler";

export interface AuftragImRaum {
  code: string;
  a: AuftragOeffentlich;
  /** Aufgaben im Format des Raums (Zielsprache im en-Feld, deutsche Hilfe im de-Feld) */
  aufgaben: RoomTask[];
  quelle: (tid: string) => AuftragAufgabe | undefined;
  /** Lehrkraft sieht sich den Auftrag an (kein Speichern, kein Abgeben) */
  vorschau: boolean;
  status: Record<string, Status>;
  text: (tid: string) => string;
  setText: (tid: string, s: string) => void;
  zustand: (tid: string) => SpeicherZustand | null;
  fehler: (tid: string) => string | null;
  rueckmeldung: (tid: string) => { text: string; at: number } | null;
  abgabe: (tid: string) => AbgabeInhalt | null;
  /** Whiteboard der Aufgabe (Schlüssel im Browser) */
  boardKey: (tid: string) => string;
  /** Whiteboard geschlossen: gleich hochladen */
  boardFertig: (tid: string, doc: BoardDoc) => void;
  /** null = abgegeben */
  abgeben: (tid: string) => Promise<Abgabefehler | null>;
  dateien: ShelfDoc[];
}

const Ctx = createContext<AuftragImRaum | null>(null);

/** Auftrag im Raum (null im normalen Lenguini-Raum) */
export const useAuftrag = () => useContext(Ctx);

type Sicherung = { t: string; at: number; ok: boolean };
const TEXT_KEY = (tid: string) => `sr-schule-text-${tid}`;
const BOARD_META = (tid: string) => `sr-schule-board-${tid}`;
const BOARD_LS = (key: string) => `lenguini-sr-board-${key}`;

function lies<T>(k: string): T | null {
  try {
    const r = localStorage.getItem(k);
    return r ? (JSON.parse(r) as T) : null;
  } catch {
    return null;
  }
}
function schreib(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // Speicher voll: gilt bis zum Neuladen
  }
}

/** Bild des Whiteboards für die Abgabe (PNG, höchstens knapp 4 MB) */
async function boardBild(doc: BoardDoc): Promise<string | null> {
  const box = contentBox(doc);
  if (!box) return null;
  for (const max of [2400, 1600, 1100]) {
    const scale = Math.min(2, max / Math.max(box.w + 160, box.h + 160));
    try {
      const cv = await renderBoard(doc, Math.round((box.w + 160) * scale), Math.round((box.h + 160) * scale), { pad: 80 * scale, maxScale: scale });
      if (!cv) return null;
      const url = cv.toDataURL("image/png");
      if (url.length * 0.75 < 3.8 * 1024 * 1024) return url;
    } catch {
      return null;
    }
  }
  return null;
}

class Abgelehnt extends Error {
  status: number;
  feld: string;
  constructor(status: number, message: string, feld: string) {
    super(message);
    this.status = status;
    this.feld = feld;
  }
}

function abgabefehler(e: unknown): Abgabefehler {
  if (!(e instanceof Abgelehnt)) return "offline";
  if (e.status === 401) return "abgemeldet";
  if (e.feld === "leer") return "leer";
  if (e.feld === "offen") return "geschlossen";
  if (e.feld === "status") return "bestanden";
  return "fehler";
}

export function AuftragProvider({
  code,
  auftrag,
  ich: ichStart,
  vorschau,
  onAuftrag,
  onIch,
  children,
}: {
  code: string;
  auftrag: AuftragOeffentlich;
  ich: IchStand | null;
  vorschau: boolean;
  /** neuer Stand vom Server (Abfrage alle 45 s) */
  onAuftrag: (a: AuftragOeffentlich) => void;
  onIch: (ich: IchStand | null) => void;
  children: ReactNode;
}) {
  const a = auftrag;
  const ich = ichStart;
  const api = `/api/schule/a/${code}`;

  // Texte: Server-Entwurf, außer der Browser hat einen neueren, noch nicht gespeicherten Stand
  const [texte, setTexte] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const t of a.aufgaben) {
      const server = ich?.aufgaben[t.id]?.entwurf;
      const lokal = vorschau ? null : lies<Sicherung>(TEXT_KEY(t.id));
      out[t.id] = lokal && !lokal.ok && lokal.at > (server?.at ?? 0) ? lokal.t : (server?.text ?? "");
    }
    return out;
  });
  const [zustaende, setZustaende] = useState<Record<string, SpeicherZustand>>({});
  const [fehlerTexte, setFehlerTexte] = useState<Record<string, string>>({});

  const texteRef = useRef(texte);
  const ichRef = useRef(ich);
  const onIchRef = useRef(onIch);
  const onAuftragRef = useRef(onAuftrag);
  useEffect(() => {
    texteRef.current = texte;
    ichRef.current = ich;
    onIchRef.current = onIch;
    onAuftragRef.current = onAuftrag;
  });

  const timer = useRef(new Map<string, number>());
  const offen = useRef(new Map<string, Record<string, unknown>>());
  // erneuter Versuch nach einem Netzfehler (zeigt auf das aktuelle hochladen)
  const nochmal = useRef<(tid: string) => void>(() => {});

  const setZ = useCallback((tid: string, z: SpeicherZustand, f?: string) => {
    setZustaende((p) => (p[tid] === z ? p : { ...p, [tid]: z }));
    setFehlerTexte((p) => {
      if (!f && !p[tid]) return p;
      const n = { ...p };
      if (f) n[tid] = f;
      else delete n[tid];
      return n;
    });
  }, []);

  const senden = useCallback(
    async (tid: string, body: Record<string, unknown>) => {
      const r = await fetch(`${api}/aufgabe/${encodeURIComponent(tid)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as { ich?: IchStand; fehler?: string; feld?: string };
      if (!r.ok) throw new Abgelehnt(r.status, j.fehler ?? "Fehler", j.feld ?? "");
      if (j.ich) {
        ichRef.current = j.ich;
        onIchRef.current(j.ich);
      }
      return j.ich ?? null;
    },
    [api],
  );

  /** Ausstehendes für eine Aufgabe hochladen (Text und/oder Whiteboard) */
  const hochladen = useCallback(
    async (tid: string) => {
      window.clearTimeout(timer.current.get(tid));
      timer.current.delete(tid);
      const body = offen.current.get(tid);
      if (!body) return;
      offen.current.delete(tid);
      setZ(tid, "speichert");
      try {
        const neu = await senden(tid, body);
        if ("text" in body) {
          const s = lies<Sicherung>(TEXT_KEY(tid));
          if (s && s.t === body.text) schreib(TEXT_KEY(tid), { ...s, ok: true });
        }
        if ("board" in body) schreib(BOARD_META(tid), { at: neu?.aufgaben[tid]?.entwurf?.at ?? Date.now(), dirty: false });
        if (!offen.current.has(tid)) setZ(tid, "gespeichert");
      } catch (e) {
        if (e instanceof Abgelehnt) {
          // z. B. schon bestanden oder Auftrag gelöscht: nicht endlos wiederholen
          setZ(tid, "fehler", e.message);
          return;
        }
        // offline: zurücklegen und später erneut versuchen
        offen.current.set(tid, { ...body, ...(offen.current.get(tid) ?? {}) });
        setZ(tid, "offline");
        timer.current.set(tid, window.setTimeout(() => nochmal.current(tid), 15000));
      }
    },
    [senden, setZ],
  );
  useEffect(() => {
    nochmal.current = (tid) => void hochladen(tid);
  }, [hochladen]);

  const vormerken = useCallback(
    (tid: string, teil: Record<string, unknown>, ms: number) => {
      offen.current.set(tid, { ...(offen.current.get(tid) ?? {}), ...teil });
      window.clearTimeout(timer.current.get(tid));
      timer.current.set(tid, window.setTimeout(() => void hochladen(tid), ms));
    },
    [hochladen],
  );

  const setText = useCallback(
    (tid: string, s: string) => {
      setTexte((p) => ({ ...p, [tid]: s }));
      if (vorschau) return;
      schreib(TEXT_KEY(tid), { t: s, at: Date.now(), ok: false } satisfies Sicherung);
      setZ(tid, "speichert");
      vormerken(tid, { text: s }, 1200);
    },
    [vorschau, vormerken, setZ],
  );

  const boardKey = useCallback((tid: string) => `a-${code}-${tid}`, [code]);

  // Whiteboards: Änderungen (Ereignis aus whiteboard/model.ts) verzögert hochladen
  useEffect(() => {
    if (vorschau) return;
    const prefix = `a-${code}-`;
    const on = (e: Event) => {
      const key = (e as CustomEvent<string>).detail;
      if (typeof key !== "string" || !key.startsWith(prefix)) return;
      const tid = key.slice(prefix.length);
      if (!a.aufgaben.some((t) => t.id === tid)) return;
      const doc = loadBoard(key);
      schreib(BOARD_META(tid), { at: lies<{ at: number }>(BOARD_META(tid))?.at ?? 0, dirty: true });
      vormerken(tid, { board: doc.items.length ? JSON.stringify(doc) : null }, 3000);
    };
    window.addEventListener("lenguini-sr-board", on);
    return () => window.removeEventListener("lenguini-sr-board", on);
  }, [code, a.aufgaben, vorschau, vormerken]);

  const boardFertig = useCallback(
    (tid: string, doc: BoardDoc) => {
      if (vorschau) return;
      offen.current.set(tid, { ...(offen.current.get(tid) ?? {}), board: doc.items.length ? JSON.stringify(doc) : null });
      void hochladen(tid);
    },
    [vorschau, hochladen],
  );

  // Beim Start: neuere Whiteboards vom Server holen (anderes Gerät), ungespeicherte Texte nachholen
  useEffect(() => {
    if (vorschau || !ich) return;
    let alive = true;
    (async () => {
      for (const t of a.aufgaben) {
        const e = ich.aufgaben[t.id]?.entwurf;
        const meta = lies<{ at: number; dirty?: boolean }>(BOARD_META(t.id));
        if (e?.boardAt && e.boardAt > (meta?.at ?? 0) && !meta?.dirty) {
          try {
            const r = await fetch(`${api}/aufgabe/${encodeURIComponent(t.id)}`, { cache: "no-store" });
            const j = (await r.json()) as { board?: string | null };
            if (!alive) return;
            if (r.ok && j.board) {
              // direkt in den Speicher (ohne Ereignis – sonst ginge es gleich wieder hoch)
              localStorage.setItem(BOARD_LS(boardKey(t.id)), j.board);
              schreib(BOARD_META(t.id), { at: e.boardAt, dirty: false });
            }
          } catch {
            // offline: das Board kommt beim nächsten Öffnen
          }
        } else if (meta?.dirty) {
          const doc = loadBoard(boardKey(t.id));
          vormerken(t.id, { board: doc.items.length ? JSON.stringify(doc) : null }, 500);
        }
        const s = lies<Sicherung>(TEXT_KEY(t.id));
        if (s && !s.ok && s.at > (e?.at ?? 0)) vormerken(t.id, { text: s.t }, 800);
      }
    })();
    return () => {
      alive = false;
    };
    // nur beim Start dieser Anmeldung
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, ich?.id]);

  // wieder online: Ausstehendes sofort senden; beim Verlassen der Seite auch
  useEffect(() => {
    const alles = () => {
      for (const tid of [...offen.current.keys()]) void hochladen(tid);
    };
    const weg = () => {
      if (document.visibilityState === "hidden") alles();
    };
    window.addEventListener("online", alles);
    document.addEventListener("visibilitychange", weg);
    return () => {
      window.removeEventListener("online", alles);
      document.removeEventListener("visibilitychange", weg);
    };
  }, [hochladen]);

  // Rückmeldungen und Änderungen der Lehrkraft abholen (alle 45 s, nur bei sichtbarer Seite)
  useEffect(() => {
    let alive = true;
    const holen = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch(api, { cache: "no-store" });
        if (!alive || !r.ok) return;
        const j = (await r.json()) as { auftrag: AuftragOeffentlich; ich: IchStand | null };
        if (!alive) return;
        onAuftragRef.current(j.auftrag);
        if (!vorschau) {
          ichRef.current = j.ich;
          onIchRef.current(j.ich);
        }
      } catch {
        // offline
      }
    };
    const id = window.setInterval(holen, 45000);
    const sichtbar = () => {
      if (document.visibilityState === "visible") void holen();
    };
    document.addEventListener("visibilitychange", sichtbar);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", sichtbar);
    };
  }, [api, vorschau]);

  const abgeben = useCallback(
    async (tid: string): Promise<Abgabefehler | null> => {
      if (vorschau) return "fehler";
      window.clearTimeout(timer.current.get(tid));
      timer.current.delete(tid);
      offen.current.delete(tid);
      const quelle = a.aufgaben.find((t) => t.id === tid);
      const doc = loadBoard(boardKey(tid));
      const body: Record<string, unknown> = { text: texteRef.current[tid] ?? "", abgeben: true };
      if (doc.items.length) {
        body.board = JSON.stringify(doc);
        body.bild = await boardBild(doc);
      }
      if (quelle?.bearbeitung === "modell" && a.modell.an) body.modell = await modellZusammenfassung(a.raum);
      setZ(tid, "speichert");
      try {
        const neu = await senden(tid, body);
        const s = lies<Sicherung>(TEXT_KEY(tid));
        if (s) schreib(TEXT_KEY(tid), { ...s, ok: true });
        if (body.board) schreib(BOARD_META(tid), { at: neu?.aufgaben[tid]?.entwurf?.at ?? Date.now(), dirty: false });
        setZ(tid, "gespeichert");
        return null;
      } catch (e) {
        const f = abgabefehler(e);
        setZ(tid, f === "offline" ? "offline" : "fehler", f === "offline" ? undefined : (e as Error).message);
        return f;
      }
    },
    [a, boardKey, senden, setZ, vorschau],
  );

  const wert = useMemo<AuftragImRaum>(() => {
    const status: Record<string, Status> = {};
    for (const t of a.aufgaben) status[t.id] = ich?.aufgaben[t.id]?.status ?? "open";
    return {
      code,
      a,
      aufgaben: a.aufgaben.map((t) => alsRaumAufgabe(t, a.sprache)),
      quelle: (tid) => a.aufgaben.find((t) => t.id === tid),
      vorschau,
      status,
      text: (tid) => texte[tid] ?? "",
      setText,
      zustand: (tid) => zustaende[tid] ?? null,
      fehler: (tid) => fehlerTexte[tid] ?? null,
      rueckmeldung: (tid) => ich?.aufgaben[tid]?.rueckmeldung ?? null,
      abgabe: (tid) => ich?.aufgaben[tid]?.abgabe ?? null,
      boardKey,
      boardFertig,
      abgeben,
      dateien: a.dateien.map((d) => ({ id: `a-${code}-${d.id}`, name: d.name, size: d.groesse, url: `${api}/datei/${encodeURIComponent(d.id)}` })),
    };
  }, [a, ich, code, vorschau, texte, setText, zustaende, fehlerTexte, boardKey, boardFertig, abgeben, api]);

  return <Ctx.Provider value={wert}>{children}</Ctx.Provider>;
}
