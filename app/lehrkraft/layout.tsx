import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { SCHULE } from "@/lib/schule/typen";
import { DEMO } from "@/lib/schule/demo/schalter";
import { TestServer } from "@/components/schule/demo/TestServer";

/** Schulserver – oder auf lenguini.com der Test-Server im Browser (lib/schule/demo) */
export default function Layout({ children }: { children: ReactNode }) {
  if (!SCHULE && !DEMO) notFound();
  return SCHULE ? children : <TestServer>{children}</TestServer>;
}
