/**
 * Auftrag im Link (Test-Server): Der Test-Server liegt nur im Browser der Lehrkraft. Damit Lernende
 * den Auftrag trotzdem auf ihrem eigenen Gerät öffnen können, steckt er gepackt im Link – hinter dem
 * „#“ (/a/<code>#t=…). Dieser Teil einer Adresse wird nie an einen Server geschickt: Lenguini sieht
 * ihn nicht. Das Gerät der Lernenden legt den Auftrag beim Öffnen in seinem eigenen Test-Server an
 * (server.ts, ausLink). Material aus dem Bücherregal reist nicht mit – dafür wäre der Link zu lang.
 */

/** Kennung der Lehrkraft bei Aufträgen, die über einen Link auf dieses Gerät kamen */
export const GETEILT = "geteilt";

/** Schlüssel im Teil hinter „#“ */
const SCHLUESSEL = "t";

function base64url(b: Uint8Array) {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function ausBase64url(s: string) {
  const roh = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const b = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i++) b[i] = roh.charCodeAt(i);
  return b;
}

async function durch(b: Uint8Array, strom: CompressionStream | DecompressionStream) {
  const r = new Blob([b as BlobPart]).stream().pipeThrough(strom);
  return new Uint8Array(await new Response(r).arrayBuffer());
}

/** Daten → Text für den Link (JSON, gepackt, base64url) */
export async function packen(daten: unknown): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(daten));
  return base64url(await durch(json, new CompressionStream("deflate-raw")));
}

/** Text aus dem Link → Daten; null, wenn er kaputt ist */
export async function auspacken(text: string): Promise<unknown> {
  try {
    const json = await durch(ausBase64url(text), new DecompressionStream("deflate-raw"));
    return JSON.parse(new TextDecoder().decode(json)) as unknown;
  } catch {
    return null;
  }
}

/** Teil hinter „#“ für einen gepackten Auftrag */
export const linkAnhang = (gepackt: string) => `#${SCHLUESSEL}=${gepackt}`;

/** gepackter Auftrag aus der aktuellen Adresse (oder null) */
export function gepacktAusAdresse(): string | null {
  if (typeof window === "undefined") return null;
  const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const t = h.get(SCHLUESSEL);
  return t && /^[A-Za-z0-9_-]+$/.test(t) ? t : null;
}
