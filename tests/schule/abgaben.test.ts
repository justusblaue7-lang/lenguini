import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MINI_PNG, boardMit, datenOrdnerFuerTest } from "./hilfe";
import { eintraege, lies, pfad, schreib } from "../../lib/schule/server/daten";
import { einrichten, einrichtungsCode, type Lehrkraft } from "../../lib/schule/server/konten";
import { aendern, anlegen, auftrag, zwischenspeicherLeeren } from "../../lib/schule/server/auftraege";
import { abmelden, alleSchueler, beitreten, boardVon, fristenPruefen, geraet, ichStand, neuerWeiterCode, raumteilSpeichern, rueckmelden, schueler, schuelerLoeschen, speichern, weiterarbeiten, zuletztAktiv } from "../../lib/schule/server/abgaben";
import { Konflikt } from "../../lib/schule/pruefen";
import { objekteVon } from "../../lib/schule/raum";
import { GRENZEN, TAG, type Auftrag, type AuftragEingabe, type Schueler } from "../../lib/schule/typen";
import { boardSumme, elemente, textSumme, vorgaenger } from "../../lib/schule/verlauf";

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
  assert.deepEqual(Object.keys(ich).sort(), ["aufgaben", "id", "name", "raum"]);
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
  assert.equal(boardVon(x, "aufgabe2").board, boardMit(2));
  await speichern(a, mia.id, "aufgabe2", { text: "Neu" });
  x = (await schueler(a, mia.id))!;
  assert.equal(boardVon(x, "aufgabe2").board, boardMit(2), "Board bleibt");
  await speichern(a, mia.id, "aufgabe2", { board: boardMit(0) });
  assert.equal(boardVon((await schueler(a, mia.id))!, "aufgabe2").board, null, "leeres Board = keins");
  await speichern(a, mia.id, "aufgabe2", { board: boardMit(1) });
  await speichern(a, mia.id, "aufgabe2", { board: "" });
  assert.equal(boardVon((await schueler(a, mia.id))!, "aufgabe2").board, null);
  await assert.rejects(speichern(a, mia.id, "aufgabe2", { board: "{kaputt" }), { feld: "board" });
  await assert.rejects(speichern(a, mia.id, "aufgabe2", { board: JSON.stringify({ v: 2, items: [] }) }), { feld: "board" });
  await assert.rejects(speichern(a, mia.id, "aufgabe2", { board: JSON.stringify({ v: 1, items: [{ t: "x".repeat(GRENZEN.board) }] }) }), { feld: "board" });
  await assert.rejects(speichern(a, mia.id, "gibtsnicht", { text: "x" }), { feld: "aufgabe" });
  await assert.rejects(speichern(a, "fremde-id", "aufgabe1", { text: "x" }), { feld: "id" });
  // Entwürfe der Whiteboards gehen nicht in die Übersicht
  const ich = ichStand((await schueler(a, mia.id))!);
  assert.equal("board" in (ich.aufgaben.aufgabe2.entwurf ?? {}), false);
});

test("zwei Geräte: ein veralteter Stand überschreibt keine neuere Fassung", async () => {
  type K = Error & { teile: string[]; daten: { ich: ReturnType<typeof ichStand> } };
  // Handy in der Schule …
  let y = await speichern(a, mia.id, "aufgabe1", { text: "In der Schule angefangen.", basis: { text: 0 } });
  const handy = ichStand(y).aufgaben.aufgabe1.entwurf!.textAt;
  // … abends am Laptop weitergeschrieben
  y = await speichern(a, mia.id, "aufgabe1", { text: "Zu Hause viel weiter geschrieben.", basis: { text: handy } });
  const laptop = ichStand(y).aufgaben.aufgabe1.entwurf!.textAt;
  assert.ok(laptop > handy);
  // der alte Handy-Tab schreibt ein Wort dazu: Konflikt, nichts überschrieben
  await assert.rejects(speichern(a, mia.id, "aufgabe1", { text: "In der Schule angefangen. Wort", basis: { text: handy } }), (e: K) => {
    assert.equal(e.name, "Konflikt");
    assert.deepEqual(e.teile, ["text"]);
    assert.equal(e.daten.ich.aufgaben.aufgabe1.entwurf?.text, "Zu Hause viel weiter geschrieben.");
    return true;
  });
  // Abgeben mit veraltetem Stand ebenso
  await assert.rejects(speichern(a, mia.id, "aufgabe1", { text: "alt", abgeben: true, basis: { text: handy } }), { name: "Konflikt" });
  assert.equal((await schueler(a, mia.id))!.aufgaben.aufgabe1.entwurf?.text, "Zu Hause viel weiter geschrieben.");
  // gleicher Inhalt ist kein Konflikt; bewusst behalten (neueste Version als Basis) geht
  await speichern(a, mia.id, "aufgabe1", { text: "Zu Hause viel weiter geschrieben.", basis: { text: handy } });
  y = await speichern(a, mia.id, "aufgabe1", { text: "Doch die Handy-Fassung", basis: { text: laptop } });
  assert.equal(ichStand(y).aufgaben.aufgabe1.entwurf?.text, "Doch die Handy-Fassung");

  // Whiteboard: nur die Elemente zählen – ein anderer Ausschnitt (Zoom) ist kein Konflikt
  y = await speichern(a, mia.id, "aufgabe2", { board: boardMit(2), basis: { board: 0 } });
  const b1 = ichStand(y).aufgaben.aufgabe2.entwurf!;
  assert.equal(b1.hatBoard, true);
  y = await speichern(a, mia.id, "aufgabe2", { board: boardMit(3), basis: { board: b1.boardAt } });
  const b2 = ichStand(y).aufgaben.aufgabe2.entwurf!.boardAt;
  const gezoomt = JSON.stringify({ ...JSON.parse(boardMit(3)), view: { x: 5, y: 5, k: 2 } });
  y = await speichern(a, mia.id, "aufgabe2", { board: gezoomt, basis: { board: b1.boardAt } });
  assert.equal(ichStand(y).aufgaben.aufgabe2.entwurf!.boardAt, b2, "Zoom ist keine neue Fassung");
  await assert.rejects(speichern(a, mia.id, "aufgabe2", { board: boardMit(1), basis: { board: b1.boardAt } }), (e: K) => e.name === "Konflikt" && e.teile.join() === "board");
  // ein veralteter Text-Stand blockiert das Whiteboard nicht – geprüft wird nur, was mitkommt
  y = await speichern(a, mia.id, "aufgabe2", { board: boardMit(4), basis: { text: 0, board: b2 } });
  assert.deepEqual(boardVon(y, "aufgabe2"), { board: boardMit(4), at: ichStand(y).aufgaben.aufgabe2.entwurf!.boardAt });
  assert.deepEqual(boardVon(y, "gibtsnicht"), { board: null, at: 0 });
  // aufräumen für die folgenden Tests
  await speichern(a, mia.id, "aufgabe1", { text: "" });
  await speichern(a, mia.id, "aufgabe2", { text: "", board: null });
});

test("Antwort im Netz verloren: ein Tab streitet nicht mit sich selbst", async () => {
  const entwurf = async () => ichStand((await schueler(a, mia.id))!).aufgaben.aufgabe1.entwurf!;
  const sende = (text: string, basis: object) => speichern(a, mia.id, "aufgabe1", { text, basis });
  const ablehnung = (teile: string[], fortgesetzt: string[]) => (e: unknown) => e instanceof Konflikt && assert.deepEqual([e.teile, e.daten.fortgesetzt], [teile, fortgesetzt]) === undefined;
  // Tab A speichert, die Antwort kommt nie an: A kennt die neue Version nicht, tippt weiter und sagt, was er fortsetzt
  await sende("Erster Satz.", { text: 0, tab: "tab-A-1" });
  const at1 = (await entwurf()).textAt;
  await sende("Erster Satz. Zweiter Satz.", { text: 0, tab: "tab-A-1", textAus: [vorgaenger("tab-A-1", textSumme("Erster Satz."))] });
  assert.equal((await entwurf()).text, "Erster Satz. Zweiter Satz.");
  // die erste Anfrage kommt verspätet noch einmal an: nichts überschrieben, und es ist keine zweite Fassung
  await assert.rejects(sende("Erster Satz.", { text: 0, tab: "tab-A-1" }), ablehnung([], ["text"]));
  // wer schon weiter war und bewusst zum ersten Satz zurückkehrt, während es woanders weiterging, wird gefragt …
  const at2 = (await entwurf()).textAt;
  await sende("Fassung B", { text: at2, tab: "tab-B-1" });
  await assert.rejects(sende("Erster Satz.", { text: at2, tab: "tab-A-1" }), ablehnung(["text"], []));
  // … nicht aber, wer nach einer Änderung wieder genau da steht, wo er anfing
  await assert.rejects(sende("Erster Satz.", { text: at1, tab: "tab-A-1" }), ablehnung([], ["text"]));
  // hat dazwischen Tab B gespeichert, ist alles andere ein echter Konflikt
  await assert.rejects(sende("Erster Satz. Dritter Satz.", { text: 0, tab: "tab-A-1", textAus: [vorgaenger("tab-A-1", textSumme("Erster Satz. Zweiter Satz."))] }), ablehnung(["text"], []));
  assert.equal((await entwurf()).text, "Fassung B");
  // Unsinniges zählt nicht
  for (const textAus of ["tab-B-1", [{}], [`x:${textSumme("Fassung B")}`], [textSumme("Fassung B")]]) await assert.rejects(sende("x", { text: 0, tab: { id: "tab-B-1" }, textAus }), ablehnung(["text"], []));
  assert.ok(!("textVerlauf" in (await entwurf())), "Vorgeschichte und Kennungen bleiben auf dem Server");
  await speichern(a, mia.id, "aufgabe1", { text: "" });
});

test("Whiteboard: fortgesetzt erkennt der Server auch, wenn nur Ausschnitt und Zoom anders sind", async () => {
  const mit = (n: number, view = "") => boardMit(n).replace(/}$/, `${view}}`);
  const entwurf = async () => ichStand((await schueler(a, mia.id))!).aufgaben.aufgabe2.entwurf!;
  const sende = (board: string | null, basis: object) => speichern(a, mia.id, "aufgabe2", { board, basis });
  await sende(mit(1), { board: 0, tab: "tab-A-1" });
  const at1 = (await entwurf()).boardAt;
  await sende(mit(2), { board: at1, tab: "tab-B-1" });
  await assert.rejects(sende(mit(1, ',"view":{"x":5,"y":5,"k":2}'), { board: 0, tab: "tab-A-1" }), (e) => e instanceof Konflikt && !e.teile.length && (e.daten.fortgesetzt as string[])[0] === "board");
  await assert.rejects(sende(mit(3), { board: at1, tab: "tab-A-1" }), (e) => e instanceof Konflikt && e.teile[0] === "board");
  // Tab C führt weiter, was in B entstand, ohne dessen Version zu kennen
  await sende(mit(4), { board: 0, tab: "tab-C-1", boardAus: [vorgaenger("tab-B-1", boardSumme(elemente(mit(2))))] });
  assert.equal(elemente(boardVon((await schueler(a, mia.id))!, "aufgabe2").board).length, 4);
  await speichern(a, mia.id, "aufgabe2", { board: null });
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
  // die Lehrkraft hat noch die alte Abgabe vor sich, während neu abgegeben wird: nichts ungesehen bewerten
  const alteAbgabe = x.aufgaben.aufgabe1.abgabe!.at;
  await new Promise((r) => setTimeout(r, 3));
  await speichern(a, mia.id, "aufgabe1", { text: "Chère Madame, nouvelle version", abgeben: true });
  await assert.rejects(rueckmelden(a, mia.id, "aufgabe1", { status: "approved", gesehen: alteAbgabe }), (e: Error & { teile: string[]; daten: { aufgaben: Record<string, { abgabe: { text: string } }> } }) => {
    assert.equal(e.name, "Konflikt");
    assert.deepEqual(e.teile, ["abgabe"]);
    assert.equal(e.daten.aufgaben.aufgabe1.abgabe.text, "Chère Madame, nouvelle version");
    assert.ok(!JSON.stringify(e.daten).includes("entwurf"), "Entwürfe bleiben privat");
    return true;
  });
  x = (await schueler(a, mia.id))!;
  assert.equal(x.aufgaben.aufgabe1.status, "submitted");
  x = await rueckmelden(a, mia.id, "aufgabe1", { status: "approved", text: "", gesehen: x.aufgaben.aufgabe1.abgabe!.at });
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
  await raumteilSpeichern(a, lea.schueler.id, { teil: "modell-frieden", inhalt: '{"v":1}', basis: 0 });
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
  assert.deepEqual((await eintraege(pfad("abgaben", a.id))).filter((n) => n.startsWith(lea.schueler.id)), [], "auch das Modell ist weg");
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
