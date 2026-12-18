/**
 * Berufskompass: was Panel und Raum gemeinsam brauchen – Treffer zum gespeicherten Stand und das
 * Bild für das Zifferblatt im Raum (Richtungen in der Raumsprache, eigenes Profil, gewählter Beruf,
 * passende Berufe hervorgehoben, Richtung der Nadel).
 */

import { BERUFE, berufById } from "./berufe-liste";
import { DIRS, abgleich, dirIndex, nadel, pick, profilBeruf, profilWahl, type KompassStand, type Treffer } from "./berufe";
import type { KompassFace } from "./kompass-face";
import type { TargetLang } from "./vocab";

export { loadKompass } from "./berufe";

/** so viele Treffer leuchten auf dem Zifferblatt */
export const TOP = 6;

export function treffer(s: KompassStand): Treffer[] {
  return abgleich(BERUFE, { fach: s.fach, sozial: s.sozial, weg: s.weg, orte: s.orte });
}

export function kompassFaceOf(s: KompassStand, lang: TargetLang, list?: readonly Treffer[]): { face: KompassFace; needle: number | null } {
  const top = new Set((list ?? treffer(s)).slice(0, TOP).map((t) => t.b.id));
  const sel = berufById(s.sel);
  const n = nadel(s.fach);
  return {
    face: {
      dirs: DIRS.map((d) => ({ name: pick(d.name, lang), abc: pick(d.abc, lang) })),
      wahl: profilWahl(s.fach),
      beruf: sel ? profilBeruf(sel) : null,
      jobs: BERUFE.map((b) => ({ nr: b.nr, dir: dirIndex(b.dir), hot: b.id === s.sel ? 2 : top.has(b.id) ? 1 : 0 })),
    },
    needle: n?.deg ?? null,
  };
}
