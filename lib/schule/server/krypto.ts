/**
 * Schlüssel, Codes und Passwörter. Passwörter nur als scrypt-Hash (Salz je Passwort);
 * Sitzungs-, Geräte- und Einladungsschlüssel nur als SHA-256 – wer die Daten liest, kann sich
 * damit nicht anmelden.
 */
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { CODE_ZEICHEN } from "../typen";

/** zufällige ID (12 Zeichen, URL-sicher) */
export const neueId = () => randomBytes(9).toString("base64url");

/** geheimer Schlüssel (256 Bit) */
export const schluessel = () => randomBytes(32).toString("base64url");

/** Code aus gut lesbaren Zeichen, gleichverteilt */
export function code(laenge: number) {
  let s = "";
  for (let i = 0; i < laenge; i++) s += CODE_ZEICHEN[randomInt(CODE_ZEICHEN.length)];
  return s;
}

export const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

export function gleich(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const N = 1 << 15;
const R = 8;
const P = 1;
const LAENGE = 64;

function scryptAsync(pw: string, salz: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((ok, fehler) => scrypt(pw.normalize("NFC"), salz, LAENGE, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => (e ? fehler(e) : ok(k))));
}

export async function passwortHash(pw: string) {
  const salz = randomBytes(16);
  const k = await scryptAsync(pw, salz, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salz.toString("base64")}$${k.toString("base64")}`;
}

export async function passwortPruefen(pw: string, gespeichert: string) {
  const t = gespeichert.split("$");
  if (t.length !== 6 || t[0] !== "scrypt") return false;
  const [n, r, p] = [Number(t[1]), Number(t[2]), Number(t[3])];
  if (![n, r, p].every(Number.isFinite) || n > 1 << 20) return false;
  const k = await scryptAsync(pw, Buffer.from(t[4], "base64"), n, r, p);
  const soll = Buffer.from(t[5], "base64");
  return k.length === soll.length && timingSafeEqual(k, soll);
}

/** Vergleichs-Hash, damit unbekannte Benutzernamen gleich lange dauern */
let attrappe: string | null = null;
export async function attrappenHash() {
  attrappe ??= await passwortHash(schluessel());
  return attrappe;
}
