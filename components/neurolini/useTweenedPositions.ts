"use client";

import { useEffect, useRef, useState } from "react";
import type { Pos, Positions } from "@/lib/neurolini/net-layout";
import { reducedMotionNow } from "@/lib/motion";

const ease = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);

/**
 * Lässt die Wörter eines Netzes weich an ihren neuen Platz gleiten, wenn eine Verbindung entsteht:
 * So sieht man, wie zusammenrückt, was zusammengehört. Neue Wörter kommen aus `origin` (dem Begriff).
 * Bei reduzierter Bewegung springen sie direkt dorthin.
 */
export function useTweenedPositions(target: Positions, origin: Pos, ms = 750): Positions {
  const [shown, setShown] = useState<Positions>(target);
  const current = useRef<Positions>(target);

  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    let raf = 0;
    if (reducedMotionNow()) {
      raf = requestAnimationFrame(() => {
        current.current = target;
        setShown(target);
      });
      return () => cancelAnimationFrame(raf);
    }
    const start = performance.now();
    const frame = (now: number) => {
      const k = ease(Math.min(1, (now - start) / ms));
      const next = new Map<string, Pos>();
      for (const [id, to] of target) {
        const a = from.get(id) ?? origin;
        next.set(id, { x: a.x + (to.x - a.x) * k, y: a.y + (to.y - a.y) * k });
      }
      current.current = k >= 1 ? target : next;
      setShown(k >= 1 ? target : next);
      if (k < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // origin ändert sich nur mit der Aufteilung; dann gilt ohnehin ein neues Ziel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, ms]);

  return shown;
}
