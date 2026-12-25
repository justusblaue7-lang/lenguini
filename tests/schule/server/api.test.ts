/**
 * Schnittstellen des Schulservers gegen einen laufenden Produktions-Build (starten.mjs startet ihn
 * mit leerem Datenordner): Einrichtung, Rechte, CSRF, Uploads, Pfade, Drosselung, Cookies,
 * Kopfzeilen, Löschen.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { connect } from "node:net";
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

type Inhalt = Auftrag & Record<string, unknown> & { stand: number; titel: string };
type IchAntwort = { ich: { id: string; aufgaben: Record<string, { status: string; entwurf: { text: string; textAt: number; boardAt: number; hatBoard: boolean } | null }> }; konflikt?: string[]; fortgesetzt?: string[]; fehler?: string };
/** Was die Seite der Lehrkraft beim Speichern schickt */
const inhaltVon = (x: Inhalt) => {
  const { titel, klasse, raum, sprache, aufgaben, whiteboard, modell, offen, bis, aufbewahrung } = x as Record<string, unknown>;
  return { titel, klasse, raum, sprache, aufgaben, whiteboard, modell, offen, bis, aufbewahrung };
};
const holeAuftrag = async () => (await admin.get<{ auftrag: Inhalt }>(`/api/schule/auftraege/${a.id}`)).daten.auftrag;

test("Zwei Fenster der Lehrkraft: Das ältere überschreibt nichts", { skip: !BASIS }, async () => {
  const start = await holeAuftrag();
  const speichere = (titel: string, stand: number, fenster: string) =>
    admin.put<{ auftrag: Inhalt; konflikt?: string[] }>(`/api/schule/auftraege/${a.id}`, { ...inhaltVon(start), titel }, { kopf: { "x-stand": String(stand), "x-fenster": fenster } });
  const a1 = await speichere("Fenster A", start.stand, "fensterA.1");
  assert.equal(a1.status, 200);
  assert.equal(a1.daten.auftrag.stand, start.stand + 1);
  const b1 = await speichere("Fenster B", start.stand, "fensterB.1");
  assert.equal(b1.status, 409);
  assert.deepEqual(b1.daten.konflikt, ["auftrag"]);
  assert.equal(b1.daten.auftrag.titel, "Fenster A", "die andere Fassung kommt gleich mit");
  assert.equal((await holeAuftrag()).titel, "Fenster A");
  // Antwort auf A1 ging im Netz verloren: A schickt mit der alten Version weiter und wird erkannt
  assert.equal((await speichere("Fenster A, weiter", start.stand, "fensterA.2")).status, 200);
  // eine verspätete ältere Anfrage von A überschreibt nichts
  assert.equal((await speichere("Fenster A", start.stand, "fensterA.1")).status, 409);
  // B hat sich entschieden: auf der angezeigten Version aufbauen
  const stand = (await holeAuftrag()).stand;
  assert.equal((await speichere("Fenster B", stand, "fensterB.2")).status, 200);
  // unsinnige Angaben zählen nicht als Fenster
  assert.equal((await speichere("x", stand, "<script>.9")).status, 409);
  assert.equal((await admin.put(`/api/schule/auftraege/${a.id}`, inhaltVon(start))).status, 200);
});

test("Material ordnen und umbenennen – unabhängig vom Speichern des Inhalts", { skip: !BASIS }, async () => {
  const x = await holeAuftrag();
  const [d] = x.dateien;
  const r = await admin.put<{ auftrag: Inhalt }>(`/api/schule/auftraege/${a.id}/dateien`, { dateien: [{ id: "gibtsnicht", name: "x" }, { id: d.id, name: "Wortschatz Unit 5.pdf" }] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.daten.auftrag.dateien.map((y) => [y.id, y.name]), [[d.id, "Wortschatz Unit 5.pdf"]]);
  assert.equal(r.daten.auftrag.stand, x.stand, "zählt nicht als Änderung am Inhalt");
  assert.equal((await kollegin.put(`/api/schule/auftraege/${a.id}/dateien`, { dateien: [{ id: d.id, name: "fremd" }] })).status, 400);
  assert.equal((await admin.put(`/api/schule/auftraege/${a.id}/dateien`, { dateien: "x" })).status, 400);
  // Dateien im Inhalt werden übergangen
  assert.equal((await admin.put(`/api/schule/auftraege/${a.id}`, { ...inhaltVon(x), dateien: [] })).status, 200);
  assert.equal((await holeAuftrag()).dateien.length, 1);
});

test("Unfertige Aufgaben werden gespeichert, Lernende sehen sie erst mit Arbeitsauftrag (der Titel ist freiwillig)", { skip: !BASIS }, async () => {
  const x = await holeAuftrag();
  const halb = { id: "aufgabeA4", objekt: "modell", titel: "Noch ohne Auftrag", auftrag: "", tipp: "", bearbeitung: "text", woerter: 0, hilfe: null };
  const sieht = async () => (await mia.get<{ auftrag: Auftrag }>(`/api/schule/a/${a.code}`)).daten.auftrag.aufgaben.map((t) => t.id);
  assert.equal((await admin.put(`/api/schule/auftraege/${a.id}`, { ...inhaltVon(x), aufgaben: [...x.aufgaben, halb] })).status, 200);
  assert.equal((await holeAuftrag()).aufgaben.length, 4);
  assert.deepEqual(await sieht(), ["aufgabeA1", "aufgabeA2", "aufgabeA3"]);
  assert.equal((await admin.put(`/api/schule/auftraege/${a.id}`, { ...inhaltVon(x), aufgaben: [...x.aufgaben, { ...halb, titel: "", auftrag: "Fertig, auch ohne Titel" }] })).status, 200);
  assert.deepEqual(await sieht(), ["aufgabeA1", "aufgabeA2", "aufgabeA3", "aufgabeA4"]);
  assert.equal((await admin.put(`/api/schule/auftraege/${a.id}`, inhaltVon(x))).status, 200);
});

test("Zwei Geräte: Der ältere Stand überschreibt nichts", { skip: !BASIS }, async () => {
  const handy = new Klient();
  const laptop = new Klient();
  const r = await handy.post<{ ich: { id: string }; weiter: string }>(`/api/schule/a/${a.code}/beitreten`, { name: "Noor" });
  await laptop.post(`/api/schule/a/${a.code}/beitreten`, { weiter: r.daten.weiter });
  const [, t2, t3] = a.aufgaben;
  const sende = (wer: Klient, tid: string, d: object) => wer.put<IchAntwort>(`/api/schule/a/${a.code}/aufgabe/${tid}`, { person: r.daten.ich.id, ...d });

  const h1 = await sende(handy, t2.id, { text: "Vom Handy.", basis: { text: 0, tab: "handy01" } });
  assert.equal(h1.status, 200);
  const at1 = h1.daten.ich.aufgaben[t2.id].entwurf!.textAt;
  assert.equal((await sende(laptop, t2.id, { text: "Vom Handy. Vom Laptop.", basis: { text: at1, tab: "laptop1" } })).status, 200);
  // der alte Tab auf dem Handy kennt nur seine eigene Fassung
  const h2 = await sende(handy, t2.id, { text: "Vom Handy. Noch etwas.", basis: { text: at1, tab: "handy01" } });
  assert.equal(h2.status, 409);
  assert.deepEqual(h2.daten.konflikt, ["text"]);
  assert.equal(h2.daten.ich.aufgaben[t2.id].entwurf!.text, "Vom Handy. Vom Laptop.", "die neuere Fassung kommt zum Vergleichen mit");
  // auch nicht beim Abgeben
  assert.equal((await sende(handy, t2.id, { text: "Vom Handy. Noch etwas.", abgeben: true, basis: { text: at1, tab: "handy01" } })).status, 409);
  assert.equal((await handy.get<IchAntwort>(`/api/schule/a/${a.code}/ich`)).daten.ich.aufgaben[t2.id].status, "open");
  // was schon auf dem Server lag und seither fortgesetzt wurde, ist keine zweite Fassung: Die neuere kommt zurück
  const h3 = await sende(handy, t2.id, { text: "Vom Handy.", basis: { text: 0, tab: "handy01" } });
  assert.equal(h3.status, 409);
  assert.deepEqual([h3.daten.konflikt, h3.daten.fortgesetzt], [[], ["text"]]);
  assert.equal(h3.daten.ich.aufgaben[t2.id].entwurf!.text, "Vom Handy. Vom Laptop.");
  // gleicher Inhalt ist kein Konflikt
  assert.equal((await sende(handy, t2.id, { text: "Vom Handy. Vom Laptop.", basis: { text: at1, tab: "handy01" } })).status, 200);

  // Whiteboard: mit Version; nur das Whiteboard steht im Konflikt
  assert.equal((await sende(handy, t3.id, { board: boardMit(2), basis: { board: 0, tab: "handy01" } })).status, 200);
  const b1 = (await laptop.get<{ board: string; at: number }>(`/api/schule/a/${a.code}/aufgabe/${t3.id}?person=${r.daten.ich.id}`)).daten;
  assert.equal(b1.board, boardMit(2));
  assert.ok(b1.at > 0);
  assert.equal((await sende(laptop, t3.id, { board: boardMit(4), basis: { board: b1.at, tab: "laptop1" } })).status, 200);
  const alt = await sende(handy, t3.id, { board: boardMit(3), basis: { board: b1.at, tab: "handy01" } });
  assert.equal(alt.status, 409);
  assert.deepEqual(alt.daten.konflikt, ["board"]);
  assert.equal((await laptop.get<{ board: string }>(`/api/schule/a/${a.code}/aufgabe/${t3.id}`)).daten.board, boardMit(4));
  assert.equal((await handy.delete(`/api/schule/a/${a.code}/ich`)).status, 200);
});

test("Geteiltes Gerät: Ein alter Tab speichert, meldet ab und löscht nicht für die nächste Person", { skip: !BASIS }, async () => {
  const ipad = new Klient();
  const t2 = a.aufgaben[1];
  const lea = (await ipad.post<{ ich: { id: string } }>(`/api/schule/a/${a.code}/beitreten`, { name: "Lea", geteilt: true })).daten.ich.id;
  // ohne Abmelden: Tom meldet sich im zweiten Tab an, das Cookie gehört jetzt Tom
  const tom = (await ipad.post<{ ich: { id: string } }>(`/api/schule/a/${a.code}/beitreten`, { name: "Tom", geteilt: true })).daten.ich.id;
  assert.notEqual(lea, tom);
  const pfad = `/api/schule/a/${a.code}`;
  assert.equal((await ipad.put(`${pfad}/aufgabe/${t2.id}`, { text: "von Lea", person: lea })).status, 401);
  assert.equal((await ipad.get(`${pfad}/aufgabe/${t2.id}?person=${lea}`)).status, 401);
  assert.equal((await ipad.post(`${pfad}/ich?person=${lea}`)).status, 401);
  assert.equal((await ipad.delete(`${pfad}/ich?person=${lea}`)).status, 401);
  const ich = await ipad.get<IchAntwort>(`${pfad}/ich`);
  assert.equal(ich.status, 200, "Tom ist noch angemeldet");
  assert.equal(ich.daten.ich.id, tom);
  assert.deepEqual(ich.daten.ich.aufgaben, {}, "nichts von Lea unter Toms Namen");
  assert.equal((await ipad.delete(`${pfad}/ich?person=${tom}`)).status, 200);
  const rest = (await admin.get<{ liste: { id: string; name: string }[] }>(`/api/schule/auftraege/${a.id}/abgaben`)).daten.liste;
  assert.ok(rest.some((x) => x.id === lea) && !rest.some((x) => x.id === tom));
  assert.equal((await admin.delete(`/api/schule/auftraege/${a.id}/abgaben/${lea}`)).status, 200);
});

test("Raumstand: Das Modell ist auf dem nächsten Gerät da – nur für die Person selbst", { skip: !BASIS }, async () => {
  const schule = new Klient();
  const zuhause = new Klient();
  const pfad = `/api/schule/a/${a.code}`;
  type Version = { version?: { at: number; von?: string }; konflikt?: string[] };
  const r = await schule.post<{ ich: { id: string }; weiter: string }>(`${pfad}/beitreten`, { name: "Ida", geteilt: true });
  await zuhause.post(`${pfad}/beitreten`, { weiter: r.daten.weiter });
  const ida = r.daten.ich.id;
  const sende = (wer: Klient, d: object) => wer.put<Version>(`${pfad}/raum`, { person: ida, teil: "modell-zukunft", ...d });
  const hole = (wer: Klient, teil = "modell-zukunft", person = ida) => wer.get<{ inhalt: string | null; at?: number }>(`${pfad}/raum?teil=${teil}&person=${person}`);

  const s1 = await sende(schule, { inhalt: '{"pieces":["Solarsee"]}', basis: 0, linie: "linie-schule" });
  assert.equal(s1.status, 200);
  const z1 = await hole(zuhause);
  assert.deepEqual([z1.daten.inhalt, z1.daten.at], ['{"pieces":["Solarsee"]}', s1.daten.version!.at]);
  assert.equal(z1.kopf.get("cache-control"), "no-store");
  assert.equal((await sende(zuhause, { inhalt: '{"pieces":["Solarsee","Park"]}', basis: z1.daten.at, linie: "linie-zuhause" })).status, 200);
  // der alte Tab in der Schule überschreibt nichts; dieselbe Linie (nur die Antwort ging verloren) darf
  const alt = await sende(schule, { inhalt: '{"pieces":["Turm"]}', basis: z1.daten.at, linie: "linie-schule" });
  assert.equal(alt.status, 409);
  assert.deepEqual(alt.daten.konflikt, ["modell-zukunft"]);
  assert.ok(alt.daten.version!.at > z1.daten.at!);
  assert.equal((await sende(zuhause, { inhalt: '{"pieces":["Solarsee","Park","Hafen"]}', basis: z1.daten.at, linie: "linie-zuhause" })).status, 200);
  // Versionen kommen mit dem Auftrag, Inhalte nur einzeln
  const d = await schule.get<{ ich: { raum: Record<string, { at: number }> }; geteilt: boolean }>(pfad);
  assert.ok(d.daten.ich.raum["modell-zukunft"].at > 0);
  assert.equal(d.daten.geteilt, true);
  assert.equal((await zuhause.get<{ geteilt: boolean }>(pfad)).daten.geteilt, false);
  assert.doesNotMatch(JSON.stringify(d.daten), /Solarsee/);

  // niemand sonst
  for (const wer of [fremd, ben, admin, kollegin]) assert.equal((await hole(wer)).status, 401);
  assert.equal((await ben.put(`${pfad}/raum`, { person: ida, teil: "notizen", inhalt: "{}", basis: 0 })).status, 401);
  assert.equal((await hole(ben, "modell-zukunft", (await ben.get<IchAntwort>(`${pfad}/ich`)).daten.ich.id)).daten.inhalt, null, "Ben bekommt seinen eigenen, leeren Stand");
  assert.equal((await schule.put(`${pfad}/raum`, { person: ida, teil: "notizen", inhalt: "{}", basis: 0 }, { herkunft: "fremd" })).status, 403);
  for (const p of [`/api/schule/auftraege/${a.id}/abgaben`, `/api/schule/auftraege/${a.id}`]) assert.doesNotMatch(JSON.stringify((await admin.get(p)).daten), /Solarsee|modell-zukunft|linie-/);
  // Grenzen
  for (const x of [{ teil: "../../schule" }, { teil: "modell-zukunft.json" }, { inhalt: "kein json" }, { inhalt: "" }, { inhalt: 5 }, { inhalt: JSON.stringify("x".repeat(2 * 1024 * 1024)) }]) assert.equal((await sende(schule, { inhalt: "{}", basis: 0, ...x })).status, 400, JSON.stringify(x).slice(0, 60));
  assert.equal((await sende(schule, { inhalt: JSON.stringify("x".repeat(6 * 1024 * 1024)) })).status, 400);
  // Löschen nimmt ihn mit
  assert.equal((await zuhause.delete(`${pfad}/ich`)).status, 200);
  assert.equal((await hole(schule)).status, 401);
});

test("Rückmeldung gilt nur für die Abgabe, die die Lehrkraft vor sich hat", { skip: !BASIS }, async () => {
  const eli = new Klient();
  const t2 = a.aufgaben[1];
  const sid = (await eli.post<{ ich: { id: string } }>(`/api/schule/a/${a.code}/beitreten`, { name: "Eli" })).daten.ich.id;
  type Liste = { liste: { id: string; aufgaben: Record<string, { status: string; abgabe: { text: string; at: number } }> }[] };
  const abgabe = async () => (await admin.get<Liste>(`/api/schule/auftraege/${a.id}/abgaben`)).daten.liste.find((x) => x.id === sid)!.aufgaben[t2.id];
  await eli.put(`/api/schule/a/${a.code}/aufgabe/${t2.id}`, { text: "Erste Fassung.", abgeben: true });
  const gesehen = (await abgabe()).abgabe.at;
  await new Promise((r) => setTimeout(r, 5));
  await eli.put(`/api/schule/a/${a.code}/aufgabe/${t2.id}`, { text: "Zweite Fassung.", abgeben: true });
  const melde = (g: number) => admin.patch<{ fehler?: string; aufgaben: Record<string, { status: string; abgabe: { text: string } }> }>(`/api/schule/auftraege/${a.id}/abgaben/${sid}`, { aufgabe: t2.id, status: "approved", text: "", gesehen: g });
  const alt = await melde(gesehen);
  assert.equal(alt.status, 409);
  assert.match(alt.daten.fehler!, /Eli hat inzwischen neu abgegeben/);
  assert.equal(alt.daten.aufgaben[t2.id].abgabe.text, "Zweite Fassung.");
  assert.equal((await abgabe()).status, "submitted");
  assert.equal((await melde((await abgabe()).abgabe.at)).status, 200);
  assert.equal((await abgabe()).status, "approved");
  assert.equal((await eli.delete(`/api/schule/a/${a.code}/ich`)).status, 200);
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

test("Tab mitten im Hochladen geschlossen: Der Server arbeitet weiter und meldet keinen Fehler", { skip: !BASIS }, async () => {
  const u = new URL(BASIS);
  await new Promise<void>((fertig, nein) => {
    const s = connect(Number(u.port), u.hostname, () => {
      s.write(`POST /api/schule/anmelden HTTP/1.1\r\nHost: ${u.host}\r\nSec-Fetch-Site: same-origin\r\nContent-Type: application/json\r\nContent-Length: 5000\r\n\r\n{"login":"`);
      setTimeout(() => {
        s.destroy();
        fertig();
      }, 200);
    });
    s.on("error", nein);
  });
  await new Promise((f) => setTimeout(f, 200));
  // dass nichts im Protokoll steht, prüft starten.mjs am Ende
  assert.equal((await fremd.get("/api/schule/status")).status, 200);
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
