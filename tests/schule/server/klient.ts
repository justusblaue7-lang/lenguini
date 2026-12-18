/**
 * Kleiner HTTP-Klient für die Servertests: merkt sich Cookies wie ein Browser und schickt bei
 * schreibenden Anfragen die Kopfzeilen, die ein Browser bei Anfragen von der eigenen Seite setzt.
 */
export const BASIS = process.env.LENGUINI_TEST_URL ?? "";
export const EINRICHTUNGSCODE = process.env.LENGUINI_TEST_EINRICHTUNGSCODE ?? "";

export type Antwort<T = Record<string, unknown>> = { status: number; daten: T; kopf: Headers; cookies: string[] };

export class Klient {
  cookies = new Map<string, string>();
  ip: string | null = null;

  async anfrage<T = Record<string, unknown>>(methode: string, pfad: string, o: { json?: unknown; roh?: BodyInit; kopf?: Record<string, string>; herkunft?: "eigen" | "fremd" | "keine" } = {}): Promise<Antwort<T>> {
    const kopf: Record<string, string> = { ...(o.kopf ?? {}) };
    const herkunft = o.herkunft ?? "eigen";
    if (methode !== "GET" && herkunft === "eigen") {
      kopf["sec-fetch-site"] = "same-origin";
      kopf.origin = BASIS;
    }
    if (herkunft === "fremd") {
      kopf["sec-fetch-site"] = "cross-site";
      kopf.origin = "https://boese.example";
    }
    if (this.ip) kopf["x-forwarded-for"] = this.ip;
    if (this.cookies.size) kopf.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    let body: BodyInit | undefined = o.roh;
    if (o.json !== undefined) {
      body = JSON.stringify(o.json);
      kopf["content-type"] = "application/json";
    }
    const r = await fetch(BASIS + pfad, { method: methode, headers: kopf, body, redirect: "manual" });
    const cookies = r.headers.getSetCookie();
    for (const c of cookies) {
      const [paar] = c.split(";");
      const i = paar.indexOf("=");
      const name = paar.slice(0, i).trim();
      const wert = paar.slice(i + 1).trim();
      if (!wert || /max-age=0/i.test(c)) this.cookies.delete(name);
      else this.cookies.set(name, wert);
    }
    const typ = r.headers.get("content-type") ?? "";
    const daten = (typ.includes("json") ? await r.json() : { text: await r.text() }) as T;
    return { status: r.status, daten, kopf: r.headers, cookies };
  }
  get<T = Record<string, unknown>>(pfad: string, o?: Parameters<Klient["anfrage"]>[2]) {
    return this.anfrage<T>("GET", pfad, o);
  }
  post<T = Record<string, unknown>>(pfad: string, json?: unknown, o: Parameters<Klient["anfrage"]>[2] = {}) {
    return this.anfrage<T>("POST", pfad, { ...o, json });
  }
  put<T = Record<string, unknown>>(pfad: string, json?: unknown, o: Parameters<Klient["anfrage"]>[2] = {}) {
    return this.anfrage<T>("PUT", pfad, { ...o, json });
  }
  patch<T = Record<string, unknown>>(pfad: string, json?: unknown) {
    return this.anfrage<T>("PATCH", pfad, { json });
  }
  delete<T = Record<string, unknown>>(pfad: string) {
    return this.anfrage<T>("DELETE", pfad);
  }
}
