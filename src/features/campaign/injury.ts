/** What a fight did to somebody for good, until a ripperdoc puts it right.
 *
 * One at a time, on the campaign, and nothing but a fight or a ripperdoc ever changes it.
 * What each one costs in a fight is the engine's (`skirmish.json`, `injury`). */
import type { CampaignFlag, Json } from "@/lib/backend";
import { setCampaignFlag } from "@/lib/backend";
import { SKIRMISH, type Injury } from "@/engine/skirmish";

export const INJURY_FLAG = "lasting_injury";
export type LastingInjury = { part: Injury; day: number };

const PARTS: readonly Injury[] = ["arm", "leg", "eye"];

export function readInjury(
  flags: readonly Pick<CampaignFlag, "flag" | "value">[],
): LastingInjury | null {
  const value = flags.find((f) => f.flag === INJURY_FLAG)?.value as Partial<LastingInjury> | null;
  const part = PARTS.find((p) => p === value?.part);
  return part ? { part, day: typeof value?.day === "number" ? value.day : 0 } : null;
}
/** Safe to ask for twice: it is a fact, not a cost. */
export async function setInjury(campaignId: string, injury: LastingInjury | null): Promise<void> {
  await setCampaignFlag(campaignId, INJURY_FLAG, (injury ?? false) as unknown as Json);
}
export const injuryName = ({ part }: Pick<LastingInjury, "part">): string =>
  SKIRMISH.injury[part].name;
