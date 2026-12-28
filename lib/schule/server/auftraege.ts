/**
 * Aufträge: anlegen, ändern, löschen, Material im Bücherregal. Jeder Auftrag gehört genau einer
 * Lehrkraft; andere Lehrkräfte sehen ihn nicht. Lernende sehen nur die öffentliche Ansicht.
 */
import { createReadStream, promises as fs } from "node:fs";
import { Readable } from "node:stream";
import { AUFBEWAHRUNG_STANDARD, CODE_LAENGE, GRENZEN, istVollstaendig, loeschtAm, type Auftrag, type AuftragOeffentlich } from "../typen";
import { auftragEingabe, dateiOrdnung, fensterKennung, Konflikt, sauber, selbesFenster, Ungueltig } from "../pruefen";
import { eintraege, gesperrt, lies, loesche, pfad, schreib, schreibBinaer } from "./daten";
import { code, neueId } from "./krypto";
import { lehrkraft, type Lehrkraft } from "./konten";
import { vorlageAendern, vorlageFuer, vorlageKopie, vorlageOeffentlich } from "../vorlage";

const datei = (id: string) => pfad("auftraege", `${id}.json`);

// Zwischenspeicher aller Aufträge (eine Klasse fragt oft gleichzeitig): prozessweit, nach jedem
// Schreiben verworfen, sonst nach einer Minute neu gelesen (falls jemand den Ordner von Hand ändert)
const G = globalThis as unknown as { __lenguiniAuftraege?: { liste: Auftrag[] | null; at: number; gen: number } };
const C = (G.__lenguiniAuftraege ??= { liste: null, at: 0, gen: 0 });
const HALTEN = 60 * 1000;

function verwerfen() {
  C.liste = null;
  C.gen++;
}

/** Zwischenspeicher leeren – nach Änderungen am Datenordner von Hand (Wartung, Tests) */
export const zwischenspeicherLeeren = verwerfen;

async function speichere(a: Auftrag) {
  await schreib(datei(a.id), a);
  verwerfen();
}

async function entferne(id: string) {
  await loesche(pfad("abgaben", id));
  await loesche(pfad("dateien", id));
  await loesche(datei(id));
  verwerfen();
}

export async function alleAuftraege(): Promise<Auftrag[]> {
  if (C.liste && Date.now() - C.at < HALTEN) return C.liste;
  const gen = C.gen;
  const namen = await eintraege(pfad("auftraege"));
  const out: Auftrag[] = [];
  for (const n of namen) {
    if (!/^[A-Za-z0-9_-]+\.json$/.test(n)) continue;
    const a = await lies<Auftrag>(pfad("auftraege", n));
    if (a?.v === 1) out.push(a);
  }
  // nur übernehmen, wenn währenddessen nichts geschrieben wurde
  if (gen === C.gen) {
    C.liste = out;
    C.at = Date.now();
  }
  return out;
}

export async function auftrag(id: string): Promise<Auftrag | null> {
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) return null;
  return lies<Auftrag>(datei(id));
}

/** Auftrag der Lehrkraft (sonst null – fremde Aufträge gibt es für sie nicht) */
export async function eigenerAuftrag(lk: Lehrkraft, id: string) {
  const a = await auftrag(id);
  return a && a.lk === lk.id ? a : null;
}

export async function auftragZumCode(c: string): Promise<Auftrag | null> {
  if (!/^[a-z0-9]{6,12}$/.test(c)) return null;
  return (await alleAuftraege()).find((a) => a.code === c) ?? null;
}

export async function auftraegeVon(lk: Lehrkraft) {
  return (await alleAuftraege()).filter((a) => a.lk === lk.id).sort((x, y) => y.geaendert - x.geaendert);
}

async function freierCode(): Promise<string> {
  const vergeben = new Set((await alleAuftraege()).map((a) => a.code));
  for (;;) {
    const c = code(CODE_LAENGE);
    if (!vergeben.has(c)) return c;
  }
}

export async function anlegen(lk: Lehrkraft, eingabe: unknown): Promise<Auftrag> {
  const e = auftragEingabe(eingabe);
  return gesperrt("auftraege-neu", async () => {
    if ((await auftraegeVon(lk)).length >= GRENZEN.auftraege) throw new Ungueltig("auftraege", `Höchstens ${GRENZEN.auftraege} Aufträge je Lehrkraft`);
    const jetzt = Date.now();
    const a: Auftrag = { v: 1, id: neueId(), code: await freierCode(), lk: lk.id, ...e, dateien: [], erstellt: jetzt, geaendert: jetzt, aktiv: jetzt, stand: 0 };
    await speichere(a);
    return a;
  });
}

/**
 * Inhalt des Auftrags speichern. `stand` ist die Version, auf der die Änderung beruht: Hat
 * inzwischen ein anderes Fenster oder Gerät gespeichert, wird nichts überschrieben (Konflikt) –
 * die Seite fragt dann nach. `fenster` erkennt die eigene Speicherung wieder, deren Antwort im Netz
 * verloren ging.
 */
export async function aendern(lk: Lehrkraft, id: string, eingabe: unknown, von: { stand?: number; fenster?: string } = {}): Promise<Auftrag> {
  const e = auftragEingabe(eingabe);
  const fenster = fensterKennung(von.fenster);
  return gesperrt(datei(id), async () => {
    const a = await eigenerAuftrag(lk, id);
    if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
    const stand = a.stand ?? 0;
    if (von.stand !== undefined && von.stand !== stand && !selbesFenster(a.fenster, fenster)) throw new Konflikt("Dieser Auftrag wurde inzwischen in einem anderen Fenster oder auf einem anderen Gerät geändert.", ["auftrag"], { auftrag: a });
    const jetzt = Date.now();
    const neu: Auftrag = { ...a, ...e, vorlage: vorlageFuer(a.vorlage, e.aufgaben), stand: stand + 1, fenster, geaendert: jetzt, aktiv: jetzt };
    await speichere(neu);
    return neu;
  });
}

/**
 * Vorlage aus dem Projekttool (Whiteboard einer Aufgabe oder Recall) speichern. Eigener Weg neben
 * `aendern`: zählt nicht als neue Version des Inhalts, damit das Bearbeiten im Editor nebenher
 * keinen Konflikt meldet.
 */
export async function vorlageSetzen(lk: Lehrkraft, id: string, eingabe: unknown): Promise<Auftrag> {
  return gesperrt(datei(id), async () => {
    const a = await eigenerAuftrag(lk, id);
    if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
    const neu: Auftrag = { ...a, vorlage: vorlageAendern(a.vorlage, a.aufgaben, eingabe), geaendert: Date.now() };
    await speichere(neu);
    return neu;
  });
}

/** Reihenfolge und Namen des Materials; was nicht in der Liste steht, bleibt hinten unverändert */
export async function dateienOrdnen(lk: Lehrkraft, id: string, liste: unknown): Promise<Auftrag> {
  const ordnung = dateiOrdnung(liste);
  return gesperrt(datei(id), async () => {
    const a = await eigenerAuftrag(lk, id);
    if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
    const nach = new Map(ordnung.map((d, i) => [d.id, { name: d.name, i }]));
    const dateien = a.dateien.map((d) => ({ ...d, name: nach.get(d.id)?.name ?? d.name })).sort((x, y) => (nach.get(x.id)?.i ?? 999) - (nach.get(y.id)?.i ?? 999));
    const neu: Auftrag = { ...a, dateien, geaendert: Date.now() };
    await speichere(neu);
    return neu;
  });
}

/**
 * Auftrag kopieren (z. B. für eine Parallelklasse): Aufgaben, Einstellungen und Material, neuer
 * Link, keine Abgaben. Die Kopie nimmt Abgaben an und hat kein Abgabedatum.
 */
export async function kopieren(lk: Lehrkraft, id: string): Promise<Auftrag> {
  const a = await eigenerAuftrag(lk, id);
  if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
  return gesperrt("auftraege-neu", async () => {
    if ((await auftraegeVon(lk)).length >= GRENZEN.auftraege) throw new Ungueltig("auftraege", `Höchstens ${GRENZEN.auftraege} Aufträge je Lehrkraft`);
    const jetzt = Date.now();
    const zusatz = " (Kopie)";
    const ids = new Map(a.aufgaben.map((t) => [t.id, neueId()]));
    const neu: Auftrag = {
      ...a,
      id: neueId(),
      code: await freierCode(),
      titel: a.titel.slice(0, GRENZEN.titel - zusatz.length) + zusatz,
      aufgaben: a.aufgaben.map((t) => ({ ...t, id: ids.get(t.id)! })),
      vorlage: vorlageKopie(a.vorlage, ids),
      dateien: [],
      offen: true,
      bis: null,
      erstellt: jetzt,
      geaendert: jetzt,
      aktiv: jetzt,
      stand: 0,
      fenster: undefined,
    };
    for (const d of a.dateien) {
      try {
        const inhalt = await fs.readFile(pfad("dateien", a.id, `${d.id}.pdf`));
        const nd = { ...d, id: neueId(), at: jetzt };
        await schreibBinaer(pfad("dateien", neu.id, `${nd.id}.pdf`), inhalt);
        neu.dateien.push(nd);
      } catch {
        // Datei fehlt auf dem Datenträger: ohne sie weiter
      }
    }
    await speichere(neu);
    return neu;
  });
}

/** Auftrag samt Material und allen Abgaben löschen */
export async function loeschen(lk: Lehrkraft, id: string) {
  const a = await eigenerAuftrag(lk, id);
  if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
  await gesperrt(datei(id), () => entferne(a.id));
}

/** Alle Aufträge einer Lehrkraft löschen (Konto entfernt) */
export async function alleLoeschen(lkId: string) {
  for (const a of await alleAuftraege()) if (a.lk === lkId) await gesperrt(datei(a.id), () => entferne(a.id));
}

/** Neuer Link-Code (der alte Link funktioniert danach nicht mehr) */
export async function neuerCode(lk: Lehrkraft, id: string) {
  return gesperrt(datei(id), async () => {
    const a = await eigenerAuftrag(lk, id);
    if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
    const neu = { ...a, code: await freierCode(), geaendert: Date.now() };
    await speichere(neu);
    return neu;
  });
}

export async function oeffentlicheAnsicht(a: Auftrag): Promise<AuftragOeffentlich> {
  const lk = await lehrkraft(a.lk);
  return {
    code: a.code,
    titel: a.titel,
    klasse: a.klasse,
    raum: a.raum,
    sprache: a.sprache,
    aufgaben: a.aufgaben.filter(istVollstaendig),
    whiteboard: a.whiteboard,
    modell: a.modell,
    dateien: a.dateien.map((d) => ({ id: d.id, name: d.name, groesse: d.groesse })),
    offen: a.offen,
    bis: a.bis,
    lehrkraft: lk?.name ?? "",
    aufbewahrung: a.aufbewahrung ?? AUFBEWAHRUNG_STANDARD,
    loeschtAm: loeschtAm(a),
    ...(a.vorlage ? { vorlage: vorlageOeffentlich(a.vorlage, a.aufgaben) } : {}),
  };
}

/** Aktivität vermerken (Grundlage der Löschfrist) – höchstens alle 10 Minuten geschrieben */
export async function aktivitaet(id: string) {
  await gesperrt(datei(id), async () => {
    const a = await auftrag(id);
    if (!a || Date.now() - a.aktiv < 10 * 60 * 1000) return;
    await speichere({ ...a, aktiv: Date.now() });
  });
}

// ---------------------------------------------------------------------------
// Material (PDF)
// ---------------------------------------------------------------------------

const PDF_ANFANG = Buffer.from("%PDF-");

/** Datenstrom mit Obergrenze einlesen */
export async function liesBegrenzt(strom: ReadableStream<Uint8Array> | null, max: number): Promise<Buffer> {
  if (!strom) throw new Ungueltig("datei", "Keine Datei erhalten");
  const teile: Uint8Array[] = [];
  let n = 0;
  const leser = strom.getReader();
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) {
      await leser.cancel().catch(() => {});
      throw new Ungueltig("datei", `Die Datei ist zu groß (höchstens ${Math.round(max / 1024 / 1024)} MB).`);
    }
    teile.push(value);
  }
  return Buffer.concat(teile);
}

export async function dateiHinzufuegen(lk: Lehrkraft, id: string, nameRoh: string, inhalt: Buffer) {
  if (inhalt.length < 64 || !inhalt.subarray(0, 1024).includes(PDF_ANFANG)) throw new Ungueltig("datei", "Das ist keine PDF-Datei.");
  let name = sauber(nameRoh || "Material.pdf", GRENZEN.dateiname, "Dateiname");
  name = name.replace(/[\\/]/g, "-");
  return gesperrt(datei(id), async () => {
    const a = await eigenerAuftrag(lk, id);
    if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
    if (a.dateien.length >= GRENZEN.dateien) throw new Ungueltig("datei", `Höchstens ${GRENZEN.dateien} Dateien je Auftrag`);
    const gesamt = a.dateien.reduce((s, d) => s + d.groesse, 0) + inhalt.length;
    if (gesamt > GRENZEN.dateienGesamt) throw new Ungueltig("datei", "Das Bücherregal dieses Auftrags ist voll (150 MB).");
    const d = { id: neueId(), name, groesse: inhalt.length, at: Date.now() };
    await schreibBinaer(pfad("dateien", a.id, `${d.id}.pdf`), inhalt);
    const neu: Auftrag = { ...a, dateien: [...a.dateien, d], geaendert: Date.now() };
    await speichere(neu);
    return neu;
  });
}

export async function dateiEntfernen(lk: Lehrkraft, id: string, dateiId: string) {
  return gesperrt(datei(id), async () => {
    const a = await eigenerAuftrag(lk, id);
    if (!a) throw new Ungueltig("id", "Auftrag nicht gefunden");
    if (!a.dateien.some((d) => d.id === dateiId)) throw new Ungueltig("datei", "Datei nicht gefunden");
    await loesche(pfad("dateien", a.id, `${dateiId}.pdf`));
    const neu: Auftrag = { ...a, dateien: a.dateien.filter((d) => d.id !== dateiId), geaendert: Date.now() };
    await speichere(neu);
    return neu;
  });
}

/** PDF als Antwort (nur nach Prüfung der Berechtigung aufrufen) */
export async function dateiAntwort(a: Auftrag, dateiId: string, herunterladen: boolean): Promise<Response | null> {
  const d = a.dateien.find((x) => x.id === dateiId);
  if (!d) return null;
  const p = pfad("dateien", a.id, `${d.id}.pdf`);
  try {
    await fs.access(p);
  } catch {
    return null;
  }
  const strom = Readable.toWeb(createReadStream(p)) as ReadableStream<Uint8Array>;
  const name = d.name.toLowerCase().endsWith(".pdf") ? d.name : `${d.name}.pdf`;
  return new Response(strom, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(d.groesse),
      "Content-Disposition": `${herunterladen ? "attachment" : "inline"}; filename="${name.replace(/[^\x20-\x7E]+/g, "_").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
