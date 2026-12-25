import type { RoomTask } from "./rooms";
import type { TargetLang } from "./vocab";

/**
 * Operatoren nach KMK mit Anforderungsbereich (AFB 1–3) – nach ihnen ist der Aufgabenpool der Räume
 * („Projekte“) geordnet, im Raum wie im Werkzeug der Lehrkräfte. Reihenfolge wie in der Textetabelle
 * (Situation-Rooms-Texte-bearbeiten.xlsx, Blätter „A Pool“ … „F Pool“). Jede Aufgabe in rooms.ts
 * nennt ihren Operator (`operator`).
 */
export const OPERATOREN = {
  nennen: { afb: 1, de: "nennen", en: "name", es: "nombrar", fr: "nommer" },
  wiedergeben: { afb: 1, de: "wiedergeben", en: "restate", es: "reproducir", fr: "restituer" },
  zusammenfassen: { afb: 1, de: "zusammenfassen", en: "summarise", es: "resumir", fr: "résumer" },
  beschreiben: { afb: 1, de: "beschreiben", en: "describe", es: "describir", fr: "décrire" },
  darstellen: { afb: 1, de: "darstellen", en: "present", es: "presentar", fr: "présenter" },
  analysieren: { afb: 2, de: "analysieren", en: "analyse", es: "analizar", fr: "analyser" },
  erklaeren: { afb: 2, de: "erklären", en: "explain", es: "explicar", fr: "expliquer" },
  vergleichen: { afb: 2, de: "vergleichen", en: "compare", es: "comparar", fr: "comparer" },
  untersuchen: { afb: 2, de: "untersuchen", en: "examine", es: "examinar", fr: "examiner" },
  einordnen: { afb: 2, de: "einordnen", en: "classify", es: "clasificar", fr: "classer" },
  begruenden: { afb: 2, de: "begründen", en: "justify", es: "justificar", fr: "justifier" },
  beurteilen: { afb: 3, de: "beurteilen", en: "assess", es: "valorar", fr: "juger" },
  bewerten: { afb: 3, de: "bewerten", en: "evaluate", es: "evaluar", fr: "évaluer" },
  stellungNehmen: { afb: 3, de: "(kritisch) Stellung nehmen", en: "take a (critical) stance", es: "posicionarse (de forma crítica)", fr: "prendre position (de façon critique)" },
  eroertern: { afb: 3, de: "erörtern", en: "weigh up", es: "sopesar", fr: "peser le pour et le contre" },
  diskutieren: { afb: 3, de: "diskutieren", en: "discuss", es: "debatir", fr: "débattre" },
  entwerfen: { afb: 3, de: "entwerfen", en: "draft", es: "esbozar", fr: "concevoir" },
  entwickeln: { afb: 3, de: "entwickeln", en: "develop", es: "desarrollar", fr: "développer" },
  gestalten: { afb: 3, de: "gestalten", en: "create", es: "crear", fr: "créer" },
  pruefen: { afb: 3, de: "prüfen", en: "check", es: "comprobar", fr: "vérifier" },
  interpretieren: { afb: 3, de: "interpretieren", en: "interpret", es: "interpretar", fr: "interpréter" },
  deuten: { afb: 3, de: "deuten", en: "make sense of", es: "descifrar", fr: "décrypter" },
  verallgemeinern: { afb: 3, de: "verallgemeinern", en: "generalise", es: "generalizar", fr: "généraliser" },
  beweisen: { afb: 3, de: "beweisen", en: "prove", es: "demostrar", fr: "démontrer" },
  widerlegen: { afb: 3, de: "widerlegen", en: "refute", es: "refutar", fr: "réfuter" },
  reflektieren: { afb: 3, de: "reflektieren", en: "reflect", es: "reflexionar", fr: "réfléchir" },
  problemloesen: { afb: 3, de: "adaptives Problemlösen", en: "adaptive problem-solving", es: "resolución adaptativa de problemas", fr: "résolution adaptative de problèmes" },
} as const satisfies Record<string, { afb: 1 | 2 | 3 } & Record<TargetLang, string>>;

export type OperatorId = keyof typeof OPERATOREN;
export type Operator = (typeof OPERATOREN)[OperatorId];
export const OPERATOR_IDS = Object.keys(OPERATOREN) as OperatorId[];

export const istOperator = (v: unknown): v is OperatorId => typeof v === "string" && Object.hasOwn(OPERATOREN, v);

/** Die drei Anforderungsbereiche – Überschriften im Pool (DE/EN; ES/FR in room-i18n) */
export const AFB_NAME: Record<1 | 2 | 3, { de: string; en: string }> = {
  1: { de: "AFB 1 · Reproduktion", en: "Level 1 · Reproduction" },
  2: { de: "AFB 2 · Reorganisation und Transfer", en: "Level 2 · Reorganisation and transfer" },
  3: { de: "AFB 3 · Reflexion und Problemlösung", en: "Level 3 · Reflection and problem-solving" },
};

/** Operator einer Aufgabe (Aufgaben einer Lehrkraft können ohne sein) */
export function operatorVon(task: Pick<RoomTask, "operator">): Operator | null {
  return task.operator ? OPERATOREN[task.operator] : null;
}

/** Die Aufgaben eines Raums in der Reihenfolge der Operatoren (Aufgaben ohne Operator zuletzt) */
export function projekteVon(tasks: RoomTask[]): RoomTask[] {
  const rang = (x: RoomTask) => (x.operator ? OPERATOR_IDS.indexOf(x.operator) : OPERATOR_IDS.length);
  return tasks.map((x, i) => [x, i] as const).sort((a, b) => rang(a[0]) - rang(b[0]) || a[1] - b[1]).map(([x]) => x);
}

export interface PoolGruppe<T> {
  afb: 1 | 2 | 3 | null;
  operatoren: { id: OperatorId | null; aufgaben: T[] }[];
}

/** Aufgaben nach Anforderungsbereich und Operator gruppiert – nur Operatoren mit Aufgaben */
export function nachOperator<T extends Pick<RoomTask, "operator">>(tasks: T[]): PoolGruppe<T>[] {
  const out: PoolGruppe<T>[] = [];
  for (const afb of [1, 2, 3] as const) {
    const ops = OPERATOR_IDS.filter((id) => OPERATOREN[id].afb === afb)
      .map((id) => ({ id, aufgaben: tasks.filter((x) => x.operator === id) }))
      .filter((g) => g.aufgaben.length);
    if (ops.length) out.push({ afb, operatoren: ops });
  }
  const ohne = tasks.filter((x) => !x.operator);
  if (ohne.length) out.push({ afb: null, operatoren: [{ id: null, aufgaben: ohne }] });
  return out;
}
