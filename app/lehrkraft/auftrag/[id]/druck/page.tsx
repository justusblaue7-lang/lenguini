import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { DEMO } from "@/lib/schule/demo/schalter";
import { AbgabenDruck } from "@/components/schule/lehrkraft/Druck";

export const metadata: Metadata = { title: "Abgaben drucken", robots: { index: false, follow: false } };

export default async function DruckSeite({ params }: { params: Promise<{ id: string }> }) {
  if (!SCHULE && !DEMO) notFound();
  const { id } = await params;
  return <AbgabenDruck id={id} />;
}
