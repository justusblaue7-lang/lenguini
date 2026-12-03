"use client";

import { useState } from "react";
import { downloadAnnotated } from "@/lib/situation-rooms/pdf-annotate";

/** Herunterladen – mit den eigenen Markierungen und Notizen (lib/situation-rooms/pdf-annotate) */
export function DownloadButton({ doc, t, className = "" }: { doc: { id: string; name: string }; t: (de: string, en: string) => string; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await downloadAnnotated(doc);
        } catch {
          window.location.href = `/api/shelf/file/${doc.id}?download=1`;
        } finally {
          setBusy(false);
        }
      }}
      aria-label={t("Herunterladen (mit Markierungen und Notizen)", "Download (with highlights and notes)")}
      title={t("Herunterladen – mit deinen Markierungen und Notizen", "Download – with your highlights and notes")}
      className={`flex shrink-0 items-center justify-center text-[#C65220] transition hover:bg-[#FFF1E6] disabled:opacity-60 ${className}`}
    >
      {busy ? (
        <span aria-hidden="true" className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#F26A21]/30 border-t-[#F26A21]" />
      ) : (
        <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true">
          <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}
