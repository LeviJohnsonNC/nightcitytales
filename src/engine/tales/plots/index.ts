/** Every plot there is. Whoever plays this game should not read them. */
import type { Plot } from "../tale";
import { CHROME } from "./chrome";
import { COFFIN } from "./coffin";
import { GIG } from "./gig";
import { IRON } from "./iron";
import { NIGHTS } from "./nights";
import { PARCEL } from "./parcel";
import { PARTY } from "./party";
import { PIT } from "./pit";
import { SICKNESS } from "./sickness";
import { TAPE } from "./tape";
import { TENANTS } from "./tenants";
import { WITNESS } from "./witness";

export const PLOTS: readonly Plot[] = [
  NIGHTS,
  PARCEL,
  TENANTS,
  CHROME,
  GIG,
  PIT,
  TAPE,
  SICKNESS,
  WITNESS,
  IRON,
  COFFIN,
  PARTY,
];
