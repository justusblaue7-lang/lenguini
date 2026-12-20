#!/usr/bin/env node
/**
 * Ende-zu-Ende im Browser: was im Schulalltag schiefgeht. Zwei Geräte mit derselben Arbeit (auch am
 * Modell), Funkloch, Tab geschlossen mitten im Tippen, QR-Code zweimal gescannt, „Zurück“ gewischt,
 * geteiltes iPad ohne Abmelden, zwei Fenster der Lehrkraft. Geprüft wird, dass nichts verloren geht – und dass die Oberfläche es sagt.
 * (Den üblichen Ablauf prüft e2e.mjs.)
 */
import assert from "node:assert/strict";
import { BASIS, PW, ablauf, api, auftragAnlegen, beitreten, beobachte, betreten, bild, geraet, gespeichert, lehrkraftAnmelden, linkZu, liste, notiz, pw, schritt, sichtbar, tippe, waehleGeraet, warteBis, weiterarbeiten } from "./e2e-hilfe.mjs";

await lehrkraftAnmelden();
const aufgabe = (id, titel, bearbeitung) => ({ id, objekt: "modell", titel, auftrag: `${titel}. Use full sentences.`, tipp: "", bearbeitung, woerter: 0, hilfe: null });
const auftrag = await auftragAnlegen({
  titel: "Green city – Unit 5",
  klasse: "8a Englisch",
  raum: "zukunft",
  sprache: "en",
  aufgaben: [aufgabe("aufgtext1", "Describe your green city", "text"), aufgabe("aufgbrett", "Collect ideas on the whiteboard", "whiteboard")],
  whiteboard: { an: true, vorlage: "leer", thema: "" },
  modell: { an: true, szenario: "normal" },
  aufbewahrung: 90,
});
const LINK = linkZu(auftrag);
// das Modell selbst: Verlag Legerio mit Manuskript und Mindmaps
const verlag = await auftragAnlegen({
  titel: "Write a novel – Unit 6",
  klasse: "9b Englisch",
  raum: "bestseller",
  sprache: "en",
  aufgaben: [{ ...aufgabe("aufgroman", "Plan your novel with Legerio", "modell"), objekt: "brief" }],
  whiteboard: { an: true, vorlage: "leer", thema: "" },
  modell: { an: true, szenario: "normal" },
  aufbewahrung: 90,
});
/** Stand auf dem Server – über das Gerät, also mit dessen Anmeldung */
const serverStand = (g) => g.ctx.request.get(`${BASIS}/api/schule/a/${auftrag.code}/ich`).then((r) => r.json()).then((d) => d.ich);
const serverBoard = (g) => g.ctx.request.get(`${BASIS}/api/schule/a/${auftrag.code}/aufgabe/aufgbrett`).then((r) => r.json()).then((d) => JSON.parse(d.board ?? '{"items":[]}').items.map((i) => i.text).filter(Boolean).sort());
/** Zum Gegenstand mit beiden Aufgaben gehen (falls nicht schon dort); liefert das Antwortfeld der ersten */
const antwort = async (p) => {
  const feld = p.getByLabel("Your answer");
  if (await feld.isVisible()) return feld;
  await liste(p);
  await tippe(p.getByRole("button", { name: "Go to the task" }));
  await feld.waitFor({ timeout: 60000 });
  return feld;
};
const whiteboard = async (p) => {
  await antwort(p);
  await p.getByRole("button", { name: "Work on the whiteboard" }).last().dispatchEvent("click"); // zweite Aufgabe
  await p.getByRole("button", { name: "Done" }).waitFor();
};

await ablauf("g", async () => {
  // ── Zwei Geräte nacheinander ───────────────────────────────────────────────────────────────
  const handy = await geraet("Handy", { ...pw.devices["iPhone 13 landscape"], locale: "de-DE" });
  const laptop = await geraet("Laptop");
  const weiter = await beitreten(handy.p, LINK, "Mia");
  await weiterarbeiten(laptop.p, LINK, weiter);
  await Promise.all([betreten(handy.p), betreten(laptop.p)]);
  const hFeld = await antwort(handy.p);
  const lFeld = await antwort(laptop.p);
  await hFeld.fill("I live in a green city.");
  await gespeichert(handy.p);
  await sichtbar(laptop.p, true); // Laptop wieder aufgeklappt
  await warteBis(async () => (await lFeld.inputValue()) === "I live in a green city.", "Laptop übernimmt den Text vom Handy");
  await laptop.p.getByText("Loaded from your other device").first().waitFor();
  await lFeld.fill("I live in a green city. There are trees everywhere.");
  await gespeichert(laptop.p);
  await sichtbar(handy.p, true);
  await warteBis(async () => /trees everywhere/.test(await hFeld.inputValue()), "der alte Tab auf dem Handy übernimmt den neueren Text");
  schritt("Zwei Geräte: Jedes übernimmt still, was auf dem anderen neuer ist");

  // ── Funkloch: auf beiden weitergeschrieben ─────────────────────────────────────────────────
  await handy.ctx.setOffline(true);
  await hFeld.fill("I live in a green city. There are trees everywhere. My school has solar panels.");
  await handy.p.getByText("Offline – will sync later").first().waitFor();
  await bild(handy.p, "g01-handy-offline");
  await lFeld.fill("I live in a green city. There are trees everywhere. The river is clean.");
  await gespeichert(laptop.p);
  await handy.ctx.setOffline(false);
  await handy.p.getByText("There are two versions of your answer").waitFor();
  assert.equal(await hFeld.inputValue(), "I live in a green city. There are trees everywhere. My school has solar panels.", "bis zur Entscheidung bleibt der Text stehen");
  assert.equal((await serverStand(laptop)).aufgaben.aufgtext1.entwurf.text, "I live in a green city. There are trees everywhere. The river is clean.", "auf dem Server ist nichts überschrieben");
  await bild(handy.p, "g02-handy-zwei-fassungen");
  await tippe(handy.p.getByRole("button", { name: "Keep both" }));
  const beide = "I live in a green city. There are trees everywhere. My school has solar panels. The river is clean.";
  await warteBis(async () => (await hFeld.inputValue()) === beide, "beide Fassungen zusammen");
  await gespeichert(handy.p);
  await sichtbar(laptop.p, true);
  await warteBis(async () => (await lFeld.inputValue()) === beide, "Laptop bekommt die gemeinsame Fassung");
  await bild(handy.p, "g03-handy-beide");
  schritt("Funkloch: Zwei Fassungen werden gezeigt, „Beide zusammen“ behält jeden Satz");

  // ── Whiteboard: Tab geschlossen, während noch getippt wird ─────────────────────────────────
  await whiteboard(laptop.p);
  await notiz(laptop.p, "solar roofs", 300, 600); // neben der Begrüßungskarte
  laptop.p.on("dialog", (d) => void d.accept()); // „Seite verlassen?“ – noch nicht auf dem Server
  await laptop.p.reload();
  await betreten(laptop.p);
  await whiteboard(laptop.p);
  await laptop.p.locator("[data-node]").getByText("solar roofs").waitFor();
  await laptop.p.getByText("Saved", { exact: true }).first().waitFor();
  assert.deepEqual(await serverBoard(laptop), ["solar roofs"]);
  await bild(laptop.p, "g04-laptop-whiteboard");
  schritt("Whiteboard: Auch der Zettel, der beim Schließen des Tabs noch offen war, ist da");

  // ── Whiteboard auf zwei Geräten ────────────────────────────────────────────────────────────
  await sichtbar(handy.p, true);
  await handy.p.waitForTimeout(1500);
  await whiteboard(handy.p);
  await handy.p.locator("[data-node]").getByText("solar roofs").waitFor();
  await handy.ctx.setOffline(true);
  await notiz(handy.p, "electric buses", 620, 250);
  await handy.p.keyboard.press("Escape");
  await handy.p.getByText("Offline – will sync later").first().waitFor();
  await notiz(laptop.p, "wind power", 760, 360);
  await laptop.p.keyboard.press("Escape");
  await warteBis(async () => (await serverBoard(laptop)).includes("wind power"), "Laptop speichert das Whiteboard");
  await handy.ctx.setOffline(false);
  await handy.p.getByRole("alert").getByText("There are two versions of this.").waitFor();
  await bild(handy.p, "g05-handy-whiteboard-zwei-fassungen");
  await tippe(handy.p.getByRole("button", { name: "Done" }));
  await handy.p.getByText("There are two versions of your whiteboard").waitFor();
  await warteBis(async () => (await handy.p.getByRole("alert").locator("figure img").count()) === 2, "Vorschau beider Whiteboards");
  await handy.p.getByText("There are two versions of your whiteboard").scrollIntoViewIfNeeded();
  await bild(handy.p, "g06-handy-whiteboards-vergleichen");
  await tippe(handy.p.getByRole("button", { name: "Keep both" }));
  await warteBis(async () => (await serverBoard(laptop)).length === 3, "beide Whiteboards zusammen auf dem Server");
  assert.deepEqual(await serverBoard(laptop), ["electric buses", "solar roofs", "wind power"]);
  // Der Laptop hat das Whiteboard noch offen: Es wird nicht unter der Hand ausgetauscht
  await sichtbar(laptop.p, true);
  await laptop.p.getByText("Newer version available").waitFor();
  await bild(laptop.p, "g07-laptop-neuere-fassung");
  await tippe(laptop.p.getByRole("button", { name: "Done" }));
  await antwort(laptop.p);
  await laptop.p.waitForTimeout(1500);
  await whiteboard(laptop.p);
  await laptop.p.locator("[data-node]").getByText("electric buses").waitFor();
  await tippe(laptop.p.getByRole("button", { name: "Done" }));
  schritt("Whiteboard auf zwei Geräten: beide Fassungen im Vergleich, zusammen gespeichert");

  // ── „Zurück“ im Browser ────────────────────────────────────────────────────────────────────
  await laptop.p.evaluate(() => {
    window.__marke = 1;
  });
  await laptop.p.goBack();
  await laptop.p.getByRole("button", { name: /Raum betreten/ }).waitFor();
  assert.equal(laptop.p.url(), LINK);
  assert.equal(await laptop.p.evaluate(() => window.__marke), 1, "die Seite wurde nicht neu geladen");
  await warteBis(async () => (await laptop.p.getByRole("tab", { name: "Project" }).count()) === 0, "der Raum ist geschlossen");
  await betreten(laptop.p);
  assert.equal(await (await antwort(laptop.p)).inputValue(), beide);
  await laptop.p.goBack();
  await laptop.p.getByText("Deine Aufgaben").waitFor();
  schritt("„Zurück“ im Browser führt aus dem Raum in die Übersicht, nicht von der Seite weg");

  // ── Abmelden mit Ungespeichertem ───────────────────────────────────────────────────────────
  const hText = await antwort(handy.p);
  await handy.ctx.setOffline(true);
  await hText.fill(`${beide} Goodbye!`);
  await handy.p.goBack();
  await handy.p.getByText("Noch nicht auf dem Schulserver:").waitFor();
  await handy.p.getByRole("button", { name: "Abmelden" }).click();
  await handy.p.getByText("Noch nicht abgemeldet.").waitFor();
  await handy.p.getByText("Noch nicht abgemeldet.").scrollIntoViewIfNeeded();
  await bild(handy.p, "g08-handy-abmelden");
  await handy.ctx.setOffline(false);
  await handy.p.getByRole("button", { name: "Noch einmal versuchen" }).click();
  await handy.p.locator("#name").waitFor();
  assert.deepEqual(await handy.p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("schule:"))), []);
  assert.equal((await serverStand(laptop)).aufgaben.aufgtext1.entwurf.text, `${beide} Goodbye!`);
  schritt("Abmelden im Funkloch: erst gespeichert, dann abgemeldet und gelöscht");

  // ── Geteiltes iPad: ohne Abmelden weitergegeben ────────────────────────────────────────────
  const ipad = await geraet("iPad", { ...pw.devices["iPad (gen 7) landscape"], locale: "de-DE" });
  await beitreten(ipad.p, LINK, "Lea", true);
  const tab2 = await ipad.ctx.newPage();
  beobachte(tab2, "iPad, zweiter Tab");
  await tab2.goto(LINK);
  await tab2.getByText("Hallo Lea!").waitFor();
  await tab2.getByRole("button", { name: "Abmelden" }).click();
  await tab2.locator("#name").fill("Tom");
  await waehleGeraet(tab2, true);
  await tab2.getByRole("button", { name: "Los geht’s" }).click();
  await tab2.getByRole("button", { name: "Notiert – weiter" }).click();
  await tab2.getByText("Hallo Tom!").waitFor();
  await sichtbar(ipad.p, true);
  await ipad.p.getByText("Du bist auf diesem Gerät nicht mehr angemeldet.").waitFor();
  await bild(ipad.p, "g09-ipad-alter-tab");
  schritt("Geteiltes iPad: Leas alter Tab merkt, dass jetzt Tom angemeldet ist");

  // ── Das Modell wandert mit ─────────────────────────────────────────────────────────────────
  const VERLAG = linkZu(verlag);
  const legerio = (p) => p.getByRole("complementary", { name: "Legerio Books & Publishing" });
  const titel = (p) => legerio(p).getByLabel("Title", { exact: true });
  /** Legerio im offenen Raum, aufgeschlagen beim Umschlag (dort steht der Titel) */
  const umschlag = async (p) => {
    await liste(p);
    await tippe(p.getByRole("button", { name: "Go to the task" }));
    await tippe(p.getByRole("button", { name: "Go to Legerio Publishing" }));
    await legerio(p).waitFor({ timeout: 60000 });
    await tippe(legerio(p).getByRole("tab", { name: "Cover" }));
    await titel(p).waitFor();
  };
  const zuLegerio = async (p) => {
    await betreten(p);
    await umschlag(p);
  };
  const figuren = async (p) => {
    await tippe(legerio(p).getByRole("tab", { name: "Manuscript" }));
    await tippe(legerio(p).getByRole("button", { name: /Characters and their relationships/ }));
    await p.locator("[data-node]").first().waitFor();
  };
  const ausRaum = async (p) => {
    await p.goBack();
    await p.getByText("Deine Aufgaben").waitFor();
  };
  const schulIpad = await geraet("Schul-iPad", { ...pw.devices["iPad (gen 7) landscape"], locale: "de-DE" });
  const zuhause = await geraet("Laptop zu Hause");
  const code = await beitreten(schulIpad.p, VERLAG, "Noor", true);
  await zuLegerio(schulIpad.p);
  await titel(schulIpad.p).fill("The Keyhole");
  await figuren(schulIpad.p);
  await notiz(schulIpad.p, "Inspector Bell", 300, 600);
  await tippe(schulIpad.p.getByRole("button", { name: "Done" }));
  await ausRaum(schulIpad.p);
  await warteBis(async () => (await schulIpad.p.getByText("Noch nicht auf dem Schulserver").count()) === 0, "Modell gespeichert");
  await weiterarbeiten(zuhause.p, VERLAG, code);
  await zuLegerio(zuhause.p);
  assert.equal(await titel(zuhause.p).inputValue(), "The Keyhole");
  await figuren(zuhause.p);
  await zuhause.p.locator("[data-node]").getByText("Inspector Bell").waitFor();
  await bild(zuhause.p, "g11-zuhause-mindmap");
  await tippe(zuhause.p.getByRole("button", { name: "Done" }));
  await tippe(legerio(zuhause.p).getByRole("tab", { name: "Cover" }));
  schritt("Modell: Manuskript und Mindmap vom Schul-iPad sind zu Hause da");

  // QR-Code noch einmal gescannt: Im neuen Tab geht es weiter, dann zurück in den alten
  const neuerTab = await zuhause.ctx.newPage();
  beobachte(neuerTab, "Laptop zu Hause, zweiter Tab");
  await neuerTab.goto(VERLAG);
  await neuerTab.getByText("Hallo Noor!").waitFor();
  await zuLegerio(neuerTab);
  await titel(neuerTab).fill("The Keyhole Mystery");
  await sichtbar(zuhause.p, true); // zurück im ersten Tab: Der Raum öffnet sich neu
  await warteBis(async () => (await legerio(zuhause.p).count()) === 0, "alter Raum geschlossen");
  await warteBis(async () => (await zuhause.p.evaluate(() => Object.entries(localStorage).find(([k]) => k.endsWith(":sr-verlag-1"))?.[1] ?? "")).includes("The Keyhole Mystery"), "der neue Titel steht noch im Browser");
  await zuhause.p.getByRole("tab", { name: "Project" }).waitFor({ timeout: 90000 });
  await umschlag(zuhause.p);
  assert.equal(await titel(zuhause.p).inputValue(), "The Keyhole Mystery");
  await neuerTab.close();
  schritt("Zweiter Tab: Der alte Raum übernimmt den neuen Stand, statt ihn zu überschreiben");

  // Funkloch: auf beiden Geräten am Manuskript weitergeschrieben
  await zuLegerio(schulIpad.p);
  assert.equal(await titel(schulIpad.p).inputValue(), "The Keyhole Mystery");
  await schulIpad.ctx.setOffline(true);
  await titel(schulIpad.p).fill("The Keyhole Mystery – school");
  await titel(zuhause.p).fill("The Keyhole Mystery – home");
  await ausRaum(zuhause.p);
  await warteBis(async () => (await zuhause.p.getByText("Noch nicht auf dem Schulserver").count()) === 0, "Laptop gespeichert");
  await ausRaum(schulIpad.p);
  await schulIpad.p.getByText("Noch nicht auf dem Schulserver:").waitFor();
  await schulIpad.ctx.setOffline(false);
  await schulIpad.p.getByText("Welche Fassung soll gelten?").waitFor();
  await schulIpad.p.getByText(/Titel: The Keyhole Mystery – school/).waitFor();
  await schulIpad.p.getByText(/Titel: The Keyhole Mystery – home/).waitFor();
  await schulIpad.p.getByText("Welche Fassung soll gelten?").scrollIntoViewIfNeeded();
  await bild(schulIpad.p, "g12-ipad-zwei-manuskripte");
  await schulIpad.p.getByRole("button", { name: "Beide behalten" }).click();
  await warteBis(async () => (await schulIpad.p.getByText("Welche Fassung soll gelten?").count()) === 0, "entschieden");
  await zuLegerio(schulIpad.p);
  assert.deepEqual(await legerio(schulIpad.p).getByLabel("Choose a manuscript").locator("option").allInnerTexts(), ["The Keyhole Mystery – school", "The Keyhole Mystery – home (2)"]);
  await bild(schulIpad.p, "g13-ipad-beide-manuskripte");
  await ausRaum(schulIpad.p);
  await schulIpad.p.getByRole("button", { name: "Abmelden" }).click();
  await schulIpad.p.locator("#name").waitFor();
  assert.deepEqual(await schulIpad.p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("schule:"))), []);
  schritt("Zwei Fassungen vom Manuskript: beide werden gezeigt und lassen sich behalten");

  // ── Lehrkraft mit zwei Fenstern ────────────────────────────────────────────────────────────
  const lk = await geraet("Lehrkraft", { viewport: { width: 1280, height: 860 } });
  await lk.p.goto(`${BASIS}/lehrkraft`);
  await lk.p.getByLabel("Benutzername").fill("berger");
  await lk.p.getByLabel("Passwort").fill(PW);
  await lk.p.getByRole("button", { name: "Anmelden" }).click();
  await lk.p.getByRole("button", { name: "+ Neuer Auftrag" }).first().waitFor();
  const f2 = await lk.ctx.newPage();
  beobachte(f2, "Lehrkraft, zweites Fenster");
  const EDITOR = `${BASIS}/lehrkraft/auftrag/${auftrag.id}`;
  await Promise.all([lk.p.goto(EDITOR), f2.goto(EDITOR)]);
  await lk.p.locator("#titel").fill("Green city – Unit 5, Gruppe A");
  await lk.p.getByText("Alle Änderungen gespeichert").waitFor();
  await warteBis(async () => (await api("GET", `/api/schule/auftraege/${auftrag.id}`)).auftrag.titel.endsWith("Gruppe A"), "Fenster 1 gespeichert");
  await f2.locator("#titel").fill("Green city – Unit 5, Gruppe B");
  await f2.getByText("Dieser Auftrag wurde auch in einem anderen Fenster oder auf einem anderen Gerät geändert.").waitFor();
  await bild(f2, "g10-lehrkraft-zwei-fenster");
  assert.ok((await api("GET", `/api/schule/auftraege/${auftrag.id}`)).auftrag.titel.endsWith("Gruppe A"), "nichts überschrieben");
  await f2.getByRole("button", { name: "Meine Fassung behalten" }).click();
  await f2.getByText("Alle Änderungen gespeichert").waitFor();
  assert.ok((await api("GET", `/api/schule/auftraege/${auftrag.id}`)).auftrag.titel.endsWith("Gruppe B"));
  schritt("Lehrkraft mit zwei Fenstern: Das zweite fragt, statt zu überschreiben");
});
