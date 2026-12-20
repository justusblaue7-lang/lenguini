/**
 * Raumstand (lib/schule/raumstand.ts): Modell, Markierungen, Wortkarten und Notizen wandern mit auf
 * das nächste Gerät – gegen die echten Schnittstellen. Ein Modell lässt sich nicht zusammenlegen:
 * Bei zwei Fassungen wird gefragt, nie still überschrieben.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { MINI_PDF } from "./hilfe";
import { Geraet, T1, abgaben, auftraege, beginne, daten, eingabe, lk, mit, trittBei, vergehe, zweites, type Ab } from "./geraete";
import { GETEILT_RUHE, GRENZEN, STUNDE, type Auftrag, type Schueler } from "../../lib/schule/typen";
import { objekteVon, RAUM_IDS } from "../../lib/schule/raum";
import { manuskripteVereinen, markierungenVereinen, wortkartenVereinen } from "../../lib/schule/vereinen";
import type { Modellwahl } from "../../lib/schule/raumstand";
import { START_CITY } from "../../lib/situation-rooms/city";
import type { RoomId } from "../../lib/situation-rooms/rooms";
import type { RecallState } from "../../lib/situation-rooms/store";

const WELT = "lenguini-situation-rooms";
const MODELL: Record<RoomId, string> = { job: "sr-berufskompass-1", frieden: "sr-lengione-1", zukunft: WELT, bestseller: "sr-verlag-1", studio: "sr-filmset-1", business: "sr-werkbank-1" };
const inRaum = (raum: RoomId) => ({ raum, aufgaben: eingabe().aufgaben.map((t) => ({ ...t, objekt: objekteVon(raum)[0].id })) });

/** Der Raum auf diesem Gerät: liest und schreibt den Browserspeicher wie die 3D-Räume */
class Raum {
  g: Geraet;
  ab: Ab;
  constructor(g: Geraet, ab: Ab) {
    this.g = g;
    this.ab = ab;
  }
  private k = (key: string) => `schule:${this.ab.code}:${this.ab.sid}:${key}`;
  lies = <T = unknown>(key: string) => JSON.parse(this.g.ls.get(this.k(key)) ?? "null") as T;
  schreib(key: string, v: unknown) {
    const s = JSON.stringify(v);
    const vorher = this.g.ls.get(this.k(key)) ?? null;
    if (vorher === s) return;
    this.g.speicher.setItem(this.k(key), s);
    this.ab.raumGeschrieben(key, s, vorher);
  }
  loesche(key: string) {
    const vorher = this.g.ls.get(this.k(key)) ?? null;
    this.g.ls.delete(this.k(key));
    this.ab.raumGeschrieben(key, null, vorher);
  }
  /** „Raum betreten“: erst abholen, dann öffnen; false = die Seite fragt nach der Fassung */
  async betrete() {
    await this.ab.abholen();
    if (this.ab.lesen().raum.frage) return false;
    this.ab.raumBetreten();
    return true;
  }
  async verlasse() {
    this.ab.raumVerlassen();
    await this.ab.ruhe();
  }
  /** Antwort auf „Welche Fassung soll gelten?“ zur gezeigten Version */
  entscheide(wahl: Modellwahl) {
    return this.ab.raumEntscheiden(wahl, this.ab.lesen().raum.frage!.dort);
  }
}
async function raum(a: Auftrag, g: Geraet) {
  const ab = await g.tab(a);
  await ab.ruhe();
  return new Raum(g, ab);
}
const welt = (x: object = {}) => ({ v: 1, progress: {}, looks: {}, lang: "en", ...x });

test("Das Modell jedes Raums ist auf dem nächsten Gerät da, bevor der Raum sich öffnet", async () => {
  for (const id of RAUM_IDS) {
    const { a, g, weiter } = await beginne(inRaum(id));
    const schule = await raum(a, g);
    await schule.betrete();
    const stand = id === "zukunft" ? welt({ city: { pieces: [{ id: "p1", kind: "idee", label: "Solarsee" }], scenario: "hitze" } }) : id === "bestseller" ? { v: 1, books: [{ id: "b1", title: "The Keyhole" }], current: "b1" } : { v: 1, etwas: `Arbeit in ${id}` };
    schule.schreib(MODELL[id], stand);
    await vergehe(4100, [g], [schule.ab]);

    const zuhause = await raum(a, await zweites(a, weiter));
    assert.deepEqual(zuhause.lies(MODELL[id]), id === "zukunft" ? { ...stand, lang: null } : stand, id);
    assert.equal(await zuhause.betrete(), true);
    assert.equal(zuhause.ab.lesen().ungesichert, false);
    assert.equal(zuhause.g.anfragen.filter((x) => x.startsWith("PUT")).length, 0, "nichts zu speichern");
  }
});

test("Stadtmodell nur angesehen: Das ist keine Arbeit, und auf dem anderen Gerät öffnet sich nichts neu", async () => {
  const { a, g, sid, weiter } = await beginne();
  const handy = await raum(a, g);
  const laptop = await raum(a, await zweites(a, weiter));
  const alle = () => vergehe(30_000, [handy.g, laptop.g], [handy.ab, laptop.ab]);
  for (const r of [handy, laptop]) {
    await r.betrete();
    r.schreib(WELT, welt({ city: { pieces: START_CITY, scenario: "hitze" } })); // das Szenario der Lehrkraft
  }
  await alle();
  assert.equal((await abgaben.schueler((await auftraege.auftrag(a.id))!, sid))!.raum?.["modell-zukunft"], undefined);
  await handy.ab.abholen();
  assert.deepEqual([handy.ab.lesen().raum.neuer, handy.ab.lesen().ungesichert], [false, false]);
  // gebaut: gespeichert, und das andere Gerät holt es
  const gebaut = { pieces: START_CITY.slice(1), scenario: "hitze" };
  laptop.schreib(WELT, welt({ city: gebaut }));
  await alle();
  await handy.ab.abholen();
  assert.equal(handy.ab.lesen().raum.neuer, true);
  await handy.verlasse();
  await handy.betrete();
  assert.deepEqual(handy.lies<{ city: object }>(WELT).city, gebaut);
  // alles zurück auf Anfang ist wieder eine Änderung
  handy.schreib(WELT, welt({ city: { pieces: START_CITY, scenario: "hitze" } }));
  await alle();
  await laptop.verlasse();
  await laptop.betrete();
  assert.equal(laptop.lies<{ city: { pieces: unknown[] } }>(WELT).city.pieces.length, START_CITY.length);
});

test("Dasselbe Modell auf zwei Geräten entstanden: Der Raum bleibt offen, und wer danach weiterbaut, wird nichts gefragt", async () => {
  const { a, g, weiter } = await beginne(inRaum("business"));
  const handy = await raum(a, g);
  const laptop = await raum(a, await zweites(a, weiter));
  await handy.betrete();
  await laptop.betrete();
  laptop.schreib(MODELL.business, { teile: ["Dose"] });
  await vergehe(30_000, [handy.g, laptop.g], [handy.ab, laptop.ab]);
  // das Handy erfährt davon, bevor es seine eigene Fassung gesendet hat
  handy.schreib(MODELL.business, { teile: ["Dose"] });
  await handy.ab.abholen();
  await vergehe(30_000, [handy.g, laptop.g], [handy.ab, laptop.ab]);
  for (const r of [handy, laptop]) {
    await r.ab.abholen();
    assert.deepEqual([r.ab.lesen().raum.neuer, r.ab.lesen().raum.frage, r.ab.lesen().ungesichert], [false, null, false]);
  }
  handy.schreib(MODELL.business, { teile: ["Dose", "Korken"] });
  await vergehe(30_000, [handy.g, laptop.g], [handy.ab, laptop.ab]);
  assert.equal(handy.ab.lesen().raum.frage, null);
  await laptop.ab.abholen();
  assert.equal(laptop.ab.lesen().raum.neuer, true);
});

test("Verlag Legerio: Mindmaps gehören zum Manuskript, gelöschte kommen nicht wieder", async () => {
  const { a, g, weiter } = await beginne(inRaum("bestseller"));
  const karte = (b: string, art: string) => `lenguini-sr-board-verlag-${b}-${art}`;
  const zettel = (text: string, view?: object) => ({ v: 1, items: [{ id: "n1", kind: "node", shape: "rect", x: 0, y: 0, w: 10, h: 10, text }], ...(view ? { view } : {}) });
  const schule = await raum(a, g);
  await schule.betrete();
  schule.schreib("sr-verlag-1", { v: 1, books: [{ id: "b1", title: "Eins" }, { id: "b2", title: "Zwei" }], current: "b1" });
  schule.schreib(karte("b1", "figuren"), zettel("Detective Mara", { x: 5, y: 5, k: 2 }));
  schule.schreib(karte("b2", "orte"), zettel("Harbour"));
  await schule.verlasse();

  const zuhause = await raum(a, await zweites(a, weiter));
  assert.deepEqual(zuhause.lies(karte("b1", "figuren")), zettel("Detective Mara"), "ohne den Ausschnitt des anderen Bildschirms");
  assert.deepEqual(zuhause.lies(karte("b2", "orte")), zettel("Harbour"));
  // nur verschoben oder gezoomt: keine neue Fassung
  await zuhause.betrete();
  zuhause.schreib(karte("b1", "figuren"), zettel("Detective Mara", { x: 9, y: 9, k: 1 }));
  await vergehe(5000, [zuhause.g], [zuhause.ab]);
  assert.equal(zuhause.g.anfragen.filter((x) => x.startsWith("PUT")).length, 0);
  // zweites Buch gelöscht
  zuhause.schreib("sr-verlag-1", { v: 1, books: [{ id: "b1", title: "Eins" }], current: "b1" });
  zuhause.loesche(karte("b2", "orte"));
  await zuhause.verlasse();
  await schule.ab.abholen();
  assert.equal(schule.lies(karte("b2", "orte")), null);
  assert.deepEqual(schule.lies(karte("b1", "figuren")), zettel("Detective Mara"));
});

test("Solange der Raum offen ist, wird ihm nichts untergeschoben – beim nächsten Betreten schon", async () => {
  const { a, g, weiter } = await beginne(inRaum("studio"));
  const laptop = await raum(a, g);
  await laptop.betrete();
  laptop.schreib(MODELL.studio, { v: 1, set: "florenz" });
  await vergehe(4100, [g], [laptop.ab]);
  const handy = await raum(a, await zweites(a, weiter));
  await handy.betrete();
  handy.schreib(MODELL.studio, { v: 1, set: "venedig" });
  await vergehe(4100, [handy.g], [handy.ab]);

  await laptop.ab.abholen();
  assert.deepEqual(laptop.lies(MODELL.studio), { v: 1, set: "florenz" });
  assert.equal(laptop.ab.lesen().raum.neuer, true, "die Seite öffnet den Raum neu, wenn jemand zurückkommt");
  await laptop.verlasse();
  assert.deepEqual(laptop.lies(MODELL.studio), { v: 1, set: "venedig" });
  assert.equal(laptop.ab.lesen().raum.neuer, false);
});

test("Zwei Fassungen vom Modell: Es wird gefragt, beide Antworten gelten auf beiden Geräten", async () => {
  for (const wahl of ["hier", "dort"] as const) {
    const { a, g, weiter } = await beginne(inRaum("frieden"));
    const laptop = await raum(a, g);
    const handy = await raum(a, await zweites(a, weiter));
    await laptop.betrete();
    g.netz = "aus";
    laptop.schreib(MODELL.frieden, { v: 1, term: 2 });
    await vergehe(5000, [g], [laptop.ab]);
    assert.equal(laptop.ab.lesen().ungesichert, true);
    assert.equal(laptop.ab.lesen().offline, true);
    await laptop.verlasse();
    await handy.betrete();
    handy.schreib(MODELL.frieden, { v: 1, term: 3 });
    await handy.verlasse();

    g.netz = "an";
    await vergehe(70000, [g], [laptop.ab]);
    assert.equal(await laptop.betrete(), false, "erst entscheiden, dann in den Raum");
    const frage = laptop.ab.lesen().raum.frage!;
    assert.ok(frage.hier > 0 && frage.dort > 0);
    assert.equal(await laptop.ab.allesSichern(), false, "Abmelden würde die Fassung von hier verlieren");
    assert.deepEqual(laptop.lies(MODELL.frieden), { v: 1, term: 2 });

    if (wahl === "dort") {
      g.netz = "aus";
      assert.equal(await laptop.ab.raumFassungen(), null);
      assert.equal(await laptop.entscheide(wahl), "offline");
      assert.ok(laptop.ab.lesen().raum.frage, "die Frage bleibt");
      g.netz = "an";
    }
    const f = (await laptop.ab.raumFassungen())!;
    assert.deepEqual([JSON.parse(f.hier!), JSON.parse(f.dort!), f.at], [{ v: 1, term: 2 }, { v: 1, term: 3 }, frage.dort]);
    assert.equal(await laptop.entscheide(wahl), null);
    await laptop.ab.ruhe();
    assert.equal(laptop.ab.lesen().raum.frage, null);
    assert.equal(laptop.ab.lesen().ungesichert, false);
    const gilt = { v: 1, term: wahl === "hier" ? 2 : 3 };
    assert.deepEqual(laptop.lies(MODELL.frieden), gilt);
    await handy.betrete();
    assert.deepEqual(handy.lies(MODELL.frieden), gilt);
    assert.equal(await laptop.betrete(), true);
  }
});

test("Frage offen, und das andere Gerät speichert noch einmal: „diese Fassung“ überschreibt das Neue nicht ungesehen", async () => {
  const { a, g, weiter } = await beginne(inRaum("business"));
  const laptop = await raum(a, g);
  const handy = await raum(a, await zweites(a, weiter));
  g.netz = "aus";
  await laptop.betrete();
  laptop.schreib(MODELL.business, { v: 1, parts: ["Laptop"] });
  await laptop.verlasse();
  await handy.betrete();
  handy.schreib(MODELL.business, { v: 1, parts: ["Handy 1"] });
  await vergehe(4100, [handy.g], [handy.ab]);
  g.netz = "an";
  await laptop.ab.abholen();
  assert.ok(laptop.ab.lesen().raum.frage);
  handy.schreib(MODELL.business, { v: 1, parts: ["Handy 2"] });
  await vergehe(4100, [handy.g], [handy.ab]);
  // gerade als entschieden wird, trifft noch eine Abfrage mit der neueren Fassung ein
  const gezeigt = laptop.ab.lesen().raum.frage!.dort;
  await laptop.ab.abholen();
  assert.ok(laptop.ab.lesen().raum.frage!.dort > gezeigt);
  await laptop.ab.raumEntscheiden("hier", gezeigt);
  await laptop.ab.ruhe();
  assert.ok(laptop.ab.lesen().raum.frage, "noch einmal fragen");
  assert.equal(await laptop.entscheide("dort"), null);
  assert.deepEqual(laptop.lies(MODELL.business), { v: 1, parts: ["Handy 2"] });
});

test("Markierungen, Wortkarten und Notizen von zwei Geräten werden zusammengelegt, ohne zu fragen", async () => {
  const { a: a0, g, weiter } = await beginne(inRaum("job"));
  const a = await auftraege.dateiHinzufuegen(lk, a0.id, "Text.pdf", MINI_PDF);
  const pdf = `lenguini-sr-pdf-a-${a.code}-${a.dateien[0].id}`;
  const notizen = `lenguini-sr-board-a-${a.code}-notizen`;
  const laptop = await raum(a, g);
  const handy = await raum(a, await zweites(a, weiter));
  const zettel = (id: string, text: string) => ({ id, kind: "node", shape: "rect", x: 0, y: 0, w: 100, h: 60, fill: "yellow", text, size: "m" });
  const wort = (key: string, at: number) => ({ key, lang: "en", room: "job", at });
  await laptop.betrete();
  laptop.schreib(pdf, { highlights: [{ id: "h0", page: 1, rects: [] }], notes: [] });
  await vergehe(4100, [g], [laptop.ab]);

  g.netz = "aus";
  laptop.schreib(pdf, { highlights: [{ id: "h0", page: 1, rects: [] }, { id: "h1", page: 1, rects: [] }], notes: [{ id: "n1", page: 1, y: 0.2, text: "vom Laptop" }] });
  laptop.schreib(WELT, welt({ recall: { words: [wort("desk", 1)], cards: [{ id: "k1", q: "?", a: "!", lang: "en", room: "job", at: 1 }], marks: { k1: "leicht" } } }));
  laptop.schreib(notizen, { v: 1, items: [zettel("z1", "Laptop")] });
  await handy.betrete();
  handy.schreib(pdf, { highlights: [{ id: "h0", page: 1, rects: [] }, { id: "h2", page: 2, rects: [] }], notes: [] });
  handy.schreib(WELT, welt({ recall: { words: [wort("lamp", 2)], cards: [], marks: {} } }));
  handy.schreib(notizen, { v: 1, items: [zettel("z2", "Handy")] });
  await handy.verlasse();

  g.netz = "an";
  await laptop.ab.abholen();
  await laptop.ab.ruhe();
  // Wortkarten gehen auch im offenen Raum, der Rest wartet, bis er geschlossen ist
  assert.deepEqual(laptop.lies<{ recall: RecallState }>(WELT).recall.words.map((w) => w.key), ["desk", "lamp"]);
  assert.equal(laptop.lies<{ highlights: unknown[] }>(pdf).highlights.length, 2);
  assert.equal(laptop.ab.lesen().raum.frage, null);
  await laptop.verlasse();
  await handy.ab.abholen();
  for (const r of [laptop, handy]) {
    const m = r.lies<{ highlights: { id: string }[]; notes: { text: string }[] }>(pdf);
    assert.deepEqual(m.highlights.map((h) => h.id).sort(), ["h0", "h1", "h2"]);
    assert.deepEqual(m.notes.map((n) => n.text), ["vom Laptop"]);
    assert.deepEqual(r.lies<{ items: { text: string }[] }>(notizen).items.map((i) => i.text).sort(), ["Handy", "Laptop"]);
    const { words, cards, marks } = r.lies<{ recall: RecallState }>(WELT).recall;
    assert.deepEqual([words.length, cards.length, marks.k1], [2, 1, "leicht"]);
    assert.equal(r.ab.lesen().ungesichert, false);
  }
});

test("Notizen leer geräumt: bleiben auch auf dem anderen Gerät leer; nur Aufgeschlagenes wird nicht gespeichert", async () => {
  const { a: a0, g, weiter } = await beginne(inRaum("job"));
  const a = await auftraege.dateiHinzufuegen(lk, a0.id, "Text.pdf", MINI_PDF);
  const notizen = `lenguini-sr-board-a-${a.code}-notizen`;
  const laptop = await raum(a, g);
  const handy = await raum(a, await zweites(a, weiter));
  await laptop.betrete();
  laptop.schreib(`lenguini-sr-pdf-a-${a.code}-${a.dateien[0].id}`, { highlights: [], notes: [] });
  await vergehe(4100, [g], [laptop.ab]);
  assert.equal(g.anfragen.filter((x) => x.startsWith("PUT")).length, 0);
  laptop.schreib(notizen, { v: 1, items: [{ id: "a", kind: "note", text: "x" }] });
  await laptop.verlasse();
  await handy.ab.abholen();
  assert.ok(handy.lies(notizen));
  await handy.betrete();
  handy.loesche(notizen);
  await handy.verlasse();
  await laptop.ab.abholen();
  assert.equal(laptop.lies(notizen), null);
});

test("Verbindung bricht beim Speichern ab, nur die Antwort ging verloren: keine Frage, nichts doppelt", async () => {
  const { a, g } = await beginne(inRaum("studio"));
  const r = await raum(a, g);
  await r.betrete();
  g.netz = "antwort-verloren";
  r.schreib(MODELL.studio, { v: 1, n: 1 });
  await vergehe(4100, [g], [r.ab]);
  r.schreib(MODELL.studio, { v: 1, n: 2 });
  g.netz = "an";
  await vergehe(70000, [g], [r.ab]);
  await r.ab.abholen();
  assert.equal(r.ab.lesen().raum.frage, null);
  assert.equal(r.ab.lesen().ungesichert, false);
  const x = (await abgaben.schueler(a, r.ab.sid))!;
  assert.deepEqual(JSON.parse((await abgaben.raumteil(a, x, "modell-studio")).inhalt!), { v: 1, n: 2 });
});

test("Pausenloses Bauen wird spätestens nach 20 Sekunden gespeichert; zwei offene Räume auf einem Gerät überschreiben sich nicht still", async () => {
  const { a, g } = await beginne(inRaum("business"));
  const r = await raum(a, g);
  await r.betrete();
  for (let i = 0; i < 12; i++) {
    r.schreib(MODELL.business, { v: 1, n: i });
    await vergehe(2000, [g], [r.ab]);
  }
  assert.ok(g.anfragen.filter((x) => x.startsWith("PUT")).length >= 1);
  await vergehe(4100, [g], [r.ab]);
  const tab2 = await raum(a, g);
  await tab2.betrete();
  tab2.schreib(MODELL.business, { v: 1, n: 100 });
  await vergehe(4100, [g], [r.ab, tab2.ab]);
  // zwei Fenster nebeneinander: Das erste hat den Wechsel nicht bemerkt
  r.schreib(MODELL.business, { v: 1, n: 101 });
  await r.verlasse();
  assert.ok(r.ab.lesen().raum.frage);
  const f = (await r.ab.raumFassungen())!;
  assert.deepEqual([JSON.parse(f.hier!), JSON.parse(f.dort!)], [{ v: 1, n: 101 }, { v: 1, n: 100 }]);
});

test("QR-Code noch einmal gescannt: Der alte Tab merkt, dass es im neuen weiterging, und überschreibt nichts", async () => {
  for (const id of ["bestseller", "studio", "zukunft"] as const) {
    const { a, g } = await beginne(inRaum(id));
    const alt = await raum(a, g);
    await alt.betrete();
    const stand = (n: number) => (id === "bestseller" ? { v: 1, books: [{ id: "b1", title: `Titel ${n}` }], current: "b1" } : id === "zukunft" ? welt({ city: { pieces: [{ id: `p${n}`, kind: "idee" }], scenario: "normal" } }) : { v: 1, n });
    alt.schreib(MODELL[id], stand(1));
    assert.equal(alt.ab.raumAndererTab(), false, "eigene Änderungen zählen nicht");
    await vergehe(4100, [g], [alt.ab]);

    const neu = await raum(a, g);
    await neu.betrete();
    assert.equal(neu.ab.raumAndererTab(), false);
    neu.schreib(MODELL[id], stand(2));
    // Stadt, Wortkarten und Gestaltung liest der offene Raum von selbst neu, alles andere braucht den Neustart
    assert.equal(alt.ab.raumAndererTab(), id !== "zukunft", id);
    if (id === "zukunft") continue;
    await alt.verlasse();
    await alt.betrete();
    assert.deepEqual(alt.lies(MODELL[id]), stand(2));
    assert.equal(alt.ab.raumAndererTab(), false);
    if (id !== "bestseller") continue;
    neu.schreib("lenguini-sr-board-verlag-b1-themen", { v: 1, items: [{ id: "n", kind: "note", text: "Schuld" }] });
    assert.equal(alt.ab.raumAndererTab(), true, "auch eine Mindmap gehört zum Modell");
  }
});

test("Zweiter Tab holt Neueres vom Server, während der Raum im ersten offen ist: Die nächste Änderung überschreibt es nicht", async () => {
  const { a: a0, g, weiter } = await beginne(inRaum("frieden"));
  const a = await auftraege.dateiHinzufuegen(lk, a0.id, "Text.pdf", MINI_PDF);
  const pdf = `lenguini-sr-pdf-a-${a.code}-${a.dateien[0].id}`;
  const marken = (...ids: string[]) => ({ highlights: ids.map((id) => ({ id, page: 1, rects: [] })), notes: [] });
  const vorn = await raum(a, g);
  await vorn.betrete();
  vorn.schreib(MODELL.frieden, { v: 1, term: 1 });
  vorn.schreib(pdf, marken("h1"));
  await vergehe(4100, [g], [vorn.ab]);
  // der zweite Tab (Übersicht) sendet bzw. holt für beide: gleicher Inhalt, neue Version – das ist keine zweite Fassung
  const hinten = await raum(a, g);
  vorn.schreib(MODELL.frieden, { v: 1, term: 2 });
  await hinten.ab.allesSichern();
  vorn.schreib(MODELL.frieden, { v: 1, term: 3 });
  await vergehe(4100, [g], [vorn.ab, hinten.ab]);
  assert.equal(vorn.ab.lesen().raum.frage, null);
  assert.equal(vorn.ab.lesen().ungesichert, false);

  const handy = await raum(a, await zweites(a, weiter));
  await handy.betrete();
  handy.schreib(MODELL.frieden, { v: 1, term: 4 });
  handy.schreib(pdf, marken("h1", "h2"));
  await handy.verlasse();
  await hinten.ab.abholen();
  assert.deepEqual(hinten.lies(MODELL.frieden), { v: 1, term: 4 });
  // der Raum im ersten Tab kennt das nicht und schreibt seinen Stand
  vorn.schreib(MODELL.frieden, { v: 1, term: 3, neu: "hier" });
  vorn.schreib(pdf, marken("h1", "h3"));
  await vergehe(4100, [g], [vorn.ab, hinten.ab]);
  await vorn.verlasse();
  const f = await vorn.ab.raumFassungen();
  assert.deepEqual([JSON.parse(f!.hier!), JSON.parse(f!.dort!)], [{ v: 1, term: 3, neu: "hier" }, { v: 1, term: 4 }]);
  assert.ok(vorn.ab.lesen().raum.frage);
  assert.deepEqual(vorn.lies<{ highlights: { id: string }[] }>(pdf).highlights.map((h) => h.id).sort(), ["h1", "h2", "h3"]);
});

test("Seite geschlossen, bevor gespeichert war: beim nächsten Öffnen geht es auf den Server", async () => {
  const { a, g, weiter } = await beginne(inRaum("job"));
  const r = await raum(a, g);
  await r.betrete();
  r.schreib(MODELL.job, { v: 1, sel: "koch" });
  assert.equal(r.ab.istUngesichert(), true, "beim Schließen fragt der Browser nach");
  g.timer.clear(); // Tab zu
  const neu = await raum(a, g);
  await neu.ab.ruhe();
  assert.equal(neu.ab.istUngesichert(), false);
  assert.deepEqual((await raum(a, await zweites(a, weiter))).lies(MODELL.job), { v: 1, sel: "koch" });
});

test("Zweiter Tab zu, bevor er gesendet hat: Der erste sendet seine Änderungen, und Abmelden löscht nichts ungefragt", async () => {
  for (const id of ["bestseller", "studio", "zukunft"] as const) {
    const { a: a0, g, weiter } = await beginne(inRaum(id));
    const a = await auftraege.dateiHinzufuegen(lk, a0.id, "Text.pdf", MINI_PDF);
    const pdf = `lenguini-sr-pdf-a-${a.code}-${a.dateien[0].id}`;
    const stand = (n: number) => (id === "bestseller" ? { v: 1, books: [{ id: "b1", title: `Titel ${n}` }], current: "b1" } : id === "zukunft" ? welt({ city: { pieces: [{ id: `p${n}`, kind: "idee" }], scenario: "normal" } }) : { v: 1, n });
    const marken = { highlights: [{ id: "h1", page: 1, rects: [] }], notes: [] };
    const modell = (r: Raum) => (id === "zukunft" ? (r.lies<{ city?: unknown } | null>(WELT)?.city ?? null) : r.lies(MODELL[id]));
    const soll = (n: number) => (id === "zukunft" ? (stand(n) as { city?: unknown }).city : stand(n));

    // im ersten Tab ist der Raum offen, im zweiten geht es weiter
    const erster = await raum(a, g);
    await erster.betrete();
    const zweiter = await raum(a, g);
    await zweiter.betrete();
    zweiter.schreib(MODELL[id], stand(1));
    zweiter.schreib(pdf, marken);
    zweiter.ab.beenden(); // Tab zu, Browserspeicher bleibt
    // zurück im ersten: Der Raum öffnet sich neu, und dabei geht es auf den Server
    await erster.verlasse();
    await erster.betrete();
    await erster.ab.ruhe();
    assert.equal(erster.ab.istUngesichert(), false, id);
    const handy = await raum(a, await zweites(a, weiter));
    assert.deepEqual(modell(handy), soll(1), id);
    assert.deepEqual(handy.lies(pdf), marken, id);
    await erster.verlasse();

    // ohne Netz geschlossen, dann im ersten Tab abmelden: erst nachfragen
    const dritter = await raum(a, g);
    await dritter.betrete();
    g.netz = "aus";
    dritter.schreib(MODELL[id], stand(2));
    dritter.ab.beenden();
    assert.equal(await erster.ab.allesSichern(), false, `${id}: noch nicht auf dem Server`);
    assert.equal(erster.ab.lesen().raum.ungesichert, true, id);
    g.netz = "an";
    assert.equal(await erster.ab.allesSichern(), true, id);
    await handy.ab.abholen();
    assert.deepEqual(modell(handy), soll(2), id);
  }
});

test("Zwei Tabs senden zugleich, die Antworten überholen sich: Am Ende liegt das Neueste auf dem Server", async () => {
  for (const reihenfolge of ["erst alt", "erst neu"]) {
    const { a, g, sid } = await beginne(inRaum("studio"));
    const vorn = await raum(a, g);
    const hinten = await raum(a, g);
    await vorn.betrete();
    vorn.schreib(MODELL.studio, { v: 1, n: 1 });
    await vergehe(4100, [g], [vorn.ab, hinten.ab]);
    const echt = g.fetch.bind(g);
    /** Anfragen mit dem Modell bleiben unterwegs, bis sie hier freigegeben werden */
    const frei: Record<string, () => void> = {};
    const zurueck: Record<string, () => void> = {};
    g.fetch = async (url, init = {}) => {
      if (init.method !== "PUT" || !String(init.body).includes("modell-studio")) return echt(url, init);
      const n = /\\"n\\":(\d)/.exec(String(init.body))?.[1] ?? "?";
      await new Promise<void>((f) => (frei[n] = f));
      const r = await echt(url, init);
      await new Promise<void>((f) => (zurueck[n] = f));
      return r;
    };
    const warte = (ms = 20) => new Promise((f) => setTimeout(f, ms));
    vorn.schreib(MODELL.studio, { v: 1, n: 2 });
    void hinten.ab.allesSichern(); // der zweite Tab nimmt den Stand 2 mit …
    await warte();
    vorn.schreib(MODELL.studio, { v: 1, n: 3 });
    vorn.ab.gleichSenden(); // … und im ersten ist schon Stand 3 unterwegs
    await warte();
    assert.deepEqual(Object.keys(frei).sort(), ["2", "3"]);
    frei["3"]();
    await warte();
    frei["2"](); // im Netz überholt: kommt nach Stand 3 an
    await warte();
    for (const n of reihenfolge === "erst alt" ? ["2", "3"] : ["3", "2"]) {
      zurueck[n]();
      await warte();
    }
    g.fetch = echt;
    await Promise.all([vorn.ab.ruhe(), hinten.ab.ruhe()]);
    await vorn.ab.abholen();
    await vorn.ab.ruhe();
    const x = (await abgaben.schueler(a, sid))!;
    assert.deepEqual(JSON.parse((await abgaben.raumteil(a, x, "modell-studio")).inhalt!), { v: 1, n: 3 }, reihenfolge);
    assert.equal(vorn.ab.istUngesichert(), false);
    assert.equal(vorn.ab.lesen().raum.frage, null);
  }
});

test("Zwei Fenster nebeneinander: Schreibt das eine auf altem Stand, während das andere speichert, wird gefragt statt überschrieben", async () => {
  const { a, g, sid } = await beginne(inRaum("studio"));
  const links = await raum(a, g);
  const rechts = await raum(a, g);
  await links.betrete();
  await rechts.betrete();
  links.schreib(MODELL.studio, { v: 1, n: "links" });
  g.langsam = 3000;
  await vergehe(5000, [g], [links.ab, rechts.ab]); // gesendet, die Antwort ist noch unterwegs
  rechts.schreib(MODELL.studio, { v: 1, n: "rechts" });
  g.langsam = 0;
  await vergehe(10_000, [g], [links.ab, rechts.ab]);
  const x = (await abgaben.schueler(a, sid))!;
  assert.deepEqual(JSON.parse((await abgaben.raumteil(a, x, "modell-studio")).inhalt!), { v: 1, n: "links" });
  await rechts.verlasse();
  assert.ok(rechts.ab.lesen().raum.frage);
});

test("Server aus einer Sicherung wiederhergestellt: Das neuere Modell aus dem Browser kommt zurück", async () => {
  const { a, g, sid } = await beginne(inRaum("job"));
  const r = await raum(a, g);
  await r.betrete();
  r.schreib(MODELL.job, { v: 1, sel: "montag" });
  await vergehe(4100, [g], [r.ab]);
  const dateien = [daten.pfad("abgaben", a.id, `${sid}.json`), daten.pfad("abgaben", a.id, `${sid}.raum`)];
  const sicherung = await Promise.all(dateien.map((p) => daten.lies(p)));
  r.schreib(MODELL.job, { v: 1, sel: "dienstag" });
  await vergehe(4100, [g], [r.ab]);
  for (const [i, p] of dateien.entries()) await daten.schreib(p, sicherung[i]);
  const neu = await raum(a, g);
  await neu.ab.abholen();
  await neu.ab.ruhe();
  const x = (await abgaben.schueler(a, sid))!;
  assert.deepEqual(JSON.parse((await abgaben.raumteil(a, x, "modell-job")).inhalt!), { v: 1, sel: "dienstag" });
});

test("Browserspeicher voll: Der alte Stand bleibt ganz, die Seite sagt es, der neue liegt auf dem Server", async () => {
  const { a, g, weiter } = await beginne(inRaum("bestseller"));
  const laptop = await raum(a, g);
  await laptop.betrete();
  laptop.schreib(MODELL.bestseller, { v: 1, books: [{ id: "b1", title: "Kurz" }], current: "b1" });
  await laptop.verlasse();
  const ipad = await raum(a, await zweites(a, weiter));
  await laptop.betrete();
  laptop.schreib(MODELL.bestseller, { v: 1, books: [{ id: "b1", title: "Lang", scene: "x".repeat(9000) }], current: "b1" });
  laptop.schreib("lenguini-sr-board-verlag-b1-figuren", { v: 1, items: [{ id: "n", kind: "note", text: "Mara" }] });
  await laptop.verlasse();
  ipad.g.grenze = ipad.g.belegt() + 3000;
  await ipad.ab.abholen();
  assert.equal(ipad.ab.lesen().raum.voll, true);
  assert.equal(ipad.lies<{ books: { title: string }[] }>(MODELL.bestseller).books[0].title, "Kurz");
  assert.equal(ipad.lies("lenguini-sr-board-verlag-b1-figuren"), null);
  ipad.g.grenze = Infinity;
  await ipad.ab.abholen();
  assert.equal(ipad.ab.lesen().raum.voll, false);
  assert.equal(ipad.lies<{ books: { title: string }[] }>(MODELL.bestseller).books[0].title, "Lang");
});

test("Zu groß für den Server: bleibt hier, gilt als ungesichert und wird nach dem Kürzen gespeichert", async () => {
  const { a, g } = await beginne(inRaum("job"));
  const r = await raum(a, g);
  await r.betrete();
  r.schreib(MODELL.job, { v: 1, x: "x".repeat(GRENZEN.raumteil) });
  await vergehe(4100, [g], [r.ab]);
  assert.equal(r.ab.lesen().ungesichert, true);
  assert.equal(await r.ab.allesSichern(), false);
  assert.equal(g.anfragen.filter((x) => x.startsWith("PUT")).length, 0, "gar nicht erst senden");
  r.schreib(MODELL.job, { v: 1, x: "kurz" });
  assert.equal(await r.ab.allesSichern(), true);
});

test("Raumwechsel durch die Lehrkraft: Das Modell des neuen Raums beginnt leer, das alte bleibt gespeichert", async () => {
  const { a, g, sid } = await beginne(inRaum("job"));
  const r = await raum(a, g);
  await r.betrete();
  r.schreib(MODELL.job, { v: 1, sel: "koch" });
  await r.verlasse();
  await auftraege.aendern(lk, a.id, eingabe(inRaum("studio")));
  await r.ab.abholen();
  assert.equal(r.lies(MODELL.studio), null);
  r.schreib(MODELL.studio, { v: 1, set: "venedig" });
  await vergehe(4100, [g], [r.ab]);
  const x = (await abgaben.schueler((await auftraege.auftrag(a.id))!, sid))!;
  assert.deepEqual(Object.keys(x.raum!).sort(), ["modell-job", "modell-studio"]);
});

test("Nur für die Person selbst: Lehrkraft, andere Lernende und ein alter Tab bekommen nichts", async () => {
  const { a, g, sid } = await beginne(inRaum("job"));
  const r = await raum(a, g);
  await r.betrete();
  r.schreib(MODELL.job, { v: 1, fach: ["tech"], geheim: "Mias Interessen" });
  await r.verlasse();
  const x = (await abgaben.schueler(a, sid))!;
  assert.doesNotMatch(JSON.stringify(abgaben.lehrkraftSicht(x)), /Interessen|modell-job/);
  assert.doesNotMatch(JSON.stringify(await abgaben.alleSchueler(a)), /Mias Interessen/, "die Übersicht liest die Inhalte gar nicht erst");
  const url = `/api/schule/a/${a.code}/raum?teil=modell-job&person=${sid}`;
  assert.equal((await g.fetch(url)).status, 200);
  assert.equal((await new Geraet().fetch(url)).status, 401);
  const ben = new Geraet();
  await trittBei(a, ben, { name: "Ben" });
  assert.equal((await ben.fetch(url)).status, 401, "Bens Gerät, aber Mias Tab");
  assert.equal((await ben.fetch(`/api/schule/a/${a.code}/raum`, { method: "PUT", body: JSON.stringify({ person: sid, teil: "modell-job", inhalt: "{}", basis: 0 }) })).status, 401);
  for (const teil of ["../x", "modell-", "modell-job.json", "", "__proto__"]) assert.equal((await g.fetch(`/api/schule/a/${a.code}/raum?teil=${encodeURIComponent(teil)}`)).status, 400, teil);
  for (const inhalt of ["kein json", "", 5, null, "\"text\""]) assert.equal((await g.fetch(`/api/schule/a/${a.code}/raum`, { method: "PUT", body: JSON.stringify({ person: sid, teil: "notizen", inhalt, basis: 0 }) })).status, 400, String(inhalt));
  // löschen: wirklich alles weg
  await abgaben.schuelerLoeschen(a, sid);
  assert.deepEqual((await daten.eintraege(daten.pfad("abgaben", a.id))).filter((n) => n.startsWith(sid)), []);
});

test("Grenzen: höchstens 6 MB je Person, Speichern zählt als Aktivität für die Löschfrist", async () => {
  const { a, g, sid } = await beginne(inRaum("job"));
  const r = await raum(a, g);
  const vorher = ((await abgaben.schueler(a, sid)) as Schueler).aktiv;
  await new Promise((f) => setTimeout(f, 5));
  const gross = JSON.stringify({ x: "x".repeat(GRENZEN.raumteil - 100) });
  for (const id of ["aaaa1", "aaaa2", "aaaa3"]) await abgaben.raumteilSpeichern(a, sid, { teil: `material-${id}`, inhalt: gross, basis: 0 });
  await assert.rejects(abgaben.raumteilSpeichern(a, sid, { teil: "notizen", inhalt: gross, basis: 0 }), /zu groß/);
  await assert.rejects(abgaben.raumteilSpeichern(a, sid, { teil: "notizen", inhalt: JSON.stringify({ x: "x".repeat(GRENZEN.raumteil) }), basis: 0 }), /zu groß/);
  assert.ok(((await abgaben.schueler(a, sid)) as Schueler).aktiv > vorher);
  assert.equal(r.ab.lesen().ungesichert, false);
});

test("Abgabe mit Modell: Der Raumstand stört weder Text noch Abgabe", async () => {
  const { a, g, server } = await beginne(inRaum("job"));
  const r = await raum(a, g);
  await r.betrete();
  r.schreib(MODELL.job, { v: 1, sel: "koch" });
  r.ab.setText(T1, "I want to be a cook.");
  assert.equal(await r.ab.abgeben(T1, { ...mit, modell: async () => ({ titel: "Berufskompass", zeilen: ["Gewählter Beruf: Koch"] }) }), null);
  await vergehe(5000, [g], [r.ab]);
  const t = await server();
  assert.equal(t.status, "submitted");
  assert.equal(t.abgabe?.modell?.zeilen.length, 1);
  assert.equal(r.ab.lesen().ungesichert, false);
});

test("Geteiltes Gerät: Die Anmeldung endet zwei Stunden nach der letzten Nutzung, das eigene Gerät bleibt", async () => {
  const { a, g, sid, weiter } = await beginne();
  const ipad = new Geraet();
  await trittBei(a, ipad, { weiter, geteilt: true });
  const cookie = [...ipad.cookies.values()][0];
  const eigenes = [...g.cookies.values()][0];
  const t0 = Date.now();
  const holen = async (dt: number, ruht = false, c = cookie) => !!(await abgaben.geraet(a, c, ruht, t0 + dt));
  assert.equal(await holen(1.9 * STUNDE), true, "Doppelstunde: weiter angemeldet");
  assert.equal(await holen(3.5 * STUNDE), true, "zählt ab der letzten Nutzung");
  // der offene Tab fragt von selbst weiter, aber niemand sitzt davor
  assert.equal(await holen(4.5 * STUNDE, true), true);
  assert.equal(await holen(5.4 * STUNDE, true), true);
  assert.equal(await holen(3.5 * STUNDE + GETEILT_RUHE + 1000, true), false);
  assert.equal(await holen(5.6 * STUNDE), false, "danach auch nicht wieder");
  const x = (await abgaben.schueler(a, sid))!;
  assert.equal(x.tokens.length, 1, "der Schlüssel des iPads ist gelöscht");
  assert.deepEqual(x.geteilt, {});
  assert.equal(await holen(170 * 24 * STUNDE, false, eigenes), true);
  // die Seite erfährt, ob das Gerät geteilt ist
  const neu = new Geraet();
  await trittBei(a, neu, { weiter, geteilt: true });
  const d = async (y: Geraet) => ((await (await y.fetch(`/api/schule/a/${a.code}`)).json()) as { geteilt: boolean }).geteilt;
  assert.deepEqual([await d(neu), await d(g), await d(new Geraet())], [true, false, false]);
  // fallen alte Schlüssel weg, dann mit ihrem Vermerk
  for (let i = 0; i < GRENZEN.tokens; i++) await trittBei(a, new Geraet(), { weiter });
  assert.equal((await abgaben.schueler(a, sid))!.geteilt, undefined);
});

test("Manuskripte zusammenlegen: Verschiedenes steht doppelt da, mit seinen Mindmaps; leere Manuskripte fallen weg", () => {
  const V = "sr-verlag-1";
  const karten = (id: string) => ["figuren", "orte"].map((art) => `map-${id}-${art}`);
  const b = (id: string, title = "", scene = "") => ({ id, title, author: "", blurb: "", scene });
  const st = (books: object[], current: string, maps: Record<string, string> = {}) => ({ [V]: JSON.stringify({ v: 1, books, current }), ...maps });
  const lies = (x: Record<string, string>) => JSON.parse(x[V]) as { books: { id: string; title: string; scene: string }[]; current: string };
  // auf jedem Gerät neu begonnen
  let v = manuskripteVereinen(st([b("a", "Eins")], "a", { "map-a-figuren": "A" }), st([b("c", "Zwei")], "c", { "map-c-orte": "C" }), V, karten);
  assert.deepEqual(lies(v).books.map((x) => x.title), ["Eins", "Zwei"]);
  assert.deepEqual([v["map-a-figuren"], v["map-c-orte"], lies(v).current], ["A", "C", "a"]);
  // dasselbe Manuskript auf beiden Geräten weitergeschrieben; das zweite ist gleich geblieben
  const gleich = b("z", "Gleich");
  v = manuskripteVereinen(st([b("a", "Eins", "hier"), gleich], "a", { "map-a-figuren": "A1" }), st([b("a", "Eins", "dort"), gleich], "a", { "map-a-figuren": "A2" }), V, karten);
  const [x, , y] = lies(v).books;
  assert.equal(lies(v).books.length, 3);
  assert.deepEqual([x.scene, y.scene, y.title], ["hier", "dort", "Eins (2)"]);
  assert.notEqual(x.id, y.id);
  assert.deepEqual([v["map-a-figuren"], v[`map-${y.id}-figuren`]], ["A1", "A2"]);
  // nur eine Mindmap ist anders
  v = manuskripteVereinen(st([b("a", "Eins")], "a", { "map-a-orte": "1" }), st([b("a", "Eins")], "a", { "map-a-orte": "2" }), V, karten);
  assert.equal(lies(v).books.length, 2);
  // hier nur aufgeschlagen
  v = manuskripteVereinen(st([b("leer")], "leer"), st([b("c", "Zwei")], "c"), V, karten);
  assert.deepEqual([lies(v).books.map((m) => m.id), lies(v).current], [["c"], "c"]);
  // beide leer, aber eins hat eine Mindmap
  v = manuskripteVereinen(st([b("l1")], "l1"), st([b("l2")], "l2", { "map-l2-figuren": "M" }), V, karten);
  assert.deepEqual(lies(v).books.map((m) => m.id), ["l2"]);
});

test("Zusammenlegen: Wortkarten ohne Doppelte, geänderte Randnotizen bleiben beide stehen", () => {
  const w = (key: string, at: number, lang = "en") => ({ key, lang, room: "job", at }) as RecallState["words"][number];
  const v = wortkartenVereinen({ words: [w("desk", 5), w("lamp", 3)], cards: [], marks: { a: "leicht" } }, { words: [w("desk", 1), w("desk", 2, "fr")], cards: [], marks: { a: "schwer", b: "mittel" } });
  assert.deepEqual(v.words.map((x) => `${x.lang}/${x.key}`), ["fr/desk", "en/lamp", "en/desk"]);
  assert.deepEqual(v.marks, { a: "leicht", b: "mittel" });
  const n = (text: string) => ({ id: "n1", page: 1, y: 0.5, text });
  assert.deepEqual(markierungenVereinen({ highlights: [], notes: [n("hier")] }, { highlights: [], notes: [n("dort")] }).notes.map((x) => x.text), ["hier", "dort"]);
  assert.equal(markierungenVereinen({ highlights: [], notes: [n("gleich")] }, { highlights: [], notes: [n("gleich ")] }).notes.length, 1);
});

test("Langsame Verbindung: Die Antwort kommt erst, als der Raum schon offen ist – er behält seinen Stand, nichts wird überschrieben", async () => {
  const { a: a0, g, weiter } = await beginne(inRaum("studio"));
  const a = await auftraege.dateiHinzufuegen(lk, a0.id, "Text.pdf", MINI_PDF);
  const pdf = `lenguini-sr-pdf-a-${a.code}-${a.dateien[0].id}`;
  const laptop = await raum(a, g);
  const handy = await raum(a, await zweites(a, weiter));
  await handy.betrete();
  handy.schreib(MODELL.studio, { v: 1, set: "handy" });
  handy.schreib(pdf, { highlights: [{ id: "h1", page: 1, rects: [] }], notes: [] });
  await handy.verlasse();

  g.langsam = 6000;
  const holt = laptop.ab.abholen();
  await vergehe(8000, [g], [laptop.ab]); // die Seite wartet höchstens 8 Sekunden
  laptop.ab.raumBetreten();
  await vergehe(60000, [g], [laptop.ab]);
  await holt;
  assert.equal(laptop.lies(MODELL.studio), null, "dem offenen Raum wird nichts untergeschoben");
  assert.equal(laptop.lies(pdf), null);
  assert.equal(laptop.ab.lesen().raum.neuer, true);
  g.langsam = 0;
  laptop.schreib(MODELL.studio, { v: 1, set: "laptop" });
  laptop.schreib(pdf, { highlights: [{ id: "h2", page: 1, rects: [] }], notes: [] });
  await laptop.verlasse();
  assert.ok(laptop.ab.lesen().raum.frage);
  assert.deepEqual(laptop.lies<{ highlights: { id: string }[] }>(pdf).highlights.map((h) => h.id).sort(), ["h1", "h2"]);
  assert.equal(await laptop.entscheide("dort"), null);
  assert.deepEqual(laptop.lies(MODELL.studio), { v: 1, set: "handy" });
});

// ---------------------------------------------------------------------------
// Zufällige Abläufe: zwei Tabs auf einem Gerät und ein zweites Gerät, Räume auf und zu, Funklöcher,
// langsames Netz, neu geladene Seiten, Tabs, die zugehen, bevor sie gesendet haben. Was im Modell oder als Markierung entstand, steht am Ende auf
// dem Server – außer, die Person hat sich bewusst für die andere Fassung entschieden.
// ---------------------------------------------------------------------------

function zufall(saat: number) {
  let s = saat >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("zufällige Abläufe im Raum, drei Tabs auf zwei Geräten: kein Teil der Arbeit geht ungefragt verloren", async () => {
  const LAEUFE = Number(process.env.LENGUINI_TEST_LAEUFE ?? 150);
  const ERSTER = Number(process.env.LENGUINI_TEST_AB ?? 0);
  const gezaehlt = { fragen: 0, unnoetig: 0, neuGeoeffnet: 0, handelnde: 0, geschlossen: 0 };
  for (let lauf = ERSTER; lauf < ERSTER + LAEUFE; lauf++) {
    const z = zufall(9000 + lauf);
    const verlag = lauf % 2 === 1;
    const { a: a0, g: g1, weiter, sid } = await beginne(inRaum(verlag ? "bestseller" : "studio"));
    const a = await auftraege.dateiHinzufuegen(lk, a0.id, "Text.pdf", MINI_PDF);
    const PDF = `lenguini-sr-pdf-a-${a.code}-${a.dateien[0].id}`;
    const KARTE = (id: string) => `lenguini-sr-board-verlag-${id}-figuren`;
    type Buch = { id: string; title: string; author: string; blurb: string; scene: string };
    const worte = (x: string) => x.split(" ").filter(Boolean);
    const teil = verlag ? "modell-bestseller" : "modell-studio";
    const g2 = await zweites(a, weiter);
    const alle = [g1, g2];

    /** Ein Tab: der Raum hält seinen Stand im Arbeitsspeicher und schreibt ihn bei jeder Änderung ganz */
    type Tab = { r: Raum; offen: boolean; film: string[]; buecher: Buch[]; marken: string[] };
    const tabs: Tab[] = [];
    const tab = async (g: Geraet): Promise<Tab> => ({ r: await raum(a, g), offen: false, film: [], buecher: [], marken: [] });
    for (const g of [g1, g1, g2]) tabs.push(await tab(g));
    /** welcher Tab auf jedem Gerät gerade zu sehen ist */
    const vorn = [0, 2];
    /** geschlossener Tab auf Gerät 1 */
    let zu = -1;
    const offene = () => tabs.filter((_, i) => i !== zu);
    const abs = () => tabs.map((t) => t.r.ab);
    const protokoll: string[] = [];
    const gemacht = new Set<string>();
    const verworfen = new Set<string>();
    const marken = new Set<string>();
    let n = 0;

    const modellWorte = (roh: string | null): Set<string> => {
      if (!roh) return new Set();
      if (!verlag) return new Set((JSON.parse(roh) as { w: string[] }).w);
      const t = JSON.parse(roh) as Record<string, string>;
      return new Set((JSON.parse(t["sr-verlag-1"]) as { books: Buch[] }).books.flatMap((b) => [...worte(b.scene), ...(t[KARTE(b.id)] ? (JSON.parse(t[KARTE(b.id)]) as { items: { text: string }[] }).items.map((i) => i.text) : [])]));
    };
    const zettel = (t: Tab, id: string) => t.r.lies<{ items: { text: string }[] }>(KARTE(id))?.items.map((i) => i.text) ?? [];
    const buecher = (t: Tab) => t.r.lies<{ books: Buch[] }>("sr-verlag-1")?.books ?? [];
    const hier = (t: Tab) => new Set(verlag ? buecher(t).flatMap((b) => [...worte(b.scene), ...zettel(t, b.id)]) : (t.r.lies<{ w: string[] }>("sr-filmset-1")?.w ?? []));
    // Inhalt jeder Version auf dem Server: Die Person entscheidet über die, nach der sie gefragt wurde
    const versionen = new Map<number, Set<string>>();
    const aufServer = async () => {
      const x = (await abgaben.schueler(a, sid))!;
      const m = await abgaben.raumteil(a, x, teil);
      if (m.at) versionen.set(m.at, modellWorte(m.inhalt));
      return { x, modell: modellWorte(m.inhalt) };
    };
    for (const g of alle) g.nachPut = async () => void (await aufServer());

    const lade = (t: Tab) => {
      t.film = verlag ? [] : [...hier(t)];
      t.buecher = verlag ? buecher(t) : [];
      // wie Legerio: ein frisches Manuskript, das erst mit dem ersten Eintrag gespeichert wird
      if (!t.buecher.length) t.buecher = [{ id: `b${++n}`, title: "", author: "", blurb: "", scene: "" }];
      t.marken = (t.r.lies<{ highlights: { id: string }[] }>(PDF)?.highlights ?? []).map((h) => h.id);
    };
    /** wie SchuelerSeite: höchstens 8 Sekunden auf den neuesten Stand warten, dann öffnen */
    const oeffne = async (t: Tab) => {
      let da = false;
      void t.r.ab.abholen().then(() => (da = true));
      for (let s = 0; s < 8 && !da; s++) await vergehe(1000, alle, abs());
      const s = t.r.ab.lesen();
      if (!s.ich || s.raum.frage) return;
      t.r.ab.raumBetreten();
      lade(t);
      t.offen = true;
    };
    const schliesse = (t: Tab) => {
      t.offen = false;
      t.r.ab.raumVerlassen();
    };
    const wiederDa = async (t: Tab) => {
      const i = tabs.indexOf(t);
      if (t.offen && t.r.ab.raumAndererTab()) {
        gezaehlt.neuGeoeffnet++;
        protokoll.push(`${i}:neu-geöffnet`);
        schliesse(t);
        return oeffne(t);
      }
      void t.r.ab.abholen();
      await vergehe(200, alle, abs());
      if (t.offen && t.r.ab.lesen().raum.neuer) {
        protokoll.push(`${i}:neuer`);
        schliesse(t);
        await oeffne(t);
      }
    };
    const entscheide = async (t: Tab) => {
      const frage = t.r.ab.lesen().raum.frage;
      if (!frage || t.offen) return;
      const meins = hier(t);
      // enthält eine Fassung die andere ganz, war die Frage überflüssig
      const andere = versionen.get(frage.dort) ?? new Set<string>();
      if ([...meins].every((w) => andere.has(w)) || [...andere].every((w) => meins.has(w))) {
        gezaehlt.unnoetig++;
        protokoll.push("unnötig");
      }
      const wahl: Modellwahl = verlag && z() < 0.4 ? "beide" : z() < 0.5 ? "hier" : "dort";
      let r: string | null | undefined;
      void t.r.entscheide(wahl).then((x) => (r = x));
      await vergehe(30000, alle, abs());
      if (r !== null) return;
      gezaehlt.fragen++;
      if (wahl === "beide") return void protokoll.push(`${tabs.indexOf(t)}:beide`);
      // „dort“ lädt die neueste Fassung, „hier“ ersetzt die, nach der gefragt wurde
      const dort = wahl === "dort" ? hier(t) : (versionen.get(frage.dort) ?? new Set<string>());
      protokoll.push(`${tabs.indexOf(t)}:${wahl}`);
      for (const w of wahl === "dort" ? meins : dort) if (!(wahl === "dort" ? dort : meins).has(w)) verworfen.add(w);
    };

    for (let schritt = 0; schritt < 50; schritt++) {
      const d = z() < 0.6 ? 0 : 1;
      const i = vorn[d];
      const t = tabs[i];
      const p = z();
      if (d === 0 && zu < 0 && z() < 0.05) {
        // zu oder abgestürzt, ohne noch zu senden – weiter geht es im anderen Tab
        protokoll.push(`${i}:Tab zu`);
        if (t.r.ab.istUngesichert()) gezaehlt.geschlossen++;
        t.r.ab.beenden();
        t.offen = false;
        zu = i;
        vorn[0] = 1 - i;
        await wiederDa(tabs[vorn[0]]);
      } else if (p < 0.34) {
        if (!t.offen) continue;
        const w = `m${++n}`;
        gemacht.add(w);
        protokoll.push(`${i}:${w}`);
        if (verlag) {
          const b = t.buecher[Math.floor(z() * t.buecher.length)];
          const karte = z() < 0.4;
          if (!karte) b.scene = `${b.scene} ${w}`.trim();
          // Legerio legt das Manuskript an, bevor eine Mindmap sich öffnet
          t.r.schreib("sr-verlag-1", { v: 1, books: t.buecher, current: b.id });
          if (karte) t.r.schreib(KARTE(b.id), { v: 1, items: [...zettel(t, b.id), w].map((text) => ({ id: text, kind: "node", text })) });
        } else {
          t.film.push(w);
          t.r.schreib("sr-filmset-1", { v: 1, w: t.film });
        }
      } else if (p < 0.44) {
        if (!t.offen) continue;
        const w = `h${++n}`;
        marken.add(w);
        t.marken.push(w);
        protokoll.push(`${i}:${w}`);
        t.r.schreib(PDF, { highlights: t.marken.map((id) => ({ id, page: 1, rects: [] })), notes: [] });
      } else if (p < 0.6) {
        if (t.offen) {
          protokoll.push(`${i}:zu`);
          schliesse(t);
        } else {
          await entscheide(t);
          protokoll.push(`${i}:auf`);
          await oeffne(t);
        }
      } else if (p < 0.7) {
        // anderer Tab auf Gerät 1, vielleicht ein neuer
        const neu = zu >= 0;
        if (neu && g1.netz !== "an") continue;
        tabs[vorn[0]].r.ab.gleichSenden();
        vorn[0] = 1 - vorn[0];
        protokoll.push(`${neu ? "neuer " : ""}Tab ${vorn[0]}`);
        if (neu) {
          g1.langsam = 0;
          tabs[zu] = await tab(g1);
          zu = -1;
        }
        await wiederDa(tabs[vorn[0]]);
      } else if (p < 0.78) {
        protokoll.push(`Gerät ${d} weg und wieder da`);
        t.r.ab.gleichSenden();
        await vergehe(Math.floor(z() * 60000), alle, abs());
        await wiederDa(t);
      } else if (p < 0.86) {
        const netz = (["an", "an", "an", "aus", "antwort-verloren", "500"] as const)[Math.floor(z() * 6)];
        alle[d].netz = netz;
        alle[d].langsam = z() < 0.12 ? 3000 + Math.floor(z() * 9000) : 0;
        protokoll.push(`Gerät ${d} ${netz}${alle[d].langsam ? ` langsam ${alle[d].langsam}` : ""}`);
      } else if (p < 0.9 && alle[d].netz === "an") {
        // Seite neu geladen: Der Arbeitsspeicher ist weg, der Browserspeicher bleibt
        protokoll.push(`${i}:neu-geladen`);
        alle[d].langsam = 0;
        t.r.ab.beenden();
        tabs[i] = await tab(alle[d]);
      } else {
        const ms = Math.floor(z() * 30000);
        protokoll.push(`${ms}ms`);
        await vergehe(ms, alle, abs());
      }
    }

    // Feierabend: überall Netz, Räume zu, offene Fragen beantworten
    for (const g of alle) {
      g.netz = "an";
      g.langsam = 0;
    }
    for (let runde = 0; runde < 8; runde++) {
      for (const d of [0, 1]) {
        for (const t of d === 0 ? [tabs[vorn[0]], tabs[1 - vorn[0]]].filter((x) => offene().includes(x)) : [tabs[2]]) {
          await wiederDa(t);
          if (t.offen) schliesse(t);
          await vergehe(70000, alle, abs());
          await entscheide(t);
          await t.r.ab.ruhe();
        }
      }
    }
    const info = `Lauf ${lauf} (${verlag ? "Verlag" : "Filmset"}): ${protokoll.join(" ")}`;
    const ende = await aufServer();
    for (const t of offene()) {
      assert.equal(t.r.ab.lesen().raum.frage, null, info);
      assert.equal(t.r.ab.istUngesichert(), false, info);
      assert.deepEqual([...hier(t)].sort(), [...ende.modell].sort(), info);
    }
    for (const w of gemacht) assert.ok(ende.modell.has(w) || verworfen.has(w), `${w} fehlt – ${info}`);
    const pdf = (await abgaben.raumteil(a, ende.x, `material-${a.dateien[0].id}`)).inhalt;
    const da = new Set(pdf ? (JSON.parse(pdf) as { highlights: { id: string }[] }).highlights.map((h) => h.id) : []);
    for (const w of marken) assert.ok(da.has(w), `Markierung ${w} fehlt – ${info}`);
    gezaehlt.handelnde += gemacht.size;
    await auftraege.loeschen(lk, a.id); // höchstens 200 Aufträge je Lehrkraft
  }
  if (process.env.LENGUINI_TEST_LAEUFE) console.log(gezaehlt);
  if (LAEUFE >= 100) assert.ok(gezaehlt.fragen > 10 && gezaehlt.neuGeoeffnet > 10 && gezaehlt.handelnde > 500 && gezaehlt.geschlossen > 10, JSON.stringify(gezaehlt));
});
