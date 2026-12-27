"use client";

import type { ReactNode } from "react";
import { demoEinschalten } from "@/lib/schule/demo/einschalten";

// schon beim Laden des Moduls – vor dem ersten Effekt der Seiten, die gleich nach dem Server fragen
demoEinschalten();

/** Seiten des Schulservers auf lenguini.com: Die Schnittstellen beantwortet der Test-Server im Browser */
export function TestServer({ children }: { children: ReactNode }) {
  demoEinschalten();
  return <>{children}</>;
}
