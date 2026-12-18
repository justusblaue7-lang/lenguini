import { NextResponse } from "next/server";
import { ROOMS, type RoomId } from "@/lib/situation-rooms/rooms";
import { allowed, regalFiles } from "@/lib/situation-rooms/regal";
import { SCHULE } from "@/lib/schule/typen";

const headers = { "Cache-Control": "private, no-store" };

/** Die PDFs im Bücherregal eines Raums – nur mit Kennwort. */
export async function GET(_req: Request, { params }: { params: Promise<{ room: string }> }) {
  if (SCHULE) return new Response(null, { status: 404 });
  const { room } = await params;
  if (!ROOMS.some((r) => r.id === room)) return NextResponse.json({ error: "unknown room" }, { status: 404, headers });
  if (!(await allowed())) return NextResponse.json({ locked: true }, { headers });
  return NextResponse.json({ files: await regalFiles(room as RoomId) }, { headers });
}
