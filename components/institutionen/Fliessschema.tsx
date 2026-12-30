"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import abgaben from "./schema/abgaben.webp";
import antrag from "./schema/antrag.webp";
import aufbewahrung from "./schema/aufbewahrung.webp";
import auftrag from "./schema/auftrag.webp";
import aushang from "./schema/aushang.webp";
import beitreten from "./schema/beitreten.webp";
import code from "./schema/code.webp";
import eigenes from "./schema/eigenes.webp";
import ergebnis from "./schema/ergebnis.webp";
import material from "./schema/material.webp";
import mindmap from "./schema/mindmap.webp";
import parlament from "./schema/parlament.webp";
import pool from "./schema/pool.webp";
import projekttool from "./schema/projekttool.webp";
import recall from "./schema/recall.webp";
import regal from "./schema/regal.webp";
import raum from "./schema/raum.webp";
import rueckmeldung from "./schema/rueckmeldung.webp";
import rueckmeldungRaum from "./schema/rueckmeldung-raum.webp";
import server from "./schema/server.webp";
import teilen from "./schema/teilen.webp";
import vokabeln from "./schema/vokabeln.webp";
import werkzeuge from "./schema/werkzeuge.webp";
import whiteboard from "./schema/whiteboard.webp";

/**
 * „Für Lehrkräfte“: Fließschema mit Bildausschnitten aus dem Test-Server. Ein Hauptweg in vier Phasen
 * (Vorbereiten, Teilen, Bearbeiten, Zurückmelden); wo es mehrere Möglichkeiten gibt, zweigen Äste ab
 * (z. B. Aufgabenpool oder selbst schreiben). Jeder Punkt zeigt einen Ausschnitt; „Weiter“ hangelt sich
 * durch alle Ausschnitte, die Abzweige eingeschlossen. Breit: Schema links, Betrachter rechts;
 * schmal: der Ausschnitt öffnet sich direkt unter dem gewählten Punkt.
 * Bilder: Aufnahmen aus dem Produktions-Build (Test-Server) und Standbilder aus den Erklärvideos.
 */

type Wer = "lk" | "ll";
interface Ansicht {
  bild: StaticImageData;
  titel: string;
  text: string;
}
interface Station {
  titel: string;
  wer: Wer;
  ansicht?: Ansicht;
  abzweige?: Ansicht[];
}
interface Phase {
  name: string;
  stationen: Station[];
}
interface Punkt {
  phase: number;
  station: number;
  /** -1 = die Station selbst, sonst Nummer des Abzweigs */
  abzweig: number;
  ansicht: Ansicht;
}

export function Fliessschema() {
  const t = useT();
  const phasen: Phase[] = [
    {
      name: t("Vorbereiten", "Prepare"),
      stationen: [
        {
          titel: t("Test-Server erstellen", "Create a test server"),
          wer: "lk",
          ansicht: {
            bild: server,
            titel: t("Test-Server erstellen", "Create a test server"),
            text: t(
              "Schulname und Ihren Namen eintragen – fertig. Kein Konto, kein Passwort: Der Test-Server gehört nur Ihnen und läuft in Ihrem Browser.",
              "Enter your school’s name and your own – done. No account, no password: the test server is yours alone and runs in your browser.",
            ),
          },
        },
        {
          titel: t("Auftrag anlegen", "Create an assignment"),
          wer: "lk",
          ansicht: {
            bild: auftrag,
            titel: t("Auftrag anlegen", "Create an assignment"),
            text: t(
              "Titel, Lerngruppe und Zielsprache wählen. Der Auftrag startet leer – die Projekte stellen Sie im nächsten Schritt selbst zusammen.",
              "Choose a title, class and target language. The assignment starts empty – you put the projects together yourself in the next step.",
            ),
          },
        },
        {
          titel: t("Projekte zusammenstellen", "Put projects together"),
          wer: "lk",
          abzweige: [
            {
              bild: pool,
              titel: t("Aus Lenguinis Pool", "From Lenguini’s pool"),
              text: t(
                "Fertige Projekte, geordnet nach Anforderungsbereichen und Operatoren. Ein Klick übernimmt ein Projekt in der Zielsprache; danach passen Sie es frei an.",
                "Ready-made projects, sorted by level of demand and operator. One click adds a project in the target language; then you adapt it freely.",
              ),
            },
            {
              bild: eigenes,
              titel: t("Selbst schreiben", "Write your own"),
              text: t(
                "Operator wählen, Arbeitsauftrag formulieren, auf Wunsch einen Hinweis und einen Richtwert für die Wortzahl ergänzen. Pool und eigene Projekte lassen sich mischen.",
                "Choose an operator, write the task and, if you like, add a hint and a target word count. Pool projects and your own can be mixed.",
              ),
            },
          ],
        },
        {
          titel: t("Im Projekttool ausprobieren", "Try it in the project tool"),
          wer: "lk",
          abzweige: [
            {
              bild: projekttool,
              titel: t("Wie Lernende es sehen", "As learners see it"),
              text: t(
                "Ein Klick öffnet das Projekt genau so, wie Ihre Lernenden es sehen – hier mit dem Stadtparlament.",
                "One click opens the project exactly as your learners will see it – here with the city council.",
              ),
            },
            {
              bild: mindmap,
              titel: t("Mindmap vorgeben", "Provide a mind map"),
              text: t(
                "Was Sie auf das Whiteboard legen, finden Ihre Lernenden beim ersten Öffnen vor – zum Beispiel eine Mindmap mit den ersten Begriffen.",
                "Whatever you put on the whiteboard is there when your learners first open it – for example a mind map with the first terms.",
              ),
            },
            {
              bild: vokabeln,
              titel: t("Vokabeln für Recall", "Vocabulary for Recall"),
              text: t(
                "Eigene Karten mit Frage und Antwort anlegen. Ihre Lernenden üben sie im Raum; löschen können sie sie nicht.",
                "Create your own cards with a question and an answer. Your learners practise them in the room; they cannot delete them.",
              ),
            },
          ],
        },
        {
          titel: t("Whiteboard & Modell einstellen", "Set up whiteboard & model"),
          wer: "lk",
          ansicht: {
            bild: werkzeuge,
            titel: t("Whiteboard & Modell einstellen", "Set up whiteboard & model"),
            text: t(
              "Whiteboard und Stadtparlament ein- oder ausschalten und festlegen, ob das Whiteboard leer oder mit einer Mindmap-Vorlage startet.",
              "Switch the whiteboard and the city council on or off, and decide whether the whiteboard starts empty or with a mind map template.",
            ),
          },
        },
        {
          titel: t("Material ins Bücherregal", "Material for the bookshelf"),
          wer: "lk",
          ansicht: {
            bild: material,
            titel: t("Material ins Bücherregal", "Material for the bookshelf"),
            text: t(
              "PDFs oder Bilder hochladen, zum Beispiel ein eigenes Arbeitsblatt. Lernende lesen es im Bücherregal des Raums, markieren Stellen und schreiben Notizen.",
              "Upload PDFs or images, for example a worksheet of your own. Learners read it on the room’s bookshelf, highlight passages and write notes.",
            ),
          },
        },
      ],
    },
    {
      name: t("Teilen", "Share"),
      stationen: [
        {
          titel: t("Teilen", "Share"),
          wer: "lk",
          abzweige: [
            {
              bild: teilen,
              titel: t("Link und QR-Code", "Link and QR code"),
              text: t(
                "Den Link ins Lernmanagementsystem stellen oder den QR-Code am Beamer zeigen. Hier legen Sie auch fest, ob und bis wann abgegeben werden kann.",
                "Post the link in your learning platform or show the QR code on the projector. Here you also decide whether and until when work can be handed in.",
              ),
            },
            {
              bild: aushang,
              titel: t("Aushang drucken", "Print a handout"),
              text: t(
                "Ein A4-Blatt mit QR-Code, Code und den vier Schritten für die Lernenden – zum Aufhängen oder Austeilen.",
                "An A4 sheet with the QR code, the code and the four steps for learners – to put up or hand out.",
              ),
            },
          ],
        },
      ],
    },
    {
      name: t("Bearbeiten", "Work"),
      stationen: [
        {
          titel: t("Beitreten", "Join"),
          wer: "ll",
          abzweige: [
            {
              bild: beitreten,
              titel: t("Mit Vornamen beitreten", "Join with a first name"),
              text: t(
                "Vorname oder Kürzel eingeben, Gerät wählen, los geht’s. Kein Konto, keine E-Mail-Adresse.",
                "Enter a first name or initials, choose the device, and off they go. No account, no email address.",
              ),
            },
            {
              bild: code,
              titel: t("Weiterarbeiten-Code", "Continue code"),
              text: t(
                "Mit diesem Code geht es auf einem anderen Gerät oder zu Hause weiter. Geht er verloren, erzeugen Sie einfach einen neuen.",
                "With this code, learners continue on another device or at home. If it gets lost, you simply create a new one.",
              ),
            },
          ],
        },
        {
          titel: t("Raum betreten", "Enter the room"),
          wer: "ll",
          ansicht: {
            bild: raum,
            titel: t("Raum betreten", "Enter the room"),
            text: t(
              "Das Politik-Bankett ist ein begehbarer 3D-Raum. Lernende können im Sprachenunterricht Themen rund um Politik projektorientiert bearbeiten. Tools wie das Whiteboard, das Bücherregal, Active Recall und das Stadtparlament schaffen Gestaltungsmöglichkeiten für individuelle Projektaufträge.",
              "The Political banquet is a 3D room you can walk through. In language lessons, learners can work on political topics through projects. Tools such as the whiteboard, the bookshelf, Active Recall and the city council open up room for individual project assignments.",
            ),
          },
        },
        {
          titel: t("Mit den Werkzeugen arbeiten", "Work with the tools"),
          wer: "ll",
          abzweige: [
            {
              bild: parlament,
              titel: t("Stadtparlament", "City council"),
              text: t(
                "Maßnahmen auf die Tagesordnung setzen, Mehrheiten suchen, abstimmen lassen – mit Stadtplan, Sitzverteilung und Budget.",
                "Put measures on the agenda, look for majorities, call a vote – with a city map, seat distribution and budget.",
              ),
            },
            {
              bild: antrag,
              titel: t("Eigener Antrag", "Own motion"),
              text: t(
                "Lernende schreiben einen eigenen Antrag, wählen Bereich und Kosten und setzen ihn auf die Karte von Lengione.",
                "Learners write a motion of their own, choose the area and the cost, and place it on the map of Lengione.",
              ),
            },
            {
              bild: whiteboard,
              titel: t("Whiteboard", "Whiteboard"),
              text: t(
                "Gedanken als Mindmap ordnen, Notizen und Bilder ergänzen. Das Whiteboard geht als Bild mit der Abgabe an Sie.",
                "Organise ideas as a mind map, add notes and images. The whiteboard reaches you as an image with the submission.",
              ),
            },
            {
              bild: recall,
              titel: t("Recall", "Recall"),
              text: t(
                "Wörter aktiv abrufen statt nur wiederzuerkennen: Karte ansehen, Antwort erinnern, selbst einschätzen.",
                "Actively retrieve words instead of just recognising them: look at the card, recall the answer, rate yourself.",
              ),
            },
            {
              bild: regal,
              titel: t("Bücherregal", "Bookshelf"),
              text: t(
                "Ihr Material lesen, Stellen markieren und Randnotizen schreiben. Markierungen und Notizen sehen nur die Lernenden selbst.",
                "Read your material, highlight passages and write margin notes. Only the learners themselves see their highlights and notes.",
              ),
            },
          ],
        },
        {
          titel: t("Ergebnis abgeben", "Hand in the result"),
          wer: "ll",
          ansicht: {
            bild: ergebnis,
            titel: t("Ergebnis abgeben", "Hand in the result"),
            text: t(
              "Was die Lernenden angehakt haben – Text, Whiteboard, Stadtparlament, Recall, Bücherregal –, wird zu einer Abgabe zusammengefasst. Vor dem Abgeben sehen sie alles noch einmal.",
              "Whatever learners have ticked – text, whiteboard, city council, Recall, bookshelf – is combined into one submission. They see everything once more before handing it in.",
            ),
          },
        },
      ],
    },
    {
      name: t("Zurückmelden", "Give feedback"),
      stationen: [
        {
          titel: t("Abgaben durchsehen", "Review submissions"),
          wer: "lk",
          abzweige: [
            {
              bild: abgaben,
              titel: t("Übersicht", "Overview"),
              text: t(
                "Wer ist beigetreten, wer arbeitet, was wurde abgegeben? Neue Abgaben erscheinen von selbst. Entwürfe sehen Sie nicht.",
                "Who has joined, who is working, what has been handed in? New submissions appear by themselves. You do not see drafts.",
              ),
            },
            {
              bild: rueckmeldung,
              titel: t("Rückmeldung schreiben", "Write feedback"),
              text: t(
                "Abgabe lesen, Rückmeldung schreiben, dann „Bestanden“ oder „Überarbeiten“ wählen. Erst damit wird sie gesendet.",
                "Read the submission, write feedback, then choose “Passed” or “Revise”. Only then is it sent.",
              ),
            },
          ],
        },
        {
          titel: t("Rückmeldung im Raum", "Feedback in the room"),
          wer: "ll",
          ansicht: {
            bild: rueckmeldungRaum,
            titel: t("Rückmeldung im Raum", "Feedback in the room"),
            text: t(
              "Die Lernenden finden Ihre Rückmeldung bei der Aufgabe. Bei „Überarbeiten“ können sie noch einmal abgeben.",
              "Learners find your feedback with the task. With “Revise” they can hand in again.",
            ),
          },
        },
        {
          titel: t("Aufbewahren und wiederverwenden", "Keep and reuse"),
          wer: "lk",
          ansicht: {
            bild: aufbewahrung,
            titel: t("Aufbewahren und wiederverwenden", "Keep and reuse"),
            text: t(
              "Daten werden nach der gewählten Frist automatisch gelöscht. Mit „Kopie anlegen“ nutzen Sie den Auftrag in einer Parallelklasse oder im nächsten Schuljahr.",
              "Data is deleted automatically after the period you choose. With “Create copy” you reuse the assignment in a parallel class or next school year.",
            ),
          },
        },
      ],
    },
  ];
  const werName: Record<Wer, string> = { lk: t("Lehrkraft", "Teacher"), ll: t("Lernende", "Learners") };
  const phaseWort = t("Phase", "Phase");

  // alle Ausschnitte in Lesereihenfolge: Station, dann ihre Abzweige
  const punkte: Punkt[] = [];
  phasen.forEach((ph, p) =>
    ph.stationen.forEach((st, s) => {
      if (st.ansicht) punkte.push({ phase: p, station: s, abzweig: -1, ansicht: st.ansicht });
      st.abzweige?.forEach((a, z) => punkte.push({ phase: p, station: s, abzweig: z, ansicht: a }));
    }),
  );
  const nrVon = (p: number, s: number) => phasen.slice(0, p).reduce((n, ph) => n + ph.stationen.length, 0) + s + 1;
  const index = (p: number, s: number, z: number) => punkte.findIndex((x) => x.phase === p && x.station === s && x.abzweig === z);

  const [aktiv, setAktiv] = useState(0);
  const [gesehen, setGesehen] = useState<ReadonlySet<number>>(() => new Set([0]));
  const [gross, setGross] = useState(false);
  const zeilen = useRef(new Map<number, HTMLElement>());
  const nachScroll = useRef(false);

  const waehle = (i: number, scrollen = false) => {
    if (i < 0 || i >= punkte.length) return;
    setAktiv(i);
    setGesehen((g) => (g.has(i) ? g : new Set(g).add(i)));
    nachScroll.current = scrollen;
  };

  // schmal: nach Zurück/Weiter die gewählte Zeile samt Ausschnitt ins Bild holen
  useEffect(() => {
    if (!nachScroll.current) return;
    nachScroll.current = false;
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    const el = zeilen.current.get(aktiv);
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: ruhig ? "auto" : "smooth", block: "start" });
  }, [aktiv]);

  const jetzt = punkte[aktiv];
  const st = phasen[jetzt.phase].stationen[jetzt.station];

  const betrachter = (
    <Betrachter
      punkt={jetzt}
      kicker={`${phaseWort} ${jetzt.phase + 1} · ${phasen[jetzt.phase].name} · ${werName[st.wer]}`}
      abzweigVon={jetzt.abzweig >= 0 ? `${String(nrVon(jetzt.phase, jetzt.station)).padStart(2, "0")} · ${st.titel}` : null}
      stand={`${aktiv + 1} / ${punkte.length}`}
      zurueck={aktiv > 0 ? () => waehle(aktiv - 1, true) : null}
      weiter={aktiv < punkte.length - 1 ? () => waehle(aktiv + 1, true) : null}
      vergroessern={() => setGross(true)}
      t={t}
    />
  );

  return (
    <section aria-labelledby="schema-titel" className="mt-12 border-t border-[#8F3A1F]/16 pt-10 sm:mt-16 sm:pt-14">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B8400E]">{t("Fließschema", "Flow chart")}</p>
        <h2 id="schema-titel" className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">
          {t("Ihr Weg zum ersten Auftrag", "Your path to a first assignment")}
        </h2>
        <p className="mt-3 text-base leading-7 text-[#6B3B24] sm:text-lg sm:leading-8">
          {t(
            "Folgen Sie dem Weg von oben nach unten oder biegen Sie ab – jeder Bildausschnitt zeigt, was Sie an dieser Stelle tun können.",
            "Follow the path from top to bottom or take a turn – every screenshot shows what you can do at that point.",
          )}
        </p>
      </div>

      <div className="mt-8 grid gap-10 sm:mt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-14">
        {/* Schema: Hauptweg mit Abzweigen */}
        <div className="relative">
          <span aria-hidden className="absolute bottom-[18px] left-[13.5px] top-[42px] border-l border-[#8F3A1F]/30" />
          <ol className="relative space-y-7">
            {phasen.map((ph, p) => (
              <li key={p}>
                <p className="mb-2 flex items-baseline gap-2 pl-10 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[#6B3B24]/80">
                  <span className="text-[#B8400E]">
                    {phaseWort} {p + 1}
                  </span>
                  <span>{ph.name}</span>
                </p>
                <ol className="space-y-1.5">
                  {ph.stationen.map((s, si) => {
                    const eigen = index(p, si, -1);
                    const ziel = eigen >= 0 ? eigen : index(p, si, 0);
                    const hier = jetzt.phase === p && jetzt.station === si;
                    const besucht = punkte.some((x, i) => x.phase === p && x.station === si && gesehen.has(i));
                    return (
                      <li key={si} ref={(el) => void (eigen >= 0 && el ? zeilen.current.set(eigen, el) : null)} className="scroll-mt-24">
                        <button
                          type="button"
                          onClick={() => waehle(ziel)}
                          aria-current={hier ? "step" : undefined}
                          className="group relative flex w-full items-center gap-3 py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8400E]"
                        >
                          <span
                            className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border text-[0.7rem] font-semibold tabular-nums transition-colors ${
                              hier ? "border-[#B8400E] bg-[#B8400E] text-white" : besucht ? "border-[#B8400E]/60 bg-[#F4ECE0] text-[#B8400E]" : "border-[#8F3A1F]/30 bg-[#F4ECE0] text-[#6B3B24] group-hover:border-[#8F3A1F]/60"
                            }`}
                          >
                            {String(nrVon(p, si)).padStart(2, "0")}
                          </span>
                          <span className={`text-[0.98rem] font-semibold leading-snug ${hier ? "text-[#1C120C]" : "text-[#1C120C]/80 group-hover:text-[#1C120C]"}`}>
                            {s.titel}
                            {s.wer !== phasenWer(ph) && <span className="ml-2 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-[#6B3B24]/70">{werName[s.wer]}</span>}
                          </span>
                        </button>
                        {eigen >= 0 && hier && <div className="mb-4 mt-3 pl-10 lg:hidden">{betrachter}</div>}
                        {s.abzweige && (
                          <ul className="mt-0.5 space-y-0.5 pl-10">
                            {s.abzweige.map((a, z) => {
                              const i = index(p, si, z);
                              const an = aktiv === i;
                              return (
                                <li key={z} ref={(el) => void (el ? zeilen.current.set(i, el) : null)} className="scroll-mt-24">
                                  <button
                                    type="button"
                                    onClick={() => waehle(i)}
                                    aria-current={an ? "step" : undefined}
                                    className="group relative flex w-full items-center gap-2.5 py-1 pl-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8400E]"
                                  >
                                    <span aria-hidden className={`absolute left-[-26px] top-1/2 w-[42px] border-t transition-colors ${an ? "border-[#B8400E]" : "border-[#8F3A1F]/30"}`} />
                                    <span
                                      aria-hidden
                                      className={`relative h-2.5 w-2.5 shrink-0 rounded-[1px] border transition-colors ${an ? "border-[#B8400E] bg-[#B8400E]" : gesehen.has(i) ? "border-[#B8400E] bg-[#F4ECE0]" : "border-[#8F3A1F]/45 bg-[#F4ECE0] group-hover:border-[#8F3A1F]/80"}`}
                                    />
                                    <span className={`text-[0.9rem] leading-snug ${an ? "font-semibold text-[#B8400E]" : "text-[#6B3B24] group-hover:text-[#1C120C]"}`}>{a.titel}</span>
                                  </button>
                                  {an && <div className="mb-4 mt-2 pl-4 lg:hidden">{betrachter}</div>}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </li>
            ))}
          </ol>
        </div>

        {/* breit: Betrachter rechts, bleibt beim Scrollen stehen */}
        <div className="hidden lg:sticky lg:top-24 lg:block">{betrachter}</div>
      </div>

      {gross && <Gross ansicht={jetzt.ansicht} schliessen={() => setGross(false)} t={t} />}
    </section>
  );
}

/** wer in einer Phase überwiegend handelt – abweichende Stationen tragen ein eigenes Etikett */
function phasenWer(ph: Phase): Wer {
  const lk = ph.stationen.filter((s) => s.wer === "lk").length;
  return lk * 2 >= ph.stationen.length ? "lk" : "ll";
}

type T = ReturnType<typeof useT>;

function Betrachter(p: {
  punkt: Punkt;
  kicker: string;
  abzweigVon: string | null;
  stand: string;
  zurueck: (() => void) | null;
  weiter: (() => void) | null;
  vergroessern: () => void;
  t: T;
}) {
  const { ansicht } = p.punkt;
  return (
    <div>
      <button
        type="button"
        onClick={p.vergroessern}
        aria-label={`${ansicht.titel} – ${p.t("vergrößern", "enlarge")}`}
        className="group relative block aspect-[4/3] w-full overflow-hidden rounded-[3px] border border-[#8F3A1F]/16 bg-[#EAE0D2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8400E]"
      >
        <span className="absolute inset-3 sm:inset-5">
          <Image key={ansicht.bild.src} src={ansicht.bild} alt="" fill sizes="(min-width: 1024px) 52vw, 92vw" quality={90} className="object-contain" />
        </span>
        <span className="absolute bottom-0 right-0 border-l border-t border-[#8F3A1F]/16 bg-[#FFFBF6] px-2.5 py-1 text-[0.72rem] font-semibold text-[#6B3B24] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          {p.t("Vergrößern", "Enlarge")} ↗
        </span>
      </button>
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        <div className="max-w-xl" aria-live="polite">
          <p className="flex flex-wrap gap-x-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#B8400E]">
            <span>{p.kicker}</span>
            <span className="tabular-nums text-[#6B3B24]/60">{p.stand}</span>
          </p>
          {p.abzweigVon && (
            <p className="mt-2 text-[0.82rem] text-[#6B3B24]/80">
              {p.t("Abzweig von", "Branch of")} {p.abzweigVon}
            </p>
          )}
          <h3 className="mt-2 text-xl font-semibold leading-tight tracking-[-0.02em] sm:text-2xl">{ansicht.titel}</h3>
          <p className="mt-2 text-base leading-7 text-[#6B3B24]">{ansicht.text}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={p.zurueck ?? undefined}
            disabled={!p.zurueck}
            className="h-10 rounded-[2px] border border-[#8F3A1F]/25 px-4 text-sm font-semibold text-[#6B3B24] transition-colors hover:border-[#8F3A1F]/55 disabled:cursor-default disabled:opacity-40"
          >
            ← {p.t("Zurück", "Back")}
          </button>
          <button
            type="button"
            onClick={p.weiter ?? undefined}
            disabled={!p.weiter}
            className="h-10 rounded-[2px] bg-[#1C120C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#3A271C] disabled:cursor-default disabled:opacity-40"
          >
            {p.t("Weiter", "Next")} →
          </button>
        </div>
      </div>
    </div>
  );
}

/** Ausschnitt in voller Größe; Esc oder Klick schließt */
function Gross({ ansicht, schliessen, t }: { ansicht: Ansicht; schliessen: () => void; t: T }) {
  const knopf = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const vorher = document.activeElement as HTMLElement | null;
    knopf.current?.focus();
    const taste = (e: KeyboardEvent) => e.key === "Escape" && schliessen();
    window.addEventListener("keydown", taste);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", taste);
      document.body.style.overflow = overflow;
      vorher?.focus();
    };
  }, [schliessen]);
  return (
    <div role="dialog" aria-modal="true" aria-label={ansicht.titel} className="fixed inset-0 z-[80] flex flex-col bg-[#1C120C]/88 p-3 sm:p-6" onClick={schliessen}>
      <div className="flex shrink-0 items-center justify-between gap-4 pb-3 text-white">
        <p className="truncate text-sm font-semibold">{ansicht.titel}</p>
        <button ref={knopf} type="button" onClick={schliessen} className="h-10 shrink-0 rounded-[2px] border border-white/30 px-4 text-sm font-semibold hover:border-white/70">
          {t("Schließen", "Close")} ×
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <Image src={ansicht.bild} alt={ansicht.titel} fill sizes="100vw" quality={90} className="object-contain" />
      </div>
    </div>
  );
}
