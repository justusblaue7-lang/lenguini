"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/motion";
import { posterSrc } from "@/components/situation-rooms/posters";
import { TITEL } from "@/components/titel";
import { useLocale, useT } from "@/lib/i18n";
import { ROOMS, type RoomId } from "@/lib/situation-rooms/rooms";
import { showRoom } from "@/lib/startseite";

/**
 * Die sechs Situation Rooms als Rund: in der Mitte ein rundes Fenster mit einem Raum, darum ein Ring
 * aus sechs Bögen, je Raum einer. Wer über einen Bogen fährt, holt den Raum in die Mitte; ein Klick
 * führt zum Raum weiter unten. Ohne Zutun wechselt die Mitte langsam weiter.
 *
 * Maße in Prozent des Durchmessers.
 */
const AUSSEN = 50;
const INNEN = 30.2;
const MITTE = 28.6;
const FUGE = 1.6;
const WECHSEL_MS = 4500;

/** Bildausschnitt je Raum: im Bogen und in der Mitte (object-position) */
const AUSSCHNITT: Record<RoomId, { bogen: string; mitte: string }> = {
  job: { bogen: "50% 50%", mitte: "38% 50%" },
  frieden: { bogen: "70% 50%", mitte: "45% 50%" },
  zukunft: { bogen: "62% 50%", mitte: "55% 50%" },
  bestseller: { bogen: "50% 45%", mitte: "50% 50%" },
  studio: { bogen: "62% 50%", mitte: "55% 50%" },
  business: { bogen: "50% 50%", mitte: "50% 50%" },
};

/** Bogen i (0 = oben, im Uhrzeigersinn) mit überall gleich breiten Fugen: Lage und Schnittform als CSS */
function bogen(i: number) {
  const halb = Math.PI / 6;
  const m = (i * Math.PI) / 3;
  const rand = (r: number) => halb - Math.asin(FUGE / 2 / r);
  const N = 24;
  const p: [number, number][] = [];
  const punkt = (a: number, r: number) => p.push([50 + Math.sin(a) * r, 50 - Math.cos(a) * r]);
  for (let k = 0; k <= N; k++) punkt(m - rand(AUSSEN) + (2 * rand(AUSSEN) * k) / N, AUSSEN);
  for (let k = N; k >= 0; k--) punkt(m - rand(INNEN) + (2 * rand(INNEN) * k) / N, INNEN);
  const xs = p.map(([x]) => x);
  const ys = p.map(([, y]) => y);
  const [l, t] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - l, Math.max(...ys) - t];
  return {
    left: `${l.toFixed(3)}%`,
    top: `${t.toFixed(3)}%`,
    width: `${w.toFixed(3)}%`,
    height: `${h.toFixed(3)}%`,
    clipPath: `polygon(${p.map(([x, y]) => `${(((x - l) / w) * 100).toFixed(2)}% ${(((y - t) / h) * 100).toFixed(2)}%`).join(",")})`,
  };
}
const BOEGEN = ROOMS.map((_, i) => bogen(i));

export function RoomRund() {
  const t = useT();
  const { locale } = useLocale();
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [aktiv, setAktiv] = useState(0);
  const [ruht, setRuht] = useState(false);
  const [sichtbar, setSichtbar] = useState(false);
  const raum = ROOMS[aktiv];

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => setSichtbar(e.some((x) => x.isIntersecting)), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || ruht || !sichtbar) return;
    const id = window.setInterval(() => setAktiv((i) => (i + 1) % ROOMS.length), WECHSEL_MS);
    return () => window.clearInterval(id);
  }, [reduced, ruht, sichtbar]);

  return (
    <nav
      ref={ref}
      aria-label={t("Die sechs Situation Rooms", "The six Situation Rooms")}
      onPointerEnter={(e) => e.pointerType === "mouse" && setRuht(true)}
      onPointerLeave={() => setRuht(false)}
      onFocus={() => setRuht(true)}
      onBlur={() => setRuht(false)}
      className="mx-auto w-fit"
    >
      {/* Der Durchmesser folgt dem Fenster: auf dem Laptop ist das ganze Rund ohne Scrollen zu sehen */}
      <div className="relative aspect-square w-[min(calc(100vw-2.5rem),clamp(18rem,calc(100svh-23rem),29rem))]">
        {ROOMS.map((r, i) => (
          <a
            key={r.id}
            href="#raeume"
            aria-label={t(r.title.de, r.title.en)}
            onClick={() => showRoom(r.id)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setAktiv(i)}
            onFocus={() => setAktiv(i)}
            className="absolute block overflow-hidden bg-[#EFE6D8] focus-visible:outline-none"
            style={BOEGEN[i]}
          >
            <Image
              src={posterSrc(r.id, locale)}
              alt=""
              fill
              loading="eager"
              sizes="(max-width: 639px) 75vw, 32rem"
              quality={90}
              className={`object-cover transition-[filter,opacity] duration-700 ease-out ${i === aktiv ? "" : "opacity-80 saturate-[0.72]"}`}
              style={{ objectPosition: AUSSCHNITT[r.id].bogen }}
            />
          </a>
        ))}

        {/* Das runde Fenster in der Mitte */}
        <a
          href="#raeume"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => showRoom(raum.id)}
          className="absolute block overflow-hidden bg-[#EFE6D8]"
          style={{ inset: `${50 - MITTE}%`, clipPath: "circle(50%)" }}
        >
          {ROOMS.map((r, i) => (
            <Image
              key={r.id}
              src={posterSrc(r.id, locale)}
              alt=""
              fill
              loading="eager"
              sizes="(max-width: 639px) 95vw, 30rem"
              quality={90}
              className={`object-cover transition-opacity duration-700 ease-out ${i === aktiv ? "opacity-100" : "opacity-0"}`}
              style={{ objectPosition: AUSSCHNITT[r.id].mitte }}
            />
          ))}
        </a>
      </div>

      {/* Name des Raums in der Mitte */}
      <p aria-hidden="true" className={`mt-4 text-center text-[1.35rem] leading-tight text-[#1C120C] ${TITEL}`}>
        {t(raum.title.de, raum.title.en)}
      </p>
    </nav>
  );
}
