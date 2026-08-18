import type { Metadata } from "next";
import { LernweltPage } from "../../components/lernwelt/LernweltPage";

export const metadata: Metadata = {
  title: "Lernwelt Französisch | Lenguini",
  description: "Kultur, Grammatik und Vokabeln der französischen Sprache – interaktiv erkunden mit Lenguini.",
};

export default function FranzoesischPage() {
  return <LernweltPage lang="fr" />;
}
