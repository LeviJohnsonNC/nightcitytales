/** Life to a fight and back.
 *
 * The narration that started it says who and where (`gm_notes.fight`). The player reads
 * it, and `startLifeFight` puts everybody on the map of the place they were in: the
 * ordinary combat loop has it from there. When that is over `settleLifeFight` charges for
 * a loss once, off the encounter's own receipt, and has the GM write what comes next.
 * Both find their place in the ledger, so either can be asked for again. */
import {
  DEFAULT_START,
  counted,
  stepsIn,
  FIGHT_MINUTES,
  aimGoal,
  advanceClock,
  clampDisposition,
  composeLifeFight,
  describePosition,
  districtProfile,
  fightAftermath,
  whatTheRoomDid,
  FIGHT_SOURS,
  GRUDGES_MOST,
  getPlace,
  hourAt,
  lifeFightId,
  lifeFightResult,
  lifeLoss,
  listed,
  nearestWithTag,
  ownGround,
  resolvePosition,
  sameSpot,
  stableKey,
  woundStateFor,
  type FightAftermath,
  type LifeFight,
  type LifeFightResult,
  type LifeLoss,
  type MadeUpRoom,
} from "@/engine";
import {
  lifeFightSettledEventData,
  readBattlefieldRecap,
  readGmNotes,
  readAttackEventData,
  readLifeFightSettled,
} from "@/engine/ledger";
import { enterSceneCombat, stageScene } from "@/features/scenes/sceneOps";
import { GRUDGE_DUE_DAYS } from "@/features/campaign/aftermath";
import { injuryLine, type LastingInjury } from "@/features/campaign/injury";
import { acquaintanceOf, keyOf } from "@/features/campaign/people";
import { notePlaceVisit } from "@/features/campaign/placeState";
import { addToTally } from "@/features/campaign/tally";
import { buryTheDead } from "@/features/campaign/theDead";
import {
  appendCampaignEvent,
  getCampaign,
  listCampaignEvents,
  listCampaignNpcs,
  saveCampaignNpc,
  setNpcDisposition,
  updateCampaign,
  updateCampaignVitals,
  upsertSituations,
  type CampaignEvent,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";
import { loadLife, type LifeBundle } from "../lifeBundleOps";
import { cityNotices, moveClock } from "../lifeApplyOps";
import { fightOnJob } from "../lifeJobOps";
import { passOnHook } from "../lifeHookOps";
import { liveTurn } from "../lifeTurnOps";
import { findRoom, spotBefore, wreckedHere } from "./tonight";

type Row = Pick<CampaignEvent, "id" | "type" | "data">;
type Started = {
  id: string;
  at: string;
  where: string;
  fight: LifeFight;
  /** The made-up room it broke out in, as it was described. */
  room: MadeUpRoom | null;
};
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
    room: notes.room ?? null,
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
  const events = await listCampaignEvents(campaignId);
  const pending = pendingFight(events);
  if (pending?.stage !== "start") return;
  const { id, at, where } = pending;
  // The same spot looks the way it did the last time, whatever it was called this time.
  const ground = pending.fight.ground;
  const before = events.filter((e) => e.id !== id);
  const fight: LifeFight = {
    ...pending.fight,
    ...(ground && { ground: sameSpot(ground, spotBefore(before, at, ground.at)) }),
  };
  // Somebody they know looks like themselves.
  const npcs = await listCampaignNpcs(campaignId);
  const asKnown = <P extends { id: string }>(person: P): P => {
    const npc = npcs.find((n) => keyOf(n) === person.id);
    const look = npc && acquaintanceOf(npc)?.look;
    return look ? { ...person, look } : person;
  };
  fight.against = fight.against.map(asKnown);
  fight.others = fight.others.map(asKnown);
  // And a made-up room is the one it has been all along.
  const room = pending.room && (findRoom(events, at, pending.room.name) ?? pending.room);
  const beside = stepsIn(fight, feelingsOf(npcs));
  const { day, minute } = (await getCampaign(campaignId))!.campaign;
  const saved = await stageScene(
    campaignId,
    composeLifeFight({
      id,
      locationKey: at,
      name: getPlace(at)?.name ?? describePosition(at),
      where,
      fight,
      room,
      beside,
      gone: wreckedHere(events, at, day, ground?.at, room?.name)?.pieces ?? [],
      hour: hourAt(minute),
    }),
  );
  await enterSceneCombat(campaignId, saved.id, saved.revision, undefined, aimGoal(fight.wants));
}

/** How everybody still alive feels about the character, by the id the GM knows them by. */
export const feelingsOf = (npcs: readonly CampaignNpc[]): Record<string, number> =>
  Object.fromEntries(
    npcs.filter((n) => n.status !== "dead").map((n) => [n.npc_id ?? n.name, n.disposition]),
  );

/** What the GM is told, and may not change a word of. */
export function fightReport(input: {
  fight: Started;
  result: LifeFightResult;
  hp: { now: number; max: number };
  loss: LifeLoss | null;
  wokeAt: string;
  /** Whether it was fought in the open. */
  outside?: boolean;
  /** What went up, caught fire or was pushed over. */
  room?: string[];
  /** Who has been called, if anybody has. */
  police?: string;
  /** What it did to the player that a night’s sleep will not put right. */
  injury?: LastingInjury | null;
}): string {
  const { fight, result, hp, loss, wokeAt, police, outside, injury } = input;
  const { ending, dead, down, ran, standing, beside, broken } = result;
  const fought = new Set([...fight.fight.against, ...beside].map((p) => p.id));
  const hurt = [...dead, ...down].filter((p) => !fought.has(p.id));
  const broke = ran.filter((p) => fought.has(p.id));
  const clear = ran.filter((p) => !fought.has(p.id));
  return [
    `A fight has just ended. The player was up against ${counted(fight.fight.against)}${fight.where ? `, starting from ${fight.where}` : ""}.`,
    ending === "won"
      ? "The player is the one still standing."
      : ending === "left"
        ? `The player got out while it was still going, and nobody caught them. They are ${outside ? "round the corner, out of sight" : "just outside"}.`
        : "The player lost.",
    beside.length && `${counted(beside)} stepped in and fought on the player’s side.`,
    dead.length && `Dead: ${counted(dead)}.`,
    down.length && `Down, badly hurt and alive: ${counted(down)}.`,
    broke.length && ending !== "lost" && `Ran off or gave up: ${counted(broke)}.`,
    clear.length && `Got out of there while it was going on: ${counted(clear)}.`,
    standing.length &&
      ending === "left" &&
      `Still ${outside ? "back" : "in"} there: ${counted(standing)}.`,
    hurt.length && `Of those, ${counted(hurt)} had no part in it.`,
    broken.length && `Wrecked: ${listed(broken.slice(0, 5))}.`,
    ...(input.room ?? []),
    police,
    loss?.line,
    loss && loss.cash > 0 && `It cost them ${loss.cash}eb.`,
    loss &&
      `It is ${loss.hours === 1 ? "an hour" : `${loss.hours} hours`} later. They are at ${wokeAt} now.`,
    `They have ${hp.now} of ${hp.max} HP.`,
    injury && `It left them with ${injuryLine(injury)}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Whether something in these rows did the player harm that stays. */
const hurtIn = (events: readonly Row[]) =>
  events.some((e) => {
    const hit = e.type === "attack" ? readAttackEventData(e.data) : null;
    return !!hit?.playerTarget && hit.criticalInjury;
  });

/** What a fight does to people and to the job on the table, which are both facts: asked
 * for twice, they come out the same. */
async function settlePeople(bundle: LifeBundle, fight: Started, after: FightAftermath) {
  const { at } = fight;
  const campaignId = bundle.campaign.id;
  const { day } = bundle.clock;
  await buryTheDead({ campaignId, npcs: bundle.npcs, people: after.deaths, at, day });
  const { grudge } = after;
  const owed = bundle.situations.filter((s) => s.key.startsWith("grudge_") && s.status === "live");
  if (!grudge || owed.length >= GRUDGES_MOST) return;
  // A stranger with a name and a score to settle is a person in the player's life now, the
  // way a survivor of a job is. Looked up first: they may already be one.
  let row = bundle.npcs.find((n) => (n.npc_id ?? n.name) === grudge.id || n.name === grudge.name);
  if (!row) {
    row = await saveCampaignNpc(campaignId, stableKey(grudge.name), {
      name: grudge.name,
      data: {
        lastSeenDay: day,
        met: {
          is: "",
          was: { who: grudge.id, at },
          day,
          look: fight.fight.against.find((p) => p.id === grudge.id)?.look,
        },
      } as unknown as Json,
    });
    await setNpcDisposition(row.id, FIGHT_SOURS);
  }
  const key = row.npc_id ?? row.name;
  await upsertSituations(campaignId, [
    {
      situationKey: `grudge_${key}`,
      category: "pressure",
      title: `${row.name} is still out there`,
      summary: `${row.name} walked away from a fight with you at ${describePosition(at)} and did not forget it.`,
      npcKey: key,
      status: "live",
      severity: 3,
      dueDay: day + GRUDGE_DUE_DAYS,
    },
  ]);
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
  const outside =
    !fight.room && ((fight.fight.ground?.at ?? "here") !== "here" || !!ownGround(fight.at));
  const loss = result.ending === "lost" ? lifeLoss(fight.fight, vitals.eurobucks, outside) : null;
  const to = loss?.to ? nearestWithTag(fight.at, loss.to, { limit: 1 })[0]?.key : undefined;
  const wokeAt = to ?? fight.at;
  const hp = loss ? Math.max(1, vitals.hp_current) : vitals.hp_current;
  const from = bundle.events.map((e) => e.type).lastIndexOf("encounter_started");
  const events = bundle.events.slice(Math.max(0, from));
  const after = fightAftermath({
    fight: fight.fight,
    result,
    events,
    playerName: recap.actors.find((a) => a.isPlayer)?.name ?? "",
    at: fight.at,
    room: fight.room?.name,
    day: bundle.clock.day,
    response: districtProfile(resolvePosition(fight.at)?.districtKey ?? "")?.response,
  });
  const onJob = await fightOnJob(bundle, fight.at, fight.fight.against, result);
  const report = [
    fightReport({
      fight,
      result,
      hp: { now: hp, max: vitals.hp_max },
      loss,
      wokeAt: describePosition(wokeAt),
      outside,
      room: whatTheRoomDid(events),
      police: after.police,
      injury: hurtIn(events) ? bundle.injury : null,
    }),
    ...(onJob ? [onJob] : []),
  ].join(" ");
  // On their feet first, so a failure past here can never leave them on the floor. Then
  // the receipt, before the costs it names: whatever fails after it is in their favour.
  if (hp !== vitals.hp_current)
    await updateCampaignVitals(campaignId, {
      hp_current: hp,
      wound_state: woundStateFor(hp, vitals.hp_max, vitals.seriously_wounded_threshold),
      mortal_save_failures: 0,
    });
  await settlePeople(bundle, fight, after);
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
      marks: after.marks,
    }) as unknown as Json,
  });
  if (loss?.cash)
    await updateCampaignVitals(campaignId, { eurobucks: vitals.eurobucks - loss.cash });
  for (const { who, by } of after.marks.warmer) {
    const npc = bundle.npcs.find((n) => (n.npc_id ?? n.name) === who);
    if (npc) await setNpcDisposition(npc.id, clampDisposition(npc.disposition + by));
  }
  if (after.bodies) await addToTally(campaignId, { bodies: after.bodies });
  await cityNotices(bundle, after.reports, bundle.clock.day);
  const broker = bundle.hook?.offer.brokerKey;
  if (after.deaths.some((d) => d.id === broker))
    await passOnHook(bundle, "The person offering it is dead.");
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
