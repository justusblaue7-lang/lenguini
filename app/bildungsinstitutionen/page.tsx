import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InstitutionenPage } from "@/components/institutionen/InstitutionenPage";
import { SCHULE } from "@/lib/schule/typen";

export const metadata: Metadata = {
  title: "Für Bildungsinstitutionen",
  description:
    "Lenguini Situation Rooms für den Sprachunterricht: Auftrag anlegen, per QR-Code teilen, im Raum arbeiten, Rückmeldung geben.",
  alternates: { canonical: "/bildungsinstitutionen" },
};

export default function BildungsinstitutionenPage() {
  // Schulserver: nur Aufträge, keine Seiten von lenguini.com
  if (SCHULE) notFound();
  return <InstitutionenPage />;
}
