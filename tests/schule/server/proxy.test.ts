/**
 * Hinter einem Reverse Proxy (LENGUINI_PROXY=1, README Abschnitt 2 und 7): Der Test ist der Proxy und
 * reicht Anfragen so weiter, wie Caddy und nginx es tun – Host unverändert, X-Forwarded-Proto, und
 * die Adresse des Geräts als letzter Eintrag in X-Forwarded-For.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

const SERVER = process.env.LENGUINI_TEST_URL;
const CODE = process.env.LENGUINI_TEST_EINRICHTUNGSCODE ?? "";
const HOST = "lenguini.meine-schule.de";

interface Antwort {
  status: number;
  cookies: string[];
  daten: Record<string, unknown>;
}
/** Anfrage eines Geräts über den Proxy; `selbst` = was das Gerät selbst an X-Forwarded-For mitschickt */
const ueberProxy = (geraet: string, methode: string, pfad: string, o: { body?: unknown; schema?: string; origin?: string; site?: string; selbst?: string; cookie?: string } = {}) =>
  new Promise<Antwort>((ok, fehler) => {
    const schema = o.schema ?? "https";
    const r = http.request(
      `${SERVER}${pfad}`,
      {
        method: methode,
        headers: {
          host: HOST,
          "x-forwarded-proto": schema,
          "x-forwarded-for": o.selbst ? `${o.selbst}, ${geraet}` : geraet,
          "content-type": "application/json",
          origin: o.origin ?? `${schema}://${HOST}`,
          ...(o.site ? { "sec-fetch-site": o.site } : {}),
          ...(o.cookie ? { cookie: o.cookie } : {}),
        },
      },
      (a) => {
        let t = "";
        a.setEncoding("utf8");
        a.on("data", (d) => (t += d));
        a.on("end", () => ok({ status: a.statusCode ?? 0, cookies: a.headers["set-cookie"] ?? [], daten: t.startsWith("{") ? (JSON.parse(t) as Record<string, unknown>) : {} }));
      },
    );
    r.on("error", fehler);
    r.end(o.body === undefined ? undefined : JSON.stringify(o.body));
  });

const KONTO = { code: CODE, schule: "Gesamtschule Teststadt", kontakt: "Datenschutz: ds@schule.example", name: "Frau Berger", login: "berger", passwort: "ein-langes-passwort" };

test("eigene Seite: zählt die Adresse, die der Proxy weitergibt", { skip: !SERVER }, async () => {
  assert.equal((await ueberProxy("203.0.113.1", "POST", "/api/schule/einrichtung", { body: KONTO, origin: "https://boese.example" })).status, 403);
  assert.equal((await ueberProxy("203.0.113.1", "POST", "/api/schule/einrichtung", { body: KONTO, site: "cross-site" })).status, 403);
  const r = await ueberProxy("203.0.113.1", "POST", "/api/schule/einrichtung", { body: KONTO });
  assert.ok(r.status === 200 || r.status === 201, JSON.stringify(r.daten));
});

test("Cookies sind über HTTPS „Secure“, ohne HTTPS nicht – sonst bliebe dort niemand angemeldet", { skip: !SERVER }, async () => {
  const anmelden = (schema: string) => ueberProxy("203.0.113.2", "POST", "/api/schule/anmelden", { body: { login: KONTO.login, passwort: KONTO.passwort }, schema });
  const sicher = await anmelden("https");
  assert.equal(sicher.status, 200);
  assert.equal(sicher.cookies.length, 1);
  assert.match(sicher.cookies[0], /^lk=[^;]+;/);
  assert.match(sicher.cookies[0], /; Secure/i);
  assert.match(sicher.cookies[0], /; HttpOnly/i);
  assert.match(sicher.cookies[0], /; SameSite=strict/i);
  const offen = await anmelden("http");
  assert.equal(offen.status, 200);
  assert.doesNotMatch(offen.cookies[0], /Secure/i);
  const cookie = sicher.cookies[0].split(";")[0];
  const ich = await ueberProxy("203.0.113.2", "GET", "/api/schule/status", { cookie });
  assert.equal((ich.daten.lehrkraft as { login?: string } | null)?.login ?? "angemeldet", KONTO.login);
});

test("Drosselung je Gerät: Nachbarn bleiben frei, eine vorgetäuschte Adresse hilft nicht", { skip: !SERVER }, async () => {
  const versuch = (geraet: string, selbst?: string) => ueberProxy(geraet, "POST", "/api/schule/einrichtung", { body: { ...KONTO, code: "falsch" }, selbst }).then((r) => r.status);
  for (let i = 0; i < 10; i++) assert.notEqual(await versuch("203.0.113.9"), 429, `Versuch ${i + 1}`);
  assert.equal(await versuch("203.0.113.9"), 429);
  assert.equal(await versuch("203.0.113.9", "198.51.100.7"), 429, "eigener Eintrag des Geräts zählt nicht");
  assert.equal(await versuch("203.0.113.9", "203.0.113.10, 127.0.0.1"), 429);
  assert.notEqual(await versuch("203.0.113.10"), 429, "ein anderes Gerät hinter demselben Proxy");
});
