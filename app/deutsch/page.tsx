import type { Metadata } from "next";
import { LernweltPage } from "../../components/lernwelt/LernweltPage";

export const metadata: Metadata = {
  title: "Lernwelt Deutsch | Lenguini",
  description: "Kultur, Grammatik und Vokabeln der deutschen Sprache – interaktiv erkunden mit Lenguini.",
};

export default function DeutschPage() {
  return <LernweltPage lang="de" />;
}
