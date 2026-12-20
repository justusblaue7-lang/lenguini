/** Vorgeschichte einer Fassung (lib/schule/verlauf.ts): Wann gibt es etwas zu fragen, wann geht es nur weiter? */
import { test } from "node:test";
import assert from "node:assert/strict";
import { sauber } from "../../lib/schule/pruefen";
import { boardSumme, elemente, fortgesetzt, mitVorgaenger, tabKennung, textNormal, textSumme, vergleiche, verlaufMit, vorgaenger, vorgaengerAus, type Verlauf } from "../../lib/schule/verlauf";

test("Das iPad aus der Schule bleibt in der Vorgeschichte, auch nach einem langen Abend zu Hause", () => {
  let v: Verlauf = verlaufMit(undefined, ["ipad01", "hA", 10]);
  for (let i = 0; i < 500; i++) v = verlaufMit(v, ["laptop", `h${i}`, 100 + i]);
  assert.ok(fortgesetzt(v, "hA", 5));
  assert.equal(v.length, 3, "je Tab nur die letzten zwei");
  assert.deepEqual(v.at(-1), ["laptop", "h499", 599]);
  // auch die Zahl der Tabs ist begrenzt, die ältesten fallen weg
  for (let i = 0; i < 40; i++) v = verlaufMit(v, [`tab${i}xx`, "h", 1000 + i]);
  assert.equal(new Set(v.map((x) => x[0])).size, 12);
  assert.ok(!fortgesetzt(v, "hA", 5));
  assert.ok(JSON.stringify(v).length < 1200);
});

test("fortgesetzt heißt: Das Gerät hat seit dem Stand, den es kennt, nichts Eigenes dazu", () => {
  const verlauf: Verlauf = [["ipad01", "hA", 10], ["laptop", "hB", 20]];
  const da = { h: "hB", at: 20, verlauf };
  // nur die Antwort kam nicht an, oder nach einer Änderung steht wieder genau da, was in Version 10 stand
  assert.equal(vergleiche(da, { h: "hA", basis: 5, aus: [] }), "fortgesetzt");
  assert.equal(vergleiche(da, { h: "hA", basis: 10, aus: [] }), "fortgesetzt");
  // Das Gerät kannte schon Version 15 und will bewusst zu Version 10 zurück: zwei Fassungen
  assert.equal(vergleiche(da, { h: "hA", basis: 15, aus: [] }), "andere");
  assert.equal(vergleiche(da, { h: "hC", basis: 5, aus: [] }), "andere");
  // kennt den neuesten Stand, sagt gar nichts dazu oder führt ihn weiter, ohne seine Version zu kennen
  assert.equal(vergleiche(da, { h: "hC", basis: 20, aus: [] }), "gilt");
  assert.equal(vergleiche(da, { h: "hC", basis: undefined, aus: [] }), "gilt");
  assert.equal(vergleiche(da, { h: "hC", basis: 5, aus: [["ipad01", "hB"]] }), "gilt");
  assert.equal(vergleiche(da, { h: "hC", basis: 5, aus: [["ipad01", "hA"]] }), "andere");
});

test("Vorgänger kommen mit der neuen Version dazu – außer, sie lagen schon hier", () => {
  const v = verlaufMit([["tab-A-1", "h1", 10]], ["tab-A-1", "h2", 20], [["tab-A-1", "h1"], ["tab-B-1", "h1"]]);
  assert.deepEqual(v, [["tab-A-1", "h1", 10], ["tab-B-1", "h1", 19], ["tab-A-1", "h2", 20]]);
  // Tab B holt h1 nach, während hier schon Version 30 liegt. Wer Version 20 kannte, will bewusst zurück
  const da = { h: "h3", at: 30, verlauf: verlaufMit(v, ["tab-A-1", "h3", 30]) };
  assert.equal(vergleiche(da, { h: "h1", basis: 12, aus: [] }), "fortgesetzt");
  assert.equal(vergleiche(da, { h: "h1", basis: 20, aus: [] }), "andere");
});

test("Uralte Vorgänger verdrängen nicht, was ein Tab zuletzt gespeichert hat", () => {
  // Tab B hatte kein Netz und führt alles weiter, was Tab A je geschrieben hat; A holt sein Letztes (h5) noch nach
  const alte = ["h1", "h2", "h3", "h4", "h5"].map((h): [string, string] => ["tab-A-1", h]);
  const v = verlaufMit([["tab-A-1", "h4", 40], ["tab-A-1", "h5", 50]], ["tab-B-1", "h6", 60], alte);
  assert.deepEqual(v, [["tab-A-1", "h4", 40], ["tab-A-1", "h5", 50], ["tab-B-1", "h6", 60]]);
  // Nur h4 kam je an: h5 ist neuer und kommt dazu, h1 bis h3 nicht
  const w = verlaufMit([["tab-A-1", "h4", 40]], ["tab-B-1", "h6", 60], alte);
  assert.deepEqual(w, [["tab-A-1", "h4", 40], ["tab-A-1", "h5", 59], ["tab-B-1", "h6", 60]]);
});

test("Vorgänger: höchstens 40, ohne Doppelte; Unsinn aus Anfragen fällt weg", () => {
  let x: string[] = [];
  for (let i = 0; i < 60; i++) x = mitVorgaenger(x, "tab-A-1", `h${i}`);
  x = mitVorgaenger(x, "tab-A-1", "h30");
  assert.equal(x.length, 40);
  assert.equal(x.at(-1), vorgaenger("tab-A-1", "h30"));
  assert.equal(x.filter((y) => y.endsWith(":h30")).length, 1);
  assert.equal(vorgaengerAus(x).length, 40);
  assert.deepEqual(vorgaengerAus(["tab-A-1:h1", "kurz:h1", "tab-A-1:", "tab-A-1:H!", 5, null, { a: 1 }]), [["tab-A-1", "h1"]]);
  for (const v of [undefined, null, "tab-A-1:h1", {}]) assert.deepEqual(vorgaengerAus(v), []);
  assert.equal(tabKennung("AbC_12-3"), "AbC_12-3");
  for (const v of ["kurz", "x".repeat(25), "mit leer", 5, undefined]) assert.equal(tabKennung(v), undefined);
});

test("Browser und Server rechnen dieselbe Prüfsumme", () => {
  const roh = "  Cafe\u0301\u000B mit Tab\tund\r\nZeilen\n\n\n\n\n\u0000Ende \u2028 ";
  const gespeichert = sauber(roh, 1000, "Text", { zeilen: true, leer: true });
  assert.equal(gespeichert, textNormal(roh));
  assert.equal(textSumme(roh), textSumme(gespeichert));
  assert.equal(textNormal(gespeichert), gespeichert);
  const items = [{ id: "a", text: "ä" }, { id: "b" }];
  assert.equal(boardSumme(items), boardSumme(elemente(JSON.stringify({ v: 1, items, view: { x: 1 } }))));
  for (const s of [null, undefined, "", "kein JSON", "null", "{}", '{"items":5}']) assert.deepEqual(elemente(s), []);
});
