#!/usr/bin/env node
/**
 * Ende-zu-Ende im Browser: alle sechs Räume mit allen Werkzeugen, auf Laptop und Handy. Wer aus einer
 * Aufgabe heraus ans Whiteboard, ans Bücherregal, ans Modell, zu Lenguini oder zu Recall geht, steht
 * danach wieder bei genau dieser Aufgabe. „Aufgabe beginnen“ in der Übersicht führt gleich in den
 * Projektmodus dieser Aufgabe (Medium links, Ergebnis rechts). Dazu derselbe Auftrag ohne 3D-Raum:
 * gewollt (Link in der Übersicht) und weil der Browser kein WebGL hat.
 *
 *   LENGUINI_E2E_RAEUME=job,studio   nur diese Räume
 */
import assert from "node:assert/strict";
import { ablauf, auftragAnlegen, beitreten, betreten, bild, geraet, gespeichert, lehrkraftAnmelden, linkZu, liste, menue, notiz, pdfHochladen, pw, schritt, sichtbar, tippe, warteBis } from "./e2e-hilfe.mjs";
import { textPdf } from "./proben.mjs";

/** Gegenstand mit den Aufgaben, das Modell des Raums und wie es zugeht */
const RAEUME = {
  job: { objekt: "stellen", modell: "Open the Career Compass", zu: (p) => p.getByRole("button", { name: "Back to the room" }) },
  frieden: { objekt: "karte", modell: "Open the city council", zu: (p) => p.getByRole("button", { name: "Close the city council" }) },
  zukunft: { objekt: "labor", modell: "Go to the city model", zu: (p) => p.getByRole("button", { name: "Back to task 2" }) },
  bestseller: { objekt: "brief", modell: "Go to Legerio Publishing", zu: (p) => p.getByRole("complementary", { name: "Legerio Books & Publishing" }).getByRole("button", { name: "Close" }) },
  studio: { objekt: "kamera", modell: "Open the film set", zu: (p) => p.getByRole("complementary", { name: "Film set" }).getByRole("button", { name: "Close" }) },
  business: { objekt: "prototypen", modell: "Go to the workbench", zu: (p) => p.getByRole("button", { name: "Close the workbench" }) },
};
const nur = process.env.LENGUINI_E2E_RAEUME?.split(",");
const raeume = Object.keys(RAEUME).filter((r) => !nur || nur.includes(r));
const nummer = (raum) => Object.keys(RAEUME).indexOf(raum) + 1;

await lehrkraftAnmelden();
const auftraege = {};
for (const raum of raeume) {
  const a = await auftragAnlegen({
    titel: `Tools – ${raum}`,
    klasse: "9b",
    raum,
    sprache: "en",
    aufgaben: ["Read the text", "Use everything", "Reflect"].map((titel, i) => ({ id: `aufg${raum}${i + 1}`, objekt: RAEUME[raum].objekt, titel, auftrag: `${titel}: write three sentences and explain your choice.`, tipp: i === 1 ? "Start with the text on the bookshelf." : "", bearbeitung: "text", woerter: 30, hilfe: null })),
    whiteboard: { an: true, vorlage: "leer", thema: "" },
    modell: { an: true, szenario: "normal" },
    aufbewahrung: 30,
  });
  await pdfHochladen(a.id, "A short text.pdf", textPdf([["A short text", "Every morning Amira walks to the old harbour.", "She counts the boats and writes down one new word."]]));
  auftraege[raum] = a;
}

/** Wirklich bei Aufgabe 2: Ihre Karte liegt offen da (nichts darüber) und ist nach oben gerückt */
const beiAufgabe2 = (p, raum) =>
  p.evaluate((id) => {
    const feld = document.getElementById(`antwort-${id}`);
    const karte = feld?.closest("li");
    const titel = karte?.querySelector("p.font-semibold.leading-snug");
    const rahmen = karte?.closest("[data-rolle]");
    if (!titel || !rahmen) return false;
    const t = titel.getBoundingClientRect();
    const r = rahmen.getBoundingClientRect();
    const oben = document.elementFromPoint(t.left + 6, t.top + t.height / 2);
    return t.top >= r.top && t.top < r.top + 120 && !!oben && karte.contains(oben) && document.querySelector("[role=dialog]").scrollTop === 0;
  }, `aufg${raum}2`);
/**
 * „Aufgabe beginnen“ in der Übersicht führt gleich in den Projektmodus von Aufgabe 2 – mit der Antwort,
 * die schon auf dem Server liegt. „Projektmodus beenden“ führt zur Liste der Aufgaben.
 */
const ausDerUebersicht = async (p, raum, antwort) => {
  await p.getByRole("button", { name: "Aufgabe 2 beginnen" }).click();
  const ende = p.getByRole("button", { name: /^Leave( project mode)?$/ });
  await ende.waitFor({ timeout: 90000 });
  // Handy: erst das Medium, Aufgabe und Ergebnis im zweiten Reiter
  const reiter = p.getByRole("tab", { name: "Task and result" });
  if (await reiter.isVisible()) await tippe(reiter);
  const erg = p.getByRole("region", { name: "Task and result" });
  await erg.getByText("Use everything: write three sentences").waitFor({ state: "attached" });
  await warteBis(async () => (await erg.getByRole("textbox", { name: "Your result" }).inputValue()) === antwort, `Projektmodus von Aufgabe 2 mit der Antwort (${raum})`);
  // ablenkungsfrei: über dem Raum liegt der Projektmodus – oben links steht nicht mehr das Raum-Menü, sondern seine Kopfzeile
  assert.ok(await p.evaluate(() => !!document.elementFromPoint(20, 20)?.closest("header")), "Kopfzeile des Projektmodus oben");
  await bild(p, `w-${raum}-projektmodus-${p.viewportSize()?.width ?? 0}`);
  await tippe(ende);
  await ende.waitFor({ state: "detached" });
};
const zurueck = (p, raum, wovon) => warteBis(() => beiAufgabe2(p, raum), `nach „${wovon}“ zurück bei Aufgabe 2 (${raum})`);
const karte = (p, raum) => p.locator("li", { has: p.locator(`#antwort-aufg${raum}2`) });
/** Knopf in der Kopfzeile (je nach Breite nur mit Symbol) */
const kopf = (p, titel) => p.locator(`button[title="${titel}"]`);
const regal = (p) => p.getByRole("complementary", { name: "Bookshelf" });
const lesen = async (p) => {
  await tippe(regal(p).getByRole("button", { name: "Read", exact: true }));
  const leser = p.getByRole("dialog", { name: "A short text" });
  await leser.getByText("Every morning Amira walks").waitFor({ state: "attached" });
  // der Text ist nicht nur da, sondern auch zu sehen
  await warteBis(() => leser.locator("canvas").first().evaluate((c) => c.width > 0 && c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 0 && v < 120)), "die Seite ist gezeichnet");
  return leser;
};

await ablauf("w", async () => {
  // ── Laptop ─────────────────────────────────────────────────────────────────────────────────
  for (const raum of raeume) {
    const { modell, zu } = RAEUME[raum];
    const g = await geraet(`Laptop ${raum}`);
    const { p } = g;
    const b = (n) => `w${nummer(raum)}-${raum}-${n}`;
    await beitreten(p, linkZu(auftraege[raum]), "Ali");
    await betreten(p);
    await p.waitForTimeout(1500);
    await bild(p, b("1-raum"));
    await liste(p);
    await tippe(p.getByRole("button", { name: "Go to the task" }).nth(1));
    await zurueck(p, raum, "Go to the task");
    await p.waitForTimeout(1800);
    await bild(p, b("2-aufgabe"));
    // von selbst geht nichts über der Aufgabe auf (Werkbank)
    assert.ok(await beiAufgabe2(p, raum), "die Aufgabe bleibt vorne");

    await tippe(karte(p, raum).getByRole("button", { name: "Texts on the bookshelf" }));
    const leser = await lesen(p);
    await bild(p, b("3-text"));
    await tippe(leser.getByRole("button", { name: "Done" }));
    await tippe(regal(p).getByRole("button", { name: "Close" }));
    await zurueck(p, raum, "Bücherregal");

    await tippe(karte(p, raum).getByRole("button", { name: "Work on the whiteboard" }));
    await p.getByRole("button", { name: "Done" }).waitFor();
    await p.getByRole("region", { name: "Task" }).getByText("Use everything").first().waitFor();
    await tippe(p.getByRole("button", { name: "Done" }));
    await zurueck(p, raum, "Whiteboard");

    await tippe(karte(p, raum).getByRole("button", { name: modell }));
    await zu(p).first().waitFor();
    await p.waitForTimeout(2200);
    await bild(p, b("4-modell"));
    if (raum === "studio") {
      // Filmset → Sucher → zurück ins Filmset
      await tippe(p.getByRole("complementary", { name: "Film set" }).getByRole("button", { name: /viewfinder/i }));
      await tippe(p.getByRole("button", { name: "Back to the stage" }));
    }
    await tippe(zu(p));
    await zurueck(p, raum, modell);

    // aus der Kopfzeile: Whiteboard der Aufgabe, vor der man steht; Recall (mit Escape zu); Lenguini
    await tippe(kopf(p, "Open the whiteboard"));
    await p.getByRole("region", { name: "Task" }).getByText("Use everything").first().waitFor();
    await tippe(p.getByRole("button", { name: "Done" }));
    await zurueck(p, raum, "Whiteboard in der Kopfzeile");
    await tippe(kopf(p, "Recall"));
    await warteBis(async () => !(await beiAufgabe2(p, raum)), "Recall offen");
    await p.keyboard.press("Escape");
    await zurueck(p, raum, "Recall");
    await tippe(p.getByRole("button", { name: "Ask Lenguini" }));
    const tutor = p.getByRole("complementary", { name: "Lenguini, your tutor" });
    await tippe(tutor.getByRole("button", { name: "Close" }));
    await zurueck(p, raum, "Lenguini");

    await p.locator(`#antwort-aufg${raum}2`).fill("I read the text, I used the whiteboard and I tried the model. It was fun.");
    await gespeichert(p);
    await tippe(karte(p, raum).getByRole("button", { name: "Submit" }));
    await p.getByText("Submitted. Your teacher can now see your work.").waitFor();
    await bild(p, b("5-abgegeben"));
    // wer selbst weitergeht, bleibt, wo er ist
    await tippe(kopf(p, "Bookshelf: texts for this room"));
    await regal(p).waitFor();
    await tippe(p.getByRole("tab", { name: "Explore" }));
    await p.goBack();
    await ausDerUebersicht(p, raum, "I read the text, I used the whiteboard and I tried the model. It was fun.");
    await p.waitForTimeout(1500);
    await bild(p, b("6-aus-der-uebersicht"));
    await g.ctx.close();
    schritt(`${raum}: Text, Whiteboard, „${modell}“, Recall und Lenguini führen zurück zur Aufgabe; „Aufgabe beginnen“ in den Projektmodus`);
  }

  // ── Handy, hoch und quer ───────────────────────────────────────────────────────────────────
  for (const [i, raum] of raeume.entries()) {
    const { modell, zu } = RAEUME[raum];
    const quer = i % 2 === 1;
    const g = await geraet(`Handy ${raum}`, { ...pw.devices[quer ? "iPhone 13 landscape" : "iPhone 13"], locale: "de-DE" });
    const { p } = g;
    const b = (n) => `w${nummer(raum)}-${raum}-handy-${n}`;
    await beitreten(p, linkZu(auftraege[raum]), "Zoe");
    await betreten(p);
    await p.waitForTimeout(1500);
    await bild(p, b("1-raum"));
    await liste(p);
    await bild(p, b("2-liste"));
    await tippe(p.getByRole("button", { name: "Go to the task" }).nth(1));
    await zurueck(p, raum, "Go to the task");
    await p.waitForTimeout(1500);
    await bild(p, b("3-aufgabe"));

    await tippe(karte(p, raum).getByRole("button", { name: "Texts on the bookshelf" }));
    await regal(p).waitFor();
    await p.waitForTimeout(800);
    await bild(p, b("4-regal"));
    const leser = await lesen(p);
    await bild(p, b("5-text"));
    await tippe(leser.getByRole("button", { name: "Done" }));
    // der Knopf unten rechts führt ebenfalls zur Aufgabe
    await tippe(p.getByRole("button", { name: "Back to task 2" }));
    await zurueck(p, raum, "Bücherregal");

    await tippe(karte(p, raum).getByRole("button", { name: "Work on the whiteboard" }));
    await p.getByRole("button", { name: "Done" }).waitFor();
    await p.waitForTimeout(500);
    await bild(p, b("6-whiteboard"));
    await tippe(p.getByRole("button", { name: "Done" }));
    await zurueck(p, raum, "Whiteboard");

    await tippe(karte(p, raum).getByRole("button", { name: modell }));
    await zu(p).first().waitFor();
    await p.waitForTimeout(2200);
    await bild(p, b("7-modell"));
    await tippe(zu(p));
    await zurueck(p, raum, modell);
    await tippe(p.getByRole("button", { name: "All tasks" }).first());
    await p.getByText("Project brief").waitFor();
    await g.ctx.close();
    schritt(`${raum} auf dem Handy (${quer ? "quer" : "hoch"}): alle Werkzeuge führen zurück zur Aufgabe`);
  }

  // ── Ohne 3D-Raum ───────────────────────────────────────────────────────────────────────────
  const ohneWebGL = () => {
    const echt = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (art, ...o) {
      return /webgl/i.test(art) ? null : echt.call(this, art, ...o);
    };
  };
  const ohne3d = [
    ["Laptop, so gewollt", {}, "flach"],
    ["Handy, so gewollt", { ...pw.devices["iPhone 13"], locale: "de-DE" }, "flach"],
    ["Laptop ohne WebGL", {}, "webgl"],
    ["Handy ohne WebGL", { ...pw.devices["iPhone 13 landscape"], locale: "de-DE" }, "webgl"],
  ];
  const raum = raeume.includes("frieden") ? "frieden" : raeume[0];
  for (const [i, [wer, o, art]] of ohne3d.entries()) {
    const g = await geraet(wer, o, art === "webgl" ? /Error creating WebGL context/ : undefined);
    const { p } = g;
    const b = (n) => `w7-ohne3d-${i + 1}-${n}`;
    if (art === "webgl") await g.ctx.addInitScript(ohneWebGL);
    await beitreten(p, linkZu(auftraege[raum]), `Kim ${i + 1}`);
    if (art === "flach") await p.getByRole("button", { name: "Aufgaben ohne 3D öffnen" }).click();
    else await p.getByRole("button", { name: /Raum betreten/ }).click();
    await p.getByText(art === "flach" ? "You’re working without the 3D room." : "This device can’t display the 3D room.").waitFor();
    await p.waitForTimeout(600);
    await bild(p, b("1-liste"));
    assert.equal(await p.getByRole("tab", { name: "Explore" }).count(), 0, "kein „Explore“ ohne Raum");
    await p.locator(`#antwort-aufg${raum}2`).fill("This works without a 3D room, too.");
    await gespeichert(p);
    await tippe(karte(p, raum).getByRole("button", { name: "Work on the whiteboard" }));
    await p.getByRole("button", { name: "Done" }).waitFor();
    await notiz(p, "peace", quer(o) ? 420 : 160, quer(o) ? 250 : 620); // neben Leisten und Karte
    await p.keyboard.press("Enter");
    await p.keyboard.press("Enter");
    await p.keyboard.type("and quiet");
    await p.keyboard.press("Escape");
    await gespeichert(p);
    assert.equal(await p.locator("[data-node] .whitespace-pre-wrap").filter({ hasText: "peace" }).textContent(), "peace\n\nand quiet", "Zettel mit einer Leerzeile");
    await bild(p, b("2-whiteboard"));
    await tippe(p.getByRole("button", { name: "Done" }));
    await karte(p, raum).waitFor();
    await tippe(karte(p, raum).getByRole("button", { name: "Texts on the bookshelf" }));
    await regal(p).waitFor();
    await bild(p, b("3-regal"));
    const leser = await lesen(p);
    await tippe(leser.getByRole("button", { name: "Done" }));
    await tippe(regal(p).getByRole("button", { name: "Close" }));
    await warteBis(async () => (await regal(p).count()) === 0, "Regal zu");
    if (raum === "frieden") {
      await tippe(karte(p, raum).getByRole("button", { name: "Open the city council" }));
      await p.getByRole("button", { name: "Close the city council" }).first().waitFor();
      await p.waitForTimeout(1200);
      await bild(p, b("4-stadtparlament"));
      await tippe(p.getByRole("button", { name: "Close the city council" }));
    }
    // Lenguini: Tipp lesen und von dort zur Aufgabe
    const klein = await menue(p).isVisible();
    if (klein) {
      await tippe(menue(p));
      await bild(p, b("5-menue"));
      await tippe(p.getByRole("navigation", { name: "Tools" }).getByRole("button", { name: "Tutor" }));
    } else await tippe(p.getByRole("button", { name: "Ask Lenguini" }));
    const tutor = p.getByRole("complementary", { name: "Lenguini, your tutor" });
    await tippe(tutor.getByRole("button", { name: /Use everything/ }));
    await tutor.getByText("Start with the text on the bookshelf.").waitFor();
    await bild(p, b("6-tutor"));
    await tippe(tutor.getByRole("button", { name: "Go to the task" }));
    await warteBis(() => beiAufgabe2(p, raum), "vom Tipp zur Aufgabe");
    await tippe(karte(p, raum).getByRole("button", { name: "Submit" }));
    await p.getByText("Submitted. Your teacher can now see your work.").waitFor();
    await bild(p, b("7-abgegeben"));
    // Escape schließt nicht die Aufgaben, sondern führt in die Übersicht
    await sichtbar(p, true);
    await p.keyboard.press("Escape");
    await p.getByText("Deine Aufgaben").waitFor();
    if (art === "flach") assert.equal(await p.getByRole("dialog").count(), 0, "der Raum ist zu");
    await ausDerUebersicht(p, raum, "This works without a 3D room, too.");
    if (art === "flach") await p.getByText("You’re working without the 3D room.").waitFor({ state: "attached" });
    await bild(p, b("8-aus-der-uebersicht"));
    await g.ctx.close();
    schritt(`Ohne 3D-Raum (${wer}): schreiben, Whiteboard, Text, Tipp und Abgeben`);
  }
});

function quer(o) {
  return (o.viewport?.height ?? 760) < 500;
}
