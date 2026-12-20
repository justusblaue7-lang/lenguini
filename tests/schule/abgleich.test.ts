/**
 * Abgleich der Arbeit von Lernenden (lib/schule/abgleich.ts) gegen die echten Schnittstellen des
 * Schulservers: mehrere Geräte mit eigenem Browserspeicher und eigenen Cookies, Netz mit Aussetzern,
 * eigene Uhr (geraete.ts). Geprüft wird vor allem eins: Keine Arbeit geht verloren, ohne dass jemand
 * gefragt wird.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { BILD, T1, T2, abgaben, auftraege, beginne, daten, doc, eingabe, lk, mit, trittBei, vergehe, vorlage, zweites, type Ab } from "./geraete";
import { GRENZEN, type Auftrag, type AuftragOeffentlich, type IchStand, type Schueler } from "../../lib/schule/typen";
import type { BoardDoc } from "../../components/situation-rooms/whiteboard/model";

/** Knopf in der Aufgabe: entscheidet über die Fassung, die gerade angezeigt wird */
const waehle = (ab: Ab, tid: string, teil: "text" | "board", wahl: "andere" | "diese" | "beide") => ab.loesen(tid, teil, wahl, ab.lesen().konflikte[tid]![teil]!.at);

test("Text: nach kurzer Pause auf dem Server, vorher schon im Browser", async () => {
  const { a, g, sid, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  assert.equal(ab.lesen().zustaende[T1], undefined);
  ab.setText(T1, "Hello");
  ab.setText(T1, "Hello city");
  assert.equal(ab.lesen().zustaende[T1], "speichert");
  assert.equal(ab.lesen().ungesichert, true);
  assert.match(g.ls.get(`schule:${a.code}:${sid}:sr-schule-text-${T1}`) ?? "", /"t":"Hello city".*"ok":false/);
  const vorher = g.anfragen.length;
  await vergehe(1000, [g], [ab]);
  assert.equal(g.anfragen.length, vorher, "beim Tippen noch nichts gesendet");
  await vergehe(300, [g], [ab]);
  assert.equal((await server()).entwurf?.text, "Hello city");
  assert.equal(ab.lesen().zustaende[T1], "gespeichert");
  assert.equal(ab.lesen().ungesichert, false);
  assert.match(g.ls.get(`schule:${a.code}:${sid}:sr-schule-text-${T1}`) ?? "", /"ok":true/);
  // nur ein Leerzeichen dazu: keine neue Speicherung
  const n = g.anfragen.length;
  ab.setText(T1, "Hello city ");
  await vergehe(5000, [g], [ab]);
  assert.equal(g.anfragen.length, n);
  assert.equal(ab.lesen().ungesichert, false);
});

test("ohne Netz: wartet, zeigt „offline“, holt von selbst nach – mit wachsenden Abständen", async () => {
  const { a, g, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  g.netz = "aus";
  ab.setText(T1, "Offline geschrieben");
  await vergehe(1300, [g], [ab]);
  assert.equal(ab.lesen().zustaende[T1], "offline");
  assert.equal(ab.lesen().ungesichert, true);
  const n = g.anfragen.length;
  await vergehe(4 * 60_000, [g], [ab]);
  const versuche = g.anfragen.length - n;
  assert.ok(versuche >= 4 && versuche <= 9, `${versuche} Versuche in 4 Minuten`);
  // weitertippen ändert nichts daran, dass es „offline“ heißt
  ab.setText(T1, "Offline geschrieben, und mehr");
  assert.equal(ab.lesen().zustaende[T1], "offline");
  g.netz = "an";
  ab.gleichSenden(); // „online“-Ereignis
  await ab.ruhe();
  assert.equal((await server()).entwurf?.text, "Offline geschrieben, und mehr");
  assert.equal(ab.lesen().zustaende[T1], "gespeichert");
  // … auch ohne Ereignis, nur durch Warten
  g.netz = "500";
  ab.setText(T1, "Server startet neu");
  await vergehe(1300, [g], [ab]);
  g.netz = "an";
  await vergehe(6000, [g], [ab]);
  assert.equal((await server()).entwurf?.text, "Server startet neu");
});

test("hängende Anfrage: nach der Frist neu versucht, die nächste wartet nicht ewig", async () => {
  const { a, g, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  g.netz = "haengt";
  ab.setText(T1, "Wackliges WLAN");
  await vergehe(2000, [g], [ab]);
  g.netz = "an";
  await vergehe(30_000, [g], [ab]);
  assert.equal((await server()).entwurf?.text, "Wackliges WLAN");
  assert.equal(ab.lesen().ungesichert, false);
});

test("Tab ohne Netz geschlossen: der nächste Tab auf dem Gerät holt es nach", async () => {
  const { a, g, server } = await beginne();
  const alt = await g.tab(a);
  await alt.ruhe();
  g.netz = "aus";
  alt.setText(T1, "Kurz vor dem Klingeln");
  alt.setBoard(T2, doc(3));
  alt.beenden(); // Tab zu
  g.timer.clear();
  // beenden() ist das Abmelden – beim bloßen Schließen bleibt der Speicher, wie er war
  assert.match(g.ls.get(`schule:${a.code}:${alt.sid}:sr-schule-text-${T1}`) ?? "", /Klingeln/);
  g.netz = "an";
  const ab = await g.tab(a);
  assert.equal(ab.lesen().texte[T1], "Kurz vor dem Klingeln");
  await ab.ruhe();
  assert.equal((await server()).entwurf?.text, "Kurz vor dem Klingeln");
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 3);
  assert.equal(ab.lesen().ungesichert, false);
});

test("zwei Geräte: Neueres wird still übernommen, wenn hier nichts offen ist", async () => {
  const { a, g: handy, weiter } = await beginne();
  const schule = await handy.tab(a);
  await schule.ruhe();
  schule.setText(T1, "In der Schule angefangen.");
  await vergehe(1300, [handy], [schule]);
  const laptop = await zweites(a, weiter);
  const abends = await laptop.tab(a);
  await abends.ruhe();
  assert.equal(abends.lesen().texte[T1], "In der Schule angefangen.");
  abends.setText(T1, "In der Schule angefangen. Zu Hause fertig.");
  abends.setBoard(T2, doc(4));
  await vergehe(4000, [laptop], [abends]);
  // am nächsten Tag wird der alte Handy-Tab wieder sichtbar
  await schule.abholen();
  assert.equal(schule.lesen().texte[T1], "In der Schule angefangen. Zu Hause fertig.");
  assert.equal(schule.lesen().zustaende[T1], "aktualisiert");
  assert.equal(handy.boardHier(schule, T2)?.items.length, 4);
  assert.equal(schule.lesen().boards[T2], 1);
  assert.equal(schule.lesen().ungesichert, false);
});

test("zwei Geräte, beide geändert: nichts wird überschrieben, die Person entscheidet", async () => {
  for (const wahl of ["andere", "diese"] as const) {
    const { a, g: handy, weiter, server } = await beginne();
    const alt = await handy.tab(a);
    await alt.ruhe();
    alt.setText(T1, "Anfang.");
    await vergehe(1300, [handy], [alt]);
    const laptop = await zweites(a, weiter);
    const neu = await laptop.tab(a);
    await neu.ruhe();
    neu.setText(T1, "Anfang. Ein langer Absatz vom Laptop.");
    await vergehe(1300, [laptop], [neu]);
    // Handy ohne Abgleich weiter beschrieben
    alt.setText(T1, "Anfang. Ein Satz vom Handy.");
    await vergehe(1300, [handy], [alt]);
    assert.equal((await server()).entwurf?.text, "Anfang. Ein langer Absatz vom Laptop.", "nicht überschrieben");
    assert.equal(alt.lesen().zustaende[T1], "konflikt");
    assert.equal(alt.lesen().konflikte[T1]?.text?.t, "Anfang. Ein langer Absatz vom Laptop.");
    assert.equal(alt.lesen().texte[T1], "Anfang. Ein Satz vom Handy.", "der eigene Text bleibt stehen");
    assert.equal(alt.lesen().ungesichert, true);
    // solange offen: weiter tippen sendet nichts, Abgeben geht nicht, andere Aufgaben schon
    const n = handy.anfragen.length;
    alt.setText(T1, "Anfang. Ein Satz vom Handy. Und noch einer.");
    await vergehe(5000, [handy], [alt]);
    assert.equal(handy.anfragen.length, n);
    assert.equal(await alt.abgeben(T1, mit), "konflikt");
    alt.setText(T2, "Notiz");
    await vergehe(1300, [handy], [alt]);
    assert.equal((await server(T2)).entwurf?.text, "Notiz");
    // ein neu geladener Tab fragt wieder
    const tab2 = await handy.tab(a);
    await tab2.ruhe();
    assert.equal(tab2.lesen().zustaende[T1], "konflikt");
    assert.equal(tab2.lesen().texte[T1], "Anfang. Ein Satz vom Handy. Und noch einer.");
    // der Laptop schreibt weiter: Die Frage zeigt die neueste Fassung
    neu.setText(T1, "Anfang. Ein langer Absatz vom Laptop. Noch mehr.");
    await vergehe(1300, [laptop], [neu]);
    await tab2.abholen();
    assert.equal(tab2.lesen().konflikte[T1]?.text?.t, "Anfang. Ein langer Absatz vom Laptop. Noch mehr.");
    assert.equal(await waehle(tab2, T1, "text", wahl), null);
    await tab2.ruhe();
    const soll = wahl === "andere" ? "Anfang. Ein langer Absatz vom Laptop. Noch mehr." : "Anfang. Ein Satz vom Handy. Und noch einer.";
    assert.equal((await server()).entwurf?.text, soll);
    assert.equal(tab2.lesen().texte[T1], soll);
    assert.equal(tab2.lesen().konflikte[T1], undefined);
    assert.equal(tab2.lesen().ungesichert, false);
    // der Laptop bekommt die Entscheidung mit
    await neu.abholen();
    assert.equal(neu.lesen().texte[T1], soll);
  }
});

test("„diese Fassung behalten“ gilt nur für das, was zu sehen war", async () => {
  const { a, g: handy, weiter, server } = await beginne();
  const laptop = await zweites(a, weiter);
  const [alt, neu] = [await handy.tab(a), await laptop.tab(a)];
  await Promise.all([alt.ruhe(), neu.ruhe()]);
  neu.setText(T1, "Laptop.");
  await vergehe(1300, [laptop], [neu]);
  alt.setText(T1, "Handy.");
  await vergehe(1300, [handy], [alt]);
  const gesehen = alt.lesen().konflikte[T1]!.text!;
  assert.equal(gesehen.t, "Laptop.");
  // während die Frage auf dem Handy steht, schreibt der Laptop weiter; das Handy erfährt davon
  neu.setText(T1, "Laptop. Noch ein Satz.");
  await vergehe(1300, [laptop], [neu]);
  await alt.abholen();
  await alt.loesen(T1, "text", "diese", gesehen.at);
  await alt.ruhe();
  assert.equal((await server()).entwurf?.text, "Laptop. Noch ein Satz.", "nichts Ungesehenes ersetzt");
  assert.equal(alt.lesen().konflikte[T1]?.text?.t, "Laptop. Noch ein Satz.", "erneut gefragt");
  await waehle(alt, T1, "text", "diese");
  await alt.ruhe();
  assert.equal((await server()).entwurf?.text, "Handy.");
});

test("alter Tab, nur ein Leerzeichen getippt: kein Konflikt, kein Überschreiben", async () => {
  const { a, g: handy, weiter, server } = await beginne();
  const alt = await handy.tab(a);
  await alt.ruhe();
  alt.setText(T1, "Anfang.");
  await vergehe(1300, [handy], [alt]);
  const laptop = await zweites(a, weiter);
  const neu = await laptop.tab(a);
  await neu.ruhe();
  neu.setText(T1, "Anfang. Weiter.");
  await vergehe(1300, [laptop], [neu]);
  alt.setText(T1, "Anfang. ");
  await vergehe(1300, [handy], [alt]);
  assert.equal(alt.lesen().konflikte[T1], undefined);
  await alt.abholen();
  assert.equal(alt.lesen().texte[T1], "Anfang. Weiter.");
  assert.equal((await server()).entwurf?.text, "Anfang. Weiter.");
});

test("Antwort geht verloren: kein Streit mit sich selbst", async () => {
  const { a, g, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  g.netz = "antwort-verloren";
  ab.setText(T1, "Satz eins.");
  ab.setBoard(T2, doc(2));
  await vergehe(3500, [g], [ab]);
  assert.equal((await server()).entwurf?.text, "Satz eins.", "kam an");
  assert.equal(ab.lesen().zustaende[T1], "offline", "weiß der Tab aber nicht");
  g.netz = "an";
  ab.setText(T1, "Satz eins. Satz zwei.");
  ab.setBoard(T2, doc(5));
  await vergehe(4000, [g], [ab]);
  assert.equal((await server()).entwurf?.text, "Satz eins. Satz zwei.");
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 5);
  assert.deepEqual([ab.lesen().konflikte[T1], ab.lesen().konflikte[T2]], [undefined, undefined]);
  assert.equal(ab.lesen().ungesichert, false);
});

test("Whiteboard: nur öffnen ist keine Arbeit – auch nicht die frische Mindmap-Vorlage", async () => {
  const { a, g: handy, weiter, server } = await beginne();
  const alt = await handy.tab(a);
  await alt.ruhe();
  // öffnen, das Whiteboard speichert nach 400 ms von selbst
  alt.boardOeffnen(T2);
  const v = vorlage();
  alt.setBoard(T2, v);
  alt.setBoard(T2, { ...v, view: { x: 5, y: 5, k: 2 } });
  await vergehe(4000, [handy], [alt]);
  alt.boardSchliessen(T2, v);
  await vergehe(4000, [handy], [alt]);
  assert.equal(await server(T2), undefined, "nichts hochgeladen");
  assert.equal(alt.lesen().ungesichert, false);
  assert.equal(await alt.abgeben(T2, mit), "leer", "eine leere Vorlage ist keine Abgabe");
  // auf dem Laptop richtig gearbeitet → das Handy übernimmt es trotz Vorlage
  const laptop = await zweites(a, weiter);
  const neu = await laptop.tab(a);
  await neu.ruhe();
  neu.setBoard(T2, doc(6));
  await vergehe(3100, [laptop], [neu]);
  await alt.abholen();
  assert.equal(handy.boardHier(alt, T2)?.items.length, 6);
  // erst eine echte Änderung an der Vorlage zählt
  const { a: a2, g: g2, server: s2 } = await beginne();
  const ab = await g2.tab(a2);
  await ab.ruhe();
  ab.setBoard(T2, v);
  const mitText = structuredClone(v);
  (mitText.items[1] as { text: string }).text = "trams";
  ab.setBoard(T2, mitText);
  await vergehe(3100, [g2], [ab]);
  assert.equal(JSON.parse((await s2(T2)).entwurf!.board!).items[1].text, "trams");
});

test("Whiteboard: offen wird es nicht ausgetauscht; nach dem Schließen schon", async () => {
  const { a, g: handy, weiter } = await beginne();
  const alt = await handy.tab(a);
  await alt.ruhe();
  alt.setBoard(T2, doc(1));
  await vergehe(3100, [handy], [alt]);
  const laptop = await zweites(a, weiter);
  const neu = await laptop.tab(a);
  await neu.ruhe();
  assert.equal(laptop.boardHier(neu, T2)?.items.length, 1);
  const offen = alt.boardOeffnen(T2);
  neu.setBoard(T2, doc(2));
  await vergehe(3100, [laptop], [neu]);
  await alt.abholen();
  assert.equal(alt.board(T2).items.length, 1, "unter der Hand ändert sich nichts");
  assert.equal(alt.lesen().zustaende[T2], "veraltet", "aber es ist zu sehen");
  alt.boardSchliessen(T2, offen);
  await alt.ruhe();
  assert.equal(handy.boardHier(alt, T2)?.items.length, 2);
  // auf dem anderen Gerät geleert → hier auch
  neu.setBoard(T2, doc(0));
  await vergehe(3100, [laptop], [neu]);
  await alt.abholen();
  assert.equal(handy.boardHier(alt, T2), null);
});

test("Whiteboard auf beiden Geräten geändert: fragen, dann gilt die Wahl", async () => {
  for (const wahl of ["andere", "diese"] as const) {
    const { a, g: handy, weiter, server } = await beginne();
    const alt = await handy.tab(a);
    await alt.ruhe();
    alt.setBoard(T2, doc(1));
    await vergehe(3100, [handy], [alt]);
    const laptop = await zweites(a, weiter);
    const neu = await laptop.tab(a);
    await neu.ruhe();
    neu.setBoard(T2, doc(7));
    await vergehe(3100, [laptop], [neu]);
    alt.setBoard(T2, doc(3), true);
    await alt.ruhe();
    assert.ok(alt.lesen().konflikte[T2]?.board);
    assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 7);
    // ohne Netz lässt sich die andere Fassung nicht holen – die Frage bleibt
    if (wahl === "andere") {
      handy.netz = "aus";
      assert.equal(await waehle(alt, T2, "board", wahl), "offline");
      assert.ok(alt.lesen().konflikte[T2]?.board);
      handy.netz = "an";
    }
    assert.equal(await waehle(alt, T2, "board", wahl), null);
    await alt.ruhe();
    const n = wahl === "andere" ? 7 : 3;
    assert.equal(handy.boardHier(alt, T2)?.items.length, n);
    assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, n);
    assert.equal(alt.lesen().ungesichert, false);
    if (wahl === "andere") assert.equal(alt.lesen().boards[T2], 1);
  }
});

test("Abgeben: Text und Whiteboard – auch, wenn das Whiteboard vom anderen Gerät kommt", async () => {
  const { a, g: handy, weiter, server } = await beginne();
  const alt = await handy.tab(a);
  await alt.ruhe();
  alt.setBoard(T2, doc(4));
  await vergehe(3100, [handy], [alt]);
  // Laptop: Das Whiteboard konnte beim Start nicht geladen werden
  const laptop = await zweites(a, weiter);
  const neu = await laptop.tab(a);
  laptop.netz = "aus";
  await neu.ruhe();
  neu.setText(T2, "Siehe Whiteboard");
  assert.equal(await neu.abgeben(T2, mit), "offline");
  assert.equal((await server(T2)).status, "open");
  // zurück im Netz: Der Entwurf wird nachgeholt, abgegeben wird erst auf Wunsch
  laptop.netz = "an";
  await vergehe(60_000, [laptop], [neu]);
  assert.equal((await server(T2)).entwurf?.text, "Siehe Whiteboard");
  assert.equal((await server(T2)).status, "open");
  const bilder: string[] = [];
  const f = await neu.abgeben(T2, { bild: async (b) => (bilder.push(b), BILD), modell: async () => ({ titel: "Stadtmodell", zeilen: ["12 Gebäude"] }) });
  assert.equal(f, null);
  assert.equal(JSON.parse(bilder[0]).items.length, 4, "Bild aus dem Whiteboard des anderen Geräts");
  const st = await server(T2);
  assert.equal(st.status, "submitted");
  assert.equal(st.abgabe?.text, "Siehe Whiteboard");
  assert.equal(st.abgabe?.bild, true);
  assert.deepEqual(st.abgabe?.modell?.zeilen, ["12 Gebäude"]);
  assert.equal(JSON.parse(st.entwurf!.board!).items.length, 4);
  assert.equal(neu.lesen().ich?.aufgaben[T2].status, "submitted");
});

test("Abgeben: leer, geschlossen, bestanden, veraltet", async () => {
  const { a, g, sid, weiter, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  const n = g.anfragen.length;
  assert.equal(await ab.abgeben(T1, mit), "leer");
  assert.equal(g.anfragen.length, n, "dafür braucht es keine Anfrage");
  // geschlossen: Der Entwurf wird trotzdem gesichert
  await auftraege.aendern(lk, a.id, eingabe({ offen: false }));
  ab.setText(T1, "Zu spät?");
  assert.equal(await ab.abgeben(T1, mit), "geschlossen");
  await ab.ruhe();
  assert.equal((await server()).entwurf?.text, "Zu spät?");
  assert.equal(ab.lesen().ungesichert, false);
  await auftraege.aendern(lk, a.id, eingabe());
  assert.equal(await ab.abgeben(T1, mit), null);
  // veraltet: auf dem Laptop gibt es Neueres
  const laptop = await zweites(a, weiter);
  const neu = await laptop.tab(a);
  await neu.ruhe();
  neu.setText(T1, "Bessere Fassung");
  await vergehe(1300, [laptop], [neu]);
  ab.setText(T1, "Alte Fassung, ein Wort mehr");
  assert.equal(await ab.abgeben(T1, mit), "konflikt");
  assert.equal((await server()).abgabe?.text, "Zu spät?");
  await waehle(ab, T1, "text", "andere");
  assert.equal(await ab.abgeben(T1, mit), null);
  assert.equal((await server()).abgabe?.text, "Bessere Fassung");
  // bestanden, während noch getippt wird: nichts hängt, nichts wird endlos gesendet
  await abgaben.rueckmelden((await auftraege.auftrag(a.id))!, sid, T1, { status: "approved", text: "Super" });
  ab.setText(T1, "Bessere Fassung!");
  await vergehe(1300, [g], [ab]);
  assert.equal(ab.lesen().zustaende[T1], "fehler");
  assert.equal(ab.lesen().fehler[T1], "bestanden");
  assert.equal(ab.lesen().ungesichert, false);
  assert.equal(await ab.abgeben(T1, mit), "bestanden");
  const tab2 = await g.tab(a);
  assert.equal(tab2.lesen().texte[T1], "Bessere Fassung");
});

test("Whiteboard zu groß: Hinweis, der Text wird trotzdem gespeichert, kein Dauerfeuer", async () => {
  const { a, g, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  const riesig = doc(1);
  (riesig.items[0] as { text: string }).text = "x".repeat(GRENZEN.board + 10);
  ab.setBoard(T2, riesig);
  ab.setText(T2, "Notiz dazu");
  await vergehe(3500, [g], [ab]);
  assert.equal((await server(T2)).entwurf?.text, "Notiz dazu");
  assert.equal((await server(T2)).entwurf?.board, null);
  assert.equal(ab.lesen().zustaende[T2], "fehler");
  assert.equal(ab.lesen().fehler[T2], "zu groß");
  assert.equal(await ab.abgeben(T2, mit), "zu groß");
  assert.equal(ab.lesen().ungesichert, true);
  const n = g.anfragen.length;
  await vergehe(10 * 60_000, [g], [ab]);
  assert.equal(g.anfragen.length, n, "erst nach einer Änderung erneut");
  ab.setBoard(T2, doc(2));
  await vergehe(3100, [g], [ab]);
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 2);
  assert.equal(ab.lesen().ungesichert, false);
});

test("geteiltes Gerät: Ein alter Tab schreibt nicht unter dem Namen der nächsten Person", async () => {
  const { a, g, server } = await beginne();
  const mia = await g.tab(a);
  await mia.ruhe();
  mia.setText(T1, "Mias Text");
  g.netz = "aus";
  await vergehe(1300, [g], [mia]);
  g.netz = "an";
  // in einem zweiten Tab meldet sich Mia ab und Ben an
  await g.fetch(`/api/schule/a/${a.code}/ich`, { method: "POST" });
  await trittBei(a, g, { name: "Ben" });
  const ben = [...g.cookies.values()][0].split(".")[0];
  await vergehe(60_000, [g], [mia]);
  mia.setText(T1, "Mias Text, weiter");
  await vergehe(1300, [g], [mia]);
  const akte = (await abgaben.schueler((await auftraege.auftrag(a.id))!, ben))!;
  assert.deepEqual(akte.aufgaben, {}, "Bens Akte bleibt leer");
  assert.equal((await server())?.entwurf ?? null, null);
  assert.equal(mia.lesen().ich, null);
  assert.equal(mia.lesen().zustaende[T1], "fehler");
  assert.equal(mia.lesen().ungesichert, true, "Mias Text liegt noch auf dem Gerät");
  // und holt auch Bens Whiteboard nicht in Mias Speicher
  const r = await g.fetch(`/api/schule/a/${a.code}/aufgabe/${T2}?person=${mia.sid}`);
  assert.equal(r.status, 401);
});

test("abgemeldet und wieder angemeldet (Weiterarbeiten-Code): Liegengebliebenes wird nachgeholt", async () => {
  const { a, g, weiter, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  g.cookies.clear(); // Browser hat die Cookies gelöscht
  ab.setText(T1, "Ohne Anmeldung getippt");
  await vergehe(1300, [g], [ab]);
  assert.equal(ab.lesen().ich, null);
  await trittBei(a, g, { weiter });
  const d = (await (await g.fetch(`/api/schule/a/${a.code}`)).json()) as { auftrag: AuftragOeffentlich; ich: IchStand };
  ab.vomServer(d.auftrag, d.ich);
  await ab.ruhe();
  assert.equal((await server()).entwurf?.text, "Ohne Anmeldung getippt");
  assert.equal(ab.lesen().ungesichert, false);
});

test("Server aus einer Sicherung wiederhergestellt: Neueres aus dem Browser kommt zurück", async () => {
  const { a, g, sid, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  ab.setText(T1, "Montag");
  await vergehe(1300, [g], [ab]);
  const p = daten.pfad("abgaben", a.id, `${sid}.json`);
  const sicherung = (await daten.lies<Schueler>(p))!;
  ab.setText(T1, "Montag und Dienstag");
  ab.setBoard(T2, doc(3));
  await vergehe(3100, [g], [ab]);
  await daten.schreib(p, sicherung); // Stand von Montagabend eingespielt
  const tab2 = await g.tab(a);
  await tab2.ruhe();
  assert.equal((await server()).entwurf?.text, "Montag und Dienstag");
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 3);
});

test("Browserspeicher voll: Arbeit kommt trotzdem auf den Server, nichts Altes überschreibt sie", async () => {
  const { a, g, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  ab.setBoard(T2, doc(1));
  await vergehe(3100, [g], [ab]);
  g.grenze = g.belegt() + 60;
  ab.setText(T1, "Ein langer Text, der nicht mehr in den Browserspeicher passt. ".repeat(5));
  ab.setBoard(T2, doc(9));
  assert.equal(ab.board(T2).items.length, 9, "im Tab gilt der neue Stand");
  assert.equal(g.boardHier(ab, T2)?.items.length, 1, "im Browser liegt noch der alte");
  await vergehe(3100, [g], [ab]);
  assert.match((await server()).entwurf?.text ?? "", /passt/);
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 9);
  assert.equal(ab.lesen().ungesichert, false);
  assert.equal(ab.boardOeffnen(T2).items.length, 9, "auch beim nächsten Öffnen");
  ab.boardSchliessen(T2, ab.board(T2));
  const bilder: string[] = [];
  assert.equal(await ab.abgeben(T2, { bild: async (b) => (bilder.push(b), BILD), modell: async () => null }), null);
  assert.equal(JSON.parse(bilder[0]).items.length, 9, "abgegeben wird die neue Fassung");
  // neu geladen: Der veraltete Stand im Browser gilt nicht, es kommt der vom Server
  const tab2 = await g.tab(a);
  await tab2.ruhe();
  assert.equal(tab2.lesen().texte[T1].length, 62 * 5 - 1);
  assert.equal(tab2.board(T2).items.length, 9);
  tab2.boardOeffnen(T2);
  tab2.boardSchliessen(T2, doc(10));
  await tab2.ruhe();
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 10);
  assert.equal(tab2.lesen().konflikte[T2], undefined);
});

test("Speicher voll ohne Netz, Tab zu: der letzte Stand, der hineinpasste, wird nachgeholt – und ersetzt nichts Neueres", async () => {
  const { a, g, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  ab.setBoard(T2, doc(2));
  await vergehe(3100, [g], [ab]);
  g.grenze = g.belegt() + 60;
  ab.setBoard(T2, doc(7)); // passt nicht, kommt aber auf den Server …
  await vergehe(3100, [g], [ab]);
  g.netz = "aus";
  ab.setBoard(T2, doc(8)); // … das nicht mehr
  g.timer.clear();
  g.netz = "an";
  const tab2 = await g.tab(a);
  await tab2.ruhe();
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 7, "nicht durch den alten Stand ersetzt");
  assert.equal(tab2.board(T2).items.length, 7);
});

test("voller Speicher auf einem geteilten iPad: Whiteboards der anderen weichen, soweit sie auf dem Server liegen", async () => {
  const { a, g, server } = await beginne({}, "Mia");
  const mia = await g.tab(a);
  await mia.ruhe();
  mia.setBoard(T1, doc(6));
  await vergehe(3100, [g], [mia]);
  g.netz = "aus";
  mia.setBoard(T2, doc(5)); // noch nicht auf dem Server
  g.timer.clear();
  g.netz = "an";
  const miasCookies = new Map(g.cookies);
  g.cookies.clear();
  await trittBei(a, g, { name: "Ben" });
  const ben = await g.tab(a);
  await ben.ruhe();
  g.grenze = g.belegt() + 200;
  ben.setBoard(T2, doc(4));
  await vergehe(3100, [g], [ben]);
  assert.equal(g.boardHier(ben, T2)?.items.length, 4, "Bens Whiteboard passt jetzt");
  assert.equal(g.boardHier(mia, T1), null, "Mias gespeichertes ist gewichen");
  assert.equal(g.boardHier(mia, T2)?.items.length, 5, "Mias ungespeichertes nicht");
  // Mia meldet sich wieder an: Alles ist da
  g.grenze = Infinity;
  g.cookies = miasCookies;
  const wieder = await g.tab(a);
  await wieder.ruhe();
  assert.equal(wieder.board(T1).items.length, 6);
  assert.equal(wieder.board(T2).items.length, 5);
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 5);
});

test("Browserspeicher gesperrt: Es geht trotzdem, solange der Tab offen ist", async () => {
  const { a, g, server } = await beginne();
  g.speicher.getItem = g.speicher.setItem = g.speicher.removeItem = () => {
    throw new DOMException("gesperrt", "SecurityError");
  };
  const ab = await g.tab(a);
  await ab.ruhe();
  ab.setText(T1, "Ohne Speicher");
  ab.setBoard(T2, doc(3));
  await vergehe(3100, [g], [ab]);
  assert.equal((await server()).entwurf?.text, "Ohne Speicher");
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 3);
  assert.equal(ab.boardOeffnen(T2).items.length, 3);
  ab.boardSchliessen(T2, doc(4));
  await ab.ruhe();
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 4);
});

test("QR-Code zweimal gescannt: Der alte Tab ersetzt nichts, was im neuen entstanden ist", async () => {
  const { a, g, server } = await beginne();
  const alt = await g.tab(a);
  await alt.ruhe();
  alt.setBoard(T2, doc(1));
  await vergehe(3100, [g], [alt]);
  const imAlten = alt.boardOeffnen(T2); // Whiteboard bleibt im alten Tab offen
  const neu = await g.tab(a);
  await neu.ruhe();
  neu.boardOeffnen(T2);
  neu.boardSchliessen(T2, doc(5));
  await vergehe(100, [g], [alt, neu]);
  // im alten Tab nur verschoben und gezoomt, dann geschlossen
  alt.setBoard(T2, { ...imAlten, view: { x: 9, y: 9, k: 2 } });
  assert.equal(g.boardHier(alt, T2)?.items.length, 5, "der Browserspeicher bleibt beim neueren Stand");
  alt.boardSchliessen(T2, { ...imAlten, view: { x: 9, y: 9, k: 2 } });
  await vergehe(4000, [g], [alt, neu]);
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 5);
  await alt.abholen();
  assert.equal(alt.board(T2).items.length, 5, "und der alte Tab zieht nach");
  assert.equal(neu.boardOeffnen(T2).items.length, 5);
  neu.boardZu();
  // gearbeitet in beiden: fragen
  const nochmal = alt.boardOeffnen(T2);
  neu.setBoard(T2, doc(6), true);
  await neu.ruhe();
  alt.boardSchliessen(T2, { v: 1, items: nochmal.items.slice(0, 2) });
  await alt.ruhe();
  assert.ok(alt.lesen().konflikte[T2]?.board);
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 6);
});

test("zwei Tabs, kein Netz: Der neue übernimmt beim Öffnen, was der alte noch nicht senden konnte", async () => {
  const { a, g, server } = await beginne();
  const alt = await g.tab(a);
  const neu = await g.tab(a);
  await Promise.all([alt.ruhe(), neu.ruhe()]);
  g.netz = "aus";
  alt.setBoard(T2, doc(3));
  g.timer.clear(); // alter Tab geschlossen
  const d = neu.boardOeffnen(T2);
  assert.equal(d.items.length, 3);
  neu.boardSchliessen(T2, d);
  g.netz = "an";
  neu.gleichSenden();
  await neu.ruhe();
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 3);
  assert.equal(neu.lesen().ungesichert, false);
});

/** Tab geschlossen oder abgestürzt: Er sendet nichts mehr, der Browserspeicher bleibt, wie er war */
const weg = (ab: Ab) => ab.beenden();

test("zwei Tabs, einer zu, bevor er senden konnte: Der andere sendet es nach – Antwort und Whiteboard", async () => {
  const { a, g, server } = await beginne();
  const offen = await g.tab(a);
  const zweiter = await g.tab(a);
  await Promise.all([offen.ruhe(), zweiter.ruhe()]);
  g.netz = "aus";
  zweiter.setText(T1, "Im zweiten Tab geschrieben");
  zweiter.setBoard(T2, doc(3));
  await vergehe(4000, [g], [offen, zweiter]);
  weg(zweiter);
  // zurück im ersten Tab: Die Antwort steht gleich da, auch ohne Netz
  offen.wiederDa();
  assert.equal(offen.lesen().texte[T1], "Im zweiten Tab geschrieben");
  assert.equal(offen.lesen().ungesichert, true);
  g.netz = "an";
  offen.gleichSenden();
  await offen.ruhe();
  assert.equal((await server()).entwurf?.text, "Im zweiten Tab geschrieben");
  // das Whiteboard, sobald klar ist, dass der andere Tab es nicht mehr selbst sendet
  await vergehe(10_000, [g], [offen]);
  await offen.abholen();
  await offen.ruhe();
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 3);
  assert.equal(offen.lesen().ungesichert, false);
  assert.equal(offen.board(T2).items.length, 3);
  assert.equal(offen.lesen().boards[T2], 1, "Vorschau im Raum wird neu gezeichnet");
  // ein neuer Tab hält nichts davon für ungespeichert
  const n = g.anfragen.length;
  const neu = await g.tab(a);
  await neu.ruhe();
  assert.deepEqual(g.anfragen.slice(n).filter((x) => x.startsWith("PUT")), []);
});

test("zwei Tabs, einer zu, bevor er senden konnte: Auch beim Abfragen von selbst geht es auf den Server", async () => {
  const { a, g, server } = await beginne();
  const offen = await g.tab(a);
  const zweiter = await g.tab(a);
  await Promise.all([offen.ruhe(), zweiter.ruhe()]);
  zweiter.setText(T1, "Fenster nebeneinander, eines zu");
  zweiter.setBoard(T2, doc(4));
  weg(zweiter);
  g.timer.clear();
  // gerade erst geschrieben: Der andere Tab könnte noch leben und selbst senden
  await offen.abholen();
  await offen.ruhe();
  assert.equal((await server())?.entwurf ?? null, null);
  assert.equal((await server(T2))?.entwurf ?? null, null);
  await vergehe(45_000, [g], [offen]);
  await offen.abholen();
  await offen.ruhe();
  assert.equal((await server()).entwurf?.text, "Fenster nebeneinander, eines zu");
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 4);
  assert.equal(offen.lesen().ungesichert, false);
});

test("Abmelden im einen Tab löscht nichts ungefragt, was nur ein anderer geschrieben hat", async () => {
  const { a, g, server } = await beginne();
  const offen = await g.tab(a);
  const zweiter = await g.tab(a);
  await Promise.all([offen.ruhe(), zweiter.ruhe()]);
  g.netz = "aus";
  zweiter.setText(T1, "Nur im zweiten Tab");
  zweiter.setBoard(T2, doc(2));
  weg(zweiter);
  assert.equal(await offen.allesSichern(), false, "ohne Netz: erst nachfragen");
  assert.equal(offen.lesen().zustaende[T1], "offline");
  assert.equal(offen.lesen().zustaende[T2], "offline");
  g.netz = "an";
  assert.equal(await offen.allesSichern(), true);
  assert.equal((await server()).entwurf?.text, "Nur im zweiten Tab");
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 2);
});

test("Tab ohne Netz zu, dann schreibt das Handy: Der offene Tab überschreibt weder das eine noch das andere, er fragt", async () => {
  const { a, g, weiter, server } = await beginne();
  const offen = await g.tab(a);
  const zweiter = await g.tab(a);
  await Promise.all([offen.ruhe(), zweiter.ruhe()]);
  g.netz = "aus";
  zweiter.setText(T1, "Vom Laptop, nie gesendet");
  weg(zweiter);
  g.netz = "an";
  const h = await zweites(a, weiter);
  const handy = await h.tab(a);
  await handy.ruhe();
  handy.setText(T1, "Vom Handy");
  await vergehe(1300, [h], [handy]);
  // Der offene Tab holt erst das Neue vom Handy – was der geschlossene hinterlassen hat, bleibt dabei stehen
  await offen.abholen();
  assert.match(g.ls.get(`schule:${a.code}:${offen.sid}:sr-schule-text-${T1}`) ?? "", /nie gesendet/);
  await vergehe(45_000, [g, h], [offen, handy]);
  await offen.abholen();
  await offen.ruhe();
  assert.equal(offen.lesen().texte[T1], "Vom Laptop, nie gesendet");
  assert.equal(offen.lesen().konflikte[T1]?.text?.t, "Vom Handy");
  assert.equal(await waehle(offen, T1, "text", "beide"), null);
  await offen.ruhe();
  const t = (await server()).entwurf?.text ?? "";
  assert.ok(t.includes("Vom Laptop, nie gesendet") && t.includes("Vom Handy"), t);
});

test("zwei lebende Tabs: Wechseln und gleich weiterschreiben ergibt keine Rückfrage", async () => {
  const { a, g, server } = await beginne();
  const eins = await g.tab(a);
  const zwei = await g.tab(a);
  await Promise.all([eins.ruhe(), zwei.ruhe()]);
  let text = "";
  for (let i = 0; i < 12; i++) {
    const [vorn, hinten] = i % 2 ? [eins, zwei] : [zwei, eins];
    // getippt, gleich danach in den anderen Tab gewechselt
    text = `${text} Satz ${i}.`.trim();
    vorn.setText(T1, text);
    vorn.gleichSenden(); // verdeckt
    hinten.wiederDa(); // sichtbar
    void hinten.abholen();
    assert.equal(hinten.lesen().texte[T1], text, "was im anderen Tab steht, ist sofort da");
    await vergehe(i % 3 ? 500 : 3000, [g], [eins, zwei]);
    assert.equal(eins.lesen().konflikte[T1], undefined);
    assert.equal(zwei.lesen().konflikte[T1], undefined);
  }
  await vergehe(3000, [g], [eins, zwei]);
  assert.equal((await server()).entwurf?.text, text);
  for (const t of [eins, zwei]) assert.equal(t.lesen().ungesichert, false);
});

test("Speichert ein Tab, während im anderen schon weitergeschrieben wird, ersetzt seine Antwort nicht den neueren Text im Browser", async () => {
  const { a, g } = await beginne();
  const eins = await g.tab(a);
  const zwei = await g.tab(a);
  await Promise.all([eins.ruhe(), zwei.ruhe()]);
  const imBrowser = () => JSON.parse(g.ls.get(`schule:${a.code}:${eins.sid}:sr-schule-text-${T1}`) ?? "{}") as { t?: string; ok?: boolean };
  g.langsam = 5000;
  eins.setText(T1, "Anfang.");
  eins.gleichSenden(); // in den zweiten Tab gewechselt, die Anfrage ist noch unterwegs
  await vergehe(1000, [g], [eins, zwei]);
  zwei.wiederDa();
  zwei.setText(T1, "Anfang. Und weiter.");
  await vergehe(4500, [g], [eins, zwei]);
  assert.equal(eins.lesen().zustaende[T1], "gespeichert");
  assert.deepEqual([imBrowser().t, imBrowser().ok], ["Anfang. Und weiter.", false]);
});

test("Whiteboard im alten Tab noch offen, im neuen gezeichnet und ohne Netz geschlossen: Weiterzeichnen löscht das nicht", async () => {
  const { a, g, server } = await beginne();
  const alt = await g.tab(a);
  await alt.ruhe();
  const imAlten = alt.boardOeffnen(T2);
  const neu = await g.tab(a);
  await neu.ruhe();
  neu.boardOeffnen(T2);
  g.netz = "aus";
  neu.boardSchliessen(T2, doc(5));
  weg(neu);
  // zurück im alten Tab: Dort ist das Whiteboard noch offen, mit dem alten Stand
  alt.wiederDa();
  alt.setBoard(T2, { v: 1, items: [...imAlten.items, ...doc(1).items] });
  assert.equal(g.boardHier(alt, T2)?.items.length, 5, "was nur noch im Browser liegt, bleibt dort");
  g.netz = "an";
  alt.boardSchliessen(T2, alt.board(T2));
  await alt.ruhe();
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 1, "das eigene ist auf dem Server");
  // und das liegen gebliebene kommt zur Wahl
  await vergehe(10_000, [g], [alt]);
  await alt.abholen();
  await alt.ruhe();
  assert.ok(alt.lesen().konflikte[T2]?.board);
  assert.equal(alt.board(T2).items.length, 5);
  assert.equal((await alt.andereFassung(T2))?.doc.items.length, 1);
});

test("zwei Tabs ohne Netz: Zurück im ersten steht da, was im zweiten weitergeschrieben wurde", async () => {
  const { a, g, server } = await beginne();
  const eins = await g.tab(a);
  await eins.ruhe();
  const zwei = await g.tab(a);
  await zwei.ruhe();
  g.netz = "aus";
  eins.setText(T1, "Erster Satz.");
  await vergehe(2000, [g], [eins, zwei]);
  zwei.wiederDa();
  zwei.setText(T1, "Erster Satz. Zweiter Satz.");
  await vergehe(2000, [g], [eins, zwei]);
  eins.wiederDa();
  assert.equal(eins.lesen().texte[T1], "Erster Satz. Zweiter Satz.");
  weg(zwei);
  g.netz = "an";
  eins.gleichSenden();
  await eins.ruhe();
  assert.equal((await server()).entwurf?.text, "Erster Satz. Zweiter Satz.");
  assert.equal(eins.lesen().konflikte[T1], undefined);
});

test("zwei Fenster nebeneinander: Ist hier gerade eine Antwort unterwegs, wird die andere nicht für ihre Fortsetzung gehalten", async () => {
  const { a, g, server } = await beginne();
  const links = await g.tab(a);
  const rechts = await g.tab(a);
  await Promise.all([links.ruhe(), rechts.ruhe()]);
  g.netz = "aus";
  rechts.setText(T1, "Rechts geschrieben");
  await vergehe(1300, [g], [links, rechts]); // kam nicht an, liegt im Browser
  g.netz = "an";
  g.langsam = 3000;
  links.setText(T1, "Links geschrieben");
  await vergehe(1500, [g], [links, rechts]); // unterwegs
  links.wiederDa();
  await vergehe(3000, [g], [links, rechts]);
  g.langsam = 0;
  await vergehe(70_000, [g], [links, rechts]);
  assert.equal((await server()).entwurf?.text, "Links geschrieben");
  assert.equal(rechts.lesen().konflikte[T1]?.text?.t, "Links geschrieben", "die andere Fassung kommt zur Wahl");
  assert.equal(rechts.lesen().texte[T1], "Rechts geschrieben");
});

test("Gesendet, aber die Antwort kam vor dem Schließen nicht mehr an: Der andere Tab hält das nicht für ungespeichert", async () => {
  const { a, g } = await beginne();
  const offen = await g.tab(a);
  const zweiter = await g.tab(a);
  await Promise.all([offen.ruhe(), zweiter.ruhe()]);
  zweiter.setText(T1, "Kam an");
  g.netz = "antwort-verloren";
  zweiter.gleichSenden();
  await zweiter.ruhe();
  weg(zweiter);
  g.netz = "an";
  await vergehe(20_000, [g], [offen]);
  const n = g.anfragen.length;
  await offen.abholen();
  await offen.ruhe();
  assert.equal(offen.lesen().texte[T1], "Kam an");
  assert.equal(offen.lesen().ungesichert, false);
  assert.deepEqual(g.anfragen.slice(n).filter((x) => x.startsWith("PUT")), []);
  assert.match(g.ls.get(`schule:${a.code}:${offen.sid}:sr-schule-text-${T1}`) ?? "", /"ok":true/);
});

test("iPad beim Speichern zugeklappt, zu Hause weitergearbeitet: In der nächsten Stunde steht da der neue Stand, ohne Frage", async () => {
  const { a, g: ipad, weiter, server } = await beginne();
  const schule = await ipad.tab(a);
  await schule.ruhe();
  // es klingelt: Der Server hat alles bekommen, das iPad erfährt es nicht mehr
  schule.setText(T1, "In der Schule begonnen.");
  schule.setBoard(T2, doc(2));
  ipad.netz = "antwort-verloren";
  await vergehe(3500, [ipad], [schule]);
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 2);
  ipad.netz = "aus";
  const laptop = await zweites(a, weiter);
  const zuHause = await laptop.tab(a);
  await zuHause.ruhe();
  zuHause.setText(T1, "In der Schule begonnen. Zu Hause fertig geschrieben.");
  const d = structuredClone(zuHause.boardOeffnen(T2));
  zuHause.boardSchliessen(T2, { ...d, items: [...d.items, { ...doc(1).items[0], id: "zu-hause" }] });
  await vergehe(5000, [laptop], [zuHause]);
  // aufgeklappt, im selben Tab
  ipad.netz = "an";
  schule.wiederDa();
  await schule.abholen();
  await schule.ruhe();
  for (const t of [T1, T2]) assert.equal(schule.lesen().konflikte[t], undefined);
  assert.equal(schule.lesen().texte[T1], "In der Schule begonnen. Zu Hause fertig geschrieben.");
  assert.equal(schule.lesen().zustaende[T1], "aktualisiert");
  assert.equal(schule.board(T2).items.length, 3);
  assert.equal(schule.lesen().ungesichert, false);
  assert.equal((await server()).entwurf?.text, "In der Schule begonnen. Zu Hause fertig geschrieben.");
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 3);
});

test("… und gleich auf „Abgeben“ getippt: Erst der neue Stand, dann abgeben", async () => {
  const { a, g: ipad, weiter, server } = await beginne();
  const schule = await ipad.tab(a);
  await schule.ruhe();
  schule.setText(T1, "Halb fertig.");
  ipad.netz = "antwort-verloren";
  schule.gleichSenden();
  await schule.ruhe();
  const laptop = await zweites(a, weiter);
  const zuHause = await laptop.tab(a);
  await zuHause.ruhe();
  zuHause.setText(T1, "Ganz fertig.");
  await vergehe(2000, [laptop], [zuHause]);
  ipad.netz = "an";
  assert.equal(await schule.abgeben(T1, mit), "neuer", "nichts abgegeben, was die Person so nicht gesehen hat");
  assert.equal((await server()).status, "open");
  assert.equal(schule.lesen().texte[T1], "Ganz fertig.");
  assert.equal(schule.lesen().konflikte[T1], undefined);
  assert.equal(await schule.abgeben(T1, mit), null);
  assert.equal((await server()).abgabe?.text, "Ganz fertig.");
});

test("Whiteboard im zweiten Tab gespeichert, dann fällt das Netz aus: Zurück im ersten steht es trotzdem da", async () => {
  const { a, g, server } = await beginne();
  const eins = await g.tab(a);
  const zwei = await g.tab(a);
  await Promise.all([eins.ruhe(), zwei.ruhe()]);
  eins.setBoard(T2, doc(1));
  g.langsam = 2000;
  eins.gleichSenden();
  await vergehe(500, [g], [eins, zwei]);
  zwei.boardOeffnen(T2);
  zwei.boardSchliessen(T2, doc(4)); // weitergezeichnet, während der erste noch speichert
  await vergehe(8000, [g], [eins, zwei]);
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 4);
  g.netz = "aus";
  eins.wiederDa();
  assert.equal(eins.boardOeffnen(T2).items.length, 4);
  eins.boardSchliessen(T2, doc(6));
  g.netz = "an";
  g.langsam = 0;
  await vergehe(70_000, [g], [eins, zwei]);
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 6);
  for (const t of [eins, zwei]) assert.deepEqual([t.lesen().konflikte[T2], t.lesen().ungesichert], [undefined, false]);
});

test("Im anderen Tab abgemeldet, während hier noch etwas unterwegs ist: Es bleibt nichts auf dem Gerät zurück", async () => {
  const { a, g } = await beginne();
  const eins = await g.tab(a);
  const zwei = await g.tab(a);
  await Promise.all([eins.ruhe(), zwei.ruhe()]);
  eins.setText(T1, "Schon auf dem Weg");
  eins.setBoard(T2, doc(2));
  g.langsam = 2000;
  eins.gleichSenden();
  await vergehe(500, [g], [eins, zwei]);
  zwei.beenden();
  g.ls.clear(); // Abmelden löscht den Browserspeicher (speicherLoeschen)
  await vergehe(10_000, [g], [eins]);
  assert.equal(eins.lesen().ungesichert, false);
  assert.deepEqual([...g.ls.keys()], []);
});

test("beide zusammen: nichts geht verloren, Gemeinsames steht nur einmal da", async () => {
  const { a, g: handy, weiter, server } = await beginne();
  const alt = await handy.tab(a);
  await alt.ruhe();
  alt.setText(T1, "Anfang.");
  alt.setBoard(T2, doc(2));
  await vergehe(3100, [handy], [alt]);
  const laptop = await zweites(a, weiter);
  const neu = await laptop.tab(a);
  await neu.ruhe();
  neu.setText(T1, "Anfang. Ein Satz vom Laptop.");
  neu.setBoard(T2, doc(4));
  await vergehe(3100, [laptop], [neu]);
  alt.setText(T1, "Anfang. Ein Satz vom Handy.");
  const eigene = doc(2);
  eigene.items.push({ ...eigene.items[0], id: "handy" } as BoardDoc["items"][number]);
  alt.boardSchliessen(T2, eigene);
  await vergehe(3100, [handy], [alt]);
  // ansehen, was auf dem anderen Gerät liegt
  const andere = (await alt.andereFassung(T2))!;
  assert.equal(andere.doc.items.length, 4);
  assert.equal(andere.at, alt.lesen().konflikte[T2]!.board!.at);
  assert.equal(await waehle(alt, T1, "text", "beide"), null);
  assert.equal(await waehle(alt, T2, "board", "beide"), null);
  await alt.ruhe();
  assert.equal((await server()).entwurf?.text, "Anfang. Ein Satz vom Handy. Ein Satz vom Laptop.");
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 5);
  assert.equal(alt.board(T2).items.length, 5);
  assert.equal(alt.lesen().ungesichert, false);
  assert.equal(alt.lesen().boards[T2], 1, "Vorschau im Raum wird neu gezeichnet");
  await neu.abholen();
  assert.equal(neu.lesen().texte[T1], "Anfang. Ein Satz vom Handy. Ein Satz vom Laptop.");
  assert.equal(neu.board(T2).items.length, 5);
  // zu lang für eine Antwort: geht nicht, die Frage bleibt
  neu.setText(T1, "x".repeat(GRENZEN.text - 10));
  await vergehe(1300, [laptop], [neu]);
  alt.setText(T1, "y".repeat(30));
  await vergehe(1300, [handy], [alt]);
  assert.equal(await waehle(alt, T1, "text", "beide"), "zu groß");
  assert.ok(alt.lesen().konflikte[T1]?.text);
});

test("Lehrkraft ergänzt und entfernt Aufgaben, während jemand arbeitet", async () => {
  const { a, g, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  ab.setText(T1, "Antwort");
  await vergehe(1300, [g], [ab]);
  const [x, y] = eingabe().aufgaben;
  await auftraege.aendern(lk, a.id, eingabe({ aufgaben: [x, { ...y, id: "aufgabe3" }] }));
  ab.setText(T2, "Aufgabe gibt es gleich nicht mehr");
  await vergehe(1300, [g], [ab]);
  assert.equal(ab.lesen().fehler[T2], "entfernt");
  assert.equal(ab.lesen().ungesichert, false, "nichts bleibt ewig offen");
  const r = await ab.abholen();
  assert.ok(r.ok && r.daten.auftrag.aufgaben.some((t) => t.id === "aufgabe3"));
  ab.setText("aufgabe3", "Neue Aufgabe");
  await vergehe(1300, [g], [ab]);
  assert.equal((await server("aufgabe3")).entwurf?.text, "Neue Aufgabe");
  assert.equal((await server()).entwurf?.text, "Antwort");
});

test("Server findet den Auftrag gerade nicht (Sicherung wird eingespielt): Ungesendetes bleibt auf dem Gerät", async () => {
  const { a, g, server } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  const p = daten.pfad("auftraege", `${a.id}.json`);
  const datei = (await daten.lies<Auftrag>(p))!;
  const echt = g.fetch.bind(g);
  g.fetch = async () => new Response(JSON.stringify({ fehler: "Diesen Auftrag gibt es nicht (mehr)." }), { status: 404 });
  ab.setText(T1, "Währenddessen geschrieben");
  ab.setBoard(T2, doc(3));
  await vergehe(4000, [g], [ab]);
  assert.equal(ab.lesen().fehler[T1], "entfernt");
  assert.equal(ab.lesen().ungesichert, true);
  g.fetch = echt;
  await daten.schreib(p, datei);
  const tab2 = await g.tab(a);
  await tab2.ruhe();
  assert.equal((await server()).entwurf?.text, "Währenddessen geschrieben");
  assert.equal(JSON.parse((await server(T2)).entwurf!.board!).items.length, 3);
});

test("abmelden: Nach beenden() wird nichts mehr gesendet oder gespeichert", async () => {
  const { a, g } = await beginne();
  const ab = await g.tab(a);
  await ab.ruhe();
  ab.setText(T1, "Letzter Satz");
  assert.equal(await ab.allesSichern(), true);
  g.netz = "aus";
  ab.setText(T1, "Letzter Satz, doch noch einer");
  assert.equal(await ab.allesSichern(), false, "ohne Netz: erst nachfragen");
  ab.beenden();
  assert.equal(ab.lesen().ungesichert, false);
  g.ls.clear();
  g.netz = "an";
  const n = g.anfragen.length;
  await vergehe(5 * 60_000, [g], [ab]);
  assert.equal(g.anfragen.length, n);
  assert.equal(g.ls.size, 0);
});

// ---------------------------------------------------------------------------
// Zufällige Abläufe: zwei Tabs auf einem Gerät und ein zweites Gerät, Aussetzer im Netz, voller
// Browserspeicher, Konflikte, ein Tab geht zu, bevor er gesendet hat. Jedes getippte Wort (Antwort und
// Zettel) steht am Ende noch da – außer, die Person hat es gelöscht oder sich bewusst für eine andere
// Fassung entschieden.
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

test("zufällige Abläufe mit drei Tabs auf zwei Geräten: kein Wort geht ungefragt verloren", async () => {
  const LAEUFE = Number(process.env.LENGUINI_TEST_LAEUFE ?? 150);
  const ERSTER = Number(process.env.LENGUINI_TEST_AB ?? 0);
  const entschieden = { text: 0, board: 0 };
  /** Tabs, die mit Ungesendetem geschlossen wurden */
  let geschlossen = 0;
  for (let lauf = ERSTER; lauf < ERSTER + LAEUFE; lauf++) {
    const z = zufall(1000 + lauf);
    const { a, g: g1, weiter, server } = await beginne();
    const g2 = await zweites(a, weiter);
    const geraete = [g1, g1, g2];
    const alle = [g1, g2];
    const tabs = [await g1.tab(a), await g1.tab(a), await g2.tab(a)];
    // manchmal ist der Browserspeicher knapp
    for (const g of alle) if (z() < 0.3) g.grenze = 700 + Math.floor(z() * 2500);
    /** offenes Whiteboard: eigener Stand wie in der Komponente, geladen beim Öffnen */
    const tafel: (BoardDoc | null)[] = [null, null, null];
    const gemacht = { text: new Set<string>(), board: new Set<string>() };
    const verworfen = { text: new Set<string>(), board: new Set<string>() };
    const protokoll: string[] = [];
    const worte = (s: string | undefined) => new Set((s ?? "").split(/\s+/).filter(Boolean));
    const zettel = (d: BoardDoc | string | null | undefined) =>
      worte(
        (typeof d === "string" ? (JSON.parse(d) as BoardDoc) : d)?.items
          .map((x) => (x.kind === "node" ? x.text : ""))
          .sort()
          .join(" "),
      );
    // Whiteboards je Version auf dem Server: Die Person entscheidet über die Version, die ihr gezeigt wurde
    const versionen = new Map<number, Set<string>>();
    for (const g of alle)
      g.nachPut = async () => {
        const e = (await server(T2))?.entwurf;
        if (e?.boardAt) versionen.set(e.boardAt, zettel(e.board));
      };
    const aufServer = async () => ({ text: worte((await server(T1))?.entwurf?.text), board: zettel((await server(T2))?.entwurf?.board) });
    const hier = (i: number) => ({ text: worte(tabs[i].lesen().texte[T1]), board: zettel(tabs[i].board(T2)) });
    let n = 0;
    /** geschlossener Tab (höchstens einer der beiden auf Gerät 1) */
    let zu = -1;
    const offene = () => [0, 1, 2].filter((i) => i !== zu);
    /** Liegt alles, was dieser Tab noch nicht gesendet hat, im Browser? Sonst warnt er beim Schließen */
    const imBrowser = (i: number) => {
      const offen = (tid: string) => !["gespeichert", "aktualisiert", "veraltet", undefined].includes(tabs[i].lesen().zustaende[tid]);
      const t = JSON.parse(geraete[i].ls.get(`schule:${a.code}:${tabs[i].sid}:sr-schule-text-${T1}`) ?? "{}") as { t?: string };
      return (!offen(T1) || t.t === tabs[i].lesen().texte[T1]) && (!offen(T2) || JSON.stringify(geraete[i].boardHier(tabs[i], T2)?.items ?? []) === JSON.stringify(tabs[i].board(T2).items));
    };

    const entscheide = async (i: number) => {
      for (const teil of ["text", "board"] as const) {
        const tid = teil === "text" ? T1 : T2;
        // die Frage steht bei der Aufgabe – nicht, solange das Whiteboard den Bildschirm füllt
        const k = tabs[i].lesen().konflikte[tid];
        if (!k?.[teil] || tafel[i]) continue;
        const meins = hier(i)[teil];
        // „dort“ ist, was die Person in der Frage sieht (beim Whiteboard: die Version, um die es geht)
        const dort = teil === "text" ? worte(k.text!.t) : (versionen.get(k.board!.at) ?? new Set<string>());
        const wahl = (["andere", "diese", "beide"] as const)[Math.floor(z() * 3)];
        if ((await tabs[i].loesen(tid, teil, wahl, k[teil]!.at)) !== null) continue;
        await tabs[i].ruhe();
        protokoll.push(`${i}:${teil}-${wahl}`);
        entschieden[teil]++;
        if (wahl === "beide") continue;
        const [weg, bleibt] = wahl === "andere" ? [meins, dort] : [dort, meins];
        for (const w of weg) if (!bleibt.has(w)) verworfen[teil].add(w);
      }
    };
    const schliesse = (i: number) => {
      const d = tafel[i];
      if (!d) return;
      tafel[i] = null;
      tabs[i].boardSchliessen(T2, d);
      protokoll.push(`${i}:tafel-zu`);
    };

    for (let schritt = 0; schritt < 60; schritt++) {
      const i = Math.floor(z() * 3);
      const p = z();
      if (i === zu) {
        // irgendwann scannt jemand den QR-Code noch einmal
        if (p < 0.8 || geraete[i].netz !== "an") continue;
        tabs[i] = await geraete[i].tab(a);
        zu = -1;
        protokoll.push(`${i}:wieder-auf`);
        continue;
      }
      if (z() < 0.4) tabs[i].wiederDa();
      if (p > 0.95 && i < 2 && zu < 0 && imBrowser(i)) {
        tafel[i] = null;
        if (tabs[i].lesen().ungesichert) geschlossen++;
        tabs[i].beenden();
        zu = i;
        protokoll.push(`${i}:zu`);
        continue;
      }
      if (p < 0.24) {
        const w = `w${++n}.`;
        gemacht.text.add(w);
        tabs[i].setText(T1, `${tabs[i].lesen().texte[T1]} ${w}`.trim());
        protokoll.push(`${i}:${w}`);
      } else if (p < 0.5) {
        const d = tafel[i];
        if (!d) {
          tafel[i] = structuredClone(tabs[i].boardOeffnen(T2));
          tabs[i].setBoard(T2, structuredClone(tafel[i]!)); // speichert beim Öffnen von selbst
          protokoll.push(`${i}:tafel-auf`);
        } else if (z() < 0.75) {
          const art = z();
          const w = `z${++n}`;
          const x = d.items[Math.floor(z() * d.items.length)];
          if (art < 0.15) d.view = { x: n, y: n, k: 1 };
          else if (art < 0.25 && x?.kind === "node") {
            for (const t of worte(x.text)) verworfen.board.add(t);
            d.items = d.items.filter((y) => y !== x);
            protokoll.push(`${i}:weg(${x.text})`);
          } else {
            gemacht.board.add(w);
            if (art < 0.5 && x?.kind === "node") {
              protokoll.push(`${i}:${x.text}+${w}`);
              d.items = d.items.map((y) => (y === x ? { ...x, text: `${x.text} ${w}` } : y));
            } else {
              d.items.push({ id: w, kind: "node", shape: "note", x: n, y: 0, w: 1, h: 1, fill: "yellow", text: w, size: "m" });
              protokoll.push(`${i}:${w}`);
            }
          }
          tabs[i].setBoard(T2, structuredClone(d));
        } else schliesse(i);
      } else if (p < 0.62) {
        geraete[i].netz = (["an", "an", "aus", "antwort-verloren", "500"] as const)[Math.floor(z() * 5)];
        protokoll.push(`${i}:netz-${geraete[i].netz}`);
      } else if (p < 0.79) {
        await vergehe(Math.floor(z() * 9000), alle, tabs);
        protokoll.push("warten");
      } else if (p < 0.87) {
        await tabs[i].abholen();
        protokoll.push(`${i}:abholen`);
      } else if (p < 0.94) await entscheide(i);
      else if (geraete[i].netz === "an") {
        // Seite neu geladen. Mit Ungespeichertem fragt der Browser vorher nach – gesichert ist es nur, wenn
        // es in den Browserspeicher passt und kein zweiter Tab dort Eigenes ablegt
        if (tabs[i].lesen().ungesichert && (i < 2 || g2.grenze < Infinity)) continue;
        tafel[i] = null;
        await tabs[i].ruhe();
        if (i === 2) g2.timer.clear();
        tabs[i] = await geraete[i].tab(a);
        protokoll.push(`${i}:neu-geladen`);
      }
    }
    // Ende gut: Netz da, offene Fragen beantworten, abgleichen
    for (const g of alle) g.netz = "an";
    for (let runde = 0; runde < 8; runde++) {
      for (const i of offene()) schliesse(i);
      for (const i of offene()) tabs[i].gleichSenden();
      await vergehe(70_000, alle, tabs);
      for (const i of offene()) {
        await entscheide(i);
        await tabs[i].abholen();
        await tabs[i].ruhe();
      }
    }
    const ende = await aufServer();
    const info = `Lauf ${lauf}: ${protokoll.join(" ")}`;
    for (const i of offene()) {
      assert.equal(tabs[i].lesen().ungesichert, false, `Tab ${i} ungesichert – ${info}`);
      assert.deepEqual(hier(i), ende, `Tab ${i} zeigt einen anderen Stand als der Server – ${info}`);
    }
    for (const teil of ["text", "board"] as const) {
      const verloren = [...gemacht[teil]].filter((w) => !ende[teil].has(w) && !verworfen[teil].has(w));
      assert.deepEqual(verloren, [], `ungefragt verloren: ${verloren.join(", ")} – ${info}`);
    }
    await auftraege.loeschen(lk, a.id);
  }
  assert.ok(entschieden.text > LAEUFE / 5 && entschieden.board > LAEUFE / 5, `zu wenige Konflikte: ${JSON.stringify(entschieden)} in ${LAEUFE} Läufen`);
  if (LAEUFE >= 100) assert.ok(geschlossen > LAEUFE / 10, `${geschlossen} Tabs mit Ungesendetem geschlossen`);
  if (process.env.LENGUINI_TEST_LAEUFE) console.log(`${LAEUFE} Läufe, Konflikte entschieden: ${JSON.stringify(entschieden)}, mit Ungesendetem geschlossen: ${geschlossen}`);
});

test("eine Person, ein Gerät, zwei Tabs, wackliges WLAN: Wer immer an dem weiterarbeitet, was da steht, wird (fast) nie gefragt", async () => {
  const LAEUFE = Number(process.env.LENGUINI_TEST_LAEUFE ?? 150) / 5;
  const ERSTER = Number(process.env.LENGUINI_TEST_AB ?? 0);
  for (const was of ["text", "board"] as const) {
    const gefragt: string[] = [];
    for (let lauf = ERSTER; lauf < ERSTER + LAEUFE; lauf++) {
      const z = zufall(77 + lauf);
      const { a, g, server } = await beginne();
      const tabs = [await g.tab(a), await g.tab(a)];
      let vorn = 0;
      let n = 0;
      const protokoll: string[] = [];
      for (let schritt = 0; schritt < 40; schritt++) {
        const x = z();
        const ab = tabs[vorn];
        if (x < 0.55) {
          // weiterschreiben, wie es dasteht
          const w = `w${++n}.`;
          if (was === "text") {
            const worte = ab.lesen().texte[T1].split(" ").filter(Boolean);
            worte.splice(z() < 0.3 ? Math.floor(z() * worte.length) : worte.length, 0, w);
            ab.setText(T1, worte.join(" "));
          } else {
            const d = structuredClone(ab.boardOeffnen(T2));
            d.items.push({ id: w, kind: "node", shape: "note", x: n, y: 0, w: 1, h: 1, fill: "yellow", text: w, size: "m" });
            ab.setBoard(T2, structuredClone(d));
            await vergehe(z() < 0.5 ? Math.floor(z() * 4000) : 0, [g], tabs);
            ab.boardSchliessen(T2, d);
          }
          protokoll.push(`${vorn}:${w}`);
          await vergehe(Math.floor(z() * 2500), [g], tabs);
        } else if (x < 0.75) {
          ab.gleichSenden(); // verdeckt
          vorn = 1 - vorn;
          tabs[vorn].wiederDa(); // sichtbar
          void tabs[vorn].abholen();
          protokoll.push(`Tab ${vorn}`);
          await vergehe(300 + Math.floor(z() * 2000), [g], tabs);
        } else if (x < 0.9) {
          g.netz = (["an", "an", "aus", "antwort-verloren", "500"] as const)[Math.floor(z() * 5)];
          g.langsam = z() < 0.3 ? Math.floor(z() * 6000) : 0;
          if (g.netz === "an") for (const t of z() < 0.5 ? tabs : [...tabs].reverse()) t.gleichSenden(); // „online“
          protokoll.push(`${g.netz}/${g.langsam}`);
          await vergehe(Math.floor(z() * 3000), [g], tabs);
        } else {
          protokoll.push("warten");
          await vergehe(Math.floor(z() * 60_000), [g], tabs);
          void tabs[vorn].abholen();
          await vergehe(100, [g], tabs);
        }
        if (tabs.some((t) => t.lesen().konflikte[was === "text" ? T1 : T2])) {
          gefragt.push(`Lauf ${lauf}: ${protokoll.join(" ")}`);
          break;
        }
      }
      if (gefragt.at(-1)?.startsWith(`Lauf ${lauf}:`)) continue;
      g.netz = "an";
      g.langsam = 0;
      for (const t of tabs) t.gleichSenden();
      await vergehe(70_000, [g], tabs);
      const e = (await server(was === "text" ? T1 : T2))?.entwurf;
      const da = was === "text" ? (e?.text ?? "").split(" ") : ((JSON.parse(e?.board ?? '{"items":[]}') as BoardDoc).items.map((i) => i.id));
      assert.deepEqual(new Set(da.filter(Boolean)), new Set(Array.from({ length: n }, (_, i) => `w${i + 1}.`)), `${was} – Lauf ${lauf}: ${protokoll.join(" ")}`);
    }
    // Es bleibt der Extremfall: in einer Sekunde hin und her, während jede Antwort mehrere Sekunden braucht
    assert.ok(gefragt.length <= Math.max(1, LAEUFE * 0.03), `${was}: ${gefragt.length} von ${LAEUFE}\n${gefragt.join("\n")}`);
  }
});
