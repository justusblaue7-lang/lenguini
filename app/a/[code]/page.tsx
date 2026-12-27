import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCHULE, codeNormal } from "@/lib/schule/typen";
import { DEMO } from "@/lib/schule/demo/schalter";
import { SchuelerSeite } from "@/components/schule/SchuelerSeite";

export const metadata: Metadata = {
  title: "Auftrag",
  robots: { index: false, follow: false },
};

/** Auftrag für Lernende – auf dem Schulserver und im Test-Server (lenguini.com) */
export default async function AuftragSeite({ params }: { params: Promise<{ code: string }> }) {
  if (!SCHULE && !DEMO) notFound();
  const { code } = await params;
  return <SchuelerSeite code={codeNormal(code)} />;
}
