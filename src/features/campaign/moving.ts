/**
 * Moving house, applied.
 *
 * `engine/home.ts` prices a move; this sends it through `move_house`, the one
 * transaction that takes the deposit, writes the new home onto the campaign,
 * moves the clock and the character, and leaves the `moved_house` receipt. The
 * plan is priced against the campaign as loaded, and the transaction refuses
 * it if any of that has changed since (`campaign changed`).
 */
import {
  getPlace,
  housingById,
  housingText,
  lifestyleById,
  planMove,
  readMovedHouseEventData,
  type Home,
  type MovedHouseEventData,
  type MovePlan,
  type MoveVerdict,
} from "@/engine";
import {
  getCampaign,
  moveHouse,
  updateCampaign,
  type Campaign,
  type CampaignVitals,
  type FullCharacter,
} from "@/lib/backend";
import { lifestyleRates, paidThroughDay } from "@/features/downtime/downtimeModel";
import { campaignHome } from "./home";
import { billForSale, settleHomeBill } from "./homeRoom";

export type MoveContext = {
  campaign: Campaign;
  vitals: CampaignVitals;
  character: FullCharacter;
};

/** What moving to `target` would cost this character now, or why they cannot. */
export function moveVerdict(ctx: MoveContext, target: Home): MoveVerdict {
  return planMove({
    roleId: ctx.character.character.role ?? null,
    current: campaignHome(ctx.campaign, ctx.character),
    target,
    eurobucks: ctx.vitals.eurobucks,
    clock: { day: ctx.campaign.day, minute: ctx.campaign.minute },
    paidThroughDay: paidThroughDay(ctx.campaign, lifestyleRates(ctx.character, ctx.campaign)),
  });
}

/** The line the Life log shows for a move. */
export function moveSummary(
  target: Home,
  plan: Pick<MovePlan, "moving" | "buying" | "cost" | "sold" | "perMonthAfter">,
): string {
  const lifestyle = lifestyleById(target.lifestyleId)?.name ?? target.lifestyleId;
  const monthly = `${plan.perMonthAfter}eb a month from the next bill`;
  if (!plan.moving && !plan.buying) return `Living on ${lifestyle} now: ${monthly}.`;
  const housing = housingById(target.housingId)?.name ?? target.housingId;
  const place = target.placeKey ? getPlace(target.placeKey)?.name : undefined;
  const at = place ? ` at ${place}` : "";
  const rest = `, living on ${lifestyle}.${plan.sold > 0 ? ` The old place sold for ${plan.sold}eb.` : ""}`;
  if (plan.buying)
    return `Bought the ${housing}${at} for ${plan.cost}eb${rest} No more rent: ${monthly}.`;
  const deposit = plan.cost > 0 ? ` Deposit ${plan.cost}eb.` : "";
  const article = /^[AEIOU]/.test(housing) ? "an" : "a";
  return `Moved into ${article} ${housing}${at}${rest}${deposit} ${monthly[0]!.toUpperCase()}${monthly.slice(1)}.`;
}

/** Commit a move. Throws the engine's reason when there is no plan. */
export async function commitMove(
  ctx: MoveContext,
  target: Home,
  requestId: string = crypto.randomUUID(),
): Promise<MovedHouseEventData> {
  const verdict = moveVerdict(ctx, target);
  if (!verdict.ok) throw new Error(verdict.reason);
  const { plan } = verdict;
  const current = campaignHome(ctx.campaign, ctx.character);
  // Paid for whatever is still owed on the room, and the sale of it written down first.
  const full = await getCampaign(ctx.campaign.id);
  if (!full?.vitals) throw new Error("Campaign not found.");
  await billForSale(await settleHomeBill(full), ctx.character, plan.change);
  const receipt = await moveHouse({
    campaign_id: ctx.campaign.id,
    request_id: requestId,
    summary: moveSummary(target, plan),
    expected: {
      day: ctx.campaign.day,
      minute: ctx.campaign.minute,
      eurobucks: ctx.vitals.eurobucks,
      bills_paid_through_day: ctx.campaign.bills_paid_through_day ?? 0,
    },
    move: {
      from_place: current.placeKey,
      from_housing: housingText(current),
      from_lifestyle: current.lifestyleId,
      to_place: target.placeKey,
      to_housing: housingText(target),
      to_lifestyle: target.lifestyleId,
      deposit: plan.deposit,
      rent: plan.rentAfter,
      lifestyle_cost: plan.lifestyleAfter,
      day_after: plan.clockAfter.day,
      minute_after: plan.clockAfter.minute,
    },
  });
  // The transaction puts whoever moves on their own doorstep. Signing for where they already
  // live, or eating better there, is not a trip.
  const { location_key } = ctx.campaign;
  if (!plan.moving && location_key && location_key !== target.placeKey)
    await updateCampaign(ctx.campaign.id, { location_key });
  if (plan.change > 0) {
    const after = await getCampaign(ctx.campaign.id);
    if (after) await settleHomeBill(after);
  }
  const read = readMovedHouseEventData(receipt);
  if (!read) throw new Error("The move returned a receipt nobody can read.");
  return read;
}
