"use client";

/**
 * Datenschutzhinweise des Schulservers (Art. 13 DSGVO). Verantwortlich ist die Schule, die den
 * Server betreibt; Name und Datenschutz-Kontakt trägt die Verwaltung bei der Einrichtung ein.
 */

import { useEffect, useState, type ReactNode } from "react";
import { SchulRahmen, anfrage } from "./ui";

function H2({ children }: { children: ReactNode }) {
  return <h2 className="mt-9 font-serif text-[1.45rem] tracking-[-0.02em] first:mt-0">{children}</h2>;
}
function P({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-[0.98rem] leading-7 text-[#3A1D12]/85">{children}</p>;
}
function L({ children }: { children: ReactNode }) {
  return <li className="mt-1.5 text-[0.98rem] leading-7 text-[#3A1D12]/85">{children}</li>;
}

export function SchulDatenschutz() {
  const [info, setInfo] = useState<{ schule: string | null; kontakt: string | null } | null>(null);
  useEffect(() => {
    void anfrage<{ schule: string | null; kontakt: string | null }>("/api/schule/status").then((r) => r.ok && setInfo(r.daten));
  }, []);
  const schule = info?.schule || "die Schule, die diesen Server betreibt";
  return (
    <SchulRahmen schule={info?.schule}>
      <h1 className="font-serif text-[2.1rem] leading-tight tracking-[-0.03em]">Datenschutzhinweise</h1>
      <p className="mt-2 text-[0.9rem] text-[#1C120C]/55">Lenguini Situation Rooms auf dem Schulserver · Stand: Dezember 2026</p>

      <H2>1. Verantwortlich</H2>
      <P>Verantwortlich für die Verarbeitung ist {schule}. Der Server wird von der Schule selbst betrieben; Lenguini erhält keine Daten.</P>
      {info?.kontakt && (
        <div className="mt-3 whitespace-pre-line rounded-[2px] border border-[#1C120C]/12 bg-white px-4 py-3 text-[0.95rem] leading-7">
          <span className="block text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[#C65220]">Kontakt für Datenschutzfragen</span>
          {info.kontakt}
        </div>
      )}

      <H2>2. Worum es geht</H2>
      <P>
        Lehrkräfte stellen hier Aufträge in begehbaren 3D-Räumen bereit – mit eigenen Aufgaben, Material und Einstellungen für Whiteboard und Modell. Lernende öffnen einen Auftrag über Link, QR-Code oder Code, bearbeiten ihn im Unterricht oder zu Hause und geben ihre Arbeit ab. Die Lehrkraft sieht die Abgaben und gibt eine Rückmeldung.
      </P>

      <H2>3. Welche Daten verarbeitet werden</H2>
      <P>
        <strong>Lernende</strong> (ohne Konto):
      </P>
      <ul className="list-disc pl-5">
        <L>der selbst gewählte Name (Vorname oder Kürzel),</L>
        <L>Entwürfe, damit man auf einem anderen Gerät weiterarbeiten kann: Antworten und Whiteboards, der Stand im Modell des Raums, Markierungen im Material, Wortkarten, Notizen und die Gestaltung des Raums. Das sieht nur die lernende Person selbst; die Lehrkraft sieht lediglich, dass jemand an einer Aufgabe arbeitet,</L>
        <L>Abgaben: Antwort, Whiteboard als Bild und – bei Aufgaben mit Modell – eine kurze Zusammenfassung dessen, was im Modell entstanden ist. Das sieht die Lehrkraft,</L>
        <L>Bearbeitungsstand, Rückmeldungen der Lehrkraft und Zeitpunkte,</L>
        <L>ein Geräte-Schlüssel und ein Weiterarbeiten-Code (auf dem Server nur als nicht umkehrbarer Hash), auf geteilten Geräten dazu der Zeitpunkt der letzten Nutzung,</L>
        <L>zufällige Kennzeichen des Fensters und des Arbeitsstands, der zuletzt gespeichert wurde. Sie verhindern, dass sich zwei Geräte gegenseitig überschreiben, und sagen nichts über das Gerät aus.</L>
      </ul>
      <P>
        Es werden keine E-Mail-Adressen, Nachnamen, Klassenlisten, Merkmale des Geräts oder Standortdaten erhoben. Wer am Whiteboard oder im eigenen Raum ein Bild einfügt, speichert es mit. Der Browser verkleinert es vorher und entfernt dabei Angaben wie den Aufnahmeort. Bitte keine Fotos verwenden, auf denen Personen zu erkennen sind.
      </P>
      <P>
        <strong>Lehrkräfte</strong>: Anzeigename, Benutzername, Passwort (nur als scrypt-Hash), Sitzungen (nur als Hash), Aufträge und hochgeladenes Material.
      </P>
      <P>
        <strong>Technisch</strong>: Zum Schutz vor Missbrauch (z. B. Ausprobieren von Passwörtern oder Codes) zählt der Server Anfragen je IP-Adresse – nur im Arbeitsspeicher, nur als Hash mit bei jedem Start neuem Zufallswert und nach spätestens 20 Minuten verworfen. Gespeichert werden IP-Adressen vom Lenguini-Server nicht.
      </P>

      <H2>4. Zweck und Rechtsgrundlage</H2>
      <P>
        Die Verarbeitung dient dem Unterricht und der Bearbeitung von Aufgaben im Rahmen des Bildungs- und Erziehungsauftrags der Schule (Art. 6 Abs. 1 lit. e, Abs. 3 DSGVO in Verbindung mit den schulrechtlichen Vorschriften des Landes). Die Cookies sind für die Anmeldung technisch erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG); es gibt keine Cookies für Statistik oder Werbung.
      </P>

      <H2>5. Speicherort und Empfänger</H2>
      <P>
        Alle Daten liegen ausschließlich auf dem Server der Schule. Es gibt keine Weitergabe an Lenguini oder an Dritte, keine Tracker, keine Werbung und keine eingebundenen Dienste anderer Anbieter (Schriften, Karten, Videos). Einsehen können die Abgaben nur die Lehrkraft, der der Auftrag gehört, und – soweit technisch nötig – die IT-Administration der Schule.
      </P>

      <H2>6. Cookies und Speicher im Browser</H2>
      <ul className="list-disc pl-5">
        <L>Anmeldung der Lernenden: ein Cookie je Auftrag, auf dem eigenen Gerät 180 Tage. Auf Schulgeräten und geteilten Geräten gilt es nur, bis der Browser geschlossen wird, und höchstens zwei Stunden ohne Nutzung.</L>
        <L>Anmeldung der Lehrkräfte: ein Cookie, vier Stunden ab der letzten Nutzung, mit „Angemeldet bleiben“ 30 Tage.</L>
        <L>Der Raum speichert die Arbeit der Lernenden auch im Browser (localStorage), getrennt je Person und Auftrag. „Abmelden“ löscht sie sofort vom Gerät.</L>
        <L>Wer sich nicht abmeldet: Der Browser löscht abgelaufene Daten, sobald auf dem Gerät wieder ein Auftrag geöffnet wird – auf geteilten Geräten nach dem Ende der Anmeldung, auf eigenen nach der Löschfrist des Auftrags. Was noch nicht auf dem Schulserver liegt, bleibt auf geteilten Geräten bis zu acht Tage, damit die Person es mit ihrem Weiterarbeiten-Code retten kann.</L>
        <L>Die Sprachausgabe nutzt nur Stimmen, die auf dem Gerät selbst laufen; es wird kein Text an Dritte geschickt.</L>
        <L>Sprachaufnahmen im Projektmodus („Sprechen“): Das Mikrofon startet erst nach einem Klick auf „Aufnehmen“ und nach der Freigabe im Browser. Die Aufnahmen bleiben im Browser des Geräts (IndexedDB), getrennt je Person und Aufgabe, und gehen weder an den Schulserver noch an die Lehrkraft oder an Dritte. Man kann sie einzeln löschen; „Abmelden“ löscht sie mit den übrigen Daten vom Gerät.</L>
      </ul>

      <H2>7. Speicherdauer und Löschung</H2>
      <P>
        Die Daten der Lernenden werden automatisch gelöscht, sobald eine von der Lehrkraft festgelegte Zeit (30, 90, 180 oder 365 Tage) vergangen ist, in der die Person im Auftrag nichts mehr bearbeitet und keine neue Rückmeldung bekommen hat – spätestens, wenn im ganzen Auftrag so lange nichts mehr passiert ist. Die Frist steht beim Beitreten im Auftrag. Lehrkräfte können Abgaben jederzeit löschen. Lernende können ihre Daten jederzeit selbst löschen („Meine Daten löschen“). Konten von Lehrkräften bestehen, bis die Schule sie entfernt; dabei werden alle ihre Aufträge und Abgaben gelöscht.
      </P>

      <H2>8. Ihre Rechte</H2>
      <P>
        Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18) und Widerspruch (Art. 21) sowie das Recht auf Beschwerde bei der Datenschutzaufsichtsbehörde des Landes, in dem die Schule liegt (Art. 77). Bei Kindern und Jugendlichen können die Erziehungsberechtigten diese Rechte wahrnehmen. Wenden Sie sich dafür an den oben genannten Kontakt oder an die Lehrkraft.
      </P>

      <H2>9. Keine automatisierten Entscheidungen</H2>
      <P>
        Bewertet wird ausschließlich durch die Lehrkraft. Das Verhalten der Lernenden wird nicht ausgewertet. Der Berufskompass im Berufs-Atelier zeigt Berufe, die zu selbst gewählten Interessen passen. Er rechnet im Browser und bewertet niemanden. Die Auswahl liegt als Entwurf auf dem Schulserver; die Lehrkraft bekommt sie nur, wenn jemand eine Aufgabe mit diesem Modell abgibt.
      </P>
    </SchulRahmen>
  );
}
