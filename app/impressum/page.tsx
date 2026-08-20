import type { Metadata } from "next";
import { H2, LegalLink, LegalPage, P } from "@/components/legal/LegalContent";

export const metadata: Metadata = {
  title: "Impressum – Lenguini",
  description: "Impressum gemäß § 5 TMG.",
};

export default function ImpressumPage() {
  return (
    <LegalPage title="Impressum">
      <H2>Angaben gemäß § 5 TMG</H2>
      <P>
        Justus Blaue
        <br />
        Hindenburgstraße 3
        <br />
        32257 Bünde
        <br />
        Deutschland
      </P>

      <H2>Kontakt</H2>
      <P>
        E-Mail:{" "}
        <LegalLink href="mailto:lenguini_edu@icloud.com">
          lenguini_edu@icloud.com
        </LegalLink>
      </P>

      <H2>Umsatzsteuer</H2>
      <P>
        Gemäß § 19 UStG wird keine Umsatzsteuer ausgewiesen und nicht erhoben
        (Kleinunternehmerregelung).
      </P>

      <H2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</H2>
      <P>Justus Blaue, Anschrift wie oben.</P>

      <H2>EU-Streitschlichtung</H2>
      <P>
        Die Europäische Kommission stellt eine Plattform zur
        Online-Streitbeilegung (OS) bereit:{" "}
        <LegalLink href="https://ec.europa.eu/consumers/odr/">
          https://ec.europa.eu/consumers/odr/
        </LegalLink>
        . Unsere E-Mail-Adresse finden Sie oben unter „Kontakt&quot;.
      </P>

      <H2>Verbraucherstreitbeilegung</H2>
      <P>
        Wir sind nicht bereit und nicht verpflichtet, an
        Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle
        teilzunehmen.
      </P>

      <H2>Haftung für Inhalte</H2>
      <P>
        Als Diensteanbieter sind wir gemäß § 7 Abs. 1 TMG für eigene Inhalte
        auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach
        §§ 8 bis 10 TMG sind wir als Diensteanbieter jedoch nicht
        verpflichtet, übermittelte oder gespeicherte fremde Informationen zu
        überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige
        Tätigkeit hinweisen.
      </P>

      <H2>Haftung für Links</H2>
      <P>
        Unser Angebot enthält Links zu externen Websites Dritter, etwa zu
        Google Meet, auf deren Inhalte wir keinen Einfluss haben. Deshalb
        können wir für diese fremden Inhalte auch keine Gewähr übernehmen.
        Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter
        oder Betreiber der Seiten verantwortlich.
      </P>
    </LegalPage>
  );
}
