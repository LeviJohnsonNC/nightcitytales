/**
 * The one GM in ordinary Life, at the places written for it.
 *
 * The player types in Life's own box and there is no mode to enter. The GM reads
 * it whole and answers with a scene, or says it is a job for the game's own hands
 * (travel, shops, rent) and ordinary Life takes the same words instead. When
 * something is at stake it says what winning and losing mean, the player rolls on
 * Life's own card, and a second answer writes what came of it.
 *
 * The engine owns every number here: prices, what a haul is worth, how long it
 * took, who is good at resisting. What the GM makes up about people is saved with
 * the scene and read back off the ledger (tonight.ts). No React in here.
 */
import {
  advanceClock,
  betCovered,
  cashFoundEventData,
  clampActionMinutes,
  clampDisposition,
  DEFAULT_START,
  formatLifeClock,
  getPlace,
  getSkill,
  gmNotesEventData,
  gmStakesEventData,
  judgeAction,
  noticedWhenItFails,
  readGmStakes,
  resolvePosition,
  rollHaul,
  turnProvenanceDataIfAny,
} from "@/engine";
import { hasEveningVenue } from "@/engine/hasEveningVenue";
import {
  appendCampaignEvent,
  listCampaignEvents,
  setNpcDisposition,
  updateCampaignVitals,
  type Json,
} from "@/lib/backend";
import { listSceneItems } from "@/lib/backend/chatInventory";
import { appearsAsProp, markDealtWith } from "@/features/campaign/castSeeding";
import { applyChatInventory, receiveItem } from "@/features/campaign/chatInventory";
import { PACKET_BUDGET, withinBudget } from "@/features/narration/packetBudget";
import { buildCapabilitySnapshot } from "@/features/play/capabilityModel";
import { kindOf, nameFor } from "@/features/play/carriedKit";
import { dvBandName, type CheckRoll, type PendingCheck } from "@/features/play/checkPrompt";
import { actorFor } from "@/features/play/playModel";
import { currentAgentCall } from "../lifeAgentCall";
import { cityNotices, moveClock } from "../lifeApplyOps";
import { onLiveState, type LifeBundle, type TurnOptions } from "../lifeBundleOps";
import { castHere } from "../lifeContextOps";
import { lifePeople } from "../lifeModel";
import { gmLifeTurnFn } from "./gmTurn.server";
import type { GmAnswer, GmAsk } from "./schema";
import { aroundCheck, feelings, foundOn, remembered, tonightFrom, whereabouts } from "./tonight";

/** VITE_LIFE_ONE_GM=0 and a rebuild puts evenings and their button back. */
export const ONE_GM_ON = import.meta.env["VITE_LIFE_ONE_GM"] !== "0";

/** Whether this is somewhere the GM has people, rooms and prices for. */
export function gmPlace(bundle: Pick<LifeBundle, "campaign" | "phase" | "hook">): string | null {
  const here = bundle.campaign.location_key ?? DEFAULT_START;
  return ONE_GM_ON && hasEveningVenue(here) && bundle.phase === "life" && !bundle.hook
    ? here
    : null;
}

/** Whether what they just typed goes to the GM. Everything else is ordinary Life's. */
export function gmTakes(bundle: LifeBundle, input: string, turn: TurnOptions): boolean {
  if (!gmPlace(bundle) || turn.options || turn.fixedResult || currentAgentCall(bundle.events))
    return false;
  // Finishing what they said once they have got here, or something new they typed.
  return turn.continuation ? !!turn.said?.trim() : !turn.resolved && !!input.trim();
}

type Asking = Pick<GmAsk, "player" | "arrived" | "paid" | "sofar" | "rolled">;

/** What the campaign knows, for the GM. Facts and names only: no secrets reach here. */
async function askFor(
  bundle: LifeBundle,
  here: string,
  asking: Asking,
  before: Parameters<typeof tonightFrom>[0] = bundle.events,
): Promise<GmAsk> {
  const { character, vitals, events, clock } = bundle;
  const contacts = withinBudget(lifePeople(bundle.npcs, clock.day), PACKET_BUDGET.people);
  const inTheRoom = castHere(bundle)?.key;
  const actor = actorFor(character, {
    vitals,
    inventory: bundle.inventory,
    districtKey: resolvePosition(here)?.districtKey ?? null,
  });
  const appears = appearsAsProp(character);
  const lying = await listSceneItems(bundle.campaign.id, here);
  return {
    location: here,
    you: {
      name: character.character.handle ?? character.character.name,
      role: character.character.role,
      ...("appearsAs" in appears && { readsAs: appears.appearsAs }),
      ...(vitals.hp_current < vitals.hp_max && {
        hurt: `${vitals.hp_current} of ${vitals.hp_max} HP`,
      }),
      cash: vitals.eurobucks,
      skills: Object.fromEntries(actor.skills.map((s) => [s.skillId, s.level])),
      carrying: withinBudget(
        bundle.inventory
          .filter((row) => row.quantity > 0 && row.kind !== "cyberware")
          .map(
            (row) =>
              nameFor(kindOf(row), row.item_id) + (row.quantity > 1 ? ` (${row.quantity})` : ""),
          ),
        PACKET_BUDGET.capabilities,
      ),
    },
    time: `Day ${clock.day}, ${formatLifeClock(clock)}`,
    visits: bundle.places[here]?.visits ?? 0,
    where: whereabouts(events),
    contacts: contacts.map((p) => ({
      id: p.key,
      name: p.name,
      ...(p.role && { role: p.role }),
      ...(p.seenAs && { readsAs: p.seenAs }),
      ...(p.standing && { standing: p.standing }),
      ...(p.tie && { tie: p.tie }),
      ...(p.known?.length && { known: withinBudget(p.known, PACKET_BUDGET.npcKnown) }),
      feelsAboutThem: p.disposition,
      ...(p.key === inTheRoom && { hereTonight: true as const }),
    })),
    lyingHere: lying
      .filter((row) => row.quantity > 0)
      .slice(0, 10)
      .map(
        (row) =>
          `${nameFor(row.item_kind as ReturnType<typeof kindOf>, row.item_id)}, ${row.source}`,
      ),
    feelings: feelings(events, here),
    remembered: remembered(
      events,
      here,
      contacts.map((p) => p.key),
    ),
    tonight: tonightFrom(before, here, clock.day),
    ...asking,
  };
}

type Settling = {
  requestId: string;
  spend?: TurnOptions["spend"];
  minutes?: number;
  resolvedCheckId?: string;
};

/** Write the scene, then everything in it that the engine owns. */
async function applyAnswer(
  bundle: LifeBundle,
  here: string,
  answer: GmAnswer,
  settling: Settling,
): Promise<void> {
  const campaignId = bundle.campaign.id;
  const say = (type: string, summary: string, data: object = {}) =>
    appendCampaignEvent({ campaign_id: campaignId, type, summary, data: data as unknown as Json });

  await say("life_narration", answer.scene, {
    at: here,
    day: bundle.clock.day,
    title: getPlace(here)?.name ?? here,
    // An ordinary turn answers with no options, which is what clears old ones.
    actions: [],
    ...(settling.resolvedCheckId ? { resolvedCheckId: settling.resolvedCheckId } : {}),
    ...gmNotesEventData(answer.notes),
    ...turnProvenanceDataIfAny(answer.provenance),
  });

  // Money, one thing at a time, against what is left rather than what they began with.
  let eurobucks = bundle.vitals.eurobucks;
  const { character, vitals, inventory, cyberware, events } = bundle;
  const capability = buildCapabilitySnapshot({
    character,
    vitals,
    inventory,
    cyberware,
    roleState: bundle.campaign.role_state,
    encounter: null,
    events,
    beatId: null,
  });
  const costs = [
    ...(settling.spend ? [{ what: settling.spend.reason, amount: settling.spend.amount }] : []),
    ...answer.costs,
  ];
  for (const { what, amount } of costs) {
    if (amount <= 0) continue;
    const legal = judgeAction(
      { ...capability, eurobucks },
      { kind: "spend", resource: "eurobucks", amount },
    );
    if (!legal.ok) {
      await say("action_refused", legal.reason, { code: legal.code });
      continue;
    }
    eurobucks -= amount;
    await updateCampaignVitals(campaignId, { eurobucks });
    await say("life_action", `Paid ${amount}eb — ${what}`, { amount });
  }
  if (answer.unsaid)
    await say("action_refused", "No money changed hands. Say how much.", {
      code: "resource_unavailable",
    });

  for (const { item, way, who } of answer.hands) {
    if (way === "gave")
      await applyChatInventory({
        campaignId,
        locationKey: here,
        requestId: settling.requestId,
        action: who
          ? { kind: "remove_item", item, mode: "give", destination: who }
          : { kind: "remove_item", item, mode: "drop" },
        events,
      });
    else
      await receiveItem({
        campaignId,
        locationKey: here,
        requestId: settling.requestId,
        item,
        source: who || "here",
        events,
      });
  }

  // Somebody in the phone is a person of the campaign, with a row of their own.
  const spokeTo = new Set([...answer.notes.remember, ...answer.notes.warmer].map((n) => n.who));
  for (const npc of bundle.npcs) {
    const key = npc.npc_id ?? npc.name;
    if (!spokeTo.has(key)) continue;
    await markDealtWith(campaignId, npc, bundle.clock.day);
    const by = answer.notes.warmer.find((n) => n.who === key)?.by;
    if (by) await setNpcDisposition(npc.id, clampDisposition(npc.disposition + by));
  }

  if (answer.check) {
    const { skillId, stakes, dv, opposition } = answer.check;
    const skillName = getSkill(skillId).name;
    const band = dv === undefined ? null : dvBandName(dv);
    await say(
      "check_prompt",
      opposition
        ? `${skillName} check — opposed by ${opposition.npcName}`
        : `${skillName} check — DV ${dv}${band ? ` (${band})` : ""}`,
      {
        skillId,
        skillName,
        intent: answer.after,
        ...(opposition ? { opposition } : { dv }),
        ...gmStakesEventData(stakes),
      },
    );
  }

  const minutes = clampActionMinutes(settling.minutes ?? answer.minutes);
  await moveClock(bundle, advanceClock(bundle.clock, minutes));
}

/** One typed turn with the GM. False when it is ordinary Life's to answer. */
export async function gmTurn(
  bundle: LifeBundle,
  input: string,
  turn: TurnOptions & { requestId: string },
): Promise<boolean> {
  const here = gmPlace(bundle);
  if (!here) return false;
  const trip = turn.continuation
    ? bundle.events.filter((e) => e.type === "travelled").at(-1)?.summary
    : undefined;
  const answer = await gmLifeTurnFn({
    data: await askFor(bundle, here, {
      player: input.trim() || turn.said?.trim() || "",
      ...(trip && { arrived: trip }),
      ...(turn.spend && { paid: `${turn.spend.amount}eb for ${turn.spend.reason}` }),
    }),
  });
  if (answer.elsewhere) return false;
  await applyAnswer(await onLiveState(bundle), here, answer, {
    requestId: turn.requestId,
    ...(turn.spend && { spend: turn.spend }),
    ...(turn.minutes !== undefined && { minutes: turn.minutes }),
  });
  return true;
}

/**
 * What came of a roll the GM asked for. The roll itself is already saved.
 *
 * What it won is settled before the GM is asked to write it, so the scene
 * describes the money and the thing that are really in their pocket.
 */
export async function settleGmCheck(
  bundle: LifeBundle,
  here: string,
  pending: PendingCheck,
  roll: CheckRoll,
  /** What the engine says they learned by it: a fact of the place, a tell. */
  also: string[],
): Promise<void> {
  const campaignId = bundle.campaign.id;
  const events = await listCampaignEvents(campaignId);
  const prompt = events.find((e) => e.id === pending.eventId);
  const stakes = readGmStakes(prompt?.data);
  if (!stakes) throw new Error("The roll could not be matched to its scene.");
  let live: LifeBundle = { ...(await onLiveState(bundle)), events };
  const worked = roll.result.success === true;
  const rolled: NonNullable<GmAsk["rolled"]> = {
    skill: pending.skillName,
    worked,
    ...(worked ? { win: stakes.win } : { lose: stakes.lose }),
    ...(also.length && { also }),
  };

  if (worked && stakes.cash !== "none") {
    const amount = rollHaul(stakes.cash, foundOn(events, live.clock.day), Math.random);
    rolled.found = amount ? `${amount}eb` : "nothing. There was no money in it after all";
    if (amount) {
      await updateCampaignVitals(campaignId, { eurobucks: live.vitals.eurobucks + amount });
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_action",
        summary: `Came away with ${amount}eb`,
        data: cashFoundEventData({ amount, day: live.clock.day }) as unknown as Json,
      });
    }
  }
  if (worked && stakes.item) {
    const got = await receiveItem({
      campaignId,
      locationKey: here,
      requestId: pending.eventId,
      item: stakes.item,
      source: pending.opposition?.npcName ?? "here",
      events,
    });
    if (got) rolled.got = got;
    else rolled.kept = stakes.item;
  }
  if (stakes.bet) {
    const amount = betCovered(stakes.bet, live.vitals.eurobucks, foundOn(events, live.clock.day));
    rolled.bet = amount ? `${amount}eb` : "nothing. Nobody here would cover it";
    if (amount) {
      await updateCampaignVitals(campaignId, {
        eurobucks: live.vitals.eurobucks + (worked ? amount : -amount),
      });
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_action",
        summary: `${worked ? "Won" : "Lost"} a ${amount}eb bet`,
        data: (worked
          ? cashFoundEventData({ amount, day: live.clock.day })
          : { amount }) as unknown as Json,
      });
    }
  }
  const noticed = worked ? null : noticedWhenItFails(pending.skillId);
  if (noticed) await cityNotices(live, [{ observation: noticed, factionId: null }], live.clock.day);

  const { before, player, sofar } = aroundCheck(events, pending.eventId);
  live = { ...(await onLiveState(live)), events: await listCampaignEvents(campaignId) };
  const answer = await gmLifeTurnFn({
    data: await askFor(live, here, { player, sofar, rolled }, before),
  });
  await applyAnswer(live, here, answer, {
    requestId: `${pending.eventId}:after`,
    resolvedCheckId: pending.eventId,
  });
}

/** Where a pending roll belongs to the GM, if it does. */
export function gmCheckAt(bundle: LifeBundle, promptId: string): string | null {
  const prompt = bundle.events.find((e) => e.id === promptId);
  const here = bundle.campaign.location_key ?? DEFAULT_START;
  return readGmStakes(prompt?.data) && hasEveningVenue(here) ? here : null;
}
