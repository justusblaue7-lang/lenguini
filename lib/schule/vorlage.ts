/**
 * Vorlage der Lehrkraft: Was sie im Projekttool auf das Whiteboard einer Aufgabe legt (z. B. die
 * angepasste Mindmap) und unter Recall einträgt, finden ihre Lernenden beim ersten Öffnen vor.
 *
 * Ohne Abhängigkeiten von Node – Schulserver (lib/schule/server) und Test-Server im Browser
 * (lib/schule/demo) prüfen und ändern die Vorlage mit denselben Funktionen.
 */
import { VOCAB } from "../situation-rooms/vocab";
import { sauber, Ungueltig } from "./pruefen";
import { GRENZEN, istVollstaendig, type AuftragAufgabe, type RecallVorlage, type Vorlage } from "./typen";

/** Länge in Bytes (UTF-8), ohne Buffer */
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Whiteboard für die Vorlage: nur die Elemente (ohne Ausschnitt); leer = keine Vorlage */
function boardAus(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string") throw new Ungueltig("board", "Whiteboard ungültig");
  if (bytes(v) > GRENZEN.vorlageBoard) throw new Ungueltig("board", `Das Whiteboard ist für die Vorlage zu groß (höchstens ${GRENZEN.vorlageBoard / 1024} KB). Bilder bitte als Material ins Bücherregal legen.`);
  let items: unknown;
  try {
    const d = JSON.parse(v) as { v?: unknown; items?: unknown };
    if (d.v !== 1 || !Array.isArray(d.items)) throw new Error();
    items = d.items;
  } catch {
    throw new Ungueltig("board", "Whiteboard ungültig");
  }
  const liste = items as unknown[];
  if (liste.some((i) => !i || typeof i !== "object" || Array.isArray(i))) throw new Ungueltig("board", "Whiteboard ungültig");
  return liste.length ? JSON.stringify({ v: 1, items: liste }) : null;
}

const istIdKarte = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);

/** Recall für die Vorlage: bekannte Wörter des Raums (ohne doppelte) und Karten mit Frage; leer = keine Vorlage */
function recallAus(v: unknown): RecallVorlage | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const woerter = [...new Set((Array.isArray(r.woerter) ? r.woerter : []).filter((w): w is string => typeof w === "string" && Object.prototype.hasOwnProperty.call(VOCAB, w)))];
  if (woerter.length > GRENZEN.vorlageWoerter) throw new Ungueltig("recall", `Recall: höchstens ${GRENZEN.vorlageWoerter} Wörter`);
  const roh = Array.isArray(r.karten) ? r.karten : [];
  if (roh.length > GRENZEN.vorlageKarten) throw new Ungueltig("recall", `Recall: höchstens ${GRENZEN.vorlageKarten} Karten`);
  const ids = new Set<string>();
  const karten: RecallVorlage["karten"] = [];
  roh.forEach((k, i) => {
    const x = (k ?? {}) as Record<string, unknown>;
    if (!istIdKarte(x.id) || ids.has(x.id)) throw new Ungueltig("recall", `Recall: Karte ${i + 1} ungültig`);
    ids.add(x.id);
    const q = sauber(x.q, GRENZEN.vorlageKarte, `Recall: Karte ${i + 1}`, { leer: true });
    const a = sauber(x.a, GRENZEN.vorlageKarte, `Recall: Antwort zu Karte ${i + 1}`, { leer: true });
    if (q) karten.push({ id: x.id, q, a });
  });
  return woerter.length || karten.length ? { woerter, karten } : null;
}

/** leere Vorlage fällt ganz weg */
const oderNichts = (v: Vorlage): Vorlage | undefined => (Object.keys(v.boards).length || v.recall ? v : undefined);

/**
 * Teil der Vorlage ändern – `{ teil: "board", tid, board }` oder `{ teil: "recall", recall }`.
 * Wirft Ungueltig bei falschen Eingaben, unbekannter Aufgabe oder zu großer Vorlage.
 */
export function vorlageAendern(alt: Vorlage | undefined, aufgaben: Pick<AuftragAufgabe, "id">[], eingabe: unknown): Vorlage | undefined {
  if (!eingabe || typeof eingabe !== "object") throw new Ungueltig("vorlage", "Vorlage fehlt");
  const e = eingabe as Record<string, unknown>;
  const v: Vorlage = { boards: { ...(alt?.boards ?? {}) }, recall: alt?.recall ?? null };
  if (e.teil === "board") {
    const tid = e.tid;
    if (typeof tid !== "string" || !aufgaben.some((t) => t.id === tid)) throw new Ungueltig("aufgabe", "Diese Aufgabe gibt es nicht (mehr).");
    const board = boardAus(e.board);
    if (board) v.boards[tid] = board;
    else delete v.boards[tid];
    const gesamt = Object.values(v.boards).reduce((n, b) => n + bytes(b), 0);
    if (gesamt > GRENZEN.vorlageBoards) throw new Ungueltig("board", `Die Whiteboards dieses Auftrags sind zusammen zu groß für die Vorlage (höchstens ${GRENZEN.vorlageBoards / 1024 / 1024} MB). Bilder bitte als Material ins Bücherregal legen.`);
  } else if (e.teil === "recall") {
    v.recall = recallAus(e.recall);
  } else throw new Ungueltig("teil", "Teil der Vorlage unbekannt");
  return oderNichts(v);
}

/** Nach dem Ändern der Aufgaben: Whiteboards gelöschter Aufgaben fallen weg */
export function vorlageFuer(v: Vorlage | undefined, aufgaben: Pick<AuftragAufgabe, "id">[]): Vorlage | undefined {
  if (!v) return undefined;
  const ids = new Set(aufgaben.map((t) => t.id));
  const boards = Object.fromEntries(Object.entries(v.boards).filter(([tid]) => ids.has(tid)));
  return oderNichts({ boards, recall: v.recall });
}

/** Kopie eines Auftrags: Die Aufgaben haben neue IDs (`neu` ordnet alt → neu zu) */
export function vorlageKopie(v: Vorlage | undefined, neu: Map<string, string>): Vorlage | undefined {
  if (!v) return undefined;
  const boards: Record<string, string> = {};
  for (const [tid, b] of Object.entries(v.boards)) {
    const n = neu.get(tid);
    if (n) boards[n] = b;
  }
  return oderNichts({ boards, recall: v.recall });
}

/** Was Lernende bekommen: Whiteboards nur zu Aufgaben, die sie sehen */
export function vorlageOeffentlich(v: Vorlage | undefined, aufgaben: AuftragAufgabe[]): Vorlage | undefined {
  return vorlageFuer(v, aufgaben.filter(istVollstaendig));
}
