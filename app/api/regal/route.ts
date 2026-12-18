import { NextResponse } from "next/server";
import { COOKIE, unlock } from "@/lib/situation-rooms/regal";
import { SCHULE } from "@/lib/schule/typen";

/** Bücherregal aufschließen: richtiges Kennwort setzt für 30 Tage das Cookie. */
export async function POST(req: Request) {
  if (SCHULE) return new Response(null, { status: 404 });
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  const password = body?.password;
  const key = typeof password === "string" && password.length <= 100 ? await unlock(password) : null;
  if (!key) {
    // bremst automatisches Ausprobieren
    await new Promise((r) => setTimeout(r, 1000));
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, key, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/regal", maxAge: 60 * 60 * 24 * 30 });
  return res;
}
