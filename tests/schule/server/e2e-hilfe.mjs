/**
 * Gemeinsames der Browser-Tests e2e-geraete.mjs und e2e-werkzeuge.mjs: Lehrkraft über die
 * Schnittstellen, simulierte Geräte, Wege im Raum, Bilder und die Sammlung von Fehlern.
 *
 *   LENGUINI_E2E_BILDER=<Ordner>   Bildschirmfotos ablegen
 *   LENGUINI_E2E_GPU=1             echtes Chromium mit Grafikkarte statt SwiftShader
 *   LENGUINI_E2E_BROWSER=webkit    Safari-Technik (iPad, iPhone) oder firefox statt Chromium
 *   LENGUINI_E2E_NAME=<Name>       wie im Schulnetz ohne HTTPS: Chromium ruft http://<Name>:<Port> auf
 *                                  (Browser geben solchen Seiten nicht alle Funktionen)
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import path from "node:path";

export const pw = await import(process.env.PLAYWRIGHT ?? "playwright");
const API = process.env.LENGUINI_TEST_URL;
const NAME = process.env.LENGUINI_E2E_NAME;
/** Adresse im Browser */
export const BASIS = NAME ? `http://${NAME}:${new URL(API).port}` : API;
export const PW = "ein-langes-passwort";
const CODE = process.env.LENGUINI_TEST_EINRICHTUNGSCODE;
const BILDER = process.env.LENGUINI_E2E_BILDER ?? null;
const GPU = !!process.env.LENGUINI_E2E_GPU;
const ART = process.env.LENGUINI_E2E_BROWSER ?? "chromium";
if (!API || !CODE) throw new Error("LENGUINI_TEST_URL und LENGUINI_TEST_EINRICHTUNGSCODE fehlen");
if (BILDER) mkdirSync(BILDER, { recursive: true });

// ── Lehrkraft über die Schnittstellen ────────────────────────────────────────────────────────
const KOPF = { "sec-fetch-site": "same-origin", origin: API };
let lkCookie = "";
async function ruf(methode, pfad, kopf, body) {
  const r = await fetch(API + pfad, { method: methode, headers: { ...KOPF, ...kopf, ...(lkCookie ? { cookie: lkCookie } : {}) }, body });
  const c = r.headers.getSetCookie().find((x) => x.startsWith("lk="));
  if (c) lkCookie = c.split(";")[0];
  const daten = await r.json().catch(() => ({}));
  assert.ok(r.ok, `${methode} ${pfad}: ${r.status} ${JSON.stringify(daten)}`);
  return daten;
}
export const api = (methode, pfad, json) => ruf(methode, pfad, { "content-type": "application/json" }, json === undefined ? undefined : JSON.stringify(json));
/** Schule einrichten bzw. an der schon eingerichteten anmelden (Frau Berger) */
export async function lehrkraftAnmelden() {
  if ((await api("GET", "/api/schule/status")).einrichtung) await api("POST", "/api/schule/einrichtung", { code: CODE, schule: "Gesamtschule Teststadt", kontakt: "Datenschutz: ds@schule.example", name: "Frau Berger", login: "berger", passwort: PW });
  else await api("POST", "/api/schule/anmelden", { login: "berger", passwort: PW });
}
export const auftragAnlegen = async (a) => (await api("POST", "/api/schule/auftraege", a)).auftrag;
/** Eine PDF (proben.mjs) ins Bücherregal des Auftrags stellen */
export const pdfHochladen = async (id, name, pdf) => (await ruf("POST", `/api/schule/auftraege/${id}/dateien`, { "content-type": "application/pdf", "x-dateiname": encodeURIComponent(name) }, pdf)).auftrag;

// ── Geräte ───────────────────────────────────────────────────────────────────────────────────
const probleme = [];
const seiten = [];
export function beobachte(page, wer, erlaubt) {
  seiten.push([wer, page]);
  page.on("console", (m) => {
    const t = m.text();
    if (/Content.Security.Policy|Refused to/i.test(t)) probleme.push(`${wer} – CSP: ${t}`);
    // Abgelehntes (401, 409) und Funklöcher gehören hier dazu; über die Vorschaubilder klagt nur Safari 16, und es zeigt sie trotzdem
    else if (m.type() === "error" && !/Failed to load resource/.test(t) && !(ART === "webkit" && /invalid `imagesrcset`/.test(t)) && !(NAME && /Cross-Origin-Opener-Policy header has been ignored/.test(t)) && !erlaubt?.test(t)) probleme.push(`${wer} – Konsole: ${t}`);
  });
  page.on("pageerror", (e) => {
    // so meldet WebKit jede Anfrage, die ein Neuladen oder ein Funkloch abbricht
    if (!(ART === "webkit" && /due to access control checks/.test(e.message))) probleme.push(`${wer} – Seitenfehler: ${e.message}`);
  });
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith(BASIS) && !/^(data|blob):/.test(u)) probleme.push(`${wer} – fremde Anfrage: ${u}`);
  });
}
export const bild = async (page, name) => BILDER && page.screenshot({ path: path.join(BILDER, `${name}.png`), timeout: 60000 }).catch((e) => console.log(`  · Bild ${name}: ${e.message.split("\n")[0]}`));
export const schritt = (s) => console.log(`  ✔ ${s}`);

const netz = NAME ? [`--host-resolver-rules=MAP ${NAME} 127.0.0.1`] : [];
const browser = await pw[ART].launch(ART !== "chromium" ? {} : GPU ? { channel: "chromium", args: netz } : { args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", ...netz] });
/** `erlaubt`: Konsolenfehler, die auf diesem Gerät dazugehören */
export async function geraet(wer, o = {}, erlaubt) {
  // Firefox kennt die Handy-Nachbildung nicht: Dort zählt nur die Größe des Fensters
  const { isMobile, ...rest } = o;
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 760 }, locale: "de-DE", ...rest, ...(isMobile && ART !== "firefox" ? { isMobile } : {}) });
  ctx.setDefaultTimeout(30000);
  const p = await ctx.newPage();
  beobachte(p, wer, erlaubt);
  return { ctx, p, wer };
}

/** Ablauf ausführen; am Ende (auch nach einem Fehler) Bilder ablegen, aufräumen, Fehler melden */
export async function ablauf(kuerzel, f) {
  try {
    await f();
  } catch (e) {
    if (BILDER) for (const [wer, p] of seiten) await p.screenshot({ path: path.join(BILDER, `fehler-${kuerzel}-${wer.replace(/[^\p{L}\p{N}]+/gu, "-")}.png`), timeout: 30000 }).catch(() => {});
    for (const x of probleme) console.error(`  ✖ ${x}`);
    throw e;
  } finally {
    await browser.close();
  }
  if (probleme.length) {
    for (const x of probleme) console.error(`  ✖ ${x}`);
    process.exit(1);
  }
  console.log("  ✔ keine Konsolenfehler, keine CSP-Verstöße, keine Anfragen an Dritte");
}

// ── Wege ─────────────────────────────────────────────────────────────────────────────────────
/** Klick ohne Warten auf ruhige Bildfolgen (der Raum zeichnet ohne Grafikkarte langsam) */
export const tippe = async (loc) => {
  await loc.first().waitFor({ state: "visible" });
  await loc.first().dispatchEvent("click");
};
/** Tab verdeckt bzw. wieder vorne (in Playwright sind alle Seiten immer sichtbar) */
export const sichtbar = (p, v) =>
  p.evaluate((v) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (v ? "visible" : "hidden") });
    document.dispatchEvent(new Event("visibilitychange"));
  }, v);
export const warteBis = async (f, was, ms = 20000) => {
  const ende = Date.now() + ms;
  for (;;) {
    const ok = await f();
    if (ok) return ok;
    if (Date.now() > ende) throw new Error(`Zeit abgelaufen: ${was}`);
    await new Promise((r) => setTimeout(r, 150));
  }
};
export const linkZu = (auftrag) => `${BASIS}/a/${auftrag.code}`;
/** Auf welchem Gerät? Muss vor dem Beitreten gewählt werden */
export const waehleGeraet = (p, geteilt) => p.getByRole("radio", { name: geteilt ? /^Schulgerät oder geteilt/ : /^Mein eigenes Gerät/ }).check();
/** Mit einem Namen beitreten; liefert den Weiterarbeiten-Code */
export const beitreten = async (p, link, name, geteilt = false) => {
  await p.goto(link);
  await p.locator("#name").fill(name);
  await waehleGeraet(p, geteilt);
  await p.getByRole("button", { name: "Los geht’s" }).click();
  const weiter = (await p.locator("p.select-all").innerText()).trim();
  await p.getByRole("button", { name: "Notiert – weiter" }).click();
  return weiter;
};
export const weiterarbeiten = async (p, link, code, geteilt = false) => {
  await p.goto(link);
  await p.getByRole("tab", { name: "Weiterarbeiten" }).click();
  await p.locator("#weiter").fill(code);
  await waehleGeraet(p, geteilt);
  await p.getByRole("button", { name: "Weiterarbeiten", exact: true }).click();
};
const projekt = (p) => p.getByRole("tab", { name: "Project" });
export const menue = (p) => p.getByRole("button", { name: "Menu" }); // auf dem Handy
export const betreten = async (p) => {
  await p.getByRole("button", { name: /Raum betreten/ }).click();
  await Promise.any([projekt(p), menue(p)].map((x) => x.first().waitFor({ timeout: 90000 })));
};
/** Aufgabenliste im Raum öffnen */
export const liste = async (p) => {
  if (await projekt(p).isVisible()) return tippe(projekt(p));
  await tippe(menue(p));
  await tippe(p.getByRole("navigation", { name: "Tools" }).getByRole("button", { name: "Project" }));
};
export const gespeichert = (p) => p.getByText("Saved", { exact: true }).first().waitFor();
export const notiz = async (p, text, x, y) => {
  await tippe(p.getByRole("button", { name: /^Sticky note/ }));
  await p.mouse.click(x, y);
  await p.locator("[data-edit]").waitFor();
  await p.keyboard.type(text);
};
