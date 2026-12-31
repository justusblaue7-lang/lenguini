import type { Metadata } from "next";
import { seite } from "@/lib/seo";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { H2, LegalLink, LegalPage, P } from "@/components/legal/LegalContent";

export const metadata: Metadata = seite("/agb", "AGB", "Allgemeine Geschäftsbedingungen für den Sprachunterricht bei Lenguini.");

export default function AGBPage() {
  // Schulserver: nur Aufträge, keine Seiten von lenguini.com
  if (SCHULE) notFound();
  return (
    <LegalPage title={"Allgemeine Geschäfts\u00ADbedingungen"} updated="Stand: August 2026">
      <H2>1. Anbieter und Geltungsbereich</H2>
      <P>
        Diese Bedingungen gelten für alle Verträge über Sprachunterricht
        zwischen Justus Blaue, Hindenburgstraße 3, 32257 Bünde, E-Mail{" "}
        <LegalLink href="mailto:lenguini_edu@icloud.com">
          lenguini_edu@icloud.com
        </LegalLink>{" "}
        (nachfolgend „Lenguini&quot;) und der buchenden Person (nachfolgend
        „Teilnehmer&quot;). Abweichende Bedingungen des Teilnehmers gelten nur,
        wenn Lenguini ihnen schriftlich zustimmt.
      </P>

      <H2>2. Leistung</H2>
      <P>
        Lenguini erteilt Sprachunterricht in Deutsch, Englisch, Spanisch und
        Französisch. Der Unterricht findet ausschließlich online per
        Videokonferenz statt.
      </P>
      <P>
        Eine Unterrichtseinheit dauert wahlweise 50 oder 80 Minuten. Das
        gewählte Format wird bei der Buchung festgelegt und gilt für den
        jeweiligen Buchungszeitraum.
      </P>
      <P>
        Lenguini schuldet die fachgerechte Durchführung des Unterrichts,
        nicht einen bestimmten Lernerfolg. Ergebnisse in Prüfungen oder
        Zertifikaten hängen maßgeblich von der Mitarbeit des Teilnehmers ab.
      </P>
      <P>
        Ein auf der Website angebotener Einstufungstest dient der
        Orientierung. Er ersetzt keine Sprachstandsdiagnostik und begründet
        keinen Anspruch auf eine bestimmte Niveaustufe.
      </P>

      <H2>3. Vertragsschluss</H2>
      <P>
        Die Darstellung von Kursen und Preisen auf der Website ist kein
        bindendes Angebot. Mit der Buchungsanfrage gibt der Teilnehmer ein
        Angebot ab. Der Vertrag kommt zustande, sobald Lenguini die Buchung
        per E-Mail bestätigt oder den Termin verbindlich zusagt.
      </P>

      <H2>4. Buchungsformen, Preise und Zahlung</H2>
      <P>
        Es gelten die zum Zeitpunkt der Buchung auf der Website ausgewiesenen
        Preise. Lenguini ist Kleinunternehmer im Sinne des § 19 UStG;
        Umsatzsteuer wird nicht ausgewiesen und nicht erhoben.
      </P>
      <P>Es bestehen zwei Buchungsformen:</P>
      <P>
        <strong className="text-[#1C120C]">Einzelstunden.</strong> Einzelne
        Unterrichtseinheiten werden gesondert vereinbart und sind vor der
        jeweiligen Einheit zu zahlen.
      </P>
      <P>
        <strong className="text-[#1C120C]">Monatliches Stundenkontingent.</strong>{" "}
        Der Teilnehmer bucht für einen Kalendermonat eine feste Anzahl von
        Einheiten, üblicherweise vier, sechs oder acht. Das Kontingent ist zu
        Beginn des Monats vollständig zu zahlen. Für jede durchgeführte
        Einheit verringert sich das Stundenkonto um eine Einheit.
      </P>
      <P>
        Die Einheiten eines Monatskontingents sind innerhalb des gebuchten
        Kalendermonats abzunehmen. Nicht abgenommene Einheiten verfallen mit
        Ablauf des Monats; eine Übertragung in den Folgemonat oder eine
        Erstattung findet nicht statt. Lenguini bietet dem Teilnehmer im
        Rahmen der verfügbaren Termine ausreichend Terminmöglichkeiten an, um
        das Kontingent im Buchungsmonat abnehmen zu können.
      </P>
      <P>
        Die Zahlung erfolgt per Überweisung, sofern nichts anderes vereinbart
        ist. Preisänderungen berühren bereits bezahlte Monatskontingente
        nicht.
      </P>

      <H2>5. Laufzeit und Kündigung</H2>
      <P>
        Ein Vertrag über ein monatliches Stundenkontingent gilt für den
        gebuchten Kalendermonat. Er verlängert sich nur, wenn beide Seiten
        dies ausdrücklich vereinbaren; eine automatische Verlängerung findet
        nicht statt.
      </P>
      <P>
        Wurde ausdrücklich eine fortlaufende Buchung vereinbart, kann diese
        von beiden Seiten mit einer Frist von 14 Tagen zum Monatsende in
        Textform gekündigt werden. Das Recht zur außerordentlichen Kündigung
        aus wichtigem Grund bleibt unberührt.
      </P>

      <H2>6. Termine und Absagen</H2>
      <P>Termine werden einvernehmlich vereinbart.</P>
      <P>
        Der Teilnehmer kann einen vereinbarten Termin bis 24 Stunden vor
        Beginn kostenfrei absagen oder verschieben. Die Einheit bleibt in
        diesem Fall auf dem Stundenkonto erhalten und kann innerhalb desselben
        Kalendermonats nachgeholt werden.
      </P>
      <P>
        Bei späterer Absage oder Nichterscheinen gilt die Einheit als
        erbracht und wird berechnet beziehungsweise vom Stundenkonto
        abgezogen. Weist der Teilnehmer eine kurzfristige Erkrankung oder
        einen vergleichbaren unabwendbaren Verhinderungsgrund nach, bleibt
        die Einheit erhalten.
      </P>
      <P>
        Erscheint der Teilnehmer verspätet, verkürzt sich die Einheit
        entsprechend. Erscheint Lenguini verspätet, wird die Zeit nachgeholt
        oder gutgeschrieben.
      </P>
      <P>
        Muss Lenguini einen Termin absagen, wird ein Ersatztermin angeboten.
        Kommt innerhalb des Buchungsmonats kein Ersatztermin zustande, wird
        die Einheit erstattet.
      </P>

      <H2>7. Technische Voraussetzungen</H2>
      <P>
        Der Teilnehmer sorgt für eine geeignete Internetverbindung sowie
        funktionsfähige Kamera und Mikrofon. Fällt eine Einheit aus Gründen
        aus, die im Verantwortungsbereich des Teilnehmers liegen, gilt sie
        als erbracht.
      </P>
      <P>
        Bei technischen Störungen im Verantwortungsbereich von Lenguini wird
        die Einheit nachgeholt oder erstattet. Lässt sich eine Störung keiner
        Seite zuordnen und ist mehr als die Hälfte der Zeit betroffen, bleibt
        die Einheit auf dem Stundenkonto erhalten.
      </P>

      <H2>8. Aufzeichnungen und Unterrichtsmaterial</H2>
      <P>
        Aufzeichnungen des Unterrichts sind nur mit vorheriger ausdrücklicher
        Zustimmung beider Seiten zulässig.
      </P>
      <P>
        Von Lenguini bereitgestellte Materialien sind urheberrechtlich
        geschützt. Sie dürfen ausschließlich für den eigenen Lerngebrauch
        verwendet und weder vervielfältigt noch weitergegeben oder
        veröffentlicht werden.
      </P>

      <H2>9. Minderjährige</H2>
      <P>
        Teilnehmer unter 18 Jahren können nur mit Zustimmung eines
        Erziehungsberechtigten buchen. Vertragspartner ist in diesem Fall der
        Erziehungsberechtigte.
      </P>

      <H2>10. Widerrufsrecht für Verbraucher</H2>
      <P>
        Verbraucher haben das Recht, binnen vierzehn Tagen ohne Angabe von
        Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt
        vierzehn Tage ab dem Tag des Vertragsschlusses.
      </P>
      <P>
        Um das Widerrufsrecht auszuüben, müssen Sie Lenguini (Justus Blaue,
        Hindenburgstraße 3, 32257 Bünde, lenguini_edu@icloud.com) mittels
        einer eindeutigen Erklärung, etwa per E-Mail, über Ihren Entschluss
        informieren. Zur Wahrung der Frist genügt die rechtzeitige Absendung.
      </P>
      <P>
        <strong className="text-[#1C120C]">Folgen des Widerrufs:</strong>{" "}
        Lenguini erstattet alle erhaltenen Zahlungen unverzüglich und
        spätestens binnen vierzehn Tagen ab Zugang der Widerrufserklärung,
        über dasselbe Zahlungsmittel wie bei der ursprünglichen Zahlung. Haben
        Sie verlangt, dass der Unterricht während der Widerrufsfrist beginnt,
        schulden Sie einen angemessenen Betrag für die bis zum Widerruf
        bereits durchgeführten Einheiten.
      </P>
      <P>
        <strong className="text-[#1C120C]">Vorzeitiger Beginn:</strong> Soll der
        Unterricht vor Ablauf der Widerrufsfrist beginnen, ist dazu Ihre
        ausdrückliche Zustimmung erforderlich. Das Widerrufsrecht erlischt
        bei vollständiger Erbringung der Leistung, wenn Sie dieser
        vorzeitigen Erbringung ausdrücklich zugestimmt und zugleich
        bestätigt haben, dass Sie mit vollständiger Vertragserfüllung Ihr
        Widerrufsrecht verlieren.
      </P>
      <P>
        Ein Muster-Widerrufsformular finden Sie hier:{" "}
        <LegalLink href="/widerruf">lenguini.com/widerruf</LegalLink>.
      </P>

      <H2>11. Haftung</H2>
      <P>
        Lenguini haftet unbeschränkt für Schäden aus der Verletzung von
        Leben, Körper oder Gesundheit sowie für Vorsatz und grobe
        Fahrlässigkeit.
      </P>
      <P>
        Bei leicht fahrlässiger Verletzung einer Pflicht, deren Erfüllung die
        ordnungsgemäße Durchführung des Vertrags überhaupt erst ermöglicht
        und auf deren Einhaltung der Teilnehmer regelmäßig vertrauen darf,
        ist die Haftung auf den vertragstypischen, vorhersehbaren Schaden
        begrenzt. Im Übrigen ist die Haftung für leichte Fahrlässigkeit
        ausgeschlossen.
      </P>
      <P>Die Haftung nach dem Produkthaftungsgesetz bleibt unberührt.</P>

      <H2>12. Datenschutz</H2>
      <P>
        Die Verarbeitung personenbezogener Daten richtet sich nach der{" "}
        <LegalLink href="/datenschutz">Datenschutzerklärung</LegalLink>,
        abrufbar unter lenguini.com/datenschutz.
      </P>

      <H2>13. Änderungen dieser Bedingungen</H2>
      <P>
        Lenguini kann diese Bedingungen für künftige Buchungen ändern. Für
        bereits geschlossene Verträge gilt die bei Vertragsschluss gültige
        Fassung.
      </P>

      <H2>14. Schlussbestimmungen</H2>
      <P>
        Es gilt deutsches Recht. Zwingende Verbraucherschutzvorschriften des
        Staates, in dem der Teilnehmer seinen gewöhnlichen Aufenthalt hat,
        bleiben unberührt.
      </P>
      <P>
        Lenguini ist nicht verpflichtet und nicht bereit, an
        Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle
        teilzunehmen.
      </P>
      <P>
        Sollte eine Bestimmung unwirksam sein, bleibt die Wirksamkeit der
        übrigen Bestimmungen unberührt.
      </P>
    </LegalPage>
  );
}
