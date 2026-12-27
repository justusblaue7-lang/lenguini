import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { DEMO } from "@/lib/schule/demo/schalter";
import { LehrkraftRahmen } from "@/components/schule/lehrkraft/Rahmen";
import { Uebersicht } from "@/components/schule/lehrkraft/Uebersicht";

export const metadata: Metadata = { title: "Für Lehrkräfte", robots: { index: false, follow: false } };

export default function LehrkraftSeite() {
  if (!SCHULE && !DEMO) notFound();
  return (
    <LehrkraftRahmen>
      <Uebersicht />
    </LehrkraftRahmen>
  );
}
