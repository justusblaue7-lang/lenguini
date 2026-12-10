/**
 * Bücherregale der Situation Rooms: stellt die PDFs aus dem Projektordner „Bücherregale“ auf die Seite.
 * PDF in „Bücherregal - <Raum>“ legen, veröffentlichen – fertig. Reihenfolge = Dateiname.
 * Läuft vor jedem Build und Dev-Start; Ausgabe regal-build (nicht eingecheckt, Namen ohne Umlaute);
 * von dort gibt sie nur app/api/regal heraus, nach Eingabe des Kennworts.
 */
import fs from "fs";
import path from "path";
import { createHash } from "crypto";

const ROOMS = {
  job: "Der ideale Job",
  frieden: "Politische Verhandlung",
  zukunft: "Die Zukunftsstadt",
  bestseller: "Der Bestseller",
  studio: "Der nächste Netflix-Hit",
  business: "Mein erstes Business",
  // Corporate Education
  office: "Das Büro 2035",
  factory: "Die Smart Factory",
  klinik: "Die Gesundheitsstation der Zukunft",
};
const here = path.join(import.meta.dirname, "..");
const out = path.join(here, "regal-build");
const norm = (s) => s.normalize("NFC").toLowerCase();
// macOS zerlegt Umlaute in Dateinamen: Ordner über den normalisierten Namen finden
const find = (dir, ok) => (fs.existsSync(dir) ? fs.readdirSync(dir).find((n) => ok(norm(n))) : undefined);

fs.rmSync(path.join(here, "public", "regal"), { recursive: true, force: true });
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
const base = find(here, (n) => n === "bücherregale");
for (const [room, title] of Object.entries(ROOMS)) {
  const dir = base && find(path.join(here, base), (n) => n.startsWith("bücherregal") && n.endsWith(norm(title)));
  if (!dir) throw new Error(`Ordner „Bücherregal - ${title}“ fehlt`);
  const src = path.join(here, base, dir);
  const files = fs
    .readdirSync(src)
    .filter((n) => /\.pdf$/i.test(n) && !n.startsWith("."))
    .sort((a, b) => a.localeCompare(b, "de", { numeric: true }))
    .map((n) => {
      const name = n.normalize("NFC");
      const id = `${room}-${createHash("sha1").update(name).digest("hex").slice(0, 12)}`;
      fs.copyFileSync(path.join(src, n), path.join(out, `${id}.pdf`));
      return { id, name, size: fs.statSync(path.join(src, n)).size, url: `/api/regal/datei/${id}` };
    });
  fs.writeFileSync(path.join(out, `${room}.json`), JSON.stringify(files));
  console.log(`Bücherregal - ${title}: ${files.length} PDF`);
}
