/**
 * Gemeinsames für alle Schnittstellen des Schulservers: nur im Schulserver-Build erreichbar,
 * schreibende Anfragen nur von der eigenen Seite, Fehler ohne Interna, Cookies nur technisch
 * notwendig (Anmeldung), Drosselung je (gehashter) IP-Adresse.
 */
import { NextResponse, type NextRequest } from "next/server";
import { RUHE_KOPF, SCHULE, type Auftrag, type Schueler } from "../typen";
import { drossel, ipSchluessel, ueberLimit } from "./drosseln";
import { liesBegrenzt } from "./auftraege";
import { sitzung, type Lehrkraft } from "./konten";
import { geraet, geteiltesGeraet } from "./abgaben";
import { Ungueltig, type Konflikt } from "../pruefen";

export const LK_COOKIE = "lk";
export const schuelerCookie = (code: string) => `sr_${code}`;
const SCHUELER_TAGE = 180;

export function json(daten: unknown, status = 200) {
  return NextResponse.json(daten, { status, headers: { "Cache-Control": "no-store" } });
}

export const fehler = (status: number, meldung: string, feld?: string) => json({ fehler: meldung, ...(feld ? { feld } : {}) }, status);

export function istHttps(req: NextRequest) {
  return req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https";
}

/**
 * Feste Adresse für Links, QR-Codes, Aushänge und Einladungen (LENGUINI_ADRESSE, z. B.
 * https://lenguini.meine-schule.de). Ohne sie nehmen die Seiten die Adresse, unter der die
 * Lehrkraft den Server gerade geöffnet hat – im Schulnetz oft eine interne, die zu Hause nicht geht.
 */
export function oeffentlicheAdresse(): string | null {
  const roh = process.env.LENGUINI_ADRESSE?.trim();
  if (!roh) return null;
  try {
    const u = new URL(roh);
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null;
  } catch {
    return null;
  }
}

/**
 * Adresse des Geräts. Der Schulserver startet mit scripts/schule-ip.mjs, das X-Forwarded-For auf
 * die echte Adresse setzt (direkt oder über LENGUINI_PROXY vertrauenswürdige Proxys) – Geräte
 * können sie also nicht fälschen.
 */
export function ip(req: NextRequest) {
  const kette = req.headers.get("x-forwarded-for")?.split(",") ?? [];
  return kette[kette.length - 1]?.trim() || "direkt";
}

/** false, wenn das Limit erreicht ist (jede Anfrage zählt) */
export function erlaubt(req: NextRequest, art: string, max: number, fensterMs: number) {
  return drossel(`${art}:${ipSchluessel(ip(req))}`, max, fensterMs);
}

/** Nur Fehlversuche zählen: vorher `zuVieleFehler` fragen, nach einem Fehlschlag `fehlversuch` */
export function zuVieleFehler(req: NextRequest, art: string, max: number) {
  return ueberLimit(`${art}:${ipSchluessel(ip(req))}`, max);
}
export function fehlversuch(req: NextRequest, art: string, fensterMs: number) {
  drossel(`${art}:${ipSchluessel(ip(req))}`, Number.MAX_SAFE_INTEGER, fensterMs);
}

/** Schreibende Anfragen nur von der eigenen Seite (gegen CSRF; zusätzlich SameSite-Cookies) */
export function eigeneHerkunft(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    const o = new URL(origin).host;
    return o === req.headers.get("host") || o === req.headers.get("x-forwarded-host")?.split(",")[0].trim();
  } catch {
    return false;
  }
}

type Ctx<P> = { params: Promise<P> };

/** Route Handler mit Schulserver-Schalter, Herkunftsprüfung und Fehlerbehandlung */
export function route<P = Record<string, never>>(h: (req: NextRequest, p: P) => Promise<Response>) {
  return async (req: NextRequest, ctx: Ctx<P>): Promise<Response> => {
    if (!SCHULE) return new NextResponse(null, { status: 404 });
    if (req.method !== "GET" && req.method !== "HEAD" && !eigeneHerkunft(req)) return fehler(403, "Anfrage abgelehnt");
    try {
      return await h(req, await ctx.params);
    } catch (e) {
      if (e instanceof Error && e.name === "Ungueltig") return fehler(400, e.message, (e as Ungueltig).feld);
      if (e instanceof Error && e.name === "Konflikt") return json({ fehler: e.message, konflikt: (e as Konflikt).teile, ...(e as Konflikt).daten }, 409);
      if (e instanceof SyntaxError) return fehler(400, "Ungültige Anfrage");
      // Tab mitten im Hochladen geschlossen: kein Fehler des Servers, und niemand wartet auf die Antwort
      if (req.signal.aborted || (e as { code?: unknown } | null)?.code === "ECONNRESET") return fehler(400, "Anfrage abgebrochen");
      console.error("[schule]", e instanceof Error ? `${e.name}: ${e.message}` : "Fehler");
      return fehler(500, "Das hat nicht geklappt. Bitte gleich noch einmal versuchen.");
    }
  };
}

/** JSON-Körper mit Obergrenze */
export async function koerper(req: NextRequest, max = 64 * 1024): Promise<Record<string, unknown>> {
  if (Number(req.headers.get("content-length") ?? 0) > max) throw new Ungueltig("koerper", "Die Anfrage ist zu groß.");
  const b = await liesBegrenzt(req.body, max);
  const d = JSON.parse(b.toString("utf8") || "{}") as unknown;
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new Ungueltig("koerper", "Ungültige Anfrage");
  return d as Record<string, unknown>;
}

/** Die Seite fragt von selbst, seit Minuten war niemand da: verlängert keine Anmeldung */
const ruht = (req: NextRequest) => req.headers.get(RUHE_KOPF) === "1";

export async function lehrkraftAus(req: NextRequest): Promise<Lehrkraft | null> {
  return sitzung(req.cookies.get(LK_COOKIE)?.value, ruht(req));
}

export function setzeLehrkraftCookie(res: NextResponse, req: NextRequest, wert: string, maxAge?: number) {
  res.cookies.set(LK_COOKIE, wert, { httpOnly: true, sameSite: "strict", secure: istHttps(req), path: "/", ...(maxAge ? { maxAge } : {}) });
}

/** Geräte-Schlüssel der Lernenden: auf eigenen Geräten 180 Tage, auf geteilten bis zum Schließen des Browsers (höchstens GETEILT_RUHE ohne Nutzung) */
export function setzeSchuelerCookie(res: NextResponse, req: NextRequest, code: string, wert: string, geteilt = false) {
  res.cookies.set(schuelerCookie(code), wert, { httpOnly: true, sameSite: "strict", secure: istHttps(req), path: "/", ...(geteilt ? {} : { maxAge: SCHUELER_TAGE * 24 * 60 * 60 }) });
}

export function loescheCookie(res: NextResponse, name: string) {
  res.cookies.set(name, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
}

export async function schuelerAus(req: NextRequest, a: Auftrag) {
  return geraet(a, req.cookies.get(schuelerCookie(a.code))?.value, ruht(req));
}
/** auf diesem Gerät mit „Schulgerät oder geteilt“ angemeldet? */
export function istGeteilt(req: NextRequest, a: Auftrag, x: Schueler) {
  return geteiltesGeraet(x, req.cookies.get(schuelerCookie(a.code))?.value);
}

/**
 * Geteiltes Gerät: Der Tab nennt die Person, für die er spricht. Ist inzwischen jemand anderes
 * angemeldet, passt sie nicht mehr. Ohne Angabe (ältere Seite) entscheidet allein das Cookie.
 */
export function istAnderePerson(x: { id: string }, gemeint: unknown) {
  return gemeint !== undefined && gemeint !== null && gemeint !== "" && gemeint !== x.id;
}
