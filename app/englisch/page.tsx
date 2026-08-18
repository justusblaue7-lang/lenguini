import type { Metadata } from "next";
import { LernweltPage } from "../../components/lernwelt/LernweltPage";

export const metadata: Metadata = {
  title: "Lernwelt Englisch | Lenguini",
  description: "Kultur, Grammatik und Vokabeln der englischen Sprache – interaktiv erkunden mit Lenguini.",
};

export default function EnglischPage() {
  return <LernweltPage lang="en" />;
}
