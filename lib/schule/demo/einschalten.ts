/**
 * Test-Server einschalten: Anfragen der Seiten an /api/schule/… beantwortet ab jetzt der Browser
 * (server.ts, erst bei Bedarf geladen). Den Aufgabenpool des Politik-Banketts holt die Seite weiter von
 * lenguini.com – frei zugänglich nur für diesen einen Raum (app/api/pool).
 */
import { DEMO, DEMO_RAUM } from "./schalter";

let an = false;

export function demoEinschalten() {
  if (an || !DEMO || typeof window === "undefined") return;
  an = true;
  const echt = window.fetch.bind(window);
  const ersatz = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let url: URL;
    try {
      url = new URL(input instanceof Request ? input.url : String(input), window.location.href);
    } catch {
      return echt(input, init);
    }
    if (url.origin === window.location.origin) {
      if (url.pathname.startsWith("/api/schule/")) {
        const { demoAntwort } = await import("./server");
        return demoAntwort(input instanceof Request ? new Request(input, init) : new Request(url.href, init));
      }
      const methode = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      if (url.pathname === "/api/pool" && methode === "GET") {
        if (url.searchParams.get("raum") !== DEMO_RAUM) return new Response(JSON.stringify({ ok: false, locked: true }), { status: 401, headers: { "Content-Type": "application/json" } });
        url.searchParams.set("demo", "1");
        return echt(url.href, init);
      }
    }
    return echt(input, init);
  };
  window.fetch = ersatz as typeof window.fetch;
}
