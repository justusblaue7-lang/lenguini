import type { RoomId, RoomTask } from "./rooms";
import type { TargetLang } from "./vocab";

/**
 * Operatoren nach KMK mit Anforderungsbereich (AFB 1–3) – nach ihnen ist der Aufgabenpool der Räume
 * („Projekte“) geordnet. Neue Aufgabe im Pool: in rooms.ts eintragen und hier dem Operator zuordnen.
 * Zuordnung wie in der Textetabelle (Situation-Rooms-Texte-bearbeiten.xlsx, Spalte „Schon vorhanden“).
 */
export const OPERATOREN = {
  nennen: { afb: 1, de: "nennen", en: "name", es: "nombrar", fr: "nommer" },
  beschreiben: { afb: 1, de: "beschreiben", en: "describe", es: "describir", fr: "décrire" },
  darstellen: { afb: 1, de: "darstellen", en: "present", es: "presentar", fr: "présenter" },
  analysieren: { afb: 2, de: "analysieren", en: "analyse", es: "analizar", fr: "analyser" },
  vergleichen: { afb: 2, de: "vergleichen", en: "compare", es: "comparar", fr: "comparer" },
  stellungNehmen: { afb: 3, de: "Stellung nehmen", en: "take a position", es: "tomar postura", fr: "prendre position" },
  diskutieren: { afb: 3, de: "diskutieren", en: "discuss", es: "debatir", fr: "débattre" },
  entwerfen: { afb: 3, de: "entwerfen", en: "draft", es: "esbozar", fr: "concevoir" },
  entwickeln: { afb: 3, de: "entwickeln", en: "develop", es: "desarrollar", fr: "développer" },
  gestalten: { afb: 3, de: "gestalten", en: "create", es: "crear", fr: "créer" },
  problemloesen: { afb: 3, de: "adaptives Problemlösen", en: "adaptive problem-solving", es: "resolución adaptativa de problemas", fr: "résolution adaptative de problèmes" },
} as const satisfies Record<string, { afb: 1 | 2 | 3 } & Record<TargetLang, string>>;

export type OperatorId = keyof typeof OPERATOREN;

const ZUORDNUNG: Record<RoomId, Record<string, OperatorId>> = {
  job: { kompass: "beschreiben", anzeigen: "vergleichen", geschichte: "gestalten", interview: "problemloesen" },
  frieden: { interessen: "analysieren", perspektive: "stellungNehmen", runde: "diskutieren", klausel: "entwerfen" },
  zukunft: { muster: "nennen", tag2050: "beschreiben", erfindung: "entwickeln", stadt: "problemloesen" },
  bestseller: { ersterSatz: "darstellen", spuren: "entwickeln", sinne: "gestalten", wendung: "problemloesen" },
  studio: { logline: "nennen", figur: "beschreiben", drehplan: "entwerfen", klappe: "gestalten" },
  business: { ideen: "analysieren", iterieren: "entwerfen", befragen: "entwickeln", pitchen: "problemloesen" },
};

/** Operator einer Aufgabe aus dem Pool (Aufgaben von Lehrkräften haben keinen) */
export function operatorVon(room: RoomId, taskId: string) {
  const id = ZUORDNUNG[room][taskId];
  return id ? OPERATOREN[id] : null;
}

/** Die Aufgaben eines Raums in der Reihenfolge der Anforderungsbereiche */
export function projekteVon(room: RoomId, tasks: RoomTask[]): RoomTask[] {
  const afb = (x: RoomTask) => operatorVon(room, x.id)?.afb ?? 4;
  return [...tasks].sort((a, b) => afb(a) - afb(b));
}
