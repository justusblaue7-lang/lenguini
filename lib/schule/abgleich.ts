/**
 * Abgleich der Arbeit einer lernenden Person zwischen Browser und Schulserver. Ohne React, damit er
 * weiterläuft, wenn der Raum geschlossen wird, und sich ohne Browser prüfen lässt
 * (tests/schule/abgleich.test.ts).
 *
 * Grundsätze:
 * - Jeder Stand liegt zuerst im Browser (localStorage, je Auftrag und Person), dann auf dem Server.
 *   Ohne Netz wird gewartet und nachgeholt.
 * - Immer nur eine Anfrage zur Zeit, damit sich Antworten nicht überholen.
 * - Jede Speicherung nennt die Version, auf der sie beruht. Hat ein anderes Gerät inzwischen Neueres
 *   gespeichert, überschreibt der Server nichts (409) und die lernende Person entscheidet – außer, das
 *   Neuere setzt nur fort, was hier liegt: Dann gilt es ohne Frage (verlauf.ts).
 * - Was auf dem Server neuer und hier nicht geändert ist, wird still übernommen.
 * - Whiteboards schreibt nur der Abgleich in den Browserspeicher, immer zusammen mit ihrer Version:
 *   Mehrere Tabs auf einem Gerät (QR-Code zweimal gescannt) teilen sich diesen Speicher.
 * - Was ein anderer Tab dort noch nicht gesendet hat, wird nie überschrieben: Vielleicht ist er zu und
 *   es liegt nur noch hier. Dann übernimmt und sendet es der Tab, der offen ist.
 * - Modell, Markierungen und Wortkarten schreibt der Raum selbst; sie gleicht raumstand.ts ab.
 */
import type { BoardDoc, BoardItem } from "@/components/situation-rooms/whiteboard/model";
import { neueIdBrowser } from "./id";
import { ruheKopf } from "./nutzung";
import { Raumstand, type Modellwahl, type RaumLage } from "./raumstand";
import { summe } from "./summe";
import { GRENZEN, type AuftragOeffentlich, type EntwurfStand, type IchStand, type ModellStand, type RaumVersion } from "./typen";
import { texteVereinen, whiteboardsVereinen } from "./vereinen";
import { boardSumme, elemente as elementeAus, mitVorgaenger, textNormal, textSumme, vorgaenger } from "./verlauf";

export type SpeicherZustand = "gespeichert" | "speichert" | "offline" | "fehler" | "konflikt" | "aktualisiert" | "veraltet";
/** Warum etwas nicht gespeichert werden kann (erneut senden hilft nicht) */
export type Speicherfehler = "zu groß" | "bestanden" | "entfernt" | "abgemeldet" | "fehler";
export type Abgabefehler = "leer" | "geschlossen" | "offline" | "konflikt" | "neuer" | Speicherfehler;
export type Teil = "text" | "board";
/** die Fassung vom anderen Gerät, die hier oder beide zusammen */
export type Wahl = "andere" | "diese" | "beide";

/** Neuere Fassung von Text bzw. Whiteboard auf dem Server, mit ihrer Version */
export interface Konflikte {
  text?: { t: string; at: number };
  board?: { at: number };
}

export interface AbgleichStand {
  /** Stand auf dem Server; null = auf diesem Gerät nicht (mehr) angemeldet */
  ich: IchStand | null;
  texte: Record<string, string>;
  zustaende: Record<string, SpeicherZustand | undefined>;
  fehler: Record<string, Speicherfehler | undefined>;
  /** hier Ungespeichertes und auf einem anderen Gerät Neueres: die Person entscheidet */
  konflikte: Record<string, Konflikte | undefined>;
  /** zählt hoch, wenn ein Whiteboard vom Server übernommen wurde (neu zeichnen) */
  boards: Record<string, number>;
  /** Modell, Markierungen, Notizen */
  raum: RaumLage;
  /** etwas ist noch nicht auf dem Schulserver */
  ungesichert: boolean;
  /** … weil es gerade keine Verbindung gibt */
  offline: boolean;
}

/** Was der Abgleich vom Browser braucht (Tests geben eigene Geräte mit) */
export interface Umgebung {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  speicher: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  /** Browserspeicher voll: Entbehrliches anderer Personen auf dem Gerät löschen; true = etwas gelöscht */
  platz?: () => boolean;
  warte: (f: () => void, ms: number) => number;
  abbrechen: (id: number | undefined) => void;
  jetzt: () => number;
  /** Wortkarten kamen von einem anderen Gerät dazu: im offenen Raum neu lesen */
  weltNeu?: () => void;
  /** zusätzliche Kopfzeilen (nutzung.ts: sitzt gerade jemand davor?) */
  kopf?: () => Record<string, string>;
}

interface TextLokal {
  t: string;
  at: number;
  /** auf dem Server */
  ok: boolean;
  /** Version auf dem Server, auf der dieser Text beruht */
  basis?: number;
  /** Tab, der ihn zuletzt geschrieben hat */
  w?: string;
  /** Fassungen, die er weiterführt (siehe Basis) */
  aus?: string[];
}
/** Zum Whiteboard im Browser */
interface BoardLokal {
  /** Version auf dem Server, auf der es beruht (0 = keine) */
  at: number;
  /** hier geändert, noch nicht auf dem Server */
  dirty: boolean;
  /** Prüfsumme der Elemente in dieser Version */
  h: string;
  /** Prüfsumme der unberührten Mindmap-Vorlage (zählt nicht als Arbeit) */
  v?: string;
  /** Tab, der es zuletzt geschrieben hat */
  w: string;
  /** letzte Änderung, solange sie nicht auf dem Server ist, und Fassungen, die sie weiterführt (siehe Basis) */
  t?: number;
  aus?: string[];
}
/** Worauf der Stand in diesem Tab beruht */
interface Basis {
  /** Versionen auf dem Server */
  text: number;
  board: number;
  /** Text in dieser Version (null = unbekannt) */
  inhalt: string | null;
  /** Prüfsummen: Whiteboard in dieser Version, unberührte Vorlage, Stand in diesem Tab */
  h: string;
  v?: string;
  hier: string;
  /**
   * Fassungen, die hier weitergeführt werden und vielleicht auf dem Server liegen, ohne dass dieser Tab ihre
   * Version kennt: eigene, deren Antwort verloren ging, und Ungesendetes anderer Tabs (verlauf.ts)
   */
  aus: Record<Teil, string[]>;
}
type Inhalt = { text?: string; board?: string | null };
/** was der Abgleich vom Auftrag wissen muss */
export type AuftragImAbgleich = { aufgaben: { id: string }[] } & Pick<AuftragOeffentlich, "raum" | "dateien" | "vorlage">;
export type Netzantwort<T> = { ok: true; status: number; daten: T } | { ok: false; status: number; daten: { fehler?: string; feld?: string; konflikt?: Teil[]; fortgesetzt?: Teil[]; ich?: IchStand; version?: RaumVersion } };

export type Abholung = { auftrag: AuftragOeffentlich; ich: IchStand | null; vorschau: boolean };

/** nach der letzten Änderung warten, dann senden */
const TEXT_PAUSE = 1200;
const BOARD_PAUSE = 3000;
/** Liegt Ungesendetes eines anderen Tabs so lange im Browser, sendet dieser hier es: Der andere hätte es längst getan */
const LIEGT = 10000;
/** nach einem Fehler im Netz: 5, 10, 20 … höchstens 60 s */
const ERNEUT_MIN = 5000;
const ERNEUT_MAX = 60000;
/** Anfragen, die das Schließen des Tabs überleben (keepalive), dürfen höchstens 64 KB groß sein */
const KEEPALIVE_MAX = 60000;

const TEXT = (tid: string) => `sr-schule-text-${tid}`;
const BOARD = (tid: string) => `sr-schule-board-${tid}`;

const elemente = elementeAus<BoardItem>;
const LEER = boardSumme([]);
/** nach „diese Fassung behalten“: Inhalt der Version auf dem Server ist hier nicht bekannt */
const UNBEKANNT = "?";

/** Elemente als Whiteboard für den Server: ohne Ausschnitt, denn auf dem anderen Gerät passt er nicht */
const fuerServer = (items: BoardItem[], s = JSON.stringify(items)) => (items.length ? `{"v":1,"items":${s}}` : null);

/** nimmt der Server ein so großes Whiteboard nicht an? (Grenze in Bytes; ein Zeichen hat höchstens 3) */
const zuGross = (board: string | null | undefined) => !!board && board.length * 3 > GRENZEN.board && new Blob([board]).size > GRENZEN.board;

/** Mindmap-Vorlage ohne eigenen Inhalt: Thema in der Mitte, leere Blasen, Verbinder ohne Beschriftung */
export function istVorlage(items: BoardItem[]) {
  return items.some((i) => i.kind === "node" && i.topic) && items.every((i) => (i.kind === "node" ? i.topic || !i.text.trim() : i.kind === "edge" && !i.label));
}

export class Abgleich {
  readonly code: string;
  readonly sid: string;
  private readonly u: Umgebung;
  /** zufällige Kennung dieses Tabs, im Browserspeicher und beim Speichern */
  private readonly tab = neueIdBrowser();

  private readonly raumstand: Raumstand;
  private stand: AbgleichStand;
  private readonly hoerer = new Set<() => void>();

  private aufgaben: string[] = [];
  /** Prüfsummen der Whiteboards aus der Vorlage der Lehrkraft: unberührt übernommen ist noch keine Arbeit */
  private vorlagen = new Map<string, string>();
  private readonly basis = new Map<string, Basis>();
  /** noch nicht auf dem Server */
  private readonly offen = new Map<string, Inhalt>();
  /**
   * Whiteboards, für die der Stand dieses Tabs gilt und nicht der im Browserspeicher („“ = leer): alles
   * Vorgemerkte – ein anderer Tab kann dort Eigenes ablegen – und was nicht mehr hineinpasst
   */
  private readonly eigene = new Map<string, string>();
  /** „<Aufgabe>/<Teil>“ vom Server abgelehnt (z. B. Whiteboard zu groß): erst nach einer Änderung wieder senden */
  private readonly abgelehnt = new Set<string>();
  private readonly meldungen = new Map<string, Speicherfehler>();
  /** hier schon gearbeitet bzw. gerade Neueres geladen – nur für die Anzeige */
  private readonly beruehrt = new Set<string>();
  private readonly neu = new Set<string>();

  private readonly timer = new Map<string, number>();
  private erneut: { timer: number | undefined; warten: number } = { timer: undefined, warten: ERNEUT_MIN };
  private kette: Promise<unknown> = Promise.resolve();
  private unterwegs: { tid: string; teile: readonly Teil[] } | null = null;
  private offenesBoard: string | null = null;
  private gestoert = false;
  private abgemeldet = false;
  private beendet = false;

  constructor(code: string, sid: string, umgebung: Umgebung) {
    this.code = code;
    this.sid = sid;
    this.u = umgebung;
    this.raumstand = new Raumstand(code, {
      lesen: (key) => this.speicherLesen(key),
      schreiben: (key, v) => this.speicherSchreiben(key, v),
      netz: (method, pfad, json) => (method === "GET" ? this.netz(method, `${pfad}&person=${sid}`) : this.netz(method, pfad, { ...(json as object), person: sid })),
      istStoerung: (status) => this.istStoerung(status),
      reihe: (f) => this.reihe(f),
      warte: (f, ms) => this.u.warte(f, ms),
      abbrechen: (id) => this.u.abbrechen(id),
      jetzt: () => this.u.jetzt(),
      melde: () => this.aendere({}),
      weltNeu: () => this.u.weltNeu?.(),
    });
    this.stand = { ich: null, texte: {}, zustaende: {}, fehler: {}, konflikte: {}, boards: {}, raum: this.raumstand.lage(), ungesichert: false, offline: false };
  }

  // -------------------------------------------------------------------------
  // Für die Oberfläche
  // -------------------------------------------------------------------------

  readonly abonnieren = (f: () => void) => {
    this.hoerer.add(f);
    return () => {
      this.hoerer.delete(f);
    };
  };
  readonly lesen = () => this.stand;

  /** Stand vom Server nach dem Laden der Seite oder der Anmeldung; holt Liegengebliebenes nach */
  vomServer(auftrag: AuftragImAbgleich, ich: IchStand) {
    this.abgemeldet = false;
    this.uebernimm(auftrag, ich);
    void this.allesHochladen();
    void this.reihe(async () => {
      await this.boardsHolen();
      await this.raumstand.holen();
    });
  }

  setText(tid: string, s: string) {
    const b = this.basis.get(tid);
    if (!b || this.beendet) return;
    const konflikt = !!this.stand.konflikte[tid]?.text;
    // zurück auf dem Stand des Servers (z. B. nur ein Leerzeichen getippt): nichts zu speichern
    const wieServer = !konflikt && b.inhalt !== null && this.unterwegs?.tid !== tid && textNormal(s) === textNormal(b.inhalt);
    this.textVermerken(tid, s, wieServer, b.text);
    this.vergiss(tid, "text");
    if (wieServer) delete this.offenVon(tid).text;
    else this.offenVon(tid).text = s;
    this.aendere({ texte: { ...this.stand.texte, [tid]: s } });
    if (!wieServer && !konflikt) this.plane(tid, TEXT_PAUSE);
  }

  /** Whiteboard dieser Aufgabe, wie es in diesem Tab gilt */
  board(tid: string): BoardDoc {
    const s = this.boardLesen(tid);
    if (s)
      try {
        const d = JSON.parse(s) as BoardDoc;
        if (d.v === 1 && Array.isArray(d.items)) return d;
      } catch {
        // unlesbar: leer
      }
    return { v: 1, items: [] };
  }

  /** Whiteboard öffnen. Solange es offen ist, wird es nicht unter der Hand ausgetauscht. */
  boardOeffnen(tid: string): BoardDoc {
    this.offenesBoard = tid;
    if (this.basis.has(tid) && !this.beendet) {
      // gezeigt wird, was im Browser liegt – vielleicht hat es ein anderer Tab auf diesem Gerät geschrieben
      const m = this.lies<BoardLokal>(BOARD(tid));
      if (m && m.w !== this.tab && (!this.eigene.has(tid) || this.giltVonAnderem(tid, m))) this.vonAnderemTab(tid, m);
    }
    this.aendere({});
    return this.board(tid);
  }

  /** Whiteboard geschlossen: gleich speichern und holen, was es inzwischen Neues gibt */
  boardSchliessen(tid: string, doc: BoardDoc) {
    this.setBoard(tid, doc, true);
    this.boardZu();
  }
  boardZu() {
    if (!this.offenesBoard) return;
    this.offenesBoard = null;
    this.aendere({});
    void this.reihe(() => this.boardsHolen());
  }

  /** Whiteboard nach jeder Änderung (auch des Ausschnitts) in diesem Tab */
  setBoard(tid: string, doc: BoardDoc, sofort = false) {
    const b = this.basis.get(tid);
    if (!b || this.beendet) return;
    const s = JSON.stringify(doc.items);
    const h = summe(s);
    const lokal = doc.items.length ? `{"v":1,"items":${s}${doc.view ? `,"view":${JSON.stringify(doc.view)}` : ""}}` : null;
    const neu = h !== b.hier;
    b.hier = h;
    const offen = this.offenVon(tid);
    if (!neu) {
      // nur Ausschnitt oder Zoom – merken, falls im Browser der Stand dieses Tabs liegt
      if (this.eigene.has(tid)) this.eigene.set(tid, lokal ?? "");
      if (this.lies<BoardLokal>(BOARD(tid))?.w === this.tab) this.speicherSchreiben(this.brett(tid), lokal);
      if (sofort && offen.board !== undefined) void this.hochladen([tid]);
      return;
    }
    const konflikt = !!this.stand.konflikte[tid]?.board;
    const imFlug = this.istUnterwegs(tid, "board");
    // frisch eingefügte Vorlage: noch keine Arbeit
    if (b.h === LEER && b.v === undefined && offen.board === undefined && (istVorlage(doc.items) || h === this.vorlagen.get(tid))) b.v = h;
    const wieServer = !konflikt && !imFlug && (h === b.h || h === b.v);
    this.eigene.set(tid, lokal ?? "");
    const imBrowser = this.boardMerken(tid, lokal, !wieServer);
    if (wieServer) {
      if (imBrowser) this.eigene.delete(tid);
      if (offen.board === undefined) return;
      delete offen.board; // alles rückgängig gemacht
      this.aendere({});
      return;
    }
    this.vergiss(tid, "board");
    offen.board = fuerServer(doc.items, s);
    this.aendere({});
    if (konflikt) return;
    if (sofort) void this.hochladen([tid]);
    else this.plane(tid, BOARD_PAUSE);
  }

  /** Rückmeldungen, Änderungen am Auftrag und Neueres von anderen Geräten holen */
  abholen(): Promise<Netzantwort<Abholung>> {
    return this.reihe(async () => {
      const r = await this.netz<Abholung>("GET", "");
      if (!r.ok) return r;
      if (r.daten.ich?.id === this.sid) {
        this.abgemeldet = false;
        this.uebernimm(r.daten.auftrag, r.daten.ich);
        this.mitnehmen(LIEGT, LIEGT);
        await this.boardsHolen();
        await this.raumstand.holen();
        void this.allesHochladen();
      } else {
        // abgemeldet, gelöscht oder auf diesem Gerät ist inzwischen jemand anderes angemeldet
        this.abgemeldet = true;
        this.aendere({ ich: null });
      }
      return r;
    });
  }

  /** Aufgabe abgeben; null = abgegeben. Bild und Modellstand liefert die Oberfläche. */
  abgeben(tid: string, mit: { bild: (board: string) => Promise<string | null>; modell: () => Promise<ModellStand | null> }): Promise<Abgabefehler | null> {
    this.stoppe(tid);
    this.beruehrt.add(tid);
    return this.reihe(async () => {
      if (this.stand.konflikte[tid]) return "konflikt";
      const w = await this.boardFuerAbgabe(tid);
      if (!w) return this.abgemeldet ? "abgemeldet" : "offline";
      if (w.neu && zuGross(w.board)) return "zu groß";
      const inhalt: Inhalt & { abgeben: true; bild?: string | null; modell?: ModellStand } = { text: this.stand.texte[tid] ?? "", abgeben: true };
      if (w.neu) inhalt.board = w.board;
      if (w.board) inhalt.bild = await mit.bild(w.board).catch(() => null);
      const modell = await mit.modell().catch(() => null);
      if (modell) inhalt.modell = modell;
      if (!inhalt.text?.trim() && !w.board && !modell?.zeilen.length) return "leer";
      const o = this.offenVon(tid);
      delete o.text;
      if (w.neu) delete o.board;
      const r = await this.sende(tid, inhalt);
      if (r.ok) return null;
      if (r.status === 401) return "abgemeldet";
      if (this.istStoerung(r.status)) return "offline";
      const feld = r.daten.feld;
      if (feld === "status") this.verwirf(tid);
      else void this.hochladen([tid]); // was nicht im Konflikt steht, als Entwurf sichern
      if (r.status === 409) return this.stand.konflikte[tid] ? "konflikt" : "neuer";
      return feld === "leer" ? "leer" : feld === "offen" ? "geschlossen" : feld === "status" ? "bestanden" : feld === "aufgabe" || r.status === 404 ? "entfernt" : "fehler";
    });
  }

  /** Das Whiteboard vom anderen Gerät, um es neben dem hiesigen zu zeigen */
  async andereFassung(tid: string): Promise<{ doc: BoardDoc; at: number } | null> {
    const r = await this.boardVomServer(tid);
    return r.ok ? { doc: { v: 1, items: elemente(r.daten.board) }, at: r.daten.at } : null;
  }

  /**
   * Konflikt entscheiden: die andere (neuere) Fassung nehmen, diese hier behalten oder beide zusammen.
   * `gesehen` ist die Version, die gerade zur Wahl stand: Schreibt das andere Gerät noch weiter, gilt
   * „diese“ nicht ungesehen für das Neue – dann wird noch einmal gefragt. null = entschieden.
   */
  async loesen(tid: string, teil: Teil, wahl: Wahl, gesehen: number): Promise<null | "offline" | "zu groß"> {
    const fehler = await this.reihe(async () => {
      const e = this.stand.ich?.aufgaben[tid]?.entwurf;
      const b = this.basis.get(tid);
      const k = this.stand.konflikte[tid];
      if (!b || !e || !k?.[teil]) return null;
      if (teil === "text") {
        const hier = this.stand.texte[tid] ?? "";
        if (wahl === "andere") {
          delete this.offenVon(tid).text;
          this.textUebernehmen(tid, e);
        } else {
          const t = wahl === "beide" ? texteVereinen(hier, e.text) : hier;
          if (t.length > GRENZEN.text) return "zu groß";
          b.text = wahl === "beide" ? e.textAt : gesehen;
          b.inhalt = null;
          this.textVermerken(tid, t, false, b.text);
          this.offenVon(tid).text = t;
          this.stand = { ...this.stand, texte: { ...this.stand.texte, [tid]: t } };
        }
      } else if (wahl === "diese") {
        b.board = gesehen;
        b.h = UNBEKANNT;
        b.v = undefined;
        this.boardMerken(tid, this.boardLesen(tid), true);
      } else {
        const r = await this.boardVomServer(tid);
        if (!r.ok || this.beendet) return "offline";
        const andere = elemente(r.daten.board);
        if (wahl === "andere") {
          delete this.offenVon(tid).board;
          this.boardUebernehmen(tid, r.daten.board, r.daten.at);
        } else {
          const items = whiteboardsVereinen(this.board(tid).items, andere);
          const s = fuerServer(items);
          if (zuGross(s)) return "zu groß";
          b.board = r.daten.at;
          b.h = boardSumme(andere);
          b.v = undefined;
          b.hier = boardSumme(items);
          this.offenVon(tid).board = s;
          this.eigene.set(tid, s ?? "");
          this.boardMerken(tid, s, true);
          this.stand = { ...this.stand, boards: { ...this.stand.boards, [tid]: (this.stand.boards[tid] ?? 0) + 1 } };
        }
      }
      const rest = { ...k };
      delete rest[teil];
      this.vergiss(tid, teil);
      this.aendere({ konflikte: { ...this.stand.konflikte, [tid]: rest.text || rest.board ? rest : undefined } });
      return null;
    });
    if (!fehler) void this.hochladen([tid]);
    return fehler;
  }

  // Raumstand: Modell, Markierungen, Wortkarten (raumstand.ts)

  /** Der Raum hat etwas in den Browser geschrieben, null = gelöscht (Haken in speicher.ts) */
  readonly raumGeschrieben = (key: string, wert: string | null, vorher: string | null) => this.raumstand.geschrieben(key, wert, vorher);
  /** vorher abholen(): Neueres von anderen Geräten muss im Browser liegen, bevor der Raum liest */
  raumBetreten() {
    this.raumstand.betreten();
  }
  raumVerlassen() {
    this.raumstand.verlassen();
  }
  /** Zurück in diesem Tab: Ging es am Raum in einem anderen Tab weiter? Dann neu öffnen */
  raumAndererTab() {
    return this.raumstand.andererTab();
  }
  /** zwei Fassungen vom Modell zum Vergleichen; null = keine Verbindung */
  raumFassungen() {
    return this.reihe(() => this.raumstand.fassungen());
  }
  /** … und die Entscheidung; `gesehen` ist die gezeigte Version vom anderen Gerät. null = entschieden */
  raumEntscheiden(wahl: Modellwahl, gesehen: number) {
    return this.reihe(() => this.raumstand.entscheiden(wahl, gesehen));
  }

  /** Liegt jetzt etwas nur auf diesem Gerät? Prüft auch, was der Raum gerade erst geschrieben hat */
  istUngesichert(): boolean {
    return this.raumstand.ungesichert() || this.stand.ungesichert;
  }

  /**
   * Zurück in diesem Tab: Antworten, die inzwischen in einem anderen Tab auf diesem Gerät entstanden sind,
   * gelten sofort auch hier – bevor jemand auf dem alten Stand weiterschreibt.
   */
  wiederDa() {
    if (!this.beendet && this.mitnehmen(0, LIEGT)) void this.allesHochladen();
  }

  /**
   * Alles Offene jetzt senden; true = nichts liegt mehr nur auf diesem Gerät. Dazu gehört, was andere Tabs
   * hinterlassen haben: Beim Abmelden wird der Browserspeicher gelöscht, den sich alle teilen.
   */
  async allesSichern(): Promise<boolean> {
    await this.reihe(async () => {
      this.mitnehmen(0, 0);
      this.raumstand.mitnehmen();
    });
    void this.allesHochladen();
    await this.ruhe();
    const alles = !this.istUngesichert();
    this.aendere({});
    return alles;
  }

  /** wartet, bis keine Anfrage mehr läuft */
  async ruhe() {
    for (;;) {
      const k = this.kette;
      await k;
      if (k === this.kette) return;
    }
  }

  /** wieder online bzw. Seite wird verdeckt: nicht auf Pausen warten */
  readonly gleichSenden = () => {
    this.erneut.warten = ERNEUT_MIN;
    void this.allesHochladen();
  };

  /** Nach dem Abmelden: nichts mehr senden, nichts mehr merken */
  beenden() {
    this.beendet = true;
    this.raumstand.beenden();
    for (const t of this.timer.values()) this.u.abbrechen(t);
    this.u.abbrechen(this.erneut.timer);
    this.unterwegs = null;
    this.offen.clear();
    this.eigene.clear();
    this.aendere({ konflikte: {} });
  }

  // -------------------------------------------------------------------------
  // Stand
  // -------------------------------------------------------------------------

  private aendere(teil: Partial<AbgleichStand>) {
    const s = { ...this.stand, ...teil };
    s.zustaende = {};
    s.fehler = {};
    s.raum = this.raumstand.lage();
    s.ungesichert = s.raum.ungesichert;
    for (const [tid, b] of this.basis) {
      const o = this.offen.get(tid);
      const wartet = this.unterwegs?.tid === tid || o?.text !== undefined || o?.board !== undefined;
      const meldung = this.meldungen.get(tid);
      if (wartet || s.konflikte[tid]) s.ungesichert = true;
      s.zustaende[tid] = s.konflikte[tid]
        ? "konflikt"
        : meldung || (wartet && this.abgemeldet)
          ? "fehler"
          : wartet
            ? this.gestoert
              ? "offline"
              : "speichert"
            : this.offenesBoard === tid && (s.ich?.aufgaben[tid]?.entwurf?.boardAt ?? 0) > b.board
              ? "veraltet"
              : this.neu.has(tid)
                ? "aktualisiert"
                : this.beruehrt.has(tid)
                  ? "gespeichert"
                  : undefined;
      if (s.zustaende[tid] === "fehler") s.fehler[tid] = meldung ?? "abgemeldet";
    }
    s.offline = s.ungesichert && this.gestoert;
    this.stand = s;
    for (const f of [...this.hoerer]) f();
  }

  /** neue Änderung hier: frühere Ablehnung und „aktualisiert“ gelten nicht mehr */
  private vergiss(tid: string, teil: Teil) {
    this.beruehrt.add(tid);
    this.neu.delete(tid);
    this.abgelehnt.delete(`${tid}/${teil}`);
    this.meldungen.delete(tid);
  }

  private istUnterwegs(tid: string, teil: Teil) {
    return this.unterwegs?.tid === tid && this.unterwegs.teile.includes(teil);
  }
  /** in diesem Tab geändert, und der Server hat es noch nicht bestätigt */
  private unbestaetigt(tid: string, teil: Teil) {
    return this.offen.get(tid)?.[teil] !== undefined || this.istUnterwegs(tid, teil);
  }

  private offenVon(tid: string) {
    let o = this.offen.get(tid);
    if (!o) this.offen.set(tid, (o = {}));
    return o;
  }

  private uebernimm(auftrag: AuftragImAbgleich, ich: IchStand) {
    this.aufgaben = auftrag.aufgaben.map((t) => t.id);
    this.vorlagen = new Map(Object.entries(auftrag.vorlage?.boards ?? {}).map(([tid, b]) => [tid, boardSumme(elemente(b))]));
    for (const tid of this.aufgaben) if (!this.basis.has(tid)) this.aufnehmen(tid, ich.aufgaben[tid]?.entwurf ?? null);
    this.raumstand.vomServer(auftrag, ich.raum ?? {});
    this.neuesIch(ich);
  }

  /** Aufgabe mit dem Stand aus Browser und Server beginnen */
  private aufnehmen(tid: string, e: EntwurfStand | null) {
    // Liegt hier Ungespeichertes? Auch dann, wenn der Server einen älteren Stand hat als den, den er
    // schon bestätigt hatte (aus einer Sicherung wiederhergestellt): Dann ist dieser hier der neueste.
    const t = this.lies<TextLokal>(TEXT(tid));
    const textHier = !!t && t.t !== (e?.text ?? "") && (!t.ok || ((t.basis ?? 0) > (e?.textAt ?? 0) && !!t.t.trim()));
    const m = this.lies<BoardLokal>(BOARD(tid));
    const items = elemente(this.speicherLesen(this.brett(tid)));
    const h = boardSumme(items);
    const wieVersion = !!m && (h === m.h || h === m.v);
    const boardHier = wieVersion ? h === m.h && h !== LEER && m.at > (e?.boardAt ?? 0) : m?.dirty || (h !== LEER && !istVorlage(items) && h !== this.vorlagen.get(tid));
    const b: Basis = {
      text: textHier ? (t.basis ?? 0) : (e?.textAt ?? 0),
      inhalt: textHier ? null : (e?.text ?? ""),
      // Passt der Inhalt nicht zur Version (z. B. Browserspeicher voll), ist offen, worauf er beruht: Der Server fragt nach
      board: m && (wieVersion || m.dirty) ? m.at : 0,
      h: m && (wieVersion || m.dirty) ? m.h : LEER,
      v: m?.v,
      hier: h,
      aus: { text: textHier ? mitVorgaenger(t.aus, t.w, textSumme(t.t)) : [], board: boardHier ? mitVorgaenger(m?.aus, m?.w, h) : [] },
    };
    this.basis.set(tid, b);
    if (textHier) this.offenVon(tid).text = t.t;
    if (t && (textHier || !t.ok)) this.textVermerken(tid, t.t, !textHier, b.text, true);
    if (boardHier) this.vormerken(tid, items);
    if (boardHier || (m && (m.dirty || !wieVersion))) this.boardVermerken(tid, boardHier);
    this.stand = { ...this.stand, texte: { ...this.stand.texte, [tid]: textHier ? t.t : (e?.text ?? "") } };
  }

  /** Neuer Stand vom Server: neuere Texte übernehmen, wo hier nichts Ungespeichertes ist */
  private neuesIch(ich: IchStand) {
    this.raumstand.vomServer(null, ich.raum ?? {});
    const konflikte = { ...this.stand.konflikte };
    for (const tid of this.aufgaben) {
      const e = ich.aufgaben[tid]?.entwurf;
      const b = this.basis.get(tid);
      if (!e || !b) continue;
      const k = konflikte[tid];
      if (k) {
        // offene Frage: immer die neueste andere Fassung zeigen – inzwischen gleich? Dann erledigt
        const gleich = !!k.text && textNormal(e.text) === textNormal(this.stand.texte[tid] ?? "");
        if (gleich) delete this.offenVon(tid).text;
        const rest: Konflikte = { ...(k.text && !gleich ? { text: { t: e.text, at: e.textAt } } : {}), ...(k.board ? { board: { at: e.boardAt } } : {}) };
        konflikte[tid] = rest.text || rest.board ? rest : undefined;
      }
      // Ungespeichertes hier: Der Server prüft beim Senden und meldet den Konflikt
      if (e.textAt > b.text && this.offen.get(tid)?.text === undefined) this.textUebernehmen(tid, e);
    }
    this.aendere({ ich, konflikte });
  }

  private textUebernehmen(tid: string, e: EntwurfStand) {
    const b = this.basis.get(tid)!;
    b.text = e.textAt;
    b.inhalt = e.text;
    b.aus.text = [];
    this.textVermerken(tid, e.text, true, e.textAt);
    if (textNormal(e.text) === textNormal(this.stand.texte[tid] ?? "")) return;
    this.neu.add(tid);
    this.stand = { ...this.stand, texte: { ...this.stand.texte, [tid]: e.text } };
  }

  /**
   * Antwort im Browser vermerken. Ungesendetes eines anderen Tabs bleibt dort stehen, außer es wird gerade
   * übernommen. Passt Gespeichertes nicht hinein, steht dort auch nichts Veraltetes.
   */
  private textVermerken(tid: string, t: string, ok: boolean, basis: number, uebernommen = false) {
    const da = this.lies<TextLokal>(TEXT(tid));
    if (da && !da.ok && da.w !== this.tab && !uebernommen) return;
    const aus = ok ? [] : this.basis.get(tid)!.aus.text;
    if (!this.schreibe(TEXT(tid), { t, at: this.u.jetzt(), ok, basis, w: this.tab, ...(aus.length ? { aus } : {}) } satisfies TextLokal) && ok) this.speicherSchreiben(TEXT(tid), null);
  }

  // -------------------------------------------------------------------------
  // Andere Tabs auf diesem Gerät
  // -------------------------------------------------------------------------

  /** Ungesendetes übernehmen, das andere Tabs seit dieser Frist im Browser liegen haben; true = etwas übernommen */
  private mitnehmen(text: number, board: number): boolean {
    let etwas = false;
    for (const tid of this.aufgaben) {
      if (this.textVonAnderemTab(tid, text)) etwas = true;
      if (this.boardVonAnderemTab(tid, board)) etwas = true;
    }
    return etwas;
  }

  /** Antwort, wie ein anderer Tab sie im Browser abgelegt hat; true = gilt jetzt auch hier */
  private textVonAnderemTab(tid: string, frist: number): boolean {
    const b = this.basis.get(tid);
    const t = this.lies<TextLokal>(TEXT(tid));
    if (!b || !t || t.w === this.tab) return false;
    if (t.ok ? (t.basis ?? 0) <= b.text : this.u.jetzt() - t.at < frist) return false;
    // Auch hier noch nicht Bestätigtes: Hat der andere Tab es nicht weitergeführt, ist es eine eigene Fassung
    if (this.unbestaetigt(tid, "text") && !t.aus?.includes(vorgaenger(this.tab, textSumme(this.stand.texte[tid] ?? "")))) return false;
    delete this.offenVon(tid).text;
    const k = this.stand.konflikte[tid];
    const konflikte = k?.text ? { ...this.stand.konflikte, [tid]: k.board ? { board: k.board } : undefined } : this.stand.konflikte;
    // nur die Antwort des Servers kam dort nicht mehr an
    const ok = t.ok || (b.inhalt !== null && textNormal(t.t) === textNormal(b.inhalt));
    const basis = t.ok || !ok ? (t.basis ?? 0) : b.text;
    if (ok) b.inhalt = t.t;
    else if (basis !== b.text) b.inhalt = null;
    b.text = basis;
    b.aus.text = ok ? [] : mitVorgaenger(t.aus, t.w, textSumme(t.t));
    this.textVermerken(tid, t.t, ok, b.text, true);
    this.vergiss(tid, "text");
    if (!ok) this.offenVon(tid).text = t.t;
    if (textNormal(t.t) !== textNormal(this.stand.texte[tid] ?? "")) this.neu.add(tid);
    this.aendere({ konflikte, texte: { ...this.stand.texte, [tid]: t.t } });
    return true;
  }

  /** Whiteboard, wie ein anderer Tab es im Browser abgelegt hat; true = gilt jetzt auch hier. Nicht, solange es hier offen ist */
  private boardVonAnderemTab(tid: string, frist: number): boolean {
    const m = this.lies<BoardLokal>(BOARD(tid));
    if (!this.basis.has(tid) || !m || m.w === this.tab || this.offenesBoard === tid || !this.giltVonAnderem(tid, m)) return false;
    if (m.dirty && !this.unbestaetigt(tid, "board") && this.u.jetzt() - (m.t ?? 0) < frist) return false;
    this.vonAnderemTab(tid, m);
    this.boardNeu(tid);
    return true;
  }
  /**
   * Geht vor, was ein anderer Tab im Browser abgelegt hat? Ja: Ungesendetes, und Gespeichertes, wenn es neuer ist.
   * Ist hier selbst etwas noch nicht bestätigt, nur dann, wenn er genau das weitergeführt hat.
   */
  private giltVonAnderem(tid: string, m: BoardLokal) {
    if (this.unbestaetigt(tid, "board")) return !!m.aus?.includes(vorgaenger(this.tab, this.basis.get(tid)!.hier));
    return m.dirty || this.liegtNeuer(tid, m);
  }
  /** Ein anderer Tab hat Neueres gespeichert oder geholt, und es liegt vollständig im Browser */
  private liegtNeuer(tid: string, m: BoardLokal) {
    return m.at > this.basis.get(tid)!.board && boardSumme(elemente(this.speicherLesen(this.brett(tid)))) === m.h;
  }

  // -------------------------------------------------------------------------
  // Whiteboards
  // -------------------------------------------------------------------------

  /** In diesem Tab gilt jetzt das Whiteboard, das ein anderer Tab im Browser abgelegt hat */
  private vonAnderemTab(tid: string, m: BoardLokal) {
    const b = this.basis.get(tid)!;
    const items = elemente(this.speicherLesen(this.brett(tid)));
    b.board = m.at;
    b.h = m.h;
    b.v = m.v;
    b.hier = boardSumme(items);
    b.aus.board = m.dirty ? mitVorgaenger(m.aus, m.w, b.hier) : [];
    this.eigene.delete(tid);
    delete this.offenVon(tid).board;
    this.vergiss(tid, "board");
    const k = this.stand.konflikte[tid];
    if (k?.board) this.stand = { ...this.stand, konflikte: { ...this.stand.konflikte, [tid]: k.text ? { text: k.text } : undefined } };
    this.boardVermerken(tid, m.dirty);
    if (m.dirty) this.vormerken(tid, items);
  }

  /** Version, auf der das Whiteboard im Browser beruht */
  private boardVermerken(tid: string, dirty: boolean) {
    const b = this.basis.get(tid)!;
    this.schreibe(BOARD(tid), { at: b.board, dirty, h: b.h, v: b.v, w: this.tab, ...(dirty ? { t: this.u.jetzt(), ...(b.aus.board.length ? { aus: b.aus.board } : {}) } : {}) } satisfies BoardLokal);
  }

  /** Ungespeichertes aus dem Browserspeicher übernehmen */
  private vormerken(tid: string, items: BoardItem[]) {
    this.eigene.set(tid, this.speicherLesen(this.brett(tid)) ?? "");
    this.offenVon(tid).board = fuerServer(items);
  }

  private boardLesen(tid: string): string | null {
    const s = this.eigene.get(tid);
    return s === undefined ? this.speicherLesen(this.brett(tid)) : s || null;
  }

  /** Hat ein anderer Tab im Browser ein Whiteboard abgelegt, das dort bleiben muss? Ungesendetes immer, Neueres als das Gespeicherte hier */
  private fremdesBoard(tid: string, dirty: boolean) {
    const m = this.lies<BoardLokal>(BOARD(tid));
    return !!m && m.w !== this.tab && (m.dirty || (!dirty && m.at > this.basis.get(tid)!.board));
  }

  /**
   * Stand dieses Tabs in den Browserspeicher, mit seiner Version. Passt er nicht, bleibt dort der
   * ältere mit seiner eigenen Version; hier gilt bis zum Neuladen der im Arbeitsspeicher.
   */
  private boardMerken(tid: string, board: string | null, dirty: boolean): boolean {
    if (this.fremdesBoard(tid, dirty)) return false;
    const vorher = this.speicherLesen(BOARD(tid));
    this.boardVermerken(tid, dirty);
    if (this.speicherSchreiben(this.brett(tid), board)) return true;
    this.speicherSchreiben(BOARD(tid), vorher);
    return false;
  }

  /** Stand vom Server übernehmen */
  private boardUebernehmen(tid: string, board: string | null, at: number) {
    const b = this.basis.get(tid)!;
    b.board = at;
    b.h = b.hier = boardSumme(elemente(board));
    b.v = undefined;
    b.aus.board = [];
    this.eigene.delete(tid);
    if (!this.boardMerken(tid, board, false)) {
      this.eigene.set(tid, board ?? "");
      if (!this.fremdesBoard(tid, false)) this.boardNichtImBrowser(tid);
    }
    this.boardNeu(tid);
  }
  private boardNeu(tid: string) {
    this.neu.add(tid);
    this.aendere({ boards: { ...this.stand.boards, [tid]: (this.stand.boards[tid] ?? 0) + 1 } });
  }

  /** Kein Platz im Browser: den veralteten Stand dort entfernen, damit der nächste Tab den vom Server holt */
  private boardNichtImBrowser(tid: string) {
    this.speicherSchreiben(this.brett(tid), null);
    this.schreibe(BOARD(tid), { at: 0, dirty: false, h: LEER, w: this.tab } satisfies BoardLokal);
  }

  private async boardsHolen() {
    for (const tid of this.aufgaben) if (!(await this.boardHolen(tid))) return;
  }

  /** Neueres Whiteboard holen, wenn hier nichts Ungespeichertes ist; false = keine Verbindung (oder abgemeldet) */
  private async boardHolen(tid: string): Promise<boolean> {
    const b = this.basis.get(tid);
    if (!b || this.beendet) return false;
    const frei = () => this.offen.get(tid)?.board === undefined && this.offenesBoard !== tid;
    if (!frei()) return true;
    const at = this.stand.ich?.aufgaben[tid]?.entwurf?.boardAt ?? 0;
    const m = this.lies<BoardLokal>(BOARD(tid));
    if (m && m.w !== this.tab) {
      // Ein anderer Tab auf diesem Gerät arbeitet gerade daran: sein Stand bleibt unberührt (siehe mitnehmen) …
      if (m.dirty) return true;
      // … oder hat Neueres schon gespeichert: Dann liegt es hier
      if (m.at >= at && this.liegtNeuer(tid, m)) {
        this.vonAnderemTab(tid, m);
        this.boardNeu(tid);
        return true;
      }
    }
    if (at <= (this.eigene.has(tid) ? b.board : (m?.at ?? 0))) return true;
    const r = await this.boardVomServer(tid);
    if (!r.ok || this.beendet) return false;
    if (frei()) this.boardUebernehmen(tid, r.daten.board, r.daten.at);
    return true;
  }

  private boardVomServer(tid: string) {
    return this.netz<{ board: string | null; at: number }>("GET", `/aufgabe/${encodeURIComponent(tid)}?person=${this.sid}`);
  }

  /**
   * Whiteboard für die Abgabe: Ungespeichertes von hier geht mit (`neu`), sonst liegt es schon auf
   * dem Server und wird nur für das Bild gebraucht. null = keine Verbindung.
   */
  private async boardFuerAbgabe(tid: string): Promise<{ board: string | null; neu: boolean } | null> {
    // auf einem anderen Gerät am Whiteboard gearbeitet: erst holen
    if (!(await this.boardHolen(tid))) return null;
    const wartet = this.offen.get(tid)?.board;
    if (wartet !== undefined) return { board: wartet, neu: true };
    const b = this.basis.get(tid)!;
    const items = this.board(tid).items;
    const h = boardSumme(items);
    if (h === b.h) return { board: fuerServer(items), neu: false };
    if (h === b.v) return { board: null, neu: false }; // nur die Vorlage
    const m = this.lies<BoardLokal>(BOARD(tid));
    if (m?.dirty) {
      // Ungespeichertes eines anderen Tabs auf diesem Gerät: Es ist im Raum zu sehen, also geht es mit
      this.vonAnderemTab(tid, m);
      return { board: fuerServer(items), neu: true };
    }
    const r = await this.boardVomServer(tid);
    return r.ok ? { board: r.daten.board, neu: false } : null;
  }

  /** Der Server hat dieses Whiteboard: Version im Browser nachtragen */
  private boardGesendet(tid: string, board: string | null, at: number) {
    const b = this.basis.get(tid)!;
    b.board = at;
    b.h = boardSumme(elemente(board));
    b.v = undefined;
    // hat inzwischen ein anderer Tab seinen Stand in den Browser geschrieben, kümmert er sich selbst darum
    if (this.lies<BoardLokal>(BOARD(tid))?.w !== this.tab) return;
    const lokal = boardSumme(elemente(this.speicherLesen(this.brett(tid))));
    if (lokal !== b.hier) return this.boardNichtImBrowser(tid);
    this.boardVermerken(tid, lokal !== b.h);
    if (lokal === b.h) this.eigene.delete(tid);
  }

  // -------------------------------------------------------------------------
  // Senden
  // -------------------------------------------------------------------------

  /** eins nach dem anderen */
  private reihe<T>(f: () => Promise<T>): Promise<T> {
    const p = this.kette.then(f);
    this.kette = p.catch(() => {});
    return p;
  }

  private stoppe(tid: string) {
    this.u.abbrechen(this.timer.get(tid));
    this.timer.delete(tid);
  }
  private plane(tid: string, ms: number) {
    this.stoppe(tid);
    if (!this.beendet) this.timer.set(tid, this.u.warte(() => void this.hochladen([tid]), ms));
  }

  private allesHochladen(): Promise<void> {
    const aufgaben = this.offen.size ? this.hochladen([...this.offen.keys()]) : Promise.resolve();
    return this.raumstand.wartet() ? this.reihe(() => this.raumstand.senden()) : aufgaben;
  }

  /** Offenes dieser Aufgaben senden; beim ersten Netzfehler aufhören und später wiederkommen */
  private hochladen(tids: string[]): Promise<void> {
    for (const tid of tids) this.stoppe(tid);
    return this.reihe(async () => {
      for (const tid of tids)
        for (const teil of ["text", "board"] as const) {
          const o = this.offen.get(tid);
          if (this.beendet || !o || o[teil] === undefined || this.stand.konflikte[tid]?.[teil] || this.abgelehnt.has(`${tid}/${teil}`)) continue;
          let grund: Speicherfehler = "zu groß";
          let verwerfen = false;
          if (teil === "text" || !zuGross(o.board)) {
            const inhalt: Inhalt = teil === "text" ? { text: o.text } : { board: o.board };
            delete o[teil];
            const r = await this.sende(tid, inhalt);
            if (r.ok || r.status === 409) continue;
            if (r.status === 401 || this.istStoerung(r.status)) return;
            verwerfen = r.daten.feld === "status" || r.daten.feld === "aufgabe";
            grund = r.daten.feld === "status" ? "bestanden" : verwerfen || r.status === 404 ? "entfernt" : "fehler";
          }
          // „abgelehnt“ wird erst nach einer Änderung oder in einem neuen Tab wieder gesendet. Das gilt auch, wenn
          // der Server den ganzen Auftrag nicht findet: Vielleicht wird nur gerade eine Sicherung eingespielt.
          if (verwerfen) this.verwirf(tid);
          else this.abgelehnt.add(`${tid}/${teil}`);
          this.meldungen.set(tid, grund);
          this.aendere({});
        }
    });
  }

  /** Teile einer Aufgabe senden. Was nicht ankommt, bleibt vorgemerkt. */
  private async sende(tid: string, inhalt: Inhalt & Record<string, unknown>): Promise<Netzantwort<{ ich: IchStand }>> {
    const b = this.basis.get(tid)!;
    const teile = (["text", "board"] as const).filter((k) => inhalt[k] !== undefined);
    this.unterwegs = { tid, teile };
    this.aendere({});
    const basis = { tab: this.tab, ...Object.fromEntries(teile.flatMap((k) => [[k, b[k]], [`${k}Aus`, b.aus[k]]])) };
    // Kommt sie an und nur die Antwort nicht, setzt alles Weitere sie fort
    if (inhalt.text !== undefined) b.aus.text = mitVorgaenger(b.aus.text, this.tab, textSumme(inhalt.text));
    if (inhalt.board !== undefined) b.aus.board = mitVorgaenger(b.aus.board, this.tab, boardSumme(elemente(inhalt.board)));
    const aus = { ...b.aus };
    const r = await this.netz<{ ich: IchStand }>("PUT", `/aufgabe/${encodeURIComponent(tid)}`, { ...inhalt, person: this.sid, basis });
    this.unterwegs = null;
    if (this.beendet) return r;
    const o = this.offenVon(tid);
    /** inzwischen gilt hier, was ein anderer Tab daraus gemacht hat (mitnehmen) */
    const uebernommen = (k: Teil) => b.aus[k] !== aus[k];
    if (r.ok) {
      const e = r.daten.ich.aufgaben[tid]?.entwurf;
      if (inhalt.text !== undefined && (e?.textAt ?? b.text) >= b.text) {
        b.text = e?.textAt ?? b.text;
        b.inhalt = inhalt.text;
        if (!uebernommen("text")) b.aus.text = [];
        this.textGesendet(tid, o.text === undefined);
      }
      if (inhalt.board !== undefined && (e?.boardAt ?? b.board) >= b.board) {
        if (!uebernommen("board")) b.aus.board = [];
        this.boardGesendet(tid, inhalt.board, e?.boardAt ?? b.board);
      }
      this.meldungen.delete(tid);
      this.beruehrt.add(tid); // auch Nachgeholtes aus der letzten Sitzung: „Gespeichert“ zeigen
      this.neuesIch(r.daten.ich);
      return r;
    }
    // Das lag schon auf dem Server und wurde seither fortgesetzt: Hier gilt die Fortsetzung
    const weiter = (r.status === 409 && r.daten.fortgesetzt) || [];
    if (o.text === undefined && inhalt.text !== undefined && !uebernommen("text") && !weiter.includes("text")) o.text = inhalt.text;
    if (o.board === undefined && inhalt.board !== undefined && !uebernommen("board")) {
      if (!weiter.includes("board")) o.board = inhalt.board;
      else void this.reihe(() => this.boardsHolen());
    }
    if (r.status === 409 && r.daten.ich) {
      const e = r.daten.ich.aufgaben[tid]?.entwurf;
      const k = { ...this.stand.konflikte[tid] };
      if (r.daten.konflikt?.includes("text") && o.text !== undefined) k.text = { t: e?.text ?? "", at: e?.textAt ?? 0 };
      if (r.daten.konflikt?.includes("board") && o.board !== undefined) k.board = { at: e?.boardAt ?? 0 };
      this.stand = { ...this.stand, konflikte: { ...this.stand.konflikte, [tid]: k.text || k.board ? k : undefined } };
      this.neuesIch(r.daten.ich);
    } else this.aendere(r.status === 401 ? { ich: null } : {});
    return r;
  }

  /** Der Server hat diese Antwort. Hat inzwischen ein anderer Tab seinen Stand in den Browser geschrieben, kümmert er sich selbst darum */
  private textGesendet(tid: string, ok: boolean) {
    if (this.lies<TextLokal>(TEXT(tid))?.w === this.tab) this.textVermerken(tid, this.stand.texte[tid] ?? "", ok, this.basis.get(tid)!.text);
  }

  /** Aufgabe ist abgeschlossen oder entfernt: Hier gibt es nichts mehr zu speichern, es gilt der Stand auf dem Server */
  private verwirf(tid: string) {
    this.offen.delete(tid);
    const t = this.lies<TextLokal>(TEXT(tid));
    if (t) this.textVermerken(tid, t.t, true, 0, true);
    if (this.lies<BoardLokal>(BOARD(tid))?.dirty) this.boardNichtImBrowser(tid);
    this.aendere({});
  }

  private istStoerung(status: number) {
    return status === 0 || status === 429 || status >= 500;
  }

  private async netz<T>(method: "GET" | "PUT", pfad: string, json?: unknown): Promise<Netzantwort<T>> {
    const body = json === undefined ? undefined : JSON.stringify(json);
    const bytes = body ? new Blob([body]).size : 0;
    // hängt eine Anfrage in einem wackligen WLAN, gilt sie als gescheitert (große Whiteboards brauchen länger)
    const abbruch = new AbortController();
    const frist = this.u.warte(() => abbruch.abort(), 20000 + bytes / 25);
    let r: Netzantwort<T>;
    try {
      const res = await this.u.fetch(`/api/schule/a/${this.code}${pfad}`, {
        method,
        cache: "no-store",
        signal: abbruch.signal,
        headers: { ...this.u.kopf?.(), ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body, keepalive: bytes < KEEPALIVE_MAX } : {}),
      });
      const daten = await res.json().catch(() => ({}));
      r = res.ok ? { ok: true, status: res.status, daten: daten as T } : { ok: false, status: res.status, daten };
    } catch {
      r = { ok: false, status: 0, daten: {} };
    } finally {
      this.u.abbrechen(frist);
    }
    if (this.beendet) return r;
    this.u.abbrechen(this.erneut.timer);
    if (this.istStoerung(r.status)) {
      this.gestoert = true;
      this.erneut.timer = this.u.warte(() => void this.allesHochladen(), this.erneut.warten);
      this.erneut.warten = Math.min(ERNEUT_MAX, this.erneut.warten * 2);
    } else {
      if (this.gestoert) void this.allesHochladen();
      this.gestoert = false;
      this.erneut.warten = ERNEUT_MIN;
      if (r.status === 401) this.abgemeldet = true;
    }
    return r;
  }

  // -------------------------------------------------------------------------
  // Browserspeicher, getrennt je Auftrag und Person (siehe speicher.ts)
  // -------------------------------------------------------------------------

  private voll(key: string) {
    return `schule:${this.code}:${this.sid}:${key}`;
  }
  /** Schlüssel des Whiteboards (wie in whiteboard/model.ts) */
  private brett(tid: string) {
    return `lenguini-sr-board-a-${this.code}-${tid}`;
  }
  private speicherLesen(key: string): string | null {
    try {
      return this.u.speicher.getItem(this.voll(key));
    } catch {
      return null;
    }
  }
  /** false = Speicher voll (auch, nachdem Entbehrliches gelöscht wurde) */
  private speicherSchreiben(key: string, v: string | null): boolean {
    if (this.beendet) return true; // nach dem Abmelden bleibt nichts auf dem Gerät zurück
    for (let versuch = 0; ; versuch++)
      try {
        if (v === null) this.u.speicher.removeItem(this.voll(key));
        else this.u.speicher.setItem(this.voll(key), v);
        return true;
      } catch {
        if (versuch || !this.u.platz?.()) return false;
      }
  }
  private lies<T>(key: string): T | null {
    try {
      const r = this.speicherLesen(key);
      return r ? (JSON.parse(r) as T) : null;
    } catch {
      return null;
    }
  }
  private schreibe(key: string, v: TextLokal | BoardLokal): boolean {
    return this.speicherSchreiben(key, JSON.stringify(v));
  }
}

// ---------------------------------------------------------------------------
// Im Browser
// ---------------------------------------------------------------------------

/**
 * Browserspeicher voll (geteiltes iPad, viele Whiteboards mit Fotos): die Whiteboards der anderen
 * löschen, soweit sie auf dem Schulserver liegen. Bei deren nächster Anmeldung kommen sie von dort zurück.
 */
export function platzSchaffen(code: string, sid: string, speicher: Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">): boolean {
  const hier = `schule:${code}:${sid}:`;
  const keys = Array.from({ length: speicher.length }, (_, i) => speicher.key(i) ?? "");
  let weg = false;
  for (const key of keys) {
    const [, person, c, tid] = /^(schule:([^:]+):[^:]+:)sr-schule-board-(.+)$/.exec(key) ?? [];
    if (!person || person === hier) continue;
    const brett = `${person}lenguini-sr-board-a-${c}-${tid}`;
    const m = JSON.parse(speicher.getItem(key) ?? "null") as BoardLokal | null;
    if (!m || m.dirty || !m.at || speicher.getItem(brett) === null) continue;
    speicher.removeItem(brett);
    speicher.setItem(key, JSON.stringify({ at: 0, dirty: false, h: LEER, w: "" } satisfies BoardLokal));
    weg = true;
  }
  return weg;
}

/** je Auftrag und Person genau ein Abgleich, solange die Seite offen ist */
const alle = new Map<string, Abgleich>();

export function abgleichFuer(code: string, sid: string): Abgleich {
  const k = `${code}/${sid}`;
  let x = alle.get(k);
  if (!x) {
    x = new Abgleich(code, sid, {
      fetch: (url, init) => window.fetch(url, init),
      // erst beim Zugriff: Ist der Speicher im Browser gesperrt, wirft schon „window.localStorage“
      speicher: {
        getItem: (key) => window.localStorage.getItem(key),
        setItem: (key, v) => window.localStorage.setItem(key, v),
        removeItem: (key) => window.localStorage.removeItem(key),
      },
      platz: () => platzSchaffen(code, sid, window.localStorage),
      // wie aus einem anderen Tab: store.ts liest neu
      weltNeu: () => window.dispatchEvent(new StorageEvent("storage", { key: "lenguini-situation-rooms" })),
      kopf: ruheKopf,
      warte: (f, ms) => window.setTimeout(f, ms),
      abbrechen: (id) => window.clearTimeout(id),
      jetzt: () => Date.now(),
    });
    alle.set(k, x);
  }
  return x;
}
