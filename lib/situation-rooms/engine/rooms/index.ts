import type { RoomBuilder } from "../ctx";
import type { RoomId } from "../../rooms";
import { buildBusiness } from "./business";
import { buildJob } from "./job";
import { buildFrieden } from "./frieden";
import { buildZukunft } from "./zukunft";
import { buildBestseller } from "./bestseller";
import { buildStudio } from "./studio";

export const BUILDERS: Record<RoomId, RoomBuilder> = {
  job: buildJob,
  frieden: buildFrieden,
  zukunft: buildZukunft,
  bestseller: buildBestseller,
  studio: buildStudio,
  business: buildBusiness,
};
