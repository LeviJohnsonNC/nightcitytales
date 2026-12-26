/** The moment before a fight on an ordinary job: the same one Life has.
 *
 * `narrate` holds a fight instead of starting it. From there the player does what they like
 * about it, and either it starts from here with whatever they gained or lost, or it is
 * settled here and the job's own Game Master tells the minute after. The rolls, the prices
 * and the endings are `standoff*.ts`; what is a job's own is whose way they are in, and that
 * the job is still there afterwards. No React and no TanStack Query in here. */
import {
  advanceClock,
  clampDisposition,
  DEFAULT_START,
  payOff,
  standoffAftermath,
  standoffMoves,
  type StandoffChoice,
  type StandoffIdea,
  type StandoffOver,
} from "@/engine";
import { lifeFightSettledEventData } from "@/engine/ledger";
import { keyOf } from "@/features/campaign/people";
import {
  feelingsOf,
  friendIn,
  settlePeople,
  standoffId,
  standoffTries,
} from "@/features/life/gm/gmFightOps";
import {
  ideaAsk,
  saveStandoffRoll,
  type StandoffRollInput,
  type StandoffView,
} from "@/features/life/gm/standoffOps";
import type { IdeaRead } from "@/features/life/gm/ideaSchema";
import { readIdeaFn } from "@/features/life/gm/ideaTurn.server";
import { beginAdventureEncounter } from "@/features/scenes/adventureEncounter";
import {
  appendCampaignEvent,
  listSituations,
  setCampaignClock,
  setNpcDisposition,
  updateCampaignVitals,
  type Json,
} from "@/lib/backend";
import { finishCombatAction } from "./combatOps";
import { pendingJobFight, type JobFacing } from "./jobFightRows";
import { loadPlay, type PlayBundle } from "./playBundleOps";
import { narrate } from "./playTurnOps";
import { combatRoleEffects } from "./roleAbilityModel";

/** A job as whoever runs a standoff reads it. What people remember of the player is Life's
 * to keep; on a job they go by how they feel about them. */
export const jobView = (bundle: PlayBundle): StandoffView => ({
  ...bundle,
  climb: { reputation: bundle.reputation },
  memories: [],
  dead: [],
});

const onTheTable = (bundle: PlayBundle, id: string): JobFacing | null => {
  const facing = pendingJobFight(bundle.events);
  return facing && facing.stage !== "tell" && facing.id === id ? facing : null;
};

/** Have what they typed read. Nothing is saved: it is a thing to roll, or to say yes to. */
export async function readJobStandoffIdea(
  campaignId: string,
  fight: string,
  player: string,
): Promise<IdeaRead> {
  const bundle = await loadPlay(campaignId);
  const facing = onTheTable(bundle, fight);
  if (facing?.stage !== "start" || facing.standoff.edge)
    throw new Error("It is too late for that.");
  return readIdeaFn({ data: ideaAsk(jobView(bundle), facing, player) });
}

/** The dice have landed. Save them, and if that is the end of it, say what came of it. */
export async function commitJobStandoffRoll(
  campaignId: string,
  input: StandoffRollInput,
): Promise<void> {
  const bundle = await loadPlay(campaignId);
  const facing = onTheTable(bundle, input.fight);
  if (
    facing?.stage === "start" &&
    !facing.standoff.edge &&
    standoffTries(bundle.events, facing.id).length === input.n
  )
    await saveStandoffRoll(
      {
        campaign: bundle.campaign,
        vitals: bundle.vitals,
        ready: bundle.ready ?? null,
        onJob: true,
        beatId: facing.job.beatId,
      },
      facing,
      input,
    );
  await settleJobStandoff(campaignId);
}

/** Something that takes no roll. */
export async function endJobStandoff(
  campaignId: string,
  input: { fight: string } & (
    { move: StandoffChoice } | { move: "idea"; idea: Pick<StandoffIdea, "said" | "win" | "end"> }
  ),
): Promise<void> {
  const bundle = await loadPlay(campaignId);
  const facing = onTheTable(bundle, input.fight);
  if (facing?.stage === "start") await settle(bundle, facing, wayOut(bundle, facing, input));
  await settleJobStandoff(campaignId);
}

function wayOut(
  { vitals }: PlayBundle,
  { fight, standoff }: JobFacing,
  input: Parameters<typeof endJobStandoff>[1],
): StandoffOver {
  if (input.move === "idea") {
    // Nobody talks a killer round for nothing.
    if (standoff.edge || fight.wants === "kill") throw new Error("That is not going to work.");
    return { how: "idea", idea: input.idea };
  }
  const cash = vitals.eurobucks;
  if (!standoffMoves(fight, standoff, cash).includes(input.move))
    throw new Error("It is too late for that.");
  if (input.move !== "pay") return { how: input.move };
  const price = payOff(fight, standoff.against, cash)!;
  if (!price.can) throw new Error(`They want ${price.ask}eb. You have ${cash}eb.`);
  return { how: "pay", paid: price.ask };
}

/** It never came to blows: what that cost, and what everybody makes of it. */
async function settle(bundle: PlayBundle, facing: JobFacing, over: StandoffOver): Promise<void> {
  const { campaign, vitals, npcs } = bundle;
  const { at, fight, standoff, job } = facing;
  const after = standoffAftermath({
    fight,
    now: standoff,
    over,
    place: { at, outside: false, home: false, job: true },
    day: campaign.day,
    cash: vitals.eurobucks,
    friend: friendIn(fight, feelingsOf(npcs))?.id,
  });
  if (after.cash > vitals.eurobucks) throw new Error("You do not have that much on you.");
  const situations = (await listSituations(campaign.id)).map(({ situation_key: key, status }) => ({
    key,
    status,
  }));
  await settlePeople(
    { campaign, npcs, situations, clock: campaign },
    facing,
    { deaths: [], grudge: after.grudge },
    "was stared down by you",
  );
  // The receipt goes before the costs it names, as it does after a fight.
  await appendCampaignEvent({
    campaign_id: campaign.id,
    type: "life_fight_settled",
    summary: after.summary,
    data: lifeFightSettledEventData({
      encounterId: standoffId(facing.id),
      report: `${after.report} They have ${vitals.hp_current} of ${vitals.hp_max} HP.`,
      day: campaign.day,
      marks: after.marks,
    }) as unknown as Json,
    ...(job.beatId && { beat_id: job.beatId }),
  });
  if (after.cash)
    await updateCampaignVitals(campaign.id, { eurobucks: vitals.eurobucks - after.cash });
  for (const { who, by } of after.marks.warmer) {
    const npc = npcs.find((n) => keyOf(n) === who);
    if (npc) await setNpcDisposition(npc.id, clampDisposition(npc.disposition + by));
  }
  if (after.minutes) await setCampaignClock(campaign.id, advanceClock(campaign, after.minutes));
}

/** It is over without a fight: what it cost, and then the minute after it. Safe to ask for
 * again: each half finds in the ledger whether it has been done. */
export async function settleJobStandoff(campaignId: string): Promise<void> {
  const bundle = await loadPlay(campaignId);
  const pending = pendingJobFight(bundle.events);
  if (!pending || pending.stage === "start" || bundle.campaign.status !== "active") return;
  if (pending.stage === "calm") {
    await settle(bundle, pending, pending.standoff.end!);
    return settleJobStandoff(campaignId);
  }
  await narrate(
    bundle,
    `(ENGINE: ${pending.report} That is settled. Narrate the minute after it, exactly as it came out. Do not re-decide any of it, start no fight and call for no roll. End on a decision.)`,
    {
      logInput: false,
      fixedResult: true,
      ...(pending.rolled && { resolvedCheckId: pending.rolled }),
    },
  );
}

/** They have had their say, and it starts: the job's own fight, as the last minute left it. */
export async function startJobFight(campaignId: string): Promise<void> {
  const bundle = await loadPlay(campaignId);
  const facing = pendingJobFight(bundle.events);
  if (facing?.stage !== "start" || bundle.encounter || !bundle.mission) return;
  const { held, beatId } = facing.job;
  const { campaign, character, vitals, inventory, cyberware } = bundle;
  const roleEffects = combatRoleEffects(campaign, character, cyberware);
  const { live } = await beginAdventureEncounter({
    name: held.opening.name,
    enemies: [],
    standoff: { held, now: facing.standoff },
    campaignId,
    characterId: campaign.character_id,
    beatId,
    locationKey: campaign.location_key ?? DEFAULT_START,
    missionId: bundle.mission.id,
    character,
    vitals,
    inventory,
    cyberware,
    ...(roleEffects && { roleEffects }),
  });
  await finishCombatAction(bundle, live, beatId);
}
