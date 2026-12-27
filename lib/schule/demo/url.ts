"use client";

import { useEffect, useState } from "react";
import { demoAdresse } from "./schalter";

/**
 * Adresse einer Datei des Schulservers für <img> und <a> (Whiteboard-Bild, PDF). Im Test-Server liegt
 * die Datei im Browser: Sie kommt dann als blob:-Adresse; solange sie lädt, ist die Adresse undefined.
 */
export function useSchulDatei(url: string): string | undefined {
  const [blob, setBlob] = useState<{ url: string; blob: string } | null>(null);
  const demo = demoAdresse(url);
  useEffect(() => {
    if (!demo) return;
    let alive = true;
    let b: string | null = null;
    void fetch(url)
      .then((r) => (r.ok ? r.blob() : null))
      .then((x) => {
        if (!alive || !x) return;
        b = URL.createObjectURL(x);
        setBlob({ url, blob: b });
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (b) URL.revokeObjectURL(b);
    };
  }, [url, demo]);
  if (!demo) return url;
  return blob?.url === url ? blob.blob : undefined;
}
