/** Commit an accepted local offer or a money roll. No free-form amount crosses
 * the GM boundary. A request can be replayed safely after a lost response. */
import {
  SHIFT_SEARCH,
  endsAt,
  favourWait,
  formatDuration,
  getSkill,
  gmStakesEventData,
  incomeEventData,
  interactionData,
  incomeForRoll,
  placeKeyOf,
  pricePitch,
  readLifeIncome,
  quoteFor,
  shiftNear,
  terms,
  turnProvenanceDataIfAny,
  unavailable,
  type GmStakes,
  type LifeIncome,
  type WorkPitch,
} from "@/engine";
import {
  appendCampaignEvent,
  applyLifeIncome,
  type CampaignEventInsert,
  type Json,
  type LifeIncomeSave,
} from "@/lib/backend";
import { travelTo } from "@/features/atlas/travel";
import { upAndAbout } from "@/features/campaign/friendState";
import { keyOf } from "@/features/campaign/people";
import { notePlaceVisit } from "@/features/campaign/placeState";
import type { GmAnswer } from "./gm/schema";
import { loadLife, type LifeBundle } from "./lifeBundleOps";
import { dayBegan } from "./lifeApplyOps";
import { localLead, workHere, type LocalCommand } from "./localWork";

function expected(bundle: LifeBundle, income: LifeIncome): LifeIncomeSave {
  const { campaign, vitals } = bundle;
  return {
    campaign_id: campaign.id,
    phase: campaign.phase,
    location: campaign.location_key,
    expected_cash: vitals.eurobucks,
    income,
  };
}

function paid(
  bundle: LifeBundle,
  income: LifeIncome,
  change: number,
  summary: string,
  promptId?: string,
): LifeIncomeSave {
  const end = endsAt(income);
  return {
    ...expected(bundle, income),
    receipt: {
      campaign_id: bundle.campaign.id,
      type: "life_action",
      summary,
      data: {
        ...incomeEventData(income, change),
        ...(promptId && { prompt_event_id: promptId }),
      } as unknown as Json,
    },
    ...(end.day > income.day && { brief: dayBegan(bundle, end.day).data! }),
  };
}

function passage(
  bundle: LifeBundle,
  requestId: string,
  summary: string,
  gm?: GmAnswer,
): CampaignEventInsert {
  const at = bundle.campaign.location_key;
  return {
    campaign_id: bundle.campaign.id,
    type: "life_narration",
    summary,
    data: {
      ...interactionData({
        requestId,
        at,
        day: bundle.clock.day,
        minute: bundle.clock.minute,
        phase: bundle.phase,
      }),
      situationKey: bundle.current?.key ?? null,
      title: "Local work",
      actions: [],
      walkOns: [],
      ...turnProvenanceDataIfAny(gm?.provenance),
    } as unknown as Json,
  };
}

export async function takeLocalTurn(
  bundle: LifeBundle,
  requestId: string,
  command: LocalCommand | WorkPitch,
  gm?: GmAnswer,
  quietWire = false,
): Promise<void> {
  let here = workHere(bundle);
  if (!here) return;
  const say = async (line: string) => {
    await appendCampaignEvent(passage(bundle, requestId, line, gm));
  };
  const kind = "kind" in command ? command.kind : command.payer;
  const named = "at" in command ? command.at : undefined;
  if (kind === "ask") {
    const need = localLead(here, quietWire && bundle.vitals.eurobucks === 0);
    const prefix = quietWire ? "No word from a fixer. " : "";
    return say(
      prefix +
        (need
          ? terms(need) + (need.source === "shift" ? "" : " How do you want to do it?")
          : "No local work is paying here right now. Try again tomorrow."),
    );
  }
  if (kind === "shift" || kind === "search") {
    let shift = shiftNear(here, named);
    if (!shift) {
      const next = shiftNear(here);
      return say(
        "That shift isn’t open." +
          (next && !unavailable(here.today, next) ? " " + terms(next) : ""),
      );
    }
    const refused = unavailable(here.today, shift);
    if (refused) return say(refused);
    if (placeKeyOf(here.from) !== shift.at) {
      if (!named) return say(terms(shift) + " Tell me if you want to walk over.");
      // Travel has its own receipt. A retry after the walk must not rewind
      // the clock using the original tab's stale departure time.
      const live = await loadLife(bundle.campaign.id);
      if (
        live.events.some(
          (e) => e.type === "life_action" && readLifeIncome(e.data)?.requestId === requestId,
        )
      )
        return;
      if (
        live.campaign.location_key !== bundle.campaign.location_key ||
        live.clock.day !== bundle.clock.day ||
        live.clock.minute !== bundle.clock.minute ||
        live.campaign.phase !== bundle.campaign.phase ||
        live.vitals.eurobucks !== bundle.vitals.eurobucks
      ) {
        if (placeKeyOf(live.campaign.location_key) === shift.at)
          return takeLocalTurn(live, requestId, { kind, at: shift.at });
        throw new Error("Things changed before you left. Reload to check the shift.");
      }
      const moved = await travelTo({
        campaign: bundle.campaign,
        clock: bundle.clock,
        requestId,
        to: shift.at,
        mode: "foot",
      });
      await notePlaceVisit({
        campaignId: bundle.campaign.id,
        placeKey: shift.at,
        day: moved.clock.day,
        known: bundle.places,
      });
      if (moved.clock.day > bundle.clock.day)
        await appendCampaignEvent(dayBegan(bundle, moved.clock.day));
      bundle = await loadLife(bundle.campaign.id);
      here = workHere(bundle);
      const reached = here && shiftNear(here, shift.at);
      if (!here || !reached || placeKeyOf(here.from) !== shift.at)
        return say("The shift lead isn’t taking anyone now.");
      shift = reached;
      const closed = unavailable(here.today, shift);
      if (closed) return say(closed);
    }
    const quote = quoteFor(shift, here.clock, requestId);
    const search = kind === "search";
    const income: LifeIncome = search
      ? {
          ...quote,
          key: "search:" + requestId,
          source: "search",
          minutes: SHIFT_SEARCH.minutes,
          fee: 0,
        }
      : quote;
    const summary = search
      ? "Asked the shift lead about work at " + shift.name
      : "Earned " + income.fee + "eb for " + formatDuration(income.minutes) + " at " + shift.name;
    const line = search
      ? terms(shift) + " You can take the shift or walk away."
      : "You " +
        shift.task +
        " at " +
        shift.name +
        ". At handover the shift lead counts out " +
        income.fee +
        "eb. It’s yours.";
    await applyLifeIncome({
      ...paid(bundle, income, income.fee, summary),
      scene: passage(bundle, requestId, line, gm),
    });
    return;
  }
  if (!("payer" in command)) return;
  const decision = pricePitch(here, command, {
    kit: bundle.inventory
      .filter((i) => i.quantity > 0 && i.condition !== "broken")
      .map((i) => i.item_id),
    friends: upAndAbout(bundle.npcs, bundle.clock.day)
      .filter((n) => {
        if (n.disposition <= 0 || n.status === "dead") return false;
        const relationship = bundle.closer.find((f) => f.key === keyOf(n));
        return (
          !relationship ||
          (!relationship.cold &&
            !relationship.inTrouble &&
            !favourWait(relationship.lastCame, bundle.clock.day))
        );
      })
      .map(keyOf),
  });
  if ("refused" in decision) return say(decision.refused);
  const { need, skill, dv } = decision;
  const income = quoteFor(need, here.clock, requestId);
  const skillName = getSkill(skill).name;
  const duration = formatDuration(income.minutes);
  const intent =
    (gm?.after || need.task) + " · " + income.fee + "eb on success · " + duration + " either way";
  const stakes: GmStakes = {
    income,
    cash: "none",
    bet: 0,
    item: "",
    win: "They get what you offered. They pay you " + income.fee + "eb.",
    lose: "The " + duration + " are gone. No pay. They make other arrangements today.",
  };
  // Don't let an invented amount in the prose overwrite the real terms.
  const opening =
    gm && !/\d[\d,]*\s*(?:eb|eddies|eurobucks)|€\$/i.test(gm.scene) ? gm.scene : need.task + ".";
  const line =
    opening +
    "\n\n" +
    income.fee +
    "eb if you pull it off. Win or lose, it takes " +
    duration +
    " and this is your one shot today." +
    (command.needs === "borrow" ? " You give the borrowed kit back when you’re done." : "");
  await applyLifeIncome({
    ...expected(bundle, income),
    scene: passage(bundle, requestId, line, gm),
    prompt: {
      campaign_id: bundle.campaign.id,
      type: "check_prompt",
      summary: skillName + " check — DV " + dv,
      data: {
        skillId: skill,
        skillName,
        dv,
        intent,
        ...gmStakesEventData(stakes),
      } as unknown as Json,
    },
  });
}

/** null is an ordinary check, false means the saved result won the race. */
export async function saveIncomeRoll(
  bundle: LifeBundle,
  stakes: GmStakes | null,
  event: CampaignEventInsert,
  promptId: string,
  won: boolean,
): Promise<LifeIncome | false | null> {
  const here = workHere(bundle);
  if (!here && stakes?.income)
    throw new Error("Can’t settle this paid roll right now. Reload before rolling.");
  if (!here || !stakes || (!stakes.income && !stakes.bet && stakes.cash === "none")) return null;
  const { income, change } = incomeForRoll({
    stakes,
    won,
    promptId,
    clock: bundle.clock,
    at: here.from,
    today: here.today,
    cash: bundle.vitals.eurobucks,
    rng: Math.random,
  });
  const summary =
    income.source === "bet"
      ? (won ? "Won" : "Lost") + " a " + income.fee + "eb bet"
      : income.source === "find"
        ? "Came away with " + change + "eb"
        : (won ? "Earned " + change + "eb" : "No pay. Today’s opening is gone") +
          " · " +
          formatDuration(income.minutes);
  const saved = await applyLifeIncome({
    ...paid(bundle, income, change, summary, promptId),
    check: { ...event, expected_luck: bundle.vitals.luck_current },
  });
  return saved && income;
}
