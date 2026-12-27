import { test } from "node:test";
import assert from "node:assert/strict";
import { auftragEingabe, dateiOrdnung, login, modellStand, passwort, sauber, schuelerName, Ungueltig } from "../../lib/schule/pruefen";
import { FREI, MEDIUM_VON, MODELL, RAUM_IDS, SPRACHEN, alsRaumAufgabe, ausDemPool, beispielAufgaben, objekteVon } from "../../lib/schule/raum";
import { roomById } from "../../lib/situation-rooms/rooms";
import { POOLS } from "../../lib/situation-rooms/pools";
import { OPERATOREN } from "../../lib/situation-rooms/operatoren";
import { mediumVon } from "../../lib/situation-rooms/projekt";
import { taskIn } from "../../lib/situation-rooms/task-lang";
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
  // unbekannte und ältere Gegenstände werden „Frei“ (nur Modell oder Frei)
  assert.equal(auftragEingabe(basis({ aufgaben: [aufgabe({ objekt: "gibtsnicht" })] })).aufgaben[0].objekt, FREI);
  assert.equal(auftragEingabe(basis({ aufgaben: [aufgabe({ objekt: "skyline" })] })).aufgaben[0].objekt, FREI);
  assert.equal(auftragEingabe(basis({ aufgaben: [aufgabe({ objekt: MODELL.zukunft.spot })] })).aufgaben[0].objekt, MODELL.zukunft.spot);
  wirft(() => auftragEingabe(basis({ aufgaben: [aufgabe({ id: "../../etc" })] })), "Aufgabe 1: ID");
  wirft(() => auftragEingabe(basis({ aufgaben: [aufgabe({ woerter: 99999 })] })), "Aufgabe 1: Wörter");
  // unvollständige Aufgaben gehen durch (nichts geht beim Schreiben verloren), gelten aber nicht als fertig – der Titel ist freiwillig
  const halb = auftragEingabe(basis({ aufgaben: [aufgabe({ auftrag: "" }), aufgabe({ titel: "  " }), aufgabe()] })).aufgaben;
  assert.deepEqual(halb.map(istVollstaendig), [false, true, true]);
  // Operator: bekannte bleiben, unbekannte fallen weg
  const ops = auftragEingabe(basis({ aufgaben: [aufgabe({ operator: "analysieren" }), aufgabe({ operator: "zaubern" })] })).aufgaben;
  assert.equal(ops[0].operator, "analysieren");
  assert.equal("operator" in ops[1], false);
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
        else assert.ok(t.hilfe?.auftrag, `${raum}/${sprache}: deutsche Hilfe fehlt`);
        assert.ok(t.operator, `${raum}/${sprache}: Operator fehlt`);
        const rt = alsRaumAufgabe(t, sprache, raum);
        assert.equal(rt.id, t.id);
        assert.equal(rt.spot, t.objekt === FREI ? undefined : t.objekt);
        // Aufgaben mit dem Modell hängen am Modell, die übrigen sind frei
        assert.equal(t.objekt, t.bearbeitung === "modell" ? MODELL[raum].spot : FREI);
        assert.equal(rt.operator, t.operator);
        assert.equal(rt.medium, MEDIUM_VON[t.bearbeitung]);
      }
      // genau zwei Gegenstände: das Modell und „Frei“
      assert.deepEqual(objekteVon(raum).map((o) => o.id), [MODELL[raum].spot, FREI], `${raum}: Gegenstände`);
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

test("Aufgabenpool: jede Aufgabe mit Operator, Medium und Text in allen Sprachen – und als Auftragsaufgabe gültig", () => {
  for (const raum of RAUM_IDS) {
    const room = roomById(raum);
    const ids = new Set<string>();
    for (const task of room.tasks) {
      assert.ok(!ids.has(task.id), `${raum}: doppelte ID ${task.id}`);
      ids.add(task.id);
      assert.ok(task.operator && OPERATOREN[task.operator], `${raum}/${task.id}: Operator`);
      for (const sprache of SPRACHEN) assert.ok(taskIn(raum, task, "body", sprache).trim(), `${raum}/${task.id}/${sprache}: Aufgabe fehlt`);
      if (task.spot) assert.ok(objekteVon(raum).some((o) => o.id === task.spot), `${raum}/${task.id}: Gegenstand`);
    }
    const aufgaben = room.tasks.slice(0, 8).map((task) => ausDemPool(raum, task, "fr", neueId()));
    const e = auftragEingabe(basis({ raum, sprache: "fr", aufgaben }));
    assert.equal(e.aufgaben.length, aufgaben.length);
    room.tasks.slice(0, 8).forEach((task, i) => assert.equal(MEDIUM_VON[e.aufgaben[i].bearbeitung], mediumVon(raum, task), `${raum}/${task.id}: Medium`));
  }
  // Der volle Pool (nur Server, pools.ts): eindeutige IDs, Operator, Text in allen Sprachen;
  // die Beispielprojekte im Raum sind eine Auswahl daraus
  for (const [raum, liste] of Object.entries(POOLS) as [keyof typeof POOLS, NonNullable<(typeof POOLS)[keyof typeof POOLS]>][]) {
    const ids = new Set(liste.map((x) => x.id));
    assert.equal(ids.size, liste.length, `${raum}: doppelte IDs im Pool`);
    for (const task of liste) {
      assert.ok(task.operator && OPERATOREN[task.operator], `${raum}/${task.id}: Operator`);
      for (const sprache of SPRACHEN) assert.ok(taskIn(raum, task, "body", sprache).trim(), `${raum}/${task.id}/${sprache}: Aufgabe fehlt`);
    }
    for (const task of roomById(raum).tasks) if (task.operator) assert.ok(liste.some((x) => x.id === task.id && x.body.de === task.body.de), `${raum}/${task.id}: Beispiel nicht im Pool`);
  }
  // Beispielprojekte (öffentlich): je Raum vier, mindestens zwei mit dem Werkzeug des Raums, keine
  // Aufgabe an einem Gegenstand, ES und FR übersetzt
  for (const raum of RAUM_IDS) {
    const liste = roomById(raum).tasks;
    assert.equal(liste.length, 4, `${raum}: vier Beispielprojekte`);
    assert.ok(liste.filter((x) => mediumVon(raum, x) === "modell").length >= 2, `${raum}: mindestens zwei mit dem Werkzeug`);
    for (const task of liste) {
      assert.equal(task.spot, undefined, `${raum}/${task.id}: hängt an einem Gegenstand`);
      assert.ok(taskIn(raum, task, "body", "es") !== task.body.en, `${raum}/${task.id}: Spanisch fehlt`);
      assert.ok(taskIn(raum, task, "body", "fr") !== task.body.en, `${raum}/${task.id}: Französisch fehlt`);
    }
  }
});
