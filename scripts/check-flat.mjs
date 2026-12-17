// Wächter gegen den „Widget-Look“ (Pillen, Kreise, Glas, Glow, Verlaufsschrift).
// Seit Dezember 2026 tauchte zweimal eine alte Fassung von app/page.tsx wieder auf
// (einmal mitcommittet, einmal per Rückgängig im Editor zurückgespeichert).
// Läuft vor jedem Build: findet er etwas, bricht der Build ab, so geht es nicht online.
// Aufruf: node scripts/check-flat.mjs [datei …]   (ohne Angabe: app/ und components/)
// Bewusste Ausnahme: „flach-ok“ mit Begründung in dieselbe oder die Zeile davor schreiben.
import fs from "node:fs";
import path from "node:path";

const ROOTS = ["app", "components"];
const SKIP = [path.join("app", "sr-dev")];

const RULES = [
  { re: /\brounded-full\b/, why: "Kreis/Pille (rounded-full) – höchstens rounded-[2px]" },
  { re: /\bbackdrop-blur/, why: "Glas-Unschärfe (backdrop-blur)" },
  { re: /\bbg-clip-text\b/, why: "Verlaufsschrift (bg-clip-text)" },
  { re: /\bblur-(?:xl|2xl|3xl)\b/, why: "weicher Glow-Fleck (blur-xl/2xl/3xl)" },
  { re: /bg-\[radial-gradient/, why: "Glow-Feld (bg-[radial-gradient…])" },
  { re: /\bshadow-(?:md|lg|xl|2xl)\b|\bshadow-\[0_(?:[1-9]\d|[4-9])px_\d+px/, why: "großer weicher Schatten – Haarlinie statt Schatten" },
  { re: /\bbg-gradient-to-(?:r|l|b|tr|bl|tl)\b/, why: "Farbverlauf als Fläche" },
];

function walk(dir, out) {
  if (SKIP.some((s) => dir === s || dir.startsWith(s + path.sep))) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx|jsx)$/.test(e.name)) out.push(p);
  }
}

const files = process.argv.slice(2);
if (!files.length) for (const r of ROOTS) if (fs.existsSync(r)) walk(r, files);

const hits = [];
for (const f of files) {
  const lines = fs.readFileSync(f, "utf8").split("\n");
  lines.forEach((line, i) => {
    const code = line.trim();
    if (code.startsWith("//") || code.startsWith("{/*") || code.startsWith("/*") || code.startsWith("*")) return;
    if (line.includes("flach-ok") || (lines[i - 1] ?? "").includes("flach-ok")) return;
    for (const { re, why } of RULES) if (re.test(line)) hits.push(`${f}:${i + 1}  ${why}`);
  });
}

if (hits.length) {
  console.error(`\n✗ Widget-Look gefunden (${hits.length} Stellen) – Build abgebrochen:\n`);
  for (const h of hits.slice(0, 40)) console.error("  " + h);
  if (hits.length > 40) console.error(`  … und ${hits.length - 40} weitere`);
  console.error("\nStammt die Datei aus einer alten Fassung? Dann: git checkout <datei>\n");
  process.exit(1);
}
console.log(`✓ flach: ${files.length} Dateien ohne Widget-Look`);
