import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { datenOrdnerFuerTest } from "./hilfe";
import { aendere, lies, pfad } from "../../lib/schule/server/daten";
import { sha } from "../../lib/schule/server/krypto";
import { STUNDE } from "../../lib/schule/typen";
import {
  KURZ,
  abmelden,
  anmelden,
  brauchtEinrichtung,
  einladen,
  einladungGueltig,
  einrichten,
  einrichtungsCode,
  entfernen,
  lehrkraefte,
  passwortLink,
  passwortLinkInfo,
  passwortSetzen,
  profilAendern,
  registrieren,
  schulInfo,
  sitzung,
} from "../../lib/schule/server/konten";

datenOrdnerFuerTest();
delete process.env.LENGUINI_EINRICHTUNGSCODE;
const PW = "ein-langes-passwort";

async function verwaltung() {
  const c = await einrichtungsCode(true);
  return einrichten({ code: c.toUpperCase().replace(/(.{5})/, "$1-"), schule: "Testschule", kontakt: "ds@schule.example", name: "Frau Admin", login: "Admin", passwort: PW });
}

test("Ersteinrichtung nur mit dem richtigen Code und nur einmal", async () => {
  assert.equal(await brauchtEinrichtung(), true);
  const c = await einrichtungsCode(true);
  assert.equal(await einrichtungsCode(true), c, "Code bleibt bis zur Einrichtung gleich");
  await assert.rejects(einrichten({ code: "falsch", schule: "S", kontakt: "k", name: "N", login: "nnn", passwort: PW }), { feld: "code" });
  const { lk, sitzung: s } = await verwaltung();
  assert.equal(lk.admin, true);
  assert.equal(lk.login, "admin");
  assert.equal((await schulInfo())?.name, "Testschule");
  assert.equal(await brauchtEinrichtung(), false);
  assert.equal((await sitzung(s.schluessel))?.id, lk.id);
  await assert.rejects(einrichten({ code: c, schule: "S", kontakt: "k", name: "N", login: "zwei", passwort: PW }));
  // gespeichert werden nur Hashes
  const roh = readFileSync(pfad("lehrkraefte.json"), "utf8") + readFileSync(pfad("sitzungen.json"), "utf8");
  assert.ok(!roh.includes(PW));
  assert.ok(!roh.includes(s.schluessel));
});

test("Anmelden, Sitzung, Abmelden", async () => {
  assert.equal(await anmelden("admin", "falsches-passwort", false), null);
  assert.equal(await anmelden("niemand", PW, false), null);
  const r = await anmelden(" ADMIN ", PW, true);
  assert.ok(r);
  assert.equal(r.sitzung.maxAge, 30 * 24 * 60 * 60);
  assert.ok(await sitzung(r.sitzung.schluessel));
  await abmelden(r.sitzung.schluessel);
  assert.equal(await sitzung(r.sitzung.schluessel), null);
  assert.equal(await sitzung("x".repeat(500)), null);
  assert.equal(await sitzung(undefined), null);
});

test("Ohne „angemeldet bleiben“: vier Stunden nach der letzten Nutzung ist Schluss – ein offener Tab zählt nicht", async () => {
  const r = (await anmelden("admin", PW, false))!;
  const s = r.sitzung.schluessel;
  assert.equal(r.sitzung.maxAge, undefined, "Cookie nur bis zum Schließen des Browsers");
  const bis = async () => (await lies<{ liste: { h: string; bis: number }[] }>(pfad("sitzungen.json")))!.liste.find((x) => x.h === sha(s))!.bis;
  const setze = async (rest: number) =>
    aendere<{ v: 1; liste: { h: string; bis: number }[] }>(pfad("sitzungen.json"), () => ({ v: 1, liste: [] }), (d) => ({ ...d, liste: d.liste.map((x) => (x.h === sha(s) ? { ...x, bis: Date.now() + rest } : x)) }));
  assert.ok(Math.abs((await bis()) - Date.now() - KURZ) < 5000);
  await setze(STUNDE);
  assert.ok(await sitzung(s, true), "fragt der Tab von selbst, gilt die Anmeldung noch …");
  assert.ok((await bis()) - Date.now() <= STUNDE, "… wird aber nicht länger");
  assert.ok(await sitzung(s));
  assert.ok((await bis()) - Date.now() > 3.9 * STUNDE, "Nutzung verlängert");
  await setze(-1);
  assert.equal(await sitzung(s), null);
});

test("Einladungen: nur Verwaltung, einmal gültig, Benutzername eindeutig", async () => {
  const admin = (await lehrkraefte()).find((l) => l.admin)!;
  const e = await einladen(admin);
  assert.equal(await einladungGueltig(e), true);
  const { lk } = await registrieren({ einladung: e, name: "Herr Okafor", login: "okafor", passwort: PW });
  assert.equal(lk.admin, false);
  assert.equal(await einladungGueltig(e), false);
  await assert.rejects(registrieren({ einladung: e, name: "X", login: "xxx", passwort: PW }), { feld: "einladung" });
  await assert.rejects(einladen(lk), { feld: "recht" });
  const e2 = await einladen(admin);
  await assert.rejects(registrieren({ einladung: e2, name: "Y", login: "okafor", passwort: PW }), { feld: "login" });
});

test("Passwort ändern beendet alle anderen Sitzungen", async () => {
  const r = await anmelden("okafor", PW, false);
  assert.ok(r);
  await assert.rejects(profilAendern(r.lk, { alt: "falsch-falsch", neu: "neues-langes-passwort" }), { feld: "alt" });
  await new Promise((ok) => setTimeout(ok, 5));
  const neu = await profilAendern(r.lk, { alt: PW, neu: "neues-langes-passwort" });
  assert.ok(neu);
  assert.equal(await sitzung(r.sitzung.schluessel), null, "alte Sitzung ungültig");
  assert.ok(await sitzung(neu.schluessel), "neue Sitzung gültig");
  assert.ok(await anmelden("okafor", "neues-langes-passwort", false));
});

test("Passwort-Link: nur Verwaltung, einmal, beendet alte Sitzungen; Einladung ≠ Passwort-Link", async () => {
  const alle = await lehrkraefte();
  const admin = alle.find((l) => l.admin)!;
  const okafor = alle.find((l) => l.login === "okafor")!;
  await assert.rejects(passwortLink(okafor, admin.id), { feld: "recht" });
  const alt = await anmelden("okafor", "neues-langes-passwort", false);
  assert.ok(alt);
  const link = await passwortLink(admin, okafor.id);
  assert.deepEqual(await passwortLinkInfo(link), { name: "Herr Okafor", login: "okafor" });
  assert.equal(await einladungGueltig(link), false, "Passwort-Link ist keine Einladung");
  await assert.rejects(registrieren({ einladung: link, name: "Z", login: "zzz", passwort: PW }), { feld: "einladung" });
  assert.deepEqual(await passwortLinkInfo(link), { name: "Herr Okafor", login: "okafor" }, "Fehlversuch verbraucht ihn nicht");
  const einladung = await einladen(admin);
  await assert.rejects(passwortSetzen({ link: einladung, passwort: PW }), { feld: "link" });
  assert.equal(await einladungGueltig(einladung), true, "Einladung bleibt gültig");
  await new Promise((ok) => setTimeout(ok, 5));
  const r = await passwortSetzen({ link, passwort: "drittes-langes-passwort" });
  assert.equal(r.lk.id, okafor.id);
  assert.equal(await sitzung(alt.sitzung.schluessel), null);
  assert.ok(await anmelden("okafor", "drittes-langes-passwort", false));
  await assert.rejects(passwortSetzen({ link, passwort: "viertes-langes-passwort" }), { feld: "link" });
  assert.equal(await passwortLinkInfo(link), null);
  // ein neuer Link ersetzt den alten
  const l1 = await passwortLink(admin, okafor.id);
  const l2 = await passwortLink(admin, okafor.id);
  assert.equal(await passwortLinkInfo(l1), null);
  assert.ok(await passwortLinkInfo(l2));
});

test("Konten entfernen: nur Verwaltung, nie das letzte Verwaltungskonto", async () => {
  const alle = await lehrkraefte();
  const admin = alle.find((l) => l.admin)!;
  const okafor = alle.find((l) => l.login === "okafor")!;
  await assert.rejects(entfernen(okafor, admin.id), { feld: "recht" });
  await assert.rejects(entfernen(admin, admin.id), { feld: "id" });
  const s = await anmelden("okafor", "drittes-langes-passwort", false);
  await entfernen(admin, okafor.id);
  assert.equal((await lehrkraefte()).length, 1);
  assert.equal(await sitzung(s!.sitzung.schluessel), null);
});
