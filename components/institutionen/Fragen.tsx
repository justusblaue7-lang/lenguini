"use client";

import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";

/**
 * „Für Lehrkräfte“: häufige Fragen. Antworten nach schulserver/LEHRKRAEFTE.md und DATENSCHUTZ.md –
 * bei Änderungen dort hier mitziehen (Löschfristen, Geräte, Rechtsgrundlage).
 */
const MAIL = "lenguini_edu@icloud.com";

export function Fragen() {
  const t = useT();
  const fragen: { frage: string; antwort: ReactNode }[] = [
    {
      frage: t("Auf welchem Prinzip basieren die Situationsräume?", "What principle are the Situation Rooms based on?"),
      antwort: (
        <>
          <p>
            {t(
              "Auf situiertem, projektorientiertem Lernen: Lernende verwenden die Zielsprache in einer realitätsnahen Situation, in der sie etwas bewirken – im Politik-Bankett etwa, indem sie im Stadtparlament Mehrheiten für ihre Anträge suchen.",
              "On situated, project-based learning: learners use the target language in a realistic situation in which they make something happen – in the Political banquet, for example, by seeking majorities for their motions in the city council.",
            )}
          </p>
          <p>
            {t(
              "Dazu kommen zwei Lerntechniken: die Feynman-Methode, bei der ein Begriff so erklärt wird, dass ihn jemand ohne Vorwissen versteht (dafür gibt es die Mindmap-Vorlage), und Active Recall, das aktive Abrufen von Wörtern aus dem Gedächtnis statt bloßen Wiedererkennens.",
              "Two learning techniques are added: the Feynman technique, in which a concept is explained so that someone without prior knowledge understands it (that is what the mind map template is for), and Active Recall, actively retrieving words from memory instead of merely recognising them.",
            )}
          </p>
        </>
      ),
    },
    {
      frage: t("Wie kann ich als Lehrkraft Situationsräume sinnvoll in meinen Unterricht einbinden?", "How can I make good use of the Situation Rooms in my lessons?"),
      antwort: (
        <>
          <p>
            {t(
              "Am besten als Projektphase über eine bis drei Stunden: Sie führen ins Thema ein, die Lernenden arbeiten im Raum an ihren Projekten, und die Ergebnisse besprechen Sie gemeinsam – mit Ihrer Rückmeldung als Grundlage.",
              "Ideally as a project phase over one to three lessons: you introduce the topic, learners work on their projects in the room, and you discuss the results together – based on your feedback.",
            )}
          </p>
          <p>
            {t(
              "Weil jedes Projekt einen Operator hat, können Sie innerhalb einer Lerngruppe nach Anforderungsbereichen differenzieren. Eigene Texte stellen Sie ins Bücherregal, Wortschatz sichern die Lernenden mit Recall. Mit dem Weiterarbeiten-Code geht es auch als Hausaufgabe weiter.",
              "Because every project has an operator, you can differentiate by level of demand within one class. You put your own texts on the bookshelf, and learners consolidate vocabulary with Recall. With the continue code, work can carry on as homework.",
            )}
          </p>
        </>
      ),
    },
    {
      frage: t("Für welche Unterrichtsthemen bieten sich die Situationsräume an?", "Which topics are the Situation Rooms suited to?"),
      antwort: (
        <>
          <p>{t("Jeder Raum hat sein eigenes Themenfeld:", "Each room has its own field of topics:")}</p>
          <ul className="list-none space-y-1.5">
            <li>{t("Politik-Bankett: Demokratie, Wahlen, Parteien, Stadtpolitik", "Political banquet: democracy, elections, parties, local politics")}</li>
            <li>{t("Berufs-Atelier: Berufsorientierung und Bewerbung", "Career studio: career orientation and applications")}</li>
            <li>{t("Stadt der Zukunft: Nachhaltigkeit, Stadtplanung, Klima", "City of the future: sustainability, urban planning, climate")}</li>
            <li>{t("Schreiberstube: kreatives Schreiben, Literatur, Verlagswesen", "Writer’s room: creative writing, literature, publishing")}</li>
            <li>{t("Szenenraum: Film, Theater, Szenen spielen und schreiben", "Scene room: film, theatre, writing and acting out scenes")}</li>
            <li>{t("Ideenwerkstatt: Produktdesign, Erfindungen, Präsentieren", "Idea workshop: product design, inventions, presenting")}</li>
          </ul>
          <p>
            {t(
              "Weil Sie die Projekte selbst formulieren, passen die Räume zu vielen Themen Ihres Lehrplans. Im Test-Server ist das Politik-Bankett freigeschaltet.",
              "Because you write the projects yourself, the rooms fit many topics in your curriculum. The Political banquet is unlocked in the test server.",
            )}
          </p>
        </>
      ),
    },
    {
      frage: t("Was sind die datenschutzrechtlichen Grundlagen, die zu beachten sind?", "What are the data protection basics to bear in mind?"),
      antwort: (
        <>
          <p>
            {t(
              "Der Test-Server auf dieser Seite läuft ausschließlich in Ihrem Browser; es wird nichts übertragen.",
              "The test server on this page runs only in your browser; nothing is transmitted.",
            )}
          </p>
          <p>
            {t(
              "Im Unterricht brauchen Lernende kein Konto und keine E-Mail-Adresse; sie treten mit Vornamen oder Kürzel bei. Entwürfe sehen nur sie selbst, Sie sehen nur Abgaben. Nach einer von Ihnen gewählten Frist ohne Aktivität (30, 90, 180 Tage oder ein Jahr) werden die Daten automatisch gelöscht, und Lernende können ihre Daten jederzeit selbst löschen. Cookies dienen nur der Anmeldung.",
              "In class, learners need no account and no email address; they join with a first name or initials. Only they see their drafts; you see only submissions. After a period without activity that you choose (30, 90 or 180 days or one year) the data is deleted automatically, and learners can delete their data themselves at any time. Cookies are used only for signing in.",
            )}
          </p>
          <p>
            {t(
              "Verantwortlich ist die Schule; Rechtsgrundlage ist Art. 6 Abs. 1 lit. e DSGVO in Verbindung mit dem jeweiligen Landesschulgesetz. Betreibt Lenguini den Server für Ihre Schule, wird ein Vertrag zur Auftragsverarbeitung nach Art. 28 DSGVO geschlossen. Ob Ihr Land zusätzlich eine Freigabe verlangt, klären Sie am besten mit Ihrer oder Ihrem Datenschutzbeauftragten – unsere Datenschutz-Dokumentation schicken wir Ihnen dafür gern zu.",
              "The school is the controller; the legal basis is Art. 6(1)(e) GDPR in conjunction with the relevant state school law. If Lenguini runs the server for your school, a data processing agreement under Art. 28 GDPR is concluded. Whether your state also requires an approval is best clarified with your data protection officer – we are happy to send you our data protection documentation for this.",
            )}
          </p>
        </>
      ),
    },
    {
      frage: t("An wen kann ich mich wenden, wenn ich Unterstützung bei der Erstellung von Projekten benötige?", "Who can I contact if I need help creating projects?"),
      antwort: (
        <p>
          {t("Schreiben Sie uns an", "Write to us at")}{" "}
          <a href={`mailto:${MAIL}`} className="font-semibold text-[#8F3A1F] underline decoration-[#8F3A1F]/30 underline-offset-4 hover:decoration-[#8F3A1F]">
            {MAIL}
          </a>
          .{" "}
          {t(
            "Wir helfen Ihnen beim Formulieren von Projekten, bei der Auswahl aus dem Aufgabenpool und bei allen Fragen zum Einsatz im Unterricht.",
            "We help you write projects, choose from the task pool and with any question about using the rooms in class.",
          )}
        </p>
      ),
    },
    {
      frage: t("Brauchen meine Lernenden ein Konto?", "Do my learners need an account?"),
      antwort: (
        <p>
          {t(
            "Nein. Sie öffnen den Auftrag per Link, QR-Code oder Code und geben einen Vornamen oder ein Kürzel ein. Mit ihrem Weiterarbeiten-Code arbeiten sie auf einem anderen Gerät oder zu Hause weiter.",
            "No. They open the assignment by link, QR code or code and enter a first name or initials. With their continue code they carry on working on another device or at home.",
          )}
        </p>
      ),
    },
    {
      frage: t("Welche Geräte brauchen wir?", "Which devices do we need?"),
      antwort: (
        <p>
          {t(
            "Am besten Laptops oder Tablets mit aktuellem Browser; Smartphones gehen auch, iPads ab iPadOS 16.4. Ein Raum lädt beim ersten Öffnen etwa 6–8 MB – lassen Sie den Link deshalb zu Beginn der Stunde öffnen. Ruckelt der Raum, lassen sich alle Aufgaben auch ohne 3D bearbeiten.",
            "Laptops or tablets with an up-to-date browser work best; smartphones work too, iPads from iPadOS 16.4. A room loads about 6–8 MB the first time – so have learners open the link at the start of the lesson. If the room stutters, all tasks can also be done without 3D.",
          )}
        </p>
      ),
    },
    {
      frage: t("Kann ich beim Ausprobieren etwas kaputt machen?", "Can I break anything while trying it out?"),
      antwort: (
        <p>
          {t(
            "Nein. Der Test-Server gehört nur Ihnen. Alles wird automatisch gespeichert, und jeden Auftrag können Sie ändern, kopieren oder wieder löschen. Probieren Sie ruhig alles aus.",
            "No. The test server is yours alone. Everything is saved automatically, and you can change, copy or delete any assignment. Feel free to try everything.",
          )}
        </p>
      ),
    },
  ];
  return (
    <section aria-labelledby="fragen-titel" className="mt-14 border-t border-[#8F3A1F]/16 pt-10 sm:mt-20 sm:pt-14">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B8400E]">{t("Fragen", "Questions")}</p>
      <h2 id="fragen-titel" className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">
        {t("Häufige Fragen", "Frequently asked questions")}
      </h2>
      <div className="mt-8 max-w-3xl border-t border-[#8F3A1F]/16 sm:mt-10">
        {fragen.map((f) => (
          <details key={f.frage} className="group border-b border-[#8F3A1F]/16">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-left text-[1.02rem] font-semibold leading-snug text-[#1C120C] marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8400E] sm:text-lg [&::-webkit-details-marker]:hidden">
              <span>{f.frage}</span>
              <span aria-hidden className="mt-0.5 shrink-0 text-xl font-normal leading-none text-[#B8400E] transition-transform duration-200 group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="space-y-3 pb-6 pr-10 text-base leading-7 text-[#6B3B24]">{f.antwort}</div>
          </details>
        ))}
      </div>
    </section>
  );
}
