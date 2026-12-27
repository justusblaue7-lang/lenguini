"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKE, type PointerEvent as RPE, type ReactNode } from "react";
import {
  CAST,
  GLASSES,
  HATS,
  LENSES,
  NECKS,
  PAN_MAX,
  PATTERNS,
  SETS,
  SHIRT_COLORS,
  SHOTS,
  SHOT_NOW,
  STAGE,
  addActor,
  removeActor,
  TILT_MAX,
  TILT_MIN,
  camPose,
  clampStage,
  lensFov,
  onStage,
  viewfinderFrame,
  type FilmCam,
  type FilmInfo,
  type FilmState,
  type Lens,
  type SetId,
  type Shot,
  type ShotNow,
} from "@/lib/situation-rooms/film";
import type { TargetLang } from "@/lib/situation-rooms/vocab";

/**
 * Filmset im Szenenraum (Raum E): das Bedienelement (Set, Besetzung mit Kostümen und Lageplan,
 * Kamera) und der Sucher der A-Kamera im Vollbild mit Objektiven, Einstellungsgrößen, Kamerawagen,
 * Kran und Aufnahme. Den Zustand hält RoomViewer (gespeichert im Browser), die Engine setzt ihn um.
 */

type T = (de: string, en: string) => string;
export type FilmTab = "set" | "cast" | "kamera";
type Fit = "ok" | "near" | "far";
type Gesture = "wave" | "nod" | "cheer";

/** Was die Oberfläche von der Engine braucht (Aufrufe erst bei Bedarf, nie beim Rendern) */
export interface FilmApi {
  frame(shot: Shot): { cam: FilmCam; fit: Fit } | null;
  mask(set: SetId): { x0: number; x1: number; z0: number; z1: number; nx: number; nz: number; data: Uint8Array } | null;
  gesture(i: number, kind: Gesture): void;
  moveActor(i: number, x: number, z: number): boolean;
  info(): FilmInfo | null;
  still(): string | null;
}

/** Eine Aufnahme aus dem Sucher (nur für diese Sitzung) */
export interface Take {
  n: number;
  url: string;
  set: SetId;
  lens: Lens;
  shot: ShotNow | null;
}

const BTN = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#1C120C]/14 bg-white px-3 text-[0.82rem] font-semibold text-[#1C120C] transition-colors hover:border-[#1C120C]/30 hover:bg-[#FBF7F1] disabled:opacity-35";
const BTN_GO = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#C65220] bg-[#F26A21] px-3 text-[0.82rem] font-semibold text-white hover:bg-[#C65220] disabled:opacity-40";
const LABEL = "text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#1C120C]/55";
const seg = (on: boolean) => `rounded-[2px] border text-[0.8rem] font-semibold transition-colors disabled:opacity-30 ${on ? "border-[#1C120C] bg-[#1C120C] text-white" : "border-[#1C120C]/14 bg-white text-[#1C120C] hover:border-[#1C120C]/35"}`;
/** Sucher: dunkle Bedienung auf Schwarz */
const DSEG = (on: boolean) => `rounded-[2px] border text-[0.8rem] font-semibold transition-colors ${on ? "border-[#F26A21] bg-[#F26A21] text-white" : "border-white/18 text-white/85 hover:border-white/45"}`;
const DLABEL = "text-[0.6rem] font-bold uppercase tracking-[0.16em] text-white/45";
const KINDS: Gesture[] = ["wave", "nod", "cheer"];

const castOf = (id: string) => CAST.find((c) => c.id === id) ?? CAST[0];
/** Helle Fellfarben bekommen dunkle Ziffern */
const inkOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const l = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 150 ? "#1C120C" : "#FFFFFF";
};
const numFmt = (lang: TargetLang, d = 1) => new Intl.NumberFormat(lang === "en" ? "en-GB" : lang, { minimumFractionDigits: d, maximumFractionDigits: d });
const deg = (r: number) => Math.round((r * 180) / Math.PI);

/** Filmklappe (Kopfzeile und Handy-Menü) */
export const CLAPPER_PATH = "M4 10.5h16v9H4zM4 10.5 3.3 7.6l15.5-3.8.7 2.9L4 10.5M7.4 6.6l2.6 2.6M11.8 5.5l2.6 2.6M16.1 4.4l2.4 2.4";
export function ClapperIcon({ className = "h-5 w-5 text-[#F26A21]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d={CLAPPER_PATH} />
    </svg>
  );
}

function CameraIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M3.5 7.5h11v9h-11zM14.5 10.5l6-3v9l-6-3z" />
    </svg>
  );
}

function Field({ label, children, aside }: { label: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mt-5 first:mt-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className={LABEL}>{label}</p>
        {aside && <span className="text-[0.76rem] tabular-nums text-[#1C120C]/60">{aside}</span>}
      </div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Bedienelement
// ---------------------------------------------------------------------------

interface PanelProps {
  t: T;
  lang: TargetLang;
  film: FilmState;
  tab: FilmTab;
  onTab(tab: FilmTab): void;
  sel: number;
  onSel(i: number): void;
  /** Zustand ändern: bekommt eine frische Kopie zum Bearbeiten */
  change(fn: (s: FilmState) => void): void;
  api: FilmApi;
  takes: Take[];
  onFinder(): void;
  onClose(): void;
}

export function FilmPanel(p: PanelProps) {
  const { t, tab, onTab, onFinder, onClose } = p;
  const tabs: [FilmTab, string][] = [
    ["set", t("Set", "Set")],
    ["cast", t("Besetzung", "Cast")],
    ["kamera", t("Kamera", "Camera")],
  ];
  return (
    <aside
      data-sr-hud
      data-sr-panel
      data-sr-film
      data-sr-shift
      aria-label={t("Filmset", "Film set")}
      className="absolute bottom-4 left-4 top-[var(--sr-top,6rem)] z-[6] flex w-[25rem] flex-col overflow-hidden rounded-[2px] border border-[#1C120C]/14 bg-[#FFFBF6] text-[#1C120C] phone:inset-x-2 phone:bottom-[5.25rem] phone:top-auto phone:h-[56%] phone:w-auto [@media(max-height:520px)]:!bottom-2 [@media(max-height:520px)]:!right-auto [@media(max-height:520px)]:!top-14 [@media(max-height:520px)]:!h-auto [@media(max-height:520px)]:!w-[min(23rem,56vw)]"
    >
      <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-3.5 phone:px-4 phone:pt-2">
        <div className="min-w-0">
          <p className="truncate font-serif text-[0.86rem] italic text-[#C65220] phone:hidden">{t("Lenguini Film Studios, Halle 1", "Lenguini Film Studios, Stage 1")}</p>
          <h3 className="text-[1.2rem] font-semibold leading-tight tracking-[-0.02em]">{t("Dein Filmset", "Your film set")}</h3>
        </div>
        <button type="button" onClick={onClose} aria-label={t("Schließen", "Close")} className="-mr-2 h-10 w-10 shrink-0 text-2xl leading-none text-[#1C120C]/50 hover:text-[#1C120C]">
          ×
        </button>
      </header>
      <div role="tablist" aria-label={t("Filmset", "Film set")} className="grid grid-cols-3 border-b border-[#1C120C]/12 px-5 phone:px-4">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => onTab(id)}
            className={`-mb-px h-10 border-b-2 text-[0.86rem] font-semibold transition-colors ${tab === id ? "border-[#F26A21] text-[#1C120C]" : "border-transparent text-[#1C120C]/55 hover:text-[#1C120C]"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 phone:px-4">
        {tab === "set" && <SetTab {...p} />}
        {tab === "cast" && <CastTab {...p} />}
        {tab === "kamera" && <CameraTab {...p} />}
      </div>
      <div className="border-t border-[#1C120C]/12 p-4 phone:p-3">
        <button type="button" onClick={onFinder} className={`${BTN_GO} h-11 w-full text-[0.9rem]`}>
          <CameraIcon />
          {t("Durch den Sucher schauen", "Look through the viewfinder")}
        </button>
      </div>
    </aside>
  );
}

function SetTab({ t, film, change }: PanelProps) {
  return (
    <ul className="grid gap-2" aria-label={t("Kulisse wählen", "Choose the set")}>
      {SETS.map((s) => {
        const on = film.set === s.id;
        return (
          <li key={s.id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() =>
                change((f) => {
                  f.set = s.id;
                })
              }
              className={`flex w-full items-stretch gap-3 rounded-[2px] border bg-white p-1.5 text-left transition-colors ${on ? "border-[#1C120C] outline outline-1 outline-[#1C120C]" : "border-[#1C120C]/14 hover:border-[#1C120C]/40"}`}
            >
              <span className="relative aspect-video w-[6.6rem] shrink-0 overflow-hidden rounded-[1px] bg-[#1C120C]/8">
                <Image src={s.thumb} alt="" fill sizes="106px" className="object-cover" />
              </span>
              <span className="min-w-0 self-center py-0.5 pr-1">
                <span className="flex items-center gap-2 text-[0.95rem] font-semibold leading-tight">
                  {t(s.name.de, s.name.en)}
                  {on && <span className="rounded-[1px] bg-[#F26A21] px-1.5 py-px text-[0.6rem] font-bold uppercase tracking-[0.12em] text-white">{t("Am Set", "On set")}</span>}
                </span>
                <span className="mt-0.5 block text-[0.78rem] leading-snug text-[#1C120C]/60">{t(s.line.de, s.line.en)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function CastTab(p: PanelProps) {
  const { t, film, sel, onSel, change, api } = p;
  const actors = film.actors;
  const i = Math.max(0, Math.min(sel, actors.length - 1));
  const a = actors[i];
  const edit = (fn: (x: FilmState["actors"][number]) => void) =>
    change((f) => {
      const x = f.actors[i];
      if (x) fn(x);
    });
  const outfit = a?.outfit;

  return (
    <div>
      <Field label={t("Rollen", "Roles")} aside={`${actors.length}`}>
        <ol className="grid gap-1.5">
          {actors.map((x, k) => {
            const c = castOf(x.cast);
            const on = k === i;
            return (
              <li key={k} className={`flex items-center rounded-[2px] border bg-white ${on ? "border-[#1C120C] outline outline-1 outline-[#1C120C]" : "border-[#1C120C]/14"}`}>
                <button type="button" onClick={() => onSel(k)} aria-pressed={on} className="flex min-w-0 flex-1 items-center gap-2.5 py-1.5 pl-1.5 text-left">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[1px] border border-[#1C120C]/20 text-[0.78rem] font-bold" style={{ background: c.swatch, color: inkOn(c.swatch) }}>
                    {k + 1}
                  </span>
                  <span className="min-w-0 truncate text-[0.9rem] font-semibold">
                    {c.name} <span className="font-normal text-[#1C120C]/55">· {t(c.what.de, c.what.en)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    change((f) => removeActor(f, k));
                    if (k <= i) onSel(Math.max(0, i - 1));
                  }}
                  aria-label={`${c.name} ${t("vom Set nehmen", "remove from set")}`}
                  title={t("Vom Set nehmen", "Remove from set")}
                  className="flex h-9 w-9 shrink-0 items-center justify-center self-stretch border-l border-[#1C120C]/10 text-[1.1rem] leading-none text-[#1C120C]/55 hover:bg-[#1C120C]/[0.04] hover:text-[#A3360F]"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ol>
        {actors.length === 0 && <p className="text-[0.84rem] text-[#1C120C]/60">{t("Das Set ist leer.", "The set is empty.")}</p>}
        {actors.length < CAST.length && (
          <div className="mt-2">
            <p className="mb-1 text-[0.74rem] font-semibold text-[#1C120C]/55">{t("Aufs Set holen", "Bring on set")}</p>
            <div className="grid grid-cols-5 gap-1.5">
              {CAST.filter((c) => !actors.some((x) => x.cast === c.id)).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={t(c.what.de, c.what.en)}
                  aria-label={`${c.name} ${t("aufs Set holen", "bring on set")}`}
                  onClick={() => {
                    change((f) => {
                      f.actors = addActor(f.actors, c.id);
                    });
                    onSel(actors.length);
                  }}
                  className={`flex flex-col items-center gap-1 px-1 py-1.5 text-[0.74rem] ${seg(false)}`}
                >
                  <span className="h-6 w-6 rounded-[1px] border border-[#1C120C]/20" style={{ background: c.swatch }} />+ {c.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={actors.length === CAST.length}
            onClick={() =>
              change((f) => {
                for (const c of CAST) f.actors = addActor(f.actors, c.id);
              })
            }
            className={`h-9 text-[0.82rem] ${seg(false)}`}
          >
            {t("Alle aufs Set", "Everyone on set")}
          </button>
          <button
            type="button"
            disabled={actors.length === 0}
            onClick={() => {
              change((f) => {
                f.actors = [];
                f.target = -1;
              });
              onSel(0);
            }}
            className={`h-9 text-[0.82rem] ${seg(false)}`}
          >
            {t("Set leeren", "Clear the set")}
          </button>
        </div>
      </Field>

      <Field label={t("Lageplan", "Floor plan")}>
        <StagePlan t={t} lang={p.lang} film={film} sel={i} onSel={onSel} change={change} api={api} />
        <p className="mt-1.5 text-[0.76rem] leading-snug text-[#1C120C]/55">{t("Figuren ziehen, auch direkt im Studio. Grau: Dort steht die Kulisse.", "Drag the figures, also right in the studio. Grey: the set stands there.")}</p>
      </Field>

      {a && outfit && (
        <>
          <Field label={t("Figur", "Character")} aside={`${t("Rolle", "Role")} ${i + 1}`}>
            <div className="grid grid-cols-5 gap-1.5">
              {CAST.map((c) => {
                const taken = c.id !== a.cast && actors.some((x) => x.cast === c.id);
                const on = c.id === a.cast;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={taken}
                    aria-pressed={on}
                    title={t(c.what.de, c.what.en)}
                    onClick={() =>
                      edit((x) => {
                        x.cast = c.id;
                      })
                    }
                    className={`flex flex-col items-center gap-1 px-1 py-1.5 text-[0.74rem] ${seg(false)} ${on ? "!border-[#1C120C] outline outline-1 outline-[#1C120C]" : ""}`}
                  >
                    <span className="h-6 w-6 rounded-[1px] border border-[#1C120C]/20" style={{ background: c.swatch }} />
                    {c.name}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label={t("Oberteil", "Top")} aside={t(SHIRT_COLORS.find((c) => c.hex === outfit.color)?.name.de ?? "", SHIRT_COLORS.find((c) => c.hex === outfit.color)?.name.en ?? "")}>
            <div className="grid grid-cols-8 gap-1.5">
              {SHIRT_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  aria-pressed={outfit.color === c.hex}
                  aria-label={t(c.name.de, c.name.en)}
                  title={t(c.name.de, c.name.en)}
                  onClick={() =>
                    edit((x) => {
                      x.outfit.color = c.hex;
                    })
                  }
                  className={`aspect-square rounded-[1px] border ${outfit.color === c.hex ? "border-[#1C120C] outline outline-2 outline-offset-1 outline-[#1C120C]" : "border-[#1C120C]/20"}`}
                  style={{ background: c.hex }}
                />
              ))}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {PATTERNS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={outfit.pattern === m.id}
                  onClick={() =>
                    edit((x) => {
                      x.outfit.pattern = m.id;
                    })
                  }
                  className={`h-9 ${seg(outfit.pattern === m.id)}`}
                >
                  {t(m.name.de, m.name.en)}
                </button>
              ))}
            </div>
            <label className="mt-2 flex items-center gap-2 text-[0.84rem]">
              <input
                type="checkbox"
                checked={outfit.print}
                onChange={(e) =>
                  edit((x) => {
                    x.outfit.print = e.target.checked;
                  })
                }
                className="h-4 w-4 accent-[#1C120C]"
              />
              {t("Lenguini-Druck auf der Brust", "Lenguini print on the chest")}
            </label>
          </Field>

          <Field label={t("Hut", "Hat")}>
            <div className="grid grid-cols-4 gap-1.5">
              {HATS.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={outfit.hat === h.id}
                  onClick={() =>
                    edit((x) => {
                      x.outfit.hat = h.id;
                    })
                  }
                  className={`min-h-9 px-1 py-1 leading-tight ${seg(outfit.hat === h.id)}`}
                >
                  {t(h.name.de, h.name.en)}
                </button>
              ))}
            </div>
          </Field>

          <Field label={t("Brille", "Glasses")}>
            <div className="grid grid-cols-3 gap-1.5">
              {GLASSES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={outfit.glasses === g.id}
                  onClick={() =>
                    edit((x) => {
                      x.outfit.glasses = g.id;
                    })
                  }
                  className={`min-h-9 px-1 py-1 leading-tight ${seg(outfit.glasses === g.id)}`}
                >
                  {t(g.name.de, g.name.en)}
                </button>
              ))}
            </div>
          </Field>

          <Field label={t("Am Hals", "Round the neck")}>
            <div className="grid grid-cols-4 gap-1.5">
              {NECKS.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  aria-pressed={outfit.neck === n.id}
                  onClick={() =>
                    edit((x) => {
                      x.outfit.neck = n.id;
                    })
                  }
                  className={`min-h-9 px-1 py-1 leading-tight ${seg(outfit.neck === n.id)}`}
                >
                  {t(n.name.de, n.name.en)}
                </button>
              ))}
            </div>
          </Field>

          <Field label={t("Blickrichtung", "Facing")} aside={`${deg(a.ry)}°`}>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={deg(a.ry)}
                aria-label={t("Blickrichtung", "Facing")}
                onChange={(e) =>
                  edit((x) => {
                    x.ry = (Number(e.target.value) * Math.PI) / 180;
                  })
                }
                className="min-w-0 flex-1 accent-[#1C120C]"
              />
              <button
                type="button"
                onClick={() =>
                  edit((x) => {
                    x.ry = 0;
                  })
                }
                className={`${BTN} shrink-0`}
              >
                {t("Zur Kamera", "To camera")}
              </button>
            </div>
          </Field>

          <Field label={t("Spielen", "Act")}>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["wave", t("Winken", "Wave")],
                  ["nod", t("Nicken", "Nod")],
                  ["cheer", t("Jubeln", "Cheer")],
                ] as [Gesture, string][]
              ).map(([k, label]) => (
                <button key={k} type="button" onClick={() => api.gesture(i, k)} className={BTN}>
                  {label}
                </button>
              ))}
            </div>
          </Field>
        </>
      )}
    </div>
  );
}

/** Lageplan von oben: Podest, gesperrte Stellen der Kulisse, Figuren zum Ziehen, Kamera mit Bildwinkel */
function StagePlan({ t, lang, film, sel, onSel, change, api }: { t: T; lang: TargetLang; film: FilmState; sel: number; onSel(i: number): void; change: PanelProps["change"]; api: FilmApi }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ i: number; x: number; z: number } | null>(null);
  const mask = useMemo(() => api.mask(film.set), [api, film.set]);
  const X0 = -STAGE.half - 0.2;
  const X1 = STAGE.half + 0.2;
  const Z0 = STAGE.tank - 0.45;
  const Z1 = 1.2;

  const free = (x: number, z: number) => {
    if (!onStage(x, z, 0.3)) return false;
    if (!mask) return true;
    const ci = Math.floor(((x - mask.x0) / (mask.x1 - mask.x0)) * mask.nx);
    const cj = Math.floor(((z - mask.z0) / (mask.z1 - mask.z0)) * mask.nz);
    if (ci < 0 || cj < 0 || ci >= mask.nx || cj >= mask.nz) return false;
    return mask.data[cj * mask.nx + ci] === 1;
  };
  const toWorld = (e: RPE): [number, number] | null => {
    const m = svgRef.current?.getScreenCTM();
    if (!m) return null;
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [q.x, q.y];
  };
  const put = (i: number, x: number, z: number) =>
    change((f) => {
      const a = f.actors[i];
      if (a) f.actors[i] = { ...a, x, z };
    });

  const onDown = (e: RPE<SVGGElement>, i: number) => {
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    const a = film.actors[i];
    onSel(i);
    if (a) setDrag({ i, x: a.x, z: a.z });
  };
  const onMove = (e: RPE<SVGSVGElement>) => {
    if (!drag) return;
    const w = toWorld(e);
    if (!w) return;
    const [x, z] = clampStage(w[0], w[1], 0.3);
    if (!free(x, z) || !api.moveActor(drag.i, x, z)) return;
    setDrag({ ...drag, x, z });
  };
  const onUp = () => {
    if (!drag) return;
    const a = film.actors[drag.i];
    if (a && (Math.abs(a.x - drag.x) > 1e-3 || Math.abs(a.z - drag.z) > 1e-3)) put(drag.i, drag.x, drag.z);
    setDrag(null);
  };
  // Tippen auf eine freie Stelle: die gewählte Figur geht dorthin
  const onStageClick = (e: RPE<SVGRectElement>) => {
    if (drag || !film.actors[sel]) return;
    const w = toWorld(e);
    if (!w) return;
    const [x, z] = clampStage(w[0], w[1], 0.3);
    if (free(x, z)) put(sel, x, z);
  };
  const onKey = (e: RKE<SVGGElement>, i: number) => {
    const a = film.actors[i];
    if (!a) return;
    const d: Record<string, [number, number]> = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] };
    const v = d[e.key];
    if (!v) return;
    e.preventDefault();
    const [x, z] = clampStage(a.x + v[0], a.z + v[1], 0.3);
    if (free(x, z)) put(i, x, z);
  };

  // Kamera und Bildwinkel (waagerecht, 16:9)
  const pose = camPose(film.cam);
  const [ex, , ez] = pose.eye;
  const hf = Math.atan(Math.tan(lensFov(film.cam.lens) / 2) * (16 / 9));
  const ray = (s: number) => {
    const a = film.cam.pan + s * hf;
    return [ex - Math.sin(a) * 16, ez - Math.cos(a) * 16];
  };
  const [lx, lz] = ray(1);
  const [rx, rz] = ray(-1);
  const fmt = numFmt(lang);

  const cells: ReactNode[] = [];
  if (mask) {
    const cw = (mask.x1 - mask.x0) / mask.nx;
    const ch = (mask.z1 - mask.z0) / mask.nz;
    for (let j = 0; j < mask.nz; j++)
      for (let k = 0; k < mask.nx; k++)
        if (!mask.data[j * mask.nx + k]) cells.push(<rect key={`${j}-${k}`} x={mask.x0 + k * cw} y={mask.z0 + j * ch} width={cw + 0.004} height={ch + 0.004} fill="#1C120C" fillOpacity={0.2} />);
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`${X0} ${Z0} ${X1 - X0} ${Z1 - Z0}`}
      className="block w-full touch-none select-none rounded-[2px] border border-[#1C120C]/14 bg-[#EEE7DD]"
      role="group"
      aria-label={t("Lageplan des Sets", "Floor plan of the set")}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <defs>
        <clipPath id="sr-plan-clip">
          <rect x={X0} y={Z0} width={X1 - X0} height={Z1 - Z0} />
        </clipPath>
      </defs>
      {/* Kulisse hinter dem Becken */}
      <rect x={-STAGE.half} y={Z0} width={STAGE.half * 2} height={STAGE.tank - Z0} fill="#1C120C" fillOpacity={0.5} />
      <text x={0} y={Z0 + 0.3} fontSize={0.24} textAnchor="middle" fill="#FFFFFF" fontWeight={700} letterSpacing={0.04}>
        {t("KULISSE", "BACKDROP")}
      </text>
      {/* Spielfläche */}
      <rect x={-STAGE.half} y={STAGE.tank} width={STAGE.half * 2} height={STAGE.front - STAGE.tank} fill="#DCCFBE" stroke="#1C120C" strokeOpacity={0.45} strokeWidth={0.03} onClick={onStageClick} />
      {cells}
      {/* Kameraschiene */}
      {[-0.31, 0.31].map((x) => (
        <line key={x} x1={x} y1={STAGE.track.z0} x2={x} y2={Z1} stroke="#1C120C" strokeOpacity={0.45} strokeWidth={0.04} />
      ))}
      {/* Bildwinkel */}
      <g clipPath="url(#sr-plan-clip)" pointerEvents="none">
        <polygon points={`${ex},${ez} ${lx},${lz} ${rx},${rz}`} fill="#F26A21" fillOpacity={0.13} stroke="#F26A21" strokeOpacity={0.75} strokeWidth={0.035} />
        {ez < Z1 - 0.1 && <rect x={ex - 0.22} y={ez - 0.16} width={0.44} height={0.32} fill="#1C120C" transform={`rotate(${(-film.cam.pan * 180) / Math.PI} ${ex} ${ez})`} />}
      </g>
      {ez >= Z1 - 0.1 && (
        <text x={ex + 0.4} y={Z1 - 0.15} fontSize={0.26} fill="#1C120C" fillOpacity={0.75} fontWeight={600} pointerEvents="none">
          {t("Kamera", "Camera")} ↓ {fmt.format(ez - STAGE.front)} m
        </text>
      )}
      {/* Figuren */}
      {film.actors.map((a, i) => {
        const c = castOf(a.cast);
        const x = drag?.i === i ? drag.x : a.x;
        const z = drag?.i === i ? drag.z : a.z;
        const on = i === sel;
        return (
          <g
            key={i}
            role="button"
            tabIndex={0}
            aria-label={`${c.name} – ${t("Platz ändern mit den Pfeiltasten", "move with the arrow keys")}`}
            onPointerDown={(e) => onDown(e, i)}
            onKeyDown={(e) => onKey(e, i)}
            onFocus={() => onSel(i)}
            className="cursor-grab outline-none"
          >
            <line x1={x} y1={z} x2={x + Math.sin(a.ry) * 0.62} y2={z + Math.cos(a.ry) * 0.62} stroke="#1C120C" strokeWidth={0.07} />
            <rect x={x - 0.3} y={z - 0.3} width={0.6} height={0.6} fill={c.swatch} stroke={on ? "#F26A21" : "#1C120C"} strokeWidth={on ? 0.09 : 0.04} />
            <text x={x} y={z + 0.11} fontSize={0.32} textAnchor="middle" fill={inkOn(c.swatch)} fontWeight={700} pointerEvents="none">
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function CameraTab({ t, lang, film, change, api, takes }: PanelProps) {
  const [fit, setFit] = useState<{ shot: Shot; fit: Fit } | null>(null);
  const cam = film.cam;
  const pose = camPose(cam);
  const f1 = numFmt(lang);
  const setCam = (patch: Partial<FilmCam>) =>
    change((f) => {
      f.cam = { ...f.cam, ...patch };
    });
  const shoot = (shot: Shot) => {
    const r = api.frame(shot);
    if (!r) return;
    setCam(r.cam);
    setFit({ shot, fit: r.fit });
  };
  return (
    <div>
      <Field label={t("Objektiv", "Lens")}>
        <LensButtons
          t={t}
          lens={cam.lens}
          onLens={(lens) => {
            setCam({ lens });
            setFit(null);
          }}
        />
      </Field>
      <Field label={t("Einstellungsgröße", "Shot size")}>
        <div className="grid grid-cols-3 gap-1.5">
          {SHOTS.map((s) => (
            <button key={s.id} type="button" onClick={() => shoot(s.id)} className={`flex flex-col items-start gap-0.5 px-2 py-1.5 text-left ${seg(false)}`}>
              <span>{t(s.name.de, s.name.en)}</span>
              <span className="text-[0.7rem] font-normal leading-tight text-[#1C120C]/55">{t(s.line.de, s.line.en)}</span>
            </button>
          ))}
        </div>
        {fit && fit.fit !== "ok" && <FitNote t={t} fit={fit.fit} className="mt-2 text-[0.8rem] leading-snug text-[#C65220]" />}
      </Field>
      <Field label={t("Im Bild", "In frame")}>
        <TargetButtons t={t} film={film} change={change} dark={false} />
      </Field>
      <Field label={t("Kamerawagen", "Dolly")} aside={`${f1.format(pose.dollyZ - STAGE.front)} m ${t("vor dem Podest", "from the stage")}`}>
        <input type="range" min={0} max={1} step={0.005} value={cam.dolly} aria-label={t("Kamerawagen", "Dolly")} onChange={(e) => setCam({ dolly: Number(e.target.value) })} className="w-full accent-[#1C120C]" />
      </Field>
      <Field label={t("Kran", "Crane")} aside={`${t("Objektiv", "Lens")} ${f1.format(pose.eye[1])} m ${t("hoch", "high")}`}>
        <input type="range" min={0} max={1} step={0.005} value={cam.crane} aria-label={t("Kran", "Crane")} onChange={(e) => setCam({ crane: Number(e.target.value) })} className="w-full accent-[#1C120C]" />
      </Field>
      <Field label={t("Schwenk", "Pan")} aside={`${deg(cam.pan)}°`}>
        <input type="range" min={-PAN_MAX} max={PAN_MAX} step={0.005} value={cam.pan} aria-label={t("Schwenk", "Pan")} onChange={(e) => setCam({ pan: Number(e.target.value) })} className="w-full accent-[#1C120C]" style={{ direction: "rtl" }} />
      </Field>
      <Field label={t("Neigung", "Tilt")} aside={`${deg(cam.tilt)}°`}>
        <input type="range" min={TILT_MIN} max={TILT_MAX} step={0.005} value={cam.tilt} aria-label={t("Neigung", "Tilt")} onChange={(e) => setCam({ tilt: Number(e.target.value) })} className="w-full accent-[#1C120C]" />
      </Field>
      {takes.length > 0 && (
        <Field label={t("Deine Aufnahmen", "Your takes")}>
          <TakeStrip t={t} takes={takes} dark={false} />
        </Field>
      )}
    </div>
  );
}

function LensButtons({ t, lens, onLens, dark = false }: { t: T; lens: Lens; onLens(l: Lens): void; dark?: boolean }) {
  return (
    <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={t("Objektiv", "Lens")}>
      {LENSES.map((l) => (
        <button key={l.f} type="button" aria-pressed={lens === l.f} onClick={() => onLens(l.f)} title={t(l.name.de, l.name.en)} className={`flex flex-col items-center justify-center px-1 py-1 leading-tight ${dark ? DSEG(lens === l.f) : seg(lens === l.f)}`}>
          <span className="tabular-nums">{l.f} mm</span>
          {!dark && <span className={`text-[0.66rem] font-normal ${lens === l.f ? "text-white/70" : "text-[#1C120C]/55"}`}>{t(l.name.de, l.name.en)}</span>}
        </button>
      ))}
    </div>
  );
}

function TargetButtons({ t, film, change, dark }: { t: T; film: FilmState; change: PanelProps["change"]; dark: boolean }) {
  const list: [number, string][] = [[-1, t("Ganzes Set", "Whole set")], ...film.actors.map((a, i) => [i, castOf(a.cast).name] as [number, string])];
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Im Bild", "In frame")}>
      {list.map(([i, label]) => (
        <button
          key={i}
          type="button"
          aria-pressed={film.target === i}
          onClick={() =>
            change((f) => {
              f.target = i;
            })
          }
          className={`h-9 px-3 ${dark ? DSEG(film.target === i) : seg(film.target === i)}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function FitNote({ t, fit, className }: { t: T; fit: Fit; className: string }) {
  return (
    <p className={className} role="status">
      {fit === "near"
        ? t("So nah kommt der Wagen nicht heran. Nimm ein längeres Objektiv.", "The dolly can’t get that close. Use a longer lens.")
        : t("Dafür ist die Schiene zu kurz. Nimm ein kürzeres Objektiv.", "The track is too short for that. Use a shorter lens.")}
    </p>
  );
}

function TakeStrip({ t, takes, dark, onView }: { t: T; takes: Take[]; dark: boolean; onView?(take: Take): void }) {
  return (
    <ul className="flex gap-1.5 overflow-x-auto pb-1">
      {[...takes].reverse().map((k) => (
        <li key={k.n} className="shrink-0">
          {onView ? (
            <button type="button" onClick={() => onView(k)} aria-label={`Take ${k.n}`} className={`relative block h-[3.15rem] w-[5.6rem] overflow-hidden rounded-[1px] border ${dark ? "border-white/25 hover:border-white/60" : "border-[#1C120C]/20 hover:border-[#1C120C]/50"}`}>
              <Image src={k.url} alt="" fill unoptimized className="object-cover" />
              <span className="absolute bottom-0 left-0 bg-black/60 px-1 font-mono text-[0.6rem] text-white">TK {k.n}</span>
            </button>
          ) : (
            <a href={k.url} download={`lenguini-film-studios-${k.set}-take-${k.n}.jpg`} title={t("Bild speichern", "Save picture")} className="relative block h-[3.15rem] w-[5.6rem] overflow-hidden rounded-[1px] border border-[#1C120C]/20 hover:border-[#1C120C]/50">
              <Image src={k.url} alt={`Take ${k.n}`} fill unoptimized className="object-cover" />
              <span className="absolute bottom-0 left-0 bg-black/60 px-1 font-mono text-[0.6rem] text-white">TK {k.n} ↓</span>
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Sucher
// ---------------------------------------------------------------------------

interface FinderProps {
  t: T;
  lang: TargetLang;
  film: FilmState;
  change: PanelProps["change"];
  api: FilmApi;
  takes: Take[];
  onTake(take: Take): void;
  touch: boolean;
  onClose(): void;
}

export function Viewfinder({ t, lang, film, change, api, takes, onTake, touch, onClose }: FinderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const [info, setInfo] = useState<FilmInfo | null>(null);
  const [fit, setFit] = useState<Fit | null>(null);
  const [busy, setBusy] = useState(false);
  const [slate, setSlate] = useState<number | null>(null);
  const [view, setView] = useState<Take | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setVp({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Einstellungsgröße, Abstand und Höhe laufend aus der Engine
  useEffect(() => {
    const tick = () => setInfo(api.info());
    const t0 = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 250);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(id);
    };
  }, [api]);
  useEffect(() => {
    if (!fit) return;
    const id = window.setTimeout(() => setFit(null), 6000);
    return () => window.clearTimeout(id);
  }, [fit]);
  useEffect(() => {
    if (slate === null) return;
    const id = window.setTimeout(() => setSlate(null), 1700);
    return () => window.clearTimeout(id);
  }, [slate]);

  const fr = viewfinderFrame(vp.w, vp.h);
  const side = fr.x >= 200 && fr.y < 130;
  const phone = vp.w < 640;
  const cam = film.cam;
  const f1 = numFmt(lang);
  const next = (takes.at(-1)?.n ?? 0) + 1;
  const setCam = (patch: Partial<FilmCam>) =>
    change((f) => {
      f.cam = { ...f.cam, ...patch };
    });
  const frame = (shot: Shot) => {
    const r = api.frame(shot);
    if (!r) return;
    setCam(r.cam);
    setFit(r.fit === "ok" ? null : r.fit);
  };
  const action = () => film.actors.forEach((_, i) => window.setTimeout(() => api.gesture(i, KINDS[(i + next) % 3]), i * 220));
  const record = () => {
    if (busy) return;
    setBusy(true);
    // erst den gedrückten Knopf zeichnen lassen, dann rechnen
    window.setTimeout(() => {
      const url = api.still();
      setBusy(false);
      if (!url) return;
      onTake({ n: next, url, set: film.set, lens: cam.lens, shot: info?.shot ?? null });
      setSlate(next);
    }, 40);
  };

  const setSelect = (
    <label className="flex min-w-0 items-center gap-2">
      <span className={`${DLABEL} shrink-0`}>Set</span>
      <select
        value={film.set}
        onChange={(e) =>
          change((f) => {
            f.set = e.target.value as SetId;
          })
        }
        className="h-9 min-w-0 rounded-[2px] border border-white/20 bg-[#1b1715] px-2 text-[0.84rem] font-semibold text-white outline-none focus:border-white/60"
      >
        {SETS.map((s) => (
          <option key={s.id} value={s.id}>
            {t(s.name.de, s.name.en)}
          </option>
        ))}
      </select>
    </label>
  );
  const close = (
    <button type="button" onClick={onClose} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-[2px] border border-white/20 px-3 text-[0.82rem] font-semibold text-white hover:border-white/60">
      <span aria-hidden="true" className="text-lg leading-none">×</span>
      {phone ? t("Zurück", "Back") : t("Zurück in die Halle", "Back to the stage")}
    </button>
  );
  const hint = touch ? t("Wischen: schwenken und neigen · Zwei Finger: Kamerawagen", "Swipe: pan and tilt · Two fingers: dolly") : t("Ziehen: schwenken und neigen · Mausrad: Kamerawagen · Q/E: Kran", "Drag: pan and tilt · Wheel: dolly · Q/E: crane");
  const lenses = (
    <div className="min-w-0">
      <p className={DLABEL}>{t("Objektiv", "Lens")}</p>
      <div className="mt-1 w-[14.5rem] max-w-full [&_button]:h-9">
        <LensButtons
          t={t}
          lens={cam.lens}
          onLens={(lens) => {
            setCam({ lens });
            setFit(null);
          }}
          dark
        />
      </div>
    </div>
  );
  const shots = (
    <div className="min-w-0">
      <p className={DLABEL}>{t("Einstellungsgröße", "Shot size")}</p>
      <div className="mt-1 grid grid-cols-3 gap-1.5">
        {SHOTS.map((s) => (
          <button key={s.id} type="button" onClick={() => frame(s.id)} title={t(s.line.de, s.line.en)} className={`h-9 whitespace-nowrap px-2.5 ${DSEG(false)}`}>
            {t(s.name.de, s.name.en)}
          </button>
        ))}
      </div>
    </div>
  );
  const slider = (label: string, value: number, on: (v: number) => void, read: string) => (
    <label className="block min-w-0">
      <span className="flex items-baseline justify-between gap-2">
        <span className={DLABEL}>{label}</span>
        <span className="font-mono text-[0.68rem] tabular-nums text-white/60">{read}</span>
      </span>
      <input type="range" min={0} max={1} step={0.005} value={value} onChange={(e) => on(Number(e.target.value))} className="mt-1.5 w-full accent-[#F26A21]" />
    </label>
  );
  const pose = camPose(cam);
  const sliders = (
    <div className={`grid min-w-0 gap-3 ${side ? "" : "grid-cols-2"} ${phone || side ? "w-full" : "w-[19rem]"}`}>
      {slider(t("Kamerawagen", "Dolly"), cam.dolly, (v) => setCam({ dolly: v }), `${f1.format(pose.dollyZ - STAGE.front)} m`)}
      {slider(t("Kran", "Crane"), cam.crane, (v) => setCam({ crane: v }), `${f1.format(pose.eye[1])} m`)}
    </div>
  );
  const go = (
    <div className="flex shrink-0 items-end gap-1.5">
      {film.actors.length > 0 && (
        <button type="button" onClick={action} className={`h-11 px-3.5 ${DSEG(false)}`}>
          {t("Und bitte!", "Action!")}
        </button>
      )}
      <button type="button" onClick={record} disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-[2px] border border-[#d8412c] bg-[#c4321f] px-4 text-[0.86rem] font-bold text-white hover:bg-[#a92817] disabled:opacity-60">
        <span aria-hidden="true" className="h-2.5 w-2.5 bg-white" />
        {busy ? t("Aufnahme …", "Recording …") : t("Aufnahme", "Record")}
      </button>
    </div>
  );
  const strip = takes.length > 0 && <TakeStrip t={t} takes={takes} dark onView={setView} />;
  const shotNow = info ? t(SHOT_NOW[info.shot].de, SHOT_NOW[info.shot].en) : "";

  const black = "absolute bg-[#0f0c0b]";
  return (
    <div ref={rootRef} data-sr-hud className="pointer-events-none absolute inset-0 z-[40] select-none text-white" role="region" aria-label={t("Sucher der A-Kamera", "A-camera viewfinder")}>
      {/* Schwarzer Rand um das Bild (nimmt Klicks ab), das Bild selbst lässt Ziehen zur Engine durch */}
      <div className={`${black} pointer-events-auto inset-x-0 top-0`} style={{ height: fr.y }} />
      <div className={`${black} pointer-events-auto inset-x-0 bottom-0`} style={{ top: fr.y + fr.h }} />
      <div className={`${black} pointer-events-auto left-0`} style={{ top: fr.y, height: fr.h, width: fr.x }} />
      <div className={`${black} pointer-events-auto right-0`} style={{ top: fr.y, height: fr.h, left: fr.x + fr.w }} />

      {/* Bildfeld: Linien und Einblendungen wie auf dem Kameramonitor */}
      <div className="absolute border border-white/35" style={{ left: fr.x, top: fr.y, width: fr.w, height: fr.h }}>
        {[1, 2].map((k) => (
          <span key={`v${k}`} className="absolute inset-y-0 w-px bg-white/16" style={{ left: `${(k * 100) / 3}%` }} />
        ))}
        {[1, 2].map((k) => (
          <span key={`h${k}`} className="absolute inset-x-0 h-px bg-white/16" style={{ top: `${(k * 100) / 3}%` }} />
        ))}
        <span className="absolute left-1/2 top-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-white/55" />
        <span className="absolute left-1/2 top-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 bg-white/55" />
        <span className="absolute left-2 top-2 bg-black/55 px-1.5 py-0.5 font-mono text-[0.7rem] tabular-nums">A · {cam.lens} mm</span>
        <span className={`absolute right-2 top-2 px-1.5 py-0.5 font-mono text-[0.7rem] tabular-nums ${slate !== null ? "bg-[#c4321f]" : "bg-black/55"}`}>
          {slate !== null ? `TAKE ${slate} ✓` : `${t("SZ", "SC")} 1 · TK ${next}`}
        </span>
        {info && (
          <>
            <span className="absolute bottom-2 left-2 bg-black/55 px-1.5 py-0.5 font-mono text-[0.7rem] uppercase tracking-[0.06em]">{shotNow}</span>
            <span className="absolute bottom-2 right-2 bg-black/55 px-1.5 py-0.5 font-mono text-[0.7rem] tabular-nums">
              {f1.format(info.dist)} m · {t("Höhe", "Height")} {f1.format(info.height)} m
            </span>
          </>
        )}
        {view && (
          <div className="pointer-events-auto absolute inset-0 bg-[#0f0c0b]">
            <Image src={view.url} alt={`Take ${view.n}`} fill unoptimized className="object-contain" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-2 bg-[#0f0c0b]/80 p-2">
              <span className="mr-auto font-mono text-[0.74rem] text-white/75">TAKE {view.n}</span>
              <a href={view.url} download={`lenguini-film-studios-${view.set}-take-${view.n}.jpg`} className={`${BTN_GO} h-9`}>
                {t("Bild speichern", "Save picture")}
              </a>
              <button type="button" onClick={() => setView(null)} className={`h-9 px-3 ${DSEG(false)}`}>
                {t("Zurück zum Sucher", "Back to the viewfinder")}
              </button>
            </div>
          </div>
        )}
      </div>

      {side ? (
        <>
          <div className="pointer-events-auto absolute left-0 top-0 flex flex-col gap-3 overflow-y-auto p-3" style={{ width: fr.x, bottom: 0 }}>
            {setSelect}
            {lenses}
            <div className="[&_.grid]:grid-cols-1">{shots}</div>
            {fit && <FitNote t={t} fit={fit} className="text-[0.76rem] leading-snug text-[#F6A160]" />}
          </div>
          <div className="pointer-events-auto absolute right-0 top-0 flex flex-col items-stretch gap-3 overflow-y-auto p-3" style={{ width: vp.w - fr.x - fr.w, bottom: 0 }}>
            <div className="flex justify-end">{close}</div>
            {sliders}
            {go}
            {strip}
          </div>
        </>
      ) : (
        <>
          <div className="pointer-events-auto absolute inset-x-0 top-0 flex flex-wrap items-start gap-x-4 gap-y-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] phone:px-2.5" style={{ maxHeight: fr.y }}>
            {setSelect}
            {!phone && <p className="min-w-0 flex-1 self-center text-center text-[0.76rem] text-white/50">{hint}</p>}
            <div className="ml-auto">{close}</div>
            {phone && (
              <>
                <p className="w-full text-[0.72rem] text-white/50">{hint}</p>
                <div className="w-full">{strip}</div>
              </>
            )}
            {!phone && strip && <div className="w-full [&_ul]:justify-end">{strip}</div>}
          </div>
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex flex-wrap items-end gap-x-5 gap-y-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] phone:px-2.5" style={{ top: fr.y + fr.h + 10 }}>
            {lenses}
            {shots}
            {sliders}
            <div className={phone ? "w-full [&>div]:justify-end" : "ml-auto"}>{go}</div>
            {fit && <FitNote t={t} fit={fit} className="w-full text-[0.78rem] leading-snug text-[#F6A160]" />}
          </div>
        </>
      )}
    </div>
  );
}
