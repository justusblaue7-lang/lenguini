import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MINI_PDF, datenOrdnerFuerTest } from "./hilfe";
import { pfad, schreib } from "../../lib/schule/server/daten";
import { einrichten, einrichtungsCode, einladen, registrieren, type Lehrkraft } from "../../lib/schule/server/konten";
import { aendern, anlegen, auftrag, auftragZumCode, auftraegeVon, dateiAntwort, dateiEntfernen, dateienOrdnen, dateiHinzufuegen, eigenerAuftrag, kopieren, loeschen, neuerCode, oeffentlicheAnsicht, vorlageSetzen } from "../../lib/schule/server/auftraege";
import { beispielAufgaben } from "../../lib/schule/raum";
import { CODE_LAENGE, CODE_ZEICHEN, GRENZEN, type AuftragEingabe } from "../../lib/schule/typen";

datenOrdnerFuerTest();
let n = 0;
const id = () => `t${String(++n).padStart(5, "0")}`;
const eingabe = (x: Partial<AuftragEingabe> = {}): AuftragEingabe => ({ titel: "Die Stadt der Zukunft", klasse: "8a", raum: "zukunft", sprache: "en", aufgaben: beispielAufgaben("zukunft", "en", id), whiteboard: { an: true, vorlage: "mindmap", thema: "My city" }, modell: { an: true, szenario: "hitze" }, offen: true, bis: null, aufbewahrung: 90, ...x });

let lk: Lehrkraft;
let andere: Lehrkraft;

test("Vorbereitung: zwei Lehrkräfte", async () => {
  const r = await einrichten({ code: await einrichtungsCode(true), schule: "S", kontakt: "k", name: "Frau Berger", login: "berger", passwort: "ein-langes-passwort" });
  lk = r.lk;
  andere = (await registrieren({ einladung: await einladen(lk), name: "Herr Okafor", login: "okafor", passwort: "ein-langes-passwort" })).lk;
});

test("anlegen, finden, nur für die eigene Lehrkraft", async () => {
  const a = await anlegen(lk, eingabe());
  assert.equal(a.code.length, CODE_LAENGE);
  assert.ok([...a.code].every((z) => CODE_ZEICHEN.includes(z)));
  assert.equal(a.lk, lk.id);
  assert.equal((await auftragZumCode(a.code))?.id, a.id);
  assert.equal(await eigenerAuftrag(andere, a.id), null);
  assert.equal((await auftraegeVon(andere)).length, 0);
  assert.equal((await auftraegeVon(lk)).length, 1);
  await assert.rejects(aendern(andere, a.id, eingabe({ titel: "gekapert" })), { feld: "id" });
  await assert.rejects(loeschen(andere, a.id), { feld: "id" });
  assert.equal(await auftrag("../../etc/passwd"), null);
  assert.equal(await auftragZumCode("../x"), null);
});

test("ändern wirkt sofort (Zwischenspeicher wird verworfen)", async () => {
  const [a] = await auftraegeVon(lk);
  assert.equal((await auftragZumCode(a.code))?.titel, "Die Stadt der Zukunft");
  await aendern(lk, a.id, eingabe({ titel: "Neuer Titel", offen: false }));
  const b = await auftragZumCode(a.code);
  assert.equal(b?.titel, "Neuer Titel");
  assert.equal(b?.offen, false);
  await assert.rejects(aendern(lk, a.id, { ...eingabe(), raum: "keller" }), { feld: "raum" });
});

test("gleichzeitig bearbeiten: wer auf einem alten Stand aufbaut, überschreibt nichts", async () => {
  const a = await anlegen(lk, eingabe({ titel: "Zwei Tabs" }));
  assert.equal(a.stand, 0);
  const schule = await aendern(lk, a.id, eingabe({ titel: "Im Lehrerzimmer" }), { stand: 0 });
  assert.equal(schule.stand, 1);
  // der Tab zu Hause kennt noch Stand 0
  await assert.rejects(aendern(lk, a.id, eingabe({ titel: "Zu Hause, veraltet" }), { stand: 0 }), (e: Error & { teile: string[]; daten: { auftrag: { titel: string; stand: number } } }) => {
    assert.equal(e.name, "Konflikt");
    assert.deepEqual(e.teile, ["auftrag"]);
    assert.equal(e.daten.auftrag.titel, "Im Lehrerzimmer");
    assert.equal(e.daten.auftrag.stand, 1);
    return true;
  });
  assert.equal((await eigenerAuftrag(lk, a.id))?.titel, "Im Lehrerzimmer");
  // bewusst überschreiben (Stand 1) oder ohne Angabe (ältere Seite) geht
  assert.equal((await aendern(lk, a.id, eingabe({ titel: "Meine Fassung" }), { stand: 1 })).stand, 2);
  assert.equal((await aendern(lk, a.id, eingabe({ titel: "ohne Version" }))).stand, 3);
  // Antwort im Netz verloren: dasselbe Fenster speichert mit der alten Version weiter – kein Konflikt
  assert.equal((await aendern(lk, a.id, eingabe({ titel: "Fenster A" }), { stand: 3, fenster: "fensterA.1" })).stand, 4);
  assert.equal((await aendern(lk, a.id, eingabe({ titel: "Fenster A, weiter" }), { stand: 3, fenster: "fensterA.2" })).stand, 5);
  // … eine verspätete ältere Anfrage oder ein anderes Fenster dagegen schon
  await assert.rejects(aendern(lk, a.id, eingabe({ titel: "verspätet" }), { stand: 3, fenster: "fensterA.1" }), { name: "Konflikt" });
  await assert.rejects(aendern(lk, a.id, eingabe({ titel: "Fenster B" }), { stand: 3, fenster: "fensterB.9" }), { name: "Konflikt" });
  const kopie = await kopieren(lk, a.id);
  assert.equal(kopie.stand, 0);
  assert.equal(kopie.fenster, undefined);
  await loeschen(lk, a.id);
  for (const k of await auftraegeVon(lk)) if (k.titel.endsWith("(Kopie)")) await loeschen(lk, k.id);
});

test("Material: nur PDF, Reihenfolge und Namen, Grenzen", async () => {
  const [a] = await auftraegeVon(lk);
  await assert.rejects(dateiHinzufuegen(lk, a.id, "x.pdf", Buffer.from("<html>kein pdf</html>".repeat(10))), { feld: "datei" });
  await assert.rejects(dateiHinzufuegen(andere, a.id, "x.pdf", MINI_PDF), { feld: "id" });
  let b = await dateiHinzufuegen(lk, a.id, "../../Arbeitsblatt 1.pdf", MINI_PDF);
  assert.equal(b.dateien[0].name, "..-..-Arbeitsblatt 1.pdf");
  b = await dateiHinzufuegen(lk, a.id, "Text 2.pdf", MINI_PDF);
  const [d1, d2] = b.dateien;
  const stand = b.stand;
  b = await dateienOrdnen(lk, a.id, [{ id: d2.id, name: "Zuerst" }, { id: d1.id, name: "Danach" }]);
  assert.deepEqual(b.dateien.map((d) => d.name), ["Zuerst", "Danach"]);
  assert.equal(b.stand, stand, "Material zählt nicht als Änderung des Inhalts");
  await assert.rejects(dateienOrdnen(andere, a.id, []), { feld: "id" });
  await assert.rejects(dateienOrdnen(lk, a.id, "x"), { feld: "dateien" });
  // Inhalt speichern lässt das Material, wie es ist
  b = await aendern(lk, a.id, eingabe());
  assert.deepEqual(b.dateien.map((d) => d.name), ["Zuerst", "Danach"]);
  const res = await dateiAntwort(b, d1.id, true);
  assert.ok(res);
  assert.equal(res.headers.get("content-type"), "application/pdf");
  assert.match(res.headers.get("content-disposition") ?? "", /^attachment; filename="Danach.pdf"; filename\*=UTF-8''Danach\.pdf$/);
  assert.equal(Buffer.from(await res.arrayBuffer()).toString(), MINI_PDF.toString());
  assert.equal(await dateiAntwort(b, "gibtsnicht", false), null);
  // höchstens 20 Dateien
  for (let i = b.dateien.length; i < GRENZEN.dateien; i++) b = await dateiHinzufuegen(lk, a.id, `f${i}.pdf`, MINI_PDF);
  await assert.rejects(dateiHinzufuegen(lk, a.id, "zuviel.pdf", MINI_PDF), { feld: "datei" });
  b = await dateiEntfernen(lk, a.id, d2.id);
  assert.equal(b.dateien.length, GRENZEN.dateien - 1);
  assert.equal(existsSync(pfad("dateien", a.id, `${d2.id}.pdf`)), false);
});

test("Lernende sehen nur die öffentliche Ansicht", async () => {
  const [a] = await auftraegeVon(lk);
  const o = await oeffentlicheAnsicht(a);
  assert.deepEqual(Object.keys(o).sort(), ["aufbewahrung", "aufgaben", "bis", "code", "dateien", "klasse", "lehrkraft", "loeschtAm", "modell", "offen", "raum", "sprache", "titel", "whiteboard"].sort());
  assert.equal(o.lehrkraft, "Frau Berger");
  assert.deepEqual(Object.keys(o.dateien[0]).sort(), ["groesse", "id", "name"]);
  assert.ok(!JSON.stringify(o).includes(lk.id));
  // halbfertige Aufgaben sind gespeichert, aber für Lernende noch nicht sichtbar
  const [fertig] = a.aufgaben;
  const b = await aendern(lk, a.id, eingabe({ aufgaben: [fertig, { ...fertig, id: id(), auftrag: "" }] }));
  assert.equal(b.aufgaben.length, 2);
  assert.deepEqual((await oeffentlicheAnsicht(b)).aufgaben.map((t) => t.id), [fertig.id]);
  await aendern(lk, a.id, eingabe({ aufgaben: a.aufgaben }));
});

test("neuer Code: der alte Link führt ins Leere", async () => {
  const [a] = await auftraegeVon(lk);
  const b = await neuerCode(lk, a.id);
  assert.notEqual(b.code, a.code);
  assert.equal(await auftragZumCode(a.code), null);
  assert.equal((await auftragZumCode(b.code))?.id, a.id);
});

test("kopieren: Aufgaben, Einstellungen und Material – ohne Abgaben, mit neuem Link", async () => {
  const [a] = await auftraegeVon(lk);
  await schreib(pfad("abgaben", a.id, "schueler1.json"), { v: 1 });
  const k = await kopieren(lk, a.id);
  assert.notEqual(k.id, a.id);
  assert.notEqual(k.code, a.code);
  assert.equal(k.titel, `${a.titel} (Kopie)`);
  assert.equal(k.offen, true);
  assert.equal(k.bis, null);
  assert.deepEqual(k.whiteboard, a.whiteboard);
  assert.deepEqual(k.aufgaben.map((t) => t.titel), a.aufgaben.map((t) => t.titel));
  assert.ok(k.aufgaben.every((t, i) => t.id !== a.aufgaben[i].id), "neue Aufgaben-IDs");
  assert.equal(k.dateien.length, a.dateien.length);
  assert.ok(k.dateien.every((d, i) => d.id !== a.dateien[i].id && d.name === a.dateien[i].name));
  assert.equal(readFileSync(pfad("dateien", k.id, `${k.dateien[0].id}.pdf`)).toString(), MINI_PDF.toString());
  assert.equal(existsSync(pfad("abgaben", k.id)), false);
  await assert.rejects(kopieren(andere, a.id), { feld: "id" });
  const lang = await aendern(lk, k.id, eingabe({ titel: "x".repeat(GRENZEN.titel) }));
  assert.equal((await kopieren(lk, lang.id)).titel.length, GRENZEN.titel);
});

test("Vorlage aus dem Projekttool: Whiteboard je Aufgabe und Recall, eigener Weg ohne Konflikt", async () => {
  const a = await anlegen(lk, eingabe());
  const [t1, t2] = a.aufgaben;
  const board = JSON.stringify({ v: 1, items: [{ id: "n1", kind: "node", text: "Hitze", topic: true }], view: { x: 1, y: 2, z: 1 } });
  let x = await vorlageSetzen(lk, a.id, { teil: "board", tid: t1.id, board });
  // ohne Ausschnitt gespeichert, zählt nicht als neue Version des Inhalts
  assert.deepEqual(JSON.parse(x.vorlage!.boards[t1.id]), { v: 1, items: [{ id: "n1", kind: "node", text: "Hitze", topic: true }] });
  assert.equal(x.stand, a.stand);
  x = await vorlageSetzen(lk, a.id, { teil: "recall", recall: { woerter: ["window", "gibtsnicht", "window"], karten: [{ id: "k1", q: "heat wave", a: "Hitzewelle" }, { id: "k2", q: " ", a: "leer" }] } });
  assert.deepEqual(x.vorlage!.recall, { woerter: ["window"], karten: [{ id: "k1", q: "heat wave", a: "Hitzewelle" }] });
  // Editor speichert nebenher: kein Konflikt, Vorlage bleibt
  const y = await aendern(lk, a.id, eingabe({ aufgaben: a.aufgaben }), { stand: a.stand });
  assert.ok(y.vorlage?.boards[t1.id]);
  // Lernende bekommen sie
  assert.deepEqual((await oeffentlicheAnsicht(y)).vorlage, y.vorlage);
  // fremde Aufgabe, fremde Lehrkraft, ungültig, zu groß
  await assert.rejects(vorlageSetzen(lk, a.id, { teil: "board", tid: "gibtsnicht", board }), { feld: "aufgabe" });
  await assert.rejects(vorlageSetzen(andere, a.id, { teil: "board", tid: t1.id, board }), { feld: "id" });
  await assert.rejects(vorlageSetzen(lk, a.id, { teil: "board", tid: t1.id, board: "{kaputt" }), { feld: "board" });
  await assert.rejects(vorlageSetzen(lk, a.id, { teil: "board", tid: t1.id, board: JSON.stringify({ v: 1, items: [{ src: "x".repeat(GRENZEN.vorlageBoard) }] }) }), { feld: "board" });
  await assert.rejects(vorlageSetzen(lk, a.id, { teil: "farbe" }), { feld: "teil" });
  // kopieren: Whiteboard hängt an der neuen Aufgaben-ID
  const k = await kopieren(lk, a.id);
  assert.equal(Object.keys(k.vorlage!.boards).length, 1);
  assert.equal(Object.keys(k.vorlage!.boards)[0], k.aufgaben[0].id);
  assert.deepEqual(k.vorlage!.recall, y.vorlage!.recall);
  // Aufgabe gelöscht: ihr Whiteboard fällt weg; leeren: Vorlage weg
  const z = await aendern(lk, a.id, eingabe({ aufgaben: [t2] }));
  assert.deepEqual(z.vorlage?.boards, {});
  await vorlageSetzen(lk, a.id, { teil: "recall", recall: null });
  assert.equal((await auftrag(a.id))?.vorlage, undefined);
});

test("löschen entfernt Auftrag, Material und Abgaben", async () => {
  const [a] = (await auftraegeVon(lk)).filter((x) => !x.titel.includes("Kopie") && !x.titel.startsWith("x"));
  await loeschen(lk, a.id);
  assert.equal(await auftrag(a.id), null);
  assert.equal(existsSync(pfad("dateien", a.id)), false);
  assert.equal(existsSync(pfad("abgaben", a.id)), false);
  assert.equal(await auftragZumCode(a.code), null);
});
