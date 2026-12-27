import { NextResponse, type NextRequest } from "next/server";
import { fits, unlock } from "@/lib/situation-rooms/regal";
import { POOLS } from "@/lib/situation-rooms/pools";
import { ROOMS } from "@/lib/situation-rooms/rooms";
import { SCHULE } from "@/lib/schule/typen";
import { lehrkraftAus } from "@/lib/schule/server/http";
import { DEMO, DEMO_RAUM } from "@/lib/schule/demo/schalter";

/**
 * Der vollständige Aufgabenpool eines Raums. Auf der Website sieht man im Raum nur die
 * Beispielprojekte; den Pool gibt es nach dem Kennwort (dasselbe wie beim Bücherregal, eigenes
 * Cookie). Auf dem Schulserver bekommen ihn angemeldete Lehrkräfte. Im Test-Server auf der Seite
 * „Für Lehrkräfte“ (lib/schule/demo) ist der Pool des Politik-Banketts frei – nur dieser Raum.
 */
const COOKIE = "lenguini-pool";

async function darf(req: NextRequest) {
  if (SCHULE) return !!(await lehrkraftAus(req));
  if (DEMO && req.nextUrl.searchParams.get("raum") === DEMO_RAUM && req.nextUrl.searchParams.get("demo") === "1") return true;
  const key = req.cookies.get(COOKIE)?.value;
  return !!key && fits(key);
}

export async function GET(req: NextRequest) {
  const raum = req.nextUrl.searchParams.get("raum");
  if (!ROOMS.some((r) => r.id === raum)) return NextResponse.json({ ok: false }, { status: 400 });
  if (!(await darf(req))) return NextResponse.json({ ok: false, locked: true }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ ok: true, tasks: POOLS[raum as keyof typeof POOLS] ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}

/** Pool aufschließen: richtiges Kennwort setzt für 30 Tage das Cookie (nur Website). */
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
  res.cookies.set(COOKIE, key, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/pool", maxAge: 60 * 60 * 24 * 30 });
  return res;
}
