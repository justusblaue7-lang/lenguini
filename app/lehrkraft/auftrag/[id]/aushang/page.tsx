import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { Aushang } from "@/components/schule/lehrkraft/Druck";

export const metadata: Metadata = { title: "Aushang", robots: { index: false, follow: false } };

export default async function AushangSeite({ params }: { params: Promise<{ id: string }> }) {
  if (!SCHULE) notFound();
  const { id } = await params;
  return <Aushang id={id} />;
}
