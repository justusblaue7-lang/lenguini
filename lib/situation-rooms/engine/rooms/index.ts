import type { RoomBuilder } from "../ctx";
import type { RoomId } from "../../rooms";
import { buildBusiness } from "./business";
import { buildJob } from "./job";
import { buildFrieden } from "./frieden";
import { buildZukunft } from "./zukunft";
import { buildBestseller } from "./bestseller";

export const BUILDERS: Record<RoomId, RoomBuilder> = {
  business: buildBusiness,
  job: buildJob,
  frieden: buildFrieden,
  zukunft: buildZukunft,
  bestseller: buildBestseller,
};
