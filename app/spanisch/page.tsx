import type { Metadata } from "next";
import { LernweltPage } from "../../components/lernwelt/LernweltPage";

export const metadata: Metadata = {
  title: "Lernwelt Spanisch | Lenguini",
  description: "Kultur, Grammatik und Vokabeln der spanischen Sprache – interaktiv erkunden mit Lenguini.",
};

export default function SpanischPage() {
  return <LernweltPage lang="es" />;
}
