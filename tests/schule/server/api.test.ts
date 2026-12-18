/**
 * Schnittstellen des Schulservers gegen einen laufenden Produktions-Build (starten.mjs startet ihn
 * mit leerem Datenordner): Einrichtung, Rechte, CSRF, Uploads, Pfade, Drosselung, Cookies,
 * Kopfzeilen, Löschen.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { BASIS, EINRICHTUNGSCODE, Klient } from "./klient";
import { MINI_PDF, MINI_PNG, boardMit } from "../hilfe";

const PW = "ein-langes-passwort";
const admin = new Klient();
const kollegin = new Klient();
const mia = new Klient();
const ben = new Klient();
const fremd = new Klient();

type Auftrag = { id: string; code: string; aufgaben: { id: string; titel: string; objekt: string }[]; dateien: { id: string; name: string }[]; offen: boolean };
let a: Auftrag;

test("Server läuft im Schulmodus", { skip: !BASIS }, async () => {
  const s = await fremd.get<{ einrichtung: boolean; lehrkraft: unknown; adresse: string | null }>("/api/schule/status");
  assert.equal(s.status, 200);
  assert.equal(s.daten.einrichtung, true);
  assert.equal(s.kopf.get("cache-control"), "no-store");
  // feste Adresse für Links und QR-Codes (LENGUINI_ADRESSE), nur der Ursprung
  assert.equal(s.daten.adresse, process.env.LENGUINI_TEST_ADRESSE ?? null);
});

test("Kopfzeilen: CSP, kein Einbetten, keine Referrer, nicht in Suchmaschinen", { skip: !BASIS }, async () => {
  for (const p of ["/", "/lehrkraft", "/datenschutz", "/a/abcdefgh"]) {
    const r = await fetch(BASIS + p);
    assert.ok([200, 404].includes(r.status), p);
    const csp = r.headers.get("content-security-policy") ?? "";
    assert.match(csp, /default-src 'self'/, p);
    assert.match(csp, /frame-ancestors 'self'/, p);
    assert.doesNotMatch(csp, /https?:\/\//, `${p}: keine fremden Quellen`);
    assert.equal(r.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(r.headers.get("referrer-policy"), "no-referrer");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.match(r.headers.get("x-robots-tag") ?? "", /noindex/);
    assert.equal(r.headers.get("x-powered-by"), null);
    const html = await r.text();
    assert.doesNotMatch(html, /googletagmanager|google-analytics|vercel-insights|plausible|mapbox|fonts\.googleapis/i, `${p}: nichts von Dritten`);
  }
  const robots = await (await fetch(`${BASIS}/robots.txt`)).text();
  assert.match(robots, /Disallow: \//);
});

test("lenguini.com-Seiten und das Bücherregal gibt es auf dem Schulserver nicht", { skip: !BASIS }, async () => {
  for (const p of ["/deutsch", "/englisch", "/agb", "/impressum", "/widerruf"]) assert.equal((await fetch(BASIS + p)).status, 404, p);
  assert.equal((await fetch(`${BASIS}/api/regal/zukunft`)).status, 404);
  assert.equal((await fremd.post("/api/regal", { password: "x" })).status, 404);
});

test("CSRF: schreibende Anfragen nur von der eigenen Seite", { skip: !BASIS }, async () => {
  const body = { code: EINRICHTUNGSCODE, schule: "S", kontakt: "k", name: "X", login: "angreifer", passwort: PW };
  assert.equal((await fremd.post("/api/schule/einrichtung", body, { herkunft: "fremd" })).status, 403);
  assert.equal((await fremd.post("/api/schule/einrichtung", body, { herkunft: "keine" })).status, 403);
  assert.equal((await fremd.post("/api/schule/einrichtung", { ...body, code: "falsch" })).status, 400);
});

test("Ersteinrichtung und Cookie der Lehrkraft", { skip: !BASIS }, async () => {
  const r = await admin.post<{ lehrkraft: { admin: boolean } }>("/api/schule/einrichtung", { code: EINRICHTUNGSCODE, schule: "Testschule", kontakt: "Datenschutz: ds@schule.example", name: "Frau Berger", login: "berger", passwort: PW });
  assert.equal(r.status, 200);
  assert.equal(r.daten.lehrkraft.admin, true);
  const c = r.cookies.find((x) => x.startsWith("lk="))!;
  assert.match(c, /HttpOnly/i);
  assert.match(c, /SameSite=Strict/i);
  assert.match(c, /Path=\//);
  assert.doesNotMatch(c, /Max-Age/i, "ohne „angemeldet bleiben“ nur Sitzungscookie");
  assert.equal((await fremd.post("/api/schule/einrichtung", { code: EINRICHTUNGSCODE, schule: "S", kontakt: "k", name: "X", login: "zweiter", passwort: PW })).status, 400);
  const s = await fremd.get<{ einrichtung: boolean; schule: string; lehrkraft: unknown }>("/api/schule/status");
  assert.equal(s.daten.einrichtung, false);
  assert.equal(s.daten.schule, "Testschule");
  assert.equal(s.daten.lehrkraft, null);
});

test("Kollegin einladen und registrieren", { skip: !BASIS }, async () => {
  const e = await admin.post<{ einladung: string }>("/api/schule/kollegium");
  assert.equal(e.status, 200);
  assert.equal((await fremd.get<{ gueltig: boolean }>(`/api/schule/registrieren?einladung=${e.daten.einladung}`)).daten.gueltig, true);
  const r = await kollegin.post("/api/schule/registrieren", { einladung: e.daten.einladung, name: "Herr Okafor", login: "okafor", passwort: PW });
  assert.equal(r.status, 200);
  assert.equal((await fremd.post("/api/schule/registrieren", { einladung: e.daten.einladung, name: "X", login: "xxx", passwort: PW })).status, 400);
  assert.equal((await kollegin.get("/api/schule/kollegium")).status, 403, "nur die Verwaltung sieht das Kollegium");
});

test("Auftrag anlegen, Material hochladen", { skip: !BASIS }, async () => {
  assert.equal((await fremd.post("/api/schule/auftraege", {})).status, 401);
  const r = await admin.post<{ auftrag: Auftrag }>("/api/schule/auftraege", {
    titel: "Die Stadt der Zukunft",
    klasse: "8a",
    raum: "zukunft",
    sprache: "en",
    aufgaben: [
      { id: "aufgabeA1", objekt: "modell", titel: "Build", auftrag: "Build a green city.", tipp: "", bearbeitung: "modell", woerter: 0, hilfe: null },
      { id: "aufgabeA2", objekt: "modell", titel: "Write", auftrag: "Describe your city.", tipp: "Use the future tense.", bearbeitung: "text", woerter: 80, hilfe: { titel: "Schreiben", auftrag: "Beschreibe deine Stadt.", tipp: "" } },
      { id: "aufgabeA3", objekt: "modell", titel: "Map", auftrag: "Mind map.", tipp: "", bearbeitung: "whiteboard", woerter: 0, hilfe: null },
    ],
    whiteboard: { an: true, vorlage: "mindmap", thema: "My city" },
    modell: { an: true, szenario: "normal" },
    offen: true,
    bis: null,
    aufbewahrung: 90,
  });
  assert.equal(r.status, 201, JSON.stringify(r.daten));
  a = r.daten.auftrag;
  const hoch = (inhalt: BodyInit, name: string, wer = admin) => wer.anfrage<{ auftrag: Auftrag; fehler?: string }>("POST", `/api/schule/auftraege/${a.id}/dateien`, { roh: inhalt, kopf: { "content-type": "application/pdf", "x-dateiname": encodeURIComponent(name) } });
  const ok = await hoch(new Uint8Array(MINI_PDF), "Arbeitsblatt Ü1.pdf");
  assert.equal(ok.status, 201);
  assert.equal(ok.daten.auftrag.dateien[0].name, "Arbeitsblatt Ü1.pdf");
  a = ok.daten.auftrag;
  assert.equal((await hoch(new Uint8Array(Buffer.from("<html><script>alert(1)</script></html>".repeat(5))), "boese.pdf")).status, 400);
  assert.equal((await hoch(new Uint8Array(MINI_PDF), "x.pdf", kollegin)).status, 400, "fremder Auftrag");
  const gross = await hoch(new Uint8Array(21 * 1024 * 1024), "gross.pdf");
  assert.ok([400, 413].includes(gross.status), `zu groß: ${gross.status}`);
});

test("Rechte: andere Lehrkräfte sehen fremde Aufträge nicht", { skip: !BASIS }, async () => {
  assert.equal((await kollegin.get(`/api/schule/auftraege/${a.id}`)).status, 404);
  assert.equal((await kollegin.get(`/api/schule/auftraege/${a.id}/abgaben`)).status, 404);
  assert.equal((await kollegin.put(`/api/schule/auftraege/${a.id}`, { titel: "x", raum: "zukunft", sprache: "en" })).status, 400);
  assert.equal((await kollegin.delete(`/api/schule/auftraege/${a.id}`)).status, 400);
  assert.equal((await kollegin.get(`/api/schule/auftraege/${a.id}/dateien/${a.dateien[0].id}`)).status, 404);
  assert.equal((await kollegin.get(`/api/schule/a/${a.code}/datei/${a.dateien[0].id}`)).status, 401);
  assert.deepEqual((await kollegin.get<{ liste: unknown[] }>("/api/schule/auftraege")).daten.liste, []);
  assert.equal((await fremd.get(`/api/schule/auftraege/${a.id}`)).status, 401);
});

test("Pfade: keine Ausbrüche aus dem Datenordner", { skip: !BASIS }, async () => {
  for (const p of [`/api/schule/auftraege/..%2F..%2Fetc%2Fpasswd`, `/api/schule/a/${a.code}/datei/..%2F..%2Flehrkraefte`, `/api/schule/a/..%2F..%2Fx`, `/api/schule/auftraege/${a.id}/dateien/..%2F${a.id}`]) {
    const r = await admin.get(p);
    assert.ok([400, 401, 404].includes(r.status), `${p}: ${r.status}`);
    assert.doesNotMatch(JSON.stringify(r.daten), /scrypt|"hash"|"tokens"/);
  }
});

test("Lernende: beitreten, Cookie, öffentliche Ansicht ohne Interna", { skip: !BASIS }, async () => {
  const o = await mia.get<{ auftrag: Record<string, unknown>; ich: unknown; vorschau: boolean }>(`/api/schule/a/${a.code.toUpperCase()}`);
  assert.equal(o.status, 200);
  assert.equal(o.daten.ich, null);
  assert.equal(o.daten.vorschau, false);
  assert.equal(o.daten.auftrag.lehrkraft, "Frau Berger");
  assert.doesNotMatch(JSON.stringify(o.daten), /"lk"|"id":"[^"]*","code"|aktiv"/);
  assert.equal((await admin.get<{ vorschau: boolean }>(`/api/schule/a/${a.code}`)).daten.vorschau, true);
  assert.equal((await mia.get(`/api/schule/a/${a.code}/datei/${a.dateien[0].id}`)).status, 401, "Material erst nach dem Beitreten");

  const r = await mia.post<{ ich: { id: string; name: string }; weiter: string }>(`/api/schule/a/${a.code}/beitreten`, { name: "Mia" });
  assert.equal(r.status, 201);
  assert.match(r.daten.weiter, /^[a-z2-9]{10}$/);
  const c = r.cookies.find((x) => x.startsWith(`sr_${a.code}=`))!;
  assert.match(c, /HttpOnly/i);
  assert.match(c, /SameSite=Strict/i);
  assert.match(c, /Max-Age=15552000/);
  const geteilt = await ben.post<{ weiter: string }>(`/api/schule/a/${a.code}/beitreten`, { name: "Ben", geteilt: true });
  assert.equal(geteilt.status, 201);
  assert.doesNotMatch(geteilt.cookies.find((x) => x.startsWith("sr_"))!, /Max-Age|Expires/i, "geteiltes Gerät: nur bis zum Schließen");
  const pdf = await fetch(`${BASIS}/api/schule/a/${a.code}/datei/${a.dateien[0].id}`, { headers: { cookie: `sr_${a.code}=${mia.cookies.get(`sr_${a.code}`)}` } });
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  assert.match(pdf.headers.get("cache-control") ?? "", /no-store/);
});

test("Lernende: Entwurf, Abgabe, Rückmeldung – die Lehrkraft sieht keine Entwürfe", { skip: !BASIS }, async () => {
  const [t1, t2, t3] = a.aufgaben;
  assert.equal((await fremd.put(`/api/schule/a/${a.code}/aufgabe/${t2.id}`, { text: "x" })).status, 401);
  assert.equal((await mia.put(`/api/schule/a/${a.code}/aufgabe/${t2.id}`, { text: "My city is green." })).status, 200);
  assert.equal((await mia.put(`/api/schule/a/${a.code}/aufgabe/${t3.id}`, { board: boardMit(3) })).status, 200);
  assert.equal((await mia.get<{ board: string }>(`/api/schule/a/${a.code}/aufgabe/${t3.id}`)).daten.board, boardMit(3));
  assert.equal((await ben.get<{ board: string | null }>(`/api/schule/a/${a.code}/aufgabe/${t3.id}`)).daten.board, null, "nur das eigene Whiteboard");

  let l = await admin.get<{ liste: { name: string; aufgaben: Record<string, { status: string; abgabe: unknown; arbeitet: boolean }> }[] }>(`/api/schule/auftraege/${a.id}/abgaben`);
  const m = l.daten.liste.find((x) => x.name === "Mia")!;
  assert.equal(m.aufgaben[t2.id].abgabe, null);
  assert.equal(m.aufgaben[t2.id].arbeitet, true);
  assert.doesNotMatch(JSON.stringify(l.daten), /My city is green|entwurf|tokens|weiter/);

  assert.equal((await mia.put(`/api/schule/a/${a.code}/aufgabe/${t1.id}`, { abgeben: true })).status, 400, "leer");
  assert.equal((await mia.put(`/api/schule/a/${a.code}/aufgabe/${t1.id}`, { modell: { titel: "Stadtmodell", zeilen: ["Grün: 60 %"] }, abgeben: true })).status, 200);
  assert.equal((await mia.put(`/api/schule/a/${a.code}/aufgabe/${t2.id}`, { abgeben: true })).status, 200);
  const bild = `data:image/png;base64,${MINI_PNG.toString("base64")}`;
  assert.equal((await mia.put(`/api/schule/a/${a.code}/aufgabe/${t3.id}`, { bild, abgeben: true })).status, 200);

  l = await admin.get(`/api/schule/auftraege/${a.id}/abgaben`);
  const m2 = l.daten.liste.find((x) => x.name === "Mia")! as unknown as { id: string; aufgaben: Record<string, { status: string; abgabe: { text: string; bild: boolean } }> };
  assert.equal(m2.aufgaben[t2.id].status, "submitted");
  assert.equal(m2.aufgaben[t2.id].abgabe.text, "My city is green.");
  assert.equal(m2.aufgaben[t3.id].abgabe.bild, true);
  const png = await admin.get(`/api/schule/auftraege/${a.id}/abgaben/${m2.id}/bild/${t3.id}`);
  assert.equal(png.status, 200);
  assert.equal(png.kopf.get("content-type"), "image/png");
  assert.equal((await kollegin.get(`/api/schule/auftraege/${a.id}/abgaben/${m2.id}/bild/${t3.id}`)).status, 404);

  assert.equal((await admin.patch(`/api/schule/auftraege/${a.id}/abgaben/${m2.id}`, { aufgabe: t2.id, status: "revise", text: "Add two more sentences." })).status, 200);
  assert.equal((await kollegin.patch(`/api/schule/auftraege/${a.id}/abgaben/${m2.id}`, { aufgabe: t2.id, status: "approved" })).status, 404);
  const ich = await mia.get<{ ich: { aufgaben: Record<string, { status: string; rueckmeldung: { text: string } }> } }>(`/api/schule/a/${a.code}/ich`);
  assert.equal(ich.daten.ich.aufgaben[t2.id].status, "revise");
  assert.equal(ich.daten.ich.aufgaben[t2.id].rueckmeldung.text, "Add two more sentences.");
  assert.equal((await admin.patch(`/api/schule/auftraege/${a.id}/abgaben/${m2.id}`, { aufgabe: t1.id, status: "approved", text: "" })).status, 200);
  assert.equal((await mia.put(`/api/schule/a/${a.code}/aufgabe/${t1.id}`, { text: "nachträglich" })).status, 400, "bestanden = abgeschlossen");
});

test("Weiterarbeiten auf einem zweiten Gerät; neuer Code durch die Lehrkraft", { skip: !BASIS }, async () => {
  const zweit = new Klient();
  assert.equal((await zweit.post(`/api/schule/a/${a.code}/beitreten`, { weiter: "falsch12345" })).status, 400);
  const l = await admin.get<{ liste: { id: string; name: string }[] }>(`/api/schule/auftraege/${a.id}/abgaben`);
  const miaId = l.daten.liste.find((x) => x.name === "Mia")!.id;
  const neu = await admin.post<{ weiter: string }>(`/api/schule/auftraege/${a.id}/abgaben/${miaId}`);
  const r = await zweit.post<{ ich: { name: string } }>(`/api/schule/a/${a.code}/beitreten`, { weiter: neu.daten.weiter.toUpperCase() });
  assert.equal(r.status, 200);
  assert.equal(r.daten.ich.name, "Mia");
  assert.equal((await zweit.get<{ board: string }>(`/api/schule/a/${a.code}/aufgabe/${a.aufgaben[2].id}`)).daten.board, boardMit(3));
  // Abmelden betrifft nur dieses Gerät
  assert.equal((await zweit.post(`/api/schule/a/${a.code}/ich`)).status, 200);
  assert.equal((await zweit.get(`/api/schule/a/${a.code}/ich`)).status, 401);
  assert.equal((await mia.get(`/api/schule/a/${a.code}/ich`)).status, 200);
});

test("Geschlossener Auftrag: kein Beitritt, keine Abgabe", { skip: !BASIS }, async () => {
  const voll = (await admin.get<{ auftrag: Auftrag & Record<string, unknown> }>(`/api/schule/auftraege/${a.id}`)).daten.auftrag;
  const { titel, klasse, raum, sprache, aufgaben, whiteboard, modell, bis, aufbewahrung } = voll;
  assert.equal((await admin.put(`/api/schule/auftraege/${a.id}`, { titel, klasse, raum, sprache, aufgaben, whiteboard, modell, bis, aufbewahrung, offen: false })).status, 200);
  assert.equal((await new Klient().post(`/api/schule/a/${a.code}/beitreten`, { name: "Spät" })).status, 403);
  assert.equal((await mia.put(`/api/schule/a/${a.code}/aufgabe/${a.aufgaben[1].id}`, { text: "neu", abgeben: true })).status, 400);
  assert.equal((await mia.put(`/api/schule/a/${a.code}/aufgabe/${a.aufgaben[1].id}`, { text: "Entwurf geht" })).status, 200);
  assert.equal((await admin.put(`/api/schule/auftraege/${a.id}`, { titel, klasse, raum, sprache, aufgaben, whiteboard, modell, bis, aufbewahrung, offen: true })).status, 200);
});

test("Ungültige Anfragen: kaputtes JSON, zu groß, unbekannte Felder", { skip: !BASIS }, async () => {
  assert.equal((await admin.anfrage("POST", "/api/schule/auftraege", { roh: "{kaputt", kopf: { "content-type": "application/json" } })).status, 400);
  assert.equal((await admin.anfrage("POST", "/api/schule/auftraege", { roh: JSON.stringify({ titel: "x".repeat(300 * 1024) }), kopf: { "content-type": "application/json" } })).status, 400);
  assert.equal((await admin.post("/api/schule/auftraege", [1, 2])).status, 400);
  const r = await admin.post<{ fehler: string }>("/api/schule/auftraege", { titel: "T", raum: "zukunft", sprache: "en", aufgaben: [{ id: "x1234", objekt: "gibtsnicht", titel: "t", auftrag: "a" }] });
  assert.equal(r.status, 400);
  assert.match(r.daten.fehler, /Gegenstand/);
});

test("Passwort-Link der Verwaltung", { skip: !BASIS }, async () => {
  const liste = (await admin.get<{ liste: { id: string; login: string }[] }>("/api/schule/kollegium")).daten.liste;
  const ok = liste.find((l) => l.login === "okafor")!;
  assert.equal((await kollegin.post(`/api/schule/kollegium/${ok.id}`)).status, 403);
  const l = await admin.post<{ link: string }>(`/api/schule/kollegium/${ok.id}`);
  assert.equal((await fremd.get<{ gueltig: boolean; login: string }>(`/api/schule/passwort?link=${l.daten.link}`)).daten.login, "okafor");
  const neu = new Klient();
  assert.equal((await neu.post("/api/schule/passwort", { link: l.daten.link, passwort: "neues-langes-passwort" })).status, 200);
  assert.equal((await neu.get<{ lehrkraft: { login: string } }>("/api/schule/ich")).daten.lehrkraft.login, "okafor");
  assert.equal((await kollegin.get("/api/schule/ich")).status, 401, "alte Sitzung beendet");
  assert.equal((await neu.post("/api/schule/passwort", { link: l.daten.link, passwort: "noch-ein-passwort" })).status, 400);
});

test("Konsole: Passwort-Link, wenn die Verwaltung ihr eigenes vergessen hat", { skip: !BASIS || !process.env.LENGUINI_TEST_DATEN }, async () => {
  // wie im Container: node scripts/schule.mjs passwort <benutzername>
  const { execFileSync } = await import("node:child_process");
  const aus = execFileSync(process.execPath, ["scripts/schule.mjs", "passwort", "Berger"], { encoding: "utf8", env: { ...process.env, LENGUINI_DATEN: process.env.LENGUINI_TEST_DATEN, LENGUINI_ADRESSE: process.env.LENGUINI_TEST_ADRESSE } });
  const m = aus.match(/(https?:\/\/\S+)\/lehrkraft#zuruecksetzen=([\w-]+)/);
  assert.ok(m, aus);
  assert.equal(m[1], process.env.LENGUINI_TEST_ADRESSE);
  // der laufende Server kennt den Link sofort (kein Zwischenspeicher für Konten und Links)
  assert.equal((await fremd.get<{ gueltig: boolean; login: string }>(`/api/schule/passwort?link=${m[2]}`)).daten.login, "berger");
  const neu = new Klient();
  assert.equal((await neu.post("/api/schule/passwort", { link: m[2], passwort: "verwaltung-neu-123" })).status, 200);
  assert.equal((await neu.get<{ lehrkraft: { admin: boolean } }>("/api/schule/ich")).daten.lehrkraft.admin, true);
  assert.equal((await admin.get("/api/schule/ich")).status, 401, "alte Sitzung beendet");
  // für die folgenden Tests wieder anmelden
  assert.equal((await admin.post("/api/schule/anmelden", { login: "berger", passwort: "verwaltung-neu-123" })).status, 200);
  // unbekannter Benutzername: Hinweis statt Link
  assert.throws(() => execFileSync(process.execPath, ["scripts/schule.mjs", "passwort", "niemand"], { encoding: "utf8", stdio: "pipe", env: { ...process.env, LENGUINI_DATEN: process.env.LENGUINI_TEST_DATEN } }));
});

test("Recht auf Löschung: Lernende löschen ihre Daten selbst", { skip: !BASIS }, async () => {
  const r = await ben.delete(`/api/schule/a/${a.code}/ich`);
  assert.equal(r.status, 200);
  assert.ok(r.cookies.some((c) => c.startsWith(`sr_${a.code}=;`) && /Max-Age=0/i.test(c)));
  assert.equal((await ben.get(`/api/schule/a/${a.code}/ich`)).status, 401);
  const l = await admin.get<{ liste: { name: string }[] }>(`/api/schule/auftraege/${a.id}/abgaben`);
  assert.deepEqual(l.daten.liste.map((x) => x.name), ["Mia"]);
});

test("Auftrag kopieren und löschen; Abmelden", { skip: !BASIS }, async () => {
  const k = await admin.post<{ auftrag: Auftrag }>(`/api/schule/auftraege/${a.id}/kopie`);
  assert.equal(k.status, 201);
  assert.equal(k.daten.auftrag.dateien.length, 1);
  assert.notEqual(k.daten.auftrag.code, a.code);
  assert.equal((await admin.delete(`/api/schule/auftraege/${k.daten.auftrag.id}`)).status, 200);
  assert.equal((await new Klient().get(`/api/schule/a/${k.daten.auftrag.code}`)).status, 404);
  assert.equal((await admin.post("/api/schule/abmelden")).status, 200);
  assert.equal((await admin.get("/api/schule/ich")).status, 401);
});

// zuletzt: danach ist 127.0.0.1 für Code-Abfragen eine Weile gesperrt
test("Drosselung: falsche Codes – auch mit erfundenen Adressen", { skip: !BASIS }, async () => {
  const k = new Klient();
  let gesperrt = 0;
  for (let i = 0; i < 310; i++) {
    k.ip = `10.0.${i % 250}.${Math.floor(i / 250) + 1}`; // erfundene X-Forwarded-For-Adresse – zählt nicht
    const r = await k.get(`/api/schule/a/zz${String(i).padStart(6, "2")}`);
    if (r.status === 429) gesperrt++;
  }
  // ab dem 301. Fehlversuch (frühere Tests haben schon ein, zwei falsche Codes abgefragt) – trotz
  // wechselnder erfundener Adressen
  assert.ok(gesperrt >= 10 && gesperrt <= 15, `gesperrt: ${gesperrt}`);
  assert.equal((await k.get(`/api/schule/a/${a.code}`)).status, 429, "dieses Gerät ist vorerst gesperrt");
});

test("Drosselung: Anmeldung je Konto", { skip: !BASIS }, async () => {
  const k = new Klient();
  const status: number[] = [];
  for (let i = 0; i < 12; i++) status.push((await k.post("/api/schule/anmelden", { login: "okafor", passwort: `falsch-${i}-falsch` })).status);
  assert.deepEqual(status.slice(0, 10), Array(10).fill(401));
  assert.equal(status[10], 429);
  assert.equal((await k.post("/api/schule/anmelden", { login: "okafor", passwort: PW })).status, 429, "auch richtig erst nach der Wartezeit");
});
