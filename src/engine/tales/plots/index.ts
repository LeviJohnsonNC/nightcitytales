/** Every plot there is. Whoever plays this game should not read them. */
import type { Plot } from "../tale";
import { CHROME } from "./chrome";
import { NIGHTS } from "./nights";
import { PARCEL } from "./parcel";
import { GIG } from "./gig";
import { PIT } from "./pit";
import { TENANTS } from "./tenants";

export const PLOTS: readonly Plot[] = [NIGHTS, PARCEL, TENANTS, CHROME, GIG, PIT];
