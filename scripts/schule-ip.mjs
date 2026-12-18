/**
 * Vorab geladen (node --import ./scripts/schule-ip.mjs server.js): setzt X-Forwarded-For auf die
 * echte Adresse des Geräts, bevor Next die Anfrage sieht. So kann niemand die Drosselung mit einer
 * erfundenen Adresse umgehen oder andere damit aussperren.
 *
 *   LENGUINI_PROXY=0 (Standard)  Server direkt im Netz: Adresse der Verbindung
 *   LENGUINI_PROXY=1             hinter einem Reverse Proxy (z. B. Caddy): dessen letzter Eintrag
 *   LENGUINI_PROXY=n             n vertrauenswürdige Proxys hintereinander
 */
import http from "node:http";

const hops = Math.max(0, Math.min(5, Number.parseInt(process.env.LENGUINI_PROXY ?? "0", 10) || 0));
const emit = http.Server.prototype.emit;

http.Server.prototype.emit = function (ereignis, req, ...rest) {
  if (ereignis === "request" && req && req.headers) {
    const kette = String(req.headers["x-forwarded-for"] ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    kette.push(req.socket?.remoteAddress ?? "");
    // die letzten `hops` Einträge stammen von eigenen Proxys, der davor ist das Gerät
    req.headers["x-forwarded-for"] = kette[Math.max(0, kette.length - 1 - hops)] || "unbekannt";
  }
  return emit.call(this, ereignis, req, ...rest);
};
