"use client";

/**
 * Vorlage aus dem Projekttool speichern: Was die Lehrkraft dort auf das Whiteboard eines Projekts
 * legt oder unter Recall einträgt, meldet der Raum (AuftragKontext, postMessage). Hier wird es kurz
 * gesammelt und nacheinander gespeichert (PUT …/vorlage) – je Whiteboard und für Recall nur der
 * neueste Stand. Ohne Netz wird es von selbst erneut versucht.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { Auftrag, Vorlage } from "@/lib/schule/typen";
import { VORLAGE_NACHRICHT, type VorlageNachricht, type VorlageTeil } from "../AuftragKontext";
import { anfrage } from "../ui";
import { bewache } from "./verlassen";

export type VorlageStand = "gespeichert" | "wartet" | "speichert" | "fehler";

const PAUSE = 800;
const ERNEUT = 5000;
const FRIST = 25000;

const schluessel = (t: VorlageTeil) => (t.teil === "board" ? `board:${t.tid}` : "recall");

export function useVorlage(id: string, a: Auftrag | null) {
  // null = Auftrag noch nicht geladen; danach gilt der zuletzt gespeicherte Stand
  const [v, setV] = useState<{ v: Vorlage | undefined } | null>(null);
  if (v === null && a) setV({ v: a.vorlage });
  const [stand, setStand] = useState<VorlageStand>("gespeichert");
  const [meldung, setMeldung] = useState<string | null>(null);

  const offen = useRef(new Map<string, VorlageTeil>());
  const timer = useRef(0);
  const laeuft = useRef<Promise<void> | null>(null);
  const sendenRef = useRef<() => Promise<boolean>>(() => Promise.resolve(true));

  const senden = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(timer.current);
    while (laeuft.current) await laeuft.current;
    if (!offen.current.size) return true;
    const lauf = (async () => {
      setStand("speichert");
      for (const [k, teil] of [...offen.current]) {
        const r = await anfrage<{ vorlage: Vorlage | null }>(`/api/schule/auftraege/${id}/vorlage`, { method: "PUT", json: teil, frist: FRIST });
        if (!r.ok) {
          setStand("fehler");
          setMeldung(r.fehler);
          // ungültig oder zu groß: Erneut senden hilft nicht – erst die nächste Änderung
          if (r.status === 400 || r.status === 413) {
            if (offen.current.get(k) === teil) offen.current.delete(k);
          } else timer.current = window.setTimeout(() => void sendenRef.current(), ERNEUT);
          return;
        }
        if (offen.current.get(k) === teil) offen.current.delete(k);
        setV({ v: r.daten.vorlage ?? undefined });
      }
      setMeldung(null);
      setStand(offen.current.size ? "wartet" : "gespeichert");
      if (offen.current.size) timer.current = window.setTimeout(() => void sendenRef.current(), PAUSE);
    })();
    laeuft.current = lauf;
    await lauf;
    laeuft.current = null;
    return !offen.current.size;
  }, [id]);
  useEffect(() => {
    sendenRef.current = senden;
  }, [senden]);

  const merken = useCallback((t: VorlageTeil) => {
    offen.current.set(schluessel(t), t);
    setStand("wartet");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void sendenRef.current(), PAUSE);
  }, []);

  // Nachrichten aus dem Projekttool (nur von dieser Seite)
  useEffect(() => {
    const an = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const d = ev.data as Partial<VorlageNachricht> | null;
      if (!d || d.art !== VORLAGE_NACHRICHT) return;
      if (d.teil === "board" && typeof d.tid === "string") merken({ teil: "board", tid: d.tid, board: typeof d.board === "string" ? d.board : null });
      else if (d.teil === "recall" && d.recall && typeof d.recall === "object") merken({ teil: "recall", recall: d.recall });
    };
    window.addEventListener("message", an);
    return () => window.removeEventListener("message", an);
  }, [merken]);

  // Abmelden und Links in der App: erst speichern
  useEffect(() => bewache({ haengt: false, sichern: () => sendenRef.current() }), []);
  useEffect(() => {
    const warn = (ev: BeforeUnloadEvent) => {
      if (offen.current.size) ev.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.clearTimeout(timer.current);
    };
  }, []);

  /** Teil der Vorlage leeren und gleich speichern; true = gespeichert */
  const leeren = useCallback(
    (t: VorlageTeil["teil"], tid?: string) => {
      merken(t === "board" ? { teil: "board", tid: tid ?? "", board: null } : { teil: "recall", recall: { woerter: [], karten: [] } });
      return senden();
    },
    [merken, senden],
  );

  return { vorlage: v?.v, stand, meldung, senden, leeren };
}

export type VorlageSpeicher = ReturnType<typeof useVorlage>;
