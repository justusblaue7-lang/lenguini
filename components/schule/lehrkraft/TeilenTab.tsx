"use client";

/**
 * Teilen: Link, QR-Code und Code für die Lernenden, Aushang zum Ausdrucken, Vorschau, Abgabe
 * öffnen/schließen und Abgabedatum. Ein neuer Link macht den alten ungültig.
 */

import { useEffect, useState } from "react";
import { renderSVG } from "uqr";
import { codeAnzeige, istVollstaendig, type Auftrag } from "@/lib/schule/typen";
import { EINGABE, Feld, GEFAHR, HAUPT, KARTE, LEISE, Meldung, ZWEIT, anfrage, datumLang } from "../ui";
import type { Aendere, Eingabe } from "./useAuftragBearbeiten";
import { serverAdresse, useLehrkraft } from "./Rahmen";
import { DEMO } from "@/lib/schule/demo/schalter";

/** QR-Code als SVG (schwarz auf weiß, Rand für sicheres Scannen) */
export function qrSvg(text: string) {
  return renderSVG(text, { ecc: "M", border: 2, pixelSize: 10, whiteColor: "#ffffff", blackColor: "#000000" });
}
export const alsDatenUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** In die Zwischenablage – auch ohne HTTPS (im Schul-WLAN oft nur http://) */
export async function kopiere(text: string): Promise<boolean> {
  try {
    if (window.isSecureContext && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // weiter mit dem Ersatzweg
  }
  const t = document.createElement("textarea");
  t.value = text;
  t.setAttribute("readonly", "");
  t.style.position = "fixed";
  t.style.opacity = "0";
  document.body.appendChild(t);
  t.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  t.remove();
  return ok;
}

async function alsPng(svg: string, px: number): Promise<string> {
  const img = new Image();
  img.src = alsDatenUrl(svg);
  await img.decode();
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const g = cv.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, px, px);
  g.drawImage(img, 0, 0, px, px);
  return cv.toDataURL("image/png");
}

const heute = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** QR-Code oder null, wenn der Text zu lang für einen QR-Code ist */
export function qrOderNichts(text: string) {
  try {
    return qrSvg(text);
  } catch {
    return null;
  }
}

/**
 * Test-Server: Link mit dem Auftrag darin (lib/schule/demo/link.ts), damit Lernende ihn auf ihrem
 * eigenen Gerät öffnen können. Neu gepackt, sobald sich der Auftrag ändert.
 */
export function useTeilLink(a: Auftrag | null, herkunft: string) {
  const [link, setLink] = useState<{ fuer: string; url: string } | null>(null);
  const id = a?.id ?? "";
  const fuer = a ? `${a.id}:${a.code}:${a.geaendert}:${a.stand ?? 0}:${herkunft}` : "";
  useEffect(() => {
    if (!DEMO || !id) return;
    let alive = true;
    void import("@/lib/schule/demo/server")
      .then(({ teilLink }) => teilLink(id, herkunft))
      .then((url) => alive && setLink({ fuer, url }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id, herkunft, fuer]);
  return link?.fuer === fuer ? link.url : null;
}

export function TeilenTab({ a, e, aendere, onAuftrag }: { a: Auftrag; e: Eingabe; aendere: Aendere; onAuftrag: (a: Auftrag) => void }) {
  const herkunft = serverAdresse(useLehrkraft().adresse);
  const kurz = `${herkunft}/a/${a.code}`;
  const teil = useTeilLink(a, herkunft);
  // Test-Server: bis der Link mit dem Auftrag fertig ist, gibt es nichts zu kopieren
  const link = DEMO ? (teil ?? "") : kurz;
  const svg = link ? qrOderNichts(link) : null;
  const unfertig = e.aufgaben.filter((t) => !istVollstaendig(t)).length;
  const [kopiert, setKopiert] = useState<"ja" | "nein" | null>(null);
  const [neu, setNeu] = useState<"frage" | "laeuft" | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const host = herkunft.replace(/^https?:\/\//, "").replace(/:\d+$/, "");
  // nur im Schulnetz erreichbar? (private Adresse, .local oder Name ohne Punkt)
  // Test-Server: Die Hinweise zur Adresse des Schulservers gelten nicht
  const intern = !DEMO && (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)/.test(host) || host.endsWith(".local") || (!!host && !host.includes(".")));
  const ohneHttps = !DEMO && herkunft.startsWith("http://") && !intern;

  const linkKopieren = async () => {
    if (!link) return;
    const ok = await kopiere(link);
    setKopiert(ok ? "ja" : "nein");
    window.setTimeout(() => setKopiert(null), 2500);
  };
  const pngSpeichern = async () => {
    if (!svg) return;
    const url = await alsPng(svg, 1200);
    const l = document.createElement("a");
    l.href = url;
    l.download = `QR-${a.titel.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40) || "Auftrag"}.png`;
    l.click();
  };
  const neuerLink = async () => {
    setNeu("laeuft");
    const r = await anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${a.id}/code`, { method: "POST" });
    setNeu(null);
    if (r.ok) onAuftrag(r.daten.auftrag);
    else setFehler(r.fehler);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-6">
        {!e.offen && <Meldung art="fehler">Die Abgabe ist geschlossen: Lernende können den Auftrag ansehen, aber nichts mehr abgeben und nicht neu beitreten.</Meldung>}
        {e.aufgaben.length === unfertig && <Meldung>Dieser Auftrag hat noch keine {unfertig ? "vollständigen " : ""}Aufgaben. Lernende sehen dann nur den Raum.</Meldung>}
        {unfertig > 0 && unfertig < e.aufgaben.length && (
          <Meldung>
            {unfertig === 1 ? "Eine Aufgabe ist noch unvollständig. Lernende sehen sie" : `${unfertig} Aufgaben sind noch unvollständig. Lernende sehen sie`} erst mit Arbeitsauftrag.
          </Meldung>
        )}

        {DEMO && (
          <Meldung>
            <strong>Test-Server:</strong> Der Auftrag steckt im Link selbst. Lernende öffnen ihn auf ihrem eigenen Gerät und bearbeiten ihn dort – ohne Konto, und der Auftrag geht nicht über Server von Lenguini. Abgaben bleiben auf dem Gerät der Lernenden und erscheinen nicht in Ihrem Reiter „Abgaben“; den können Sie hier in diesem Browser ausprobieren. Material aus dem Bücherregal reist nicht mit. Haben Sie den Auftrag geändert, teilen Sie den Link neu.{" "}
            <a href={`/a/${a.code}`} target="_blank" rel="noopener" className="font-semibold text-[#8F3A1F] underline underline-offset-2">
              In diesem Browser als Lernende öffnen ↗
            </a>
          </Meldung>
        )}

        <section>
          <Feld id="link" label="Link für Ihre Lernenden" hinweis="Zum Beispiel im Lernmanagementsystem, im Messenger der Schule oder per Tafelbild teilen.">
            <div className="flex flex-wrap gap-2">
              <input id="link" readOnly value={link || "Link wird erstellt …"} onFocus={(ev) => ev.target.select()} className={`${EINGABE} min-w-0 flex-1 basis-64 font-mono text-[0.95rem]`} />
              <button type="button" disabled={!link} onClick={() => void linkKopieren()} className={HAUPT}>
                {kopiert === "ja" ? "Kopiert" : "Link kopieren"}
              </button>
            </div>
          </Feld>
          {kopiert === "nein" && <p className="mt-2 text-[0.84rem] text-[#7A2E0E]">Kopieren hat nicht geklappt – bitte den Link markieren und mit Strg+C bzw. ⌘+C kopieren.</p>}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            <a href={`/a/${a.code}`} target="_blank" rel="noopener" className={LEISE}>
              {DEMO ? "Als Lernende öffnen ↗" : "Vorschau öffnen ↗"}
            </a>
            <a href={`/lehrkraft/auftrag/${a.id}/aushang`} target="_blank" rel="noopener" className={LEISE}>
              Aushang drucken ↗
            </a>
          </div>
        </section>

        {!DEMO && (
          <section className={`${KARTE} p-5`}>
            <p className="text-[0.84rem] font-semibold text-[#1C120C]/75">Oder: Code eingeben</p>
            <p className="mt-2 font-mono text-[2.2rem] font-semibold tracking-[0.08em] sm:text-[2.8rem]">{codeAnzeige(a.code)}</p>
            <p className="mt-1 text-[0.88rem] leading-6 text-[#1C120C]/65">
              Lernende öffnen <span className="font-mono font-semibold text-[#1C120C]">{herkunft.replace(/^https?:\/\//, "")}</span> und geben den Code ein. Groß- und Kleinschreibung und Bindestrich sind egal.
            </p>
          </section>
        )}

        <section>
          <h2 className="text-[1.05rem] font-semibold">Abgabe</h2>
          <label className="mt-3 flex cursor-pointer items-center gap-3 text-[0.95rem] font-semibold">
            <input type="checkbox" checked={e.offen} onChange={(ev) => aendere((x) => ({ ...x, offen: ev.target.checked }))} className="h-5 w-5 accent-[#F26A21]" />
            Nimmt Abgaben an
          </label>
          <p className="mt-1 pl-8 text-[0.82rem] leading-5 text-[#1C120C]/55">Geschlossen: Lernende sehen ihre Arbeit und Ihre Rückmeldungen weiter, können aber nichts mehr abgeben. Sie können jederzeit wieder öffnen.</p>
          <div className="mt-4 max-w-xs">
            <Feld id="bis" label="Abgabe bis" hinweis={e.bis ? `Wird den Lernenden angezeigt: „bis ${datumLang(e.bis)}“. Spätere Abgaben sind möglich, bis Sie die Abgabe schließen.` : "Optional. Wird den Lernenden angezeigt."}>
              <div className="flex gap-2">
                <input id="bis" type="date" min={heute()} value={e.bis ?? ""} onChange={(ev) => aendere((x) => ({ ...x, bis: ev.target.value || null }))} className={EINGABE} />
                {e.bis && (
                  <button type="button" onClick={() => aendere((x) => ({ ...x, bis: null }))} className={ZWEIT} aria-label="Abgabedatum entfernen">
                    ✕
                  </button>
                )}
              </div>
            </Feld>
          </div>
        </section>

        <section className="border-t border-[#1C120C]/10 pt-5">
          <h2 className="text-[1.05rem] font-semibold">Neuer Link</h2>
          <p className="mt-1 max-w-xl text-[0.86rem] leading-6 text-[#1C120C]/65">Falls der Link in falsche Hände geraten ist: Der alte Link und der alte Code funktionieren danach nicht mehr. Wer schon beigetreten ist, braucht den neuen Link und arbeitet mit dem Weiterarbeiten-Code weiter.</p>
          {neu === "frage" ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => void neuerLink()} className={GEFAHR}>
                Ja, neuen Link erzeugen
              </button>
              <button type="button" onClick={() => setNeu(null)} className={LEISE}>
                Abbrechen
              </button>
            </div>
          ) : (
            <button type="button" disabled={neu === "laeuft"} onClick={() => setNeu("frage")} className={`${ZWEIT} mt-3`}>
              Neuen Link erzeugen …
            </button>
          )}
          {fehler && (
            <div className="mt-3">
              <Meldung art="fehler">{fehler}</Meldung>
            </div>
          )}
        </section>
      </div>

      <aside>
        <div className={`${KARTE} p-4`}>
          {svg ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- QR-Code als Daten-URL */}
              <img src={alsDatenUrl(svg)} alt={DEMO ? "QR-Code zum Auftrag" : `QR-Code für ${link}`} className="block aspect-square w-full [image-rendering:pixelated]" />
              <p className="mt-3 text-center text-[0.84rem] leading-5 text-[#1C120C]/65">Mit der Kamera von Tablet oder Handy scannen – oder am Beamer zeigen.</p>
              <div className="mt-3 flex justify-center">
                <button type="button" onClick={() => void pngSpeichern()} className={LEISE}>
                  QR-Code als Bild speichern
                </button>
              </div>
            </>
          ) : (
            <p className="text-[0.88rem] leading-6 text-[#1C120C]/65">
              {link
                ? "Für einen QR-Code enthält dieser Auftrag zu viel (vor allem Whiteboard-Vorlagen). Teilen Sie bitte den Link – zum Beispiel im Messenger oder im Lernmanagementsystem."
                : "QR-Code wird erstellt …"}
            </p>
          )}
        </div>
        {intern && (
          <p className="mt-4 text-[0.8rem] leading-5 text-[#1C120C]/55">
            Diese Adresse funktioniert nur im Netz der Schule. Für Hausaufgaben von zu Hause braucht der Schulserver eine Adresse mit HTTPS, die auch von außen erreichbar ist – das richtet die Administration ein.
          </p>
        )}
        {ohneHttps && (
          <p className="mt-4 text-[0.8rem] leading-5 text-[#7A2E0E]">
            Der Schulserver ist ohne HTTPS erreichbar: Namen und Texte gehen unverschlüsselt durchs Netz. Bitte die Administration, HTTPS einzurichten.
          </p>
        )}
      </aside>
    </div>
  );
}
