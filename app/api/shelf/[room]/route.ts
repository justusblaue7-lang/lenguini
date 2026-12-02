import { NextResponse } from "next/server";
import { ROOMS, type RoomId } from "@/lib/situation-rooms/rooms";
import { driveConfigured, shelfFiles } from "@/lib/situation-rooms/drive";

/** Die PDFs im Bücherregal eines Situation Rooms (aus Google Drive, lib/situation-rooms/drive.ts). */
export async function GET(_req: Request, { params }: { params: Promise<{ room: string }> }) {
  const { room } = await params;
  if (!ROOMS.some((r) => r.id === room)) return NextResponse.json({ error: "unknown room" }, { status: 404 });
  try {
    const files = await shelfFiles(room as RoomId);
    return NextResponse.json({ configured: driveConfigured(), files }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ configured: driveConfigured(), files: [], error: "drive" }, { status: 502 });
  }
}
