import type { Metadata } from "next";
import { seite } from "@/lib/seo";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { H2, LegalLink, LegalPage, P } from "@/components/legal/LegalContent";

export const metadata: Metadata = seite("/impressum", "Impressum", "Impressum von Lenguini – Anbieterkennzeichnung, Kontakt und Verantwortliche für die Inhalte.");

export default function ImpressumPage() {
  // Schulserver: nur Aufträge, keine Seiten von lenguini.com
  if (SCHULE) notFound();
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
      <H2>Bildnachweise Situation Rooms</H2>
      <P>
        Fotos von Wikimedia Commons, zugeschnitten und farblich angepasst:
        Gutenberg-Presse – dronepicr,{" "}
        <LegalLink href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</LegalLink>;
        Heidelberger Tiegel – Clemens Pfeiffer, Wien; HP LaserJet 1100 – Norsk
        Teknisk Museum,{" "}
        <LegalLink href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</LegalLink>;
        Ultimaker Protobox – Guy Sie,{" "}
        <LegalLink href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</LegalLink>;
        Galerien von Shakespeare’s Globe, London (Prospekt des Filmsets
        „Shakespeares Bühne“) – McKay Savage,{" "}
        <LegalLink href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</LegalLink>;
        Plenarsaal der Assemblée nationale, Paris (Politik-Bankett) – PanierAvide,{" "}
        <LegalLink href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</LegalLink>;
        Dom und Campanile von Florenz, gesehen von der Loggia dei Lanzi (Prospekt
        des Filmsets „Florenz“, Himmel freigestellt) – Etienne (Li),{" "}
        <LegalLink href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</LegalLink>.
        Bearbeitete Fassungen der CC-BY-SA-Fotos stehen unter derselben Lizenz.
      </P>
      <P>
        Fotos des Mars-Hubschraubers Ingenuity (Ideenwerkstatt: Ideen-Generator
        und Leinwand der Pitchbühne) – NASA/JPL-Caltech, gemeinfrei.
      </P>
      <P>
        Buchumschläge des Verlags Legerio (Schreiberstube), gemeinfreie Werke über
        Wikimedia Commons, zugeschnitten: Vincent van Gogh, „Die Sternennacht“
        (1889); Iwan Aiwasowski, „Die neunte Woge“ (1850); Caspar David Friedrich,
        „Der Wanderer über dem Nebelmeer“ (um 1817) und „Abtei im Eichwald“
        (1809/10); Gustav Klimt, „Buchenwald I“ (1902); John Atkinson Grimshaw,
        „Park Row, Leeds“ (1882); William Morris, „Strawberry Thief“ (1883); Maria
        Sibylla Merian, Bananenblüte und -frucht aus „Metamorphosis insectorum
        Surinamensium“ (1705).
      </P>
      <P>
        Handschriften auf Karten und Notizen: Caveat, Kalam und Nanum Pen Script
        (SIL Open Font License 1.1), Permanent Marker (Apache License 2.0).
        Bauteile der Werkbank-Physik: Rapier (Apache License 2.0).
      </P>
      <P>
        Gemeinfrei oder CC0: NASA, National Park Service, NOAA National Marine
        Sanctuaries, U.S. Department of Agriculture, U.S. Department of Energy,
        Poly Haven sowie weitere Fotos und die historischen Buchumschläge von
        Wikimedia Commons.
      </P>
    </LegalPage>
  );
}
