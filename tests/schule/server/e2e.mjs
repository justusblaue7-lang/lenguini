#!/usr/bin/env node
/**
 * Ende-zu-Ende im Browser (Playwright, Chromium) gegen einen frisch gestarteten Schulserver
 * (starten.mjs): Lehrkraft richtet ein, legt einen Auftrag mit Material an und teilt ihn;
 * Mia tritt auf dem Handy bei und arbeitet am Laptop mit dem Weiterarbeiten-Code im Raum weiter,
 * gibt ab; die Lehrkraft gibt Rückmeldung; Mia sieht sie im Raum; Abmelden löscht die Daten auf
 * dem Gerät. Nebenbei: keine Fehler in der Konsole, keine CSP-Verstöße, keine Anfragen an Dritte.
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { passwortPdf, textPdf } from "./proben.mjs";

const pw = await import(process.env.PLAYWRIGHT ?? "playwright");
const BASIS = process.env.LENGUINI_TEST_URL;
const CODE = process.env.LENGUINI_TEST_EINRICHTUNGSCODE;
const BILDER = process.env.LENGUINI_E2E_BILDER ?? null;
const PW = "ein-langes-passwort";
if (!BASIS || !CODE) throw new Error("LENGUINI_TEST_URL und LENGUINI_TEST_EINRICHTUNGSCODE fehlen");

const tmp = mkdtempSync(path.join(os.tmpdir(), "lenguini-e2e-"));
const datei = (name, inhalt) => {
  writeFileSync(path.join(tmp, name), inhalt);
  return path.join(tmp, name);
};
const pdf = datei("Arbeitsblatt.pdf", textPdf([["Read the text", "Every morning Amira walks to the old harbour."]]));
const png = datei("Tafelbild.png", Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==", "base64"));
if (BILDER) mkdirSync(BILDER, { recursive: true });

const probleme = [];
const hinweise = [];
function beobachte(page, wer) {
  seiten.push([wer, page]);
  page.on("console", (m) => {
    const t = m.text();
    if (/Content.Security.Policy|Refused to/i.test(t)) probleme.push(`${wer} – CSP: ${t}`);
    else if (m.type() === "error" && /Failed to load resource: the server responded with a status of (401|404)/.test(t)) hinweise.push(`${wer} – ${t}`);
    else if (m.type() === "error") probleme.push(`${wer} – Konsole: ${t}`);
  });
  page.on("pageerror", (e) => probleme.push(`${wer} – Seitenfehler: ${e.message}`));
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith(BASIS) && !/^(data|blob):/.test(u)) probleme.push(`${wer} – fremde Anfrage: ${u}`);
  });
}
const bild = async (page, name) => BILDER && page.screenshot({ path: path.join(BILDER, `${name}.png`), fullPage: false, timeout: 60000 }).catch(() => {});
// Klick ohne Warten auf ruhige Bildfolgen: der 3D-Raum zeichnet ohne Grafikkarte (SwiftShader)
// sehr langsam, Playwrights Scroll- und Stabilitätsprüfung käme sonst nicht zum Zug
const tippe = async (loc) => {
  await loc.waitFor({ state: "visible" });
  await loc.dispatchEvent("click");
};
const seiten = [];
const schritt = (s) => console.log(`  ✔ ${s}`);

const browser = await pw.chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
try {
  // ── Lehrkraft: Ersteinrichtung ────────────────────────────────────────────────────────────
  const lkCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "de-DE" });
  lkCtx.setDefaultTimeout(30000);
  const lk = await lkCtx.newPage();
  beobachte(lk, "Lehrkraft");
  await lk.goto(`${BASIS}/lehrkraft`);
  await lk.getByLabel("Einrichtungscode").fill(CODE);
  await lk.getByLabel("Name der Schule").fill("Gesamtschule Teststadt");
  await lk.getByLabel("Kontakt für Datenschutzfragen").fill("Datenschutz: ds@schule.example");
  await lk.getByLabel("Ihr Name, wie ihn Lernende sehen").fill("Frau Berger");
  await lk.getByLabel("Benutzername").fill("berger");
  await lk.getByLabel("Passwort", { exact: true }).fill(PW);
  await lk.getByLabel("Passwort wiederholen").fill(PW);
  await lk.getByRole("button", { name: "Einrichten" }).click();
  await lk.getByRole("button", { name: "+ Neuer Auftrag" }).first().click();
  schritt("Ersteinrichtung");

  // ── Auftrag anlegen ───────────────────────────────────────────────────────────────────────
  await lk.locator("#titel").fill("Green city – Unit 5");
  await lk.locator("#klasse").fill("8a Englisch");
  await lk.getByText("C · Stadt der Zukunft").click();
  await lk.getByText("Englisch", { exact: true }).click();
  const beispiel = lk.getByRole("checkbox");
  if (!(await beispiel.isChecked())) await beispiel.check();
  await bild(lk, "01-neuer-auftrag");
  await lk.getByRole("button", { name: "Anlegen" }).click();
  await lk.waitForURL(/\/lehrkraft\/auftrag\/[A-Za-z0-9_-]+$/);
  const auftragId = new URL(lk.url()).pathname.split("/").pop();
  await lk.getByRole("tab", { name: "Aufgaben (4)" }).waitFor();
  await lk.getByLabel("Titel (freiwillig, in der Zielsprache)").first().fill("Plan your green city");
  await lk.getByText("Speichert …").waitFor();
  await lk.getByText("Alle Änderungen gespeichert").waitFor();
  // Lenguinis Aufgabenpool: die vier Beispielaufgaben sind schon übernommen
  await lk.getByRole("button", { name: "Aus Lenguinis Aufgabenpool wählen" }).click();
  const pool = lk.getByRole("region", { name: "Lenguinis Aufgabenpool" });
  await pool.getByText("AFB 1 · Reproduktion").waitFor();
  assert.equal(await pool.getByRole("button", { name: "Übernommen" }).count(), 4, "Beispielaufgaben stehen im Pool als übernommen");
  await lk.getByRole("button", { name: "Aufgabenpool schließen" }).click();
  await bild(lk, "02-aufgaben");
  schritt("Auftrag mit Lenguinis Beispielaufgaben angelegt und geändert");

  // ── Whiteboard & Modell, Material ────────────────────────────────────────────────────────
  await lk.getByRole("tab", { name: "Whiteboard & Modell" }).click();
  await lk.getByText("Mindmap-Vorlage").click();
  await lk.getByText("Alle Änderungen gespeichert").waitFor();
  await lk.getByRole("tab", { name: /^Material/ }).click();
  await lk.locator("#hochladen").setInputFiles([pdf, png]);
  await lk.getByRole("tab", { name: "Material (2)" }).waitFor();
  await assert.doesNotReject(lk.getByText("Belegt:").waitFor());
  assert.deepEqual(await lk.locator("li input[aria-label^='Name von Datei']").evaluateAll((l) => l.map((i) => i.value)), ["Arbeitsblatt.pdf", "Tafelbild.pdf"]);
  await bild(lk, "03-material");
  // Dateien, mit denen Lernende nichts anfangen könnten, fallen sofort auf – die gute dazwischen kommt an
  await lk.locator("#hochladen").setInputFiles([
    datei("Klausur.pdf", passwortPdf()),
    datei("Kopie.webp", Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64")),
    datei("Halb.pdf", textPdf([["Only half of it"]]).subarray(0, 180)),
    datei("Leer.pdf", "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"),
    datei("Plan.docx", "PK"),
    datei("Liste.txt", "Wörter"),
    datei("Foto.jpg", "kein Bild"),
  ]);
  await lk.getByRole("tab", { name: "Material (3)" }).waitFor();
  for (const t of ["„Klausur.pdf“ ist mit einem Passwort geschützt.", "„Halb.pdf“ lässt sich nicht öffnen.", "„Leer.pdf“ lässt sich nicht öffnen.", "„Plan.docx“ bitte zuerst als PDF speichern", "„Liste.txt“: nur PDF, JPG, PNG oder WebP.", "„Foto.jpg“: Dieser Browser kann das Bild nicht öffnen."]) await lk.getByRole("alert").filter({ hasText: t }).waitFor();
  assert.equal(await lk.getByRole("alert").filter({ hasText: "„" }).count(), 6);
  await bild(lk, "03b-material-hinweise");
  const entfernen = lk.locator("li", { has: lk.locator("input[value='Kopie.pdf']") }).getByRole("button", { name: "Entfernen" });
  await entfernen.click();
  await lk.getByRole("button", { name: "Nein" }).waitFor();
  await entfernen.click();
  await lk.getByRole("tab", { name: "Material (2)" }).waitFor();
  schritt("Material hochgeladen (PDF und Bild → PDF); unbrauchbare Dateien mit klarem Hinweis abgewiesen");

  // ── Teilen ────────────────────────────────────────────────────────────────────────────────
  await lk.getByRole("tab", { name: "Teilen" }).click();
  const link = await lk.locator("#link").inputValue();
  assert.match(link, new RegExp(`^${BASIS.replace(/[.:/]/g, "\\$&")}/a/[a-z2-9]{8}$`));
  await lk.getByRole("img", { name: /^QR-Code für/ }).waitFor();
  await bild(lk, "04-teilen");
  schritt(`Link und QR-Code: ${link}`);

  // ── Mia auf dem Handy: beitreten ─────────────────────────────────────────────────────────
  const handy = await browser.newContext({ ...pw.devices["iPhone 13"], locale: "de-DE" });
  handy.setDefaultTimeout(30000);
  const h = await handy.newPage();
  beobachte(h, "Mia (Handy)");
  await h.goto(link);
  await h.locator("#name").fill("Mia");
  await h.getByRole("button", { name: "Los geht’s" }).click();
  await h.getByText("Bitte wähle eins von beiden.").waitFor(); // ohne Vorgabe: eigenes oder geteiltes Gerät?
  await h.getByRole("radio", { name: /^Mein eigenes Gerät/ }).check();
  await bild(h, "05-handy-beitreten");
  await h.getByRole("button", { name: "Los geht’s" }).click();
  const weiter = (await h.locator("p.select-all").innerText()).trim();
  assert.match(weiter, /^[a-z2-9]{5}-[a-z2-9]{5}$/);
  await h.getByRole("button", { name: "Notiert – weiter" }).click();
  await h.getByRole("button", { name: /Raum betreten/ }).waitFor();
  await bild(h, "06-handy-uebersicht");
  await h.getByRole("button", { name: /Raum betreten/ }).click();
  await h.locator("canvas").first().waitFor({ timeout: 90000 });
  await h.waitForTimeout(4000);
  await bild(h, "07-handy-raum");
  schritt("Mia ist auf dem Handy beigetreten und im Raum");

  // ── Mia am Laptop: Weiterarbeiten-Code, Aufgabe im Raum bearbeiten und abgeben ────────────
  const pc = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "de-DE" });
  pc.setDefaultTimeout(30000);
  const s = await pc.newPage();
  beobachte(s, "Mia (Laptop)");
  await s.goto(link);
  await s.getByRole("tab", { name: "Weiterarbeiten" }).click();
  await s.locator("#weiter").fill(weiter.toUpperCase());
  await s.getByRole("radio", { name: /^Mein eigenes Gerät/ }).check();
  await s.getByRole("button", { name: "Weiterarbeiten", exact: true }).click();
  await s.getByRole("button", { name: /Raum betreten/ }).click();
  await s.getByRole("tab", { name: "Project" }).waitFor({ timeout: 90000 });
  await tippe(s.getByRole("tab", { name: "Project" }));
  // Aufgabe 1 (Text) – Aufgabe 2 ist die Modell-Aufgabe
  await tippe(s.getByRole("button", { name: "Go to the task" }).first());
  await s.waitForTimeout(3000);
  await bild(s, "08a-laptop-nach-klick");
  const feld = s.getByLabel("Your answer").first();
  await feld.waitFor({ timeout: 60000 });
  await feld.fill("In my city there are green roofs and solar panels on every school.");
  await s.getByText("Saved", { exact: true }).first().waitFor({ timeout: 20000 });
  await bild(s, "08-laptop-aufgabe");
  await tippe(s.getByRole("button", { name: "Submit", exact: true }).first());
  await s.getByText("Submitted. Your teacher can now see your work.").waitFor();
  schritt("Mia hat am Laptop eine Aufgabe im Raum bearbeitet und abgegeben");

  // ── Lehrkraft: Abgabe ansehen, Rückmeldung ───────────────────────────────────────────────
  await lk.getByRole("tab", { name: /^Abgaben/ }).click();
  const zelle = lk.getByRole("button", { name: /^Mia, Aufgabe \d: abgegeben$/ });
  await zelle.click();
  await lk.getByText("In my city there are green roofs").waitFor();
  await lk.locator("#rueckmeldung").fill("Great start! Add one more example, please.");
  await lk.getByRole("button", { name: "Überarbeiten" }).click();
  await lk.getByRole("button", { name: /^Mia, Aufgabe \d: überarbeiten$/ }).waitFor();
  await bild(lk, "09-abgaben");
  schritt("Lehrkraft hat die Abgabe gesehen und Rückmeldung gegeben");

  // ── Mia sieht die Rückmeldung im Raum (Abfrage alle 45 Sekunden) ─────────────────────────
  await s.getByRole("dialog").getByText("Great start! Add one more example, please.").first().waitFor({ timeout: 80000 });
  await bild(s, "10-laptop-rueckmeldung");
  schritt("Rückmeldung erscheint im Raum");

  // ── Vorschau, Aushang, Druck, Datenschutz ────────────────────────────────────────────────
  const vor = await lkCtx.newPage();
  beobachte(vor, "Vorschau");
  await vor.goto(link);
  await vor.getByText("So sehen Lernende diesen Auftrag").waitFor();
  const aus = await lkCtx.newPage();
  beobachte(aus, "Aushang");
  await aus.goto(`${BASIS}/lehrkraft/auftrag/${auftragId}/aushang`);
  await aus.getByRole("img", { name: "QR-Code zum Auftrag" }).waitFor();
  await bild(aus, "11-aushang");
  const dr = await lkCtx.newPage();
  beobachte(dr, "Druck");
  await dr.goto(`${BASIS}/lehrkraft/auftrag/${auftragId}/druck`);
  await dr.getByRole("heading", { name: "Mia" }).waitFor();
  await dr.getByText("Great start! Add one more example, please.").waitFor();
  const ds = await handy.newPage();
  beobachte(ds, "Datenschutz");
  await ds.goto(`${BASIS}/datenschutz`);
  await ds.getByText("ds@schule.example").first().waitFor();
  await bild(ds, "12-datenschutz");
  schritt("Vorschau, Aushang, Druckansicht und Datenschutzhinweise");

  // ── Handy: Übersicht zeigt die Rückmeldung und führt direkt zur Aufgabe ──────────────────
  await h.reload();
  const zeile = h.getByRole("listitem").filter({ hasText: "Great start! Add one more example, please." });
  await zeile.getByText("Überarbeiten", { exact: true }).waitFor();
  await zeile.scrollIntoViewIfNeeded();
  await bild(h, "13-handy-uebersicht");
  await zeile.getByRole("button", { name: /^Aufgabe \d beginnen$/ }).click();
  // gleich im Projektmodus: auf dem Handy erst das Medium, Aufgabe und Ergebnis im zweiten Reiter
  await h.getByRole("tab", { name: "Task and result" }).click({ timeout: 90000 });
  const antwort = h.getByRole("dialog").getByLabel("Your result");
  await antwort.waitFor({ timeout: 90000 });
  assert.equal(await antwort.inputValue(), "In my city there are green roofs and solar panels on every school.", "Antwort vom Laptop am Handy");
  await bild(h, "14-handy-zur-aufgabe");
  await h.goBack();
  await h.getByRole("dialog").waitFor({ state: "detached" });
  schritt("Handy: Die Übersicht zeigt die Rückmeldung und „Aufgabe beginnen“ führt gleich in den Projektmodus");

  // ── Abmelden löscht die Daten auf dem Gerät ──────────────────────────────────────────────
  const vorher = await h.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("schule:")).length);
  await h.getByRole("button", { name: "Abmelden" }).click();
  await h.locator("#name").waitFor();
  const nachher = await h.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("schule:")).length);
  assert.equal(nachher, 0, "nach dem Abmelden keine Raumdaten mehr auf dem Gerät");
  schritt(`Abmelden auf dem Handy (${vorher} → ${nachher} gespeicherte Einträge)`);
} catch (e) {
  // Bildschirmfotos aller offenen Seiten zur Fehlersuche
  if (BILDER) for (const [wer, p] of seiten) await p.screenshot({ path: path.join(BILDER, `fehler-${wer.replace(/[^\p{L}\p{N}]+/gu, "-")}.png`), timeout: 30000 }).catch(() => {});
  throw e;
} finally {
  await browser.close();
}

for (const x of hinweise) console.log(`  · ${x}`);
if (probleme.length) {
  for (const p of probleme) console.error(`  ✖ ${p}`);
  process.exit(1);
}
console.log("  ✔ keine Konsolenfehler, keine CSP-Verstöße, keine Anfragen an Dritte");
