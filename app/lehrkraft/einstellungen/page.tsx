import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { DEMO } from "@/lib/schule/demo/schalter";
import { LehrkraftRahmen } from "@/components/schule/lehrkraft/Rahmen";
import { Konto } from "@/components/schule/lehrkraft/Konto";

export const metadata: Metadata = { title: "Einstellungen", robots: { index: false, follow: false } };

export default function Einstellungen() {
  if (!SCHULE && !DEMO) notFound();
  return (
    <LehrkraftRahmen>
      <Konto />
    </LehrkraftRahmen>
  );
}
