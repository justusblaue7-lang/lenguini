/**
 * Google Drive als Bücherregal der Situation Rooms (nur auf dem Server).
 *
 * Einrichtung (einmalig):
 * 1. In Google Drive einen Ordner anlegen, z. B. „Lenguini Situation Rooms“, und darin je Raum
 *    einen Unterordner, dessen Name mit dem Buchstaben des Raums beginnt:
 *    „A – Der ideale Job“, „B – Politische Verhandlung“, „C – Stadt der Zukunft“,
 *    „D – Der Bestseller“, „E – Filmstudio“, „F – Ideenwerkstatt“.
 * 2. Den Hauptordner freigeben: „Jeder mit dem Link“ → Betrachter.
 * 3. In der Google Cloud Console die „Google Drive API“ aktivieren und einen API-Schlüssel
 *    anlegen (am besten auf die Drive API beschränkt).
 * 4. Beim Hosting zwei Umgebungsvariablen setzen:
 *    GOOGLE_DRIVE_API_KEY   = der API-Schlüssel
 *    GOOGLE_DRIVE_FOLDER_ID = die ID des Hauptordners (aus der Ordner-URL …/folders/<ID>)
 *
 * Danach erscheint jede PDF, die in einen Raum-Ordner gelegt wird, nach spätestens einer Minute
 * im Bücherregal dieses Raums. Andere Dateitypen werden ignoriert.
 */
import { ROOMS, type RoomId } from "./rooms";

const API = "https://www.googleapis.com/drive/v3/files";

export interface ShelfFile {
  id: string;
  name: string;
  size: number | null;
  modified: string | null;
}

function config() {
  const key = process.env.GOOGLE_DRIVE_API_KEY;
  const root = process.env.GOOGLE_DRIVE_FOLDER_ID;
  return key && root ? { key, root } : null;
}

export function driveConfigured() {
  return config() !== null;
}

async function list(q: string, fields: string, key: string) {
  const url = `${API}?q=${encodeURIComponent(q)}&fields=${encodeURIComponent(fields)}&orderBy=name&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${key}`;
  const res = await fetch(url, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`Drive ${res.status}`);
  return (await res.json()) as { files: Record<string, unknown>[] };
}

/** Die Raum-Ordner unter dem Hauptordner, zugeordnet über den Anfangsbuchstaben. */
async function roomFolders(): Promise<Map<RoomId, string>> {
  const c = config();
  const out = new Map<RoomId, string>();
  if (!c) return out;
  const { files } = await list(`'${c.root}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`, "files(id,name)", c.key);
  for (const f of files) {
    const name = String(f.name ?? "").trim();
    const room = ROOMS.find((r) => new RegExp(`^${r.letter}(\\b|\\s|[-–_.:])`, "i").test(name) || name.toLowerCase() === r.id);
    if (room && !out.has(room.id)) out.set(room.id, String(f.id));
  }
  return out;
}

/** PDFs im Ordner eines Raums. */
export async function shelfFiles(room: RoomId): Promise<ShelfFile[]> {
  const c = config();
  if (!c) return [];
  const folder = (await roomFolders()).get(room);
  if (!folder) return [];
  const { files } = await list(`'${folder}' in parents and mimeType='application/pdf' and trashed=false`, "files(id,name,size,modifiedTime)", c.key);
  return files.map((f) => ({ id: String(f.id), name: String(f.name), size: f.size ? Number(f.size) : null, modified: f.modifiedTime ? String(f.modifiedTime) : null }));
}

/** Lädt eine PDF – nur wenn sie wirklich in einem der Raum-Ordner liegt. */
export async function shelfPdf(id: string): Promise<{ name: string; body: ReadableStream<Uint8Array> } | null> {
  const c = config();
  if (!c || !/^[\w-]{10,}$/.test(id)) return null;
  const meta = await fetch(`${API}/${id}?fields=id,name,mimeType,parents&supportsAllDrives=true&key=${c.key}`, { cache: "no-store" });
  if (!meta.ok) return null;
  const m = (await meta.json()) as { name: string; mimeType: string; parents?: string[] };
  if (m.mimeType !== "application/pdf") return null;
  const allowed = new Set((await roomFolders()).values());
  if (!m.parents?.some((p) => allowed.has(p))) return null;
  const file = await fetch(`${API}/${id}?alt=media&supportsAllDrives=true&key=${c.key}`, { cache: "no-store" });
  if (!file.ok || !file.body) return null;
  return { name: m.name, body: file.body };
}
