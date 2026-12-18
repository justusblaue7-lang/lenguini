import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { AbgabenDruck } from "@/components/schule/lehrkraft/Druck";

export const metadata: Metadata = { title: "Abgaben drucken", robots: { index: false, follow: false } };

export default async function DruckSeite({ params }: { params: Promise<{ id: string }> }) {
  if (!SCHULE) notFound();
  const { id } = await params;
  return <AbgabenDruck id={id} />;
}
