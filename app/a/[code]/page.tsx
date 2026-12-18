import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCHULE, codeNormal } from "@/lib/schule/typen";
import { SchuelerSeite } from "@/components/schule/SchuelerSeite";

export const metadata: Metadata = {
  title: "Auftrag",
  robots: { index: false, follow: false },
};

/** Auftrag für Lernende – nur auf dem Schulserver */
export default async function AuftragSeite({ params }: { params: Promise<{ code: string }> }) {
  if (!SCHULE) notFound();
  const { code } = await params;
  return <SchuelerSeite code={codeNormal(code)} />;
}
