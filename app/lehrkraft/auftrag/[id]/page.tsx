import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SCHULE } from "@/lib/schule/typen";
import { DEMO } from "@/lib/schule/demo/schalter";
import { LehrkraftRahmen } from "@/components/schule/lehrkraft/Rahmen";
import { Editor } from "@/components/schule/lehrkraft/Editor";

export const metadata: Metadata = { title: "Auftrag bearbeiten", robots: { index: false, follow: false } };

export default async function AuftragBearbeiten({ params }: { params: Promise<{ id: string }> }) {
  if (!SCHULE && !DEMO) notFound();
  const { id } = await params;
  return (
    <LehrkraftRahmen>
      <Suspense>
        {/* neuer Auftrag (z. B. nach „Kopie anlegen“) = frischer Editor ohne alten Zustand */}
        <Editor key={id} id={id} />
      </Suspense>
    </LehrkraftRahmen>
  );
}
