/** Everything there is to do about a fight that has not started.
 *
 * What each of them is rolled against is the engine's (`standoff.ts`), and it is rolled on
 * the same card, with the same Luck, as any other check. The roll is saved with what it was
 * for written on it, and where things stand is folded back out of those rolls
 * (`pendingFight`), so nothing here is ever kept twice or owed. A move that ends it writes
 * the receipt a fight would have, and the Game Master tells the minute after. */
import {
  adventureIdentity,
  composeJobFight,
  spokenFor,
  DEFAULT_START,
  listed,
  ownMoves,
  payOff,
  standoffEdges,
  standoffMoves,
  standoffNerve,
  standoffTarget,
  STANDOFF_SKILLS,
  FACEDOWN_CHECK_ID,
  describePosition,
  resolvePosition,
  thingsAbout,
  type OwnMove,
  type OwnRoll,
  type Standoff,
  type StandoffChoice,
  type StandoffIdea,
  type StandoffRoll,
  type StandoffThing,
  type WoundStateCode,
} from "@/engine";
import { gmStakesEventData, standoffEventData } from "@/engine/ledger";
import { oppositionProfileOf, reconcileFacedown } from "@/features/campaign/npcOpposition";
import { keyOf, peopleRemember } from "@/features/campaign/people";
import { opposedCheckEvent, skillCheckEvent } from "@/features/campaign/skillCheckLog";
import { spendReady } from "@/features/campaign/homeReady";
import { kindOf, nameFor } from "@/features/play/carriedKit";
import { liveRoleAbility } from "@/features/play/roleAbilityModel";
import {
  describePendingCheck,
  type CheckRoll,
  type PendingCheck,
} from "@/features/play/checkPrompt";
import { appendCampaignEvent, recordLifeCheck, type Json } from "@/lib/backend";
import { loadLife, type LifeBundle } from "../lifeBundleOps";
import { recordCheckOnJob } from "../lifeTurnOps";
import {
  feelingsOf,
  friendIn,
  lifeFightMap,
  pendingFight,
  settleLifeFight,
  settleStandoff,
  standoffTries,
  type PendingFight,
} from "./gmFightOps";
import { MOST_WORDS, type IdeaAsk, type IdeaRead } from "./ideaSchema";
import { readIdeaFn } from "./ideaTurn.server";
import { feelings } from "./tonight";

const isUsual = (move: StandoffRoll): move is Exclude<StandoffRoll, "idea" | OwnRoll> =>
  move in STANDOFF_SKILLS;

export type Facing = Extract<PendingFight, { standoff: Standoff }>;
/** As much of a campaign as any of this reads, whichever screen it is on. */
export type StandoffView = Pick<
  LifeBundle,
  | "campaign"
  | "character"
  | "vitals"
  | "inventory"
  | "cyberware"
  | "npcs"
  | "memories"
  | "events"
  | "dead"
> & { climb: { reputation: { level: number } } };

/** What each roll is for, as the player reads it and as the ledger keeps it. */
function stakesOf(
  move: StandoffRoll,
  lead: string,
  idea?: Pick<StandoffIdea, "said" | "win" | "lose">,
) {
  if (idea)
    return {
      intent: `${idea.said.charAt(0).toUpperCase()}${idea.said.slice(1)}${/[.!?…”"]$/.test(idea.said) ? "" : "."}`,
      win: idea.win,
      lose: idea.lose,
    };
  switch (move) {
    case "stare":
      return {
        intent: `Make ${lead} be the one who looks away.`,
        win: "they back off",
        lose: "they do not blink, and there is less patience left",
      };
    case "talk":
      return {
        intent: `Talk ${lead} out of it.`,
        win: "they let it go",
        lose: "they are not having it, and there is less patience left",
      };
    case "run":
      return {
        intent: "Be out of there before anybody gets a hand on you.",
        win: "the player gets away",
        lose: "they are caught up with on the way out, and it is a fight",
      };
    default:
      return {
        intent: `Move before ${lead} knows it has started.`,
        win: "the player gets a move in before anybody else does",
        lose: "they saw it coming, and go first",
      };
  }
}

/** What is standing about, off the map a fight here would be on. Working that map out is the
 * dear part, and nothing on it changes until the campaign's own rows do. */
const about = new WeakMap<object, { id: string; things: StandoffThing[] }>();
function thingsHere(bundle: StandoffView, facing: Facing): StandoffThing[] {
  const known = about.get(bundle.events);
  if (known?.id === facing.id) return known.things;
  const { events, npcs, campaign } = bundle;
  let things: StandoffThing[] = [];
  if (facing.job) {
    const { held, beatId } = facing.job;
    const scene = composeJobFight(held, facing.standoff, {
      identity: adventureIdentity(campaign.id, campaign.current_mission_id, beatId),
      locationKey: campaign.location_key ?? DEFAULT_START,
    });
    const kept = scene && spokenFor(scene);
    if (scene) things = thingsAbout(scene.layout.arena).filter(({ piece }) => !kept?.has(piece));
  } else if (facing.stage === "start") {
    const { day, minute } = campaign;
    things = thingsAbout(lifeFightMap(facing, { events, npcs, day, minute }).scene.layout.arena);
  }
  about.set(bundle.events, { id: facing.id, things });
  return things;
}

/** What only this player could do about it, here. */
export function standoffOwn(bundle: StandoffView, facing: Facing): OwnMove[] {
  const ability = liveRoleAbility(bundle.character);
  const role = bundle.character.character.role;
  return ownMoves({
    fight: facing.fight,
    now: facing.standoff,
    role:
      role && ability ? { id: role, rank: ability.rank, ability: ability.info.abilityName } : null,
    friend: friendIn(facing.fight, feelingsOf(bundle.npcs)),
    things: thingsHere(bundle, facing),
  });
}

/** One of these as a check to roll: the same shape, and so the same card, dice and odds, as
 * every other. */
export function standoffCheck(
  bundle: StandoffView,
  facing: Facing,
  move: StandoffRoll,
  idea?: StandoffIdea,
  own?: OwnMove,
): PendingCheck | null {
  const { fight, standoff, at, id } = facing;
  const lead = standoff.against[0]!;
  const npc = bundle.npcs.find((n) => keyOf(n) === lead.id);
  const feels = npc?.disposition ?? feelings(peopleRemember(bundle), at)[lead.id] ?? 0;
  const nerve = standoffNerve(lead.kind);
  const tried = own?.idea ?? idea;
  const on = [
    ...bundle.cyberware.map((c) => ({ kind: "cyberware" as const, id: c.item_id })),
    ...bundle.inventory
      .filter((row) => row.quantity > 0)
      .map((row) => ({ kind: kindOf(row), id: row.item_id })),
  ];
  const profile = oppositionProfileOf(npc);
  const describe = (skillId: string): PendingCheck | null => {
    // Somebody the campaign has seen stand their ground before stands it the same way now.
    const facedown = reconcileFacedown(nerve, profile);
    const known =
      skillId === FACEDOWN_CHECK_ID && facedown.remembered
        ? { stat: facedown.cool, level: facedown.reputation }
        : undefined;
    const target = standoffTarget({
      fight,
      now: standoff,
      move,
      skillId,
      feels,
      ...(tried && { idea: tried }),
      ...(known && { known }),
      ...(own && { bend: own.bend }),
    });
    const { intent } = stakesOf(move, listed([lead.name]), tried);
    const against = "against" in target ? target.against : null;
    const check = describePendingCheck(
      {
        id: `${id}:${move}:${standoff.tries.length}`,
        beat_id: null,
        data: {
          skillId,
          intent,
          ...("dv" in target
            ? { dv: target.dv }
            : {
                opposition: {
                  npcKey: against!.id,
                  npcName: against!.name,
                  skillId: against!.skillId,
                  statValue: against!.statValue,
                  skillLevel: against!.skillLevel,
                },
              }),
        } as unknown as Json,
      },
      bundle.character,
      bundle.vitals.wound_state as WoundStateCode,
      {
        vitals: bundle.vitals,
        inventory: bundle.inventory,
        cyberware: bundle.cyberware,
        districtKey:
          resolvePosition(bundle.campaign.location_key ?? DEFAULT_START)?.districtKey ?? null,
        reputation: bundle.climb.reputation.level,
      },
    );
    const edges = [
      ...(own?.edges ?? []),
      ...standoffEdges({ move, skillId, on, police: lead.kind === "cop" }),
    ];
    // Nobody is being read here, so there is nothing to say about what that would cost.
    return check && { ...check, reads: null, ...(edges.length && { edges }) };
  };
  const skills =
    own?.skills ?? (idea ? [idea.skillId] : isUsual(move) ? STANDOFF_SKILLS[move] : []);
  const worth = (c: PendingCheck) => c.base + (c.edges ?? []).reduce((sum, e) => sum + e.value, 0);
  return (
    skills.flatMap((skill) => describe(skill) ?? []).sort((a, b) => worth(b) - worth(a))[0] ?? null
  );
}

/** What the model is shown when the player types something of their own. */
export function ideaAsk(bundle: StandoffView, facing: Facing, player: string): IdeaAsk {
  const { character, vitals } = bundle;
  const { fight, standoff, at, id, room } = facing;
  const feels = { ...feelings(peopleRemember(bundle), at), ...feelingsOf(bundle.npcs) };
  const scene = bundle.events.find((e) => e.id === id)?.summary ?? "";
  const { handle, name, role } = character.character;
  // Their chrome first: it is what they are most likely to reach for.
  const carried = [
    ...bundle.cyberware.map((c) => `${nameFor("cyberware", c.item_id)} (implant)`),
    ...bundle.inventory
      .filter((row) => row.quantity > 0 && row.kind !== "cyberware")
      .map((row) => nameFor(kindOf(row), row.item_id, row.notes)),
  ].map((name) => name.slice(0, 120));
  const things = thingsHere(bundle, facing).map((t) => t.name);
  return {
    player: player.trim().slice(0, MOST_WORDS),
    you: [`${handle ?? name}, ${role}`, `${vitals.hp_current} of ${vitals.hp_max} HP`].join(", "),
    carrying: [...new Set(carried)].slice(0, 60),
    place: [
      [room?.name, describePosition(at)].filter(Boolean).join(", "),
      things.length && `Right there: ${listed(things)}`,
    ]
      .filter(Boolean)
      .join(". ")
      .slice(0, 300),
    scene: scene.slice(-4000),
    facing: standoff.against.map(({ id, name, kind }) => ({
      name: name.slice(0, 120),
      kind,
      feels: feels[id] ?? 0,
    })),
    others: fight.others.map((p) => p.name.slice(0, 120)).slice(0, 30),
    wants: fight.wants,
    tried: standoff.tries.map((t) => ({ what: t.idea?.said ?? t.move, worked: t.won })).slice(-8),
    open: standoffMoves(fight, standoff, vitals.eurobucks),
  };
}

/** Have what they typed read. Nothing is saved: it is a thing to roll, or to say yes to. */
export async function readStandoffIdea(
  campaignId: string,
  fight: string,
  player: string,
): Promise<IdeaRead> {
  const bundle = await loadLife(campaignId);
  const facing = pendingFight(bundle.events);
  if (facing?.stage !== "start" || facing.id !== fight || facing.standoff.edge)
    throw new Error("It is too late for that.");
  return readIdeaFn({ data: ideaAsk(bundle, facing, player) });
}

export type StandoffRollInput = {
  fight: string;
  /** How many had been made before it, so the same roll can be sent twice. */
  n: number;
  move: StandoffRoll;
  idea?: StandoffIdea;
  own?: OwnMove;
  pending: PendingCheck;
  roll: CheckRoll;
};

/** Write one down: what was rolled for, and then the roll. */
export async function saveStandoffRoll(
  on: Pick<LifeBundle, "campaign" | "vitals"> & {
    ready: LifeBundle["home"]["ready"];
    onJob: boolean;
    beatId?: string | null;
  },
  { standoff }: Pick<Facing, "standoff">,
  { fight, n, move, own, pending, roll, ...input }: StandoffRollInput,
): Promise<void> {
  const { campaign, vitals, ready, onJob, beatId } = on;
  const idea = own?.idea ?? input.idea;
  const tag = standoffEventData({
    fight,
    move,
    n,
    ...(idea && { idea }),
    ...(own?.role && { role: own.role }),
    ...(own?.thing && { thing: own.thing }),
  });
  const { win, lose } = stakesOf(move, listed([standoff.against[0]!.name]), idea);
  const prompt = await appendCampaignEvent({
    campaign_id: campaign.id,
    type: "check_prompt",
    summary: `${pending.skillName} check, before it comes to a fight`,
    data: {
      skillId: pending.skillId,
      skillName: pending.skillName,
      intent: pending.intent,
      ...(pending.dv !== null && { dv: pending.dv }),
      ...tag,
      ...gmStakesEventData({ win, lose, cash: "none", bet: 0, item: "" }),
    } as unknown as Json,
    ...(beatId && { beat_id: beatId }),
  });
  const context = {
    skillId: pending.skillId,
    skillName: pending.skillName,
    intent: pending.intent,
    promptEventId: prompt.id,
    luckSpent: roll.luckSpent,
    ...(beatId && { beatId }),
  };
  const event =
    roll.kind === "opposed"
      ? opposedCheckEvent(campaign.id, roll.result, {
          ...context,
          ...(pending.opposition && { npcKey: pending.opposition.npcKey }),
        })
      : skillCheckEvent(campaign.id, roll.result, context);
  const save = onJob ? recordCheckOnJob : recordLifeCheck;
  await save(
    { ...event, data: { ...(event.data as object), ...tag } as unknown as Json },
    vitals.luck_current,
  );
  const job = campaign.current_mission_id;
  if (roll.readied && ready && job) await spendReady(campaign.id, ready, job);
}

/** The dice have landed. Save them, and if that is the end of it, say what came of it. */
export async function commitStandoffRoll(
  campaignId: string,
  input: StandoffRollInput,
): Promise<void> {
  const bundle = await loadLife(campaignId);
  const facing = pendingFight(bundle.events);
  const open = facing && "standoff" in facing && facing.id === input.fight ? facing : null;
  const made = standoffTries(bundle.events, input.fight).length;
  if (open?.stage === "start" && made === input.n && !open.standoff.edge) {
    const { campaign, vitals, home, job, story } = bundle;
    await saveStandoffRoll(
      { campaign, vitals, ready: home.ready, onJob: !!(job || story) },
      open,
      input,
    );
  }
  await settleLifeFight(campaignId);
}

/** Something that takes no roll: paying, giving themselves up, walking out, taking it back,
 * or an idea good enough to just work. */
export async function endStandoff(
  campaignId: string,
  input: { fight: string } & (
    { move: StandoffChoice } | { move: "idea"; idea: Pick<StandoffIdea, "said" | "win" | "end"> }
  ),
): Promise<void> {
  const bundle = await loadLife(campaignId);
  const facing = pendingFight(bundle.events);
  if (facing?.stage === "start" && facing.id === input.fight) {
    const { fight, standoff } = facing;
    const cash = bundle.vitals.eurobucks;
    if (input.move === "idea") {
      // Nobody talks a killer round for nothing.
      if (standoff.edge || fight.wants === "kill") throw new Error("That is not going to work.");
      await settleStandoff(bundle, facing, { how: "idea", idea: input.idea });
    } else {
      if (!standoffMoves(fight, standoff, cash).includes(input.move))
        throw new Error("It is too late for that.");
      if (input.move === "pay") {
        const price = payOff(fight, standoff.against, cash)!;
        if (!price.can) throw new Error(`They want ${price.ask}eb. You have ${cash}eb.`);
        await settleStandoff(bundle, facing, { how: "pay", paid: price.ask });
      } else await settleStandoff(bundle, facing, { how: input.move });
    }
  }
  await settleLifeFight(campaignId);
}
