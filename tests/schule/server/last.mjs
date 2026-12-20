#!/usr/bin/env node
/**
 * Lasttest des Schulservers: ganze Klassen gleichzeitig. Alle treten in derselben Minute bei, laden
 * Seite und Raum, schreiben (Text alle paar Sekunden, Whiteboards mit Bildern), während zwei
 * Lehrkräfte die Abgaben offen haben; am Ende geben alle auf einmal ab. Geprüft wird, dass jede
 * Arbeit vollständig ankommt – und gemessen, wie lange das Gerät jeweils wartet.
 *
 *   node tests/schule/server/last.mjs          mit LENGUINI_TEST_URL und LENGUINI_TEST_EINRICHTUNGSCODE
 *   LENGUINI_LAST_PERSONEN=60  LENGUINI_LAST_SEKUNDEN=45
 *   LENGUINI_LAST_PID=<Serverprozess>           zusätzlich Arbeitsspeicher messen
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import zlib from "node:zlib";

const BASIS = process.env.LENGUINI_TEST_URL;
const CODE = process.env.LENGUINI_TEST_EINRICHTUNGSCODE;
const N = Number(process.env.LENGUINI_LAST_PERSONEN ?? 60);
const DAUER = Number(process.env.LENGUINI_LAST_SEKUNDEN ?? 45) * 1000;
const PW = "ein-langes-passwort";
if (!BASIS || !CODE) throw new Error("LENGUINI_TEST_URL und LENGUINI_TEST_EINRICHTUNGSCODE fehlen");

const zeiten = {};
let bytes = 0;
const fehler = [];
async function ruf(was, methode, pfad, { json, cookie, roh } = {}) {
  const t = performance.now();
  const r = await fetch(BASIS + pfad, {
    method: methode,
    headers: { ...(methode === "GET" ? {} : { "sec-fetch-site": "same-origin", origin: BASIS }), ...(json === undefined ? {} : { "content-type": "application/json" }), ...(cookie ? { cookie } : {}) },
    body: json === undefined ? undefined : JSON.stringify(json),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e), headers: new Headers() }));
  const inhalt = roh ? new Uint8Array(await r.arrayBuffer()) : await r.text();
  (zeiten[was] ??= []).push(performance.now() - t);
  bytes += inhalt.length;
  if (!r.ok) fehler.push(`${was}: ${r.status} ${String(inhalt).slice(0, 160)}`);
  return { r, inhalt, daten: roh || !r.ok ? null : pfad.startsWith("/api/") ? JSON.parse(inhalt) : null };
}
const keks = (r, name) => r.headers.getSetCookie().map((c) => c.split(";")[0]).find((c) => c.startsWith(name));
const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
const zwischen = (a, b) => a + Math.random() * (b - a);

/** kleines PNG aus Zufallsfarben (lässt sich kaum packen – wie ein Foto) */
function png(b, h) {
  const roh = Buffer.alloc((b * 3 + 1) * h);
  for (let y = 0; y < h; y++) randomBytes(b * 3).copy(roh, y * (b * 3 + 1) + 1);
  const crc = (buf) => zlib.crc32(buf);
  const teil = (typ, daten) => {
    const kopf = Buffer.alloc(8);
    kopf.writeUInt32BE(daten.length, 0);
    kopf.write(typ, 4, "latin1");
    const ende = Buffer.alloc(4);
    ende.writeUInt32BE(crc(Buffer.concat([kopf.subarray(4), daten])) >>> 0, 0);
    return Buffer.concat([kopf, daten, ende]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(b, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), teil("IHDR", ihdr), teil("IDAT", zlib.deflateSync(roh, { level: 1 })), teil("IEND", Buffer.alloc(0))]).toString("base64")}`;
}
const FOTO = png(260, 180); // rund 140 KB, dazu ein Vorschaubild gleicher Größe beim Abgeben
const zettel = (i, text) => ({ id: `n${i}`, kind: "node", shape: "note", x: 220 * (i % 6), y: 220 * Math.floor(i / 6), w: 200, h: 200, text, fill: "gelb" });

// ── Vorbereitung ─────────────────────────────────────────────────────────────────────────────
const status = await ruf("Vorbereitung", "GET", "/api/schule/status");
const ein = status.daten.einrichtung
  ? await ruf("Vorbereitung", "POST", "/api/schule/einrichtung", { json: { code: CODE, schule: "Lasttest", kontakt: "ds@schule.example", name: "Frau Berger", login: "berger", passwort: PW } })
  : await ruf("Vorbereitung", "POST", "/api/schule/anmelden", { json: { login: "berger", passwort: PW } });
const lk = keks(ein.r, "lk=");
const tid = (i) => `aufglast${i}`;
const angelegt = await ruf("Vorbereitung", "POST", "/api/schule/auftraege", {
  cookie: lk,
  json: { titel: "Lasttest", klasse: "8a–d", raum: "zukunft", sprache: "en", aufgaben: [1, 2].map((i) => ({ id: tid(i), objekt: "modell", titel: `Task ${i}`, auftrag: "Write.", tipp: "", bearbeitung: i === 2 ? "whiteboard" : "text", woerter: 0, hilfe: null })), whiteboard: { an: true, vorlage: "leer", thema: "" }, modell: { an: true, szenario: "normal" }, aufbewahrung: 30 },
});
assert.deepEqual(fehler, [], "Vorbereitung");
const auftrag = angelegt.daten.auftrag;

// Alles, was der Browser für Seite und Raum holt: JS und CSS aus der Seite, dazu Modelle und Texturen
const seite = await ruf("Vorbereitung", "GET", `/a/${auftrag.code}`);
const statisch = [...new Set([...seite.inhalt.matchAll(/\/_next\/static\/[^"'\\ )]+/g)].map((m) => m[0]))];
console.log(`${N} Personen, ${DAUER / 1000} s Arbeit, ${statisch.length} Dateien je Seitenaufruf`);

let speicherMax = 0;
const uhr = process.env.LENGUINI_LAST_PID && setInterval(() => (speicherMax = Math.max(speicherMax, Number(execFileSync("ps", ["-o", "rss=", "-p", process.env.LENGUINI_LAST_PID]).toString()) / 1024)), 500);

// ── Alle auf einmal: beitreten und laden ─────────────────────────────────────────────────────
const t0 = performance.now();
const leute = await Promise.all(
  Array.from({ length: N }, async (_, i) => {
    await warte(zwischen(0, 4000));
    await ruf("Seite laden", "GET", `/a/${auftrag.code}`);
    // sechs Verbindungen je Browser
    const rest = [...statisch];
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        for (let u = rest.pop(); u; u = rest.pop()) await ruf("Datei laden", "GET", u, { roh: true });
      }),
    );
    const b = await ruf("Beitreten", "POST", `/api/schule/a/${auftrag.code}/beitreten`, { json: { name: `Kind ${i + 1}` } });
    return { i, cookie: keks(b.r, `sr_${auftrag.code}`), basis: {}, text: "", items: [] };
  }),
);
console.log(`Alle beigetreten nach ${((performance.now() - t0) / 1000).toFixed(1)} s`);
assert.ok(leute.every((p) => p.cookie), "alle sind beigetreten");

// ── Arbeiten ─────────────────────────────────────────────────────────────────────────────────
const ende = Date.now() + DAUER;
async function sichere(p, i, teile, was) {
  const q = (p.basis[i] ??= { tab: randomBytes(6).toString("hex"), at: 0 });
  const { daten } = await ruf(was, "PUT", `/api/schule/a/${auftrag.code}/aufgabe/${tid(i)}`, { cookie: p.cookie, json: { ...teile, basis: { text: q.at, board: q.at, tab: q.tab } } });
  if (daten) q.at = daten.ich.aufgaben[tid(i)]?.entwurf?.at ?? q.at;
  return daten;
}
const arbeit = (p) =>
  Promise.all([
    (async () => {
      while (Date.now() < ende) {
        await warte(zwischen(1500, 5000));
        p.text += ` Sentence ${p.text.length} of child ${p.i + 1}.`;
        await sichere(p, 1, { text: p.text }, "Text sichern");
      }
    })(),
    (async () => {
      while (Date.now() < ende) {
        await warte(zwischen(4000, 12000));
        p.items.push(zettel(p.items.length, `Idea ${p.items.length + 1} of child ${p.i + 1}`));
        // jede dritte Person hat ein Foto auf dem Whiteboard
        const doc = { v: 1, items: p.i % 3 ? p.items : [...p.items, { id: "foto", kind: "node", shape: "image", x: -400, y: 0, w: 260, h: 180, text: "", src: FOTO }] };
        p.board = JSON.stringify(doc);
        await sichere(p, 2, { board: p.board }, "Whiteboard sichern");
      }
    })(),
    (async () => {
      while (Date.now() < ende) {
        await warte(zwischen(8000, 15000)); // in echt alle 45 s
        await ruf("Stand abfragen", "GET", `/api/schule/a/${auftrag.code}/ich`, { cookie: p.cookie });
      }
    })(),
  ]);
const lehrkraft = async () => {
  while (Date.now() < ende) {
    await warte(3000); // in echt alle 30 s
    await ruf("Abgaben ansehen (Lehrkraft)", "GET", `/api/schule/auftraege/${auftrag.id}/abgaben`, { cookie: lk });
  }
};
await Promise.all([...leute.map(arbeit), lehrkraft(), lehrkraft()]);

// ── Es klingelt: alle geben gleichzeitig ab ──────────────────────────────────────────────────
await Promise.all(
  leute.map(async (p) => {
    await sichere(p, 1, { text: p.text, abgeben: true }, "Abgeben");
    p.board ??= JSON.stringify({ v: 1, items: [zettel(0, `Idea 1 of child ${p.i + 1}`)] });
    await sichere(p, 2, { board: p.board, bild: FOTO, abgeben: true }, "Abgeben (Whiteboard)");
  }),
);
const { daten: liste } = await ruf("Abgaben ansehen (Lehrkraft)", "GET", `/api/schule/auftraege/${auftrag.id}/abgaben`, { cookie: lk });
if (uhr) clearInterval(uhr);

// ── Ist alles da? ────────────────────────────────────────────────────────────────────────────
const da = liste.liste;
assert.equal(da.length, N, "alle Personen in der Liste");
for (const p of leute) {
  const x = da.find((y) => y.name === `Kind ${p.i + 1}`);
  assert.ok(x, `Kind ${p.i + 1}`);
  assert.equal(x.aufgaben[tid(1)].abgabe.text.trim(), p.text.trim(), `Text von Kind ${p.i + 1}`);
  assert.equal(x.aufgaben[tid(2)].status, "submitted");
  const { daten } = await ruf("Prüfung", "GET", `/api/schule/a/${auftrag.code}/aufgabe/${tid(2)}`, { cookie: p.cookie });
  assert.equal(JSON.parse(daten.board).items.filter((y) => y.shape === "note").length, JSON.parse(p.board).items.filter((y) => y.shape === "note").length, `Whiteboard von Kind ${p.i + 1}`);
}

// ── Ergebnis ─────────────────────────────────────────────────────────────────────────────────
const bei = (l, q) => l[Math.min(l.length - 1, Math.floor(l.length * q))];
console.log(`\n${"".padEnd(30)}${"Anzahl".padStart(8)}${"Mitte".padStart(9)}${"95 %".padStart(9)}${"längste".padStart(9)}   (ms)`);
for (const [was, l] of Object.entries(zeiten)) {
  if (was === "Vorbereitung" || was === "Prüfung") continue;
  l.sort((a, b) => a - b);
  console.log(`${was.padEnd(30)}${String(l.length).padStart(8)}${bei(l, 0.5).toFixed(0).padStart(9)}${bei(l, 0.95).toFixed(0).padStart(9)}${l.at(-1).toFixed(0).padStart(9)}`);
}
console.log(`\nÜbertragen: ${(bytes / 1e6).toFixed(0)} MB${speicherMax ? ` · Arbeitsspeicher des Servers bis ${speicherMax.toFixed(0)} MB` : ""}`);
if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler, zum Beispiel:\n  ${[...new Set(fehler)].slice(0, 8).join("\n  ")}`);
  process.exit(1);
}
console.log(`✔ ${N} Personen: jede Antwort und jedes Whiteboard vollständig angekommen`);
