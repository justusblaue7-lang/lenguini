"use client";

/**
 * Material im Bücherregal des Auftrags: PDFs hochladen (Bilder wandelt der Browser in PDF um),
 * umbenennen, sortieren, ansehen, entfernen. Lernende lesen es im Raum, markieren und notieren.
 */

import { useRef, useState } from "react";
import { GRENZEN, type Auftrag } from "@/lib/schule/typen";
import { EINGABE, GEFAHR, KARTE, LEISE, Meldung, ZWEIT, anfrage } from "../ui";

const groesse = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

/** Bild (JPG/PNG) → PDF mit einer Seite (A4, eingepasst) */
async function bildAlsPdf(datei: File): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const url = URL.createObjectURL(datei);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fehler) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fehler(new Error("Bild nicht lesbar"));
      i.src = url;
    });
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement("canvas");
    cv.width = Math.round(img.naturalWidth * k);
    cv.height = Math.round(img.naturalHeight * k);
    const g = cv.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(img, 0, 0, cv.width, cv.height);
    const quer = cv.width > cv.height;
    const doc = new jsPDF({ orientation: quer ? "landscape" : "portrait", unit: "pt", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const s = Math.min((W - 48) / cv.width, (H - 48) / cv.height);
    doc.addImage(cv.toDataURL("image/jpeg", 0.88), "JPEG", (W - cv.width * s) / 2, (H - cv.height * s) / 2, cv.width * s, cv.height * s);
    return doc.output("blob");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function MaterialTab({ a, onAuftrag }: { a: Auftrag; onAuftrag: (a: Auftrag) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [ziehen, setZiehen] = useState(false);
  const [weg, setWeg] = useState<string | null>(null);
  const gesamt = a.dateien.reduce((s, d) => s + d.groesse, 0);

  const hochladen = async (liste: FileList | File[]) => {
    setFehler(null);
    let akt = a;
    for (const f of Array.from(liste)) {
      const pdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
      const bild = /^image\/(png|jpeg)$/.test(f.type) || /\.(png|jpe?g)$/i.test(f.name);
      if (!pdf && !bild) {
        setFehler(`„${f.name}“: nur PDF, JPG oder PNG.`);
        continue;
      }
      setBusy(f.name);
      try {
        const blob = pdf ? f : await bildAlsPdf(f);
        if (blob.size > GRENZEN.datei) {
          setFehler(`„${f.name}“ ist zu groß (höchstens 20 MB).`);
          continue;
        }
        const name = pdf ? f.name : f.name.replace(/\.(png|jpe?g)$/i, ".pdf");
        const r = await fetch(`/api/schule/auftraege/${a.id}/dateien`, { method: "POST", headers: { "Content-Type": "application/pdf", "x-dateiname": encodeURIComponent(name.slice(0, GRENZEN.dateiname)) }, body: blob });
        const j = (await r.json().catch(() => ({}))) as { auftrag?: Auftrag; fehler?: string };
        if (!r.ok || !j.auftrag) {
          setFehler(`„${f.name}“: ${j.fehler ?? "Hochladen fehlgeschlagen"}`);
          continue;
        }
        akt = j.auftrag;
        onAuftrag(akt);
      } catch {
        setFehler(`„${f.name}“: Hochladen fehlgeschlagen – Verbindung prüfen.`);
      } finally {
        setBusy(null);
      }
    }
    if (input.current) input.current.value = "";
  };

  const speichern = async (dateien: { id: string; name: string }[]) => {
    const r = await anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${a.id}`, {
      method: "PUT",
      json: { titel: a.titel, klasse: a.klasse, raum: a.raum, sprache: a.sprache, aufgaben: a.aufgaben, whiteboard: a.whiteboard, modell: a.modell, offen: a.offen, bis: a.bis, aufbewahrung: a.aufbewahrung, dateien },
    });
    if (r.ok) onAuftrag(r.daten.auftrag);
    else setFehler(r.fehler);
  };
  const umbenennen = (id: string, name: string) => {
    const n = name.trim();
    if (!n || a.dateien.find((d) => d.id === id)?.name === n) return;
    void speichern(a.dateien.map((d) => ({ id: d.id, name: d.id === id ? n : d.name })));
  };
  const schiebe = (i: number, d: -1 | 1) => {
    const l = a.dateien.map((x) => ({ id: x.id, name: x.name }));
    const j = i + d;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    void speichern(l);
  };
  const entfernen = async (id: string) => {
    const r = await anfrage<{ auftrag: Auftrag }>(`/api/schule/auftraege/${a.id}/dateien/${id}`, { method: "DELETE" });
    setWeg(null);
    if (r.ok) onAuftrag(r.daten.auftrag);
    else setFehler(r.fehler);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
      <div>
        <div
          onDragOver={(ev) => {
            ev.preventDefault();
            setZiehen(true);
          }}
          onDragLeave={() => setZiehen(false)}
          onDrop={(ev) => {
            ev.preventDefault();
            setZiehen(false);
            void hochladen(ev.dataTransfer.files);
          }}
          className={`rounded-[2px] border-2 border-dashed p-6 text-center transition-colors ${ziehen ? "border-[#F26A21] bg-[#FFF4EA]" : "border-[#1C120C]/18 bg-white"}`}
        >
          <p className="text-[0.95rem] font-semibold">Dateien hierher ziehen</p>
          <p className="mt-1 text-[0.84rem] text-[#1C120C]/55">PDF, JPG oder PNG · höchstens 20 MB je Datei, {GRENZEN.dateien} Dateien und 150 MB je Auftrag</p>
          <input ref={input} type="file" accept="application/pdf,.pdf,image/png,image/jpeg" multiple className="sr-only" id="hochladen" onChange={(ev) => ev.target.files && void hochladen(ev.target.files)} />
          <label htmlFor="hochladen" className={`${ZWEIT} mt-4 cursor-pointer`}>
            Dateien auswählen
          </label>
          {busy && <p className="mt-3 text-[0.88rem] text-[#1C120C]/65">Lädt hoch: {busy} …</p>}
        </div>
        {fehler && (
          <div className="mt-3">
            <Meldung art="fehler">{fehler}</Meldung>
          </div>
        )}

        {a.dateien.length > 0 && (
          <ol className="mt-5 space-y-2">
            {a.dateien.map((d, i) => (
              <li key={d.id} className={`${KARTE} flex flex-wrap items-center gap-3 p-3`}>
                <span aria-hidden="true" className="flex h-11 w-9 shrink-0 items-end justify-center rounded-[2px] bg-[#FFF1E6] pb-1 text-[0.55rem] font-bold tracking-wider text-[#C65220] ring-1 ring-[#F26A21]/25">
                  PDF
                </span>
                <input aria-label={`Name von Datei ${i + 1}`} defaultValue={d.name} key={d.name} maxLength={GRENZEN.dateiname} onBlur={(ev) => umbenennen(d.id, ev.target.value)} onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()} className={`${EINGABE} h-10 min-w-0 flex-1 basis-48`} />
                <span className="text-[0.8rem] text-[#1C120C]/55">{groesse(d.groesse)}</span>
                <a href={`/api/schule/a/${a.code}/datei/${d.id}`} target="_blank" rel="noopener" className={LEISE}>
                  Ansehen
                </a>
                <span className="flex">
                  <button type="button" onClick={() => schiebe(i, -1)} disabled={i === 0} aria-label="Nach oben" className="h-9 w-9 rounded-[2px] text-[#1C120C]/60 hover:bg-[#1C120C]/6 disabled:opacity-30">
                    ↑
                  </button>
                  <button type="button" onClick={() => schiebe(i, 1)} disabled={i === a.dateien.length - 1} aria-label="Nach unten" className="h-9 w-9 rounded-[2px] text-[#1C120C]/60 hover:bg-[#1C120C]/6 disabled:opacity-30">
                    ↓
                  </button>
                </span>
                {weg === d.id ? (
                  <span className="flex items-center gap-2">
                    <button type="button" onClick={() => void entfernen(d.id)} className={`${GEFAHR} h-9 px-3 text-[0.85rem]`}>
                      Entfernen
                    </button>
                    <button type="button" onClick={() => setWeg(null)} className={LEISE}>
                      Nein
                    </button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setWeg(d.id)} className={LEISE}>
                    Entfernen
                  </button>
                )}
              </li>
            ))}
          </ol>
        )}
        <p className="mt-3 text-[0.8rem] text-[#1C120C]/55">
          Belegt: {groesse(gesamt)} von 150 MB · {a.dateien.length} von {GRENZEN.dateien} Dateien
        </p>
      </div>
      <aside className="space-y-3 text-[0.86rem] leading-6 text-[#1C120C]/65">
        <p className="font-semibold text-[#1C120C]">Im Raum</p>
        <p>Das Material steht im Bücherregal des Raums. Lernende lesen es dort, markieren Stellen, schreiben Randnotizen und laden es mit ihren Notizen herunter. Die Notizen bleiben auf ihrem Gerät.</p>
        <p className="font-semibold text-[#1C120C]">Urheberrecht</p>
        <p>Laden Sie nur Material hoch, das Sie im Unterricht verwenden dürfen (z. B. eigene Arbeitsblätter, Auszüge nach § 60a UrhG). Es ist nur für Ihre Lernenden mit dem Link erreichbar.</p>
      </aside>
    </div>
  );
}
