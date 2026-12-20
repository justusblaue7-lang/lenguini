"use client";

/**
 * Zwei Fassungen derselben Arbeit: Auf einem anderen Gerät (oder in einem zweiten Tab) ist Neueres
 * entstanden, und hier liegt Ungespeichertes. Die lernende Person sieht beides und entscheidet –
 * ungefragt wird nichts ersetzt. Dazu die Texte zum Speichern für Aufgabe und Whiteboard.
 */

import Image from "next/image";
import { useEffect, useState } from "react";
import type { SpeicherZustand, Speicherfehler, Teil, Wahl } from "@/lib/schule/abgleich";
import { renderBoard, type BoardDoc } from "@/components/situation-rooms/whiteboard/model";
import { useRoomLang, useRoomT, useRoomTv } from "@/components/situation-rooms/room-t";
import { useAuftrag } from "./AuftragKontext";

/** kurzer Text zum Speichern und, wenn etwas zu tun ist, die Erklärung dazu */
export function useSpeicherText() {
  const t = useRoomT();
  return (z: SpeicherZustand | null, f: Speicherfehler | null): { text: string; problem?: string } | null => {
    if (!z) return null;
    const nicht = t("Nicht gespeichert", "Not saved");
    if (z === "speichert") return { text: t("Speichert …", "Saving …") };
    if (z === "gespeichert") return { text: t("Gespeichert", "Saved") };
    if (z === "offline") return { text: t("Offline – wird nachgeholt", "Offline – will sync later") };
    if (z === "aktualisiert") return { text: t("Stand vom anderen Gerät geladen", "Loaded from your other device") };
    if (z === "veraltet")
      return {
        text: t("Neuere Fassung vorhanden", "Newer version available"),
        problem: t("Auf einem anderen Gerät hast du hier schon weitergearbeitet. Schließ das Whiteboard kurz, dann wird die neuere Fassung geladen.", "You’ve already continued this on another device. Close the whiteboard for a moment and the newer version will load."),
      };
    if (z === "konflikt")
      return {
        text: t("Zwei Fassungen", "Two versions"),
        problem: t("Hiervon gibt es zwei Fassungen. Entscheide in der Aufgabe, welche gelten soll.", "There are two versions of this. Decide in the task which one to keep."),
      };
    const warum: Record<Speicherfehler, string> = {
      "zu groß": t("Das Whiteboard ist zu groß zum Speichern. Nimm bitte ein paar Bilder heraus.", "The whiteboard is too large to save. Please remove a few images."),
      bestanden: t("Diese Aufgabe ist schon bestanden. Änderungen werden nicht mehr gespeichert.", "This task has already been passed. Changes are no longer saved."),
      entfernt: t("Deine Lehrkraft hat diese Aufgabe entfernt. Änderungen werden nicht mehr gespeichert.", "Your teacher has removed this task. Changes are no longer saved."),
      abgemeldet: t("Du bist auf diesem Gerät nicht mehr angemeldet. Geh zurück zur Übersicht.", "You’re no longer signed in on this device. Go back to the overview."),
      fehler: t("Das Speichern hat nicht geklappt. Schreib weiter – dann wird es noch einmal versucht.", "Saving didn’t work. Keep going – it will be tried again."),
    };
    return { text: nicht, problem: warum[f ?? "fehler"] };
  };
}

const KNOPF = "rounded-[2px] px-3 py-1.5 text-[0.8rem] font-semibold transition-colors disabled:opacity-55";

export function Fassungen({ tid }: { tid: string }) {
  const t = useRoomT();
  const tv = useRoomTv();
  const lang = useRoomLang();
  const au = useAuftrag();
  const k = au?.konflikt(tid) ?? null;
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<"offline" | "zu groß" | null>(null);
  // das Whiteboard vom anderen Gerät zum Vergleichen
  const [andere, setAndere] = useState<{ doc: BoardDoc; at: number } | null>(null);
  const andereFassung = au?.andereFassung;
  const boardAt = k?.board?.at ?? 0;
  useEffect(() => {
    if (!andereFassung || !boardAt) return;
    let alive = true;
    void andereFassung(tid).then((x) => {
      if (alive && x) setAndere(x);
    });
    return () => {
      alive = false;
    };
  }, [andereFassung, tid, boardAt]);

  if (!au || !k) return null;

  const wann = (at: number) => new Date(at).toLocaleString(lang === "en" ? "en-GB" : lang, { weekday: "long", hour: "2-digit", minute: "2-digit" });
  const waehle = async (teil: Teil, wahl: Wahl, gesehen: number) => {
    setBusy(true);
    setFehler(null);
    setFehler(await au.loesen(tid, teil, wahl, gesehen));
    setBusy(false);
  };
  const knoepfe = (teil: Teil, gesehen: number) => (
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => void waehle(teil, "beide", gesehen)} className={`${KNOPF} bg-[#F26A21] text-white hover:bg-[#C65220]`}>
        {t("Beide zusammen", "Keep both")}
      </button>
      <button type="button" disabled={busy} onClick={() => void waehle(teil, "diese", gesehen)} className={`${KNOPF} bg-[#1C120C]/8 hover:bg-[#1C120C]/14`}>
        {t("Nur die von hier", "Only the one here")}
      </button>
      <button type="button" disabled={busy} onClick={() => void waehle(teil, "andere", gesehen)} className={`${KNOPF} bg-[#1C120C]/8 hover:bg-[#1C120C]/14`}>
        {t("Nur die andere", "Only the other one")}
      </button>
    </div>
  );

  return (
    <div role="alert" className="mt-3 border-l-2 border-[#A3360F] bg-[#FFF4EA] px-3 py-2.5 text-[0.86rem] leading-[1.45]">
      {k.text && (
        <div>
          <p className="font-semibold">{t("Deine Antwort gibt es in zwei Fassungen", "There are two versions of your answer")}</p>
          <p className="mt-0.5 text-[#4A2A18]">{tv("Auf einem anderen Gerät oder in einem zweiten Tab hast du das hier gespeichert ({zeit}):", "On another device or in a second tab you saved this ({zeit}):", { zeit: wann(k.text.at) })}</p>
          <p lang={au.a.sprache} className="mt-2 max-h-40 overflow-y-auto whitespace-pre-line rounded-[2px] border border-[#1C120C]/12 bg-white px-2.5 py-2">
            {k.text.t}
          </p>
          <p className="mt-2 text-[#4A2A18]">{t("Unten steht die Fassung von hier. Welche soll gelten?", "Below is the version from here. Which one do you want to keep?")}</p>
          {knoepfe("text", k.text.at)}
        </div>
      )}
      {k.board && (
        <div className={k.text ? "mt-4 border-t border-[#1C120C]/10 pt-3" : undefined}>
          <p className="font-semibold">{t("Dein Whiteboard gibt es in zwei Fassungen", "There are two versions of your whiteboard")}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <BoardBild doc={au.board(tid)} titel={t("Von hier", "From here")} />
            <BoardBild doc={andere?.doc ?? null} titel={tv("Die andere, {zeit}", "The other one, {zeit}", { zeit: wann(andere?.at ?? k.board.at) })} />
          </div>
          <p className="mt-2 text-[#4A2A18]">{t("Welche soll gelten?", "Which one do you want to keep?")}</p>
          {knoepfe("board", andere?.at ?? k.board.at)}
        </div>
      )}
      {fehler && (
        <p className="mt-2 font-semibold text-[#A3360F]">
          {fehler === "offline"
            ? t("Keine Verbindung zum Schulserver. Versuch es gleich noch einmal.", "No connection to the school server. Please try again in a moment.")
            : t("Beide zusammen sind zu lang. Bitte entscheide dich für eine.", "Both together are too long. Please choose one.")}
        </p>
      )}
    </div>
  );
}

function BoardBild({ doc, titel }: { doc: BoardDoc | null; titel: string }) {
  const [src, setSrc] = useState<string | null>(null);
  // der Inhalt zählt, nicht das Objekt (es entsteht bei jedem Zeichnen neu)
  const inhalt = doc ? JSON.stringify(doc.items) : null;
  useEffect(() => {
    if (inhalt === null) return;
    let alive = true;
    void renderBoard({ v: 1, items: JSON.parse(inhalt) as BoardDoc["items"] }, 520, 340, { pad: 22, background: "#FFFFFF" })
      .then((cv) => {
        if (alive) setSrc(cv?.toDataURL("image/png") ?? null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [inhalt]);
  return (
    <figure>
      <div className="aspect-[52/34] overflow-hidden rounded-[2px] border border-[#1C120C]/15 bg-white">{src && <Image src={src} alt={titel} width={520} height={340} unoptimized className="h-full w-full object-contain" />}</div>
      <figcaption className="mt-1 text-[0.76rem] font-semibold leading-tight text-[#1C120C]/65">{titel}</figcaption>
    </figure>
  );
}
