/** The three places there are to have a fight in. */
import { clubFloor } from "./clubFloor";
import type { SkirmishFloor } from "./floorPlan";
import type { FloorId } from "./rules";
import { towerFloor } from "./towerFloor";
import { yardFloor } from "./yardFloor";

export type { SkirmishFloor } from "./floorPlan";
export const FLOORS: Record<FloorId, () => SkirmishFloor> = {
  club: clubFloor,
  tower: towerFloor,
  yard: yardFloor,
};
