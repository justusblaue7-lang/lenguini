import { test } from "node:test";
import assert from "node:assert/strict";
import { auftragEingabe, dateiOrdnung, login, modellStand, passwort, sauber, schuelerName, Ungueltig } from "../../lib/schule/pruefen";
import { MODELL, RAUM_IDS, SPRACHEN, alsRaumAufgabe, beispielAufgaben, objekteVon } from "../../lib/schule/raum";
import { CODE_ZEICHEN, GRENZEN, TAG, codeAnzeige, codeNormal, istVollstaendig, loeschtAm, woerterIn } from "../../lib/schule/typen";

let n = 0;
const neueId = () => `id${String(++n).padStart(4, "0")}`;

const basis = (x: Record<string, unknown> = {}) => ({ titel: "Mein Auftrag", klasse: "7b", raum: "zukunft", sprache: "en", aufgaben: [], whiteboard: { an: true, vorlage: "leer", thema: "" }, modell: { an: true, szenario: "normal" }, offen: true, bis: null, aufbewahrung: 90, ...x });
const aufgabe = (x: Record<string, unknown> = {}) => ({ id: neueId(), objekt: objekteVon("zukunft")[0].id, titel: "Task", auftrag: "Describe the city.", tipp: "", bearbeitung: "text", woerter: 0, hilfe: null, ...x });

function wirft(f: () => unknown, feld?: string) {
  assert.throws(f, (e: unknown) => e instanceof Ungueltig && (feld === undefined || e.feld === feld));
}

test("sauber: Steuerzeichen raus, Leerraum zusammengefasst, Grenzen", () => {
  assert.equal(sauber("  Hallo\u0000 \n Welt\t ", 50, "x"), "Hallo Welt");
  assert.equal(sauber("Zeile 1\r\nZeile 2\n\n\n\n\nZeile 3\u0007", 100, "x", { zeilen: true }), "Zeile 1\nZeile 2\n\n\nZeile 3");
  assert.equal(sauber("e\u0301", 5, "x"), "é"); // NFC
  assert.equal(sauber(undefined, 5, "x", { leer: true }), "");
  wirft(() => sauber("   ", 5, "Titel"), "Titel");
  wirft(() => sauber("x".repeat(6), 5, "Titel"), "Titel");
  wirft(() => sauber(42, 5, "Titel"), "Titel");
  // HTML bleibt Text (React zeigt es als Text an, nichts wird ausgeführt)
  assert.equal(sauber("<script>alert(1)</script>", 100, "x"), "<script>alert(1)</script>");
});

test("auftragEingabe: gültiger Auftrag mit Standardwerten", () => {
  const e = auftragEingabe({ titel: " Stadt ", raum: "zukunft", sprache: "fr", aufgaben: [aufgabe({ woerter: "120", bearbeitung: "quatsch" })] });
  assert.equal(e.titel, "Stadt");
  assert.equal(e.klasse, "");
  assert.deepEqual(e.whiteboard, { an: true, vorlage: "leer", thema: "" });
  assert.deepEqual(e.modell, { an: true, szenario: "normal" });
  assert.equal(e.offen, true);
  assert.equal(e.bis, null);
  assert.equal(e.aufbewahrung, 90);
  assert.equal(e.aufgaben[0].woerter, 120);
  assert.equal(e.aufgaben[0].bearbeitung, "text");
  assert.equal("dateien" in e, false, "Material kommt nie mit dem Inhalt");
});

test("auftragEingabe: lehnt Ungültiges ab", () => {
  wirft(() => auftragEingabe(null), "auftrag");
  wirft(() => auftragEingabe(basis({ raum: "keller" })), "raum");
  wirft(() => auftragEingabe(basis({ sprache: "it" })), "sprache");
  wirft(() => auftragEingabe(basis({ titel: "" })), "Titel");
  wirft(() => auftragEingabe(basis({ aufgaben: Array.from({ length: GRENZEN.aufgaben + 1 }, () => aufgabe()) })), "aufgaben");
  const a = aufgabe();
  wirft(() => auftragEingabe(basis({ aufgaben: [a, { ...a }] })), "Aufgabe 2");
  wirft(() => auftragEingabe(basis({ aufgaben: [aufgabe({ objekt: "gibtsnicht" })] })), "Aufgabe 1");
  wirft(() => auftragEingabe(basis({ aufgaben: [aufgabe({ id: "../../etc" })] })), "Aufgabe 1: ID");
  wirft(() => auftragEingabe(basis({ aufgaben: [aufgabe({ woerter: 99999 })] })), "Aufgabe 1: Wörter");
  // unvollständige Aufgaben gehen durch (nichts geht beim Schreiben verloren), gelten aber nicht als fertig
  const halb = auftragEingabe(basis({ aufgaben: [aufgabe({ auftrag: "" }), aufgabe({ titel: "  " }), aufgabe()] })).aufgaben;
  assert.deepEqual(halb.map(istVollstaendig), [false, false, true]);
  wirft(() => auftragEingabe(basis({ bis: "2026-02-30" })), "bis");
  wirft(() => auftragEingabe(basis({ bis: "morgen" })), "bis");
  wirft(() => auftragEingabe(basis({ aufbewahrung: 99999 })), "Aufbewahrung");
  wirft(() => auftragEingabe(basis({ aufbewahrung: 60 })), "aufbewahrung");
  wirft(() => dateiOrdnung([{ id: "../x", name: "a" }]), "Datei 1");
  wirft(() => dateiOrdnung({ 0: "x" }), "dateien");
  assert.equal(auftragEingabe(basis({ bis: "2027-01-31" })).bis, "2027-01-31");
  assert.equal(auftragEingabe(basis({ bis: "" })).bis, null);
});

test("Lenguinis Beispielaufgaben bestehen die Prüfung – in jedem Raum und jeder Sprache", () => {
  for (const raum of RAUM_IDS)
    for (const sprache of SPRACHEN) {
      const aufgaben = beispielAufgaben(raum, sprache, neueId);
      assert.ok(aufgaben.length > 0 && aufgaben.length <= GRENZEN.aufgaben, `${raum}/${sprache}`);
      const e = auftragEingabe(basis({ raum, sprache, aufgaben }));
      assert.equal(e.aufgaben.length, aufgaben.length);
      for (const t of e.aufgaben) {
        assert.ok(objekteVon(raum).some((o) => o.id === t.objekt));
        if (sprache === "de") assert.equal(t.hilfe, null);
        else assert.ok(t.hilfe?.titel, `${raum}/${sprache}: deutsche Hilfe fehlt`);
        const rt = alsRaumAufgabe(t, sprache);
        assert.equal(rt.id, t.id);
        assert.equal(rt.spot, t.objekt);
      }
      // das Modell steht an einem Gegenstand des Raums
      assert.ok(objekteVon(raum).some((o) => o.id === MODELL[raum].spot) || raum === "job" || raum === "bestseller", `${raum}: Modell-Gegenstand`);
    }
});

test("Namen, Benutzernamen, Passwörter", () => {
  assert.equal(schuelerName("  Mia K. "), "Mia K.");
  wirft(() => schuelerName("..."), "name");
  wirft(() => schuelerName("x".repeat(GRENZEN.name + 1)), "Name");
  assert.equal(login(" Frau.Berger "), "frau.berger");
  wirft(() => login("ab"), "login");
  wirft(() => login("frau berger"), "login");
  wirft(() => login("-abc"), "login");
  assert.equal(passwort("0123456789"), "0123456789");
  wirft(() => passwort("kurz"), "passwort");
  wirft(() => passwort(undefined), "passwort");
});

test("Modellstand: höchstens 40 Zeilen, Zeilen gekürzt geprüft", () => {
  assert.equal(modellStand(null), null);
  const m = modellStand({ titel: "Stadtmodell", zeilen: Array.from({ length: 60 }, (_, i) => `Zeile ${i}`) });
  assert.equal(m?.zeilen.length, GRENZEN.modellZeilen);
  wirft(() => modellStand({ titel: "x", zeilen: ["y".repeat(GRENZEN.modellZeile + 1)] }));
  assert.deepEqual(modellStand({ titel: "x", zeilen: ["", "  a  "] })?.zeilen, ["a"]);
});

test("Codes, Wörter, Löschfrist", () => {
  assert.equal(codeNormal(" AB2c-D3e f "), "ab2cd3ef");
  assert.equal(codeAnzeige("ab2cd3ef"), "ab2c-d3ef");
  assert.equal(codeAnzeige("abcde23456"), "abcde-23456");
  assert.ok(!/[01lio]/.test(CODE_ZEICHEN));
  assert.equal(woerterIn("It's a well-known café, isn’t it?"), 6);
  assert.equal(woerterIn("   "), 0);
  assert.equal(loeschtAm({ aktiv: 1000, aufbewahrung: 30 }), 1000 + 30 * TAG);
});
