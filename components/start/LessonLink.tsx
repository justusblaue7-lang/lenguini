"use client";

import type { CSSProperties, Ref } from "react";
import { useT } from "@/lib/i18n";

/** Knopf „Projektstunde ansehen“ – führt zur Filmszene der Lerntechniken */
export function LessonLink({ ref, className = "", style }: { ref?: Ref<HTMLAnchorElement>; className?: string; style?: CSSProperties }) {
  const t = useT();
  return (
    <a
      ref={ref}
      href="#konzept"
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-[2px] bg-white/90 px-5 py-2.5 text-sm font-semibold text-[#C2410C] ring-1 ring-[#F26A21]/25 transition duration-300 hover:bg-white hover:text-[#F26A21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C120C] ${className}`}
      style={style}
    >
      <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
        <path d="M6.5 4.2v11.6L15.5 10z" fill="currentColor" />
      </svg>
      {t("Projektstunde ansehen", "Watch a project lesson")}
    </a>
  );
}
