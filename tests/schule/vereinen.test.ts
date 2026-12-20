/** „Beide zusammen“: zwei Fassungen einer Antwort bzw. eines Whiteboards vereinen (lib/schule/vereinen.ts) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { texteVereinen, whiteboardsVereinen } from "../../lib/schule/vereinen";
import { contentBox, makeEdge, makeNode, type BoardItem, type BoardNode, type BoardStroke } from "../../components/situation-rooms/whiteboard/model";

test("Texte: Gemeinsames einmal, Eigenes von beiden an seiner Stelle", () => {
  assert.equal(texteVereinen("Anfang. Handy.", "Anfang. Laptop."), "Anfang. Handy. Laptop.");
  assert.equal(texteVereinen("Anfang. Mitte. Ende.", "Anfang. Ende. Nachtrag!"), "Anfang. Mitte. Ende. Nachtrag!");
  assert.equal(texteVereinen("", "Nur dort."), "Nur dort.");
  assert.equal(texteVereinen("Nur hier.", ""), "Nur hier.");
  assert.equal(texteVereinen("Gleich.\n\nUnd noch etwas", "Gleich.\n\nUnd noch etwas"), "Gleich.\n\nUnd noch etwas");
  // Absätze bleiben Absätze
  assert.equal(texteVereinen("Dear Mayor,\n\nthe park is small.\n\nYours, Mia", "Dear Mayor,\n\nwe need trees.\n\nYours, Mia"), "Dear Mayor,\n\nthe park is small.\n\nwe need trees.\n\nYours, Mia");
  // ohne Satzzeichen: lieber doppelt als verloren
  assert.equal(texteVereinen("ich mag den park", "ich mag den see"), "ich mag den park ich mag den see");
  assert.equal(texteVereinen("¿Dónde está el parque? Aquí.", "¿Dónde está el parque? Allí."), "¿Dónde está el parque? Aquí. Allí.");
});

test("Texte: kein Satz geht verloren (zufällig), auch sehr lange Texte", () => {
  let saat = 7;
  const z = () => (saat = (saat * 16807) % 2147483647) / 2147483647;
  for (let lauf = 0; lauf < 300; lauf++) {
    const basis = Array.from({ length: Math.floor(z() * 12) }, (_, i) => `Satz ${i}${z() < 0.2 ? "!\n" : "."}`);
    const fassung = (wer: string) => {
      const s = basis.filter(() => z() > 0.15);
      for (let i = 0; i < 4; i++) if (z() < 0.6) s.splice(Math.floor(z() * (s.length + 1)), 0, `${wer} ${i}.`);
      return s;
    };
    const [a, b] = [fassung("hier"), fassung("dort")];
    const t = texteVereinen(a.join(" "), b.join(" "));
    for (const x of [...a, ...b]) assert.ok(t.includes(x.trim()), `„${x.trim()}“ fehlt in „${t}“`);
    for (const x of a) if (b.includes(x)) assert.ok(t.split(x.trim()).length <= 3, `„${x.trim()}“ zu oft in „${t}“`);
  }
  const lang = (w: string) => `${w}.`.repeat(6000);
  const t0 = performance.now();
  const t = texteVereinen(lang("a"), lang("b"));
  assert.ok(t.includes("a.a.") && t.includes("b.b."));
  assert.ok(performance.now() - t0 < 1500);
});

const note = (id: string, x: number, text = id): BoardNode => makeNode("note", x, 0, { id, text });

test("Whiteboards mit gemeinsamem Anfang: alles bleibt an seinem Platz", () => {
  const strich: BoardStroke = { id: "s1", kind: "stroke", pts: [0, 0, 10, 10], color: "ink", width: 4 } as BoardStroke;
  const hier: BoardItem[] = [note("a", 0), note("b", 300), note("hier", 600)];
  const dort: BoardItem[] = [note("a", 0), { ...note("b", 900) }, note("dort", 1200), makeEdge("a", "dort", { id: "e1", label: "weil" }), strich];
  const v = whiteboardsVereinen(hier, dort);
  assert.deepEqual(v.map((i) => i.id).sort(), ["a", "b", "dort", "e1", "hier", "s1"]);
  assert.deepEqual(v.find((i) => i.id === "b"), hier[1], "verschoben: Es gilt der Platz auf diesem Gerät");
  assert.deepEqual(v.find((i) => i.id === "s1"), strich);
  // was hier gelöscht wurde, kommt zurück – mitsamt dem Verbinder
  const e = v.find((i) => i.id === "e1")!;
  assert.ok(e.kind === "edge" && v.some((i) => i.id === e.from) && v.some((i) => i.id === e.to));
});

test("Whiteboards: derselbe Zettel, zweimal beschriftet", () => {
  const leer = whiteboardsVereinen([note("a", 0, "")], [note("a", 0, "Trams")]);
  assert.deepEqual(leer.map((i) => (i as BoardNode).text), ["Trams"], "leer + beschriftet = beschriftet");
  const beide = whiteboardsVereinen([note("a", 0, "Trams")], [note("a", 50, "Buses")]) as BoardNode[];
  assert.deepEqual(beide.map((i) => i.text), ["Trams", "Buses"]);
  assert.notEqual(beide[0].id, beide[1].id);
  assert.ok(beide[1].x >= beide[0].x + beide[0].w, "daneben, nicht darüber");
  const kante = whiteboardsVereinen([note("a", 0), note("b", 1), makeEdge("a", "b", { id: "e", label: "Schwester" })], [note("a", 0), note("b", 1), makeEdge("a", "b", { id: "e", label: "Cousine" })]);
  assert.equal((kante[2] as { label?: string }).label, "Schwester / Cousine");
});

test("Whiteboards ohne Gemeinsames: das andere steht rechts daneben", () => {
  const strich: BoardStroke = { id: "s1", kind: "stroke", pts: [-500, 0, -400, 80], color: "ink", width: 4 } as BoardStroke;
  const hier = [note("a", 0), note("b", 300)];
  const dort = [note("x", 0), strich, makeEdge("x", "x", { id: "e" })];
  const v = whiteboardsVereinen(hier, dort);
  assert.equal(v.length, 5);
  const a = contentBox({ v: 1, items: hier })!;
  const b = contentBox({ v: 1, items: v.slice(2) })!;
  assert.ok(b.x >= a.x + a.w + 100, "überdeckt sich nicht");
  assert.equal(Math.round(b.y), Math.round(a.y));
  assert.deepEqual(whiteboardsVereinen([], dort), dort);
  assert.deepEqual(whiteboardsVereinen(hier, []), hier);
});
