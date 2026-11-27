import type { RoomBuilder } from "../ctx";
import type { RoomId } from "../../rooms";
import { buildVerhandlung } from "./verhandlung";
import { buildProdukt } from "./produkt";
import { buildKanal } from "./kanal";
import { buildSerie } from "./serie";
import { buildJob } from "./job";
import { buildFrieden } from "./frieden";

export const BUILDERS: Record<RoomId, RoomBuilder> = {
  verhandlung: buildVerhandlung,
  produkt: buildProdukt,
  kanal: buildKanal,
  serie: buildSerie,
  job: buildJob,
  frieden: buildFrieden,
};
