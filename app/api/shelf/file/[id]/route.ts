import { shelfPdf } from "@/lib/situation-rooms/drive";

/** Eine PDF aus dem Bücherregal: zum Lesen im Raum oder mit ?download=1 als Download. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pdf = await shelfPdf(id).catch(() => null);
  if (!pdf) return new Response("Not found", { status: 404 });
  const download = new URL(req.url).searchParams.has("download");
  const name = pdf.name.toLowerCase().endsWith(".pdf") ? pdf.name : `${pdf.name}.pdf`;
  const ascii = name.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");
  return new Response(pdf.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
}
