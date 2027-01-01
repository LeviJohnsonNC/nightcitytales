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
  besideNow,
  ALARM,
  fightBalance,
  recoverAfterFight,
  FIGHT_MINUTES,
  gunsLeft,
  aimGoal,
  cameTo,
  savedIn,
  wentCold,
  advanceClock,
  clampDisposition,
  composeLifeFight,
  describePosition,
  districtProfile,
  fateSays,
  fightAftermath,
  hurtSays,
  whatTheRoomDid,
  FIGHT_SOURS,
  GRUDGE_DUE_DAYS,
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
  stepsIn,
  standoffAfter,
  standoffAftermath,
  whatWasTried,
  stableKey,
  type FightAftermath,
  type LifeFight,
  type LifeFightResult,
  type LifeLoss,
  type MadeUpRoom,
  type Standoff,
  type StandoffOver,
  isTheirs,
} from "@/engine";
import {
  LEDGER_EVENTS,
  lifeFightSettledEventData,
  interactionData,
  readBattlefieldRecap,
  readGmNotes,
  readAttackEventData,
  readFightGoal,
  readFriendCame,
  readLifeFightSettled,
  readStandoffRolled,
  type LifeFightMarks,
} from "@/engine/ledger";
import { enterSceneCombat, stageScene } from "@/features/scenes/sceneOps";
import { injuryLine, type LastingInjury } from "@/features/campaign/injury";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { besideIn, leftBy } from "@/features/campaign/closer";
import { fateOf, feudMark } from "@/features/campaign/feud";
import { hasTurned, layUp, upAndAbout, type LaidUp } from "@/features/campaign/friendState";
import { acquaintanceOf, keyOf } from "@/features/campaign/people";
import type { KnownBeside } from "@/features/skirmish/fightState";
import { goodAt } from "@/engine/stories/partner";
import { homeOf } from "@/features/campaign/home";
import { notePlaceVisit } from "@/features/campaign/placeState";
import { addToTally } from "@/features/campaign/tally";
import { buryTheDead } from "@/features/campaign/theDead";
import {
  fileStartingEvent,
  listCampaignEventsOfTypes,
  appendCampaignEvent,
  getCampaign,
  listCampaignEvents,
  listCampaignNpcs,
  saveCampaignNpc,
  setNpcDisposition,
  updateCampaign,
  type CampaignEventInsert,
  upsertSituations,
  type CampaignEvent,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";
import { loadLife, type LifeBundle } from "../lifeBundleOps";
import { cityNotices, moveClock } from "../lifeApplyOps";
import { fightBoundary } from "../jobHistory";
import { recordFightReturn } from "./fightReturn";
import { planJobFight } from "../lifeJobOps";
import { goodAtOf } from "@/features/campaign/fromBefore";
import { partnerNow } from "../lifeStory";
import { enemyKeyOf, noteHunt } from "../wantOps";
import { planFor, storyIn } from "../lifeStoryOps";
import { passOnHook } from "../lifeHookOps";
import { liveTurn } from "../lifeTurnOps";
import { feudPlanFor } from "./feudTurn";
import { promptOf, standoffId, standoffTries } from "./standoffRows";
import { findRoom, spotBefore, wreckedHere } from "./tonight";

export { standoffId, standoffTries };

type Row = Pick<CampaignEvent, "id" | "type" | "data">;
export type Started = {
  id: string;
  at: string;
  where: string;
  fight: LifeFight;
  /** The made-up room it broke out in, as it was described. */
  room: MadeUpRoom | null;
};
/** `start` still has everything open. `calm` is one that was got out of on a roll, and what
 * came of that has not been written down yet. */
export type PendingFight =
  | ({ stage: "start"; standoff: Standoff } & Started)
  | ({ stage: "calm"; standoff: Standoff } & Started)
  | { stage: "settle"; fight: Started; encounterId: string; status: string; result: unknown }
  | { stage: "tell"; report: string; rolled: string | null };

/** Whoever wants them dead is on the floor and still breathing, and it is up to the player. Until
 * they have said, nothing about the fight is settled. */
export function fateDue(
  bundle: Pick<LifeBundle, "events" | "feud" | "story">,
): { name: string; encounterId: string } | null {
  const { feud, events } = bundle;
  const pending = feud ? pendingFight(events) : null;
  if (pending?.stage !== "settle" || !theirsToSay(bundle, pending.fight.fight)) return null;
  const recap = readBattlefieldRecap(pending.result);
  const result = recap && lifeFightResult(pending.status, recap);
  const { encounterId } = pending;
  return result?.ending === "won" &&
    result.down.some((p) => p.id === feud!.key) &&
    !fateOf(events, encounterId)
    ? { name: feud!.name, encounterId }
    : null;
}
/** On a job it is the job that says what becomes of anybody, unless the job is between the two
 * of them. */
const theirsToSay = ({ story }: Pick<LifeBundle, "story">, fight: LifeFight) =>
  !fight.story || isTheirs(story?.story.id);
/** They have said. The first answer is the one that counts. */
export async function chooseFate(campaignId: string, kill: boolean): Promise<void> {
  const bundle = await loadLife(campaignId);
  const due = fateDue(bundle);
  if (due) {
    const says = fateSays(due.name);
    await fileStartingEvent(campaignId, `enemy:fate:${due.encounterId}`, {
      type: LEDGER_EVENTS.enemyFate,
      summary: says[kill ? "killed" : "spared"],
      data: { who: bundle.feud!.key, fight: due.encounterId, kill },
    });
  }
  await settleLifeFight(campaignId);
}

/** Whoever was got at had the player there, and then did not. */
async function leftThere(
  bundle: LifeBundle,
  mark: LifeFightMarks["feud"] | null,
  { fight, at }: Pick<Started, "fight" | "at">,
  skip: readonly { id: string }[] = [],
): Promise<string | null> {
  if (mark?.kind !== "friend" || mark.how !== "left") return null;
  const npc = bundle.npcs.find((n) => keyOf(n) === fight.mate && n.status !== "dead");
  if (!npc || skip.some((p) => p.id === fight.mate)) return null;
  const { day } = bundle.clock;
  const bed = await layUp(bundle.campaign.id, npc, { at, day, saved: true });
  return bed && hurtSays("left", npc.name, bed.until - day, describePosition(bed.at));
}

const startedById = (events: readonly Row[], id: string) => {
  const row = events.find((e) => e.id === id);
  return startedBy(row, events);
};

/** Somebody the player called to it, once it looked like coming to that. */
function calledTo(events: readonly Row[], fight: string) {
  for (const e of events) {
    const came = e.type === LEDGER_EVENTS.friendCame ? readFriendCame(e.data) : null;
    if (came?.fight === fight) return { id: came.who, name: came.name };
  }
  return null;
}

function startedBy(event: Row | undefined, events: readonly Row[]): Started | null {
  const notes = event?.type === "life_narration" ? readGmNotes(event.data) : null;
  if (!event || !notes?.fight) return null;
  const at = (event.data as { at?: unknown } | null)?.at;
  const called = calledTo(events, event.id);
  return {
    id: event.id,
    at: typeof at === "string" ? at : DEFAULT_START,
    where: notes.where,
    fight: called
      ? { ...notes.fight, others: [...notes.fight.others, called], called: called.id }
      : notes.fight,
    room: notes.room ?? null,
  };
}

/** What a fight in Life still needs doing, or null when nothing is waiting on one. */
export function pendingFight(events: readonly Row[]): PendingFight | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]!;
    const data = (event.data ?? {}) as Record<string, unknown>;
    if (!fightBoundary(event)) continue;
    if (event.type === "life_fight_settled") {
      const settled = readLifeFightSettled(data);
      // When a roll is what got them out of it, the next scene is what came of that roll.
      const last = events.filter((e, at) => at < i && e.type === "skill_check").at(-1);
      const id = last && readStandoffRolled(last.data)?.fight;
      const from = id && settled?.encounterId === standoffId(id) ? startedById(events, id) : null;
      const won = from && standoffAfter(from.fight, standoffTries(events, from.id)).end;
      const rolled = last && won ? promptOf(last) : null;
      return settled && { stage: "tell", report: settled.report, rolled };
    }
    if (event.type === "encounter_ended") {
      // Called off, not fought out (`campaign/oldFight.ts`): nothing came of it.
      if (data["calledOff"]) return null;
      const id = lifeFightId(data["origin"]);
      const fight = id ? startedById(events, id) : null;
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
    if (event.type !== "life_narration") return null;
    const fight = startedBy(event, events);
    if (!fight) return null;
    const standoff = standoffAfter(fight.fight, standoffTries(events, fight.id));
    return { stage: standoff.end ? "calm" : "start", ...fight, standoff };
  }
  return null;
}

/** The map a fight would be on if it started now, with everybody on it. What the player can
 * reach for before it starts is read off the same one. */
export function lifeFightMap(
  pending: Extract<PendingFight, { stage: "start" }>,
  {
    events,
    npcs,
    day,
    minute,
  }: {
    events: readonly CampaignEvent[];
    npcs: readonly CampaignNpc[];
    day: number;
    minute: number;
  },
) {
  const { id, at, where, standoff } = pending;
  // The same spot looks the way it did the last time, whatever it was called this time.
  const ground = pending.fight.ground;
  const before = events.filter((e) => e.id !== id);
  const fight: LifeFight = {
    ...pending.fight,
    // Whoever thought better of it has gone home.
    against: standoff.against,
    ...(ground && { ground: sameSpot(ground, spotBefore(before, at, ground.at)) }),
  };
  // Somebody they know looks like themselves.
  const asKnown = <P extends { id: string }>(person: P): P => {
    const npc = npcs.find((n) => keyOf(n) === person.id);
    const look = npc && acquaintanceOf(npc)?.look;
    return look ? { ...person, look } : person;
  };
  fight.against = fight.against.map(asKnown);
  fight.others = fight.others.map(asKnown);
  // And a made-up room is the one it has been all along.
  const room = pending.room && (findRoom(events, at, pending.room.name) ?? pending.room);
  return {
    fight,
    scene: composeLifeFight({
      id,
      locationKey: at,
      name: getPlace(at)?.name ?? describePosition(at),
      where,
      fight,
      room,
      beside: besideNow(fight, standoff, feelingsOf(npcs, day)),
      gone: [
        ...(wreckedHere(events, at, day, ground?.at, room?.name)?.pieces ?? []),
        ...standoff.wrecked.map((t) => t.piece),
      ],
      hour: hourAt(minute),
      nearTheDoor: standoff.edge === "door",
    }),
  };
}

/** They have read it, and it starts. */
export async function startLifeFight(campaignId: string): Promise<void> {
  const events = await listCampaignEvents(campaignId);
  const pending = pendingFight(events);
  if (pending?.stage !== "start") return;
  const { standoff } = pending;
  const npcs = await listCampaignNpcs(campaignId);
  const full = (await getCampaign(campaignId))!;
  const { day, minute } = full.campaign;
  const { fight, scene } = lifeFightMap(pending, { events, npcs, day, minute });
  const story = await storyIn(full);
  const plan = fight.story
    ? planFor(story, fight.story, day)
    : fight.feud || fight.against.some((p) => p.id === enemyKeyOf(npcs))
      ? feudPlanFor(await loadLife(campaignId), fight)
      : null;
  // Whoever they brought is as good as they ever were at whatever it is they do.
  const partner = partnerNow({ story, npcs, campaign: full.campaign });
  const theirs = partner && partner.id === fight.mate ? [[partner.id, partner.as] as const] : [];
  // And so is a friend who steps in, once it is more than hands.
  const there = besideNow(fight, standoff, feelingsOf(npcs, day));
  for (const { id, kind } of there) {
    const good = npcs.find((n) => keyOf(n) === id);
    const as = kind !== "fists" && good && goodAtOf(good);
    if (as && !theirs.length) theirs.push([id, as]);
  }
  const known = await knownBeside(campaignId, npcs, [
    ...new Set([...(fight.mate ? [fight.mate] : []), ...there.map((p) => p.id)]),
  ]);
  const as = theirs.length ? Object.fromEntries(theirs) : null;
  const saved = await stageScene(campaignId, scene);
  await enterSceneCombat(
    campaignId,
    saved.id,
    saved.revision,
    aimGoal(fight.wants),
    standoff.edge === "first" || standoff.edge === "late" ? standoff.edge : undefined,
    {
      ...((plan || as) && { plan: { ...plan, as: { ...plan?.as, ...as } } }),
      ...(fight.mate && { mate: fight.mate }),
      ...(known.length && { known }),
      ...leftBy(await listCampaignEventsOfTypes(campaignId, [LEDGER_EVENTS.jobSettled])),
    },
  );
}

/** What whoever is on the player's side has to say in a fight, and which of them would do one
 * thing in it together with the player. Things being bad between them shuts that. */
async function knownBeside(
  campaignId: string,
  npcs: readonly CampaignNpc[],
  ids: readonly string[],
): Promise<KnownBeside[]> {
  const people = ids.flatMap((id) => npcs.find((n) => keyOf(n) === id) ?? []);
  if (!people.length) return [];
  const between = await besideIn(campaignId);
  return people.map((npc) => {
    const key = keyOf(npc);
    const { step, had } = between(key);
    const role = castMemberFrom(npc)?.role ?? "met";
    const warm = !wentCold(npc.disposition);
    return {
      key,
      as: goodAt({ id: key, role, good: goodAtOf(npc) }),
      knows: warm && cameTo(step, "trust") ? had : [],
      ...(warm && cameTo(step, "bleed") && { pair: true }),
    };
  });
}

/** Whoever is there and would speak up for the player, and how much they like them. */
export function friendIn(fight: LifeFight, feels: Readonly<Record<string, number>>) {
  const friend = stepsIn(fight, feels);
  return friend && { ...friend, feels: feels[friend.id]! };
}

/** How everybody still alive feels about the character, by the id the GM knows them by. Nobody
 * in a hospital bed is on the list, nor anybody who has gone over to the other side. */
export const feelingsOf = (npcs: readonly CampaignNpc[], day: number): Record<string, number> =>
  Object.fromEntries(
    upAndAbout(npcs, day)
      .filter((n) => !hasTurned(n))
      .map((n) => [keyOf(n), n.disposition]),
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

/** Whoever they came here for was on the other side of it: looked in the eye, and done with too
 * unless they got away. */
async function facedThem(
  bundle: LifeBundle,
  { fight }: Pick<Started, "fight">,
  /** Who got away from a fight they won. Null for one they did not. */
  ran: LifeFightResult["ran"] | null,
): Promise<void> {
  const foe = fight.against.find((p) => p.id === enemyKeyOf(bundle.npcs));
  if (!foe) return;
  await noteHunt(
    bundle,
    ran && !ran.some((p) => p.id === foe.id && !p.gaveUp) ? "beaten" : "faced",
  );
}

/** What a fight does to people and to the job on the table, which are both facts: asked
 * for twice, they come out the same. */
export async function settlePeople(
  bundle: Pick<LifeBundle, "campaign" | "npcs"> & {
    clock: { day: number };
    situations: readonly { key: string; status: string }[];
  },
  fight: Pick<Started, "at" | "fight">,
  after: Pick<FightAftermath, "deaths" | "grudge">,
  said = "walked away from a fight with you",
) {
  const { at } = fight;
  const campaignId = bundle.campaign.id;
  const { day } = bundle.clock;
  await buryTheDead({ campaignId, npcs: bundle.npcs, people: after.deaths, at, day });
  const { grudge } = after;
  // A story keeps its own scores, and says itself who is left with one.
  if (fight.fight.story) return;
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
      summary: `${row.name} ${said} at ${describePosition(at)} and did not forget it.`,
      npcKey: key,
      status: "live",
      severity: 3,
      dueDay: day + GRUDGE_DUE_DAYS,
    },
  ]);
}

/** What they had left when the first thing hit them, or nothing when nothing did. */
const lostIn = (events: LifeBundle["events"]): number =>
  events
    .flatMap((e) => (e.type === LEDGER_EVENTS.attack ? (readAttackEventData(e.data) ?? []) : []))
    .find((a) => a.playerTarget && a.hpBefore !== null && a.damage)?.hpBefore ?? 0;

async function settle(
  bundle: LifeBundle,
  pending: Extract<PendingFight, { stage: "settle" }>,
): Promise<string | null> {
  const campaignId = bundle.campaign.id;
  const recap = readBattlefieldRecap(pending.result);
  if (!recap) throw new Error("The fight’s result could not be read. Reload the campaign.");
  const { fight } = pending;
  const { vitals } = bundle;
  const standoff = standoffAfter(fight.fight, standoffTries(bundle.events, fight.id));
  const { feud } = bundle;
  const fought = lifeFightResult(pending.status, recap);
  // The player said what becomes of whoever wants them dead, and this is where it does.
  const fate =
    feud && theirsToSay(bundle, fight.fight) ? fateOf(bundle.events, pending.encounterId) : null;
  const foe = fate && fought.down.find((p) => p.id === feud!.key);
  if (foe && fate.kill) {
    fought.down = fought.down.filter((p) => p !== foe);
    fought.dead = [...fought.dead, foe];
  }
  const from = bundle.events.map((e) => e.type).lastIndexOf("encounter_started");
  const events = bundle.events.slice(Math.max(0, from));
  const goal = events
    .flatMap((e) => (e.type === LEDGER_EVENTS.fightGoal ? (readFightGoal(e.data) ?? []) : []))
    .find((g) => g.encounterId === pending.encounterId);
  // Anybody who thought better of it before it began backed out of it too.
  const result: LifeFightResult = {
    ...fought,
    ...(goal && {
      goal: { now: goal.now, ...(goal.broke && { broke: true }), ...(goal.hurt && { hurt: true }) },
    }),
    ran: [...fought.ran, ...standoff.gone],
    broken: [...new Set([...fought.broken, ...standoff.wrecked.map((t) => t.name)])],
    wrecked: [...fought.wrecked, ...standoff.wrecked.map((t) => t.piece)],
  };
  const outside =
    !fight.room && ((fight.fight.ground?.at ?? "here") !== "here" || !!ownGround(fight.at));
  const loss =
    result.ending === "lost"
      ? lifeLoss(fight.fight, vitals.eurobucks, outside, bundle.left.fetched?.from)
      : null;
  const to =
    loss?.to === "home"
      ? homeOf(bundle).at
      : loss?.to
        ? nearestWithTag(fight.at, loss.to, { limit: 1 })[0]?.key
        : undefined;
  const wokeAt = to ?? fight.at;
  // Half of what the fight took goes back in, for a Medtech who sees to it on the way out.
  const { hp, sewn } = recoverAfterFight(
    vitals.hp_current,
    !!loss,
    bundle.cards.includes("stitches") ? lostIn(events) : undefined,
  );
  const guns =
    result.ending === "won" && bundle.cards.includes("for_parts")
      ? gunsLeft(fight.fight, [...result.dead, ...result.down])
      : 0;
  // Somebody the police would like a word with, whoever they were.
  const alive =
    result.ending === "won" && bundle.cards.includes("reward_money") ? result.down.length : 0;
  const balance = fightBalance(vitals.eurobucks, loss?.cash ?? 0, guns, alive);
  const { parts, reward } = balance;
  // What is gone out of their pockets was put back as the fight closed (`usedUp`).
  const restocked =
    bundle.cards.includes("in_the_trunk") &&
    events.some((e) => {
      const hit = e.type === LEDGER_EVENTS.attack ? readAttackEventData(e.data) : null;
      return !!hit?.playerAttack && hit.attackStyle !== "melee";
    });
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
  // A Lawman writes it up as nothing, unless it was their own they were fighting.
  const filed =
    bundle.cards.includes("paperwork") && !fight.fight.against.some((f) => f.kind === "cop");
  // Whoever went down for the player and lived is in a bed for some days, on their feet at the
  // end of it or not. That is the end of this job for them too.
  const got = savedIn(result, events);
  const beds: { id: string; name: string; bed: LaidUp }[] = [];
  for (const { id, name } of result.beside) {
    const npc = bundle.npcs.find((n) => keyOf(n) === id && n.status !== "dead");
    const saved = got.some((p) => p.id === id);
    if (!npc || result.dead.some((p) => p.id === id)) continue;
    if (!saved && !result.down.some((p) => p.id === id)) continue;
    const bed = await layUp(campaignId, npc, { at: fight.at, day: bundle.clock.day, saved });
    if (bed) beds.push({ id, name, bed });
  }
  const feudIs = feudMark({
    ...{ feud, fight: fight.fight, how: result.ending, events, encounterId: pending.encounterId },
    down: [
      ...(result.ending === "won" ? result.down : []),
      ...result.ran.filter((p) => p.gaveUp && result.ending === "won"),
    ],
    dead: result.dead,
  });
  if (feudIs) {
    after.marks.feud = feudIs;
    // There is one of these between them already, and it keeps its own score.
    after.grudge = null;
  }
  const spared = feudIs?.foe === "down" && bundle.npcs.find((n) => keyOf(n) === feud!.key);
  if (spared && foe)
    await layUp(campaignId, spared, { at: fight.at, day: bundle.clock.day, saved: false });
  const abandoned = await leftThere(bundle, feudIs, fight, [...result.dead, ...result.down]);
  const hurt = beds.filter((b) => !result.down.some((p) => p.id === b.id));
  const onJob = planJobFight(bundle, fight.at, fight.fight, {
    ...result,
    down: [...result.down, ...hurt.map(({ id, name }) => ({ id, name }))],
  });
  const report = [
    ...[whatWasTried(standoff)].filter(Boolean),
    fightReport({
      fight,
      result,
      hp: { now: hp, max: vitals.hp_max },
      loss,
      wokeAt: describePosition(wokeAt),
      outside,
      room: whatTheRoomDid(events),
      police:
        filed && after.police
          ? "Somebody called it in, and the player had a word with whoever answered. Nobody is coming, and the police have it down as nothing."
          : after.police,
      injury: hurtIn(events) ? bundle.injury : null,
    }),
    ...(sewn ? [`The player stitched themselves up: ${sewn} HP back.`] : []),
    ...(parts
      ? [
          `The player stripped ${guns === 1 ? "the gun" : `the ${guns} guns`} left on the floor for parts, worth ${parts}eb, and has the money.`,
        ]
      : []),
    ...beds.map(
      ({ name, bed }) =>
        `${name} went down for the player and will live. They are being taken to ${describePosition(bed.at)}, and are there until day ${bed.until}.`,
    ),
    ...(foe ? [fateSays(foe.name)[fate!.kill ? "killed" : "spared"]] : []),
    ...(abandoned ? [abandoned] : []),
    ...(onJob?.report ? [onJob.report] : []),
  ].join(" ");
  await facedThem(bundle, fight, result.ending === "won" ? result.ran : null);
  await settlePeople(bundle, fight, after);
  const resolution: CampaignEventInsert = {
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
  };
  const actions: CampaignEventInsert[] = [];
  if (parts) {
    actions.push({
      campaign_id: campaignId,
      type: "life_action",
      summary: `Stripped ${guns === 1 ? "a gun" : `${guns} guns`} for parts: ${parts}eb.`,
      data: { card: "for_parts", day: bundle.clock.day, amount: parts },
    });
  }
  if (reward) {
    actions.push({
      campaign_id: campaignId,
      type: "life_action",
      summary: `The reward for ${alive === 1 ? "one of them" : `${alive} of them`}, alive: ${reward}eb.`,
      data: { card: "reward_money", day: bundle.clock.day, amount: reward },
    });
  }
  if (restocked)
    actions.push({
      campaign_id: campaignId,
      type: "life_action",
      summary: "There was more of all of it in the trunk. You are not a round short.",
      data: { card: "in_the_trunk", day: bundle.clock.day },
    });
  const clock = advanceClock(bundle.clock, loss ? loss.hours * 60 : FIGHT_MINUTES);
  if (
    !(await recordFightReturn(bundle, {
      source: fight.id,
      resolution,
      move: onJob?.move,
      actions,
      balance,
      hp,
      clock,
      to,
    }))
  )
    return null;
  for (const { who, by } of after.marks.warmer) {
    const npc = bundle.npcs.find((n) => (n.npc_id ?? n.name) === who);
    if (npc) await setNpcDisposition(npc.id, clampDisposition(npc.disposition + by));
  }
  if (after.bodies) await addToTally(campaignId, { bodies: after.bodies });
  await cityNotices(bundle, after.reports, bundle.clock.day, filed);
  if (filed && after.police)
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "life_action",
      summary: "You did the paperwork yourself. As far as the police know, there was no fight.",
      data: { card: "paperwork", day: bundle.clock.day },
    });
  const broker = bundle.hook?.offer.brokerKey;
  if (after.deaths.some((d) => d.id === broker))
    await passOnHook(bundle, "The person offering it is dead.");
  if (!bundle.job && !bundle.story) await moveClock(bundle, clock);
  if (to && to !== fight.at) {
    if (!bundle.job && !bundle.story) await updateCampaign(campaignId, { location_key: to });
    await notePlaceVisit({ campaignId, placeKey: to, day: clock.day, known: bundle.places });
  }
  return report;
}

/** It never came to blows: what that cost, and what everybody makes of it. */
export async function settleStandoff(
  bundle: LifeBundle,
  pending: Extract<PendingFight, { standoff: Standoff }>,
  over: StandoffOver,
): Promise<boolean> {
  const campaignId = bundle.campaign.id;
  const { vitals, clock } = bundle;
  const { at, fight, room, standoff } = pending;
  const after = standoffAftermath({
    fight,
    now: standoff,
    over,
    place: {
      at,
      room: room?.name,
      outside: !room && ((fight.ground?.at ?? "here") !== "here" || !!ownGround(at)),
      home: !room && homeOf(bundle).here,
    },
    day: clock.day,
    cash: vitals.eurobucks,
    friend: friendIn(fight, feelingsOf(bundle.npcs, clock.day))?.id,
  });
  const feudIs =
    over.how === "undo"
      ? null
      : feudMark({ feud: bundle.feud, fight, how: after.left ? "left" : "quiet" });
  if (feudIs) {
    after.marks.feud = feudIs;
    after.grudge = null;
  }
  if (after.cash > vitals.eurobucks) throw new Error("You do not have that much on you.");
  const to = after.held ? nearestWithTag(at, "police", { limit: 1 })[0]?.key : undefined;
  const { cleared, left, held } = after;
  const onJob =
    over.how === "undo"
      ? null
      : planJobFight(
          bundle,
          at,
          fight,
          {
            ending: held ? "lost" : left ? "left" : "won",
            dead: [],
            down: [],
            ran: [...cleared, ...standoff.gone.filter((g) => !cleared.includes(g))],
            standing: [],
            beside: [],
            watched: [],
            broken: [],
            wrecked: [],
          },
          // Somebody making for the door is noticed. Somebody who talked them round is not.
          left ? ALARM.found : 0,
        );
  await facedThem(bundle, pending, null);
  await settlePeople(
    bundle,
    pending,
    { deaths: [], grudge: after.grudge },
    "was stared down by you",
  );
  const abandoned = await leftThere(bundle, feudIs, pending);
  const resolution: CampaignEventInsert = {
    campaign_id: campaignId,
    type: "life_fight_settled",
    summary: after.summary,
    data: {
      ...(["pay", "surrender", "leave", "undo"].includes(over.how) &&
        interactionData({ source: "button", choice: over.how })),
      ...lifeFightSettledEventData({
        encounterId: standoffId(pending.id),
        report: [
          after.report,
          to && `They are at ${describePosition(to)} now.`,
          `They have ${vitals.hp_current} of ${vitals.hp_max} HP.`,
          abandoned,
          onJob?.report,
        ]
          .filter(Boolean)
          .join(" "),
        day: clock.day,
        marks: after.marks,
      }),
    } as unknown as Json,
  };
  const actions: CampaignEventInsert[] = [];
  if (over.how === "pay" && over.company)
    actions.push({
      campaign_id: campaignId,
      type: "life_action",
      summary: `You put ${over.paid}eb down as a business lunch.`,
      data: { card: "expenses", day: clock.day, amount: over.paid },
    });
  const now = advanceClock(clock, after.minutes);
  if (
    !(await recordFightReturn(bundle, {
      source: pending.id,
      resolution,
      move: onJob?.move,
      actions,
      balance: fightBalance(vitals.eurobucks, after.cash),
      hp: vitals.hp_current,
      clock: now,
      to,
    }))
  )
    return false;
  for (const { who, by } of after.marks.warmer) {
    const npc = bundle.npcs.find((n) => keyOf(n) === who);
    if (npc) await setNpcDisposition(npc.id, clampDisposition(npc.disposition + by));
  }
  if (!bundle.job && !bundle.story && after.minutes) await moveClock(bundle, now);
  if (to && to !== at) {
    if (!bundle.job && !bundle.story) await updateCampaign(campaignId, { location_key: to });
    await notePlaceVisit({ campaignId, placeKey: to, day: now.day, known: bundle.places });
  }
  return true;
}

/** It is over: what it cost, and then the minute after it. */
export async function settleLifeFight(campaignId: string): Promise<void> {
  const bundle = await loadLife(campaignId);
  const pending = pendingFight(bundle.events);
  // Dead is settled in the fight itself, and nobody here brings them back.
  if (!pending || pending.stage === "start" || bundle.campaign.status !== "active") return;
  if (fateDue(bundle)) return;
  if (pending.stage === "calm") {
    if (!(await settleStandoff(bundle, pending, pending.standoff.end!))) return;
    return settleLifeFight(campaignId);
  }
  const { report, rolled } =
    pending.stage === "tell"
      ? pending
      : { report: await settle(bundle, pending), rolled: null as string | null };
  if (!report) return;
  await liveTurn({ ...(await loadLife(campaignId)), inScene: true }, "", {
    minutes: 0,
    resolved: report,
    fixedResult: true,
    ...(rolled && { resolvedCheckId: rolled }),
  });
}
