import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { LernweltPage } from "../../components/lernwelt/LernweltPage";

export const metadata: Metadata = {
  title: "Lernwelt Spanisch | Lenguini",
  description: "Kultur, Grammatik und Vokabeln der spanischen Sprache – interaktiv erkunden mit Lenguini.",
};

export default function SpanischPage() {
  // Schulserver: nur Aufträge, keine Seiten von lenguini.com
  if (SCHULE) notFound();
  return <LernweltPage lang="es" />;
}
