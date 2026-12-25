"use client";

/**
 * Projektmodus im Auftrag einer Lehrkraft: Schreiben mit Speichern auf dem Schulserver (Wortzähler,
 * Stand, zwei Fassungen, Rückmeldung) und darunter die Abgabe. Die Sprachaufnahmen bleiben auf dem
 * Gerät (ProjektModus).
 */

import { woerterIn } from "@/lib/schule/typen";
import { useRoomT, useRoomTv } from "@/components/situation-rooms/room-t";
import { useAuftrag, type AbgabeTeile } from "./AuftragKontext";
import { useAbgabe, useStatusText } from "./AuftragKarte";
import { Fassungen, useSpeicherText } from "./Fassungen";

export function AuftragSchreiben({ tid }: { tid: string }) {
  const t = useRoomT();
  const tv = useRoomTv();
  const au = useAuftrag();
  const speicherText = useSpeicherText();
  if (!au) return null;
  const q = au.quelle(tid);
  const st = au.status[tid] ?? "open";
  const text = au.text(tid);
  const n = woerterIn(text);
  const soll = q?.woerter ?? 0;
  const rm = au.rueckmeldung(tid);
  const darf = !au.vorschau && au.a.offen && st !== "approved";
  const konflikt = au.konflikt(tid);
  const speicher = speicherText(au.zustand(tid), au.fehler(tid));
  return (
    <>
      {rm && (
        <div className="mt-2 border-l-2 border-[#F26A21] bg-[#FFF4EA] px-3 py-2">
          <p className="text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-[#C65220]">{t("Rückmeldung deiner Lehrkraft", "Feedback from your teacher")}</p>
          <p lang="de" className="mt-1 whitespace-pre-line text-[0.88rem] leading-[1.45] text-[#3A2216]">
            {rm.text}
          </p>
        </div>
      )}
      {konflikt && <Fassungen tid={tid} />}
      <textarea
        aria-label={t("Dein Ergebnis", "Your result")}
        lang={au.a.sprache}
        value={text}
        readOnly={!darf && !au.vorschau}
        disabled={au.vorschau}
        onChange={(e) => au.setText(tid, e.target.value)}
        maxLength={20000}
        spellCheck={false}
        autoCorrect="off"
        placeholder={au.vorschau ? t("Vorschau: Hier schreiben die Lernenden ihr Ergebnis.", "Preview: students write their result here.") : t("Halte hier dein Ergebnis fest …", "Write down your result here …")}
        className="mt-2 block min-h-[12rem] w-full flex-1 resize-none rounded-[2px] border border-[#1C120C]/15 bg-white px-3.5 py-3 text-base leading-[1.55] text-[#1C120C] outline-none focus:border-[#F26A21] disabled:bg-[#1C120C]/4 read-only:bg-[#1C120C]/4"
      />
      <div className="mb-1 mt-1.5 flex items-center justify-between gap-3 text-[0.74rem] text-[#1C120C]/55">
        <span>{soll ? tv("{n} von etwa {soll} Wörtern", "{n} of about {soll} words", { n, soll }) : tv("{n} Wörter", "{n} words", { n })}</span>
        <span aria-live="polite" className={speicher?.problem ? "font-semibold text-[#A3360F]" : undefined}>
          {speicher?.text}
        </span>
      </div>
      {speicher?.problem && !konflikt && <p className="mb-1 text-[0.8rem] leading-snug text-[#A3360F]">{speicher.problem}</p>}
    </>
  );
}

/** `teile`: was laut „Mein Ergebnis“ mitgeht (Whiteboard-Bild, Zusammenfassung des Modells) */
export function AuftragAbgabe({ tid, teile }: { tid: string; teile: AbgabeTeile }) {
  const t = useRoomT();
  const au = useAuftrag();
  const statusText = useStatusText();
  const { busy, meldung, abgeben, fehlerText } = useAbgabe(tid, teile);
  if (!au) return null;
  const st = au.status[tid] ?? "open";
  const [label, cls] = statusText(st);
  const fertig = st === "approved";
  const darf = !au.vorschau && au.a.offen && !fertig;
  const neu = st === "submitted" && au.neuSeitAbgabe(tid);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={`rounded-[2px] px-2 py-1 text-[0.74rem] font-semibold ${cls}`}>{label}</span>
        {darf && (st !== "submitted" || neu) && (
          <button type="button" onClick={abgeben} disabled={busy} className="rounded-[2px] bg-[#F26A21] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#C65220] disabled:opacity-60">
            {st === "submitted" || st === "revise" ? t("Neu abgeben", "Submit again") : t("Abgeben", "Submit")}
          </button>
        )}
      </div>
      {teile.modell && au.a.modell.an && darf && <p className="mt-2 text-[0.78rem] leading-snug text-[#1C120C]/60">{t("Beim Abgeben bekommt deine Lehrkraft dazu eine kurze Zusammenfassung von dem, was du im Modell gemacht hast.", "When you submit, your teacher also gets a short summary of what you did in the model.")}</p>}
      {!au.a.offen && !fertig && <p className="mt-2 text-[0.8rem] text-[#8F3A1F]">{t("Deine Lehrkraft hat die Abgabe geschlossen.", "Your teacher has closed submissions.")}</p>}
      {au.vorschau && <p className="mt-2 text-[0.8rem] text-[#1C120C]/55">{t("Vorschau: Lernende geben hier ab.", "Preview: students submit here.")}</p>}
      {meldung && meldung !== "ok" && (
        <p role="alert" className="mt-2 text-[0.82rem] leading-snug text-[#A3360F]">
          {fehlerText[meldung]}
        </p>
      )}
      {meldung === "ok" && st === "submitted" && <p className="mt-2 text-[0.82rem] text-[#4f6a44]">{t("Abgegeben. Deine Lehrkraft sieht jetzt deine Arbeit.", "Submitted. Your teacher can now see your work.")}</p>}
    </div>
  );
}
