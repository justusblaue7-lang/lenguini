import type { Metadata } from "next";
import { seite } from "@/lib/seo";
import { notFound } from "next/navigation";
import { InstitutionenPage } from "@/components/institutionen/InstitutionenPage";
import { SCHULE } from "@/lib/schule/typen";
import { lehrkraefteSichtbar } from "@/lib/startseite";

export const metadata: Metadata = seite(
  "/bildungsinstitutionen",
  "Situation Rooms für den Sprachunterricht",
  "Für Lehrkräfte: begehbare 3D-Räume für projektorientierten Sprachunterricht. Auftrag anlegen, per QR-Code teilen, Lernende im Raum arbeiten lassen und Rückmeldung geben. Kostenlos im Browser ausprobieren.",
);

export default function BildungsinstitutionenPage() {
  // Schulserver: nur Aufträge, keine Seiten von lenguini.com
  if (SCHULE || !lehrkraefteSichtbar) notFound();
  return <InstitutionenPage />;
}
