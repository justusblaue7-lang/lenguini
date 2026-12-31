"use client";

import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";

/**
 * „Für Lehrkräfte“: häufige Fragen in Kurzform – die fünf Leitfragen, je eine knappe Antwort.
 * Inhalte nach schulserver/LEHRKRAEFTE.md und DATENSCHUTZ.md – bei Änderungen dort hier mitziehen.
 */
const MAIL = "lenguini_edu@icloud.com";

export function Fragen() {
  const t = useT();
  const fragen: { frage: string; antwort: ReactNode }[] = [
    {
      frage: t("Auf welchem Prinzip basieren die Situationsräume?", "What principle are the Situation Rooms based on?"),
      antwort: t(
        "Auf situiertem, projektorientiertem Lernen: Lernende nutzen die Zielsprache in einer realitätsnahen Situation, in der sie etwas bewirken. Dazu kommen die Feynman-Technik und Active Recall.",
        "On situated, project-based learning: learners use the target language in a realistic situation in which they make something happen. The Feynman technique and Active Recall are added.",
      ),
    },
    {
      frage: t("Wie kann ich als Lehrkraft Situationsräume sinnvoll in meinen Unterricht einbinden?", "How can I make good use of the Situation Rooms in my lessons?"),
      antwort: t(
        "Am besten als Projektphase über eine bis drei Stunden: ins Thema einführen, im Raum an Projekten arbeiten, Ergebnisse gemeinsam besprechen. Über die Operatoren der Projekte differenzieren Sie nach Anforderungsbereichen.",
        "Ideally as a project phase over one to three lessons: introduce the topic, work on projects in the room, discuss the results together. The projects’ operators let you differentiate by level of demand.",
      ),
    },
    {
      frage: t("Für welche Unterrichtsthemen bieten sich die Situationsräume an?", "Which topics are the Situation Rooms suited to?"),
      antwort: t(
        "Jeder Raum hat ein eigenes Themenfeld – etwa Demokratie und Wahlen im Politik-Bankett, Nachhaltigkeit in der Stadt der Zukunft oder kreatives Schreiben in der Schreiberstube. Weil Sie die Projekte selbst formulieren, passen die Räume zu vielen Themen Ihres Lehrplans.",
        "Each room has its own field of topics – such as democracy and elections in the Political banquet, sustainability in the City of the future or creative writing in the Writer’s room. Because you write the projects yourself, the rooms fit many topics in your curriculum.",
      ),
    },
    {
      frage: t("Was sind die datenschutzrechtlichen Grundlagen, die zu beachten sind?", "What are the data protection basics to bear in mind?"),
      antwort: t(
        "Lernende brauchen kein Konto und keine E-Mail-Adresse; ihre Daten werden nach einer von Ihnen gewählten Frist automatisch gelöscht. Verantwortlich ist die Schule (Art. 6 Abs. 1 lit. e DSGVO mit dem Landesschulgesetz). Betreibt Lenguini den Server, wird ein Vertrag zur Auftragsverarbeitung nach Art. 28 DSGVO geschlossen.",
        "Learners need no account and no email address; their data is deleted automatically after a period you choose. The school is the controller (Art. 6(1)(e) GDPR with the state school law). If Lenguini runs the server, a data processing agreement under Art. 28 GDPR is concluded.",
      ),
    },
    {
      frage: t("An wen kann ich mich wenden, wenn ich Unterstützung bei der Erstellung von Projekten benötige?", "Who can I contact if I need help creating projects?"),
      antwort: (
        <>
          {t("Schreiben Sie uns an", "Write to us at")}{" "}
          <a href={`mailto:${MAIL}`} className="font-semibold text-[#8F3A1F] underline decoration-[#8F3A1F]/30 underline-offset-4 hover:decoration-[#8F3A1F]">
            {MAIL}
          </a>
          .{" "}
          {t(
            "Wir helfen Ihnen beim Formulieren von Projekten, bei der Auswahl aus dem Aufgabenpool und bei allen Fragen zum Einsatz im Unterricht.",
            "We help you write projects, choose from the task pool and with any question about using the rooms in class.",
          )}
        </>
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
            <p className="pb-6 pr-10 text-base leading-7 text-[#6B3B24]">{f.antwort}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
