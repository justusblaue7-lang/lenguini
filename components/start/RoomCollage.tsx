"use client";

import Image from "next/image";
import { posterSrc } from "@/components/situation-rooms/posters";
import { useLocale, useT } from "@/lib/i18n";
import { ROOMS, type RoomId } from "@/lib/situation-rooms/rooms";
import { showRoom } from "@/lib/startseite";

/**
 * Collage der sechs Situation Rooms: ein Bild, durch gerade Schnitte geteilt und um die Mittelachse
 * gespiegelt. Jedes Feld führt zu seinem Raum weiter unten. Die Schnitte stehen als Eckpunkte in
 * Prozent der ganzen Fläche – `breit` ab 640 px (drei Spalten), `schmal` darunter (zwei Spalten).
 */
type Points = [number, number][];
const CUTS: Record<RoomId, { breit: Points; schmal: Points; at: string }> = {
  job: { breit: [[0, 0], [38, 0], [34.4, 46], [0, 54]], schmal: [[0, 0], [55, 0], [45, 33.3], [0, 33.3]], at: "70% 65%" },
  zukunft: { breit: [[38, 0], [62, 0], [65.6, 46], [34.4, 46]], schmal: [[55, 0], [100, 0], [100, 33.3], [45, 33.3]], at: "62% 72%" },
  business: { breit: [[62, 0], [100, 0], [100, 54], [65.6, 46]], schmal: [[45, 33.3], [100, 33.3], [100, 66.6], [55, 66.6]], at: "45% 60%" },
  studio: { breit: [[0, 54], [34.4, 46], [30, 100], [0, 100]], schmal: [[0, 33.3], [45, 33.3], [55, 66.6], [0, 66.6]], at: "66% 60%" },
  bestseller: { breit: [[34.4, 46], [65.6, 46], [70, 100], [30, 100]], schmal: [[0, 66.6], [55, 66.6], [45, 100], [0, 100]], at: "66% 55%" },
  frieden: { breit: [[65.6, 46], [100, 54], [100, 100], [70, 100]], schmal: [[55, 66.6], [100, 66.6], [100, 100], [45, 100]], at: "12% 70%" },
};

/** Lage und Schnittform eines Felds als CSS */
function place(points: Points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const l = Math.min(...xs);
  const t = Math.min(...ys);
  const w = Math.max(...xs) - l;
  const h = Math.max(...ys) - t;
  const clip = points.map(([x, y]) => `${(((x - l) / w) * 100).toFixed(2)}% ${(((y - t) / h) * 100).toFixed(2)}%`).join(",");
  return `left:${l}%;top:${t}%;width:${w.toFixed(2)}%;height:${h.toFixed(2)}%;clip-path:polygon(${clip})`;
}

const CSS =
  ROOMS.map((r) => `.rc-${r.id}{${place(CUTS[r.id].schmal)}}`).join("") +
  `@media (min-width:640px){${ROOMS.map((r) => `.rc-${r.id}{${place(CUTS[r.id].breit)}}`).join("")}}` +
  "@media (hover:hover){.rc:hover .rc-feld:not(:hover) img{filter:brightness(.62) saturate(.8)}}";

/** Die Fugen in Papierfarbe, überall gleich breit */
function Seams({ cut, className }: { cut: "breit" | "schmal"; className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}>
      {ROOMS.map((r) => (
        <polygon key={r.id} points={CUTS[r.id][cut].join(" ")} fill="none" stroke="#F4ECE0" strokeWidth="7" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

export function RoomCollage() {
  const t = useT();
  const { locale } = useLocale();

  return (
    // Höhe folgt dem Fenster, damit die ganze Collage auf dem Laptop ohne Scrollen zu sehen ist
    <nav
      aria-label={t("Die sechs Situation Rooms", "The six Situation Rooms")}
      className="rc relative mx-auto aspect-[5/6] w-full max-w-[76rem] sm:aspect-[2/1] sm:max-h-[max(19.5rem,calc(100svh-19.5rem))] lg:aspect-auto lg:h-[clamp(19.5rem,calc(100svh-19.5rem),31rem)]"
    >
      <style>{CSS}</style>
      {ROOMS.map((r) => (
        <a key={r.id} href="#raeume" onClick={() => showRoom(r.id)} className={`rc-feld rc-${r.id} group absolute block overflow-hidden bg-[#EFE6D8]`}>
          <Image
            src={posterSrc(r.id, locale)}
            alt=""
            fill
            loading="eager"
            sizes="(max-width: 639px) 64vw, (max-width: 1199px) 42vw, 36vw"
            quality={90}
            className="object-cover transition-[filter,transform] duration-500 ease-out motion-safe:group-hover:scale-[1.03]"
            style={{ objectPosition: CUTS[r.id].at }}
          />
          {/* Name des Raums beim Überfahren und bei Tastaturbedienung */}
          <span className="absolute bottom-[7%] left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#FFFBF6] px-3 py-1.5 text-[0.8125rem] font-medium text-[#1C120C] opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
            {t(r.title.de, r.title.en)}
          </span>
        </a>
      ))}
      <Seams cut="schmal" className="sm:hidden" />
      <Seams cut="breit" className="max-sm:hidden" />
    </nav>
  );
}
