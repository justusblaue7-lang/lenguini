/** Geteilte Geräte: Daten je Auftrag und Person getrennt, Löschfrist und voller Browserspeicher (lib/schule/speicher.ts) */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { speicherAufraeumen, speicherLoeschen, speicherSperren, speicherTrennen, speicherVermerken } from "../../lib/schule/speicher";
import { STUNDE, TAG } from "../../lib/schule/typen";

/** was die Seite beim Öffnen eines Auftrags tut */
function oeffne(code: string, wer: string, tage: number, jetzt: number, geteilt = false) {
  speicherVermerken(code, wer, tage, geteilt, jetzt);
  speicherAufraeumen(jetzt);
}

/** localStorage zum Prüfen: Methoden am Prototyp (wie im Browser), begrenzter Platz */
class Speicher {
  daten = new Map<string, string>();
  max = Infinity;
  get length() {
    return this.daten.size;
  }
  key(i: number) {
    return [...this.daten.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.daten.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    let n = k.length + v.length;
    for (const [a, b] of this.daten) if (a !== k) n += a.length + b.length;
    if (n > this.max) throw new DOMException("voll", "QuotaExceededError");
    this.daten.set(k, v);
  }
  removeItem(k: string) {
    this.daten.delete(k);
  }
}

const UNVERAENDERT = Object.getOwnPropertyDescriptors(Speicher.prototype);
let ls: Speicher;

/** Seite neu laden: gleicher Speicher, frisches Fenster */
function neuLaden() {
  Object.defineProperties(Speicher.prototype, UNVERAENDERT);
  Object.defineProperty(globalThis, "window", { value: { localStorage: ls }, configurable: true });
}
beforeEach(() => {
  ls = new Speicher();
  Object.defineProperty(globalThis, "Storage", { value: Speicher, configurable: true });
  Object.defineProperty(globalThis, "localStorage", { get: () => ls, configurable: true });
  neuLaden();
});

const namen = () => [...ls.daten.keys()].sort();

test("Raumdaten liegen je Auftrag und Person unter eigenem Namen, alles andere bleibt, wie es ist", () => {
  assert.equal(speicherTrennen("abcd2345", "mia"), false);
  ls.setItem("lenguini-sr-board-x", "Mias Board");
  ls.setItem("sr-kompass", "Mias Kompass");
  ls.setItem("lenguini-situation-rooms-v1", "Mias Fortschritt");
  ls.setItem("sr-speed-m4", "Gerät"); // gehört zum Gerät, nicht zur Person
  ls.setItem("andere-seite", "x");
  assert.deepEqual(namen(), ["andere-seite", "schule:abcd2345:mia:lenguini-situation-rooms-v1", "schule:abcd2345:mia:lenguini-sr-board-x", "schule:abcd2345:mia:sr-kompass", "sr-speed-m4"]);
  assert.equal(ls.getItem("lenguini-sr-board-x"), "Mias Board");

  // gleiche Seite, nächste Person: sieht nichts davon – und die Seite muss neu geladen werden
  assert.equal(speicherTrennen("abcd2345", "ben"), true);
  assert.equal(ls.getItem("lenguini-sr-board-x"), null);
  // zurück
  neuLaden();
  assert.equal(speicherTrennen("abcd2345", "mia"), false);
  assert.equal(speicherTrennen("abcd2345", "mia"), false, "dieselbe Person: kein Neuladen");
  assert.equal(ls.getItem("sr-kompass"), "Mias Kompass");
  ls.removeItem("sr-kompass");
  assert.equal(ls.getItem("schule:abcd2345:mia:sr-kompass"), null);
});

test("abmelden löscht genau die Daten dieser Person in diesem Auftrag", () => {
  for (const k of ["schule:abcd2345:mia:a", "schule:abcd2345:mia:b", "schule:abcd2345:mia:bis", "schule:abcd2345:mia2:a", "schule:zzzz2345:mia:a", "fremd"]) ls.setItem(k, "1");
  speicherTrennen("abcd2345", "mia");
  speicherLoeschen("abcd2345", "mia");
  assert.deepEqual(namen(), ["fremd", "schule:abcd2345:mia2:a", "schule:zzzz2345:mia:a"]);
});

test("Löschfrist auch im Browser: Abgelaufenes verschwindet, die eigene Frist beginnt neu", () => {
  const t0 = Date.UTC(2027, 0, 11);
  speicherTrennen("abcd2345", "mia");
  oeffne("abcd2345", "mia", 30, t0);
  ls.setItem("lenguini-sr-board-x", "Mias Board");
  neuLaden();
  speicherTrennen("zzzz2345", "ben");
  oeffne("zzzz2345", "ben", 90, t0 + 29 * TAG);
  ls.setItem("sr-kompass", "Bens Kompass");
  assert.ok(namen().includes("schule:abcd2345:mia:lenguini-sr-board-x"), "noch nicht abgelaufen");
  // einen Tag nach Mias Frist öffnet Ben die Seite wieder
  oeffne("zzzz2345", "ben", 90, t0 + 31 * TAG);
  assert.deepEqual(namen(), ["schule:zzzz2345:ben:bis", "schule:zzzz2345:ben:sr-kompass"]);
  // wer selbst nach langer Zeit wiederkommt (und auf dem Server noch da ist), behält seine Daten
  oeffne("zzzz2345", "ben", 90, t0 + 400 * TAG);
  assert.equal(ls.getItem("sr-kompass"), "Bens Kompass");
  // unlesbares Datum zählt als abgelaufen
  ls.setItem("schule:kaputt22:x:bis", "keine Zahl");
  ls.setItem("schule:kaputt22:x:a", "1");
  oeffne("zzzz2345", "ben", 90, t0 + 400 * TAG);
  assert.deepEqual(
    namen().filter((k) => k.includes("kaputt")),
    [],
  );
});

test("Geteiltes Gerät: Vergessenes Abmelden wird nachgeholt, Ungespeichertes bleibt noch ein paar Tage", () => {
  const t0 = Date.UTC(2027, 0, 11, 10);
  const p = (wer: string) => `schule:abcd2345:${wer}:`;
  const lege = (wer: string, ungespeichert: Record<string, object>) => {
    speicherVermerken("abcd2345", wer, 90, true, t0);
    ls.setItem(`${p(wer)}lenguini-sr-board-a-abcd2345-t1`, "Board");
    ls.setItem(`${p(wer)}sr-schule-text-t1`, JSON.stringify({ t: "x", at: 1, ok: true }));
    ls.setItem(`${p(wer)}sr-schule-board-t1`, JSON.stringify({ at: 5, dirty: false, h: "h", w: "w" }));
    ls.setItem(`${p(wer)}sr-schule-raum-modell-job`, JSON.stringify({ at: 5, h: "h" }));
    for (const [k, v] of Object.entries(ungespeichert)) ls.setItem(p(wer) + k, JSON.stringify(v));
  };
  lege("mia", {});
  lege("tom", { "sr-schule-text-t1": { t: "noch nicht oben", at: 1, ok: false } });
  lege("ida", { "sr-schule-board-t1": { at: 5, dirty: true, h: "h", w: "w" } });
  lege("jan", { "sr-schule-raum-modell-job": { at: 5, h: "h", t: t0 } });
  const da = () => ["mia", "tom", "ida", "jan"].filter((w) => namen().some((k) => k.startsWith(p(w))));

  speicherAufraeumen(t0 + STUNDE);
  assert.deepEqual(da(), ["mia", "tom", "ida", "jan"], "die Stunde läuft noch");
  speicherAufraeumen(t0 + 3 * STUNDE);
  assert.deepEqual(da(), ["tom", "ida", "jan"], "nur Mias Arbeit liegt ganz auf dem Server");
  speicherAufraeumen(t0 + 7 * TAG);
  assert.deepEqual(da(), ["tom", "ida", "jan"], "eine Woche später, gleiche Stunde: noch zu retten");
  speicherAufraeumen(t0 + 9 * TAG);
  assert.deepEqual(da(), []);

  // kurze Aufbewahrung gilt auch hier; wer auf das eigene Gerät wechselt, behält die Daten länger
  speicherVermerken("abcd2345", "mia", 3, true, t0);
  assert.equal(ls.getItem(`${p("mia")}bis`), String(t0 + 3 * TAG));
  speicherVermerken("abcd2345", "mia", 90, false, t0);
  assert.deepEqual(namen(), [`${p("mia")}bis`]);
  speicherAufraeumen(t0 + 30 * TAG);
  assert.deepEqual(namen(), [`${p("mia")}bis`]);
});

test("Der Abgleich erfährt, was der Raum schreibt – nur Raumdaten und nur Änderungen", () => {
  const gemeldet: string[] = [];
  ls.setItem("schule:abcd2345:mia:sr-filmset-1", "alt");
  speicherTrennen("abcd2345", "mia", (key, wert, vorher) => gemeldet.push(`${key}: ${vorher} → ${wert}`));
  ls.setItem("sr-filmset-1", "alt"); // unverändert
  ls.setItem("sr-filmset-1", "neu");
  ls.setItem("andere-seite", "x");
  ls.setItem("sr-speed-m4", "x");
  ls.setItem("schule:abcd2345:mia:sr-schule-raum-notizen", "x"); // schreibt der Abgleich selbst
  ls.removeItem("sr-filmset-1");
  ls.removeItem("sr-filmset-1"); // schon weg
  assert.deepEqual(gemeldet, ["sr-filmset-1: alt → neu", "sr-filmset-1: neu → null"]);
  // nächste Person auf derselben Seite: Mias Abgleich hört nichts mehr
  speicherTrennen("abcd2345", "ben");
  ls.setItem("sr-filmset-1", "Bens");
  assert.equal(gemeldet.length, 2);
});

test("Überholter Raum: Nach speicherSperren schreibt er nichts mehr, bis er neu geöffnet wird", () => {
  speicherTrennen("abcd2345", "mia");
  ls.setItem("sr-verlag-1", "aus dem neuen Tab");
  speicherSperren();
  ls.setItem("sr-verlag-1", "alter Stand");
  ls.removeItem("sr-verlag-1");
  assert.equal(ls.getItem("sr-verlag-1"), "aus dem neuen Tab");
  // der Abgleich schreibt unter vollem Namen, anderes auf der Seite ist nicht betroffen
  ls.setItem("schule:abcd2345:mia:sr-schule-raum-notizen", "x");
  ls.setItem("andere-seite", "y");
  assert.equal(ls.getItem("schule:abcd2345:mia:sr-schule-raum-notizen"), "x");
  assert.equal(ls.getItem("andere-seite"), "y");
  speicherTrennen("abcd2345", "mia");
  ls.setItem("sr-verlag-1", "weiter");
  assert.equal(ls.getItem("sr-verlag-1"), "weiter");
});

test("Speicher voll: Gespeichertes der anderen weicht, Ungespeichertes nicht", () => {
  const brett = (wer: string, tid: string) => `schule:abcd2345:${wer}:lenguini-sr-board-a-abcd2345-${tid}`;
  const dazu = (wer: string, tid: string) => `schule:abcd2345:${wer}:sr-schule-board-${tid}`;
  const foto = "F".repeat(4000);
  const legeAb = (wer: string, tid: string, m: object) => {
    ls.setItem(brett(wer, tid), foto);
    ls.setItem(dazu(wer, tid), JSON.stringify({ at: 5, dirty: false, h: "h", w: "w", ...m }));
  };
  legeAb("ben", "t1", {});
  legeAb("ben", "t2", { dirty: true });
  legeAb("ida", "t1", { at: 0 });
  legeAb("mia", "t1", {});
  speicherTrennen("abcd2345", "mia");
  ls.max = 17500; // Platz für die vier, aber nicht für ein fünftes
  ls.setItem("lenguini-sr-modell", foto);
  assert.equal(ls.getItem("lenguini-sr-modell"), foto);
  assert.equal(ls.getItem(brett("ben", "t1")), null, "liegt auf dem Server, kommt von dort zurück");
  assert.equal(JSON.parse(ls.getItem(dazu("ben", "t1"))!).at, 0, "gilt als nicht vorhanden");
  assert.equal(ls.getItem(brett("ben", "t2")), foto, "noch nicht auf dem Server");
  assert.equal(ls.getItem(brett("ida", "t1")), foto, "Version unbekannt");
  assert.equal(ls.getItem(brett("mia", "t1")), foto, "eigenes");
  // nichts Entbehrliches mehr da: Der Fehler kommt an, damit die Oberfläche es sagt
  assert.throws(() => ls.setItem("lenguini-sr-modell-2", foto), /voll/);
});

test("ohne Browserspeicher (gesperrt): kein Absturz", () => {
  Object.defineProperty(globalThis, "localStorage", {
    get: () => {
      throw new DOMException("gesperrt", "SecurityError");
    },
    configurable: true,
  });
  speicherVermerken("abcd2345", "mia", 30, true);
  speicherAufraeumen();
  speicherLoeschen("abcd2345", "mia");
});
