/** Save what happened in the same unit as the state the player resumes
 * with. A saved report can then be told again without redoing the fight. */
import { woundStateFor, type fightBalance } from "@/engine";
import {
  appendCampaignEvent,
  updateCampaignVitals,
  type CampaignEventInsert,
  type Json,
} from "@/lib/backend";
import type { LifeBundle } from "../lifeBundleOps";
import { dayBegan } from "../lifeApplyOps";
import { commitJobAction } from "../jobAction";

export async function recordFightReturn(
  bundle: LifeBundle,
  {
    source,
    resolution,
    move,
    actions,
    balance,
    hp,
    clock,
    to,
  }: {
    source: string;
    resolution: CampaignEventInsert;
    move?: CampaignEventInsert | undefined;
    actions: CampaignEventInsert[];
    balance: ReturnType<typeof fightBalance>;
    hp: number;
    clock: LifeBundle["clock"];
    to: string | undefined;
  },
) {
  const { campaign, vitals } = bundle;
  const { adjustment, spent, earned } = balance;
  const recovered =
    hp !== vitals.hp_current
      ? {
          hp_current: hp,
          wound_state: woundStateFor(hp, vitals.hp_max, vitals.seriously_wounded_threshold),
          mortal_save_failures: 0,
        }
      : undefined;
  if (bundle.job || bundle.story) {
    const after = { ...clock, place: to ?? campaign.location_key };
    return !!(await commitJobAction(bundle, {
      kind: "fight",
      source,
      resolution: {
        ...resolution,
        data: {
          ...(resolution.data as object),
          ...((spent || earned) && { fightCash: { spent, earned } }),
        } as Json,
      },
      ...(move && { move }),
      actions,
      adjustment,
      expected_hp: vitals.hp_current,
      ...(recovered && { recovered }),
      after,
      ...(clock.day > bundle.clock.day && { morning: dayBegan(bundle, clock.day) }),
    }));
  }
  // Ordinary Life has no mission lock. Keep its existing receipt order.
  if (recovered) await updateCampaignVitals(campaign.id, recovered);
  await appendCampaignEvent(resolution);
  if (adjustment) await updateCampaignVitals(campaign.id, { eurobucks: balance.after });
  for (const row of actions) await appendCampaignEvent(row);
  return true;
}
