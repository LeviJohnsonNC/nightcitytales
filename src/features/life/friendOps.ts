/**
 * What somebody who trusts the player does for them when they are asked (`engine/closer.ts`).
 *
 * Each goes through something the game already does: a medic's hands (`patchUp`), reading up on
 * the job they are on (`readUpOnJob`), somebody beside them before a fight starts
 * (`pendingFight` reads the row back), the clock of whoever is after them, the ripperdoc's
 * chair, another day for whoever was coming, or some of what the chrome took. Asked again on fresh rows, like a place's favour, and refused in words when it would
 * be no use, which costs nothing. No React in here.
 */
import {
  advanceClock,
  atPractice,
  calledBy,
  describePosition,
  favourFor,
  favourWait,
  getFaction,
  hintFor,
  isPlayersWord,
  isAbout,
  matterLine,
  momentSays,
  nightsWith,
  openMatters,
  patchUp,
  stepForGm,
  stepName,
  staysSays,
  tickClock,
  CALL_SEGMENTS,
  COVER_DAYS,
  EVENING_HUMANITY,
  turningSays,
  type Favour,
  type GoodAt,
} from "@/engine";
import { friendly } from "@/engine/homeRoom";
import { goodAt } from "@/engine/stories/partner";
import { LEDGER_EVENTS, friendCameEventData } from "@/engine/ledger";
import { arcSituationKey } from "@/features/campaign/arcs";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import type { Closeness } from "@/features/campaign/closer";
import { standingAt } from "@/features/campaign/favours";
import { goodAtOf } from "@/features/campaign/fromBefore";
import { hasTurned, laidUp, turningOf, type LaidUp } from "@/features/campaign/friendState";
import { callersOf } from "@/features/campaign/homeGuests";
import {
  injuryName,
  keepChair,
  MENDING,
  noteMended,
  readInjury,
  setInjury,
} from "@/features/campaign/injury";
import { keyOf, knownAs, peopleRemember, putOffMatter } from "@/features/campaign/people";
import { knowsLines, lastHeard, type KnowsLine } from "@/features/campaign/ties";
import { pressureFrom } from "@/features/campaign/pressure";
import { homeTurf } from "@/features/campaign/you";
import { downtimeView, recoveredVitals } from "@/features/downtime/downtimeModel";
import { currentAgentCall } from "./lifeAgentCall";
import { loadDowntime } from "@/features/downtime/downtimeOps";
import { PACKET_BUDGET, withinBudget } from "@/features/narration/packetBudget";
import {
  appendCampaignEvent,
  listCampaignFlags,
  listClocks,
  updateCampaignVitals,
  upsertClock,
  upsertSituations,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";
import { pendingFight } from "./gm/gmFightOps";
import { seenToOn } from "./gm/tonight";
import { moveClock } from "./lifeApplyOps";
import { loadLife, type LifeBundle } from "./lifeBundleOps";
import { onTheJob } from "./lifeJob";
import { readUpOnJob } from "./lifeJobOps";
import { ripperdocPractice, situationToUpsert } from "./lifeModel";
import { askedBefore } from "./theirNight";
import { callsBy, onTheStory } from "./lifeStory";

export type FriendOffer = Favour & {
  /** Why not, just now. Null when they would. */
  reason: string | null;
};
export type FriendPage = {
  key: string;
  /** How far the two of them have come, in words. */
  step: string;
  trusts: boolean;
  been: { says: string; day: number }[];
  offer: FriendOffer | null;
  hint: string | null;
  /** What the player has from them for good, once they are family. */
  stays: string | null;
  /** What is wrong just now: a hospital bed, or that they are about done with the player. */
  now: { says: string; bad: boolean } | null;
  /** Who else of the player's people they know, and what they last heard about the player. */
  knows: KnowsLine[];
  heard: { says: string; day: number } | null;
};

const waitSays = (name: string, days: number) =>
  `${name} has already come through for you this week. ${days === 1 ? "Tomorrow" : `In ${days} days`}, if you ask.`;

const bedSays = (name: string, { at, until }: LaidUp) =>
  `${name} is laid up at ${describePosition(at)} until day ${until}.`;

/** What they would do for the player and whether they would now, or null for whoever has not
 * come to trust them. */
export function offerOf(bundle: LifeBundle, friend: Closeness): FriendOffer | null {
  const npc = bundle.npcs.find((n) => keyOf(n) === friend.key);
  if (!npc || friend.step === "know" || hasTurned(npc)) return null;
  const id = friend.key;
  const name = calledBy(friend.name);
  const role = castMemberFrom(npc)?.role ?? "";
  const favour = favourFor(goodAt({ id, role, good: goodAtOf(npc) }) as GoodAt, name, role);
  const wait = favourWait(friend.lastCame, bundle.clock.day);
  const why = () => {
    const bed = laidUp(npc, bundle.clock.day);
    if (bed) return bedSays(name, bed);
    if (friend.cold) return `Not while things are like this between you and ${name}.`;
    if (wait) return waitSays(name, wait);
    const facing = pendingFight(bundle.events);
    if (favour.what === "come") return whyNotCome(bundle, facing, friend);
    if (facing) return "Not with this in front of you.";
    if (favour.what === "patch") {
      const { hp_current: hp, hp_max: max } = bundle.vitals;
      if (hp >= max) return "There's nothing wrong with you.";
      return seenToOn(bundle.events, bundle.clock.day)
        ? "You've been patched up once today. There's no more to be done until tomorrow."
        : null;
    }
    if (favour.what === "call")
      return closestToThem(bundle) ? null : "Nobody is after you badly enough to be worth a call.";
    if (favour.what === "cover")
      return nearestToTheDoor(bundle, friend)
        ? null
        : bundle.feud?.now.at === "coming"
          ? `${calledBy(bundle.feud.name)} isn't coming to the door, so there's nobody ${name} can turn away. There's nothing else with a day on it that you haven't already put off.`.replace(
              /^./,
              (c) => c.toUpperCase(),
            )
          : "Nobody is coming for you, and there's nothing with a day on it that you haven't already put off.";
    if (favour.what === "evening")
      return missingOf(bundle.vitals) > 0 ? null : "There's nothing of you missing.";
    if (favour.what === "chair") {
      if (bundle.injury) return whyNotTheChair(bundle, name);
      return bundle.chairWaits === id
        ? `${name} is already waiting for you. Pick something to have fitted.`
        : null;
    }
    return onTheJob(bundle) || onTheStory(bundle) ? null : "You're not on a job.";
  };
  return { ...favour, reason: why() };
}

/** Putting somebody right takes the chair, wherever this one has it. */
function whyNotTheChair({ npcs, campaign, character, places }: LifeBundle, name: string) {
  const rooms = ripperdocPractice(npcs, campaign, homeTurf(character), places);
  if (atPractice(rooms, standingAt(campaign))) return null;
  return `It takes the chair. ${name} works out of ${rooms.map(describePosition).join(" or ")}.`;
}

/** Whichever gang or firm is nearest to coming for the player. The police are nobody's to ring. */
const closestToThem = ({ pressure }: Pick<LifeBundle, "pressure">) =>
  pressure.find(
    ({ clock, definition }) =>
      clock.filled > 0 && !clock.hidden && definition.factionId && definition.factionId !== "ncpd",
  ) ?? null;

/** What chrome has taken that has not come back. */
const missingOf = (v: Pick<LifeBundle["vitals"], "humanity_current" | "humanity_max">) =>
  v.humanity_max - v.humanity_current;

/** What is next to land on the player with a day on it: somebody coming for them, and failing
 * that something they said they would do or owe. Nothing the same person has put off before,
 * and nothing between the player and them: there is no saying you are out to somebody you
 * have asked to say it. */
function nearestToTheDoor(bundle: LifeBundle, { key, putOff }: Closeness) {
  const { day } = bundle.clock;
  const later = (due: number) => Math.max(due, day) + COVER_DAYS;
  const coming = bundle.situations
    .filter(
      (s) =>
        s.key.startsWith("grudge_") &&
        s.status === "live" &&
        typeof s.dueDay === "number" &&
        s.npcKey !== key &&
        !putOff.includes(s.key),
    )
    .sort((a, b) => a.dueDay! - b.dueDay!)[0];
  if (coming) {
    const who = bundle.npcs.find((n) => keyOf(n) === coming.npcKey)?.name;
    const due = later(coming.dueDay!);
    return {
      about: coming.key,
      due,
      who: who ?? "Whoever it was",
      says: `${who ?? "Somebody"} was asking for you`,
      put: (campaignId: string) =>
        upsertSituations(campaignId, [{ ...situationToUpsert(coming), dueDay: due }]),
    };
  }
  const them = bundle.npcs.find((n) => keyOf(n) === key);
  const owed = openMatters(peopleRemember(bundle), day)
    .filter(
      (m) =>
        (m.kind === "promise" || m.kind === "you_owe") &&
        m.due !== undefined &&
        !putOff.includes(m.id) &&
        !(them && isAbout(m, knownAs(them))),
    )
    .sort((a, b) => a.due! - b.due!)[0];
  if (!owed) return null;
  const due = later(owed.due!);
  return {
    about: owed.id,
    due,
    who: owed.name,
    says: matterLine(owed),
    put: (campaignId: string) => putOffMatter(campaignId, owed, day, due),
  };
}

function whyNotCome(
  bundle: LifeBundle,
  facing: ReturnType<typeof pendingFight>,
  friend: Closeness,
): string | null {
  const { key } = friend;
  const name = calledBy(friend.name);
  if (facing?.stage !== "start") return `Call when it's about to come to a fight.`;
  const { fight, standoff } = facing;
  if (standoff.edge) return "It's too late to call anybody.";
  const there = [...fight.against, ...fight.others, ...(fight.beside ?? [])];
  if (there.some((p) => p.id === key)) return `${name} is right there.`;
  if (fight.beside?.length) return "You've got somebody beside you already.";
  return bundle.guests.here.some((g) => g.key === key) ? `${name} is right there.` : null;
}

/** Somebody the player is talking to, or about, whose own trouble is live: then that is what is
 * going on, however loud the rest of the week is. Their page tells the player to ask, so asking
 * has to reach it. */
export function onTheirTrouble(bundle: LifeBundle, said: string): LifeBundle {
  if (!said.trim()) return bundle;
  const call = currentAgentCall(bundle.events)?.contactKey;
  const last =
    bundle.inScene && [...bundle.events].reverse().find((e) => e.type === "life_narration");
  const meant = bundle.closer.find(
    ({ key, name, inTrouble }) =>
      inTrouble &&
      (callsBy(said, name) ||
        key === call ||
        bundle.guests.here.some((g) => g.key === key) ||
        (last && callsBy(last.summary ?? "", name))),
  );
  const theirs =
    meant &&
    bundle.situations.find((s) => s.key === arcSituationKey(meant.key) && s.status === "live");
  return theirs ? { ...bundle, current: theirs } : bundle;
}

/** What has become of them, in a line for the player. */
function stateOf(npc: CampaignNpc, day: number): FriendPage["now"] {
  const name = calledBy(npc.name);
  const bed = laidUp(npc, day);
  if (bed) return { says: `${bedSays(name, bed)} You can go and see them.`, bad: false };
  const turning = turningOf(npc);
  return turning && turning.at !== "over"
    ? { says: turningSays(turning, name).says, bad: true }
    : null;
}
/** Whoever the player has been warned about and has not answered yet, for the screen. */
export const warnedBy = (bundle: Pick<LifeBundle, "npcs">) =>
  bundle.npcs.flatMap((npc) => {
    const turning = npc.status === "dead" ? null : turningOf(npc);
    return turning?.at === "warned"
      ? [{ key: keyOf(npc), name: npc.name, ...turningSays(turning, calledBy(npc.name)) }]
      : [];
  });

/** The same for the Game Master, about anybody the player knows. */
export function stateForGm(npc: CampaignNpc | undefined, day: number): string | undefined {
  if (!npc) return undefined;
  const bed = laidUp(npc, day);
  if (bed)
    return `In a bed at ${describePosition(bed.at)} until day ${bed.until}, badly hurt fighting beside the player. They are nowhere else until then, and can be visited or rung there.`;
  const turning = turningOf(npc);
  if (!turning || turning.at === "over") return undefined;
  const why = turningSays({ ...turning, at: "turned" }, npc.name);
  const did = {
    word: "the player gave them their word and broke it",
    harm: "the player put them on the floor",
    caught: "they were badly hurt in the player's fight, with no part in it",
  }[turning.why];
  return turning.at === "warned"
    ? `Close to turning on the player for good, because ${did}. They have said so, or will, plainly and once. Until day ${turning.by} the player can still put it right with something real: owning it, making it good. Words that cost nothing do not.`
    : `${why.says} It is because ${did}. They will not help the player with anything, will sell them out if there is a price, and if it comes to a fight they are against them. Only something very large would change that.`;
}

/** Everything their page has to say about where the two of them stand. */
export function friendPage(bundle: LifeBundle, key: string): FriendPage | null {
  const friend = bundle.closer.find((c) => c.key === key);
  const npc = friend && bundle.npcs.find((n) => keyOf(n) === key);
  if (!friend || !npc) return null;
  // Somebody met by chance has a page once there is something to put on it.
  if (friend.met && !friend.had.length && npc.disposition < 1 && !stateOf(npc, bundle.clock.day))
    return null;
  const turning = turningOf(npc)?.at;
  const promised = openMatters(peopleRemember(bundle), bundle.clock.day).find(
    (m) => isPlayersWord(m.kind) && isAbout(m, knownAs(npc)),
  );
  return {
    key,
    step:
      turning === "turned"
        ? "They turned on you"
        : turning === "warned"
          ? "They trusted you, once"
          : stepName(friend.step),
    trusts: friend.step !== "know" && turning !== "turned" && turning !== "warned",
    now: stateOf(npc, bundle.clock.day),
    knows: knowsLines(bundle.ties, npc, !!bundle.homeRoom),
    heard: lastHeard(bundle.ties, npc),
    been: friend.had.map((h) => ({
      says: momentSays(h.moment, calledBy(friend.name)),
      day: h.day,
    })),
    offer: offerOf(bundle, friend),
    stays: friend.step === "family" ? staysSays(friend.role, calledBy(friend.name)) : null,
    hint: hintFor({
      name: calledBy(friend.name),
      disposition: npc.disposition,
      step: friend.step,
      had: friend.had.map((h) => h.moment),
      inTrouble: friend.inTrouble,
      promised: promised ? matterLine(promised) : null,
      wouldVisit: !!bundle.homeRoom && friendly(callersOf([npc])).length > 0,
      most: friend.most,
      nights: askedBefore(key, bundle.work.offered).length < nightsWith(friend.name),
      met: friend.met,
    }),
  };
}

/** The same for the Game Master: what is true between them, and nothing to do about it. */
export function closenessForGm(bundle: LifeBundle, key: string, together: boolean) {
  const friend = bundle.closer.find((c) => c.key === key);
  const npc = bundle.npcs.find((n) => keyOf(n) === key);
  const step = friend && !friend.cold && !(npc && hasTurned(npc)) && stepForGm(friend.step);
  if (!friend || !step) return undefined;
  const offer = offerOf(bundle, friend);
  return {
    is: step.is,
    been: withinBudget(
      friend.had.map((h) =>
        // "You", to the Game Master, is the Game Master.
        momentSays(h.moment, friend.name)
          .replace(/^You\b/, "The player")
          .replace(/\byou\b/g, "the player")
          .replace(/\byour\b/g, "the player's"),
      ),
      PACKET_BUDGET.closer,
    ),
    ...(offer && {
      would: `${offer.gm}, once a week. ${
        friend.lastCame !== null && favourWait(friend.lastCame, bundle.clock.day)
          ? "They did it this week already."
          : "They have not done it this week."
      }`,
    }),
    ...(together && !friend.shown && { showIt: step.cue }),
  };
}

export type Came = { ok: true; summary: string } | { ok: false; reason: string };

/** They ask, and it is done, or it is not and they are told why. Each thing is worked out from
 * where the campaign stands now, so a second tab is refused by the first one's row. */
export async function callFriend(campaignId: string, key: string): Promise<Came> {
  const bundle = await loadLife(campaignId);
  const friend = bundle.closer.find((c) => c.key === key);
  const offer = friend && offerOf(bundle, friend);
  if (!friend || !offer) return { ok: false, reason: "They don't know you that well yet." };
  if (bundle.campaign.status !== "active") return { ok: false, reason: "It's too late for that." };
  if (offer.reason) return { ok: false, reason: offer.reason };
  const name = calledBy(friend.name);
  const { day } = bundle.clock;
  const came = { who: key, name: friend.name, what: offer.what, day };
  const file = (summary: string, more: object = {}) =>
    appendCampaignEvent({
      campaign_id: campaignId,
      type: LEDGER_EVENTS.friendCame,
      summary,
      data: friendCameEventData({ ...came, ...more }) as unknown as Json,
    });
  let summary: string;
  let { minutes } = offer;
  if (offer.what === "call") {
    const after = pressureFrom(await listClocks(campaignId));
    const them = closestToThem({ pressure: after });
    if (!them) return { ok: false, reason: "They have thought better of it already." };
    const { clock, definition } = them;
    const { filled } = tickClock(clock, -CALL_SEGMENTS);
    await upsertClock(campaignId, {
      ...{ clockKey: clock.key, label: definition.label, filled },
      ...{ segments: definition.segments, hidden: definition.hidden },
      data: { kind: definition.kind, factionId: definition.factionId } as unknown as Json,
    });
    summary = `${name} made a call. ${getFaction(definition.factionId!).name} will leave it for now. ${definition.label}: ${filled}/${definition.segments}.`;
    await file(summary);
  } else if (offer.what === "chair") {
    const injury = readInjury(await listCampaignFlags(campaignId));
    if (injury) {
      await setInjury(campaignId, null);
      await noteMended(campaignId, injury, day, 0);
      minutes = MENDING.hours * 60;
      summary = `${name} opened up for you and put it right: ${injuryName(injury).toLowerCase()}, as good as it was, and nothing to pay.`;
    } else {
      await keepChair(campaignId, key);
      minutes = 0;
      summary = `${name} says to come whenever you like. The next thing you have fitted costs you no days.`;
    }
    await file(summary);
  } else if (offer.what === "cover") {
    const it = nearestToTheDoor(bundle, friend);
    if (!it) return { ok: false, reason: "Nobody is asking for you any more." };
    await it.put(campaignId);
    summary = `“Nobody of that name lives here,” said ${name}. ${it.says}. That waits until day ${it.due} now.`;
    await file(summary, { about: it.about });
  } else if (offer.what === "evening") {
    const { humanity_current: was, humanity_max: max } = bundle.vitals;
    const back = Math.min(EVENING_HUMANITY, missingOf(bundle.vitals));
    // The week is spent first, so a line that drops can never give the evening twice.
    summary = `You had an evening with ${name}, and none of it was about work. ${back} Humanity back, now ${was + back}/${max}.`;
    await file(summary);
    await updateCampaignVitals(campaignId, { humanity_current: was + back });
  } else if (offer.what === "patch") {
    const now = await loadDowntime(campaignId);
    const { vitals } = now;
    const healed = patchUp({
      hpCurrent: vitals.hp_current,
      hpMax: vitals.hp_max,
      body: downtimeView({ ...now, restDays: 0 }).body,
      medic: true,
    });
    if (!healed) return { ok: false, reason: "There's nothing wrong with you." };
    const hp = vitals.hp_current + healed;
    await updateCampaignVitals(campaignId, recoveredVitals(vitals, hp));
    summary = `${name} came out to you and saw to it properly: ${healed} HP back, now ${hp}/${vitals.hp_max}.`;
    await file(summary, { patchedUp: day, healed });
  } else if (offer.what === "look") {
    const found = await readUpOnJob(bundle);
    if (!found)
      return { ok: false, reason: `There's nothing left about this job for ${name} to find out.` };
    summary = `${name} looked the job over. ${found}`;
    await file(summary);
  } else {
    const facing = pendingFight(bundle.events)!;
    summary = `You called ${name}, and ${name} came.`;
    await file(summary, "id" in facing ? { fight: facing.id } : {});
  }
  if (minutes) await moveClock(bundle, advanceClock(bundle.clock, minutes));
  return { ok: true, summary };
}
