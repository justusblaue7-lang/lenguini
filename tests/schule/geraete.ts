/**
 * Simulierte Geräte für die Tests des Abgleichs (abgleich.test.ts, raumstand.test.ts): eigener
 * Browserspeicher, eigene Cookies, Netz mit Aussetzern, eigene Uhr – gegen die echten Schnittstellen
 * des Schulservers mit einem leeren Datenordner.
 */
import assert from "node:assert/strict";
import { MINI_PNG, boardMit, datenOrdnerFuerTest } from "./hilfe";
import type { Auftrag, AuftragEingabe, AuftragOeffentlich, IchStand, Schueler } from "../../lib/schule/typen";
import type { BoardDoc } from "../../components/situation-rooms/whiteboard/model";

datenOrdnerFuerTest();

// erst laden, wenn Schulserver-Schalter (hilfe.ts) und Datenordner stehen
const { NextRequest } = await import("next/server");
const { Abgleich, platzSchaffen } = await import("../../lib/schule/abgleich");
const { objekteVon } = await import("../../lib/schule/raum");
const konten = await import("../../lib/schule/server/konten");
export const auftraege = await import("../../lib/schule/server/auftraege");
export const abgaben = await import("../../lib/schule/server/abgaben");
export const daten = await import("../../lib/schule/server/daten");
const R = {
  auftrag: await import("../../app/api/schule/a/[code]/route"),
  aufgabe: await import("../../app/api/schule/a/[code]/aufgabe/[aufgabe]/route"),
  beitreten: await import("../../app/api/schule/a/[code]/beitreten/route"),
  ich: await import("../../app/api/schule/a/[code]/ich/route"),
  raum: await import("../../app/api/schule/a/[code]/raum/route"),
};

export const BILD = `data:image/png;base64,${MINI_PNG.toString("base64")}`;
export const T1 = "aufgabe1";
export const T2 = "aufgabe2";
const objekt = objekteVon("zukunft")[0].id;
export const eingabe = (x: Partial<AuftragEingabe> = {}): AuftragEingabe => ({
  titel: "Stadt",
  klasse: "8a",
  raum: "zukunft",
  sprache: "en",
  aufgaben: [
    { id: T1, objekt, titel: "Write", auftrag: "Write.", tipp: "", bearbeitung: "text", woerter: 0, hilfe: null },
    { id: T2, objekt, titel: "Draw", auftrag: "Draw.", tipp: "", bearbeitung: "whiteboard", woerter: 0, hilfe: null },
  ],
  whiteboard: { an: true, vorlage: "leer", thema: "" },
  modell: { an: true, szenario: "normal" },
  offen: true,
  bis: null,
  aufbewahrung: 90,
  ...x,
});

type Netz = "an" | "aus" | "antwort-verloren" | "haengt" | "500" | "429";
export type Ab = InstanceType<typeof Abgleich>;
let uhrzeit = 1_800_000_000_000;

let geraeteNr = 0;

/** Ein Gerät: Browserspeicher, Cookies, Netz; darauf beliebig viele Tabs */
export class Geraet {
  // eigene Adresse, damit die Drosselung die vielen Testläufe nicht für einen Ansturm hält
  ip = `10.${(geraeteNr >> 16) & 255}.${(geraeteNr >> 8) & 255}.${geraeteNr++ & 255}`;
  netz: Netz = "an";
  /** so lange (in der Uhr des Tests) brauchen Antworten */
  langsam = 0;
  /** Größe des Browserspeichers in Zeichen */
  grenze = Infinity;
  anfragen: string[] = [];
  cookies = new Map<string, string>();
  ls = new Map<string, string>();
  timer = new Map<number, { f: () => void; zeit: number }>();
  /** läuft nach jeder Speicherung auf dem Server, auch wenn die Antwort verloren geht */
  nachPut: (() => Promise<void>) | null = null;
  private n = 0;

  async fetch(url: string, init: RequestInit = {}): Promise<Response> {
    const methode = init.method ?? "GET";
    this.anfragen.push(`${methode} ${url}`);
    const art = this.netz;
    if (art === "aus") throw new TypeError("Failed to fetch");
    if (art === "haengt") return new Promise((_, nein) => init.signal?.addEventListener("abort", () => nein(new Error("abgebrochen"))));
    if (art === "500" || art === "429") return new Response("{}", { status: Number(art) });
    const u = new URL(url, "http://schule.test");
    const teile = u.pathname.replace("/api/schule/a/", "").split("/");
    const [code, was, tid] = teile;
    const route = (was ? R[was as keyof typeof R] : R.auftrag) as unknown as Record<string, (q: InstanceType<typeof NextRequest>, c: { params: Promise<unknown> }) => Promise<Response>>;
    const req = new NextRequest(u, {
      method: methode,
      body: init.body as string | undefined,
      headers: { "sec-fetch-site": "same-origin", "x-forwarded-for": this.ip, cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") },
    });
    const res = await route[methode](req, { params: Promise.resolve({ code, aufgabe: tid ? decodeURIComponent(tid) : undefined }) });
    if (methode === "PUT") await this.nachPut?.();
    if (this.langsam) await new Promise<void>((f) => this.timer.set(++this.n, { f, zeit: uhrzeit + this.langsam }));
    if (art === "antwort-verloren") throw new TypeError("Verbindung abgebrochen");
    for (const c of res.headers.getSetCookie()) {
      const [k, v] = c.split(";")[0].split("=");
      if (!v || /max-age=0/i.test(c)) this.cookies.delete(k);
      else this.cookies.set(k, v);
    }
    return res;
  }

  belegt = () => [...this.ls].reduce((n, [k, v]) => n + k.length + v.length, 0);
  readonly speicher = ((g: Geraet) => ({
    getItem: (k: string) => g.ls.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const alt = g.ls.get(k);
      if (g.belegt() - (alt === undefined ? 0 : k.length + alt.length) + k.length + v.length > g.grenze) throw new DOMException("voll", "QuotaExceededError");
      g.ls.set(k, v);
    },
    removeItem: (k: string) => void g.ls.delete(k),
    key: (i: number) => [...g.ls.keys()][i] ?? null,
    get length() {
      return g.ls.size;
    },
  }))(this);

  /** neuer Tab (oder neu geladene Seite): gleicher Browserspeicher, neuer Abgleich */
  async tab(a: Auftrag): Promise<Ab> {
    const r = await this.fetch(`/api/schule/a/${a.code}`);
    const d = (await r.json()) as { auftrag: AuftragOeffentlich; ich: IchStand };
    const ab = new Abgleich(a.code, d.ich.id, {
      fetch: (url, init) => this.fetch(url, init),
      speicher: this.speicher,
      platz: () => platzSchaffen(a.code, d.ich.id, this.speicher),
      warte: (f, ms) => {
        this.timer.set(++this.n, { f, zeit: uhrzeit + ms });
        return this.n;
      },
      abbrechen: (id) => void (id !== undefined && this.timer.delete(id)),
      jetzt: () => uhrzeit,
    });
    ab.vomServer(d.auftrag, d.ich);
    return ab;
  }

  /** Whiteboard im Browserspeicher (nicht unbedingt das, was der Tab zeigt) */
  boardHier(ab: Ab, tid: string) {
    const r = this.ls.get(`schule:${ab.code}:${ab.sid}:lenguini-sr-board-a-${ab.code}-${tid}`);
    return r ? (JSON.parse(r) as BoardDoc) : null;
  }
}

/** Zeit vergehen lassen: fällige Timer der Geräte der Reihe nach, dazwischen Anfragen abwarten */
export async function vergehe(ms: number, geraete: Geraet[], tabs: Ab[]) {
  const ende = uhrzeit + ms;
  for (;;) {
    await Promise.all(tabs.map((t) => Promise.race([t.ruhe(), new Promise((r) => setTimeout(r, 25))])));
    let naechster: { g: Geraet; id: number; zeit: number } | null = null;
    for (const g of geraete) for (const [id, t] of g.timer) if (t.zeit <= ende && (!naechster || t.zeit < naechster.zeit)) naechster = { g, id, zeit: t.zeit };
    if (!naechster) break;
    uhrzeit = Math.max(uhrzeit, naechster.zeit);
    const t = naechster.g.timer.get(naechster.id)!;
    naechster.g.timer.delete(naechster.id);
    t.f();
  }
  uhrzeit = ende;
}

export const doc = (n: number) => JSON.parse(boardMit(n)) as BoardDoc;
/** Mindmap-Vorlage wie beim Öffnen eines leeren Whiteboards */
export const vorlage = (): BoardDoc =>
  ({
    v: 1,
    items: [
      { id: "m", kind: "node", shape: "ellipse", x: 0, y: 0, w: 300, h: 150, fill: "orange", text: "Lengione 2050", size: "l", topic: true },
      { id: "b1", kind: "node", shape: "pill", x: 400, y: 0, w: 230, h: 80, fill: "yellow", text: "", size: "m" },
      { id: "e1", kind: "edge", from: "m", to: "b1", color: "ink", curve: "curve", arrow: false },
    ],
  }) as BoardDoc;
export const mit = { bild: async () => BILD, modell: async () => null };

export const lk = (await konten.einrichten({ code: await konten.einrichtungsCode(true), schule: "S", kontakt: "k", name: "Frau Berger", login: "berger", passwort: "ein-langes-passwort" })).lk;

/** Auftrag, Person und ihr erstes Gerät */
export async function beginne(x: Partial<AuftragEingabe> = {}, name = "Mia") {
  const a = await auftraege.anlegen(lk, eingabe(x));
  const g = new Geraet();
  const weiter = await trittBei(a, g, { name });
  const sid = [...g.cookies.values()][0].split(".")[0];
  const server = async (tid = T1) => ((await abgaben.schueler((await auftraege.auftrag(a.id))!, sid)) as Schueler).aufgaben[tid];
  return { a, g, sid, weiter, server };
}
export async function trittBei(a: Auftrag, g: Geraet, json: ({ name: string } | { weiter: string }) & { geteilt?: boolean }) {
  const r = await g.fetch(`/api/schule/a/${a.code}/beitreten`, { method: "POST", body: JSON.stringify(json) });
  assert.ok(r.ok, await r.clone().text());
  return ((await r.json()) as { weiter?: string }).weiter ?? "";
}
/** zweites Gerät derselben Person (Weiterarbeiten-Code) */
export async function zweites(a: Auftrag, weiter: string) {
  const g = new Geraet();
  await trittBei(a, g, { weiter });
  return g;
}
