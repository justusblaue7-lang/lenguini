import type { Metadata } from "next";
import { seite } from "@/lib/seo";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { H2, LegalPage, P } from "@/components/legal/LegalContent";

export const metadata: Metadata = seite("/widerruf", "Widerrufsformular", "Muster-Widerrufsformular für Verträge mit Lenguini gemäß Art. 246a § 1 Abs. 2 EGBGB.");

export default function WiderrufPage() {
  // Schulserver: nur Aufträge, keine Seiten von lenguini.com
  if (SCHULE) notFound();
  return (
    <LegalPage title={"Muster-Widerrufs\u00ADformular"}>
      <P>
        Wenn Sie den Vertrag widerrufen wollen, können Sie dieses Formular
        ausfüllen und per E-Mail zurücksenden. Näheres zum Widerrufsrecht
        regelt § 10 unserer{" "}
        <a
          href="/agb"
          className="font-semibold text-[#8F3A1F] underline underline-offset-2 hover:text-[#723018]"
        >
          Allgemeinen Geschäftsbedingungen
        </a>
        .
      </P>

      <H2>An</H2>
      <P>
        Justus Blaue
        <br />
        Hindenburgstraße 3
        <br />
        32257 Bünde
        <br />
        lenguini_edu@icloud.com
      </P>

      <div className="mt-10 rounded-[3px] border border-dashed border-[#8F3A1F]/30 bg-[#FFFBF4] p-6 sm:p-8">
        <p className="text-base leading-8 text-[#3A1D12]/85">
          Hiermit widerrufe(n) ich/wir den von mir/uns abgeschlossenen Vertrag
          über die Erbringung der folgenden Dienstleistung:
        </p>
        <div className="mt-6 space-y-5 text-sm text-[#3A1D12]/85">
          <p className="border-b border-[#8F3A1F]/20 pb-2">Bestellt am:</p>
          <p className="border-b border-[#8F3A1F]/20 pb-2">
            Name des/der Verbraucher(s):
          </p>
          <p className="border-b border-[#8F3A1F]/20 pb-2">
            Anschrift des/der Verbraucher(s):
          </p>
          <p className="border-b border-[#8F3A1F]/20 pb-2">
            Unterschrift (nur bei Mitteilung auf Papier):
          </p>
        </div>
      </div>
    </LegalPage>
  );
}
