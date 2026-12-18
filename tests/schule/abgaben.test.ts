import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MINI_PNG, boardMit, datenOrdnerFuerTest } from "./hilfe";
import { lies, pfad, schreib } from "../../lib/schule/server/daten";
import { einrichten, einrichtungsCode, type Lehrkraft } from "../../lib/schule/server/konten";
import { aendern, anlegen, auftrag, zwischenspeicherLeeren } from "../../lib/schule/server/auftraege";
import { abmelden, alleSchueler, beitreten, boardVon, fristenPruefen, geraet, ichStand, neuerWeiterCode, rueckmelden, schueler, schuelerLoeschen, speichern, weiterarbeiten, zuletztAktiv } from "../../lib/schule/server/abgaben";
import { objekteVon } from "../../lib/schule/raum";
import { GRENZEN, TAG, type Auftrag, type AuftragEingabe, type Schueler } from "../../lib/schule/typen";

datenOrdnerFuerTest();
const PNG = `data:image/png;base64,${MINI_PNG.toString("base64")}`;
const objekt = objekteVon("frieden")[0].id;
const eingabe = (x: Partial<AuftragEingabe> = {}): AuftragEingabe => ({
  titel: "Verhandlung",
  klasse: "9c",
  raum: "frieden",
  sprache: "fr",
  aufgaben: [
    { id: "aufgabe1", objekt, titel: "Écrire", auftrag: "Écris une lettre.", tipp: "", bearbeitung: "text", woerter: 80, hilfe: null },
    { id: "aufgabe2", objekt, titel: "Tableau", auftrag: "Fais une carte mentale.", tipp: "", bearbeitung: "whiteboard", woerter: 0, hilfe: null },
  ],
  whiteboard: { an: true, vorlage: "leer", thema: "" },
  modell: { an: true, szenario: "normal" },
  offen: true,
  bis: null,
  aufbewahrung: 30,
  ...x,
});

let lk: Lehrkraft;
let a: Auftrag;
let mia: { cookie: string; weiter: string; id: string };

test("Vorbereitung", async () => {
  lk = (await einrichten({ code: await einrichtungsCode(true), schule: "S", kontakt: "k", name: "Frau Berger", login: "berger", passwort: "ein-langes-passwort" })).lk;
  a = await anlegen(lk, eingabe());
});

test("beitreten: Name, Geräte-Schlüssel, Weiterarbeiten-Code – gespeichert nur als Hash", async () => {
  await assert.rejects(beitreten(a, "  "), { feld: "Name" });
  const r = await beitreten(a, " Mia ");
  assert.equal(r.schueler.name, "Mia");
  assert.match(r.cookie, /^[A-Za-z0-9_-]{12}\.[A-Za-z0-9_-]{43}$/);
  assert.match(r.weiter, /^[a-z2-9]{10}$/);
  mia = { cookie: r.cookie, weiter: r.weiter, id: r.schueler.id };
  const roh = readFileSync(pfad("abgaben", a.id, `${mia.id}.json`), "utf8");
  assert.ok(!roh.includes(r.cookie.split(".")[1]));
  assert.ok(!roh.includes(r.weiter));
  assert.equal((await geraet(a, r.cookie))?.id, mia.id);
  assert.equal(await geraet(a, `${mia.id}.falsch`), null);
  assert.equal(await geraet(a, `../x.${r.cookie.split(".")[1]}`), null);
  assert.equal(await geraet(a, null), null);
  // was Lernende über sich bekommen: keine Schlüssel, keine Hashes
  const ich = ichStand(r.schueler);
  assert.deepEqual(Object.keys(ich).sort(), ["aufgaben", "id", "name"]);
});

test("weiterarbeiten auf einem anderen Gerät; höchstens 6 Geräte; abmelden nur dieses Gerät", async () => {
  assert.equal(await weiterarbeiten(a, "falschcode1"), null);
  assert.equal(await weiterarbeiten(a, "kurz"), null);
  const formatiert = `${mia.weiter.slice(0, 5).toUpperCase()}-${mia.weiter.slice(5)}`;
  const r = await weiterarbeiten(a, formatiert);
  assert.equal(r?.schueler.id, mia.id);
  const geraete = [r!.cookie];
  for (let i = 0; i < 6; i++) geraete.push((await weiterarbeiten(a, mia.weiter))!.cookie);
  const x = (await schueler(a, mia.id))!;
  assert.equal(x.tokens.length, GRENZEN.tokens);
  assert.equal(await geraet(a, mia.cookie), null, "ältestes Gerät fällt heraus");
  assert.ok(await geraet(a, geraete[geraete.length - 1]));
  await abmelden(a, x, geraete[geraete.length - 1]);
  assert.equal(await geraet(a, geraete[geraete.length - 1]), null);
  assert.ok(await geraet(a, geraete[geraete.length - 2]));
  mia.cookie = geraete[geraete.length - 2];
});

test("Entwurf speichern: Text und Whiteboard überschreiben sich nicht", async () => {
  await speichern(a, mia.id, "aufgabe2", { text: "Notizen" });
  await speichern(a, mia.id, "aufgabe2", { board: boardMit(2) });
  let x = (await schueler(a, mia.id))!;
  assert.equal(x.aufgaben.aufgabe2.entwurf?.text, "Notizen");
  assert.equal(boardVon(x, "aufgabe2"), boardMit(2));
  await speichern(a, mia.id, "aufgabe2", { text: "Neu" });
  x = (await schueler(a, mia.id))!;
  assert.equal(boardVon(x, "aufgabe2"), boardMit(2), "Board bleibt");
  await speichern(a, mia.id, "aufgabe2", { board: boardMit(0) });
  assert.equal(boardVon((await schueler(a, mia.id))!, "aufgabe2"), null, "leeres Board = keins");
  await speichern(a, mia.id, "aufgabe2", { board: boardMit(1) });
  await speichern(a, mia.id, "aufgabe2", { board: "" });
  assert.equal(boardVon((await schueler(a, mia.id))!, "aufgabe2"), null);
  await assert.rejects(speichern(a, mia.id, "aufgabe2", { board: "{kaputt" }), { feld: "board" });
  await assert.rejects(speichern(a, mia.id, "aufgabe2", { board: JSON.stringify({ v: 2, items: [] }) }), { feld: "board" });
  await assert.rejects(speichern(a, mia.id, "aufgabe2", { board: JSON.stringify({ v: 1, items: [{ t: "x".repeat(GRENZEN.board) }] }) }), { feld: "board" });
  await assert.rejects(speichern(a, mia.id, "gibtsnicht", { text: "x" }), { feld: "aufgabe" });
  await assert.rejects(speichern(a, "fremde-id", "aufgabe1", { text: "x" }), { feld: "id" });
  // Entwürfe der Whiteboards gehen nicht in die Übersicht
  const ich = ichStand((await schueler(a, mia.id))!);
  assert.equal("board" in (ich.aufgaben.aufgabe2.entwurf ?? {}), false);
});

test("abgeben: nicht leer, mit Bild, Status abgegeben", async () => {
  await assert.rejects(speichern(a, mia.id, "aufgabe1", { text: "   ", abgeben: true }), { feld: "leer" });
  let x = await speichern(a, mia.id, "aufgabe1", { text: "Chère Madame, …", abgeben: true });
  assert.equal(x.aufgaben.aufgabe1.status, "submitted");
  assert.equal(x.aufgaben.aufgabe1.abgabe?.text, "Chère Madame, …");
  assert.equal(x.aufgaben.aufgabe1.abgabe?.bild, false);
  await assert.rejects(speichern(a, mia.id, "aufgabe2", { board: boardMit(1), bild: "data:image/png;base64,AAAA", abgeben: true }), { feld: "bild" });
  x = await speichern(a, mia.id, "aufgabe2", { board: boardMit(3), bild: PNG, abgeben: true, modell: { titel: "Stadtparlament", zeilen: ["Budget: 100"] } });
  assert.equal(x.aufgaben.aufgabe2.abgabe?.bild, true);
  assert.deepEqual(x.aufgaben.aufgabe2.abgabe?.modell, { titel: "Stadtparlament", zeilen: ["Budget: 100"] });
  assert.ok(existsSync(pfad("abgaben", a.id, `${mia.id}-aufgabe2.png`)));
  // neu abgeben ohne Bild entfernt das alte Bild
  x = await speichern(a, mia.id, "aufgabe2", { text: "nur Text", board: "", abgeben: true });
  assert.equal(x.aufgaben.aufgabe2.abgabe?.bild, false);
  assert.equal(existsSync(pfad("abgaben", a.id, `${mia.id}-aufgabe2.png`)), false);
});

test("Rückmeldung: bestanden sperrt die Aufgabe, überarbeiten öffnet sie, zurücknehmen geht", async () => {
  await assert.rejects(rueckmelden(a, mia.id, "aufgabe1", { status: "open" }), { feld: "status" });
  await assert.rejects(rueckmelden(a, mia.id, "nix", { status: "approved" }), { feld: "aufgabe" });
  let x = await rueckmelden(a, mia.id, "aufgabe1", { status: "revise", text: "  Mehr Details\r\nbitte  " });
  assert.equal(x.aufgaben.aufgabe1.status, "revise");
  assert.equal(x.aufgaben.aufgabe1.rueckmeldung?.text, "Mehr Details\nbitte");
  x = await speichern(a, mia.id, "aufgabe1", { text: "Chère Madame, … (überarbeitet)", abgeben: true });
  assert.equal(x.aufgaben.aufgabe1.status, "submitted");
  assert.equal(x.aufgaben.aufgabe1.rueckmeldung?.text, "Mehr Details\nbitte", "Rückmeldung bleibt sichtbar");
  x = await rueckmelden(a, mia.id, "aufgabe1", { status: "approved", text: "" });
  assert.equal(x.aufgaben.aufgabe1.rueckmeldung, null);
  await assert.rejects(speichern(a, mia.id, "aufgabe1", { text: "nachträglich" }), { feld: "status" });
  x = await rueckmelden(a, mia.id, "aufgabe1", { status: "submitted" });
  assert.equal(x.aufgaben.aufgabe1.status, "submitted");
});

test("geschlossener Auftrag: Entwürfe ja, Abgaben nein", async () => {
  const zu = await aendern(lk, a.id, eingabe({ offen: false }));
  await speichern(zu, mia.id, "aufgabe2", { text: "Entwurf geht" });
  await assert.rejects(speichern(zu, mia.id, "aufgabe2", { text: "x", abgeben: true }), { feld: "offen" });
  a = await aendern(lk, a.id, eingabe());
});

test("neuer Weiterarbeiten-Code ersetzt den alten", async () => {
  const neu = await neuerWeiterCode(a, mia.id);
  assert.equal(await weiterarbeiten(a, mia.weiter), null);
  assert.equal((await weiterarbeiten(a, neu))?.schueler.id, mia.id);
  await assert.rejects(neuerWeiterCode(a, "gibtsnicht1"), { feld: "id" });
});

test("Person löschen entfernt Daten und Bilder", async () => {
  const r = await beitreten(a, "Ben");
  await speichern(a, r.schueler.id, "aufgabe2", { board: boardMit(1), bild: PNG, abgeben: true });
  assert.ok(existsSync(pfad("abgaben", a.id, `${r.schueler.id}-aufgabe2.png`)));
  await schuelerLoeschen(a, r.schueler.id);
  assert.equal(await schueler(a, r.schueler.id), null);
  assert.equal(existsSync(pfad("abgaben", a.id, `${r.schueler.id}-aufgabe2.png`)), false);
  assert.equal(await geraet(a, r.cookie), null);
});

test("Löschfristen: einzelne Lernende und ganze Aufträge", async () => {
  const jetzt = Date.now();
  // Lea war vor 40 Tagen zuletzt aktiv (Frist 30 Tage) → wird gelöscht
  const lea = await beitreten(a, "Lea");
  const p = pfad("abgaben", a.id, `${lea.schueler.id}.json`);
  await schreib(p, { ...(await lies<Schueler>(p))!, aktiv: jetzt - 40 * TAG });
  // Tom ebenso, hat aber vor 2 Tagen eine Rückmeldung bekommen → bleibt
  const tom = await beitreten(a, "Tom");
  await speichern(a, tom.schueler.id, "aufgabe1", { text: "Bonjour", abgeben: true });
  await rueckmelden(a, tom.schueler.id, "aufgabe1", { status: "revise", text: "Encore" });
  const pt = pfad("abgaben", a.id, `${tom.schueler.id}.json`);
  const t = (await lies<Schueler>(pt))!;
  await schreib(pt, { ...t, aktiv: jetzt - 40 * TAG, aufgaben: { ...t.aufgaben, aufgabe1: { ...t.aufgaben.aufgabe1, rueckmeldung: { text: "Encore", at: jetzt - 2 * TAG } } } });
  assert.equal(zuletztAktiv((await lies<Schueler>(pt))!), jetzt - 2 * TAG);
  assert.equal(await fristenPruefen(jetzt), 1);
  assert.equal(await schueler(a, lea.schueler.id), null);
  assert.ok(await schueler(a, tom.schueler.id));
  assert.ok(await schueler(a, mia.id));
  // ganzer Auftrag: seit 31 Tagen keine Aktivität → alle Abgaben weg, Auftrag bleibt
  const pa = pfad("auftraege", `${a.id}.json`);
  await schreib(pa, { ...(await lies<Auftrag>(pa))!, aktiv: jetzt - 31 * TAG });
  zwischenspeicherLeeren();
  const geloescht = await fristenPruefen(jetzt + 1000);
  assert.ok(geloescht >= 2);
  assert.equal((await alleSchueler((await auftrag(a.id))!)).length, 0);
  assert.equal(existsSync(pfad("abgaben", a.id)), false);
  assert.ok(await auftrag(a.id));
});
