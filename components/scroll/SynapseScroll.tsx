"use client";

import { useT } from "@/lib/i18n";
import { createSynapseScene } from "@/lib/neuro/synapse-scene";
import { Beat, PinnedStage } from "./PinnedStage";

/**
 * Synapse Scroll: die erste von zwei gepinnten Neuro-Szenen.
 *
 * Die Bühne sitzt direkt unter dem Hero. Der Hero läuft unten in #F26A21 aus;
 * die Szene beginnt in exakt diesem Orange, öffnet sich als Iris in einen
 * dunklen Raum (ein Blick ins Gehirn) und flutet am Ende wieder in dasselbe
 * Orange zurück – dort setzt der bestehende Verlauf zur nächsten Sektion an.
 * Dunkel ist also eingerahmt von zwei orangen Momenten statt hart gegen die
 * cremefarbene Seite gestellt.
 *
 * Inhaltlich bewusst vorsichtig: es ist eine SCHEMATISCHE Darstellung
 * (kleines Label oben), keine Messung. Aussagen beschränken sich auf das
 * etablierte Bild – Verbindungen werden durch Nutzung stabiler (Hebb/LTP),
 * neues Wissen dockt an Bekanntes an.
 */

const BEATS = [
  {
    from: 0.07,
    to: 0.24,
    de: ["Jede Sprache beginnt als Lücke.", "Zwei Nervenzellen, noch ohne Verbindung. So fühlt sich ein neues Wort an."],
    en: ["Every language starts as a gap.", "Two neurons, not yet connected. That is what a new word feels like."],
  },
  {
    from: 0.24,
    to: 0.43,
    de: ["Verbindungen wachsen dort, wo du aktiv wirst.", "Nicht beim Zuhören, sondern beim Anwenden. Alles andere tastet nur und zieht sich zurück."],
    en: ["Connections grow where you take action.", "Not while listening, but while using. Everything else only probes and withdraws."],
  },
  {
    from: 0.43,
    to: 0.565,
    de: ["Dann feuert die erste Synapse.", "Ein Signal springt über den Spalt. Aus Information wird Verbindung."],
    en: ["Then the first synapse fires.", "A signal leaps across the gap. Information becomes connection."],
  },
  {
    from: 0.565,
    to: 0.695,
    de: ["Wiederholung macht sie stärker.", "Je öfter eine Verbindung genutzt wird, desto stabiler wird sie."],
    en: ["Repetition makes it stronger.", "The more a connection is used, the more stable it becomes."],
  },
  {
    from: 0.695,
    to: 0.875,
    de: ["Aus einer Verbindung wird ein Netzwerk.", "Neues Wissen dockt an Bekanntes an. Deshalb zählt Zusammenhang mehr als Auswendiglernen."],
    en: ["One connection becomes a network.", "New knowledge attaches to what you already know. That is why context beats rote memorization."],
  },
] as const;

export function SynapseScroll() {
  const t = useT();
  const total = String(BEATS.length).padStart(2, "0");

  const posterTitle = t("Jede Lektion knüpft neue Verbindungen.", "Every lesson builds new connections.");
  const posterSub = t(
    "Neuroplastizität ist kein Werbewort. Es ist der Mechanismus hinter jeder Stunde.",
    "Neuroplasticity is not a buzzword. It is the mechanism behind every lesson.",
  );
  const kicker = t("Neuroplastizität", "Neuroplasticity");

  return (
    <PinnedStage
      id="neuroplastizitaet"
      label={t("Neuroplastizität: wie im Gehirn Verbindungen entstehen", "Neuroplasticity: how connections form in the brain")}
      scrollVh={520}
      scrollVhMobile={430}
      createScene={createSynapseScene}
      background="#F26A21"
      staticProgress={1}
      srContent={
        <>
          <h2>{kicker}</h2>
          <ol>
            {BEATS.map((b) => (
              <li key={b.de[0]}>
                {t(b.de[0], b.en[0])} {t(b.de[1], b.en[1])}
              </li>
            ))}
          </ol>
          <p>
            {posterTitle} {posterSub}
          </p>
        </>
      }
      staticOverlay={
        <div className="absolute inset-0 z-10 flex items-center justify-center px-6 text-center text-[#2A150C]">
          <div className="max-w-[46rem]">
            <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.2em] opacity-60">{kicker}</p>
            <h2 className="mt-3 text-balance font-serif text-[clamp(2rem,6vw,4.6rem)] font-medium leading-[1.02] tracking-[-0.035em]">
              {posterTitle}
            </h2>
            <p className="mx-auto mt-5 max-w-[30rem] text-[clamp(0.98rem,1.4vw,1.15rem)] leading-relaxed opacity-75">{posterSub}</p>
          </div>
        </div>
      }
    >
      {/* Scroll-Hinweis auf dem Orange des Anfangs */}
      <div
        data-beat=""
        data-from="-0.1"
        data-to="0.07"
        data-in="0.01"
        data-out="0.05"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-[clamp(2rem,9vh,5rem)] z-10 flex justify-center text-[#2A150C]"
      >
        <span className="flex items-center gap-2 font-mono text-[0.7rem] font-medium uppercase tracking-[0.2em] opacity-70">
          {t("Weiter scrollen", "Keep scrolling")}
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="animate-bounce motion-reduce:animate-none">
            <path d="M8 2v11M3.5 9L8 13.5 12.5 9" />
          </svg>
        </span>
      </div>

      {/* Ehrlichkeits-Label: schematisch, keine Messung */}
      <div
        data-beat=""
        data-from="0.1"
        data-to="0.9"
        data-in="0.03"
        data-out="0.03"
        aria-hidden="true"
        className="pointer-events-none absolute left-[clamp(1.25rem,5vw,4.5rem)] top-[clamp(1.25rem,5vh,2.75rem)] z-10 font-mono text-[0.64rem] font-medium uppercase tracking-[0.2em] text-[#F6EBDD] opacity-0"
      >
        <span className="opacity-55">
          {kicker} · {t("schematische Darstellung", "schematic illustration")}
        </span>
      </div>

      {BEATS.map((b, i) => (
        <Beat
          key={b.de[0]}
          from={b.from}
          to={b.to}
          index={`${String(i + 1).padStart(2, "0")} / ${total}`}
          title={t(b.de[0], b.en[0])}
          sub={t(b.de[1], b.en[1])}
          scrim
        />
      ))}

      <Beat from={0.93} to={1.01} index={kicker} title={posterTitle} sub={posterSub} tone="light" position="center" inLen={0.04} />
    </PinnedStage>
  );
}
