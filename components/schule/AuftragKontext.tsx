"use client";

/**
 * Ein Auftrag der Lehrkraft im Situation Room: Aufgaben an den Gegenständen, Entwürfe, Abgaben und
 * Rückmeldungen. Der Raum (RoomViewer) fragt diesen Kontext; ohne Kontext ist er der gewohnte
 * Lenguini-Raum mit seinen vier Aufgaben.
 *
 * Gespeichert und abgeglichen wird in lib/schule/abgleich.ts – die Seite (SchuelerSeite) hält den
 * Abgleich, damit er weiterläuft, wenn der Raum geschlossen ist. In der Vorschau der Lehrkraft gibt
 * es keinen: Antworten bleiben dort im Browser. Whiteboards und Recall dagegen sind im Projekttool
 * die Vorlage für die Lernenden – sie gehen an den Editor (postMessage), der sie speichert.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { RoomTask } from "@/lib/situation-rooms/rooms";
import { alsRaumAufgabe } from "@/lib/schule/raum";
import { modellZusammenfassung } from "@/lib/schule/modell-stand";
import { istVorlage, type Abgabefehler, type Abgleich, type AbgleichStand, type Konflikte, type SpeicherZustand, type Speicherfehler, type Teil, type Wahl } from "@/lib/schule/abgleich";
import type { AbgabeInhalt, AuftragAufgabe, AuftragOeffentlich, RecallVorlage, Status } from "@/lib/schule/typen";
import { contentBox, loadBoard, renderBoard, saveBoard, type BoardDoc, type BoardItem } from "@/components/situation-rooms/whiteboard/model";
import { elemente } from "@/lib/schule/verlauf";
import { recallOf, replaceRecall, subscribeSituation, getSituationState } from "@/lib/situation-rooms/store";
import type { VocabKey } from "@/lib/situation-rooms/vocab";
import type { ShelfDoc } from "@/components/situation-rooms/ShelfPanel";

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
  fehler: (tid: string) => Speicherfehler | null;
  /** auf einem anderen Gerät gibt es Neueres und hier Ungespeichertes: die lernende Person entscheidet */
  konflikt: (tid: string) => Konflikte | null;
  /** `gesehen`: Version der anderen Fassung, die zur Wahl stand; null = entschieden */
  loesen: (tid: string, teil: Teil, wahl: Wahl, gesehen: number) => Promise<null | "offline" | "zu groß">;
  /** das Whiteboard vom anderen Gerät (null = keine Verbindung) */
  andereFassung: (tid: string) => Promise<{ doc: BoardDoc; at: number } | null>;
  rueckmeldung: (tid: string) => { text: string; at: number } | null;
  abgabe: (tid: string) => AbgabeInhalt | null;
  /** seit der Abgabe an Antwort oder Whiteboard weitergearbeitet (am Modell: lässt sich nicht sagen, also ja) */
  neuSeitAbgabe: (tid: string) => boolean;
  /** Whiteboard der Aufgabe: Name im Browserspeicher, Inhalt, zählt hoch bei Neuerem vom Server */
  boardKey: (tid: string) => string;
  board: (tid: string) => BoardDoc;
  boardRev: (tid: string) => number;
  /** öffnen (bis zum Schließen wird es nicht ausgetauscht), nach Änderungen sichern, schließen */
  boardOeffnen: (tid: string) => BoardDoc;
  boardSichern: (tid: string, doc: BoardDoc) => void;
  boardFertig: (tid: string, doc: BoardDoc) => void;
  /** null = abgegeben; `teile` aus dem Projektmodus, sonst wie die Aufgabe es vorsieht */
  abgeben: (tid: string, teile?: AbgabeTeile) => Promise<Abgabefehler | null>;
  dateien: ShelfDoc[];
}

/** Was zur Abgabe dazugehört („Mein Ergebnis“ im Projektmodus) */
export interface AbgabeTeile {
  whiteboard: boolean;
  modell: boolean;
}

const Ctx = createContext<AuftragImRaum | null>(null);

/** Nachricht des Projekttools an den Auftragseditor (components/schule/lehrkraft/AufgabenTab.tsx) */
export const VORLAGE_NACHRICHT = "lenguini-vorlage";
export type VorlageTeil = { teil: "board"; tid: string; board: string | null } | { teil: "recall"; recall: RecallVorlage };
export type VorlageNachricht = VorlageTeil & { art: typeof VORLAGE_NACHRICHT };

/** Im Editor eingebettet (Projekttool)? Nur dann gibt es jemanden, der die Vorlage speichert */
const imEditor = () => typeof window !== "undefined" && window.parent !== window;
function anEditor(n: VorlageTeil) {
  if (imEditor()) window.parent.postMessage({ ...n, art: VORLAGE_NACHRICHT } satisfies VorlageNachricht, window.location.origin);
}
const alsBoard = (s: string | undefined): BoardDoc | null => (s ? { v: 1, items: elemente<BoardItem>(s) } : null);
const fuerVorlage = (doc: BoardDoc) => (doc.items.length ? JSON.stringify({ v: 1, items: doc.items }) : null);

/** Auftrag im Raum (null im normalen Lenguini-Raum) */
export const useAuftrag = () => useContext(Ctx);

const nichts = () => () => {};

/** Stand des Abgleichs; null ohne Anmeldung und in der Vorschau */
export function useAbgleich(ab: Abgleich | null): AbgleichStand | null {
  const lesen = () => ab?.lesen() ?? null;
  return useSyncExternalStore(ab?.abonnieren ?? nichts, lesen, lesen);
}

/** Bild des Whiteboards für die Abgabe (PNG, höchstens knapp 4 MB) */
async function boardBild(doc: BoardDoc): Promise<string | null> {
  const box = contentBox(doc);
  if (!box) return null;
  for (const max of [2400, 1600, 1100]) {
    const scale = Math.min(2, max / Math.max(box.w + 160, box.h + 160));
    const cv = await renderBoard(doc, Math.round((box.w + 160) * scale), Math.round((box.h + 160) * scale), { pad: 80 * scale, maxScale: scale });
    if (!cv) return null;
    const url = cv.toDataURL("image/png");
    if (url.length * 0.75 < 3.8 * 1024 * 1024) return url;
  }
  return null;
}

export function AuftragProvider({ code, auftrag: a, abgleich: ab, children }: { code: string; auftrag: AuftragOeffentlich; abgleich: Abgleich | null; children: ReactNode }) {
  const stand = useAbgleich(ab);

  const boardKey = useCallback((tid: string) => `a-${code}-${tid}`, [code]);
  // Vorschau der Lehrkraft (Projekttool): schreiben geht, bleibt aber nur in dieser Seite
  const [probeTexte, setProbeTexte] = useState<Record<string, string>>({});
  // … und die Whiteboards: Sie sind die Vorlage für die Lernenden (Stand in dieser Seite, gespeichert vom Editor)
  const probeBoards = useRef(new Map<string, BoardDoc>());

  // Projekttool: Recall der Lehrkraft = ihre Vorlage. Beim Öffnen hineinlegen, danach jede Änderung melden.
  const vorschau = !ab;
  const recallVorlage = a.vorlage?.recall ?? null;
  useEffect(() => {
    if (!vorschau || !imEditor()) return;
    replaceRecall(a.raum, a.sprache, (recallVorlage?.woerter ?? []) as VocabKey[], recallVorlage?.karten ?? []);
    const jetzt = () => {
      const r = recallOf(getSituationState());
      const woerter = r.words.filter((w) => w.room === a.raum && w.lang === a.sprache).map((w) => w.key as string);
      const karten = r.cards.filter((c) => c.room === a.raum && c.lang === a.sprache).map((c) => ({ id: c.id, q: c.q, a: c.a }));
      return { woerter, karten };
    };
    let zuletzt = JSON.stringify(jetzt());
    return subscribeSituation(() => {
      const r = jetzt();
      const s = JSON.stringify(r);
      if (s === zuletzt) return;
      zuletzt = s;
      anEditor({ teil: "recall", recall: r });
    });
    // nur beim Öffnen: Danach ist der Stand hier der neueste
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vorschau, a.raum, a.sprache]);
  const setText = useCallback((tid: string, s: string) => (ab ? ab.setText(tid, s) : setProbeTexte((x) => ({ ...x, [tid]: s }))), [ab]);
  const andereFassung = useCallback((tid: string) => ab?.andereFassung(tid) ?? Promise.resolve(null), [ab]);

  // Raum verlassen, während das Whiteboard offen war (z. B. „Zurück“ im Browser)
  useEffect(() => () => ab?.boardZu(), [ab]);

  const abgeben = useCallback(
    async (tid: string, teile?: AbgabeTeile): Promise<Abgabefehler | null> => {
      if (!ab) return "fehler";
      const mitModell = a.modell.an && (teile ? teile.modell : a.aufgaben.find((t) => t.id === tid)?.bearbeitung === "modell");
      return ab.abgeben(tid, {
        bild: async (board) => (teile && !teile.whiteboard ? null : boardBild(JSON.parse(board) as BoardDoc)),
        modell: async () => (mitModell ? modellZusammenfassung(a.raum) : null),
      });
    },
    [a, ab],
  );

  const wert = useMemo<AuftragImRaum>(() => {
    const ich = stand?.ich;
    const status: Record<string, Status> = {};
    for (const t of a.aufgaben) status[t.id] = ich?.aufgaben[t.id]?.status ?? "open";
    // ohne Aufgabe gibt es nur ein Whiteboard für Notizen im Browser
    const istAufgabe = (tid: string) => a.aufgaben.some((t) => t.id === tid);
    const mit = (tid: string) => (istAufgabe(tid) ? ab : null);
    const leer: BoardDoc = { v: 1, items: [] };
    // Lernende: Wer das Whiteboard noch nie gespeichert hat, beginnt mit der Vorlage der Lehrkraft
    const mitVorlage = (tid: string, d: BoardDoc) => (d.items.length || (ich?.aufgaben[tid]?.entwurf?.boardAt ?? 0) > 0 ? d : (alsBoard(a.vorlage?.boards[tid]) ?? d));
    // Vorschau: das Whiteboard der Aufgabe ist die Vorlage
    const probeBoard = (tid: string) => probeBoards.current.get(tid) ?? alsBoard(a.vorlage?.boards[tid]) ?? leer;
    const probeSichern = (tid: string, doc: BoardDoc) => {
      const vorher = fuerVorlage(probeBoard(tid));
      probeBoards.current.set(tid, doc);
      // frisch eingefügte Mindmap-Vorlage (Thema aus den Werkzeugen): das bekommen Lernende ohnehin
      if (vorher === null && istVorlage(doc.items)) return;
      const neu = fuerVorlage(doc);
      if (neu !== vorher) anEditor({ teil: "board", tid, board: neu });
    };
    const board = (tid: string) => (!istAufgabe(tid) ? loadBoard(boardKey(tid)) : ab ? mitVorlage(tid, ab.board(tid)) : probeBoard(tid));
    return {
      code,
      a,
      aufgaben: a.aufgaben.map((t) => alsRaumAufgabe(t, a.sprache, a.raum)),
      quelle: (tid) => a.aufgaben.find((t) => t.id === tid),
      vorschau: !ab,
      status,
      text: (tid) => (ab ? (stand?.texte[tid] ?? "") : (probeTexte[tid] ?? "")),
      setText,
      zustand: (tid) => stand?.zustaende[tid] ?? null,
      fehler: (tid) => stand?.fehler[tid] ?? null,
      konflikt: (tid) => stand?.konflikte[tid] ?? null,
      loesen: async (tid, teil, wahl, gesehen) => ab?.loesen(tid, teil, wahl, gesehen) ?? null,
      andereFassung,
      rueckmeldung: (tid) => ich?.aufgaben[tid]?.rueckmeldung ?? null,
      abgabe: (tid) => ich?.aufgaben[tid]?.abgabe ?? null,
      neuSeitAbgabe: (tid) => {
        const st = ich?.aufgaben[tid];
        if (!st?.abgabe) return false;
        return (stand?.texte[tid] ?? "").trim() !== st.abgabe.text.trim() || (st.entwurf?.boardAt ?? 0) > st.abgabe.at || (a.modell.an && a.aufgaben.find((t) => t.id === tid)?.bearbeitung === "modell");
      },
      boardKey,
      board,
      boardRev: (tid) => stand?.boards[tid] ?? 0,
      boardOeffnen: (tid) => {
        const x = mit(tid);
        return x ? mitVorlage(tid, x.boardOeffnen(tid)) : board(tid);
      },
      boardSichern: (tid, doc) => {
        // verdeckte Seite: nicht erst nach einer Pause senden, vielleicht ist der Tab gleich weg
        if (mit(tid)) ab?.setBoard(tid, doc, document.visibilityState === "hidden");
        else if (istAufgabe(tid)) probeSichern(tid, doc);
        else saveBoard(boardKey(tid), doc);
      },
      boardFertig: (tid, doc) => {
        if (mit(tid)) ab?.boardSchliessen(tid, doc);
        else if (istAufgabe(tid)) probeSichern(tid, doc);
        else saveBoard(boardKey(tid), doc);
      },
      abgeben,
      dateien: a.dateien.map((d) => ({ id: `a-${code}-${d.id}`, name: d.name, size: d.groesse, url: `/api/schule/a/${code}/datei/${encodeURIComponent(d.id)}` })),
    };
  }, [a, ab, stand, code, setText, andereFassung, boardKey, abgeben, probeTexte]);

  return <Ctx.Provider value={wert}>{children}</Ctx.Provider>;
}
