"use client";

/**
 * Auftrag laden und automatisch speichern. Gespeichert wird immer nacheinander und mit der Version,
 * auf der die Änderungen beruhen: Hat inzwischen ein anderes Fenster oder Gerät gespeichert,
 * überschreibt die Seite nichts, sondern fragt nach. Ohne Netz oder mit abgelaufener Anmeldung
 * bleiben die Änderungen hier und werden von selbst erneut gespeichert.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { neueIdBrowser } from "@/lib/schule/id";
import { auftragEingabe } from "@/lib/schule/pruefen";
import type { Auftrag, AuftragEingabe } from "@/lib/schule/typen";
import { anfrage } from "../ui";
import { bewache } from "./verlassen";

export type Eingabe = AuftragEingabe;
export type Aendere = (f: (x: Eingabe) => Eingabe) => void;
export type Stand = "gespeichert" | "wartet" | "speichert" | "ungueltig" | "fehler" | "konflikt";

const eingabeVon = (a: Auftrag): Eingabe => ({
  titel: a.titel,
  klasse: a.klasse,
  raum: a.raum,
  sprache: a.sprache,
  aufgaben: a.aufgaben,
  whiteboard: a.whiteboard,
  modell: a.modell,
  offen: a.offen,
  bis: a.bis,
  aufbewahrung: a.aufbewahrung,
});

/** Pause nach dem Tippen, dann speichern; nach einem Fehler erst nach 4, 8, 16 … höchstens 60 s erneut */
const TIPP_PAUSE = 900;
const ERNEUT_MIN = 4000;
const ERNEUT_MAX = 60000;
/** hängt eine Anfrage länger, gilt sie als gescheitert (wackliges WLAN) */
const FRIST = 25000;
/** Anfragen, die das Schließen des Tabs überleben (keepalive), dürfen höchstens 64 KB groß sein */
const KEEPALIVE_MAX = 60000;

export function useAuftragBearbeiten(id: string) {
  const [a, setAuftrag] = useState<Auftrag | null>(null);
  const [e, setE] = useState<Eingabe | null>(null);
  const [ladeFehler, setLadeFehler] = useState<string | null>(null);
  const [stand, setStand] = useState<Stand>("gespeichert");
  const [meldung, setMeldung] = useState<string | null>(null);
  /** Fassung des anderen Fensters, solange der Konflikt offen ist */
  const [andere, setAndere] = useState<Auftrag | null>(null);
  const [version, setVersion] = useState(0);

  // aktueller Inhalt (auch zwischen zwei Renderläufen) und Zähler der Änderungen
  const eRef = useRef<Eingabe | null>(null);
  const zuletzt = useRef({ geaendert: 0, gesichert: 0 });
  /** worauf der Inhalt hier beruht (Version, letzter Titel) und die Kennung dieses Fensters */
  const basis = useRef({ stand: 0, titel: "", fenster: "", nr: 0 });
  const konflikt = useRef(false);
  const kette = useRef<Promise<unknown>>(Promise.resolve());
  const erneut = useRef({ timer: 0, warten: ERNEUT_MIN });
  const sichernRef = useRef<() => Promise<boolean>>(() => Promise.resolve(true));

  /** Antworten können sich überholen (Speichern und Hochladen gleichzeitig): die jüngere gilt */
  const setA = useCallback((neu: Auftrag) => setAuftrag((alt) => (alt && alt.geaendert > neu.geaendert ? alt : neu)), []);

  const beruhtAuf = useCallback((x: Auftrag) => {
    basis.current.stand = x.stand ?? 0;
    basis.current.titel = x.titel;
  }, []);

  useEffect(() => {
    let alive = true;
    void anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${id}`).then((r) => {
      if (!alive) return;
      if (!r.ok) return setLadeFehler(r.status === 404 ? "Diesen Auftrag gibt es nicht (mehr) – oder er gehört einer anderen Lehrkraft." : r.fehler);
      beruhtAuf(r.daten.auftrag);
      eRef.current = eingabeVon(r.daten.auftrag);
      setA(r.daten.auftrag);
      setE(eRef.current);
    });
    return () => {
      alive = false;
    };
  }, [id, setA, beruhtAuf]);

  const aendere = useCallback<Aendere>((f) => {
    if (!eRef.current) return;
    eRef.current = f(eRef.current);
    setE(eRef.current);
    zuletzt.current.geaendert++;
    // im Konflikt bleibt die Frage stehen; die Änderung kommt nach der Antwort mit
    setStand((s) => (s === "konflikt" ? s : "wartet"));
    setVersion((v) => v + 1);
  }, []);

  /** einmal speichern, falls es etwas zu speichern gibt; true = alles auf dem Server */
  const einmal = useCallback(async (): Promise<boolean> => {
    const nr = zuletzt.current.geaendert;
    if (!eRef.current || konflikt.current) return false;
    if (nr === zuletzt.current.gesichert) return true;
    const b = basis.current;
    // ein gerade geleerter Titel hält das Speichern nicht auf – bis zum neuen gilt der alte
    const x: Eingabe = { ...eRef.current, titel: eRef.current.titel.trim() || b.titel };
    window.clearTimeout(erneut.current.timer);
    try {
      auftragEingabe(x);
    } catch (err) {
      setStand("ungueltig");
      setMeldung(err instanceof Error ? err.message : "Bitte Eingaben prüfen");
      return false;
    }
    setStand("speichert");
    b.fenster ||= neueIdBrowser();
    const r = await anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${id}`, {
      method: "PUT",
      json: x,
      headers: { "x-stand": String(b.stand), "x-fenster": `${b.fenster}.${++b.nr}` },
      keepalive: new Blob([JSON.stringify(x)]).size < KEEPALIVE_MAX,
      frist: FRIST,
    });
    if (r.ok) {
      erneut.current.warten = ERNEUT_MIN;
      beruhtAuf(r.daten.auftrag);
      zuletzt.current.gesichert = nr;
      setA(r.daten.auftrag);
      setMeldung(null);
      // inzwischen weiter getippt? dann folgt gleich die nächste Speicherung
      setStand(zuletzt.current.geaendert === nr ? "gespeichert" : "wartet");
      return true;
    }
    if (r.status === 409) {
      konflikt.current = true;
      setAndere((r.daten as { auftrag?: Auftrag } | null)?.auftrag ?? null);
      setMeldung(null);
      setStand("konflikt");
      return false;
    }
    if (r.status === 400) {
      setStand("ungueltig");
      setMeldung(r.fehler);
      return false;
    }
    setStand("fehler");
    if (r.status === 404) {
      setMeldung("Diesen Auftrag gibt es nicht mehr.");
      return false;
    }
    setMeldung(
      r.status === 401
        ? "Ihre Anmeldung ist abgelaufen. Melden Sie sich in einem neuen Tab an – Ihre Änderungen bleiben hier und werden dann gespeichert."
        : r.status === 0
          ? "Keine Verbindung zum Schulserver. Ihre Änderungen bleiben hier und werden gespeichert, sobald die Verbindung wieder steht."
          : `${r.fehler} Es wird automatisch erneut versucht.`,
    );
    const w = erneut.current;
    w.timer = window.setTimeout(() => void sichernRef.current(), w.warten);
    w.warten = Math.min(ERNEUT_MAX, w.warten * 2);
    return false;
  }, [id, setA, beruhtAuf]);

  /** Speichern anstoßen; wartet laufende Speicherungen ab, damit nie zwei zugleich unterwegs sind */
  const sichern = useCallback((): Promise<boolean> => {
    const p = kette.current.then(einmal, einmal);
    kette.current = p;
    return p;
  }, [einmal]);
  useEffect(() => {
    sichernRef.current = sichern;
  }, [sichern]);

  // nach einer kurzen Tipp-Pause
  useEffect(() => {
    if (!version) return;
    const t = window.setTimeout(() => void sichern(), TIPP_PAUSE);
    return () => window.clearTimeout(t);
  }, [version, sichern]);

  // Tab gewechselt, wieder online: nicht auf Pause oder Wartezeit warten
  useEffect(() => {
    const gleich = () => {
      if (zuletzt.current.geaendert !== zuletzt.current.gesichert) void sichern();
    };
    window.addEventListener("online", gleich);
    document.addEventListener("visibilitychange", gleich);
    return () => {
      window.removeEventListener("online", gleich);
      document.removeEventListener("visibilitychange", gleich);
      // Seite verlassen (z. B. „Alle Aufträge“): Offenes noch speichern
      gleich();
    };
  }, [sichern]);

  // Tab schließen mit Ungespeichertem: der Browser fragt nach. Links in der App fragen nur, wenn
  // das Speichern gerade nicht geht – sonst speichert das Verlassen selbst.
  const offen = stand !== "gespeichert";
  const haengt = stand === "ungueltig" || stand === "fehler" || stand === "konflikt";
  useEffect(() => {
    if (!offen) return;
    const warn = (ev: BeforeUnloadEvent) => {
      ev.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    const frei = bewache({ haengt, sichern });
    return () => {
      window.removeEventListener("beforeunload", warn);
      frei();
    };
  }, [offen, haengt, sichern]);

  /**
   * Konflikt entscheiden: die andere Fassung laden oder die eigene behalten. Die eigene ersetzt nur
   * die Fassung, die in der Frage zu sehen war – gibt es inzwischen eine noch neuere, wird erneut gefragt.
   */
  const loesen = useCallback(
    async (wahl: "andere" | "meine") => {
      let x = andere;
      if (wahl === "andere" || !x) {
        const r = await anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${id}`, { frist: FRIST });
        if (!r.ok) return setMeldung(r.status === 401 ? "Ihre Anmeldung ist abgelaufen. Melden Sie sich in einem neuen Tab an und wählen Sie dann noch einmal." : r.fehler);
        x = r.daten.auftrag;
      }
      konflikt.current = false;
      beruhtAuf(x);
      setAndere(null);
      setMeldung(null);
      setA(x);
      if (wahl === "andere") {
        eRef.current = eingabeVon(x);
        setE(eRef.current);
        zuletzt.current.gesichert = zuletzt.current.geaendert;
        setStand("gespeichert");
      } else await sichern();
    },
    [id, andere, sichern, setA, beruhtAuf],
  );

  return { a, e, setA, aendere, stand, meldung, andere, ladeFehler, sichern, loesen };
}
