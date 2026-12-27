"use client";

/**
 * Ein Auftrag der Lehrkraft im Situation Room: Aufgaben an den Gegenständen, Entwürfe, Abgaben und
 * Rückmeldungen. Der Raum (RoomViewer) fragt diesen Kontext; ohne Kontext ist er der gewohnte
 * Lenguini-Raum mit seinen vier Aufgaben.
 *
 * Gespeichert und abgeglichen wird in lib/schule/abgleich.ts – die Seite (SchuelerSeite) hält den
 * Abgleich, damit er weiterläuft, wenn der Raum geschlossen ist. In der Vorschau der Lehrkraft gibt
 * es keinen: Dort bleibt alles im Browser.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { RoomTask } from "@/lib/situation-rooms/rooms";
import { alsRaumAufgabe } from "@/lib/schule/raum";
import { modellZusammenfassung } from "@/lib/schule/modell-stand";
import type { Abgabefehler, Abgleich, AbgleichStand, Konflikte, SpeicherZustand, Speicherfehler, Teil, Wahl } from "@/lib/schule/abgleich";
import type { AbgabeInhalt, AuftragAufgabe, AuftragOeffentlich, Status } from "@/lib/schule/typen";
import { contentBox, loadBoard, renderBoard, saveBoard, type BoardDoc } from "@/components/situation-rooms/whiteboard/model";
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
    const mit = (tid: string) => (a.aufgaben.some((t) => t.id === tid) ? ab : null);
    const board = (tid: string) => mit(tid)?.board(tid) ?? loadBoard(boardKey(tid));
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
      boardOeffnen: (tid) => mit(tid)?.boardOeffnen(tid) ?? board(tid),
      boardSichern: (tid, doc) => {
        // verdeckte Seite: nicht erst nach einer Pause senden, vielleicht ist der Tab gleich weg
        if (mit(tid)) ab?.setBoard(tid, doc, document.visibilityState === "hidden");
        else saveBoard(boardKey(tid), doc);
      },
      boardFertig: (tid, doc) => {
        if (mit(tid)) ab?.boardSchliessen(tid, doc);
        else saveBoard(boardKey(tid), doc);
      },
      abgeben,
      dateien: a.dateien.map((d) => ({ id: `a-${code}-${d.id}`, name: d.name, size: d.groesse, url: `/api/schule/a/${code}/datei/${encodeURIComponent(d.id)}` })),
    };
  }, [a, ab, stand, code, setText, andereFassung, boardKey, abgeben, probeTexte]);

  return <Ctx.Provider value={wert}>{children}</Ctx.Provider>;
}
