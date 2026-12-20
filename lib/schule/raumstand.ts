/**
 * Raumstand einer lernenden Person: das Modell des Raums, Markierungen im Material, Wortkarten, freie
 * Notizen am Whiteboard und die Gestaltung. Der Raum schreibt all das in den Browser (localStorage).
 * Von hier kommt es auf den Schulserver und von dort auf das nächste Gerät – sonst wäre das
 * Manuskript aus der Schule zu Hause leer. Teil des Abgleichs (abgleich.ts), ohne React.
 *
 * Grundsätze:
 * - Es gilt, was im Browser liegt: Alle Tabs eines Geräts teilen sich diesen Speicher. Was einer nicht
 *   mehr gesendet hat (geschlossen, abgestürzt), sendet ein anderer (mitnehmen).
 * - Jeder Teil nennt beim Speichern die Version, auf der er beruht. Neueres von einem anderen Gerät
 *   überschreibt der Server nicht.
 * - Solange der Raum offen ist, wird ihm nichts untergeschoben: Er hält seinen Stand im
 *   Arbeitsspeicher und würde Neueres gleich wieder überschreiben. Übernommen wird vor dem Betreten –
 *   auch wenn es in einem anderen Tab weiterging (andererTab).
 * - Zwei Fassungen von Markierungen, Wortkarten und Notizen werden zusammengelegt. Beim Modell
 *   entscheidet die Person: Sie sieht beide und behält eine (Manuskripte auch beide). Setzt die andere
 *   Fassung nur fort, was hier liegt, gilt sie ohne Frage (verlauf.ts).
 */
import type { BoardItem } from "@/components/situation-rooms/whiteboard/model";
import { START_CITY } from "../situation-rooms/city";
import type { Annotations } from "../situation-rooms/pdf-annotate";
import type { RoomId } from "../situation-rooms/rooms";
import type { RecallState } from "../situation-rooms/store";
import type { Netzantwort } from "./abgleich";
import { neueIdBrowser } from "./id";
import { summe } from "./summe";
import { GRENZEN, type AuftragOeffentlich, type RaumVersion } from "./typen";
import { manuskripteVereinen, markierungenVereinen, whiteboardsVereinen, wortkartenVereinen } from "./vereinen";
import { fortgesetzt } from "./verlauf";

export interface RaumLage {
  /** zwei Fassungen vom Modell: geändert hier und auf dem anderen Gerät */
  frage: { hier: number; dort: number } | null;
  /** etwas liegt nur auf diesem Gerät */
  ungesichert: boolean;
  /** Auf einem anderen Gerät ging es am Modell weiter, während hier der Raum offen ist */
  neuer: boolean;
  /** Browserspeicher voll: Der neueste Stand vom Modell ließ sich nicht laden */
  voll: boolean;
}

/** welche Fassung vom Modell gelten soll („beide“ nur bei Manuskripten) */
export type Modellwahl = "hier" | "dort" | "beide";

/** Zu einem Teil im Browser: Version auf dem Server und Prüfsumme des Inhalts darin */
interface Gemerkt {
  at: number;
  h: string;
  /**
   * zufällige Kennung dieser Arbeitslinie: Daran erkennen Server und Browser eigene Speicherungen, deren
   * Antwort verloren ging. Beruht eine Änderung auf einem überholten Stand, beginnt eine neue Linie.
   */
  l?: string;
  /** seit wann hier etwas liegt, das noch nicht auf dem Server ist (auch für speicher.ts) */
  t?: number;
}

export interface RaumUmgebung {
  /** Browserspeicher dieser Person in diesem Auftrag; schreiben: null löscht, false = voll */
  lesen: (key: string) => string | null;
  schreiben: (key: string, v: string | null) => boolean;
  netz: <T>(method: "GET" | "PUT", pfad: string, json?: unknown) => Promise<Netzantwort<T>>;
  istStoerung: (status: number) => boolean;
  reihe: <T>(f: () => Promise<T>) => Promise<T>;
  warte: (f: () => void, ms: number) => number;
  abbrechen: (id: number | undefined) => void;
  jetzt: () => number;
  /** die Lage hat sich geändert */
  melde: () => void;
  /** Wortkarten im offenen Raum neu lesen */
  weltNeu: () => void;
}

/** nach der letzten Änderung warten, dann senden – bei pausenlosem Bauen spätestens nach LAENGSTENS */
const PAUSE = 4000;
const LAENGSTENS = 20000;

// Schlüssel der Räume im Browser (store.ts, berufe.ts, lengione.ts, verlag.ts, film.ts, bench.ts, pdf-annotate.ts, whiteboard/model.ts)
const WELT = "lenguini-situation-rooms";
const VERLAG = "sr-verlag-1";
const MODELL: Record<Exclude<RoomId, "zukunft">, string> = { job: "sr-berufskompass-1", frieden: "sr-lengione-1", bestseller: VERLAG, studio: "sr-filmset-1", business: "sr-werkbank-1" };
const MINDMAP = "lenguini-sr-board-verlag-";
/** Teile, die zusammen unter WELT liegen */
const FELD: Record<string, "city" | "recall" | "looks"> = { "modell-zukunft": "city", wortkarten: "recall", gestaltung: "looks" };

const GEMERKT = (name: string) => `sr-schule-raum-${name}`;
/** Inhalt der Version auf dem Server ist hier nicht bekannt („diese Fassung behalten“) */
const UNBEKANNT = "?";
/** Stadtmodell, an dem noch niemand gebaut hat */
const STARTSTADT = JSON.stringify(START_CITY);
const OHNE_NOTIZEN = `{"v":1,"items":[]}`;
const OHNE_MARKIERUNGEN = `{"highlights":[],"notes":[]}`;

function json<T>(s: string | null): T | null {
  try {
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}

/** Whiteboard ohne Ausschnitt und Zoom: Auf dem anderen Gerät passen sie nicht, und sie sind keine Arbeit */
function ohneAusschnitt(s: string | null): string | null {
  const items = json<{ items?: BoardItem[] }>(s)?.items;
  return Array.isArray(items) && items.length ? JSON.stringify({ v: 1, items }) : null;
}

/** Schlüssel der Mindmaps zu einem Manuskript bzw. zu allen */
const karten = (id: unknown) => ["figuren", "orte", "themen"].map((art) => `${MINDMAP}${id}-${art}`);
function mindmaps(verlag: string | null): string[] {
  const books = json<{ books?: { id?: unknown }[] }>(verlag)?.books;
  return Array.isArray(books) ? books.flatMap((b) => karten(b?.id)) : [];
}

export class Raumstand {
  private readonly code: string;
  private readonly u: RaumUmgebung;
  private raum: RoomId | null = null;
  private material: string[] = [];
  private dort: Record<string, RaumVersion> = {};
  /** vielleicht anders als auf dem Server – geprüft wird beim Senden */
  private readonly geaendert = new Set<string>();
  /** vom Raum gelöscht (Notizen leer geräumt) */
  private readonly geleert = new Set<string>();
  /** hier und auf einem anderen Gerät geändert */
  private readonly konflikte = new Set<string>();
  /** vom Server abgelehnt (zu groß): Prüfsumme – erst nach einer Änderung wieder senden */
  private readonly abgelehnt = new Map<string, string>();
  /** gerade als ungespeichert erkannt */
  private readonly offen = new Set<string>();
  /** was der offene Raum in diesem Tab kennt: beim Betreten gelesen oder selbst geschrieben */
  private readonly bekannt = new Map<string, string | null>();
  /** … und auf welcher Version es beruht */
  private readonly basis = new Map<string, Gemerkt>();
  private imRaum = false;
  private voll = false;
  private timer: number | undefined;
  private seit: number | undefined;
  private beendet = false;
  private lageAlt: RaumLage = { frage: null, ungesichert: false, neuer: false, voll: false };

  constructor(code: string, umgebung: RaumUmgebung) {
    this.code = code;
    this.u = umgebung;
  }

  // -------------------------------------------------------------------------
  // Für den Abgleich und die Seite
  // -------------------------------------------------------------------------

  lage(): RaumLage {
    const modell = `modell-${this.raum}`;
    const frage = this.konflikte.has(modell) ? { hier: this.gemerkt(modell).t ?? 0, dort: this.dort[modell]?.at ?? 0 } : null;
    const neuer = this.imRaum && !frage && this.istAlt(modell);
    // Wortkarten und Gestaltung sind keine Arbeit, für die jemand warten muss
    const ungesichert = !!frage || [...this.offen, ...this.konflikte].some((n) => n !== "wortkarten" && n !== "gestaltung");
    const alt = this.lageAlt;
    if (alt.ungesichert !== ungesichert || alt.neuer !== neuer || alt.voll !== this.voll || alt.frage?.hier !== frage?.hier || alt.frage?.dort !== frage?.dort) this.lageAlt = { frage, ungesichert, neuer, voll: this.voll };
    return this.lageAlt;
  }

  /** Auftrag und Versionen auf dem Server */
  vomServer(auftrag: Pick<AuftragOeffentlich, "raum" | "dateien"> | null, versionen: Record<string, RaumVersion>) {
    if (auftrag) {
      const erst = this.raum !== auftrag.raum;
      this.raum = auftrag.raum;
      this.material = auftrag.dateien.map((d) => `material-${d.id}`);
      // Liegengebliebenes aus der letzten Sitzung (oder eines anderen Tabs)
      if (erst) for (const n of this.namen()) this.geaendert.add(n);
    }
    for (const [n, v] of Object.entries(versionen)) if ((this.dort[n]?.at ?? 0) <= v.at) this.dort[n] = v;
    // Sicherung eingespielt: Der Server kennt ältere Versionen, als er schon bestätigt hatte
    for (const n of Object.keys(this.dort)) {
      const at = versionen[n]?.at ?? 0;
      if (at < this.dort[n].at && at < this.gemerkt(n).at) {
        if (versionen[n]) this.dort[n] = versionen[n];
        else delete this.dort[n];
        this.geaendert.add(n);
      }
    }
    for (const n of this.namen()) this.gleichziehen(n);
  }

  /** Das andere Gerät hat genau das gespeichert, was hier liegt: Dann ist hier nichts veraltet, es gilt dessen Version */
  private gleichziehen(n: string) {
    const h = this.dort[n]?.verlauf?.at(-1)?.[1];
    if (!h || !this.istAlt(n)) return;
    const v = this.inhalt(n);
    if (v !== null && summe(v) === h) this.merken(n, { ...this.gemerkt(n), at: this.dort[n].at, h });
  }

  /** Haken in speicher.ts: Der Raum hat diesen Schlüssel geschrieben (null = gelöscht) */
  readonly geschrieben = (key: string, wert: string | null, vorher: string | null) => {
    if (this.beendet) return;
    // Hat ein anderer Tab auf diesem Gerät hier inzwischen Neueres abgelegt (etwa vom Server geholt)? Dann
    // beruht diese Änderung auf einer älteren Version – das sagt sie auch, sonst überschriebe sie das Neue.
    const ueberholt = this.imRaum && key !== WELT && vorher !== (this.bekannt.get(key) ?? null);
    this.bekannt.set(key, wert);
    const teile = this.teileZu(key);
    for (const n of teile) {
      if (wert === null) this.geleert.add(n);
      else this.geleert.delete(n);
      const jetzt = this.gemerkt(n);
      const m = ueberholt ? { ...(this.basis.get(n) ?? jetzt), l: neueIdBrowser(), t: jetzt.t } : jetzt;
      if (ueberholt || !m.t) this.merken(n, { ...m, t: m.t ?? this.u.jetzt() });
      this.basis.set(n, m);
      this.geaendert.add(n);
    }
    if (!teile.length) return;
    const jetzt = this.u.jetzt();
    this.seit ??= jetzt;
    this.u.abbrechen(this.timer);
    this.timer = this.u.warte(() => void this.u.reihe(() => this.senden()), Math.max(0, Math.min(PAUSE, this.seit + LAENGSTENS - jetzt)));
  };

  /** Raum offen: Der Browserspeicher gehört ihm, bis er geschlossen wird */
  betreten() {
    if (this.imRaum) return;
    this.imRaum = true;
    this.bekannt.clear();
    for (const key of this.alleSchluessel()) this.bekannt.set(key, this.u.lesen(key));
    for (const n of this.namen()) this.basis.set(n, this.gemerkt(n));
  }
  /**
   * Zurück in diesem Tab: Ging es inzwischen in einem anderen Tab auf diesem Gerät weiter (QR-Code noch
   * einmal gescannt)? Dann ist der Stand im offenen Raum überholt, und seine nächste Änderung würde den
   * neueren überschreiben. true = Raum neu öffnen
   */
  andererTab(): boolean {
    if (!this.imRaum) return false;
    const anders = this.alleSchluessel().filter((key) => (this.bekannt.get(key) ?? null) !== this.u.lesen(key));
    if (anders.includes(WELT)) {
      // Stadt, Wortkarten und Gestaltung liest der Raum im laufenden Betrieb neu
      this.bekannt.set(WELT, this.u.lesen(WELT));
      this.u.weltNeu();
    }
    return anders.some((key) => key !== WELT);
  }
  verlassen() {
    if (!this.imRaum) return;
    this.imRaum = false;
    for (const n of [...this.konflikte]) if (!n.startsWith("modell-")) this.konflikte.delete(n);
    this.u.melde();
    void this.u.reihe(async () => {
      this.mitnehmen();
      await this.senden();
      await this.holen();
    });
  }

  /**
   * Ungesendetes aller Tabs auf diesem Gerät vormerken. Sendet der andere es gerade selbst, schadet das
   * nicht: gleicher Inhalt, gleiche Arbeitslinie.
   */
  mitnehmen() {
    for (const n of this.namen()) if (this.gemerkt(n).t) this.geaendert.add(n);
  }

  /** gibt es etwas zu senden? */
  wartet() {
    return this.geaendert.size > 0;
  }

  /** Liegt jetzt etwas nur hier? Prüft sofort (Seite wird geschlossen) */
  ungesichert(): boolean {
    for (const n of this.geaendert) {
      if (this.istNeu(n, this.inhalt(n))) this.offen.add(n);
      else this.offen.delete(n);
    }
    return this.lage().ungesichert;
  }

  /** beide Fassungen vom Modell, um sie nebeneinander zu zeigen; null = keine Verbindung */
  async fassungen(): Promise<{ hier: string | null; dort: string | null; at: number } | null> {
    const n = `modell-${this.raum}`;
    const r = await this.vomServerLaden(n);
    this.u.melde();
    return r && { hier: this.inhalt(n), dort: r.inhalt, at: r.at };
  }

  /**
   * Zwei Fassungen vom Modell: die hier, die vom anderen Gerät oder beide (Manuskripte). null = entschieden.
   * `gesehen` ist die gezeigte Version: Kommt gerade noch Neueres dazu, gilt „hier“ nicht ungesehen dafür.
   */
  async entscheiden(wahl: Modellwahl, gesehen: number): Promise<null | "offline" | "voll"> {
    const n = `modell-${this.raum}`;
    if (!this.konflikte.has(n)) return null;
    if (wahl === "hier") this.merken(n, { ...this.gemerkt(n), at: gesehen, h: UNBEKANNT });
    else {
      const r = await (wahl === "beide" ? this.zusammenlegen(n) : this.laden(n));
      if (r === null) return "offline";
      if (!r) return "voll";
    }
    this.konflikte.delete(n);
    this.geaendert.add(n);
    this.u.melde();
    await this.senden();
    return null;
  }

  beenden() {
    this.beendet = true;
    this.u.abbrechen(this.timer);
    this.geaendert.clear();
    this.offen.clear();
    this.konflikte.clear();
  }

  // -------------------------------------------------------------------------
  // Senden und holen (immer in der Reihe des Abgleichs)
  // -------------------------------------------------------------------------

  /** Geändertes senden; beim ersten Netzfehler aufhören – der Abgleich kommt wieder */
  async senden(): Promise<void> {
    this.u.abbrechen(this.timer);
    this.timer = this.seit = undefined;
    for (const n of [...this.geaendert])
      // höchstens dreimal: zusammenlegen, senden, dazwischen hat das andere Gerät noch einmal gespeichert
      for (let versuch = 0; versuch < 3; versuch++) {
        if (this.beendet) return;
        if (this.konflikte.has(n)) break;
        const v = this.inhalt(n);
        const h = v === null ? "" : summe(v);
        if (v === null || !this.istNeu(n, v)) {
          this.erledigt(n);
          break;
        }
        this.offen.add(n);
        this.u.melde();
        if (this.abgelehnt.get(n) === h) break;
        if (this.istAlt(n)) {
          const ok = await this.klaeren(n);
          if (ok === null) return this.u.melde(); // keine Verbindung
          if (!ok) break;
          continue;
        }
        if (v.length * 3 > GRENZEN.raumteil && new Blob([v]).size > GRENZEN.raumteil) {
          this.abgelehnt.set(n, h);
          break;
        }
        let m = this.gemerkt(n);
        if (!m.l) this.merken(n, (m = { ...m, l: neueIdBrowser() }));
        const r = await this.u.netz<{ version: RaumVersion }>("PUT", "/raum", { teil: n, inhalt: v, basis: m.at, linie: m.l });
        if (this.beendet) return;
        if (r.ok) {
          const { version } = r.daten;
          if ((this.dort[n]?.at ?? 0) <= version.at) this.dort[n] = version;
          const linie = m.l;
          m = this.gemerkt(n);
          // Nicht, wenn inzwischen ein anderer Tab auf einem älteren Stand weitergebaut hat (eigene Linie) oder
          // seine Antwort überholt wurde (jüngere Version): Dann liegt hier nicht die Fortsetzung hiervon
          if (m.l === linie && m.at <= version.at) this.merken(n, (m = { ...m, at: version.at, h }));
          this.abgelehnt.delete(n);
          // inzwischen weitergebaut? Dann ist der nächste Versuch schon vorgemerkt
          if (!this.istNeu(n, this.inhalt(n))) this.erledigt(n);
          else {
            this.offen.delete(n);
            if (!m.t) this.merken(n, { ...m, t: this.u.jetzt() });
          }
          break;
        }
        const version = r.daten.version;
        if (r.status === 409 && version) {
          this.dort[n] = version;
          continue;
        }
        if (r.status === 401 || this.u.istStoerung(r.status)) return this.u.melde();
        this.abgelehnt.set(n, h);
        break;
      }
    this.u.melde();
  }

  /** Neueres von anderen Geräten übernehmen; false = keine Verbindung */
  async holen(): Promise<boolean> {
    this.mitnehmen();
    for (const n of this.namen()) {
      if (this.beendet) return false;
      // Frage schon in einem anderen Tab beantwortet?
      if (this.konflikte.has(n) && !(this.istAlt(n) && this.istNeu(n, this.inhalt(n)))) this.konflikte.delete(n);
      if (!this.istAlt(n) || this.konflikte.has(n)) continue;
      if (this.istNeu(n, this.inhalt(n))) {
        this.geaendert.add(n);
        const ok = await this.klaeren(n);
        if (ok === null) return false;
        if (ok) await this.senden();
      } else if (!this.raumHat(n)) {
        if ((await this.laden(n)) === null) return false;
      }
    }
    this.u.melde();
    return true;
  }

  /** Der offene Raum hält diesen Teil im Arbeitsspeicher (Wortkarten liest er im Betrieb neu) */
  private raumHat(n: string) {
    return this.imRaum && n !== "wortkarten";
  }

  /** Hier und dort geändert. true = zusammengelegt (jetzt senden), false = wartet, null = keine Verbindung */
  private async klaeren(n: string): Promise<boolean | null> {
    if (n === "gestaltung") {
      this.merken(n, { ...this.gemerkt(n), at: this.dort[n].at, h: UNBEKANNT });
      return true;
    }
    const ok = n.startsWith("modell-") || this.raumHat(n) ? await this.istGleich(n) : await this.zusammenlegen(n);
    if (ok === false) {
      this.konflikte.add(n);
      this.u.melde();
    }
    return ok;
  }

  /** Steht auf dem Server dasselbe wie hier? Dann gibt es nichts zu fragen. null = keine Verbindung */
  private async istGleich(n: string): Promise<boolean | null> {
    const r = await this.vomServerLaden(n);
    if (!r) return null;
    if (r.inhalt !== null && r.inhalt !== this.inhalt(n)) return false;
    // null: Der Server hat nur noch die Version, was hier liegt, ist das Letzte, was es gibt
    this.merken(n, { ...this.gemerkt(n), at: r.at, h: r.inhalt === null ? UNBEKANNT : summe(r.inhalt) });
    return true;
  }

  /** Beide Fassungen zu einer machen; false = kein Platz dafür (oder der Raum wurde gerade betreten), null = keine Verbindung */
  private async zusammenlegen(n: string): Promise<boolean | null> {
    const r = await this.vomServerLaden(n);
    if (!r) return null;
    if (this.raumHat(n)) return false;
    const hier = this.inhalt(n);
    if (hier !== null && r.inhalt !== null && !this.setzen(n, this.vereinen(n, hier, r.inhalt))) return false;
    this.merken(n, { ...this.gemerkt(n), at: r.at, h: r.inhalt === null ? UNBEKANNT : summe(r.inhalt) });
    if (n === "wortkarten") this.u.weltNeu();
    return true;
  }

  /** Fassung vom Server in den Browser; null = keine Verbindung, false = Browserspeicher voll */
  private async laden(n: string): Promise<boolean | null> {
    const h = this.inhalt(n);
    const r = await this.vomServerLaden(n);
    if (!r || this.beendet) return null;
    // Inzwischen den Raum betreten oder in einem anderen Tab weitergearbeitet? Dann beim nächsten Mal
    if (this.raumHat(n) || (!this.konflikte.has(n) && this.inhalt(n) !== h)) return true;
    if (r.inhalt === null) {
      // der Server hat nur noch die Version: Was hier liegt, ist das Letzte, was es gibt
      this.merken(n, { ...this.gemerkt(n), at: r.at, h: UNBEKANNT });
      this.geaendert.add(n);
      return true;
    }
    const ok = this.setzen(n, r.inhalt);
    if (n.startsWith("modell-")) this.voll = !ok;
    if (!ok) return false;
    this.merken(n, { at: r.at, h: summe(this.inhalt(n) ?? ""), l: this.gemerkt(n).l });
    if (n === "wortkarten") this.u.weltNeu();
    return true;
  }

  private async vomServerLaden(n: string): Promise<{ inhalt: string | null; at: number } | null> {
    const r = await this.u.netz<{ inhalt: string | null } & Partial<RaumVersion>>("GET", `/raum?teil=${encodeURIComponent(n)}`);
    if (!r.ok) return null;
    const { inhalt, at = this.dort[n]?.at ?? 0, von, verlauf } = r.daten;
    this.dort[n] = { at, von, verlauf };
    return { inhalt, at };
  }

  private vereinen(n: string, hier: string, dort: string): string {
    if (n === "modell-bestseller") return JSON.stringify(manuskripteVereinen(JSON.parse(hier) as Record<string, string>, JSON.parse(dort) as Record<string, string>, VERLAG, karten));
    if (n === "wortkarten") return JSON.stringify(wortkartenVereinen(JSON.parse(hier) as RecallState, JSON.parse(dort) as RecallState));
    if (n === "notizen") return JSON.stringify({ v: 1, items: whiteboardsVereinen((JSON.parse(hier) as { items: BoardItem[] }).items, (JSON.parse(dort) as { items: BoardItem[] }).items) });
    return JSON.stringify(markierungenVereinen(JSON.parse(hier) as Annotations, JSON.parse(dort) as Annotations));
  }

  // -------------------------------------------------------------------------
  // Teile im Browserspeicher
  // -------------------------------------------------------------------------

  private namen(): string[] {
    return this.raum ? [`modell-${this.raum}`, "notizen", ...this.material, "wortkarten", "gestaltung"] : [];
  }
  private teileZu(key: string): string[] {
    const r = this.raum;
    if (!r) return [];
    if (key === WELT) return ["wortkarten", "gestaltung", ...(r === "zukunft" ? ["modell-zukunft"] : [])];
    if (r !== "zukunft" && key === MODELL[r]) return [`modell-${r}`];
    if (r === "bestseller" && key.startsWith(MINDMAP)) return ["modell-bestseller"];
    if (key === this.notizen()) return ["notizen"];
    const n = key.startsWith(this.pdf("")) ? `material-${key.slice(this.pdf("").length)}` : "";
    return this.material.includes(n) ? [n] : [];
  }
  private notizen = () => `lenguini-sr-board-a-${this.code}-notizen`;
  private pdf = (id: string) => `lenguini-sr-pdf-a-${this.code}-${id}`;

  /** alles, was der Raum liest und schreibt */
  private alleSchluessel(): string[] {
    const r = this.raum;
    if (!r) return [];
    return [WELT, ...(r === "zukunft" ? [] : [MODELL[r]]), ...(r === "bestseller" ? mindmaps(this.u.lesen(VERLAG)) : []), this.notizen(), ...this.material.map((n) => this.schluessel(n))];
  }

  /** Schlüssel eines Teils, der allein unter einem Schlüssel liegt */
  private schluessel(n: string): string {
    if (n === "notizen") return this.notizen();
    if (n.startsWith("material-")) return this.pdf(n.slice("material-".length));
    return MODELL[n.slice("modell-".length) as keyof typeof MODELL];
  }

  /** Inhalt eines Teils für den Server; null = hier gibt es keinen */
  private inhalt(n: string): string | null {
    const feld = FELD[n];
    if (feld) {
      const v = json<Record<string, unknown>>(this.u.lesen(WELT))?.[feld];
      // Beim Betreten trägt die Seite nur das Szenario der Lehrkraft ein – das ist noch keine Arbeit
      if (feld === "city" && !this.gemerkt(n).at && JSON.stringify((v as { pieces?: unknown } | null | undefined)?.pieces) === STARTSTADT) return null;
      return v === undefined || v === null || (feld === "looks" && !Object.keys(v).length) ? null : JSON.stringify(v);
    }
    const roh = this.u.lesen(this.schluessel(n));
    if (n === "notizen") return ohneAusschnitt(roh) ?? (this.geleert.has(n) && this.gemerkt(n).at ? OHNE_NOTIZEN : null);
    // ein Text, der nur aufgeschlagen wurde
    if (n.startsWith("material-") && roh === OHNE_MARKIERUNGEN && !this.gemerkt(n).at) return null;
    if (n === "modell-bestseller" && roh !== null) {
      const teile: Record<string, string> = { [VERLAG]: roh };
      for (const key of mindmaps(roh)) {
        const b = ohneAusschnitt(this.u.lesen(key));
        if (b) teile[key] = b;
      }
      return JSON.stringify(teile);
    }
    return roh;
  }

  /** Inhalt in den Browserspeicher; passt er nicht ganz hinein, bleibt alles beim Alten (false) */
  private setzen(n: string, inhalt: string): boolean {
    let neu: Record<string, string | null>;
    const feld = FELD[n];
    if (feld) neu = { [WELT]: JSON.stringify({ v: 1, progress: {}, looks: {}, lang: null, ...json<object>(this.u.lesen(WELT)), [feld]: JSON.parse(inhalt) as unknown }) };
    else if (n === "modell-bestseller") {
      const teile = JSON.parse(inhalt) as Record<string, string>;
      neu = {};
      for (const key of mindmaps(this.u.lesen(VERLAG))) neu[key] = null;
      for (const key of [...mindmaps(teile[VERLAG] ?? null), VERLAG]) if (typeof teile[key] === "string") neu[key] = teile[key];
    } else neu = { [this.schluessel(n)]: inhalt === OHNE_NOTIZEN ? null : inhalt };
    const vorher = Object.keys(neu).map((key) => [key, this.u.lesen(key)] as const);
    if (Object.entries(neu).every(([key, v]) => this.u.schreiben(key, v))) return true;
    for (const [key] of vorher) this.u.schreiben(key, null);
    for (const [key, v] of vorher) if (v !== null) this.u.schreiben(key, v);
    return false;
  }

  /** nichts (mehr) zu senden */
  private erledigt(n: string) {
    this.geaendert.delete(n);
    this.offen.delete(n);
    const { t, ...m } = this.gemerkt(n);
    if (t) this.merken(n, m);
  }
  private gemerkt(n: string): Gemerkt {
    return json<Gemerkt>(this.u.lesen(GEMERKT(n))) ?? { at: 0, h: "" };
  }
  private merken(n: string, m: Gemerkt) {
    this.u.schreiben(GEMERKT(n), JSON.stringify(m));
  }
  /** hier geändert, noch nicht auf dem Server (oder dort verloren: eine Sicherung wurde eingespielt) */
  private istNeu(n: string, v: string | null): boolean {
    if (v === null) return false;
    const m = this.gemerkt(n);
    const d = this.dort[n];
    const h = summe(v);
    return (h !== m.h && !fortgesetzt(d?.verlauf, h, m.at)) || (d?.at ?? 0) < m.at;
  }
  /** auf einem anderen Gerät gibt es Neueres */
  private istAlt(n: string): boolean {
    const d = this.dort[n];
    const m = this.gemerkt(n);
    return !!d && d.at > m.at && (!d.von || d.von !== m.l);
  }
}
