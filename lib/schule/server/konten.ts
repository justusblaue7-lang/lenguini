/**
 * Konten der Lehrkräfte: Ersteinrichtung (mit Einrichtungscode aus dem Serverprotokoll),
 * Anmeldung, Sitzungen, Einladungen für Kolleginnen und Kollegen, Passwort ändern, Konto löschen.
 * Lernende haben keine Konten.
 */
import { STUNDE, TAG, type LehrkraftOeffentlich } from "../typen";
import { Ungueltig, login as pruefeLogin, passwort as pruefePasswort, sauber } from "../pruefen";
import { aendere, gesperrt, lies, loesche, pfad, schreib } from "./daten";
import { attrappenHash, code, gleich, neueId, passwortHash, passwortPruefen, schluessel, sha } from "./krypto";

export interface Lehrkraft {
  id: string;
  name: string;
  login: string;
  hash: string;
  admin: boolean;
  erstellt: number;
  /** Passwort zuletzt geändert – ältere Sitzungen gelten nicht mehr */
  pwAt: number;
}

export interface SchulInfo {
  v: 1;
  name: string;
  /** Kontakt für Datenschutzfragen (erscheint in der Datenschutzinformation) */
  kontakt: string;
  erstellt: number;
}

interface Sitzung {
  h: string;
  lk: string;
  /** läuft ab */
  bis: number;
  /** lange Sitzung („angemeldet bleiben“) */
  lang: boolean;
  at: number;
}

interface Einladung {
  h: string;
  von: string;
  bis: number;
  /** Link zum Zurücksetzen des Passworts dieses Kontos (ohne: Einladung für ein neues Konto) */
  fuer?: string;
}

const LISTE = () => pfad("lehrkraefte.json");
const SITZUNGEN = () => pfad("sitzungen.json");
const EINLADUNGEN = () => pfad("einladungen.json");
const SCHULE = () => pfad("schule.json");
const EINRICHTUNG = () => pfad("einrichtung.json");

/** ohne „angemeldet bleiben“: so lange nach der letzten Nutzung (Lehrerpult-PC, auf dem niemand abgemeldet hat) */
export const KURZ = 4 * STUNDE;
export const LANG = 30 * TAG;

const leer = <T>() => ({ v: 1 as const, liste: [] as T[] });
type Liste<T> = { v: 1; liste: T[] };

export async function lehrkraefte(): Promise<Lehrkraft[]> {
  return (await lies<Liste<Lehrkraft>>(LISTE()))?.liste ?? [];
}

export const oeffentlich = (l: Lehrkraft): LehrkraftOeffentlich => ({ id: l.id, name: l.name, login: l.login, admin: l.admin, erstellt: l.erstellt });

export async function lehrkraft(id: string) {
  return (await lehrkraefte()).find((l) => l.id === id) ?? null;
}

export async function schulInfo(): Promise<SchulInfo | null> {
  return lies<SchulInfo>(SCHULE());
}

export async function brauchtEinrichtung() {
  return (await lehrkraefte()).length === 0;
}

/**
 * Einrichtungscode: schützt die Ersteinrichtung davor, dass jemand anderes im Netz schneller ist.
 * Steht im Serverprotokoll (und in einrichtung.json im Datenordner) oder kommt aus
 * LENGUINI_EINRICHTUNGSCODE.
 */
export async function einrichtungsCode(still = false): Promise<string> {
  if (process.env.LENGUINI_EINRICHTUNGSCODE) return process.env.LENGUINI_EINRICHTUNGSCODE.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  return gesperrt("einrichtung", async () => {
    const da = await lies<{ code: string }>(EINRICHTUNG());
    if (da?.code) return da.code;
    const c = code(10);
    await schreib(EINRICHTUNG(), { code: c });
    if (!still) banner(c);
    return c;
  });
}

function banner(c: string) {
  console.log(
    `\n  Lenguini Schulserver – Ersteinrichtung\n  Öffnen Sie /lehrkraft im Browser und geben Sie diesen Einrichtungscode ein:\n\n      ${c.slice(0, 5)}-${c.slice(5)}\n\n  (Der Code steht auch in ${EINRICHTUNG()}.)\n`,
  );
}

export async function zeigeEinrichtungsCode() {
  if (!(await brauchtEinrichtung())) return;
  if (process.env.LENGUINI_EINRICHTUNGSCODE) {
    console.log("\n  Lenguini Schulserver – Ersteinrichtung mit dem Code aus LENGUINI_EINRICHTUNGSCODE unter /lehrkraft\n");
    return;
  }
  banner(await einrichtungsCode(true));
}

async function neueSitzung(lk: string, lang: boolean) {
  const s = schluessel();
  const jetzt = Date.now();
  await aendere<Liste<Sitzung>>(SITZUNGEN(), leer, (d) => ({ ...d, liste: [...d.liste.filter((x) => x.bis > jetzt), { h: sha(s), lk, bis: jetzt + (lang ? LANG : KURZ), lang, at: jetzt }] }));
  return { schluessel: s, maxAge: lang ? LANG / 1000 : undefined };
}

export async function einrichten(e: { code: unknown; schule: unknown; kontakt: unknown; name: unknown; login: unknown; passwort: unknown }) {
  const c = typeof e.code === "string" ? e.code.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  const soll = await einrichtungsCode();
  if (!c || !gleich(sha(c), sha(soll))) throw new Ungueltig("code", "Der Einrichtungscode stimmt nicht.");
  const schule = sauber(e.schule, 120, "Name der Schule");
  const kontakt = sauber(e.kontakt, 300, "Datenschutz-Kontakt", { zeilen: true });
  const name = sauber(e.name, 60, "Anzeigename");
  const login = pruefeLogin(e.login);
  const pw = pruefePasswort(e.passwort);
  const hash = await passwortHash(pw);
  const lk = await gesperrt("lehrkraefte", async () => {
    const d = (await lies<Liste<Lehrkraft>>(LISTE())) ?? leer<Lehrkraft>();
    if (d.liste.length) throw new Ungueltig("einrichtung", "Der Server ist bereits eingerichtet.");
    const jetzt = Date.now();
    const neu: Lehrkraft = { id: neueId(), name, login, hash, admin: true, erstellt: jetzt, pwAt: jetzt };
    await schreib(LISTE(), { v: 1, liste: [neu] });
    return neu;
  });
  await schreib(SCHULE(), { v: 1, name: schule, kontakt, erstellt: Date.now() } satisfies SchulInfo);
  await loesche(EINRICHTUNG());
  return { lk, sitzung: await neueSitzung(lk.id, false) };
}

/** Anmelden; gleich lange Prüfung bei unbekanntem Namen */
export async function anmelden(loginRoh: unknown, pw: unknown, lang: boolean) {
  const login = typeof loginRoh === "string" ? loginRoh.trim().toLowerCase() : "";
  const passwort = typeof pw === "string" && pw.length <= 200 ? pw : "";
  const lk = (await lehrkraefte()).find((l) => l.login === login);
  const ok = await passwortPruefen(passwort, lk?.hash ?? (await attrappenHash()));
  if (!lk || !ok || !passwort) return null;
  return { lk, sitzung: await neueSitzung(lk.id, lang) };
}

export async function abmelden(s: string) {
  const h = sha(s);
  await aendere<Liste<Sitzung>>(SITZUNGEN(), leer, (d) => ({ ...d, liste: d.liste.filter((x) => x.h !== h) }));
}

/**
 * Lehrkraft zur Sitzung; verlängert kurze Sitzungen bei Nutzung (höchstens alle 10 Minuten geschrieben).
 * `ruht`: Die Seite fragt von selbst, seit Minuten war niemand da – das verlängert nichts.
 */
export async function sitzung(s: string | undefined | null, ruht = false): Promise<Lehrkraft | null> {
  if (!s || s.length > 100) return null;
  const h = sha(s);
  const jetzt = Date.now();
  const d = await lies<Liste<Sitzung>>(SITZUNGEN());
  const x = d?.liste.find((y) => y.h === h);
  if (!x || x.bis < jetzt) return null;
  const lk = await lehrkraft(x.lk);
  if (!lk || lk.pwAt > x.at) return null;
  if (!x.lang && !ruht && jetzt - (x.bis - KURZ) > 10 * 60 * 1000) {
    await aendere<Liste<Sitzung>>(SITZUNGEN(), leer, (dd) => ({ ...dd, liste: dd.liste.map((y) => (y.h === h ? { ...y, bis: jetzt + KURZ } : y)).filter((y) => y.bis > jetzt) }));
  }
  return lk;
}

export async function einladen(von: Lehrkraft) {
  if (!von.admin) throw new Ungueltig("recht", "Nur die Verwaltung kann einladen.");
  const s = schluessel();
  const jetzt = Date.now();
  await aendere<Liste<Einladung>>(EINLADUNGEN(), leer, (d) => ({ ...d, liste: [...d.liste.filter((x) => x.bis > jetzt), { h: sha(s), von: von.id, bis: jetzt + 7 * TAG }] }));
  return s;
}

export async function einladungGueltig(s: unknown) {
  if (typeof s !== "string" || s.length > 100) return false;
  const d = await lies<Liste<Einladung>>(EINLADUNGEN());
  return !!d?.liste.some((x) => x.h === sha(s) && x.bis > Date.now() && !x.fuer);
}

export async function registrieren(e: { einladung: unknown; name: unknown; login: unknown; passwort: unknown }) {
  const name = sauber(e.name, 60, "Anzeigename");
  const login = pruefeLogin(e.login);
  const pw = pruefePasswort(e.passwort);
  const hash = await passwortHash(pw);
  const ein = typeof e.einladung === "string" ? e.einladung : "";
  const h = sha(ein);
  // Einladung einlösen (nur einmal)
  let gueltig = false;
  await aendere<Liste<Einladung>>(EINLADUNGEN(), leer, (d) => {
    gueltig = d.liste.some((x) => x.h === h && x.bis > Date.now() && !x.fuer);
    return { ...d, liste: d.liste.filter((x) => !(x.h === h && !x.fuer) && x.bis > Date.now()) };
  });
  if (!gueltig) throw new Ungueltig("einladung", "Die Einladung ist abgelaufen oder wurde schon benutzt.");
  const lk = await gesperrt("lehrkraefte", async () => {
    const d = (await lies<Liste<Lehrkraft>>(LISTE())) ?? leer<Lehrkraft>();
    if (d.liste.some((l) => l.login === login)) throw new Ungueltig("login", "Diesen Benutzernamen gibt es schon.");
    if (d.liste.length >= 500) throw new Ungueltig("login", "Zu viele Konten.");
    const jetzt = Date.now();
    const neu: Lehrkraft = { id: neueId(), name, login, hash, admin: false, erstellt: jetzt, pwAt: jetzt };
    await schreib(LISTE(), { ...d, liste: [...d.liste, neu] });
    return neu;
  });
  return { lk, sitzung: await neueSitzung(lk.id, false) };
}

/**
 * Link zum Zurücksetzen des Passworts (Verwaltung oder Konsole; 3 Tage, einmal gültig) – statt das
 * Konto zu entfernen, was alle Aufträge löschen würde. Ein neuer Link ersetzt ältere.
 */
export async function passwortLink(von: Lehrkraft | null, id: string) {
  if (von && !von.admin) throw new Ungueltig("recht", "Nur die Verwaltung kann Passwörter zurücksetzen.");
  if (!(await lehrkraft(id))) throw new Ungueltig("id", "Konto nicht gefunden.");
  const s = schluessel();
  const jetzt = Date.now();
  await aendere<Liste<Einladung>>(EINLADUNGEN(), leer, (d) => ({ ...d, liste: [...d.liste.filter((x) => x.bis > jetzt && x.fuer !== id), { h: sha(s), von: von?.id ?? "konsole", bis: jetzt + 3 * TAG, fuer: id }] }));
  return s;
}

/** Wem gehört der Link zum Zurücksetzen? (null: ungültig) */
export async function passwortLinkInfo(s: unknown) {
  if (typeof s !== "string" || s.length > 100) return null;
  const d = await lies<Liste<Einladung>>(EINLADUNGEN());
  const x = d?.liste.find((y) => y.h === sha(s) && y.bis > Date.now() && y.fuer);
  const lk = x?.fuer ? await lehrkraft(x.fuer) : null;
  return lk ? { name: lk.name, login: lk.login } : null;
}

/** Neues Passwort mit dem Link setzen; alte Sitzungen enden, dieses Gerät wird angemeldet */
export async function passwortSetzen(e: { link: unknown; passwort: unknown }) {
  const hash = await passwortHash(pruefePasswort(e.passwort));
  const h = sha(typeof e.link === "string" ? e.link : "");
  const treffer: { fuer: string | null } = { fuer: null };
  await aendere<Liste<Einladung>>(EINLADUNGEN(), leer, (d) => {
    treffer.fuer = d.liste.find((y) => y.h === h && y.bis > Date.now() && y.fuer)?.fuer ?? null;
    return { ...d, liste: d.liste.filter((y) => !(y.h === h && y.fuer) && y.bis > Date.now()) };
  });
  const id = treffer.fuer;
  if (!id) throw new Ungueltig("link", "Der Link ist abgelaufen oder wurde schon benutzt.");
  const lk = await gesperrt("lehrkraefte", async () => {
    const d = (await lies<Liste<Lehrkraft>>(LISTE())) ?? leer<Lehrkraft>();
    const ziel = d.liste.find((l) => l.id === id);
    if (!ziel) throw new Ungueltig("link", "Dieses Konto gibt es nicht mehr.");
    const neu: Lehrkraft = { ...ziel, hash, pwAt: Date.now() };
    await schreib(LISTE(), { ...d, liste: d.liste.map((l) => (l.id === id ? neu : l)) });
    return neu;
  });
  return { lk, sitzung: await neueSitzung(lk.id, false) };
}

export async function profilAendern(lk: Lehrkraft, e: { name?: unknown; alt?: unknown; neu?: unknown }) {
  const name = e.name === undefined ? lk.name : sauber(e.name, 60, "Anzeigename");
  let hash = lk.hash;
  let pwAt = lk.pwAt;
  if (e.neu !== undefined) {
    const alt = typeof e.alt === "string" ? e.alt : "";
    if (!(await passwortPruefen(alt, lk.hash))) throw new Ungueltig("alt", "Das bisherige Passwort stimmt nicht.");
    hash = await passwortHash(pruefePasswort(e.neu, "Neues Passwort"));
    pwAt = Date.now();
  }
  await gesperrt("lehrkraefte", async () => {
    const d = (await lies<Liste<Lehrkraft>>(LISTE())) ?? leer<Lehrkraft>();
    await schreib(LISTE(), { ...d, liste: d.liste.map((l) => (l.id === lk.id ? { ...l, name, hash, pwAt } : l)) });
  });
  // nach einem neuen Passwort gelten alte Sitzungen nicht mehr: neue Sitzung für dieses Gerät
  return pwAt !== lk.pwAt ? neueSitzung(lk.id, false) : null;
}

export async function schulInfoAendern(lk: Lehrkraft, e: { schule?: unknown; kontakt?: unknown }) {
  if (!lk.admin) throw new Ungueltig("recht", "Nur die Verwaltung kann das ändern.");
  const alt = await schulInfo();
  const neu: SchulInfo = {
    v: 1,
    name: e.schule === undefined ? alt?.name ?? "" : sauber(e.schule, 120, "Name der Schule"),
    kontakt: e.kontakt === undefined ? alt?.kontakt ?? "" : sauber(e.kontakt, 300, "Datenschutz-Kontakt", { zeilen: true }),
    erstellt: alt?.erstellt ?? Date.now(),
  };
  await schreib(SCHULE(), neu);
  return neu;
}

/** Konto entfernen (nur Verwaltung, nicht das letzte Verwaltungskonto). Aufträge löscht der Aufrufer. */
export async function entfernen(von: Lehrkraft, id: string) {
  if (!von.admin) throw new Ungueltig("recht", "Nur die Verwaltung kann Konten entfernen.");
  await gesperrt("lehrkraefte", async () => {
    const d = (await lies<Liste<Lehrkraft>>(LISTE())) ?? leer<Lehrkraft>();
    const ziel = d.liste.find((l) => l.id === id);
    if (!ziel) throw new Ungueltig("id", "Konto nicht gefunden.");
    if (ziel.admin && d.liste.filter((l) => l.admin).length === 1) throw new Ungueltig("id", "Das letzte Verwaltungskonto bleibt.");
    await schreib(LISTE(), { ...d, liste: d.liste.filter((l) => l.id !== id) });
  });
  await aendere<Liste<Sitzung>>(SITZUNGEN(), leer, (d) => ({ ...d, liste: d.liste.filter((x) => x.lk !== id) }));
}

/** Abgelaufene Sitzungen und Einladungen aufräumen */
export async function aufraeumen() {
  const jetzt = Date.now();
  await aendere<Liste<Sitzung>>(SITZUNGEN(), leer, (d) => ({ ...d, liste: d.liste.filter((x) => x.bis > jetzt) }));
  await aendere<Liste<Einladung>>(EINLADUNGEN(), leer, (d) => ({ ...d, liste: d.liste.filter((x) => x.bis > jetzt) }));
}

