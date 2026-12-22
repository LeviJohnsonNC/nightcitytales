/** Life to a fight and back.
 *
 * The narration that started it says who and where (`gm_notes.fight`). The player reads
 * it, and `startLifeFight` puts everybody on the map of the place they were in: the
 * ordinary combat loop has it from there. When that is over `settleLifeFight` charges for
 * a loss once, off the encounter's own receipt, and has the GM write what comes next.
 * Both find their place in the ledger, so either can be asked for again. */
import {
  DEFAULT_START,
  FIGHT_MINUTES,
  aimGoal,
  advanceClock,
  composeLifeFight,
  describePosition,
  getPlace,
  lifeFightId,
  lifeFightResult,
  lifeLoss,
  listed,
  nearestWithTag,
  woundStateFor,
  type LifeFight,
  type LifeFightResult,
  type LifeLoss,
} from "@/engine";
import {
  lifeFightSettledEventData,
  readBattlefieldRecap,
  readGmNotes,
  readLifeFightSettled,
} from "@/engine/ledger";
import { enterSceneCombat, stageScene } from "@/features/scenes/sceneOps";
import { notePlaceVisit } from "@/features/campaign/placeState";
import {
  appendCampaignEvent,
  listCampaignEvents,
  updateCampaign,
  updateCampaignVitals,
  type CampaignEvent,
  type Json,
} from "@/lib/backend";
import { loadLife, type LifeBundle } from "../lifeBundleOps";
import { moveClock } from "../lifeApplyOps";
import { liveTurn } from "../lifeTurnOps";

type Row = Pick<CampaignEvent, "id" | "type" | "data">;
type Started = { id: string; at: string; where: string; fight: LifeFight };
export type PendingFight =
  | ({ stage: "start" } & Started)
  | { stage: "settle"; fight: Started; encounterId: string; status: string; result: unknown }
  | { stage: "tell"; report: string };

function startedBy(event: Row | undefined): Started | null {
  const notes = event?.type === "life_narration" ? readGmNotes(event.data) : null;
  if (!event || !notes?.fight) return null;
  const at = (event.data as { at?: unknown } | null)?.at;
  return {
    id: event.id,
    at: typeof at === "string" ? at : DEFAULT_START,
    where: notes.where,
    fight: notes.fight,
  };
}

/** What a fight in Life still needs doing, or null when nothing is waiting on one. */
export function pendingFight(events: readonly Row[]): PendingFight | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]!;
    const data = (event.data ?? {}) as Record<string, unknown>;
    if (event.type === "encounter_started" || event.type === "travelled") return null;
    if (event.type === "life_fight_settled") {
      const settled = readLifeFightSettled(data);
      return settled && { stage: "tell", report: settled.report };
    }
    if (event.type === "encounter_ended") {
      const id = lifeFightId(data["origin"]);
      const fight = id ? startedBy(events.find((e) => e.id === id)) : null;
      return fight
        ? {
            stage: "settle",
            fight,
            encounterId: String(data["encounterId"] ?? ""),
            status: String(data["status"] ?? ""),
            result: data["sceneResult"],
          }
        : null;
    }
    // Staging a scene leaves a line of its own, after the narration it came from.
    if (event.type !== "life_narration" || data["sceneId"]) continue;
    const fight = startedBy(event);
    return fight && { stage: "start", ...fight };
  }
  return null;
}

/** They have read it, and it starts. */
export async function startLifeFight(campaignId: string): Promise<void> {
  const pending = pendingFight(await listCampaignEvents(campaignId));
  if (pending?.stage !== "start") return;
  const { id, at, where, fight } = pending;
  const saved = await stageScene(
    campaignId,
    composeLifeFight({
      id,
      locationKey: at,
      name: getPlace(at)?.name ?? describePosition(at),
      where,
      fight,
    }),
  );
  await enterSceneCombat(campaignId, saved.id, saved.revision, undefined, aimGoal(fight.wants));
}

const names = (people: { name: string }[]) => listed(people.map((p) => p.name));

/** What the GM is told, and may not change a word of. */
export function fightReport(input: {
  fight: Started;
  result: LifeFightResult;
  hp: { now: number; max: number };
  loss: LifeLoss | null;
  wokeAt: string;
}): string {
  const { fight, result, hp, loss, wokeAt } = input;
  const { ending, dead, down, ran, standing, broken } = result;
  const bystanders = new Set(fight.fight.others.map((p) => p.id));
  const hurt = [...dead, ...down].filter((p) => bystanders.has(p.id) || p.id.startsWith("crowd_"));
  return [
    `A fight has just ended. The player was up against ${names(fight.fight.against)}${fight.where ? `, starting from ${fight.where}` : ""}.`,
    ending === "won"
      ? "The player is the one still standing."
      : ending === "left"
        ? "The player got out while it was still going, and nobody caught them. They are just outside."
        : "The player lost.",
    dead.length && `Dead: ${names(dead)}.`,
    down.length && `Down, badly hurt and alive: ${names(down)}.`,
    ran.length && ending !== "lost" && `Ran off or gave up: ${names(ran)}.`,
    standing.length && ending === "left" && `Still in there: ${names(standing)}.`,
    hurt.length && `Of those, ${names(hurt)} had no part in it.`,
    broken.length && `Wrecked: ${listed(broken.slice(0, 5))}.`,
    loss?.line,
    loss && loss.cash > 0 && `It cost them ${loss.cash}eb.`,
    loss &&
      `It is ${loss.hours === 1 ? "an hour" : `${loss.hours} hours`} later. They are at ${wokeAt} now.`,
    `They have ${hp.now} of ${hp.max} HP.`,
  ]
    .filter(Boolean)
    .join(" ");
}

async function settle(
  bundle: LifeBundle,
  pending: Extract<PendingFight, { stage: "settle" }>,
): Promise<string> {
  const campaignId = bundle.campaign.id;
  const recap = readBattlefieldRecap(pending.result);
  if (!recap) throw new Error("The fight’s result could not be read. Reload the campaign.");
  const { fight } = pending;
  const { vitals } = bundle;
  const result = lifeFightResult(pending.status, recap);
  const loss = result.ending === "lost" ? lifeLoss(fight.fight, vitals.eurobucks) : null;
  const to = loss?.to ? nearestWithTag(fight.at, loss.to, { limit: 1 })[0]?.key : undefined;
  const wokeAt = to ?? fight.at;
  const hp = loss ? Math.max(1, vitals.hp_current) : vitals.hp_current;
  const report = fightReport({
    fight,
    result,
    hp: { now: hp, max: vitals.hp_max },
    loss,
    wokeAt: describePosition(wokeAt),
  });
  // On their feet first, so a failure past here can never leave them on the floor. Then
  // the receipt, before the costs it names: whatever fails after it is in their favour.
  if (hp !== vitals.hp_current)
    await updateCampaignVitals(campaignId, {
      hp_current: hp,
      wound_state: woundStateFor(hp, vitals.hp_max, vitals.seriously_wounded_threshold),
      mortal_save_failures: 0,
    });
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "life_fight_settled",
    summary: loss
      ? `Lost the fight${loss.cash ? ` and ${loss.cash}eb` : ""}. Came round at ${describePosition(wokeAt)}.`
      : result.ending === "left"
        ? "Got out of the fight."
        : "Won the fight.",
    data: lifeFightSettledEventData({
      encounterId: pending.encounterId,
      report,
      day: bundle.clock.day,
    }) as unknown as Json,
  });
  if (loss?.cash)
    await updateCampaignVitals(campaignId, { eurobucks: vitals.eurobucks - loss.cash });
  const clock = advanceClock(bundle.clock, loss ? loss.hours * 60 : FIGHT_MINUTES);
  await moveClock(bundle, clock);
  if (to && to !== fight.at) {
    await updateCampaign(campaignId, { location_key: to });
    await notePlaceVisit({ campaignId, placeKey: to, day: clock.day, known: bundle.places });
  }
  return report;
}

/** It is over: what it cost, and then the minute after it. */
export async function settleLifeFight(campaignId: string): Promise<void> {
  const bundle = await loadLife(campaignId);
  const pending = pendingFight(bundle.events);
  // Dead is settled in the fight itself, and nobody here brings them back.
  if (!pending || pending.stage === "start" || bundle.campaign.status !== "active") return;
  const report = pending.stage === "tell" ? pending.report : await settle(bundle, pending);
  await liveTurn({ ...(await loadLife(campaignId)), inScene: true }, "", {
    minutes: 0,
    resolved: report,
    fixedResult: true,
  });
}
