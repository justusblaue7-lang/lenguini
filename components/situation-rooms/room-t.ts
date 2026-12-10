"use client";

import { useCallback } from "react";
import { useLocale } from "@/lib/i18n";
import { useSituationState } from "@/lib/situation-rooms/store";
import { fillRoom, trRoom } from "@/lib/situation-rooms/room-i18n";
import type { TargetLang } from "@/lib/situation-rooms/vocab";

/** Die Sprache im Raum: gewählte Zielsprache, sonst die andere Seitensprache */
export function useRoomLang(): TargetLang {
  const s = useSituationState();
  const { locale } = useLocale();
  return s.lang ?? (locale === "de" ? "en" : "de");
}

/** Wie useT(), aber in der Raumsprache – im Raum ist alles in der gewählten Sprache */
export function useRoomT() {
  const lang = useRoomLang();
  return useCallback((de: string, en: string) => trRoom(lang, de, en), [lang]);
}

/** Text mit Platzhaltern {name} in der Raumsprache */
export function useRoomTv() {
  const lang = useRoomLang();
  return useCallback((de: string, en: string, vars: Record<string, string | number>) => fillRoom(trRoom(lang, de, en), vars), [lang]);
}
