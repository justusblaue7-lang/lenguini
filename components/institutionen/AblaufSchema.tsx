"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";

/**
 * „Für Lehrkräfte“: der Ablauf eines Auftrags als Fließschema mit zwei Bahnen – links die Lehrkraft,
 * rechts die Lernenden. Die Übergaben (Link · QR-Code, Abgabe, Rückmeldung) stehen an den Pfeilen.
 * Jeder Schritt ist ein Video (public/videos/lehrkraefte); das Schema ist zugleich die Kapitelwahl des
 * Players: Klick spielt den Schritt, am Ende läuft der nächste von selbst. Erreichte Pfeile werden orange.
 * Ein einziges <video> für alle Schritte – so darf Safari nach dem ersten Klick auch die folgenden mit Ton starten.
 */

type Bahn = "alle" | "lk" | "ll";
interface Schritt {
  datei: string;
  bahn: Bahn;
  titel: string;
  text: string;
  /** Beschriftung des Pfeils, der zu diesem Schritt führt */
  uebergabe?: string;
}

const MITTE: Record<Bahn, number> = { alle: 50, lk: 25, ll: 75 };
const ORDNER = "/videos/lehrkraefte/";

export function AblaufSchema() {
  const t = useT();
  const schritte: Schritt[] = [
    {
      datei: "1-intro",
      bahn: "alle",
      titel: t("Der Raum", "The room"),
      text: t(
        "Das Politik-Bankett ist ein begehbarer 3D-Raum. Lernende können im Sprachenunterricht Themen rund um Politik projektorientiert bearbeiten. Tools wie das Whiteboard, das Bücherregal, Active Recall und das Stadtparlament schaffen Gestaltungsmöglichkeiten für individuelle Projektaufträge.",
        "The Political banquet is a 3D room you can walk through. In language lessons, learners can work on political topics through projects. Tools such as the whiteboard, the bookshelf, Active Recall and the city council open up room for individual project assignments.",
      ),
    },
    {
      datei: "2-projekt-anlegen",
      bahn: "lk",
      titel: t("Auftrag anlegen", "Create an assignment"),
      text: t(
        "Titel, Lerngruppe, Raum und Zielsprache wählen. Danach schreiben Sie das erste Projekt und probieren es rechts sofort so aus, wie Lernende es sehen.",
        "Choose a title, class, room and target language. Then write the first project and try it out on the right, exactly as learners will see it.",
      ),
    },
    {
      datei: "3-projekt-festlegen",
      bahn: "lk",
      titel: t("Projekt festlegen", "Set up the project"),
      text: t(
        "Operator und Gegenstand bestimmen, Vokabeln für den Recall und eine Mindmap als Vorlage anlegen, Whiteboard und Stadtparlament für den Raum freischalten.",
        "Set the operator and the object, add vocabulary for Recall and a mind map as a template, and switch on the whiteboard and the city council for the room.",
      ),
    },
    {
      datei: "4-lernende-bearbeitung",
      bahn: "ll",
      titel: t("Im Raum arbeiten", "Work in the room"),
      text: t(
        "Die Lernenden öffnen den Auftrag per Link oder QR-Code, ohne Konto. Im Stadtparlament beschließen sie Maßnahmen und setzen einen eigenen Antrag auf die Karte.",
        "Learners open the assignment by link or QR code, without an account. In the city council they pass measures and place a motion of their own on the map.",
      ),
      uebergabe: t("Link · QR-Code", "Link · QR code"),
    },
    {
      datei: "5-abgabe",
      bahn: "ll",
      titel: t("Ergebnis abgeben", "Hand in the result"),
      text: t(
        "Mindmap auf dem Whiteboard, Vokabeln im Recall, Markierungen im Bücherregal und ein Text in der Zielsprache: Alles wird zu einer Abgabe zusammengefasst.",
        "A mind map on the whiteboard, vocabulary in Recall, highlights on the bookshelf and a text in the target language: everything is combined into one submission.",
      ),
    },
    {
      datei: "6-lehrkraft-ansicht",
      bahn: "lk",
      titel: t("Abgabe zurückmelden", "Give feedback"),
      text: t(
        "Neue Abgaben sind markiert. Sie lesen Text, Mindmap und Parlamentsprotokoll und schreiben eine Rückmeldung: bestanden oder überarbeiten.",
        "New submissions are marked. You read the text, the mind map and the council record and write feedback: passed or revise.",
      ),
      uebergabe: t("Abgabe", "Submission"),
    },
  ];
  const bahnName: Record<Bahn, string> = {
    alle: t("Politik-Bankett", "Political banquet"),
    lk: t("Lehrkraft", "Teacher"),
    ll: t("Lernende", "Learners"),
  };
  const letzter = schritte.length - 1;

  const [aktiv, setAktiv] = useState(0);
  const [spielt, setSpielt] = useState(false);
  const [anteil, setAnteil] = useState(0);
  const [erreicht, setErreicht] = useState<ReadonlySet<number>>(() => new Set());
  const [fertig, setFertig] = useState<ReadonlySet<number>>(() => new Set());
  const video = useRef<HTMLVideoElement>(null);
  const buehne = useRef<HTMLDivElement>(null);
  const starten = useRef(false);

  const dazu = (set: ReadonlySet<number>, i: number) => (set.has(i) ? set : new Set(set).add(i));

  // neuer Schritt: das <video> lädt die neue Quelle über `src`; nach Klick oder Videoende gleich abspielen
  useEffect(() => {
    const v = video.current;
    if (!v || !starten.current) return;
    starten.current = false;
    void v.play().catch(() => {});
  }, [aktiv]);

  const waehle = (i: number, ausSchema: boolean) => {
    const v = video.current;
    if (i === aktiv) {
      if (v) void (v.paused ? v.play().catch(() => {}) : v.pause());
    } else {
      starten.current = true;
      setAnteil(0);
      setAktiv(i);
    }
    // schmale Bildschirme: der Player steht über dem Schema – dorthin scrollen, falls er nicht zu sehen ist
    const b = buehne.current;
    if (ausSchema && b && window.matchMedia("(max-width: 1023px)").matches && b.getBoundingClientRect().top < 0) {
      const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      b.scrollIntoView({ behavior: ruhig ? "auto" : "smooth", block: "start" });
    }
  };

  const s = schritte[aktiv];

  return (
    <section aria-labelledby="ablauf-titel" className="mt-12 border-t border-[#8F3A1F]/16 pt-10 sm:mt-16 sm:pt-14">
      <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B8400E]">{t("Ablauf", "How it works")}</p>
          <h2 id="ablauf-titel" className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">
            {t("Ein Auftrag in sechs Schritten", "One assignment in six steps")}
          </h2>
      </div>

      <div className="mt-8 grid gap-8 sm:mt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-12">
        {/* Fließschema */}
        <div className="relative order-2 border border-[#8F3A1F]/16 lg:order-1">
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-[#8F3A1F]/22" />
          <div className="relative grid grid-cols-2 border-b border-[#8F3A1F]/16 bg-[#F4ECE0]">
            <p className="px-3 py-3 text-center text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[#6B3B24] sm:px-4">{bahnName.lk}</p>
            <p className="px-3 py-3 text-center text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[#6B3B24] sm:px-4">{bahnName.ll}</p>
          </div>
          <ol className="relative pb-6 pt-5">
            {schritte.map((x, i) => (
              <li key={x.datei}>
                {i > 0 && <Pfeil von={MITTE[schritte[i - 1].bahn]} nach={MITTE[x.bahn]} label={x.uebergabe} an={erreicht.has(i)} />}
                <div className={x.bahn === "alle" ? "mx-auto w-[68%]" : x.bahn === "lk" ? "w-1/2 px-2 sm:px-3" : "ml-[50%] w-1/2 px-2 sm:px-3"}>
                  <Knoten
                    nr={i + 1}
                    titel={x.titel}
                    aktiv={i === aktiv}
                    spielt={i === aktiv && spielt}
                    fertig={fertig.has(i)}
                    anteil={i === aktiv ? anteil : 0}
                    laeuft={t("läuft", "playing")}
                    onClick={() => waehle(i, true)}
                  />
                </div>
              </li>
            ))}
            <li>
              <Pfeil von={MITTE.lk} nach={MITTE.ll} label={t("Rückmeldung", "Feedback")} an={fertig.has(letzter)} />
              <div className="ml-[50%] w-1/2 px-2 sm:px-3">
                <p className={`rounded-[2px] border border-dashed px-3 py-2.5 text-[0.85rem] leading-snug ${fertig.has(letzter) ? "border-[#B8400E]/60 text-[#1C120C]" : "border-[#8F3A1F]/30 text-[#6B3B24]"}`}>
                  {t("Lernende lesen die Rückmeldung im Raum", "Learners read the feedback in the room")}
                </p>
              </div>
            </li>
          </ol>
        </div>

        {/* Bühne: Player und Text zum gewählten Schritt */}
        <div ref={buehne} className="order-1 scroll-mt-20 lg:sticky lg:top-24 lg:order-2">
          <div className="overflow-hidden rounded-[3px] border border-[#8F3A1F]/16 bg-[#1C120C]">
            <video
              ref={video}
              src={`${ORDNER}${s.datei}.mp4`}
              poster={`${ORDNER}${s.datei}.jpg`}
              controls
              playsInline
              preload="metadata"
              aria-label={`${aktiv + 1}. ${s.titel}`}
              className="block aspect-[1440/936] w-full"
              onPlay={() => {
                setSpielt(true);
                setErreicht((e) => dazu(e, aktiv));
              }}
              onPause={() => setSpielt(false)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (!v.duration) return;
                const a = v.currentTime / v.duration;
                setAnteil(a);
                if (a > 0.95) setFertig((f) => dazu(f, aktiv));
              }}
              onEnded={() => {
                setFertig((f) => dazu(f, aktiv));
                if (aktiv < letzter) waehle(aktiv + 1, false);
              }}
            />
          </div>
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
            <div className="max-w-xl" aria-live="polite">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B8400E]">
                {t("Schritt", "Step")} {aktiv + 1} / {schritte.length} · {bahnName[s.bahn]}
              </p>
              <h3 className="mt-2 text-xl font-semibold leading-tight tracking-[-0.02em] sm:text-2xl">{s.titel}</h3>
              <p className="mt-2 text-base leading-7 text-[#6B3B24]">{s.text}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => waehle(aktiv - 1, false)}
                disabled={aktiv === 0}
                className="h-10 rounded-[2px] border border-[#8F3A1F]/25 px-4 text-sm font-semibold text-[#6B3B24] transition-colors hover:border-[#8F3A1F]/55 disabled:cursor-default disabled:opacity-40"
              >
                ← {t("Zurück", "Back")}
              </button>
              <button
                type="button"
                onClick={() => waehle(aktiv + 1, false)}
                disabled={aktiv === letzter}
                className="h-10 rounded-[2px] bg-[#1C120C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#3A271C] disabled:cursor-default disabled:opacity-40"
              >
                {t("Weiter", "Next")} →
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Pfeil zwischen zwei Schritten; `von`/`nach` = Mitte der Bahn in Prozent. Bahnwechsel als Winkel mit Beschriftung. */
function Pfeil({ von, nach, label, an }: { von: number; nach: number; label?: string; an: boolean }) {
  const linie = an ? "border-[#B8400E]" : "border-[#8F3A1F]/35";
  return (
    <div aria-hidden className={`relative ${label ? "h-12" : von === nach ? "h-6" : "h-9"}`}>
      {von === nach ? (
        <span className={`absolute bottom-[5px] top-0 border-l ${linie} transition-colors duration-500`} style={{ left: `${von}%` }} />
      ) : (
        <>
          <span className={`absolute top-0 h-1/2 border-l ${linie} transition-colors duration-500`} style={{ left: `${von}%` }} />
          <span className={`absolute top-1/2 border-t ${linie} transition-colors duration-500`} style={{ left: `${Math.min(von, nach)}%`, width: `${Math.abs(nach - von)}%` }} />
          <span className={`absolute bottom-[5px] top-1/2 border-l ${linie} transition-colors duration-500`} style={{ left: `${nach}%` }} />
        </>
      )}
      <svg
        viewBox="0 0 10 6"
        className={`absolute bottom-0 h-[6px] w-[10px] -translate-x-[4.5px] transition-colors duration-500 ${an ? "text-[#B8400E]" : "text-[#8F3A1F]/50"}`}
        style={{ left: `${nach}%` }}
      >
        <path d="M0 0h10L5 6z" fill="currentColor" />
      </svg>
      {label && (
        <span
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-[#F4ECE0] px-2 text-[0.66rem] font-semibold uppercase tracking-[0.14em] transition-colors duration-500 sm:text-[0.7rem] ${an ? "text-[#B8400E]" : "text-[#6B3B24]/75"}`}
          style={{ left: `${(von + nach) / 2}%` }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

function Knoten(p: { nr: number; titel: string; aktiv: boolean; spielt: boolean; fertig: boolean; anteil: number; laeuft: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={p.onClick}
      aria-current={p.aktiv ? "step" : undefined}
      className={`relative flex w-full items-center gap-2.5 overflow-hidden rounded-[2px] border bg-[#FFFBF6] px-2.5 py-2.5 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8400E] sm:gap-3 sm:px-3 ${
        p.aktiv ? "border-[#B8400E]" : "border-[#8F3A1F]/18 hover:border-[#8F3A1F]/50"
      }`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border text-[0.72rem] font-semibold tabular-nums ${
          p.aktiv ? "border-[#B8400E] bg-[#B8400E] text-white" : p.fertig ? "border-[#B8400E]/45 text-[#B8400E]" : "border-[#8F3A1F]/25 text-[#6B3B24]"
        }`}
      >
        {p.fertig && !p.aktiv ? "✓" : String(p.nr).padStart(2, "0")}
      </span>
      <span className="min-w-0">
        <span className="block text-[0.9rem] font-semibold leading-snug sm:text-[0.95rem]">{p.titel}</span>
        {p.spielt && <span className="mt-0.5 block text-xs text-[#B8400E]">{p.laeuft}</span>}
      </span>
      {p.aktiv && <span aria-hidden className="absolute bottom-0 left-0 h-[2px] bg-[#B8400E]" style={{ width: `${p.anteil * 100}%` }} />}
    </button>
  );
}
