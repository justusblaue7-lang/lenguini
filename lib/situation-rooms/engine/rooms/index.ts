import type { RoomBuilder } from "../ctx";
import type { RoomId } from "../../rooms";
import { buildBusiness } from "./business";
import { buildJob } from "./job";
import { buildFrieden } from "./frieden";
import { buildZukunft } from "./zukunft";
import { buildBestseller } from "./bestseller";
import { buildStudio } from "./studio";
import { buildOffice } from "./office";
import { buildFactory } from "./factory";
import { buildKlinik } from "./klinik";

export const BUILDERS: Record<RoomId, RoomBuilder> & Record<string, RoomBuilder> = {
  job: buildJob,
  frieden: buildFrieden,
  zukunft: buildZukunft,
  bestseller: buildBestseller,
  studio: buildStudio,
  business: buildBusiness,
  office: buildOffice,
  factory: buildFactory,
  klinik: buildKlinik,
};

/**
 * Zusatzräume nur zum Aufnehmen (z. B. Lenguinis Küche für Neurolini): werden vom Werkzeug
 * registriert und sind nie Teil der Raumwahl oder des Bundles der Seite.
 */
export function registerRoom(id: string, builder: RoomBuilder) {
  BUILDERS[id] = builder;
}
