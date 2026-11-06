"use client";

import type { Phase } from "@/lib/neurolini/brain";
import type { Dish } from "@/lib/neurolini/dishes";
import type { Guest } from "@/lib/neurolini/kitchen";
import type { Text } from "@/lib/neurolini/lang";
import { useT } from "@/lib/i18n";
import { BrainStage } from "./BrainStage";
import type { Lens, NetLink } from "./ConceptNet";
import { Glyph, type IconId } from "./icons";
import { KitchenStage, type Jar } from "./KitchenStage";
import type { GuestMood } from "./TigerGuest";

const VIEWS: { id: Lens; icon: IconId; name: Text }[] = [
  { id: "kitchen", icon: "pot", name: ["Küche", "Kitchen"] },
  { id: "brain", icon: "brain", name: ["Gehirn", "Brain"] },
];

/**
 * Die Bühne von Neurolini mit der Wahl der Ansicht: Lenguinis Küche (das Bild) oder das Gehirn
 * (was dabei wirklich passiert). Ein Schalter für alles – Bühne, Netz und Legende folgen ihm.
 */
export function Scene({
  lens,
  onLens,
  dish,
  jars,
  links,
  emphasis,
  solo,
  speech,
  steps,
  phase,
  heat,
  served,
  guests,
  pulse,
  focus,
  onFocus,
}: {
  lens: Lens;
  onLens: (lens: Lens) => void;
  dish: Dish;
  jars: Jar[];
  links: NetLink[];
  /** Verbindungen, um die es gerade geht. */
  emphasis?: ReadonlySet<string>;
  /** Beim Abruf: nur dieses Wortpaar zeigen. */
  solo?: readonly [string, string];
  speech: string;
  steps: { label: Text; tech: string; done: boolean }[];
  phase: Phase;
  heat: number;
  served: boolean;
  guests: Record<Guest, GuestMood>;
  pulse?: number;
  focus: string | null;
  onFocus: (label: string | null) => void;
}) {
  const t = useT();
  return (
    <div>
      <div className="mb-2.5 flex justify-end">
        <div role="radiogroup" aria-label={t("Erklärt als", "Explained as")} className="inline-flex items-center rounded-full border border-[#8F3A1F]/15 bg-white p-0.5 shadow-[0_6px_16px_rgba(80,45,24,0.06)]">
          <span className="px-2.5 text-[0.68rem] font-semibold text-[#8F3A1F]/65">{t("Erklärt als", "Explained as")}</span>
          {VIEWS.map((v) => {
            const on = lens === v.id;
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onLens(v.id)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F26A21] ${
                  on ? (v.id === "brain" ? "bg-[#1C120C] text-white" : "bg-[#F26A21] text-white") : "text-[#6B3B24] hover:text-[#1C120C]"
                }`}
              >
                <Glyph id={v.icon} className="h-3.5 w-3.5" />
                {t(v.name[0], v.name[1])}
              </button>
            );
          })}
        </div>
      </div>
      {lens === "brain" ? (
        <BrainStage dish={dish} jars={jars} links={links} emphasis={emphasis} solo={solo} speech={speech} phase={phase} steps={steps} heat={heat} focus={focus} onFocus={onFocus} />
      ) : (
        <KitchenStage dish={dish} jars={jars} speech={speech} steps={steps} heat={heat} served={served} guests={guests} pulse={pulse} focus={focus} onFocus={onFocus} />
      )}
    </div>
  );
}
