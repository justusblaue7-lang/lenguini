/**
 * Was die lernende Person im interaktiven Modell des Raums gemacht hat – als kurze Zeilen auf
 * Deutsch. Wird bei einer Abgabe für die Lehrkraft mitgeschickt (Aufgaben mit „Modell“) und hilft der
 * lernenden Person, zwei Fassungen zu vergleichen. Ohne `inhalt` zählt der Stand im Browser, sonst
 * dieser Teil des Raumstands („modell-…“ in raumstand.ts).
 */
import type { MapKind } from "../situation-rooms/verlag";
import type { RoomId } from "../situation-rooms/rooms";
import type { CityPiece, Scenario } from "../situation-rooms/city";
import { GRENZEN, type ModellStand } from "./typen";

/** lange Texte auf Zeilen mit höchstens 300 Zeichen verteilen (an Wortgrenzen) */
function zeilenVon(kopf: string, text: string): string[] {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return [];
  const out: string[] = [];
  let rest = `${kopf}: ${t}`;
  while (rest.length > GRENZEN.modellZeile) {
    let cut = rest.lastIndexOf(" ", GRENZEN.modellZeile - 1);
    if (cut < 200) cut = GRENZEN.modellZeile - 1;
    out.push(rest.slice(0, cut));
    rest = `… ${rest.slice(cut).trim()}`;
  }
  out.push(rest);
  return out;
}

const euro = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

export async function modellZusammenfassung(raum: RoomId, inhalt?: string): Promise<ModellStand | null> {
  try {
    const z: string[] = [];
    let titel = "";
    if (raum === "job") {
      const { loadKompass, treffer, TOP } = await import("../situation-rooms/berufskompass");
      const { INTERESTS, SOCIAL } = await import("../situation-rooms/berufe");
      const { berufById } = await import("../situation-rooms/berufe-liste");
      const s = loadKompass(inhalt);
      titel = "Berufskompass";
      if (!s.fach.length && !s.sozial.length && !s.sel) return null;
      if (s.fach.length) z.push(`Interessen: ${s.fach.map((id) => INTERESTS.find((i) => i.id === id)?.name[0] ?? id).join(", ")}`);
      if (s.sozial.length) z.push(`So möchte ich arbeiten: ${s.sozial.map((id) => SOCIAL.find((i) => i.id === id)?.name[0] ?? id).join(", ")}`);
      z.push(`Wege: ${s.weg === "a" ? "ohne Studium" : s.weg === "s" ? "mit Studium" : "alle"}`);
      if (s.fach.length || s.sozial.length) z.push(`Top ${TOP}: ${treffer(s).slice(0, TOP).map((t, i) => `${i + 1}. ${t.b.name[0]}`).join(" · ")}`);
      const b = s.sel ? berufById(s.sel) : null;
      if (b) z.push(`Gewählter Beruf: ${b.name[0]}`);
    } else if (raum === "frieden") {
      const L = await import("../situation-rooms/lengione");
      const s = L.loadLengione(inhalt);
      titel = "Stadtparlament Lengione";
      if (!s.decisions.length && !s.own.length && !s.elections.length) return null;
      const sitze = L.seatsOf(s.shares);
      z.push(`Legislatur ${s.term} · freies Budget ${euro(s.budget)}`);
      z.push(`Sitze: ${L.PARTIES.map((p) => `${p.short.de} ${sitze[p.id]}`).join(" · ")}`);
      for (const o of s.own.slice(0, 6)) z.push(...zeilenVon(`Eigener Antrag „${o.title}“`, `${o.desc} (${euro(o.cost)})`));
      for (const d of s.decisions.slice(-12)) {
        const m = L.MEASURES.find((x) => x.id === d.id);
        const name = m ? m.title.de : (s.own.find((x) => x.id === d.id)?.title ?? d.id);
        z.push(`${d.ok ? "Beschlossen" : "Abgelehnt"}: ${name}${d.variant === "comp" ? " (Kompromiss)" : ""} – ${d.yes} Ja, ${d.no} Nein, ${d.abstain} Enthaltungen`);
      }
      for (const e of s.elections.slice(-3)) z.push(`Wahl nach Legislatur ${e.term}: Lenguini-Partei ${e.seatsBefore.lenguini} → ${e.seatsAfter.lenguini} Sitze`);
    } else if (raum === "zukunft") {
      const { cityOf, getSituationState } = await import("../situation-rooms/store");
      const { evaluate, METRICS, PIECES } = await import("../situation-rooms/city");
      const c = inhalt ? (JSON.parse(inhalt) as { pieces: CityPiece[]; scenario: Scenario }) : cityOf(getSituationState());
      const e = evaluate(c.pieces, c.scenario);
      titel = "Stadtmodell";
      z.push(`Lage: ${c.scenario === "hitze" ? "Hitzewelle" : "normal"} · Die Stadt funktioniert: ${e.works ? "ja" : "noch nicht"}`);
      z.push(`${e.units} Wohnungen · Strom ${e.supply} / ${Math.round(e.demand * 10) / 10}`);
      z.push(METRICS.map((m) => `${m.name.de} ${Math.round(e.scores[m.id] * 100)} %`).join(" · "));
      const anzahl = new Map<string, number>();
      for (const p of c.pieces) anzahl.set(p.kind, (anzahl.get(p.kind) ?? 0) + 1);
      z.push(`Bausteine: ${[...anzahl].map(([k, n]) => `${n} × ${PIECES[k as keyof typeof PIECES]?.name.de ?? k}`).join(", ")}`);
      for (const p of c.pieces.filter((x) => x.kind === "idee").slice(0, 6)) z.push(`Erfindung: ${p.label ?? "ohne Namen"}${p.boost ? ` (hilft bei: ${METRICS.find((m) => m.id === p.boost)?.name.de ?? p.boost})` : ""}`);
    } else if (raum === "bestseller") {
      const { loadVerlag, boardIdOf, readMap } = await import("../situation-rooms/verlag");
      const teile = inhalt ? (JSON.parse(inhalt) as Record<string, string>) : null;
      const s = loadVerlag(teile?.["sr-verlag-1"]);
      const b = s.books.find((x) => x.id === s.current) ?? s.books[0];
      titel = "Verlag Legerio";
      const karte = (art: MapKind) => {
        const key = `lenguini-sr-board-${boardIdOf(b.id, art)}`;
        return readMap(JSON.parse((teile ? teile[key] : localStorage.getItem(key)) ?? "null"));
      };
      const figuren = karte("figuren");
      const karten = [
        ...zeilenVon("Hauptfigur", figuren.hero ?? ""),
        ...zeilenVon("Weitere Figuren", figuren.names.join(", ")),
        ...(figuren.links ? [`Beschriftete Beziehungen: ${figuren.links}`] : []),
        ...zeilenVon("Orte", karte("orte").names.join(", ")),
        ...zeilenVon("Themen und Gefühle", karte("themen").names.join(", ")),
      ];
      if (!b.title.trim() && !b.blurb.trim() && !b.scene.trim() && !karten.length) return null;
      z.push(`Titel: ${b.title || "ohne Titel"}${b.author ? ` · von ${b.author}` : ""} · ${b.status === "published" ? "veröffentlicht" : "Manuskript"}`);
      z.push(...karten);
      z.push(...zeilenVon("Klappentext", b.blurb));
      z.push(...zeilenVon("Erste Szene", b.scene));
      if (b.reply) z.push(`Antwort des Verlags: ${b.reply.ok ? "angenommen" : "noch nicht angenommen"}`);
    } else if (raum === "studio") {
      const { loadFilm, SETS, CAST } = await import("../situation-rooms/film");
      const s = loadFilm(inhalt);
      titel = "Filmset";
      z.push(`Kulisse: ${SETS.find((x) => x.id === s.set)?.name.de ?? s.set}`);
      z.push(`Besetzung: ${s.actors.map((a) => CAST.find((c) => c.id === a.cast)?.name ?? a.cast).join(", ") || "noch niemand"}`);
      z.push(`Objektiv: ${s.cam.lens} mm`);
    } else if (raum === "business") {
      const raw = inhalt ?? localStorage.getItem("sr-werkbank-1");
      const d = raw ? (JSON.parse(raw) as { parts?: unknown[]; product?: { name?: string; who?: string; what?: string }; tests?: Record<string, boolean> }) : null;
      titel = "Werkbank";
      if (!d || !Array.isArray(d.parts) || (!d.parts.length && !d.product)) return null;
      if (d.product?.name) z.push(`Produkt: ${d.product.name}`);
      if (d.product?.who) z.push(...zeilenVon("Für wen", d.product.who));
      if (d.product?.what) z.push(...zeilenVon("Was es kann", d.product.what));
      z.push(`Bauteile: ${d.parts.length}`);
      const NAME: Record<string, string> = { stehen: "Standfest", strom: "Strom", wasser: "Wasser", fahren: "Fahren" };
      const tests = Object.entries(d.tests ?? {});
      if (tests.length) z.push(`Prüfungen: ${tests.map(([k, ok]) => `${NAME[k] ?? k} ${ok ? "bestanden" : "nicht bestanden"}`).join(" · ")}`);
    }
    const zeilen = z.map((x) => x.slice(0, GRENZEN.modellZeile)).slice(0, GRENZEN.modellZeilen);
    return zeilen.length ? { titel, zeilen } : null;
  } catch {
    return null;
  }
}
