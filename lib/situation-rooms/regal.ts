/**
 * Bücherregal (nur Server): Kennwortschutz und Dateien aus „regal-build“ (scripts/regale.mjs).
 *
 * Hier steht nicht das Kennwort, sondern nur ein Prüfwert: Kennwort → scrypt → Schlüssel → SHA-256.
 * Den Schlüssel bekommt nur, wer das Kennwort kennt; er liegt als Cookie auf dem Gerät und lässt
 * sich aus dem Prüfwert nicht zurückrechnen. Neues Kennwort = neuer Prüfwert, alle Geräte fragen neu.
 */
import { createHash, scrypt, timingSafeEqual } from "crypto";
import { readFile, stat } from "fs/promises";
import { createReadStream } from "fs";
import path from "path";
import { Readable } from "stream";
import { cookies } from "next/headers";
import type { RoomId } from "./rooms";

const SALT = "4777066cdcad083c1b5cf65dc1b71748";
const CHECK = "bfb653b6376dc6d0b61ef971d6607fb164b1c0ce9f44160f2733e381c8e3721d";
export const COOKIE = "lenguini-regal";

export const fits = (key: string) => timingSafeEqual(createHash("sha256").update(key).digest(), Buffer.from(CHECK, "hex"));

/** Schlüssel zum Kennwort (Groß-/Kleinschreibung egal) oder null */
export async function unlock(password: string): Promise<string | null> {
  const key = await new Promise<string>((ok, no) => scrypt(password.trim().toLowerCase(), SALT, 32, { N: 32768, r: 8, p: 1, maxmem: 67108864 }, (e, k) => (e ? no(e) : ok(k.toString("hex")))));
  return fits(key) ? key : null;
}

/** Bücherregale offen für alle (seit 2026-12-27); `false` stellt die Kennwortsperre wieder her */
const OFFEN = true;

export async function allowed() {
  if (OFFEN) return true;
  const key = (await cookies()).get(COOKIE)?.value;
  return !!key && fits(key);
}

const DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), "regal-build");

export interface RegalFile {
  id: string;
  name: string;
  size: number;
  url: string;
}

export async function regalFiles(room: RoomId): Promise<RegalFile[]> {
  return JSON.parse(await readFile(path.join(/*turbopackIgnore: true*/ DIR, `${room}.json`), "utf8"));
}

export async function regalPdf(id: string) {
  if (!/^[a-z]+-[0-9a-f]{12}$/.test(id)) return null;
  const file = path.join(/*turbopackIgnore: true*/ DIR, `${id}.pdf`);
  const s = await stat(/*turbopackIgnore: true*/ file).catch(() => null);
  return s ? { size: s.size, body: Readable.toWeb(createReadStream(/*turbopackIgnore: true*/ file)) as ReadableStream<Uint8Array> } : null;
}
