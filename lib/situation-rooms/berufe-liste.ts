/** Alle Berufe des Berufskompasses, nach Nummer. */

import type { Beruf } from "./berufe";
import { BERUFE_1 } from "./berufe-1";
import { BERUFE_2 } from "./berufe-2";
import { BERUFE_3 } from "./berufe-3";
import { BERUFE_4 } from "./berufe-4";
import { BERUFE_5 } from "./berufe-5";

export const BERUFE: readonly Beruf[] = [...BERUFE_1, ...BERUFE_2, ...BERUFE_3, ...BERUFE_4, ...BERUFE_5];

const BY_ID = new Map(BERUFE.map((b) => [b.id, b]));
export const berufById = (id: string | null | undefined): Beruf | null => (id ? (BY_ID.get(id) ?? null) : null);
