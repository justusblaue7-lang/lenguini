import { allowed, regalPdf } from "@/lib/situation-rooms/regal";
import { SCHULE } from "@/lib/schule/typen";

/** Eine PDF aus dem Bücherregal – nur mit Kennwort. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (SCHULE) return new Response(null, { status: 404 });
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
  if (!(await allowed())) return new Response("Kennwort erforderlich", { status: 401, headers });
  const pdf = await regalPdf((await params).id);
  if (!pdf) return new Response("Not found", { status: 404, headers });
  return new Response(pdf.body, { headers: { ...headers, "Content-Type": "application/pdf", "Content-Length": String(pdf.size), "Content-Disposition": "inline" } });
}
