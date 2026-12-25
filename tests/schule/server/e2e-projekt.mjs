#!/usr/bin/env node
/**
 * Ende-zu-Ende im Browser: der Projektmodus. „Aufgabe beginnen“ führt ohne Umweg in die
 * ablenkungsfreie Arbeit – links die Werkzeuge (vorgewählt das Bearbeitungsmedium: Stadtparlament,
 * Whiteboard), rechts Aufgabe, Schreiben, Sprechen und „Mein Ergebnis“. Das Ergebnis zeigt am Ende
 * alles zusammen, dort wird abgegeben. Auf dem Handy wechselt man zwischen beiden Hälften.
 */
import assert from "node:assert/strict";
import { BASIS, ablauf, auftragAnlegen, beitreten, bild, geraet, lehrkraftAnmelden, linkZu, notiz, pw, schritt, tippe, warteBis } from "./e2e-hilfe.mjs";

await lehrkraftAnmelden();
const a = await auftragAnlegen({
  titel: "Lengione – Unit 7",
  klasse: "10a",
  raum: "frieden",
  sprache: "en",
  aufgaben: [
    { id: "aufgsitze", objekt: "karte", operator: "wiedergeben", titel: "", auftrag: "Restate how the seats in the city council are distributed.", tipp: "", bearbeitung: "modell", woerter: 0, hilfe: null },
    { id: "aufgpro", objekt: "karte", operator: "eroertern", titel: "", auftrag: "Weigh up the pros and cons of the manifesto in a mind map.", tipp: "", bearbeitung: "whiteboard", woerter: 0, hilfe: null },
  ],
  whiteboard: { an: true, vorlage: "leer", thema: "" },
  modell: { an: true, szenario: "normal" },
  aufbewahrung: 30,
});
const ich = (g) => g.ctx.request.get(`${BASIS}/api/schule/a/${a.code}/ich`).then((r) => r.json()).then((d) => d.ich);
const brett = (g) => g.ctx.request.get(`${BASIS}/api/schule/a/${a.code}/aufgabe/aufgpro`).then((r) => r.json()).then((d) => JSON.parse(d.board ?? '{"items":[]}').items.map((i) => i.text).filter(Boolean));
const ende = (p) => p.getByRole("button", { name: /^Leave( project mode)?$/ });

await ablauf("p", async () => {
  // ── Laptop: Stadtparlament neben dem Ergebnis, Abgabe aus dem Projektmodus ───────────────────
  const g = await geraet("Laptop", { viewport: { width: 1440, height: 900 } });
  const { p } = g;
  await beitreten(p, linkZu(a), "Noah");
  const zeile = p.getByRole("listitem").filter({ hasText: "Restate how the seats" });
  await zeile.getByText("restate", { exact: true }).waitFor();
  await zeile.getByText("Bearbeitung: Stadtparlament").waitFor();
  await bild(p, "p1-uebersicht");
  await p.getByRole("button", { name: "Aufgabe 1 beginnen" }).click();
  await ende(p).waitFor({ timeout: 90000 });
  const parl = p.getByRole("region", { name: "Lengione city council" });
  await parl.getByText("Majority: 51 of 100 votes").waitFor();
  assert.equal(await p.getByRole("button", { name: "Close the city council" }).count(), 0, "eingebettet: kein Schließen");
  const erg = p.getByRole("region", { name: "Task and result" });
  await erg.getByText("Restate how the seats in the city council are distributed.").waitFor();
  await erg.getByText("Recordings stay on this device and are not sent to your teacher.").waitFor();
  await erg.getByRole("textbox", { name: "Your result" }).fill("The Leopard Party has 42 seats, the Lion Party 37 and the Lenguini Party 21.");
  await erg.getByText("Saved", { exact: true }).waitFor();
  // das Stadtparlament lässt sich gleichzeitig bedienen
  await tippe(parl.getByRole("tab", { name: "Constituencies" }));
  await parl.getByRole("tab", { name: "Constituencies", selected: true }).waitFor();
  await bild(p, "p2-stadtparlament");
  schritt("Laptop: Stadtparlament links und bedienbar, Schreiben rechts");

  // ── Werkzeuge frei wählen: Whiteboard und Recall zur selben Aufgabe ──────────────────────────
  const werkzeuge = p.getByRole("toolbar", { name: "Tools" });
  assert.deepEqual((await werkzeuge.getByRole("button").allInnerTexts()).map((x) => x.split("\n")[0].trim()), ["Room", "City council", "Whiteboard", "Recall"], "ohne Material kein Bücherregal");
  await tippe(werkzeuge.getByRole("button", { name: /^Whiteboard/ }));
  await p.getByRole("region", { name: /^Whiteboard – / }).waitFor();
  await notiz(p, "42 · 37 · 21", 760, 720);
  await p.keyboard.press("Escape");
  await tippe(werkzeuge.getByRole("button", { name: /^Recall/ }));
  await p.getByRole("region", { name: "Recall" }).waitFor();
  await tippe(werkzeuge.getByRole("button", { name: /^City council/ }));
  await parl.getByRole("tab", { name: "Agenda" }).waitFor();
  const haken = (name) => erg.getByRole("checkbox", { name });
  for (const n of ["Text", "Recordings", "Whiteboard", "City council", "Recall"]) assert.ok(await haken(n).isChecked(), `${n} ist im Ergebnis`);
  await haken("Recall").uncheck();
  await bild(p, "p3-mein-ergebnis");
  schritt("Laptop: Whiteboard und Recall zur selben Aufgabe – was benutzt wurde, steht in „Mein Ergebnis“, abwählbar");

  // ── Ergebnis als Ganzes, dort abgeben ─────────────────────────────────────────────────────────
  await tippe(erg.getByRole("button", { name: "View and submit your result" }));
  const blatt = p.getByRole("region", { name: "Your result" });
  await blatt.getByText("The Leopard Party has 42 seats", { exact: false }).waitFor();
  assert.deepEqual(await blatt.locator("h3").allInnerTexts(), ["TEXT", "RECORDINGS", "WHITEBOARD", "CITY COUNCIL"]);
  await blatt.getByRole("img", { name: "Your whiteboard" }).waitFor();
  await blatt.getByText("When you submit, your teacher also gets a short summary of what you did in the model.").waitFor();
  await bild(p, "p4-ergebnis");
  await tippe(blatt.getByRole("button", { name: "Submit" }));
  await blatt.getByText("Submitted. Your teacher can now see your work.").waitFor();
  await warteBis(async () => (await ich(g))?.aufgaben?.aufgsitze?.status === "submitted", "abgegeben auf dem Server");
  const ab = (await ich(g)).aufgaben.aufgsitze.abgabe;
  assert.match(ab.text, /42 seats/);
  assert.equal(ab.bild, true, "Whiteboard war angehakt: das Bild geht mit");
  // ohne Beschluss gibt es noch nichts zusammenzufassen
  assert.equal(ab.modell, null);
  // Escape schließt das Ergebnis, beendet aber den Projektmodus nicht
  await p.keyboard.press("Escape");
  await blatt.waitFor({ state: "detached" });
  await p.keyboard.press("Escape");
  assert.equal(await ende(p).count(), 1, "Escape lässt den Projektmodus offen");
  await tippe(ende(p));
  await ende(p).waitFor({ state: "detached" });
  schritt("Laptop: Das Ergebnis zeigt Text, Aufnahmen, Whiteboard und Stadtparlament zusammen – abgegeben samt Whiteboard-Bild");

  // ── Laptop: Whiteboard im Splitview, gespeichert beim Verlassen ───────────────────────────────
  await p.goBack();
  await p.getByRole("button", { name: "Aufgabe 2 beginnen" }).click();
  await ende(p).waitFor({ timeout: 90000 });
  await p.getByRole("region", { name: /^Whiteboard – / }).waitFor();
  assert.equal(await p.getByRole("button", { name: "Done" }).count(), 0, "eingebettet: kein „Fertig“");
  await notiz(p, "fair for everyone", 760, 720);
  await p.keyboard.press("Escape");
  await erg.getByRole("textbox", { name: "Your result" }).fill("Pro: fair. Contra: expensive.");
  await bild(p, "p3-whiteboard");
  await tippe(ende(p));
  await warteBis(async () => (await brett(g)).includes("fair for everyone"), "Zettel vom Whiteboard auf dem Server");
  schritt("Laptop: Whiteboard links, Schreiben rechts – der Zettel liegt nach dem Verlassen auf dem Server");
  await g.ctx.close();

  // ── Handy: zwischen Medium und Ergebnis wechseln ──────────────────────────────────────────────
  const h = await geraet("Handy", { ...pw.devices["iPhone 13"], locale: "de-DE" });
  await beitreten(h.p, linkZu(a), "Zoe");
  await h.p.getByRole("button", { name: "Aufgabe 1 beginnen" }).click();
  await ende(h.p).waitFor({ timeout: 90000 });
  await h.p.getByRole("region", { name: "Lengione city council" }).getByRole("tab", { name: "Agenda" }).waitFor();
  await bild(h.p, "p4-handy-medium");
  await tippe(h.p.getByRole("tab", { name: "Task and result" }));
  await h.p.getByRole("textbox", { name: "Your result" }).fill("Lenguini has 21 seats.");
  await h.p.getByText("Saved", { exact: true }).waitFor();
  await bild(h.p, "p5-handy-ergebnis");
  await tippe(h.p.getByRole("tab", { name: "City council" }));
  await h.p.getByRole("region", { name: "Lengione city council" }).getByRole("tab", { name: "Agenda" }).waitFor();
  await h.ctx.close();
  schritt("Handy: Stadtparlament und Ergebnis im Wechsel, gespeichert");
});
